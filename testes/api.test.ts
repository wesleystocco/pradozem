import { beforeAll, describe, expect, it } from 'vitest'
import { encaminharCotacao } from '../shared/encaminhar.ts'
import { CONFIG_INICIAL, type Papel } from '../shared/esquemas.ts'
import { UNIDADES } from '../shared/unidades.ts'
import { criarApp, criarUsuario, limparVencidos, semear } from '../server/app.ts'
import { type Banco, BancoMemoria } from '../server/banco.ts'
import { BancoPostgres } from '../server/postgres.ts'

const contato = { nome: 'Ana Teste', telefone: '(54) 99999-0000', email: 'ana@teste.com', preferencia: 'telefone' }
const cotacao = { servico: 'armazenagem', operacao: { grao: 'soja', volume: 500, medida: 't', unidade: 'bage' }, contato, aceite: true }
const json = (m: string, corpo?: unknown, h: Record<string, string> = {}) => ({ method: m, headers: { 'Content-Type': 'application/json', ...h }, body: corpo === undefined ? undefined : JSON.stringify(corpo) })
const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34])
const curriculo = (dados: object, nome = 'cv.pdf', b: Uint8Array<ArrayBuffer> = PDF) => {
  const f = new FormData()
  f.set('dados', JSON.stringify(dados))
  f.set('arquivo', new File([b], nome))
  return { method: 'POST', body: f }
}
const pessoa = { nome: 'Rui Teste', telefone: '54999990000', email: 'rui@teste.com', cidade: 'Bagé', area: 'silos', aceite: true }

for (const [tipo, abrir] of [
  ['memória', async () => new BancoMemoria()],
  ['Postgres', () => BancoPostgres.abrir(undefined, 'memory://')],
] as [string, () => Promise<Banco>][])
  describe(`API com banco em ${tipo}`, () => {
    let b: Banco, app: ReturnType<typeof criarApp>
    const cookies = {} as Record<Papel, string>
    const entrar = async (p: Papel) => {
      const r = await app.request('/api/entrar', json('POST', { email: `${p}@teste.com`, senha: 'senha-bem-longa' }))
      expect(r.status).toBe(200)
      return r.headers.get('set-cookie')!
    }
    beforeAll(async () => {
      b = await abrir()
      await semear(b)
      app = criarApp(b, { limites: false })
      const papeis: Papel[] = ['admin', 'comercial', 'rh', 'editor', 'gestor', 'operador']
      await Promise.all(papeis.map(papel => criarUsuario(b, { nome: papel, email: `${papel}@teste.com`, papel, senha: 'senha-bem-longa', ...(papel === 'operador' && { unidade: 'bage' }) })))
      for (const p of papeis) cookies[p] = await entrar(p)
    }, 60_000)

    it('grava a cotação, encaminha para a unidade e mostra no painel comercial', async () => {
      const r = await app.request('/api/cotacoes', json('POST', cotacao))
      expect(r.status).toBe(201)
      const { protocolo, setor } = await r.json()
      expect(setor).toBe('Unidade Bagé')
      const l = await (await app.request('/api/painel/leads', { headers: { cookie: cookies.comercial } })).json()
      expect(l[0]).toMatchObject({ protocolo, destino: 'admbage@pradozem.com.br', etapa: 'novo' })
      const m = await app.request(`/api/painel/leads/${l[0].id}`, json('PATCH', { etapa: 'proposta', nota: 'Ligar cedo' }, { cookie: cookies.comercial }))
      expect(await m.json()).toMatchObject({ etapa: 'proposta', nota: 'Ligar cedo', protocolo })
    })
    it('explica o que falta em vez de aceitar pedido incompleto', async () => {
      const r = await app.request('/api/cotacoes', json('POST', { servico: 'logistica', operacao: { volume: 10 }, contato: { ...contato, email: 'x' }, aceite: false }))
      expect(r.status).toBe(422)
      expect(Object.keys((await r.json()).campos)).toEqual(expect.arrayContaining(['contato.email', 'aceite']))
      const s = await app.request('/api/cotacoes', json('POST', { ...cotacao, servico: 'logistica' }))
      expect(Object.keys((await s.json()).campos).sort()).toEqual(['operacao.destino', 'operacao.origem'])
    })
    it('mantém o pedido salvo quando o aviso falha', async () => {
      const a = criarApp(b, { limites: false, avisar: () => Promise.reject(new Error('fora do ar')) })
      const { protocolo } = await (await a.request('/api/cotacoes', json('POST', cotacao))).json()
      const l = await b.todos<{ protocolo: string; aviso: string }>('leads')
      expect(l.find(x => x.protocolo === protocolo)?.aviso).toBe('falhou')
    })
    it('separa os acessos por perfil e exige sessão', async () => {
      const ver = async (rota: string, p?: Papel) => (await app.request(`/api/painel/${rota}`, { headers: p ? { cookie: cookies[p] } : {} })).status
      expect(await ver('leads')).toBe(401)
      expect(await ver('candidatos')).toBe(401)
      expect(await ver('leads', 'rh')).toBe(403)
      expect(await ver('candidatos', 'comercial')).toBe(403)
      expect(await ver('usuarios', 'editor')).toBe(403)
      expect(await ver('candidatos', 'rh')).toBe(200)
      const u = await (await app.request('/api/painel/usuarios', { headers: { cookie: cookies.admin } })).text()
      expect(u).not.toContain('senha')
      for (const [m, rota, p] of [['PATCH', 'leads/x', 'rh'], ['DELETE', 'leads/x', 'rh'], ['DELETE', 'candidatos/x', 'comercial'], ['GET', 'candidatos/x/curriculo', 'comercial'], ['DELETE', 'vagas/x', 'comercial'], ['DELETE', 'usuarios/x', 'rh']] as const)
        expect((await app.request(`/api/painel/${rota}`, json(m, m === 'GET' ? undefined : {}, { cookie: cookies[p] }))).status, `${m} ${rota}`).toBe(403)
    })
    it('guarda o currículo fora do alcance público e apaga tudo a pedido', async () => {
      const r = await app.request('/api/candidaturas', curriculo(pessoa))
      expect(r.status).toBe(201)
      const [x] = await (await app.request('/api/painel/candidatos', { headers: { cookie: cookies.rh } })).json()
      expect(x).toMatchObject({ nome: 'Rui Teste', etapa: 'banco', vagaTitulo: 'Banco de talentos' })
      const url = `/api/painel/candidatos/${x.id}/curriculo`
      expect((await app.request(url)).status).toBe(401)
      const d = await app.request(url, { headers: { cookie: cookies.rh } })
      expect(new Uint8Array(await d.arrayBuffer())).toEqual(PDF)
      expect(d.headers.get('content-disposition')).toContain('attachment')
      expect((await app.request(`/api/painel/candidatos/${x.id}`, { method: 'DELETE', headers: { cookie: cookies.rh } })).status).toBe(200)
      expect(await b.abrir(x.arquivo.id)).toBeNull()
    })
    it('recusa arquivo disfarçado, grande demais e vaga encerrada', async () => {
      const html = new TextEncoder().encode('<script>alert(1)</script>')
      expect((await app.request('/api/candidaturas', curriculo(pessoa, 'cv.pdf', html))).status).toBe(422)
      expect((await app.request('/api/candidaturas', curriculo(pessoa, 'cv.exe'))).status).toBe(422)
      const grande = new Uint8Array(5 * 1024 * 1024 + 10)
      grande.set(PDF)
      expect([413, 422]).toContain((await app.request('/api/candidaturas', curriculo(pessoa, 'cv.pdf', grande))).status)
      expect((await app.request('/api/candidaturas', curriculo({ ...pessoa, vaga: 'nao-existe' }))).status).toBe(409)
    })
    it('publica no site só as vagas liberadas e as unidades ativas', async () => {
      const v = { titulo: 'Operador de silo', unidade: 'bage', area: 'silos', descricao: 'Acompanhar recepção e termometria dos silos.' }
      await app.request('/api/painel/vagas', json('POST', v, { cookie: cookies.rh }))
      const c = await (await app.request('/api/painel/vagas', json('POST', { ...v, titulo: 'Classificador', publicada: true }, { cookie: cookies.rh }))).json()
      const s = await (await app.request('/api/site')).json()
      expect(s.vagas.map((x: { id: string }) => x.id)).toEqual([c.id])
      const u = { ...UNIDADES.find(u => u.slug === 'cruz-alta')!, whatsapp: '55 54 99627-0950', ativo: false }
      expect((await app.request('/api/painel/unidades/cruz-alta', json('PUT', u, { cookie: cookies.editor }))).status).toBe(200)
      expect((await (await app.request('/api/site')).json()).unidades).toHaveLength(5)
      await app.request('/api/painel/unidades/cruz-alta', json('PUT', { ...u, ativo: true }, { cookie: cookies.editor }))
      const d = await (await app.request('/api/site')).json()
      expect(d.unidades.find((x: { slug: string }) => x.slug === 'cruz-alta').whatsapp).toBe('5554996270950')
    })
    it('encerra a sessão, recusa senha errada e pedido de outra origem', async () => {
      const ck = await entrar('editor')
      await app.request('/api/sair', { method: 'POST', headers: { cookie: ck } })
      expect((await app.request('/api/painel/eu', { headers: { cookie: ck } })).status).toBe(401)
      expect((await app.request('/api/entrar', json('POST', { email: 'admin@teste.com', senha: 'errada' }))).status).toBe(401)
      expect((await app.request('/api/cotacoes', json('POST', cotacao, { origin: 'https://outro.site', host: 'pradozem.com.br' }))).status).toBe(403)
    })
    it('só mostra e só obedece a operação a quem é autorizado', async () => {
      const ver = (p?: Papel, q = '') => app.request(`/api/painel/operacao${q}`, { headers: p ? { cookie: cookies[p] } : {} }),
        mandar = (corpo: object, p?: Papel) => app.request('/api/painel/operacao', json('POST', corpo, p ? { cookie: cookies[p] } : {})),
        aerar = (unidade: string, silo: string) => ({ tipo: 'aerar', unidade, silo, liga: true })
      expect((await ver()).status).toBe(401)
      expect((await mandar(aerar('passo-fundo', 'B3'))).status).toBe(401)
      for (const p of ['comercial', 'rh', 'editor'] as const) {
        expect((await ver(p)).status).toBe(403)
        expect((await mandar(aerar('passo-fundo', 'B3'), p)).status).toBe(403)
      }
      // O gestor vê a rede inteira; o operador, mesmo pedindo outra, só a dele.
      expect((await (await ver('gestor')).json()).unidades).toHaveLength(6)
      const o = await (await ver('operador', '?u=passo-fundo&b=B&s=B3')).json()
      expect(o.unidades.map((u: { slug: string }) => u.slug)).toEqual(['bage'])
      expect(o.unidade.slug).toBe('bage')
      expect(o.alertas.every((a: { unidade: string }) => a.unidade === 'bage')).toBe(true)
      expect(o.eventos.every((a: { unidade: string }) => a.unidade === 'bage')).toBe(true)
      expect((await mandar(aerar('passo-fundo', 'B3'), 'operador')).status).toBe(403)
      const r = await mandar(aerar('passo-fundo', 'B3'), 'gestor')
      expect(r.status).toBe(200)
      expect((await r.json()).operacao.unidade.silos.find((s: { id: string }) => s.id === 'B3').aeracao).toBe(true)
      expect((await mandar(aerar('passo-fundo', 'Z9'), 'gestor')).status).toBe(409)
      expect((await mandar({ tipo: 'explodir', unidade: 'bage' }, 'gestor')).status).toBe(422)
      // Nada da operação escapa pela parte pública.
      expect(await (await app.request('/api/site')).text()).not.toMatch(/"(temp|alertas|fila|aeracao|baterias|destinos)":/)
    })
    it('limita tentativas de entrada', async () => {
      const a = criarApp(b),
        st: number[] = []
      for (let i = 0; i < 9; i++) st.push((await a.request('/api/entrar', json('POST', { email: 'admin@teste.com', senha: 'errada' }))).status)
      expect(st.at(-1)).toBe(429)
    }, 30_000)
    it('apaga currículos vencidos', async () => {
      const id = await b.guardar({ nome: 'a.pdf', tipo: 'pdf', dados: PDF })
      const x = await b.criar('candidatos', { criado: '2020-01-01T00:00:00.000Z', arquivo: { id } })
      expect(await limparVencidos(b, 365)).toBe(1)
      expect(await b.um('candidatos', x.id)).toBeNull()
      expect(await b.abrir(id)).toBeNull()
    })
  })

describe('encaminhamento', () => {
  it('segue unidade, cidade, setor e contato geral, nesta ordem', () => {
    const e = (servico: string, operacao: object, cfg = CONFIG_INICIAL, cidade?: string) => encaminharCotacao({ servico, operacao, contato: { ...contato, cidade } } as never, UNIDADES, cfg)
    expect(e('armazenagem', { unidade: 'rio-grande' }).setor).toBe('Unidade Rio Grande')
    expect(e('armazenagem', {}, CONFIG_INICIAL, 'cachoeira do sul - RS').setor).toBe('Unidade Cachoeira do Sul')
    expect(e('logistica', { origem: 'Bagé', destino: 'Rio Grande' }).setor).toContain('Comercial')
    // Unidade que não faz o serviço não recebe o pedido.
    expect(e('fertilizantes', { unidade: 'bage' }).destino).toBe(CONFIG_INICIAL.email.fertilizantes)
    expect(e('warrant', {}, { ...CONFIG_INICIAL, email: { ...CONFIG_INICIAL.email, warrant: '' } }).setor).toBe('Contato institucional')
  })
})

it('sem banco ligado, mostra o site e recusa envios em vez de perdê-los', async () => {
  const b = new BancoMemoria(),
    a = criarApp(b, { semBanco: true, limites: false })
  expect((await a.request('/api/site')).status).toBe(200)
  for (const r of ['cotacoes', 'curriculos', 'contato', 'entrar']) expect((await a.request(`/api/${r}`, { method: 'POST' })).status).toBe(503)
  expect(await b.todos('leads')).toHaveLength(0)
})
