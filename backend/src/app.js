// Express application. Layers (report 5.8): routes + auth middleware -> controllers -> services -> repository (Prisma).
require('dotenv').config({ quiet: true });
const express = require('express');
const cors = require('cors');
const prisma = require('./prisma');
const errorHandler = require('./middleware/errorHandler');

// Registers AlertService as an observer of StockService (Observer pattern) before any request arrives.
require('./services/alertService');

const app = express();
const origins = (process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:3000').split(',').map((s) => s.trim());
app.use(cors({ origin: origins, credentials: true }));
app.use(express.json());

app.get('/api/health', async (req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ status: 'ok', database: 'connected' });
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/products', require('./routes/products'));
app.use('/api/stock-movements', require('./routes/stockMovements'));
app.use('/api/suppliers', require('./routes/suppliers'));
app.use('/api/purchase-orders', require('./routes/purchaseOrders'));
app.use('/api', require('./routes/alerts'));
app.use('/api', errorHandler.notFound);

app.use(errorHandler);
module.exports = app;
