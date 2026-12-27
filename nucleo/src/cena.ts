import { convertToExcalidrawElements, exportToCanvas, exportToSvg, getCommonBounds, newElementWith, restoreElements, serializeAsJSON, CaptureUpdateAction } from '@excalidraw/excalidraw';
import type { ExcalidrawImperativeAPI, BinaryFiles } from '@excalidraw/excalidraw/types';
import type { ExcalidrawElement } from '@excalidraw/excalidraw/element/types';
import { EXCALIDRAW, paletaDe, TEMAS, trocarCores, type Slot, type Tema } from './temas';

export type Api = ExcalidrawImperativeAPI;
export type El = ExcalidrawElement;
type Q = any;

const sorteio = () => Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 10);
const nova = (e: any, m: any) => newElementWith(e, m);
/** Muda sem contar como edição: trocar de tema não pode parecer um desenho novo para a sincronização. */
const tinge = (e: any, m: any) => ({ ...e, ...m });

// ── arquivo ────────────────────────────────────────────────────────

export const vazio = (tema: Tema, els: readonly El[] = [], files: BinaryFiles = {}) => paraTexto(els, files, tema);

/** Um .excalidraw comum, mais o tema em que foi desenhado. O Excalidraw ignora o campo a mais. */
export function paraTexto(els: readonly El[], files: BinaryFiles, tema: Tema) {
  const j = JSON.parse(serializeAsJSON(els, { viewBackgroundColor: tema.fundo }, files, 'local'));
  return JSON.stringify({ ...j, source: 'prumodraw', prumodraw: { tema: tema.id, versao: __VERSAO__ } });
}

export function deTexto(texto: string, tema: Tema): { elements: El[]; files: BinaryFiles } {
  const j = JSON.parse(texto);
  if (!Array.isArray(j?.elements)) throw new Error('Este arquivo não é um desenho do Excalidraw.');
  const els = restoreElements(j.elements, null, { repairBindings: true }) as El[];
  return { elements: trocarCores(els, paletaDe(j.prumodraw?.tema ?? 'excalidraw'), tema, tinge), files: j.files ?? {} };
}

/** Para abrir em excalidraw.com: cores e letras que ele conhece. */
export function paraExcalidraw(els: readonly El[], files: BinaryFiles, tema: Tema) {
  const v = trocarCores(els, tema, EXCALIDRAW, nova).map((e: any) => e.type === 'text' && e.fontFamily >= 20 ? nova(e, { fontFamily: e.fontFamily === 23 ? 8 : 5 }) : e);
  return serializeAsJSON(restoreElements(v, null, { refreshDimensions: true }), { viewBackgroundColor: '#ffffff' }, files, 'local');
}

export function repintar(api: Api, de: Tema, para: Tema) {
  api.updateScene({ elements: trocarCores(api.getSceneElementsIncludingDeleted(), de, para, tinge), captureUpdate: CaptureUpdateAction.NEVER });
}

// ── formas de fluxo ────────────────────────────────────────────────

export type Peca = 'inicio' | 'processo' | 'decisao' | 'dados' | 'banco' | 'nota';
export const PECAS: { id: Peca; nome: string; texto: string; cor: Slot; l: number; a: number }[] = [
  { id: 'inicio', nome: 'Início/fim', texto: 'Início', cor: 'verde', l: 150, a: 60 },
  { id: 'processo', nome: 'Processo', texto: 'Processo', cor: 'rosa', l: 190, a: 70 },
  { id: 'decisao', nome: 'Decisão', texto: 'Decisão?', cor: 'amarelo', l: 210, a: 130 },
  { id: 'dados', nome: 'Dados', texto: 'Dados', cor: 'roxo', l: 200, a: 70 },
  { id: 'banco', nome: 'Banco', texto: 'banco', cor: 'azul', l: 140, a: 110 },
  { id: 'nota', nome: 'Nota', texto: 'Anotação', cor: 'texto', l: 180, a: 90 },
];

const traco = { strokeWidth: 2, roughness: 1, fillStyle: 'solid' as const };

export function criarPeca(id: Peca, x: number, y: number, tema: Tema, letra: number, texto?: string, cor?: Slot): El[] {
  const p = PECAS.find(q => q.id === id)!, c = cor ?? p.cor;
  const pinta = { ...traco, strokeColor: tema.canetas[c], backgroundColor: tema.fundos[c] };
  const rotulo = { text: texto ?? p.texto, fontSize: 20, fontFamily: letra, strokeColor: tema.canetas.texto };
  const { l, a } = p;
  if (id !== 'dados' && id !== 'banco') {
    const type = id === 'inicio' ? 'ellipse' : id === 'decisao' ? 'diamond' : 'rectangle';
    return convertToExcalidrawElements([{ type, x, y, width: l, height: a, ...pinta, label: rotulo, roundness: id === 'nota' ? null : { type: 3 }, ...(id === 'nota' && { strokeStyle: 'dashed' }) }] as Q) as El[];
  }
  // O Excalidraw não tem estas duas. A forma é um traço fechado, e um retângulo invisível por cima segura o texto e as setas.
  const linha = (points: number[][], extra = {}) => ({ type: 'line', x, y, points, width: l, height: a, ...pinta, roundness: null, ...extra });
  const corpo: Q[] = [];
  if (id === 'dados') { const i = 26; corpo.push(linha([[i, 0], [l, 0], [l - i, a], [0, a], [i, 0]], { x })); }
  else {
    const b = 13, arco = (y0: number, s: number, ida: boolean) => Array.from({ length: 13 }, (_, k) => { const t = ida ? k / 12 : 1 - k / 12; return [l * (1 - Math.cos(Math.PI * t)) / 2, y0 + s * b * Math.sin(Math.PI * t)]; });
    corpo.push(linha([...arco(b, -1, true), ...arco(a - b, 1, false), [0, b]]));
    corpo.push(linha(arco(b, 1, true), { backgroundColor: 'transparent' }));
  }
  const dentro = id === 'dados' ? 18 : 0;
  const base = { type: 'rectangle', x: x + dentro, y, width: l - dentro * 2, height: a, strokeColor: 'transparent', backgroundColor: 'transparent', roundness: null, label: rotulo, customData: { base: true } };
  const g = sorteio();
  return (convertToExcalidrawElements([...corpo, base] as Q) as El[]).map(e => ({
    ...e, groupIds: [g],
    ...(e.type === 'line' && { x: x + Math.min(...(corpo[0].points as number[][]).map(q => q[0])) }),
  })) as El[];
}

/** Quem recebe as setas: a forma em si ou o retângulo invisível do grupo. */
export const alvoDe = (els: readonly El[]) => els.find(e => ['rectangle', 'ellipse', 'diamond'].includes(e.type) && !e.isDeleted);

export type Lado = 'baixo' | 'direita' | 'esquerda';

/** Liga duas formas com uma seta presa nas duas pontas: mover uma leva a seta junto. */
export function ligar(els: El[], de: El, para: El, tema: Tema, letra: number, lado: Lado, rotulo?: string, cor: Slot = 'texto'): El[] {
  const f = 6;
  const [x1, y1, x2, y2] = lado === 'baixo' ? [de.x + de.width / 2, de.y + de.height + f, para.x + para.width / 2, para.y - f]
    : lado === 'direita' ? [de.x + de.width + f, de.y + de.height / 2, para.x - f, para.y + para.height / 2]
    : [de.x - f, de.y + de.height / 2, para.x + para.width + f, para.y + para.height / 2];
  const novas = convertToExcalidrawElements([{
    type: 'arrow', x: x1, y: y1, width: x2 - x1, height: y2 - y1, points: [[0, 0], [x2 - x1, y2 - y1]], strokeColor: tema.canetas[cor], strokeWidth: 2, roughness: 1, endArrowhead: 'arrow', roundness: { type: 2 },
    ...(rotulo && { label: { text: rotulo, fontSize: 16, fontFamily: letra, strokeColor: tema.canetas[cor] } }),
  }] as Q) as El[];
  const seta = novas.find(e => e.type === 'arrow')!;
  const presa = novas.map(e => e === seta ? nova(e, { startBinding: { elementId: de.id, focus: 0, gap: f }, endBinding: { elementId: para.id, focus: 0, gap: f } }) : e);
  return [...els.map(e => e.id === de.id || e.id === para.id ? nova(e, { boundElements: [...(e.boundElements ?? []), { id: seta.id, type: 'arrow' }] }) : e), ...presa];
}

const cruza = (a: { x: number; y: number; l: number; a: number }, e: El, folga = 16) =>
  !e.isDeleted && e.type !== 'arrow' && !(e.x > a.x + a.l + folga || e.x + e.width < a.x - folga || e.y > a.y + a.a + folga || e.y + e.height < a.y - folga);

/** Quanto os controles que flutuam cobrem da folha, em cada lado. */
export interface Margens { top: number; right: number; bottom: number; left: number }
/** O pedaço da folha que fica à vista, nas medidas do desenho. */
const avista = (s: { width: number; height: number; zoom: { value: number } }, m: Margens) => { const z = s.zoom.value; return { e: m.left / z, c: m.top / z, d: (s.width - m.right) / z, b: (s.height - m.bottom) / z }; };

/** Põe uma forma na tela. Se houver uma escolhida, a nova nasce ligada a ela. */
export function porPeca(api: Api, id: Peca, tema: Tema, letra: number, m: Margens, lado?: Lado) {
  const s = api.getAppState(), els = api.getSceneElements() as readonly El[];
  const p = PECAS.find(q => q.id === id)!, v = avista(s, m), meioX = (v.e + v.d) / 2, meioY = (v.c + v.b) / 2;
  const origem = alvoDe(els.filter(e => s.selectedElementIds[e.id] && !e.locked));
  let x: number, y: number, l: Lado = lado ?? 'baixo';
  if (origem) {
    const ponha = (k: Lado) => k === 'baixo' ? [origem.x + origem.width / 2 - p.l / 2, origem.y + origem.height + 70]
      : k === 'direita' ? [origem.x + origem.width + 110, origem.y + origem.height / 2 - p.a / 2] : [origem.x - 110 - p.l, origem.y + origem.height / 2 - p.a / 2];
    [x, y] = ponha(l);
    if (!lado && els.some(e => cruza({ x, y, l: p.l, a: p.a }, e))) { l = 'direita'; [x, y] = ponha(l); }
    for (let i = 0; i < 40 && els.some(e => cruza({ x, y, l: p.l, a: p.a }, e)); i++) l === 'baixo' ? x += 60 : y += 50;
  } else {
    x = meioX - s.scrollX - p.l / 2; y = meioY - s.scrollY - p.a / 2;
    for (let i = 0; i < 40 && els.some(e => cruza({ x, y, l: p.l, a: p.a }, e)); i++) y += 40;
  }
  const novas = criarPeca(id, x, y, tema, letra), alvo = alvoDe(novas)!;
  let tudo = [...api.getSceneElementsIncludingDeleted(), ...novas] as El[];
  // Da decisão, para baixo é o "sim" e para os lados é o "não".
  const resposta = origem?.type === 'diamond' ? (l === 'baixo' ? ['sim', 'verde'] : ['não', 'vermelho']) as [string, Slot] : [];
  if (origem) tudo = ligar(tudo, origem, alvo, tema, letra, l, ...resposta);
  const g = novas[0].groupIds[0];
  api.updateScene({
    elements: tudo, captureUpdate: CaptureUpdateAction.IMMEDIATELY,
    appState: { selectedElementIds: Object.fromEntries(novas.filter(e => g || e.id === alvo.id).map(e => [e.id, true])) as Q, selectedGroupIds: g ? { [g]: true } : {}, editingGroupId: null },
  });
  // Se ela caiu fora do que está à vista, a folha anda até ela.
  const cx = x + p.l / 2 + s.scrollX, cy = y + p.a / 2 + s.scrollY, foraX = cx - p.l / 2 < v.e || cx + p.l / 2 > v.d, foraY = cy - p.a / 2 < v.c || cy + p.a / 2 > v.b;
  if (foraX || foraY) {
    const agora = api.getAppState();
    api.updateScene({ appState: { scrollX: agora.scrollX - (foraX ? cx - meioX : 0), scrollY: agora.scrollY - (foraY ? cy - meioY : 0) }, captureUpdate: CaptureUpdateAction.NEVER });
  }
}

/** O começo de um fluxograma novo, já ligado. */
export function modeloFluxo(tema: Tema, letra: number): El[] {
  const a = criarPeca('inicio', 0, 0, tema, letra), b = criarPeca('processo', -20, 130, tema, letra), c = criarPeca('decisao', -30, 270, tema, letra);
  const d = criarPeca('inicio', 0, 480, tema, letra, 'Fim'), e = criarPeca('processo', 330, 300, tema, letra, 'Outro caminho', 'vermelho');
  let t = [...a, ...b, ...c, ...d, ...e];
  const no = (v: El[]) => t.find(x => x.id === alvoDe(v)!.id)!;
  t = ligar(t, no(a), no(b), tema, letra, 'baixo');
  t = ligar(t, no(b), no(c), tema, letra, 'baixo');
  t = ligar(t, no(c), no(d), tema, letra, 'baixo', 'sim', 'verde');
  t = ligar(t, no(c), no(e), tema, letra, 'direita', 'não', 'vermelho');
  return t;
}

// ── imagem ─────────────────────────────────────────────────────────

const carregarImg = (src: string) => new Promise<HTMLImageElement>((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => erro(new Error('Não consegui abrir essa imagem.')); i.src = src; });

/** Foto de câmera passa fácil de 10 MB; reduz para o desenho continuar leve. */
export async function prepararImagem(src: string) {
  const i = await carregarImg(src), maior = Math.max(i.naturalWidth, i.naturalHeight);
  const tipo = src.slice(5, src.indexOf(';')), serve = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'image/gif'].includes(tipo);
  if (serve && maior <= 2600 && src.length < 4e6) return { src, tipo, l: i.naturalWidth || 600, a: i.naturalHeight || 400 };
  const k = Math.min(1, 2600 / maior), c = document.createElement('canvas');
  c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k);
  c.getContext('2d')!.drawImage(i, 0, 0, c.width, c.height);
  const novo = tipo === 'image/png' && src.length < 6e6 ? 'image/webp' : 'image/jpeg';
  return { src: c.toDataURL(novo, 0.9), tipo: novo, l: c.width, a: c.height };
}

export async function elementoImagem(src: string, x: number, y: number, cabeL: number, cabeA: number, travada: boolean) {
  const p = await prepararImagem(src), k = Math.min(1, cabeL / p.l, cabeA / p.a), l = p.l * k, a = p.a * k, id = sorteio();
  const [e] = convertToExcalidrawElements([{ type: 'image', x: x - l / 2, y: y - a / 2, width: l, height: a, fileId: id, status: 'saved', locked: travada }] as Q) as El[];
  return { el: e, arquivo: { id, mimeType: p.tipo, dataURL: p.src, created: Date.now() } as Q };
}

/** A imagem entra embaixo de tudo e travada: o que vier depois risca por cima. */
export async function porImagem(api: Api, src: string, m: Margens, travada = true) {
  const s = api.getAppState(), v = avista(s, m), tem = api.getSceneElements().length > 0;
  const lado = tem ? 0.6 : 0.94;
  const { el, arquivo } = await elementoImagem(src, (v.e + v.d) / 2 - s.scrollX, (v.c + v.b) / 2 - s.scrollY, (v.d - v.e) * lado, (v.b - v.c) * lado, travada);
  api.addFiles([arquivo]);
  const els = api.getSceneElementsIncludingDeleted() as readonly El[], fim = els.reduce((n, e, i) => e.type === 'image' ? i + 1 : n, 0);
  api.updateScene({ elements: [...els.slice(0, fim), { ...el, index: null } as Q, ...els.slice(fim)], appState: { selectedElementIds: travada ? {} : { [el.id]: true } }, captureUpdate: CaptureUpdateAction.IMMEDIATELY });
  return el.id;
}

// ── exportar ───────────────────────────────────────────────────────

export interface Opcoes { formato: 'png' | 'svg' | 'pdf' | 'excalidraw'; escala: number; fundo: 'tema' | 'claro' | 'transparente'; oque: 'tudo' | 'escolhido' | 'riscos' }

const CLARO = TEMAS.find(t => t.claro)!;

export function separar(els: readonly El[], esc: Record<string, boolean>, oque: Opcoes['oque']) {
  if (oque === 'riscos') return els.filter(e => e.type !== 'image');
  if (oque === 'escolhido') return els.filter(e => esc[e.id] || ('containerId' in e && e.containerId && esc[e.containerId]));
  return els;
}

export const medida = (els: readonly El[], escala: number) => { if (!els.length) return [0, 0]; const [a, b, c, d] = getCommonBounds(els); return [Math.round((c - a + 48) * escala), Math.round((d - b + 48) * escala)]; };

const cenario = (els: readonly El[], o: Pick<Opcoes, 'fundo' | 'formato'>, tema: Tema) => {
  const t = o.fundo === 'claro' ? CLARO : tema;
  return { elements: trocarCores(els, tema, t, tinge) as Q, appState: { exportBackground: o.fundo !== 'transparente' || o.formato === 'pdf', viewBackgroundColor: o.fundo === 'transparente' ? '#ffffff' : t.fundo, exportWithDarkMode: false } };
};

export function quadro(els: readonly El[], files: BinaryFiles, o: Pick<Opcoes, 'fundo' | 'formato'>, tema: Tema, escala: number, maximo?: number): Promise<HTMLCanvasElement> {
  return exportToCanvas({ ...cenario(els, o, tema), files, exportPadding: 24, getDimensions: (l: number, a: number) => {
    // Acima de ~16 mil pontos de lado (ou 100 milhões no total) o Android devolve uma imagem vazia.
    const s = Math.min(maximo ? Math.min(maximo / Math.max(l, a), 2) : escala, 16000 / Math.max(l, a), Math.sqrt(1e8 / (l * a)));
    return { width: l * s, height: a * s, scale: s };
  } });
}

const paraBlob = (c: HTMLCanvasElement, tipo: string, q?: number) => new Promise<Blob>((ok, erro) => c.toBlob(b => b ? ok(b) : erro(new Error('A imagem ficou grande demais. Tente um tamanho menor.')), tipo, q));

export async function exportar(els: readonly El[], files: BinaryFiles, o: Opcoes, tema: Tema): Promise<{ blob: Blob; ext: string; tipo: string }> {
  if (o.formato === 'excalidraw') return { blob: new Blob([paraExcalidraw(els, files, tema)], { type: 'application/json' }), ext: 'excalidraw', tipo: 'application/json' };
  if (o.formato === 'svg') {
    const s = await exportToSvg({ ...cenario(els, o, tema), files, exportPadding: 24 });
    return { blob: new Blob([s.outerHTML], { type: 'image/svg+xml' }), ext: 'svg', tipo: 'image/svg+xml' };
  }
  const c = await quadro(els, files, o, tema, o.escala);
  if (o.formato === 'png') return { blob: await paraBlob(c, 'image/png'), ext: 'png', tipo: 'image/png' };
  return { blob: await pdf(await paraBlob(c, 'image/jpeg', 0.93), c.width, c.height, o.escala), ext: 'pdf', tipo: 'application/pdf' };
}

/** PDF de uma página, do tamanho do desenho, com a imagem dentro. */
async function pdf(jpg: Blob, l: number, a: number, escala: number) {
  const pl = (l / escala * 0.75).toFixed(2), pa = (a / escala * 0.75).toFixed(2), desenho = `q ${pl} 0 0 ${pa} 0 0 cm /I Do Q`;
  const partes: (string | Blob)[] = [], inicio: number[] = [];
  let n = 0;
  const poe = (p: string | Blob) => { partes.push(p); n += typeof p === 'string' ? p.length : p.size; };
  const obj = (i: number, c: string) => { inicio[i] = n; poe(`${i} 0 obj\n${c}\nendobj\n`); };
  poe('%PDF-1.4\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pl} ${pa}] /Resources << /XObject << /I 4 0 R >> >> /Contents 5 0 R >>`);
  inicio[4] = n;
  poe(`4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${l} /Height ${a} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.size} >>\nstream\n`);
  poe(jpg); poe('\nendstream\nendobj\n');
  obj(5, `<< /Length ${desenho.length} >>\nstream\n${desenho}\nendstream`);
  const x = n;
  poe(`xref\n0 6\n0000000000 65535 f \n${[1, 2, 3, 4, 5].map(i => String(inicio[i]).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`);
  return new Blob(partes, { type: 'application/pdf' });
}

export async function miniatura(els: readonly El[], files: BinaryFiles, tema: Tema) {
  if (!els.length) return '';
  const c = await quadro(els, files, { fundo: 'tema', formato: 'png' }, tema, 1, 560);
  return c.toDataURL('image/webp', 0.8);
}
