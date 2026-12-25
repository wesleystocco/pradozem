/** Monta o que o painel recebe, seja qual for a origem dos dados: resumo da rede, alertas e a unidade aberta. */
import { type Alerta, eGrao, type Evento, type Operacao, PRODUTOS, type Produto, type Resumo, type Viagem } from '../../shared/operacao.ts'
import { UNIDADES } from '../../shared/unidades.ts'
import { GRAOS } from '../../web/src/dados/graos.ts'
import { abrirSilo, ler, type UnidadeOperada } from './unidade.ts'

export const num = (n: number, casas = 0) => n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })
/** Toneladas: casa decimal só quando existe. */
export const ton = (n: number) => num(n, Math.abs(n - Math.round(n)) < 0.05 ? 0 : 1)
const DIAS_SEM_LEITURA = 3
export interface Rede {
  /** Hora dos dados, em horas desde 1970. */
  h: number
  simulado: boolean
  unidades: UnidadeOperada[]
  frota: Viagem[]
  eventos: Evento[]
  /** Toneladas do dia, nos dados reais. */
  hoje?: (slug: string) => { entrou: number; saiu: number }
}

function alertasDe(r: Rede): Alerta[] {
  const l: Alerta[] = []
  for (const u of r.unidades) {
    const sem: string[] = []
    for (const s of u.silos) {
      const x = ler(s),
        id = `${u.slug}:${s.id}`
      if (x.estado === 'quente') l.push({ id: `q:${id}`, nivel: s.aeracao ? 'atencao' : 'grave', titulo: `Ponto quente no silo ${s.id}`, texto: `${num(x.max, 1)} °C no cabo ${x.cabo + 1}, nível ${x.nivel + 1}. A média é ${num(x.media, 1)} °C.${s.aeracao ? ' Aeração ligada.' : ''}`, unidade: u.slug, silo: s.id, ...(!s.aeracao && { acao: 'aerar' as const }) })
      else if (x.estado === 'atencao' && !s.aeracao) l.push({ id: `a:${id}`, nivel: 'atencao', titulo: `Silo ${s.id} esquentando`, texto: `Cabo ${x.cabo + 1} está ${num(x.max - x.media, 1)} °C acima da média.`, unidade: u.slug, silo: s.id, acao: 'aerar' })
      if (eGrao(s.produto) && s.umidade > GRAOS[s.produto].seco + 1.2) l.push({ id: `u:${id}`, nivel: 'atencao', titulo: `Grão úmido no silo ${s.id}`, texto: `${num(s.umidade, 1)}% de umidade. O limite para guardar ${GRAOS[s.produto].nome.toLowerCase()} é ${GRAOS[s.produto].seco}%.`, unidade: u.slug, silo: s.id, ...(!s.aeracao && { acao: 'aerar' as const }) })
    }
    if (u.fila.length >= 8) l.push({ id: `f:${u.slug}`, nivel: 'aviso', titulo: `Fila de ${u.fila.length} caminhões`, texto: `O primeiro espera há ${Math.max(1, Math.round((r.h - u.fila[0].chegou) * 60))} min.`, unidade: u.slug })
    if (!r.simulado)
      for (const s of u.silos)
        if (eGrao(s.produto) && s.t > 0 && (s.medido === null || r.h - s.medido > DIAS_SEM_LEITURA * 24)) sem.push(s.id)
    if (sem.length) l.push({ id: `m:${u.slug}`, nivel: 'aviso', titulo: 'Temperatura sem leitura', texto: `${sem.length === 1 ? 'Silo' : 'Silos'} ${sem.slice(0, 6).join(', ')}${sem.length > 6 ? ` e mais ${sem.length - 6}` : ''} sem leitura nos últimos ${DIAS_SEM_LEITURA} dias.`, unidade: u.slug, silo: sem[0] })
    for (const b of u.baterias) if (b.pausada) l.push({ id: `p:${u.slug}:${b.id}`, nivel: 'aviso', titulo: `Linha parada: ${b.nome}`, texto: 'Recepção e expedição pausadas por comando.', unidade: u.slug })
  }
  for (const c of r.frota) if (c.estado === 'parado') l.push({ id: `c:${c.id}`, nivel: 'atencao', titulo: `${c.nome} parada na estrada`, texto: `${c.t} t de ${PRODUTOS[c.produto].nome.toLowerCase()}, a ${num((1 - c.p) * c.km)} km do destino, pela ${c.vias[0]}.`, unidade: c.para, frota: c.id })
  const peso = { grave: 0, atencao: 1, aviso: 2 }
  return l.sort((a, b) => peso[a.nivel] - peso[b.nivel])
}

/** `so` limita a visão a uma unidade, para quem opera só o próprio pátio. */
export function montarVista(r: Rede, slug: string, bateria: string, silo: string, so: string | null): Operacao {
  const alvo = r.unidades.find(u => u.slug === (so ?? slug)) ?? r.unidades[0],
    b = alvo.bateria(bateria) ?? alvo.baterias[0],
    vale = (s: string) => !so || s === so,
    alertas = alertasDe(r).filter(a => vale(a.unidade)),
    unidades = r.unidades
      .filter(u => vale(u.slug))
      .map((u): Resumo => {
        const f = UNIDADES.find(x => x.slug === u.slug)!,
          somas = new Map<Produto, number>(),
          meus = alertas.filter(a => a.unidade === u.slug)
        for (const s of u.silos) if (s.produto) somas.set(s.produto, (somas.get(s.produto) ?? 0) + s.t)
        return {
          slug: u.slug,
          nome: f.nome,
          matriz: f.matriz,
          cap: u.silos.reduce((s, x) => s + x.cap, 0),
          t: Math.round(u.silos.reduce((s, x) => s + x.t, 0)),
          silos: u.silos.length,
          fila: u.fila.length,
          entrada: r.hoje ? r.hoje(u.slug).entrou : u.baterias.reduce((s, b) => s + (!b.pausada && b.entrada ? b.entrada.vazao : 0), 0),
          saida: r.hoje ? r.hoje(u.slug).saiu : u.baterias.reduce((s, b) => s + (!b.pausada && b.saida ? b.saida.vazao : 0), 0),
          alertas: meus.length,
          graves: meus.filter(a => a.nivel === 'grave').length,
          produtos: [...somas].map(([produto, t]) => ({ produto, t: Math.round(t) })).sort((a, b) => b.t - a.t),
        }
      })
  return {
    agora: Math.round(r.h * 3_600_000),
    simulado: r.simulado,
    unidades,
    alertas,
    frota: r.frota.filter(c => !so || c.de === so || c.para === so),
    eventos: r.eventos.filter(e => vale(e.unidade)),
    unidade: alvo.ver(),
    // Sem silo escolhido, a tela abre o primeiro da bateria: o histórico vai com ele.
    abertos: b.silos.map((s, i) => abrirSilo(s, b.silos.some(x => x.id === silo) ? s.id === silo : !i)),
  }
}
