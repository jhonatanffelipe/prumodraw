import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';

const excalidraw = path.resolve(__dirname, 'node_modules/@excalidraw/excalidraw/dist');

/** Troca exata: se o Excalidraw mudar por dentro, a montagem para aqui em vez de sair um app sem as letras. */
const troca = (texto: string, de: string, para: string) => {
  if (texto.split(de).length !== 2) throw new Error(`O Excalidraw mudou; não achei: ${de}`);
  return texto.replace(de, () => para);
};

const LETRAS = [
  { id: 20, nome: 'Caveat', arquivo: 'caveat-latin-600-normal', sobe: 960, desce: -300, linha: 1.26 },
  { id: 21, nome: 'Kalam', arquivo: 'kalam-latin-400-normal', sobe: 1063, desce: -531, linha: 1.45 },
  { id: 22, nome: 'Patrick Hand', arquivo: 'patrick-hand-latin-400-normal', sobe: 1042, desce: -312, linha: 1.36 },
  { id: 23, nome: 'JetBrains Mono', arquivo: 'jetbrains-mono-latin-400-normal', sobe: 1020, desce: -300, linha: 1.32 },
];

/** Registra as letras do Prumodraw no Excalidraw, que só aceita as dele. */
const letras: Plugin = {
  name: 'letras',
  enforce: 'pre',
  transform(codigo, id) {
    if (!/excalidraw\/dist\/dev\/chunk-4FTI6OG3\.js/.test(id)) return;
    let t = troca(codigo, '"Liberation Sans": 9\n};', `"Liberation Sans": 9,\n${LETRAS.map(l => `  "${l.nome}": ${l.id}`).join(',\n')}\n};`);
    t = troca(t, 'var FONT_METADATA = {', `var FONT_METADATA = {\n${LETRAS.map(l =>
      `  ${l.id}: { metrics: { unitsPerEm: 1000, ascender: ${l.sobe}, descender: ${l.desce}, lineHeight: ${l.linha} }, icon: FreedrawIcon },`).join('\n')}`);
    t = troca(t, '    init("Cascadia", ...CascadiaFontFaces);', LETRAS.map(l => `    init("${l.nome}", { uri: "./fonts/${l.arquivo}.woff2" });`).join('\n') + '\n    init("Cascadia", ...CascadiaFontFaces);');
    // Sem internet, a segunda tentativa num servidor de fora só atrasaria a letra.
    return troca(t, '    urls.push(new URL(assetUrl, _ExcalidrawFontFace.ASSETS_FALLBACK_URL));', '');
  },
};

/** Leva as letras do Excalidraw para dentro do app. A Xiaolai (13 MB, chinês) fica de fora. */
const copiarLetras: Plugin = {
  name: 'copiar-letras',
  closeBundle() {
    for (const d of fs.readdirSync(`${excalidraw}/prod/fonts`)) if (d !== 'Xiaolai')
      fs.cpSync(`${excalidraw}/prod/fonts/${d}`, path.resolve(__dirname, 'dist/fonts', d), { recursive: true });
    // O app só fala português; os outros idiomas do Excalidraw não entram.
    const js = path.resolve(__dirname, 'dist/assets');
    for (const f of fs.readdirSync(js)) if (/^[a-z]{2,3}-[A-Z]{2}-[A-Z0-9]{8}-/.test(f) && !f.startsWith('pt-BR-')) fs.rmSync(`${js}/${f}`);
  },
};

export default defineConfig({
  plugins: [letras, react(), copiarLetras],
  publicDir: 'publico',
  define: { __VERSAO__: JSON.stringify(JSON.parse(fs.readFileSync('package.json', 'utf8')).version), 'process.env.IS_PREACT': '"false"' },
  resolve: {
    alias: [
      { find: /^@excalidraw\/excalidraw$/, replacement: `${excalidraw}/dev/index.js` },
      { find: '@excalidraw/estilo.css', replacement: `${excalidraw}/prod/index.css` },
      // O conversor de Mermaid não é usado e pesaria mais que o resto do app.
      { find: '@excalidraw/mermaid-to-excalidraw', replacement: path.resolve(__dirname, 'src/vazio.ts') },
    ],
  },
  build: { target: 'chrome90', chunkSizeWarningLimit: 6000, assetsInlineLimit: 0 },
});
