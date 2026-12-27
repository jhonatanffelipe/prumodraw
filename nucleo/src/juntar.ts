/** Junta o mesmo desenho mexido em dois aparelhos, elemento por elemento. Sem dependências, para dar para testar sozinho. */
export interface Peca { id: string; version: number; versionNonce: number; index?: string | null }
export type Base = Record<string, [number, number]>;

export const retrato = (els: readonly Peca[]): Base => Object.fromEntries(els.map(e => [e.id, [e.version, e.versionNonce]]));

export const igual = (els: readonly Peca[], b: Base) => els.length === Object.keys(b).length && els.every(e => b[e.id]?.[0] === e.version && b[e.id][1] === e.versionNonce);

/**
 * `base` é como o desenho estava na última vez em que os dois lados ficaram iguais.
 * Nos dois lados: vale o mais novo. Só de um lado: é novo se não estava na base; se estava, o outro apagou,
 * e só volta se deste lado foi mexido depois.
 */
export function juntar<T extends Peca>(daqui: readonly T[], de_la: readonly T[], base: Base): T[] {
  const a = new Map(daqui.map(e => [e.id, e])), b = new Map(de_la.map(e => [e.id, e]));
  const fica = (e: T) => { const v = base[e.id]; return !v || v[0] !== e.version || v[1] !== e.versionNonce; };
  const sai: T[] = [];
  for (const e of de_la) {
    const x = a.get(e.id);
    if (!x) { if (fica(e)) sai.push(e); }
    else sai.push(x.version > e.version || (x.version === e.version && x.versionNonce < e.versionNonce) ? x : e);
  }
  daqui.forEach((e, i) => {
    if (b.has(e.id) || !fica(e)) return;
    // Entra logo depois do vizinho que tinha embaixo, para não mudar quem cobre quem.
    let onde = 0;
    for (let k = i - 1; k >= 0; k--) { const p = sai.findIndex(x => x.id === daqui[k].id); if (p >= 0) { onde = p + 1; break; } }
    sai.splice(onde, 0, e);
  });
  return sai;
}
