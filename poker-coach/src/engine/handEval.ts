import type { Card, Rank, Suit } from './cards'
import { RANK_VALUE } from './cards'

export type HandCategory =
  | 'high_card'
  | 'pair'
  | 'two_pair'
  | 'trips'
  | 'straight'
  | 'flush'
  | 'full_house'
  | 'quads'
  | 'straight_flush'

export const CATEGORY_RANK: Record<HandCategory, number> = {
  high_card: 0,
  pair: 1,
  two_pair: 2,
  trips: 3,
  straight: 4,
  flush: 5,
  full_house: 6,
  quads: 7,
  straight_flush: 8,
}

export const CATEGORY_LABEL: Record<HandCategory, string> = {
  high_card: 'High card',
  pair: 'One pair',
  two_pair: 'Two pair',
  trips: 'Three of a kind',
  straight: 'Straight',
  flush: 'Flush',
  full_house: 'Full house',
  quads: 'Four of a kind',
  straight_flush: 'Straight flush',
}

/** Higher score = stronger hand. Encodes category + kickers. */
export function evaluateBest(cards: Card[]): { score: number; category: HandCategory } {
  if (cards.length < 5) {
    return { score: 0, category: 'high_card' }
  }
  let best = { score: -1, category: 'high_card' as HandCategory }
  const idxs = combinations(cards.length, 5)
  for (const combo of idxs) {
    const five = combo.map((i) => cards[i])
    const scored = evaluateFive(five)
    if (scored.score > best.score) best = scored
  }
  return best
}

export function evaluateFive(cards: Card[]): { score: number; category: HandCategory } {
  const ranks = cards.map((c) => RANK_VALUE[c[0] as Rank]).sort((a, b) => b - a)
  const suits = cards.map((c) => c[1] as Suit)
  const flush = suits.every((s) => s === suits[0])
  const straightHigh = straightHighFrom(ranks)

  const counts = new Map<number, number>()
  for (const r of ranks) counts.set(r, (counts.get(r) ?? 0) + 1)
  const byCount = [...counts.entries()].sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1]
    return b[0] - a[0]
  })

  if (flush && straightHigh !== null) {
    return pack('straight_flush', [straightHigh])
  }
  if (byCount[0][1] === 4) {
    return pack('quads', [byCount[0][0], byCount[1][0]])
  }
  if (byCount[0][1] === 3 && byCount[1][1] === 2) {
    return pack('full_house', [byCount[0][0], byCount[1][0]])
  }
  if (flush) {
    return pack('flush', ranks)
  }
  if (straightHigh !== null) {
    return pack('straight', [straightHigh])
  }
  if (byCount[0][1] === 3) {
    const kickers = byCount.slice(1).map(([r]) => r)
    return pack('trips', [byCount[0][0], ...kickers])
  }
  if (byCount[0][1] === 2 && byCount[1][1] === 2) {
    const high = Math.max(byCount[0][0], byCount[1][0])
    const low = Math.min(byCount[0][0], byCount[1][0])
    return pack('two_pair', [high, low, byCount[2][0]])
  }
  if (byCount[0][1] === 2) {
    const kickers = byCount.slice(1).map(([r]) => r)
    return pack('pair', [byCount[0][0], ...kickers])
  }
  return pack('high_card', ranks)
}

function pack(category: HandCategory, values: number[]) {
  let score = CATEGORY_RANK[category]
  for (const v of values) {
    score = score * 15 + v
  }
  // pad to fixed width so shorter kickers don't beat longer ones incorrectly
  for (let i = values.length; i < 5; i++) score = score * 15
  return { score, category }
}

function straightHighFrom(sortedDesc: number[]): number | null {
  const uniq = [...new Set(sortedDesc)]
  // wheel
  if (
    uniq.includes(14) &&
    uniq.includes(5) &&
    uniq.includes(4) &&
    uniq.includes(3) &&
    uniq.includes(2)
  ) {
    return 5
  }
  for (let i = 0; i <= uniq.length - 5; i++) {
    let ok = true
    for (let j = 1; j < 5; j++) {
      if (uniq[i + j] !== uniq[i] - j) {
        ok = false
        break
      }
    }
    if (ok) return uniq[i]
  }
  return null
}

function combinations(n: number, k: number): number[][] {
  const out: number[][] = []
  const cur: number[] = []
  function rec(start: number) {
    if (cur.length === k) {
      out.push([...cur])
      return
    }
    for (let i = start; i < n; i++) {
      cur.push(i)
      rec(i + 1)
      cur.pop()
    }
  }
  rec(0)
  return out
}

export function describeMadeHand(hole: Card[], board: Card[]): string {
  if (hole.length < 2) return 'Waiting for hole cards'
  if (board.length < 3) return 'Preflop — no board yet'
  const { category } = evaluateBest([...hole, ...board])
  return CATEGORY_LABEL[category]
}
