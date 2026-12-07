import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Icone from '../components/Icone.jsx'
import PreviaMatriz from '../components/PreviaMatriz.jsx'
import SituacaoVersao from '../components/SituacaoVersao.jsx'
import { useMatrizes } from '../MatrizesContext.jsx'
import { DESENVOLVEDORES, FORMATOS, fmtPontos, versaoExibida } from '../utils.js'

export default function MatrizesListaPage() {
  const { matrizes, baixar, carregando, erro } = useMatrizes()
  const [busca, setBusca] = useState('')
  const [formato, setFormato] = useState('')
  const [desenvolvedor, setDesenvolvedor] = useState('')

  const lista = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return matrizes.filter((m) => {
      if (formato && versaoExibida(m).formato !== formato) return false
      if (desenvolvedor && m.desenvolvedor !== desenvolvedor) return false
      if (termo && !m.nome.toLowerCase().includes(termo)) return false
      return true
    })
  }, [matrizes, busca, formato, desenvolvedor])

  const filtrando = busca || formato || desenvolvedor
  const limpar = () => { setBusca(''); setFormato(''); setDesenvolvedor('') }

  if (carregando) {
  return (
    <div className="card empty">
      <p>Carregando matrizes do banco de dados...</p>
    </div>
  );
}

if (erro) {
  return (
    <div className="card empty">
      <p><strong>Não foi possível carregar as matrizes.</strong></p>
      <p>{erro}</p>
    </div>
  );
}

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Matrizes de bordado</h1>
          <p className="sub">Um lugar só, com a versão certa marcada. Vale para as três unidades.</p>
        </div>
        <Link to="/matrizes/nova" className="btn btn-primary btn-lg">
          <Icone nome="upload" /> Enviar nova matriz
        </Link>
      </div>

      <section className="card mz-filtros" aria-label="Procurar matrizes">
        <div className="field mz-busca">
          <label htmlFor="busca">Procurar matriz</label>
          <input id="busca" type="search" placeholder="Nome da matriz, turma ou instituição"
            value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="formato">Formato do arquivo</label>
          <select id="formato" value={formato} onChange={(e) => setFormato(e.target.value)}>
            <option value="">Todos</option>
            {FORMATOS.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="desenvolvedor">Desenvolvedor</label>
          <select id="desenvolvedor" value={desenvolvedor} onChange={(e) => setDesenvolvedor(e.target.value)}>
            <option value="">Todos</option>
            {DESENVOLVEDORES.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
        {filtrando && <button type="button" className="btn btn-ghost" onClick={limpar}>Limpar filtros</button>}
      </section>

      {lista.length === 0 ? (
        <div className="card empty">
          <p><strong>Nenhuma matriz encontrada.</strong></p>
          <p>Confira a busca ou envie uma nova matriz.</p>
          <Link to="/matrizes/nova" className="btn btn-primary">Enviar nova matriz</Link>
        </div>
      ) : (
        <ul className="mz-grade" aria-label={`${lista.length} matrizes`}>
          {lista.map((m) => {
            const v = versaoExibida(m)
            return (
              <li key={m.id} className="card mz-cartao">
                <PreviaMatriz matriz={m} />
                <div className="mz-cartao-corpo">
                  <div className="mz-cartao-topo">
                    <h2>{m.nome}</h2>
                    <SituacaoVersao versao={v} comNumero />
                  </div>
                  <dl className="mz-dados">
                    <div><dt>Arquivo</dt><dd>{v.arquivoNome}</dd></div>
                    <div><dt>Pontos</dt><dd>{fmtPontos(v.pontos)}</dd></div>
                    <div><dt>Feita por</dt><dd>{m.desenvolvedor}</dd></div>
                  </dl>
                  <div className="mz-acoes">
                    <button type="button" className="btn btn-primary" onClick={() => baixar(m, v)}>Baixar arquivo</button>
                    <Link to={`/matrizes/${m.id}/versoes`} className="btn">Ver versões</Link>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <aside className="mz-info" role="note">
        <Icone nome="info" tamanho={22} />
        <p>
          Ao enviar uma matriz corrigida, a versão anterior fica guardada no histórico e deixa de ser a vigente.
          As máquinas das três unidades passam a usar a nova sem ninguém precisar reenviar nada por e-mail.
        </p>
      </aside>
    </>
  )
}
