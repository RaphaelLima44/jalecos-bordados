CREATE DATABASE IF NOT EXISTS jalecosbordado;
USE jalecosbordado;

CREATE TABLE `Agenda` (
  `IdAgenda` int NOT NULL AUTO_INCREMENT,
  `DataCriacao` date NOT NULL,
  `Nome` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Descricao` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`IdAgenda`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `Almoxarifado` (
  `IdAlmoxarifado` int NOT NULL AUTO_INCREMENT,
  `Nome` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Descricao` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Proprio` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`IdAlmoxarifado`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `Bordado` (
  `IdBordado` int NOT NULL AUTO_INCREMENT,
  `TipoBordado` enum('Imagem','Texto') COLLATE utf8mb4_unicode_ci NOT NULL,
  `Imagem` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Observacao` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Localizacao` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Tamanho` varchar(10) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Cor` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `NumeroDePontos` int DEFAULT NULL,
  `Fonte` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Texto` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fk_Matriz_IdMatriz` int DEFAULT NULL,
  PRIMARY KEY (`IdBordado`),
  KEY `fk_Matriz_IdMatriz` (`fk_Matriz_IdMatriz`),
  CONSTRAINT `Bordado_ibfk_1` FOREIGN KEY (`fk_Matriz_IdMatriz`) REFERENCES `Matriz` (`IdMatriz`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `Clientes` (
  `IdCliente` int NOT NULL AUTO_INCREMENT,
  `TipoPessoa` char(1) COLLATE utf8mb4_unicode_ci NOT NULL,
  `RazaoSocial` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Nome` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `CPF_CNPJ` varchar(18) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Email` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Sexo` char(1) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Telefone` varchar(15) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `TipoCliente` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Consumidor final',
  `NomeFantasia` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `PessoaContato` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Ativo` tinyint(1) NOT NULL DEFAULT '1',
  `Observacoes` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`IdCliente`),
  UNIQUE KEY `CPF_CNPJ` (`CPF_CNPJ`),
  CONSTRAINT `Clientes_chk_1` CHECK ((`TipoPessoa` in (_utf8mb4'F',_utf8mb4'J'))),
  CONSTRAINT `Clientes_chk_2` CHECK (((`Sexo` is null) or (`Sexo` in (_utf8mb4'M',_utf8mb4'F',_utf8mb4'O'))))
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `Enderecos` (
  `IdEndereco` int NOT NULL AUTO_INCREMENT,
  `Logradouro` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Numero` varchar(10) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Complemento` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Bairro` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `CEP` char(8) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fk_Municipios_IdMunicipio` int NOT NULL,
  `fk_Clientes_IdCliente` int NOT NULL,
  PRIMARY KEY (`IdEndereco`),
  KEY `fk_Municipios_IdMunicipio` (`fk_Municipios_IdMunicipio`),
  KEY `fk_Clientes_IdCliente` (`fk_Clientes_IdCliente`),
  CONSTRAINT `Enderecos_ibfk_1` FOREIGN KEY (`fk_Municipios_IdMunicipio`) REFERENCES `Municipios` (`IdMunicipio`) ON DELETE RESTRICT,
  CONSTRAINT `Enderecos_ibfk_2` FOREIGN KEY (`fk_Clientes_IdCliente`) REFERENCES `Clientes` (`IdCliente`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `Estados` (
  `IdEstado` int NOT NULL AUTO_INCREMENT,
  `Nome` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Sigla` char(2) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`IdEstado`),
  UNIQUE KEY `Sigla` (`Sigla`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `Estoque` (
  `fk_Almoxarifado_IdAlmoxarifado` int NOT NULL,
  `fk_Produto_Codigo` int NOT NULL,
  `Saldo` int NOT NULL DEFAULT '0',
  `Reservado` int NOT NULL DEFAULT '0',
  PRIMARY KEY (`fk_Almoxarifado_IdAlmoxarifado`,`fk_Produto_Codigo`),
  KEY `fk_Produto_Codigo` (`fk_Produto_Codigo`),
  CONSTRAINT `Estoque_ibfk_1` FOREIGN KEY (`fk_Almoxarifado_IdAlmoxarifado`) REFERENCES `Almoxarifado` (`IdAlmoxarifado`) ON DELETE RESTRICT,
  CONSTRAINT `Estoque_ibfk_2` FOREIGN KEY (`fk_Produto_Codigo`) REFERENCES `Produto` (`Codigo`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `Funcionarios` (
  `Matricula` int NOT NULL AUTO_INCREMENT,
  `Nome` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `CPF` varchar(14) COLLATE utf8mb4_unicode_ci NOT NULL,
  `DataNasc` date DEFAULT NULL,
  `RG` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Telefone` varchar(15) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Email` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fk_Setor_IdSetor` int NOT NULL,
  PRIMARY KEY (`Matricula`),
  UNIQUE KEY `CPF` (`CPF`),
  KEY `fk_Setor_IdSetor` (`fk_Setor_IdSetor`),
  CONSTRAINT `Funcionarios_ibfk_1` FOREIGN KEY (`fk_Setor_IdSetor`) REFERENCES `Setor` (`IdSetor`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `ItemPedido` (
  `IdItem` int NOT NULL AUTO_INCREMENT,
  `NumeroItem` int NOT NULL,
  `Quantidade` int NOT NULL,
  `PrecoUnitario` decimal(10,2) NOT NULL,
  `ValorTotal` decimal(10,2) NOT NULL,
  `Ajuste` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fk_Produto_Codigo` int NOT NULL,
  `fk_Pedido_NumeroPedido` int NOT NULL,
  `fk_ItemTabelaDePreco_IdItem` int DEFAULT NULL,
  `fk_Bordado_IdBordado` int DEFAULT NULL,
  PRIMARY KEY (`IdItem`),
  UNIQUE KEY `fk_Pedido_NumeroPedido` (`fk_Pedido_NumeroPedido`,`NumeroItem`),
  KEY `fk_Produto_Codigo` (`fk_Produto_Codigo`),
  KEY `fk_ItemTabelaDePreco_IdItem` (`fk_ItemTabelaDePreco_IdItem`),
  KEY `fk_Bordado_IdBordado` (`fk_Bordado_IdBordado`),
  CONSTRAINT `ItemPedido_ibfk_1` FOREIGN KEY (`fk_Produto_Codigo`) REFERENCES `Produto` (`Codigo`) ON DELETE RESTRICT,
  CONSTRAINT `ItemPedido_ibfk_2` FOREIGN KEY (`fk_Pedido_NumeroPedido`) REFERENCES `Pedido` (`NumeroPedido`) ON DELETE CASCADE,
  CONSTRAINT `ItemPedido_ibfk_3` FOREIGN KEY (`fk_ItemTabelaDePreco_IdItem`) REFERENCES `ItemTabelaDePreco` (`IdItem`) ON DELETE SET NULL,
  CONSTRAINT `ItemPedido_ibfk_4` FOREIGN KEY (`fk_Bordado_IdBordado`) REFERENCES `Bordado` (`IdBordado`) ON DELETE SET NULL,
  CONSTRAINT `ItemPedido_chk_1` CHECK ((`Quantidade` > 0)),
  CONSTRAINT `ItemPedido_chk_2` CHECK ((`PrecoUnitario` >= 0))
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `ItemTabelaDePreco` (
  `IdItem` int NOT NULL AUTO_INCREMENT,
  `Preco` decimal(10,2) NOT NULL,
  `fk_Produto_Codigo` int NOT NULL,
  `fk_TabelaDePreco_IdTabela` int NOT NULL,
  PRIMARY KEY (`IdItem`),
  UNIQUE KEY `fk_Produto_Codigo` (`fk_Produto_Codigo`,`fk_TabelaDePreco_IdTabela`),
  KEY `fk_TabelaDePreco_IdTabela` (`fk_TabelaDePreco_IdTabela`),
  CONSTRAINT `ItemTabelaDePreco_ibfk_1` FOREIGN KEY (`fk_Produto_Codigo`) REFERENCES `Produto` (`Codigo`) ON DELETE CASCADE,
  CONSTRAINT `ItemTabelaDePreco_ibfk_2` FOREIGN KEY (`fk_TabelaDePreco_IdTabela`) REFERENCES `TabelaDePreco` (`IdTabela`) ON DELETE CASCADE,
  CONSTRAINT `ItemTabelaDePreco_chk_1` CHECK ((`Preco` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `ItensOrdemServico` (
  `IdItemOS` int NOT NULL AUTO_INCREMENT,
  `NumeroItem` int NOT NULL,
  `Quantidade` int NOT NULL,
  `Ajuste` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fk_ItemPedido_IdItem` int NOT NULL,
  `fk_OrdemDeServico_IdOrdem` int NOT NULL,
  PRIMARY KEY (`IdItemOS`),
  UNIQUE KEY `fk_OrdemDeServico_IdOrdem` (`fk_OrdemDeServico_IdOrdem`,`NumeroItem`),
  KEY `fk_ItemPedido_IdItem` (`fk_ItemPedido_IdItem`),
  CONSTRAINT `ItensOrdemServico_ibfk_1` FOREIGN KEY (`fk_ItemPedido_IdItem`) REFERENCES `ItemPedido` (`IdItem`) ON DELETE CASCADE,
  CONSTRAINT `ItensOrdemServico_ibfk_2` FOREIGN KEY (`fk_OrdemDeServico_IdOrdem`) REFERENCES `OrdemDeServico` (`IdOrdem`) ON DELETE CASCADE,
  CONSTRAINT `ItensOrdemServico_chk_1` CHECK ((`Quantidade` > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `Matriz` (
  `IdMatriz` int NOT NULL AUTO_INCREMENT,
  `Nome` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Pontos` int DEFAULT NULL,
  `Imagem` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Observacao` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Desenvolvedor` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`IdMatriz`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `Municipios` (
  `IdMunicipio` int NOT NULL AUTO_INCREMENT,
  `Nome` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `CodigoIBGE` int DEFAULT NULL,
  `fk_Estado_IdEstado` int NOT NULL,
  PRIMARY KEY (`IdMunicipio`),
  UNIQUE KEY `CodigoIBGE` (`CodigoIBGE`),
  KEY `fk_Estado_IdEstado` (`fk_Estado_IdEstado`),
  CONSTRAINT `Municipios_ibfk_1` FOREIGN KEY (`fk_Estado_IdEstado`) REFERENCES `Estados` (`IdEstado`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `OrdemDeServico` (
  `IdOrdem` int NOT NULL AUTO_INCREMENT,
  `Ajustes` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Observacao` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fk_Pedido_NumeroPedido` int NOT NULL,
  `DataEmissao` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`IdOrdem`),
  UNIQUE KEY `fk_Pedido_NumeroPedido` (`fk_Pedido_NumeroPedido`),
  CONSTRAINT `OrdemDeServico_ibfk_1` FOREIGN KEY (`fk_Pedido_NumeroPedido`) REFERENCES `Pedido` (`NumeroPedido`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `Pagamento` (
  `IdPagamento` int NOT NULL AUTO_INCREMENT,
  `Tipo` enum('Integral','Sinal','Saldo','Mostruário') COLLATE utf8mb4_unicode_ci NOT NULL,
  `Forma` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Valor` decimal(10,2) NOT NULL,
  `DataPagamento` date NOT NULL,
  `Comprovante` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Situacao` enum('Confirmado','Estornado') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Confirmado',
  `MotivoEstorno` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `DataEstorno` datetime DEFAULT NULL,
  `fk_Pedido_NumeroPedido` int NOT NULL,
  PRIMARY KEY (`IdPagamento`),
  KEY `fk_Pedido_NumeroPedido` (`fk_Pedido_NumeroPedido`),
  CONSTRAINT `Pagamento_ibfk_1` FOREIGN KEY (`fk_Pedido_NumeroPedido`) REFERENCES `Pedido` (`NumeroPedido`) ON DELETE CASCADE,
  CONSTRAINT `Pagamento_chk_1` CHECK ((`Valor` > 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `Pedido` (
  `NumeroPedido` int NOT NULL AUTO_INCREMENT,
  `DataPedido` date NOT NULL,
  `DataEntrega` date DEFAULT NULL,
  `ValorTotal` decimal(10,2) NOT NULL DEFAULT '0.00',
  `Status` enum('Aberto','Aprovado','Em producao','Pronto','Enviado','Entregue','Cancelado') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Aberto',
  `PossuiMatriz` tinyint(1) NOT NULL DEFAULT '0',
  `ArquivoNotaFiscal` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Observacao` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Vendedor` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Comissao` decimal(10,2) DEFAULT NULL,
  `Origem` varchar(25) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fk_Funcionarios_Matricula` int DEFAULT NULL,
  `fk_Cliente_IdCliente` int NOT NULL,
  `fk_Enderecos_IdEndereco` int DEFAULT NULL,
  `MotivoCancelamento` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fk_Almoxarifado_IdAlmoxarifado` int DEFAULT NULL,
  `DataValidade` date DEFAULT NULL,
  `NumeroNotaFiscal` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `DataComunicacao` date DEFAULT NULL,
  PRIMARY KEY (`NumeroPedido`),
  KEY `fk_Funcionarios_Matricula` (`fk_Funcionarios_Matricula`),
  KEY `fk_Cliente_IdCliente` (`fk_Cliente_IdCliente`),
  KEY `fk_Enderecos_IdEndereco` (`fk_Enderecos_IdEndereco`),
  KEY `fk_Almoxarifado_IdAlmoxarifado` (`fk_Almoxarifado_IdAlmoxarifado`),
  CONSTRAINT `Pedido_ibfk_1` FOREIGN KEY (`fk_Funcionarios_Matricula`) REFERENCES `Funcionarios` (`Matricula`) ON DELETE SET NULL,
  CONSTRAINT `Pedido_ibfk_2` FOREIGN KEY (`fk_Cliente_IdCliente`) REFERENCES `Clientes` (`IdCliente`) ON DELETE RESTRICT,
  CONSTRAINT `Pedido_ibfk_3` FOREIGN KEY (`fk_Enderecos_IdEndereco`) REFERENCES `Enderecos` (`IdEndereco`) ON DELETE RESTRICT,
  CONSTRAINT `Pedido_ibfk_4` FOREIGN KEY (`fk_Almoxarifado_IdAlmoxarifado`) REFERENCES `Almoxarifado` (`IdAlmoxarifado`) ON DELETE RESTRICT,
  CONSTRAINT `Pedido_chk_1` CHECK (((`DataEntrega` is null) or (`DataEntrega` >= `DataPedido`)))
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `Postagem` (
  `IdPostagem` int NOT NULL AUTO_INCREMENT,
  `CodigoDeRastreio` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `DataPostagem` date DEFAULT NULL,
  `DataRecebimento` date DEFAULT NULL,
  `Status` enum('Aguardando postagem','Postado','Em transito','Entregue','Devolvido') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Aguardando postagem',
  `Frete` decimal(10,2) DEFAULT NULL,
  `fk_Pedido_NumeroPedido` int NOT NULL,
  `Transportadora` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`IdPostagem`),
  UNIQUE KEY `CodigoDeRastreio` (`CodigoDeRastreio`),
  KEY `fk_Pedido_NumeroPedido` (`fk_Pedido_NumeroPedido`),
  CONSTRAINT `Postagem_ibfk_1` FOREIGN KEY (`fk_Pedido_NumeroPedido`) REFERENCES `Pedido` (`NumeroPedido`) ON DELETE CASCADE,
  CONSTRAINT `Postagem_chk_1` CHECK (((`DataRecebimento` is null) or (`DataPostagem` is null) or (`DataRecebimento` >= `DataPostagem`)))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `Produto` (
  `Codigo` int NOT NULL AUTO_INCREMENT,
  `Nome` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Descricao` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Tamanho` varchar(10) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Modelo` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Observacao` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Cor` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Tecido` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fk_TipoDeProduto_IdTipoProduto` int NOT NULL,
  `SKU` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `EstoqueMinimo` int DEFAULT NULL,
  `Localizacao` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Ativo` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`Codigo`),
  UNIQUE KEY `SKU` (`SKU`),
  KEY `fk_TipoDeProduto_IdTipoProduto` (`fk_TipoDeProduto_IdTipoProduto`),
  CONSTRAINT `Produto_ibfk_1` FOREIGN KEY (`fk_TipoDeProduto_IdTipoProduto`) REFERENCES `TipoDeProduto` (`IdTipoProduto`) ON DELETE RESTRICT
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `Setor` (
  `IdSetor` int NOT NULL AUTO_INCREMENT,
  `Nome` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`IdSetor`),
  UNIQUE KEY `Nome` (`Nome`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `TabelaDePreco` (
  `IdTabela` int NOT NULL AUTO_INCREMENT,
  `Nome` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Descricao` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`IdTabela`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `Tarefas` (
  `IdTarefa` int NOT NULL AUTO_INCREMENT,
  `Nome` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Descricao` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `DataHoraInicio` datetime DEFAULT NULL,
  `DataHoraFim` datetime DEFAULT NULL,
  `Observacao` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Status` enum('Pendente','Em andamento','Concluida','Cancelada') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Pendente',
  `Local` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `fk_ItensOrdemServico_IdItemOS` int DEFAULT NULL,
  `fk_Funcionarios_Matricula` int DEFAULT NULL,
  `fk_Agenda_IdAgenda` int DEFAULT NULL,
  `Tipo` enum('Bordado','Costura') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Bordado',
  `Unidade` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `Maquina` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `TempoEstimado` int DEFAULT NULL,
  PRIMARY KEY (`IdTarefa`),
  KEY `fk_ItensOrdemServico_IdItemOS` (`fk_ItensOrdemServico_IdItemOS`),
  KEY `fk_Funcionarios_Matricula` (`fk_Funcionarios_Matricula`),
  KEY `fk_Agenda_IdAgenda` (`fk_Agenda_IdAgenda`),
  CONSTRAINT `Tarefas_ibfk_1` FOREIGN KEY (`fk_ItensOrdemServico_IdItemOS`) REFERENCES `ItensOrdemServico` (`IdItemOS`) ON DELETE CASCADE,
  CONSTRAINT `Tarefas_ibfk_2` FOREIGN KEY (`fk_Funcionarios_Matricula`) REFERENCES `Funcionarios` (`Matricula`) ON DELETE SET NULL,
  CONSTRAINT `Tarefas_ibfk_3` FOREIGN KEY (`fk_Agenda_IdAgenda`) REFERENCES `Agenda` (`IdAgenda`) ON DELETE SET NULL,
  CONSTRAINT `Tarefas_chk_1` CHECK (((`DataHoraFim` is null) or (`DataHoraInicio` is null) or (`DataHoraFim` >= `DataHoraInicio`)))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `TelefonesCliente` (
  `IdTelefone` int NOT NULL AUTO_INCREMENT,
  `Tipo` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Celular',
  `Numero` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `fk_Clientes_IdCliente` int NOT NULL,
  PRIMARY KEY (`IdTelefone`),
  KEY `fk_Clientes_IdCliente` (`fk_Clientes_IdCliente`),
  CONSTRAINT `TelefonesCliente_ibfk_1` FOREIGN KEY (`fk_Clientes_IdCliente`) REFERENCES `Clientes` (`IdCliente`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `TipoDeProduto` (
  `IdTipoProduto` int NOT NULL AUTO_INCREMENT,
  `Nome` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  PRIMARY KEY (`IdTipoProduto`),
  UNIQUE KEY `Nome` (`Nome`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `Usuarios` (
  `IdUsuario` int NOT NULL AUTO_INCREMENT,
  `Login` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Senha` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `Admin` tinyint(1) NOT NULL DEFAULT '0',
  `fk_Funcionarios_Matricula` int NOT NULL,
  PRIMARY KEY (`IdUsuario`),
  UNIQUE KEY `Login` (`Login`),
  UNIQUE KEY `fk_Funcionarios_Matricula` (`fk_Funcionarios_Matricula`),
  CONSTRAINT `Usuarios_ibfk_1` FOREIGN KEY (`fk_Funcionarios_Matricula`) REFERENCES `Funcionarios` (`Matricula`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

