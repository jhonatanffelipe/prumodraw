"""Abre o núcleo no Chrome como o app Android abre: https://localhost, com uma ponte Nativo de mentira em memória."""
import mimetypes, pathlib
from playwright.sync_api import sync_playwright
RAIZ = pathlib.Path(__file__).parent.parent
DIST = RAIZ / 'nucleo/dist'
mimetypes.add_type('font/woff2', '.woff2'); mimetypes.add_type('text/javascript', '.js')
PONTE = """(() => { const chave='__disco', d = JSON.parse(sessionStorage.getItem(chave) || '{}'), grava = () => sessionStorage.setItem(chave, JSON.stringify(d));
window.__disco = d; window.__saidas = [];
window.Nativo = { ler: a => d[a] ?? null, gravar: (a, t) => { d[a] = t; try { grava(); } catch {} return true; }, apagar: a => { delete d[a]; grava(); },
  salvarComo: (id, n, t, b) => { window.__saidas.push([n, t, b]); setTimeout(() => window.__salvo(id, true), 10); }, compartilhar: (n, t, b) => { window.__saidas.push([n, t, b]); return true; },
  colarImagem: () => window.__copiada ?? null, barras() {}, pronto() {} }; })()"""

def rota(r):
    p = r.request.url.split('//localhost', 1)
    f = DIST / (p[1].split('?')[0].lstrip('/') or 'index.html') if len(p) == 2 else None
    if f and f.is_file(): r.fulfill(body=f.read_bytes(), content_type=mimetypes.guess_type(f.name)[0] or 'application/octet-stream')
    else: print('fora do app:', r.request.url[:120]); r.abort()

class App:
    def __init__(s, l=1280, a=800, escala=1, toque=False):
        s.pw = sync_playwright().start()
        s.nav = s.pw.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        s.ctx = s.nav.new_context(viewport={'width': l, 'height': a}, device_scale_factor=escala, has_touch=toque)
        s.ctx.add_init_script(PONTE); s.ctx.route('**/*', rota); s.erros = []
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
