/** Dados fictícios, só para a demonstração. Nunca são gravados no servidor. */
import type { Banco } from './banco.ts'
import { criarUsuario, semear } from './app.ts'

export const DEMO = { email: 'demo@exemplo.com.br', senha: 'demonstracao-2026' }
const ha = (h: number) => new Date(Date.now() - h * 3600_000).toISOString()

export async function encherExemplos(b: Banco) {
  await semear(b)
  await criarUsuario(b, { nome: 'Conta de demonstração', papel: 'admin', ...DEMO })
  await criarUsuario(b, { nome: 'Gestão (exemplo)', papel: 'gestor', email: 'gestor@exemplo.com.br', senha: DEMO.senha })
  await criarUsuario(b, { nome: 'Operação Cachoeira (exemplo)', papel: 'operador', unidade: 'cachoeira-do-sul', email: 'operador@exemplo.com.br', senha: DEMO.senha })
  const vagas = [
    { titulo: 'Operador de silo (exemplo)', unidade: 'passo-fundo', area: 'silos', contrato: 'CLT', publicada: true, exemplo: true, descricao: 'Acompanhar recepção, secagem, termometria e aeração dos silos. Registrar as leituras de temperatura do turno e avisar o laboratório quando algum cabo passar do limite.', requisitos: ['Ensino médio completo', 'NR-33 e NR-35, ou disposição para fazer os cursos', 'Disponibilidade para turnos na safra'], beneficios: ['A confirmar pela empresa'] },
    { titulo: 'Motorista de carreta graneleira (exemplo)', unidade: 'rio-grande', area: 'transporte', contrato: 'CLT', publicada: true, exemplo: true, descricao: 'Transportar grãos e fertilizantes entre o porto e as unidades do interior, com conferência de lacre, nota e pesagem.', requisitos: ['CNH E', 'Experiência com carga a granel'], beneficios: ['A confirmar pela empresa'] },
    { titulo: 'Classificador de grãos (exemplo)', unidade: 'cachoeira-do-sul', area: 'operacional', contrato: 'CLT', publicada: true, exemplo: true, descricao: 'Coletar amostras na recepção e classificar umidade, impureza e avariados de soja, arroz e cevada.', requisitos: ['Curso de classificação de grãos'], beneficios: ['A confirmar pela empresa'] },
  ]
  for (const v of vagas.reverse()) await b.criar('vagas', v)
  const pessoa = (nome: string, cidade: string, empresa?: string) => ({ nome, empresa, telefone: '(00) 00000-0000', email: 'exemplo@exemplo.com.br', cidade, preferencia: 'telefone' })
  const leads = [
    { protocolo: 'PZ-EXEMP1', criado: ha(2), etapa: 'novo', cotacao: { servico: 'armazenagem', operacao: { grao: 'soja', volume: 1800, medida: 't', unidade: 'cruz-alta', previsao: '2027-03' }, contato: pessoa('Pessoa Exemplo A', 'Ijuí', 'Fazenda Exemplo') }, setor: 'Unidade Cruz Alta', destino: 'admcruzalta@pradozem.com.br', motivo: 'Unidade escolhida no formulário' },
    { protocolo: 'PZ-EXEMP2', criado: ha(7), etapa: 'atendimento', cotacao: { servico: 'logistica', operacao: { grao: 'milho', volume: 640, medida: 't', origem: 'Passo Fundo', destino: 'Porto de Rio Grande' }, contato: pessoa('Pessoa Exemplo B', 'Passo Fundo', 'Cooperativa Exemplo') }, setor: 'Comercial: Transporte e logística', destino: 'girardi@pradozem.com.br', motivo: 'Setor do serviço' },
    { protocolo: 'PZ-EXEMP3', criado: ha(27), etapa: 'proposta', cotacao: { servico: 'fertilizantes', operacao: { produto: 'NPK 05-20-20', volume: 300, medida: 't', destino: 'Vacaria' }, contato: pessoa('Pessoa Exemplo C', 'Vacaria') }, setor: 'Comercial: Fertilizantes e adubos', destino: 'zanon@pradozem.com.br', motivo: 'Setor do serviço' },
    { protocolo: 'PZ-EXEMP4', criado: ha(49), etapa: 'fechado', cotacao: { servico: 'armazenagem', operacao: { grao: 'cevada', volume: 5200, medida: 't', unidade: 'bage' }, contato: pessoa('Pessoa Exemplo D', 'Bagé', 'Maltaria Exemplo') }, setor: 'Unidade Bagé', destino: 'admbage@pradozem.com.br', motivo: 'Unidade escolhida no formulário' },
  ]
  for (const l of leads.reverse()) await b.criar('leads', { tipo: 'cotacao', nota: '', aviso: 'sem-canal', exemplo: true, ...l })
  await b.criar('leads', { protocolo: 'PZ-EXEMP5', criado: ha(1), tipo: 'mensagem', etapa: 'novo', nota: '', aviso: 'sem-canal', exemplo: true, setor: 'Contato institucional', destino: 'girardi@pradozem.com.br', motivo: 'Contato geral', mensagem: { assunto: 'geral', nome: 'Pessoa Exemplo E', telefone: '(00) 00000-0000', email: 'exemplo@exemplo.com.br', texto: 'Gostaria de agendar uma visita técnica com uma turma de agronomia.' } })
  const texto = new TextEncoder().encode('%PDF-1.4\n% Currículo de exemplo da demonstração.\n')
  for (const [nome, cidade, area, vagaTitulo, etapa, h] of [
    ['Pessoa Exemplo F', 'Passo Fundo', 'silos', 'Operador de silo (exemplo)', 'novo', 5],
    ['Pessoa Exemplo G', 'Rio Grande', 'transporte', 'Motorista de carreta graneleira (exemplo)', 'entrevista', 30],
    ['Pessoa Exemplo H', 'Bagé', 'administrativo', 'Banco de talentos', 'banco', 80],
  ] as const) {
    const id = await b.guardar({ nome: 'curriculo-exemplo.pdf', tipo: 'pdf', dados: texto })
    await b.criar('candidatos', { protocolo: `PZ-EXEMP${nome.at(-1)}`, criado: ha(h), nome, cidade, area, vagaTitulo, etapa, telefone: '(00) 00000-0000', email: 'exemplo@exemplo.com.br', aceite: true, nota: '', exemplo: true, arquivo: { id, nome: 'curriculo-exemplo.pdf', tipo: 'pdf', tamanho: texto.length } })
  }
}
