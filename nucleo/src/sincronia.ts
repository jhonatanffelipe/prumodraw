import { useSyncExternalStore } from 'react';
import { criar, gravarDesenho, lerDesenho, mudar, mudarDesenho, ouvirMudanca, ver as acervo } from './acervo';
import { ajustar, baixar, criarPasta, enviar, listar, PASTA, PrecisaEntrar, SemRede, ver as verRemoto, type Remoto } from './drive';
import { igual, juntar, retrato, type Base, type Peca } from './juntar';
import { plataforma } from './plataforma';
import { eAntigo, recolorir, temaDoApp } from './temas';

interface Item { rid: string; md5: string; nome: string; pasta: string | null; base: Base }
interface Memoria { email: string; raiz: { id: string; nome: string } | null; itens: Record<string, Item>; pastas: Record<string, string> }
export interface Nuvem { email: string; pasta: string; situacao: 'fora' | 'ok' | 'indo' | 'semrede' | 'entrar' | 'erro'; quando: number; erro: string }

const ARQUIVO = 'nuvem.json', EXT = /\.excalidraw(\.json)?$/i;
let mem: Memoria = { email: '', raiz: null, itens: {}, pastas: {} };
let estado: Nuvem = { email: '', pasta: '', situacao: 'fora', quando: 0, erro: '' };
const ouvintes = new Set<() => void>();
const diz = (m: Partial<Nuvem>) => { estado = { ...estado, ...m }; ouvintes.forEach(f => f()); };
export const useNuvem = () => useSyncExternalStore(f => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, () => estado);
export const temNuvem = () => !!plataforma.nuvem;

/** O editor aberto se apresenta aqui, para receber na hora o que veio de outro aparelho. */
export interface EmUso { id: string; guardar(): Promise<void>; aplicar(texto: string, antes: Base): Promise<void> }
let emUso: EmUso | null = null;
export const usarEditor = (e: EmUso | null) => { emUso = e; };

const lembrar = () => plataforma.gravar(ARQUIVO, JSON.stringify(mem));
const partes = (t: string) => { const j = JSON.parse(t); if (!Array.isArray(j?.elements)) throw new Error('arquivo estranho'); return j as { elements: Peca[]; files?: Record<string, unknown>; prumodraw?: { tema?: string } }; };

// ── entrar e sair ──────────────────────────────────────────────────

export async function comecar() {
  if (!plataforma.nuvem) return;
  try { const t = await plataforma.ler(ARQUIVO); if (t) mem = { ...mem, ...JSON.parse(t) }; } catch (e) { console.error('nuvem', e); }
  const email = await plataforma.nuvem.conta();
  if (email && mem.raiz && email === mem.email) { diz({ email, pasta: mem.raiz.nome, situacao: 'ok' }); sincronizar(); }
  let relogio = 0;
  ouvirMudanca(() => { clearTimeout(relogio); relogio = window.setTimeout(sincronizar, 3000); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sincronizar(); });
  addEventListener('online', () => sincronizar());
  setInterval(() => { if (!document.hidden) sincronizar(); }, 45000);
}

/** `nomear` só é chamado na primeira vez da conta; nos outros aparelhos a pasta já existe e é achada. */
export async function entrar(nomear: () => Promise<string | null>) {
  const email = await plataforma.nuvem!.entrar();
  if (!email) return false;
  if (email !== mem.email) mem = { email, raiz: null, itens: {}, pastas: {} };
  const r = (await listar()).filter(f => f.mimeType === PASTA && f.appProperties?.prumodraw === 'raiz').sort((a, b) => a.createdTime.localeCompare(b.createdTime))[0];
  if (r) mem.raiz = { id: r.id, nome: r.name };
  else {
    const nome = await nomear();
    if (!nome) { await plataforma.nuvem!.sair(); return false; }
    mem = { ...mem, itens: {}, pastas: {} };
    mem.raiz = { id: (await criarPasta(nome, null, { prumodraw: 'raiz' })).id, nome };
  }
  await lembrar();
  diz({ email, pasta: mem.raiz.nome, situacao: 'ok', erro: '' });
  sincronizar();
  return true;
}

export async function sair() { await plataforma.nuvem!.sair(); diz({ email: '', pasta: '', situacao: 'fora', erro: '' }); }

// ── a sincronização ────────────────────────────────────────────────

let rodando: Promise<void> | null = null, denovo = false;
export function sincronizar(): Promise<void> {
  if (!plataforma.nuvem || estado.situacao === 'fora') return Promise.resolve();
  if (rodando) { denovo = true; return rodando; }
  rodando = (async () => {
    do {
      denovo = false;
      diz({ situacao: 'indo' });
      try { await passada(); diz({ situacao: 'ok', quando: Date.now(), erro: '' }); }
      catch (e) {
        console.warn('sincronia', e);
        diz({ situacao: e instanceof SemRede ? 'semrede' : e instanceof PrecisaEntrar ? 'entrar' : 'erro', erro: e instanceof Error ? e.message : String(e) });
        denovo = false;
      }
    } while (denovo && estado.situacao === 'ok');
  })().finally(() => { rodando = null; });
  return rodando;
}

async function passada() {
  const todos = await listar();
  let raiz = todos.find(f => f.id === mem.raiz!.id);
  if (!raiz) {
    // A pasta foi apagada no Drive. Os desenhos daqui continuam e vão para uma pasta nova.
    raiz = await criarPasta(mem.raiz!.nome, null, { prumodraw: 'raiz' });
    mem = { ...mem, raiz: { id: raiz.id, nome: raiz.name }, itens: {}, pastas: {} };
    await lembrar();
  }
  if (raiz.name !== mem.raiz!.nome) { mem.raiz!.nome = raiz.name; diz({ pasta: raiz.name }); }

  await pastas(todos, raiz.id);
  const nomePasta = new Map(Object.entries(mem.pastas).map(([n, id]) => [id, n]));
  const remotos = new Map(todos.filter(f => f.mimeType !== PASTA && EXT.test(f.name)).map(f => [f.id, f]));
  const pastaDe = (f: Remoto) => nomePasta.get(f.parents?.[0] ?? '') ?? null;
  const idPasta = (n: string | null) => (n && mem.pastas[n]) || raiz!.id;
  const guarda = (id: string, f: Remoto, base: Base) => { mem.itens[id] = { rid: f.id, md5: f.md5Checksum ?? '', nome: f.name.replace(EXT, ''), pasta: pastaDe(f), base }; return lembrar(); };

  // Apagados de vez aqui. Só o que foi apagado de propósito sai do Drive; um acervo que sumiu não leva a nuvem junto.
  for (const id of acervo().apagados) { const it = mem.itens[id]; if (it && remotos.has(it.rid)) { await ajustar(it.rid, { trashed: true }); remotos.delete(it.rid); } delete mem.itens[id]; }
  if (acervo().apagados.length) { await lembrar(); mudar(() => ({ apagados: [] }), true); }

  for (const { id } of [...acervo().desenhos]) {
    if (emUso?.id === id) await emUso.guardar();
    const d = acervo().desenhos.find(x => x.id === id), it = mem.itens[id];
    if (!d) continue;
    const f = it && remotos.get(it.rid);
    if (d.lixo) {
      if (f && f.md5Checksum !== it.md5) { mudarDesenho(id, { lixo: undefined }, true); } // mexeram nele em outro aparelho: volta
      else { if (f) { await ajustar(f.id, { trashed: true }); remotos.delete(f.id); } if (it) { delete mem.itens[id]; await lembrar(); } continue; }
    }
    const texto = await lerDesenho(id);
    if (texto === null) continue;
    const L = partes(texto);
    if (!f) {
      if (it && igual(L.elements, it.base) && emUso?.id !== id) { delete mem.itens[id]; await lembrar(); mudarDesenho(id, { lixo: Date.now() }, true); continue; } // apagado em outro aparelho
      const n = await enviar(texto, { nome: `${d.nome}.excalidraw`, pasta: idPasta(d.pasta) });
      await guarda(id, n, retrato(L.elements));
      continue;
    }
    remotos.delete(f.id);
    let atual = f;
    const mudouAqui = !igual(L.elements, it.base), mudouLa = f.md5Checksum !== it.md5;
    if (mudouLa || mudouAqui) {
      // Confere de novo na hora de enviar: outro aparelho pode ter salvo durante esta passada.
      if (mudouAqui && !mudouLa) atual = await verRemoto(f.id);
      if (atual.md5Checksum !== it.md5) {
        // O que ainda está num tema antigo passa para o de agora antes de juntar; o que vem de fora nunca vai para um antigo.
        const R = partes(await baixar(f.id)), antes = L.prumodraw?.tema, tema = eAntigo(antes) ? temaDoApp(acervo().config.tema).id : antes;
        if (tema !== antes) Object.assign(L, { elements: recolorir(L.elements as any[], antes, tema), prumodraw: { ...L.prumodraw, tema } });
        const deLa = recolorir(R.elements as any[], R.prumodraw?.tema, tema) as Peca[];
        const els = juntar(L.elements, deLa, it.base), usados = new Set(els.map(e => (e as any).fileId).filter(Boolean));
        const novo = JSON.stringify({ ...L, elements: els, files: Object.fromEntries(Object.entries({ ...R.files, ...L.files }).filter(([k]) => usados.has(k))) });
        await gravarDesenho(id, novo);
        mudarDesenho(id, { mexido: mudouAqui ? Date.now() : Date.parse(atual.modifiedTime) }, true);
        if (emUso?.id === id) await emUso.aplicar(novo, retrato(L.elements));
        if (!igual(els, retrato(R.elements))) atual = await enviar(novo, { id: f.id });
        await guarda(id, { ...atual, name: `${it.nome}.excalidraw`, parents: [idPasta(it.pasta)] }, retrato(els));
      } else {
        atual = await enviar(texto, { id: f.id });
        await guarda(id, { ...atual, name: `${it.nome}.excalidraw`, parents: [idPasta(it.pasta)] }, retrato(L.elements));
      }
    }
    // Nome e pasta: vale quem mudou; se os dois mudaram, vale o deste aparelho.
    const nomeLa = f.name.replace(EXT, ''), pastaLa = pastaDe(f), k = mem.itens[id], muda = d.nome !== k.nome, move = d.pasta !== k.pasta;
    if ((muda && d.nome !== nomeLa) || (move && d.pasta !== pastaLa)) await ajustar(f.id, muda ? { name: `${d.nome}.excalidraw` } : {}, move && d.pasta !== pastaLa ? { de: f.parents ?? [], para: idPasta(d.pasta) } : undefined);
    const nome = muda ? d.nome : nomeLa, pasta = move ? d.pasta : pastaLa;
    if (nome !== d.nome || pasta !== d.pasta) mudarDesenho(id, { nome, pasta }, true);
    if (nome !== k.nome || pasta !== k.pasta) { mem.itens[id] = { ...k, nome, pasta }; await lembrar(); }
  }

  // O que sobrou só existe no Drive.
  const conhecidos = new Map(Object.entries(mem.itens).map(([id, i]) => [i.rid, id]));
  for (const f of remotos.values()) {
    const velho = conhecidos.get(f.id);
    if (velho) delete mem.itens[velho];
    let j;
    const t = await baixar(f.id);
    try { j = partes(t); } catch { console.warn('não é um desenho:', f.name); continue; }
    const els = j.elements as any[], tipo = els.some(e => e.type === 'image') ? 'imagem' : els.some(e => e.type === 'arrow') ? 'fluxo' : 'livre';
    const id = await criar(f.name.replace(EXT, ''), tipo, pastaDe(f), t, { mexido: Date.parse(f.modifiedTime), criado: Date.parse(f.createdTime) });
    await guarda(id, f, retrato(j.elements));
  }
}

async function pastas(todos: Remoto[], raiz: string) {
  const la = todos.filter(f => f.mimeType === PASTA && f.parents?.includes(raiz)), porId = new Map(la.map(f => [f.id, f]));
  for (const [nome, id] of Object.entries(mem.pastas)) {
    const f = porId.get(id), aqui = acervo().pastas.includes(nome);
    if (!f) { // sumiu do Drive
      delete mem.pastas[nome];
      if (aqui && !acervo().desenhos.some(d => d.pasta === nome && !d.lixo && !mem.itens[d.id])) mudar(a => ({ pastas: a.pastas.filter(p => p !== nome) }), true);
    } else if (!aqui) { // apagada ou renomeada aqui; só sai do Drive se estiver vazia
      delete mem.pastas[nome];
      if (!todos.some(x => x.parents?.includes(id) && !Object.entries(mem.itens).some(([k, i]) => i.rid === x.id && acervo().desenhos.find(d => d.id === k)?.pasta !== nome))) {
        const novo = acervo().pastas.find(p => !mem.pastas[p] && !la.some(x => x.name === p));
        if (novo) { await ajustar(id, { name: novo }); mem.pastas[novo] = id; for (const i of Object.values(mem.itens)) if (i.pasta === nome) i.pasta = novo; f.name = novo; }
        else { for (const x of todos) if (x.parents?.includes(id)) { await ajustar(x.id, {}, { de: [id], para: raiz }); x.parents = [raiz]; } await ajustar(id, { trashed: true }); porId.delete(id); for (const i of Object.values(mem.itens)) if (i.pasta === nome) i.pasta = null; }
      }
    } else if (f.name !== nome && !acervo().pastas.includes(f.name)) { // renomeada no Drive
      delete mem.pastas[nome]; mem.pastas[f.name] = id;
      for (const i of Object.values(mem.itens)) if (i.pasta === nome) i.pasta = f.name;
      mudar(a => ({ pastas: a.pastas.map(p => p === nome ? f.name : p), desenhos: a.desenhos.map(d => d.pasta === nome ? { ...d, pasta: f.name } : d) }), true);
    }
  }
  for (const f of porId.values()) if (!Object.values(mem.pastas).includes(f.id) && !mem.pastas[f.name]) { mem.pastas[f.name] = f.id; if (!acervo().pastas.includes(f.name)) mudar(a => ({ pastas: [...a.pastas, f.name] }), true); }
  for (const nome of acervo().pastas) if (!mem.pastas[nome]) mem.pastas[nome] = (await criarPasta(nome, raiz)).id;
  await lembrar();
}
