import { create } from 'zustand'
import type { Card, Position } from './engine/cards'
import { POSITIONS } from './engine/cards'
import type { ActionLine, CoachAdvice } from './engine/gtoAdvice'
import { solveSpot } from './engine/gtoAdvice'
import type { ThinkingTrace } from './engine/solver/types'

type State = {
  hero: Card[]
  board: Card[]
  pot: number
  toCall: number
  heroStack: number
  position: Position
  villainPosition: Position
  actionLine: ActionLine
  playersLeft: number
  picking: 'hero' | 'board' | null
  advice: CoachAdvice | null
  thinking: ThinkingTrace | null
  screenActive: boolean
  solving: boolean
  solvePhase: string
  setPot: (n: number) => void
  setToCall: (n: number) => void
  setHeroStack: (n: number) => void
  setPosition: (p: Position) => void
  setVillainPosition: (p: Position) => void
  setActionLine: (a: ActionLine) => void
  setPlayersLeft: (n: number) => void
  setPicking: (p: 'hero' | 'board' | null) => void
  setScreenActive: (v: boolean) => void
  toggleCard: (card: Card) => void
  clearHero: () => void
  clearBoard: () => void
  resetHand: () => void
  recompute: () => void
}

let solveToken = 0

function scheduleSolve(get: () => State, set: (p: Partial<State>) => void) {
  const token = ++solveToken
  set({ solving: true, solvePhase: 'Queued' })

  // Yield to UI so card taps stay responsive, then run CFR on next tick.
  window.setTimeout(() => {
    if (token !== solveToken) return
    const s = get()
    try {
      const { advice, thinking } = solveSpot(
        {
          hero: s.hero,
          board: s.board,
          pot: s.pot,
          toCall: s.toCall,
          heroStack: s.heroStack,
          position: s.position,
          villainPosition: s.villainPosition,
          actionLine: s.actionLine,
          playersLeft: s.playersLeft,
        },
        (p) => {
          if (token !== solveToken) return
          set({ solvePhase: p.phase })
        },
      )
      if (token !== solveToken) return
      set({ advice, thinking, solving: false, solvePhase: 'Done' })
    } catch (e) {
      if (token !== solveToken) return
      console.error(e)
      set({ solving: false, solvePhase: 'Error' })
    }
  }, 16)
}

export const useCoachStore = create<State>((set, get) => ({
  hero: [],
  board: [],
  pot: 100,
  toCall: 0,
  heroStack: 1000,
  position: 'BTN',
  villainPosition: 'CO',
  actionLine: 'unopened',
  playersLeft: 2,
  picking: 'hero',
  advice: null,
  thinking: null,
  screenActive: false,
  solving: false,
  solvePhase: '',

  setPot: (n) => {
    set({ pot: Math.max(0, n) })
    get().recompute()
  },
  setToCall: (n) => {
    set({ toCall: Math.max(0, n) })
    get().recompute()
  },
  setHeroStack: (n) => {
    set({ heroStack: Math.max(0, n) })
    get().recompute()
  },
  setPosition: (p) => {
    set({ position: p })
    get().recompute()
  },
  setVillainPosition: (p) => {
    set({ villainPosition: p })
    get().recompute()
  },
  setActionLine: (a) => {
    set({ actionLine: a })
    get().recompute()
  },
  setPlayersLeft: (n) => {
    set({ playersLeft: Math.min(9, Math.max(2, n)) })
    get().recompute()
  },
  setPicking: (p) => set({ picking: p }),
  setScreenActive: (v) => set({ screenActive: v }),

  toggleCard: (card) => {
    const { hero, board, picking } = get()
    const usedElsewhere =
      (picking === 'hero' && board.includes(card)) ||
      (picking === 'board' && hero.includes(card))
    if (usedElsewhere) return

    if (picking === 'hero') {
      if (hero.includes(card)) {
        set({ hero: hero.filter((c) => c !== card) })
      } else if (hero.length < 2) {
        const next = [...hero, card]
        set({ hero: next, picking: next.length === 2 ? 'board' : 'hero' })
      }
    } else if (picking === 'board') {
      if (board.includes(card)) {
        set({ board: board.filter((c) => c !== card) })
      } else if (board.length < 5) {
        set({ board: [...board, card] })
      }
    }
    get().recompute()
  },

  clearHero: () => {
    set({ hero: [], picking: 'hero' })
    get().recompute()
  },
  clearBoard: () => {
    set({ board: [] })
    get().recompute()
  },
  resetHand: () => {
    set({
      hero: [],
      board: [],
      toCall: 0,
      pot: 100,
      actionLine: 'unopened',
      picking: 'hero',
    })
    get().recompute()
  },
  recompute: () => scheduleSolve(get, set),
}))

useCoachStore.getState().recompute()

export { POSITIONS }
