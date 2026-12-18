import { CardPicker } from './components/CardPicker'
import { CoachPanel } from './components/CoachPanel'
import { ScreenWatcher } from './components/ScreenWatcher'
import { SpotControls } from './components/SpotControls'
import { ThinkingPanel } from './components/ThinkingPanel'
import { useCoachStore } from './store'

export default function App() {
  const screenActive = useCoachStore((s) => s.screenActive)
  const thinking = useCoachStore((s) => s.thinking)
  const solving = useCoachStore((s) => s.solving)
  const solvePhase = useCoachStore((s) => s.solvePhase)

  return (
    <div className="app">
      <header className="hero-band">
        <div className="hero-inner">
          <p className="brand">Feltline</p>
          <h1>GTO Poker Coach</h1>
          <p className="lede">
            Watch your practice table, lock in the spot, and get a CFR+ mixed
            strategy — with the engine’s full thinking trace, frequencies, and EVs.
          </p>
          <p className="badge-line">
            Learning tool · CFR+ solver · not for real-money assistance
            {screenActive ? ' · screen live' : ''}
          </p>
        </div>
      </header>

      <main className="layout">
        <div className="col primary">
          <ScreenWatcher />
          <CardPicker />
          <SpotControls />
          <ThinkingPanel
            thinking={thinking ?? undefined}
            solving={solving}
            solvePhase={solvePhase}
          />
        </div>
        <aside className="col side">
          <CoachPanel />
        </aside>
      </main>

      <footer className="foot">
        Single-street CFR+ on equity buckets and discrete bet sizes. Same engine
        idea as desktop solvers, with a transparent abstraction so you can see
        how frequencies are formed.
      </footer>
    </div>
  )
}
