// =============================================================================
// Quem pode chamar cada rota.
//
// POR QUE ISTO EXISTE: esconder um item do menu é conforto, não segurança.
// O React decide o que DESENHAR, mas qualquer pessoa logada pode digitar
// /proprietaria/visao-geral no navegador, ou chamar a API direto com curl.
// O RF-02 (só a administração vê a área da proprietária) é cumprido AQUI, no
// servidor, a cada requisição. Se um dia o menu mostrar o item por engano,
// nada vaza; se um dia alguém tirar um destes middlewares de uma rota, vaza.
//
// Uso, numa rota:
//   rotas.use(exigirLogin, exigirProprietaria);              // a área toda
//   rotas.post('/x', exigirLogin, exigirPermissao('relatorios'), ...);
//
// exigirLogin precisa vir ANTES dos outros dois: é ele que preenche
// req.usuario. Sem req.usuario os outros respondem 401, nunca deixam passar.
// =============================================================================
const { NOME_DO_COOKIE, hashDoToken, lerCookie, opcoesDoCookie } = require('../servicos/sessao');

const NAO_ENTROU = { erro: 'Entre no sistema para continuar.' };
const SEM_PERMISSAO = { erro: 'Você não tem permissão para fazer isso.' };

/**
 * Monta o exigirLogin com a função que procura a sessão no banco. Recebe a
 * função de fora para os testes poderem trocar o banco por uma imitação.
 *
 * A consulta (AcessoRepository.buscarSessaoAtiva) só acha a sessão se ela
 * não venceu E se o usuário e o funcionário continuam ativos: inativar
 * alguém (RF-70) derruba o acesso no clique seguinte, sem esperar nada
 * expirar. É o motivo de a sessão estar numa tabela e não num JWT.
 */
function criarExigirLogin(buscarSessao) {
  return async function exigirLogin(req, res, next) {
    try {
      const token = lerCookie(req.headers.cookie, NOME_DO_COOKIE);
      if (!token) return res.status(401).json(NAO_ENTROU);

      const usuario = await buscarSessao(hashDoToken(token));
      if (!usuario) {
        // Sessão vencida, encerrada ou de alguém inativado: o cookie não
        // serve mais para nada, então o navegador já pode esquecê-lo.
        res.clearCookie(NOME_DO_COOKIE, opcoesDoCookie());
        return res.status(401).json(NAO_ENTROU);
      }

      req.usuario = usuario;
      return next();
    } catch (erro) {
      return next(erro);
    }
  };
}

// O de verdade, ligado ao banco. O require fica dentro da função para os
// testes poderem carregar este arquivo sem abrir conexão nenhuma.
const exigirLogin = criarExigirLogin((tokenHash) =>
  require('../repositories/AcessoRepository').buscarSessaoAtiva(tokenHash),
);

/** Só a proprietária (Usuarios.Admin). Super admin e admin são o mesmo nível. */
function exigirProprietaria(req, res, next) {
  if (!req.usuario) return res.status(401).json(NAO_ENTROU);
  if (!req.usuario.admin) return res.status(403).json(SEM_PERMISSAO);
  return next();
}

/**
 * Quem tem a permissão concedida (RF-67), ou a proprietária: ela passa em
 * qualquer permissão sem precisar conceder a si mesma.
 * A chave é conferida quando a rota é declarada, não na requisição: um erro
 * de digitação ('relatorio' em vez de 'relatorios') derruba o servidor na
 * hora de subir, em vez de negar acesso a todo mundo em silêncio.
 */
const CHAVES_CONHECIDAS = [
  'cadastrar_funcionario',
  'tabela_preco',
  'ajuste_estoque',
  'estornar_pagamento',
  'cadastrar_produto',
  'relatorios',
];

function exigirPermissao(chave) {
  if (!CHAVES_CONHECIDAS.includes(chave)) {
    throw new Error(`exigirPermissao: permissão desconhecida "${chave}". Veja a tabela Permissao.`);
  }
  return function exigirPermissaoNaRota(req, res, next) {
    if (!req.usuario) return res.status(401).json(NAO_ENTROU);
    if (req.usuario.admin || req.usuario.permissoes?.includes(chave)) return next();
    return res.status(403).json(SEM_PERMISSAO);
  };
}

module.exports = {
  criarExigirLogin,
  exigirLogin,
  exigirProprietaria,
  exigirPermissao,
  CHAVES_CONHECIDAS,
};
