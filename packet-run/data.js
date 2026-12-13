/*
 * Packet Run data: all 16 paths from the plan, Azure, classic + serverless.
 * Hand-written for now; in the full build the Python generator produces this
 * from the workbook + Markdown companion. Behaviour is declarative (see engine.js).
 *
 * Text may contain glossary links: [[term_id]] or [[term_id|label]].
 */
(function (root) {
  "use strict";

  /* ---------- small builders (keep rules readable) ---------- */
  const ok = (cond, note, set) => ({ if: cond, note: note, set: set });
  const fail = (cond, note, reason, fix, rootId) => ({ if: cond, fail: true, note: note, reason: reason, fix: fix, root: rootId });
  const na = (cond, note) => ({ if: cond, note: note });
  const toggle = (id, label, extra) => Object.assign({ id: id, label: label, type: "toggle" }, extra || {});
  const select = (id, label, options, extra) => Object.assign({ id: id, label: label, type: "select",
    options: options.map((o) => ({ value: o[0], label: o[1] })) }, extra || {});

  /*
   * Shared front-end ingress gates (DNS -> route -> private endpoint -> public access + IP list).
   * The path derives two ctx flags: canPrivate (client network can reach the private endpoint and
   * use corporate DNS) and listed (client's public egress IP is on the corporate IP list).
   */
  function frontEnd(P, o) {
    return [
      { id: P + ".g1", type: "dns", label: "DNS\nlookup", icon: "book",
        rules: [
          ok({ fe_pe: true, dns_linked: true, "@canPrivate": true }, "The workspace name resolves to the private endpoint's IP (10.x) through the linked private DNS zone.", { path: "private" }),
          ok({ fe_pe: true, "@canPrivate": true }, "The name resolves to the PUBLIC IP: the private DNS zone isn't linked, so this network's DNS never sees the private record.", { path: "internet" }),
          ok({ fe_pe: true }, "The name resolves to the PUBLIC IP. This client's DNS can't see the private DNS zone.", { path: "internet" }),
        ],
        pass: { note: "The workspace name resolves to its public IP.", set: { path: "internet" } } },
      { id: P + ".g2", type: "route_egress", label: "Client\nroute", icon: "signpost",
        rules: [ok({ "@path": "private" }, o.privateRoute)].concat(o.publicRoutes || []),
        pass: { note: o.publicRoute } },
      { id: P + ".g3", type: "private_endpoint", label: "Private\nendpoint", icon: "lock", via: "@path",
        na: [na({ "@path": "internet" }, "Not on this route: the request is going to the public endpoint.")],
        pass: { note: "Traffic enters through the front-end private endpoint." } },
      { id: P + ".g4", type: "ingress_policy", label: "Public access\n+ IP list", icon: "shield", via: "@path",
        rules: [
          ok({ "@path": "private" }, "Arrived over Private Link. The public-access setting and IP access lists only apply to internet traffic."),
          fail({ ws_public: "disabled", fe_pe: true, "@canPrivate": true }, "Public access is disabled and this request came over the internet.",
            "The workspace rejected a public request. It was public because DNS returned the public IP: the private DNS zone isn't linked.",
            "Link the private DNS zone to the network this client's DNS uses (or add a conditional forwarder), so the name resolves to the private endpoint.", P + ".g1"),
          fail({ ws_public: "disabled", fe_pe: true }, "Public access is disabled and this request came over the internet.",
            o.cantPrivateReason, o.cantPrivateFix, P + ".g2"),
          fail({ ws_public: "disabled" }, "Public access is disabled and this request came over the internet.",
            "Public access was turned off but there's no private endpoint, so there is no way in at all.",
            "Create a front-end private endpoint (and its private DNS) before disabling public access.", P + ".g3"),
          fail({ ip_acl: "corp_only", "@listed": { not: true } }, "The source IP is not on the workspace IP access list.",
            o.notListedReason, o.notListedFix),
        ],
        pass: { note: "Public access is allowed and the source IP passes the IP access list (if one is set)." } },
    ];
  }

  const feControls = (who) => [
    toggle("fe_pe", "Front-end [[pe|private endpoint]] exists"),
    toggle("dns_linked", "[[privdns|Private DNS zone]] linked for " + who, { requires: "fe_pe" }),
    select("ws_public", "Workspace [[pubaccess|public network access]]", [["enabled", "Enabled"], ["disabled", "Disabled"]]),
    select("ip_acl", "Workspace [[ipacl|IP access list]]", [["off", "Off (any IP)"], ["corp_only", "Corporate egress IPs only"]]),
  ];
  const feDefaults = { fe_pe: false, dns_linked: false, ws_public: "enabled", ip_acl: "off" };
  const fePublicWarning = { if: { fe_pe: true, ws_public: "enabled" }, id: "public_path",
    text: "Public path still possible: a private endpoint exists but public network access is still enabled, so the workspace also accepts internet traffic." };

  /* ---------- references ---------- */
  const L = "https://learn.microsoft.com/en-us/azure/databricks/";
  const REFS = {
    deploy_arch: { title: "Network deployment architectures", url: L + "security/network/deployment-architecture/" },
    isolated: { title: "Isolated environment (Azure)", url: L + "security/network/deployment-architecture/isolated-environment" },
    ip_acl: { title: "Manage IP access lists", url: L + "security/network/front-end/ip-access-list" },
    cbi: { title: "Context-based ingress control", url: L + "security/network/front-end/context-based-ingress" },
    fe_pl: { title: "Configure inbound Private Link for workspaces", url: L + "security/network/front-end/front-end-private-connect" },
    classic_pl: { title: "Classic compute plane private connectivity", url: L + "security/network/classic/private-link-standard" },
    udr: { title: "User-defined route settings for Azure Databricks", url: L + "security/network/classic/udr" },
    ip_domain: { title: "IP addresses and domains for Azure Databricks", url: L + "resources/ip-domain-region" },
    netpol: { title: "What is serverless egress control?", url: L + "security/network/serverless-network-security/network-policies" },
    sl_fw: { title: "Configure a firewall for serverless compute access", url: L + "security/network/serverless-network-security/serverless-firewall-config" },
    sl_pl: { title: "Private connectivity to Azure resources (serverless)", url: L + "security/network/serverless-network-security/serverless-private-link" },
    sl_pl_vnet: { title: "Private connectivity to resources in your VNet (serverless)", url: L + "security/network/serverless-network-security/pl-to-internal-network" },
    uc: { title: "What is Unity Catalog?", url: L + "data-governance/unity-catalog/" },
    ext_loc: { title: "External locations (ADLS)", url: L + "connect/unity-catalog/cloud-storage/external-locations-adls" },
    federation: { title: "Lakehouse Federation", url: L + "query-federation/" },
    serving: { title: "Model Serving", url: L + "machine-learning/model-serving/" },
    ai_gateway: { title: "AI governance with Unity Gateway", url: L + "ai-gateway/" },
    apps: { title: "Databricks Apps", url: L + "dev-tools/databricks-apps/" },
    binding: { title: "Limit catalog access to specific workspaces", url: L + "data-governance/unity-catalog/access-control/workspace-catalog-binding" },
    managed_security: { title: "Managed security (Azure)", url: L + "security/network/deployment-architecture/managed-security" },
    secureconnect: { title: "OpenSharing SecureConnect (provider)", url: L + "opensharing/secureconnect-provider" },
    lfc_cdc: { title: "Lakeflow Connect: database connectors and CDC", url: L + "ingestion/lakeflow-connect/cdc-overview" },
    apps_resources: { title: "Add resources to a Databricks App", url: L + "dev-tools/databricks-apps/resources" },
    sharing_ip: { title: "Restrict OpenSharing recipient access with IP access lists", url: L + "opensharing/access-list" },
    git_proxy: { title: "Git server proxy for Git folders", url: L + "repos/git-proxy" },
    lakeflow_connect: { title: "Lakeflow Connect", url: L + "ingestion/lakeflow-connect/" },
    power_bi: { title: "Connect Power BI to Azure Databricks", url: L + "partners/bi/power-bi" },
  };

  /* ---------- gate catalogue: one outcome + remediation per type ---------- */
  const GATE_TYPES = {
    applicability: { label: "Applicability", family: "scope", outcome: "Incomplete / cloud-specific detail required", remediation: "Scope / availability",
      plain: "Before tracing anything, check that this path and feature exist for the chosen cloud and compute type." },
    dns: { label: "DNS", family: "network", outcome: "DNS resolution failed", remediation: "DNS configuration",
      plain: "[[dns|DNS]] turns a name like adb-123.azuredatabricks.net into an IP address. Which address comes back decides which road the request takes." },
    route_egress: { label: "Route / egress", family: "network", outcome: "Blocked by route or egress policy", remediation: "Routing / egress policy",
      plain: "Which way does the traffic leave? Through a VPN, a [[nat|NAT gateway]], a [[udr|route]] to a firewall, or a serverless [[netpol|network policy]] that only allows listed destinations." },
    private_endpoint: { label: "Private endpoint", family: "network", outcome: "Private path unavailable", remediation: "Private connectivity",
      plain: "A [[pe|private endpoint]] is a private IP address that leads to one service. It only helps if traffic actually goes to it." },
    network_firewall: { label: "Network firewall", family: "network", outcome: "Blocked by network firewall", remediation: "Firewall rules",
      plain: "Network rules between caller and destination: [[nsg|NSGs]] and the hub firewall." },
    ingress_policy: { label: "Ingress policy", family: "policy", outcome: "Blocked by ingress policy", remediation: "Ingress policy",
      plain: "Rules a service applies to incoming requests: is public access allowed, is the source IP on the [[ipacl|IP access list]], does the [[cbi|CBI]] policy allow it?" },
    gov_policy: { label: "Governance policy", family: "policy", outcome: "Blocked by governance policy", remediation: "Gateway / governance settings",
      plain: "Usage rules on top of access: rate limits, guardrails and usage logging in [[aigw|Unity Gateway]]. They govern use; they don't open network paths." },
    identity: { label: "Identity", family: "identity", outcome: "Not authenticated", remediation: "Identity / credentials",
      plain: "Who is making the request, and did they prove it ([[sso|SSO]], an OAuth token, a Git token)?" },
    ws_authz: { label: "Workspace permission", family: "identity", outcome: "Not authorized (workspace)", remediation: "Workspace access / permissions",
      plain: "Is this person or [[sp|service principal]] allowed to use this workspace object (the workspace itself, an app, an endpoint, a warehouse)?" },
    uc_authz: { label: "Unity Catalog", family: "identity", outcome: "Not authorized (Unity Catalog)", remediation: "UC grants / bindings",
      plain: "[[uc|Unity Catalog]] checks grants and workspace bindings before any data is touched." },
    credential: { label: "Storage credential", family: "identity", outcome: "Not authorized (cloud credential)", remediation: "Storage credential / external location",
      plain: "UC needs an [[extloc|external location]] covering the storage path, backed by a [[storcred|storage credential]], so it can hand out short-lived access." },
    resource_firewall: { label: "Resource firewall", family: "resource", outcome: "Blocked by resource firewall", remediation: "Resource firewall",
      plain: "The destination's own network rules: which networks or IPs may connect at all." },
    resource_authz: { label: "Resource permission", family: "resource", outcome: "Not authorized (resource)", remediation: "Resource permissions",
      plain: "Once connected, the destination checks its own permissions: [[rbac|RBAC]] on storage, a database login, an API key." },
    source_config: { label: "Source setup", family: "resource", outcome: "Source not ready", remediation: "Source configuration",
      plain: "The source system itself must be set up for the job, for example change tracking turned on for incremental ingestion." },
  };

  /* Colour families for the trace (see styles.css). */
  const FAMILIES = {
    network: "Network", policy: "Policy", identity: "Identity and access", resource: "Destination", scope: "Scope",
  };

  /* What a road segment travels over. */
  const VIAS = {
    internet: { label: "Internet", icon: "globe" },
    private: { label: "Private Link", icon: "lock" },
    backbone: { label: "Azure backbone", icon: "cloud" },
    hybrid: { label: "ExpressRoute / VPN", icon: "plug" },
    internal: { label: "Inside Databricks", icon: "spark" },
    vnet: { label: "Your VNet", icon: "network" },
  };

  const GLOSSARY = {
    dns: { term: "DNS", def: "Domain Name System. Translates a host name into an IP address. Different DNS servers can give different answers for the same name." },
    pe: { term: "Private endpoint", def: "A private IP address inside a virtual network that connects privately to one Azure service. Traffic reaches it only if DNS returns that private IP." },
    privdns: { term: "Private DNS zone", def: "An Azure DNS zone that returns private-endpoint IPs. It only answers for networks it is linked to (or that forward to it)." },
    ipacl: { term: "IP access list", def: "A workspace allow/block list of public source IPs. It applies only to requests over the internet; Private Link traffic is not filtered by it." },
    cbi: { term: "CBI", def: "Context-based ingress. Account-level allow/deny rules on who is calling, from where, and which API scope they reach. A policy, not a private path." },
    sso: { term: "SSO", def: "Single sign-on through the corporate identity provider (Microsoft Entra ID)." },
    pubaccess: { term: "Public network access", def: "A workspace setting. When disabled, the workspace rejects all requests arriving over the public internet." },
    vpn: { term: "VPN / ExpressRoute", def: "Private links from the corporate network into Azure. They carry traffic to private IPs, such as a private endpoint." },
    uc: { term: "Unity Catalog", def: "Databricks governance layer: who may read or write which catalog, schema, table or volume. It decides access; it does not carry the data." },
    extloc: { term: "External location", def: "A Unity Catalog object pairing a storage path (abfss://...) with a storage credential." },
    storcred: { term: "Storage credential", def: "A Unity Catalog object that wraps a cloud identity (on Azure, an access connector's managed identity)." },
    connector: { term: "Access connector", def: "An Azure resource with a managed identity that Databricks uses to reach storage. It needs an RBAC role on the storage account." },
    rbac: { term: "RBAC", def: "Azure role-based access control, for example 'Storage Blob Data Contributor' on a storage account." },
    serverless: { term: "Serverless compute", def: "Compute that Databricks runs in its own managed network, not in your VNet. Your VNet route tables and private endpoints don't apply to it." },
    classic: { term: "Classic compute", def: "Clusters that run inside your own VNet (VNet injection). Your route tables, NSGs and firewalls apply to them." },
    netpol: { term: "Serverless network policy", def: "Account-level egress rules for serverless. Full access allows everything; restricted access allows only UC external locations (UC and storage in the same region), listed destinations and a few implicit ones." },
    ncc: { term: "NCC", def: "Network connectivity configuration. The account-level object that holds private endpoint rules for serverless compute." },
    nsp: { term: "Network security perimeter (NSP)", def: "An Azure boundary for PaaS resources. A storage account in the workspace's region can admit serverless through an NSP rule for the AzureDatabricksServerless service tag (the regional tag is recommended)." },
    servicetag: { term: "Service tag", def: "A named group of Azure IP ranges, such as AzureDatabricksServerless.EastUS2, used in firewall rules instead of raw IPs." },
    udf: { term: "UDF", def: "User-defined function: your own code that runs on the compute." },
    vnet: { term: "VNet", def: "Azure virtual network: your private network in Azure. Classic Databricks clusters can run inside it; serverless never does." },
    scc: { term: "SCC", def: "Secure cluster connectivity. Cluster nodes have no public IPs, so all traffic to the control plane (including the SCC relay) must go out through your egress path or Private Link." },
    bepl: { term: "Back-end Private Link", def: "Classic compute plane Private Link: a private endpoint in your VNet for cluster-to-control-plane traffic (REST API and SCC relay)." },
    nat: { term: "NAT gateway", def: "Gives a subnet a stable outbound public IP. It doesn't filter traffic." },
    udr: { term: "UDR", def: "User-defined route. A route table entry, for example 0.0.0.0/0 to a hub firewall ('forced tunnelling')." },
    nsg: { term: "NSG", def: "Network security group: allow/deny rules on a subnet or network card." },
    tls: { term: "TLS inspection", def: "A firewall decrypting and re-encrypting HTTPS to look inside. It breaks connections that pin certificates, like the Databricks control plane and SCC relay." },
    svcep: { term: "Service endpoint", def: "Keeps subnet-to-Azure-service traffic on the Azure backbone and lets the service's firewall allow that subnet by name." },
    sp: { term: "Service principal", def: "A non-human identity for automation: CI/CD pipelines, apps, jobs." },
    oauth: { term: "OAuth", def: "Token-based sign-in. Machines exchange a client ID and secret (or a federated token) for a short-lived access token." },
    hostedagent: { term: "Hosted agent", def: "A CI/CD runner hosted by the vendor on the internet. You don't control its network or its IP addresses." },
    federation: { term: "Lakehouse Federation", def: "Query an external database through a UC foreign catalog. The query traffic runs from the compute to the database." },
    serving: { term: "Model Serving", def: "Databricks-hosted REST endpoints for models. Clients call them through the workspace URL." },
    aigw: { term: "Unity Gateway (formerly AI Gateway)", def: "Governance for model endpoints: rate limits, guardrails and usage logging. It doesn't change network paths." },
    app: { term: "Databricks App", def: "A web app hosted by Databricks. It runs as its own service principal, or on behalf of the signed-in user." },
    binding: { term: "Workspace binding", def: "Limits a catalog, external location, storage credential or service credential to specific workspaces in the same metastore." },
    metastore: { term: "Metastore", def: "The top UC container for a region. Workspaces attached to the same metastore can share catalogs." },
    sharing: { term: "Delta Sharing", def: "Share tables with others. Databricks-to-Open recipients connect with a bearer token and download data files." },
    mirror: { term: "Package mirror", def: "An internal copy of PyPI/Maven (for example Artifactory or Nexus) so clusters don't need the public internet." },
    fwd: { term: "Conditional forwarder", def: "A DNS rule: send lookups for one zone (say corp.example) to a specific DNS server." },
    pls: { term: "Private link service", def: "Your own service published behind a load balancer, so others (like serverless NCC endpoints) can reach it privately." },
    gitproxy: { term: "Git server proxy", def: "A single-node compute resource (dedicated access mode) that relays Git folder traffic to a private Git server. Once enabled, all Git folder traffic goes through it, public repos included." },
    pbigw: { term: "Data gateway", def: "Power BI's bridge into private networks: on-premises data gateway (a server you run) or VNet data gateway (managed, in your VNet)." },
    lfc: { term: "Lakeflow Connect", def: "Managed ingestion connectors. Database connectors use an ingestion gateway on compute that must reach the source." },
    cdc: { term: "Change tracking / CDC", def: "Database features that record changed rows, so ingestion can be incremental." },
  };

  /* ================================================================ PATHS */
  const PATHS = {};

  /* ---------- P01 user -> workspace UI ---------- */
  PATHS.P01 = {
    id: "P01", group: "Getting in", title: "User → workspace UI", compute: "none",
    initiator: { label: "Asha\n(browser)", icon: "user" }, destination: { label: "Workspace\nUI", icon: "browser" },
    plain: "Asha opens the Databricks workspace in a browser. The request must find the right address, travel a route that works, and pass the workspace's ingress rules before her login is even considered.",
    derive: [{ if: { location: "corp" }, set: { canPrivate: true, listed: true } }],
    gates: frontEnd("P01", {
      privateRoute: "Corporate network → VPN / ExpressRoute → hub VNet → private endpoint.",
      publicRoutes: [ok({ location: "corp" }, "Corporate proxy → internet → public workspace endpoint. Source IP = corporate egress IP.")],
      publicRoute: "Home ISP → internet → public workspace endpoint. Source IP = Asha's home IP.",
      cantPrivateReason: "The only way in is the private endpoint, which is reachable only from the corporate network.",
      cantPrivateFix: "Connect to the corporate network (VPN) first. Don't re-enable public access to fix one user.",
      notListedReason: "IP access lists check the public source IP. Asha's home IP isn't in the corporate ranges.",
      notListedFix: "Connect through VPN so traffic leaves from a corporate egress IP, or add the range if policy allows.",
    }).concat([
      { id: "P01.g5", type: "identity", label: "SSO\nsign-in", icon: "badge",
        rules: [fail({ sso_ok: false }, "SSO sign-in failed.", "The network path was fine; Asha couldn't authenticate.", "Check her account in Entra ID (disabled, MFA, conditional access).")],
        pass: { note: "Asha signs in with SSO (Microsoft Entra ID)." } },
      { id: "P01.g6", type: "ingress_policy", label: "CBI\npolicy", icon: "shield",
        rules: [
          ok({ cbi: "off" }, "No CBI policy restricts this workspace."),
          fail({ location: "home" }, "CBI denies: the request isn't from the corporate network.",
            "The CBI policy only allows requests from the corporate network, and this one came from a home connection.",
            "Connect through VPN, or ask whether the CBI policy should allow this identity from other sources."),
        ],
        pass: { note: "CBI allows: Asha, from the corporate network." } },
      { id: "P01.g7", type: "ws_authz", label: "Workspace\naccess", icon: "door",
        rules: [fail({ user_assigned: false }, "Asha isn't assigned to this workspace.", "Everything up to sign-in worked; the workspace doesn't know her.", "Assign her (through a group) to the workspace in the account console.")],
        pass: { note: "Asha is assigned to the workspace." } },
    ]),
    refs: ["ip_acl", "cbi", "fe_pl", "isolated"],
    controls: [select("location", "Where is Asha?", [["corp", "Office / on VPN (corporate network)"], ["home", "Home internet, no VPN"]])]
      .concat(feControls("corporate DNS"))
      .concat([
        select("cbi", "[[cbi|CBI]] policy", [["off", "Off"], ["corp_only", "Allow only from corporate network"]]),
        toggle("sso_ok", "Asha's [[sso|SSO]] sign-in succeeds"),
        toggle("user_assigned", "Asha is assigned to the workspace"),
      ]),
    defaults: Object.assign({ location: "corp", cbi: "off", sso_ok: true, user_assigned: true }, feDefaults),
    warnings: [fePublicWarning],
  };

  /* ---------- P02 automation -> workspace API ---------- */
  PATHS.P02 = {
    id: "P02", group: "Getting in", title: "CI/CD pipeline → workspace API", compute: "none",
    initiator: { label: "CI/CD\nrunner", icon: "robot" }, destination: { label: "Workspace\nREST API", icon: "api" },
    plain: "A deployment pipeline calls the workspace REST API as a [[sp|service principal]]. Where the runner lives decides which network path it can use.",
    derive: [{ if: { runner: "self_hosted" }, set: { canPrivate: true, listed: true } }],
    gates: frontEnd("P02", {
      privateRoute: "Self-hosted runner VNet → peered hub → workspace private endpoint.",
      publicRoutes: [ok({ runner: "self_hosted" }, "Self-hosted runner → hub firewall → internet. Source IP = your firewall's public IP.")],
      publicRoute: "Vendor-hosted runner → internet. Source IP = one of the vendor's shared, changing IPs.",
      cantPrivateReason: "A [[hostedagent|hosted runner]] runs on the vendor's network, so in general it can't reach your private endpoint.",
      cantPrivateFix: "Run the deploy on a self-hosted runner in a VNet peered to the hub (with the private DNS zone linked).",
      notListedReason: "Hosted runners use the vendor's shared IP ranges, which aren't on your corporate list (and change over time).",
      notListedFix: "Use a self-hosted runner whose egress IP is on the list. Don't add a vendor's whole IP range.",
    }).concat([
      { id: "P02.g5", type: "identity", label: "OAuth\ntoken", icon: "key",
        rules: [fail({ sp_secret: "expired" }, "Token request failed: the client secret has expired.",
          "The network path worked; the service principal couldn't get an [[oauth|OAuth]] token.",
          "Rotate the secret, or use workload identity federation (if your CI supports it) so there's no secret to expire.")],
        pass: { note: "The service principal gets a short-lived OAuth token." } },
      { id: "P02.g6", type: "ws_authz", label: "Workspace\naccess", icon: "door",
        rules: [fail({ sp_assigned: false }, "The service principal isn't assigned to this workspace.",
          "Authenticated at account level, but not allowed into this workspace.", "Assign the service principal (through a group) to the workspace.")],
        pass: { note: "The service principal is assigned to the workspace and can deploy." } },
    ]),
    refs: ["fe_pl", "ip_acl", "cbi"],
    controls: [select("runner", "Where does the pipeline run?", [["self_hosted", "Self-hosted runner in a peered VNet"], ["hosted", "Vendor-hosted runner (internet)"]])]
      .concat(feControls("the runner's VNet"))
      .concat([
        select("sp_secret", "Service principal secret", [["valid", "Valid"], ["expired", "Expired"]]),
        toggle("sp_assigned", "Service principal is assigned to the workspace"),
      ]),
    defaults: Object.assign({ runner: "self_hosted", sp_secret: "valid", sp_assigned: true }, feDefaults),
    warnings: [fePublicWarning],
  };

  /* ---------- P03 classic compute -> control plane ---------- */
  PATHS.P03 = {
    id: "P03", group: "Compute to Databricks", title: "Classic cluster → control plane", compute: "classic",
    initiator: { label: "Cluster\n(your VNet)", icon: "cluster" }, destination: { label: "Control plane\n(SCC relay)", icon: "spark" },
    plain: "A [[classic|classic]] cluster starts in your VNet. With [[scc|SCC]] its nodes have no public IPs, so they need a route to the control plane: your egress (NAT gateway or firewall) or back-end Private Link. Without one, the cluster fails to start.",
    gates: [
      { id: "P03.g1", type: "dns", label: "DNS\nlookup", icon: "book",
        rules: [
          ok({ be_pl: true, be_dns: true }, "Relay and workspace names resolve to private endpoint IPs in your VNet.", { path: "private" }),
          ok({ be_pl: true }, "Names resolve to PUBLIC IPs: the private DNS zone isn't linked to the workspace VNet.", { path: "internet" }),
        ],
        pass: { note: "Control-plane and relay names resolve to public Azure Databricks IPs.", set: { path: "internet" } } },
      { id: "P03.g2", type: "route_egress", label: "Subnet\nroute", icon: "signpost",
        rules: [
          ok({ "@path": "private" }, "The route stays inside the VNet to the back-end private endpoint."),
          fail({ egress: "none", be_pl: true }, "No outbound route for public IPs.",
            "DNS sent the cluster to public IPs because the private zone isn't linked, and the subnet has no way out to the internet.",
            "Link the private DNS zone for back-end Private Link to the workspace VNet.", "P03.g1"),
          fail({ egress: "none" }, "No NAT gateway, no firewall route and no back-end Private Link.",
            "SCC nodes have no public IPs, so without a route out they can't reach the control plane. The cluster fails to start (for example 'Control Plane Request Failure').",
            "Add a NAT gateway, a UDR to a firewall, or [[bepl|back-end Private Link]]."),
          ok({ egress: "firewall" }, "[[udr|UDR]] 0.0.0.0/0 sends traffic to the hub firewall (forced tunnelling).", { fw: true }),
        ],
        pass: { note: "The [[nat|NAT gateway]] gives the subnet a stable outbound public IP." } },
      { id: "P03.g3", type: "private_endpoint", label: "Back-end\nprivate endpoint", icon: "lock", via: "@path",
        na: [na({ "@path": "internet" }, "Not on this route: the cluster is going to public control-plane IPs.")],
        pass: { note: "Traffic enters the back-end private endpoint (classic compute plane Private Link)." } },
      { id: "P03.g4", type: "network_firewall", label: "NSG +\nfirewall", icon: "wall", via: "@path",
        rules: [
          fail({ nsg_ok: false }, "An NSG rule denies outbound traffic to the AzureDatabricks service tag.",
            "The subnet's NSG blocks the cluster before traffic leaves the VNet.", "Restore the required outbound NSG rules for Azure Databricks; don't add deny rules above them."),
          ok({ "@path": "private" }, "Private endpoint traffic stays in the VNet; the hub firewall isn't on this route."),
          fail({ "@fw": true, fw_allows: false }, "The firewall has no rule for the Databricks control-plane and relay addresses.",
            "Forced tunnelling sent the traffic to the firewall, which drops it.", "Allow the endpoints listed in 'IP addresses and domains for Azure Databricks' for your region."),
          fail({ "@fw": true, fw_tls: true }, "TLS inspection breaks the connection.",
            "The control plane and SCC relay use certificate pinning, so a firewall that decrypts and re-encrypts the traffic causes cluster failures.",
            "Exclude Databricks control-plane and relay traffic from [[tls|TLS inspection]]; allow it by FQDN without decryption."),
          ok({ "@fw": true }, "The firewall allows the Databricks addresses without TLS inspection."),
        ],
        pass: { note: "The NAT gateway doesn't filter, and the NSG allows outbound to AzureDatabricks." } },
    ],
    refs: ["udr", "classic_pl", "managed_security", "ip_domain"],
    controls: [
      select("egress", "Subnet outbound path", [["nat", "NAT gateway"], ["firewall", "UDR to hub firewall (forced tunnelling)"], ["none", "No outbound path"]]),
      toggle("be_pl", "[[bepl|Back-end Private Link]] configured"),
      toggle("be_dns", "Its [[privdns|private DNS zone]] is linked to the workspace VNet", { requires: "be_pl" }),
      toggle("nsg_ok", "[[nsg|NSG]] allows outbound to AzureDatabricks"),
      toggle("fw_allows", "Firewall allows Databricks control-plane and relay addresses", { showIf: { egress: "firewall" } }),
      toggle("fw_tls", "Firewall does [[tls|TLS inspection]] on that traffic", { showIf: { egress: "firewall" } }),
    ],
    defaults: { egress: "nat", be_pl: false, be_dns: false, nsg_ok: true, fw_allows: true, fw_tls: false },
  };

  /* ---------- P04 classic compute -> UC table on storage ---------- */
  PATHS.P04 = {
    id: "P04", group: "Compute to data", title: "Classic cluster → UC table on storage", compute: "classic",
    initiator: { label: "Cluster\n(your VNet)", icon: "cluster" }, destination: { label: "ADLS\nstorage", icon: "storage" },
    plain: "Asha queries a Unity Catalog table from a classic cluster. First the cluster asks Unity Catalog (leg 1), then it reads the files from storage through your VNet (leg 2).",
    legs: [{ from: "P04.g1", label: "Leg 1: ask Unity Catalog" }, { from: "P04.g4", label: "Leg 2: read the files" }],
    gates: [
      { id: "P04.g1", type: "identity", label: "Query\nprincipal", icon: "badge",
        pass: { note: "The query runs as Asha. UC checks HER rights, not the cluster's identity." } },
      { id: "P04.g2", type: "uc_authz", label: "UC\ngrant", icon: "catalog", via: "internal",
        rules: [fail({ uc_grant: false }, "Asha has no SELECT on the table.",
          "Unity Catalog refused the query. This check happens before any traffic goes to storage, so storage problems don't show yet.",
          "Grant SELECT (and USE CATALOG / USE SCHEMA) to a group Asha belongs to.")],
        pass: { note: "Asha has SELECT on the table." } },
      { id: "P04.g3", type: "credential", label: "External\nlocation", icon: "key", via: "internal",
        rules: [fail({ ext_location: false }, "No external location covers the table's storage path.",
          "UC can't hand out storage access for a path that no external location covers.", "Create an external location for the path, backed by the storage credential.")],
        pass: { note: "An external location covers the path. UC hands out short-lived storage access." } },
      { id: "P04.g4", type: "dns", label: "Storage\nDNS", icon: "book",
        rules: [
          ok({ vnet_pe: true, pe_dns: true }, "The storage name resolves to the private endpoint IP (privatelink.dfs zone linked).", { path: "private" }),
          ok({ vnet_pe: true, svc_endpoint: true }, "Resolves to the PUBLIC endpoint: the privatelink zone isn't linked to the workspace VNet.", { path: "backbone" }),
          ok({ vnet_pe: true }, "Resolves to the PUBLIC endpoint: the privatelink zone isn't linked to the workspace VNet.", { path: "internet" }),
          ok({ svc_endpoint: true }, "Resolves to the storage public endpoint (reached through the service endpoint).", { path: "backbone" }),
        ],
        pass: { note: "Resolves to the storage public endpoint.", set: { path: "internet" } } },
      { id: "P04.g5", type: "route_egress", label: "Subnet\nroute", icon: "signpost",
        rules: [
          ok({ "@path": "private" }, "The route stays in the VNet to the private endpoint."),
          ok({ "@path": "backbone" }, "The [[svcep|service endpoint]] keeps traffic to storage on the Azure backbone."),
        ],
        pass: { note: "Out through the NAT gateway to the storage public endpoint." } },
      { id: "P04.g6", type: "private_endpoint", label: "Storage\nprivate endpoint", icon: "lock", via: "@path",
        na: [na({ "@path": { not: "private" } }, "Not on this route: traffic is going to the storage public endpoint.")],
        pass: { note: "Traffic enters the storage private endpoint." } },
      { id: "P04.g7", type: "resource_firewall", label: "Storage\nfirewall", icon: "wall", via: "@path",
        rules: [
          ok({ "@path": "private" }, "Private endpoint traffic is accepted."),
          ok({ storage_network: "all" }, "Storage accepts traffic from all networks."),
          ok({ storage_network: "selected", "@path": "backbone" }, "The cluster subnets are allowed by a virtual network rule."),
          fail({ storage_network: "selected", vnet_pe: true }, "403: the request reached the public endpoint, which only allows selected networks.",
            "Traffic arrived at the public endpoint because the private DNS zone isn't linked to the workspace VNet.",
            "Link the privatelink.dfs.core.windows.net zone to the workspace VNet.", "P04.g4"),
          fail({ storage_network: "selected" }, "403: the cluster's NAT IP isn't an allowed network.",
            "The storage firewall only allows selected networks, and the cluster isn't one of them.",
            "Use a private endpoint (with its DNS) or a service endpoint plus a VNet rule for the cluster subnets."),
          fail({ storage_network: "disabled", vnet_pe: true }, "Public access is disabled, and the request reached the public endpoint.",
            "The private endpoint exists, but DNS still points the cluster at the public endpoint.", "Link the privatelink.dfs zone to the workspace VNet.", "P04.g4"),
          fail({ storage_network: "disabled" }, "Public access is disabled and there's no private endpoint.",
            "With public access disabled, only private endpoint traffic gets in.", "Create a storage private endpoint in the workspace VNet, with its DNS.", "P04.g6"),
        ] },
      { id: "P04.g8", type: "resource_authz", label: "Storage\nRBAC", icon: "badge",
        rules: [fail({ connector_rbac: false }, "403: the access connector has no data role on the storage account.",
          "UC handed out access for the access connector, but that identity has no RBAC role here. The error shows at storage; the fix is on the credential.",
          "Give the storage credential's access connector 'Storage Blob Data Contributor' (or Reader) on the account.", "P04.g3")],
        pass: { note: "The access connector has a data role. Data is read." } },
    ],
    refs: ["uc", "ext_loc", "udr"],
    controls: [
      toggle("uc_grant", "Asha has SELECT on the table ([[uc|UC]])"),
      toggle("ext_location", "[[extloc|External location]] covers the path"),
      toggle("connector_rbac", "[[connector|Access connector]] has an [[rbac|RBAC]] data role"),
      select("storage_network", "Storage public network access", [["all", "Enabled from all networks"], ["selected", "Enabled from selected networks"], ["disabled", "Disabled"]]),
      toggle("vnet_pe", "Storage [[pe|private endpoint]] in the workspace VNet"),
      toggle("pe_dns", "privatelink.dfs [[privdns|DNS zone]] linked to the workspace VNet", { requires: "vnet_pe" }),
      toggle("svc_endpoint", "[[svcep|Service endpoint]] + VNet rule for the cluster subnets"),
    ],
    defaults: { uc_grant: true, ext_location: true, connector_rbac: true, storage_network: "all", vnet_pe: false, pe_dns: false, svc_endpoint: false },
    warnings: [{ if: { vnet_pe: true, pe_dns: true, storage_network: "all" }, id: "public_path",
      text: "Public path still possible: a storage private endpoint exists, but the storage account still accepts traffic from all networks." }],
  };

  /* ---------- P05 serverless SQL -> storage ---------- */
  PATHS.P05 = {
    id: "P05", group: "Compute to data", title: "Serverless SQL → UC table on storage", compute: "serverless",
    initiator: { label: "Serverless SQL\nwarehouse", icon: "warehouse" }, destination: { label: "ADLS\nstorage", icon: "storage" },
    plain: "Asha runs a query on a [[serverless|serverless]] SQL warehouse against a Unity Catalog table in your ADLS storage. Serverless runs in Databricks' network, not your [[vnet|VNet]].",
    derive: [{ if: null, set: { path: "backbone" } }, { if: { ncc_pe: true, ncc_pe_approved: true }, set: { path: "private" } }],
    applicability: [{ if: { workload: "udf_direct", netpol: "full" },
      reason: "Serverless reaches storage through Unity Catalog. Direct access from user code with its own credentials isn't modelled.",
      fix: "Switch the policy to restricted to see how it's blocked, or read through a UC table." }],
    gates: [
      { id: "P05.g1", type: "identity", label: "Query\nprincipal", icon: "badge",
        rules: [ok({ workload: "udf_direct" }, "The notebook runs on serverless compute as Asha.")],
        pass: { note: "The query runs as Asha (signed in with SSO). UC checks HER rights, not the warehouse's." } },
      { id: "P05.g2", type: "uc_authz", label: "UC\ngrant", icon: "catalog", via: "internal",
        na: [na({ workload: "udf_direct" }, "Not on this route: the UDF bypasses Unity Catalog and goes straight at storage.")],
        rules: [fail({ uc_grant: false }, "Asha has no SELECT on the table.",
          "Unity Catalog refused the query. This check happens before any traffic goes to storage, so storage problems don't show yet.",
          "Grant SELECT (and USE CATALOG / USE SCHEMA) to a group Asha belongs to.")],
        pass: { note: "Asha has SELECT on the table." } },
      { id: "P05.g3", type: "credential", label: "External\nlocation", icon: "key", via: "internal",
        na: [na({ workload: "udf_direct" }, "Not on this route.")],
        rules: [fail({ ext_location: false }, "No external location covers the table's storage path.",
          "UC can't hand out storage access for a path that no external location covers.", "Create an external location for the path, backed by the storage credential.")],
        pass: { note: "An external location covers the path. UC hands out short-lived storage access." } },
      { id: "P05.g4", type: "route_egress", label: "Serverless\nnetwork policy", icon: "filter",
        rules: [
          ok({ netpol: "full" }, "Network policy: full access. Serverless may reach any destination."),
          fail({ workload: "udf_direct" }, "The restricted policy blocks direct storage access from user code.",
            "Under restricted access, UDFs and notebook code may not reach storage directly; only Databricks abstractions like Unity Catalog may.",
            "Read the data through a Unity Catalog table or volume instead of abfss:// in user code."),
          ok({ region_match: true }, "Restricted policy: UC external locations are allowed implicitly (the storage account is in the same region as UC)."),
          ok({ listed_in_policy: true }, "Restricted policy: the storage account is listed as an allowed destination."),
          fail({}, "The restricted policy doesn't allow this destination.",
            "External locations are only allowed implicitly when the storage account is in the same region as UC, and this account isn't listed in the policy either.",
            "Add the storage account as an allowed destination in the network policy."),
        ] },
      { id: "P05.g5", type: "private_endpoint", label: "NCC private\nendpoint", icon: "lock", via: "@path",
        na: [na({ ncc_pe: false }, "No NCC private endpoint: traffic goes over the Azure backbone to the storage public endpoint.")],
        rules: [fail({ ncc_pe_approved: false }, "The NCC private endpoint is pending approval.",
          "Databricks created the private endpoint, but the storage account owner hasn't approved the connection yet.",
          "Approve the pending private endpoint connection on the storage account (Networking → Private endpoint connections).")],
        pass: { note: "Traffic enters through the approved NCC private endpoint." } },
      { id: "P05.g6", type: "resource_firewall", label: "Storage\nfirewall", icon: "wall", via: "@path",
        rules: [
          ok({ storage_network: "perimeter", nsp: true }, "The NSP service-tag rule lets the connection in.", { trap: true }),
          ok({ storage_network: "perimeter", "@path": "private" }, "The connection comes in through the private endpoint.", { trap: true }),
          fail({ storage_network: "perimeter" }, "Secured by Perimeter, with no rule for serverless.", "The perimeter has no rule admitting serverless.",
            "Add an NSP inbound rule for AzureDatabricksServerless, and set the account back to 'Enabled from selected networks'."),
          ok({ "@path": "private" }, "Arrives through the NCC private endpoint; the storage firewall accepts private-endpoint traffic."),
          ok({ storage_network: "all" }, "Storage accepts traffic from all networks."),
          fail({ storage_network: "disabled" }, "Public network access is disabled on the storage account.",
            "With public access disabled, only private endpoint traffic gets in, and serverless has no approved NCC private endpoint.",
            "Add an NCC private endpoint to the storage account and approve it.", "P05.g5"),
          ok({ nsp: true }, "The NSP (transition mode) rule for AzureDatabricksServerless matches; the connection is allowed."),
          fail({ legacy_subnets: true }, "403: the old serverless subnet-ID allowlist no longer works.",
            "Azure storage accounts that allowlist Databricks serverless subnet IDs can no longer connect.",
            "Put the storage account in a [[nsp|network security perimeter]] with an AzureDatabricksServerless rule, or use an NCC private endpoint."),
          fail({ vnet_pe: true }, "403: storage only accepts selected networks, and serverless isn't one of them.",
            "The VNet private endpoint serves compute inside YOUR VNet. Serverless runs in Databricks' network and never uses it.",
            "Serverless needs its own path: an NCC private endpoint, or an NSP rule for the AzureDatabricksServerless service tag."),
          fail({}, "403: storage only accepts selected networks, and serverless isn't one of them.",
            "The storage firewall has no rule that admits serverless compute.",
            "Add an NSP rule for the AzureDatabricksServerless service tag, or an NCC private endpoint."),
        ] },
      { id: "P05.g7", type: "resource_authz", label: "Storage\nRBAC", icon: "badge",
        rules: [
          fail({ "@trap": true }, "PERMISSION_DENIED: Request for user delegation key is not authorized.",
            "It looks like a permission error, but the cause is the network setting: with 'Secured by Perimeter', serverless can't use external locations backed by this storage account.",
            "Set the storage account's public network access back to 'Enabled from selected networks' and keep the NSP in transition mode.", "P05.g6"),
          fail({ connector_rbac: false }, "403: the access connector has no data role on the storage account.",
            "UC handed out access for the access connector, but that identity has no RBAC role here. The error shows at storage; the fix is on the credential.",
            "Give the storage credential's access connector 'Storage Blob Data Contributor' (or Reader) on the account.", "P05.g3"),
        ],
        pass: { note: "The access connector has a data role. Data is read." } },
    ],
    refs: ["netpol", "sl_fw", "sl_pl", "ext_loc", "uc"],
    controls: [
      select("workload", "What runs?", [["uc_query", "SQL query on a UC table"], ["udf_direct", "Notebook [[udf|UDF]] reading abfss:// directly"]]),
      toggle("uc_grant", "Asha has SELECT on the table ([[uc|UC]])"),
      toggle("ext_location", "[[extloc|External location]] covers the path"),
      toggle("connector_rbac", "[[connector|Access connector]] has an [[rbac|RBAC]] data role"),
      select("netpol", "Serverless [[netpol|network policy]]", [["full", "Full access"], ["restricted", "Restricted access"]]),
      toggle("region_match", "UC metastore and storage in the same region", { showIf: { netpol: "restricted" } }),
      toggle("listed_in_policy", "Storage account listed in the policy", { showIf: { netpol: "restricted" } }),
      select("storage_network", "Storage public network access", [["all", "Enabled from all networks"], ["selected", "Enabled from selected networks"], ["perimeter", "Secured by Perimeter"], ["disabled", "Disabled"]]),
      toggle("nsp", "[[nsp|NSP]] rule for AzureDatabricksServerless [[servicetag|tag]]"),
      toggle("legacy_subnets", "Storage allowlists old serverless subnet IDs"),
      toggle("ncc_pe", "[[ncc|NCC]] private endpoint to the storage account"),
      toggle("ncc_pe_approved", "…and the storage owner approved it", { requires: "ncc_pe" }),
      toggle("vnet_pe", "Private endpoint from your [[vnet|VNet]] to the storage"),
    ],
    defaults: { workload: "uc_query", uc_grant: true, ext_location: true, connector_rbac: true, netpol: "full", region_match: true,
      listed_in_policy: false, storage_network: "all", nsp: false, legacy_subnets: false, ncc_pe: false, ncc_pe_approved: false, vnet_pe: false },
    warnings: [
      { if: { ncc_pe: true, ncc_pe_approved: true, storage_network: "all" }, id: "public_path",
        text: "Public path still possible: an NCC private endpoint exists, but the storage account still accepts traffic from all networks." },
      { if: { vnet_pe: true }, id: "vnet_pe_decoy", text: "The VNet private endpoint plays no part in this path. It only serves compute running inside your VNet." },
    ],
  };

  /* ---------- P06 serverless SQL -> federated database ---------- */
  PATHS.P06 = {
    id: "P06", group: "Compute to outside", title: "Serverless SQL → federated database", compute: "serverless",
    initiator: { label: "Serverless SQL\nwarehouse", icon: "warehouse" }, destination: { label: "Azure SQL\ndatabase", icon: "database" },
    plain: "Asha queries a [[federation|foreign catalog]] that points at an Azure SQL database. The query runs from the serverless warehouse to the database; Unity Catalog only decides whether she may. (If the connection uses OAuth, the control plane also talks to the identity provider, not shown.)",
    derive: [{ if: null, set: { path: "internet" } }, { if: { ncc_pe: true, ncc_pe_approved: true }, set: { path: "private" } }],
    gates: [
      { id: "P06.g1", type: "identity", label: "Query\nprincipal", icon: "badge", pass: { note: "The query runs as Asha." } },
      { id: "P06.g2", type: "uc_authz", label: "Foreign\ncatalog grant", icon: "catalog", via: "internal",
        rules: [fail({ foreign_grant: false }, "Asha has no access to the foreign catalog.",
          "Unity Catalog refused before any traffic left for the database.", "Grant USE CATALOG / USE SCHEMA / SELECT on the foreign catalog to her group.")],
        pass: { note: "Asha can query the foreign catalog." } },
      { id: "P06.g3", type: "route_egress", label: "Serverless\nnetwork policy", icon: "filter",
        rules: [
          ok({ netpol: "full" }, "Network policy: full access."),
          ok({ db_listed: true }, "Restricted policy: the database server name is an allowed destination."),
          ok({ "@path": "private" }, "Restricted policy: the NCC private endpoint rule specifies the server's domain name, so it is implicitly allowed."),
          fail({}, "The restricted policy doesn't allow the database server.",
            "Under restricted access, only UC external locations, listed destinations and domains named in NCC private endpoint rules are reachable.",
            "Add the server's DNS name (myserver.database.windows.net) to the policy, or use an NCC private endpoint."),
        ] },
      { id: "P06.g4", type: "private_endpoint", label: "NCC private\nendpoint", icon: "lock", via: "@path",
        na: [na({ ncc_pe: false }, "No NCC private endpoint: serverless reaches the database's public endpoint from published outbound IPs.")],
        rules: [fail({ ncc_pe_approved: false }, "The NCC private endpoint is pending approval.",
          "The database owner hasn't approved the private endpoint connection yet.", "Approve the pending private endpoint connection on the SQL server.")],
        pass: { note: "Traffic enters through the approved NCC private endpoint." } },
      { id: "P06.g5", type: "resource_firewall", label: "SQL\nfirewall", icon: "wall", via: "@path",
        rules: [
          ok({ "@path": "private" }, "Private endpoint traffic is accepted."),
          fail({ sql_network: "disabled" }, "Public access to the SQL server is disabled.",
            "With public access disabled, only private endpoint traffic gets in.", "Create an NCC private endpoint to the SQL server and approve it.", "P06.g4"),
          ok({ sql_network: "current" }, "The SQL firewall allows the current serverless outbound IPs."),
          fail({ sql_network: "stale" }, "The connection is refused: the source IP isn't allowed.",
            "Someone copied the serverless outbound IPs once. Azure Databricks publishes new ones over time, so a one-time copy eventually breaks.",
            "Refresh the allowlist on a schedule from ip-ranges.json, or use an NCC private endpoint."),
          fail({}, "The connection is refused: serverless IPs aren't allowed.",
            "The SQL firewall doesn't allow serverless compute at all.", "Allow the published serverless outbound IPs (kept current), or use an NCC private endpoint."),
        ] },
      { id: "P06.g6", type: "resource_authz", label: "Database\nlogin", icon: "key",
        rules: [fail({ conn_login: false }, "Login failed for the connection's user.",
          "The network path worked; the credentials stored in the UC connection are wrong.", "Update the credentials in the UC connection.")],
        pass: { note: "The connection's login is accepted. Rows come back." } },
    ],
    refs: ["federation", "netpol", "sl_fw", "sl_pl"],
    controls: [
      toggle("foreign_grant", "Asha can use the [[federation|foreign catalog]] (UC)"),
      select("netpol", "Serverless [[netpol|network policy]]", [["full", "Full access"], ["restricted", "Restricted access"]]),
      toggle("db_listed", "Database server listed in the policy", { showIf: { netpol: "restricted" } }),
      toggle("ncc_pe", "[[ncc|NCC]] private endpoint to the SQL server"),
      toggle("ncc_pe_approved", "…and the database owner approved it", { requires: "ncc_pe" }),
      select("sql_network", "SQL server public access", [["current", "Allows current serverless IPs"], ["stale", "Allows IPs copied once, months ago"], ["none", "Doesn't allow serverless IPs"], ["disabled", "Disabled"]]),
      toggle("conn_login", "Login stored in the UC connection is valid"),
    ],
    defaults: { foreign_grant: true, netpol: "full", db_listed: false, ncc_pe: false, ncc_pe_approved: false, sql_network: "current", conn_login: true },
  };

  /* ---------- P07 client -> Model Serving endpoint ---------- */
  PATHS.P07 = {
    id: "P07", group: "Getting in", title: "App → Model Serving endpoint", compute: "serverless",
    initiator: { label: "Client\napp", icon: "app" }, destination: { label: "Serving\nendpoint", icon: "brain" },
    plain: "An application calls a [[serving|Model Serving]] endpoint through the workspace URL. Public calls meet the workspace IP list and CBI; Private Link works only for some endpoint types. Then the caller needs CAN QUERY.",
    derive: [{ if: { client: "corp_app" }, set: { canPrivate: true, listed: true } }],
    gates: frontEnd("P07", {
      privateRoute: "App network → hub → workspace private endpoint.",
      publicRoutes: [ok({ client: "corp_app" }, "App → corporate egress → internet → public workspace endpoint.")],
      publicRoute: "SaaS app → internet. Source IP = the SaaS vendor's address.",
      cantPrivateReason: "The SaaS app runs on the vendor's network and can't reach your private endpoint.",
      cantPrivateFix: "Call the endpoint from something inside your network (an API layer in a peered VNet), or keep a controlled public path.",
      notListedReason: "The SaaS app's IP isn't on the corporate IP list.",
      notListedFix: "Call through your own API layer with a listed egress IP, or add the vendor's fixed IPs if policy allows.",
    }).concat([
      { id: "P07.g5", type: "identity", label: "Access\ntoken", icon: "key",
        rules: [fail({ token: "expired" }, "401: the token has expired.", "The network path was fine; the token wasn't.", "Use OAuth for the app's service principal so tokens refresh automatically.")],
        pass: { note: "The app presents a valid token for its service principal." } },
      { id: "P07.g6", type: "ws_authz", label: "CAN QUERY\non endpoint", icon: "door",
        rules: [fail({ can_query: false }, "403: the service principal can't query this endpoint.",
          "Authenticated, but without CAN QUERY on the endpoint.", "Give the app's service principal CAN QUERY on the serving endpoint.")],
        pass: { note: "CAN QUERY granted. The model answers." } },
    ]),
    refs: ["serving", "fe_pl", "ip_acl"],
    verify: ["Private Link for Model Serving: supported for custom-model and provisioned-throughput endpoints, not pay-per-token. Confirm for your region."],
    controls: [select("client", "Where does the app run?", [["corp_app", "Inside your network"], ["saas_app", "SaaS app on the internet"]])]
      .concat(feControls("the app's network"))
      .concat([
        select("endpoint_kind", "Endpoint type", [["custom", "Custom model"], ["provisioned", "Provisioned throughput"], ["ppt", "Pay-per-token foundation model"]]),
        select("token", "App token", [["valid", "Valid"], ["expired", "Expired"]]), toggle("can_query", "App has CAN QUERY on the endpoint")]),
    defaults: Object.assign({ client: "corp_app", endpoint_kind: "custom", token: "valid", can_query: true }, feDefaults),
    warnings: [fePublicWarning],
  };

  // Private Link isn't supported for pay-per-token serving endpoints.
  PATHS.P07.gates[2].rules = [fail({ endpoint_kind: "ppt" }, "Private Link isn't supported for pay-per-token endpoints.",
    "The request came over Private Link, but this endpoint type only takes public calls (governed by the IP list and CBI).",
    "Use a provisioned-throughput or custom-model endpoint for private access, or call this endpoint over a controlled public path.")];

  /* ---------- P08 Databricks App -> SQL warehouse ---------- */
  PATHS.P08 = {
    id: "P08", group: "Getting in", title: "Databricks App → SQL warehouse", compute: "serverless",
    initiator: { label: "Asha\n(browser)", icon: "user" }, destination: { label: "SQL\nwarehouse", icon: "warehouse" },
    plain: "Asha opens a [[app|Databricks App]] that queries a SQL warehouse. Who the query runs as depends on the app's authorization mode, and that decides whose grants Unity Catalog checks.",
    gates: [
      { id: "P08.g1", type: "identity", label: "SSO to\nthe app", icon: "badge",
        rules: [fail({ sso_ok: false }, "SSO sign-in failed.", "Asha couldn't authenticate to the app.", "Check her Entra ID account.")],
        pass: { note: "Asha signs in to the app with SSO." } },
      { id: "P08.g2", type: "ws_authz", label: "App\naccess", icon: "door",
        rules: [fail({ user_can_use: false }, "Asha doesn't have CAN USE on the app.", "She is signed in, but not allowed to open this app.", "Give her group CAN USE on the app.")],
        pass: { note: "Asha has CAN USE on the app." } },
      { id: "P08.g3", type: "identity", label: "Who\nqueries?", icon: "badge", via: "internal",
        rules: [ok({ auth_mode: "user" }, "User authorization: the app queries on behalf of Asha.")],
        pass: { note: "App authorization: the app queries as its own service principal, for every user." } },
      { id: "P08.g4", type: "ws_authz", label: "Warehouse\naccess", icon: "door", via: "internal",
        rules: [
          ok({ auth_mode: "user" }, "User authorization: the query runs with Asha's own permissions on the warehouse."),
          fail({ sp_wh: false }, "The app's service principal can't use the warehouse.", "The app runs, but its identity has no CAN USE on the warehouse.",
            "Add the warehouse as an app resource with CAN USE for the app's service principal."),
        ],
        pass: { note: "The app's service principal has CAN USE on the warehouse." } },
      { id: "P08.g5", type: "uc_authz", label: "UC\ngrant", icon: "catalog", via: "internal",
        rules: [
          fail({ auth_mode: "app", sp_select: false }, "The app's service principal has no SELECT on the table.",
            "UC checks the app's identity, not Asha's. Her own grants don't matter in this mode.", "Grant SELECT on the table to the app's service principal (through a group)."),
          fail({ auth_mode: "user", user_select: false }, "Asha has no SELECT on the table.",
            "In user authorization, UC checks Asha. Colleagues with the grant see data; she doesn't.", "Grant SELECT to a group Asha belongs to."),
        ],
        pass: { note: "The grant is in place. Results come back." } },
    ],
    refs: ["apps", "apps_resources", "uc"],
    verify: ["App ingress (databricksapps.com URLs) with private-only workspaces isn't modelled, nor whether users need warehouse CAN USE in user-authorization mode. Check current docs."],
    controls: [
      toggle("sso_ok", "Asha's [[sso|SSO]] sign-in succeeds"),
      toggle("user_can_use", "Asha has CAN USE on the app"),
      select("auth_mode", "App authorization mode", [["app", "App authorization (service principal)"], ["user", "User authorization (on behalf of Asha)"]]),
      toggle("sp_wh", "App's [[sp|service principal]] has CAN USE on the warehouse", { showIf: { auth_mode: "app" } }),
      toggle("sp_select", "App's service principal has SELECT on the table", { showIf: { auth_mode: "app" } }),
      toggle("user_select", "Asha has SELECT on the table", { showIf: { auth_mode: "user" } }),
    ],
    defaults: { sso_ok: true, user_can_use: true, auth_mode: "app", sp_wh: true, sp_select: true, user_select: true },
  };

  /* ---------- P09 shared data across workspaces ---------- */
  PATHS.P09 = {
    id: "P09", group: "Compute to data", title: "Workspace B reads a shared catalog", compute: "serverless",
    initiator: { label: "Workspace B\nquery", icon: "warehouse" }, destination: { label: "Shared\ntable files", icon: "storage" },
    plain: "Asha works in workspace B and queries a catalog first set up in workspace A. Sharing the metadata (bindings, grants) is one thing; workspace B's compute still needs its own network path to the storage.",
    derive: [{ if: null, set: { path: "backbone" } }],
    applicability: [{ if: { metastore: "different" }, reason: "Unity Catalog objects are shared only inside one [[metastore|metastore]]. Across metastores or regions, use Delta Sharing (path P15).", fix: "Attach both workspaces to the same metastore, or share the data with Delta Sharing." }],
    gates: [
      { id: "P09.g1", type: "identity", label: "Query\nprincipal", icon: "badge", pass: { note: "Asha runs the query in workspace B." } },
      { id: "P09.g2", type: "uc_authz", label: "Catalog\nbinding", icon: "catalog", via: "internal",
        rules: [fail({ catalog_binding: "a_only" }, "The catalog is bound to workspace A only.",
          "The [[binding|workspace binding]] hides this catalog from workspace B, whatever Asha's grants are.", "Add workspace B to the catalog's workspace bindings.")],
        pass: { note: "The catalog is available in workspace B." } },
      { id: "P09.g3", type: "uc_authz", label: "Table\ngrant", icon: "catalog", via: "internal",
        rules: [fail({ uc_grant: false }, "Asha has no SELECT on the table.", "The catalog is visible, but she has no grant.", "Grant SELECT to a group she belongs to.")],
        pass: { note: "Asha has SELECT on the table." } },
      { id: "P09.g4", type: "credential", label: "External\nlocation", icon: "key", via: "internal",
        rules: [fail({ extloc_binding: "a_only" }, "The external location is bound to workspace A only.",
          "UC won't hand out storage access for this path in workspace B.", "Add workspace B to the external location's bindings.")],
        pass: { note: "UC hands out short-lived storage access in workspace B." } },
      { id: "P09.g5", type: "route_egress", label: "Workspace B\nnetwork path", icon: "signpost",
        pass: { note: "Workspace B's compute has its own network path. Nothing flows through workspace A." } },
      { id: "P09.g6", type: "resource_firewall", label: "Storage\nfirewall", icon: "wall", via: "@path",
        rules: [fail({ storage_admits_b: false }, "403: the storage firewall doesn't admit workspace B's compute.",
          "Metadata sharing worked, but the storage only allows workspace A's network.", "Allow workspace B's compute on the storage (its NSP rule, NCC private endpoint or VNet rule).")],
        pass: { note: "The storage admits workspace B's compute." } },
    ],
    refs: ["binding", "uc", "sl_fw"],
    controls: [
      select("metastore", "Workspace B's metastore", [["same", "Same metastore as workspace A"], ["different", "Different metastore / region"]]),
      select("catalog_binding", "Catalog [[binding|workspace binding]]", [["open", "All workspaces"], ["a_only", "Workspace A only"], ["a_and_b", "Workspaces A and B"]]),
      toggle("uc_grant", "Asha has SELECT on the table"),
      select("extloc_binding", "External location binding", [["open", "All workspaces"], ["a_only", "Workspace A only"]]),
      toggle("storage_admits_b", "Storage firewall admits workspace B's compute"),
    ],
    defaults: { metastore: "same", catalog_binding: "a_and_b", uc_grant: true, extloc_binding: "open", storage_admits_b: true },
  };

  /* ---------- P10 compute -> package repository ---------- */
  PATHS.P10 = {
    id: "P10", group: "Compute to outside", title: "Cluster installs a Python package", compute: "both",
    initiator: { label: "Cluster or\nserverless", icon: "cluster" }, destination: { label: "Package\nrepository", icon: "package" },
    plain: "A notebook runs %pip install. On classic compute your route table and firewall decide; on serverless the [[netpol|network policy]] decides. A private [[mirror|mirror]] avoids the public internet altogether.",
    viaEnd: "@path",
    gates: [
      { id: "P10.g1", type: "dns", label: "DNS\nlookup", icon: "book",
        rules: [
          fail({ repo: "mirror", compute: "classic", mirror_dns: false }, "repo.corp.example doesn't resolve from the cluster VNet.",
            "The VNet uses Azure DNS, which doesn't know your internal zone.", "Use custom DNS with a [[fwd|conditional forwarder]] (or link the private DNS zone) for the mirror's zone."),
          fail({ repo: "mirror", compute: "serverless", mirror_pe: false }, "Serverless can't resolve your private mirror name.",
            "Serverless runs outside your network and only resolves private names that come with an NCC private endpoint rule.",
            "Add an NCC private endpoint rule (with the mirror's domain name) to a [[pls|private link service]] in front of it."),
          ok({ repo: "mirror" }, "repo.corp.example resolves to a private IP.", { path: "private" }),
        ],
        pass: { note: "pypi.org and files.pythonhosted.org resolve to public IPs.", set: { path: "internet" } } },
      { id: "P10.g2", type: "route_egress", label: "Route /\nnetwork policy", icon: "signpost",
        rules: [
          ok({ compute: "classic", repo: "mirror" }, "Peered hub route to the mirror."),
          fail({ compute: "classic", egress: "none" }, "No outbound route to the internet.", "The subnet has no NAT gateway or firewall route, so pypi.org is unreachable.", "Add NAT or a firewall route, or use an internal mirror."),
          ok({ compute: "classic", egress: "firewall" }, "UDR → hub firewall (forced tunnelling).", { fw: true }),
          ok({ compute: "classic" }, "NAT gateway → internet."),
          ok({ netpol: "full" }, "Serverless network policy: full access."),
          ok({ repo: "mirror" }, "Restricted policy: the NCC private endpoint rule specifies the mirror's domain name, so it is implicitly allowed."),
          ok({ pypi_listed: true }, "Restricted policy lists pypi.org and files.pythonhosted.org."),
          fail({}, "The restricted policy blocks pypi.org.", "Serverless egress is restricted and the package index isn't an allowed destination.",
            "Add pypi.org and files.pythonhosted.org to the policy, or use a private mirror."),
        ] },
      { id: "P10.g3", type: "network_firewall", label: "Hub\nfirewall", icon: "wall", via: "@path",
        na: [na({ compute: "serverless" }, "Serverless doesn't pass through your firewall; the network policy did the filtering."),
             na({ "@fw": { not: true } }, "No firewall on this route (a NAT gateway doesn't filter).")],
        rules: [fail({ repo: "pypi", fw_allows_pypi: false }, "The firewall drops traffic to pypi.org.",
          "Forced tunnelling sends everything through the hub firewall, which has no rule for the package index.",
          "Allow pypi.org and files.pythonhosted.org by FQDN, or switch to an internal mirror.")],
        pass: { note: "The firewall allows the package index." } },
    ],
    refs: ["udr", "netpol", "sl_pl_vnet", "isolated"],
    controls: [
      select("compute", "Where does the notebook run?", [["classic", "Classic cluster (your VNet)"], ["serverless", "Serverless notebook"]]),
      select("repo", "Package source", [["pypi", "Public PyPI"], ["mirror", "Internal mirror (repo.corp.example)"]]),
      select("egress", "Subnet outbound path", [["nat", "NAT gateway"], ["firewall", "UDR to hub firewall"], ["none", "No outbound path"]], { showIf: { compute: "classic" } }),
      toggle("fw_allows_pypi", "Firewall allows pypi.org", { showIf: { compute: "classic" } }),
      toggle("mirror_dns", "VNet DNS resolves the mirror's zone", { showIf: { compute: "classic" } }),
      select("netpol", "Serverless [[netpol|network policy]]", [["full", "Full access"], ["restricted", "Restricted access"]], { showIf: { compute: "serverless" } }),
      toggle("pypi_listed", "pypi.org listed in the policy", { showIf: { compute: "serverless" } }),
      toggle("mirror_pe", "NCC private endpoint rule to the mirror", { showIf: { compute: "serverless" } }),
    ],
    defaults: { compute: "classic", repo: "pypi", egress: "nat", fw_allows_pypi: true, mirror_dns: true, netpol: "full", pypi_listed: false, mirror_pe: true },
  };

  /* ---------- P11 compute -> on-premises database ---------- */
  PATHS.P11 = {
    id: "P11", group: "Compute to outside", title: "Compute → on-premises database", compute: "both",
    initiator: { label: "Cluster or\nserverless", icon: "cluster" }, destination: { label: "On-prem\nSQL Server", icon: "building" },
    plain: "A job reads from a SQL Server in the corporate data centre. Classic compute goes through your hub and ExpressRoute; serverless first needs an NCC private endpoint into your network.",
    viaEnd: "hybrid",
    gates: [
      { id: "P11.g1", type: "dns", label: "DNS\nlookup", icon: "book",
        rules: [
          fail({ compute: "classic", dns_fwd: false }, "sqlprod.corp.example doesn't resolve.",
            "The VNet uses Azure DNS, which doesn't know the corporate zone.", "Use custom DNS on the VNet with a [[fwd|conditional forwarder]] for the corporate zone."),
          fail({ compute: "serverless", ncc_pls: false }, "Serverless can't resolve or reach the private name.",
            "Serverless runs outside your network; it only reaches private names through an NCC private endpoint rule.",
            "Put a forwarder (proxy) in your VNet behind a load balancer and [[pls|private link service]], and add an NCC private endpoint rule with the domain name.", "P11.g3"),
        ],
        pass: { note: "sqlprod.corp.example resolves to a private on-prem address." } },
      { id: "P11.g2", type: "route_egress", label: "Route to\non-prem", icon: "signpost",
        rules: [
          fail({ compute: "classic", udr_hub: false }, "No route to the on-prem range.", "Traffic for 10.50.0.0/16 goes to the NAT gateway and never reaches the hub.", "Add a UDR for the on-prem ranges to the hub (or the virtual network gateway)."),
          fail({ er_up: false }, "ExpressRoute / VPN is down.", "The hybrid link between Azure and the data centre isn't carrying traffic.", "Check the ExpressRoute circuit or VPN tunnel status with the network team."),
          ok({ compute: "serverless" }, "Serverless → NCC private endpoint → load balancer → forwarder in your VNet → hub → ExpressRoute."),
        ],
        pass: { note: "UDR → hub → ExpressRoute → data centre." } },
      { id: "P11.g3", type: "private_endpoint", label: "NCC private\nendpoint", icon: "lock", via: "private",
        na: [na({ compute: "classic" }, "Not on this route: classic compute is already inside your VNet.")],
        pass: { note: "NCC private endpoint → private link service → load balancer → a forwarder in your VNet." } },
      { id: "P11.g4", type: "network_firewall", label: "Hub\nfirewall", icon: "wall", via: "vnet",
        rules: [fail({ hub_fw: false }, "The hub firewall drops port 1433 to the data centre.", "The route is fine, but the firewall has no rule for this flow.", "Allow the workspace subnets (or load balancer range) to the database on 1433.")],
        pass: { note: "The hub firewall allows the flow to the database." } },
      { id: "P11.g5", type: "resource_firewall", label: "On-prem\nfirewall", icon: "wall", via: "hybrid",
        rules: [
          fail({ onprem_fw: false, compute: "classic" }, "The on-prem firewall drops traffic from the cluster subnets.", "The data centre only allows known source ranges, and the workspace subnets aren't on the list.", "Ask the network team to allow the workspace subnet ranges to the database."),
          fail({ onprem_fw: false }, "The on-prem firewall drops traffic from the forwarder.", "Serverless traffic reaches the data centre from the forwarder's address in your VNet, which isn't allowed.", "Allow the forwarder's address (or subnet) to the database."),
        ],
        pass: { note: "The data centre firewall allows the source range." } },
      { id: "P11.g6", type: "resource_authz", label: "Database\nlogin", icon: "key",
        rules: [fail({ db_login: false }, "Login failed.", "The network path worked; the database credentials didn't.", "Fix the credentials in the UC connection or secret.")],
        pass: { note: "Login accepted. Rows come back." } },
    ],
    refs: ["sl_pl_vnet", "udr", "federation"],
    verify: ["Serverless to on-prem: the docs describe NCC → load balancer → resources in your VNet. The onward hop to on-prem (forwarder, routing, source address) is your design; confirm with the network team."],
    controls: [
      select("compute", "Where does the job run?", [["classic", "Classic cluster (your VNet)"], ["serverless", "Serverless"]]),
      toggle("dns_fwd", "VNet DNS forwards the corporate zone", { showIf: { compute: "classic" } }),
      toggle("udr_hub", "UDR sends on-prem ranges to the hub", { showIf: { compute: "classic" } }),
      toggle("ncc_pls", "NCC private endpoint to a [[pls|private link service]]", { showIf: { compute: "serverless" } }),
      toggle("er_up", "ExpressRoute / VPN is up"),
      toggle("hub_fw", "Hub firewall allows 1433 to the database"),
      toggle("onprem_fw", "On-prem firewall allows the source range"),
      toggle("db_login", "Database credentials are valid"),
    ],
    defaults: { compute: "classic", dns_fwd: true, udr_hub: true, ncc_pls: true, er_up: true, hub_fw: true, onprem_fw: true, db_login: true },
  };

  /* ---------- P12 Power BI -> SQL warehouse ---------- */
  PATHS.P12 = {
    id: "P12", group: "Getting in", title: "Power BI refresh → SQL warehouse", compute: "serverless",
    initiator: { label: "Power BI\nservice", icon: "chart" }, destination: { label: "SQL\nwarehouse", icon: "warehouse" },
    plain: "A Power BI dataset refreshes from a SQL warehouse. The Power BI service lives on Microsoft's network, so whether it can reach a locked-down workspace depends on the [[pbigw|data gateway]].",
    derive: [{ if: { gateway: ["onprem", "vnet"] }, set: { canPrivate: true } }, { if: { gateway: "onprem" }, set: { listed: true } }],
    gates: frontEnd("P12", {
      privateRoute: "Gateway → your network → workspace private endpoint.",
      publicRoutes: [ok({ gateway: "onprem" }, "On-premises gateway → corporate egress → internet.")],
      publicRoute: "Power BI service → internet. Source IP = a Microsoft address.",
      cantPrivateReason: "The Power BI service runs on Microsoft's network, not yours, so it can't use your private endpoint.",
      cantPrivateFix: "Route the refresh through a VNet data gateway or an on-premises data gateway that can reach the private endpoint.",
      notListedReason: "The Power BI service's addresses aren't on the corporate IP list.",
      notListedFix: "Use a data gateway with a listed egress IP or a private path. With CBI instead of IP lists, Power BI can be allowed as a partner-platform source.",
    }).concat([
      { id: "P12.g5", type: "identity", label: "Refresh\ncredential", icon: "key",
        rules: [fail({ cred_ok: false }, "The stored refresh credential is invalid.", "The path worked; the dataset's credential has expired or was revoked.", "Re-enter the data source credential (prefer OAuth or a service principal).")],
        pass: { note: "The dataset signs in with its stored credential." } },
      { id: "P12.g6", type: "ws_authz", label: "Warehouse\naccess", icon: "door",
        rules: [fail({ wh_access: false }, "No CAN USE on the warehouse.", "The refresh identity can't use this warehouse.", "Give it CAN USE on the warehouse.")],
        pass: { note: "The refresh identity can use the warehouse." } },
      { id: "P12.g7", type: "uc_authz", label: "UC\ngrant", icon: "catalog", via: "internal",
        rules: [fail({ uc_select: false }, "No SELECT on the tables.", "The warehouse ran the query; UC refused it.", "Grant SELECT to the refresh identity's group.")],
        pass: { note: "Grants are in place. The refresh completes." } },
    ]),
    refs: ["power_bi", "fe_pl", "ip_acl"],
    verify: ["Power BI service addresses and gateway behaviour: confirm with current Microsoft docs."],
    controls: [select("gateway", "How does Power BI connect?", [["none", "Directly from the Power BI service"], ["onprem", "On-premises data gateway"], ["vnet", "VNet data gateway"]])]
      .concat(feControls("the gateway's network"))
      .concat([toggle("cred_ok", "Refresh credential is valid"), toggle("wh_access", "Refresh identity can use the warehouse"), toggle("uc_select", "Refresh identity has SELECT")]),
    defaults: Object.assign({ gateway: "none", cred_ok: true, wh_access: true, uc_select: true }, feDefaults),
    warnings: [fePublicWarning],
  };

  /* ---------- P13 Git folders -> Git provider ---------- */
  PATHS.P13 = {
    id: "P13", group: "Compute to outside", title: "Git folder → Git provider", compute: "none",
    initiator: { label: "Workspace\nGit folder", icon: "git" }, destination: { label: "Git\nprovider", icon: "git" },
    plain: "Asha pulls a Git folder. The Databricks control plane, not a cluster, connects to the Git provider, so a private Git server needs a [[gitproxy|Git server proxy]].",
    gates: [
      { id: "P13.g1", type: "identity", label: "Git\ncredential", icon: "key",
        rules: [fail({ git_cred: false }, "The Git token has expired.", "Databricks can't authenticate to the provider for Asha.", "Asha re-links her Git credential (prefer the provider's OAuth app).")],
        pass: { note: "Asha's linked Git credential is valid." } },
      { id: "P13.g2", type: "route_egress", label: "Who\nconnects?", icon: "signpost",
        rules: [
          ok({ git_host: "saas" }, "The control plane connects to the provider over the internet.", { path: "internet" }),
          fail({ proxy: false }, "The control plane can't reach a private Git server.",
            "The control plane is on the internet; the Git server is inside your network.", "Enable the Git server proxy: single-node compute in a VNet that can reach the server. Once enabled, all Git folder traffic uses it."),
          fail({ proxy_route: false }, "The proxy cluster can't route to the Git server.", "The proxy runs, but its VNet has no path to the server.", "Give the proxy cluster's VNet a route (hub / ExpressRoute) to the Git server."),
        ],
        pass: { note: "Control plane → Git proxy cluster → private Git server.", set: { path: "hybrid" } } },
      { id: "P13.g3", type: "resource_firewall", label: "Git\nallowlist", icon: "wall", via: "@path",
        rules: [
          fail({ git_host: "saas", git_allowlist: "without_dbx" }, "The Git provider rejects the connection.",
            "The provider only allows listed IPs, and the Databricks control-plane addresses aren't on the list.", "Add the control-plane outbound IPs for your region to the provider's allowlist."),
          ok({ git_host: "onprem" }, "The corporate firewall allows the proxy cluster."),
        ],
        pass: { note: "The provider accepts the connection." } },
      { id: "P13.g4", type: "resource_authz", label: "Repo\npermission", icon: "badge",
        rules: [fail({ repo_access: false }, "403 from the Git provider.", "Asha's Git account has no access to this repository.", "Grant her account read (or write) on the repository.")],
        pass: { note: "Asha's Git account can read the repository." } },
    ],
    refs: ["git_proxy", "ip_domain"],
    verify: ["The Git allowlist step isn't covered by the Git proxy docs. Take the control-plane outbound IPs for your region from 'IP addresses and domains' and confirm with the Git provider."],
    controls: [
      select("git_host", "Where is the Git server?", [["saas", "Cloud (GitHub.com / Azure DevOps)"], ["onprem", "Private Git server on-prem"]]),
      toggle("git_cred", "Asha's linked Git credential is valid"),
      select("git_allowlist", "Provider IP allowlist", [["off", "Off"], ["with_dbx", "On, includes Databricks IPs"], ["without_dbx", "On, without Databricks IPs"]], { showIf: { git_host: "saas" } }),
      toggle("proxy", "[[gitproxy|Git server proxy]] cluster running", { showIf: { git_host: "onprem" } }),
      toggle("proxy_route", "Proxy cluster can route to the Git server", { showIf: { git_host: "onprem" } }),
      toggle("repo_access", "Asha's Git account can access the repo"),
    ],
    defaults: { git_host: "saas", git_cred: true, git_allowlist: "off", proxy: true, proxy_route: true, repo_access: true },
  };

  /* ---------- P14 serverless -> external LLM via AI Gateway ---------- */
  PATHS.P14 = {
    id: "P14", group: "Compute to outside", title: "Agent → external LLM (Unity Gateway)", compute: "serverless",
    initiator: { label: "Agent /\napp", icon: "app" }, destination: { label: "Azure\nOpenAI", icon: "brain" },
    plain: "An agent calls an external model through a serving endpoint governed by [[aigw|Unity Gateway]] (formerly AI Gateway). The endpoint runs on serverless, so the network policy decides whether it may reach the provider.",
    derive: [{ if: null, set: { path: "internet" } }, { if: { ncc_pe: true, ncc_pe_approved: true }, set: { path: "private" } }],
    gates: [
      { id: "P14.g1", type: "identity", label: "Caller\ntoken", icon: "badge", pass: { note: "The agent calls with its service principal's token." } },
      { id: "P14.g2", type: "ws_authz", label: "CAN QUERY", icon: "door",
        rules: [fail({ can_query: false }, "403: no CAN QUERY on the endpoint.", "The caller isn't allowed to use this endpoint.", "Give the caller CAN QUERY on the serving endpoint.")],
        pass: { note: "The caller can query the endpoint." } },
      { id: "P14.g3", type: "gov_policy", label: "Gateway\nlimits", icon: "gauge", via: "internal",
        rules: [fail({ rate_limit: true }, "429: the gateway rate limit was reached.", "Usage governance stopped the call; the network was never involved.", "Raise the limit for this caller or endpoint, or wait for the window to reset.")],
        pass: { note: "Within rate limits; usage is logged. The gateway governs use, it doesn't open network paths." } },
      { id: "P14.g4", type: "route_egress", label: "Serverless\nnetwork policy", icon: "filter",
        rules: [
          ok({ netpol: "full" }, "Network policy: full access."),
          ok({ provider_listed: true }, "Restricted policy: the provider's DNS name is an allowed destination."),
          ok({ "@path": "private" }, "Restricted policy: the NCC private endpoint rule specifies the provider's domain name, so it is implicitly allowed."),
          fail({}, "The restricted policy blocks the provider.", "Endpoints that call external models are subject to serverless egress control.",
            "Add the provider's DNS name (myopenai.openai.azure.com) to the network policy."),
        ] },
      { id: "P14.g5", type: "private_endpoint", label: "NCC private\nendpoint", icon: "lock", via: "@path",
        na: [na({ ncc_pe: false }, "No NCC private endpoint: traffic goes to the provider's public endpoint.")],
        rules: [fail({ ncc_pe_approved: false }, "The NCC private endpoint is pending approval.", "The Azure OpenAI owner hasn't approved the connection.", "Approve the pending private endpoint connection on the Azure OpenAI resource.")],
        pass: { note: "Traffic enters through the NCC private endpoint." } },
      { id: "P14.g6", type: "resource_firewall", label: "Provider\nnetwork rules", icon: "wall", via: "@path",
        rules: [
          ok({ "@path": "private" }, "Private endpoint traffic is accepted."),
          ok({ aoai_network: "all" }, "The resource accepts all networks."),
          fail({}, "The Azure OpenAI resource rejects the connection.",
            "It only accepts selected networks or private endpoints, and serverless has neither.", "Add an NCC private endpoint to the Azure OpenAI resource and approve it.", "P14.g5"),
        ] },
      { id: "P14.g7", type: "resource_authz", label: "API key /\nidentity", icon: "key",
        rules: [fail({ api_key: false }, "401 from the provider.", "The API key stored in the secret is wrong or rotated.", "Update the secret the endpoint uses for the provider key.")],
        pass: { note: "The provider accepts the key. The model answers." } },
    ],
    refs: ["ai_gateway", "netpol", "sl_pl", "serving"],
    controls: [
      toggle("can_query", "Caller has CAN QUERY"),
      toggle("rate_limit", "Caller already hit the gateway rate limit"),
      select("netpol", "Serverless [[netpol|network policy]]", [["full", "Full access"], ["restricted", "Restricted access"]]),
      toggle("provider_listed", "Provider DNS name listed in the policy", { showIf: { netpol: "restricted" } }),
      toggle("ncc_pe", "[[ncc|NCC]] private endpoint to Azure OpenAI"),
      toggle("ncc_pe_approved", "…and the owner approved it", { requires: "ncc_pe" }),
      select("aoai_network", "Azure OpenAI network access", [["all", "All networks"], ["selected", "Selected networks only"], ["disabled", "Disabled (private endpoints only)"]]),
      toggle("api_key", "API key in the secret is valid"),
    ],
    defaults: { can_query: true, rate_limit: false, netpol: "full", provider_listed: false, ncc_pe: false, ncc_pe_approved: false, aoai_network: "all", api_key: true },
    warnings: [{ if: { ncc_pe: true, ncc_pe_approved: true, aoai_network: "all" }, id: "public_path",
      text: "Public path still possible: an NCC private endpoint exists, but the Azure OpenAI resource still accepts all networks." }],
  };

  /* ---------- P15 external recipient -> Delta Sharing ---------- */
  PATHS.P15 = {
    id: "P15", group: "Sharing out", title: "External partner → Delta Sharing", compute: "none",
    initiator: { label: "External\nrecipient", icon: "user" }, destination: { label: "Shared\ndata files", icon: "storage" },
    plain: "A partner without Databricks reads a share ([[sharing|Databricks-to-Open]]). Their requests don't touch your workspace, so workspace IP lists and CBI don't apply; the recipient has its own IP list.",
    gates: [
      { id: "P15.g1", type: "ingress_policy", label: "Recipient\nIP list", icon: "shield", via: "internet",
        rules: [fail({ recipient_ips: "excludes" }, "The partner's IP isn't on the recipient IP access list.",
          "Recipient IP lists are separate from workspace IP lists and CBI, and this partner's new address isn't on it.", "Update the recipient's IP access list with their new egress range.")],
        pass: { note: "The recipient's IP passes its IP access list (if set). It covers the sharing REST API, activation link and credential download." } },
      { id: "P15.g2", type: "identity", label: "Bearer\ntoken", icon: "key",
        rules: [fail({ token: "expired" }, "The recipient token has expired.", "The partner's credential file is out of date.", "Rotate the recipient token and send a new activation link.")],
        pass: { note: "The partner presents a valid recipient token." } },
      { id: "P15.g3", type: "uc_authz", label: "Share\ncontents", icon: "catalog", via: "internal",
        rules: [fail({ share_has_table: false }, "The table isn't in the share.", "The partner is authenticated, but this table was never added.", "Add the table to the share.")],
        pass: { note: "The table is in the share." } },
      { id: "P15.g4", type: "uc_authz", label: "Recipient\ngrant", icon: "catalog", via: "internal",
        rules: [fail({ recipient_granted: false }, "The recipient has no access to the share.", "The share exists, but this recipient isn't granted it.", "Grant SELECT on the share to the recipient.")],
        pass: { note: "The recipient is granted the share." } },
      { id: "P15.g5", type: "resource_firewall", label: "Storage\ndownload", icon: "wall", via: "internet",
        rules: [fail({ storage_open: false }, "The file download is refused.",
          "The partner downloads the data files from your storage using short-lived URLs, and the storage firewall rejects their network.",
          "Enable OpenSharing SecureConnect (an NSP in transition mode with the AzureDatabricksServerless.<region> and AzureDatabricks tags), or allowlist the recipient's network on the storage.")],
        pass: { note: "The partner downloads the data files. Done." } },
    ],
    refs: ["sharing_ip", "secureconnect"],
    verify: ["Without SecureConnect, a firewalled provider storage account must allow each recipient's network; the error is typically FILES_API_AZURE_FORBIDDEN. Check the SecureConnect page for current steps."],
    controls: [
      select("recipient_ips", "Recipient IP access list", [["off", "Not set"], ["includes", "Includes the partner's IP"], ["excludes", "Doesn't include the partner's IP"]]),
      select("token", "Recipient token", [["valid", "Valid"], ["expired", "Expired"]]),
      toggle("share_has_table", "The table is in the share"),
      toggle("recipient_granted", "The recipient is granted the share"),
      toggle("storage_open", "Storage accepts the partner's downloads"),
    ],
    defaults: { recipient_ips: "off", token: "valid", share_has_table: true, recipient_granted: true, storage_open: true },
  };

  /* ---------- P16 Lakeflow Connect -> source ---------- */
  PATHS.P16 = {
    id: "P16", group: "Compute to outside", title: "Lakeflow Connect → source system", compute: "both",
    initiator: { label: "Ingestion\npipeline", icon: "plug" }, destination: { label: "Source\nsystem", icon: "database" },
    plain: "A [[lfc|Lakeflow Connect]] pipeline ingests from a source. Database connectors use an ingestion gateway on classic compute that must reach the database; SaaS connectors run on serverless, under the network policy.",
    derive: [{ if: { source: "salesforce" }, set: { path: "internet" } }, { if: { source: "sqlserver" }, set: { path: "hybrid" } }],
    gates: [
      { id: "P16.g1", type: "identity", label: "Pipeline\nidentity", icon: "badge", pass: { note: "The pipeline runs as its owner's service principal." } },
      { id: "P16.g2", type: "uc_authz", label: "USE\nCONNECTION", icon: "catalog", via: "internal",
        rules: [fail({ use_conn: false }, "No USE CONNECTION on the UC connection.", "The pipeline's identity can't use the stored connection.", "Grant USE CONNECTION to the pipeline's identity.")],
        pass: { note: "The pipeline can use the connection." } },
      { id: "P16.g3", type: "route_egress", label: "Route /\nnetwork policy", icon: "signpost",
        rules: [
          fail({ source: "sqlserver", hybrid_route: false }, "The ingestion gateway can't reach SQL Server.",
            "The gateway runs on classic compute in your VNet, and that VNet has no route to the data centre.", "Route the gateway VNet's on-prem ranges through the hub and ExpressRoute."),
          ok({ source: "sqlserver" }, "Gateway VNet → hub → ExpressRoute → SQL Server."),
          ok({ netpol: "full" }, "Serverless network policy: full access."),
          ok({ sf_listed: true }, "Restricted policy lists the Salesforce domains."),
          fail({}, "The restricted policy blocks Salesforce.", "The SaaS connector runs on serverless, and Salesforce isn't an allowed destination.", "Add the Salesforce domains to the network policy."),
        ] },
      { id: "P16.g4", type: "network_firewall", label: "Hub\nfirewall", icon: "wall", via: "vnet",
        na: [na({ source: "salesforce" }, "Not on this route: the SaaS connector runs on serverless, outside your network.")],
        rules: [fail({ hub_fw: false }, "The hub firewall drops port 1433.", "The route exists, but the firewall has no rule for the gateway's subnets.", "Allow the gateway subnets to SQL Server on 1433.")],
        pass: { note: "The hub firewall allows the flow." } },
      { id: "P16.g5", type: "resource_firewall", label: "Source\nallowlist", icon: "wall", via: "@path",
        rules: [fail({ source_fw: false }, "The source refuses the connection.", "The source only accepts listed networks or IPs, and the pipeline's isn't one.",
          "Allow the gateway subnets (database) or the serverless outbound IPs (SaaS) at the source.")],
        pass: { note: "The source accepts the connection." } },
      { id: "P16.g6", type: "resource_authz", label: "Source\nlogin", icon: "key",
        rules: [fail({ login: false }, "Login to the source failed.", "The credentials in the UC connection are wrong.", "Update the connection's credentials.")],
        pass: { note: "The source accepts the login." } },
      { id: "P16.g7", type: "source_config", label: "Change\ntracking", icon: "gear",
        na: [na({ source: "salesforce" }, "Not needed for this SaaS source.")],
        rules: [fail({ cdc: false }, "Change tracking / CDC isn't enabled on the tables.", "The pipeline can connect, but it can't read changes incrementally.", "Ask the DBA to enable change tracking or CDC on the source tables.")],
        pass: { note: "Changes are read incrementally." } },
    ],
    refs: ["lakeflow_connect", "lfc_cdc", "netpol"],
    verify: ["Confirm the runtime type (classic gateway vs serverless) per connector before relying on this path."],
    controls: [
      select("source", "Source", [["sqlserver", "SQL Server on-prem (database connector)"], ["salesforce", "Salesforce (SaaS connector)"]]),
      toggle("use_conn", "Pipeline has USE CONNECTION"),
      toggle("hybrid_route", "Gateway VNet has a route to on-prem", { showIf: { source: "sqlserver" } }),
      toggle("hub_fw", "Hub firewall allows 1433", { showIf: { source: "sqlserver" } }),
      select("netpol", "Serverless [[netpol|network policy]]", [["full", "Full access"], ["restricted", "Restricted access"]], { showIf: { source: "salesforce" } }),
      toggle("sf_listed", "Salesforce domains listed in the policy", { showIf: { source: "salesforce" } }),
      toggle("source_fw", "Source allowlist admits the pipeline"),
      toggle("login", "Source credentials are valid"),
      toggle("cdc", "[[cdc|Change tracking / CDC]] enabled", { showIf: { source: "sqlserver" } }),
    ],
    defaults: { source: "sqlserver", use_conn: true, hybrid_route: true, hub_fw: true, netpol: "full", sf_listed: false, source_fw: true, login: true, cdc: true },
  };

  /* ============================================================ SCENARIOS
   * Each starts broken (or suspicious) and records the expected result;
   * tests/engine.test.js checks every one.
   */
  const sc = (id, title, brief, state, expect) => ({ id: id, path: id.slice(0, 3), title: title, brief: brief, state: state, expect: expect });
  const stop = (at, rootId, warn) => ({ stopped_at: at, root_cause: rootId || at, warnings: warn || [] });
  const okx = (warn) => ({ stopped_at: null, root_cause: null, warnings: warn || [] });

  const SCENARIOS = [
    sc("P01a", "Working from home", "Asha is at home without VPN. The workspace only allows corporate IP ranges.", { location: "home", ip_acl: "corp_only" }, stop("P01.g4")),
    sc("P01b", "Lockdown broke the office", "Security disabled public access. A private endpoint exists and Asha is in the office, yet the workspace won't load.", { fe_pe: true, ws_public: "disabled" }, stop("P01.g4", "P01.g1")),
    sc("P01c", "Private, but only private?", "A private endpoint and DNS are set up and Asha gets in. Is the workspace actually private-only?", { fe_pe: true, dns_linked: true }, okx(["public_path"])),
    sc("P01d", "Lockdown, home user", "Public access is off and Asha is at home. She asks for public access to be turned back on.", { location: "home", fe_pe: true, dns_linked: true, ws_public: "disabled" }, stop("P01.g4", "P01.g2")),
    sc("P01e", "CBI blocks home sign-in", "There's no IP list, but a CBI policy only allows the corporate network.", { location: "home", cbi: "corp_only" }, stop("P01.g6")),

    sc("P02a", "Hosted runner after lockdown", "The deploy pipeline runs on a vendor-hosted runner. Public access was just disabled.", { runner: "hosted", fe_pe: true, dns_linked: true, ws_public: "disabled" }, stop("P02.g4", "P02.g2")),
    sc("P02b", "Self-hosted runner, zone not linked", "The team moved to a self-hosted runner, but deploys still fail after lockdown.", { fe_pe: true, ws_public: "disabled" }, stop("P02.g4", "P02.g1")),
    sc("P02c", "Expired client secret", "Deploys worked yesterday. Today the pipeline fails before doing anything.", { sp_secret: "expired" }, stop("P02.g5")),
    sc("P02d", "IP list blocks the hosted runner", "An IP access list was added for users. Now the hosted runner can't deploy.", { runner: "hosted", ip_acl: "corp_only" }, stop("P02.g4")),

    sc("P03a", "Forced tunnelling, missing rules", "All traffic now goes to the hub firewall. New clusters fail to start.", { egress: "firewall", fw_allows: false }, stop("P03.g4")),
    sc("P03b", "TLS inspection switched on", "The firewall has the right rules, but security just enabled TLS inspection on all HTTPS.", { egress: "firewall", fw_tls: true }, stop("P03.g4")),
    sc("P03c", "Private Link, half done", "The NAT gateway was removed because back-end Private Link is in place. Clusters fail to start.", { egress: "none", be_pl: true }, stop("P03.g2", "P03.g1")),
    sc("P03d", "No way out", "A new workspace has no NAT gateway, no firewall route and no Private Link.", { egress: "none" }, stop("P03.g2")),
    sc("P03e", "An NSG deny rule", "Someone added a 'deny all outbound' NSG rule at a higher priority.", { nsg_ok: false }, stop("P03.g4")),

    sc("P04a", "Cluster gets 403", "The storage account was set to selected networks. The cluster query now fails.", { storage_network: "selected" }, stop("P04.g7")),
    sc("P04b", "Private endpoint, DNS forgotten", "A storage private endpoint was created and public access disabled. Still 403.", { storage_network: "disabled", vnet_pe: true }, stop("P04.g7", "P04.g4")),
    sc("P04c", "Two problems at once", "Asha has no grant, and the storage firewall would block the cluster too. Which error does she see?", { uc_grant: false, storage_network: "selected" }, stop("P04.g2")),
    sc("P04d", "Connector without a role", "Grant, external location and network all look fine, but storage answers 403.", { connector_rbac: false }, stop("P04.g8", "P04.g3")),

    sc("P05a", "Old serverless allowlist", "The storage firewall lists serverless subnet IDs someone added last year. Today the query fails with 403.", { storage_network: "selected", legacy_subnets: true }, stop("P05.g6")),
    sc("P05b", "The VNet private endpoint", "Storage only accepts selected networks. There's a private endpoint from the company VNet, so the team expects serverless to work.", { storage_network: "selected", vnet_pe: true }, stop("P05.g6", null, ["vnet_pe_decoy"])),
    sc("P05c", "Secured by Perimeter", "The storage account joined an NSP with a serverless rule, then someone set it to Secured by Perimeter. Now it says PERMISSION_DENIED.", { storage_network: "perimeter", nsp: true }, stop("P05.g7", "P05.g6")),
    sc("P05d", "Connector without a role", "Grant, external location and network all look fine, but storage still answers 403.", { connector_rbac: false }, stop("P05.g7", "P05.g3")),
    sc("P05e", "Two problems at once", "Asha has no grant on the table, and the storage firewall would block serverless too. Which error does she see first?", { uc_grant: false, storage_network: "selected" }, stop("P05.g2")),
    sc("P05f", "UDF reads storage directly", "Egress is restricted. A notebook UDF reads abfss:// directly, while the same table works through UC.", { workload: "udf_direct", netpol: "restricted" }, stop("P05.g4")),
    sc("P05g", "Endpoint waiting for approval", "An NCC private endpoint was created yesterday and storage is private-only. Still failing.", { storage_network: "disabled", ncc_pe: true }, stop("P05.g5")),

    sc("P06a", "Stale IP allowlist", "Federation worked for months, then started failing with no change on your side.", { sql_network: "stale" }, stop("P06.g5")),
    sc("P06b", "Restricted egress", "The account switched serverless to restricted access. The foreign catalog stopped working.", { netpol: "restricted" }, stop("P06.g3")),
    sc("P06c", "Private-only database", "The DBA disabled public access on the SQL server.", { sql_network: "disabled" }, stop("P06.g5", "P06.g4")),
    sc("P06d", "Password rotated", "The SQL login's password was rotated last night.", { conn_login: false }, stop("P06.g6")),

    sc("P07a", "SaaS app after lockdown", "A SaaS chatbot calls the serving endpoint. Public access was just disabled.", { client: "saas_app", fe_pe: true, dns_linked: true, ws_public: "disabled" }, stop("P07.g4", "P07.g2")),
    sc("P07b", "Token without CAN QUERY", "A new app's service principal gets a 403 from the endpoint.", { can_query: false }, stop("P07.g6")),
    sc("P07c", "IP list blocks the SaaS app", "An IP list was added for users; the SaaS app stopped working.", { client: "saas_app", ip_acl: "corp_only" }, stop("P07.g4")),

    sc("P07d", "Private call to a pay-per-token endpoint", "The workspace is private-only, and the app switched to a pay-per-token foundation model endpoint.", { fe_pe: true, dns_linked: true, ws_public: "disabled", endpoint_kind: "ppt" }, stop("P07.g3")),

    sc("P08a", "App shows no data", "The app opens, but every query fails. Asha herself can query the table in SQL editor.", { sp_select: false }, stop("P08.g5")),
    sc("P08b", "Same app, different data", "The app uses user authorization. Colleagues see results; Asha gets an error.", { auth_mode: "user", user_select: false }, stop("P08.g5")),
    sc("P08c", "Can't open the app", "Asha gets an access error before the app even loads.", { user_can_use: false }, stop("P08.g2")),
    sc("P08d", "Warehouse not attached", "The app was deployed without the warehouse as a resource.", { sp_wh: false }, stop("P08.g4")),

    sc("P09a", "Catalog not visible", "Workspace B can't see the finance catalog that workspace A uses.", { catalog_binding: "a_only" }, stop("P09.g2")),
    sc("P09b", "Visible, but 403", "The catalog is bound to both workspaces and Asha has SELECT, yet reads fail.", { storage_admits_b: false }, stop("P09.g6")),
    sc("P09c", "Different metastore", "Workspace B is in another region with its own metastore.", { metastore: "different" }, stop("applicability")),
    sc("P09d", "External location bound to A", "The catalog and grants are fine, but UC refuses to read the files.", { extloc_binding: "a_only" }, stop("P09.g4")),

    sc("P10a", "Forced tunnelling blocks PyPI", "Clusters now route through the hub firewall. %pip install hangs.", { egress: "firewall", fw_allows_pypi: false }, stop("P10.g3")),
    sc("P10b", "Mirror name doesn't resolve", "The team moved to an internal mirror; installs fail immediately.", { repo: "mirror", mirror_dns: false }, stop("P10.g1")),
    sc("P10c", "Serverless, restricted egress", "Serverless notebooks can't install packages since egress was restricted.", { compute: "serverless", netpol: "restricted" }, stop("P10.g2")),
    sc("P10d", "No outbound path", "A fully private workspace with no NAT gateway tries public PyPI.", { egress: "none" }, stop("P10.g2")),
    sc("P10e", "Serverless and a private mirror", "Serverless should use the internal mirror, but there's no NCC endpoint to it.", { compute: "serverless", repo: "mirror", mirror_pe: false }, stop("P10.g1")),

    sc("P11a", "Name won't resolve", "A cluster job can't find sqlprod.corp.example.", { dns_fwd: false }, stop("P11.g1")),
    sc("P11b", "On-prem firewall drops the cluster", "DNS and routing work; connections time out at the data centre.", { onprem_fw: false }, stop("P11.g5")),
    sc("P11c", "Serverless with no private link service", "The same foreign catalog is queried from a serverless warehouse.", { compute: "serverless", ncc_pls: false }, stop("P11.g1", "P11.g3")),
    sc("P11d", "ExpressRoute down", "Everything worked yesterday; today every on-prem connection times out.", { er_up: false }, stop("P11.g2")),

    sc("P12a", "Refresh fails after lockdown", "Public access was disabled. Scheduled refreshes from the Power BI service now fail.", { fe_pe: true, dns_linked: true, ws_public: "disabled" }, stop("P12.g4", "P12.g2")),
    sc("P12b", "IP list blocks Power BI", "An IP list for users went live; refreshes started failing.", { ip_acl: "corp_only" }, stop("P12.g4")),
    sc("P12c", "VNet gateway, DNS not linked", "A VNet data gateway was set up for the locked-down workspace, but refresh still fails.", { gateway: "vnet", fe_pe: true, ws_public: "disabled" }, stop("P12.g4", "P12.g1")),
    sc("P12d", "Missing SELECT", "A new table was added to the report.", { uc_select: false }, stop("P12.g7")),

    sc("P13a", "On-prem Git, no proxy", "The team's repos live on a private Git server in the data centre.", { git_host: "onprem", proxy: false }, stop("P13.g2")),
    sc("P13b", "Git allowlist", "The Git provider turned on an IP allowlist for the organisation.", { git_allowlist: "without_dbx" }, stop("P13.g3")),
    sc("P13c", "Expired Git token", "Pull fails for Asha only.", { git_cred: false }, stop("P13.g1")),
    sc("P13d", "No repo permission", "Asha was moved to another team in the Git provider.", { repo_access: false }, stop("P13.g4")),

    sc("P14a", "Restricted egress", "Serverless egress was restricted. The agent's calls to Azure OpenAI fail.", { netpol: "restricted" }, stop("P14.g4")),
    sc("P14b", "Rate limit", "A busy afternoon. Calls start failing with 429.", { rate_limit: true }, stop("P14.g3")),
    sc("P14c", "Private-only Azure OpenAI", "The Azure OpenAI resource was set to private endpoints only.", { aoai_network: "disabled" }, stop("P14.g6", "P14.g5")),
    sc("P14d", "Rotated API key", "The provider key was rotated in Azure, not in the secret.", { api_key: false }, stop("P14.g7")),

    sc("P15a", "Partner moved offices", "A partner's reads started failing after their office move.", { recipient_ips: "excludes" }, stop("P15.g1")),
    sc("P15b", "Expired recipient token", "The partner's credential file is a year old.", { token: "expired" }, stop("P15.g2")),
    sc("P15c", "Storage firewall", "Your storage account was locked down to selected networks.", { storage_open: false }, stop("P15.g5")),
    sc("P15d", "Table not in the share", "The partner can list the share but not the new table.", { share_has_table: false }, stop("P15.g3")),

    sc("P16a", "Gateway can't reach SQL Server", "A new ingestion gateway was deployed in a fresh VNet.", { hybrid_route: false }, stop("P16.g3")),
    sc("P16b", "CDC not enabled", "The pipeline connects, then fails on the first sync.", { cdc: false }, stop("P16.g7")),
    sc("P16c", "Salesforce under restricted egress", "Serverless egress was restricted and the Salesforce pipeline stopped.", { source: "salesforce", netpol: "restricted" }, stop("P16.g3")),
    sc("P16d", "Hub firewall", "The route to the data centre exists, but connections time out.", { hub_fw: false }, stop("P16.g4")),
  ];

  const GROUPS = ["Getting in", "Compute to Databricks", "Compute to data", "Compute to outside", "Sharing out"];

  const DATA = { REFS, GATE_TYPES, FAMILIES, VIAS, GLOSSARY, PATHS, SCENARIOS, GROUPS };
  if (typeof module !== "undefined" && module.exports) module.exports = DATA;
  else root.DATA = DATA;
})(typeof window !== "undefined" ? window : globalThis);
