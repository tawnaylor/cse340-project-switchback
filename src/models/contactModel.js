import pool from '../config/db.js';

export async function create({ userId, name, email, subject, message }) {
  await pool.query(
    `INSERT INTO contact_messages (user_id, name, email, subject, message) VALUES ($1, $2, $3, $4, $5)`,
    [userId, name, email, subject, message]
  );
}

export async function list(status) {
  const { rows } = await pool.query(
    `SELECT id, name, email, subject, status, created_at FROM contact_messages
     WHERE ($1::text IS NULL OR status = $1) ORDER BY created_at DESC LIMIT 200`,
    [status || null]
  );
  return rows;
}

export async function findById(id) {
  const { rows } = await pool.query(
    `SELECT m.*, u.first_name || ' ' || u.last_name AS replied_by_name
     FROM contact_messages m LEFT JOIN users u ON u.id = m.replied_by WHERE m.id = $1`,
    [id]
  );
  return rows[0] ?? null;
}

export async function reply(id, adminId, text) {
  await pool.query(
    `UPDATE contact_messages SET admin_reply = $1, replied_by = $2, replied_at = NOW(), status = 'replied' WHERE id = $3`,
    [text, adminId, id]
  );
}

export async function close(id) {
  await pool.query(`UPDATE contact_messages SET status = 'closed' WHERE id = $1`, [id]);
}