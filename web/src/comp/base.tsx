import type { AnchorHTMLAttributes, ButtonHTMLAttributes, CSSProperties } from 'react'
import { Link, type LinkProps } from 'react-router'
import { DEMO, midia } from '../ambiente.ts'
import { CORES_LOGO, LOGO } from '../dados/logo.ts'

export const t0 = (n: number, casas = 0) => n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })
export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

export function Logo({ branca, className }: { branca?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 506 118" className={className} role="img" aria-label="Pradozem">
      <path fill={CORES_LOGO.lima} d={LOGO.lima} />
      <path fill={CORES_LOGO.folha} d={LOGO.folha} />
      <path fill={CORES_LOGO.broto} d={LOGO.broto} />
      <path fill={branca ? '#fff' : CORES_LOGO.nome} fillRule="evenodd" d={LOGO.nome} />
    </svg>
  )
}

/** Foto com recorte da marca. `larguras` lista os AVIF disponíveis; o WebP cobre navegadores antigos. */
export function Foto({ nome, alt, larguras, sizes = '100vw', className, w, h, urgente, estilo }: { nome: string; alt: string; larguras: number[]; sizes?: string; className?: string; w: number; h: number; urgente?: boolean; estilo?: CSSProperties }) {
  const img = <img src={midia(DEMO ? `fotos/${nome}-${larguras.at(-1)}.avif` : `fotos/${nome}.webp`)} alt={alt} width={w} height={h} loading={urgente ? 'eager' : 'lazy'} fetchPriority={urgente ? 'high' : undefined} decoding="async" />
  return (
    <picture className={className} style={estilo}>
      {!DEMO && <source type="image/avif" sizes={sizes} srcSet={larguras.map(l => `${midia(`fotos/${nome}-${l}.avif`)} ${l}w`).join(', ')} />}
      {img}
    </picture>
  )
}
export const FotoUnidade = ({ slug, nome, sizes, className, urgente }: { slug: string; nome: string; sizes?: string; className?: string; urgente?: boolean }) => (
  <Foto nome={`u-${slug}`} alt={nome && `Vista aérea da unidade da Pradozem em ${nome}`} larguras={[520, 1040]} w={1040} h={560} sizes={sizes} className={className} urgente={urgente} />
)

type Tom = 'grao' | 'verde' | 'claro' | 'fio'
export const Ir = ({ tom = 'verde', className, ...p }: LinkProps & { tom?: Tom }) => <Link {...p} className={cx('bt', `bt-${tom}`, className as string)} />
export const Fora = ({ tom = 'fio', className, ...p }: AnchorHTMLAttributes<HTMLAnchorElement> & { tom?: Tom }) => <a target="_blank" rel="noopener noreferrer" {...p} className={cx('bt', `bt-${tom}`, className)} />
export const Bt = ({ tom = 'verde', className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { tom?: Tom }) => <button type="button" {...p} className={cx('bt', `bt-${tom}`, className)} />
