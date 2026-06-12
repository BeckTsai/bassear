import { useState } from 'react'
import { M1Practice } from './modules/m1/M1Practice'
import { M3Listening } from './modules/m3/M3Listening'
import { InputTest } from './modules/input/InputTest'

type View = 'm1' | 'm3' | 'input'

const VIEWS: ReadonlyArray<{ id: View; label: string }> = [
  { id: 'm1', label: 'M1 視奏練習' },
  { id: 'm3', label: 'M3 屬性聽辨' },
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
      {view === 'm1' && <M1Practice />}
      {view === 'm3' && <M3Listening />}
      {view === 'input' && <InputTest />}
    </main>
  )
}
