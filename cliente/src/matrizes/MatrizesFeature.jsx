import Layout from '../componentes/Layout.jsx'
import { AvisoProvider, useAviso } from './context/AvisoContext.jsx'
import { MatrizesProvider } from './MatrizesContext.jsx'
import MatrizesRotas from './MatrizesRotas.jsx'
import './matrizes.css'

function AvisoMatrizes() {
  const { aviso } = useAviso()
  if (!aviso) return null

  return (
    <div className={`mz-toast${aviso.tipo === 'erro' ? ' mz-toast-erro' : ''}`} role="status" aria-live="polite">
      {aviso.msg}
    </div>
  )
}

export default function MatrizesFeature() {
  return (
    <AvisoProvider>
      <MatrizesProvider>
        <Layout>
          <div className="matrizes-area">
            <MatrizesRotas />
          </div>
          <AvisoMatrizes />
        </Layout>
      </MatrizesProvider>
    </AvisoProvider>
  )
}
