/**
 * Uma unidade em funcionamento: fila, moegas, secagem, esteiras, silos com termometria, aeração e expedição.
 * Módulo puro. Guarda o estado e as regras, que valem para os dados reais e para os de exemplo; só `passo` simula.
 */
import { CABOS, type Carga, type Construcao, type Estado, eGrao, type Linha, type Modal, NIVEIS, PONTO_QUENTE, type Produto, type SiloAberto, type SiloVisto, type Unidade as Vista } from '../../shared/operacao.ts'
import { GRAOS, type Grao } from '../../web/src/dados/graos.ts'

/** Passo da simulação, em horas. */
export const PASSO = 0.05
/** O calor muda devagar: basta uma conta a cada quarto de hora. */
const PASSO_CALOR = 0.25
/** Uma moega com tombador recebe perto de 330 t/h: 18 delas somam as 2.000 t/h publicadas da matriz, três por bateria. */
export const VAZAO_MOEGA = 330
export const VAZAO_SECADOR = 120
export const VAZAO_SAIDA: Record<Modal, number> = { trem: 500, caminhao: 330, barcaca: 500 }

export interface Silo {
  id: string
  bateria: string
  produto: Produto | null
  t: number
  cap: number
  umidade: number
  aeracao: boolean
  /** Foco de aquecimento em curso: só ele (ou grão úmido) gera calor próprio. */
  foco: boolean
  temp: Float32Array
  /** Níveis cobertos pela última leitura e a hora dela. */
  lidos: number
  medido: number | null
  historico: { h: number; max: number; media: number; ar: number }[]
}
export interface Bateria extends Linha {
  silos: Silo[]
}
export interface PlanoBateria {
  id: string
  nome: string
  construcao: Construcao
  cap: number
  /** Produto, ocupação (0 a 1), umidade e temperatura de base de cada silo. */
  silos: [Produto | null, number, number, number][]
}

const idx = (c: number, n: number) => n * CABOS + c
/** Ar de fora: ciclo do dia com noites frescas. `h` em horas desde 1970, no fuso de Brasília. */
export const arExterno = (h: number) => 21 + 6.5 * Math.sin((((h - 3) % 24) - 9) * (Math.PI / 12)) + 1.8 * Math.sin((h / 97) * 2 * Math.PI)
export const niveisCheios = (s: Pick<Silo, 't' | 'cap'>) => (s.t <= 0 ? 0 : Math.min(NIVEIS, Math.max(1, Math.ceil((s.t / s.cap) * NIVEIS))))
/** Níveis com grão que têm leitura. Carga nova por cima só aparece na leitura seguinte. */
const niveisLidos = (s: Silo) => (eGrao(s.produto) ? Math.min(niveisCheios(s), s.lidos) : 0)

export function ler(s: Silo): { max: number; min: number; media: number; cabo: number; nivel: number; estado: Estado } {
  const n = niveisLidos(s)
  if (!n) return { max: 0, min: 0, media: 0, cabo: 0, nivel: 0, estado: s.t > 0 ? 'estavel' : 'vazio' }
  let max = -99,
    min = 99,
    soma = 0,
    onde = 0
  for (let i = 0; i < n * CABOS; i++) {
    const v = s.temp[i]
    soma += v
    if (v < min) min = v
    if (v > max) {
      max = v
      onde = i
    }
  }
  const media = soma / (n * CABOS),
    acima = max - media
  return { max, min, media, cabo: onde % CABOS, nivel: Math.floor(onde / CABOS), estado: acima >= PONTO_QUENTE ? 'quente' : acima >= PONTO_QUENTE * 0.6 ? 'atencao' : 'estavel' }
}

export class UnidadeOperada {
  readonly baterias: Bateria[]
  readonly silos: Silo[]
  readonly fila: Carga[] = []
  destinos: Partial<Record<Grao, string>> = {}
  private restoCalor = 0

  constructor(
    readonly slug: string,
    readonly modais: Modal[],
    planos: PlanoBateria[],
    h: number,
    /** Focos de aquecimento já formados: silo, cabo, nível e graus acima. */
    focos: [string, number, number, number][] = [],
    private aoMudar: (texto: string) => void = () => {},
  ) {
    this.baterias = planos.map((p, b) => ({
      id: p.id,
      nome: p.nome,
      construcao: p.construcao,
      entrada: null,
      saida: null,
      pausada: false,
      silos: p.silos.map(([produto, cheio, umidade, base], i) => {
        const id = p.silos.length > 1 ? `${p.id}${i + 1}` : p.id,
          temp = new Float32Array(CABOS * NIVEIS)
        for (let n = 0; n < NIVEIS; n++) for (let c = 0; c < CABOS; c++) temp[idx(c, n)] = base + 0.5 * n + 0.5 * Math.sin(c * 2.1 + n * 1.3 + i + b * 3)
        return { id, bateria: p.id, produto, t: cheio * p.cap, cap: p.cap, umidade, aeracao: false, foco: false, temp, lidos: NIVEIS, medido: h, historico: [] }
      }),
    }))
    this.silos = this.baterias.flatMap(b => b.silos)
    for (const [id, c, n, graus] of focos) this.aquecer(id, c, n, graus)
    // Duas semanas de histórico coerente com o estado de hoje.
    this.silos.forEach((s, i) => {
      if (!eGrao(s.produto) || !s.t) return
      const l = ler(s),
        foco = focos.find(f => f[0] === s.id),
        subida = foco ? foco[3] * 0.8 : 0.8
      for (let k = 14 * 6; k >= 1; k--) {
        const p = 1 - k / (14 * 6),
          ruido = Math.sin(k * 1.4 + i) * 0.18
        s.historico.push({ h: h - k * 4, max: l.max - subida * (1 - p ** 2.4) + ruido, media: l.media - 0.9 * (1 - p) + ruido * 0.4, ar: arExterno(h - k * 4) })
      }
    })
    for (const s of this.silos) if (eGrao(s.produto) && s.t < s.cap * 0.97) this.destinos[s.produto] ??= s.id
  }

  silo(id: string) {
    return this.silos.find(s => s.id === id)
  }
  bateria(id: string) {
    return this.baterias.find(b => b.id === id)
  }
  /** Forma um foco de aquecimento em volta de um sensor. */
  aquecer(id: string, c0: number, n0: number, graus: number) {
    const s = this.silo(id)!
    s.foco = true
    for (let n = 0; n < NIVEIS; n++) for (let c = 0; c < CABOS; c++) s.temp[idx(c, n)] += graus * Math.exp(-(((c - c0) / 1.25) ** 2 + ((n - n0) / 1.35) ** 2))
  }
  /** Grãos diferentes nunca se misturam: só vale silo vazio ou com o mesmo grão, e com espaço. */
  aceita(s: Silo, g: Grao) {
    const b = this.bateria(s.bateria)!
    return s.t < s.cap - 1 && (s.produto === null || s.produto === g) && !b.silos.some(x => x.produto && !eGrao(x.produto)) && b.saida?.origem !== s.id
  }

  /** Devolve o motivo quando não dá para cumprir. */
  aerar(id: string, liga: boolean): string | null {
    const s = this.silo(id)
    if (!s) return 'Silo não encontrado.'
    if (liga && !eGrao(s.produto)) return 'Só silos com grão têm aeração.'
    s.aeracao = liga
    return null
  }
  dirigir(g: Grao, id: string): string | null {
    const s = this.silo(id)
    if (!s) return 'Silo não encontrado.'
    if (!this.aceita(s, g)) return s.t >= s.cap - 1 ? `O silo ${id} está cheio.` : s.produto === g ? `O silo ${id} está em expedição.` : `O silo ${id} guarda outro produto. Grãos diferentes não se misturam.`
    this.destinos[g] = id
    return null
  }
  expedir(id: string, modal: Modal, t: number): string | null {
    const s = this.silo(id),
      b = s && this.bateria(s.bateria)
    if (!s || !b) return 'Silo não encontrado.'
    if (!this.modais.includes(modal)) return 'Esta unidade não carrega por esse modal.'
    if (s.t <= 0) return `O silo ${id} está vazio.`
    if (b.saida) return `A ${b.nome} já está carregando do silo ${b.saida.origem}.`
    if (b.entrada?.destino === id) return `O silo ${id} está recebendo agora. Mude o destino antes de expedir.`
    const total = Math.min(t, s.t)
    b.saida = { modal, origem: id, falta: total, total, vazao: VAZAO_SAIDA[modal] }
    return null
  }
  encerrar(id: string): string | null {
    const b = this.bateria(id)
    if (!b?.saida) return 'Não há carregamento nessa linha.'
    b.saida = null
    return null
  }
  pausar(id: string, pausa: boolean): string | null {
    const b = this.bateria(id)
    if (!b) return 'Linha não encontrada.'
    b.pausada = pausa
    return null
  }

  passo(h: number) {
    for (const b of this.baterias) {
      if (b.pausada) continue
      if (!b.entrada) this.chamar(b)
      const e = b.entrada
      if (e) {
        const s = this.silo(e.destino)!,
          t = Math.min(e.vazao * PASSO, e.falta, s.cap - s.t)
        if (t > 0) this.depositar(s, e.carga, t, e.secando, h)
        e.falta -= t
        if (e.falta <= 0.01 || s.t >= s.cap - 0.01) {
          if (s.t >= s.cap - 0.01) this.aoMudar(`Silo ${s.id} chegou ao limite.`)
          b.entrada = null
        }
      }
      const x = b.saida
      if (x) {
        const s = this.silo(x.origem)!,
          t = Math.min(x.vazao * PASSO, x.falta, s.t)
        s.t -= t
        x.falta -= t
        if (s.t <= 0.01) Object.assign(s, { t: 0, produto: null, aeracao: false, foco: false, umidade: 0 })
        if (x.falta <= 0.01 || !s.t) {
          b.saida = null
          this.aoMudar(`Carregamento de ${Math.round(x.total)} t do silo ${s.id} concluído.`)
        }
      }
    }
    this.restoCalor += PASSO
    if (this.restoCalor >= PASSO_CALOR) {
      this.restoCalor -= PASSO_CALOR
      for (const s of this.silos) if (s.t > 0 && eGrao(s.produto)) this.calor(s, h)
    }
  }

  /** Chama o próximo caminhão da fila cujo grão tem destino nesta linha. */
  private chamar(b: Bateria) {
    const i = this.fila.findIndex(c => {
      if (!eGrao(c.produto)) return b.silos.some(s => s.produto === c.produto && s.t < s.cap - 1)
      let s = this.silo(this.destinos[c.produto] ?? '')
      if (!s || !this.aceita(s, c.produto)) {
        // Destino cheio ou ocupado: segue para o próximo silo que aceita, de preferência com o mesmo grão.
        const livres = this.silos.filter(x => this.aceita(x, c.produto as Grao))
        s = livres.find(x => x.produto === c.produto) ?? livres[0]
        if (!s) return false
        this.destinos[c.produto] = s.id
      }
      return s.bateria === b.id
    })
    if (i < 0) return
    const [carga] = this.fila.splice(i, 1),
      secando = eGrao(carga.produto) && carga.umidade > GRAOS[carga.produto].seco,
      destino = eGrao(carga.produto) ? this.destinos[carga.produto]! : b.silos.find(s => s.produto === carga.produto && s.t < s.cap - 1)!.id
    b.entrada = { carga, destino, falta: carga.t, secando, vazao: secando ? VAZAO_SECADOR : VAZAO_MOEGA }
  }

  private depositar(s: Silo, c: Carga, t: number, secou: boolean, h: number) {
    const antes = niveisCheios(s),
      seco = eGrao(c.produto) ? Math.min(c.umidade, GRAOS[c.produto].seco) : 0
    if (s.produto === null) {
      s.produto = c.produto
      s.umidade = seco
      s.historico = []
    } else s.umidade = (s.umidade * s.t + seco * t) / (s.t + t)
    s.t += t
    // Grão que passou pelo secador chega um pouco mais quente que o que já está guardado.
    const chega = (antes ? ler(s).media : Math.min(arExterno(h), 23)) + (secou ? 2 : 0.6),
      agora = niveisCheios(s)
    for (let n = antes; n < agora; n++) for (let k = 0; k < CABOS; k++) s.temp[idx(k, n)] = chega + 0.4 * Math.sin(k * 1.7 + n)
  }

  private calor(s: Silo, h: number) {
    const n = niveisCheios(s),
      T = s.temp,
      novo = new Float32Array(T),
      l = ler(s),
      media = l.media,
      ativo = s.foco || s.umidade > GRAOS[s.produto as Grao].seco + 1.2,
      ar = arExterno(h),
      // Aeração com ar frio, noturno ou resfriado: a frente sobe do piso para o topo.
      frio = Math.min(ar, 17)
    for (let y = 0; y < n; y++)
      for (let c = 0; c < CABOS; c++) {
        const v = T[idx(c, y)],
          viz = (a: number, b: number) => (a < 0 || a >= CABOS || b < 0 || b >= n ? v : T[idx(a, b)])
        let d = 0.012 * (viz(c - 1, y) + viz(c + 1, y) + viz(c, y - 1) + viz(c, y + 1) - 4 * v)
        // Parede e topo trocam calor com o ar de fora, devagar.
        if (c === 0 || c === CABOS - 1) d += 0.004 * (ar - v)
        if (y === n - 1) d += 0.004 * (ar - v)
        // Respiração do grão: um foco que já passou da média se alimenta até um teto.
        const acima = v - media
        if (ativo && acima > 2.5 && v < 41) d += 0.02 * Math.min(acima, 9) * (s.umidade / 13)
        if (s.aeracao) d += 0.36 * Math.exp(-y * 0.08) * ((y === 0 ? frio : T[idx(c, y - 1)] * 0.55 + frio * 0.45) - v)
        novo[idx(c, y)] = v + d * PASSO_CALOR
      }
    s.temp = novo
    s.medido = h
    if (s.foco && l.max - media < 2) s.foco = false
    const u = s.historico.at(-1)
    if (!u || h - u.h >= 2) {
      const k = ler(s)
      s.historico.push({ h, max: k.max, media: k.media, ar })
      if (s.historico.length > 160) s.historico.shift()
    }
  }

  ver(): Vista {
    return {
      slug: this.slug,
      baterias: this.baterias.map(({ silos: _, ...b }) => b),
      silos: this.silos.map(verSilo),
      destinos: this.destinos,
      fila: this.fila,
      modais: this.modais,
    }
  }
}
const d1 = (n: number) => Math.round(n * 10) / 10
export function verSilo(s: Silo): SiloVisto {
  const l = ler(s)
  return { id: s.id, bateria: s.bateria, produto: s.produto, t: d1(s.t), cap: s.cap, umidade: d1(s.umidade), aeracao: s.aeracao, max: d1(l.max), media: d1(l.media), estado: l.estado, medido: s.medido }
}
export function abrirSilo(s: Silo, historico: boolean): SiloAberto {
  const l = ler(s),
    n = niveisLidos(s)
  return { ...verSilo(s), min: d1(l.min), cabo: l.cabo, nivel: l.nivel, temp: [...s.temp.slice(0, n * CABOS)].map(d1), historico: historico ? s.historico.map(x => ({ h: d1(x.h), max: d1(x.max), media: d1(x.media), ar: d1(x.ar) })) : [] }
}
