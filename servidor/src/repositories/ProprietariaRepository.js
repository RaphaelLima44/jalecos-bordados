// Repositório da área da proprietária (super admin). Todo valor vai num ?.
// O formato de cada resposta é o de cliente/src/dados/superAdmin.js.
const pool = require('../database/connections');

/* ==================================================================
   VISÃO GERAL
   ATENÇÃO: os indicadores são uma suposição da equipe, ainda não
   validada com a proprietária (ver o topo de SuperAdminVisaoGeral.jsx).
   As definições abaixo são as que fizemos; mudar uma é mudar só a
   consulta dela.
================================================================== */

// "Faturamento" = valor dos pedidos FECHADOS, pela data do pedido.
// Em aberto ainda é orçamento; cancelado não conta.
const FECHADOS = `('Aprovado', 'Em producao', 'Pronto', 'Enviado', 'Entregue')`;

/**
 * Os números de um mês. inicio e fim são datas 'AAAA-MM-DD' (fim exclusivo).
 *   faturamento  soma dos pedidos fechados do mês
 *   ticket       valor médio desses pedidos
 *   atrasados    pedidos fechados com entrega prevista no mês que ainda
 *                não saíram (orçamento em aberto não tem compromisso de entrega)
 *   pecas        peças das tarefas concluídas no mês (bordado e costura:
 *                a mesma peça bordada e costurada conta duas vezes, como
 *                no gráfico de peças por profissional)
 */
async function numerosDoMes(inicio, fim) {
    const [linhas] = await pool.execute(
        `SELECT
           (SELECT COALESCE(SUM(ValorTotal), 0) FROM Pedido
            WHERE Status IN ${FECHADOS} AND DataPedido >= ? AND DataPedido < ?) AS faturamento,
           (SELECT COALESCE(AVG(ValorTotal), 0) FROM Pedido
            WHERE Status IN ${FECHADOS} AND DataPedido >= ? AND DataPedido < ?) AS ticket,
           (SELECT COUNT(*) FROM Pedido
            WHERE Status IN ('Aprovado', 'Em producao', 'Pronto')
              AND DataEntrega >= ? AND DataEntrega < ?) AS atrasados,
           (SELECT COALESCE(SUM(ios.Quantidade), 0)
            FROM Tarefas t
            INNER JOIN ItensOrdemServico ios ON ios.IdItemOS = t.fk_ItensOrdemServico_IdItemOS
            WHERE t.Status = 'Concluida' AND t.DataHoraFim >= ? AND t.DataHoraFim < ?) AS pecas`,
        [inicio, fim, inicio, fim, inicio, fim, inicio, fim]);
    const linha = linhas[0];
    return {
        faturamento: Math.round(Number(linha.faturamento) * 100) / 100,
        ticket: Math.round(Number(linha.ticket) * 100) / 100,
        atrasados: Number(linha.atrasados),
        pecas: Number(linha.pecas),
    };
}

/**
 * Faturamento de cada unidade em cada mês do intervalo, como o banco
 * devolve: só os pares (mês, unidade) que tiveram venda. Quem alinha com a
 * lista de meses e põe zero nos vazios é servicos/periodo.js.
 * unidadeId NULL = pedido sem unidade (os anteriores à migração 001).
 */
async function faturamentoPorMesEUnidade(inicio, fim) {
    const [linhas] = await pool.execute(
        `SELECT DATE_FORMAT(DataPedido, '%Y-%m') AS mes,
                fk_Unidade_IdUnidade AS unidadeId,
                SUM(ValorTotal) AS valor
         FROM Pedido
         WHERE Status IN ${FECHADOS} AND DataPedido >= ? AND DataPedido < ?
         GROUP BY DATE_FORMAT(DataPedido, '%Y-%m'), fk_Unidade_IdUnidade`,
        [inicio, fim]);
    return linhas.map((linha) => ({ ...linha, valor: Number(linha.valor) }));
}

// Todas as unidades, ativas ou não, na ordem do cadastro: a ordem e a cor
// de cada série seguem a unidade, nunca o ranking.
async function listarUnidadesParaSeries() {
    const [linhas] = await pool.execute(
        'SELECT IdUnidade AS id, Nome AS nome, Ativa AS ativa FROM Unidade ORDER BY IdUnidade');
    return linhas.map((linha) => ({ ...linha, ativa: Boolean(linha.ativa) }));
}

/*
 * Peças produzidas no período, agrupadas por máquina ou por profissional.
 *
 * NOME DE COLUNA NÃO ENTRA EM "?" (o ? só serve para valor). Então a coluna
 * do GROUP BY sai desta lista fechada, escrita aqui no código. O que vem da
 * requisição nunca é colado no SQL: no máximo escolhe uma das chaves daqui,
 * e chave que não existe é erro.
 */
const AGRUPAMENTOS = {
    maquina: {
        coluna: `COALESCE(NULLIF(TRIM(t.Maquina), ''), 'Sem máquina informada')`,
        filtro: `t.Tipo = 'Bordado'`,
    },
    profissional: {
        coluna: `COALESCE(f.Nome, 'Sem profissional informado')`,
        filtro: 'TRUE',
    },
};

async function pecasProduzidasPor(agrupamento, inicio, fim) {
    // hasOwn e não AGRUPAMENTOS[x]: "toString" ou "__proto__" não são agrupamentos.
    if (!Object.hasOwn(AGRUPAMENTOS, agrupamento)) {
        throw new Error(`pecasProduzidasPor: agrupamento desconhecido "${agrupamento}".`);
    }
    const escolha = AGRUPAMENTOS[agrupamento];
    const [linhas] = await pool.execute(
        `SELECT ${escolha.coluna} AS nome, SUM(ios.Quantidade) AS valor
         FROM Tarefas t
         INNER JOIN ItensOrdemServico ios ON ios.IdItemOS = t.fk_ItensOrdemServico_IdItemOS
         LEFT JOIN Funcionarios f ON f.Matricula = t.fk_Funcionarios_Matricula
         WHERE t.Status = 'Concluida' AND ${escolha.filtro}
           AND t.DataHoraFim >= ? AND t.DataHoraFim < ?
         GROUP BY nome
         ORDER BY valor DESC, nome`,
        [inicio, fim]);
    return linhas.map((linha) => ({ nome: linha.nome, valor: Number(linha.valor) }));
}

/* ==================================================================
   TABELAS DE PREÇO
================================================================== */

const COLUNAS_TABELA = `
    IdTabela AS id, Nome AS nome, Tipo AS tipo,
    DATE_FORMAT(InicioVigencia, '%Y-%m-%d') AS inicio,
    DATE_FORMAT(FimVigencia, '%Y-%m-%d') AS fim,
    Situacao AS situacao`;

/** As tabelas com preços e regras. id = undefined lista todas. */
async function listarTabelas(id, conexao = pool) {
    const filtro = id === undefined ? '' : 'WHERE IdTabela = ?';
    const valores = id === undefined ? [] : [id];

    const [tabelas] = await conexao.execute(
        `SELECT ${COLUNAS_TABELA} FROM TabelaDePreco ${filtro} ORDER BY Situacao, Nome`, valores);
    if (tabelas.length === 0) return [];

    const ids = tabelas.map((t) => t.id);
    const marcas = ids.map(() => '?').join(', '); // um ? por id, nunca o id colado

    const [precos] = await conexao.execute(
        `SELECT i.fk_TabelaDePreco_IdTabela AS tabelaId, pr.Codigo AS codigo,
                CONCAT_WS(' ', pr.Nome, pr.Tamanho) AS produto, i.Preco AS preco
         FROM ItemTabelaDePreco i
         INNER JOIN Produto pr ON pr.Codigo = i.fk_Produto_Codigo
         WHERE i.fk_TabelaDePreco_IdTabela IN (${marcas})
         ORDER BY pr.Nome, pr.Tamanho, pr.Codigo`, ids);

    const [regras] = await conexao.execute(
        `SELECT IdRegra AS id, fk_TabelaDePreco_IdTabela AS tabelaId,
                QuantidadeMinima AS minimo, TipoDesconto AS tipo, Valor AS valor
         FROM RegraDesconto
         WHERE fk_TabelaDePreco_IdTabela IN (${marcas})
         ORDER BY QuantidadeMinima`, ids);

    return tabelas.map((tabela) => ({
        ...tabela,
        precos: precos
            .filter((p) => p.tabelaId === tabela.id)
            .map(({ codigo, produto, preco }) => ({ codigo, produto, preco: Number(preco) })),
        regras: regras
            .filter((r) => r.tabelaId === tabela.id)
            .map(({ id: idRegra, minimo, tipo, valor }) => ({ id: idRegra, minimo, tipo, valor: Number(valor) })),
    }));
}

const mesmaRegra = (a, b) =>
    a.minimo === b.minimo && a.tipo === b.tipo && Math.round(a.valor * 100) === Math.round(b.valor * 100);

/**
 * Grava a tabela inteira (cabeçalho, preços e regras) numa TRANSAÇÃO.
 * São várias gravações: se a conexão cair no meio, sem transação a tabela
 * ficaria sem regra nenhuma e todo mundo pagaria o preço cheio. Com ela, ou
 * grava tudo ou não grava nada.
 *
 * Regras e pedidos antigos: o pedido guarda o desconto congelado
 * (ItemPedido.ValorDesconto) e aponta para a regra usada. Por isso uma regra
 * NUNCA é alterada no lugar, só mantida ou trocada:
 *   - regra que veio igual (mesmo id, mesmos valores) fica, com o mesmo id;
 *   - regra mudada ou removida é apagada (o pedido que a usou fica com
 *     fk NULL e continua com o valor do desconto);
 *   - regra mudada ou nova é inserida com id novo.
 * Alterar no lugar faria o pedido antigo apontar para uma regra que diz
 * outra coisa. E apagar antes de inserir evita colisão no UNIQUE
 * (tabela, quantidade mínima) quando a proprietária troca duas faixas.
 *
 * Preços: produto que veio é gravado (cria ou atualiza). Produto que não
 * veio NÃO é apagado: apagar o ItemTabelaDePreco tiraria a origem do preço
 * dos pedidos antigos.
 *
 * Devolve o id da tabela, ou null se o id informado não existe.
 */
async function salvarTabela(tabela, id) {
    const conexao = await pool.getConnection();
    try {
        await conexao.beginTransaction();

        const cabecalho = [tabela.nome, tabela.tipo, tabela.inicio, tabela.fim ?? null, tabela.situacao];
        let idTabela = id;
        if (id === undefined) {
            const [resultado] = await conexao.execute(
                `INSERT INTO TabelaDePreco (Nome, Tipo, InicioVigencia, FimVigencia, Situacao)
                 VALUES (?, ?, ?, ?, ?)`, cabecalho);
            idTabela = resultado.insertId;
        } else {
            const [resultado] = await conexao.execute(
                `UPDATE TabelaDePreco
                 SET Nome = ?, Tipo = ?, InicioVigencia = ?, FimVigencia = ?, Situacao = ?
                 WHERE IdTabela = ?`, [...cabecalho, id]);
            if (resultado.affectedRows === 0) {
                await conexao.rollback();
                return null;
            }
        }

        for (const item of tabela.precos) {
            await conexao.execute(
                `INSERT INTO ItemTabelaDePreco (Preco, fk_Produto_Codigo, fk_TabelaDePreco_IdTabela)
                 VALUES (?, ?, ?)
                 ON DUPLICATE KEY UPDATE Preco = VALUES(Preco)`,
                [item.preco, item.codigo, idTabela]);
        }

        // FOR UPDATE: duas abas salvando a mesma tabela não se atropelam.
        const [existentes] = await conexao.execute(
            `SELECT IdRegra AS id, QuantidadeMinima AS minimo, TipoDesconto AS tipo, Valor AS valor
             FROM RegraDesconto WHERE fk_TabelaDePreco_IdTabela = ? FOR UPDATE`, [idTabela]);

        const mantidas = new Set();
        for (const regra of tabela.regras) {
            const igual = existentes.find((e) => e.id === regra.id && mesmaRegra(
                { minimo: e.minimo, tipo: e.tipo, valor: Number(e.valor) }, regra));
            if (igual) mantidas.add(igual.id);
        }

        for (const existente of existentes) {
            if (!mantidas.has(existente.id)) {
                await conexao.execute('DELETE FROM RegraDesconto WHERE IdRegra = ?', [existente.id]);
            }
        }
        for (const regra of tabela.regras) {
            if (!mantidas.has(regra.id)) {
                await conexao.execute(
                    `INSERT INTO RegraDesconto (QuantidadeMinima, TipoDesconto, Valor, fk_TabelaDePreco_IdTabela)
                     VALUES (?, ?, ?, ?)`,
                    [regra.minimo, regra.tipo, regra.valor, idTabela]);
            }
        }

        await conexao.commit();
        return idTabela;
    } catch (erro) {
        await conexao.rollback();
        throw erro;
    } finally {
        // Sem isto a conexão nunca volta para o pool: na décima gravação o
        // pool (connectionLimit 10) esgota e o servidor inteiro trava.
        conexao.release();
    }
}

/* ==================================================================
   UNIDADES E ALMOXARIFADOS (RF-11)
================================================================== */

const COLUNAS_ALMOXARIFADO = `
    a.IdAlmoxarifado AS id, a.Nome AS nome, COALESCE(a.Descricao, '') AS descricao, a.Tipo AS tipo`; // a tela espera texto, nunca null

/** As unidades com os almoxarifados de cada uma. id = undefined lista todas. */
async function listarUnidades(id) {
    const filtro = id === undefined ? '' : 'WHERE u.IdUnidade = ?';
    const [unidades] = await pool.execute(
        `SELECT u.IdUnidade AS id, u.Nome AS nome, u.Tipo AS tipo,
                m.Nome AS cidade, u.Ativa AS ativa
         FROM Unidade u
         LEFT JOIN Municipios m ON m.IdMunicipio = u.fk_Municipios_IdMunicipio
         ${filtro}
         ORDER BY u.IdUnidade`, id === undefined ? [] : [id]);

    const [almoxarifados] = await pool.execute(
        `SELECT ${COLUNAS_ALMOXARIFADO}, a.fk_Unidade_IdUnidade AS unidadeId
         FROM Almoxarifado a
         WHERE a.fk_Unidade_IdUnidade IS NOT NULL
         ORDER BY a.Nome`);

    return unidades.map((unidade) => ({
        ...unidade,
        cidade: unidade.cidade ?? '',
        ativa: Boolean(unidade.ativa),
        almoxarifados: almoxarifados
            .filter((a) => a.unidadeId === unidade.id)
            .map(({ unidadeId, ...almoxarifado }) => almoxarifado),
    }));
}

/**
 * A tela de filiais tem a cidade como texto livre; o banco guarda o
 * município (fk). Procura pelo nome, sem diferença de maiúsculas e acentos.
 * Devolve { id } (id null para cidade em branco) ou { erro }.
 */
async function acharMunicipio(cidade) {
    if (!cidade) return { id: null };
    const [linhas] = await pool.execute(
        `SELECT m.IdMunicipio AS id, e.Sigla AS uf
         FROM Municipios m INNER JOIN Estados e ON e.IdEstado = m.fk_Estado_IdEstado
         WHERE m.Nome = ?`, [cidade]);
    if (linhas.length === 0) {
        return { erro: `Não encontrei a cidade "${cidade}" no cadastro de municípios. Confira a grafia.` };
    }
    if (linhas.length > 1) {
        const ufs = linhas.map((l) => l.uf).join(', ');
        return { erro: `Existe mais de uma cidade chamada "${cidade}" (${ufs}). Peça para a equipe ligar a unidade ao município certo.` };
    }
    return { id: linhas[0].id };
}

/** Cria (id undefined) ou altera a unidade. Devolve o id, ou null se não existe. */
async function salvarUnidade({ nome, tipo, ativa, idMunicipio }, id) {
    const valores = [nome, tipo, ativa, idMunicipio];
    if (id === undefined) {
        const [resultado] = await pool.execute(
            'INSERT INTO Unidade (Nome, Tipo, Ativa, fk_Municipios_IdMunicipio) VALUES (?, ?, ?, ?)', valores);
        return resultado.insertId;
    }
    const [resultado] = await pool.execute(
        `UPDATE Unidade SET Nome = ?, Tipo = ?, Ativa = ?, fk_Municipios_IdMunicipio = ?
         WHERE IdUnidade = ?`, [...valores, id]);
    return resultado.affectedRows === 0 ? null : id;
}

async function unidadeExiste(id) {
    const [linhas] = await pool.execute('SELECT 1 FROM Unidade WHERE IdUnidade = ?', [id]);
    return linhas.length > 0;
}

/**
 * Cria ou altera um almoxarifado da unidade. Grava Tipo E Proprio: o código
 * de estoque ainda lê o booleano (migração 002). 'De filial' é estoque da
 * empresa guardado em outra unidade, então conta como próprio.
 * Devolve o almoxarifado salvo, ou null se ele não é desta unidade.
 */
async function salvarAlmoxarifado(idUnidade, { nome, descricao, tipo }, id) {
    const proprio = tipo !== 'Externo';
    if (id === undefined) {
        const [resultado] = await pool.execute(
            `INSERT INTO Almoxarifado (Nome, Descricao, Tipo, Proprio, fk_Unidade_IdUnidade)
             VALUES (?, ?, ?, ?, ?)`, [nome, descricao, tipo, proprio, idUnidade]);
        id = resultado.insertId;
    } else {
        // "AND unidade = ?": o id do almoxarifado vem da URL; sem isso daria
        // para alterar o almoxarifado de outra unidade trocando o número.
        const [resultado] = await pool.execute(
            `UPDATE Almoxarifado SET Nome = ?, Descricao = ?, Tipo = ?, Proprio = ?
             WHERE IdAlmoxarifado = ? AND fk_Unidade_IdUnidade = ?`,
            [nome, descricao, tipo, proprio, id, idUnidade]);
        if (resultado.affectedRows === 0) return null;
    }
    const [linhas] = await pool.execute(
        `SELECT ${COLUNAS_ALMOXARIFADO} FROM Almoxarifado a WHERE a.IdAlmoxarifado = ?`, [id]);
    return linhas[0];
}

module.exports = {
    AGRUPAMENTOS,
    numerosDoMes,
    faturamentoPorMesEUnidade,
    listarUnidadesParaSeries,
    pecasProduzidasPor,
    listarTabelas,
    salvarTabela,
    listarUnidades,
    acharMunicipio,
    salvarUnidade,
    unidadeExiste,
    salvarAlmoxarifado,
};
