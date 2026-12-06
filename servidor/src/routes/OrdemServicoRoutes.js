// Rotas da ordem de serviço de um pedido (montado em /pedidos/:id/ordem-servico no server.js)
// mergeParams: true deixa este arquivo enxergar o :id do pedido, que vem do server.js.
const express = require('express');
const controller = require('../controllers/ordemServicoController');

const router = express.Router({ mergeParams: true });

router.get('/', controller.buscarOrdem);                          // GET    /pedidos/7/ordem-servico
router.post('/', controller.gerarOrdem);                          // POST   /pedidos/7/ordem-servico
router.post('/tarefas', controller.novaTarefa);                   // POST   /pedidos/7/ordem-servico/tarefas
router.delete('/tarefas/:idTarefa', controller.excluirTarefa);    // DELETE /pedidos/7/ordem-servico/tarefas/4

module.exports = router;
