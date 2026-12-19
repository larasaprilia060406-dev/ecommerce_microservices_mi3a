const express = require('express');
const { pool, initDb } = require('./db');

const app = express();
app.use(express.json());
const PORT = process.env.PORT || 3000;
const PRODUCT_URL = process.env.PRODUCT_SERVICE_URL || 'http://localhost:8000';
// Format response sama dengan product-service
const ok = (res, status, message, data = null) => res.status(status).json({ success: true, message, data });
const fail = (res, status, message) => res.status(status).json({ success: false, message });
// Panggil product-service (Laravel). Timeout 3 detik supaya tidak menunggu selamanya.
async function callProduct(path, quantity) {
    const res = await fetch(`${PRODUCT_URL}/api/products/${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ quantity }),
        signal: AbortSignal.timeout(3000),
    });
    const body = await res.json();
    if (!res.ok) {
        const err = new Error(body.message || 'Product service error');
        err.status = res.status;
        throw err;
    }
    return body.data; // data produk: id, name, price, stock
}
// ---------- ENDPOINT ----------
app.get('/health', (req, res) => res.json({ status: 'ok' }));
// POST /orders
// body: { "user_id": "user-1", "items": [ { "product_id": 1, "quantity": 2 } ] }
app.post('/orders', async (req, res) => {
    const { user_id, items } = req.body;
    // 1. Validasi
    if (!user_id || !Array.isArray(items) || items.length === 0) {
        return fail(res, 400, 'user_id dan items wajib diisi');
    }
    // 2. Kurangi stok di product-service satu per satu
    const reserved = []; // item yang stoknya sudah berhasil dikurangi
    try {
        for (const item of items) {
            const product = await callProduct(`${item.product_id}/reduce-stock`, item.quantity);
            reserved.push({
                product_id: product.id,
                product_name: product.name,
                price: product.price,
                quantity: item.quantity,
            });
        }
    } catch (err) {
        // Gagal di tengah jalan: kembalikan stok yang sudah terlanjur dikurangi
        for (const r of reserved) {
            await callProduct(`${r.product_id}/restore-stock`, r.quantity).catch(() => { });
        }
        return fail(res, err.status || 503, `Order gagal: ${err.message}`);
    }
    // 3. Simpan order + item dalam SATU transaksi
    const total = reserved.reduce((sum, r) => sum + r.price * r.quantity, 0);
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const { rows } = await client.query(
            'INSERT INTO orders (user_id, total) VALUES ($1, $2) RETURNING *',
            [user_id, total]
        );
        const order = rows[0];
        for (const r of reserved) {
            await client.query(
                `INSERT INTO order_items (order_id, product_id, product_name, price, quantity)
         VALUES ($1, $2, $3, $4, $5)`,
                [order.id, r.product_id, r.product_name, r.price, r.quantity]
            );
        }
        await client.query('COMMIT');
        return ok(res, 201, 'Order berhasil dibuat', { ...order, total, items: reserved });
    } catch (err) {
        await client.query('ROLLBACK');
        // Database gagal: stok juga harus dikembalikan
        for (const r of reserved) {
            await callProduct(`${r.product_id}/restore-stock`, r.quantity).catch(() => { });
        }
        console.error(err);
        return fail(res, 500, 'Gagal menyimpan order');
    } finally {
        client.release();
    }
});
// GET /orders?user_id=user-1
app.get('/orders', async (req, res) => {
    const { user_id } = req.query;
    if (!user_id) return fail(res, 400, 'Query user_id wajib diisi');
    try {
        const { rows } = await pool.query(
            'SELECT id, user_id, total::float AS total, created_at FROM orders WHERE user_id = $1 ORDER BY id DESC',
            [user_id]
        );
        return ok(res, 200, 'Daftar order', rows);
    } catch (err) {
        console.error(err);
        return fail(res, 500, 'Gagal mengambil order');
    }
});
// GET /orders/:id
app.get('/orders/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return fail(res, 400, 'ID order tidak valid');
    try {
        const { rows } = await pool.query(
            'SELECT id, user_id, total::float AS total, created_at FROM orders WHERE id = $1',
            [id]
        );
        if (rows.length === 0) return fail(res, 404, 'Order tidak ditemukan');
        const items = await pool.query(
            `SELECT product_id, product_name, price::float AS price, quantity
       FROM order_items WHERE order_id = $1 ORDER BY id`,
            [id]
        );
        return ok(res, 200, 'Detail order', { ...rows[0], items: items.rows });
    } catch (err) {
        console.error(err);
        return fail(res, 500, 'Gagal mengambil order');
    }
});
// GET /orders/by-product/:product_id
app.get('/orders/by-product/:product_id', async (req, res) => {
    const productId = Number(req.params.product_id);

    if (!Number.isInteger(productId) || productId <= 0) {
        return fail(res, 400, 'ID produk tidak valid');
    }

    try {
        const { rows } = await pool.query(
            `SELECT
         o.id,
         o.user_id,
         o.total::float AS total,
         o.created_at,
         oi.product_id,
         oi.product_name,
         oi.price::float AS price,
         oi.quantity
       FROM orders o
       INNER JOIN order_items oi ON o.id = oi.order_id
       WHERE oi.product_id = $1
       ORDER BY o.id DESC`,
            [productId]
        );

        return ok(res, 200, 'Daftar order berdasarkan produk', rows);
    } catch (err) {
        console.error(err);
        return fail(res, 500, 'Gagal mengambil order berdasarkan produk');
    }
});
// ---------- START ----------
initDb()
    .then(() => app.listen(PORT, () => console.log(`order-service jalan di port ${PORT}`)))
    .catch((err) => {
        console.error('Gagal konek ke PostgreSQL:', err.message);
        process.exit(1);
    });