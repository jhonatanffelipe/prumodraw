import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Check, X } from 'lucide-react';

// ── janelas: perguntar, confirmar, menu e aviso ────────────────────

type Item = { nome: string; icone?: ReactNode; faz: () => void; perigo?: boolean; marcado?: boolean } | null;
type Janela =
  | { k: 'pergunta'; titulo: string; valor: string; botao: string; ok: (v: string | null) => void }
  | { k: 'confirma'; titulo: string; texto: string; botao: string; ok: (v: boolean) => void }
  | { k: 'menu'; x: number; y: number; itens: Item[] };

let janela: Janela | null = null, recado: { texto: string; acao?: string; faz?: () => void; erro?: boolean } | null = null, relogio = 0;
const ouvintes = new Set<() => void>();
const avisa = () => ouvintes.forEach(f => f());
const ouvir = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };
const por = (j: Janela | null) => { janela = j; avisa(); };

export const perguntar = (titulo: string, valor = '', botao = 'Salvar') => new Promise<string | null>(ok => por({ k: 'pergunta', titulo, valor, botao, ok }));
export const confirmar = (titulo: string, texto: string, botao: string) => new Promise<boolean>(ok => por({ k: 'confirma', titulo, texto, botao, ok }));
export const menu = (e: { currentTarget: Element }, itens: Item[]) => { const r = e.currentTarget.getBoundingClientRect(); por({ k: 'menu', x: r.right, y: r.bottom + 4, itens }); };
export const avisar = (texto: string, o: { acao?: string; faz?: () => void; erro?: boolean } = {}) => {
  recado = { texto, ...o }; avisa();
  clearTimeout(relogio); relogio = window.setTimeout(() => { recado = null; avisa(); }, o.erro ? 7000 : 4000);
};
export const tentar = async <T,>(f: () => Promise<T>) => { try { return await f(); } catch (e) { console.error(e); avisar(e instanceof Error ? e.message : String(e), { erro: true }); } };

/** O botão voltar do Android fecha a janela aberta antes de sair da tela. */
export const fecharJanela = () => { if (!janela) return false; const j = janela; por(null); if (j.k === 'pergunta') j.ok(null); if (j.k === 'confirma') j.ok(false); return true; };

export function Janelas() {
  const j = useSyncExternalStore(ouvir, () => janela), r = useSyncExternalStore(ouvir, () => recado);
  return <>
    {j?.k === 'pergunta' && <Pergunta key={j.titulo} j={j} />}
    {j?.k === 'confirma' && <div className="veu" onClick={fecharJanela}><div className="caixa" role="alertdialog" aria-label={j.titulo} onClick={e => e.stopPropagation()}>
      <h2>{j.titulo}</h2><p>{j.texto}</p>
      <footer><button className="botao" onClick={fecharJanela}>Cancelar</button><button className="botao cheio" onClick={() => { por(null); j.ok(true); }}>{j.botao}</button></footer>
    </div></div>}
    {j?.k === 'menu' && <Menu j={j} />}
    {r && <div className={'recado' + (r.erro ? ' erro' : '')} role="status"><span>{r.texto}</span>{r.acao && <button onClick={() => { recado = null; avisa(); r.faz?.(); }}>{r.acao}</button>}</div>}
  </>;
}

function Pergunta({ j }: { j: Extract<Janela, { k: 'pergunta' }> }) {
  const [v, setV] = useState(j.valor), campo = useRef<HTMLInputElement>(null);
  useEffect(() => { campo.current?.focus(); campo.current?.select(); }, []);
  const ok = () => { if (!v.trim()) return; por(null); j.ok(v.trim()); };
  return <div className="veu" onClick={fecharJanela}><form className="caixa" onClick={e => e.stopPropagation()} onSubmit={e => { e.preventDefault(); ok(); }}>
    <h2>{j.titulo}</h2>
    <input ref={campo} value={v} maxLength={80} aria-label={j.titulo} onChange={e => setV(e.target.value)} />
    <footer><button type="button" className="botao" onClick={fecharJanela}>Cancelar</button><button className="botao cheio" disabled={!v.trim()}>{j.botao}</button></footer>
  </form></div>;
}

function Menu({ j }: { j: Extract<Janela, { k: 'menu' }> }) {
  const ref = useRef<HTMLDivElement>(null), [pos, setPos] = useState({ left: -999, top: 0 });
  useEffect(() => {
    const r = ref.current!.getBoundingClientRect();
    setPos({ left: Math.max(8, Math.min(j.x - r.width, innerWidth - r.width - 8)), top: Math.max(8, Math.min(j.y, innerHeight - r.height - 8)) });
  }, [j]);
  return <div className="veu claro" onClick={fecharJanela}><div ref={ref} className="menu" role="menu" style={pos} onClick={e => e.stopPropagation()}>
    {j.itens.map((i, n) => i ? <button key={n} role="menuitem" className={i.perigo ? 'perigo' : ''} onClick={() => { por(null); i.faz(); }}>{i.icone}<span>{i.nome}</span>{i.marcado && <Check size={15} />}</button> : <hr key={n} />)}
  </div></div>;
}

// ── peças ──────────────────────────────────────────────────────────

export const Botao = ({ nome, icone, faz, ativo, desligado, classe = '' }: { nome: string; icone: ReactNode; faz: (e: React.MouseEvent) => void; ativo?: boolean; desligado?: boolean; classe?: string }) =>
  <button className={`icone ${classe}${ativo ? ' ativo' : ''}`} title={nome} aria-label={nome} aria-pressed={ativo} disabled={desligado} onClick={faz}>{icone}</button>;

export function Escolha<T extends string | number>({ valor, itens, muda, nome }: { valor: T | null; itens: [T, ReactNode, string?][]; muda: (v: T) => void; nome: string }) {
  return <div className="escolha" role="radiogroup" aria-label={nome}>{itens.map(([v, r, t]) => <button key={v} role="radio" aria-checked={v === valor} aria-label={t} title={t} className={v === valor ? 'ativo' : ''} onClick={() => muda(v)}>{r}</button>)}</div>;
}

export const Chave = ({ nome, dica, valor, muda }: { nome: string; dica?: string; valor: boolean; muda: (v: boolean) => void }) =>
  <label className="chave"><span>{nome}{dica && <small>{dica}</small>}</span><input type="checkbox" role="switch" checked={valor} onChange={e => muda(e.target.checked)} /><i /></label>;

export const Regua = ({ nome, valor, min, max, passo = 1, unidade = '', muda }: { nome: string; valor: number; min: number; max: number; passo?: number; unidade?: string; muda: (v: number) => void }) =>
  <label className="regua"><span>{nome}<b>{valor}{unidade}</b></span><input type="range" min={min} max={max} step={passo} value={valor} style={{ '--p': `${(valor - min) / (max - min) * 100}%` } as React.CSSProperties} onChange={e => muda(+e.target.value)} /></label>;

export const Fechar = ({ faz }: { faz: () => void }) => <Botao nome="Fechar" icone={<X size={19} />} faz={faz} />;

export const useLargura = () => useSyncExternalStore(f => { addEventListener('resize', f); return () => removeEventListener('resize', f); }, () => innerWidth);

export const pegarArquivo = (aceita: string) => new Promise<File | null>(ok => {
  const i = document.createElement('input');
  i.type = 'file'; i.accept = aceita;
  i.onchange = () => ok(i.files?.[0] ?? null);
  i.oncancel = () => ok(null);
  i.click();
});
export const comoUrl = (f: Blob) => new Promise<string>((ok, erro) => { const l = new FileReader(); l.onload = () => ok(l.result as string); l.onerror = () => erro(l.error); l.readAsDataURL(f); });
