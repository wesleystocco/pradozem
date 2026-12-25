/** Grãos que a Pradozem recebe. `cor` identifica o grão em toda a interface; `seco` é a umidade (%) até a qual ele vai direto para o silo. */
export const GRAOS = {
  soja: { nome: 'Soja', cor: '#d8a53a', foto: 'grao-soja', seco: 13 },
  milho: { nome: 'Milho', cor: '#ee9a1c', foto: 'grao-milho', seco: 13 },
  trigo: { nome: 'Trigo', cor: '#b8763f', foto: 'grao-trigo', seco: 13 },
  arroz: { nome: 'Arroz', cor: '#cdb27a', foto: 'grao-arroz', seco: 13 },
  cevada: { nome: 'Cevada', cor: '#c9963e', foto: 'grao-arroz', seco: 13 },
} as const
export type Grao = keyof typeof GRAOS
export const LISTA_GRAOS = Object.keys(GRAOS) as Grao[]
