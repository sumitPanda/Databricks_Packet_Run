/* Pick the AI engine: pure functions, no DOM. */
(function (root) {
  "use strict";

  /* Small seeded RNG so a seed always deals the same run. */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hashSeed(s) {
    let h = 2166136261;
    for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  function createEngine(DATA) {
    const byId = {};
    DATA.CARDS.forEach((c) => { byId[c.id] = c; });

    function card(id) {
      const c = byId[id];
      if (!c) throw new Error("Unknown card: " + id);
      return c;
    }

    function shuffle(arr, rnd) {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      return a;
    }

    /* Decks a run can draw from. */
    const DECKS = {
      mixed: { label: "Mixed", tiers: [0, 1, 2, 3], concepts: 2 },
      concepts: { label: "Concepts", tiers: [0] },
      core: { label: "Core", tiers: [1, 2] },
      twists: { label: "Twists", tiers: [3] },
      all: { label: "Every card", tiers: [0, 1, 2, 3] },
    };

    /* Deal a run. Mixed decks open with up to `concepts` concept cards as a warm-up, then shuffle the rest.
     * With no n, every card in the deck is dealt (concepts first). */
    function deal(seed, n, deckId) {
      const deck = DECKS[deckId || "all"];
      const rnd = mulberry32(hashSeed(seed + ":" + (deckId || "all")));
      const pool = DATA.CARDS.filter((c) => deck.tiers.includes(c.tier));
      const concepts = shuffle(pool.filter((c) => c.tier === 0).map((c) => c.id), rnd);
      const rest = shuffle(pool.filter((c) => c.tier !== 0).map((c) => c.id), rnd);
      if (!n) return concepts.concat(rest);
      if (deck.tiers.length === 1) return (concepts.length ? concepts : rest).slice(0, n);
      const k = Math.min(deck.concepts == null ? concepts.length : deck.concepts, concepts.length, n);
      const head = concepts.slice(0, k);
      const tail = shuffle(rest.concat(concepts.slice(k)), rnd);
      return head.concat(tail).slice(0, n);
    }

    /* Option order inside a round, shuffled by seed + card + round so the best answer moves around. */
    function optionOrder(seed, cardId, roundIdx) {
      const opts = card(cardId).rounds[roundIdx].options.map((o) => o.id);
      const rnd = mulberry32(hashSeed(seed + ":" + cardId + ":" + roundIdx));
      for (let i = opts.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [opts[i], opts[j]] = [opts[j], opts[i]]; }
      return opts;
    }

    function scoreRound(cardId, roundIdx, optionId) {
      if (optionId == null) return { tag: "timeout", points: 0, option: null };
      const option = card(cardId).rounds[roundIdx].options.find((o) => o.id === optionId);
      if (!option) throw new Error("Unknown option " + optionId + " on " + cardId);
      return { tag: option.tag, points: DATA.POINTS[option.tag], option: option };
    }

    /* picks: one option id per round. streak: perfect cards in a row before this one. */
    function scoreCard(cardId, picks, streak) {
      const c = card(cardId);
      if (picks.length !== c.rounds.length) throw new Error("Need " + c.rounds.length + " picks for " + cardId);
      const rounds = picks.map((p, i) => scoreRound(cardId, i, p));
      const base = rounds.reduce((s, r) => s + r.points, 0);
      const perfect = rounds.every((r) => r.tag === "best");
      const unsafe = rounds.some((r) => r.tag === "unsafe");
      const noAiBonus = c.noAiBonus && rounds[0].tag === "best" ? 2 : 0;
      const timedOut = rounds.some((r) => r.tag === "timeout");
      const newStreak = perfect ? (streak || 0) + 1 : 0;
      const streakBonus = perfect && newStreak >= 3 ? 2 : perfect && newStreak === 2 ? 1 : 0;
      return { cardId: cardId, rounds: rounds, base: base, noAiBonus: noAiBonus, streakBonus: streakBonus,
        points: base + noAiBonus + streakBonus, perfect: perfect, unsafe: unsafe, timedOut: timedOut, streak: newStreak };
    }

    /* Rush mode: time per card, and a +1 speed bonus for a perfect card answered in the first half. */
    function rushSeconds(cardId) { return card(cardId).rounds.length === 1 ? 15 : 30; }
    function speedBonus(result, msUsed) {
      return result.perfect && msUsed <= rushSeconds(result.cardId) * 500 ? 1 : 0;
    }

    function maxBase(cardIds) {
      return cardIds.reduce((s, id) => s + card(id).rounds.length * DATA.POINTS.best + (card(id).noAiBonus ? 2 : 0), 0);
    }

    /* Stars from the share of base points (bonuses excluded, so they can't hide wrong answers). */
    function stars(results) {
      const got = results.reduce((s, r) => s + r.base + r.noAiBonus, 0);
      const max = maxBase(results.map((r) => r.cardId));
      const share = max ? got / max : 0;
      return share >= 0.85 ? 3 : share >= 0.6 ? 2 : share >= 0.35 ? 1 : 0;
    }

    function daysSince(dateStr, today) {
      return Math.floor((new Date(today) - new Date(dateStr)) / 86400000);
    }
    /* A source older than 90 days shows "Check before relying on this". */
    function isStale(sourceId, today) {
      const s = DATA.SOURCES[sourceId];
      return !s || daysSince(s.last_checked, today) > 90;
    }

    return { DECKS: DECKS, rushSeconds: rushSeconds, speedBonus: speedBonus, card: card, deal: deal, optionOrder: optionOrder, scoreRound: scoreRound, scoreCard: scoreCard, maxBase: maxBase, stars: stars, isStale: isStale };
  }

  if (typeof module !== "undefined" && module.exports) module.exports = { createEngine: createEngine };
  else root.Engine = { createEngine: createEngine };
})(typeof window !== "undefined" ? window : globalThis);
