const { Router } = require('express');

const banco = require('../database/connections');
const { exigirLogin, exigirPermissao } = require('../middlewares/acesso');

const rotas = Router();

const SELECT_PRODUTO = `
  SELECT p.Codigo AS codigo, p.SKU AS sku, p.Nome AS nome, p.Modelo AS modelo,
         p.Cor AS cor, p.Tamanho AS tamanho, p.Tecido AS tecido,
         t.Nome AS tipo, p.EstoqueMinimo AS estoqueMinimo,
         p.Localizacao AS localizacao, p.Ativo AS ativo
  FROM Produto p
  JOIN TipoDeProduto t ON t.IdTipoProduto = p.fk_TipoDeProduto_IdTipoProduto`;

function validar(produto) {
  if (!produto.sku?.trim() || !produto.nome?.trim() || !produto.modelo?.trim()) {
    return 'Código (SKU), nome e modelo são obrigatórios.';
  }
  if (!['Material', 'Serviço'].includes(produto.tipo)) {
    return 'O tipo precisa ser Material ou Serviço.';
  }
  if (produto.tipo === 'Material' && Number(produto.estoqueMinimo) < 0) {
    return 'O estoque mínimo não pode ser negativo.';
  }
  return null;
}

async function valoresDoProduto(produto) {
  const [tipos] = await banco.query(
    'SELECT IdTipoProduto FROM TipoDeProduto WHERE Nome = ?',
    [produto.tipo],
  );
  if (tipos.length === 0) {
    throw new Error(`Tipo "${produto.tipo}" não cadastrado. Rode o alteracoes-produtos-pedidos.sql.`);
  }
  const servico = produto.tipo === 'Serviço';

  return [
    produto.sku.trim().toUpperCase(),
    produto.nome.trim(),
    produto.modelo.trim(),
    servico ? null : produto.cor || null,
    servico ? null : produto.tamanho || null,
    servico ? null : produto.tecido || null,
    servico ? null : Number(produto.estoqueMinimo ?? 0),
    servico ? null : produto.localizacao || null,
    produto.ativo !== false,
    tipos[0].IdTipoProduto,
  ];
}

rotas.get('/', exigirLogin, async (req, res, next) => {
  try {
    const [linhas] = await banco.query(`${SELECT_PRODUTO} ORDER BY p.Nome, p.Tamanho`);

    res.json(linhas.map((linha) => ({ ...linha, ativo: Boolean(linha.ativo) })));
  } catch (erro) {
    next(erro);
  }
});

rotas.get('/:codigo', exigirLogin, async (req, res, next) => {
  try {
    const [linhas] = await banco.query(`${SELECT_PRODUTO} WHERE p.Codigo = ?`, [req.params.codigo]);
    if (linhas.length === 0) return res.status(404).json({ erro: 'Produto não encontrado.' });
    res.json({ ...linhas[0], ativo: Boolean(linhas[0].ativo) });
  } catch (erro) {
    next(erro);
  }
});

rotas.post('/', exigirLogin, exigirPermissao('cadastrar_produto'), async (req, res, next) => {
  try {
    const problema = validar(req.body);
    if (problema) return res.status(400).json({ erro: problema });

    const [resultado] = await banco.query(
      `INSERT INTO Produto (SKU, Nome, Modelo, Cor, Tamanho, Tecido, EstoqueMinimo,
                            Localizacao, Ativo, fk_TipoDeProduto_IdTipoProduto)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      await valoresDoProduto(req.body),
    );
    res.status(201).json({ ...req.body, codigo: resultado.insertId });
  } catch (erro) {
    if (erro.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ erro: 'Já existe um produto com esse código (SKU).' });
    }
    next(erro);
  }
});

rotas.put('/:codigo', exigirLogin, async (req, res, next) => {
  try {
    const problema = validar(req.body);
    if (problema) return res.status(400).json({ erro: problema });

    const [resultado] = await banco.query(
      `UPDATE Produto
       SET SKU = ?, Nome = ?, Modelo = ?, Cor = ?, Tamanho = ?, Tecido = ?, EstoqueMinimo = ?,
           Localizacao = ?, Ativo = ?, fk_TipoDeProduto_IdTipoProduto = ?
       WHERE Codigo = ?`,
      [...(await valoresDoProduto(req.body)), req.params.codigo],
    );
    if (resultado.affectedRows === 0) return res.status(404).json({ erro: 'Produto não encontrado.' });
    res.json({ ...req.body, codigo: Number(req.params.codigo) });
  } catch (erro) {
    if (erro.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ erro: 'Já existe um produto com esse código (SKU).' });
    }
    next(erro);
  }
});

rotas.patch('/:codigo/situacao', exigirLogin, async (req, res, next) => {
  try {
    const ativo = Boolean(req.body.ativo);
    const [resultado] = await banco.query('UPDATE Produto SET Ativo = ? WHERE Codigo = ?', [
      ativo,
      req.params.codigo,
    ]);
    if (resultado.affectedRows === 0) return res.status(404).json({ erro: 'Produto não encontrado.' });
    res.json({ codigo: Number(req.params.codigo), ativo });
  } catch (erro) {
    next(erro);
  }
});

rotas.delete('/:codigo', exigirLogin, async (req, res, next) => {
  try {
    const [resultado] = await banco.query('DELETE FROM Produto WHERE Codigo = ?', [req.params.codigo]);
    if (resultado.affectedRows === 0) return res.status(404).json({ erro: 'Produto não encontrado.' });
    res.json({ codigo: Number(req.params.codigo) });
  } catch (erro) {
    if (erro.code === 'ER_ROW_IS_REFERENCED_2') {
      return res
        .status(400)
        .json({ erro: 'Este produto está em pedidos ou no estoque e não pode ser removido.' });
    }
    next(erro);
  }
});

module.exports = rotas;
