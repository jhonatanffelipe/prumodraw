import { useEffect, useRef, useState } from 'react';
import { abrir, criar, fechar, mudarConfig, useAcervo, ver, type Tipo } from './acervo';
import { deTexto, elementoImagem, modeloFluxo, paraTexto, vazio } from './cena';
import { Editor } from './Editor';
import { Inicio, type Secao } from './Inicio';
import { noComputador, plataforma } from './plataforma';
import { temaDoApp, vestir } from './temas';
import { avisar, comoUrl, fecharJanela, Janelas, pegarArquivo, tentar } from './ui';

export interface Acoes {
  ir(id: string | null, secao?: Secao): void;
  fecharAba(id: string): void;
  novo(tipo: Tipo, pasta: string | null): Promise<void>;
  abrirArquivo(pasta: string | null): Promise<void>;
  /** O editor aberto põe aqui o que precisa fazer (salvar e fotografar) antes de dar lugar a outra tela. */
  antes: { current: () => Promise<void> };
}

export function App() {
  const a = useAcervo(), tema = temaDoApp(a.config.tema);
  const [atual, setAtual] = useState<string | null>(null), [secao, setSecao] = useState<Secao>('inicio');
  const antes = useRef(async () => {});
  vestir(tema);
  useEffect(() => plataforma.barras(tema.fundo, tema.claro), [tema]);

  const ir = (id: string | null, s?: Secao) => { if (id) abrir(id); setAtual(id); if (s) setSecao(s); };

  const comImagem = async (src: string, nome: string, pasta: string | null) => {
    const t = temaDoApp(ver().config.tema), { el, arquivo } = await elementoImagem(src, 0, 0, 1200, 900, true);
    ir(await criar(nome, 'imagem', pasta, paraTexto([el], { [arquivo.id]: arquivo }, t)));
    avisar('Imagem travada. É só riscar por cima.');
  };
  const comArquivo = async (texto: string, nome: string, pasta: string | null) => {
    const t = temaDoApp(ver().config.tema), d = deTexto(texto, t);
    ir(await criar(nome.replace(/\.(excalidraw|json)$/i, ''), 'livre', pasta, paraTexto(d.elements, d.files, t)));
  };

  const entregue = async (f: File, pasta: string | null) => {
    if (f.type.startsWith('image/')) await comImagem(await comoUrl(f), f.name.replace(/\.\w+$/, ''), pasta);
    else await comArquivo(await f.text(), f.name, pasta);
  };

  const acoes: Acoes = {
    ir, antes,
    fecharAba: id => {
      const n = ver().abertos, i = n.indexOf(id);
      fechar(id);
      if (atual === id) setAtual(n[i + 1] ?? n[i - 1] ?? null);
    },
    novo: async (tipo, pasta) => { await tentar(async () => {
      if (tipo === 'imagem') { const f = await pegarArquivo('image/*'); if (f) await comImagem(await comoUrl(f), f.name.replace(/\.\w+$/, ''), pasta); return; }
      const c = ver().config, t = temaDoApp(c.tema);
      ir(await criar(tipo === 'fluxo' ? 'fluxograma' : 'desenho', tipo, pasta, vazio(t, tipo === 'fluxo' ? modeloFluxo(t, c.letra) : [])));
    }); },
    abrirArquivo: async pasta => { await tentar(async () => {
      const f = await pegarArquivo('*/*');
      if (f) await entregue(f, pasta);
    }); },
  };

  useEffect(() => {
    plataforma.aoReceber(r => { tentar(async () => { await antes.current(); await (r.tipo === 'imagem' ? comImagem(r.dados, r.nome, null) : comArquivo(r.dados, r.nome, null)); }); });
    plataforma.aoSalvar?.(() => antes.current());
  }, []);
  useEffect(() => { plataforma.aoVoltar(() => {
    if (fecharJanela()) return true;
    if ((window as any).__painel?.()) return true;
    if (atual) { setAtual(null); return true; }
    if (secao !== 'inicio') { setSecao('inicio'); return true; }
    return false;
  }); }, [atual, secao]);

  // ── teclado e menu do computador ──
  const comando = async (c: string) => {
    if (document.querySelector('.veu')) return;
    await antes.current();
    const n = ver().abertos, passo = (k: number) => n.length && ir(n[((atual ? n.indexOf(atual) : k > 0 ? -1 : 0) + k + n.length) % n.length]);
    if (c === 'novo') await acoes.novo('livre', null);
    if (c === 'abrir') await acoes.abrirArquivo(null);
    if (c === 'fechar' && atual) acoes.fecharAba(atual);
    if (c === 'proxima') passo(1);
    if (c === 'anterior') passo(-1);
  };
  const doTeclado = useRef(comando);
  doTeclado.current = comando;
  useEffect(() => {
    if (!noComputador) return;
    plataforma.aoComando?.(c => doTeclado.current(c));
    const tecla = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const k = e.key.toLowerCase(), c = k === 'tab' ? (e.shiftKey ? 'anterior' : 'proxima') : e.shiftKey ? '' : ({ n: 'novo', o: 'abrir', w: 'fechar', s: 'salvar' } as Record<string, string>)[k];
      if (!c) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.repeat) return;
      if (c === 'salvar') antes.current().then(() => avisar('Tudo é salvo sozinho.')); else doTeclado.current(c);
    };
    // Arquivo solto na tela inicial abre como desenho; no editor, quem recebe é a folha.
    const sobre = (e: DragEvent) => { if (!document.querySelector('.editor')) e.preventDefault(); };
    const solto = (e: DragEvent) => { if (document.querySelector('.editor')) return; e.preventDefault(); const f = e.dataTransfer?.files[0]; if (f) tentar(() => entregue(f, null)); };
    addEventListener('keydown', tecla, true); addEventListener('dragover', sobre); addEventListener('drop', solto);
    return () => { removeEventListener('keydown', tecla, true); removeEventListener('dragover', sobre); removeEventListener('drop', solto); };
  }, []);

  const desenho = a.desenhos.find(d => d.id === atual && !d.lixo);
  return <>
    {noComputador && <div className={'titulo' + (plataforma.mac ? ' mac' : '')}>{desenho ? `${desenho.nome} · Prumodraw` : 'Prumodraw'}</div>}
    {desenho ? <Editor key={desenho.id} desenho={desenho} tema={tema} acoes={acoes} /> : <Inicio secao={secao} setSecao={setSecao} tema={tema} acoes={acoes} trocaTema={t => mudarConfig({ tema: t })} />}
    <Janelas />
  </>;
}
