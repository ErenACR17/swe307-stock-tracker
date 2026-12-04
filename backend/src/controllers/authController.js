// Controller: login and the current user.
const authService = require('../services/authService');
const AppError = require('../utils/AppError');

async function login(req, res) {
  const { email, password } = req.body ?? {};
  if (!email || !password) throw new AppError(400, 'VALIDATION_ERROR', 'Email and password are required.');
  if (typeof email !== 'string' || typeof password !== 'string') {
    throw new AppError(400, 'VALIDATION_ERROR', 'Email and password must be text.');
  }
  res.json(await authService.login(email, password));
}

function me(req, res) {
  res.json(req.user);
}

module.exports = { login, me };
