import type { Card } from '../cards'
import { streetFromBoard } from '../cards'
import { describeMadeHand } from '../handEval'
import { monteCarloEquity, quickStrength } from '../equity'
import {
  openingRange,
  rangeSummary,
  removeBlockedCombos,
  tightenForRaise,
  topCombos,
  widenForCall,
  type WeightedRange,
} from '../ranges'
import type { ActionLine, BetSizeRec, CoachAdvice, SpotInput } from '../spotTypes'
import {
  bucketEquityMatrix,
  bucketWeights,
  findHeroBucket,
  materializeRange,
} from './buckets'
import { ACTION_LABEL, buildTreeConfig, solveCfrPlus } from './cfr'
import type { ActionMix, SolveProgress, ThinkingStep, ThinkingTrace } from './types'
import type { SolverActionId } from './types'

export type SolveResult = {
  advice: CoachAdvice
  thinking: ThinkingTrace
}

const BUCKETS = 6
const ITERATIONS = 2500

export function buildVillainRange(input: SpotInput): WeightedRange {
  let range = openingRange(input.villainPosition)
  if (input.actionLine === 'vs_3bet' || input.actionLine === 'as_aggressor') {
    range = tightenForRaise(range, 0.45)
  } else if (input.actionLine === 'vs_open') {
    range = tightenForRaise(openingRange(input.villainPosition), 0.7)
  } else if (input.actionLine === 'as_caller') {
    range = widenForCall(range, 1.25)
  }
  return removeBlockedCombos(range, [...input.hero, ...input.board])
}

export function buildHeroPriorRange(input: SpotInput): WeightedRange {
  let range = openingRange(input.position)
  if (input.actionLine === 'vs_open') range = widenForCall(range, 1.1)
  if (input.actionLine === 'vs_3bet') range = tightenForRaise(range, 0.5)
  return removeBlockedCombos(range, [...input.board])
}

export function solveSpot(
  input: SpotInput,
  onProgress?: (p: SolveProgress) => void,
): SolveResult {
  const street = streetFromBoard(input.board)
  const steps: ThinkingStep[] = []
  const report = (phase: string, pct: number) => onProgress?.({ phase, pct })

  report('Building ranges', 5)
  const villainRange = buildVillainRange(input)
  const heroPrior = buildHeroPriorRange(input)
  const villainRangeLabel = rangeSummary(villainRange)
  const topVillainHands = topCombos(villainRange, 10).map((t) => ({
    combo: t.combo,
    pct: Math.round(t.pct * 10) / 10,
  }))

  steps.push({
    id: 'ranges',
    title: '1. Range construction',
    detail: `Villain (${input.villainPosition}, ${actionLineLabel(input.actionLine)}): start from a position opening chart, then tighten/widen from the action line. Hero prior uses your seat’s chart so the solver knows what “your range” looks like — your actual hand is mapped into that abstraction.`,
    metrics: [
      { label: 'Villain range', value: villainRangeLabel },
      { label: 'Hero prior', value: rangeSummary(heroPrior) },
      { label: 'Action line', value: actionLineLabel(input.actionLine) },
    ],
  })

  if (input.hero.length < 2) {
    const thinking = emptyThinking(steps, 'Waiting for hole cards')
    return {
      advice: {
        street,
        primaryAction: 'check',
        confidence: 0,
        headline: 'Enter your hole cards',
        detail: 'The CFR+ solver needs your hand to map into equity buckets and compute a mixed strategy.',
        betSizes: [],
        potOddsNeeded: null,
        equity: null,
        madeHand: '—',
        villainRangeLabel,
        topVillainHands,
        tips: ['Share screen, then tap cards as they appear.'],
        thinking,
      },
      thinking,
    }
  }

  const heroTuple: [Card, Card] = [input.hero[0], input.hero[1]]
  const madeHand = describeMadeHand(input.hero, input.board)
  const dead = [...input.hero, ...input.board]

  report('Bucketing hands', 20)
  const villainHands = materializeRange(villainRange, input.board, dead, 72)
  const heroHands = materializeRange(heroPrior, input.board, input.board, 72)
  // ensure hero hand exists in sample set for strength anchoring
  const heroStrength =
    input.board.length >= 3
      ? undefined
      : quickStrength(heroTuple, [])
  void heroStrength

  const heroBucket = findHeroBucket(heroTuple, input.board, BUCKETS, heroHands)
  const hWeights = bucketWeights(heroHands.length ? heroHands : [{ cards: heroTuple, weight: 1, strength: 0.5, bucket: heroBucket }], BUCKETS)
  // Force some mass on hero bucket
  if (hWeights[heroBucket] < 0.05) {
    const bump = 0.05 - hWeights[heroBucket]
    hWeights[heroBucket] += bump
    const scale = 1 / hWeights.reduce((a, b) => a + b, 0)
    for (let i = 0; i < BUCKETS; i++) hWeights[i] *= scale
  }
  const vWeights = bucketWeights(villainHands, BUCKETS)

  steps.push({
    id: 'buckets',
    title: '2. Card abstraction (equity buckets)',
    detail: `Hands are sorted by strength on this board and split into ${BUCKETS} buckets. Solving every combo exactly is huge; buckets keep the game tree tractable while preserving strong vs weak structure. Your hand sits in bucket ${heroBucket + 1}/${BUCKETS}.`,
    metrics: [
      { label: 'Hero bucket', value: `${heroBucket + 1} / ${BUCKETS}` },
      { label: 'Villain hands sampled', value: String(villainHands.length) },
      { label: 'Hero range hands sampled', value: String(heroHands.length) },
    ],
  })

  report('Equity matrix', 40)
  const equityMatrix = bucketEquityMatrix(
    heroHands.length
      ? heroHands
      : [{ cards: heroTuple, weight: 1, strength: 0.5, bucket: heroBucket }],
    villainHands.length
      ? villainHands
      : materializeRange(openingRange('BTN'), input.board, dead, 40),
    input.board,
    BUCKETS,
    input.board.length >= 5 ? 8 : 20,
  )

  // Exact-ish equity for hero hand vs villain range for display
  const heroEquity =
    street === 'preflop'
      ? quickStrength(heroTuple, [])
      : monteCarloEquity(heroTuple, input.board, villainRange, 320).equity

  const potOddsNeeded =
    input.toCall > 0 ? input.toCall / (input.pot + input.toCall) : null

  steps.push({
    id: 'equity',
    title: '3. Bucket equity matrix',
    detail: `For each hero bucket vs villain bucket, Monte Carlo runouts estimate P(win). Showdown payoffs in the tree use these values. Your specific hand equity vs the full villain range is also estimated for coaching.`,
    metrics: [
      { label: 'Your equity vs range', value: `${(heroEquity * 100).toFixed(1)}%` },
      {
        label: 'Pot odds needed',
        value: potOddsNeeded != null ? `${(potOddsNeeded * 100).toFixed(1)}%` : 'n/a (no bet)',
      },
      {
        label: 'EQ bucket mid vs mid',
        value: `${(equityMatrix[Math.floor(BUCKETS / 2)][Math.floor(BUCKETS / 2)] * 100).toFixed(0)}%`,
      },
    ],
  })

  report('Building betting tree', 55)
  const tree = buildTreeConfig({
    pot: input.pot,
    toCall: input.toCall,
    heroStack: input.heroStack,
    villainStack: input.heroStack,
  })
  const treeLabel = tree.facingBet
    ? `Facing ${tree.toCall} into ${tree.pot}: fold / call / raises / jam`
    : `Checked to you (pot ${tree.pot}): check / bet sizes / jam`

  steps.push({
    id: 'tree',
    title: '4. Betting abstraction',
    detail: `Single-street tree (current decision + villain response). Bet sizes are discrete: 33% / 50% / 75% / pot / all-in. After you bet, villain may fold, call, or jam. This is the same style of abstraction used in teaching solvers — not a full multi-street no-limit tree like PioSolver.`,
    metrics: [
      { label: 'Tree', value: treeLabel },
      { label: 'Facing bet', value: tree.facingBet ? 'yes' : 'no' },
      { label: 'SPR', value: (input.heroStack / Math.max(1, input.pot)).toFixed(1) },
    ],
  })

  report('Running CFR+', 70)
  const solved = solveCfrPlus(
    BUCKETS,
    hWeights,
    vWeights,
    equityMatrix,
    tree,
    ITERATIONS,
  )

  const mixMap = solved.heroStrategy.get(heroBucket) ?? new Map()
  const evMap = solved.heroEv.get(heroBucket) ?? new Map()
  const heroMix: ActionMix[] = [...mixMap.entries()]
    .map(([action, freq]) => {
      const id = action as SolverActionId
      return {
        action: id,
        label: ACTION_LABEL[id],
        freq,
        ev: evMap.get(id) ?? 0,
        chips: chipsFor(id, tree),
      }
    })
    .sort((a, b) => b.freq - a.freq)

  // Villain response when hero takes most common aggressive action
  const agg = heroMix.find((m) => !['fold', 'check', 'call'].includes(m.action))
  let villainResponseMix: ActionMix[] = []
  if (agg) {
    const byBucket = solved.villainStrategy.get(agg.action)
    // average across villain buckets
    const acc = new Map<SolverActionId, { freq: number; n: number }>()
    if (byBucket) {
      for (const [, strat] of byBucket) {
        for (const [a, f] of strat) {
          const cur = acc.get(a) ?? { freq: 0, n: 0 }
          cur.freq += f
          cur.n += 1
          acc.set(a, cur)
        }
      }
    }
    villainResponseMix = [...acc.entries()]
      .map(([action, { freq, n }]) => ({
        action,
        label: ACTION_LABEL[action],
        freq: n ? freq / n : 0,
        ev: 0,
        chips: 0,
      }))
      .sort((a, b) => b.freq - a.freq)
  }

  steps.push({
    id: 'cfr',
    title: '5. CFR+ equilibrium search',
    detail: `Counterfactual Regret Minimization Plus runs for ${ITERATIONS.toLocaleString()} iterations. At each info set the solver plays a regret-matched mix, accumulates strategy, and converges toward a Nash equilibrium of the abstracted game. Your recommendation is the average strategy for your bucket.`,
    metrics: [
      { label: 'Iterations', value: ITERATIONS.toLocaleString() },
      {
        label: 'Regret proxy / pot',
        value: solved.avgExploitability.toFixed(3),
      },
      {
        label: 'Primary mix',
        value: heroMix[0]
          ? `${heroMix[0].label} ${(heroMix[0].freq * 100).toFixed(0)}%`
          : '—',
      },
    ],
  })

  const primary = pickPrimary(heroMix, tree.facingBet)
  const betSizes: BetSizeRec[] = heroMix
    .filter((m) => m.freq >= 0.03 && !['fold', 'check', 'call'].includes(m.action))
    .map((m) => ({
      label: m.label,
      fraction: m.chips / Math.max(1, input.pot),
      chips: m.chips,
      when: `Solver mix ${(m.freq * 100).toFixed(0)}% · EV ${fmtEv(m.ev)}`,
    }))

  // If only passive actions, still show available sizes from tree for reference
  if (betSizes.length === 0) {
    for (const o of [...tree.betOptions, ...tree.raiseOptions]) {
      betSizes.push({
        label: o.label,
        fraction: o.amount / Math.max(1, input.pot),
        chips: o.amount,
        when: 'Available in tree (low frequency in mix)',
      })
    }
  }

  steps.push({
    id: 'decision',
    title: '6. Map mix → coaching line',
    detail: `Highest-frequency action becomes the headline, but GTO is often mixed — look at the full strategy table. EV is in chips relative to folding (0). Compare call EV to pot odds when facing a bet.`,
    metrics: [
      { label: 'Headline action', value: ACTION_LABEL[primary.action] },
      { label: 'Frequency', value: `${(primary.freq * 100).toFixed(1)}%` },
      { label: 'Action EV', value: fmtEv(primary.ev) },
    ],
  })

  const bucketEquityRows = vWeights.map((weight, bucket) => ({
    bucket: bucket + 1,
    weight,
    eqVsHero: equityMatrix[heroBucket][bucket],
  }))

  const thinking: ThinkingTrace = {
    method: 'CFR+',
    iterations: ITERATIONS,
    bucketCount: BUCKETS,
    exploitabilityBb: solved.avgExploitability,
    heroBucket: heroBucket + 1,
    treeLabel,
    steps,
    heroMix,
    villainResponseMix,
    bucketEquityRows,
  }

  const confidence = Math.min(
    0.92,
    0.55 + primary.freq * 0.25 + (1 - Math.min(1, solved.avgExploitability)) * 0.15,
  )

  const advice: CoachAdvice = {
    street,
    primaryAction: toCoachAction(primary.action),
    confidence,
    headline: `${ACTION_LABEL[primary.action]} ${(primary.freq * 100).toFixed(0)}% of the time`,
    detail: mixExplanation(heroMix, heroEquity, potOddsNeeded, street),
    betSizes,
    potOddsNeeded,
    equity: heroEquity,
    madeHand,
    villainRangeLabel,
    topVillainHands,
    tips: buildTips(heroMix, input, thinking),
    thinking,
  }

  report('Done', 100)
  return { advice, thinking }
}

function emptyThinking(steps: ThinkingStep[], treeLabel: string): ThinkingTrace {
  return {
    method: 'CFR+',
    iterations: 0,
    bucketCount: BUCKETS,
    exploitabilityBb: 0,
    heroBucket: 0,
    treeLabel,
    steps,
    heroMix: [],
    villainResponseMix: [],
    bucketEquityRows: [],
  }
}

function actionLineLabel(line: ActionLine): string {
  const map: Record<ActionLine, string> = {
    unopened: 'unopened pot',
    vs_open: 'facing an open',
    vs_3bet: 'facing a 3-bet',
    as_aggressor: 'as aggressor',
    as_caller: 'as caller',
  }
  return map[line]
}

function chipsFor(
  action: SolverActionId,
  tree: ReturnType<typeof buildTreeConfig>,
): number {
  if (action === 'fold' || action === 'check') return 0
  if (action === 'call') return tree.toCall
  if (action === 'all_in') return tree.heroStack
  const hit = [...tree.betOptions, ...tree.raiseOptions].find((o) => o.id === action)
  return hit?.amount ?? 0
}

function pickPrimary(mix: ActionMix[], facingBet: boolean): ActionMix {
  if (mix.length === 0) {
    return {
      action: facingBet ? 'fold' : 'check',
      label: facingBet ? 'Fold' : 'Check',
      freq: 1,
      ev: 0,
      chips: 0,
    }
  }
  return mix[0]
}

function toCoachAction(
  action: SolverActionId,
): CoachAdvice['primaryAction'] {
  if (action === 'fold') return 'fold'
  if (action === 'check') return 'check'
  if (action === 'call') return 'call'
  if (action === 'all_in') return 'all-in'
  if (action.startsWith('raise')) return 'raise'
  return 'bet'
}

function mixExplanation(
  mix: ActionMix[],
  equity: number,
  potOddsNeeded: number | null,
  street: string,
): string {
  const top = mix.slice(0, 3)
    .map((m) => `${m.label} ${(m.freq * 100).toFixed(0)}% (EV ${fmtEv(m.ev)})`)
    .join(' · ')
  const odds =
    potOddsNeeded != null
      ? ` Pot odds need ${(potOddsNeeded * 100).toFixed(0)}% equity; you have ~${(equity * 100).toFixed(0)}%.`
      : ''
  return `CFR+ mixed strategy on ${street}: ${top}.${odds}`
}

function buildTips(
  mix: ActionMix[],
  input: SpotInput,
  thinking: ThinkingTrace,
): string[] {
  const tips: string[] = []
  const fold = mix.find((m) => m.action === 'fold')
  const call = mix.find((m) => m.action === 'call')
  if (fold && fold.freq > 0.2 && call && call.freq > 0.2) {
    tips.push('Indifference zone: fold and call both appear — classic GTO mixing.')
  }
  if (thinking.exploitabilityBb > 0.15) {
    tips.push('Abstraction still coarse — treat frequencies as directional, not exact.')
  }
  if (input.playersLeft > 2) {
    tips.push('Solver is heads-up abstracted; multiway should bluff less than this mix.')
  }
  tips.push('Open “How it thinks” to inspect buckets, the betting tree, and villain’s response mix.')
  return tips
}

function fmtEv(ev: number): string {
  const sign = ev >= 0 ? '+' : ''
  return `${sign}${ev.toFixed(1)}`
}
