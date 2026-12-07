import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import Field from '../components/Field.jsx'
import Icone from '../components/Icone.jsx'
import Modal from '../components/Modal.jsx'
import { useAviso } from '../context/AvisoContext.jsx'
import PreviaMatriz from '../components/PreviaMatriz.jsx'
import SituacaoVersao from '../components/SituacaoVersao.jsx'
import { useMatrizes } from '../MatrizesContext.jsx'
import { ACEITA_ARQUIVO, FORMATOS, LIMITE_OBSERVACAO, fmtData, fmtPontos, formatoDoArquivo, versaoExibida, versaoVigente } from '../utils.js'

const NOVA_VERSAO = { arquivo: null, formato: '', pontos: '', observacao: '', vigente: true }

export default function MatrizVersoesPage() {
  const { id } = useParams()
  const { notificar } = useAviso()
  const {
  matrizes,
  carregando,
  baixar,
  tornarVigente,
  arquivarVersao,
  adicionarVersao,
} = useMatrizes();
  const m = matrizes.find((x) => String(x.id) === String(id))

  const [confirmar, setConfirmar] = useState(null) 
  const [enviando, setEnviando] = useState(false)
  const [nv, setNv] = useState(NOVA_VERSAO)
  const [erros, setErros] = useState({})

  if (carregando) {
  return (
    <div className="card empty">
      <p>Carregando histórico de versões...</p>
    </div>
  );
}

  if (!m) {
    return (
      <div className="card empty">
        <p><strong>Matriz não encontrada.</strong></p>
        <Link to="/matrizes" className="btn btn-primary">Voltar para a lista</Link>
      </div>
    )
  }

  const atual = versaoExibida(m)
  const vigente = versaoVigente(m)
  const versoes = [...m.versoes].sort((a, b) => b.numero - a.numero)

  const fecharEnvio = () => { setEnviando(false); setNv(NOVA_VERSAO); setErros({}) }

  const escolherArquivo = (arquivo) => {
    if (!arquivo) return
    const formato = formatoDoArquivo(arquivo.name)
    if (!formato) {
      setErros((e) => ({ ...e, arquivo: `Formato não reconhecido. Use ${FORMATOS.join(', ')}.` }))
      return
    }
    setErros((e) => ({ ...e, arquivo: undefined }))
    setNv((x) => ({ ...x, arquivo, formato }))
  }

  const enviarVersao = async (ev) => {
  ev.preventDefault();

  const e = {};

  if (!nv.arquivo) {
    e.arquivo = 'Envie o arquivo da nova versão.';
  }

  if (
    !Number.isInteger(Number(nv.pontos)) ||
    Number(nv.pontos) <= 0
  ) {
    e.pontos = 'Informe o número de pontos (inteiro, maior que zero).';
  }

  setErros(e);

  if (Object.keys(e).length) return;

  try {
    await adicionarVersao(m.id, {
      arquivo: nv.arquivo,
      arquivoNome: nv.arquivo.name,
      formato: nv.formato,
      pontos: Number(nv.pontos),
      observacao: nv.observacao.trim(),
      vigente: nv.vigente,
    });

    notificar(
      nv.vigente
        ? 'Nova versão enviada e marcada como vigente.'
        : 'Nova versão enviada e deixada em revisão.'
    );

    fecharEnvio();
  } catch (problema) {
    notificar(problema.message, 'erro');
  }
};

  const confirmarAcao = async () => {
  const { tipo, versao } = confirmar;

  try {
    if (tipo === 'vigente') {
      await tornarVigente(m.id, versao.id);
      notificar(`A versão ${versao.numero} agora é a vigente.`);
    } else {
      await arquivarVersao(m.id, versao.id);
      notificar(`A versão ${versao.numero} foi arquivada.`);
    }

    setConfirmar(null);
  } catch (problema) {
    notificar(problema.message, 'erro');
  }
};

  return (
    <>
      <Link to="/matrizes" className="voltar"><Icone nome="voltar" /> Voltar para a lista</Link>
      <div className="page-head">
        <div>
          <h1>{m.nome}</h1>
          <p className="sub">Só uma versão fica vigente: é a que a produção usa.</p>
        </div>
        <div className="cabecalho-acoes">
          <Link to={`/matrizes/${m.id}/editar`} className="btn">Editar dados</Link>
          <button type="button" className="btn btn-primary btn-lg" onClick={() => setEnviando(true)}>
            <Icone nome="upload" /> Enviar nova versão
          </button>
        </div>
      </div>

      <section className="card mz-resumo" aria-label="Versão em uso">
        <PreviaMatriz matriz={m} grande />
        <div>
          <p className="mz-resumo-selo"><SituacaoVersao versao={atual} comNumero /></p>
          <dl className="mz-dados mz-dados-grande">
            <div><dt>Arquivo</dt><dd>{atual.arquivoNome}</dd></div>
            <div><dt>Formato</dt><dd>{atual.formato}</dd></div>
            <div><dt>Pontos</dt><dd>{fmtPontos(atual.pontos)}</dd></div>
            <div><dt>Feita por</dt><dd>{m.desenvolvedor}</dd></div>
            <div><dt>Enviada em</dt><dd>{fmtData(atual.data)}</dd></div>
          </dl>
          {m.observacao && <p className="muted">{m.observacao}</p>}
          {!vigente && <p className="nota">Esta matriz ainda não tem versão vigente. Marque uma versão como vigente para a produção poder usá-la.</p>}
          <button type="button" className="btn btn-primary" onClick={() => baixar(m, atual)}>Baixar arquivo</button>
        </div>
      </section>

      <section className="card">
        <h2>Versões</h2>
        <div className="tabela-rolagem">
          <table>
            <thead>
              <tr>
                <th>Versão</th><th>Situação</th><th>Arquivo</th><th>Pontos</th><th>Enviada em</th><th>Observação</th>
                <th><span className="sr">Ações</span></th>
              </tr>
            </thead>
            <tbody>
              {versoes.map((x) => (
                <tr key={x.id} className={x.situacao === 'vigente' ? 'linha-vigente' : ''}>
                  <td data-rotulo="Versão"><strong>{x.numero}</strong></td>
                  <td data-rotulo="Situação"><SituacaoVersao versao={x} /></td>
                  <td data-rotulo="Arquivo" className="sem-quebra">{x.arquivoNome}</td>
                  <td data-rotulo="Pontos">{fmtPontos(x.pontos)}</td>
                  <td data-rotulo="Enviada em">{fmtData(x.data)}</td>
                  <td data-rotulo="Observação">{x.observacao || '—'}</td>
                  <td>
                    <div className="acoes-linha">
                      <button type="button" className="btn btn-sm" onClick={() => baixar(m, x)}>Baixar</button>
                      {x.situacao !== 'vigente' && (
                        <button type="button" className="btn btn-sm btn-primary" onClick={() => setConfirmar({ tipo: 'vigente', versao: x })}>
                          Tornar vigente
                        </button>
                      )}
                      {x.situacao === 'revisao' && (
                        <button type="button" className="btn btn-sm" onClick={() => setConfirmar({ tipo: 'arquivar', versao: x })}>
                          Arquivar
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <h2>Pedidos que usam esta matriz</h2>
        {m.usos.length === 0 ? (
          <p className="muted">Nenhum pedido usa esta matriz até agora.</p>
        ) : (
          <ul className="mz-usos">
            {m.usos.map((u) => (
              <li key={u.pedido}>
                <strong>Pedido {u.pedido}</strong> · {u.cliente} <span className="selo selo-neutro">{u.situacao}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {confirmar && (
        <Modal
          titulo={confirmar.tipo === 'vigente' ? 'Trocar a versão vigente?' : 'Arquivar esta versão?'}
          onClose={() => setConfirmar(null)}
          rodape={<>
            <button type="button" className="btn" onClick={() => setConfirmar(null)}>Cancelar</button>
            <button type="button" className="btn btn-primary" onClick={confirmarAcao}>
              {confirmar.tipo === 'vigente' ? 'Sim, tornar vigente' : 'Sim, arquivar'}
            </button>
          </>}>
          {confirmar.tipo === 'vigente' ? (
            <>
              <p>A versão <strong>{confirmar.versao.numero}</strong> passará a ser usada nos próximos bordados, nas três unidades.</p>
              {vigente && <p>A versão {vigente.numero} fica guardada no histórico como arquivada.</p>}
            </>
          ) : (
            <p>A versão <strong>{confirmar.versao.numero}</strong> ficará guardada no histórico e não será usada nos pedidos.</p>
          )}
        </Modal>
      )}

      {enviando && (
        <Modal titulo="Enviar nova versão" onClose={fecharEnvio}
          rodape={<>
            <button type="button" className="btn" onClick={fecharEnvio}>Cancelar</button>
            <button type="submit" form="form-versao" className="btn btn-primary">Enviar versão</button>
          </>}>
          <form id="form-versao" onSubmit={enviarVersao} noValidate>
            <Field label="Arquivo da matriz" htmlFor="v-arquivo" erro={erros.arquivo} obrigatorio>
              <input id="v-arquivo" type="file" accept={ACEITA_ARQUIVO} onChange={(e) => escolherArquivo(e.target.files?.[0])} />
              {nv.arquivo && <p className="hint">Formato identificado: <strong>{nv.formato}</strong></p>}
            </Field>
            <Field label="Número de pontos" htmlFor="v-pontos" erro={erros.pontos} obrigatorio>
              <input id="v-pontos" type="number" min="1" step="1" inputMode="numeric" value={nv.pontos}
                onChange={(e) => setNv({ ...nv, pontos: e.target.value })} />
            </Field>
            <Field label="O que mudou nesta versão?" htmlFor="v-obs" dica="Opcional.">
              <textarea id="v-obs" rows={2} maxLength={LIMITE_OBSERVACAO} value={nv.observacao}
                onChange={(e) => setNv({ ...nv, observacao: e.target.value })} />
            </Field>
            <label className="check">
              <input type="checkbox" checked={nv.vigente} onChange={(e) => setNv({ ...nv, vigente: e.target.checked })} />
              Usar esta versão a partir de agora (tornar vigente)
            </label>
            <p className="hint">Se desmarcar, a versão fica "em revisão" até alguém marcá-la como vigente.</p>
          </form>
        </Modal>
      )}
    </>
  )
}
