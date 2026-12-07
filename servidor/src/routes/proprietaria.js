// Área da proprietária (super admin). Formatos: cliente/src/dados/superAdmin.js.
//
// TODAS as rotas deste arquivo passam por exigirLogin e exigirProprietaria
// (o rotas.use logo abaixo). É isso que cumpre o RF-02, não o menu do React.
const { Router } = require('express');

const repo = require('../repositories/ProprietariaRepository');
const { exigirLogin, exigirProprietaria } = require('../middlewares/acesso');
const periodo = require('../servicos/periodo');
const validar = require('../servicos/validarProprietaria');

const rotas = Router();
rotas.use(exigirLogin, exigirProprietaria);

/* ------------------------------------------------------------------
   GET /proprietaria/visao-geral?de=AAAA-MM&ate=AAAA-MM
   Indicadores: sempre do último mês fechado, comparado com o anterior.
   Gráficos: o período pedido.
------------------------------------------------------------------- */
rotas.get('/visao-geral', async (req, res, next) => {
    try {
        const pedido = periodo.validarPeriodo(req.query.de, req.query.ate);
        if (pedido.erro) return res.status(400).json({ erro: pedido.erro });

        const mes = periodo.ultimoMesFechado();
        const anterior = periodo.mesAnterior(mes);
        const inicioGraficos = `${pedido.de}-01`;
        const fimGraficos = periodo.inicioDoMesSeguinte(pedido.ate);

        const [doMes, doAnterior, faturamento, unidades, porMaquina, porProfissional] = await Promise.all([
            repo.numerosDoMes(`${mes}-01`, periodo.inicioDoMesSeguinte(mes)),
            repo.numerosDoMes(`${anterior}-01`, periodo.inicioDoMesSeguinte(anterior)),
            repo.faturamentoPorMesEUnidade(inicioGraficos, fimGraficos),
            repo.listarUnidadesParaSeries(),
            repo.pecasProduzidasPor('maquina', inicioGraficos, fimGraficos),
            repo.pecasProduzidasPor('profissional', inicioGraficos, fimGraficos),
        ]);

        // A lista de meses sai do código, nunca do resultado da consulta.
        const mesesChave = periodo.mesesEntre(pedido.de, pedido.ate);

        // Uma série por unidade ativa (mesmo sem venda: linha no zero) e por
        // unidade inativa que vendeu no período. Pedido sem unidade (os de
        // antes da migração 001) vira a série "Sem unidade", só se houver:
        // sem ela a soma do gráfico não bateria com o faturamento.
        const vendeu = new Set(faturamento.map((linha) => linha.unidadeId));
        const series = unidades
            .filter((u) => u.ativa || vendeu.has(u.id))
            .map((u) => ({ chave: u.id, nome: u.nome }));
        if (vendeu.has(null)) series.push({ chave: null, nome: 'Sem unidade' });

        const alinhadas = periodo.alinharSeries(
            mesesChave,
            series,
            faturamento.map((linha) => ({ serie: linha.unidadeId, mes: linha.mes, valor: linha.valor })),
        );

        res.json({
            mes: periodo.porExtenso(mes),
            mesAnterior: periodo.nomeDoMes(anterior),
            indicadores: [
                { chave: 'faturamento', rotulo: 'Faturamento do mês', valor: doMes.faturamento, anterior: doAnterior.faturamento, formato: 'dinheiro', melhorQuando: 'maior' },
                { chave: 'ticket', rotulo: 'Ticket médio por pedido', valor: doMes.ticket, anterior: doAnterior.ticket, formato: 'dinheiro', melhorQuando: 'maior' },
                { chave: 'atrasados', rotulo: 'Pedidos atrasados', valor: doMes.atrasados, anterior: doAnterior.atrasados, formato: 'numero', unidade: 'pedidos', melhorQuando: 'menor' },
                { chave: 'pecas', rotulo: 'Peças produzidas', valor: doMes.pecas, anterior: doAnterior.pecas, formato: 'numero', unidade: 'peças', melhorQuando: 'maior' },
            ],
            faturamentoPorUnidade: {
                ...periodo.rotulosDosMeses(mesesChave),
                unidades: alinhadas.map((serie) => ({ unidade: serie.nome, valores: serie.valores })),
            },
            pecasPorMaquina: porMaquina,
            pecasPorProfissional: porProfissional,
        });
    } catch (erro) {
        next(erro);
    }
});

/* ------------------------------------------------------------------
   TABELAS DE PREÇO
------------------------------------------------------------------- */
rotas.get('/tabelas-preco', async (req, res, next) => {
    try {
        res.json(await repo.listarTabelas());
    } catch (erro) {
        next(erro);
    }
});

async function salvarTabela(req, res, next, id) {
    try {
        const resultado = validar.validarTabela(req.body);
        if (resultado.erro) return res.status(400).json({ erro: resultado.erro });

        const idSalvo = await repo.salvarTabela(resultado.tabela, id);
        if (idSalvo === null) return res.status(404).json({ erro: 'Tabela de preço não encontrada.' });

        const [salva] = await repo.listarTabelas(idSalvo);
        res.status(id === undefined ? 201 : 200).json(salva);
    } catch (erro) {
        if (erro.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({ erro: 'Um dos produtos da tabela não existe mais no cadastro.' });
        }
        if (erro.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ erro: 'Duas regras com a mesma quantidade mínima. Deixe só uma.' });
        }
        next(erro);
    }
}

rotas.post('/tabelas-preco', (req, res, next) => salvarTabela(req, res, next, undefined));

rotas.put('/tabelas-preco/:id', (req, res, next) => {
    const id = validar.idDaRota(req.params.id);
    if (id === null) return res.status(404).json({ erro: 'Tabela de preço não encontrada.' });
    return salvarTabela(req, res, next, id);
});

/* ------------------------------------------------------------------
   UNIDADES E ALMOXARIFADOS (RF-11)
------------------------------------------------------------------- */
rotas.get('/unidades', async (req, res, next) => {
    try {
        res.json(await repo.listarUnidades());
    } catch (erro) {
        next(erro);
    }
});

async function salvarUnidade(req, res, next, id) {
    try {
        const resultado = validar.validarUnidade(req.body);
        if (resultado.erro) return res.status(400).json({ erro: resultado.erro });

        const municipio = await repo.acharMunicipio(resultado.unidade.cidade);
        if (municipio.erro) return res.status(400).json({ erro: municipio.erro });

        const idSalvo = await repo.salvarUnidade({ ...resultado.unidade, idMunicipio: municipio.id }, id);
        if (idSalvo === null) return res.status(404).json({ erro: 'Unidade não encontrada.' });

        // Devolve a unidade COM os almoxarifados: a tela troca o cartão
        // inteiro pelo que vier aqui.
        const [salva] = await repo.listarUnidades(idSalvo);
        res.status(id === undefined ? 201 : 200).json(salva);
    } catch (erro) {
        if (erro.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ erro: 'Já existe uma unidade com esse nome.' });
        }
        next(erro);
    }
}

rotas.post('/unidades', (req, res, next) => salvarUnidade(req, res, next, undefined));

rotas.put('/unidades/:id', (req, res, next) => {
    const id = validar.idDaRota(req.params.id);
    if (id === null) return res.status(404).json({ erro: 'Unidade não encontrada.' });
    return salvarUnidade(req, res, next, id);
});

async function salvarAlmoxarifado(req, res, next, idAlmoxarifado) {
    try {
        const idUnidade = validar.idDaRota(req.params.idUnidade);
        if (idUnidade === null || !(await repo.unidadeExiste(idUnidade))) {
            return res.status(404).json({ erro: 'Unidade não encontrada.' });
        }

        const resultado = validar.validarAlmoxarifado(req.body);
        if (resultado.erro) return res.status(400).json({ erro: resultado.erro });

        const salvo = await repo.salvarAlmoxarifado(idUnidade, resultado.almoxarifado, idAlmoxarifado);
        if (!salvo) return res.status(404).json({ erro: 'Almoxarifado não encontrado nesta unidade.' });
        res.status(idAlmoxarifado === undefined ? 201 : 200).json(salvo);
    } catch (erro) {
        next(erro);
    }
}

rotas.post('/unidades/:idUnidade/almoxarifados', (req, res, next) =>
    salvarAlmoxarifado(req, res, next, undefined));

rotas.put('/unidades/:idUnidade/almoxarifados/:id', (req, res, next) => {
    const id = validar.idDaRota(req.params.id);
    if (id === null) return res.status(404).json({ erro: 'Almoxarifado não encontrado nesta unidade.' });
    return salvarAlmoxarifado(req, res, next, id);
});

module.exports = rotas;
