import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Field from '../components/Field.jsx'
import Icone from '../components/Icone.jsx'
import { useAviso } from '../context/AvisoContext.jsx'
import { useMatrizes } from '../MatrizesContext.jsx'
import {
  ACEITA_ARQUIVO, DESENVOLVEDORES, FORMATOS, LIMITE_NOME, LIMITE_OBSERVACAO, formatoDoArquivo,
} from '../utils.js'

const MAX_IMAGEM = 1024 * 1024 

export default function MatrizFormPage() {
  const { id } = useParams();
  const { matrizes, carregando } = useMatrizes();

  if (carregando) {
    return (
      <div className="card empty">
        <p>Carregando matriz...</p>
      </div>
    );
  }

  const edicao = id
    ? matrizes.find((m) => String(m.id) === String(id))
    : null;

  if (id && !edicao) {
    return (
      <div className="card empty">
        <p><strong>Matriz não encontrada.</strong></p>
        <Link to="/matrizes" className="btn btn-primary">
          Voltar para a lista
        </Link>
      </div>
    );
  }

  return <Formulario key={id ?? 'nova'} edicao={edicao} />;
}
function Formulario({ edicao }) {
  const navigate = useNavigate()
  const { notificar } = useAviso()
  const { matrizes, adicionarMatriz, atualizarMatriz } = useMatrizes()
  const [salvando, setSalvando] = useState(false);

  const [f, setF] = useState(() => edicao
    ? { nome: edicao.nome, desenvolvedor: edicao.desenvolvedor, observacao: edicao.observacao || '', preview: edicao.preview || '' }
    : { nome: '', desenvolvedor: '', observacao: '', preview: '', arquivo: null, formato: '', pontos: '', vigente: true })
  const [erros, setErros] = useState({})

  const set = (campo) => (e) => setF((x) => ({ ...x, [campo]: e.target.value }))

  const escolherArquivo = (arquivo) => {
    if (!arquivo) return
    if (arquivo.size > 16 * 1024 * 1024) {
  setErros((e) => ({
    ...e,
    arquivo: 'O arquivo deve ter no máximo 16 MB.',
  }));
  return;
}

    const formato = formatoDoArquivo(arquivo.name)
    if (!formato) {
      setErros((e) => ({ ...e, arquivo: `Formato não reconhecido. Use ${FORMATOS.join(', ')}.` }))
      return
    }
    setErros((e) => ({ ...e, arquivo: undefined, formato: undefined }))
    setF((x) => ({ ...x, arquivo, formato }))
  }

  const escolherImagem = (e) => {
    const arquivo = e.target.files?.[0]
    if (!arquivo) return
    if (!arquivo.type.startsWith('image/')) {
      setErros((x) => ({ ...x, preview: 'Envie uma imagem (PNG ou JPG).' }))
      return
    }
    if (arquivo.size > MAX_IMAGEM) {
      setErros((x) => ({ ...x, preview: 'A imagem deve ter no máximo 1 MB.' }))
      return
    }
    const leitor = new FileReader()
    leitor.onload = () => {
      setErros((x) => ({ ...x, preview: undefined }))
      setF((x) => ({ ...x, preview: leitor.result }))
    }
    leitor.readAsDataURL(arquivo)
  }

  const validar = () => {
    const e = {}
    const nome = f.nome.trim()
    if (!nome) e.nome = 'Informe o nome da matriz.'
    else if (matrizes.some((m) => m.id !== edicao?.id && m.nome.toLowerCase() === nome.toLowerCase())) {
      e.nome = 'Já existe uma matriz com este nome. Para atualizá-la, abra "Ver versões" e envie uma nova versão.'
    }
    if (!f.desenvolvedor) e.desenvolvedor = 'Escolha quem fez a matriz.'
    if (!edicao) {
      if (!f.arquivo) e.arquivo = 'Envie o arquivo da matriz.'
      if (!f.formato) e.formato = 'Escolha o formato do arquivo.'
      if (!(Number.isInteger(Number(f.pontos)) && Number(f.pontos) > 0)) e.pontos = 'Informe o número de pontos (inteiro, maior que zero).'
    }
    setErros(e)
    return Object.keys(e).length === 0
  }

  const salvar = async (ev) => {
  ev.preventDefault();

  if (!validar()) {
    notificar('Corrija os campos destacados antes de salvar.', 'erro');
    return;
  }

  const dados = {
    nome: f.nome.trim(),
    desenvolvedor: f.desenvolvedor,
    observacao: f.observacao.trim(),
    preview: f.preview || '',
  };

  setSalvando(true);

  try {
    if (edicao) {
      await atualizarMatriz(edicao.id, dados);

      notificar('Dados da matriz atualizados.');
      navigate(`/matrizes/${edicao.id}/versoes`);
    } else {
      const nova = await adicionarMatriz(dados, {
        arquivo: f.arquivo,
        arquivoNome: f.arquivo.name,
        formato: f.formato,
        pontos: Number(f.pontos),
        vigente: f.vigente,
      });

      notificar(
        f.vigente
          ? 'Matriz enviada e marcada como vigente.'
          : 'Matriz enviada e deixada em revisão.'
      );

      navigate(`/matrizes/${nova.id}/versoes`);
    }
  } catch (problema) {
    notificar(problema.message, 'erro');
    setErros((atuais) => ({
      ...atuais,
      geral: problema.message,
    }));
  } finally {
    setSalvando(false);
  }
};

  return (
    <>
      <Link to={edicao ? `/matrizes/${edicao.id}/versoes` : '/matrizes'} className="voltar">
        <Icone nome="voltar" /> Voltar
      </Link>
      <div className="page-head">
        <h1>{edicao ? 'Editar dados da matriz' : 'Enviar nova matriz'}</h1>
      </div>

      <form className="card form" onSubmit={salvar} noValidate>
        <div className="mz-colunas">
          <div>
            <Field label="Nome da matriz" htmlFor="nome" erro={erros.nome} obrigatorio
              dica="Inclua a turma ou a instituição. Ex.: Brasão Medicina 2026/2">
              <input id="nome" value={f.nome} onChange={set('nome')} maxLength={LIMITE_NOME} />
            </Field>

            <Field label="Feita por" htmlFor="desenvolvedor" erro={erros.desenvolvedor} obrigatorio>
              <select id="desenvolvedor" value={f.desenvolvedor} onChange={set('desenvolvedor')}>
                <option value="">Escolha...</option>
                {DESENVOLVEDORES.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </Field>

            {!edicao && (
              <>
                <Field label="Arquivo da matriz" htmlFor="arquivo" erro={erros.arquivo} obrigatorio
                  dica="O formato é identificado pelo nome do arquivo.">
                  <div className="mz-envio"
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => { e.preventDefault(); escolherArquivo(e.dataTransfer.files?.[0]) }}>
                    <input id="arquivo" type="file" accept={ACEITA_ARQUIVO}
                      onChange={(e) => escolherArquivo(e.target.files?.[0])} />
                    {f.arquivo
                      ? <p><strong>{f.arquivo.name}</strong> ({(f.arquivo.size / 1024).toFixed(1)} KB)</p>
                      : <p>Arraste o arquivo para cá ou clique para escolher</p>}
                  </div>
                </Field>

                <div className="linha2">
                  <Field label="Formato" htmlFor="formato" erro={erros.formato} obrigatorio>
                    <select id="formato" value={f.formato} onChange={set('formato')}>
                      <option value="">Escolha...</option>
                      {FORMATOS.map((x) => <option key={x} value={x}>{x}</option>)}
                    </select>
                  </Field>
                  <Field label="Número de pontos" htmlFor="pontos" erro={erros.pontos} obrigatorio>
                    <input id="pontos" type="number" min="1" step="1" inputMode="numeric" value={f.pontos} onChange={set('pontos')} />
                  </Field>
                </div>
              </>
            )}

            <Field label="Observação" htmlFor="observacao" dica="Opcional.">
              <textarea id="observacao" rows={3} maxLength={LIMITE_OBSERVACAO} value={f.observacao} onChange={set('observacao')} />
            </Field>

            {!edicao && (
              <label className="check">
                <input type="checkbox" checked={f.vigente} onChange={(e) => setF({ ...f, vigente: e.target.checked })} />
                Usar esta matriz a partir de agora (versão vigente)
              </label>
            )}
          </div>

          <div>
            <Field label="Imagem de pré-visualização" htmlFor="imagem" erro={erros.preview}
              dica="Opcional. PNG ou JPG, até 1 MB.">
              <div className="mz-previa mz-previa-grande mz-previa-form">
                {f.preview
                  ? <img src={f.preview} alt="Pré-visualização da matriz" />
                  : <div className="mz-previa-vazia-interna"><Icone nome="imagem" tamanho={44} /><span>[PRÉVIA DA MATRIZ]</span></div>}
              </div>
              <input id="imagem" type="file" accept="image/png,image/jpeg" onChange={escolherImagem} />
            </Field>
            {edicao && (
              <p className="nota">Para trocar o arquivo da matriz, envie uma <strong>nova versão</strong> em "Ver versões". Assim o histórico fica guardado.</p>
            )}
          </div>
        </div>
            {erros.geral && (
  <p className="erro" role="alert">
    {erros.geral}
  </p>
)}
        <div className="form-acoes">
          <Link to={edicao ? `/matrizes/${edicao.id}/versoes` : '/matrizes'} className="btn">Cancelar</Link>
          <button
  type="submit"
  className="btn btn-primary btn-lg"
  disabled={salvando}
>
  {salvando
    ? 'Salvando...'
    : edicao
      ? 'Salvar alterações'
      : 'Enviar matriz'}
</button>
        </div>
      </form>
    </>
  )
}
