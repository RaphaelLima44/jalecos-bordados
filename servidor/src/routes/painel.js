// Painel inicial: GET /painel. Qualquer pessoa logada.
// Formato: cliente/src/dados/painel.js.
const { Router } = require('express');

const repo = require('../repositories/PainelRepository');
const { exigirLogin } = require('../middlewares/acesso');
const { hojeNaEmpresa } = require('../servicos/periodo');
const { textoDoPrazo } = require('../servicos/prazo');

const rotas = Router();

rotas.get('/', exigirLogin, async (req, res, next) => {
    try {
        const hoje = hojeNaEmpresa();
        const anoDeHoje = Number(hoje.slice(0, 4));

        const [numeros, pedidos, tarefas] = await Promise.all([
            repo.contarIndicadores(hoje),
            repo.listarPedidosEmAtencao(hoje),
            repo.listarBordadosDeHoje(hoje),
        ]);

        res.json({
            indicadores: [
                { rotulo: 'Pedidos em aberto', valor: Number(numeros.emAberto), unidade: 'pedidos', destino: '/pedidos' },
                { rotulo: 'Pedidos atrasados', valor: Number(numeros.atrasados), unidade: 'pedidos', destino: '/pedidos' },
                { rotulo: 'Tarefas de bordado hoje', valor: Number(numeros.bordadosHoje), unidade: 'tarefas', destino: '/producao' },
                { rotulo: 'Produtos abaixo do mínimo', valor: Number(numeros.abaixoDoMinimo), unidade: 'produtos', destino: '/estoque' },
            ],

            pedidos: pedidos.map((pedido) => ({
                id: pedido.id,
                numero: pedido.numero,
                cliente: pedido.cliente,
                ...textoDoPrazo({ dias: pedido.dias, data: pedido.data, emAberto: pedido.emAberto, anoDeHoje }),
                situacao: pedido.situacao,
            })),

            tarefas: tarefas.map((tarefa) => ({
                id: tarefa.id,
                hora: tarefa.hora ?? 'Na fila',
                titulo: tarefa.titulo,
                // "Máquina 3 · 24 peças · Profissional de bordado 1", sem buracos
                // quando falta uma parte.
                detalhe: [
                    tarefa.maquina,
                    tarefa.pecas ? `${tarefa.pecas} ${tarefa.pecas === 1 ? 'peça' : 'peças'}` : null,
                    tarefa.profissional,
                ].filter(Boolean).join(' · '),
            })),
        });
    } catch (erro) {
        next(erro);
    }
});

module.exports = rotas;
