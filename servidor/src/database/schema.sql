/* ============================================================
   Modelo Físico - Jalecos Bordados 
   ============================================================ */

CREATE DATABASE jalecosbordado;

USE jalecosbordado;

/*  Matrizes e bordados  */

CREATE TABLE Matriz (
    IdMatriz INT AUTO_INCREMENT PRIMARY KEY,
    Nome VARCHAR(50)  NOT NULL,
    Pontos INT,
    Imagem VARCHAR(255),          -- caminho/URL do arquivo de imagem
    Observacao VARCHAR(500),
    Desenvolvedor VARCHAR(50)
);

CREATE TABLE Bordado (
    IdBordado INT AUTO_INCREMENT PRIMARY KEY,
    TipoBordado ENUM('Imagem', 'Texto') NOT NULL, 
    Imagem VARCHAR(255),   -- caminho/URL do arquivo de imagem
    Observacao VARCHAR(100),
    Localizacao VARCHAR(50),
    Tamanho VARCHAR(10),
    Cor VARCHAR(20),
    NumeroDePontos  INT,
    Fonte VARCHAR(50),
    Texto VARCHAR(100),
    fk_Matriz_IdMatriz INT,
    FOREIGN KEY (fk_Matriz_IdMatriz) REFERENCES Matriz (IdMatriz)
    ON DELETE SET NULL
);

/*  Localidades  */

CREATE TABLE Estados (
    IdEstado INT AUTO_INCREMENT PRIMARY KEY,
    Nome VARCHAR(50) NOT NULL,
    Sigla CHAR(2) NOT NULL UNIQUE
);

CREATE TABLE Municipios (
    IdMunicipio INT AUTO_INCREMENT PRIMARY KEY,
    Nome VARCHAR(50) NOT NULL,
    CodigoIBGE INT UNIQUE,
    fk_Estado_IdEstado INT NOT NULL,
    FOREIGN KEY (fk_Estado_IdEstado) REFERENCES Estados (IdEstado)
    ON DELETE RESTRICT
);

/*  Clientes e endereços  */

CREATE TABLE Clientes (
    IdCliente INT AUTO_INCREMENT PRIMARY KEY,
    TipoPessoa CHAR(1) NOT NULL,  -- F = física, J = jurídica
    RazaoSocial VARCHAR(100),
    Nome VARCHAR(100) NOT NULL,
    CPF_CNPJ VARCHAR(18)  NOT NULL UNIQUE,
    Email VARCHAR(100),
    Sexo CHAR(1), -- M, F, O; nulo para pessoa jurídica
    Telefone VARCHAR(15),
    CHECK (TipoPessoa IN ('F', 'J')),
    CHECK (Sexo IS NULL OR Sexo IN ('M', 'F', 'O'))
);

-- Um cliente pode ter vários endereços (entrega, cobrança etc.)
CREATE TABLE Enderecos (
    IdEndereco INT AUTO_INCREMENT PRIMARY KEY,
    Logradouro VARCHAR(100) NOT NULL,
    Numero VARCHAR(10),
    Complemento VARCHAR(50),
    Bairro VARCHAR(50),
    CEP CHAR(8), -- somente dígitos
    fk_Municipios_IdMunicipio INT NOT NULL,
    fk_Clientes_IdCliente     INT NOT NULL,
    FOREIGN KEY (fk_Municipios_IdMunicipio) REFERENCES Municipios (IdMunicipio)
    ON DELETE RESTRICT,
    FOREIGN KEY (fk_Clientes_IdCliente) REFERENCES Clientes (IdCliente)
    ON DELETE CASCADE
);

/*  Funcionários e usuários  */

CREATE TABLE Setor (
    IdSetor INT AUTO_INCREMENT PRIMARY KEY,
    Nome VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE Funcionarios (
    Matricula INT AUTO_INCREMENT PRIMARY KEY,
    Nome VARCHAR(100) NOT NULL,
    CPF VARCHAR(14)  NOT NULL UNIQUE,
    DataNasc DATE,
    RG VARCHAR(20),
    Telefone VARCHAR(15),
    Email VARCHAR(100),
    fk_Setor_IdSetor INT NOT NULL,
    FOREIGN KEY (fk_Setor_IdSetor) REFERENCES Setor (IdSetor)
    ON DELETE RESTRICT
);

CREATE TABLE Usuarios (
    IdUsuario INT AUTO_INCREMENT PRIMARY KEY,
    Login VARCHAR(50)  NOT NULL UNIQUE,
    Senha VARCHAR(255) NOT NULL,  -- armazenar apenas o hash (bcrypt/argon2)
    Admin  BOOLEAN NOT NULL DEFAULT FALSE,
    fk_Funcionarios_Matricula INT NOT NULL UNIQUE,
    FOREIGN KEY (fk_Funcionarios_Matricula) REFERENCES Funcionarios (Matricula)
    ON DELETE CASCADE
);

/*  Produtos e estoque  */

CREATE TABLE TipoDeProduto (
    IdTipoProduto INT AUTO_INCREMENT PRIMARY KEY,
    Nome VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE Produto (
    Codigo INT AUTO_INCREMENT PRIMARY KEY,
    Nome VARCHAR(100) NOT NULL,
    Descricao VARCHAR(255),
    Tamanho VARCHAR(10),
    Modelo VARCHAR(50),
    Observacao VARCHAR(255),
    Cor VARCHAR(30),
    Tecido VARCHAR(50),
    fk_TipoDeProduto_IdTipoProduto INT NOT NULL,
    FOREIGN KEY (fk_TipoDeProduto_IdTipoProduto) REFERENCES TipoDeProduto (IdTipoProduto)
    ON DELETE RESTRICT
);

CREATE TABLE Almoxarifado (
    IdAlmoxarifado INT AUTO_INCREMENT PRIMARY KEY,
    Nome VARCHAR(50) NOT NULL,
    Descricao VARCHAR(100),
    Proprio BOOLEAN NOT NULL DEFAULT TRUE  -- TRUE = próprio, FALSE = de terceiros
);

-- Saldo de cada produto em cada almoxarifado (relação N:N)
CREATE TABLE Estoque (
    fk_Almoxarifado_IdAlmoxarifado INT NOT NULL,
    fk_Produto_Codigo INT NOT NULL,
    Saldo INT NOT NULL DEFAULT 0,
    PRIMARY KEY (fk_Almoxarifado_IdAlmoxarifado, fk_Produto_Codigo),
    FOREIGN KEY (fk_Almoxarifado_IdAlmoxarifado) REFERENCES Almoxarifado (IdAlmoxarifado)
    ON DELETE RESTRICT,
    FOREIGN KEY (fk_Produto_Codigo) REFERENCES Produto (Codigo)
    ON DELETE RESTRICT
);

/*  Preços  */

CREATE TABLE TabelaDePreco (
    IdTabela INT AUTO_INCREMENT PRIMARY KEY,
    Nome VARCHAR(50) NOT NULL,
    Descricao VARCHAR(100)
);

CREATE TABLE ItemTabelaDePreco (
    IdItem INT AUTO_INCREMENT PRIMARY KEY,
    Preco DECIMAL(10,2) NOT NULL,
    fk_Produto_Codigo INT NOT NULL,
    fk_TabelaDePreco_IdTabela INT NOT NULL,
    UNIQUE (fk_Produto_Codigo, fk_TabelaDePreco_IdTabela),
    CHECK (Preco >= 0),
    FOREIGN KEY (fk_Produto_Codigo) REFERENCES Produto (Codigo)
    ON DELETE CASCADE,
    FOREIGN KEY (fk_TabelaDePreco_IdTabela) REFERENCES TabelaDePreco (IdTabela)
    ON DELETE CASCADE
);

/*  Pedidos  */

CREATE TABLE Pedido (
    NumeroPedido INT AUTO_INCREMENT PRIMARY KEY,
    DataPedido DATE NOT NULL,
    DataEntrega DATE,
    ValorTotal DECIMAL(10,2) NOT NULL DEFAULT 0,
    Status ENUM('Aberto', 'Em producao', 'Pronto', 'Enviado', 'Entregue', 'Cancelado')
    NOT NULL DEFAULT 'Aberto',
    PossuiMatriz BOOLEAN NOT NULL DEFAULT FALSE,
    ArquivoNotaFiscal VARCHAR(255),  -- caminho/URL do XML ou PDF da nota
    Observacao VARCHAR(500),
    Vendedor VARCHAR(50),
    Comissao DECIMAL(10,2),
    Origem VARCHAR(25),
    fk_Funcionarios_Matricula INT,  -- vendedor
    fk_Cliente_IdCliente INT NOT NULL,
    fk_Enderecos_IdEndereco INT, -- endereço de entrega (nulo = retirada)
    CHECK (DataEntrega IS NULL OR DataEntrega >= DataPedido),
    FOREIGN KEY (fk_Funcionarios_Matricula) REFERENCES Funcionarios (Matricula)
    ON DELETE SET NULL,
    FOREIGN KEY (fk_Cliente_IdCliente) REFERENCES Clientes (IdCliente)
    ON DELETE RESTRICT,
    FOREIGN KEY (fk_Enderecos_IdEndereco) REFERENCES Enderecos (IdEndereco)
    ON DELETE RESTRICT
);

CREATE TABLE ItemPedido (
    IdItem INT AUTO_INCREMENT PRIMARY KEY,
    NumeroItem INT NOT NULL,
    Quantidade INT NOT NULL,
    PrecoUnitario DECIMAL(10,2) NOT NULL,
    ValorTotal DECIMAL(10,2) NOT NULL,
    Ajuste VARCHAR(255),
    fk_Produto_Codigo INT NOT NULL,
    fk_Pedido_NumeroPedido INT NOT NULL,
    fk_ItemTabelaDePreco_IdItem INT, -- preço de origem (produto + tabela)
    fk_Bordado_IdBordado INT,  -- a matriz é obtida via Bordado
    UNIQUE (fk_Pedido_NumeroPedido, NumeroItem),
    CHECK (Quantidade > 0),
    CHECK (PrecoUnitario >= 0),
    FOREIGN KEY (fk_Produto_Codigo) REFERENCES Produto (Codigo)
    ON DELETE RESTRICT,
    FOREIGN KEY (fk_Pedido_NumeroPedido) REFERENCES Pedido (NumeroPedido)
    ON DELETE CASCADE,
    FOREIGN KEY (fk_ItemTabelaDePreco_IdItem) REFERENCES ItemTabelaDePreco (IdItem)
    ON DELETE SET NULL,
    FOREIGN KEY (fk_Bordado_IdBordado) REFERENCES Bordado (IdBordado)
    ON DELETE SET NULL
);

/*  Ordens de serviço  */

CREATE TABLE OrdemDeServico (
    IdOrdem INT AUTO_INCREMENT PRIMARY KEY,
    Ajustes VARCHAR(255),
    Observacao VARCHAR(255),
    fk_Pedido_NumeroPedido INT NOT NULL,
    FOREIGN KEY (fk_Pedido_NumeroPedido) REFERENCES Pedido (NumeroPedido)
    ON DELETE CASCADE
);

CREATE TABLE ItensOrdemServico (
    IdItemOS INT AUTO_INCREMENT PRIMARY KEY,
    NumeroItem INT NOT NULL,
    Quantidade INT NOT NULL,
    Ajuste VARCHAR(255),
    fk_ItemPedido_IdItem INT NOT NULL,
    fk_OrdemDeServico_IdOrdem INT NOT NULL,
    UNIQUE (fk_OrdemDeServico_IdOrdem, NumeroItem),
    CHECK (Quantidade > 0),
    FOREIGN KEY (fk_ItemPedido_IdItem) REFERENCES ItemPedido (IdItem)
    ON DELETE CASCADE,
    FOREIGN KEY (fk_OrdemDeServico_IdOrdem) REFERENCES OrdemDeServico (IdOrdem)
    ON DELETE CASCADE
);

/* Agenda e tarefas */

-- Uma agenda contém várias tarefas
CREATE TABLE Agenda (
    IdAgenda INT AUTO_INCREMENT PRIMARY KEY,
    DataCriacao DATE NOT NULL,
    Nome VARCHAR(50) NOT NULL,
    Descricao VARCHAR(100)
);

CREATE TABLE Tarefas (
    IdTarefa INT AUTO_INCREMENT PRIMARY KEY,
    Nome VARCHAR(50) NOT NULL,
    Descricao VARCHAR(255),
    DataHoraInicio DATETIME,
    DataHoraFim DATETIME,
    Observacao VARCHAR(255),
    Status ENUM('Pendente', 'Em andamento', 'Concluida', 'Cancelada')
    NOT NULL DEFAULT 'Pendente',
    Local VARCHAR(50),
    fk_ItensOrdemServico_IdItemOS INT,
    fk_Funcionarios_Matricula INT,
    fk_Agenda_IdAgenda INT,
    CHECK (DataHoraFim IS NULL OR DataHoraInicio IS NULL OR DataHoraFim >= DataHoraInicio),
    FOREIGN KEY (fk_ItensOrdemServico_IdItemOS) REFERENCES ItensOrdemServico (IdItemOS)
    ON DELETE CASCADE,
    FOREIGN KEY (fk_Funcionarios_Matricula) REFERENCES Funcionarios (Matricula)
    ON DELETE SET NULL,
    FOREIGN KEY (fk_Agenda_IdAgenda) REFERENCES Agenda (IdAgenda)
    ON DELETE SET NULL
);

/* Postagens  */

CREATE TABLE Postagem (
    IdPostagem INT AUTO_INCREMENT PRIMARY KEY,
    CodigoDeRastreio VARCHAR(50) UNIQUE,
    DataPostagem DATE,
    DataRecebimento DATE,
    Status ENUM('Aguardando postagem', 'Postado', 'Em transito', 'Entregue', 'Devolvido')
    NOT NULL DEFAULT 'Aguardando postagem',
    Frete DECIMAL(10,2),
    fk_Pedido_NumeroPedido INT NOT NULL,
    CHECK (DataRecebimento IS NULL OR DataPostagem IS NULL OR DataRecebimento >= DataPostagem),
    FOREIGN KEY (fk_Pedido_NumeroPedido) REFERENCES Pedido (NumeroPedido)
    ON DELETE CASCADE
);

/* Pedido 
   Status ganha 'Aprovado': o pedido fechado, com estoque reservado,
   esperando pagamento para ir à produção (RF-15, RF-43).          */
ALTER TABLE Pedido
    MODIFY Status ENUM('Aberto', 'Aprovado', 'Em producao', 'Pronto', 'Enviado', 'Entregue', 'Cancelado')
        NOT NULL DEFAULT 'Aberto',
    ADD DataValidade DATE,                 -- até quando vale o pedido em aberto (RF-40)
    ADD NumeroNotaFiscal VARCHAR(50),      -- RF-48
    ADD DataComunicacao DATE;              -- quando o cliente foi avisado que está pronto (RF-56)

/* Pagamentos do pedido (RF-42, RF-43, RF-44)  */
CREATE TABLE Pagamento (
    IdPagamento INT AUTO_INCREMENT PRIMARY KEY,
    Tipo ENUM('Integral', 'Sinal', 'Saldo', 'Mostruário') NOT NULL,
    Forma VARCHAR(30) NOT NULL,            -- Pix, dinheiro, cartão...
    Valor DECIMAL(10,2) NOT NULL,
    DataPagamento DATE NOT NULL,
    Comprovante VARCHAR(255),              -- número ou observação do comprovante
    Situacao ENUM('Confirmado', 'Estornado') NOT NULL DEFAULT 'Confirmado',
    MotivoEstorno VARCHAR(255),
    DataEstorno DATETIME,
    fk_Pedido_NumeroPedido INT NOT NULL,
    CHECK (Valor > 0),
    FOREIGN KEY (fk_Pedido_NumeroPedido) REFERENCES Pedido (NumeroPedido)
    ON DELETE CASCADE
);

/* Expedição (RF-49) */
ALTER TABLE Postagem
    ADD Transportadora VARCHAR(50);

/* Estoque: quantidade reservada (RF-12, RF-15)
   Saldo     = o que está livre para vender
   Reservado = peças de pedidos fechados que ainda não saíram
   Fechar o pedido tira do Saldo e põe no Reservado.               */
ALTER TABLE Estoque
    ADD Reservado INT NOT NULL DEFAULT 0;

/* Ordem de serviço e tarefas (RF-27, RF-28)  */
ALTER TABLE OrdemDeServico
    ADD DataEmissao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE Tarefas
    ADD Tipo ENUM('Bordado', 'Costura') NOT NULL DEFAULT 'Bordado',
    ADD Unidade VARCHAR(50),
    ADD Maquina VARCHAR(50),
    ADD TempoEstimado INT;                 -- em minutos

-- Uma ordem de serviço por pedido
ALTER TABLE OrdemDeServico
    ADD UNIQUE (fk_Pedido_NumeroPedido);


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