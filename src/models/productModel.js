import pool from '../config/db.js';
import { AppError } from '../utils/AppError.js';

// Every query is parameterized. Filter values go in as $1, $2, ... and the only
// text built into SQL is picked from fixed lists below (never from user input).

const SORTS = {
  newest: 'p.id DESC',
  'price-asc': 'p.price_cents ASC, p.id ASC',
  'price-desc': 'p.price_cents DESC, p.id ASC',
  name: 'p.name ASC',
};

const BASE_FROM = `
  FROM products p
  JOIN categories c ON c.id = p.category_id
  LEFT JOIN brands b ON b.id = p.brand_id`;

// Everything a product card needs.
const CARD_COLUMNS = `
  p.id, p.name, p.price_cents, p.image_url, p.is_featured,
  b.name AS brand_name,
  c.name AS category_name,
  (SELECT COALESCE(ARRAY_AGG(t.name ORDER BY t.name), '{}')
     FROM product_terrain_tags pt
     JOIN terrain_tags t ON t.id = pt.terrain_tag_id
    WHERE pt.product_id = p.id) AS terrain,
  (SELECT ROUND(AVG(r.rating), 1)::float
     FROM product_reviews r WHERE r.product_id = p.id) AS avg_rating,
  (SELECT COUNT(*)::int
     FROM product_reviews r WHERE r.product_id = p.id) AS review_count,
  EXISTS (SELECT 1 FROM product_variants v
           WHERE v.product_id = p.id AND v.stock > 0) AS in_stock`;

// Makes % and _ in a search term match literally instead of acting as wildcards.
const escapeLike = (text) => text.replace(/[\\%_]/g, '\\$&');

// Featured products first (admin controls is_featured), then oldest first.
export async function getFeatured(limit = 4) {
  const { rows } = await pool.query(
    `SELECT ${CARD_COLUMNS} ${BASE_FROM}
     WHERE p.is_active = TRUE
     ORDER BY p.is_featured DESC, p.id ASC
     LIMIT $1`,
    [limit]
  );
  return rows;
}

// The shop page: filter, sort, and paginate.
export async function search({ q, category, terrain, brandId, sort = 'newest', page = 1, perPage = 8 }) {
  const where = ['p.is_active = TRUE'];
  const params = [];
  const add = (value) => {
    params.push(value);
    return `$${params.length}`;
  };

  if (q) {
    const like = add(`%${escapeLike(q)}%`);
    where.push(`(p.name ILIKE ${like} OR p.description ILIKE ${like} OR b.name ILIKE ${like})`);
  }
  if (category) where.push(`c.slug = ${add(category)}`);
  if (terrain) {
    where.push(`EXISTS (
      SELECT 1 FROM product_terrain_tags pt
      JOIN terrain_tags t ON t.id = pt.terrain_tag_id
      WHERE pt.product_id = p.id AND t.slug = ${add(terrain)})`);
  }
  if (brandId) where.push(`p.brand_id = ${add(brandId)}`);

  const whereSql = `WHERE ${where.join(' AND ')}`;

  const countResult = await pool.query(`SELECT COUNT(*)::int AS total ${BASE_FROM} ${whereSql}`, params);
  const total = countResult.rows[0].total;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const safePage = Math.min(Math.max(page, 1), totalPages);

  const orderSql = SORTS[sort] ?? SORTS.newest;
  const limitPlaceholder = add(perPage);
  const offsetPlaceholder = add((safePage - 1) * perPage);

  const { rows } = await pool.query(
    `SELECT ${CARD_COLUMNS} ${BASE_FROM}
     ${whereSql}
     ORDER BY ${orderSql}
     LIMIT ${limitPlaceholder} OFFSET ${offsetPlaceholder}`,
    params
  );

  return { products: rows, total, page: safePage, totalPages };
}

// Options for the filter dropdowns.
export async function listCategories() {
  const { rows } = await pool.query(
    `SELECT c.id, c.name, c.slug, COUNT(p.id)::int AS product_count
     FROM categories c
     LEFT JOIN products p ON p.category_id = c.id AND p.is_active = TRUE
     GROUP BY c.id
     ORDER BY c.id`
  );
  return rows;
}

export async function listBrands() {
  const { rows } = await pool.query(
    `SELECT b.id, b.name, COUNT(p.id)::int AS product_count
     FROM brands b
     LEFT JOIN products p ON p.brand_id = b.id AND p.is_active = TRUE
     GROUP BY b.id
     ORDER BY b.name`
  );
  return rows;
}

export async function findById(id) {
  const { rows } = await pool.query(
    `SELECT p.*, b.name AS brand_name, c.name AS category_name,
       (SELECT COALESCE(ARRAY_AGG(t.name ORDER BY t.name), '{}')
          FROM product_terrain_tags pt JOIN terrain_tags t ON t.id = pt.terrain_tag_id
         WHERE pt.product_id = p.id) AS terrain,
       (SELECT ROUND(AVG(r.rating), 1)::float FROM product_reviews r WHERE r.product_id = p.id) AS avg_rating,
       (SELECT COUNT(*)::int FROM product_reviews r WHERE r.product_id = p.id) AS review_count
     FROM products p
     JOIN categories c ON c.id = p.category_id
     LEFT JOIN brands b ON b.id = p.brand_id
     WHERE p.id = $1`,
    [id]
  );
  return rows[0] ?? null;
}

export async function getVariants(productId) {
  const { rows } = await pool.query(
    'SELECT id, size, color, stock FROM product_variants WHERE product_id = $1 ORDER BY id',
    [productId]
  );
  return rows;
}

export async function forTerrainIds(ids, limit = 4) {
  if (!ids.length) return [];
  const { rows } = await pool.query(
    `SELECT ${CARD_COLUMNS} ${BASE_FROM}
     WHERE p.is_active = TRUE
       AND EXISTS (SELECT 1 FROM product_terrain_tags pt
                    WHERE pt.product_id = p.id AND pt.terrain_tag_id = ANY($1::int[]))
     ORDER BY p.is_featured DESC, p.id ASC
     LIMIT $2`,
    [ids, limit]
  );
  return rows;
}

export async function adminList() {
  const { rows } = await pool.query(
    `SELECT p.id, p.name, p.price_cents, p.is_active, p.is_featured,
            c.name AS category_name, b.name AS brand_name,
            COALESCE((SELECT SUM(v.stock) FROM product_variants v WHERE v.product_id = p.id), 0)::int AS stock
     FROM products p JOIN categories c ON c.id = p.category_id LEFT JOIN brands b ON b.id = p.brand_id
     ORDER BY p.id DESC`
  );
  return rows;
}

export async function getTagIds(productId) {
  const { rows } = await pool.query('SELECT terrain_tag_id FROM product_terrain_tags WHERE product_id = $1', [productId]);
  return rows.map((r) => r.terrain_tag_id);
}

async function saveTags(client, productId, tagIds) {
  await client.query('DELETE FROM product_terrain_tags WHERE product_id = $1', [productId]);
  await client.query(
    `INSERT INTO product_terrain_tags (product_id, terrain_tag_id)
     SELECT $1, id FROM terrain_tags WHERE id = ANY($2::int[])`,
    [productId, tagIds]
  );
}

async function inTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export function create(d, tagIds) {
  return inTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO products (brand_id, category_id, name, description, price_cents, image_url, drop_mm, lug_depth_mm, weight_oz)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
      [d.brandId, d.categoryId, d.name, d.description, d.priceCents, d.imageUrl, d.dropMm, d.lugDepthMm, d.weightOz]
    );
    await saveTags(client, rows[0].id, tagIds);
    return rows[0].id;
  });
}

export function update(id, d, tagIds) {
  return inTransaction(async (client) => {
    await client.query(
      `UPDATE products SET brand_id = $1, category_id = $2, name = $3, description = $4, price_cents = $5,
              image_url = $6, drop_mm = $7, lug_depth_mm = $8, weight_oz = $9, updated_at = NOW()
       WHERE id = $10`,
      [d.brandId, d.categoryId, d.name, d.description, d.priceCents, d.imageUrl, d.dropMm, d.lugDepthMm, d.weightOz, id]
    );
    await saveTags(client, id, tagIds);
  });
}

// Deactivating hides a product but keeps it, so old orders stay intact.
const TOGGLE_COLUMNS = { active: 'is_active', featured: 'is_featured' };
export async function toggle(id, which) {
  const column = TOGGLE_COLUMNS[which];
  if (!column) throw new AppError('Invalid toggle.', 400);
  const { rows } = await pool.query(`UPDATE products SET ${column} = NOT ${column}, updated_at = NOW() WHERE id = $1 RETURNING ${column} AS value`, [id]);
  return rows[0]?.value ?? null;
}

// Order items keep their own name and price, so old orders still make sense after a delete.
export async function remove(id) {
  const { rowCount } = await pool.query('DELETE FROM products WHERE id = $1', [id]);
  return rowCount > 0;
}

export async function findVariant(id) {
  const { rows } = await pool.query('SELECT * FROM product_variants WHERE id = $1', [id]);
  return rows[0] ?? null;
}

export async function addVariant(productId, size, stock) {
  const sku = `P${productId}-${size}`.toUpperCase().replace(/[^A-Z0-9]+/g, '-');
  await pool.query(
    'INSERT INTO product_variants (product_id, size, sku, stock) VALUES ($1, $2, $3, $4)',
    [productId, size, sku, stock]
  );
}

export async function setStock(id, stock) {
  await pool.query('UPDATE product_variants SET stock = $1 WHERE id = $2', [stock, id]);
}

export async function deleteVariant(id) {
  await pool.query('DELETE FROM product_variants WHERE id = $1', [id]);
}