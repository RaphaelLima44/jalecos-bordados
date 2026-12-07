const { Router } = require('express');
const banco = require('../database/connections');
const { exigirLogin } = require('../middlewares/acesso');

const rotas = Router();

function normalizarTipoFiltro(tipoCliente = '') {
  const mapa = {
    'Consumidor final': 'Final',
    'Turma de formandos': 'Turma',
    Hospital: 'Hospital',
    Clínica: 'Clínica',
  };
  return mapa[tipoCliente] ?? tipoCliente ?? 'Final';
}

function mapearSexoParaBanco(sexo) {
  if (sexo === 'Masculino' || sexo === 'M') return 'M';
  if (sexo === 'Feminino' || sexo === 'F') return 'F';
  if (sexo === 'Outro' || sexo === 'O') return 'O';
  return null;
}

function mapearSexoParaTela(sexo) {
  if (sexo === 'M') return 'Masculino';
  if (sexo === 'F') return 'Feminino';
  if (sexo === 'O') return 'Outro';
  return 'Não informar';
}

function validar(cliente) {
  const ehJuridica = cliente.pessoa === 'juridica';
  if (ehJuridica && !cliente.razaoSocial?.trim()) {
    return 'A razão social é obrigatória para pessoa jurídica.';
  }
  if (!ehJuridica && !cliente.nome?.trim()) {
    return 'O nome completo é obrigatório para pessoa física.';
  }
  const documento = (ehJuridica ? cliente.cnpj : cliente.cpf)?.trim();
  if (!documento) {
    return ehJuridica ? 'O CNPJ é obrigatório.' : 'O CPF é obrigatório.';
  }
  return null;
}

async function garantirMunicipio(conexao, nomeMunicipio, siglaUf) {
  const uf = (siglaUf || 'MG').trim().toUpperCase().slice(0, 2);
  const municipio = (nomeMunicipio || 'Belo Horizonte').trim();

  const [estados] = await conexao.query('SELECT IdEstado FROM Estados WHERE Sigla = ?', [uf]);
  let idEstado;

  if (estados.length > 0) {
    idEstado = estados[0].IdEstado;
  } else {
    const [resEstado] = await conexao.query(
      'INSERT INTO Estados (Nome, Sigla) VALUES (?, ?)',
      [uf, uf],
    );
    idEstado = resEstado.insertId;
  }

  const [municipios] = await conexao.query(
    'SELECT IdMunicipio FROM Municipios WHERE Nome = ? AND fk_Estado_IdEstado = ?',
    [municipio, idEstado],
  );

  if (municipios.length > 0) {
    return municipios[0].IdMunicipio;
  }

  const [resMun] = await conexao.query(
    'INSERT INTO Municipios (Nome, fk_Estado_IdEstado) VALUES (?, ?)',
    [municipio, idEstado],
  );
  return resMun.insertId;
}

// GET /clientes — lista resumida para Clientes.jsx
rotas.get('/', exigirLogin, async (req, res, next) => {
  try {
    const [linhas] = await banco.query(`
      SELECT c.IdCliente AS id,
             c.TipoPessoa,
             c.Nome,
             c.RazaoSocial,
             c.NomeFantasia,
             c.CPF_CNPJ AS cpfCnpj,
             c.TipoCliente AS tipoCliente,
             c.PessoaContato AS pessoaContato,
             c.Email AS email,
             c.Telefone AS telefonePrincipal,
             c.Ativo AS ativo,
             m.Nome AS cidade,
             e.Sigla AS uf
      FROM Clientes c
      LEFT JOIN Enderecos en ON en.IdEndereco = (
        SELECT IdEndereco FROM Enderecos
        WHERE fk_Clientes_IdCliente = c.IdCliente
        ORDER BY IdEndereco ASC LIMIT 1
      )
      LEFT JOIN Municipios m ON m.IdMunicipio = en.fk_Municipios_IdMunicipio
      LEFT JOIN Estados e ON e.IdEstado = m.fk_Estado_IdEstado
      ORDER BY COALESCE(NULLIF(c.NomeFantasia, ''), NULLIF(c.RazaoSocial, ''), c.Nome)
    `);

    const resposta = linhas.map((c) => {
      const nomeExibicao =
        c.TipoPessoa === 'J'
          ? c.NomeFantasia || c.RazaoSocial || c.Nome
          : c.Nome;
      const telefone = c.telefonePrincipal || '';
      const cidadeFormatada = c.cidade ? `${c.cidade}${c.uf ? ` - ${c.uf}` : ''}` : 'Não informada';

      return {
        id: c.id,
        nome: nomeExibicao,
        tipo: normalizarTipoFiltro(c.tipoCliente),
        tipoCliente: c.tipoCliente,
        contato: telefone || c.email || c.cpfCnpj,
        telefone,
        email: c.email || '',
        cidade: cidadeFormatada,
        pessoaContato: c.pessoaContato || '',
        cpfCnpj: c.cpfCnpj,
        ativo: Boolean(c.ativo),
      };
    });

    res.json(resposta);
  } catch (erro) {
    next(erro);
  }
});

// GET /clientes/:id — detalhes completos para ClienteEditarCadastro.jsx
rotas.get('/:id', exigirLogin, async (req, res, next) => {
  try {
    const [clientes] = await banco.query('SELECT * FROM Clientes WHERE IdCliente = ?', [
      req.params.id,
    ]);
    if (clientes.length === 0) {
      return res.status(404).json({ erro: 'Cliente não encontrado.' });
    }
    const c = clientes[0];

    const [enderecos] = await banco.query(
      `SELECT en.*, m.Nome AS municipio, es.Sigla AS uf
       FROM Enderecos en
       JOIN Municipios m ON m.IdMunicipio = en.fk_Municipios_IdMunicipio
       JOIN Estados es ON es.IdEstado = m.fk_Estado_IdEstado
       WHERE en.fk_Clientes_IdCliente = ?
       ORDER BY en.IdEndereco ASC LIMIT 1`,
      [c.IdCliente],
    );
    const end = enderecos[0] ?? {};

    const [telefones] = await banco.query(
      'SELECT IdTelefone AS id, Tipo AS tipo, Numero AS numero FROM TelefonesCliente WHERE fk_Clientes_IdCliente = ?',
      [c.IdCliente],
    );

    const ehJuridica = c.TipoPessoa === 'J';

    res.json({
      id: c.IdCliente,
      pessoa: ehJuridica ? 'juridica' : 'fisica',
      tipoCliente: c.TipoCliente,
      nome: ehJuridica ? '' : c.Nome,
      cpf: ehJuridica ? '' : c.CPF_CNPJ,
      sexo: mapearSexoParaTela(c.Sexo),
      razaoSocial: ehJuridica ? c.RazaoSocial || c.Nome : '',
      nomeFantasia: c.NomeFantasia || '',
      cnpj: ehJuridica ? c.CPF_CNPJ : '',
      email: c.Email || '',
      responsavel: c.PessoaContato || '',
      cep: end.CEP || '',
      logradouro: end.Logradouro || '',
      numero: end.Numero || '',
      complemento: end.Complemento || '',
      bairro: end.Bairro || '',
      municipio: end.municipio || 'Belo Horizonte',
      uf: end.uf || 'MG',
      ativo: Boolean(c.Ativo),
      observacoes: c.Observacoes || '',
      telefones:
        telefones.length > 0
          ? telefones
          : c.Telefone
            ? [{ id: 1, tipo: 'WhatsApp', numero: c.Telefone }]
            : [],
    });
  } catch (erro) {
    next(erro);
  }
});

// GET /clientes/:id/pedidos — histórico de pedidos do cliente
rotas.get('/:id/pedidos', exigirLogin, async (req, res, next) => {
  try {
    const [pedidos] = await banco.query(
      `SELECT p.NumeroPedido AS id,
              CONCAT('#', p.NumeroPedido) AS numero,
              DATE_FORMAT(p.DataPedido, '%d/%m/%Y') AS data,
              COALESCE(p.Observacao, 'Pedido de jalecos/bordados') AS resumo,
              p.ValorTotal AS valor,
              p.Status AS situacao
       FROM Pedido p
       WHERE p.fk_Cliente_IdCliente = ?
       ORDER BY p.DataPedido DESC, p.NumeroPedido DESC`,
      [req.params.id],
    );

    res.json(
      pedidos.map((p) => ({
        ...p,
        valor: Number(p.valor ?? 0),
        situacao: p.situacao === 'Em producao' ? 'Em produção' : p.situacao,
      })),
    );
  } catch (erro) {
    next(erro);
  }
});

// POST /clientes — cadastrar novo cliente
rotas.post('/', exigirLogin, async (req, res, next) => {
  const conexao = await banco.getConnection();
  try {
    const problema = validar(req.body);
    if (problema) return res.status(400).json({ erro: problema });

    await conexao.beginTransaction();

    const ehJuridica = req.body.pessoa === 'juridica';
    const nomePrincipal = ehJuridica
      ? (req.body.nomeFantasia?.trim() || req.body.razaoSocial.trim())
      : req.body.nome.trim();
    const documento = (ehJuridica ? req.body.cnpj : req.body.cpf).trim();
    const telefones = Array.isArray(req.body.telefones) ? req.body.telefones : [];
    const telefonePrincipal =
      telefones.find((t) => t.tipo === 'WhatsApp')?.numero || telefones[0]?.numero || null;

    const [resCliente] = await conexao.query(
      `INSERT INTO Clientes (TipoPessoa, RazaoSocial, Nome, CPF_CNPJ, Email, Sexo, Telefone,
                             TipoCliente, NomeFantasia, PessoaContato, Ativo, Observacoes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        ehJuridica ? 'J' : 'F',
        ehJuridica ? req.body.razaoSocial.trim() : null,
        nomePrincipal,
        documento,
        req.body.email?.trim() || null,
        ehJuridica ? null : mapearSexoParaBanco(req.body.sexo),
        telefonePrincipal,
        req.body.tipoCliente || 'Consumidor final',
        ehJuridica ? req.body.nomeFantasia?.trim() || null : null,
        req.body.responsavel?.trim() || null,
        req.body.ativo !== false,
        req.body.observacoes?.trim() || null,
      ],
    );

    const idCliente = resCliente.insertId;

    for (const tel of telefones) {
      if (tel.numero?.trim()) {
        await conexao.query(
          'INSERT INTO TelefonesCliente (Tipo, Numero, fk_Clientes_IdCliente) VALUES (?, ?, ?)',
          [tel.tipo || 'Celular', tel.numero.trim(), idCliente],
        );
      }
    }

    if (req.body.logradouro?.trim()) {
      const idMunicipio = await garantirMunicipio(conexao, req.body.municipio, req.body.uf);
      const cepLimpo = (req.body.cep || '').replace(/\D/g, '').slice(0, 8) || null;

      await conexao.query(
        `INSERT INTO Enderecos (Logradouro, Numero, Complemento, Bairro, CEP,
                                fk_Municipios_IdMunicipio, fk_Clientes_IdCliente)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          req.body.logradouro.trim(),
          req.body.numero?.trim() || null,
          req.body.complemento?.trim() || null,
          req.body.bairro?.trim() || null,
          cepLimpo,
          idMunicipio,
          idCliente,
        ],
      );
    }

    await conexao.commit();
    res.status(201).json({ ...req.body, id: idCliente });
  } catch (erro) {
    await conexao.rollback();
    if (erro.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ erro: 'Já existe um cliente cadastrado com esse CPF/CNPJ.' });
    }
    next(erro);
  } finally {
    conexao.release();
  }
});

// PUT /clientes/:id — atualizar cliente existente
rotas.put('/:id', exigirLogin, async (req, res, next) => {
  const conexao = await banco.getConnection();
  try {
    const problema = validar(req.body);
    if (problema) return res.status(400).json({ erro: problema });

    await conexao.beginTransaction();

    const ehJuridica = req.body.pessoa === 'juridica';
    const nomePrincipal = ehJuridica
      ? (req.body.nomeFantasia?.trim() || req.body.razaoSocial.trim())
      : req.body.nome.trim();
    const documento = (ehJuridica ? req.body.cnpj : req.body.cpf).trim();
    const telefones = Array.isArray(req.body.telefones) ? req.body.telefones : [];
    const telefonePrincipal =
      telefones.find((t) => t.tipo === 'WhatsApp')?.numero || telefones[0]?.numero || null;

    const [resUpdate] = await conexao.query(
      `UPDATE Clientes
       SET TipoPessoa = ?, RazaoSocial = ?, Nome = ?, CPF_CNPJ = ?, Email = ?, Sexo = ?,
           Telefone = ?, TipoCliente = ?, NomeFantasia = ?, PessoaContato = ?,
           Ativo = ?, Observacoes = ?
       WHERE IdCliente = ?`,
      [
        ehJuridica ? 'J' : 'F',
        ehJuridica ? req.body.razaoSocial.trim() : null,
        nomePrincipal,
        documento,
        req.body.email?.trim() || null,
        ehJuridica ? null : mapearSexoParaBanco(req.body.sexo),
        telefonePrincipal,
        req.body.tipoCliente || 'Consumidor final',
        ehJuridica ? req.body.nomeFantasia?.trim() || null : null,
        req.body.responsavel?.trim() || null,
        req.body.ativo !== false,
        req.body.observacoes?.trim() || null,
        req.params.id,
      ],
    );

    if (resUpdate.affectedRows === 0) {
      await conexao.rollback();
      return res.status(404).json({ erro: 'Cliente não encontrado.' });
    }

    await conexao.query('DELETE FROM TelefonesCliente WHERE fk_Clientes_IdCliente = ?', [
      req.params.id,
    ]);
    for (const tel of telefones) {
      if (tel.numero?.trim()) {
        await conexao.query(
          'INSERT INTO TelefonesCliente (Tipo, Numero, fk_Clientes_IdCliente) VALUES (?, ?, ?)',
          [tel.tipo || 'Celular', tel.numero.trim(), req.params.id],
        );
      }
    }

    if (req.body.logradouro?.trim()) {
      const idMunicipio = await garantirMunicipio(conexao, req.body.municipio, req.body.uf);
      const cepLimpo = (req.body.cep || '').replace(/\D/g, '').slice(0, 8) || null;

      const [existentes] = await conexao.query(
        'SELECT IdEndereco FROM Enderecos WHERE fk_Clientes_IdCliente = ? ORDER BY IdEndereco ASC LIMIT 1',
        [req.params.id],
      );

      if (existentes.length > 0) {
        await conexao.query(
          `UPDATE Enderecos
           SET Logradouro = ?, Numero = ?, Complemento = ?, Bairro = ?, CEP = ?, fk_Municipios_IdMunicipio = ?
           WHERE IdEndereco = ?`,
          [
            req.body.logradouro.trim(),
            req.body.numero?.trim() || null,
            req.body.complemento?.trim() || null,
            req.body.bairro?.trim() || null,
            cepLimpo,
            idMunicipio,
            existentes[0].IdEndereco,
          ],
        );
      } else {
        await conexao.query(
          `INSERT INTO Enderecos (Logradouro, Numero, Complemento, Bairro, CEP,
                                  fk_Municipios_IdMunicipio, fk_Clientes_IdCliente)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            req.body.logradouro.trim(),
            req.body.numero?.trim() || null,
            req.body.complemento?.trim() || null,
            req.body.bairro?.trim() || null,
            cepLimpo,
            idMunicipio,
            req.params.id,
          ],
        );
      }
    }

    await conexao.commit();
    res.json({ ...req.body, id: Number(req.params.id) });
  } catch (erro) {
    await conexao.rollback();
    if (erro.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ erro: 'Já existe um cliente cadastrado com esse CPF/CNPJ.' });
    }
    next(erro);
  } finally {
    conexao.release();
  }
});

module.exports = rotas;