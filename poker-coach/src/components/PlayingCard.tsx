import type { Card } from '../engine/cards'
import { SUIT_COLOR, SUIT_SYMBOL } from '../engine/cards'

type Props = {
  card?: Card | null
  selected?: boolean
  dimmed?: boolean
  onClick?: () => void
  size?: 'sm' | 'md' | 'lg'
}

export function PlayingCard({
  card,
  selected,
  dimmed,
  onClick,
  size = 'md',
}: Props) {
  const dims =
    size === 'lg' ? 'w-16 h-24 text-xl' : size === 'sm' ? 'w-9 h-12 text-xs' : 'w-12 h-[4.25rem] text-sm'

  if (!card) {
    return (
      <div
        className={`playing-card empty ${dims}`}
        aria-hidden
      />
    )
  }

  const rank = card[0] === 'T' ? '10' : card[0]
  const suit = card[1] as 's' | 'h' | 'd' | 'c'
  const color = SUIT_COLOR[suit]

  return (
    <button
      type="button"
      className={`playing-card ${dims} ${color} ${selected ? 'selected' : ''} ${dimmed ? 'dimmed' : ''}`}
      onClick={onClick}
      aria-pressed={selected}
      aria-label={`${rank}${SUIT_SYMBOL[suit]}`}
    >
      <span className="rank">{rank}</span>
      <span className="suit">{SUIT_SYMBOL[suit]}</span>
    </button>
  )
}
