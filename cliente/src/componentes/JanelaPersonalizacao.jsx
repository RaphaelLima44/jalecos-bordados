import { useState, useEffect } from 'react';

import Janela from './Janela.jsx';
import Campo from './Campo.jsx';
import { api } from '../servicos/api.js';
import { dinheiro } from '../servicos/formato.js';

const FONTES = ['Script', 'Bastão', 'Itálico'];
const CORES_LINHA = ['Azul-marinho', 'Branco', 'Preto', 'Vermelho', 'Dourado'];
const TAMANHOS = ['Pequeno', 'Médio', 'Grande'];
const POSICOES = ['Bolso esquerdo', 'Bolso direito', 'Manga esquerda', 'Manga direita', 'Costas'];

export default function JanelaPersonalizacao({ pedido, aoFechar, aoAdicionar }) {
  const [produtos, setProdutos] = useState([]);
  const [matrizes, setMatrizes] = useState([]);

  const [codigoProduto, setCodigoProduto] = useState('');
  const [quantidade, setQuantidade] = useState(1);
  const [unitario, setUnitario] = useState(0);

  const [tipoBordado, setTipoBordado] = useState('Sem bordado');
  const [bordado, setBordado] = useState({
    texto: '',
    fonte: FONTES[0],
    cor: CORES_LINHA[0],
    tamanho: TAMANHOS[1],
    posicao: POSICOES[0],
    idMatriz: '',
  });

  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    api
      .listarProdutos()
      .then((lista) => setProdutos(lista.filter((p) => p.ativo)))
      .catch((problema) => setErro(problema.message));
    api
  .listarMatrizes()
  .then((lista) => {
    const disponiveis = lista
      .map((matriz) => {
        const vigente = matriz.versoes?.find(
          (versao) => versao.situacao === 'vigente'
        );

        if (!vigente) return null;

        return {
          ...matriz,
          versaoVigente: vigente,
        };
      })
      .filter(Boolean);

    setMatrizes(disponiveis);
  })
  .catch((problema) => setErro(problema.message));
      .listarMatrizes()
      .then(setMatrizes)
      .catch((problema) => setErro(problema.message));
  }, []);

  function alterarBordado(campo, valor) {
    setBordado({ ...bordado, [campo]: valor });
  }

  async function adicionar(evento) {
    evento.preventDefault();
    setErro('');

    const produto = produtos.find((p) => p.codigo === Number(codigoProduto));

    if (!produto) return setErro('Escolha o produto.');
    if (Number(quantidade) <= 0) return setErro('A quantidade precisa ser maior que zero.');
    if (tipoBordado === 'Nome' && !bordado.texto.trim()) {
      return setErro('Escreva o nome que vai ser bordado.');
    }
    if (tipoBordado === 'Logo' && !bordado.idMatriz) {
      return setErro('Escolha a matriz do logo.');
    }

   const matrizSelecionada =
  tipoBordado === 'Logo'
    ? matrizes.find(
        (m) => m.id === Number(bordado.idMatriz)
      )
    : null;

if (tipoBordado === 'Logo' && !matrizSelecionada?.versaoVigente) {
  return setErro(
    'A matriz escolhida não possui uma versão vigente. Atualize a lista de matrizes.'
  );
}

const item = {
  codigoProduto: produto.codigo,
  quantidade: Number(quantidade),
  unitario: Number(unitario),

  bordado:
    tipoBordado === 'Sem bordado'
      ? null
      : {
          tipo: tipoBordado,
          texto:
            tipoBordado === 'Nome'
              ? bordado.texto.trim()
              : null,

          fonte:
            tipoBordado === 'Nome'
              ? bordado.fonte
              : null,

          idMatriz:
            tipoBordado === 'Logo'
              ? matrizSelecionada.id
              : null,

          idVersao:
            tipoBordado === 'Logo'
              ? matrizSelecionada.versaoVigente.id
              : null,

          cor: bordado.cor,
          tamanho: bordado.tamanho,
          posicao: bordado.posicao,
        },
};

const matriz = matrizSelecionada;
    const exibicao = {
      produto: produto.nome + (produto.tamanho ? ` · ${produto.tamanho}` : ''),
      sku: produto.sku,
      bordado: tipoBordado,
      detalheBordado:
        tipoBordado === 'Nome'
          ? `"${bordado.texto}" · ${bordado.fonte} · linha ${bordado.cor} · ${bordado.posicao}`
          : tipoBordado === 'Logo'
            ? `${matriz?.nome} · versão ${matriz?.versaoVigente?.numero} · linha ${bordado.cor} · ${bordado.posicao}`
            : '',
      quantidade: item.quantidade,
      unitario: item.unitario,
    };

    setEnviando(true);
    try {
      const salvo = await api.adicionarItem(pedido.id, item, exibicao);
      aoAdicionar({ ...exibicao, id: salvo.id });
    } catch (problema) {
      setErro(problema.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Janela titulo="Adicionar item" aoFechar={aoFechar}>
      <form onSubmit={adicionar} style={{ display: 'contents' }}>
        <div className="campos">
          <Campo id="item-produto" rotulo="Produto" obrigatorio largura="largo">
            <select
              id="item-produto"
              className="selecao"
              value={codigoProduto}
              onChange={(evento) => setCodigoProduto(evento.target.value)}
            >
              <option value="">Escolha o produto</option>
              {produtos.map((p) => (
                <option key={p.codigo} value={p.codigo}>
                  {p.nome} {p.tamanho && `· ${p.tamanho}`} ({p.sku})
                </option>
              ))}
            </select>
          </Campo>
        </div>

        <div className="campos">
          <Campo id="item-qtd" rotulo="Quantidade" obrigatorio largura="estreito">
            <input
              id="item-qtd"
              className="entrada"
              type="number"
              min="1"
              value={quantidade}
              onChange={(evento) => setQuantidade(evento.target.value)}
            />
          </Campo>
          <Campo id="item-preco" rotulo="Preço unitário (R$)" largura="estreito">
            <input
              id="item-preco"
              className="entrada"
              type="number"
              min="0"
              step="0.01"
              value={unitario}
              onChange={(evento) => setUnitario(evento.target.value)}
            />
          </Campo>
          <p className="texto-apoio" style={{ alignSelf: 'center' }}>
            Total do item: <strong>{dinheiro(quantidade * unitario)}</strong>
          </p>
        </div>

        <div>
          <span className="campo__rotulo">Bordado</span>
          <div className="escolha" role="group" aria-label="Tipo de bordado" style={{ marginTop: '8px' }}>
            {['Sem bordado', 'Nome', 'Logo'].map((opcao) => (
              <button
                key={opcao}
                type="button"
                className="escolha__botao"
                aria-pressed={tipoBordado === opcao}
                onClick={() => setTipoBordado(opcao)}
              >
                {opcao}
              </button>
            ))}
          </div>
        </div>

        {tipoBordado === 'Nome' && (
          <div className="campos">
            <Campo id="bord-texto" rotulo="Texto do bordado" obrigatorio largura="largo">
              <input
                id="bord-texto"
                className="entrada"
                type="text"
                maxLength="100"
                placeholder="Dra. Ana Carvalho"
                value={bordado.texto}
                onChange={(evento) => alterarBordado('texto', evento.target.value)}
              />
            </Campo>
            <Campo id="bord-fonte" rotulo="Fonte">
              <select
                id="bord-fonte"
                className="selecao"
                value={bordado.fonte}
                onChange={(evento) => alterarBordado('fonte', evento.target.value)}
              >
                {FONTES.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </Campo>
          </div>
        )}

        {tipoBordado === 'Logo' && (
          <div className="campos">
            <Campo
              id="bord-matriz"
              rotulo="Matriz do logo"
              obrigatorio
              largura="largo"
              ajuda="A matriz é o arquivo do desenho que a máquina de bordar usa."
            >
              <select
                id="bord-matriz"
                className="selecao"
                value={bordado.idMatriz}
                onChange={(evento) => alterarBordado('idMatriz', evento.target.value)}
              >
                <option value="">Escolha a matriz</option>
                {matrizes.map((m) => (
  <option key={m.id} value={m.id}>
    {m.nome} · versão {m.versaoVigente.numero}
  </option>
))}
              </select>
            </Campo>
          </div>
        )}

        {tipoBordado !== 'Sem bordado' && (
          <div className="campos">
            <Campo id="bord-cor" rotulo="Cor da linha">
              <select
                id="bord-cor"
                className="selecao"
                value={bordado.cor}
                onChange={(evento) => alterarBordado('cor', evento.target.value)}
              >
                {CORES_LINHA.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </Campo>
            <Campo id="bord-tamanho" rotulo="Tamanho" largura="estreito">
              <select
                id="bord-tamanho"
                className="selecao"
                value={bordado.tamanho}
                onChange={(evento) => alterarBordado('tamanho', evento.target.value)}
              >
                {TAMANHOS.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </Campo>
            <Campo id="bord-posicao" rotulo="Posição na peça">
              <select
                id="bord-posicao"
                className="selecao"
                value={bordado.posicao}
                onChange={(evento) => alterarBordado('posicao', evento.target.value)}
              >
                {POSICOES.map((p) => (
                  <option key={p}>{p}</option>
                ))}
              </select>
            </Campo>
          </div>
        )}

        {erro && <p className="entrar__erro">{erro}</p>}

        <div className="acoes" style={{ padding: 0 }}>
          <button type="button" className="botao botao--grande" onClick={aoFechar}>
            Fechar
          </button>
          <button type="submit" className="botao botao--primario" disabled={enviando}>
            {enviando ? 'Adicionando...' : 'Adicionar ao pedido'}
          </button>
        </div>
      </form>
    </Janela>
  );
}
