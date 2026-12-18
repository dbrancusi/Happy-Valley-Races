export type Suit = 's' | 'h' | 'd' | 'c'
export type Rank =
  | 'A'
  | 'K'
  | 'Q'
  | 'J'
  | 'T'
  | '9'
  | '8'
  | '7'
  | '6'
  | '5'
  | '4'
  | '3'
  | '2'

export type Card = `${Rank}${Suit}`

export const RANKS: Rank[] = [
  'A',
  'K',
  'Q',
  'J',
  'T',
  '9',
  '8',
  '7',
  '6',
  '5',
  '4',
  '3',
  '2',
]

export const SUITS: Suit[] = ['s', 'h', 'd', 'c']

export const RANK_VALUE: Record<Rank, number> = {
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  T: 10,
  J: 11,
  Q: 12,
  K: 13,
  A: 14,
}

export const SUIT_SYMBOL: Record<Suit, string> = {
  s: '♠',
  h: '♥',
  d: '♦',
  c: '♣',
}

export const SUIT_COLOR: Record<Suit, 'red' | 'black'> = {
  s: 'black',
  h: 'red',
  d: 'red',
  c: 'black',
}

export function allCards(): Card[] {
  const deck: Card[] = []
  for (const r of RANKS) {
    for (const s of SUITS) {
      deck.push(`${r}${s}`)
    }
  }
  return deck
}

export function parseCard(raw: string): Card | null {
  const t = raw.trim().toUpperCase().replace('10', 'T')
  if (t.length < 2) return null
  const rank = t[0] as Rank
  const suit = t[1].toLowerCase() as Suit
  if (!RANKS.includes(rank) || !SUITS.includes(suit)) return null
  return `${rank}${suit}`
}

export function cardLabel(card: Card): string {
  return `${card[0]}${SUIT_SYMBOL[card[1] as Suit]}`
}

export function isSameCard(a: Card, b: Card): boolean {
  return a === b
}

export type Position =
  | 'UTG'
  | 'UTG+1'
  | 'MP'
  | 'HJ'
  | 'CO'
  | 'BTN'
  | 'SB'
  | 'BB'

export const POSITIONS: Position[] = [
  'UTG',
  'UTG+1',
  'MP',
  'HJ',
  'CO',
  'BTN',
  'SB',
  'BB',
]

export type Street = 'preflop' | 'flop' | 'turn' | 'river'

export function streetFromBoard(board: Card[]): Street {
  if (board.length >= 5) return 'river'
  if (board.length === 4) return 'turn'
  if (board.length === 3) return 'flop'
  return 'preflop'
}
