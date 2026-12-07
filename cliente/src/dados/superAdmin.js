// Dados de exemplo da Área da proprietária (super admin).
//
// Como os outros arquivos desta pasta, o formato é o que o backend deveria
// devolver, não o que seria cômodo para a tela. Cor, seta e "subiu/caiu" não
// estão aqui: a tela calcula a partir de valor e anterior.
//
// ATENÇÃO: os indicadores da visão geral são uma suposição da equipe e ainda
// não foram validados com a proprietária. Os números são inventados.

// --- Aba 1: Visão geral -------------------------------------------------------
export const visaoGeral = {
  mes: 'novembro de 2026',
  mesAnterior: 'outubro',

  // melhorQuando diz se subir é bom ou ruim: pedido atrasado subindo é ruim.
  indicadores: [
    { chave: 'faturamento', rotulo: 'Faturamento do mês', valor: 196900, anterior: 184400, formato: 'dinheiro', melhorQuando: 'maior' },
    { chave: 'ticket', rotulo: 'Ticket médio por pedido', valor: 1312.67, anterior: 1298.59, formato: 'dinheiro', melhorQuando: 'maior' },
    { chave: 'atrasados', rotulo: 'Pedidos atrasados', valor: 3, anterior: 5, formato: 'numero', unidade: 'pedidos', melhorQuando: 'menor' },
    { chave: 'pecas', rotulo: 'Peças produzidas', valor: 1842, anterior: 1695, formato: 'numero', unidade: 'peças', melhorQuando: 'maior' },
  ],

  // Faturamento mês a mês, uma série por unidade. Seis meses, do mais antigo
  // ao mais recente. A soma de novembro bate com o indicador de faturamento.
  faturamentoPorUnidade: {
    meses: ['jun', 'jul', 'ago', 'set', 'out', 'nov'],
    mesesPorExtenso: ['junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro'],
    unidades: [
      { unidade: 'Loja 02', valores: [48200, 51900, 46300, 55100, 58700, 61200] },
      { unidade: 'Loja 28', valores: [31800, 29500, 33700, 35200, 34100, 38900] },
      { unidade: 'Fábrica', valores: [72400, 68100, 80500, 77300, 91600, 96800] },
    ],
  },

  // Peças bordadas em novembro por máquina (soma 1.426, que é o bordado
  // dos dois profissionais abaixo).
  pecasPorMaquina: [
    { nome: 'Máquina 3', valor: 455 },
    { nome: 'Máquina 4', valor: 391 },
    { nome: 'Máquina 1', valor: 312 },
    { nome: 'Máquina 2', valor: 268 },
  ],

  // Peças em novembro por profissional (soma 1.842, igual ao indicador).
  pecasPorProfissional: [
    { nome: 'Profissional de bordado 2', valor: 738 },
    { nome: 'Profissional de bordado 1', valor: 688 },
    { nome: 'Costureira 1', valor: 416 },
  ],
};

// --- Aba 2: Tabelas de preço ---------------------------------------------------
// tipo da regra: 'percentual' ou 'reais'. A conta está em servicos/regras.js.
const PRODUTOS_DA_TABELA = [
  { codigo: 1, produto: 'Jaleco gabardine branco M' },
  { codigo: 2, produto: 'Jaleco gabardine branco G' },
  { codigo: 3, produto: 'Jaleco microfibra azul-marinho M' },
  { codigo: 4, produto: 'Touca cirúrgica verde-água' },
  { codigo: 5, produto: 'Jaleco oxford branco P' },
  { codigo: 6, produto: 'Bordado de nome' },
  { codigo: 7, produto: 'Bordado de brasão' },
];

function comPrecos(precos) {
  return PRODUTOS_DA_TABELA.map((item, posicao) => ({ ...item, preco: precos[posicao] }));
}

export const tabelasPreco = [
  {
    id: 1,
    nome: 'Atacado 2026',
    tipo: 'Atacado',
    inicio: '2026-01-01',
    fim: '2026-12-31',
    situacao: 'Ativa',
    precos: comPrecos([79.9, 79.9, 94.5, 9.9, 69.9, 12, 28]),
    regras: [
      { id: 1, minimo: 10, tipo: 'percentual', valor: 5 },
      { id: 2, minimo: 50, tipo: 'percentual', valor: 10 },
      { id: 3, minimo: 100, tipo: 'reais', valor: 600 },
    ],
  },
  {
    id: 2,
    nome: 'Varejo 2026',
    tipo: 'Varejo',
    inicio: '2026-01-01',
    fim: '2026-12-31',
    situacao: 'Ativa',
    precos: comPrecos([119.9, 119.9, 139.9, 14.9, 99.9, 18, 39]),
    regras: [{ id: 4, minimo: 3, tipo: 'reais', valor: 20 }],
  },
  {
    id: 3,
    nome: 'Atacado 2025',
    tipo: 'Atacado',
    inicio: '2025-01-01',
    fim: '2025-12-31',
    situacao: 'Inativa',
    precos: comPrecos([74.9, 74.9, 89.9, 8.9, 64.9, 10, 25]),
    regras: [
      { id: 5, minimo: 10, tipo: 'percentual', valor: 5 },
      { id: 6, minimo: 60, tipo: 'percentual', valor: 8 },
    ],
  },
];

// --- Aba 3: Filiais e almoxarifados (RF-11) -------------------------------------
// tipo do almoxarifado: 'Próprio', 'Externo' ou 'De filial'.
export const unidades = [
  {
    id: 1,
    nome: 'Loja 02',
    tipo: 'Loja',
    cidade: 'Belo Horizonte',
    ativa: true,
    almoxarifados: [
      { id: 1, nome: 'Estoque da Loja 02', descricao: 'Sala dos fundos', tipo: 'Próprio' },
    ],
  },
  {
    id: 2,
    nome: 'Loja 28',
    tipo: 'Loja',
    cidade: 'Belo Horizonte',
    ativa: true,
    almoxarifados: [
      { id: 2, nome: 'Estoque da Loja 28', descricao: 'Mezanino', tipo: 'Próprio' },
    ],
  },
  {
    id: 3,
    nome: 'Fábrica',
    tipo: 'Fábrica',
    cidade: 'Contagem',
    ativa: true,
    almoxarifados: [
      { id: 3, nome: 'Depósito da fábrica', descricao: 'Galpão principal', tipo: 'Próprio' },
      { id: 4, nome: 'Galpão alugado', descricao: 'Tecido e peças de atacado', tipo: 'Externo' },
    ],
  },
  {
    id: 4,
    nome: 'Site',
    tipo: 'Site',
    cidade: 'Belo Horizonte',
    ativa: true,
    almoxarifados: [
      { id: 5, nome: 'Reserva do site', descricao: 'Fica dentro da Loja 02', tipo: 'De filial' },
    ],
  },
];
