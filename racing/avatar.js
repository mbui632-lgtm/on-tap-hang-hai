(function (global) {
  'use strict';

  function renderRacerSvg(ch, opts) {
    const o = opts || {};
    const size = o.size || 54;
    const crown = o.crown ? `
      <g transform="translate(21,-2)">
        <polygon points="0,10 2,2 8,7 13,0 18,7 24,2 26,10" fill="#facc15" stroke="#a16207" stroke-width="1.5"/>
        <circle cx="13" cy="2" r="1.7" fill="#ef4444"/>
      </g>` : '';
    const clown = o.clown ? `
      <g transform="translate(18,-4)">
        <polygon points="16,0 4,14 28,14" fill="#ec4899" stroke="#831843" stroke-width="1.5"/>
        <circle cx="16" cy="0" r="3" fill="#facc15"/>
        <line x1="8" y1="9" x2="24" y2="9" stroke="#facc15" stroke-width="2"/>
      </g>` : '';
    const shield = o.shield ? `
      <ellipse cx="34" cy="28" rx="31" ry="22" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" stroke-width="2.5" stroke-dasharray="6 3"/>` : '';
    const flame = (o.streak >= 5 || o.boost) ? `
      <g class="tr-flame">
        <path d="M8,28 C-4,22 -8,28 2,33 C-10,36 -2,42 10,36 Z" fill="${o.streak >= 8 ? '#38bdf8' : '#f97316'}"/>
        <path d="M10,29 C2,26 0,30 6,33 C0,34 4,38 11,34 Z" fill="#fef08a"/>
      </g>` : '';
    const dizzy = o.dizzy ? `
      <g class="tr-stars">
        <text x="14" y="8" font-size="11">⭐</text>
        <text x="42" y="10" font-size="10">💫</text>
      </g>` : '';
    const eyes = o.dizzy
      ? `<text x="37" y="27" font-size="9" font-weight="900" fill="#0f172a">×</text><text x="45" y="27" font-size="9" font-weight="900" fill="#0f172a">×</text>`
      : `<circle cx="40" cy="23" r="4" fill="#fff"/><circle cx="41.4" cy="23" r="2" fill="#0f172a"/><circle cx="49" cy="23" r="3.6" fill="#fff"/><circle cx="50.4" cy="23" r="1.8" fill="#0f172a"/>`;

    return `
      <svg width="${size}" height="${Math.round(size * 0.78)}" viewBox="0 0 68 52" class="tr-racer-svg" style="overflow:visible">
        ${flame}
        <!-- Kart chassis -->
        <rect x="12" y="29" width="44" height="12" rx="6" fill="${ch.dark}" stroke="#0f172a" stroke-width="2"/>
        <rect x="16" y="27" width="38" height="8" rx="4" fill="${ch.accent}" opacity="0.9"/>
        <!-- Body character -->
        <ellipse cx="36" cy="24" rx="18" ry="13" fill="${ch.body}" stroke="#0f172a" stroke-width="2"/>
        <ellipse cx="32" cy="18" rx="8" ry="3.5" fill="#fff" opacity="0.32"/>
        ${eyes}
        <!-- Cheek / smile -->
        <ellipse cx="37" cy="29" rx="2.5" ry="1.4" fill="#fb7185" opacity="0.65"/>
        <!-- Wheels -->
        <circle cx="22" cy="42" r="7" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>
        <circle cx="22" cy="42" r="2.8" fill="#e2e8f0"/>
        <circle cx="48" cy="42" r="7" fill="#1e293b" stroke="#0f172a" stroke-width="2"/>
        <circle cx="48" cy="42" r="2.8" fill="#e2e8f0"/>
        ${shield}
        ${crown}
        ${clown}
        ${dizzy}
      </svg>`;
  }

  global.TURBO_AVATAR = { renderRacerSvg };
})(window);
