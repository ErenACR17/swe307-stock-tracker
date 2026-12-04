// UserService – staff accounts and access revocation (KVKK, security measure S9).
const prisma = require('../prisma');
const AppError = require('../utils/AppError');

const PUBLIC_FIELDS = { id: true, name: true, email: true, role: true, isActive: true, createdAt: true };

const list = () => prisma.user.findMany({ orderBy: { id: 'asc' }, select: PUBLIC_FIELDS });

// Users are never deleted, so their movements and orders stay in the audit trail.
async function deactivate(id, currentUserId) {
  if (id === currentUserId) throw new AppError(400, 'VALIDATION_ERROR', 'Managers cannot deactivate their own account.');
  return prisma.user.update({ where: { id }, data: { isActive: false }, select: PUBLIC_FIELDS });
}

module.exports = { list, deactivate };
