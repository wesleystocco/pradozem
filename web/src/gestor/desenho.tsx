/** Peças desenhadas da planta: silo em corte, caminhão, vagão, barcaça, elevador e secador. */
import { ADUBOS, type Construcao, eGrao, type Modal, type Produto, PRODUTOS, type SiloAberto } from '../../../shared/operacao.ts'
import { midia } from '../ambiente.ts'
import { t0 } from '../comp/base.tsx'
import { GRAOS } from '../dados/graos.ts'
import { useCalor } from './calor.ts'

export type Lente = 'grao' | 'calor'
export interface Lugar {
  x: number
  y: number
  w: number
  h: number
}
const foto = (p: Produto) => midia(`fotos/${eGrao(p) ? GRAOS[p].foto : 'grao-adubo'}.webp`)

export function Tintas() {
  return (
    <defs>
      <linearGradient id="g-metal">
        <stop offset="0" stopColor="#5d6b6a" />
        <stop offset=".12" stopColor="#a9b6b4" />
        <stop offset=".34" stopColor="#eef4f2" />
        <stop offset=".62" stopColor="#b8c5c3" />
        <stop offset="1" stopColor="#53615f" />
      </linearGradient>
      <linearGradient id="g-telhado">
        <stop offset="0" stopColor="#7d8c8a" />
        <stop offset=".36" stopColor="#f6faf8" />
        <stop offset=".6" stopColor="#c3cfcc" />
        <stop offset="1" stopColor="#66757a" />
      </linearGradient>
      <linearGradient id="g-concreto">
        <stop offset="0" stopColor="#7f796a" />
        <stop offset=".3" stopColor="#efe9d8" />
        <stop offset=".65" stopColor="#cfc7b2" />
        <stop offset="1" stopColor="#757061" />
      </linearGradient>
      <linearGradient id="g-dentro" x2="0" y2="1">
        <stop offset="0" stopColor="#071f17" />
        <stop offset="1" stopColor="#12382b" />
      </linearGradient>
      <linearGradient id="g-volume">
        <stop offset="0" stopColor="#04150f" stopOpacity=".62" />
        <stop offset=".2" stopColor="#04150f" stopOpacity=".1" />
        <stop offset=".38" stopColor="#fff" stopOpacity=".2" />
        <stop offset=".6" stopColor="#04150f" stopOpacity="0" />
        <stop offset="1" stopColor="#04150f" stopOpacity=".6" />
      </linearGradient>
      <linearGradient id="g-verde" x2="0" y2="1">
        <stop offset="0" stopColor="#0f8a5a" />
        <stop offset="1" stopColor="#005f3a" />
      </linearGradient>
      <linearGradient id="g-chao" x2="0" y2="1">
        <stop offset="0" stopColor="#3c4a3f" />
        <stop offset="1" stopColor="#1c2a22" />
      </linearGradient>
      <pattern id="p-onda" width="6" height="4.4" patternUnits="userSpaceOnUse">
        <path d="M0 1.1H6" stroke="#fff" strokeOpacity=".2" strokeWidth=".9" />
        <path d="M0 3.3H6" stroke="#021a11" strokeOpacity=".26" strokeWidth=".9" />
      </pattern>
      {(Object.keys(PRODUTOS) as Produto[]).map(p => (
        <pattern key={p} id={`p-${p}`} width="86" height="86" patternUnits="userSpaceOnUse">
          <image href={foto(p)} width="86" height="86" preserveAspectRatio="xMidYMid slice" />
          {p in ADUBOS && <rect width="86" height="86" fill={PRODUTOS[p].cor} opacity=".55" />}
        </pattern>
      ))}
    </defs>
  )
}

/** Contorno do corpo por tipo de construção. */
function corpo(c: Construcao, { x, y, w, h }: Lugar) {
  const r = c === 'concreto' ? 3 : 2
  if (c === 'armazem') return `M${x} ${y + h}V${y + h * 0.42}Q${x + w / 2} ${y - h * 0.32} ${x + w} ${y + h * 0.42}V${y + h}Z`
  return `M${x} ${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h}H${x}Z`
}
/** Altura do grão dentro do corpo: do piso até perto do telhado. */
export const topoGrao = (s: SiloAberto, l: Lugar, c: Construcao) => l.y + l.h - (c === 'armazem' ? l.h * 0.66 : l.h - 5) * Math.min(1, s.t / s.cap)

export function SiloDesenho({ s, c, l, lente, sel, mudo, saindo, entrando, abrir }: { s: SiloAberto; c: Construcao; l: Lugar; lente: Lente; sel: boolean; mudo?: boolean; saindo?: boolean; entrando?: boolean; abrir?: () => void }) {
  const { x, y, w, h } = l,
    m = x + w / 2,
    calor = useCalor(lente === 'calor' ? s.temp : []),
    g = topoGrao(s, l, c),
    // O grão faz um monte quando entra e um funil quando sai.
    morro = Math.min(w * 0.13, (y + h - g) * 0.6) * (saindo ? -1 : 1),
    clip = `c-${s.bateria}${s.id}-${Math.round(x)}-${Math.round(w)}`,
    pct = Math.round((s.t / s.cap) * 100),
    nome = s.produto ? PRODUTOS[s.produto].nome : 'vazio',
    parede = c === 'concreto' ? 'url(#g-concreto)' : 'url(#g-metal)'
  return (
    <g
      className={`silo ${sel ? 'sel' : ''}`}
      {...(abrir && {
        role: 'button',
        tabIndex: 0,
        'aria-label': `Silo ${s.id}: ${nome}, ${pct}% cheio${s.max ? `, máxima de ${t0(s.max, 1)} graus` : ''}${s.estado === 'quente' ? ', ponto quente' : s.estado === 'atencao' ? ', esquentando' : ''}`,
        'aria-pressed': sel,
        onClick: abrir,
        onKeyDown: e => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), abrir()),
      })}
    >
      <clipPath id={clip}>
        <path d={corpo(c, l)} />
      </clipPath>
      <ellipse cx={m} cy={y + h + 2} rx={w * 0.58} ry={w * 0.07} fill="#02120c" opacity=".55" />
      {c === 'metalico' && (
        <>
          <path d={`M${x - 3} ${y + 1}L${m - w * 0.09} ${y - w * 0.3}H${m + w * 0.09}L${x + w + 3} ${y + 1}Z`} fill="url(#g-telhado)" />
          {[-0.62, -0.28, 0.1, 0.45, 0.78].map(k => (
            <path key={k} d={`M${m + (w / 2 + 3) * k} ${y + 1}L${m + w * 0.09 * k} ${y - w * 0.3}`} stroke="#4c5b59" strokeOpacity=".5" strokeWidth=".8" />
          ))}
          <rect x={m - w * 0.1} y={y - w * 0.36} width={w * 0.2} height={w * 0.08} rx="1.5" fill="#d5dedb" />
        </>
      )}
      {c === 'concreto' && (
        <>
          <rect x={x - 3} y={y - w * 0.24} width={w + 6} height={w * 0.25} fill="#0d7a5c" />
          <path d={`M${x - 3} ${y - w * 0.13}H${x + w + 3}`} stroke="#06503c" strokeWidth={w * 0.05} strokeDasharray={`${w * 0.1} ${w * 0.07}`} />
        </>
      )}
      <path d={corpo(c, c === 'armazem' ? { x: x - 4, y: y - 6, w: w + 8, h: h + 6 } : { x: x - 3, y, w: w + 6, h })} fill={parede} />
      <g clipPath={`url(#${clip})`}>
        <rect x={x} y={y - h * 0.3} width={w} height={h * 1.3} fill="url(#g-dentro)" />
        <g className="grao" style={{ transform: `translateY(${g}px)` }}>
          {s.produto && <path d={`M${x} ${morro * 0.5}Q${m} ${-morro * 1.1} ${x + w} ${morro * 0.5}V${h * 1.4}H${x}Z`} fill={`url(#p-${s.produto})`} />}
        </g>
        {lente === 'calor' && calor && (
          <g style={{ clipPath: `inset(${Math.max(0, ((g - y) / h) * 100)}% 0 0 0)` }}>
            <image href={calor} x={x} y={y} width={w} height={h} preserveAspectRatio="none" />
          </g>
        )}
        {lente === 'calor' && c !== 'armazem' && Array.from({ length: 5 }, (_, i) => <path key={i} d={`M${x + (w * (i + 0.5)) / 5} ${y}V${y + h}`} stroke="#fff" strokeOpacity=".35" strokeWidth=".8" strokeDasharray="1 5" />)}
        <rect x={x} y={y - h * 0.3} width={w} height={h * 1.3} fill="url(#g-volume)" />
        {c !== 'concreto' && <rect x={x} y={y - h * 0.3} width={w} height={h * 1.3} fill="url(#p-onda)" />}
        {s.aeracao && (
          <g className="sopro" stroke="#bfeaff" strokeWidth="1.6" fill="none" strokeLinecap="round">
            {[0.22, 0.5, 0.78].map((k, i) => (
              <path key={k} style={{ animationDelay: `${i * -0.5}s` }} d={`M${x + w * k} ${y + h - 6}q4 -6 0 -12t0 -12t0 -12`} />
            ))}
          </g>
        )}
        {entrando && <path className="cai" d={`M${m} ${y - 2}V${Math.max(y + 2, g)}`} stroke={PRODUTOS[s.produto ?? 'soja'].cor} />}
      </g>
      {c === 'metalico' && (
        <path d={`M${x + w - 6} ${y + 4}V${y + h}M${x + w - 1.5} ${y + 4}V${y + h}${Array.from({ length: Math.floor(h / 7) }, (_, i) => `M${x + w - 6} ${y + 8 + i * 7}h4.5`).join('')}`} stroke="#eaf1ee" strokeOpacity=".5" strokeWidth=".8" fill="none" />
      )}
      {s.aeracao && (
        <g transform={`translate(${x - 1} ${y + h - 7})`}>
          <circle r="6.5" fill="#0c3325" stroke="#bfeaff" strokeWidth="1.2" />
          <path className="gira" d="M0 0Q-4 -4 0 -5Q3 -4 0 0Q5 -1 4.6 2.6Q2 4 0 0Q-2 4 -4.6 2.6Q-5 -1 0 0Z" fill="#bfeaff" />
        </g>
      )}
      <path className="aro" d={corpo(c, { x: x - 6, y: y - 4, w: w + 12, h: h + 7 })} />
      {!mudo && (
        <>
          <g transform={`translate(${c === 'armazem' ? x + w * 0.24 : x + 20} ${y + (c === 'armazem' ? h * 0.44 : 14)})`}>
            <rect x="-15" y="-9" width="30" height="16" rx="8" fill={sel ? '#f6bd38' : '#062a1d'} fillOpacity={sel ? 1 : 0.86} />
            <text y="3.4" className="silo-id" fill={sel ? '#1b1500' : '#fff'}>
              {s.id}
            </text>
          </g>
          {(s.estado === 'quente' || s.estado === 'atencao') && (
            <g className={s.estado === 'quente' ? 'pulsa' : ''} transform={`translate(${x + w - 5} ${y - 3})`}>
              <circle r="9" fill={s.estado === 'quente' ? '#e2452c' : '#f6bd38'} stroke="#062a1d" strokeWidth="2" />
              <path d="M0 -4.4V.8M0 3.7V3.8" stroke={s.estado === 'quente' ? '#fff' : '#1b1500'} strokeWidth="2.1" strokeLinecap="round" />
            </g>
          )}
        </>
      )}
    </g>
  )
}

export function Caminhao({ x, y, e = 1, cor, cheio = 1, tomba }: { x: number; y: number; e?: number; cor?: string; cheio?: number; tomba?: boolean }) {
  const roda = (cx: number) => (
    <g key={cx} transform={`translate(${cx} -7)`}>
      <circle r="7" fill="#101817" />
      <circle r="3" fill="#aab5b2" />
    </g>
  )
  return (
    <g transform={`translate(${x} ${y}) scale(${e})`}>
      <g className={tomba ? 'tomba' : undefined}>
        {cor && <path d={`M8 -36Q48 ${-38 - 12 * cheio} 94 -36V-30H8Z`} fill={cor} />}
        <path d="M4 -36H98L94 -13H8Z" fill="url(#g-verde)" />
        <path d="M18 -36L19 -13M34 -36V-13M50 -36V-13M66 -36V-13M82 -36L81 -13" stroke="#fff" strokeOpacity=".28" strokeWidth="1.6" />
        <path d="M4 -36H98" stroke="#dff0e6" strokeWidth="2.4" />
        <path d="M4 -13H128" stroke="#1d2927" strokeWidth="4" />
        <path d="M104 -13V-40Q104 -45 109 -45H121Q126 -45 129 -39L134 -27V-13Z" fill="#f4f7f5" />
        <path d="M114 -40H120.500Q123.500 -40 125 -36.500L128.500 -28H114Z" fill="#23424a" />
        <path d="M104 -20H134" stroke="#0f8a5a" strokeWidth="3" />
        {[16, 31, 46, 104.5, 125].map(roda)}
      </g>
    </g>
  )
}
export function Vagao({ x, y, e = 1, cor, cheio = 1 }: { x: number; y: number; e?: number; cor?: string; cheio?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${e})`}>
      <path d="M-6 0H112" stroke="#8c9894" strokeWidth="2.5" />
      {cor && <path d={`M8 -48Q52 ${-50 - 10 * cheio} 98 -48V-40H8Z`} fill={cor} />}
      <path d="M4 -48H102V-22L82 -9H70L62 -20H44L36 -9H24L4 -22Z" fill="#7b4a34" />
      <path d="M4 -48H102" stroke="#e5c9b8" strokeWidth="2.2" />
      <path d="M22 -48V-14M40 -48V-20M66 -48V-20M84 -48V-14" stroke="#4a2a1c" strokeWidth="2" />
      {[14, 28, 78, 92].map(cx => (
        <circle key={cx} cx={cx} cy="-5" r="5" fill="#151d1b" stroke="#aab5b2" strokeWidth="1.4" />
      ))}
    </g>
  )
}
export function Barcaca({ x, y, e = 1, cor, cheio = 1 }: { x: number; y: number; e?: number; cor?: string; cheio?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${e})`}>
      <g className="boia">
        {cor && <path d={`M10 -26Q60 ${-30 - 12 * cheio} 112 -26V-18H10Z`} fill={cor} />}
        <path d="M0 -26H124L114 -2H14Z" fill="#8b3228" />
        <path d="M0 -26H124" stroke="#f0d9d0" strokeWidth="2.4" />
      </g>
      <path d="M-12 -4Q-4 -9 6 -4T24 -4T42 -4T60 -4T78 -4T96 -4T114 -4T134 -4V6H-12Z" fill="#2b7a91" />
    </g>
  )
}
export const Transporte = ({ modal, ...p }: { modal: Modal; x: number; y: number; e?: number; cor?: string; cheio?: number }) => (modal === 'trem' ? <Vagao {...p} /> : modal === 'barcaca' ? <Barcaca {...p} /> : <Caminhao {...p} />)

export function Secador({ x, y, aceso }: { x: number; y: number; aceso: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="-15" y="-92" width="30" height="92" rx="2" fill="url(#g-metal)" />
      {[0, 1, 2, 3, 4, 5].map(i => (
        <rect key={i} x="-11" y={-84 + i * 12} width="22" height="6" rx="1" fill={aceso ? '#ff9a3c' : '#40504c'} className={aceso ? 'brasa' : undefined} style={{ animationDelay: `${i * -0.25}s` }} />
      ))}
      <path d="M-15 -92L0 -103L15 -92Z" fill="url(#g-telhado)" />
    </g>
  )
}
/** Correia com carcaça e roletes. */
export const Correia = ({ x0, x1, y }: { x0: number; x1: number; y: number }) => (
  <g>
    <rect x={x0} y={y - 6} width={x1 - x0} height="12" rx="6" fill="#0a3324" stroke="#9fb5ac" strokeWidth="1.3" />
    <path d={`M${x0 + 6} ${y + 3.6}H${x1 - 6}`} stroke="#9fb5ac" strokeOpacity=".5" strokeWidth="1.4" strokeDasharray="1.4 9" />
  </g>
)
export const Elevador = ({ x, y0, y1, anda }: { x: number; y0: number; y1: number; anda: boolean }) => (
  <g>
    <rect x={x - 9} y={y0} width="18" height={y1 - y0} rx="3" fill="#0a3324" stroke="#9fb5ac" strokeWidth="1.3" />
    <path d={`M${x + 4.5} ${y1 - 6}V${y0 + 8}`} className={anda ? 'caneca' : undefined} stroke="#8aa197" strokeWidth="5" strokeDasharray="3 8" />
    <path d={`M${x - 13} ${y0 + 4}Q${x - 13} ${y0 - 9} ${x} ${y0 - 9}T${x + 13} ${y0 + 4}Z`} fill="url(#g-verde)" />
  </g>
)
