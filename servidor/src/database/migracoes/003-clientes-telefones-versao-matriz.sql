/* =============================================================================
   MIGRAÇÃO 003: o banco passa a ter o que clientes e matrizes já usam
   =============================================================================

   Rode DEPOIS da 002. O que este script faz:
     Bloco 1  Clientes ganha TipoCliente, NomeFantasia, PessoaContato, Ativo
              e Observacoes. O banco da AWS já tem as cinco (ver
              jalecosbordado_exportado.sql); lá este bloco não faz nada.
              Quem usa: servidor/src/routes/clientes.js.
     Bloco 2  Tabela TelefonesCliente (vários telefones por cliente). Também
              já existe na AWS. Quem usa: servidor/src/routes/clientes.js.
     Bloco 3  Tabela MatrizVersao e Bordado.fk_MatrizVersao_IdVersao. NÃO
              existe em banco nenhum até esta migração: o versionamento de
              matriz foi escrito contra uma tabela que ninguém criou.
              Quem usa: servidor/src/controllers/matrizesController.js (é o
              contrato: as colunas abaixo são as que ele grava e lê),
              servidor/src/routes/pedidos.js e
              servidor/src/repositories/PedidoRepository.js.
     Fim      Relatório.

   O catálogo de permissões (Permissao) NÃO está aqui: a 001 já insere as
   seis chaves, e o schema.sql também.

   Mesmas regras da 001: só ALTER e CREATE TABLE IF NOT EXISTS, cada mudança
   conferida no information_schema antes, pode rodar várias vezes, nenhuma
   credencial aqui dentro. Snapshot antes de rodar na AWS e como voltar: está
   no cabeçalho da 001 e vale igual aqui (troque 001 por 003 no nome).

   Requisito: MySQL 8.0.16 ou mais novo (CHECK), como a 001.
   ============================================================================= */

SET NAMES utf8mb4;

-- Sem schema selecionado, para aqui com "No database selected".
SELECT COUNT(*) AS conferencia_do_schema FROM Clientes WHERE 1 = 0;


/* =============================================================================
   BLOCO 1: COLUNAS DE CLIENTES
   Definições copiadas do banco da AWS (jalecosbordado_exportado.sql), na
   mesma ordem, para os dois bancos ficarem iguais coluna por coluna.
   Todas nascem NULL ou com DEFAULT: as linhas que já existem ficam
   'Consumidor final' e ativas, que é o que a tela de clientes assume hoje.
   ============================================================================= */

SET @sql = IF(
    (SELECT COUNT(*) FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Clientes'
       AND COLUMN_NAME = 'TipoCliente') = 0,
    'ALTER TABLE Clientes ADD COLUMN TipoCliente VARCHAR(40) NOT NULL DEFAULT ''Consumidor final'' AFTER Telefone',
    'DO 0');
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;

SET @sql = IF(
    (SELECT COUNT(*) FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Clientes'
       AND COLUMN_NAME = 'NomeFantasia') = 0,
    'ALTER TABLE Clientes ADD COLUMN NomeFantasia VARCHAR(100) DEFAULT NULL AFTER TipoCliente',
    'DO 0');
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;

SET @sql = IF(
    (SELECT COUNT(*) FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Clientes'
       AND COLUMN_NAME = 'PessoaContato') = 0,
    'ALTER TABLE Clientes ADD COLUMN PessoaContato VARCHAR(100) DEFAULT NULL AFTER NomeFantasia',
    'DO 0');
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;

SET @sql = IF(
    (SELECT COUNT(*) FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Clientes'
       AND COLUMN_NAME = 'Ativo') = 0,
    'ALTER TABLE Clientes ADD COLUMN Ativo TINYINT(1) NOT NULL DEFAULT 1 AFTER PessoaContato',
    'DO 0');
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;

SET @sql = IF(
    (SELECT COUNT(*) FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Clientes'
       AND COLUMN_NAME = 'Observacoes') = 0,
    'ALTER TABLE Clientes ADD COLUMN Observacoes VARCHAR(500) DEFAULT NULL AFTER Ativo',
    'DO 0');
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;


/* =============================================================================
   BLOCO 2: TELEFONES DO CLIENTE
   Igual à da AWS. Apagar o cliente apaga os telefones dele.
   Clientes.Telefone CONTINUA: é o telefone principal e outras telas leem.
   ============================================================================= */

CREATE TABLE IF NOT EXISTS TelefonesCliente (
    IdTelefone INT AUTO_INCREMENT PRIMARY KEY,
    Tipo VARCHAR(20) NOT NULL DEFAULT 'Celular',
    Numero VARCHAR(20) NOT NULL,
    fk_Clientes_IdCliente INT NOT NULL,
    FOREIGN KEY (fk_Clientes_IdCliente) REFERENCES Clientes (IdCliente)
    ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;


/* =============================================================================
   BLOCO 3: VERSÕES DA MATRIZ
   Cada arquivo enviado de uma matriz é uma versão numerada (1, 2, 3...).
   Os nomes e valores são exatamente os do matrizesController.js:

     Situacao  'vigente'   a que vai para a máquina; o pedido de logo só
                           aceita esta (routes/pedidos.js)
               'revisao'   enviada e ainda não aprovada
               'arquivada' substituída; fica no histórico
               Em minúsculas, como o código compara. 'Vigente' aqui faria
               nenhum pedido de logo passar.
     Formato   os 8 de FORMATOS no controller e em cliente/src/matrizes/utils.js.
               Formato novo: acrescente no FIM do ENUM, aqui, no schema.sql
               e nos dois FORMATOS.
     Arquivo   o arquivo de bordado em si. LONGBLOB e não MEDIUMBLOB: o
               express.json aceita 25 MB em base64, o que dá arquivo real de
               até uns 18 MB, e MEDIUMBLOB para em 16 MB. As listagens do
               controller não selecionam esta coluna, só o download.

   Os CHECK repetem o ENUM de propósito, pelo mesmo motivo da RegraDesconto
   na 001: com sql_mode não estrito, valor inválido vira '' em vez de erro.

   Apagar a matriz apaga as versões (são parte dela). Hoje não existe rota
   que apague matriz.
   ============================================================================= */

CREATE TABLE IF NOT EXISTS MatrizVersao (
    IdVersao INT AUTO_INCREMENT PRIMARY KEY,
    NumeroVersao INT NOT NULL,
    ArquivoNome VARCHAR(255) NOT NULL,
    Formato ENUM('DST', 'PES', 'EMB', 'JEF', 'EXP', 'VP3', 'HUS', 'XXX') NOT NULL,
    Pontos INT NOT NULL,
    DataEnvio DATE NOT NULL,
    Situacao ENUM('vigente', 'revisao', 'arquivada') NOT NULL DEFAULT 'revisao',
    Observacao VARCHAR(500),
    Arquivo LONGBLOB NOT NULL,
    fk_Matriz_IdMatriz INT NOT NULL,
    -- O controller calcula MAX(NumeroVersao) + 1 com a matriz travada;
    -- isto garante que duas versões nunca recebam o mesmo número.
    UNIQUE (fk_Matriz_IdMatriz, NumeroVersao),
    CHECK (Formato IN ('DST', 'PES', 'EMB', 'JEF', 'EXP', 'VP3', 'HUS', 'XXX')),
    CHECK (Situacao IN ('vigente', 'revisao', 'arquivada')),
    CHECK (NumeroVersao >= 1),
    CHECK (Pontos > 0),
    FOREIGN KEY (fk_Matriz_IdMatriz) REFERENCES Matriz (IdMatriz)
    ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- Matrizes que já existem ficam SEM versão: o arquivo delas não está no
-- banco (Matriz.Imagem é só a prévia). A tela mostra "Sem arquivo
-- cadastrado" e um pedido de logo com essa matriz é recusado até alguém
-- enviar a primeira versão pela tela de versões.

-- Bordado -> versão usada. NULL para bordado de texto e para os bordados
-- antigos (de antes de existir versão). Se a versão sumir, o bordado fica
-- só com a matriz, como já acontece com fk_Matriz_IdMatriz.
SET @sql = IF(
    (SELECT COUNT(*) FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Bordado'
       AND COLUMN_NAME = 'fk_MatrizVersao_IdVersao') = 0,
    'ALTER TABLE Bordado ADD COLUMN fk_MatrizVersao_IdVersao INT NULL',
    'DO 0');
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;

SET @sql = IF(
    (SELECT COUNT(*) FROM information_schema.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Bordado'
       AND COLUMN_NAME = 'fk_MatrizVersao_IdVersao'
       AND REFERENCED_TABLE_NAME IS NOT NULL) = 0,
    'ALTER TABLE Bordado ADD CONSTRAINT Bordado_ibfk_MatrizVersao
         FOREIGN KEY (fk_MatrizVersao_IdVersao)
         REFERENCES MatrizVersao (IdVersao) ON DELETE SET NULL',
    'DO 0');
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;


/* =============================================================================
   RELATÓRIO
   ============================================================================= */

SELECT 'Colunas novas de Clientes presentes (o certo é 5)' AS item, COUNT(*) AS valor
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Clientes'
  AND COLUMN_NAME IN ('TipoCliente', 'NomeFantasia', 'PessoaContato', 'Ativo', 'Observacoes')
UNION ALL
SELECT 'Telefones cadastrados', COUNT(*) FROM TelefonesCliente
UNION ALL
SELECT 'Versões de matriz cadastradas', COUNT(*) FROM MatrizVersao
UNION ALL
SELECT 'Matrizes SEM versão vigente (não servem para pedido de logo)', COUNT(*)
FROM Matriz m
WHERE NOT EXISTS (SELECT 1 FROM MatrizVersao v
                  WHERE v.fk_Matriz_IdMatriz = m.IdMatriz AND v.Situacao = 'vigente');
