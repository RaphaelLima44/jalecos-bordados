import { SITUACOES } from '../utils.js'

export default function SituacaoVersao({ versao, comNumero = false }) {
  const s = SITUACOES[versao.situacao]
  return (
    <span className={`selo selo-${s.classe}`}>
      <span className="selo-ponto" aria-hidden="true" />
      {comNumero ? `Versão ${versao.numero} · ${s.rotulo}` : s.rotulo}
    </span>
  )
}
