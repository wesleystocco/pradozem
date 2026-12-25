/** Aviso por e-mail (Resend) ou webhook para o setor que vai atender. Sem canal configurado, o pedido fica só no painel. */
import { ASSUNTOS, type Lead } from '../shared/esquemas.ts'
import { SERVICOS } from '../shared/unidades.ts'

export function textoAviso(l: Lead) {
  const p = l.cotacao?.contato ?? l.mensagem!,
    o = l.cotacao?.operacao
  return [
    `Protocolo ${l.protocolo}`,
    l.cotacao ? `Cotação: ${SERVICOS[l.cotacao.servico]}` : `Mensagem: ${ASSUNTOS[l.mensagem!.assunto]}`,
    '',
    `Nome: ${p.nome}`,
    `Telefone: ${p.telefone}`,
    `E-mail: ${p.email}`,
    ...(o ? Object.entries({ Grão: o.grao, Produto: o.produto, Volume: o.volume && `${o.volume.toLocaleString('pt-BR')} ${o.medida}`, Unidade: o.unidade, Origem: o.origem, Destino: o.destino, Previsão: o.previsao, Observações: o.info }) : [['Mensagem', l.mensagem!.texto]]).flatMap(([k, v]) => (v ? [`${k}: ${v}`] : [])),
  ].join('\n')
}
export function criarAviso(e: NodeJS.ProcessEnv) {
  return async (l: Lead) => {
    const enviar = async (url: string, corpo: object, h: Record<string, string> = {}) => {
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(8000) })
      if (!r.ok) throw new Error(`${new URL(url).host} respondeu ${r.status}`)
    }
    if (e.RESEND_API_KEY && e.AVISO_DE) {
      const p = l.cotacao?.contato ?? l.mensagem!
      await enviar('https://api.resend.com/emails', { from: e.AVISO_DE, to: [l.destino], reply_to: p.email, subject: `${l.protocolo}: ${l.cotacao ? 'pedido de cotação' : 'mensagem'} pelo site`, text: textoAviso(l) }, { Authorization: `Bearer ${e.RESEND_API_KEY}` })
      return true
    }
    if (e.AVISO_WEBHOOK) {
      await enviar(e.AVISO_WEBHOOK, { texto: textoAviso(l), destino: l.destino, setor: l.setor, protocolo: l.protocolo })
      return true
    }
    return false
  }
}
