// Pop-up "Fechar pedido e reservar estoque" (RF-15, RF-53).
// Mostra, para cada almoxarifado, se dá para reservar todas as peças.
// Só produtos de Material entram na reserva: serviço não tem estoque (RF-09).
import { useState, useEffect } from 'react';

import Janela from './Janela.jsx';
import Aviso from './Aviso.jsx';
import { api } from '../servicos/api.js';

export default function JanelaFecharPedido({ pedido, aoFechar, aoConcluir }) {
  const [dados, setDados] = useState(null);
  const [escolhido, setEscolhido] = useState(null);
  const [erro, setErro] = useState('');
  const [faltas, setFaltas] = useState([]);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    api
      .disponibilidadeDoPedido(pedido.id)
      .then(setDados)
      .catch((problema) => setErro(problema.message));
  }, [pedido.id]);

  const materiais = dados ? dados.itens.filter((item) => !item.servico) : [];

  // O que falta em cada almoxarifado: lista vazia = dá para reservar tudo
  function faltasNo(almoxId) {
    return materiais.filter((item) => item.precisa > item.porAlmoxarifado[almoxId]);
  }

  async function confirmar(evento) {
    evento.preventDefault();
    setErro('');
    setFaltas([]);
    if (!escolhido) return setErro('Escolha de qual almoxarifado as peças vão sair.');

    setEnviando(true);
    try {
      aoConcluir(await api.fecharPedido(pedido.id, escolhido));
    } catch (problema) {
      setErro(problema.message);
      setFaltas(problema.dados?.faltas ?? []);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Janela titulo={`Fechar pedido ${pedido.numero}`} aoFechar={aoFechar}>
      <form onSubmit={confirmar} style={{ display: 'contents' }}>
        <Aviso tom="info" icone="info">
          <strong>Ao fechar, as peças ficam reservadas para este cliente</strong> e o pedido não pode
          mais ser alterado. Ele só vai para a produção depois que houver pagamento confirmado.
        </Aviso>

        {!dados && !erro && <p className="texto-suave">Conferindo o estoque...</p>}

        {dados && materiais.length === 0 && (
          <p className="texto-apoio">
            Este pedido só tem serviços, que não usam estoque. Escolha mesmo assim a unidade que vai
            atender o pedido.
          </p>
        )}

        {dados && (
          <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <legend className="campo__rotulo" style={{ marginBottom: '10px' }}>
              De qual almoxarifado as peças vão sair? <span className="campo__obrigatorio">(obrigatório)</span>
            </legend>
            {dados.almoxarifados.map((almox) => {
              const falta = faltasNo(almox.id);
              const classes = ['opcao-almox',
                escolhido === almox.id ? 'opcao-almox--escolhida' : '',
                falta.length > 0 ? 'opcao-almox--sem-estoque' : ''].join(' ');
              return (
                <label key={almox.id} className={classes}>
                  <input
                    type="radio"
                    name="almoxarifado"
                    value={almox.id}
                    disabled={falta.length > 0}
                    checked={escolhido === almox.id}
                    onChange={() => setEscolhido(almox.id)}
                  />
                  <span>
                    <span className="destaque">{almox.nome}</span>
                    <span className="lista__detalhe">
                      {falta.length === 0
                        ? 'Tem todas as peças.'
                        : `Falta: ${falta
                            .map((item) => `${item.produto} (precisa ${item.precisa}, tem ${item.porAlmoxarifado[almox.id]})`)
                            .join('; ')}`}
                    </span>
                  </span>
                </label>
              );
            })}
          </fieldset>
        )}

        {erro && <p className="entrar__erro">{erro}</p>}
        {faltas.length > 0 && (
          <ul className="texto-apoio">
            {faltas.map((falta) => (
              <li key={falta.produto}>
                {falta.produto}: precisa {falta.precisa}, tem {falta.disponivel}
              </li>
            ))}
          </ul>
        )}

        <div className="acoes acoes--separadas" style={{ padding: 0, border: 0 }}>
          <button type="button" className="botao botao--grande" onClick={aoFechar}>
            Voltar
          </button>
          <button type="submit" className="botao botao--primario botao--grande" disabled={enviando || !dados}>
            {enviando ? 'Fechando...' : 'Fechar e reservar'}
          </button>
        </div>
      </form>
    </Janela>
  );
}
