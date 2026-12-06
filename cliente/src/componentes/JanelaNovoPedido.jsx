// Pop-up "Novo pedido" (RF-34, RF-35, RF-40).
// O pedido nasce EM ABERTO, sem itens: os itens entram depois, na tela do
// pedido, pela janela "Adicionar item".
import { useState } from 'react';

import Janela from './Janela.jsx';
import Campo from './Campo.jsx';
import BuscaCliente from './BuscaCliente.jsx';
import { api } from '../servicos/api.js';
import { hojeIso } from '../servicos/datas.js';

export default function JanelaNovoPedido({ aoFechar, aoCriar }) {
  const [cliente, setCliente] = useState(null);
  const [origem, setOrigem] = useState('Loja');
  const [dataEntrega, setDataEntrega] = useState('');
  const [validade, setValidade] = useState('');
  const [observacao, setObservacao] = useState('');

  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function criar(evento) {
    evento.preventDefault();
    setErro('');

    if (!cliente) return setErro('Escolha o cliente.');

    setEnviando(true);
    try {
      const pedido = await api.criarPedido({
        clienteId: cliente.id,
        origem,
        dataEntrega: dataEntrega || null,
        validade: validade || null,
        observacao: observacao.trim() || null,
      });
      aoCriar(pedido);
    } catch (problema) {
      setErro(problema.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Janela titulo="Novo pedido" aoFechar={aoFechar}>
      <form onSubmit={criar} style={{ display: 'contents' }}>
        <p className="texto-apoio">
          O pedido começa <strong>em aberto</strong>: vale como orçamento, dá para mudar à vontade
          e nenhuma peça fica reservada. Os itens você coloca na próxima tela.
        </p>

        <BuscaCliente escolhido={cliente} aoEscolher={setCliente} id="novo-cliente" />

        <div className="campos">
          <Campo id="novo-origem" rotulo="Origem do pedido" obrigatorio>
            <select
              id="novo-origem"
              className="selecao"
              value={origem}
              onChange={(evento) => setOrigem(evento.target.value)}
            >
              <option>Loja</option>
              <option>Site</option>
              <option>WhatsApp</option>
            </select>
          </Campo>

          <Campo id="novo-entrega" rotulo="Data de entrega" ajuda="Pode deixar em branco e combinar depois.">
            <input
              id="novo-entrega"
              className="entrada"
              type="date"
              min={hojeIso()}
              value={dataEntrega}
              onChange={(evento) => setDataEntrega(evento.target.value)}
            />
          </Campo>

          <Campo id="novo-validade" rotulo="Válido até" ajuda="Passada a data sem confirmar, vira Expirado.">
            <input
              id="novo-validade"
              className="entrada"
              type="date"
              min={hojeIso()}
              value={validade}
              onChange={(evento) => setValidade(evento.target.value)}
            />
          </Campo>
        </div>

        <div className="campos">
          <Campo id="novo-obs" rotulo="Observação" largura="largo">
            <textarea
              id="novo-obs"
              className="area-texto"
              rows="3"
              maxLength="500"
              value={observacao}
              onChange={(evento) => setObservacao(evento.target.value)}
            />
          </Campo>
        </div>

        {erro && <p className="entrar__erro">{erro}</p>}

        <div className="acoes acoes--separadas" style={{ padding: 0, border: 0 }}>
          <button type="button" className="botao botao--grande" onClick={aoFechar}>
            Voltar
          </button>
          <button type="submit" className="botao botao--primario botao--grande" disabled={enviando}>
            {enviando ? 'Criando...' : 'Criar pedido e adicionar itens'}
          </button>
        </div>
      </form>
    </Janela>
  );
}
