/* Pick the AI: UI and motion. Game rules live in engine.js; content in data.js. */
(function () {
  "use strict";

  const DATA = window.DATA, ICONS = window.ICONS;
  const E = window.Engine.createEngine(DATA);
  const $ = (id) => document.getElementById(id);
  const q = new URLSearchParams(location.search);
  const reduced = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) || q.get("instant") === "1";
  const T = (ms) => (reduced ? 0 : ms);
  const wait = (ms) => new Promise((r) => setTimeout(r, T(ms)));
  const TODAY = new Date().toISOString().slice(0, 10);

  const TAG_WORD = { best: "Best pick", works: "Works, but…", wrong: "Not this one", unsafe: "Unsafe!", timeout: "Time's up" };
  const TAG_SHORT = { best: "Best", works: "Works", wrong: "Wrong", unsafe: "Unsafe", timeout: "Time's up" };
  const MODES = {
    practice: { label: "Practice", icon: "idea", desc: "No clock. Pick a deck and take your time." },
    rush: { label: "Rush", icon: "flame", desc: "A clock on every card. Quick perfect answers earn a bonus." },
    daily: { label: "Daily Ten", icon: "star", desc: "The same ten cards for everyone today. Beat your best." },
  };
  const RUN_LENGTH = 10;
  /* Cross-links: the Agent Forge mission where this card's mistake plays out. */
  const FORGE = { hallucination: 0, b_hallucination: 0, hrpolicy: 1, b_prompt_rag_ft: 1, sales: 3, b_one_entry_point: 3, territory: 4, partno: 5,
    a_jira: 6, b_crm_address: 6, masking: 7, a_pii: 7, a_card_guard: 7, a_csv: 9, b_compare_agents: 10, b_support_test_set: 10, b_why_wrong_yesterday: 10,
    a_coding_spend: 11, b_coding_spend: 11, b_bank_residency: 12, b_product_titles: 15, b_structured_output: 15, b_invoice_structured: 15 };
  const ROUND_TITLE = ["Kind of AI", "Databricks feature"];

  const st = { seed: "", order: [], idx: 0, round: 0, picks: [], results: [], score: 0, streak: 0, phase: "start", busy: false,
    mode: "practice", deck: "mixed", timer: null, gen: 0 };
  function store(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable */ } }
  function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  /* ---------------- helpers ---------------- */
  function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function svg(name, cls) { return '<svg class="' + (cls || "") + '" viewBox="0 0 64 64" aria-hidden="true">' + (ICONS[name] || "") + "</svg>"; }
  const kindIcon = (k) => DATA.KINDS[k].icon;
  const statusClass = (s) => "s-" + String(s).split(" ")[0];
  function show(id) { ["start", "game", "end"].forEach((s) => { $(s).hidden = s !== id; }); window.scrollTo({ top: 0 }); }

  function countTo(el, to) {
    const from = Number(el.textContent) || 0;
    if (reduced || from === to) { el.textContent = to; return; }
    const t0 = performance.now(), dur = 600;
    (function step(now) {
      const k = Math.min(1, (now - t0) / dur);
      el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
    })(t0);
  }
  function bump(el) { el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); }

  function confetti(x, y, n) {
    if (reduced) return;
    const colors = ["#ffc93c", "#ff6b6b", "#3d8bff", "#16b5a5", "#8e5cf0", "#5fd49a", "#ff7ac6"];
    for (let i = 0; i < n; i++) {
      const c = document.createElement("i");
      c.className = "confetti";
      const a = Math.random() * Math.PI * 2, d = 120 + Math.random() * 260;
      c.style.left = x + "px"; c.style.top = y + "px";
      c.style.background = colors[i % colors.length];
      c.style.setProperty("--dx", Math.cos(a) * d + "px");
      c.style.setProperty("--dy", Math.sin(a) * d + 160 + "px");
      c.style.setProperty("--rot", (Math.random() * 720 - 360) + "deg");
      $("fx").appendChild(c);
      setTimeout(() => c.remove(), 1300);
    }
  }
  function floatPoints(el, text) {
    if (reduced) return;
    const r = el.getBoundingClientRect();
    const f = document.createElement("span");
    f.className = "float-pts"; f.textContent = text;
    f.style.left = r.left + r.width / 2 - 20 + "px"; f.style.top = r.top - 10 + "px";
    $("fx").appendChild(f);
    setTimeout(() => f.remove(), 1100);
  }

  /* ---------------- start screen ---------------- */
  function renderFloaters() {
    const spots = [["ml", 6, 4], ["fn", 87, 3], ["search", 44, -2], ["rag", 2, 24], ["sql", 92, 24], ["agent", 4, 88], ["noai", 90, 88], ["idea", 72, 98]];
    $("floaters").innerHTML = spots.map(([k, x, y], i) =>
      '<div class="floater" style="left:' + x + "%;top:" + y + "%;animation-delay:" + (i * 0.4) + 's">' + svg(k) + "</div>").join("");
  }

  /* ---------------- run ---------------- */
  function startRun(seed, firstCard) {
    stopTimer();
    st.gen++;
    st.seed = seed;
    st.order = firstCard ? E.deal(seed) : E.deal(seed, RUN_LENGTH, st.mode === "practice" ? st.deck : "mixed");
    if (firstCard && st.order.includes(firstCard)) st.order = [firstCard].concat(st.order.filter((id) => id !== firstCard));
    st.idx = 0; st.results = []; st.score = 0; st.streak = 0;
    $("score").textContent = "0"; $("streak").textContent = "0"; setFlame(0);
    $("cardT").textContent = st.order.length;
    $("modePill").textContent = MODES[st.mode].label;
    $("timerPill").hidden = st.mode !== "rush";
    show("game");
    showCard();
  }

  /* ---------------- Rush clock ---------------- */
  function stopTimer() { if (st.timer && !st.timer.stopped) { cancelAnimationFrame(st.timer.raf); st.timer.stopped = performance.now(); } }
  function startTimer() {
    if (st.timer) cancelAnimationFrame(st.timer.raf);
    st.timer = null;
    if (st.mode !== "rush") return;
    const total = E.rushSeconds(st.order[st.idx]) * 1000;
    st.timer = { start: performance.now(), total: total, raf: 0, stopped: 0 };
    const ring = $("timerRing"), num = $("timerNum"), pill = $("timerPill");
    const C = 2 * Math.PI * 15;
    ring.style.strokeDasharray = C;
    (function tick() {
      if (!st.timer || st.timer.stopped) return;
      const left = Math.max(0, st.timer.total - (performance.now() - st.timer.start));
      num.textContent = Math.ceil(left / 1000);
      ring.style.strokeDashoffset = C * (1 - left / st.timer.total);
      pill.classList.toggle("hurry", left < 5000);
      if (left <= 0) {
        if (st.busy) { st.timer.raf = requestAnimationFrame(tick); return; } // a pick is landing; let it finish first
        timeUp(); return;
      }
      st.timer.raf = requestAnimationFrame(tick);
    })();
  }
  function msUsed() { return st.timer ? (st.timer.stopped || performance.now()) - st.timer.start : 0; }
  async function timeUp() {
    if (st.phase !== "pick" || st.busy) return;
    const gen = st.gen;
    stopTimer();
    st.busy = true;
    const c = E.card(st.order[st.idx]);
    while (st.picks.length < c.rounds.length) {
      const slot = $("slot" + st.picks.length);
      slot.className = "tray-slot filled";
      slot.innerHTML = '<div class="tray-chip tag-timeout"><span class="ico" style="background:var(--line-soft)">⏱</span>Time\'s up</div>';
      st.picks.push(null);
    }
    $("options").querySelectorAll(".opt").forEach((b) => { b.classList.add("locked", "dismiss"); });
    await wait(450);
    if (gen !== st.gen) return;
    reveal();
  }

  function setFlame(n) { $("flame").style.setProperty("--flame", String(Math.min(1.5, 0.7 + n * 0.2))); }

  function showCard() {
    const c = E.card(st.order[st.idx]);
    st.round = 0; st.picks = []; st.phase = "pick"; st.busy = false;
    $("cardN").textContent = st.idx + 1;
    $("deckLeft").textContent = st.order.length - st.idx - 1 + " left";
    const tierName = ["Concept", "Warm-up", "Core", "Twist"][c.tier];
    const p = $("problem");
    p.className = "problem";
    p.innerHTML = '<div class="kicker"><span class="kick">' + esc(c.team) + "</span>" + (c.team === tierName ? "" : '<span class="tier">' + tierName + "</span>") + "</div>" +
      "<h2>" + esc(c.problem) + '</h2><div class="chips">' + c.chips.map((x) => '<span class="chip">' + esc(x) + "</span>").join("") + "</div>";
    void p.offsetWidth; p.classList.add("in");
    ["slot0", "slot1"].forEach((id, i) => {
      const s = $(id);
      s.className = "tray-slot"; s.hidden = i >= c.rounds.length;
      s.innerHTML = "<span>" + ROUND_TITLE[i] + "</span>";
    });
    $("reveal").hidden = true; $("reveal").innerHTML = "";
    renderRound();
    startTimer();
    if (st.idx > 0) { const first = $("options").querySelector(".opt"); if (first) first.focus({ preventScroll: true }); }
  }

  function optionHtml(c, roundIdx, o, i, opts) {
    const k = DATA.KINDS[o.kind];
    const prod = o.product ? DATA.NAMES[o.product] : null;
    const prodHtml = prod ? '<div class="prod"><span class="badge ' + statusClass(prod.status) + '">' + esc(prod.status) + "</span>" +
      (prod.formerly ? "<span>formerly " + esc(prod.formerly[0]) + "</span>" : "") + "</div>" : "";
    return '<button type="button" class="opt k-' + o.kind + (opts.deal ? " deal" : "") + (opts.locked ? " locked" : "") + '" data-opt="' + esc(o.id) + '" style="--i:' + i + '"' +
      ' aria-label="Option ' + (i + 1) + ": " + esc(o.title) + ". " + esc(o.sub) + (prod ? ". " + esc(prod.name) + ", " + esc(prod.status) : "") + '">' +
      '<div class="face front"><div class="band"><span class="kind">' + esc(k.label) + "</span>" + (opts.locked ? "" : '<span class="key">' + (i + 1) + "</span>") +
      svg(kindIcon(o.kind), "big") + '</div><div class="body"><div class="title">' + esc(o.title) + '</div><div class="sub">' + esc(o.sub) + "</div>" + prodHtml + "</div></div>" +
      '<div class="face back tag-' + o.tag + '" aria-hidden="true">' + (opts.mine ? '<span class="mine">Your pick</span>' : "") +
      '<div class="verdict">' + TAG_WORD[o.tag] + "</div><p><b>" + esc(o.title) + ".</b> " + esc(o.why) + '</p><span class="stamp">' + (o.tag === "unsafe" ? "⚠ 0" : "+" + DATA.POINTS[o.tag]) + "</span></div></button>";
  }

  function renderRound() {
    const c = E.card(st.order[st.idx]);
    const r = c.rounds[st.round];
    const label = c.rounds.length === 1 ? r.prompt : "Round " + (st.round + 1) + ": " + r.prompt;
    $("ribbon").innerHTML = '<span class="swap">' + esc(label) + "</span>";
    const order = E.optionOrder(st.seed, c.id, st.round);
    $("options").classList.remove("revealing");
    $("options").innerHTML = order.map((id, i) => optionHtml(c, st.round, r.options.find((o) => o.id === id), i, { deal: true })).join("");
    st.busy = false;
  }

  /* Fly a copy of the chosen card's front into the tray slot. */
  async function flyToSlot(btn, slot) {
    const front = btn.querySelector(".front");
    const a = front.getBoundingClientRect(), b = slot.getBoundingClientRect();
    if (!reduced) {
      const fly = document.createElement("div");
      fly.className = "flyer opt " + [...btn.classList].filter((x) => x.indexOf("k-") === 0).join(" ");
      fly.style.left = a.left + "px"; fly.style.top = a.top + "px"; fly.style.width = a.width + "px"; fly.style.height = a.height + "px";
      fly.innerHTML = front.outerHTML;
      document.body.appendChild(fly);
      void fly.offsetWidth;
      const sx = b.width / a.width, sy = b.height / a.height;
      fly.style.transformOrigin = "0 0";
      fly.style.transform = "translate(" + (b.left - a.left) + "px," + (b.top - a.top) + "px) scale(" + sx + "," + sy + ") rotate(4deg)";
      fly.style.opacity = "0.2";
      await wait(560);
      fly.remove();
    }
  }

  async function pick(optId) {
    if (st.phase !== "pick" || st.busy) return;
    const gen = st.gen;
    st.busy = true;
    if (E.card(st.order[st.idx]).rounds.length === st.round + 1) stopTimer();
    const c = E.card(st.order[st.idx]);
    const o = c.rounds[st.round].options.find((x) => x.id === optId);
    const btns = [...$("options").querySelectorAll(".opt")];
    const chosen = btns.find((b) => b.dataset.opt === optId);
    btns.forEach((b) => {
      b.classList.add("locked"); b.classList.remove("deal");
      if (b !== chosen) { b.style.setProperty("--rot", (Math.random() * 24 - 12) + "deg"); b.classList.add("dismiss"); }
    });
    chosen.classList.add("chosen");
    await wait(320);
    if (gen !== st.gen) return;
    const slot = $("slot" + st.round);
    await flyToSlot(chosen, slot);
    if (gen !== st.gen) return;
    slot.className = "tray-slot filled";
    slot.innerHTML = '<div class="tray-chip"><span class="ico" style="background:var(--' + o.kind + ')">' + svg(kindIcon(o.kind)) + "</span>" + esc(o.title) + "</div>";
    st.picks.push(optId);
    if (st.round + 1 < c.rounds.length) {
      st.round++;
      await wait(120);
      if (gen !== st.gen) return;
      renderRound();
      const first = $("options").querySelector(".opt");
      if (first) first.focus({ preventScroll: true });
    } else {
      stopTimer();
      reveal();
    }
  }

  /* ---------------- reveal ---------------- */
  function srcLine(productId) {
    const n = DATA.NAMES[productId];
    if (!n) return "";
    const s = DATA.SOURCES[n.source];
    const stale = E.isStale(n.source, TODAY);
    return "<div>" + '<span class="badge ' + statusClass(n.status) + '">' + esc(n.status) + "</span> <b>" + esc(n.name) + "</b>" +
      (n.formerly ? " (formerly " + esc(n.formerly.join(", ")) + ")" : "") + (n.note ? ". " + esc(n.note) : "") +
      ' <a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.title) + "</a>, checked " + esc(s.last_checked) +
      (stale ? ' <span class="stale">Check before relying on this</span>' : "") + "</div>";
  }

  async function reveal() {
    const gen = st.gen;
    st.phase = "reveal";
    const c = E.card(st.order[st.idx]);
    const res = E.scoreCard(c.id, st.picks, st.streak);
    res.speedBonus = st.mode === "rush" ? E.speedBonus(res, msUsed()) : 0;
    res.points += res.speedBonus;
    st.results.push(res);

    // all rounds, every card face down, then flip in sequence
    $("ribbon").innerHTML = '<span class="swap">Flip! Here\'s how every option scores</span>';
    let html = "";
    c.rounds.forEach((r, ri) => {
      const order = E.optionOrder(st.seed, c.id, ri);
      if (c.rounds.length > 1) html += '<p class="ribbon" style="grid-column:1/-1;margin:8px 0 0"><span>' + ROUND_TITLE[ri] + "</span></p>";
      html += order.map((id, i) => {
        const o = r.options.find((x) => x.id === id);
        return optionHtml(c, ri, o, ri * 4 + i, { locked: true, mine: st.picks[ri] === id }).replace('class="opt', 'class="opt' + (st.picks[ri] === id ? " picked" : ""));
      }).join("");
    });
    $("options").innerHTML = html;
    $("options").classList.add("revealing");
    await wait(80);
    const cards = [...$("options").querySelectorAll(".opt")];
    cards.forEach((b, i) => setTimeout(() => {
      b.classList.add("flipped");
      b.querySelector(".back").removeAttribute("aria-hidden");
      const tag = (b.querySelector(".back").className.match(/tag-(\w+)/) || [])[1];
      b.setAttribute("aria-label", TAG_WORD[tag] + ": " + b.getAttribute("aria-label").replace(/^Option \d+: /, "") + (b.classList.contains("picked") ? " (your pick)" : ""));
    }, T(i * 120)));

    // tray chips take their verdict colour
    res.rounds.forEach((rr, i) => { const chip = $("slot" + i).querySelector(".tray-chip"); if (chip) chip.classList.add("tag-" + rr.tag); });

    await wait(cards.length * 120 + 350);
    if (gen !== st.gen) return;

    // score, streak, effects
    st.score += res.points; st.streak = res.streak;
    countTo($("score"), st.score);
    $("streak").textContent = st.streak; setFlame(st.streak); bump($("streakPill"));
    floatPoints($("score"), "+" + res.points);
    const pr = $("problem").getBoundingClientRect();
    if (res.perfect) confetti(pr.left + pr.width / 2, pr.top + pr.height / 2, 60);
    if (res.unsafe) { const g = $("game"); g.classList.remove("shake"); void g.offsetWidth; g.classList.add("shake"); }

    // explanation panel
    let v = '<div class="verdicts">';
    res.rounds.forEach((rr, i) => {
      const best = c.rounds[i].options.find((o) => o.tag === "best");
      const mine = rr.option || { title: "No answer", why: "The clock ran out before you picked.", product: null };
      v += '<div class="vcard"><h3>' + (c.rounds.length > 1 ? ROUND_TITLE[i] : "Your answer") + '</h3><div class="vline"><span class="vtag tag-' + rr.tag + '">' + TAG_SHORT[rr.tag] + "</span><b>" + esc(mine.title) + "</b></div>" +
        "<p>" + esc(mine.why) + "</p>" +
        (rr.tag !== "best" ? '<div class="alt"><div class="vline"><span class="vtag tag-best">Best</span><b>' + esc(best.title) + "</b></div><p>" + esc(best.why) + "</p></div>" : "") +
        '<div class="srcs">' + [mine.product, rr.tag !== "best" ? best.product : null].filter(Boolean).filter((x, j, a) => a.indexOf(x) === j).map(srcLine).join("") + "</div></div>";
    });
    v += "</div>";
    v += '<div class="watch"><b>Watch out:</b> ' + esc(c.watch) + "</div>";
    if (FORGE[c.id] != null) v += '<p class="forge-link"><a href="../agent-forge/index.html?mission=' + FORGE[c.id] + '">See this go right (or wrong) in Agent Forge, mission ' + FORGE[c.id] + " ⟶</a></p>";
    const bonus = [];
    if (res.noAiBonus) bonus.push("+" + res.noAiBonus + " no-AI bonus");
    if (res.streakBonus) bonus.push("+" + res.streakBonus + " streak bonus");
    if (res.speedBonus) bonus.push("+" + res.speedBonus + " speed bonus");
    if (res.unsafe) bonus.push("unsafe pick: streak lost");
    if (res.timedOut) bonus.push("out of time: streak lost");
    const last = st.idx + 1 >= st.order.length;
    v += '<div class="reveal-bar"><div class="gain">+' + res.points + " point" + (res.points === 1 ? "" : "s") + (bonus.length ? "<small>" + esc(bonus.join(", ")) + "</small>" : "") + "</div>" +
      '<button class="btn btn-big" id="next" type="button">' + (last ? "See your results" : "Next card") + "</button></div>";
    const rv = $("reveal");
    rv.innerHTML = v; rv.hidden = false;
    $("next").addEventListener("click", next);
    $("next").focus({ preventScroll: true });
    rv.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "nearest" });
  }

  async function next() {
    if (st.phase !== "reveal") return;
    st.phase = "moving";
    const p = $("problem");
    p.classList.remove("in"); p.classList.add("out");
    const gen = st.gen;
    await wait(380);
    if (gen !== st.gen) return;
    st.idx++;
    if (st.idx >= st.order.length) showEnd(); else { window.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" }); showCard(); }
  }

  /* ---------------- end ---------------- */
  function showEnd() {
    st.phase = "end";
    show("end");
    const n = E.stars(st.results);
    $("stars").innerHTML = [0, 1, 2].map((i) => '<span class="s' + (i < n ? "" : " off") + '">' + svg("star") + "</span>").join("") +
      '<span class="visually-hidden">' + n + " of 3 stars</span>";
    $("finalScore").textContent = "0"; countTo($("finalScore"), st.score);
    const perfect = st.results.filter((r) => r.perfect).length;
    const unsafe = st.results.filter((r) => r.unsafe).length;
    let tail = "";
    if (st.mode === "daily") {
      const key = "pta_daily_" + TODAY, prev = Number(load(key) || 0);
      if (st.score > prev) store(key, String(st.score));
      tail = st.score > prev ? " New best for today!" : " Your best today: " + prev + ".";
    }
    $("endTitle").textContent = MODES[st.mode].label + (st.mode === "practice" ? ": " + E.DECKS[st.deck].label : "") + " complete!";
    $("endSub").textContent = perfect + " of " + st.results.length + " cards perfect." + (unsafe ? " " + unsafe + " unsafe pick" + (unsafe > 1 ? "s" : "") + ": read those cards again." : " No unsafe picks.") + tail;
    $("recap").innerHTML = st.results.map((r, i) => {
      const c = E.card(r.cardId);
      return '<div class="rc" style="--i:' + i + '"><span class="pts">+' + r.points + '</span><div class="q">' + esc(c.problem) + '</div><div class="tags">' +
        r.rounds.map((rr) => '<span class="vtag tag-' + rr.tag + '">' + TAG_SHORT[rr.tag] + "</span>").join("") + "</div></div>";
    }).join("");
    if (n === 3) setTimeout(() => confetti(innerWidth / 2, 200, 90), T(700));
  }

  /* ---------------- input ---------------- */
  $("options").addEventListener("click", (e) => { const b = e.target.closest(".opt"); if (b && !b.classList.contains("locked")) pick(b.dataset.opt); });
  $("options").addEventListener("pointermove", (e) => {
    const b = e.target.closest(".opt");
    if (!b || b.classList.contains("locked") || reduced) return;
    const r = b.getBoundingClientRect();
    b.style.setProperty("--ry", ((e.clientX - r.left) / r.width - 0.5) * 16 + "deg");
    b.style.setProperty("--rx", -((e.clientY - r.top) / r.height - 0.5) * 12 + "deg");
  });
  $("options").addEventListener("pointerleave", () => $("options").querySelectorAll(".opt").forEach((b) => { b.style.setProperty("--rx", "0deg"); b.style.setProperty("--ry", "0deg"); }), true);
  document.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (st.phase === "pick" && /^[1-4]$/.test(e.key)) {
      const b = $("options").querySelectorAll(".opt")[Number(e.key) - 1];
      if (b) pick(b.dataset.opt);
    }
  });
  function seedFor() { return st.mode === "daily" ? "daily:" + TODAY : String(Date.now()); }
  $("deal").addEventListener("click", () => startRun(st.mode !== "daily" && q.get("seed") ? q.get("seed") : seedFor()));
  $("again").addEventListener("click", () => startRun(seedFor()));
  $("home").addEventListener("click", () => { stopTimer(); st.gen++; st.busy = false; });

  /* mode + deck pickers */
  function renderModes() {
    $("modes").innerHTML = Object.keys(MODES).map((m) =>
      '<button type="button" class="mode" data-mode="' + m + '" aria-pressed="' + (st.mode === m) + '">' + svg(MODES[m].icon, "mode-ico") +
      "<b>" + esc(MODES[m].label) + "</b><span>" + esc(MODES[m].desc) + "</span></button>").join("");
    $("decks").hidden = st.mode !== "practice";
    $("decks").innerHTML = '<span class="decks-label">Deck</span>' + ["mixed", "concepts", "core", "twists"].map((d) => {
      const n = E.deal("count", 0, d).length;
      return '<button type="button" class="deck-chip" data-deck="' + d + '" aria-pressed="' + (st.deck === d) + '"' + (n ? "" : " disabled") + ">" + esc(E.DECKS[d].label) + " <small>" + n + "</small></button>";
    }).join("");
    const best = load("pta_daily_" + TODAY);
    $("dailyNote").hidden = st.mode !== "daily";
    $("dailyNote").textContent = "Today's deal: " + TODAY + (best ? ". Your best today: " + best + "." : ".");
  }
  $("modes").addEventListener("click", (e) => { const b = e.target.closest(".mode"); if (b) { st.mode = b.dataset.mode; store("pta_mode", st.mode); renderModes(); } });
  $("decks").addEventListener("click", (e) => { const b = e.target.closest(".deck-chip"); if (b && !b.disabled) { st.deck = b.dataset.deck; store("pta_deck", st.deck); renderModes(); } });
  $("home").addEventListener("click", () => { st.phase = "start"; show("start"); });

  /* ---------------- init ---------------- */
  $("checked").textContent = DATA.CHECKED;
  st.mode = q.get("mode") || load("pta_mode") || "practice";
  st.deck = q.get("deck") || load("pta_deck") || "mixed";
  if (!MODES[st.mode]) st.mode = "practice";
  if (!E.DECKS[st.deck]) st.deck = "mixed";
  renderModes();
  $("cardCount").textContent = DATA.CARDS.length;
  $("flame").innerHTML = svg("flame");
  renderFloaters();
  // Deep links: ?seed=abc  ?card=fraud  &picks=ml,serve (auto-play that card)  &instant=1
  if ((q.get("card") && DATA.CARDS.some((c) => c.id === q.get("card"))) || q.get("play") === "1") {
    startRun(q.get("seed") || "demo", q.get("card"));
    const pc = E.card(st.order[0]);
    const picks = (q.get("picks") || "").split(",").filter(Boolean).filter((p, i) => pc.rounds[i] && pc.rounds[i].options.some((o) => o.id === p));
    (async () => { for (const p of picks) { await wait(700); await pick(p); } })();
  }
  // Test hook: ?autoplay=best|mixed plays the whole run (used for screenshots and smoke tests)
  if (q.get("autoplay")) {
    (async () => {
      startRun(q.get("seed") || "demo");
      for (let i = 0; i < st.order.length; i++) {
        const c = E.card(st.order[st.idx]);
        for (let r = 0; r < c.rounds.length; r++) {
          const opts = c.rounds[r].options;
          const o = q.get("autoplay") === "best" || i % 3 ? opts.find((x) => x.tag === "best") : opts.find((x) => x.tag !== "best");
          await wait(50); await pick(o.id);
        }
        await wait(50); await next();
      }
    })();
  }
})();
