// Pop-up "Estornar pagamento" (RF-44, RF-45): motivo obrigatório e confirmação.
import { useState } from 'react';

import Janela from './Janela.jsx';
import Campo from './Campo.jsx';
import Aviso from './Aviso.jsx';
import { api } from '../servicos/api.js';
import { dinheiro } from '../servicos/formato.js';
import { dataCurta } from '../servicos/datas.js';

export default function JanelaEstornarPagamento({ pedido, pagamento, aoFechar, aoEstornar }) {
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  const ultimoConfirmado =
    pedido.pagamentos.filter((p) => p.situacao === 'Confirmado').length === 1;

  async function confirmar(evento) {
    evento.preventDefault();
    if (!motivo.trim()) return setErro('Escreva o motivo do estorno.');

    setEnviando(true);
    try {
      aoEstornar(await api.estornarPagamento(pedido.id, pagamento.id, motivo.trim()));
    } catch (problema) {
      setErro(problema.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Janela titulo="Estornar pagamento" aoFechar={aoFechar}>
      <form onSubmit={confirmar} style={{ display: 'contents' }}>
        <p className="texto-apoio">
          {pagamento.tipo} de <strong>{dinheiro(pagamento.valor)}</strong> em {pagamento.forma},{' '}
          pago em {dataCurta(pagamento.data)}.
        </p>

        {ultimoConfirmado && pedido.status === 'Aprovado' && (
          <Aviso tom="atencao" icone="alerta">
            <strong>Este é o único pagamento confirmado.</strong> Ao estornar, o pedido volta para{' '}
            <strong>em aberto</strong> e as peças reservadas voltam para o estoque.
          </Aviso>
        )}

        <div className="campos">
          <Campo id="motivo-estorno" rotulo="Motivo do estorno" obrigatorio ajuda="Exemplo: cartão recusado.">
            <textarea
              id="motivo-estorno"
              className="area-texto"
              rows="3"
              maxLength="255"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
            />
          </Campo>
        </div>

        {erro && <p className="entrar__erro">{erro}</p>}

        <div className="acoes acoes--separadas" style={{ padding: 0, border: 0 }}>
          <button type="button" className="botao botao--grande" onClick={aoFechar}>Voltar sem estornar</button>
          <button type="submit" className="botao botao--perigo botao--grande" disabled={enviando}>
            {enviando ? 'Estornando...' : 'Confirmar estorno'}
          </button>
        </div>
      </form>
    </Janela>
  );
}
