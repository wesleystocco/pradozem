/** De onde vêm os dados da operação: escolha entre os da empresa e os de exemplo, divisão dos silos e chave dos sensores. */
import { Plus, Trash2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import type { Construcao, Planta } from '../../../shared/operacao.ts'
import { UNIDADES } from '../../../shared/unidades.ts'
import { api, type ErroApi } from '../api.ts'
import { t0 } from '../comp/base.tsx'
import { useOperacao } from '../gestor/dados.tsx'
import { numero } from '../gestor/Lancar.tsx'

interface Estado {
  modo: 'real' | 'exemplo' | null
  plantas: Record<string, Planta>
  chave: string | null
}
const TIPOS: Record<Construcao, string> = { metalico: 'Silos metálicos', concreto: 'Silos de concreto', armazem: 'Graneleiro ou armazém' }

export function Dados() {
  const { recarregar } = useOperacao(),
    [e, setE] = useState<Estado | null>(null),
    [erro, setErro] = useState(''),
    ler = useCallback(() => api<Estado>('/painel/dados').then(setE, (x: ErroApi) => setErro(x.message)), [])
  useEffect(() => void ler(), [ler])
  if (!e) return <p className="g-nota">{erro || 'Carregando'}</p>
  const usar = (modo: 'real' | 'exemplo') => api('/painel/dados/modo', 'PUT', { modo }).then(() => (setErro(''), recarregar(), ler()), (x: ErroApi) => setErro(x.message))
  return (
    <div className="dados">
      <section className="folha">
        <h2>O que o painel mostra</h2>
        <div className="perfis" role="group" aria-label="Origem dos dados">
          <button type="button" aria-pressed={e.modo === 'real'} onClick={() => usar('real')}>
            <b>Dados da empresa</b> o que a equipe lança e os sensores mandam, gravado no banco
          </button>
          <button type="button" aria-pressed={e.modo !== 'real'} onClick={() => usar('exemplo')}>
            <b>Dados de exemplo</b> uma operação inventada, para treinar e apresentar
          </button>
        </div>
        <p className="cmd-nota">Trocar não apaga nada: os dados da empresa continuam guardados.</p>
        {erro && (
          <p className="falha" role="alert">
            {erro}
          </p>
        )}
        <h2>Movimentos do estoque</h2>
        <p className="cmd-nota">Toda entrada, saída e ajuste, com data, veículo e quem lançou.</p>
        <a className="bt bt-fio" href="/api/painel/movimentos" download>
          Baixar planilha
        </a>
      </section>
      <Divisao plantas={e.plantas} pronto={() => (ler(), recarregar())} />
      <Chave desde={e.chave} pronto={ler} />
    </div>
  )
}

type LinhaP = { id: string; nome: string; construcao: Construcao; n: string; cap: string }
const emTexto = (p: Planta): LinhaP[] => p.map(b => ({ ...b, n: String(b.n), cap: b.cap.toLocaleString('pt-BR') }))
function Divisao({ plantas, pronto }: { plantas: Record<string, Planta>; pronto: () => void }) {
  const [u, setU] = useState(UNIDADES[0].slug),
    [l, setL] = useState(() => emTexto(plantas[u])),
    [msg, setMsg] = useState(''),
    [ruim, setRuim] = useState(false),
    muda = (i: number, x: Partial<LinhaP>) => setL(l.map((y, j) => (j === i ? { ...y, ...x } : y))),
    total = l.reduce((s, b) => s + (numero(b.n) * numero(b.cap) || 0), 0),
    letra = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').find(x => !l.some(b => b.id === x))
  const troca = (s: string) => {
    setU(s)
    setL(emTexto(plantas[s]))
    setMsg('')
  }
  const gravar = () =>
    api<{ feito: string }>(`/painel/dados/planta/${u}`, 'PUT', l.map(b => ({ ...b, n: numero(b.n) || 0, cap: numero(b.cap) || 0 }))).then(
      r => (setRuim(false), setMsg(r.feito), pronto()),
      (x: ErroApi) => (setRuim(true), setMsg(Object.values(x.campos ?? {})[0] ?? x.message)),
    )
  return (
    <section className="folha">
      <h2>Silos de cada unidade</h2>
      <p className="cmd-nota">Ajuste para ficar igual ao que existe no pátio. A letra dá nome aos silos: A1, A2, A3.</p>
      <label className="d-un">
        Unidade
        <select value={u} onChange={e => troca(e.target.value)}>
          {UNIDADES.map(x => (
            <option key={x.slug} value={x.slug}>
              {x.nome}
            </option>
          ))}
        </select>
      </label>
      <ul className="d-bat">
        {l.map((b, i) => (
          <li key={b.id}>
            <b>{b.id}</b>
            <label>
              Nome
              <input value={b.nome} maxLength={30} onChange={e => muda(i, { nome: e.target.value })} />
            </label>
            <label>
              Tipo
              <select value={b.construcao} onChange={e => muda(i, { construcao: e.target.value as Construcao })}>
                {Object.entries(TIPOS).map(([k, n]) => (
                  <option key={k} value={k}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Quantos
              <input inputMode="numeric" value={b.n} onChange={e => muda(i, { n: e.target.value })} />
            </label>
            <label>
              Toneladas em cada
              <input inputMode="decimal" value={b.cap} onChange={e => muda(i, { cap: e.target.value })} />
            </label>
            <button type="button" className="g-ic" aria-label={`Tirar ${b.nome}`} disabled={l.length < 2} onClick={() => setL(l.filter((_, j) => j !== i))}>
              <Trash2 />
            </button>
          </li>
        ))}
      </ul>
      <p className="cmd-nota">Total: {t0(total)} t</p>
      <div className="d-acoes">
        {letra && l.length < 20 && (
          <button type="button" className="bt bt-fio" onClick={() => setL([...l, { id: letra, nome: `Bateria ${letra}`, construcao: 'metalico', n: '4', cap: '1.000' }])}>
            <Plus aria-hidden="true" /> Bateria
          </button>
        )}
        <button type="button" className="bt bt-grao" onClick={gravar}>
          Salvar silos
        </button>
      </div>
      <p role="status" className={ruim ? 'falha' : 'cmd-nota'}>
        {msg}
      </p>
    </section>
  )
}

function Chave({ desde, pronto }: { desde: string | null; pronto: () => void }) {
  const [nova, setNova] = useState(''),
    [certeza, setCerteza] = useState(false),
    [erro, setErro] = useState(''),
    falhou = (x: ErroApi) => setErro(x.message)
  const gerar = () =>
    desde && !certeza
      ? setCerteza(true)
      : api<{ chave: string }>('/painel/dados/chave', 'POST', {}).then(r => {
          setNova(r.chave)
          setCerteza(false)
          pronto()
        }, falhou)
  return (
    <section className="folha">
      <h2>Sensores e rastreadores</h2>
      <p className="cmd-nota">Com esta chave, a termometria manda as temperaturas e o rastreador manda a posição dos caminhões, sem ninguém digitar. Entregue-a só a quem instala os equipamentos.</p>
      {nova ? (
        <>
          <input className="d-chave" readOnly aria-label="Chave dos sensores" value={nova} onFocus={e => e.target.select()} />
          <p className="cmd-nota">Copie agora: ela não aparece de novo.</p>
        </>
      ) : (
        <p>{desde ? `Chave ativa desde ${new Date(desde).toLocaleDateString('pt-BR')}.` : 'Nenhuma chave ativa.'}</p>
      )}
      <div className="d-acoes">
        <button type="button" className="bt bt-fio" onClick={gerar}>
          {certeza ? 'Confirmar: a chave atual para de valer' : desde ? 'Trocar a chave' : 'Gerar chave'}
        </button>
        {desde && (
          <button type="button" className="bt bt-fio" onClick={() => api('/painel/dados/chave', 'DELETE').then(() => (setNova(''), pronto()), falhou)}>
            Cancelar a chave
          </button>
        )}
      </div>
      {erro && (
        <p className="falha" role="alert">
          {erro}
        </p>
      )}
    </section>
  )
}
