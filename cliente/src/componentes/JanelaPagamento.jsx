// Pop-up "Lançar pagamento" (RF-42).
import { useState } from 'react';

import Janela from './Janela.jsx';
import Campo from './Campo.jsx';
import { api } from '../servicos/api.js';
import { dinheiro } from '../servicos/formato.js';
import { hojeIso } from '../servicos/datas.js';

const TIPOS = ['Integral', 'Sinal', 'Saldo', 'Mostruário'];
const FORMAS = ['Pix', 'Dinheiro', 'Cartão de crédito', 'Cartão de débito', 'Boleto', 'Transferência'];

export default function JanelaPagamento({ pedido, aoFechar, aoSalvar }) {
  const falta = Math.max(Math.round((pedido.valor - pedido.totalPago) * 100) / 100, 0);

  const [tipo, setTipo] = useState(pedido.totalPago > 0 ? 'Saldo' : 'Sinal');
  const [forma, setForma] = useState(FORMAS[0]);
  const [valor, setValor] = useState(pedido.totalPago > 0 ? falta : Math.round(pedido.valor * 50) / 100);
  const [data, setData] = useState(hojeIso());
  const [comprovante, setComprovante] = useState('');

  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function salvar(evento) {
    evento.preventDefault();
    setErro('');
    if (!(Number(valor) > 0)) return setErro('O valor precisa ser maior que zero.');

    setEnviando(true);
    try {
      aoSalvar(await api.lancarPagamento(pedido.id, {
        tipo, forma, valor: Number(valor), data, comprovante: comprovante.trim() || null,
      }));
    } catch (problema) {
      setErro(problema.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Janela titulo="Lançar pagamento" aoFechar={aoFechar}>
      <form onSubmit={salvar} style={{ display: 'contents' }}>
        <p className="texto-apoio">
          Total do pedido: <strong>{dinheiro(pedido.valor)}</strong> · Já pago:{' '}
          <strong>{dinheiro(pedido.totalPago)}</strong> · Falta: <strong>{dinheiro(falta)}</strong>
        </p>

        <div className="campos">
          <Campo id="pag-tipo" rotulo="Tipo" obrigatorio>
            <select id="pag-tipo" className="selecao" value={tipo} onChange={(e) => setTipo(e.target.value)}>
              {TIPOS.map((t) => <option key={t}>{t}</option>)}
            </select>
          </Campo>
          <Campo id="pag-forma" rotulo="Forma" obrigatorio>
            <select id="pag-forma" className="selecao" value={forma} onChange={(e) => setForma(e.target.value)}>
              {FORMAS.map((f) => <option key={f}>{f}</option>)}
            </select>
          </Campo>
        </div>

        <div className="campos">
          <Campo id="pag-valor" rotulo="Valor (R$)" obrigatorio>
            <input
              id="pag-valor"
              className="entrada"
              type="number"
              min="0.01"
              step="0.01"
              value={valor}
              onChange={(e) => setValor(e.target.value)}
            />
          </Campo>
          <Campo id="pag-data" rotulo="Data" obrigatorio>
            <input id="pag-data" className="entrada" type="date" value={data} onChange={(e) => setData(e.target.value)} />
          </Campo>
        </div>

        <div className="campos">
          <Campo id="pag-comprovante" rotulo="Comprovante" largura="largo" ajuda="Número da transação, do recibo ou uma observação.">
            <input
              id="pag-comprovante"
              className="entrada"
              type="text"
              maxLength="255"
              value={comprovante}
              onChange={(e) => setComprovante(e.target.value)}
            />
          </Campo>
        </div>

        {erro && <p className="entrar__erro">{erro}</p>}

        <div className="acoes acoes--separadas" style={{ padding: 0, border: 0 }}>
          <button type="button" className="botao botao--grande" onClick={aoFechar}>Voltar</button>
          <button type="submit" className="botao botao--primario botao--grande" disabled={enviando}>
            {enviando ? 'Salvando...' : 'Confirmar pagamento'}
          </button>
        </div>
      </form>
    </Janela>
  );
}
