// Controller: reads and checks the request, calls SupplierService, sends the response.
const supplierService = require('../services/supplierService');
const AppError = require('../utils/AppError');
const { MAX_LEAD_TIME_DAYS, parsePositiveInt, parseNonNegativeInt } = require('../utils/validate');

// Contact fields are optional text; an empty value is stored as given.
function optionalText(value, field) {
  if (value === undefined || value === null) return value;
  if (typeof value !== 'string') throw new AppError(400, 'VALIDATION_ERROR', `${field} must be text.`);
  return value.trim();
}

async function list(req, res) {
  res.json(await supplierService.list());
}

async function create(req, res) {
  const { name, contactName, email, phone, leadTimeDays = 3 } = req.body;
  if (!name || typeof name !== 'string' || !name.trim()) throw new AppError(400, 'VALIDATION_ERROR', 'Supplier name is required.');
  const created = await supplierService.create({
    name: name.trim(),
    contactName: optionalText(contactName, 'contactName'),
    email: optionalText(email, 'email'),
    phone: optionalText(phone, 'phone'),
    leadTimeDays: parseNonNegativeInt(leadTimeDays, 'leadTimeDays', MAX_LEAD_TIME_DAYS),
  });
  res.status(201).json(created);
}

async function update(req, res) {
  const id = parsePositiveInt(req.params.id, 'id');
  const { name, contactName, email, phone, leadTimeDays } = req.body;
  if (name !== undefined && (typeof name !== 'string' || !name.trim())) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Supplier name cannot be empty.');
  }
  const changes = {};
  if (name !== undefined) changes.name = name.trim();
  if (contactName !== undefined) changes.contactName = optionalText(contactName, 'contactName');
  if (email !== undefined) changes.email = optionalText(email, 'email');
  if (phone !== undefined) changes.phone = optionalText(phone, 'phone');
  if (leadTimeDays !== undefined) changes.leadTimeDays = parseNonNegativeInt(leadTimeDays, 'leadTimeDays', MAX_LEAD_TIME_DAYS);
  res.json(await supplierService.update(id, changes));
}

async function remove(req, res) {
  await supplierService.remove(parsePositiveInt(req.params.id, 'id'));
  res.status(204).send();
}

module.exports = { list, create, update, remove };
