import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CaptureUpdateAction, Excalidraw, hashElementsVersion } from '@excalidraw/excalidraw';
import type { AppState, BinaryFiles } from '@excalidraw/excalidraw/types';
import { Circle, ClipboardPaste, Diamond, Download, Ellipsis, Eraser, Hand, Highlighter, House, Image as Img, Maximize, Minus, MousePointer2, MoveUpRight, Pencil, Plus, Redo2, SlidersHorizontal, Square, Trash2, Type, Undo2, Workflow, X } from 'lucide-react';
import { gravarDesenho, gravarMini, lerDesenho, mudar, mudarConfig, mudarDesenho, nomeLivre, paraLixeira, useAcervo, ver, type Desenho } from './acervo';
import type { Acoes } from './App';
import { alvoDe, deTexto, miniatura, paraTexto, porImagem, porPeca, repintar, type Api, type El, type Lado, type Margens } from './cena';
import { Exportar } from './Exportar';
import { IconeTipo } from './Inicio';
import { CoresRapidas, Painel } from './Painel';
import { igual, juntar, type Base } from './juntar';
import { Lacre } from './Nuvem';
import { plataforma } from './plataforma';
import { usarEditor } from './sincronia';
import { corDaCaneta, corDaMarca, corEm, type Tema } from './temas';
import { avisar, Botao, comoUrl, menu, pegarArquivo, perguntar, tentar, useLargura } from './ui';

/** O que flutua sobre a folha não pode cobrir o desenho ao enquadrar nem uma forma nova. */
const margens = (): Margens => {
  const f = document.querySelector('.editor > .ferramentas')?.getBoundingClientRect();
  return f ? { top: 64, right: 290, bottom: 56, left: f.right + 8 } : { top: 8, right: 8, bottom: 130, left: 8 };
};

/** O Excalidraw desenha a caneta 4,25 vezes mais grossa que o número guardado. */
export const CANETA = 4.25;

export type Ferramenta = 'selection' | 'hand' | 'freedraw' | 'marca' | 'eraser' | 'rectangle' | 'ellipse' | 'diamond' | 'arrow' | 'line' | 'text' | 'imagem' | 'fluxo';
const FERRAMENTAS: ([Ferramenta, string, typeof Hand] | null)[] = [
  ['selection', 'Escolher', MousePointer2], ['hand', 'Mover a tela', Hand], null,
  ['freedraw', 'Caneta', Pencil], ['marca', 'Marca-texto', Highlighter], ['eraser', 'Borracha', Eraser], null,
  ['rectangle', 'Retângulo', Square], ['ellipse', 'Círculo', Circle], ['diamond', 'Losango', Diamond], ['arrow', 'Seta', MoveUpRight], ['line', 'Linha', Minus], null,
  ['text', 'Texto', Type], ['imagem', 'Imagem', Img], ['fluxo', 'Formas de fluxo', Workflow],
];

/** Aciona um atalho de teclado do Excalidraw: é o caminho dele para desfazer, agrupar, duplicar e mudar a ordem. */
export const atalho = (key: string, m: { ctrl?: boolean; shift?: boolean; code?: string } = {}) =>
  document.dispatchEvent(new KeyboardEvent('keydown', { key, code: m.code ?? key, ctrlKey: !!m.ctrl, shiftKey: !!m.shift, bubbles: true, cancelable: true }));

export function Editor({ desenho, tema, acoes }: { desenho: Desenho; tema: Tema; acoes: Acoes }) {
  const { config, desenhos, abertos } = useAcervo(), celular = useLargura() < 720;
  const [inicial, setInicial] = useState<{ elements: El[]; files: BinaryFiles } | null>(null), [erro, setErro] = useState('');
  const [api, setApi] = useState<Api | null>(null), [ferr, setFerr] = useState<Ferramenta>(desenho.tipo === 'imagem' ? 'freedraw' : desenho.tipo === 'fluxo' ? 'fluxo' : 'freedraw');
  const [st, setSt] = useState<AppState | null>(null), [els, setEls] = useState<readonly El[]>([]);
  const [salvo, setSalvo] = useState<'salvo' | 'salvando' | 'erro'>('salvo'), [exporta, setExporta] = useState(false), [gaveta, setGaveta] = useState(false);
  const r = useRef({ versao: 0, sujo: false, relogio: 0, mini: 0, tema, api: null as Api | null, ferr, cores: { traco: tema.canetas.texto, marca: tema.marcas.amarelo }, grossura: { formas: { strokeWidth: 2, opacity: 100, fundo: 'transparent' }, caneta: { strokeWidth: 4 / CANETA, opacity: 100, fundo: 'transparent' }, marca: { strokeWidth: 24 / CANETA, opacity: 45, fundo: 'transparent' } }, caneta: false, comecou: 0 }).current;
  r.ferr = ferr;
  const fundo = useRef<HTMLDivElement>(null);

  // ── abrir e guardar ──
  useEffect(() => { let vale = true; (async () => {
    const t = await lerDesenho(desenho.id);
    if (t === null) throw new Error('O arquivo deste desenho não foi encontrado.');
    const d = deTexto(t, tema);
    r.versao = hashElementsVersion(d.elements);
    if (vale) { setInicial(d); setEls(d.elements); }
  })().catch(e => setErro(String(e.message ?? e))); return () => { vale = false; }; }, []);

  const guardar = useCallback(async () => {
    clearTimeout(r.relogio);
    if (!r.sujo || !r.api) return;
    r.sujo = false;
    const e = r.api.getSceneElements() as readonly El[], f = r.api.getFiles();
    try { await gravarDesenho(desenho.id, paraTexto(e, f, r.tema)); mudarDesenho(desenho.id, { mexido: Date.now() }); setSalvo('salvo'); r.mini = 1; }
    catch (x) { r.sujo = true; setSalvo('erro'); avisar(x instanceof Error ? x.message : String(x), { erro: true }); }
  }, []);
  const fotografar = useCallback(async () => {
    if (!r.mini || !r.api) return;
    r.mini = 0;
    const t = r.tema;
    await miniatura(r.api.getSceneElements() as readonly El[], r.api.getFiles(), t).then(s => gravarMini(desenho.id, t.id, s)).catch(e => console.error('miniatura', e));
  }, []);

  // Outro aparelho mudou este desenho: junta com o que está na tela, sem interromper um traço.
  useEffect(() => {
    if (!api) return;
    const uso = { id: desenho.id, guardar, aplicar: async (texto: string, antes: Base) => {
      for (let i = 0; i < 100 && (api.getAppState().cursorButton === 'down' || api.getAppState().editingTextElement); i++) await new Promise(ok => setTimeout(ok, 200));
      const d = deTexto(texto, r.tema), todos = api.getSceneElementsIncludingDeleted() as readonly El[], aqui = todos.filter(e => !e.isDeleted);
      const juntos = juntar(aqui as any[], d.elements as any[], antes) as El[], ids = new Set(juntos.map(e => e.id));
      const mudouAqui = !igual(aqui as any[], antes);
      api.addFiles(Object.values(d.files));
      const cena = [...juntos, ...todos.filter(e => !ids.has(e.id)).map(e => e.isDeleted ? e : { ...e, isDeleted: true })];
      api.updateScene({ elements: cena as any, captureUpdate: CaptureUpdateAction.NEVER });
      r.mini = 1;
      if (!mudouAqui) { clearTimeout(r.relogio); r.sujo = false; r.versao = hashElementsVersion(api.getSceneElementsIncludingDeleted()); setSalvo('salvo'); }
    } };
    usarEditor(uso);
    return () => usarEditor(null);
  }, [api]);

  const sair = async (f: () => void) => { await guardar(); await fotografar(); f(); };
  useEffect(() => { const nada = acoes.antes.current; acoes.antes.current = () => sair(() => {}); return () => { acoes.antes.current = nada; }; }, []);
  useEffect(() => {
    const some = () => { if (document.hidden) guardar(); };
    document.addEventListener('visibilitychange', some);
    return () => { document.removeEventListener('visibilitychange', some); guardar(); };
  }, []);

  const quadro = useRef(0);
  const aoMudar = useCallback((e: readonly El[], s: AppState) => {
    if (!r.api || s.isLoading) return;
    if (r.comecou < 2) { if (!r.comecou) { r.comecou = 1; setTimeout(() => comecar(r.api!), 0); } return; }
    cancelAnimationFrame(quadro.current);
    quadro.current = requestAnimationFrame(() => { setSt(s); setEls(r.api!.getSceneElements() as readonly El[]); });
    const p = fundo.current;
    if (p) { const g = 20 * s.zoom.value * (s.zoom.value < 0.6 ? 2 : 1); p.style.backgroundSize = `${g}px ${g}px`; p.style.backgroundPosition = `${s.scrollX * s.zoom.value}px ${s.scrollY * s.zoom.value}px`; }
    const t = s.activeTool.type as string;
    if (t !== 'custom') {
      const agora = r.ferr === 'marca' && t === 'freedraw' ? 'marca' : r.ferr === 'fluxo' && t === 'selection' ? 'fluxo' : t;
      if (agora !== r.ferr) { const antes = r.ferr; r.ferr = agora as Ferramenta; setFerr(r.ferr); setTimeout(() => trocarEstojo(antes, agora as Ferramenta), 0); }
    }
    if (s.penDetected && !r.caneta) {
      r.caneta = true;
      if (ver().config.dedoDesenha && !sessionStorage.getItem('caneta')) {
        sessionStorage.setItem('caneta', '1');
        mudarConfig({ dedoDesenha: false });
        avisar('Caneta detectada: o dedo agora só move a tela.', { acao: 'Dedo desenha', faz: () => mudarConfig({ dedoDesenha: true }) });
      }
    }
    const v = hashElementsVersion(e);
    if (v !== r.versao) {
      r.versao = v; r.sujo = true; setSalvo('salvando');
      clearTimeout(r.relogio); r.relogio = window.setTimeout(guardar, 700);
    }
  }, []);

  useEffect(() => { if (api) api.updateScene({ appState: { penMode: !config.dedoDesenha }, captureUpdate: CaptureUpdateAction.NEVER }); }, [api, config.dedoDesenha, st?.penMode]);

  useEffect(() => {
    if (!api || r.tema === tema) return;
    const de = r.tema; r.tema = tema; repintar(api, de, tema);
    const s = api.getAppState(), troca = (c: string) => corEm(c, de, tema);
    api.updateScene({ appState: { currentItemStrokeColor: troca(s.currentItemStrokeColor), currentItemBackgroundColor: troca(s.currentItemBackgroundColor) } });
    r.grossura.formas.fundo = troca(r.grossura.formas.fundo);
    r.cores = { traco: troca(r.cores.traco), marca: troca(r.cores.marca) };
  }, [tema, api]);

  const pronto = useCallback((a: Api) => { r.api = a; setApi(a); }, []);
  /** Só depois que o Excalidraw termina de abrir; antes disso ele desfaz a escolha da ferramenta. */
  const comecar = (a: Api) => {
    r.comecou = 2;
    if (a.getSceneElements().length) a.scrollToContent(undefined, { fitToViewport: true, viewportZoomFactor: 0.94, canvasOffsets: margens(), maxZoom: 1.1 } as any);
    if (r.ferr === 'freedraw') { trocarEstojo('selection', 'freedraw'); a.setActiveTool({ type: 'freedraw' }); }
    if (r.ferr === 'fluxo' || r.ferr === 'selection') a.setActiveTool({ type: 'selection' });
  };

  // ── ferramentas ──
  // Caneta, marca-texto e formas guardam cada um a sua espessura, e o marca-texto também a sua cor. A caneta não tem fundo: um círculo riscado sairia pintado.
  const estojo = (f: Ferramenta) => f === 'marca' ? 'marca' : f === 'freedraw' ? 'caneta' : 'formas';
  const trocarEstojo = (de: Ferramenta, para: Ferramenta) => {
    const a = estojo(de), b = estojo(para);
    if (a === b) return;
    const s = r.api!.getAppState();
    r.grossura[a] = { strokeWidth: s.currentItemStrokeWidth, opacity: s.currentItemOpacity, fundo: s.currentItemBackgroundColor };
    if (a === 'marca') r.cores.marca = corDaMarca(s.currentItemStrokeColor, r.tema); else r.cores.traco = corDaCaneta(s.currentItemStrokeColor, r.tema);
    r.api!.updateScene({ appState: { currentItemStrokeColor: b === 'marca' ? r.cores.marca : r.cores.traco, currentItemBackgroundColor: r.grossura[b].fundo, currentItemStrokeWidth: r.grossura[b].strokeWidth, currentItemOpacity: r.grossura[b].opacity }, captureUpdate: CaptureUpdateAction.NEVER });
  };
  const trazerImagem = async () => { await tentar(async () => { const f = await pegarArquivo('image/*'); if (f) await colocar(await comoUrl(f)); }); };
  const colocar = async (src: string) => {
    const id = await porImagem(api!, src, margens());
    usar('freedraw');
    avisar('Imagem travada. É só riscar por cima.', { acao: 'Destravar', faz: () => { api!.updateScene({ elements: api!.getSceneElementsIncludingDeleted().map((e: any) => e.id === id ? { ...e, locked: false, version: e.version + 1, versionNonce: Date.now() } : e), appState: { selectedElementIds: { [id]: true } }, captureUpdate: CaptureUpdateAction.IMMEDIATELY }); usar('selection'); } });
  };
  const colar = () => tentar(async () => {
    const i = await plataforma.colarImagem().catch(() => null);
    if (i) await colocar(i); else avisar('Não há imagem copiada. Copie uma imagem e tente de novo.');
  });
  // Imagem colada pelo teclado também entra travada; o resto segue com o Excalidraw.
  const aoColar = (_: unknown, e: ClipboardEvent | null) => {
    const f = [...(e?.clipboardData?.files ?? [])].find(x => x.type.startsWith('image/'));
    if (!f) return true;
    tentar(async () => colocar(await comoUrl(f)));
    return false;
  };
  const usar = (f: Ferramenta) => {
    if (!api) return;
    if (f === 'imagem') { trazerImagem(); return; }
    trocarEstojo(r.ferr, f);
    r.ferr = f; setFerr(f);
    api.setActiveTool({ type: f === 'marca' ? 'freedraw' : f === 'fluxo' ? 'selection' : f } as any);
    if (celular) setGaveta(f === 'fluxo');
  };

  // Com o dedo só movendo a tela, um dedo arrasta. Dois dedos (zoom) já são do Excalidraw.
  const toque = useRef(new Map<number, { x: number; y: number }>()).current;
  const move = (e: React.PointerEvent) => {
    if (e.pointerType !== 'touch' || !api) return;
    const antes = toque.get(e.pointerId);
    if (e.type === 'pointerdown') { if ((e.target as Element).tagName === 'CANVAS') toque.set(e.pointerId, { x: e.clientX, y: e.clientY }); return; }
    if (e.type !== 'pointermove') { toque.delete(e.pointerId); return; }
    if (!antes) return;
    toque.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (config.dedoDesenha || toque.size > 1 || ['selection', 'hand', 'text', 'fluxo'].includes(ferr)) return;
    const s = api.getAppState();
    api.updateScene({ appState: { scrollX: s.scrollX + (e.clientX - antes.x) / s.zoom.value, scrollY: s.scrollY + (e.clientY - antes.y) / s.zoom.value }, captureUpdate: CaptureUpdateAction.NEVER });
  };

  useEffect(() => { (window as any).__painel = () => { if (exporta) { setExporta(false); return true; } if (gaveta) { setGaveta(false); return true; } sair(() => {}); return false; }; return () => { delete (window as any).__painel; }; }, [exporta, gaveta]);

  const inicioDados = useMemo(() => inicial && {
    elements: inicial.elements, files: inicial.files,
    appState: { viewBackgroundColor: 'transparent', currentItemStrokeColor: tema.canetas.texto, currentItemBackgroundColor: 'transparent', currentItemFontFamily: ver().config.letra, currentItemStrokeWidth: 2, currentItemRoughness: 1, currentItemFillStyle: 'solid' as const, currentItemOpacity: 100, penMode: !ver().config.dedoDesenha },
  }, [inicial]);

  const escolhidos = st ? els.filter(e => st.selectedElementIds[e.id]) : [];
  const alvo = alvoDe(escolhidos), umaForma = !!alvo && (escolhidos.length === 1 || escolhidos.every(e => e.groupIds[0] && e.groupIds[0] === alvo.groupIds[0]));
  const mostraMais = ferr === 'fluxo' && umaForma && st && !st.editingTextElement && !st.selectedElementsAreBeingDragged && !st.isResizing && !st.newElement;
  const naTela = (x: number, y: number) => ({ left: (x + st!.scrollX) * st!.zoom.value, top: (y + st!.scrollY) * st!.zoom.value });

  const zoom = (z: number) => { const s = api!.getAppState(), a = s.zoom.value; api!.updateScene({ appState: { zoom: { value: z as any }, scrollX: s.scrollX + s.width / 2 * (1 / z - 1 / a), scrollY: s.scrollY + s.height / 2 * (1 / z - 1 / a) }, captureUpdate: CaptureUpdateAction.NEVER }); };
  const enquadrar = () => api!.scrollToContent(undefined, { fitToViewport: true, viewportZoomFactor: 0.94, canvasOffsets: margens(), animate: true, duration: 250 } as any);
  const renomear = async () => { const n = await perguntar('Nome do desenho', desenho.nome); if (n) mudarDesenho(desenho.id, { nome: nomeLivre(n, desenho.id) }); };
  const mais = (e: React.MouseEvent) => menu(e, [
    { nome: 'Renomear', icone: <Pencil size={16} />, faz: renomear },
    { nome: 'Enquadrar tudo', icone: <Maximize size={16} />, faz: enquadrar },
    { nome: 'Colar imagem', icone: <ClipboardPaste size={16} />, faz: colar },
    ...(celular ? [{ nome: 'Exportar', icone: <Download size={16} />, faz: () => setExporta(true) }, { nome: 'Cor, traço e letra', icone: <SlidersHorizontal size={16} />, faz: () => setGaveta(true) }] : []),
    { nome: 'Pontos no fundo', marcado: config.pontos, faz: () => mudarConfig({ pontos: !config.pontos }) },
    { nome: 'Dedo também desenha', marcado: config.dedoDesenha, faz: () => mudarConfig({ dedoDesenha: !config.dedoDesenha }) },
    null, { nome: 'Mover para a lixeira', icone: <Trash2 size={16} />, perigo: true, faz: () => sair(() => { const id = desenho.id; acoes.fecharAba(id); paraLixeira(id); avisar('Foi para a lixeira.', { acao: 'Desfazer', faz: () => mudarDesenho(id, { lixo: undefined }) }); }) },
  ]);

  const abas = abertos.map(id => desenhos.find(d => d.id === id && !d.lixo)).filter(Boolean) as Desenho[];
  const painel = api && st && <Painel api={api} st={st} els={els} escolhidos={escolhidos} ferr={ferr} tema={tema} letra={config.letra} usar={usar} colar={colar} trazer={trazerImagem} peca={p => { porPeca(api, p, tema, config.letra, margens()); if (celular) setGaveta(false); }} />;
  const botao = ([id, nome, I]: [Ferramenta, string, typeof Hand]) => <Botao key={id} nome={nome} icone={<I size={20} />} ativo={ferr === id} faz={() => usar(id)} />;

  return <div className={'editor' + (celular ? ' celular' : '')}>
    <header className="abas">
      <Botao nome="Início" icone={<House size={20} />} faz={() => sair(() => acoes.ir(null))} />
      {celular ? <button className="nome" onClick={renomear}>{desenho.nome}</button> : <div className="corre" role="tablist">
        {abas.map(d => <div key={d.id} className={'aba' + (d.id === desenho.id ? ' ativo' : '')}>
          <button role="tab" aria-selected={d.id === desenho.id} onClick={() => d.id === desenho.id ? renomear() : sair(() => acoes.ir(d.id))}><IconeTipo tipo={d.tipo} />{d.nome}</button>
          <button aria-label={`Fechar ${d.nome}`} onClick={() => d.id === desenho.id ? sair(() => acoes.fecharAba(d.id)) : acoes.fecharAba(d.id)}><X size={15} /></button>
        </div>)}
        <Botao nome="Novo desenho" icone={<Plus size={19} />} faz={e => menu(e, [
          { nome: 'Folha em branco', icone: <Pencil size={16} />, faz: () => sair(() => acoes.novo('livre', desenho.pasta)) },
          { nome: 'Fluxograma', icone: <Workflow size={16} />, faz: () => sair(() => acoes.novo('fluxo', desenho.pasta)) },
          { nome: 'Riscar uma imagem', icone: <Img size={16} />, faz: () => acoes.novo('imagem', desenho.pasta) },
        ])} />
      </div>}
      <div className="grupo"><Botao nome="Desfazer" icone={<Undo2 size={20} />} faz={() => atalho('z', { ctrl: true, code: 'KeyZ' })} />
      <Botao nome="Refazer" icone={<Redo2 size={20} />} faz={() => atalho('z', { ctrl: true, shift: true, code: 'KeyZ' })} />
      {!celular && <Botao nome="Exportar e compartilhar" icone={<Download size={20} />} faz={() => setExporta(true)} />}
      <Botao nome="Mais opções" icone={<Ellipsis size={20} />} faz={mais} /></div>
    </header>
    {!celular && <nav className="ferramentas" aria-label="Ferramentas">{FERRAMENTAS.map((f, i) => f ? botao(f) : <hr key={i} />)}</nav>}
    <div className="folhao" onPointerDownCapture={move} onPointerMoveCapture={move} onPointerUpCapture={move} onPointerCancelCapture={move}>
      <div ref={fundo} className={'pontos' + (config.pontos ? '' : ' sem')} />
      {erro && <p className="vazio">{erro}</p>}
      {inicioDados && <Excalidraw excalidrawAPI={pronto} initialData={inicioDados} onChange={aoMudar as any} langCode="pt-BR" theme="light" handleKeyboardGlobally autoFocus={false} validateEmbeddable={false}
        onPaste={aoColar} />}
      {mostraMais && ([['direita', alvo!.x + alvo!.width, alvo!.y + alvo!.height / 2, 30, 0], ['baixo', alvo!.x + alvo!.width / 2, alvo!.y + alvo!.height, 0, 30], ['esquerda', alvo!.x, alvo!.y + alvo!.height / 2, -30, 0]] as [Lado, number, number, number, number][]).map(([l, x, y, dx, dy]) => { const p = naTela(x, y);
        return <button key={l} className="mais" aria-label={`Ligar um processo ${l === 'baixo' ? 'embaixo' : 'à ' + l}`} style={{ left: p.left + dx, top: p.top + dy }} onClick={() => porPeca(api!, 'processo', tema, config.letra, margens(), l)}><Plus size={17} /></button>; })}
    </div>
    {!celular && <aside className="painel">{painel}</aside>}
    {celular && api && st && <div className="mao">
      {!gaveta && <CoresRapidas api={api} st={st} escolhidos={escolhidos} els={els} tema={tema} ferr={ferr} />}
      {gaveta && <div className="gaveta"><button className="puxador" aria-label="Fechar painel" onClick={() => setGaveta(false)} />{painel}</div>}
      <nav className="ferramentas" aria-label="Ferramentas">{FERRAMENTAS.filter(f => f && ['selection', 'freedraw', 'eraser', 'rectangle', 'arrow', 'text', 'imagem', 'fluxo'].includes(f[0])).map(f => botao(f!))}
        <Botao nome="Mais ferramentas" icone={<Ellipsis size={20} />} ativo={['hand', 'marca', 'ellipse', 'diamond', 'line'].includes(ferr)} faz={e => menu(e, [...FERRAMENTAS.filter(f => f && ['hand', 'marca', 'ellipse', 'diamond', 'line'].includes(f[0])).map(f => { const [id, nome, I] = f!; return { nome, icone: <I size={16} />, marcado: ferr === id, faz: () => usar(id) }; }), null, { nome: 'Cor, traço e letra', icone: <SlidersHorizontal size={16} />, faz: () => setGaveta(true) }])} /></nav>
    </div>}
    {!celular && <footer className="estado"><div className="grupo"><Lacre />{desenho.pasta && <span>{desenho.pasta}</span>}<span className={salvo}>{salvo === 'salvo' ? 'salvo' : salvo === 'salvando' ? 'salvando…' : 'não salvou'}</span></div><span className="vao" />
      <div className="grupo"><span>{(n => n === 1 ? '1 item' : `${n} itens`)(els.filter(e => !('containerId' in e && e.containerId)).length)}</span>
      {st && <span className="zoom"><button aria-label="Diminuir" onClick={() => zoom(Math.max(0.1, st.zoom.value / 1.2))}><Minus size={14} /></button><button aria-label="Voltar a 100%" onClick={() => zoom(1)}>{Math.round(st.zoom.value * 100)}%</button><button aria-label="Aumentar" onClick={() => zoom(Math.min(20, st.zoom.value * 1.2))}><Plus size={14} /></button></span>}</div></footer>}
    {exporta && api && <Exportar api={api} nome={desenho.nome} tema={tema} fecha={() => setExporta(false)} />}
  </div>;
}
