import { useState } from 'react';

import Janela from './Janela.jsx';
import Campo from './Campo.jsx';
import Aviso from './Aviso.jsx';
import { api } from '../servicos/api.js';

export default function JanelaCancelarPedido({ pedido, aoFechar, aoCancelar }) {
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function confirmar(evento) {
    evento.preventDefault();

    if (!motivo.trim()) {
      setErro('Escreva o motivo do cancelamento.');
      return;
    }

    setEnviando(true);
    try {
      await api.cancelarPedido(pedido.id, motivo.trim());
      aoCancelar();
    } catch (problema) {
      setErro(problema.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Janela titulo={`Cancelar pedido ${pedido.numero}`} aoFechar={aoFechar}>
      <form onSubmit={confirmar} style={{ display: 'contents' }}>
        <Aviso tom="atencao" icone="alerta">
          <strong>As peças reservadas para este pedido voltam para o estoque.</strong> O pedido
          fica marcado como Cancelado e não dá para desfazer.
        </Aviso>

        <Campo
          id="motivo-cancelamento"
          rotulo="Motivo do cancelamento"
          obrigatorio
          ajuda="Exemplo: cliente desistiu da compra."
        >
          <textarea
            id="motivo-cancelamento"
            className="area-texto"
            rows="4"
            maxLength="500"
            value={motivo}
            onChange={(evento) => setMotivo(evento.target.value)}
          />
        </Campo>

        {erro && <p className="entrar__erro">{erro}</p>}

        <div className="acoes acoes--separadas" style={{ padding: 0, border: 0 }}>
          <button type="button" className="botao botao--grande" onClick={aoFechar}>
            Voltar sem cancelar
          </button>
          <button type="submit" className="botao botao--perigo botao--grande" disabled={enviando}>
            {enviando ? 'Cancelando...' : 'Confirmar cancelamento'}
          </button>
        </div>
      </form>
    </Janela>
  );
}
