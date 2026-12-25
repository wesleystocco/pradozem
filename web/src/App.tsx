import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router'
import { Casca } from './comp/Casca.tsx'
import { Site } from './site.tsx'
import { Contato } from './telas/Contato.tsx'
import { Cotacao } from './telas/Cotacao.tsx'
import { Enviado } from './telas/Enviado.tsx'
import { Inicio } from './telas/Inicio.tsx'
import { Servicos } from './telas/Servicos.tsx'
import { Sobre } from './telas/Sobre.tsx'
import { Cookies, NaoAchei, Privacidade } from './telas/Textos.tsx'
import { Unidade, Unidades } from './telas/Unidades.tsx'
import { Vaga, Vagas } from './telas/Vagas.tsx'

const Painel = lazy(() => import('./painel/Painel.tsx'))
export function App() {
  return (
    <Site>
      <Routes>
        <Route
          path="/painel/*"
          element={
            <Suspense fallback={null}>
              <Painel />
            </Suspense>
          }
        />
        <Route element={<Casca />}>
          <Route path="/" element={<Inicio />} />
          <Route path="/sobre" element={<Sobre />} />
          <Route path="/servicos" element={<Servicos />} />
          <Route path="/unidades" element={<Unidades />} />
          <Route path="/unidades/:slug" element={<Unidade />} />
          <Route path="/cotacao" element={<Cotacao />} />
          <Route path="/trabalhe-conosco" element={<Vagas />} />
          <Route path="/trabalhe-conosco/:id" element={<Vaga />} />
          <Route path="/contato" element={<Contato />} />
          <Route path="/privacidade" element={<Privacidade />} />
          <Route path="/cookies" element={<Cookies />} />
          <Route path="/enviado" element={<Enviado />} />
          <Route path="*" element={<NaoAchei />} />
        </Route>
      </Routes>
    </Site>
  )
}
