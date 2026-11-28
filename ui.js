/* Packet Run UI: path picker, scenario chips, isometric trace, settings, debrief. */
(function () {
  "use strict";

  const DATA = window.DATA;
  const ICONS = window.ICONS;
  const engine = window.Engine.createEngine(DATA);
  const NS = "http://www.w3.org/2000/svg";
  const reducedMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  const $ = (id) => document.getElementById(id);
  const ui = {
    pathSelect: $("path-select"), chips: $("scenario-list"), brief: $("brief"), svg: $("trace"),
    card: document.querySelector(".trace-card"), legend: $("legend"),
    detail: $("gate-detail"), debrief: $("debrief"), empty: $("empty"), controls: $("control-list"),
    prediction: $("prediction"), send: $("send"), reset: $("reset"), speed: $("speed"), theme: $("theme"),
    popover: $("popover"),
  };

  /* Geometry of the isometric strip (SVG user units). */
  const G = { step: 120, padX: 84, y0: 132, roadHalf: 24, skew: 18, bw: 34, bd: 17, bh: 30, ew: 42, ed: 21, eh: 46 };

  const cur = { pathId: null, scenarioId: null, base: {}, state: {}, result: null, selected: null, runId: 0, xs: [], route: [] };

  /* ---------------- helpers ---------------- */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }
  function rich(text) {
    return esc(text || "").replace(/\[\[([a-z_]+)(?:\|([^\]]+))?\]\]/g, (m, id, label) => {
      const g = DATA.GLOSSARY[id];
      if (!g) return label || id;
      return '<button type="button" class="term" data-term="' + id + '">' + (label || esc(g.term)) + "</button>";
    });
  }
  function plainText(text) { return String(text || "").replace(/\[\[([a-z_]+)(?:\|([^\]]+))?\]\]/g, (m, id, label) => label || (DATA.GLOSSARY[id] || {}).term || id); }
  const oneLine = (s) => s.replace(/\n/g, " ");
  const path = () => DATA.PATHS[cur.pathId];
  const gateById = (id) => path().gates.find((g) => g.id === id);
  const familyOf = (g) => DATA.GATE_TYPES[g.type].family;
  function gateName(id) {
    if (id === "applicability") return "Scope check";
    const g = gateById(id);
    return g ? oneLine(g.label) : id;
  }
  function svgEl(tag, attrs, parent) {
    const el = document.createElementNS(NS, tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(el);
    return el;
  }
  function icon(name, x, y, size, parent, cls) {
    const s = svgEl("svg", { x: x - size / 2, y: y - size / 2, width: size, height: size, viewBox: "0 0 24 24",
      fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round", class: cls || "ico" }, parent);
    s.innerHTML = ICONS[name] || "";
    return s;
  }
  function iconHtml(name) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || "") + "</svg>";
  }
  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } }
  function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const frame = () => new Promise((r) => requestAnimationFrame(r));

  /* ---------------- path picker + scenario chips ---------------- */
  function renderPathPicker() {
    ui.pathSelect.innerHTML = DATA.GROUPS.map((grp) => {
      const opts = Object.values(DATA.PATHS).filter((p) => p.group === grp)
        .map((p) => '<option value="' + esc(p.id) + '">' + esc(p.id) + "  " + esc(p.title) + "</option>").join("");
      return '<optgroup label="' + esc(grp) + '">' + opts + "</optgroup>";
    }).join("");
    ui.pathSelect.addEventListener("change", () => {
      const first = DATA.SCENARIOS.find((s) => s.path === ui.pathSelect.value);
      if (first) selectScenario(first.id); else selectFree(ui.pathSelect.value);
    });
  }

  function renderChips() {
    const focused = document.activeElement && document.activeElement.closest && document.activeElement.closest(".chip");
    const focusKey = focused ? (focused.dataset.scenario || "free") : null;
    const list = DATA.SCENARIOS.filter((s) => s.path === cur.pathId);
    ui.chips.innerHTML = list.map((s) =>
      '<button type="button" class="chip" data-scenario="' + esc(s.id) + '" aria-pressed="' + (s.id === cur.scenarioId) + '">' + esc(s.title) + "</button>").join("") +
      '<button type="button" class="chip calm" data-free="1" aria-pressed="' + (!cur.scenarioId) + '">Everything working</button>';
    if (focusKey) {
      const el = focusKey === "free" ? ui.chips.querySelector("[data-free]") : ui.chips.querySelector('[data-scenario="' + focusKey + '"]');
      if (el) el.focus();
    }
  }
  ui.chips.addEventListener("click", (e) => {
    const b = e.target.closest(".chip");
    if (!b) return;
    if (b.dataset.scenario) selectScenario(b.dataset.scenario); else selectFree(cur.pathId);
  });

  function selectScenario(id) {
    const s = DATA.SCENARIOS.find((x) => x.id === id);
    open(s.path, id, s.state);
  }
  function selectFree(pid) { open(pid, null, {}); }

  function open(pid, sid, overrides) {
    cur.runId++;
    cur.pathId = pid;
    cur.scenarioId = sid;
    cur.base = engine.effectiveState(pid, overrides);
    cur.state = Object.assign({}, cur.base);
    cur.result = null;
    cur.selected = null;
    ui.pathSelect.value = pid;
    store("pr2_last", sid || "path:" + pid);
    renderChips();
    renderBrief();
    renderControls();
    renderPrediction();
    buildTrace();
    ui.detail.hidden = true;
    ui.detail.innerHTML = "";
    showResultArea(null);
  }

  /* ---------------- brief ---------------- */
  const COMPUTE = { classic: "Classic compute", serverless: "Serverless compute", both: "Classic and serverless", none: "No compute involved" };
  function changedCount() {
    return path().controls.filter((c) => (!c.showIf || engine.matches(c.showIf, cur.state, {})) && cur.state[c.id] !== cur.base[c.id]).length;
  }
  function renderBrief() {
    const p = path();
    const s = cur.scenarioId && DATA.SCENARIOS.find((x) => x.id === cur.scenarioId);
    const n = changedCount();
    ui.brief.innerHTML =
      '<p class="path-line">Path ' + p.id + ": " + esc(p.title) + "</p>" +
      "<h2>" + esc(s ? s.title : "Everything working") + "</h2>" +
      '<p class="story">' + rich(s ? s.brief : "Every setting starts in a working state. Break something and predict where the packet stops.") + "</p>" +
      '<p class="context">' + rich(p.plain) + "</p>" +
      '<div class="tags"><span class="tag">Azure</span><span class="tag compute-' + p.compute + '">' + COMPUTE[p.compute] + "</span>" +
      (n ? '<span class="tag changed">' + n + " setting" + (n > 1 ? "s" : "") + " changed</span>" : "") + "</div>" +
      (p.verify ? p.verify.map((v) => '<p class="verify">Check before relying on this: ' + esc(v) + "</p>").join("") : "");
  }

  /* ---------------- settings ---------------- */
  function renderControls() {
    const p = path();
    const focused = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.ctl : null;
    ui.controls.innerHTML = "";
    p.controls.forEach((c) => {
      if (c.showIf && !engine.matches(c.showIf, cur.state, {})) return;
      const disabled = c.requires && !cur.state[c.requires];
      const changed = cur.state[c.id] !== cur.base[c.id];
      const wrap = document.createElement("div");
      wrap.className = "ctl " + c.type + (disabled ? " disabled" : "") + (changed ? " changed" : "");
      const lid = "lbl-" + esc(c.id);
      const parent = c.requires && p.controls.find((x) => x.id === c.requires);
      const hint = disabled && parent ? '<span class="ctl-hint">Needs: ' + esc(plainText(parent.label)) + "</span>" : "";
      if (c.type === "toggle") {
        wrap.innerHTML = '<span class="ctl-label" id="' + lid + '">' + rich(c.label) + hint + "</span>" +
          '<button type="button" class="switch" role="switch" aria-labelledby="' + lid + '" aria-checked="' + (cur.state[c.id] ? "true" : "false") +
          '" data-ctl="' + esc(c.id) + '"' + (disabled ? " disabled" : "") + "></button>";
      } else {
        wrap.innerHTML = '<span class="ctl-label" id="' + lid + '">' + rich(c.label) + "</span>" +
          '<select aria-labelledby="' + lid + '" data-ctl="' + esc(c.id) + '">' +
          c.options.map((o) => '<option value="' + esc(o.value) + '"' + (cur.state[c.id] === o.value ? " selected" : "") + ">" + esc(plainText(o.label)) + "</option>").join("") +
          "</select>";
      }
      ui.controls.appendChild(wrap);
    });
    if (focused) {
      const el = ui.controls.querySelector('[data-ctl="' + focused + '"]');
      if (el) el.focus();
    }
  }
  function onControl(id, value) {
    cur.state[id] = value;
    cur.state = engine.effectiveState(cur.pathId, cur.state);
    cur.runId++;
    cur.result = null;
    ui.send.disabled = !ui.prediction.value;
    renderBrief();
    renderControls();
    resetMarks();
    showResultArea(null);
    if (cur.selected) showGate(cur.selected);
  }
  ui.controls.addEventListener("click", (e) => {
    const sw = e.target.closest(".switch");
    if (sw && !sw.disabled) onControl(sw.dataset.ctl, sw.getAttribute("aria-checked") !== "true");
  });
  ui.controls.addEventListener("change", (e) => {
    if (e.target.matches("select[data-ctl]")) onControl(e.target.dataset.ctl, e.target.value);
  });

  /* ---------------- prediction ---------------- */
  function renderPrediction() {
    const p = path();
    let html = '<option value="">Choose what you expect…</option><option value="ok">It gets through</option>';
    p.gates.forEach((g, i) => { html += '<option value="stop:' + esc(g.id) + '">It stops at ' + (i + 1) + ". " + esc(oneLine(g.label)) + "</option>"; });
    if (p.applicability) html += '<option value="applicability">It can\'t be evaluated here</option>';
    html += '<option value="skip">No guess, just run it</option>';
    ui.prediction.innerHTML = html;
    ui.send.disabled = true;
    updateHint();
  }
  function updateHint() {
    $("trace-hint").textContent = ui.prediction.value ? "Click any block to see what it checks." : "Pick what you expect first, then send the packet.";
  }
  ui.prediction.addEventListener("change", () => { ui.send.disabled = !ui.prediction.value; updateHint(); });

  /* ---------------- trace: build ---------------- */
  function iso(x, y, w, d, h) {
    const pts = (a) => a.map((p) => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" ");
    return {
      top: pts([[x, y - h - d], [x + w, y - h], [x, y - h + d], [x - w, y - h]]),
      left: pts([[x - w, y - h], [x, y - h + d], [x, y + d], [x - w, y]]),
      right: pts([[x + w, y - h], [x, y - h + d], [x, y + d], [x + w, y]]),
    };
  }
  function roadPoly(x1, x2) {
    const y = G.y0, r = G.roadHalf, k = G.skew;
    return [[x1 + k, y - r], [x2 + k, y - r], [x2 - k, y + r], [x1 - k, y + r]].map((p) => p.join(",")).join(" ");
  }

  function buildTrace() {
    const p = path();
    const svg = ui.svg;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const n = p.gates.length;
    G.y0 = p.legs ? 150 : 112;
    const xs = [];
    for (let i = 0; i < n + 2; i++) xs.push(G.padX + i * G.step);
    cur.xs = xs;
    const W = G.padX * 2 + G.step * (n + 1);
    const H = G.y0 + 100;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.style.minWidth = Math.min(W, 1100) * 0.82 + "px";

    const defs = svgEl("defs", {}, svg);
    defs.innerHTML = '<filter id="glow" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="3.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>';

    // legs (P04)
    (p.legs || []).forEach((leg, li) => {
      const startIdx = p.gates.findIndex((g) => g.id === leg.from);
      const next = p.legs[li + 1];
      const endIdx = next ? p.gates.findIndex((g) => g.id === next.from) - 1 : n - 1;
      const x1 = xs[startIdx + 1] - 44, x2 = xs[endIdx + 1] + 44;
      svgEl("line", { class: "leg-line", x1: x1, y1: 44, x2: x2, y2: 44 }, svg);
      svgEl("line", { class: "leg-line", x1: x1, y1: 38, x2: x1, y2: 50 }, svg);
      svgEl("line", { class: "leg-line", x1: x2, y1: 38, x2: x2, y2: 50 }, svg);
      const t = svgEl("text", { class: "leg-text", x: x1 + 6, y: 34 }, svg);
      t.textContent = leg.label;
    });

    // road, segments, centre marking
    svgEl("polygon", { class: "road", points: roadPoly(xs[0] - 64, xs[xs.length - 1] + 64) }, svg);
    const segs = svgEl("g", { id: "segs" }, svg);
    for (let i = 0; i < n + 1; i++) svgEl("polygon", { class: "seg", "data-seg": i, points: roadPoly(xs[i], xs[i + 1]) }, segs);
    svgEl("line", { class: "road-mark", x1: xs[0] - 56, y1: G.y0, x2: xs[xs.length - 1] + 56, y2: G.y0 }, svg);

    // packet (below blocks so it passes behind them)
    const pk = svgEl("circle", { class: "packet", id: "packet", cx: xs[0], cy: G.y0 - 4, r: 8 }, svg);
    pk.style.display = "none";

    // endpoints
    drawBlock(svg, xs[0], p.initiator, "endpoint", null, null);
    drawBlock(svg, xs[xs.length - 1], p.destination, "endpoint", null, null);

    // gates
    p.gates.forEach((g, i) => drawBlock(svg, xs[i + 1], { label: g.label, icon: g.icon }, familyOf(g), g, i));

    // via badges layer (on top)
    svgEl("g", { id: "badges" }, svg);
    svgEl("g", { id: "marks" }, svg);
  }

  function drawBlock(svg, x, spec, family, gate, idx) {
    const big = family === "endpoint";
    const w = big ? G.ew : G.bw, d = big ? G.ed : G.bd, h = big ? G.eh : G.bh;
    const grp = svgEl("g", { class: "blk " + family }, svg);
    if (gate) {
      grp.setAttribute("data-gate", gate.id);
      grp.setAttribute("tabindex", "0");
      grp.setAttribute("role", "button");
      const lbl = (idx + 1) + ". " + oneLine(gate.label) + ", " + DATA.GATE_TYPES[gate.type].label + ". Not run yet.";
      grp.setAttribute("aria-label", lbl);
      grp.setAttribute("data-label", lbl);
    }
    const f = iso(x, G.y0, w, d, h);
    if (gate) {
      const y = G.y0, pad = 5;
      svgEl("polygon", { class: "hull", points: [[x, y - h - d - pad], [x + w + pad, y - h], [x + w + pad, y + 2], [x, y + d + pad], [x - w - pad, y + 2], [x - w - pad, y - h]].map((p) => p.join(",")).join(" ") }, grp);
    }
    svgEl("polygon", { class: "left", points: f.left }, grp);
    svgEl("polygon", { class: "right", points: f.right }, grp);
    svgEl("polygon", { class: "top", points: f.top }, grp);
    icon(spec.icon, x, G.y0 - h, big ? 24 : 21, grp);
    if (gate) {
      const b = svgEl("g", { class: "beacon" }, grp);
      svgEl("circle", { cx: x + w - 2, cy: G.y0 - h - d + 1, r: 11 }, b);
      const t = svgEl("text", { x: x + w - 2, y: G.y0 - h - d + 5.5, "text-anchor": "middle" }, b);
      t.textContent = "";
    }
    const lines = spec.label.split("\n");
    const ly = G.y0 + G.roadHalf + 22;
    lines.forEach((line, li) => {
      const t = svgEl("text", { class: "label", x: x, y: ly + li * 17, "text-anchor": "middle" }, grp);
      t.textContent = line;
    });
    if (gate) {
      const t = svgEl("text", { class: "num", x: x, y: ly + lines.length * 17 + 2, "text-anchor": "middle" }, grp);
      t.textContent = "step " + (idx + 1);
    }
  }

  /* ---------------- trace: marks ---------------- */
  function resetMarks() {
    ui.svg.querySelectorAll(".blk[data-gate]").forEach((g) => {
      g.classList.remove("pass", "fail", "na", "skipped");
      g.setAttribute("aria-label", g.getAttribute("data-label"));
      const t = g.querySelector(".beacon text"); if (t) t.textContent = "";
    });
    ui.svg.querySelectorAll(".seg").forEach((s) => s.setAttribute("class", "seg"));
    ["badges", "marks"].forEach((id) => { const el = $(id); if (el) while (el.firstChild) el.removeChild(el.firstChild); });
    const pk = $("packet");
    if (pk) { pk.style.display = "none"; pk.classList.remove("failed"); }
    ui.card.classList.remove("running");
    cur.route = [];
    renderRoute();
  }

  /* Text caption of what the run travelled over, so badges are labelled on touch screens too. */
  function renderRoute() {
    const el = $("route");
    if (!cur.route || !cur.route.length) { el.hidden = true; el.innerHTML = ""; return; }
    el.hidden = false;
    el.innerHTML = "<span>Travelled over</span>" + cur.route.map((v) =>
      '<span class="item"><span class="vi ' + v + '">' + iconHtml(DATA.VIAS[v].icon) + "</span>" + esc(DATA.VIAS[v].label) + "</span>").join('<span class="arrow" aria-hidden="true">›</span>');
  }

  function paintStep(step, idx) {
    const el = ui.svg.querySelector('.blk[data-gate="' + step.id + '"]');
    if (!el) return;
    el.classList.add(step.status);
    const t = el.querySelector(".beacon text");
    if (t) t.textContent = step.status === "pass" ? "✓" : step.status === "fail" ? "×" : "";
    const words = { pass: "passed", fail: "blocked here", na: "not on this route", skipped: "not evaluated" }[step.status];
    el.setAttribute("aria-label", (idx + 1) + ". " + gateName(step.id) + ": " + words + ". " + plainText(step.note));
  }

  function showSegment(i, via, lastVia) {
    if (!via) return;
    const seg = ui.svg.querySelector('.seg[data-seg="' + i + '"]');
    if (seg) seg.setAttribute("class", "seg on " + via);
    if (via === lastVia) return;
    cur.route.push(via);
    renderRoute();
    const v = DATA.VIAS[via];
    const x = (cur.xs[i] + cur.xs[i + 1]) / 2, y = G.y0;
    const b = svgEl("g", { class: "via-badge " + via }, $("badges"));
    const tt = svgEl("title", {}, b); tt.textContent = v.label;
    svgEl("circle", { cx: x, cy: y, r: 14 }, b);
    icon(v.icon, x, y, 16, b);
    requestAnimationFrame(() => b.classList.add("on"));
  }

  function addFlag(gateId, kind, text, lift) {
    const i = path().gates.findIndex((g) => g.id === gateId);
    if (i < 0) return;
    const x = cur.xs[i + 1];
    const marks = $("marks");
    if (kind === "root") svgEl("ellipse", { class: "root-ring", cx: x, cy: G.y0 + 2, rx: 54, ry: 30 }, marks);
    const y = G.y0 - G.bh - G.bd - 30 - lift;
    const w = text.length * 7 + 22;
    const f = svgEl("g", { class: "flag " + kind }, marks);
    svgEl("rect", { x: x - w / 2, y: y - 13, width: w, height: 22, rx: 11 }, f);
    const t = svgEl("text", { x: x, y: y + 2.5, "text-anchor": "middle" }, f);
    t.textContent = text;
  }

  function addRing(gateId) {
    const i = path().gates.findIndex((g) => g.id === gateId);
    svgEl("ellipse", { class: "root-ring same", cx: cur.xs[i + 1], cy: G.y0 + 2, rx: 54, ry: 30 }, $("marks"));
  }

  function addBarrier(gateId) {
    const i = path().gates.findIndex((g) => g.id === gateId);
    const xb = cur.xs[i + 1] - 60, y = G.y0, k = G.skew, r = G.roadHalf;
    const b = svgEl("g", { class: "barrier" }, $("marks"));
    svgEl("rect", { class: "post", x: xb + k - 3, y: y - r - 30, width: 6, height: 32, rx: 2 }, b);
    svgEl("line", { class: "arm", x1: xb + k, y1: y - r - 22, x2: xb - k - 6, y2: y + r - 10 }, b);
    svgEl("line", { class: "stripes", x1: xb + k, y1: y - r - 22, x2: xb - k - 6, y2: y + r - 10 }, b);
  }

  /* ---------------- trace: run ---------------- */
  async function movePacket(x0, x1, ms, token) {
    const pk = $("packet");
    if (ms <= 0) { pk.setAttribute("cx", x1); return; }
    const t0 = performance.now();
    for (;;) {
      if (token !== cur.runId) return;
      const k = Math.min(1, (performance.now() - t0) / ms);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      pk.setAttribute("cx", x0 + (x1 - x0) * e);
      if (k >= 1) return;
      await frame();
    }
  }

  async function run() {
    const token = ++cur.runId;
    const prediction = ui.prediction.value;
    const r = engine.evaluate(cur.pathId, cur.state);
    cur.result = r;
    resetMarks();
    showResultArea(null);

    const speed = Number(ui.speed.value);
    const hop = speed === 0 || reducedMotion ? 0 : 520 / speed;
    const xs = cur.xs;
    const pk = $("packet");

    if (r.stopped_at !== "applicability") {
      ui.card.classList.add("running");
      ui.send.disabled = true;
      pk.style.display = "";
      pk.setAttribute("cx", xs[0]);
      let x = xs[0], lastVia = null;
      for (let i = 0; i < r.steps.length; i++) {
        const st = r.steps[i];
        if (st.status === "skipped") break;
        showSegment(i, st.via, lastVia);
        if (st.via) lastVia = st.via;
        const target = st.status === "fail" ? xs[i + 1] - 88 : xs[i + 1];
        await movePacket(x, target, hop, token);
        if (token !== cur.runId) return;
        x = target;
        paintStep(st, i);
        if (st.status === "fail") { pk.classList.add("failed"); addBarrier(st.id); break; }
        if (hop) await wait(hop * 0.3);
        if (token !== cur.runId) return;
      }
      if (r.ok) {
        showSegment(r.steps.length, r.via_end, lastVia);
        await movePacket(x, xs[xs.length - 1], hop, token);
        if (token !== cur.runId) return;
        pk.style.display = "none";
      }
      ui.card.classList.remove("running");
    }
    r.steps.forEach((s, i) => { if (s.status === "skipped") paintStep(s, i); });
    if (r.stopped_at === "applicability") addBanner("Can't be checked here. See the result below.");
    if (r.stopped_at && r.stopped_at !== "applicability") {
      addFlag(r.stopped_at, "stop", "Stopped here", 0);
      if (r.root_cause !== r.stopped_at) addFlag(r.root_cause, "root", "Real cause", 0);
      else addRing(r.root_cause);
    }
    ui.send.disabled = !ui.prediction.value;
    showResultArea(r, prediction);
    if (cur.selected) showGate(cur.selected);
    const box = ui.debrief.getBoundingClientRect();
    if (box.top > window.innerHeight - 80) ui.debrief.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "nearest" });
  }

  function addBanner(text) {
    const W = Number(ui.svg.getAttribute("viewBox").split(" ")[2]);
    const g = svgEl("g", { class: "banner" }, $("marks"));
    const w = text.length * 7.6 + 36;
    svgEl("rect", { x: W / 2 - w / 2, y: G.y0 - 22, width: w, height: 40, rx: 20 }, g);
    const t = svgEl("text", { x: W / 2, y: G.y0 + 3, "text-anchor": "middle" }, g);
    t.textContent = text;
  }

  /* ---------------- results ---------------- */
  function showResultArea(r, pred) {
    if (!r) { ui.debrief.hidden = true; renderIdle(); ui.empty.hidden = false; return; }
    ui.empty.hidden = true;
    renderDebrief(r, pred);
  }

  /* Right-hand panel before a run: how to play, and the checks on this path. */
  function renderIdle() {
    const p = path();
    const seen = {};
    const steps = p.gates.map((g, i) => {
      const gt = DATA.GATE_TYPES[g.type];
      const first = g.type in seen ? "Same kind of check as step " + seen[g.type] + ", looking at something else." : gt.plain.split(/(?<=\.)\s/)[0];
      if (!(g.type in seen)) seen[g.type] = i + 1;
      return '<li><button type="button" class="step-btn" data-gate="' + esc(g.id) + '">' +
        '<span class="sw ' + gt.family + '" aria-hidden="true"></span>' +
        '<span><b>' + (i + 1) + ". " + esc(oneLine(g.label)) + "</b>" + esc(plainText(first)) + "</span></button></li>";
    }).join("");
    ui.empty.innerHTML =
      '<div class="idle-steps"><h3>The checks on this path</h3><p class="small">In the order the request meets them. Select one to read more.</p><ol>' + steps + "</ol></div>";
  }
  ui.empty.addEventListener("click", (e) => { const b = e.target.closest(".step-btn"); if (b) showGate(b.dataset.gate); });

  function predictionVerdict(pred, r) {
    if (!pred || pred === "skip") return null;
    const said = pred === "ok" ? "it gets through" : pred === "applicability" ? "it can't be evaluated" : "it stops at " + gateName(pred.slice(5));
    const right = pred === "ok" ? r.ok : pred === "applicability" ? r.stopped_at === "applicability" : r.stopped_at === pred.slice(5);
    if (right) return { cls: "right", text: "Your prediction was right: " + said + "." };
    if (pred.indexOf("stop:") === 0 && pred.slice(5) === r.root_cause) {
      return { cls: "close", text: "Close. " + gateName(r.root_cause) + " is the real cause, but the request is stopped at " + gateName(r.stopped_at) + ". The symptom and the cause are at different steps." };
    }
    return { cls: "wrong", text: "You expected " + said + ". Look at the trace: which step did you not expect to matter?" };
  }

  function renderDebrief(r, pred) {
    const kind = r.ok ? "ok" : r.stopped_at === "applicability" ? "incomplete" : "bad";
    const dot = r.ok ? '<span class="dot pass">✓</span>' : kind === "incomplete" ? '<span class="dot na">?</span>' : '<span class="dot fail">×</span>';
    let html = '<div class="outcome">' + dot + esc(r.outcome) + "</div>";
    if (!r.ok) {
      html += '<dl class="where"><dt>Stopped at</dt><dd>' + esc(gateName(r.stopped_at)) + "</dd>";
      if (r.root_cause !== r.stopped_at) html += '<dt>Real cause</dt><dd class="rc">' + esc(gateName(r.root_cause)) + "</dd>";
      html += "<dt>Kind of fix</dt><dd>" + esc(r.remediation) + "</dd></dl>";
      if (r.root_cause !== r.stopped_at) {
        const rs = r.steps.find((x) => x.id === r.root_cause);
        const why = rs && rs.status === "pass" ? " It passed at the time, but it sent the request down the wrong road."
          : rs && rs.status === "skipped" ? " The packet never reached it, because the request failed earlier for lack of it." : "";
        html += '<div class="split">The error shows up at <strong>' + esc(gateName(r.stopped_at)) + "</strong>, but the thing to fix is <strong>" + esc(gateName(r.root_cause)) + "</strong>." + esc(why) + "</div>";
      }
      html += '<p class="reason">' + rich(r.reason) + "</p>";
      if (r.fix) html += '<button type="button" class="btn-link" id="show-fix">Show the fix</button><div class="fix" id="fix" hidden>' + rich(r.fix) + "</div>";
    } else {
      html += '<p class="reason">Every step on this path passed.</p>';
    }
    if (r.warnings.length) html += '<ul class="warnings">' + r.warnings.map((w) => "<li>" + rich(w.text) + "</li>").join("") + "</ul>";
    const v = predictionVerdict(pred, r);
    if (v) html += '<div class="prediction-result ' + v.cls + '">' + esc(v.text) + "</div>";
    const evaluated = r.steps.filter((s) => s.status !== "skipped");
    if (evaluated.length) {
      html += '<details class="steplog"><summary>Step by step</summary><ol>' + evaluated.map((s) =>
        "<li><b>" + esc(gateName(s.id)) + "</b> " + ({ pass: "passed.", fail: "blocked.", na: "not on this route." }[s.status]) + " " + rich(s.note) + "</li>").join("") + "</ol></details>";
    }
    html += '<ul class="refs">' + (r.refs || []).map((id) => {
      const ref = DATA.REFS[id];
      return ref ? '<li><a href="' + esc(ref.url) + '" target="_blank" rel="noopener">' + esc(ref.title) + "</a></li>" : "";
    }).join("") + "</ul>";
    ui.debrief.className = "debrief " + kind;
    ui.debrief.innerHTML = html;
    ui.debrief.hidden = false;
    const sf = $("show-fix");
    if (sf) sf.addEventListener("click", () => { $("fix").hidden = false; sf.remove(); });
  }

  function showGate(id) {
    cur.selected = id;
    ui.svg.querySelectorAll(".blk[data-gate]").forEach((g) => g.classList.toggle("selected", g.dataset.gate === id));
    const g = gateById(id);
    const gt = DATA.GATE_TYPES[g.type];
    const idx = path().gates.indexOf(g);
    const step = cur.result && cur.result.steps.find((s) => s.id === id);
    ui.detail.innerHTML = "<h3>Step " + (idx + 1) + ": " + esc(oneLine(g.label)) + ' <span class="fam ' + gt.family + '">' + esc(DATA.FAMILIES[gt.family]) + "</span></h3>" +
      "<p>" + rich(gt.plain) + "</p>" +
      '<p class="small">If this step blocks, the result is “' + esc(gt.outcome) + "”.</p>" +
      (step && step.note ? '<p class="note">' + rich(step.note) + "</p>" : '<p class="small">Send the packet to see what happens here.</p>');
    ui.detail.hidden = false;
  }
  ui.svg.addEventListener("click", (e) => { const g = e.target.closest(".blk[data-gate]"); if (g) showGate(g.dataset.gate); });
  ui.svg.addEventListener("keydown", (e) => {
    const g = e.target.closest(".blk[data-gate]");
    if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); showGate(g.dataset.gate); }
  });

  /* ---------------- legend ---------------- */
  function renderLegend() {
    const fam = ["network", "policy", "identity", "resource"].map((f) => '<span class="item"><span class="sw ' + f + '"></span>' + esc(DATA.FAMILIES[f]) + "</span>").join("");
    const vias = Object.keys(DATA.VIAS).map((v) => '<span class="item"><span class="vi ' + v + '">' + iconHtml(DATA.VIAS[v].icon) + "</span>" + esc(DATA.VIAS[v].label) + "</span>").join("");
    const st = '<span class="item"><span class="st pass">✓</span>Passed</span><span class="item"><span class="st fail">×</span>Stopped here</span>' +
      '<span class="item"><span class="st root"></span>Real cause</span><span class="item"><span class="st na"></span>Not on this route</span>' +
      '<span class="item"><span class="st dim"></span>Not reached</span><span class="item"><span class="st chg"></span>Setting you changed</span>';
    ui.legend.innerHTML = '<div class="group">' + fam + '</div><div class="group">' + vias + '</div><div class="group">' + st + "</div>";
  }

  /* ---------------- glossary popover ---------------- */
  document.addEventListener("click", (e) => {
    const t = e.target.closest(".term");
    if (t) {
      e.preventDefault(); e.stopPropagation();
      const g = DATA.GLOSSARY[t.dataset.term];
      ui.popover.innerHTML = "<strong>" + esc(g.term) + "</strong>" + esc(g.def);
      ui.popover.hidden = false;
      const r = t.getBoundingClientRect();
      const left = Math.min(window.scrollX + r.left, window.scrollX + document.documentElement.clientWidth - 336);
      ui.popover.style.left = Math.max(8, left) + "px";
      ui.popover.style.top = window.scrollY + r.bottom + 6 + "px";
      return;
    }
    if (!e.target.closest(".popover")) ui.popover.hidden = true;
  }, true);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") ui.popover.hidden = true; });

  /* ---------------- top bar ---------------- */
  function applyTheme(t, persist) { document.documentElement.setAttribute("data-theme", t); if (persist !== false) store("pr2_theme", t); }
  ui.theme.addEventListener("click", () => applyTheme(document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark"));
  ui.speed.addEventListener("change", () => store("pr2_speed", ui.speed.value));
  ui.send.addEventListener("click", run);
  ui.reset.addEventListener("click", () => {
    const s = cur.scenarioId && DATA.SCENARIOS.find((x) => x.id === cur.scenarioId);
    open(cur.pathId, cur.scenarioId, s ? s.state : {});
  });

  /* ---------------- init ---------------- */
  // Deep links: ?scenario=P05c | ?path=P05, &run=1, &predict=stop:P05.g6, &speed=0|1|2, &theme=dark|light
  const q = new URLSearchParams(location.search);
  if (q.get("theme")) applyTheme(q.get("theme"), false);
  else applyTheme(load("pr2_theme") || (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"), false);
  ui.speed.value = q.get("speed") || load("pr2_speed") || (reducedMotion ? "0" : "1");
  if (reducedMotion) { ui.speed.value = "0"; ui.speed.disabled = true; ui.speed.title = "Animation is off because your system asks for reduced motion."; }
  renderPathPicker();
  renderLegend();
  const last = q.get("scenario") || (q.get("path") ? "path:" + q.get("path") : load("pr2_last"));
  if (last && last.indexOf("path:") === 0 && DATA.PATHS[last.slice(5)]) selectFree(last.slice(5));
  else if (last && DATA.SCENARIOS.some((s) => s.id === last)) selectScenario(last);
  else selectScenario(DATA.SCENARIOS[0].id);
  if (q.get("run") === "1") {
    ui.prediction.value = q.get("predict") || "skip";
    ui.send.disabled = false;
    updateHint();
    run();
  }
})();
