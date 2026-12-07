/* =============================================================================
   MIGRAÇÃO 002: o banco aceita o que as telas mandam, e a tabela de sessão
   =============================================================================

   Rode DEPOIS da 001. O que este script faz:
     Bloco 1  Unidade.Tipo passa a aceitar 'Site' (a tela de filiais manda).
     Bloco 2  Almoxarifado ganha Tipo: 'Próprio', 'Externo' ou 'De filial'.
              A coluna Proprio CONTINUA: o código de estoque lê ela. As duas
              convivem e quem grava (a API da proprietária) grava as duas.
     Bloco 3  TabelaDePreco.Situacao troca 'Encerrada' por 'Inativa' (a tela
              manda 'Inativa'), em três passos para não perder dado.
     Bloco 4  Tabela Sessao do login (RF-01, RF-70, RF-71).
     Fim      Relatório.

   Mesmas regras da 001: só ALTER e CREATE TABLE IF NOT EXISTS, cada mudança
   conferida no information_schema antes, pode rodar várias vezes, nenhuma
   credencial aqui dentro. Snapshot antes de rodar na AWS e como voltar: está
   no cabeçalho da 001 e vale igual aqui (troque 001 por 002 no nome).

   Por que estas mudanças existem: com valor fora do ENUM, o MySQL recusa a
   gravação (sql_mode estrito) ou grava '' em silêncio (não estrito). Nos
   dois casos a tela quebra.
   ============================================================================= */

SET NAMES utf8mb4;

-- Sem schema selecionado, para aqui com "No database selected".
SELECT COUNT(*) AS conferencia_do_schema FROM Unidade WHERE 1 = 0;


/* =============================================================================
   BLOCO 1: UNIDADE DO TIPO 'Site'
   Acrescentar um valor no FIM do ENUM não mexe nas linhas que já existem
   (cada valor antigo continua na mesma posição). Por isso é um passo só.
   ============================================================================= */

SET @sql = IF(
    (SELECT COUNT(*) FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Unidade'
       AND COLUMN_NAME = 'Tipo' AND COLUMN_TYPE LIKE '%''Site''%') = 0,
    'ALTER TABLE Unidade MODIFY Tipo ENUM(''Loja'', ''Fábrica'', ''Site'') NOT NULL',
    'DO 0');
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;


/* =============================================================================
   BLOCO 2: TIPO DO ALMOXARIFADO (RF-11)
     Próprio    espaço da própria unidade
     Externo    espaço de terceiros (alugado, costureira parceira...)
     De filial  guardado dentro de outra unidade da empresa
   Proprio (booleano) fica, e vale: Proprio = TRUE para 'Próprio' e
   'De filial' (o estoque é da empresa), FALSE para 'Externo'.
   ============================================================================= */

SET @sql = IF(
    (SELECT COUNT(*) FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Almoxarifado'
       AND COLUMN_NAME = 'Tipo') = 0,
    'ALTER TABLE Almoxarifado ADD COLUMN Tipo ENUM(''Próprio'', ''Externo'', ''De filial'') NULL',
    'DO 0');
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;

-- Preenchimento: o booleano diz Próprio ou Externo com certeza. "De filial"
-- não dá para deduzir (no booleano ele é TRUE, igual ao Próprio); quem for
-- de filial a proprietária muda pela tela. Só toca em linha ainda NULL.
UPDATE Almoxarifado
SET Tipo = IF(Proprio, 'Próprio', 'Externo')
WHERE Tipo IS NULL;

-- Agora que toda linha tem tipo, a coluna passa a ser obrigatória com
-- padrão 'Próprio' (o mesmo padrão TRUE do Proprio). Assim um INSERT antigo,
-- que só conhece Proprio, continua funcionando.
SET @sql = IF(
    (SELECT COUNT(*) FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Almoxarifado'
       AND COLUMN_NAME = 'Tipo' AND IS_NULLABLE = 'YES') = 1
    AND (SELECT COUNT(*) FROM Almoxarifado WHERE Tipo IS NULL) = 0,
    'ALTER TABLE Almoxarifado MODIFY Tipo ENUM(''Próprio'', ''Externo'', ''De filial'') NOT NULL DEFAULT ''Próprio''',
    'DO 0');
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;


/* =============================================================================
   BLOCO 3: SITUAÇÃO DA TABELA DE PREÇO, 'Encerrada' VIRA 'Inativa'
   Em três passos, de propósito. Trocar o ENUM de uma vez transformaria toda
   linha 'Encerrada' em '' (ou daria erro), porque a palavra velha deixaria
   de existir antes de as linhas serem traduzidas.
   ============================================================================= */

-- Passo 1: o ENUM aceita as duas palavras.
SET @sql = IF(
    (SELECT COUNT(*) FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'TabelaDePreco'
       AND COLUMN_NAME = 'Situacao' AND COLUMN_TYPE LIKE '%''Inativa''%') = 0,
    'ALTER TABLE TabelaDePreco MODIFY Situacao ENUM(''Ativa'', ''Encerrada'', ''Inativa'') NOT NULL DEFAULT ''Ativa''',
    'DO 0');
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;

-- Passo 2: as linhas são traduzidas. (Depois do passo 3, 'Encerrada' não
-- existe mais e esta linha não acha nada: pode rodar de novo sem efeito.)
UPDATE TabelaDePreco SET Situacao = 'Inativa' WHERE Situacao = 'Encerrada';

-- Passo 3: a palavra velha sai, SÓ se nenhuma linha usa mais ela.
SET @sql = IF(
    (SELECT COUNT(*) FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'TabelaDePreco'
       AND COLUMN_NAME = 'Situacao' AND COLUMN_TYPE LIKE '%''Encerrada''%') = 1
    AND (SELECT COUNT(*) FROM TabelaDePreco WHERE Situacao = 'Encerrada') = 0,
    'ALTER TABLE TabelaDePreco MODIFY Situacao ENUM(''Ativa'', ''Inativa'') NOT NULL DEFAULT ''Ativa''',
    'DO 0');
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;


/* =============================================================================
   BLOCO 4: SESSÃO DO LOGIN (RF-01, RF-70, RF-71)
   Sessão em tabela, não JWT: um JWT continua valendo até expirar, então quem
   fosse inativado às 9h trabalharia até o token morrer. Aqui, cada
   requisição confere a sessão junto com Usuarios.Ativo e Funcionarios.Ativo,
   e o acesso cai no clique seguinte.

   TokenHash é o SHA-256 do valor do cookie, nunca o valor em si: quem ler
   esta tabela (um backup vazado, por exemplo) não consegue se passar por
   ninguém.

   A unidade escolhida no login (RF-71) fica AQUI, não no usuário: a mesma
   pessoa pode estar na Loja 02 hoje e na Loja 28 amanhã.
   ============================================================================= */

CREATE TABLE IF NOT EXISTS Sessao (
    IdSessao INT AUTO_INCREMENT PRIMARY KEY,
    TokenHash CHAR(64) NOT NULL UNIQUE,        -- SHA-256 em hexadecimal
    CriadaEm DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ExpiraEm DATETIME NOT NULL,
    fk_Usuarios_IdUsuario INT NOT NULL,
    fk_Unidade_IdUnidade INT NOT NULL,
    INDEX (ExpiraEm),                          -- limpeza das vencidas
    FOREIGN KEY (fk_Usuarios_IdUsuario) REFERENCES Usuarios (IdUsuario)
    ON DELETE CASCADE,
    FOREIGN KEY (fk_Unidade_IdUnidade) REFERENCES Unidade (IdUnidade)
    ON DELETE RESTRICT
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;


/* =============================================================================
   RELATÓRIO
   ============================================================================= */

SELECT 'Almoxarifados por tipo' AS item, CONCAT(Tipo, ': ', COUNT(*)) AS valor
FROM Almoxarifado GROUP BY Tipo
UNION ALL
SELECT 'Tabelas de preço por situação', CONCAT(Situacao, ': ', COUNT(*))
FROM TabelaDePreco GROUP BY Situacao
UNION ALL
SELECT 'Tipos de unidade aceitos', COLUMN_TYPE
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Unidade' AND COLUMN_NAME = 'Tipo'
UNION ALL
SELECT 'Sessões abertas', COUNT(*) FROM Sessao;
