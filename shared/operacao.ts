/**
 * Formatos da operação interna, trocados entre o servidor e o Painel de Gestor.
 * Só tipos e constantes: os dados ficam no servidor e saem apenas para quem tem o perfil certo.
 */
import { z } from 'zod'
import { GRAOS, type Grao, LISTA_GRAOS } from '../web/src/dados/graos.ts'

/** Sensores de temperatura por silo: cabos na horizontal, níveis do piso ao topo. */
export const CABOS = 7
export const NIVEIS = 9
/** Diferença para a média, em graus, que caracteriza ponto quente. */
export const PONTO_QUENTE = 5
export const T_MIN = 12
export const T_MAX = 42

export const ADUBOS = {
  ureia: { nome: 'Ureia', cor: '#dfe6e4' },
  map: { nome: 'MAP', cor: '#b9b1a2' },
  kcl: { nome: 'Cloreto de potássio', cor: '#cf8f7c' },
  npk: { nome: 'NPK misturado', cor: '#a9bfae' },
} as const
export type Adubo = keyof typeof ADUBOS
export type Produto = Grao | Adubo
export const PRODUTOS: Record<Produto, { nome: string; cor: string }> = { ...GRAOS, ...ADUBOS }
export const eGrao = (p: Produto | null): p is Grao => !!p && p in GRAOS

export type Estado = 'vazio' | 'estavel' | 'atencao' | 'quente'
export type Construcao = 'metalico' | 'concreto' | 'armazem'
export type Modal = 'caminhao' | 'trem' | 'barcaca'
export const NOME_MODAL: Record<Modal, string> = { caminhao: 'Caminhão', trem: 'Trem', barcaca: 'Barcaça' }

export interface SiloVisto {
  id: string
  bateria: string
  produto: Produto | null
  t: number
  cap: number
  umidade: number
  aeracao: boolean
  max: number
  media: number
  estado: Estado
  /** Hora da última leitura de temperatura, em horas desde 1970. Nulo quando nunca houve. */
  medido: number | null
}
export interface SiloAberto extends SiloVisto {
  /** Temperatura por nível e cabo: posição = nível * CABOS + cabo. Vazio quando não há grão. */
  temp: number[]
  min: number
  cabo: number
  nivel: number
  /** Só vem preenchido no silo pedido. */
  historico: { h: number; max: number; media: number; ar: number }[]
}
export interface Carga {
  id: string
  /** Vazio quando o caminhão é de produtor ou de terceiro. */
  frota: string
  produto: Produto
  t: number
  umidade: number
  chegou: number
}
export interface Linha {
  id: string
  nome: string
  construcao: Construcao
  entrada: { carga: Carga; destino: string; falta: number; secando: boolean; vazao: number } | null
  saida: { modal: Modal; origem: string; falta: number; total: number; vazao: number } | null
  pausada: boolean
}
export interface Unidade {
  slug: string
  baterias: Linha[]
  silos: SiloVisto[]
  destinos: Partial<Record<Grao, string>>
  fila: Carga[]
  modais: Modal[]
}
export interface Resumo {
  slug: string
  nome: string
  matriz: boolean
  cap: number
  t: number
  silos: number
  fila: number
  /** Vazão agora (t/h) nos dados de exemplo; toneladas do dia nos dados reais. */
  entrada: number
  saida: number
  alertas: number
  graves: number
  produtos: { produto: Produto; t: number }[]
}
export interface Alerta {
  id: string
  nivel: 'grave' | 'atencao' | 'aviso'
  titulo: string
  texto: string
  unidade: string
  silo?: string
  frota?: string
  /** O que resolve, quando dá para resolver daqui. */
  acao?: 'aerar'
}
export interface Viagem {
  id: string
  /** Placa ou número da frota. */
  nome: string
  de: string
  para: string
  produto: Produto
  t: number
  km: number
  vias: string[]
  /** 0 a 1 no trajeto. */
  p: number
  estado: 'estrada' | 'parado' | 'patio'
  /** Horas até chegar, no ritmo atual. */
  falta: number
  /** A posição veio do rastreador. Sem isso, é estimada pela hora de saída. */
  gps: boolean
}
export interface Evento {
  h: number
  unidade: string
  texto: string
  quem: string
}
export interface Operacao {
  /** Relógio da operação, em milissegundos. */
  agora: number
  /** Dados de exemplo, gerados pelo simulador. */
  simulado: boolean
  /** Ninguém escolheu ainda entre começar com os dados da empresa ou ficar no exemplo. */
  escolher?: boolean
  unidades: Resumo[]
  alertas: Alerta[]
  frota: Viagem[]
  eventos: Evento[]
  unidade: Unidade
  /** Silos da bateria em tela, com todos os sensores. */
  abertos: SiloAberto[]
}

const curto = z.string().min(1).max(20),
  unidade = z.string().min(1).max(40),
  id = z.string().min(1).max(60),
  produto = z.enum(Object.keys(PRODUTOS) as [Produto, ...Produto[]], 'Escolha o produto.'),
  t = z.number('Informe as toneladas.').positive('Informe as toneladas.').max(5000, 'Confira as toneladas.'),
  umidade = z.number('Informe a umidade.').min(0, 'Confira a umidade.').max(45, 'Confira a umidade.'),
  placa = z.string().trim().toUpperCase().min(2, 'Informe a placa ou o número da frota.').max(20),
  lado = z.enum(['entrada', 'saida'])
/** Uma leitura vem do piso para o topo, um valor por cabo em cada nível. */
export const leitura = z
  .array(z.number('Preencha todos os sensores.').min(-10, 'Confira as temperaturas.').max(90, 'Confira as temperaturas.'))
  .min(CABOS, 'Preencha ao menos um nível.')
  .max(CABOS * NIVEIS)
  .refine(l => l.length % CABOS === 0, 'Preencha todos os cabos de cada nível.')

export const comando = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('aerar'), unidade, silo: curto, liga: z.boolean() }),
  z.object({ tipo: z.literal('destino'), unidade, grao: z.enum(LISTA_GRAOS as [Grao, ...Grao[]]), silo: curto }),
  z.object({ tipo: z.literal('expedir'), unidade, silo: curto, modal: z.enum(['caminhao', 'trem', 'barcaca']), t: z.number().min(1).max(5000) }),
  z.object({ tipo: z.literal('encerrar'), unidade, bateria: curto }),
  z.object({ tipo: z.literal('pausar'), unidade, bateria: curto, pausa: z.boolean() }),
  z.object({ tipo: z.literal('adiantar'), unidade }),
  // Daqui para baixo, só com os dados reais.
  z.object({ tipo: z.literal('estoque'), unidade, silos: z.array(z.object({ id: curto, produto: produto.nullable(), t: z.number('Informe as toneladas.').min(0).max(200_000), umidade })).min(1).max(20) }),
  z.object({ tipo: z.literal('ler'), unidade, silo: curto, temp: leitura }),
  z.object({ tipo: z.literal('chegar'), unidade, placa, produto, t, umidade }),
  z.object({ tipo: z.literal('dispensar'), unidade, carga: id }),
  z.object({ tipo: z.literal('descarregar'), unidade, carga: id, silo: curto }),
  z.object({ tipo: z.literal('concluir'), unidade, bateria: curto, lado, t, umidade: umidade.optional() }),
  z.object({ tipo: z.literal('desistir'), unidade, bateria: curto, lado }),
  z.object({ tipo: z.literal('viajar'), unidade, para: z.string().min(1, 'Escolha o destino.').max(40), placa, produto, t, umidade }),
  z.object({ tipo: z.literal('viagem'), unidade, id, estado: z.enum(['estrada', 'parado', 'patio', 'cancelada']) }),
])
export type Comando = z.infer<typeof comando>

/** Como os silos de uma unidade estão divididos. A letra da bateria abre o nome do silo: A1, A2... */
export const planta = z
  .array(
    z.object({
      id: z.string().regex(/^[A-Z]$/, 'Use uma letra.'),
      nome: z.string().trim().min(1, 'Dê um nome.').max(30),
      construcao: z.enum(['metalico', 'concreto', 'armazem']),
      n: z.number('Informe quantos silos.').int().min(1, 'Informe quantos silos.').max(12, 'Até 12 silos por bateria.'),
      cap: z.number('Informe a capacidade.').min(1, 'Informe a capacidade.').max(200_000),
    }),
  )
  .min(1)
  .max(20)
  .refine(l => new Set(l.map(b => b.id)).size === l.length, 'Cada bateria precisa de uma letra diferente.')
export type Planta = z.infer<typeof planta>

/** O que cada equipamento manda pela porta dos sensores. */
export const leituraRemota = z.object({ unidade, silo: curto, temp: leitura })
export const posicaoRemota = z.object({ placa, lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180) })
