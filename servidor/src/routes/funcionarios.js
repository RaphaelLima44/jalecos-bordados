const { Router } = require('express');

const banco = require('../database/connections');
const { exigirLogin, exigirPermissao } = require('../middlewares/acesso');

const rotas = Router();

rotas.get('/', exigirLogin, exigirPermissao('cadastrar_funcionario'), async (req, res, next) => {
  try {
    const [linhas] = await banco.query(`
      SELECT f.Matricula AS matricula,
             f.Nome AS nome,
             s.Nome AS setor,
             COALESCE(un.Nome, '') AS unidade,
             CASE
               WHEN u.IdUsuario IS NULL OR u.Ativo = FALSE THEN 'Sem acesso'
               WHEN u.Admin = TRUE THEN 'Administrador'
               ELSE 'Acesso comum'
             END AS acesso,
             f.Ativo AS ativo
      FROM Funcionarios f
      INNER JOIN Setor s ON s.IdSetor = f.fk_Setor_IdSetor
      LEFT JOIN Unidade un ON un.IdUnidade = f.fk_Unidade_IdUnidade
      LEFT JOIN Usuarios u ON u.fk_Funcionarios_Matricula = f.Matricula
      ORDER BY f.Nome`);

    res.json(linhas.map((linha) => ({ ...linha, ativo: Boolean(linha.ativo) })));
  } catch (erro) {
    next(erro);
  }
});

module.exports = rotas;
