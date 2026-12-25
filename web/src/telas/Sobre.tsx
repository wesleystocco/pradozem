import { type KeyboardEvent, useRef, useState } from 'react'
import { cx, Foto, FotoUnidade, Ir } from '../comp/base.tsx'
import { Video } from '../comp/Video.tsx'
import { Chamada } from './Inicio.tsx'

const MARCOS = [
  { ano: '1960', t: 'Começa pelo caminhão', x: 'Ezelino Zanon inicia o transporte de granéis sólidos. A paixão por caminhões passaria de pai para filho.', f: 'silos-topo' },
  { ano: '1966', t: 'A empresa ganha registro', x: 'Em 1º de agosto nasce oficialmente a empresa que hoje completa 60 anos.', f: 'silos-topo' },
  { ano: 'Anos 90', t: 'Terminal em Canoas', x: 'Um terminal hidroviário, rodoviário e ferroviário no Rio Gravataí, para 30 mil toneladas, e um depósito de fertilizantes para 40 mil toneladas.', f: 'silos-topo' },
  { ano: '2000', t: 'A chegada a Passo Fundo', x: 'A compra da unidade de grãos da Cervejaria Brahma, com 20 mil toneladas, leva a empresa para o planalto.', f: 'passo-fundo' },
  { ano: '2010', t: 'Passo Fundo vira matriz', x: 'O complexo cresce e a cidade passa a sediar a empresa. Hoje são 48 silos metálicos e um graneleiro.', f: 'passo-fundo' },
  { ano: '2019', t: 'Cachoeira do Sul', x: 'O complexo da Cesa, parado havia sete anos, é comprado em leilão. Com ele vem um terminal no Rio Jacuí.', f: 'cachoeira-do-sul' },
  { ano: '2019', t: 'Bagé', x: 'No mesmo ano, a unidade da Cesa em Bagé entra na rede e leva a armazenagem até a Campanha.', f: 'bage' },
  { ano: '2023', t: 'Rede em seis cidades', x: 'Entre 2019 e 2023, as unidades compradas são reformadas e voltam a receber safra.', f: 'cruz-alta' },
]

function Linha() {
  const [i, setI] = useState(0),
    bts = useRef<(HTMLButtonElement | null)[]>([]),
    m = MARCOS[i],
    ir = (n: number) => {
      const k = Math.max(0, Math.min(MARCOS.length - 1, n))
      setI(k)
      bts.current[k]?.focus()
    },
    tecla = (e: KeyboardEvent) => {
      const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
      if (d) (e.preventDefault(), ir(i + d))
    }
  return (
    <div className="linha">
      <div className="linha-foto">
        {m.f === 'silos-topo' ? <Foto key={m.f} nome="silos-topo" alt="" larguras={[1120]} w={1120} h={530} sizes="(max-width: 900px) 100vw, 640px" /> : <FotoUnidade key={m.f} slug={m.f} nome="" sizes="(max-width: 900px) 100vw, 640px" />}
      </div>
      <div className="linha-txt" id="marco" role="tabpanel" aria-live="polite">
        <strong>{m.ano}</strong>
        <h3>{m.t}</h3>
        <p>{m.x}</p>
      </div>
      <div className="linha-anos" role="tablist" aria-label="Marcos da história" onKeyDown={tecla}>
        {MARCOS.map((x, k) => (
          <button key={x.ano + x.t} ref={el => void (bts.current[k] = el)} type="button" role="tab" aria-selected={k === i} aria-controls="marco" tabIndex={k === i ? 0 : -1} aria-label={`${x.ano}: ${x.t}`} className={cx(k <= i && 'cheio')} onClick={() => setI(k)}>
            {x.ano}
          </button>
        ))}
      </div>
    </div>
  )
}

export function Sobre() {
  return (
    <>
      <section className="faixa-topo">
        <Foto nome="complexo" alt="Matriz da Pradozem em Passo Fundo vista do alto" larguras={[960, 1600, 2400]} w={2400} h={1350} urgente />
        <div className="lim">
          <h1>Uma família de caminhoneiros que aprendeu a guardar safra</h1>
          <p>A Pradozem começou no transporte e cresceu para onde o grão precisava parar: a armazenagem.</p>
        </div>
      </section>
      <section className="lim historia">
        <h2>Seis décadas, ano a ano</h2>
        <Linha />
        <Video id="KxSOFGX4zV4" titulo="Vídeo institucional" />
      </section>
      <section className="estrutura">
        <div className="lim">
          <div>
            <h2>A estrutura da matriz</h2>
            <p>Os números que a empresa publica sobre o complexo de Passo Fundo.</p>
            <Ir to="/unidades/passo-fundo" tom="grao">
              Ver a unidade
            </Ir>
          </div>
          <dl className="dados">
            {[
              ['Capacidade estática', '350 mil t'],
              ['Silos metálicos', '48, mais 1 graneleiro'],
              ['Moegas com tombador', '18, até 2.000 t/h'],
              ['Terminal ferroviário', '500 t/h'],
              ['Secagem indireta', '5 secadores de 120 t/h'],
              ['Limpeza', '300 t/h'],
              ['Sementes', 'Beneficiamento para 5.000 t'],
            ].map(([a, b]) => (
              <div key={a}>
                <dt>{a}</dt>
                <dd>{b}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
      <section className="lim motivos">
        <h2>O que pesa na hora de escolher</h2>
        <div>
          <h3>Grão separado de verdade</h3>
          <p>Muitas células de tamanhos diferentes permitem guardar lotes distintos sem misturar variedade, qualidade ou dono.</p>
        </div>
        <div>
          <h3>Cuidado depois que o grão entra</h3>
          <p>Aeração, resfriamento e uma equipe que acompanha cada silo mantêm a qualidade até o dia da retirada.</p>
        </div>
        <div>
          <h3>Três saídas para a mesma carga</h3>
          <p>Caminhão em todas as unidades, trilho em quatro e rio em Cachoeira do Sul. Se um caminho encarece, há outro.</p>
        </div>
        <div>
          <h3>Do adubo à colheita</h3>
          <p>O fertilizante sobe do porto para o interior e o grão desce no caminho de volta, dentro da mesma rede.</p>
        </div>
      </section>
      <Chamada />
    </>
  )
}
