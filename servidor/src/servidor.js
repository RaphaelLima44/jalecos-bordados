import express from 'express';
import cors from 'cors';
import 'dotenv/config';

import rotasProdutos from './rotas/produtos.js';
import rotasPedidos from './rotas/pedidos.js';

const app = express();

app.use(cors());
app.use(express.json());

app.use('/produtos', rotasProdutos);
app.use('/pedidos', rotasPedidos);

app.use((erro, req, res, next) => {
  console.error(erro);
  res.status(500).json({ erro: 'Algo deu errado no servidor.' });
});

const PORTA = process.env.PORTA ?? 3000;
app.listen(PORTA, () => console.log(`API rodando em http://localhost:${PORTA}`));
