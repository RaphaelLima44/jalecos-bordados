import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';

import Layout from '../componentes/Layout.jsx';
import CabecalhoPagina from '../componentes/CabecalhoPagina.jsx';
import Campo from '../componentes/Campo.jsx';
import Etiqueta, { classeDaLinha } from '../componentes/Etiqueta.jsx';
import Icone from '../componentes/Icone.jsx';
import { api } from '../servicos/api.js';

function opcoesDe(lista, campo) {
  const valores = lista.map((item) => item[campo]).filter(Boolean);
  return [...new Set(valores)].sort();
}

export default function Produtos() {
  const [produtos, setProdutos] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const [busca, setBusca] = useState('');
  const [modelo, setModelo] = useState('Todos');
  const [cor, setCor] = useState('Todas');
  const [tamanho, setTamanho] = useState('Todos');
  const [tecido, setTecido] = useState('Todos');
  const [mostrarInativos, setMostrarInativos] = useState(false);

  useEffect(() => {
    api
      .listarProdutos()
      .then(setProdutos)
      .catch((problema) => setErro(problema.message))
      .finally(() => setCarregando(false));
  }, []);

  const visiveis = produtos.filter((produto) => {
    const texto = `${produto.nome} ${produto.sku}`.toLowerCase();
    return (
      texto.includes(busca.toLowerCase()) &&
      (modelo === 'Todos' || produto.modelo === modelo) &&
      (cor === 'Todas' || produto.cor === cor) &&
      (tamanho === 'Todos' || produto.tamanho === tamanho) &&
      (tecido === 'Todos' || produto.tecido === tecido) &&
      (mostrarInativos || produto.ativo)
    );
  });

  async function mudarSituacao(produto) {
    const ativo = !produto.ativo;
    try {
      await api.mudarSituacaoProduto(produto.codigo, ativo);
      setProdutos(produtos.map((p) => (p.codigo === produto.codigo ? { ...p, ativo } : p)));
    } catch (problema) {
      setErro(problema.message);
    }
  }

  async function remover(produto) {
    if (!window.confirm(`Remover "${produto.nome}" (${produto.sku})? Não dá para desfazer.`)) return;
    try {
      await api.removerProduto(produto.codigo);
      setProdutos(produtos.filter((p) => p.codigo !== produto.codigo));
    } catch (problema) {
      setErro(problema.message);
    }
  }

  function limparFiltros() {
    setBusca('');
    setModelo('Todos');
    setCor('Todas');
    setTamanho('Todos');
    setTecido('Todos');
    setMostrarInativos(false);
  }

  return (
    <Layout>
      <CabecalhoPagina titulo="Produtos" subtitulo={`${visiveis.length} produtos encontrados`}>
        <Link to="/produtos/novo" className="botao botao--primario">
          <Icone nome="mais" espessura={2.5} />
          Novo produto
        </Link>
      </CabecalhoPagina>

      {erro && <p className="entrar__erro">{erro}</p>}

      <section className="cartao cartao--preenchido" aria-label="Filtros">
        <div className="campos" style={{ alignItems: 'flex-end' }}>
          <Campo id="busca-produto" rotulo="Procurar" largura="largo">
            <input
              id="busca-produto"
              className="entrada"
              type="search"
              placeholder="Nome ou código (SKU)"
              value={busca}
              onChange={(evento) => setBusca(evento.target.value)}
            />
          </Campo>

          <Campo id="filtro-modelo" rotulo="Modelo">
            <select
              id="filtro-modelo"
              className="selecao"
              value={modelo}
              onChange={(evento) => setModelo(evento.target.value)}
            >
              <option>Todos</option>
              {opcoesDe(produtos, 'modelo').map((valor) => (
                <option key={valor}>{valor}</option>
              ))}
            </select>
          </Campo>

          <Campo id="filtro-cor" rotulo="Cor">
            <select
              id="filtro-cor"
              className="selecao"
              value={cor}
              onChange={(evento) => setCor(evento.target.value)}
            >
              <option>Todas</option>
              {opcoesDe(produtos, 'cor').map((valor) => (
                <option key={valor}>{valor}</option>
              ))}
            </select>
          </Campo>
        </div>

        <div className="campos" style={{ marginTop: '18px', alignItems: 'flex-end' }}>
          <Campo id="filtro-tamanho" rotulo="Tamanho" largura="estreito">
            <select
              id="filtro-tamanho"
              className="selecao"
              value={tamanho}
              onChange={(evento) => setTamanho(evento.target.value)}
            >
              <option>Todos</option>
              {opcoesDe(produtos, 'tamanho').map((valor) => (
                <option key={valor}>{valor}</option>
              ))}
            </select>
          </Campo>

          <Campo id="filtro-tecido" rotulo="Tecido">
            <select
              id="filtro-tecido"
              className="selecao"
              value={tecido}
              onChange={(evento) => setTecido(evento.target.value)}
            >
              <option>Todos</option>
              {opcoesDe(produtos, 'tecido').map((valor) => (
                <option key={valor}>{valor}</option>
              ))}
            </select>
          </Campo>

          <label className="marcador" style={{ flex: '1 1 220px', alignItems: 'center' }}>
            <input
              type="checkbox"
              checked={mostrarInativos}
              onChange={(evento) => setMostrarInativos(evento.target.checked)}
            />
            Mostrar inativos
          </label>

          <button type="button" className="botao botao--contorno" onClick={limparFiltros}>
            Limpar filtros
          </button>
        </div>
      </section>

      <section className="cartao" style={{ overflow: 'hidden' }}>
        {carregando ? (
          <p className="cartao__rodape" style={{ borderTop: 0 }}>
            Carregando produtos...
          </p>
        ) : (
          <>
            <div className="rolagem">
              <table className="tabela" style={{ minWidth: '980px' }}>
                <caption>Clique no nome do produto para editar.</caption>
                <thead>
                  <tr>
                    <th scope="col">Produto</th>
                    <th scope="col">Modelo</th>
                    <th scope="col">Cor</th>
                    <th scope="col">Tamanho</th>
                    <th scope="col">Tecido</th>
                    <th scope="col">Tipo</th>
                    <th scope="col">Situação</th>
                    <th scope="col" className="alinhar-direita">
                      Ação
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visiveis.map((produto) => (
                    <tr
                      key={produto.codigo}
                      className={classeDaLinha(produto.ativo ? 'Ativo' : 'Inativo') || (produto.ativo ? '' : 'linha--calma')}
                    >
                      <td>
                        <Link
                          to={`/produtos/${produto.codigo}`}
                          style={{ fontWeight: 600, textDecoration: 'none' }}
                        >
                          {produto.nome}
                        </Link>
                        <span className="lista__detalhe">{produto.sku}</span>
                      </td>
                      <td>{produto.modelo}</td>
                      <td>{produto.cor || '—'}</td>
                      <td>{produto.tamanho || '—'}</td>
                      <td>{produto.tecido || '—'}</td>
                      <td>
                        <Etiqueta texto={produto.tipo} />
                      </td>
                      <td>
                        <Etiqueta texto={produto.ativo ? 'Ativo' : 'Inativo'} />
                      </td>
                      <td className="alinhar-direita" style={{ whiteSpace: 'nowrap' }}>
                        <button
                          type="button"
                          className={produto.ativo ? 'botao botao--pequeno botao--perigo' : 'botao botao--pequeno'}
                          onClick={() => mudarSituacao(produto)}
                        >
                          {produto.ativo ? 'Inativar' : 'Reativar'}
                        </button>{' '}
                        <button
                          type="button"
                          className="botao botao--icone"
                          aria-label={`Remover ${produto.nome}`}
                          onClick={() => remover(produto)}
                        >
                          <Icone nome="lixeira" tamanho={20} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="cartao__rodape">
              Mostrando {visiveis.length} de {produtos.length} produtos.{' '}
              <strong style={{ color: 'var(--texto)' }}>Inativo</strong> não aparece nas vendas
              novas, mas continua no sistema. A lixeira remove o produto de vez.
            </div>
          </>
        )}
      </section>
    </Layout>
  );
}
