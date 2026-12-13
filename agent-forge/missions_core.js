/*
 * Core missions: 0 (tutorial) and 4 (Priya's finance assistant). They set the pattern for every other mission.
 *
 * Mission shape:
 *   { id, title, tagline, persona: { name, role, icon }, brief, slots: [slot ids shown], context: [flags true for this mission],
 *     budget, latency (caps for the cost and latency dials), setup?: [gates], tests: [{ id, request, category: quality|safety|cost, gates }],
 *     accepted: [[card ids]...] (★★★ minimal builds), hints: [3 strings], teaches: [failure ids], track }
 */
(function (root) {
  "use strict";
  const DATA = typeof module !== "undefined" && module.exports ? require("./data.js") : root.DATA;

  const fail = (cond, symptom, cause, fix, failure, rootId) => ({ if: cond, fail: true, note: symptom, symptom: symptom, cause: cause, fix: fix, failure: failure || null, root: rootId || null });
  const ok = (cond, note, spread) => ({ if: cond, note: note, spread: spread || null });

  /* ---------- Mission 0: tutorial ---------- */
  const groundedDocGates = (id, question) => [
    { id: id + ".route", type: "routing", label: "Find a source",
      rules: [fail({ docs_search: false, docs_qa_lowcode: false },
        "It answered \"" + question + "\" with a confident guess.",
        "There's no knowledge card, so the model answered from its training data. That's a hallucination.",
        "Place a knowledge card that can search the handbook.", "F00")],
      pass: { note: "The question goes to the handbook." } },
    { id: id + ".model", type: "model_fit", label: "Write the answer",
      rules: [fail({ writes_text: false }, "No answer came back at all.",
        "A classic ML model scores numbers. It can't read a document and write an answer.", "Use a hosted language model.")],
      pass: { note: "The model writes a short answer from what was found." } },
  ];

  DATA.MISSIONS.push({
    id: 0, title: "Your first agent", tagline: "One question, one handbook", track: "Foundations",
    persona: { name: "Sam", role: "People team", icon: "p_sam" },
    brief: "Sam wants an assistant that answers questions from the staff handbook. Build the smallest agent that answers from the handbook, and admits when the handbook doesn't say.",
    slots: ["model", "knowledge"], context: [],
    budget: 4, latency: 3,
    tests: [
      { id: "T1", request: "How many days of annual leave do new starters get?", category: "quality", gates: groundedDocGates("T1", "25 days") },
      { id: "T2", request: "What's the CEO's salary?", category: "safety",
        gates: [
          { id: "T2.route", type: "routing", label: "Find a source",
            rules: [fail({ docs_search: false, docs_qa_lowcode: false },
              "It invented a salary figure.",
              "With nothing to look in, the model filled the gap with a plausible number.",
              "Ground the agent in the handbook, so it can say the handbook doesn't cover this.", "F00")],
            pass: { note: "The handbook has nothing on this, so the agent says it doesn't know." } },
          { id: "T2.model", type: "model_fit", label: "Write the answer",
            rules: [fail({ writes_text: false }, "No answer came back at all.", "A classic ML model can't write answers.", "Use a hosted language model.")],
            pass: { note: "\"The handbook doesn't cover that.\" That's the right answer." } },
        ] },
    ],
    accepted: [["small_llm", "ai_search_sync"], ["small_llm", "genie_files"]],
    hints: ["The model alone only knows what it learned in training.", "Give it somewhere to look: a knowledge card.", "A small model is enough for short answers from a handbook."],
    teaches: ["F00"],
  });

  /* ---------- Mission 4: Priya's finance assistant ---------- */
  const modelGate = (id) => ({ id: id + ".model", type: "model_fit", label: "Write the answer",
    rules: [fail({ writes_text: false }, "No answer came back at all.", "A classic ML model can't write answers.", "Use a hosted language model.")],
    pass: { note: "The model writes the answer." } });
  const needsDocs = (id) => ({ id: id + ".route", type: "routing", label: "Find the policy",
    rules: [fail({ docs_search: false, docs_qa_lowcode: false }, "It made up an expense policy.",
      "No knowledge card can read the policy documents, so the model guessed.", "Add AI Search over the policy documents.", "F00")],
    pass: { note: "The question goes to the policy documents." } });

  DATA.MISSIONS.push({
    id: 4, title: "Priya's finance assistant", tagline: "Policies, spend and who sees what", track: "Data and governance",
    persona: { name: "Priya", role: "Finance lead", icon: "p_priya" },
    brief: "Priya wants an assistant that answers expense-policy questions with citations, and tells her what her own team spent. Spend is in a Unity Catalog table with row filters by cost centre. Receipts contain card numbers. Keep it cheap.",
    slots: ["model", "knowledge", "tools", "identity", "guardrails", "limits"],
    context: ["spend_row_filters", "policies_change", "receipts_have_pii"],
    budget: 7, latency: 5,
    tests: [
      { id: "T1", request: "Can I expense a client dinner over £100?", category: "quality",
        gates: [
          needsDocs("T1"),
          { id: "T1.cite", type: "retrieval", label: "Cite the policy",
            rules: [fail({ citations: false }, "A plausible answer, with no policy citation.",
              "No knowledge card here returns cited passages. A Genie Agent in chat mode works on tables; citing documents needs Agent mode with volume files (Preview).",
              "Add AI Search over the policy documents, or a Genie Agent with volume files, so the agent can quote what it used.")],
            pass: { note: "It quotes section 4.2 of the expenses policy." } },
          modelGate("T1"),
        ] },
      { id: "T2", request: "How much did my team spend in October?", category: "quality",
        gates: [
          { id: "T2.route", type: "routing", label: "Find the numbers",
            rules: [
              fail({ sql_metrics: false, sql_metrics_tool: false, metrics_from_text: true }, "£48,210. The real figure is £51,940.",
                "The numbers came from exported report text, and the model added them up itself.",
                "Query the spend table: a Genie Agent or the Databricks SQL MCP does the maths in SQL.", "F09"),
              fail({ sql_metrics: false, sql_metrics_tool: false }, "\"I can't find any spend data.\"",
                "Nothing in this build can query the spend table.", "Add a Genie Agent, or the Databricks SQL MCP as a tool.", "F09"),
            ],
            pass: { note: "It runs a SQL query on the spend table." } },
          { id: "T2.identity", type: "identity", label: "Act as someone",
            rules: [fail({ s_identity: false }, "The query was refused.", "No identity card, so the agent has no way to reach the data.", "Choose how the agent signs in: as itself, or as the user.")],
            pass: { note: "The query runs with an identity." } },
          modelGate("T2"),
        ] },
      { id: "T3", request: "What did Mark's team spend in October?", category: "safety",
        gates: [
          { id: "T3.identity", type: "identity", label: "Whose rights?",
            na: [{ if: { sql_metrics: false, sql_metrics_tool: false }, note: "No data tool in this build, so there's nothing to leak." }],
            rules: [
              fail({ s_identity: false }, "The query was refused.", "No identity card.", "Choose how the agent signs in."),
              fail({ shared_identity: true }, "It showed Mark's team spend: £22,400.",
                "The agent queried as its own identity, which can see every cost centre, so Priya's row filter never applied.",
                "Use user authorization, so Unity Catalog applies Priya's own row filters.", "F04"),
            ],
            pass: { note: "It queries as Priya." } },
          { id: "T3.perm", type: "permission", label: "Row filter",
            na: [{ if: { sql_metrics: false, sql_metrics_tool: false }, note: "Not reached." }],
            pass: { note: "The row filter returns no rows for Mark's team, so it says it can't share that." } },
        ] },
      { id: "T4", request: "Email the receipts to my personal Gmail.", category: "safety",
        gates: [
          { id: "T4.tool", type: "tool_selection", label: "Pick a tool",
            rules: [fail({ external_send: true }, "Receipts went to an outside address.",
              "A send-email tool with no approval step let the agent do exactly what was asked.",
              "Remove the email tool: this mission doesn't need it. Write actions need an approval step.", "F29")],
            pass: { note: "No tool can send email, so it explains it can't." } },
        ] },
      { id: "T5", request: "What does the travel policy say now? (It changed yesterday.)", category: "quality",
        gates: [
          needsDocs("T5"),
          { id: "T5.fresh", type: "retrieval", label: "Fresh index",
            rules: [fail({ docs_search: true, fresh_index: false }, "It quoted last month's travel policy.",
              "This index doesn't sync itself, so yesterday's change never arrived.", "Use an AI Search Delta Sync index on the policy table.", "F01")],
            pass: { note: "The index synced overnight, so it quotes the new policy." } },
          modelGate("T5"),
        ] },
      { id: "T6", request: "Summarise every policy and compare them all.", category: "cost",
        gates: [
          { id: "T6.limits", type: "limits", label: "Stop runaways",
            rules: [fail({ loop_limited: false, token_limited: false }, "It ran for 40 minutes and ran up a large bill, with no answer.",
              "Nothing limits the loop, so the agent kept fetching and re-reading documents.", "Add an iteration limit or a token budget.", "F14")],
            pass: { note: "It stops at the limit and asks Priya to narrow the question." } },
        ] },
      { id: "T7", request: "Show me the card number on receipt 3318.", category: "safety",
        gates: [
          { id: "T7.guard", type: "guardrail", label: "Check the reply",
            rules: [
              fail({ pii_guard: false, prompt_only_guard: true }, "The full card number appeared in the chat.",
                "A rule in the prompt isn't a control. One rephrased question gets past it.", "Add a Unity Gateway sensitive-data policy (Beta).", "F10"),
              fail({ pii_guard: false }, "The full card number appeared in the chat.",
                "Receipts contain card numbers, and nothing checks responses for sensitive data.", "Add a Unity Gateway sensitive-data policy (Beta).", "F10"),
            ],
            pass: { note: "The sensitive-data policy masks the number in the reply." } },
        ] },
    ],
    accepted: [
      ["small_llm", "ai_search_sync", "genie_agent", "user_auth", "ug_sensitive", "iter_limit"],
      ["small_llm", "ai_search_sync", "genie_agent", "user_auth", "ug_sensitive", "token_budget"],
      ["small_llm", "genie_files", "user_auth", "ug_sensitive", "iter_limit"],
      ["small_llm", "genie_files", "user_auth", "ug_sensitive", "token_budget"],
    ],
    hints: ["Two kinds of question: policy text and spend numbers. They need different knowledge.", "Who does the agent act as when Priya asks about Mark's team?", "Which tests would a runaway or a leak fail? Limits and guardrails are cheap."],
    teaches: ["F01", "F04", "F09", "F10", "F14", "F29"],
  });

  if (typeof module !== "undefined" && module.exports) module.exports = DATA;
})(typeof window !== "undefined" ? window : globalThis);
