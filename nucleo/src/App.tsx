import { useEffect, useState } from 'react';
import { abrir, criar, fechar, mudarConfig, useAcervo, ver, type Tipo } from './acervo';
import { deTexto, elementoImagem, modeloFluxo, paraTexto, vazio } from './cena';
import { Editor } from './Editor';
import { Inicio, type Secao } from './Inicio';
import { plataforma } from './plataforma';
import { temaDe, vestir } from './temas';
import { avisar, comoUrl, fecharJanela, Janelas, pegarArquivo, tentar } from './ui';

export interface Acoes {
  ir(id: string | null, secao?: Secao): void;
  fecharAba(id: string): void;
  novo(tipo: Tipo, pasta: string | null): Promise<void>;
  abrirArquivo(pasta: string | null): Promise<void>;
}

export function App() {
  const a = useAcervo(), tema = temaDe(a.config.tema);
  const [atual, setAtual] = useState<string | null>(null), [secao, setSecao] = useState<Secao>('inicio');
  vestir(tema);
  useEffect(() => plataforma.barras(tema.barra, tema.claro), [tema]);

  const ir = (id: string | null, s?: Secao) => { if (id) abrir(id); setAtual(id); if (s) setSecao(s); };

  const comImagem = async (src: string, nome: string, pasta: string | null) => {
    const t = temaDe(ver().config.tema), { el, arquivo } = await elementoImagem(src, 0, 0, 1200, 900, true);
    ir(await criar(nome, 'imagem', pasta, paraTexto([el], { [arquivo.id]: arquivo }, t)));
    avisar('Imagem travada. É só riscar por cima.');
  };
  const comArquivo = async (texto: string, nome: string, pasta: string | null) => {
    const t = temaDe(ver().config.tema), d = deTexto(texto, t);
    ir(await criar(nome.replace(/\.(excalidraw|json)$/i, ''), 'livre', pasta, paraTexto(d.elements, d.files, t)));
  };

  const acoes: Acoes = {
    ir,
    fecharAba: id => {
      const n = ver().abertos, i = n.indexOf(id);
      fechar(id);
      if (atual === id) setAtual(n[i + 1] ?? n[i - 1] ?? null);
    },
    novo: async (tipo, pasta) => { await tentar(async () => {
      if (tipo === 'imagem') { const f = await pegarArquivo('image/*'); if (f) await comImagem(await comoUrl(f), f.name.replace(/\.\w+$/, ''), pasta); return; }
      const c = ver().config, t = temaDe(c.tema);
      ir(await criar(tipo === 'fluxo' ? 'fluxograma' : 'desenho', tipo, pasta, vazio(t, tipo === 'fluxo' ? modeloFluxo(t, c.letra) : [])));
    }); },
    abrirArquivo: async pasta => { await tentar(async () => {
      const f = await pegarArquivo('*/*');
      if (!f) return;
      if (f.type.startsWith('image/')) await comImagem(await comoUrl(f), f.name.replace(/\.\w+$/, ''), pasta);
      else await comArquivo(await f.text(), f.name, pasta);
    }); },
  };

  useEffect(() => {
    plataforma.aoReceber(r => { tentar(() => r.tipo === 'imagem' ? comImagem(r.dados, r.nome, null) : comArquivo(r.dados, r.nome, null)); });
  }, []);
  useEffect(() => { plataforma.aoVoltar(() => {
    if (fecharJanela()) return true;
    if ((window as any).__painel?.()) return true;
    if (atual) { setAtual(null); return true; }
    if (secao !== 'inicio') { setSecao('inicio'); return true; }
    return false;
  }); }, [atual, secao]);

  const desenho = a.desenhos.find(d => d.id === atual && !d.lixo);
  return <>
    {desenho ? <Editor key={desenho.id} desenho={desenho} tema={tema} acoes={acoes} /> : <Inicio secao={secao} setSecao={setSecao} tema={tema} acoes={acoes} trocaTema={t => mudarConfig({ tema: t })} />}
    <Janelas />
  </>;
}
