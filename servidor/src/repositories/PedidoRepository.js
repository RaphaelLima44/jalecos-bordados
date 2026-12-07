// Repositório de pedidos: o ÚNICO lugar com SQL de pedidos.
// Todo valor vai num ?.
const pool = require('../database/connections');

/* ------------------------------------------------------------------
   Situação que a tela mostra (com as palavras que a Etiqueta conhece).
   No banco: Aberto, Aprovado, Em producao, Pronto, Enviado, Entregue, Cancelado.
   Aberto com validade vencida aparece como "Expirado" (RF-40).
------------------------------------------------------------------- */
const SITUACAO = `
    CASE
      WHEN p.Status = 'Aberto' AND p.DataValidade < CURDATE() THEN 'Expirado'
      WHEN p.Status = 'Aberto'      THEN 'Negociação'
      WHEN p.Status = 'Em producao' THEN 'Em produção'
      ELSE p.Status
    END`;

// Colunas devolvidas, com os nomes que o React espera
const COLUNAS = `
    p.NumeroPedido AS id,
    CONCAT(YEAR(p.DataPedido), '-', LPAD(p.NumeroPedido, 4, '0')) AS numero,
    IF(p.Status = 'Aberto', 'Em aberto', 'Fechado') AS estado,
    ${SITUACAO} AS situacao,
    p.Status AS status,
    p.fk_Cliente_IdCliente AS clienteId,
    c.Nome AS cliente,
    c.Telefone AS telefone,
    p.Origem AS origem,
    DATE_FORMAT(p.DataPedido, '%Y-%m-%d') AS dataPedido,
    DATE_FORMAT(p.DataEntrega, '%Y-%m-%d') AS entrega,
    DATE_FORMAT(p.DataValidade, '%Y-%m-%d') AS validade,
    p.ValorTotal AS valor,
    (p.DataComunicacao IS NOT NULL) AS comunicado`;

// INNER JOIN: traz o nome do cliente
const JOIN = `
    FROM Pedido p
    INNER JOIN Clientes c ON c.IdCliente = p.fk_Cliente_IdCliente`;

/* ==================================================================
   LEITURA
================================================================== */

async function listarPedidos() {
    const [rows] = await pool.execute(
        `SELECT ${COLUNAS} ${JOIN} ORDER BY p.NumeroPedido DESC`);
    return rows.map((linha) => ({ ...linha, comunicado: Boolean(linha.comunicado) }));
}

// Só o cabeçalho, para os controllers conferirem regras (status, almoxarifado...)
async function buscarCabecalho(id, conexao = pool) {
    const [rows] = await conexao.execute(
        `SELECT NumeroPedido AS id, Status AS status,
                fk_Almoxarifado_IdAlmoxarifado AS almoxarifadoId,
                DATE_FORMAT(DataValidade, '%Y-%m-%d') AS validade,
                (DataValidade < CURDATE()) AS vencido
         FROM Pedido WHERE NumeroPedido = ?`, [id]);
    return rows[0] ?? null;
}

// O pedido completo: cabeçalho, itens, pagamentos e expedição
async function buscarPedido(id) {
    const [rows] = await pool.execute(
        `SELECT ${COLUNAS}, c.Telefone AS contato, p.Observacao AS observacao,
                p.MotivoCancelamento AS motivoCancelamento,
                p.NumeroNotaFiscal AS numeroNotaFiscal,
                DATE_FORMAT(p.DataComunicacao, '%Y-%m-%d') AS dataComunicacao,
                a.IdAlmoxarifado AS almoxarifadoId, a.Nome AS almoxarifado
         ${JOIN}
         LEFT JOIN Almoxarifado a ON a.IdAlmoxarifado = p.fk_Almoxarifado_IdAlmoxarifado
         WHERE p.NumeroPedido = ?`, [id]);
    if (!rows[0]) return null;

    // LEFT JOIN no Bordado: item sem bordado continua aparecendo
    const [itens] = await pool.execute(
        `SELECT i.IdItem AS id, i.NumeroItem AS numeroItem,
                pr.Codigo AS codigoProduto,
                CONCAT(pr.Nome, IF(pr.Tamanho IS NULL, '', CONCAT(' · ', pr.Tamanho))) AS produto,
                COALESCE(pr.SKU, pr.Codigo) AS sku,
                t.Nome AS tipoProduto,
                CASE b.TipoBordado WHEN 'Texto' THEN 'Nome' WHEN 'Imagem' THEN 'Logo'
                     ELSE 'Sem bordado' END AS bordado,
                CONCAT_WS(
                ' · ',
                b.Texto,
                b.Fonte,
                m.Nome,
                CASE
                WHEN mv.NumeroVersao IS NOT NULL
                THEN CONCAT('versão ', mv.NumeroVersao)
                ELSE NULL
                END,
                CONCAT('linha ', b.Cor),
                b.Localizacao
                ) AS detalheBordado,
                i.Ajuste AS ajuste,
                i.Quantidade AS quantidade, i.PrecoUnitario AS unitario
         FROM ItemPedido i
         INNER JOIN Produto pr ON pr.Codigo = i.fk_Produto_Codigo
         INNER JOIN TipoDeProduto t ON t.IdTipoProduto = pr.fk_TipoDeProduto_IdTipoProduto
         LEFT JOIN Bordado b ON b.IdBordado = i.fk_Bordado_IdBordado
         LEFT JOIN Matriz m
         ON m.IdMatriz = b.fk_Matriz_IdMatriz

        LEFT JOIN MatrizVersao mv
        ON mv.IdVersao = b.fk_MatrizVersao_IdVersao
         WHERE i.fk_Pedido_NumeroPedido = ?
         ORDER BY i.NumeroItem`, [id]);

    const [pagamentos] = await pool.execute(
        `SELECT IdPagamento AS id, Tipo AS tipo, Forma AS forma, Valor AS valor,
                DATE_FORMAT(DataPagamento, '%Y-%m-%d') AS data, Comprovante AS comprovante,
                Situacao AS situacao, MotivoEstorno AS motivoEstorno
         FROM Pagamento WHERE fk_Pedido_NumeroPedido = ?
         ORDER BY IdPagamento`, [id]);

    const [postagens] = await pool.execute(
        `SELECT Transportadora AS transportadora, CodigoDeRastreio AS codigoRastreio,
                Frete AS frete, DATE_FORMAT(DataPostagem, '%Y-%m-%d') AS dataPostagem
         FROM Postagem WHERE fk_Pedido_NumeroPedido = ?
         ORDER BY IdPostagem DESC LIMIT 1`, [id]);

    const [os] = await pool.execute(
        'SELECT IdOrdem FROM OrdemDeServico WHERE fk_Pedido_NumeroPedido = ?', [id]);

    const totalPago = pagamentos
        .filter((pg) => pg.situacao === 'Confirmado')
        .reduce((soma, pg) => soma + pg.valor, 0);

    const pedido = rows[0];
    return {
        ...pedido,
        comunicado: Boolean(pedido.comunicado),
        desconto: 0,
        itens,
        pagamentos,
        totalPago: Math.round(totalPago * 100) / 100,
        postagem: postagens[0] ?? null,
        temOrdemServico: os.length > 0,
        precisaOrdemServico: itens.some((item) => item.bordado !== 'Sem bordado' || item.ajuste),
    };
}

// Disponível de cada produto de Material do pedido, em cada almoxarifado (RF-53, RF-54)
async function disponibilidadeDoPedido(id) {
    const [almoxarifados] = await pool.execute(
        'SELECT IdAlmoxarifado AS id, Nome AS nome FROM Almoxarifado ORDER BY Nome');

    const [itens] = await pool.execute(
        `SELECT pr.Codigo AS codigo,
                CONCAT(pr.Nome, IF(pr.Tamanho IS NULL, '', CONCAT(' · ', pr.Tamanho))) AS produto,
                (t.Nome = 'Serviço') AS servico,
                SUM(i.Quantidade) AS precisa
         FROM ItemPedido i
         INNER JOIN Produto pr ON pr.Codigo = i.fk_Produto_Codigo
         INNER JOIN TipoDeProduto t ON t.IdTipoProduto = pr.fk_TipoDeProduto_IdTipoProduto
         WHERE i.fk_Pedido_NumeroPedido = ?
         GROUP BY pr.Codigo, pr.Nome, pr.Tamanho, t.Nome
         ORDER BY pr.Nome`, [id]);

    const [saldos] = await pool.execute(
        `SELECT e.fk_Produto_Codigo AS codigo, e.fk_Almoxarifado_IdAlmoxarifado AS almoxarifadoId,
                e.Saldo AS disponivel
         FROM Estoque e
         WHERE e.fk_Produto_Codigo IN (
             SELECT fk_Produto_Codigo FROM ItemPedido WHERE fk_Pedido_NumeroPedido = ?)`, [id]);

    return {
        almoxarifados,
        itens: itens.map((item) => {
            const porAlmoxarifado = {};
            for (const almox of almoxarifados) {
                const saldo = saldos.find((s) => s.codigo === item.codigo && s.almoxarifadoId === almox.id);
                porAlmoxarifado[almox.id] = saldo ? saldo.disponivel : 0;
            }
            return { ...item, servico: Boolean(item.servico), precisa: Number(item.precisa), porAlmoxarifado };
        }),
    };
}

/* ==================================================================
   CRIAR E EDITAR
================================================================== */

// Cria o pedido EM ABERTO. Os itens são opcionais: normalmente entram depois,
// pela janela "Adicionar item". Tudo numa transação.
async function inserirPedido({ clienteId, origem, dataEntrega, validade, observacao, itens = [] }) {
    const total = Math.round(itens.reduce(
        (soma, item) => soma + item.quantidade * item.unitario, 0) * 100) / 100;

    const conexao = await pool.getConnection();
    try {
        await conexao.beginTransaction();

        const [result] = await conexao.execute(
            `INSERT INTO Pedido (DataPedido, DataEntrega, DataValidade, ValorTotal,
                                 Origem, Observacao, fk_Cliente_IdCliente)
             VALUES (CURDATE(), ?, ?, ?, ?, ?, ?)`,
            [dataEntrega ?? null, validade ?? null, total, origem,
             observacao ?? null, clienteId]);
        const numeroPedido = result.insertId;

        for (const [indice, item] of itens.entries()) {
            await conexao.execute(
                `INSERT INTO ItemPedido (NumeroItem, Quantidade, PrecoUnitario,
                   ValorTotal, fk_Produto_Codigo, fk_Pedido_NumeroPedido)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [indice + 1, item.quantidade, item.unitario,
                 Math.round(item.quantidade * item.unitario * 100) / 100,
                 item.produtoCodigo, numeroPedido]);
        }

        await conexao.commit();
        return numeroPedido;
    } catch (erro) {
        await conexao.rollback();
        throw erro;
    } finally {
        conexao.release();
    }
}

// PUT: troca o cabeçalho inteiro (só em aberto: quem confere é o controller)
async function atualizarPedido(id, { clienteId, origem, dataEntrega, validade, observacao }) {
    const [result] = await pool.execute(
        `UPDATE Pedido SET fk_Cliente_IdCliente = ?, Origem = ?,
           DataEntrega = ?, DataValidade = ?, Observacao = ?
         WHERE NumeroPedido = ?`,
        [clienteId, origem, dataEntrega ?? null, validade ?? null, observacao ?? null, id]);
    return result.affectedRows;
}

async function atualizarSituacao(id, situacao) {
    const [result] = await pool.execute(
        'UPDATE Pedido SET Status = ? WHERE NumeroPedido = ?', [situacao, id]);
    return result.affectedRows;
}

async function excluirPedido(id) {
    const [result] = await pool.execute(
        'DELETE FROM Pedido WHERE NumeroPedido = ?', [id]);
    return result.affectedRows;
}

// Remove um item e recalcula o total. O bordado do item vai junto.
async function removerItem(idPedido, idItem) {
    const conexao = await pool.getConnection();
    try {
        await conexao.beginTransaction();

        const [itens] = await conexao.execute(
            `SELECT fk_Bordado_IdBordado AS idBordado FROM ItemPedido
             WHERE IdItem = ? AND fk_Pedido_NumeroPedido = ?`, [idItem, idPedido]);
        if (!itens[0]) {
            await conexao.rollback();
            return 0;
        }

        await conexao.execute('DELETE FROM ItemPedido WHERE IdItem = ?', [idItem]);
        if (itens[0].idBordado) {
            await conexao.execute('DELETE FROM Bordado WHERE IdBordado = ?', [itens[0].idBordado]);
        }
        await conexao.execute(
            `UPDATE Pedido
             SET ValorTotal = COALESCE((SELECT SUM(ValorTotal) FROM ItemPedido
                                        WHERE fk_Pedido_NumeroPedido = ?), 0)
             WHERE NumeroPedido = ?`, [idPedido, idPedido]);

        await conexao.commit();
        return 1;
    } catch (erro) {
        await conexao.rollback();
        throw erro;
    } finally {
        conexao.release();
    }
}

/* ==================================================================
   FECHAR PEDIDO: reserva o estoque (RF-15)
   Saldo     = livre para vender
   Reservado = peças de pedidos fechados que ainda não saíram
   Só produtos de Material entram: Serviço não tem estoque (RF-09).
================================================================== */
async function fecharPedido(id, almoxarifadoId) {
    const conexao = await pool.getConnection();
    try {
        await conexao.beginTransaction();

        // FOR UPDATE trava as linhas até o commit: dois atendentes não reservam a mesma peça
        const [necessidade] = await conexao.execute(
            `SELECT pr.Codigo AS codigo,
                    CONCAT(pr.Nome, IF(pr.Tamanho IS NULL, '', CONCAT(' · ', pr.Tamanho))) AS produto,
                    SUM(i.Quantidade) AS precisa,
                    COALESCE(e.Saldo, 0) AS disponivel
             FROM ItemPedido i
             INNER JOIN Produto pr ON pr.Codigo = i.fk_Produto_Codigo
             INNER JOIN TipoDeProduto t ON t.IdTipoProduto = pr.fk_TipoDeProduto_IdTipoProduto
             LEFT JOIN Estoque e ON e.fk_Produto_Codigo = pr.Codigo
                                AND e.fk_Almoxarifado_IdAlmoxarifado = ?
             WHERE i.fk_Pedido_NumeroPedido = ? AND t.Nome = 'Material'
             GROUP BY pr.Codigo, pr.Nome, pr.Tamanho, e.Saldo
             FOR UPDATE`, [almoxarifadoId, id]);

        const faltas = necessidade
            .filter((linha) => Number(linha.precisa) > linha.disponivel)
            .map((linha) => ({ produto: linha.produto, precisa: Number(linha.precisa), disponivel: linha.disponivel }));
        if (faltas.length > 0) {
            await conexao.rollback();
            return { situacao: 'SEM_ESTOQUE', faltas };
        }

        for (const linha of necessidade) {
            await conexao.execute(
                `UPDATE Estoque SET Saldo = Saldo - ?, Reservado = Reservado + ?
                 WHERE fk_Produto_Codigo = ? AND fk_Almoxarifado_IdAlmoxarifado = ?`,
                [Number(linha.precisa), Number(linha.precisa), linha.codigo, almoxarifadoId]);
        }

        await conexao.execute(
            `UPDATE Pedido SET Status = 'Aprovado', fk_Almoxarifado_IdAlmoxarifado = ?
             WHERE NumeroPedido = ?`, [almoxarifadoId, id]);

        await conexao.commit();
        return { situacao: 'OK' };
    } catch (erro) {
        await conexao.rollback();
        throw erro;
    } finally {
        conexao.release();
    }
}

// Devolve a reserva ao saldo (usado no estorno). Recebe a conexão da transação de quem chamou.
async function devolverReserva(conexao, id, almoxarifadoId) {
    await conexao.execute(
        `UPDATE Estoque e
         JOIN (SELECT i.fk_Produto_Codigo AS codigo, SUM(i.Quantidade) AS quantidade
               FROM ItemPedido i
               JOIN Produto pr ON pr.Codigo = i.fk_Produto_Codigo
               JOIN TipoDeProduto t ON t.IdTipoProduto = pr.fk_TipoDeProduto_IdTipoProduto
               WHERE i.fk_Pedido_NumeroPedido = ? AND t.Nome = 'Material'
               GROUP BY i.fk_Produto_Codigo) r ON r.codigo = e.fk_Produto_Codigo
         SET e.Saldo = e.Saldo + r.quantidade,
             e.Reservado = GREATEST(e.Reservado - r.quantidade, 0)
         WHERE e.fk_Almoxarifado_IdAlmoxarifado = ?`, [id, almoxarifadoId]);
}

/* ==================================================================
   EXPEDIÇÃO E AVISO AO CLIENTE
================================================================== */

async function registrarNotaFiscal(id, numero) {
    const [result] = await pool.execute(
        'UPDATE Pedido SET NumeroNotaFiscal = ? WHERE NumeroPedido = ?', [numero, id]);
    return result.affectedRows;
}

// Um pedido tem uma postagem: se já existe, atualiza; senão, cria
async function registrarPostagem(id, { transportadora, codigoRastreio, frete, dataPostagem }) {
    const [existentes] = await pool.execute(
        'SELECT IdPostagem FROM Postagem WHERE fk_Pedido_NumeroPedido = ? ORDER BY IdPostagem DESC LIMIT 1', [id]);
    const valores = [transportadora, codigoRastreio || null, frete ?? null, dataPostagem ?? null];

    if (existentes[0]) {
        await pool.execute(
            `UPDATE Postagem SET Transportadora = ?, CodigoDeRastreio = ?, Frete = ?, DataPostagem = ?,
                Status = IF(? IS NULL, Status, 'Postado')
             WHERE IdPostagem = ?`, [...valores, dataPostagem ?? null, existentes[0].IdPostagem]);
    } else {
        await pool.execute(
            `INSERT INTO Postagem (Transportadora, CodigoDeRastreio, Frete, DataPostagem, Status, fk_Pedido_NumeroPedido)
             VALUES (?, ?, ?, ?, IF(? IS NULL, 'Aguardando postagem', 'Postado'), ?)`,
            [...valores, dataPostagem ?? null, id]);
    }
}

async function registrarComunicacao(id) {
    const [result] = await pool.execute(
        'UPDATE Pedido SET DataComunicacao = CURDATE() WHERE NumeroPedido = ?', [id]);
    return result.affectedRows;
}

module.exports = {
    listarPedidos, buscarCabecalho, buscarPedido, disponibilidadeDoPedido,
    inserirPedido, atualizarPedido, atualizarSituacao, excluirPedido, removerItem,
    fecharPedido, devolverReserva,
    registrarNotaFiscal, registrarPostagem, registrarComunicacao,
};
