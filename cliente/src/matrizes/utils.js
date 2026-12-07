export const FORMATOS = ['DST', 'PES', 'EMB', 'JEF', 'EXP', 'VP3', 'HUS', 'XXX']
export const EXTENSOES = Object.fromEntries(FORMATOS.map((f) => [f.toLowerCase(), f]))
export const ACEITA_ARQUIVO = FORMATOS.map((f) => '.' + f.toLowerCase()).join(',')

export const DESENVOLVEDORES = ['Equipe interna', 'Terceirizado']

export const LIMITE_NOME = 50
export const LIMITE_OBSERVACAO = 500

export const SITUACOES = {
  vigente: { rotulo: 'vigente', classe: 'ok' },
  revisao: { rotulo: 'em revisão', classe: 'aviso' },
  arquivada: { rotulo: 'arquivada', classe: 'neutro' },
}

export function hoje() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export const fmtData = (iso) => (iso ? iso.split('-').reverse().join('/') : '')
export const fmtPontos = (n) => Number(n || 0).toLocaleString('pt-BR')

export const versaoVigente = (m) =>
  m.versoes?.find((v) => v.situacao === 'vigente');

export function versaoExibida(m) {
  return (
    versaoVigente(m) ??
    [...(m.versoes || [])].sort((a, b) => b.numero - a.numero)[0] ??
    {
      id: null,
      numero: 0,
      arquivoNome: 'Sem arquivo cadastrado',
      formato: '—',
      pontos: m.pontos || 0,
      data: '',
      situacao: 'revisao',
      observacao: '',
    }
  );
}

export function formatoDoArquivo(nome) {
  return EXTENSOES[nome.split('.').pop().toLowerCase()]
}
