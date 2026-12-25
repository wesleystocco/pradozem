import { DEMO, midia } from '../ambiente.ts'

/** Foto aérea da unidade: a menor para listas, a maior para fundos. Na demonstração só a maior vai embutida. */
export const FOTO_UNIDADE = (slug: string) => midia(`fotos/u-${slug}-${DEMO ? 1040 : 520}.avif`)
export const FUNDO_UNIDADE = (slug: string) => (slug === 'passo-fundo' ? midia(`fotos/complexo-${DEMO ? 2400 : 1600}.avif`) : midia(`fotos/u-${slug}-1040.avif`))
