// Seção "Ordem de serviço" dentro da tela do pedido (RF-27, RF-28, RF-29).
//
// DECISÃO: a OS fica DENTRO do pedido, e não numa tela separada. Pelo processo
// (TO-BE), quem emite a OS é o atendente durante o pedido; assim ele não
// precisa procurar o pedido em outro lugar. As tarefas criadas aqui são as
// que a tela de Produção mostra para quem borda e para quem costura.
import { useState, useEffect } from 'react';

import Etiqueta, { classeDaLinha } from './Etiqueta.jsx';
import Icone from './Icone.jsx';
import JanelaGerarOrdemServico from './JanelaGerarOrdemServico.jsx';
import JanelaTarefa from './JanelaTarefa.jsx';
import { api } from '../servicos/api.js';
import { duracao } from '../servicos/formato.js';
import { dataCurta } from '../servicos/datas.js';

const PODE_TER_OS = ['Aprovado', 'Em producao', 'Pronto'];
const STATUS_TAREFA = { Concluida: 'Concluída', 'Em andamento': 'Em execução' };

export default function SecaoOrdemServico({ pedido, aoMudar }) {
  const [ordem, setOrdem] = useState(undefined); // undefined = carregando; null = não tem
  const [janela, setJanela] = useState('');
  const [erro, setErro] = useState('');

  useEffect(() => {
    api
      .buscarOrdemServico(pedido.id)
      .then(setOrdem)
      .catch((problema) => setErro(problema.message));
  }, [pedido.id]);

  async function removerTarefa(tarefa) {
    setErro('');
    try {
      setOrdem(await api.excluirTarefa(pedido.id, tarefa.id));
    } catch (problema) {
      setErro(problema.message);
    }
  }

  const podeMexer = PODE_TER_OS.includes(pedido.status);
  const tempoTotal = ordem?.tarefas.reduce((soma, t) => soma + (t.tempoEstimado ?? 0), 0) ?? 0;

  return (
    <section className="cartao area-impressao">
      <div className="cartao__cabecalho">
        <h2>4. Ordem de serviço</h2>
        {ordem && (
          <div className="nao-imprimir" style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
            <button type="button" className="botao" onClick={() => window.print()}>
              Imprimir
            </button>
            {podeMexer && (
              <button type="button" className="botao botao--contorno" onClick={() => setJanela('tarefa')}>
                <Icone nome="mais" tamanho={20} espessura={2.5} />
                Nova tarefa
              </button>
            )}
          </div>
        )}
      </div>

      <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
        {erro && <p className="entrar__erro">{erro}</p>}
        {ordem === undefined && !erro && <p className="texto-suave">Carregando a ordem de serviço...</p>}

        {ordem === null && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', alignItems: 'center', justifyContent: 'space-between' }}>
            <p className="texto-apoio" style={{ flex: '1 1 320px' }}>
              {pedido.precisaOrdemServico
                ? 'Este pedido tem bordado ou ajuste. Gere a ordem de serviço para dividir o trabalho entre bordado e costura. Sem ela, o pedido não vai para a produção.'
                : 'Este pedido não tem bordado. Se alguma peça precisar de ajuste de costura, gere a ordem de serviço e descreva o ajuste.'}
            </p>
            {podeMexer && (
              <button type="button" className="botao botao--primario" onClick={() => setJanela('gerar')}>
                Gerar ordem de serviço
              </button>
            )}
          </div>
        )}

        {ordem && (
          <>
            {/* Cabeçalho que só aparece no papel */}
            <div className="so-impressao">
              <h2>Ordem de serviço nº {ordem.id} · Pedido {pedido.numero}</h2>
              <p>Cliente: {pedido.cliente} · Entrega: {dataCurta(pedido.entrega)}</p>
            </div>

            <dl className="resumo">
              <div><dt>Número da OS</dt><dd>{ordem.id}</dd></div>
              <div><dt>Emitida em</dt><dd>{dataCurta(ordem.dataEmissao)} {ordem.dataEmissao.slice(11)}</dd></div>
              <div><dt>Entrega do pedido</dt><dd>{dataCurta(pedido.entrega)}</dd></div>
              <div><dt>Tempo estimado</dt><dd>{tempoTotal ? duracao(tempoTotal) : '—'}</dd></div>
            </dl>
            {ordem.observacao && <p className="texto-apoio">Observação: {ordem.observacao}</p>}

            <h3>Peças</h3>
            <div className="rolagem">
              <table className="tabela" style={{ minWidth: '640px' }}>
                <thead>
                  <tr>
                    <th scope="col">Peça</th>
                    <th scope="col">Bordado</th>
                    <th scope="col">Ajuste</th>
                  </tr>
                </thead>
                <tbody>
                  {ordem.itens.map((item) => (
                    <tr key={item.id}>
                      <td className="destaque">{item.quantidade} × {item.produto}</td>
                      <td>
                        <span>{item.bordado}</span>
                        <span className="lista__detalhe">{item.detalheBordado}</span>
                      </td>
                      <td>{item.ajuste || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <h3>Tarefas</h3>
            {ordem.tarefas.length === 0 ? (
              <p className="texto-suave">
                Nenhuma tarefa ainda. Use <strong>Nova tarefa</strong> para dizer quem borda e quem costura cada peça.
              </p>
            ) : (
              <div className="rolagem">
                <table className="tabela" style={{ minWidth: '820px' }}>
                  <thead>
                    <tr>
                      <th scope="col">Tarefa</th>
                      <th scope="col">Responsável</th>
                      <th scope="col">Onde</th>
                      <th scope="col" className="alinhar-direita">Tempo</th>
                      <th scope="col">Situação</th>
                      <th scope="col" className="alinhar-direita nao-imprimir">Ação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ordem.tarefas.map((tarefa) => (
                      // 'Pendente' é o estado comum da tarefa (igual à tela de Produção): não pinta.
                      <tr key={tarefa.id} className={classeDaLinha(STATUS_TAREFA[tarefa.status] ?? tarefa.status, { normal: ['Pendente'] })}>
                        <td className="destaque">{tarefa.nome}</td>
                        <td>{tarefa.responsavel ?? '—'}</td>
                        <td>
                          {tarefa.unidade ?? '—'}
                          {tarefa.maquina && <span className="lista__detalhe">{tarefa.maquina}</span>}
                        </td>
                        <td className="alinhar-direita numero">
                          {tarefa.tempoEstimado ? duracao(tarefa.tempoEstimado) : '—'}
                        </td>
                        <td><Etiqueta texto={STATUS_TAREFA[tarefa.status] ?? tarefa.status} /></td>
                        <td className="alinhar-direita nao-imprimir">
                          {tarefa.status === 'Pendente' && podeMexer && (
                            <button
                              type="button"
                              className="botao botao--icone"
                              aria-label={`Remover tarefa ${tarefa.nome}`}
                              onClick={() => removerTarefa(tarefa)}
                            >
                              <Icone nome="lixeira" tamanho={20} />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>

      {janela === 'gerar' && (
        <JanelaGerarOrdemServico
          pedido={pedido}
          aoFechar={() => setJanela('')}
          aoGerar={(nova) => {
            setOrdem(nova);
            setJanela('');
            aoMudar();
          }}
        />
      )}
      {janela === 'tarefa' && (
        <JanelaTarefa
          pedido={pedido}
          ordem={ordem}
          aoFechar={() => setJanela('')}
          aoSalvar={(atualizada) => {
            setOrdem(atualizada);
            setJanela('');
          }}
        />
      )}
    </section>
  );
}
