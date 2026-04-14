import { useState, useEffect } from 'react';

export default function AuditTrail() {
  const [logs, setLogs] = useState([]);
  const [filter, setFilter] = useState('');

  useEffect(() => {
    fetch('/api/audit?limit=200')
      .then(r => r.json()).then(setLogs).catch(() => {});
  }, []);

  const filtered = logs.filter(l =>
    !filter || l.action?.includes(filter.toUpperCase()) || l.entity_type?.includes(filter.toUpperCase()) || l.changed_by?.toLowerCase().includes(filter.toLowerCase())
  );

  const actionColor = a => a === 'CREATE' ? 'badge-green' : a === 'DELETE' ? 'badge-red' : a === 'DISPOSE' ? 'badge-yellow' : 'badge-blue';

  return (
    <div>
      <div className="alert alert-info mb-4">
        <span>🔍</span>
        <span>Full audit trail — every change is logged with user, timestamp, old value, and new value per <strong>IAS 16</strong> governance requirements.</span>
      </div>

      <div className="card">
        <div className="card-header">
          <span className="card-title">🔍 Audit Log <span className="text-muted text-sm">({filtered.length} entries)</span></span>
          <input placeholder="🔍 Filter by action, type, or user..." value={filter} onChange={e => setFilter(e.target.value)} style={{ width: 280 }} />
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Timestamp</th><th>Entity</th><th>Entity ID</th><th>Action</th><th>Field</th><th>Old Value</th><th>New Value</th><th>Changed By</th></tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={8}><div className="empty-state"><div className="empty-icon">🔍</div><p>No audit entries found. Asset changes will appear here.</p></div></td></tr>
              ) : filtered.map((log, i) => (
                <tr key={i}>
                  <td className="text-xs" style={{ whiteSpace: 'nowrap' }}>{log.changed_at?.replace('T', ' ').slice(0, 19)}</td>
                  <td><span className="badge badge-blue">{log.entity_type}</span></td>
                  <td className="text-xs text-muted" style={{ fontFamily: 'monospace' }}>{log.entity_id?.slice(0, 8)}...</td>
                  <td><span className={`badge ${actionColor(log.action)}`}>{log.action}</span></td>
                  <td className="text-sm">{log.field_changed || '—'}</td>
                  <td className="text-sm text-muted" style={{ maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{log.old_value ? String(log.old_value).slice(0, 40) : '—'}</td>
                  <td className="text-sm" style={{ maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{log.new_value ? String(log.new_value).slice(0, 40) : '—'}</td>
                  <td><span className="badge badge-blue">{log.changed_by}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
