/** Caminhões entre a matriz e as filiais, no mapa e em lista. */
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { PRODUTOS } from '../../../shared/operacao.ts'
import { UNIDADES } from '../../../shared/unidades.ts'
import { cx, t0 } from '../comp/base.tsx'
import { acharRota, emHoras, naImagem, noCaminho } from '../mapa/geo.ts'
import { MapaRS } from '../mapa/MapaRS.tsx'
import { useOperacao } from './dados.tsx'

const nome = (s: string) => UNIDADES.find(u => u.slug === s)?.nome ?? s
export function Estrada({ inicial }: { inicial: string | null }) {
  const { o, alvo, mandar, setFicha } = useOperacao(),
    real = !o.simulado,
    minha = (s: string) => o.unidades.some(u => u.slug === s),
    [sel, setSel] = useState<string | null>(inicial),
    [un, setUn] = useState<string | null>(null),
    andando = o.frota.filter(c => c.estado !== 'patio'),
    lista = o.frota.filter(c => !un || c.de === un || c.para === un).sort((a, b) => +(b.estado === 'parado') - +(a.estado === 'parado') || a.falta - b.falta),
    c = o.frota.find(c => c.id === sel),
    rota = c ? acharRota(c.de, c.para, 'rodovia') : null
  return (
    <div className="estrada">
      <div className="e-mapa">
        <header className="c-tit">
          <h1>Na estrada</h1>
          <dl>
            <div>
              <dt>caminhões rodando</dt>
              <dd>{andando.filter(c => c.estado === 'estrada').length}</dd>
            </div>
            <div>
              <dt>toneladas em trânsito</dt>
              <dd>{t0(andando.reduce((s, c) => s + c.t, 0))}</dd>
            </div>
            <div>
              <dt>descarregando</dt>
              <dd>{o.frota.length - andando.length}</dd>
            </div>
          </dl>
        </header>
        <MapaRS
          marcas={UNIDADES.filter(u => o.unidades.length > 1 || o.frota.some(c => c.de === u.slug || c.para === u.slug)).map(u => ({ slug: u.slug, nome: u.nome, coord: u.coord, matriz: u.matriz, nota: `${o.frota.filter(c => c.para === u.slug && c.estado !== 'patio').length} a caminho` }))}
          escolhidas={un ? [un] : c ? [c.de, c.para] : []}
          escolher={s => (setUn(un === s ? null : s), setSel(null))}
          ativa={rota}
        >
          {andando.map(c => {
            const r = acharRota(c.de, c.para, 'rodovia')!,
              [x, y] = naImagem(...noCaminho(r.linha, c.p))
            return (
              <button key={c.id} type="button" className={cx('cam', `e-${c.estado}`, un && c.de !== un && c.para !== un && 'fraco')} style={{ left: `${x}%`, top: `${y}%` }} aria-pressed={sel === c.id} aria-label={`${c.nome}, de ${nome(c.de)} para ${nome(c.para)}`} onClick={() => setSel(sel === c.id ? null : c.id)}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M2 6h12v10H2zM15 9h4l3 4v3h-7z" fill="currentColor" />
                  <circle cx="6.500" cy="17.500" r="2.200" fill="currentColor" />
                  <circle cx="17.500" cy="17.500" r="2.200" fill="currentColor" />
                </svg>
              </button>
            )
          })}
        </MapaRS>
      </div>
      <section className="vidro e-lista">
        <div className="cab">
          <h2>{un ? `De e para ${nome(un)}` : 'Todos os caminhões'}</h2>
          {real && (
            <button type="button" className="g-bt" onClick={() => setFicha({ tipo: 'viajar' })}>
              <Plus aria-hidden="true" /> Viagem
            </button>
          )}
        </div>
        {!lista.length && <p className="g-nota">Nenhum caminhão em viagem. {real && `Registre a saída de ${nome(alvo.u)} em Viagem.`}</p>}
        <ul>
          {lista.map(c => (
            <li key={c.id}>
              <button type="button" aria-pressed={sel === c.id} onClick={() => setSel(sel === c.id ? null : c.id)}>
                <i style={{ background: PRODUTOS[c.produto].cor }} />
                <span>
                  <b>{c.nome}</b>
                  {PRODUTOS[c.produto].nome}, {t0(c.t, 1)} t
                </span>
                <em className={`e-${c.estado}`}>{c.estado === 'patio' ? 'no pátio' : c.estado === 'parado' ? 'parado' : `chega em ${emHoras(c.falta)}`}</em>
                <small>
                  {nome(c.de)} <u style={{ '--p': c.p } as object} /> {nome(c.para)}
                </small>
                {sel === c.id && (
                  <p>
                    {c.estado === 'patio' ? `Chegou em ${nome(c.para)} e ${real ? 'entrou na fila da balança' : 'aguarda a próxima viagem'}.` : `${real ? (c.gps ? 'Posição do rastreador. ' : 'Posição estimada pela hora de saída. ') : ''}Faltam ${t0((1 - c.p) * c.km)} de ${t0(c.km)} km, por ${c.vias.join(', ')}.`}
                  </p>
                )}
              </button>
              {real && sel === c.id && c.estado !== 'patio' && (
                <div className="par">
                  {minha(c.para) && (
                    <button type="button" className="g-bt forte" onClick={() => mandar({ tipo: 'viagem', unidade: c.para, id: c.id, estado: 'patio' })}>
                      Chegou
                    </button>
                  )}
                  <button type="button" className="g-bt" onClick={() => mandar({ tipo: 'viagem', unidade: minha(c.de) ? c.de : c.para, id: c.id, estado: c.estado === 'parado' ? 'estrada' : 'parado' })}>
                    {c.estado === 'parado' ? 'Voltou a rodar' : 'Parou'}
                  </button>
                  <button type="button" className="g-bt" onClick={() => mandar({ tipo: 'viagem', unidade: minha(c.de) ? c.de : c.para, id: c.id, estado: 'cancelada' })}>
                    Cancelar viagem
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
