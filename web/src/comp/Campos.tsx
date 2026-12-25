/** Campos de formulário com rótulo, ajuda e erro ligados para leitores de tela. */
import { type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes, useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { cx } from './base.tsx'

interface Base {
  nome: string
  rotulo: string
  erro?: string
  ajuda?: string
  opcional?: boolean
  largo?: boolean
}
function Moldura({ nome, rotulo, erro, ajuda, opcional, largo, children }: Base & { children: ReactNode }) {
  return (
    <div className={cx('campo', erro && 'com-erro', largo && 'largo')}>
      <label htmlFor={nome}>
        {rotulo}
        {opcional && <small> (opcional)</small>}
      </label>
      {children}
      {ajuda && !erro && <p id={`${nome}-a`}>{ajuda}</p>}
      {erro && (
        <p id={`${nome}-e`} className="erro">
          {erro}
        </p>
      )}
    </div>
  )
}
const liga = (b: Base) => ({ id: b.nome, name: b.nome, 'aria-invalid': !!b.erro || undefined, 'aria-describedby': b.erro ? `${b.nome}-e` : b.ajuda ? `${b.nome}-a` : undefined })
const separa = <P extends Base>(p: P) => {
  const { nome, rotulo, erro, ajuda, opcional, largo, ...r } = p
  return [{ nome, rotulo, erro, ajuda, opcional, largo }, r] as const
}
export function Campo(p: Base & InputHTMLAttributes<HTMLInputElement>) {
  const [b, r] = separa(p)
  return (
    <Moldura {...b}>
      <input {...liga(b)} aria-required={!b.opcional || undefined} {...r} />
    </Moldura>
  )
}
export function Area(p: Base & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const [b, r] = separa(p)
  return (
    <Moldura {...b}>
      <textarea rows={4} {...liga(b)} aria-required={!b.opcional || undefined} {...r} />
    </Moldura>
  )
}
export function Lista(p: Base & SelectHTMLAttributes<HTMLSelectElement>) {
  const [b, r] = separa(p)
  return (
    <Moldura {...b}>
      <select {...liga(b)} aria-required={!b.opcional || undefined} {...r} />
    </Moldura>
  )
}
export function Aceite({ erro, marcado, mudar, para }: { erro?: string; marcado: boolean; mudar: (v: boolean) => void; para: string }) {
  return (
    <div className={cx('aceite', erro && 'com-erro')}>
      <label htmlFor="aceite">
        <input id="aceite" type="checkbox" checked={marcado} onChange={e => mudar(e.target.checked)} aria-invalid={!!erro || undefined} aria-describedby={erro ? 'aceite-e' : undefined} />
        <span>
          Autorizo o uso destes dados para {para}, conforme a <Link to="/privacidade" target="_blank">política de privacidade</Link>.
        </span>
      </label>
      {erro && (
        <p id="aceite-e" className="erro">
          {erro}
        </p>
      )}
    </div>
  )
}
/** Campo que só robôs preenchem. */
export const Isca = ({ valor, mudar }: { valor: string; mudar: (v: string) => void }) => (
  <div className="isca" aria-hidden="true">
    <label>
      Não preencha
      <input tabIndex={-1} autoComplete="off" name="pz-isca" value={valor} onChange={e => mudar(e.target.value)} />
    </label>
  </div>
)
/** Mensagem geral de erro, que recebe o foco para ser lida na hora. */
export function Falha({ texto }: { texto: string }) {
  const ref = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (texto) ref.current?.focus()
  }, [texto])
  return texto ? (
    <p ref={ref} tabIndex={-1} role="alert" className="falha">
      {texto}
    </p>
  ) : null
}
/** Leva o foco ao primeiro campo com erro. */
export const focarErro = () => requestAnimationFrame(() => document.querySelector<HTMLElement>('.com-erro input, .com-erro select, .com-erro textarea, .com-erro button')?.focus())
