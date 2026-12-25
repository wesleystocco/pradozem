/** Os lançamentos da equipe e dos equipamentos, gravados no banco. */
import { beforeEach, describe, expect, it } from 'vitest'
import { type Comando, planta } from '../shared/operacao.ts'
import { criarApp, criarUsuario } from '../server/app.ts'
import { type Banco, BancoMemoria } from '../server/banco.ts'
import { OperacaoReal } from '../server/operacao/real.ts'
import { BancoPostgres } from '../server/postgres.ts'

const T0 = Date.UTC(2026, 2, 10, 15),
  pf = 'passo-fundo',
  linha = (t: number, quente = t) => [t, t, t, quente, t, t, t]
let b: Banco,
  agora = T0,
  op: OperacaoReal
const faz = async (c: Comando) => {
    const r = await op.comandar(c, 'Teste')
    if ('erro' in r) throw new Error(r.erro)
    return r.feito
  },
  nega = async (c: Comando) => ((await op.comandar(c, 'Teste')) as { erro?: string }).erro,
  ver = (u = pf, bat = 'A', s = 'A1') => op.ver(u, bat, s, null),
  silo = async (id: string, u = pf) => (await ver(u)).unidade.silos.find(s => s.id === id)!,
  estoque = (id: string, produto: 'soja' | 'milho' | 'ureia', t: number): Comando => ({ tipo: 'estoque', unidade: pf, silos: [{ id, produto, t, umidade: 13 }] }),
  chegar = (placa: string, t = 30, umidade = 12): Comando => ({ tipo: 'chegar', unidade: pf, placa, produto: 'soja', t, umidade })

describe.each([
  ['memória', async () => new BancoMemoria()],
  ['Postgres', () => BancoPostgres.abrir(undefined, 'memory://')],
] as const)('operação real em %s', (_, abrir) => {
  beforeEach(async () => {
    b = await abrir()
    agora = T0
    op = new OperacaoReal(b, () => agora)
  }, 30_000)

  it('começa vazia, com a divisão publicada', async () => {
    const o = await ver()
    expect(o.simulado).toBe(false)
    expect(o.unidades).toHaveLength(6)
    expect(o.unidades.every(u => u.t === 0)).toBe(true)
    expect(o.unidades[0]).toMatchObject({ silos: 49, cap: 350_000 })
    expect(o.frota).toEqual([])
  })
  it('leva o caminhão da fila ao silo com o peso da balança e sobrevive a um reinício', async () => {
    await faz(estoque('A1', 'soja', 1000))
    await faz(chegar('ABC1D23', 32))
    const [c] = (await ver()).unidade.fila
    await faz({ tipo: 'descarregar', unidade: pf, carga: c.id, silo: 'A1' })
    expect((await ver()).unidade.baterias[0].entrada?.destino).toBe('A1')
    expect((await silo('A1')).t).toBe(1000)
    await faz({ tipo: 'concluir', unidade: pf, bateria: 'A', lado: 'entrada', t: 31.5, umidade: 13 })
    op = new OperacaoReal(b, () => agora)
    const o = await ver()
    expect(o.unidade.silos[0]).toMatchObject({ t: 1031.5, produto: 'soja', umidade: 13 })
    expect(o.unidade.fila).toEqual([])
    expect(o.unidades[0].entrada).toBe(31.5)
    const m = await b.todos<{ tipo: string; veiculo: string }>('movimentos')
    expect(m.map(x => x.tipo).sort()).toEqual(['ajuste', 'entrada'])
    expect(m.some(x => x.veiculo === 'ABC1D23')).toBe(true)
    agora += 24 * 3_600_000
    expect((await ver()).unidades[0].entrada).toBe(0)
  })
  it('recusa mistura, excesso, saldo negativo e lançamento repetido', async () => {
    await faz(estoque('A1', 'milho', 1000))
    await faz(estoque('A2', 'soja', 6990))
    await faz(chegar('AAA0001'))
    const [c] = (await ver()).unidade.fila,
      desc = (silo: string): Comando => ({ tipo: 'descarregar', unidade: pf, carga: c.id, silo })
    expect(await nega(desc('A1'))).toMatch(/não se misturam/)
    expect(await nega(desc('A2'))).toMatch(/Não cabe/)
    expect(await nega(estoque('A3', 'ureia', 10))).toMatch(/grão e fertilizante/)
    expect((await silo('A3')).t).toBe(0)
    expect(await nega(chegar('AAA0001'))).toMatch(/já está na fila/)
    expect(await nega({ tipo: 'expedir', unidade: pf, silo: 'A1', modal: 'caminhao', t: 2000 })).toMatch(/tem 1\.000 t/)
    // Dois pedidos ao mesmo tempo para a mesma carga: só um vale.
    const r = await Promise.all([op.comandar(desc('A3'), 'x'), op.comandar(desc('A4'), 'y')])
    expect(r.filter(x => 'feito' in x)).toHaveLength(1)
  })
  it('expede, dá baixa e esvazia o silo', async () => {
    await faz(estoque('A1', 'soja', 100))
    await faz({ tipo: 'expedir', unidade: pf, silo: 'A1', modal: 'trem', t: 100 })
    await faz({ tipo: 'desistir', unidade: pf, bateria: 'A', lado: 'saida' })
    expect((await silo('A1')).t).toBe(100)
    await faz({ tipo: 'expedir', unidade: pf, silo: 'A1', modal: 'trem', t: 100 })
    await faz({ tipo: 'concluir', unidade: pf, bateria: 'A', lado: 'saida', t: 100 })
    expect(await silo('A1')).toMatchObject({ t: 0, produto: null })
    expect((await ver()).unidades[0].saida).toBe(100)
  })
  it('guarda leituras, avisa do ponto quente e cobra leitura atrasada', async () => {
    await faz(estoque('A1', 'soja', 2000))
    expect((await ver()).alertas).toMatchObject([{ nivel: 'aviso', silo: 'A1' }])
    expect(await nega({ tipo: 'ler', unidade: pf, silo: 'A2', temp: linha(20) })).toMatch(/sem grão/)
    await faz({ tipo: 'ler', unidade: pf, silo: 'A1', temp: [...linha(20), ...linha(20, 31), ...linha(20)] })
    const o = await ver()
    expect(o.abertos[0]).toMatchObject({ max: 31, cabo: 3, nivel: 1, estado: 'quente' })
    expect(o.alertas).toMatchObject([{ nivel: 'grave', acao: 'aerar' }])
    await faz({ tipo: 'aerar', unidade: pf, silo: 'A1', liga: true })
    agora += 4 * 24 * 3_600_000
    expect((await ver()).alertas.some(a => a.titulo === 'Temperatura sem leitura')).toBe(true)
    await faz({ tipo: 'ler', unidade: pf, silo: 'A1', temp: linha(18) })
    const d = await ver()
    expect(d.alertas).toEqual([])
    expect(d.abertos[0].historico).toHaveLength(2)
  })
  it('acompanha a viagem, encaixa o rastreador na rota e entrega na outra unidade', async () => {
    await faz({ tipo: 'viajar', unidade: pf, para: 'rio-grande', placa: 'FRO0001', produto: 'soja', t: 38, umidade: 13 })
    const v = (await ver()).frota[0]
    expect(v).toMatchObject({ nome: 'FRO0001', p: 0, estado: 'estrada', gps: false })
    agora += 2 * 3_600_000
    expect((await ver()).frota[0].p).toBeCloseTo(110 / v.km, 2)
    // Cachoeira do Sul fica no meio do caminho; Rio Grande, no fim.
    expect(await op.receberPosicao('FRO0001', -52.1, -32.03)).toHaveProperty('feito')
    expect((await ver()).frota[0]).toMatchObject({ gps: true })
    expect((await ver()).frota[0].p).toBeGreaterThan(0.9)
    expect(await nega({ tipo: 'viagem', unidade: pf, id: v.id, estado: 'patio' })).toMatch(/Rio Grande/)
    await faz({ tipo: 'viagem', unidade: 'rio-grande', id: v.id, estado: 'patio' })
    expect((await ver('rio-grande')).unidade.fila).toMatchObject([{ frota: 'FRO0001', t: 38 }])
    expect(await op.receberPosicao('FRO0001', -52, -32)).toHaveProperty('erro')
  })
  it('redesenha os silos sem perder estoque', async () => {
    await faz(estoque('A2', 'soja', 500))
    const nova = (n: number, cap: number) => planta.parse([{ id: 'A', nome: 'Pátio', construcao: 'metalico', n, cap }])
    expect(await op.redesenhar(pf, nova(1, 900), 'x')).toHaveProperty('erro')
    expect(await op.redesenhar(pf, nova(3, 400), 'x')).toHaveProperty('erro')
    expect(await op.redesenhar(pf, nova(3, 900), 'x')).toHaveProperty('feito')
    const o = await ver()
    expect(o.unidade.silos.map(s => [s.id, s.t, s.cap])).toEqual([['A1', 0, 900], ['A2', 500, 900], ['A3', 0, 900]])
  })
  it('se o banco falha, a memória não fica com o que não foi gravado', async () => {
    await faz(estoque('A1', 'soja', 100))
    const lote = b.lote.bind(b)
    b.lote = () => Promise.reject(new Error('caiu'))
    await expect(op.comandar(estoque('A1', 'soja', 900), 'x')).rejects.toThrow('caiu')
    b.lote = lote
    expect((await silo('A1')).t).toBe(100)
  })
})

it('protege a escolha dos dados, a chave dos sensores e a planilha', async () => {
  const b = new BancoMemoria(),
    app = criarApp(b, { limites: false }),
    senha = 'senha-de-teste-1',
    cookie: Record<string, string> = {},
    pede = (m: string, url: string, corpo?: object, h: Record<string, string> = {}) => app.request(`/api${url}`, { method: m, headers: { 'content-type': 'application/json', ...h }, body: corpo && JSON.stringify(corpo) })
  for (const papel of ['admin', 'operador', 'comercial'] as const) {
    await criarUsuario(b, { nome: papel, email: `${papel}@teste.com`, papel, unidade: papel === 'operador' ? 'bage' : undefined, senha })
    cookie[papel] = (await pede('POST', '/entrar', { email: `${papel}@teste.com`, senha })).headers.get('set-cookie')!.split(';')[0]
  }
  const c = (p: string) => ({ cookie: cookie[p] })
  for (const p of ['operador', 'comercial']) {
    expect((await pede('GET', '/painel/dados', undefined, c(p))).status).toBe(403)
    expect((await pede('PUT', '/painel/dados/modo', { modo: 'real' }, c(p))).status).toBe(403)
    expect((await pede('POST', '/painel/dados/chave', {}, c(p))).status).toBe(403)
  }
  expect((await (await pede('GET', '/painel/operacao', undefined, c('admin'))).json()).escolher).toBe(true)
  expect((await (await pede('GET', '/painel/operacao', undefined, c('operador'))).json()).escolher).toBe(false)
  expect((await pede('PUT', '/painel/dados/modo', { modo: 'real' }, c('admin'))).status).toBe(200)
  const o = await (await pede('GET', '/painel/operacao', undefined, c('admin'))).json()
  expect([o.simulado, o.escolher]).toEqual([false, undefined])
  expect((await pede('POST', '/painel/operacao', { tipo: 'chegar', unidade: 'passo-fundo', placa: 'AAA', produto: 'soja', t: 30, umidade: 13 }, c('operador'))).status).toBe(403)
  for (const u of ['bage', 'passo-fundo']) expect((await pede('POST', '/painel/operacao', { tipo: 'estoque', unidade: u, silos: [{ id: 'A1', produto: 'soja', t: 500, umidade: 13 }] }, c('admin'))).status).toBe(200)

  const temp = linha(20),
    manda = (k: string) => pede('POST', '/sensores/temperatura', { unidade: 'bage', silo: 'A1', temp }, { authorization: `Bearer ${k}` })
  expect((await manda('')).status).toBe(401)
  const { chave } = await (await pede('POST', '/painel/dados/chave', {}, c('admin'))).json()
  expect((await manda('errada')).status).toBe(401)
  expect((await manda(chave)).status).toBe(200)
  expect(JSON.stringify(await b.todos('config'))).not.toContain(chave)
  expect((await (await pede('GET', '/painel/operacao?u=bage&b=A&s=A1', undefined, c('admin'))).json()).abertos[0].temp).toEqual(temp)
  await pede('DELETE', '/painel/dados/chave', undefined, c('admin'))
  expect((await manda(chave)).status).toBe(401)

  expect((await pede('GET', '/painel/movimentos', undefined, c('comercial'))).status).toBe(403)
  expect(await (await pede('GET', '/painel/movimentos', undefined, c('admin'))).text()).toContain('Passo Fundo')
  const csv = await (await pede('GET', '/painel/movimentos', undefined, c('operador'))).text()
  expect(csv).toContain('Bagé')
  expect(csv).not.toContain('Passo Fundo')
}, 30_000)

it('deixa cada pessoa trocar a própria senha e derruba os outros aparelhos', async () => {
  const b = new BancoMemoria(),
    app = criarApp(b, { limites: false }),
    pede = (m: string, url: string, corpo?: object, cookie = '') => app.request(`/api${url}`, { method: m, headers: { 'content-type': 'application/json', cookie }, body: corpo && JSON.stringify(corpo) }),
    entra = async (senha: string) => (await pede('POST', '/entrar', { email: 'a@teste.com', senha })).headers.get('set-cookie')?.split(';')[0]
  await criarUsuario(b, { nome: 'Ana', email: 'a@teste.com', papel: 'rh', senha: 'senha-antiga-1' })
  const um = await entra('senha-antiga-1'),
    dois = await entra('senha-antiga-1')
  expect((await pede('PUT', '/painel/senha', { atual: 'errada', nova: 'senha-nova-123' }, um)).status).toBe(422)
  expect((await pede('PUT', '/painel/senha', { atual: 'senha-antiga-1', nova: 'curta' }, um)).status).toBe(422)
  expect((await pede('PUT', '/painel/senha', { atual: 'senha-antiga-1', nova: 'senha-nova-123' }, um)).status).toBe(200)
  expect((await pede('GET', '/painel/eu', undefined, um)).status).toBe(200)
  expect((await pede('GET', '/painel/eu', undefined, dois)).status).toBe(401)
  expect(await entra('senha-antiga-1')).toBeUndefined()
  expect(await entra('senha-nova-123')).toBeTruthy()
}, 30_000)
