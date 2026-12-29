const { getViperSunBgLayerSvg } = require('./vipersunBgs');
const {
  escRich,
  fontSizeRichAuto,
  svgToPng,
  bufferToDataUri,
  urlToDataUri
} = require('./graphics');
const {
  prepararEmojisTexto,
  renderLinhaColoridaSvg,
  FONT_CLEAN
} = require('./emojiEngine');

function decodificarEntidadesHtml(str) {
  return String(str || '')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#x27;/gi, "'");
}

/**
 * 1. BANNER PLAYER ORIGINAL VIPERION (Turquesa Bioluminescente + Safira + Ondas Sonoras da Segunda Chance!)
 */
async function gerarCardPlayNeonV33({ titulo = 'Música', canal = 'ViperBot Music', duracao = 'Completa', thumbnailUrl = null, plataforma = 'YOUTUBE' }) {
  const titLimpo = decodificarEntidadesHtml(titulo).trim().slice(0, 66);
  const canalLimpo = decodificarEntidadesHtml(canal).trim().slice(0, 34);
  await prepararEmojisTexto(titLimpo, canalLimpo);

  const w = 1000, h = 380;
  const thUri = await urlToDataUri(thumbnailUrl);

  const l1 = titLimpo.slice(0, 32);
  const l2 = titLimpo.length > 32 ? titLimpo.slice(32, 64) : '';

  const thPart = thUri
    ? `<image href="${thUri}" x="56" y="76" width="228" height="228" preserveAspectRatio="xMidYMid slice" clip-path="url(#vpPlayTh)" />`
    : `<rect x="56" y="76" width="228" height="228" rx="24" fill="#0b2938" /><text x="170" y="214" text-anchor="middle" fill="#48f5c7" font-family="${FONT_CLEAN}" font-size="88">♪</text>`;

  // Decorative musical equalizer waveform bars in the background
  const eqHeights = [18, 34, 52, 26, 60, 44, 22, 48, 38, 56, 28, 42, 62, 30, 20, 46, 36, 50, 24, 38, 18];
  const eqSvg = eqHeights.map((eh, i) =>
    `<rect x="${326 + i * 28}" y="${294 - eh}" width="12" height="${eh}" rx="6" fill="#48f5c7" fill-opacity="0.16" />`
  ).join('');

  const platCor = /TIKTOK/i.test(plataforma) ? '#fe2c55' : (/YOUTUBE/i.test(plataforma) ? '#ef4444' : '#0ea5e9');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="vpPlayBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#031119" />
      <stop offset="50%" stop-color="#082436" />
      <stop offset="100%" stop-color="#0f102b" />
    </linearGradient>
    <linearGradient id="vpWaveGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#48f5c7" />
      <stop offset="50%" stop-color="#38bdf8" />
      <stop offset="100%" stop-color="#a855f7" />
    </linearGradient>
    <pattern id="vpGrid" width="36" height="36" patternUnits="userSpaceOnUse">
      <path d="M 36 0 L 0 0 0 36" fill="none" stroke="#48f5c7" stroke-opacity="0.04" stroke-width="1" />
    </pattern>
    <clipPath id="vpPlayTh"><rect x="56" y="76" width="228" height="228" rx="24" /></clipPath>
  </defs>

  <rect width="${w}" height="${h}" fill="url(#vpPlayBg)" />
  <rect width="${w}" height="${h}" fill="url(#vpGrid)" />
  <circle cx="890" cy="70" r="160" fill="#48f5c7" fill-opacity="0.12" />
  <circle cx="140" cy="340" r="140" fill="#38bdf8" fill-opacity="0.11" />

  <!-- Signature Viperion Outer Frame -->
  <rect x="18" y="18" width="${w - 36}" height="${h - 36}" rx="28" fill="#030b12" fill-opacity="0.62" stroke="url(#vpWaveGrad)" stroke-width="3.5" />
  <line x1="56" y1="50" x2="944" y2="50" stroke="#48f5c7" stroke-opacity="0.22" stroke-width="1.2" />

  <text x="56" y="42" fill="#48f5c7" font-family="${FONT_CLEAN}" font-size="14" font-weight="bold">∞  VIPERBOT SOUNDWAVE  •  MELODIA EM ALTA DEFINIÇÃO</text>
  <text x="944" y="42" text-anchor="end" fill="#38bdf8" font-family="${FONT_CLEAN}" font-size="14" font-weight="bold">♪ SECOND CHANCE PLAYER</text>

  <!-- Vinyl Disc Peeking Behind Cover + Album Cover -->
  <circle cx="246" cy="190" r="98" fill="#090d16" stroke="#48f5c7" stroke-opacity="0.4" stroke-width="3" />
  <circle cx="246" cy="190" r="34" fill="#0d3b4c" stroke="#48f5c7" stroke-width="2" />
  <circle cx="246" cy="190" r="10" fill="#030b12" />
  ${thPart}
  <rect x="56" y="76" width="228" height="228" rx="24" fill="none" stroke="#48f5c7" stroke-width="3.5" />

  <!-- Equalizer Backdrop -->
  ${eqSvg}

  <!-- Title & Artist -->
  ${renderLinhaColoridaSvg({ texto: l1, x: 328, y: 112, fontSize: 33, fill: '#ffffff', fontWeight: 'bold' }).svg}
  ${l2 ? renderLinhaColoridaSvg({ texto: l2, x: 328, y: 150, fontSize: 28, fill: '#bae6fd', fontWeight: 'bold' }).svg : ''}
  ${renderLinhaColoridaSvg({ texto: `🎸 ${canalLimpo}`, x: 328, y: l2 ? 196 : 170, fontSize: 23, fill: '#48f5c7', fontWeight: 'bold' }).svg}

  <!-- Platform & Duration Pills -->
  <rect x="328" y="218" width="178" height="40" rx="20" fill="${platCor}" />
  <text x="417" y="244" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="18" font-weight="bold">▶ ${escRich(plataforma.slice(0, 10))}</text>

  <rect x="520" y="218" width="210" height="40" rx="20" fill="#0b2230" stroke="#48f5c7" stroke-opacity="0.55" stroke-width="1.6" />
  <text x="625" y="244" text-anchor="middle" fill="#e2e8f0" font-family="${FONT_CLEAN}" font-size="18" font-weight="bold">⏱ ${escRich(String(duracao || 'Completa'))}</text>

  <!-- Glowing Turquoise Progress Bar -->
  <rect x="328" y="294" width="608" height="10" rx="5" fill="#0e2a3b" />
  <rect x="328" y="294" width="276" height="10" rx="5" fill="url(#vpWaveGrad)" />
  <circle cx="604" cy="299" r="11" fill="#48f5c7" stroke="#ffffff" stroke-width="2.5" />

  <text x="328" y="336" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="15">01:24</text>
  <text x="936" y="336" text-anchor="end" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="15">${escRich(String(duracao || 'HD'))}</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 2. CARD SCANNER CRISTAL VIPERION (100% Original — Turquesa/Safira/Violeta, foto circular + anel de energia + radar!)
 */
async function gerarCardScannerNeonV33({ titulo = 'NÍVEL DE CARISMA', pct = 85, avatarUrl = null, avatarBuf = null, nomeAlvo = '', subtitulo = 'VIPERBOT · RESSONÂNCIA ANALYTICS' }) {
  await prepararEmojisTexto(titulo, nomeAlvo);
  const w = 820, h = 620;
  const avUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const pClamped = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
  const barW = 640;
  const fillW = Math.max(20, Math.round((barW * pClamped) / 100));

  const avPart = avUri
    ? `<image href="${avUri}" x="292" y="136" width="236" height="236" preserveAspectRatio="xMidYMid slice" clip-path="url(#vpScAv)" />`
    : `<circle cx="410" cy="254" r="118" fill="#0b2938" /><text x="410" y="286" text-anchor="middle" fill="#48f5c7" font-family="${FONT_CLEAN}" font-size="84" font-weight="bold">${escRich((nomeAlvo[0] || 'V').toUpperCase())}</text>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="vpScBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#031119" />
      <stop offset="50%" stop-color="#092638" />
      <stop offset="100%" stop-color="#170b30" />
    </linearGradient>
    <linearGradient id="vpScBar" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#48f5c7" /><stop offset="50%" stop-color="#38bdf8" /><stop offset="100%" stop-color="#c084fc" />
    </linearGradient>
    <clipPath id="vpScAv"><circle cx="410" cy="254" r="118" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#vpScBg)" />
  ${getViperSunBgLayerSvg(w, h, 0.38, 0.52)}
  <circle cx="410" cy="254" r="185" fill="#48f5c7" fill-opacity="0.06" />
  <circle cx="410" cy="254" r="148" fill="none" stroke="#38bdf8" stroke-opacity="0.28" stroke-width="2" stroke-dasharray="14 8" />

  <rect x="20" y="20" width="${w - 40}" height="${h - 40}" rx="28" fill="#030b12" fill-opacity="0.52" stroke="url(#vpScBar)" stroke-width="4" />

  <text x="${w/2}" y="62" text-anchor="middle" fill="#48f5c7" font-family="${FONT_CLEAN}" font-size="15" font-weight="bold">∞  ${escRich(subtitulo)}  ∞</text>
  <text x="${w/2}" y="106" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="${fontSizeRichAuto(titulo, 38, 22, 24)}" font-weight="bold">${escRich(titulo.toUpperCase().slice(0, 28))}</text>

  ${avPart}
  <circle cx="410" cy="254" r="120" fill="none" stroke="url(#vpScBar)" stroke-width="6" />

  ${renderLinhaColoridaSvg({ texto: nomeAlvo.slice(0, 24), x: w/2, y: 422, fontSize: 26, fill: '#bae6fd', fontWeight: 'bold', anchor: 'middle' }).svg}
  <text x="${w/2}" y="502" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="74" font-weight="bold">${pClamped}%</text>

  <rect x="${(w - barW)/2}" y="534" width="${barW}" height="20" rx="10" fill="#0d2230" stroke="#48f5c7" stroke-opacity="0.35" />
  <rect x="${(w - barW)/2}" y="534" width="${fillW}" height="20" rx="10" fill="url(#vpScBar)" />
</svg>`;
  return svgToPng(svg);
}

module.exports = {
  decodificarEntidadesHtml,
  gerarCardPlayNeonV33,
  gerarCardScannerNeonV33
};
