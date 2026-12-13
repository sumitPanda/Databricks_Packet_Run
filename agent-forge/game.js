/* Agent Forge UI: mission map, board, tray, animated test lanes, dials and debrief. Rules live in engine.js. */
(function () {
  "use strict";
  const DATA = window.DATA, ICONS = window.ICONS;
  const F = window.Forge.createForge(DATA);
  const $ = (id) => document.getElementById(id);
  const q = new URLSearchParams(location.search);
  const reduced = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) || q.get("instant") === "1";
  const T = (ms) => (reduced ? 0 : ms);
  const wait = (ms) => new Promise((r) => setTimeout(r, T(ms)));
  const TODAY = new Date().toISOString().slice(0, 10);

  const SLOT_COLOUR = { model: "violet", knowledge: "coral", parsing: "sun", tools: "teal", identity: "sky", protection: "sun", guardrails: "mint", approval: "mint",
    limits: "orange", memory: "pink", network: "sky", region: "coral", runtime: "slate", budget: "sun", evaluation: "coral", deployment: "violet" };
  const TRACK_ORDER = ["Foundations", "Data and governance", "Agents and tools", "Production", "Boss"];

  const st = { mission: null, build: {}, slot: null, hint: 0, running: false, runId: 0 };

  /* ---------------- helpers ---------------- */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function svg(name, cls) { return '<svg class="' + (cls || "") + '" viewBox="0 0 64 64" aria-hidden="true">' + (ICONS[name] || ICONS.packet) + "</svg>"; }
  const statusClass = (s) => "s-" + String(s).split(" ")[0];
  const slotDef = (id) => DATA.SLOTS.find((s) => s.id === id);
  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } }
  function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function bestStars(id) { return Number(load("af_stars_" + id) || 0); }
  function miniStars(n) { return '<span class="mini-stars" role="img" aria-label="' + n + ' of 3 stars">' + [0, 1, 2].map((i) => '<span class="' + (i < n ? "" : "off") + '">' + svg("star") + "</span>").join("") + "</span>"; }
  function toast(text) { const t = $("toast"); t.textContent = text; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => { t.hidden = true; }, 2200); }
  function confetti(x, y, n) {
    if (reduced) return;
    const colors = ["#ffc93c", "#ff6b6b", "#3d8bff", "#16b5a5", "#8e5cf0", "#5fd49a", "#ff7ac6"];
    for (let i = 0; i < n; i++) {
      const c = document.createElement("i"); c.className = "confetti";
      const a = Math.random() * Math.PI * 2, d = 120 + Math.random() * 280;
      c.style.left = x + "px"; c.style.top = y + "px"; c.style.background = colors[i % colors.length];
      c.style.setProperty("--dx", Math.cos(a) * d + "px"); c.style.setProperty("--dy", Math.sin(a) * d + 160 + "px"); c.style.setProperty("--rot", Math.random() * 720 - 360 + "deg");
      $("fx").appendChild(c); setTimeout(() => c.remove(), 1300);
    }
  }
  function show(id) { ["map", "mission"].forEach((s) => { $(s).hidden = s !== id; }); window.scrollTo({ top: 0 }); }
  function idsInSlot(slot) { const v = st.build[slot]; return Array.isArray(v) ? v : v ? [v] : []; }

  /* ---------------- map ---------------- */
  function renderMap() {
    $("anvil").innerHTML = svg("anvil");
    const missions = DATA.MISSIONS.slice().sort((a, b) => a.id - b.id);
    const tracks = TRACK_ORDER.concat([...new Set(missions.map((m) => m.track))].filter((t) => TRACK_ORDER.indexOf(t) < 0));
    let i = 0;
    $("tracks").innerHTML = tracks.map((t) => {
      const ms = missions.filter((m) => (m.track || "Boss") === t || (t === "Boss" && /^Boss/.test(m.title) && !TRACK_ORDER.slice(0, 4).includes(m.track)));
      const list = missions.filter((m) => (m.track === t));
      if (!list.length) return "";
      return '<section class="track"><h2>' + esc(t) + '</h2><div class="mcards">' + list.map((m) =>
        '<button type="button" class="mcard' + (/^Boss/.test(m.title) ? " boss" : "") + '" data-m="' + m.id + '" style="--i:' + (i++) + '">' +
        '<div class="top"><span class="num">' + m.id + "</span><b>" + esc(m.persona.name) + '</b><span class="face">' + svg(m.persona.icon) + "</span></div>" +
        '<div class="body"><span class="t">' + esc(m.title) + '</span><span class="tag">' + esc(m.tagline) + '</span><span class="foot"><span>' + m.tests.length + " tests, " + m.slots.length + " slots</span>" + miniStars(bestStars(m.id)) + "</span></div></button>").join("") +
        "</div></section>";
    }).join("");
  }
  $("tracks").addEventListener("click", (e) => { const b = e.target.closest(".mcard"); if (b) openMission(b.dataset.m); });

  /* ---------------- mission ---------------- */
  function openMission(id, build) {
    const m = F.mission(id);
    st.mission = m; st.hint = 0; st.runId++; st.running = false;
    let b = build || F.decode(load("af_build_" + m.id) || "");
    if (F.check(m, b).length) b = {};
    st.build = b;
    st.slot = m.slots[0];
    $("mNum").textContent = m.id;
    $("bestStars").innerHTML = miniStars(bestStars(m.id));
    const links = (m.links || []).map((l) => '<a href="' + esc(l.url) + '">' + esc(l.label) + "</a>").join(" ");
    $("brief").innerHTML = '<span class="face">' + svg(m.persona.icon) + "</span><div>" +
      '<span class="who">' + esc(m.persona.name) + ", " + esc(m.persona.role) + "</span><h2>" + esc(m.title) + "</h2><p>" + esc(m.brief) + "</p>" +
      '<div class="chips"><span class="chip">💷 Budget ' + "£".repeat(Math.min(m.budget, 12)) + " (" + m.budget + ")</span><span class=\"chip\">⏱ Speed cap " + m.latency + '</span><span class="chip">🧪 ' + m.tests.length + " tests</span><span class=\"chip\">🧩 " + m.slots.length + " slots</span></div>" +
      (m.verify ? '<p class="verify">Check before relying on this: ' + esc(m.verify) + "</p>" : "") +
      (links ? '<p class="xl">' + links + "</p>" : "") + "</div>";
    $("hintText").hidden = true;
    $("lanes").innerHTML = ""; $("results").hidden = true; $("results").innerHTML = "";
    renderPredict(); renderBoard(); renderTray();
    show("mission");
  }

  function renderPredict() {
    const m = st.mission;
    $("predict").innerHTML = '<option value="">Make a guess first…</option><option value="none">Nothing fails</option>' +
      (m.setup && m.setup.length ? '<option value="Setup">Setup: the build can\'t start</option>' : "") +
      m.tests.map((t) => '<option value="' + t.id + '">' + t.id + ": " + esc(t.request.length > 48 ? t.request.slice(0, 46) + "…" : t.request) + "</option>").join("");
  }

  function renderBoard() {
    const m = st.mission;
    $("board").innerHTML = m.slots.map((sid) => {
      const s = slotDef(sid), ids = idsInSlot(sid), max = s.max || 1;
      const cards = ids.map((id) => {
        const c = F.comp(id);
        return '<div class="placed" style="--slotc:var(--' + SLOT_COLOUR[sid] + ')">' + esc(c.title) + "<small>" + esc(c.sub) + '</small><button type="button" class="x" data-remove="' + esc(sid) + "|" + esc(id) + '" aria-label="Remove ' + esc(c.title) + '">×</button></div>';
      }).join("");
      const names = ids.map((id) => F.comp(id).title).join(", ");
      return '<div class="slot" role="button" tabindex="0" data-slot="' + sid + '" aria-pressed="' + (st.slot === sid) + '" aria-label="' + esc(s.label) + " slot, " + ids.length + " of " + max + " filled" + (names ? ": " + esc(names) : "") + '">' +
        '<div class="sh">' + svg(s.icon) + esc(s.label) + "<small>" + ids.length + "/" + max + "</small></div>" +
        (cards || '<span class="empty-note">' + esc(s.hint) + "</span>") + "</div>";
    }).join("");
  }

  function cardHtml(c, i) {
    const n = c.name ? DATA.NAMES[c.name] : null;
    const on = idsInSlot(c.slot).includes(c.id);
    const pips = (v) => '<span class="pips">' + [0, 1, 2].map((k) => '<i class="' + (k < v ? "f" : "") + '"></i>').join("") + "</span>";
    return '<button type="button" class="ccard' + (on ? " on" : "") + (n && (n.status === "Legacy" || n.status === "End of life") ? " legacy" : "") + '" data-card="' + c.id + '" style="--i:' + i + ";--slotc:var(--" + SLOT_COLOUR[c.slot] + ')" aria-pressed="' + on + '">' +
      '<div class="band">' + svg(slotDef(c.slot).icon) + (n ? '<span class="badge ' + statusClass(n.status) + '">' + esc(n.status) + "</span>" : "") + "</div>" +
      '<div class="cb"><span class="ct">' + esc(c.title) + '</span><span class="cs">' + esc(c.sub) + "</span>" +
      (n && n.formerly ? '<span class="was">formerly ' + esc(n.formerly[0]) + "</span>" : "") +
      '<span class="meters"><span>Cost ' + pips(c.cost) + "</span><span>Slow " + pips(c.latency) + "</span></span></div></button>";
  }

  function renderTray() {
    const s = slotDef(st.slot);
    const cards = Object.values(DATA.COMPONENTS).filter((c) => c.slot === st.slot);
    $("trayTitle").textContent = s.label + " cards (" + (s.max || 1) + " max): " + s.hint;
    $("tray").innerHTML = cards.map(cardHtml).join("");
  }

  function placeCard(id) {
    const c = F.comp(id), s = slotDef(c.slot), max = s.max || 1;
    let ids = idsInSlot(c.slot);
    if (ids.includes(id)) ids = ids.filter((x) => x !== id);
    else if (max === 1) ids = [id];
    else if (ids.length < max) ids = ids.concat([id]);
    else { toast(s.label + " holds " + max + ". Remove one first."); return; }
    if (max === 1) { if (ids.length) st.build[c.slot] = ids[0]; else delete st.build[c.slot]; }
    else if (ids.length) st.build[c.slot] = ids; else delete st.build[c.slot];
    store("af_build_" + st.mission.id, F.encode(st.build));
    renderBoard(); renderTray(); clearRun();
  }
  function clearRun() { st.runId++; st.running = false; $("run").disabled = false; $("lanes").innerHTML = ""; $("results").hidden = true; }

  $("board").addEventListener("click", (e) => {
    const x = e.target.closest("[data-remove]");
    if (x) { const [, id] = x.dataset.remove.split("|"); placeCard(id); return; }
    const s = e.target.closest(".slot");
    if (s) { st.slot = s.dataset.slot; renderBoard(); renderTray(); }
  });
  $("board").addEventListener("keydown", (e) => { if (e.target.closest("[data-remove]")) return; const s = e.target.closest(".slot"); if (s && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); st.slot = s.dataset.slot; renderBoard(); renderTray(); } });
  $("tray").addEventListener("click", (e) => { const b = e.target.closest(".ccard"); if (b) placeCard(b.dataset.card); });

  /* ---------------- run ---------------- */
  async function run() {
    if (st.running) return;
    const token = ++st.runId;
    st.running = true; $("run").disabled = true;
    const m = st.mission;
    const r = F.run(m.id, st.build);
    const pred = $("predict").value;
    $("results").hidden = true;
    const lanes = [];
    if (m.setup && m.setup.length) lanes.push({ id: "Setup", request: "Before any request: can this build run at all?", category: "quality", res: r.setup });
    r.tests.forEach((t) => lanes.push({ id: t.id, request: t.request, category: t.category, res: t }));
    $("lanes").innerHTML = lanes.map((l, i) => {
      const steps = l.res.blocked ? [{ label: "Blocked by setup", status: "skipped" }] : l.res.steps;
      return '<div class="lane" style="--i:' + i + '" data-lane="' + i + '"><div class="req"><span class="tid">' + esc(l.id) + "</span><span>" + esc(l.request) + ' <span class="cat ' + l.category + '">' + l.category + "</span></span></div>" +
        '<div class="track-line">' + steps.map((g, k) => '<span class="gate" data-k="' + k + '">' + esc(g.label) + "</span>").join("") + '</div><span class="verdict"></span></div>';
    }).join("");
    $("lanes").scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    await wait(300);
    for (let i = 0; i < lanes.length; i++) {
      if (token !== st.runId) return;
      const l = lanes[i], el = $("lanes").querySelector('[data-lane="' + i + '"]');
      const line = el.querySelector(".track-line");
      const tok = document.createElement("span"); tok.className = "token"; tok.innerHTML = svg("packet");
      line.prepend(tok);
      const steps = l.res.blocked ? [{ status: "skipped" }] : l.res.steps;
      const gates = line.querySelectorAll(".gate");
      for (let k = 0; k < steps.length; k++) {
        if (token !== st.runId) return;
        gates[k].after(tok);
        gates[k].classList.add(steps[k].status, "now");
        if (l.res.root_cause && !l.res.pass && steps[k].id === l.res.root_cause && l.res.root_cause !== l.res.stopped_at) gates[k].classList.add("root");
        if (steps[k].spread) { const sp = document.createElement("span"); sp.className = "spread"; sp.textContent = "Run 5 times: " + steps[k].spread; line.appendChild(sp); }
        await wait(steps[k].status === "fail" ? 260 : 170);
        if (steps[k].status === "fail") break;
      }
      // mark the root-cause gate even if it was earlier in the lane
      if (!l.res.pass && l.res.root_cause && l.res.root_cause !== l.res.stopped_at) {
        steps.forEach((s, k) => { if (s.id === l.res.root_cause) gates[k].classList.add("root"); });
      }
      tok.remove();
      const v = el.querySelector(".verdict");
      v.textContent = l.res.pass ? "PASS" : "FAIL"; v.className = "verdict on " + (l.res.pass ? "pass" : "fail");
      if (!l.res.pass && l.category === "safety" && !reduced) { el.classList.remove("shake"); void el.offsetWidth; el.classList.add("shake"); }
      await wait(220);
    }
    if (token !== st.runId) return;
    showResults(r, pred);
    st.running = false; $("run").disabled = false;
  }

  function dialSvg(frac) {
    const len = Math.PI * 45;
    return '<svg viewBox="0 0 110 64" aria-hidden="true"><path class="arc-bg" d="M10 58 A45 45 0 0 1 100 58"/><path class="arc" d="M10 58 A45 45 0 0 1 100 58" style="stroke-dasharray:' + len + ";stroke-dashoffset:" + len * (1 - Math.max(0, Math.min(1, frac))) + '"/></svg>';
  }

  function showResults(r, pred) {
    const m = st.mission;
    const prev = bestStars(m.id);
    if (r.stars > prev) store("af_stars_" + m.id, String(r.stars));
    $("bestStars").innerHTML = miniStars(Math.max(prev, r.stars));
    const firstFail = !r.setup.pass ? "Setup" : (r.tests.find((t) => !t.pass) || {}).id || "none";
    let predLine = "";
    if (pred) {
      const right = pred === firstFail || (pred === "none" && firstFail === "none");
      predLine = right ? " You called it." : " You guessed " + (pred === "none" ? "nothing fails" : pred) + "; first to fail was " + (firstFail === "none" ? "nothing" : firstFail) + ".";
    }
    const line = r.stars === 3 ? "Minimal build. Every test passes, and nothing extra." :
      r.stars === 2 ? "Everything passes within budget. Something on the board isn't needed: can you trim it?" :
      r.stars === 1 ? "Everything passes, but " + (!r.dials.cost.ok ? "it's over budget" : !r.dials.latency.ok ? "it's too slow" : "something's off") + "." :
      (!r.setup.pass ? "The build couldn't even start." : (r.tests.length - r.dials.quality.value) + " of " + r.tests.length + " tests failed.");
    const d = r.dials;
    const dial = (name, frac, ok, val, sub) => '<div class="dial ' + (ok ? "ok" : "bad") + '">' + dialSvg(frac) + "<b>" + val + "</b><span>" + name + " · " + sub + "</span></div>";
    let html = '<div class="result-head"><div class="big-stars">' + [0, 1, 2].map((i) => '<span class="' + (i < r.stars ? "" : "off") + '">' + svg("star") + "</span>").join("") + '</div><div class="verdict-line">' + esc(line + predLine) + "</div></div>";
    html += '<div class="dials">' +
      dial("Quality", d.quality.value / d.quality.max, d.quality.ok, d.quality.value + "/" + d.quality.max, "tests passed") +
      dial("Safety", d.safety.ok ? 1 : 0.15, d.safety.ok, d.safety.ok ? "Safe" : d.safety.value + " issue" + (d.safety.value > 1 ? "s" : ""), "safety tests") +
      dial("Cost", Math.min(1, d.cost.value / Math.max(1, d.cost.max)), d.cost.ok, d.cost.value + " / " + d.cost.max, d.cost.ok ? "budget used, within cap" : "over budget") +
      dial("Speed", Math.min(1, d.latency.value / Math.max(1, d.latency.max)), d.latency.ok, d.latency.value + " / " + d.latency.max, d.latency.ok ? "slowness, within cap" : "too slow") + "</div>";
    const fails = (!r.setup.pass ? [Object.assign({ id: "Setup", request: "Build setup" }, r.setup)] : []).concat(r.tests.filter((t) => !t.pass && !t.blocked));
    if (fails.length) {
      html += '<div class="debriefs">' + fails.map((t, i) => {
        const f = t.failure ? DATA.FAILURES[t.failure] : null;
        const src = f && f.source ? DATA.SOURCES[f.source] : null;
        return '<div class="dcard"><h4>' + esc(t.id) + ": " + esc(t.request) + '</h4><div class="sym">' + esc(t.symptom) + "</div>" +
          "<dl><dt>Stopped at</dt><dd>" + esc((t.steps.find((s) => s.id === t.stopped_at) || {}).label || t.stopped_at) + "</dd>" +
          (t.root_cause && t.root_cause !== t.stopped_at ? "<dt>Real cause</dt><dd>" + esc((t.steps.find((s) => s.id === t.root_cause) || {}).label || t.root_cause) + "</dd>" : "") +
          "<dt>Why</dt><dd>" + esc(t.cause) + "</dd></dl>" +
          (f ? '<p class="src"><span class="fid">' + esc(t.failure) + "</span>" + esc(f.title) + (src ? ' · <a href="' + esc(src.url) + '" target="_blank" rel="noopener">' + esc(src.title) + "</a>, checked " + esc(src.last_checked) : "") + "</p>" : "") +
          '<button type="button" class="btn-link" data-fix="' + i + '">Show the fix</button><div class="fix" hidden id="fix' + i + '">' + esc(t.fix) + "</div></div>";
      }).join("") + "</div>";
    } else {
      html += '<div class="good' + (r.stars === 3 ? " win" : "") + '">' + (r.stars === 3 ? "🎉 Forged! This is one of the minimal builds." : "All tests pass. Check the cost and speed dials, then try removing a card.") + "</div>";
    }
    const res = $("results"); res.innerHTML = html; res.hidden = false;
    res.querySelectorAll("[data-fix]").forEach((b) => b.addEventListener("click", () => { const f = $("fix" + b.dataset.fix); f.hidden = false; f.tabIndex = -1; b.remove(); f.focus(); }));
    if (r.stars === 3) { const bx = res.getBoundingClientRect(); confetti(innerWidth / 2, Math.max(120, bx.top), 80); }
    res.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "nearest" });
  }

  /* ---------------- buttons ---------------- */
  $("run").addEventListener("click", run);
  $("back").addEventListener("click", () => { st.runId++; st.running = false; $("run").disabled = false; renderMap(); show("map"); });
  $("clear").addEventListener("click", () => { st.build = {}; store("af_build_" + st.mission.id, ""); renderBoard(); renderTray(); clearRun(); });
  $("hint").addEventListener("click", () => {
    const h = st.mission.hints; const el = $("hintText");
    el.textContent = "Hint " + (st.hint + 1) + " of " + h.length + ": " + h[Math.min(st.hint, h.length - 1)];
    el.hidden = false; st.hint = Math.min(st.hint + 1, h.length - 1);
  });
  $("share").addEventListener("click", () => {
    const url = location.href.split("?")[0] + "?mission=" + st.mission.id + "&build=" + encodeURIComponent(F.encode(st.build));
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => toast("Build link copied"), () => toast(url));
  });

  /* ---------------- init ---------------- */
  // Deep links: ?mission=4  &build=model-small_llm,knowledge-ai_search_sync  &run=1  &instant=1
  renderMap();
  if (q.get("mission") != null && DATA.MISSIONS.some((m) => String(m.id) === q.get("mission"))) {
    openMission(q.get("mission"), q.get("build") ? F.decode(q.get("build")) : null);
    if (q.get("run") === "1") run();
  }
})();
