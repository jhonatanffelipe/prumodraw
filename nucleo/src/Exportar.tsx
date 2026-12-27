import { useEffect, useState } from 'react';
import { Save, Share2 } from 'lucide-react';
import { exportar, medida, quadro, separar, type Api, type El, type Opcoes } from './cena';
import { plataforma } from './plataforma';
import type { Tema } from './temas';
import { avisar, Escolha, Fechar, tentar } from './ui';

const FORMATOS: [Opcoes['formato'], string, string][] = [['png', 'PNG', 'imagem comum'], ['svg', 'SVG', 'não perde nitidez'], ['pdf', 'PDF', 'para imprimir'], ['excalidraw', '.excalidraw', 'abre no Excalidraw']];

export function Exportar({ api, nome, tema, fecha }: { api: Api; nome: string; tema: Tema; fecha: () => void }) {
  const esc = api.getAppState().selectedElementIds, todos = api.getSceneElements() as readonly El[];
  const temEsc = Object.keys(esc).length > 0, temImg = todos.some(e => e.type === 'image') && todos.some(e => e.type !== 'image');
  const [o, setO] = useState<Opcoes>({ formato: 'png', escala: 2, fundo: 'tema', oque: 'tudo' }), [src, setSrc] = useState(''), [ocupado, setOcupado] = useState(false);
  const els = separar(todos, esc, o.oque), [l, a] = medida(els, o.formato === 'svg' || o.formato === 'pdf' ? 1 : o.escala);
  useEffect(() => { let vale = true; if (els.length) quadro(els, api.getFiles(), o, tema, 1, 900).then(c => vale && setSrc(c.toDataURL())).catch(e => console.error('prévia', e)); return () => { vale = false; }; }, [o.fundo, o.oque, o.formato, tema]);
  const fundos: [Opcoes['fundo'], string][] = o.formato === 'excalidraw' ? [] : [...(tema.claro ? [['tema', 'branco']] : [['tema', 'escuro'], ['claro', 'branco']]) as [Opcoes['fundo'], string][], ...(o.formato === 'pdf' ? [] : [['transparente', 'sem fundo']]) as [Opcoes['fundo'], string][]];
  const gerar = (f: (nome: string, tipo: string, b: Blob) => Promise<void>) => { setOcupado(true); tentar(async () => { const r = await exportar(els, api.getFiles(), o, tema); await f(`${nome}.${r.ext}`, r.tipo, r.blob); }).finally(() => setOcupado(false)); };

  return <div className="veu" onClick={fecha}><div className="exportar" role="dialog" aria-label={`Exportar ${nome}`} onClick={e => e.stopPropagation()}>
    <header><h2>Exportar {nome}</h2><Fechar faz={fecha} /></header>
    <div className="corpo">
      <div className={'previa' + (o.fundo === 'transparente' ? ' xadrez' : '')} style={o.fundo === 'tema' ? { background: tema.fundo } : o.fundo === 'claro' ? { background: '#fff' } : {}}>{els.length ? src && <img src={src} alt="Prévia" /> : <p className="vazio">O desenho está vazio.</p>}</div>
      <div className="opcoes">
        <h4>Formato</h4><div className="formatos">{FORMATOS.map(([id, n, d]) => <button key={id} aria-pressed={o.formato === id} className={o.formato === id ? 'ativo' : ''} onClick={() => setO({ ...o, formato: id })}><b>{n}</b>{d}</button>)}</div>
        {(o.formato === 'png' || o.formato === 'pdf') && <><h4>{o.formato === 'pdf' ? 'Nitidez' : 'Tamanho'}</h4><Escolha nome="Tamanho" valor={o.escala} itens={[[1, '1x'], [2, '2x'], [3, '3x']]} muda={v => setO({ ...o, escala: v })} /></>}
        {fundos.length > 1 && <><h4>Fundo</h4><Escolha nome="Fundo" valor={o.fundo} itens={fundos} muda={v => setO({ ...o, fundo: v })} /></>}
        {(temEsc || temImg) && <><h4>O que exportar</h4><Escolha nome="O que exportar" valor={o.oque} itens={[['tudo', 'tudo'], ...(temEsc ? [['escolhido', 'o escolhido']] as ['escolhido', string][] : []), ...(temImg ? [['riscos', 'só os riscos']] as ['riscos', string][] : [])]} muda={v => setO({ ...o, oque: v })} /></>}
      </div>
    </div>
    <footer><span>{o.formato === 'excalidraw' ? 'cores do Excalidraw' : `${l} × ${a} px`}</span>
      {plataforma.compartilhar && <button className="botao" disabled={!els.length || ocupado} onClick={() => gerar((n, t, b) => plataforma.compartilhar!(n, t, b))}><Share2 size={17} />Compartilhar</button>}
      <button className="botao cheio" disabled={!els.length || ocupado} onClick={() => gerar(async (n, t, b) => { if (await plataforma.salvarComo(n, t, b)) { avisar('Arquivo salvo.'); fecha(); } })}><Save size={17} />{ocupado ? 'Gerando…' : 'Salvar em…'}</button></footer>
  </div></div>;
}
