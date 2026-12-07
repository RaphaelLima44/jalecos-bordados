// Controller dos pagamentos do pedido (RF-42, RF-44, RF-45)
const repo = require('../repositories/PagamentoRepository');
const pedidos = require('../repositories/PedidoRepository');
const { idValido, dataValida } = require('./validacoes');

const TIPOS = ['Integral', 'Sinal', 'Saldo', 'Mostruário'];

// ---------- POST /pedidos/:id/pagamentos ----------
async function lancarPagamento(req, res) {
  const id = idValido(req.params.id);
  if (!id) return res.status(400).json({ erro: 'ID inválido.' });

  const { tipo, forma, valor, data, comprovante } = req.body || {};
  if (!TIPOS.includes(tipo)) return res.status(400).json({ erro: `Tipo deve ser: ${TIPOS.join(', ')}.` });
  if (typeof forma !== 'string' || !forma.trim()) return res.status(400).json({ erro: 'Informe a forma de pagamento.' });
  if (!(Number(valor) > 0)) return res.status(400).json({ erro: 'O valor precisa ser maior que zero.' });
  if (!dataValida(data)) return res.status(400).json({ erro: 'Data do pagamento inválida.' });

  const cabecalho = await pedidos.buscarCabecalho(id);
  if (!cabecalho) return res.status(404).json({ erro: 'Pedido não encontrado.' });
  if (cabecalho.status === 'Aberto') {
    return res.status(409).json({ erro: 'Feche o pedido antes de lançar pagamento.' });
  }
  if (cabecalho.status === 'Cancelado') {
    return res.status(409).json({ erro: 'Pedido cancelado não recebe pagamento.' });
  }

  await repo.lancarPagamento(id, {
    tipo, forma: forma.trim(), valor: Math.round(Number(valor) * 100) / 100, data,
    comprovante: comprovante?.trim?.() || null,
  });
  return res.status(201).json(await pedidos.buscarPedido(id));
}

// ---------- POST /pedidos/:id/pagamentos/:idPagamento/estornar → { "motivo": "..." } ----------
async function estornarPagamento(req, res) {
  const id = idValido(req.params.id);
  const idPagamento = idValido(req.params.idPagamento);
  if (!id || !idPagamento) return res.status(400).json({ erro: 'ID inválido.' });

  const motivo = req.body?.motivo?.trim?.();
  if (!motivo) return res.status(400).json({ erro: 'O motivo do estorno é obrigatório.' });

  const resultado = await repo.estornarPagamento(id, idPagamento, motivo);
  if (resultado.situacao === 'NAO_ENCONTRADO') {
    return res.status(404).json({ erro: 'Pagamento não encontrado neste pedido.' });
  }
  if (resultado.situacao === 'JA_ESTORNADO') {
    return res.status(409).json({ erro: 'Este pagamento já foi estornado.' });
  }

  const pedido = await pedidos.buscarPedido(id);
  return res.json({ ...pedido, voltouParaAberto: resultado.voltouParaAberto });
}

module.exports = { lancarPagamento, estornarPagamento };
