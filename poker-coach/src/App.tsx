import { CardPicker } from './components/CardPicker'
import { CoachPanel } from './components/CoachPanel'
import { ScreenWatcher } from './components/ScreenWatcher'
import { SpotControls } from './components/SpotControls'
import { useCoachStore } from './store'

export default function App() {
  const screenActive = useCoachStore((s) => s.screenActive)

  return (
    <div className="app">
      <header className="hero-band">
        <div className="hero-inner">
          <p className="brand">Feltline</p>
          <h1>GTO Poker Coach</h1>
          <p className="lede">
            Watch your practice table, lock in the spot, and get fold / call /
            raise guidance with size suggestions and villain range estimates.
          </p>
          <p className="badge-line">
            Learning tool · not for real-money assistance
            {screenActive ? ' · screen live' : ''}
          </p>
        </div>
      </header>

      <main className="layout">
        <div className="col primary">
          <ScreenWatcher />
          <CardPicker />
          <SpotControls />
        </div>
        <aside className="col side">
          <CoachPanel />
        </aside>
      </main>

      <footer className="foot">
        Heuristic GTO-style coaching (charts + equity vs ranges). Not a full
        solver — use it to build instincts, then study real solver outputs.
      </footer>
    </div>
  )
}
