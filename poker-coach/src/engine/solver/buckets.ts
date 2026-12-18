import type { Card } from '../cards'
import { allCards } from '../cards'
import { evaluateBest } from '../handEval'
import { comboToCards, type WeightedRange } from '../ranges'
import { quickStrength } from '../equity'

export type HandSample = {
  cards: [Card, Card]
  weight: number
  strength: number
  bucket: number
}

/** Expand range into concrete hands with local strength on this board. */
export function materializeRange(
  range: WeightedRange,
  board: Card[],
  dead: Card[],
  maxHands = 80,
): HandSample[] {
  const deadSet = new Set(dead)
  const raw: Omit<HandSample, 'bucket'>[] = []

  for (const [combo, w] of range) {
    for (const hand of comboToCards(combo)) {
      if (deadSet.has(hand[0]) || deadSet.has(hand[1])) continue
      const strength =
        board.length >= 3
          ? boardStrength(hand, board)
          : quickStrength(hand, [])
      raw.push({ cards: hand, weight: w, strength })
    }
  }

  if (raw.length === 0) return []

  // Keep strongest diversity by strength quantiles if too many
  raw.sort((a, b) => b.strength - a.strength)
  const step = Math.max(1, Math.floor(raw.length / maxHands))
  const sampled = raw.filter((_, i) => i % step === 0).slice(0, maxHands)
  return assignBuckets(sampled, 6)
}

export function assignBuckets(
  hands: Omit<HandSample, 'bucket'>[],
  bucketCount: number,
): HandSample[] {
  if (hands.length === 0) return []
  const sorted = [...hands].sort((a, b) => a.strength - b.strength)
  const out: HandSample[] = []
  for (let i = 0; i < sorted.length; i++) {
    const bucket = Math.min(
      bucketCount - 1,
      Math.floor((i / sorted.length) * bucketCount),
    )
    out.push({ ...sorted[i], bucket })
  }
  return out
}

export function boardStrength(hand: [Card, Card], board: Card[]): number {
  const { score, category } = evaluateBest([...hand, ...board])
  // Normalize score roughly into 0..1 using category floor + relative
  const catBase: Record<string, number> = {
    high_card: 0.05,
    pair: 0.22,
    two_pair: 0.4,
    trips: 0.55,
    straight: 0.68,
    flush: 0.76,
    full_house: 0.88,
    quads: 0.95,
    straight_flush: 0.99,
  }
  const base = catBase[category] ?? 0.2
  const frac = (score % 759375) / 759375 // residual kickers noise
  return Math.min(0.999, base + frac * 0.08)
}

export function bucketWeights(hands: HandSample[], bucketCount: number): number[] {
  const w = Array(bucketCount).fill(0)
  for (const h of hands) w[h.bucket] += h.weight
  const sum = w.reduce((a, b) => a + b, 0) || 1
  return w.map((x) => x / sum)
}

/** Equity of hero bucket vs villain bucket (hero wins share 0..1). */
export function bucketEquityMatrix(
  heroHands: HandSample[],
  villainHands: HandSample[],
  board: Card[],
  bucketCount: number,
  trialsPerPair = 24,
): number[][] {
  const matrix = Array.from({ length: bucketCount }, () =>
    Array(bucketCount).fill(0.5),
  )
  const counts = Array.from({ length: bucketCount }, () =>
    Array(bucketCount).fill(0),
  )

  const heroByB = group(heroHands, bucketCount)
  const villByB = group(villainHands, bucketCount)

  for (let i = 0; i < bucketCount; i++) {
    for (let j = 0; j < bucketCount; j++) {
      const hs = heroByB[i]
      const vs = villByB[j]
      if (hs.length === 0 || vs.length === 0) {
        matrix[i][j] = 0.5
        continue
      }
      let win = 0
      let n = 0
      for (let t = 0; t < trialsPerPair; t++) {
        const h = hs[t % hs.length].cards
        const v = vs[Math.floor(Math.random() * vs.length)].cards
        if (overlap(h, v)) continue
        const eq = showdownOrRunout(h, v, board)
        win += eq
        n++
      }
      matrix[i][j] = n ? win / n : 0.5
      counts[i][j] = n
    }
  }
  void counts
  return matrix
}

function group(hands: HandSample[], bucketCount: number): HandSample[][] {
  const g: HandSample[][] = Array.from({ length: bucketCount }, () => [])
  for (const h of hands) g[h.bucket].push(h)
  return g
}

function overlap(a: [Card, Card], b: [Card, Card]): boolean {
  return a[0] === b[0] || a[0] === b[1] || a[1] === b[0] || a[1] === b[1]
}

function showdownOrRunout(
  hero: [Card, Card],
  villain: [Card, Card],
  board: Card[],
): number {
  const dead = new Set<Card>([...hero, ...villain, ...board])
  const need = 5 - board.length
  let full = [...board]
  if (need > 0) {
    const deck = allCards().filter((c) => !dead.has(c))
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[deck[i], deck[j]] = [deck[j], deck[i]]
    }
    full = [...board, ...deck.slice(0, need)]
  }
  const hs = evaluateBest([...hero, ...full]).score
  const vs = evaluateBest([...villain, ...full]).score
  if (hs > vs) return 1
  if (hs < vs) return 0
  return 0.5
}

export function findHeroBucket(
  hero: [Card, Card],
  board: Card[],
  bucketCount: number,
  heroRangeHands: HandSample[],
): number {
  const strength =
    board.length >= 3 ? boardStrength(hero, board) : quickStrength(hero, [])
  if (heroRangeHands.length === 0) {
    return Math.min(bucketCount - 1, Math.floor(strength * bucketCount))
  }
  // nearest hand strength in hero range samples
  let best = heroRangeHands[0]
  let bestDist = Math.abs(best.strength - strength)
  for (const h of heroRangeHands) {
    const d = Math.abs(h.strength - strength)
    if (d < bestDist) {
      best = h
      bestDist = d
    }
  }
  return best.bucket
}
