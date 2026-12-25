/** Título, descrição e endereço de cada página pública. Alimenta o HTML pronto, o sitemap e o título da aba. */
import { UNIDADES } from './unidades.ts'

export interface Pagina {
  rota: string
  titulo: string
  descricao: string
  foto?: string
  indexar?: boolean
}
const M = 'Pradozem'
export const PAGINAS: Pagina[] = [
  { rota: '/', titulo: `${M}: armazenagem de grãos e logística no Rio Grande do Sul`, descricao: 'Armazenagem, secagem, transporte rodoviário, ferroviário e hidroviário, warrant e fertilizantes em seis cidades gaúchas. Peça uma cotação.' },
  { rota: '/sobre', titulo: `Sobre nós: 60 anos no agronegócio gaúcho | ${M}`, descricao: 'Do transporte de granéis em 1960 aos complexos de silos em seis cidades. Conheça a história e a estrutura da Pradozem.' },
  { rota: '/servicos', titulo: `Serviços: armazenagem, logística, warrant e fertilizantes | ${M}`, descricao: 'Recepção, limpeza, secagem e guarda de soja, arroz, milho, trigo e cevada. Transporte por estrada, trilho e rio. Warrant e fertilizantes.' },
  { rota: '/unidades', titulo: `Unidades e rotas no Rio Grande do Sul | ${M}`, descricao: 'Mapa com a matriz em Passo Fundo e as filiais em Rio Grande, Cachoeira do Sul, Bagé, Cruz Alta e Lagoa Vermelha. Calcule rotas entre elas.' },
  ...UNIDADES.map(u => ({ rota: `/unidades/${u.slug}`, titulo: `Unidade ${u.nome}: endereço, contato e estrutura | ${M}`, descricao: `${u.capacidade} em ${u.nome}, RS. ${u.endereco}. Telefone ${u.telefones[0]}. Veja serviços, modais e como chegar.`, foto: `fotos/u-${u.slug}.webp` })),
  { rota: '/cotacao', titulo: `Solicitar cotação | ${M}`, descricao: 'Peça cotação de armazenagem, frete, warrant ou fertilizantes em três etapas. O pedido vai direto para o setor ou a unidade que atende.' },
  { rota: '/trabalhe-conosco', titulo: `Trabalhe conosco: vagas e banco de talentos | ${M}`, descricao: 'Veja as vagas abertas por cidade e área ou deixe seu currículo no banco de talentos da Pradozem.' },
  { rota: '/contato', titulo: `Contato | ${M}`, descricao: 'Telefones, e-mails e endereços da matriz, das unidades e dos escritórios da Pradozem.' },
  { rota: '/privacidade', titulo: `Política de privacidade | ${M}`, descricao: 'Quais dados o site coleta, para quê, por quanto tempo e como pedir acesso, correção ou exclusão.' },
  { rota: '/cookies', titulo: `Cookies | ${M}`, descricao: 'O site não usa cookies de publicidade nem de rastreamento.' },
  { rota: '/enviado', titulo: `Pedido enviado | ${M}`, descricao: 'Confirmação de envio.', indexar: false },
]
export const pagina = (rota: string) => PAGINAS.find(p => p.rota === (rota.replace(/\/+$/, '') || '/'))
