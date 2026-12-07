/* =============================================================================
   MIGRAÇÃO 001: unidades, controle de acesso e tabelas de preço
   =============================================================================

   O que este script faz, em ordem:
     Bloco 1  Cria Unidade, insere Loja 02, Loja 28 e Fábrica, e liga
              Almoxarifado, Pedido e Funcionarios a ela.
              (painel da proprietária, RF-11, RF-12, RF-13, RF-69, RF-71)
     Bloco 2  Ativo em Usuarios e Funcionarios, UltimoAcesso em Usuarios, e o
              FK de Usuarios para Funcionarios passa de CASCADE para RESTRICT.
              (RF-70)
     Bloco 3  Tabelas Permissao e ConcessaoPermissao, com as seis permissões
              que as telas já usam. (RF-67)
     Bloco 4  Tabela RegraDesconto e, em ItemPedido, a regra aplicada e o
              valor do desconto. (tabelas de preço da proprietária)
     Bloco 5  Tipo, vigência e situação em TabelaDePreco.
     Bloco 6  Usuário restrito do banco para a API. COMENTADO: não executa.
     Fim      Um relatório com o que ficou sem preencher.

   ----------------------------------------------------------------------------
   REGRAS QUE ESTE SCRIPT SEGUE (outras quatro pessoas usam este banco)
   ----------------------------------------------------------------------------
   - Só ALTER TABLE e CREATE TABLE IF NOT EXISTS. Nenhum DROP de tabela ou de
     coluna. O único DROP é o da chave estrangeira de Usuarios, no bloco 2,
     que é recriada logo em seguida com a regra nova.
   - Pode rodar duas vezes (ou mais) sem erro e sem duplicar nada. O MySQL não
     tem "ADD COLUMN IF NOT EXISTS", então cada mudança consulta o
     information_schema antes e monta o comando só se ainda faltar (o padrão
     SET @sql / PREPARE / EXECUTE que se repete abaixo). Quando a mudança já
     existe, o comando vira "DO 0", que não faz nada.
   - Coluna nova em tabela que já tem linhas nasce NULL ou com DEFAULT, e as
     linhas antigas são preenchidas depois, SÓ com o que dá para deduzir.
   - Colunas seguem o schema.sql (fk_Tabela_Coluna). As chaves estrangeiras
     que este script ACRESCENTA a tabelas existentes têm nome explícito no
     formato Tabela_ibfk_Descricao (ex.: Pedido_ibfk_Unidade). Sem nome, o
     MySQL gera Tabela_ibfk_N e, dependendo de maiúsculas e minúsculas no
     servidor, pode gerar um N que já existe ("Duplicate foreign key
     constraint name"), o que aconteceu no teste. Os nomes já existentes não
     foram tocados.
   - Não há senha, endereço de servidor nem usuário real neste arquivo.

   Requisito: MySQL 8.0.16 ou mais novo (os CHECK só valem a partir dele; o
   schema atual já depende disso).

   ----------------------------------------------------------------------------
   ANTES DE RODAR NA AWS: TIRE UM SNAPSHOT DO RDS
   ----------------------------------------------------------------------------
   No MySQL, comando de estrutura (ALTER, CREATE) confirma sozinho: não dá para
   envolver o script numa transação e desfazer com ROLLBACK. A volta segura é
   o snapshot.

   1. Combine com o grupo um horário em que ninguém esteja gravando no banco.
      Voltar um snapshot DESCARTA tudo o que foi gravado depois dele.

   2. Tire o snapshot (troque o que está entre < >):

        Pelo console: RDS > Bancos de dados > <sua instância> >
                      Ações > Tirar snapshot. Nome sugerido:
                      jalecos-antes-migracao-001-AAAAMMDD

        Pela AWS CLI:
          aws rds create-db-snapshot \
            --db-instance-identifier <nome-da-instancia> \
            --db-snapshot-identifier jalecos-antes-migracao-001-AAAAMMDD
          aws rds wait db-snapshot-available \
            --db-snapshot-identifier jalecos-antes-migracao-001-AAAAMMDD

      Só siga quando o snapshot estiver "Disponível".

   3. Rode este arquivo com uma conta que possa alterar estrutura (CREATE,
      ALTER, REFERENCES, INDEX). O usuário restrito do bloco 6 NÃO pode.

        mysql --host=<endereco-do-rds> --user=<usuario> -p \
              --default-character-set=utf8mb4 jalecosbordados \
              < 001-unidades-acesso-precos.sql

      No Workbench: abra o arquivo, dê dois cliques no schema jalecosbordados
      para deixá-lo em negrito (selecionado) e execute o arquivo inteiro.

   ----------------------------------------------------------------------------
   SE DER ERRADO
   ----------------------------------------------------------------------------
   a) Parou no meio com erro: corrija a causa e rode o arquivo de novo. O que
      já foi feito é pulado.
   b) Precisa voltar ao estado de antes: restaure o snapshot. A restauração
      cria uma instância NOVA (com outro endereço); a antiga continua de pé.

        Console: RDS > Snapshots > jalecos-antes-migracao-001-AAAAMMDD >
                 Ações > Restaurar snapshot.
        CLI:
          aws rds restore-db-instance-from-db-snapshot \
            --db-instance-identifier <nome-da-instancia>-restaurada \
            --db-snapshot-identifier jalecos-antes-migracao-001-AAAAMMDD

      Depois aponte o DB_HOST de cada pessoa para o endereço novo (ou renomeie
      as instâncias no console) e apague a instância antiga quando todos
      tiverem trocado, para não pagar duas.

   Enquanto ninguém usa as colunas novas, o código atual continua funcionando
   com o banco migrado: tudo aqui é acréscimo. A única mudança de
   comportamento é o bloco 2: apagar um funcionário que tem usuário passa a
   dar erro em vez de apagar o usuário junto. Isso é de propósito (RF-70).
   ============================================================================= */

SET NAMES utf8mb4;

-- Sem schema selecionado, DATABASE() é NULL e todas as consultas abaixo ao
-- information_schema dão em nada. Esta linha falha logo com "No database
-- selected" e evita rodar no lugar errado.
SELECT COUNT(*) AS conferencia_do_schema FROM Pedido WHERE 1 = 0;


/* =============================================================================
   BLOCO 1: UNIDADE
   Painel da proprietária ("faturamento por unidade, mês a mês"),
   RF-11 (unidades e almoxarifados), RF-12 e RF-13 (saldo por almoxarifado e
   visão consolidada), RF-69 (filtrar funcionário por unidade),
   RF-71 (unidade escolhida ao entrar no sistema).
   ============================================================================= */

-- Endereço no mesmo formato de Enderecos (que não serve aqui porque exige um
-- cliente). Tudo opcional: o endereço real das unidades não está em nenhum
-- arquivo do projeto e a proprietária preenche pela tela.
-- O COLLATE é o mesmo das tabelas que já existem no RDS (ver
-- jalecosbordado_exportado.sql). Sem ele, comparar Unidade.Nome com
-- Almoxarifado.Nome pode dar "Illegal mix of collations".
CREATE TABLE IF NOT EXISTS Unidade (
    IdUnidade INT AUTO_INCREMENT PRIMARY KEY,
    Nome VARCHAR(50) NOT NULL UNIQUE,
    Tipo ENUM('Loja', 'Fábrica') NOT NULL,
    Logradouro VARCHAR(100),
    Numero VARCHAR(10),
    Complemento VARCHAR(50),
    Bairro VARCHAR(50),
    CEP CHAR(8),                          -- somente dígitos
    Telefone VARCHAR(15),
    Ativa BOOLEAN NOT NULL DEFAULT TRUE,  -- unidade fechada fica inativa, nunca é apagada
    fk_Municipios_IdMunicipio INT,
    FOREIGN KEY (fk_Municipios_IdMunicipio) REFERENCES Municipios (IdMunicipio)
    ON DELETE RESTRICT
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- As três unidades. Só insere a que ainda não existe (pelo nome).
INSERT INTO Unidade (Nome, Tipo)
SELECT novas.Nome, novas.Tipo
FROM (
    SELECT 'Loja 02' AS Nome, 'Loja' AS Tipo
    UNION ALL SELECT 'Loja 28', 'Loja'
    UNION ALL SELECT 'Fábrica', 'Fábrica'
) AS novas
WHERE NOT EXISTS (
    SELECT 1 FROM Unidade u
    WHERE u.Nome = novas.Nome COLLATE utf8mb4_unicode_ci
);

-- 1.1 Almoxarifado -> Unidade ------------------------------------------------
SET @sql = IF(
    (SELECT COUNT(*) FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Almoxarifado'
       AND COLUMN_NAME = 'fk_Unidade_IdUnidade') = 0,
    'ALTER TABLE Almoxarifado ADD COLUMN fk_Unidade_IdUnidade INT NULL',
    'DO 0');
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;

SET @sql = IF(
    (SELECT COUNT(*) FROM information_schema.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Almoxarifado'
       AND COLUMN_NAME = 'fk_Unidade_IdUnidade'
       AND REFERENCED_TABLE_NAME IS NOT NULL) = 0,
    'ALTER TABLE Almoxarifado ADD CONSTRAINT Almoxarifado_ibfk_Unidade
         FOREIGN KEY (fk_Unidade_IdUnidade)
         REFERENCES Unidade (IdUnidade) ON DELETE RESTRICT',
    'DO 0');
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;

-- Preenchimento: o almoxarifado que tem EXATAMENTE o nome de uma unidade é o
-- estoque dela ("Loja 02" é da Loja 02). A comparação ignora maiúsculas e
-- acentos ("Fabrica" casa com "Fábrica"). Os outros (por exemplo
-- "Costureira parceira", que é de terceiros) ficam NULL: não dá para saber
-- a qual unidade respondem. Só toca em linha que ainda está NULL.
UPDATE Almoxarifado a
JOIN Unidade u
  ON u.Nome COLLATE utf8mb4_unicode_ci = TRIM(a.Nome) COLLATE utf8mb4_unicode_ci
SET a.fk_Unidade_IdUnidade = u.IdUnidade
WHERE a.fk_Unidade_IdUnidade IS NULL;

-- 1.2 Pedido -> Unidade ------------------------------------------------------
SET @sql = IF(
    (SELECT COUNT(*) FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Pedido'
       AND COLUMN_NAME = 'fk_Unidade_IdUnidade') = 0,
    'ALTER TABLE Pedido ADD COLUMN fk_Unidade_IdUnidade INT NULL',
    'DO 0');
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;

SET @sql = IF(
    (SELECT COUNT(*) FROM information_schema.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Pedido'
       AND COLUMN_NAME = 'fk_Unidade_IdUnidade'
       AND REFERENCED_TABLE_NAME IS NOT NULL) = 0,
    'ALTER TABLE Pedido ADD CONSTRAINT Pedido_ibfk_Unidade
         FOREIGN KEY (fk_Unidade_IdUnidade)
         REFERENCES Unidade (IdUnidade) ON DELETE RESTRICT',
    'DO 0');
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;

-- Preenchimento: NENHUM, de propósito. Nenhum dado do pedido diz em qual
-- unidade ele foi vendido: o vendedor não tem unidade e "Origem" é o canal
-- (Loja, WhatsApp, Site), não a loja.
--
-- Existe um caminho parcial, pelo almoxarifado do pedido, mas ele diz de onde
-- SAI o estoque, não quem vendeu. Ele também não é confiável: a coluna só é
-- preenchida quando o pedido é fechado e o PagamentoRepository a apaga
-- (volta para NULL) quando o pagamento é estornado. Se o grupo decidir que
-- "unidade do pedido = unidade do almoxarifado de onde saiu" é aceitável
-- para o histórico, o comando é este (está comentado: decisão do grupo):
--
--   UPDATE Pedido p
--   JOIN Almoxarifado a ON a.IdAlmoxarifado = p.fk_Almoxarifado_IdAlmoxarifado
--   SET p.fk_Unidade_IdUnidade = a.fk_Unidade_IdUnidade
--   WHERE p.fk_Unidade_IdUnidade IS NULL
--     AND a.fk_Unidade_IdUnidade IS NOT NULL;
--
-- Pedido novo: o backend grava a unidade de quem está vendendo (RF-71).

-- 1.3 Funcionarios -> Unidade ------------------------------------------------
SET @sql = IF(
    (SELECT COUNT(*) FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Funcionarios'
       AND COLUMN_NAME = 'fk_Unidade_IdUnidade') = 0,
    'ALTER TABLE Funcionarios ADD COLUMN fk_Unidade_IdUnidade INT NULL',
    'DO 0');
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;

SET @sql = IF(
    (SELECT COUNT(*) FROM information_schema.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Funcionarios'
       AND COLUMN_NAME = 'fk_Unidade_IdUnidade'
       AND REFERENCED_TABLE_NAME IS NOT NULL) = 0,
    'ALTER TABLE Funcionarios ADD CONSTRAINT Funcionarios_ibfk_Unidade
         FOREIGN KEY (fk_Unidade_IdUnidade)
         REFERENCES Unidade (IdUnidade) ON DELETE RESTRICT',
    'DO 0');
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;

-- Preenchimento: NENHUM. Não há dado de lotação no banco. Tarefas.Unidade é
-- texto livre por tarefa e a mesma pessoa aparece em unidades diferentes,
-- então não serve. A unidade de cada um é cadastrada pela tela (RF-69).


/* =============================================================================
   BLOCO 2: ATIVO, ÚLTIMO ACESSO E O FK DE USUARIOS (RF-70)
   Inativar um funcionário tira o acesso e preserva o histórico de vendas e
   de tarefas. Ninguém é apagado: por isso o FK vira RESTRICT.
   ============================================================================= */

-- Todo mundo que já existe continua ativo (DEFAULT TRUE preenche as linhas
-- antigas): hoje não existe registro de quem saiu.
SET @sql = IF(
    (SELECT COUNT(*) FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Funcionarios'
       AND COLUMN_NAME = 'Ativo') = 0,
    'ALTER TABLE Funcionarios ADD COLUMN Ativo BOOLEAN NOT NULL DEFAULT TRUE',
    'DO 0');
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;

SET @sql = IF(
    (SELECT COUNT(*) FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Usuarios'
       AND COLUMN_NAME = 'Ativo') = 0,
    'ALTER TABLE Usuarios ADD COLUMN Ativo BOOLEAN NOT NULL DEFAULT TRUE',
    'DO 0');
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;

-- Estava no modelo original e sumiu. Fica NULL até a pessoa entrar de novo:
-- o último acesso de antes não foi registrado em lugar nenhum.
SET @sql = IF(
    (SELECT COUNT(*) FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Usuarios'
       AND COLUMN_NAME = 'UltimoAcesso') = 0,
    'ALTER TABLE Usuarios ADD COLUMN UltimoAcesso DATETIME NULL',
    'DO 0');
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;

-- FK Usuarios -> Funcionarios: de ON DELETE CASCADE para RESTRICT.
-- O FK não tem nome no schema.sql (o MySQL chama de Usuarios_ibfk_N), e o
-- número pode ser outro no RDS. Por isso o nome é buscado, não escrito.
-- O MySQL não troca a regra de um FK no lugar: é preciso apagar e criar de
-- novo, em dois comandos. Se o script parar entre os dois, rodar de novo
-- cria o que falta.
SET @fk_cascade = (
    SELECT k.CONSTRAINT_NAME
    FROM information_schema.KEY_COLUMN_USAGE k
    JOIN information_schema.REFERENTIAL_CONSTRAINTS r
      ON r.CONSTRAINT_SCHEMA = k.CONSTRAINT_SCHEMA
     AND r.CONSTRAINT_NAME = k.CONSTRAINT_NAME
    WHERE k.TABLE_SCHEMA = DATABASE() AND k.TABLE_NAME = 'Usuarios'
      AND k.COLUMN_NAME = 'fk_Funcionarios_Matricula'
      AND k.REFERENCED_TABLE_NAME = 'Funcionarios'
      AND r.DELETE_RULE = 'CASCADE'
    LIMIT 1);
SET @sql = IF(@fk_cascade IS NULL, 'DO 0',
              CONCAT('ALTER TABLE Usuarios DROP FOREIGN KEY `', @fk_cascade, '`'));
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;

SET @sql = IF(
    (SELECT COUNT(*) FROM information_schema.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Usuarios'
       AND COLUMN_NAME = 'fk_Funcionarios_Matricula'
       AND REFERENCED_TABLE_NAME IS NOT NULL) = 0,
    'ALTER TABLE Usuarios ADD CONSTRAINT Usuarios_ibfk_Funcionarios
         FOREIGN KEY (fk_Funcionarios_Matricula)
         REFERENCES Funcionarios (Matricula) ON DELETE RESTRICT',
    'DO 0');
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;

-- Usuarios.Senha NÃO foi renomeada aqui. Ver o resumo da migração: o nome
-- certo seria SenhaHash, e a troca é barata agora (nenhum código JS usa a
-- coluna ainda), mas quebra os dois arquivos de dados de exemplo.


/* =============================================================================
   BLOCO 3: PERMISSÕES CONCEDIDAS UMA A UMA (RF-67)
   Usuarios.Admin continua existindo, com um significado novo: é a
   proprietária (super admin e admin são o mesmo nível) e só ela tem.
   Todo o resto do acesso vem de ConcessaoPermissao.
   ============================================================================= */

-- Chave é o identificador que o código usa: tem que ser igual a
-- cliente/src/dados/funcionarios.js. Nome e Descricao são o texto da tela.
CREATE TABLE IF NOT EXISTS Permissao (
    IdPermissao INT AUTO_INCREMENT PRIMARY KEY,
    Chave VARCHAR(50) NOT NULL UNIQUE,
    Nome VARCHAR(100) NOT NULL,
    Descricao VARCHAR(255)
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- Uma linha = uma permissão dada a um usuário.
-- Apagar o usuário apaga as concessões dele (elas não são histórico); apagar
-- uma permissão que alguém tem é recusado. Quem concedeu fica registrado; se
-- essa conta sumir, a concessão continua valendo.
CREATE TABLE IF NOT EXISTS ConcessaoPermissao (
    fk_Usuarios_IdUsuario INT NOT NULL,
    fk_Permissao_IdPermissao INT NOT NULL,
    DataConcessao DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fk_Usuarios_IdUsuario_Concedente INT,
    PRIMARY KEY (fk_Usuarios_IdUsuario, fk_Permissao_IdPermissao),
    FOREIGN KEY (fk_Usuarios_IdUsuario) REFERENCES Usuarios (IdUsuario)
    ON DELETE CASCADE,
    FOREIGN KEY (fk_Permissao_IdPermissao) REFERENCES Permissao (IdPermissao)
    ON DELETE RESTRICT,
    FOREIGN KEY (fk_Usuarios_IdUsuario_Concedente) REFERENCES Usuarios (IdUsuario)
    ON DELETE SET NULL
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- As seis permissões que as telas já usam. Só insere a que falta (pela Chave).
INSERT INTO Permissao (Chave, Nome, Descricao)
SELECT novas.Chave, novas.Nome, novas.Descricao
FROM (
    SELECT 'cadastrar_funcionario' AS Chave,
           'Cadastrar e alterar funcionários' AS Nome,
           'Dá acesso à tela de funcionários.' AS Descricao
    UNION ALL SELECT 'tabela_preco',
           'Mexer na tabela de preço',
           'Criar e alterar os preços de atacado e varejo.'
    UNION ALL SELECT 'ajuste_estoque',
           'Fazer ajuste manual de saldo',
           'Corrigir o estoque sem passar por um pedido. Exige justificativa.'
    UNION ALL SELECT 'estornar_pagamento',
           'Estornar pagamento',
           'Devolver as peças ao estoque e reabrir o pedido.'
    UNION ALL SELECT 'cadastrar_produto',
           'Cadastrar produtos e unidades',
           'Criar produtos, tipos de produto, unidades e almoxarifados.'
    UNION ALL SELECT 'relatorios',
           'Ver relatórios e indicadores',
           'Abrir os painéis de venda, produtividade e estoque.'
) AS novas
WHERE NOT EXISTS (
    SELECT 1 FROM Permissao p
    WHERE p.Chave = novas.Chave COLLATE utf8mb4_unicode_ci
);

-- Nenhuma concessão é criada: hoje ninguém tem permissão solta, só o Admin
-- liga e desliga. Quem tinha Admin = TRUE continua com Admin = TRUE; se for
-- mais de uma pessoa, o relatório do fim avisa (o grupo decide quem fica).


/* =============================================================================
   BLOCO 4: REGRAS DE DESCONTO POR QUANTIDADE
   "A partir de N unidades, desconta X por cento OU X reais no total da linha."
   Os campos batem um a um com cliente/src/servicos/regras.js, que é a
   referência da conta (o backend repete a mesma lógica):

       RegraDesconto.QuantidadeMinima  <->  regra.minimo  (inteiro, 1 ou mais)
       RegraDesconto.TipoDesconto      <->  regra.tipo    ('percentual' | 'reais')
       RegraDesconto.Valor             <->  regra.valor   (maior que zero;
                                                           em %, até 100)

   TipoDesconto fica em minúsculas, diferente dos outros ENUM do schema,
   porque é exatamente o texto que regras.js compara. Escrever 'Percentual'
   aqui faria a regra nunca ser aplicada.

   Quando duas regras servem, vale a de MAIOR QuantidadeMinima (regras.js
   faz essa escolha). O UNIQUE abaixo impede duas regras na mesma faixa, que
   é o único caso em que a escolha ficaria indefinida.
   ============================================================================= */

CREATE TABLE IF NOT EXISTS RegraDesconto (
    IdRegra INT AUTO_INCREMENT PRIMARY KEY,
    QuantidadeMinima INT NOT NULL,
    TipoDesconto ENUM('percentual', 'reais') NOT NULL,
    Valor DECIMAL(10,2) NOT NULL,
    fk_TabelaDePreco_IdTabela INT NOT NULL,
    UNIQUE (fk_TabelaDePreco_IdTabela, QuantidadeMinima),
    -- Parece repetir o ENUM, mas não repete: se o sql_mode do servidor não
    -- for estrito, um tipo inválido vira '' em vez de dar erro. Este CHECK
    -- recusa nos dois modos.
    CHECK (TipoDesconto IN ('percentual', 'reais')),
    CHECK (QuantidadeMinima >= 1),
    CHECK (Valor > 0),
    CHECK (TipoDesconto <> 'percentual' OR Valor <= 100),
    FOREIGN KEY (fk_TabelaDePreco_IdTabela) REFERENCES TabelaDePreco (IdTabela)
    ON DELETE CASCADE
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci;

-- ItemPedido: qual regra foi aplicada e quanto ela descontou.
-- O congelamento do preço NÃO muda: PrecoUnitario continua sendo o preço
-- gravado na hora da venda e fk_ItemTabelaDePreco_IdItem continua dizendo
-- de onde ele veio. Do mesmo jeito:
--   ValorDesconto   é o desconto congelado, em reais, da linha inteira
--                   (calcularLinha().desconto). ItemPedido.ValorTotal passa a
--                   ser o total da linha JÁ COM o desconto (calcularLinha().total).
--   fk_RegraDesconto_IdRegra  diz qual regra foi usada. Se a regra for
--                   apagada depois, vira NULL e o ValorDesconto continua lá.
-- Linhas antigas: ValorDesconto = 0 (nenhuma regra existia, então nenhum
-- desconto foi dado) e regra NULL. Os dois estão certos, não são chute.
SET @sql = IF(
    (SELECT COUNT(*) FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'ItemPedido'
       AND COLUMN_NAME = 'ValorDesconto') = 0,
    'ALTER TABLE ItemPedido ADD COLUMN ValorDesconto DECIMAL(10,2) NOT NULL DEFAULT 0',
    'DO 0');
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;

SET @sql = IF(
    (SELECT COUNT(*) FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'ItemPedido'
       AND COLUMN_NAME = 'fk_RegraDesconto_IdRegra') = 0,
    'ALTER TABLE ItemPedido ADD COLUMN fk_RegraDesconto_IdRegra INT NULL',
    'DO 0');
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;

SET @sql = IF(
    (SELECT COUNT(*) FROM information_schema.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'ItemPedido'
       AND COLUMN_NAME = 'fk_RegraDesconto_IdRegra'
       AND REFERENCED_TABLE_NAME IS NOT NULL) = 0,
    'ALTER TABLE ItemPedido ADD CONSTRAINT ItemPedido_ibfk_RegraDesconto
         FOREIGN KEY (fk_RegraDesconto_IdRegra)
         REFERENCES RegraDesconto (IdRegra) ON DELETE SET NULL',
    'DO 0');
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;

-- Regra 2 de regras.js no banco: o desconto nunca é negativo nem passa do
-- valor da linha. Este CHECK tem nome porque precisa ser encontrado para o
-- script saber se já o criou.
SET @sql = IF(
    (SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
     WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'ItemPedido'
       AND CONSTRAINT_NAME = 'ItemPedido_chk_ValorDesconto') = 0,
    'ALTER TABLE ItemPedido ADD CONSTRAINT ItemPedido_chk_ValorDesconto
         CHECK (ValorDesconto >= 0 AND ValorDesconto <= Quantidade * PrecoUnitario)',
    'DO 0');
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;


/* =============================================================================
   BLOCO 5: TIPO, VIGÊNCIA E SITUAÇÃO DA TABELA DE PREÇO
   ============================================================================= */

-- Tipo e InicioVigencia aceitam NULL porque as tabelas antigas não têm como
-- informar isso com certeza (ver o preenchimento abaixo). FimVigencia NULL
-- quer dizer "sem data para acabar".
SET @sql = IF(
    (SELECT COUNT(*) FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'TabelaDePreco'
       AND COLUMN_NAME = 'Tipo') = 0,
    'ALTER TABLE TabelaDePreco ADD COLUMN Tipo ENUM(''Varejo'', ''Atacado'', ''Promocional'') NULL',
    'DO 0');
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;

SET @sql = IF(
    (SELECT COUNT(*) FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'TabelaDePreco'
       AND COLUMN_NAME = 'InicioVigencia') = 0,
    'ALTER TABLE TabelaDePreco ADD COLUMN InicioVigencia DATE NULL',
    'DO 0');
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;

SET @sql = IF(
    (SELECT COUNT(*) FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'TabelaDePreco'
       AND COLUMN_NAME = 'FimVigencia') = 0,
    'ALTER TABLE TabelaDePreco ADD COLUMN FimVigencia DATE NULL',
    'DO 0');
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;

-- Situação: as tabelas que já existem estão em uso (os pedidos apontam para
-- elas), então nascem 'Ativa' pelo DEFAULT.
SET @sql = IF(
    (SELECT COUNT(*) FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'TabelaDePreco'
       AND COLUMN_NAME = 'Situacao') = 0,
    'ALTER TABLE TabelaDePreco ADD COLUMN Situacao ENUM(''Ativa'', ''Encerrada'') NOT NULL DEFAULT ''Ativa''',
    'DO 0');
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;

SET @sql = IF(
    (SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
     WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'TabelaDePreco'
       AND CONSTRAINT_NAME = 'TabelaDePreco_chk_Vigencia') = 0,
    'ALTER TABLE TabelaDePreco ADD CONSTRAINT TabelaDePreco_chk_Vigencia
         CHECK (FimVigencia IS NULL OR InicioVigencia IS NULL OR FimVigencia >= InicioVigencia)',
    'DO 0');
PREPARE passo FROM @sql; EXECUTE passo; DEALLOCATE PREPARE passo;

-- Preenchimento do Tipo: só quando o próprio nome da tabela diz qual é
-- ("Varejo", "Atacado 2026", "Promoção de inverno"). Se o nome bate com mais
-- de um tipo, ou com nenhum ("Clínicas parceiras"), fica NULL para a
-- proprietária escolher pela tela.
UPDATE TabelaDePreco
SET Tipo = CASE
    WHEN Nome LIKE '%varejo%' AND Nome NOT LIKE '%atacado%' AND Nome NOT LIKE '%promo%' THEN 'Varejo'
    WHEN Nome LIKE '%atacado%' AND Nome NOT LIKE '%varejo%' AND Nome NOT LIKE '%promo%' THEN 'Atacado'
    WHEN Nome LIKE '%promo%' AND Nome NOT LIKE '%varejo%' AND Nome NOT LIKE '%atacado%' THEN 'Promocional'
END
WHERE Tipo IS NULL;

-- Vigência das tabelas antigas: NÃO é preenchida. O banco não guarda quando
-- cada tabela começou a valer, e a data do primeiro pedido que a usou só diz
-- que ela já valia ali, não desde quando. NULL em InicioVigencia quer dizer
-- "tabela anterior à migração, início não registrado".


/* =============================================================================
   BLOCO 6: USUÁRIO RESTRITO DO BANCO PARA A API. COMENTADO: NÃO EXECUTA.
   Hoje a API conecta com a conta mestre do RDS, que pode tudo na instância
   inteira. Esta conta só lê e grava linhas no schema jalecosbordados: não
   cria nem altera tabela, não enxerga outros schemas e não cria usuários.
   Rode na rotação de senha, logado com a conta mestre, depois de trocar o
   marcador pela senha nova (gerada na hora, guardada só no .env.local de
   cada um e, se usarem, no Secrets Manager). Depois troque DB_USER e
   DB_PASSWORD e, quando tudo funcionar, troque também a senha da conta mestre.

   '%' aceita conexão de qualquer endereço. Se a API rodar numa máquina ou
   rede fixa, troque pelo endereço dela (por exemplo '10.0.%').
   Migrações como esta continuam sendo rodadas com a conta mestre.
   ============================================================================= */

-- CREATE USER IF NOT EXISTS 'api_jalecos'@'%'
--     IDENTIFIED BY '<<TROQUE_PELA_SENHA_NOVA>>'
--     REQUIRE SSL;
-- GRANT SELECT, INSERT, UPDATE, DELETE ON `jalecosbordados`.* TO 'api_jalecos'@'%';
-- SHOW GRANTS FOR 'api_jalecos'@'%';


/* =============================================================================
   RELATÓRIO: o que ficou sem preencher (para conferir depois de rodar)
   ============================================================================= */

SELECT 'Unidades cadastradas' AS item, COUNT(*) AS quantidade FROM Unidade
UNION ALL
SELECT 'Almoxarifados SEM unidade', COUNT(*) FROM Almoxarifado WHERE fk_Unidade_IdUnidade IS NULL
UNION ALL
SELECT 'Pedidos SEM unidade', COUNT(*) FROM Pedido WHERE fk_Unidade_IdUnidade IS NULL
UNION ALL
SELECT '  dos quais têm almoxarifado com unidade (caminho opcional do bloco 1.2)', COUNT(*)
FROM Pedido p JOIN Almoxarifado a ON a.IdAlmoxarifado = p.fk_Almoxarifado_IdAlmoxarifado
WHERE p.fk_Unidade_IdUnidade IS NULL AND a.fk_Unidade_IdUnidade IS NOT NULL
UNION ALL
SELECT 'Funcionarios SEM unidade', COUNT(*) FROM Funcionarios WHERE fk_Unidade_IdUnidade IS NULL
UNION ALL
SELECT 'Usuarios com Admin = TRUE (o certo agora é 1)', COUNT(*) FROM Usuarios WHERE Admin = TRUE
UNION ALL
SELECT 'Tabelas de preço SEM tipo', COUNT(*) FROM TabelaDePreco WHERE Tipo IS NULL
UNION ALL
SELECT 'Tabelas de preço SEM início de vigência', COUNT(*) FROM TabelaDePreco WHERE InicioVigencia IS NULL
UNION ALL
SELECT 'Permissões cadastradas (o certo é 6)', COUNT(*) FROM Permissao;

-- Almoxarifados que ficaram sem unidade, pelo nome, para a proprietária ligar.
SELECT IdAlmoxarifado, Nome, Descricao, Proprio
FROM Almoxarifado
WHERE fk_Unidade_IdUnidade IS NULL;
