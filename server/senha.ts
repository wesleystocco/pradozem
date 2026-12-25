/** Senhas com PBKDF2 e sal próprio; sessões guardadas só como resumo. Usa Web Crypto, que existe no Node e no navegador. */
const RODADAS = 600_000
const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b as ArrayBuffer)].map(x => x.toString(16).padStart(2, '0')).join('')
const bytes = (h: string) => new Uint8Array(h.match(/../g)!.map(x => parseInt(x, 16)))

async function derivar(senha: string, sal: Uint8Array<ArrayBuffer>, rodadas: number) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: rodadas }, k, 256))
}
export async function guardarSenha(senha: string) {
  const sal = crypto.getRandomValues(new Uint8Array(16))
  return `${RODADAS}.${hex(sal)}.${hex(await derivar(senha, sal, RODADAS))}`
}
export async function conferirSenha(senha: string, guardada: string) {
  const [n, sal, certo] = guardada.split('.'),
    a = await derivar(senha, bytes(sal), Number(n)),
    b = bytes(certo)
  let dif = a.length ^ b.length
  for (let i = 0; i < a.length; i++) dif |= a[i] ^ b[i]
  return dif === 0
}
export const novoToken = () => hex(crypto.getRandomValues(new Uint8Array(32)))
export const resumo = async (t: string) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)))
