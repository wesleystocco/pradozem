/** Contas do mapa: projeção, busca de rotas e comparação entre modais. Sem three.js, para valer também no servidor. */
import caixa from '../dados/caixa.json'
import dadosRotas from '../dados/rotas.json'

export type ModalRota = 'rodovia' | 'ferrovia' | 'hidrovia'
export interface Rota {
  de: string
  para: string
  modal: ModalRota
  km: number
  vias: string[]
  linha: [number, number][]
}
const ROTAS = dadosRotas as unknown as Rota[]

const my = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))
const N = my(caixa.norte),
  S = my(caixa.sul)
/** Longitude e latitude para 0..1 dentro da caixa do mapa. */
export const uv = (lon: number, lat: number): [number, number] => [(lon - caixa.o) / (caixa.l - caixa.o), (N - my(lat)) / (N - S)]

export function acharRota(de: string, para: string, modal: ModalRota): Rota | null {
  const d = ROTAS.find(r => r.modal === modal && r.de === de && r.para === para)
  if (d) return d
  const i = ROTAS.find(r => r.modal === modal && r.de === para && r.para === de)
  return i ? { ...i, de, para, linha: [...i.linha].reverse() } : null
}
export const modaisEntre = (de: string, para: string) => (['rodovia', 'ferrovia', 'hidrovia'] as const).filter(m => acharRota(de, para, m))
export const rotasDe = (slug: string) => ROTAS.filter(r => r.de === slug || r.para === slug)
export const todasRotas = () => ROTAS

/**
 * Referências de carga líquida por veículo e velocidade média porta a porta.
 * Servem para comparar modais; o orçamento usa a composição real da carga.
 */
export const VEICULOS = {
  carreta: { nome: 'Carreta', plural: 'carretas', t: 32, modal: 'rodovia', kmh: 55 },
  bitrem: { nome: 'Bitrem', plural: 'bitrens', t: 38, modal: 'rodovia', kmh: 55 },
  rodotrem: { nome: 'Rodotrem', plural: 'rodotrens', t: 50, modal: 'rodovia', kmh: 52 },
  vagao: { nome: 'Vagão', plural: 'vagões', t: 60, modal: 'ferrovia', kmh: 18 },
  barcaca: { nome: 'Barcaça', plural: 'barcaças', t: 2500, modal: 'hidrovia', kmh: 11 },
} as const
export type Veiculo = keyof typeof VEICULOS
export const viagens = (t: number, v: Veiculo) => Math.max(1, Math.ceil(t / VEICULOS[v].t))
export const horas = (km: number, v: Veiculo) => km / VEICULOS[v].kmh
export const emHoras = (h: number) => {
  if (h >= 36) return `${Math.round(h / 24)} dias`
  const i = Math.floor(h),
    m = Math.round(((h - i) * 60) / 10) * 10
  return m === 60 ? `${i + 1} h` : !i ? `${m || 5} min` : m ? `${i} h ${m} min` : `${i} h`
}

/** Moldura da imagem do estado, em milésimos da caixa do mapa. */
export const QUADRO = { x: 14.5, y: -2.7, l: 965.5, a: 938.6 }
/** Longitude e latitude para posição percentual sobre a imagem do estado. */
export function naImagem(lon: number, lat: number): [number, number] {
  const [u, v] = uv(lon, lat)
  return [((u * 1000 - QUADRO.x) / QUADRO.l) * 100, ((v * 1000 - QUADRO.y) / QUADRO.a) * 100]
}
export const tracado = (l: [number, number][]) => l.map(([a, b], i) => `${i ? 'L' : 'M'}${uv(a, b).map(x => (x * 1000).toFixed(1)).join(' ')}`).join('')
/** Ponto a uma fração do caminho, medida pela distância percorrida. */
export function noCaminho(l: [number, number][], p: number): [number, number] {
  const d = l.map(([a, b]) => uv(a, b)),
    seg = d.slice(1).map((q, i) => Math.hypot(q[0] - d[i][0], q[1] - d[i][1]))
  let falta = seg.reduce((s, x) => s + x, 0) * Math.max(0, Math.min(1, p))
  for (let i = 0; i < seg.length; i++) {
    if (falta <= seg[i] && seg[i] > 0) {
      const k = falta / seg[i]
      return [l[i][0] + (l[i + 1][0] - l[i][0]) * k, l[i][1] + (l[i + 1][1] - l[i][1]) * k]
    }
    falta -= seg[i]
  }
  return l.at(-1)!
}

/** O inverso: fração do caminho mais próxima de um ponto. */
export function maisPerto(l: [number, number][], ponto: [number, number]): number {
  const d = l.map(([a, b]) => uv(a, b)),
    q = uv(...ponto)
  let total = 0,
    melhor = 0,
    menor = Infinity
  for (let i = 1; i < d.length; i++) {
    const [ax, ay] = d[i - 1],
      vx = d[i][0] - ax,
      vy = d[i][1] - ay,
      n = Math.hypot(vx, vy)
    if (!n) continue
    const k = Math.max(0, Math.min(1, ((q[0] - ax) * vx + (q[1] - ay) * vy) / (n * n))),
      dist = Math.hypot(ax + vx * k - q[0], ay + vy * k - q[1])
    if (dist < menor) {
      menor = dist
      melhor = total + n * k
    }
    total += n
  }
  return total ? melhor / total : 0
}
