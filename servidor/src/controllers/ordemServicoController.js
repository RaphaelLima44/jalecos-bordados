// Controller da ordem de serviço do pedido (RF-27, RF-28, RF-29)
const repo = require('../repositories/OrdemServicoRepository');
const pedidos = require('../repositories/PedidoRepository');
const apoio = require('../repositories/ApoioPedidoRepository');
const { idValido } = require('./validacoes');

const TIPOS = ['Bordado', 'Costura'];
// A OS sai depois que o pedido é fechado e antes de ele terminar
const PODE_TER_OS = ['Aprovado', 'Em producao', 'Pronto'];

// ---------- GET /pedidos/:id/ordem-servico ----------
async function buscarOrdem(req, res) {
  const id = idValido(req.params.id);
  if (!id) return res.status(400).json({ erro: 'ID inválido.' });

  const ordem = await repo.buscarOrdem(id);
  if (!ordem) return res.status(404).json({ erro: 'Este pedido ainda não tem ordem de serviço.' });
  return res.json(ordem);
}

// ---------- POST /pedidos/:id/ordem-servico ----------
// corpo: { observacao, itens: [ { itemPedidoId, ajuste } ] }
async function gerarOrdem(req, res) {
  const id = idValido(req.params.id);
  if (!id) return res.status(400).json({ erro: 'ID inválido.' });

  const cabecalho = await pedidos.buscarCabecalho(id);
  if (!cabecalho) return res.status(404).json({ erro: 'Pedido não encontrado.' });
  if (!PODE_TER_OS.includes(cabecalho.status)) {
    return res.status(409).json({ erro: 'A ordem de serviço é gerada depois que o pedido é fechado.' });
  }
  if (await repo.buscarOrdem(id)) {
    return res.status(409).json({ erro: 'Este pedido já tem ordem de serviço.' });
  }

  const escolhidos = req.body?.itens;
  if (!Array.isArray(escolhidos) || escolhidos.length === 0) {
    return res.status(400).json({ erro: 'Escolha pelo menos um item para a ordem de serviço.' });
  }

  // Só entra item deste pedido que tenha bordado ou ajuste (RF-27)
  const doPedido = await repo.itensDoPedido(id);
  const itens = [];
  for (const escolhido of escolhidos) {
    const item = doPedido.find((i) => i.id === Number(escolhido.itemPedidoId));
    if (!item) return res.status(400).json({ erro: 'Item que não é deste pedido.' });
    const ajuste = typeof escolhido.ajuste === 'string' ? escolhido.ajuste.trim() : '';
    if (!item.idBordado && !ajuste) {
      return res.status(400).json({ erro: 'Item sem bordado só entra na ordem de serviço com um ajuste descrito.' });
    }
    itens.push({ itemPedidoId: item.id, quantidade: item.quantidade, ajuste });
  }

  await repo.gerarOrdem(id, { observacao: req.body.observacao?.trim?.(), itens });
  return res.status(201).json(await repo.buscarOrdem(id));
}

// ---------- POST /pedidos/:id/ordem-servico/tarefas ----------
// corpo: { itemOsId, tipo, responsavelMatricula, unidade, maquina, tempoEstimado }
async function novaTarefa(req, res) {
  const id = idValido(req.params.id);
  if (!id) return res.status(400).json({ erro: 'ID inválido.' });

  const ordem = await repo.buscarOrdem(id);
  if (!ordem) return res.status(404).json({ erro: 'Gere a ordem de serviço antes de criar tarefas.' });

  const { itemOsId, tipo, responsavelMatricula, unidade, maquina, tempoEstimado } = req.body || {};
  const item = ordem.itens.find((i) => i.id === Number(itemOsId));
  if (!item) return res.status(400).json({ erro: 'Escolha o item da ordem de serviço.' });
  if (!TIPOS.includes(tipo)) return res.status(400).json({ erro: 'O tipo da tarefa é Bordado ou Costura.' });
  if (tempoEstimado !== undefined && tempoEstimado !== null && tempoEstimado !== '' &&
      !(Number.isInteger(Number(tempoEstimado)) && Number(tempoEstimado) > 0)) {
    return res.status(400).json({ erro: 'O tempo estimado é em minutos, maior que zero.' });
  }

  // RF-29: só funcionário de Costura ou Bordado
  const responsavel = idValido(responsavelMatricula) ? await apoio.buscarResponsavel(responsavelMatricula) : null;
  if (!responsavel) return res.status(400).json({ erro: 'Escolha o responsável.' });
  if (!['Bordado', 'Costura'].includes(responsavel.setor)) {
    return res.status(400).json({ erro: 'A tarefa só pode ir para alguém do setor de Costura ou de Bordado.' });
  }

  await repo.inserirTarefa({
    nome: `${tipo} · ${item.produto}`,
    tipo,
    unidade: unidade?.trim?.(),
    maquina: maquina?.trim?.(),
    tempoEstimado: tempoEstimado === '' || tempoEstimado === undefined ? null : Number(tempoEstimado),
    itemOsId: item.id,
    responsavelMatricula: responsavel.matricula,
  });
  return res.status(201).json(await repo.buscarOrdem(id));
}

// ---------- DELETE /pedidos/:id/ordem-servico/tarefas/:idTarefa ----------
async function excluirTarefa(req, res) {
  const id = idValido(req.params.id);
  const idTarefa = idValido(req.params.idTarefa);
  if (!id || !idTarefa) return res.status(400).json({ erro: 'ID inválido.' });

  const ordem = await repo.buscarOrdem(id);
  if (!ordem) return res.status(404).json({ erro: 'Este pedido não tem ordem de serviço.' });

  const tarefa = await repo.buscarTarefa(ordem.id, idTarefa);
  if (!tarefa) return res.status(404).json({ erro: 'Tarefa não encontrada.' });
  if (tarefa.status !== 'Pendente') {
    return res.status(409).json({ erro: 'Só dá para remover tarefa que ainda não começou.' });
  }

  await repo.excluirTarefa(idTarefa);
  return res.json(await repo.buscarOrdem(id));
}

module.exports = { buscarOrdem, gerarOrdem, novaTarefa, excluirTarefa };
