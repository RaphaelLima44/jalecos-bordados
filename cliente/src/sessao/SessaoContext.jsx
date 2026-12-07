// Quem está logado, para o sistema inteiro.
//
//   const { usuario, carregando, recarregar, sair } = useSessao();
//
// Pergunta ao servidor (api.eu, GET /entrar/eu) UMA vez, quando o sistema
// abre, e guarda a resposta. Antes, cada tela montava o próprio menu e o menu
// perguntava de novo a cada troca de tela.
//
// A fonte da verdade continua sendo o cookie httpOnly do servidor: aqui não
// se guarda token nenhum, nem em localStorage. Se o servidor responder 401 em
// qualquer chamada (sessão vencida, pessoa inativada), o api.js avisa este
// provider, que esquece o usuário; o ExigirLogin então leva para /entrar.
import { createContext, useCallback, useContext, useEffect, useState } from 'react';

import { api, quandoASessaoCair } from '../servicos/api.js';

const Contexto = createContext(null);

export function SessaoProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [carregando, setCarregando] = useState(true);
  // Falha que não é 401 (servidor fora do ar, por exemplo). Não é "ninguém
  // logado": mandar para o login esconderia o problema de verdade.
  const [erro, setErro] = useState('');

  /** Pergunta de novo quem está logado. 401 = ninguém, não é erro. */
  const recarregar = useCallback(async () => {
    try {
      const quem = await api.eu();
      setUsuario(quem);
      setErro('');
      return quem;
    } catch (falha) {
      setUsuario(null);
      if (falha.status !== 401) setErro(falha.message);
      return null;
    }
  }, []);

  useEffect(() => {
    let ativo = true;
    recarregar().finally(() => {
      if (ativo) setCarregando(false);
    });
    return () => {
      ativo = false;
    };
  }, [recarregar]);

  // 401 em qualquer rota (menos as de /entrar): a sessão acabou.
  useEffect(() => quandoASessaoCair(() => setUsuario(null)), []);

  /** Encerra a sessão no servidor. O usuário é esquecido mesmo se falhar. */
  const sair = useCallback(async () => {
    try {
      await api.sair();
    } finally {
      setUsuario(null);
    }
  }, []);

  return (
    <Contexto.Provider value={{ usuario, carregando, erro, recarregar, sair }}>
      {children}
    </Contexto.Provider>
  );
}

export function useSessao() {
  const contexto = useContext(Contexto);
  if (!contexto) throw new Error('useSessao precisa estar dentro de SessaoProvider (ver main.jsx).');
  return contexto;
}
