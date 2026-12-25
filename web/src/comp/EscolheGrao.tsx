import { useId } from 'react'
import { midia } from '../ambiente.ts'
import { type Grao, GRAOS, LISTA_GRAOS } from '../dados/graos.ts'

/** Escolha do grão pela aparência dele. */
export function EscolheGrao({ valor, mudar, nome }: { valor: Grao | ''; mudar: (g: Grao) => void; nome: string }) {
  const id = useId()
  return (
    <div className="graos" role="radiogroup" aria-labelledby={id}>
      <span id={id}>{nome}</span>
      {LISTA_GRAOS.map((g, i) => (
        <button
          key={g}
          type="button"
          role="radio"
          aria-checked={valor === g}
          tabIndex={valor === g || (!valor && !i) ? 0 : -1}
          onClick={() => mudar(g)}
          onKeyDown={e => {
            const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
            if (!d) return
            e.preventDefault()
            const n = LISTA_GRAOS[(i + d + LISTA_GRAOS.length) % LISTA_GRAOS.length]
            mudar(n)
            ;(e.currentTarget.parentElement!.querySelectorAll('button')[LISTA_GRAOS.indexOf(n)] as HTMLElement).focus()
          }}
        >
          <i style={{ backgroundImage: `url(${midia(`fotos/${GRAOS[g].foto}.webp`)})` }} />
          {GRAOS[g].nome}
        </button>
      ))}
    </div>
  )
}
