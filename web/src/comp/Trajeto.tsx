/** Planejador de rota: origem, destino, volume e modal. Mostra distância, tempo e quantas viagens a carga pede. */
import { ArrowUpDown, Ship, TrainFront, Truck } from 'lucide-react'
import type { Unidade } from '../../../shared/unidades.ts'
import { acharRota, emHoras, horas, modaisEntre, type ModalRota, VEICULOS, type Veiculo, viagens } from '../mapa/geo.ts'
import { Ir, t0 } from './base.tsx'

export interface EstadoTrajeto {
  de: string
  para: string
  t: number
  modal: ModalRota
}
export const TRAJETO_INICIAL: EstadoTrajeto = { de: 'cachoeira-do-sul', para: 'rio-grande', t: 1200, modal: 'rodovia' }
const MODAL: Record<ModalRota, { nome: string; v: Veiculo; I: typeof Truck }> = {
  rodovia: { nome: 'Caminhão', v: 'bitrem', I: Truck },
  ferrovia: { nome: 'Trem', v: 'vagao', I: TrainFront },
  hidrovia: { nome: 'Barcaça', v: 'barcaca', I: Ship },
}
/** Troca uma ponta do trajeto e mantém o modal quando ele também liga as novas cidades. */
export function trocar(r: EstadoTrajeto, ponta: 'de' | 'para', slug: string): EstadoTrajeto {
  const outra = ponta === 'de' ? 'para' : 'de',
    n = { ...r, [ponta]: slug, ...(r[outra] === slug && { [outra]: r[ponta] }) }
  return { ...n, modal: modaisEntre(n.de, n.para).includes(n.modal) ? n.modal : 'rodovia' }
}

export function Trajeto({ unidades, r, mudar }: { unidades: Unidade[]; r: EstadoTrajeto; mudar: (r: EstadoTrajeto) => void }) {
  const rota = acharRota(r.de, r.para, r.modal),
    m = MODAL[r.modal],
    v = VEICULOS[m.v],
    n = viagens(r.t, m.v),
    lista = (ponta: 'de' | 'para', rotulo: string) => (
      <label>
        {rotulo}
        <select value={r[ponta]} onChange={e => mudar(trocar(r, ponta, e.target.value))}>
          {unidades.map(u => (
            <option key={u.slug} value={u.slug}>
              {u.nome}
            </option>
          ))}
        </select>
      </label>
    )
  return (
    <div className="traj">
      <div className="traj-pontas">
        {lista('de', 'Sai de')}
        <button type="button" aria-label="Inverter origem e destino" onClick={() => mudar({ ...r, de: r.para, para: r.de })}>
          <ArrowUpDown />
        </button>
        {lista('para', 'Vai para')}
      </div>
      <div className="traj-modais" role="group" aria-label="Como transportar">
        {modaisEntre(r.de, r.para).map(k => {
          const { nome, I, v } = MODAL[k],
            x = acharRota(r.de, r.para, k)!
          return (
            <button key={k} type="button" aria-pressed={r.modal === k} onClick={() => mudar({ ...r, modal: k })}>
              <I aria-hidden="true" />
              <b>{nome}</b>
              <span>{t0(x.km)} km</span>
              <span>{emHoras(horas(x.km, v))}</span>
            </button>
          )
        })}
      </div>
      <label className="traj-t">
        Carga <b>{t0(r.t)} t</b>
        <input type="range" min={50} max={5000} step={50} value={r.t} onChange={e => mudar({ ...r, t: +e.target.value })} />
      </label>
      {rota && (
        <p className="traj-res" role="status">
          <b>
            {t0(n)} {n > 1 ? v.plural : v.nome.toLowerCase()}
          </b>
          {rota.vias.length > 0 && ` por ${rota.vias.join(', ')}`}. Estimativa com {t0(v.t)} t por {v.nome.toLowerCase()}, sem contar espera e carregamento.
        </p>
      )}
      <Ir to={`/cotacao?servico=logistica&de=${r.de}&para=${r.para}&t=${r.t}`} tom="grao">
        Cotar este trajeto
      </Ir>
    </div>
  )
}
