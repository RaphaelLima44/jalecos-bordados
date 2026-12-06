/* ============================================================
   Alterações de PEDIDOS e ORDEM DE SERVIÇO
   ------------------------------------------------------------
   Rode DEPOIS de schema.sql e de alteracoes-produtos-pedidos.sql.
   Roda uma vez só (ALTER TABLE não pode ser repetido).
   ============================================================ */
USE jalecosbordado;
SET NAMES utf8mb4;

/* ---------- Pedido ----------
   Status ganha 'Aprovado': o pedido fechado, com estoque reservado,
   esperando pagamento para ir à produção (RF-15, RF-43).          */
ALTER TABLE Pedido
    MODIFY Status ENUM('Aberto', 'Aprovado', 'Em producao', 'Pronto', 'Enviado', 'Entregue', 'Cancelado')
        NOT NULL DEFAULT 'Aberto',
    ADD DataValidade DATE,                 -- até quando vale o pedido em aberto (RF-40)
    ADD NumeroNotaFiscal VARCHAR(50),      -- RF-48
    ADD DataComunicacao DATE;              -- quando o cliente foi avisado que está pronto (RF-56)

/* ---------- Pagamentos do pedido (RF-42, RF-43, RF-44) ---------- */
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

/* ---------- Expedição (RF-49) ---------- */
ALTER TABLE Postagem
    ADD Transportadora VARCHAR(50);

/* ---------- Estoque: quantidade reservada (RF-12, RF-15) ----------
   Saldo     = o que está livre para vender
   Reservado = peças de pedidos fechados que ainda não saíram
   Fechar o pedido tira do Saldo e põe no Reservado.               */
ALTER TABLE Estoque
    ADD Reservado INT NOT NULL DEFAULT 0;

/* ---------- Ordem de serviço e tarefas (RF-27, RF-28) ---------- */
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
