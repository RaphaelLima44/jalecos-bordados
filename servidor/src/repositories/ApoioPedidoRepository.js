// Listas de apoio das janelas do pedido: clientes, almoxarifados e responsáveis.
// Só LEITURA: os cadastros são de outras telas, aqui só consultamos.
const pool = require('../database/connections');

// Busca de cliente por nome, telefone ou CPF/CNPJ (pop-up "Novo pedido")
async function buscarClientes(busca) {
    const termo = `%${busca}%`;
    const [rows] = await pool.execute(
        `SELECT IdCliente AS id, Nome AS nome, Telefone AS telefone, CPF_CNPJ AS documento
         FROM Clientes
         WHERE Nome LIKE ? OR Telefone LIKE ? OR CPF_CNPJ LIKE ?
         ORDER BY Nome
         LIMIT 20`, [termo, termo, termo]);
    return rows;
}

async function listarAlmoxarifados() {
    const [rows] = await pool.execute(
        'SELECT IdAlmoxarifado AS id, Nome AS nome FROM Almoxarifado ORDER BY Nome');
    return rows;
}

// Só funcionários de Bordado ou Costura podem receber tarefa da OS (RF-29)
async function listarResponsaveis() {
    const [rows] = await pool.execute(
        `SELECT f.Matricula AS matricula, f.Nome AS nome, s.Nome AS setor
         FROM Funcionarios f
         INNER JOIN Setor s ON s.IdSetor = f.fk_Setor_IdSetor
         WHERE s.Nome IN ('Bordado', 'Costura')
         ORDER BY s.Nome, f.Nome`);
    return rows;
}

async function buscarResponsavel(matricula) {
    const [rows] = await pool.execute(
        `SELECT f.Matricula AS matricula, f.Nome AS nome, s.Nome AS setor
         FROM Funcionarios f
         INNER JOIN Setor s ON s.IdSetor = f.fk_Setor_IdSetor
         WHERE f.Matricula = ?`, [matricula]);
    return rows[0] ?? null;
}

module.exports = { buscarClientes, listarAlmoxarifados, listarResponsaveis, buscarResponsavel };
