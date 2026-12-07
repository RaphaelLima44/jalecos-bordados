// Seção "Entrega" do pedido fechado: andamento, aviso ao cliente,
// nota fiscal e expedição (RF-48, RF-49, RF-55, RF-56).
import { useState } from 'react';

import Campo from './Campo.jsx';
import Aviso from './Aviso.jsx';
import { api } from '../servicos/api.js';
import { dataCurta } from '../servicos/datas.js';

// Próximo passo de cada situação (o fechamento e a produção têm botão próprio)
const PROXIMO = {
  'Em producao': { situacao: 'Pronto', rotulo: 'Marcar como pronto', ajuda: 'Use quando as peças voltarem da costura e forem conferidas na loja.' },
  Pronto: { situacao: 'Entregue', rotulo: 'Marcar como entregue', ajuda: 'Se for pelo correio, registre a postagem abaixo e marque como enviado.' },
  Enviado: { situacao: 'Entregue', rotulo: 'Marcar como entregue', ajuda: 'Quando o cliente receber.' },
};

export default function SecaoEntrega({ pedido, aoAtualizar }) {
  const [notaFiscal, setNotaFiscal] = useState(pedido.numeroNotaFiscal ?? '');
  const [postagem, setPostagem] = useState({
    transportadora: pedido.postagem?.transportadora ?? '',
    codigoRastreio: pedido.postagem?.codigoRastreio ?? '',
    frete: pedido.postagem?.frete ?? '',
    dataPostagem: pedido.postagem?.dataPostagem ?? '',
  });
  const [erro, setErro] = useState('');
  const [salvo, setSalvo] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function executar(acao, mensagem) {
    setErro('');
    setSalvo('');
    setEnviando(true);
    try {
      aoAtualizar(await acao());
      setSalvo(mensagem);
    } catch (problema) {
      setErro(problema.message);
    } finally {
      setEnviando(false);
    }
  }

  const proximo = PROXIMO[pedido.status];
  const prontoSemAviso = ['Pronto', 'Enviado'].includes(pedido.status) && !pedido.comunicado;

  return (
    <section className="cartao cartao--preenchido">
      <h2 className="cartao__titulo">5. Entrega</h2>

      {prontoSemAviso && (
        <div style={{ marginBottom: '18px' }}>
          <Aviso
            tom="destaque"
            icone="alerta"
            acao={
              <button
                type="button"
                className="botao botao--pequeno"
                disabled={enviando}
                onClick={() => executar(() => api.registrarComunicacao(pedido.id), 'Aviso ao cliente registrado.')}
              >
                Já avisei o cliente
              </button>
            }
          >
            <strong>O pedido está pronto e o cliente ainda não foi avisado.</strong> Avise por telefone ou
            WhatsApp ({pedido.contato ?? 'sem telefone'}) e registre aqui.
          </Aviso>
        </div>
      )}
      {pedido.comunicado && (
        <p className="texto-apoio" style={{ marginBottom: '18px' }}>
          Cliente avisado em {dataCurta(pedido.dataComunicacao)}.
        </p>
      )}

      {proximo && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', alignItems: 'center', marginBottom: '22px' }}>
          <button
            type="button"
            className="botao botao--contorno"
            disabled={enviando}
            onClick={() => executar(() => api.mudarSituacaoPedido(pedido.id, proximo.situacao), 'Situação atualizada.')}
          >
            {proximo.rotulo}
          </button>
          <span className="texto-apoio">{proximo.ajuda}</span>
        </div>
      )}

      <div className="campos" style={{ alignItems: 'flex-end' }}>
        <Campo id="nf" rotulo="Número da nota fiscal">
          <input id="nf" className="entrada" type="text" maxLength="50"
            value={notaFiscal} onChange={(e) => setNotaFiscal(e.target.value)} />
        </Campo>
        <button
          type="button"
          className="botao"
          disabled={enviando || !notaFiscal.trim()}
          onClick={() => executar(() => api.registrarNotaFiscal(pedido.id, notaFiscal.trim()), 'Nota fiscal salva.')}
        >
          Salvar nota fiscal
        </button>
      </div>

      <h3 style={{ margin: '24px 0 12px' }}>Envio pelo correio ou transportadora</h3>
      <div className="campos" style={{ alignItems: 'flex-end' }}>
        <Campo id="transp" rotulo="Transportadora">
          <input id="transp" className="entrada" type="text" maxLength="50" placeholder="Ex.: Correios"
            value={postagem.transportadora} onChange={(e) => setPostagem({ ...postagem, transportadora: e.target.value })} />
        </Campo>
        <Campo id="rastreio" rotulo="Código de rastreio">
          <input id="rastreio" className="entrada" type="text" maxLength="50"
            value={postagem.codigoRastreio} onChange={(e) => setPostagem({ ...postagem, codigoRastreio: e.target.value })} />
        </Campo>
        <Campo id="frete" rotulo="Frete (R$)" largura="estreito">
          <input id="frete" className="entrada" type="number" min="0" step="0.01"
            value={postagem.frete} onChange={(e) => setPostagem({ ...postagem, frete: e.target.value })} />
        </Campo>
        <Campo id="data-post" rotulo="Data da postagem">
          <input id="data-post" className="entrada" type="date"
            value={postagem.dataPostagem} onChange={(e) => setPostagem({ ...postagem, dataPostagem: e.target.value })} />
        </Campo>
        <button
          type="button"
          className="botao"
          disabled={enviando || !postagem.transportadora.trim()}
          onClick={() =>
            executar(async () => {
              const atualizado = await api.registrarPostagem(pedido.id, {
                ...postagem,
                frete: postagem.frete === '' ? null : Number(postagem.frete),
                dataPostagem: postagem.dataPostagem || null,
              });
              // Postado e ainda marcado como Pronto → passa para Enviado
              if (postagem.dataPostagem && atualizado.status === 'Pronto') {
                return api.mudarSituacaoPedido(pedido.id, 'Enviado');
              }
              return atualizado;
            }, 'Envio salvo.')
          }
        >
          Salvar envio
        </button>
      </div>

      {erro && <p className="entrar__erro" style={{ marginTop: '14px' }}>{erro}</p>}
      {salvo && <p className="texto-apoio" role="status" style={{ marginTop: '14px' }}>{salvo}</p>}
    </section>
  );
}
