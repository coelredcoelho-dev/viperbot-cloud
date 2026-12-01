const { esc, sanitizarTextoSvg, svgToPng, bufferToDataUri, urlToDataUri } = require('./graphics');

function quebrarLinhas(texto, maxChars = 44, maxLinhas = 6) {
  const limpo = sanitizarTextoSvg(texto, '');
  const paragrafos = limpo.split(/\r?\n/);
  const linhas = [];
  for (const par of paragrafos) {
    const words = par.trim().split(/\s+/).filter(Boolean);
    if (!words.length) {
      if (linhas.length < maxLinhas) linhas.push('');
      continue;
    }
    let cur = '';
    for (const w of words) {
      if ((cur + ' ' + w).trim().length > maxChars) {
        if (cur) linhas.push(cur.trim());
        cur = w;
        if (linhas.length >= maxLinhas) break;
      } else {
        cur = (cur + ' ' + w).trim();
      }
    }
    if (cur && linhas.length < maxLinhas) linhas.push(cur.trim());
    if (linhas.length >= maxLinhas) break;
  }
  return linhas.slice(0, maxLinhas);
}

function destacarMencoesSvg(linha, corNormal = '#e7e9ea', corDestaque = '#1d9bf0') {
  const tokens = linha.split(/(\s+)/);
  return tokens.map(tk => {
    const safe = esc(tk);
    if (/^[@#][\w._-]+/.test(tk.trim())) {
      return `<tspan fill="${corDestaque}">${safe}</tspan>`;
    }
    return `<tspan fill="${corNormal}">${safe}</tspan>`;
  }).join('');
}

function randFmt(min, max, sufixo = '') {
  const n = Math.floor(Math.random() * (max - min + 1)) + min;
  return sufixo ? `${n}${sufixo}` : n.toLocaleString('en-US');
}

function dataHoraTweet() {
  const d = new Date();
  const h = d.getHours();
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  const min = String(d.getMinutes()).padStart(2, '0');
  const meses = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${h12}:${min} ${ampm} · ${meses[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

/**
 * 1. PRINT REALISTA DO X / TWITTER (DARK MODE - IGUAL AO ANEXO 1!)
 */
async function gerarPrintTweet({
  nome = 'Luka Couffaine',
  user = '@luka.melodia',
  texto = 'Noite safira em Paris...',
  avatarBuffer = null,
  avatarUrl = null,
  fotoBuffer = null,
  verificado = true,
  views = '',
  replies = '',
  retweets = '',
  likes = '',
  bookmarks = ''
}) {
  const w = 720;
  const linhas = quebrarLinhas(texto, 38, 7);
  const temFoto = Boolean(fotoBuffer && Buffer.isBuffer(fotoBuffer));
  const fotoUri = temFoto ? bufferToDataUri(fotoBuffer) : null;

  let avUri = avatarBuffer ? bufferToDataUri(avatarBuffer) : null;
  if (!avUri && avatarUrl) avUri = await urlToDataUri(avatarUrl);

  const nomeLimpo = sanitizarTextoSvg(nome, 'Portador').slice(0, 26);
  const handleLimpo = sanitizarTextoSvg(user.startsWith('@') ? user : `@${user}`, '@yanghouse').slice(0, 28);
  const inicial = esc((nomeLimpo[0] || 'U').toUpperCase());

  const textoStartY = 148;
  const lineHeight = 36;
  const textoHeight = Math.max(1, linhas.length) * lineHeight;
  const fotoY = textoStartY + textoHeight + 10;
  const fotoH = fotoUri ? 420 : 0;
  const metaY = fotoUri ? (fotoY + fotoH + 46) : (textoStartY + textoHeight + 36);
  const barY = metaY + 46;
  const h = barY + 48;

  const viewsTxt = views || `${randFmt(12, 180)}K Views`;
  const repTxt = replies || String(randFmt(45, 980));
  const rtTxt = retweets || String(randFmt(120, 950));
  const lkTxt = likes || `${randFmt(2, 48)}K`;
  const bkTxt = bookmarks || String(randFmt(18, 280));

  // Posição do selo azul verificado logo após o nome
  const badgeX = 114 + Math.min(nomeLimpo.length * 14.2, 370);

  const textoSvg = linhas.map((ln, idx) =>
    `<text x="34" y="${textoStartY + idx * lineHeight}" font-family="DejaVu Sans, sans-serif" font-size="27" font-weight="400">${destacarMencoesSvg(ln, '#f1f5f9', '#1d9bf0')}</text>`
  ).join('\n  ');

  const avatarPart = avUri
    ? `<image href="${avUri}" x="32" y="28" width="68" height="68" preserveAspectRatio="xMidYMid slice" clip-path="url(#xAvClip)" />`
    : `<circle cx="66" cy="62" r="34" fill="#1e3a8a" />
       <text x="66" y="74" text-anchor="middle" fill="#e0f2fe" font-family="DejaVu Sans, sans-serif" font-size="30" font-weight="bold">${inicial}</text>`;

  const fotoPart = fotoUri
    ? `<image href="${fotoUri}" x="32" y="${fotoY}" width="656" height="${fotoH}" preserveAspectRatio="xMidYMid slice" clip-path="url(#xImgClip)" />
       <rect x="32" y="${fotoY}" width="656" height="${fotoH}" rx="20" ry="20" fill="none" stroke="#2f3336" stroke-width="1.5" />`
    : '';

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <clipPath id="xAvClip"><circle cx="66" cy="62" r="34" /></clipPath>
    <clipPath id="xImgClip"><rect x="32" y="${fotoY}" width="656" height="${fotoH}" rx="20" ry="20" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="#000000" />
  ${avatarPart}
  <text x="114" y="57" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="24" font-weight="bold">${esc(nomeLimpo)}</text>
  ${verificado ? `<g transform="translate(${badgeX}, 37)">
    <circle cx="11" cy="11" r="11" fill="#1d9bf0" />
    <path d="M6.5 11.2 L9.7 14.4 L16 8" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
  </g>` : ''}
  <text x="114" y="88" fill="#71767b" font-family="DejaVu Sans, sans-serif" font-size="22">${esc(handleLimpo)}</text>

  <!-- Logo X no canto superior direito -->
  <g transform="translate(646, 36) scale(1.25)">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" fill="#e7e9ea"/>
  </g>

  ${textoSvg}
  ${fotoPart}

  <text x="34" y="${metaY}" fill="#71767b" font-family="DejaVu Sans, sans-serif" font-size="21">${esc(dataHoraTweet())} · <tspan fill="#e7e9ea" font-weight="bold">${esc(viewsTxt.replace(' Views',''))}</tspan> Views</text>
  <line x1="32" y1="${metaY + 18}" x2="688" y2="${metaY + 18}" stroke="#2f3336" stroke-width="1.2" />

  <!-- Barra de Interações (Reply, Retweet, Like, Bookmark, Share) -->
  <g fill="none" stroke="#71767b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M44 ${barY + 2} a12 10 0 1 1 20 8 l2 6 l-7 -2 a12 10 0 0 1 -15 -12 z" />
    <path d="M196 ${barY - 2} h16 l-4 -4 m4 4 l-4 4 M212 ${barY + 10} h-16 l4 -4 m-4 4 l4 4" />
    <path d="M358 ${barY + 13} c-12 -8 -14 -17 -7 -21 c4 -2 7 1 7 3 c0 -2 3 -5 7 -3 c7 4 5 13 -7 21 z" />
    <path d="M512 ${barY - 6} h14 v21 l-7 -5 l-7 5 z" />
    <path d="M664 ${barY + 2} v-9 m-5 4 l5 -5 l5 5 M656 ${barY + 6} v7 h16 v-7" />
  </g>
  <text x="76" y="${barY + 11}" fill="#71767b" font-family="DejaVu Sans, sans-serif" font-size="20">${esc(repTxt)}</text>
  <text x="224" y="${barY + 11}" fill="#71767b" font-family="DejaVu Sans, sans-serif" font-size="20">${esc(rtTxt)}</text>
  <text x="378" y="${barY + 11}" fill="#71767b" font-family="DejaVu Sans, sans-serif" font-size="20">${esc(lkTxt)}</text>
  <text x="536" y="${barY + 11}" fill="#71767b" font-family="DejaVu Sans, sans-serif" font-size="20">${esc(bkTxt)}</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 2. PRINT REALISTA DO INSTAGRAM FEED (LIGHT MODE - IGUAL AO ANEXO 2!)
 */
async function gerarPrintInstagram({
  user = 'luka.melodia',
  local = 'Paris, França',
  legenda = 'Uma noite inesquecível em Paris!',
  avatarBuffer = null,
  avatarUrl = null,
  fotoBuffer = null,
  likes = ''
}) {
  const w = 720;
  const userLimpo = sanitizarTextoSvg(user.replace(/^@/, ''), 'yanghouse').slice(0, 28);
  const localLimpo = sanitizarTextoSvg(local, '').slice(0, 34);
  const inicial = esc((userLimpo[0] || 'U').toUpperCase());

  let avUri = avatarBuffer ? bufferToDataUri(avatarBuffer) : null;
  if (!avUri && avatarUrl) avUri = await urlToDataUri(avatarUrl);
  const fotoUri = fotoBuffer ? bufferToDataUri(fotoBuffer) : null;

  const linhasLeg = quebrarLinhas(`${userLimpo} ${legenda}`, 44, 5);
  const fotoY = 82;
  const fotoH = 620;
  const iconsY = fotoY + fotoH + 34;
  const likesY = iconsY + 46;
  const legStartY = likesY + 34;
  const h = legStartY + Math.max(1, linhasLeg.length) * 30 + 28;
  const likesTxt = likes || `${randFmt(18, 240)},${String(randFmt(100, 999))} likes`;

  const avatarPart = avUri
    ? `<image href="${avUri}" x="22" y="16" width="50" height="50" preserveAspectRatio="xMidYMid slice" clip-path="url(#igAvClip)" />`
    : `<circle cx="47" cy="41" r="25" fill="#1e3a8a" />
       <text x="47" y="50" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="22" font-weight="bold">${inicial}</text>`;

  const fotoPart = fotoUri
    ? `<image href="${fotoUri}" x="0" y="${fotoY}" width="${w}" height="${fotoH}" preserveAspectRatio="xMidYMid slice" />`
    : `<rect x="0" y="${fotoY}" width="${w}" height="${fotoH}" fill="url(#igFallback)" />
       <text x="360" y="${fotoY + 310}" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="30" font-weight="bold">YANG NET · INSTAGRAM RP</text>`;

  const legSvg = linhasLeg.map((ln, idx) => {
    if (idx === 0 && ln.startsWith(userLimpo)) {
      const resto = ln.slice(userLimpo.length);
      return `<text x="24" y="${legStartY}" fill="#111827" font-family="DejaVu Sans, sans-serif" font-size="22"><tspan font-weight="bold">${esc(userLimpo)}</tspan>${destacarMencoesSvg(resto, '#111827', '#00376b')}</text>`;
    }
    return `<text x="24" y="${legStartY + idx * 30}" font-family="DejaVu Sans, sans-serif" font-size="22">${destacarMencoesSvg(ln, '#111827', '#00376b')}</text>`;
  }).join('\n  ');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <clipPath id="igAvClip"><circle cx="47" cy="41" r="25" /></clipPath>
    <linearGradient id="igRing" x1="0%" y1="100%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#f59e0b" />
      <stop offset="50%" stop-color="#ec4899" />
      <stop offset="100%" stop-color="#7c3aed" />
    </linearGradient>
    <linearGradient id="igFallback" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0f172a" />
      <stop offset="100%" stop-color="#3b0764" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="#ffffff" />
  <circle cx="47" cy="41" r="28" fill="none" stroke="url(#igRing)" stroke-width="3" />
  ${avatarPart}
  <text x="88" y="${localLimpo ? 38 : 48}" fill="#111827" font-family="DejaVu Sans, sans-serif" font-size="22" font-weight="bold">${esc(userLimpo)}</text>
  ${localLimpo ? `<text x="88" y="61" fill="#4b5563" font-family="DejaVu Sans, sans-serif" font-size="16">${esc(localLimpo)}</text>` : ''}
  <!-- 3 pontinhos -->
  <circle cx="684" cy="31" r="3" fill="#111827" />
  <circle cx="684" cy="41" r="3" fill="#111827" />
  <circle cx="684" cy="51" r="3" fill="#111827" />

  ${fotoPart}

  <!-- Ícones Instagram (Coração, Comentário, Aviãozinho, Salvar) -->
  <g fill="none" stroke="#111827" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">
    <path d="M42 ${iconsY + 14} c-14 -10 -17 -20 -8 -25 c5 -3 8 1 8 4 c0 -3 3 -7 8 -4 c9 5 6 15 -8 25 z" />
    <path d="M102 ${iconsY - 12} a14 13 0 1 1 -10 22 l-8 3 l3 -8 a14 13 0 0 1 15 -17 z" />
    <path d="M150 ${iconsY - 10} l26 0 l-13 24 l-4 -12 z" />
    <path d="M668 ${iconsY - 11} h22 v27 l-11 -8 l-11 8 z" />
  </g>

  <text x="24" y="${likesY}" fill="#111827" font-family="DejaVu Sans, sans-serif" font-size="22" font-weight="bold">${esc(likesTxt)}</text>
  ${legSvg}
</svg>`;
  return svgToPng(svg);
}

/**
 * 3. PRINT REALISTA DE STORY 9:16 (INSTAGRAM STORY)
 */
async function gerarPrintStory({
  user = 'luka.melodia',
  texto = 'Noite safira em Paris...',
  avatarBuffer = null,
  avatarUrl = null,
  fotoBuffer = null
}) {
  const w = 640, h = 1040;
  const userLimpo = sanitizarTextoSvg(user.replace(/^@/, ''), 'yanghouse').slice(0, 26);
  let avUri = avatarBuffer ? bufferToDataUri(avatarBuffer) : null;
  if (!avUri && avatarUrl) avUri = await urlToDataUri(avatarUrl);
  const fotoUri = fotoBuffer ? bufferToDataUri(fotoBuffer) : null;
  const linhas = quebrarLinhas(texto, 28, 6);

  const bgPart = fotoUri
    ? `<image href="${fotoUri}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" />
       <rect width="${w}" height="${h}" fill="#050816" fill-opacity="0.32" />`
    : `<rect width="${w}" height="${h}" fill="url(#stBg)" />`;

  const avPart = avUri
    ? `<image href="${avUri}" x="28" y="48" width="52" height="52" preserveAspectRatio="xMidYMid slice" clip-path="url(#stAvClip)" />`
    : `<circle cx="54" cy="74" r="26" fill="#1e3a8a" />`;

  const boxH = Math.max(1, linhas.length) * 38 + 44;
  const boxY = Math.round((h - boxH) / 2);
  const txtSvg = linhas.map((ln, idx) =>
    `<text x="${w / 2}" y="${boxY + 46 + idx * 38}" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="28" font-weight="bold">${esc(ln)}</text>`
  ).join('\n  ');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="stBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#050a1e" />
      <stop offset="50%" stop-color="#1e1b4b" />
      <stop offset="100%" stop-color="#3b0764" />
    </linearGradient>
    <clipPath id="stAvClip"><circle cx="54" cy="74" r="26" /></clipPath>
  </defs>
  ${bgPart}
  <!-- Barra de progresso Story -->
  <rect x="20" y="22" width="600" height="5" rx="3" fill="#ffffff" fill-opacity="0.35" />
  <rect x="20" y="22" width="290" height="5" rx="3" fill="#ffffff" />
  ${avPart}
  <text x="94" y="72" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="22" font-weight="bold">${esc(userLimpo)}</text>
  <text x="94" y="96" fill="#cbd5e1" font-family="DejaVu Sans, sans-serif" font-size="16">agora ha pouco · Paris</text>

  <rect x="44" y="${boxY}" width="552" height="${boxH}" rx="22" fill="#000000" fill-opacity="0.58" stroke="#60a5fa" stroke-opacity="0.55" stroke-width="2" />
  ${txtSvg}

  <!-- Barra de resposta inferior -->
  <rect x="26" y="950" width="490" height="56" rx="28" fill="#000000" fill-opacity="0.45" stroke="#ffffff" stroke-opacity="0.65" stroke-width="2" />
  <text x="54" y="985" fill="#e2e8f0" font-family="DejaVu Sans, sans-serif" font-size="20">Enviar mensagem para ${esc(userLimpo)}...</text>
  <path d="M560 988 c-11 -8 -13 -16 -6 -20 c4 -2 6 1 6 3 c0 -2 2 -5 6 -3 c7 4 5 12 -6 20 z" fill="none" stroke="#ffffff" stroke-width="2.5" />
  <path d="M594 966 l22 0 l-11 20 l-3 -10 z" fill="none" stroke="#ffffff" stroke-width="2.5" />
</svg>`;
  return svgToPng(svg);
}

/**
 * 4. PRINT REALISTA DE DM / PV (MENSAGEM PRIVADA NO DIRECT)
 */
async function gerarPrintDM({
  de = '@luka.melodia',
  para = '@adrien.oficial',
  mensagem = 'Precisamos conversar sobre o baile agora.',
  resposta = '',
  avatarBuffer = null,
  avatarUrl = null
}) {
  const w = 720;
  let avUri = avatarBuffer ? bufferToDataUri(avatarBuffer) : null;
  if (!avUri && avatarUrl) avUri = await urlToDataUri(avatarUrl);
  const deLimpo = sanitizarTextoSvg(de, '@portador').slice(0, 26);
  const paraLimpo = sanitizarTextoSvg(para, '@destino').slice(0, 26);

  const l1 = quebrarLinhas(mensagem, 32, 5);
  const l2 = resposta ? quebrarLinhas(resposta, 32, 4) : [];

  const b1H = Math.max(1, l1.length) * 32 + 34;
  const b2Y = 140 + b1H + 26;
  const b2H = l2.length ? (l2.length * 32 + 34) : 0;
  const h = Math.max(360, (l2.length ? b2Y + b2H : 140 + b1H) + 86);

  const avPart = avUri
    ? `<image href="${avUri}" x="32" y="22" width="52" height="52" preserveAspectRatio="xMidYMid slice" clip-path="url(#dmAvClip)" />`
    : `<circle cx="58" cy="48" r="26" fill="#3b0764" />`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <clipPath id="dmAvClip"><circle cx="58" cy="48" r="26" /></clipPath>
    <linearGradient id="dmBubble" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#3b82f6" />
      <stop offset="100%" stop-color="#7c3aed" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="#090b12" />
  <rect width="${w}" height="94" fill="#111422" />
  <line x1="0" y1="94" x2="${w}" y2="94" stroke="#1f2937" stroke-width="1.5" />
  ${avPart}
  <text x="102" y="46" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="22" font-weight="bold">${esc(paraLimpo)}</text>
  <text x="102" y="72" fill="#60a5fa" font-family="DejaVu Sans, sans-serif" font-size="16">Ativo(a) agora · DM Privada (${esc(deLimpo)})</text>

  <!-- Balão enviado -->
  <rect x="148" y="132" width="540" height="${b1H}" rx="22" fill="url(#dmBubble)" />
  ${l1.map((ln, i) => `<text x="174" y="${168 + i * 32}" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="22">${esc(ln)}</text>`).join('')}

  ${l2.length ? `
  <rect x="32" y="${b2Y}" width="540" height="${b2H}" rx="22" fill="#1e2436" stroke="#334155" stroke-width="1.5" />
  ${l2.map((ln, i) => `<text x="58" y="${b2Y + 36 + i * 32}" fill="#f1f5f9" font-family="DejaVu Sans, sans-serif" font-size="22">${esc(ln)}</text>`).join('')}
  ` : ''}

  <text x="684" y="${h - 28}" text-anchor="end" fill="#64748b" font-family="DejaVu Sans, sans-serif" font-size="17">Visto agora · Yang Net Direct</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 5. PRINT REALISTA DE LIVE (TRANSMISSÃO AO VIVO)
 */
async function gerarPrintLive({
  user = 'ladyblog.paris',
  titulo = 'AO VIVO DO BAILE DE MASCARAS!',
  comentario = 'Gente olha quem acabou de passar pelos telhados!!',
  avatarBuffer = null,
  avatarUrl = null,
  fotoBuffer = null
}) {
  const w = 640, h = 960;
  const userLimpo = sanitizarTextoSvg(user.replace(/^@/, ''), 'paris.live').slice(0, 22);
  let avUri = avatarBuffer ? bufferToDataUri(avatarBuffer) : null;
  if (!avUri && avatarUrl) avUri = await urlToDataUri(avatarUrl);
  const fotoUri = fotoBuffer ? bufferToDataUri(fotoBuffer) : null;
  const viewers = `${randFmt(1, 28)},${randFmt(1, 9)}K`;
  const lTit = quebrarLinhas(titulo, 32, 2);
  const lCom = quebrarLinhas(comentario, 36, 3);

  const bgPart = fotoUri
    ? `<image href="${fotoUri}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" />
       <rect width="${w}" height="${h}" fill="#050814" fill-opacity="0.28" />`
    : `<rect width="${w}" height="${h}" fill="url(#lvBg)" />`;

  const avPart = avUri
    ? `<image href="${avUri}" x="24" y="28" width="52" height="52" preserveAspectRatio="xMidYMid slice" clip-path="url(#lvAvClip)" />`
    : `<circle cx="50" cy="54" r="26" fill="#7c3aed" />`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="lvBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#090d24" />
      <stop offset="100%" stop-color="#3b0764" />
    </linearGradient>
    <clipPath id="lvAvClip"><circle cx="50" cy="54" r="26" /></clipPath>
  </defs>
  ${bgPart}
  ${avPart}
  <text x="90" y="61" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="22" font-weight="bold">${esc(userLimpo)}</text>
  <rect x="404" y="34" width="110" height="36" rx="8" fill="#e11d48" />
  <text x="459" y="58" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="18" font-weight="bold">AO VIVO</text>
  <rect x="524" y="34" width="92" height="36" rx="8" fill="#000000" fill-opacity="0.55" />
  <text x="570" y="58" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="18" font-weight="bold">${esc(viewers)}</text>

  <rect x="24" y="710" width="592" height="218" rx="20" fill="#000000" fill-opacity="0.62" />
  ${lTit.map((ln, i) => `<text x="44" y="${748 + i * 28}" fill="#60a5fa" font-family="DejaVu Sans, sans-serif" font-size="20" font-weight="bold">${esc(ln)}</text>`).join('')}
  <text x="44" y="814" fill="#cbd5e1" font-family="DejaVu Sans, sans-serif" font-size="17" font-weight="bold">@fc.heroisparis:</text>
  ${lCom.map((ln, i) => `<text x="44" y="${844 + i * 26}" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="19">${esc(ln)}</text>`).join('')}
</svg>`;
  return svgToPng(svg);
}

/**
 * 6. PRINT DE PLANTÃO DE NOTÍCIAS (TVi PARIS / LADYBLOG)
 */
async function gerarPrintNoticia({
  portal = 'TVi PARIS · PLANTAO AO VIVO',
  manchete = 'MOVIMENTACAO MISTERIOSA NO CENTRO DE PARIS!',
  texto = 'Testemunhas relatam brilho azul-safira e possivel acao de Chrysalis perto do Grande Salao.',
  fotoBuffer = null
}) {
  const w = 900, h = 520;
  const fotoUri = fotoBuffer ? bufferToDataUri(fotoBuffer) : null;
  const lMan = quebrarLinhas(manchete.toUpperCase(), 38, 2);
  const lTxt = quebrarLinhas(texto, 56, 3);

  const bgPart = fotoUri
    ? `<image href="${fotoUri}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" />
       <rect width="${w}" height="${h}" fill="#050816" fill-opacity="0.45" />`
    : `<rect width="${w}" height="${h}" fill="url(#nwBg)" />`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="nwBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#050a1e" />
      <stop offset="50%" stop-color="#1e1b4b" />
      <stop offset="100%" stop-color="#3b0764" />
    </linearGradient>
  </defs>
  ${bgPart}
  <rect x="28" y="28" width="380" height="44" rx="10" fill="#dc2626" />
  <text x="48" y="57" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="22" font-weight="bold">${esc(sanitizarTextoSvg(portal, 'TVi PARIS').slice(0, 28))}</text>

  <rect x="28" y="302" width="844" height="190" rx="16" fill="#090d1f" fill-opacity="0.88" stroke="#60a5fa" stroke-width="3" />
  ${lMan.map((ln, i) => `<text x="50" y="${346 + i * 34}" fill="#fde047" font-family="DejaVu Sans, sans-serif" font-size="27" font-weight="bold">${esc(ln)}</text>`).join('')}
  ${lTxt.map((ln, i) => `<text x="50" y="${418 + i * 26}" fill="#e2e8f0" font-family="DejaVu Sans, sans-serif" font-size="19">${esc(ln)}</text>`).join('')}
</svg>`;
  return svgToPng(svg);
}

module.exports = {
  gerarPrintTweet,
  gerarPrintInstagram,
  gerarPrintStory,
  gerarPrintDM,
  gerarPrintLive,
  gerarPrintNoticia
};
