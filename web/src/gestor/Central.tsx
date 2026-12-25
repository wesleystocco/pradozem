/** A central: unidades, planta em funcionamento, silos, fila e alertas numa tela só. */
import { Check, ClipboardList, Pause, Play, Plus, Thermometer, TriangleAlert, Wheat } from 'lucide-react'
import { useState } from 'react'
import { api } from '../api.ts'
import { DEMO } from '../ambiente.ts'
import { type Alerta, eGrao, PRODUTOS } from '../../../shared/operacao.ts'
import { cx, t0 } from '../comp/base.tsx'
import { FOTO_UNIDADE } from '../comp/fotos.ts'
import { GRAOS, type Grao, LISTA_GRAOS } from '../dados/graos.ts'
import { useOperacao } from './dados.tsx'
import type { Lente } from './desenho.tsx'
import { Planta } from './Planta.tsx'
import { PainelSilo } from './Silo.tsx'

const mil = (t: number) => (t >= 100_000 ? t0(t / 1000) : t0(t / 1000, 1))

export function ListaAlertas({ l, vazio, aoIr }: { l: Alerta[]; vazio: string; aoIr?: (a: Alerta) => void }) {
  const { o, irSilo, irUnidade, mandar } = useOperacao(),
    nome = (s: string) => o.unidades.find(u => u.slug === s)?.nome
  if (!l.length)
    return (
      <p className="g-nota tudo-bem">
        <Check aria-hidden="true" /> {vazio}
      </p>
    )
  return (
    <ul className="alertas">
      {l.map(a => (
        <li key={a.id} className={a.nivel}>
          <button type="button" onClick={() => (a.silo ? irSilo(a.silo, a.unidade) : a.frota ? undefined : irUnidade(a.unidade), aoIr?.(a))}>
            <TriangleAlert aria-hidden="true" />
            <span>
              <b>{a.titulo}</b>
              <em>{nome(a.unidade)}</em>
              {a.texto}
            </span>
          </button>
          {a.acao === 'aerar' && a.silo && (
            <button type="button" className="g-bt" onClick={() => mandar({ tipo: 'aerar', unidade: a.unidade, silo: a.silo!, liga: true })}>
              {o.simulado ? 'Ligar aeração' : 'Anotar aeração ligada'}
            </button>
          )}
        </li>
      ))}
    </ul>
  )
}

export function Unidades() {
  const { o, alvo, irUnidade } = useOperacao()
  if (o.unidades.length < 2) return null
  return (
    <div className="unis" role="group" aria-label="Unidades">
      {o.unidades.map(u => (
        <button key={u.slug} type="button" aria-pressed={u.slug === alvo.u} onClick={() => irUnidade(u.slug)}>
          <img src={FOTO_UNIDADE(u.slug)} alt="" width="56" height="44" />
          <span>
            <b>{u.nome}</b>
            <small>
              {u.matriz ? 'Matriz, ' : ''}
              {t0((u.t / u.cap) * 100)}% de {t0(u.cap / 1000)} mil t
            </small>
            <i>
              <i style={{ width: `${(u.t / u.cap) * 100}%` }} />
            </i>
          </span>
          {u.alertas > 0 && (
            <em className={u.graves ? 'grave' : 'atencao'} aria-label={`${u.alertas} alertas`}>
              {u.alertas}
            </em>
          )}
        </button>
      ))}
    </div>
  )
}

/** Todas as baterias de uma vez: cada barra é um silo, com nível e situação. */
function Baterias() {
  const { o, alvo, irBateria } = useOperacao(),
    un = o.unidade
  if (un.baterias.length < 2) return null
  return (
    <div className="bats" role="group" aria-label="Baterias de silos">
      {un.baterias.map(b => {
        const l = un.silos.filter(s => s.bateria === b.id)
        return (
          <button key={b.id} type="button" aria-pressed={b.id === (alvo.b || un.baterias[0].id)} onClick={() => irBateria(b.id)}>
            <span className="bats-b" aria-hidden="true">
              {l.map(s => (
                <i key={s.id} className={s.estado}>
                  <i style={{ height: `${(s.t / s.cap) * 100}%` }} />
                </i>
              ))}
            </span>
            <b>{b.nome.replace('Bateria ', '')}</b>
            <small>{b.pausada ? 'parada' : b.entrada && b.saida ? 'entra e sai' : b.entrada ? 'recebendo' : b.saida ? 'expedindo' : `${t0((l.reduce((a, s) => a + s.t, 0) / l.reduce((a, s) => a + s.cap, 0)) * 100)}%`}</small>
          </button>
        )
      })}
    </div>
  )
}

const espera = (h: number) => (h >= 2 ? `${Math.floor(h)} h` : `${Math.max(1, Math.round(h * 60))} min`)

/** Antes de a empresa decidir, o painel mostra o exemplo e oferece a troca. */
function Comeco() {
  const { o, recarregar } = useOperacao(),
    [indo, setIndo] = useState(false)
  if (!o.escolher || DEMO) return null
  const usar = (modo: 'real' | 'exemplo') => {
    setIndo(true)
    void api('/painel/dados/modo', 'PUT', { modo }).then(recarregar, () => setIndo(false))
  }
  return (
    <section className="vidro comeco">
      <p>
        <b>Estes números são de exemplo</b>
        Comece com os dados da empresa quando quiser: os silos abrem vazios e a equipe lança o estoque. Dá para voltar ao exemplo em Dados.
      </p>
      <div className="par">
        <button type="button" className="g-bt forte" disabled={indo} onClick={() => usar('real')}>
          Usar dados da empresa
        </button>
        <button type="button" className="g-bt" disabled={indo} onClick={() => usar('exemplo')}>
          Ficar no exemplo
        </button>
      </div>
    </section>
  )
}

function Patio() {
  const { o, mandar, setFicha } = useOperacao(),
    real = !o.simulado,
    un = o.unidade,
    podem = (g: Grao) => un.silos.filter(s => (s.produto === g || s.produto === null) && s.t < s.cap - 1),
    graos = LISTA_GRAOS.filter(g => un.destinos[g] || un.fila.some(c => c.produto === g))
  return (
    <div className="patio">
      <section className="vidro">
        <div className="cab">
          <h2>Fila da balança</h2>
          {real && (
            <button type="button" className="g-bt" onClick={() => setFicha({ tipo: 'chegar' })}>
              <Plus aria-hidden="true" /> Chegada
            </button>
          )}
        </div>
        {un.fila.length ? (
          <ul className="fila-c">
            {un.fila.slice(0, real ? 40 : 8).map((c, i) => (
              <li key={c.id}>
                <i style={{ background: PRODUTOS[c.produto].cor }} />
                <b>
                  {PRODUTOS[c.produto].nome}, {t0(c.t, 1)} t
                </b>
                <span className={cx(eGrao(c.produto) && c.umidade > GRAOS[c.produto].seco && 'umido')}>{c.umidade ? `${t0(c.umidade, 1)}% de umidade` : ''}</span>
                <small>{real ? `${c.frota}, há ${espera(o.agora / 3_600_000 - c.chegou)}` : i === 0 && !c.frota ? `há ${espera(o.agora / 3_600_000 - c.chegou)}` : c.frota || 'produtor'}</small>
                {real && (
                  <div className="fila-ac">
                    <button type="button" className="g-bt forte" onClick={() => setFicha({ tipo: 'descarregar', carga: c })}>
                      Descarregar
                    </button>
                    <button type="button" className="g-bt" onClick={() => mandar({ tipo: 'dispensar', unidade: un.slug, carga: c.id })}>
                      Foi embora
                    </button>
                  </div>
                )}
              </li>
            ))}
            {!real && un.fila.length > 8 && <li className="g-nota">e mais {un.fila.length - 8}</li>}
          </ul>
        ) : (
          <p className="g-nota">Nenhum caminhão esperando.</p>
        )}
      </section>
      <section className="vidro">
        <h2>Para qual silo vai cada grão</h2>
        {graos.length ? (
          <ul className="dest">
            {graos.map(g => (
              <li key={g}>
                <i style={{ background: GRAOS[g].cor }} />
                <label htmlFor={`d-${g}`}>{GRAOS[g].nome}</label>
                <select id={`d-${g}`} value={un.destinos[g] ?? ''} onChange={e => mandar({ tipo: 'destino', unidade: o.unidade.slug, grao: g, silo: e.target.value })}>
                  {!un.destinos[g] && <option value="">Escolher</option>}
                  {podem(g).map(s => (
                    <option key={s.id} value={s.id}>
                      {s.id} ({s.produto ? `${t0((s.t / s.cap) * 100)}% cheio` : 'vazio'})
                    </option>
                  ))}
                  {un.destinos[g] && !podem(g).some(s => s.id === un.destinos[g]) && <option value={un.destinos[g]}>{un.destinos[g]} (cheio)</option>}
                </select>
              </li>
            ))}
          </ul>
        ) : (
          <p className="g-nota">Esta unidade não recebe grão agora.</p>
        )}
      </section>
    </div>
  )
}

export function Central() {
  const { o, silo, irSilo, mandar, setFicha } = useOperacao(),
    real = !o.simulado,
    [lente, setLente] = useState<Lente>('grao'),
    un = o.unidade,
    r = o.unidades.find(u => u.slug === un.slug)!,
    b = un.baterias.find(b => b.id === o.abertos[0].bateria)!,
    daqui = o.alertas.filter(a => a.unidade === un.slug),
    grave = daqui[0]
  return (
    <div className="central">
      <div className="c-esq">
        <Unidades />
        <section className="vidro so-pc">
          <h2>Precisa de atenção</h2>
          <ListaAlertas l={o.alertas} vazio="Tudo estável na rede." />
        </section>
      </div>
      <div className="c-meio">
        <Comeco />
        <header className="c-tit">
          <h1>{r.nome}</h1>
          <dl>
            <div>
              <dt>guardadas</dt>
              <dd>
                {mil(r.t)}
                <small>mil t</small>
              </dd>
            </div>
            <div>
              <dt>ocupação</dt>
              <dd>
                {t0((r.t / r.cap) * 100)}
                <small>%</small>
              </dd>
            </div>
            <div>
              <dt>{real ? 'entraram hoje' : 'entrando'}</dt>
              <dd>
                {t0(r.entrada, real && r.entrada % 1 ? 1 : 0)}
                <small>{real ? 't' : 't/h'}</small>
              </dd>
            </div>
            <div>
              <dt>{real ? 'saíram hoje' : 'saindo'}</dt>
              <dd>
                {t0(r.saida, real && r.saida % 1 ? 1 : 0)}
                <small>{real ? 't' : 't/h'}</small>
              </dd>
            </div>
          </dl>
        </header>
        {grave && (
          <div className="so-cel">
            <ListaAlertas l={[grave]} vazio="" />
          </div>
        )}
        <section className="vidro planta-cx">
          <header>
            <h2>{b.nome}</h2>
            <button type="button" className="g-ic" aria-label={b.pausada ? 'Religar a linha' : 'Parar a linha'} title={b.pausada ? 'Religar a linha' : 'Parar a linha'} onClick={() => mandar({ tipo: 'pausar', unidade: o.unidade.slug, bateria: b.id, pausa: !b.pausada })}>
              {b.pausada ? <Play /> : <Pause />}
            </button>
            <div className="seg" role="group" aria-label="O que ver nos silos">
              <button type="button" aria-pressed={lente === 'grao'} onClick={() => setLente('grao')}>
                <Wheat aria-hidden="true" /> Grão
              </button>
              <button type="button" aria-pressed={lente === 'calor'} onClick={() => setLente('calor')}>
                <Thermometer aria-hidden="true" /> Temperatura
              </button>
            </div>
          </header>
          <Planta key={un.slug + b.id} linha={b} silos={o.abertos} lente={lente} escolhido={silo.id} escolher={s => irSilo(s)} espera={un.fila} />
          {real && (
            <div className="par planta-ac">
              {b.entrada && (
                <button type="button" className="g-bt forte" onClick={() => setFicha({ tipo: 'concluir', linha: b, lado: 'entrada' })}>
                  <Check aria-hidden="true" /> Concluir descarga
                </button>
              )}
              {b.saida && (
                <button type="button" className="g-bt forte" onClick={() => setFicha({ tipo: 'concluir', linha: b, lado: 'saida' })}>
                  <Check aria-hidden="true" /> Concluir carregamento
                </button>
              )}
              {!b.entrada && !b.saida && (
                <button type="button" className={cx('g-bt', !r.t && 'forte')} onClick={() => setFicha({ tipo: 'estoque', silos: o.abertos })}>
                  <ClipboardList aria-hidden="true" /> Lançar estoque da bateria
                </button>
              )}
            </div>
          )}
          <Baterias />
        </section>
        <Patio />
      </div>
      <PainelSilo />
    </div>
  )
}
