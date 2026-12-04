// AuthService – login with e-mail and password (UC1; FR1, NFR-S1).
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../prisma');
const AppError = require('../utils/AppError');

const TOKEN_LIFETIME = '24h';

async function login(email, password) {
  const user = await prisma.user.findFirst({ where: { email: { equals: email.trim(), mode: 'insensitive' } } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new AppError(401, 'UNAUTHORIZED', 'Invalid email or password.');
  }
  if (!user.isActive) throw new AppError(401, 'UNAUTHORIZED', 'User account is deactivated.');
  const payload = { id: user.id, name: user.name, email: user.email, role: user.role };
  const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: TOKEN_LIFETIME });
  return { token, user: payload };
}

module.exports = { login };
