import { create } from 'zustand'
import type { Card, Position } from './engine/cards'
import { POSITIONS } from './engine/cards'
import type { ActionLine, CoachAdvice } from './engine/gtoAdvice'
import { advise } from './engine/gtoAdvice'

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
  screenActive: boolean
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
  screenActive: false,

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
  recompute: () => {
    const s = get()
    const advice = advise({
      hero: s.hero,
      board: s.board,
      pot: s.pot,
      toCall: s.toCall,
      heroStack: s.heroStack,
      position: s.position,
      villainPosition: s.villainPosition,
      actionLine: s.actionLine,
      playersLeft: s.playersLeft,
    })
    set({ advice })
  },
}))

// initial advice
useCoachStore.getState().recompute()

export { POSITIONS }
