/** Servidor: API, site pronto em HTML e cabeçalhos de segurança. */
import { existsSync, readFileSync } from 'node:fs'
import { serve } from '@hono/node-server'
import { getConnInfo } from '@hono/node-server/conninfo'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from 'hono'
import { compress } from 'hono/compress'
import { secureHeaders } from 'hono/secure-headers'
import { criarApp, criarUsuario, limparVencidos, semear } from './app.ts'
import { criarAviso } from './avisar.ts'
import { type Banco, BancoMemoria } from './banco.ts'
import { BancoPostgres } from './postgres.ts'

const e = process.env,
  producao = e.NODE_ENV === 'production',
  porta = Number(e.PORT ?? 8787),
  /** O site só pede para aparecer no Google depois que a empresa liberar. */
  publico = e.PUBLICO === '1',
  /** Sem DATABASE_URL nem DADOS, o disco do servidor some a cada publicação. */
  semBanco = producao && !e.DATABASE_URL && !e.DADOS,
  banco: Banco = semBanco ? new BancoMemoria() : await BancoPostgres.abrir()
if (semBanco) console.warn('Sem DATABASE_URL: o site abre, mas painel e envios ficam fechados.')

await semear(banco)
if (!semBanco && e.ADMIN_EMAIL && e.ADMIN_SENHA && !(await banco.todos('usuarios', 1)).length) {
  await criarUsuario(banco, { nome: 'Administração', email: e.ADMIN_EMAIL, papel: 'admin', senha: e.ADMIN_SENHA })
  console.log('Primeiro acesso ao painel criado. Já pode remover ADMIN_SENHA do ambiente.')
}
const DIAS = Number(e.GUARDA_CURRICULOS_DIAS ?? 365),
  faxina = () => limparVencidos(banco, DIAS).catch(x => console.error('Limpeza de currículos falhou:', x))
await faxina()
setInterval(faxina, 86_400_000).unref()

const app = new Hono()
app.use(
  '*',
  secureHeaders({
    contentSecurityPolicy: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:', 'blob:', 'https://i.ytimg.com'],
      frameSrc: ['https://www.youtube-nocookie.com'],
      connectSrc: ["'self'", 'blob:'],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
    },
    referrerPolicy: 'strict-origin-when-cross-origin',
    strictTransportSecurity: producao ? 'max-age=31536000' : false,
    crossOriginEmbedderPolicy: false,
  }),
)
app.use('*', async (c, prox) => {
  await prox()
  if (!publico || c.req.path.startsWith('/painel')) c.header('X-Robots-Tag', 'noindex, nofollow')
})
app.use('*', compress())
app.route(
  '/',
  criarApp(banco, {
    avisar: criarAviso(e),
    seguro: producao,
    semBanco,
    // Atrás de proxy, vale o último endereço acrescentado por ele.
    ip: c => (e.PROXY === '1' && c.req.header('x-forwarded-for')?.split(',').at(-1)?.trim()) || getConnInfo(c).remote.address || 'local',
  }),
)
if (!publico) app.get('/robots.txt', c => c.text('User-agent: *\nDisallow: /\n'))
const RAIZ = './dist/web'
if (existsSync(RAIZ)) {
  app.use('/assets/*', async (c, prox) => {
    await prox()
    if (c.res.ok) c.header('Cache-Control', 'public, max-age=31536000, immutable')
  })
  app.use('*', serveStatic({ root: RAIZ, rewriteRequestPath: p => (/\.\w+$/.test(p) || p === '/' ? p : `${p.replace(/\/$/, '')}.html`) }))
  const casca = readFileSync(`${RAIZ}/casca.html`, 'utf8'),
    nada = readFileSync(`${RAIZ}/404.html`, 'utf8')
  // Painel e vagas publicadas depois da última montagem abrem pela casca do site.
  app.get('/painel/*', c => c.html(casca))
  app.get('/painel', c => c.html(casca))
  app.get('/trabalhe-conosco/:id', c => c.html(casca))
  app.notFound(c => (c.req.path.startsWith('/api') ? c.json({ erro: 'Não encontrado.' }, 404) : c.html(nada, 404)))
}
const s = serve({ fetch: app.fetch, port: porta }, i => console.log(`Pradozem em http://localhost:${i.port}`))
for (const sinal of ['SIGINT', 'SIGTERM'] as const)
  process.on(sinal, () => {
    s.close()
    void Promise.resolve(banco instanceof BancoPostgres && banco.fechar()).then(() => process.exit(0))
  })
