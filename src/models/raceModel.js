import pool from '../config/db.js';

const CARD_COLUMNS = `
  r.id, r.name, r.race_date, r.city, r.state, r.difficulty, r.elevation_gain_ft, r.image_url,
  (SELECT MIN(d.price_cents) FROM race_distances d WHERE d.race_id = r.id) AS min_price_cents,
  (SELECT COALESCE(ARRAY_AGG(d.label ORDER BY d.distance_km), '{}')
     FROM race_distances d WHERE d.race_id = r.id) AS distance_labels,
  (SELECT COALESCE(ARRAY_AGG(t.name ORDER BY t.name), '{}')
     FROM race_terrain_tags rt JOIN terrain_tags t ON t.id = rt.terrain_tag_id
    WHERE rt.race_id = r.id) AS terrain`;

const escapeLike = (text) => text.replace(/[\\%_]/g, '\\$&');

// Statuses that use up a spot in a distance.
export const SPOT_STATUSES = ['pending', 'confirmed', 'checked_in', 'finished'];

export async function getUpcoming(limit = 3) {
  const { rows } = await pool.query(
    `SELECT ${CARD_COLUMNS} FROM races r
     WHERE r.status = 'published' AND r.race_date >= CURRENT_DATE
     ORDER BY r.race_date ASC, r.id ASC LIMIT $1`,
    [limit]
  );
  return rows;
}

export async function search({ q, terrain, difficulty, page = 1, perPage = 6 }) {
  const where = [`r.status = 'published'`, 'r.race_date >= CURRENT_DATE'];
  const params = [];
  const add = (value) => {
    params.push(value);
    return `$${params.length}`;
  };

  if (q) {
    const like = add(`%${escapeLike(q)}%`);
    where.push(`(r.name ILIKE ${like} OR r.city ILIKE ${like} OR r.location_name ILIKE ${like})`);
  }
  if (terrain) {
    where.push(`EXISTS (SELECT 1 FROM race_terrain_tags rt JOIN terrain_tags t ON t.id = rt.terrain_tag_id
                         WHERE rt.race_id = r.id AND t.slug = ${add(terrain)})`);
  }
  if (difficulty) where.push(`r.difficulty = ${add(difficulty)}`);

  const whereSql = `WHERE ${where.join(' AND ')}`;
  const { rows: countRows } = await pool.query(`SELECT COUNT(*)::int AS total FROM races r ${whereSql}`, params);
  const total = countRows[0].total;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const safePage = Math.min(Math.max(page, 1), totalPages);

  const limitPh = add(perPage);
  const offsetPh = add((safePage - 1) * perPage);
  const { rows } = await pool.query(
    `SELECT ${CARD_COLUMNS} FROM races r ${whereSql}
     ORDER BY r.race_date ASC, r.id ASC LIMIT ${limitPh} OFFSET ${offsetPh}`,
    params
  );
  return { races: rows, total, page: safePage, totalPages };
}

export async function findById(id) {
  const { rows } = await pool.query(
    `SELECT r.*,
            to_char(r.race_date, 'YYYY-MM-DD') AS race_date_input,
            to_char(r.registration_deadline, 'YYYY-MM-DD') AS deadline_input,
            to_char(r.start_time, 'HH24:MI') AS start_time_input,
            u.first_name || ' ' || u.last_name AS director_name
     FROM races r LEFT JOIN users u ON u.id = r.director_id
     WHERE r.id = $1`,
    [id]
  );
  return rows[0] ?? null;
}

export async function getDistances(raceId) {
  const { rows } = await pool.query(
    `SELECT d.*,
            (SELECT COUNT(*)::int FROM race_registrations rr
              WHERE rr.race_distance_id = d.id AND rr.status = ANY($2::text[])) AS taken
     FROM race_distances d WHERE d.race_id = $1 ORDER BY d.distance_km`,
    [raceId, SPOT_STATUSES]
  );
  return rows;
}

export async function getTerrainTags(raceId) {
  const { rows } = await pool.query(
    `SELECT t.id, t.name, t.slug FROM race_terrain_tags rt
     JOIN terrain_tags t ON t.id = rt.terrain_tag_id
     WHERE rt.race_id = $1 ORDER BY t.name`,
    [raceId]
  );
  return rows;
}
