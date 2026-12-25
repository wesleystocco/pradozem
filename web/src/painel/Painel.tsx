/** Área interna: a operação para quem gere, e os módulos do escritório para quem cuida deles. */
import { Bell, Briefcase, Database, Globe, Inbox, LogOut, Menu, Route, ShieldCheck, FastForward, FileUser, Phone, UserRound, Warehouse, X } from 'lucide-react'
import { type ComponentType, type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { PAPEIS, pode, type Recurso, type Usuario } from '../../../shared/esquemas.ts'
import type { Alerta } from '../../../shared/operacao.ts'
import { DEMO } from '../ambiente.ts'
import { api, type ErroApi, sair } from '../api.ts'
import { cx, Logo } from '../comp/base.tsx'
import { FUNDO_UNIDADE } from '../comp/fotos.ts'
import { Avisos } from '../gestor/Avisos.tsx'
import { Central } from '../gestor/Central.tsx'
import { Operando, useOperacao } from '../gestor/dados.tsx'
import { Estrada } from '../gestor/Estrada.tsx'
import { Fichas } from '../gestor/Lancar.tsx'
import '../estilos/gestor.css'
import { Dados } from './Dados.tsx'
import { Acessos, Ajustes, Candidaturas, Entrada, PainelUnidades, PainelVagas, Pedidos } from './Modulos.tsx'

type Secao = 'silos' | 'estrada' | 'alertas' | 'dados' | 'leads' | 'candidaturas' | 'vagas' | 'unidades' | 'config' | 'usuarios'
const SECOES: [Secao, string, Recurso, ComponentType][] = [
  ['silos', 'Silos', 'operacao', Warehouse],
  ['estrada', 'Estrada', 'operacao', Route],
  ['alertas', 'Alertas', 'operacao', Bell],
  ['leads', 'Pedidos', 'leads', Inbox],
  ['candidaturas', 'Currículos', 'candidaturas', FileUser],
  ['vagas', 'Vagas', 'vagas', Briefcase],
  ['unidades', 'Unidades', 'unidades', Globe],
  ['config', 'Contatos', 'config', Phone],
  ...(DEMO ? [] : ([['dados', 'Dados', 'dados', Database]] as [Secao, string, Recurso, ComponentType][])),
  ['usuarios', 'Acessos', 'usuarios', ShieldCheck],
]
const NA_BARRA = 4

function Menus({ s, ir, minhas, conta, eu, sairDaqui }: { s: Secao; ir: (s: Secao) => void; minhas: typeof SECOES; conta: number; eu: Usuario; sairDaqui: () => void }) {
  const [mais, setMais] = useState(false),
    [aConta, setConta] = useState(false),
    barra = minhas.length > NA_BARRA + 1 ? minhas.slice(0, NA_BARRA) : minhas,
    resto = minhas.slice(barra.length),
    Item = ([k, n, , I]: (typeof SECOES)[number]) => (
      <button key={k} type="button" aria-current={s === k ? 'page' : undefined} onClick={() => (ir(k), setMais(false))}>
        <I aria-hidden="true" />
        <span>{n}</span>
        {k === 'alertas' && conta > 0 && <em aria-label={`${conta} alertas`}>{conta}</em>}
      </button>
    )
  return (
    <>
      <header className="g-topo">
        <Link to="/" aria-label="Ver o site">
          <Logo branca />
        </Link>
        <nav aria-label="Painel">{minhas.map(Item)}</nav>
        <Relogio />
        <button type="button" className="g-ic" title="Sua conta" aria-label="Sua conta" onClick={() => setConta(true)}>
          <UserRound />
        </button>
      </header>
      {mais && (
        <>
          <div className="veu" onClick={() => setMais(false)} />
          <div className="g-mais vidro">
            <p>
              <b>{eu.nome}</b>
              {PAPEIS[eu.papel]}
            </p>
            {resto.map(Item)}
            <Link to="/">
              <Globe aria-hidden="true" />
              <span>Ver o site</span>
            </Link>
            <button type="button" onClick={() => (setMais(false), setConta(true))}>
              <UserRound aria-hidden="true" />
              <span>Trocar senha</span>
            </button>
            <button type="button" onClick={sairDaqui}>
              <LogOut aria-hidden="true" />
              <span>Sair</span>
            </button>
          </div>
        </>
      )}
      {aConta && <Conta eu={eu} fechar={() => setConta(false)} sairDaqui={sairDaqui} />}
      <nav className="g-barra" aria-label="Painel, no celular">
        {barra.map(Item)}
        <button type="button" aria-expanded={mais} onClick={() => setMais(!mais)}>
          {mais ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          <span>Mais</span>
        </button>
      </nav>
    </>
  )
}
function Conta({ eu, fechar, sairDaqui }: { eu: Usuario; fechar: () => void; sairDaqui: () => void }) {
  const ref = useRef<HTMLDialogElement>(null),
    [atual, setAtual] = useState(''),
    [nova, setNova] = useState(''),
    [erro, setErro] = useState(''),
    [feito, setFeito] = useState(false)
  useEffect(() => ref.current?.showModal(), [])
  const trocar = (e: FormEvent) => {
    e.preventDefault()
    setErro('')
    void api('/painel/senha', 'PUT', { atual, nova }).then(
      () => (setFeito(true), setAtual(''), setNova('')),
      (x: ErroApi) => setErro(Object.values(x.campos ?? {})[0] ?? x.message),
    )
  }
  return (
    <dialog ref={ref} className="ficha" aria-label="Sua conta" onClose={fechar}>
      <form onSubmit={trocar} noValidate>
        <header>
          <h2>{eu.nome}</h2>
          <button type="button" className="g-ic" aria-label="Fechar" onClick={fechar}>
            <X />
          </button>
        </header>
        <p className="g-nota">
          {eu.email}, {PAPEIS[eu.papel]}
        </p>
        <input type="hidden" name="username" autoComplete="username" value={eu.email} readOnly />
        <label>
          Senha atual
          <input type="password" autoComplete="current-password" value={atual} onChange={e => setAtual(e.target.value)} />
        </label>
        <label>
          Senha nova, com 12 caracteres ou mais
          <input type="password" autoComplete="new-password" value={nova} onChange={e => setNova(e.target.value)} />
        </label>
        <p className="ficha-erro" role="alert">
          {erro}
        </p>
        {feito && (
          <p className="g-nota" role="status">
            Senha trocada. Os outros aparelhos precisam entrar de novo.
          </p>
        )}
        <button type="submit" className="g-bt forte">
          Trocar senha
        </button>
        <button type="button" className="g-bt conta-sair" onClick={sairDaqui}>
          <LogOut aria-hidden="true" /> Sair
        </button>
      </form>
    </dialog>
  )
}
/** Só aparece dentro da operação: hora dos dados, conexão e o botão de adiantar a simulação. */
function Relogio() {
  const x = useOperacao()
  if (!x) return <span className="g-relogio" />
  const { o, fora, alvo, mandar } = x
  return (
    <div className="g-relogio">
      <p className={cx(fora && 'fora')}>
        <b>{new Date(o.agora).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</b>
        <span>{fora ? 'sem conexão' : o.simulado ? 'dados de exemplo' : 'dados da empresa'}</span>
      </p>
      {o.simulado && (
        <button type="button" className="g-ic" title="Adiantar 6 horas do exemplo" aria-label="Adiantar 6 horas do exemplo" onClick={() => mandar({ tipo: 'adiantar', unidade: alvo.u })}>
          <FastForward />
        </button>
      )}
    </div>
  )
}

function Corpo({ eu, minhas, sairDaqui }: { eu: Usuario; minhas: typeof SECOES; sairDaqui: () => void }) {
  const x = useOperacao(),
    [s, setS] = useState<Secao>(minhas[0][0]),
    [frota, setFrota] = useState<string | null>(null),
    ir = (k: Secao) => {
      setFrota(null)
      setS(k)
      scrollTo({ top: 0, behavior: 'instant' })
    },
    abrir = (a: Alerta) => {
      ir(a.frota ? 'estrada' : 'silos')
      setFrota(a.frota ?? null)
    },
    op = s === 'silos' || s === 'estrada' || s === 'alertas'
  return (
    <div className={cx('gestor', op ? 'op' : 'esc', `s-${s}`)}>
      <div className="g-fundo" aria-hidden="true">
        <img key={x?.alvo.u ?? '-'} src={FUNDO_UNIDADE(s === 'silos' && x ? x.alvo.u : 'passo-fundo')} alt="" />
      </div>
      <Menus s={s} ir={ir} minhas={minhas} conta={x?.o.alertas.filter(a => a.nivel !== 'aviso').length ?? 0} eu={eu} sairDaqui={sairDaqui} />
      <main id="conteudo">
        {s === 'silos' && <Central />}
        {s === 'estrada' && <Estrada key={frota} inicial={frota} />}
        {s === 'alertas' && <Avisos aoIr={abrir} />}
        {!op && <h1>{{ leads: 'Pedidos do site', candidaturas: 'Currículos recebidos', vagas: 'Vagas', unidades: 'Unidades no site', config: 'Contatos do site', dados: 'Dados da operação', usuarios: 'Quem tem acesso' }[s]}</h1>}
        {s === 'leads' && <Pedidos />}
        {s === 'candidaturas' && <Candidaturas />}
        {s === 'vagas' && <PainelVagas />}
        {s === 'unidades' && <PainelUnidades />}
        {s === 'config' && <Ajustes />}
        {s === 'usuarios' && <Acessos eu={eu} />}
        {s === 'dados' && <Dados />}
      </main>
      {x && <Fichas />}
      {x?.aviso && (
        <p className={cx('g-aviso', x.aviso.erro && 'erro')} role="status">
          {x.aviso.texto}
        </p>
      )}
    </div>
  )
}
const Fundo = ({ children }: { children: ReactNode }) => (
  <div className="gestor porta-g">
    <div className="g-fundo" aria-hidden="true">
      <img src={FUNDO_UNIDADE('passo-fundo')} alt="" />
    </div>
    {children}
  </div>
)

export default function Painel() {
  const [eu, setEu] = useState<Usuario | null | undefined>(DEMO ? null : undefined)
  useEffect(() => {
    document.title = 'Área do gestor | Pradozem'
    document.documentElement.classList.add('escuro')
    if (!DEMO) api<Usuario>('/painel/eu').then(setEu, () => setEu(null))
    // Só a área do gestor pode ser instalada como aplicativo no celular.
    const app = Object.assign(document.createElement('link'), { rel: 'manifest', href: '/painel.webmanifest' })
    if (!DEMO) document.head.append(app)
    return () => {
      app.remove()
      document.documentElement.classList.remove('escuro')
    }
  }, [])
  if (!eu)
    return (
      <Fundo>
        <main id="conteudo">{eu === null && <Entrada pronto={setEu} />}</main>
      </Fundo>
    )
  const minhas = SECOES.filter(([, , r]) => pode(eu.papel, r)),
    sairDaqui = () => void sair().then(() => setEu(null)),
    corpo = <Corpo eu={eu} minhas={minhas} sairDaqui={sairDaqui} />
  return pode(eu.papel, 'operacao') ? <Operando espera={erro => <Fundo>{erro && <p className="g-nota centro">{erro}</p>}</Fundo>}>{corpo}</Operando> : corpo
}
