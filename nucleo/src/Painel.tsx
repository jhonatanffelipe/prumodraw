import { CaptureUpdateAction, newElementWith, restoreElements } from '@excalidraw/excalidraw';
import type { AppState } from '@excalidraw/excalidraw/types';
import { AlignCenter, AlignLeft, AlignRight, Ban, BringToFront, ClipboardPaste, Copy, Group, ImagePlus, Lock, LockOpen, PencilLine, SendToBack, Trash2, Ungroup } from 'lucide-react';
import { PECAS, type Api, type El, type Peca } from './cena';
import { atalho, CANETA, type Ferramenta } from './Editor';
import { LETRAS } from './letras';
import { corDaCaneta, corDaMarca, eMarca, NOME_COR, SLOTS, type Tema } from './temas';
import { avisar, Botao, Chave, Escolha, Regua } from './ui';

interface Base { api: Api; st: AppState; els: readonly El[]; escolhidos: El[]; tema: Tema }
const invisivel = (e: El) => !!(e.customData as any)?.base;

/** Muda os escolhidos (e o texto dentro deles) e deixa valendo para o que vier depois. */
function aplicar({ api, st }: Pick<Base, 'api' | 'st'>, m: Record<string, unknown> | ((e: El) => Record<string, unknown>), atual: Record<string, unknown>, serve: (e: El) => boolean, texto = false) {
  const muda = (e: El) => { const dentro = 'containerId' in e && e.containerId && st.selectedElementIds[e.containerId]; return !e.isDeleted && (st.selectedElementIds[e.id] || (texto && dentro)) && serve(e); };
  let els = api.getSceneElementsIncludingDeleted() as readonly El[];
  const mudou = els.some(muda);
  if (mudou) {
    els = els.map(e => muda(e) ? newElementWith(e as any, (typeof m === 'function' ? m(e) : m) as any) : e);
    if (texto) {
      const novos = new Map(restoreElements(els.filter(e => !e.isDeleted), null, { refreshDimensions: true }).map(e => [e.id, e]));
      els = els.map(e => e.type === 'text' && novos.has(e.id) && muda({ ...e } as El) ? { ...(novos.get(e.id) as any as object), version: e.version + 1, versionNonce: Date.now() % 1e9 } as El : e);
    }
  }
  api.updateScene({ ...(mudou && { elements: els }), appState: atual as any, captureUpdate: CaptureUpdateAction.IMMEDIATELY });
}

const comum = <T,>(els: El[], f: (e: any) => T | undefined, padrao: T): T | null => {
  const v = els.map(f).filter(x => x !== undefined) as T[];
  return v.length ? v.every(x => x === v[0]) ? v[0] : null : padrao;
};

/** O marca-texto tem cores próprias: o painel mostra as dele quando é só ele que está em uso. */
const coresDe = (escolhidos: El[], ferr: Ferramenta, tema: Tema) => (escolhidos.length ? escolhidos.every(e => eMarca(e, tema)) : ferr === 'marca') ? tema.marcas : tema.canetas;
/** Numa escolha misturada, cada um recebe a mesma cor na sua versão. */
const mudarCor = (b: Pick<Base, 'api' | 'st'>, cor: string, tema: Tema, ferr: Ferramenta) => aplicar(b, e => ({ strokeColor: eMarca(e, tema) ? corDaMarca(cor, tema) : corDaCaneta(cor, tema) }), { currentItemStrokeColor: ferr === 'marca' ? corDaMarca(cor, tema) : corDaCaneta(cor, tema) }, e => !invisivel(e) && e.type !== 'image');

const Cores = ({ valor, cores, muda, vazio, rotulo }: { valor: string | null; cores: Record<string, string>; muda: (c: string) => void; vazio?: boolean; rotulo: string }) => <div className="cores" role="radiogroup" aria-label={rotulo}>
  {vazio && <button role="radio" aria-checked={valor === 'transparent'} aria-label="Sem fundo" className={valor === 'transparent' ? 'ativo' : ''} onClick={() => muda('transparent')}><Ban size={15} /></button>}
  {SLOTS.map(s => <button key={s} role="radio" aria-checked={valor === cores[s]} aria-label={NOME_COR[s]} title={NOME_COR[s]} className={valor === cores[s] ? 'ativo' : ''} style={{ background: cores[s] }} onClick={() => muda(cores[s])} />)}
</div>;

export function CoresRapidas({ api, st, escolhidos, tema, ferr }: Base & { ferr: Ferramenta }) {
  const riscos = escolhidos.filter(e => !invisivel(e) && e.type !== 'image'), cor = comum(riscos, e => e.strokeColor, st.currentItemStrokeColor);
  return <div className="rapidas"><Cores rotulo="Cor" valor={cor} cores={coresDe(riscos, ferr, tema)} muda={c => mudarCor({ api, st }, c, tema, ferr)} /></div>;
}

const Forma = ({ id }: { id: Peca }) => <svg width="46" height="28" viewBox="0 0 46 28" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeDasharray={id === 'nota' ? '4 3' : undefined}>
  {id === 'inicio' ? <ellipse cx="23" cy="14" rx="19" ry="10" /> : id === 'decisao' ? <path d="M23 2 43 14 23 26 3 14z" /> : id === 'dados' ? <path d="M11 4H43L35 24H3z" />
    : id === 'banco' ? <><path d="M10 7v14c0 3 6 5 13 5s13-2 13-5V7" /><ellipse cx="23" cy="7" rx="13" ry="4.6" /></> : <rect x="4" y="4" width="38" height="20" rx={id === 'processo' ? 4 : 0} />}</svg>;

export function Painel({ api, st, els, escolhidos, ferr, tema, letra, usar, colar, trazer, peca }: Base & { ferr: Ferramenta; letra: number; usar: (f: Ferramenta) => void; colar: () => void; trazer: () => void; peca: (p: Peca) => void }) {
  const b = { api, st }, tem = escolhidos.length > 0;
  const visiveis = escolhidos.filter(e => !invisivel(e));
  const tipo = (...t: string[]) => tem ? escolhidos.some(e => t.includes(e.type)) : t.includes(ferr === 'marca' ? 'freedraw' : ferr);
  const imagens = els.filter(e => e.type === 'image'), daVez = escolhidos.some(e => e.type === 'image') ? escolhidos.filter(e => e.type === 'image') : imagens;
  const textos = tem ? els.filter(e => e.type === 'text' && (st.selectedElementIds[e.id] || (e.containerId && st.selectedElementIds[e.containerId]))) : [];
  const riscaveis = visiveis.filter(e => e.type !== 'image');
  const cheias = visiveis.filter(e => ['rectangle', 'ellipse', 'diamond', 'line', 'freedraw'].includes(e.type));
  const riscando = !tem && ['freedraw', 'marca', 'rectangle', 'ellipse', 'diamond', 'arrow', 'line', 'text'].includes(ferr);
  const comTraco = tem ? riscaveis.some(e => e.type !== 'text') : riscando && ferr !== 'text';
  const comFundo = tem ? cheias.some(e => e.type !== 'freedraw') : ['rectangle', 'ellipse', 'diamond'].includes(ferr);
  const comLetra = tem ? textos.length > 0 : ferr === 'text';
  const comSeta = tipo('arrow');
  const mao = tem ? riscaveis.filter(e => e.type !== 'text').every(e => e.type === 'freedraw') : ferr === 'freedraw' || ferr === 'marca';
  const fundo = comum(cheias, e => e.backgroundColor, st.currentItemBackgroundColor);
  const seta = comum(escolhidos.filter(e => e.type === 'arrow'), e => e.elbowed ? 'elbow' : e.roundness ? 'round' : 'sharp', st.currentItemArrowType as string);
  const nome = !tem ? '' : escolhidos.length === 1 || escolhidos.every(e => e.groupIds[0] && e.groupIds[0] === escolhidos[0].groupIds[0]) ? 'Escolhido' : `${escolhidos.length} escolhidos`;

  const mexerImagem = (m: Record<string, unknown>) => { const ids = new Set(daVez.map(e => e.id)); api.updateScene({ elements: api.getSceneElementsIncludingDeleted().map(e => ids.has(e.id) ? newElementWith(e as any, m as any) : e), ...(!!m.locked && { appState: { selectedElementIds: {} } }), captureUpdate: CaptureUpdateAction.IMMEDIATELY }); };
  // O tipo da seta muda o caminho dela, e essa conta só existe no painel do próprio Excalidraw, que fica escondido.
  const tipoSeta = (t: string) => { api.updateScene({ appState: { openMenu: 'shape' }, captureUpdate: CaptureUpdateAction.NEVER }); setTimeout(() => { const i = document.querySelector<HTMLElement>(`[data-testid="${t}-arrow"]`); if (i) i.click(); else avisar('Escolha a seta de novo e tente outra vez.'); api.updateScene({ appState: { openMenu: null }, captureUpdate: CaptureUpdateAction.NEVER }); }, 40); };

  return <div className="props">
    {ferr === 'fluxo' && <section><h4>Formas de fluxo</h4><div className="pecas">{PECAS.map(p => <button key={p.id} onClick={() => peca(p.id)}><Forma id={p.id} />{p.nome}</button>)}</div><p>{tem ? 'Tocar numa forma liga ela na escolhida.' : 'Escolha uma forma do desenho para ligar a próxima nela.'}</p></section>}
    {nome && <section className="acoes"><h4>{nome}</h4><div>
      <Botao nome="Duplicar" icone={<Copy size={18} />} faz={() => atalho('d', { ctrl: true, code: 'KeyD' })} />
      {textos.length > 0 && escolhidos.length <= 4 && <Botao nome="Editar texto" icone={<PencilLine size={18} />} faz={() => { const c = textos[0] as any, id = c.containerId ?? c.id; api.updateScene({ appState: { selectedElementIds: { [id]: true }, selectedGroupIds: {} }, captureUpdate: CaptureUpdateAction.NEVER }); setTimeout(() => atalho('Enter'), 30); }} />}
      <Botao nome="Trazer para a frente" icone={<BringToFront size={18} />} faz={() => atalho(']', { ctrl: true, shift: true, code: 'BracketRight' })} />
      <Botao nome="Mandar para trás" icone={<SendToBack size={18} />} faz={() => atalho('[', { ctrl: true, shift: true, code: 'BracketLeft' })} />
      {Object.keys(st.selectedGroupIds).some(g => st.selectedGroupIds[g]) ? <Botao nome="Desagrupar" icone={<Ungroup size={18} />} faz={() => atalho('g', { ctrl: true, shift: true, code: 'KeyG' })} />
        : escolhidos.length > 1 && <Botao nome="Agrupar" icone={<Group size={18} />} faz={() => atalho('g', { ctrl: true, code: 'KeyG' })} />}
      <Botao nome="Apagar" icone={<Trash2 size={18} />} classe="perigo" faz={() => atalho('Delete')} />
    </div></section>}
    {(comTraco || comLetra) && <section><h4>Cor</h4><Cores rotulo="Cor" valor={comum(riscaveis, e => e.strokeColor, st.currentItemStrokeColor)} cores={coresDe(riscaveis, ferr, tema)} muda={c => mudarCor(b, c, tema, ferr)} /></section>}
    {comFundo && <section><h4>Fundo</h4><Cores rotulo="Fundo" vazio valor={fundo} cores={tema.fundos} muda={c => aplicar(b, { backgroundColor: c }, { currentItemBackgroundColor: c }, e => !invisivel(e) && ['rectangle', 'ellipse', 'diamond', 'line'].includes(e.type) && !(e.type === 'line' && e.groupIds.length > 0 && e.backgroundColor === 'transparent'))} />
      {fundo !== 'transparent' && <Escolha nome="Preenchimento" valor={comum(cheias, e => e.fillStyle, st.currentItemFillStyle)} itens={[['solid', 'cheio'], ['hachure', 'riscado'], ['cross-hatch', 'xadrez']]} muda={v => aplicar(b, { fillStyle: v }, { currentItemFillStyle: v }, () => true)} />}</section>}
    {comTraco && <section><h4>Traço</h4>
<Regua nome="Espessura" unidade=" px" min={1} max={mao ? 40 : 16} valor={Math.round((comum(riscaveis.filter(e => e.type !== 'text'), e => e.strokeWidth, st.currentItemStrokeWidth) ?? st.currentItemStrokeWidth) * (mao ? CANETA : 1))} muda={v => { const w = mao ? v / CANETA : v; aplicar(b, { strokeWidth: w }, { currentItemStrokeWidth: w }, e => e.type !== 'text' && (e.type === 'freedraw') === mao); }} />
      {!tipo('freedraw') && <>
        <Escolha nome="Linha" valor={comum(riscaveis, e => e.strokeStyle, st.currentItemStrokeStyle)} itens={[['solid', 'cheia'], ['dashed', 'traços'], ['dotted', 'pontos']]} muda={v => aplicar(b, { strokeStyle: v }, { currentItemStrokeStyle: v }, () => true)} />
        <Escolha nome="Jeito" valor={comum(riscaveis, e => e.roughness, st.currentItemRoughness)} itens={[[0, 'reto'], [1, 'à mão'], [2, 'solto']]} muda={v => aplicar(b, { roughness: v }, { currentItemRoughness: v }, () => true)} />
      </>}
      <Regua nome="Opacidade" unidade="%" min={10} max={100} passo={5} valor={comum(riscaveis, e => e.opacity, st.currentItemOpacity) ?? 100} muda={v => aplicar(b, { opacity: v }, { currentItemOpacity: v }, e => e.type !== 'image', true)} /></section>}
    {comSeta && <section><h4>Seta</h4>
      <Escolha nome="Caminho da seta" valor={seta} itens={[['sharp', 'reta'], ['round', 'curva'], ['elbow', 'em L']]} muda={tipoSeta} />
      <Escolha nome="Pontas" valor={comum(escolhidos.filter(e => e.type === 'arrow'), e => e.startArrowhead ? 'duas' : e.endArrowhead ? 'uma' : 'nenhuma', st.currentItemStartArrowhead ? 'duas' : st.currentItemEndArrowhead ? 'uma' : 'nenhuma')} itens={[['nenhuma', 'sem ponta'], ['uma', 'uma'], ['duas', 'duas']]}
        muda={v => { const i = v === 'duas' ? 'arrow' : null, f = v === 'nenhuma' ? null : 'arrow'; aplicar(b, { startArrowhead: i, endArrowhead: f }, { currentItemStartArrowhead: i, currentItemEndArrowhead: f }, e => e.type === 'arrow'); }} /></section>}
    {comLetra && <section><h4>Letra</h4>
      <div className="letras">{LETRAS.map(l => { const v = comum(textos, (e: any) => e.fontFamily, st.currentItemFontFamily as number); return <button key={l.id} aria-pressed={v === l.id} className={v === l.id ? 'ativo' : ''} style={{ fontFamily: l.familia, fontSize: l.t }} onClick={async () => { await document.fonts.load(`20px ${l.familia}`).catch(() => {}); aplicar(b, { fontFamily: l.id, lineHeight: l.linha }, { currentItemFontFamily: l.id }, e => e.type === 'text', true); }}>{l.nome}</button>; })}</div>
      <Escolha nome="Tamanho" valor={comum(textos, (e: any) => Math.round(e.fontSize), st.currentItemFontSize)} itens={[[16, 'P', 'Pequeno'], [20, 'M', 'Médio'], [28, 'G', 'Grande'], [36, 'GG', 'Enorme']]} muda={v => aplicar(b, { fontSize: v }, { currentItemFontSize: v }, e => e.type === 'text', true)} />
      <Escolha nome="Alinhamento" valor={comum(textos, (e: any) => e.textAlign, st.currentItemTextAlign)} itens={[['left', <AlignLeft size={17} />, 'À esquerda'], ['center', <AlignCenter size={17} />, 'No centro'], ['right', <AlignRight size={17} />, 'À direita']]} muda={v => aplicar(b, { textAlign: v }, { currentItemTextAlign: v }, e => e.type === 'text', true)} /></section>}
    {imagens.length > 0 && (escolhidos.some(e => e.type === 'image') || (!tem && ferr !== 'fluxo')) && <section><h4>Imagem</h4>
      <Chave nome="Travar a imagem" dica="para riscar por cima sem ela sair do lugar" valor={daVez.every(e => e.locked)} muda={v => { mexerImagem({ locked: v }); if (!v) usar('selection'); }} />
      <Regua nome="Opacidade da imagem" unidade="%" min={10} max={100} passo={5} valor={daVez[0].opacity} muda={v => mexerImagem({ opacity: v })} /></section>}
    {!tem && !riscando && ferr !== 'fluxo' && <section><h4>{ferr === 'eraser' ? 'Borracha' : ferr === 'hand' ? 'Mover a tela' : 'Nada escolhido'}</h4><p>{ferr === 'eraser' ? 'Passe por cima do que quer apagar. Imagem travada não é apagada.' : ferr === 'hand' ? 'Arraste para mover. Dois dedos aproximam em qualquer ferramenta.' : 'Toque numa forma para mudar cor, traço e letra. Toque duas vezes para escrever.'}</p></section>}
    {!tem && ferr !== 'fluxo' && <section><h4>Trazer imagem</h4><div className="lado"><button className="botao" onClick={colar}><ClipboardPaste size={16} />Colar</button><button className="botao" onClick={trazer}><ImagePlus size={16} />Escolher</button></div></section>}
    {tem && escolhidos.some(e => e.type !== 'image') && <section><button className="botao largo" onClick={() => atalho('l', { ctrl: true, shift: true, code: 'KeyL' })}>{escolhidos.every(e => e.locked) ? <><LockOpen size={16} />Destravar</> : <><Lock size={16} />Travar no lugar</>}</button></section>}
  </div>;
}
