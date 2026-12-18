import type { Card, Position, Street } from './cards'
import { streetFromBoard } from './cards'
import { CATEGORY_LABEL, describeMadeHand, evaluateBest } from './handEval'
import { monteCarloEquity, quickStrength } from './equity'
import {
  openingRange,
  rangeSummary,
  removeBlockedCombos,
  tightenForRaise,
  topCombos,
  widenForCall,
  type WeightedRange,
} from './ranges'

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

export function advise(input: SpotInput): CoachAdvice {
  const street = streetFromBoard(input.board)
  const villainRange = buildVillainRange(input)
  const madeHand = describeMadeHand(input.hero, input.board)
  const topVillainHands = topCombos(villainRange, 10).map((t) => ({
    combo: t.combo,
    pct: Math.round(t.pct * 10) / 10,
  }))
  const villainRangeLabel = rangeSummary(villainRange)

  if (input.hero.length < 2) {
    return {
      street,
      primaryAction: 'check',
      confidence: 0,
      headline: 'Enter your hole cards',
      detail: 'Add two hole cards (and the board as it deals) to get live coaching.',
      betSizes: [],
      potOddsNeeded: null,
      equity: null,
      madeHand: '—',
      villainRangeLabel,
      topVillainHands,
      tips: ['Use screen share to watch the table, then tap cards quickly as they appear.'],
    }
  }

  const heroTuple: [Card, Card] = [input.hero[0], input.hero[1]]
  let equity: number | null = null
  if (street === 'preflop') {
    equity = quickStrength(heroTuple, [])
  } else {
    equity = monteCarloEquity(heroTuple, input.board, villainRange, 280).equity
  }

  const potOddsNeeded =
    input.toCall > 0 ? input.toCall / (input.pot + input.toCall) : null

  const spr = input.pot > 0 ? input.heroStack / input.pot : 20
  const betSizes = recommendSizes(input, street, equity ?? 0.5, spr)

  if (street === 'preflop') {
    return preflopAdvice(input, equity ?? 0.5, betSizes, madeHand, villainRangeLabel, topVillainHands, potOddsNeeded)
  }
  return postflopAdvice(
    input,
    street,
    equity ?? 0.5,
    betSizes,
    madeHand,
    villainRangeLabel,
    topVillainHands,
    potOddsNeeded,
    spr,
  )
}

function recommendSizes(
  input: SpotInput,
  street: Street,
  equity: number,
  spr: number,
): BetSizeRec[] {
  const pot = Math.max(input.pot, 1)
  const sizes: BetSizeRec[] = []

  if (street === 'preflop') {
    const bb = Math.max(1, Math.round(pot / 1.5) || 1)
    const openTo = input.toCall > 0 ? input.toCall : bb
    sizes.push({
      label: '2.5× open',
      fraction: 2.5,
      chips: Math.round(bb * 2.5),
      when: 'Unopened pots from late position',
    })
    sizes.push({
      label: '3× open',
      fraction: 3,
      chips: Math.round(bb * 3),
      when: 'Early position / multiway risk',
    })
    sizes.push({
      label: '3-bet ~3×',
      fraction: 3,
      chips: Math.round(openTo * 3 + (input.position === 'BB' || input.position === 'SB' ? bb : 0)),
      when: 'Value 3-bet or strong bluff candidates',
    })
    return sizes
  }

  const thirds = Math.round(pot * 0.33)
  const half = Math.round(pot * 0.5)
  const threeQ = Math.round(pot * 0.75)
  const potBet = Math.round(pot)

  sizes.push({
    label: '33% pot',
    fraction: 0.33,
    chips: thirds,
    when: equity > 0.55 || street === 'flop' ? 'Small value / range bets on dry boards' : 'Rare — prefer larger vs capped ranges',
  })
  sizes.push({
    label: '50% pot',
    fraction: 0.5,
    chips: half,
    when: 'Default probe / thin value',
  })
  sizes.push({
    label: '75% pot',
    fraction: 0.75,
    chips: threeQ,
    when: equity > 0.65 || spr < 4 ? 'Strong value or polarized pressure' : 'Polarized turn/river lines',
  })
  sizes.push({
    label: 'Pot',
    fraction: 1,
    chips: potBet,
    when: spr <= 3 || equity > 0.75 ? 'Commit / polarize when SPR is low' : 'Overbet candidates on nut advantage',
  })

  if (input.heroStack <= pot * 1.2) {
    sizes.unshift({
      label: 'All-in',
      fraction: input.heroStack / pot,
      chips: input.heroStack,
      when: 'Low SPR — jam for value or fold equity',
    })
  }
  return sizes
}

function preflopAdvice(
  input: SpotInput,
  strength: number,
  betSizes: BetSizeRec[],
  madeHand: string,
  villainRangeLabel: string,
  topVillainHands: { combo: string; pct: number }[],
  potOddsNeeded: number | null,
): CoachAdvice {
  const late = ['CO', 'BTN', 'SB'].includes(input.position)
  const early = ['UTG', 'UTG+1', 'MP'].includes(input.position)
  let primaryAction: CoachAdvice['primaryAction'] = 'fold'
  let headline = ''
  let detail = ''
  let confidence = 0.55
  const tips: string[] = []

  if (input.actionLine === 'unopened') {
    if (strength > (early ? 0.55 : late ? 0.38 : 0.45)) {
      primaryAction = 'raise'
      headline = `Open-raise from ${input.position}`
      detail = late
        ? 'Late position: steal wider. Prefer ~2.2–2.5× with a plan to continue.'
        : 'Tighten up early. Open stronger hands; avoid dominated offsuit junk.'
      confidence = 0.7
      tips.push('Default open size: 2.5× (add ~1 bb per limper).')
    } else {
      primaryAction = input.position === 'BB' ? 'check' : 'fold'
      headline = input.position === 'BB' ? 'Check — wait for a playable flop' : 'Fold this open'
      detail = 'Below your opening chart for this seat. Preserve stack for better spots.'
      confidence = 0.65
    }
  } else if (input.actionLine === 'vs_open') {
    if (strength > 0.72) {
      primaryAction = 'raise'
      headline = '3-bet for value'
      detail = 'Premium territory. 3-bet ~3× in position, ~3.5–4× out of position.'
      confidence = 0.75
    } else if (strength > (late ? 0.42 : 0.55)) {
      primaryAction = 'call'
      headline = 'Call and play postflop'
      detail =
        potOddsNeeded != null
          ? `Pot odds ask for ${(potOddsNeeded * 100).toFixed(0)}% equity — suited connectors / broadways often clear this in position.`
          : 'Flatting in position keeps the pot controlled with playable hands.'
      confidence = 0.6
      tips.push('Prefer flats in position; 3-bet or fold more often OOP.')
    } else {
      primaryAction = 'fold'
      headline = 'Fold vs the open'
      detail = 'Too weak / dominated vs a reasonable opening range.'
      confidence = 0.7
    }
  } else if (input.actionLine === 'vs_3bet') {
    if (strength > 0.8) {
      primaryAction = 'raise'
      headline = '4-bet / get it in'
      detail = 'Top of range. Prefer a linear 4-bet size (~2.2×) or jam short stacks.'
      confidence = 0.8
    } else if (strength > 0.62 && late) {
      primaryAction = 'call'
      headline = 'Call the 3-bet in position'
      detail = 'Playable flatting range — realize equity on later streets.'
      confidence = 0.55
    } else {
      primaryAction = 'fold'
      headline = 'Fold to the 3-bet'
      detail = 'Most opens should not continue vs a polar 3-bet without position or equity.'
      confidence = 0.72
    }
  } else {
    primaryAction = strength > 0.5 ? 'raise' : 'check'
    headline = strength > 0.5 ? 'Stay aggressive as the raiser' : 'Pot control'
    detail = 'Continue with your range advantage when you were the preflop aggressor.'
    confidence = 0.5
  }

  if (input.playersLeft >= 4) {
    tips.push('Multiway: value bet thinner less often; prefer stronger made hands.')
  }

  return {
    street: 'preflop',
    primaryAction,
    confidence,
    headline,
    detail,
    betSizes,
    potOddsNeeded,
    equity: strength,
    madeHand,
    villainRangeLabel,
    topVillainHands,
    tips,
  }
}

function postflopAdvice(
  input: SpotInput,
  street: Street,
  equity: number,
  betSizes: BetSizeRec[],
  madeHand: string,
  villainRangeLabel: string,
  topVillainHands: { combo: string; pct: number }[],
  potOddsNeeded: number | null,
  spr: number,
): CoachAdvice {
  const tips: string[] = []
  const { category } = evaluateBest([...input.hero, ...input.board])
  let primaryAction: CoachAdvice['primaryAction'] = 'check'
  let headline = ''
  let detail = ''
  let confidence = 0.6

  const facingBet = input.toCall > 0
  const strong = equity >= 0.68 || ['trips', 'straight', 'flush', 'full_house', 'quads', 'straight_flush'].includes(category)
  const medium = equity >= 0.48
  const drawish = equity >= 0.35 && equity < 0.48

  if (facingBet) {
    const needed = potOddsNeeded ?? 0.35
    if (equity + 0.03 >= needed && strong) {
      primaryAction = spr < 2.5 ? 'all-in' : 'raise'
      headline = spr < 2.5 ? 'Jam for value' : 'Raise for value'
      detail = `Est. equity ${(equity * 100).toFixed(0)}% vs their range. You beat enough of their betting range.`
      confidence = 0.72
      tips.push(`Preferred size: ${spr < 4 ? '75%–pot / jam' : '66–100% pot'}.`)
    } else if (equity + 0.02 >= needed) {
      primaryAction = 'call'
      headline = 'Call — getting the right price'
      detail = `Need ~${(needed * 100).toFixed(0)}% pot odds; you have ~${(equity * 100).toFixed(0)}% vs estimated range.`
      confidence = 0.65
    } else if (drawish && needed < 0.4) {
      primaryAction = 'call'
      headline = 'Call as a draw / bluff-catcher'
      detail = 'Implied odds + blockers can justify a continue; avoid stacking off light.'
      confidence = 0.5
    } else {
      primaryAction = 'fold'
      headline = 'Fold — not getting it'
      detail = `Equity ~${(equity * 100).toFixed(0)}% is below the ~${(needed * 100).toFixed(0)}% the price requires vs this range.`
      confidence = 0.7
    }
  } else {
    // checked to us / we act first
    if (strong) {
      primaryAction = 'bet'
      headline = `Value bet your ${CATEGORY_LABEL[category].toLowerCase()}`
      detail =
        street === 'flop'
          ? 'Small–medium sizing (33–50%) keeps worse hands in and builds the pot.'
          : 'Size up on later streets as the range thins — 66–100% is common for polar value.'
      confidence = 0.74
    } else if (medium && input.actionLine === 'as_aggressor') {
      primaryAction = 'bet'
      headline = 'Continuation bet / range bet'
      detail = 'As preflop aggressor you often have range advantage. Prefer ~33% on dry flops.'
      confidence = 0.58
      tips.push('Give up more on wet boards when you miss and face resistance.')
    } else if (drawish) {
      primaryAction = street === 'river' ? 'check' : 'bet'
      headline = street === 'river' ? 'Check — bluff selectively' : 'Semi-bluff candidate'
      detail =
        street === 'river'
          ? 'Without showdown value, bluff only when you block their calling range.'
          : 'A small–medium bet can realize equity and fold out overs.'
      confidence = 0.5
    } else {
      primaryAction = 'check'
      headline = 'Check / give up'
      detail = 'Weak showdown value. Pot control and reassess on the next card.'
      confidence = 0.62
    }
  }

  if (spr <= 3) tips.push(`SPR ≈ ${spr.toFixed(1)} — think in shove-or-fold terms.`)
  if (street === 'river') tips.push('River: polarize more. Merge less. Ask what worse hands call.')
  if (input.playersLeft > 2) tips.push('Multiway: bluff less; value bet stronger hands only.')

  return {
    street,
    primaryAction,
    confidence,
    headline,
    detail,
    betSizes,
    potOddsNeeded,
    equity,
    madeHand,
    villainRangeLabel,
    topVillainHands,
    tips,
  }
}
