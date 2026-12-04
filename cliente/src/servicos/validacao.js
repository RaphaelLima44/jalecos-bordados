// Máscaras e validações de formulários do sistema.

export function apenasDigitos(valor) {
  return String(valor ?? '').replace(/\D/g, '');
}

export function mascaraCpf(valor) {
  const digitos = apenasDigitos(valor).slice(0, 11);
  return digitos
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2') .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
}

export function mascaraCnpj(valor) {
  const digitos = apenasDigitos(valor).slice(0, 14);
  return digitos
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2');
}

export function mascaraCep(valor) {
  const digitos = apenasDigitos(valor).slice(0, 8);
  return digitos.replace(/(\d{5})(\d)/, '$1-$2');
}

export function mascaraTelefone(valor) {
  const digitos = apenasDigitos(valor).slice(0, 11);
  if (digitos.length <= 2) return digitos;
  if (digitos.length <= 6) return `(${digitos.slice(0, 2)}) ${digitos.slice(2)}`;
  if (digitos.length <= 10) {
    return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 6)}-${digitos.slice(6)}`;
  }
  return `(${digitos.slice(0, 2)}) ${digitos.slice(2, 7)}-${digitos.slice(7)}`;
}

export function cpfValido(cpf) {
  const digitos = apenasDigitos(cpf);
  if (digitos.length !== 11 || /^(\d)\1+$/.test(digitos)) return false;

  let soma = 0;
  for (let i = 0; i < 9; i++) soma += Number(digitos[i]) * (10 - i);
  let resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== Number(digitos[9])) return false;

  soma = 0;
  for (let i = 0; i < 10; i++) soma += Number(digitos[i]) * (11 - i);
  resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  return resto === Number(digitos[10]);
}

export function cnpjValido(cnpj) {
  const digitos = apenasDigitos(cnpj);
  if (digitos.length !== 14 || /^(\d)\1+$/.test(digitos)) return false;

  const pesos1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const pesos2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

  let soma = 0;
  for (let i = 0; i < 12; i++) soma += Number(digitos[i]) * pesos1[i];
  let resto = soma % 11;
  const dv1 = resto < 2 ? 0 : 11 - resto;
  if (dv1 !== Number(digitos[12])) return false;

  soma = 0;
  for (let i = 0; i < 13; i++) soma += Number(digitos[i]) * pesos2[i];
  resto = soma % 11;
  const dv2 = resto < 2 ? 0 : 11 - resto;
  return dv2 === Number(digitos[13]);
}

/** Valida os campos do cliente e devolve um objeto com os erros encontrados. */
export function validarCliente(dados, telefones) {
  const erros = {};

  if (dados.pessoa === 'fisica') {
    if (!dados.nome.trim()) {
      erros.nome = 'Informe o nome completo do cliente.';
    }
    if (dados.cpf && !cpfValido(dados.cpf)) {
      erros.cpf = 'CPF inválido. Verifique os 11 dígitos.';
    }
  } else {
    if (!dados.razaoSocial.trim()) {
      erros.razaoSocial = 'Informe a razão social da empresa.';
    }
    if (dados.cnpj && !cnpjValido(dados.cnpj)) {
      erros.cnpj = 'CNPJ inválido. Verifique os 14 dígitos.';
    }
  }

  const telefonesPreenchidos = telefones.filter((t) => apenasDigitos(t.numero).length > 0);
  if (telefonesPreenchidos.length === 0) {
    erros.telefones = 'Informe pelo menos um telefone de contato.';
  } else if (telefonesPreenchidos.some((t) => apenasDigitos(t.numero).length < 10)) {
    erros.telefones = 'Todo telefone preenchido precisa ter DDD + número (10 ou 11 dígitos).';
  }

  if (dados.cep && apenasDigitos(dados.cep).length !== 8) {
    erros.cep = 'O CEP precisa ter 8 dígitos.';
  }

  return erros;
}