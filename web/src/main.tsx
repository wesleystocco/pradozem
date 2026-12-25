import '@fontsource-variable/geologica'
import './estilos/base.css'
import './estilos/site.css'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { BrowserRouter, HashRouter } from 'react-router'
import { DEMO } from './ambiente.ts'
import { App } from './App.tsx'

const raiz = document.getElementById('raiz')!,
  Rota = DEMO ? HashRouter : BrowserRouter,
  app = (
    <Rota>
      <App />
    </Rota>
  )
// Páginas com consulta no endereço (?servico=...) nascem no navegador, porque o HTML pronto não conhece a consulta.
if (raiz.firstElementChild && !location.search) hydrateRoot(raiz, app)
else createRoot(raiz).render(app)
