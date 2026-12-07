// Rotas de acesso: entrar, sair, quem sou eu e as unidades da tela de entrar.
// RF-01 (login e senha), RF-70 (inativo não entra), RF-71 (unidade na sessão).
const { Router } = require('express');

const repo = require('../repositories/AcessoRepository');
const { exigirLogin } = require('../middlewares/acesso');
const senhas = require('../servicos/senhas');
const sessao = require('../servicos/sessao');

const rotas = Router();

// UMA mensagem para login que não existe, senha errada e conta inativa.
// Dizer "esse login não existe" ajudaria quem está adivinhando logins.
const LOGIN_RECUSADO = { erro: 'Login ou senha incorretos.' };

// A única rota sem login: a tela de entrar precisa da lista antes de
// alguém entrar. Só nome e id das unidades ativas, nada sensível.
rotas.get('/unidades', async (req, res, next) => {
    try {
        res.json(await repo.listarUnidadesAtivas());
    } catch (erro) {
        next(erro);
    }
});

// POST /entrar  { login, senha, idUnidade }
rotas.post('/', async (req, res, next) => {
    try {
        const { login, senha, idUnidade } = req.body ?? {};
        if (typeof login !== 'string' || !login.trim() || typeof senha !== 'string' || !senha) {
            return res.status(400).json({ erro: 'Informe o login e a senha.' });
        }
        if (login.length > 50 || senha.length > 200) {
            return res.status(401).json(LOGIN_RECUSADO);
        }

        // A unidade é pública (a própria tela lista): conferir antes não
        // revela nada sobre logins.
        const unidade = Number.isInteger(idUnidade) ? await repo.buscarUnidadeAtiva(idUnidade) : null;
        if (!unidade) {
            return res.status(400).json({ erro: 'Escolha a unidade em que você está.' });
        }

        // A senha é conferida SEMPRE, inclusive quando o login não existe (aí
        // contra o hash descartável): os três casos de recusa demoram o mesmo.
        // A conta inativa também passa pelo bcrypt antes de ser recusada.
        const usuario = await repo.buscarUsuarioParaLogin(login.trim());
        const senhaConfere = await senhas.conferirSenha(senha, usuario?.senhaHash ?? null);
        if (!usuario || !senhaConfere || !usuario.ativo) {
            return res.status(401).json(LOGIN_RECUSADO);
        }

        // Hash antigo, de menos rodadas (os dados de exemplo usam 10): refaz
        // com as rodadas de hoje, aproveitando que a senha certa está aqui.
        if (senhas.precisaRefazer(usuario.senhaHash)) {
            await repo.trocarHashDaSenha(usuario.id, await senhas.gerarHash(senha));
        }

        const token = sessao.gerarToken();
        await repo.abrirSessao({ tokenHash: sessao.hashDoToken(token), idUsuario: usuario.id, idUnidade: unidade.id });
        await repo.registrarEntrada(usuario.id);

        res.cookie(sessao.NOME_DO_COOKIE, token, {
            ...sessao.opcoesDoCookie(),
            maxAge: sessao.DURACAO_EM_HORAS * 60 * 60 * 1000,
        });
        res.json(await repo.buscarSessaoAtiva(sessao.hashDoToken(token)));
    } catch (erro) {
        next(erro);
    }
});

// POST /entrar/sair. NÃO exige login: quem está com a sessão vencida
// precisa conseguir sair (limpar o cookie) mesmo assim, senão fica preso.
rotas.post('/sair', async (req, res, next) => {
    try {
        const token = sessao.lerCookie(req.headers.cookie, sessao.NOME_DO_COOKIE);
        if (token) await repo.encerrarSessao(sessao.hashDoToken(token));
        res.clearCookie(sessao.NOME_DO_COOKIE, sessao.opcoesDoCookie());
        res.status(204).end();
    } catch (erro) {
        next(erro);
    }
});

// GET /entrar/eu: quem está logado, com admin, permissoes e unidade.
rotas.get('/eu', exigirLogin, (req, res) => {
    res.json(req.usuario);
});

module.exports = rotas;
