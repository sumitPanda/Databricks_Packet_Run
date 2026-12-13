/*
 * Pick the AI: card data (prototype, 10 cards). Cloud-neutral.
 * Every Databricks-specific option points at a NAMES entry, and every NAMES entry at a SOURCES entry
 * with a last_checked date. Tags: best (3) | works (1) | wrong (0) | unsafe (0 + red flag).
 */
(function (root) {
  "use strict";

  const CHECKED = "2026-11-28";

  const SOURCES = {
    ai_functions: { title: "AI Functions", url: "https://docs.databricks.com/aws/en/large-language-models/ai-functions", last_checked: CHECKED },
    ai_forecast: { title: "ai_forecast function", url: "https://docs.databricks.com/aws/en/sql/language-manual/functions/ai_forecast", last_checked: CHECKED },
    info_extraction: { title: "Information Extraction", url: "https://docs.databricks.com/aws/en/agents/agent-bricks/info-extraction", last_checked: CHECKED },
    knowledge_assistant: { title: "Knowledge Assistant (legacy)", url: "https://docs.databricks.com/aws/en/agents/agent-bricks/knowledge-assistant", last_checked: CHECKED },
    ai_search: { title: "Databricks AI Search", url: "https://docs.databricks.com/aws/en/vector-search/vector-search", last_checked: CHECKED },
    ai_search_create: { title: "Create an AI Search index", url: "https://docs.databricks.com/aws/en/ai-search/create-ai-search", last_checked: CHECKED },
    agents: { title: "Agent Bricks concepts", url: "https://docs.databricks.com/aws/en/agents/concepts", last_checked: CHECKED },
    genie_volumes: { title: "Analyze files in volumes with a Genie Agent", url: "https://docs.databricks.com/aws/en/genie-agents/volumes", last_checked: CHECKED },
    genie: { title: "Genie", url: "https://docs.databricks.com/aws/en/genie/", last_checked: CHECKED },
    online_features: { title: "Databricks Online Feature Stores", url: "https://docs.databricks.com/aws/en/machine-learning/feature-store/online-feature-store", last_checked: CHECKED },
    model_serving: { title: "Model Serving", url: "https://docs.databricks.com/aws/en/machine-learning/model-serving/", last_checked: CHECKED },
    fmapi: { title: "Foundation Model APIs", url: "https://docs.databricks.com/aws/en/machine-learning/foundation-model-apis", last_checked: CHECKED },
    fine_tuning: { title: "Foundation Model Fine-tuning (end of life)", url: "https://docs.databricks.com/aws/en/large-language-models/foundation-model-training/", last_checked: CHECKED },
    apps_auth: { title: "Databricks Apps authorization", url: "https://docs.databricks.com/aws/en/dev-tools/databricks-apps/auth", last_checked: CHECKED },
    agent_auth_legacy: { title: "Agent authentication on Model Serving (legacy path)", url: "https://learn.microsoft.com/azure/databricks/generative-ai/agent-framework/agent-authentication-model-serving", last_checked: CHECKED },
    data_classification: { title: "Data Classification", url: "https://docs.databricks.com/aws/en/data-governance/unity-catalog/data-classification", last_checked: CHECKED },
    agent_memory: { title: "Agent memory and sessions", url: "https://developers.databricks.com/docs/agents/memory", last_checked: CHECKED },
    names: { title: "Product name changes", url: "https://docs.databricks.com/aws/en/resources/product-name-changes", last_checked: CHECKED },
  };

  /* Current names, former names and status. Status: GA | Preview | Beta | Legacy | End of life | Current */
  const NAMES = {
    ai_functions: { name: "AI Functions", status: "Current", source: "ai_functions", note: "Not available on classic SQL warehouses." },
    ai_forecast: { name: "ai_forecast", status: "GA", source: "ai_forecast", note: "Version 2 (version => '2') is GA and recommended; version 1, the default, is Public Preview. Needs a Pro or Serverless SQL warehouse." },
    ai_extract: { name: "ai_extract", status: "Current", source: "info_extraction" },
    info_extraction_ui: { name: "Information Extraction (no-code)", status: "Current", source: "info_extraction" },
    ai_search: { name: "AI Search", formerly: ["Databricks Vector Search", "Mosaic AI Vector Search"], status: "Current", source: "ai_search", note: "Delta Sync indexes update automatically in continuous mode; triggered mode syncs when you start it." },
    full_text_index: { name: "AI Search full-text index", status: "Beta", source: "ai_search_create" },
    genie_agents: { name: "Genie Agents", formerly: ["Genie spaces"], status: "Current", source: "genie", note: "Chat mode works on structured data." },
    genie_files: { name: "Genie Agents: files in volumes", status: "Preview", source: "genie_volumes", note: "Agent mode only; managed volumes; an admin enables it on the Previews page." },
    knowledge_assistant: { name: "Knowledge Assistant", status: "Legacy", source: "knowledge_assistant", note: "For new low-code agents, the docs point to Genie Agents." },
    agent_bricks: { name: "Agent Bricks (code-built agent)", status: "Current", source: "agents" },
    online_features: { name: "Online Feature Stores", status: "Current", source: "online_features", note: "An online table is the published copy of a feature table." },
    model_serving: { name: "Model Serving", formerly: ["Mosaic AI Model Serving"], status: "GA", source: "model_serving" },
    fmapi: { name: "Foundation Model APIs", status: "GA", source: "fmapi" },
    fine_tuning: { name: "Foundation Model Fine-tuning", status: "End of life", source: "fine_tuning", note: "Now part of Databricks Model Training." },
    apps_user_auth: { name: "Apps user authorization", status: "Current", source: "apps_auth" },
    apps_app_auth: { name: "Apps app authorization", status: "Current", source: "apps_auth" },
    obo_legacy: { name: "On-behalf-of-user auth (Model Serving)", status: "Legacy", source: "agent_auth_legacy", note: "Older path; new agents use the Agent Bricks CLI and Apps." },
    data_classification: { name: "Data Classification", status: "Current", source: "data_classification", note: "Tags alone don't mask; an ABAC policy does. View scanning and exclusions are Beta." },
    agent_memory: { name: "Agent memory", status: "Beta", source: "agent_memory", note: "No built-in expiry: delete entries yourself if you need timed purging." },
  };

  /* Kinds give each option its colour and icon. */
  const KINDS = {
    ml: { label: "Classic ML", icon: "ml" },
    fn: { label: "AI Function", icon: "fn" },
    rag: { label: "Retrieval", icon: "rag" },
    sql: { label: "Text-to-SQL", icon: "sql" },
    agent: { label: "Agent", icon: "agent" },
    noai: { label: "No AI", icon: "noai" },
    search: { label: "Exact search", icon: "search" },
    tune: { label: "Model customisation", icon: "tune" },
    idea: { label: "Concept", icon: "idea" },
    risk: { label: "Risky shortcut", icon: "risk" },
  };

  const opt = (id, kind, tag, title, sub, why, product) => ({ id: id, kind: kind, tag: tag, title: title, sub: sub, why: why, product: product || null });

  const CARDS = [
    {
      id: "fraud", tier: 2, team: "Payments", concepts: ["classic-ml", "real-time"],
      problem: "Flag fraudulent card payments within 50 ms.",
      chips: ["⏱ 50 ms", "📈 Millions a day", "🏷 Past fraud labelled"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("ml", "ml", "best", "Train a classifier", "Classic ML on labelled fraud", "Labelled history plus a millisecond budget is classic ML's home ground. It's fast, cheap per call and testable."),
          opt("llm", "agent", "wrong", "Ask an LLM per payment", "Chat model reads each payment", "Far too slow and costly for 50 ms, and its answers vary from run to run."),
          opt("fn", "fn", "wrong", "AI Function in a pipeline", "Batch AI in SQL", "AI Functions suit batch and pipelines. This needs an answer before the payment clears."),
          opt("rules", "noai", "works", "Rules only", "If amount > X and country ≠ Y…", "Rules catch known patterns but miss new ones. Most teams combine rules with a model."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("serve", "ml", "best", "Serve the model, online features", "Model Serving + Online Feature Stores", "A real-time endpoint scores each payment, with fresh features looked up in milliseconds.", "online_features"),
          opt("batch", "ml", "wrong", "Nightly batch scoring job", "Score everything at 2 am", "Too late: the fraud has already happened by morning.", "model_serving"),
          opt("fm", "agent", "wrong", "Foundation Model API call", "One LLM call per payment", "Same problem as before: slow, costly and not built for this.", "fmapi"),
          opt("genie", "sql", "wrong", "A Genie Agent", "Ask in plain English", "Genie answers questions about data. It doesn't score live payments.", "genie_agents"),
        ] },
      ],
      watch: "Keep features identical in training and serving, or the scores quietly drift.",
    },
    {
      id: "emails", tier: 2, team: "Support", concepts: ["ai-functions", "classification"],
      problem: "Route 50,000 support emails a day into 8 queues.",
      chips: ["📬 High volume", "🌙 Overnight is fine", "£ Low budget"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("fn", "fn", "best", "AI Function in a pipeline", "Label each email in SQL", "One batch call per email, with no endpoint to run. Cheap, fast and easy to test."),
          opt("ml", "ml", "works", "Train a classifier", "Classic ML on labelled emails", "Good when you have thousands of labelled examples. Start with an AI Function, train later if needed."),
          opt("agent", "agent", "wrong", "A chat agent per email", "Agent loop with tools", "An agent loop for a one-word label costs far more and is harder to test."),
          opt("sql", "sql", "wrong", "Text-to-SQL", "Ask questions of tables", "Text-to-SQL answers questions about tables. It doesn't label free text."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("classify", "fn", "best", "ai_classify in a Lakeflow pipeline", "Runs in the pipeline you schedule", "Labels every new email as it lands, in the pipeline you already run.", "ai_functions"),
          opt("classic", "fn", "wrong", "ai_classify on a classic SQL warehouse", "Reuse the old warehouse", "AI Functions aren't available on classic SQL warehouses. Use serverless or Pro.", "ai_functions"),
          opt("custom", "ml", "works", "Your own model on Model Serving", "Train, register, serve", "Worth it later with good labels and a need for lower cost per email.", "model_serving"),
          opt("sandbox", "agent", "wrong", "An agent that runs code per email", "Model writes a classifier on the fly", "Unpredictable, slow, and a lot of risk for a simple label."),
        ] },
      ],
      watch: "Check a sample of labels by hand each week. Volume hides small mistakes.",
    },
    {
      id: "invoices", tier: 2, team: "Finance", concepts: ["document-ai", "structured-output"],
      problem: "Pull invoice number, date and total out of 20,000 supplier PDFs.",
      chips: ["📄 Many layouts", "🧾 Fixed fields", "📦 Load into a table"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("doc", "fn", "best", "Document AI: parse, then extract", "Read the PDF, pull fixed fields", "You need the same fields from every document, in a structure a table can load."),
          opt("rag", "rag", "wrong", "Retrieval over the PDFs", "Search, then answer questions", "Retrieval finds passages to answer questions. You need fields from every document."),
          opt("regex", "noai", "works", "Regex over OCR text", "Pattern rules per layout", "Works for one layout. Breaks every time a supplier changes theirs."),
          opt("chat", "risk", "unsafe", "Paste PDFs into a public chatbot", "Quick and free", "Supplier data would leave your platform. Never do this with company documents."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("extract", "fn", "best", "ai_parse_document → ai_extract", "With a fixed output schema", "Parse layout and tables, then extract the fields straight into columns.", "ai_extract"),
          opt("ui", "fn", "works", "Information Extraction, no-code", "Point and click", "Good for exploring the fields before you build the pipeline.", "info_extraction_ui"),
          opt("summ", "fn", "wrong", "ai_summarize each PDF", "Short summary per invoice", "A summary is free text. Your table needs exact fields.", "ai_functions"),
          opt("ka", "rag", "wrong", "Knowledge Assistant", "Document Q&A", "Built for questions over documents, not field extraction. It's also legacy now.", "knowledge_assistant"),
        ] },
      ],
      watch: "Ask for a schema (structured output), so a pipeline can load the result safely.",
    },
    {
      id: "hrpolicy", tier: 2, team: "HR", concepts: ["retrieval", "citations"],
      problem: "Answer employee questions about HR policy, citing the exact policy.",
      chips: ["📚 200 policy docs", "🔄 Updated monthly", "🔗 Must cite"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("rag", "rag", "best", "Retrieval (RAG)", "Find passages, answer from them", "Retrieval fetches the relevant policy text at question time, so answers can cite it and stay current."),
          opt("tune", "tune", "wrong", "Fine-tune a model on the handbook", "Teach the model the policies", "Policies change monthly, and fine-tuning gives no citations. It's the classic wrong fix for knowledge."),
          opt("sql", "sql", "wrong", "Text-to-SQL", "Query the HR tables", "The answers live in documents, not tables."),
          opt("ml", "ml", "wrong", "Train a classifier", "Predict the right answer", "There's nothing to predict here: the answer is written in a document."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("search", "rag", "best", "Agent + AI Search over the policies", "Built with Agent Bricks, cites passages", "An AI Search Delta Sync index on the policy table keeps answers fresh (continuous sync, or a scheduled triggered sync), and the agent returns the passages it used.", "ai_search"),
          opt("genie", "sql", "works", "A Genie Agent with volume files", "Agent mode, low-code", "In Agent mode, a Genie Agent can analyse files in a Unity Catalog volume and cite the page. It's Public Preview, and chat mode only reads tables.", "genie_files"),
          opt("ka", "rag", "works", "Knowledge Assistant", "Packaged document Q&A", "It does this job, but it's legacy now. Fine to recognise in older projects; don't start new ones on it.", "knowledge_assistant"),
          opt("ft", "tune", "wrong", "Foundation Model Fine-tuning", "Train on the handbook", "Wrong fix for changing knowledge, and this offering has reached end of life.", "fine_tuning"),
        ] },
      ],
      watch: "A stale index gives confident, wrong answers. Keep it synced with the policy table.",
    },
    {
      id: "sales", tier: 2, team: "Sales", concepts: ["text-to-sql", "governed-metrics"],
      problem: "\"What were sales by region last quarter?\" asked in plain English.",
      chips: ["🗂 Governed tables", "🔁 Follow-up questions", "👥 Non-technical users"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("sql", "sql", "best", "Text-to-SQL", "Turn the question into SQL", "The data is in tables. Text-to-SQL runs a real query, so the numbers are exact."),
          opt("rag", "rag", "wrong", "Retrieval over exported reports", "Search last quarter's PDFs", "Numbers get re-read by a model and go stale. Query the source tables instead."),
          opt("dash", "noai", "works", "A fixed dashboard", "Build it once", "Great if the question never changes. Text-to-SQL handles the follow-ups."),
          opt("llm", "agent", "wrong", "Ask an LLM to add up the rows", "Paste rows into the prompt", "LLMs are unreliable at arithmetic over many rows. Let SQL do the maths."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("genie", "sql", "best", "A Genie Agent over the tables", "Governed by Unity Catalog", "Genie writes and runs the SQL against governed tables, so permissions and definitions still apply.", "genie_agents"),
          opt("index", "rag", "wrong", "AI Search over CSV exports", "Index the exported numbers", "Turns exact numbers into text to be searched. Wrong tool for metrics.", "ai_search"),
          opt("query", "fn", "wrong", "ai_query over every row", "LLM reads the table", "Slow, costly and still bad at sums.", "ai_functions"),
          opt("ka", "rag", "wrong", "Knowledge Assistant", "Document Q&A", "Built for documents, not metrics, and now legacy.", "knowledge_assistant"),
        ] },
      ],
      watch: "Define metrics once (for example \"revenue\") so every answer uses the same meaning.",
    },
    {
      id: "partno", tier: 2, team: "Field service", concepts: ["keyword-search", "vector-search"],
      problem: "Find the manual for part AX-4471-B, exactly that part.",
      chips: ["🔢 Exact IDs", "📘 50,000 manuals", "🚐 Engineers on site"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("exact", "search", "best", "Exact or keyword search", "Match the ID itself", "IDs need exact matches. AX-4471-C is a different part, however similar it looks."),
          opt("vector", "rag", "wrong", "Meaning-based (vector) search", "Find similar text", "Vector search finds similar meaning, so it happily returns near-misses like AX-4471-C."),
          opt("llm", "agent", "wrong", "Ask an LLM from memory", "It may know the part", "It doesn't know your parts, and it may invent a confident answer."),
          opt("ml", "ml", "wrong", "Train a model", "Predict the manual", "Nothing to learn: it's a lookup."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("sqlq", "noai", "best", "SQL lookup on the part number", "WHERE part_no = 'AX-4471-B'", "If parts are a column, a plain query is exact, instant and free."),
          opt("hybrid", "search", "works", "AI Search hybrid index", "Keyword + meaning together", "Useful when part numbers sit inside free text, mixed with descriptions.", "ai_search"),
          opt("fulltext", "search", "works", "AI Search full-text index", "Keyword search over text", "Built for keyword search over text. Note the Beta status.", "full_text_index"),
          opt("vonly", "rag", "wrong", "Vector-only AI Search index", "Embeddings of every manual", "Near-misses again. Meaning-based search is the wrong tool for exact IDs.", "ai_search"),
        ] },
      ],
      watch: "Many real searches need both: exact match for IDs, meaning for \"overheating pump\".",
    },
    {
      id: "march", tier: 1, team: "Finance", concepts: ["no-ai"], noAiBonus: true,
      problem: "Calculate total revenue for March.",
      chips: ["🧮 One number", "🗂 Clean table", "✅ Must be exact"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("sql", "noai", "best", "No AI: write the SQL", "SUM(revenue) WHERE month = 3", "Exact, instant and free. Not every problem needs AI."),
          opt("genie", "sql", "works", "Text-to-SQL", "Ask Genie in plain English", "It would write the same SQL. Handy for non-SQL users; overkill if you know the query."),
          opt("llm", "agent", "wrong", "Ask an LLM to add it up", "Paste the rows in", "LLMs are unreliable at arithmetic over many rows."),
          opt("query", "fn", "wrong", "ai_query over each row", "AI per transaction", "Costs money to do what SUM does for free."),
        ] },
      ],
      watch: "\"No AI\" is a real answer. It earns a bonus in this game.",
    },
    {
      id: "masking", tier: 2, team: "Customer care", concepts: ["ai-functions", "pii"],
      problem: "Hide names and phone numbers inside free-text case notes before analysts see them.",
      chips: ["📝 Free text", "🔒 PII", "📊 Analysts need the rest"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("fn", "fn", "best", "AI Function to mask entities", "Find and mask PII in text", "Names hide inside sentences, where rules can't reliably find them. An entity-masking function can."),
          opt("regex", "noai", "works", "Regex rules", "Patterns for phone numbers", "Fine for phone numbers. Names have no pattern, so rules miss them."),
          opt("hide", "risk", "unsafe", "Ask the BI tool to hide it", "Trust the dashboard", "The raw PII is still in the table for anyone with access."),
          opt("ml", "ml", "wrong", "Train a classifier", "Label each note sensitive or not", "That tells you a note has PII. It doesn't hide it."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("mask", "fn", "best", "ai_mask in the pipeline", "Before the table is shared", "Mask in the pipeline so the shared table never contains the raw values.", "ai_functions"),
          opt("tags", "fn", "wrong", "Data Classification tags alone", "Scan and tag the column", "Classification finds sensitive columns, but tags don't mask anything; a policy does. It also can't edit text inside notes.", "data_classification"),
          opt("abac", "noai", "works", "Mask the whole notes column", "ABAC column mask", "Safe, but analysts lose the useful parts of every note."),
          opt("prompt", "risk", "unsafe", "Tell analysts not to look", "A policy email", "A request isn't a control."),
        ] },
      ],
      watch: "Keep the unmasked table locked down. Masking a copy doesn't protect the original.",
    },
    {
      id: "territory", tier: 3, team: "Sales", concepts: ["identity", "row-filters"],
      problem: "An assistant answers sales questions, but each rep may only see their own territory.",
      chips: ["👤 Per-user access", "🧾 Row filters exist", "🕵️ Audited"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("peruser", "agent", "best", "An agent acting as each user", "The user's own permissions apply", "When access differs per person, the agent must act as that person, so their row filters apply."),
          opt("shared", "risk", "unsafe", "An agent with one shared identity", "One account sees everything", "Every rep would see every territory. That's a data leak with a friendly interface."),
          opt("copies", "agent", "works", "One agent copy per territory", "Ten copies, ten configs", "It works, but you maintain ten agents and it breaks when territories change."),
          opt("prompt", "risk", "unsafe", "Tell the model to filter", "\"Only show the user's region\"", "A prompt is not access control. One clever question gets around it."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("userauth", "agent", "best", "App with user authorization", "Unity Catalog row filters apply", "The app uses the signed-in user's identity and permissions, so their row filters and masks apply.", "apps_user_auth"),
          opt("appauth", "agent", "wrong", "App with app authorization", "The app's own identity", "Everyone sees what the app can see. Fine for shared data; wrong here.", "apps_app_auth"),
          opt("obo", "agent", "works", "On-behalf-of-user on Model Serving", "Older agent path", "Can do the job, but it's the older path. New agents use the Agent Bricks CLI and Apps.", "obo_legacy"),
          opt("filter", "risk", "unsafe", "Filter in the prompt", "System prompt lists the region", "Not access control. The data is still reachable.", "fmapi"),
        ] },
      ],
      watch: "\"I don't know\" can be correct: the user may simply lack access.",
    },
    {
      id: "memory", tier: 0, team: "Concept", concepts: ["training-vs-inference", "memory"],
      problem: "Asha tells the assistant her favourite region. A week later, a new chat remembers it. Did the model learn it?",
      chips: ["💬 Two chats", "📅 A week apart"],
      rounds: [
        { prompt: "What's really going on?", options: [
          opt("memory", "idea", "best", "A memory feature stored it", "Saved, then added to the next prompt", "The model doesn't change after a chat. A separate memory store saved the fact and fed it back in.", "agent_memory"),
          opt("retrain", "idea", "wrong", "The model retrained on her chat", "It learns as it goes", "Training happens once, before release. Chatting is inference: the model only reads."),
          opt("context", "idea", "wrong", "The context window kept it", "It never forgets", "The context window only holds the current conversation."),
          opt("guess", "idea", "wrong", "It was a lucky guess", "Models guess a lot", "Possible, but here a memory feature is the real reason."),
        ] },
      ],
      watch: "Memory personalises answers, but it also stores what users said. Decide what it may keep.",
    },
  ];

  const POINTS = { best: 3, works: 1, wrong: 0, unsafe: 0 };
  const DATA = { CHECKED, SOURCES, NAMES, KINDS, CARDS, POINTS };
  if (typeof module !== "undefined" && module.exports) module.exports = DATA;
  else root.DATA = DATA;
})(typeof window !== "undefined" ? window : globalThis);
