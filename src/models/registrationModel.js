import pool from '../config/db.js';
import { AppError } from '../utils/AppError.js';
import { SPOT_STATUSES } from './raceModel.js';

async function countTaken(client, distanceId) {
  const { rows } = await client.query(
    `SELECT COUNT(*)::int AS n FROM race_registrations
     WHERE race_distance_id = $1 AND status = ANY($2::text[])`,
    [distanceId, SPOT_STATUSES]
  );
  return rows[0].n;
}

function addHistory(client, registrationId, status, changedBy, note) {
  return client.query(
    `INSERT INTO registration_status_history (registration_id, status, changed_by, note) VALUES ($1, $2, $3, $4)`,
    [registrationId, status, changedBy, note]
  );
}

// Registers the runner, or waitlists them if the distance is full.
// The distance and race rows are locked so two people cannot take the last spot together,
// and one runner cannot register for two distances of the same race at once.
export async function register({ userId, raceId, distanceId, emergencyName, emergencyPhone }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows } = await client.query(
      `SELECT d.id, d.capacity, r.status, r.race_date, r.registration_deadline
       FROM race_distances d JOIN races r ON r.id = d.race_id
       WHERE d.id = $1 AND d.race_id = $2 FOR UPDATE OF d, r`,
      [distanceId, raceId]
    );
    const d = rows[0];
    if (!d) throw new AppError('That distance does not exist.', 404);
    if (d.status !== 'published') throw new AppError('Registration is not open for this race.', 409);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (new Date(d.registration_deadline ?? d.race_date) < today) {
      throw new AppError('Registration for this race has closed.', 409);
    }

    const { rows: active } = await client.query(
      `SELECT 1 FROM race_registrations rr JOIN race_distances d2 ON d2.id = rr.race_distance_id
       WHERE rr.user_id = $1 AND d2.race_id = $2 AND rr.status <> 'cancelled'`,
      [userId, raceId]
    );
    if (active.length) throw new AppError('You are already registered for this race.', 409);

    const status = (await countTaken(client, distanceId)) < d.capacity ? 'confirmed' : 'waitlisted';

    // A runner who cancelled earlier re-uses their old row (unique per user and distance).
    const { rows: old } = await client.query(
      'SELECT id FROM race_registrations WHERE user_id = $1 AND race_distance_id = $2',
      [userId, distanceId]
    );
    let id;
    if (old.length) {
      id = old[0].id;
      await client.query(
        `UPDATE race_registrations SET status = $1, waiver_accepted = TRUE, emergency_contact_name = $2,
                emergency_contact_phone = $3, bib_number = NULL, updated_at = NOW() WHERE id = $4`,
        [status, emergencyName, emergencyPhone, id]
      );
    } else {
      const inserted = await client.query(
        `INSERT INTO race_registrations (user_id, race_distance_id, status, waiver_accepted,
                                         emergency_contact_name, emergency_contact_phone)
         VALUES ($1, $2, $3, TRUE, $4, $5) RETURNING id`,
        [userId, distanceId, status, emergencyName, emergencyPhone]
      );
      id = inserted.rows[0].id;
    }

    await addHistory(client, id, status, userId, status === 'waitlisted' ? 'Distance full, added to waitlist' : 'Registered');
    await client.query('COMMIT');
    return { id, status };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// Used by runners (cancel) and directors (check in, finish, waitlist changes).
export async function setStatus(id, status, changedBy, note = null) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `SELECT rr.id, rr.status, rr.user_id, rr.race_distance_id, rr.bib_number, d.capacity, d.race_id, r.status AS race_status
       FROM race_registrations rr
       JOIN race_distances d ON d.id = rr.race_distance_id
       JOIN races r ON r.id = d.race_id
       WHERE rr.id = $1 FOR UPDATE OF rr, d, r`,
      [id]
    );
    const reg = rows[0];
    if (!reg) throw new AppError('Registration not found.', 404);
    if (reg.status === status) throw new AppError('That registration already has this status.', 400);

    // Reviving a cancelled registration must follow the same rules as registering.
    if (reg.status === 'cancelled') {
      if (reg.race_status !== 'published') throw new AppError('This race is not open, so the registration cannot be restored.', 409);
      const { rows: other } = await client.query(
        `SELECT 1 FROM race_registrations rr JOIN race_distances d ON d.id = rr.race_distance_id
         WHERE rr.user_id = $1 AND d.race_id = $2 AND rr.id <> $3 AND rr.status <> 'cancelled'`,
        [reg.user_id, reg.race_id, reg.id]
      );
      if (other.length) throw new AppError('This runner already has another registration for this race.', 409);
    }

    const needsSpot = SPOT_STATUSES.includes(status) && !SPOT_STATUSES.includes(reg.status);
    if (needsSpot && (await countTaken(client, reg.race_distance_id)) >= reg.capacity) {
      throw new AppError('That distance is full.', 409);
    }

    let bib = reg.bib_number;
    if (status === 'checked_in' && bib == null) {
      const next = await client.query(
        'SELECT COALESCE(MAX(bib_number), 0) + 1 AS n FROM race_registrations WHERE race_distance_id = $1',
        [reg.race_distance_id]
      );
      bib = next.rows[0].n;
    }

    await client.query('UPDATE race_registrations SET status = $1, bib_number = $2, updated_at = NOW() WHERE id = $3', [status, bib, id]);
    await addHistory(client, id, status, changedBy, note);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function findById(id) {
  const { rows } = await pool.query(
    `SELECT rr.*, d.race_id, d.label, r.director_id, r.name AS race_name
     FROM race_registrations rr
     JOIN race_distances d ON d.id = rr.race_distance_id
     JOIN races r ON r.id = d.race_id
     WHERE rr.id = $1`,
    [id]
  );
  return rows[0] ?? null;
}

export async function listForUser(userId) {
  const { rows } = await pool.query(
    `SELECT rr.id, rr.status, rr.bib_number, rr.created_at, d.label, d.price_cents,
            r.id AS race_id, r.name AS race_name, r.race_date
     FROM race_registrations rr
     JOIN race_distances d ON d.id = rr.race_distance_id
     JOIN races r ON r.id = d.race_id
     WHERE rr.user_id = $1
     ORDER BY r.race_date DESC`,
    [userId]
  );
  return rows;
}

export async function rosterForRace(raceId) {
  const { rows } = await pool.query(
    `SELECT rr.id, rr.status, rr.bib_number, rr.created_at, rr.emergency_contact_name, rr.emergency_contact_phone,
            d.label, u.first_name, u.last_name, u.email
     FROM race_registrations rr
     JOIN race_distances d ON d.id = rr.race_distance_id
     JOIN users u ON u.id = rr.user_id
     WHERE d.race_id = $1
     ORDER BY d.distance_km, rr.created_at`,
    [raceId]
  );
  return rows;
}
