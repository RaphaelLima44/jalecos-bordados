// Repositório de acesso: login, sessão e unidades da tela de entrar.
// Todo valor vai num ?.
const pool = require('../database/connections');
const { DURACAO_EM_HORAS } = require('../servicos/sessao');

// Unidades para o seletor da tela de entrar (RF-71). Só as ativas.
async function listarUnidadesAtivas() {
    const [linhas] = await pool.execute(
        `SELECT IdUnidade AS id, Nome AS nome
         FROM Unidade WHERE Ativa = TRUE
         ORDER BY Nome`);
    return linhas;
}

async function buscarUnidadeAtiva(id) {
    const [linhas] = await pool.execute(
        'SELECT IdUnidade AS id, Nome AS nome FROM Unidade WHERE IdUnidade = ? AND Ativa = TRUE', [id]);
    return linhas[0] ?? null;
}

// O que o login precisa para conferir a senha. "ativo" junta as duas
// colunas: usuário ativo E funcionário ativo (RF-70).
async function buscarUsuarioParaLogin(login) {
    const [linhas] = await pool.execute(
        `SELECT u.IdUsuario AS id, u.Senha AS senhaHash,
                (u.Ativo = TRUE AND f.Ativo = TRUE) AS ativo
         FROM Usuarios u
         INNER JOIN Funcionarios f ON f.Matricula = u.fk_Funcionarios_Matricula
         WHERE u.Login = ?`, [login]);
    if (!linhas[0]) return null;
    return { ...linhas[0], ativo: Boolean(linhas[0].ativo) };
}

// Abre a sessão. ExpiraEm é calculado pelo relógio do banco, o mesmo que a
// consulta da sessão usa para comparar (NOW()): os dois nunca discordam.
async function abrirSessao({ tokenHash, idUsuario, idUnidade }) {
    await pool.execute(
        `INSERT INTO Sessao (TokenHash, ExpiraEm, fk_Usuarios_IdUsuario, fk_Unidade_IdUnidade)
         VALUES (?, NOW() + INTERVAL ? HOUR, ?, ?)`,
        [tokenHash, DURACAO_EM_HORAS, idUsuario, idUnidade]);
}

// Depois de um login certo: marca o último acesso e aproveita para apagar as
// sessões vencidas dessa pessoa, para a tabela não crescer para sempre.
async function registrarEntrada(idUsuario) {
    await pool.execute('UPDATE Usuarios SET UltimoAcesso = NOW() WHERE IdUsuario = ?', [idUsuario]);
    await pool.execute(
        'DELETE FROM Sessao WHERE fk_Usuarios_IdUsuario = ? AND ExpiraEm <= NOW()', [idUsuario]);
}

async function trocarHashDaSenha(idUsuario, senhaHash) {
    await pool.execute('UPDATE Usuarios SET Senha = ? WHERE IdUsuario = ?', [senhaHash, idUsuario]);
}

/**
 * A pessoa dona da sessão, no formato de GET /entrar/eu, ou null.
 * Esta é a consulta que roda em TODA requisição protegida. Ela só acha a
 * sessão se: o token existe, não venceu, o usuário está ativo e o
 * funcionário está ativo. Inativar alguém derruba o acesso na hora (RF-70).
 */
async function buscarSessaoAtiva(tokenHash) {
    const [linhas] = await pool.execute(
        `SELECT u.IdUsuario AS id, u.Login AS login, f.Nome AS nome, u.Admin AS admin,
                un.IdUnidade AS unidadeId, un.Nome AS unidadeNome
         FROM Sessao s
         INNER JOIN Usuarios u      ON u.IdUsuario = s.fk_Usuarios_IdUsuario
         INNER JOIN Funcionarios f  ON f.Matricula = u.fk_Funcionarios_Matricula
         INNER JOIN Unidade un      ON un.IdUnidade = s.fk_Unidade_IdUnidade
         WHERE s.TokenHash = ?
           AND s.ExpiraEm > NOW()
           AND u.Ativo = TRUE
           AND f.Ativo = TRUE`, [tokenHash]);
    const linha = linhas[0];
    if (!linha) return null;

    const [permissoes] = await pool.execute(
        `SELECT p.Chave AS chave
         FROM ConcessaoPermissao c
         INNER JOIN Permissao p ON p.IdPermissao = c.fk_Permissao_IdPermissao
         WHERE c.fk_Usuarios_IdUsuario = ?
         ORDER BY p.Chave`, [linha.id]);

    return {
        id: linha.id,
        login: linha.login,
        nome: linha.nome,
        admin: Boolean(linha.admin),
        permissoes: permissoes.map((p) => p.chave),
        unidade: { id: linha.unidadeId, nome: linha.unidadeNome },
    };
}

async function encerrarSessao(tokenHash) {
    await pool.execute('DELETE FROM Sessao WHERE TokenHash = ?', [tokenHash]);
}

module.exports = {
    listarUnidadesAtivas,
    buscarUnidadeAtiva,
    buscarUsuarioParaLogin,
    abrirSessao,
    registrarEntrada,
    trocarHashDaSenha,
    buscarSessaoAtiva,
    encerrarSessao,
};
