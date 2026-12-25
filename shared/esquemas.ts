/** Formatos trocados entre site, painel e servidor. As mesmas regras valem nos dois lados. */
import { z } from 'zod'
import { pt } from 'zod/locales'
import { LISTA_GRAOS, type Grao } from '../web/src/dados/graos.ts'

// Mensagens que nenhum campo definiu saem em português.
z.config(pt())
const txt = (max: number, min = 0, msg = 'Preencha este campo.') => z.string(msg).trim().min(min, msg).max(max, `Use até ${max} caracteres.`)
const telefone = z
  .string('Informe o telefone com DDD. Exemplo: 54 99999-0000.')
  .trim()
  .refine(v => /^\d{10,13}$/.test(v.replace(/\D/g, '')), 'Informe o telefone com DDD. Exemplo: 54 99999-0000.')
const email = z.string('Confira o e-mail. Exemplo: nome@empresa.com.br.').trim().toLowerCase().max(160).pipe(z.email('Confira o e-mail. Exemplo: nome@empresa.com.br.'))
const aceite = z.literal(true, { error: 'Para enviar, é preciso aceitar a política de privacidade.' })
const grao = z.enum(LISTA_GRAOS as [Grao, ...Grao[]])
/** Campo escondido: pessoas não veem; robôs costumam preencher. */
const isca = z.string().max(200).optional()

export const LISTA_SERVICOS = ['armazenagem', 'logistica', 'warrant', 'fertilizantes'] as const
export const servico = z.enum(LISTA_SERVICOS, { error: 'Escolha um serviço.' })

export const operacao = z.object({
  grao: grao.optional(),
  produto: txt(120).optional(),
  volume: z.number({ error: 'Informe o volume em números.' }).positive('Informe um volume maior que zero.').max(5_000_000, 'Confira o volume informado.').optional(),
  medida: z.enum(['t', 'sacas']).default('t'),
  unidade: txt(40).optional(),
  origem: txt(120).optional(),
  destino: txt(120).optional(),
  previsao: txt(40).optional(),
  info: txt(2000).optional(),
})
export const contatoPessoa = z.object({
  nome: txt(120, 2, 'Informe seu nome.'),
  empresa: txt(120).optional(),
  telefone,
  email,
  cidade: txt(100).optional(),
  preferencia: z.enum(['whatsapp', 'telefone', 'email']).default('telefone'),
})
/** Cada serviço pede só o que o comercial precisa para começar a conversa. */
export const cotacao = z
  .object({ servico, operacao, contato: contatoPessoa, aceite, isca })
  .superRefine((c, x) => {
    const falta = (k: string, message: string) => x.addIssue({ code: 'custom', path: ['operacao', k], message })
    const o = c.operacao
    if (!o.volume) falta('volume', 'Informe o volume, mesmo que aproximado.')
    if ((c.servico === 'armazenagem' || c.servico === 'warrant') && !o.grao) falta('grao', 'Escolha o grão.')
    if (c.servico === 'logistica') {
      if (!o.origem) falta('origem', 'Informe de onde sai a carga.')
      if (!o.destino) falta('destino', 'Informe para onde vai a carga.')
    }
    if (c.servico === 'fertilizantes' && !o.produto) falta('produto', 'Informe o produto ou a formulação.')
  })
export type Cotacao = z.infer<typeof cotacao>

export const ASSUNTOS = {
  armazenagem: 'Armazenagem',
  fretes: 'Fretes e transporte',
  unidade: 'Falar com uma unidade',
  rh: 'Trabalhe conosco',
  privacidade: 'Privacidade e dados pessoais',
  geral: 'Outros assuntos',
} as const
export type Assunto = keyof typeof ASSUNTOS
export const mensagem = z.object({
  assunto: z.enum(Object.keys(ASSUNTOS) as [Assunto, ...Assunto[]]),
  unidade: txt(40).optional(),
  nome: txt(120, 2, 'Informe seu nome.'),
  telefone,
  email,
  texto: txt(3000, 10, 'Escreva sua mensagem em pelo menos 10 caracteres.'),
  aceite,
  isca,
})
export type Mensagem = z.infer<typeof mensagem>

export const AREAS = {
  operacional: 'Operacional',
  silos: 'Silos e armazenagem',
  transporte: 'Motoristas e transporte',
  administrativo: 'Administrativo',
  comercial: 'Comercial',
  outras: 'Outras áreas',
} as const
export type Area = keyof typeof AREAS
const area = z.enum(Object.keys(AREAS) as [Area, ...Area[]], { error: 'Escolha uma área.' })
export const candidatura = z.object({
  vaga: txt(60).optional(),
  nome: txt(120, 2, 'Informe seu nome.'),
  telefone,
  email,
  cidade: txt(100, 2, 'Informe sua cidade.'),
  area,
  linkedin: z
    .string()
    .trim()
    .max(200)
    .refine(v => !v || /^(https?:\/\/)?([\w-]+\.)?linkedin\.com\//i.test(v), 'Cole o endereço do seu perfil no LinkedIn.')
    .optional(),
  aceite,
  isca,
})
export type Candidatura = z.infer<typeof candidatura>
export const CURRICULO_MAX = 5 * 1024 * 1024
export const CURRICULO_TIPOS = { pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' } as const

export const vaga = z.object({
  titulo: txt(120, 3, 'Informe o título da vaga.'),
  unidade: txt(40, 1, 'Escolha a cidade.'),
  area,
  contrato: txt(60).default('CLT'),
  descricao: txt(4000, 20, 'Descreva a vaga em pelo menos 20 caracteres.'),
  requisitos: z.array(txt(200, 1)).max(20).default([]),
  beneficios: z.array(txt(200, 1)).max(20).default([]),
  publicada: z.boolean().default(false),
  exemplo: z.boolean().optional(),
})
export type Vaga = z.infer<typeof vaga>

const digitos = z
  .string()
  .trim()
  .transform(v => v.replace(/\D/g, ''))
  .refine(v => v === '' || /^55\d{10,11}$/.test(v), 'Use o número com 55 e DDD. Exemplo: 55 54 99999-0000.')
export const unidade = z.object({
  slug: z.string().regex(/^[a-z0-9-]{2,40}$/),
  nome: txt(80, 2),
  matriz: z.boolean(),
  endereco: txt(160, 3),
  bairro: txt(80),
  coord: z.tuple([z.number().min(-75).max(-30), z.number().min(-35).max(6)]),
  telefones: z.array(txt(30, 8)).max(5),
  whatsapp: digitos,
  email,
  mil: z.number().positive().max(5000),
  capacidade: txt(120),
  horario: txt(160),
  modais: z.array(z.enum(['rodoviario', 'ferroviario', 'hidroviario'])).min(1, 'Marque ao menos um modal.'),
  servicos: z.array(servico).min(1, 'Marque ao menos um serviço.'),
  graos: z.array(grao),
  resumo: txt(600, 10),
  estrutura: z.array(txt(200, 1)).max(20),
  video: z.string().regex(/^[\w-]{0,15}$/),
  ativo: z.boolean(),
})

export const config = z.object({
  /** WhatsApp por assunto. Vazio: o site oferece telefone e e-mail no lugar. */
  whatsapp: z.object({ armazenagem: digitos, fretes: digitos, rh: digitos, geral: digitos }),
  email: z.object({ armazenagem: email, logistica: email, warrant: email, fertilizantes: email, rh: email, privacidade: email, geral: email }),
  telefone: txt(30, 8),
  aviso: txt(200),
})
export type Config = z.infer<typeof config>
export const CONFIG_INICIAL: Config = {
  whatsapp: { armazenagem: '', fretes: '', rh: '', geral: '' },
  email: {
    armazenagem: 'girardi@pradozem.com.br',
    logistica: 'girardi@pradozem.com.br',
    warrant: 'girardi@pradozem.com.br',
    fertilizantes: 'zanon@pradozem.com.br',
    rh: 'girardi@pradozem.com.br',
    privacidade: 'girardi@pradozem.com.br',
    geral: 'girardi@pradozem.com.br',
  },
  telefone: '(54) 3198-3300',
  aviso: '',
}

export const PAPEIS = { admin: 'Administração', gestor: 'Gestão da operação', operador: 'Operação de uma unidade', comercial: 'Comercial', rh: 'Recursos humanos', editor: 'Conteúdo' } as const
export type Papel = keyof typeof PAPEIS
/** Quem pode ver e mudar cada parte do painel. */
export const PERMISSOES = {
  /** Silos, temperatura, esteiras, estoque e caminhões. Nunca aparece no site público. */
  operacao: ['admin', 'gestor', 'operador'],
  /** Escolha entre dados reais e de exemplo, divisão dos silos e chave dos sensores. */
  dados: ['admin', 'gestor'],
  leads: ['admin', 'comercial'],
  vagas: ['admin', 'rh'],
  candidaturas: ['admin', 'rh'],
  unidades: ['admin', 'editor'],
  config: ['admin', 'editor'],
  usuarios: ['admin'],
} as const satisfies Record<string, readonly Papel[]>
export type Recurso = keyof typeof PERMISSOES
export const pode = (p: Papel, r: Recurso) => (PERMISSOES[r] as readonly Papel[]).includes(p)
export const usuarioNovo = z
  .object({
    nome: txt(80, 2, 'Informe o nome.'),
    email,
    papel: z.enum(Object.keys(PAPEIS) as [Papel, ...Papel[]]),
    /** Só para quem opera uma unidade: a pessoa enxerga e comanda apenas ela. */
    unidade: txt(40).optional(),
    senha: z.string().min(12, 'Use pelo menos 12 caracteres.').max(200),
  })
  .refine(u => u.papel !== 'operador' || !!u.unidade, { path: ['unidade'], message: 'Escolha a unidade desta pessoa.' })
export const trocaSenha = z.object({ atual: z.string().min(1, 'Informe a senha atual.').max(200), nova: z.string().min(12, 'Use pelo menos 12 caracteres.').max(200) })
export const login = z.object({ email, senha: z.string().min(1, 'Informe a senha.').max(200) })

export const ETAPAS_LEAD = { novo: 'Novo', atendimento: 'Em atendimento', proposta: 'Proposta enviada', fechado: 'Fechado', perdido: 'Perdido' } as const
export const ETAPAS_CANDIDATO = { novo: 'Novo', analise: 'Em análise', entrevista: 'Entrevista', aprovado: 'Aprovado', banco: 'Banco de talentos', encerrado: 'Encerrado' } as const
export const mudaLead = z.object({ etapa: z.enum(Object.keys(ETAPAS_LEAD) as [keyof typeof ETAPAS_LEAD]).optional(), nota: txt(2000).optional() })
export const mudaCandidato = z.object({ etapa: z.enum(Object.keys(ETAPAS_CANDIDATO) as [keyof typeof ETAPAS_CANDIDATO]).optional(), nota: txt(2000).optional() })

/** Erros por campo, no formato que os formulários mostram: { "operacao.volume": "..." }. */
export function errosPorCampo(e: z.ZodError) {
  const r: Record<string, string> = {}
  for (const i of e.issues) r[i.path.join('.')] ??= i.message
  return r
}

export interface Meta {
  id: string
  criado: string
  mudado: string
}
export type Lead = Meta & {
  protocolo: string
  tipo: 'cotacao' | 'mensagem'
  etapa: keyof typeof ETAPAS_LEAD
  nota: string
  setor: string
  destino: string
  motivo: string
  aviso: 'enviado' | 'falhou' | 'sem-canal'
  exemplo?: boolean
  cotacao?: Omit<Cotacao, 'isca'>
  mensagem?: Omit<Mensagem, 'isca'>
}
export type Candidato = Meta &
  Omit<Candidatura, 'isca'> & {
    protocolo: string
    etapa: keyof typeof ETAPAS_CANDIDATO
    nota: string
    vagaTitulo: string
    arquivo: { id: string; nome: string; tipo: keyof typeof CURRICULO_TIPOS; tamanho: number }
    exemplo?: boolean
  }
export type VagaSalva = Meta & Vaga
export interface Usuario extends Meta {
  nome: string
  email: string
  papel: Papel
  unidade?: string
}
