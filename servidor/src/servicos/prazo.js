// Texto do prazo dos pedidos do painel: "Atrasado 2 dias", "Hoje",
// "Vence amanhã", "28 de outubro".
//
// Fica aqui e não no SQL: é texto de tela. Trocar uma palavra não deveria
// exigir mexer numa consulta. O banco só devolve a data e quantos dias
// faltam (negativo = já passou).

const NOMES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

/** '2026-10-28' → '28 de outubro' (com o ano, se não for o ano de hoje). */
function dataPorExtenso(dataIso, anoDeHoje) {
  const [ano, mes, dia] = dataIso.split('-').map(Number);
  const texto = `${dia} de ${NOMES[mes - 1]}`;
  return ano === anoDeHoje ? texto : `${texto} de ${ano}`;
}

const dias = (n) => (n === 1 ? '1 dia' : `${n} dias`);

/**
 * Monta { entrega, urgencia } de um pedido do painel.
 *   dias      quantos dias faltam até o prazo (0 = hoje, -2 = passou há 2)
 *   data      o prazo, 'AAAA-MM-DD'
 *   emAberto  true: o prazo é a VALIDADE do orçamento ("Vence amanhã")
 *             false: o prazo é a ENTREGA do pedido fechado ("Atrasado 2 dias")
 *   anoDeHoje para decidir se a data precisa do ano
 * urgencia é o que a tela pinta: 'atrasado' | 'proximo' | 'normal'.
 */
function textoDoPrazo({ dias: faltam, data, emAberto, anoDeHoje }) {
  if (emAberto) {
    if (faltam < 0) return { entrega: `Venceu há ${dias(-faltam)}`, urgencia: 'atrasado' };
    if (faltam === 0) return { entrega: 'Vence hoje', urgencia: 'proximo' };
    if (faltam === 1) return { entrega: 'Vence amanhã', urgencia: 'proximo' };
    return { entrega: `Vence em ${dataPorExtenso(data, anoDeHoje)}`, urgencia: 'normal' };
  }

  if (faltam < 0) return { entrega: `Atrasado ${dias(-faltam)}`, urgencia: 'atrasado' };
  if (faltam === 0) return { entrega: 'Hoje', urgencia: 'proximo' };
  if (faltam === 1) return { entrega: 'Amanhã', urgencia: 'proximo' };
  return { entrega: dataPorExtenso(data, anoDeHoje), urgencia: 'normal' };
}

module.exports = { textoDoPrazo, dataPorExtenso };
