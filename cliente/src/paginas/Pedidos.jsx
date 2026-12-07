// Lista de pedidos.  Rota: /pedidos  (e /pedidos/novo, que já abre o pop-up)
// Requisitos: RF-50 (situação com cor e texto), RF-52 (localizar pedido por
// número, cliente, telefone, situação, período e origem), RF-55 (prontos que
// falta avisar o cliente).
//
// DECISÃO DA REUNIÃO DE 6 DE NOVEMBRO: não existe mais orçamento separado.
// O registro nasce EM ABERTO (faz o papel do orçamento, sem reservar peça) e
// vira FECHADO quando é confirmado. Por isso o filtro principal são os três
// botões Todos / Em aberto / Fechados, que o Samuel propôs por serem mais
// diretos para quem não tem familiaridade com sistema.
//
// "Novo pedido" abre um pop-up (JanelaNovoPedido). Ao criar, vai direto para
// a tela do pedido, onde se adicionam os itens.
import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import Layout from '../componentes/Layout.jsx';
import CabecalhoPagina from '../componentes/CabecalhoPagina.jsx';
import Campo from '../componentes/Campo.jsx';
import Etiqueta, { classeDaLinha } from '../componentes/Etiqueta.jsx';
import Icone from '../componentes/Icone.jsx';
import JanelaNovoPedido from '../componentes/JanelaNovoPedido.jsx';
import { api } from '../servicos/api.js';
import { dinheiro } from '../servicos/formato.js';
import { dataCurta, diasAtras, inicioDoMes } from '../servicos/datas.js';
import '../estilos/pedido.css';

// A legenda de cores da tabela. Os nomes têm que ser os mesmos que o
// componente Etiqueta conhece, senão a bolinha sai de uma cor e a etiqueta
// da tabela de outra.
const LEGENDA = [
  { rotulo: 'Negociação', cor: 'var(--amarelo-texto)' },
  { rotulo: 'Expirado', cor: 'var(--cinza-texto)' },
  { rotulo: 'Aprovado', cor: 'var(--verde-texto)' },
  { rotulo: 'Em produção', cor: 'var(--roxo-texto)' },
  { rotulo: 'Pronto', cor: 'var(--ciano-texto)' },
  { rotulo: 'Enviado', cor: 'var(--azulclaro-texto)' },
  { rotulo: 'Entregue', cor: 'var(--cinza-texto)' },
  { rotulo: 'Cancelado', cor: 'var(--vermelho-texto)' },
];

// "Enviado" ainda não está na tabela de cores da Etiqueta: passa o tom aqui.
const TOM_EXTRA = { Enviado: 'azul' };

// Todo pedido aberto aparece como 'Negociação' (amarelo): é o estado comum
// desta lista, então não pinta a linha. Quem pinta é a exceção (Cancelado).
const SITUACAO_NORMAL = ['Negociação'];

const POR_PAGINA = 50; // RF-52

// Período escolhido → data mínima e máxima do pedido ('AAAA-MM-DD')
function limitesDoPeriodo(periodo, de, ate) {
  if (periodo === 'Últimos 30 dias') return [diasAtras(30), null];
  if (periodo === 'Este mês') return [inicioDoMes(0), null];
  if (periodo === 'Mês passado') return [inicioDoMes(1), diasAntesDe(inicioDoMes(0))];
  if (periodo === 'Escolher datas') return [de || null, ate || null];
  return [null, null]; // Todos
}

function diasAntesDe(iso) {
  const data = new Date(`${iso}T00:00:00`);
  data.setDate(data.getDate() - 1);
  return data.toLocaleDateString('sv-SE');
}

export default function Pedidos({ abrirNovo = false }) {
  const navegar = useNavigate();

  const [pedidos, setPedidos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [novoAberto, setNovoAberto] = useState(abrirNovo);

  const [estado, setEstado] = useState('Todos'); // Todos | Em aberto | Fechado
  const [busca, setBusca] = useState('');
  const [situacao, setSituacao] = useState('Todas');
  const [origem, setOrigem] = useState('Todas');
  const [periodo, setPeriodo] = useState('Todos');
  const [de, setDe] = useState('');
  const [ate, setAte] = useState('');
  const [pagina, setPagina] = useState(1);

  useEffect(() => {
    api
      .listarPedidos()
      .then(setPedidos)
      .catch((problema) => setErro(problema.message))
      .finally(() => setCarregando(false));
  }, []);

  // Qualquer filtro novo volta para a página 1
  useEffect(() => setPagina(1), [estado, busca, situacao, origem, periodo, de, ate]);

  const [minimo, maximo] = limitesDoPeriodo(periodo, de, ate);
  const termo = busca.toLowerCase();
  const soDigitos = busca.replace(/\D/g, '');

  const visiveis = pedidos.filter((pedido) => {
    const texto = `${pedido.numero} ${pedido.cliente}`.toLowerCase();
    const telefone = (pedido.telefone ?? '').replace(/\D/g, '');
    const achou = texto.includes(termo) || (soDigitos.length >= 3 && telefone.includes(soDigitos));
    return (
      achou &&
      (estado === 'Todos' || pedido.estado === estado) &&
      (situacao === 'Todas' || pedido.situacao === situacao) &&
      (origem === 'Todas' || pedido.origem === origem) &&
      (!minimo || pedido.dataPedido >= minimo) &&
      (!maximo || pedido.dataPedido <= maximo)
    );
  });

  const totalPaginas = Math.max(1, Math.ceil(visiveis.length / POR_PAGINA));
  const daPagina = visiveis.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  const prontosSemAviso = pedidos.filter((p) => ['Pronto', 'Enviado'].includes(p.status) && !p.comunicado);

  function limparFiltros() {
    setBusca('');
    setSituacao('Todas');
    setOrigem('Todas');
    setEstado('Todos');
    setPeriodo('Todos');
    setDe('');
    setAte('');
  }

  return (
    <Layout>
      <CabecalhoPagina titulo="Pedidos" subtitulo={`${visiveis.length} registros encontrados`}>
        <button type="button" className="botao botao--primario" onClick={() => setNovoAberto(true)}>
          <Icone nome="mais" espessura={2.5} />
          Novo pedido
        </button>
      </CabecalhoPagina>

      {erro && <p className="entrar__erro">{erro}</p>}

      {/* RF-55: pedidos prontos que falta avisar */}
      {prontosSemAviso.length > 0 && (
        <p className="aviso aviso--destaque" role="status" style={{ margin: 0 }}>
          <span className="aviso__texto">
            <strong>
              {prontosSemAviso.length === 1
                ? '1 pedido pronto ainda não foi avisado ao cliente:'
                : `${prontosSemAviso.length} pedidos prontos ainda não foram avisados ao cliente:`}
            </strong>{' '}
            {prontosSemAviso.map((p, indice) => (
              <span key={p.id}>
                {indice > 0 && ', '}
                <Link to={`/pedidos/${p.id}`}>{p.numero}</Link>
              </span>
            ))}
          </span>
        </p>
      )}

      {/* --- Botões de em aberto e fechado --- */}
      <section className="cartao cartao--preenchido" aria-label="Filtros">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '20px', alignItems: 'center' }}>
          <span className="campo__rotulo">Mostrar:</span>
          <div className="escolha" role="group" aria-label="Estado do pedido">
            {['Todos', 'Em aberto', 'Fechado'].map((opcao) => (
              <button
                key={opcao}
                type="button"
                className="escolha__botao"
                aria-pressed={estado === opcao}
                onClick={() => setEstado(opcao)}
              >
                {opcao === 'Fechado' ? 'Fechados' : opcao}
              </button>
            ))}
          </div>
        </div>

        <div className="campos" style={{ marginTop: '20px', alignItems: 'flex-end' }}>
          <Campo id="busca" rotulo="Procurar" largura="largo">
            <input
              id="busca"
              className="entrada"
              type="search"
              placeholder="Número do pedido, nome ou telefone"
              value={busca}
              onChange={(evento) => setBusca(evento.target.value)}
            />
          </Campo>

          <Campo id="situacao" rotulo="Situação">
            <select
              id="situacao"
              className="selecao"
              value={situacao}
              onChange={(evento) => setSituacao(evento.target.value)}
            >
              <option>Todas</option>
              {LEGENDA.map((item) => (
                <option key={item.rotulo}>{item.rotulo}</option>
              ))}
            </select>
          </Campo>

          <Campo id="origem" rotulo="Origem">
            <select
              id="origem"
              className="selecao"
              value={origem}
              onChange={(evento) => setOrigem(evento.target.value)}
            >
              <option>Todas</option>
              <option>Loja</option>
              <option>Site</option>
              <option>WhatsApp</option>
            </select>
          </Campo>

          <Campo id="periodo" rotulo="Período">
            <select
              id="periodo"
              className="selecao"
              value={periodo}
              onChange={(evento) => setPeriodo(evento.target.value)}
            >
              <option>Todos</option>
              <option>Últimos 30 dias</option>
              <option>Este mês</option>
              <option>Mês passado</option>
              <option>Escolher datas</option>
            </select>
          </Campo>

          {periodo === 'Escolher datas' && (
            <>
              <Campo id="de" rotulo="De">
                <input id="de" className="entrada" type="date" value={de} onChange={(e) => setDe(e.target.value)} />
              </Campo>
              <Campo id="ate" rotulo="Até">
                <input id="ate" className="entrada" type="date" value={ate} onChange={(e) => setAte(e.target.value)} />
              </Campo>
            </>
          )}

          <button type="button" className="botao botao--contorno" onClick={limparFiltros}>
            Limpar filtros
          </button>
        </div>
      </section>

      {/* --- Legenda: a cor sozinha nunca informa (RNF-04) --- */}
      <section className="cartao legenda" aria-label="Legenda das situações">
        <span className="campo__rotulo texto-suave" style={{ fontSize: 'var(--texto-apoio)' }}>
          O que cada cor quer dizer:
        </span>
        {LEGENDA.map((item) => (
          <span key={item.rotulo} className="legenda__item">
            <span className="legenda__cor" style={{ background: item.cor }} aria-hidden="true" />
            {item.rotulo}
          </span>
        ))}
      </section>

      {/* --- Tabela --- */}
      <section className="cartao" style={{ overflow: 'hidden' }}>
        {carregando ? (
          <p className="cartao__rodape" style={{ borderTop: 0 }}>
            Carregando pedidos...
          </p>
        ) : (
          <>
            <div className="rolagem">
              <table className="tabela" style={{ minWidth: '900px' }}>
                <caption>Clique no número do pedido para abrir os detalhes.</caption>
                <thead>
                  <tr>
                    <th scope="col">Número</th>
                    <th scope="col">Cliente</th>
                    <th scope="col">Origem</th>
                    <th scope="col">Entrega</th>
                    <th scope="col" className="alinhar-direita">
                      Valor
                    </th>
                    <th scope="col">Situação</th>
                  </tr>
                </thead>
                <tbody>
                  {daPagina.map((pedido) => (
                    <tr
                      key={pedido.id}
                      className={classeDaLinha(pedido.situacao, { tom: TOM_EXTRA[pedido.situacao], normal: SITUACAO_NORMAL })}
                    >
                      <td>
                        <Link
                          to={`/pedidos/${pedido.id}`}
                          style={{ fontWeight: 600, textDecoration: 'none' }}
                        >
                          {pedido.numero}
                        </Link>
                        <span className="lista__detalhe">{pedido.estado}</span>
                      </td>
                      <td>
                        {pedido.cliente}
                        {pedido.telefone && <span className="lista__detalhe">{pedido.telefone}</span>}
                      </td>
                      <td className="texto-suave">{pedido.origem}</td>
                      <td>{dataCurta(pedido.entrega)}</td>
                      <td className="alinhar-direita numero">{dinheiro(pedido.valor)}</td>
                      <td>
                        <Etiqueta texto={pedido.situacao} tom={TOM_EXTRA[pedido.situacao]} />
                        {['Pronto', 'Enviado'].includes(pedido.status) && !pedido.comunicado && (
                          <span className="lista__detalhe">Falta avisar o cliente</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {daPagina.length === 0 && (
                    <tr>
                      <td colSpan="6" className="texto-suave">
                        {pedidos.length === 0
                          ? 'Nenhum pedido ainda. Use o botão Novo pedido.'
                          : 'Nenhum pedido com esses filtros.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div
              className="cartao__rodape"
              style={{ display: 'flex', flexWrap: 'wrap', gap: '16px', justifyContent: 'space-between', alignItems: 'center' }}
            >
              <span>
                Mostrando {daPagina.length} de {visiveis.length}
              </span>
              {/* RF-52: paginação de até 50 registros por página */}
              <div className="paginacao">
                <button type="button" disabled={pagina === 1} onClick={() => setPagina(pagina - 1)}>
                  Anterior
                </button>
                <button type="button" aria-current="page">
                  {pagina} de {totalPaginas}
                </button>
                <button type="button" disabled={pagina === totalPaginas} onClick={() => setPagina(pagina + 1)}>
                  Próxima
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {novoAberto && (
        <JanelaNovoPedido
          aoFechar={() => {
            setNovoAberto(false);
            if (abrirNovo) navegar('/pedidos', { replace: true });
          }}
          aoCriar={(pedido) => navegar(`/pedidos/${pedido.id}`)}
        />
      )}
    </Layout>
  );
}
