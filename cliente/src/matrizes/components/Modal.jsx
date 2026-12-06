import { useEffect } from 'react'

export default function Modal({ titulo, onClose, children, rodape }) {
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', h)
    return () => document.removeEventListener('keydown', h)
  }, [onClose])

  return (
    <div className="overlay" onMouseDown={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={titulo} onMouseDown={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <h2>{titulo}</h2>
          <button type="button" className="btn btn-ghost" onClick={onClose} aria-label="Fechar">✕</button>
        </header>
        <div className="modal-body">{children}</div>
        {rodape && <footer className="modal-foot">{rodape}</footer>}
      </div>
    </div>
  )
}
