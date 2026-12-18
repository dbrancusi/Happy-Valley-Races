import type { SolverActionId } from './types'

export type BetOption = {
  id: SolverActionId
  label: string
  /** Chips hero puts in on this aggressive action (bet/raise to amount beyond current call). */
  amount: number
}

export type TreeConfig = {
  pot: number
  toCall: number
  heroStack: number
  villainStack: number
  facingBet: boolean
  betOptions: BetOption[]
  raiseOptions: BetOption[]
}

type InfoSet = {
  regret: number[]
  strategySum: number[]
  actions: SolverActionId[]
}

/**
 * Single-street CFR+ on equity-bucket abstraction.
 * Hero acts first at root. After a bet/raise, villain chooses fold/call/(jam).
 * Check→check goes to showdown. Call goes to showdown.
 */
export function solveCfrPlus(
  bucketCount: number,
  heroWeights: number[],
  villainWeights: number[],
  equity: number[][], // equity[h][v] = P(hero wins) including half ties
  tree: TreeConfig,
  iterations: number,
): {
  heroStrategy: Map<number, Map<SolverActionId, number>>
  villainStrategy: Map<string, Map<number, Map<SolverActionId, number>>>
  heroEv: Map<number, Map<SolverActionId, number>>
  avgExploitability: number
} {
  const heroInfos: InfoSet[] = Array.from({ length: bucketCount }, () =>
    makeInfo(rootActions(tree)),
  )
  // Villain infos keyed by hero action id that created the decision
  const villainInfos = new Map<string, InfoSet[]>()
  for (const act of aggressiveActions(tree)) {
    villainInfos.set(
      act,
      Array.from({ length: bucketCount }, () => makeInfo(villainActions(tree, act))),
    )
  }

  for (let t = 1; t <= iterations; t++) {
    for (let hb = 0; hb < bucketCount; hb++) {
      if (heroWeights[hb] <= 0) continue
      cfrHero(hb, heroWeights, villainWeights, equity, tree, heroInfos, villainInfos, t)
    }
  }

  const heroStrategy = new Map<number, Map<SolverActionId, number>>()
  const heroEv = new Map<number, Map<SolverActionId, number>>()
  for (let hb = 0; hb < bucketCount; hb++) {
    heroStrategy.set(hb, avgStrategy(heroInfos[hb]))
    heroEv.set(hb, actionEvs(hb, heroWeights, villainWeights, equity, tree, heroInfos, villainInfos))
  }

  const villainStrategy = new Map<string, Map<number, Map<SolverActionId, number>>>()
  for (const [key, sets] of villainInfos) {
    const byBucket = new Map<number, Map<SolverActionId, number>>()
    for (let vb = 0; vb < bucketCount; vb++) {
      byBucket.set(vb, avgStrategy(sets[vb]))
    }
    villainStrategy.set(key, byBucket)
  }

  // crude exploitability proxy: max regret magnitude at hero root
  let regretSum = 0
  let n = 0
  for (const info of heroInfos) {
    const pos = info.regret.filter((r) => r > 0)
    regretSum += pos.reduce((a, b) => a + b, 0) / Math.max(1, info.actions.length)
    n++
  }
  const avgExploitability = n ? regretSum / n / Math.max(1, tree.pot) : 0

  return { heroStrategy, villainStrategy, heroEv, avgExploitability }
}

function cfrHero(
  hb: number,
  heroWeights: number[],
  villainWeights: number[],
  equity: number[][],
  tree: TreeConfig,
  heroInfos: InfoSet[],
  villainInfos: Map<string, InfoSet[]>,
  iteration: number,
): number {
  const info = heroInfos[hb]
  const strategy = regretMatchingPlus(info)
  const actionUtils: number[] = []
  let nodeUtil = 0

  for (let a = 0; a < info.actions.length; a++) {
    const action = info.actions[a]
    const util = heroActionUtil(
      hb,
      action,
      heroWeights,
      villainWeights,
      equity,
      tree,
      villainInfos,
      iteration,
    )
    actionUtils[a] = util
    nodeUtil += strategy[a] * util
  }

  for (let a = 0; a < info.actions.length; a++) {
    info.regret[a] = Math.max(0, info.regret[a] + (actionUtils[a] - nodeUtil))
    info.strategySum[a] += iteration * strategy[a]
  }
  return nodeUtil
}

function heroActionUtil(
  hb: number,
  action: SolverActionId,
  _heroWeights: number[],
  villainWeights: number[],
  equity: number[][],
  tree: TreeConfig,
  villainInfos: Map<string, InfoSet[]>,
  iteration: number,
): number {
  const pot = tree.pot
  const toCall = tree.toCall

  if (action === 'fold') {
    return 0 // lose current pot contribution already in pot; EV from decision node = 0 incremental
  }
  if (action === 'check') {
    return showdownEv(hb, villainWeights, equity, pot)
  }
  if (action === 'call') {
    // put in toCall, then showdown for pot+toCall
    const newPot = pot + toCall
    return showdownEv(hb, villainWeights, equity, newPot) - toCall
  }

  // bet / raise / all-in → villain responds
  const amount = actionAmount(action, tree)
  const invested = tree.facingBet ? toCall + amount : amount
  const potAfter = pot + (tree.facingBet ? toCall : 0) + amount
  const infos = villainInfos.get(action)
  if (!infos) return showdownEv(hb, villainWeights, equity, potAfter) - invested

  let util = 0
  for (let vb = 0; vb < villainWeights.length; vb++) {
    if (villainWeights[vb] <= 0) continue
    const vInfo = infos[vb]
    const vStrat = regretMatchingPlus(vInfo)
    let vNode = 0
    const vUtils: number[] = []
    for (let i = 0; i < vInfo.actions.length; i++) {
      const va = vInfo.actions[i]
      let u = 0
      if (va === 'fold') {
        // hero wins potAfter without showdown; hero invested `invested`
        u = potAfter - invested
      } else if (va === 'call') {
        const callAmt = amount
        const finalPot = potAfter + callAmt
        // hero equity share of final pot minus investment
        const eq = equity[hb][vb]
        u = eq * finalPot - invested
      } else if (va === 'all_in') {
        // simplified: stacks jam, showdown for all
        const jam = Math.min(tree.heroStack, tree.villainStack)
        const finalPot = pot + jam * 2
        const eq = equity[hb][vb]
        u = eq * finalPot - jam
      }
      vUtils[i] = u
      vNode += vStrat[i] * u
    }
    // update villain regrets from hero's perspective utility (zero-sum: villain wants to minimize hero util)
    for (let i = 0; i < vInfo.actions.length; i++) {
      // villain regret on -util
      const regretDelta = -vUtils[i] - -vNode
      vInfo.regret[i] = Math.max(0, vInfo.regret[i] + regretDelta)
      vInfo.strategySum[i] += iteration * vStrat[i]
    }
    util += villainWeights[vb] * vNode
  }
  return util
}

function showdownEv(
  hb: number,
  villainWeights: number[],
  equity: number[][],
  pot: number,
): number {
  let eq = 0
  for (let vb = 0; vb < villainWeights.length; vb++) {
    eq += villainWeights[vb] * equity[hb][vb]
  }
  return eq * pot
}

function actionEvs(
  hb: number,
  heroWeights: number[],
  villainWeights: number[],
  equity: number[][],
  tree: TreeConfig,
  heroInfos: InfoSet[],
  villainInfos: Map<string, InfoSet[]>,
): Map<SolverActionId, number> {
  const info = heroInfos[hb]
  const out = new Map<SolverActionId, number>()
  for (const action of info.actions) {
    out.set(
      action,
      heroActionUtil(hb, action, heroWeights, villainWeights, equity, tree, villainInfos, 1),
    )
  }
  return out
}

function makeInfo(actions: SolverActionId[]): InfoSet {
  return {
    actions,
    regret: actions.map(() => 0),
    strategySum: actions.map(() => 0),
  }
}

function regretMatchingPlus(info: InfoSet): number[] {
  const pos = info.regret.map((r) => Math.max(0, r))
  const sum = pos.reduce((a, b) => a + b, 0)
  if (sum <= 0) return info.actions.map(() => 1 / info.actions.length)
  return pos.map((r) => r / sum)
}

function avgStrategy(info: InfoSet): Map<SolverActionId, number> {
  const sum = info.strategySum.reduce((a, b) => a + b, 0)
  const m = new Map<SolverActionId, number>()
  for (let i = 0; i < info.actions.length; i++) {
    m.set(info.actions[i], sum > 0 ? info.strategySum[i] / sum : 1 / info.actions.length)
  }
  return m
}

function rootActions(tree: TreeConfig): SolverActionId[] {
  if (tree.facingBet) {
    const acts: SolverActionId[] = ['fold', 'call']
    for (const o of tree.raiseOptions) {
      if (o.amount > 0 && o.amount <= tree.heroStack - tree.toCall) acts.push(o.id)
    }
    if (tree.heroStack > tree.toCall) acts.push('all_in')
    return unique(acts)
  }
  const acts: SolverActionId[] = ['check']
  for (const o of tree.betOptions) {
    if (o.amount > 0 && o.amount <= tree.heroStack) acts.push(o.id)
  }
  if (tree.heroStack > 0) acts.push('all_in')
  return unique(acts)
}

function villainActions(tree: TreeConfig, heroAction: SolverActionId): SolverActionId[] {
  const acts: SolverActionId[] = ['fold', 'call']
  // allow jam as re-raise abstraction when stacks deep enough
  const amt = actionAmount(heroAction, tree)
  if (tree.villainStack > amt * 1.5) acts.push('all_in')
  return acts
}

function aggressiveActions(tree: TreeConfig): SolverActionId[] {
  return rootActions(tree).filter((a) => a !== 'fold' && a !== 'check' && a !== 'call')
}

function actionAmount(action: SolverActionId, tree: TreeConfig): number {
  if (action === 'all_in') {
    return tree.facingBet
      ? Math.max(0, tree.heroStack - tree.toCall)
      : tree.heroStack
  }
  const all = [...tree.betOptions, ...tree.raiseOptions]
  return all.find((o) => o.id === action)?.amount ?? 0
}

function unique(actions: SolverActionId[]): SolverActionId[] {
  return [...new Set(actions)]
}

export function buildTreeConfig(input: {
  pot: number
  toCall: number
  heroStack: number
  villainStack?: number
}): TreeConfig {
  const pot = Math.max(1, input.pot)
  const toCall = Math.max(0, input.toCall)
  const heroStack = Math.max(0, input.heroStack)
  const villainStack = input.villainStack ?? heroStack
  const facingBet = toCall > 0

  const betOptions: BetOption[] = (
    [
      { id: 'bet_33', label: 'Bet 33%', amount: Math.round(pot * 0.33) },
      { id: 'bet_50', label: 'Bet 50%', amount: Math.round(pot * 0.5) },
      { id: 'bet_75', label: 'Bet 75%', amount: Math.round(pot * 0.75) },
      { id: 'bet_100', label: 'Bet pot', amount: Math.round(pot) },
    ] as BetOption[]
  ).filter((o) => o.amount >= 1 && o.amount < heroStack)

  const raiseOptions: BetOption[] = (
    [
      { id: 'raise_50', label: 'Raise 50% pot', amount: Math.round(pot * 0.5) },
      { id: 'raise_100', label: 'Raise pot', amount: Math.round(pot) },
    ] as BetOption[]
  ).filter((o) => o.amount >= 1 && toCall + o.amount < heroStack)

  return {
    pot,
    toCall,
    heroStack,
    villainStack,
    facingBet,
    betOptions,
    raiseOptions,
  }
}

export const ACTION_LABEL: Record<SolverActionId, string> = {
  fold: 'Fold',
  check: 'Check',
  call: 'Call',
  bet_33: 'Bet 33%',
  bet_50: 'Bet 50%',
  bet_75: 'Bet 75%',
  bet_100: 'Bet pot',
  raise_50: 'Raise 50%',
  raise_100: 'Raise pot',
  all_in: 'All-in',
}
