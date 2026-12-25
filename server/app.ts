/** API do site e do painel. Não depende do Node: roda igual no servidor, nos testes e dentro da demonstração. */
import { type Context, Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import { z } from 'zod'
import { encaminharCotacao, encaminharMensagem } from '../shared/encaminhar.ts'
import {
  type Candidato,
  candidatura,
  config,
  CONFIG_INICIAL,
  type Config,
  cotacao,
  CURRICULO_MAX,
  errosPorCampo,
  type Lead,
  login,
  mensagem,
  mudaCandidato,
  mudaLead,
  pode,
  trocaSenha,
  type Recurso,
  unidade,
  type Usuario,
  usuarioNovo,
  vaga,
  type VagaSalva,
} from '../shared/esquemas.ts'
import { comando, leituraRemota, planta, posicaoRemota, PRODUTOS } from '../shared/operacao.ts'
import { UNIDADES, type Unidade } from '../shared/unidades.ts'
import type { Banco } from './banco.ts'
import { type Movimento, OperacaoReal } from './operacao/real.ts'
import { Simulador } from './operacao/simulador.ts'
import { conferirSenha, guardarSenha, novoToken, resumo } from './senha.ts'

type Guardado = Usuario & { senha: string }
type Vars = { usuario: Usuario; sessao: string }
export interface Opcoes {
  /** Avisa o setor depois que o pedido já está salvo. Devolve false se não houver canal configurado. */
  avisar?: (l: Lead) => Promise<boolean>
  /** Cookie só por HTTPS. */
  seguro?: boolean
  /** A demonstração roda no navegador, que não deixa ler cookies de respostas criadas na página. */
  tokenNoCorpo?: boolean
  ip?: (c: Context) => string
  limites?: boolean
  /** Produção sem banco ligado: o site abre, mas nada é aceito, porque se perderia. */
  semBanco?: boolean
  /** Dados de exemplo da operação. */
  exemplo?: Simulador
}
const COOKIE = 'pz_sessao'
const HORAS_SESSAO = 8

/** Assinatura do arquivo: a extensão sozinha não prova nada. */
function tipoCurriculo(b: Uint8Array, nome: string): 'pdf' | 'docx' | null {
  const n = nome.toLowerCase()
  if (n.endsWith('.pdf') && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return 'pdf'
  if (n.endsWith('.docx') && b[0] === 0x50 && b[1] === 0x4b && new TextDecoder('latin1').decode(b).includes('word/')) return 'docx'
  return null
}
const protocolo = () => {
  const l = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789',
    r = crypto.getRandomValues(new Uint8Array(6))
  return `PZ-${[...r].map(x => l[x % l.length]).join('')}`
}

export function criarApp(b: Banco, op: Opcoes = {}) {
  const app = new Hono<{ Variables: Vars }>().basePath('/api')
  const ip = op.ip ?? (() => 'local')

  // ---------- apoio ----------
  const baldes = new Map<string, number[]>()
  const passou = (chave: string, max: number, minutos: number) => {
    if (op.limites === false) return false
    const agora = Date.now(),
      l = (baldes.get(chave) ?? []).filter(t => agora - t < minutos * 60_000)
    if (baldes.size > 5000) baldes.clear()
    l.push(agora)
    baldes.set(chave, l)
    return l.length > max
  }
  const MUITO = { erro: 'Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.' }
  const ler = async <S extends z.ZodType>(c: Context, s: S): Promise<{ v: z.infer<S> } | { r: Response }> => {
    const j = await c.req.json().catch(() => null),
      r = s.safeParse(j)
    return r.success ? { v: r.data } : { r: c.json({ erro: 'Confira os campos marcados.', campos: errosPorCampo(r.error) }, 422) }
  }
  const registrar = (c: Context, acao: string, alvo: string) => b.criar('registro', { quem: (c.get('usuario') as Usuario | undefined)?.email ?? '-', acao, alvo })
  const lerConfig = async (): Promise<Config> => {
    const c = await b.um<Config>('config', 'site')
    return c ? config.parse(c) : CONFIG_INICIAL
  }
  const lerUnidades = async () => {
    const l = await b.todos<Unidade>('unidades')
    const ordem = (u: Unidade) => UNIDADES.findIndex(x => x.slug === u.slug)
    return l.length ? l.sort((x, y) => ordem(x) - ordem(y)) : UNIDADES
  }
  const entregar = async (dados: Omit<Lead, 'id' | 'criado' | 'mudado' | 'protocolo' | 'etapa' | 'nota' | 'aviso'>) => {
    // Primeiro grava; só depois avisa. Se o aviso falhar, o pedido continua no painel.
    const l = await b.criar<Omit<Lead, 'id' | 'criado' | 'mudado'>>('leads', { ...dados, protocolo: protocolo(), etapa: 'novo', nota: '', aviso: 'sem-canal' })
    if (op.avisar) {
      const aviso = await op.avisar(l as Lead).then(
        ok => (ok ? 'enviado' : 'sem-canal') as Lead['aviso'],
        e => (console.error('Aviso não enviado:', e), 'falhou') as Lead['aviso'],
      )
      if (aviso !== l.aviso) await b.mudar<Lead>('leads', l.id, { aviso })
    }
    return l.protocolo
  }

  app.use('*', async (c, prox) => {
    await prox()
    c.header('Cache-Control', 'no-store')
  })
  app.use('*', async (c, prox) => {
    if (op.semBanco && !['GET', 'HEAD'].includes(c.req.method)) return c.json({ erro: 'O envio pelo site ainda não está disponível. Fale com a unidade por telefone.' }, 503)
    await prox()
  })
  // Pedidos que mudam algo só valem vindos do próprio site.
  app.use('*', async (c, prox) => {
    if (!['GET', 'HEAD'].includes(c.req.method)) {
      const o = c.req.header('origin'),
        h = c.req.header('host')
      if (o && h && new URL(o).host !== h) return c.json({ erro: 'Origem não permitida.' }, 403)
    }
    await prox()
  })
  app.onError((e, c) => {
    console.error(e)
    return c.json({ erro: 'Algo falhou no servidor. Tente de novo em instantes.' }, 500)
  })
  app.notFound(c => c.json({ erro: 'Não encontrado.' }, 404))

  // ---------- público ----------
  app.get('/saude', c => c.json({ ok: true }))
  app.get('/site', async c => {
    const [u, v, cfg] = await Promise.all([lerUnidades(), b.todos<VagaSalva>('vagas'), lerConfig()])
    return c.json({ unidades: u.filter(x => x.ativo), vagas: v.filter(x => x.publicada), config: cfg })
  })
  app.post('/cotacoes', bodyLimit({ maxSize: 32 * 1024 }), async c => {
    if (passou(`f:${ip(c)}`, 6, 10)) return c.json(MUITO, 429)
    const r = await ler(c, cotacao)
    if ('r' in r) return r.r
    const { isca, ...v } = r.v
    if (isca) return c.json({ erro: 'Não foi possível enviar. Recarregue a página e tente de novo.' }, 422)
    const d = encaminharCotacao(v, await lerUnidades(), await lerConfig())
    return c.json({ protocolo: await entregar({ tipo: 'cotacao', cotacao: v, ...d }), setor: d.setor }, 201)
  })
  app.post('/mensagens', bodyLimit({ maxSize: 32 * 1024 }), async c => {
    if (passou(`f:${ip(c)}`, 6, 10)) return c.json(MUITO, 429)
    const r = await ler(c, mensagem)
    if ('r' in r) return r.r
    const { isca, ...v } = r.v
    if (isca) return c.json({ erro: 'Não foi possível enviar. Recarregue a página e tente de novo.' }, 422)
    const d = encaminharMensagem(v, await lerUnidades(), await lerConfig())
    return c.json({ protocolo: await entregar({ tipo: 'mensagem', mensagem: v, ...d }), setor: d.setor }, 201)
  })
  app.post('/candidaturas', bodyLimit({ maxSize: CURRICULO_MAX + 64 * 1024, onError: c => c.json({ erro: 'O currículo passa de 5 MB.', campos: { arquivo: 'Envie um arquivo de até 5 MB.' } }, 413) }), async c => {
    if (passou(`c:${ip(c)}`, 5, 30)) return c.json(MUITO, 429)
    const f = await c.req.formData().catch(() => null)
    let j: unknown = null
    try {
      j = JSON.parse(String(f?.get('dados')))
    } catch {}
    const r = candidatura.safeParse(j),
      arq = f?.get('arquivo'),
      campos = r.success ? {} : errosPorCampo(r.error)
    let tipo: 'pdf' | 'docx' | null = null,
      dados = new Uint8Array()
    if (!(arq instanceof File) || !arq.size) campos.arquivo = 'Anexe seu currículo em PDF ou DOCX.'
    else if (arq.size > CURRICULO_MAX) campos.arquivo = 'Envie um arquivo de até 5 MB.'
    else {
      dados = new Uint8Array(await arq.arrayBuffer())
      tipo = tipoCurriculo(dados, arq.name)
      if (!tipo) campos.arquivo = 'O arquivo precisa ser um PDF ou DOCX válido.'
    }
    if (!r.success || !tipo || !(arq instanceof File)) return c.json({ erro: 'Confira os campos marcados.', campos }, 422)
    const { isca, ...v } = r.data
    if (isca) return c.json({ erro: 'Não foi possível enviar. Recarregue a página e tente de novo.' }, 422)
    const alvo = v.vaga ? await b.um<VagaSalva>('vagas', v.vaga) : null
    if (v.vaga && !alvo?.publicada) return c.json({ erro: 'Esta vaga foi encerrada. Você pode enviar o currículo para o banco de talentos.' }, 409)
    const nome = arq.name.replace(/[^\p{L}\p{N}._ -]/gu, '').slice(-100) || `curriculo.${tipo}`,
      id = await b.guardar({ nome, tipo, dados }),
      p = protocolo()
    await b.criar<Omit<Candidato, 'id' | 'criado' | 'mudado'>>('candidatos', { ...v, protocolo: p, etapa: alvo ? 'novo' : 'banco', nota: '', vagaTitulo: alvo?.titulo ?? 'Banco de talentos', arquivo: { id, nome, tipo, tamanho: dados.length } })
    return c.json({ protocolo: p, setor: 'Recursos humanos' }, 201)
  })

  // ---------- sessão ----------
  const tokenDe = (c: Context) => (op.tokenNoCorpo ? c.req.header('x-sessao') : getCookie(c, COOKIE))
  const abrirSessao = async (c: Context) => {
    const t = tokenDe(c)
    if (!t) return null
    const id = await resumo(t),
      s = await b.um<{ usuario: string; ate: number }>('sessoes', id)
    if (!s) return null
    const u = s.ate > Date.now() ? await b.um<Guardado>('usuarios', s.usuario) : null
    if (!u) {
      await b.apagar('sessoes', id)
      return null
    }
    const { senha: _, ...publico } = u
    return { id, usuario: publico as Usuario }
  }
  app.post('/entrar', async c => {
    if (passou(`e:${ip(c)}`, 8, 15)) return c.json(MUITO, 429)
    const r = await ler(c, login)
    if ('r' in r) return r.r
    const u = (await b.todos<Guardado>('usuarios')).find(u => u.email === r.v.email)
    // Confere uma senha qualquer mesmo sem usuário, para o tempo de resposta não revelar quem existe.
    const ok = await conferirSenha(r.v.senha, u?.senha ?? `600000.${'00'.repeat(16)}.${'00'.repeat(32)}`)
    if (!u || !ok) return c.json({ erro: 'E-mail ou senha não conferem.' }, 401)
    const t = novoToken()
    for (const s of await b.todos<{ ate: number }>('sessoes')) if (s.ate < Date.now()) await b.apagar('sessoes', s.id)
    await b.criar('sessoes', { usuario: u.id, ate: Date.now() + HORAS_SESSAO * 3600_000 }, await resumo(t))
    if (!op.tokenNoCorpo) setCookie(c, COOKIE, t, { httpOnly: true, sameSite: 'Lax', secure: op.seguro ?? false, path: '/', maxAge: HORAS_SESSAO * 3600 })
    const { senha: _, ...usuario } = u
    return c.json({ usuario, token: op.tokenNoCorpo ? t : undefined })
  })
  app.post('/sair', async c => {
    const s = await abrirSessao(c)
    if (s) await b.apagar('sessoes', s.id)
    if (!op.tokenNoCorpo) deleteCookie(c, COOKIE, { path: '/' })
    return c.json({ ok: true })
  })

  // ---------- operação ----------
  type Chave = { resumo: string }
  const real = new OperacaoReal(b),
    modo = async () => (await b.um<{ modo: 'real' | 'exemplo' }>('config', 'operacao'))?.modo ?? null
  // Porta dos equipamentos: termometria e rastreadores. Só grava, nunca devolve dados da operação.
  const sensores = new Hono()
  sensores.use('*', async (c, prox) => {
    const t = c.req.header('authorization')?.replace(/^Bearer\s+/i, ''),
      k = t && (await b.um<Chave>('config', 'sensores'))
    if (!k || k.resumo !== (await resumo(t))) return passou(`s:${ip(c)}`, 20, 10) ? c.json(MUITO, 429) : c.json({ erro: 'Chave inválida.' }, 401)
    await prox()
  })
  sensores.post('/temperatura', bodyLimit({ maxSize: 16 * 1024 }), async c => {
    const r = await ler(c, leituraRemota)
    if ('r' in r) return r.r
    const x = await real.receberLeitura(r.v.unidade, r.v.silo, r.v.temp)
    return c.json(x, 'erro' in x ? 409 : 200)
  })
  sensores.post('/posicao', bodyLimit({ maxSize: 16 * 1024 }), async c => {
    const r = await ler(c, posicaoRemota)
    if ('r' in r) return r.r
    const x = await real.receberPosicao(r.v.placa, r.v.lon, r.v.lat)
    return c.json(x, 'erro' in x ? 409 : 200)
  })
  app.route('/sensores', sensores)

  // ---------- painel ----------
  const painel = new Hono<{ Variables: Vars }>()
  painel.use('*', async (c, prox) => {
    const s = await abrirSessao(c)
    if (!s) return c.json({ erro: 'Entre para continuar.' }, 401)
    c.set('usuario', s.usuario)
    c.set('sessao', s.id)
    await prox()
  })
  const so = (r: Recurso) => async (c: Context<{ Variables: Vars }>, prox: () => Promise<void>) => {
    if (!pode(c.get('usuario').papel, r)) return c.json({ erro: 'Seu perfil não tem acesso a esta área.' }, 403)
    await prox()
  }
  const NADA = { erro: 'Registro não encontrado.' }
  painel.get('/eu', c => c.json(c.get('usuario')))
  painel.put('/senha', async c => {
    if (passou(`p:${ip(c)}`, 8, 15)) return c.json(MUITO, 429)
    const r = await ler(c, trocaSenha)
    if ('r' in r) return r.r
    const eu = c.get('usuario'),
      u = await b.um<Guardado>('usuarios', eu.id)
    if (!u || !(await conferirSenha(r.v.atual, u.senha))) return c.json({ erro: 'A senha atual não confere.', campos: { atual: 'A senha atual não confere.' } }, 422)
    await b.mudar<Guardado>('usuarios', eu.id, { senha: await guardarSenha(r.v.nova) })
    // Quem estava com a senha antiga em outro aparelho precisa entrar de novo.
    for (const s of await b.todos<{ usuario: string }>('sessoes')) if (s.usuario === eu.id && s.id !== c.get('sessao')) await b.apagar('sessoes', s.id)
    await registrar(c, 'senha:', 'trocou a própria')
    return c.json({ ok: true })
  })

  // Operação: silos, temperatura, esteiras e caminhões. Quem é de uma unidade só vê e comanda a própria.
  const alcance = (u: Usuario) => (u.papel === 'operador' ? (u.unidade ?? '-') : null)
  let exemplo = op.exemplo
  painel.get('/operacao', so('operacao'), async c => {
    const m = await modo(),
      q = [c.req.query('u') ?? '', c.req.query('b') ?? '', c.req.query('s') ?? '', alcance(c.get('usuario'))] as const
    if (m === 'real') return c.json(await real.ver(...q))
    exemplo ??= new Simulador()
    exemplo.atualizar()
    return c.json({ ...exemplo.ver(...q), escolher: !m && pode(c.get('usuario').papel, 'dados') })
  })
  painel.post('/operacao', so('operacao'), async c => {
    const r = await ler(c, comando)
    if ('r' in r) return r.r
    const eu = c.get('usuario'),
      so = alcance(eu),
      m = await modo()
    if (so && r.v.unidade !== so) return c.json({ erro: 'Seu perfil não comanda esta unidade.' }, 403)
    exemplo ??= new Simulador()
    if (m !== 'real') exemplo.atualizar()
    const f = m === 'real' ? real : exemplo,
      x = await f.comandar(r.v, eu.nome)
    if ('erro' in x) return c.json({ erro: x.erro }, 409)
    await registrar(c, 'operação:', `${r.v.unidade}: ${x.feito}`)
    return c.json({ feito: x.feito, operacao: { ...(await f.ver(r.v.unidade, c.req.query('b') ?? '', c.req.query('s') ?? '', so)), escolher: !m && pode(eu.papel, 'dados') } })
  })

  painel.use('/dados/*', so('dados'))
  painel.get('/dados', so('dados'), async c => c.json({ modo: await modo(), plantas: await real.plantas(), chave: (await b.um<Chave>('config', 'sensores'))?.criado ?? null }))
  painel.put('/dados/modo', async c => {
    const r = await ler(c, z.object({ modo: z.enum(['real', 'exemplo']) }))
    if ('r' in r) return r.r
    await b.lote([{ c: 'config', id: 'operacao', dados: r.v }])
    await registrar(c, 'operação:', r.v.modo === 'real' ? 'passou a usar os dados da empresa' : 'passou a mostrar dados de exemplo')
    return c.json(r.v)
  })
  painel.put('/dados/planta/:slug', async c => {
    const r = await ler(c, planta)
    if ('r' in r) return r.r
    const x = await real.redesenhar(c.req.param('slug'), r.v, c.get('usuario').nome)
    if ('erro' in x) return c.json(x, 409)
    await registrar(c, 'operação:', `${c.req.param('slug')}: ${x.feito}`)
    return c.json(x)
  })
  // A chave aparece uma vez só; no banco fica apenas o resumo dela.
  painel.post('/dados/chave', async c => {
    const t = novoToken()
    await b.apagar('config', 'sensores')
    await b.criar<Chave>('config', { resumo: await resumo(t) }, 'sensores')
    await registrar(c, 'sensores:', 'gerou uma chave nova')
    return c.json({ chave: t }, 201)
  })
  painel.delete('/dados/chave', async c => {
    await b.apagar('config', 'sensores')
    await registrar(c, 'sensores:', 'cancelou a chave')
    return c.json({ ok: true })
  })
  painel.get('/movimentos', so('operacao'), async c => {
    const so = alcance(c.get('usuario')),
      l = (await b.todos<Movimento>('movimentos', 20_000)).filter(m => !so || m.unidade === so),
      n = (x: number) => String(Math.round(x * 100) / 100).replace('.', ','),
      // Texto que começa com sinal de fórmula não pode virar conta na planilha.
      cel = (x: string) => `"${(/^[=+\-@\t]/.test(x) ? `'${x}` : x).replace(/"/g, '""')}"`,
      linhas = l.map(m => [cel(new Date(m.quando).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' })), cel(UNIDADES.find(u => u.slug === m.unidade)?.nome ?? m.unidade), cel(m.silo), cel({ entrada: 'Entrada', saida: 'Saída', ajuste: 'Ajuste de saldo' }[m.tipo]), cel(m.produto ? PRODUTOS[m.produto].nome : ''), n(m.t), n(m.umidade), cel(m.veiculo), cel(m.quem)].join(';'))
    return c.body(`\uFEFF${['Data;Unidade;Silo;Movimento;Produto;Toneladas;Umidade (%);Veículo;Lançado por', ...linhas].join('\r\n')}`, 200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="movimentos-pradozem.csv"' })
  })

  painel.use('/leads/*', so('leads'))
  painel.get('/leads', so('leads'), async c => c.json(await b.todos<Lead>('leads')))
  painel.patch('/leads/:id', async c => {
    const r = await ler(c, mudaLead)
    if ('r' in r) return r.r
    const l = await b.mudar<Lead>('leads', c.req.param('id'), r.v)
    return l ? (await registrar(c, 'lead: mudou', l.protocolo), c.json(l)) : c.json(NADA, 404)
  })
  painel.delete('/leads/:id', async c => {
    const l = await b.um<Lead>('leads', c.req.param('id'))
    if (!l) return c.json(NADA, 404)
    await b.apagar('leads', l.id)
    await registrar(c, 'lead: apagou', l.protocolo)
    return c.json({ ok: true })
  })

  painel.use('/vagas/*', so('vagas'))
  painel.get('/vagas', so('vagas'), async c => c.json(await b.todos<VagaSalva>('vagas')))
  painel.post('/vagas', so('vagas'), async c => {
    const r = await ler(c, vaga)
    if ('r' in r) return r.r
    const v = await b.criar('vagas', r.v)
    await registrar(c, 'vaga: criou', v.titulo)
    return c.json(v, 201)
  })
  painel.put('/vagas/:id', async c => {
    const r = await ler(c, vaga)
    if ('r' in r) return r.r
    const v = await b.mudar('vagas', c.req.param('id'), r.v)
    return v ? (await registrar(c, 'vaga: mudou', r.v.titulo), c.json(v)) : c.json(NADA, 404)
  })
  painel.delete('/vagas/:id', async c => {
    const id = c.req.param('id')
    if (!(await b.apagar('vagas', id))) return c.json(NADA, 404)
    await registrar(c, 'vaga: apagou', id)
    return c.json({ ok: true })
  })

  painel.use('/candidatos/*', so('candidaturas'))
  painel.get('/candidatos', so('candidaturas'), async c => c.json(await b.todos<Candidato>('candidatos')))
  painel.patch('/candidatos/:id', async c => {
    const r = await ler(c, mudaCandidato)
    if ('r' in r) return r.r
    const x = await b.mudar<Candidato>('candidatos', c.req.param('id'), r.v)
    return x ? (await registrar(c, 'candidato: mudou', x.protocolo), c.json(x)) : c.json(NADA, 404)
  })
  painel.get('/candidatos/:id/curriculo', async c => {
    const x = await b.um<Candidato>('candidatos', c.req.param('id')),
      a = x && (await b.abrir(x.arquivo.id))
    if (!x || !a) return c.json(NADA, 404)
    await registrar(c, 'currículo: abriu', x.protocolo)
    return c.body(a.dados as Uint8Array<ArrayBuffer>, 200, {
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': `attachment; filename="curriculo.${x.arquivo.tipo}"; filename*=UTF-8''${encodeURIComponent(a.nome)}`,
      'X-Content-Type-Options': 'nosniff',
    })
  })
  painel.delete('/candidatos/:id', async c => {
    const x = await b.um<Candidato>('candidatos', c.req.param('id'))
    if (!x) return c.json(NADA, 404)
    await b.descartar(x.arquivo.id)
    await b.apagar('candidatos', x.id)
    await registrar(c, 'candidato: apagou com currículo', x.protocolo)
    return c.json({ ok: true })
  })

  painel.get('/unidades', so('unidades'), async c => c.json(await lerUnidades()))
  painel.put('/unidades/:slug', so('unidades'), async c => {
    const r = await ler(c, unidade),
      slug = c.req.param('slug')
    if ('r' in r) return r.r
    if (r.v.slug !== slug || !UNIDADES.some(u => u.slug === slug)) return c.json(NADA, 404)
    await semear(b)
    const u = await b.mudar('unidades', slug, r.v)
    await registrar(c, 'unidade: mudou', slug)
    return c.json(u)
  })
  painel.get('/config', so('config'), async c => c.json(await lerConfig()))
  painel.put('/config', so('config'), async c => {
    const r = await ler(c, config)
    if ('r' in r) return r.r
    const x = (await b.mudar('config', 'site', r.v)) ?? (await b.criar('config', r.v, 'site'))
    await registrar(c, 'configurações: mudou', 'site')
    return c.json(x)
  })

  painel.use('/usuarios/*', so('usuarios'))
  painel.get('/usuarios', so('usuarios'), async c => c.json((await b.todos<Guardado>('usuarios')).map(({ senha: _, ...u }) => u)))
  painel.post('/usuarios', so('usuarios'), async c => {
    const r = await ler(c, usuarioNovo)
    if ('r' in r) return r.r
    if ((await b.todos<Guardado>('usuarios')).some(u => u.email === r.v.email)) return c.json({ erro: 'Já existe uma pessoa com este e-mail.', campos: { email: 'E-mail já cadastrado.' } }, 409)
    const { senha: _, ...u } = await b.criar('usuarios', { ...r.v, senha: await guardarSenha(r.v.senha) })
    await registrar(c, 'usuário: criou', u.email)
    return c.json(u, 201)
  })
  painel.delete('/usuarios/:id', async c => {
    const id = c.req.param('id')
    if (id === c.get('usuario').id) return c.json({ erro: 'Você não pode remover o próprio acesso.' }, 409)
    if (!(await b.apagar('usuarios', id))) return c.json(NADA, 404)
    for (const s of await b.todos<{ usuario: string }>('sessoes')) if (s.usuario === id) await b.apagar('sessoes', s.id)
    await registrar(c, 'usuário: removeu', id)
    return c.json({ ok: true })
  })
  painel.get('/registro', so('usuarios'), async c => c.json(await b.todos('registro', 200)))

  app.route('/painel', painel)
  return app
}

/** Primeira execução: grava as unidades publicadas para o painel poder editá-las. */
export async function semear(b: Banco) {
  if ((await b.todos('unidades', 1)).length) return
  for (const u of [...UNIDADES].reverse()) await b.criar('unidades', u, u.slug)
}
export async function criarUsuario(b: Banco, u: { nome: string; email: string; papel: Usuario['papel']; unidade?: string; senha: string }) {
  const v = usuarioNovo.parse(u)
  return b.criar('usuarios', { ...v, senha: await guardarSenha(v.senha) })
}
/** Apaga candidaturas e currículos que passaram do prazo de guarda. */
export async function limparVencidos(b: Banco, dias: number) {
  const limite = Date.now() - dias * 86_400_000
  let n = 0
  for (const x of await b.todos<Candidato>('candidatos', 100_000))
    if (new Date(x.criado).getTime() < limite) {
      await b.descartar(x.arquivo.id)
      await b.apagar('candidatos', x.id)
      n++
    }
  return n
}
