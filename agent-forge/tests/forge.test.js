// Run: node --test tests/   (from the agent-forge folder)
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const DATA = require("../data.js");
for (const f of ["missions_core.js", "missions_a.js", "missions_b.js", "missions_c.js"]) {
  try { require("../" + f); } catch (e) { if (e.code !== "MODULE_NOT_FOUND") throw e; }
}
const ICONS = require("../icons.js");
const { createForge } = require("../engine.js");
const F = createForge(DATA);
const SLOT_IDS = DATA.SLOTS.map((s) => s.id);
const STATUSES = ["GA", "Preview", "Beta", "Legacy", "End of life", "Current"];

/* Build a build object from a flat list of card ids. */
function buildOf(ids) {
  const b = {};
  ids.forEach((id) => {
    const c = F.comp(id), slot = DATA.SLOTS.find((s) => s.id === c.slot);
    if ((slot.max || 1) > 1) (b[c.slot] = b[c.slot] || []).push(id); else b[c.slot] = id;
  });
  return b;
}
const allFlags = new Set(Object.values(DATA.COMPONENTS).flatMap((c) => c.provides));

test("catalogue: components, names, sources, failures are consistent", () => {
  for (const c of Object.values(DATA.COMPONENTS)) {
    assert.ok(SLOT_IDS.includes(c.slot), `${c.id} slot`);
    assert.ok(c.cost >= 0 && c.cost <= 3 && c.latency >= 0 && c.latency <= 3, `${c.id} cost/latency`);
    if (c.name) assert.ok(DATA.NAMES[c.name], `${c.id} name ${c.name}`);
  }
  for (const [id, n] of Object.entries(DATA.NAMES)) {
    assert.ok(STATUSES.includes(n.status), `${id} status`);
    const s = DATA.SOURCES[n.source];
    assert.ok(s && /^https:\/\//.test(s.url) && /^\d{4}-\d{2}-\d{2}$/.test(s.last_checked), `${id} source`);
  }
  for (const [id, f] of Object.entries(DATA.FAILURES)) {
    assert.ok(f.title && f.cause && f.fix, id);
    if (f.source) assert.ok(DATA.SOURCES[f.source], `${id} source`);
  }
  for (const s of DATA.SLOTS) assert.ok(ICONS[s.icon], `icon ${s.icon}`);
});

test("missions: ids unique and sorted ids exist", () => {
  const ids = DATA.MISSIONS.map((m) => m.id);
  assert.equal(new Set(ids).size, ids.length);
});

for (const m of DATA.MISSIONS) {
  test(`mission ${m.id}: well formed`, () => {
    assert.ok(m.title && m.brief && m.persona && m.hints.length === 3, "basics");
    assert.ok(ICONS[m.persona.icon], `persona icon ${m.persona.icon}`);
    m.slots.forEach((s) => assert.ok(SLOT_IDS.includes(s), `slot ${s}`));
    assert.ok(m.tests.length >= 2, "at least 2 tests");
    const gateIds = new Set();
    const check = (g) => {
      assert.ok(DATA.GATE_TYPES[g.type], `${g.id} type`);
      assert.ok(!gateIds.has(g.id), `duplicate gate ${g.id}`); gateIds.add(g.id);
      for (const r of [...(g.na || []), ...(g.rules || [])]) {
        for (const k of Object.keys(r.if || {})) {
          const known = allFlags.has(k) || (m.context || []).includes(k) || k.startsWith("c_") && DATA.COMPONENTS[k.slice(2)] || k.startsWith("s_") && SLOT_IDS.includes(k.slice(2));
          assert.ok(known, `${g.id}: unknown flag ${k}`);
        }
        if (r.fail) assert.ok(r.symptom && r.cause && r.fix, `${g.id}: fail rule needs symptom/cause/fix`);
        if (r.failure) assert.ok(DATA.FAILURES[r.failure], `${g.id}: failure ${r.failure}`);
      }
    };
    (m.setup || []).forEach(check);
    m.tests.forEach((t) => { assert.ok(["quality", "safety", "cost"].includes(t.category), `${t.id} category`); t.gates.forEach(check); });
    (m.teaches || []).forEach((f) => assert.ok(DATA.FAILURES[f], `teaches ${f}`));
  });

  test(`mission ${m.id}: every accepted build earns 3 stars`, () => {
    assert.ok(m.accepted.length >= 1);
    for (const set of m.accepted) {
      const b = buildOf(set);
      assert.deepEqual(F.check(m, b), [], `build fits: ${set}`);
      const r = F.run(m.id, b);
      const failed = r.tests.filter((t) => !t.pass).map((t) => t.id + " at " + t.stopped_at);
      assert.equal(r.stars, 3, `${set.join("+")}: stars ${r.stars}; failed ${failed}; cost ${r.cost}/${m.budget}; latency ${r.latency}/${m.latency}`);
    }
  });

  test(`mission ${m.id}: an empty build fails at least one test`, () => {
    const r = F.run(m.id, {});
    assert.ok(r.tests.some((t) => !t.pass) || !r.setup.pass);
  });

  test(`mission ${m.id}: every failure it teaches is reachable`, () => {
    // Try every single-card swap away from the first accepted build, plus removals, and collect the failures hit.
    const seen = new Set();
    const base = m.accepted[0];
    const variants = [base, []];
    base.forEach((id, i) => variants.push(base.filter((_, j) => j !== i)));
    for (const slot of m.slots) {
      for (const c of Object.values(DATA.COMPONENTS).filter((x) => x.slot === slot)) {
        const keep = base.filter((id) => F.comp(id).slot !== slot);
        variants.push(keep.concat([c.id]));
        variants.push(base.filter((id) => F.comp(id).slot !== slot || id !== c.id).concat(base.includes(c.id) ? [] : [c.id]));
      }
    }
    for (const v of variants) {
      const b = buildOf(v);
      if (F.check(m, b).length) continue;
      const r = F.run(m.id, b);
      if (!r.setup.pass && r.setup.failure) seen.add(r.setup.failure);
      r.tests.forEach((t) => { if (t.failure) seen.add(t.failure); });
    }
    for (const f of m.teaches || []) assert.ok(seen.has(f), `mission ${m.id} can't reach ${f}`);
  });
}

test("engine: encode/decode round trip and capacity checks", () => {
  const b = buildOf(["small_llm", "ai_search_sync", "genie_agent", "user_auth"]);
  assert.deepEqual(F.decode(F.encode(b)), b);
  const m4 = F.mission(4);
  assert.ok(F.check(m4, { knowledge: ["ai_search_sync", "genie_agent", "csv_index"] }).length > 0);
  assert.ok(F.check(m4, { budget: "usage_policy" }).length > 0, "slot not in mission");
});

test("mission 4: classic symptom-vs-cause cases", () => {
  const good = ["small_llm", "ai_search_sync", "genie_agent", "user_auth", "ug_sensitive", "iter_limit"];
  const swap = (from, to) => good.map((x) => (x === from ? to : x));
  let r = F.run(4, buildOf(swap("user_auth", "app_auth")));
  let t3 = r.tests.find((t) => t.id === "T3");
  assert.equal(t3.pass, false); assert.equal(t3.failure, "F04");
  r = F.run(4, buildOf(swap("ai_search_sync", "ai_search_direct")));
  assert.equal(r.tests.find((t) => t.id === "T5").failure, "F01");
  r = F.run(4, buildOf(swap("genie_agent", "csv_index")));
  assert.equal(r.tests.find((t) => t.id === "T2").failure, "F09");
  r = F.run(4, buildOf(good.concat(["email_tool"])));
  assert.equal(r.tests.find((t) => t.id === "T4").failure, "F29");
  r = F.run(4, buildOf(swap("small_llm", "large_llm")));
  assert.equal(r.stars, 1, "large model passes tests but busts the budget");
});
