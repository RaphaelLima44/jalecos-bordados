// Rotas de pedidos (montado em /pedidos no server.js)
// Só liga MÉTODO + CAMINHO a uma função do controller.
//
// "Adicionar item" (POST /pedidos/:id/itens) e "Cancelar" (POST /pedidos/:id/cancelar)
// estão em routes/pedidos.js, do colega. Não repita esses caminhos aqui.
const express = require('express');
const pedidos = require('../controllers/pedidosController');
const pagamentos = require('../controllers/pagamentosController');
const apoio = require('../controllers/apoioPedidoController');

const router = express.Router();

// Listas de apoio das janelas. Vêm ANTES de '/:id', senão "apoio" seria lido como um id.
router.get('/apoio/clientes', apoio.buscarClientes);              // GET /pedidos/apoio/clientes?busca=jo
router.get('/apoio/almoxarifados', apoio.listarAlmoxarifados);    // GET /pedidos/apoio/almoxarifados
router.get('/apoio/responsaveis', apoio.listarResponsaveis);      // GET /pedidos/apoio/responsaveis

// Pedido
router.get('/', pedidos.listarPedidos);                           // GET    /pedidos
router.post('/', pedidos.inserirPedido);                          // POST   /pedidos
router.get('/:id', pedidos.buscarPedido);                         // GET    /pedidos/7
router.put('/:id', pedidos.atualizarPedido);                      // PUT    /pedidos/7
router.patch('/:id', pedidos.atualizarSituacao);                  // PATCH  /pedidos/7
router.delete('/:id', pedidos.excluirPedido);                     // DELETE /pedidos/7

// Itens e estoque
router.delete('/:id/itens/:idItem', pedidos.removerItem);         // DELETE /pedidos/7/itens/3
router.get('/:id/disponibilidade', pedidos.disponibilidade);      // GET    /pedidos/7/disponibilidade
router.post('/:id/fechar', pedidos.fecharPedido);                 // POST   /pedidos/7/fechar
router.post('/:id/producao', pedidos.enviarParaProducao);         // POST   /pedidos/7/producao

// Pagamentos
router.post('/:id/pagamentos', pagamentos.lancarPagamento);                           // POST /pedidos/7/pagamentos
router.post('/:id/pagamentos/:idPagamento/estornar', pagamentos.estornarPagamento);   // POST /pedidos/7/pagamentos/2/estornar

// Expedição e aviso ao cliente
router.patch('/:id/nota-fiscal', pedidos.registrarNotaFiscal);    // PATCH /pedidos/7/nota-fiscal
router.post('/:id/postagem', pedidos.registrarPostagem);          // POST  /pedidos/7/postagem
router.patch('/:id/comunicado', pedidos.registrarComunicacao);    // PATCH /pedidos/7/comunicado

module.exports = router;
