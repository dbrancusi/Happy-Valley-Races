import type { Card, Position, Street } from './cards'
import type { ThinkingTrace } from './solver/types'

export type ActionLine = 'unopened' | 'vs_open' | 'vs_3bet' | 'as_aggressor' | 'as_caller'

export type BetSizeRec = {
  label: string
  fraction: number
  chips: number
  when: string
}

export type CoachAdvice = {
  street: Street
  primaryAction: 'fold' | 'check' | 'call' | 'bet' | 'raise' | 'all-in'
  confidence: number
  headline: string
  detail: string
  betSizes: BetSizeRec[]
  potOddsNeeded: number | null
  equity: number | null
  madeHand: string
  villainRangeLabel: string
  topVillainHands: { combo: string; pct: number }[]
  tips: string[]
  thinking?: ThinkingTrace
}

export type SpotInput = {
  hero: Card[]
  board: Card[]
  pot: number
  toCall: number
  heroStack: number
  position: Position
  villainPosition: Position
  actionLine: ActionLine
  playersLeft: number
}
