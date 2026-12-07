// Meses e períodos dos gráficos da proprietária. Sem banco: dá para testar
// sozinho (test/periodo.test.js).
//
// Um mês é sempre o texto 'AAAA-MM'. Para somar e comparar, ele vira um
// número (ano * 12 + mês - 1): números não dão loop infinito por erro de
// formato, texto dá.

// 'AAAA-MM' exato: o valor vira data numa consulta, então nada além disso
// passa. O ano fica numa faixa plausível para a empresa.
const MES_VALIDO = /^(20\d{2})-(0[1-9]|1[0-2])$/;

// A tela oferece no máximo 24 meses. 36 dá folga sem deixar alguém pedir
// cinquenta anos de gráfico.
const MAXIMO_DE_MESES = 36;

// Teto de voltas do laço que monta os meses, independente da validação:
// se um dia alguém chamar mesesEntre sem validar antes, ele para aqui.
const TETO_DE_ITERACOES = 600;

const NOMES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];
const ABREVIADOS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const paraNumero = (mes) => {
  const [ano, numeroDoMes] = mes.split('-').map(Number);
  return ano * 12 + numeroDoMes - 1;
};
const paraMes = (numero) =>
  `${Math.floor(numero / 12)}-${String((numero % 12) + 1).padStart(2, '0')}`;

/** true se o texto é exatamente um mês 'AAAA-MM'. */
function mesValido(texto) {
  return typeof texto === 'string' && MES_VALIDO.test(texto);
}

/**
 * Confere o período que veio da tela (?de=...&ate=...).
 * Devolve { erro } com a frase para a tela, ou { de, ate } quando está certo.
 * req.query pode trazer lista (?de=a&de=b) ou nada: os dois são recusados.
 */
function validarPeriodo(de, ate) {
  if (!mesValido(de) || !mesValido(ate)) {
    return { erro: 'Informe o período no formato AAAA-MM, por exemplo 2026-03.' };
  }
  if (de > ate) {
    return { erro: 'O mês do início vem depois do mês do fim.' };
  }
  if (paraNumero(ate) - paraNumero(de) + 1 > MAXIMO_DE_MESES) {
    return { erro: `Escolha um período de até ${MAXIMO_DE_MESES} meses.` };
  }
  return { de, ate };
}

/**
 * Todos os meses de "de" até "ate", os dois inclusos, montados no código e
 * não a partir do que a consulta devolveu: mês sem venda não aparece no
 * GROUP BY, e o gráfico ligaria setembro a novembro como se outubro não
 * existisse. Intervalo invertido devolve lista vazia.
 */
function mesesEntre(de, ate) {
  const meses = [];
  const fim = paraNumero(ate);
  for (let n = paraNumero(de); n <= fim && meses.length < TETO_DE_ITERACOES; n += 1) {
    meses.push(paraMes(n));
  }
  return meses;
}

/** '2026-03' → '2026-04-01': limite final de uma consulta (DataPedido < isto). */
function inicioDoMesSeguinte(mes) {
  return `${paraMes(paraNumero(mes) + 1)}-01`;
}

/** '2026-03' → '2026-02'. */
function mesAnterior(mes) {
  return paraMes(paraNumero(mes) - 1);
}

/** '2026-03' → 'março de 2026'. */
function porExtenso(mes) {
  const [ano, numeroDoMes] = mes.split('-').map(Number);
  return `${NOMES[numeroDoMes - 1]} de ${ano}`;
}

/** '2026-03' → 'março'. */
function nomeDoMes(mes) {
  return NOMES[Number(mes.split('-')[1]) - 1];
}

/**
 * Os rótulos que o gráfico usa, no formato de cliente/src/dados/superAdmin.js:
 *   mesesChave       ['2025-12', '2026-01']
 *   meses            ['dez', 'jan']                    (eixo)
 *   mesesPorExtenso  ['dezembro de 2025', 'janeiro de 2026']  (dica e tabela)
 * O ano aparece no primeiro mês e sempre que ele muda.
 */
function rotulosDosMeses(mesesChave) {
  return {
    mesesChave,
    meses: mesesChave.map((mes) => ABREVIADOS[Number(mes.split('-')[1]) - 1]),
    mesesPorExtenso: mesesChave.map((mes, i) =>
      i === 0 || mes.slice(0, 4) !== mesesChave[i - 1].slice(0, 4) ? porExtenso(mes) : nomeDoMes(mes),
    ),
  };
}

/**
 * Alinha o resultado de um GROUP BY aos meses montados no código.
 *   linhas  [{ serie, mes: 'AAAA-MM', valor }]  (o que o banco devolveu)
 *   series  [{ chave, nome }]                   (na ordem em que aparecem)
 * Devolve [{ nome, valores }] com um valor por mês, na ordem de mesesChave;
 * mês que não veio do banco vale 0. Linha de série ou mês fora da lista é
 * ignorada.
 */
function alinharSeries(mesesChave, series, linhas) {
  const posicaoDoMes = new Map(mesesChave.map((mes, i) => [mes, i]));
  const valoresPorSerie = new Map(series.map((serie) => [serie.chave, mesesChave.map(() => 0)]));

  for (const linha of linhas) {
    const valores = valoresPorSerie.get(linha.serie);
    const posicao = posicaoDoMes.get(linha.mes);
    if (valores && posicao !== undefined) {
      valores[posicao] += Number(linha.valor) || 0;
    }
  }

  return series.map((serie) => ({
    nome: serie.nome,
    // Soma em reais pode acumular 0,1 + 0,2: arredonda ao centavo no fim.
    valores: valoresPorSerie.get(serie.chave).map((v) => Math.round(v * 100) / 100),
  }));
}

/** O mês de hoje no fuso da empresa, como 'AAAA-MM-DD'. */
function hojeNaEmpresa(agora = new Date()) {
  // sv-SE escreve a data como AAAA-MM-DD. O fuso é fixo: no servidor da AWS
  // o relógio costuma estar em UTC, e às 22h de Brasília já seria amanhã.
  return agora.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
}

/** O último mês que já fechou (o anterior ao de hoje), como 'AAAA-MM'. */
function ultimoMesFechado(hoje = hojeNaEmpresa()) {
  return mesAnterior(hoje.slice(0, 7));
}

module.exports = {
  MAXIMO_DE_MESES,
  TETO_DE_ITERACOES,
  mesValido,
  validarPeriodo,
  mesesEntre,
  inicioDoMesSeguinte,
  mesAnterior,
  porExtenso,
  nomeDoMes,
  rotulosDosMeses,
  alinharSeries,
  hojeNaEmpresa,
  ultimoMesFechado,
};
