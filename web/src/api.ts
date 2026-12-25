import type { Config, Usuario, VagaSalva } from '../../shared/esquemas.ts'
import type { Unidade } from '../../shared/unidades.ts'

export class ErroApi extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly campos: Record<string, string> = {},
  ) {
    super(message)
  }
}
/** Na demonstração, a mesma API do servidor roda dentro da página, com dados fictícios em memória. */
let local: Promise<{ request: (u: string, i?: RequestInit) => Response | Promise<Response> }> | null = null
let token = ''
async function pedir(url: string, i: RequestInit) {
  // Comparação direta, para a montagem do site descartar o servidor de demonstração.
  if (import.meta.env.MODE !== 'demo') return fetch(url, { credentials: 'same-origin', ...i })
  local ??= (async () => {
    const [{ criarApp }, { BancoMemoria }, { encherExemplos }] = await Promise.all([import('../../server/app.ts'), import('../../server/banco.ts'), import('../../server/exemplos.ts')])
    const b = new BancoMemoria()
    await encherExemplos(b)
    return criarApp(b, { tokenNoCorpo: true, limites: false })
  })()
  return (await local).request(url, { ...i, headers: { ...(i.headers as object), ...(token && { 'x-sessao': token }) } })
}
async function chamar(rota: string, i: RequestInit = {}) {
  const r = await pedir(`/api${rota}`, i).catch(() => {
    throw new ErroApi('Sem conexão com o servidor. Confira a internet e tente de novo.', 0)
  })
  if (!r.ok) {
    const j = await r.json().catch(() => ({}))
    throw new ErroApi(j.erro ?? 'Não foi possível concluir. Tente de novo.', r.status, j.campos)
  }
  return r
}
export async function api<R>(rota: string, metodo: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' = 'GET', corpo?: unknown): Promise<R> {
  const f = corpo instanceof FormData
  const r = await chamar(rota, { method: metodo, headers: corpo && !f ? { 'Content-Type': 'application/json' } : {}, body: f ? corpo : corpo ? JSON.stringify(corpo) : undefined })
  return r.json()
}
export const baixar = async (rota: string) => (await chamar(rota)).blob()
export async function entrar(email: string, senha: string) {
  const r = await api<{ usuario: Usuario; token?: string }>('/entrar', 'POST', { email, senha })
  token = r.token ?? ''
  return r.usuario
}
export async function sair() {
  await api('/sair', 'POST').catch(() => {})
  token = ''
}
export interface DadosSite {
  unidades: Unidade[]
  vagas: VagaSalva[]
  config: Config
}
