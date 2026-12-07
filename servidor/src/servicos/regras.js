// =============================================================================
// CÓPIA de cliente/src/servicos/regras.js para o backend (CommonJS).
//
// A lógica abaixo é a MESMA do front, linha por linha: só "export" virou
// module.exports no fim. Se mudar lá, mude aqui. O teste
// test/regras-paridade.test.js roda as duas cópias lado a lado e falha se
// elas derem resultados diferentes.
// =============================================================================

// =============================================================================
// Regras de desconto das tabelas de preço.
//
// ESTE ARQUIVO É A REFERÊNCIA DA CONTA. O backend precisa repetir exatamente
// esta lógica ao gravar o pedido: se as duas divergirem, o cliente vê um
// preço na tela e outro na nota. Ao escrever o backend, copie estas funções
// (o código é JavaScript puro, sem React e sem import), não reescreva do zero.
// Os testes em regras.test.js valem para as duas cópias.
//
// Formato da regra, nas palavras da proprietária:
//   "a partir de N unidades, desconta X por cento OU X reais no total da linha"
//
//   { minimo: 50, tipo: 'percentual', valor: 10 }   a partir de 50, 10% na linha
//   { minimo: 100, tipo: 'reais', valor: 600 }      a partir de 100, R$ 600 na linha
//
// As três regras que não podem quebrar:
//   1. Quando mais de uma regra serve, vale a de MAIOR quantidade mínima.
//      Regras de 10, 50 e 100: um pedido de 60 usa a de 50.
//   2. Desconto em reais nunca passa do valor da linha. Sem isso o total fica
//      negativo e o pedido vira crédito para o cliente.
//   3. A conta é feita em centavos (números inteiros). Com reais quebrados,
//      0,1 + 0,2 dá 0,30000000000000004 e uma hora a nota sai um centavo
//      diferente da tela.
// =============================================================================

const TIPOS_DE_DESCONTO = {
  percentual: 'percentual',
  reais: 'reais',
};

/** 12.5 (reais) vira 1250 (centavos). Arredonda para o centavo mais próximo. */
function paraCentavos(reais) {
  return Math.round(Number(reais) * 100);
}

/**
 * Escolhe a regra que vale para a quantidade pedida: entre as que servem
 * (quantidade >= minimo), a de MAIOR mínimo. Devolve null se nenhuma serve.
 *
 * Empate (duas regras com o mesmo mínimo) não deveria existir, porque
 * validarRegras() recusa. Se chegar assim mesmo, vale a primeira da lista,
 * para o resultado nunca depender de sorte.
 */
function regraQueVale(regras, quantidade) {
  let escolhida = null;

  for (const regra of regras ?? []) {
    const serve = quantidade >= regra.minimo;
    const maiorQueAEscolhida = escolhida === null || regra.minimo > escolhida.minimo;
    if (serve && maiorQueAEscolhida) {
      escolhida = regra;
    }
  }

  return escolhida;
}

/**
 * Calcula uma linha do pedido.
 *
 *   calcularLinha({ precoUnitario: 89.9, quantidade: 60, regras })
 *   → { subtotal: 5394, desconto: 539.4, total: 4854.6, regra: {...}, limitado: false }
 *
 * subtotal, desconto e total saem em reais, já arredondados ao centavo.
 * limitado = true quando o desconto em reais passava do valor da linha e foi
 * cortado (regra 2). A tela usa isso para avisar a proprietária.
 */
function calcularLinha({ precoUnitario, quantidade, regras }) {
  if (!Number.isInteger(quantidade) || quantidade < 0) {
    throw new Error('A quantidade precisa ser um número inteiro, zero ou maior.');
  }
  if (!Number.isFinite(Number(precoUnitario)) || Number(precoUnitario) < 0) {
    throw new Error('O preço precisa ser um número, zero ou maior.');
  }

  // Multiplica centavos por quantidade: inteiro vezes inteiro, conta exata.
  const subtotalCentavos = paraCentavos(precoUnitario) * quantidade;
  const regra = regraQueVale(regras, quantidade);

  let descontoCentavos = 0;
  if (regra && regra.tipo === TIPOS_DE_DESCONTO.percentual) {
    descontoCentavos = Math.round((subtotalCentavos * regra.valor) / 100);
  } else if (regra && regra.tipo === TIPOS_DE_DESCONTO.reais) {
    descontoCentavos = paraCentavos(regra.valor);
  }

  // Regra 2: o desconto nunca passa do valor da linha (nem fica negativo).
  const limitado = descontoCentavos > subtotalCentavos;
  descontoCentavos = Math.min(Math.max(descontoCentavos, 0), subtotalCentavos);

  return {
    subtotal: subtotalCentavos / 100,
    desconto: descontoCentavos / 100,
    total: (subtotalCentavos - descontoCentavos) / 100,
    regra,
    limitado,
  };
}

/**
 * Confere as regras de uma tabela antes de salvar. Devolve uma lista de
 * frases para mostrar na tela; lista vazia quer dizer que está tudo certo.
 * As frases são escritas para a proprietária ler (RNF-08), não como código.
 */
function validarRegras(regras) {
  const problemas = [];
  const minimosVistos = new Set();

  (regras ?? []).forEach((regra, posicao) => {
    const nome = `Regra ${posicao + 1}`;

    if (!Number.isInteger(regra.minimo) || regra.minimo < 1) {
      problemas.push(`${nome}: a quantidade mínima precisa ser um número inteiro, de 1 para cima.`);
    } else if (minimosVistos.has(regra.minimo)) {
      problemas.push(
        `${nome}: já existe outra regra a partir de ${regra.minimo} unidades. Deixe só uma.`,
      );
    } else {
      minimosVistos.add(regra.minimo);
    }

    if (regra.tipo !== TIPOS_DE_DESCONTO.percentual && regra.tipo !== TIPOS_DE_DESCONTO.reais) {
      problemas.push(`${nome}: escolha se o desconto é em por cento ou em reais.`);
    }

    if (!Number.isFinite(regra.valor) || regra.valor <= 0) {
      problemas.push(`${nome}: o desconto precisa ser maior que zero.`);
    } else if (regra.tipo === TIPOS_DE_DESCONTO.percentual && regra.valor > 100) {
      problemas.push(`${nome}: o desconto em por cento não pode passar de 100%.`);
    }
  });

  return problemas;
}

module.exports = {
  TIPOS_DE_DESCONTO,
  paraCentavos,
  regraQueVale,
  calcularLinha,
  validarRegras,
};
