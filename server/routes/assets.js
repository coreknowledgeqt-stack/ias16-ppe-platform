const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { Asset, Disposal, AuditLog } = require('../database');

async function logAudit(entityType, entityId, action, field, oldVal, newVal, by = 'Admin') {
  await AuditLog.create({ id: uuidv4(), entity_type: entityType, entity_id: entityId, action, field_changed: field || null, old_value: oldVal != null ? String(oldVal) : null, new_value: newVal != null ? String(newVal) : null, changed_by: by, changed_at: new Date().toISOString() });
}

function calcNBV(asset, asOfDate) {
  const acqDate = new Date(asset.acquisition_date);
  const asOf = asOfDate ? new Date(asOfDate) : new Date();
  const yearsElapsed = Math.max(0, (asOf - acqDate) / (365.25 * 24 * 3600 * 1000));
  const depreciableAmount = asset.cost - (asset.residual_value || 0);
  let accDep = 0;
  if (asset.depreciation_method === 'SLM') {
    accDep = Math.min(depreciableAmount, (depreciableAmount / asset.useful_life_years) * yearsElapsed);
  } else if (asset.depreciation_method === 'DDB') {
    const rate = 2 / asset.useful_life_years;
    let nbv = asset.cost;
    for (let i = 0; i < Math.floor(yearsElapsed * 12); i++) {
      nbv -= Math.max(0, (nbv - (asset.residual_value || 0)) * (rate / 12));
    }
    accDep = asset.cost - nbv;
  }
  return {
    accumulated_depreciation: Math.round(Math.max(0, accDep) * 100) / 100,
    nbv: Math.round((asset.cost - Math.max(0, accDep)) * 100) / 100,
    years_elapsed: Math.round(yearsElapsed * 100) / 100
  };
}

router.get('/', async (req, res) => {
  const assets = await Asset.find().sort({ created_at: -1 }).lean();
  res.json(assets.map(a => ({ ...a, ...calcNBV(a) })));
});

router.get('/:id', async (req, res) => {
  const asset = await Asset.findOne({ id: req.params.id }).lean();
  if (!asset) return res.status(404).json({ error: 'Not found' });
  res.json({ ...asset, ...calcNBV(asset) });
});

router.post('/', async (req, res) => {
  const id = uuidv4();
  const asset = { id, ...req.body, cost: Number(req.body.cost), residual_value: Number(req.body.residual_value) || 0, useful_life_years: Number(req.body.useful_life_years), status: 'Active', created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
  await Asset.create(asset);
  await logAudit('ASSET', id, 'CREATE', 'all', null, JSON.stringify(req.body));
  res.status(201).json({ ...asset, ...calcNBV(asset) });
});

router.put('/:id', async (req, res) => {
  const existing = await Asset.findOne({ id: req.params.id }).lean();
  if (!existing) return res.status(404).json({ error: 'Not found' });
  const fields = ['description','asset_class','location','cost_center','cost','residual_value','useful_life_years','depreciation_method','revaluation_flag','componentization','notes','status'];
  for (const f of fields) { if (req.body[f] !== undefined && String(req.body[f]) !== String(existing[f])) await logAudit('ASSET', req.params.id, 'UPDATE', f, existing[f], req.body[f]); }
  const updated = { ...existing, ...req.body, updated_at: new Date().toISOString() };
  await Asset.updateOne({ id: req.params.id }, updated);
  res.json({ ...updated, ...calcNBV(updated) });
});

router.delete('/:id', async (req, res) => {
  const asset = await Asset.findOne({ id: req.params.id }).lean();
  if (!asset) return res.status(404).json({ error: 'Not found' });
  await logAudit('ASSET', req.params.id, 'DELETE', 'status', asset.status, 'Deleted');
  await Asset.deleteOne({ id: req.params.id });
  res.json({ message: 'Deleted' });
});

router.post('/:id/dispose', async (req, res) => {
  const asset = await Asset.findOne({ id: req.params.id }).lean();
  if (!asset) return res.status(404).json({ error: 'Not found' });
  const { disposal_date, disposal_proceeds, disposal_reason } = req.body;
  const { nbv } = calcNBV(asset, disposal_date);
  const gain_loss = (Number(disposal_proceeds) || 0) - nbv;
  const dispId = uuidv4();
  await Disposal.create({ id: dispId, asset_id: asset.id, disposal_date, disposal_proceeds: Number(disposal_proceeds) || 0, carrying_amount_at_disposal: nbv, gain_loss, disposal_reason, created_at: new Date().toISOString() });
  await Asset.updateOne({ id: req.params.id }, { status: 'Disposed', updated_at: new Date().toISOString() });
  await logAudit('ASSET', asset.id, 'DISPOSE', 'status', 'Active', 'Disposed');
  res.json({ disposal_id: dispId, gain_loss, carrying_amount: nbv });
});

router.get('/:id/schedule', async (req, res) => {
  const asset = await Asset.findOne({ id: req.params.id }).lean();
  if (!asset) return res.status(404).json({ error: 'Not found' });
  const schedule = [];
  const acqDate = new Date(asset.acquisition_date);
  let nbv = asset.cost, accDep = 0;
  const residual = asset.residual_value || 0;
  for (let y = 0; y < Math.ceil(asset.useful_life_years); y++) {
    let dep = asset.depreciation_method === 'SLM'
      ? Math.min(nbv - residual, (asset.cost - residual) / asset.useful_life_years)
      : Math.min(nbv - residual, (nbv - residual) * (2 / asset.useful_life_years));
    dep = Math.max(0, Math.round(dep * 100) / 100);
    const open = Math.round(nbv * 100) / 100;
    accDep += dep; nbv -= dep;
    schedule.push({ year: acqDate.getFullYear() + y, period: `Year ${y + 1}`, opening_nbv: open, depreciation: dep, accumulated_depreciation: Math.round(accDep * 100) / 100, closing_nbv: Math.round(nbv * 100) / 100 });
    if (nbv <= residual + 0.01) break;
  }
  res.json(schedule);
});

module.exports = { router, calcNBV };
