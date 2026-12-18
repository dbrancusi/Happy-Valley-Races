# Feltline — GTO Poker Coach

Practice coaching app for Texas Hold’em. Share your screen (or a study video), enter the spot, and get fold / call / raise guidance with bet-size suggestions and estimated villain ranges.

## Features

- **Live table watch** via browser screen share
- **Fast card picker** for hero + board
- **Spot controls**: pot, to-call, stack, seats, action line, players left
- **Coach panel**: recommended action, confidence, equity vs range, bet sizes, top villain combos

## Important

Built as a **learning tool**. Heuristic GTO-style advice (charts + Monte Carlo equity vs assumed ranges) — not a full solver. Many real-money sites prohibit live assistance; use this for practice, review, and study.

## Develop

```bash
npm install
npm run dev
```

```bash
npm run build
```
