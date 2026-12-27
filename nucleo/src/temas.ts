/** Os seis temas: cores da interface e as oito canetas de cada um. */
export type Slot = 'texto' | 'rosa' | 'vermelho' | 'laranja' | 'amarelo' | 'verde' | 'azul' | 'roxo';
export const SLOTS: Slot[] = ['texto', 'rosa', 'vermelho', 'laranja', 'amarelo', 'verde', 'azul', 'roxo'];
export const NOME_COR: Record<Slot, string> = { texto: 'Cor do texto', rosa: 'Rosa', vermelho: 'Vermelho', laranja: 'Laranja', amarelo: 'Amarelo', verde: 'Verde', azul: 'Azul', roxo: 'Roxo' };

export interface Tema {
  id: string; nome: string; claro: boolean;
  fundo: string; barra: string; linha: string; sel: string; texto: string; suave: string; apagado: string; destaque: string; sobre: string;
  canetas: Record<Slot, string>;
  fundos: Record<Slot, string>;
}

const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mistura = (a: string, b: string, p: number) => {
  const x = rgb(a), y = rgb(b);
  return '#' + x.map((v, i) => Math.round(v * p + y[i] * (1 - p)).toString(16).padStart(2, '0')).join('');
};

const criar = (id: string, nome: string, claro: boolean, base: string, canetas: string): Tema => {
  const [fundo, barra, linha, sel, texto, suave, apagado, destaque, sobre] = base.split(' ').map(c => '#' + c);
  const cores = canetas.split(' ').map(c => '#' + c);
  const mapa = Object.fromEntries(SLOTS.map((s, i) => [s, cores[i]])) as Record<Slot, string>;
  const fundos = Object.fromEntries(SLOTS.map(s => [s, mistura(mapa[s], fundo, s === 'texto' ? 0.14 : claro ? 0.2 : 0.3)])) as Record<Slot, string>;
  return { id, nome, claro, fundo, barra, linha, sel, texto, suave, apagado, destaque, sobre, canetas: mapa, fundos };
};

export const TEMAS: Tema[] = [
  criar('dracula', 'Drácula', false, '282a36 21222c 44475a 343645 f8f8f2 cecfcc 8290c4 ff79c6 21222c', 'f8f8f2 ff79c6 ff5555 ffb86c f1fa8c 50fa7b 8be9fd bd93f9'),
  criar('nord', 'Nord', false, '2e3440 272c36 434c5e 363e4c d8dee9 b6bcc7 8b98b0 88c0d0 272c36', 'd8dee9 b48ead bf616a d08770 ebcb8b a3be8c 88c0d0 81a1c1'),
  criar('onedark', 'One Dark', false, '282c34 21252b 3e4451 313640 c4cad6 9ea6b3 868d9b 61afef 21252b', 'abb2bf e58fb8 e06c75 d19a66 e5c07b 98c379 61afef c678dd'),
  criar('github', 'GitHub Claro', true, 'ffffff f0f2f5 d0d7de dee3e8 1f2328 4c4f53 636b74 0969da ffffff', '1f2328 bf3989 cf222e bc4c00 9a6700 116329 0969da 8250df'),
  criar('latte', 'Catppuccin Latte', true, 'eff1f5 e2e5ec ccd0da d6d9e2 4c4f69 5f6178 6d7088 8839ef ffffff', '4c4f69 ea76cb d20f39 fe640b b06d00 338022 1e66f5 8839ef'),
  criar('solarized', 'Solarized Claro', true, 'fdf6e3 eee8d5 d9d2c2 e2dccb 475b62 5b6d73 6b7b80 d33682 ffffff', '586e75 d33682 dc322f cb4b16 b58900 859900 268bd2 6c71c4'),
];

/** As cores de fábrica do Excalidraw, para abrir desenhos de lá e devolver nas cores que ele conhece. */
export const EXCALIDRAW: Tema = {
  ...TEMAS[3], id: 'excalidraw', nome: 'Excalidraw', fundo: '#ffffff',
  canetas: { texto: '#1e1e1e', rosa: '#c2255c', vermelho: '#e03131', laranja: '#e8590c', amarelo: '#f08c00', verde: '#2f9e44', azul: '#1971c2', roxo: '#6741d9' },
  fundos: { texto: '#e9ecef', rosa: '#fcc2d7', vermelho: '#ffc9c9', laranja: '#ffd8a8', amarelo: '#ffec99', verde: '#b2f2bb', azul: '#a5d8ff', roxo: '#d0bfff' },
};

export const temaDe = (id?: string) => id === 'excalidraw' ? EXCALIDRAW : TEMAS.find(t => t.id === id) ?? TEMAS[0];

/** Mapa "cor no tema de origem → cor no tema de destino". Cor escolhida fora da paleta fica como está. */
const tabela = (de: Tema, para: Tema) => {
  const m = new Map<string, string>();
  for (const s of SLOTS) { m.set(de.fundos[s], para.fundos[s]); }
  for (const s of SLOTS) { m.set(de.canetas[s], para.canetas[s]); }
  m.set(de.fundo, para.fundo);
  return m;
};

export function trocarCores<T extends { strokeColor: string; backgroundColor: string }>(els: readonly T[], de: Tema, para: Tema, novo: (e: T, m: Partial<T>) => T): T[] {
  if (de.id === para.id) return els as T[];
  const m = tabela(de, para);
  return els.map(e => {
    const s = m.get(e.strokeColor?.toLowerCase()), b = m.get(e.backgroundColor?.toLowerCase());
    return s || b ? novo(e, { ...(s && { strokeColor: s }), ...(b && { backgroundColor: b }) } as Partial<T>) : e;
  });
}

/** Troca as cores sem contar como mudança do desenho: tema é de cada aparelho. */
export const recolorir = <T extends { strokeColor: string; backgroundColor: string }>(els: readonly T[], de = 'excalidraw', para = 'excalidraw') =>
  trocarCores(els, temaDe(de), temaDe(para), (e, m) => ({ ...e, ...m }));

export function vestir(t: Tema) {
  const r = document.documentElement;
  for (const k of ['fundo', 'barra', 'linha', 'sel', 'texto', 'suave', 'apagado', 'destaque', 'sobre'] as const) r.style.setProperty('--' + k, t[k]);
  r.style.setProperty('--verde', t.canetas.verde);
  r.style.setProperty('--vermelho', t.canetas.vermelho);
  r.style.setProperty('--roxo', t.canetas.roxo);
  r.style.setProperty('--amarelo', t.canetas.amarelo);
  r.style.setProperty('--marcado', mistura(t.destaque, t.barra, 0.28));
  r.style.colorScheme = t.claro ? 'light' : 'dark';
}
