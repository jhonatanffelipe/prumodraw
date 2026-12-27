"""Dois aparelhos, uma conta: verifica a sincronização contra um Google Drive de mentira. Uso: python3 testes/nuvem.py"""
from base import *
ruim = 0
def ok(n, v, d=''):
    global ruim; ruim += not v; print(('ok   ' if v else 'ERRO ') + n, '' if v else d)
D = Drive(); A = App(drive=D); B = App(drive=D, pw=A.pw)
acervo = lambda a: json.loads(a.p.evaluate("__disco['acervo.json'] ?? '{\"desenhos\":[],\"pastas\":[]}'"))
def des(a, nome): return next((d for d in acervo(a)['desenhos'] if d['nome'] == nome and not d.get('lixo')), None)
def els(a, nome): return json.loads(a.p.evaluate('id => __disco[`desenhos/${id}.excalidraw`]', des(a, nome)['id']))['elements']
def sinc(*q):
    for a in q: a.p.wait_for_timeout(900); a.p.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); a.p.wait_for_timeout(700)
nuvem = lambda: {f['name']: f for f in D.f.values() if not f['trashed']}

A.b('Folha em branco desenho livre'); A.p.wait_for_timeout(1200); A.risca([(300, 300), (500, 300)]); A.p.wait_for_timeout(900); A.b('Início'); A.p.wait_for_timeout(500)
A.b('Entrar com o Google'); A.p.wait_for_timeout(300); A.p.get_by_label('Nome da pasta no seu Drive').fill('Desenhos'); A.p.keyboard.press('Enter'); A.p.wait_for_timeout(900)
n = nuvem(); ok('cria a pasta com o nome escolhido e manda os desenhos', 'Desenhos' in n and n.get('desenho.excalidraw', {}).get('parents') == [n['Desenhos']['id']], n.keys())
B.b('Entrar com o Google'); B.p.wait_for_timeout(900); ok('outro aparelho acha a pasta sozinho e baixa', des(B, 'desenho') and len(els(B, 'desenho')) == 1)
ok('mostra a pasta', 'pasta Desenhos' in B.p.locator('.penuvem').inner_text())
q = len(D.log); sinc(A, B); ok('sem mudança, só confere a lista', all(x.startswith('GET /drive/v3/files?') for x in D.log[q:]), D.log[q:])

A.b('Abrir desenho'); B.b('Abrir desenho'); A.p.wait_for_timeout(1300); B.p.wait_for_timeout(300)
def risca(a, y): a.risca([(300, y), (500, y)]); a.p.wait_for_timeout(200)
risca(A, 400); sinc(A, B); ok('aberto nos dois: o risco aparece no outro', len(els(B, 'desenho')) == 2)
risca(A, 500); risca(B, 600); sinc(A, B, A); ok('riscos ao mesmo tempo ficam os dois', len(els(A, 'desenho')) == 4 == len(els(B, 'desenho')), (len(els(A, 'desenho')), len(els(B, 'desenho'))))
risca(B, 650); ok('a tela do outro continua valendo depois de juntar', (B.p.wait_for_timeout(900), len(els(B, 'desenho')))[1] == 5); sinc(B, A)
A.b('Borracha'); A.risca([(400, 330 + 50), (400, 420)]); sinc(A, B); m = len(els(A, 'desenho')); ok('apagar um risco apaga no outro', m == 4 == len(els(B, 'desenho')), (m, len(els(B, 'desenho'))))
D.rede = False; A.b('Caneta'); risca(A, 700); sinc(A); ok('sem internet continua salvando', len(els(A, 'desenho')) == 5 and 'Google Drive' in A.p.locator('.estado').inner_text()); D.rede = True; sinc(A, B); ok('e manda quando volta', len(els(B, 'desenho')) == 5)

A.b('Início'); B.b('Início'); A.p.wait_for_timeout(500); B.p.wait_for_timeout(500)
q = [x for x in D.log if x.startswith('PUT')]; B.b('Configurações'); B.b('Escuro'); B.b('Início'); B.p.wait_for_timeout(500); B.b('Abrir desenho'); B.p.wait_for_timeout(1200); B.b('Início'); sinc(B, A); ok('trocar o tema não mexe no Drive', len([x for x in D.log if x.startswith('PUT')]) == len(q))
B.b('Abrir desenho'); B.p.wait_for_timeout(1200); risca(B, 250); B.p.wait_for_timeout(900); B.b('Início'); sinc(B, A); ok('temas diferentes: junta sem duplicar', len(els(A, 'desenho')) == 6, len(els(A, 'desenho')))
A.b('Abrir desenho'); A.p.wait_for_timeout(1200); A.b('Caneta'); risca(A, 200); A.p.wait_for_timeout(900); cor = els(A, 'desenho')[-1]['strokeColor']; ok('e cada um nas suas cores', cor == '#1b1b1b', cor); A.b('Início'); sinc(A, B)

# marca-texto e um desenho da versão com seis temas; A está no claro e B no escuro
A.b('Abrir desenho'); A.p.wait_for_timeout(1200); A.b('Marca-texto'); risca(A, 220); A.p.wait_for_timeout(900); A.b('Início'); sinc(A, B); B.b('Abrir desenho'); B.p.wait_for_timeout(1200); B.b('Caneta'); risca(B, 230); B.p.wait_for_timeout(900); B.b('Início'); sinc(B, A)
ok('marca-texto: cada um no seu amarelo', els(A, 'desenho')[-2]['strokeColor'] == '#ffcf0a' and els(B, 'desenho')[-2]['strokeColor'] == '#ffe01a' and els(A, 'desenho')[-1]['strokeColor'] == '#1b1b1b', (els(A, 'desenho')[-2:], els(B, 'desenho')[-2:]))
risco = lambda i, cor, **k: {'id': f'v{i}', 'type': 'freedraw', 'x': 0, 'y': i * 40, 'width': 200, 'height': 5, 'angle': 0, 'strokeColor': cor, 'backgroundColor': 'transparent', 'fillStyle': 'solid', 'strokeWidth': 2, 'strokeStyle': 'solid', 'roughness': 1, 'opacity': 100, 'groupIds': [], 'frameId': None, 'roundness': None, 'seed': i, 'version': 3, 'versionNonce': i + 9, 'isDeleted': False, 'boundElements': [], 'updated': 1, 'link': None, 'locked': False, 'points': [[0, 0], [100, 5], [200, 0]], 'pressures': [], 'simulatePressure': True, 'lastCommittedPoint': None, **k}
raiz = nuvem()['Desenhos']['id']; D.novo('velho.excalidraw', 'application/json', [raiz], texto=json.dumps({'type': 'excalidraw', 'version': 2, 'source': 'prumodraw', 'elements': [risco(0, '#f1fa8c'), risco(1, '#f1fa8c', opacity=45, strokeWidth=5.6)], 'appState': {}, 'files': {}, 'prumodraw': {'tema': 'dracula', 'versao': '0.3.0'}})); sinc(A, B)
q = len([x for x in D.log if x.startswith('PUT')]); sinc(A, B); ok('desenho antigo chega e não fica indo e voltando', des(A, 'velho') and des(B, 'velho') and len([x for x in D.log if x.startswith('PUT')]) == q)
A.b('Abrir velho'); A.p.wait_for_timeout(1300); A.b('Caneta'); risca(A, 600); A.p.wait_for_timeout(900); A.b('Início'); sinc(A, B)
cores = lambda a: [e['strokeColor'] for e in els(a, 'velho')]; tema = lambda a: json.loads(a.p.evaluate('id => __disco[`desenhos/${id}.excalidraw`]', des(a, 'velho')['id']))['prumodraw']['tema']
ok('desenho antigo mexido em um: junta no tema de cada um', (tema(A), cores(A)) == ('claro', ['#946c00', '#ffcf0a', '#1b1b1b']) and (tema(B), cores(B)) == ('escuro', ['#f2ce4e', '#ffe01a', '#ededed']), (tema(A), cores(A), tema(B), cores(B)))
A.b('Opções de velho'); A.p.get_by_role('menuitem', name='Mover para a lixeira').click(); sinc(A, B)

A.b('Nova pasta'); A.p.get_by_label('Nome da pasta').fill('Loja'); A.p.keyboard.press('Enter'); A.p.wait_for_timeout(200)
A.b('Opções de desenho'); A.p.get_by_role('menuitem', name='Mover para pasta').click(); A.p.wait_for_timeout(200); A.p.get_by_role('menuitem', name='Loja').click()
A.b('Opções de desenho'); A.p.get_by_role('menuitem', name='Renomear').click(); A.p.get_by_label('Nome do desenho').fill('vitrine'); A.p.keyboard.press('Enter'); sinc(A, B)
ok('nome e pasta chegam', des(B, 'vitrine') and des(B, 'vitrine')['pasta'] == 'Loja' and acervo(B)['pastas'] == ['Loja'], acervo(B))
B.b('Opções de Loja'); B.p.get_by_role('menuitem', name='Renomear').click(); B.p.get_by_label('Nome da pasta').fill('Lojas'); B.p.keyboard.press('Enter'); sinc(B, A); ok('renomear a pasta', acervo(A)['pastas'] == ['Lojas'] and des(A, 'vitrine')['pasta'] == 'Lojas' and 'Loja' not in nuvem(), acervo(A))
nuvem()['vitrine.excalidraw']['name'] = 'fachada.excalidraw'; sinc(A, B); ok('renomeado no próprio Drive', des(A, 'fachada') and des(B, 'fachada'))
B.b('Opções de Lojas'); B.p.get_by_role('menuitem', name='Apagar pasta').click(); B.b('Apagar pasta'); sinc(B, A); ok('apagar a pasta não apaga o desenho', acervo(A)['pastas'] == [] and des(A, 'fachada') and des(A, 'fachada')['pasta'] is None and 'Lojas' not in nuvem(), (acervo(A), list(nuvem())))
A.b('Opções de fachada'); A.p.get_by_role('menuitem', name='Mover para a lixeira').click(); sinc(A, B); ok('lixeira vale para os dois', not des(B, 'fachada') and any(d.get('lixo') for d in acervo(B)['desenhos']) and 'fachada.excalidraw' not in nuvem())
B.b('Lixeira'); B.b('Opções de fachada'); B.p.get_by_role('menuitem', name='Restaurar').click(); sinc(B, A); ok('restaurar devolve aos dois', des(A, 'fachada') and 'fachada.excalidraw' in nuvem(), acervo(A)['desenhos'])
A.b('Fluxograma formas que se ligam'); A.p.wait_for_timeout(1200); A.b('Início'); sinc(A, B); ok('desenho novo aparece no outro', des(B, 'fluxograma') and len(els(B, 'fluxograma')) == 16)
D.f = {}; sinc(A); ok('pasta apagada no Drive: recria com os desenhos daqui', {'Desenhos', 'fluxograma.excalidraw', 'fachada.excalidraw'} <= set(nuvem()), list(nuvem())); sinc(B); ok('sem apagar nem duplicar no outro', len([d for d in acervo(B)['desenhos'] if not d.get('lixo')]) >= 2, acervo(B)['desenhos'])
B.b('Configurações'); B.b('Sair'); B.p.locator('.caixa .cheio').click(); B.p.wait_for_timeout(300); q = len(D.log); sinc(B); ok('sair para de sincronizar e mantém os desenhos', len(D.log) == q and des(B, 'fluxograma') and 'Neste aparelho' in B.p.locator('.estado').inner_text())
ok('sem erro nas páginas', not [e for a in (A, B) for e in a.erros if 'unload' not in e and 'subsetting' not in e], (A.erros, B.erros)); A.nav.close(); B.nav.close(); A.pw.stop()
print('\nTudo certo.' if not ruim else f'\n{ruim} com erro.'); raise SystemExit(bool(ruim))
