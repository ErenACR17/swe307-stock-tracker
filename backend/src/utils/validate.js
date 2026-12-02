const AppError = require('./AppError');

const VALID_STRATEGIES = ['FIXED_MIN_MAX', 'DAILY_CONSUMPTION', 'LEAD_TIME_CONSUMPTION'];
const VALID_MOVEMENT_TYPES = ['IN', 'OUT', 'WRITE_OFF'];
const VALID_ORDER_STATUSES = ['DRAFT', 'SENT', 'CONFIRMED', 'DELIVERED', 'CANCELLED'];

function parsePositiveInt(value, fieldName = 'id') {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw new AppError(400, 'VALIDATION_ERROR', `Invalid ${fieldName}; must be a positive integer.`);
  }
  return num;
}

function validateStrategy(strategy) {
  if (strategy !== undefined && !VALID_STRATEGIES.includes(strategy)) {
    throw new AppError(400, 'VALIDATION_ERROR', `Invalid reorderStrategy. Allowed: ${VALID_STRATEGIES.join(', ')}.`);
  }
}

module.exports = { VALID_STRATEGIES, VALID_MOVEMENT_TYPES, VALID_ORDER_STATUSES, parsePositiveInt, validateStrategy };