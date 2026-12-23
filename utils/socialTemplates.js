const { esc, escRich, normalizarTextoSvg, svgToPng, bufferToDataUri, urlToDataUri, fontSizeAuto } = require('./graphics');
const { getImageDimensions } = require('./imageDims');
const { prepararEmojisTexto, renderLinhaColoridaSvg, FONT_CLEAN } = require('./emojiEngine');

function wrapLines(text, maxChars = 36, maxLines = 5) {
  const clean = normalizarTextoSvg(text);
  const words = clean.split(' ').filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length <= maxChars) {
      cur = (cur + ' ' + w).trim();
    } else {
      if (cur) lines.push(cur);
      cur = w.slice(0, maxChars);
      if (lines.length >= maxLines - 1) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  return lines.length ? lines : [''];
}

function fmtNum(n) {
  const num = Number(n);
  if (isNaN(num)) return String(n || '1.2K');
  if (num >= 1000000) return `${(num / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(num);
}

function verifiedBadgeSvg(x, y, size = 24) {
  const r = size / 2;
  return `
    <g transform="translate(${x}, ${y})">
      <circle cx="${r}" cy="${r}" r="${r}" fill="#1d9bf0" />
      <path d="M ${size*0.28} ${size*0.52} L ${size*0.44} ${size*0.68} L ${size*0.74} ${size*0.34}" fill="none" stroke="#ffffff" stroke-width="${Math.max(2, size*0.11)}" stroke-linecap="round" stroke-linejoin="round" />
    </g>`;
}

function avatarCircleSvg(uri, cx, cy, r, fallbackChar = 'U', clipId = 'avClip', bgColor = '#1e293b') {
  const ch = esc((normalizarTextoSvg(fallbackChar) || 'U')[0].toUpperCase());
  if (uri) {
    return `<image href="${uri}" x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})" />`;
  }
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${bgColor}" /><text x="${cx}" y="${cy + r * 0.36}" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="${Math.round(r * 0.9)}" font-weight="bold">${ch}</text>`;
}

/**
 * 1. PRINT REALISTA: DM DO X / TWITTER MODO ESCURO (Idêntico ao modelo anexado 1!)
 */
async function gerarPrintDMX({
  nome = 'Mamãe querida~',
  arroba = '@Tomoe.tsurugi.0',
  avatarBuf = null,
  avatarUrl = null,
  verificado = true,
  entrouEm = 'Novembro 2026',
  seguidores = '83K',
  mensagens = [
    { lado: 'esq', texto: 'Não quero você perto da minha filha sua infame!', hora: '13:00 PM' },
    { lado: 'dir', texto: 'Tarde demais', hora: '13:01 PM', visto: true }
  ]
}) {
  const w = 720, h = 1120;
  const avUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const nomeLimpo = normalizarTextoSvg(nome).slice(0, 22);
  const handleLimpo = '@' + normalizarTextoSvg(arroba).replace(/^@/, '').slice(0, 24);
  const badgeX = 218 + Math.min(280, nomeLimpo.length * 16.5);

  let yCur = 490;
  let bubblesSvg = '';
  for (const m of mensagens.slice(0, 6)) {
    const linhas = wrapLines(m.texto, 29, 4);
    const boxH = 38 + linhas.length * 36;
    const maxLineLen = Math.max(...linhas.map(l => l.length), 6);
    const boxW = Math.min(520, Math.max(190, maxLineLen * 16.5 + 56));
    const isDir = m.lado === 'dir';
    const horaStr = m.hora || (isDir ? '13:01 PM' : '13:00 PM');

    if (isDir) {
      const bx = w - 28 - boxW;
      bubblesSvg += `<text x="${w - 30}" y="${yCur}" text-anchor="end" fill="#71767b" font-family="DejaVu Sans, sans-serif" font-size="22">${esc(horaStr)}</text>`;
      yCur += 18;
      bubblesSvg += `<rect x="${bx}" y="${yCur}" width="${boxW}" height="${boxH}" rx="28" fill="#1d9bf0" />`;
      linhas.forEach((ln, idx) => {
        bubblesSvg += `<text x="${bx + 28}" y="${yCur + 44 + idx * 36}" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="27">${esc(ln)}</text>`;
      });
      yCur += boxH + 34;
      if (m.visto !== false) {
        bubblesSvg += `<text x="${w - 32}" y="${yCur}" text-anchor="end" fill="#71767b" font-family="DejaVu Sans, sans-serif" font-size="22">Seen</text>`;
        yCur += 36;
      }
    } else {
      const bx = 28;
      bubblesSvg += `<text x="${bx}" y="${yCur}" fill="#71767b" font-family="DejaVu Sans, sans-serif" font-size="22">${esc(horaStr)}</text>`;
      yCur += 18;
      bubblesSvg += `<rect x="${bx}" y="${yCur}" width="${boxW}" height="${boxH}" rx="28" fill="#202327" />`;
      linhas.forEach((ln, idx) => {
        bubblesSvg += `<text x="${bx + 28}" y="${yCur + 44 + idx * 36}" fill="#e7e9ea" font-family="DejaVu Sans, sans-serif" font-size="27">${esc(ln)}</text>`;
      });
      yCur += boxH + 46;
    }
  }

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <clipPath id="dmAvClip"><circle cx="152" cy="64" r="38" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="#000000" />

  <!-- Top Bar -->
  <circle cx="56" cy="64" r="32" fill="#0f1113" stroke="#2f3336" stroke-width="2" />
  <path d="M 62 50 L 48 64 L 62 78" fill="none" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" />

  ${avatarCircleSvg(avUri, 152, 64, 38, nomeLimpo, 'dmAvClip', '#27272a')}
  <text x="210" y="57" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="28" font-weight="bold">${esc(nomeLimpo)}</text>
  ${verificado ? verifiedBadgeSvg(badgeX, 34, 24) : ''}
  <text x="210" y="92" fill="#71767b" font-family="DejaVu Sans, sans-serif" font-size="23">${esc(handleLimpo)}</text>

  <!-- Phone & Video Icons -->
  <path d="M 594 52 C 594 52 600 46 605 51 L 610 56 C 612 58 611 61 609 63 L 606 66 C 609 71 614 76 619 79 L 622 76 C 624 74 627 73 629 75 L 634 80 C 639 85 633 91 633 91 C 625 96 610 89 600 79 C 590 69 586 58 594 52 Z" fill="#ffffff" transform="translate(-4, -8) scale(0.95)" />
  <rect x="652" y="50" width="28" height="22" rx="4" fill="#ffffff" />
  <polygon points="680,58 694,50 694,72 680,64" fill="#ffffff" />

  <!-- Profile Header -->
  <text x="${w/2}" y="220" text-anchor="middle" fill="#71767b" font-family="DejaVu Sans, sans-serif" font-size="28">Joined ${esc(entrouEm)}</text>
  <text x="${w/2}" y="276" text-anchor="middle" fill="#71767b" font-family="DejaVu Sans, sans-serif" font-size="28"><tspan fill="#ffffff" font-weight="bold">${esc(seguidores)}</tspan> Followers</text>

  <rect x="225" y="316" width="270" height="72" rx="36" fill="#16181c" stroke="#2f3336" stroke-width="2" />
  <text x="${w/2}" y="362" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="28" font-weight="bold">View Profile</text>

  <!-- Chat Bubbles -->
  ${bubblesSvg}

  <!-- Bottom Message Input -->
  <circle cx="56" cy="${h - 64}" r="36" fill="#16181c" stroke="#2f3336" stroke-width="2" />
  <path d="M 56 ${h - 76} L 56 ${h - 52} M 44 ${h - 64} L 68 ${h - 64}" stroke="#1d9bf0" stroke-width="3.5" stroke-linecap="round" />

  <rect x="112" y="${h - 102}" width="496" height="76" rx="38" fill="#16181c" stroke="#2f3336" stroke-width="2" />
  <text x="148" y="${h - 55}" fill="#71767b" font-family="DejaVu Sans, sans-serif" font-size="28">Message</text>

  <circle cx="664" cy="${h - 64}" r="36" fill="#16181c" stroke="#2f3336" stroke-width="2" />
  <rect x="657" y="${h - 80}" width="14" height="22" rx="7" fill="#1d9bf0" />
  <path d="M 650 ${h - 62} A 14 14 0 0 0 678 ${h - 62} M 664 ${h - 48} L 664 ${h - 42}" fill="none" stroke="#1d9bf0" stroke-width="3" stroke-linecap="round" />
</svg>`;
  return svgToPng(svg, { natal: false });
}

/**
 * 2. PRINT REALISTA: POST DO X / TWITTER MODO ESCURO (Idêntico ao modelo anexado 2!)
 */
async function gerarPrintTweetX({
  nome = 'Lila da rocinha',
  arroba = '@Lila.rossi.rs',
  texto = 'Surpresas que a vida nos da! Amoo @kyoko.tsurugi',
  avatarBuf = null,
  avatarUrl = null,
  fotoBuf = null,
  verificado = true,
  horaData = '12:53 PM · Dec 1, 2026',
  views = '99K',
  comentarios = '645',
  retweets = '500',
  curtidas = '14K',
  salvos = '59'
}) {
  const w = 780;
  const avUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const fotoUri = fotoBuf ? bufferToDataUri(fotoBuf) : null;

  const nomeLimpo = normalizarTextoSvg(nome).slice(0, 24);
  const handleLimpo = '@' + normalizarTextoSvg(arroba).replace(/^@/, '').slice(0, 26);
  const linhasTexto = wrapLines(texto, 34, 5);
  const textBlockH = linhasTexto.length * 44;
  const photoY = 165 + textBlockH + 14;
  let photoH = 0;
  if (fotoUri) {
    const dimsX = fotoBuf ? getImageDimensions(fotoBuf) : null;
    if (dimsX && dimsX.width > 0 && dimsX.height > 0) {
      photoH = Math.max(220, Math.min(980, Math.round(((w - 68) * dimsX.height) / dimsX.width)));
    } else {
      photoH = 440;
    }
  }
  const metaY = fotoUri ? (photoY + photoH + 54) : (photoY + 34);
  const h = metaY + 115;
  const badgeX = 132 + Math.min(340, nomeLimpo.length * 17.5);

  const textoSvg = linhasTexto.map((ln, idx) =>
    `<text x="36" y="${168 + idx * 44}" fill="#e7e9ea" font-family="DejaVu Sans, sans-serif" font-size="33">${esc(ln)}</text>`
  ).join('\n');

  const photoSvg = fotoUri ? `
    <clipPath id="twPhotoClip"><rect x="34" y="${photoY}" width="${w - 68}" height="${photoH}" rx="22" /></clipPath>
    <rect x="34" y="${photoY}" width="${w - 68}" height="${photoH}" rx="22" fill="#090c10" />
    <image href="${fotoUri}" x="34" y="${photoY}" width="${w - 68}" height="${photoH}" preserveAspectRatio="xMidYMid meet" clip-path="url(#twPhotoClip)" />
    <rect x="34" y="${photoY}" width="${w - 68}" height="${photoH}" rx="22" fill="none" stroke="#2f3336" stroke-width="1.5" />
  ` : '';

  const actY = metaY + 62;
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <clipPath id="twAvClip"><circle cx="72" cy="68" r="38" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="#000000" />

  ${avatarCircleSvg(avUri, 72, 68, 38, nomeLimpo, 'twAvClip', '#27272a')}
  <text x="126" y="60" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="29" font-weight="bold">${esc(nomeLimpo)}</text>
  ${verificado ? verifiedBadgeSvg(badgeX, 37, 25) : ''}
  <text x="126" y="96" fill="#71767b" font-family="DejaVu Sans, sans-serif" font-size="25">${esc(handleLimpo)}</text>

  <!-- Logo X top-right -->
  <text x="${w - 42}" y="76" text-anchor="end" fill="#e7e9ea" font-family="DejaVu Sans, sans-serif" font-size="42" font-weight="bold">X</text>

  <!-- Tweet text -->
  ${textoSvg}

  <!-- Embedded photo -->
  ${photoSvg}

  <!-- Metadata -->
  <text x="36" y="${metaY}" fill="#71767b" font-family="DejaVu Sans, sans-serif" font-size="25">${esc(horaData)}  ·  <tspan fill="#ffffff" font-weight="bold">${esc(views)}</tspan> Views</text>
  <line x1="36" y1="${metaY + 24}" x2="${w - 36}" y2="${metaY + 24}" stroke="#2f3336" stroke-width="1.5" />

  <!-- Bottom Action Bar -->
  <g stroke="#71767b" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <!-- Comment -->
    <path d="M 48 ${actY-10} C 48 ${actY-20} 68 ${actY-20} 68 ${actY-10} C 68 ${actY-2} 60 ${actY+2} 54 ${actY+2} L 46 ${actY+8} L 48 ${actY-2} Z" />
    <!-- Retweet -->
    <path d="M 205 ${actY-12} L 222 ${actY-12} L 222 ${actY+2} M 216 ${actY-18} L 222 ${actY-12} L 216 ${actY-6} M 228 ${actY+4} L 211 ${actY+4} L 211 ${actY-10} M 217 ${actY+10} L 211 ${actY+4} L 217 ${actY-2}" />
    <!-- Heart -->
    <path d="M 382 ${actY+6} C 382 ${actY+6} 368 ${actY-3} 368 ${actY-12} C 368 ${actY-18} 376 ${actY-20} 382 ${actY-13} C 388 ${actY-20} 396 ${actY-18} 396 ${actY-12} C 396 ${actY-3} 382 ${actY+6} 382 ${actY+6} Z" />
    <!-- Bookmark -->
    <path d="M 552 ${actY-16} L 570 ${actY-16} L 570 ${actY+8} L 561 ${actY+1} L 552 ${actY+8} Z" />
    <!-- Share -->
    <path d="M 718 ${actY-14} L 718 ${actY+2} M 711 ${actY-8} L 718 ${actY-15} L 725 ${actY-8} M 706 ${actY} L 706 ${actY+8} L 730 ${actY+8} L 730 ${actY}" />
  </g>
  <text x="80" y="${actY+2}" fill="#71767b" font-family="DejaVu Sans, sans-serif" font-size="23">${esc(comentarios)}</text>
  <text x="242" y="${actY+2}" fill="#71767b" font-family="DejaVu Sans, sans-serif" font-size="23">${esc(retweets)}</text>
  <text x="408" y="${actY+2}" fill="#71767b" font-family="DejaVu Sans, sans-serif" font-size="23">${esc(curtidas)}</text>
  <text x="582" y="${actY+2}" fill="#71767b" font-family="DejaVu Sans, sans-serif" font-size="23">${esc(salvos)}</text>
</svg>`;
  return svgToPng(svg, { natal: false });
}

/**
 * 3. PRINT REALISTA: POST DO INSTAGRAM MODO CLARO (Idêntico ao modelo anexado 3!)
 */
async function gerarPrintInstaPost({
  usuario = 'perfil.oficial',
  local = '',
  musica = '',
  legenda = '',
  curtidas = '142',
  comentariosCount = 0,
  curtidoPor = '',
  dataPost = '',
  repostadoPor = '',
  avatarBuf = null,
  avatarUrl = null,
  fotoBuf = null,
  fotoBuf2 = null,
  verificado = false,
  temaClaro = false
}) {
  await prepararEmojisTexto(usuario, local, musica, legenda, curtidoPor, repostadoPor);
  const w = 780;
  const bg = temaClaro ? '#ffffff' : '#000000';
  const fg = temaClaro ? '#111111' : '#f8fafc';
  const sub = temaClaro ? '#6b7280' : '#a1a1aa';
  const border = temaClaro ? '#e5e7eb' : '#1f1f23';
  const mentionCor = temaClaro ? '#00376b' : '#93c5fd';

  const avUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const fotoUri = fotoBuf ? bufferToDataUri(fotoBuf) : null;
  const fotoUri2 = fotoBuf2 ? bufferToDataUri(fotoBuf2) : null;

  const userLimpo = String(usuario || 'perfil.oficial').replace(/^@/, '').trim().slice(0, 30) || 'perfil.oficial';
  const subtitulo = musica
    ? `♪ ${String(musica).trim().slice(0, 42)}`
    : (local ? String(local).trim().slice(0, 42) : '');
  const dataFinal = dataPost || new Date().toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });

  // Top bar (`←  Posts` como no app real do Instagram!)
  const topBarH = 74;
  const headerH = 82;
  const photoY = topBarH + headerH;

  let photoH = 760;
  let photoPart = '';
  let photoDefs = '';
  let ehCarrossel = false;

  if (fotoUri && fotoUri2) {
    ehCarrossel = true;
    photoH = 560;
    const halfW = 387;
    photoDefs = `
      <clipPath id="igP1"><rect x="0" y="${photoY}" width="${halfW}" height="${photoH}" /></clipPath>
      <clipPath id="igP2"><rect x="${halfW + 6}" y="${photoY}" width="${halfW}" height="${photoH}" /></clipPath>`;
    photoPart = `
      <rect x="0" y="${photoY}" width="${w}" height="${photoH}" fill="#111113" />
      <image href="${fotoUri}" x="0" y="${photoY}" width="${halfW}" height="${photoH}" preserveAspectRatio="xMidYMid slice" clip-path="url(#igP1)" />
      <image href="${fotoUri2}" x="${halfW + 6}" y="${photoY}" width="${halfW}" height="${photoH}" preserveAspectRatio="xMidYMid slice" clip-path="url(#igP2)" />
      <rect x="${w - 86}" y="${photoY + 18}" width="64" height="34" rx="17" fill="#000000" fill-opacity="0.72" />
      <text x="${w - 54}" y="${photoY + 41}" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="18" font-weight="bold">1/2</text>`;
  } else if (fotoUri) {
    const dims = fotoBuf ? getImageDimensions(fotoBuf) : null;
    if (dims && dims.width > 0 && dims.height > 0) {
      const ratio = dims.height / dims.width;
      photoH = Math.max(420, Math.min(980, Math.round(w * ratio)));
    }
    photoDefs = `<clipPath id="igP1"><rect x="0" y="${photoY}" width="${w}" height="${photoH}" /></clipPath>`;
    photoPart = `<image href="${fotoUri}" x="0" y="${photoY}" width="${w}" height="${photoH}" preserveAspectRatio="xMidYMid slice" clip-path="url(#igP1)" />`;
  } else {
    photoH = 540;
    photoPart = `<rect x="0" y="${photoY}" width="${w}" height="${photoH}" fill="#18181b" />
       <text x="${w/2}" y="${photoY + photoH/2}" text-anchor="middle" fill="#71717a" font-family="${FONT_CLEAN}" font-size="28" font-weight="bold">INSTAGRAM · POST</text>`;
  }

  // Ícone de áudio no canto inferior direito da foto quando tiver música!
  const audioPillSvg = musica ? `
    <circle cx="${w - 38}" cy="${photoY + photoH - 36}" r="22" fill="#000000" fill-opacity="0.68" />
    <path d="M ${w - 46} ${photoY + photoH - 40} L ${w - 40} ${photoY + photoH - 40} L ${w - 34} ${photoY + photoH - 46} L ${w - 34} ${photoY + photoH - 26} L ${w - 40} ${photoY + photoH - 32} L ${w - 46} ${photoY + photoH - 32} Z" fill="#ffffff" />
  ` : '';

  const dotsY = ehCarrossel ? photoY + photoH + 22 : photoY + photoH;
  const dotsSvg = ehCarrossel ? `
    <circle cx="${w/2 - 12}" cy="${dotsY}" r="5" fill="#3b82f6" />
    <circle cx="${w/2 + 6}" cy="${dotsY}" r="4.5" fill="#52525b" />
  ` : '';

  const barY = dotsY + 44;
  const likedY = barY + 52;

  // Quebra legenda preservando quebras de linha!
  const capLinhas = [];
  const legStr = String(legenda || '').trim();
  if (legStr) {
    const rawCap = `${userLimpo}  ${legStr}`;
    for (const para of rawCap.replace(/\r/g, '').split('\n')) {
      const tr = para.trim();
      if (!tr) continue;
      const words = tr.split(/\s+/);
      let cur = '';
      for (const wd of words) {
        const cand = cur ? `${cur} ${wd}` : wd;
        if ([...cand].length <= 44) cur = cand;
        else { if (cur) capLinhas.push(cur); cur = wd; }
        if (capLinhas.length >= 14) break;
      }
      if (cur && capLinhas.length < 14) capLinhas.push(cur);
      if (capLinhas.length >= 14) break;
    }
  }

  const capY = likedY + 38;
  const dateY = capY + (capLinhas.length ? capLinhas.length * 32 + 12 : 4);
  const h = dateY + 34;

  const uRen = renderLinhaColoridaSvg({ texto: userLimpo, x: 92, y: topBarH + (subtitulo ? 34 : 46), fontSize: 23, fill: fg, fontWeight: 'bold' });
  const badgeSvg = verificado ? `
    <g transform="translate(${(92 + uRen.widthPx + 10).toFixed(1)}, ${topBarH + (subtitulo ? 14 : 26)})">
      <circle cx="11" cy="11" r="11" fill="#1d9bf0" />
      <path d="M 6 11.5 L 9.5 15 L 16 7.5" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
    </g>` : '';
  const subRen = subtitulo ? renderLinhaColoridaSvg({ texto: subtitulo, x: 92, y: topBarH + 62, fontSize: 18, fill: sub }) : { svg: '' };

  const capSvg = capLinhas.map((ln, idx) => {
    if (idx === 0) {
      const rest = ln.slice(userLimpo.length).trim();
      const un = renderLinhaColoridaSvg({ texto: userLimpo, x: 26, y: capY, fontSize: 22, fill: fg, fontWeight: 'bold' });
      const rs = rest ? renderLinhaColoridaSvg({ texto: rest, x: 26 + un.widthPx + 10, y: capY, fontSize: 22, fill: fg, highlightMentions: true, mentionColor: mentionCor }) : { svg: '' };
      return `${un.svg}${rs.svg}`;
    }
    return renderLinhaColoridaSvg({ texto: ln, x: 26, y: capY + idx * 32, fontSize: 22, fill: fg, highlightMentions: true, mentionColor: mentionCor }).svg;
  }).join('\n');

  const curtPorFinal = curtidoPor || 'amigos';

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <clipPath id="igAvClip"><circle cx="48" cy="${topBarH + 41}" r="24" /></clipPath>
    ${photoDefs}
  </defs>
  <rect width="${w}" height="${h}" fill="${bg}" />

  <!-- Top Navigation Bar (← Posts) -->
  <path d="M 48 37 L 28 37 M 38 27 L 28 37 L 38 47" fill="none" stroke="${fg}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" />
  <text x="86" y="47" fill="${fg}" font-family="${FONT_CLEAN}" font-size="28" font-weight="bold">${repostadoPor ? `Repost · @${escRich(repostadoPor.replace(/^@/, '').slice(0, 18))}` : 'Posts'}</text>
  <line x1="0" y1="${topBarH}" x2="${w}" y2="${topBarH}" stroke="${border}" stroke-width="1" />

  <!-- Post Author Header -->
  ${avatarCircleSvg(avUri, 48, topBarH + 41, 24, userLimpo, 'igAvClip', '#27272a')}
  ${uRen.svg}
  ${badgeSvg}
  ${subRen.svg}
  <circle cx="${w - 32}" cy="${topBarH + 31}" r="2.8" fill="${fg}" />
  <circle cx="${w - 32}" cy="${topBarH + 41}" r="2.8" fill="${fg}" />
  <circle cx="${w - 32}" cy="${topBarH + 51}" r="2.8" fill="${fg}" />

  <!-- Full-Width Photo -->
  ${photoPart}
  ${audioPillSvg}
  ${dotsSvg}

  <!-- Action Icons Bar (Dark Instagram Style: Red Heart + Count, Comment + Count, Share, Bookmark) -->
  <path d="M 44 ${barY+6} C 44 ${barY+6} 24 ${barY-6} 24 ${barY-17} C 24 ${barY-25} 34 ${barY-29} 44 ${barY-19} C 54 ${barY-29} 64 ${barY-25} 64 ${barY-17} C 64 ${barY-6} 44 ${barY+6} 44 ${barY+6} Z" fill="#ff3040" />
  <text x="74" y="${barY - 2}" fill="${fg}" font-family="${FONT_CLEAN}" font-size="22" font-weight="bold">${escRich(String(curtidas))}</text>

  <g stroke="${fg}" stroke-width="2.8" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="168" cy="${barY - 11}" r="16" />
    <path d="M 157 ${barY + 3} L 151 ${barY + 8} L 155 ${barY - 2}" fill="${bg}" />
    <polygon points="244,${barY - 25} 280,${barY - 25} 259,${barY + 5} 255,${barY - 10}" />
    <path d="M ${w - 54} ${barY - 25} L ${w - 26} ${barY - 25} L ${w - 26} ${barY + 7} L ${w - 40} ${barY - 5} L ${w - 54} ${barY + 7} Z" />
  </g>
  ${comentariosCount > 0 ? `<text x="194" y="${barY - 2}" fill="${fg}" font-family="${FONT_CLEAN}" font-size="22" font-weight="bold">${comentariosCount}</text>` : ''}

  <!-- Curtido por ... -->
  <circle cx="36" cy="${likedY - 8}" r="11" fill="#ec4899" stroke="${bg}" stroke-width="2" />
  <circle cx="52" cy="${likedY - 8}" r="11" fill="#6366f1" stroke="${bg}" stroke-width="2" />
  <circle cx="68" cy="${likedY - 8}" r="11" fill="#14b8a6" stroke="${bg}" stroke-width="2" />
  <text x="90" y="${likedY - 1}" fill="${fg}" font-family="${FONT_CLEAN}" font-size="20">Curtido por <tspan font-weight="bold">${escRich(curtPorFinal.slice(0, 22))}</tspan> e <tspan font-weight="bold">outras pessoas</tspan></text>

  <!-- Caption & Date -->
  ${capSvg}
  <text x="26" y="${dateY}" fill="${sub}" font-family="${FONT_CLEAN}" font-size="18">${escRich(dataFinal)}</text>
</svg>`;
  return svgToPng(svg, { natal: false });
}

/**
 * 4. PRINT REALISTA: STORY DO INSTAGRAM (9:16 com foto, local, legenda e barra!)
 */
async function gerarPrintInstaStory({
  usuario = 'usuario.oficial',
  local = '',
  musica = '',
  legenda = '',
  tempo = '1 h',
  verificado = false,
  avatarBuf = null,
  avatarUrl = null,
  fotoBuf = null
}) {
  await prepararEmojisTexto(usuario, local, musica, legenda);
  const w = 720, h = 1280;
  const avUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const fotoUri = fotoBuf ? bufferToDataUri(fotoBuf) : null;
  const userLimpo = String(usuario || 'usuario').replace(/^@/, '').trim().slice(0, 28);
  const subStory = musica ? `♪ ${musica.slice(0, 36)}` : (local ? `📍 ${local.slice(0, 32)}` : '');

  const legLinhas = [];
  if (legenda) {
    const words = String(legenda).trim().split(/\s+/);
    let cur = '';
    for (const wd of words) {
      const cand = cur ? `${cur} ${wd}` : wd;
      if ([...cand].length <= 20) cur = cand;
      else { if (cur) legLinhas.push(cur); cur = wd; }
      if (legLinhas.length >= 6) break;
    }
    if (cur && legLinhas.length < 6) legLinhas.push(cur);
  }

  const uRen = renderLinhaColoridaSvg({ texto: userLimpo, x: 102, y: 74, fontSize: 25, fill: '#ffffff', fontWeight: 'bold' });
  const xTempo = 102 + uRen.widthPx + (verificado ? 42 : 14);
  const badgeSvg = verificado ? `
    <g transform="translate(${(102 + uRen.widthPx + 10).toFixed(1)}, 53)">
      <circle cx="11" cy="11" r="11" fill="#1d9bf0" />
      <path d="M 6 11.5 L 9.5 15 L 16 7.5" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
    </g>` : '';

  const bgPart = fotoUri
    ? `<image href="${fotoUri}" x="0" y="0" width="${w}" height="${h - 118}" preserveAspectRatio="xMidYMid slice" clip-path="url(#stFrame)" />
       <rect x="0" y="0" width="${w}" height="210" fill="url(#stTopSh)" />`
    : `<rect x="0" y="0" width="${w}" height="${h - 118}" rx="20" fill="url(#stGrad)" />`;

  const overlayTxtSvg = legLinhas.length ? legLinhas.map((ln, idx) =>
    renderLinhaColoridaSvg({
      texto: ln,
      x: 44,
      y: 230 + idx * 62,
      fontSize: 50,
      fill: '#ffffff',
      fontWeight: 'bold'
    }).svg
  ).join('\n') : '';

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="stGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#1e1b4b" /><stop offset="50%" stop-color="#312e81" /><stop offset="100%" stop-color="#0f172a" />
    </linearGradient>
    <linearGradient id="stTopSh" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#000000" stop-opacity="0.65" /><stop offset="100%" stop-color="#000000" stop-opacity="0" />
    </linearGradient>
    <clipPath id="stFrame"><rect x="0" y="0" width="${w}" height="${h - 118}" rx="18" /></clipPath>
    <clipPath id="stAv"><circle cx="56" cy="76" r="28" /></clipPath>
    <filter id="stTxtSh" x="-10%" y="-10%" width="120%" height="120%">
      <feDropShadow dx="0" dy="3" stdDeviation="5" flood-color="#000000" flood-opacity="0.65" />
    </filter>
  </defs>
  <rect width="${w}" height="${h}" fill="#000000" />
  ${bgPart}

  <!-- Progress Bar -->
  <rect x="16" y="18" width="${w - 32}" height="4" rx="2" fill="#ffffff" fill-opacity="0.35" />
  <rect x="16" y="18" width="${Math.round((w - 32) * 0.65)}" height="4" rx="2" fill="#ffffff" />

  <!-- Top Header -->
  ${avatarCircleSvg(avUri, 56, 76, 28, userLimpo, 'stAv', '#27272a')}
  ${uRen.svg}
  ${badgeSvg}
  <text x="${xTempo.toFixed(1)}" y="74" fill="#d4d4d8" font-family="${FONT_CLEAN}" font-size="22">${escRich(tempo)}</text>
  ${subStory ? renderLinhaColoridaSvg({ texto: subStory, x: 102, y: 104, fontSize: 19, fill: '#f4f4f5' }).svg : ''}
  <circle cx="${w - 34}" cy="64" r="3" fill="#ffffff" />
  <circle cx="${w - 34}" cy="76" r="3" fill="#ffffff" />
  <circle cx="${w - 34}" cy="88" r="3" fill="#ffffff" />

  <!-- Bold Story Text Overlay (No ugly black box!) -->
  <g filter="url(#stTxtSh)">${overlayTxtSvg}</g>

  <!-- Authentic Bottom Bar ([Enviar mensagem] + ♡ 💬 ✈) -->
  <rect x="20" y="${h - 94}" width="470" height="66" rx="33" fill="none" stroke="#52525b" stroke-width="2.2" />
  <text x="50" y="${h - 53}" fill="#f4f4f5" font-family="${FONT_CLEAN}" font-size="23">Enviar mensagem</text>
  <g stroke="#ffffff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="M 544 ${h - 46} C 544 ${h - 46} 524 ${h - 58} 524 ${h - 69} C 524 ${h - 77} 534 ${h - 81} 544 ${h - 71} C 554 ${h - 81} 564 ${h - 77} 564 ${h - 69} C 564 ${h - 58} 544 ${h - 46} 544 ${h - 46} Z" />
    <circle cx="612" cy="${h - 62}" r="17" />
    <path d="M 601 ${h - 48} L 595 ${h - 43} L 599 ${h - 53}" fill="#000000" />
    <polygon points="658,${h - 77} 696,${h - 77} 674,${h - 45} 670,${h - 61}" />
  </g>
</svg>`;
  return svgToPng(svg, { natal: false });
}

/**
 * REPOST DE STORY DO INSTAGRAM (Fiel ao print 101: Fundo gradiente suave, card central flutuante c/ cantos arredondados e sombra + @autor_original embaixo!)
 */
async function gerarPrintInstaStoryRepost({
  usuarioRepost = 'usuario',
  autorOriginal = '@autor',
  legenda = '',
  tempo = 'agora',
  verificado = false,
  avatarBuf = null,
  avatarUrl = null,
  fotoBuf = null
}) {
  await prepararEmojisTexto(usuarioRepost, autorOriginal, legenda);
  const w = 720, h = 1280;
  const avUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const fotoUri = fotoBuf ? bufferToDataUri(fotoBuf) : null;
  const userLimpo = String(usuarioRepost || 'usuario').replace(/^@/, '').trim().slice(0, 26);
  const handleOrig = '@' + String(autorOriginal || 'autor').replace(/^@/, '').trim().slice(0, 28);

  const cardW = 616;
  const dims = fotoBuf ? getImageDimensions(fotoBuf) : null;
  const cardH = (dims && dims.width && dims.height)
    ? Math.max(460, Math.min(780, Math.round(cardW * (dims.height / dims.width))))
    : 680;
  const cardX = Math.round((w - cardW) / 2);
  const cardY = Math.round((h - 118 - cardH) / 2) + 12;

  const uRen = renderLinhaColoridaSvg({ texto: userLimpo, x: 102, y: 76, fontSize: 25, fill: '#ffffff', fontWeight: 'bold' });
  const xTempo = 102 + uRen.widthPx + 14;

  const cardInner = fotoUri
    ? `<image href="${fotoUri}" x="${cardX}" y="${cardY}" width="${cardW}" height="${cardH}" preserveAspectRatio="xMidYMid slice" clip-path="url(#rpCardClip)" />`
    : `<rect x="${cardX}" y="${cardY}" width="${cardW}" height="${cardH}" rx="22" fill="#18181b" />
       ${renderLinhaColoridaSvg({ texto: (legenda || 'Post repostado ✨').slice(0, 32), x: w / 2, y: cardY + cardH / 2, fontSize: 30, fill: '#ffffff', fontWeight: 'bold', anchor: 'middle' }).svg}`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="rpBg" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#8b8d93" />
      <stop offset="50%" stop-color="#52545a" />
      <stop offset="100%" stop-color="#36383d" />
    </linearGradient>
    <clipPath id="rpFrame"><rect x="0" y="0" width="${w}" height="${h - 118}" rx="18" /></clipPath>
    <clipPath id="rpAv"><circle cx="56" cy="70" r="27" /></clipPath>
    <clipPath id="rpCardClip"><rect x="${cardX}" y="${cardY}" width="${cardW}" height="${cardH}" rx="22" /></clipPath>
    <filter id="rpSh" x="-10%" y="-10%" width="125%" height="125%">
      <feDropShadow dx="0" dy="10" stdDeviation="16" flood-color="#000000" flood-opacity="0.45" />
    </filter>
  </defs>
  <rect width="${w}" height="${h}" fill="#000000" />
  <rect x="0" y="0" width="${w}" height="${h - 118}" rx="18" fill="url(#rpBg)" />

  <!-- Top Progress & Author -->
  <rect x="16" y="16" width="${w - 32}" height="4" rx="2" fill="#ffffff" fill-opacity="0.88" />
  ${avatarCircleSvg(avUri, 56, 70, 27, userLimpo, 'rpAv', '#27272a')}
  ${uRen.svg}
  <text x="${xTempo.toFixed(1)}" y="76" fill="#e4e4e7" font-family="${FONT_CLEAN}" font-size="22">${escRich(tempo)}</text>
  <circle cx="${w - 34}" cy="60" r="3" fill="#ffffff" />
  <circle cx="${w - 34}" cy="72" r="3" fill="#ffffff" />
  <circle cx="${w - 34}" cy="84" r="3" fill="#ffffff" />

  <!-- Floating Reposted Card with Shadow -->
  <rect x="${cardX}" y="${cardY}" width="${cardW}" height="${cardH}" rx="22" fill="#18181b" filter="url(#rpSh)" />
  ${cardInner}

  <!-- @autor_original underneath card -->
  <text x="${cardX + 10}" y="${cardY + cardH + 46}" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="25" font-weight="bold">${escRich(handleOrig)}</text>
  ${legenda ? renderLinhaColoridaSvg({ texto: legenda.slice(0, 40), x: cardX + 10, y: cardY + cardH + 82, fontSize: 21, fill: '#f4f4f5' }).svg : ''}

  <!-- Bottom Bar (♡ 💬) -->
  <g stroke="#ffffff" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="M 596 ${h - 46} C 596 ${h - 46} 576 ${h - 58} 576 ${h - 69} C 576 ${h - 77} 586 ${h - 81} 596 ${h - 71} C 606 ${h - 81} 616 ${h - 77} 616 ${h - 69} C 616 ${h - 58} 596 ${h - 46} 596 ${h - 46} Z" />
    <circle cx="668" cy="${h - 62}" r="18" />
    <path d="M 656 ${h - 47} L 650 ${h - 42} L 654 ${h - 52}" fill="#000000" />
  </g>
</svg>`;
  return svgToPng(svg, { natal: false });
}

/**
 * ABA DE COMENTÁRIOS DO INSTAGRAM (Modal Dark Mode realista com avatares, verificado, curtidas e barra inferior!)
 */
async function gerarPrintComentariosInsta_V31({ autorPost = 'usuario', comentarios = [] }) {
  const vis = comentarios.slice(-8);
  await prepararEmojisTexto(autorPost, ...vis.flatMap(c => [c.usuario, c.texto]));
  const w = 780;
  let curY = 128;
  let defs = '';
  let rows = '';

  if (!vis.length) {
    rows = `<text x="${w / 2}" y="220" text-anchor="middle" fill="#a1a1aa" font-family="${FONT_CLEAN}" font-size="23">Nenhum comentário ainda — use !comentarinsta &lt;msg&gt;!</text>`;
    curY = 290;
  } else {
    for (let i = 0; i < vis.length; i++) {
      const c = vis[i];
      const avUri = c.avatarBuf ? bufferToDataUri(c.avatarBuf) : await urlToDataUri(c.avatarUrl);
      const uLimpo = String(c.usuario || 'user').replace(/^@/, '').slice(0, 24);
      const cid = `icAv_${i}`;
      defs += `<clipPath id="${cid}"><circle cx="56" cy="${curY + 24}" r="24" /></clipPath>`;

      const uRen = renderLinhaColoridaSvg({ texto: uLimpo, x: 98, y: curY + 18, fontSize: 20, fill: '#f8fafc', fontWeight: 'bold' });
      const bX = 98 + uRen.widthPx + 8;
      const bSvg = c.verificado ? `
        <g transform="translate(${bX.toFixed(1)}, ${curY + 2})">
          <circle cx="9" cy="9" r="9" fill="#1d9bf0" />
          <path d="M 5 9.2 L 7.8 12 L 13.2 6" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
        </g>` : '';

      const linhas = [];
      const words = String(c.texto || '').trim().split(/\s+/);
      let cur = '';
      for (const wd of words) {
        const cand = cur ? `${cur} ${wd}` : wd;
        if ([...cand].length <= 42) cur = cand;
        else { if (cur) linhas.push(cur); cur = wd; }
        if (linhas.length >= 4) break;
      }
      if (cur && linhas.length < 4) linhas.push(cur);

      rows += avatarCircleSvg(avUri, 56, curY + 24, 24, uLimpo, cid, '#27272a');
      rows += uRen.svg + bSvg;
      rows += `<text x="${(bX + (c.verificado ? 26 : 4)).toFixed(1)}" y="${curY + 18}" fill="#71717a" font-family="${FONT_CLEAN}" font-size="18">${escRich(c.tempo || 'agora')}</text>`;

      let ty = curY + 48;
      for (const ln of linhas) {
        rows += renderLinhaColoridaSvg({ texto: ln, x: 98, y: ty, fontSize: 21, fill: '#e4e4e7', highlightMentions: true, mentionColor: '#93c5fd' }).svg;
        ty += 29;
      }
      rows += `<text x="98" y="${ty + 6}" fill="#71717a" font-family="${FONT_CLEAN}" font-size="17" font-weight="bold">Responder</text>`;
      rows += `<text x="${w - 42}" y="${curY + 36}" text-anchor="middle" fill="#a1a1aa" font-family="${FONT_CLEAN}" font-size="22">♡</text>`;
      rows += `<text x="${w - 42}" y="${curY + 58}" text-anchor="middle" fill="#71717a" font-family="${FONT_CLEAN}" font-size="15">${c.likes || Math.floor(Math.random() * 25) + 1}</text>`;
      curY = ty + 34;
    }
  }

  const h = curY + 96;
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>${defs}</defs>
  <rect width="${w}" height="${h}" fill="#000000" />
  <rect x="0" y="10" width="${w}" height="${h - 10}" rx="28" fill="#18191d" />
  <rect x="${w/2 - 32}" y="26" width="64" height="6" rx="3" fill="#52525b" />
  <text x="${w/2}" y="76" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="24" font-weight="bold">Comentários</text>
  <line x1="0" y1="98" x2="${w}" y2="98" stroke="#27272a" stroke-width="1.5" />

  ${rows}

  <line x1="0" y1="${h - 82}" x2="${w}" y2="${h - 82}" stroke="#27272a" stroke-width="1.5" />
  <rect x="28" y="${h - 66}" width="${w - 56}" height="50" rx="25" fill="#27272a" />
  <text x="54" y="${h - 34}" fill="#a1a1aa" font-family="${FONT_CLEAN}" font-size="20">Adicione um comentário para @${escRich(autorPost.replace(/^@/, '').slice(0, 20))} com !comentarinsta...</text>
</svg>`;
  return svgToPng(svg, { natal: false });
}

/**
 * 5. PRINT REALISTA: TIKTOK POST / VIDEO SCREENSHOT
 */
async function gerarPrintTikTok({
  arroba = '@perfil.oficial',
  legenda = 'Bastidores da patrulha noturna em Paris #miraculous #paris',
  musica = 'Som original - Luka Couffaine',
  curtidas = '48.2K',
  comentarios = '1.3K',
  salvos = '4.9K',
  fotoBuf = null,
  avatarBuf = null,
  avatarUrl = null
}) {
  const w = 720, h = 1280;
  const fotoUri = fotoBuf ? bufferToDataUri(fotoBuf) : null;
  const avUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const handle = '@' + normalizarTextoSvg(arroba).replace(/^@/, '').slice(0, 24);
  const legLinhas = wrapLines(legenda, 34, 3);

  const bgPart = fotoUri
    ? `<image href="${fotoUri}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" />
       <rect y="${h - 360}" width="${w}" height="360" fill="url(#ttShade)" />`
    : `<rect width="${w}" height="${h}" fill="#0a0a0c" />`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="ttShade" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#000000" stop-opacity="0" />
      <stop offset="100%" stop-color="#000000" stop-opacity="0.88" />
    </linearGradient>
    <clipPath id="ttAvClip"><circle cx="654" cy="700" r="34" /></clipPath>
  </defs>
  ${bgPart}
  <text x="${w/2}" y="72" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="25" font-weight="bold">Seguindo   |   Para voce</text>

  <!-- Right sidebar -->
  ${avatarCircleSvg(avUri, 654, 700, 34, handle, 'ttAvClip', '#27272a')}
  <circle cx="654" cy="700" r="34" fill="none" stroke="#ffffff" stroke-width="3" />
  <circle cx="654" cy="734" r="14" fill="#fe2c55" />
  <text x="654" y="741" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="20" font-weight="bold">+</text>

  <text x="654" y="818" text-anchor="middle" fill="#fe2c55" font-family="DejaVu Sans, sans-serif" font-size="40">♥</text>
  <text x="654" y="848" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="20" font-weight="bold">${esc(curtidas)}</text>

  <circle cx="654" cy="912" r="22" fill="#ffffff" />
  <text x="654" y="958" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="20" font-weight="bold">${esc(comentarios)}</text>

  <path d="M 638 996 L 670 996 L 670 1034 L 654 1022 L 638 1034 Z" fill="#facc15" />
  <text x="654" y="1062" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="20" font-weight="bold">${esc(salvos)}</text>

  <circle cx="654" cy="1146" r="32" fill="#18181b" stroke="#52525b" stroke-width="6" />
  <text x="654" y="1156" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="24">♪</text>

  <!-- Bottom info -->
  <text x="28" y="${h - 210}" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="28" font-weight="bold">${esc(handle)}</text>
  ${legLinhas.map((ln, idx) => `<text x="28" y="${h - 166 + idx * 34}" fill="#f4f4f5" font-family="DejaVu Sans, sans-serif" font-size="23">${esc(ln)}</text>`).join('')}
  <text x="28" y="${h - 46}" fill="#e4e4e7" font-family="DejaVu Sans, sans-serif" font-size="22" font-weight="bold">♪ ${esc(musica.slice(0, 42))}</text>
</svg>`;
  return svgToPng(svg, { natal: false });
}

/**
 * 6. PRINT REALISTA: NOTÍCIA URGENTE TVi PARIS / LADYBLOG!
 */
async function gerarPrintPortalParis({
  portal = 'TVi PARIS · PLANTÃO AO VIVO',
  corPortal = '#dc2626',
  manchete = 'NOVO ULTRAKUMA AVISTADO NA TORRE EIFFEL!',
  subtitulo = 'Nadja Chamack informa direto do centro de Paris · Heróis em ação',
  fotoBuf = null
}) {
  const w = 900, h = 620;
  const fotoUri = fotoBuf ? bufferToDataUri(fotoBuf) : null;
  const mLinhas = wrapLines(manchete.toUpperCase(), 32, 2);
  const sLinhas = wrapLines(subtitulo, 52, 2);

  const bgPart = fotoUri
    ? `<image href="${fotoUri}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" />
       <rect width="${w}" height="${h}" fill="url(#tvGrad)" />`
    : `<rect width="${w}" height="${h}" fill="url(#tvFallback)" />`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="tvGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#000000" stop-opacity="0.35" />
      <stop offset="55%" stop-color="#000000" stop-opacity="0.2" />
      <stop offset="100%" stop-color="#000000" stop-opacity="0.92" />
    </linearGradient>
    <linearGradient id="tvFallback" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#1e1b4b" />
      <stop offset="100%" stop-color="#09090b" />
    </linearGradient>
  </defs>
  ${bgPart}

  <rect x="28" y="28" width="440" height="52" rx="10" fill="${corPortal}" />
  <circle cx="56" cy="54" r="9" fill="#ffffff" />
  <text x="78" y="63" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="23" font-weight="bold">${esc(portal.slice(0, 28))}</text>

  <rect x="28" y="405" width="${w - 56}" height="186" rx="16" fill="#09090b" fill-opacity="0.88" stroke="${corPortal}" stroke-width="3" />
  <rect x="28" y="405" width="14" height="186" rx="4" fill="${corPortal}" />
  ${mLinhas.map((ln, idx) => `<text x="62" y="${456 + idx * 42}" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="33" font-weight="bold">${esc(ln)}</text>`).join('')}
  ${sLinhas.map((ln, idx) => `<text x="62" y="${542 + idx * 28}" fill="#e2e8f0" font-family="DejaVu Sans, sans-serif" font-size="20">${esc(ln)}</text>`).join('')}
</svg>`;
  return svgToPng(svg, { natal: false });
}

/**
 * 7. PRINT REALISTA: SPOTIFY NOW PLAYING
 */
async function gerarPrintSpotify({
  musica = 'Second Chance (Acoustic)',
  artista = 'Luka Couffaine · Kitty Section',
  tempoAtual = '1:42',
  tempoTotal = '3:28',
  fotoBuf = null
}) {
  const w = 720, h = 920;
  const fotoUri = fotoBuf ? bufferToDataUri(fotoBuf) : null;
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="spBg" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#134e4a" />
      <stop offset="100%" stop-color="#09090b" />
    </linearGradient>
    <clipPath id="spCover"><rect x="70" y="90" width="580" height="520" rx="20" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#spBg)" />
  <text x="${w/2}" y="54" text-anchor="middle" fill="#e2e8f0" font-family="DejaVu Sans, sans-serif" font-size="20" font-weight="bold">TOCANDO AGORA · Comunidade</text>
  ${fotoUri
    ? `<image href="${fotoUri}" x="70" y="90" width="580" height="520" preserveAspectRatio="xMidYMid slice" clip-path="url(#spCover)" />`
    : `<rect x="70" y="90" width="580" height="520" rx="20" fill="#18181b" stroke="#2dd4bf" stroke-width="3" />
       <text x="${w/2}" y="370" text-anchor="middle" fill="#2dd4bf" font-family="DejaVu Sans, sans-serif" font-size="110">♪</text>`}
  <text x="70" y="676" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="34" font-weight="bold">${esc(musica.slice(0, 28))}</text>
  <text x="70" y="714" fill="#a1a1aa" font-family="DejaVu Sans, sans-serif" font-size="24">${esc(artista.slice(0, 36))}</text>

  <rect x="70" y="756" width="580" height="8" rx="4" fill="#3f3f46" />
  <rect x="70" y="756" width="290" height="8" rx="4" fill="#1db954" />
  <circle cx="360" cy="760" r="10" fill="#ffffff" />
  <text x="70" y="794" fill="#a1a1aa" font-family="DejaVu Sans, sans-serif" font-size="19">${esc(tempoAtual)}</text>
  <text x="650" y="794" text-anchor="end" fill="#a1a1aa" font-family="DejaVu Sans, sans-serif" font-size="19">${esc(tempoTotal)}</text>

  <circle cx="${w/2}" cy="848" r="38" fill="#ffffff" />
  <rect x="${w/2 - 12}" y="833" width="8" height="30" rx="2" fill="#000000" />
  <rect x="${w/2 + 4}" y="833" width="8" height="30" rx="2" fill="#000000" />
</svg>`;
  return svgToPng(svg, { natal: false });
}

/**
 * 8. PRINT REALISTA: WHATSAPP FAKE CHAT BUBBLE
 */
async function gerarPrintWhatsApp({
  nome = 'Luka Couffaine',
  texto = 'A melodia do Grupo esta incrivel hoje!',
  hora = '21:30',
  avatarBuf = null,
  avatarUrl = null
}) {
  const w = 760;
  const avUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const linhas = wrapLines(texto, 38, 5);
  const h = 150 + linhas.length * 36;
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs><clipPath id="waAv"><circle cx="58" cy="64" r="32" /></clipPath></defs>
  <rect width="${w}" height="${h}" fill="#0b141a" />
  ${avatarCircleSvg(avUri, 58, 64, 32, nome, 'waAv', '#005c4b')}
  <rect x="108" y="28" width="${w - 138}" height="${h - 56}" rx="20" fill="#202c33" />
  <text x="134" y="66" fill="#25d366" font-family="DejaVu Sans, sans-serif" font-size="24" font-weight="bold">${esc(nome.slice(0, 26))}</text>
  ${linhas.map((ln, idx) => `<text x="134" y="${104 + idx * 36}" fill="#e9edef" font-family="DejaVu Sans, sans-serif" font-size="25">${esc(ln)}</text>`).join('')}
  <text x="${w - 50}" y="${h - 42}" text-anchor="end" fill="#8696a0" font-family="DejaVu Sans, sans-serif" font-size="18">${esc(hora)} ✓✓</text>
</svg>`;
  return svgToPng(svg, { natal: false });
}

/**
 * 9. CARD ESPECIAL RPG v20: KWAGATAMA / TALISMÃ MÁGICO / AKUMA OC / SENTIMONSTRO
 */
async function gerarCardEspecialV20({
  cabecalho = 'KWAGATAMA ANCESTRAL',
  titulo = 'Amuleto de Sass',
  subtitulo = 'Vinculo 100% · Comunicacao com Antigos Portadores',
  detalhes = [],
  cor1 = '#0f172a',
  cor2 = '#4c1d95',
  accent = '#ffd700',
  fotoBuf = null
}) {
  const w = 960, h = 480;
  const fotoUri = fotoBuf ? bufferToDataUri(fotoBuf) : null;
  const detLinhas = detalhes.slice(0, 5);
  const titSize = fontSizeAuto(titulo, 38, 20, 24);

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="spV20" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${cor1}" />
      <stop offset="100%" stop-color="${cor2}" />
    </linearGradient>
    <clipPath id="v20Art"><rect x="38" y="88" width="260" height="340" rx="20" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#spV20)" />
  <rect x="14" y="14" width="${w - 28}" height="${h - 28}" rx="22" fill="none" stroke="${accent}" stroke-width="5" />
  <text x="40" y="60" fill="${accent}" font-family="DejaVu Sans, sans-serif" font-size="22" font-weight="bold">★ ${esc(cabecalho.toUpperCase())}</text>

  ${fotoUri
    ? `<image href="${fotoUri}" x="38" y="88" width="260" height="340" preserveAspectRatio="xMidYMid slice" clip-path="url(#v20Art)" />
       <rect x="38" y="88" width="260" height="340" rx="20" fill="none" stroke="${accent}" stroke-width="3" />`
    : `<rect x="38" y="88" width="260" height="340" rx="20" fill="#000000" fill-opacity="0.35" stroke="${accent}" stroke-width="3" />
       <circle cx="168" cy="240" r="82" fill="none" stroke="${accent}" stroke-width="5" stroke-dasharray="12 6" />
       <text x="168" y="256" text-anchor="middle" fill="${accent}" font-family="DejaVu Sans, sans-serif" font-size="58" font-weight="bold">★</text>`}

  <rect x="324" y="88" width="596" height="340" rx="20" fill="#000000" fill-opacity="0.42" stroke="${accent}" stroke-opacity="0.45" stroke-width="2" />
  <text x="350" y="144" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="${titSize}" font-weight="bold">${esc(titulo)}</text>
  <text x="350" y="182" fill="${accent}" font-family="DejaVu Sans, sans-serif" font-size="19" font-weight="bold">${esc(subtitulo.slice(0, 52))}</text>
  ${detLinhas.map((d, idx) => `<text x="350" y="${234 + idx * 36}" fill="#e2e8f0" font-family="DejaVu Sans, sans-serif" font-size="18">• ${esc(String(d).slice(0, 56))}</text>`).join('')}
  <text x="900" y="410" text-anchor="end" fill="#94a3b8" font-family="DejaVu Sans, sans-serif" font-size="14">VIPERBOT v20 · Comunidade</text>
</svg>`;
  return svgToPng(svg, { natal: false });
}

module.exports = {
  gerarPrintDMX,
  gerarPrintTweetX,
  gerarPrintInstaPost,
  gerarPrintInstaStory,
  gerarPrintInstaStoryRepost,
  gerarPrintComentariosInsta_V31,
  gerarPrintTikTok,
  gerarPrintPortalParis,
  gerarPrintSpotify,
  gerarPrintWhatsApp,
  gerarCardEspecialV20,
  fmtNum
};
