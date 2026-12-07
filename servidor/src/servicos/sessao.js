// Cookie e token da sessão de login. Sem banco: dá para testar sozinho.
//
// O valor do cookie é um token aleatório. No banco (tabela Sessao) vai só o
// SHA-256 dele: quem ler a tabela não consegue montar um cookie válido.
const crypto = require('crypto');

const NOME_DO_COOKIE = 'jb_sessao';

// Uma jornada de trabalho com folga. Depois disso, entra de novo.
const DURACAO_EM_HORAS = 12;

/** Token novo: 32 bytes aleatórios, em texto que cabe num cookie. */
function gerarToken() {
  return crypto.randomBytes(32).toString('base64url');
}

/** O que vai para a coluna Sessao.TokenHash. */
function hashDoToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Lê UM cookie do cabeçalho Cookie, pelo nome EXATO.
 * "jb_sessao_antiga=x; jb_sessao=y" devolve "y", não "x": a comparação é do
 * nome inteiro, não do começo. Devolve null quando não existe.
 */
function lerCookie(cabecalho, nome) {
  if (typeof cabecalho !== 'string' || cabecalho === '') return null;

  for (const parte of cabecalho.split(';')) {
    const igual = parte.indexOf('=');
    if (igual === -1) continue;
    if (parte.slice(0, igual).trim() !== nome) continue;

    const valor = parte.slice(igual + 1).trim();
    try {
      return decodeURIComponent(valor);
    } catch {
      return null; // %E0%A4%A: não é um valor que nós gravamos
    }
  }
  return null;
}

/**
 * Opções do cookie. httpOnly: o JavaScript da página não lê o cookie (um
 * script injetado não consegue roubar a sessão). sameSite lax: outro site
 * não consegue fazer o navegador mandar o cookie num POST. secure: só em
 * produção, porque o localhost do desenvolvimento não tem HTTPS.
 */
function opcoesDoCookie() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  };
}

module.exports = {
  NOME_DO_COOKIE,
  DURACAO_EM_HORAS,
  gerarToken,
  hashDoToken,
  lerCookie,
  opcoesDoCookie,
};
