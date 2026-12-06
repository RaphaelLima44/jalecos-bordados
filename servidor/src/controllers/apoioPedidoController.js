// Listas de apoio das janelas do pedido (só leitura)
const repo = require('../repositories/ApoioPedidoRepository');

// ---------- GET /pedidos/apoio/clientes?busca=joana ----------
async function buscarClientes(req, res) {
  const busca = String(req.query.busca ?? '').trim();
  if (busca.length < 2) return res.json([]);   // pelo menos 2 letras
  return res.json(await repo.buscarClientes(busca));
}

// ---------- GET /pedidos/apoio/almoxarifados ----------
async function listarAlmoxarifados(req, res) {
  return res.json(await repo.listarAlmoxarifados());
}

// ---------- GET /pedidos/apoio/responsaveis ----------
async function listarResponsaveis(req, res) {
  return res.json(await repo.listarResponsaveis());
}

module.exports = { buscarClientes, listarAlmoxarifados, listarResponsaveis };
