/*
 * Generic gate engine: pure (state in, result out). No DOM access.
 *
 * All behaviour lives in data (data.js). Per path:
 *   derive:        [{ if, set }]            every match merges `set` into ctx (computed flags)
 *   applicability: [{ if, reason, fix }]    first match stops before any gate
 *   gates[i]:      { id, type, label, icon, via?,
 *                    na?:   [{ if, note }]                   first match -> "not on this route"
 *                    rules: [{ if, fail?, note, reason, fix, root, set }]   first match wins
 *                    pass:  { note, set } }                  default when no rule matches
 *   warnings:      [{ if, id, text }]
 *
 * A condition `if` is an object; every key must match.
 *   key "name"  -> state value;  key "@name" -> ctx value
 *   value: literal (===), array (any of), or { not: literal | array }
 *
 * evaluate(pathId, state) returns
 *   { pathId, ok, outcome, stopped_at, root_cause, reason, fix, remediation,
 *     warnings: [{id, text}], refs, via_end, steps: [{ id, type, status, note, via }] }
 *   step status: pass | fail | na | skipped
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

  function matches(cond, s, ctx) {
    if (!cond) return true;
    return Object.keys(cond).every(function (k) {
      const actual = k.charAt(0) === "@" ? ctx[k.slice(1)] : s[k];
      return valueMatches(actual, cond[k]);
    });
  }

  function first(list, s, ctx) {
    for (let i = 0; i < (list || []).length; i++) if (matches(list[i].if, s, ctx)) return list[i];
    return null;
  }

  /* Defaults, then overrides. A control hidden by showIf falls back to its default,
   * and a dependent toggle is forced off when its parent is off. */
  function effectiveState(path, state) {
    const s = Object.assign({}, path.defaults, state || {});
    (path.controls || []).forEach(function (c) {
      if (c.showIf && !matches(c.showIf, s, {})) s[c.id] = path.defaults[c.id];
    });
    (path.controls || []).forEach(function (c) {
      if (c.requires && !s[c.requires] && c.type === "toggle") s[c.id] = false;
    });
    return s;
  }

  function resolveVia(gate, ctx) {
    if (!gate.via) return null;
    return gate.via.charAt(0) === "@" ? (ctx[gate.via.slice(1)] || null) : gate.via;
  }

  function createEngine(DATA) {
    function evaluate(pathId, state) {
      const path = DATA.PATHS[pathId];
      if (!path) throw new Error("Unknown path: " + pathId);
      const s = effectiveState(path, state);
      const ctx = {};
      (path.derive || []).forEach(function (d) { if (matches(d.if, s, ctx)) Object.assign(ctx, d.set); });

      const base = { pathId: pathId, refs: path.refs || [], warnings: [], steps: [] };
      const appl = first(path.applicability, s, ctx);
      if (appl) {
        return Object.assign(base, {
          ok: false, outcome: DATA.GATE_TYPES.applicability.outcome,
          stopped_at: "applicability", root_cause: "applicability",
          reason: appl.reason, fix: appl.fix || "", remediation: DATA.GATE_TYPES.applicability.remediation,
          steps: path.gates.map(function (g) { return { id: g.id, type: g.type, status: "skipped", note: "", via: null }; }),
        });
      }

      let stop = null;
      path.gates.forEach(function (g) {
        if (stop) { base.steps.push({ id: g.id, type: g.type, status: "skipped", note: "Not evaluated: the request stopped earlier.", via: null }); return; }
        const via = resolveVia(g, ctx);
        const naRule = first(g.na, s, ctx);
        if (naRule) { base.steps.push({ id: g.id, type: g.type, status: "na", note: naRule.note, via: via }); return; }
        const rule = first(g.rules, s, ctx) || g.pass || { note: "" };
        if (rule.set) Object.assign(ctx, rule.set);
        const status = rule.fail ? "fail" : "pass";
        base.steps.push({ id: g.id, type: g.type, status: status, note: rule.note, via: via });
        if (rule.fail) stop = { gate: g, rule: rule };
      });

      base.via_end = path.viaEnd ? (path.viaEnd.charAt(0) === "@" ? (ctx[path.viaEnd.slice(1)] || null) : path.viaEnd) : null;
      base.warnings = (path.warnings || []).filter(function (w) { return matches(w.if, s, ctx); })
        .map(function (w) { return { id: w.id, text: w.text }; });

      if (!stop) {
        return Object.assign(base, { ok: true, outcome: "Reachable and authorized", stopped_at: null, root_cause: null,
          reason: "Every gate on this path passed.", fix: "", remediation: "" });
      }
      const rootId = stop.rule.root || stop.gate.id;
      const rootGate = path.gates.filter(function (g) { return g.id === rootId; })[0] || stop.gate;
      return Object.assign(base, {
        ok: false, outcome: DATA.GATE_TYPES[stop.gate.type].outcome,
        stopped_at: stop.gate.id, root_cause: rootId,
        reason: stop.rule.reason || stop.rule.note, fix: stop.rule.fix || "",
        remediation: DATA.GATE_TYPES[rootGate.type].remediation,
      });
    }

    return {
      evaluate: evaluate,
      effectiveState: function (pid, st) { return effectiveState(DATA.PATHS[pid], st); },
      matches: matches,
    };
  }

  if (typeof module !== "undefined" && module.exports) module.exports = { createEngine: createEngine };
  else root.Engine = { createEngine: createEngine };
})(typeof window !== "undefined" ? window : globalThis);
