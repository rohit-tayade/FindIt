import { query, withTransaction } from '../config/db.js';

export async function listCategories() {
  const { rows } = await query(
    `SELECT c.category_id, c.category_name, c.description, c.created_at,
            COUNT(i.item_id)::int AS item_count
     FROM categories c
     LEFT JOIN items i ON i.category_id = c.category_id
     GROUP BY c.category_id
     ORDER BY c.category_name ASC`
  );
  return rows;
}

export async function createCategory({ categoryName, description, adminUserId }) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO categories (category_name, description)
       VALUES ($1, $2)
       RETURNING category_id, category_name, description, created_at`,
      [categoryName, description || null]
    );
    const created = rows[0];

    await client.query(
      `INSERT INTO audit_logs (performed_by, action, table_name, record_id, new_data)
       VALUES ($1, 'CREATE_CATEGORY', 'categories', $2, $3::jsonb)`,
      [adminUserId, created.category_id, JSON.stringify(created)]
    );

    return created;
  });
}

export async function updateCategory({ categoryId, categoryName, description, adminUserId }) {
  return withTransaction(async (client) => {
    const existingRes = await client.query(
      `SELECT category_id, category_name, description FROM categories WHERE category_id = $1`,
      [categoryId]
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      const err = new Error('Category not found.');
      err.statusCode = 404;
      throw err;
    }

    const { rows } = await client.query(
      `UPDATE categories
       SET category_name = $1, description = $2
       WHERE category_id = $3
       RETURNING category_id, category_name, description, created_at`,
      [categoryName, description || null, categoryId]
    );
    const updated = rows[0];

    await client.query(
      `INSERT INTO audit_logs (performed_by, action, table_name, record_id, old_data, new_data)
       VALUES ($1, 'UPDATE_CATEGORY', 'categories', $2, $3::jsonb, $4::jsonb)`,
      [adminUserId, categoryId, JSON.stringify(existing), JSON.stringify(updated)]
    );

    return updated;
  });
}

export async function deleteCategory({ categoryId, adminUserId }) {
  return withTransaction(async (client) => {
    const existingRes = await client.query(
      `SELECT category_id, category_name, description FROM categories WHERE category_id = $1`,
      [categoryId]
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      const err = new Error('Category not found.');
      err.statusCode = 404;
      throw err;
    }

    const usageRes = await client.query(
      `SELECT COUNT(*)::int AS count FROM items WHERE category_id = $1`,
      [categoryId]
    );
    if (usageRes.rows[0].count > 0) {
      const err = new Error('Cannot delete category because item reports reference it.');
      err.statusCode = 409;
      throw err;
    }

    await client.query(`DELETE FROM categories WHERE category_id = $1`, [categoryId]);

    await client.query(
      `INSERT INTO audit_logs (performed_by, action, table_name, record_id, old_data)
       VALUES ($1, 'DELETE_CATEGORY', 'categories', $2, $3::jsonb)`,
      [adminUserId, categoryId, JSON.stringify(existing)]
    );

    return existing;
  });
}
