import { net, safeStorage, shell } from 'electron';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';

/**
 * Conta Google no computador: o login acontece no navegador da pessoa e volta por um endereço local (127.0.0.1),
 * com PKCE, como o Google pede para apps instalados. O app nunca vê a senha.
 * A autorização fica guardada cifrada pelo sistema (DPAPI no Windows, Chaves no macOS) e a página nunca a recebe.
 */
const ESCOPO = 'https://www.googleapis.com/auth/drive.file', TROCA = 'https://oauth2.googleapis.com/token', CASA = 'https://www.googleapis.com/';
const b64 = b => b.toString('base64url');

export class Google {
  #cliente = null; #pasta; #passe = null; #desiste = null; #renovando = null;

  /** Sem google.json (ver desktop/README.md) o app funciona só com os desenhos do computador. */
  constructor(config, pasta) {
    this.#pasta = pasta;
    try { const c = JSON.parse(fs.readFileSync(config, 'utf8')); this.#cliente = c.installed ?? c; } catch { /* montado sem conta */ }
  }
  get existe() { return !!this.#cliente?.client_id; }
  get #arquivo() { return path.join(this.#pasta(), 'conta.json'); }

  #ler() { try { return JSON.parse(fs.readFileSync(this.#arquivo, 'utf8')); } catch { return null; } }
  #chave() { const c = this.#ler(); try { return c ? safeStorage.decryptString(Buffer.from(c.chave, 'base64')) : null; } catch { return null; } }
  conta() { return this.#ler()?.email ?? ''; }

  async sair() {
    const k = this.#chave();
    fs.rmSync(this.#arquivo, { force: true }); this.#passe = null;
    if (k) net.fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', body: new URLSearchParams({ token: k }) }).catch(() => {});
  }

  entrar() {
    this.#desiste?.(); // um segundo clique recomeça
    return this.#entrar();
  }

  async #entrar() {
    if (!this.existe) throw new Error('Esta montagem não tem o Google Drive.');
    if (!safeStorage.isEncryptionAvailable()) throw new Error('O sistema não ofereceu um lugar seguro para guardar a conta.');
    const segredo = b64(crypto.randomBytes(48)), marca = b64(crypto.randomBytes(24));
    const { codigo, volta } = await this.#navegador(segredo, marca);
    if (!codigo) return '';
    const r = await this.#trocar({ grant_type: 'authorization_code', code: codigo, code_verifier: segredo, redirect_uri: volta });
    if (!r.refresh_token) throw new Error('O Google não autorizou o Prumodraw.');
    if (!String(r.scope ?? ESCOPO).split(' ').includes(ESCOPO)) throw new Error('Faltou marcar a permissão do Google Drive. Tente de novo.');
    this.#guardaPasse(r);
    const eu = await net.fetch(`${CASA}drive/v3/about?fields=user(emailAddress)`, { headers: { Authorization: `Bearer ${r.access_token}` } });
    if (!eu.ok) throw new Error(`O Google Drive não respondeu (${eu.status}).`);
    const email = (await eu.json()).user.emailAddress;
    fs.writeFileSync(this.#arquivo, JSON.stringify({ email, chave: safeStorage.encryptString(r.refresh_token).toString('base64') }), { mode: 0o600 });
    return email;
  }

  /** Abre a página do Google e espera a volta. Código vazio: a pessoa desistiu ou passaram cinco minutos. */
  #navegador(segredo, marca) {
    return new Promise((ok, erro) => {
      let volta = '';
      const s = http.createServer((q, r) => {
        const u = new URL(q.url, 'http://127.0.0.1');
        if (u.pathname !== '/' || u.searchParams.get('state') !== marca) { r.writeHead(404).end(); return; }
        const codigo = u.searchParams.get('code') ?? '';
        r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'", Connection: 'close' })
          .end(`<!doctype html><title>Prumodraw</title><body style="font:18px system-ui;display:grid;place-items:center;height:90vh;background:#282a36;color:#f8f8f2"><p>${codigo ? 'Pronto. Pode fechar esta página e voltar ao Prumodraw.' : 'Você não entrou. Pode fechar esta página.'}</p>`);
        fim(codigo);
      });
      const fim = codigo => { clearTimeout(prazo); this.#desiste = null; s.close(); s.closeIdleConnections(); ok({ codigo, volta }); };
      const prazo = setTimeout(() => fim(''), 5 * 60e3);
      this.#desiste = () => fim('');
      s.on('error', erro);
      s.listen(0, '127.0.0.1', () => {
        volta = `http://127.0.0.1:${s.address().port}`;
        const desafio = b64(crypto.createHash('sha256').update(segredo).digest());
        shell.openExternal('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: this.#cliente.client_id, redirect_uri: volta, response_type: 'code', scope: ESCOPO, state: marca, code_challenge: desafio, code_challenge_method: 'S256', access_type: 'offline', prompt: 'consent select_account' })).catch(erro);
      });
    });
  }

  async #trocar(campos) {
    let r;
    try { r = await net.fetch(TROCA, { method: 'POST', body: new URLSearchParams({ client_id: this.#cliente.client_id, ...(this.#cliente.client_secret && { client_secret: this.#cliente.client_secret }), ...campos }) }); }
    catch { throw Object.assign(new Error('Sem internet. Tente de novo.'), { status: 0 }); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(`O Google recusou a entrada: ${j.error_description ?? j.error ?? r.status}`), { status: r.status < 500 ? 401 : 0 });
    return j;
  }
  #guardaPasse(r) { this.#passe = { valor: r.access_token, ate: Date.now() + (r.expires_in - 60) * 1000 }; }
  async #passeDeAgora() {
    if (this.#passe && this.#passe.ate > Date.now()) return this.#passe.valor;
    const k = this.#chave();
    if (!k) throw Object.assign(new Error('sem conta'), { status: 401 });
    this.#renovando ??= this.#trocar({ grant_type: 'refresh_token', refresh_token: k }).then(r => this.#guardaPasse(r)).finally(() => { this.#renovando = null; });
    await this.#renovando;
    return this.#passe.valor;
  }

  async pedir(metodo, url, corpo, tipo) {
    if (typeof url !== 'string' || !url.startsWith(CASA)) return { status: 400, corpo: '', local: '' };
    try {
      for (let vez = 0; ; vez++) {
        const p = await this.#passeDeAgora();
        const r = await net.fetch(url, { method: metodo, body: corpo ?? undefined, headers: { Authorization: `Bearer ${p}`, ...(tipo && { 'Content-Type': tipo }) }, signal: AbortSignal.timeout(60000) });
        if (r.status === 401 && !vez) { this.#passe = null; continue; }
        return { status: r.status, corpo: await r.text(), local: r.headers.get('location') ?? '' };
      }
    } catch (e) { return { status: e.status ?? 0, corpo: '', local: '' }; }
  }
}
