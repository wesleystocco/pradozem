import { FileUp } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { type Area as TArea, AREAS, candidatura, CURRICULO_MAX, errosPorCampo } from '../../../shared/esquemas.ts'
import { api, type ErroApi } from '../api.ts'
import { FotoUnidade } from '../comp/base.tsx'
import { Aceite, Campo, Falha, focarErro, Isca, Lista } from '../comp/Campos.tsx'
import { useSite } from '../site.tsx'

function Candidatar({ vaga, area }: { vaga?: string; area?: TArea }) {
  const nav = useNavigate(),
    [d, setD] = useState({ nome: '', telefone: '', email: '', cidade: '', area: (area ?? '') as TArea | '', linkedin: '' }),
    [arq, setArq] = useState<File | null>(null),
    [aceite, setAceite] = useState(false),
    [isca, setIsca] = useState(''),
    [erros, setErros] = useState<Record<string, string>>({}),
    [falha, setFalha] = useState(''),
    [indo, setIndo] = useState(false),
    corrigiu = (k: string) => setErros(({ [k]: _, ...e }) => e),
    m = (k: keyof typeof d) => (e: { target: { value: string } }) => (setD({ ...d, [k]: e.target.value }), corrigiu(k))
  const enviar = async (ev: FormEvent) => {
    ev.preventDefault()
    const v = { ...d, linkedin: d.linkedin || undefined, vaga, aceite, isca },
      r = candidatura.safeParse(v),
      e = r.success ? {} : errosPorCampo(r.error)
    if (!arq) e.arquivo = 'Anexe seu currículo em PDF ou DOCX.'
    else if (!/\.(pdf|docx)$/i.test(arq.name)) e.arquivo = 'O arquivo precisa ser PDF ou DOCX.'
    else if (arq.size > CURRICULO_MAX) e.arquivo = 'Envie um arquivo de até 5 MB.'
    setErros(e)
    if (Object.keys(e).length) return void focarErro()
    setIndo(true)
    setFalha('')
    try {
      const f = new FormData()
      f.set('dados', JSON.stringify(v))
      f.set('arquivo', arq!)
      nav('/enviado', { state: { ...(await api<object>('/candidaturas', 'POST', f)), tipo: 'candidatura' } })
    } catch (x) {
      setErros((x as ErroApi).campos ?? {})
      setFalha((x as ErroApi).message)
    } finally {
      setIndo(false)
    }
  }
  return (
    <form onSubmit={enviar} noValidate className="folha" id="candidatura">
      <h2>{vaga ? 'Candidatar-se' : 'Banco de talentos'}</h2>
      {!vaga && <p>Deixe seu currículo. Quando abrir uma vaga na sua área, a equipe consulta esta lista primeiro.</p>}
      <div className="campos">
        <Campo nome="nome" rotulo="Nome completo" autoComplete="name" value={d.nome} onChange={m('nome')} erro={erros.nome} largo />
        <Campo nome="telefone" rotulo="Telefone com DDD" type="tel" autoComplete="tel" value={d.telefone} onChange={m('telefone')} erro={erros.telefone} />
        <Campo nome="email" rotulo="E-mail" type="email" autoComplete="email" value={d.email} onChange={m('email')} erro={erros.email} />
        <Campo nome="cidade" rotulo="Cidade onde mora" autoComplete="address-level2" value={d.cidade} onChange={m('cidade')} erro={erros.cidade} />
        <Lista nome="area" rotulo="Área de interesse" value={d.area} onChange={m('area')} erro={erros.area}>
          <option value="">Escolha</option>
          {Object.entries(AREAS).map(([k, n]) => (
            <option key={k} value={k}>
              {n}
            </option>
          ))}
        </Lista>
        <Campo nome="linkedin" rotulo="LinkedIn" opcional inputMode="url" placeholder="linkedin.com/in/seu-nome" value={d.linkedin} onChange={m('linkedin')} erro={erros.linkedin} largo />
        <div className={`campo largo arquivo ${erros.arquivo ? 'com-erro' : ''}`}>
          <label htmlFor="arquivo">
            <FileUp aria-hidden="true" />
            <span>
              <b>{arq ? arq.name : 'Anexar currículo'}</b>
              {arq ? 'Trocar arquivo' : 'PDF ou DOCX, até 5 MB'}
            </span>
          </label>
          <input id="arquivo" type="file" accept=".pdf,.docx" onChange={e => setArq(e.target.files?.[0] ?? null)} aria-invalid={!!erros.arquivo || undefined} aria-describedby={erros.arquivo ? 'arquivo-e' : undefined} />
          {erros.arquivo && (
            <p id="arquivo-e" className="erro">
              {erros.arquivo}
            </p>
          )}
        </div>
      </div>
      <Aceite marcado={aceite} mudar={v => (setAceite(v), corrigiu('aceite'))} erro={erros.aceite} para="processos seletivos por até 12 meses" />
      <Isca valor={isca} mudar={setIsca} />
      <Falha texto={falha} />
      <button type="submit" className="bt bt-verde" disabled={indo}>
        {indo ? 'Enviando' : 'Enviar currículo'}
      </button>
    </form>
  )
}

export function Vagas() {
  const { vagas, unidades, pronto } = useSite(),
    [cidade, setCidade] = useState(''),
    [area, setArea] = useState(''),
    lista = vagas.filter(v => (!cidade || v.unidade === cidade) && (!area || v.area === area)),
    nome = (s: string) => unidades.find(u => u.slug === s)?.nome ?? s
  return (
    <>
      <div className="un-topo">
        <div className="lim">
          <div>
            <h1>Trabalhe onde a safra passa</h1>
            <p>Operação de silos, estrada, laboratório e escritório, em seis cidades gaúchas.</p>
          </div>
          <FotoUnidade slug="bage" nome="Bagé" sizes="(max-width: 900px) 100vw, 720px" urgente />
        </div>
      </div>
      <div className="lim vagas">
        <section>
          <h2>Vagas abertas</h2>
          {vagas.length > 0 && (
            <div className="filtros">
              <label>
                Cidade
                <select value={cidade} onChange={e => setCidade(e.target.value)}>
                  <option value="">Todas</option>
                  {unidades.map(u => (
                    <option key={u.slug} value={u.slug}>
                      {u.nome}
                    </option>
                  ))}
                </select>
              </label>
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
            </div>
          )}
          {!pronto && <p className="cmd-nota">Buscando vagas.</p>}
          {pronto && !vagas.length && <p className="nada">Nenhuma vaga aberta agora. Envie seu currículo nesta página para ser lembrado na próxima.</p>}
          {vagas.length > 0 && !lista.length && <p className="nada">Nenhuma vaga com esse filtro. Tente outra cidade ou área.</p>}
          <ul className="vagas-lista">
            {lista.map(v => (
              <li key={v.id}>
                <Link to={`/trabalhe-conosco/${v.id}`}>
                  <b>{v.titulo}</b>
                  <span>{nome(v.unidade)}</span>
                  <span>
                    {AREAS[v.area]}, {v.contrato}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <Candidatar />
      </div>
    </>
  )
}

export function Vaga() {
  const { id } = useParams(),
    { vagas, unidades, pronto } = useSite(),
    v = vagas.find(v => v.id === id)
  if (!v)
    return (
      <div className="lim vazia">
        <h1>{pronto ? 'Vaga encerrada' : 'Abrindo a vaga'}</h1>
        {pronto && (
          <p>
            Ela pode ter sido preenchida. Veja as <Link to="/trabalhe-conosco">outras vagas e o banco de talentos</Link>.
          </p>
        )}
      </div>
    )
  const Itens = ({ t, l }: { t: string; l: string[] }) =>
    l.length ? (
      <>
        <h2>{t}</h2>
        <ul className="marcas">
          {l.map(x => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </>
    ) : null
  return (
    <div className="lim vagas vaga">
      <article>
        <Link className="elo" to="/trabalhe-conosco">
          Todas as vagas
        </Link>
        <h1>{v.titulo}</h1>
        <p>
          <b>{unidades.find(u => u.slug === v.unidade)?.nome}</b>, {AREAS[v.area]}, {v.contrato}
        </p>
        <h2>O que você vai fazer</h2>
        <p className="quebras">{v.descricao}</p>
        <Itens t="O que é preciso" l={v.requisitos} />
        <Itens t="Benefícios" l={v.beneficios} />
      </article>
      <Candidatar vaga={v.id} area={v.area} />
    </div>
  )
}
