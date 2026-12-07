const express = require('express');
const controller = require('../controllers/matrizesController');

const router = express.Router();

router.get('/', controller.listar);
router.get('/:id', controller.buscar);
router.post('/', controller.criar);
router.put('/:id', controller.atualizar);

router.post('/:id/versoes', controller.adicionarVersao);

router.patch(
    '/:id/versoes/:idVersao/situacao',
    controller.alterarSituacaoVersao
);

router.get(
    '/:id/versoes/:idVersao/arquivo',
    controller.baixarArquivo
);

module.exports = router;