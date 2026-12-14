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
 * 1. BANNER PLAYER NEON CYBERPUNK v34 (Fiel ao print 210995.jpg: dupla borda chanfrada pink neon, marcas diagonais ////, capa quadrada c/ anel pink, título itálico bold, canal, badge YOUTUBE vermelha, barra com botão luminoso!)
 */
async function gerarCardPlayNeonV33({ titulo = 'Música', canal = 'YouTube', duracao = 'Completa', thumbnailUrl = null, plataforma = 'YOUTUBE' }) {
  const titLimpo = decodificarEntidadesHtml(titulo).trim().slice(0, 68);
  const canalLimpo = decodificarEntidadesHtml(canal).trim().slice(0, 34);
  await prepararEmojisTexto(titLimpo, canalLimpo);

  const w = 980, h = 380;
  const thUri = await urlToDataUri(thumbnailUrl);

  const l1 = titLimpo.slice(0, 32);
  const l2 = titLimpo.length > 32 ? titLimpo.slice(32, 64) : '';

  const thPart = thUri
    ? `<image href="${thUri}" x="76" y="96" width="212" height="196" preserveAspectRatio="xMidYMid slice" clip-path="url(#plThClip)" />`
    : `<rect x="76" y="96" width="212" height="196" rx="18" fill="#1e1b4b" /><text x="182" y="216" text-anchor="middle" fill="#f472b6" font-family="${FONT_CLEAN}" font-size="82">♪</text>`;

  // Decorative cyberpunk hash marks (\\\\\\) on top-left & top-right
  const hashes = (startX) => Array.from({ length: 6 }, (_, i) =>
    `<line x1="${startX + i * 11}" y1="42" x2="${startX + i * 11 + 6}" y2="54" stroke="#ec4899" stroke-opacity="0.55" stroke-width="2" />`
  ).join('');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="plBg34" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#190316" />
      <stop offset="50%" stop-color="#2c0628" />
      <stop offset="100%" stop-color="#100319" />
    </linearGradient>
    <linearGradient id="plBar34" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#f43f5e" /><stop offset="100%" stop-color="#ec4899" />
    </linearGradient>
    <clipPath id="plThClip"><rect x="76" y="96" width="212" height="196" rx="16" /></clipPath>
  </defs>

  <rect width="${w}" height="${h}" fill="url(#plBg34)" />
  <circle cx="880" cy="80" r="150" fill="#ec4899" fill-opacity="0.16" />
  <circle cx="110" cy="310" r="120" fill="#a855f7" fill-opacity="0.14" />

  <!-- Outer Double Chamfered Pink Neon Frame -->
  <polygon points="58,22 922,22 958,58 958,322 922,358 58,358 22,322 22,58" fill="#0d020c" fill-opacity="0.72" stroke="#ff1e8e" stroke-width="4.5" />
  <polygon points="66,34 914,34 944,64 944,316 914,346 66,346 36,316 36,64" fill="none" stroke="#ff1e8e" stroke-opacity="0.32" stroke-width="1.6" />
  ${hashes(136)}
  ${hashes(772)}
  <rect x="86" y="45" width="7" height="5" fill="#ff1e8e" />
  <rect x="98" y="45" width="7" height="5" fill="#ff1e8e" />
  <rect x="876" y="45" width="7" height="5" fill="#ff1e8e" />
  <rect x="888" y="45" width="7" height="5" fill="#ff1e8e" />

  <!-- Left Album Cover inside Rounded Pink Frame -->
  <rect x="64" y="84" width="236" height="220" rx="28" fill="#180417" stroke="#ff1e8e" stroke-width="3.5" />
  ${thPart}

  <!-- Right Track Info -->
  ${renderLinhaColoridaSvg({ texto: l1, x: 344, y: 112, fontSize: 34, fill: '#ffffff', fontWeight: 'bold', fontStyle: 'italic' }).svg}
  ${l2 ? renderLinhaColoridaSvg({ texto: l2, x: 344, y: 152, fontSize: 30, fill: '#fce7f3', fontWeight: 'bold', fontStyle: 'italic' }).svg : ''}

  ${renderLinhaColoridaSvg({ texto: `👤 ${canalLimpo}`, x: 344, y: l2 ? 198 : 176, fontSize: 25, fill: '#ff2e93', fontWeight: 'bold', fontStyle: 'italic' }).svg}
  <line x1="344" y1="216" x2="906" y2="216" stroke="#ff1e8e" stroke-opacity="0.4" stroke-width="1.6" />

  <!-- Platform Pill + Duration -->
  <rect x="344" y="236" width="232" height="48" rx="14" fill="#21051e" stroke="#ff1e8e" stroke-width="2.5" />
  <rect x="362" y="248" width="28" height="24" rx="6" fill="#ff4500" />
  <polygon points="373,254 383,260 373,266" fill="#ffffff" />
  <text x="404" y="268" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="21" font-weight="bold" font-style="italic">${escRich(plataforma.slice(0, 12))}</text>

  <text x="606" y="268" fill="#f8fafc" font-family="${FONT_CLEAN}" font-size="21" font-style="italic">⏳ Duração: ${escRich(String(duracao || 'HD'))}</text>

  <!-- Glowing Pink Playback Slider -->
  <rect x="344" y="308" width="562" height="10" rx="5" fill="#3a1635" />
  <rect x="344" y="308" width="218" height="10" rx="5" fill="url(#plBar34)" />
  <circle cx="562" cy="313" r="12" fill="#ff1e8e" stroke="#ffffff" stroke-opacity="0.6" stroke-width="2" />

  <text x="906" y="339" text-anchor="end" fill="#ff2e93" font-family="${FONT_CLEAN}" font-size="14" font-weight="bold" font-style="italic">✦ VIPERBOT · DOWNLOAD OFICIAL</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 2. CARD SCANNER / MEDIDOR NEON CYBERPUNK (Fiel ao print 210905.jpg!)
 */
async function gerarCardScannerNeonV33({ titulo = 'NÍVEL DE BONITO', pct = 85, avatarUrl = null, avatarBuf = null, nomeAlvo = '', subtitulo = 'VIPERBOT / FUN ANALYTICS' }) {
  await prepararEmojisTexto(titulo, nomeAlvo);
  const w = 780, h = 680;
  const avUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const pClamped = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
  const barW = 590;
  const fillW = Math.max(18, Math.round((barW * pClamped) / 100));

  const avPart = avUri
    ? `<image href="${avUri}" x="78" y="160" width="624" height="296" preserveAspectRatio="xMidYMid slice" clip-path="url(#scPhoto)" />`
    : `<rect x="78" y="160" width="624" height="296" rx="22" fill="#1f0820" />
       <text x="${w/2}" y="330" text-anchor="middle" fill="#f472b6" font-family="${FONT_CLEAN}" font-size="64" font-weight="bold">${escRich((nomeAlvo || 'VIP').slice(0, 14).toUpperCase())}</text>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="scBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#140311" />
      <stop offset="50%" stop-color="#22051d" />
      <stop offset="100%" stop-color="#0d0313" />
    </linearGradient>
    <linearGradient id="scBar" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#facc15" /><stop offset="100%" stop-color="#f97316" />
    </linearGradient>
    <clipPath id="scPhoto"><rect x="78" y="160" width="624" height="296" rx="22" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#scBg)" />

  <polygon points="56,22 724,22 758,56 758,624 724,658 56,658 22,624 22,56" fill="#0d020c" fill-opacity="0.65" stroke="#ec4899" stroke-width="5" />
  <polygon points="66,36 714,36 742,64 742,616 714,644 66,644 38,616 38,64" fill="none" stroke="#f472b6" stroke-opacity="0.3" stroke-width="1.5" />

  <text x="66" y="72" fill="#f472b6" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">${escRich(subtitulo)}</text>
  <text x="${w/2}" y="128" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="${fontSizeRichAuto(titulo, 42, 20, 26)}" font-weight="bold">${escRich(titulo.toUpperCase().slice(0, 28))}</text>

  ${avPart}
  <rect x="78" y="160" width="624" height="296" rx="22" fill="none" stroke="#ec4899" stroke-width="4" />

  <text x="${w/2}" y="502" text-anchor="middle" fill="#fbcfe8" font-family="${FONT_CLEAN}" font-size="19" font-weight="bold">RESULTADO DA ANÁLISE${nomeAlvo ? ` · ${escRich(nomeAlvo.slice(0, 18).toUpperCase())}` : ''}</text>
  <text x="${w/2}" y="582" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="78" font-weight="bold">${pClamped}%</text>

  <rect x="${(w - barW)/2}" y="610" width="${barW}" height="18" rx="9" fill="#2e1029" />
  <rect x="${(w - barW)/2}" y="610" width="${fillW}" height="18" rx="9" fill="url(#scBar)" />
</svg>`;
  return svgToPng(svg);
}

module.exports = {
  decodificarEntidadesHtml,
  gerarCardPlayNeonV33,
  gerarCardScannerNeonV33
};
