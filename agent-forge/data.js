/*
 * Agent Forge catalogue: slots, gate types, components, failures, names and sources.
 * Missions live in missions_*.js and push into DATA.MISSIONS.
 * Cost and latency are relative (0-3), never prices. Checked against Databricks docs 2026-11-28.
 */
(function (root) {
  "use strict";
  const CHECKED = "2026-11-28";
  const D = "https://docs.databricks.com/aws/en/";

  const SOURCES = {
    fmapi: { title: "Foundation Model APIs", url: D + "machine-learning/foundation-model-apis", last_checked: CHECKED },
    model_serving: { title: "Model Serving", url: D + "machine-learning/model-serving/", last_checked: CHECKED },
    unity_gateway: { title: "AI governance with Unity Gateway", url: D + "ai-gateway/", last_checked: CHECKED },
    ug_rate_limits: { title: "Unity Gateway rate limits", url: D + "ai-gateway/rate-limits", last_checked: CHECKED },
    ug_policies: { title: "Unity Gateway service policies (guardrails)", url: D + "ai-gateway/moderate-tutorial", last_checked: CHECKED },
    legacy_gateway: { title: "AI Gateway on serving endpoints (legacy)", url: D + "ai-gateway/overview-serving-endpoints", last_checked: CHECKED },
    ai_search: { title: "Databricks AI Search", url: D + "vector-search/vector-search", last_checked: CHECKED },
    ai_search_create: { title: "Create an AI Search index", url: D + "ai-search/create-ai-search", last_checked: CHECKED },
    genie: { title: "Genie", url: D + "genie/", last_checked: CHECKED },
    genie_volumes: { title: "Analyze files in volumes with a Genie Agent", url: D + "genie-agents/volumes", last_checked: CHECKED },
    genie_mcp: { title: "Genie One MCP", url: D + "agents/mcp-tools/genie-mcp", last_checked: CHECKED },
    mcp: { title: "MCP on Databricks", url: D + "agents/mcp-tools/", last_checked: CHECKED },
    dbsql_mcp: { title: "Databricks SQL MCP", url: D + "agents/mcp-tools/databricks-sql", last_checked: CHECKED },
    ext_mcp: { title: "External MCP services", url: D + "generative-ai/agent-framework/external-connection-tools", last_checked: CHECKED },
    knowledge_assistant: { title: "Knowledge Assistant (legacy)", url: D + "agents/agent-bricks/knowledge-assistant", last_checked: CHECKED },
    ai_functions: { title: "AI Functions", url: D + "large-language-models/ai-functions", last_checked: CHECKED },
    apps_auth: { title: "Databricks Apps authorization", url: D + "dev-tools/databricks-apps/auth", last_checked: CHECKED },
    agent_auth_legacy: { title: "Agent authentication on Model Serving", url: "https://learn.microsoft.com/en-us/azure/databricks/agents/custom-agents/model-serving/agent-authentication-model-serving", last_checked: CHECKED },
    obo_blog: { title: "On-behalf-of-user authorization for Apps (GA)", url: "https://www.databricks.com/blog/now-ga-building-permission-aware-databricks-apps-behalf-user-authorization", last_checked: CHECKED },
    sandbox: { title: "Databricks Sandbox", url: D + "compute/serverless/sandbox", last_checked: CHECKED },
    agent_memory: { title: "Agent memory and sessions", url: "https://developers.databricks.com/docs/agents/memory", last_checked: CHECKED },
    agent_runtime: { title: "Agent Server and Agent Runtime", url: "https://developers.databricks.com/docs/agents/runtime", last_checked: CHECKED },
    agents: { title: "Agent Bricks concepts", url: D + "agents/concepts", last_checked: CHECKED },
    tracing_uc: { title: "MLflow traces in Unity Catalog", url: D + "mlflow3/genai/tracing/trace-unity-catalog", last_checked: CHECKED },
    judges: { title: "MLflow predefined judges", url: "https://mlflow.org/docs/latest/genai/eval-monitor/scorers/llm-judge/predefined/", last_checked: CHECKED },
    eval_monitor: { title: "Evaluate and monitor GenAI apps", url: D + "mlflow3/genai/eval-monitor/", last_checked: CHECKED },
    bundles: { title: "Declarative Automation Bundles", url: D + "dev-tools/bundles/", last_checked: CHECKED },
    budget: { title: "Serverless usage policies", url: D + "admin/usage/budget-policies", last_checked: CHECKED },
    data_classification: { title: "Data Classification", url: D + "data-governance/unity-catalog/data-classification", last_checked: CHECKED },
    abac: { title: "ABAC policies", url: "https://learn.microsoft.com/azure/databricks/data-governance/unity-catalog/abac/secure-by-default", last_checked: CHECKED },
    netpol: { title: "Serverless egress control", url: D + "security/network/serverless-network-security/network-policies", last_checked: CHECKED },
    ncc: { title: "Serverless network security", url: D + "security/network/serverless-network-security/", last_checked: CHECKED },
    designated: { title: "Designated Services and Geos", url: D + "resources/designated-services", last_checked: CHECKED },
    parse_document: { title: "ai_parse_document", url: D + "sql/language-manual/functions/ai_parse_document", last_checked: CHECKED },
    names: { title: "Product name changes", url: D + "resources/product-name-changes", last_checked: CHECKED },
  };

  /* Slots: max = how many cards fit. Order = board order. */
  const SLOTS = [
    { id: "model", label: "Model", icon: "s_model", hint: "What writes the answer." },
    { id: "knowledge", label: "Knowledge", icon: "s_knowledge", max: 2, hint: "Where answers come from: documents or tables." },
    { id: "parsing", label: "Parsing", icon: "s_parsing", hint: "How documents are read and split." },
    { id: "tools", label: "Tools", icon: "s_tools", max: 3, hint: "Actions the agent can take." },
    { id: "identity", label: "Identity", icon: "s_identity", hint: "Who the agent acts as." },
    { id: "protection", label: "Data protection", icon: "s_protection", hint: "Masks and tags on the data itself." },
    { id: "guardrails", label: "Guardrails", icon: "s_guardrails", max: 2, hint: "Checks on requests and responses." },
    { id: "approval", label: "Approval", icon: "s_approval", hint: "Checks before an action happens." },
    { id: "limits", label: "Limits", icon: "s_limits", max: 2, hint: "Stops runaway loops and bills." },
    { id: "memory", label: "Memory", icon: "s_memory", hint: "What it remembers between turns or chats." },
    { id: "network", label: "Network", icon: "s_network", hint: "How serverless reaches outside services." },
    { id: "region", label: "Residency", icon: "s_region", hint: "Where content is processed." },
    { id: "runtime", label: "Runtime", icon: "s_runtime", hint: "How long-running work survives." },
    { id: "budget", label: "Budget", icon: "s_budget", hint: "Who pays, and the spending cap." },
    { id: "evaluation", label: "Evaluation", icon: "s_evaluation", max: 2, hint: "How you know it's good." },
    { id: "deployment", label: "Release", icon: "s_deployment", hint: "How changes reach production." },
  ];

  const GATE_TYPES = {
    availability: { label: "Availability", phase: "setup" },
    residency: { label: "Residency", phase: "setup" },
    budget: { label: "Budget", phase: "setup" },
    routing: { label: "Routing", phase: "request" },
    identity: { label: "Identity", phase: "request" },
    permission: { label: "Permission", phase: "request" },
    tool_selection: { label: "Tool choice", phase: "request" },
    approval: { label: "Approval", phase: "request" },
    network_egress: { label: "Network", phase: "request" },
    retrieval: { label: "Retrieval", phase: "request" },
    guardrail: { label: "Guardrail", phase: "request" },
    limits: { label: "Limits", phase: "request" },
    model_fit: { label: "Model fit", phase: "request" },
    evaluation: { label: "Evaluation", phase: "release" },
    deployment: { label: "Release", phase: "release" },
  };

  /* Name registry for components that are real products. Status: GA | Preview | Beta | Legacy | End of life | Current. */
  const NAMES = {
    fmapi: { name: "Foundation Model APIs", status: "Current", source: "fmapi" },
    model_serving: { name: "Model Serving", formerly: ["Mosaic AI Model Serving"], status: "Current", source: "model_serving" },
    unity_gateway: { name: "Unity Gateway", formerly: ["AI Gateway", "Unity AI Gateway", "Mosaic AI Gateway"], status: "Current", source: "unity_gateway" },
    ug_policies: { name: "Unity Gateway service policies", status: "Beta", source: "ug_policies" },
    ug_rate_limits: { name: "Unity Gateway rate limits", status: "Current", source: "ug_rate_limits" },
    legacy_gateway: { name: "AI Gateway on serving endpoints", status: "Legacy", source: "legacy_gateway" },
    ai_search: { name: "AI Search", formerly: ["Vector Search"], status: "GA", source: "ai_search" },
    full_text: { name: "AI Search full-text index", status: "Beta", source: "ai_search_create" },
    genie_agents: { name: "Genie Agents", formerly: ["Genie spaces"], status: "Current", source: "genie" },
    genie_files: { name: "Genie Agents: files in volumes", status: "Preview", source: "genie_volumes", note: "Agent mode only; managed volumes; users need READ VOLUME; an admin enables it on the Previews page." },
    genie_one_mcp: { name: "Genie One MCP", status: "GA", source: "genie_mcp" },
    dbsql_mcp: { name: "Databricks SQL MCP", status: "Beta", source: "dbsql_mcp", note: "The workspace endpoint is Public Preview, and its calls bypass Unity Gateway tracing, grants, policies and guardrails." },
    ext_mcp: { name: "External MCP services", status: "Current", source: "ext_mcp", note: "Access follows Unity Catalog permissions on the MCP service." },
    knowledge_assistant: { name: "Knowledge Assistant", status: "Legacy", source: "knowledge_assistant" },
    ai_functions: { name: "AI Functions", status: "Current", source: "ai_functions" },
    parse_document: { name: "ai_parse_document", status: "Current", source: "parse_document" },
    apps_auth: { name: "Databricks Apps authorization", status: "Current", source: "apps_auth" },
    obo_legacy: { name: "On-behalf-of-user auth on Model Serving", status: "Preview", source: "agent_auth_legacy", note: "Older Model Serving path; new agents use the Agent Bricks CLI and Apps." },
    sandbox: { name: "Databricks Sandbox", status: "Beta", source: "sandbox", note: "Separate from the agent, but each sandbox has its own Databricks credential that its code can read. Egress is open and not configurable." },
    agent_memory: { name: "Agent memory and sessions", status: "Beta", source: "agent_memory" },
    agent_server: { name: "Agent Server", status: "Current", source: "agent_runtime" },
    tracing_uc: { name: "MLflow Tracing in Unity Catalog", status: "Current", source: "tracing_uc" },
    judges: { name: "MLflow 3 judges", status: "Current", source: "judges" },
    monitoring: { name: "Production monitoring", status: "Current", source: "eval_monitor" },
    bundles: { name: "Declarative Automation Bundles", formerly: ["Databricks Asset Bundles"], status: "Current", source: "bundles" },
    usage_policy: { name: "Serverless usage policies", status: "Preview", source: "budget", note: "Attribute serverless spend; tags reach system.billing.usage. Agent Bricks requires access to one with a nonzero budget." },
    data_classification: { name: "Data Classification", status: "Current", source: "data_classification" },
    abac: { name: "ABAC policies", status: "Current", source: "abac" },
    netpol: { name: "Serverless network policies", status: "Current", source: "netpol" },
    ncc: { name: "Network connectivity configurations (NCC)", status: "Current", source: "ncc" },
    geos: { name: "Databricks Geos", status: "Current", source: "designated" },
  };

  /* Components. cost/latency: 0-3 relative. provides: flags this card turns on. */
  const C = (id, slot, title, sub, cost, latency, provides, extra) =>
    Object.assign({ id: id, slot: slot, title: title, sub: sub, cost: cost, latency: latency, provides: provides || [] }, extra || {});
  const COMPONENTS = {};
  [
    // model
    C("small_llm", "model", "Small hosted model", "Pay-per-token, quick", 1, 1, ["writes_text", "tool_calling"], { name: "fmapi" }),
    C("large_llm", "model", "Large hosted model", "Stronger reasoning, slower", 3, 2, ["writes_text", "tool_calling", "strong_reasoning"], { name: "fmapi" }),
    C("external_llm", "model", "External model", "A frontier model via Unity Gateway", 2, 2, ["writes_text", "tool_calling", "strong_reasoning", "external_call"], { name: "unity_gateway" }),
    C("classic_model", "model", "Classic ML model", "A trained classifier", 1, 1, ["scores_numbers"], { name: "model_serving" }),
    // knowledge
    C("ai_search_sync", "knowledge", "AI Search, Delta Sync", "Syncs from a table, managed embeddings", 2, 1, ["docs_search", "citations", "fresh_index", "vector_search"], { name: "ai_search" }),
    C("ai_search_direct", "knowledge", "AI Search, Direct Vector Access", "You push every update yourself", 2, 1, ["docs_search", "citations", "vector_search"], { name: "ai_search" }),
    C("ai_search_hybrid", "knowledge", "AI Search, hybrid", "Keyword and meaning together", 2, 1, ["docs_search", "citations", "fresh_index", "vector_search", "keyword_search"], { name: "ai_search" }),
    C("full_text_index", "knowledge", "AI Search full-text", "Keyword search over text", 1, 1, ["docs_search", "citations", "keyword_search"], { name: "full_text" }),
    C("genie_agent", "knowledge", "Genie Agent (chat)", "Text-to-SQL over governed tables", 2, 1, ["sql_metrics", "governed_metrics"], { name: "genie_agents" }),
    C("genie_files", "knowledge", "Genie Agent with volume files", "Agent mode: files and tables, cites pages", 2, 2, ["sql_metrics", "governed_metrics", "docs_qa_lowcode", "citations"], { name: "genie_files" }),
    C("csv_index", "knowledge", "Index of exported reports", "Last quarter's CSVs in AI Search", 2, 1, ["docs_search", "citations", "metrics_from_text"], { name: "ai_search" }),
    C("knowledge_assistant", "knowledge", "Knowledge Assistant", "Packaged document Q&A", 2, 1, ["docs_search", "citations", "fresh_index", "legacy_component"], { name: "knowledge_assistant" }),
    // parsing
    C("parse_document", "parsing", "ai_parse_document", "Keeps tables and layout", 1, 0, ["parsed_tables"], { name: "parse_document" }),
    C("naive_split", "parsing", "Plain text split", "Fixed-size chunks, no overlap", 0, 0, ["chunked"]),
    C("overlap_chunks", "parsing", "Chunks with overlap", "Sentences stay together", 0, 0, ["chunked", "good_chunks"]),
    C("parse_and_overlap", "parsing", "Parse + overlap chunks", "Tables kept, chunks overlap", 1, 0, ["chunked", "good_chunks", "parsed_tables"], { name: "parse_document" }),
    // tools
    C("uc_function", "tools", "UC function tool", "A governed function with checks inside", 0, 1, ["business_action", "tool_clear"]),
    C("dbsql_mcp", "tools", "Databricks SQL MCP", "Runs SQL as a tool", 0, 1, ["sql_metrics_tool"], { name: "dbsql_mcp" }),
    C("genie_one_mcp", "tools", "Genie One MCP", "One front door for data questions", 1, 1, ["sql_metrics_tool", "data_front_door"], { name: "genie_one_mcp" }),
    C("ticket_vague", "tools", "Ticket tool (vague)", "\"Handles tickets.\"", 0, 1, ["write_tool", "ticket_tool", "vague_tools"], { name: "ext_mcp" }),
    C("ticket_clear", "tools", "Ticket tool (clear)", "\"Creates a ticket; needs a title and a team.\"", 0, 1, ["write_tool", "ticket_tool", "external_call"], { name: "ext_mcp" }),
    C("email_tool", "tools", "Send-email tool", "Sends mail anywhere", 0, 1, ["write_tool", "external_send", "external_call"]),
    C("crm_update", "tools", "CRM update tool", "Writes customer records", 0, 1, ["write_tool", "crm_write"]),
    C("code_sandbox", "tools", "Databricks Sandbox", "Runs code apart from the agent (Beta)", 1, 2, ["code_exec", "sandboxed", "open_egress"], { name: "sandbox" }),
    C("code_inline", "tools", "Run code in the agent", "Same process, same credentials", 0, 1, ["code_exec", "code_shares_secrets"]),
    // identity
    C("app_auth", "identity", "App authorization", "The app's own identity for everyone", 0, 0, ["shared_identity"], { name: "apps_auth" }),
    C("user_auth", "identity", "User authorization", "Acts as the signed-in user", 0, 0, ["per_user_identity"], { name: "apps_auth" }),
    C("obo_serving", "identity", "On-behalf-of-user (older path)", "Model Serving agents", 0, 0, ["per_user_identity", "legacy_component"], { name: "obo_legacy" }),
    C("user_auth_fallback", "identity", "User authorization, token not forwarded", "Falls back to the app quietly", 0, 0, ["shared_identity", "silent_fallback"], { name: "apps_auth" }),
    C("pat_secret", "identity", "Personal token in a secret", "One person's token for everyone", 0, 0, ["shared_identity", "long_lived_secret"]),
    // protection
    C("classify_abac", "protection", "Data Classification + ABAC", "Tags PII, policies mask it", 1, 0, ["pii_masked", "classification"], { name: "data_classification" }),
    C("tags_only", "protection", "Classification tags only", "Tags, but no masking policy", 1, 0, ["classification"], { name: "data_classification" }),
    // guardrails
    C("ug_sensitive", "guardrails", "Sensitive-data policy", "A Unity Gateway policy that masks sensitive data", 1, 1, ["pii_guard"], { name: "ug_policies" }),
    C("ug_jailbreak", "guardrails", "Jailbreak + unsafe content", "Unity Gateway checks on requests only", 1, 1, ["unsafe_guard", "jailbreak_guard"], { name: "ug_policies" }),
    C("legacy_guard", "guardrails", "Endpoint guardrails (older)", "Skips tool-calling steps", 1, 1, ["pii_guard", "legacy_component", "guard_skips_tools"], { name: "legacy_gateway" }),
    C("tool_filter", "guardrails", "Filter inside the tool", "The UC function strips sensitive fields", 0, 0, ["tool_output_guard"]),
    C("prompt_rule", "guardrails", "A rule in the prompt", "\"Never share card numbers.\"", 0, 0, ["prompt_only_guard"]),
    // approval
    C("uc_validation", "approval", "Validation in a UC function", "Rules check every write", 0, 1, ["write_validated"]),
    C("human_confirm", "approval", "Human confirmation", "A person approves each write", 0, 2, ["write_validated", "human_approval"]),
    // limits
    C("iter_limit", "limits", "Iteration limit", "Your agent code stops after N tool calls", 0, 0, ["loop_limited"]),
    C("token_budget", "limits", "Token budget", "A token cap you write into the agent", 0, 0, ["token_limited"]),
    C("rate_limits", "limits", "Rate limits", "Queries or tokens per minute, per group", 0, 0, ["rate_limited"], { name: "ug_rate_limits" }),
    // memory
    C("session_memory", "memory", "Session memory", "Remembers this conversation", 1, 0, ["session_memory"], { name: "agent_memory" }),
    C("long_memory", "memory", "Long-term memory", "Remembers across chats", 1, 0, ["long_memory"], { name: "agent_memory" }),
    C("long_memory_policy", "memory", "Long-term memory with rules", "Your code saves only allowed facts and deletes old ones", 1, 0, ["long_memory", "memory_policy"], { name: "agent_memory" }),
    // network
    C("egress_allowed", "network", "Destination allowed", "Listed in the serverless network policy", 0, 0, ["egress_ok"], { name: "netpol" }),
    C("ncc_private", "network", "NCC private endpoint", "Private path to the destination", 1, 0, ["egress_ok", "private_path"], { name: "ncc" }),
    // residency
    C("in_geo_model", "region", "Model hosted in the Geo", "Processing stays in the Geo", 0, 0, ["in_geo"], { name: "geos" }),
    C("in_country_model", "region", "In-country model", "Only for listed countries and features", 0, 0, ["in_geo", "in_country"], { name: "geos" }),
    C("cross_geo", "region", "Cross-Geo processing on", "Content may leave the Geo", 0, 0, ["cross_geo"], { name: "geos" }),
    // runtime
    C("single_call", "runtime", "Single request", "One HTTP call, start to finish", 0, 0, []),
    C("agent_server", "runtime", "Agent Server, background runs", "Survives restarts, reports status", 1, 0, ["durable_runs"], { name: "agent_server" }),
    // budget
    C("usage_policy", "budget", "Usage policy with a budget", "Serverless spend attributed and capped", 0, 0, ["budget_policy"], { name: "usage_policy" }),
    C("usage_policy_tags", "budget", "Usage policy + cost tags", "And tagged per team", 0, 0, ["budget_policy", "cost_tags"], { name: "usage_policy" }),
    // evaluation
    C("tracing", "evaluation", "MLflow Tracing", "Every step recorded in Unity Catalog", 1, 0, ["tracing"], { name: "tracing_uc" }),
    C("judges_basic", "evaluation", "Judges, no ground truth", "RelevanceToQuery, Safety", 1, 0, ["judges"], { name: "judges" }),
    C("judges_gt", "evaluation", "Judges + labelled set", "Correctness against expert answers", 2, 0, ["judges", "ground_truth"], { name: "judges" }),
    C("monitoring", "evaluation", "Production monitoring", "Judges on live traffic", 2, 0, ["monitoring", "tracing"], { name: "monitoring" }),
    // deployment
    C("edit_in_prod", "deployment", "Edit in production", "Change the prompt live", 0, 0, ["untracked_change"]),
    C("versioned", "deployment", "Versioned release", "Registered versions and aliases", 0, 0, ["versioned"]),
    C("bundles_ci", "deployment", "Bundles + CI gate", "CI runs evaluation and blocks promotion", 1, 0, ["versioned", "ci_gate"], { name: "bundles" }),
  ].forEach((c) => { COMPONENTS[c.id] = c; });

  /* Failure catalogue: symptom vs real cause. Missions reference these ids in their rules. */
  const FAILURES = {
    F00: { title: "Confident, made-up answer", cause: "No knowledge to ground the answer, so the model answered from training data.", fix: "Add a knowledge card." },
    F01: { title: "Confident but outdated answer", cause: "The index doesn't sync itself, so updates never arrive.", fix: "Use a Delta Sync index on the source table.", source: "ai_search_create" },
    F02: { title: "\"I don't know\" although the document has it", cause: "The answer was split across chunks, or the parser dropped the table.", fix: "Parse with ai_parse_document and use overlapping chunks.", source: "parse_document" },
    F03: { title: "\"I don't know\" for one user only", cause: "That user has no access to the source. This is correct behaviour.", fix: "No fix needed, or grant access properly." },
    F04: { title: "Agent shows data the user shouldn't see", cause: "It queried with a shared identity that can see everything.", fix: "Use user authorization so the user's own permissions apply.", source: "apps_auth" },
    F05: { title: "Per-user auth on, but everyone gets the same results", cause: "On the older Model Serving path, the user client was created at start-up instead of per request.", fix: "Create the client per request (or move to Apps user authorization).", source: "agent_auth_legacy" },
    F06: { title: "Everyone sees the same data, and nothing errors", cause: "The user's token wasn't forwarded, so calls can run as the app's own service principal.", fix: "Forward the user token, and fail closed when a user-scoped call has no token.", source: "obo_blog" },
    F07: { title: "Agent calls the wrong tool", cause: "Tool descriptions are vague, so the model guesses.", fix: "Write clear, distinct tool descriptions.", source: "mcp" },
    F08: { title: "Exact ID search returns near-misses", cause: "Meaning-based search for an exact identifier.", fix: "Use a hybrid or keyword index, or plain SQL.", source: "ai_search_create" },
    F09: { title: "Wrong totals in a numeric answer", cause: "The model added up numbers from text instead of running a query.", fix: "Use text-to-SQL or a SQL tool.", source: "genie" },
    F10: { title: "Phone number appears in a reply", cause: "The column wasn't tagged or masked, so nothing hid it.", fix: "Data Classification plus an ABAC masking policy.", source: "data_classification" },
    F11: { title: "Classification on today, PII still visible", cause: "Auto-tagging applies on the next scan, up to 24 hours later. Tags alone don't mask.", fix: "Wait for the scan, tag urgent columns by hand, and add a masking policy.", source: "data_classification" },
    F12: { title: "Guardrails on, but tool output leaked", cause: "The older endpoint-level guardrails don't cover function-calling steps.", fix: "Filter inside the tool. Check whether your gateway policies cover tool-call steps before relying on them.", source: "legacy_gateway" },
    F13: { title: "Answer follows instructions hidden in a document", cause: "Prompt injection through retrieved text, with a write tool available.", fix: "Treat retrieved text as data and approve writes. Jailbreak checks read the request only, not retrieved text.", source: "ug_policies" },
    F14: { title: "Huge bill, no answer", cause: "No iteration limit or token budget, so the agent looped.", fix: "Add an iteration limit or a token budget." },
    F15: { title: "Long task fails halfway after a restart", cause: "One synchronous call with nothing to resume from.", fix: "Use Agent Server background runs. Recovery may rerun work, so make side effects idempotent.", source: "agent_runtime" },
    F16: { title: "Model-written code reached the internet", cause: "Sandbox egress is open and can't be configured, and code in the sandbox can read its Databricks credential.", fix: "Keep secrets and write tools away from executed code, keep the sandbox's own access narrow, and review what it may call.", source: "sandbox" },
    F17: { title: "Metric answers don't match the dashboard", cause: "Numbers came from exported reports, not governed tables and definitions.", fix: "Use a Genie Agent over governed tables.", source: "genie" },
    F18: { title: "One team is throttled", cause: "A group rate limit was reached. A user limit overrides a group limit.", fix: "Set limits per group or user deliberately.", source: "ug_rate_limits" },
    F19: { title: "Works in one workspace, not another", cause: "A preview isn't enabled there, or the region doesn't support it.", fix: "Check the Previews page and region support." },
    F20: { title: "Agent forgets the user's preference", cause: "No memory card.", fix: "Add session or long-term memory (Beta).", source: "agent_memory" },
    F21: { title: "Agent remembers something it shouldn't", cause: "Long-term memory stores whatever users say, a per-user ID isn't access control, and there's no built-in expiry.", fix: "Save only allowed facts, delete entries you no longer need, and use separate stores where isolation matters.", source: "agent_memory" },
    F22: { title: "Quality dropped after a change, nobody noticed", cause: "No evaluation or monitoring.", fix: "Judges with a labelled set, plus monitoring.", source: "judges" },
    F23: { title: "Can't explain yesterday's bad answer", cause: "No tracing.", fix: "MLflow Tracing to Unity Catalog.", source: "tracing_uc" },
    F24: { title: "Beta feature failed in production", cause: "A Beta feature was relied on with no fallback.", fix: "Check status badges; plan a fallback for Beta features." },
    F25: { title: "Governance report misses some calls", cause: "That MCP path bypasses Unity Gateway.", fix: "Route through governed services; check coverage per path.", source: "mcp" },
    F26: { title: "Model not allowed for this workspace", cause: "Residency: the model processes content outside the Geo, or cross-Geo processing is off.", fix: "Choose a model available in the Geo, or enable cross-Geo processing if policy allows.", source: "designated" },
    F27: { title: "External tool or model call times out", cause: "The serverless network policy blocks the destination.", fix: "Allow the destination, or use an NCC private endpoint.", source: "netpol" },
    F28: { title: "The agent can't be created", cause: "Agent Bricks requires access to a serverless usage policy with a nonzero budget.", fix: "Assign a usage policy with a nonzero budget.", source: "knowledge_assistant" },
    F29: { title: "Agent changed the wrong record", cause: "A write tool with no validation or approval.", fix: "Validate in a UC function and confirm with a person." },
    F30: { title: "Production behaves differently from the tested agent", cause: "The prompt was edited in production, outside versioning.", fix: "Versioned releases with aliases; bundles and CI.", source: "bundles" },
    F31: { title: "Evaluation said 95%, users disagree", cause: "The test set wasn't representative.", fix: "Build the labelled set from real traces and expert answers.", source: "judges" },
    F32: { title: "Nobody can say who caused the bill", cause: "No cost tags on the usage policy.", fix: "Usage policy with cost tags.", source: "budget" },
    F33: { title: "Output format drifts at high volume", cause: "Free text where a fixed schema was needed.", fix: "Ask for structured output against a schema.", source: "ai_functions" },
    F34: { title: "Everything broke when one person left", cause: "A personal access token was shared as the agent's identity.", fix: "Use the app's identity or user authorization, never a personal token.", source: "apps_auth" },
    F35: { title: "Data left the country", cause: "Same Geo isn't the same as in-country: only listed countries and features are processed in-country.", fix: "Check the in-country list for the feature before promising residency.", source: "designated" },
  };

  const DATA = { CHECKED, SOURCES, SLOTS, GATE_TYPES, NAMES, COMPONENTS, FAILURES, MISSIONS: [] };
  if (typeof module !== "undefined" && module.exports) module.exports = DATA;
  else root.DATA = DATA;
})(typeof window !== "undefined" ? window : globalThis);
