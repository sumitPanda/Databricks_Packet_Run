/* Sticker icons, 64x64. Ink outline (--ink), white fill, accent fill uses currentColor-free fixed tones so they read on any band. */
(function (root) {
  "use strict";
  const S = 'stroke="#1b1640" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round"';
  const ICONS = {
    ml: `<rect x="8" y="10" width="48" height="44" rx="8" fill="#fff" ${S}/>
         <rect x="16" y="34" width="7" height="12" rx="2" fill="#ffc93c" ${S}/><rect x="28.5" y="26" width="7" height="20" rx="2" fill="#ff6b6b" ${S}/><rect x="41" y="20" width="7" height="26" rx="2" fill="#3d8bff" ${S}/>
         <path d="M14 28 L26 21 L36 24 L50 13" fill="none" ${S}/><circle cx="50" cy="13" r="3.5" fill="#1b1640"/>`,
    fn: `<rect x="8" y="10" width="48" height="44" rx="10" fill="#fff" ${S}/>
         <path d="M36 14 L22 36 H32 L28 50 L44 27 H34 Z" fill="#ffc93c" ${S}/>`,
    rag: `<path d="M8 16 C16 12 24 12 32 17 C40 12 48 12 56 16 V48 C48 44 40 44 32 49 C24 44 16 44 8 48 Z" fill="#fff" ${S}/>
          <path d="M32 17 V49" ${S}/><path d="M14 23 H25 M14 29 H25 M14 35 H22" ${S}/>
          <circle cx="44" cy="32" r="8" fill="#ff6b6b" ${S}/><path d="M50 38 L57 45" ${S} stroke-width="4.5"/>`,
    sql: `<rect x="6" y="18" width="38" height="36" rx="5" fill="#fff" ${S}/><path d="M6 28 H44 M6 37 H44 M6 46 H44 M19 18 V54" ${S}/>
          <path d="M34 6 H58 V24 H46 L40 30 V24 H34 Z" fill="#3d8bff" ${S}/><path d="M40 13 H52 M40 18 H48" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`,
    agent: `<path d="M32 6 V13" ${S}/><circle cx="32" cy="6" r="3" fill="#ff6b6b" ${S}/>
            <rect x="12" y="13" width="40" height="32" rx="10" fill="#fff" ${S}/>
            <circle cx="24" cy="28" r="5" fill="#8e5cf0" ${S}/><circle cx="40" cy="28" r="5" fill="#8e5cf0" ${S}/>
            <path d="M25 37 Q32 41 39 37" fill="none" ${S}/><path d="M12 25 H7 V34 H12 M52 25 H57 V34 H52" fill="#fff" ${S}/>
            <rect x="22" y="45" width="20" height="11" rx="4" fill="#ffc93c" ${S}/>`,
    noai: `<rect x="14" y="6" width="36" height="52" rx="7" fill="#fff" ${S}/><rect x="20" y="12" width="24" height="11" rx="3" fill="#5fd49a" ${S}/>
           <circle cx="24" cy="32" r="3" fill="#1b1640"/><circle cx="32" cy="32" r="3" fill="#1b1640"/><circle cx="40" cy="32" r="3" fill="#1b1640"/>
           <circle cx="24" cy="41" r="3" fill="#1b1640"/><circle cx="32" cy="41" r="3" fill="#1b1640"/><circle cx="40" cy="41" r="3" fill="#ff6b6b"/>
           <circle cx="24" cy="50" r="3" fill="#1b1640"/><rect x="29" y="47" width="14" height="6" rx="3" fill="#1b1640"/>`,
    search: `<circle cx="27" cy="27" r="17" fill="#fff" ${S}/><path d="M39 39 L54 54" ${S} stroke-width="6"/>
             <path d="M20 22 H34 M20 31 H34 M24 17 L22 37 M32 17 L30 37" ${S} stroke-width="3"/>`,
    tune: `<circle cx="28" cy="34" r="16" fill="#fff" ${S}/><circle cx="28" cy="34" r="6" fill="#16b5a5" ${S}/>
           <path d="M28 14 V18 M28 50 V54 M8 34 H12 M44 34 H48 M14 20 L17 23 M39 45 L42 48 M14 48 L17 45 M39 23 L42 20" ${S}/>
           <path d="M50 6 L52.5 12 L58 14 L52.5 16 L50 22 L47.5 16 L42 14 L47.5 12 Z" fill="#ffc93c" ${S} stroke-width="2.4"/>`,
    idea: `<path d="M32 6 C20 6 13 15 13 24 C13 31 17 36 22 40 V46 H42 V40 C47 36 51 31 51 24 C51 15 44 6 32 6 Z" fill="#ffc93c" ${S}/>
           <path d="M22 46 H42 V51 C42 54 40 56 37 56 H27 C24 56 22 54 22 51 Z" fill="#fff" ${S}/><path d="M26 30 L32 36 L38 30 M32 36 V46" fill="none" ${S}/>`,
    risk: `<path d="M32 6 L59 54 H5 Z" fill="#ffc93c" ${S}/><path d="M32 22 V38" ${S} stroke-width="5"/><circle cx="32" cy="46" r="3.4" fill="#1b1640"/>`,
    flame: `<path d="M32 4 C36 16 50 22 50 38 C50 50 42 58 32 58 C22 58 14 50 14 38 C14 28 22 24 24 14 C28 20 30 24 30 28 C34 22 34 12 32 4 Z" fill="#ff6b6b" ${S}/>
            <path d="M32 30 C34 38 42 40 42 47 C42 53 37 56 32 56 C27 56 22 53 22 47 C22 41 28 40 32 30 Z" fill="#ffc93c" ${S}/>`,
    star: `<path d="M32 5 L39.5 23 L59 24.5 L44 37 L49 56 L32 45.5 L15 56 L20 37 L5 24.5 L24.5 23 Z" fill="#ffc93c" ${S}/>`,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = ICONS;
  else root.ICONS = ICONS;
})(typeof window !== "undefined" ? window : globalThis);
