// Campo para achar o cliente pelo nome, telefone ou CPF/CNPJ.
// Usado no pop-up "Novo pedido" e na troca de cliente do pedido em aberto.
//
//   <BuscaCliente escolhido={cliente} aoEscolher={setCliente} />
import { useState, useEffect } from 'react';

import Campo from './Campo.jsx';
import { api } from '../servicos/api.js';

export default function BuscaCliente({ escolhido, aoEscolher, id = 'busca-cliente' }) {
  const [busca, setBusca] = useState('');
  const [resultados, setResultados] = useState([]);
  const [procurando, setProcurando] = useState(false);
  const [erro, setErro] = useState('');

  // Espera a pessoa parar de digitar (300 ms) antes de perguntar ao servidor.
  // Sem isso, cada letra viraria uma ida ao banco.
  useEffect(() => {
    if (busca.trim().length < 2) {
      setResultados([]);
      return undefined;
    }
    const espera = setTimeout(() => {
      setProcurando(true);
      api
        .buscarClientesDoPedido(busca.trim())
        .then((lista) => {
          setResultados(lista);
          setErro('');
        })
        .catch((problema) => setErro(problema.message))
        .finally(() => setProcurando(false));
    }, 300);
    return () => clearTimeout(espera); // a pessoa digitou de novo: cancela a espera
  }, [busca]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div className="campos">
        <Campo
          id={id}
          rotulo="Cliente"
          obrigatorio
          largura="largo"
          ajuda={
            escolhido
              ? `Escolhido: ${escolhido.nome}${escolhido.telefone ? ` · ${escolhido.telefone}` : ''}`
              : 'Digite pelo menos 2 letras do nome, o telefone ou o CPF/CNPJ.'
          }
        >
          <input
            id={id}
            className="entrada"
            type="search"
            autoComplete="off"
            placeholder="Procurar cliente"
            value={busca}
            onChange={(evento) => setBusca(evento.target.value)}
          />
        </Campo>
      </div>

      {erro && <p className="entrar__erro">{erro}</p>}
      {procurando && <p className="texto-suave">Procurando...</p>}

      {!procurando && busca.trim().length >= 2 && resultados.length === 0 && !erro && (
        <p className="texto-suave">
          Nenhum cliente encontrado. Se for um cliente novo, cadastre-o na tela de Clientes primeiro.
        </p>
      )}

      {resultados.length > 0 && (
        <div className="busca-cliente__lista" role="group" aria-label="Clientes encontrados">
          {resultados.map((cliente) => (
            <button
              key={cliente.id}
              type="button"
              className="lista__botao"
              aria-pressed={escolhido?.id === cliente.id}
              onClick={() => aoEscolher(cliente)}
            >
              <span style={{ display: 'flex', flexDirection: 'column', textAlign: 'left' }}>
                <span className="destaque">{cliente.nome}</span>
                <span className="lista__detalhe">
                  {[cliente.telefone, cliente.documento].filter(Boolean).join(' · ')}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
