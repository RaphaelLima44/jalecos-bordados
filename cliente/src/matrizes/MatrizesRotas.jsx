import { Route, Routes } from 'react-router-dom'
import MatrizesListaPage from './pages/MatrizesListaPage.jsx'
import MatrizFormPage from './pages/MatrizFormPage.jsx'
import MatrizVersoesPage from './pages/MatrizVersoesPage.jsx'
import BordadoItemExemploPage from './pages/BordadoItemExemploPage.jsx'

export default function MatrizesRotas() {
  return (
    <Routes>
      <Route index element={<MatrizesListaPage />} />
      <Route path="nova" element={<MatrizFormPage />} />
      <Route path="exemplo-bordado-item" element={<BordadoItemExemploPage />} />
      <Route path=":id/versoes" element={<MatrizVersoesPage />} />
      <Route path=":id/editar" element={<MatrizFormPage />} />
    </Routes>
  )
}
