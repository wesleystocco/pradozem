/** Um silo por dentro: temperatura sensor a sensor, evolução de duas semanas e os comandos que cabem a ele. */
import { ArrowDownToLine, ChevronLeft, ChevronRight, Fan, Scale, Thermometer, TrendingDown, TrendingUp, Truck, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { CABOS, eGrao, type Modal, NIVEIS, NOME_MODAL, PRODUTOS, type SiloAberto, T_MAX, T_MIN } from '../../../shared/operacao.ts'
import { cx, t0 } from '../comp/base.tsx'
import { GRAOS } from '../dados/graos.ts'
import { cor, GRADIENTE, useCalor } from './calor.ts'
import { useOperacao } from './dados.tsx'

const ESTADO = { vazio: 'Vazio', estavel: 'Estável', atencao: 'Esquentando', quente: 'Ponto quente' } as const

function MapaCalor({ s }: { s: SiloAberto }) {
  const [p, setP] = useState<number | null>(null),
    img = useCalor(s.temp),
    niveis = s.temp.length / CABOS,
    i = p !== null && p < s.temp.length ? p : s.nivel * CABOS + s.cabo,
    v = s.temp[i]
  useEffect(() => setP(null), [s.id])
  return (
    <figure className="mc">
      <div className="mc-silo">
        <i style={{ backgroundImage: `url(${img})`, clipPath: `inset(${(1 - s.t / s.cap) * 100}% 0 0 0)` }} />
        <div className="mc-sensores" onPointerLeave={e => e.pointerType === 'mouse' && setP(null)}>
          {Array.from({ length: NIVEIS * CABOS }, (_, k) => {
            const n = NIVEIS - 1 - Math.floor(k / CABOS),
              j = n * CABOS + (k % CABOS)
            return n < niveis ? <button key={j} type="button" tabIndex={-1} aria-label={`Cabo ${(k % CABOS) + 1}, nível ${n + 1}: ${t0(s.temp[j], 1)} graus`} aria-pressed={j === i} onClick={() => setP(j)} onPointerEnter={e => e.pointerType === 'mouse' && setP(j)} /> : <span key={j} />
          })}
        </div>
      </div>
      <figcaption>
        <b style={{ color: 'inherit' }}>
          <i style={{ background: cor(v) }} />
          {t0(v, 1)} °C
        </b>
        <span>
          Cabo {(i % CABOS) + 1}, nível {Math.floor(i / CABOS) + 1}
          {i === s.nivel * CABOS + s.cabo && ', o mais quente'}
        </span>
        <div className="mc-escala">
          <i style={{ background: GRADIENTE }} />
          <span>{T_MIN}</span>
          <span>{(T_MIN + T_MAX) / 2}</span>
          <span>{T_MAX} °C</span>
        </div>
      </figcaption>
    </figure>
  )
}

const DIA = 24
function Evolucao({ s, agora }: { s: SiloAberto; agora: number }) {
  const cxr = useRef<HTMLDivElement>(null),
    [L, setL] = useState(320),
    [m, setM] = useState<number | null>(null)
  useEffect(() => {
    const ob = new ResizeObserver(([e]) => setL(Math.max(240, e.contentRect.width)))
    ob.observe(cxr.current!)
    return () => ob.disconnect()
  }, [])
  const H = s.historico,
    A = 132,
    esq = 26,
    dir = 8
  if (H.length < 2)
    return (
      <div ref={cxr} className="ev">
        <p className="g-nota">O histórico deste silo começa a aparecer com as próximas leituras.</p>
      </div>
    )
  const fim = agora / 3_600_000,
    ini = fim - 14 * DIA,
    lo = Math.floor((Math.min(...H.map(h => h.media)) - 1) / 5) * 5,
    hi = Math.ceil((Math.max(...H.map(h => h.max)) + 1) / 5) * 5,
    X = (h: number) => esq + ((h - ini) / (fim - ini)) * (L - esq - dir),
    Y = (t: number) => 8 + ((hi - t) / (hi - lo)) * (A - 28),
    pts = H.filter(h => h.h >= ini),
    linha = (k: 'max' | 'media') => pts.map((h, i) => `${i ? 'L' : 'M'}${X(h.h).toFixed(1)} ${Y(h[k]).toFixed(1)}`).join(''),
    passo = hi - lo > 15 ? 10 : 5,
    a = m === null ? null : pts.reduce((x, y) => (Math.abs(X(y.h) - m) < Math.abs(X(x.h) - m) ? y : x), pts[0]),
    quando = (h: number) => new Date(h * 3_600_000).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }),
    ver = (e: React.PointerEvent) => setM(e.clientX - cxr.current!.getBoundingClientRect().left)
  return (
    <div className="ev" ref={cxr}>
      <p className="ev-leg">
        <span>
          <i className="l-max" /> Máxima
        </span>
        <span>
          <i className="l-med" /> Média
        </span>
        <b>{a ? `${quando(a.h)}: ${t0(a.max, 1)} e ${t0(a.media, 1)} °C` : 'Últimos 14 dias'}</b>
      </p>
      <svg width={L} height={A} role="img" aria-label={`Temperatura do silo ${s.id} em 14 dias. Máxima hoje ${t0(s.max, 1)} graus, média ${t0(s.media, 1)}.`} onPointerMove={ver} onPointerDown={ver} onPointerLeave={() => setM(null)}>
        {Array.from({ length: Math.floor((hi - lo) / passo) + 1 }, (_, i) => lo + i * passo).map(t => (
          <g key={t}>
            <path d={`M${esq} ${Y(t)}H${L - dir}`} className="ev-grade" />
            <text x={esq - 6} y={Y(t) + 4} textAnchor="end">
              {t}
            </text>
          </g>
        ))}
        {[14, 7, 0].map(d => (
          <text key={d} x={X(fim - d * DIA)} y={A - 3} textAnchor={d === 14 ? 'start' : d ? 'middle' : 'end'}>
            {d ? `há ${d} dias` : 'hoje'}
          </text>
        ))}
        <path d={linha('media')} className="ev-med" />
        <path d={linha('max')} className="ev-max" />
        {a && (
          <>
            <path d={`M${X(a.h)} 4V${A - 18}`} className="ev-mira" />
            <circle cx={X(a.h)} cy={Y(a.max)} r="4.500" className="ev-max p" />
            <circle cx={X(a.h)} cy={Y(a.media)} r="4.500" className="ev-med p" />
          </>
        )}
      </svg>
    </div>
  )
}

function Expedir({ s, fechar }: { s: SiloAberto; fechar: () => void }) {
  const { o, mandar } = useOperacao(),
    [modal, setModal] = useState<Modal>(o.unidade.modais.at(-1)!),
    max = Math.min(5000, s.t >= 10 ? Math.floor(s.t / 10) * 10 : s.t),
    [t, setT] = useState(Math.min(modal === 'caminhao' ? 320 : 1000, max))
  return (
    <div className="exped">
      <div className="seg" role="group" aria-label="Como sai">
        {o.unidade.modais.map(m => (
          <button key={m} type="button" aria-pressed={m === modal} onClick={() => setModal(m)}>
            {NOME_MODAL[m]}
          </button>
        ))}
      </div>
      <label>
        Quantidade <b>{t0(t)} t</b>
        <input type="range" min={Math.min(10, max)} max={max} step={10} value={t} onChange={e => setT(+e.target.value)} />
      </label>
      <div className="par">
        <button type="button" className="g-bt" onClick={fechar}>
          Cancelar
        </button>
        <button type="button" className="g-bt forte" onClick={() => mandar({ tipo: 'expedir', unidade: o.unidade.slug, silo: s.id, modal, t }).then(x => x || fechar())}>
          Começar a carregar
        </button>
      </div>
    </div>
  )
}

export function PainelSilo() {
  const { o, silo: s, irSilo, folha, fechar, mandar, setFicha } = useOperacao(),
    real = !o.simulado,
    [exp, setExp] = useState(false),
    ids = o.unidade.silos.map(x => x.id),
    i = ids.indexOf(s.id),
    linha = o.unidade.baterias.find(b => b.id === s.bateria)!,
    recebe = linha.entrada?.destino === s.id,
    sai = linha.saida?.origem === s.id,
    grao = eGrao(s.produto) ? s.produto : null,
    destinoDe = Object.entries(o.unidade.destinos).filter(([, d]) => d === s.id),
    h = s.historico,
    ontem = h.length > 8 ? (h.findLast(x => x.h <= o.agora / 3_600_000 - 24)?.max ?? null) : null,
    dif = ontem === null ? 0 : s.max - ontem,
    ref = useRef<HTMLElement>(null)
  useEffect(() => setExp(false), [s.id])
  useEffect(() => {
    if (!folha || innerWidth >= 1180) return
    ref.current?.focus()
    ref.current?.scrollTo(0, 0)
    const f = (e: KeyboardEvent) => e.key === 'Escape' && fechar()
    addEventListener('keydown', f)
    document.documentElement.classList.add('travado')
    return () => {
      removeEventListener('keydown', f)
      document.documentElement.classList.remove('travado')
    }
  }, [folha])
  return (
    <>
      {folha && <div className="veu" onClick={fechar} />}
      <section ref={ref} tabIndex={-1} className={cx('vidro ps', folha && 'aberta')} aria-label={`Silo ${s.id}`}>
        <header>
          <div>
            <h2>Silo {s.id}</h2>
            <p>
              {s.produto ? PRODUTOS[s.produto].nome : 'Livre para qualquer grão'}
              {recebe && ', recebendo agora'}
              {sai && ', em expedição'}
            </p>
          </div>
          <button type="button" className="g-ic" aria-label="Silo anterior" disabled={i <= 0} onClick={() => irSilo(ids[i - 1])}>
            <ChevronLeft />
          </button>
          <button type="button" className="g-ic" aria-label="Próximo silo" disabled={i >= ids.length - 1} onClick={() => irSilo(ids[i + 1])}>
            <ChevronRight />
          </button>
          <button type="button" className="g-ic so-folha" aria-label="Fechar" onClick={fechar}>
            <X />
          </button>
        </header>
        <div className="ps-num">
          {grao && s.temp.length > 0 && (
            <div>
              <b>
                {t0(s.max, 1)}
                <small>°C</small>
              </b>
              <span className={cx('sit', s.estado)}>
                {Math.abs(dif) >= 0.3 && (dif > 0 ? <TrendingUp aria-hidden="true" /> : <TrendingDown aria-hidden="true" />)}
                {ESTADO[s.estado]}
              </span>
            </div>
          )}
          <div>
            <b>
              {t0((s.t / s.cap) * 100)}
              <small>%</small>
            </b>
            <span>
              {t0(s.t)} de {t0(s.cap)} t
            </span>
          </div>
          {grao && s.t > 0 && (
            <div>
              <b>
                {t0(s.umidade, 1)}
                <small>%</small>
              </b>
              <span className={cx(s.umidade > GRAOS[grao].seco + 1.2 && 'sit atencao')}>umidade</span>
            </div>
          )}
        </div>
        {grao && s.temp.length > 0 ? (
          <>
            <MapaCalor s={s} />
            {real && s.medido && <p className="g-nota">Leitura de {new Date(s.medido * 3_600_000).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}.</p>}
            <button type="button" className={cx('aerar', s.aeracao && 'ligada')} role="switch" aria-checked={s.aeracao} onClick={() => mandar({ tipo: 'aerar', unidade: o.unidade.slug, silo: s.id, liga: !s.aeracao })}>
              <Fan aria-hidden="true" />
              <span>
                <b>Aeração {s.aeracao ? 'ligada' : 'desligada'}</b>
                {real ? (s.aeracao ? 'Anote aqui quando desligar no quadro.' : 'Ligue no quadro e anote aqui.') : s.aeracao ? 'O ar frio sobe do piso para o topo.' : s.estado === 'quente' ? 'Ligue para resfriar o ponto quente.' : 'Toque para ligar.'}
              </span>
              <i aria-hidden="true" />
            </button>
            <Evolucao s={s} agora={o.agora} />
          </>
        ) : (
          <p className="g-nota">{grao && s.t > 0 ? 'Ainda não há leitura de temperatura deste silo.' : s.t > 0 ? 'Fertilizante não usa termometria. Acompanhe aqui o volume e a expedição.' : 'Sem grão, sem leitura de temperatura. Quando a carga entrar, os sensores cobertos aparecem aqui.'}</p>
        )}
        {destinoDe.length > 0 && <p className="g-nota">Destino atual de {destinoDe.map(([g]) => GRAOS[g as keyof typeof GRAOS].nome.toLowerCase()).join(' e ')} na recepção.</p>}
        {exp ? (
          <Expedir s={s} fechar={() => setExp(false)} />
        ) : (
          <div className="par">
            {grao && !destinoDe.some(([g]) => g === grao) && s.t < s.cap - 1 && (
              <button type="button" className="g-bt" onClick={() => mandar({ tipo: 'destino', unidade: o.unidade.slug, grao, silo: s.id })}>
                <ArrowDownToLine aria-hidden="true" /> Receber aqui
              </button>
            )}
            {real && grao && s.t > 0 && (
              <button type="button" className="g-bt forte" onClick={() => setFicha({ tipo: 'ler', silo: s })}>
                <Thermometer aria-hidden="true" /> Lançar temperatura
              </button>
            )}
            {real && !recebe && !sai && (
              <button type="button" className="g-bt" onClick={() => setFicha({ tipo: 'estoque', silos: [s] })}>
                <Scale aria-hidden="true" /> Ajustar estoque
              </button>
            )}
            {s.t >= (real ? 1 : 30) && !recebe && !linha.saida && (
              <button type="button" className="g-bt" onClick={() => setExp(true)}>
                <Truck aria-hidden="true" /> Expedir
              </button>
            )}
            {sai && (
              <button type="button" className="g-bt" onClick={() => (real ? setFicha({ tipo: 'concluir', linha, lado: 'saida' }) : void mandar({ tipo: 'encerrar', unidade: o.unidade.slug, bateria: linha.id }))}>
                {real ? 'Concluir' : 'Encerrar'} carregamento
              </button>
            )}
          </div>
        )}
      </section>
    </>
  )
}
