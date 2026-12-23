// Custom themed vector scenes for each project's header (.phead .art).
// Lightweight inline SVGs animated purely with CSS (automatically static in .lite or reduced-motion).

const ART = {
  seaperch: `<svg class="th-svg th-svg-seaperch" viewBox="0 0 800 180" preserveAspectRatio="xMidYMid slice">
    <defs><linearGradient id="sp-w" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#38bdf8" stop-opacity=".18"/><stop offset="100%" stop-color="#0ea5e9" stop-opacity="0"/></linearGradient></defs>
    <path d="M0 115 Q120 95 240 115 T480 115 T720 115 T800 115 L800 180 L0 180 Z" fill="url(#sp-w)"/>
    <g class="sp-bubbles" fill="none" stroke="rgba(186,230,253,.45)" stroke-width="1.5">
      <circle cx="180" cy="140" r="4"/><circle cx="205" cy="120" r="6"/><circle cx="560" cy="145" r="3"/><circle cx="590" cy="115" r="5"/><circle cx="680" cy="135" r="4"/>
    </g>
    <g class="sp-fish" fill="#38bdf8" opacity=".65"><g transform="translate(345 34)">
      <path d="M90 88 C108 74 128 76 140 88 C128 100 108 102 90 88 Z M90 88 L76 78 L79 88 L76 98 Z"/>
      <circle cx="126" cy="86" r="2" fill="#041226"/>
    </g></g>
    <g class="sp-fish2" fill="#7dd3fc" opacity=".45">
      <path d="M520 55 C534 45 548 46 558 55 C548 64 534 65 520 55 Z M520 55 L510 48 L512 55 L510 62 Z"/>
    </g>
    <g class="sp-rov" transform="translate(610,64)" stroke="#bae6fd" stroke-width="2" fill="none" opacity=".7">
      <rect x="0" y="14" width="64" height="30" rx="8" fill="rgba(43,167,224,.22)"/>
      <rect x="10" y="6" width="44" height="8" rx="4" fill="rgba(186,230,253,.3)"/>
      <circle cx="54" cy="29" r="6" fill="rgba(255,255,255,.35)"/>
      <line x1="-10" y1="22" x2="0" y2="22"/><line x1="-10" y1="36" x2="0" y2="36"/>
      <path d="M64 29 L76 23 L76 35 Z" fill="rgba(56,189,248,.4)"/>
    </g>
  </svg>`,

  mine: `<svg class="th-svg th-svg-mine" viewBox="0 0 800 180" preserveAspectRatio="xMidYMid slice">
    <g class="mn-radar" transform="translate(650,90)">
      <circle r="24" fill="none" stroke="rgba(31,199,182,.35)" stroke-width="1.5"/>
      <circle r="48" fill="none" stroke="rgba(31,199,182,.25)" stroke-width="1.5" stroke-dasharray="6 6"/>
      <circle r="72" fill="none" stroke="rgba(31,199,182,.15)" stroke-width="1"/>
      <path class="mn-sweep" d="M0 0 L68 -20 A72 72 0 0 1 68 20 Z" fill="rgba(31,199,182,.22)"/>
    </g>
    <g class="mn-bot" transform="translate(470,96)" stroke="#2dd4bf" stroke-width="2" fill="none" opacity=".75">
      <rect x="14" y="18" width="62" height="24" rx="6" fill="rgba(31,199,182,.18)"/>
      <circle cx="26" cy="48" r="8" fill="#053B3A"/><circle cx="64" cy="48" r="8" fill="#053B3A"/>
      <path d="M76 26 L104 18 L118 42" stroke-linecap="round"/>
      <ellipse cx="122" cy="46" rx="14" ry="4" fill="rgba(45,212,191,.35)"/>
    </g>
    <g class="mn-mine" transform="translate(646,128)" opacity=".7">
      <circle cx="0" cy="0" r="10" fill="#0f766e" stroke="#5eead4" stroke-width="1.5"/>
      <line x1="-14" y1="0" x2="14" y2="0" stroke="#5eead4" stroke-width="1.5"/>
      <line x1="0" y1="-14" x2="0" y2="14" stroke="#5eead4" stroke-width="1.5"/>
      <circle cx="0" cy="0" r="3" fill="#f43f5e" class="mn-blink"/>
    </g>
  </svg>`,

  mm: `<svg class="th-svg th-svg-mm" viewBox="0 0 800 180" preserveAspectRatio="xMidYMid slice">
    <g class="mm-bot" transform="translate(560,72)" stroke="#f87171" stroke-width="2" fill="none" opacity=".75">
      <polygon points="10,48 26,18 92,18 112,48" fill="rgba(226,59,59,.22)"/>
      <circle cx="32" cy="54" r="10" fill="#1f0808"/><circle cx="88" cy="54" r="10" fill="#1f0808"/>
      <g class="mm-saw" transform="translate(120,38)">
        <circle r="16" stroke="#fca5a5" stroke-width="2" stroke-dasharray="5 4" fill="rgba(226,59,59,.35)"/>
        <circle r="5" fill="#fca5a5"/>
      </g>
    </g>
    <g class="mm-sparks" stroke="#fbbf24" stroke-width="2" stroke-linecap="round">
      <line x1="696" y1="96" x2="714" y2="82"/><line x1="702" y1="108" x2="724" y2="106"/><line x1="696" y1="120" x2="712" y2="134"/>
    </g>
  </svg>`,

  iot: `<svg class="th-svg th-svg-iot" viewBox="0 0 800 180" preserveAspectRatio="xMidYMid slice">
    <g stroke="rgba(96,165,250,.45)" stroke-width="1.5" fill="none">
      <path d="M510 130 L585 68 L665 110 L740 52 M585 68 L640 35 L740 52 M585 68 L545 155"/>
    </g>
    <g class="iot-nodes" fill="#60a5fa">
      <circle cx="510" cy="130" r="5"/><circle cx="585" cy="68" r="7" class="pulse-n"/><circle cx="665" cy="110" r="6"/><circle cx="740" cy="52" r="5"/><circle cx="640" cy="35" r="4"/>
    </g>
    <g class="iot-waves" transform="translate(585,68)" fill="none" stroke="rgba(147,197,253,.45)" stroke-width="1.5">
      <circle r="16"/><circle r="28"/>
    </g>
  </svg>`,

  // UAE AI & IoT: the eight-point star in a cut-corner frame, as on uae.arabiotai.org.
  iotae: `<svg class="th-svg th-svg-iot" viewBox="0 0 800 180" preserveAspectRatio="xMidYMid slice">
    <g fill="none" stroke="#19CDD1" stroke-width="1.4"><path d="M578 22 H704 V130 L676 158 H550 V50 Z" opacity=".55"/><rect x="595" y="58" width="64" height="64" transform="rotate(0 627 90)" opacity="0.5"/><rect x="595" y="58" width="64" height="64" transform="rotate(22.5 627 90)" opacity="0.5"/><rect x="595" y="58" width="64" height="64" transform="rotate(45 627 90)" opacity="0.5"/><rect x="595" y="58" width="64" height="64" transform="rotate(67.5 627 90)" opacity="0.5"/><circle cx="627" cy="90" r="14" opacity=".6"/></g>
    <g stroke="rgba(14,175,200,.45)" stroke-width="1.5" fill="none"><path d="M704 60 H760 L786 34 M704 108 H748 L772 132 M550 90 H500 L474 64"/></g>
    <g class="iot-nodes" fill="#0EAFC8"><circle cx="786" cy="34" r="5"/><circle cx="772" cy="132" r="5"/><circle cx="474" cy="64" r="5" class="pulse-n"/></g>
  </svg>`,

  deeptech: `<svg class="th-svg th-svg-dt" viewBox="0 0 800 180" preserveAspectRatio="xMidYMid slice">
    <g stroke="rgba(167,139,250,.35)" stroke-width="1.4" fill="none">
      <line x1="520" y1="45" x2="610" y2="65"/><line x1="520" y1="45" x2="610" y2="115"/>
      <line x1="520" y1="95" x2="610" y2="65"/><line x1="520" y1="95" x2="610" y2="115"/>
      <line x1="520" y1="145" x2="610" y2="115"/><line x1="610" y1="65" x2="710" y2="90"/><line x1="610" y1="115" x2="710" y2="90"/>
    </g>
    <g fill="#a78bfa" opacity=".8">
      <circle cx="520" cy="45" r="5"/><circle cx="520" cy="95" r="5"/><circle cx="520" cy="145" r="5"/>
      <circle cx="610" cy="65" r="6" class="pulse-n"/><circle cx="610" cy="115" r="6" class="pulse-n"/>
      <circle cx="710" cy="90" r="8" class="pulse-n"/>
    </g>
  </svg>`,

  fanni: `<svg class="th-svg th-svg-fanni" viewBox="0 0 800 180" preserveAspectRatio="xMidYMid slice">
    <g class="fn-g1" transform="translate(620,86)" stroke="rgba(242,165,58,.65)" stroke-width="3" fill="none">
      <circle r="26" stroke-dasharray="10 6"/><circle r="12" fill="rgba(242,165,58,.2)"/>
    </g>
    <g class="fn-g2" transform="translate(672,118)" stroke="rgba(251,191,36,.55)" stroke-width="2.5" fill="none">
      <circle r="18" stroke-dasharray="8 5"/><circle r="7" fill="rgba(251,191,36,.2)"/>
    </g>
  </svg>`,

  safe: `<svg class="th-svg th-svg-safe" viewBox="0 0 800 180" preserveAspectRatio="xMidYMid slice">
    <g transform="translate(635,34)" stroke="rgba(96,165,250,.6)" stroke-width="2" fill="rgba(58,160,255,.15)">
      <path d="M45 6 L84 22 V58 C84 86 64 106 45 114 C26 106 6 86 6 58 V22 Z"/>
      <path class="sf-check" d="M28 58 L41 71 L64 46" fill="none" stroke="#93c5fd" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    </g>
  </svg>`,

  nasa: `<svg class="th-svg th-svg-nasa" viewBox="0 0 800 180" preserveAspectRatio="xMidYMid slice">
    <ellipse cx="660" cy="94" rx="95" ry="34" transform="rotate(-18 660 94)" fill="none" stroke="rgba(147,197,253,.35)" stroke-width="1.5" stroke-dasharray="5 5"/>
    <circle cx="660" cy="94" r="24" fill="rgba(76,124,255,.28)" stroke="rgba(147,197,253,.6)" stroke-width="1.5"/>
    <circle class="ns-sat" cx="745" cy="66" r="6" fill="#93c5fd"/>
  </svg>`,

  fintech: `<svg class="th-svg th-svg-fintech" viewBox="0 0 800 180" preserveAspectRatio="xMidYMid slice">
    <polyline points="480,136 540,112 590,122 650,74 705,86 760,38" fill="none" stroke="rgba(27,176,122,.7)" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <g fill="#34d399"><circle cx="650" cy="74" r="4"/><circle cx="760" cy="38" r="5" class="pulse-n"/></g>
  </svg>`
};

export function themeArt(theme) {
  return ART[theme] || '';
}
