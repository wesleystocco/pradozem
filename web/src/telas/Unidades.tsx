import { Mail, MapPin, MessageCircle, Navigation, Phone, X } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { LISTA_SERVICOS } from '../../../shared/esquemas.ts'
import { MODAIS, type ModalUnidade, type Servico, SERVICOS, type Unidade as Un } from '../../../shared/unidades.ts'
import { cx, Fora, FotoUnidade, Ir, t0 } from '../comp/base.tsx'
import { ligar, zap, zapUnidade } from '../comp/Casca.tsx'
import { type EstadoTrajeto, Trajeto, TRAJETO_INICIAL, trocar } from '../comp/Trajeto.tsx'
import { Video } from '../comp/Video.tsx'
import { GRAOS, type Grao, LISTA_GRAOS } from '../dados/graos.ts'
import { acharRota, rotasDe, todasRotas } from '../mapa/geo.ts'
import { MapaRS } from '../mapa/MapaRS.tsx'
import { useSite } from '../site.tsx'
import { NaoAchei } from './Textos.tsx'

const lugar = (u: Un) => encodeURIComponent(`${u.endereco}, ${u.nome} - RS`)
export const googleMaps = (u: Un) => `https://www.google.com/maps/dir/?api=1&destination=${u.coord[1]},${u.coord[0]}`
export const waze = (u: Un) => `https://waze.com/ul?ll=${u.coord[1]},${u.coord[0]}&navigate=yes&q=${lugar(u)}`

function Contatos({ u }: { u: Un }) {
  return (
    <ul className="contatos">
      <li>
        <MapPin aria-hidden="true" />
        <span>
          {u.endereco}
          {u.bairro && `, ${u.bairro}`}, {u.nome}, RS
        </span>
      </li>
      {u.telefones.map(t => (
        <li key={t}>
          <Phone aria-hidden="true" />
          <a href={ligar(t)}>{t}</a>
        </li>
      ))}
      <li>
        <Mail aria-hidden="true" />
        <a href={`mailto:${u.email}`}>{u.email}</a>
      </li>
    </ul>
  )
}
const Acoes = ({ u }: { u: Un }) => (
  <div className="fila">
    <Ir to={`/cotacao?unidade=${u.slug}`} tom="grao">
      Solicitar cotação nesta unidade
    </Ir>
    {u.whatsapp ? (
      <Fora href={zap(u.whatsapp, zapUnidade(u.nome))}>
        <MessageCircle aria-hidden="true" /> Falar com a unidade
      </Fora>
    ) : (
      <a className="bt bt-fio" href={ligar(u.telefones[0])}>
        <Phone aria-hidden="true" /> Falar com a unidade
      </a>
    )}
    <Fora href={googleMaps(u)}>
      <Navigation aria-hidden="true" /> Abrir no Google Maps
    </Fora>
    <Fora href={waze(u)}>
      <Navigation aria-hidden="true" /> Abrir no Waze
    </Fora>
  </div>
)

export function Unidades() {
  const { unidades } = useSite(),
    [q, setQ] = useSearchParams(),
    aba = q.get('aba') === 'rotas' ? 'rotas' : 'unidades',
    [slug, setSlug] = useState<string | null>(null),
    [serv, setServ] = useState<Servico | ''>(''),
    [modal, setModal] = useState<ModalUnidade | ''>(''),
    [grao, setGrao] = useState<Grao | ''>(''),
    [rota, setRota] = useState<EstadoTrajeto>(TRAJETO_INICIAL)
  const serve = (u: Un) => (!serv || u.servicos.includes(serv)) && (!modal || u.modais.includes(modal)) && (!grao || u.graos.includes(grao)),
    lista = unidades.filter(serve),
    filtrando = !!(serv || modal || grao),
    u = unidades.find(u => u.slug === slug)
  const limpar = () => (setServ(''), setModal(''), setGrao(''))
  const escolher = (s: string) => {
    if (aba === 'rotas') {
      if (s !== rota.de) setRota(s === rota.para ? { ...rota, de: rota.para, para: rota.de } : trocar(rota, 'para', s))
    } else setSlug(slug === s ? null : s)
  }
  return (
    <div className="mapa-pag">
      <div className="lim">
        <MapaRS
          marcas={unidades.map(x => ({ slug: x.slug, nome: x.nome, coord: x.coord, matriz: x.matriz, nota: x.matriz ? 'matriz' : undefined, apagada: aba === 'unidades' && filtrando && !serve(x) }))}
          rotas={todasRotas().filter(r => r.modal === 'rodovia')}
          ativa={aba === 'rotas' ? acharRota(rota.de, rota.para, rota.modal) : null}
          escolhidas={aba === 'rotas' ? [rota.de, rota.para] : slug ? [slug] : []}
          escolher={escolher}
        />
        <div className="mapa-lado">
          <h1>{aba === 'rotas' ? 'Rotas entre as unidades' : 'Unidades no Rio Grande do Sul'}</h1>
          <div className="abas" role="tablist" aria-label="O que ver no mapa">
            <button type="button" role="tab" aria-selected={aba === 'unidades'} onClick={() => setQ({}, { replace: true, preventScrollReset: true })}>
              Unidades
            </button>
            <button type="button" role="tab" aria-selected={aba === 'rotas'} onClick={() => setQ({ aba: 'rotas' }, { replace: true, preventScrollReset: true })}>
              Rotas de carga
            </button>
          </div>
          {aba === 'rotas' ? (
            <Trajeto unidades={unidades} r={rota} mudar={setRota} />
          ) : u ? (
            <article className="ficha">
              <button type="button" className="elo" onClick={() => setSlug(null)}>
                <X aria-hidden="true" /> Voltar para a lista
              </button>
              <FotoUnidade slug={u.slug} nome={u.nome} sizes="420px" />
              <h2>
                {u.nome} {u.matriz && <small>matriz</small>}
              </h2>
              <p>
                <b>{u.capacidade}.</b> {u.modais.map(m => MODAIS[m]).join(', ')}.
              </p>
              <Contatos u={u} />
              <Acoes u={u} />
              <Link className="elo" to={`/unidades/${u.slug}`}>
                Ver a página completa da unidade
              </Link>
            </article>
          ) : (
            <>
              <div className="filtros">
                <label>
                  Serviço
                  <select value={serv} onChange={e => setServ(e.target.value as Servico)}>
                    <option value="">Todos</option>
                    {LISTA_SERVICOS.map(s => (
                      <option key={s} value={s}>
                        {SERVICOS[s]}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Modal
                  <select value={modal} onChange={e => setModal(e.target.value as ModalUnidade)}>
                    <option value="">Todos</option>
                    {Object.entries(MODAIS).map(([k, n]) => (
                      <option key={k} value={k}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Grão
                  <select value={grao} onChange={e => setGrao(e.target.value as Grao)}>
                    <option value="">Todos</option>
                    {LISTA_GRAOS.map(g => (
                      <option key={g} value={g}>
                        {GRAOS[g].nome}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <p className="cmd-nota" role="status">
                {filtrando ? `${lista.length} de ${unidades.length} unidades` : 'Toque numa cidade do mapa ou da lista.'}
                {grao && ' com esse grão já divulgado. As outras podem receber: confirme por telefone.'}{' '}
                {filtrando && (
                  <button type="button" className="elo" onClick={limpar}>
                    Limpar filtros
                  </button>
                )}
              </p>
              <ul className="lista-un">
                {lista.map(u => (
                  <li key={u.slug}>
                    <button type="button" onClick={() => setSlug(u.slug)}>
                      <b>
                        {u.nome} {u.matriz && <small>matriz</small>}
                      </b>
                      <span>{t0(u.mil)} mil t</span>
                      <i style={{ width: `${(u.mil / 350) * 100}%` }} />
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

export function Unidade() {
  const { slug } = useParams(),
    { unidades } = useSite(),
    u = unidades.find(u => u.slug === slug)
  if (!u) return <NaoAchei />
  const ligadas = rotasDe(u.slug)
    .filter(r => r.modal === 'rodovia')
    .map(r => ({ r, o: unidades.find(x => x.slug === (r.de === u.slug ? r.para : r.de)) }))
    .filter(x => x.o)
    .sort((a, b) => a.r.km - b.r.km)
  return (
    <>
      <div className="un-topo">
        <div className="lim">
          <div>
            <h1>
              {u.nome} {u.matriz && <small>matriz</small>}
            </h1>
            <p>{u.resumo}</p>
          </div>
          <FotoUnidade slug={u.slug} nome={u.nome} sizes="(max-width: 900px) 100vw, 720px" urgente />
        </div>
      </div>
      <div className="lim un-corpo">
        <div>
          <section>
            <h2>Contato e endereço</h2>
            <Contatos u={u} />
            <p className="cmd-nota">{u.horario ? `Funcionamento: ${u.horario}` : 'O horário muda na safra. Confirme por telefone antes de sair com a carga.'}</p>
            <Acoes u={u} />
          </section>
          <section>
            <h2>Estrutura</h2>
            <ul className="marcas">
              {u.estrutura.map(e => (
                <li key={e}>{e}</li>
              ))}
            </ul>
            <Video id={u.video} titulo={`Vídeo da unidade ${u.nome}`} />
          </section>
        </div>
        <aside>
          <dl className="ficha-dados">
            <div>
              <dt>Capacidade</dt>
              <dd>{u.capacidade}</dd>
            </div>
            <div>
              <dt>Modais</dt>
              <dd>{u.modais.map(m => MODAIS[m]).join(', ')}</dd>
            </div>
            <div>
              <dt>Serviços</dt>
              <dd>{u.servicos.map(s => SERVICOS[s]).join(', ')}</dd>
            </div>
            <div>
              <dt>Grãos</dt>
              <dd>{u.graos.length ? u.graos.map(g => GRAOS[g].nome).join(', ') : 'Consulte a unidade sobre os grãos recebidos nesta safra'}</dd>
            </div>
          </dl>
          <h2>Distância até as outras</h2>
          <ul className="dist">
            {ligadas.map(({ r, o }) => (
              <li key={o!.slug}>
                <Link to={`/unidades/${o!.slug}`}>{o!.nome}</Link>
                <span>{t0(r.km)} km</span>
                <i className={cx(o!.matriz && 'mat')} style={{ width: `${(r.km / 641) * 100}%` }} />
              </li>
            ))}
          </ul>
          <Link className="elo" to="/unidades?aba=rotas">
            Comparar caminhão, trem e barcaça
          </Link>
        </aside>
      </div>
    </>
  )
}
