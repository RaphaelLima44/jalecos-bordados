// Área da proprietária, aba Tabelas de preço.  Rota: /super-admin/precos
// Requisitos: RF-02 (só administrador), RF-10 (atacado e varejo com
// vigência), RF-39 (o pedido guarda a tabela que valeu).
//
// Cada tabela tem nome, tipo, vigência, situação, um preço base por produto
// e quantas regras de desconto a proprietária quiser, no formato dela:
//   "a partir de N unidades, desconta X por cento OU X reais no total da linha"
//
// A CONTA NÃO ESTÁ AQUI. Ela está em servicos/regras.js, fora de qualquer
// componente, porque o backend precisa repetir exatamente a mesma lógica.
// Esta tela só junta os campos e chama calcularLinha() e validarRegras().
//
// PREÇO CONGELADO: salvar uma tabela nunca muda pedido que já existe. Cada
// pedido guarda o preço, a tabela e a regra que valeram no dia (isso é
// responsabilidade do backend ao gravar o pedido).
//
// ---------------------------------------------------------------------------
// CONCEITO: rascunho
//
// A tela não edita a tabela que veio do servidor. Ela edita uma CÓPIA (o
// rascunho). Assim dá para comparar as duas e saber se há alteração não
// salva, e "Descartar alterações" é só jogar a cópia fora.
//
// Os números do rascunho ficam como TEXTO, do jeito que a pessoa digitou.
// Converter a cada tecla apagaria o campo quando ela apaga tudo para
// redigitar. A conversão para número acontece só na hora de calcular e salvar.
// ---------------------------------------------------------------------------
import { useState, useEffect } from 'react';

import Layout from '../componentes/Layout.jsx';
import SuperAdminAbas from '../componentes/SuperAdminAbas.jsx';
import Campo from '../componentes/Campo.jsx';
import Etiqueta, { classeDaLinha } from '../componentes/Etiqueta.jsx';
import Icone from '../componentes/Icone.jsx';
import { api } from '../servicos/api.js';
import { dinheiro } from '../servicos/formato.js';
import { dataCurta } from '../servicos/datas.js';
import { calcularLinha, validarRegras } from '../servicos/regras.js';

// --- Conversões entre a tabela do servidor e o rascunho da tela -------------

let contadorDeChaves = 0;
/** Chave para o React distinguir regras novas, que ainda não têm id. */
function novaChave() {
  contadorDeChaves += 1;
  return `nova-${contadorDeChaves}`;
}

/** Tabela do servidor → rascunho (números viram texto). */
function paraRascunho(tabela) {
  return {
    ...tabela,
    // toFixed(2): 79.9 aparece como "79,90", do jeito que preço se escreve.
    precos: tabela.precos.map((item) => ({
      ...item,
      preco: Number.isFinite(item.preco) ? item.preco.toFixed(2) : '',
    })),
    regras: tabela.regras.map((regra) => ({
      ...regra,
      chave: regra.id ?? novaChave(),
      minimo: String(regra.minimo),
      valor: String(regra.valor),
    })),
  };
}

/** Texto digitado → número. Vazio vira NaN, para a validação reclamar. */
function numero(texto) {
  return String(texto).trim() === '' ? NaN : Number(String(texto).replace(',', '.'));
}

/** Rascunho → tabela para salvar e calcular (texto vira número). */
function paraTabela(rascunho) {
  return {
    ...rascunho,
    precos: rascunho.precos.map((item) => ({ ...item, preco: numero(item.preco) })),
    regras: rascunho.regras.map(({ chave, ...regra }) => ({
      ...regra,
      minimo: numero(regra.minimo),
      valor: numero(regra.valor),
    })),
  };
}

/** Tudo que impede salvar, em frases. Lista vazia = pode salvar. */
function validarTabela(tabela) {
  const problemas = [];

  if (!tabela.nome.trim()) problemas.push('Dê um nome à tabela.');
  if (!tabela.inicio) problemas.push('Informe a partir de quando a tabela vale.');
  if (tabela.inicio && tabela.fim && tabela.fim < tabela.inicio) {
    problemas.push('A data de fim está antes da data de início.');
  }

  tabela.precos.forEach((item) => {
    if (!Number.isFinite(item.preco) || item.preco < 0) {
      problemas.push(`Preço de ${item.produto}: informe um valor, zero ou maior.`);
    }
  });

  return [...problemas, ...validarRegras(tabela.regras)];
}

/** "A partir de 50 unidades: 10% de desconto no total da linha". */
function descreverRegra(regra) {
  const desconto =
    regra.tipo === 'percentual'
      ? `${new Intl.NumberFormat('pt-BR').format(regra.valor)}%`
      : dinheiro(regra.valor);
  return `A partir de ${regra.minimo} unidades: ${desconto} de desconto no total da linha`;
}

function vigencia(tabela) {
  return tabela.fim
    ? `${dataCurta(tabela.inicio)} a ${dataCurta(tabela.fim)}`
    : `Desde ${dataCurta(tabela.inicio)}`;
}

// --- A tela ------------------------------------------------------------------

export default function SuperAdminPrecos() {
  const [tabelas, setTabelas] = useState([]);
  const [idSelecionada, setIdSelecionada] = useState(null);
  const [rascunho, setRascunho] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [problemas, setProblemas] = useState([]);
  const [mensagem, setMensagem] = useState('');
  const [salvando, setSalvando] = useState(false);

  // Simulação: "e se alguém pedir N unidades deste produto?"
  const [simCodigo, setSimCodigo] = useState('');
  const [simQuantidade, setSimQuantidade] = useState('60');

  useEffect(() => {
    let cancelado = false;

    async function carregar() {
      try {
        const lista = await api.listarTabelasPreco();
        if (cancelado) return;
        setTabelas(lista);
        if (lista[0]) abrirTabela(lista[0]);
      } catch (problema) {
        if (!cancelado) setErro(problema.message);
      } finally {
        if (!cancelado) setCarregando(false);
      }
    }

    carregar();
    return () => {
      cancelado = true;
    };
  }, []);

  // A tabela como está no servidor, para comparar com o rascunho.
  const original = tabelas.find((tabela) => tabela.id === idSelecionada) ?? null;
  const alterado =
    rascunho !== null &&
    (original === null ||
      JSON.stringify(paraRascunho(original)) !== JSON.stringify(rascunho));

  function abrirTabela(tabela) {
    setIdSelecionada(tabela.id ?? null);
    setRascunho(paraRascunho(tabela));
    setSimCodigo(String(tabela.precos[0]?.codigo ?? ''));
    setProblemas([]);
    setMensagem('');
  }

  /** Pergunta antes de jogar fora o que a pessoa digitou. */
  function podeSairDoRascunho() {
    return !alterado || window.confirm('Esta tabela tem alterações não salvas. Quer descartar?');
  }

  function escolherTabela(tabela) {
    if (tabela.id === idSelecionada || !podeSairDoRascunho()) return;
    abrirTabela(tabela);
  }

  // Nova tabela começa como cópia da aberta: quase sempre a tabela do ano
  // que vem é a deste ano com alguns preços mudados.
  function duplicarTabela() {
    if (!rascunho || !podeSairDoRascunho()) return;
    const base = paraTabela(rascunho);
    const copia = {
      ...base,
      id: undefined,
      nome: `${base.nome} (cópia)`,
      situacao: 'Inativa', // nasce inativa, para não valer sem querer
      regras: base.regras.map(({ id, ...regra }) => regra),
    };
    setIdSelecionada(null);
    setRascunho(paraRascunho(copia));
    setProblemas([]);
    setMensagem('');
  }

  // --- Mudanças no rascunho ---------------------------------------------------
  // Sempre criando objeto novo ({ ...atual }) em vez de mexer no antigo:
  // o React só redesenha quando percebe que o objeto mudou.

  function mudarCampo(campo, valor) {
    setRascunho((atual) => ({ ...atual, [campo]: valor }));
  }

  function mudarPreco(codigo, valor) {
    setRascunho((atual) => ({
      ...atual,
      precos: atual.precos.map((item) => (item.codigo === codigo ? { ...item, preco: valor } : item)),
    }));
  }

  function mudarRegra(chave, campo, valor) {
    setRascunho((atual) => ({
      ...atual,
      regras: atual.regras.map((regra) => (regra.chave === chave ? { ...regra, [campo]: valor } : regra)),
    }));
  }

  function adicionarRegra() {
    setRascunho((atual) => ({
      ...atual,
      regras: [...atual.regras, { chave: novaChave(), minimo: '', tipo: 'percentual', valor: '' }],
    }));
  }

  function removerRegra(chave) {
    setRascunho((atual) => ({
      ...atual,
      regras: atual.regras.filter((regra) => regra.chave !== chave),
    }));
  }

  async function salvar() {
    const tabela = paraTabela(rascunho);
    const encontrados = validarTabela(tabela);
    setProblemas(encontrados);
    setMensagem('');
    if (encontrados.length > 0) return;

    // Regras gravadas em ordem de quantidade: fica mais fácil de ler depois.
    tabela.regras.sort((a, b) => a.minimo - b.minimo);

    setSalvando(true);
    try {
      const salva = await api.salvarTabelaPreco(tabela);
      setTabelas((lista) =>
        lista.some((item) => item.id === salva.id)
          ? lista.map((item) => (item.id === salva.id ? salva : item))
          : [...lista, salva],
      );
      setIdSelecionada(salva.id);
      setRascunho(paraRascunho(salva));
      setMensagem('Tabela salva. Pedidos que já existem continuam com o preço de antes.');
    } catch (problema) {
      setProblemas([problema.message]);
    } finally {
      setSalvando(false);
    }
  }

  // --- Simulação ----------------------------------------------------------------
  // Usa o que está na tela, mesmo antes de salvar: é para testar a regra.
  let simulacao = null;
  if (rascunho) {
    const tabela = paraTabela(rascunho);
    const item = tabela.precos.find((p) => String(p.codigo) === simCodigo);
    const quantidade = numero(simQuantidade);
    const regrasComProblema = validarRegras(tabela.regras).length > 0;

    if (!item) {
      simulacao = { aviso: 'Escolha um produto.' };
    } else if (!Number.isInteger(quantidade) || quantidade < 1) {
      simulacao = { aviso: 'Digite uma quantidade inteira, de 1 para cima.' };
    } else if (!Number.isFinite(item.preco) || item.preco < 0) {
      simulacao = { aviso: `Preencha o preço de ${item.produto} para simular.` };
    } else if (regrasComProblema) {
      simulacao = { aviso: 'Corrija as regras de desconto acima para simular.' };
    } else {
      simulacao = {
        preco: item.preco,
        quantidade,
        ...calcularLinha({ precoUnitario: item.preco, quantidade, regras: tabela.regras }),
      };
    }
  }

  return (
    <Layout>
      <SuperAdminAbas subtitulo="Preços de atacado e varejo e as regras de desconto por quantidade">
        <button
          type="button"
          className="botao botao--contorno botao--grande"
          onClick={duplicarTabela}
          disabled={!rascunho}
        >
          <Icone nome="mais" espessura={2.5} />
          Nova tabela a partir desta
        </button>
      </SuperAdminAbas>

      {erro && <p className="entrar__erro" role="alert">{erro}</p>}
      {carregando && <p className="texto-suave">Carregando as tabelas de preço...</p>}

      {!carregando && !erro && (
        <div className="colunas">
          {/* ---------------- Lista de tabelas ---------------- */}
          <section className="cartao precos__lista" aria-label="Tabelas de preço">
            {tabelas.length === 0 ? (
              <p className="cartao__rodape" style={{ borderTop: 0 }}>
                Nenhuma tabela cadastrada ainda.
              </p>
            ) : (
              <ul className="lista">
                {tabelas.map((tabela) => (
                  <li
                    key={tabela.id}
                    className={classeDaLinha(tabela.situacao, { selecionada: tabela.id === idSelecionada })}
                    style={{ borderBottom: '1px solid var(--linha-tabela)' }}
                  >
                    <button
                      type="button"
                      className="lista__botao"
                      aria-pressed={tabela.id === idSelecionada}
                      onClick={() => escolherTabela(tabela)}
                    >
                      <span className="lista__principal">
                        <span className="lista__titulo">{tabela.nome}</span>
                        <span className="lista__detalhe">
                          {tabela.tipo} · {vigencia(tabela)}
                        </span>
                      </span>
                      <Etiqueta texto={tabela.situacao} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* ---------------- Editor da tabela aberta ---------------- */}
          {rascunho && (
            <section className="cartao precos__editor" aria-label="Tabela aberta">
              <div className="cartao__cabecalho">
                <h2>{idSelecionada ? rascunho.nome || 'Tabela sem nome' : 'Nova tabela (ainda não salva)'}</h2>
                {alterado && <Etiqueta texto="Alterações não salvas" tom="amarelo" />}
              </div>

              <div className="precos__secao">
                <div className="aviso aviso--info">
                  <Icone nome="info" />
                  <p className="aviso__texto">
                    Mudar esta tabela não muda pedidos que já existem. Cada pedido guarda o preço
                    e o desconto que valeram no dia em que foi feito.
                  </p>
                </div>

                <div className="campos">
                  <Campo id="tabela-nome" rotulo="Nome da tabela" obrigatorio largura="largo">
                    <input
                      id="tabela-nome"
                      className="entrada"
                      value={rascunho.nome}
                      onChange={(evento) => mudarCampo('nome', evento.target.value)}
                    />
                  </Campo>
                  <Campo id="tabela-tipo" rotulo="Tipo" largura="estreito">
                    <select
                      id="tabela-tipo"
                      className="selecao"
                      value={rascunho.tipo}
                      onChange={(evento) => mudarCampo('tipo', evento.target.value)}
                    >
                      <option>Atacado</option>
                      <option>Varejo</option>
                    </select>
                  </Campo>
                  <Campo id="tabela-situacao" rotulo="Situação" largura="estreito">
                    <select
                      id="tabela-situacao"
                      className="selecao"
                      value={rascunho.situacao}
                      onChange={(evento) => mudarCampo('situacao', evento.target.value)}
                    >
                      <option>Ativa</option>
                      <option>Inativa</option>
                    </select>
                  </Campo>
                </div>

                <div className="campos">
                  <Campo id="tabela-inicio" rotulo="Vale a partir de" obrigatorio>
                    <input
                      id="tabela-inicio"
                      className="entrada"
                      type="date"
                      value={rascunho.inicio}
                      onChange={(evento) => mudarCampo('inicio', evento.target.value)}
                    />
                  </Campo>
                  <Campo id="tabela-fim" rotulo="Vale até" ajuda="Deixe vazio se ainda não tem data para acabar.">
                    <input
                      id="tabela-fim"
                      className="entrada"
                      type="date"
                      value={rascunho.fim ?? ''}
                      onChange={(evento) => mudarCampo('fim', evento.target.value)}
                    />
                  </Campo>
                </div>
              </div>

              {/* --- Preço base por produto --- */}
              <div className="precos__secao" style={{ paddingLeft: 0, paddingRight: 0 }}>
                <h3 style={{ padding: '0 24px' }}>Preço base de cada produto</h3>
                <div className="rolagem">
                  <table className="tabela">
                    <thead>
                      <tr>
                        <th scope="col">Produto</th>
                        <th scope="col" className="alinhar-direita">Preço por unidade (R$)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rascunho.precos.map((item) => (
                        <tr key={item.codigo}>
                          <td style={{ verticalAlign: 'middle' }}>{item.produto}</td>
                          <td className="alinhar-direita">
                            <input
                              className="entrada entrada--preco numero"
                              type="number"
                              inputMode="decimal"
                              min="0"
                              step="0.01"
                              aria-label={`Preço de ${item.produto}, em reais`}
                              value={item.preco}
                              onChange={(evento) => mudarPreco(item.codigo, evento.target.value)}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* --- Regras de desconto --- */}
              <div className="precos__secao">
                <div>
                  <h3>Descontos por quantidade</h3>
                  <p className="texto-apoio" style={{ marginTop: '6px' }}>
                    Quando mais de uma regra serve, vale a de maior quantidade. Com regras de 10, 50
                    e 100 unidades, um pedido de 60 usa a de 50. Desconto em reais nunca passa do
                    valor da linha.
                  </p>
                </div>

                {rascunho.regras.length === 0 && (
                  <p className="texto-suave">Esta tabela ainda não tem desconto por quantidade.</p>
                )}

                {rascunho.regras.map((regra, posicao) => (
                  <div key={regra.chave} className="regra" role="group" aria-label={`Regra ${posicao + 1}`}>
                    <label htmlFor={`minimo-${regra.chave}`}>A partir de</label>
                    <input
                      id={`minimo-${regra.chave}`}
                      className="entrada numero"
                      type="number"
                      inputMode="numeric"
                      min="1"
                      step="1"
                      value={regra.minimo}
                      onChange={(evento) => mudarRegra(regra.chave, 'minimo', evento.target.value)}
                    />
                    <span>unidades, desconta</span>
                    <input
                      className="entrada numero"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      aria-label={`Valor do desconto da regra ${posicao + 1}`}
                      value={regra.valor}
                      onChange={(evento) => mudarRegra(regra.chave, 'valor', evento.target.value)}
                    />
                    <select
                      className="selecao"
                      aria-label={`Tipo do desconto da regra ${posicao + 1}`}
                      value={regra.tipo}
                      onChange={(evento) => mudarRegra(regra.chave, 'tipo', evento.target.value)}
                    >
                      <option value="percentual">por cento</option>
                      <option value="reais">reais</option>
                    </select>
                    <span>no total da linha</span>
                    <button
                      type="button"
                      className="botao botao--icone regra__remover"
                      aria-label={`Remover regra ${posicao + 1}`}
                      onClick={() => removerRegra(regra.chave)}
                    >
                      <Icone nome="lixeira" tamanho={20} />
                    </button>
                  </div>
                ))}

                <div>
                  <button type="button" className="botao botao--contorno" onClick={adicionarRegra}>
                    <Icone nome="mais" espessura={2.5} />
                    Adicionar regra de desconto
                  </button>
                </div>
              </div>

              {/* --- Simulação --- */}
              <div className="precos__secao">
                <div>
                  <h3>Simular um pedido</h3>
                  <p className="texto-apoio" style={{ marginTop: '6px' }}>
                    Usa os preços e as regras que estão na tela, mesmo antes de salvar.
                  </p>
                </div>

                <div className="simulacao">
                  <div className="simulacao__campos">
                    <Campo id="sim-produto" rotulo="Produto">
                      <select
                        id="sim-produto"
                        className="selecao"
                        value={simCodigo}
                        onChange={(evento) => setSimCodigo(evento.target.value)}
                      >
                        {rascunho.precos.map((item) => (
                          <option key={item.codigo} value={String(item.codigo)}>
                            {item.produto}
                          </option>
                        ))}
                      </select>
                    </Campo>
                    <Campo id="sim-quantidade" rotulo="Quantidade">
                      <input
                        id="sim-quantidade"
                        className="entrada numero"
                        type="number"
                        inputMode="numeric"
                        min="1"
                        step="1"
                        value={simQuantidade}
                        onChange={(evento) => setSimQuantidade(evento.target.value)}
                      />
                    </Campo>
                  </div>

                  {/* aria-live: o leitor de tela lê o resultado novo sozinho. */}
                  <div className="simulacao__resultado" aria-live="polite">
                    {simulacao?.aviso ? (
                      <p>{simulacao.aviso}</p>
                    ) : (
                      simulacao && (
                        <>
                          <p style={{ fontWeight: 600, marginBottom: '14px' }}>
                            {simulacao.regra
                              ? descreverRegra(simulacao.regra)
                              : 'Nenhuma regra serve para esta quantidade: sem desconto.'}
                          </p>
                          <dl className="totais">
                            <dt>
                              {simulacao.quantidade} × {dinheiro(simulacao.preco)}
                            </dt>
                            <dd className="numero">{dinheiro(simulacao.subtotal)}</dd>
                            <dt>Desconto</dt>
                            <dd className="numero">− {dinheiro(simulacao.desconto)}</dd>
                            <dt className="totais__linha-final">Total da linha</dt>
                            <dd className="totais__linha-final numero">{dinheiro(simulacao.total)}</dd>
                          </dl>
                          {simulacao.limitado && (
                            <p className="texto-apoio" style={{ marginTop: '12px', color: 'var(--amarelo-texto)' }}>
                              O desconto em reais era maior que a linha e foi limitado ao valor dela,
                              para o total não ficar negativo.
                            </p>
                          )}
                        </>
                      )
                    )}
                  </div>
                </div>
              </div>

              {/* --- Problemas e ações --- */}
              {problemas.length > 0 && (
                <div className="entrar__erro" role="alert" style={{ margin: '0 24px' }}>
                  <p style={{ fontWeight: 600 }}>Antes de salvar, corrija:</p>
                  <ul style={{ margin: '8px 0 0', paddingLeft: '22px' }}>
                    {problemas.map((problema) => (
                      <li key={problema}>{problema}</li>
                    ))}
                  </ul>
                </div>
              )}
              {mensagem && (
                <p className="aviso aviso--info" role="status" style={{ margin: '0 24px' }}>
                  {mensagem}
                </p>
              )}

              <div className="acoes">
                <button
                  type="button"
                  className="botao botao--grande"
                  disabled={!alterado || salvando}
                  onClick={() => (original ? abrirTabela(original) : tabelas[0] && abrirTabela(tabelas[0]))}
                >
                  Descartar alterações
                </button>
                <button
                  type="button"
                  className="botao botao--primario"
                  disabled={!alterado || salvando}
                  onClick={salvar}
                >
                  {salvando ? 'Salvando...' : 'Salvar tabela'}
                </button>
              </div>
            </section>
          )}
        </div>
      )}
    </Layout>
  );
}
