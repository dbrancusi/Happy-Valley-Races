import { POSITIONS, useCoachStore } from '../store'
import type { ActionLine } from '../engine/gtoAdvice'

const LINES: { id: ActionLine; label: string }[] = [
  { id: 'unopened', label: 'Unopened' },
  { id: 'vs_open', label: 'Vs open' },
  { id: 'vs_3bet', label: 'Vs 3-bet' },
  { id: 'as_aggressor', label: 'IP / aggressor' },
  { id: 'as_caller', label: 'As caller' },
]

export function SpotControls() {
  const pot = useCoachStore((s) => s.pot)
  const toCall = useCoachStore((s) => s.toCall)
  const heroStack = useCoachStore((s) => s.heroStack)
  const position = useCoachStore((s) => s.position)
  const villainPosition = useCoachStore((s) => s.villainPosition)
  const actionLine = useCoachStore((s) => s.actionLine)
  const playersLeft = useCoachStore((s) => s.playersLeft)
  const setPot = useCoachStore((s) => s.setPot)
  const setToCall = useCoachStore((s) => s.setToCall)
  const setHeroStack = useCoachStore((s) => s.setHeroStack)
  const setPosition = useCoachStore((s) => s.setPosition)
  const setVillainPosition = useCoachStore((s) => s.setVillainPosition)
  const setActionLine = useCoachStore((s) => s.setActionLine)
  const setPlayersLeft = useCoachStore((s) => s.setPlayersLeft)
  const resetHand = useCoachStore((s) => s.resetHand)

  return (
    <section className="panel spot-panel">
      <div className="panel-head">
        <h2>Spot</h2>
        <button type="button" className="btn ghost" onClick={resetHand}>
          New hand
        </button>
      </div>

      <div className="field-grid">
        <label>
          Pot
          <input
            type="number"
            min={0}
            value={pot}
            onChange={(e) => setPot(Number(e.target.value))}
          />
        </label>
        <label>
          To call
          <input
            type="number"
            min={0}
            value={toCall}
            onChange={(e) => setToCall(Number(e.target.value))}
          />
        </label>
        <label>
          Your stack
          <input
            type="number"
            min={0}
            value={heroStack}
            onChange={(e) => setHeroStack(Number(e.target.value))}
          />
        </label>
        <label>
          Players left
          <input
            type="number"
            min={2}
            max={9}
            value={playersLeft}
            onChange={(e) => setPlayersLeft(Number(e.target.value))}
          />
        </label>
        <label>
          Your seat
          <select
            value={position}
            onChange={(e) => setPosition(e.target.value as typeof position)}
          >
            {POSITIONS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </label>
        <label>
          Villain seat
          <select
            value={villainPosition}
            onChange={(e) =>
              setVillainPosition(e.target.value as typeof villainPosition)
            }
          >
            {POSITIONS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="line-row" role="group" aria-label="Action line">
        {LINES.map((l) => (
          <button
            key={l.id}
            type="button"
            className={`chip ${actionLine === l.id ? 'on' : ''}`}
            onClick={() => setActionLine(l.id)}
          >
            {l.label}
          </button>
        ))}
      </div>
    </section>
  )
}
