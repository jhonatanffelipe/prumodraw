const { contextBridge, ipcRenderer } = require('electron');
const pede = nome => (...a) => ipcRenderer.invoke(nome, ...a);
const ao = canal => f => { ipcRenderer.removeAllListeners(canal); ipcRenderer.on(canal, (_, v) => f(v)); };

contextBridge.exposeInMainWorld('Desktop', {
  mac: process.platform === 'darwin', comNuvem: process.argv.includes('--com-nuvem'),
  ...Object.fromEntries(['ler', 'gravar', 'apagar', 'salvarComo', 'colarImagem', 'barras', 'pronto', 'conta', 'entrar', 'sair', 'http'].map(n => [n, pede(n)])),
  aoReceber: ao('receber'), aoComando: ao('comando'),
  aoSalvar: f => { ipcRenderer.removeAllListeners('salvar'); ipcRenderer.on('salvar', () => Promise.resolve(f()).finally(() => ipcRenderer.send('salvou'))); },
});
