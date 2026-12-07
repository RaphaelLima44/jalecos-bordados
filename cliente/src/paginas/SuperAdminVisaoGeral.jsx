// Área da proprietária, aba Visão geral.  Rota: /super-admin
// Requisitos: RF-02 (só administrador), RNF-004 (painel simples e legível).
//
// =============================================================================
// ATENÇÃO: O CONTEÚDO DESTES INDICADORES É UM CHUTE. Ele foi definido pela
// equipe por suposição e AINDA NÃO FOI VALIDADO COM A PROPRIETÁRIA. Antes de
// ligar no backend, confirme com ela quais números quer ver. Também puxa para
// agora uma parte do módulo 4.7 (relatórios), que a ata deixou para o fim.
// =============================================================================
//
// Regras da tela:
//   - Cada número aparece em UM lugar só. O que está no gráfico não se repete
//     numa tabela ao lado; quem prefere tabela usa o botão do próprio gráfico.
//   - Cores das séries: #2F7FC9, #D97706, #7C3AED. Já testadas para daltonismo
//     (passam no validador de contraste e de separação). Não troque por verde
//     e laranja, que é onde dá confusão.
import { useState, useEffect } from 'react';

import Layout from '../componentes/Layout.jsx';
import SuperAdminAbas from '../componentes/SuperAdminAbas.jsx';
import Campo from '../componentes/Campo.jsx';
import GraficoLinhas from '../componentes/GraficoLinhas.jsx';
import GraficoBarras from '../componentes/GraficoBarras.jsx';
import { api } from '../servicos/api.js';
import { dinheiro, milhar } from '../servicos/formato.js';

// Ordem fixa: a cor segue a unidade, nunca a posição dela no ranking.
const COR_DA_UNIDADE = {
  'Loja 02': '#2F7FC9',
  'Loja 28': '#D97706',
  Fábrica: '#7C3AED',
};
const COR_UNICA = '#2F7FC9'; // gráfico de uma série só

// --- Período dos gráficos ------------------------------------------------------
// Os quatro cartões de cima são sempre do mês: só os gráficos mudam com isto.
// Um período é { de, ate } no formato 'AAAA-MM', os dois meses inclusos.

const ATALHOS = [3, 6, 12]; // "Últimos N meses"
const MESES_NA_LISTA = 24; // quantos meses aparecem para escolher no personalizado
const NOMES_DOS_MESES = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

// Mês vira número (ano × 12 + mês) para dar para somar e subtrair meses.
const paraNumero = (chave) => {
  const [ano, mes] = chave.split('-').map(Number);
  return ano * 12 + mes - 1;
};
const paraChave = (numero) =>
  `${Math.floor(numero / 12)}-${String((numero % 12) + 1).padStart(2, '0')}`;
const porExtenso = (chave) => {
  const [ano, mes] = chave.split('-').map(Number);
  return `${NOMES_DOS_MESES[mes - 1]} de ${ano}`;
};

// O mês corrente ainda não fechou: os gráficos vão até o mês passado.
const hoje = new Date();
const ULTIMO_MES = paraChave(hoje.getFullYear() * 12 + hoje.getMonth() - 1);

function ultimosMeses(quantos) {
  return { de: paraChave(paraNumero(ULTIMO_MES) - quantos + 1), ate: ULTIMO_MES };
}

// Do mais recente para o mais antigo: o que se escolhe mais fica no topo.
const MESES_PARA_ESCOLHER = Array.from({ length: MESES_NA_LISTA }, (_, i) =>
  paraChave(paraNumero(ULTIMO_MES) - i),
);

/**
 * O pedaço de frase que diz o período: "nos últimos 6 meses",
 * "em março de 2026", "de março a agosto de 2026" ou
 * "de dezembro de 2025 a março de 2026".
 */
function descreverPeriodo(escolha, { de, ate }) {
  if (escolha !== 'personalizado') return `nos últimos ${escolha} meses`;
  if (de === ate) return `em ${porExtenso(de)}`;
  const [anoDe] = de.split('-');
  const [anoAte] = ate.split('-');
  const inicio = anoDe === anoAte ? NOMES_DOS_MESES[Number(de.split('-')[1]) - 1] : porExtenso(de);
  return `de ${inicio} a ${porExtenso(ate)}`;
}

const comMaiuscula = (texto) => texto[0].toUpperCase() + texto.slice(1);

/** 50000 vira "R$ 50 mil", para o eixo do gráfico não ficar cheio de zeros. */
function milReais(valor) {
  return valor === 0 ? 'R$ 0' : `R$ ${milhar(valor / 1000)} mil`;
}

/** Valor grande sai sem centavos ("R$ 196.900"): no cartão, centavo é ruído. */
function formatar(indicador, valor) {
  if (indicador.formato !== 'dinheiro') return milhar(valor);
  if (valor < 10000) return dinheiro(valor);
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  }).format(valor);
}

/**
 * Monta a frase de variação: "▲ 6,8% a mais que em outubro".
 * A seta e as palavras dizem se subiu ou caiu; a cor só reforça (RNF-04).
 * Se subir é bom ou ruim depende do indicador: atraso subindo é ruim.
 */
function variacao(indicador, mesAnterior) {
  const { valor, anterior, melhorQuando } = indicador;

  if (!anterior) {
    return { texto: `Sem dado de ${mesAnterior} para comparar`, tom: 'neutra' };
  }
  if (valor === anterior) {
    return { texto: `Igual a ${mesAnterior}`, tom: 'neutra' };
  }

  const subiu = valor > anterior;
  const porcento = Math.abs(((valor - anterior) / anterior) * 100);
  const numero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(porcento);
  const melhorou = subiu === (melhorQuando === 'maior');

  return {
    seta: subiu ? '▲' : '▼',
    texto: `${numero}% ${subiu ? 'a mais' : 'a menos'} que em ${mesAnterior}`,
    tom: melhorou ? 'boa' : 'ruim',
  };
}

export default function SuperAdminVisaoGeral() {
  // escolha: 3, 6, 12 ou 'personalizado'. periodo: o que está nos gráficos.
  const [escolha, setEscolha] = useState(6);
  const [periodo, setPeriodo] = useState(() => ultimosMeses(6));
  // No personalizado, "De" e "Até" mudam um de cada vez; enquanto o par não
  // fizer sentido, os gráficos ficam no último período válido.
  const [personalizado, setPersonalizado] = useState(() => ultimosMeses(6));
  const [dados, setDados] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  // Ao trocar o período, os gráficos antigos ficam na tela até os novos
  // chegarem, em vez de a página piscar vazia.
  useEffect(() => {
    let cancelado = false;
    setCarregando(true);
    setErro('');

    api
      .visaoGeralProprietaria(periodo)
      .then((resposta) => !cancelado && setDados(resposta))
      .catch((problema) => !cancelado && setErro(problema.message))
      .finally(() => !cancelado && setCarregando(false));

    return () => {
      cancelado = true;
    };
  }, [periodo]);

  function escolherAtalho(quantos) {
    setEscolha(quantos);
    setPeriodo(ultimosMeses(quantos));
  }

  function escolherPersonalizado() {
    setEscolha('personalizado');
    // Começa do que já está na tela, para nada mudar até a pessoa mexer.
    setPersonalizado(periodo);
  }

  const personalizadoInvertido = personalizado.de > personalizado.ate;

  function mudarPersonalizado(campo, valor) {
    const novo = { ...personalizado, [campo]: valor };
    setPersonalizado(novo);
    if (novo.de <= novo.ate) setPeriodo(novo);
  }

  const textoPeriodo = descreverPeriodo(escolha, periodo);
  const semMeses = dados && dados.faturamentoPorUnidade.meses.length === 0;

  return (
    <Layout>
      <SuperAdminAbas />

      {erro && <p className="entrar__erro" role="alert">{erro}</p>}
      {carregando && !dados && <p className="texto-suave">Carregando os indicadores...</p>}

      {dados && (
        <>
          {/* --- Os quatro números do mês --- */}
          <div className="grade-4 grade-4--dinheiro">
            {dados.indicadores.map((indicador) => {
              const mudanca = variacao(indicador, dados.mesAnterior);
              return (
                <div key={indicador.chave} className="indicador indicador--fixo">
                  <div className="indicador__rotulo">{indicador.rotulo}</div>
                  <div className="indicador__valor">
                    <span
                      className="indicador__numero numero"
                      // Dinheiro tem mais dígitos: letra um pouco menor para caber.
                      style={indicador.formato === 'dinheiro' ? { fontSize: '28px' } : undefined}
                    >
                      {formatar(indicador, indicador.valor)}
                    </span>
                    {indicador.unidade && <span className="texto-apoio">{indicador.unidade}</span>}
                  </div>
                  <p className={`variacao variacao--${mudanca.tom}`}>
                    {mudanca.seta && <span aria-hidden="true">{mudanca.seta} </span>}
                    {mudanca.texto}
                  </p>
                </div>
              );
            })}
          </div>

          {/* --- Escolha do período: uma linha só, acima de todos os gráficos --- */}
          <div className="periodo">
            <span id="periodo-rotulo" className="periodo__rotulo">
              Período dos gráficos
            </span>
            <div className="escolha" role="group" aria-labelledby="periodo-rotulo">
              {ATALHOS.map((quantos) => (
                <button
                  key={quantos}
                  type="button"
                  className="escolha__botao"
                  aria-pressed={escolha === quantos}
                  onClick={() => escolherAtalho(quantos)}
                >
                  {quantos} meses
                </button>
              ))}
              <button
                type="button"
                className="escolha__botao"
                aria-pressed={escolha === 'personalizado'}
                onClick={escolherPersonalizado}
              >
                Personalizado
              </button>
            </div>
            {carregando && (
              <span className="texto-suave" role="status">
                Atualizando...
              </span>
            )}
          </div>

          {/* Lista de meses em vez de <input type="month">: este não funciona
              no Firefox nem no Safari, e a lista não deixa escolher mês futuro. */}
          {escolha === 'personalizado' && (
            <div className="periodo__personalizado">
              <div className="campos">
                <Campo id="periodo-de" rotulo="De">
                  <select
                    id="periodo-de"
                    className="selecao"
                    value={personalizado.de}
                    onChange={(evento) => mudarPersonalizado('de', evento.target.value)}
                  >
                    {MESES_PARA_ESCOLHER.map((chave) => (
                      <option key={chave} value={chave}>
                        {comMaiuscula(porExtenso(chave))}
                      </option>
                    ))}
                  </select>
                </Campo>
                <Campo id="periodo-ate" rotulo="Até">
                  <select
                    id="periodo-ate"
                    className="selecao"
                    value={personalizado.ate}
                    onChange={(evento) => mudarPersonalizado('ate', evento.target.value)}
                  >
                    {MESES_PARA_ESCOLHER.map((chave) => (
                      <option key={chave} value={chave}>
                        {comMaiuscula(porExtenso(chave))}
                      </option>
                    ))}
                  </select>
                </Campo>
              </div>
              {personalizadoInvertido && (
                <p className="entrar__erro" role="alert">
                  O mês do “De” vem depois do mês do “Até”. Troque um dos dois; enquanto
                  isso, os gráficos continuam {descreverPeriodo('personalizado', periodo)}.
                </p>
              )}
            </div>
          )}

          {semMeses ? (
            <div className="aviso aviso--info">
              <p className="aviso__texto">
                Não há números registrados {textoPeriodo}. Escolha outro período.
              </p>
            </div>
          ) : (
            <>
              {/* --- Faturamento mês a mês, uma linha por unidade --- */}
              <GraficoLinhas
                titulo="Faturamento por unidade"
                subtitulo={comMaiuscula(textoPeriodo)}
                rotulosX={dados.faturamentoPorUnidade.meses}
                rotulosXExtenso={dados.faturamentoPorUnidade.mesesPorExtenso}
                series={dados.faturamentoPorUnidade.unidades.map((item) => ({
                  nome: item.unidade,
                  cor: COR_DA_UNIDADE[item.unidade] ?? '#5A6472',
                  valores: item.valores,
                }))}
                formatarValor={dinheiro}
                formatarEixo={milReais}
              />

              {/* --- Produção no período --- */}
              <div className="colunas">
                <GraficoBarras
                  titulo="Peças por máquina"
                  subtitulo={`Bordadas ${textoPeriodo}`}
                  itens={dados.pecasPorMaquina}
                  cor={COR_UNICA}
                  formatarValor={milhar}
                  rotuloColunaNome="Máquina"
                  rotuloColunaValor="Peças"
                  style={{ flex: '1 1 380px' }}
                />
                <GraficoBarras
                  titulo="Peças por profissional"
                  subtitulo={`Produzidas ${textoPeriodo}`}
                  itens={dados.pecasPorProfissional}
                  cor={COR_UNICA}
                  formatarValor={milhar}
                  rotuloColunaNome="Profissional"
                  rotuloColunaValor="Peças"
                  style={{ flex: '1 1 380px' }}
                />
              </div>
            </>
          )}
        </>
      )}
    </Layout>
  );
}
