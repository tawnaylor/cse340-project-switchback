import pool from '../config/db.js';

export async function create({ userId, name, email, subject, message }) {
  await pool.query(
    `INSERT INTO contact_messages (user_id, name, email, subject, message) VALUES ($1, $2, $3, $4, $5)`,
    [userId, name, email, subject, message]
  );
}
