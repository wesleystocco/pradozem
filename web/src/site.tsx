/** Dados do site: começa com o que foi publicado na montagem e atualiza com o painel. */
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react'
import { CONFIG_INICIAL } from '../../shared/esquemas.ts'
import { UNIDADES } from '../../shared/unidades.ts'
import { api, type DadosSite } from './api.ts'

type Estado = DadosSite & { pronto: boolean; recarregar: () => void }
const inicial: DadosSite = { unidades: UNIDADES, vagas: [], config: CONFIG_INICIAL }
const Ctx = createContext<Estado>({ ...inicial, pronto: false, recarregar: () => {} })
export function Site({ children }: { children: ReactNode }) {
  const [d, setD] = useState(inicial),
    [pronto, setPronto] = useState(false)
  const recarregar = () => {
    api<DadosSite>('/site')
      .then(setD)
      // Sem servidor, o site continua com os dados da montagem.
      .catch(() => {})
      .finally(() => setPronto(true))
  }
  useEffect(recarregar, [])
  return <Ctx value={{ ...d, pronto, recarregar }}>{children}</Ctx>
}
export const useSite = () => useContext(Ctx)
