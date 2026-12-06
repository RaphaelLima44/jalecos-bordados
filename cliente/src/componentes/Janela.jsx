import Icone from './Icone.jsx';

export default function Janela({ titulo, aoFechar, children }) {
  return (
    <div className="janela__fundo">
      <div className="janela" role="dialog" aria-modal="true" aria-labelledby="janela-titulo">
        <div className="janela__topo">
          <h2 id="janela-titulo">{titulo}</h2>
          <button
            type="button"
            className="botao botao--icone"
            style={{ color: 'var(--texto)' }}
            aria-label="Fechar janela"
            onClick={aoFechar}
          >
            <Icone nome="fechar" tamanho={20} />
          </button>
        </div>
        <div className="janela__corpo">{children}</div>
      </div>
    </div>
  );
}
