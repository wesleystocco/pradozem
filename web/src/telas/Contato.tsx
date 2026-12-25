import { type FormEvent, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ASSUNTOS, type Assunto, errosPorCampo, mensagem } from '../../../shared/esquemas.ts'
import { ESCRITORIOS } from '../../../shared/unidades.ts'
import { api, type ErroApi } from '../api.ts'
import { Aceite, Area, Campo, Falha, focarErro, Isca, Lista } from '../comp/Campos.tsx'
import { ligar } from '../comp/Casca.tsx'
import { useSite } from '../site.tsx'

export function Contato() {
  const { unidades, config } = useSite(),
    [q] = useSearchParams(),
    nav = useNavigate(),
    [d, setD] = useState({ assunto: (q.get('assunto') as Assunto) in ASSUNTOS ? (q.get('assunto') as Assunto) : ('' as Assunto | ''), unidade: '', nome: '', telefone: '', email: '', texto: '' }),
    [aceite, setAceite] = useState(false),
    [isca, setIsca] = useState(''),
    [erros, setErros] = useState<Record<string, string>>({}),
    [falha, setFalha] = useState(''),
    [indo, setIndo] = useState(false),
    corrigiu = (k: string) => setErros(({ [k]: _, ...e }) => e),
    m = (k: keyof typeof d) => (e: { target: { value: string } }) => (setD({ ...d, [k]: e.target.value }), corrigiu(k))
  const enviar = async (ev: FormEvent) => {
    ev.preventDefault()
    const v = { ...d, unidade: d.assunto === 'unidade' ? d.unidade : undefined, aceite, isca },
      r = mensagem.safeParse(v),
      e = r.success ? {} : errosPorCampo(r.error)
    if (e.assunto) e.assunto = 'Escolha um assunto.'
    if (d.assunto === 'unidade' && !d.unidade) e.unidade = 'Escolha a unidade.'
    setErros(e)
    if (Object.keys(e).length) return void focarErro()
    setIndo(true)
    setFalha('')
    try {
      nav('/enviado', { state: { ...(await api<object>('/mensagens', 'POST', v)), tipo: 'mensagem' } })
    } catch (x) {
      setErros((x as ErroApi).campos ?? {})
      setFalha((x as ErroApi).message)
    } finally {
      setIndo(false)
    }
  }
  return (
    <div className="lim contato">
      <div>
        <h1>Contato</h1>
        <p>
          Para preço de armazenagem ou frete, o <Link to="/cotacao">pedido de cotação</Link> chega mais rápido a quem calcula.
        </p>
        <ul className="agenda">
          {unidades.map(u => (
            <li key={u.slug}>
              <b>
                <Link to={`/unidades/${u.slug}`}>{u.nome}</Link>
                {u.matriz && ' (matriz)'}
              </b>
              <span>
                {u.endereco}
                {u.bairro && `, ${u.bairro}`}
              </span>
              <span>
                <a href={ligar(u.telefones[0])}>{u.telefones[0]}</a>
              </span>
            </li>
          ))}
          {ESCRITORIOS.map(e => (
            <li key={e.nome}>
              <b>{e.nome} (escritório)</b>
              <span>{e.endereco}</span>
              <span>
                <a href={ligar(e.telefone)}>{e.telefone}</a>
              </span>
            </li>
          ))}
        </ul>
      </div>
      <form onSubmit={enviar} noValidate className="folha">
        <h2>Escreva para a gente</h2>
        <div className="campos">
          <Lista nome="assunto" rotulo="Assunto" value={d.assunto} onChange={m('assunto')} erro={erros.assunto} largo={d.assunto !== 'unidade'}>
            <option value="">Escolha</option>
            {Object.entries(ASSUNTOS).map(([k, n]) => (
              <option key={k} value={k}>
                {n}
              </option>
            ))}
          </Lista>
          {d.assunto === 'unidade' && (
            <Lista nome="unidade" rotulo="Unidade" value={d.unidade} onChange={m('unidade')} erro={erros.unidade}>
              <option value="">Escolha</option>
              {unidades.map(u => (
                <option key={u.slug} value={u.slug}>
                  {u.nome}
                </option>
              ))}
            </Lista>
          )}
          <Campo nome="nome" rotulo="Nome" autoComplete="name" value={d.nome} onChange={m('nome')} erro={erros.nome} largo />
          <Campo nome="telefone" rotulo="Telefone com DDD" type="tel" autoComplete="tel" value={d.telefone} onChange={m('telefone')} erro={erros.telefone} />
          <Campo nome="email" rotulo="E-mail" type="email" autoComplete="email" value={d.email} onChange={m('email')} erro={erros.email} />
          <Area nome="texto" rotulo="Mensagem" value={d.texto} onChange={m('texto')} erro={erros.texto} largo maxLength={3000} />
        </div>
        <Aceite marcado={aceite} mudar={v => (setAceite(v), corrigiu('aceite'))} erro={erros.aceite} para="responder à mensagem" />
        <Isca valor={isca} mudar={setIsca} />
        <Falha texto={falha} />
        <button type="submit" className="bt bt-verde" disabled={indo}>
          {indo ? 'Enviando' : 'Enviar mensagem'}
        </button>
        <p className="fina">Telefone geral: {config.telefone}</p>
      </form>
    </div>
  )
}
