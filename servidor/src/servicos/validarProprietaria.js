// Validação do que a área da proprietária grava. Sem banco: testável.
// Cada função devolve { erro } com frases para a tela (RNF-08), ou os dados
// já limpos para gravar. A tela valida também, mas a tela não é garantia:
// qualquer um pode chamar a API direto.
const { validarRegras } = require('./regras');

// Os mesmos valores dos ENUM do banco (migrações 001 e 002).
const TIPOS_DE_TABELA = ['Varejo', 'Atacado', 'Promocional'];
const SITUACOES_DE_TABELA = ['Ativa', 'Inativa'];
const TIPOS_DE_UNIDADE = ['Loja', 'Fábrica', 'Site'];
const TIPOS_DE_ALMOXARIFADO = ['Próprio', 'Externo', 'De filial'];

const PRECO_MAXIMO = 99999999.99; // DECIMAL(10,2)

const texto = (valor) => (typeof valor === 'string' ? valor.trim() : '');

/** 'AAAA-MM-DD' de um dia que existe (2026-02-30 não passa). */
function dataValida(valor) {
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const data = new Date(`${valor}T00:00:00Z`);
  return !Number.isNaN(data.getTime()) && data.toISOString().slice(0, 10) === valor;
}

/**
 * Até 2 casas decimais. O banco guarda DECIMAL(10,2): 12,345% seria gravado
 * como 12,35 e a conta do servidor deixaria de bater com a da tela.
 */
const duasCasas = (n) => Math.abs(Math.round(n * 100) - n * 100) < 1e-6;

function validarTabela(corpo) {
  const problemas = [];
  const tabela = corpo && typeof corpo === 'object' ? corpo : {};

  const nome = texto(tabela.nome);
  if (!nome) problemas.push('Dê um nome à tabela.');
  else if (nome.length > 50) problemas.push('O nome da tabela pode ter até 50 letras.');

  if (!TIPOS_DE_TABELA.includes(tabela.tipo)) {
    problemas.push(`O tipo da tabela precisa ser ${TIPOS_DE_TABELA.join(', ')}.`);
  }
  if (!SITUACOES_DE_TABELA.includes(tabela.situacao)) {
    problemas.push('A situação da tabela precisa ser Ativa ou Inativa.');
  }

  if (!dataValida(tabela.inicio)) problemas.push('Informe a partir de quando a tabela vale.');
  const fim = tabela.fim === '' || tabela.fim === undefined ? null : tabela.fim;
  if (fim !== null && !dataValida(fim)) problemas.push('A data de fim não é uma data válida.');
  if (dataValida(tabela.inicio) && fim && dataValida(fim) && fim < tabela.inicio) {
    problemas.push('A data de fim está antes da data de início.');
  }

  const precos = Array.isArray(tabela.precos) ? tabela.precos : null;
  if (!precos) problemas.push('A lista de preços não veio.');
  const codigosVistos = new Set();
  (precos ?? []).forEach((item) => {
    const nomeDoItem = item?.produto || `produto ${item?.codigo}`;
    if (!Number.isInteger(item?.codigo) || item.codigo < 1) {
      problemas.push(`Preço de ${nomeDoItem}: o código do produto é inválido.`);
    } else if (codigosVistos.has(item.codigo)) {
      problemas.push(`O produto ${nomeDoItem} aparece duas vezes na tabela.`);
    } else {
      codigosVistos.add(item.codigo);
    }
    if (!Number.isFinite(item?.preco) || item.preco < 0 || item.preco > PRECO_MAXIMO) {
      problemas.push(`Preço de ${nomeDoItem}: informe um valor, zero ou maior.`);
    } else if (!duasCasas(item.preco)) {
      problemas.push(`Preço de ${nomeDoItem}: use no máximo dois números depois da vírgula.`);
    }
  });

  const regras = Array.isArray(tabela.regras) ? tabela.regras : null;
  if (!regras) problemas.push('A lista de regras de desconto não veio.');
  // A mesma validação da tela (cópia de regras.js), mais as casas decimais.
  problemas.push(...validarRegras(regras ?? []));
  (regras ?? []).forEach((regra, posicao) => {
    if (Number.isFinite(regra?.valor) && !duasCasas(regra.valor)) {
      problemas.push(`Regra ${posicao + 1}: use no máximo dois números depois da vírgula.`);
    }
  });

  if (problemas.length > 0) return { erro: problemas.join(' ') };

  return {
    tabela: {
      nome,
      tipo: tabela.tipo,
      situacao: tabela.situacao,
      inicio: tabela.inicio,
      fim,
      precos: precos.map(({ codigo, preco }) => ({ codigo, preco })),
      regras: regras.map(({ id, minimo, tipo, valor }) => ({
        id: Number.isInteger(id) ? id : undefined,
        minimo,
        tipo,
        valor,
      })),
    },
  };
}

function validarUnidade(corpo) {
  const unidade = corpo && typeof corpo === 'object' ? corpo : {};
  const nome = texto(unidade.nome);
  const cidade = texto(unidade.cidade);

  if (!nome) return { erro: 'Dê um nome à unidade.' };
  if (nome.length > 50) return { erro: 'O nome da unidade pode ter até 50 letras.' };
  if (!TIPOS_DE_UNIDADE.includes(unidade.tipo)) {
    return { erro: `O tipo da unidade precisa ser ${TIPOS_DE_UNIDADE.join(', ')}.` };
  }
  if (typeof unidade.ativa !== 'boolean') return { erro: 'Diga se a unidade está ativa.' };
  if (cidade.length > 50) return { erro: 'O nome da cidade pode ter até 50 letras.' };

  return { unidade: { nome, tipo: unidade.tipo, ativa: unidade.ativa, cidade } };
}

function validarAlmoxarifado(corpo) {
  const almoxarifado = corpo && typeof corpo === 'object' ? corpo : {};
  const nome = texto(almoxarifado.nome);
  const descricao = texto(almoxarifado.descricao);

  if (!nome) return { erro: 'Dê um nome ao almoxarifado.' };
  if (nome.length > 50) return { erro: 'O nome do almoxarifado pode ter até 50 letras.' };
  if (descricao.length > 100) return { erro: 'A descrição pode ter até 100 letras.' };
  if (!TIPOS_DE_ALMOXARIFADO.includes(almoxarifado.tipo)) {
    return { erro: `O tipo do almoxarifado precisa ser ${TIPOS_DE_ALMOXARIFADO.join(', ')}.` };
  }

  return { almoxarifado: { nome, descricao: descricao || null, tipo: almoxarifado.tipo } };
}

/** Id de rota (/unidades/:id): inteiro positivo, ou null. */
function idDaRota(valor) {
  return /^[1-9]\d{0,9}$/.test(String(valor)) ? Number(valor) : null;
}

module.exports = {
  TIPOS_DE_TABELA,
  SITUACOES_DE_TABELA,
  TIPOS_DE_UNIDADE,
  TIPOS_DE_ALMOXARIFADO,
  dataValida,
  validarTabela,
  validarUnidade,
  validarAlmoxarifado,
  idDaRota,
};
