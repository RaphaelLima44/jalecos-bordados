// O menu azul da esquerda. Aparece igual em todas as telas internas (RNF-10).
//
// ESTA É A PEÇA MAIS COMPARTILHADA DO PROJETO. Se você vai mexer aqui,
// avise o grupo antes: seis pessoas editando o mesmo arquivo é conflito
// garantido no merge.
//
// Para acrescentar uma tela ao menu, basta uma linha na lista ITENS abaixo.
import { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';

import Icone from './Icone.jsx';
import { api } from '../servicos/api.js';

// A lista é só dado: rótulo, endereço e nome do ícone. Nada de cor aqui.
// Qual item fica branco é o CSS que decide, pela classe --ativo.
const ITENS = [
  { rotulo: 'Painel', destino: '/', icone: 'painel' },
  { rotulo: 'Pedidos', destino: '/pedidos', icone: 'pedidos' },
  { rotulo: 'Clientes', destino: '/clientes', icone: 'clientes' },
  { rotulo: 'Produtos', destino: '/produtos', icone: 'produtos' },
  { rotulo: 'Estoque', destino: '/estoque', icone: 'estoque' },
  { rotulo: 'Produção', destino: '/producao', icone: 'producao' },
  { rotulo: 'Matrizes', destino: '/matrizes', icone: 'matrizes' },
  { rotulo: 'Funcionários', destino: '/funcionarios', icone: 'funcionarios', permissao: 'cadastrar_funcionario' },
  // soProprietaria: o item some para quem não é a proprietária (super admin).
  { rotulo: 'Área da proprietária', destino: '/super-admin', icone: 'cadeado', soProprietaria: true },
];

const ESTILO_BOTAO_SAIR = {
  width: '100%',
  background: 'none',
  border: 0,
  cursor: 'pointer',
  fontFamily: 'inherit',
  textAlign: 'left',
};

export default function MenuLateral() {
  const navegar = useNavigate();
  const [usuario, setUsuario] = useState(null);

  useEffect(() => {
    api
      .eu()
      .then(setUsuario)
      .catch((falha) => {
        if (falha.status === 401) navegar('/entrar');
      });
  }, [navegar]);

  async function sair() {
    try {
      await api.sair();
    } finally {
      navegar('/entrar');
    }
  }

  const ehProprietaria = Boolean(usuario?.admin);
  const itensVisiveis = ITENS.filter((item) => {
    if (item.soProprietaria) return ehProprietaria;
    if (item.permissao) return ehProprietaria || Boolean(usuario?.permissoes?.includes(item.permissao));
    return true;
  });

  return (
    <nav className="menu" aria-label="Menu principal">
      <div className="menu__marca">
        <div className="menu__nome">Jalecos Bordados</div>
        <div className="menu__unidade">{usuario?.unidade?.nome ?? ''}</div>
      </div>

      <div className="menu__lista">
        {/* .map() transforma cada item da lista em um link.
            O key é obrigatório e precisa ser único: é como o React sabe
            qual item mudou quando a lista muda. */}
        {itensVisiveis.map((item) => (
          <NavLink
            key={item.destino}
            to={item.destino}
            // NavLink sabe sozinho se a rota atual é a dele e passa isActive.
            // "end" faz o item Painel (/) só acender em /, não em /pedidos.
            end={item.destino === '/'}
            className={({ isActive }) =>
              isActive ? 'menu__item menu__item--ativo' : 'menu__item'
            }
          >
            <Icone nome={item.icone} />
            {item.rotulo}
          </NavLink>
        ))}
      </div>

      <div className="menu__rodape">
        <div className="menu__usuario">
          <div className="menu__usuario-nome">{usuario?.nome ?? ''}</div>
          <div className="menu__usuario-papel">
            {usuario ? (usuario.admin ? 'Administrador' : 'Funcionário') : ''}
          </div>
        </div>
        <button type="button" className="menu__item" onClick={sair} style={ESTILO_BOTAO_SAIR}>
          <Icone nome="sair" tamanho={20} />
          Sair da conta
        </button>
      </div>
    </nav>
  );
}
