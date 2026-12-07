// A moldura de todo gráfico: título, o botão "Ver como tabela" e o conteúdo.
//
// O botão existe para quem não enxerga bem o desenho (e para leitor de tela).
// Ele TROCA o gráfico pela tabela, não mostra os dois: cada número aparece em
// um lugar só, senão a tela fica com o dobro de coisa para ler.
//
//   <CartaoGrafico titulo="Faturamento" desenho={<svg .../>} tabela={<table .../>} />
import { useState } from 'react';

export default function CartaoGrafico({ titulo, subtitulo, desenho, tabela, style }) {
  const [verTabela, setVerTabela] = useState(false);

  return (
    <section className="cartao grafico" style={style}>
      <div className="cartao__cabecalho">
        <div>
          <h2>{titulo}</h2>
          {subtitulo && <p className="texto-apoio" style={{ marginTop: '4px' }}>{subtitulo}</p>}
        </div>
        <button
          type="button"
          className="botao botao--pequeno"
          aria-pressed={verTabela}
          onClick={() => setVerTabela((atual) => !atual)}
        >
          {verTabela ? 'Ver como gráfico' : 'Ver como tabela'}
        </button>
      </div>

      {verTabela ? <div className="rolagem">{tabela}</div> : desenho}
    </section>
  );
}
