import pool from '../config/db.js';

// Reviews stay when an account is deleted (user_id becomes NULL).
const AUTHOR = `COALESCE(u.first_name || ' ' || LEFT(u.last_name, 1) || '.', 'Former member')`;

export async function listForProduct(productId) {
  const { rows } = await pool.query(
    `SELECT r.id, r.user_id, r.rating, r.title, r.body, r.created_at, ${AUTHOR} AS author
     FROM product_reviews r
     LEFT JOIN users u ON u.id = r.user_id
     WHERE r.product_id = $1
     ORDER BY r.created_at DESC`,
    [productId]
  );
  return rows;
}

export async function findById(id) {
  const { rows } = await pool.query('SELECT * FROM product_reviews WHERE id = $1', [id]);
  return rows[0] ?? null;
}

export async function create({ productId, userId, rating, title, body }) {
  const { rows } = await pool.query(
    `INSERT INTO product_reviews (product_id, user_id, rating, title, body)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [productId, userId, rating, title, body]
  );
  return rows[0];
}

export async function update(id, { rating, title, body }) {
  await pool.query(
    `UPDATE product_reviews SET rating = $1, title = $2, body = $3, updated_at = NOW() WHERE id = $4`,
    [rating, title, body, id]
  );
}

export async function remove(id) {
  await pool.query('DELETE FROM product_reviews WHERE id = $1', [id]);
}

export async function listAll() {
  const { rows } = await pool.query(
    `SELECT r.id, r.rating, r.title, r.body, r.created_at, p.id AS product_id, p.name AS product_name,
            ${AUTHOR} AS author
     FROM product_reviews r
     JOIN products p ON p.id = r.product_id
     LEFT JOIN users u ON u.id = r.user_id
     ORDER BY r.created_at DESC LIMIT 200`
  );
  return rows;
}