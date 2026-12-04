// Controller: staff accounts (Manager only).
const userService = require('../services/userService');
const { parsePositiveInt } = require('../utils/validate');

async function list(req, res) {
  res.json(await userService.list());
}

async function deactivate(req, res) {
  res.json(await userService.deactivate(parsePositiveInt(req.params.id, 'id'), req.user.id));
}

module.exports = { list, deactivate };
