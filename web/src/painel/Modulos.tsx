/** Módulos do escritório: pedidos, vagas, candidaturas, unidades, contatos do site e acessos. */
import { Download, Plus, Trash2 } from 'lucide-react'
import { type FormEvent, type ReactNode, useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { AREAS, ASSUNTOS, type Candidato, type Config, ETAPAS_CANDIDATO, ETAPAS_LEAD, type Lead, PAPEIS, type Papel, type Usuario, type Vaga, type VagaSalva } from '../../../shared/esquemas.ts'
import { MODAIS, type ModalUnidade, type Servico, SERVICOS, type Unidade } from '../../../shared/unidades.ts'
import { DEMO } from '../ambiente.ts'
import { api, baixar, entrar, type ErroApi } from '../api.ts'
import { Bt, cx, Logo, t0 } from '../comp/base.tsx'
import { Area, Campo, Falha, Lista } from '../comp/Campos.tsx'
import { GRAOS, type Grao, LISTA_GRAOS } from '../dados/graos.ts'
import { useSite } from '../site.tsx'

const quando = (s: string) => new Date(s).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
const PREFERE = { telefone: 'Telefone', whatsapp: 'WhatsApp', email: 'E-mail' }
type Erros = Record<string, string>

function useLista<X>(rota: string) {
  const [l, setL] = useState<X[] | null>(null),
    [erro, setErro] = useState(''),
    ler = useCallback(() => {
      api<X[]>(rota).then(setL, (e: ErroApi) => setErro(e.message))
    }, [rota])
  useEffect(ler, [ler])
  return { l, setL, erro, setErro, ler }
}
const Estado = ({ l, erro, vazio }: { l: unknown[] | null; erro: string; vazio: string }) => (erro ? <Falha texto={erro} /> : !l ? <p className="cmd-nota">Carregando.</p> : l.length ? null : <p className="nada">{vazio}</p>)

function Apagar({ oque, fazer }: { oque: string; fazer: () => Promise<unknown> }) {
  const [certeza, setCerteza] = useState(false),
    [erro, setErro] = useState('')
  if (!certeza)
    return (
      <button type="button" className="elo perigo" onClick={() => setCerteza(true)}>
        <Trash2 aria-hidden="true" /> Apagar
      </button>
    )
  return (
    <span className="certeza" role="alert">
      Apagar {oque} de vez?
      <button type="button" className="elo perigo" onClick={() => fazer().catch((e: ErroApi) => setErro(e.message))}>
        Sim, apagar
      </button>
      <button type="button" className="elo" onClick={() => setCerteza(false)}>
        Manter
      </button>
      {erro}
    </span>
  )
}
function Nota({ valor, salvar }: { valor: string; salvar: (v: string) => Promise<unknown> }) {
  const [v, setV] = useState(valor),
    [st, setSt] = useState('')
  return (
    <label className="nota">
      Anotação interna
      <textarea
        rows={2}
        value={v}
        maxLength={2000}
        onChange={e => setV(e.target.value)}
        onBlur={() => {
          if (v !== valor)
            salvar(v).then(
              () => setSt('Anotação salva.'),
              (e: ErroApi) => setSt(e.message),
            )
        }}
      />
      <small role="status">{st}</small>
    </label>
  )
}

export function Pedidos() {
  const { l, setL, erro, setErro } = useLista<Lead>('/painel/leads'),
    [etapa, setEtapa] = useState(''),
    [serv, setServ] = useState(''),
    [busca, setBusca] = useState(''),
    [sel, setSel] = useState<string | null>(null),
    lista = (l ?? []).filter(x => (!etapa || x.etapa === etapa) && (!serv || (serv === 'mensagem' ? x.tipo === 'mensagem' : x.cotacao?.servico === serv)) && (!busca || JSON.stringify(x).toLowerCase().includes(busca.toLowerCase()))),
    a = lista.find(x => x.id === sel) ?? null,
    p = a && (a.cotacao?.contato ?? a.mensagem!)
  const mudar = async (id: string, m: Partial<Lead>) => {
    const n = await api<Lead>(`/painel/leads/${id}`, 'PATCH', m)
    setL(l => l!.map(x => (x.id === id ? n : x)))
  }
  const o = a?.cotacao?.operacao
  return (
    <>
      <div className="etapas">
        {Object.entries(ETAPAS_LEAD).map(([k, n]) => (
          <button key={k} type="button" aria-pressed={etapa === k} onClick={() => setEtapa(etapa === k ? '' : k)}>
            <b>{l?.filter(x => x.etapa === k).length ?? 0}</b>
            {n}
          </button>
        ))}
      </div>
      <div className="filtros">
        <label>
          Tipo
          <select value={serv} onChange={e => setServ(e.target.value)}>
            <option value="">Todos</option>
            {Object.entries(SERVICOS).map(([k, n]) => (
              <option key={k} value={k}>
                {n}
              </option>
            ))}
            <option value="mensagem">Mensagens</option>
          </select>
        </label>
        <label>
          Buscar
          <input type="search" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Nome, cidade ou protocolo" />
        </label>
      </div>
      <Estado l={l} erro={erro} vazio="Nenhum pedido ainda. Os envios do site aparecem aqui." />
      <div className={cx('mestre', a && 'com-sel')}>
        <ul>
          {lista.map(x => {
            const c = x.cotacao?.contato ?? x.mensagem!
            return (
              <li key={x.id}>
                <button type="button" aria-pressed={sel === x.id} onClick={() => setSel(x.id)}>
                  <b>{c.nome}</b>
                  <time>{quando(x.criado)}</time>
                  <span>{x.cotacao ? `${SERVICOS[x.cotacao.servico]}${x.cotacao.operacao.volume ? `, ${t0(x.cotacao.operacao.volume)} ${x.cotacao.operacao.medida}` : ''}` : ASSUNTOS[x.mensagem!.assunto]}</span>
                  <em className={`et et-${x.etapa}`}>{ETAPAS_LEAD[x.etapa]}</em>
                </button>
              </li>
            )
          })}
        </ul>
        {a && p && (
          <article className="folha" key={a.id}>
            <button type="button" className="elo so-cel" onClick={() => setSel(null)}>
              Voltar para a lista
            </button>
            <h2>{p.nome}</h2>
            <p>
              {a.protocolo}
              {a.exemplo && ', registro fictício de exemplo'}
            </p>
            <div className="fila">
              <a className="bt bt-grao" href={`tel:${p.telefone.replace(/\D/g, '')}`}>
                {p.telefone}
              </a>
              <a className="bt bt-fio" href={`mailto:${p.email}?subject=${encodeURIComponent(`Pradozem: ${a.protocolo}`)}`}>
                {p.email}
              </a>
            </div>
            <dl className="tabela clara">
              {(
                [
                  ['Encaminhado para', `${a.setor} (${a.destino})`],
                  ['Por quê', a.motivo],
                  ['Aviso por e-mail', { enviado: 'Enviado', falhou: 'Falhou. O pedido está salvo aqui.', 'sem-canal': 'Envio de e-mail não configurado' }[a.aviso]],
                  ['Empresa', a.cotacao?.contato.empresa],
                  ['Cidade', a.cotacao?.contato.cidade],
                  ['Prefere', a.cotacao && PREFERE[a.cotacao.contato.preferencia]],
                  ['Grão', o?.grao && GRAOS[o.grao].nome],
                  ['Produto', o?.produto],
                  ['Volume', o?.volume && `${t0(o.volume)} ${o.medida}`],
                  ['Origem', o?.origem],
                  ['Destino', o?.destino],
                  ['Previsão', o?.previsao],
                  ['Observações', o?.info],
                  ['Mensagem', a.mensagem?.texto],
                ] as [string, ReactNode][]
              )
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
            </dl>
            <Lista nome="etapa" rotulo="Etapa" value={a.etapa} onChange={e => mudar(a.id, { etapa: e.target.value as Lead['etapa'] }).catch((e: ErroApi) => setErro(e.message))}>
              {Object.entries(ETAPAS_LEAD).map(([k, n]) => (
                <option key={k} value={k}>
                  {n}
                </option>
              ))}
            </Lista>
            <Nota valor={a.nota} salvar={nota => mudar(a.id, { nota })} />
            <Apagar oque={`o pedido ${a.protocolo}`} fazer={() => api(`/painel/leads/${a.id}`, 'DELETE').then(() => (setSel(null), setL(l => l!.filter(x => x.id !== a.id))))} />
          </article>
        )}
      </div>
    </>
  )
}

export function Candidaturas() {
  const { l, setL, erro, setErro } = useLista<Candidato>('/painel/candidatos'),
    [area, setArea] = useState(''),
    [etapa, setEtapa] = useState(''),
    [busca, setBusca] = useState(''),
    [sel, setSel] = useState<string | null>(null),
    lista = (l ?? []).filter(x => (!area || x.area === area) && (!etapa || x.etapa === etapa) && (!busca || `${x.nome} ${x.cidade} ${x.vagaTitulo} ${x.protocolo}`.toLowerCase().includes(busca.toLowerCase()))),
    a = lista.find(x => x.id === sel)
  const mudar = async (id: string, m: Partial<Candidato>) => {
    const n = await api<Candidato>(`/painel/candidatos/${id}`, 'PATCH', m)
    setL(l => l!.map(x => (x.id === id ? n : x)))
  }
  const abrir = async (x: Candidato) => {
    try {
      const u = URL.createObjectURL(await baixar(`/painel/candidatos/${x.id}/curriculo`)),
        e = document.createElement('a')
      e.href = u
      e.download = x.arquivo.nome
      e.click()
      setTimeout(() => URL.revokeObjectURL(u), 5000)
    } catch (e) {
      setErro((e as ErroApi).message)
    }
  }
  return (
    <>
      <div className="etapas">
        {Object.entries(ETAPAS_CANDIDATO).map(([k, n]) => (
          <button key={k} type="button" aria-pressed={etapa === k} onClick={() => setEtapa(etapa === k ? '' : k)}>
            <b>{l?.filter(x => x.etapa === k).length ?? 0}</b>
            {n}
          </button>
        ))}
      </div>
      <div className="filtros">
        <label>
          Área
          <select value={area} onChange={e => setArea(e.target.value)}>
            <option value="">Todas</option>
            {Object.entries(AREAS).map(([k, n]) => (
              <option key={k} value={k}>
                {n}
              </option>
            ))}
          </select>
        </label>
        <label>
          Buscar
          <input type="search" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Nome, cidade ou vaga" />
        </label>
      </div>
      <Estado l={l} erro={erro} vazio="Nenhum currículo recebido ainda." />
      <div className={cx('mestre', a && 'com-sel')}>
        <ul>
          {lista.map(x => (
            <li key={x.id}>
              <button type="button" aria-pressed={sel === x.id} onClick={() => setSel(x.id)}>
                <b>{x.nome}</b>
                <time>{quando(x.criado)}</time>
                <span>
                  {x.vagaTitulo}, {x.cidade}
                </span>
                <em className={`et et-${x.etapa}`}>{ETAPAS_CANDIDATO[x.etapa]}</em>
              </button>
            </li>
          ))}
        </ul>
        {a && (
          <article className="folha" key={a.id}>
            <button type="button" className="elo so-cel" onClick={() => setSel(null)}>
              Voltar para a lista
            </button>
            <h2>{a.nome}</h2>
            <p>
              {a.protocolo}
              {a.exemplo && ', registro fictício de exemplo'}
            </p>
            <div className="fila">
              <Bt onClick={() => abrir(a)}>
                <Download aria-hidden="true" /> Baixar currículo
              </Bt>
              <a className="bt bt-fio" href={`mailto:${a.email}`}>
                {a.email}
              </a>
            </div>
            <dl className="tabela clara">
              <div>
                <dt>Vaga</dt>
                <dd>{a.vagaTitulo}</dd>
              </div>
              <div>
                <dt>Área</dt>
                <dd>{AREAS[a.area]}</dd>
              </div>
              <div>
                <dt>Cidade</dt>
                <dd>{a.cidade}</dd>
              </div>
              <div>
                <dt>Telefone</dt>
                <dd>{a.telefone}</dd>
              </div>
              {a.linkedin && (
                <div>
                  <dt>LinkedIn</dt>
                  <dd>
                    <a href={a.linkedin.replace(/^(https?:\/\/)?/i, 'https://')} target="_blank" rel="noopener noreferrer nofollow">
                      Abrir perfil
                    </a>
                  </dd>
                </div>
              )}
            </dl>
            <Lista nome="etapa" rotulo="Etapa" value={a.etapa} onChange={e => mudar(a.id, { etapa: e.target.value as Candidato['etapa'] }).catch((e: ErroApi) => setErro(e.message))}>
              {Object.entries(ETAPAS_CANDIDATO).map(([k, n]) => (
                <option key={k} value={k}>
                  {n}
                </option>
              ))}
            </Lista>
            <Nota valor={a.nota} salvar={nota => mudar(a.id, { nota })} />
            <Apagar oque="os dados e o currículo" fazer={() => api(`/painel/candidatos/${a.id}`, 'DELETE').then(() => (setSel(null), setL(l => l!.filter(x => x.id !== a.id))))} />
          </article>
        )}
      </div>
    </>
  )
}

const linhas = (s: string) => s.split('\n').map(x => x.trim()).filter(Boolean)
function FormVaga({ v, feito }: { v: VagaSalva | null; feito: () => void }) {
  const { unidades } = useSite(),
    [d, setD] = useState({ titulo: v?.titulo ?? '', unidade: v?.unidade ?? '', area: v?.area ?? '', contrato: v?.contrato ?? 'CLT', descricao: v?.descricao ?? '', requisitos: v?.requisitos.join('\n') ?? '', beneficios: v?.beneficios.join('\n') ?? '', publicada: v?.publicada ?? false }),
    [erros, setErros] = useState<Erros>({}),
    [falha, setFalha] = useState(''),
    m = (k: keyof typeof d) => (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value })
  const salvar = async (e: FormEvent) => {
    e.preventDefault()
    try {
      await api(v ? `/painel/vagas/${v.id}` : '/painel/vagas', v ? 'PUT' : 'POST', { ...d, requisitos: linhas(d.requisitos), beneficios: linhas(d.beneficios), ...(v?.exemplo && { exemplo: true }) } as Vaga)
      feito()
    } catch (x) {
      setErros((x as ErroApi).campos)
      setFalha((x as ErroApi).message)
    }
  }
  return (
    <form className="folha" onSubmit={salvar} noValidate>
      <h2>{v ? 'Editar vaga' : 'Nova vaga'}</h2>
      <div className="campos">
        <Campo nome="titulo" rotulo="Título" value={d.titulo} onChange={m('titulo')} erro={erros.titulo} largo />
        <Lista nome="vunidade" rotulo="Cidade" value={d.unidade} onChange={m('unidade')} erro={erros.unidade}>
          <option value="">Escolha</option>
          {unidades.map(u => (
            <option key={u.slug} value={u.slug}>
              {u.nome}
            </option>
          ))}
        </Lista>
        <Lista nome="varea" rotulo="Área" value={d.area} onChange={m('area')} erro={erros.area}>
          <option value="">Escolha</option>
          {Object.entries(AREAS).map(([k, n]) => (
            <option key={k} value={k}>
              {n}
            </option>
          ))}
        </Lista>
        <Campo nome="contrato" rotulo="Contrato" value={d.contrato} onChange={m('contrato')} erro={erros.contrato} />
        <Area nome="descricao" rotulo="O que a pessoa vai fazer" value={d.descricao} onChange={m('descricao')} erro={erros.descricao} largo />
        <Area nome="requisitos" rotulo="O que é preciso" opcional ajuda="Um item por linha." value={d.requisitos} onChange={m('requisitos')} largo />
        <Area nome="beneficios" rotulo="Benefícios" opcional ajuda="Um item por linha." value={d.beneficios} onChange={m('beneficios')} largo />
      </div>
      <label className="marca">
        <input type="checkbox" checked={d.publicada} onChange={e => setD({ ...d, publicada: e.target.checked })} /> Publicada no site
      </label>
      <Falha texto={falha} />
      <div className="fila">
        <Bt tom="fio" onClick={feito}>
          Cancelar
        </Bt>
        <button type="submit" className="bt bt-grao">
          Salvar vaga
        </button>
      </div>
    </form>
  )
}
export function PainelVagas() {
  const { l, erro, ler } = useLista<VagaSalva>('/painel/vagas'),
    { recarregar, unidades } = useSite(),
    [ed, setEd] = useState<VagaSalva | 'nova' | null>(null),
    feito = () => (setEd(null), ler(), recarregar())
  if (ed) return <FormVaga v={ed === 'nova' ? null : ed} feito={feito} />
  return (
    <>
      <Bt onClick={() => setEd('nova')}>
        <Plus aria-hidden="true" /> Nova vaga
      </Bt>
      <Estado l={l} erro={erro} vazio="Nenhuma vaga cadastrada. Crie a primeira." />
      <ul className="linhas">
        {l?.map(v => (
          <li key={v.id}>
            <div>
              <b>{v.titulo}</b>
              <span>
                {unidades.find(u => u.slug === v.unidade)?.nome}, {AREAS[v.area]}
              </span>
            </div>
            <em className={cx('et', v.publicada ? 'et-fechado' : 'et-perdido')}>{v.publicada ? 'No site' : 'Rascunho'}</em>
            <button type="button" className="elo" onClick={() => setEd(v)}>
              Editar
            </button>
            <Apagar oque="a vaga" fazer={() => api(`/painel/vagas/${v.id}`, 'DELETE').then(feito)} />
          </li>
        ))}
      </ul>
    </>
  )
}

function FormUnidade({ u, feito }: { u: Unidade; feito: () => void }) {
  const [d, setD] = useState({ ...u, telefones: u.telefones.join('\n'), estrutura: u.estrutura.join('\n'), mil: String(u.mil) }),
    [erros, setErros] = useState<Erros>({}),
    [falha, setFalha] = useState(''),
    m = (k: keyof typeof d) => (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value }),
    Marcas = <K extends string>({ campo, titulo, op }: { campo: 'modais' | 'servicos' | 'graos'; titulo: string; op: [K, string][] }) => (
      <fieldset className="marcas-op largo">
        <legend>{titulo}</legend>
        {op.map(([k, n]) => {
          const l = d[campo] as string[]
          return (
            <label key={k} className="marca">
              <input type="checkbox" checked={l.includes(k)} onChange={() => setD({ ...d, [campo]: l.includes(k) ? l.filter(x => x !== k) : [...l, k] })} /> {n}
            </label>
          )
        })}
        {erros[campo] && <p className="erro">{erros[campo]}</p>}
      </fieldset>
    )
  const salvar = async (e: FormEvent) => {
    e.preventDefault()
    try {
      await api(`/painel/unidades/${u.slug}`, 'PUT', { ...d, mil: Number(d.mil.replace(',', '.')), telefones: linhas(d.telefones), estrutura: linhas(d.estrutura) })
      feito()
    } catch (x) {
      setErros((x as ErroApi).campos)
      setFalha((x as ErroApi).message)
    }
  }
  return (
    <form className="folha" onSubmit={salvar} noValidate>
      <h2>{u.nome}</h2>
      <div className="campos">
        <Campo nome="endereco" rotulo="Endereço" value={d.endereco} onChange={m('endereco')} erro={erros.endereco} />
        <Campo nome="bairro" rotulo="Bairro" opcional value={d.bairro} onChange={m('bairro')} />
        <Area nome="telefones" rotulo="Telefones" ajuda="Um por linha." rows={2} value={d.telefones} onChange={m('telefones')} erro={erros['telefones.0']} />
        <Campo nome="whatsapp" rotulo="WhatsApp" opcional ajuda="Com 55 e DDD. Vazio: o site mostra o telefone." value={d.whatsapp} onChange={m('whatsapp')} erro={erros.whatsapp} />
        <Campo nome="uemail" rotulo="E-mail que recebe os pedidos" type="email" value={d.email} onChange={m('email')} erro={erros.email} />
        <Campo nome="horario" rotulo="Horário" opcional value={d.horario} onChange={m('horario')} />
        <Campo nome="capacidade" rotulo="Capacidade, como aparece no site" value={d.capacidade} onChange={m('capacidade')} erro={erros.capacidade} />
        <Campo nome="mil" rotulo="Capacidade em mil toneladas" ajuda="Usada nas comparações." inputMode="decimal" value={d.mil} onChange={m('mil')} erro={erros.mil} />
        <Area nome="resumo" rotulo="Apresentação" value={d.resumo} onChange={m('resumo')} erro={erros.resumo} largo />
        <Area nome="estrutura" rotulo="Estrutura" ajuda="Um item por linha." value={d.estrutura} onChange={m('estrutura')} largo />
        {Marcas({ campo: 'servicos', titulo: 'Serviços', op: Object.entries(SERVICOS) as [Servico, string][] })}
        {Marcas({ campo: 'modais', titulo: 'Modais', op: Object.entries(MODAIS) as [ModalUnidade, string][] })}
        {Marcas({ campo: 'graos', titulo: 'Grãos', op: LISTA_GRAOS.map(g => [g, GRAOS[g].nome] as [Grao, string]) })}
      </div>
      <label className="marca">
        <input type="checkbox" checked={d.ativo} onChange={e => setD({ ...d, ativo: e.target.checked })} /> Mostrar no site
      </label>
      <Falha texto={falha} />
      <div className="fila">
        <Bt tom="fio" onClick={feito}>
          Cancelar
        </Bt>
        <button type="submit" className="bt bt-grao">
          Salvar unidade
        </button>
      </div>
    </form>
  )
}
export function PainelUnidades() {
  const { l, erro, ler } = useLista<Unidade>('/painel/unidades'),
    { recarregar } = useSite(),
    [ed, setEd] = useState<Unidade | null>(null)
  if (ed) return <FormUnidade u={ed} feito={() => (setEd(null), ler(), recarregar())} />
  return (
    <>
      <Estado l={l} erro={erro} vazio="" />
      <ul className="linhas">
        {l?.map(u => (
          <li key={u.slug}>
            <div>
              <b>{u.nome}</b>
              <span>
                {u.capacidade}. {u.whatsapp ? `WhatsApp ${u.whatsapp}` : 'Sem WhatsApp'}
              </span>
            </div>
            <em className={cx('et', u.ativo ? 'et-fechado' : 'et-perdido')}>{u.ativo ? 'No site' : 'Oculta'}</em>
            <button type="button" className="elo" onClick={() => setEd(u)}>
              Editar
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

export function Ajustes() {
  const [d, setD] = useState<Config | null>(null),
    { recarregar } = useSite(),
    [erros, setErros] = useState<Erros>({}),
    [msg, setMsg] = useState('')
  useEffect(() => {
    api<Config>('/painel/config').then(setD, (e: ErroApi) => setMsg(e.message))
  }, [])
  if (!d) return <p className="cmd-nota">{msg || 'Carregando.'}</p>
  const salvar = async (e: FormEvent) => {
    e.preventDefault()
    setErros({})
    try {
      setD(await api<Config>('/painel/config', 'PUT', d))
      setMsg('Configurações salvas. O site já usa os novos contatos.')
      recarregar()
    } catch (x) {
      setErros((x as ErroApi).campos)
      setMsg((x as ErroApi).message)
    }
  }
  return (
    <form className="folha" onSubmit={salvar} noValidate>
      <h2>WhatsApp por assunto</h2>
      <p>Com 55 e DDD. Onde estiver vazio, o site oferece telefone e e-mail.</p>
      <div className="campos">
        {(
          [
            ['armazenagem', 'Armazenagem'],
            ['fretes', 'Fretes'],
            ['rh', 'Recursos humanos'],
            ['geral', 'Outros assuntos'],
          ] as const
        ).map(([k, n]) => (
          <Campo key={k} nome={`w-${k}`} rotulo={n} opcional inputMode="tel" value={d.whatsapp[k]} onChange={e => setD({ ...d, whatsapp: { ...d.whatsapp, [k]: e.target.value } })} erro={erros[`whatsapp.${k}`]} />
        ))}
      </div>
      <h2>E-mail que recebe cada assunto</h2>
      <div className="campos">
        {(
          [
            ['armazenagem', 'Armazenagem'],
            ['logistica', 'Transporte'],
            ['warrant', 'Warrant'],
            ['fertilizantes', 'Fertilizantes'],
            ['rh', 'Recursos humanos'],
            ['privacidade', 'Privacidade'],
            ['geral', 'Contato geral'],
          ] as const
        ).map(([k, n]) => (
          <Campo key={k} nome={`e-${k}`} rotulo={n} type="email" value={d.email[k]} onChange={e => setD({ ...d, email: { ...d.email, [k]: e.target.value } })} erro={erros[`email.${k}`]} />
        ))}
        <Campo nome="telefone" rotulo="Telefone geral" value={d.telefone} onChange={e => setD({ ...d, telefone: e.target.value })} erro={erros.telefone} />
        <Campo nome="aviso" rotulo="Aviso no topo do site" opcional ajuda="Ex.: horário especial de safra." value={d.aviso} onChange={e => setD({ ...d, aviso: e.target.value })} erro={erros.aviso} />
      </div>
      <button type="submit" className="bt bt-grao">
        Salvar configurações
      </button>
      <p role="status" className="cmd-nota">
        {msg}
      </p>
    </form>
  )
}

export function Acessos({ eu }: { eu: Usuario }) {
  const { l, erro, ler } = useLista<Usuario>('/painel/usuarios'),
    r = useLista<{ id: string; criado: string; quem: string; acao: string; alvo: string }>('/painel/registro'),
    vazio = { nome: '', email: '', papel: 'gestor' as Papel, unidade: '', senha: '' },
    { unidades } = useSite(),
    [d, setD] = useState(vazio),
    [erros, setErros] = useState<Erros>({}),
    [falha, setFalha] = useState(''),
    m = (k: keyof typeof d) => (e: { target: { value: string } }) => setD({ ...d, [k]: e.target.value })
  const criar = async (e: FormEvent) => {
    e.preventDefault()
    try {
      await api('/painel/usuarios', 'POST', { ...d, unidade: d.papel === 'operador' ? d.unidade : undefined })
      setD(vazio)
      setErros({})
      setFalha('')
      ler()
      r.ler()
    } catch (x) {
      setErros((x as ErroApi).campos)
      setFalha((x as ErroApi).message)
    }
  }
  return (
    <div className="duas-col">
      <div>
        <Estado l={l} erro={erro} vazio="" />
        <ul className="linhas">
          {l?.map(u => (
            <li key={u.id}>
              <div>
                <b>{u.nome}</b>
                <span>
                  {u.email}, {PAPEIS[u.papel]}
                  {u.unidade && ` (${unidades.find(x => x.slug === u.unidade)?.nome ?? u.unidade})`}
                </span>
              </div>
              {u.id !== eu.id && <Apagar oque={`o acesso de ${u.nome}`} fazer={() => api(`/painel/usuarios/${u.id}`, 'DELETE').then(ler)} />}
            </li>
          ))}
        </ul>
        <h2>Registro de atividades</h2>
        <ul className="registro">
          {r.l?.slice(0, 40).map(x => (
            <li key={x.id}>
              <time>{quando(x.criado)}</time> {x.quem}: {x.acao} {x.alvo}
            </li>
          ))}
          {r.l?.length === 0 && <li>Nada registrado ainda.</li>}
        </ul>
      </div>
      <form className="folha" onSubmit={criar} noValidate>
        <h2>Novo acesso</h2>
        <div className="campos">
          <Campo nome="unome" rotulo="Nome" value={d.nome} onChange={m('nome')} erro={erros.nome} largo />
          <Campo nome="uemail" rotulo="E-mail" type="email" value={d.email} onChange={m('email')} erro={erros.email} largo />
          <Lista nome="papel" rotulo="Perfil" value={d.papel} onChange={m('papel')} largo>
            {Object.entries(PAPEIS).map(([k, n]) => (
              <option key={k} value={k}>
                {n}
              </option>
            ))}
          </Lista>
          {d.papel === 'operador' && (
            <Lista nome="uunidade" rotulo="Unidade" ajuda="A pessoa só vê e comanda esta unidade." value={d.unidade} onChange={m('unidade')} erro={erros.unidade} largo>
              <option value="">Escolha</option>
              {unidades.map(u => (
                <option key={u.slug} value={u.slug}>
                  {u.nome}
                </option>
              ))}
            </Lista>
          )}
          <Campo nome="usenha" rotulo="Senha inicial" type="password" autoComplete="new-password" ajuda="Pelo menos 12 caracteres." value={d.senha} onChange={m('senha')} erro={erros.senha} largo />
        </div>
        <Falha texto={falha} />
        <button type="submit" className="bt bt-grao">
          Criar acesso
        </button>
      </form>
    </div>
  )
}

export function Entrada({ pronto }: { pronto: (u: Usuario) => void }) {
  const [email, setEmail] = useState(DEMO ? 'gestor@exemplo.com.br' : ''),
    [senha, setSenha] = useState(DEMO ? 'demonstracao-2026' : ''),
    [falha, setFalha] = useState(''),
    [indo, setIndo] = useState(false)
  return (
    <form
      className="folha entrada"
      onSubmit={async e => {
        e.preventDefault()
        setIndo(true)
        setFalha('')
        await entrar(email, senha).then(pronto, (x: ErroApi) => setFalha(x.message))
        setIndo(false)
      }}
      noValidate
    >
      <Logo branca />
      <h1>Área do gestor</h1>
      <p>{DEMO ? 'Demonstração: escolha quem está entrando. Todos os dados são fictícios.' : 'Acesso só para pessoas autorizadas pela Pradozem.'}</p>
      {DEMO && (
        <div className="perfis" role="group" aria-label="Entrar como">
          {[
            ['gestor@exemplo.com.br', 'Gestor', 'vê e comanda as seis unidades'],
            ['operador@exemplo.com.br', 'Operador', 'só a unidade de Cachoeira do Sul'],
            ['demo@exemplo.com.br', 'Administração', 'operação, pedidos, currículos e acessos'],
          ].map(([e, n, x]) => (
            <button key={e} type="button" aria-pressed={email === e} onClick={() => setEmail(e)}>
              <b>{n}</b> {x}
            </button>
          ))}
        </div>
      )}
      <Campo nome="email" rotulo="E-mail" type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} />
      <Campo nome="senha" rotulo="Senha" type="password" autoComplete="current-password" value={senha} onChange={e => setSenha(e.target.value)} />
      <Falha texto={falha} />
      <button type="submit" className="bt bt-grao" disabled={indo}>
        {indo ? 'Entrando' : 'Entrar'}
      </button>
      <Link className="elo" to="/">
        Voltar ao site
      </Link>
    </form>
  )
}
