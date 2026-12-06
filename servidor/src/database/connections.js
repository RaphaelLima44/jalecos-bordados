// Pool de conexões com o MySQL: todos os repositórios usam este mesmo pool.
require('dotenv').config();
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    charset: 'utf8mb4',          // acentos (Clínica, Serviço)
    waitForConnections: true,
    connectionLimit: 10,
    decimalNumbers: true         // DECIMAL chega como número: o React soma e formata em R$
});

module.exports = pool;
