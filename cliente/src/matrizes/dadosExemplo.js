const v = (numero, arquivoNome, formato, pontos, data, situacao, obs = '') => ({
  id: `${arquivoNome}#${numero}`, numero, arquivoNome, formato, pontos, data, situacao, observacao: obs,
})

export const matrizesExemplo = [
  {
    id: 'm1',
    nome: 'Brasão Medicina 2026/2',
    desenvolvedor: 'Equipe interna',
    observacao: 'Brasão da turma, aplicado na manga.',
    preview: '',
    versoes: [
      v(1, 'medicina-2026-2-v1.emb', 'EMB', 13900, '2026-08-10', 'arquivada', 'Primeira versão enviada pelo representante.'),
      v(2, 'medicina-2026-2-v2.emb', 'EMB', 14050, '2026-08-24', 'arquivada', 'Contorno ajustado.'),
      v(3, 'medicina-2026-2.emb', 'EMB', 14280, '2026-09-15', 'vigente', 'Aprovada após a prova das amostras.'),
    ],
    usos: [{ pedido: '2026-0423', cliente: 'Turma Medicina 2026/2', situacao: 'Em produção' }],
  },
  {
    id: 'm2',
    nome: 'Logo Hospital Santa Clara',
    desenvolvedor: 'Terceirizado',
    observacao: '',
    preview: '',
    versoes: [
      v(1, 'santa-clara-v1.dst', 'DST', 9480, '2026-03-05', 'arquivada'),
      v(2, 'santa-clara.dst', 'DST', 9640, '2026-04-20', 'vigente', 'Cor da linha corrigida.'),
    ],
    usos: [{ pedido: '2026-0418', cliente: 'Hospital Santa Clara', situacao: 'Em produção' }],
  },
  {
    id: 'm3',
    nome: 'Logo Clínica Vida Plena',
    desenvolvedor: 'Equipe interna',
    observacao: '',
    preview: '',
    versoes: [v(1, 'vida-plena.emb', 'EMB', 7120, '2026-05-12', 'vigente')],
    usos: [{ pedido: '2026-0431', cliente: 'Clínica Vida Plena', situacao: 'Negociação' }],
  },
  {
    id: 'm4',
    nome: 'Brasão Enfermagem 2026/1',
    desenvolvedor: 'Equipe interna',
    observacao: '',
    preview: '',
    versoes: [
      v(1, 'enfermagem-2026-1-v1.emb', 'EMB', 12400, '2026-02-02', 'arquivada'),
      v(2, 'enfermagem-2026-1-v2.emb', 'EMB', 12650, '2026-02-16', 'arquivada'),
      v(3, 'enfermagem-2026-1-v3.emb', 'EMB', 12780, '2026-03-01', 'arquivada'),
      v(4, 'enfermagem-2026-1.emb', 'EMB', 12900, '2026-03-14', 'vigente', 'Ajuste final de densidade.'),
    ],
    usos: [],
  },
  {
    id: 'm5',
    nome: 'Logo Laboratório Bioanálise',
    desenvolvedor: 'Terceirizado',
    observacao: 'Aguardando conferência da produção.',
    preview: '',
    versoes: [v(1, 'bioanalise.dst', 'DST', 6350, '2026-11-18', 'revisao', 'Enviada pela empresa terceirizada.')],
    usos: [],
  },
  {
    id: 'm6',
    nome: 'Brasão Odontologia 2025/2',
    desenvolvedor: 'Equipe interna',
    observacao: 'Turma já formada.',
    preview: '',
    versoes: [
      v(1, 'odonto-2025-2-v1.emb', 'EMB', 11200, '2025-08-20', 'arquivada'),
      v(2, 'odonto-2025-2.emb', 'EMB', 11470, '2025-09-04', 'arquivada'),
    ],
    usos: [],
  },
]

export const FONTES = ['Script', 'Bastão', 'Clássica', 'Itálica']
export const CORES_LINHA = ['Branco', 'Azul-marinho', 'Dourado', 'Preto', 'Vinho', 'Verde']
export const LOCALIZACOES = ['Bolso', 'Manga', 'Costas']
