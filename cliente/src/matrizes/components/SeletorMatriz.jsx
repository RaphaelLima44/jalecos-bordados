import { useMemo, useState } from 'react'
import Field from './Field.jsx'
import Modal from './Modal.jsx'
import { useMatrizes } from '../MatrizesContext.jsx'
import { versaoVigente } from '../utils.js'

export default function SeletorMatriz({ onEscolher, onClose }) {
  const { matrizes } = useMatrizes()
  const [busca, setBusca] = useState('')

  const opcoes = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return matrizes
      .filter((m) => versaoVigente(m) && (!termo || m.nome.toLowerCase().includes(termo)))
      .map((m) => ({ ...m, versaoVigente: versaoVigente(m) }))
  }, [matrizes, busca])

  return (
    <Modal titulo="Escolher matriz" onClose={onClose}>
      <Field label="Procurar matriz" htmlFor="busca-matriz">
        <input id="busca-matriz" type="search" placeholder="Nome da matriz, turma ou instituição"
          value={busca} onChange={(e) => setBusca(e.target.value)} autoFocus />
      </Field>
      <ul className="mz-seletor">
        {opcoes.length === 0 && <li className="muted">Nenhuma matriz com versão vigente encontrada.</li>}
        {opcoes.map((m) => (
          <li key={m.id}>
            <div className="mz-seletor-texto">
              <strong>{m.nome}</strong>
              <p className="muted">Versão {m.versaoVigente.numero} vigente · {m.versaoVigente.formato}</p>
            </div>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => onEscolher(m)}>Usar</button>
          </li>
        ))}
      </ul>
    </Modal>
  )
}
