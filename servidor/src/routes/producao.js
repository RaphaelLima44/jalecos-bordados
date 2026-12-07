const { Router } = require('express');

const banco = require('../database/connections');
const { exigirLogin } = require('../middlewares/acesso');
const { hojeNaEmpresa } = require('../servicos/periodo');

const rotas = Router();

const MINUTOS_POR_DIA = 480;
const DIA_VALIDO = /^\d{4}-\d{2}-\d{2}$/;

const SITUACOES = {
  Pendente: 'Pendente',
  'Em andamento': 'Em execução',
  Concluida: 'Concluída',
};

function duracao(minutos) {
  if (!minutos) return '';
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  if (horas === 0) return `${resto}min`;
  return `${horas}h${String(resto).padStart(2, '0')}`;
}

function textoDaMatriz(tarefa) {
  if (tarefa.tipo !== 'Bordado') return 'Costura';
  if (tarefa.matriz) return `Matriz ${tarefa.matriz}`;
  if (tarefa.textoBordado) return `Sem matriz · bordado de nome "${tarefa.textoBordado}"`;
  return 'Sem matriz';
}

rotas.get('/', exigirLogin, async (req, res, next) => {
  try {
    const hoje = hojeNaEmpresa();
    const dia = DIA_VALIDO.test(req.query.dia ?? '') ? req.query.dia : hoje;

    const [linhas] = await banco.query(`
      SELECT t.IdTarefa AS id,
             DATE_FORMAT(t.DataHoraInicio, '%H:%i') AS hora,
             t.TempoEstimado AS minutos,
             t.Nome AS titulo,
             t.Tipo AS tipo,
             t.Status AS status,
             t.Maquina AS maquina,
             t.Unidade AS unidade,
             ios.Quantidade AS pecas,
             CONCAT(YEAR(p.DataPedido), '-', LPAD(p.NumeroPedido, 4, '0')) AS pedido,
             c.Nome AS cliente,
             m.Nome AS matriz,
             b.Texto AS textoBordado,
             f.Nome AS responsavel
      FROM Tarefas t
      LEFT JOIN ItensOrdemServico ios ON ios.IdItemOS = t.fk_ItensOrdemServico_IdItemOS
      LEFT JOIN ItemPedido ip ON ip.IdItem = ios.fk_ItemPedido_IdItem
      LEFT JOIN Pedido p ON p.NumeroPedido = ip.fk_Pedido_NumeroPedido
      LEFT JOIN Clientes c ON c.IdCliente = p.fk_Cliente_IdCliente
      LEFT JOIN Bordado b ON b.IdBordado = ip.fk_Bordado_IdBordado
      LEFT JOIN Matriz m ON m.IdMatriz = b.fk_Matriz_IdMatriz
      LEFT JOIN Funcionarios f ON f.Matricula = t.fk_Funcionarios_Matricula
      WHERE t.Status <> 'Cancelada'
        AND (
          DATE(t.DataHoraInicio) = ?
          OR (? = ? AND t.Status IN ('Pendente', 'Em andamento')
              AND (t.DataHoraInicio IS NULL OR DATE(t.DataHoraInicio) < ?))
        )
      ORDER BY t.DataHoraInicio IS NULL, t.DataHoraInicio, t.IdTarefa`,
      [dia, dia, hoje, dia]);

    const tarefas = linhas.map((tarefa) => ({
      id: tarefa.id,
      hora: tarefa.hora ?? '—',
      duracao: duracao(tarefa.minutos),
      titulo: tarefa.pecas ? `${tarefa.titulo} · ${tarefa.pecas} peças` : tarefa.titulo,
      pedido: tarefa.pedido ? `Pedido ${tarefa.pedido}` : 'Sem pedido',
      cliente: tarefa.cliente ?? '',
      matriz: textoDaMatriz(tarefa),
      maquina: tarefa.maquina ?? (tarefa.tipo === 'Costura' ? 'Costura' : 'Sem máquina'),
      responsavel: tarefa.responsavel ?? 'Sem responsável',
      unidade: tarefa.unidade ?? '',
      situacao: SITUACOES[tarefa.status] ?? tarefa.status,
    }));

    const maquinas = [];
    for (const tarefa of linhas) {
      if (!tarefa.maquina) continue;
      let maquina = maquinas.find((item) => item.nome === tarefa.maquina);
      if (!maquina) {
        maquina = {
          id: maquinas.length + 1,
          nome: tarefa.maquina,
          detalhe: tarefa.unidade ?? '',
          minutosOcupados: 0,
          minutosDisponiveis: MINUTOS_POR_DIA,
        };
        maquinas.push(maquina);
      }
      maquina.minutosOcupados += tarefa.minutos ?? 0;
    }

    res.json({ dia, maquinas, tarefas });
  } catch (erro) {
    next(erro);
  }
});

module.exports = rotas;
