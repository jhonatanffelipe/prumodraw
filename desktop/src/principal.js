import { app, BrowserWindow, clipboard, dialog, ipcMain, Menu, nativeTheme, protocol, screen, session, shell } from 'electron';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Google } from './google.js';

const AQUI = import.meta.dirname, MAC = process.platform === 'darwin', CASA = 'app://prumodraw';
/** Montado, o núcleo vem dentro do pacote; no desenvolvimento, sai direto de nucleo/dist. */
const WEB = [path.join(AQUI, '../web'), path.join(AQUI, '../../nucleo/dist')].find(p => fs.existsSync(p));
const TIPOS = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', svg: 'image/svg+xml', png: 'image/png', wasm: 'application/wasm', json: 'application/json', txt: 'text/plain; charset=utf-8' };
const IMAGENS = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', bmp: 'image/bmp' };
const ext = f => path.extname(f).slice(1).toLowerCase();

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
if (!app.requestSingleInstanceLock()) app.exit();

let janela = null, pronta = false, saindo = false;
const chegando = [];

// ── arquivos ───────────────────────────────────────────────────────

const disco = () => path.join(app.getPath('userData'), 'desenhos');
/** Só nomes simples dentro da pasta do app. */
function lugar(a) {
  if (typeof a !== 'string' || !/^([a-z]+\/)?[\w-]+\.[a-z]+$/.test(a)) throw new Error('nome inválido');
  return path.join(disco(), a);
}
/** Grava ao lado e troca no fim: se faltar luz no meio, o arquivo antigo continua inteiro. */
async function gravar(f, dados) {
  await fs.promises.mkdir(path.dirname(f), { recursive: true });
  const novo = `${f}.novo`, h = await fs.promises.open(novo, 'w');
  try { await h.writeFile(dados); await h.sync(); } finally { await h.close(); }
  await fs.promises.rename(novo, f);
}

const google = new Google(path.join(AQUI, 'google.json'), () => app.getPath('userData'));

const pedidos = {
  ler: a => fs.promises.readFile(lugar(a), 'utf8').catch(e => { if (e.code === 'ENOENT') return null; throw e; }),
  gravar: (a, t) => gravar(lugar(a), String(t)),
  apagar: a => fs.promises.rm(lugar(a), { force: true }),
  salvarComo: async (nome, dados) => {
    const e = ext(nome), r = await dialog.showSaveDialog(janela, { defaultPath: path.join(app.getPath('documents'), path.basename(nome)), filters: [{ name: e.toUpperCase(), extensions: [e] }] });
    if (r.canceled || !r.filePath) return false;
    await fs.promises.writeFile(r.filePath, Buffer.from(dados));
    return true;
  },
  colarImagem: () => { const i = clipboard.readImage(); return i.isEmpty() ? null : i.toDataURL(); },
  barras: (cor, claro) => {
    if (!/^#[0-9a-f]{6}$/i.test(cor)) return;
    nativeTheme.themeSource = claro ? 'light' : 'dark';
    janela?.setBackgroundColor(cor);
    if (!MAC) janela?.setTitleBarOverlay({ color: cor, symbolColor: claro ? '#171717' : '#ededed', height: 34 });
  },
  pronto: () => { pronta = true; for (const r of chegando.splice(0)) janela.webContents.send('receber', r); },
  conta: () => google.conta(),
  entrar: () => google.entrar().then(email => { if (email) mostrar(); return { email, erro: '' }; }, e => ({ email: '', erro: e.message })),
  sair: () => google.sair(),
  http: (m, u, c, t) => google.pedir(m, u, c, t),
};
for (const [nome, f] of Object.entries(pedidos)) ipcMain.handle(nome, (e, ...a) => {
  if (!e.senderFrame?.url.startsWith(`${CASA}/`)) throw new Error('origem recusada');
  return f(...a);
});

// ── desenhos e imagens abertos pelo sistema ────────────────────────

async function receber(f) {
  const e = ext(f), nome = path.basename(f).replace(/\.\w+$/, '');
  if (e !== 'excalidraw' && !IMAGENS[e]) return;
  try {
    const b = await fs.promises.readFile(f);
    const r = IMAGENS[e] ? { tipo: 'imagem', nome, dados: `data:${IMAGENS[e]};base64,${b.toString('base64')}` } : { tipo: 'desenho', nome, dados: b.toString('utf8') };
    if (pronta) janela.webContents.send('receber', r); else chegando.push(r);
  } catch (x) { dialog.showErrorBox('Não consegui abrir o arquivo', `${f}\n${x.message}`); }
}
const daLinha = (argv, pasta) => argv.slice(1).filter(a => !a.startsWith('-') && /\.\w+$/.test(a)).map(a => path.resolve(pasta, a)).filter(f => fs.existsSync(f)).forEach(receber);
app.on('open-file', (e, f) => { e.preventDefault(); receber(f); if (app.isReady()) mostrar(); });
app.on('second-instance', (_, argv, pasta) => { mostrar(); daLinha(argv, pasta); });

// ── janela ─────────────────────────────────────────────────────────

const ondeEstava = () => path.join(app.getPath('userData'), 'janela.json');
function tamanho() {
  try {
    const j = JSON.parse(fs.readFileSync(ondeEstava(), 'utf8')), t = screen.getDisplayMatching(j).workArea;
    // Se o monitor de antes não está mais ligado, volta para o centro.
    if (j.x + j.width > t.x + 80 && j.x < t.x + t.width - 80 && j.y >= t.y - 10 && j.y < t.y + t.height - 80) return j;
  } catch { /* primeira vez */ }
  return { width: 1280, height: 820 };
}

/** O tema escolhido, antes de a página abrir: a janela já nasce na cor certa. */
function noEscuro() {
  try { return JSON.parse(fs.readFileSync(path.join(disco(), 'acervo.json'), 'utf8')).config.tema === 'escuro'; } catch { return false; }
}

function mostrar() {
  if (!janela) return criar();
  if (janela.isMinimized()) janela.restore();
  janela.show(); janela.focus();
}

function criar() {
  const t = tamanho(), escuro = noEscuro(), cor = escuro ? '#121212' : '#ffffff';
  pronta = false; saindo = false;
  janela = new BrowserWindow({
    ...t, minWidth: 760, minHeight: 520, show: false, title: 'Prumodraw', backgroundColor: cor,
    titleBarStyle: 'hidden', ...(MAC ? { trafficLightPosition: { x: 12, y: 10 } } : { titleBarOverlay: { color: cor, symbolColor: escuro ? '#ededed' : '#171717', height: 34 } }),
    webPreferences: { preload: path.join(AQUI, 'ponte.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, additionalArguments: google.existe ? ['--com-nuvem'] : [] },
  });
  const j = janela, w = j.webContents;
  if (t.cheia) j.maximize();
  j.once('ready-to-show', () => j.show());
  // A folha tem o zoom dela; o do navegador só desalinharia a interface.
  w.on('did-finish-load', () => { w.setVisualZoomLevelLimits(1, 1); w.setZoomLevel(0); });
  w.setWindowOpenHandler(({ url }) => { if (/^https:\/\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  w.on('will-navigate', e => e.preventDefault());
  // Antes de fechar, a página termina de salvar.
  j.on('close', e => {
    if (saindo) return;
    e.preventDefault();
    try { fs.writeFileSync(ondeEstava(), JSON.stringify({ ...j.getNormalBounds(), cheia: j.isMaximized() })); } catch { /* não faz falta */ }
    const fim = () => { clearTimeout(prazo); saindo = true; if (!j.isDestroyed()) j.close(); if (fechando) app.quit(); };
    const prazo = setTimeout(fim, 4000);
    ipcMain.removeAllListeners('salvou'); ipcMain.once('salvou', fim);
    w.send('salvar');
  });
  j.on('closed', () => { janela = null; pronta = false; });
  j.loadURL(`${CASA}/index.html`);
}
let fechando = false;
app.on('before-quit', () => { fechando = true; });

function servir() {
  const pagina = fs.readFileSync(path.join(WEB, 'index.html'), 'utf8');
  const dentro = [...pagina.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => `'sha256-${crypto.createHash('sha256').update(m[1]).digest('base64')}'`).join(' ');
  const regra = `default-src 'self'; script-src 'self' 'wasm-unsafe-eval' ${dentro}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' data: blob:; worker-src 'self' blob:; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'`;
  protocol.handle('app', async r => {
    const u = new URL(r.url), f = path.join(WEB, path.normalize(decodeURIComponent(u.pathname)));
    if (u.host !== 'prumodraw' || !f.startsWith(WEB + path.sep)) return new Response(null, { status: 404 });
    try { return new Response(await fs.promises.readFile(f), { headers: { 'Content-Type': TIPOS[ext(f)] ?? 'application/octet-stream', 'Content-Security-Policy': regra, 'X-Content-Type-Options': 'nosniff' } }); }
    catch { return new Response(null, { status: 404 }); }
  });
}

function cardapio() {
  // No Windows os comandos ficam na própria janela. O macOS precisa do menu até para copiar e colar.
  if (!MAC) return Menu.setApplicationMenu(null);
  const manda = c => () => { mostrar(); janela?.webContents.send('comando', c); };
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'Prumodraw', submenu: [{ role: 'about', label: 'Sobre o Prumodraw' }, { type: 'separator' }, { role: 'hide', label: 'Ocultar Prumodraw' }, { role: 'hideOthers', label: 'Ocultar outros' }, { role: 'unhide', label: 'Mostrar tudo' }, { type: 'separator' }, { role: 'quit', label: 'Encerrar Prumodraw' }] },
    { label: 'Arquivo', submenu: [{ label: 'Novo desenho', accelerator: 'Cmd+N', click: manda('novo') }, { label: 'Abrir…', accelerator: 'Cmd+O', click: manda('abrir') }, { type: 'separator' }, { label: 'Fechar aba', accelerator: 'Cmd+W', click: manda('fechar') }] },
    { label: 'Editar', submenu: [{ role: 'undo', label: 'Desfazer' }, { role: 'redo', label: 'Refazer' }, { type: 'separator' }, { role: 'cut', label: 'Recortar' }, { role: 'copy', label: 'Copiar' }, { role: 'paste', label: 'Colar' }, { role: 'selectAll', label: 'Selecionar tudo' }] },
    { label: 'Janela', submenu: [{ role: 'minimize', label: 'Minimizar' }, { role: 'zoom', label: 'Zoom' }, { role: 'togglefullscreen', label: 'Tela cheia' }] },
  ]));
}

app.whenReady().then(() => {
  const pode = new Set(['clipboard-read', 'clipboard-sanitized-write', 'fullscreen']);
  session.defaultSession.setPermissionRequestHandler((_, p, f) => f(pode.has(p)));
  session.defaultSession.setPermissionCheckHandler((_, p) => pode.has(p));
  session.defaultSession.setSpellCheckerEnabled(false); // senão o Chromium baixa dicionários por conta própria
  servir(); cardapio(); criar();
  if (!MAC) daLinha(process.argv, process.cwd());
  app.on('activate', mostrar);
});
app.on('window-all-closed', () => { if (!MAC) app.quit(); });
