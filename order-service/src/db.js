const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});
// Buat tabel kalau belum ada
async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS orders (
      id          SERIAL PRIMARY KEY,
      user_id     VARCHAR(64)    NOT NULL,
      total       NUMERIC(12, 2) NOT NULL,
      created_at  TIMESTAMPTZ    NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS order_items (
      id            SERIAL PRIMARY KEY,
      order_id      INTEGER        NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id    INTEGER        NOT NULL,
      product_name  VARCHAR(150)   NOT NULL,
      price         NUMERIC(12, 2) NOT NULL,
      quantity      INTEGER        NOT NULL
    );
  `);
  console.log('Tabel orders dan order_items siap');
}
module.exports = { pool, initDb };