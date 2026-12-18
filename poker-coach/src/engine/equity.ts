import { allCards } from './cards'
import type { Card } from './cards'
import { evaluateBest } from './handEval'
import { sampleHandsFromRange } from './ranges'
import type { WeightedRange } from './ranges'

export function monteCarloEquity(
  hero: [Card, Card],
  board: Card[],
  villainRange: WeightedRange,
  trials = 400,
): { equity: number; win: number; tie: number; lose: number } {
  const dead = [...hero, ...board]
  const samples = sampleHandsFromRange(villainRange, dead, trials)
  if (samples.length === 0) {
    return { equity: 0.5, win: 0, tie: 0, lose: 0 }
  }

  let win = 0
  let tie = 0
  let lose = 0
  const deck = allCards().filter((c) => !dead.includes(c))

  for (const vill of samples) {
    const remaining = deck.filter((c) => c !== vill[0] && c !== vill[1])
    const need = 5 - board.length
    const runout = pick(remaining, need)
    const fullBoard = [...board, ...runout]
    const h = evaluateBest([...hero, ...fullBoard]).score
    const v = evaluateBest([...vill, ...fullBoard]).score
    if (h > v) win++
    else if (h < v) lose++
    else tie++
  }

  const n = win + tie + lose
  const equity = n === 0 ? 0.5 : (win + tie * 0.5) / n
  return { equity, win, tie, lose }
}

function pick(deck: Card[], n: number): Card[] {
  if (n <= 0) return []
  const copy = [...deck]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy.slice(0, n)
}

/** Rough hand strength 0–1 vs random for quick UI without full MC. */
export function quickStrength(hero: [Card, Card], board: Card[]): number {
  if (board.length < 3) {
    // preflop chen-ish
    const order = '23456789TJQKA'
    const r1 = order.indexOf(hero[0][0])
    const r2 = order.indexOf(hero[1][0])
    const hi = Math.max(r1, r2)
    const lo = Math.min(r1, r2)
    let score = hi
    if (r1 === r2) score = Math.max(5, hi) * 2
    else if (hero[0][1] === hero[1][1]) score += 2
    if (hi - lo === 1) score += 1
    return Math.min(1, score / 24)
  }
  const { category } = evaluateBest([...hero, ...board])
  const map: Record<string, number> = {
    high_card: 0.18,
    pair: 0.42,
    two_pair: 0.62,
    trips: 0.78,
    straight: 0.86,
    flush: 0.9,
    full_house: 0.96,
    quads: 0.99,
    straight_flush: 1,
  }
  return map[category] ?? 0.3
}
