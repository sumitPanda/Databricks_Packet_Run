# Pick the AI (prototype)

A peppy card game: for each problem, pick the kind of AI that fits, then the Databricks feature to deliver it. 46 cards (10 concept), with Practice (choose a deck), Rush and Daily Ten modes. Cloud-neutral. Content checked against Databricks docs on 2026-11-28.

## Play
Double-click `index.html`. Keys `1`–`4` pick a card; the reveal's button moves on.

Deep links: `?card=fraud&picks=llm,serve&instant=1` plays one card, `?autoplay=best&instant=1` plays a whole run, and `?seed=abc` fixes the deal.

## Test
```bash
node --test tests/
```
Checks that every card has exactly one best answer per round, that every option has a reason, kind and icon, and that every product points to a dated source. It also checks that legacy and end-of-life products are never the best answer, the deal order is deterministic, and the scoring is right.

## Files
| File | What it holds |
| ---- | ------------- |
| `data.js` | Cards, kinds, name registry (current and former names, status) and source registry (URL, `last_checked`) |
| `engine.js` | Pure rules: deal, option order, scoring, streaks, stars, staleness after 90 days |
| `game.js` | Screens and motion: deal-in, 3D tilt, fly-to-tray, flip and stamp, confetti, shake |
| `icons.js` | 64×64 sticker icons |
| `styles.css` | Peppy card table style |
