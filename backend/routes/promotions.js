const express = require('express');
const pool = require('../db');
const {
  requireAdmin,
} = require('../middleware/auth');

const {
  requireActiveAdmin,
  requireManagementAccess,
} = require('../middleware/roles');

const router = express.Router();

function normaliseActive(
  value,
  defaultValue = 1
) {
  if (
    value === undefined ||
    value === null ||
    value === ''
  ) {
    return defaultValue;
  }

  if (
    value === true ||
    value === 1 ||
    value === '1' ||
    value === 'true'
  ) {
    return 1;
  }

  if (
    value === false ||
    value === 0 ||
    value === '0' ||
    value === 'false'
  ) {
    return 0;
  }

  return defaultValue;
}

// show_on_homepage comes from database/09_promotion_homepage_flag.sql.
// Until that migration runs, the column is missing and every active
// promotion stays on the homepage, as before.
let homepageColumnExists = false;

async function hasHomepageColumn() {
  if (homepageColumnExists) return true;

  const [rows] = await pool.query(
    "SHOW COLUMNS FROM promotions LIKE 'show_on_homepage'"
  );
  homepageColumnExists = rows.length > 0;
  return homepageColumnExists;
}

async function homepageSelect() {
  return (await hasHomepageColumn()) ? ', show_on_homepage' : '';
}

// GET /api/promotions - public promotion carousel
router.get('/', async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT id, badge, title, description, details, cta_label, cta_link, image_url, sort_order${await homepageSelect()}
      FROM promotions
      WHERE is_active = 1
      ORDER BY sort_order ASC, id ASC
    `);

    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch promotions.' });
  }
});

// GET /api/promotions/admin/all - admin view
router.get(
  '/admin/all',
  requireAdmin,
  requireActiveAdmin,
  requireManagementAccess,
  async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT id, badge, title, description, details, cta_label, cta_link, image_url, sort_order, is_active${await homepageSelect()}
      FROM promotions
      ORDER BY sort_order ASC, id ASC
    `);

    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load promotions.' });
  }
});

// POST /api/promotions
router.post(
  '/',
  requireAdmin,
  requireActiveAdmin,
  requireManagementAccess,
  async (req, res) => {
  try {
    const {
      badge,
      title,
      description,
      details,
      cta_label,
      cta_link,
      image_url,
      sort_order,
      is_active,
    } = req.body;

    if (!title) {
      return res.status(400).json({ error: 'Title is required.' });
    }

    const [result] = await pool.query(
      `INSERT INTO promotions (badge, title, description, details, cta_label, cta_link, image_url, sort_order, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        badge || null,
        title,
        description || null,
        details || null,
        cta_label || null,
        cta_link || null,
        image_url || null,
        sort_order ?? 0,
        normaliseActive(is_active, 1),
      ]
    );

    res.status(201).json({ id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create promotion.' });
  }
});

// PUT /api/promotions/:id
router.put(
  '/:id',
  requireAdmin,
  requireActiveAdmin,
  requireManagementAccess,
  async (req, res) => {
  try {
    const {
      badge,
      title,
      description,
      details,
      cta_label,
      cta_link,
      image_url,
      sort_order,
      is_active,
    } = req.body;

    if (!title) {
      return res.status(400).json({ error: 'Title is required.' });
    }

    await pool.query(
      `UPDATE promotions SET
        badge = ?,
        title = ?,
        description = ?,
        details = ?,
        cta_label = ?,
        cta_link = ?,
        image_url = ?,
        sort_order = ?,
        is_active = ?
      WHERE id = ?`,
      [
        badge || null,
        title,
        description || null,
        details || null,
        cta_label || null,
        cta_link || null,
        image_url || null,
        sort_order ?? 0,
        normaliseActive(is_active, 1),
        req.params.id,
      ]
    );

    res.json({ message: 'Promotion updated.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update promotion.' });
  }
});

// PATCH /api/promotions/:id/homepage - homepage slider on/off only
router.patch(
  '/:id/homepage',
  requireAdmin,
  requireActiveAdmin,
  requireManagementAccess,
  async (req, res) => {
  try {
    const id = Number(req.params.id);
    const value = req.body.show_on_homepage;

    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid promotion.' });
    }

    if (typeof value !== 'boolean' && ![0, 1, '0', '1'].includes(value)) {
      return res.status(400).json({ error: 'show_on_homepage must be on or off.' });
    }

    if (!(await hasHomepageColumn())) {
      return res.status(503).json({
        error: 'The homepage switch needs database update 09_promotion_homepage_flag.sql first.',
      });
    }

    const [result] = await pool.query(
      'UPDATE promotions SET show_on_homepage = ? WHERE id = ?',
      [normaliseActive(value, 1), id]
    );

    if (!result.affectedRows) {
      return res.status(404).json({ error: 'Promotion not found.' });
    }

    res.json({ message: 'Homepage setting updated.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update homepage setting.' });
  }
});

// DELETE /api/promotions/:id
router.delete(
  '/:id',
  requireAdmin,
  requireActiveAdmin,
  requireManagementAccess,
  async (req, res) => {
  try {
    await pool.query('DELETE FROM promotions WHERE id = ?', [req.params.id]);
    res.json({ message: 'Promotion deleted.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete promotion.' });
  }
});

module.exports = router;
