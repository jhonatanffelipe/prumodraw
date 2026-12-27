// Abre o app desktop com um Google e uma janela "Salvar em…" de mentira. Usado por testes/desktop.py.
import { createRequire } from 'node:module';
const { app, BrowserWindow, dialog, net, safeStorage, shell } = createRequire(new URL('../desktop/src/', import.meta.url))('electron');
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const pasta = process.env.PASTA;
app.setPath('userData', path.join(pasta, 'dados')); app.setPath('documents', pasta);
dialog.showSaveDialog = async (_, o) => ({ canceled: false, filePath: path.join(pasta, path.basename(o.defaultPath)) });

const ler = fs.readFileSync;
fs.readFileSync = (f, ...a) => String(f).endsWith('google.json') ? JSON.stringify({ installed: { client_id: 'teste', client_secret: 'publico' } }) : ler(f, ...a);
safeStorage.isEncryptionAvailable = () => true; safeStorage.encryptString = t => Buffer.from('x' + t); safeStorage.decryptString = b => b.toString().slice(1);

const g = globalThis.google = { arquivos: {}, envios: {}, n: 0, trocas: [], passes: 0, desafio: '', ultimo: '', pedidos: [], recusa: false };
shell.openExternal = async url => {
  const q = new URL(url).searchParams;
  g.ultimo = url; g.desafio = q.get('code_challenge');
  const errado = await fetch(`${q.get('redirect_uri')}/?code=intruso&state=outro`);
  g.intruso = errado.status;
  setTimeout(() => fetch(`${q.get('redirect_uri')}/?${new URLSearchParams(g.recusa ? { error: 'access_denied', state: q.get('state') } : { code: 'c1', state: q.get('state') })}`), 50);
};
const json = (o, h = {}, status = 200) => new Response(typeof o === 'string' ? o : JSON.stringify(o), { status, headers: h });
const cara = ({ texto, trashed, ...f }) => ({ ...f, ...(texto !== undefined && { md5Checksum: crypto.createHash('md5').update(texto).digest('hex') }) });
net.fetch = async (url, o = {}) => {
  const u = new URL(url), q = u.searchParams, m = o.method ?? 'GET';
  if (u.host === 'oauth2.googleapis.com') {
    const c = Object.fromEntries(new URLSearchParams(o.body)); g.trocas.push(c.grant_type ?? 'revoke');
    if (c.grant_type === 'authorization_code' && crypto.createHash('sha256').update(c.code_verifier).digest('base64url') !== g.desafio) return json({ error: 'invalid_grant' }, {}, 400);
    return json({ access_token: `p${++g.passes}`, expires_in: 3600, scope: 'https://www.googleapis.com/auth/drive.file', ...(c.grant_type === 'authorization_code' && { refresh_token: 'r1' }) });
  }
  g.pedidos.push(`${m} ${u.pathname}`);
  if (o.headers.Authorization !== `Bearer p${g.passes}` || g.vencido) { g.vencido = false; return json('{}', {}, 401); }
  if (u.pathname.endsWith('/about')) return json({ user: { emailAddress: 'pessoa@exemplo.com' } });
  const id = u.pathname.split('/files')[1].slice(1), agora = new Date().toISOString();
  const novo = c => { const k = `r${++g.n}`; return g.arquivos[k] = { parents: ['root'], createdTime: agora, ...c, id: k, modifiedTime: agora }; };
  if (q.has('sessao')) { const e = g.envios[q.get('sessao')], f = e.id ? g.arquivos[e.id] : novo(e); f.texto = o.body; f.modifiedTime = agora; return json(cara(f)); }
  if (u.pathname.startsWith('/upload/')) { const s = ++g.n; g.envios[s] = { ...JSON.parse(o.body), ...(id && { id }) }; return json('', { Location: `https://www.googleapis.com/upload/drive/v3/files?sessao=${s}` }); }
  if (m === 'GET' && !id) return json({ files: Object.values(g.arquivos).filter(f => !f.trashed).map(cara) });
  if (m === 'GET') return json(q.has('alt') ? g.arquivos[id].texto : cara(g.arquivos[id]));
  if (m === 'POST') return json(cara(novo(JSON.parse(o.body))));
  Object.assign(g.arquivos[id], JSON.parse(o.body)); return json(cara(g.arquivos[id]));
};
setInterval(() => fs.writeFileSync(path.join(pasta, 'google.txt'), JSON.stringify(g)), 200);
// O botão de fechar é do sistema; o teste aperta por aqui.
process.on('SIGUSR2', () => BrowserWindow.getAllWindows()[0].close());
await import('../desktop/src/principal.js');
