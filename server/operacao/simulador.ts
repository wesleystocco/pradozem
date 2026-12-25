/** Dados de exemplo: uma rede inteira funcionando sozinha, na memória do servidor. */
import { type Carga, type Comando, eGrao, type Evento, type Modal, NOME_MODAL, type Operacao, type Planta, PRODUTOS, type Produto, type Viagem } from '../../shared/operacao.ts'
import { GRAOS, type Grao } from '../../web/src/dados/graos.ts'
import { acharRota } from '../../web/src/mapa/geo.ts'
import { ler, PASSO, type PlanoBateria, UnidadeOperada } from './unidade.ts'
import { montarVista, num } from './vista.ts'

/** Minutos de operação para cada segundo de relógio. */
const RITMO = 1 / 60
const KMH = 55

/** Sorteio repetível, para a demonstração começar sempre igual. */
function sorteio(semente: number) {
  let a = semente
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Divisão das capacidades publicadas em silos. O número de células fora da matriz é ilustrativo. */
function montar(h: number, aoMudar: (slug: string, t: string) => void) {
  const r = sorteio(1960)
  const plano = (id: string, nome: string, construcao: PlanoBateria['construcao'], cap: number, produtos: (Produto | null)[], cheio = 0.72): PlanoBateria => ({
    id,
    nome,
    construcao,
    cap,
    silos: produtos.map(p => [p, p ? Math.min(0.98, cheio + (r() - 0.5) * 0.5) : 0, p && eGrao(p) ? 12 + r() * 1.2 : 0, 17 + r() * 4]),
  })
  const rep = <X>(x: X, n: number) => Array.from({ length: n }, () => x)
  const defs: [string, Modal[], PlanoBateria[], [string, number, number, number][]][] = [
    [
      'passo-fundo',
      ['caminhao', 'trem'],
      [
        plano('A', 'Bateria A', 'metalico', 7000, ['soja', 'soja', 'soja', 'soja', 'soja', 'soja', null, null]),
        plano('B', 'Bateria B', 'metalico', 7000, ['milho', 'milho', 'milho', 'milho', 'milho', null, 'trigo', 'trigo']),
        plano('C', 'Bateria C', 'metalico', 7000, rep('soja', 8), 0.8),
        plano('D', 'Bateria D', 'metalico', 7000, ['trigo', 'trigo', 'trigo', 'trigo', 'trigo', 'cevada', 'cevada', null], 0.65),
        plano('E', 'Bateria E', 'metalico', 7000, ['soja', 'soja', 'soja', 'milho', 'milho', 'milho', null, null], 0.6),
        plano('F', 'Bateria F', 'metalico', 7000, ['cevada', 'cevada', 'trigo', 'trigo', 'soja', 'soja', 'soja', 'soja'], 0.62),
        plano('G', 'Graneleiro', 'armazem', 14000, ['soja'], 0.75),
      ],
      [
        ['B3', 4.2, 4, 13.5],
        ['C6', 2, 3, 4.2],
      ],
    ],
    ['rio-grande', ['caminhao', 'trem'], [plano('R', 'Cereais', 'armazem', 25000, ['soja', 'soja', 'trigo', 'soja'], 0.6), plano('N', 'Fertilizantes', 'armazem', 24000, ['ureia', 'map', 'kcl', 'npk', 'npk'], 0.55)], []],
    ['cachoeira-do-sul', ['caminhao', 'barcaca'], [plano('A', 'Torre A', 'concreto', 4250, ['arroz', 'arroz', 'arroz', 'arroz', 'soja', 'soja', 'soja', null]), plano('B', 'Torre B', 'concreto', 4250, ['soja', 'soja', 'milho', 'milho', 'trigo', 'arroz', 'arroz', null])], [['A2', 3, 4, 8.6]]],
    ['bage', ['caminhao', 'trem'], [plano('A', 'Torre A', 'concreto', 2750, ['cevada', 'cevada', 'cevada', 'cevada', 'cevada', 'soja', 'soja', null], 0.66)], []],
    ['cruz-alta', ['caminhao', 'trem'], [plano('A', 'Torre A', 'concreto', 2750, ['soja', 'soja', 'soja', 'soja', 'milho', 'milho', 'trigo', null], 0.7)], []],
    ['lagoa-vermelha', ['caminhao'], [plano('A', 'Silos', 'metalico', 3000, ['soja', 'milho'], 0.62)], []],
  ]
  return defs.map(([slug, modais, planos, focos]) => new UnidadeOperada(slug, modais, planos, h, focos, t => aoMudar(slug, t)))
}

/** Ponto de partida dos dados reais: a mesma divisão de silos, vazia. A empresa ajusta em Dados. */
export const redePublicada = (): { slug: string; modais: Modal[]; planta: Planta }[] =>
  montar(0, () => {}).map(u => ({ slug: u.slug, modais: u.modais, planta: u.baterias.map(b => ({ id: b.id, nome: b.nome, construcao: b.construcao, n: b.silos.length, cap: b.silos[0].cap })) }))

type Caminhao = Viagem & { volta: number }

export class Simulador {
  readonly unidades: UnidadeOperada[]
  private frota: Caminhao[] = []
  private eventos: Evento[] = []
  /** Relógio da operação em horas desde 1970. */
  h: number
  private antes: number
  private resto = 0
  private r = sorteio(2026)
  private n = 100
  private quentes = new Map<string, number>()

  constructor(private relogio: () => number = Date.now) {
    this.antes = relogio()
    this.h = this.antes / 3_600_000
    this.unidades = montar(this.h, (slug, texto) => this.anotar(slug, texto, ''))
    const pf = this.un('passo-fundo'),
      ca = this.un('cruz-alta')
    pf.expedir('C2', 'trem', 2400)
    pf.silo('A4')!.aeracao = true
    ca.silo('A5')!.umidade = 14.9
    this.un('cachoeira-do-sul').expedir('A5', 'barcaca', 2500)
    this.un('bage').expedir('A2', 'caminhao', 210)
    const filas: [string, Produto, number][] = [
      ['passo-fundo', 'soja', 5],
      ['passo-fundo', 'milho', 3],
      ['passo-fundo', 'trigo', 1],
      ['cruz-alta', 'soja', 2],
      ['cachoeira-do-sul', 'arroz', 3],
      ['bage', 'cevada', 1],
      ['lagoa-vermelha', 'milho', 1],
      ['rio-grande', 'soja', 2],
    ]
    for (const [slug, p, q] of filas) for (let i = 0; i < q; i++) this.chegar(slug, p)
    const viagens: [string, string, Produto, number][] = [
      ['passo-fundo', 'rio-grande', 'soja', 0.18],
      ['passo-fundo', 'rio-grande', 'trigo', 0.63],
      ['passo-fundo', 'rio-grande', 'soja', 0.81],
      ['cruz-alta', 'rio-grande', 'soja', 0.34],
      ['cruz-alta', 'passo-fundo', 'milho', 0.55],
      ['lagoa-vermelha', 'passo-fundo', 'milho', 0.7],
      ['lagoa-vermelha', 'passo-fundo', 'soja', 0.25],
      ['bage', 'rio-grande', 'soja', 0.4],
      ['cachoeira-do-sul', 'rio-grande', 'arroz', 0.5],
      ['rio-grande', 'passo-fundo', 'npk', 0.3],
      ['rio-grande', 'cruz-alta', 'npk', 0.72],
      ['rio-grande', 'cachoeira-do-sul', 'ureia', 0.46],
      ['rio-grande', 'bage', 'kcl', 0.2],
      ['passo-fundo', 'cachoeira-do-sul', 'milho', 0.6],
    ]
    viagens.forEach(([de, para, produto, p], i) => this.frota.push(this.viagem(`Frota ${String(i + 1).padStart(2, '0')}`, de, para, produto, p)))
    // Um caminhão parado na estrada, para o alerta ter o que mostrar.
    Object.assign(this.frota[3], { estado: 'parado', volta: this.h + 5 })
    for (let i = 0; i < 4; i++) this.passo(this.h)
    this.eventos = []
    this.anotar('passo-fundo', 'Aeração ligada no silo A4.', 'Turno da noite', 7.2)
    this.anotar('passo-fundo', 'Trem encostou para carregar 2.400 t do silo C2.', '', 1.1)
    this.anotar('passo-fundo', 'Cabo 5 do silo B3 passou do limite.', '', 0.6)
  }

  private un(slug: string) {
    const u = this.unidades.find(u => u.slug === slug)
    if (!u) throw new Error(`Unidade desconhecida: ${slug}`)
    return u
  }
  private anotar(unidade: string, texto: string, quem: string, ha = 0) {
    this.eventos.unshift({ h: this.h - ha, unidade, texto, quem })
    this.eventos.sort((a, b) => b.h - a.h)
    this.eventos.length = Math.min(this.eventos.length, 40)
  }
  private carga(produto: Produto, frota = ''): Carga {
    const seco = eGrao(produto) ? GRAOS[produto].seco : 0,
      umido = this.r() < 0.35
    return { id: `T${this.n++}`, frota, produto, t: Math.round(31 + this.r() * 7), umidade: seco ? Math.round((umido ? seco + 1.5 + this.r() * 4 : seco - this.r() * 0.9) * 10) / 10 : 0, chegou: this.h }
  }
  private chegar(slug: string, produto: Produto, frota = '') {
    this.un(slug).fila.push(this.carga(produto, frota))
  }
  private viagem(id: string, de: string, para: string, produto: Produto, p = 0): Caminhao {
    const rota = acharRota(de, para, 'rodovia')
    if (!rota) throw new Error(`Sem rota de ${de} para ${para}`)
    return { id, nome: id, gps: false, de, para, produto, t: Math.round(31 + this.r() * 7), km: rota.km, vias: rota.vias, p, estado: 'estrada', falta: ((1 - p) * rota.km) / KMH, volta: 0 }
  }

  /** Põe a operação em dia com o relógio. Depois de muito tempo sem ninguém olhando, avança no máximo um dia. */
  atualizar() {
    const agora = this.relogio(),
      dh = Math.min(24, (Math.max(0, agora - this.antes) / 1000) * RITMO)
    this.antes = agora
    this.avancar(dh)
  }
  avancar(horas: number) {
    this.resto += horas
    while (this.resto >= PASSO) {
      this.resto -= PASSO
      this.h += PASSO
      this.passo(this.h)
    }
  }
  private passo(h: number) {
    const hora = (((h - 3) % 24) + 24) % 24,
      dia = hora > 6 && hora < 21 ? 1 : 0.8
    for (const u of this.unidades) {
      // Produtores chegam no ritmo do tamanho da unidade, mais de dia do que de noite.
      const porHora = { 'passo-fundo': 14, 'rio-grande': 0, 'cachoeira-do-sul': 3, bage: 1, 'cruz-alta': 1.2, 'lagoa-vermelha': 0.5 }[u.slug] ?? 0
      if (this.r() < porHora * PASSO * dia && u.fila.length < 14) {
        const g = [...new Set(u.silos.map(s => s.produto).filter(eGrao))]
        if (g.length) this.chegar(u.slug, g[Math.floor(this.r() * g.length)])
      }
      u.passo(h)
      // Quem esperou meio dia sem silo livre vai embora.
      while (u.fila.length && h - u.fila[0].chegou > 12) u.fila.shift()
      // Contratos de saída: mais prováveis quanto mais cheia a unidade.
      if (!u.baterias.some(b => b.saida)) {
        const cheia = u.silos.reduce((s, x) => s + x.t, 0) / u.silos.reduce((s, x) => s + x.cap, 0)
        if (this.r() < Math.max(0, cheia - 0.45) * 1.5 * PASSO) {
          const s = u.silos.filter(s => eGrao(s.produto) && !Object.values(u.destinos).includes(s.id)).sort((a, b) => b.t / b.cap - a.t / a.cap)[0]
          if (s) u.expedir(s.id, u.modais.at(-1)!, Math.min(2000, Math.round(s.cap * 0.4)))
        }
      }
      this.cuidar(u, h)
    }
    // De vez em quando um foco novo se forma em algum silo da rede.
    if (this.r() < 0.012 * PASSO) {
      const l = this.unidades.flatMap(u => u.silos.filter(s => eGrao(s.produto) && s.t > s.cap * 0.5 && !s.foco && !s.aeracao).map(s => [u, s] as const)),
        x = l[Math.floor(this.r() * l.length)]
      if (x) x[0].aquecer(x[1].id, 1 + this.r() * 4, 2 + this.r() * 2, 6)
    }
    for (const c of this.frota) {
      if (c.estado === 'parado' && h >= c.volta) c.estado = 'estrada'
      if (c.estado === 'estrada') {
        c.p = Math.min(1, c.p + (KMH * PASSO) / c.km)
        c.falta = ((1 - c.p) * c.km) / KMH
        if (c.p >= 1) {
          c.estado = 'patio'
          c.volta = h + 1.2
          // Fertilizante no interior sai direto do pátio, e o grão sem silo na unidade segue sem armazenar.
          const g = c.produto
          if (eGrao(g) && this.un(c.para).silos.some(s => this.un(c.para).aceita(s, g))) this.chegar(c.para, g, c.id)
          this.anotar(c.para, `${c.id} chegou com ${c.t} t de ${PRODUTOS[c.produto].nome.toLowerCase()}.`, '')
        }
      } else if (c.estado === 'patio' && h >= c.volta) {
        const de = c.para,
          para = de === 'rio-grande' ? ['passo-fundo', 'cruz-alta', 'cachoeira-do-sul', 'bage'][Math.floor(this.r() * 4)] : 'rio-grande',
          produto: Produto = de === 'rio-grande' ? 'npk' : this.un(de).silos.map(s => s.produto).find(eGrao) ?? 'soja'
        Object.assign(c, this.viagem(c.id, de, para, produto))
      }
    }
  }
  /** Rotina do turno: desliga a aeração de silo já frio e liga a de foco que ninguém atendeu em dois dias. */
  private cuidar(u: UnidadeOperada, h: number) {
    for (const s of u.silos) {
      if (!eGrao(s.produto)) continue
      const x = ler(s),
        k = `${u.slug}:${s.id}`
      if (x.estado !== 'quente') this.quentes.delete(k)
      else if (!this.quentes.has(k)) this.quentes.set(k, h)
      if (s.aeracao && x.max < 18.5) {
        s.aeracao = false
        this.anotar(u.slug, `Silo ${s.id} chegou a ${num(x.media, 1)} °C. Aeração desligada.`, 'Automático')
      } else if (!s.aeracao && h - (this.quentes.get(k) ?? h) > 48) {
        s.aeracao = true
        this.anotar(u.slug, `Silo ${s.id} quente há dois dias. Aeração ligada.`, 'Automático')
      }
    }
  }

  ver(slug: string, bateria: string, silo: string, so: string | null): Operacao {
    return montarVista({ h: this.h, simulado: true, unidades: this.unidades, frota: this.frota.map(({ volta: _, ...c }) => c), eventos: this.eventos }, slug, bateria, silo, so)
  }

  /** Executa um comando. Devolve o texto do que foi feito ou o motivo da recusa. */
  comandar(c: Comando, quem: string): { feito: string } | { erro: string } {
    const u = this.unidades.find(u => u.slug === c.unidade)
    if (!u) return { erro: 'Unidade não encontrada.' }
    let erro: string | null = null,
      feito = ''
    switch (c.tipo) {
      case 'aerar':
        erro = u.aerar(c.silo, c.liga)
        feito = `Aeração ${c.liga ? 'ligada' : 'desligada'} no silo ${c.silo}.`
        break
      case 'destino':
        erro = u.dirigir(c.grao as Grao, c.silo)
        feito = `${GRAOS[c.grao as Grao].nome} agora vai para o silo ${c.silo}.`
        break
      case 'expedir':
        erro = u.expedir(c.silo, c.modal, c.t)
        feito = `${NOME_MODAL[c.modal]} carregando ${num(c.t)} t do silo ${c.silo}.`
        break
      case 'encerrar':
        erro = u.encerrar(c.bateria)
        feito = `Carregamento encerrado: ${u.bateria(c.bateria)?.nome}.`
        break
      case 'pausar':
        erro = u.pausar(c.bateria, c.pausa)
        feito = `${u.bateria(c.bateria)?.nome}: linha ${c.pausa ? 'parada' : 'religada'}.`
        break
      case 'adiantar':
        this.avancar(6)
        feito = 'Simulação adiantada em 6 horas.'
        break
      default:
        return { erro: 'Os lançamentos funcionam com os dados da empresa. Aqui os dados são de exemplo.' }
    }
    if (erro) return { erro }
    this.anotar(c.unidade, feito, quem)
    return { feito }
  }
}
