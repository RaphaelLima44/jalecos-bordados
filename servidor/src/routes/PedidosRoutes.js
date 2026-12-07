
const express = require('express');
const pedidos = require('../controllers/pedidosController');
const pagamentos = require('../controllers/pagamentosController');
const apoio = require('../controllers/apoioPedidoController');

const router = express.Router();


router.get('/apoio/clientes', apoio.buscarClientes);             
router.get('/apoio/almoxarifados', apoio.listarAlmoxarifados);    
router.get('/apoio/responsaveis', apoio.listarResponsaveis);      

// Pedido
router.get('/', pedidos.listarPedidos);                           
router.post('/', pedidos.inserirPedido);                         
router.get('/:id', pedidos.buscarPedido);                         
router.put('/:id', pedidos.atualizarPedido);                      // botão "Salvar alterações" (só em aberto)
router.patch('/:id', pedidos.atualizarSituacao);                 
router.delete('/:id', pedidos.excluirPedido);                     

// Itens e estoque
router.delete('/:id/itens/:idItem', pedidos.removerItem);         
router.get('/:id/disponibilidade', pedidos.disponibilidade);      
router.post('/:id/fechar', pedidos.fecharPedido);                 
router.post('/:id/producao', pedidos.enviarParaProducao);         

// Pagamentos
router.post('/:id/pagamentos', pagamentos.lancarPagamento);                           
router.post('/:id/pagamentos/:idPagamento/estornar', pagamentos.estornarPagamento);   

// Expedição e aviso ao cliente
router.patch('/:id/nota-fiscal', pedidos.registrarNotaFiscal);   
router.post('/:id/postagem', pedidos.registrarPostagem);          
router.patch('/:id/comunicado', pedidos.registrarComunicacao);    

module.exports = router;
