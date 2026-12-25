/** Banco em Postgres. Sem DATABASE_URL, usa o PGlite: um Postgres embutido que grava em pasta local. */
import { mkdirSync } from 'node:fs'
import type { Meta } from '../shared/esquemas.ts'
import { type Arquivo, type Banco, COLECOES, type Colecao } from './banco.ts'

type Linha = { id: string; criado: Date | string; mudado: Date | string; dados: Record<string, unknown> }
type Consulta = (sql: string, v?: unknown[]) => Promise<{ rows: unknown[] }>

const ESQUEMA = `${COLECOES.map(c => `create table if not exists ${c} (id text primary key, criado timestamptz not null default now(), mudado timestamptz not null default now(), dados jsonb not null); create index if not exists ${c}_criado on ${c} (criado desc);`).join('\n')}
create unique index if not exists usuarios_email on usuarios ((dados->>'email'));
create table if not exists arquivos (id text primary key, criado timestamptz not null default now(), nome text not null, tipo text not null, dados bytea not null);`

const iso = (d: Date | string) => new Date(d).toISOString()
const abre = (l: Linha) => ({ ...l.dados, id: l.id, criado: iso(l.criado), mudado: iso(l.mudado) })
/** `criado` só entra nas colunas quando os dados trazem uma data própria, como nos exemplos. */
const semMeta = (d: object) => {
  const { id: _i, criado: _c, mudado: _m, ...r } = d as Record<string, unknown>
  return r
}

export class BancoPostgres implements Banco {
  private constructor(
    private q: Consulta,
    readonly fechar: () => Promise<void>,
  ) {}

  static async abrir(url = process.env.DATABASE_URL, pasta = process.env.DADOS ?? 'dados/pg') {
    let q: Consulta, fechar: () => Promise<void>
    if (url) {
      const { Pool } = (await import('pg')).default,
        p = new Pool({ connectionString: url, max: 8, connectionTimeoutMillis: 15_000 })
      // Bancos que dormem (Neon) derrubam conexões paradas. Sem isto, a queda encerraria o servidor.
      p.on('error', x => console.error('Conexão com o banco caiu; a próxima consulta abre outra:', x.message))
      q = (s, v) => p.query(s, v as unknown[])
      fechar = () => p.end()
    } else {
      const { PGlite } = await import('@electric-sql/pglite')
      if (pasta !== 'memory://') mkdirSync(pasta, { recursive: true })
      const p = await PGlite.create(pasta)
      q = (s, v) => p.query(s, v)
      fechar = () => p.close()
    }
    for (const s of ESQUEMA.split(';')) if (s.trim()) await q(s)
    return new BancoPostgres(q, fechar)
  }

  async todos<X extends object>(c: Colecao, limite = 1000) {
    const r = await this.q(`select * from ${c} order by criado desc, id limit $1`, [limite])
    return (r.rows as Linha[]).map(abre) as unknown as (X & Meta)[]
  }
  async um<X extends object>(c: Colecao, id: string) {
    const r = await this.q(`select * from ${c} where id = $1`, [id])
    return r.rows[0] ? (abre(r.rows[0] as Linha) as unknown as X & Meta) : null
  }
  async criar<X extends object>(c: Colecao, dados: X, id: string = crypto.randomUUID()) {
    const quando = (dados as Partial<Meta>).criado ?? new Date().toISOString()
    const r = await this.q(`insert into ${c} (id, criado, mudado, dados) values ($1, $2, $2, $3::jsonb) returning *`, [id, quando, JSON.stringify(semMeta(dados))])
    return abre(r.rows[0] as Linha) as unknown as X & Meta
  }
  async mudar<X extends object>(c: Colecao, id: string, dados: Partial<X>) {
    const r = await this.q(`update ${c} set dados = dados || $2::jsonb, mudado = now() where id = $1 returning *`, [id, JSON.stringify(semMeta(dados))])
    return r.rows[0] ? (abre(r.rows[0] as Linha) as unknown as X & Meta) : null
  }
  async apagar(c: Colecao, id: string) {
    return (await this.q(`delete from ${c} where id = $1 returning id`, [id])).rows.length > 0
  }
  async lote(l: { c: Colecao; id: string; dados: object }[]) {
    if (!l.length) return
    // Uma instrução só: o Postgres aplica tudo ou nada, sem precisar segurar uma conexão.
    const partes = l.map(({ c }, i) => `g${i} as (insert into ${c} (id, dados) values ($${i * 2 + 1}, $${i * 2 + 2}::jsonb) on conflict (id) do update set dados = excluded.dados, mudado = now())`)
    await this.q(`with ${partes.join(', ')} select 1`, l.flatMap(x => [x.id, JSON.stringify(semMeta(x.dados))]))
  }
  async guardar(a: Arquivo) {
    const id = crypto.randomUUID()
    await this.q('insert into arquivos (id, nome, tipo, dados) values ($1, $2, $3, $4)', [id, a.nome, a.tipo, process.env.DATABASE_URL ? Buffer.from(a.dados) : a.dados])
    return id
  }
  async abrir(id: string) {
    const r = (await this.q('select nome, tipo, dados from arquivos where id = $1', [id])).rows[0] as Arquivo | undefined
    return r ? { ...r, dados: new Uint8Array(r.dados) } : null
  }
  async descartar(id: string) {
    await this.q('delete from arquivos where id = $1', [id])
  }
}
