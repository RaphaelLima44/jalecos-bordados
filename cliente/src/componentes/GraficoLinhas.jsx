// Gráfico de linhas em SVG escrito à mão: uma linha por série, meses no eixo X.
//
// Por que sem biblioteca: são três séries e no máximo doze pontos. Uma biblioteca de
// gráficos pesaria mais que a tela inteira, e o desenho abaixo cabe em
// algumas dezenas de linhas que dá para ler de cima a baixo.
//
//   <GraficoLinhas
//     titulo="Faturamento por unidade"
//     rotulosX={['jun', 'jul', ...]}
//     series={[{ nome: 'Loja 02', cor: '#2F7FC9', valores: [...] }, ...]}
//     formatarValor={dinheiro}
//     formatarEixo={(v) => `R$ ${v / 1000} mil`}
//   />
//
// Quem não enxerga bem o desenho usa o botão "Ver como tabela".
import { useState } from 'react';

import CartaoGrafico from './CartaoGrafico.jsx';
import useLargura from './useLargura.js';

const ALTURA = 300;
const TEXTO_EIXO = 15; // px, o mesmo --texto-apoio do base.css (RNF-01)

/** Arredonda o topo do eixo para um número redondo, dividido em 4 faixas. */
function escalaRedonda(maximo) {
  const passoBruto = maximo / 4 || 1;
  const potencia = 10 ** Math.floor(Math.log10(passoBruto));
  const passo = [1, 2, 2.5, 5, 10].map((m) => m * potencia).find((p) => p >= passoBruto);
  return { passo, topo: passo * 4 };
}

/** Empurra rótulos que ficariam um em cima do outro. */
function afastarRotulos(rotulos, distancia) {
  const ordenados = [...rotulos].sort((a, b) => a.y - b.y);
  for (let i = 1; i < ordenados.length; i += 1) {
    if (ordenados[i].y - ordenados[i - 1].y < distancia) {
      ordenados[i] = { ...ordenados[i], y: ordenados[i - 1].y + distancia };
    }
  }
  return ordenados;
}

function DesenhoLinhas({ rotulosX, rotulosXExtenso, series, formatarValor, formatarEixo }) {
  const [ref, largura] = useLargura();
  const [foco, setFoco] = useState(null); // posição do mês destacado, ou null

  // Em tela estreita os nomes no fim das linhas não cabem: fica só a legenda.
  const estreito = largura < 520;
  const margem = { topo: 16, direita: estreito ? 16 : 96, base: 40, esquerda: 84 };
  const larguraTotal = Math.max(largura, 280);
  const larguraUtil = larguraTotal - margem.esquerda - margem.direita;
  const alturaUtil = ALTURA - margem.topo - margem.base;

  const maximo = Math.max(...series.flatMap((serie) => serie.valores));
  const { passo, topo } = escalaRedonda(maximo);
  const marcas = [0, 1, 2, 3, 4].map((i) => i * passo);

  const quantos = rotulosX.length;
  const espaco = quantos > 1 ? larguraUtil / (quantos - 1) : larguraUtil;
  const x = (i) => margem.esquerda + (quantos > 1 ? i * espaco : larguraUtil / 2);
  const y = (valor) => margem.topo + alturaUtil - (valor / topo) * alturaUtil;

  // Doze meses no celular não cabem lado a lado: mostra um sim, um não (ou
  // menos), contando a partir do último mês, que sempre aparece. A letra não
  // diminui (RNF-01); o mês escondido continua na dica e na tabela.
  const salto = Math.max(1, Math.ceil(48 / espaco));

  const rotulosFinais = afastarRotulos(
    series.map((serie) => ({ nome: serie.nome, y: y(serie.valores[quantos - 1]) + 5 })),
    20,
  );

  function descreverMes(i) {
    const partes = series.map((serie) => `${serie.nome} ${formatarValor(serie.valores[i])}`);
    return `${rotulosXExtenso?.[i] ?? rotulosX[i]}: ${partes.join(', ')}`;
  }

  return (
    <>
      {/* Legenda sempre presente com duas séries ou mais: a cor nunca é a
          única pista de qual linha é qual. */}
      <ul className="legenda grafico__legenda">
        {series.map((serie) => (
          <li key={serie.nome} className="legenda__item">
            <span className="legenda__cor" style={{ background: serie.cor }} aria-hidden="true" />
            {serie.nome}
          </li>
        ))}
      </ul>

      <div ref={ref} className="grafico__area" onMouseLeave={() => setFoco(null)}>
        <svg width={larguraTotal} height={ALTURA} className="grafico__svg">
          {/* Grade e eixo Y: cinza claro, para não competir com as linhas. */}
          {marcas.map((valor) => (
            <g key={valor}>
              <line
                x1={margem.esquerda}
                x2={larguraTotal - margem.direita}
                y1={y(valor)}
                y2={y(valor)}
                stroke={valor === 0 ? '#B9C2CC' : 'var(--divisoria)'}
              />
              <text
                x={margem.esquerda - 12}
                y={y(valor) + 5}
                textAnchor="end"
                fontSize={TEXTO_EIXO}
                fill="var(--texto-suave)"
              >
                {formatarEixo(valor)}
              </text>
            </g>
          ))}

          {rotulosX.map((rotulo, i) => (quantos - 1 - i) % salto === 0 && (
            <text
              key={rotulo}
              x={x(i)}
              y={ALTURA - 12}
              textAnchor="middle"
              fontSize={TEXTO_EIXO}
              fill="var(--texto-suave)"
            >
              {rotulo}
            </text>
          ))}

          {/* Linha vertical do mês em foco. */}
          {foco !== null && (
            <line
              x1={x(foco)}
              x2={x(foco)}
              y1={margem.topo}
              y2={margem.topo + alturaUtil}
              stroke="#8A94A0"
              strokeDasharray="4 4"
            />
          )}

          {series.map((serie) => (
            <g key={serie.nome}>
              <polyline
                points={serie.valores.map((valor, i) => `${x(i)},${y(valor)}`).join(' ')}
                fill="none"
                stroke={serie.cor}
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              {serie.valores.map((valor, i) => (
                <circle
                  key={i}
                  cx={x(i)}
                  cy={y(valor)}
                  r={foco === i ? 6 : 4.5}
                  fill={serie.cor}
                  stroke="var(--branco)"
                  strokeWidth="2"
                />
              ))}
            </g>
          ))}

          {/* Nome no fim de cada linha (rótulo direto), na cor do texto. */}
          {!estreito &&
            rotulosFinais.map((rotulo) => (
              <text
                key={rotulo.nome}
                x={larguraTotal - margem.direita + 12}
                y={rotulo.y}
                fontSize={TEXTO_EIXO}
                fontWeight="600"
                fill="var(--texto)"
              >
                {rotulo.nome}
              </text>
            ))}

          {/* Áreas invisíveis, uma por mês, maiores que os pontos: é nelas que
              o mouse para e o Tab do teclado entra. */}
          {rotulosX.map((rotulo, i) => (
            <rect
              key={rotulo}
              className="grafico__alvo"
              x={x(i) - espaco / 2}
              y={margem.topo}
              width={espaco}
              height={alturaUtil}
              fill="transparent"
              tabIndex={0}
              aria-label={descreverMes(i)}
              onMouseEnter={() => setFoco(i)}
              onFocus={() => setFoco(i)}
              onBlur={() => setFoco(null)}
            />
          ))}
        </svg>

        {foco !== null && (
          <div
            className="grafico__dica"
            aria-hidden="true"
            style={{
              left: `${x(foco)}px`,
              // Na metade direita a dica abre para a esquerda, para não sair da tela.
              transform: foco > (quantos - 1) / 2 ? 'translateX(calc(-100% - 14px))' : 'translateX(14px)',
            }}
          >
            <div className="grafico__dica-titulo">{rotulosXExtenso?.[foco] ?? rotulosX[foco]}</div>
            {[...series]
              .sort((a, b) => b.valores[foco] - a.valores[foco])
              .map((serie) => (
                <div key={serie.nome} className="grafico__dica-linha">
                  <span className="legenda__cor" style={{ background: serie.cor }} />
                  <span>{serie.nome}</span>
                  <span className="numero destaque">{formatarValor(serie.valores[foco])}</span>
                </div>
              ))}
          </div>
        )}
      </div>
    </>
  );
}

export default function GraficoLinhas({
  titulo,
  subtitulo,
  rotulosX,
  rotulosXExtenso,
  series,
  formatarValor,
  formatarEixo,
  rotuloColunaX = 'Mês',
}) {
  const tabela = (
    <table className="tabela">
      <caption className="sr-only">{titulo}</caption>
      <thead>
        <tr>
          <th scope="col">{rotuloColunaX}</th>
          {series.map((serie) => (
            <th key={serie.nome} scope="col" className="alinhar-direita">
              {serie.nome}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rotulosX.map((rotulo, i) => (
          <tr key={rotulo}>
            <th scope="row" style={{ background: 'none', fontWeight: 600, color: 'var(--texto)' }}>
              {rotulosXExtenso?.[i] ?? rotulo}
            </th>
            {series.map((serie) => (
              <td key={serie.nome} className="alinhar-direita numero">
                {formatarValor(serie.valores[i])}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <CartaoGrafico
      titulo={titulo}
      subtitulo={subtitulo}
      tabela={tabela}
      desenho={
        <DesenhoLinhas
          rotulosX={rotulosX}
          rotulosXExtenso={rotulosXExtenso}
          series={series}
          formatarValor={formatarValor}
          formatarEixo={formatarEixo}
        />
      }
    />
  );
}
