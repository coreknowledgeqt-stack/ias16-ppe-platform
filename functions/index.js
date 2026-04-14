const functions = require('firebase-functions');
const admin = require('firebase-admin');
const express = require('express');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');

admin.initializeApp();
const db = admin.firestore();

const app = express();
app.use(cors({ origin: true }));
app.use(express.json());

// ─── Helpers ──────────────────────────────────────────────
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

function r(v) { return Math.round((v || 0) * 100) / 100; }

async function logAudit(entityType, entityId, action, field, oldVal, newVal, by = 'Admin') {
  await db.collection('audit_log').add({ id: uuidv4(), entity_type: entityType, entity_id: entityId, action, field_changed: field || null, old_value: oldVal != null ? String(oldVal) : null, new_value: newVal != null ? String(newVal) : null, changed_by: by, changed_at: new Date().toISOString() });
}

// ─── ASSETS ───────────────────────────────────────────────
app.get('/api/assets', async (req, res) => {
  const snap = await db.collection('assets').orderBy('created_at', 'desc').get();
  res.json(snap.docs.map(d => ({ ...d.data(), ...calcNBV(d.data()) })));
});

app.get('/api/assets/:id', async (req, res) => {
  const doc = await db.collection('assets').doc(req.params.id).get();
  if (!doc.exists) return res.status(404).json({ error: 'Not found' });
  res.json({ ...doc.data(), ...calcNBV(doc.data()) });
});

app.post('/api/assets', async (req, res) => {
  const id = uuidv4();
  const asset = { id, ...req.body, cost: Number(req.body.cost), residual_value: Number(req.body.residual_value) || 0, useful_life_years: Number(req.body.useful_life_years), status: 'Active', created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
  await db.collection('assets').doc(id).set(asset);
  await logAudit('ASSET', id, 'CREATE', 'all', null, JSON.stringify(req.body));
  res.status(201).json({ ...asset, ...calcNBV(asset) });
});

app.put('/api/assets/:id', async (req, res) => {
  const doc = await db.collection('assets').doc(req.params.id).get();
  if (!doc.exists) return res.status(404).json({ error: 'Not found' });
  const existing = doc.data();
  const fields = ['description','asset_class','location','cost_center','cost','residual_value','useful_life_years','depreciation_method','revaluation_flag','componentization','notes','status'];
  for (const f of fields) { if (req.body[f] !== undefined && String(req.body[f]) !== String(existing[f])) await logAudit('ASSET', req.params.id, 'UPDATE', f, existing[f], req.body[f]); }
  const updated = { ...existing, ...req.body, updated_at: new Date().toISOString() };
  await db.collection('assets').doc(req.params.id).set(updated);
  res.json({ ...updated, ...calcNBV(updated) });
});

app.delete('/api/assets/:id', async (req, res) => {
  const doc = await db.collection('assets').doc(req.params.id).get();
  if (!doc.exists) return res.status(404).json({ error: 'Not found' });
  await logAudit('ASSET', req.params.id, 'DELETE', 'status', doc.data().status, 'Deleted');
  await db.collection('assets').doc(req.params.id).delete();
  res.json({ message: 'Deleted' });
});

app.post('/api/assets/:id/dispose', async (req, res) => {
  const doc = await db.collection('assets').doc(req.params.id).get();
  if (!doc.exists) return res.status(404).json({ error: 'Not found' });
  const asset = doc.data();
  const { disposal_date, disposal_proceeds, disposal_reason } = req.body;
  const { nbv } = calcNBV(asset, disposal_date);
  const gain_loss = (Number(disposal_proceeds) || 0) - nbv;
  const dispId = uuidv4();
  await db.collection('disposals').doc(dispId).set({ id: dispId, asset_id: asset.id, disposal_date, disposal_proceeds: Number(disposal_proceeds) || 0, carrying_amount_at_disposal: nbv, gain_loss, disposal_reason, created_at: new Date().toISOString() });
  await db.collection('assets').doc(req.params.id).update({ status: 'Disposed', updated_at: new Date().toISOString() });
  await logAudit('ASSET', asset.id, 'DISPOSE', 'status', 'Active', 'Disposed');
  res.json({ disposal_id: dispId, gain_loss, carrying_amount: nbv });
});

app.get('/api/assets/:id/schedule', async (req, res) => {
  const doc = await db.collection('assets').doc(req.params.id).get();
  if (!doc.exists) return res.status(404).json({ error: 'Not found' });
  const asset = doc.data();
  const schedule = [];
  const acqDate = new Date(asset.acquisition_date);
  let nbv = asset.cost;
  let accDep = 0;
  const residual = asset.residual_value || 0;
  for (let y = 0; y < Math.ceil(asset.useful_life_years); y++) {
    let dep = 0;
    if (asset.depreciation_method === 'SLM') dep = Math.min(nbv - residual, (asset.cost - residual) / asset.useful_life_years);
    else if (asset.depreciation_method === 'DDB') dep = Math.min(nbv - residual, (nbv - residual) * (2 / asset.useful_life_years));
    dep = Math.max(0, r(dep));
    const open = r(nbv);
    accDep += dep; nbv -= dep;
    schedule.push({ year: acqDate.getFullYear() + y, period: `Year ${y + 1}`, opening_nbv: open, depreciation: dep, accumulated_depreciation: r(accDep), closing_nbv: r(nbv) });
    if (nbv <= residual + 0.01) break;
  }
  res.json(schedule);
});

// ─── REPORTS ──────────────────────────────────────────────
app.get('/api/reports/dashboard', async (req, res) => {
  const [assetsSnap, disposalsSnap] = await Promise.all([
    db.collection('assets').get(),
    db.collection('disposals').orderBy('created_at', 'desc').limit(5).get()
  ]);
  const assets = assetsSnap.docs.map(d => d.data());
  const active = assets.filter(a => a.status === 'Active');
  const disposed = assets.filter(a => a.status === 'Disposed');
  const totalCost = active.reduce((s, a) => s + a.cost, 0);
  const totalNBV = active.reduce((s, a) => s + calcNBV(a).nbv, 0);
  const byClass = {};
  active.forEach(a => { if (!byClass[a.asset_class]) byClass[a.asset_class] = { count: 0, cost: 0, nbv: 0 }; byClass[a.asset_class].count++; byClass[a.asset_class].cost += a.cost; byClass[a.asset_class].nbv += calcNBV(a).nbv; });
  const fullyDep = active.filter(a => calcNBV(a).nbv <= (a.residual_value || 0) + 1);
  res.json({
    summary: { total_assets: active.length, disposed_assets: disposed.length, total_cost: r(totalCost), total_nbv: r(totalNBV), total_accumulated_depreciation: r(totalCost - totalNBV), depreciation_rate: totalCost > 0 ? r(((totalCost - totalNBV) / totalCost) * 100) : 0, fully_depreciated_count: fullyDep.length },
    by_class: Object.entries(byClass).map(([cls, v]) => ({ asset_class: cls, count: v.count, cost: r(v.cost), nbv: r(v.nbv) })),
    recent_assets: active.slice(0, 5).map(a => ({ ...a, ...calcNBV(a) })),
    recent_disposals: disposalsSnap.docs.map(d => d.data()),
    alerts: [
      ...fullyDep.slice(0, 5).map(a => ({ type: 'warning', asset_id: a.id, asset_code: a.asset_code, message: `${a.description} is fully depreciated but still active` })),
      ...active.filter(a => !a.residual_value).slice(0, 3).map(a => ({ type: 'info', asset_id: a.id, asset_code: a.asset_code, message: `${a.description} has zero residual value — review recommended` }))
    ]
  });
});

app.get('/api/reports/rollforward', async (req, res) => {
  const fromDate = req.query.from_date || `${new Date().getFullYear()}-01-01`;
  const toDate = req.query.to_date || new Date().toISOString().split('T')[0];
  const [assetsSnap, disposalsSnap, revalsSnap] = await Promise.all([
    db.collection('assets').get(),
    db.collection('disposals').get(),
    db.collection('revaluations').get()
  ]);
  const assets = assetsSnap.docs.map(d => d.data());
  const disposals = disposalsSnap.docs.map(d => d.data()).filter(d => d.disposal_date >= fromDate && d.disposal_date <= toDate);
  const revals = revalsSnap.docs.map(d => d.data()).filter(rv => rv.revaluation_date >= fromDate && rv.revaluation_date <= toDate);
  const classes = [...new Set(assets.map(a => a.asset_class))];
  const byClass = classes.map(cls => {
    const ca = assets.filter(a => a.asset_class === cls);
    const opening = ca.filter(a => a.acquisition_date < fromDate);
    const additions = ca.filter(a => a.acquisition_date >= fromDate && a.acquisition_date <= toDate);
    const classDisposals = disposals.filter(d => ca.find(a => a.id === d.asset_id));
    const classRevals = revals.filter(rv => ca.find(a => a.id === rv.asset_id));
    const openNBV = opening.reduce((s, a) => s + a.cost, 0) - opening.reduce((s, a) => s + calcNBV(a, fromDate).accumulated_depreciation, 0);
    const addCost = additions.reduce((s, a) => s + a.cost, 0);
    const dispCost = classDisposals.reduce((s, d) => s + d.carrying_amount_at_disposal, 0);
    const depCharge = ca.reduce((s, a) => s + Math.max(0, calcNBV(a, toDate).accumulated_depreciation - calcNBV(a, fromDate).accumulated_depreciation), 0);
    const revalSurplus = classRevals.reduce((s, rv) => s + (rv.surplus_deficit || 0), 0);
    return { asset_class: cls, opening_nbv: r(openNBV), additions: r(addCost), disposals: r(dispCost), depreciation_charge: r(depCharge), revaluation_surplus: r(revalSurplus), closing_nbv: r(openNBV + addCost - dispCost - depCharge + revalSurplus), asset_count: ca.length };
  });
  const totals = byClass.reduce((t, row) => ({ opening_nbv: t.opening_nbv + row.opening_nbv, additions: t.additions + row.additions, disposals: t.disposals + row.disposals, depreciation_charge: t.depreciation_charge + row.depreciation_charge, revaluation_surplus: t.revaluation_surplus + row.revaluation_surplus, closing_nbv: t.closing_nbv + row.closing_nbv }), { opening_nbv: 0, additions: 0, disposals: 0, depreciation_charge: 0, revaluation_surplus: 0, closing_nbv: 0 });
  res.json({ from_date: fromDate, to_date: toDate, by_class: byClass, totals });
});

app.get('/api/reports/disclosures', async (req, res) => {
  const snap = await db.collection('assets').where('status', '==', 'Active').get();
  const assets = snap.docs.map(d => d.data());
  const byClass = {};
  assets.forEach(a => { if (!byClass[a.asset_class]) byClass[a.asset_class] = []; byClass[a.asset_class].push(a); });
  const disclosures = Object.entries(byClass).map(([cls, items]) => {
    const lives = items.map(a => a.useful_life_years);
    return { asset_class: cls, measurement_basis: items.some(a => a.revaluation_flag) ? 'Revaluation Model' : 'Cost Model', depreciation_methods: [...new Set(items.map(a => a.depreciation_method))], useful_life_range: `${Math.min(...lives)} - ${Math.max(...lives)} years`, gross_carrying_amount: r(items.reduce((s, a) => s + a.cost, 0)), accumulated_depreciation: r(items.reduce((s, a) => s + calcNBV(a).accumulated_depreciation, 0)), net_carrying_amount: r(items.reduce((s, a) => s + calcNBV(a).nbv, 0)), asset_count: items.length };
  });
  res.json({ generated_at: new Date().toISOString(), disclosures });
});

// ─── AUDIT ────────────────────────────────────────────────
app.get('/api/audit', async (req, res) => {
  let query = db.collection('audit_log').orderBy('changed_at', 'desc').limit(200);
  const snap = await query.get();
  let logs = snap.docs.map(d => d.data());
  if (req.query.entity_type) logs = logs.filter(l => l.entity_type === req.query.entity_type);
  if (req.query.entity_id) logs = logs.filter(l => l.entity_id === req.query.entity_id);
  res.json(logs);
});

exports.api = functions.https.onRequest(app);
