// Meses dos gráficos e validação do período (?de=&ate=). Rode: npm test
const { test } = require('node:test');
const assert = require('node:assert/strict');

const p = require('../src/servicos/periodo');

test('mesesEntre: vira o ano sem pular nem repetir mês', () => {
  assert.deepEqual(p.mesesEntre('2025-11', '2026-02'), ['2025-11', '2025-12', '2026-01', '2026-02']);
});

test('mesesEntre: mês único', () => {
  assert.deepEqual(p.mesesEntre('2026-03', '2026-03'), ['2026-03']);
});

test('mesesEntre: intervalo invertido devolve vazio (e termina)', () => {
  assert.deepEqual(p.mesesEntre('2026-05', '2026-01'), []);
});

test('mesesEntre: o teto de iterações segura um intervalo absurdo mesmo sem validação', () => {
  assert.equal(p.mesesEntre('2000-01', '2099-12').length, p.TETO_DE_ITERACOES);
});

test('rotulosDosMeses: abreviação no eixo, ano no primeiro mês e quando o ano muda', () => {
  const r = p.rotulosDosMeses(['2025-11', '2025-12', '2026-01', '2026-02']);
  assert.deepEqual(r.meses, ['nov', 'dez', 'jan', 'fev']);
  assert.deepEqual(r.mesesPorExtenso, ['novembro de 2025', 'dezembro', 'janeiro de 2026', 'fevereiro']);
  assert.deepEqual(r.mesesChave, ['2025-11', '2025-12', '2026-01', '2026-02']);
});

test('alinharSeries: mês sem venda no meio vira zero, sem sumir da lista', () => {
  const meses = ['2026-09', '2026-10', '2026-11'];
  // Outubro não veio do GROUP BY (ninguém vendeu): é o caso que quebrava o gráfico.
  const linhas = [
    { serie: 1, mes: '2026-09', valor: 100 },
    { serie: 1, mes: '2026-11', valor: 300 },
    { serie: 2, mes: '2026-11', valor: 50 },
  ];
  const resultado = p.alinharSeries(meses, [{ chave: 1, nome: 'Loja 02' }, { chave: 2, nome: 'Loja 28' }], linhas);
  assert.deepEqual(resultado, [
    { nome: 'Loja 02', valores: [100, 0, 300] },
    { nome: 'Loja 28', valores: [0, 0, 50] },
  ]);
});

test('alinharSeries: série sem nenhuma venda sai toda em zero; série null ("Sem unidade") funciona', () => {
  const meses = ['2026-01', '2026-02'];
  const resultado = p.alinharSeries(
    meses,
    [{ chave: 3, nome: 'Fábrica' }, { chave: null, nome: 'Sem unidade' }],
    [{ serie: null, mes: '2026-02', valor: '10.10' }, { serie: null, mes: '2026-02', valor: '0.20' }],
  );
  assert.deepEqual(resultado, [
    { nome: 'Fábrica', valores: [0, 0] },
    { nome: 'Sem unidade', valores: [0, 10.3] }, // 10,10 + 0,20 sem 10.299999...
  ]);
});

test('alinharSeries: linha de mês ou série fora da lista é ignorada', () => {
  const resultado = p.alinharSeries(['2026-01'], [{ chave: 1, nome: 'A' }], [
    { serie: 1, mes: '2025-12', valor: 999 },
    { serie: 9, mes: '2026-01', valor: 999 },
  ]);
  assert.deepEqual(resultado, [{ nome: 'A', valores: [0] }]);
});

test('validarPeriodo: aceita AAAA-MM exato', () => {
  assert.deepEqual(p.validarPeriodo('2026-03', '2026-08'), { de: '2026-03', ate: '2026-08' });
});

test('validarPeriodo: recusa tudo que não é AAAA-MM exato', () => {
  const ruins = [
    ['2026-3', '2026-08'], ['2026-13', '2026-12'], ['2026-00', '2026-01'],
    [' 2026-01', '2026-02'], ['2026-01 ', '2026-02'], ['2026-01-01', '2026-02'],
    ["2026-01' OR 1=1 --", '2026-02'], ['1999-12', '2026-01'], ['abcd-ef', '2026-01'],
    [undefined, '2026-01'], ['2026-01', undefined], [['2026-01', '2026-02'], '2026-03'],
    [202601, '2026-02'], [null, null],
  ];
  for (const [de, ate] of ruins) {
    assert.ok(p.validarPeriodo(de, ate).erro, `deveria recusar ${JSON.stringify([de, ate])}`);
  }
});

test('validarPeriodo: recusa intervalo invertido e longo demais', () => {
  assert.match(p.validarPeriodo('2026-05', '2026-01').erro, /depois/);
  assert.ok(p.validarPeriodo('2023-01', '2026-01').erro); // 37 meses
  assert.deepEqual(p.validarPeriodo('2023-02', '2026-01'), { de: '2023-02', ate: '2026-01' }); // 36
});

test('ultimoMesFechado e mesAnterior viram o ano', () => {
  assert.equal(p.ultimoMesFechado('2026-01-15'), '2025-12');
  assert.equal(p.ultimoMesFechado('2026-12-06'), '2026-11');
  assert.equal(p.mesAnterior('2026-01'), '2025-12');
  assert.equal(p.inicioDoMesSeguinte('2025-12'), '2026-01-01');
});

test('hojeNaEmpresa usa o fuso de Brasília, não o do servidor', () => {
  // 02:30 UTC do dia 7 ainda é dia 6 em Brasília (UTC-3).
  assert.equal(p.hojeNaEmpresa(new Date('2026-12-07T02:30:00Z')), '2026-12-06');
});
