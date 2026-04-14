import { useState, useEffect } from 'react';

const fmt = v => Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function Reports() {
  const [data, setData] = useState(null);
  const [fromDate, setFromDate] = useState(`${new Date().getFullYear()}-01-01`);
  const [toDate, setToDate] = useState(new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(false);

  const load = () => {
    setLoading(true);
    fetch(`/api/reports/rollforward?from_date=${fromDate}&to_date=${toDate}`)
      .then(r => r.json()).then(setData).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  return (
    <div>
      <div className="card mb-4">
        <div className="card-header">
          <span className="card-title">📋 PPE Rollforward Report — IAS 16</span>
          <div className="flex gap-2">
            <div>
              <label style={{ display: 'inline', marginRight: 6, textTransform: 'none', fontSize: 13 }}>From:</label>
              <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} style={{ width: 140 }} />
            </div>
            <div>
              <label style={{ display: 'inline', marginRight: 6, textTransform: 'none', fontSize: 13 }}>To:</label>
              <input type="date" value={toDate} onChange={e => setToDate(e.target.value)} style={{ width: 140 }} />
            </div>
            <button className="btn btn-primary" onClick={load}>🔄 Generate</button>
          </div>
        </div>
      </div>

      {loading && <div className="loading">⏳ Generating report...</div>}

      {data && !loading && (
        <>
          <div className="alert alert-info mb-4">
            📅 Reporting period: <strong>{data.from_date}</strong> to <strong>{data.to_date}</strong>
            &nbsp;·&nbsp;<span className="ifrs-tag">IAS 16 PPE Rollforward</span>
          </div>

          <div className="card mb-4">
            <div className="card-header"><span className="card-title">Movement by Asset Class</span></div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Asset Class</th>
                    <th className="text-right">Opening NBV</th>
                    <th className="text-right">Additions</th>
                    <th className="text-right">Disposals</th>
                    <th className="text-right">Depreciation</th>
                    <th className="text-right">Revaluation</th>
                    <th className="text-right">Closing NBV</th>
                    <th className="text-right">Assets</th>
                  </tr>
                </thead>
                <tbody>
                  {data.by_class.length === 0 ? (
                    <tr><td colSpan={8}><div className="empty-state">No asset data for this period</div></td></tr>
                  ) : data.by_class.map((row, i) => (
                    <tr key={i}>
                      <td className="font-semibold">{row.asset_class}</td>
                      <td className="text-right">${fmt(row.opening_nbv)}</td>
                      <td className="text-right positive">+${fmt(row.additions)}</td>
                      <td className="text-right negative">-${fmt(row.disposals)}</td>
                      <td className="text-right negative">-${fmt(row.depreciation_charge)}</td>
                      <td className="text-right" style={{ color: row.revaluation_surplus >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                        {row.revaluation_surplus >= 0 ? '+' : ''}${fmt(row.revaluation_surplus)}
                      </td>
                      <td className="text-right font-bold">${fmt(row.closing_nbv)}</td>
                      <td className="text-right">{row.asset_count}</td>
                    </tr>
                  ))}
                </tbody>
                {data.totals && (
                  <tfoot>
                    <tr style={{ background: '#1e40af', color: '#fff', fontWeight: 700 }}>
                      <td>TOTAL</td>
                      <td className="text-right">${fmt(data.totals.opening_nbv)}</td>
                      <td className="text-right">+${fmt(data.totals.additions)}</td>
                      <td className="text-right">-${fmt(data.totals.disposals)}</td>
                      <td className="text-right">-${fmt(data.totals.depreciation_charge)}</td>
                      <td className="text-right">${fmt(data.totals.revaluation_surplus)}</td>
                      <td className="text-right">${fmt(data.totals.closing_nbv)}</td>
                      <td></td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-header"><span className="card-title">📌 IAS 16 Reconciliation Note</span></div>
            <div className="card-body">
              <div style={{ background: '#f8fafc', borderRadius: 8, padding: 20, fontFamily: 'monospace', fontSize: 13 }}>
                <div style={{ fontWeight: 700, marginBottom: 12 }}>Note X — Property, Plant and Equipment</div>
                <div style={{ marginBottom: 8 }}>The following table shows the movement in PPE during the period:</div>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <tbody>
                    {[
                      ['Opening carrying amount', `$${fmt(data.totals?.opening_nbv)}`],
                      ['Additions during the period', `$${fmt(data.totals?.additions)}`],
                      ['Disposals during the period', `($${fmt(data.totals?.disposals)})`],
                      ['Depreciation charge for the period', `($${fmt(data.totals?.depreciation_charge)})`],
                      ['Revaluation surplus / (deficit)', `$${fmt(data.totals?.revaluation_surplus)}`],
                      ['Closing carrying amount', `$${fmt(data.totals?.closing_nbv)}`],
                    ].map(([label, val], i) => (
                      <tr key={i} style={i === 5 ? { borderTop: '2px solid #1e40af', fontWeight: 700 } : {}}>
                        <td style={{ padding: '4px 0' }}>{label}</td>
                        <td style={{ textAlign: 'right', padding: '4px 0' }}>{val}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
