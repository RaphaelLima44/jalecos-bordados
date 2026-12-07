// Pedido: abrir, editar e fechar.  Rota: /pedidos/:id
// Requisitos: RF-15 (reserva ao fechar), RF-25, RF-26 (bordado do item),
// RF-27 a RF-29 (ordem de serviço), RF-34 a RF-46 (pedido, itens, validade,
// pagamento, estorno, cancelamento), RF-48, RF-49 (nota e expedição),
// RF-53, RF-54 (disponibilidade), RF-55, RF-56 (aviso ao cliente).
//
// DECISÃO DA REUNIÃO DE 6 DE NOVEMBRO
// ------------------------------------
// O protótipo tinha um seletor "Orçamento / Pedido" no topo. Ele saiu.
// Agora o registro nasce EM ABERTO e é fechado quando o cliente confirma:
//
//   Em aberto  faz o papel do antigo orçamento. Não reserva peça no estoque.
//              Tem data de validade.
//   Fechado    o backend valida e reserva o estoque. Exige pagamento
//              confirmado para entrar na fila de produção (RF-43).
//
// Estornar o único pagamento devolve o pedido para em aberto e solta as peças.
//
// O pedido é criado no pop-up "Novo pedido" da lista; esta tela abre um
// pedido que já existe, pelo número na URL.
import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import Layout from '../componentes/Layout.jsx';
import Campo from '../componentes/Campo.jsx';
import Etiqueta, { classeDaLinha } from '../componentes/Etiqueta.jsx';
import Icone from '../componentes/Icone.jsx';
import Aviso from '../componentes/Aviso.jsx';
import BuscaCliente from '../componentes/BuscaCliente.jsx';
import JanelaPersonalizacao from '../componentes/JanelaPersonalizacao.jsx';
import JanelaCancelarPedido from '../componentes/JanelaCancelarPedido.jsx';
import JanelaFecharPedido from '../componentes/JanelaFecharPedido.jsx';
import JanelaPagamento from '../componentes/JanelaPagamento.jsx';
import JanelaEstornarPagamento from '../componentes/JanelaEstornarPagamento.jsx';
import JanelaAvisoDisponibilidade from '../componentes/JanelaAvisoDisponibilidade.jsx';
import SecaoOrdemServico from '../componentes/SecaoOrdemServico.jsx';
import SecaoEntrega from '../componentes/SecaoEntrega.jsx';
import { api } from '../servicos/api.js';
import { dinheiro } from '../servicos/formato.js';
import { dataCurta, hojeIso } from '../servicos/datas.js';
import '../estilos/pedido.css';

const TOM_EXTRA = { Enviado: 'azul' };

// O formulário do cabeçalho a partir do pedido que veio do servidor
function cabecalhoDo(pedido) {
  return {
    cliente: { id: pedido.clienteId, nome: pedido.cliente, telefone: pedido.contato },
    origem: pedido.origem ?? 'Loja',
    dataEntrega: pedido.entrega ?? '',
    validade: pedido.validade ?? '',
    observacao: pedido.observacao ?? '',
  };
}

export default function PedidoNovo() {
  const { id } = useParams();
  const navegar = useNavigate();

  const [pedido, setPedido] = useState(null);
  const [disponibilidade, setDisponibilidade] = useState(null);
  const [form, setForm] = useState(null);
  const [trocandoCliente, setTrocandoCliente] = useState(false);

  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [salvando, setSalvando] = useState(false);

  // Qual janela está aberta: '', 'item', 'cancelar', 'fechar', 'pagamento', 'estorno', 'aviso'
  const [janela, setJanela] = useState('');
  const [pagamentoEstorno, setPagamentoEstorno] = useState(null);
  const [itemSemEstoque, setItemSemEstoque] = useState(null);

  // Guarda o pedido que veio do servidor e reconfere o estoque
  const receber = useCallback(async (dados) => {
    setPedido(dados);
    setForm(cabecalhoDo(dados));
    const disp = await api.disponibilidadeDoPedido(dados.id).catch(() => null);
    setDisponibilidade(disp);
    return disp;
  }, []);

  useEffect(() => {
    if (!/^\d+$/.test(id ?? '')) {
      navegar('/pedidos', { replace: true });
      return;
    }
    setCarregando(true);
    api
      .buscarPedido(id)
      .then(receber)
      .catch((problema) => setErro(problema.message))
      .finally(() => setCarregando(false));
  }, [id, navegar, receber]);

  async function recarregar() {
    return receber(await api.buscarPedido(id));
  }

  async function executar(acao, texto) {
    setErro('');
    setMensagem('');
    setSalvando(true);
    try {
      const resultado = await acao();
      if (resultado) await receber(resultado);
      if (texto) setMensagem(texto);
    } catch (problema) {
      setErro(problema.message);
    } finally {
      setSalvando(false);
    }
  }

  if (carregando) {
    return (
      <Layout>
        <p className="texto-suave">Carregando o pedido...</p>
      </Layout>
    );
  }

  if (!pedido) {
    return (
      <Layout>
        <Link to="/pedidos" className="voltar">
          <Icone nome="voltar" tamanho={20} espessura={2.5} />
          Voltar para a lista
        </Link>
        <p className="entrar__erro">{erro || 'Pedido não encontrado.'}</p>
      </Layout>
    );
  }

  const emAberto = pedido.status === 'Aberto';
  const cancelado = pedido.status === 'Cancelado';
  const total = pedido.valor;
  const falta = Math.max(Math.round((total - pedido.totalPago) * 100) / 100, 0);

  // Disponível do produto em cada almoxarifado, para mostrar embaixo do item
  function textoDisponivel(codigoProduto) {
    const linha = disponibilidade?.itens.find((d) => d.codigo === codigoProduto);
    if (!linha || linha.servico) return null;
    const partes = disponibilidade.almoxarifados.map((a) => `${a.nome}: ${linha.porAlmoxarifado[a.id]}`);
    const maior = Math.max(...Object.values(linha.porAlmoxarifado));
    return { texto: `Disponível: ${partes.join(' · ')}`, falta: maior < linha.precisa };
  }

  const itensSemEstoque = (disponibilidade?.itens ?? []).filter(
    (d) => !d.servico && Math.max(...Object.values(d.porAlmoxarifado)) < d.precisa,
  );

  // Depois de "Adicionar item": recarrega e avisa se nenhuma unidade tem as peças (RF-54)
  async function itemAdicionado() {
    setJanela('');
    const ultimo = await api.buscarPedido(id);
    const disp = await receber(ultimo);
    const novo = ultimo.itens[ultimo.itens.length - 1];
    const linha = disp?.itens.find((d) => d.codigo === novo?.codigoProduto);
    if (linha && !linha.servico && Math.max(...Object.values(linha.porAlmoxarifado)) < linha.precisa) {
      setItemSemEstoque(linha);
      setJanela('aviso');
    }
  }

  function salvarCabecalho() {
    if (!form.cliente?.id) return setErro('Escolha o cliente.');
    return executar(
      () =>
        api.atualizarPedido(pedido.id, {
          clienteId: form.cliente.id,
          origem: form.origem,
          dataEntrega: form.dataEntrega || null,
          validade: form.validade || null,
          observacao: form.observacao.trim() || null,
        }),
      'Alterações salvas.',
    ).then(() => setTrocandoCliente(false));
  }

  return (
    <Layout>
      <div>
        <Link to="/pedidos" className="voltar">
          <Icone nome="voltar" tamanho={20} espessura={2.5} />
          Voltar para a lista
        </Link>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', alignItems: 'center', marginTop: '4px' }}>
          <h1>Pedido {pedido.numero}</h1>
          <Etiqueta texto={pedido.situacao} tom={TOM_EXTRA[pedido.situacao]} />
        </div>
        <p className="texto-suave">
          Aberto em {dataCurta(pedido.dataPedido)}
          {pedido.almoxarifado && ` · Peças reservadas em ${pedido.almoxarifado}`}
        </p>
      </div>

      {erro && <p className="entrar__erro" role="alert">{erro}</p>}
      {mensagem && <p className="texto-apoio" role="status">{mensagem}</p>}

      {cancelado && (
        <Aviso tom="atencao" icone="alerta">
          <strong>Pedido cancelado.</strong> Motivo: {pedido.motivoCancelamento ?? 'não informado'}.
        </Aviso>
      )}

      {/* --- Estado do pedido --- */}
      {!cancelado && (
        <section className="cartao cartao--preenchido" aria-label="Estado do pedido">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '20px', alignItems: 'center' }}>
            <span className="campo__rotulo">Este pedido está:</span>

            <div className="escolha" role="group" aria-label="Estado do pedido">
              <button type="button" className="escolha__botao" aria-pressed={emAberto} disabled={!emAberto}>
                Em aberto
              </button>
              <button
                type="button"
                className="escolha__botao"
                aria-pressed={!emAberto}
                onClick={() => emAberto && setJanela('fechar')}
                title={emAberto ? 'Fechar o pedido e reservar as peças' : undefined}
              >
                Fechado
              </button>
            </div>

            <p className="texto-apoio" style={{ flex: '1 1 280px', minWidth: '240px' }}>
              {emAberto
                ? 'Em aberto o pedido vale como orçamento: dá para alterar à vontade e nenhuma peça fica reservada no estoque.'
                : 'Fechado o sistema reserva as peças e o pedido só entra na fila de produção com pagamento confirmado.'}
            </p>
          </div>
        </section>
      )}

      {/* --- 1. Cliente --- */}
      <section className="cartao cartao--preenchido">
        <h2 className="cartao__titulo">1. Cliente</h2>

        {emAberto && trocandoCliente ? (
          <BuscaCliente
            escolhido={form.cliente}
            aoEscolher={(cliente) => setForm({ ...form, cliente })}
            id="troca-cliente"
          />
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px', alignItems: 'center', marginBottom: '18px' }}>
            <span>
              <span className="destaque">{form.cliente.nome}</span>
              <span className="lista__detalhe">{form.cliente.telefone}</span>
            </span>
            {emAberto && (
              <button type="button" className="botao botao--pequeno" onClick={() => setTrocandoCliente(true)}>
                Trocar cliente
              </button>
            )}
          </div>
        )}

        <div className="campos" style={{ marginTop: trocandoCliente ? '18px' : 0 }}>
          <Campo id="origem-ped" rotulo="Origem">
            <select
              id="origem-ped"
              className="selecao"
              disabled={!emAberto}
              value={form.origem}
              onChange={(e) => setForm({ ...form, origem: e.target.value })}
            >
              <option>Loja</option>
              <option>Site</option>
              <option>WhatsApp</option>
            </select>
          </Campo>

          <Campo id="entrega-ped" rotulo="Data de entrega">
            <input
              id="entrega-ped"
              className="entrada"
              type="date"
              min={hojeIso()}
              disabled={!emAberto}
              value={form.dataEntrega}
              onChange={(e) => setForm({ ...form, dataEntrega: e.target.value })}
            />
          </Campo>

          <Campo
            id="tabela"
            rotulo="Tabela de preço"
            ajuda="Depende do cadastro de tabelas de preço (administrador). Por enquanto o preço é digitado no item."
          >
            <select id="tabela" className="selecao" disabled defaultValue="">
              <option value="">Sem tabela</option>
            </select>
          </Campo>
        </div>

        <div style={{ marginTop: '18px' }}>
          <Campo id="obs-ped" rotulo="Observação" largura="largo">
            <textarea
              id="obs-ped"
              className="area-texto"
              rows="2"
              maxLength="500"
              disabled={!emAberto}
              value={form.observacao}
              onChange={(e) => setForm({ ...form, observacao: e.target.value })}
            />
          </Campo>
        </div>
      </section>

      {/* --- 2. Itens --- */}
      <section className="cartao">
        <div className="cartao__cabecalho">
          <h2>2. Itens</h2>
          {emAberto && (
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="botao"
                disabled
                title="Importar lista de nomes (RF-47): ainda não disponível"
              >
                <Icone nome="enviar" tamanho={20} />
                Importar lista de nomes
              </button>
              <button
                type="button"
                className="botao botao--contorno"
                onClick={() => setJanela('item')}
              >
                <Icone nome="mais" tamanho={20} espessura={2.5} />
                Adicionar item
              </button>
            </div>
          )}
        </div>

        {itensSemEstoque.length > 0 && !cancelado && emAberto && (
          <div style={{ padding: '16px 24px 0' }}>
            <Aviso tom="atencao" icone="alerta">
              <strong>
                {itensSemEstoque.length === 1 ? '1 produto não tem' : `${itensSemEstoque.length} produtos não têm`} peças
                suficientes em nenhuma unidade sozinha.
              </strong>{' '}
              Combine um prazo maior com o cliente ou transfira peças antes de fechar.
            </Aviso>
          </div>
        )}

        <div className="rolagem">
          <table className="tabela" style={{ minWidth: '860px' }}>
            <thead>
              <tr>
                <th scope="col">Produto</th>
                <th scope="col">Personalização</th>
                <th scope="col" className="alinhar-centro">
                  Qtd
                </th>
                <th scope="col" className="alinhar-direita">
                  Unitário
                </th>
                <th scope="col" className="alinhar-direita">
                  Total
                </th>
                {emAberto && (
                  <th scope="col" className="alinhar-direita">
                    Ação
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {pedido.itens.map((item) => {
                const disp = emAberto ? textoDisponivel(item.codigoProduto) : null;
                return (
                  <tr key={item.id}>
                    <td>
                      <span className="destaque">{item.produto}</span>
                      <span className="lista__detalhe">{item.sku}</span>
                      {disp && (
                        <span className={`disponivel ${disp.falta ? 'disponivel--falta' : ''}`}>{disp.texto}</span>
                      )}
                    </td>
                    <td>
                      <span>{item.bordado}</span>
                      <span className="lista__detalhe">{item.detalheBordado}</span>
                      {item.ajuste && <span className="lista__detalhe">Ajuste: {item.ajuste}</span>}
                    </td>
                    <td className="alinhar-centro numero">{item.quantidade}</td>
                    <td className="alinhar-direita numero">{dinheiro(item.unitario)}</td>
                    <td className="alinhar-direita numero destaque">
                      {dinheiro(item.quantidade * item.unitario)}
                    </td>
                    {emAberto && (
                      <td className="alinhar-direita">
                        {/* Botão só com ícone precisa de aria-label, senão quem
                            usa leitor de tela ouve só "botão". */}
                        <button
                          type="button"
                          className="botao botao--icone"
                          aria-label={`Remover ${item.produto}`}
                          disabled={salvando}
                          onClick={() => executar(() => api.removerItem(pedido.id, item.id), 'Item removido.')}
                        >
                          <Icone nome="lixeira" tamanho={20} />
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
              {pedido.itens.length === 0 && (
                <tr>
                  <td colSpan={emAberto ? 6 : 5} className="texto-suave">
                    Nenhum item ainda. Use <strong>Adicionar item</strong>.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '20px 24px', borderTop: '1px solid var(--divisoria)' }}>
          <dl className="totais">
            <dt>Subtotal</dt>
            <dd className="numero">{dinheiro(total)}</dd>
            <dt>Desconto</dt>
            <dd className="numero">{dinheiro(pedido.desconto)}</dd>
            <dt className="totais__linha-final">Total</dt>
            <dd className="totais__linha-final numero">{dinheiro(total)}</dd>
          </dl>
        </div>
      </section>

      {/* --- 3. Validade, só enquanto está em aberto (RF-40) --- */}
      {emAberto && (
        <section className="cartao cartao--preenchido">
          <h2 className="cartao__titulo">3. Validade da proposta</h2>
          {pedido.situacao === 'Expirado' && (
            <div style={{ marginBottom: '16px' }}>
              <Aviso tom="atencao" icone="alerta">
                <strong>A validade venceu.</strong> Combine com o cliente, escolha uma nova data e salve antes de fechar o pedido.
              </Aviso>
            </div>
          )}
          <div className="campos" style={{ alignItems: 'flex-end' }}>
            <Campo id="validade" rotulo="Válida até">
              <input
                id="validade"
                className="entrada"
                type="date"
                min={hojeIso()}
                value={form.validade}
                onChange={(e) => setForm({ ...form, validade: e.target.value })}
              />
            </Campo>
            <p className="texto-apoio" style={{ flex: '999 1 320px', minWidth: '260px' }}>
              Passada essa data sem o cliente confirmar, o sistema marca o pedido como{' '}
              <strong style={{ color: 'var(--texto)' }}>Expirado</strong> sozinho.
            </p>
          </div>
        </section>
      )}

      {/* --- 3. Pagamento, só depois de fechado (RF-42 a RF-44) --- */}
      {!emAberto && (
        <section className="cartao cartao--preenchido">
          <h2 style={{ marginBottom: '6px' }}>3. Pagamento</h2>
          <p className="texto-suave" style={{ marginBottom: '20px', fontSize: 'var(--texto-rotulo)' }}>
            O pedido só entra na fila de produção depois que houver pagamento confirmado.
            Pago: <strong>{dinheiro(pedido.totalPago)}</strong> · Falta: <strong>{dinheiro(falta)}</strong>
          </p>

          <div className="rolagem" style={{ marginBottom: '18px' }}>
            <table className="tabela" style={{ minWidth: '720px' }}>
              <thead>
                <tr>
                  <th scope="col">Data</th>
                  <th scope="col">Tipo</th>
                  <th scope="col">Forma</th>
                  <th scope="col" className="alinhar-direita">
                    Valor
                  </th>
                  <th scope="col">Situação</th>
                  <th scope="col" className="alinhar-direita">Ação</th>
                </tr>
              </thead>
              <tbody>
                {pedido.pagamentos.map((pagamento) => (
                  <tr key={pagamento.id} className={classeDaLinha(pagamento.situacao)}>
                    <td>{dataCurta(pagamento.data)}</td>
                    <td className="destaque">
                      {pagamento.tipo}
                      {pagamento.comprovante && <span className="lista__detalhe">{pagamento.comprovante}</span>}
                    </td>
                    <td>{pagamento.forma}</td>
                    <td className="alinhar-direita numero">{dinheiro(pagamento.valor)}</td>
                    <td>
                      <Etiqueta texto={pagamento.situacao} />
                      {pagamento.motivoEstorno && <span className="lista__detalhe">{pagamento.motivoEstorno}</span>}
                    </td>
                    <td className="alinhar-direita">
                      {pagamento.situacao === 'Confirmado' && !cancelado && (
                        <button
                          type="button"
                          className="botao botao--pequeno"
                          style={{ color: 'var(--vermelho)', borderColor: 'var(--vermelho)' }}
                          onClick={() => {
                            setPagamentoEstorno(pagamento);
                            setJanela('estorno');
                          }}
                        >
                          Estornar
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {pedido.pagamentos.length === 0 && (
                  <tr>
                    <td colSpan="6" className="texto-suave">Nenhum pagamento lançado.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {!cancelado && (
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
              <button type="button" className="botao botao--contorno" onClick={() => setJanela('pagamento')}>
                Lançar pagamento
              </button>
            </div>
          )}

          <div style={{ marginTop: '18px' }}>
            <Aviso tom="atencao" icone="alerta">
              O estorno do único pagamento devolve as peças ao estoque e volta o pedido para{' '}
              <strong>em aberto</strong>. O sistema pede confirmação antes de concluir.
            </Aviso>
          </div>
        </section>
      )}

      {/* --- 4. Ordem de serviço (fica aqui dentro do pedido) --- */}
      {!emAberto && !cancelado && (
        <SecaoOrdemServico pedido={pedido} aoMudar={() => recarregar().catch(() => {})} />
      )}
      {emAberto && pedido.precisaOrdemServico && (
        <p className="texto-apoio" style={{ margin: 0 }}>
          Este pedido tem bordado: a <strong>ordem de serviço</strong> é gerada aqui mesmo, depois que o pedido for fechado.
        </p>
      )}

      {/* --- 5. Entrega --- */}
      {!emAberto && !cancelado && pedido.status !== 'Aprovado' && (
        <SecaoEntrega key={pedido.status} pedido={pedido} aoAtualizar={receber} />
      )}

      {/* --- Ações --- */}
      <div className="cartao acoes acoes--separadas">
        {/* A ação destrutiva fica longe das outras, do lado oposto (RNF-06). */}
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
          {!cancelado && pedido.status !== 'Entregue' && (
            <button
              type="button"
              className="botao botao--perigo botao--grande"
              onClick={() => setJanela('cancelar')}
            >
              Cancelar pedido
            </button>
          )}
          {emAberto && (
            <button
              type="button"
              className="botao botao--grande"
              style={{ color: 'var(--vermelho)' }}
              disabled={salvando}
              onClick={() => {
                if (window.confirm(`Excluir o pedido ${pedido.numero}? Não dá para desfazer.`)) {
                  executar(async () => {
                    await api.excluirPedido(pedido.id);
                    navegar('/pedidos');
                    return null;
                  });
                }
              }}
            >
              Excluir
            </button>
          )}
        </div>

        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
          {emAberto ? (
            <>
              <button type="button" className="botao botao--grande" disabled={salvando} onClick={salvarCabecalho}>
                {salvando ? 'Salvando...' : 'Salvar alterações'}
              </button>
              <button
                type="button"
                className="botao botao--primario botao--grande"
                disabled={pedido.itens.length === 0}
                title={pedido.itens.length === 0 ? 'Adicione pelo menos um item' : undefined}
                onClick={() => setJanela('fechar')}
              >
                Fechar pedido e reservar estoque
              </button>
            </>
          ) : (
            <>
              <Link to="/pedidos" className="botao botao--grande">
                Voltar para a lista
              </Link>
              {pedido.status === 'Aprovado' && (
                <button
                  type="button"
                  className="botao botao--primario botao--grande"
                  disabled={salvando}
                  onClick={() => executar(() => api.enviarParaProducao(pedido.id), 'Pedido enviado para a produção.')}
                >
                  Enviar para produção
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {janela === 'item' && (
        <JanelaPersonalizacao pedido={pedido} aoFechar={() => setJanela('')} aoAdicionar={itemAdicionado} />
      )}
      {janela === 'aviso' && itemSemEstoque && (
        <JanelaAvisoDisponibilidade
          item={itemSemEstoque}
          almoxarifados={disponibilidade.almoxarifados}
          aoFechar={() => setJanela('')}
        />
      )}
      {janela === 'cancelar' && (
        <JanelaCancelarPedido
          pedido={pedido}
          aoFechar={() => setJanela('')}
          aoCancelar={() => navegar('/pedidos')}
        />
      )}
      {janela === 'fechar' && (
        <JanelaFecharPedido
          pedido={pedido}
          aoFechar={() => setJanela('')}
          aoConcluir={(atualizado) => {
            setJanela('');
            receber(atualizado);
            setMensagem('Pedido fechado. As peças estão reservadas.');
          }}
        />
      )}
      {janela === 'pagamento' && (
        <JanelaPagamento
          pedido={pedido}
          aoFechar={() => setJanela('')}
          aoSalvar={(atualizado) => {
            setJanela('');
            receber(atualizado);
            setMensagem('Pagamento lançado.');
          }}
        />
      )}
      {janela === 'estorno' && pagamentoEstorno && (
        <JanelaEstornarPagamento
          pedido={pedido}
          pagamento={pagamentoEstorno}
          aoFechar={() => setJanela('')}
          aoEstornar={(atualizado) => {
            setJanela('');
            receber(atualizado);
            setMensagem(
              atualizado.voltouParaAberto
                ? 'Pagamento estornado. O pedido voltou para em aberto e as peças voltaram ao estoque.'
                : 'Pagamento estornado.',
            );
          }}
        />
      )}
    </Layout>
  );
}
