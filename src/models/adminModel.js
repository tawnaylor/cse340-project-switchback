import pool from '../config/db.js';

// Static SQL only. No user input goes into these queries.
const count = async (sql) => (await pool.query(sql)).rows[0].n;

export async function dashboardStats() {
  const [ordersToShip, revenueCents, lowStock, newUsers, unreadMessages] = await Promise.all([
    count(`SELECT COUNT(*)::int AS n FROM orders WHERE status IN ('placed', 'packed')`),
    count(`SELECT COALESCE(SUM(total_cents), 0)::int AS n FROM orders
            WHERE status <> 'cancelled' AND created_at >= date_trunc('month', NOW())`),
    count(`SELECT COUNT(*)::int AS n FROM product_variants v JOIN products p ON p.id = v.product_id
            WHERE p.is_active AND v.stock <= 5`),
    count(`SELECT COUNT(*)::int AS n FROM users WHERE created_at >= NOW() - INTERVAL '7 days'`),
    count(`SELECT COUNT(*)::int AS n FROM contact_messages WHERE status = 'received'`),
  ]);

  const { rows: upcomingRaces } = await pool.query(
    `SELECT r.id, r.name, r.race_date,
            (SELECT COUNT(*)::int FROM race_registrations rr JOIN race_distances d ON d.id = rr.race_distance_id
              WHERE d.race_id = r.id AND rr.status <> 'cancelled') AS registrations
     FROM races r WHERE r.status = 'published' AND r.race_date >= CURRENT_DATE
     ORDER BY r.race_date LIMIT 5`
  );

  return { ordersToShip, revenueCents, lowStock, newUsers, unreadMessages, upcomingRaces };
}
