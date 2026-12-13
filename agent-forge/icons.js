/* Agent Forge sticker icons, 64x64: slots (s_*), personas (p_*), and a few UI marks. */
(function (root) {
  "use strict";
  const S = 'stroke="#1b1640" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"';
  const face = (skin, hair, shirt, extra) =>
    `<circle cx="32" cy="34" r="26" fill="${shirt}" ${S}/><path d="M14 52 C18 42 46 42 50 52" fill="${shirt}" ${S}/>` +
    `<circle cx="32" cy="27" r="13" fill="${skin}" ${S}/>${hair}<circle cx="27.5" cy="28" r="1.9" fill="#1b1640"/><circle cx="36.5" cy="28" r="1.9" fill="#1b1640"/>` +
    `<path d="M28 33 Q32 36 36 33" fill="none" ${S} stroke-width="2.4"/>${extra || ""}`;
  const ICONS = {
    s_model: `<rect x="14" y="14" width="36" height="36" rx="8" fill="#fff" ${S}/><rect x="23" y="23" width="18" height="18" rx="4" fill="#8e5cf0" ${S}/>
      <path d="M22 8v6M32 8v6M42 8v6M22 50v6M32 50v6M42 50v6M8 22h6M8 32h6M8 42h6M50 22h6M50 32h6M50 42h6" ${S}/>`,
    s_knowledge: `<path d="M8 16 C16 12 24 12 32 17 C40 12 48 12 56 16 V48 C48 44 40 44 32 49 C24 44 16 44 8 48 Z" fill="#fff" ${S}/><path d="M32 17 V49" ${S}/>
      <path d="M14 23 H25 M14 29 H25 M39 23 H50 M39 29 H50 M39 35 H46" ${S}/><circle cx="20" cy="38" r="4" fill="#ff6b6b" ${S}/>`,
    s_parsing: `<rect x="10" y="8" width="30" height="40" rx="4" fill="#fff" ${S}/><path d="M16 18h18M16 25h18M16 32h12" ${S}/>
      <circle cx="40" cy="44" r="6" fill="#ffc93c" ${S}/><circle cx="52" cy="50" r="6" fill="#ffc93c" ${S}/><path d="M44 40 L58 22 M48 46 L60 30" ${S}/>`,
    s_tools: `<path d="M40 8 C32 8 27 15 29 22 L10 41 C7 44 7 49 10 52 C13 55 18 55 21 52 L40 33 C47 35 54 30 54 22 L46 28 L39 25 L36 18 L42 10 Z" fill="#16b5a5" ${S}/>
      <circle cx="16" cy="46" r="3" fill="#fff"/>`,
    s_identity: `<rect x="8" y="14" width="48" height="36" rx="7" fill="#fff" ${S}/><circle cx="23" cy="29" r="6" fill="#3d8bff" ${S}/>
      <path d="M14 44 C16 37 30 37 32 44" fill="#3d8bff" ${S}/><path d="M38 26h12M38 33h12M38 40h8" ${S}/><rect x="26" y="8" width="12" height="8" rx="3" fill="#ffc93c" ${S}/>`,
    s_protection: `<rect x="12" y="28" width="40" height="28" rx="7" fill="#ffc93c" ${S}/><path d="M20 28 V20 C20 12 26 8 32 8 C38 8 44 12 44 20 V28" fill="none" ${S}/>
      <circle cx="32" cy="40" r="4" fill="#1b1640"/><path d="M32 44 V49" ${S}/>`,
    s_guardrails: `<path d="M32 6 L54 14 V30 C54 44 44 54 32 58 C20 54 10 44 10 30 V14 Z" fill="#5fd49a" ${S}/><path d="M22 31 L29 38 L43 24" fill="none" ${S} stroke-width="4.5"/>`,
    s_approval: `<rect x="10" y="10" width="44" height="44" rx="10" fill="#fff" ${S}/><path d="M18 33 L28 43 L47 22" fill="none" stroke="#1f9d55" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>`,
    s_limits: `<path d="M8 44 A24 24 0 0 1 56 44" fill="#fff" ${S}/><path d="M8 44 H56" ${S}/><path d="M14 44 A18 18 0 0 1 22 29" fill="none" stroke="#5fd49a" stroke-width="6"/>
      <path d="M42 29 A18 18 0 0 1 50 44" fill="none" stroke="#ff6b6b" stroke-width="6"/><path d="M32 44 L42 24" ${S} stroke-width="4"/><circle cx="32" cy="44" r="4" fill="#1b1640"/>`,
    s_memory: `<rect x="12" y="8" width="40" height="48" rx="6" fill="#fff" ${S}/><path d="M12 18 H6 M12 30 H6 M12 42 H6" ${S}/>
      <path d="M22 20h22M22 28h22M22 36h14" ${S}/><path d="M38 40 L44 50 L48 40 Z" fill="#ff7ac6" ${S}/>`,
    s_network: `<circle cx="32" cy="32" r="24" fill="#3d8bff" ${S}/><path d="M8 32h48M32 8c8 8 11 16 11 24s-3 16-11 24c-8-8-11-16-11-24s3-16 11-24z" fill="none" ${S}/>`,
    s_region: `<path d="M32 58 C32 58 12 38 12 24 C12 13 21 6 32 6 C43 6 52 13 52 24 C52 38 32 58 32 58 Z" fill="#ff6b6b" ${S}/><circle cx="32" cy="24" r="8" fill="#fff" ${S}/>`,
    s_runtime: `<rect x="10" y="8" width="44" height="14" rx="4" fill="#fff" ${S}/><rect x="10" y="25" width="44" height="14" rx="4" fill="#fff" ${S}/><rect x="10" y="42" width="44" height="14" rx="4" fill="#fff" ${S}/>
      <circle cx="18" cy="15" r="2.5" fill="#5fd49a"/><circle cx="18" cy="32" r="2.5" fill="#5fd49a"/><circle cx="18" cy="49" r="2.5" fill="#ffc93c"/><path d="M28 15h18M28 32h18M28 49h18" ${S}/>`,
    s_budget: `<ellipse cx="32" cy="44" rx="20" ry="8" fill="#ffc93c" ${S}/><path d="M12 44 V36 M52 44 V36" ${S}/><ellipse cx="32" cy="36" rx="20" ry="8" fill="#ffc93c" ${S}/>
      <path d="M12 36 V26 M52 36 V26" ${S}/><ellipse cx="32" cy="26" rx="20" ry="8" fill="#ffe066" ${S}/><path d="M28 23 h8 M32 21 v6" ${S} stroke-width="2.6"/>`,
    s_evaluation: `<circle cx="32" cy="32" r="24" fill="#fff" ${S}/><circle cx="32" cy="32" r="15" fill="#ff6b6b" ${S}/><circle cx="32" cy="32" r="6" fill="#fff" ${S}/>
      <path d="M32 32 L54 10 M48 8 L54 10 L56 16" fill="none" ${S}/>`,
    s_deployment: `<path d="M32 6 C42 12 46 24 44 38 H20 C18 24 22 12 32 6 Z" fill="#fff" ${S}/><circle cx="32" cy="22" r="5" fill="#3d8bff" ${S}/>
      <path d="M20 32 L12 42 L20 42 M44 32 L52 42 L44 42" fill="#ff6b6b" ${S}/><path d="M26 44 L32 56 L38 44" fill="#ffc93c" ${S}/>`,
    // personas
    p_sam: face("#f6c7a1", `<path d="M19 24 C20 14 44 12 45 24 C40 18 26 18 19 24 Z" fill="#6b3f1f" ${S}/>`, "#16b5a5"),
    p_priya: face("#c98a5e", `<path d="M18 30 C16 14 48 12 46 30 C44 20 26 18 22 24 Z" fill="#1b1640" ${S}/>`, "#8e5cf0", `<circle cx="20" cy="33" r="2.5" fill="#ffc93c"/>`),
    p_alex: face("#ffd9b8", `<path d="M19 22 C22 12 42 12 45 22 L45 18 C40 10 24 10 19 18 Z" fill="#ffc93c" ${S}/>`, "#3d8bff"),
    p_jo: face("#8d5a3b", `<circle cx="32" cy="16" r="8" fill="#1b1640" ${S}/>`, "#ff6b6b"),
    p_ken: face("#f2c79a", `<path d="M19 24 L22 14 L42 14 L45 24 C38 19 26 19 19 24 Z" fill="#3a3a3a" ${S}/>`, "#5fd49a", `<rect x="23" y="25" width="7" height="5" rx="2" fill="none" ${S} stroke-width="2"/><rect x="34" y="25" width="7" height="5" rx="2" fill="none" ${S} stroke-width="2"/>`),
    p_mei: face("#f5d0b0", `<path d="M17 32 C14 12 50 12 47 32 L44 22 L20 22 Z" fill="#2b1d14" ${S}/>`, "#ff7ac6"),
    p_omar: face("#b9845c", `<path d="M20 22 C22 14 42 14 44 22 Z" fill="#1b1640" ${S}/>`, "#ffc93c", `<path d="M24 36 C28 42 36 42 40 36" fill="#1b1640" ${S} stroke-width="2"/>`),
    p_lena: face("#ffe0c7", `<path d="M17 34 C14 14 50 14 47 34 C46 22 40 18 32 18 C24 18 18 22 17 34 Z" fill="#d9772b" ${S}/>`, "#16b5a5"),
    p_team: `<circle cx="20" cy="26" r="9" fill="#ffc93c" ${S}/><circle cx="44" cy="26" r="9" fill="#ff6b6b" ${S}/><circle cx="32" cy="22" r="10" fill="#3d8bff" ${S}/>
      <path d="M6 54 C8 42 22 40 26 46 M58 54 C56 42 42 40 38 46 M18 56 C20 42 44 42 46 56 Z" fill="#fff" ${S}/>`,
    // marks
    star: `<path d="M32 5 L39.5 23 L59 24.5 L44 37 L49 56 L32 45.5 L15 56 L20 37 L5 24.5 L24.5 23 Z" fill="#ffc93c" ${S}/>`,
    packet: `<circle cx="32" cy="32" r="18" fill="#3d8bff" ${S}/><path d="M24 32 h16 M34 26 l6 6 -6 6" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,
    anvil: `<path d="M8 22 H50 C50 30 44 34 38 34 V40 H44 V48 H14 V40 H20 V34 C14 34 8 30 8 22 Z" fill="#8e5cf0" ${S}/><path d="M50 22 L58 18 L56 26 Z" fill="#8e5cf0" ${S}/>
      <path d="M30 6 L33 14 L41 15 L35 20 L37 28 L30 24 L23 28 L25 20 L19 15 L27 14 Z" fill="#ffc93c" ${S} stroke-width="2.4"/>`,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = ICONS;
  else root.ICONS = ICONS;
})(typeof window !== "undefined" ? window : globalThis);
