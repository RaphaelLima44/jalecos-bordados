// Repositório da ordem de serviço do pedido e das suas tarefas (RF-27, RF-28, RF-29)
const pool = require('../database/connections');

async function buscarOrdem(idPedido) {
    const [ordens] = await pool.execute(
        `SELECT IdOrdem AS id, DATE_FORMAT(DataEmissao, '%Y-%m-%d %H:%i') AS dataEmissao,
                Observacao AS observacao
         FROM OrdemDeServico WHERE fk_Pedido_NumeroPedido = ?`, [idPedido]);
    if (!ordens[0]) return null;
    const ordem = ordens[0];

    const [itens] = await pool.execute(
        `SELECT ios.IdItemOS AS id, ios.NumeroItem AS numeroItem, ios.Quantidade AS quantidade,
                ios.Ajuste AS ajuste, i.IdItem AS itemPedidoId,
                CONCAT(pr.Nome, IF(pr.Tamanho IS NULL, '', CONCAT(' · ', pr.Tamanho))) AS produto,
                CASE b.TipoBordado WHEN 'Texto' THEN 'Nome' WHEN 'Imagem' THEN 'Logo'
                     ELSE 'Sem bordado' END AS bordado,
                CONCAT_WS(' · ', b.Texto, b.Fonte, CONCAT('linha ', b.Cor), b.Localizacao,
                          IF(m.Nome IS NULL, NULL, CONCAT('matriz ', m.Nome))) AS detalheBordado,
                m.Pontos AS pontos
         FROM ItensOrdemServico ios
         INNER JOIN ItemPedido i ON i.IdItem = ios.fk_ItemPedido_IdItem
         INNER JOIN Produto pr ON pr.Codigo = i.fk_Produto_Codigo
         LEFT JOIN Bordado b ON b.IdBordado = i.fk_Bordado_IdBordado
         LEFT JOIN Matriz m ON m.IdMatriz = b.fk_Matriz_IdMatriz
         WHERE ios.fk_OrdemDeServico_IdOrdem = ?
         ORDER BY ios.NumeroItem`, [ordem.id]);

    const [tarefas] = await pool.execute(
        `SELECT t.IdTarefa AS id, t.Nome AS nome, t.Tipo AS tipo, t.Status AS status,
                t.Unidade AS unidade, t.Maquina AS maquina, t.TempoEstimado AS tempoEstimado,
                t.fk_ItensOrdemServico_IdItemOS AS itemOsId,
                f.Matricula AS responsavelMatricula, f.Nome AS responsavel
         FROM Tarefas t
         INNER JOIN ItensOrdemServico ios ON ios.IdItemOS = t.fk_ItensOrdemServico_IdItemOS
         LEFT JOIN Funcionarios f ON f.Matricula = t.fk_Funcionarios_Matricula
         WHERE ios.fk_OrdemDeServico_IdOrdem = ?
         ORDER BY t.IdTarefa`, [ordem.id]);

    return { ...ordem, itens, tarefas };
}

// Itens do pedido com o que interessa para decidir se entram na OS
async function itensDoPedido(idPedido) {
    const [rows] = await pool.execute(
        `SELECT IdItem AS id, Quantidade AS quantidade, fk_Bordado_IdBordado AS idBordado
         FROM ItemPedido WHERE fk_Pedido_NumeroPedido = ?`, [idPedido]);
    return rows;
}

// Gera a OS com os itens escolhidos (cada um com o ajuste, se tiver). Transação.
async function gerarOrdem(idPedido, { observacao, itens }) {
    const conexao = await pool.getConnection();
    try {
        await conexao.beginTransaction();

        const [result] = await conexao.execute(
            `INSERT INTO OrdemDeServico (Observacao, fk_Pedido_NumeroPedido) VALUES (?, ?)`,
            [observacao || null, idPedido]);
        const idOrdem = result.insertId;

        for (const [indice, item] of itens.entries()) {
            await conexao.execute(
                `INSERT INTO ItensOrdemServico (NumeroItem, Quantidade, Ajuste,
                                                fk_ItemPedido_IdItem, fk_OrdemDeServico_IdOrdem)
                 VALUES (?, ?, ?, ?, ?)`,
                [indice + 1, item.quantidade, item.ajuste || null, item.itemPedidoId, idOrdem]);
            // o ajuste também fica gravado no item do pedido
            await conexao.execute(
                'UPDATE ItemPedido SET Ajuste = ? WHERE IdItem = ?', [item.ajuste || null, item.itemPedidoId]);
        }

        await conexao.commit();
        return idOrdem;
    } catch (erro) {
        await conexao.rollback();
        throw erro;
    } finally {
        conexao.release();
    }
}

async function inserirTarefa({ nome, tipo, unidade, maquina, tempoEstimado, itemOsId, responsavelMatricula }) {
    const [result] = await pool.execute(
        `INSERT INTO Tarefas (Nome, Tipo, Unidade, Maquina, TempoEstimado,
                              fk_ItensOrdemServico_IdItemOS, fk_Funcionarios_Matricula)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [nome, tipo, unidade || null, maquina || null, tempoEstimado ?? null, itemOsId, responsavelMatricula]);
    return result.insertId;
}

// A tarefa precisa ser desta OS; só sai se ainda estiver Pendente
async function buscarTarefa(idOrdem, idTarefa) {
    const [rows] = await pool.execute(
        `SELECT t.IdTarefa AS id, t.Status AS status
         FROM Tarefas t
         INNER JOIN ItensOrdemServico ios ON ios.IdItemOS = t.fk_ItensOrdemServico_IdItemOS
         WHERE t.IdTarefa = ? AND ios.fk_OrdemDeServico_IdOrdem = ?`, [idTarefa, idOrdem]);
    return rows[0] ?? null;
}

async function excluirTarefa(idTarefa) {
    const [result] = await pool.execute('DELETE FROM Tarefas WHERE IdTarefa = ?', [idTarefa]);
    return result.affectedRows;
}

module.exports = { buscarOrdem, itensDoPedido, gerarOrdem, inserirTarefa, buscarTarefa, excluirTarefa };
