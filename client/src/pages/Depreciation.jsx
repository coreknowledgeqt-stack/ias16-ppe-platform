import { useState, useEffect } from 'react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend } from 'recharts';

const fmt = v => Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function Depreciation() {
  const [assets, setAssets] = useState([]);
  const [selected, setSelected] = useState('');
  const [schedule, setSchedule] = useState([]);
  const [asset, setAsset] = useState(null);

  useEffect(() => { fetch('/api/assets').then(r => r.json()).then(setAssets).catch(() => {}); }, []);

  useEffect(() => {
    if (!selected) { setSchedule([]); setAsset(null); return; }
    const a = assets.find(x => x.id === selected);
    setAsset(a || null);
    fetch(`/api/assets/${selected}/schedule`).then(r => r.json()).then(setSchedule).catch(() => {});
  }, [selected, assets]);

  return (
    <div>
      <div className="card mb-4">
        <div className="card-header">
          <span className="card-title">⚙️ Depreciation Schedule Calculator</span>
          <select value={selected} onChange={e => setSelected(e.target.value)} style={{ width: 320 }}>
            <option value="">-- Select an asset --</option>
            {assets.filter(a => a.status === 'Active').map(a => (
              <option key={a.id} value={a.id}>{a.asset_code} — {a.description}</option>
            ))}
          </select>
        </div>
      </div>

      {asset && (
        <div className="grid-3 mb-4">
          {[
            { label: 'Cost', value: `$${fmt(asset.cost)}` },
            { label: 'Residual Value', value: `$${fmt(asset.residual_value)}` },
            { label: 'Depreciable Amount', value: `$${fmt(asset.cost - asset.residual_value)}` },
            { label: 'Useful Life', value: `${asset.useful_life_years} years` },
            { label: 'Method', value: asset.depreciation_method },
            { label: 'Current NBV', value: `$${fmt(asset.nbv)}`, highlight: true },
          ].map((s, i) => (
            <div key={i} className="stat-card" style={s.highlight ? { borderColor: '#1e40af', borderWidth: 2 } : {}}>
              <div className="stat-label">{s.label}</div>
              <div className="stat-value" style={{ fontSize: 20 }}>{s.value}</div>
            </div>
          ))}
        </div>
      )}

      {schedule.length > 0 && (
        <>
          <div className="card mb-4">
            <div className="card-header"><span className="card-title">📈 NBV Over Time</span></div>
            <div className="card-body">
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={schedule}>
                  <XAxis dataKey="year" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
                  <Tooltip formatter={v => `$${fmt(v)}`} />
                  <Legend />
                  <Line type="monotone" dataKey="closing_nbv" stroke="#1e40af" strokeWidth={2} name="Net Book Value" dot={false} />
                  <Line type="monotone" dataKey="accumulated_depreciation" stroke="#dc2626" strokeWidth={2} name="Accumulated Dep." dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card">
            <div className="card-header"><span className="card-title">📋 Full Depreciation Schedule</span></div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Year</th><th>Period</th>
                    <th className="text-right">Opening NBV</th>
                    <th className="text-right">Depreciation</th>
                    <th className="text-right">Acc. Depreciation</th>
                    <th className="text-right">Closing NBV</th>
                  </tr>
                </thead>
                <tbody>
                  {schedule.map((row, i) => (
                    <tr key={i} style={i === schedule.length - 1 ? { background: '#f0fdf4' } : {}}>
                      <td className="font-semibold">{row.year}</td>
                      <td>{row.period}</td>
                      <td className="text-right">${fmt(row.opening_nbv)}</td>
                      <td className="text-right negative">(${fmt(row.depreciation)})</td>
                      <td className="text-right">${fmt(row.accumulated_depreciation)}</td>
                      <td className="text-right font-bold">${fmt(row.closing_nbv)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {!selected && (
        <div className="card">
          <div className="empty-state" style={{ padding: 60 }}>
            <div className="empty-icon">📉</div>
            <p className="font-semibold" style={{ marginBottom: 8 }}>Select an asset to view its depreciation schedule</p>
            <p className="text-muted">Supports Straight-Line (SLM) and Double Declining Balance (DDB) methods per IAS 16</p>
          </div>
        </div>
      )}
    </div>
  );
}
