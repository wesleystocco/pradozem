import { ChevronRight } from 'lucide-react'
import { type FormEvent, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { LISTA_SERVICOS } from '../../../shared/esquemas.ts'
import { type Servico, SERVICOS } from '../../../shared/unidades.ts'
import { cx, Foto, FotoUnidade, Ir } from '../comp/base.tsx'
import { type EstadoTrajeto, Trajeto, TRAJETO_INICIAL, trocar } from '../comp/Trajeto.tsx'
import { acharRota, todasRotas } from '../mapa/geo.ts'
import { MapaRS } from '../mapa/MapaRS.tsx'
import { useSite } from '../site.tsx'

/** Pedido rápido: três respostas e a pessoa já cai no formulário preenchido. */
function Rapida() {
  const { unidades } = useSite(),
    nav = useNavigate(),
    [s, setS] = useState<Servico>('armazenagem'),
    [u, setU] = useState(''),
    [t, setT] = useState('')
  const ir = (e: FormEvent) => {
    e.preventDefault()
    const q = new URLSearchParams({ servico: s, ...(u && { [s === 'logistica' ? 'de' : 'unidade']: u }), ...(t && { t }) })
    nav(`/cotacao?${q}`)
  }
  return (
    <form className="rapida" onSubmit={ir} aria-label="Começar uma cotação">
      <label>
        Preciso de
        <select value={s} onChange={e => setS(e.target.value as Servico)}>
          {LISTA_SERVICOS.map(k => (
            <option key={k} value={k}>
              {SERVICOS[k]}
            </option>
          ))}
        </select>
      </label>
      <label>
        {s === 'logistica' ? 'Saindo de' : 'Em'}
        <select value={u} onChange={e => setU(e.target.value)}>
          <option value="">Ainda não sei</option>
          {unidades.map(x => (
            <option key={x.slug} value={x.slug}>
              {x.nome}
            </option>
          ))}
        </select>
      </label>
      <label>
        Toneladas
        <input inputMode="numeric" placeholder="Ex.: 1200" value={t} onChange={e => setT(e.target.value.replace(/\D/g, '').slice(0, 7))} />
      </label>
      <button type="submit" className="bt bt-grao">
        Pedir cotação
      </button>
    </form>
  )
}

const MATRIZ = [
  { n: '48', u: 'silos', t: 'Silos metálicos', x: 'Muitos silos, e não um só, permitem separar grão, qualidade e dono sem misturar nada.', foto: 'complexo', z: 1.5, o: '53% 42%' },
  { n: '350', u: 'mil t', t: 'Capacidade', x: 'Tudo o que o complexo de Passo Fundo consegue guardar ao mesmo tempo, somando silos e graneleiro.', foto: 'complexo', z: 1, o: '50% 50%' },
  { n: '2.000', u: 't/h', t: 'Recepção', x: 'São 18 moegas com tombador. Na safra, a fila anda porque vários caminhões descarregam juntos.', foto: 'silos-topo', z: 1, o: '50% 50%' },
  { n: '500', u: 't/h', t: 'Embarque no trilho', x: 'O terminal ferroviário fica dentro do pátio. O grão sai do silo direto para o vagão, rumo ao porto.', foto: 'complexo', z: 1.5, o: '30% 62%' },
] as const
function Matriz() {
  const [i, setI] = useState(0),
    m = MATRIZ[i]
  return (
    <section className="matriz" aria-labelledby="matriz-t">
      <div className="matriz-foto" aria-hidden="true">
        <Foto nome="complexo" alt="" larguras={[960, 1600, 2400]} w={2400} h={1350} className={cx(m.foto !== 'complexo' && 'some')} estilo={{ scale: String(m.foto === 'complexo' ? m.z : 1), transformOrigin: m.o }} />
        <Foto nome="silos-topo" alt="" larguras={[1120]} w={1120} h={530} className={cx(m.foto !== 'silos-topo' && 'some')} />
      </div>
      <div className="lim">
        <h2 id="matriz-t">A matriz, vista de cima</h2>
        <div className="matriz-abas" role="group" aria-label="Números da matriz">
          {MATRIZ.map((x, k) => (
            <button key={x.t} type="button" aria-pressed={k === i} onClick={() => setI(k)}>
              {x.t}
            </button>
          ))}
        </div>
        <div className="matriz-num" aria-live="polite">
          <p>
            <b>{m.n}</b> {m.u}
          </p>
          <p>{m.x}</p>
          <Ir to="/unidades/passo-fundo" tom="fio">
            Conhecer a matriz
          </Ir>
        </div>
      </div>
    </section>
  )
}

const OFERTAS = [
  { id: 'armazenagem', t: 'Armazenagem e beneficiamento', x: 'Recebemos, limpamos, secamos e guardamos soja, arroz, milho, trigo e cevada.', f: <Foto nome="silos-topo" alt="" larguras={[1120]} w={1120} h={530} /> },
  { id: 'logistica', t: 'Transporte e logística', x: 'Caminhão, trem e barcaça entre a lavoura, as unidades e o porto de Rio Grande.', f: <FotoUnidade slug="cachoeira-do-sul" nome="" /> },
  { id: 'warrant', t: 'Warrant', x: 'O grão depositado vira garantia para buscar crédito, sem vender na pressa.', f: <Foto nome="lavoura" alt="" larguras={[800, 1600]} w={1600} h={900} /> },
  { id: 'fertilizantes', t: 'Fertilizantes e adubos', x: 'Armazenagem, mistura e ensaque em Rio Grande, até 3.000 toneladas por dia.', f: <Foto nome="ensaque" alt="" larguras={[800, 1600]} w={1600} h={1067} /> },
]
function Ofertas() {
  const [a, setA] = useState(0)
  return (
    <section className="lim ofertas" aria-labelledby="ofertas-t">
      <h2 id="ofertas-t">O que fazemos</h2>
      <div className="ofertas-l">
        {OFERTAS.map((o, i) => (
          <article key={o.id} className={cx(a === i && 'aberta')} onPointerEnter={e => e.pointerType === 'mouse' && setA(i)}>
            {o.f}
            <h3>
              <button type="button" aria-expanded={a === i} aria-controls={`of-${o.id}`} onClick={() => setA(i)} onFocus={() => setA(i)}>
                {o.t}
              </button>
            </h3>
            <div id={`of-${o.id}`} hidden={a !== i}>
              <p>{o.x}</p>
              <Ir to={`/servicos#${o.id}`} tom="fio">
                Como funciona
              </Ir>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}

export function Inicio() {
  const { unidades } = useSite(),
    [r, setR] = useState<EstadoTrajeto>(TRAJETO_INICIAL)
  return (
    <>
      <section className="capa">
        <Foto nome="complexo" alt="Complexo da Pradozem em Passo Fundo visto do alto, com silos, graneleiro e lavoura" larguras={[960, 1600, 2400]} w={2400} h={1350} urgente />
        <div className="lim">
          <h1>Há 60 anos armazenando, movimentando e conectando o agronegócio.</h1>
          <p>Silos, caminhões, trilho e rio em seis cidades gaúchas, da porteira ao porto de Rio Grande.</p>
          <div className="fila">
            <Ir to="/cotacao" tom="grao">
              Solicitar cotação
            </Ir>
            <Ir to="/unidades" tom="fio">
              Conhecer nossas unidades
            </Ir>
          </div>
        </div>
      </section>
      <div className="lim rapida-cx">
        <Rapida />
      </div>

      <section className="lim ajuda" aria-labelledby="ajuda-t">
        <h2 id="ajuda-t">Como podemos ajudar?</h2>
        <div className="ajuda-l">
          {(
            [
              ['/cotacao', 'Quero contratar um serviço', 'Armazenagem, frete, warrant ou fertilizante.', 'rio-grande'],
              ['/unidades', 'Quero encontrar uma unidade', 'Endereço, telefone e como chegar.', 'bage'],
              ['/trabalhe-conosco', 'Quero trabalhar na Pradozem', 'Vagas por cidade e banco de talentos.', 'cruz-alta'],
            ] as const
          ).map(([to, t, x, f]) => (
            <Link key={to} to={to}>
              <FotoUnidade slug={f} nome="" sizes="(max-width: 760px) 130px, 400px" />
              <span>
                <b>{t}</b>
                {x}
              </span>
              <ChevronRight aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>

      <section className="rede" aria-labelledby="rede-t">
        <div className="lim rede-g">
          <header>
            <h2 id="rede-t">Do planalto ao porto</h2>
            <p>Seis unidades ligadas por estrada, trilho e rio. Escolha a origem e o destino, ou toque no mapa, e veja o caminho da sua carga.</p>
          </header>
          <MapaRS marcas={unidades.map(u => ({ slug: u.slug, nome: u.nome, coord: u.coord, matriz: u.matriz, nota: u.matriz ? 'matriz' : undefined }))} rotas={todasRotas().filter(x => x.modal === 'rodovia')} ativa={acharRota(r.de, r.para, r.modal)} escolhidas={[r.de, r.para]} escolher={s => s !== r.de && setR(s === r.para ? { ...r, de: r.para, para: r.de } : trocar(r, 'para', s))} />
          <Trajeto unidades={unidades} r={r} mudar={setR} />
        </div>
      </section>

      <Ofertas />
      <Matriz />

      <section className="lim numeros" aria-labelledby="numeros-t">
        <h2 id="numeros-t">Começou com um caminhão, em 1960</h2>
        <dl>
          <div>
            <dt>anos no agronegócio</dt>
            <dd>60</dd>
          </div>
          <div>
            <dt>cidades com unidade própria</dt>
            <dd>6</dd>
          </div>
          <div>
            <dt>modais: estrada, trilho e rio</dt>
            <dd>3</dd>
          </div>
        </dl>
        <Ir to="/sobre" tom="verde">
          Ver a nossa história
        </Ir>
      </section>
      <Chamada />
    </>
  )
}

export function Chamada() {
  return (
    <section className="chamada">
      <Foto nome="lavoura" alt="" larguras={[800, 1600]} w={1600} h={900} />
      <div className="lim">
        <h2>Precisa de uma solução para sua operação?</h2>
        <p>Conte o grão, o volume e a cidade. O pedido vai direto para quem atende.</p>
        <Ir to="/cotacao" tom="grao">
          Fale com nosso comercial
        </Ir>
      </div>
    </section>
  )
}
