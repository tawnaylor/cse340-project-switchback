import pool from '../config/db.js';
import { AppError } from '../utils/AppError.js';
import { RACE_TRANSITIONS } from '../config/constants.js';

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

export async function listManaged(userId, isAdmin) {
  const { rows } = await pool.query(
    `SELECT r.id, r.name, r.race_date, r.status, r.city, r.state,
            u.first_name || ' ' || u.last_name AS director_name,
            (SELECT COUNT(*)::int FROM race_registrations rr
               JOIN race_distances d ON d.id = rr.race_distance_id
              WHERE d.race_id = r.id AND rr.status <> 'cancelled') AS registrations
     FROM races r LEFT JOIN users u ON u.id = r.director_id
     WHERE ($2::boolean OR r.director_id = $1)
     ORDER BY r.race_date DESC`,
    [userId, isAdmin]
  );
  return rows;
}

async function replaceTags(client, raceId, tagIds) {
  await client.query('DELETE FROM race_terrain_tags WHERE race_id = $1', [raceId]);
  // Selecting from terrain_tags drops any id that does not exist.
  await client.query(
    `INSERT INTO race_terrain_tags (race_id, terrain_tag_id)
     SELECT $1, id FROM terrain_tags WHERE id = ANY($2::int[])`,
    [raceId, tagIds]
  );
}

export async function create(d, tagIds) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `INSERT INTO races (director_id, name, description, race_date, start_time, location_name, city, state,
                          difficulty, elevation_gain_ft, registration_deadline)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING id`,
      [d.directorId, d.name, d.description, d.raceDate, d.startTime, d.locationName, d.city, d.state,
       d.difficulty, d.elevationGainFt, d.registrationDeadline]
    );
    await replaceTags(client, rows[0].id, tagIds);
    await client.query('COMMIT');
    return rows[0].id;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// directorId is null unless an admin is reassigning (COALESCE keeps the old one).
export async function update(id, d, tagIds, directorId = null) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `UPDATE races SET name = $1, description = $2, race_date = $3, start_time = $4, location_name = $5,
              city = $6, state = $7, difficulty = $8, elevation_gain_ft = $9, registration_deadline = $10,
              director_id = COALESCE($11, director_id), updated_at = NOW()
       WHERE id = $12`,
      [d.name, d.description, d.raceDate, d.startTime, d.locationName, d.city, d.state, d.difficulty,
       d.elevationGainFt, d.registrationDeadline, directorId, id]
    );
    await replaceTags(client, id, tagIds);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function setStatus(id, status, changedBy) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query('SELECT status FROM races WHERE id = $1 FOR UPDATE', [id]);
    if (!rows[0]) throw new AppError('Race not found.', 404);
    if (!RACE_TRANSITIONS[rows[0].status].includes(status)) {
      throw new AppError(`A ${rows[0].status} race cannot become ${status}.`, 409);
    }

    if (status === 'published') {
      const { rows: n } = await client.query('SELECT COUNT(*)::int AS n FROM race_distances WHERE race_id = $1', [id]);
      if (n[0].n === 0) throw new AppError('Add at least one distance before publishing.', 409);
    }
    if (status === 'draft') {
      const { rows: n } = await client.query(
        `SELECT COUNT(*)::int AS n FROM race_registrations rr JOIN race_distances d ON d.id = rr.race_distance_id
         WHERE d.race_id = $1 AND rr.status <> 'cancelled'`,
        [id]
      );
      if (n[0].n > 0) throw new AppError('A race with registrations cannot go back to draft.', 409);
    }

    await client.query('UPDATE races SET status = $1, updated_at = NOW() WHERE id = $2', [status, id]);

    if (status === 'cancelled') {
      // Cancel every open registration and log it.
      await client.query(
        `WITH changed AS (
           UPDATE race_registrations SET status = 'cancelled', updated_at = NOW()
            WHERE status IN ('pending', 'confirmed', 'waitlisted')
              AND race_distance_id IN (SELECT id FROM race_distances WHERE race_id = $1)
            RETURNING id)
         INSERT INTO registration_status_history (registration_id, status, changed_by, note)
         SELECT id, 'cancelled', $2, 'Race cancelled' FROM changed`,
        [id, changedBy]
      );
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// Registrations cascade when a race is deleted, so only allow it once none are open.
export async function remove(id) {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS n
       FROM race_registrations rr
       JOIN race_distances d ON d.id = rr.race_distance_id
      WHERE d.race_id = $1 AND rr.status <> 'cancelled'`,
    [id]
  );
  if (rows[0].n > 0) {
    throw new AppError('This race has active registrations. Cancel the race first, then delete it.', 409);
  }
  await pool.query('DELETE FROM races WHERE id = $1', [id]);
}

export async function findDistance(id) {
  const { rows } = await pool.query('SELECT * FROM race_distances WHERE id = $1', [id]);
  return rows[0] ?? null;
}

export async function addDistance(raceId, d) {
  await pool.query(
    `INSERT INTO race_distances (race_id, label, distance_km, price_cents, capacity, cutoff_hours)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [raceId, d.label, d.distanceKm, d.priceCents, d.capacity, d.cutoffHours]
  );
}

export async function updateDistance(id, d) {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS taken FROM race_registrations WHERE race_distance_id = $1 AND status = ANY($2::text[])`,
    [id, SPOT_STATUSES]
  );
  if (d.capacity < rows[0].taken) throw new AppError(`Capacity cannot go below the ${rows[0].taken} spots already taken.`, 409);
  await pool.query(
    `UPDATE race_distances SET label = $1, distance_km = $2, price_cents = $3, capacity = $4, cutoff_hours = $5 WHERE id = $6`,
    [d.label, d.distanceKm, d.priceCents, d.capacity, d.cutoffHours, id]
  );
}

export async function deleteDistance(id) {
  const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM race_registrations WHERE race_distance_id = $1', [id]);
  if (rows[0].n > 0) throw new AppError('This distance has registrations, so it cannot be deleted.', 409);
  await pool.query('DELETE FROM race_distances WHERE id = $1', [id]);
}