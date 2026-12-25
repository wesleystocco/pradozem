/** Estado da operação no painel: busca a cada dois segundos, guarda o que está em tela e manda comandos. */
import { createContext, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { Alerta, Comando, Operacao, SiloAberto } from '../../../shared/operacao.ts'
import { api, type ErroApi } from '../api.ts'
import type { Ficha } from './Lancar.tsx'

const CADA = 2000
interface Alvo {
  u: string
  b: string
  s: string
}
interface Valor {
  o: Operacao
  /** Silo em destaque, com histórico quando já chegou. */
  silo: SiloAberto
  alvo: Alvo
  /** No celular, o silo abre numa folha por cima da planta. */
  folha: boolean
  fora: string
  aviso: { texto: string; erro: boolean } | null
  irUnidade: (u: string) => void
  irBateria: (b: string) => void
  irSilo: (s: string, u?: string) => void
  fechar: () => void
  /** Devolve o motivo quando o comando não foi aceito; vazio quando deu certo. */
  mandar: (c: Comando) => Promise<string>
  ficha: Ficha | null
  setFicha: (f: Ficha | null) => void
  recarregar: () => void
}
const Ctx = createContext<Valor | null>(null)
export const useOperacao = () => useContext(Ctx)!
/** A letra que abre o nome do silo é a da bateria. */
const bateriaDe = (s: string) => s.charAt(0)
const primeiro = (o: Operacao, u: string) => o.alertas.find((a: Alerta) => a.unidade === u && a.silo)?.silo ?? ''

export function Operando({ children, espera }: { children: ReactNode; espera: (erro: string) => ReactNode }) {
  const [o, setO] = useState<Operacao | null>(null),
    [alvo, setAlvo] = useState<Alvo>({ u: '', b: '', s: '' }),
    [folha, setFolha] = useState(false),
    [fora, setFora] = useState(''),
    [ficha, setFicha] = useState<Ficha | null>(null),
    [aviso, setAviso] = useState<Valor['aviso']>(null),
    vez = useRef(0),
    atual = useRef(alvo),
    limpa = useRef(0)
  atual.current = alvo
  const q = (a: Alvo) => `/painel/operacao?${new URLSearchParams({ u: a.u, b: a.b, s: a.s })}`
  const buscar = useCallback(async (a: Alvo) => {
    const n = ++vez.current
    try {
      const r = await api<Operacao>(q(a))
      // Resposta atrasada de uma tela que já mudou não vale mais.
      if (n !== vez.current) return
      setO(r)
      setFora('')
      if (!a.u) {
        const u = r.unidade.slug,
          s = primeiro(r, u) || r.unidade.silos[0].id
        setAlvo({ u, s, b: bateriaDe(s) })
      }
    } catch (e) {
      if (n === vez.current) setFora((e as ErroApi).message)
    }
  }, [])
  useEffect(() => {
    void buscar(alvo)
    const t = setInterval(() => document.hidden || void buscar(atual.current), CADA)
    return () => clearInterval(t)
  }, [alvo, buscar])
  if (!o || !alvo.u) return espera(fora)
  const avisar = (texto: string, erro = false) => {
    setAviso({ texto, erro })
    clearTimeout(limpa.current)
    limpa.current = window.setTimeout(() => setAviso(null), 3200)
  }
  const irUnidade = (u: string) => {
    const s = primeiro(o, u)
    setAlvo({ u, s, b: s ? bateriaDe(s) : '' })
    setFolha(false)
  }
  const v: Valor = {
    o,
    alvo,
    folha,
    fora,
    aviso,
    silo: o.abertos.find(s => s.id === alvo.s) ?? o.abertos[0],
    irUnidade,
    irBateria: b => setAlvo({ ...alvo, b, s: '' }),
    irSilo: (s, u = alvo.u) => {
      setAlvo({ u, s, b: bateriaDe(s) })
      setFolha(true)
    },
    fechar: () => setFolha(false),
    ficha,
    setFicha,
    /** Depois de trocar a origem ou a divisão dos silos, o silo escolhido pode nem existir mais. */
    recarregar: () => (setFolha(false), setAlvo({ u: alvo.u, b: '', s: '' })),
    mandar: async c => {
      try {
        const a = atual.current,
          r = await api<{ feito: string; operacao: Operacao }>(`/painel/operacao?${new URLSearchParams({ b: a.b, s: a.s })}`, 'POST', c)
        if (c.unidade === a.u) {
          vez.current++
          setO(r.operacao)
        } else void buscar(a)
        avisar(r.feito)
        return ''
      } catch (e) {
        const x = e as ErroApi,
          texto = Object.values(x.campos ?? {})[0] ?? x.message
        avisar(texto, true)
        return texto
      }
    },
  }
  return <Ctx value={v}>{children}</Ctx>
}
