// Pop-up que aparece depois de "Adicionar item" quando nenhum almoxarifado
// tem sozinho todas as peças daquele produto (RF-53, RF-54).
import Janela from './Janela.jsx';
import Aviso from './Aviso.jsx';

export default function JanelaAvisoDisponibilidade({ item, almoxarifados, aoFechar }) {
  const total = almoxarifados.reduce((soma, almox) => soma + item.porAlmoxarifado[almox.id], 0);

  return (
    <Janela titulo="Atenção ao estoque" aoFechar={aoFechar}>
      <Aviso tom="atencao" icone="alerta">
        <strong>
          Nenhuma unidade tem as {item.precisa} peças de {item.produto} sozinha.
        </strong>{' '}
        {total >= item.precisa
          ? 'Somando as unidades dá, mas vai ser preciso transferir peças antes de fechar o pedido.'
          : `Mesmo somando todas as unidades só há ${total}: será preciso produzir ou comprar.`}{' '}
        Combine com o cliente um prazo de entrega maior.
      </Aviso>

      <table className="tabela">
        <thead>
          <tr>
            <th scope="col">Unidade</th>
            <th scope="col" className="alinhar-direita">Disponível</th>
          </tr>
        </thead>
        <tbody>
          {almoxarifados.map((almox) => (
            <tr key={almox.id}>
              <td>{almox.nome}</td>
              <td className="alinhar-direita numero">{item.porAlmoxarifado[almox.id]}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="acoes" style={{ padding: 0, border: 0 }}>
        <button type="button" className="botao botao--primario botao--grande" onClick={aoFechar}>
          Entendi
        </button>
      </div>
    </Janela>
  );
}
