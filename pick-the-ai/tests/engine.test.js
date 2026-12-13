// Run: node --test tests/   (from the pick-the-ai folder)
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const DATA = require("../data.js");
// Extra card packs extend DATA in place (same object via require cache).
for (const f of ["cards_a.js", "cards_b.js"]) { try { require("../" + f); } catch (e) { if (e.code !== "MODULE_NOT_FOUND") throw e; } }
const ICONS = require("../icons.js");
const { createEngine } = require("../engine.js");
const E = createEngine(DATA);
const TAGS = ["best", "works", "wrong", "unsafe"];

for (const c of DATA.CARDS) {
  test(`card ${c.id}: well formed`, () => {
    assert.ok(c.problem.length > 10 && c.watch.length > 10);
    assert.ok([0, 1, 2, 3].includes(c.tier));
    assert.ok(c.rounds.length >= 1 && c.rounds.length <= 2);
    for (const [i, r] of c.rounds.entries()) {
      assert.equal(r.options.length, 4, `${c.id} r${i} has 4 options`);
      assert.equal(r.options.filter((o) => o.tag === "best").length, 1, `${c.id} r${i} exactly one best`);
      const ids = new Set();
      for (const o of r.options) {
        assert.ok(!ids.has(o.id), `${c.id} duplicate option ${o.id}`); ids.add(o.id);
        assert.ok(TAGS.includes(o.tag), `${c.id}.${o.id} tag`);
        assert.ok(o.why && o.why.length > 15, `${c.id}.${o.id} has a why`);
        assert.ok(DATA.KINDS[o.kind], `${c.id}.${o.id} kind ${o.kind}`);
        assert.ok(ICONS[DATA.KINDS[o.kind].icon], `${c.id}.${o.id} icon`);
        if (o.product) assert.ok(DATA.NAMES[o.product], `${c.id}.${o.id} product ${o.product}`);
      }
    }
  });
}

test("every name points at a source with a URL and last_checked date", () => {
  for (const [id, n] of Object.entries(DATA.NAMES)) {
    const s = DATA.SOURCES[n.source];
    assert.ok(s, `${id} source`);
    assert.match(s.url, /^https:\/\//);
    assert.match(s.last_checked, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(["GA", "Preview", "Beta", "Legacy", "End of life", "Current"].includes(n.status), `${id} status`);
  }
});

test("a legacy or end-of-life product is never the best answer", () => {
  for (const c of DATA.CARDS) for (const r of c.rounds) for (const o of r.options) {
    if (o.tag === "best" && o.product) assert.ok(!["Legacy", "End of life"].includes(DATA.NAMES[o.product].status), `${c.id}.${o.id}`);
  }
});

test("deal is deterministic, includes every card once, concept cards first", () => {
  const a = E.deal("2026-11-28"), b = E.deal("2026-11-28");
  assert.deepEqual(a, b);
  assert.equal(new Set(a).size, DATA.CARDS.length);
  assert.equal(E.card(a[0]).tier, 0);
  assert.notDeepEqual(E.deal("x"), E.deal("y"));
});

test("option order is a permutation and seeded", () => {
  const o = E.optionOrder("s", "fraud", 0);
  assert.deepEqual([...o].sort(), DATA.CARDS[0].rounds[0].options.map((x) => x.id).sort());
  assert.deepEqual(o, E.optionOrder("s", "fraud", 0));
});

test("scoring: perfect card, streak bonus, no-AI bonus, unsafe flag", () => {
  let r = E.scoreCard("fraud", ["ml", "serve"], 0);
  assert.equal(r.points, 6); assert.equal(r.perfect, true); assert.equal(r.streak, 1);
  r = E.scoreCard("emails", ["fn", "classify"], 1);
  assert.equal(r.streakBonus, 1); assert.equal(r.points, 7);
  r = E.scoreCard("invoices", ["doc", "extract"], 2);
  assert.equal(r.streakBonus, 2);
  r = E.scoreCard("march", ["sql"], 0);
  assert.equal(r.noAiBonus, 2); assert.equal(r.points, 5);
  r = E.scoreCard("territory", ["shared", "userauth"], 4);
  assert.equal(r.unsafe, true); assert.equal(r.streak, 0); assert.equal(r.points, 3);
});

test("stars use base points only", () => {
  const ids = E.deal("s");
  const best = ids.map((id) => E.scoreCard(id, E.card(id).rounds.map((r) => r.options.find((o) => o.tag === "best").id), 0));
  assert.equal(E.stars(best), 3);
  const worst = ids.map((id) => E.scoreCard(id, E.card(id).rounds.map((r) => r.options.find((o) => o.tag !== "best" && o.tag !== "works").id), 9));
  assert.equal(E.stars(worst), 0);
});

test("staleness after 90 days", () => {
  assert.equal(E.isStale("ai_functions", "2026-12-01"), false);
  assert.equal(E.isStale("ai_functions", "2027-03-30"), true);
});

test("card ids are unique across all packs", () => {
  const ids = DATA.CARDS.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("decks: mixed 10 opens with concept cards, single-tier decks stay in tier", () => {
  const run = E.deal("day", 10, "mixed");
  assert.equal(run.length, Math.min(10, DATA.CARDS.length));
  assert.equal(new Set(run).size, run.length);
  assert.equal(E.card(run[0]).tier, 0);
  for (const id of E.deal("x", 10, "concepts")) assert.equal(E.card(id).tier, 0);
  for (const id of E.deal("x", 10, "core")) assert.ok([1, 2].includes(E.card(id).tier));
  assert.deepEqual(E.deal("same", 10, "mixed"), E.deal("same", 10, "mixed"));
});

test("rush: timeouts score zero and break the streak; speed bonus only for fast perfect cards", () => {
  const r = E.scoreCard("fraud", ["ml", null], 3);
  assert.equal(r.timedOut, true); assert.equal(r.streak, 0); assert.equal(r.base, 3);
  const p = E.scoreCard("fraud", ["ml", "serve"], 0);
  assert.equal(E.speedBonus(p, 10000), 1);
  assert.equal(E.speedBonus(p, 20000), 0);
  assert.equal(E.rushSeconds("march"), 15);
});
