import Icone from './Icone.jsx'

export default function PreviaMatriz({ matriz, grande = false }) {
  const classe = 'mz-previa' + (grande ? ' mz-previa-grande' : '')
  if (matriz.preview) {
    return (
      <div className={classe}>
        <img src={matriz.preview} alt={`Pré-visualização da matriz ${matriz.nome}`} />
      </div>
    )
  }
  return (
    <div className={classe + ' mz-previa-vazia'} role="img" aria-label="Matriz sem imagem de pré-visualização">
      <Icone nome="imagem" tamanho={grande ? 44 : 36} />
      <span>[PRÉVIA DA MATRIZ]</span>
    </div>
  )
}
