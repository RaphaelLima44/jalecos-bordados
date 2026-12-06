// Pop-up "Nova tarefa" da ordem de serviço (RF-28, RF-29).
// O responsável só pode ser de Bordado ou de Costura: a lista já vem filtrada
// pelo servidor, e a pessoa do mesmo setor do tipo de tarefa aparece primeiro.
import { useState, useEffect } from 'react';

import Janela from './Janela.jsx';
import Campo from './Campo.jsx';
import { api } from '../servicos/api.js';

const UNIDADES = ['Fábrica', 'Loja 02', 'Loja 28'];

export default function JanelaTarefa({ pedido, ordem, aoFechar, aoSalvar }) {
  const [responsaveis, setResponsaveis] = useState([]);
  const [itemOsId, setItemOsId] = useState(ordem.itens[0]?.id ?? '');
  const [tipo, setTipo] = useState('Bordado');
  const [responsavel, setResponsavel] = useState('');
  const [unidade, setUnidade] = useState(UNIDADES[0]);
  const [maquina, setMaquina] = useState('');
  const [tempo, setTempo] = useState('');

  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    api.listarResponsaveis().then(setResponsaveis).catch((p) => setErro(p.message));
  }, []);

  // Quem é do setor da tarefa aparece primeiro
  const ordenados = [...responsaveis].sort((a, b) => (a.setor === tipo ? -1 : 0) - (b.setor === tipo ? -1 : 0));

  async function salvar(evento) {
    evento.preventDefault();
    setErro('');
    if (!itemOsId) return setErro('Escolha a peça.');
    if (!responsavel) return setErro('Escolha o responsável.');

    setEnviando(true);
    try {
      aoSalvar(await api.novaTarefa(pedido.id, {
        itemOsId: Number(itemOsId),
        tipo,
        responsavelMatricula: Number(responsavel),
        unidade,
        maquina: maquina.trim() || null,
        tempoEstimado: tempo === '' ? null : Number(tempo),
      }));
    } catch (problema) {
      setErro(problema.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <Janela titulo="Nova tarefa" aoFechar={aoFechar}>
      <form onSubmit={salvar} style={{ display: 'contents' }}>
        <div className="campos">
          <Campo id="tarefa-item" rotulo="Peça" obrigatorio largura="largo">
            <select id="tarefa-item" className="selecao" value={itemOsId} onChange={(e) => setItemOsId(e.target.value)}>
              {ordem.itens.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.quantidade} × {item.produto}{item.ajuste ? ` · ajuste: ${item.ajuste}` : ''}
                </option>
              ))}
            </select>
          </Campo>
        </div>

        <div className="campos">
          <Campo id="tarefa-tipo" rotulo="Tipo de serviço" obrigatorio>
            <select id="tarefa-tipo" className="selecao" value={tipo} onChange={(e) => setTipo(e.target.value)}>
              <option>Bordado</option>
              <option>Costura</option>
            </select>
          </Campo>
          <Campo id="tarefa-resp" rotulo="Responsável" obrigatorio ajuda="Só aparecem pessoas de Bordado e de Costura.">
            <select id="tarefa-resp" className="selecao" value={responsavel} onChange={(e) => setResponsavel(e.target.value)}>
              <option value="">Escolha</option>
              {ordenados.map((pessoa) => (
                <option key={pessoa.matricula} value={pessoa.matricula}>
                  {pessoa.nome} ({pessoa.setor})
                </option>
              ))}
            </select>
          </Campo>
        </div>

        <div className="campos">
          <Campo id="tarefa-unidade" rotulo="Onde vai ser feito">
            <select id="tarefa-unidade" className="selecao" value={unidade} onChange={(e) => setUnidade(e.target.value)}>
              {UNIDADES.map((u) => <option key={u}>{u}</option>)}
            </select>
          </Campo>
          <Campo id="tarefa-maquina" rotulo="Máquina">
            <input id="tarefa-maquina" className="entrada" type="text" maxLength="50" placeholder="Ex.: Tajima 1"
              value={maquina} onChange={(e) => setMaquina(e.target.value)} />
          </Campo>
          <Campo id="tarefa-tempo" rotulo="Tempo estimado (minutos)" largura="estreito">
            <input id="tarefa-tempo" className="entrada" type="number" min="1" step="1"
              value={tempo} onChange={(e) => setTempo(e.target.value)} />
          </Campo>
        </div>

        {erro && <p className="entrar__erro">{erro}</p>}

        <div className="acoes acoes--separadas" style={{ padding: 0, border: 0 }}>
          <button type="button" className="botao botao--grande" onClick={aoFechar}>Voltar</button>
          <button type="submit" className="botao botao--primario botao--grande" disabled={enviando}>
            {enviando ? 'Salvando...' : 'Criar tarefa'}
          </button>
        </div>
      </form>
    </Janela>
  );
}
