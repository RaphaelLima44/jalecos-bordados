// =========================================================================
// O único arquivo que fala com o servidor.
//
// Nenhuma tela chama fetch() direto. Todas chamam uma função daqui. Assim,
// quando o endereço da API mudar, ou quando precisar mandar o token de
// login junto, muda em um lugar só.
//
// ENQUANTO O BACKEND NÃO EXISTE
// -----------------------------
// A chave USAR_DADOS_DE_EXEMPLO abaixo está ligada. Com ela ligada, as
// funções devolvem os dados de src/dados/ em vez de chamar o servidor.
// As telas não sabem a diferença: elas já estão escritas do jeito final,
// com estado de carregando e tudo.
//
// Quando o servidor Node estiver no ar:
//   1. troque USAR_DADOS_DE_EXEMPLO para false
//   2. confira se VITE_API_URL aponta para o endereço certo (.env.local)
//   3. pronto, nenhuma tela precisa ser alterada
//
// COMO ACRESCENTAR UMA ROTA NOVA
// -------------------------------
// Acrescente uma função no objeto api lá embaixo, seguindo o padrão. Se ela
// for usada enquanto o backend não existe, acrescente também o caso dela em
// dadosDeExemplo().
// =========================================================================

import * as exemplos from '../dados/index.js';

export const USAR_DADOS_DE_EXEMPLO = false;

// Áreas que JÁ têm back-end pronto: estas sempre chamam o servidor, mesmo com
// a chave acima ligada. Quando a parte de um colega ficar pronta, é só
// acrescentar o nome da área aqui.
//   pedidos  → pedidos, pagamentos e ordem de serviço
//   produtos → catálogo (a janela "Adicionar item" do pedido lista os produtos daqui)
const AREAS_COM_SERVIDOR = ['pedidos', 'produtos'];

// O contrário: áreas que AINDA NÃO têm nenhuma rota no servidor. Estas usam
// os dados de exemplo mesmo com a chave desligada, senão a tela só abre com
// erro. Quando o backend da área subir, tire o nome dela daqui.
// (Vazia: a área da proprietária ganhou rotas no servidor.)
const AREAS_SEM_SERVIDOR = [];

/** true = devolve os dados de exemplo; false = chama o servidor. */
function comExemplos(area) {
  if (AREAS_SEM_SERVIDOR.includes(area)) return true;
  return USAR_DADOS_DE_EXEMPLO && !AREAS_COM_SERVIDOR.includes(area);
}

// import.meta.env é como o Vite entrega variáveis de ambiente.
// Para mudar sem mexer no código, crie um arquivo .env.local com:
//   VITE_API_URL=http://localhost:3000
const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3000';

// credentials: 'include' manda junto o cookie da sessão de login. Sem ele o
// navegador não manda cookie para outra porta (5173 → 3000) e toda rota
// protegida responde 401, mesmo com a pessoa logada.

// Quem quer saber que a sessão caiu (o SessaoProvider) registra uma função
// aqui. Este arquivo não conhece React: só chama a função.
let avisarSessaoCaiu = null;

/** Registra quem é avisado no 401. Devolve a função que desfaz o registro. */
export function quandoASessaoCair(funcao) {
  avisarSessaoCaiu = funcao;
  return () => {
    if (avisarSessaoCaiu === funcao) avisarSessaoCaiu = null;
  };
}

// 401 fora de /entrar = a sessão venceu ou a pessoa foi inativada. Em /entrar
// o 401 é resposta normal (senha errada; /entrar/eu sem ninguém logado) e
// quem chamou trata.
function conferirSessao(caminho, resposta) {
  if (resposta.status === 401 && !caminho.startsWith('/entrar')) avisarSessaoCaiu?.();
}

/** Faz um GET e devolve o JSON. Erro vira exceção, para a tela poder avisar. */
async function buscar(caminho) {
  const resposta = await fetch(`${BASE}${caminho}`, { credentials: 'include' });
  conferirSessao(caminho, resposta);

  if (!resposta.ok) {
    const corpo = await resposta.json().catch(() => ({}));
    const erro = new Error(corpo.erro ?? `Não consegui carregar ${caminho} (código ${resposta.status})`);
    erro.status = resposta.status;
    throw erro;
  }

  return resposta.json();
}

/** Lê um arquivo do computador e devolve o conteúdo em base64 (data URL). Usada pelas matrizes. */
function arquivoParaBase64(arquivo) {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader();

    leitor.onload = () => resolve(leitor.result);
    leitor.onerror = () => reject(new Error('Não foi possível ler o arquivo.'));

    leitor.readAsDataURL(arquivo);
  });
}

/** Faz um POST ou PUT mandando JSON. */
async function enviar(caminho, corpo, metodo = 'POST') {
  const resposta = await fetch(`${BASE}${caminho}`, {
    method: metodo,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  conferirSessao(caminho, resposta);

  if (!resposta.ok) {
    const corpo = await resposta.json().catch(() => ({}));
    const erro = new Error(corpo.erro ?? `Não consegui salvar em ${caminho} (código ${resposta.status})`);
    erro.status = resposta.status;
    erro.dados = corpo; // por exemplo, a lista de peças que faltam ao fechar o pedido
    throw erro;
  }

  // 204 = deu certo e não veio corpo (exclusões)
  if (resposta.status === 204) return null;

  return resposta.json();
}

/**
- Devolve o dado de exemplo fingindo uma ida ao servidor.
- Os 300ms existem de propósito: sem eles, o "Carregando..." nunca aparece
- e ninguém descobre que ele está quebrado só na hora de ligar o backend.
 */
function daExemplos(valor) {
  return new Promise((resolve) => {
    setTimeout(() => resolve(valor), 300);
  });
}

/** Monta um cliente completo a partir do item resumido de exemplos.clientes. */
function clienteDeExemploPorId(id) {
  const encontrado =
    exemplos.clientes.find((c) => String(c.id) === String(id)) ?? exemplos.clientes[0];

  if (!encontrado) {
    throw new Error('Cliente não encontrado');
  }

  const ehJuridica = encontrado.pessoa === 'juridica' || Boolean(encontrado.cnpj);

  return {
    pessoa: ehJuridica ? 'juridica' : 'fisica',
    tipoCliente: encontrado.tipoCliente ?? encontrado.tipo ?? 'Consumidor final',
    nome: encontrado.nome ?? '',
    cpf: encontrado.cpf ?? '',
    sexo: encontrado.sexo ?? 'Não informar',
    razaoSocial: encontrado.razaoSocial ?? (ehJuridica ? encontrado.nome : ''),
    nomeFantasia: encontrado.nomeFantasia ?? '',
    cnpj: encontrado.cnpj ?? '',
    email: encontrado.email ?? '',
    responsavel: encontrado.responsavel ?? encontrado.pessoaContato ?? '',
    cep: encontrado.cep ?? '',
    logradouro: encontrado.logradouro ?? '',
    numero: encontrado.numero ?? '',
    complemento: encontrado.complemento ?? '',
    bairro: encontrado.bairro ?? '',
    municipio: encontrado.municipio ?? encontrado.cidade ?? 'Belo Horizonte',
    uf: encontrado.uf ?? 'MG',
    ativo: encontrado.ativo ?? true,
    observacoes: encontrado.observacoes ?? '',
    telefones: encontrado.telefones ?? [
      { id: 1, tipo: 'WhatsApp', numero: encontrado.telefone ?? '' },
    ],
    ...encontrado,
  };
}

function guardarProdutoDeExemplo(produto) {
  const lista = exemplos.produtos;
  if (produto.codigo) {
    const posicao = lista.findIndex((p) => p.codigo === produto.codigo);
    lista[posicao] = produto;
    return produto;
  }
  const novo = { ...produto, codigo: Math.max(0, ...lista.map((p) => p.codigo)) + 1 };
  lista.push(novo);
  return novo;
}

function removerProdutoDeExemplo(codigo) {
  const posicao = exemplos.produtos.findIndex((p) => p.codigo === codigo);
  exemplos.produtos.splice(posicao, 1);
  return { codigo };
}

function mudarSituacaoDeExemplo(codigo, ativo) {
  const produto = exemplos.produtos.find((p) => p.codigo === codigo);
  produto.ativo = ativo;
  return { codigo, ativo };
}

function guardarItemDeExemplo(exibicao) {
  const item = { ...exibicao, id: Date.now() };
  exemplos.pedido.itens.push(item);
  return item;
}

function cancelarPedidoDeExemplo(idPedido) {
  const naLista = exemplos.pedidos.find((p) => p.id === idPedido);
  if (naLista) naLista.situacao = 'Cancelado';
  exemplos.pedido.situacao = 'Cancelado';
  return { id: idPedido, situacao: 'Cancelado' };
}

/** Cópia funda: a tela edita a cópia, e os exemplos só mudam ao salvar. */
function copia(valor) {
  return JSON.parse(JSON.stringify(valor));
}

/** Grava (cria ou substitui pelo id) um registro numa lista de exemplos. */
function guardarNaLista(lista, registro) {
  if (registro.id) {
    const posicao = lista.findIndex((item) => item.id === registro.id);
    lista[posicao] = copia(registro);
    return copia(registro);
  }
  const novo = { ...copia(registro), id: Math.max(0, ...lista.map((item) => item.id)) + 1 };
  lista.push(novo);
  return copia(novo);
}

/** Como o backend fará: regra nova ganha id ao ser gravada. */
/**
 * Faz no modo de exemplo o que o backend faz com ?de=AAAA-MM&ate=AAAA-MM:
 * guarda só os meses do intervalo (os dois inclusos) e soma as peças do
 * período em "valor". Mês sem dado simplesmente não vem.
 */
function recortarVisaoGeralDeExemplo({ de, ate }) {
  const dados = copia(exemplos.visaoGeral);
  const faturamento = dados.faturamentoPorUnidade;
  // 'AAAA-MM' compara certo como texto: '2026-03' < '2026-11'.
  const dentro = faturamento.mesesChave.map((chave) => chave >= de && chave <= ate);
  const recortar = (lista) => lista.filter((_, i) => dentro[i]);
  const somar = (itens) =>
    itens.map(({ nome, valores }) => ({ nome, valor: recortar(valores).reduce((a, b) => a + b, 0) }));

  faturamento.meses = recortar(faturamento.meses);
  faturamento.mesesPorExtenso = recortar(faturamento.mesesPorExtenso);
  faturamento.mesesChave = recortar(faturamento.mesesChave);
  faturamento.unidades = faturamento.unidades.map((u) => ({ ...u, valores: recortar(u.valores) }));
  dados.pecasPorMaquina = somar(dados.pecasPorMaquina);
  dados.pecasPorProfissional = somar(dados.pecasPorProfissional);
  return dados;
}

function guardarTabelaDeExemplo(tabela) {
  const todasAsRegras = exemplos.tabelasPreco.flatMap((t) => t.regras);
  let proximoId = Math.max(0, ...todasAsRegras.map((r) => r.id ?? 0)) + 1;
  const regras = tabela.regras.map((regra) => (regra.id ? regra : { ...regra, id: proximoId++ }));
  return guardarNaLista(exemplos.tabelasPreco, { ...tabela, regras });
}

function guardarAlmoxarifadoDeExemplo(idUnidade, almoxarifado) {
  const unidade = exemplos.unidades.find((u) => u.id === idUnidade);
  const todos = exemplos.unidades.flatMap((u) => u.almoxarifados);
  if (almoxarifado.id) {
    const posicao = unidade.almoxarifados.findIndex((a) => a.id === almoxarifado.id);
    unidade.almoxarifados[posicao] = copia(almoxarifado);
    return copia(almoxarifado);
  }
  const novo = { ...copia(almoxarifado), id: Math.max(0, ...todos.map((a) => a.id)) + 1 };
  unidade.almoxarifados.push(novo);
  return copia(novo);
}

export const api = {
  // --- Painel -------------------------------------------------------------
  painel: () =>
    USAR_DADOS_DE_EXEMPLO ? daExemplos(exemplos.painel) : buscar('/painel'),

  // --- Pedidos ------------------------------------------------------------
  listarPedidos: () =>
    comExemplos('pedidos') ? daExemplos(exemplos.pedidos) : buscar('/pedidos'),

  buscarPedido: (id) =>
    comExemplos('pedidos')
      ? daExemplos({ ...exemplos.pedido, itens: [...exemplos.pedido.itens] })
      : buscar(`/pedidos/${id}`),

  salvarPedido: (pedido) =>
    comExemplos('pedidos') ? daExemplos(pedido) : enviar('/pedidos', pedido),

  adicionarItem: (idPedido, item, exibicao) =>
    comExemplos('pedidos')
      ? daExemplos(guardarItemDeExemplo(exibicao))
      : enviar(`/pedidos/${idPedido}/itens`, item),

  cancelarPedido: (idPedido, motivo) =>
    comExemplos('pedidos')
      ? daExemplos(cancelarPedidoDeExemplo(idPedido))
      : enviar(`/pedidos/${idPedido}/cancelar`, { motivo }),

  // Daqui para baixo, só servidor: não existem em dados de exemplo.
  criarPedido: (dados) => enviar('/pedidos', dados),
  atualizarPedido: (id, dados) => enviar(`/pedidos/${id}`, dados, 'PUT'),
  mudarSituacaoPedido: (id, situacao) => enviar(`/pedidos/${id}`, { situacao }, 'PATCH'),
  excluirPedido: (id) => enviar(`/pedidos/${id}`, undefined, 'DELETE'),
  removerItem: (id, idItem) => enviar(`/pedidos/${id}/itens/${idItem}`, undefined, 'DELETE'),
  disponibilidadeDoPedido: (id) => buscar(`/pedidos/${id}/disponibilidade`),
  fecharPedido: (id, almoxarifadoId) => enviar(`/pedidos/${id}/fechar`, { almoxarifadoId }),
  enviarParaProducao: (id) => enviar(`/pedidos/${id}/producao`, {}),

  lancarPagamento: (id, pagamento) => enviar(`/pedidos/${id}/pagamentos`, pagamento),
  estornarPagamento: (id, idPagamento, motivo) =>
    enviar(`/pedidos/${id}/pagamentos/${idPagamento}/estornar`, { motivo }),

  registrarNotaFiscal: (id, numero) => enviar(`/pedidos/${id}/nota-fiscal`, { numero }, 'PATCH'),
  registrarPostagem: (id, postagem) => enviar(`/pedidos/${id}/postagem`, postagem),
  registrarComunicacao: (id) => enviar(`/pedidos/${id}/comunicado`, {}, 'PATCH'),

  // Listas de apoio das janelas do pedido
  buscarClientesDoPedido: (busca) =>
    buscar(`/pedidos/apoio/clientes?busca=${encodeURIComponent(busca)}`),
  listarAlmoxarifados: () => buscar('/pedidos/apoio/almoxarifados'),
  listarResponsaveis: () => buscar('/pedidos/apoio/responsaveis'),

  // Ordem de serviço (fica dentro da tela do pedido)
  buscarOrdemServico: (id) =>
    buscar(`/pedidos/${id}/ordem-servico`).catch((erro) => {
      if (erro.status === 404) return null; // o pedido ainda não tem OS
      throw erro;
    }),
  gerarOrdemServico: (id, dados) => enviar(`/pedidos/${id}/ordem-servico`, dados),
  novaTarefa: (id, tarefa) => enviar(`/pedidos/${id}/ordem-servico/tarefas`, tarefa),
  excluirTarefa: (id, idTarefa) => enviar(`/pedidos/${id}/ordem-servico/tarefas/${idTarefa}`, undefined, 'DELETE'),

  listarProdutos: () =>
    comExemplos('produtos') ? daExemplos([...exemplos.produtos]) : buscar('/produtos'),

  buscarProduto: (codigo) =>
    comExemplos('produtos')
      ? daExemplos(exemplos.produtos.find((p) => p.codigo === Number(codigo)))
      : buscar(`/produtos/${codigo}`),

  salvarProduto: (produto) =>
    comExemplos('produtos')
      ? daExemplos(guardarProdutoDeExemplo(produto))
      : produto.codigo
        ? enviar(`/produtos/${produto.codigo}`, produto, 'PUT')
        : enviar('/produtos', produto),

  mudarSituacaoProduto: (codigo, ativo) =>
    comExemplos('produtos')
      ? daExemplos(mudarSituacaoDeExemplo(codigo, ativo))
      : enviar(`/produtos/${codigo}/situacao`, { ativo }, 'PATCH'),

  removerProduto: (codigo) =>
    comExemplos('produtos')
      ? daExemplos(removerProdutoDeExemplo(codigo))
      : enviar(`/produtos/${codigo}`, {}, 'DELETE'),

  // --- Clientes -----------------------------------------------------------
  listarClientes: () =>
    USAR_DADOS_DE_EXEMPLO ? daExemplos(exemplos.clientes) : buscar('/clientes'),

  buscarClientePorId: (id) =>
    USAR_DADOS_DE_EXEMPLO
      ? daExemplos(clienteDeExemploPorId(id))
      : buscar(`/clientes/${id}`),

  historicoDoCliente: (id) =>
    USAR_DADOS_DE_EXEMPLO
      ? daExemplos(exemplos.historicoCliente)
      : buscar(`/clientes/${id}/pedidos`),

  salvarCliente: (cliente) =>
    USAR_DADOS_DE_EXEMPLO ? daExemplos(cliente) : enviar('/clientes', cliente),

  atualizarCliente: (id, cliente) =>
    USAR_DADOS_DE_EXEMPLO
      ? daExemplos({ id, ...cliente })
      : enviar(`/clientes/${id}`, cliente, 'PUT'),

  // --- Estoque ------------------------------------------------------------
  listarEstoque: () =>
    USAR_DADOS_DE_EXEMPLO ? daExemplos(exemplos.estoque) : buscar('/estoque'),

  // --- Produção -----------------------------------------------------------
  filaDoDia: (dia) =>
    USAR_DADOS_DE_EXEMPLO ? daExemplos(exemplos.producao) : buscar(`/producao?dia=${dia}`),

  // --- Matrizes -----------------------------------------------------------
  

listarMatrizes: () => buscar('/matrizes'),

buscarMatriz: (id) => buscar(`/matrizes/${id}`),

criarMatriz: async (dados, versao) => {
  const arquivoBase64 = await arquivoParaBase64(versao.arquivo);

  return enviar('/matrizes', {
    nome: dados.nome,
    desenvolvedor: dados.desenvolvedor,
    observacao: dados.observacao,
    preview: dados.preview || null,
    versao: {
      arquivoNome: versao.arquivoNome,
      formato: versao.formato,
      pontos: versao.pontos,
      vigente: versao.vigente,
      arquivoBase64,
    },
  });
},

atualizarMatriz: (id, dados) =>
  enviar(`/matrizes/${id}`, dados, 'PUT'),

adicionarVersao: async (id, dados) => {
  const arquivoBase64 = await arquivoParaBase64(dados.arquivo);

  return enviar(`/matrizes/${id}/versoes`, {
    arquivoNome: dados.arquivoNome,
    formato: dados.formato,
    pontos: dados.pontos,
    observacao: dados.observacao,
    vigente: dados.vigente,
    arquivoBase64,
  });
},

alterarSituacaoVersao: (id, idVersao, situacao) =>
  enviar(`/matrizes/${id}/versoes/${idVersao}/situacao`, { situacao }, 'PATCH'),

baixarVersao: async (id, idVersao, nomeArquivo) => {
  const caminho = `/matrizes/${id}/versoes/${idVersao}/arquivo`;
  // credentials: a rota exige login; sem o cookie o download sempre dá 401.
  const resposta = await fetch(`${BASE}${caminho}`, { credentials: 'include' });
  conferirSessao(caminho, resposta);

  if (!resposta.ok) {
    const corpo = await resposta.json().catch(() => ({}));
    throw new Error(corpo.erro || 'Não foi possível baixar o arquivo.');
  }

  const arquivo = await resposta.blob();
  const url = URL.createObjectURL(arquivo);

  const link = document.createElement('a');
  link.href = url;
  link.download = nomeArquivo;
  document.body.appendChild(link);
  link.click();
  link.remove();
  
setTimeout(() => URL.revokeObjectURL(url), 1000);
},

  // --- Funcionários -------------------------------------------------------
  listarFuncionarios: () =>
    USAR_DADOS_DE_EXEMPLO ? daExemplos(exemplos.funcionarios) : buscar('/funcionarios'),

  salvarFuncionario: (funcionario) =>
    USAR_DADOS_DE_EXEMPLO ? daExemplos(funcionario) : enviar('/funcionarios', funcionario),

  // --- Área da proprietária (super admin) -----------------------------------
  // O backend precisa recusar estas rotas (403) para quem não é a
  // proprietária: esconder o item do menu não protege nada sozinho (RF-02).
  // periodo: { de: 'AAAA-MM', ate: 'AAAA-MM' }, os dois meses inclusos. Vale
  // só para os gráficos; os quatro indicadores são sempre do último mês.
  visaoGeralProprietaria: (periodo) =>
    comExemplos('proprietaria')
      ? daExemplos(recortarVisaoGeralDeExemplo(periodo))
      : buscar(`/proprietaria/visao-geral?de=${periodo.de}&ate=${periodo.ate}`),

  listarTabelasPreco: () =>
    comExemplos('proprietaria')
      ? daExemplos(copia(exemplos.tabelasPreco))
      : buscar('/proprietaria/tabelas-preco'),

  // Alterar uma tabela nunca mexe em pedido que já existe: cada pedido guarda
  // o preço, a tabela e a regra que valeram no dia (preço congelado).
  salvarTabelaPreco: (tabela) =>
    comExemplos('proprietaria')
      ? daExemplos(guardarTabelaDeExemplo(tabela))
      : tabela.id
        ? enviar(`/proprietaria/tabelas-preco/${tabela.id}`, tabela, 'PUT')
        : enviar('/proprietaria/tabelas-preco', tabela),

  listarUnidades: () =>
    comExemplos('proprietaria')
      ? daExemplos(copia(exemplos.unidades))
      : buscar('/proprietaria/unidades'),

  salvarUnidade: (unidade) =>
    comExemplos('proprietaria')
      ? daExemplos(
          guardarNaLista(exemplos.unidades, {
            // A janela só manda os dados da unidade: os almoxarifados ficam.
            almoxarifados: exemplos.unidades.find((u) => u.id === unidade.id)?.almoxarifados ?? [],
            ...unidade,
          }),
        )
      : unidade.id
        ? enviar(`/proprietaria/unidades/${unidade.id}`, unidade, 'PUT')
        : enviar('/proprietaria/unidades', unidade),

  salvarAlmoxarifado: (idUnidade, almoxarifado) =>
    comExemplos('proprietaria')
      ? daExemplos(guardarAlmoxarifadoDeExemplo(idUnidade, almoxarifado))
      : almoxarifado.id
        ? enviar(`/proprietaria/unidades/${idUnidade}/almoxarifados/${almoxarifado.id}`, almoxarifado, 'PUT')
        : enviar(`/proprietaria/unidades/${idUnidade}/almoxarifados`, almoxarifado),

  // --- Acesso -------------------------------------------------------------
  // O servidor guarda a sessão num cookie httpOnly: o front nunca vê nem
  // guarda token nenhum. Ele só pergunta "quem sou eu?" (eu).

  /** As unidades do seletor da tela de entrar. Única rota sem login. */
  unidadesDoLogin: () =>
    USAR_DADOS_DE_EXEMPLO
      ? daExemplos([{ id: 1, nome: 'Fábrica' }, { id: 2, nome: 'Loja 02' }, { id: 3, nome: 'Loja 28' }])
      : buscar('/entrar/unidades'),

  /** Entra. idUnidade é o id (número) de uma das unidadesDoLogin. */
  entrar: (login, senha, idUnidade) =>
    USAR_DADOS_DE_EXEMPLO
      ? daExemplos({ id: 1, login, nome: 'Usuário', admin: true, permissoes: [], unidade: { id: idUnidade, nome: '' } })
      : enviar('/entrar', { login, senha, idUnidade }),

  /** Sai: encerra a sessão no servidor e apaga o cookie. */
  sair: () => (USAR_DADOS_DE_EXEMPLO ? daExemplos(null) : enviar('/entrar/sair')),

  /** Quem está logado: { id, login, nome, admin, permissoes, unidade }. 401 se ninguém. */
  eu: () =>
    USAR_DADOS_DE_EXEMPLO
      ? daExemplos({ id: 1, login: 'exemplo', nome: 'Usuário', admin: true, permissoes: [], unidade: { id: 2, nome: 'Loja 02' } })
      : buscar('/entrar/eu'),
};