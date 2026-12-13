# Agent Forge

Build an AI agent from component cards, then run real test requests through it. Every failure shows what the user saw, the real cause and the fix. 17 missions (0–15 plus a Boss), about 60 cards, failures F00–F35. Cloud-neutral, checked against Databricks docs on 2026-11-28.

## Play
Double-click `index.html`. Pick a mission, pick a slot, then click cards to place them. Predict which test fails first, then press **Run the tests**.

Deep links: `?mission=4&build=model-small_llm,knowledge-ai_search_sync&run=1&instant=1`. **Copy build link** makes one for you.

## Test
```bash
node --test tests/
```
For every mission, the tests check:
- every accepted (minimal) build earns 3 stars;
- an empty build fails;
- every failure the mission teaches can be reached by swapping or removing one card;
- every rule uses known flags and has a symptom, a cause and a fix.

## How it works
| File | What it holds |
| ---- | ------------- |
| `data.js` | Slots, gate types, components (with the flags they provide), the name and source registries, and the failure catalogue |
| `missions_core.js`, `missions_a/b/c.js` | Missions: brief, visible slots, budget and speed caps, tests with ordered gates, accepted builds, hints |
| `engine.js` | Pure: build plus mission in; per-test results, dials and stars out (same rule format as Packet Run) |
| `game.js` | Map, board, tray, animated test lanes, dials, debrief |

Stars: ★ every test passes; ★★ also within the budget and speed caps, with no safety failures; ★★★ the build matches a minimal accepted set exactly.
