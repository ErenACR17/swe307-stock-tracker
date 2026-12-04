// Repository layer: the Prisma client is the only way the services reach the PostgreSQL database.
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
module.exports = prisma;
