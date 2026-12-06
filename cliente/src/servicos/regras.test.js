// Testes das regras de desconto. Rodam com o próprio Node, sem instalar nada:
//
//   npm test            (dentro da pasta cliente)
//
// Quando o backend copiar regras.js, copie estes testes junto: eles são o
// contrato de que tela e nota fiscal dão o mesmo número.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { regraQueVale, calcularLinha, validarRegras } from './regras.js';

const regras = [
  { minimo: 10, tipo: 'percentual', valor: 5 },
  { minimo: 50, tipo: 'percentual', valor: 10 },
  { minimo: 100, tipo: 'reais', valor: 600 },
];

test('pedido de 60 usa a regra de 50, não a de 10', () => {
  assert.equal(regraQueVale(regras, 60).minimo, 50);
});

test('a ordem das regras na lista não muda a escolha', () => {
  const embaralhadas = [regras[2], regras[0], regras[1]];
  assert.equal(regraQueVale(embaralhadas, 60).minimo, 50);
  assert.equal(regraQueVale(embaralhadas, 100).minimo, 100);
});

test('na quantidade exata do mínimo a regra já vale', () => {
  assert.equal(regraQueVale(regras, 10).minimo, 10);
  assert.equal(regraQueVale(regras, 9), null);
});

test('sem regra que sirva, não há desconto', () => {
  const linha = calcularLinha({ precoUnitario: 89.9, quantidade: 3, regras });
  assert.deepEqual(
    { subtotal: linha.subtotal, desconto: linha.desconto, total: linha.total, regra: linha.regra },
    { subtotal: 269.7, desconto: 0, total: 269.7, regra: null },
  );
});

test('desconto em por cento sobre o total da linha', () => {
  const linha = calcularLinha({ precoUnitario: 89.9, quantidade: 60, regras });
  assert.equal(linha.subtotal, 5394);
  assert.equal(linha.desconto, 539.4);
  assert.equal(linha.total, 4854.6);
});

test('desconto em reais é no total da linha, não por peça', () => {
  const linha = calcularLinha({ precoUnitario: 89.9, quantidade: 100, regras });
  assert.equal(linha.subtotal, 8990);
  assert.equal(linha.desconto, 600);
  assert.equal(linha.total, 8390);
  assert.equal(linha.limitado, false);
});

test('desconto em reais nunca deixa o total negativo', () => {
  const caras = [{ minimo: 1, tipo: 'reais', valor: 500 }];
  const linha = calcularLinha({ precoUnitario: 12, quantidade: 2, regras: caras });
  assert.equal(linha.desconto, 24);
  assert.equal(linha.total, 0);
  assert.equal(linha.limitado, true);
});

test('a conta em centavos não sofre com 0,1 + 0,2', () => {
  const linha = calcularLinha({ precoUnitario: 0.1, quantidade: 3, regras: [] });
  assert.equal(linha.total, 0.3);
});

test('por cento quebrado arredonda para o centavo mais próximo', () => {
  const linha = calcularLinha({
    precoUnitario: 33.33,
    quantidade: 1,
    regras: [{ minimo: 1, tipo: 'percentual', valor: 12.5 }],
  });
  // 3333 centavos × 12,5% = 416,625 → 417 centavos
  assert.equal(linha.desconto, 4.17);
  assert.equal(linha.total, 29.16);
});

test('quantidade quebrada ou negativa é recusada', () => {
  assert.throws(() => calcularLinha({ precoUnitario: 10, quantidade: 1.5, regras }));
  assert.throws(() => calcularLinha({ precoUnitario: 10, quantidade: -1, regras }));
});

test('validarRegras aponta mínimo repetido, zero e por cento acima de 100', () => {
  const problemas = validarRegras([
    { minimo: 10, tipo: 'percentual', valor: 5 },
    { minimo: 10, tipo: 'reais', valor: 50 },
    { minimo: 0, tipo: 'reais', valor: 50 },
    { minimo: 20, tipo: 'percentual', valor: 150 },
    { minimo: 30, tipo: 'reais', valor: 0 },
  ]);
  assert.equal(problemas.length, 4);
  assert.match(problemas[0], /já existe outra regra a partir de 10/);
});

test('validarRegras aceita uma tabela correta', () => {
  assert.deepEqual(validarRegras(regras), []);
});
