const AppError = require('../utils/AppError');

function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ error: err.error, message: err.message });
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
  console.error(err);
  return res.status(500).json({ error: 'INTERNAL_SERVER_ERROR', message: 'An unexpected error occurred.' });
}

module.exports = errorHandler;