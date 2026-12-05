# Servidor

Node + Express + MySQL. Para rodar:

1. rode `ModeloFisico.sql` e depois `banco/alteracoes-produtos-pedidos.sql` no MySQL
2. copie `.env.example` para `.env` e coloque a senha do seu MySQL
3. `npm install` e depois `npm run dev`
4. no front, troque `USAR_DADOS_DE_EXEMPLO` para `false` em `cliente/src/servicos/api.js`

A lista de rotas que o front-end
espera está em `cliente/src/servicos/api.js`, e o formato de cada resposta está
nos arquivos de `cliente/src/dados/`.

Rotas que o front-end já chama:

| Método | Rota | Devolve |
|---|---|---|
| GET | `/painel` | indicadores, pedidos em atenção e tarefas do dia |
| GET | `/pedidos` | lista de pedidos |
| GET | `/pedidos/:id` | um pedido com itens e pagamentos |
| POST | `/pedidos` | grava um pedido |
| GET | `/clientes` | lista de clientes |
| GET | `/clientes/:id/pedidos` | histórico do cliente |
| POST | `/clientes` | grava um cliente |
| GET | `/estoque` | saldo por produto e almoxarifado |
| GET | `/producao?dia=AAAA-MM-DD` | máquinas e tarefas do dia |
| GET | `/matrizes` | matrizes de bordado |
| GET | `/funcionarios` | lista de funcionários |
| POST | `/funcionarios` | grava um funcionário |
| POST | `/entrar` | autentica e devolve o usuário |
| GET | `/produtos` | catálogo de produtos (pronta) |
| GET | `/produtos/:codigo` | um produto (pronta) |
| POST | `/produtos` | cadastra produto (pronta) |
| PUT | `/produtos/:codigo` | edita produto (pronta) |
| PATCH | `/produtos/:codigo/situacao` | inativa ou reativa (pronta) |
| DELETE | `/produtos/:codigo` | remove produto (pronta) |
| POST | `/pedidos/:id/itens` | adiciona item com personalização (pronta) |
| POST | `/pedidos/:id/cancelar` | cancela com motivo (pronta) |

As rotas marcadas como "pronta" já existem em `src/rotas/`. As outras ainda
precisam ser feitas por quem cuida de cada tela.

O DDL do banco está em `docs/modelo-fisico-jalecos.sql`.

## O que as telas de Produtos e as janelas do Pedido esperam das outras partes

- A janela "Adicionar item" usa `GET /matrizes` para a lista de matrizes. Cada
  matriz precisa vir com pelo menos `id` e `nome` (igual a `cliente/src/dados/matrizes.js`).
- As duas janelas abrem dentro da tela de Pedido, que carrega com `GET /pedidos/:id`.
- Para as peças voltarem ao estoque no cancelamento, o pedido precisa ter o
  almoxarifado preenchido (`Pedido.fk_Almoxarifado_IdAlmoxarifado`) quando for fechado.
