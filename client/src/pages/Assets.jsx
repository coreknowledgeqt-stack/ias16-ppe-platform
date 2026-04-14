import { useState, useEffect } from 'react';

const CLASSES = ['Land', 'Buildings', 'Plant & Machinery', 'Motor Vehicles', 'Furniture & Fittings', 'IT Equipment', 'CWIP', 'Other'];
const METHODS = [{ value: 'SLM', label: 'Straight-Line (SLM)' }, { value: 'DDB', label: 'Double Declining Balance (DDB)' }, { value: 'UOP', label: 'Units of Production (UOP)' }];
const fmt = v => v?.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });

const empty = { asset_code: '', description: '', asset_class: 'Buildings', location: '', cost_center: '', acquisition_date: '', cost: '', residual_value: '', useful_life_years: '', depreciation_method: 'SLM', revaluation_flag: 0, componentization: '', notes: '' };

export default function Assets() {
  const [assets, setAssets] = useState([]);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(empty);
  const [search, setSearch] = useState('');
  const [filterClass, setFilterClass] = useState('');
  const [disposeModal, setDisposeModal] = useState(null);
  const [disposeForm, setDisposeForm] = useState({ disposal_date: '', disposal_proceeds: '', disposal_reason: '' });
  const [msg, setMsg] = useState(null);

  const load = () => fetch('/api/assets').then(r => r.json()).then(setAssets).catch(() => {});
  useEffect(() => { load(); }, []);

  const showMsg = (text, type = 'success') => { setMsg({ text, type }); setTimeout(() => setMsg(null), 3000); };

  const openCreate = () => { setForm({ ...empty, asset_code: `AST-${Date.now().toString().slice(-5)}` }); setModal('create'); };
  const openEdit = a => { setForm({ ...a }); setModal('edit'); };

  const save = async () => {
    const method = modal === 'create' ? 'POST' : 'PUT';
    const url = modal === 'create' ? '/api/assets' : `/api/assets/${form.id}`;
    const r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    if (r.ok) { load(); setModal(null); showMsg(modal === 'create' ? 'Asset created successfully' : 'Asset updated'); }
    else showMsg('Error saving asset', 'danger');
  };

  const del = async id => {
    if (!confirm('Delete this asset? This cannot be undone.')) return;
    await fetch(`/api/assets/${id}`, { method: 'DELETE' });
    load(); showMsg('Asset deleted');
  };

  const dispose = async () => {
    const r = await fetch(`/api/assets/${disposeModal.id}/dispose`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(disposeForm) });
    if (r.ok) { const d = await r.json(); load(); setDisposeModal(null); showMsg(`Disposed. Gain/Loss: $${fmt(d.gain_loss)}`); }
  };

  const filtered = assets.filter(a =>
    (!search || a.description?.toLowerCase().includes(search.toLowerCase()) || a.asset_code?.toLowerCase().includes(search.toLowerCase())) &&
    (!filterClass || a.asset_class === filterClass)
  );

  const f = (k, v) => setForm(p => ({ ...p, [k]: v }));

  return (
    <div>
      {msg && <div className={`alert alert-${msg.type}`}>{msg.type === 'success' ? '✅' : '❌'} {msg.text}</div>}

      <div className="card mb-4">
        <div className="card-header">
          <span className="card-title">📋 Asset Register <span className="text-muted text-sm">({filtered.length} assets)</span></span>
          <div className="flex gap-2">
            <input placeholder="🔍 Search assets..." value={search} onChange={e => setSearch(e.target.value)} style={{ width: 200 }} />
            <select value={filterClass} onChange={e => setFilterClass(e.target.value)} style={{ width: 170 }}>
              <option value="">All Classes</option>
              {CLASSES.map(c => <option key={c}>{c}</option>)}
            </select>
            <button className="btn btn-primary" onClick={openCreate}>＋ Add Asset</button>
          </div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Asset Code</th><th>Description</th><th>Class</th><th>Acq. Date</th>
                <th className="text-right">Cost</th><th className="text-right">Acc. Dep.</th>
                <th className="text-right">NBV</th><th>Method</th><th>Status</th><th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={10}><div className="empty-state"><div className="empty-icon">🏗️</div><p>No assets found. Click <strong>+ Add Asset</strong> to get started.</p></div></td></tr>
              ) : filtered.map(a => (
                <tr key={a.id}>
                  <td><span className="badge badge-blue">{a.asset_code}</span></td>
                  <td><div className="font-semibold">{a.description}</div>{a.location && <div className="text-xs text-muted">{a.location}</div>}</td>
                  <td>{a.asset_class}</td>
                  <td>{a.acquisition_date}</td>
                  <td className="text-right">${fmt(a.cost)}</td>
                  <td className="text-right negative">${fmt(a.accumulated_depreciation)}</td>
                  <td className="text-right font-bold">${fmt(a.nbv)}</td>
                  <td><span className="badge badge-blue">{a.depreciation_method}</span></td>
                  <td><span className={`badge ${a.status === 'Active' ? 'badge-green' : 'badge-yellow'}`}>{a.status}</span></td>
                  <td>
                    <div className="flex gap-2">
                      <button className="btn btn-secondary btn-sm" onClick={() => openEdit(a)}>✏️</button>
                      {a.status === 'Active' && <button className="btn btn-success btn-sm" onClick={() => { setDisposeModal(a); setDisposeForm({ disposal_date: new Date().toISOString().split('T')[0], disposal_proceeds: '', disposal_reason: '' }); }}>🔄</button>}
                      <button className="btn btn-danger btn-sm" onClick={() => del(a.id)}>🗑️</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Asset Modal */}
      {modal && (
        <div className="modal-overlay" onClick={e => e.target.className === 'modal-overlay' && setModal(null)}>
          <div className="modal">
            <div className="modal-header">
              <span className="modal-title">{modal === 'create' ? '➕ New Asset' : '✏️ Edit Asset'}</span>
              <button className="close-btn" onClick={() => setModal(null)}>×</button>
            </div>
            <div className="modal-body">
              <div className="form-row form-row-2">
                <div className="form-group"><label>Asset Code *</label><input value={form.asset_code} onChange={e => f('asset_code', e.target.value)} /></div>
                <div className="form-group"><label>Asset Class *</label><select value={form.asset_class} onChange={e => f('asset_class', e.target.value)}>{CLASSES.map(c => <option key={c}>{c}</option>)}</select></div>
              </div>
              <div className="form-group"><label>Description *</label><input value={form.description} onChange={e => f('description', e.target.value)} /></div>
              <div className="form-row form-row-2">
                <div className="form-group"><label>Location</label><input value={form.location} onChange={e => f('location', e.target.value)} /></div>
                <div className="form-group"><label>Cost Center</label><input value={form.cost_center} onChange={e => f('cost_center', e.target.value)} /></div>
              </div>
              <div className="form-row form-row-3">
                <div className="form-group"><label>Acquisition Date *</label><input type="date" value={form.acquisition_date} onChange={e => f('acquisition_date', e.target.value)} /></div>
                <div className="form-group"><label>Cost ($) *</label><input type="number" value={form.cost} onChange={e => f('cost', e.target.value)} /></div>
                <div className="form-group"><label>Residual Value ($)</label><input type="number" value={form.residual_value} onChange={e => f('residual_value', e.target.value)} /></div>
              </div>
              <div className="form-row form-row-2">
                <div className="form-group"><label>Useful Life (Years) *</label><input type="number" value={form.useful_life_years} onChange={e => f('useful_life_years', e.target.value)} /></div>
                <div className="form-group"><label>Depreciation Method</label><select value={form.depreciation_method} onChange={e => f('depreciation_method', e.target.value)}>{METHODS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}</select></div>
              </div>
              <div className="form-group">
                <label><input type="checkbox" checked={form.revaluation_flag === 1} onChange={e => f('revaluation_flag', e.target.checked ? 1 : 0)} style={{ width: 'auto', marginRight: 8 }} />Revaluation Model (IAS 16.31)</label>
              </div>
              <div className="form-group"><label>Componentization Notes</label><textarea value={form.componentization} onChange={e => f('componentization', e.target.value)} placeholder="Describe separately depreciated components..." /></div>
              <div className="form-group"><label>Notes</label><textarea value={form.notes} onChange={e => f('notes', e.target.value)} /></div>
              {modal === 'edit' && (
                <div className="form-group"><label>Status</label><select value={form.status} onChange={e => f('status', e.target.value)}><option>Active</option><option>Disposed</option><option>Idle</option><option>Under Maintenance</option></select></div>
              )}
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setModal(null)}>Cancel</button>
              <button className="btn btn-primary" onClick={save}>💾 {modal === 'create' ? 'Create Asset' : 'Save Changes'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Dispose Modal */}
      {disposeModal && (
        <div className="modal-overlay">
          <div className="modal" style={{ maxWidth: 440 }}>
            <div className="modal-header">
              <span className="modal-title">🔄 Dispose Asset</span>
              <button className="close-btn" onClick={() => setDisposeModal(null)}>×</button>
            </div>
            <div className="modal-body">
              <div className="alert alert-info">Disposing: <strong>{disposeModal.description}</strong> (NBV: ${fmt(disposeModal.nbv)})</div>
              <div className="form-group"><label>Disposal Date</label><input type="date" value={disposeForm.disposal_date} onChange={e => setDisposeForm(p => ({ ...p, disposal_date: e.target.value }))} /></div>
              <div className="form-group"><label>Disposal Proceeds ($)</label><input type="number" value={disposeForm.disposal_proceeds} onChange={e => setDisposeForm(p => ({ ...p, disposal_proceeds: e.target.value }))} /></div>
              <div className="form-group"><label>Reason</label><input value={disposeForm.disposal_reason} onChange={e => setDisposeForm(p => ({ ...p, disposal_reason: e.target.value }))} /></div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setDisposeModal(null)}>Cancel</button>
              <button className="btn btn-danger" onClick={dispose}>✅ Confirm Disposal</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
