// =============================================================================
// Cria ou atualiza o login de um funcionário, com a senha já em hash.
//
//   node scripts/criar-usuario.js --login renata --matricula 7 --admin
//   node scripts/criar-usuario.js --login lucia            (troca a senha)
//   node scripts/criar-usuario.js --login lucia --inativar (RF-70)
//
// Opções:
//   --login X       obrigatório
//   --matricula N   funcionário dono do login. Obrigatório só para CRIAR.
//   --admin         o login é da proprietária (super admin). Só uma pessoa
//                   tem: o script recusa se já existir outra.
//   --inativar      tira o acesso e derruba as sessões abertas na hora. Não
//                   pergunta senha. O histórico de vendas e tarefas fica.
//
// A SENHA É PERGUNTADA NO TERMINAL, SEM APARECER ENQUANTO SE DIGITA. Ela nunca
// é passada como argumento: o que vai na linha de comando fica no histórico
// do shell e aparece para quem lista os processos da máquina.
//
// Rode no PowerShell ou no Prompt de Comando. No Git Bash, use
// "winpty node scripts/criar-usuario.js ...": sem o winpty o Git Bash não
// entrega o teclado como terminal e o script recusa (de propósito, em vez
// de mostrar a senha).
//
// Lê o banco das mesmas variáveis da API (DB_HOST etc., no .env).
// =============================================================================
const pool = require('../src/database/connections');
const { gerarHash } = require('../src/servicos/senhas');

const TAMANHO_MINIMO = 8;

/** Lê as opções. Valor de opção nunca é a senha (não existe --senha). */
function lerOpcoes(argumentos) {
  const opcoes = { admin: false, inativar: false };
  for (let i = 0; i < argumentos.length; i += 1) {
    const atual = argumentos[i];
    if (atual === '--admin') opcoes.admin = true;
    else if (atual === '--inativar') opcoes.inativar = true;
    else if (atual === '--login') opcoes.login = argumentos[++i];
    else if (atual === '--matricula') opcoes.matricula = Number(argumentos[++i]);
    else throw new Error(`Opção desconhecida: ${atual}. Veja o topo de scripts/criar-usuario.js.`);
  }
  if (!opcoes.login) throw new Error('Informe --login.');
  if (opcoes.matricula !== undefined && !Number.isInteger(opcoes.matricula)) {
    throw new Error('--matricula precisa ser um número.');
  }
  return opcoes;
}

/**
 * Pergunta sem eco: o terminal vai para o modo "cru" e cada tecla é lida
 * aqui, sem o terminal desenhá-la. Enter termina, Backspace apaga, Ctrl+C
 * cancela.
 */
function perguntarEscondido(pergunta) {
  const entrada = process.stdin;
  if (!entrada.isTTY) {
    return Promise.reject(new Error(
      'Este script precisa de um terminal para perguntar a senha sem mostrar. '
      + 'No Git Bash, rode com "winpty node ...".'));
  }

  process.stdout.write(pergunta);
  entrada.setRawMode(true);
  entrada.resume();
  entrada.setEncoding('utf8');

  return new Promise((resolve, reject) => {
    let digitado = '';
    const aoTeclar = (teclas) => {
      for (const tecla of teclas) {
        if (tecla === '\r' || tecla === '\n') {
          parar();
          process.stdout.write('\n');
          return resolve(digitado);
        }
        if (tecla === '\u0003') { // Ctrl+C
          parar();
          process.stdout.write('\n');
          return reject(new Error('Cancelado.'));
        }
        if (tecla === '\u007f' || tecla === '\b') digitado = digitado.slice(0, -1);
        else digitado += tecla;
      }
      return undefined;
    };
    const parar = () => {
      entrada.off('data', aoTeclar);
      entrada.setRawMode(false);
      entrada.pause();
    };
    entrada.on('data', aoTeclar);
  });
}

async function perguntarSenhaNova() {
  const senha = await perguntarEscondido('Senha nova: ');
  if (senha.length < TAMANHO_MINIMO) {
    throw new Error(`A senha precisa ter pelo menos ${TAMANHO_MINIMO} caracteres.`);
  }
  if (Buffer.byteLength(senha, 'utf8') > 72) {
    // O bcrypt só usa os primeiros 72 bytes: o resto seria ignorado sem aviso.
    throw new Error('A senha pode ter no máximo 72 bytes (cerca de 72 letras sem acento).');
  }
  const repetida = await perguntarEscondido('Repita a senha: ');
  if (repetida !== senha) throw new Error('As duas senhas não são iguais. Nada foi gravado.');
  return senha;
}

async function inativar(login) {
  const [usuarios] = await pool.execute('SELECT IdUsuario FROM Usuarios WHERE Login = ?', [login]);
  if (!usuarios[0]) throw new Error(`Não existe login "${login}".`);
  const id = usuarios[0].IdUsuario;

  // Ativo = FALSE já derruba o acesso: a consulta da sessão confere a
  // coluna a cada requisição. Apagar as sessões é limpeza, e garante.
  await pool.execute('UPDATE Usuarios SET Ativo = FALSE WHERE IdUsuario = ?', [id]);
  const [apagadas] = await pool.execute('DELETE FROM Sessao WHERE fk_Usuarios_IdUsuario = ?', [id]);
  console.log(`Login "${login}" inativado. Sessões encerradas: ${apagadas.affectedRows}.`);
}

async function conferirAdminUnico(login) {
  const [admins] = await pool.execute(
    'SELECT Login FROM Usuarios WHERE Admin = TRUE AND Login <> ?', [login]);
  if (admins.length > 0) {
    throw new Error(
      `Já existe outra proprietária (${admins.map((a) => a.Login).join(', ')}). `
      + 'Só uma pessoa tem --admin. Nada foi gravado.');
  }
}

async function criarOuAtualizar({ login, matricula, admin }) {
  const [usuarios] = await pool.execute(
    'SELECT IdUsuario, Ativo FROM Usuarios WHERE Login = ?', [login]);
  const existente = usuarios[0];

  if (!existente && matricula === undefined) {
    throw new Error(`O login "${login}" ainda não existe. Para criar, informe --matricula.`);
  }
  if (matricula !== undefined) {
    const [funcionarios] = await pool.execute(
      'SELECT Nome FROM Funcionarios WHERE Matricula = ?', [matricula]);
    if (!funcionarios[0]) throw new Error(`Não existe funcionário com matrícula ${matricula}.`);
    console.log(`Funcionário: ${funcionarios[0].Nome}`);
  }
  if (admin) await conferirAdminUnico(login);

  // Pergunta a senha só depois de tudo conferido: ninguém digita à toa.
  const hash = await gerarHash(await perguntarSenhaNova());

  if (existente) {
    await pool.execute(
      `UPDATE Usuarios SET Senha = ?,
         Admin = IF(?, TRUE, Admin),
         fk_Funcionarios_Matricula = COALESCE(?, fk_Funcionarios_Matricula)
       WHERE IdUsuario = ?`,
      [hash, admin, matricula ?? null, existente.IdUsuario]);
    console.log(`Senha de "${login}" trocada.`);
    if (!existente.Ativo) {
      console.log('Atenção: este login está INATIVO e continua sem acesso. A troca de senha não reativa.');
    }
  } else {
    await pool.execute(
      `INSERT INTO Usuarios (Login, Senha, Admin, fk_Funcionarios_Matricula)
       VALUES (?, ?, ?, ?)`,
      [login, hash, admin, matricula]);
    console.log(`Login "${login}" criado${admin ? ' como proprietária' : ''}.`);
  }
}

async function principal() {
  const opcoes = lerOpcoes(process.argv.slice(2));
  if (opcoes.inativar) await inativar(opcoes.login);
  else await criarOuAtualizar(opcoes);
}

if (require.main === module) {
  principal()
    .catch((erro) => {
      console.error(erro.code === 'ER_DUP_ENTRY'
        ? 'Esse funcionário já tem outro login. Nada foi gravado.'
        : erro.message);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}

module.exports = { lerOpcoes };
