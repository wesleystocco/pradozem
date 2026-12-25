import { Link } from 'react-router'
import { FotoUnidade, Ir } from '../comp/base.tsx'
import { useSite } from '../site.tsx'

export function NaoAchei() {
  return (
    <div className="lim vazia">
      <h1>Esta página não existe</h1>
      <p>O endereço pode ter mudado. Estes caminhos levam aonde a maioria quer chegar.</p>
      <div className="fila">
        <Ir to="/">Página inicial</Ir>
        <Ir to="/unidades" tom="fio">
          Unidades
        </Ir>
        <Ir to="/cotacao" tom="fio">
          Solicitar cotação
        </Ir>
      </div>
      <FotoUnidade slug="lagoa-vermelha" nome="Lagoa Vermelha" />
    </div>
  )
}

export function Privacidade() {
  const { config } = useSite()
  return (
    <article className="lim texto">
      <h1>Política de privacidade</h1>
      <p>Esta política explica, em linguagem direta, o que acontece com os dados que você informa neste site. Ela segue a Lei Geral de Proteção de Dados (Lei nº 13.709/2018).</p>
      <h2>Quem cuida dos dados</h2>
      <p>A Pradozem Comércio, Serviços e Transporte é a controladora. Para falar sobre privacidade, escreva para {config.email.privacidade} ou use a <Link to="/contato?assunto=privacidade">página de contato</Link>.</p>
      <h2>O que coletamos e para quê</h2>
      <div className="rola" tabIndex={0} role="region" aria-label="Dados e prazos">
        <table>
          <thead>
            <tr>
              <th scope="col">Onde</th>
              <th scope="col">Dados</th>
              <th scope="col">Para quê</th>
              <th scope="col">Guarda</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Cotação e contato</th>
              <td>Nome, empresa, telefone, e-mail, cidade e dados da carga</td>
              <td>Responder ao pedido e preparar proposta</td>
              <td>Enquanto durar a negociação e os prazos legais</td>
            </tr>
            <tr>
              <th scope="row">Vagas e banco de talentos</th>
              <td>Nome, telefone, e-mail, cidade, área, perfil no LinkedIn e currículo</td>
              <td>Seleção de pessoal</td>
              <td>Até 12 meses, com exclusão automática</td>
            </tr>
          </tbody>
        </table>
      </div>
      <h2>Quem vê</h2>
      <p>Cada pedido vai para o setor ou a unidade que atende. Currículos ficam em área restrita, abertos só pela equipe de recursos humanos. Não vendemos dados. Fornecedores de hospedagem e de e-mail podem processá-los em nosso nome.</p>
      <h2>Seus direitos</h2>
      <p>Você pode pedir confirmação, acesso, correção, cópia ou exclusão dos seus dados, e retirar o consentimento quando quiser. Informe o protocolo do envio, se tiver, para agilizar.</p>
      <h2>Segurança</h2>
      <p>O envio é cifrado, o painel da equipe exige senha e cada perfil só acessa a própria área.</p>
      <p className="fina">Texto-base preparado com o site. Precisa de revisão jurídica da empresa antes da publicação.</p>
    </article>
  )
}
export function Cookies() {
  return (
    <article className="lim texto">
      <h1>Cookies</h1>
      <p>Este site não usa cookies de publicidade, de rastreamento nem de estatística. Por isso não há aviso pedindo sua autorização.</p>
      <h2>O que existe</h2>
      <p>Um único cookie, chamado pz_sessao, criado só quando alguém da equipe entra no painel. Ele mantém a sessão por até 8 horas e some ao sair.</p>
      <h2>Vídeos</h2>
      <p>Os vídeos são do YouTube e só carregam depois que você clica. Nesse momento, o YouTube pode gravar os próprios cookies.</p>
      <p>
        Veja também a <Link to="/privacidade">política de privacidade</Link>.
      </p>
    </article>
  )
}
