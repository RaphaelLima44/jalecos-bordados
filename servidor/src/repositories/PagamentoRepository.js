// Repositório de pagamentos do pedido (RF-42, RF-44, RF-45)
const pool = require('../database/connections');
const { devolverReserva } = require('./PedidoRepository');

async function lancarPagamento(idPedido, { tipo, forma, valor, data, comprovante }) {
    const [result] = await pool.execute(
        `INSERT INTO Pagamento (Tipo, Forma, Valor, DataPagamento, Comprovante, fk_Pedido_NumeroPedido)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [tipo, forma, valor, data, comprovante || null, idPedido]);
    return result.insertId;
}

// Estorna um pagamento. Se não sobrar nenhum pagamento confirmado e o pedido
// ainda não foi para a produção, ele volta para EM ABERTO e as peças
// reservadas voltam para o estoque (RF-45). Tudo numa transação.
async function estornarPagamento(idPedido, idPagamento, motivo) {
    const conexao = await pool.getConnection();
    try {
        await conexao.beginTransaction();

        const [pagamentos] = await conexao.execute(
            `SELECT Situacao AS situacao FROM Pagamento
             WHERE IdPagamento = ? AND fk_Pedido_NumeroPedido = ?`, [idPagamento, idPedido]);
        if (!pagamentos[0]) {
            await conexao.rollback();
            return { situacao: 'NAO_ENCONTRADO' };
        }
        if (pagamentos[0].situacao === 'Estornado') {
            await conexao.rollback();
            return { situacao: 'JA_ESTORNADO' };
        }

        await conexao.execute(
            `UPDATE Pagamento SET Situacao = 'Estornado', MotivoEstorno = ?, DataEstorno = NOW()
             WHERE IdPagamento = ?`, [motivo, idPagamento]);

        const [[{ confirmados }]] = await conexao.execute(
            `SELECT COUNT(*) AS confirmados FROM Pagamento
             WHERE fk_Pedido_NumeroPedido = ? AND Situacao = 'Confirmado'`, [idPedido]);

        const [pedidos] = await conexao.execute(
            `SELECT Status AS status, fk_Almoxarifado_IdAlmoxarifado AS almoxarifadoId
             FROM Pedido WHERE NumeroPedido = ?`, [idPedido]);
        const { status, almoxarifadoId } = pedidos[0];

        let voltouParaAberto = false;
        if (Number(confirmados) === 0 && status === 'Aprovado') {
            if (almoxarifadoId) await devolverReserva(conexao, idPedido, almoxarifadoId);
            await conexao.execute(
                `UPDATE Pedido SET Status = 'Aberto', fk_Almoxarifado_IdAlmoxarifado = NULL
                 WHERE NumeroPedido = ?`, [idPedido]);
            voltouParaAberto = true;
        }

        await conexao.commit();
        return { situacao: 'OK', voltouParaAberto };
    } catch (erro) {
        await conexao.rollback();
        throw erro;
    } finally {
        conexao.release();
    }
}

module.exports = { lancarPagamento, estornarPagamento };
