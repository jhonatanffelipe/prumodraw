import { plataforma } from './plataforma';

/** Google Drive com a permissão drive.file: o app só enxerga a pasta e os arquivos que ele mesmo criou. */
const API = 'https://www.googleapis.com/drive/v3/files', ENVIO = 'https://www.googleapis.com/upload/drive/v3/files';
const CAMPOS = 'id,name,mimeType,parents,md5Checksum,modifiedTime,createdTime,appProperties';
export const PASTA = 'application/vnd.google-apps.folder';

export interface Remoto { id: string; name: string; mimeType: string; parents?: string[]; md5Checksum?: string; modifiedTime: string; createdTime: string; appProperties?: Record<string, string> }
export class SemRede extends Error {}
export class PrecisaEntrar extends Error {}

async function pedir(metodo: string, url: string, corpo?: string, tipo = 'application/json; charset=UTF-8') {
  const r = await plataforma.nuvem!.http(metodo, url, corpo ?? null, corpo === undefined ? null : tipo);
  if (r.status === 0) throw new SemRede('Sem internet.');
  if (r.status === 401) throw new PrecisaEntrar('Entre de novo no Google Drive.');
  if (r.status >= 200 && r.status < 300) return r;
  let m = '', motivo = '';
  try { const e = JSON.parse(r.corpo).error; m = e.message; motivo = e.errors?.[0]?.reason ?? ''; } catch { /* sem detalhe */ }
  if (r.status === 429 || r.status >= 500 || /rateLimit/i.test(motivo)) throw new SemRede('O Google Drive está ocupado.');
  if (motivo === 'storageQuotaExceeded') throw new Error('O Google Drive está sem espaço.');
  if (/accessNotConfigured|insufficient/i.test(motivo)) throw new Error('O Prumodraw ainda não foi liberado no Google Drive.');
  throw Object.assign(new Error(`O Google Drive recusou o pedido (${r.status}). ${m}`), { status: r.status });
}

export async function listar(): Promise<Remoto[]> {
  const v: Remoto[] = [];
  let p = '';
  do {
    const r = JSON.parse((await pedir('GET', `${API}?q=${encodeURIComponent('trashed=false')}&spaces=drive&pageSize=1000&fields=${encodeURIComponent(`nextPageToken,files(${CAMPOS})`)}${p && `&pageToken=${encodeURIComponent(p)}`}`)).corpo);
    v.push(...r.files); p = r.nextPageToken ?? '';
  } while (p);
  return v;
}

export const criarPasta = async (nome: string, dentro: string | null, marca?: Record<string, string>): Promise<Remoto> =>
  JSON.parse((await pedir('POST', `${API}?fields=${CAMPOS}`, JSON.stringify({ name: nome, mimeType: PASTA, ...(dentro && { parents: [dentro] }), ...(marca && { appProperties: marca }) }))).corpo);

export const baixar = async (id: string) => (await pedir('GET', `${API}/${id}?alt=media`)).corpo;
export const ver = async (id: string): Promise<Remoto> => JSON.parse((await pedir('GET', `${API}/${id}?fields=${CAMPOS}`)).corpo);

/** Envia em dois passos: o arquivo só aparece (ou muda) no Drive quando chegou inteiro. */
export async function enviar(texto: string, novo: { nome: string; pasta: string } | { id: string }): Promise<Remoto> {
  const cria = 'nome' in novo;
  const r = await pedir(cria ? 'POST' : 'PATCH', `${ENVIO}${cria ? '' : '/' + novo.id}?uploadType=resumable&fields=${CAMPOS}`,
    JSON.stringify(cria ? { name: novo.nome, parents: [novo.pasta], mimeType: 'application/vnd.excalidraw+json' } : {}));
  if (!r.local) throw new SemRede('O Google Drive não respondeu ao envio.');
  return JSON.parse((await pedir('PUT', r.local, texto, 'application/vnd.excalidraw+json')).corpo);
}

export async function ajustar(id: string, m: { name?: string; trashed?: boolean }, mover?: { de: string[]; para: string }): Promise<Remoto> {
  const q = mover ? `&addParents=${mover.para}${mover.de.length ? `&removeParents=${mover.de.join(',')}` : ''}` : '';
  return JSON.parse((await pedir('PATCH', `${API}/${id}?fields=${CAMPOS}${q}`, JSON.stringify(m))).corpo);
}
