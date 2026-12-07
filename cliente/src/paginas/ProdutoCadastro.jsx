import { useState, useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import Layout from '../componentes/Layout.jsx';
import Campo from '../componentes/Campo.jsx';
import Icone from '../componentes/Icone.jsx';
import Aviso from '../componentes/Aviso.jsx';
import { api } from '../servicos/api.js';

const VAZIO = {
  sku: '',
  nome: '',
  modelo: '',
  cor: '',
  tamanho: '',
  tecido: '',
  tipo: 'Material',
  estoqueMinimo: 0,
  localizacao: '',
  ativo: true,
};

export default function ProdutoCadastro() {
  const { codigo } = useParams();
  const editando = Boolean(codigo);
  const navegar = useNavigate();

  const [produto, setProduto] = useState(VAZIO);
  const [erro, setErro] = useState('');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!editando) return;
    api
      .buscarProduto(codigo)
      .then((dados) => dados && setProduto(dados))
      .catch((problema) => setErro(problema.message));
  }, [codigo, editando]);

  function alterar(campo, valor) {
    setProduto({ ...produto, [campo]: valor });
  }

  const ehServico = produto.tipo === 'Serviço';

  async function salvar(evento) {
    evento.preventDefault();
    setErro('');

    if (!produto.sku.trim() || !produto.nome.trim() || !produto.modelo.trim()) {
      setErro('Preencha o código (SKU), o nome e o modelo.');
      return;
    }
    if (!ehServico && Number(produto.estoqueMinimo) < 0) {
      setErro('O estoque mínimo não pode ser negativo.');
      return;
    }

    setSalvando(true);
    try {
      const dados = ehServico
        ? { ...produto, estoqueMinimo: null, localizacao: '' }
        : { ...produto, estoqueMinimo: Number(produto.estoqueMinimo) };

      await api.salvarProduto(dados);
      navegar('/produtos');
    } catch (problema) {
      setErro(problema.message);
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Layout>
      <div>
        <Link to="/produtos" className="voltar">
          <Icone nome="voltar" tamanho={20} espessura={2.5} />
          Voltar para a lista de produtos
        </Link>
        <h1 style={{ marginTop: '4px' }}>{editando ? 'Editar produto' : 'Novo produto'}</h1>
        <p className="cabecalho-pagina__subtitulo">
          Os campos marcados como obrigatórios precisam ser preenchidos para salvar.
        </p>
      </div>

      {erro && <p className="entrar__erro">{erro}</p>}

      <form onSubmit={salvar} style={{ display: 'contents' }}>
        <section className="cartao cartao--preenchido">
          <h2 className="cartao__titulo">1. Tipo do produto</h2>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '20px', alignItems: 'center' }}>
            <div className="escolha" role="group" aria-label="Tipo do produto">
              {['Material', 'Serviço'].map((opcao) => (
                <button
                  key={opcao}
                  type="button"
                  className="escolha__botao"
                  aria-pressed={produto.tipo === opcao}
                  onClick={() => alterar('tipo', opcao)}
                >
                  {opcao}
                </button>
              ))}
            </div>
            <p className="texto-apoio" style={{ flex: '1 1 280px', minWidth: '240px' }}>
              {ehServico
                ? 'Serviço é trabalho feito na peça, como bordado ou conserto. Não tem estoque.'
                : 'Material é peça física, como jaleco ou touca. Tem saldo no estoque.'}
            </p>
          </div>
        </section>

        <section className="cartao cartao--preenchido">
          <h2 className="cartao__titulo">2. Identificação</h2>

          <div className="campos">
            <Campo id="sku" rotulo="Código (SKU)" obrigatorio ajuda="Exemplo: JAL-GAB-BR-M">
              <input
                id="sku"
                className="entrada"
                type="text"
                value={produto.sku}
                onChange={(evento) => alterar('sku', evento.target.value.toUpperCase())}
              />
            </Campo>
            <Campo id="nome-produto" rotulo="Nome" obrigatorio largura="largo">
              <input
                id="nome-produto"
                className="entrada"
                type="text"
                value={produto.nome}
                onChange={(evento) => alterar('nome', evento.target.value)}
              />
            </Campo>
          </div>

          <div className="campos" style={{ marginTop: '18px' }}>
            <Campo id="modelo" rotulo="Modelo" obrigatorio>
              <input
                id="modelo"
                className="entrada"
                type="text"
                placeholder="Jaleco clássico"
                value={produto.modelo}
                onChange={(evento) => alterar('modelo', evento.target.value)}
              />
            </Campo>

            {!ehServico && (
              <>
                <Campo id="cor" rotulo="Cor">
                  <input
                    id="cor"
                    className="entrada"
                    type="text"
                    placeholder="Branco"
                    value={produto.cor ?? ''}
                    onChange={(evento) => alterar('cor', evento.target.value)}
                  />
                </Campo>
                <Campo id="tamanho" rotulo="Tamanho" largura="estreito">
                  <select
                    id="tamanho"
                    className="selecao"
                    value={produto.tamanho ?? ''}
                    onChange={(evento) => alterar('tamanho', evento.target.value)}
                  >
                    <option value="">Escolha</option>
                    {['PP', 'P', 'M', 'G', 'GG', 'XG'].map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </Campo>
                <Campo id="tecido" rotulo="Tecido">
                  <input
                    id="tecido"
                    className="entrada"
                    type="text"
                    placeholder="Gabardine"
                    value={produto.tecido ?? ''}
                    onChange={(evento) => alterar('tecido', evento.target.value)}
                  />
                </Campo>
              </>
            )}
          </div>
        </section>

        <section className="cartao cartao--preenchido">
          <h2 className="cartao__titulo">3. Estoque</h2>

          {ehServico ? (
            <Aviso tom="info" icone="info">
              Serviço não tem controle de estoque, por isso não pede mínimo nem localização.
            </Aviso>
          ) : (
            <div className="campos">
              <Campo
                id="minimo"
                rotulo="Estoque mínimo"
                largura="estreito"
                ajuda="Abaixo disso o sistema avisa."
              >
                <input
                  id="minimo"
                  className="entrada"
                  type="number"
                  min="0"
                  value={produto.estoqueMinimo ?? 0}
                  onChange={(evento) => alterar('estoqueMinimo', evento.target.value)}
                />
              </Campo>
              <Campo
                id="localizacao"
                rotulo="Localização no almoxarifado"
                largura="largo"
                ajuda="Sala, prateleira ou lote. Exemplo: Sala 1, prateleira B"
              >
                <input
                  id="localizacao"
                  className="entrada"
                  type="text"
                  value={produto.localizacao ?? ''}
                  onChange={(evento) => alterar('localizacao', evento.target.value)}
                />
              </Campo>
            </div>
          )}
        </section>

        <section className="cartao cartao--preenchido">
          <h2 className="cartao__titulo">4. Situação</h2>
          <label className="marcador">
            <input
              type="checkbox"
              checked={!produto.ativo}
              onChange={(evento) => alterar('ativo', !evento.target.checked)}
            />
            Inativar este produto (some das vendas novas, mas fica nos pedidos antigos)
          </label>
        </section>

        <div className="cartao acoes acoes--separadas">
          <Link to="/produtos" className="botao botao--grande">
            Cancelar
          </Link>
          <button type="submit" className="botao botao--primario" disabled={salvando}>
            {salvando ? 'Salvando...' : 'Salvar produto'}
          </button>
        </div>
      </form>
    </Layout>
  );
}
