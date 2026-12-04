// SupplierService – suppliers and their delivery lead time (UC3; FR3).
const prisma = require('../prisma');

const list = () => prisma.supplier.findMany({ orderBy: { id: 'asc' } });

const create = (data) => prisma.supplier.create({ data });

const update = (id, changes) => prisma.supplier.update({ where: { id }, data: changes });

// A supplier with purchase orders cannot be deleted (409 via the error handler); its products keep working
// without a default supplier (supplierId = null, ON DELETE SET NULL).
const remove = (id) => prisma.supplier.delete({ where: { id } });

module.exports = { list, create, update, remove };
