import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router'
import { App } from './App.tsx'

export const montar = (rota: string) =>
  renderToString(
    <StaticRouter location={rota}>
      <App />
    </StaticRouter>,
  )
export { PAGINAS } from '../../shared/paginas.ts'
export { UNIDADES } from '../../shared/unidades.ts'
