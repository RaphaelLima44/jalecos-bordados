import { useState } from 'react'
import { Link } from 'react-router-dom'
import Icone from '../components/Icone.jsx'
import { useAviso } from '../context/AvisoContext.jsx'
import BordadoItemForm from '../components/BordadoItemForm.jsx'

export default function BordadoItemExemploPage() {
  const { notificar } = useAviso()
  const [bordado, setBordado] = useState(null)

  const confirmar = (dados) => {
    setBordado(dados)
    notificar('Bordado registrado no item. Ele seguirá para a ordem de serviço.')
  }

  const resumo = bordado
    ? (bordado.tipoBordado === 'Texto'
        ? `Nome "${bordado.texto}" · fonte ${bordado.fonte}`
        : `Brasão ou logo · matriz ${bordado.matriz.nome} (versão ${bordado.matriz.versao})`)
    : null

  return (
    <>
      <Link to="/matrizes" className="voltar"><Icone nome="voltar" /> Voltar para matrizes</Link>
      <div className="page-head">
        <div>
          <h1>Bordado do item (exemplo)</h1>
          <p className="sub">Pré-visualização de como o bordado de um item usa a matriz vigente na tela de Pedido.</p>
        </div>
      </div>

      <section className="card mz-pedido-ctx" aria-label="Item do pedido">
        <div><span className="rotulo">Pedido</span><strong>2026-0423</strong></div>
        <div><span className="rotulo">Cliente</span><strong>Turma Medicina 2026/2</strong></div>
        <div><span className="rotulo">Item</span><strong>Jaleco gabardine branco</strong><span className="muted"> JAL-GAB-BR-P</span></div>
      </section>

      <div className="mz-colunas mz-colunas-lado">
        <div className="card"><BordadoItemForm onConfirmar={confirmar} /></div>

        <aside className="card" aria-label="Resumo do bordado">
          <h2>Resumo para a produção</h2>
          {bordado ? (
            <ul className="mz-resumo-lista">
              <li><span className="rotulo">Bordado</span>{resumo}</li>
              <li><span className="rotulo">Cor da linha</span>{bordado.cor}</li>
              <li><span className="rotulo">Tamanho</span>{bordado.tamanho}</li>
              <li><span className="rotulo">Localização</span>{bordado.localizacao}</li>
            </ul>
          ) : (
            <p className="muted">Preencha o bordado e confirme para ver o resumo que segue para a ordem de serviço.</p>
          )}
        </aside>
      </div>
    </>
  )
}
