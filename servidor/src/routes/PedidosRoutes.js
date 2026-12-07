
const express = require('express');
const pedidos = require('../controllers/pedidosController');
const pagamentos = require('../controllers/pagamentosController');
const apoio = require('../controllers/apoioPedidoController');
const { exigirLogin, exigirPermissao } = require('../middlewares/acesso');

const router = express.Router();


router.get('/apoio/clientes', exigirLogin, apoio.buscarClientes);             
router.get('/apoio/almoxarifados', exigirLogin, apoio.listarAlmoxarifados);    
router.get('/apoio/responsaveis', exigirLogin, apoio.listarResponsaveis);      

// Pedido
router.get('/', exigirLogin, pedidos.listarPedidos);                           
router.post('/', exigirLogin, pedidos.inserirPedido);                         
router.get('/:id', exigirLogin, pedidos.buscarPedido);                         
router.put('/:id', exigirLogin, pedidos.atualizarPedido);                      // botão "Salvar alterações" (só em aberto)
router.patch('/:id', exigirLogin, pedidos.atualizarSituacao);                 
router.delete('/:id', exigirLogin, pedidos.excluirPedido);                     

// Itens e estoque
router.delete('/:id/itens/:idItem', exigirLogin, pedidos.removerItem);         
router.get('/:id/disponibilidade', exigirLogin, pedidos.disponibilidade);      
router.post('/:id/fechar', exigirLogin, pedidos.fecharPedido);                 
router.post('/:id/producao', exigirLogin, pedidos.enviarParaProducao);         

// Pagamentos
router.post('/:id/pagamentos', exigirLogin, pagamentos.lancarPagamento);                           
router.post('/:id/pagamentos/:idPagamento/estornar', exigirLogin, exigirPermissao('estornar_pagamento'), pagamentos.estornarPagamento);   

// Expedição e aviso ao cliente
router.patch('/:id/nota-fiscal', exigirLogin, pedidos.registrarNotaFiscal);   
router.post('/:id/postagem', exigirLogin, pedidos.registrarPostagem);          
router.patch('/:id/comunicado', exigirLogin, pedidos.registrarComunicacao);    

module.exports = router;
