const AppError = require('../utils/AppError');

// Turns every error into the JSON error body of docs/api-endpoints.md, section 1: { error, message }.
function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ error: err.error, message: err.message });
  }
  // Body that is not valid JSON (thrown by express.json before any route runs)
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Request body is not valid JSON.' });
  }
  if (err.name === 'PrismaClientValidationError') {
    return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Invalid input type or format.' });
  }
  if (err.code === 'P2002') {
    const field = err.meta?.target?.join(', ') || 'field';
    return res.status(409).json({ error: 'CONFLICT', message: `Duplicate value for ${field}.` });
  }
  if (err.code === 'P2003') {
    if (req.method === 'DELETE') {
      return res.status(409).json({ error: 'CONFLICT', message: 'Resource is referenced by other records and cannot be deleted.' });
    }
    return res.status(404).json({ error: 'NOT_FOUND', message: 'Referenced record was not found.' });
  }
  if (err.code === 'P2025') {
    return res.status(404).json({ error: 'NOT_FOUND', message: 'Requested resource was not found.' });
  }
  // A value outside its column (the validators normally stop this earlier)
  if (err.code === 'P2020') {
    return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'A value is out of the allowed range.' });
  }
  console.error(err);
  return res.status(500).json({ error: 'INTERNAL_SERVER_ERROR', message: 'An unexpected error occurred.' });
}

// Any /api path that no route matched (B4): JSON, like every other error.
function notFound(req, res) {
  res.status(404).json({ error: 'NOT_FOUND', message: `No endpoint for ${req.method} ${req.originalUrl}.` });
}

module.exports = errorHandler;
module.exports.notFound = notFound;
