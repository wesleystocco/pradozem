/**
 * Unidades da Pradozem. Endereços, telefones, e-mails e capacidades vêm do site oficial da empresa
 * e do mapa publicado por ela. O que diverge entre fontes está listado em docs/CONFIRMAR.md.
 */
import type { Grao } from '../web/src/dados/graos.ts'

export type ModalUnidade = 'rodoviario' | 'ferroviario' | 'hidroviario'
export type Servico = 'armazenagem' | 'logistica' | 'warrant' | 'fertilizantes'
export interface Unidade {
  slug: string
  nome: string
  matriz: boolean
  endereco: string
  bairro: string
  coord: [number, number]
  telefones: string[]
  /** Só dígitos, com DDI. Preenchido onde a empresa publica um celular; vazio nas demais. */
  whatsapp: string
  email: string
  /** Mil toneladas, para comparar as unidades. */
  mil: number
  capacidade: string
  horario: string
  modais: ModalUnidade[]
  servicos: Servico[]
  /** Grãos já citados publicamente para a unidade. Vazio: confirmar com a unidade. */
  graos: Grao[]
  resumo: string
  estrutura: string[]
  video: string
  ativo: boolean
}

export const MODAIS: Record<ModalUnidade, string> = { rodoviario: 'Rodoviário', ferroviario: 'Ferroviário', hidroviario: 'Hidroviário' }
export const SERVICOS: Record<Servico, string> = {
  armazenagem: 'Armazenagem e beneficiamento',
  logistica: 'Transporte e logística',
  warrant: 'Warrant',
  fertilizantes: 'Fertilizantes e adubos',
}

export const UNIDADES: Unidade[] = [
  {
    slug: 'passo-fundo',
    nome: 'Passo Fundo',
    matriz: true,
    endereco: 'Av. Rio Grande, 7000',
    bairro: 'Valinhos',
    coord: [-52.4682261, -28.2259665],
    telefones: ['(54) 3198-3300'],
    whatsapp: '',
    email: 'girardi@pradozem.com.br',
    mil: 350,
    capacidade: '350 mil toneladas estáticas',
    horario: '',
    modais: ['rodoviario', 'ferroviario'],
    servicos: ['armazenagem', 'logistica', 'warrant'],
    graos: ['soja', 'milho', 'trigo', 'cevada'],
    resumo: 'A matriz. São 48 silos metálicos e um graneleiro no planalto, com recepção rodoviária de até 2.000 toneladas por hora e terminal ferroviário dentro do pátio.',
    estrutura: [
      '48 silos metálicos e 1 graneleiro',
      '18 moegas com tombadores, até 2.000 t/h',
      'Terminal ferroviário de 500 t/h',
      '5 secadores indiretos de 120 t/h cada',
      'Limpeza de 300 t/h',
      'Aeração, resfriamento de grãos e termometria computadorizada',
      'Laboratório de classificação',
      'Unidade de beneficiamento de sementes para 5.000 t',
    ],
    video: 'gOZZ6Bq8rcI',
    ativo: true,
  },
  {
    slug: 'rio-grande',
    nome: 'Rio Grande',
    matriz: false,
    endereco: 'Av. Maximiliano da Fonseca, 4500',
    bairro: 'Distrito Industrial',
    coord: [-52.109527, -32.091377],
    telefones: ['(53) 3233-3208'],
    whatsapp: '',
    email: 'zanon@pradozem.com.br',
    mil: 220,
    capacidade: '120 mil t de fertilizantes e 100 mil t de cereais',
    horario: '',
    modais: ['rodoviario', 'ferroviario'],
    servicos: ['armazenagem', 'logistica', 'fertilizantes'],
    graos: [],
    resumo: 'A unidade do porto. Recebe fertilizante que chega de navio, mistura, ensaca e manda para o interior. No sentido contrário, armazena o cereal que vai embarcar.',
    estrutura: ['120 mil t estáticas para fertilizantes', '100 mil t estáticas para cereais', '5 unidades de mistura e ensaque, até 3.000 t por dia', 'Terminal ferroviário', 'No Distrito Industrial, junto ao porto'],
    video: 'ivKAtFR4BeE',
    ativo: true,
  },
  {
    slug: 'cachoeira-do-sul',
    nome: 'Cachoeira do Sul',
    matriz: false,
    endereco: 'Rua Moron, s/n',
    bairro: 'Centro',
    coord: [-52.8901183, -30.0487169],
    telefones: ['(51) 2193-0045'],
    whatsapp: '',
    email: 'admcachoeiradosul@pradozem.com.br',
    mil: 68,
    capacidade: '68 mil toneladas estáticas',
    horario: '',
    modais: ['rodoviario', 'hidroviario'],
    servicos: ['armazenagem', 'logistica'],
    graos: ['arroz', 'soja', 'milho', 'trigo', 'cevada'],
    resumo: 'O antigo complexo da Cesa, comprado em 2019, à beira do Rio Jacuí. É a unidade com terminal hidroviário: do rio, a carga segue por água até Rio Grande.',
    estrutura: ['68 mil t estáticas', 'Terminal hidroviário no Rio Jacuí', 'Limpeza e secagem de cereais', 'Muitas células, para manter lotes diferentes separados'],
    video: '7tvPtBSK0zw',
    ativo: true,
  },
  {
    slug: 'bage',
    nome: 'Bagé',
    matriz: false,
    endereco: 'Av. Visconde Ribeiro de Magalhães, 2181',
    bairro: '',
    coord: [-54.0693836, -31.347382],
    telefones: ['(53) 99960-6722'],
    whatsapp: '5553999606722',
    email: 'admbage@pradozem.com.br',
    mil: 22,
    capacidade: '22 mil toneladas estáticas',
    horario: '',
    modais: ['rodoviario', 'ferroviario'],
    servicos: ['armazenagem', 'logistica'],
    graos: ['cevada'],
    resumo: 'Na Campanha, perto da fronteira. A unidade veio da Cesa em 2019 e seca o grão por ar quente indireto, sem contato com a fumaça.',
    estrutura: ['22 mil t estáticas', 'Limpeza e secagem indireta de cereais', 'Terminal ferroviário'],
    video: '2pjpony1olA',
    ativo: true,
  },
  {
    slug: 'cruz-alta',
    nome: 'Cruz Alta',
    matriz: false,
    endereco: 'Av. Padre Francisco Pacheco, 3432',
    bairro: 'São Miguel',
    coord: [-53.5879342, -28.628262],
    telefones: ['(54) 99627-0950', '(54) 99184-6665'],
    whatsapp: '5554996270950',
    email: 'admcruzalta@pradozem.com.br',
    mil: 22,
    capacidade: '22 mil toneladas estáticas',
    horario: '',
    modais: ['rodoviario', 'ferroviario'],
    servicos: ['armazenagem', 'logistica'],
    graos: [],
    resumo: 'No noroeste produtor, com trilho na porta. As células menores permitem guardar produtos distintos sem misturar.',
    estrutura: ['22 mil t estáticas', 'Terminal ferroviário', 'Limpeza e secagem de cereais', 'Alta capacidade de segregação de produtos distintos'],
    video: 'ggOAuCXf_dQ',
    ativo: true,
  },
  {
    slug: 'lagoa-vermelha',
    nome: 'Lagoa Vermelha',
    matriz: false,
    endereco: 'Av. Presidente Vargas, 01',
    bairro: '',
    coord: [-51.5450684, -28.2135301],
    telefones: ['(54) 99639-6767', '(54) 99604-4667'],
    whatsapp: '5554996396767',
    email: 'admlagoavermelha@pradozem.com.br',
    mil: 6,
    capacidade: '6 mil toneladas estáticas',
    horario: '',
    modais: ['rodoviario'],
    servicos: ['armazenagem', 'logistica'],
    graos: [],
    resumo: 'Nos Campos de Cima da Serra, a 101 km da matriz pela BR-285. Recebe, limpa e seca a produção da região.',
    estrutura: ['6 mil t estáticas', 'Limpeza e secagem de cereais'],
    video: '-BliLzcYfv0',
    ativo: true,
  },
]

export const ESCRITORIOS = [
  { nome: 'Canoas', endereco: 'Rua Dr. Barcellos, 1455', telefone: '(54) 3198-3300', email: 'canoas@pradozem.com.br' },
  { nome: 'Porto Alegre', endereco: 'Rua Faria Santos, 164', telefone: '(54) 3198-3300', email: 'poa@pradozem.com.br' },
]
