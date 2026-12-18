import type { ThinkingTrace } from '../engine/gtoAdvice'

type Props = {
  thinking?: ThinkingTrace
  solving?: boolean
  solvePhase?: string
}

export function ThinkingPanel({ thinking, solving, solvePhase }: Props) {
  if (solving) {
    return (
      <section className="panel think-panel">
        <div className="panel-head">
          <h2>How it thinks</h2>
          <span className="street-tag">solving</span>
        </div>
        <p className="hint">Running CFR+… {solvePhase || 'working'}</p>
        <div className="solve-bar">
          <div className="solve-bar-fill pulse" />
        </div>
      </section>
    )
  }

  if (!thinking || thinking.steps.length === 0) {
    return (
      <section className="panel think-panel">
        <div className="panel-head">
          <h2>How it thinks</h2>
        </div>
        <p className="hint">
          Enter a hand to see range building, equity buckets, the betting tree,
          and CFR+ strategy frequencies.
        </p>
      </section>
    )
  }

  return (
    <section className="panel think-panel">
      <div className="panel-head">
        <h2>How it thinks</h2>
        <span className="street-tag">{thinking.method}</span>
      </div>

      <div className="think-meta">
        <div>
          <span>Iterations</span>
          <strong>{thinking.iterations.toLocaleString()}</strong>
        </div>
        <div>
          <span>Buckets</span>
          <strong>{thinking.bucketCount}</strong>
        </div>
        <div>
          <span>Your bucket</span>
          <strong>{thinking.heroBucket || '—'}</strong>
        </div>
        <div>
          <span>Regret/pot</span>
          <strong>{thinking.exploitabilityBb.toFixed(3)}</strong>
        </div>
      </div>

      <p className="tree-line">{thinking.treeLabel}</p>

      <ol className="think-steps">
        {thinking.steps.map((step) => (
          <li key={step.id}>
            <h4>{step.title}</h4>
            <p>{step.detail}</p>
            {step.metrics && step.metrics.length > 0 && (
              <dl className="think-metrics">
                {step.metrics.map((m) => (
                  <div key={m.label}>
                    <dt>{m.label}</dt>
                    <dd>{m.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </li>
        ))}
      </ol>

      {thinking.heroMix.length > 0 && (
        <div className="mix-block">
          <h4>Your mixed strategy</h4>
          <ul className="mix-list">
            {thinking.heroMix.map((m) => (
              <li key={m.action}>
                <div className="mix-row">
                  <span className="mix-label">{m.label}</span>
                  <div className="bar-track">
                    <div
                      className="bar-fill"
                      style={{ width: `${Math.max(2, m.freq * 100)}%` }}
                    />
                  </div>
                  <span className="mix-freq">{(m.freq * 100).toFixed(0)}%</span>
                  <span className="mix-ev">EV {fmt(m.ev)}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {thinking.villainResponseMix.length > 0 && (
        <div className="mix-block">
          <h4>Villain response (vs your main bet)</h4>
          <ul className="mix-list">
            {thinking.villainResponseMix.map((m) => (
              <li key={m.action}>
                <div className="mix-row">
                  <span className="mix-label">{m.label}</span>
                  <div className="bar-track">
                    <div
                      className="bar-fill vill"
                      style={{ width: `${Math.max(2, m.freq * 100)}%` }}
                    />
                  </div>
                  <span className="mix-freq">{(m.freq * 100).toFixed(0)}%</span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {thinking.bucketEquityRows.length > 0 && (
        <div className="mix-block">
          <h4>Villain buckets vs your hand bucket</h4>
          <ul className="bucket-list">
            {thinking.bucketEquityRows.map((row) => (
              <li key={row.bucket}>
                <span>B{row.bucket}</span>
                <span>wt {(row.weight * 100).toFixed(0)}%</span>
                <span>your EQ {(row.eqVsHero * 100).toFixed(0)}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="think-foot">
        Full commercial solvers expand multi-street trees and finer abstractions.
        Feltline shows the same engine idea — CFR+ on a transparent abstraction —
        so you can see frequencies and EVs, not just a black-box tip.
      </p>
    </section>
  )
}

function fmt(ev: number): string {
  return `${ev >= 0 ? '+' : ''}${ev.toFixed(1)}`
}
