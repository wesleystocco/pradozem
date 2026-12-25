/** Fichas de lançamento: o que a equipe registra quando algo acontece no pátio, no silo ou na estrada. */
import { X } from 'lucide-react'
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { CABOS, type Carga, type Comando, eGrao, type Linha, NIVEIS, NOME_MODAL, PRODUTOS, type Produto, type SiloAberto, type SiloVisto } from '../../../shared/operacao.ts'
import { UNIDADES } from '../../../shared/unidades.ts'
import { t0 } from '../comp/base.tsx'
import { GRAOS } from '../dados/graos.ts'
import { corRgb } from './calor.ts'
import { useOperacao } from './dados.tsx'

export type Ficha =
  | { tipo: 'chegar' }
  | { tipo: 'descarregar'; carga: Carga }
  | { tipo: 'concluir'; linha: Linha; lado: 'entrada' | 'saida' }
  | { tipo: 'estoque'; silos: SiloVisto[] }
  | { tipo: 'ler'; silo: SiloAberto }
  | { tipo: 'viajar' }

/** Aceita 1.234,5 e 1234.5: ponto seguido de três dígitos é milhar. */
export const numero = (s: string) => {
  const x = s.trim().replace(/\s/g, '')
  return x ? Number(x.includes(',') ? x.replace(/\./g, '').replace(',', '.') : x.replace(/\.(?=\d{3}(\D|$))/g, '')) : NaN
}
const texto = (n: number, casas = 1) => (n ? n.toLocaleString('pt-BR', { maximumFractionDigits: casas, useGrouping: false }) : '')
const seco = (p: Produto | '') => (p && eGrao(p) ? GRAOS[p].seco : 0)

function Folha({ titulo, nota, botao, enviar, children }: { titulo: string; nota?: ReactNode; botao: string; enviar: () => Comando | string; children: ReactNode }) {
  const { mandar, setFicha } = useOperacao(),
    ref = useRef<HTMLDialogElement>(null),
    [erro, setErro] = useState(''),
    [indo, setIndo] = useState(false)
  useEffect(() => ref.current?.showModal(), [])
  const f = async (e: FormEvent) => {
    e.preventDefault()
    const c = enviar()
    if (typeof c === 'string') return setErro(c)
    setIndo(true)
    const x = await mandar(c)
    setIndo(false)
    if (x) setErro(x)
    else setFicha(null)
  }
  return (
    <dialog ref={ref} className="ficha" aria-label={titulo} onClose={() => setFicha(null)}>
      <form onSubmit={f} noValidate>
        <header>
          <h2>{titulo}</h2>
          <button type="button" className="g-ic" aria-label="Fechar" onClick={() => setFicha(null)}>
            <X />
          </button>
        </header>
        {nota && <p className="g-nota">{nota}</p>}
        {children}
        <p className="ficha-erro" role="alert">
          {erro}
        </p>
        <button type="submit" className="g-bt forte" disabled={indo}>
          {indo ? 'Gravando' : botao}
        </button>
      </form>
    </dialog>
  )
}

const Campo = ({ r, ...p }: { r: string } & React.InputHTMLAttributes<HTMLInputElement>) => (
  <label>
    {r}
    <input autoComplete="off" {...p} />
  </label>
)
function EscolheProduto({ v, mudar, vazio }: { v: Produto | ''; mudar: (p: Produto | '') => void; vazio?: string }) {
  const { o } = useOperacao(),
    adubo = o.unidade.slug === 'rio-grande'
  const grupo = (g: boolean) =>
    (Object.keys(PRODUTOS) as Produto[])
      .filter(p => eGrao(p) === g)
      .map(p => (
        <option key={p} value={p}>
          {PRODUTOS[p].nome}
        </option>
      ))
  return (
    <select aria-label="Produto" value={v} onChange={e => mudar(e.target.value as Produto | '')}>
      <option value="">{vazio ?? 'Escolha'}</option>
      <optgroup label={adubo ? 'Fertilizantes' : 'Grãos'}>{grupo(!adubo)}</optgroup>
      <optgroup label={adubo ? 'Grãos' : 'Fertilizantes'}>{grupo(adubo)}</optgroup>
    </select>
  )
}

/** Placa, produto, peso e umidade: iguais na chegada e na viagem. */
function useCarga() {
  const [placa, setPlaca] = useState(''),
    [produto, setProduto] = useState<Produto | ''>(''),
    [t, setT] = useState(''),
    [u, setU] = useState('')
  return {
    campos: (
      <>
        <Campo r="Placa ou frota" value={placa} onChange={e => setPlaca(e.target.value.toUpperCase())} maxLength={20} autoCapitalize="characters" autoFocus />
        <label>
          Produto
          <EscolheProduto v={produto} mudar={setProduto} />
        </label>
        <Campo r="Peso (t)" inputMode="decimal" placeholder="32,5" value={t} onChange={e => setT(e.target.value)} />
        {(!produto || eGrao(produto)) && <Campo r="Umidade (%)" inputMode="decimal" placeholder="13" value={u} onChange={e => setU(e.target.value)} />}
      </>
    ),
    ler: () => {
      if (!placa.trim()) return 'Informe a placa ou o número da frota.'
      if (!produto) return 'Escolha o produto.'
      if (!(numero(t) > 0)) return 'Informe o peso em toneladas.'
      if (eGrao(produto) && !(numero(u) > 0)) return 'Informe a umidade.'
      return { placa, produto, t: numero(t), umidade: eGrao(produto) ? numero(u) : 0 }
    },
  }
}

function Chegar() {
  const { o } = useOperacao(),
    c = useCarga()
  return (
    <Folha
      titulo="Registrar chegada"
      nota="O caminhão entra na fila. A descarga começa quando você escolher o silo."
      botao="Colocar na fila"
      enviar={() => {
        const x = c.ler()
        return typeof x === 'string' ? x : { tipo: 'chegar', unidade: o.unidade.slug, ...x }
      }}
    >
      <div className="ficha-g">{c.campos}</div>
    </Folha>
  )
}
function Viajar() {
  const { o } = useOperacao(),
    c = useCarga(),
    [para, setPara] = useState('')
  return (
    <Folha
      titulo="Registrar viagem"
      nota={`Saindo agora de ${UNIDADES.find(u => u.slug === o.unidade.slug)?.nome}. Sem rastreador, a posição no mapa é estimada pela hora de saída.`}
      botao="Pôr na estrada"
      enviar={() => {
        const x = c.ler()
        return typeof x === 'string' ? x : para ? { tipo: 'viajar', unidade: o.unidade.slug, para, ...x } : 'Escolha o destino.'
      }}
    >
      <div className="ficha-g">
        {c.campos}
        <label className="largo">
          Destino
          <select value={para} onChange={e => setPara(e.target.value)}>
            <option value="">Escolha</option>
            {UNIDADES.filter(u => u.slug !== o.unidade.slug).map(u => (
              <option key={u.slug} value={u.slug}>
                {u.nome}
              </option>
            ))}
          </select>
        </label>
      </div>
    </Folha>
  )
}

function Descarregar({ carga }: { carga: Carga }) {
  const { o } = useOperacao(),
    un = o.unidade,
    p = carga.produto,
    livres = un.silos.filter(s => {
      const b = un.baterias.find(b => b.id === s.bateria)!,
        outro = un.silos.some(x => x.bateria === b.id && x.produto && eGrao(x.produto) !== eGrao(p))
      return !b.entrada && !b.pausada && b.saida?.origem !== s.id && !outro && (!s.produto || s.produto === p) && s.t + carga.t <= s.cap
    }),
    sugere = (eGrao(p) && livres.find(s => s.id === un.destinos[p])) || livres.find(s => s.produto === p) || livres[0],
    [silo, setSilo] = useState(sugere?.id ?? '')
  return (
    <Folha titulo={`Descarregar ${carga.frota}`} nota={`${PRODUTOS[p].nome}, ${t0(carga.t, 1)} t${carga.umidade ? `, ${t0(carga.umidade, 1)}% de umidade` : ''}.${eGrao(p) && carga.umidade > GRAOS[p].seco ? ' Precisa passar pelo secador.' : ''}`} botao="Começar a descarregar" enviar={() => (silo ? { tipo: 'descarregar', unidade: un.slug, carga: carga.id, silo } : 'Escolha o silo.')}>
      {livres.length ? (
        <div className="ficha-silos" role="group" aria-label="Silo de destino">
          {livres.map(s => (
            <button key={s.id} type="button" aria-pressed={s.id === silo} onClick={() => setSilo(s.id)}>
              <b>{s.id}</b>
              {s.produto ? `${t0((s.t / s.cap) * 100)}% cheio` : 'vazio'}
            </button>
          ))}
        </div>
      ) : (
        <p className="g-nota">Nenhum silo pode receber esta carga agora. Conclua uma descarga ou libere espaço.</p>
      )}
    </Folha>
  )
}

function Concluir({ linha, lado }: { linha: Linha; lado: 'entrada' | 'saida' }) {
  const { o, mandar, setFicha } = useOperacao(),
    e = linha.entrada,
    s = linha.saida,
    entra = lado === 'entrada',
    grao = entra && !!e && eGrao(e.carga.produto),
    [t, setT] = useState(texto(entra ? (e?.carga.t ?? 0) : (s?.total ?? 0), 2)),
    [u, setU] = useState(grao ? texto(Math.min(e.carga.umidade, seco(e.carga.produto))) : '')
  return (
    <Folha
      titulo={entra ? 'Concluir descarga' : 'Concluir carregamento'}
      nota={entra ? `${e?.carga.frota} no silo ${e?.destino}. Confirme o peso líquido da balança.` : `${s && NOME_MODAL[s.modal]} do silo ${s?.origem}. Confirme quanto saiu de verdade.`}
      botao={entra ? 'Somar ao estoque' : 'Dar baixa no estoque'}
      enviar={() => (!(numero(t) > 0) ? 'Informe o peso em toneladas.' : grao && !(numero(u) > 0) ? 'Informe a umidade.' : { tipo: 'concluir', unidade: o.unidade.slug, bateria: linha.id, lado, t: numero(t), ...(grao && { umidade: numero(u) }) })}
    >
      <div className="ficha-g">
        <Campo r="Peso líquido (t)" inputMode="decimal" value={t} onChange={x => setT(x.target.value)} autoFocus />
        {grao && <Campo r={e.secando ? 'Umidade depois de secar (%)' : 'Umidade (%)'} inputMode="decimal" value={u} onChange={x => setU(x.target.value)} />}
      </div>
      <button type="button" className="g-bt" onClick={() => mandar({ tipo: 'desistir', unidade: o.unidade.slug, bateria: linha.id, lado }).then(x => x || setFicha(null))}>
        {entra ? 'Cancelar e voltar para a fila' : 'Cancelar o carregamento'}
      </button>
    </Folha>
  )
}

function Estoque({ silos }: { silos: SiloVisto[] }) {
  const { o } = useOperacao(),
    [l, setL] = useState(() => silos.map(s => ({ id: s.id, cap: s.cap, produto: (s.produto ?? '') as Produto | '', t: texto(s.t), u: texto(s.umidade) }))),
    muda = (i: number, x: Partial<(typeof l)[number]>) => setL(l.map((y, j) => (j === i ? { ...y, ...x } : y)))
  return (
    <Folha
      titulo={l.length > 1 ? 'Lançar estoque da bateria' : `Ajustar o silo ${l[0].id}`}
      nota="Use para o estoque inicial e para acertos de inventário. Fica registrado quem mudou."
      botao="Gravar estoque"
      enviar={() => {
        const r = []
        for (const x of l) {
          const t = x.t.trim() ? numero(x.t) : 0,
            u = x.u.trim() ? numero(x.u) : 0
          if (Number.isNaN(t) || Number.isNaN(u)) return `Confira os números do silo ${x.id}.`
          if (t > 0 && !x.produto) return `Escolha o produto do silo ${x.id}.`
          if (t > 0 && seco(x.produto) && !u) return `Informe a umidade do silo ${x.id}.`
          r.push({ id: x.id, produto: t > 0 ? (x.produto as Produto) : null, t, umidade: t > 0 && seco(x.produto) ? u : 0 })
        }
        return { tipo: 'estoque', unidade: o.unidade.slug, silos: r }
      }}
    >
      <ul className="ficha-est">
        {l.map((x, i) => (
          <li key={x.id}>
            <b>{x.id}</b>
            <EscolheProduto v={x.produto} mudar={p => muda(i, p ? { produto: p } : { produto: p, t: '', u: '' })} vazio="Vazio" />
            <Campo r={`Toneladas, até ${t0(x.cap)}`} inputMode="decimal" value={x.t} disabled={!x.produto} onChange={e => muda(i, { t: e.target.value })} />
            <Campo r="Umidade (%)" inputMode="decimal" value={x.u} disabled={!seco(x.produto)} onChange={e => muda(i, { u: e.target.value })} />
          </li>
        ))}
      </ul>
    </Folha>
  )
}

function Ler({ silo: s }: { silo: SiloAberto }) {
  const { o } = useOperacao(),
    cheios = Math.min(NIVEIS, Math.max(1, Math.ceil((s.t / s.cap) * NIVEIS))),
    [v, setV] = useState<string[]>(() => Array(cheios * CABOS).fill('')),
    caixa = useRef<HTMLDivElement>(null)
  /** Colar uma tabela do aparelho preenche a partir do sensor tocado, na ordem da tela. */
  const colar = (e: React.ClipboardEvent, n: number, c: number) => {
    const linhas = e.clipboardData.getData('text').trim().split(/\r?\n/).map(l => l.trim().split(/[\t; ]+/))
    if (linhas.length === 1 && linhas[0].length === 1) return
    e.preventDefault()
    const x = [...v]
    linhas.forEach((l, i) => l.forEach((t, j) => n - i >= 0 && c + j < CABOS && (x[(n - i) * CABOS + c + j] = t.replace('.', ','))))
    setV(x)
  }
  return (
    <Folha
      titulo={`Temperatura do silo ${s.id}`}
      nota="Um valor por sensor, em °C. O topo do grão fica em cima e o piso embaixo, como no silo."
      botao="Gravar leitura"
      enviar={() => {
        const n = v.map(numero),
          i = n.findIndex(Number.isNaN)
        if (i >= 0) {
          caixa.current?.querySelector<HTMLInputElement>(`[data-i="${i}"]`)?.focus()
          return `Falta o cabo ${(i % CABOS) + 1}, nível ${Math.floor(i / CABOS) + 1}.`
        }
        return { tipo: 'ler', unidade: o.unidade.slug, silo: s.id, temp: n }
      }}
    >
      <div className="ficha-temp" ref={caixa}>
        <span />
        {Array.from({ length: CABOS }, (_, c) => (
          <span key={c}>C{c + 1}</span>
        ))}
        {Array.from({ length: cheios }, (_, k) => cheios - 1 - k).map(n => [
          <span key={`n${n}`}>N{n + 1}</span>,
          ...Array.from({ length: CABOS }, (_, c) => {
            const i = n * CABOS + c,
              x = numero(v[i])
            return <input key={i} data-i={i} inputMode="decimal" autoComplete="off" maxLength={5} aria-label={`Cabo ${c + 1}, nível ${n + 1}`} value={v[i]} style={x > -10 && x < 90 ? { borderColor: `rgb(${corRgb(x).join(' ')})` } : undefined} onPaste={e => colar(e, n, c)} onChange={e => setV(v.map((y, j) => (j === i ? e.target.value : y)))} />
          }),
        ])}
      </div>
    </Folha>
  )
}

export function Fichas() {
  const { ficha: f } = useOperacao()
  if (!f) return null
  switch (f.tipo) {
    case 'chegar':
      return <Chegar />
    case 'viajar':
      return <Viajar />
    case 'descarregar':
      return <Descarregar carga={f.carga} />
    case 'concluir':
      return <Concluir linha={f.linha} lado={f.lado} />
    case 'estoque':
      return <Estoque silos={f.silos} />
    case 'ler':
      return <Ler silo={f.silo} />
  }
}
