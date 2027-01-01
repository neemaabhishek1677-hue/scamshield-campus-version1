import { Activity, Clock3, GraduationCap, LayoutDashboard, ShieldCheck } from 'lucide-react'

const links = [
  { id: 'scanner', label: 'Scanner Hub', icon: ShieldCheck },
  { id: 'analytics', label: 'Analytics Dashboard', icon: LayoutDashboard },
  { id: 'quiz', label: 'Spot-the-Scam Quiz', icon: GraduationCap },
  { id: 'history', label: 'Scan History', icon: Clock3 },
]

export default function Sidebar({ activePage, onNavigate }) {
  return (
    <aside className="sidebar">
      <a className="sidebar-brand" href="#home" onClick={(event) => { event.preventDefault(); onNavigate('scanner') }}>
        <span className="brand-symbol"><ShieldCheck size={20} strokeWidth={2.2} /></span>
        <span><strong>ScamShield</strong><small>CAMPUS / AETHER '27</small></span>
      </a>
      <div className="sidebar-label">WORKSPACE</div>
      <nav className="side-nav" aria-label="Main navigation">
        {links.map(({ id, label, icon: Icon }) => (
          <button className={`side-link ${activePage === id ? 'active' : ''}`} key={id} type="button" onClick={() => onNavigate(id)} aria-current={activePage === id ? 'page' : undefined}>
            <Icon size={17} strokeWidth={1.8} /><span>{label}</span>
            {id === 'scanner' && activePage === id && <i className="nav-active-mark" />}
          </button>
        ))}
      </nav>
      <div className="sidebar-spacer" />
      <div className="side-status"><span className="status-dot" /><span><b>LOCAL ANALYSIS</b><small>Student safety workspace</small></span><Activity size={15} /></div>
      <div className="sidebar-footer"><GraduationCap size={14} /> AETHER '27 · INDIA</div>
    </aside>
  )
}