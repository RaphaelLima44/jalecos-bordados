import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from 'react';

import { useAviso } from './context/AvisoContext.jsx';
import { api } from '../servicos/api.js';

const Ctx = createContext(null);

export function MatrizesProvider({ children }) {
  const { notificar } = useAviso();

  const [matrizes, setMatrizes] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const atualizarLista = useCallback(async () => {
    setCarregando(true);
    setErro('');

    try {
      const lista = await api.listarMatrizes();
      setMatrizes(lista);
      return lista;
    } catch (problema) {
      setErro(problema.message);
      throw problema;
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    atualizarLista().catch(() => {});
  }, [atualizarLista]);

  const adicionarMatriz = async (dados, versao) => {
    const resultado = await api.criarMatriz(dados, versao);
    await atualizarLista();
    return resultado;
  };

  const atualizarMatriz = async (id, dados) => {
    await api.atualizarMatriz(id, dados);
    await atualizarLista();
  };

  const adicionarVersao = async (id, dados) => {
    const resultado = await api.adicionarVersao(id, dados);
    await atualizarLista();
    return resultado;
  };

  const tornarVigente = async (id, versaoId) => {
    await api.alterarSituacaoVersao(id, versaoId, 'vigente');
    await atualizarLista();
  };

  const arquivarVersao = async (id, versaoId) => {
    await api.alterarSituacaoVersao(id, versaoId, 'arquivada');
    await atualizarLista();
  };

 const baixar = async (matriz, versao) => {
  if (!versao?.id) {
    notificar('Esta matriz ainda não possui um arquivo cadastrado.', 'erro');
    return;
  }

  try {
    await api.baixarVersao(
      matriz.id,
      versao.id,
      versao.arquivoNome
    );

    notificar(`Arquivo "${versao.arquivoNome}" baixado.`);
  } catch (problema) {
    notificar(problema.message, 'erro');
  }
};

  return (
    <Ctx.Provider
      value={{
        matrizes,
        carregando,
        erro,
        atualizarLista,
        adicionarMatriz,
        atualizarMatriz,
        adicionarVersao,
        tornarVigente,
        arquivarVersao,
        baixar,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}

export const useMatrizes = () => {
  const contexto = useContext(Ctx);

  if (!contexto) {
    throw new Error(
      'useMatrizes precisa ser usado dentro de MatrizesProvider.'
    );
  }

  return contexto;
};
