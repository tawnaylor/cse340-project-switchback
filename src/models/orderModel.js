import pool from '../config/db.js';
import { AppError } from '../utils/AppError.js';
import { ORDER_TRANSITIONS } from '../config/constants.js';

export async function getVariantsForCart(ids) {
  if (!ids.length) return [];
  const { rows } = await pool.query(
    `SELECT v.id, v.size, v.color, v.stock, p.id AS product_id, p.name, p.price_cents, p.image_url, p.is_active
     FROM product_variants v
     JOIN products p ON p.id = v.product_id
     WHERE v.id = ANY($1::int[])`,
    [ids]
  );
  return rows;
}

// Places the order in one transaction: lock each variant, check stock, subtract it,
// save the price at purchase time, and start the status history.
// items: [{ variantId, quantity }] sorted by variantId (consistent lock order).
export async function create({ userId, name, address, items }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    let total = 0;
    const lines = [];
    for (const item of items) {
      const { rows } = await client.query(
        `SELECT v.id, v.size, v.color, v.stock, p.name, p.price_cents, p.is_active
         FROM product_variants v JOIN products p ON p.id = v.product_id
         WHERE v.id = $1 FOR UPDATE OF v`,
        [item.variantId]
      );
      const v = rows[0];
      if (!v || !v.is_active) throw new AppError('An item in your cart is no longer available.', 409);
      if (v.stock < item.quantity) {
        throw new AppError(`Only ${v.stock} left of ${v.name} (size ${v.size}). Update your cart.`, 409);
      }
      await client.query('UPDATE product_variants SET stock = stock - $1 WHERE id = $2', [item.quantity, v.id]);
      total += v.price_cents * item.quantity;
      lines.push({ ...v, quantity: item.quantity });
    }

    const { rows: orderRows } = await client.query(
      `INSERT INTO orders (user_id, total_cents, shipping_name, shipping_address)
       VALUES ($1, $2, $3, $4) RETURNING id`,
      [userId, total, name, address]
    );
    const orderId = orderRows[0].id;

    for (const l of lines) {
      await client.query(
        `INSERT INTO order_items (order_id, variant_id, product_name, variant_label, unit_price_cents, quantity)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [orderId, l.id, l.name, `Size ${l.size}`, l.price_cents, l.quantity]
      );
    }

    await client.query(
      `INSERT INTO order_status_history (order_id, status, changed_by, note) VALUES ($1, 'placed', $2, 'Order placed')`,
      [orderId, userId]
    );

    await client.query('COMMIT');
    return orderId;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function findById(id) {
  const { rows } = await pool.query('SELECT * FROM orders WHERE id = $1', [id]);
  return rows[0] ?? null;
}

export async function getItems(orderId) {
  const { rows } = await pool.query(
    'SELECT product_name, variant_label, unit_price_cents, quantity FROM order_items WHERE order_id = $1 ORDER BY id',
    [orderId]
  );
  return rows;
}

export async function getHistory(orderId) {
  const { rows } = await pool.query(
    `SELECT h.status, h.note, h.created_at,
            COALESCE(u.first_name || ' ' || u.last_name, 'System') AS changed_by_name
     FROM order_status_history h
     LEFT JOIN users u ON u.id = h.changed_by
     WHERE h.order_id = $1
     ORDER BY h.created_at, h.id`,
    [orderId]
  );
  return rows;
}

export async function listForUser(userId) {
  const { rows } = await pool.query(
    `SELECT o.id, o.status, o.total_cents, o.created_at,
            (SELECT COALESCE(SUM(i.quantity), 0)::int FROM order_items i WHERE i.order_id = o.id) AS item_count
     FROM orders o WHERE o.user_id = $1 ORDER BY o.created_at DESC`,
    [userId]
  );
  return rows;
}

export async function listAll(status) {
  const { rows } = await pool.query(
    `SELECT id, status, total_cents, shipping_name, created_at FROM orders
     WHERE ($1::text IS NULL OR status = $1) ORDER BY created_at DESC LIMIT 200`,
    [status || null]
  );
  return rows;
}

// Moves an order along the workflow and logs who did it. Cancelling puts the stock back.
export async function updateStatus(id, status, changedBy, note = null) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query('SELECT status FROM orders WHERE id = $1 FOR UPDATE', [id]);
    if (!rows[0]) throw new AppError('Order not found.', 404);
    if (!ORDER_TRANSITIONS[rows[0].status].includes(status)) {
      throw new AppError(`An order that is ${rows[0].status} cannot become ${status}.`, 409);
    }

    if (status === 'cancelled') {
      await client.query(
        `UPDATE product_variants v SET stock = v.stock + i.quantity
         FROM order_items i WHERE i.order_id = $1 AND i.variant_id = v.id`,
        [id]
      );
    }
    await client.query('UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2', [status, id]);
    await client.query(
      'INSERT INTO order_status_history (order_id, status, changed_by, note) VALUES ($1, $2, $3, $4)',
      [id, status, changedBy, note]
    );
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}