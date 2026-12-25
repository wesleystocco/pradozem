/** Cores da temperatura do grão, as mesmas no silo, no mapa de calor e na legenda. */
import { useMemo } from 'react'
import { CABOS, NIVEIS, T_MAX, T_MIN } from '../../../shared/operacao.ts'

const PARADAS: [number, [number, number, number]][] = [
  [12, [38, 104, 156]],
  [18, [44, 152, 160]],
  [23, [98, 184, 92]],
  [28, [240, 205, 70]],
  [34, [238, 128, 38]],
  [42, [196, 34, 30]],
]
export function corRgb(t: number): [number, number, number] {
  if (t <= PARADAS[0][0]) return PARADAS[0][1]
  for (let i = 1; i < PARADAS.length; i++) {
    const [b, cb] = PARADAS[i],
      [a, ca] = PARADAS[i - 1]
    if (t <= b) {
      const k = (t - a) / (b - a)
      return [0, 1, 2].map(j => Math.round(ca[j] + (cb[j] - ca[j]) * k)) as [number, number, number]
    }
  }
  return PARADAS.at(-1)![1]
}
export const cor = (t: number) => `rgb(${corRgb(t).join(' ')})`
export const GRADIENTE = `linear-gradient(90deg, ${PARADAS.map(([t, c]) => `rgb(${c.join(' ')}) ${((t - T_MIN) / (T_MAX - T_MIN)) * 100}%`).join(', ')})`

const L = CABOS * 6,
  A = NIVEIS * 6
/** Pinta o corte do silo com as temperaturas suavizadas entre os sensores. */
function pintar(temp: number[]) {
  const niveis = temp.length / CABOS
  if (!niveis || typeof document === 'undefined') return ''
  const c = document.createElement('canvas')
  c.width = L
  c.height = A
  const g = c.getContext('2d')!,
    im = g.createImageData(L, A),
    v = (x: number, y: number) => temp[Math.min(niveis - 1, Math.max(0, y)) * CABOS + Math.min(CABOS - 1, Math.max(0, x))]
  for (let j = 0; j < A; j++)
    for (let i = 0; i < L; i++) {
      const x = ((i + 0.5) / L) * CABOS - 0.5,
        y = (1 - (j + 0.5) / A) * NIVEIS - 0.5,
        x0 = Math.floor(x),
        y0 = Math.floor(y),
        fx = x - x0,
        fy = y - y0,
        t = (v(x0, y0) * (1 - fx) + v(x0 + 1, y0) * fx) * (1 - fy) + (v(x0, y0 + 1) * (1 - fx) + v(x0 + 1, y0 + 1) * fx) * fy
      im.data.set([...corRgb(t), 255], (j * L + i) * 4)
    }
  g.putImageData(im, 0, 0)
  return c.toDataURL()
}
export function useCalor(temp: number[]) {
  const chave = temp.join()
  return useMemo(() => pintar(temp), [chave])
}
