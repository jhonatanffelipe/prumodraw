/** Claro e escuro: cores da interface, as oito canetas, os fundos das formas e as cores do marca-texto. */
export type Slot = 'texto' | 'rosa' | 'vermelho' | 'laranja' | 'amarelo' | 'verde' | 'azul' | 'roxo';
export const SLOTS: Slot[] = ['texto', 'rosa', 'vermelho', 'laranja', 'amarelo', 'verde', 'azul', 'roxo'];
export const NOME_COR: Record<Slot, string> = { texto: 'Cor do texto', rosa: 'Rosa', vermelho: 'Vermelho', laranja: 'Laranja', amarelo: 'Amarelo', verde: 'Verde', azul: 'Azul', roxo: 'Roxo' };

/** O que é preciso saber de um tema para ler um desenho feito nele. */
export interface Paleta { id: string; fundo: string; canetas: Record<Slot, string>; fundos: Record<Slot, string>; marcas?: Record<Slot, string> }

export interface Tema extends Paleta {
  nome: string; claro: boolean;
  barra: string; linha: string; sel: string; texto: string; suave: string; apagado: string; destaque: string; sobre: string;
  /** O marca-texto cobre só 45%, então pede cores mais vivas que as da caneta. Nenhuma se repete em `canetas` ou `fundos`: é pela cor que ele é reconhecido. */
  marcas: Record<Slot, string>;
}

const lista = (cores: string) => Object.fromEntries(cores.split(' ').map((c, i) => [SLOTS[i], '#' + c])) as Record<Slot, string>;

const criar = (id: string, nome: string, claro: boolean, base: string, canetas: string, fundos: string, marcas: string): Tema => {
  const [fundo, barra, linha, sel, texto, suave, apagado, destaque, sobre] = base.split(' ').map(c => '#' + c);
  return { id, nome, claro, fundo, barra, linha, sel, texto, suave, apagado, destaque, sobre, canetas: lista(canetas), fundos: lista(fundos), marcas: lista(marcas) };
};

export const TEMAS: Tema[] = [
  criar('claro', 'Claro', true, 'ffffff ffffff e4e4e4 f1f1f1 171717 5c5c5c 757575 171717 ffffff',
    '1b1b1b c4307f d42a2a c2500a 946c00 1b7f3b 1c64d9 7444d8',
    'f0f0f0 fde4ef fde5e4 ffe8d6 fff2c2 dcf5e3 deebff ece5ff',
    'b5b5b5 ff5fae ff5c5c ff9a2e ffcf0a 35d46a 4aa8ff a67bff'),
  criar('escuro', 'Escuro', false, '121212 1d1d1d 343434 2b2b2b ededed b0b0b0 8e8e8e ededed 141414',
    'ededed f27bb0 ff7070 ff9d57 f2ce4e 5fd08a 6fa8ff b394ff',
    '2a2a2a 45283a 472729 45301f 423a1c 203c2b 22324f 352d52',
    '9c9c9c ff6fb8 ff6b6b ffa23d ffe01a 3ddc78 57b0ff b08cff'),
];
/** O tema do aparelho. Quem usava um dos antigos passa para o claro. */
export const temaDoApp = (id?: string) => TEMAS.find(t => t.id === id) ?? TEMAS[0];

// ── paletas só de leitura ──────────────────────────────────────────
// Até a versão 0.3 havia seis temas, e cada desenho diz em qual foi salvo. Sem estas cores, os antigos abririam com as de outro tema.

const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mistura = (a: string, b: string, p: number) => {
  const x = rgb(a), y = rgb(b);
  return '#' + x.map((v, i) => Math.round(v * p + y[i] * (1 - p)).toString(16).padStart(2, '0')).join('');
};
const antigo = (id: string, claro: boolean, papel: string, cores: string): Paleta => {
  const fundo = '#' + papel, canetas = lista(cores);
  return { id, fundo, canetas, fundos: Object.fromEntries(SLOTS.map(s => [s, mistura(canetas[s], fundo, s === 'texto' ? 0.14 : claro ? 0.2 : 0.3)])) as Record<Slot, string> };
};
const ANTIGOS: Paleta[] = [
  antigo('dracula', false, '282a36', 'f8f8f2 ff79c6 ff5555 ffb86c f1fa8c 50fa7b 8be9fd bd93f9'),
  antigo('nord', false, '2e3440', 'd8dee9 b48ead bf616a d08770 ebcb8b a3be8c 88c0d0 81a1c1'),
  antigo('onedark', false, '282c34', 'abb2bf e58fb8 e06c75 d19a66 e5c07b 98c379 61afef c678dd'),
  antigo('github', true, 'ffffff', '1f2328 bf3989 cf222e bc4c00 9a6700 116329 0969da 8250df'),
  antigo('latte', true, 'eff1f5', '4c4f69 ea76cb d20f39 fe640b b06d00 338022 1e66f5 8839ef'),
  antigo('solarized', true, 'fdf6e3', '586e75 d33682 dc322f cb4b16 b58900 859900 268bd2 6c71c4'),
];
export const eAntigo = (id?: string) => ANTIGOS.some(t => t.id === id);

/** As cores de fábrica do Excalidraw, para abrir desenhos de lá e devolver nas cores que ele conhece. */
export const EXCALIDRAW = {
  id: 'excalidraw', fundo: '#ffffff',
  canetas: { texto: '#1e1e1e', rosa: '#c2255c', vermelho: '#e03131', laranja: '#e8590c', amarelo: '#f08c00', verde: '#2f9e44', azul: '#1971c2', roxo: '#6741d9' },
  fundos: { texto: '#e9ecef', rosa: '#fcc2d7', vermelho: '#ffc9c9', laranja: '#ffd8a8', amarelo: '#ffec99', verde: '#b2f2bb', azul: '#a5d8ff', roxo: '#d0bfff' },
  marcas: { texto: '#adb5bd', rosa: '#f06595', vermelho: '#ff6b6b', laranja: '#ff922b', amarelo: '#ffd43b', verde: '#51cf66', azul: '#4dabf7', roxo: '#9775fa' },
} satisfies Paleta;

/** A paleta em que um desenho foi salvo. */
export const paletaDe = (id?: string): Paleta => [EXCALIDRAW, ...TEMAS, ...ANTIGOS].find(t => t.id === id) ?? TEMAS[0];

type Pintado = { type: string; strokeColor: string; backgroundColor: string; opacity: number; strokeWidth: number };
const eTema = (p: Paleta) => TEMAS.some(t => t.id === p.id);
const slotDe = (m: Record<Slot, string>, cor?: string) => SLOTS.find(s => m[s] === cor?.toLowerCase());

/**
 * O marca-texto não tem uma etiqueta no arquivo. Nos temas de agora ele é o que usa uma das cores de `marcas`.
 * Nos antigos e no Excalidraw as cores eram as da caneta: vale o traço à mão grosso e transparente.
 */
const slotMarca = (e: Pintado, de: Paleta): Slot | undefined => {
  if (!eTema(de) && e.type !== 'freedraw') return;
  return (de.marcas && slotDe(de.marcas, e.strokeColor)) ?? (!eTema(de) && e.opacity <= 60 && e.strokeWidth >= 2 ? slotDe(de.canetas, e.strokeColor) : undefined);
};
export const eMarca = (e: Pintado, t: Tema) => e.type === 'freedraw' && !!slotDe(t.marcas, e.strokeColor);

/** A mesma cor em outra paleta. Cor escolhida fora dela fica como está. */
export const corEm = (cor: string, de: Tema, para: Tema) => {
  for (const k of ['canetas', 'marcas', 'fundos'] as const) { const s = slotDe(de[k], cor); if (s) return para[k][s]; }
  return cor;
};
/** Da cor da caneta para a do marca-texto, e de volta. */
export const corDaMarca = (cor: string, t: Tema) => { const s = slotDe(t.canetas, cor); return s ? t.marcas[s] : cor; };
export const corDaCaneta = (cor: string, t: Tema) => { const s = slotDe(t.marcas, cor); return s ? t.canetas[s] : cor; };

export function trocarCores<T extends Pintado>(els: readonly T[], de: Paleta, para: Paleta, novo: (e: T, m: Partial<T>) => T): T[] {
  if (de.id === para.id) return els as T[];
  // Um aparelho ainda na versão 0.3 salva com o nome do tema dele sem trocar as cores que não conhece: elas são as de agora.
  const origens = eAntigo(de.id) ? [de, ...TEMAS] : [de];
  const primeira = (f: (p: Paleta) => string | undefined) => { for (const p of origens) { const c = f(p); if (c) return c; } };
  const papel = (c?: string) => c?.toLowerCase() === de.fundo ? para.fundo : primeira(p => { const k = slotDe(p.canetas, c), f = slotDe(p.fundos, c); return k ? para.canetas[k] : f && para.fundos[f]; });
  return els.map(e => {
    const s = primeira(p => { const k = slotMarca(e, p); return k && (para.marcas ?? para.canetas)[k]; }) ?? papel(e.strokeColor), b = papel(e.backgroundColor);
    return s || b ? novo(e, { ...(s && { strokeColor: s }), ...(b && { backgroundColor: b }) } as Partial<T>) : e;
  });
}

/** Troca as cores sem contar como mudança do desenho: tema é de cada aparelho. */
export const recolorir = <T extends Pintado>(els: readonly T[], de = 'excalidraw', para = 'excalidraw') =>
  trocarCores(els, paletaDe(de), paletaDe(para), (e, m) => ({ ...e, ...m }));

export function vestir(t: Tema) {
  const r = document.documentElement;
  for (const k of ['fundo', 'barra', 'linha', 'sel', 'texto', 'suave', 'apagado', 'destaque', 'sobre'] as const) r.style.setProperty('--' + k, t[k]);
  r.style.setProperty('--vermelho', t.canetas.vermelho);
  r.style.setProperty('--amarelo', t.marcas.amarelo);
  r.dataset.tema = t.id;
  r.style.colorScheme = t.claro ? 'light' : 'dark';
}
