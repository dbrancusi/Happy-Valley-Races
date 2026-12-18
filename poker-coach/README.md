# Feltline — GTO Poker Coach

Practice coaching app for Texas Hold’em. Share your screen (or a study video), enter the spot, and get a **CFR+ mixed strategy** with bet sizes, EVs, and a full **How it thinks** trace.

## Features

- **Live table watch** via browser screen share
- **Fast card picker** for hero + board
- **Spot controls**: pot, to-call, stack, seats, action line, players left
- **CFR+ solver** on equity buckets + discrete bet sizes (single-street tree)
- **How it thinks**: range build → buckets → equity matrix → betting tree → CFR+ mix / villain response

## Important

Built as a **learning tool**. Abstraction is intentional and transparent (not a full multi-street commercial solver). Many real-money sites prohibit live assistance; use this for practice, review, and study.

## Develop

```bash
npm install
npm run dev
```

```bash
npm run build
```
