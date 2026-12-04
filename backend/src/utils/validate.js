const AppError = require('./AppError');

const VALID_STRATEGIES = ['FIXED_MIN_MAX', 'DAILY_CONSUMPTION', 'LEAD_TIME_CONSUMPTION'];
const VALID_MOVEMENT_TYPES = ['IN', 'OUT', 'WRITE_OFF'];
const VALID_ORDER_STATUSES = ['DRAFT', 'SENT', 'CONFIRMED', 'DELIVERED', 'CANCELLED'];

// Upper limits keep every value inside its database column, so a too-large number is a 400, never a 500.
const MAX_ID = 2147483647; // INT column
const MAX_QUANTITY = 1000000; // one movement, one order line, one stock level
const MAX_LEAD_TIME_DAYS = 365;
const MAX_MONEY = 99999999.99; // DECIMAL(10, 2): unit price and unit cost
const MAX_ORDER_TOTAL = 9999999999.99; // DECIMAL(12, 2): purchase order total

function isBlank(value) {
  return typeof value === 'boolean' || value === null || value === undefined || String(value).trim() === '';
}

function parsePositiveInt(value, fieldName = 'id', max = MAX_ID) {
  const num = isBlank(value) ? NaN : Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw new AppError(400, 'VALIDATION_ERROR', `Invalid ${fieldName}; must be a positive integer.`);
  }
  if (num > max) throw new AppError(400, 'VALIDATION_ERROR', `Invalid ${fieldName}; must be at most ${max}.`);
  return num;
}

function parseNonNegativeInt(value, fieldName, max = MAX_QUANTITY) {
  const num = isBlank(value) ? NaN : Number(value);
  if (!Number.isInteger(num) || num < 0) {
    throw new AppError(400, 'VALIDATION_ERROR', `Invalid ${fieldName}; must be a non-negative integer.`);
  }
  if (num > max) throw new AppError(400, 'VALIDATION_ERROR', `Invalid ${fieldName}; must be at most ${max}.`);
  return num;
}

function parseNonNegativeNumber(value, fieldName, max = MAX_MONEY) {
  const num = isBlank(value) ? NaN : Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw new AppError(400, 'VALIDATION_ERROR', `Invalid ${fieldName}; must be a non-negative number.`);
  }
  if (num > max) throw new AppError(400, 'VALIDATION_ERROR', `Invalid ${fieldName}; must be at most ${max}.`);
  return num;
}

function requireNonEmptyString(value, fieldName) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new AppError(400, 'VALIDATION_ERROR', `${fieldName} must be a non-empty string.`);
  }
  return value.trim();
}

function validateStrategy(strategy) {
  if (strategy !== undefined && !VALID_STRATEGIES.includes(strategy)) {
    throw new AppError(400, 'VALIDATION_ERROR', `Invalid reorderStrategy. Allowed: ${VALID_STRATEGIES.join(', ')}.`);
  }
}

module.exports = {
  VALID_STRATEGIES,
  VALID_MOVEMENT_TYPES,
  VALID_ORDER_STATUSES,
  MAX_QUANTITY,
  MAX_LEAD_TIME_DAYS,
  MAX_MONEY,
  MAX_ORDER_TOTAL,
  parsePositiveInt,
  parseNonNegativeInt,
  parseNonNegativeNumber,
  requireNonEmptyString,
  validateStrategy,
};
