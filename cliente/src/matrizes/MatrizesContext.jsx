import { createContext, useContext, useEffect, useState } from 'react'
import { useAviso } from './context/AvisoContext.jsx'
import { matrizesExemplo } from './dadosExemplo.js'
import { hoje } from './utils.js'

const Ctx = createContext(null)
const CHAVE = 'jalecos.matrizes.v1'

const arquivosEnviados = new Map()

function carregar() {
  try {
    const salvo = localStorage.getItem(CHAVE)
    if (salvo) return JSON.parse(salvo)
  } catch { /* sem localStorage: usa os dados de exemplo */ }
  return matrizesExemplo
}

export function MatrizesProvider({ children }) {
  const { notificar } = useAviso()
  const [matrizes, setMatrizes] = useState(carregar)

  useEffect(() => {
    try { localStorage.setItem(CHAVE, JSON.stringify(matrizes)) } catch { /* cota cheia */ }
  }, [matrizes])

  const promover = (versoes, versaoId) =>
    versoes.map((x) => {
      if (x.id === versaoId) return { ...x, situacao: 'vigente' }
      if (x.situacao === 'vigente') return { ...x, situacao: 'arquivada' }
      return x
    })

  const adicionarMatriz = (dados, versao) => {
    const id = 'm' + Date.now()
    const versaoId = `${id}#1`
    if (versao.arquivo) arquivosEnviados.set(versaoId, versao.arquivo)
    const nova = {
      id,
      nome: dados.nome,
      desenvolvedor: dados.desenvolvedor,
      observacao: dados.observacao,
      preview: dados.preview,
      versoes: [{
        id: versaoId, numero: 1, arquivoNome: versao.arquivoNome, formato: versao.formato,
        pontos: versao.pontos, data: hoje(), situacao: versao.vigente ? 'vigente' : 'revisao',
        observacao: '',
      }],
      usos: [],
    }
    setMatrizes((lista) => [nova, ...lista])
    return nova
  }

  const atualizarMatriz = (id, dados) =>
    setMatrizes((lista) => lista.map((m) => (m.id === id ? { ...m, ...dados } : m)))

  const adicionarVersao = (id, dados) =>
    setMatrizes((lista) => lista.map((m) => {
      if (m.id !== id) return m
      const numero = Math.max(...m.versoes.map((x) => x.numero)) + 1
      const versaoId = `${id}#${numero}`
      if (dados.arquivo) arquivosEnviados.set(versaoId, dados.arquivo)
      const nova = {
        id: versaoId, numero, arquivoNome: dados.arquivoNome, formato: dados.formato,
        pontos: dados.pontos, data: hoje(), situacao: 'revisao', observacao: dados.observacao || '',
      }
      const versoes = [...m.versoes, nova]
      return { ...m, versoes: dados.vigente ? promover(versoes, versaoId) : versoes }
    }))

  const tornarVigente = (id, versaoId) =>
    setMatrizes((lista) => lista.map((m) => (m.id === id ? { ...m, versoes: promover(m.versoes, versaoId) } : m)))

  const arquivarVersao = (id, versaoId) =>
    setMatrizes((lista) => lista.map((m) => (m.id !== id ? m : {
      ...m, versoes: m.versoes.map((x) => (x.id === versaoId && x.situacao !== 'vigente' ? { ...x, situacao: 'arquivada' } : x)),
    })))

  const baixar = (versao) => {
    const conteudo = arquivosEnviados.get(versao.id) || new Blob(
      [`Arquivo de matriz (demonstração)\nNome: ${versao.arquivoNome}\nFormato: ${versao.formato}\nPontos: ${versao.pontos}\n`],
      { type: 'application/octet-stream' },
    )
    const url = URL.createObjectURL(conteudo)
    const a = document.createElement('a')
    a.href = url
    a.download = versao.arquivoNome
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    notificar(`Arquivo "${versao.arquivoNome}" baixado.`)
  }

  return (
    <Ctx.Provider value={{ matrizes, adicionarMatriz, atualizarMatriz, adicionarVersao, tornarVigente, arquivarVersao, baixar }}>
      {children}
    </Ctx.Provider>
  )
}

export const useMatrizes = () => useContext(Ctx)
