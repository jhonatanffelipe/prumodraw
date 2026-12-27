import { Cloud, CloudAlert, CloudOff, FolderSync, LogOut, Monitor, RefreshCw, TabletSmartphone } from 'lucide-react';
import { quando } from './acervo';
import { entrar, sair, sincronizar, temNuvem, useNuvem, type Nuvem } from './sincronia';
import { noComputador } from './plataforma';
import { avisar, confirmar, perguntar, tentar } from './ui';

const FRASE: Record<Nuvem['situacao'], string> = { fora: noComputador ? 'salvo no computador' : 'salvo no aparelho', ok: 'tudo no Drive', indo: 'sincronizando…', semrede: 'esperando internet', entrar: 'entre de novo', erro: 'não sincronizou' };

const ESTE = noComputador ? 'neste computador' : 'neste aparelho';

export const conectar = () => tentar(async () => { if (noComputador) avisar('Continue no navegador que acabou de abrir.'); if (await entrar(() => perguntar('Nome da pasta no seu Drive', 'Prumodraw', 'Criar pasta'))) avisar('Conectado. Seus desenhos vão para o Google Drive.'); });
export const useLugar = () => useNuvem().situacao === 'fora' ? ESTE : 'no Google Drive';

export function Lacre() {
  const n = useNuvem();
  if (n.situacao === 'fora') return <b>{noComputador ? <Monitor size={14} /> : <TabletSmartphone size={14} />}{ESTE[0].toUpperCase() + ESTE.slice(1)}</b>;
  const I = n.situacao === 'semrede' ? CloudOff : n.situacao === 'erro' || n.situacao === 'entrar' ? CloudAlert : Cloud;
  return <button className="lacre" title={n.erro || FRASE[n.situacao]} onClick={() => n.situacao === 'entrar' ? conectar() : sincronizar()}><I size={14} />Google Drive</button>;
}

export const Situacao = () => { const n = useNuvem(); return <span className={n.situacao === 'erro' || n.situacao === 'entrar' ? 'erro' : ''}>{FRASE[n.situacao]}</span>; };

/** Rodapé da lista de desenhos, no tablet. */
export function PeNuvem() {
  const n = useNuvem();
  if (!temNuvem()) return null;
  if (n.situacao === 'fora') return <footer className="penuvem"><button className="botao largo" onClick={conectar}><Cloud size={17} />Entrar com o Google</button></footer>;
  return <footer className="penuvem"><b>Google Drive</b><span>pasta {n.pasta}</span><span>{n.email}</span></footer>;
}

export function CartaoNuvem() {
  const n = useNuvem();
  if (!temNuvem()) return null;
  if (n.situacao === 'fora') return <section><h2>Google Drive</h2><p>Entre com a sua conta e os desenhos ficam numa pasta do seu Drive, iguais em todos os aparelhos. O Prumodraw só enxerga essa pasta, nada mais do seu Drive.</p>
    <button className="botao cheio" onClick={conectar}><Cloud size={17} />Entrar com o Google</button><p>Sem entrar, {noComputador ? 'eles ficam só neste computador.' : 'eles ficam só neste aparelho e somem se o app for desinstalado.'}</p></section>;
  return <section><h2>Google Drive</h2>
    <div className="conta"><FolderSync size={22} color="var(--destaque)" /><span><b>{n.pasta}</b><small>{n.email}</small></span></div>
    <p>{n.erro || (n.situacao === 'indo' ? 'Sincronizando…' : n.quando ? `Sincronizado ${quando(n.quando)}.` : 'Conectado.')} A pasta pode ser movida ou renomeada no Drive.</p>
    <div className="lado">{n.situacao === 'entrar' ? <button className="botao cheio" onClick={conectar}>Entrar de novo</button> : <button className="botao" disabled={n.situacao === 'indo'} onClick={() => sincronizar()}><RefreshCw size={16} />Sincronizar</button>}
      <button className="botao" onClick={async () => { if (await confirmar('Sair do Google Drive?', `Os desenhos continuam ${ESTE} e na pasta do Drive, mas param de se atualizar.`, 'Sair')) sair(); }}><LogOut size={16} />Sair</button></div></section>;
}
