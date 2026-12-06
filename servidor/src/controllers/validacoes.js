// Validações usadas pelos controllers de pedido, pagamento e ordem de serviço.
// Ficam num arquivo só para a mesma regra não ser escrita de dois jeitos.

// '7' → 7 ; 'abc', -1, 2.5 → null
function idValido(valor) {
  const n = Number(valor);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

// AAAA-MM-DD
function dataValida(valor) {
  return typeof valor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(valor) &&
    !Number.isNaN(new Date(`${valor}T00:00:00`).getTime());
}

function dataValidaOuVazia(valor) {
  return valor === undefined || valor === null || valor === '' || dataValida(valor);
}

// Hoje no formato AAAA-MM-DD, no horário do computador
function hoje() {
  return new Date().toLocaleDateString('sv-SE');
}

function textoOuVazio(valor) {
  return valor === undefined || valor === null || typeof valor === 'string';
}

// '' vira null, para gravar NULL no banco
function vazioParaNulo(valor) {
  return valor === '' || valor === undefined ? null : valor;
}

module.exports = { idValido, dataValida, dataValidaOuVazia, hoje, textoOuVazio, vazioParaNulo };
