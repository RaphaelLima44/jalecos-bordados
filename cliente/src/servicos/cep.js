// Consulta de endereço via API pública ViaCEP.
export async function buscarCep(cepDigitado) {
  const apenasNumeros = String(cepDigitado).replace(/\D/g, '');

  if (apenasNumeros.length !== 8) {
    throw new Error('Informe um CEP válido com 8 dígitos.');
  }

  const resposta = await fetch(`https://viacep.com.br/ws/${apenasNumeros}/json/`);

  if (!resposta.ok) {
    throw new Error('Não foi possível consultar o CEP no momento.');
  }

  const dados = await resposta.json();

  if (dados.erro) {
    throw new Error('CEP não encontrado.');
  }

  return {
    cep: dados.cep || cepDigitado,
    logradouro: dados.logradouro || '',
    bairro: dados.bairro || '',
    municipio: dados.localidade || '',
    uf: dados.uf || '',
  };
}