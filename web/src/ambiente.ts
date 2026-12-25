/** Diferenças entre o site no servidor e a demonstração em arquivo único. */
export const DEMO = import.meta.env.MODE === 'demo'
declare global {
  interface Window {
    __MIDIA?: Record<string, string>
  }
}
/** Endereço de uma foto ou mapa. Na demonstração, os arquivos vêm embutidos na página. */
export const midia = (p: string) => (DEMO && typeof window !== 'undefined' && window.__MIDIA?.[p]) || `${import.meta.env.BASE_URL}${p}`
