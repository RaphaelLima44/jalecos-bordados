/* ============================================================
   Dados de exemplo para testar a API
   Ordem para rodar no Workbench:
     1. schema.sql
     2. este arquivo
   ============================================================ */
USE jalecosbordado;
SET NAMES utf8mb4;

-- Clientes: IdCliente 1 e 2
INSERT INTO Clientes (TipoPessoa, Nome, CPF_CNPJ, Email, Sexo, Telefone) VALUES
  ('F', 'Joana Ribeiro Dias', '111.111.111-11', 'joana@email.com', 'F', '(31) 99999-0001'),
  ('J', 'Clínica Vida Plena', '11.111.111/0001-11', 'contato@vidaplena.com', NULL, '(31) 3333-0002');

-- Matriz: IdMatriz 1 (para testar bordado do tipo Logo)
INSERT INTO Matriz (Nome, Pontos, Desenvolvedor) VALUES
  ('Brasão Medicina 2026', 12000, 'Ateliê');

-- Almoxarifados: 1 Fábrica, 2 Loja 02, 3 Loja 28
INSERT INTO Almoxarifado (Nome, Descricao, Proprio) VALUES
  ('Fábrica', 'Estoque da fábrica', TRUE),
  ('Loja 02', 'Estoque da loja 02', TRUE),
  ('Loja 28', 'Estoque da loja 28', TRUE);

/* Saldo dos produtos de Material (o 3 é Serviço e não tem estoque, RF-09)
     1 = JAL-GAB-BR-M   2 = JAL-MIC-AZ-M   3 = SER-BOR-NOM (Serviço) */
INSERT INTO Estoque (fk_Almoxarifado_IdAlmoxarifado, fk_Produto_Codigo, Saldo) VALUES
  (2, 1, 40),
  (3, 1, 6),
  (1, 2, 60),
  (2, 2, 3);

-- Setores e funcionários (a OS só aceita responsáveis de Bordado ou Costura, RF-29)
INSERT INTO Setor (Nome) VALUES ('Bordado'), ('Costura'), ('Vendas');

INSERT INTO Funcionarios (Nome, CPF, Telefone, fk_Setor_IdSetor) VALUES
  ('Rosa Bordadeira', '222.222.222-22', '(31) 98888-0001', (SELECT IdSetor FROM Setor WHERE Nome = 'Bordado')),
  ('Marta Costureira', '333.333.333-33', '(31) 98888-0002', (SELECT IdSetor FROM Setor WHERE Nome = 'Costura')),
  ('Lúcia Vendedora', '444.444.444-44', '(31) 98888-0003', (SELECT IdSetor FROM Setor WHERE Nome = 'Vendas'));

INSERT INTO Produto (SKU, Nome, Modelo, Cor, Tamanho, Tecido, EstoqueMinimo, Localizacao, Ativo,
                     fk_TipoDeProduto_IdTipoProduto)
VALUES
  ('JAL-GAB-BR-M', 'Jaleco gabardine branco', 'Jaleco clássico', 'Branco', 'M', 'Gabardine', 15,
   'Sala 1, prateleira B', TRUE, (SELECT IdTipoProduto FROM TipoDeProduto WHERE Nome = 'Material')),
  ('JAL-MIC-AZ-M', 'Jaleco microfibra azul-marinho', 'Jaleco acinturado', 'Azul-marinho', 'M',
   'Microfibra', 20, 'Lote 4', TRUE, (SELECT IdTipoProduto FROM TipoDeProduto WHERE Nome = 'Material')),
  ('SER-BOR-NOM', 'Bordado de nome', 'Serviço de bordado', NULL, NULL, NULL, NULL, NULL, TRUE,
   (SELECT IdTipoProduto FROM TipoDeProduto WHERE Nome = 'Serviço'));
