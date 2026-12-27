"""Desenha os exemplos com as ferramentas do próprio app e guarda os prints em docs/telas."""
import base64, math, sys
from base import *
S = RAIZ / 'docs/telas'; S.mkdir(parents=True, exist_ok=True)
SITE = """<body style="margin:0;width:1000px;height:640px;background:#fff;font-family:sans-serif;color:#17324d">
<div style="background:#17324d;color:#fff;height:70px;display:flex;align-items:center;padding:0 32px;font-weight:700;font-size:20px">Loja Exemplo<span style="margin-left:auto;font-weight:400;font-size:16px">Produtos &nbsp; Ofertas &nbsp; Conta</span></div>
<div style="background:#e8edf5;height:230px;padding:44px;box-sizing:border-box;position:relative"><div style="font-size:38px;font-weight:700">Ofertas de verão</div><div style="margin:8px 0 22px;color:#5b6b7d;font-size:17px">Tudo com frete grátis até domingo</div><span style="background:#8fa3b8;color:#fff;padding:12px 26px;border-radius:4px">Comprar</span><div style="position:absolute;right:60px;top:30px;width:310px;height:170px;background:#c4d4e2;border-radius:8px"></div></div>
<div style="display:flex;gap:24px;padding:36px 44px">%s</div></body>""" % ''.join(f'<div style="flex:1"><div style="height:150px;background:#e2e7eb;border-radius:8px"></div><div style="height:12px;width:80%;background:#8fa3b8;margin:18px 0 10px"></div><b style="font-size:19px">R$ {v}</b></div>'.replace('80%;', '80%;') for v in (89, 129, 49, 210))

def cor(a, n): a.p.get_by_role('radiogroup', name='Cor', exact=True).get_by_role('radio', name=n, exact=True).click()
def fundo(a, n): a.p.get_by_role('radiogroup', name='Fundo', exact=True).get_by_role('radio', name=n, exact=True).click()
def espessura(a, v): a.p.get_by_label('Espessura').fill(str(v))
def curva(p, n=26):
    """Pontos de uma curva suave que passa pelos pontos dados."""
    s = []; q = [p[0], *p, p[-1]]
    for i in range(1, len(q) - 2):
        for k in range(n // (len(p) - 1)):
            t = k / (n // (len(p) - 1)); s.append(tuple(.5 * (2*q[i][j] + (q[i+1][j]-q[i-1][j])*t + (2*q[i-1][j]-5*q[i][j]+4*q[i+1][j]-q[i+2][j])*t*t + (3*q[i][j]-q[i-1][j]-3*q[i+1][j]+q[i+2][j])*t**3) for j in (0, 1)))
    return s + [p[-1]]
def volta(x, y, rx, ry): return [(x + rx * math.cos(t / 24 * 6.6 - 2), y + ry * math.sin(t / 24 * 6.6 - 2)) for t in range(25)]
def texto(a, x, y, t, c='Cor do texto', letra='Letra solta', tam='G'):
    a.b('Texto'); cor(a, c); a.b(letra); a.p.get_by_role('radio', name={'P': 'Pequeno', 'M': 'Médio', 'G': 'Grande', 'GG': 'Enorme'}[tam]).click()
    a.p.mouse.click(x, y); a.p.wait_for_timeout(120); a.p.keyboard.type(t); a.p.keyboard.press('Escape'); a.p.wait_for_timeout(120); a.p.keyboard.press('Escape')
def nomear(a, n): a.b('Mais opções'); a.p.get_by_role('menuitem', name='Renomear').click(); a.p.get_by_label('Nome do desenho').fill(n); a.p.keyboard.press('Enter'); a.p.wait_for_timeout(200)
def voltar(a): a.b('Início'); a.p.wait_for_selector('h1'); a.p.wait_for_timeout(500)
def rotulo(a, t): a.b('Editar texto'); a.p.wait_for_timeout(150); a.p.keyboard.press('Control+a'); a.p.keyboard.type(t); a.p.keyboard.press('Escape'); a.p.wait_for_timeout(200)
def ver_tudo(a): a.b('Mais opções'); a.p.get_by_role('menuitem', name='Enquadrar tudo').click(); a.p.wait_for_timeout(600)

def ponto(a, e):
    """Onde um ponto do desenho está na tela, com tudo enquadrado no espaço que os controles deixam livre."""
    c = a.cena()['elements']; caixa = a.p.locator('.folhao').bounding_box(); z = float(a.p.get_by_role('button', name='Voltar a 100%').inner_text().strip('%')) / 100; f = a.p.locator('.ferramentas').bounding_box()
    esq, dir, cima, baixo = f['x'] + f['width'] + 8, caixa['width'] - 290, 64, caixa['height'] - 56
    x0, y0 = min(k['x'] for k in c), min(k['y'] for k in c); x1, y1 = max(k['x'] + k['width'] for k in c), max(k['y'] + k['height'] for k in c)
    return caixa['x'] + (esq + dir) / 2 + (e[0] - (x0 + x1) / 2) * z, caixa['y'] + (cima + baixo) / 2 + (e[1] - (y0 + y1) / 2) * z
def lado(a, b, f):
    """A mesma parte de cada print, para comparar os dois temas."""
    import io
    from PIL import Image
    a, b = (Image.open(io.BytesIO(x)).convert('RGB').crop((440, 0, 1180, 1200)) for x in (a, b)); c = Image.new('RGB', (1480, 1200)); c.paste(a, (0, 0)); c.paste(b, (740, 0)); c.save(f)
def folha(a, nome):
    a.b('Novo desenho'); a.p.get_by_role('menuitem', name='Folha em branco').click(); a.p.wait_for_selector('text=Trazer imagem'); a.p.wait_for_timeout(700); nomear(a, nome)

def fluxo(a):
    folha(a, 'resgate-voucher'); a.b('Formas de fluxo')
    for peca, t in [('Início/fim', 'Início'), ('Dados', 'Digitar o código'), ('Decisão', 'Voucher válido?')]:
        a.b(peca); a.p.wait_for_timeout(200); rotulo(a, t)
    a.b('Ligar um processo à direita'); a.p.wait_for_timeout(200); rotulo(a, 'Mostrar o motivo'); cor(a, 'Vermelho'); fundo(a, 'Vermelho')
    ver_tudo(a); d = next(e for e in a.cena()['elements'] if e['type'] == 'diamond')
    a.p.mouse.click(*ponto(a, (d['x'] + 24, d['y'] + d['height'] / 2))); a.p.wait_for_timeout(300)
    a.b('Ligar um processo embaixo'); a.p.wait_for_timeout(200); rotulo(a, 'Travar o saldo')
    ver_tudo(a); s = next(e for e in a.cena()['elements'] if e['type'] == 'rectangle' and e['x'] < d['x'] + d['width'] and e['y'] > d['y'] and not (e.get('customData') or {}).get('base'))
    a.b('Banco'); a.p.wait_for_timeout(200); rotulo(a, 'vouchers'); ver_tudo(a)
    a.p.mouse.click(*ponto(a, (s['x'] + 12, s['y'] + 40))); a.p.wait_for_timeout(300)

def rabisco(a):
    folha(a, 'reservas-salao')
    a.b('Marca-texto'); cor(a, 'Amarelo'); a.risca(curva([(120, 118), (260, 113), (440, 119)]))
    texto(a, 125, 92, 'App de reservas do salão', tam='GG')
    a.b('Retângulo'); cor(a, 'Cor do texto'); a.risca([(150, 180), (390, 640)])
    a.b('Retângulo'); a.risca([(620, 180), (870, 640)])
    a.b('Retângulo'); a.risca([(170, 205), (370, 245)]); a.b('Escolher'); a.p.keyboard.press('Escape')
    texto(a, 185, 211, 'buscar horário', tam='M')
    a.b('Caneta'); espessura(a, 3)
    for y, c in ((300, 'Rosa'), (380, 'Roxo'), (460, 'Verde')):
        cor(a, c); a.risca(volta(200, y, 24, 24), 1); cor(a, 'Cor do texto')
        a.risca(curva([(242, y - 10), (290, y - 13), (355, y - 9)])); a.risca(curva([(242, y + 12), (280, y + 9), (315, y + 13)]))
    a.b('Retângulo'); cor(a, 'Rosa'); fundo(a, 'Rosa'); a.risca([(200, 560), (340, 606)]); rotulo_novo(a, 'Agendar')
    texto(a, 690, 200, 'dezembro', tam='M')
    a.b('Caneta'); espessura(a, 10); cor(a, 'Azul')
    for i in range(5):
        for k in range(4): a.risca([(655 + i * 44, 275 + k * 44), (657 + i * 44, 276 + k * 44), (658 + i * 44, 275 + k * 44)], 1)
    cor(a, 'Verde'); espessura(a, 3); a.risca(volta(787, 363, 20, 19), 1)
    a.b('Retângulo'); cor(a, 'Verde'); fundo(a, 'Verde'); a.risca([(665, 480), (825, 524)]); rotulo_novo(a, '14:30 livre')
    a.b('Caneta'); cor(a, 'Rosa'); a.risca(curva([(405, 330), (470, 285), (540, 290), (604, 330)])); a.risca([(584, 300), (604, 330)]); a.risca([(570, 332), (604, 330)])
    texto(a, 440, 235, 'um toque só!', 'Rosa')
    texto(a, 900, 200, 'falta:', 'Roxo', tam='G'); texto(a, 900, 250, '- avisos', tam='M', letra='Letra de forma'); texto(a, 900, 305, '- cancelar', tam='M', letra='Letra de forma')
    a.b('Caneta')

def rotulo_novo(a, t): a.p.wait_for_timeout(150); a.p.keyboard.press('Enter'); a.p.wait_for_timeout(150); a.p.keyboard.type(t); a.p.keyboard.press('Escape'); a.p.wait_for_timeout(150); a.p.keyboard.press('Escape')

def imagem(a):
    k = a.ctx.new_page(); k.set_viewport_size({'width': 1000, 'height': 640}); k.set_content(SITE); f = k.screenshot(); k.close()
    a.p.evaluate("s => { window.__receber({ tipo: 'imagem', nome: 'revisao-site', dados: s }) }", 'data:image/png;base64,' + base64.b64encode(f).decode()); a.p.wait_for_selector('text=Travar a imagem'); a.p.wait_for_timeout(900)
    e = a.cena()['elements'][0]; g = lambda x, y: ponto(a, (e['x'] + x * e['width'] / 1000, e['y'] + y * e['height'] / 640))
    x0, y0 = g(0, 0); x1, y1 = g(1000, 640); g = lambda x, y: (x0 + (x1 - x0) * x / 1000, y0 + (y1 - y0) * y / 640)
    a.b('Caneta'); cor(a, 'Vermelho'); espessura(a, 5)
    a.risca([g(110 + 95 * math.cos(t / 24 * 6.6 - 2), 214 + 46 * math.sin(t / 24 * 6.6 - 2)) for t in range(25)], 1)
    a.risca(curva([g(60, 420), g(10, 350), g(35, 270), g(66, 246)])); a.risca([g(38, 252), g(66, 246), g(64, 276)])
    texto(a, *g(40, 425), 'botão maior', 'Vermelho', tam='GG')
    a.b('Caneta'); cor(a, 'Roxo'); a.risca([g(640, 105), g(935, 265)]); a.risca([g(935, 105), g(640, 265)])
    texto(a, *g(655, 290), 'foto do produto', 'Roxo', tam='GG')
    a.b('Marca-texto'); cor(a, 'Verde'); a.risca(curva([g(40, 542), g(500, 538), g(950, 543)]))
    texto(a, *g(360, 568), 'preço em destaque', 'Verde', tam='GG')
    a.b('Caneta'); cor(a, 'Vermelho')

def do_computador():
    """A janela de verdade, no Electron, com os mesmos desenhos. Os botões da janela são do sistema, por isso o print é da tela."""
    import os, shutil, subprocess, tempfile, time
    casa = pathlib.Path(tempfile.mkdtemp()); disco = casa / 'dados/desenhos'
    for n, t in DISCO.items():
        if not n.startswith('__'): f = disco / n; f.parent.mkdir(parents=True, exist_ok=True); f.write_text(t)
    (casa / 'dados/janela.json').write_text(json.dumps({'x': 0, 'y': 0, 'width': 1280, 'height': 800}))
    subprocess.run(['xvfb-run', '-a', '-s', '-screen 0 1280x800x24', 'python3', __file__, '--janela', str(casa)], check=True); shutil.rmtree(casa)
def janela(casa):
    import os, signal, subprocess, time
    from PIL import Image
    pr = subprocess.Popen([RAIZ / 'desktop/node_modules/electron/dist/electron', '--no-sandbox', '--remote-debugging-port=9377', RAIZ / 'testes/electron.js'], env={**os.environ, 'PASTA': casa}, cwd=casa, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    pw = sync_playwright().start()
    for _ in range(80):
        time.sleep(.25)
        try: p = pw.chromium.connect_over_cdp('http://127.0.0.1:9377').contexts[0].pages[0]; break
        except Exception: pass
    p.wait_for_selector('h1'); p.wait_for_timeout(1500); p.get_by_role('button', name='Abrir reservas-salao', exact=True).click(); p.wait_for_timeout(2500)
    subprocess.run(['import', '-window', 'root', str(S / '11-computador.png')], check=True); pr.send_signal(signal.SIGUSR2); pr.wait(10); pw.stop()

if __name__ == '__main__' and '--janela' in sys.argv: janela(sys.argv[-1]); raise SystemExit
if __name__ == '__main__':
    a = App(escala=1.5); p = a.p
    sai = lambda n: (p.wait_for_timeout(4200), a.foto(S / n))
    fluxo(a); sai('02-fluxograma.png'); voltar(a)
    rabisco(a); sai('03-desenho-livre.png'); voltar(a)
    imagem(a); sai('04-riscar-imagem.png')
    a.b('Exportar e compartilhar'); p.wait_for_timeout(900); a.foto(S / '05-exportar.png'); a.b('Fechar'); voltar(a)
    a.b('Entrar com o Google'); p.wait_for_timeout(300); p.get_by_label('Nome da pasta no seu Drive').fill('Desenhos'); p.keyboard.press('Enter'); p.wait_for_timeout(5000)
    a.b('Nova pasta'); p.get_by_label('Nome da pasta', exact=True).fill('Vouchify'); p.keyboard.press('Enter'); p.wait_for_timeout(200)
    a.b('Opções de resgate-voucher'); p.get_by_role('menuitem', name='Mover para pasta').click(); p.wait_for_timeout(200); p.get_by_role('menuitem', name='Vouchify').click(); a.b('Expandir')
    a.b('Opções de resgate-voucher'); p.get_by_role('menuitem', name='Favoritar').click(); p.wait_for_timeout(1500); a.foto(S / '01-inicio.png')
    a.b('Configurações'); p.wait_for_timeout(400); claro = p.screenshot(); a.b('Escuro'); p.wait_for_timeout(400); lado(claro, p.screenshot(), S / '06-temas.png')
    a.b('Início'); p.wait_for_timeout(1500); a.b('Abrir resgate-voucher'); p.wait_for_timeout(1500); a.foto(S / '07-escuro.png'); voltar(a)
    a.b('Usar o tema claro'); p.wait_for_timeout(1500); DISCO = p.evaluate('__disco')
    p.set_viewport_size({'width': 412, 'height': 860}); p.wait_for_timeout(800); a.foto(S / '08-celular-inicio.png')
    a.b('Abrir reservas-salao'); p.wait_for_timeout(1500); a.foto(S / '09-celular-desenho.png'); voltar(a)
    a.b('Abrir resgate-voucher'); p.wait_for_timeout(1500); a.b('Formas de fluxo'); p.wait_for_timeout(600); a.foto(S / '10-celular-fluxo.png')
    print([e for e in a.erros if 'unload' not in e]); a.fim(); do_computador()
