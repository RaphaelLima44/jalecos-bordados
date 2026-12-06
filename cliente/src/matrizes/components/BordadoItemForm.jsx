import { useState } from 'react'
import Field from './Field.jsx'
import { useAviso } from '../context/AvisoContext.jsx'
import { CORES_LINHA, FONTES, LOCALIZACOES } from '../dadosExemplo.js'
import { fmtPontos } from '../utils.js'
import { useMatrizes } from '../MatrizesContext.jsx'
import SeletorMatriz from './SeletorMatriz.jsx'

const VAZIO = { tipoBordado: 'Texto', texto: '', fonte: FONTES[0], cor: '', tamanho: '', localizacao: LOCALIZACOES[0], matriz: null }

export default function BordadoItemForm({ onConfirmar }) {
  const { notificar } = useAviso()
  const { baixar } = useMatrizes()
  const [f, setF] = useState(VAZIO)
  const [erros, setErros] = useState({})
  const [escolhendo, setEscolhendo] = useState(false)

  const set = (campo) => (e) => setF((x) => ({ ...x, [campo]: e.target.value }))

  const confirmar = (ev) => {
    ev.preventDefault()
    const e = {}
    if (f.tipoBordado === 'Texto') {
      if (!f.texto.trim()) e.texto = 'Informe o texto do bordado.'
    } else if (!f.matriz) {
      e.matriz = 'Escolha a matriz do brasão ou logo.'
    }
    if (!f.cor) e.cor = 'Escolha a cor da linha.'
    if (!(Number(f.tamanho) > 0)) e.tamanho = 'Informe o tamanho em centímetros.'
    setErros(e)
    if (Object.keys(e).length) {
      notificar('Corrija os campos destacados.', 'erro')
      return
    }
    onConfirmar({
      tipoBordado: f.tipoBordado,
      texto: f.tipoBordado === 'Texto' ? f.texto.trim() : '',
      fonte: f.tipoBordado === 'Texto' ? f.fonte : '',
      cor: f.cor,
      tamanho: `${f.tamanho} cm`,
      localizacao: f.localizacao,
      matriz: f.tipoBordado === 'Imagem' ? { id: f.matriz.id, nome: f.matriz.nome, versao: f.matriz.versaoVigente.numero } : null,
    })
  }

  const escolherMatriz = (matriz) => {
    setF((x) => ({ ...x, matriz }))
    setErros((x) => ({ ...x, matriz: undefined }))
    setEscolhendo(false)
  }

  return (
    <form className="form" onSubmit={confirmar} noValidate>
      <fieldset className="mz-tipos">
        <legend>O que será bordado?</legend>
        <label className={'mz-tipo' + (f.tipoBordado === 'Texto' ? ' ativo' : '')}>
          <input type="radio" name="tipoBordado" value="Texto" checked={f.tipoBordado === 'Texto'} onChange={set('tipoBordado')} />
          Nome ou texto
        </label>
        <label className={'mz-tipo' + (f.tipoBordado === 'Imagem' ? ' ativo' : '')}>
          <input type="radio" name="tipoBordado" value="Imagem" checked={f.tipoBordado === 'Imagem'} onChange={set('tipoBordado')} />
          Brasão ou logo (usa matriz)
        </label>
      </fieldset>

      {f.tipoBordado === 'Texto' ? (
        <>
          <Field label="Texto do bordado" htmlFor="bi-texto" erro={erros.texto} obrigatorio>
            <input id="bi-texto" value={f.texto} maxLength={50} onChange={set('texto')} />
          </Field>
          <Field label="Fonte" htmlFor="bi-fonte">
            <select id="bi-fonte" value={f.fonte} onChange={set('fonte')}>
              {FONTES.map((x) => <option key={x}>{x}</option>)}
            </select>
          </Field>
        </>
      ) : (
        <Field label="Matriz do brasão ou logo" htmlFor="bi-matriz" erro={erros.matriz} obrigatorio
          dica="O sistema vincula a versão vigente da matriz ao item.">
          {f.matriz ? (
            <div className="mz-vinculo">
              <div>
                <strong>{f.matriz.nome}</strong>
                <p className="muted">
                  Versão {f.matriz.versaoVigente.numero} · {f.matriz.versaoVigente.formato} · {fmtPontos(f.matriz.versaoVigente.pontos)} pontos
                </p>
              </div>
              <div className="mz-vinculo-acoes">
                <button type="button" id="bi-matriz" className="btn btn-sm" onClick={() => setEscolhendo(true)}>Trocar matriz</button>
                <button type="button" className="btn btn-sm" onClick={() => baixar(f.matriz.versaoVigente)}>Baixar arquivo</button>
              </div>
            </div>
          ) : (
            <button type="button" id="bi-matriz" className="btn btn-lg" onClick={() => setEscolhendo(true)}>Escolher matriz</button>
          )}
        </Field>
      )}

      <div className="linha2">
        <Field label="Cor da linha" htmlFor="bi-cor" erro={erros.cor} obrigatorio>
          <select id="bi-cor" value={f.cor} onChange={set('cor')}>
            <option value="">Escolha...</option>
            {CORES_LINHA.map((x) => <option key={x}>{x}</option>)}
          </select>
        </Field>
        <Field label="Tamanho (cm)" htmlFor="bi-tamanho" erro={erros.tamanho} obrigatorio>
          <input id="bi-tamanho" type="number" min="0.5" step="0.5" inputMode="decimal" value={f.tamanho} onChange={set('tamanho')} />
        </Field>
      </div>

      <Field label="Onde na peça?" htmlFor="bi-local">
        <select id="bi-local" value={f.localizacao} onChange={set('localizacao')}>
          {LOCALIZACOES.map((x) => <option key={x}>{x}</option>)}
        </select>
      </Field>

      <div className="form-acoes">
        <button type="submit" className="btn btn-primary btn-lg">Confirmar bordado</button>
      </div>

      {escolhendo && <SeletorMatriz onEscolher={escolherMatriz} onClose={() => setEscolhendo(false)} />}
    </form>
  )
}
