// Controller de pedidos: Pega → Valida (400) → Confere a regra (404/409) → Chama o repositório → Responde
const repo = require('../repositories/PedidoRepository');
const { idValido, dataValidaOuVazia, hoje, textoOuVazio, vazioParaNulo } = require('./validacoes');

const ORIGENS = ['Loja', 'Site', 'WhatsApp'];

// Situações que podem ser trocadas direto pelo PATCH.
// 'Aberto', 'Aprovado' e 'Cancelado' têm caminho próprio (fechar, estorno, cancelar).
const SITUACOES_LIVRES = ['Em producao', 'Pronto', 'Enviado', 'Entregue'];

// Um item enviado junto na criação (opcional)
function itemValido(item) {
  return item && idValido(item.produtoCodigo) &&
    Number.isInteger(item.quantidade) && item.quantidade > 0 &&
    typeof item.unitario === 'number' && item.unitario >= 0;
}

// Devolve a mensagem do problema, ou null se o cabeçalho estiver ok
function problemaNoCabecalho(corpo = {}) {
  if (!idValido(corpo.clienteId)) return 'Escolha o cliente.';
  if (!ORIGENS.includes(corpo.origem)) return 'A origem precisa ser Loja, Site ou WhatsApp.';
  if (!dataValidaOuVazia(corpo.dataEntrega)) return 'Data de entrega inválida.';
  if (corpo.dataEntrega && corpo.dataEntrega < hoje()) return 'A data de entrega não pode ser antes de hoje.';
  if (!dataValidaOuVazia(corpo.validade)) return 'Data de validade inválida.';
  if (corpo.validade && corpo.validade < hoje()) return 'A validade não pode ser antes de hoje.';
  if (!textoOuVazio(corpo.observacao)) return 'Observação inválida.';
  return null;
}

function cabecalhoParaOBanco(corpo) {
  return {
    clienteId: corpo.clienteId,
    origem: corpo.origem,
    dataEntrega: vazioParaNulo(corpo.dataEntrega),
    validade: vazioParaNulo(corpo.validade),
    observacao: vazioParaNulo(corpo.observacao?.trim?.() ?? corpo.observacao),
  };
}

// Carrega o cabeçalho ou já responde 400/404. Devolve null quando já respondeu.
async function cabecalhoOuResposta(req, res) {
  const id = idValido(req.params.id);
  if (!id) {
    res.status(400).json({ erro: 'ID inválido.' });
    return null;
  }
  const cabecalho = await repo.buscarCabecalho(id);
  if (!cabecalho) {
    res.status(404).json({ erro: 'Pedido não encontrado.' });
    return null;
  }
  return cabecalho;
}

// ---------- GET /pedidos ----------
async function listarPedidos(req, res) {
  return res.json(await repo.listarPedidos());
}

// ---------- GET /pedidos/:id ----------
async function buscarPedido(req, res) {
  const id = idValido(req.params.id);
  if (!id) return res.status(400).json({ erro: 'ID inválido.' });

  const pedido = await repo.buscarPedido(id);
  if (!pedido) return res.status(404).json({ erro: 'Pedido não encontrado.' });
  return res.json(pedido);
}

// ---------- GET /pedidos/:id/disponibilidade (RF-53, RF-54) ----------
async function disponibilidade(req, res) {
  const cabecalho = await cabecalhoOuResposta(req, res);
  if (!cabecalho) return;
  return res.json(await repo.disponibilidadeDoPedido(cabecalho.id));
}

// ---------- POST /pedidos (pop-up "Novo pedido": nasce EM ABERTO) ----------
async function inserirPedido(req, res) {
  const problema = problemaNoCabecalho(req.body);
  if (problema) return res.status(400).json({ erro: problema });

  const itens = req.body.itens ?? [];
  if (!Array.isArray(itens) || !itens.every(itemValido)) {
    return res.status(400).json({ erro: 'Itens inválidos.' });
  }

  const id = await repo.inserirPedido({ ...cabecalhoParaOBanco(req.body), itens });
  return res.status(201).json(await repo.buscarPedido(id));   // 201 = criado
}

// ---------- PUT /pedidos/:id (só em aberto, RF-41) ----------
async function atualizarPedido(req, res) {
  const cabecalho = await cabecalhoOuResposta(req, res);
  if (!cabecalho) return;
  if (cabecalho.status !== 'Aberto') {
    return res.status(409).json({ erro: 'Só dá para editar um pedido em aberto.' });
  }

  const problema = problemaNoCabecalho(req.body);
  if (problema) return res.status(400).json({ erro: problema });

  await repo.atualizarPedido(cabecalho.id, cabecalhoParaOBanco(req.body));
  return res.json(await repo.buscarPedido(cabecalho.id));
}

// ---------- PATCH /pedidos/:id → { "situacao": "Pronto" } ----------
async function atualizarSituacao(req, res) {
  const cabecalho = await cabecalhoOuResposta(req, res);
  if (!cabecalho) return;

  const { situacao } = req.body || {};
  if (!SITUACOES_LIVRES.includes(situacao)) {
    return res.status(400).json({ erro: `Situação inválida. Use: ${SITUACOES_LIVRES.join(', ')}.` });
  }
  if (['Aberto', 'Cancelado'].includes(cabecalho.status)) {
    return res.status(409).json({ erro: 'Feche o pedido antes de mudar a situação.' });
  }

  await repo.atualizarSituacao(cabecalho.id, situacao);
  return res.json(await repo.buscarPedido(cabecalho.id));
}

// ---------- DELETE /pedidos/:id (só em aberto; fechado se cancela) ----------
async function excluirPedido(req, res) {
  const cabecalho = await cabecalhoOuResposta(req, res);
  if (!cabecalho) return;
  if (cabecalho.status !== 'Aberto') {
    return res.status(409).json({ erro: 'Pedido fechado não se exclui: use Cancelar pedido.' });
  }

  await repo.excluirPedido(cabecalho.id);
  return res.status(204).send();   // 204 = deu certo, sem corpo
}

// ---------- DELETE /pedidos/:id/itens/:idItem (só em aberto) ----------
async function removerItem(req, res) {
  const cabecalho = await cabecalhoOuResposta(req, res);
  if (!cabecalho) return;

  const idItem = idValido(req.params.idItem);
  if (!idItem) return res.status(400).json({ erro: 'Item inválido.' });
  if (cabecalho.status !== 'Aberto') {
    return res.status(409).json({ erro: 'Só dá para remover item de um pedido em aberto.' });
  }

  if (!(await repo.removerItem(cabecalho.id, idItem))) {
    return res.status(404).json({ erro: 'Item não encontrado neste pedido.' });
  }
  return res.json(await repo.buscarPedido(cabecalho.id));
}

// ---------- POST /pedidos/:id/fechar → { "almoxarifadoId": 2 } (RF-15) ----------
async function fecharPedido(req, res) {
  const cabecalho = await cabecalhoOuResposta(req, res);
  if (!cabecalho) return;

  const almoxarifadoId = idValido(req.body?.almoxarifadoId);
  if (!almoxarifadoId) return res.status(400).json({ erro: 'Escolha o almoxarifado.' });

  if (cabecalho.status !== 'Aberto') {
    return res.status(409).json({ erro: 'Este pedido já está fechado.' });
  }
  if (cabecalho.vencido) {
    return res.status(409).json({ erro: 'A validade deste pedido venceu. Atualize a data antes de fechar.' });
  }

  const pedido = await repo.buscarPedido(cabecalho.id);
  if (pedido.itens.length === 0) {
    return res.status(409).json({ erro: 'Adicione pelo menos um item antes de fechar.' });
  }

  const resultado = await repo.fecharPedido(cabecalho.id, almoxarifadoId);
  if (resultado.situacao === 'SEM_ESTOQUE') {
    return res.status(409).json({
      erro: 'Não há peças suficientes neste almoxarifado.',
      faltas: resultado.faltas,
    });
  }
  return res.json(await repo.buscarPedido(cabecalho.id));
}

// ---------- POST /pedidos/:id/producao (RF-43) ----------
async function enviarParaProducao(req, res) {
  const cabecalho = await cabecalhoOuResposta(req, res);
  if (!cabecalho) return;
  if (cabecalho.status !== 'Aprovado') {
    return res.status(409).json({ erro: 'Só vai para a produção um pedido fechado que ainda não foi enviado.' });
  }

  const pedido = await repo.buscarPedido(cabecalho.id);
  if (pedido.totalPago <= 0) {
    return res.status(409).json({ erro: 'O pedido só vai para a produção com pagamento confirmado.' });
  }
  if (pedido.precisaOrdemServico && !pedido.temOrdemServico) {
    return res.status(409).json({ erro: 'Este pedido tem bordado ou ajuste: gere a ordem de serviço antes.' });
  }

  await repo.atualizarSituacao(cabecalho.id, 'Em producao');
  return res.json(await repo.buscarPedido(cabecalho.id));
}

// ---------- PATCH /pedidos/:id/nota-fiscal → { "numero": "123" } (RF-48) ----------
async function registrarNotaFiscal(req, res) {
  const cabecalho = await cabecalhoOuResposta(req, res);
  if (!cabecalho) return;

  const numero = req.body?.numero?.trim?.();
  if (!numero) return res.status(400).json({ erro: 'Informe o número da nota fiscal.' });
  if (['Aberto', 'Cancelado'].includes(cabecalho.status)) {
    return res.status(409).json({ erro: 'Nota fiscal só para pedido fechado.' });
  }

  await repo.registrarNotaFiscal(cabecalho.id, numero);
  return res.json(await repo.buscarPedido(cabecalho.id));
}

// ---------- POST /pedidos/:id/postagem (RF-49) ----------
async function registrarPostagem(req, res) {
  const cabecalho = await cabecalhoOuResposta(req, res);
  if (!cabecalho) return;

  const { transportadora, codigoRastreio, frete, dataPostagem } = req.body || {};
  if (typeof transportadora !== 'string' || !transportadora.trim()) {
    return res.status(400).json({ erro: 'Informe a transportadora.' });
  }
  if (frete !== undefined && frete !== null && frete !== '' && !(Number(frete) >= 0)) {
    return res.status(400).json({ erro: 'Valor do frete inválido.' });
  }
  if (!dataValidaOuVazia(dataPostagem)) return res.status(400).json({ erro: 'Data de postagem inválida.' });
  if (['Aberto', 'Cancelado'].includes(cabecalho.status)) {
    return res.status(409).json({ erro: 'Expedição só para pedido fechado.' });
  }

  await repo.registrarPostagem(cabecalho.id, {
    transportadora: transportadora.trim(),
    codigoRastreio: codigoRastreio?.trim?.() || null,
    frete: frete === '' || frete === undefined || frete === null ? null : Number(frete),
    dataPostagem: vazioParaNulo(dataPostagem),
  });
  return res.json(await repo.buscarPedido(cabecalho.id));
}

// ---------- PATCH /pedidos/:id/comunicado (RF-55, RF-56) ----------
async function registrarComunicacao(req, res) {
  const cabecalho = await cabecalhoOuResposta(req, res);
  if (!cabecalho) return;
  if (!['Pronto', 'Enviado'].includes(cabecalho.status)) {
    return res.status(409).json({ erro: 'Só se avisa o cliente quando o pedido está pronto.' });
  }

  await repo.registrarComunicacao(cabecalho.id);
  return res.json(await repo.buscarPedido(cabecalho.id));
}

module.exports = {
  listarPedidos, buscarPedido, disponibilidade, inserirPedido, atualizarPedido,
  atualizarSituacao, excluirPedido, removerItem, fecharPedido, enviarParaProducao,
  registrarNotaFiscal, registrarPostagem, registrarComunicacao,
};
