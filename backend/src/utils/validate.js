const AppError = require('./AppError');

const VALID_STRATEGIES = ['FIXED_MIN_MAX', 'DAILY_CONSUMPTION', 'LEAD_TIME_CONSUMPTION'];
const VALID_MOVEMENT_TYPES = ['IN', 'OUT', 'WRITE_OFF'];
const VALID_ORDER_STATUSES = ['DRAFT', 'SENT', 'CONFIRMED', 'DELIVERED', 'CANCELLED'];

function parsePositiveInt(value, fieldName = 'id') {
  if (typeof value === 'boolean' || value === null || value === undefined || String(value).trim() === '') {
    throw new AppError(400, 'VALIDATION_ERROR', `Invalid ${fieldName}; must be a positive integer.`);
  }
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw new AppError(400, 'VALIDATION_ERROR', `Invalid ${fieldName}; must be a positive integer.`);
  }
  return num;
}

function parseNonNegativeInt(value, fieldName) {
  if (typeof value === 'boolean' || value === null || value === undefined || String(value).trim() === '') {
    throw new AppError(400, 'VALIDATION_ERROR', `Invalid ${fieldName}; must be a non-negative integer.`);
  }
  const num = Number(value);
  if (!Number.isInteger(num) || num < 0) {
    throw new AppError(400, 'VALIDATION_ERROR', `Invalid ${fieldName}; must be a non-negative integer.`);
  }
  return num;
}

function parseNonNegativeNumber(value, fieldName) {
  if (typeof value === 'boolean' || value === null || value === undefined || String(value).trim() === '') {
    throw new AppError(400, 'VALIDATION_ERROR', `Invalid ${fieldName}; must be a non-negative number.`);
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw new AppError(400, 'VALIDATION_ERROR', `Invalid ${fieldName}; must be a non-negative number.`);
  }
  return num;
}

function validateStrategy(strategy) {
  if (strategy !== undefined && !VALID_STRATEGIES.includes(strategy)) {
    throw new AppError(400, 'VALIDATION_ERROR', `Invalid reorderStrategy. Allowed: ${VALID_STRATEGIES.join(', ')}.`);
  }
}

module.exports = { VALID_STRATEGIES, VALID_MOVEMENT_TYPES, VALID_ORDER_STATUSES, parsePositiveInt, parseNonNegativeInt, parseNonNegativeNumber, validateStrategy };