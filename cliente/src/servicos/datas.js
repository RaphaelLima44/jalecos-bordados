// Datas no formato que as pessoas leem. O servidor manda 'AAAA-MM-DD'.

/** '2026-12-06' vira '06/12/2026'. Vazio vira '—'. */
export function dataCurta(iso) {
  if (!iso) return '—';
  const [ano, mes, dia] = iso.slice(0, 10).split('-');
  return `${dia}/${mes}/${ano}`;
}

/** Hoje como 'AAAA-MM-DD', no horário do computador. */
export function hojeIso() {
  return new Date().toLocaleDateString('sv-SE');
}

/** Primeiro dia do mês de uma data, como 'AAAA-MM-DD'. mesesAtras=1 é o mês passado. */
export function inicioDoMes(mesesAtras = 0) {
  const data = new Date();
  data.setDate(1);
  data.setMonth(data.getMonth() - mesesAtras);
  return data.toLocaleDateString('sv-SE');
}

/** A data de N dias atrás, como 'AAAA-MM-DD'. */
export function diasAtras(dias) {
  const data = new Date();
  data.setDate(data.getDate() - dias);
  return data.toLocaleDateString('sv-SE');
}
