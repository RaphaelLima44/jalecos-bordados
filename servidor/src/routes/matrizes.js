const express = require('express');
const controller = require('../controllers/matrizesController');
const { exigirLogin } = require('../middlewares/acesso');

const router = express.Router();

router.get('/', exigirLogin, controller.listar);
router.get('/:id', exigirLogin, controller.buscar);
router.post('/', exigirLogin, controller.criar);
router.put('/:id', exigirLogin, controller.atualizar);

router.post('/:id/versoes', exigirLogin, controller.adicionarVersao);

router.patch(
    '/:id/versoes/:idVersao/situacao',
    exigirLogin,
    controller.alterarSituacaoVersao
);

router.get(
    '/:id/versoes/:idVersao/arquivo',
    exigirLogin,
    controller.baixarArquivo
);

module.exports = router;