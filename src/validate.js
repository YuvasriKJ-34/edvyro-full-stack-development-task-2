'use strict';

// Input rules for internships.
// Returns a list of { field, message }.
// An empty list means valid.

const DOMAINS = [
  "Cloud Computing",
  "Content Writing",
  "Cyber Security",
  "Data Analytics",
  "Digital Marketing",
  "Full Stack Development",
  "Python Development",
  "UI/UX"
];

const MODES = ['Remote', 'Hybrid', 'On-site'];

const FIELDS = [
  'id',
  'title',
  'domain',
  'mode',
  'location',
  'skills',
  'openings',
  'duration_weeks',
  'apply_by',
  'applications_open',
  'summary',
  'team',
  'organisation'
];

const REQUIRED = [
  'id',
  'title',
  'domain',
  'mode',
  'location',
  'skills',
  'openings',
  'duration_weeks',
  'apply_by'
];

function isRealDate(text) {
  if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return false;
  }

  const d = new Date(`${text}T00:00:00Z`);

  return (
    !Number.isNaN(d.getTime()) &&
    d.toISOString().slice(0, 10) === text
  );
}

/**
 * partial = true for PATCH:
 * only fields that are present are checked.
 * id cannot be changed.
 */
function validateInternship(body, { partial = false } = {}) {
  if (
    body === null ||
    typeof body !== 'object' ||
    Array.isArray(body)
  ) {
    return [
      {
        field: 'body',
        message: 'Send a JSON object'
      }
    ];
  }

  const errors = [];

  const has = (field) =>
    Object.prototype.hasOwnProperty.call(body, field);

  // Reject unknown fields
  for (const key of Object.keys(body)) {
    if (!FIELDS.includes(key)) {
      errors.push({
        field: key,
        message: 'Unknown field'
      });
    }
  }

  // Required fields for POST
  if (!partial) {
    for (const field of REQUIRED) {
      if (!has(field)) {
        errors.push({
          field,
          message: 'Required'
        });
      }
    }
  }

  // ID
  if (has('id')) {
    if (
      typeof body.id !== 'string' ||
      !/^INT-\d{3,}$/.test(body.id.trim())
    ) {
      errors.push({
        field: 'id',
        message: 'Must start with INT- followed by at least 3 digits'
      });
    }
  }

  // PATCH cannot change ID
  if (partial && has('id')) {
    errors.push({
      field: 'id',
      message: 'Cannot be changed'
    });
  }

  // Title
  if (has('title')) {
    if (
      typeof body.title !== 'string' ||
      body.title.trim().length < 3 ||
      body.title.trim().length > 80
    ) {
      errors.push({
        field: 'title',
        message: 'Must be a string between 3 and 80 characters'
      });
    }
  }

  // Domain
  if (has('domain')) {
    if (
      typeof body.domain !== 'string' ||
      !DOMAINS.includes(body.domain)
    ) {
      errors.push({
        field: 'domain',
        message: `Must be one of: ${DOMAINS.join(', ')}`
      });
    }
  }

  // Mode
  if (has('mode')) {
    if (
      typeof body.mode !== 'string' ||
      !MODES.includes(body.mode)
    ) {
      errors.push({
        field: 'mode',
        message: `Must be one of: ${MODES.join(', ')}`
      });
    }
  }

  // Location
  if (has('location')) {
    if (
      typeof body.location !== 'string' ||
      body.location.trim().length < 2 ||
      body.location.trim().length > 60
    ) {
      errors.push({
        field: 'location',
        message: 'Must be a string between 2 and 60 characters'
      });
    }
  }

  // Skills
  if (has('skills')) {
    if (
      !Array.isArray(body.skills) ||
      body.skills.length < 1 ||
      body.skills.length > 8
    ) {
      errors.push({
        field: 'skills',
        message: 'Must be an array containing 1 to 8 skills'
      });
    } else {
      body.skills.forEach((skill, index) => {
        if (
          typeof skill !== 'string' ||
          skill.trim().length < 1 ||
          skill.trim().length > 30
        ) {
          errors.push({
            field: `skills[${index}]`,
            message: 'Must be a string between 1 and 30 characters'
          });
        }
      });
    }
  }

  // Openings
  if (has('openings')) {
    if (
      !Number.isInteger(body.openings) ||
      body.openings < 1 ||
      body.openings > 50
    ) {
      errors.push({
        field: 'openings',
        message: 'Must be a whole number between 1 and 50'
      });
    }
  }

  // Duration
  if (has('duration_weeks')) {
    if (
      !Number.isInteger(body.duration_weeks) ||
      body.duration_weeks < 1 ||
      body.duration_weeks > 26
    ) {
      errors.push({
        field: 'duration_weeks',
        message: 'Must be a whole number between 1 and 26'
      });
    }
  }

  // Apply-by date
  if (has('apply_by')) {
    if (!isRealDate(body.apply_by)) {
      errors.push({
        field: 'apply_by',
        message: 'Must be a valid date in YYYY-MM-DD format'
      });
    }
  }

  // Applications open
  if (has('applications_open')) {
    if (typeof body.applications_open !== 'boolean') {
      errors.push({
        field: 'applications_open',
        message: 'Must be true or false'
      });
    }
  }

  // Optional text fields
  for (const field of ['summary', 'team', 'organisation']) {
    if (has(field)) {
      if (
        typeof body[field] !== 'string' ||
        body[field].trim().length > 300
      ) {
        errors.push({
          field,
          message: 'Must be a string with at most 300 characters'
        });
      }
    }
  }

  return errors;
}

module.exports = {
  validateInternship,
  isRealDate,
  DOMAINS,
  MODES,
  FIELDS
};