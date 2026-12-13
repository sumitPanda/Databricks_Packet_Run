/*
 * Pick the AI: card pack B. Plan cards 25-39 (section 5.4) and Tier 0 concept cards (Layer 0).
 * Cloud-neutral. New ids are prefixed b_. Each Databricks product named here was checked on its docs page
 * (last_checked CHECKED). Concept cards name no product.
 */
(function (root) {
  "use strict";
  const DATA = typeof module !== "undefined" && module.exports ? require("./data.js") : root.DATA;
  const CHECKED = "2026-11-28";

  Object.assign(DATA.SOURCES, {
    b_genie_mcp_src: { title: "Genie One MCP server", url: "https://docs.databricks.com/aws/en/agents/mcp-tools/genie-mcp", last_checked: CHECKED },
    b_mlflow_eval_src: { title: "MLflow 3 GenAI evaluation", url: "https://docs.databricks.com/aws/en/mlflow3/genai/eval-monitor/", last_checked: CHECKED },
    b_mlflow_tracing_src: { title: "MLflow Tracing", url: "https://docs.databricks.com/aws/en/mlflow3/genai/tracing/", last_checked: CHECKED },
    b_mlflow_src: { title: "MLflow on Databricks", url: "https://docs.databricks.com/aws/en/mlflow/", last_checked: CHECKED },
    b_ai_comments_src: { title: "AI-generated comments", url: "https://docs.databricks.com/aws/en/comments/ai-comments", last_checked: CHECKED },
    b_ai_query_src: { title: "ai_query function", url: "https://docs.databricks.com/aws/en/sql/language-manual/functions/ai_query", last_checked: CHECKED },
    b_ai_runtime_src: { title: "AI Runtime overview", url: "https://docs.databricks.com/aws/en/machine-learning/ai-runtime/overview", last_checked: CHECKED },
    b_designated_src: { title: "Designated services (country-specific processing)", url: "https://docs.databricks.com/aws/en/resources/designated-services", last_checked: CHECKED },
    b_unity_gateway_src: { title: "Unity Gateway overview", url: "https://docs.databricks.com/aws/en/unity-gateway/", last_checked: CHECKED },
    b_gateway_budgets_src: { title: "Unity Gateway budgets and spend limits", url: "https://docs.databricks.com/aws/en/ai-gateway/budgets", last_checked: CHECKED },
  });

  Object.assign(DATA.NAMES, {
    b_genie_one_mcp: { name: "Genie One MCP", status: "GA", source: "b_genie_mcp_src", note: "Answers over Databricks data. It does not route to one specific Genie Agent." },
    b_mlflow_eval: { name: "MLflow GenAI evaluation", status: "Current", source: "b_mlflow_eval_src", note: "Scorers are LLM judges or code checks." },
    b_mlflow_tracing: { name: "MLflow Tracing", status: "Current", source: "b_mlflow_tracing_src", note: "Records inputs, outputs, latency and token use of each step." },
    b_mlflow: { name: "MLflow on Databricks", status: "Current", source: "b_mlflow_src" },
    b_uc_ai_comments: { name: "AI-generated comments", status: "Current", source: "b_ai_comments_src", note: "Not to be relied on to detect PII." },
    b_ai_query: { name: "ai_query", status: "Current", source: "b_ai_query_src", note: "Not available on Databricks SQL Classic. Takes a response format." },
    b_ai_runtime: { name: "AI Runtime", status: "Current", source: "b_ai_runtime_src", note: "Serverless GPU compute. Some features are Beta or Public Preview." },
    b_in_country: { name: "In-country processing for AI features", status: "Current", source: "b_designated_src", note: "Only listed countries and listed features (for example Genie Code, Genie Agents chat, AI/BI dashboards), and only with cross-Geo processing off. AI Functions, Model Serving and AI Search aren't on the list." },
    b_unity_gateway: { name: "Unity Gateway", status: "Current", source: "b_unity_gateway_src", note: "Single control point for model calls, tools and spend." },
    b_gateway_budgets: { name: "Unity Gateway budgets", status: "Current", source: "b_gateway_budgets_src", note: "Blocking is approximate, not a hard cap." },
  });

  const opt = (id, kind, tag, title, sub, why, product) => ({ id: id, kind: kind, tag: tag, title: title, sub: sub, why: why, product: product || null });

  DATA.CARDS.push(
    /* ---------- Plan cards 25-39 ---------- */

    {
      id: "b_validate_email", tier: 1, team: "Web forms", concepts: ["no-ai", "rules"], noAiBonus: true,
      problem: "Check that a sign-up form's email looks like a real address.",
      chips: ["⚡ Instant check", "🔁 Every sign-up", "💸 Almost free"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("rule", "noai", "best", "Pattern rule (regex)", "One format check on the form", "A format rule runs in microseconds, costs nothing and gives the same answer every time. It can't tell whether the mailbox exists."),
          opt("confirm", "noai", "works", "Format rule plus confirmation email", "Click-to-confirm link", "A confirmation email proves the mailbox exists and the owner reads it. It is slower, but it is a real check."),
          opt("llm", "agent", "wrong", "An LLM call per keystroke", "Ask a chat model if it looks right", "Slow, costly and inconsistent. The model may reject good addresses and accept bad ones."),
          opt("ml", "ml", "wrong", "Train a classifier on emails", "Good and bad addresses as labels", "Overkill. A format rule already gives the exact answer, and training adds cost with no gain."),
        ] },
      ],
      watch: "A format check can't prove an address is real. Add a confirmation email when that matters.",
    },

    {
      id: "b_one_entry_point", tier: 2, team: "Data office", concepts: ["text-to-sql", "governance"],
      problem: "Give staff one place to ask data questions, instead of a separate tool per team.",
      chips: ["🏢 Many teams", "🗂 Governed data", "👥 Non-technical staff"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("sqlfront", "sql", "best", "Text-to-SQL over governed data", "Plain question in, governed query out", "One front door turns each question into a query on governed tables. Teams don't each need their own tool."),
          opt("dash", "noai", "works", "A fixed dashboard per team", "Built once per question", "Fine for questions that never change. A new question still needs someone to build another view."),
          opt("llmmem", "agent", "wrong", "An LLM answering from memory", "It seems to know the numbers", "Models don't hold your company's numbers. Answers can look sure and still be made up."),
          opt("rag", "rag", "wrong", "Search over exported reports", "Index last quarter's PDFs", "Numbers in exported reports go stale and get re-read by a model. Query the source tables instead."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("mcp", "agent", "best", "Genie One MCP", "One MCP server for agents and apps", "An agent or app sends a plain question. Genie writes governed SQL and returns the answer with its cited sources.", "b_genie_one_mcp"),
          opt("per", "agent", "works", "One Genie Agent per team", "Each team asks its own agent", "Curated per team and quick to start. Staff have to know which agent to ask.", "genie_agents"),
          opt("router", "agent", "wrong", "Hand-built router per team", "Your own code picks the right tool", "You maintain that routing code for every team, and every change needs testing."),
          opt("export", "risk", "unsafe", "Export every table to one file", "Copy the data out of governance", "A shared export sits outside the platform's permissions. Anyone with the file can see all of it."),
        ] },
      ],
      watch: "One front door is only as safe as the permissions behind it. Check who can see which tables.",
    },

    {
      id: "b_compare_agents", tier: 2, team: "Platform", concepts: ["evaluation", "release-gate"],
      problem: "Decide whether version 2 of an agent is safe to release over version 1.",
      chips: ["🆚 Two versions", "🧪 Same questions", "🚦 Release gate"],
      rounds: [
        { prompt: "What should you do before release?", options: [
          opt("fixed", "agent", "best", "Score both on one fixed test set", "Same questions, same scoring", "Only a fixed set shows whether version 2 is really better. Any difference comes from the version, not the questions."),
          opt("spot", "noai", "works", "Hand-check a few answers each", "Read ten answers from each version", "Catches obvious breakage. Ten answers can't show a small drop in quality."),
          opt("play", "risk", "wrong", "Try it in the playground", "It looked fine when I tried it", "One or two tries show very little. The answers you didn't try could be worse."),
          opt("ship", "risk", "wrong", "Ship it and watch complaints", "Let users find the problems", "Users find the problems for you, after the bad answers have already reached them."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("evalbest", "agent", "best", "MLflow GenAI evaluation", "Scorers on a shared dataset", "Scorers grade each answer. Run the same evaluation on both versions, then compare the results.", "b_mlflow_eval"),
          opt("trace", "agent", "works", "MLflow Tracing on each version", "Records every step of each answer", "Shows what each version did, step by step. It doesn't score quality on its own.", "b_mlflow_tracing"),
          opt("five", "idea", "wrong", "Five questions the developer thought of", "A handful of test prompts", "Too few, and they only test what the developer already expects."),
          opt("manual", "risk", "wrong", "Compare by reading the outputs", "Eyeball both versions", "Slow and uneven. Two people will score the same answers differently."),
        ] },
      ],
      watch: "Build the test set before you change the agent, or you will end up fitting the test to the change.",
    },

    {
      id: "b_why_wrong_yesterday", tier: 2, team: "Support", concepts: ["observability", "tracing"],
      problem: "An agent gave a wrong answer yesterday. Find out why.",
      chips: ["🕰 Yesterday's answer", "🔍 Needs the steps", "📜 Past conversations"],
      rounds: [
        { prompt: "What's the first step?", options: [
          opt("trace", "agent", "best", "Open the stored trace of that answer", "Each step, input, output and time", "A trace shows each step the agent took, with inputs, outputs and timings. You see the real cause, not a guess."),
          opt("rerun", "agent", "works", "Re-run the question with logging on", "Capture the steps from now on", "Helps the next time it happens. It can't show what happened yesterday."),
          opt("reask", "risk", "wrong", "Ask the agent again and hope", "Same question, new answer", "The answer may differ this time, so you learn nothing about yesterday's."),
          opt("explain", "agent", "wrong", "Ask the model why it answered that", "It explains itself", "The explanation can sound right without matching what actually ran."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("mlt", "agent", "best", "MLflow Tracing", "Records inputs, outputs, latency and tokens", "Tracing keeps a record of each step, so you can look back at the run that gave the wrong answer.", "b_mlflow_tracing"),
          opt("evaltrace", "agent", "works", "Judges scoring past traces", "Patterns across many answers", "Shows which kinds of answers go wrong. It won't name the one step that broke.", "b_mlflow_eval"),
          opt("print", "agent", "wrong", "Print statements in the endpoint code", "Add logs for next time", "Helps the next question. Yesterday's answer has no record to read."),
          opt("live", "risk", "wrong", "Re-test the wrong answer on live users", "Try it in production again", "Real users would see the wrong answer again. Test in a safe copy instead."),
        ] },
      ],
      watch: "Keep tracing on for production agents. You can't debug yesterday's answer from nothing.",
    },

    {
      id: "b_column_descriptions", tier: 2, team: "Data governance", concepts: ["generative-assist", "governance"],
      problem: "Write first-draft column descriptions for a new catalog with 400 tables.",
      chips: ["🗂 400 tables", "👀 Owners are busy", "🔐 Some PII columns"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("draft", "fn", "best", "AI draft, then human review", "Drafts for owners to check", "Drafts save hours on a big catalog. An owner checks each comment before it counts as documented."),
          opt("hand", "noai", "works", "Owners write every comment", "Slow, but owners know their columns", "Accurate, but slow across 400 tables. Start with the key tables."),
          opt("skip", "risk", "wrong", "Leave the tables undocumented", "Save the effort", "Nobody can find or trust columns they can't understand. Every later project pays for it."),
          opt("pii", "risk", "unsafe", "Trust AI comments on PII columns", "No review for sensitive fields", "Databricks says not to rely on AI comments to detect PII. Check sensitive columns by hand."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("uc", "fn", "best", "AI-generated comments in Unity Catalog", "Generate, then accept or discard", "Unity Catalog can draft comments for tables and columns. You review each one before you keep it.", "b_uc_ai_comments"),
          opt("script", "noai", "works", "A script that fills names and types", "Column names and data types only", "Fills the gaps quickly. It can't say what a column means, so it is only a start."),
          opt("chat", "risk", "unsafe", "Paste the schema into an outside chatbot", "Quick draft from any tool", "Column names can reveal sensitive systems. Keep schema details inside the platform."),
          opt("memory", "risk", "wrong", "Write comments from memory", "Guess what the columns mean", "Guesses go into the catalog as fact, and future users will trust them."),
        ] },
      ],
      watch: "Draft comments are a start, not a record. An owner signs off each one.",
    },
    {
      id: "b_product_titles", tier: 2, team: "Catalogue", concepts: ["structured-output", "model-customisation"],
      problem: "Rewrite 5 million product titles in one strict house format, every night.",
      chips: ["🔢 5 million rows", "📐 Strict format", "🌙 Nightly run"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("batch", "fn", "best", "Batch AI with a fixed output schema", "Same format on every row", "A schema sets the output shape, and a batch job covers every row. The format comes from the schema, not only from the prompt."),
          opt("small", "tune", "works", "Small model trained on titles", "Customised for one narrow job", "Can cost less per title at this volume. It needs good approved examples and a test that proves it beats the simpler option."),
          opt("long", "agent", "wrong", "Ever-longer prompts on the biggest model", "More rules in every call", "Costs more on every title, and the format still isn't guaranteed."),
          opt("chat", "agent", "wrong", "A chat agent per title", "Agent loop for each title", "Five million agent loops are slow and costly. Agents suit open-ended tasks, not a fixed format."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("aiq", "fn", "best", "ai_query with a JSON format", "Structured output, batch in SQL", "ai_query takes a response format, so each row returns the fields you define. It is not available on classic SQL warehouses.", "b_ai_query"),
          opt("runtime", "tune", "works", "Fine-tune small model on AI Runtime", "Serverless GPU training", "Training a smaller model is possible on serverless GPU compute. Plan time for data prep and tests.", "b_ai_runtime"),
          opt("ftold", "tune", "wrong", "Foundation Model Fine-tuning", "Hosted fine-tuning", "This offering has reached end of life. Use AI Runtime instead.", "fine_tuning"),
          opt("loop", "agent", "wrong", "Chat endpoint called in a Python loop", "One request per title", "Slow to run and hard to restart mid-batch. It still needs the same format check.", "fmapi"),
        ] },
      ],
      watch: "Check the output format on a sample of rows every run. A strict format still needs a test.",
    },

    {
      id: "b_scratch_camera", tier: 2, team: "Manufacturing", concepts: ["computer-vision", "image-ai"],
      problem: "Spot scratches on machined parts from a line camera, in real time.",
      chips: ["📷 Live camera", "⏱ Seconds per part", "🏭 Same parts every shift"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("vision", "ml", "best", "Trained vision model", "Learns from good and scratched photos", "A model trained on labelled images is fast, and it gives the same answer for the same photo. It suits a fixed set of parts."),
          opt("rules", "noai", "works", "Image rules on brightness and edges", "Hand-coded checks on pixels", "Catches big, obvious scratches. Subtle ones slip past, and lighting changes break the rules."),
          opt("chat", "agent", "wrong", "General chat model per image", "Ask: 'Any scratches?'", "Slow per part and inconsistent. The same photo can get a different answer on each call."),
          opt("name", "fn", "wrong", "Text AI on the camera's file name", "Read the metadata", "A picture isn't text. A file name says nothing about surface damage."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("serve", "ml", "best", "Vision model on Model Serving", "Scores each image over a REST endpoint", "Each served model is exposed as a REST API, so the line can ask for a score per part.", "model_serving"),
          opt("batch", "ml", "works", "Batch scoring of saved images", "Score after each shift", "Good for reports. Too slow to stop a bad part on the line."),
          opt("mm", "agent", "wrong", "Multimodal chat model per photo", "Foundation Model API call per image", "Slow and inconsistent per photo. A trained model is steadier for one fixed job.", "fmapi"),
          opt("ftold", "tune", "wrong", "Fine-tune a chat model on scratch photos", "Teach a general model the defects", "Foundation Model Fine-tuning has reached end of life. A trained vision model fits this job better.", "fine_tuning"),
        ] },
      ],
      watch: "Retrain when new scratch types or new lighting appear. A model that was right last month can drift.",
    },

    {
      id: "b_delivery_notes", tier: 2, team: "Logistics", concepts: ["document-ai", "extraction"],
      problem: "Read handwritten delivery notes and capture the signature date from each one.",
      chips: ["✍️ Handwriting", "📅 Date needed", "📦 Daily volume"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("docai", "fn", "best", "Document AI: read the scan, pull fields", "Parse first, then extract", "Scans need reading before fields can be pulled out. Pipelines can then load those fields into a table."),
          opt("train", "ml", "works", "Train a handwriting model", "Labelled scans for your forms", "Possible with many labelled scans. Heavy to build for a few forms."),
          opt("rules", "noai", "wrong", "Regex rules over OCR text", "Patterns for each form", "Rules suit fixed, printed layouts. Handwriting varies too much for fixed patterns."),
          opt("manual", "noai", "wrong", "Manual data entry", "Type each note in", "Slow and costly at daily volume. Typing errors slip in too."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("parse", "fn", "best", "Parse the scan, then query for the date", "ai_parse_document, then ai_query with a JSON format", "Parse the scan, then ask for the named date field in a fixed format. Check handwritten dates on a sample, because the parsing docs don't promise handwriting.", "b_ai_query"),
          opt("keyed", "noai", "works", "Scan to text, then a person keys the date", "People check the hard cases", "Reliable on the date alone, and a sound fallback. It is slow at volume."),
          opt("chat", "agent", "wrong", "A general chat model per scan", "Ask: 'What's the signature date?'", "Works on a few scans. Free-form answers per scan are hard to load into a table.", "fmapi"),
          opt("public", "risk", "unsafe", "Upload scans to a public chatbot", "Quick and free", "Delivery notes can carry customer names and addresses. Keep them on the platform."),
        ] },
      ],
      watch: "Check handwritten dates on a sample each week. Handwriting is where extraction tools slip.",
    },

    {
      id: "b_bank_residency", tier: 3, team: "Banking", concepts: ["data-residency", "geo"],
      problem: "A regional bank wants an assistant, and its customer data must not leave the country.",
      chips: ["🌏 Must stay in country", "🔐 Customer data", "🏦 Regulated"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("rag", "rag", "best", "Retrieval over approved bank documents", "Answers from its own texts, with sources", "Answers come from the bank's own texts and can cite them. Before promising in-country, check that every part (model, search, functions) is on the in-country list."),
          opt("faq", "search", "works", "Search a fixed FAQ", "Pick the matching FAQ answer", "Keeps every step in-house and predictable. It can't answer questions the FAQ doesn't cover."),
          opt("newest", "risk", "wrong", "Pick the newest model and hope", "Use the latest model", "A model name doesn't say where data is processed. Check the residency docs first."),
          opt("foreign", "risk", "unsafe", "Send customer data to a foreign hosted model", "Best quality, no checks", "Breaks the residency rule, because customer data leaves the country."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("check", "idea", "best", "Check the in-country list first", "Country, feature and cross-Geo setting", "In-country processing is listed for specific countries and features, and only with cross-Geo processing off. Confirm your row before you design.", "b_in_country"),
          opt("searchonly", "search", "works", "Search-only design, no model calls", "Keeps the model question out", "Sidesteps the model question. You still need to check where the search data is stored."),
          opt("crossgeo", "risk", "unsafe", "Leave cross-Geo processing on by default", "Default setting, no change", "With cross-Geo processing on, requests can be processed outside the country. Turn it off for this data.", "b_in_country"),
          opt("pick", "agent", "wrong", "Pick a model by its name and go", "Trust the model label", "Model names don't say where data is processed. Check the docs for your country and feature.", "b_in_country"),
        ] },
      ],
      watch: "Residency is about the country. A Geo is wider, so check the table for your country, not the Geo name.",
    },
    {
      id: "b_crm_address", tier: 3, team: "Customer service", concepts: ["tool-use", "approval"],
      problem: "An assistant should update a customer's address in the CRM.",
      chips: ["🏠 Customer data", "✍️ Writes data", "👤 Human sign-off"],
      rounds: [
        { prompt: "What's the safe pattern?", options: [
          opt("propose", "agent", "best", "Agent proposes, a person confirms", "Change shown, then approved", "The agent prepares the change and a person confirms before the write. Mistakes are caught before they reach the CRM."),
          opt("form", "noai", "works", "Customer edits their own address", "A form, no agent involved", "No AI risk at all. Slower, but the customer makes the change."),
          opt("direct", "risk", "unsafe", "Agent writes straight to the CRM", "No check, fully automatic", "One misread address updates the record with no check. Undoing it is painful."),
          opt("shared", "risk", "unsafe", "Agent uses a shared admin login", "One account for all writes", "No per-person audit trail, and the account can change far more than addresses."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("validate", "agent", "best", "Validate in code, then confirm in the app", "Format checks, then a confirm button", "Code checks the address format first. A person confirms in the app before the write goes ahead."),
          opt("rules", "agent", "works", "Format checks in code, no confirmation", "Automatic after the checks", "Catches bad formats. It can't catch a wrong address that is well formed."),
          opt("sql", "sql", "wrong", "Model writes SQL to update the CRM table", "Free-form SQL from a chat", "Unchecked SQL on live customer data. One bad statement can change the wrong rows."),
          opt("access", "risk", "unsafe", "Give the agent write access to the CRM table", "Full write rights for the agent", "Grants more than an address change needs, with no confirmation step."),
        ] },
      ],
      watch: "Log every change with who approved it. Keep the agent's rights limited to this one action.",
    },

    {
      id: "b_support_test_set", tier: 2, team: "Support", concepts: ["evaluation-data", "ground-truth"],
      problem: "Build a test set to judge a support bot before its release.",
      chips: ["💬 Real customer chats", "🧑‍🏫 Expert answers", "🚦 Release gate"],
      rounds: [
        { prompt: "What should you build first?", options: [
          opt("expert", "idea", "best", "Real questions with expert answers", "From past tickets, checked by experts", "Real phrasing and expert answers show where the bot fails before customers do."),
          opt("synth", "agent", "works", "Synthetic questions from help articles", "An LLM writes them from the docs", "A quick start. It misses how real customers actually phrase things."),
          opt("dev", "idea", "wrong", "Five questions the developer thought of", "The questions I'd ask", "Too few, and they only test what the developer already expects."),
          opt("self", "risk", "wrong", "Use the bot's own answers as the truth", "Compare the bot with itself", "A test that grades the bot against its own output proves nothing."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("mlflow", "agent", "best", "MLflow GenAI evaluation on the set", "Scorers run on every version", "Scorers grade each answer on the same set, so versions can be compared run after run.", "b_mlflow_eval"),
          opt("traces", "agent", "works", "Add live traces to the set over time", "Real questions from production", "Traces of real use can grow the set. Have an expert check each new case before it counts.", "b_mlflow_tracing"),
          opt("hand", "noai", "wrong", "Run the same five questions by hand", "A quick manual check", "Repeatable only if you keep the same five. Too few to show a real pattern."),
          opt("copy", "risk", "unsafe", "Copy real customer chats into a shared file", "Quick test data", "Customer conversations can carry personal data. Use an approved, access-controlled copy."),
        ] },
      ],
      watch: "A test set goes stale. Refresh it from real tickets every month.",
    },
    {
      id: "b_customer_segments", tier: 2, team: "Marketing", concepts: ["unsupervised", "clustering"],
      problem: "Group customers into segments, with no labels to start from.",
      chips: ["👥 No labels", "🧮 Many columns", "📊 Used for campaigns"],
      rounds: [
        { prompt: "What kind of AI fits?", options: [
          opt("cluster", "ml", "best", "Unsupervised clustering", "Groups by similarity, no labels needed", "Finds groups of similar customers without labels. Analysts name the groups afterwards."),
          opt("supervised", "ml", "wrong", "Supervised classifier", "Predict a segment label", "Needs labelled segments first. You don't have them, so there is nothing to learn from."),
          opt("rules", "noai", "works", "Simple rules on spend and frequency", "Thresholds you set", "Clear and easy to explain for a few groups. Clustering can find groups you didn't think to write rules for."),
          opt("llm", "agent", "wrong", "Ask an LLM to invent the segments", "Let the model decide the groups", "Gives plausible-sounding groups with no link to the data. Results change between runs."),
        ] },
        { prompt: "How would you deliver it on Databricks?", options: [
          opt("mlflow", "ml", "best", "Train a clustering model, log with MLflow", "Logged and versioned batch job", "MLflow logs the model, its parameters and its code version, so the segments can be reproduced.", "b_mlflow"),
          opt("aifn", "fn", "works", "AI Function to assign known segments", "Classify each customer into existing groups", "Works once the segment list is fixed. It doesn't discover new groups.", "ai_functions"),
          opt("genie", "sql", "wrong", "Ask Genie to create the segments", "Plain English question", "Genie answers questions about your data. It doesn't build a segmentation model.", "genie_agents"),
          opt("llmloop", "agent", "wrong", "LLM call per customer to pick a group", "One call per row", "Slow and costly across many customers, and groups can shift between runs.", "fmapi"),
        ] },
      ],
      watch: "Clusters are a starting point. Check that each segment is big enough and makes sense to the business.",
    },

    /* ---------- Tier 0 concept cards (Layer 0). One round, all options kind "idea". ---------- */

    {
      id: "b_learning_types", tier: 0, team: "Concept", concepts: ["supervised", "unsupervised", "reinforcement"],
      problem: "A bank has 3 years of past loans, each marked paid or defaulted. Which learning type fits?",
      chips: ["🏦 Labelled history", "🎯 Predict one outcome"],
      rounds: [
        { prompt: "Which is it?", options: [
          opt("sup", "idea", "best", "Supervised learning", "Labelled examples teach a prediction", "Each loan comes with its outcome. The model learns the link between inputs and the label, then predicts it for new loans."),
          opt("uns", "idea", "works", "Unsupervised learning", "Finds groups, no labels used", "It can group loans, but it doesn't learn the paid or defaulted label. You would still need labels to check it."),
          opt("rl", "idea", "wrong", "Reinforcement learning", "Learns from rewards over trials", "It learns by acting and getting rewards. Past loans aren't a trial-and-reward setup."),
          opt("chat", "idea", "wrong", "Ask a chatbot to read the loans", "Prompt it, no training", "Asking doesn't teach it your labels. It may guess, and it won't learn your pattern."),
        ] },
      ],
      watch: "Labels decide the type. Known outcomes mean supervised. No labels mean unsupervised. Rewards from actions mean reinforcement.",
    },

    {
      id: "b_tokens_context", tier: 0, team: "Concept", concepts: ["tokens", "context-window"],
      problem: "You pasted a 300-page contract into the assistant, and the answer ignored the last part. Why?",
      chips: ["📄 Long input", "🔢 Counted in tokens", "🪟 Fixed window"],
      rounds: [
        { prompt: "What's the most likely cause?", options: [
          opt("window", "idea", "best", "Input is longer than the context window", "Part of the text doesn't fit", "Models read text as tokens. Each request has a fixed window, and text beyond it isn't in the request."),
          opt("retrieve", "idea", "works", "Retrieval sent only the key passages", "A fix, not the cause", "Picking the relevant passages means less needs to fit. It is a good fix for long documents."),
          opt("skim", "idea", "wrong", "The model stopped reading on purpose", "It skimmed the back half", "Models don't skim by choice. Text that isn't in the request never reaches the model."),
          opt("trained", "idea", "wrong", "It was in the training data", "The model learned the contract", "Training doesn't store your contract. Content has to be in the request, or retrieved into it."),
        ] },
      ],
      watch: "Tokens set both the limit and the bill. Long inputs need selection, not hope.",
    },

    {
      id: "b_temperature", tier: 0, team: "Concept", concepts: ["temperature", "sampling"],
      problem: "The same prompt gave two different answers. What explains it?",
      chips: ["🎲 Same prompt", "🔁 Different output", "🌡 A setting to tune"],
      rounds: [
        { prompt: "What's really going on?", options: [
          opt("sample", "idea", "best", "The model samples its next words", "Likely words are picked, not fixed", "Each word is picked from likely options. Temperature sets how wide that choice is. Lower temperature makes answers repeat more."),
          opt("learned", "idea", "wrong", "The model learned from the first answer", "It updated itself in between", "The model doesn't learn from its own answers while you chat. Training happened before release."),
          opt("retrain", "idea", "wrong", "The model retrained between the two calls", "Weights changed overnight", "Retraining is a separate, planned step. Two calls minutes apart use the same model."),
          opt("broken", "idea", "wrong", "The model is broken", "A fault, not a design choice", "Some variation is by design. It's a setting, not a fault."),
        ] },
      ],
      watch: "Lower temperature gives steadier answers, not guaranteed correct ones.",
    },

    {
      id: "b_hallucination", tier: 0, team: "Concept", concepts: ["hallucination", "grounding"],
      problem: "The assistant cited a paper with a real-sounding title that doesn't exist. What happened?",
      chips: ["📄 Fake citation", "💬 Sounds sure", "🔍 Nothing checked it"],
      rounds: [
        { prompt: "What's the right name for this?", options: [
          opt("halluc", "idea", "best", "Hallucination: fluent, not grounded", "Likely words, no check against facts", "Models produce likely-sounding text. Nothing checks it against a real source unless you supply one."),
          opt("lied", "idea", "wrong", "The model lied on purpose", "It knew the paper was fake", "Models have no intent. They generate likely text, which can be false."),
          opt("cold", "idea", "wrong", "Low temperature made it invent things", "Too little randomness", "Temperature changes how varied the output is. It doesn't make text factual."),
          opt("verified", "idea", "wrong", "It checked the citation and it was valid", "Fluent output proves itself", "Fluent output is not a check. Nothing verified this citation."),
        ] },
      ],
      watch: "Fluent is not the same as true. Ground answers in sources you can check.",
    },

    {
      id: "b_prompt_rag_ft", tier: 0, team: "Concept", concepts: ["prompting", "rag", "fine-tuning"],
      problem: "A support bot must answer from this month's price list, which changes weekly. Which approach fits?",
      chips: ["💷 Changes weekly", "📚 Needs current facts", "🔗 Should cite"],
      rounds: [
        { prompt: "Which approach?", options: [
          opt("rag", "idea", "best", "Retrieval (RAG) on the price list", "Fetch the current list at question time", "Passages from the current list are added at question time. Answers follow the weekly changes and can cite the source."),
          opt("prompt", "idea", "works", "Paste the price list into the prompt", "Put the list in every request", "Works while the list is short. It uses up the context window and must be pasted each time."),
          opt("ft", "idea", "wrong", "Fine-tune on this week's list", "Train the model on the prices", "Training fixes knowledge at one moment. Next week's prices need another training run."),
          opt("rule", "idea", "wrong", "Write a rule: 'Always be accurate'", "Behaviour instruction only", "A rule shapes style. It adds no prices, so the bot still can't know them."),
        ] },
      ],
      watch: "Prompting changes how the model behaves. RAG changes what it can see. Fine-tuning changes the model itself.",
    },

    {
      id: "b_embeddings", tier: 0, team: "Concept", concepts: ["embeddings", "similarity"],
      problem: "A shopper searches 'cheap flights' and should also see 'budget airfare'. What makes that match possible?",
      chips: ["🔎 Search by meaning", "🧭 Similar text", "🧩 Vectors"],
      rounds: [
        { prompt: "What makes the match work?", options: [
          opt("emb", "idea", "best", "Embeddings: similar meaning, nearby vectors", "Text turned into lists of numbers", "Each text becomes a list of numbers. Texts with similar meaning land close together, so 'nearby' means 'related'."),
          opt("syn", "idea", "works", "Keyword index with synonym lists", "Hand-made word lists", "Works for the terms you listed. Each new phrasing needs another line."),
          opt("count", "idea", "wrong", "Counting matching words", "Exact word overlap", "'Budget airfare' shares no words with 'cheap flights'. Counting words misses shared meaning."),
          opt("tok", "idea", "wrong", "Tokens that store the meaning", "Each token holds a definition", "Tokens are pieces of text for counting and limits. They don't hold meaning on their own."),
        ] },
      ],
      watch: "Embeddings find related text. They don't say whether the related text is correct.",
    },

    {
      id: "b_reasoning", tier: 0, team: "Concept", concepts: ["reasoning-models", "cost"],
      problem: "A puzzle needs five steps of logic before the answer. Which model type helps most?",
      chips: ["🧩 Multi-step", "🐢 Slower is fine", "💷 Costs more per call"],
      rounds: [
        { prompt: "Which model type?", options: [
          opt("reason", "idea", "best", "A reasoning model", "Spends extra compute working through steps", "It spends extra compute thinking before it answers. That helps on multi-step problems, at the cost of speed and price."),
          opt("cot", "idea", "works", "A standard model, steps written in the prompt", "Ask it to show its working", "Gets part of the benefit on simple chains. Less dependable on hard problems."),
          opt("fast", "idea", "wrong", "A reasoning model for a one-line translation", "Use the slow model for everything", "Slower and costlier, with no gain on a simple task."),
          opt("embed", "idea", "wrong", "An embedding model", "Turns text into vectors", "Embeddings find similar text. They don't work through steps to an answer."),
        ] },
      ],
      watch: "Reasoning models help on multi-step problems. For simple lookups they just cost more and wait longer.",
    },

    {
      id: "b_structured_output", tier: 0, team: "Concept", concepts: ["structured-output", "schema"],
      problem: "A pipeline must load the model's answer into a table. Which output format fits?",
      chips: ["🧾 Loads into a table", "🔧 Fixed fields", "🚫 No guessing"],
      rounds: [
        { prompt: "Which output format?", options: [
          opt("schema", "idea", "best", "A fixed schema with named fields", "JSON with set keys and types", "Each answer has the same named fields and types. The pipeline can check it and load it without guessing."),
          opt("list", "idea", "works", "A numbered list, parsed by a script", "Script splits on the numbers", "It can work, but any change in wording breaks the script."),
          opt("para", "idea", "wrong", "A friendly paragraph", "Warm, readable answer", "Readable for people, but the pipeline has no fields to pick from."),
          opt("chart", "idea", "wrong", "A chart image", "A picture of the answer", "A picture can't be loaded into a table."),
        ] },
      ],
      watch: "Free text is fine for people. Pipelines need a fixed shape, and the schema is how you ask for it.",
    },

    {
      id: "b_multimodal", tier: 0, team: "Concept", concepts: ["multimodal", "vision"],
      problem: "Staff want to ask questions about photos of paper receipts. What kind of model is needed?",
      chips: ["🖼 Images in", "🧾 Receipts", "🧠 Model must see the picture"],
      rounds: [
        { prompt: "What kind of model?", options: [
          opt("mm", "idea", "best", "A multimodal model", "Takes images as input", "A multimodal model reads the image itself, so layout and marks on the page are available to it."),
          opt("ocr", "idea", "works", "Text recognition first, then a text model", "Read the text, then ask", "Works for clean print. It loses layout clues, and misreads on messy photos can slip through."),
          opt("name", "idea", "wrong", "A text model given the file name", "Just the file name in the prompt", "A file name says almost nothing about what is on the receipt."),
          opt("guess", "idea", "wrong", "A text model asked to imagine the receipt", "No image is sent", "It can't read the image, so its answers would be invented."),
        ] },
      ],
      watch: "A multimodal model isn't always the best pick. A purpose-built model can beat it on one narrow task.",
    },
  );

  if (typeof module !== "undefined" && module.exports) module.exports = DATA;
})(typeof window !== "undefined" ? window : globalThis);
