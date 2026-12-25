/** Gera um HTML pronto por página pública, com título, descrição, dados estruturados, sitemap e robots. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import type { Unidade } from '../shared/unidades.ts'

const SAIDA = 'dist/web',
  SITE = (process.env.SITE_URL ?? process.env.RENDER_EXTERNAL_URL ?? 'https://www.pradozem.com.br').replace(/\/$/, ''),
  // O módulo só existe depois do `vite build --ssr`.
  { montar, PAGINAS, UNIDADES } = (await import(new URL('../dist/ssr/ssr.js', import.meta.url).href)) as typeof import('../web/src/ssr.tsx'),
  molde = readFileSync(`${SAIDA}/index.html`, 'utf8'),
  esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

const EMPRESA = {
  '@type': 'Organization',
  '@id': `${SITE}/#empresa`,
  name: 'Pradozem',
  url: SITE,
  logo: `${SITE}/marca/pradozem.svg`,
  image: `${SITE}/fotos/complexo.webp`,
  foundingDate: '1966',
  description: 'Armazenagem, movimentação e transporte de grãos no Rio Grande do Sul.',
  areaServed: 'Rio Grande do Sul',
}
const local = (u: Unidade) => ({
  '@type': 'LocalBusiness',
  '@id': `${SITE}/unidades/${u.slug}#unidade`,
  name: `Pradozem ${u.nome}`,
  url: `${SITE}/unidades/${u.slug}`,
  image: `${SITE}/fotos/u-${u.slug}.webp`,
  telephone: u.telefones[0],
  email: u.email,
  address: { '@type': 'PostalAddress', streetAddress: u.endereco, addressLocality: u.nome, addressRegion: 'RS', addressCountry: 'BR' },
  geo: { '@type': 'GeoCoordinates', longitude: u.coord[0], latitude: u.coord[1] },
  parentOrganization: { '@id': `${SITE}/#empresa` },
})

const cabeca = (p: (typeof PAGINAS)[number], extra = '') => {
  const url = `${SITE}${p.rota === '/' ? '/' : p.rota}`,
    u = UNIDADES.find(u => p.rota === `/unidades/${u.slug}`),
    foto = `${SITE}/fotos/${u ? `u-${u.slug}.webp` : 'complexo.webp'}`,
    dados = { '@context': 'https://schema.org', '@graph': [EMPRESA, ...(u ? [local(u)] : p.rota === '/unidades' ? UNIDADES.map(local) : [])] }
  return [
    `<title>${esc(p.titulo)}</title>`,
    `<meta name="description" content="${esc(p.descricao)}" />`,
    ...(p.indexar === false ? ['<meta name="robots" content="noindex" />'] : [`<link rel="canonical" href="${url}" />`]),
    `<meta property="og:type" content="website" /><meta property="og:locale" content="pt_BR" /><meta property="og:site_name" content="Pradozem" />`,
    `<meta property="og:title" content="${esc(p.titulo)}" /><meta property="og:description" content="${esc(p.descricao)}" /><meta property="og:url" content="${url}" /><meta property="og:image" content="${foto}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    `<script type="application/ld+json">${JSON.stringify(dados).replace(/</g, '\\u003c')}</script>`,
    extra,
  ].join('\n    ')
}
const pagina = (head: string, corpo: string) =>
    // Funções no replace: o texto pode conter "$".
    molde.replace(/<!--cabeca-->[\s\S]*<!--\/cabeca-->/, () => head).replace('<!--corpo-->', () => corpo),
  gravar = (arq: string, s: string) => {
    mkdirSync(dirname(`${SAIDA}/${arq}`), { recursive: true })
    writeFileSync(`${SAIDA}/${arq}`, s)
  },
  simples = (titulo: string) => `<title>${titulo}</title>\n    <meta name="robots" content="noindex" />`

const preparar = '<link rel="preload" as="image" type="image/avif" imagesrcset="/fotos/complexo-960.avif 960w, /fotos/complexo-1600.avif 1600w, /fotos/complexo-2400.avif 2400w" imagesizes="100vw" fetchpriority="high" />'
gravar('casca.html', pagina(simples('Pradozem'), ''))
gravar('404.html', pagina(simples('Página não encontrada | Pradozem'), montar('/nao-existe')))
for (const p of PAGINAS) {
  const inicio = p.rota === '/'
  gravar(inicio ? 'index.html' : `${p.rota.slice(1)}.html`, pagina(cabeca(p, inicio ? preparar : ''), montar(p.rota)))
  const u = p.rota.match(/^\/unidades\/(.+)/)
  if (u && !existsSync(`${SAIDA}/fotos/u-${u[1]}.webp`)) throw new Error(`Falta a foto da unidade ${u[1]}`)
}
const publicas = PAGINAS.filter(p => p.indexar !== false)
gravar('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${publicas.map(p => `  <url><loc>${SITE}${p.rota}</loc></url>`).join('\n')}\n</urlset>\n`)
gravar('robots.txt', `User-agent: *\nDisallow: /painel\nDisallow: /api\n\nSitemap: ${SITE}/sitemap.xml\n`)
console.log(`${PAGINAS.length} páginas prontas, ${publicas.length} no sitemap`)
