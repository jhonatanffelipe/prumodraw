import { useEffect, useState } from 'react';
import { zipSync, unzipSync, strFromU8, strToU8 } from 'fflate';
import { ChevronDown, ChevronRight, Copy, Ellipsis, FileUp, FolderInput, FolderPlus, House, ImagePlus, Moon, Pencil, Plus, RotateCcw, Search, Settings, Star, Sun, Trash2, Workflow, Image as Img } from 'lucide-react';
import { criar, excluir, gravarMini, lerDesenho, lerMini, mudar, mudarConfig, mudarDesenho, nomeLivre, paraLixeira, quando, useAcervo, type Desenho, type Tipo } from './acervo';
import type { Acoes } from './App';
import { deTexto, miniatura, paraTexto } from './cena';
import { Marca } from './Icone';
import { LETRAS } from './letras';
import { CartaoNuvem, Lacre, PeNuvem, Situacao, useLugar } from './Nuvem';
import { plataforma } from './plataforma';
import { SLOTS, TEMAS, type Tema } from './temas';
import { avisar, Botao, Chave, confirmar, menu, pegarArquivo, perguntar, tentar, useLargura } from './ui';

export type Secao = 'inicio' | 'favoritos' | 'lixeira' | 'config';
const CORES_PASTA = ['roxo', 'amarelo', 'verde', 'azul', 'rosa', 'laranja', 'vermelho'] as const;

export const IconeTipo = ({ tipo, t = 16 }: { tipo: Tipo; t?: number }) => tipo === 'fluxo' ? <Workflow size={t} /> : tipo === 'imagem' ? <Img size={t} /> : <Pencil size={t} />;

export function Inicio({ secao, setSecao, tema, acoes, trocaTema }: { secao: Secao; setSecao: (s: Secao) => void; tema: Tema; acoes: Acoes; trocaTema: (t: string) => void }) {
  const a = useAcervo(), celular = useLargura() < 720, lugar = useLugar();
  const [busca, setBusca] = useState(''), [pasta, setPasta] = useState<string | null>(null), [abertas, setAbertas] = useState<Record<string, boolean>>({});
  const vivos = a.desenhos.filter(d => !d.lixo).sort((x, y) => y.mexido - x.mexido), lixo = a.desenhos.filter(d => d.lixo);
  const q = busca.trim().toLowerCase();
  const lista = (secao === 'lixeira' ? lixo : vivos.filter(d => (secao !== 'favoritos' || d.favorito) && (!pasta || secao !== 'inicio' || d.pasta === pasta))).filter(d => d.nome.toLowerCase().includes(q));

  const novaPasta = async () => {
    const n = await perguntar('Nome da pasta', '', 'Criar pasta');
    if (n && a.pastas.includes(n)) return avisar('Já existe uma pasta com esse nome.');
    if (n) mudar(x => ({ pastas: [...x.pastas, n] }));
    return n;
  };
  const menuPasta = (e: React.MouseEvent, p: string) => { e.stopPropagation(); menu(e, [
    { nome: 'Renomear', icone: <Pencil size={16} />, faz: async () => { const n = await perguntar('Nome da pasta', p); if (n && n !== p && !a.pastas.includes(n)) { mudar(x => ({ pastas: x.pastas.map(y => y === p ? n : y), desenhos: x.desenhos.map(d => d.pasta === p ? { ...d, pasta: n } : d) })); if (pasta === p) setPasta(n); } } },
    { nome: 'Apagar pasta', icone: <Trash2 size={16} />, perigo: true, faz: async () => { if (await confirmar('Apagar a pasta?', 'Os desenhos dela continuam no app, fora de pasta.', 'Apagar pasta')) { mudar(x => ({ pastas: x.pastas.filter(y => y !== p), desenhos: x.desenhos.map(d => d.pasta === p ? { ...d, pasta: null } : d) })); setPasta(null); } } },
  ]); };
  const menuDesenho = (e: React.MouseEvent, d: Desenho) => { e.stopPropagation(); menu(e, d.lixo ? [
    { nome: 'Restaurar', icone: <RotateCcw size={16} />, faz: () => mudarDesenho(d.id, { lixo: undefined, nome: nomeLivre(d.nome, d.id) }) },
    { nome: 'Apagar de vez', icone: <Trash2 size={16} />, perigo: true, faz: async () => { if (await confirmar('Apagar de vez?', `“${d.nome}” não poderá ser recuperado.`, 'Apagar de vez')) excluir(d.id); } },
  ] : [
    { nome: 'Renomear', icone: <Pencil size={16} />, faz: async () => { const n = await perguntar('Nome do desenho', d.nome); if (n) mudarDesenho(d.id, { nome: nomeLivre(n, d.id) }); } },
    { nome: d.favorito ? 'Tirar dos favoritos' : 'Favoritar', icone: <Star size={16} />, faz: () => mudarDesenho(d.id, { favorito: !d.favorito }) },
    { nome: 'Duplicar', icone: <Copy size={16} />, faz: () => tentar(async () => { const t = await lerDesenho(d.id); if (t) await criar(d.nome + '-copia', d.tipo, d.pasta, t); }) },
    { nome: 'Mover para pasta', icone: <FolderInput size={16} />, faz: () => setTimeout(() => menu({ currentTarget: document.querySelector(`[data-id="${d.id}"]`) ?? document.body }, [
      { nome: 'Fora de pasta', marcado: !d.pasta, faz: () => mudarDesenho(d.id, { pasta: null }) },
      ...a.pastas.map(p => ({ nome: p, marcado: d.pasta === p, faz: () => mudarDesenho(d.id, { pasta: p }) })),
      null, { nome: 'Nova pasta', icone: <FolderPlus size={16} />, faz: async () => { const n = await novaPasta(); if (n) mudarDesenho(d.id, { pasta: n }); } },
    ])) },
    null,
    { nome: 'Mover para a lixeira', icone: <Trash2 size={16} />, perigo: true, faz: () => { paraLixeira(d.id); avisar('Foi para a lixeira.', { acao: 'Desfazer', faz: () => mudarDesenho(d.id, { lixo: undefined }) }); } },
  ]); };

  const outro = TEMAS.find(t => t.claro !== tema.claro)!;
  const luz = <Botao nome={`Usar o tema ${outro.nome.toLowerCase()}`} icone={outro.claro ? <Sun size={21} /> : <Moon size={21} />} faz={() => trocaTema(outro.id)} />;

  const barra = <nav className="atividade" aria-label="Seções">
    {!celular && <div className="marca"><Marca t={32} /></div>}
    <Botao nome="Início" icone={<House size={21} />} ativo={secao === 'inicio'} faz={() => { setPasta(null); setSecao('inicio'); }} />
    <Botao nome="Favoritos" icone={<Star size={21} />} ativo={secao === 'favoritos'} faz={() => setSecao('favoritos')} />
    <Botao nome="Lixeira" icone={<Trash2 size={21} />} ativo={secao === 'lixeira'} faz={() => setSecao('lixeira')} />
    <span className="vao" />
    {!celular && luz}
    <Botao nome="Configurações" icone={<Settings size={21} />} ativo={secao === 'config'} faz={() => setSecao('config')} />
  </nav>;

  const titulo = { inicio: pasta ?? 'Seus desenhos', favoritos: 'Favoritos', lixeira: 'Lixeira', config: 'Configurações' }[secao];
  const criarNovo = (e: React.MouseEvent) => menu(e, [
    { nome: 'Folha em branco', icone: <Pencil size={16} />, faz: () => acoes.novo('livre', pasta) },
    { nome: 'Fluxograma', icone: <Workflow size={16} />, faz: () => acoes.novo('fluxo', pasta) },
    { nome: 'Riscar uma imagem', icone: <ImagePlus size={16} />, faz: () => acoes.novo('imagem', pasta) },
    null, { nome: 'Abrir arquivo .excalidraw', icone: <FileUp size={16} />, faz: () => acoes.abrirArquivo(pasta) },
  ]);

  return <div className={'casa' + (celular ? ' celular' : '')}>
    {barra}
    {!celular && <aside className="arvore">
      <header><b>Desenhos</b><Botao nome="Abrir arquivo .excalidraw" icone={<FileUp size={17} />} faz={() => acoes.abrirArquivo(pasta)} /><Botao nome="Nova pasta" icone={<FolderPlus size={17} />} faz={novaPasta} /></header>
      <div className="rola">
        {a.pastas.map((p, i) => { const seus = vivos.filter(d => d.pasta === p), aberta = abertas[p] ?? pasta === p; return <div key={p}>
          <div className={'linha' + (pasta === p && secao === 'inicio' ? ' ativo' : '')}>
            <button className="seta" aria-label={aberta ? 'Recolher' : 'Expandir'} onClick={() => setAbertas({ ...abertas, [p]: !aberta })}>{aberta ? <ChevronDown size={16} /> : <ChevronRight size={16} />}</button>
            <button className="nome" onClick={() => { setPasta(p); setSecao('inicio'); setAbertas({ ...abertas, [p]: true }); }}><i style={{ background: tema.marcas[CORES_PASTA[i % 7]] }} />{p}<small>{seus.length}</small></button>
            <button className="seta" aria-label={`Opções de ${p}`} onClick={e => menuPasta(e, p)}><Ellipsis size={16} /></button>
          </div>
          {aberta && seus.map(d => <button key={d.id} className="folha" onClick={() => acoes.ir(d.id)}><IconeTipo tipo={d.tipo} /><span>{d.nome}</span></button>)}
        </div>; })}
        {vivos.filter(d => !d.pasta).map(d => <button key={d.id} className="folha solta" onClick={() => acoes.ir(d.id)}><IconeTipo tipo={d.tipo} /><span>{d.nome}</span></button>)}
        {!vivos.length && !a.pastas.length && <p className="dica">Os desenhos que você criar aparecem aqui.</p>}
      </div>
      <PeNuvem />
    </aside>}
    <main>
      <div className="topo">
        <div><h1>{titulo}</h1>{secao !== 'config' && <p>{lista.length === 1 ? '1 desenho' : `${lista.length} desenhos`}{secao === 'lixeira' ? ' · saem de vez depois de 30 dias' : ` ${lugar}`}</p>}</div>
        {celular && luz}
        {secao !== 'config' && <>
          <label className="busca"><Search size={17} /><input value={busca} placeholder="Buscar" aria-label="Buscar desenho" onChange={e => setBusca(e.target.value)} /></label>
          {secao === 'lixeira' ? lixo.length > 0 && <button className="botao" onClick={async () => { if (await confirmar('Esvaziar a lixeira?', 'Os desenhos dela não poderão ser recuperados.', 'Esvaziar')) for (const d of lixo) await excluir(d.id); }}><Trash2 size={17} />Esvaziar</button>
            : <button className="botao cheio" onClick={criarNovo}><Plus size={18} />Novo{!celular && ' desenho'}</button>}
        </>}
      </div>
      {secao === 'config' ? <Config tema={tema} trocaTema={trocaTema} /> : <>
        {secao === 'inicio' && !q && <div className="comecos">
          <button onClick={() => acoes.novo('livre', pasta)}><Pencil /><span><b>Folha em branco</b>desenho livre</span></button>
          <button onClick={() => acoes.novo('fluxo', pasta)}><Workflow /><span><b>Fluxograma</b>formas que se ligam</span></button>
          <button onClick={() => acoes.novo('imagem', pasta)}><ImagePlus /><span><b>Riscar uma imagem</b>desenhar por cima</span></button>
        </div>}
        {celular && secao === 'inicio' && a.pastas.length > 0 && <div className="fichas"><button className={!pasta ? 'ativo' : ''} onClick={() => setPasta(null)}>Todos</button>{a.pastas.map(p => <button key={p} className={pasta === p ? 'ativo' : ''} onClick={() => setPasta(p)}>{p}</button>)}</div>}
        {lista.length > 0 && secao === 'inicio' && <h3>{q ? 'Encontrados' : 'Recentes'}</h3>}
        <div className="grade">{lista.map(d => <div key={d.id} data-id={d.id} className="cartao">
          <button className="abre" aria-label={`Abrir ${d.nome}`} disabled={!!d.lixo} onClick={() => acoes.ir(d.id)}><Mini d={d} tema={tema} /></button>
          <div className="pe"><span><b>{d.nome}</b><small>{d.lixo ? 'apagado ' + quando(d.lixo) : quando(d.mexido)}{d.pasta && !pasta ? ` · ${d.pasta}` : ''}</small></span>{d.favorito && <Star size={15} fill="var(--amarelo)" color="var(--amarelo)" />}<Botao nome={`Opções de ${d.nome}`} icone={<Ellipsis size={18} />} faz={e => menuDesenho(e, d)} /></div>
        </div>)}</div>
        {!lista.length && <p className="vazio">{q ? 'Nenhum desenho com esse nome.' : secao === 'lixeira' ? 'A lixeira está vazia.' : secao === 'favoritos' ? 'Toque nos três pontos de um desenho para favoritar.' : 'Nenhum desenho por aqui ainda. Escolha um começo acima.'}</p>}
      </>}
    </main>
    <footer className="estado"><Lacre /><Situacao /><span className="vao" /><span>{vivos.length === 1 ? '1 desenho' : `${vivos.length} desenhos`}</span><span>{tema.nome}</span></footer>
  </div>;
}

function Mini({ d, tema }: { d: Desenho; tema: Tema }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => { let vale = true; (async () => {
    const m = await lerMini(d.id);
    if (vale && m) setSrc(m.src);
    if (m?.tema === tema.id) return;
    // Miniatura de outro tema (ou nenhuma): redesenha nas cores de agora.
    const t = await lerDesenho(d.id);
    if (!t || !vale) return;
    const c = deTexto(t, tema), s = await miniatura(c.elements, c.files, tema);
    await gravarMini(d.id, tema.id, s);
    if (vale) setSrc(s);
  })().catch(e => console.error('miniatura', d.nome, e)); return () => { vale = false; }; }, [d.id, d.mexido, tema]);
  return src ? <img src={src} alt="" /> : <span className="sem"><IconeTipo tipo={d.tipo} t={30} /></span>;
}

function Config({ tema, trocaTema }: { tema: Tema; trocaTema: (t: string) => void }) {
  const a = useAcervo(), c = a.config;
  const copia = () => tentar(async () => {
    const z: Record<string, Uint8Array> = { 'acervo.json': strToU8(JSON.stringify({ desenhos: a.desenhos, pastas: a.pastas })) };
    for (const d of a.desenhos) { const t = await lerDesenho(d.id); if (t) z[`desenhos/${d.id}.excalidraw`] = strToU8(t); }
    if (await plataforma.salvarComo(`prumodraw-${new Date().toISOString().slice(0, 10)}.zip`, 'application/zip', new Blob([zipSync(z) as Uint8Array<ArrayBuffer>], { type: 'application/zip' }))) avisar('Cópia de segurança salva.');
  });
  const volta = () => tentar(async () => {
    const f = await pegarArquivo('*/*');
    if (!f) return;
    let z: Record<string, Uint8Array>;
    try { z = unzipSync(new Uint8Array(await f.arrayBuffer())); } catch { throw new Error('Este arquivo não é uma cópia do Prumodraw.'); }
    if (!z['acervo.json']) throw new Error('Este arquivo não é uma cópia do Prumodraw.');
    const v = JSON.parse(strFromU8(z['acervo.json'])) as { desenhos: Desenho[]; pastas: string[] };
    mudar(x => ({ pastas: [...new Set([...x.pastas, ...v.pastas])] }));
    let n = 0;
    for (const d of v.desenhos) { const t = z[`desenhos/${d.id}.excalidraw`]; if (t && !d.lixo) { const id = await criar(d.nome, d.tipo, d.pasta, strFromU8(t)); mudarDesenho(id, { criado: d.criado, mexido: d.mexido, favorito: d.favorito }); n++; } }
    avisar(n === 1 ? '1 desenho restaurado.' : `${n} desenhos restaurados.`);
  });
  return <div className="config">
    <section><h2>Tema</h2><div className="temas">{TEMAS.map(t => <button key={t.id} className={t.id === tema.id ? 'ativo' : ''} aria-pressed={t.id === tema.id} style={{ background: t.fundo, color: t.texto, borderColor: t.id === tema.id ? 'var(--destaque)' : t.linha }} onClick={() => trocaTema(t.id)}><b>{t.claro ? <Sun size={17} /> : <Moon size={17} />}{t.nome}</b><span>{SLOTS.slice(1).map(s => <i key={s} style={{ background: t.canetas[s] }} />)}</span></button>)}</div><p>As cores dos desenhos acompanham o tema.</p></section>
    <section><h2>Caneta e toque</h2>
      <Chave nome="Dedo também desenha" dica="com a caneta por perto, desligue e o dedo só move a tela" valor={c.dedoDesenha} muda={v => mudarConfig({ dedoDesenha: v })} />
      <Chave nome="Pontos no fundo" dica="ajudam a alinhar; não saem na exportação" valor={c.pontos} muda={v => mudarConfig({ pontos: v })} />
    </section>
    <section><h2>Letra dos desenhos</h2><div className="letras">{LETRAS.map(l => <button key={l.id} className={c.letra === l.id ? 'ativo' : ''} aria-pressed={c.letra === l.id} style={{ fontFamily: l.familia, fontSize: l.t }} onClick={() => mudarConfig({ letra: l.id })}>{l.nome}</button>)}</div></section>
    <CartaoNuvem />
    <section><h2>Cópia de segurança</h2><p>Um arquivo .zip com todos os desenhos, para guardar onde quiser.</p>
      <div className="lado"><button className="botao" onClick={copia}>Guardar cópia de tudo</button><button className="botao" onClick={volta}>Restaurar cópia</button></div></section>
    <section><h2>Sobre</h2><p>Prumodraw {__VERSAO__}. Feito sobre o <b>Excalidraw</b>, de licença MIT.</p></section>
  </div>;
}
