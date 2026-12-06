// Topo das três telas da Área da proprietária: título, subtítulo e as abas.
//
//   <SuperAdminAbas subtitulo="Números de novembro">
//     <button className="botao">Ação da direita</button>
//   </SuperAdminAbas>
//
// Cada aba é uma rota (e não um estado escondido na tela) para que o botão
// Voltar do navegador e um link salvo levem direto à aba certa.
//
// Conceder permissão a funcionário NÃO fica aqui: é na tela de funcionário.
import { NavLink } from 'react-router-dom';

import CabecalhoPagina from './CabecalhoPagina.jsx';
import '../estilos/superAdmin.css';

const ABAS = [
  { rotulo: 'Visão geral', destino: '/super-admin' },
  { rotulo: 'Tabelas de preço', destino: '/super-admin/precos' },
  { rotulo: 'Filiais e almoxarifados', destino: '/super-admin/filiais' },
];

export default function SuperAdminAbas({ subtitulo, children }) {
  return (
    <>
      <CabecalhoPagina titulo="Área da proprietária" subtitulo={subtitulo}>
        {children}
      </CabecalhoPagina>

      <nav className="abas" aria-label="Partes da área da proprietária">
        {ABAS.map((aba) => (
          <NavLink
            key={aba.destino}
            to={aba.destino}
            // end: "Visão geral" (/super-admin) não acende nas outras abas.
            end
            className={({ isActive }) => (isActive ? 'abas__item abas__item--ativa' : 'abas__item')}
          >
            {aba.rotulo}
          </NavLink>
        ))}
      </nav>
    </>
  );
}
