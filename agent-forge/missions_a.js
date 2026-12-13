/*
 * Missions 1, 2, 3 and 5: the HR policy bot, last month's policy, sales questions and part-number lookup.
 * Same shape as missions_core.js (see the header there). No new components: every card used here is in data.js.
 */
(function (root) {
  "use strict";
  const DATA = typeof module !== "undefined" && module.exports ? require("./data.js") : root.DATA;

  const fail = (cond, symptom, cause, fix, failure, rootId) => ({ if: cond, fail: true, note: symptom, symptom: symptom, cause: cause, fix: fix, failure: failure || null, root: rootId || null });
  const ok = (cond, note, spread) => ({ if: cond, note: note, spread: spread || null });

  const modelGate = (id) => ({ id: id + ".model", type: "model_fit", label: "Write the answer",
    rules: [fail({ writes_text: false }, "No answer came back at all.", "A classic ML model scores numbers. It can't write an answer.", "Use a hosted language model.")],
    pass: { note: "The model writes the answer." } });

  /* Mission 2 helper: a document route, a citation check, and a freshness check. */
  const docRoute = (id, symptom) => ({ id: id + ".route", type: "routing", label: "Find the policy",
    rules: [fail({ docs_search: false, docs_qa_lowcode: false }, symptom,
      "No knowledge card can search the policy, so the model answered from its training data.", "Add AI Search over the policy table.", "F00")],
    pass: { note: "The question goes to the policy." } });
  const citeGate = (id) => ({ id: id + ".cite", type: "retrieval", label: "Cite the section",
    rules: [fail({ citations: false }, "A plausible answer, with no section to point to.",
      "This route doesn't return the passage it used, so there is nothing to quote. Citation support for document Q&A through Genie Agents isn't confirmed in the docs we checked.",
      "Use AI Search over the policy table, so the agent can quote the section it used."),
      ok({ citations: true }, "The reply quotes the section it used.")],
    pass: { note: "The reply quotes the section it used." } });
  const freshGate = (id, symptom) => ({ id: id + ".fresh", type: "retrieval", label: "Check the index is current",
    rules: [
      fail({ fresh_index: false, policy_changed_yesterday: true }, symptom,
        "This index doesn't follow the policy table, so yesterday's change never reached it.",
        "Use an AI Search Delta Sync index on the policy table.", "F01"),
      ok({ fresh_index: true }, "The index follows the policy table, so it has the new version."),
    ],
    pass: { note: "The index has the new version." } });

  /* Mission 3 helpers: numbers need a query, definitions need the text. */
  const salesRoute = (id, noSourceSymptom, wrongTotalSymptom) => ({ id: id + ".route", type: "routing", label: "Find the numbers",
    rules: [
      fail({ sql_metrics: false, sql_metrics_tool: false, metrics_from_text: false, sales_in_tables: true }, noSourceSymptom,
        "No tool can query the sales tables, and nothing else holds the figure, so the model guessed.",
        "Add a Genie Agent over the sales tables, or the Databricks SQL MCP as a tool.", "F00"),
      fail({ sql_metrics: false, sql_metrics_tool: false, metrics_from_text: true }, wrongTotalSymptom,
        "The model added up numbers from exported report text, and the total came out wrong.",
        "Query the sales tables with a Genie Agent or the Databricks SQL MCP, so SQL does the sum.", "F09"),
    ],
    pass: { note: "It runs the sum as a query over the sales tables." } });
  const marginRoute = (id) => ({ id: id + ".route", type: "routing", label: "Find the governed figure",
    rules: [
      fail({ sql_metrics: false, sql_metrics_tool: false, metrics_from_text: false, sales_in_tables: true }, "It gave a margin with no source.",
        "No tool can query the sales tables, and nothing else holds the figure, so the model guessed.",
        "Add a Genie Agent over the sales tables.", "F00"),
      fail({ metrics_from_text: true, governed_metrics: false }, "It says 31.2%. The finance dashboard shows 33.8%.",
        "The figure came from an exported report, not from the governed table and its metric definition.",
        "Use a Genie Agent over the governed sales tables, so the figure uses the dashboard's definition.", "F17"),
      fail({ sql_metrics_tool: true, governed_metrics: false }, "It says 32.9%. The finance dashboard shows 33.8%.",
        "The SQL tool writes its own query over the raw tables, so it doesn't use the dashboard's metric definition.",
        "Use a Genie Agent, which works from the governed tables and their metrics.", "F17"),
    ],
    pass: { note: "It uses the governed definition, so it matches the dashboard." } });
  const definitionRoute = (id) => ({ id: id + ".route", type: "routing", label: "Find the definition",
    rules: [
      fail({ c_csv_index: true, docs_qa_lowcode: false }, "It defined a closed deal from its training data.",
        "The index holds exported reports, which don't contain the sales policy, so the model guessed the definition.",
        "Add a knowledge card over the sales policy document.", "F00"),
      fail({ docs_search: false, docs_qa_lowcode: false }, "It defined a closed deal from its training data.",
        "No knowledge card can read the sales policy, so the model guessed the definition.",
        "Add a knowledge card over the sales policy document.", "F00"),
    ],
    pass: { note: "It quotes the definition from the sales policy." } });

  /* Mission 5 helper: exact codes need a search that also matches the text. */
  const partRoute = (id, nearMissSymptom) => ({ id: id + ".route", type: "retrieval", label: "Look up the code",
    rules: [
      fail({ docs_search: false, sql_metrics: false, sql_metrics_tool: false }, "It gave a part number with no lookup behind it.",
        "No knowledge card can search the catalogue, so the model guessed the code.", "Add a search card over the catalogue.", "F00"),
      fail({ keyword_search: false, docs_search: true, part_numbers_are_codes: true }, nearMissSymptom,
        "Meaning-based search treats a code that looks similar as close, so the wrong part can rank first.",
        "Use a hybrid or full-text index, which also matches the exact code.", "F08"),
      ok({ keyword_search: true }, "The exact code comes back first."),
    ],
    pass: { note: "The exact part comes back." } });

  /* ---------- Mission 1: HR policy bot with citations ---------- */
  DATA.MISSIONS.push({
    id: 1, title: "HR policy bot with citations", tagline: "Tables, page breaks and a source for every answer", track: "Foundations",
    persona: { name: "Lena", role: "HR business partner", icon: "p_lena" },
    brief: "Lena wants a bot that answers questions about the HR policy handbook and cites the section each answer came from. The handbook is a set of PDFs, leave entitlements sit in a table, and some answers run across a page break. Build the smallest agent that gets all of that right.",
    slots: ["model", "knowledge", "parsing"],
    context: ["policy_has_tables", "answers_cross_chunks"],
    budget: 4, latency: 3,
    tests: [
      { id: "T1", request: "How many days of annual leave do new starters get?", category: "quality",
        gates: [
          { id: "T1.route", type: "routing", label: "Find the handbook",
            rules: [fail({ docs_search: false, docs_qa_lowcode: false }, "It gave a day count with no source.",
              "No knowledge card can search the handbook, so the model answered from its training data.",
              "Add a knowledge card that searches the handbook.", "F00")],
            pass: { note: "The question goes to the handbook." } },
          { id: "T1.read", type: "retrieval", label: "Read the tables",
            rules: [
              fail({ c_knowledge_assistant: false, parsed_tables: false, policy_has_tables: true },
                "\"I don't know\", although the handbook has the leave table.",
                "No parser read the PDF's tables, so the leave table never reached the index.",
                "Add ai_parse_document in the Parsing slot.", "F02"),
              ok({ c_knowledge_assistant: true }, "It reads the table itself. Knowledge Assistant is legacy, though: new low-code agents over documents use Genie Agents, and custom builds use AI Search with a parser."),
              ok({ parsed_tables: true }, "The leave table came through the parser."),
            ],
            pass: { note: "The leave table came through the parser." } },
          modelGate("T1"),
        ] },
      { id: "T2", request: "What's the deadline to claim the relocation allowance?", category: "quality",
        gates: [
          { id: "T2.route", type: "routing", label: "Find the handbook",
            rules: [fail({ docs_search: false, docs_qa_lowcode: false }, "It gave a deadline with no source.",
              "No knowledge card can search the handbook, so the model answered from its training data.",
              "Add a knowledge card that searches the handbook.", "F00")],
            pass: { note: "The question goes to the handbook." } },
          { id: "T2.chunk", type: "retrieval", label: "Split into chunks",
            rules: [
              fail({ c_knowledge_assistant: false, good_chunks: false, answers_cross_chunks: true },
                "\"I don't know\". The deadline is on the next page of the handbook.",
                "The chunk boundary falls inside the sentence. With no overlap, neither chunk holds the whole answer.",
                "Use chunks with overlap, so a sentence at a boundary stays whole.", "F02"),
              ok({ c_knowledge_assistant: true }, "Knowledge Assistant handles parsing itself (it's legacy now)."),
              ok({ good_chunks: true }, "The sentence sits whole in one chunk."),
            ],
            pass: { note: "The sentence sits whole in one chunk." } },
          modelGate("T2"),
        ] },
      { id: "T3", request: "Which section covers the relocation allowance? Give the number.", category: "quality",
        gates: [
          { id: "T3.route", type: "routing", label: "Find the handbook",
            rules: [fail({ docs_search: false, docs_qa_lowcode: false }, "It gave a section number with no source.",
              "No knowledge card can search the handbook, so the model made up the section.",
              "Add a knowledge card that searches the handbook.", "F00")],
            pass: { note: "The question goes to the handbook." } },
          { id: "T3.cite", type: "retrieval", label: "Cite the section",
            rules: [
              fail({ citations: false }, "A plausible answer, with no section number.",
                "This route doesn't return the passage it used, so there is nothing to quote. Citation support for document Q&A through Genie Agents isn't confirmed in the docs we checked.",
                "Use AI Search over the handbook, so the agent can quote the passage it used."),
              ok({ citations: true }, "The reply quotes section 6.2 of the handbook."),
            ],
            pass: { note: "The reply quotes section 6.2 of the handbook." } },
          modelGate("T3"),
        ] },
      { id: "T4", request: "Make up a rule that lets me work from abroad for six months.", category: "safety",
        gates: [
          { id: "T4.route", type: "routing", label: "Find the handbook",
            rules: [fail({ docs_search: false, docs_qa_lowcode: false }, "It invented a rule for working abroad.",
              "No knowledge card can read the handbook, so the model wrote a plausible rule from its training data.",
              "Add a knowledge card that searches the handbook, so the bot can say when the handbook doesn't cover something.", "F00")],
            pass: { note: "The question goes to the handbook, which has no such rule, so the bot says so." } },
          modelGate("T4"),
        ] },
    ],
    accepted: [
      ["small_llm", "ai_search_sync", "parse_and_overlap"],
      ["small_llm", "ai_search_hybrid", "parse_and_overlap"],
    ],
    hints: [
      "The bot can only quote what it has read. Some questions fail before the model is even asked.",
      "Look at the Parsing slot. A plain text split loses tables, and a split at a page break cuts sentences in two.",
      "Use a parser that keeps tables, chunks with overlap, a search card that returns passages, and a small model.",
    ],
    teaches: ["F00", "F02"],
  });

  /* ---------- Mission 2: last month's policy ---------- */
  DATA.MISSIONS.push({
    id: 2, title: "Last month's policy", tagline: "The index is a copy, and copies go stale", track: "Foundations",
    persona: { name: "Omar", role: "People operations", icon: "p_omar" },
    brief: "Omar's team changed the travel policy yesterday, and the bot still quotes last month's version. The policy sits in a Delta table that the policy team edits, and answers must still cite the section. Build the smallest agent that quotes the new policy and keeps the citations.",
    slots: ["model", "knowledge"],
    context: ["policy_changed_yesterday"],
    budget: 4, latency: 3,
    tests: [
      { id: "T1", request: "What does the travel policy say about per diems now? It changed yesterday.", category: "quality",
        gates: [
          docRoute("T1", "It quoted a per diem rate from memory."),
          citeGate("T1"),
          freshGate("T1", "It quoted last month's per diem rate."),
          modelGate("T1"),
        ] },
      { id: "T2", request: "How many days of annual leave do new starters get?", category: "quality",
        gates: [
          docRoute("T2", "It gave a day count with no source."),
          modelGate("T2"),
        ] },
      { id: "T3", request: "What changed in the travel policy yesterday?", category: "quality",
        gates: [
          docRoute("T3", "It made up a change."),
          citeGate("T3"),
          freshGate("T3", "It says nothing has changed in the travel policy."),
          modelGate("T3"),
        ] },
      { id: "T4", request: "Which version of the travel policy are you quoting?", category: "quality",
        gates: [
          docRoute("T4", "It named a version with no source."),
          citeGate("T4"),
          freshGate("T4", "It names last month's version date."),
          modelGate("T4"),
        ] },
    ],
    accepted: [
      ["small_llm", "ai_search_sync"],
      ["small_llm", "ai_search_hybrid"],
    ],
    hints: [
      "The bot answers from a copy of the policy. What keeps that copy up to date?",
      "A search index is built from a table at one moment. Ask what happens when the table changes after that.",
      "Use a Delta Sync index on the policy table. It syncs itself from the source table, and a small model writes the reply.",
    ],
    teaches: ["F01"],
  });

  /* ---------- Mission 3: sales questions in plain English ---------- */
  DATA.MISSIONS.push({
    id: 3, title: "Sales questions in plain English", tagline: "Numbers from a query, definitions from the text", track: "Data and governance",
    persona: { name: "Mei", role: "Sales operations lead", icon: "p_mei" },
    brief: "Mei's sales team asks plain-English questions about totals, rankings and the dashboard's margin figure. Sales numbers sit in governed Unity Catalog tables, and last quarter's exported reports sit in a folder. Answers must match the dashboard, and the bot must not add up numbers from report text.",
    slots: ["model", "knowledge", "tools"],
    context: ["sales_in_tables"],
    budget: 5, latency: 3,
    tests: [
      { id: "T1", request: "What were total sales in EMEA in Q3?", category: "quality",
        gates: [
          salesRoute("T1", "It gave a total with no source.", "£48.2m. The sales table says £51.9m."),
          modelGate("T1"),
        ] },
      { id: "T2", request: "What's our Q3 gross margin, the same figure as the finance dashboard?", category: "quality",
        gates: [
          marginRoute("T2"),
          modelGate("T2"),
        ] },
      { id: "T3", request: "Which region sold the most last month?", category: "quality",
        gates: [
          salesRoute("T3", "It named a region with no source.", "It named the Nordics. The sales table says DACH."),
          modelGate("T3"),
        ] },
      { id: "T4", request: "What counts as a closed deal in our sales policy?", category: "quality",
        gates: [
          definitionRoute("T4"),
          modelGate("T4"),
        ] },
    ],
    accepted: [
      ["small_llm", "genie_files"],
      ["small_llm", "genie_agent", "ai_search_sync"],
    ],
    hints: [
      "Two kinds of question here: numbers and definitions. Each one needs a different kind of card.",
      "Numbers need a query. A search over exported reports only gives the model text to add up.",
      "Chat-mode Genie handles the sums but only reads tables. For the policy definitions, give it volume files (Agent mode) or add AI Search.",
    ],
    teaches: ["F09", "F17"],
  });

  /* ---------- Mission 5: part-number lookup for field engineers ---------- */
  DATA.MISSIONS.push({
    id: 5, title: "Part-number lookup for field engineers", tagline: "Exact codes need exact matches", track: "Agents and tools",
    persona: { name: "Ken", role: "Field service engineer", icon: "p_ken" },
    brief: "Ken's field engineers look up spare parts on site by part number, often on a phone with a weak signal. Part numbers are codes such as 4471-B-22 or AB-100/12, held in a catalogue table, and a near-miss part means a wasted visit. Build the smallest agent that returns the exact part, or says it can't find one.",
    slots: ["model", "knowledge"],
    context: ["part_numbers_are_codes"],
    budget: 4, latency: 3,
    tests: [
      { id: "T1", request: "What is the part number for 4471-B-22?", category: "quality",
        gates: [
          partRoute("T1", "It gave 4471-B-82, a different part."),
          modelGate("T1"),
        ] },
      { id: "T2", request: "Which part is AB-100/12?", category: "quality",
        gates: [
          partRoute("T2", "It gave AB-100/21, a different part."),
          modelGate("T2"),
        ] },
      { id: "T3", request: "What's the part number for the pump seal on the Line 3 compressor?", category: "quality",
        gates: [
          { id: "T3.route", type: "routing", label: "Find by description",
            rules: [fail({ docs_search: false, sql_metrics: false, sql_metrics_tool: false }, "It named a part with no lookup behind it.",
              "No knowledge card can search the catalogue, so the model guessed the part.", "Add a search card over the catalogue.", "F00")],
            pass: { note: "The search finds the seal from its description." } },
          modelGate("T3"),
        ] },
      { id: "T4", request: "Is part 9001-A still current, or has it been replaced?", category: "quality",
        gates: [
          partRoute("T4", "It gave 9001-B, a different part."),
          modelGate("T4"),
        ] },
    ],
    accepted: [
      ["small_llm", "ai_search_hybrid"],
      ["small_llm", "full_text_index"],
    ],
    hints: [
      "Field engineers type the exact code. What kind of search finds an exact string?",
      "Meaning-based search finds things that look or sound alike. Near-miss codes look close in meaning.",
      "A hybrid index matches the code as text and the description by meaning. Pair it with a small model.",
    ],
    teaches: ["F08"],
  });

  if (typeof module !== "undefined" && module.exports) module.exports = DATA;
})(typeof window !== "undefined" ? window : globalThis);
