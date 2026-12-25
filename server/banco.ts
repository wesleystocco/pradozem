/** Armazenamento em coleções. A mesma interface atende o Postgres do servidor e a memória da demonstração. */
import type { Meta } from '../shared/esquemas.ts'

export const COLECOES = ['unidades', 'vagas', 'leads', 'candidatos', 'usuarios', 'sessoes', 'config', 'registro', 'operacao', 'viagens', 'movimentos', 'diario'] as const
export type Colecao = (typeof COLECOES)[number]
export interface Arquivo {
  nome: string
  tipo: string
  dados: Uint8Array
}
export interface Banco {
  /** Mais recentes primeiro. */
  todos<X extends object>(c: Colecao, limite?: number): Promise<(X & Meta)[]>
  um<X extends object>(c: Colecao, id: string): Promise<(X & Meta) | null>
  criar<X extends object>(c: Colecao, dados: X, id?: string): Promise<X & Meta>
  mudar<X extends object>(c: Colecao, id: string, dados: Partial<X>): Promise<(X & Meta) | null>
  apagar(c: Colecao, id: string): Promise<boolean>
  /** Grava vários registros de uma vez: ou todos entram, ou nenhum. */
  lote(l: { c: Colecao; id: string; dados: object }[]): Promise<void>
  guardar(a: Arquivo): Promise<string>
  abrir(id: string): Promise<Arquivo | null>
  descartar(id: string): Promise<void>
}

export class BancoMemoria implements Banco {
  private t = new Map<Colecao, Map<string, Meta & Record<string, unknown>>>()
  private arquivos = new Map<string, Arquivo>()
  private col(c: Colecao) {
    let m = this.t.get(c)
    if (!m) this.t.set(c, (m = new Map()))
    return m
  }
  async todos<X extends object>(c: Colecao, limite = 1000) {
    return [...this.col(c).values()].reverse().slice(0, limite).map(x => structuredClone(x)) as unknown as (X & Meta)[]
  }
  async um<X extends object>(c: Colecao, id: string) {
    const x = this.col(c).get(id)
    return x ? (structuredClone(x) as unknown as X & Meta) : null
  }
  async criar<X extends object>(c: Colecao, dados: X, id: string = crypto.randomUUID()) {
    const agora = new Date().toISOString(),
      x = { criado: agora, mudado: agora, ...structuredClone(dados), id }
    this.col(c).set(id, x as never)
    return structuredClone(x) as X & Meta
  }
  async mudar<X extends object>(c: Colecao, id: string, dados: Partial<X>) {
    const x = this.col(c).get(id)
    if (!x) return null
    Object.assign(x, structuredClone(dados), { id, mudado: new Date().toISOString() })
    return structuredClone(x) as unknown as X & Meta
  }
  async apagar(c: Colecao, id: string) {
    return this.col(c).delete(id)
  }
  async lote(l: { c: Colecao; id: string; dados: object }[]) {
    for (const x of l) if (!(await this.mudar(x.c, x.id, x.dados))) await this.criar(x.c, x.dados, x.id)
  }
  async guardar(a: Arquivo) {
    const id = crypto.randomUUID()
    this.arquivos.set(id, a)
    return id
  }
  async abrir(id: string) {
    return this.arquivos.get(id) ?? null
  }
  async descartar(id: string) {
    this.arquivos.delete(id)
  }
}
