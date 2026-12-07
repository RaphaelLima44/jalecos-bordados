// Cookie da sessão e os três middlewares de acesso, sem banco. Rode: npm test
const { test } = require('node:test');
const assert = require('node:assert/strict');

const { lerCookie, hashDoToken, NOME_DO_COOKIE } = require('../src/servicos/sessao');
const { criarExigirLogin, exigirProprietaria, exigirPermissao } = require('../src/middlewares/acesso');

/* ---------- leitura do cookie ---------- */

test('lerCookie: acha pelo nome exato', () => {
  assert.equal(lerCookie('jb_sessao=abc', 'jb_sessao'), 'abc');
  assert.equal(lerCookie('tema=escuro; jb_sessao=abc; outro=1', 'jb_sessao'), 'abc');
});

test('lerCookie: cookie de nome PARECIDO não é confundido', () => {
  assert.equal(lerCookie('jb_sessao_antiga=velho; jb_sessao=novo', 'jb_sessao'), 'novo');
  assert.equal(lerCookie('xjb_sessao=intruso', 'jb_sessao'), null);
  assert.equal(lerCookie('jb_sessao_antiga=velho', 'jb_sessao'), null);
  assert.equal(lerCookie('jb_sess=curto', 'jb_sessao'), null);
});

test('lerCookie: valor com "=" dentro, espaços e codificação', () => {
  assert.equal(lerCookie('jb_sessao=a=b==', 'jb_sessao'), 'a=b==');
  assert.equal(lerCookie('  jb_sessao =  abc  ', 'jb_sessao'), 'abc');
  assert.equal(lerCookie('jb_sessao=a%20b', 'jb_sessao'), 'a b');
  assert.equal(lerCookie('jb_sessao=%E0%A4%A', 'jb_sessao'), null); // codificação quebrada
});

test('lerCookie: sem cabeçalho, vazio ou parte sem "="', () => {
  assert.equal(lerCookie(undefined, 'jb_sessao'), null);
  assert.equal(lerCookie('', 'jb_sessao'), null);
  assert.equal(lerCookie('jb_sessao; tema=x', 'jb_sessao'), null);
});

/* ---------- imitação de req/res do Express ---------- */

function chamar(middleware, req) {
  return new Promise((resolve) => {
    const res = {
      statusCode: 200,
      limpou: false,
      status(codigo) { this.statusCode = codigo; return this; },
      json(corpo) { resolve({ resultado: 'respondeu', status: this.statusCode, corpo, res: this }); return this; },
      clearCookie() { this.limpou = true; return this; },
    };
    const next = (erro) => resolve({ resultado: erro ? 'erro' : 'passou', erro, res });
    middleware(req, res, next);
  });
}

const proprietaria = { id: 1, admin: true, permissoes: [] };
const vendedora = { id: 2, admin: false, permissoes: ['estornar_pagamento'] };

/* ---------- exigirLogin ---------- */

test('exigirLogin: sem cookie responde 401 e nem consulta o banco', async () => {
  let consultou = false;
  const exigirLogin = criarExigirLogin(async () => { consultou = true; return proprietaria; });
  const r = await chamar(exigirLogin, { headers: {} });
  assert.equal(r.status, 401);
  assert.equal(consultou, false);
});

test('exigirLogin: procura pelo HASH do token, nunca pelo token', async () => {
  let recebido;
  const exigirLogin = criarExigirLogin(async (h) => { recebido = h; return vendedora; });
  const req = { headers: { cookie: `${NOME_DO_COOKIE}=token-secreto` } };
  const r = await chamar(exigirLogin, req);
  assert.equal(r.resultado, 'passou');
  assert.equal(recebido, hashDoToken('token-secreto'));
  assert.notEqual(recebido, 'token-secreto');
  assert.equal(req.usuario, vendedora);
});

test('exigirLogin: sessão que o banco não acha (vencida, inativado) → 401 e limpa o cookie', async () => {
  const exigirLogin = criarExigirLogin(async () => null);
  const r = await chamar(exigirLogin, { headers: { cookie: `${NOME_DO_COOKIE}=x` } });
  assert.equal(r.status, 401);
  assert.equal(r.res.limpou, true);
});

test('exigirLogin: erro do banco vai para o tratador central (next(erro))', async () => {
  const exigirLogin = criarExigirLogin(async () => { throw new Error('banco caiu'); });
  const r = await chamar(exigirLogin, { headers: { cookie: `${NOME_DO_COOKIE}=x` } });
  assert.equal(r.resultado, 'erro');
  assert.equal(r.erro.message, 'banco caiu');
});

/* ---------- exigirProprietaria ---------- */

test('exigirProprietaria: requisição sem usuário → 401 (nunca deixa passar)', async () => {
  const r = await chamar(exigirProprietaria, { headers: {} });
  assert.equal(r.status, 401);
});

test('exigirProprietaria: logado sem admin → 403; proprietária passa', async () => {
  assert.equal((await chamar(exigirProprietaria, { usuario: vendedora })).status, 403);
  assert.equal((await chamar(exigirProprietaria, { usuario: proprietaria })).resultado, 'passou');
});

/* ---------- exigirPermissao ---------- */

test('exigirPermissao: requisição sem usuário → 401', async () => {
  const r = await chamar(exigirPermissao('relatorios'), { headers: {} });
  assert.equal(r.status, 401);
});

test('exigirPermissao: passa com a permissão concedida, 403 sem ela', async () => {
  assert.equal((await chamar(exigirPermissao('estornar_pagamento'), { usuario: vendedora })).resultado, 'passou');
  assert.equal((await chamar(exigirPermissao('relatorios'), { usuario: vendedora })).status, 403);
});

test('exigirPermissao: a proprietária passa em qualquer uma sem ter concedido a si mesma', async () => {
  assert.equal(proprietaria.permissoes.length, 0);
  assert.equal((await chamar(exigirPermissao('tabela_preco'), { usuario: proprietaria })).resultado, 'passou');
});

test('exigirPermissao: usuário sem lista de permissões não quebra (403)', async () => {
  const r = await chamar(exigirPermissao('relatorios'), { usuario: { id: 3, admin: false } });
  assert.equal(r.status, 403);
});

test('exigirPermissao: chave com erro de digitação derruba na declaração da rota', () => {
  assert.throws(() => exigirPermissao('relatorio'), /desconhecida/);
});
