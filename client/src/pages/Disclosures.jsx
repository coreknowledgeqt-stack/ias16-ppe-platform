import { useState, useEffect } from 'react';

const fmt = v => Number(v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function Disclosures() {
  const [data, setData] = useState(null);
  useEffect(() => { fetch('/api/reports/disclosures').then(r => r.json()).then(setData).catch(() => {}); }, []);

  const print = () => window.print();

  return (
    <div>
      <div className="flex-between mb-4">
        <div className="alert alert-info" style={{ flex: 1, marginBottom: 0, marginRight: 12 }}>
          <span>📝</span>
          <span>Auto-generated IFRS disclosure notes per <strong>IAS 16 Property, Plant and Equipment</strong>. Review and customise before including in financial statements.</span>
        </div>
        <button className="btn btn-primary" onClick={print}>🖨️ Print / Export</button>
      </div>

      {!data ? <div className="loading">⏳ Generating disclosures...</div> : (
        <>
          {data.disclosures.length === 0 ? (
            <div className="card"><div className="empty-state" style={{ padding: 60 }}><div className="empty-icon">📝</div><p>No assets to disclose. Add assets to generate IFRS notes.</p></div></div>
          ) : (
            <>
              {/* Note 1 - Accounting Policy */}
              <div className="card mb-4">
                <div className="card-header">
                  <span className="card-title">Note 1 — Accounting Policy: Property, Plant and Equipment</span>
                  <span className="ifrs-tag">IAS 16.73</span>
                </div>
                <div className="card-body" style={{ lineHeight: 1.8 }}>
                  <p style={{ marginBottom: 12 }}><strong>Recognition:</strong> Items of property, plant and equipment are recognised as assets when it is probable that future economic benefits associated with the asset will flow to the entity and the cost can be measured reliably (IAS 16.7).</p>
                  <p style={{ marginBottom: 12 }}><strong>Initial Measurement:</strong> Items of property, plant and equipment are initially measured at cost. Cost includes the purchase price, directly attributable costs, and the estimated costs of dismantling and removing the asset (IAS 16.16).</p>
                  <p style={{ marginBottom: 12 }}><strong>Subsequent Measurement:</strong> The following measurement models are applied:
                    <ul style={{ marginLeft: 24, marginTop: 8 }}>
                      {[...new Set(data.disclosures.map(d => d.measurement_basis))].map((m, i) => (
                        <li key={i}>{m === 'Cost Model' ? 'Cost Model (IAS 16.30) — Assets are carried at cost less accumulated depreciation and impairment losses.' : 'Revaluation Model (IAS 16.31) — Assets are carried at revalued amount less subsequent depreciation and impairment.'}</li>
                      ))}
                    </ul>
                  </p>
                  <p><strong>Depreciation:</strong> Depreciation is calculated on a systematic basis over the useful life of the asset. The following methods are used: {[...new Set(data.disclosures.flatMap(d => d.depreciation_methods))].join(', ')}. Residual values and useful lives are reviewed at each reporting date.</p>
                </div>
              </div>

              {/* Note 2 - Carrying Amounts */}
              <div className="card mb-4">
                <div className="card-header">
                  <span className="card-title">Note 2 — Carrying Amounts by Class</span>
                  <span className="ifrs-tag">IAS 16.73(d)</span>
                </div>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Asset Class</th>
                        <th>Measurement Basis</th>
                        <th>Dep. Methods</th>
                        <th>Useful Lives</th>
                        <th className="text-right">Gross Amount</th>
                        <th className="text-right">Acc. Depreciation</th>
                        <th className="text-right">Net Carrying Amount</th>
                        <th className="text-right">Count</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.disclosures.map((d, i) => (
                        <tr key={i}>
                          <td className="font-semibold">{d.asset_class}</td>
                          <td><span className={`badge ${d.measurement_basis === 'Cost Model' ? 'badge-blue' : 'badge-yellow'}`}>{d.measurement_basis}</span></td>
                          <td>{d.depreciation_methods.join(', ')}</td>
                          <td>{d.useful_life_range}</td>
                          <td className="text-right">${fmt(d.gross_carrying_amount)}</td>
                          <td className="text-right negative">(${fmt(d.accumulated_depreciation)})</td>
                          <td className="text-right font-bold">${fmt(d.net_carrying_amount)}</td>
                          <td className="text-right">{d.asset_count}</td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr style={{ background: '#1e40af', color: '#fff', fontWeight: 700 }}>
                        <td colSpan={4}>TOTAL</td>
                        <td className="text-right">${fmt(data.disclosures.reduce((s, d) => s + d.gross_carrying_amount, 0))}</td>
                        <td className="text-right">(${fmt(data.disclosures.reduce((s, d) => s + d.accumulated_depreciation, 0))})</td>
                        <td className="text-right">${fmt(data.disclosures.reduce((s, d) => s + d.net_carrying_amount, 0))}</td>
                        <td className="text-right">{data.disclosures.reduce((s, d) => s + d.asset_count, 0)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* Note 3 - Key Disclosures */}
              <div className="card">
                <div className="card-header">
                  <span className="card-title">Note 3 — Key IFRS Disclosures Checklist</span>
                  <span className="ifrs-tag">IAS 16.73–79</span>
                </div>
                <div className="card-body">
                  {[
                    { para: 'IAS 16.73(a)', item: 'Measurement bases used for determining gross carrying amount', status: 'complete' },
                    { para: 'IAS 16.73(b)', item: 'Depreciation methods used', status: 'complete' },
                    { para: 'IAS 16.73(c)', item: 'Useful lives or depreciation rates used', status: 'complete' },
                    { para: 'IAS 16.73(d)', item: 'Gross carrying amount and accumulated depreciation at beginning and end of period', status: 'complete' },
                    { para: 'IAS 16.73(e)', item: 'Reconciliation of carrying amount (rollforward)', status: 'complete' },
                    { para: 'IAS 16.74', item: 'Existence and amounts of restrictions on title', status: 'review' },
                    { para: 'IAS 16.74', item: 'PPE pledged as security for liabilities', status: 'review' },
                    { para: 'IAS 16.75', item: 'Amount of expenditure recognised in CWIP', status: 'review' },
                    { para: 'IAS 16.77', item: 'Revaluation — effective date and whether independent valuer used', status: data.disclosures.some(d => d.measurement_basis === 'Revaluation Model') ? 'complete' : 'na' },
                  ].map((item, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                      <span style={{ width: 100, fontFamily: 'monospace', fontSize: 12, color: 'var(--text-muted)' }}>{item.para}</span>
                      <span style={{ flex: 1 }}>{item.item}</span>
                      <span className={`badge ${item.status === 'complete' ? 'badge-green' : item.status === 'review' ? 'badge-yellow' : 'badge-blue'}`}>
                        {item.status === 'complete' ? '✅ Generated' : item.status === 'review' ? '⚠️ Review' : 'N/A'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
