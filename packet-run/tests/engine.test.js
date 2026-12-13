// Run: node --test tests/   (from the slice folder)
// Data-driven: every scenario's expected result is checked, plus integrity of the data.
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const DATA = require("../data.js");
const ICONS = require("../icons.js");
const { createEngine } = require("../engine.js");

const engine = createEngine(DATA);
const PATHS = Object.values(DATA.PATHS);

test("every path passes from its default (all working) state", () => {
  for (const p of PATHS) {
    const r = engine.evaluate(p.id, {});
    assert.equal(r.ok, true, `${p.id}: stopped at ${r.stopped_at} (${r.reason})`);
    assert.deepEqual(r.warnings, [], `${p.id} default has warnings`);
  }
});

for (const sc of DATA.SCENARIOS) {
  test(`${sc.id} ${sc.title}`, () => {
    const r = engine.evaluate(sc.path, sc.state);
    assert.equal(r.stopped_at, sc.expect.stopped_at, `${sc.id} stopped_at (${r.reason})`);
    assert.equal(r.root_cause, sc.expect.root_cause, `${sc.id} root_cause`);
    assert.deepEqual(r.warnings.map((w) => w.id).sort(), [...sc.expect.warnings].sort(), `${sc.id} warnings`);
    if (r.stopped_at && r.stopped_at !== "applicability") {
      assert.ok(r.reason && r.reason.length > 10, `${sc.id} has a reason`);
      assert.ok(r.fix && r.fix.length > 10, `${sc.id} has a fix`);
    }
  });
}

test("every path has at least 3 scenarios", () => {
  for (const p of PATHS) {
    const n = DATA.SCENARIOS.filter((s) => s.path === p.id).length;
    assert.ok(n >= 3, `${p.id} has ${n}`);
  }
});

test("scenario ids are unique and states use known controls and values", () => {
  const ids = new Set();
  for (const sc of DATA.SCENARIOS) {
    assert.ok(!ids.has(sc.id), `duplicate ${sc.id}`); ids.add(sc.id);
    const p = DATA.PATHS[sc.path];
    assert.ok(p, sc.id);
    for (const [k, v] of Object.entries(sc.state)) {
      const c = p.controls.find((x) => x.id === k);
      assert.ok(c, `${sc.id}: unknown control ${k}`);
      if (c.type === "select") assert.ok(c.options.some((o) => o.value === v), `${sc.id}: ${k}=${v}`);
      else assert.equal(typeof v, "boolean", `${sc.id}: ${k}`);
    }
  }
});

test("gates: known types and icons, unique ids, rule keys exist, roots exist", () => {
  const vias = new Set(Object.keys(DATA.VIAS));
  for (const p of PATHS) {
    const controlIds = new Set(p.controls.map((c) => c.id));
    const gateIds = new Set(p.gates.map((g) => g.id));
    assert.equal(gateIds.size, p.gates.length, `${p.id} duplicate gate ids`);
    assert.ok(ICONS[p.initiator.icon] && ICONS[p.destination.icon], `${p.id} endpoint icons`);
    for (const c of p.controls) assert.ok(c.id in p.defaults, `${p.id}: no default for ${c.id}`);
    const checkCond = (cond, where) => {
      for (const k of Object.keys(cond || {})) {
        if (k.startsWith("@")) continue;
        assert.ok(controlIds.has(k), `${where}: unknown key ${k}`);
      }
    };
    (p.derive || []).forEach((d, i) => { checkCond(d.if, `${p.id} derive ${i}`);
      if (d.set.path) assert.ok(vias.has(d.set.path), `${p.id} derive via ${d.set.path}`); });
    (p.applicability || []).forEach((a) => checkCond(a.if, `${p.id} applicability`));
    (p.warnings || []).forEach((w) => checkCond(w.if, `${p.id} warning ${w.id}`));
    p.controls.forEach((c) => checkCond(c.showIf, `${p.id} showIf ${c.id}`));
    for (const g of p.gates) {
      assert.ok(DATA.GATE_TYPES[g.type], `${g.id}: type ${g.type}`);
      assert.ok(ICONS[g.icon], `${g.id}: icon ${g.icon}`);
      if (g.via && !g.via.startsWith("@")) assert.ok(vias.has(g.via), `${g.id}: via ${g.via}`);
      for (const r of [...(g.na || []), ...(g.rules || [])]) {
        checkCond(r.if, g.id);
        if (r.root) assert.ok(gateIds.has(r.root), `${g.id}: root ${r.root}`);
        if (r.set && r.set.path) assert.ok(vias.has(r.set.path), `${g.id}: via ${r.set.path}`);
        assert.ok(r.note !== undefined, `${g.id}: rule without note`);
      }
    }
    (p.refs || []).forEach((r) => assert.ok(DATA.REFS[r], `${p.id}: ref ${r}`));
    assert.ok(DATA.GROUPS.includes(p.group), `${p.id}: group ${p.group}`);
  }
});

test("every glossary link resolves", () => {
  const text = JSON.stringify(DATA);
  for (const m of text.matchAll(/\[\[([a-z_]+)/g)) assert.ok(DATA.GLOSSARY[m[1]], m[1]);
});

test("engine: condition operators", () => {
  const { matches } = engine;
  assert.equal(matches({ a: 1 }, { a: 1 }, {}), true);
  assert.equal(matches({ a: [1, 2] }, { a: 2 }, {}), true);
  assert.equal(matches({ a: { not: 1 } }, { a: 1 }, {}), false);
  assert.equal(matches({ a: { not: [1, 2] } }, { a: 3 }, {}), true);
  assert.equal(matches({ "@x": true }, {}, { x: true }), true);
  assert.equal(matches(null, {}, {}), true);
});

test("dependent toggles are forced off when their parent is off", () => {
  const s = engine.effectiveState("P01", { fe_pe: false, dns_linked: true });
  assert.equal(s.dns_linked, false);
});

test("coverage: every gate type except applicability is the stop point of some scenario", () => {
  const stoppedTypes = new Set();
  for (const sc of DATA.SCENARIOS) {
    const r = engine.evaluate(sc.path, sc.state);
    if (r.stopped_at && r.stopped_at !== "applicability") stoppedTypes.add(r.steps.find((s) => s.id === r.stopped_at).type);
  }
  for (const t of Object.keys(DATA.GATE_TYPES)) if (t !== "applicability") assert.ok(stoppedTypes.has(t), `no scenario stops at ${t}`);
});
