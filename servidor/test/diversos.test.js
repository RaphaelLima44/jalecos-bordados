// Prazo do painel, validação da proprietária, paridade das regras de
// desconto com o front e o tempo do login. Rode: npm test
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const { textoDoPrazo } = require('../src/servicos/prazo');
const validar = require('../src/servicos/validarProprietaria');
const regrasServidor = require('../src/servicos/regras');
const senhas = require('../src/servicos/senhas');

/* ---------- texto do prazo ---------- */

test('prazo do pedido fechado: atrasado, hoje, amanhã, data', () => {
  const base = { emAberto: false, anoDeHoje: 2026, data: '2026-10-28' };
  assert.deepEqual(textoDoPrazo({ ...base, dias: -2 }), { entrega: 'Atrasado 2 dias', urgencia: 'atrasado' });
  assert.deepEqual(textoDoPrazo({ ...base, dias: -1 }), { entrega: 'Atrasado 1 dia', urgencia: 'atrasado' });
  assert.deepEqual(textoDoPrazo({ ...base, dias: 0 }), { entrega: 'Hoje', urgencia: 'proximo' });
  assert.deepEqual(textoDoPrazo({ ...base, dias: 1 }), { entrega: 'Amanhã', urgencia: 'proximo' });
  assert.deepEqual(textoDoPrazo({ ...base, dias: 5 }), { entrega: '28 de outubro', urgencia: 'normal' });
  assert.equal(textoDoPrazo({ ...base, dias: 5, data: '2027-01-03' }).entrega, '3 de janeiro de 2027');
});

test('prazo do orçamento em aberto fala da validade', () => {
  const base = { emAberto: true, anoDeHoje: 2026, data: '2026-10-28' };
  assert.equal(textoDoPrazo({ ...base, dias: 1 }).entrega, 'Vence amanhã');
  assert.equal(textoDoPrazo({ ...base, dias: 0 }).entrega, 'Vence hoje');
  assert.deepEqual(textoDoPrazo({ ...base, dias: -3 }), { entrega: 'Venceu há 3 dias', urgencia: 'atrasado' });
  assert.equal(textoDoPrazo({ ...base, dias: 9 }).entrega, 'Vence em 28 de outubro');
});

/* ---------- validação da tabela de preço ---------- */

const tabelaBoa = () => ({
  nome: ' Atacado 2027 ', tipo: 'Atacado', situacao: 'Inativa', inicio: '2027-01-01', fim: '',
  precos: [{ codigo: 1, produto: 'Jaleco', preco: 79.9 }],
  regras: [{ id: 4, minimo: 10, tipo: 'percentual', valor: 5 }, { minimo: 50, tipo: 'reais', valor: 600 }],
});

test('validarTabela: aceita e limpa (nome sem espaços, fim vazio vira null, sem campo extra)', () => {
  const { tabela, erro } = validar.validarTabela(tabelaBoa());
  assert.equal(erro, undefined);
  assert.equal(tabela.nome, 'Atacado 2027');
  assert.equal(tabela.fim, null);
  assert.deepEqual(tabela.precos, [{ codigo: 1, preco: 79.9 }]);
  assert.equal(tabela.regras[0].id, 4);
  assert.equal(tabela.regras[1].id, undefined);
});

test('validarTabela: recusa o que o banco recusaria ou gravaria diferente', () => {
  const casos = [
    (t) => { t.situacao = 'Encerrada'; },          // palavra velha
    (t) => { t.tipo = 'atacado'; },
    (t) => { t.inicio = '2027-02-30'; },           // dia que não existe
    (t) => { t.fim = '2026-12-31'; },              // antes do início
    (t) => { t.precos[0].preco = 10.999; },        // 3 casas
    (t) => { t.precos.push({ codigo: 1, preco: 1 }); }, // produto repetido
    (t) => { t.regras[0].valor = 12.345; },        // DECIMAL(10,2) arredondaria
    (t) => { t.regras[1].minimo = 10; },           // mesma faixa (regra de regras.js)
    (t) => { t.regras[0].valor = 101; },           // mais de 100%
    (t) => { delete t.regras; },
  ];
  for (const estragar of casos) {
    const t = tabelaBoa();
    estragar(t);
    assert.ok(validar.validarTabela(t).erro, `deveria recusar: ${estragar}`);
  }
});

test('validarUnidade e validarAlmoxarifado aceitam exatamente o que as telas mandam', () => {
  assert.ok(validar.validarUnidade({ nome: 'Site', tipo: 'Site', cidade: '', ativa: true }).unidade);
  assert.ok(validar.validarUnidade({ nome: 'X', tipo: 'Depósito', cidade: '', ativa: true }).erro);
  for (const tipo of ['Próprio', 'Externo', 'De filial']) {
    assert.ok(validar.validarAlmoxarifado({ nome: 'A', descricao: '', tipo }).almoxarifado);
  }
  assert.ok(validar.validarAlmoxarifado({ nome: 'A', descricao: '', tipo: true }).erro);
});

test('idDaRota: só inteiro positivo', () => {
  assert.equal(validar.idDaRota('12'), 12);
  for (const ruim of ['0', '-1', '1.5', '1e3', 'abc', '12abc', '']) assert.equal(validar.idDaRota(ruim), null);
});

/* ---------- paridade: a cópia do servidor dá o mesmo que o front ---------- */

test('regras.js do servidor dá resultado idêntico ao do front', async () => {
  const caminho = path.join(__dirname, '..', '..', 'cliente', 'src', 'servicos', 'regras.js');
  const front = await import(pathToFileURL(caminho).href);

  const conjuntos = [
    [],
    [{ minimo: 10, tipo: 'percentual', valor: 5 }, { minimo: 50, tipo: 'percentual', valor: 10 }, { minimo: 100, tipo: 'reais', valor: 600 }],
    [{ minimo: 3, tipo: 'reais', valor: 20 }],
    [{ minimo: 1, tipo: 'percentual', valor: 12.5 }, { minimo: 1, tipo: 'reais', valor: 5 }],
    [{ minimo: 2, tipo: 'reais', valor: 5000 }],
  ];
  const precos = [0, 0.1, 9.9, 33.33, 79.9, 139.9, 1234.56];
  const quantidades = [0, 1, 2, 3, 9, 10, 49, 50, 60, 99, 100, 101, 1000];

  let comparados = 0;
  for (const regras of conjuntos) {
    for (const precoUnitario of precos) {
      for (const quantidade of quantidades) {
        const entrada = { precoUnitario, quantidade, regras };
        assert.deepEqual(regrasServidor.calcularLinha(entrada), front.calcularLinha(entrada));
        comparados += 1;
      }
    }
    assert.deepEqual(regrasServidor.validarRegras(regras), front.validarRegras(regras));
  }
  assert.equal(comparados, conjuntos.length * precos.length * quantidades.length);
});

/* ---------- tempo do login ---------- */

async function mediana(vezes, fazer) {
  const tempos = [];
  for (let i = 0; i < vezes; i += 1) {
    const inicio = process.hrtime.bigint();
    await fazer();
    tempos.push(Number(process.hrtime.bigint() - inicio) / 1e6);
  }
  tempos.sort((a, b) => a - b);
  return tempos[Math.floor(tempos.length / 2)];
}

test('o hash descartável é um hash bcrypt de verdade, de 12 rodadas', () => {
  const hash = senhas.prepararHashDescartavel();
  assert.match(hash, /^\$2b\$12\$.{53}$/);
  assert.equal(senhas.precisaRefazer(hash), false);
});

test('login inexistente e senha errada demoram parecido (sem ataque de tempo)', async () => {
  senhas.prepararHashDescartavel();
  const hashReal = await senhas.gerarHash('senha-certa-123');

  const inexistente = await mediana(5, () => senhas.conferirSenha('chute', null));
  const senhaErrada = await mediana(5, () => senhas.conferirSenha('chute', hashReal));
  console.log(`  login inexistente: ${inexistente.toFixed(0)} ms · senha errada: ${senhaErrada.toFixed(0)} ms`);

  assert.ok(inexistente > 50, `o caminho do login inexistente foi rápido demais (${inexistente} ms): o hash descartável não está sendo conferido`);
  const razao = inexistente / senhaErrada;
  assert.ok(razao > 0.7 && razao < 1.4, `diferença grande demais: ${inexistente} ms x ${senhaErrada} ms`);
  assert.equal(await senhas.conferirSenha('senha-certa-123', null), false); // nunca entra
  assert.equal(await senhas.conferirSenha('senha-certa-123', hashReal), true);
});

test('hash de menos rodadas (dados de exemplo) é marcado para refazer', () => {
  const hashDosExemplos = '$2b$10$1I6AO9dSyD8pyvutTEnbMuAe9yRVwwkTFyL1ZxkoJw75o/TLN8Uo2';
  assert.equal(senhas.precisaRefazer(hashDosExemplos), true);
});
