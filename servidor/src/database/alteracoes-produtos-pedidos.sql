USE jalecosbordado;
SET NAMES utf8mb4;

ALTER TABLE Produto
    ADD SKU VARCHAR(30) UNIQUE,
    ADD EstoqueMinimo INT,
    ADD Localizacao VARCHAR(100),
    ADD Ativo BOOLEAN NOT NULL DEFAULT TRUE;

INSERT INTO TipoDeProduto (Nome) VALUES ('Material'), ('Serviço');

ALTER TABLE Pedido
    ADD MotivoCancelamento VARCHAR(500),
    ADD fk_Almoxarifado_IdAlmoxarifado INT,
    ADD FOREIGN KEY (fk_Almoxarifado_IdAlmoxarifado)
        REFERENCES Almoxarifado (IdAlmoxarifado) ON DELETE RESTRICT;

INSERT INTO Produto (SKU, Nome, Modelo, Cor, Tamanho, Tecido, EstoqueMinimo, Localizacao, Ativo,
                     fk_TipoDeProduto_IdTipoProduto)
VALUES
  ('JAL-GAB-BR-M', 'Jaleco gabardine branco', 'Jaleco clássico', 'Branco', 'M', 'Gabardine', 15,
   'Sala 1, prateleira B', TRUE, (SELECT IdTipoProduto FROM TipoDeProduto WHERE Nome = 'Material')),
  ('JAL-MIC-AZ-M', 'Jaleco microfibra azul-marinho', 'Jaleco acinturado', 'Azul-marinho', 'M',
   'Microfibra', 20, 'Lote 4', TRUE, (SELECT IdTipoProduto FROM TipoDeProduto WHERE Nome = 'Material')),
  ('SER-BOR-NOM', 'Bordado de nome', 'Serviço de bordado', NULL, NULL, NULL, NULL, NULL, TRUE,
   (SELECT IdTipoProduto FROM TipoDeProduto WHERE Nome = 'Serviço'));
