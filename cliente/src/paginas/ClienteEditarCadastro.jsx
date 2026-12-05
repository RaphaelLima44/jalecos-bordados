// Edição de cliente. Rota: /clientes/:id/editar
// Requisitos: RF-03, RF-04 (atualização de dados cadastrais e telefones)
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import Layout from '../componentes/Layout.jsx';
import Campo from '../componentes/Campo.jsx';
import Icone from '../componentes/Icone.jsx';
import { api } from '../servicos/api.js';
import { buscarCep } from '../servicos/cep.js';
import {
  apenasDigitos,
  mascaraCep,
  mascaraCnpj,
  mascaraCpf,
  mascaraTelefone,
  validarCliente,
} from '../servicos/validacao.js';

const MUNICIPIOS_PADRAO = ['Belo Horizonte', 'Contagem', 'Betim', 'Nova Lima', 'Ribeirão das Neves'];
const UFS_PADRAO = ['MG', 'SP', 'RJ', 'ES'];

export default function ClienteEditarCadastro() {
  const { id } = useParams();
  const navegar = useNavigate();

  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [erros, setErros] = useState({});
  const [sucesso, setSucesso] = useState('');

  const [dados, setDados] = useState({
    pessoa: 'fisica',
    tipoCliente: 'Consumidor final',
    nome: '',
    cpf: '',
    sexo: 'Não informar',
    razaoSocial: '',
    nomeFantasia: '',
    cnpj: '',
    email: '',
    responsavel: '',
    cep: '',
    logradouro: '',
    numero: '',
    complemento: '',
    bairro: '',
    municipio: 'Belo Horizonte',
    uf: 'MG',
    ativo: true,
    observacoes: '',
  });

  const [telefones, setTelefones] = useState([]);

  const ehFisica = dados.pessoa === 'fisica';

  const opcoesMunicipio = MUNICIPIOS_PADRAO.includes(dados.municipio)
    ? MUNICIPIOS_PADRAO
    : [...MUNICIPIOS_PADRAO, dados.municipio];

  const opcoesUf = UFS_PADRAO.includes(dados.uf)
    ? UFS_PADRAO
    : [...UFS_PADRAO, dados.uf];

  useEffect(() => {
    async function carregarCliente() {
      try {
        const cliente = await api.buscarClientePorId(id);

        setDados({
          pessoa: cliente.pessoa ?? 'fisica',
          tipoCliente: cliente.tipoCliente ?? 'Consumidor final',
          nome: cliente.nome ?? '',
          cpf: mascaraCpf(cliente.cpf ?? ''),
          sexo: cliente.sexo ?? 'Não informar',
          razaoSocial: cliente.razaoSocial ?? '',
          nomeFantasia: cliente.nomeFantasia ?? '',
          cnpj: mascaraCnpj(cliente.cnpj ?? ''),
          email: cliente.email ?? '',
          responsavel: cliente.responsavel ?? '',
          cep: mascaraCep(cliente.cep ?? ''),
          logradouro: cliente.logradouro ?? '',
          numero: cliente.numero ?? '',
          complemento: cliente.complemento ?? '',
          bairro: cliente.bairro ?? '',
          municipio: cliente.municipio ?? 'Belo Horizonte',
          uf: cliente.uf ?? 'MG',
          ativo: cliente.ativo ?? true,
          observacoes: cliente.observacoes ?? '',
        });

        setTelefones(
          cliente.telefones?.length
            ? cliente.telefones.map((t) => ({ ...t, numero: mascaraTelefone(t.numero) }))
            : [{ id: Date.now(), tipo: 'WhatsApp', numero: '' }],
        );
      } catch (problema) {
        setErros({ geral: problema.message });
      } finally {
        setCarregando(false);
      }
    }

    carregarCliente();
  }, [id]);

  function atualizarCampo(campo, valor) {
    setDados((anterior) => ({ ...anterior, [campo]: valor }));
    if (erros[campo]) {
      setErros((anterior) => ({ ...anterior, [campo]: '' }));
    }
  }

  async function consultarCep() {
    setErros((anterior) => ({ ...anterior, cep: '' }));
    setBuscandoCep(true);

    try {
      const endereco = await buscarCep(dados.cep);
      setDados((anterior) => ({
        ...anterior,
        cep: mascaraCep(endereco.cep),
        logradouro: endereco.logradouro || anterior.logradouro,
        bairro: endereco.bairro || anterior.bairro,
        municipio: endereco.municipio || anterior.municipio,
        uf: endereco.uf || anterior.uf,
      }));
    } catch (problema) {
      setErros((anterior) => ({ ...anterior, cep: problema.message }));
    } finally {
      setBuscandoCep(false);
    }
  }

  function adicionarTelefone() {
    setTelefones([...telefones, { id: Date.now(), tipo: 'Celular', numero: '', novo: true }]);
  }

  function removerTelefone(idTelefone) {
    setTelefones(telefones.filter((telefone) => telefone.id !== idTelefone));
  }

  function alterarTelefone(idTelefone, campo, valor) {
    const valorFormatado = campo === 'numero' ? mascaraTelefone(valor) : valor;
    setTelefones(
      telefones.map((telefone) =>
        telefone.id === idTelefone ? { ...telefone, [campo]: valorFormatado } : telefone,
      ),
    );
    if (erros.telefones) {
      setErros((anterior) => ({ ...anterior, telefones: '' }));
    }
  }

  async function salvar(evento) {
    evento.preventDefault();
    setSucesso('');

    const errosEncontrados = validarCliente(dados, telefones);
    if (Object.keys(errosEncontrados).length > 0) {
      setErros(errosEncontrados);
      return;
    }

    const telefonesValidos = telefones.filter((t) => apenasDigitos(t.numero).length > 0);
    setSalvando(true);

    try {
      await api.atualizarCliente(id, { ...dados, telefones: telefonesValidos });
      setSucesso('Alterações salvas com sucesso!');
      setTimeout(() => {
        navegar('/clientes');
      }, 1200);
    } catch (problema) {
      setErros({ geral: problema.message });
    } finally {
      setSalvando(false);
    }
  }

  if (carregando) {
    return (
      <Layout>
        <p>Carregando dados do cliente...</p>
      </Layout>
    );
  }

  const temErros = Object.values(erros).some(Boolean);

  return (
    <Layout>
      <div>
        <Link to="/clientes" className="voltar">
          <Icone nome="voltar" tamanho={20} espessura={2.5} />
          Voltar para a lista de clientes
        </Link>
        <h1 style={{ marginTop: '4px' }}>Editar cliente</h1>
        <p className="cabecalho-pagina__subtitulo">
          Altere as informações desejadas e clique em salvar alterações.
        </p>
      </div>

      <form onSubmit={salvar} style={{ display: 'contents' }}>
        {/* --- 1. Tipo --- */}
        <section className="cartao cartao--preenchido">
          <h2 className="cartao__titulo">1. Tipo de cadastro</h2>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '24px', alignItems: 'flex-start' }}>
            <div style={{ flex: '1 1 320px', minWidth: '280px' }}>
              <span className="campo__rotulo" style={{ display: 'block', marginBottom: '10px' }}>
                Esta pessoa é
              </span>
              <div className="escolha" role="group" aria-label="Tipo de pessoa">
                <button
                  type="button"
                  className="escolha__botao"
                  aria-pressed={ehFisica}
                  onClick={() => {
                    setErros({});
                    atualizarCampo('pessoa', 'fisica');
                  }}
                >
                  Pessoa física
                </button>
                <button
                  type="button"
                  className="escolha__botao"
                  aria-pressed={!ehFisica}
                  onClick={() => {
                    setErros({});
                    atualizarCampo('pessoa', 'juridica');
                  }}
                >
                  Pessoa jurídica
                </button>
              </div>
            </div>

            <Campo
              id="tipo-cliente"
              rotulo="Tipo de cliente"
              obrigatorio
              ajuda="Define qual tabela de preço vem marcada no pedido."
            >
              <select
                id="tipo-cliente"
                className="selecao"
                value={dados.tipoCliente}
                onChange={(e) => atualizarCampo('tipoCliente', e.target.value)}
              >
                <option>Consumidor final</option>
                <option>Turma de formandos</option>
                <option>Hospital</option>
                <option>Clínica</option>
                <option>Outro</option>
              </select>
            </Campo>
          </div>
        </section>

        {/* --- 2. Identificação --- */}
        <section className="cartao cartao--preenchido">
          <h2 className="cartao__titulo">2. Identificação</h2>

          {ehFisica ? (
            <div className="campos">
              <Campo id="nome-pf" rotulo="Nome completo" obrigatorio largura="largo" ajuda={erros.nome}>
                <input
                  id="nome-pf"
                  className="entrada"
                  type="text"
                  value={dados.nome}
                  onChange={(e) => atualizarCampo('nome', e.target.value)}
                />
              </Campo>
              <Campo id="cpf" rotulo="CPF" ajuda={erros.cpf}>
                <input
                  id="cpf"
                  className="entrada"
                  type="text"
                  inputMode="numeric"
                  placeholder="000.000.000-00"
                  value={dados.cpf}
                  onChange={(e) => atualizarCampo('cpf', mascaraCpf(e.target.value))}
                />
              </Campo>
              <Campo id="sexo" rotulo="Sexo" largura="estreito">
                <select
                  id="sexo"
                  className="selecao"
                  value={dados.sexo}
                  onChange={(e) => atualizarCampo('sexo', e.target.value)}
                >
                  <option>Não informar</option>
                  <option>Feminino</option>
                  <option>Masculino</option>
                  <option>Outro</option>
                </select>
              </Campo>
            </div>
          ) : (
            <div className="campos">
              <Campo
                id="razao"
                rotulo="Razão social"
                obrigatorio
                largura="largo"
                ajuda={erros.razaoSocial}
              >
                <input
                  id="razao"
                  className="entrada"
                  type="text"
                  value={dados.razaoSocial}
                  onChange={(e) => atualizarCampo('razaoSocial', e.target.value)}
                />
              </Campo>
              <Campo id="fantasia" rotulo="Nome fantasia">
                <input
                  id="fantasia"
                  className="entrada"
                  type="text"
                  value={dados.nomeFantasia}
                  onChange={(e) => atualizarCampo('nomeFantasia', e.target.value)}
                />
              </Campo>
              <Campo id="cnpj" rotulo="CNPJ" ajuda={erros.cnpj}>
                <input
                  id="cnpj"
                  className="entrada"
                  type="text"
                  inputMode="numeric"
                  placeholder="00.000.000/0000-00"
                  value={dados.cnpj}
                  onChange={(e) => atualizarCampo('cnpj', mascaraCnpj(e.target.value))}
                />
              </Campo>
            </div>
          )}
        </section>

        {/* --- 3. Contato --- */}
        <section className="cartao cartao--preenchido">
          <h2 style={{ marginBottom: '6px' }}>3. Contato</h2>
          <p className="texto-suave" style={{ marginBottom: '20px', fontSize: 'var(--texto-rotulo)' }}>
            Pode cadastrar mais de um telefone. O marcado como WhatsApp é o que recebe o aviso de
            pedido pronto.
          </p>

          <div className="campos" style={{ marginBottom: '20px' }}>
            <Campo id="email" rotulo="E-mail" largura="largo">
              <input
                id="email"
                className="entrada"
                type="email"
                value={dados.email}
                onChange={(e) => atualizarCampo('email', e.target.value)}
              />
            </Campo>
            <Campo id="responsavel-cli" rotulo="Pessoa de contato">
              <input
                id="responsavel-cli"
                className="entrada"
                type="text"
                value={dados.responsavel}
                onChange={(e) => atualizarCampo('responsavel', e.target.value)}
              />
            </Campo>
          </div>

          <fieldset style={{ margin: 0, padding: 0, border: 0 }}>
            <legend className="campo__rotulo" style={{ padding: '0 0 10px' }}>
              Telefones <span className="campo__obrigatorio">(pelo menos um)</span>
            </legend>

            {erros.telefones && (
              <p className="entrar__erro" style={{ marginBottom: '12px' }}>
                {erros.telefones}
              </p>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {telefones.map((telefone, posicao) => (
                <div
                  key={telefone.id}
                  style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'flex-end' }}
                >
                  <Campo id={`tel-tipo-${telefone.id}`} rotulo="Tipo" largura="estreito">
                    <select
                      id={`tel-tipo-${telefone.id}`}
                      className="selecao"
                      value={telefone.tipo}
                      onChange={(e) => alterarTelefone(telefone.id, 'tipo', e.target.value)}
                    >
                      <option>WhatsApp</option>
                      <option>Celular</option>
                      <option>Fixo</option>
                    </select>
                  </Campo>

                  <Campo id={`tel-num-${telefone.id}`} rotulo="Número" largura="largo">
                    <input
                      id={`tel-num-${telefone.id}`}
                      className="entrada"
                      type="tel"
                      placeholder="(31) 00000-0000"
                      value={telefone.numero}
                      onChange={(e) => alterarTelefone(telefone.id, 'numero', e.target.value)}
                    />
                  </Campo>

                  <button
                    type="button"
                    className="botao botao--icone"
                    style={{ minHeight: 'var(--alvo)', minWidth: 'var(--alvo)' }}
                    aria-label={`Remover telefone ${posicao + 1}`}
                    onClick={() => removerTelefone(telefone.id)}
                  >
                    <Icone nome="lixeira" tamanho={20} />
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              className="botao botao--contorno"
              style={{ marginTop: '14px' }}
              onClick={adicionarTelefone}
            >
              <Icone nome="mais" tamanho={20} espessura={2.5} />
              Adicionar telefone
            </button>
          </fieldset>
        </section>

        {/* --- 4. Endereço --- */}
        <section className="cartao cartao--preenchido">
          <h2 className="cartao__titulo">4. Endereço</h2>

          <div className="campos">
            <Campo id="cep" rotulo="CEP" largura="medio" ajuda={erros.cep}>
              <div style={{ display: 'flex', gap: '10px' }}>
                <input
                  id="cep"
                  className="entrada"
                  type="text"
                  inputMode="numeric"
                  placeholder="00000-000"
                  value={dados.cep}
                  onChange={(e) => atualizarCampo('cep', mascaraCep(e.target.value))}
                />
                <button
                  type="button"
                  className="botao botao--contorno"
                  style={{ flex: '0 0 auto' }}
                  disabled={buscandoCep}
                  onClick={consultarCep}
                >
                  {buscandoCep ? 'Buscando...' : 'Buscar'}
                </button>
              </div>
            </Campo>

            <Campo id="logradouro" rotulo="Endereço" largura="largo">
              <input
                id="logradouro"
                className="entrada"
                type="text"
                value={dados.logradouro}
                onChange={(e) => atualizarCampo('logradouro', e.target.value)}
              />
            </Campo>

            <Campo id="numero" rotulo="Número" largura="estreito">
              <input
                id="numero"
                className="entrada"
                type="text"
                value={dados.numero}
                onChange={(e) => atualizarCampo('numero', e.target.value)}
              />
            </Campo>
          </div>

          <div className="campos" style={{ marginTop: '18px' }}>
            <Campo id="complemento" rotulo="Complemento">
              <input
                id="complemento"
                className="entrada"
                type="text"
                value={dados.complemento}
                onChange={(e) => atualizarCampo('complemento', e.target.value)}
              />
            </Campo>
            <Campo id="bairro" rotulo="Bairro">
              <input
                id="bairro"
                className="entrada"
                type="text"
                value={dados.bairro}
                onChange={(e) => atualizarCampo('bairro', e.target.value)}
              />
            </Campo>
            <Campo id="municipio" rotulo="Município">
              <select
                id="municipio"
                className="selecao"
                value={dados.municipio}
                onChange={(e) => atualizarCampo('municipio', e.target.value)}
              >
                {opcoesMunicipio.map((cidade) => (
                  <option key={cidade} value={cidade}>
                    {cidade}
                  </option>
                ))}
              </select>
            </Campo>
            <Campo id="uf" rotulo="Estado" largura="estreito">
              <select
                id="uf"
                className="selecao"
                value={dados.uf}
                onChange={(e) => atualizarCampo('uf', e.target.value)}
              >
                {opcoesUf.map((estado) => (
                  <option key={estado} value={estado}>
                    {estado}
                  </option>
                ))}
              </select>
            </Campo>
          </div>
        </section>

        {/* --- 5. Situação --- */}
        <section className="cartao cartao--preenchido">
          <h2 style={{ marginBottom: '16px' }}>5. Situação e observações</h2>

          <label className="marcador" htmlFor="ativo">
            <input
              id="ativo"
              type="checkbox"
              checked={dados.ativo}
              onChange={(e) => atualizarCampo('ativo', e.target.checked)}
            />
            <span>Cliente ativo, pode abrir novos pedidos</span>
          </label>

          <div className="campo" style={{ marginTop: '14px' }}>
            <label className="campo__rotulo" htmlFor="obs-cli">
              Observações
            </label>
            <textarea
              id="obs-cli"
              className="area-texto"
              rows={3}
              value={dados.observacoes}
              onChange={(e) => atualizarCampo('observacoes', e.target.value)}
            />
          </div>
        </section>

        {/* --- Ações --- */}
        {temErros && (
          <p className="entrar__erro" style={{ marginBottom: '12px' }}>
            {erros.geral || 'Revise os campos destacados acima antes de salvar.'}
          </p>
        )}

        {sucesso && (
          <p
            style={{
              marginBottom: '12px',
              padding: '12px 16px',
              borderRadius: '8px',
              backgroundColor: '#e6f4ea',
              color: '#137333',
              fontWeight: 600,
            }}
          >
            {sucesso}
          </p>
        )}

        <div className="cartao acoes">
          <Link to="/clientes" className="botao botao--grande">
            Cancelar
          </Link>
          <button
            type="submit"
            className="botao botao--primario"
            disabled={salvando || Boolean(sucesso)}
          >
            {salvando ? 'Salvando...' : 'Salvar alterações'}
          </button>
        </div>
      </form>
    </Layout>
  );
}