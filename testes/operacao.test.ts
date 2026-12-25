import { expect, it } from 'vitest'
import { Simulador } from '../server/operacao/simulador.ts'

const novo = () => new Simulador(() => Date.UTC(2026, 2, 10, 15))
it('aeração derruba o ponto quente e o alerta some', () => {
  const s = novo(),
    max = () => s.ver('passo-fundo', 'B', 'B3', null).unidade.silos.find(x => x.id === 'B3')!.max
  expect(max()).toBeGreaterThan(30)
  expect(s.ver('passo-fundo', 'B', 'B3', null).alertas.some(a => a.silo === 'B3' && a.unidade === 'passo-fundo')).toBe(true)
  s.comandar({ tipo: 'aerar', unidade: 'passo-fundo', silo: 'B3', liga: true }, 'Teste')
  s.avancar(12)
  expect(max()).toBeLessThan(25)
  expect(s.ver('passo-fundo', 'B', 'B3', null).alertas.some(a => a.silo === 'B3' && a.unidade === 'passo-fundo' && a.nivel === 'grave')).toBe(false)
})
it('roda uma semana sem estourar silo nem parar a rede', () => {
  const s = novo()
  let recebendo = 0
  for (let d = 0; d < 28; d++) {
    s.avancar(6)
    const o = s.ver('passo-fundo', 'A', 'A1', null)
    if (o.unidades[0].entrada > 0) recebendo++
    for (const u of o.unidades) expect(u.t).toBeLessThanOrEqual(u.cap + 1)
    for (const x of o.unidade.silos) {
      expect(x.t).toBeGreaterThanOrEqual(0)
      expect(x.t).toBeLessThanOrEqual(x.cap + 0.01)
    }
  }
  expect(recebendo).toBeGreaterThan(14)
})
it('manda o histórico do silo escolhido ou, sem escolha, do primeiro', () => {
  const s = novo(),
    com = (b: string, x: string) => s.ver('rio-grande', b, x, null).abertos.filter(a => a.historico.length > 1).map(a => a.id)
  expect(com('', '')).toEqual(['R1'])
  expect(com('R', 'R2')).toEqual(['R2'])
  expect(com('R', 'B3')).toEqual(['R1'])
})
