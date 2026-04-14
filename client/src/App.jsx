import { BrowserRouter, Routes, Route, NavLink, useLocation } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import Assets from './pages/Assets';
import Depreciation from './pages/Depreciation';
import Reports from './pages/Reports';
import Disclosures from './pages/Disclosures';
import AuditTrail from './pages/AuditTrail';

const navItems = [
  { section: 'Overview' },
  { path: '/', label: 'Dashboard', icon: '📊' },
  { section: 'Asset Management' },
  { path: '/assets', label: 'Asset Register', icon: '🏗️' },
  { path: '/depreciation', label: 'Depreciation Engine', icon: '📉' },
  { section: 'Reporting' },
  { path: '/reports', label: 'PPE Rollforward', icon: '📋' },
  { path: '/disclosures', label: 'IFRS Disclosures', icon: '📝' },
  { section: 'Compliance' },
  { path: '/audit', label: 'Audit Trail', icon: '🔍' },
];

function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="sidebar-logo">
        <h1>IAS 16 PPE Platform</h1>
        <span>IFRS Compliance Suite</span>
      </div>
      <nav className="sidebar-nav">
        {navItems.map((item, i) =>
          item.section ? (
            <div key={i} className="nav-section">{item.section}</div>
          ) : (
            <NavLink key={item.path} to={item.path} end={item.path === '/'} className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
              <span className="nav-icon">{item.icon}</span>
              {item.label}
            </NavLink>
          )
        )}
      </nav>
      <div style={{ padding: '12px 16px', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
        <div className="ifrs-tag" style={{ marginBottom: 6 }}>IAS 16 Compliant</div>
        <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)' }}>v1.0 · PPE Intelligence Platform</div>
      </div>
    </aside>
  );
}

function PageTitle() {
  const location = useLocation();
  const titles = {
    '/': 'Dashboard',
    '/assets': 'Asset Register',
    '/depreciation': 'Depreciation Engine',
    '/reports': 'PPE Rollforward Report',
    '/disclosures': 'IFRS Disclosure Generator',
    '/audit': 'Audit Trail',
  };
  return <span className="topbar-title">{titles[location.pathname] || 'PPE Platform'}</span>;
}

export default function App() {
  return (
    <BrowserRouter>
      <div className="app">
        <Sidebar />
        <div className="main">
          <header className="topbar">
            <PageTitle />
            <div className="topbar-actions">
              <span className="badge badge-blue">IAS 16</span>
              <span className="badge badge-green">IFRS Compliant</span>
            </div>
          </header>
          <main className="content">
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/assets" element={<Assets />} />
              <Route path="/depreciation" element={<Depreciation />} />
              <Route path="/reports" element={<Reports />} />
              <Route path="/disclosures" element={<Disclosures />} />
              <Route path="/audit" element={<AuditTrail />} />
            </Routes>
          </main>
        </div>
      </div>
    </BrowserRouter>
  );
}
