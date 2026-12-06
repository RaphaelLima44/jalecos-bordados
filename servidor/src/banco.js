import mysql from 'mysql2/promise';
import 'dotenv/config';

export const banco = mysql.createPool({
  host: process.env.BANCO_HOST ?? 'localhost',
  user: process.env.BANCO_USUARIO ?? 'root',
  password: process.env.BANCO_SENHA ?? '',
  database: process.env.BANCO_NOME ?? 'jalecosbordado',
  charset: 'utf8mb4',
});
