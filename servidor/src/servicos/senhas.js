// Senhas: hash e conferência com bcrypt.
const crypto = require('crypto');
const bcrypt = require('bcrypt');

// 12 rodadas: ~200ms por conferência. Lento de propósito, para quem roubar a
// tabela de usuários não conseguir testar milhões de senhas por segundo.
const RODADAS = 12;

// Hash descartável contra ataque de tempo.
//
// Quando o login não existe, a senha é conferida assim mesmo, contra este
// hash, para "login inexistente" e "senha errada" demorarem o mesmo tanto.
// Sem isso, o primeiro responde na hora e o segundo demora os ~200ms do
// bcrypt, e a diferença entrega quais logins existem.
//
// Precisa ser um hash DE VERDADE, gerado pelo bcrypt: uma string inventada no
// formato "$2b$12$..." é recusada pelo bcrypt em menos de 1ms, e a defesa não
// defenderia nada. É gerado uma vez, quando o servidor sobe
// (prepararHashDescartavel no server.js), a partir de um texto aleatório que
// ninguém conhece.
let hashDescartavel = null;

function prepararHashDescartavel() {
  if (!hashDescartavel) {
    hashDescartavel = bcrypt.hashSync(crypto.randomUUID(), RODADAS);
  }
  return hashDescartavel;
}

/** Senha nova → hash para gravar em Usuarios.Senha. */
function gerarHash(senha) {
  return bcrypt.hash(senha, RODADAS);
}

/**
 * Confere a senha. hashGuardado null (login que não existe) confere contra o
 * hash descartável e devolve false: mesmo trabalho, mesma demora.
 */
async function conferirSenha(senha, hashGuardado) {
  const alvo = hashGuardado || prepararHashDescartavel();
  let confere;
  try {
    confere = await bcrypt.compare(String(senha), alvo);
  } catch {
    // Hash corrompido no banco: trata como senha errada, sem derrubar o login.
    confere = false;
  }
  return Boolean(hashGuardado) && confere;
}

/**
 * true se o hash guardado foi feito com menos rodadas que as de hoje. Os
 * dados de exemplo usam 10: conferir um hash de 10 é ~4 vezes mais rápido que
 * o descartável de 12, e essa diferença também entrega o login. Por isso o
 * login refaz o hash com 12 na primeira entrada certa (ver routes/entrar.js).
 */
function precisaRefazer(hashGuardado) {
  try {
    return bcrypt.getRounds(hashGuardado) < RODADAS;
  } catch {
    return false;
  }
}

module.exports = { RODADAS, prepararHashDescartavel, gerarHash, conferirSenha, precisaRefazer };
