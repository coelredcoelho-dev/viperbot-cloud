const { getViperSunBgLayerSvg } = require('./vipersunBgs');
const {
  escRich,
  fontSizeRichAuto,
  svgToPng,
  urlToDataUri
} = require('./graphics');
const {
  prepararEmojisTexto,
  renderLinhaColoridaSvg,
  FONT_CLEAN
} = require('./emojiEngine');
const { limparNickCard } = require('./cardsV40');

function hudCorners42(w, h, cor) {
  return `
    <path d="M 18 54 L 18 22 Q 18 18 22 18 L 54 18" fill="none" stroke="${cor}" stroke-width="4" stroke-linecap="round" />
    <path d="M ${w - 54} 18 L ${w - 22} 18 Q ${w - 18} 18 ${w - 18} 22 L ${w - 18} 54" fill="none" stroke="${cor}" stroke-width="4" stroke-linecap="round" />
    <path d="M 18 ${h - 54} L 18 ${h - 22} Q 18 ${h - 18} 22 ${h - 18} L 54 ${h - 18}" fill="none" stroke="${cor}" stroke-width="4" stroke-linecap="round" />
    <path d="M ${w - 54} ${h - 18} L ${w - 22} ${h - 18} Q ${w - 18} ${h - 18} ${w - 18} ${h - 22} L ${w - 18} ${h - 54}" fill="none" stroke="${cor}" stroke-width="4" stroke-linecap="round" />`;
}

function wrapClean42(text, maxChars = 48, maxLines = 4) {
  const words = String(text || '').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const out = [];
  let cur = '';
  for (const w of words) {
    const c = cur ? `${cur} ${w}` : w;
    if (c.length <= maxChars) cur = c;
    else { if (cur) out.push(cur); cur = w.slice(0, maxChars); }
    if (out.length >= maxLines) break;
  }
  if (cur && out.length < maxLines) out.push(cur);
  return out.length ? out : ['Partida concluída!'];
}

/**
 * 1. CARD DETALHADO PARA OS 100 NOVOS JOGOS (Paleta exclusiva por categoria + Placar + Avatar + Prêmio!)
 */
async function gerarCardJogoV42({
  titulo = 'JOGO ARCADE',
  categoria = 'ARCADE',
  jogador = 'Jogador',
  rival = '',
  resultado = 'VITÓRIA!',
  descricao = '',
  pontos = 100,
  golds = 150,
  pct = 85,
  venceu = true,
  avatarUrl = null,
  rivalAvatarUrl = null
}) {
  const pal = {
    ESPORTES:      { bg1: '#031910', bg2: '#073522', c1: '#4ade80', c2: '#38bdf8' },
    CARTAS:        { bg1: '#1a0413', bg2: '#330a26', c1: '#ff2e93', c2: '#facc15' },
    ARENA:         { bg1: '#18050b', bg2: '#2d0c19', c1: '#f43f5e', c2: '#fb923c' },
    SOBREVIVENCIA: { bg1: '#140c04', bg2: '#2b1808', c1: '#fb923c', c2: '#facc15' },
    PUZZLE:        { bg1: '#070a24', bg2: '#151745', c1: '#38bdf8', c2: '#c084fc' },
    VELOCIDADE:    { bg1: '#03111c', bg2: '#082a3f', c1: '#48f5c7', c2: '#38bdf8' }
  }[String(categoria || 'ARCADE').toUpperCase()] || { bg1: '#03101a', bg2: '#0b2438', c1: '#48f5c7', c2: '#a855f7' };

  const nome1 = limparNickCard(jogador, 'Jogador');
  const nome2 = rival ? limparNickCard(rival, 'Oponente') : '';
  const corRes = venceu ? '#4ade80' : '#f43f5e';
  const [av1, av2] = await Promise.all([urlToDataUri(avatarUrl), rivalAvatarUrl ? urlToDataUri(rivalAvatarUrl) : Promise.resolve(null)]);
  const linhas = wrapClean42(descricao, 50, 3);
  const w = 1040, h = 560;
  const pClamped = Math.max(5, Math.min(100, Math.round(Number(pct) || 50)));

  const av1Svg = av1
    ? `<image href="${av1}" x="68" y="138" width="184" height="184" preserveAspectRatio="xMidYMid slice" clip-path="url(#jg42A1)" />`
    : `<circle cx="160" cy="230" r="92" fill="#0b2436" /><text x="160" y="262" text-anchor="middle" fill="${pal.c1}" font-family="${FONT_CLEAN}" font-size="74" font-weight="bold">${escRich(nome1[0].toUpperCase())}</text>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="jgBg42" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${pal.bg1}" /><stop offset="55%" stop-color="${pal.bg2}" /><stop offset="100%" stop-color="#050814" />
    </linearGradient>
    <linearGradient id="jgBar42" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${pal.c1}" /><stop offset="100%" stop-color="${pal.c2}" />
    </linearGradient>
    <pattern id="jgGr42" width="34" height="34" patternUnits="userSpaceOnUse">
      <path d="M 34 0 L 0 0 0 34" fill="none" stroke="${pal.c1}" stroke-opacity="0.045" stroke-width="1" />
    </pattern>
    <clipPath id="jg42A1"><circle cx="160" cy="230" r="92" /></clipPath>
    <clipPath id="jg42A2"><circle cx="902" cy="186" r="46" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#jgBg42)" />
  ${getViperSunBgLayerSvg(w, h, 0.4, 0.5)}
  <rect width="${w}" height="${h}" fill="url(#jgGr42)" />
  <circle cx="940" cy="90" r="150" fill="${pal.c1}" fill-opacity="0.11" />
  <rect x="22" y="22" width="${w - 44}" height="${h - 44}" rx="28" fill="#030912" fill-opacity="0.65" stroke="url(#jgBar42)" stroke-width="3" />
  ${hudCorners42(w, h, pal.c1)}

  <!-- Left Player Card -->
  <rect x="44" y="48" width="234" height="464" rx="22" fill="#061420" stroke="${pal.c1}" stroke-opacity="0.4" stroke-width="1.8" />
  <rect x="64" y="66" width="194" height="32" rx="16" fill="url(#jgBar42)" />
  <text x="161" y="88" text-anchor="middle" fill="#04111a" font-family="${FONT_CLEAN}" font-size="14" font-weight="bold">★ ${escRich(String(categoria).toUpperCase().slice(0, 14))}</text>

  <circle cx="160" cy="230" r="100" fill="none" stroke="${pal.c1}" stroke-opacity="0.32" stroke-width="2" stroke-dasharray="10 6" />
  ${av1Svg}
  <circle cx="160" cy="230" r="94" fill="none" stroke="url(#jgBar42)" stroke-width="5" />

  <text x="161" y="366" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="${fontSizeRichAuto(nome1, 24, 14, 16)}" font-weight="bold">${escRich(nome1)}</text>
  <rect x="64" y="390" width="194" height="98" rx="16" fill="#030b14" stroke="${corRes}" stroke-opacity="0.55" />
  <text x="161" y="422" text-anchor="middle" fill="${corRes}" font-family="${FONT_CLEAN}" font-size="22" font-weight="bold">${escRich(resultado.slice(0, 14))}</text>
  <text x="161" y="454" text-anchor="middle" fill="#fde047" font-family="${FONT_CLEAN}" font-size="17" font-weight="bold">+${golds} Golds</text>
  <text x="161" y="478" text-anchor="middle" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="14">+${pontos} Pontos</text>

  <!-- Right Arena Info -->
  <text x="310" y="80" fill="${pal.c1}" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">◈ VIPERBOT ARCADE PRO  •  MODO INTERATIVO</text>
  <text x="310" y="130" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="${fontSizeRichAuto(titulo, 38, 22, 26)}" font-weight="bold">${escRich(titulo.toUpperCase().slice(0, 28))}</text>
  ${nome2 ? `
    <rect x="310" y="148" width="668" height="74" rx="16" fill="#071724" stroke="${pal.c2}" stroke-opacity="0.45" />
    <text x="332" y="192" fill="#e2e8f0" font-family="${FONT_CLEAN}" font-size="21" font-weight="bold">DESAFIO VS: <tspan fill="${pal.c2}">${escRich(nome2)}</tspan></text>
    ${av2 ? `<image href="${av2}" x="856" y="140" width="92" height="92" preserveAspectRatio="xMidYMid slice" clip-path="url(#jg42A2)" /><circle cx="902" cy="186" r="46" fill="none" stroke="${pal.c2}" stroke-width="3" />` : ''}
  ` : ''}

  <rect x="310" y="${nome2 ? 238 : 162}" width="668" height="${nome2 ? 156 : 232}" rx="18" fill="#061420" stroke="#ffffff" stroke-opacity="0.14" />
  <text x="334" y="${nome2 ? 270 : 198}" fill="${pal.c1}" font-family="${FONT_CLEAN}" font-size="14" font-weight="bold">✦ RELATÓRIO DA PARTIDA</text>
  ${linhas.map((l, i) => `<text x="334" y="${(nome2 ? 308 : 246) + i * 34}" fill="#f1f5f9" font-family="${FONT_CLEAN}" font-size="21" font-weight="bold">${escRich(l)}</text>`).join('')}

  <!-- Performance Bar -->
  <text x="310" y="432" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="14" font-weight="bold">DESEMPENHO NA RODADA</text>
  <text x="978" y="432" text-anchor="end" fill="${pal.c1}" font-family="${FONT_CLEAN}" font-size="18" font-weight="bold">${pClamped}%</text>
  <rect x="310" y="446" width="668" height="18" rx="9" fill="#0d1f30" />
  <rect x="310" y="446" width="${Math.max(24, Math.round(668 * pClamped / 100))}" height="18" rx="9" fill="url(#jgBar42)" />

  <text x="310" y="502" fill="#64748b" font-family="${FONT_CLEAN}" font-size="14">VIPERBOT v42  •  Veja seu total em !pontos e !rankjogos</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 2. CARD DETALHADO PARA AS 100 NOVAS BRINCADEIRAS DE GRUPO (Avatares reais dos membros + Nota/Veredito!)
 */
async function gerarCardBrincadeiraV42({
  titulo = 'BRINCADEIRA',
  subtitulo = 'INTERAÇÃO DO GRUPO',
  nome1 = 'Membro 1',
  nome2 = '',
  resultado = '',
  nota = '',
  av1Url = null,
  av2Url = null,
  cor1 = '#48f5c7',
  cor2 = '#f472b6'
}) {
  const n1 = limparNickCard(nome1, 'Membro');
  const n2 = nome2 ? limparNickCard(nome2, 'Membro') : '';
  const [u1, u2] = await Promise.all([urlToDataUri(av1Url), n2 ? urlToDataUri(av2Url) : Promise.resolve(null)]);
  const linhas = wrapClean42(resultado, 48, 3);
  const w = 1020, h = 520;

  const avBlock = n2
    ? `
      <clipPath id="br42A1"><circle cx="240" cy="202" r="88" /></clipPath>
      <clipPath id="br42A2"><circle cx="${w - 240}" cy="202" r="88" /></clipPath>
      ${u1 ? `<image href="${u1}" x="152" y="114" width="176" height="176" preserveAspectRatio="xMidYMid slice" clip-path="url(#br42A1)" />` : `<circle cx="240" cy="202" r="88" fill="#0b2436" /><text x="240" y="232" text-anchor="middle" fill="${cor1}" font-family="${FONT_CLEAN}" font-size="68" font-weight="bold">${escRich(n1[0].toUpperCase())}</text>`}
      <circle cx="240" cy="202" r="90" fill="none" stroke="${cor1}" stroke-width="5.5" />
      <text x="240" y="324" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="22" font-weight="bold">${escRich(n1)}</text>

      <text x="${w/2}" y="218" text-anchor="middle" fill="${cor2}" font-family="${FONT_CLEAN}" font-size="48" font-weight="bold">${escRich(nota || '×')}</text>

      ${u2 ? `<image href="${u2}" x="${w - 328}" y="114" width="176" height="176" preserveAspectRatio="xMidYMid slice" clip-path="url(#br42A2)" />` : `<circle cx="${w - 240}" cy="202" r="88" fill="#1e1033" /><text x="${w - 240}" y="232" text-anchor="middle" fill="${cor2}" font-family="${FONT_CLEAN}" font-size="68" font-weight="bold">${escRich(n2[0].toUpperCase())}</text>`}
      <circle cx="${w - 240}" cy="202" r="90" fill="none" stroke="${cor2}" stroke-width="5.5" />
      <text x="${w - 240}" y="324" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="22" font-weight="bold">${escRich(n2)}</text>`
    : `
      <clipPath id="br42A1"><circle cx="${w/2}" cy="196" r="88" /></clipPath>
      ${u1 ? `<image href="${u1}" x="${w/2 - 88}" y="108" width="176" height="176" preserveAspectRatio="xMidYMid slice" clip-path="url(#br42A1)" />` : `<circle cx="${w/2}" cy="196" r="88" fill="#0b2436" /><text x="${w/2}" y="226" text-anchor="middle" fill="${cor1}" font-family="${FONT_CLEAN}" font-size="68" font-weight="bold">${escRich(n1[0].toUpperCase())}</text>`}
      <circle cx="${w/2}" cy="196" r="90" fill="none" stroke="url(#brBar42)" stroke-width="5.5" />
      <text x="${w/2}" y="320" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="25" font-weight="bold">${escRich(n1)}${nota ? `  •  ${escRich(nota)}` : ''}</text>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="brBg42" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#050816" /><stop offset="50%" stop-color="#150a29" /><stop offset="100%" stop-color="#061d2e" />
    </linearGradient>
    <linearGradient id="brBar42" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${cor1}" /><stop offset="100%" stop-color="${cor2}" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#brBg42)" />
  ${getViperSunBgLayerSvg(w, h, 0.42, 0.48)}
  <rect x="20" y="20" width="${w - 40}" height="${h - 40}" rx="28" fill="#040812" fill-opacity="0.62" stroke="url(#brBar42)" stroke-width="3" />
  ${hudCorners42(w, h, cor1)}

  <text x="${w/2}" y="58" text-anchor="middle" fill="${cor1}" font-family="${FONT_CLEAN}" font-size="14" font-weight="bold">★ ${escRich(subtitulo.toUpperCase())} ★</text>
  <text x="${w/2}" y="96" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="${fontSizeRichAuto(titulo, 34, 22, 24)}" font-weight="bold">${escRich(titulo.toUpperCase().slice(0, 32))}</text>

  ${avBlock}

  <rect x="52" y="346" width="${w - 104}" height="126" rx="20" fill="#071523" stroke="${cor1}" stroke-opacity="0.45" />
  ${linhas.map((l, i) => `<text x="${w/2}" y="${388 + i * 32}" text-anchor="middle" fill="#f8fafc" font-family="${FONT_CLEAN}" font-size="21" font-weight="bold">${escRich(l)}</text>`).join('')}
</svg>`;
  return svgToPng(svg);
}

module.exports = {
  gerarCardJogoV42,
  gerarCardBrincadeiraV42
};
