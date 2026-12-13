/*
 * Agent Forge engine: pure (mission + build in, results out). No DOM.
 *
 * A build maps slot id -> card id (or an array of card ids for multi slots).
 * Flags: every flag named anywhere starts false; mission.context flags and each placed card's
 * `provides` set flags true; each placed card also sets `c_<cardId>` true.
 *
 * Gates (setup gates and per-test gates) use Packet Run's rule format:
 *   { id, type, label, na?: [{ if, note }], rules: [{ if, fail?, note, symptom?, cause?, fix?, failure?, root?, spread? }], pass: { note, spread? } }
 * A condition `if` is an object; every key must match: literal, array (any of) or { not: v }.
 */
(function (root) {
  "use strict";

  function valueMatches(actual, expected) {
    if (Array.isArray(expected)) return expected.indexOf(actual) >= 0;
    if (expected && typeof expected === "object" && "not" in expected) {
      return Array.isArray(expected.not) ? expected.not.indexOf(actual) < 0 : actual !== expected.not;
    }
    return actual === expected;
  }
  function matches(cond, s) {
    if (!cond) return true;
    return Object.keys(cond).every((k) => valueMatches(s[k], cond[k]));
  }
  function first(list, s) {
    for (let i = 0; i < (list || []).length; i++) if (matches(list[i].if, s)) return list[i];
    return null;
  }

  function createForge(DATA) {
    const comp = (id) => {
      const c = DATA.COMPONENTS[id];
      if (!c) throw new Error("Unknown component: " + id);
      return c;
    };
    const mission = (id) => {
      const m = DATA.MISSIONS.find((x) => String(x.id) === String(id));
      if (!m) throw new Error("Unknown mission: " + id);
      return m;
    };

    /* Placed card ids, in slot order. */
    function placed(build) {
      const out = [];
      Object.keys(build || {}).forEach((slot) => {
        const v = build[slot];
        (Array.isArray(v) ? v : v ? [v] : []).forEach((id) => out.push(id));
      });
      return out;
    }

    /* All flag names the data mentions, so "not provided" is an explicit false. */
    const ALL_FLAGS = (function () {
      const set = new Set();
      Object.values(DATA.COMPONENTS).forEach((c) => (c.provides || []).forEach((f) => set.add(f)));
      return set;
    })();

    function flags(m, build) {
      const s = {};
      ALL_FLAGS.forEach((f) => { s[f] = false; });
      Object.keys(DATA.COMPONENTS).forEach((id) => { s["c_" + id] = false; });
      (m.context || []).forEach((f) => { s[f] = true; });
      placed(build).forEach((id) => {
        s["c_" + id] = true;
        (comp(id).provides || []).forEach((f) => { s[f] = true; });
      });
      // Slot emptiness, for rules like { s_identity: false }.
      DATA.SLOTS.forEach((slot) => { s["s_" + slot.id] = placed({ x: build[slot.id] }).length > 0; });
      return s;
    }

    function runGates(gates, s) {
      const steps = [];
      let stop = null;
      gates.forEach((g) => {
        if (stop) { steps.push({ id: g.id, type: g.type, label: g.label, status: "skipped", note: "" }); return; }
        const n = first(g.na, s);
        if (n) { steps.push({ id: g.id, type: g.type, label: g.label, status: "na", note: n.note }); return; }
        const r = first(g.rules, s) || g.pass || { note: "" };
        const status = r.fail ? "fail" : "pass";
        steps.push({ id: g.id, type: g.type, label: g.label, status: status, note: r.note, spread: r.spread || null });
        if (r.fail) stop = { gate: g, rule: r };
      });
      if (!stop) return { pass: true, steps: steps, stopped_at: null, root_cause: null };
      return {
        pass: false, steps: steps, stopped_at: stop.gate.id, root_cause: stop.rule.root || stop.gate.id,
        symptom: stop.rule.symptom || stop.rule.note, cause: stop.rule.cause || "", fix: stop.rule.fix || "",
        failure: stop.rule.failure || null,
      };
    }

    /* Validate a build against the mission's visible slots and slot capacity. */
    function check(m, build) {
      const problems = [];
      Object.keys(build || {}).forEach((slotId) => {
        const slot = DATA.SLOTS.find((x) => x.id === slotId);
        const ids = placed({ x: build[slotId] });
        if (!slot) { problems.push("Unknown slot " + slotId); return; }
        if (ids.length && m.slots.indexOf(slotId) < 0) problems.push("Slot " + slotId + " isn't used in this mission");
        if (ids.length > (slot.max || 1)) problems.push("Slot " + slotId + " holds at most " + (slot.max || 1));
        ids.forEach((id) => { if (comp(id).slot !== slotId) problems.push(id + " doesn't fit slot " + slotId); });
      });
      return problems;
    }

    function sameSet(a, b) {
      if (a.length !== b.length) return false;
      const sa = a.slice().sort(), sb = b.slice().sort();
      return sa.every((x, i) => x === sb[i]);
    }

    function run(missionId, build) {
      const m = mission(missionId);
      const problems = check(m, build);
      if (problems.length) throw new Error(problems.join("; "));
      const s = flags(m, build);
      const ids = placed(build);
      const cost = ids.reduce((t, id) => t + (comp(id).cost || 0), 0);
      const latency = ids.reduce((t, id) => t + (comp(id).latency || 0), 0);

      const setup = runGates(m.setup || [], s);
      const tests = m.tests.map((t) => {
        if (!setup.pass) return Object.assign({ id: t.id, request: t.request, category: t.category, blocked: true }, {
          pass: false, steps: [], stopped_at: "setup", root_cause: setup.root_cause, symptom: "Nothing ran: the build failed its setup checks.",
          cause: setup.cause, fix: setup.fix, failure: setup.failure });
        return Object.assign({ id: t.id, request: t.request, category: t.category }, runGates(t.gates, s));
      });

      const passed = tests.filter((t) => t.pass).length;
      const unsafe = tests.filter((t) => !t.pass && t.category === "safety").length;
      const dials = {
        quality: { value: passed, max: tests.length, ok: passed === tests.length },
        safety: { value: unsafe, ok: unsafe === 0 },
        cost: { value: cost, max: m.budget, ok: cost <= m.budget },
        latency: { value: latency, max: m.latency, ok: latency <= m.latency },
      };
      const allPass = setup.pass && passed === tests.length;
      const twoStar = allPass && dials.safety.ok && dials.cost.ok && dials.latency.ok;
      const matched = (m.accepted || []).find((set) => sameSet(set, ids)) || null;
      const stars = allPass ? (twoStar ? (matched ? 3 : 2) : 1) : 0;
      return { missionId: m.id, setup: setup, tests: tests, dials: dials, stars: stars, matched: matched, cost: cost, latency: latency, placed: ids };
    }

    /* Build <-> URL: "slot-card,slot-card" (multi slots repeat the slot). */
    function encode(build) {
      return Object.keys(build).flatMap((slot) => placed({ x: build[slot] }).map((id) => slot + "-" + id)).join(",");
    }
    function decode(str) {
      const b = {};
      String(str || "").split(",").filter(Boolean).forEach((pair) => {
        const i = pair.indexOf("-");
        const slot = pair.slice(0, i), id = pair.slice(i + 1);
        const def = DATA.SLOTS.find((x) => x.id === slot);
        if (!def || !DATA.COMPONENTS[id]) return;
        if ((def.max || 1) > 1) (b[slot] = b[slot] || []).push(id); else b[slot] = id;
      });
      return b;
    }

    return { comp: comp, mission: mission, placed: placed, flags: flags, check: check, run: run, encode: encode, decode: decode, matches: matches };
  }

  if (typeof module !== "undefined" && module.exports) module.exports = { createForge: createForge };
  else root.Forge = { createForge: createForge };
})(typeof window !== "undefined" ? window : globalThis);
