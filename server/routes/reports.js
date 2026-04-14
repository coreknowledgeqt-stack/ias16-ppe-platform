const express = require('express');
const router = express.Router();
const { Asset, Disposal, Revaluation } = require('../database');
const { calcNBV } = require('./assets');

const r = v => Math.round((v || 0) * 100) / 100;

router.get('/dashboard', async (req, res) => {
  const [assets, recentDisposals] = await Promise.all([
    Asset.find().lean(),
    Disposal.find().sort({ created_at: -1 }).limit(5).lean()
  ]);
  const active = assets.filter(a => a.status === 'Active');
  const disposed = assets.filter(a => a.status === 'Disposed');
  const totalCost = active.reduce((s, a) => s + a.cost, 0);
  const totalNBV = active.reduce((s, a) => s + calcNBV(a).nbv, 0);
  const byClass = {};
  active.forEach(a => {
    if (!byClass[a.asset_class]) byClass[a.asset_class] = { count: 0, cost: 0, nbv: 0 };
    byClass[a.asset_class].count++;
    byClass[a.asset_class].cost += a.cost;
    byClass[a.asset_class].nbv += calcNBV(a).nbv;
  });
  const fullyDep = active.filter(a => calcNBV(a).nbv <= (a.residual_value || 0) + 1);
  res.json({
    summary: {
      total_assets: active.length, disposed_assets: disposed.length,
      total_cost: r(totalCost), total_nbv: r(totalNBV),
      total_accumulated_depreciation: r(totalCost - totalNBV),
      depreciation_rate: totalCost > 0 ? r(((totalCost - totalNBV) / totalCost) * 100) : 0,
      fully_depreciated_count: fullyDep.length
    },
    by_class: Object.entries(byClass).map(([cls, v]) => ({ asset_class: cls, count: v.count, cost: r(v.cost), nbv: r(v.nbv) })),
    recent_assets: active.slice(0, 5).map(a => ({ ...a, ...calcNBV(a) })),
    recent_disposals: recentDisposals,
    alerts: [
      ...fullyDep.slice(0, 5).map(a => ({ type: 'warning', asset_id: a.id, asset_code: a.asset_code, message: `${a.description} is fully depreciated but still active` })),
      ...active.filter(a => !a.residual_value).slice(0, 3).map(a => ({ type: 'info', asset_id: a.id, asset_code: a.asset_code, message: `${a.description} has zero residual value — review recommended` }))
    ]
  });
});

router.get('/rollforward', async (req, res) => {
  const fromDate = req.query.from_date || `${new Date().getFullYear()}-01-01`;
  const toDate = req.query.to_date || new Date().toISOString().split('T')[0];
  const [assets, disposals, revals] = await Promise.all([
    Asset.find().lean(),
    Disposal.find().lean(),
    Revaluation.find().lean()
  ]);
  const periodDisposals = disposals.filter(d => d.disposal_date >= fromDate && d.disposal_date <= toDate);
  const periodRevals = revals.filter(rv => rv.revaluation_date >= fromDate && rv.revaluation_date <= toDate);
  const classes = [...new Set(assets.map(a => a.asset_class))];
  const byClass = classes.map(cls => {
    const ca = assets.filter(a => a.asset_class === cls);
    const opening = ca.filter(a => a.acquisition_date < fromDate);
    const additions = ca.filter(a => a.acquisition_date >= fromDate && a.acquisition_date <= toDate);
    const classDisposals = periodDisposals.filter(d => ca.find(a => a.id === d.asset_id));
    const classRevals = periodRevals.filter(rv => ca.find(a => a.id === rv.asset_id));
    const openNBV = opening.reduce((s, a) => s + a.cost - calcNBV(a, fromDate).accumulated_depreciation, 0);
    const addCost = additions.reduce((s, a) => s + a.cost, 0);
    const dispCost = classDisposals.reduce((s, d) => s + d.carrying_amount_at_disposal, 0);
    const depCharge = ca.reduce((s, a) => s + Math.max(0, calcNBV(a, toDate).accumulated_depreciation - calcNBV(a, fromDate).accumulated_depreciation), 0);
    const revalSurplus = classRevals.reduce((s, rv) => s + (rv.surplus_deficit || 0), 0);
    return { asset_class: cls, opening_nbv: r(openNBV), additions: r(addCost), disposals: r(dispCost), depreciation_charge: r(depCharge), revaluation_surplus: r(revalSurplus), closing_nbv: r(openNBV + addCost - dispCost - depCharge + revalSurplus), asset_count: ca.length };
  });
  const totals = byClass.reduce((t, row) => ({
    opening_nbv: t.opening_nbv + row.opening_nbv, additions: t.additions + row.additions,
    disposals: t.disposals + row.disposals, depreciation_charge: t.depreciation_charge + row.depreciation_charge,
    revaluation_surplus: t.revaluation_surplus + row.revaluation_surplus, closing_nbv: t.closing_nbv + row.closing_nbv
  }), { opening_nbv: 0, additions: 0, disposals: 0, depreciation_charge: 0, revaluation_surplus: 0, closing_nbv: 0 });
  res.json({ from_date: fromDate, to_date: toDate, by_class: byClass, totals });
});

router.get('/disclosures', async (req, res) => {
  const assets = await Asset.find({ status: 'Active' }).lean();
  const byClass = {};
  assets.forEach(a => { if (!byClass[a.asset_class]) byClass[a.asset_class] = []; byClass[a.asset_class].push(a); });
  const disclosures = Object.entries(byClass).map(([cls, items]) => {
    const lives = items.map(a => a.useful_life_years);
    return {
      asset_class: cls,
      measurement_basis: items.some(a => a.revaluation_flag) ? 'Revaluation Model' : 'Cost Model',
      depreciation_methods: [...new Set(items.map(a => a.depreciation_method))],
      useful_life_range: `${Math.min(...lives)} - ${Math.max(...lives)} years`,
      gross_carrying_amount: r(items.reduce((s, a) => s + a.cost, 0)),
      accumulated_depreciation: r(items.reduce((s, a) => s + calcNBV(a).accumulated_depreciation, 0)),
      net_carrying_amount: r(items.reduce((s, a) => s + calcNBV(a).nbv, 0)),
      asset_count: items.length
    };
  });
  res.json({ generated_at: new Date().toISOString(), disclosures });
});

module.exports = router;
