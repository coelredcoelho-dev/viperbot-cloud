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
 * 1. CARD PLAYER NEON CYBERPUNK (Fiel ao Screenshot_2026-12-14-16-55-09-949: Borda chanfrada rosa neon, capa esquerda, título limpo, canal, badge YOUTUBE vermelha!)
 */
async function gerarCardPlayNeonV33({ titulo = 'Música', canal = 'YouTube', duracao = 'Completa', thumbnailUrl = null, plataforma = 'YOUTUBE' }) {
  const titLimpo = decodificarEntidadesHtml(titulo).trim().slice(0, 68);
  const canalLimpo = decodificarEntidadesHtml(canal).trim().slice(0, 32);
  await prepararEmojisTexto(titLimpo, canalLimpo);

  const w = 960, h = 340;
  const thUri = await urlToDataUri(thumbnailUrl);

  const l1 = titLimpo.slice(0, 34);
  const l2 = titLimpo.length > 34 ? titLimpo.slice(34, 68) : '';

  const thPart = thUri
    ? `<image href="${thUri}" x="52" y="62" width="236" height="216" preserveAspectRatio="xMidYMid slice" clip-path="url(#plThClip)" />`
    : `<rect x="52" y="62" width="236" height="216" rx="18" fill="#1e1b4b" /><text x="170" y="190" text-anchor="middle" fill="#f472b6" font-family="${FONT_CLEAN}" font-size="82">♪</text>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="plBg33" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#170414" />
      <stop offset="50%" stop-color="#280723" />
      <stop offset="100%" stop-color="#0f0419" />
    </linearGradient>
    <linearGradient id="plBar33" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#ec4899" /><stop offset="100%" stop-color="#f43f5e" />
    </linearGradient>
    <clipPath id="plThClip"><rect x="52" y="62" width="236" height="216" rx="18" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#plBg33)" />
  <circle cx="860" cy="70" r="140" fill="#ec4899" fill-opacity="0.16" />
  <circle cx="120" cy="290" r="110" fill="#a855f7" fill-opacity="0.14" />

  <!-- Chamfered Cyberpunk Neon Frame -->
  <polygon points="48,18 912,18 942,48 942,292 912,322 48,322 18,292 18,48" fill="#09030c" fill-opacity="0.72" stroke="#ec4899" stroke-width="4" />
  <polygon points="56,30 904,30 928,54 928,286 904,310 56,310 32,286 32,54" fill="none" stroke="#f472b6" stroke-opacity="0.35" stroke-width="1.5" />

  ${thPart}
  <rect x="52" y="62" width="236" height="216" rx="18" fill="none" stroke="#ec4899" stroke-width="3" />

  ${renderLinhaColoridaSvg({ texto: l1, x: 320, y: 110, fontSize: 30, fill: '#ffffff', fontWeight: 'bold' }).svg}
  ${l2 ? renderLinhaColoridaSvg({ texto: l2, x: 320, y: 148, fontSize: 28, fill: '#fbcfe8', fontWeight: 'bold' }).svg : ''}

  ${renderLinhaColoridaSvg({ texto: `👤 ${canalLimpo}`, x: 320, y: l2 ? 194 : 168, fontSize: 22, fill: '#f472b6', fontWeight: 'bold' }).svg}

  <!-- Red YOUTUBE badge + Duration -->
  <rect x="320" y="218" width="170" height="42" rx="10" fill="#dc2626" />
  <text x="405" y="246" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="20" font-weight="bold">▶ ${escRich(plataforma.slice(0, 10))}</text>

  <rect x="506" y="218" width="220" height="42" rx="10" fill="#1e1b2e" stroke="#ec4899" stroke-opacity="0.5" />
  <text x="616" y="246" text-anchor="middle" fill="#f8fafc" font-family="${FONT_CLEAN}" font-size="19" font-weight="bold">⏱ ${escRich(String(duracao || 'HD'))}</text>

  <!-- Mini Progress Line -->
  <rect x="320" y="280" width="560" height="6" rx="3" fill="#3f1d38" />
  <rect x="320" y="280" width="320" height="6" rx="3" fill="url(#plBar33)" />
  <text x="900" y="302" text-anchor="end" fill="#f472b6" font-family="${FONT_CLEAN}" font-size="14" font-weight="bold">★ VIPERBOT · AUDIO HD</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 2. CARD SCANNER / MEDIDOR NEON CYBERPUNK (Fiel ao print 210904.jpg: Moldura rosa neon chanfrada, foto no centro, RESULTADO DA ANÁLISE, % gigante e barra dourada!)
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

  <!-- Outer Chamfered Neon Border -->
  <polygon points="56,22 724,22 758,56 758,624 724,658 56,658 22,624 22,56" fill="#0d020c" fill-opacity="0.65" stroke="#ec4899" stroke-width="5" />
  <polygon points="66,36 714,36 742,64 742,616 714,644 66,644 38,616 38,64" fill="none" stroke="#f472b6" stroke-opacity="0.3" stroke-width="1.5" />

  <text x="66" y="72" fill="#f472b6" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">${escRich(subtitulo)}</text>
  <text x="${w/2}" y="128" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="${fontSizeRichAuto(titulo, 42, 20, 26)}" font-weight="bold">${escRich(titulo.toUpperCase().slice(0, 28))}</text>

  ${avPart}
  <rect x="78" y="160" width="624" height="296" rx="22" fill="none" stroke="#ec4899" stroke-width="4" />

  <text x="${w/2}" y="502" text-anchor="middle" fill="#fbcfe8" font-family="${FONT_CLEAN}" font-size="19" font-weight="bold">RESULTADO DA ANÁLISE${nomeAlvo ? ` · ${escRich(nomeAlvo.slice(0, 18).toUpperCase())}` : ''}</text>
  <text x="${w/2}" y="582" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="78" font-weight="bold">${pClamped}%</text>

  <!-- Neon Bar -->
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
