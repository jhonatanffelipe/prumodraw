"""Abre o núcleo no Chrome como o app Android abre: https://localhost, com uma ponte Nativo de mentira em memória."""
import hashlib, json, mimetypes, pathlib
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import sync_playwright
RAIZ = pathlib.Path(__file__).parent.parent
DIST = RAIZ / 'nucleo/dist'
mimetypes.add_type('font/woff2', '.woff2'); mimetypes.add_type('text/javascript', '.js')
PONTE = """(() => { const chave='__disco', d = JSON.parse(sessionStorage.getItem(chave) || '{}'), grava = () => sessionStorage.setItem(chave, JSON.stringify(d));
window.__disco = d; window.__saidas = [];
window.Nativo = { ler: a => d[a] ?? null, gravar: (a, t) => { d[a] = t; try { grava(); } catch {} return true; }, apagar: a => { delete d[a]; grava(); },
  salvarComo: (id, n, t, b) => { window.__saidas.push([n, t, b]); setTimeout(() => window.__salvo(id, true), 10); }, compartilhar: (n, t, b) => { window.__saidas.push([n, t, b]); return true; },
  colarImagem: () => window.__copiada ?? null, barras() {}, pronto() {},
  conta: () => d.__conta ?? '', entrar: id => { d.__conta = 'pessoa@exemplo.com'; grava(); setTimeout(() => window.__resposta(id, { email: d.__conta, erro: '' }), 10); }, sair: () => { delete d.__conta; grava(); },
  http: (id, m, u, c, t) => { window.__pedidoDrive(m, u, c).then(r => window.__resposta(id, r)); } }; })()"""

class Drive:
    """Um Google Drive de mentira, com as regras que a sincronização usa. Vários aparelhos podem usar o mesmo."""
    def __init__(s): s.f = {}; s.n = 0; s.envio = {}; s.rede = True; s.log = []
    def novo(s, nome, tipo, pais, marca=None, texto=None):
        s.n += 1; k = f'r{s.n}'; s.f[k] = dict(id=k, name=nome, mimeType=tipo, parents=pais, appProperties=marca or {}, trashed=False, createdTime=f'2026-12-26T10:00:{s.n:02d}.000Z', modifiedTime='2026-12-26T10:00:00.000Z', texto=texto); return s.f[k]
    def cara(s, f): return {**{k: v for k, v in f.items() if k not in ('texto', 'trashed')}, **({'md5Checksum': hashlib.md5(f['texto'].encode()).hexdigest()} if f['texto'] is not None else {})}
    def pedir(s, m, u, c):
        if not s.rede: return dict(status=0, corpo='', local='')
        s.log.append(m + ' ' + u.split('googleapis.com')[1][:60]); p = urlparse(u); q = {k: v[0] for k, v in parse_qs(p.query).items()}; ok = lambda o, l='': dict(status=200, corpo=o if isinstance(o, str) else json.dumps(o), local=l); k = p.path.split('/files')[1].strip('/')
        if k and k not in s.f: return dict(status=404, corpo='{"error":{"message":"não existe"}}', local='')
        if 'sessao' in q:
            a = s.envio.pop(q['sessao']); f = s.f[a['id']] if 'id' in a else s.novo(a['name'], a['mimeType'], a['parents']); f['texto'] = c; f['modifiedTime'] = '2026-12-26T11:00:00.000Z'; return ok(s.cara(f))
        if '/upload/' in p.path: s.n += 1; s.envio[str(s.n)] = {**json.loads(c), **({'id': k} if k else {})}; return ok('', f'https://www.googleapis.com/upload/drive/v3/files?sessao={s.n}')
        if m == 'GET' and not k: return ok({'files': [s.cara(f) for f in s.f.values() if not f['trashed']]})
        if m == 'GET': return ok(s.f[k]['texto'] if q.get('alt') else s.cara(s.f[k]))
        if m == 'POST': o = json.loads(c); return ok(s.cara(s.novo(o['name'], o['mimeType'], o.get('parents', ['root']), o.get('appProperties'))))
        f = s.f[k]; f.update(json.loads(c)); f['parents'] = [x for x in f['parents'] if x not in q.get('removeParents', '').split(',')] + ([q['addParents']] if 'addParents' in q else []); return ok(s.cara(f))

def rota(r):
    p = r.request.url.split('//localhost', 1)
    f = DIST / (p[1].split('?')[0].lstrip('/') or 'index.html') if len(p) == 2 else None
    if f and f.is_file(): r.fulfill(body=f.read_bytes(), content_type=mimetypes.guess_type(f.name)[0] or 'application/octet-stream')
    else: print('fora do app:', r.request.url[:120]); r.abort()

class App:
    def __init__(s, l=1280, a=800, escala=1, toque=False, drive=None, pw=None):
        s.pw = pw or sync_playwright().start(); s.drive = drive or Drive()
        s.nav = s.pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        s.ctx = s.nav.new_context(viewport={'width': l, 'height': a}, device_scale_factor=escala, has_touch=toque)
        s.ctx.add_init_script(PONTE); s.ctx.route('**/*', rota); s.erros = []; s.ctx.expose_function('__pedidoDrive', s.drive.pedir)
        s.p = s.ctx.new_page()
        s.p.on('pageerror', lambda e: s.erros.append(str(e))); s.p.on('console', lambda m: m.type == 'error' and s.erros.append(m.text))
        s.p.goto('https://localhost/'); s.p.wait_for_selector('h1')
    def b(s, nome, exato=True): s.p.get_by_role('button', name=nome, exact=exato).first.click(timeout=5000)
    def risca(s, pontos, passos=4):
        m = s.p.mouse; m.move(*pontos[0]); m.down()
        for x, y in pontos[1:]: m.move(x, y, steps=passos)
        m.up(); s.p.wait_for_timeout(60)
    def cena(s):
        s.p.wait_for_timeout(1100)
        return s.p.evaluate("""() => { const a = JSON.parse(__disco['acervo.json']), id = a.abertos.map(i => a.desenhos.find(d => d.id === i)).sort((x, y) => y.mexido - x.mexido)[0].id; return JSON.parse(__disco[`desenhos/${id}.excalidraw`]); }""")
    def foto(s, f): s.p.screenshot(path=str(f))
    def fim(s): s.nav.close(); s.pw.stop()
