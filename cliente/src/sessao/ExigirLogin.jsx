// Guarda de rota: só deixa a tela abrir para quem está logado.
//
//   <Route element={<ExigirLogin />}> ...rotas internas... </Route>
//   <Route element={<ExigirLogin somenteProprietaria />}> ... </Route>
//
// Isto é conforto, não segurança: quem protege os dados é o servidor
// (servidor/src/middlewares/acesso.js). O guarda só evita abrir uma tela
// que vai receber 401 ou 403 e ficar vazia, com erro.
import { Navigate, Outlet, useLocation } from 'react-router-dom';

import { useSessao } from './SessaoContext.jsx';

export default function ExigirLogin({ somenteProprietaria = false, children }) {
  const { usuario, carregando, erro } = useSessao();
  const local = useLocation();

  // Ainda não sabemos quem é: não decide nada. Redirecionar agora faria a
  // tela de login piscar antes de a resposta do servidor chegar.
  if (carregando) return null;

  if (erro && !usuario) {
    return (
      <p role="alert" style={{ padding: 24 }}>
        Não consegui falar com o servidor. Confira a conexão e recarregue a página.
      </p>
    );
  }

  // "de" guarda para onde a pessoa ia: depois de entrar, ela volta para lá.
  if (!usuario) return <Navigate to="/entrar" replace state={{ de: local }} />;

  if (somenteProprietaria && !usuario.admin) return <Navigate to="/" replace />;

  return children ?? <Outlet />;
}
