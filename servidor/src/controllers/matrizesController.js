const banco = require('../database/connections');

const FORMATOS = ['DST', 'PES', 'EMB', 'JEF', 'EXP', 'VP3', 'HUS', 'XXX'];

function validarDadosMatriz(dados) {
    if (!dados.nome?.trim()) {
        return 'Informe o nome da matriz.';
    }

    if (dados.nome.trim().length > 50) {
        return 'O nome deve ter no máximo 50 caracteres.';
    }

    if (!dados.desenvolvedor?.trim()) {
        return 'Informe quem desenvolveu a matriz.';
    }

    if (dados.observacao && dados.observacao.length > 500) {
        return 'A observação deve ter no máximo 500 caracteres.';
    }

    return null;
}

function validarVersao(versao) {
    if (!versao.arquivoNome?.trim()) {
        return 'Informe o nome do arquivo.';
    }

    const formato = String(versao.formato || '').toUpperCase();

    if (!FORMATOS.includes(formato)) {
        return 'Formato de arquivo não permitido.';
    }

    if (!Number.isInteger(Number(versao.pontos)) || Number(versao.pontos) <= 0) {
        return 'O número de pontos deve ser um inteiro maior que zero.';
    }

    if (!versao.arquivoBase64) {
        return 'Envie o arquivo da matriz.';
    }

    return null;
}

function converterArquivo(base64) {
    const conteudo = String(base64).replace(/^data:.*?;base64,/, '');

    if (!conteudo || !/^[A-Za-z0-9+/=\r\n]+$/.test(conteudo)) {
        throw new Error('O conteúdo do arquivo é inválido.');
    }

    return Buffer.from(conteudo, 'base64');
}

function mapearVersao(v) {
    return {
        id: v.IdVersao,
        numero: v.NumeroVersao,
        arquivoNome: v.ArquivoNome,
        formato: v.Formato,
        pontos: v.Pontos,
        data: v.DataEnvio,
        situacao: v.Situacao,
        observacao: v.Observacao || '',
    };
}

function mapearMatriz(m, versoes, usos = []) {
    return {
        id: m.IdMatriz,
        nome: m.Nome,
        desenvolvedor: m.Desenvolvedor || '',
        observacao: m.Observacao || '',
        preview: m.Imagem || '',
        versoes: versoes.map(mapearVersao),
        usos,
    };
}

// GET /matrizes
async function listar(req, res, next) {
    try {
        const [matrizes] = await banco.execute(`
            SELECT
                IdMatriz,
                Nome,
                Pontos,
                Imagem,
                Observacao,
                Desenvolvedor
            FROM Matriz
            ORDER BY Nome
        `);

        const [versoes] = await banco.execute(`
            SELECT
                IdVersao,
                fk_Matriz_IdMatriz,
                NumeroVersao,
                ArquivoNome,
                Formato,
                Pontos,
                DATE_FORMAT(DataEnvio, '%Y-%m-%d') AS DataEnvio,
                Situacao,
                Observacao
            FROM MatrizVersao
            ORDER BY NumeroVersao DESC
        `);

        const [usos] = await banco.execute(`
            SELECT
                b.fk_Matriz_IdMatriz AS idMatriz,
                p.NumeroPedido AS pedido,
                c.Nome AS cliente,
                p.Status AS situacao
            FROM Bordado b
            INNER JOIN ItemPedido i
                ON i.fk_Bordado_IdBordado = b.IdBordado
            INNER JOIN Pedido p
                ON p.NumeroPedido = i.fk_Pedido_NumeroPedido
            INNER JOIN Clientes c
                ON c.IdCliente = p.fk_Cliente_IdCliente
            WHERE b.fk_Matriz_IdMatriz IS NOT NULL
            ORDER BY p.NumeroPedido DESC
        `);

        const resultado = matrizes.map((m) => {
            const versoesDaMatriz = versoes.filter(
                (v) => v.fk_Matriz_IdMatriz === m.IdMatriz
            );

            const usosDaMatriz = usos
                .filter((u) => u.idMatriz === m.IdMatriz)
                .map((u) => ({
                    pedido: u.pedido,
                    cliente: u.cliente,
                    situacao: u.situacao,
                }));

            return mapearMatriz(m, versoesDaMatriz, usosDaMatriz);
        });

        res.json(resultado);
    } catch (erro) {
        next(erro);
    }
}

// GET /matrizes/:id
async function buscar(req, res, next) {
    try {
        const [matrizes] = await banco.execute(
            `SELECT * FROM Matriz WHERE IdMatriz = ?`,
            [req.params.id]
        );

        if (!matrizes.length) {
            return res.status(404).json({ erro: 'Matriz não encontrada.' });
        }

        const [versoes] = await banco.execute(`
            SELECT
                IdVersao,
                NumeroVersao,
                ArquivoNome,
                Formato,
                Pontos,
                DATE_FORMAT(DataEnvio, '%Y-%m-%d') AS DataEnvio,
                Situacao,
                Observacao
            FROM MatrizVersao
            WHERE fk_Matriz_IdMatriz = ?
            ORDER BY NumeroVersao DESC
        `, [req.params.id]);

        res.json(mapearMatriz(matrizes[0], versoes));
    } catch (erro) {
        next(erro);
    }
}

// POST /matrizes
// Cria a matriz e sua primeira versão na mesma transação.
async function criar(req, res, next) {
    const dados = req.body;
    const erroMatriz = validarDadosMatriz(dados);
    const erroVersao = validarVersao(dados.versao || {});

    if (erroMatriz || erroVersao) {
        return res.status(400).json({ erro: erroMatriz || erroVersao });
    }

    let arquivo;

    try {
        arquivo = converterArquivo(dados.versao.arquivoBase64);
    } catch (erro) {
        return res.status(400).json({ erro: erro.message });
    }

    const conexao = await banco.getConnection();

    try {
        await conexao.beginTransaction();

        const [existentes] = await conexao.execute(
            'SELECT IdMatriz FROM Matriz WHERE LOWER(Nome) = LOWER(?)',
            [dados.nome.trim()]
        );

        if (existentes.length) {
            await conexao.rollback();
            return res.status(409).json({
                erro: 'Já existe uma matriz com esse nome.',
            });
        }

        const [resultado] = await conexao.execute(`
            INSERT INTO Matriz
                (Nome, Pontos, Imagem, Observacao, Desenvolvedor)
            VALUES (?, ?, ?, ?, ?)
        `, [
            dados.nome.trim(),
            Number(dados.versao.pontos),
            dados.preview || null,
            dados.observacao?.trim() || null,
            dados.desenvolvedor.trim(),
        ]);

        const situacao = dados.versao.vigente ? 'vigente' : 'revisao';

        const [versao] = await conexao.execute(`
            INSERT INTO MatrizVersao (
                fk_Matriz_IdMatriz,
                NumeroVersao,
                ArquivoNome,
                Formato,
                Pontos,
                DataEnvio,
                Situacao,
                Observacao,
                Arquivo
            )
            VALUES (?, 1, ?, ?, ?, CURDATE(), ?, ?, ?)
        `, [
            resultado.insertId,
            dados.versao.arquivoNome,
            String(dados.versao.formato).toUpperCase(),
            Number(dados.versao.pontos),
            situacao,
            dados.versao.observacao || null,
            arquivo,
        ]);

        await conexao.commit();

        res.status(201).json({
            id: resultado.insertId,
            idVersao: versao.insertId,
            mensagem: 'Matriz cadastrada.',
        });
    } catch (erro) {
        await conexao.rollback();
        next(erro);
    } finally {
        conexao.release();
    }
}

// PUT /matrizes/:id
async function atualizar(req, res, next) {
    const erro = validarDadosMatriz(req.body);

    if (erro) {
        return res.status(400).json({ erro });
    }

    try {
        const [resultado] = await banco.execute(`
            UPDATE Matriz
            SET Nome = ?, Desenvolvedor = ?, Observacao = ?, Imagem = ?
            WHERE IdMatriz = ?
        `, [
            req.body.nome.trim(),
            req.body.desenvolvedor.trim(),
            req.body.observacao?.trim() || null,
            req.body.preview || null,
            req.params.id,
        ]);

        if (!resultado.affectedRows) {
            return res.status(404).json({ erro: 'Matriz não encontrada.' });
        }

        res.json({ mensagem: 'Matriz atualizada.' });
    } catch (erroBanco) {
        next(erroBanco);
    }
}

// POST /matrizes/:id/versoes
async function adicionarVersao(req, res, next) {
    const dados = req.body;
    const erro = validarVersao(dados);

    if (erro) {
        return res.status(400).json({ erro });
    }

    let arquivo;

    try {
        arquivo = converterArquivo(dados.arquivoBase64);
    } catch (problema) {
        return res.status(400).json({ erro: problema.message });
    }

    const conexao = await banco.getConnection();

    try {
        await conexao.beginTransaction();

        const [matrizes] = await conexao.execute(
            'SELECT IdMatriz FROM Matriz WHERE IdMatriz = ? FOR UPDATE',
            [req.params.id]
        );

        if (!matrizes.length) {
            await conexao.rollback();
            return res.status(404).json({ erro: 'Matriz não encontrada.' });
        }

        const [[{ proxima }]] = await conexao.execute(`
            SELECT COALESCE(MAX(NumeroVersao), 0) + 1 AS proxima
            FROM MatrizVersao
            WHERE fk_Matriz_IdMatriz = ?
        `, [req.params.id]);

        if (dados.vigente) {
            await conexao.execute(`
                UPDATE MatrizVersao
                SET Situacao = 'arquivada'
                WHERE fk_Matriz_IdMatriz = ?
                  AND Situacao = 'vigente'
            `, [req.params.id]);
        }

        const situacao = dados.vigente ? 'vigente' : 'revisao';

        const [resultado] = await conexao.execute(`
            INSERT INTO MatrizVersao (
                fk_Matriz_IdMatriz,
                NumeroVersao,
                ArquivoNome,
                Formato,
                Pontos,
                DataEnvio,
                Situacao,
                Observacao,
                Arquivo
            )
            VALUES (?, ?, ?, ?, ?, CURDATE(), ?, ?, ?)
        `, [
            req.params.id,
            proxima,
            dados.arquivoNome,
            String(dados.formato).toUpperCase(),
            Number(dados.pontos),
            situacao,
            dados.observacao || null,
            arquivo,
        ]);

        await conexao.execute(`
            UPDATE Matriz
            SET Pontos = ?
            WHERE IdMatriz = ?
        `, [Number(dados.pontos), req.params.id]);

        await conexao.commit();

        res.status(201).json({
            id: resultado.insertId,
            numero: proxima,
            situacao,
            mensagem: 'Nova versão cadastrada.',
        });
    } catch (problema) {
        await conexao.rollback();
        next(problema);
    } finally {
        conexao.release();
    }
}

// PATCH /matrizes/:id/versoes/:idVersao/situacao
async function alterarSituacaoVersao(req, res, next) {
    const { situacao } = req.body;

    if (!['vigente', 'arquivada'].includes(situacao)) {
        return res.status(400).json({ erro: 'Situação inválida.' });
    }

    const conexao = await banco.getConnection();

    try {
        await conexao.beginTransaction();

        const [versoes] = await conexao.execute(`
            SELECT IdVersao, Situacao
            FROM MatrizVersao
            WHERE IdVersao = ?
              AND fk_Matriz_IdMatriz = ?
            FOR UPDATE
        `, [req.params.idVersao, req.params.id]);

        if (!versoes.length) {
            await conexao.rollback();
            return res.status(404).json({ erro: 'Versão não encontrada.' });
        }

        if (situacao === 'vigente') {
            await conexao.execute(`
                UPDATE MatrizVersao
                SET Situacao = 'arquivada'
                WHERE fk_Matriz_IdMatriz = ?
                  AND Situacao = 'vigente'
            `, [req.params.id]);
        } else if (versoes[0].Situacao === 'vigente') {
            await conexao.rollback();
            return res.status(400).json({
                erro: 'Escolha outra versão vigente antes de arquivar esta.',
            });
        }

        await conexao.execute(`
            UPDATE MatrizVersao
            SET Situacao = ?
            WHERE IdVersao = ?
        `, [situacao, req.params.idVersao]);

        await conexao.commit();

        res.json({ mensagem: 'Situação da versão atualizada.' });
    } catch (erro) {
        await conexao.rollback();
        next(erro);
    } finally {
        conexao.release();
    }
}

// GET /matrizes/:id/versoes/:idVersao/arquivo
async function baixarArquivo(req, res, next) {
    try {
        const [versoes] = await banco.execute(`
            SELECT ArquivoNome, Formato, Arquivo
            FROM MatrizVersao
            WHERE IdVersao = ?
              AND fk_Matriz_IdMatriz = ?
        `, [req.params.idVersao, req.params.id]);

        if (!versoes.length) {
            return res.status(404).json({ erro: 'Arquivo não encontrado.' });
        }

        const arquivo = versoes[0];
        const nome = arquivo.ArquivoNome.replace(/["\r\n]/g, '');

        res.setHeader('Content-Type', 'application/octet-stream');
        res.setHeader(
            'Content-Disposition',
            `attachment; filename*=UTF-8''${encodeURIComponent(nome)}`
        );

        res.send(arquivo.Arquivo);
    } catch (erro) {
        next(erro);
    }
}

module.exports = {
    listar,
    buscar,
    criar,
    atualizar,
    adicionarVersao,
    alterarSituacaoVersao,
    baixarArquivo,
};