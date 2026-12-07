const { Router } = require('express');

const banco = require('../database/connections');
const { exigirLogin } = require('../middlewares/acesso');

const rotas = Router();

function situacao(disponivel, minimo) {
  if (disponivel <= 0) return 'Sem estoque';
  if (minimo !== null && disponivel <= minimo) return 'No mínimo';
  return 'Disponível';
}

rotas.get('/', exigirLogin, async (req, res, next) => {
  try {
    const [linhas] = await banco.query(`
      SELECT CONCAT(e.fk_Produto_Codigo, '-', e.fk_Almoxarifado_IdAlmoxarifado) AS id,
             CONCAT(p.Nome, IF(p.Tamanho IS NULL, '', CONCAT(' · ', p.Tamanho))) AS produto,
             p.SKU AS sku,
             p.Localizacao AS local,
             a.Nome AS almoxarifado,
             e.Saldo AS disponivel,
             e.Reservado AS reservado,
             p.EstoqueMinimo AS minimo
      FROM Estoque e
      INNER JOIN Produto p ON p.Codigo = e.fk_Produto_Codigo
      INNER JOIN Almoxarifado a ON a.IdAlmoxarifado = e.fk_Almoxarifado_IdAlmoxarifado
      WHERE p.Ativo = TRUE
      ORDER BY p.Nome, p.Tamanho, a.Nome`);

    res.json(linhas.map((linha) => ({ ...linha, situacao: situacao(linha.disponivel, linha.minimo) })));
  } catch (erro) {
    next(erro);
  }
});

module.exports = rotas;
