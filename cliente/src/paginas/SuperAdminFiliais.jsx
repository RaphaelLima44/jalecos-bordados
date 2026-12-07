// Área da proprietária, aba Filiais e almoxarifados.  Rota: /super-admin/filiais
// Requisitos: RF-02 (só administrador), RF-11 (cadastrar unidades, como
// fábrica, lojas e site, e seus almoxarifados, dizendo se o armazém é
// próprio, externo ou de filial).
//
// Cada unidade é um cartão com a lista dos almoxarifados dela. Criar e
// editar acontecem numa janela (pop-up), como nas janelas do pedido.
import { useState, useEffect } from 'react';

import Layout from '../componentes/Layout.jsx';
import SuperAdminAbas from '../componentes/SuperAdminAbas.jsx';
import Janela from '../componentes/Janela.jsx';
import Campo from '../componentes/Campo.jsx';
import Etiqueta from '../componentes/Etiqueta.jsx';
import Icone from '../componentes/Icone.jsx';
import { api } from '../servicos/api.js';

const TIPOS_DE_UNIDADE = ['Loja', 'Fábrica', 'Site'];
const TIPOS_DE_ALMOXARIFADO = [
  { valor: 'Próprio', explicacao: 'Espaço da própria unidade.' },
  { valor: 'Externo', explicacao: 'Espaço de terceiros, alugado ou emprestado.' },
  { valor: 'De filial', explicacao: 'Guardado dentro de outra unidade da empresa.' },
];

const UNIDADE_VAZIA = { nome: '', tipo: 'Loja', cidade: '', ativa: true };
const ALMOXARIFADO_VAZIO = { nome: '', descricao: '', tipo: 'Próprio' };

export default function SuperAdminFiliais() {
  const [unidades, setUnidades] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  // Qual janela está aberta. null = nenhuma.
  //   { tipo: 'unidade', dados }                      criar ou editar unidade
  //   { tipo: 'almoxarifado', idUnidade, dados }      criar ou editar almoxarifado
  const [janela, setJanela] = useState(null);
  const [problema, setProblema] = useState('');
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    let cancelado = false;

    api
      .listarUnidades()
      .then((lista) => !cancelado && setUnidades(lista))
      .catch((falha) => !cancelado && setErro(falha.message))
      .finally(() => !cancelado && setCarregando(false));

    return () => {
      cancelado = true;
    };
  }, []);

  function abrirJanela(dadosDaJanela) {
    setProblema('');
    setJanela(dadosDaJanela);
  }

  function mudarDado(campo, valor) {
    setJanela((atual) => ({ ...atual, dados: { ...atual.dados, [campo]: valor } }));
  }

  async function salvar(evento) {
    evento.preventDefault();
    const { dados } = janela;

    if (!dados.nome.trim()) {
      setProblema('Dê um nome antes de salvar.');
      return;
    }

    setSalvando(true);
    setProblema('');
    try {
      if (janela.tipo === 'unidade') {
        const salva = await api.salvarUnidade(dados);
        setUnidades((lista) =>
          lista.some((u) => u.id === salva.id)
            ? lista.map((u) => (u.id === salva.id ? salva : u))
            : [...lista, salva],
        );
      } else {
        const salvo = await api.salvarAlmoxarifado(janela.idUnidade, dados);
        setUnidades((lista) =>
          lista.map((unidade) => {
            if (unidade.id !== janela.idUnidade) return unidade;
            const jaExiste = unidade.almoxarifados.some((a) => a.id === salvo.id);
            return {
              ...unidade,
              almoxarifados: jaExiste
                ? unidade.almoxarifados.map((a) => (a.id === salvo.id ? salvo : a))
                : [...unidade.almoxarifados, salvo],
            };
          }),
        );
      }
      setJanela(null);
    } catch (falha) {
      setProblema(falha.message);
    } finally {
      setSalvando(false);
    }
  }

  const totalDeAlmoxarifados = unidades.reduce((soma, u) => soma + u.almoxarifados.length, 0);

  return (
    <Layout>
      <SuperAdminAbas
        subtitulo={
          carregando ? undefined : `${unidades.length} unidades e ${totalDeAlmoxarifados} almoxarifados`
        }
      >
        <button
          type="button"
          className="botao botao--primario"
          onClick={() => abrirJanela({ tipo: 'unidade', dados: { ...UNIDADE_VAZIA } })}
        >
          <Icone nome="mais" espessura={2.5} />
          Nova unidade
        </button>
      </SuperAdminAbas>

      {erro && <p className="entrar__erro" role="alert">{erro}</p>}
      {carregando && <p className="texto-suave">Carregando as unidades...</p>}

      {!carregando && !erro && unidades.length === 0 && (
        <p className="texto-suave">Nenhuma unidade cadastrada ainda.</p>
      )}

      {unidades.map((unidade) => (
        <section key={unidade.id} className="cartao" aria-label={unidade.nome}>
          <div className="cartao__cabecalho">
            <div>
              <div className="unidade__titulo">
                <h2>{unidade.nome}</h2>
                <span className="marca-tipo">{unidade.tipo}</span>
                <Etiqueta texto={unidade.ativa ? 'Ativa' : 'Inativa'} />
              </div>
              {unidade.cidade && (
                <p className="texto-apoio" style={{ marginTop: '4px' }}>{unidade.cidade}</p>
              )}
            </div>
            <div className="unidade__acoes">
              <button
                type="button"
                className="botao botao--pequeno"
                onClick={() =>
                  abrirJanela({
                    tipo: 'unidade',
                    dados: { id: unidade.id, nome: unidade.nome, tipo: unidade.tipo, cidade: unidade.cidade, ativa: unidade.ativa },
                  })
                }
              >
                Editar unidade
              </button>
              <button
                type="button"
                className="botao botao--contorno botao--pequeno"
                onClick={() =>
                  abrirJanela({ tipo: 'almoxarifado', idUnidade: unidade.id, dados: { ...ALMOXARIFADO_VAZIO } })
                }
              >
                <Icone nome="mais" espessura={2.5} tamanho={20} />
                Novo almoxarifado
              </button>
            </div>
          </div>

          {unidade.almoxarifados.length === 0 ? (
            <p className="cartao__rodape" style={{ borderTop: 0 }}>
              Esta unidade ainda não tem almoxarifado.
            </p>
          ) : (
            <div className="rolagem">
              <table className="tabela" style={{ minWidth: '560px' }}>
                <thead>
                  <tr>
                    {/* Larguras fixas: as colunas ficam alinhadas de um cartão para o outro. */}
                    <th scope="col" style={{ width: '32%' }}>Almoxarifado</th>
                    <th scope="col" style={{ width: '36%' }}>Descrição</th>
                    <th scope="col" style={{ width: '18%' }}>Tipo</th>
                    <th scope="col">
                      <span className="sr-only">Ações</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {unidade.almoxarifados.map((almoxarifado) => (
                    <tr key={almoxarifado.id}>
                      <td className="destaque" style={{ verticalAlign: 'middle' }}>{almoxarifado.nome}</td>
                      <td style={{ verticalAlign: 'middle' }}>{almoxarifado.descricao || '—'}</td>
                      <td style={{ verticalAlign: 'middle' }}>
                        <span className="marca-tipo">{almoxarifado.tipo}</span>
                      </td>
                      <td className="alinhar-direita">
                        <button
                          type="button"
                          className="botao botao--pequeno"
                          aria-label={`Editar ${almoxarifado.nome}`}
                          onClick={() =>
                            abrirJanela({ tipo: 'almoxarifado', idUnidade: unidade.id, dados: { ...almoxarifado } })
                          }
                        >
                          Editar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ))}

      {/* ---------------- Janela de unidade ---------------- */}
      {janela?.tipo === 'unidade' && (
        <Janela
          titulo={janela.dados.id ? `Editar ${janela.dados.nome}` : 'Nova unidade'}
          aoFechar={() => setJanela(null)}
        >
          <form className="formulario-coluna" onSubmit={salvar}>
            <Campo id="unidade-nome" rotulo="Nome da unidade" obrigatorio>
              <input
                id="unidade-nome"
                className="entrada"
                placeholder="Ex.: Loja 35"
                value={janela.dados.nome}
                onChange={(evento) => mudarDado('nome', evento.target.value)}
              />
            </Campo>
            <Campo id="unidade-tipo" rotulo="Tipo">
              <select
                id="unidade-tipo"
                className="selecao"
                value={janela.dados.tipo}
                onChange={(evento) => mudarDado('tipo', evento.target.value)}
              >
                {TIPOS_DE_UNIDADE.map((tipo) => (
                  <option key={tipo}>{tipo}</option>
                ))}
              </select>
            </Campo>
            <Campo id="unidade-cidade" rotulo="Cidade">
              <input
                id="unidade-cidade"
                className="entrada"
                value={janela.dados.cidade}
                onChange={(evento) => mudarDado('cidade', evento.target.value)}
              />
            </Campo>
            <label className="marcador" htmlFor="unidade-ativa">
              <input
                id="unidade-ativa"
                type="checkbox"
                checked={janela.dados.ativa}
                onChange={(evento) => mudarDado('ativa', evento.target.checked)}
              />
              <span>
                Unidade ativa
                <span className="texto-apoio" style={{ display: 'block' }}>
                  Desmarque se a unidade fechou. O histórico dela continua guardado.
                </span>
              </span>
            </label>

            {problema && <p className="entrar__erro" role="alert">{problema}</p>}

            <div className="acoes" style={{ padding: 0 }}>
              <button type="button" className="botao botao--grande" onClick={() => setJanela(null)}>
                Cancelar
              </button>
              <button type="submit" className="botao botao--primario" disabled={salvando}>
                {salvando ? 'Salvando...' : 'Salvar unidade'}
              </button>
            </div>
          </form>
        </Janela>
      )}

      {/* ---------------- Janela de almoxarifado ---------------- */}
      {janela?.tipo === 'almoxarifado' && (
        <Janela
          titulo={janela.dados.id ? `Editar ${janela.dados.nome}` : 'Novo almoxarifado'}
          aoFechar={() => setJanela(null)}
        >
          <form className="formulario-coluna" onSubmit={salvar}>
            <p className="texto-suave">
              Unidade: <strong>{unidades.find((u) => u.id === janela.idUnidade)?.nome}</strong>
            </p>
            <Campo id="almox-nome" rotulo="Nome do almoxarifado" obrigatorio>
              <input
                id="almox-nome"
                className="entrada"
                placeholder="Ex.: Depósito da fábrica"
                value={janela.dados.nome}
                onChange={(evento) => mudarDado('nome', evento.target.value)}
              />
            </Campo>
            <Campo id="almox-descricao" rotulo="Onde fica" ajuda="Sala, galpão ou endereço. Ajuda quem vai buscar a peça.">
              <input
                id="almox-descricao"
                className="entrada"
                value={janela.dados.descricao}
                onChange={(evento) => mudarDado('descricao', evento.target.value)}
              />
            </Campo>

            {/* Três opções à vista, cada uma com explicação, em vez de um
                seletor fechado: quem tem pouca familiaridade vê tudo de uma vez. */}
            <fieldset style={{ border: 0, margin: 0, padding: 0 }}>
              <legend className="campo__rotulo" style={{ marginBottom: '10px' }}>
                De quem é o espaço
              </legend>
              <div className="formulario-coluna" style={{ gap: '6px' }}>
                {TIPOS_DE_ALMOXARIFADO.map((tipo) => (
                  <label key={tipo.valor} className="marcador" htmlFor={`almox-tipo-${tipo.valor}`}>
                    <input
                      id={`almox-tipo-${tipo.valor}`}
                      type="radio"
                      name="almox-tipo"
                      value={tipo.valor}
                      checked={janela.dados.tipo === tipo.valor}
                      onChange={() => mudarDado('tipo', tipo.valor)}
                    />
                    <span>
                      {tipo.valor}
                      <span className="texto-apoio" style={{ display: 'block' }}>{tipo.explicacao}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            {problema && <p className="entrar__erro" role="alert">{problema}</p>}

            <div className="acoes" style={{ padding: 0 }}>
              <button type="button" className="botao botao--grande" onClick={() => setJanela(null)}>
                Cancelar
              </button>
              <button type="submit" className="botao botao--primario" disabled={salvando}>
                {salvando ? 'Salvando...' : 'Salvar almoxarifado'}
              </button>
            </div>
          </form>
        </Janela>
      )}
    </Layout>
  );
}
