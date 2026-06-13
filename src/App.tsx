import { lazy, Suspense, useState } from 'react'

// 路由級 code-splitting：各模組頁改為動態載入，導航時才下載對應 chunk，
// 首屏只需載入外殼＋預設模組。named export 以 .then() 映射成 default。
const Dashboard = lazy(() =>
  import('./modules/dashboard/Dashboard').then((m) => ({
    default: m.Dashboard,
  })),
)
const M1Practice = lazy(() =>
  import('./modules/m1/M1Practice').then((m) => ({ default: m.M1Practice })),
)
const M2Listening = lazy(() =>
  import('./modules/m2/M2Listening').then((m) => ({ default: m.M2Listening })),
)
const M3Listening = lazy(() =>
  import('./modules/m3/M3Listening').then((m) => ({ default: m.M3Listening })),
)
const M4PlayTone = lazy(() =>
  import('./modules/m4/M4PlayTone').then((m) => ({ default: m.M4PlayTone })),
)
const M5Ap = lazy(() =>
  import('./modules/m5/M5Ap').then((m) => ({ default: m.M5Ap })),
)
const M6Blues = lazy(() =>
  import('./modules/m6/M6Blues').then((m) => ({ default: m.M6Blues })),
)
const InputTest = lazy(() =>
  import('./modules/input/InputTest').then((m) => ({ default: m.InputTest })),
)

type View = 'dashboard' | 'm1' | 'm2' | 'm3' | 'm4' | 'm5' | 'm6' | 'input'

const VIEWS: ReadonlyArray<{ id: View; label: string }> = [
  { id: 'dashboard', label: '儀表板' },
  { id: 'm1', label: 'M1 視奏' },
  { id: 'm2', label: 'M2 級數聽辨' },
  { id: 'm3', label: 'M3 屬性聽辨' },
  { id: 'm4', label: 'M4 聽奏' },
  { id: 'm6', label: 'M6 Blues' },
  { id: 'm5', label: 'M5 絕對音感' },
  { id: 'input', label: '輸入測試' },
]

export default function App() {
  const [view, setView] = useState<View>('m1')

  return (
    <main className="app">
      <header>
        <h1>BassEar</h1>
        <nav className="tabs">
          {VIEWS.map((item) => (
            <button
              key={item.id}
              className={view === item.id ? 'tab active' : 'tab'}
              onClick={() => setView(item.id)}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>
      <Suspense fallback={<div className="view-loading">載入中…</div>}>
        {view === 'dashboard' && <Dashboard />}
        {view === 'm1' && <M1Practice />}
        {view === 'm2' && <M2Listening />}
        {view === 'm3' && <M3Listening />}
        {view === 'm4' && <M4PlayTone />}
        {view === 'm5' && <M5Ap />}
        {view === 'm6' && <M6Blues />}
        {view === 'input' && <InputTest />}
      </Suspense>
    </main>
  )
}
