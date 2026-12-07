// A pílula colorida de situação: bolinha mais a palavra.
//
//   <Etiqueta texto="Em produção" />
//
// O tom (a cor) sai da própria palavra, pela tabela TONS abaixo. Assim
// "Em produção" é roxo na tela de pedidos, no painel e no histórico do
// cliente sem ninguém ter que repetir o hexadecimal em três lugares.
//
// Se o backend devolver uma situação que não está na tabela, a etiqueta sai
// cinza em vez de quebrar. Quando isso acontecer, acrescente a palavra aqui.

const TONS = {
  // Pedidos
  'Em aberto': 'amarelo',
  Fechado: 'verde',
  Negociação: 'amarelo',
  'Orçamento enviado': 'azul',
  Aprovado: 'verde',
  'Em produção': 'roxo',
  Pronto: 'ciano',
  Entregue: 'cinza',
  Cancelado: 'vermelho',
  Expirado: 'cinza',

  // Estoque
  Disponível: 'verde',
  'No mínimo': 'amarelo',
  'Sem estoque': 'vermelho',

  // Produção
  Pendente: 'amarelo',
  'Em execução': 'azul',
  Concluída: 'cinza',

  // Pagamento
  Confirmado: 'verde',
  Estornado: 'vermelho',

  Ativo: 'verde',
  Inativo: 'cinza',
  Ativa: 'verde', // tabela de preço e unidade
  Inativa: 'cinza',
  Material: 'azul',
  Serviço: 'roxo',

  // Funcionários
  Administrador: 'roxo',
  'Acesso comum': 'verde',
  'Sem acesso': 'cinza',
};

// Fundo da linha inteira, pela mesma tabela TONS: toda situação pinta a
// linha com a cor do seu tom, um passo mais clara que a etiqueta (para a
// etiqueta continuar visível). As classes estão em estilos/componentes.css.
const CLASSE_DA_LINHA_POR_TOM = {
  verde: 'linha--verde',
  amarelo: 'linha--amarelo',
  roxo: 'linha--roxo',
  azul: 'linha--azul',
  ciano: 'linha--ciano',
  cinza: 'linha--cinza',
  vermelho: 'linha--vermelho',
};

/**
 * Classe de fundo da linha de uma tabela (ou lista) a partir da situação.
 *
 *   <tr className={classeDaLinha(pedido.situacao)}>
 *   <li className={classeDaLinha(tabela.situacao, { selecionada: id === escolhida })}>
 *
 * tom          o mesmo tom passado à <Etiqueta tom=...>, quando há; ganha da tabela.
 * normal       situações que não devem pintar nesta tela (hoje ninguém exclui nada).
 * selecionada  linha escolhida pela pessoa: 'linha--ativa' ganha da situação.
 *
 * Situação fora da tabela TONS pinta de cinza, igual à etiqueta dela.
 * A cor nunca substitui a etiqueta: a linha continua com a <Etiqueta> escrita,
 * para quem não distingue as cores.
 */
export function classeDaLinha(texto, { tom, normal = [], selecionada = false } = {}) {
  if (selecionada) return 'linha--ativa';
  if (!texto || normal.includes(texto)) return '';
  return CLASSE_DA_LINHA_POR_TOM[tom ?? TONS[texto] ?? 'cinza'] ?? '';
}

export default function Etiqueta({ texto, tom }) {
  // tom passado por fora ganha; senão procura na tabela; senão cinza.
  const cor = tom ?? TONS[texto] ?? 'cinza';

  return (
    <span className={`etiqueta etiqueta--${cor}`}>
      <span className="etiqueta__ponto" aria-hidden="true" />
      {texto}
    </span>
  );
}
