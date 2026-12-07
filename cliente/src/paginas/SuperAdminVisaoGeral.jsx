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
  const [dados, setDados] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  useEffect(() => {
    let cancelado = false;

    api
      .visaoGeralProprietaria()
      .then((resposta) => !cancelado && setDados(resposta))
      .catch((problema) => !cancelado && setErro(problema.message))
      .finally(() => !cancelado && setCarregando(false));

    return () => {
      cancelado = true;
    };
  }, []);

  return (
    <Layout>
      <SuperAdminAbas
        subtitulo={dados ? `Números de ${dados.mes}, comparados com ${dados.mesAnterior}` : undefined}
      />

      {erro && <p className="entrar__erro" role="alert">{erro}</p>}
      {carregando && <p className="texto-suave">Carregando os indicadores...</p>}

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

          {/* --- Faturamento mês a mês, uma linha por unidade --- */}
          <GraficoLinhas
            titulo="Faturamento por unidade"
            subtitulo="Últimos seis meses"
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

          {/* --- Produção do mês --- */}
          <div className="colunas">
            <GraficoBarras
              titulo="Peças por máquina"
              subtitulo={`Bordadas em ${dados.mes}`}
              itens={dados.pecasPorMaquina}
              cor={COR_UNICA}
              formatarValor={milhar}
              rotuloColunaNome="Máquina"
              rotuloColunaValor="Peças"
              style={{ flex: '1 1 380px' }}
            />
            <GraficoBarras
              titulo="Peças por profissional"
              subtitulo={`Produzidas em ${dados.mes}`}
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
    </Layout>
  );
}
