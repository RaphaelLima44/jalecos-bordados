// Pop-up "Gerar ordem de serviço" (RF-27).
// Itens com bordado já vêm marcados. Item sem bordado só entra se tiver ajuste.
import { useState } from 'react';

import Janela from './Janela.jsx';
import Campo from './Campo.jsx';
import { api } from '../servicos/api.js';

export default function JanelaGerarOrdemServico({ pedido, aoFechar, aoGerar }) {
  // Um registro por item: entra na OS? qual ajuste?
  const [escolhas, setEscolhas] = useState(() =>
    pedido.itens.map((item) => ({
      itemPedidoId: item.id,
      marcado: item.bordado !== 'Sem bordado' || Boolean(item.ajuste),
      ajuste: item.ajuste ?? '',
    })),
  );
  const [observacao, setObservacao] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  function alterar(itemPedidoId, campo, valor) {
    setEscolhas(escolhas.map((e) => (e.itemPedidoId === itemPedidoId ? { ...e, [campo]: valor } : e)));
  }

  async function gerar(evento) {
    evento.preventDefault();
    setErro('');

    const itens = escolhas
      .filter((e) => e.marcado)
      .map((e) => ({ itemPedidoId: e.itemPedidoId, ajuste: e.ajuste.trim() }));
    if (itens.length === 0) return setErro('Marque pelo menos um item.');

    const semMotivo = itens.find((e) => {
      const item = pedido.itens.find((i) => i.id === e.itemPedidoId);
      return item.bordado === 'Sem bordado' && !e.ajuste;
    });
    if (semMotivo) return setErro('Item sem bordado só entra na ordem de serviço se você descrever o ajuste.');

    setEnviando(true);
    try {
      aoGerar(await api.gerarOrdemServico(pedido.id, { observacao: observacao.trim() || null, itens }));
    } catch (problema) {
      setErro(problema.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Janela titulo="Gerar ordem de serviço" aoFechar={aoFechar}>
      <form onSubmit={gerar} style={{ display: 'contents' }}>
        <p className="texto-apoio">
          Marque as peças que vão para o <strong>bordado</strong> ou para a <strong>costura</strong>.
          Peça com bordado já vem marcada. Para ajuste (barra, manga, pregar bolso), descreva o que fazer.
        </p>

        <div className="rolagem">
          <table className="tabela" style={{ minWidth: '620px' }}>
            <thead>
              <tr>
                <th scope="col">Entra?</th>
                <th scope="col">Peça</th>
                <th scope="col">Ajuste</th>
              </tr>
            </thead>
            <tbody>
              {pedido.itens.map((item) => {
                const escolha = escolhas.find((e) => e.itemPedidoId === item.id);
                return (
                  <tr key={item.id}>
                    <td>
                      <input
                        type="checkbox"
                        style={{ width: '22px', height: '22px' }}
                        aria-label={`Incluir ${item.produto}`}
                        checked={escolha.marcado}
                        onChange={(e) => alterar(item.id, 'marcado', e.target.checked)}
                      />
                    </td>
                    <td>
                      <span className="destaque">{item.quantidade} × {item.produto}</span>
                      <span className="lista__detalhe">
                        {item.bordado === 'Sem bordado' ? 'Sem bordado' : `${item.bordado}: ${item.detalheBordado}`}
                      </span>
                    </td>
                    <td>
                      <input
                        className="entrada"
                        type="text"
                        maxLength="255"
                        placeholder="Ex.: encurtar manga 2 cm"
                        aria-label={`Ajuste de ${item.produto}`}
                        value={escolha.ajuste}
                        onChange={(e) => alterar(item.id, 'ajuste', e.target.value)}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="campos">
          <Campo id="os-obs" rotulo="Observação para a produção" largura="largo">
            <textarea
              id="os-obs"
              className="area-texto"
              rows="3"
              maxLength="255"
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
            />
          </Campo>
        </div>

        {erro && <p className="entrar__erro">{erro}</p>}

        <div className="acoes acoes--separadas" style={{ padding: 0, border: 0 }}>
          <button type="button" className="botao botao--grande" onClick={aoFechar}>Voltar</button>
          <button type="submit" className="botao botao--primario botao--grande" disabled={enviando}>
            {enviando ? 'Gerando...' : 'Gerar ordem de serviço'}
          </button>
        </div>
      </form>
    </Janela>
  );
}
