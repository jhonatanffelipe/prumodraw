"""Verificações da interface, no Chrome, com a mesma montagem que vai no APK. Uso: python3 testes/testar.py"""
import base64, io, json, zipfile
from base import *
ruim = 0
def ok(n, v, d=''):
    global ruim; ruim += not v; print(('ok   ' if v else 'ERRO ') + n, '' if v else d)
def radio(a, n): a.p.get_by_role('radio', name=n, exact=True).first.click(); a.p.wait_for_timeout(200)
def item(a, n): a.p.get_by_role('menuitem', name=n, exact=True).click(); a.p.wait_for_timeout(300)
def png(l=1000, h=600):
    from PIL import Image
    f = io.BytesIO(); Image.new('RGB', (l, h), '#fff').save(f, 'PNG'); return 'data:image/png;base64,' + base64.b64encode(f.getvalue()).decode()
tipos = lambda c: [e['type'] for e in c['elements']]

a = App(); p = a.p
a.b('Folha em branco desenho livre'); p.wait_for_timeout(1200)
a.risca([(300, 300), (400, 200), (500, 300)]); a.risca([(300, 500), (400, 450), (500, 500)]); ok('caneta desenha ao abrir', tipos(a.cena()) == ['freedraw'] * 2)
a.b('Desfazer'); ok('desfazer', len(a.cena()['elements']) == 1); a.b('Refazer'); ok('refazer', len(a.cena()['elements']) == 2)
a.b('Marca-texto'); radio(a, 'Amarelo'); a.risca([(300, 600), (600, 600)]); m = a.cena()['elements'][-1]; ok('marca-texto', m['opacity'] == 45 and m['strokeWidth'] > 5 and m['strokeColor'] == '#ffcf0a', m)
a.b('Caneta'); p.get_by_label('Espessura').fill('8'); a.risca([(300, 680), (600, 680)]); m = a.cena()['elements'][-1]; ok('espessura em px', abs(m['strokeWidth'] * 4.25 - 8) < .01 and m['opacity'] == 100, m)
a.b('Borracha'); a.risca([(400, 660), (400, 710)]); ok('borracha', len(a.cena()['elements']) == 3)
a.b('Retângulo'); radio(a, 'Rosa'); p.get_by_role('radiogroup', name='Fundo', exact=True).get_by_role('radio', name='Rosa').click(); a.risca([(700, 200), (900, 300)]); m = a.cena()['elements'][-1]; ok('forma com fundo', m['backgroundColor'] != 'transparent' and m['strokeWidth'] == 2, m)
p.keyboard.press('Enter'); p.wait_for_timeout(200); p.keyboard.type('Olá, ação'); p.keyboard.press('Escape'); ok('texto dentro da forma', a.cena()['elements'][-1].get('text') == 'Olá, ação')
for nome, n in (('Letra solta', 20), ('Letra de caderno', 21), ('Letra de forma', 22), ('Excalidraw', 5), ('Normal', 6), ('Código', 23)):
    a.b(nome); m = a.cena()['elements'][-1]; ok('letra ' + nome, m['fontFamily'] == n and p.evaluate("f => document.fonts.check('20px \"' + f + '\"')", {20: 'Caveat', 21: 'Kalam', 22: 'Patrick Hand', 5: 'Excalifont', 6: 'Nunito', 23: 'JetBrains Mono'}[n]), m)
a.b('Caneta'); a.risca([(800, 500), (860, 500), (860, 560), (800, 560), (800, 500)]); ok('caneta não pinta o fundo', a.cena()['elements'][-1]['backgroundColor'] == 'transparent')
a.b('Início'); p.wait_for_timeout(500)

a.b('Fluxograma formas que se ligam'); p.wait_for_timeout(1200)
a.b('Processo'); p.wait_for_timeout(300); n0 = len(a.cena()['elements'])
for x in ('Início/fim', 'Dados', 'Decisão', 'Banco', 'Processo'): a.b(x); p.wait_for_timeout(300)
c = a.cena(); s = [e for e in c['elements'] if e['type'] == 'arrow']; ids = {e['id']: e for e in c['elements']}
ok('formas nascem ligadas', len(s) == 9 and all(e['startBinding'] and e['endBinding'] for e in s), len(s))
ok('as duas pontas conhecem a seta', all(any(b['id'] == e['id'] for b in ids[e[k]['elementId']]['boundElements']) for e in s for k in ('startBinding', 'endBinding')))
a.b('Ligar um processo à direita'); p.wait_for_timeout(300); alvo = a.cena()['elements']; antes = [e for e in alvo if e['type'] == 'arrow'][-1]
p.keyboard.press('ArrowDown'); p.keyboard.press('ArrowDown'); p.keyboard.press('ArrowDown'); depois = next(e for e in a.cena()['elements'] if e['id'] == antes['id']); ok('mover a forma leva a seta', depois['points'] != antes['points'] or depois['y'] != antes['y'])
a.b('Seta'); radio(a, 'em L'); a.risca([(200, 200), (260, 400)]); ok('seta em L', a.cena()['elements'][-1].get('elbowed'))
radio(a, 'curva'); e = a.cena()['elements'][-1]; ok('seta curva', not e.get('elbowed') and e['roundness']); a.b('Início'); p.wait_for_timeout(500)

p.evaluate("s => { window.__copiada = s; window.__receber({ tipo: 'imagem', nome: 'tela', dados: s }) }", png(5000, 3000)); p.wait_for_selector('text=Travar a imagem'); p.wait_for_timeout(1200)
c = a.cena(); f = list(c['files'].values())[0]; ok('imagem de outro app entra travada', c['elements'][0]['locked'] and c['elements'][0]['type'] == 'image')
a.risca([(400, 300), (600, 400)]); ok('risca por cima', tipos(a.cena()) == ['image', 'freedraw'], tipos(a.cena()))
a.b('Borracha'); a.risca([(700, 300), (720, 340)]); ok('borracha poupa a imagem', 'image' in tipos(a.cena()))
a.b('Colar'); p.wait_for_timeout(900); ok('colar imagem', tipos(a.cena()).count('image') == 2 and tipos(a.cena())[-1] == 'freedraw')
a.b('Exportar e compartilhar'); p.wait_for_timeout(600)
for x in ('PNG imagem comum', 'SVG não perde nitidez', 'PDF para imprimir', '.excalidraw abre no Excalidraw'): a.b(x); a.b('Compartilhar'); p.wait_for_timeout(1500)
radio(a, 'só os riscos') if p.get_by_role('radio', name='só os riscos').count() else None
s = {n.split('.')[-1]: base64.b64decode(b) for n, _, b in p.evaluate('__saidas')}
ok('PNG', s['png'][:4] == b'\x89PNG'); ok('SVG com imagem dentro', b'data:image' in s['svg']); ok('PDF', s['pdf'][:5] == b'%PDF-' and b'%%EOF' in s['pdf'][-8:])
x = json.loads(s['excalidraw']); ok('.excalidraw nas cores do Excalidraw', x['type'] == 'excalidraw' and x['elements'][-1]['strokeColor'] == '#1e1e1e', x['elements'][-1]['strokeColor'])
a.b('Fechar'); a.b('Início'); p.wait_for_timeout(700)

a.b('Configurações'); a.b('Guardar cópia de tudo'); p.wait_for_timeout(500); z = zipfile.ZipFile(io.BytesIO(base64.b64decode(p.evaluate('__saidas.at(-1)[2]')))); ok('cópia de segurança', len(z.namelist()) == 4, z.namelist())
with p.expect_file_chooser() as fc: a.b('Restaurar cópia')
fc.value.set_files({'name': 'c.zip', 'mimeType': 'application/zip', 'buffer': base64.b64decode(p.evaluate('__saidas.at(-1)[2]'))}); p.wait_for_timeout(900)
ok('restaurar cópia', len(json.loads(p.evaluate("__disco['acervo.json']"))['desenhos']) == 6)
ok('só dois temas', p.locator('.temas button').all_inner_texts() == ['Claro', 'Escuro'] and p.locator('.temas .ativo').inner_text() == 'Claro')
for t in ('Escuro', 'Claro', 'Escuro'): a.b(t); p.wait_for_timeout(150)
a.b('Início'); p.wait_for_timeout(1500); p.reload(); p.wait_for_selector('h1'); p.wait_for_timeout(600); ok('tema continua depois de fechar', 'Escuro' in p.locator('.estado').inner_text())
a.b('Abrir desenho'); p.wait_for_timeout(1300); a.risca([(300, 740), (500, 740)]); c = a.cena(); ok('cores seguem o tema', c['prumodraw']['tema'] == 'escuro' and any(e['strokeColor'] == '#ffe01a' for e in c['elements']) and any(e['strokeColor'] == '#ededed' for e in c['elements']))
a.b('Mais opções'); item(a, 'Mover para a lixeira'); p.wait_for_timeout(500); d = json.loads(p.evaluate("__disco['acervo.json']"))['desenhos']; ok('lixeira', sum('lixo' in x for x in d) == 1)
ok('sem erro na página (tablet)', not [e for e in a.erros if 'unload' not in e and 'subsetting' not in e], a.erros); a.fim()

# troca de tema, e o que vem das versões com seis temas
CANETAS = dict(zip('texto rosa vermelho laranja amarelo verde azul roxo'.split(), '#1b1b1b #c4307f #d42a2a #c2500a #946c00 #1b7f3b #1c64d9 #7444d8'.split()))
FUNDOS = dict(zip(CANETAS, '#f0f0f0 #fde4ef #fde5e4 #ffe8d6 #fff2c2 #dcf5e3 #deebff #ece5ff'.split()))
ANTES = {'dracula': ('#f8f8f2 #ff79c6 #ff5555 #ffb86c #f1fa8c #50fa7b #8be9fd #bd93f9', '#454750 #694261 #69373f #695546 #646850 #34684b #466372 #554a71'), 'nord': ('#d8dee9 #b48ead #bf616a #d08770 #ebcb8b #a3be8c #88c0d0 #81a1c1', ''), 'onedark': ('#abb2bf #e58fb8 #e06c75 #d19a66 #e5c07b #98c379 #61afef #c678dd', ''),
    'github': ('#1f2328 #bf3989 #cf222e #bc4c00 #9a6700 #116329 #0969da #8250df', ''), 'latte': ('#4c4f69 #ea76cb #d20f39 #fe640b #b06d00 #338022 #1e66f5 #8839ef', ''), 'solarized': ('#586e75 #d33682 #dc322f #cb4b16 #b58900 #859900 #268bd2 #6c71c4', '')}
def forma(i, tipo, cor, fundo='transparent', **k):
    return {'id': f'f{i}', 'type': tipo, 'x': i * 40, 'y': 0, 'width': 30, 'height': 30, 'angle': 0, 'strokeColor': cor, 'backgroundColor': fundo, 'fillStyle': 'solid', 'strokeWidth': 2, 'strokeStyle': 'solid', 'roughness': 1, 'opacity': 100, 'groupIds': [], 'frameId': None, 'roundness': None, 'seed': i, 'version': 3, 'versionNonce': i + 9, 'isDeleted': False, 'boundElements': [], 'updated': 1, 'link': None, 'locked': False, **k}
def risco(i, cor, **k): return forma(i, 'freedraw', cor, points=[[0, 0], [15, 8], [30, 0]], pressures=[], simulatePressure=True, lastCommittedPoint=None, **k)
def arquivo(tema, els): return json.dumps({'type': 'excalidraw', 'version': 2, 'source': 'prumodraw', 'elements': els, 'appState': {}, 'files': {}, 'prumodraw': {'tema': tema, 'versao': '0.3.0'}})
def antigo(tema):
    cores, fundos = (x.split() for x in ANTES[tema]); fundos = fundos or ['transparent'] * 8
    return [forma(i, 'rectangle', c, f) for i, (c, f) in enumerate(zip(cores, fundos))] + [risco(8, cores[4]), risco(9, cores[4], opacity=45, strokeWidth=24 / 4.25), risco(10, '#123456')]
a = App(); p = a.p; ag = 1766000000000
d = {f'desenhos/{t}.excalidraw': arquivo(t, antigo(t)) for t in ANTES}
d['acervo.json'] = json.dumps({'desenhos': [{'id': t, 'nome': 'de-' + t, 'tipo': 'livre', 'pasta': None, 'criado': ag, 'mexido': ag} for t in ANTES], 'pastas': [], 'abertos': [], 'apagados': [], 'config': {'tema': 'dracula', 'letra': 21, 'pontos': True, 'dedoDesenha': True}})
p.evaluate("d => sessionStorage.setItem('__disco', d)", json.dumps(d)); p.reload(); p.wait_for_selector('h1'); p.wait_for_timeout(800)
ok('quem usava um tema antigo passa para o claro', 'Claro' in p.locator('.estado').inner_text() and p.evaluate("getComputedStyle(document.body).backgroundColor") == 'rgb(255, 255, 255)')
def lido(t): return json.loads(p.evaluate('t => __disco[`desenhos/${t}.excalidraw`]', t))
def pinta(els): return [(e['strokeColor'], e['backgroundColor']) for e in sorted(els, key=lambda e: int(e['id'][1:]) if e['id'][1:].isdigit() and e['id'][0] == 'f' else 99)][:11]
def abre(t): a.b('Abrir de-' + t); p.wait_for_timeout(1300); a.b('Caneta')
for t in ANTES:
    abre(t); a.risca([(400, 600), (500, 600)]); p.wait_for_timeout(1000); c = lido(t); g = pinta(c['elements']); a.b('Início'); p.wait_for_timeout(400)
    ok(f'desenho antigo ({t}) nas cores do claro', c['prumodraw']['tema'] == 'claro' and [x[0] for x in g[:8]] == list(CANETAS.values()) and (not ANTES[t][1] or [x[1] for x in g[:8]] == list(FUNDOS.values())) and g[8][0] == CANETAS['amarelo'] and g[10][0] == '#123456', g)
    ok(f'marca-texto antigo ({t}) fica vivo', g[9][0] == '#ffcf0a', g[9])
antes = lido('dracula')['elements']
abre('dracula'); a.b('Marca-texto'); radio(a, 'Azul'); a.risca([(400, 660), (560, 660)]); a.b('Caneta'); a.risca([(400, 690), (560, 690)]); p.wait_for_timeout(1000); c0 = lido('dracula')['elements']
ok('marca-texto e caneta não trocam de cor entre si', [e['strokeColor'] for e in c0[-2:]] == ['#4aa8ff', '#1b1b1b'], c0[-2:]); a.b('Início'); p.wait_for_timeout(400)
a.b('Usar o tema escuro'); p.wait_for_timeout(300); ok('um toque muda o tema', p.evaluate("getComputedStyle(document.body).backgroundColor") == 'rgb(18, 18, 18)')
abre('dracula'); a.risca([(400, 720), (560, 720)]); p.wait_for_timeout(1000); c1 = lido('dracula'); g = pinta(c1['elements']); ok('marca-texto amarelo no escuro', c1['prumodraw']['tema'] == 'escuro' and g[9][0] == '#ffe01a' and g[8][0] == '#f2ce4e', g)
a.b('Início'); p.wait_for_timeout(400); a.b('Usar o tema claro'); p.wait_for_timeout(300); abre('dracula'); a.risca([(400, 740), (560, 740)]); p.wait_for_timeout(1000); c2 = lido('dracula')['elements']; n = len(c0)
ok('ida e volta devolve as mesmas cores, sem contar como mudança', [(e['id'], e['strokeColor'], e['backgroundColor'], e['version'], e['versionNonce']) for e in c2[:n]] == [(e['id'], e['strokeColor'], e['backgroundColor'], e['version'], e['versionNonce']) for e in c0])
a.b('Início'); p.wait_for_timeout(400)
# o que um aparelho ainda na 0.3 devolve: nome do tema dele, cores do claro
p.evaluate("([t, x]) => { __disco[`desenhos/${t}.excalidraw`] = x }", ['nord', arquivo('dracula', [forma(0, 'rectangle', '#1b1b1b', '#fde4ef'), risco(1, '#ffcf0a', opacity=45, strokeWidth=5.6)])]); a.b('Usar o tema escuro'); abre('nord'); a.risca([(400, 720), (560, 720)]); p.wait_for_timeout(1000); g = pinta(lido('nord')['elements']); ok('cores de agora num arquivo salvo pela versão antiga', g[:2] == [('#ededed', '#45283a'), ('#ffe01a', 'transparent')], g[:2]); a.b('Início'); p.wait_for_timeout(400)
a.b('Fluxograma formas que se ligam'); p.wait_for_timeout(1300)
for _ in range(4): a.b('Processo'); p.wait_for_timeout(250); a.b('Ligar um processo à direita'); p.wait_for_timeout(300)
m = p.locator('.folhao > .mais').first.bounding_box(); q = p.locator('.painel').bounding_box(); ok('forma nova não nasce atrás do painel', m['x'] + m['width'] < q['x'], (m, q))
ok('sem erro na página (temas)', not [e for e in a.erros if 'unload' not in e and 'subsetting' not in e], a.erros); a.fim()

# celular, com toque e caneta
a = App(412, 860, toque=True); p = a.p; cdp = a.ctx.new_cdp_session(p)
def toque(pts):
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': pts[0][0], 'y': pts[0][1]}]})
    for x, y in pts[1:]: cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x, 'y': y}]}); p.wait_for_timeout(20)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); p.wait_for_timeout(100)
def caneta(pts):
    q = lambda t, x, y, b: cdp.send('Input.dispatchMouseEvent', {'type': t, 'x': x, 'y': y, 'button': 'left', 'buttons': b, 'pointerType': 'pen', 'force': .6, 'clickCount': 1})
    q('mousePressed', *pts[0], 1); [q('mouseMoved', *k, 1) for k in pts[1:]]; q('mouseReleased', *pts[-1], 0); p.wait_for_timeout(100)
a.b('Folha em branco desenho livre'); p.wait_for_timeout(1200); toque([(100, 200), (150, 250), (200, 200)]); ok('dedo desenha', len(a.cena()['elements']) == 1)
caneta([(100, 400), (150, 450), (200, 400), (250, 430)]); m = a.cena()['elements']; ok('caneta desenha com pressão', len(m) == 2 and not m[-1]['simulatePressure'], m[-1:])
p.wait_for_timeout(300); toque([(100, 300), (140, 320), (180, 340)]); ok('com a caneta, o dedo só move', len(a.cena()['elements']) == 2)
pos = p.locator('.pontos').evaluate("e => e.style.backgroundPosition"); toque([(100, 300), (140, 320), (180, 340)]); ok('a tela andou', p.locator('.pontos').evaluate("e => e.style.backgroundPosition") != pos)
a.b('Formas de fluxo'); p.wait_for_timeout(300); a.b('Processo'); p.wait_for_timeout(400); ok('forma no celular', 'rectangle' in tipos(a.cena()))
ok('voltar do Android', p.evaluate('window.__voltar()') is True and p.wait_for_selector('h1') is not None)
ok('sem erro na página (celular)', not [e for e in a.erros if 'unload' not in e], a.erros); a.fim()
print('\nTudo certo.' if not ruim else f'\n{ruim} com erro.'); raise SystemExit(bool(ruim))
