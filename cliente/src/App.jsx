// Mapa de rotas do sistema: qual endereço abre qual tela.
//
// COMO ADICIONAR UMA TELA NOVA (leia antes de mexer aqui):
//   1. crie o arquivo em src/paginas/MinhaTela.jsx
//   2. importe ele aqui em cima
//   3. acrescente uma linha <Route ... /> na lista abaixo
//   4. se a tela deve aparecer no menu, acrescente também em src/componentes/MenuLateral.jsx
//
// Este arquivo é mexido por todo mundo, então mantenha a lista em ordem
// e evite reorganizar linhas que não são suas: reduz conflito no merge.
import { Routes, Route, Navigate } from 'react-router-dom';

import Entrar from './paginas/Entrar.jsx';
import Painel from './paginas/Painel.jsx';
import Pedidos from './paginas/Pedidos.jsx';
import PedidoNovo from './paginas/PedidoNovo.jsx';
import Estoque from './paginas/Estoque.jsx';
import Producao from './paginas/Producao.jsx';
import MatrizesFeature from './matrizes/MatrizesFeature.jsx';
import Clientes from './paginas/Clientes.jsx';
import ClienteCadastro from './paginas/ClienteCadastro.jsx';
import ClienteEditarCadastro from './paginas/ClienteEditarCadastro.jsx';
import Funcionarios from './paginas/Funcionarios.jsx';
import FuncionarioCadastro from './paginas/FuncionarioCadastro.jsx';
import Produtos from './paginas/Produtos.jsx';
import ProdutoCadastro from './paginas/ProdutoCadastro.jsx';
import SuperAdminVisaoGeral from './paginas/SuperAdminVisaoGeral.jsx';
import SuperAdminPrecos from './paginas/SuperAdminPrecos.jsx';
import SuperAdminFiliais from './paginas/SuperAdminFiliais.jsx';
import ExigirLogin from './sessao/ExigirLogin.jsx';

export default function App() {
  return (
    <Routes>
      {/* Acesso */}
      <Route path="/entrar" element={<Entrar />} />

      {/* Telas internas. Tudo dentro deste ExigirLogin só abre para quem
          entrou. Tela nova entra aqui dentro, antes do </Route> dele. */}
      <Route element={<ExigirLogin />}>
      <Route path="/" element={<Painel />} />
      <Route path="/pedidos" element={<Pedidos />} />
      {/* "Novo pedido" é um pop-up da lista; /pedidos/novo abre a lista já com ele aberto. */}
      <Route path="/pedidos/novo" element={<Pedidos abrirNovo />} />
      <Route path="/pedidos/:id" element={<PedidoNovo />} />
      <Route path="/estoque" element={<Estoque />} />
      <Route path="/producao" element={<Producao />} />
      <Route path="/matrizes/*" element={<MatrizesFeature />} />
      <Route path="/clientes" element={<Clientes />} />
      <Route path="/clientes/novo" element={<ClienteCadastro />} />
      <Route path="/clientes/:id/editar" element={<ClienteEditarCadastro />} />
      <Route path="/funcionarios" element={<Funcionarios />} />
      <Route path="/funcionarios/novo" element={<FuncionarioCadastro />} />
      <Route path="/produtos" element={<Produtos />} />
      <Route path="/produtos/novo" element={<ProdutoCadastro />} />
      <Route path="/produtos/:codigo" element={<ProdutoCadastro />} />

      {/* Área da proprietária: três abas, cada uma na sua rota. */}
      <Route element={<ExigirLogin somenteProprietaria />}>
      <Route path="/super-admin" element={<SuperAdminVisaoGeral />} />
      <Route path="/super-admin/precos" element={<SuperAdminPrecos />} />
      <Route path="/super-admin/filiais" element={<SuperAdminFiliais />} />
      </Route>{/* fim da área da proprietária */}
      </Route>{/* fim das telas internas */}

      {/* Qualquer endereço que não existe cai no painel. */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}