const express = require('express');
const router = express.Router();
const { AuditLog } = require('../database');

router.get('/', async (req, res) => {
  const { entity_type, entity_id, limit = 200 } = req.query;
  const filter = {};
  if (entity_type) filter.entity_type = entity_type;
  if (entity_id) filter.entity_id = entity_id;
  const logs = await AuditLog.find(filter).sort({ changed_at: -1 }).limit(parseInt(limit)).lean();
  res.json(logs);
});

module.exports = router;
