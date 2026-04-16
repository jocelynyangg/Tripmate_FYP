const { Pool } = require('pg');

const pool = new Pool({
    user: process.env.AZURE_PG_USER,
    host: process.env.AZURE_PG_SERVER,
    database: process.env.AZURE_PG_DATABASE,
    password: process.env.AZURE_PG_PASSWORD,
    ssl: { rejectUnauthorized: false },
});

async function testDbConnection() {
    try {
        const result = await pool.query('SELECT 1');
        return { connected: true, result: result.rows };
    } catch (error) {
        console.error('Database connection failed:', error);
        return { connected: false, error: error.message };
    }
};

module.exports = {
    query: (text, params) => pool.query(text, params),
    testDbConnection
};