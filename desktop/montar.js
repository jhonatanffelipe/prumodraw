/**
 * Monta o app para Windows e macOS, a partir de qualquer sistema: `node montar.js win mac` (os dois, se não disser).
 * Precisa de nucleo/dist pronto. O instalador do Windows usa `7z`, `makensis` e o plugin nsis7z (pasta em NSIS7Z);
 * a assinatura do macOS usa `rcodesign`.
 */
import { packager } from '@electron/packager';
import { flipFuses, FuseV1Options, FuseVersion } from '@electron/fuses';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const AQUI = import.meta.dirname, RAIZ = path.dirname(AQUI), SAIDA = path.join(RAIZ, 'build'), VEZ = path.join(SAIDA, 'desktop');
const pede = process.argv.slice(2), quer = s => !pede.length || pede.includes(s);
const pacote = JSON.parse(fs.readFileSync(path.join(AQUI, 'package.json'))), versao = pacote.version;
if (JSON.parse(fs.readFileSync(path.join(RAIZ, 'nucleo/package.json'))).version !== versao) throw new Error('As versões de nucleo e desktop são diferentes.');
const roda = (c, a, o) => execFileSync(c, a, { stdio: ['ignore', 'ignore', 'inherit'], ...o });
const tudo = d => fs.readdirSync(d, { recursive: true, withFileTypes: true }).reduce((s, f) => s + (f.isFile() ? fs.statSync(path.join(f.parentPath, f.name)).size : 0), 0);
const mostra = f => console.log(path.relative(RAIZ, f), (fs.statSync(f).size / 1e6).toFixed(1) + ' MB');

// Só o que o app usa: a casca, o núcleo montado e, se houver, o google.json.
const fonte = path.join(VEZ, 'fonte');
fs.rmSync(VEZ, { recursive: true, force: true });
fs.cpSync(path.join(AQUI, 'src'), path.join(fonte, 'src'), { recursive: true });
fs.cpSync(path.join(RAIZ, 'nucleo/dist'), path.join(fonte, 'web'), { recursive: true });
const { name, productName, description, author, license, type, main } = pacote;
fs.writeFileSync(path.join(fonte, 'package.json'), JSON.stringify({ name, productName, version: versao, description, author, license, type, main }));
if (!fs.existsSync(path.join(fonte, 'src/google.json'))) console.warn('Sem desktop/src/google.json: o app sai sem o Google Drive.');

const comum = {
  dir: fonte, out: path.join(VEZ, 'pronto'), name: 'Prumodraw', overwrite: true, asar: true, prune: false, quiet: true,
  electronVersion: pacote.devDependencies.electron, appVersion: versao, buildVersion: versao, appCopyright: 'Jhonatan Nascimento. Licença MIT.', appBundleId: 'br.com.jhonatan.prumodraw',
};
/** Tranca o Electron: o executável só serve para abrir este app. */
const trancar = f => flipFuses(f, { version: FuseVersion.V1, [FuseV1Options.RunAsNode]: false, [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false, [FuseV1Options.EnableNodeCliInspectArguments]: false, [FuseV1Options.OnlyLoadAppFromAsar]: true });

if (quer('win')) {
  const [p] = await packager({ ...comum, platform: 'win32', arch: 'x64', icon: path.join(AQUI, 'icones/icone.ico'), win32metadata: { CompanyName: 'Jhonatan Nascimento', FileDescription: 'Prumodraw', ProductName: 'Prumodraw', InternalName: 'Prumodraw', OriginalFilename: 'Prumodraw.exe' } });
  for (const f of fs.readdirSync(path.join(p, 'locales'))) if (!['pt-BR.pak', 'en-US.pak'].includes(f)) fs.rmSync(path.join(p, 'locales', f));
  await trancar(path.join(p, 'Prumodraw.exe'));
  const f = path.join(SAIDA, 'Prumodraw-Windows.exe'), z = path.join(VEZ, 'app.7z');
  roda('7z', ['a', '-mx=9', '-md=64m', '-mfb=128', '-bd', z, '.'], { cwd: p });
  roda('makensis', ['-V2', '-INPUTCHARSET', 'UTF8', `-DVERSAO=${versao}`, `-DORIGEM=${z}`, `-DTAMANHO=${Math.round(tudo(p) / 1024)}`, `-DPLUGIN=${process.env.NSIS7Z}`, `-DICONE=${path.join(AQUI, 'icones/icone.ico')}`, `-DSAIDA=${f}`, path.join(AQUI, 'instalador.nsi')]);
  mostra(f);
}

if (quer('mac')) for (const [arch, nome] of [['arm64', 'Apple'], ['x64', 'Intel']]) {
  const [p] = await packager({ ...comum, platform: 'darwin', arch, icon: path.join(AQUI, 'icones/icone.icns'), appCategoryType: 'public.app-category.graphics-design', darwinDarkModeSupport: true, extendInfo: {
    CFBundleDevelopmentRegion: 'pt_BR',
    CFBundleDocumentTypes: [
      { CFBundleTypeName: 'Desenho do Excalidraw', CFBundleTypeExtensions: ['excalidraw'], CFBundleTypeRole: 'Editor', LSHandlerRank: 'Owner', CFBundleTypeIconFile: 'electron.icns' },
      { CFBundleTypeName: 'Imagem', LSItemContentTypes: ['public.image'], CFBundleTypeRole: 'Viewer', LSHandlerRank: 'Alternate' },
    ],
  } });
  const a = path.join(p, 'Prumodraw.app'), dentro = path.join(a, 'Contents/Frameworks/Electron Framework.framework/Versions/A/Resources');
  for (const f of fs.readdirSync(dentro)) if (f.endsWith('.lproj') && !['pt_BR.lproj', 'en.lproj'].includes(f)) fs.rmSync(path.join(dentro, f), { recursive: true });
  await trancar(a);
  // Assinatura local (sem certificado da Apple): sem ela, um Mac com chip Apple nem abre o app.
  roda(process.env.RCODESIGN ?? 'rcodesign', ['sign', '--entitlements-xml-path', path.join(AQUI, 'permissoes.plist'), a], { stdio: ['ignore', 'ignore', 'pipe'] });
  const f = path.join(SAIDA, `Prumodraw-Mac-${nome}.tar.xz`);
  // Em .zip passaria do limite de 100 MB por arquivo do GitHub. O Finder abre .tar.xz com dois cliques.
  roda('tar', ['--owner=0', '--group=0', '--numeric-owner', '-cf', f, '-I', 'xz -9e -T1', 'Prumodraw.app'], { cwd: p });
  mostra(f);
}
