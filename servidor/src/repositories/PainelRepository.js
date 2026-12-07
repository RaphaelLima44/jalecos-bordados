// Repositório do painel inicial. Todo valor vai num ?.
//
// "hoje" vem sempre de fora (servicos/periodo.js, no fuso de Brasília) em vez
// de CURDATE(): o RDS costuma rodar em UTC, e das 21h à meia-noite o
// CURDATE() dele já é amanhã. Com a data passada pelo código, "Hoje" e
// "Atrasado" batem com o relógio da loja.
const pool = require('../database/connections');

// Pedido que já saiu ou foi cancelado não precisa de atenção.
const ENCERRADOS = `('Entregue', 'Enviado', 'Cancelado')`;

// Os quatro números do topo do painel.
async function contarIndicadores(hoje) {
    const [linhas] = await pool.execute(
        `SELECT
           (SELECT COUNT(*) FROM Pedido WHERE Status = 'Aberto') AS emAberto,

           (SELECT COUNT(*) FROM Pedido
            WHERE Status NOT IN ${ENCERRADOS} AND Status <> 'Aberto'
              AND DataEntrega < ?) AS atrasados,

           (SELECT COUNT(*) FROM Tarefas
            WHERE Tipo = 'Bordado' AND Status IN ('Pendente', 'Em andamento')
              AND (DataHoraInicio IS NULL OR DATE(DataHoraInicio) <= ?)) AS bordadosHoje,

           (SELECT COUNT(*) FROM (
              SELECT p.Codigo
              FROM Produto p
              INNER JOIN TipoDeProduto t ON t.IdTipoProduto = p.fk_TipoDeProduto_IdTipoProduto
              LEFT JOIN Estoque e ON e.fk_Produto_Codigo = p.Codigo
              WHERE p.Ativo = TRUE AND t.Nome = 'Material' AND p.EstoqueMinimo IS NOT NULL
              GROUP BY p.Codigo, p.EstoqueMinimo
              HAVING COALESCE(SUM(e.Saldo), 0) < p.EstoqueMinimo
            ) abaixo) AS abaixoDoMinimo`,
        [hoje, hoje]);
    return linhas[0];
}

/**
 * Pedidos que pedem atenção, com o prazo que importa para cada um:
 *   em aberto (orçamento) → a VALIDADE: venceu, vence hoje, vence logo
 *   fechado               → a ENTREGA: atrasado ou entrega nos próximos dias
 * O texto ("Atrasado 2 dias") é montado em JavaScript (servicos/prazo.js);
 * daqui sai só a data e quantos dias faltam.
 */
// LIMIT e INTERVAL recebem texto ("8", não 8): o mysql2 manda número como
// DOUBLE no execute(), e o MySQL 8 recusa DOUBLE no LIMIT
// ("Incorrect arguments to mysqld_stmt_execute").
async function listarPedidosEmAtencao(hoje, { diasParaFrente = 7, limite = 8 } = {}) {
    const [linhas] = await pool.execute(
        `SELECT p.NumeroPedido AS id,
                CONCAT(YEAR(p.DataPedido), '-', LPAD(p.NumeroPedido, 4, '0')) AS numero,
                c.Nome AS cliente,
                (p.Status = 'Aberto') AS emAberto,
                -- Mesmas palavras do PedidoRepository (a Etiqueta da tela conhece estas)
                CASE
                  WHEN p.Status = 'Aberto' AND p.DataValidade < ? THEN 'Expirado'
                  WHEN p.Status = 'Aberto'      THEN 'Negociação'
                  WHEN p.Status = 'Em producao' THEN 'Em produção'
                  ELSE p.Status
                END AS situacao,
                DATE_FORMAT(prazo.data, '%Y-%m-%d') AS data,
                DATEDIFF(prazo.data, ?) AS dias
         FROM Pedido p
         INNER JOIN Clientes c ON c.IdCliente = p.fk_Cliente_IdCliente
         -- O prazo de cada pedido, numa coluna só
         INNER JOIN (
            SELECT NumeroPedido,
                   IF(Status = 'Aberto', DataValidade, DataEntrega) AS data
            FROM Pedido
         ) prazo ON prazo.NumeroPedido = p.NumeroPedido
         WHERE p.Status NOT IN ${ENCERRADOS}
           AND prazo.data IS NOT NULL
           AND prazo.data <= ? + INTERVAL ? DAY
           -- Orçamento vencido há mais de uma semana já não é atenção: é arquivo.
           AND (p.Status <> 'Aberto' OR prazo.data >= ? - INTERVAL 7 DAY)
         ORDER BY prazo.data, p.NumeroPedido
         LIMIT ?`,
        [hoje, hoje, hoje, String(diasParaFrente), hoje, String(limite)]);
    return linhas.map((linha) => ({ ...linha, emAberto: Boolean(linha.emAberto), dias: Number(linha.dias) }));
}

/**
 * Fila de bordado de hoje: o que está pendente ou em andamento e já podia
 * ter começado (sem horário marcado também entra: é fila).
 */
async function listarBordadosDeHoje(hoje, limite = 8) {
    const [linhas] = await pool.execute(
        `SELECT t.IdTarefa AS id,
                DATE_FORMAT(t.DataHoraInicio, '%H:%i') AS hora,
                t.Nome AS titulo,
                t.Maquina AS maquina,
                ios.Quantidade AS pecas,
                f.Nome AS profissional
         FROM Tarefas t
         LEFT JOIN ItensOrdemServico ios ON ios.IdItemOS = t.fk_ItensOrdemServico_IdItemOS
         LEFT JOIN Funcionarios f ON f.Matricula = t.fk_Funcionarios_Matricula
         WHERE t.Tipo = 'Bordado'
           AND t.Status IN ('Pendente', 'Em andamento')
           AND (t.DataHoraInicio IS NULL OR DATE(t.DataHoraInicio) <= ?)
         ORDER BY t.DataHoraInicio IS NULL, t.DataHoraInicio, t.IdTarefa
         LIMIT ?`,
        [hoje, String(limite)]);
    return linhas;
}

module.exports = { contarIndicadores, listarPedidosEmAtencao, listarBordadosDeHoje };
