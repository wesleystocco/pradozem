/** A bateria em funcionamento: do caminhão na moega até o silo, e do silo até o caminhão, trem ou barcaça. */
import { useEffect, useRef, useState } from 'react'
import { type Carga, eGrao, type Linha, NOME_MODAL, PRODUTOS, type SiloAberto } from '../../../shared/operacao.ts'
import { t0 } from '../comp/base.tsx'
import { Caminhao, Correia, Elevador, type Lente, type Lugar, Secador, SiloDesenho, Tintas, topoGrao, Transporte } from './desenho.tsx'

interface Traco {
  L: number
  A: number
  silos: Lugar[]
  /** Fileiras de cima e de baixo: índice da fileira de cada silo. */
  fila: number[]
  cima: number[]
  baixo: number[]
  x0: number
  x1: number
  chao: number
  elev: number
  desce: number
  moega: number
  secador: number
  caminhao: [number, number]
  carga: number
}
/** Largo: tudo numa linha só. Estreito: silos em duas fileiras e o pátio embaixo. */
function tracar(n: number, largo: boolean, armazem: boolean): Traco {
  if (largo) {
    const x0 = 232,
      x1 = 804,
      passo = (x1 - x0) / n,
      w = Math.min(armazem ? 220 : 104, passo - 12),
      chao = 352,
      h = n <= 2 ? 214 : 236
    return {
      L: 1000,
      A: 420,
      silos: Array.from({ length: n }, (_, i) => ({ x: x0 + passo * (i + 0.5) - w / 2, y: chao - h, w, h })),
      fila: Array(n).fill(0),
      cima: [chao - h - 50],
      baixo: [chao + 26],
      x0,
      x1,
      chao,
      elev: 206,
      desce: 832,
      moega: 60,
      secador: 166,
      caminhao: [6, 1],
      carga: 912,
    }
  }
  const col = n <= 2 ? n : armazem ? 2 : n <= 5 ? 3 : 4,
    lin = Math.ceil(n / col),
    x0 = 38,
    x1 = 366,
    passo = (x1 - x0) / col,
    w = Math.min(armazem ? 140 : 110, passo - 13),
    h = lin === 1 ? 190 : lin === 2 ? 128 : 96,
    linha = h + 74,
    chao = lin * linha + 118
  return {
    L: 400,
    A: chao + 34,
    silos: Array.from({ length: n }, (_, i) => ({ x: x0 + passo * ((i % col) + 0.5) - w / 2, y: Math.floor(i / col) * linha + 50, w, h })),
    fila: Array.from({ length: n }, (_, i) => Math.floor(i / col)),
    cima: Array.from({ length: lin }, (_, i) => i * linha + 13),
    baixo: Array.from({ length: lin }, (_, i) => i * linha + 50 + h + 13),
    x0,
    x1,
    chao,
    elev: 16,
    desce: 385,
    moega: 74,
    secador: 160,
    caminhao: [24, 0.95],
    carga: 300,
  }
}

export function Planta({ linha, silos, lente, escolhido, escolher, espera }: { linha: Linha; silos: SiloAberto[]; lente: Lente; escolhido: string; escolher: (s: string) => void; espera: Carga[] }) {
  const cx = useRef<HTMLDivElement>(null),
    [largo, setLargo] = useState(() => innerWidth >= 900)
  useEffect(() => {
    const ob = new ResizeObserver(([e]) => setLargo(e.contentRect.width >= 600))
    ob.observe(cx.current!)
    return () => ob.disconnect()
  }, [])
  const T = tracar(silos.length, largo, linha.construcao === 'armazem'),
    e = linha.pausada ? null : linha.entrada,
    s = linha.pausada ? null : linha.saida,
    iE = silos.findIndex(x => x.id === e?.destino),
    iS = silos.findIndex(x => x.id === s?.origem),
    corE = e ? PRODUTOS[e.carga.produto].cor : '',
    corS = iS >= 0 && silos[iS].produto ? PRODUTOS[silos[iS].produto!].cor : '',
    fundo = T.chao + 26,
    topo = Math.min(...T.cima)
  // Um traço só leva o grão da moega ao silo; outro, do silo ao embarque.
  let ida = '',
    volta = ''
  if (e && iE >= 0) {
    const l = T.silos[iE],
      y = T.cima[T.fila[iE]],
      seca = e.secando ? `H${T.secador - 24}V${T.chao - 100}H${T.secador}V${T.chao - 6}V${fundo}` : ''
    ida = `M${T.moega} ${T.chao - 4}V${fundo}${largo ? seca : e.secando ? `H${T.secador}V${T.chao - 100}V${fundo}` : ''}H${T.elev - 4}V${y}H${l.x + l.w / 2}V${topoGrao(silos[iE], l, linha.construcao)}`
  }
  if (s && iS >= 0) {
    const l = T.silos[iS],
      y = T.baixo[T.fila[iS]]
    volta = `M${l.x + l.w / 2} ${l.y + l.h - 4}V${y}H${T.desce}V${largo ? 150 : T.chao - 96}H${T.carga}V${T.chao - 44}`
  }
  const quem = e?.carga.frota || (e ? 'Caminhão de produtor' : '')
  return (
    <div className="planta" ref={cx}>
      <svg viewBox={largo ? `0 46 ${T.L} ${T.A - 46}` : `0 0 ${T.L} ${T.A}`} role="group" aria-label={`${linha.nome} em funcionamento`} className={linha.pausada ? 'parada' : undefined}>
        <Tintas />
        <rect x="0" y={T.chao} width={T.L} height={T.A - T.chao} rx="0" fill="url(#g-chao)" />
        <path d={`M0 ${T.chao}H${T.L}`} stroke="#8fa596" strokeOpacity=".6" strokeWidth="1.5" />
        {/* Correias e elevadores */}
        {T.cima.map(y => (
          <Correia key={y} x0={T.elev} x1={T.x1 - (largo ? 24 : 4)} y={y} />
        ))}
        {T.baixo.map(y => (
          <Correia key={y} x0={T.x0 + 8} x1={T.desce + 6} y={y} />
        ))}
        {!largo && <Correia x0={T.elev} x1={T.secador + 12} y={fundo} />}
        {largo && <Correia x0={T.moega - 14} x1={T.elev + 6} y={fundo} />}
        <Elevador x={T.elev} y0={topo - 6} y1={fundo + 8} anda={!!e} />
        <Elevador x={T.desce} y0={largo ? 146 : T.baixo[0] - 12} y1={largo ? fundo + 8 : T.chao - 86} anda={!!s} />
        {/* Quedas para cada silo */}
        {T.silos.map((l, i) => (
          <path key={i} d={`M${l.x + l.w / 2} ${T.cima[T.fila[i]] + 6}V${l.y - (linha.construcao === 'armazem' ? -l.h * 0.08 : l.w * 0.34)}`} stroke="#9fb5ac" strokeWidth="4" strokeOpacity=".75" />
        ))}
        {silos.map((x, i) => (
          <SiloDesenho key={x.id} s={x} c={linha.construcao} l={T.silos[i]} lente={lente} sel={x.id === escolhido} entrando={i === iE} saindo={i === iS} abrir={() => escolher(x.id)} />
        ))}
        <Secador x={T.secador} y={T.chao} aceso={!!e?.secando} />
        {/* Torre de carregamento */}
        <path d={`M${T.carga - 26} ${T.chao - (largo ? 218 : 112)}H${T.carga + 26}V${T.chao - (largo ? 150 : 82)}L${T.carga + 7} ${T.chao - (largo ? 122 : 64)}H${T.carga - 7}L${T.carga - 26} ${T.chao - (largo ? 150 : 82)}Z`} fill="url(#g-metal)" />
        {largo && <path d={`M${T.carga - 34} ${T.chao}V${T.chao - 200}M${T.carga + 34} ${T.chao}V${T.chao - 200}`} stroke="#9fb5ac" strokeWidth="4" />}
        <path d={`M${T.desce} ${largo ? 150 : T.chao - 96}H${T.carga}`} stroke="#9fb5ac" strokeWidth="9" strokeOpacity=".55" />
        {/* Moega */}
        <path d={`M${T.moega - 34} ${T.chao}H${T.moega + 34}L${T.moega + 9} ${T.chao + 20}H${T.moega - 9}Z`} fill="#0a3324" stroke="#9fb5ac" strokeWidth="1.3" />
        {ida && <path d={ida} className="corre" stroke={corE} />}
        {volta && <path d={volta} className="corre" stroke={corS} />}
        {e ? <Caminhao x={T.caminhao[0]} y={T.chao} e={T.caminhao[1]} cor={corE} cheio={e.falta / e.carga.t} tomba /> : null}
        {s ? <Transporte modal={s.modal} x={T.carga - (s.modal === 'caminhao' ? 52 : 54)} y={T.chao} e={largo ? 1 : 0.9} cor={corS} cheio={1 - s.falta / s.total} /> : null}
      </svg>
      <div className="planta-leg">
        <p>
          <b>{linha.pausada ? 'Linha parada' : e ? `${e.vazao ? `Entrando ${t0(e.vazao)} t/h` : 'Descarregando'}${e.secando ? ', secando' : ''}` : espera.length ? `${espera.length} ${espera.length > 1 ? 'caminhões' : 'caminhão'} na fila` : 'Moega livre'}</b>
          {e ? `${quem}, ${PRODUTOS[e.carga.produto].nome.toLowerCase()} para o ${e.destino}` : ''}
        </p>
        <p>
          <b>{s ? (s.vazao ? `Saindo ${t0(s.vazao)} t/h` : 'Carregando') : 'Embarque livre'}</b>
          {s ? `${NOME_MODAL[s.modal]} do ${s.origem}, ${s.vazao ? 'faltam ' : ''}${t0(s.falta)} t` : ''}
        </p>
      </div>
      <p className="so-leitor" role="status">
        {e ? `Recebendo ${PRODUTOS[e.carga.produto].nome} no silo ${e.destino}.` : ''} {s ? `Expedindo do silo ${s.origem}.` : ''}
        {silos.some(x => eGrao(x.produto) && x.estado === 'quente') ? ' Há silo com ponto quente.' : ''}
      </p>
    </div>
  )
}
