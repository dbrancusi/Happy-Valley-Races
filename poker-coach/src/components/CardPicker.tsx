import type { Card } from '../engine/cards'
import { RANKS, SUITS } from '../engine/cards'
import { PlayingCard } from './PlayingCard'
import { useCoachStore } from '../store'

export function CardPicker() {
  const hero = useCoachStore((s) => s.hero)
  const board = useCoachStore((s) => s.board)
  const picking = useCoachStore((s) => s.picking)
  const toggleCard = useCoachStore((s) => s.toggleCard)
  const setPicking = useCoachStore((s) => s.setPicking)
  const clearHero = useCoachStore((s) => s.clearHero)
  const clearBoard = useCoachStore((s) => s.clearBoard)

  const used = new Set<Card>([...hero, ...board])

  return (
    <section className="panel picker-panel">
      <div className="panel-head">
        <h2>Cards</h2>
        <div className="seg">
          <button
            type="button"
            className={picking === 'hero' ? 'on' : ''}
            onClick={() => setPicking('hero')}
          >
            Hero ({hero.length}/2)
          </button>
          <button
            type="button"
            className={picking === 'board' ? 'on' : ''}
            onClick={() => setPicking('board')}
          >
            Board ({board.length}/5)
          </button>
        </div>
      </div>

      <div className="slot-row">
        <div>
          <span className="slot-label">Hero</span>
          <div className="card-row">
            <PlayingCard card={hero[0]} size="lg" />
            <PlayingCard card={hero[1]} size="lg" />
          </div>
          <button type="button" className="linkish" onClick={clearHero}>
            Clear
          </button>
        </div>
        <div>
          <span className="slot-label">Board</span>
          <div className="card-row">
            {[0, 1, 2, 3, 4].map((i) => (
              <PlayingCard key={i} card={board[i]} size="md" />
            ))}
          </div>
          <button type="button" className="linkish" onClick={clearBoard}>
            Clear
          </button>
        </div>
      </div>

      <div className="deck-grid" role="group" aria-label="Card selector">
        {SUITS.map((suit) => (
          <div key={suit} className="suit-col">
            {RANKS.map((rank) => {
              const card = `${rank}${suit}` as Card
              const selected = hero.includes(card) || board.includes(card)
              const dimmed = used.has(card) && !selected
              return (
                <PlayingCard
                  key={card}
                  card={card}
                  size="sm"
                  selected={selected}
                  dimmed={dimmed}
                  onClick={() => toggleCard(card)}
                />
              )
            })}
          </div>
        ))}
      </div>
    </section>
  )
}
