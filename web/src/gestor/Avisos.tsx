/** Alertas da rede e o diário do que aconteceu, com quem mandou fazer. */
import { useOperacao } from './dados.tsx'
import { ListaAlertas } from './Central.tsx'
import type { Alerta } from '../../../shared/operacao.ts'

export function Avisos({ aoIr }: { aoIr: (a: Alerta) => void }) {
  const { o } = useOperacao(),
    nome = (s: string) => o.unidades.find(u => u.slug === s)?.nome
  return (
    <div className="avisos">
      <header className="c-tit">
        <h1>Alertas</h1>
      </header>
      <section>
        <ListaAlertas l={o.alertas} vazio="Tudo estável na rede." aoIr={aoIr} />
      </section>
      <section className="vidro diario">
        <h2>Diário</h2>
        {!o.eventos.length && <p className="g-nota">Nada lançado ainda.</p>}
        <ul>
          {o.eventos.map((e, i) => (
            <li key={e.h + e.texto + i}>
              <time>{new Date(e.h * 3_600_000).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</time>
              <span>
                {e.texto}
                <small>
                  {nome(e.unidade)}
                  {e.quem && `, por ${e.quem}`}
                </small>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
