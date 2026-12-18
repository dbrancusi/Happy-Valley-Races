import { useCoachStore } from '../store'

const ACTION_COPY: Record<string, string> = {
  fold: 'Fold',
  check: 'Check',
  call: 'Call',
  bet: 'Bet',
  raise: 'Raise',
  'all-in': 'All-in',
}

export function CoachPanel() {
  const advice = useCoachStore((s) => s.advice)
  const solving = useCoachStore((s) => s.solving)

  if (!advice) return null

  const equityPct =
    advice.equity != null ? `${Math.round(advice.equity * 100)}%` : '—'
  const potOdds =
    advice.potOddsNeeded != null
      ? `${Math.round(advice.potOddsNeeded * 100)}%`
      : null

  return (
    <section className="panel coach-panel">
      <div className="panel-head">
        <h2>Coach</h2>
        <span className="street-tag">
          {solving ? 'solving…' : `${advice.street} · CFR+`}
        </span>
      </div>

      <div className={`verdict ${solving ? 'dim' : ''}`}>
        <div className={`action-pill action-${advice.primaryAction}`}>
          {ACTION_COPY[advice.primaryAction]}
        </div>
        <div className="verdict-text">
          <h3>{advice.headline}</h3>
          <p>{advice.detail}</p>
        </div>
        <div className="confidence" title="Strategy concentration + convergence">
          <span>Confidence</span>
          <strong>{Math.round(advice.confidence * 100)}%</strong>
        </div>
      </div>

      <div className="stat-row">
        <div>
          <span>Est. equity</span>
          <strong>{equityPct}</strong>
        </div>
        <div>
          <span>Made hand</span>
          <strong>{advice.madeHand}</strong>
        </div>
        {potOdds && (
          <div>
            <span>Pot odds needed</span>
            <strong>{potOdds}</strong>
          </div>
        )}
      </div>

      {advice.betSizes.length > 0 && (
        <div className="sizes">
          <h4>Solver sizes in mix</h4>
          <ul>
            {advice.betSizes.map((s) => (
              <li key={`${s.label}-${s.chips}`}>
                <div className="size-main">
                  <strong>{s.label}</strong>
                  <span className="chips">{s.chips}</span>
                </div>
                <p>{s.when}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="range-block">
        <h4>Villain range estimate</h4>
        <p className="range-label">{advice.villainRangeLabel}</p>
        <div className="combo-bars">
          {advice.topVillainHands.map((h) => (
            <div key={h.combo} className="combo-bar">
              <span className="combo">{h.combo}</span>
              <div className="bar-track">
                <div
                  className="bar-fill"
                  style={{ width: `${Math.min(100, h.pct * 4)}%` }}
                />
              </div>
              <span className="pct">{h.pct.toFixed(1)}%</span>
            </div>
          ))}
        </div>
      </div>

      {advice.tips.length > 0 && (
        <ul className="tips">
          {advice.tips.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      )}
    </section>
  )
}
