import { useState } from 'react'
import { Dashboard } from './modules/dashboard/Dashboard'
import { M1Practice } from './modules/m1/M1Practice'
import { M2Listening } from './modules/m2/M2Listening'
import { M3Listening } from './modules/m3/M3Listening'
import { M4PlayTone } from './modules/m4/M4PlayTone'
import { M5Ap } from './modules/m5/M5Ap'
import { M6Blues } from './modules/m6/M6Blues'
import { InputTest } from './modules/input/InputTest'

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
      {view === 'dashboard' && <Dashboard />}
      {view === 'm1' && <M1Practice />}
      {view === 'm2' && <M2Listening />}
      {view === 'm3' && <M3Listening />}
      {view === 'm4' && <M4PlayTone />}
      {view === 'm5' && <M5Ap />}
      {view === 'm6' && <M6Blues />}
      {view === 'input' && <InputTest />}
    </main>
  )
}
