/** Mapa do estado em relevo: uma imagem leve com rotas em SVG e marcadores que são botões de verdade. */
import type { ReactNode } from 'react'
import { DEMO, midia } from '../ambiente.ts'
import { cx } from '../comp/base.tsx'
import { naImagem, QUADRO, type Rota, tracado } from './geo.ts'

export interface Marca {
  slug: string
  nome: string
  coord: [number, number]
  matriz?: boolean
  /** Texto pequeno ao lado do nome. */
  nota?: string
  tom?: 'grave' | 'atencao'
  apagada?: boolean
}
/** Lado em que o nome cabe sem cobrir as rotas. */
const LADO: Record<string, string> = { 'passo-fundo': 'c', 'lagoa-vermelha': 'b', 'cruz-alta': 'e', 'cachoeira-do-sul': 'd', bage: 'e', 'rio-grande': 'd' }

export function MapaRS({ marcas, escolhidas = [], escolher, rotas = [], ativa, children, className }: { marcas: Marca[]; escolhidas?: string[]; escolher?: (slug: string) => void; rotas?: Rota[]; ativa?: Rota | null; children?: ReactNode; className?: string }) {
  return (
    <div className={cx('rs', className)}>
      <img src={midia('mapa/rs.webp')} srcSet={DEMO ? undefined : `${midia('mapa/rs-m.webp')} 900w, ${midia('mapa/rs.webp')} 1800w`} sizes="(max-width: 820px) 100vw, 820px" width={1800} height={1750} alt="" decoding="async" />
      <svg viewBox={`${QUADRO.x} ${QUADRO.y} ${QUADRO.l} ${QUADRO.a}`} aria-hidden="true">
        {rotas.map(r => (
          <path key={r.de + r.para + r.modal} d={tracado(r.linha)} className="rs-rota" />
        ))}
        {ativa && (
          <g key={ativa.de + ativa.para + ativa.modal}>
            <path d={tracado(ativa.linha)} className="rs-fundo" />
            <path d={tracado(ativa.linha)} pathLength={1} className="rs-ativa" />
          </g>
        )}
      </svg>
      {children}
      {marcas.map(m => {
        const [x, y] = naImagem(...m.coord),
          sel = escolhidas.includes(m.slug)
        return (
          <button key={m.slug} type="button" className={cx('rs-marca', `lado-${LADO[m.slug] ?? 'd'}`, m.matriz && 'sede', m.tom, m.apagada && 'apagada')} style={{ left: `${x}%`, top: `${y}%` }} aria-pressed={sel} onClick={() => escolher?.(m.slug)}>
            <i aria-hidden="true" />
            <span>
              {m.nome}
              {m.nota && <small>{m.nota}</small>}
            </span>
          </button>
        )
      })}
    </div>
  )
}
