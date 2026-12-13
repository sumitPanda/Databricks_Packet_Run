/*
 * Pick the AI: card pack A (15 cards from plan section 5.4). Cloud-neutral.
 * New ids are prefixed a_. Every Databricks claim here was checked against docs.databricks.com
 * (aws) on CHECKED. Where a claim could not be confirmed, the option was reworded instead.
 */
(function (root) {
  "use strict";

  const DATA = typeof module !== "undefined" && module.exports ? require("./data.js") : root.DATA;
  const CHECKED = "2026-11-28";

  Object.assign(DATA.SOURCES, {
    a_ai_parse_document: { title: "ai_parse_document function", url: "https://docs.databricks.com/aws/en/sql/language-manual/functions/ai_parse_document", last_checked: CHECKED },
    a_ai_similarity: { title: "ai_similarity function", url: "https://docs.databricks.com/aws/en/sql/language-manual/functions/ai_similarity", last_checked: CHECKED },
    a_batch_inference: { title: "Batch inference with AI Functions", url: "https://docs.databricks.com/aws/en/machine-learning/model-inference/", last_checked: CHECKED },
    a_lakeflow: { title: "Lakeflow pipelines", url: "https://docs.databricks.com/aws/en/ldp/", last_checked: CHECKED },
    a_ai_gateway: { title: "Unity Gateway (AI governance)", url: "https://docs.databricks.com/aws/en/ai-gateway/", last_checked: CHECKED },
    a_rate_limits: { title: "Unity Gateway rate limits", url: "https://docs.databricks.com/aws/en/ai-gateway/rate-limits", last_checked: CHECKED },
    a_register_mcp: { title: "Register an external MCP server", url: "https://docs.databricks.com/aws/en/ai-gateway/register-mcp-service", last_checked: CHECKED },
  });

  Object.assign(DATA.NAMES, {
    a_ai_functions: { name: "AI Functions", status: "Current", source: "ai_functions", note: "Not available on classic SQL warehouses." },
    a_ai_batch: { name: "AI Functions for batch inference", status: "Current", source: "a_batch_inference", note: "An asynchronous API (Beta) exists for ai_parse_document, ai_extract and ai_classify." },
    a_ai_forecast: { name: "ai_forecast", status: "GA", source: "ai_forecast", note: "Version 2 (version => '2') is GA and recommended; version 1, the default, is Public Preview. Needs a Pro or Serverless SQL warehouse." },
    a_ai_similarity: { name: "ai_similarity", status: "Preview", source: "a_ai_similarity", note: "Scores are for ranking. Not available on Databricks SQL Classic." },
    a_ai_parse_document: { name: "ai_parse_document", status: "Current", source: "a_ai_parse_document", note: "Returns pages and elements with positions. Pair with ai_prep_search (Beta) for search." },
    a_lakeflow: { name: "Lakeflow pipelines", formerly: ["Delta Live Tables", "Lakeflow Declarative Pipelines"], status: "Current", source: "a_lakeflow", note: "Declarative batch and streaming pipelines in SQL or Python." },
    a_model_serving: { name: "Model Serving", status: "Current", source: "model_serving", note: "Each served model is a REST endpoint. Batch use goes through AI Functions." },
    a_online_features: { name: "Online Feature Stores", status: "Current", source: "online_features", note: "Run on Lakebase. Model Serving can look features up at inference time." },
    a_ai_search: { name: "AI Search", status: "Current", source: "ai_search_create", note: "Delta Sync indexes update automatically in continuous mode; triggered mode syncs when you start it. The full-text index is Beta." },
    a_external_mcp: { name: "External MCP servers", status: "Current", source: "a_register_mcp", note: "Registered in Unity Gateway. The server must support Streamable HTTP." },
    a_unity_gateway: { name: "Unity Gateway", status: "Current", source: "a_ai_gateway", note: "Governance for AI: permissions, rate limits, usage tracking and guardrails." },
    a_rate_limits: { name: "Unity Gateway rate limits", status: "Current", source: "a_rate_limits", note: "Set per user or service principal. MCP services have request limits only." },
    a_guardrails: { name: "Unity Gateway guardrails", status: "Current", source: "a_ai_gateway", note: "Service policies implement guardrails on requests and responses. The overview page shows no Beta label; check before relying on it." },
  });

  const opt = (id, kind, tag, title, sub, why, product) => ({ id: id, kind: kind, tag: tag, title: title, sub: sub, why: why, product: product || null });

  DATA.CARDS.push(
    {
      id: "a_churn", tier: 2, team: "Retention", concepts: ["classic-ml", "tabular-data"],
      problem: "Predict which customers will churn next quarter.",
      chips: ["📅 Quarterly", "🧾 Past churn labelled", "📊 Customer table"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("ml", "ml", "best", "Train a classic ML model", "Classifier on past customer behaviour", "Customers who left are labelled examples. A classifier learns the pattern from tabular data."),
          opt("chat", "agent", "wrong", "Ask a chatbot about churn", "Chat model guesses from names", "A chatbot has no view of your customer history. Its guess sounds sure but isn't based on your data."),
          opt("rules", "noai", "works", "Flag 90-day inactive customers", "A simple rule on last order date", "A rule is cheap and clear. It misses churn signals beyond inactivity, so treat it as a baseline."),
          opt("label", "fn", "wrong", "AI Function labels each customer", "Ask a model to label each row", "Text functions read free text well. They don't learn from your past churn outcomes."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("batch", "ml", "best", "Train, then score on schedule", "A job writes a churn score per customer", "A scheduled job trains on past outcomes and writes one score per customer to a table the team can read."),
          opt("serve", "ml", "works", "Live endpoint per page view", "Model Serving with online features", "It works, but a quarterly question doesn't need a live answer. You run an endpoint you don't need.", "a_model_serving"),
          opt("chatq", "agent", "wrong", "Ask a chat model quarterly", "One prompt per customer", "A chat model doesn't learn your churn history from one question, and its answers aren't repeatable."),
          opt("genie", "sql", "wrong", "Text-to-SQL to predict churn", "Ask in plain English", "Text-to-SQL answers questions about existing data. It doesn't train a model to predict the future."),
        ] },
      ],
      watch: "Check the model on last quarter's churners before trusting new scores.",
    },
    {
      id: "a_demand", tier: 2, team: "Supply chain", concepts: ["time-series", "forecasting"],
      problem: "Forecast weekly demand per store for the next 12 weeks.",
      chips: ["📈 Time series", "🏬 Many stores", "🗓 Weekly"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("ts", "ml", "best", "Time-series forecasting model", "Learns trend and season per store", "Forecasts are numbers over time. A time-series model learns trend and seasonality, and you can check it against actuals."),
          opt("fn", "fn", "works", "Built-in forecast function", "A quick baseline in SQL", "A built-in function gives a fast baseline with no training. Test it against a simple model before relying on it."),
          opt("llm", "agent", "wrong", "Ask an LLM to predict", "Generative text model reads the sales", "Text models aren't built for numeric trends. They produce plausible numbers that aren't tied to your sales history."),
          opt("copy", "noai", "works", "Copy last year's week", "Same week, last year", "A naive baseline is quick and sets a floor to beat. It ignores trend and promotions."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("aif", "fn", "best", "ai_forecast in a SQL query", "History and a horizon in, forecast out", "ai_forecast returns forecast, upper and lower bound columns from your history. It needs a Pro or Serverless SQL warehouse.", "a_ai_forecast"),
          opt("custom", "ml", "works", "Trained model on Model Serving", "Train, register, serve", "A custom model can beat the baseline, but you train, register and serve it yourself. Worth it once the baseline falls short.", "a_model_serving"),
          opt("classic", "fn", "wrong", "ai_forecast on classic warehouse", "Reuse the old warehouse", "ai_forecast needs a Pro or Serverless SQL warehouse, so a classic warehouse won't run it.", "a_ai_forecast"),
          opt("chat", "agent", "wrong", "LLM chat for the forecast", "Paste the history into a prompt", "The same trap as before: a chat model can't reliably forecast from your history."),
        ] },
      ],
      watch: "Forecasts drift. Compare them with actual sales every week.",
    },
    {
      id: "a_similar", tier: 2, team: "E-commerce", concepts: ["embeddings", "vector-search"],
      problem: "Show products similar to the one a shopper is viewing.",
      chips: ["🛍 Live catalogue", "📝 Text descriptions", "⚡ Quick to load"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("emb", "rag", "best", "Meaning-based similarity search", "Embeddings find similar descriptions", "Descriptions with different words can mean the same thing. Embeddings compare meaning, so similar items surface without shared keywords."),
          opt("co", "ml", "works", "Co-purchase recommender", "Learns from what shoppers buy together", "Strong with lots of purchase history. It needs that history and misses brand-new products."),
          opt("like", "search", "wrong", "Keyword LIKE queries", "Match the words in the title", "Misses products that use different words for the same thing, like 'trainers' and 'sneakers'."),
          opt("llm", "agent", "wrong", "LLM compares every product", "Chat model in each page view", "Far too slow and costly for a shop page, and the answers vary from run to run."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("index", "rag", "best", "AI Search index over descriptions", "Embeddings from a text column", "AI Search can compute embeddings for a text column. A Delta Sync index in continuous mode stays in step with its source table, so similar products stay current.", "a_ai_search"),
          opt("pair", "fn", "works", "ai_similarity for candidate pairs", "Score two strings in SQL", "It scores two strings for ranking in SQL. It's in Public Preview and suits a few candidates, not a whole catalogue.", "a_ai_similarity"),
          opt("served", "ml", "works", "Co-purchase model on Model Serving", "Served model, live scores", "Good for recommendations, but it needs training and an endpoint. Use it as a second stage, not the first.", "a_model_serving"),
          opt("genie", "sql", "wrong", "Genie Agent for similar products", "Ask in plain English", "Text-to-SQL answers questions about tables. It doesn't build a similarity index for a shop page."),
        ] },
      ],
      watch: "Similar isn't the same as compatible. A phone case looks similar to a phone.",
    },
    {
      id: "a_reviews", tier: 2, team: "Marketplace", concepts: ["batch", "summarisation"],
      problem: "Summarise 2 million product reviews every night.",
      chips: ["📚 2 million rows", "🌙 Nightly", "💷 Cost per row matters"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("fnb", "fn", "best", "AI Function over the reviews", "Summarise in a scheduled batch", "Batch summarisation fits a function applied to rows in a scheduled run. No endpoint to babysit, and the output lands in a table."),
          opt("topic", "ml", "works", "Topic model", "Groups reviews into themes", "Finds themes and counts, not readable summaries. Useful alongside a summary, not instead of one."),
          opt("loop", "agent", "wrong", "Chat endpoint in a loop", "One chat call per review", "A chat call per row is slow, fragile and hard to retry. Batch the work instead."),
          opt("avg", "noai", "works", "Average star rating only", "One number per product", "Quick and exact, but it can't say why shoppers are unhappy."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("ais", "fn", "best", "ai_summarize in a scheduled pipeline", "Lakeflow pipeline runs each night", "Batch AI functions run in the pipeline you already schedule.", "a_ai_batch"),
          opt("aiq", "fn", "works", "ai_query in a Lakeflow pipeline", "Your own prompt, same schedule", "Also runs in the pipeline. ai_query is general-purpose, so you write the prompt yourself. ai_summarize is simpler.", "a_lakeflow"),
          opt("per", "agent", "wrong", "One model call per review", "Loop over 2 million API calls", "Two million one-off calls need retries, batching and cost control. The batch function handles the volume for you."),
          opt("live", "idea", "wrong", "Summarise on page open", "On demand, every visit", "Two million summaries on demand would be slow for shoppers and repeated on every visit. Pre-compute them nightly."),
        ] },
      ],
      watch: "Check a sample of summaries each week. One bad summary can repeat across many product pages.",
    },
    {
      id: "a_pii", tier: 2, team: "Governance", concepts: ["data-classification", "pii"],
      problem: "Find which columns across 40 catalogs hold personal data.",
      chips: ["🗂 40 catalogs", "🔍 Columns, not files", "🔒 Personal data"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("scan", "ml", "best", "Automated sensitive-data scan", "Flags likely PII per column", "Checking 40 catalogs by hand misses columns. An automated scan finds candidates at scale, and people confirm them."),
          opt("names", "noai", "works", "Column-name pattern rules", "Look for 'email' or 'phone' in names", "Quick and cheap. It misses a column called 'contact_2' that holds a phone number."),
          opt("hand", "idea", "wrong", "Analysts tag columns by hand", "Each team tags its own tables", "Manual tagging is slow and inconsistent, so columns get missed."),
          opt("export", "risk", "unsafe", "Copy tables to outside chatbot", "Let an external tool read the data", "Copying customer data to an outside tool breaches governance, even for a scan. Keep the scan inside the platform."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("dc", "agent", "best", "Data Classification with auto-tags", "Unity Catalog classifies and tags tables", "Data Classification uses an agent to classify and tag tables in Unity Catalog. Pair the tags with ABAC policies, because tags alone don't mask anything.", "data_classification"),
          opt("abac", "noai", "works", "ABAC policies on known columns", "Masks columns once you know them", "Protects columns you already know about. It doesn't find them, so use it after the scan.", null),
          opt("gsql", "sql", "wrong", "Ask Genie about PII columns", "Plain-English question", "Text-to-SQL answers questions about data. It doesn't classify columns for sensitivity."),
          opt("csv", "risk", "unsafe", "Export samples to shared drive", "Share samples for review", "Sample values leak personal data to everyone with the drive. Share column names, not values."),
        ] },
      ],
      watch: "Tags don't protect data on their own. Add a policy, then check results with the data owners.",
    },
    {
      id: "a_survey", tier: 2, team: "Research", concepts: ["sentiment", "batch-ai"],
      problem: "Track the sentiment trend in 300,000 survey comments a quarter.",
      chips: ["💬 Free text", "📈 Trend over time", "🗓 Quarterly"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("fns", "fn", "best", "AI Function scores each comment", "Score each comment, then average by month", "Sentiment per comment is a text task. A batch function scores every comment, so you can chart the trend."),
          opt("deep", "ml", "works", "Custom deep model", "Trained on your labelled comments", "Works well with plenty of labelled comments. It's overkill to start, and you own the training."),
          opt("words", "noai", "wrong", "Count positive and negative words", "Word lists scored by hand", "Misses negation and sarcasm. 'Not bad at all' counts as negative."),
          opt("paste", "agent", "wrong", "Chat model reads every comment", "Paste comments into a chat", "Pasting 300,000 comments into a chat is slow, costly and hard to repeat. Use a batch function."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("sent", "fn", "best", "ai_analyze_sentiment in a pipeline", "Scores each comment in SQL", "ai_analyze_sentiment scores text inside a SQL query, so the monthly trend is one GROUP BY away.", "a_ai_functions"),
          opt("aiq", "fn", "works", "ai_query with a sentiment prompt", "Your own prompt and output format", "Works too, with more control over the output. You write and check the prompt, and the output format must stay fixed.", "a_ai_functions"),
          opt("sample", "idea", "wrong", "Read a sample by hand", "A few hundred comments", "A sample can tell a story, not show a trend. Hand reading doesn't scale to 300,000 rows."),
          opt("genie", "sql", "wrong", "Genie Agent rates each comment", "Ask it row by row", "Text-to-SQL reads tables. It isn't built to score free text row by row."),
        ] },
      ],
      watch: "Sentiment models miss sarcasm. Check a sample of scores by hand each quarter.",
    },
    {
      id: "a_translate", tier: 2, team: "Catalogue", concepts: ["translation", "batch"],
      problem: "Translate 20,000 product descriptions into five languages.",
      chips: ["🌐 5 languages", "🔁 Updated weekly", "📝 Product text"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("mt", "fn", "best", "AI Function translation", "Machine translation on each row", "Translation is a text task. A batch function gives a first draft for every row and language quickly."),
          opt("agency", "noai", "works", "Agency translation for every update", "Human translators, every change", "Highest quality for brand copy, but slow and costly to repeat weekly. Use it for key pages."),
          opt("lookup", "search", "wrong", "Phrase lookup table", "Swap each word for its translation", "Word-by-word swaps break grammar and word order. Sentences need a model that reads the whole text."),
          opt("unchecked", "agent", "wrong", "Chat model output, published unchecked", "Chat drafts go live as they are", "Chat drafts can read fluently and still be wrong, with product names mangled. Check a sample before publishing."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("ait", "fn", "best", "ai_translate in a pipeline", "Target language per row, on schedule", "ai_translate translates a column in SQL, so each weekly update reruns in the pipeline.", "a_ai_batch"),
          opt("aiq", "fn", "works", "ai_query with a translate prompt", "Your own prompt", "Works, but you write and check the prompt yourself. ai_translate does the job in one call.", "a_ai_functions"),
          opt("paste", "agent", "wrong", "Chat model, copy-paste by hand", "100,000 strings into a chat", "Copy-pasting 100,000 strings into a chat is slow and not repeatable."),
          opt("search", "rag", "wrong", "AI Search over the catalogue", "Search existing text", "Search finds existing text. It doesn't create the translations.", "a_ai_search"),
        ] },
      ],
      watch: "Keep brand names and product codes out of the translation. Have a native speaker check one language.",
    },
    {
      id: "a_dedupe", tier: 2, team: "Data quality", concepts: ["similarity", "entity-resolution"],
      problem: "Find duplicate customer records that have typos in names and addresses.",
      chips: ["👥 800,000 records", "✍️ Typos", "⚖️ Wrong merges are costly"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("score", "fn", "best", "Similarity scores plus rules", "AI scores pairs, rules and a person decide", "Similarity scores find likely matches despite typos. Rules set the merge bar, and a person reviews borderline cases before any merge."),
          opt("exact", "noai", "works", "Exact match on email, phone", "Only identical values match", "Quick and safe, but it misses 'Jon Smith' against 'John Smith'."),
          opt("ml", "ml", "wrong", "Predict merges with no labels", "Classifier with no training pairs", "A classifier needs labelled pairs to learn from. Without them it is guessing."),
          opt("llm", "agent", "wrong", "LLM decides merges, no rules", "Chat model says which records match", "No rules and no review means wrong merges with no audit trail. Keep a deterministic step and a person in the loop."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("sim", "fn", "best", "ai_similarity ranks, then rules", "Score in SQL, merge only by rule", "ai_similarity scores two strings in SQL, so you can rank candidate pairs before rules apply. It's in Public Preview, so test it on your data first.", "a_ai_similarity"),
          opt("vec", "rag", "works", "Vector index over customer records", "AI Search finds candidates", "Works for finding candidates, but it's extra infrastructure for names. A SQL pairing step is simpler.", "a_ai_search"),
          opt("genie", "sql", "wrong", "Ask Genie to list duplicates", "Plain-English question", "Text-to-SQL can run a query for exact duplicates. It isn't a fuzzy matcher for typos."),
          opt("auto", "risk", "unsafe", "Delete duplicates automatically", "Remove the extra rows", "Deleting before review destroys records that may be real. Merge into one survivor, keep an audit trail, and check first."),
        ] },
      ],
      watch: "Keep the merge rules in reviewed, tested code. The model only ranks.",
    },
    {
      id: "a_jira", tier: 3, team: "Platform", concepts: ["tool-calling", "approval"],
      problem: "An assistant files a Jira ticket after it diagnoses a failed job.",
      chips: ["🔧 Calls a tool", "🎫 Writes to Jira", "👀 Needs approval"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("tool", "agent", "best", "Tool-calling agent with approval", "Files a ticket after a person approves", "A tool lets the assistant act on a real system. An approval step stops it filing duplicate or wrong tickets."),
          opt("alert", "noai", "works", "Alert, then a person files", "A runbook and a manual ticket", "Safe and simple, but slow at night. A good fallback until the agent is trusted."),
          opt("describe", "agent", "wrong", "Chatbot only describes the ticket", "Writes ticket text, does nothing else", "The text is useful, but an engineer still copies it. The loop isn't closed."),
          opt("admin", "risk", "unsafe", "Agent with shared admin token", "One powerful Jira login for all actions", "A shared admin login lets the agent change anything, and nobody can see who asked for what."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("mcp", "agent", "best", "External MCP server, shared", "Registered in Unity Gateway", "You can register an external MCP server in Unity Gateway and share it with the team. Registered MCPs use Unity Catalog permissions.", "a_external_mcp"),
          opt("wrap", "fn", "works", "Wrapper that calls Jira API", "Your own code", "Works, but you maintain the wrapper, its auth and its approval check yourself."),
          opt("token", "risk", "unsafe", "Hard-code Jira token in notebook", "Token sits in code", "A token in code leaks through notebooks, logs and git. Store credentials in a secret store."),
          opt("genie", "sql", "wrong", "Genie Agent files the ticket", "Plain-English request", "Text-to-SQL runs queries. It doesn't file tickets in another system."),
        ] },
      ],
      watch: "Limit the tool to the project it needs. An assistant with broad access files tickets nobody asked for.",
    },
    {
      id: "a_csv", tier: 3, team: "Analytics", concepts: ["code-execution", "governance"],
      problem: "A business user uploads a CSV and asks for trend charts.",
      chips: ["📄 One file", "📈 Needs exact numbers", "🙋 Asked by a business user"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("code", "agent", "best", "Agent writes and runs code", "Code computes, the model describes", "Code gives exact sums, trends and charts. The model writes it, and you check the output before anyone acts on it."),
          opt("paste", "agent", "wrong", "Paste the CSV into chat", "The model reads the numbers", "LLMs are unreliable with arithmetic over many rows. A small file can still look right and be wrong."),
          opt("pivot", "noai", "works", "Spreadsheet pivot table", "Excel or a BI tool", "Exact and familiar, but each new question takes the user's time. Good when the question is fixed."),
          opt("public", "risk", "unsafe", "Upload file to public chatbot", "Let an outside tool read it", "Customer data leaves your platform. Never upload company files to outside chatbots."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("gov", "agent", "best", "Code tool on governed data", "File stored in a governed location", "Keeps the file in a governed location and lets the agent run code under controls you set. Review the code it ran."),
          opt("table", "agent", "works", "Agent queries a loaded table", "Governed table, agent answers", "Works once the data is a governed table. The agent is then limited to what that table can answer."),
          opt("chat", "agent", "wrong", "Paste rows into chat", "The model estimates the trend", "The same arithmetic trap: the model estimates trends instead of computing them."),
          opt("share", "risk", "unsafe", "Email file to outside bot", "Quick second opinion", "Sends company data outside governed systems. Keep the file inside your platform."),
        ] },
      ],
      watch: "Show the code the agent ran next to every chart. A chart with no code can't be checked.",
    },
    {
      id: "a_memory_region", tier: 3, team: "Sales", concepts: ["memory", "personal-data"],
      problem: "A chat assistant should remember each user's preferred region across sessions.",
      chips: ["👤 Per user", "📅 Across sessions", "🔒 Personal data"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("mem", "agent", "best", "Agent with a memory store", "Saves durable facts per user", "Memory keeps durable facts, such as a region, and recalls them later. A per-user ID separates records but isn't access control, so use separate stores where isolation matters."),
          opt("profile", "noai", "works", "Save region in profile table", "One row per user, read on each call", "Simple and auditable. You write and read the row yourself, and it stores only what you choose."),
          opt("stuff", "agent", "wrong", "Stuff past chats into prompts", "Paste the full history each time", "Costs more on every call, and the model can still miss the one fact that matters."),
          opt("log", "risk", "unsafe", "Log chats to shared file", "One file everyone can open", "Stores personal data where everyone can read it. Keep only what the user agreed to keep."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("amem", "agent", "best", "Managed agent memory", "Backed by Lakebase, in Beta", "Managed memory keeps durable facts such as a preference, and recalls them later. It's in Beta, so APIs can change.", "agent_memory"),
          opt("ofs", "ml", "works", "Feature store for preference", "A feature table read at each call", "Works for a fixed set of values. It's built for model features, not for chat memory.", "a_online_features"),
          opt("ft", "tune", "wrong", "Fine-tune on her chats", "Train a model per user", "Training a model per user is slow and costly, and you can't cleanly change or delete one fact."),
          opt("ask", "agent", "wrong", "Ask the model to remember", "Rely on the model itself", "A model doesn't keep facts between chats on its own, so it forgets unless something stores the fact."),
        ] },
      ],
      watch: "Memory keeps what users said. Let people see it and delete it.",
    },
    {
      id: "a_coding_spend", tier: 3, team: "Engineering", concepts: ["governance", "rate-limits"],
      problem: "Stop a coding agent overspending on model calls.",
      chips: ["🧑‍💻 Many engineers", "💸 Pay per token", "⏱ Runaway loops"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("gateway", "idea", "best", "Control usage at the gateway", "Limits per user, enforced before the call", "Limits in the gateway cap calls before they cost money. A rule in a wiki can't stop a runaway loop."),
          opt("alerts", "idea", "works", "Monthly budget alerts only", "Email when spend passes a line", "Good for visibility, but alerts arrive after the money is spent. Pair them with hard limits."),
          opt("self", "agent", "wrong", "Agent watches its own spend", "Let the model keep its own budget", "A model can't reliably count its own calls, and a loop can keep going."),
          opt("keys", "risk", "unsafe", "Personal API keys per engineer", "Corporate cards on personal keys", "Personal keys sit outside the gateway's limits and usage tracking. Spend can't be capped or traced."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("rl", "agent", "best", "Per-user request and token limits", "Set in Unity Gateway", "Unity Gateway can set rate limits per user or service principal. When both request and token limits apply, the stricter one is enforced.", "a_rate_limits"),
          opt("perm", "agent", "works", "Model permissions only", "Control who can call a model", "Controls who can call a model, but doesn't cap how much they use. Add rate limits as well.", "a_unity_gateway"),
          opt("quota", "idea", "wrong", "Give the team more quota", "Raise the ceiling", "A bigger ceiling doesn't stop a loop. The spend just grows more slowly."),
          opt("shared", "risk", "unsafe", "One admin token for all", "One key for everyone", "One shared token hides who spent what, and a leaked token has no per-user limit."),
        ] },
      ],
      watch: "Set limits per user and per group, and review the usage tables each week.",
    },
    {
      id: "a_card_guard", tier: 3, team: "Security", concepts: ["guardrails", "pii"],
      problem: "Block prompts that contain customer card numbers before the model sees them.",
      chips: ["💳 Card numbers", "🛑 Block, don't log", "⚡ Every request"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("guard", "idea", "best", "Guardrail check on every prompt", "Checked before the model runs", "A guardrail runs on every request, so a card number is caught before it reaches the model. A prompt rule can be ignored."),
          opt("regex", "noai", "works", "Pattern check in the app", "Regex for 16-digit numbers", "Catches plain card numbers cheaply. It misses numbers typed with spaces or split across lines."),
          opt("judge", "agent", "wrong", "Model judges each prompt", "Model decides if it's sensitive", "Model judgements vary and can be talked around. Use a fixed check for a fixed rule like card numbers."),
          opt("notice", "risk", "unsafe", "Tell users not to share", "A policy line in the system prompt", "A request isn't a control. Users paste what they like, and the model may repeat it back."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("policy", "agent", "best", "Gateway guardrail service policy", "A policy you configure in Unity Gateway", "Service policies implement guardrails for AI services. Configure one for card numbers and test it with fake numbers before you rely on it.", "a_guardrails"),
          opt("appchk", "noai", "works", "Regex check in one app", "Only that app is covered", "Works for one app. Every other tool that calls the model needs the same check, so one is easy to miss."),
          opt("prompt", "agent", "wrong", "Safety rule in system prompt", "Foundation Model API with a rule", "A system prompt is advice, not a filter. The model can still repeat the card number."),
          opt("logs", "risk", "unsafe", "Log full prompts for review", "Keep everything for review", "Logging raw prompts stores the card numbers somewhere else. Mask before logging, or don't log them."),
        ] },
      ],
      watch: "Test the guardrail with fake card numbers in every format users might type.",
    },
    {
      id: "a_next_product", tier: 2, team: "E-commerce", concepts: ["recommender", "low-latency"],
      problem: "Recommend a next-best product inside a 20 ms app call.",
      chips: ["⏱ 20 ms", "🛒 Millions of views", "🔁 Live session data"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("rec", "ml", "best", "Classic recommender model", "Scores candidate products per customer", "A trained recommender scores candidates quickly. It's a classic fit for a tight latency budget."),
          opt("top", "noai", "works", "Precomputed top-items list", "Lookup table refreshed daily", "Very fast and simple. It can't react to what the shopper did in the last minute."),
          opt("llm", "agent", "wrong", "LLM call per page view", "Chat model picks the next product", "A chat model call is too slow for 20 ms, and each answer may differ."),
          opt("fnpv", "fn", "wrong", "AI Function per page view", "Batch AI call on each request", "AI Functions are built for batch and pipelines, not a live call that must answer in 20 ms."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("serve", "ml", "best", "Served model, online features", "Low-latency features at inference", "Online Feature Stores give low-latency reads at scale, and Model Serving can look features up when it scores. Fresh session features come from the store.", "a_online_features"),
          opt("table", "sql", "works", "Table lookup in app database", "Top items per customer, refreshed often", "Fast and easy to run if the table is small and refreshed often enough. Scale and freshness become your problem."),
          opt("batch", "ml", "wrong", "Nightly batch scoring job", "Scores written once a day", "Recommendations are a day old by the time a shopper sees them, so live behaviour is missed."),
          opt("gen", "agent", "wrong", "Generative model per page view", "Chat model writes the suggestion", "A generative call per page view costs more and can't meet a 20 ms budget."),
        ] },
      ],
      watch: "Measure tail latency under real traffic, not one test call.",
    },
    {
      id: "a_contract", tier: 3, team: "Legal", concepts: ["retrieval", "document-ai", "citations"],
      problem: "Check whether a 300-page contract mentions a change-of-control clause.",
      chips: ["📄 300 pages", "🔎 Find the clause", "🔗 Needs page references"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("rag", "rag", "best", "Retrieve passages, then check each", "Find relevant passages, judge them", "A 300-page document is too much for one prompt. Retrieval finds the passages about control changes, and you check each hit against its page."),
          opt("kw", "search", "works", "Keyword search for the phrase", "Search 'change of control'", "Finds the exact phrase quickly. It misses wording like 'a change in ownership of the company'."),
          opt("whole", "agent", "wrong", "Whole contract in one prompt", "Paste 300 pages, ask yes or no", "A yes or no with no page reference can't be checked, and long documents get missed."),
          opt("public", "risk", "unsafe", "Upload contract to public chatbot", "Outside tool reads the contract", "Confidential contracts leave your platform. Never send company documents to outside chatbots."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("parse", "fn", "best", "Parse, prepare, index, retrieve", "ai_parse_document then AI Search", "Parsing keeps page and element positions. ai_prep_search (Beta) readies the text for search, and the AI Search index returns passages to check.", "a_ai_parse_document"),
          opt("extract", "fn", "works", "ai_extract for a clause field", "Schema field per clause", "Works for pulling a clause into a field after parsing. Add a page field to the schema and check it."),
          opt("oneprompt", "agent", "wrong", "Whole document in one prompt", "No parsing, no search", "A single prompt for 300 pages gets long, and the answer has no page reference to check."),
          opt("genie", "sql", "wrong", "Text-to-SQL over the contract", "Ask in plain English", "Text-to-SQL reads tables. A contract is a document, so it can't find clauses in it."),
        ] },
      ],
      watch: "A clause can be worded many ways. A lawyer reviews every hit before it counts.",
    }
  );

  if (typeof module !== "undefined" && module.exports) module.exports = DATA;
})(typeof window !== "undefined" ? window : globalThis);
