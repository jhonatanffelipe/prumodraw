/**
 * Tudo que depende do aparelho passa por aqui. O núcleo não sabe se está no Android, no navegador ou no desktop:
 * para uma plataforma nova, basta escrever outra implementação de `Plataforma` (ver desktop/README.md).
 */
export interface Recebido { tipo: 'imagem' | 'desenho'; nome: string; dados: string }

export interface Plataforma {
  nome: 'android' | 'navegador' | 'desktop';
  /** No macOS os botões da janela ficam à esquerda. */
  mac?: boolean;
  ler(arquivo: string): Promise<string | null>;
  gravar(arquivo: string, texto: string): Promise<void>;
  apagar(arquivo: string): Promise<void>;
  /** Abre a escolha de pasta do sistema e grava lá. Resolve com false se a pessoa desistir. */
  salvarComo(nome: string, tipo: string, dados: Blob): Promise<boolean>;
  compartilhar?(nome: string, tipo: string, dados: Blob): Promise<void>;
  /** Imagem da área de transferência, como data URL. */
  colarImagem(): Promise<string | null>;
  /** Pinta as barras do sistema. */
  barras(cor: string, claro: boolean): void;
  /** Imagem ou desenho que outro app mandou para cá. */
  aoReceber(f: (r: Recebido) => void): void;
  aoVoltar(f: () => boolean): void;
  /** Só no desktop: menu do sistema, e a última chance de salvar antes de a janela fechar. */
  aoComando?(f: (c: string) => void): void;
  aoSalvar?(f: () => Promise<void>): void;
  /** Conta Google do aparelho. Quem não tiver fica só com o acervo local. */
  nuvem?: {
    conta(): Promise<string>;
    /** Abre a escolha de conta. Resolve com '' se a pessoa desistir. */
    entrar(): Promise<string>;
    sair(): Promise<void>;
    /** Pedido ao Google já com a autorização. `status` 0 é falta de rede. */
    http(metodo: string, url: string, corpo: string | null, tipo: string | null): Promise<{ status: number; corpo: string; local: string }>;
  };
}

interface Ponte {
  ler(a: string): string | null; gravar(a: string, t: string): boolean; apagar(a: string): void;
  salvarComo(id: number, nome: string, tipo: string, base64: string): void;
  compartilhar(nome: string, tipo: string, base64: string): boolean;
  colarImagem(): string | null; barras(cor: string, claro: boolean): void; pronto(): void;
  conta(): string; entrar(id: number): void; sair(): void; http(id: number, metodo: string, url: string, corpo: string | null, tipo: string | null): void;
}

const base64 = (b: Blob) => new Promise<string>((ok, erro) => {
  const l = new FileReader();
  l.onload = () => ok((l.result as string).split(',')[1] ?? '');
  l.onerror = () => erro(l.error);
  l.readAsDataURL(b);
});

function android(p: Ponte): Plataforma {
  const espera = new Map<number, (ok: boolean) => void>();
  let n = 0;
  const w = window as any;
  w.__salvo = (id: number, ok: boolean) => { espera.get(id)?.(ok); espera.delete(id); };
  const pedidos = new Map<number, (r: any) => void>();
  w.__resposta = (id: number, r: any) => { pedidos.get(id)?.(r); pedidos.delete(id); };
  const pede = <T>(f: (id: number) => void) => new Promise<T>(ok => { const id = ++n; pedidos.set(id, ok); f(id); });
  return {
    nome: 'android',
    nuvem: {
      conta: async () => p.conta(),
      entrar: async () => { const r = await pede<{ email: string; erro: string }>(id => p.entrar(id)); if (r.erro) throw new Error(r.erro); return r.email; },
      sair: async () => p.sair(),
      http: (m, u, c, t) => pede(id => p.http(id, m, u, c, t)),
    },
    ler: async a => p.ler(a),
    gravar: async (a, t) => { if (!p.gravar(a, t)) throw new Error('Não consegui gravar. O aparelho pode estar sem espaço.'); },
    apagar: async a => p.apagar(a),
    salvarComo: async (nome, tipo, dados) => { const b = await base64(dados), id = ++n; return new Promise(ok => { espera.set(id, ok); p.salvarComo(id, nome, tipo, b); }); },
    compartilhar: async (nome, tipo, dados) => { if (!p.compartilhar(nome, tipo, await base64(dados))) throw new Error('Não consegui compartilhar.'); },
    colarImagem: async () => p.colarImagem(),
    barras: (c, k) => p.barras(c, k),
    aoReceber: f => { w.__receber = f; p.pronto(); },
    aoVoltar: f => { w.__voltar = f; },
  };
}

interface Mesa {
  mac: boolean; comNuvem: boolean;
  ler(a: string): Promise<string | null>; gravar(a: string, t: string): Promise<void>; apagar(a: string): Promise<void>;
  salvarComo(nome: string, dados: Uint8Array): Promise<boolean>; colarImagem(): Promise<string | null>; barras(cor: string, claro: boolean): Promise<void>; pronto(): Promise<void>;
  conta(): Promise<string>; entrar(): Promise<{ email: string; erro: string }>; sair(): Promise<void>;
  http(metodo: string, url: string, corpo: string | null, tipo: string | null): Promise<{ status: number; corpo: string; local: string }>;
  aoReceber(f: (r: Recebido) => void): void; aoComando(f: (c: string) => void): void; aoSalvar(f: () => Promise<void>): void;
}

/** Windows e macOS, pela ponte de desktop/src/ponte.cjs. */
const desktop = (m: Mesa): Plataforma => ({
  nome: 'desktop', mac: m.mac,
  ler: m.ler, gravar: m.gravar, apagar: m.apagar, colarImagem: m.colarImagem,
  salvarComo: async (nome, _t, dados) => m.salvarComo(nome, new Uint8Array(await dados.arrayBuffer())),
  barras: (c, k) => { m.barras(c, k); },
  aoReceber: f => { m.aoReceber(f); m.pronto(); },
  aoVoltar: () => {}, aoComando: m.aoComando, aoSalvar: m.aoSalvar,
  ...(m.comNuvem && { nuvem: { conta: m.conta, sair: m.sair, http: m.http, entrar: async () => { const r = await m.entrar(); if (r.erro) throw new Error(r.erro); return r.email; } } }),
});

/** Navegador: serve para desenvolver e testar. Guarda no IndexedDB. */
function navegador(): Plataforma {
  const banco = new Promise<IDBDatabase>((ok, erro) => {
    const r = indexedDB.open('prumodraw', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('arquivos');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
  });
  const usar = async <T>(modo: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>) => {
    const db = await banco;
    return new Promise<T>((ok, erro) => { const r = f(db.transaction('arquivos', modo).objectStore('arquivos')); r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });
  };
  return {
    nome: 'navegador',
    ler: async a => (await usar('readonly', s => s.get(a))) ?? null,
    gravar: async (a, t) => { await usar('readwrite', s => s.put(t, a)); },
    apagar: async a => { await usar('readwrite', s => s.delete(a)); },
    salvarComo: async (nome, _t, dados) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(dados); a.download = nome; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      return true;
    },
    colarImagem: async () => {
      for (const i of await navigator.clipboard.read()) {
        const t = i.types.find(x => x.startsWith('image/'));
        if (t) return `data:${t};base64,${await base64(await i.getType(t))}`;
      }
      return null;
    },
    barras: () => {},
    aoReceber: f => { (window as any).__receber = f; },
    aoVoltar: () => {},
  };
}

const w = window as any;
export const plataforma: Plataforma = w.Nativo ? android(w.Nativo) : w.Desktop ? desktop(w.Desktop) : navegador();
export const noComputador = plataforma.nome === 'desktop';
