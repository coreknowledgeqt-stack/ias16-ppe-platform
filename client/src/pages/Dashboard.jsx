import { useState, useEffect } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';

const COLORS = ['#1e40af','#3b82f6','#059669','#d97706','#7c3aed','#db2777','#0891b2','#65a30d'];
const fmt = v => v?.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });

export default function Dashboard() {
  const [data, setData] = useState(null);

  useEffect(() => {
    fetch('/api/reports/dashboard')
      .then(r => r.json())
      .then(setData)
      .catch(() => setData({ summary: {}, by_class: [], alerts: [], recent_assets: [] }));
  }, []);

  if (!data) return <div className="loading">⏳ Loading dashboard...</div>;

  const { summary, by_class, alerts, recent_assets } = data;

  return (
    <div>
      {/* Stats */}
      <div className="stats-grid">
        {[
          { icon: '🏗️', label: 'Total Assets', value: summary.total_assets || 0, sub: `${summary.disposed_assets || 0} disposed` },
          { icon: '💰', label: 'Total Cost', value: `$${fmt(summary.total_cost)}`, sub: 'Gross carrying amount' },
          { icon: '📊', label: 'Net Book Value', value: `$${fmt(summary.total_nbv)}`, sub: 'After depreciation' },
          { icon: '📉', label: 'Accumulated Dep.', value: `$${fmt(summary.total_accumulated_depreciation)}`, sub: `${summary.depreciation_rate || 0}% depreciated` },
          { icon: '⚠️', label: 'Fully Depreciated', value: summary.fully_depreciated_count || 0, sub: 'Still in use' },
        ].map((s, i) => (
          <div className="stat-card" key={i}>
            <div className="stat-icon">{s.icon}</div>
            <div className="stat-label">{s.label}</div>
            <div className="stat-value">{s.value}</div>
            <div className="stat-sub">{s.sub}</div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid-2 mb-6">
        <div className="card">
          <div className="card-header"><span className="card-title">📊 NBV by Asset Class</span></div>
          <div className="card-body">
            {by_class.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={by_class}>
                  <XAxis dataKey="asset_class" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={v => `$${(v/1000).toFixed(0)}k`} />
                  <Tooltip formatter={v => `$${fmt(v)}`} />
                  <Bar dataKey="cost" fill="#bfdbfe" name="Cost" radius={[3,3,0,0]} />
                  <Bar dataKey="nbv" fill="#1e40af" name="NBV" radius={[3,3,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : <div className="empty-state"><div className="empty-icon">📊</div><p>No assets yet</p></div>}
          </div>
        </div>

        <div className="card">
          <div className="card-header"><span className="card-title">🥧 Asset Distribution</span></div>
          <div className="card-body">
            {by_class.length > 0 ? (
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={by_class} dataKey="cost" nameKey="asset_class" cx="50%" cy="50%" outerRadius={80} label={({ asset_class, percent }) => `${asset_class} ${(percent*100).toFixed(0)}%`} labelLine={false}>
                    {by_class.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={v => `$${fmt(v)}`} />
                </PieChart>
              </ResponsiveContainer>
            ) : <div className="empty-state"><div className="empty-icon">🥧</div><p>No assets yet</p></div>}
          </div>
        </div>
      </div>

      {/* Alerts & Recent */}
      <div className="grid-2">
        <div className="card">
          <div className="card-header"><span className="card-title">⚠️ Compliance Alerts</span></div>
          <div className="card-body">
            {alerts && alerts.length > 0 ? alerts.map((a, i) => (
              <div key={i} className={`alert alert-${a.type === 'warning' ? 'warning' : 'info'}`}>
                <span>{a.type === 'warning' ? '⚠️' : 'ℹ️'}</span>
                <div>
                  <div className="font-semibold">{a.asset_code}</div>
                  <div>{a.message}</div>
                </div>
              </div>
            )) : (
              <div className="alert alert-success">
                <span>✅</span>
                <div>No compliance issues detected. All assets are within normal parameters.</div>
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header"><span className="card-title">🆕 Recent Assets</span></div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Code</th><th>Description</th><th>Class</th><th className="text-right">NBV</th></tr></thead>
              <tbody>
                {recent_assets && recent_assets.length > 0 ? recent_assets.map(a => (
                  <tr key={a.id}>
                    <td><span className="badge badge-blue">{a.asset_code}</span></td>
                    <td>{a.description}</td>
                    <td>{a.asset_class}</td>
                    <td className="text-right font-semibold">${fmt(a.nbv)}</td>
                  </tr>
                )) : (
                  <tr><td colSpan={4} className="empty-state">No assets added yet</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
