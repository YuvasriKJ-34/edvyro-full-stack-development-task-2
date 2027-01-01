'use strict';

const express = require('express');
const { validateInternship } = require('./validate');
const { toRow, COLUMNS } = require('./db');

const PAGE_SIZE_DEFAULT = 10;
const PAGE_SIZE_MAX = 50;

/** Every success looks like { status: "ok", data, ...extra }. */
function ok(res, data, extra = {}, code = 200) {
  return res.status(code).json({
    status: 'ok',
    data,
    ...extra
  });
}

/** Every failure looks like { status: "error", error: { code, message, details? } }. */
function fail(res, code, errorCode, message, details) {
  const error = {
    code: errorCode,
    message
  };

  if (details) {
    error.details = details;
  }

  return res.status(code).json({
    status: 'error',
    error
  });
}

/** Database row -> API object */
function toApi(row) {
  return {
    ...row,
    skills: JSON.parse(row.skills),
    applications_open: row.applications_open === 1
  };
}

function createApp(db) {
  const app = express();

  app.disable('x-powered-by');

  app.use(express.json({ limit: '20kb' }));

  // --------------------------------------------------
  // HEALTH CHECK
  // --------------------------------------------------

  app.get('/api/health', (req, res) => {
    return ok(res, {
      uptime_s: Math.round(process.uptime())
    });
  });

  // --------------------------------------------------
  // GET ALL INTERNSHIPS
  // Search + filter + pagination
  // --------------------------------------------------

  app.get('/api/internships', (req, res) => {
    const q = typeof req.query.q === 'string'
      ? req.query.q.trim()
      : '';

    const domain = typeof req.query.domain === 'string'
      ? req.query.domain.trim()
      : '';

    const mode = typeof req.query.mode === 'string'
      ? req.query.mode.trim()
      : '';

    const pageText = req.query.page;
    const pageSizeText = req.query.pageSize;

    const page = pageText === undefined
      ? 1
      : Number(pageText);

    const pageSize = pageSizeText === undefined
      ? PAGE_SIZE_DEFAULT
      : Number(pageSizeText);

    const validationErrors = [];

    // page validation
    if (
      !Number.isInteger(page) ||
      page < 1
    ) {
      validationErrors.push({
        field: 'page',
        message: 'Must be a whole number greater than or equal to 1'
      });
    }

    // pageSize validation
    if (
      !Number.isInteger(pageSize) ||
      pageSize < 1 ||
      pageSize > PAGE_SIZE_MAX
    ) {
      validationErrors.push({
        field: 'pageSize',
        message: `Must be a whole number between 1 and ${PAGE_SIZE_MAX}`
      });
    }

    if (validationErrors.length > 0) {
      return fail(
        res,
        400,
        'VALIDATION_ERROR',
        'Invalid pagination parameters',
        validationErrors
      );
    }

    // ------------------------------------------------
    // Build WHERE clause safely
    // ------------------------------------------------

    const where = [];
    const params = [];

    if (q) {
      where.push('(title LIKE ? OR skills LIKE ?)');
      params.push(`%${q}%`);
      params.push(`%${q}%`);
    }

    if (domain) {
      where.push('domain = ?');
      params.push(domain);
    }

    if (mode) {
      where.push('mode = ?');
      params.push(mode);
    }

    const whereSql = where.length > 0
      ? `WHERE ${where.join(' AND ')}`
      : '';

    // ------------------------------------------------
    // Count total records
    // ------------------------------------------------

    const countStatement = db.prepare(
      `SELECT COUNT(*) AS n
       FROM internships
       ${whereSql}`
    );

    const countRow = countStatement.get(...params);
    const total = Number(countRow.n);

    // ------------------------------------------------
    // Get current page
    // ------------------------------------------------

    const offset = (page - 1) * pageSize;

    const rowsStatement = db.prepare(
      `SELECT *
       FROM internships
       ${whereSql}
       ORDER BY id
       LIMIT ? OFFSET ?`
    );

    const rows = rowsStatement.all(
      ...params,
      pageSize,
      offset
    );

    const totalPages = Math.ceil(total / pageSize);

    return ok(
      res,
      rows.map(toApi),
      {
        pagination: {
          page,
          pageSize,
          total,
          totalPages
        }
      }
    );
  });

  // --------------------------------------------------
  // GET ONE INTERNSHIP
  // --------------------------------------------------

  app.get('/api/internships/:id', (req, res) => {
    const { id } = req.params;

    const statement = db.prepare(
      'SELECT * FROM internships WHERE id = ?'
    );

    const row = statement.get(id);

    if (!row) {
      return fail(
        res,
        404,
        'NOT_FOUND',
        'Internship not found'
      );
    }

    return ok(res, toApi(row));
  });

  // --------------------------------------------------
  // CREATE INTERNSHIP
  // POST
  // --------------------------------------------------

  app.post('/api/internships', (req, res) => {
    // Validate request body
    const errors = validateInternship(req.body);

    if (errors.length > 0) {
      return fail(
        res,
        400,
        'VALIDATION_ERROR',
        'Invalid internship data',
        errors
      );
    }

    const item = req.body;

    // Check duplicate ID
    const existing = db.prepare(
      'SELECT id FROM internships WHERE id = ?'
    ).get(item.id);

    if (existing) {
      return fail(
        res,
        409,
        'CONFLICT',
        'An internship with this id already exists'
      );
    }

    // Convert API object to DB row
    const values = toRow(item);

    const placeholders = COLUMNS
      .map(() => '?')
      .join(', ');

    const statement = db.prepare(
      `INSERT INTO internships
       (${COLUMNS.join(', ')})
       VALUES (${placeholders})`
    );

    statement.run(...values);

    // Read inserted record
    const newRow = db.prepare(
      'SELECT * FROM internships WHERE id = ?'
    ).get(item.id);

    res.location(`/api/internships/${item.id}`);

    return ok(
      res,
      toApi(newRow),
      {},
      201
    );
  });

  // --------------------------------------------------
  // UPDATE INTERNSHIP
  // PATCH
  // --------------------------------------------------

  app.patch('/api/internships/:id', (req, res) => {
    const { id } = req.params;

    // Check existing record
    const existing = db.prepare(
      'SELECT * FROM internships WHERE id = ?'
    ).get(id);

    if (!existing) {
      return fail(
        res,
        404,
        'NOT_FOUND',
        'Internship not found'
      );
    }

    // Validate partial request
    const errors = validateInternship(
      req.body,
      { partial: true }
    );

    if (errors.length > 0) {
      return fail(
        res,
        400,
        'VALIDATION_ERROR',
        'Invalid internship data',
        errors
      );
    }

    // Convert database row back to API object
    const current = toApi(existing);

    // Merge old + new values
    const merged = {
      ...current,
      ...req.body,
      id
    };

    // Convert merged object to DB values
    const values = toRow(merged);

    const assignments = COLUMNS
      .filter((column) => column !== 'id')
      .map((column) => `${column} = ?`)
      .join(', ');

    const updateValues = COLUMNS
      .filter((column) => column !== 'id')
      .map((column) => {
        const index = COLUMNS.indexOf(column);
        return values[index];
      });

    updateValues.push(id);

    const statement = db.prepare(
      `UPDATE internships
       SET ${assignments}
       WHERE id = ?`
    );

    statement.run(...updateValues);

    // Get updated record
    const updated = db.prepare(
      'SELECT * FROM internships WHERE id = ?'
    ).get(id);

    return ok(res, toApi(updated));
  });

  // --------------------------------------------------
  // DELETE INTERNSHIP
  // --------------------------------------------------

  app.delete('/api/internships/:id', (req, res) => {
    const { id } = req.params;

    const statement = db.prepare(
      'DELETE FROM internships WHERE id = ?'
    );

    const result = statement.run(id);

    if (result.changes === 0) {
      return fail(
        res,
        404,
        'NOT_FOUND',
        'Internship not found'
      );
    }

    return res.status(204).end();
  });

  // --------------------------------------------------
  // UNKNOWN ROUTES
  // --------------------------------------------------

  app.use((req, res) => {
    return fail(
      res,
      404,
      'NOT_FOUND',
      'No such route'
    );
  });

  // --------------------------------------------------
  // ERROR HANDLER
  // --------------------------------------------------

  app.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed') {
      return fail(
        res,
        400,
        'BAD_JSON',
        'The request body is not valid JSON'
      );
    }

    if (err.type === 'entity.too.large') {
      return fail(
        res,
        413,
        'TOO_LARGE',
        'The request body is too large'
      );
    }

    console.error('Unexpected error:', err.message);

    return fail(
      res,
      500,
      'SERVER_ERROR',
      'Something went wrong'
    );
  });

  return app;
}

module.exports = {
  createApp,
  ok,
  fail,
  toApi,
  PAGE_SIZE_DEFAULT,
  PAGE_SIZE_MAX,
  COLUMNS,
  toRow
};