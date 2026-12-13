# Databricks games (site)

This folder is the website. Its contents map one-to-one onto the GitHub Pages repository root.

| Path | What it is |
| ---- | ---------- |
| `index.html` | The hub. It lists every game from `games.js`. |
| `games.js` | The game registry: one entry per game. |
| `packet-run/` | Packet Run, about networking |
| `pick-the-ai/` | Pick the AI, about choosing the kind of AI and the feature |
| `agent-forge/` | Agent Forge, about building agents safely |
| `.nojekyll` | Tells GitHub Pages to serve the files as they are |

## Add a game
1. Make a folder here with its own `index.html`, for example `my-game/`.
2. Add one entry to `games.js`.
3. Link back to the hub from the game with `../index.html`.

Each game is self-contained (plain HTML, CSS and JS, no build step), so it also works when you double-click it.

## Test
```bash
cd packet-run && node --test tests/
cd pick-the-ai && node --test tests/
cd agent-forge && node --test tests/
```

## Publish
Copy this folder's contents into the GitHub repository root, commit and push. Pages serves `index.html` as the home page, so Packet Run moves to `/packet-run/`.

Plans, reviews and screenshots live in `../docs/`, outside the website.
