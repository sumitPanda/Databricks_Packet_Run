/*
 * Game registry for the hub page. To add a game:
 *   1. Put it in its own folder next to this file (e.g. ./my-game/index.html).
 *   2. Add one entry below. The hub page picks it up automatically.
 *
 * Fields: id, title, path (folder/index.html), tagline (one line), about (2 sentences),
 *         theme (track label), icon (one emoji), colour (band colour), status ("new" | "beta" | "" ), order.
 */
window.GAMES = [
  {
    id: "packet-run", order: 1, title: "Packet Run", path: "packet-run/index.html",
    theme: "How requests reach things", icon: "🌐", colour: "#3d8bff", status: "",
    tagline: "Networking, one gate at a time",
    about: "Follow one request through DNS, routes, private endpoints, firewalls and Unity Catalog. Find where it stops, and the real cause.",
  },
  {
    id: "pick-the-ai", order: 2, title: "Pick the AI", path: "pick-the-ai/index.html",
    theme: "What to choose", icon: "🃏", colour: "#ffc93c", status: "new",
    tagline: "Quick card rounds",
    about: "Classic ML, an AI Function, retrieval, text-to-SQL, an agent, or no AI at all. Then the Databricks feature to deliver it.",
  },
  {
    id: "agent-forge", order: 3, title: "Agent Forge", path: "agent-forge/index.html",
    theme: "How to assemble it safely", icon: "⚒️", colour: "#8e5cf0", status: "new",
    tagline: "Build an agent from cards",
    about: "Place component cards, run real test requests through your agent, and fix what breaks: identity, freshness, guardrails, limits, release.",
  },
];
