import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Foto, FotoUnidade, Ir, t0 } from '../comp/base.tsx'
import { EscolheGrao } from '../comp/EscolheGrao.tsx'
import { type Grao, GRAOS } from '../dados/graos.ts'

/** Água que sai na secagem, pela conta de matéria seca. */
const quebra = (t: number, de: number, para: number) => (de <= para ? 0 : (t * (de - para)) / (100 - para))

/** Conta que o produtor faz antes de entregar: água que sai e sacas que sobram. */
function Conta() {
  const [grao, setGrao] = useState<Grao>('soja'),
    [t, setT] = useState(900),
    [u, setU] = useState(17),
    alvo = GRAOS[grao].seco,
    agua = quebra(t, u, alvo),
    fica = t - agua,
    saca = grao === 'arroz' ? 50 : 60
  return (
    <div className="conta">
      <h3>Quanto sobra depois de secar?</h3>
      <EscolheGrao valor={grao} mudar={setGrao} nome="Grão" />
      <label>
        Carga úmida <b>{t0(t)} t</b>
        <input type="range" min="50" max="7000" step="50" value={t} onChange={e => setT(+e.target.value)} />
      </label>
      <label>
        Umidade <b>{t0(u, 1)}%</b>
        <input type="range" min="12" max="26" step="0.5" value={u} onChange={e => setU(+e.target.value)} />
      </label>
      <div role="status">
        <p className="conta-n">
          <b>{t0(fica)}</b> t secas
        </p>
        <i className="conta-b" aria-hidden="true">
          <i style={{ width: `${(fica / t) * 100}%`, backgroundColor: GRAOS[grao].cor }} />
        </i>
        <p>
          {u > alvo ? `Saem ${t0(agua)} t de água até chegar a ${alvo}%.` : 'O grão já está no ponto de guardar.'} São {t0((fica * 1000) / saca)} sacas de {saca} kg.
        </p>
      </div>
      <p className="fina">Conta só a água. O desconto final também considera impurezas e a tabela combinada em contrato.</p>
    </div>
  )
}

export function Servicos() {
  const { hash } = useLocation()
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: 'instant' })
  }, [hash])
  return (
    <>
      <section className="faixa-topo">
        <Foto nome="silos-topo" alt="Silos da matriz vistos de cima" larguras={[1120]} w={1120} h={530} urgente />
        <div className="lim">
          <h1>Guardar, mover, financiar e adubar</h1>
          <p>Quatro serviços que se encontram no mesmo pátio. Peça um só ou uma proposta que junte vários.</p>
          <nav className="chips" aria-label="Serviços nesta página">
            {[
              ['armazenagem', 'Armazenagem'],
              ['logistica', 'Logística'],
              ['warrant', 'Warrant'],
              ['fertilizantes', 'Fertilizantes'],
            ].map(([id, n]) => (
              <button key={id} type="button" onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })}>
                {n}
              </button>
            ))}
          </nav>
        </div>
      </section>

      <section className="serv lim" id="armazenagem">
        <div>
          <h2>Armazenagem e beneficiamento</h2>
          <p>Recebemos soja, arroz, milho, trigo e cevada. Cada carga é pesada, classificada, limpa e, se precisar, seca. Depois segue para um silo onde só entra o mesmo grão.</p>
          <ul className="marcas">
            <li>Recepção com tombador e classificação em laboratório</li>
            <li>Limpeza e secagem, com ar indireto em Passo Fundo e Bagé</li>
            <li>Aeração e resfriamento para manter a qualidade</li>
            <li>Lotes separados por produto e qualidade</li>
          </ul>
          <Ir to="/cotacao?servico=armazenagem" tom="verde">
            Solicitar cotação de armazenagem
          </Ir>
        </div>
        <Conta />
      </section>

      <section className="mercado">
        <div className="lim">
          <p className="mercado-n">
            <b>6 em cada 10</b> toneladas de uma safra cheia cabem nos armazéns do estado.
          </p>
          <div>
            <h2>Por que garantir espaço antes da colheita</h2>
            <p>O que não cabe precisa sair na hora, no pico do frete e do preço baixo. Quem reserva antes escolhe quando vender.</p>
            <p className="fina">
              Fontes: <a href="https://www.jornaldocomercio.com/agro/2025/02/1191822-deficit-de-armazenagem-e-minimizado-pelas-quebras-nas-safras-do-rs.html" target="_blank" rel="noopener noreferrer">Acergs, no Jornal do Comércio</a>. O estado soma 38,9 milhões de toneladas de capacidade, segundo o <a href="https://agenciadenoticias.ibge.gov.br/pt/agencia-sala-de-imprensa/47075-capacidade-de-armazenagem-agricola-cresce-1-1-e-chega-a-233-8-milhoes-de-toneladas-no-segundo-semestre-de-2025.html?lang=pt-BR" target="_blank" rel="noopener noreferrer">IBGE</a>.
            </p>
          </div>
        </div>
      </section>

      <section className="serv lim inv" id="logistica">
        <FotoUnidade slug="cachoeira-do-sul" nome="Cachoeira do Sul, à beira do Rio Jacuí" sizes="(max-width: 900px) 100vw, 50vw" />
        <div>
          <h2>Transporte e logística</h2>
          <p>A empresa nasceu na estrada e hoje combina três modais. O caminhão busca na lavoura; o trem e a barcaça levam volume grande até o porto.</p>
          <dl className="dados">
            <div>
              <dt>Rodovia</dt>
              <dd>Todas as unidades</dd>
            </div>
            <div>
              <dt>Ferrovia</dt>
              <dd>Passo Fundo, Cruz Alta, Bagé e Rio Grande</dd>
            </div>
            <div>
              <dt>Hidrovia</dt>
              <dd>Cachoeira do Sul, pelo Rio Jacuí</dd>
            </div>
          </dl>
          <div className="fila">
            <Ir to="/cotacao?servico=logistica" tom="verde">
              Solicitar cotação de transporte
            </Ir>
            <Ir to="/unidades?aba=rotas" tom="fio">
              Ver rotas no mapa
            </Ir>
          </div>
        </div>
      </section>

      <section className="serv lim" id="warrant">
        <div>
          <h2>Warrant</h2>
          <p>O warrant é um título ligado ao grão que está no armazém. Com ele, o dono pode buscar crédito dando a mercadoria como garantia, sem precisar vender logo depois da colheita.</p>
          <Ir to="/cotacao?servico=warrant" tom="verde">
            Consultar condições comerciais
          </Ir>
        </div>
        <ol className="passos-w">
          {[
            ['O grão entra no armazém', 'Peso, classificação e quantidade ficam registrados.'],
            ['O título é emitido', 'Ele representa o produto depositado e a garantia sobre ele.'],
            ['O dono negocia o crédito', 'Com o banco ou outro financiador, que avalia as condições.'],
            ['Dívida paga, grão liberado', 'O produto pode ser vendido ou retirado quando o preço agradar.'],
          ].map(([b, x]) => (
            <li key={b}>
              <span>
                <b>{b}</b>
                {x}
              </span>
            </li>
          ))}
        </ol>
      </section>

      <section className="serv lim inv" id="fertilizantes">
        <Foto nome="ensaque" alt="Big bags de fertilizante empilhados em um armazém" larguras={[800, 1600]} w={1600} h={1067} sizes="(max-width: 900px) 100vw, 50vw" />
        <div>
          <h2>Fertilizantes e adubos</h2>
          <p>Em Rio Grande, o produto chega pelo porto, fica em armazém próprio e sai misturado e ensacado para o interior, por caminhão ou trem.</p>
          <dl className="dados">
            <div>
              <dt>Armazenagem</dt>
              <dd>120 mil t estáticas</dd>
            </div>
            <div>
              <dt>Mistura e ensaque</dt>
              <dd>5 unidades, até 3.000 t por dia</dd>
            </div>
          </dl>
          <Ir to="/cotacao?servico=fertilizantes" tom="verde">
            Consultar produtos e condições
          </Ir>
        </div>
      </section>
      <p className="lim fina serv-fim">
        Dúvida sobre qual serviço pedir? <Link to="/contato">Fale com a gente</Link>.
      </p>
    </>
  )
}
