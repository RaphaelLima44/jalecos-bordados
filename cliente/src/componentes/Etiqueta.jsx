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

// Fundo da linha inteira, pela mesma tabela TONS. Só amarelo e vermelho
// pintam: verde, azul, roxo, ciano e cinza deixam a linha branca. A cor só
// chama atenção porque é exceção; se toda linha tivesse cor, nenhuma
// chamaria. As classes estão em estilos/componentes.css.
const CLASSE_DA_LINHA_POR_TOM = {
  amarelo: 'linha--atencao',
  vermelho: 'linha--perigo',
};

/**
 * Classe de fundo da linha de uma tabela (ou lista) a partir da situação.
 *
 *   <tr className={classeDaLinha(pedido.situacao)}>
 *   <tr className={classeDaLinha(tarefa.situacao, { normal: ['Pendente'] })}>
 *   <li className={classeDaLinha(tabela.situacao, { selecionada: id === escolhida })}>
 *
 * tom          o mesmo tom passado à <Etiqueta tom=...>, quando há; ganha da tabela.
 * normal       situações que são o estado comum da tela: não pintam, mesmo
 *              amarelas (pintar quase tudo de amarelo não informa nada).
 * selecionada  linha escolhida pela pessoa: 'linha--ativa' ganha da situação.
 *
 * A cor nunca substitui a etiqueta: a linha continua com a <Etiqueta> escrita,
 * para quem não distingue as cores.
 */
export function classeDaLinha(texto, { tom, normal = [], selecionada = false } = {}) {
  if (selecionada) return 'linha--ativa';
  if (normal.includes(texto)) return '';
  return CLASSE_DA_LINHA_POR_TOM[tom ?? TONS[texto]] ?? '';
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
