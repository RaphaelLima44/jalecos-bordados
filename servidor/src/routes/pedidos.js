const { Router } = require('express');

const banco = require('../database/connections');
const { devolverReserva } = require('../repositories/PedidoRepository');
const { exigirLogin } = require('../middlewares/acesso');

const rotas = Router();

const TIPO_NO_BANCO = { Nome: 'Texto', Logo: 'Imagem' };

rotas.post('/:id/itens', exigirLogin, async (req, res, next) => {
  const { codigoProduto, quantidade, unitario, bordado } = req.body;

  if (!codigoProduto) return res.status(400).json({ erro: 'Escolha o produto.' });
  if (!(Number(quantidade) > 0)) {
    return res.status(400).json({ erro: 'A quantidade precisa ser maior que zero.' });
  }
  if (Number(unitario) < 0) return res.status(400).json({ erro: 'Preço inválido.' });
  if (bordado) {
    if (!TIPO_NO_BANCO[bordado.tipo]) {
      return res.status(400).json({ erro: 'Tipo de bordado deve ser Nome ou Logo.' });
    }
    if (bordado.tipo === 'Nome' && !bordado.texto?.trim()) {
      return res.status(400).json({ erro: 'Escreva o nome que vai ser bordado.' });
    }
    if (bordado.tipo === 'Logo' && (!bordado.idMatriz || !bordado.idVersao)) {
  return res.status(400).json({
    erro: 'Bordado de logo precisa de uma matriz e de uma versão.',
  });
}
  }

  const conexao = await banco.getConnection();
  try {
    await conexao.beginTransaction();

    const [pedidos] = await conexao.query('SELECT Status FROM Pedido WHERE NumeroPedido = ?', [
      req.params.id,
    ]);
    if (pedidos.length === 0) {
      await conexao.rollback();
      return res.status(404).json({ erro: 'Pedido não encontrado.' });
    }
    if (pedidos[0].Status === 'Cancelado') {
      await conexao.rollback();
      return res.status(400).json({ erro: 'Não dá para incluir item em pedido cancelado.' });
    }

    let idBordado = null;

if (bordado) {
  let idVersao = null;

  if (bordado.tipo === 'Logo') {
    const [versoes] = await conexao.query(`
      SELECT IdVersao
      FROM MatrizVersao
      WHERE IdVersao = ?
        AND fk_Matriz_IdMatriz = ?
        AND Situacao = 'vigente'
      FOR UPDATE
    `, [bordado.idVersao, bordado.idMatriz]);

    if (!versoes.length) {
      await conexao.rollback();

      return res.status(400).json({
        erro: 'A versão escolhida não pertence à matriz ou não está vigente. Atualize a lista de matrizes.',
      });
    }

    idVersao = versoes[0].IdVersao;
  }

  const [resultado] = await conexao.query(
    `INSERT INTO Bordado (
       TipoBordado,
       Texto,
       Fonte,
       Cor,
       Tamanho,
       Localizacao,
       fk_Matriz_IdMatriz,
       fk_MatrizVersao_IdVersao
     )
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      TIPO_NO_BANCO[bordado.tipo],
      bordado.tipo === 'Nome' ? bordado.texto.trim() : null,
      bordado.tipo === 'Nome' ? bordado.fonte : null,
      bordado.cor,
      bordado.tamanho,
      bordado.posicao,
      bordado.tipo === 'Logo' ? bordado.idMatriz : null,
      idVersao,
    ],
  );

  idBordado = resultado.insertId;
}

    const [[{ proximo }]] = await conexao.query(
      'SELECT COALESCE(MAX(NumeroItem), 0) + 1 AS proximo FROM ItemPedido WHERE fk_Pedido_NumeroPedido = ?',
      [req.params.id],
    );

    const total = Number(quantidade) * Number(unitario);
    const [item] = await conexao.query(
      `INSERT INTO ItemPedido (NumeroItem, Quantidade, PrecoUnitario, ValorTotal,
                               fk_Produto_Codigo, fk_Pedido_NumeroPedido, fk_Bordado_IdBordado)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [proximo, quantidade, unitario, total, codigoProduto, req.params.id, idBordado],
    );

    await conexao.query(
      `UPDATE Pedido
       SET ValorTotal = (SELECT SUM(ValorTotal) FROM ItemPedido WHERE fk_Pedido_NumeroPedido = ?)
       WHERE NumeroPedido = ?`,
      [req.params.id, req.params.id],
    );

    await conexao.commit();
    res.status(201).json({ id: item.insertId, numeroItem: proximo, idBordado });
  } catch (erro) {
    await conexao.rollback();
    next(erro);
  } finally {
    conexao.release();
  }
});

rotas.post('/:id/cancelar', exigirLogin, async (req, res, next) => {
  const motivo = req.body.motivo?.trim();
  if (!motivo) {
    return res.status(400).json({ erro: 'O motivo do cancelamento é obrigatório.' });
  }

  const conexao = await banco.getConnection();
  try {
    await conexao.beginTransaction();

    const [pedidos] = await conexao.query(
      'SELECT Status, fk_Almoxarifado_IdAlmoxarifado AS almoxarifado FROM Pedido WHERE NumeroPedido = ?',
      [req.params.id],
    );
    if (pedidos.length === 0) {
      await conexao.rollback();
      return res.status(404).json({ erro: 'Pedido não encontrado.' });
    }

    const { Status, almoxarifado } = pedidos[0];
    if (Status === 'Cancelado' || Status === 'Entregue') {
      await conexao.rollback();
      return res.status(400).json({ erro: `Pedido ${Status.toLowerCase()} não pode ser cancelado.` });
    }

    if (Status !== 'Aberto' && almoxarifado) {
      await devolverReserva(conexao, req.params.id, almoxarifado);
    }

    await conexao.query(
      "UPDATE Pedido SET Status = 'Cancelado', MotivoCancelamento = ? WHERE NumeroPedido = ?",
      [motivo, req.params.id],
    );

    await conexao.commit();
    res.json({ id: Number(req.params.id), situacao: 'Cancelado' });
  } catch (erro) {
    await conexao.rollback();
    next(erro);
  } finally {
    conexao.release();
  }
});

module.exports = rotas;
