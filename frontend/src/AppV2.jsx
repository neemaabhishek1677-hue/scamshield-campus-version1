import { lazy, Suspense, useState } from 'react'
import { Activity, CalendarClock, LoaderCircle, ShieldCheck } from 'lucide-react'
import Sidebar from './components/Sidebar.jsx'

const AnalyticsDashboard = lazy(() => import('./pages/AnalyticsDashboard.jsx'))
const HistoryPage = lazy(() => import('./pages/HistoryPage.jsx'))
const ScamQuiz = lazy(() => import('./pages/ScamQuiz.jsx'))
const ScannerHub = lazy(() => import('./pages/ScannerHub.jsx'))

const pages = {
  scanner: { label: 'Scanner Hub', component: ScannerHub },
  analytics: { label: 'Analytics Dashboard', component: AnalyticsDashboard },
  quiz: { label: 'Spot-the-Scam Quiz', component: ScamQuiz },
  history: { label: 'Scan History', component: HistoryPage },
}

export default function AppV2() {
  const [activePage, setActivePage] = useState('scanner')
  const page = pages[activePage] || pages.scanner
  const PageComponent = page.component

  return (
    <div className="app-shell">
      <Sidebar activePage={activePage} onNavigate={setActivePage} />
      <div className="main-shell">
        <header className="top-rail">
          <div className="breadcrumb"><span>SCAMSHIELD</span><i>/</i><b>{page.label.toUpperCase()}</b></div>
          <div className="top-rail-meta"><span className="api-status"><i /> CLIENT READY</span><span className="date-stamp"><CalendarClock size={14} /> AETHER '27</span></div>
        </header>
        <main className="main-content" key={activePage}>
          <Suspense fallback={<div className="page-loading"><LoaderCircle className="loading-spin" size={20} /> Loading workspace</div>}>
            <PageComponent />
          </Suspense>
          <footer className="app-footer"><span><ShieldCheck size={13} /> ScamShield Campus · Aether '27</span><span><Activity size={13} /> Heuristic screening is a signal, not proof</span></footer>
        </main>
      </div>
    </div>
  )
}