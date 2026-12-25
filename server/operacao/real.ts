/**
 * A operação com os dados da empresa: o que a equipe lança no painel e o que os equipamentos mandam.
 * Tudo fica no banco. Cada mudança grava a unidade, o movimento e o diário juntos, ou não grava nada.
 */
import { CABOS, type Carga, type Comando, eGrao, type Evento, type Linha, type Modal, NIVEIS, NOME_MODAL, type Operacao, type Planta, PRODUTOS, type Produto, type Viagem } from '../../shared/operacao.ts'
import { UNIDADES } from '../../shared/unidades.ts'
import { GRAOS, type Grao } from '../../web/src/dados/graos.ts'
import { acharRota, maisPerto } from '../../web/src/mapa/geo.ts'
import type { Banco, Colecao } from '../banco.ts'
import { redePublicada } from './simulador.ts'
import { ler, type Silo, UnidadeOperada } from './unidade.ts'
import { montarVista, num, ton } from './vista.ts'

const KMH = 55
/** Um caminhão que chegou continua na lista por meio dia. */
const HORAS_NO_PATIO = 12
type SiloGravado = Pick<Silo, 'produto' | 't' | 'umidade' | 'aeracao' | 'lidos' | 'medido' | 'historico'> & { temp: number[] }
interface Gravada {
  planta: Planta
  silos: Record<string, SiloGravado>
  linhas: Record<string, Pick<Linha, 'entrada' | 'saida' | 'pausada'>>
  fila: Carga[]
  destinos: Partial<Record<Grao, string>>
  hoje: { dia: string; entrou: number; saiu: number }
}
interface ViagemGravada {
  placa: string
  de: string
  para: string
  produto: Produto
  t: number
  umidade: number
  estado: 'estrada' | 'parado' | 'patio' | 'cancelada'
  /** Trecho percorrido até `desde`; daí em diante, a posição é estimada. */
  p: number
  desde: number
  gps: boolean
}
export interface Movimento {
  quando: string
  unidade: string
  silo: string
  tipo: 'entrada' | 'saida' | 'ajuste'
  produto: Produto | ''
  t: number
  umidade: number
  veiculo: string
  quem: string
}
interface Aberta {
  u: UnidadeOperada
  planta: Planta
  hoje: Gravada['hoje']
}
type Resposta = { feito: string } | { erro: string }
type Lote = { c: Colecao; id: string; dados: object }[]

const dia = (ms: number) => new Date(ms).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' })
const nome = (p: Produto) => PRODUTOS[p].nome.toLowerCase()
const cidade = (s: string) => UNIDADES.find(u => u.slug === s)?.nome ?? s

export class OperacaoReal {
  private abertas = new Map<string, Aberta>()
  private viagens: (ViagemGravada & { id: string })[] = []
  private eventos: Evento[] = []
  private lidaEm = 0
  /** Um comando de cada vez: dois lançamentos juntos não podem partir do mesmo saldo. */
  private fila: Promise<unknown> = Promise.resolve()

  constructor(
    private b: Banco,
    private relogio: () => number = Date.now,
  ) {}
  private get h() {
    return this.relogio() / 3_600_000
  }

  private async carregar() {
    const [un, vi, ev] = await Promise.all([this.b.todos<Gravada>('operacao', 50), this.b.todos<ViagemGravada>('viagens', 300), this.b.todos<Evento>('diario', 200)])
    this.abertas = new Map(
      redePublicada().map(r => {
        const g = un.find(x => x.id === r.slug)
        return [r.slug, this.abrir(r.slug, r.modais, g?.planta ?? r.planta, g)]
      }),
    )
    this.viagens = vi
    this.eventos = ev.map(({ h, unidade, texto, quem }) => ({ h, unidade, texto, quem }))
    this.lidaEm = this.relogio()
  }
  private abrir(slug: string, modais: Modal[], planta: Planta, g?: Gravada): Aberta {
    const u = new UnidadeOperada(slug, modais, planta.map(p => ({ ...p, silos: Array.from({ length: p.n }, () => [null, 0, 0, 0] as [null, number, number, number]) })), this.h)
    for (const s of u.silos) {
      const x = g?.silos[s.id]
      Object.assign(s, { lidos: 0, medido: null }, x, { temp: new Float32Array(CABOS * NIVEIS) })
      if (x) s.temp.set(x.temp)
    }
    for (const b of u.baterias) Object.assign(b, g?.linhas[b.id])
    u.fila.push(...(g?.fila ?? []))
    u.destinos = { ...g?.destinos }
    const hoje = dia(this.relogio())
    return { u, planta, hoje: g?.hoje.dia === hoje ? g.hoje : { dia: hoje, entrou: 0, saiu: 0 } }
  }
  private gravada({ u, planta, hoje }: Aberta): Gravada {
    return {
      planta,
      silos: Object.fromEntries(u.silos.filter(s => s.t > 0 || s.historico.length).map(({ id, produto, t, umidade, aeracao, lidos, medido, historico, temp }) => [id, { produto, t, umidade, aeracao, lidos, medido, historico, temp: [...temp.slice(0, lidos * CABOS)].map(v => Math.round(v * 10) / 10) }])),
      linhas: Object.fromEntries(u.baterias.map(({ id, entrada, saida, pausada }) => [id, { entrada, saida, pausada }])),
      fila: u.fila,
      destinos: u.destinos,
      hoje,
    }
  }

  private viva(v: ViagemGravada & { id: string }): Viagem {
    const r = acharRota(v.de, v.para, 'rodovia')!,
      p = v.estado === 'patio' ? 1 : v.estado === 'estrada' ? Math.min(0.985, v.p + ((this.h - v.desde) * KMH) / r.km) : v.p
    return { id: v.id, nome: v.placa, de: v.de, para: v.para, produto: v.produto, t: v.t, km: r.km, vias: r.vias, p, estado: v.estado === 'cancelada' ? 'patio' : v.estado, falta: ((1 - p) * r.km) / KMH, gps: v.gps }
  }

  async ver(slug: string, bateria: string, silo: string, so: string | null): Promise<Operacao> {
    if (this.relogio() - this.lidaEm > 30_000) await this.emOrdem(() => this.carregar())
    const h = this.h,
      hoje = dia(this.relogio())
    return montarVista(
      {
        h,
        simulado: false,
        unidades: [...this.abertas.values()].map(a => a.u),
        frota: this.viagens.filter(v => v.estado !== 'cancelada' && (v.estado !== 'patio' || h - v.desde < HORAS_NO_PATIO)).map(v => this.viva(v)),
        eventos: this.eventos,
        hoje: s => {
          const x = this.abertas.get(s)!.hoje
          return x.dia === hoje ? x : { entrou: 0, saiu: 0 }
        },
      },
      slug,
      bateria,
      silo,
      so,
    )
  }

  private emOrdem<X>(f: () => Promise<X>): Promise<X> {
    const r = this.fila.then(f, f)
    this.fila = r.catch(() => {})
    return r
  }
  /** Lê o banco, aplica a mudança e grava. Se algo falhar, a memória volta ao que está gravado. */
  private mudar(slug: string, quem: string, f: (a: Aberta, l: Lote) => Resposta): Promise<Resposta> {
    return this.emOrdem(async () => {
      await this.carregar()
      const a = this.abertas.get(slug)
      if (!a) return { erro: 'Unidade não encontrada.' }
      const l: Lote = [],
        r = f(a, l)
      try {
        if ('feito' in r) {
          const e: Evento = { h: this.h, unidade: slug, texto: r.feito, quem }
          await this.b.lote([{ c: 'operacao', id: slug, dados: this.gravada(a) }, { c: 'diario', id: crypto.randomUUID(), dados: e }, ...l])
        }
      } finally {
        await this.carregar()
      }
      return r
    })
  }

  private cabe(u: UnidadeOperada, s: Silo, p: Produto, t: number): string | null {
    const b = u.bateria(s.bateria)!
    if (s.produto && s.produto !== p) return `O silo ${s.id} guarda ${nome(s.produto)}. Produtos diferentes não se misturam.`
    if (b.silos.some(x => x.produto && eGrao(x.produto) !== eGrao(p))) return `A ${b.nome} guarda ${eGrao(p) ? 'fertilizante' : 'grão'}. Use outra linha.`
    if (s.t + t > s.cap + 0.001) return `Não cabe: o silo ${s.id} tem espaço para ${num(Math.max(0, s.cap - s.t))} t.`
    return null
  }
  private somar(a: Aberta, l: Lote, m: Omit<Movimento, 'quando' | 'unidade'>) {
    l.push({ c: 'movimentos', id: crypto.randomUUID(), dados: { quando: new Date(this.relogio()).toISOString(), unidade: a.u.slug, ...m } })
    if (m.tipo === 'entrada') a.hoje.entrou += m.t
    if (m.tipo === 'saida') a.hoje.saiu += m.t
  }
  private esvaziar(s: Silo) {
    Object.assign(s, { t: 0, produto: null, umidade: 0, aeracao: false, lidos: 0, medido: null, historico: [] })
    s.temp.fill(0)
  }
  private medir(s: Silo, temp: number[]): string | null {
    const cheios = Math.max(1, Math.ceil((s.t / s.cap) * NIVEIS)),
      lidos = temp.length / CABOS
    if (!eGrao(s.produto) || s.t <= 0) return `O silo ${s.id} está sem grão. Lance o estoque antes da leitura.`
    s.temp.fill(0)
    s.temp.set(temp)
    Object.assign(s, { lidos: Math.min(lidos, cheios), medido: this.h })
    const x = ler(s),
      u = s.historico.at(-1),
      novo = { h: this.h, max: x.max, media: x.media, ar: 0 }
    // Sensor que manda a cada minuto não precisa de um ponto por minuto no gráfico.
    if (u && this.h - u.h < 1 && s.historico.length > 1) s.historico[s.historico.length - 1] = { ...novo, h: u.h, max: Math.max(u.max, x.max) }
    else s.historico.push(novo)
    s.historico = s.historico.filter(p => this.h - p.h < 15 * 24).slice(-360)
    return null
  }

  comandar(c: Comando, quem: string): Promise<Resposta> {
    return this.mudar(c.unidade, quem, (a, l) => this.fazer(a, l, c, quem))
  }
  private fazer(a: Aberta, l: Lote, c: Comando, quem: string): Resposta {
    const u = a.u,
      falhou = (erro: string | null, feito: string): Resposta => (erro ? { erro } : { feito }),
      silo = (id: string) => u.silo(id)
    switch (c.tipo) {
      case 'aerar':
        return falhou(u.aerar(c.silo, c.liga), `Aeração ${c.liga ? 'ligada' : 'desligada'} no silo ${c.silo}.`)
      case 'destino':
        return falhou(u.dirigir(c.grao, c.silo), `${GRAOS[c.grao].nome} agora vai para o silo ${c.silo}.`)
      case 'pausar':
        return falhou(u.pausar(c.bateria, c.pausa), `${u.bateria(c.bateria)?.nome}: linha ${c.pausa ? 'parada' : 'religada'}.`)
      case 'expedir': {
        const s = silo(c.silo),
          b = s && u.bateria(s.bateria)
        if (b?.pausada) return { erro: `A ${b.nome} está parada. Religue a linha antes.` }
        if (s && c.t > s.t) return { erro: `O silo ${s.id} tem ${num(s.t)} t.` }
        const erro = u.expedir(c.silo, c.modal, c.t)
        if (!erro) b!.saida!.vazao = 0
        return falhou(erro, `${NOME_MODAL[c.modal]} carregando ${num(c.t)} t do silo ${c.silo}.`)
      }
      case 'encerrar':
        return this.fazer(a, l, { tipo: 'desistir', unidade: c.unidade, bateria: c.bateria, lado: 'saida' }, quem)
      case 'desistir': {
        const b = u.bateria(c.bateria)
        if (!b?.[c.lado]) return { erro: 'Nada em andamento nessa linha.' }
        if (c.lado === 'saida') {
          const de = b.saida!.origem
          b.saida = null
          return { feito: `Carregamento do silo ${de} cancelado. O estoque não mudou.` }
        }
        u.fila.unshift(b.entrada!.carga)
        const placa = b.entrada!.carga.frota
        b.entrada = null
        return { feito: `Descarga de ${placa} cancelada. O caminhão voltou para a fila.` }
      }
      case 'chegar': {
        if (u.fila.some(x => x.frota === c.placa)) return { erro: `${c.placa} já está na fila.` }
        u.fila.push({ id: crypto.randomUUID(), frota: c.placa, produto: c.produto, t: c.t, umidade: eGrao(c.produto) ? c.umidade : 0, chegou: this.h })
        return { feito: `${c.placa} chegou com ${ton(c.t)} t de ${nome(c.produto)}.` }
      }
      case 'dispensar': {
        const i = u.fila.findIndex(x => x.id === c.carga)
        if (i < 0) return { erro: 'Este caminhão não está mais na fila.' }
        return { feito: `${u.fila.splice(i, 1)[0].frota} saiu da fila sem descarregar.` }
      }
      case 'descarregar': {
        const i = u.fila.findIndex(x => x.id === c.carga),
          s = silo(c.silo),
          b = s && u.bateria(s.bateria)
        if (i < 0) return { erro: 'Este caminhão não está mais na fila.' }
        if (!s || !b) return { erro: 'Silo não encontrado.' }
        const carga = u.fila[i],
          erro = b.pausada ? `A ${b.nome} está parada. Religue a linha antes.` : b.entrada ? `A ${b.nome} já está recebendo ${b.entrada.carga.frota}.` : b.saida?.origem === s.id ? `O silo ${s.id} está em expedição.` : this.cabe(u, s, carga.produto, carga.t)
        if (erro) return { erro }
        u.fila.splice(i, 1)
        b.entrada = { carga, destino: s.id, falta: carga.t, secando: eGrao(carga.produto) && carga.umidade > GRAOS[carga.produto].seco, vazao: 0 }
        if (eGrao(carga.produto)) u.destinos[carga.produto] = s.id
        return { feito: `${carga.frota} descarregando ${nome(carga.produto)} no silo ${s.id}.` }
      }
      case 'concluir': {
        const b = u.bateria(c.bateria)
        if (!b?.[c.lado]) return { erro: 'Nada em andamento nessa linha.' }
        if (c.lado === 'entrada') {
          const { carga, destino } = b.entrada!,
            s = silo(destino)!,
            erro = this.cabe(u, s, carga.produto, c.t),
            umidade = eGrao(carga.produto) ? (c.umidade ?? carga.umidade) : 0
          if (erro) return { erro }
          s.umidade = (s.umidade * s.t + umidade * c.t) / (s.t + c.t)
          s.produto = carga.produto
          s.t += c.t
          b.entrada = null
          this.somar(a, l, { silo: s.id, tipo: 'entrada', produto: carga.produto, t: c.t, umidade, veiculo: carga.frota, quem })
          return { feito: `${carga.frota}: ${ton(c.t)} t de ${nome(carga.produto)} no silo ${s.id}.` }
        }
        const { origem, modal } = b.saida!,
          s = silo(origem)!,
          produto = s.produto!
        if (c.t > s.t + 0.001) return { erro: `O silo ${s.id} tem ${ton(s.t)} t.` }
        this.somar(a, l, { silo: s.id, tipo: 'saida', produto, t: c.t, umidade: s.umidade, veiculo: NOME_MODAL[modal], quem })
        s.t -= c.t
        if (s.t < 0.05) this.esvaziar(s)
        // A leitura dos níveis que saíram não vale para o grão que vier depois.
        else s.lidos = Math.min(s.lidos, Math.ceil((s.t / s.cap) * NIVEIS))
        b.saida = null
        return { feito: `${NOME_MODAL[modal]} saiu com ${ton(c.t)} t de ${nome(produto)} do silo ${origem}.` }
      }
      case 'estoque': {
        for (const x of c.silos) {
          const s = silo(x.id)
          if (!s) return { erro: `Silo ${x.id} não encontrado.` }
          const b = u.bateria(s.bateria)!
          if (b.entrada?.destino === s.id || b.saida?.origem === s.id) return { erro: `O silo ${s.id} está em movimento. Conclua antes de ajustar.` }
          if (x.t > s.cap) return { erro: `O silo ${s.id} comporta ${num(s.cap)} t.` }
          if (x.t > 0 && !x.produto) return { erro: `Escolha o produto do silo ${s.id}.` }
          const antes = { p: s.produto, t: s.t }
          if (x.t <= 0) this.esvaziar(s)
          else {
            if (s.produto !== x.produto) this.esvaziar(s)
            Object.assign(s, { produto: x.produto, t: x.t, umidade: eGrao(x.produto) ? x.umidade : 0 })
          }
          if (antes.p !== s.produto || antes.t !== s.t) this.somar(a, l, { silo: s.id, tipo: 'ajuste', produto: s.produto ?? '', t: s.t, umidade: s.umidade, veiculo: '', quem })
        }
        for (const b of u.baterias) if (new Set(b.silos.filter(s => s.produto).map(s => eGrao(s.produto))).size > 1) return { erro: `A ${b.nome} não pode guardar grão e fertilizante ao mesmo tempo.` }
        return { feito: c.silos.length > 1 ? `Estoque lançado em ${c.silos.length} silos: ${c.silos.map(s => s.id).join(', ')}.` : `Silo ${c.silos[0].id} ajustado para ${ton(c.silos[0].t)} t.` }
      }
      case 'ler': {
        const s = silo(c.silo)
        if (!s) return { erro: 'Silo não encontrado.' }
        const erro = this.medir(s, c.temp)
        return falhou(erro, `Temperatura do silo ${s.id}: máxima de ${num(ler(s).max, 1)} °C.`)
      }
      case 'viajar': {
        if (!acharRota(c.unidade, c.para, 'rodovia')) return { erro: 'Escolha outra unidade como destino.' }
        if (this.viagens.some(v => v.placa === c.placa && (v.estado === 'estrada' || v.estado === 'parado'))) return { erro: `${c.placa} já está em viagem.` }
        const v: ViagemGravada = { placa: c.placa, de: c.unidade, para: c.para, produto: c.produto, t: c.t, umidade: eGrao(c.produto) ? c.umidade : 0, estado: 'estrada', p: 0, desde: this.h, gps: false }
        l.push({ c: 'viagens', id: crypto.randomUUID(), dados: v })
        return { feito: `${c.placa} saiu para ${cidade(c.para)} com ${ton(c.t)} t de ${nome(c.produto)}.` }
      }
      case 'viagem': {
        const v = this.viagens.find(v => v.id === c.id)
        if (!v || (v.de !== c.unidade && v.para !== c.unidade)) return { erro: 'Viagem não encontrada.' }
        if (v.estado === 'patio' || v.estado === 'cancelada') return { erro: 'Esta viagem já terminou.' }
        if (c.estado === 'patio' && v.para !== c.unidade) return { erro: `Quem confirma a chegada é ${cidade(v.para)}.` }
        const { id, ...resto } = v
        l.push({ c: 'viagens', id, dados: { ...resto, p: c.estado === 'patio' ? 1 : this.viva(v).p, desde: this.h, estado: c.estado } })
        if (c.estado === 'patio') u.fila.push({ id: crypto.randomUUID(), frota: v.placa, produto: v.produto, t: v.t, umidade: v.umidade, chegou: this.h })
        return { feito: `${v.placa} ${{ patio: `chegou de ${cidade(v.de)} e entrou na fila`, parado: 'parou na estrada', estrada: 'voltou a rodar', cancelada: 'teve a viagem cancelada' }[c.estado]}.` }
      }
      case 'adiantar':
        return { erro: 'O relógio dos dados reais não adianta.' }
    }
  }

  /** Muda a divisão dos silos. Silo com estoque não some nem encolhe abaixo do que guarda. */
  redesenhar(slug: string, planta: Planta, quem: string): Promise<Resposta> {
    return this.mudar(slug, quem, a => {
      const ids = new Map(planta.flatMap(p => Array.from({ length: p.n }, (_, i) => [p.n > 1 ? `${p.id}${i + 1}` : p.id, p.cap] as const)))
      for (const s of a.u.silos) {
        const cap = ids.get(s.id)
        if (s.t > 0 && cap === undefined) return { erro: `O silo ${s.id} tem estoque. Zere ou transfira antes de tirar.` }
        if (s.t > (cap ?? 0)) return { erro: `O silo ${s.id} guarda ${num(s.t)} t, mais do que a nova capacidade.` }
      }
      if (a.u.baterias.some(b => b.entrada || b.saida)) return { erro: 'Há carga em movimento. Conclua antes de mudar os silos.' }
      const nova = this.abrir(slug, a.u.modais, planta, { ...this.gravada(a), planta })
      for (const [g, s] of Object.entries(nova.u.destinos)) if (!nova.u.silo(s)) delete nova.u.destinos[g as Grao]
      Object.assign(a, nova)
      return { feito: `Divisão dos silos atualizada: ${ids.size} no total.` }
    })
  }
  async plantas() {
    await this.emOrdem(() => this.carregar())
    return Object.fromEntries([...this.abertas].map(([s, a]) => [s, a.planta]))
  }

  /** Leitura mandada pela termometria. Não enche o diário: só avisa quando um silo passa do limite. */
  receberLeitura(slug: string, id: string, temp: number[]): Promise<Resposta> {
    return this.emOrdem(async () => {
      await this.carregar()
      const a = this.abertas.get(slug),
        s = a?.u.silo(id)
      if (!a || !s) return { erro: 'Silo não encontrado.' }
      const antes = ler(s).estado,
        erro = this.medir(s, temp)
      if (erro) {
        await this.carregar()
        return { erro }
      }
      const x = ler(s),
        l: Lote = [{ c: 'operacao', id: slug, dados: this.gravada(a) }]
      if (x.estado === 'quente' && antes !== 'quente') l.push({ c: 'diario', id: crypto.randomUUID(), dados: { h: this.h, unidade: slug, texto: `Cabo ${x.cabo + 1} do silo ${id} passou do limite: ${num(x.max, 1)} °C.`, quem: 'Sensores' } })
      try {
        await this.b.lote(l)
      } finally {
        await this.carregar()
      }
      return { feito: `Leitura do silo ${id} gravada.` }
    })
  }
  /** Posição mandada pelo rastreador: encaixa no ponto mais próximo do trajeto. */
  receberPosicao(placa: string, lon: number, lat: number): Promise<Resposta> {
    return this.emOrdem(async () => {
      await this.carregar()
      const v = this.viagens.find(v => v.placa === placa && (v.estado === 'estrada' || v.estado === 'parado'))
      if (!v) return { erro: 'Este veículo não tem viagem aberta.' }
      const { id, ...resto } = v,
        r = acharRota(v.de, v.para, 'rodovia')!
      await this.b.lote([{ c: 'viagens', id, dados: { ...resto, p: Math.min(0.995, maisPerto(r.linha, [lon, lat])), desde: this.h, gps: true } }])
      await this.carregar()
      return { feito: 'Posição gravada.' }
    })
  }
}
