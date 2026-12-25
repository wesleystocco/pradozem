/** Decide para onde vai cada pedido: unidade escolhida, depois setor do serviço, depois o contato institucional. */
import type { Assunto, Config, Cotacao, Mensagem } from './esquemas.ts'
import { SERVICOS, type Unidade } from './unidades.ts'

export interface Destino {
  setor: string
  destino: string
  motivo: string
}
const limpa = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function encaminharCotacao(c: Pick<Cotacao, 'servico' | 'operacao' | 'contato'>, unidades: Unidade[], cfg: Config): Destino {
  const vivas = unidades.filter(u => u.ativo),
    faz = (u: Unidade) => u.servicos.includes(c.servico),
    escolhida = vivas.find(u => u.slug === c.operacao.unidade)
  if (escolhida && faz(escolhida)) return { setor: `Unidade ${escolhida.nome}`, destino: escolhida.email, motivo: 'Unidade escolhida no formulário' }
  // Frete tem mesa própria; nos outros serviços, a cidade citada indica a unidade.
  if (c.servico !== 'logistica') {
    const lugar = limpa([c.operacao.origem, c.contato.cidade].filter(Boolean).join(' ')),
      perto = lugar && vivas.find(u => faz(u) && lugar.includes(limpa(u.nome)))
    if (perto) return { setor: `Unidade ${perto.nome}`, destino: perto.email, motivo: 'Cidade informada tem unidade' }
  }
  const e = cfg.email[c.servico]
  return e ? { setor: `Comercial: ${SERVICOS[c.servico]}`, destino: e, motivo: 'Setor do serviço' } : { setor: 'Contato institucional', destino: cfg.email.geral, motivo: 'Sem setor configurado' }
}

export function encaminharMensagem(m: Pick<Mensagem, 'assunto' | 'unidade'>, unidades: Unidade[], cfg: Config): Destino {
  const u = unidades.find(u => u.ativo && u.slug === m.unidade)
  if (m.assunto === 'unidade' && u) return { setor: `Unidade ${u.nome}`, destino: u.email, motivo: 'Unidade escolhida no formulário' }
  const por: Partial<Record<Assunto, [string, string]>> = {
    armazenagem: ['Comercial: armazenagem', cfg.email.armazenagem],
    fretes: ['Comercial: fretes', cfg.email.logistica],
    rh: ['Recursos humanos', cfg.email.rh],
    privacidade: ['Privacidade', cfg.email.privacidade],
  }
  const p = por[m.assunto]
  return p?.[1] ? { setor: p[0], destino: p[1], motivo: 'Assunto escolhido' } : { setor: 'Contato institucional', destino: cfg.email.geral, motivo: 'Contato geral' }
}
