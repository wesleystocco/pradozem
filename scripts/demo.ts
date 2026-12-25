/** Junta as fotos e mapas ao HTML único da demonstração. */
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'

const PUB = 'web/public',
  uri = (p: string) => `data:${p.endsWith('.avif') ? 'image/avif' : p.endsWith('.webp') ? 'image/webp' : p.endsWith('.svg') ? 'image/svg+xml' : 'image/png'};base64,${readFileSync(`${PUB}/${p}`).toString('base64')}`,
  todas = [...readdirSync(`${PUB}/fotos`).map(f => `fotos/${f}`), ...readdirSync(`${PUB}/mapa`).map(f => `mapa/${f}`)],
  maior = new Map<string, number>()
for (const f of todas) {
  const m = f.match(/^(.*)-(\d+)\.avif$/)
  if (m) maior.set(m[1], Math.max(maior.get(m[1]) ?? 0, +m[2]))
}
const midia: Record<string, string> = {}
for (const f of todas) {
  const m = f.match(/^(.*)-(\d+)\.avif$/)
  // Das fotos com vários tamanhos vai só a maior; das demais, o arquivo que o site pede.
  if (m ? maior.get(m[1]) === +m[2] : /grao-|^mapa\/rs\.webp/.test(f)) midia[f] = uri(f)
}
const arq = 'dist-demo/index.html'
let h = readFileSync(arq, 'utf8')
h = h
  .replace(/<!--cabeca-->[\s\S]*<!--\/cabeca-->/, '<title>Pradozem: demonstração do novo site</title>\n<meta name="robots" content="noindex" />')
  .replace(/href="[^"]*simbolo\.svg"/, () => `href="${uri('marca/simbolo.svg')}"`)
  .replace('<head>', () => `<head>\n<script>window.__MIDIA=${JSON.stringify(midia)}</script>`)
writeFileSync(arq, h)
console.log(`${Object.keys(midia).length} arquivos embutidos, ${(statSync(arq).size / 1e6).toFixed(1)} MB`)
