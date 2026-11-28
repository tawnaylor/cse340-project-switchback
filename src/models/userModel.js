import pool from '../config/db.js';

// Every query is parameterized ($1, $2, ...). User input is never concatenated into SQL.
// Errors are not caught here on purpose, so they reach the global error handler.

export async function findByEmail(email) {
  const { rows } = await pool.query(
    `SELECT u.id, u.first_name, u.last_name, u.email, u.password_hash, u.is_active, r.name AS role
     FROM users u
     JOIN roles r ON r.id = u.role_id
     WHERE u.email = $1`,
    [email]
  );
  return rows[0] ?? null;
}

export async function findById(id) {
  const { rows } = await pool.query(
    `SELECT u.id, u.first_name, u.last_name, u.email, u.created_at, u.is_active, r.name AS role
     FROM users u
     JOIN roles r ON r.id = u.role_id
     WHERE u.id = $1`,
    [id]
  );
  return rows[0] ?? null;
}

export async function create({ firstName, lastName, email, passwordHash, role = 'runner' }) {
  const { rows } = await pool.query(
    `INSERT INTO users (role_id, first_name, last_name, email, password_hash)
     VALUES ((SELECT id FROM roles WHERE name = $1), $2, $3, $4, $5)
     RETURNING id, first_name, last_name, email`,
    [role, firstName, lastName, email, passwordHash]
  );
  return rows[0];
}

export async function listAll() {
  const { rows } = await pool.query(
    `SELECT u.id, u.first_name, u.last_name, u.email, u.created_at, u.is_active, r.name AS role
     FROM users u
     JOIN roles r ON r.id = u.role_id
     ORDER BY u.created_at DESC`
  );
  return rows;
}

export async function countByRole() {
  const { rows } = await pool.query(
    `SELECT r.name AS role, COUNT(u.id)::int AS total
     FROM roles r
     LEFT JOIN users u ON u.role_id = r.id
     GROUP BY r.name`
  );
  return Object.fromEntries(rows.map((row) => [row.role, row.total]));
}

export async function updateRole(userId, role) {
  const { rowCount } = await pool.query(
    `UPDATE users
     SET role_id = (SELECT id FROM roles WHERE name = $1), updated_at = NOW()
     WHERE id = $2`,
    [role, userId]
  );
  return rowCount > 0;
}

export async function getPasswordHash(id) {
  const { rows } = await pool.query('SELECT password_hash FROM users WHERE id = $1', [id]);
  return rows[0]?.password_hash ?? null;
}

export async function updateName(id, firstName, lastName) {
  await pool.query('UPDATE users SET first_name = $1, last_name = $2, updated_at = NOW() WHERE id = $3', [firstName, lastName, id]);
}

export async function updatePassword(id, passwordHash) {
  await pool.query('UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2', [passwordHash, id]);
}

export async function listByRoles(roles) {
  const { rows } = await pool.query(
    `SELECT u.id, u.first_name, u.last_name FROM users u JOIN roles r ON r.id = u.role_id
     WHERE r.name = ANY($1::text[]) ORDER BY u.first_name, u.last_name`,
    [roles]
  );
  return rows;
}

export async function setActive(id, isActive) {
  const { rowCount } = await pool.query(
    'UPDATE users SET is_active = $1, updated_at = NOW() WHERE id = $2',
    [isActive, id]
  );
  return rowCount > 0;
}

// Orders, reviews, and races keep their rows (those foreign keys are SET NULL).
export async function remove(id) {
  const { rowCount } = await pool.query('DELETE FROM users WHERE id = $1', [id]);
  return rowCount > 0;
}