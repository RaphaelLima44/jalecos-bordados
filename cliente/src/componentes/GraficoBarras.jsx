// Gráfico de barras horizontais em SVG escrito à mão.
//
//   <GraficoBarras
//     titulo="Peças por máquina"
//     itens={[{ nome: 'Máquina 3', valor: 455 }, ...]}
//     cor="#2F7FC9"
//     formatarValor={milhar}
//   />
//
// O nome vai EM CIMA da barra, não ao lado: assim "Profissional de bordado 2"
// cabe inteiro até no celular, sem cortar nem encolher a letra.
// O valor fica escrito na ponta de cada barra, então não precisa de eixo.
// Todas as barras nascem do mesmo ponto à esquerda (base reta, ponta redonda).
import CartaoGrafico from './CartaoGrafico.jsx';
import useLargura from './useLargura.js';

const ALTURA_LINHA = 66; // nome (22) + respiro (6) + barra (22) + espaço (16)
const ESPESSURA = 22;
const ESPACO_VALOR = 84; // reservado à direita para o número na ponta

/** Retângulo com só a ponta direita arredondada; a base fica reta no eixo. */
function caminhoDaBarra(x, y, largura, altura, raio) {
  const r = Math.min(raio, largura, altura / 2);
  return [
    `M${x},${y}`,
    `H${x + largura - r}`,
    `Q${x + largura},${y} ${x + largura},${y + r}`,
    `V${y + altura - r}`,
    `Q${x + largura},${y + altura} ${x + largura - r},${y + altura}`,
    `H${x}`,
    'Z',
  ].join(' ');
}

function DesenhoBarras({ itens, cor, formatarValor }) {
  const [ref, largura] = useLargura();

  const larguraTotal = Math.max(largura, 240);
  const larguraUtil = larguraTotal - ESPACO_VALOR;
  const maximo = Math.max(...itens.map((item) => item.valor), 1);
  const alturaTotal = itens.length * ALTURA_LINHA;

  return (
    <div ref={ref} className="grafico__area">
      <svg width={larguraTotal} height={alturaTotal} className="grafico__svg">
        {itens.map((item, posicao) => {
          const topo = posicao * ALTURA_LINHA;
          const comprimento = Math.max((item.valor / maximo) * larguraUtil, 2);
          return (
            <g key={item.nome}>
              <title>{`${item.nome}: ${formatarValor(item.valor)}`}</title>
              <text x="0" y={topo + 17} fontSize="16" fill="var(--texto)">
                {item.nome}
              </text>
              <path
                d={caminhoDaBarra(1, topo + 28, comprimento, ESPESSURA, 4)}
                fill={cor}
              />
              <text
                x={comprimento + 12}
                y={topo + 28 + 16}
                fontSize="16"
                fontWeight="600"
                fill="var(--texto)"
              >
                {formatarValor(item.valor)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function GraficoBarras({
  titulo,
  subtitulo,
  itens,
  cor,
  formatarValor,
  rotuloColunaNome = 'Nome',
  rotuloColunaValor = 'Valor',
  style,
}) {
  // Maior em cima: quem lê de cima para baixo vê primeiro o que mais pesa.
  const ordenados = [...itens].sort((a, b) => b.valor - a.valor);

  const tabela = (
    <table className="tabela">
      <caption className="sr-only">{titulo}</caption>
      <thead>
        <tr>
          <th scope="col">{rotuloColunaNome}</th>
          <th scope="col" className="alinhar-direita">{rotuloColunaValor}</th>
        </tr>
      </thead>
      <tbody>
        {ordenados.map((item) => (
          <tr key={item.nome}>
            <td>{item.nome}</td>
            <td className="alinhar-direita numero">{formatarValor(item.valor)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

  return (
    <CartaoGrafico
      titulo={titulo}
      subtitulo={subtitulo}
      style={style}
      tabela={tabela}
      desenho={<DesenhoBarras itens={ordenados} cor={cor} formatarValor={formatarValor} />}
    />
  );
}
