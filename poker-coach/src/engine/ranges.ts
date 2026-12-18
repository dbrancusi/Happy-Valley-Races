import type { Card, Position, Rank } from './cards'
import { RANKS } from './cards'

/** Combos as "AKs", "AKo", "AA" */
export type Combo = string

export type WeightedRange = Map<Combo, number>

const RANK_ORDER = [...RANKS]

function comboKey(r1: Rank, r2: Rank, suited: boolean | null): Combo {
  if (r1 === r2) return `${r1}${r2}`
  const [hi, lo] =
    RANK_ORDER.indexOf(r1) <= RANK_ORDER.indexOf(r2) ? [r1, r2] : [r2, r1]
  if (suited === null) return `${hi}${lo}`
  return `${hi}${lo}${suited ? 's' : 'o'}`
}

export function allCombos(): Combo[] {
  const out: Combo[] = []
  for (let i = 0; i < RANK_ORDER.length; i++) {
    for (let j = i; j < RANK_ORDER.length; j++) {
      const a = RANK_ORDER[i]
      const b = RANK_ORDER[j]
      if (a === b) out.push(`${a}${b}`)
      else {
        out.push(`${a}${b}s`)
        out.push(`${a}${b}o`)
      }
    }
  }
  return out
}

/** Approximate open-raise % by position (full ring). */
const OPEN_PCT: Record<Position, number> = {
  UTG: 0.14,
  'UTG+1': 0.16,
  MP: 0.19,
  HJ: 0.23,
  CO: 0.28,
  BTN: 0.42,
  SB: 0.38,
  BB: 0.0,
}

/** Rough combo strength for ordering chart hands. */
function comboStrength(c: Combo): number {
  const r1 = c[0] as Rank
  const r2 = c[1] as Rank
  const suited = c.endsWith('s')
  const pair = r1 === r2
  const v1 = 14 - RANK_ORDER.indexOf(r1)
  const v2 = 14 - RANK_ORDER.indexOf(r2)
  let s = (v1 + v2) / 2
  if (pair) s += 6 + v1 * 0.35
  if (suited) s += 1.2
  if (Math.abs(v1 - v2) === 1) s += 0.8
  if (Math.abs(v1 - v2) === 2) s += 0.3
  if (r1 === 'A' || r2 === 'A') s += 1.5
  if ((r1 === 'K' || r2 === 'K') && !pair) s += 0.6
  return s
}

export function openingRange(position: Position): WeightedRange {
  const range = new Map<Combo, number>()
  const combos = allCombos().sort((a, b) => comboStrength(b) - comboStrength(a))
  const pct = OPEN_PCT[position]
  if (pct <= 0) {
    // BB defend vs open later; here treat as wide call range baseline
    const defend = Math.floor(combos.length * 0.35)
    combos.slice(0, defend).forEach((c) => range.set(c, 1))
    return range
  }
  const n = Math.max(1, Math.floor(combos.length * pct))
  combos.slice(0, n).forEach((c) => range.set(c, 1))
  return range
}

export function tightenForRaise(range: WeightedRange, factor = 0.55): WeightedRange {
  const entries = [...range.entries()].sort(
    (a, b) => comboStrength(b[0]) * b[1] - comboStrength(a[0]) * a[1],
  )
  const keep = Math.max(1, Math.floor(entries.length * factor))
  return new Map(entries.slice(0, keep))
}

export function widenForCall(range: WeightedRange, factor = 1.35): WeightedRange {
  const base = openingRange('BTN')
  const merged = new Map(range)
  const extras = [...base.keys()]
    .filter((c) => !merged.has(c))
    .sort((a, b) => comboStrength(b) - comboStrength(a))
  const add = Math.floor([...range.keys()].length * (factor - 1))
  extras.slice(0, Math.max(0, add)).forEach((c) => merged.set(c, 0.7))
  return merged
}

export function removeBlockedCombos(range: WeightedRange, dead: Card[]): WeightedRange {
  if (dead.length === 0) return range
  const deadSet = new Set(dead)
  const next = new Map<Combo, number>()
  for (const [combo, w] of range) {
    const live = comboToCards(combo).filter(
      (pair) => !deadSet.has(pair[0]) && !deadSet.has(pair[1]),
    )
    if (live.length === 0) continue
    // weight by remaining suits
    const full = comboToCards(combo).length
    next.set(combo, w * (live.length / full))
  }
  return next
}

export function comboToCards(combo: Combo): [Card, Card][] {
  const r1 = combo[0] as Rank
  const r2 = combo[1] as Rank
  const suits: Array<'s' | 'h' | 'd' | 'c'> = ['s', 'h', 'd', 'c']
  const pairs: [Card, Card][] = []
  if (r1 === r2) {
    for (let i = 0; i < suits.length; i++) {
      for (let j = i + 1; j < suits.length; j++) {
        pairs.push([`${r1}${suits[i]}`, `${r2}${suits[j]}`])
      }
    }
    return pairs
  }
  const suited = combo.endsWith('s')
  if (suited) {
    for (const s of suits) pairs.push([`${r1}${s}`, `${r2}${s}`])
    return pairs
  }
  // offsuit
  for (const s1 of suits) {
    for (const s2 of suits) {
      if (s1 === s2) continue
      pairs.push([`${r1}${s1}`, `${r2}${s2}`])
    }
  }
  return pairs
}

export function sampleHandsFromRange(
  range: WeightedRange,
  dead: Card[],
  n: number,
): [Card, Card][] {
  const weighted: { hand: [Card, Card]; w: number }[] = []
  const deadSet = new Set(dead)
  for (const [combo, w] of range) {
    for (const hand of comboToCards(combo)) {
      if (deadSet.has(hand[0]) || deadSet.has(hand[1])) continue
      weighted.push({ hand, w })
    }
  }
  if (weighted.length === 0) return []
  const total = weighted.reduce((s, x) => s + x.w, 0)
  const out: [Card, Card][] = []
  for (let i = 0; i < n; i++) {
    let r = Math.random() * total
    for (const item of weighted) {
      r -= item.w
      if (r <= 0) {
        out.push(item.hand)
        break
      }
    }
  }
  return out
}

export function topCombos(range: WeightedRange, limit = 12): { combo: Combo; weight: number; pct: number }[] {
  const total = [...range.values()].reduce((a, b) => a + b, 0) || 1
  return [...range.entries()]
    .sort((a, b) => b[1] * comboStrength(b[0]) - a[1] * comboStrength(a[0]))
    .slice(0, limit)
    .map(([combo, weight]) => ({
      combo,
      weight,
      pct: (weight / total) * 100,
    }))
}

export function rangeSummary(range: WeightedRange): string {
  const n = range.size
  if (n === 0) return 'Empty range'
  const pct = ((n / allCombos().length) * 100).toFixed(0)
  return `~${pct}% of hands (${n} combos)`
}

export { comboKey, comboStrength }
