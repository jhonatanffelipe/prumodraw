"""O app desktop de verdade, no Electron deste sistema, com um Google de mentira. Uso: python3 testes/desktop.py (sem tela: xvfb-run -a)"""
import json, os, pathlib, shutil, signal, socket, subprocess, sys, tempfile, time
from playwright.sync_api import sync_playwright
RAIZ = pathlib.Path(__file__).parent.parent; ELECTRON = RAIZ / 'desktop/node_modules/electron/dist/electron'
ruim = 0
def ok(n, v, d=''):
    global ruim; ruim += not v; print(('ok   ' if v else 'ERRO ') + n, '' if v else d)
P = pathlib.Path(tempfile.mkdtemp()); amb = {**os.environ, 'PASTA': str(P)}
s = socket.socket(); s.bind(('127.0.0.1', 0)); PORTA = s.getsockname()[1]; s.close()
pw = sync_playwright().start()
def abrir(*arq):
    proc = subprocess.Popen([ELECTRON, '--no-sandbox', f'--remote-debugging-port={PORTA}', RAIZ / 'testes/electron.js', *arq], env=amb, cwd=P, stdout=subprocess.DEVNULL, stderr=open(P / 'erros.txt', 'a'))
    for _ in range(80):
        time.sleep(.25)
        try: nav = pw.chromium.connect_over_cdp(f'http://127.0.0.1:{PORTA}'); p = nav.contexts[0].pages[0]; break
        except Exception: pass
    p.on('pageerror', lambda e: erros.append(str(e))); p.on('console', lambda m: m.type == 'error' and erros.append(m.text)); p.wait_for_selector('.titulo')
    return proc, nav, p
def fechar(proc, p):
    proc.send_signal(signal.SIGUSR2)
    try: proc.wait(8); return True
    except subprocess.TimeoutExpired: proc.kill(); return False
def b(n): p.get_by_role('button', name=n, exact=True).first.click(timeout=5000)
def risca(*pts):
    p.mouse.move(*pts[0]); p.mouse.down(); [p.mouse.move(*q, steps=4) for q in pts[1:]]; p.mouse.up(); p.wait_for_timeout(60)
disco = P / 'dados/desenhos'
acervo = lambda: json.loads((disco / 'acervo.json').read_text())
des = lambda n: next(d for d in acervo()['desenhos'] if d['nome'] == n)
els = lambda n: json.loads((disco / f"desenhos/{des(n)['id']}.excalidraw").read_text())['elements']
google = lambda: (time.sleep(.3), json.loads((P / 'google.txt').read_text()))[1]
erros = []

proc, nav, p = abrir()
ok('abre com a barra de título', p.inner_text('.titulo') == 'Prumodraw')
ok('a página não alcança o Node', p.evaluate("typeof require + typeof process") == 'undefinedundefined')
ok('nome de arquivo fora da pasta é recusado', p.evaluate("Desktop.ler('../janela.json').then(() => false, () => true)") and p.evaluate("Desktop.gravar('desenhos/../../x.txt', '').then(() => false, () => true)"))
ok('sem pedido para fora do app', p.evaluate("fetch('https://example.com').then(() => false, () => true)")); erros.clear()
p.keyboard.press('Control+n'); p.wait_for_timeout(1500); risca((300, 350), (500, 300), (600, 400)); p.wait_for_timeout(1100)
ok('nada fica embaixo da barra de título', p.evaluate("""() => { const f = document.querySelector('.titulo').getBoundingClientRect().bottom; const v = [...document.querySelectorAll('.editor button, .editor canvas')].map(e => e.getBoundingClientRect()).filter(r => r.width); return f === 34 && v.length > 20 && v.every(r => r.top >= f); }"""))
ok('Ctrl+N e a caneta', [e['type'] for e in els('desenho')] == ['freedraw'], erros); ok('nome na barra de título', p.inner_text('.titulo') == 'desenho · Prumodraw')
p.keyboard.press('Control+s'); p.wait_for_timeout(300); ok('Ctrl+S só avisa', p.get_by_text('Tudo é salvo sozinho.').count() == 1)
b('Exportar e compartilhar'); p.wait_for_timeout(500); ok('sem botão de compartilhar', not p.get_by_role('button', name='Compartilhar', exact=True).count())
for f in ('PNG imagem comum', 'PDF para imprimir', 'SVG não perde nitidez', '.excalidraw abre no Excalidraw'):
    if not p.locator('.exportar').count(): b('Exportar e compartilhar')
    b(f); p.wait_for_timeout(200); b('Salvar em…'); p.wait_for_selector('.exportar', state='detached', timeout=15000)
ok('exporta os quatro formatos', (P / 'desenho.png').read_bytes()[:4] == b'\x89PNG' and (P / 'desenho.pdf').read_bytes()[:5] == b'%PDF-' and b'<svg' in (P / 'desenho.svg').read_bytes()[:300] and json.loads((P / 'desenho.excalidraw').read_text())['type'] == 'excalidraw')
p.keyboard.press('Control+n'); p.wait_for_timeout(1500); b('Retângulo'); risca((300, 300), (500, 400)); p.keyboard.press('Control+Tab'); p.wait_for_timeout(1200)
ok('Ctrl+Tab troca de aba e salva', p.inner_text('.titulo') == 'desenho · Prumodraw' and els('desenho-2')[0]['type'] == 'rectangle')
p.keyboard.press('Control+w'); p.wait_for_timeout(1300); ok('Ctrl+W fecha a aba', acervo()['abertos'] == [des('desenho-2')['id']] and 'desenho-2' in p.inner_text('.titulo'))
p.keyboard.press('Control+z'); p.wait_for_timeout(300); b('Início'); p.wait_for_timeout(600)

b('Entrar com o Google'); p.get_by_label('Nome da pasta no seu Drive').wait_for(); p.get_by_label('Nome da pasta no seu Drive').fill('Desenhos'); p.keyboard.press('Enter'); p.wait_for_timeout(1500); g = google()
ok('login no navegador, com PKCE e volta local', 'code_challenge_method=S256' in g['ultimo'] and 'redirect_uri=http%3A%2F%2F127.0.0.1%3A' in g['ultimo'] and g['trocas'] == ['authorization_code'], g['trocas'])
ok('resposta de outro lugar é ignorada', g['intruso'] == 404)
ok('desenhos vão para o Drive', {'Desenhos', 'desenho.excalidraw', 'desenho-2.excalidraw'} <= {f['name'] for f in g['arquivos'].values()}, g['arquivos'].keys())
ok('a autorização não fica aberta no disco nem na página', '"r1"' not in (P / 'dados/conta.json').read_text() and 'p1' not in p.evaluate("JSON.stringify(Object.values(localStorage))") )

b('Abrir desenho'); p.wait_for_timeout(1400); b('Caneta'); risca((300, 600), (500, 600)); fechou = fechar(proc, p)
ok('fechar logo depois do risco salva antes', fechou and len(els('desenho')) == 2, (fechou, len(els('desenho'))))
fora = P / 'planta baixa.excalidraw'; shutil.copy(P / 'desenho.excalidraw', fora)
proc, nav, p = abrir(str(fora)); p.wait_for_timeout(1800)
ok('arquivo aberto pelo sistema', 'planta baixa' in p.inner_text('.titulo'), p.inner_text('.titulo')); b('Início'); p.wait_for_timeout(2500); g = google()
ok('continua na conta e renova a autorização sozinho', 'refresh_token' in g['trocas'] and 'tudo no Drive' in p.inner_text('.estado'), (g['trocas'], p.inner_text('.estado')))
r = subprocess.run([ELECTRON, '--no-sandbox', RAIZ / 'testes/electron.js', P / 'desenho.png'], env=amb, cwd=P, timeout=20, capture_output=True); p.wait_for_timeout(2000)
ok('segunda abertura usa a mesma janela, e a imagem entra travada', p.inner_text('.titulo') == 'desenho-3 · Prumodraw' and els('desenho-3')[0].get('locked'), p.inner_text('.titulo'))
b('Início'); p.wait_for_timeout(300); b('Configurações'); b('Sair'); p.locator('.caixa .cheio').click(); p.wait_for_timeout(500); g = google(); ok('sair apaga e revoga a autorização', not (P / 'dados/conta.json').exists() and g['trocas'][-1] == 'revoke' and 'Neste computador' in p.inner_text('.estado'))
ok('sem erro na página', not [e for e in erros if 'subsetting' not in e], erros)
if len(sys.argv) > 1: b('Início'); p.wait_for_timeout(300); b('Abrir planta baixa'); p.wait_for_timeout(1500); p.screenshot(path=sys.argv[1])
fechar(proc, p); pw.stop(); shutil.rmtree(P)
print('\nTudo certo.' if not ruim else f'\n{ruim} com erro.'); raise SystemExit(bool(ruim))
