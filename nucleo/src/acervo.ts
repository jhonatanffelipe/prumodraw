import { useSyncExternalStore } from 'react';
import { plataforma } from './plataforma';
import { temaDoApp } from './temas';

export type Tipo = 'livre' | 'fluxo' | 'imagem';
export interface Desenho { id: string; nome: string; tipo: Tipo; pasta: string | null; criado: number; mexido: number; favorito?: boolean; lixo?: number }
export interface Config { tema: string; letra: number; pontos: boolean; dedoDesenha: boolean }
interface Acervo { desenhos: Desenho[]; pastas: string[]; config: Config; abertos: string[]; apagados: string[] }

let estado: Acervo = { desenhos: [], pastas: [], abertos: [], apagados: [], config: { tema: 'claro', letra: 21, pontos: true, dedoDesenha: true } };
const ouvintes = new Set<() => void>();
let fila: Promise<void> = Promise.resolve();

const arquivo = (id: string) => `desenhos/${id}.excalidraw`;
const mini = (id: string) => `miniaturas/${id}.txt`;

export async function carregar() {
  try {
    const t = await plataforma.ler('acervo.json');
    if (t) { const v = JSON.parse(t); estado = { ...estado, ...v, config: { ...estado.config, ...v.config, tema: temaDoApp(v.config?.tema).id } }; }
  } catch (e) { console.error('acervo', e); }
  // O que está na lixeira há mais de 30 dias sai de vez.
  const limite = Date.now() - 30 * 864e5;
  for (const d of estado.desenhos.filter(d => d.lixo && d.lixo < limite)) await excluir(d.id);
}

/** Avisa a sincronização. O que ela mesma muda vem com `quieto`, para não dar voltas. */
let gancho = () => {};
export const ouvirMudanca = (f: () => void) => { gancho = f; };

export function mudar(f: (a: Acervo) => Partial<Acervo>, quieto = false) {
  estado = { ...estado, ...f(estado) };
  ouvintes.forEach(o => o());
  if (!quieto) gancho();
  const texto = JSON.stringify(estado);
  fila = fila.then(() => plataforma.gravar('acervo.json', texto)).catch(e => console.error('gravar acervo', e));
}

export const ver = () => estado;
export const useAcervo = () => useSyncExternalStore(o => { ouvintes.add(o); return () => ouvintes.delete(o); }, ver);

export const mudarDesenho = (id: string, m: Partial<Desenho>, quieto = false) => mudar(a => ({ desenhos: a.desenhos.map(d => d.id === id ? { ...d, ...m } : d) }), quieto);
export const mudarConfig = (m: Partial<Config>) => mudar(a => ({ config: { ...a.config, ...m } }));

export const lerDesenho = (id: string) => plataforma.ler(arquivo(id));
export const gravarDesenho = (id: string, json: string) => plataforma.gravar(arquivo(id), json);

const minis = new Map<string, { tema: string; src: string } | null>();
export async function lerMini(id: string) {
  if (!minis.has(id)) { const t = await plataforma.ler(mini(id)); minis.set(id, t ? { tema: t.slice(0, t.indexOf('|')), src: t.slice(t.indexOf('|') + 1) } : null); }
  return minis.get(id)!;
}
export async function gravarMini(id: string, tema: string, src: string) { minis.set(id, { tema, src }); await plataforma.gravar(mini(id), `${tema}|${src}`); }

const limpo = (n: string) => n.trim().replace(/[\\/:*?"<>|\n]+/g, '-').slice(0, 80) || 'sem-nome';
export function nomeLivre(base: string, menos?: string) {
  const usados = new Set(estado.desenhos.filter(d => d.id !== menos && !d.lixo).map(d => d.nome)), b = limpo(base);
  if (!usados.has(b)) return b;
  for (let i = 2; ; i++) if (!usados.has(`${b}-${i}`)) return `${b}-${i}`;
}

export async function criar(nome: string, tipo: Tipo, pasta: string | null, json: string, vindo?: Pick<Desenho, 'criado' | 'mexido'>) {
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 7), agora = Date.now();
  await gravarDesenho(id, json);
  mudar(a => ({ desenhos: [{ id, nome: vindo ? nome : nomeLivre(nome), tipo, pasta, criado: agora, mexido: agora, ...vindo }, ...a.desenhos] }), !!vindo);
  return id;
}

export async function excluir(id: string) {
  await plataforma.apagar(arquivo(id));
  await plataforma.apagar(mini(id));
  minis.delete(id);
  mudar(a => ({ desenhos: a.desenhos.filter(d => d.id !== id), abertos: a.abertos.filter(x => x !== id), apagados: [...a.apagados, id] }));
}

export const abrir = (id: string) => mudar(a => a.abertos.includes(id) ? {} : { abertos: [...a.abertos, id] });
export const fechar = (id: string) => mudar(a => ({ abertos: a.abertos.filter(x => x !== id) }));
export const paraLixeira = (id: string) => mudar(a => ({ abertos: a.abertos.filter(x => x !== id), desenhos: a.desenhos.map(d => d.id === id ? { ...d, lixo: Date.now() } : d) }));

export const quando = (t: number) => {
  const m = Math.round((Date.now() - t) / 6e4), d = new Date(t), h = new Date();
  if (m < 1) return 'agora';
  if (m < 60) return `há ${m} min`;
  const hora = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === h.toDateString()) return `hoje, ${hora}`;
  h.setDate(h.getDate() - 1);
  if (d.toDateString() === h.toDateString()) return `ontem, ${hora}`;
  return d.toLocaleDateString('pt-BR');
};
