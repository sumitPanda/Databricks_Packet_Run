# Packet Run (v0.2)

An interactive trace of Azure Databricks network paths for junior engineers. Pick a path and a scenario, predict where the request stops, then send the packet. Covers all 16 paths in `../Databricks_Networking_360_Component_Plan.md`, with 70 scenarios, classic and serverless.

## Open
Double-click `index.html`. No server or build is needed. The IBM Plex Sans font loads from Google Fonts, with a system font as fallback when offline.

Deep links: `index.html?scenario=P05c&run=1&speed=0&theme=dark`. Also `?path=P10` and `&predict=stop:P05.g6`.

## Test
```bash
node --test tests/
```
Checks every scenario's expected stop and root cause, that every path passes in its default state, and data integrity: control keys, roots, icons, glossary links and references.

## How the data works
All behaviour lives in `data.js`, so adding a path or scenario is a data change only.

| Piece | What it is |
| ----- | ---------- |
| Gate | `{ id, type, label, icon, via?, na?, rules, pass }`. Rules are checked in order and the first match wins: `{ if, fail?, note, reason, fix, root?, set? }`. |
| Condition | `{ key: value }`. Use `"@key"` for a computed flag, an array for "any of", and `{ not: v }` to negate. |
| `derive` | Computed flags per path, for example `canPrivate`. |
| `via` | What the road segment into a gate travels over: internet, private, backbone, hybrid, internal or vnet. |
| Scenario | `{ id, title, brief, state, expect: { stopped_at, root_cause, warnings } }`. |

## Files
| File | What it holds |
| ---- | ------------- |
| `data.js` | Paths, gates, rules, controls, scenarios, glossary and references. The Python build will generate this later. |
| `engine.js` | Generic, pure rule evaluation: state in, result out. |
| `ui.js` | Path picker, scenario chips, isometric trace, settings, debrief and glossary. |
| `icons.js` | Line icons. |
| `styles.css` | Colours by gate family, light and dark themes. |
| `tests/engine.test.js` | The data-driven test suite. |

## Accuracy
Paths whose claims couldn't be fully confirmed in the docs show a "Check before relying on this" note in the app. Claims were checked against Microsoft Learn on 2026-11-28.
