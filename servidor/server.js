// =========================================================================
// server.js: a portaria da API
// Ordem: requires → app → middlewares → rotas → 404 e erros → iniciar
// =========================================================================

require('dotenv').config();
const express = require('express');
const pool = require('./src/database/connections');

// Cada tela tem o seu arquivo de rotas (de quem cuida dela)
const pedidosRoutes = require('./src/routes/PedidosRoutes');           // pedidos: listar, buscar, criar, editar, excluir
const pedidosJanelasRoutes = require('./src/routes/pedidos');          // pedidos: adicionar item e cancelar
const ordemServicoRoutes = require('./src/routes/OrdemServicoRoutes'); // ordem de serviço do pedido
const produtosRoutes = require('./src/routes/produtos');               // produtos
const rotasClientes = require('./src/routes/clientes');                // clientes
const entrarRoutes = require('./src/routes/entrar');                   // login, sessão e unidades da tela de entrar
const painelRoutes = require('./src/routes/painel');                   // painel inicial
const proprietariaRoutes = require('./src/routes/proprietaria');       // área da proprietária (super admin)
const { prepararHashDescartavel } = require('./src/servicos/senhas');
const matrizesRoutes = require('./src/routes/matrizes');               // matrizes
const estoqueRoutes = require('./src/routes/estoque');                 // estoque
const funcionariosRoutes = require('./src/routes/funcionarios');       // funcionários
const producaoRoutes = require('./src/routes/producao');               // fila de produção

const app = express();

// CORS: deixa o React (outra porta/domínio) chamar a API.
//
// Não pode ser '*': o login usa cookie, e navegador nenhum manda cookie para
// uma API que responde '*'. Com '*' toda rota protegida daria 401 mesmo com a
// pessoa logada. Então a resposta repete a origem de quem chamou, SE ela
// estiver na lista ORIGENS_PERMITIDAS do .env (separada por vírgula), e
// avisa que aceita credenciais (o cookie).
// Vary: Origin avisa caches no caminho que a resposta muda conforme a origem.
const ORIGENS_PERMITIDAS = (process.env.ORIGENS_PERMITIDAS || 'http://localhost:5173')
    .split(',')
    .map((origem) => origem.trim())
    .filter(Boolean);

app.use((req, res, next) => {
    const origem = req.headers.origin;
    res.setHeader('Vary', 'Origin');
    if (origem && ORIGENS_PERMITIDAS.includes(origem)) {
        res.setHeader('Access-Control-Allow-Origin', origem);
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    if (req.method === 'OPTIONS') return res.status(204).end();
    next();
});

// Transforma o corpo JSON em req.body
// limit: a matriz vai dentro do JSON em base64 (arquivo + imagem). O padrão do Express é 100 kb,
// pequeno demais: um arquivo de bordado comum passa disso e a API respondia erro.
app.use(express.json({ limit: '25mb' }));

// Log: mostra cada requisição no terminal
app.use((req, res, next) => {
    console.log(`${req.method} ${req.url}`);
    next();
});

// Rota de teste
app.get('/', (req, res) => {
    return res.status(200).json({ mensagem: 'API Jalecos está no ar.' });
});

// Rotas de cada tela (uma linha por arquivo de rotas).
// Dois arquivos em /pedidos convivem: o Express tenta o primeiro e, se nenhuma
// rota dele servir, passa para o segundo. Por isso os caminhos não podem se repetir.
app.use('/entrar', entrarRoutes);
app.use('/painel', painelRoutes);
app.use('/proprietaria', proprietariaRoutes);
app.use('/clientes', rotasClientes);
app.use('/pedidos', pedidosJanelasRoutes);
app.use('/pedidos', pedidosRoutes);
app.use('/pedidos/:id/ordem-servico', ordemServicoRoutes);
app.use('/produtos', produtosRoutes);
app.use('/matrizes', matrizesRoutes);
app.use('/estoque', estoqueRoutes);
app.use('/funcionarios', funcionariosRoutes);
app.use('/producao', producaoRoutes);

// Nenhuma rota respondeu → 404
app.use((req, res) => {
    return res.status(404).json({ erro: 'Rota não encontrada.' });
});

// Tratamento de erros (4 parâmetros)
app.use((err, req, res, next) => {
    console.error(err);
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ erro: 'JSON inválido.' });
    }
    // Erros do MySQL
    if (err.code === 'ER_NO_REFERENCED_ROW_2') {
        return res.status(400).json({ erro: 'Cliente, produto ou matriz informado não existe.' });
    }
    if (err.code === 'ER_ROW_IS_REFERENCED_2') {
        return res.status(409).json({ erro: 'Registro possui vínculos e não pode ser removido.' });
    }
    if (err.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ erro: 'Registro duplicado.' });
    }
    if (err.errno === 3819 || err.errno === 4025) { // CHECK (3819 MySQL, 4025 MariaDB)
        return res.status(400).json({ erro: 'Dados violam uma regra do banco (CHECK).' });
    }
    return res.status(500).json({ erro: 'Erro interno do servidor.' });
});

// Liga o servidor só se o banco responder
async function iniciar() {
    await pool.query('SELECT 1');
    // Hash descartável do login (contra ataque de tempo): gerado aqui, uma vez,
    // para a primeira tentativa de login não pagar esse tempo a mais.
    prepararHashDescartavel();
    const PORT = Number(process.env.PORT || 3000);
    app.listen(PORT, () => {
        console.log(`API em http://localhost:${PORT}`);
    });
}

iniciar().catch((err) => {
    console.error('Falha ao iniciar:', err.message);
    process.exit(1);
});
