// Controller: low-stock alerts (AlertService) and reorder suggestions (ReorderSuggestion).
const alertService = require('../services/alertService');
const reorderSuggestion = require('../services/reorderSuggestion');
const { parsePositiveInt, validateStrategy } = require('../utils/validate');

async function list(req, res) {
  const { resolved } = req.query;
  res.json(await alertService.listAlerts({ resolved: resolved === 'true' ? true : resolved === 'false' ? false : undefined }));
}

async function resolve(req, res) {
  res.json(await alertService.resolve(parsePositiveInt(req.params.id, 'id')));
}

async function suggestions(req, res) {
  validateStrategy(req.query.strategy);
  res.json(await reorderSuggestion.suggestionsForLowStock(req.query.strategy));
}

module.exports = { list, resolve, suggestions };
