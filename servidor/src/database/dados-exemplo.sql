/* ============================================================
   Dados de exemplo para testar o sistema (todas as tabelas)

   Ordem para rodar no Workbench:
     1. DROP DATABASE IF EXISTS jalecosbordado;
     2. schema.sql
     3. este arquivo

   As datas são relativas ao dia em que o script roda (@hoje),
   então "Expirado", "últimos 30 dias" etc. sempre fazem sentido.

   Senha de todos os usuários: 123456 (guardada como hash bcrypt)

   Pedidos criados (um de cada situação):
      1  Negociação ............ em aberto, validade no futuro
      2  Expirado .............. em aberto, validade vencida
      3  Negociação + estorno .. voltou para em aberto depois do estorno
      4  Aprovado .............. fechado, peças reservadas, sem pagamento
      5  Aprovado .............. com sinal e OS pronta → pode ir para produção
      6  Em produção ........... tarefas em andamento
      7  Pronto ................ cliente AINDA NÃO avisado (aparece no aviso da lista)
      8  Pronto ................ cliente já avisado
      9  Enviado ............... nota fiscal + postagem
     10  Entregue .............. sem bordado (não precisa de OS)
     11  Cancelado ............. pagamento estornado, reserva devolvida
     12  Entregue (há ~2 meses)  retirada na loja
   ============================================================ */
USE jalecosbordado;
SET NAMES utf8mb4;
SET @hoje = CURDATE();

/* ---------- Localidades ---------- */
INSERT INTO Estados (IdEstado, Nome, Sigla) VALUES
  (1, 'Minas Gerais', 'MG'),
  (2, 'São Paulo', 'SP'),
  (3, 'Rio de Janeiro', 'RJ'),
  (4, 'Espírito Santo', 'ES');

INSERT INTO Municipios (IdMunicipio, Nome, CodigoIBGE, fk_Estado_IdEstado) VALUES
  (1, 'Belo Horizonte', 3106200, 1),
  (2, 'Contagem',       3118601, 1),
  (3, 'Betim',          3106705, 1),
  (4, 'São Paulo',      3550308, 2),
  (5, 'Rio de Janeiro', 3304557, 3),
  (6, 'Vitória',        3205309, 4);

/* ---------- Clientes e endereços ---------- */
INSERT INTO Clientes (IdCliente, TipoPessoa, RazaoSocial, Nome, CPF_CNPJ, Email, Sexo, Telefone) VALUES
  (1, 'F', NULL, 'Joana Ribeiro Dias', '111.111.111-11', 'joana@email.com', 'F', '(31) 99999-0001'),
  (2, 'J', 'Vida Plena Serviços Médicos LTDA', 'Clínica Vida Plena', '11.111.111/0001-11', 'contato@vidaplena.com', NULL, '(31) 3333-0002'),
  (3, 'J', 'Associação Hospitalar Santa Luzia', 'Hospital Santa Luzia', '22.222.222/0001-22', 'compras@santaluzia.org', NULL, '(31) 3222-1000'),
  (4, 'F', NULL, 'Marcos Antônio Silva', '555.555.555-55', 'marcos.silva@email.com', 'M', '(31) 98765-4321'),
  (5, 'F', NULL, 'Carla Mendes', '666.666.666-66', 'carla.enf@email.com', 'F', '(11) 97777-1234'),
  (6, 'F', NULL, 'Beatriz Fonseca', '777.777.777-77', NULL, 'F', '(31) 99123-4567'),
  (7, 'F', NULL, 'Paula Teixeira', '888.888.888-88', 'paula.fisio@email.com', 'F', '(21) 98888-7777'),
  (8, 'J', 'Sorriso Odontologia LTDA', 'Sorriso Odontologia', '33.333.333/0001-33', 'adm@sorrisoodonto.com', NULL, '(27) 3030-4040');

INSERT INTO Enderecos (IdEndereco, Logradouro, Numero, Complemento, Bairro, CEP, fk_Municipios_IdMunicipio, fk_Clientes_IdCliente) VALUES
  (1, 'Rua dos Timbiras', '1200', 'Apto 302', 'Funcionários', '30140061', 1, 1),
  (2, 'Avenida João César de Oliveira', '450', 'Sala 5', 'Eldorado', '32310000', 2, 2),
  (3, 'Avenida Alfredo Balena', '190', 'Setor de compras', 'Santa Efigênia', '30130100', 1, 3),
  (4, 'Rua Domingos Vieira', '300', NULL, 'Santa Efigênia', '30150240', 1, 3),
  (5, 'Rua Rio de Janeiro', '88', NULL, 'Centro', '32600000', 3, 4),
  (6, 'Rua Augusta', '1500', 'Apto 81', 'Consolação', '01304001', 4, 5),
  (7, 'Rua Voluntários da Pátria', '45', NULL, 'Botafogo', '22270000', 5, 7),
  (8, 'Avenida Nossa Senhora da Penha', '700', 'Loja 3', 'Praia do Canto', '29055131', 6, 8);

/* ---------- Setores, funcionários e usuários ---------- */
INSERT INTO Setor (IdSetor, Nome) VALUES
  (1, 'Bordado'),
  (2, 'Costura'),
  (3, 'Vendas'),
  (4, 'Administração'),
  (5, 'Expedição');

INSERT INTO Funcionarios (Matricula, Nome, CPF, DataNasc, RG, Telefone, Email, fk_Setor_IdSetor) VALUES
  (1, 'Rosa Bordadeira',   '222.222.222-22', '1985-03-12', 'MG-11.111.111', '(31) 98888-0001', 'rosa@jalecos.com',   1),
  (2, 'Marta Costureira',  '333.333.333-33', '1979-07-25', 'MG-22.222.222', '(31) 98888-0002', 'marta@jalecos.com',  2),
  (3, 'Lúcia Vendedora',   '444.444.444-44', '1992-11-02', 'MG-33.333.333', '(31) 98888-0003', 'lucia@jalecos.com',  3),
  (4, 'Carlos Bordador',   '121.212.121-21', '1990-01-18', 'MG-44.444.444', '(31) 98888-0004', 'carlos@jalecos.com', 1),
  (5, 'Ana Costureira',    '131.313.131-31', '1988-05-30', 'MG-55.555.555', '(31) 98888-0005', 'ana@jalecos.com',    2),
  (6, 'Paulo Vendedor',    '141.414.141-41', '1995-09-09', 'MG-66.666.666', '(31) 98888-0006', 'paulo@jalecos.com',  3),
  (7, 'Renata Gerente',    '151.515.151-51', '1983-12-01', 'MG-77.777.777', '(31) 98888-0007', 'renata@jalecos.com', 4),
  (8, 'Diego Expedição',   '161.616.161-61', '1998-04-14', 'MG-88.888.888', '(31) 98888-0008', 'diego@jalecos.com',  5);

-- Senha de todos: 123456
INSERT INTO Usuarios (IdUsuario, Login, Senha, Admin, fk_Funcionarios_Matricula) VALUES
  (1, 'renata', '$2b$10$1I6AO9dSyD8pyvutTEnbMuAe9yRVwwkTFyL1ZxkoJw75o/TLN8Uo2', TRUE,  7),
  (2, 'lucia',  '$2b$10$1I6AO9dSyD8pyvutTEnbMuAe9yRVwwkTFyL1ZxkoJw75o/TLN8Uo2', FALSE, 3),
  (3, 'paulo',  '$2b$10$1I6AO9dSyD8pyvutTEnbMuAe9yRVwwkTFyL1ZxkoJw75o/TLN8Uo2', FALSE, 6),
  (4, 'rosa',   '$2b$10$1I6AO9dSyD8pyvutTEnbMuAe9yRVwwkTFyL1ZxkoJw75o/TLN8Uo2', FALSE, 1);

/* ---------- Matrizes ---------- */
INSERT INTO Matriz (IdMatriz, Nome, Pontos, Imagem, Observacao, Desenvolvedor) VALUES
  (1, 'Brasão Medicina 2026',   12000, 'matrizes/brasao-medicina.png', 'Turma de formandos', 'Ateliê'),
  (2, 'Logo Clínica Vida Plena', 8500, 'matrizes/vida-plena.png',      'Usar linha verde 1220', 'Ateliê'),
  (3, 'Símbolo Odontologia',     6200, 'matrizes/odontologia.png',     NULL, 'Bordados Silva'),
  (4, 'Símbolo Enfermagem',      5800, 'matrizes/enfermagem.png',      'Ainda não usada em pedidos', 'Ateliê');

/* ---------- Produtos (TipoDeProduto 1 = Material e 2 = Serviço já vêm do schema.sql) ---------- */
INSERT INTO Produto (Codigo, SKU, Nome, Descricao, Modelo, Cor, Tamanho, Tecido, Observacao,
                     EstoqueMinimo, Localizacao, Ativo, fk_TipoDeProduto_IdTipoProduto) VALUES
  ( 1, 'JAL-GAB-BR-M',  'Jaleco gabardine branco', 'Manga longa, 3 bolsos', 'Jaleco clássico', 'Branco', 'M',  'Gabardine', NULL, 15, 'Sala 1, prateleira B', TRUE, 1),
  ( 2, 'JAL-MIC-AZ-M',  'Jaleco microfibra azul-marinho', 'Acinturado, manga 3/4', 'Jaleco acinturado', 'Azul-marinho', 'M', 'Microfibra', NULL, 20, 'Lote 4', TRUE, 1),
  ( 3, 'SER-BOR-NOM',   'Bordado de nome', 'Até 2 linhas de texto', 'Serviço de bordado', NULL, NULL, NULL, NULL, NULL, NULL, TRUE, 2),
  ( 4, 'JAL-GAB-BR-P',  'Jaleco gabardine branco', 'Manga longa, 3 bolsos', 'Jaleco clássico', 'Branco', 'P',  'Gabardine', NULL, 10, 'Sala 1, prateleira A', TRUE, 1),
  ( 5, 'JAL-GAB-BR-G',  'Jaleco gabardine branco', 'Manga longa, 3 bolsos', 'Jaleco clássico', 'Branco', 'G',  'Gabardine', NULL, 10, 'Sala 1, prateleira C', TRUE, 1),
  ( 6, 'JAL-MIC-AZ-G',  'Jaleco microfibra azul-marinho', 'Acinturado, manga 3/4', 'Jaleco acinturado', 'Azul-marinho', 'G', 'Microfibra', NULL, 10, 'Lote 4', TRUE, 1),
  ( 7, 'PIJ-CIR-VD-M',  'Pijama cirúrgico verde', 'Blusa + calça', 'Pijama cirúrgico', 'Verde', 'M', 'Brim leve', NULL, 20, 'Sala 2, prateleira A', TRUE, 1),
  ( 8, 'PIJ-CIR-VD-G',  'Pijama cirúrgico verde', 'Blusa + calça', 'Pijama cirúrgico', 'Verde', 'G', 'Brim leve', NULL, 20, 'Sala 2, prateleira B', TRUE, 1),
  ( 9, 'TOU-BR-U',      'Touca cirúrgica branca', 'Com elástico', 'Touca', 'Branco', 'U', 'Tricoline', NULL, 50, 'Gaveta 3', TRUE, 1),
  (10, 'SER-BOR-LOG',   'Bordado de logo', 'Precisa de matriz cadastrada', 'Serviço de bordado', NULL, NULL, NULL, NULL, NULL, NULL, TRUE, 2),
  (11, 'SER-AJU',       'Ajuste de costura', 'Barra, manga ou cintura', 'Serviço de costura', NULL, NULL, NULL, NULL, NULL, NULL, TRUE, 2),
  (12, 'JAL-GAB-BR-GG', 'Jaleco gabardine branco', 'Manga longa, 3 bolsos', 'Jaleco clássico', 'Branco', 'GG', 'Gabardine', 'Fora de linha', 5, 'Depósito', FALSE, 1);

/* ---------- Almoxarifados e estoque ---------- */
INSERT INTO Almoxarifado (IdAlmoxarifado, Nome, Descricao, Proprio, Tipo) VALUES
  (1, 'Fábrica', 'Estoque da fábrica', TRUE, 'Próprio'),
  (2, 'Loja 02', 'Estoque da loja 02', TRUE, 'Próprio'),
  (3, 'Loja 28', 'Estoque da loja 28', TRUE, 'Próprio'),
  (4, 'Costureira parceira', 'Peças em poder da costureira terceirizada', FALSE, 'Externo');

/* Saldo = livre para vender | Reservado = de pedidos Aprovado / Em produção / Pronto
   Serviços (3, 10, 11) não têm estoque (RF-09).
   Conferência das reservas:
     Fábrica  prod 6 → 4 (pedido 5)
     Loja 02  prod 1 → 5 (pedido 4) + 3 (pedido 6) = 8 | prod 4 → 2 (pedido 6)
              prod 8 → 6 (pedido 8) | prod 9 → 5 (pedido 4)
     Loja 28  prod 1 → 2 (pedido 7)
   Alguns saldos estão abaixo do mínimo ou zerados de propósito.                */
INSERT INTO Estoque (fk_Almoxarifado_IdAlmoxarifado, fk_Produto_Codigo, Saldo, Reservado) VALUES
  (1,  1,  80, 0), (1,  2,  60, 0), (1,  4,  30, 0), (1,  5,  30, 0), (1,  6, 20, 4),
  (1,  7,  50, 0), (1,  8,  40, 0), (1,  9, 200, 0), (1, 12,   3, 0),
  (2,  1,  40, 8), (2,  2,   3, 0), (2,  4,  10, 2), (2,  5,   8, 0), (2,  6,  2, 0),
  (2,  7,  12, 0), (2,  8,   6, 6), (2,  9,  30, 5),
  (3,  1,   6, 2), (3,  2,   4, 0), (3,  5,   1, 0), (3,  7,  0, 0), (3,  9, 15, 0),
  (4,  7,   5, 0);

/* ---------- Tabelas de preço ---------- */
INSERT INTO TabelaDePreco (IdTabela, Nome, Descricao) VALUES
  (1, 'Varejo', 'Preço de balcão'),
  (2, 'Atacado', 'A partir de 10 peças'),
  (3, 'Clínicas parceiras', 'Convênio com clínicas cadastradas');

INSERT INTO ItemTabelaDePreco (IdItem, Preco, fk_Produto_Codigo, fk_TabelaDePreco_IdTabela) VALUES
  ( 1, 139.90,  1, 1), ( 2, 149.90,  2, 1), ( 3, 139.90,  4, 1), ( 4, 139.90,  5, 1),
  ( 5, 154.90,  6, 1), ( 6,  89.90,  7, 1), ( 7,  89.90,  8, 1), ( 8,  19.90,  9, 1),
  ( 9,  25.00,  3, 1), (10,  45.00, 10, 1), (11,  20.00, 11, 1),
  (12, 129.90,  1, 2), (13, 139.90,  2, 2), (14,  79.90,  7, 2), (15,  79.90,  8, 2),
  (16,  17.90,  9, 2), (17,  15.00,  3, 2),
  (18, 124.90,  1, 3), (19, 134.90,  2, 3);

/* ---------- Bordados (um por item que leva bordado) ---------- */
INSERT INTO Bordado (IdBordado, TipoBordado, Imagem, Observacao, Localizacao, Tamanho, Cor, NumeroDePontos, Fonte, Texto, fk_Matriz_IdMatriz) VALUES
  ( 1, 'Texto',  NULL, NULL, 'Bolso esquerdo', '7 cm', 'Azul-marinho', 2100, 'Script', 'Dra. Joana Ribeiro', NULL),
  ( 2, 'Texto',  NULL, NULL, 'Bolso esquerdo', '6 cm', 'Branco',       1500, 'Arial',  'Dr. Marcos',         NULL),
  ( 3, 'Imagem', NULL, 'Logo centralizado', 'Bolso esquerdo', '8 cm', 'Verde', 8500, NULL, NULL, 2),
  ( 4, 'Texto',  NULL, NULL, 'Bolso esquerdo', '7 cm', 'Vinho',        1800, 'Script', 'Enf. Carla Mendes',  NULL),
  ( 5, 'Texto',  NULL, NULL, 'Bolso esquerdo', '7 cm', 'Azul-marinho', 1700, 'Script', 'Dra. Beatriz',       NULL),
  ( 6, 'Texto',  NULL, NULL, 'Bolso esquerdo', '7 cm', 'Azul-marinho', 1700, 'Script', 'Dr. Henrique',       NULL),
  ( 7, 'Texto',  NULL, NULL, 'Peito direito',  '6 cm', 'Preto',        1600, 'Arial',  'Fisio. Paula',       NULL),
  ( 8, 'Imagem', NULL, NULL, 'Manga direita',  '6 cm', 'Azul',         6200, NULL, NULL, 3),
  ( 9, 'Imagem', NULL, NULL, 'Bolso esquerdo', '8 cm', 'Verde',        8500, NULL, NULL, 2),
  (10, 'Texto',  NULL, NULL, 'Bolso esquerdo', '6 cm', 'Branco',       1500, 'Arial',  'Dr. Marcos',         NULL),
  (11, 'Texto',  NULL, NULL, 'Frente',         '5 cm', 'Azul',         1200, 'Arial',  'Equipe Sorriso',     NULL);

/* ---------- Pedidos ---------- */
INSERT INTO Pedido (NumeroPedido, DataPedido, DataEntrega, DataValidade, ValorTotal, Status, PossuiMatriz,
                    Observacao, Vendedor, Comissao, Origem, fk_Funcionarios_Matricula, fk_Cliente_IdCliente,
                    fk_Enderecos_IdEndereco, fk_Almoxarifado_IdAlmoxarifado, NumeroNotaFiscal,
                    DataComunicacao, MotivoCancelamento) VALUES
  ( 1, @hoje - INTERVAL  2 DAY, @hoje + INTERVAL 12 DAY, @hoje + INTERVAL  5 DAY,  279.80, 'Aberto',      FALSE,
    'Cliente quer ver a cor da linha antes de fechar', 'Lúcia Vendedora', 13.99, 'Loja',     3, 1, NULL, NULL, NULL, NULL, NULL),
  ( 2, @hoje - INTERVAL 20 DAY, NULL,                    @hoje - INTERVAL  5 DAY,  799.00, 'Aberto',      FALSE,
    'Orçamento para o centro cirúrgico', 'Paulo Vendedor', 39.95, 'WhatsApp', 6, 3, NULL, NULL, NULL, NULL, NULL),
  ( 3, @hoje - INTERVAL 10 DAY, @hoje + INTERVAL 15 DAY, @hoje + INTERVAL 10 DAY,  449.70, 'Aberto',      FALSE,
    'Pagamento estornado: cliente vai trocar a cor', 'Lúcia Vendedora', 22.49, 'Loja', 3, 4, NULL, NULL, NULL, NULL, NULL),
  ( 4, @hoje - INTERVAL  3 DAY, @hoje + INTERVAL 15 DAY, @hoje + INTERVAL  7 DAY,  749.00, 'Aprovado',    TRUE,
    'Kit para recepção da clínica', 'Paulo Vendedor', 37.45, 'WhatsApp', 6, 2, NULL, 2, NULL, NULL, NULL),
  ( 5, @hoje - INTERVAL  4 DAY, @hoje + INTERVAL 10 DAY, @hoje + INTERVAL  3 DAY,  619.60, 'Aprovado',    FALSE,
    NULL, 'Lúcia Vendedora', 30.98, 'Site', 3, 5, 6, 1, NULL, NULL, NULL),
  ( 6, @hoje - INTERVAL  8 DAY, @hoje + INTERVAL  4 DAY, @hoje - INTERVAL  1 DAY,  699.50, 'Em producao', FALSE,
    'Um jaleco para ela e outro para o marido', 'Lúcia Vendedora', 34.98, 'Loja', 3, 6, NULL, 2, NULL, NULL, NULL),
  ( 7, @hoje - INTERVAL 12 DAY, @hoje + INTERVAL  1 DAY, @hoje - INTERVAL  5 DAY,  279.80, 'Pronto',      FALSE,
    NULL, 'Paulo Vendedor', 13.99, 'WhatsApp', 6, 7, NULL, 3, NULL, NULL, NULL),
  ( 8, @hoje - INTERVAL 14 DAY, @hoje,                   @hoje - INTERVAL  7 DAY,  539.40, 'Pronto',      TRUE,
    'Retira na loja', 'Lúcia Vendedora', 26.97, 'Loja', 3, 8, NULL, 2, NULL, @hoje - INTERVAL 1 DAY, NULL),
  ( 9, @hoje - INTERVAL 25 DAY, @hoje - INTERVAL  5 DAY, @hoje - INTERVAL 18 DAY, 1399.00, 'Enviado',     TRUE,
    'Entregar no setor administrativo', 'Paulo Vendedor', 69.95, 'Site', 6, 2, 2, 1, '000123', @hoje - INTERVAL 7 DAY, NULL),
  (10, @hoje - INTERVAL 40 DAY, @hoje - INTERVAL 25 DAY, @hoje - INTERVAL 33 DAY,  279.80, 'Entregue',    FALSE,
    NULL, 'Paulo Vendedor', 13.99, 'Site', 6, 3, 3, 2, '000098', @hoje - INTERVAL 28 DAY, NULL),
  (11, @hoje - INTERVAL 30 DAY, @hoje - INTERVAL 15 DAY, @hoje - INTERVAL 23 DAY,  139.90, 'Cancelado',   FALSE,
    NULL, 'Lúcia Vendedora', 0.00, 'Loja', 3, 4, NULL, 2, NULL, NULL, 'Cliente desistiu da compra'),
  (12, @hoje - INTERVAL 60 DAY, @hoje - INTERVAL 50 DAY, @hoje - INTERVAL 53 DAY,  658.00, 'Entregue',    FALSE,
    'Toucas para a equipe toda', 'Lúcia Vendedora', 32.90, 'Loja', 3, 8, NULL, 1, '000071', @hoje - INTERVAL 51 DAY, NULL);

/* ---------- Itens dos pedidos ---------- */
INSERT INTO ItemPedido (IdItem, NumeroItem, Quantidade, PrecoUnitario, ValorTotal, Ajuste,
                        fk_Produto_Codigo, fk_Pedido_NumeroPedido, fk_ItemTabelaDePreco_IdItem, fk_Bordado_IdBordado) VALUES
  -- pedido 1 (negociação)
  ( 1, 1,  2, 139.90,  279.80, NULL,                  1,  1,  1,    1),
  -- pedido 2 (expirado, atacado)
  ( 2, 1, 10,  79.90,  799.00, NULL,                  7,  2, 14, NULL),
  -- pedido 3 (voltou para em aberto)
  ( 3, 1,  3, 149.90,  449.70, NULL,                  2,  3,  2,    2),
  -- pedido 4 (aprovado, sem pagamento)
  ( 4, 1,  5, 129.90,  649.50, NULL,                  1,  4, 12,    3),
  ( 5, 2,  5,  19.90,   99.50, NULL,                  9,  4,  8, NULL),
  -- pedido 5 (aprovado, com sinal e OS)
  ( 6, 1,  4, 154.90,  619.60, 'Encurtar manga 2 cm', 6,  5,  5,    4),
  -- pedido 6 (em produção)
  ( 7, 1,  3, 139.90,  419.70, NULL,                  1,  6,  1,    5),
  ( 8, 2,  2, 139.90,  279.80, 'Barra 3 cm',          4,  6,  3,    6),
  -- pedido 7 (pronto, sem aviso)
  ( 9, 1,  2, 139.90,  279.80, NULL,                  1,  7,  1,    7),
  -- pedido 8 (pronto, avisado)
  (10, 1,  6,  89.90,  539.40, NULL,                  8,  8,  7,    8),
  -- pedido 9 (enviado)
  (11, 1, 10, 139.90, 1399.00, NULL,                  2,  9, 13,    9),
  -- pedido 10 (entregue, sem bordado)
  (12, 1,  2, 139.90,  279.80, NULL,                  5, 10,  4, NULL),
  -- pedido 11 (cancelado)
  (13, 1,  1, 139.90,  139.90, NULL,                  1, 11,  1,   10),
  -- pedido 12 (entregue há ~2 meses)
  (14, 1, 20,  17.90,  358.00, NULL,                  9, 12, 16, NULL),
  (15, 2, 20,  15.00,  300.00, NULL,                  3, 12, 17,   11);

/* ---------- Pagamentos ---------- */
INSERT INTO Pagamento (IdPagamento, Tipo, Forma, Valor, DataPagamento, Comprovante, Situacao,
                       MotivoEstorno, DataEstorno, fk_Pedido_NumeroPedido) VALUES
  ( 1, 'Sinal',    'Pix',               200.00, @hoje - INTERVAL  9 DAY, 'E1234567890', 'Estornado',
    'Cliente vai trocar a cor do jaleco', @hoje - INTERVAL 8 DAY, 3),
  ( 2, 'Sinal',    'Pix',               309.80, @hoje - INTERVAL  3 DAY, 'E2233445566', 'Confirmado', NULL, NULL, 5),
  ( 3, 'Integral', 'Cartão de crédito', 699.50, @hoje - INTERVAL  7 DAY, 'NSU 004512',  'Confirmado', NULL, NULL, 6),
  ( 4, 'Sinal',    'Dinheiro',          139.90, @hoje - INTERVAL 11 DAY, NULL,          'Confirmado', NULL, NULL, 7),
  ( 5, 'Saldo',    'Pix',               139.90, @hoje - INTERVAL  6 DAY, 'E9988776655', 'Confirmado', NULL, NULL, 7),
  ( 6, 'Integral', 'Boleto',            539.40, @hoje - INTERVAL 13 DAY, 'Boleto 778899', 'Confirmado', NULL, NULL, 8),
  ( 7, 'Integral', 'Transferência',    1399.00, @hoje - INTERVAL 24 DAY, 'TED 556677',  'Confirmado', NULL, NULL, 9),
  ( 8, 'Integral', 'Cartão de débito',  279.80, @hoje - INTERVAL 39 DAY, 'NSU 001122',  'Confirmado', NULL, NULL, 10),
  ( 9, 'Integral', 'Pix',               139.90, @hoje - INTERVAL 29 DAY, 'E5544332211', 'Estornado',
    'Pedido cancelado a pedido do cliente', @hoje - INTERVAL 27 DAY, 11),
  (10, 'Integral', 'Dinheiro',          658.00, @hoje - INTERVAL 60 DAY, NULL,          'Confirmado', NULL, NULL, 12);

/* ---------- Ordens de serviço (uma por pedido que tem bordado ou ajuste) ---------- */
INSERT INTO OrdemDeServico (IdOrdem, Ajustes, Observacao, DataEmissao, fk_Pedido_NumeroPedido) VALUES
  (1, 'Encurtar manga 2 cm', 'Conferir medida com a cliente antes de cortar', @hoje - INTERVAL 2 DAY,  5),
  (2, 'Barra 3 cm',          NULL,                                       @hoje - INTERVAL 7 DAY,  6),
  (3, NULL,                  NULL,                                       @hoje - INTERVAL 10 DAY, 7),
  (4, NULL,                  'Usar a matriz da manga direita',            @hoje - INTERVAL 12 DAY, 8),
  (5, NULL,                  NULL,                                       @hoje - INTERVAL 23 DAY, 9),
  (6, NULL,                  NULL,                                       @hoje - INTERVAL 58 DAY, 12);

INSERT INTO ItensOrdemServico (IdItemOS, NumeroItem, Quantidade, Ajuste, fk_ItemPedido_IdItem, fk_OrdemDeServico_IdOrdem) VALUES
  (1, 1,  4, 'Encurtar manga 2 cm',  6, 1),
  (2, 1,  3, NULL,                   7, 2),
  (3, 2,  2, 'Barra 3 cm',           8, 2),
  (4, 1,  2, NULL,                   9, 3),
  (5, 1,  6, NULL,                  10, 4),
  (6, 1, 10, NULL,                  11, 5),
  (7, 1, 20, NULL,                  15, 6);

/* ---------- Agenda e tarefas ---------- */
INSERT INTO Agenda (IdAgenda, DataCriacao, Nome, Descricao) VALUES
  (1, @hoje - INTERVAL 7 DAY, 'Bordado - semana atual', 'Fila das máquinas de bordado'),
  (2, @hoje - INTERVAL 7 DAY, 'Costura - semana atual', 'Ajustes e acabamentos');

INSERT INTO Tarefas (IdTarefa, Nome, Descricao, Tipo, Status, Unidade, Maquina, TempoEstimado,
                     DataHoraInicio, DataHoraFim, Observacao, Local,
                     fk_ItensOrdemServico_IdItemOS, fk_Funcionarios_Matricula, fk_Agenda_IdAgenda) VALUES
  -- OS 1 (pedido 5): tudo pendente, esperando ir para produção
  ( 1, 'Bordado · Jaleco microfibra azul-marinho · G', NULL, 'Bordado', 'Pendente', 'Fábrica', 'Tajima 1', 60,
    NULL, NULL, NULL, NULL, 1, 1, 1),
  ( 2, 'Costura · Jaleco microfibra azul-marinho · G', 'Encurtar manga 2 cm', 'Costura', 'Pendente', 'Fábrica', NULL, 40,
    NULL, NULL, NULL, NULL, 1, 2, 2),
  -- OS 2 (pedido 6): em produção
  ( 3, 'Bordado · Jaleco gabardine branco · M', NULL, 'Bordado', 'Em andamento', 'Loja 02', 'Brother PR-1050', 45,
    TIMESTAMP(@hoje - INTERVAL 1 DAY, '09:00:00'), NULL, NULL, NULL, 2, 4, 1),
  ( 4, 'Bordado · Jaleco gabardine branco · P', NULL, 'Bordado', 'Pendente', 'Loja 02', 'Brother PR-1050', 30,
    NULL, NULL, NULL, NULL, 3, 4, 1),
  ( 5, 'Costura · Jaleco gabardine branco · P', 'Barra 3 cm', 'Costura', 'Concluida', 'Fábrica', NULL, 25,
    TIMESTAMP(@hoje - INTERVAL 3 DAY, '14:00:00'), TIMESTAMP(@hoje - INTERVAL 3 DAY, '14:30:00'), NULL, NULL, 3, 5, 2),
  -- OS 3 (pedido 7): concluída
  ( 6, 'Bordado · Jaleco gabardine branco · M', NULL, 'Bordado', 'Concluida', 'Loja 28', 'Tajima 2', 30,
    TIMESTAMP(@hoje - INTERVAL 4 DAY, '10:00:00'), TIMESTAMP(@hoje - INTERVAL 4 DAY, '10:40:00'), NULL, NULL, 4, 1, 1),
  -- OS 4 (pedido 8): concluída
  ( 7, 'Bordado · Pijama cirúrgico verde · G', NULL, 'Bordado', 'Concluida', 'Fábrica', 'Tajima 1', 90,
    TIMESTAMP(@hoje - INTERVAL 6 DAY, '08:00:00'), TIMESTAMP(@hoje - INTERVAL 6 DAY, '09:45:00'), NULL, NULL, 5, 4, 1),
  -- OS 5 (pedido 9): concluída
  ( 8, 'Bordado · Jaleco microfibra azul-marinho · M', NULL, 'Bordado', 'Concluida', 'Fábrica', 'Tajima 1', 150,
    TIMESTAMP(@hoje - INTERVAL 15 DAY, '08:00:00'), TIMESTAMP(@hoje - INTERVAL 15 DAY, '11:00:00'), NULL, NULL, 6, 1, NULL),
  -- OS 6 (pedido 12): concluída, e uma tarefa que foi cancelada
  ( 9, 'Bordado · Bordado de nome', NULL, 'Bordado', 'Concluida', 'Fábrica', 'Tajima 2', 120,
    TIMESTAMP(@hoje - INTERVAL 56 DAY, '08:00:00'), TIMESTAMP(@hoje - INTERVAL 56 DAY, '10:30:00'), NULL, NULL, 7, 4, NULL),
  (10, 'Bordado · Bordado de nome', 'Lançada em duplicidade', 'Bordado', 'Cancelada', 'Fábrica', 'Tajima 1', 120,
    NULL, NULL, 'Duplicada', NULL, 7, 1, NULL);

/* ---------- Postagens (expedição) ---------- */
INSERT INTO Postagem (IdPostagem, CodigoDeRastreio, DataPostagem, DataRecebimento, Status, Frete, Transportadora, fk_Pedido_NumeroPedido) VALUES
  (1, 'QB123456789BR', @hoje - INTERVAL  6 DAY, NULL,                    'Em transito', 35.00, 'Correios',     9),
  (2, 'JD000987654',   @hoje - INTERVAL 27 DAY, @hoje - INTERVAL 25 DAY, 'Entregue',    22.50, 'Jadlog',      10);
