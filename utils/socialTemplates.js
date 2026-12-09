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
  return svgToPng(svg);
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
  const photoH = fotoUri ? 440 : 0;
  const metaY = fotoUri ? (photoY + photoH + 54) : (photoY + 34);
  const h = metaY + 115;
  const badgeX = 132 + Math.min(340, nomeLimpo.length * 17.5);

  const textoSvg = linhasTexto.map((ln, idx) =>
    `<text x="36" y="${168 + idx * 44}" fill="#e7e9ea" font-family="DejaVu Sans, sans-serif" font-size="33">${esc(ln)}</text>`
  ).join('\n');

  const photoSvg = fotoUri ? `
    <clipPath id="twPhotoClip"><rect x="34" y="${photoY}" width="${w - 68}" height="${photoH}" rx="22" /></clipPath>
    <image href="${fotoUri}" x="34" y="${photoY}" width="${w - 68}" height="${photoH}" preserveAspectRatio="xMidYMid slice" clip-path="url(#twPhotoClip)" />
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
  return svgToPng(svg);
}

/**
 * 3. PRINT REALISTA: POST DO INSTAGRAM MODO CLARO (Idêntico ao modelo anexado 3!)
 */
async function gerarPrintInstaPost({
  usuario = 'perfil.oficial',
  local = '',
  legenda = 'Momento especial ✨',
  curtidas = '14,820',
  avatarBuf = null,
  avatarUrl = null,
  fotoBuf = null,
  fotoBuf2 = null,
  verificado = false
}) {
  await prepararEmojisTexto(usuario, local, legenda);
  const w = 780;
  const avUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const fotoUri = fotoBuf ? bufferToDataUri(fotoBuf) : null;
  const fotoUri2 = fotoBuf2 ? bufferToDataUri(fotoBuf2) : null;

  const userLimpo = String(usuario || 'perfil.oficial').replace(/^@/, '').trim().slice(0, 32) || 'perfil.oficial';
  const localLimpo = local ? String(local).trim().slice(0, 40) : '';

  // Quebra legenda preservando quebras de linha (\n) para hashtags ficarem bonitas abaixo!
  const capLinhas = [];
  const rawCap = `${userLimpo}  ${String(legenda || '').trim()}`;
  for (const para of rawCap.replace(/\r/g, '').split('\n')) {
    const tr = para.trim();
    if (!tr) continue;
    const words = tr.split(/\s+/);
    let cur = '';
    for (const wd of words) {
      const cand = cur ? `${cur} ${wd}` : wd;
      if ([...cand].length <= 42) cur = cand;
      else { if (cur) capLinhas.push(cur); cur = wd; }
      if (capLinhas.length >= 16) break;
    }
    if (cur && capLinhas.length < 16) capLinhas.push(cur);
    if (capLinhas.length >= 16) break;
  }

  // AJUSTE REAL DE FORMATO PARA INSTAGRAM (sem achatar e sem barras pretas feias!)
  const photoY = 92;
  let photoH = 740;
  let photoPart = '';
  let photoDefs = '';

  if (fotoUri && fotoUri2) {
    // 2 fotos lado a lado estilo carrossel/split limpo (proporção 4:5 total = 780x560)
    photoH = 540;
    const halfW = 387;
    photoDefs = `
      <clipPath id="igP1"><rect x="0" y="${photoY}" width="${halfW}" height="${photoH}" /></clipPath>
      <clipPath id="igP2"><rect x="${halfW + 6}" y="${photoY}" width="${halfW}" height="${photoH}" /></clipPath>`;
    photoPart = `
      <rect x="0" y="${photoY}" width="${w}" height="${photoH}" fill="#ffffff" />
      <image href="${fotoUri}" x="0" y="${photoY}" width="${halfW}" height="${photoH}" preserveAspectRatio="xMidYMid slice" clip-path="url(#igP1)" />
      <image href="${fotoUri2}" x="${halfW + 6}" y="${photoY}" width="${halfW}" height="${photoH}" preserveAspectRatio="xMidYMid slice" clip-path="url(#igP2)" />`;
  } else if (fotoUri) {
    const dims = fotoBuf ? getImageDimensions(fotoBuf) : null;
    if (dims && dims.width > 0 && dims.height > 0) {
      // Calcula altura EXATA proporcional à largura 780px (limites generosos de 360px até 1020px — SEM CORTAR NEM ACHATAR!)
      const ratio = dims.height / dims.width;
      photoH = Math.max(360, Math.min(1020, Math.round(w * ratio)));
    }
    photoDefs = `<clipPath id="igP1"><rect x="0" y="${photoY}" width="${w}" height="${photoH}" /></clipPath>`;
    photoPart = `<image href="${fotoUri}" x="0" y="${photoY}" width="${w}" height="${photoH}" preserveAspectRatio="xMidYMid slice" clip-path="url(#igP1)" />`;
  } else {
    photoH = 520;
    photoPart = `<rect x="0" y="${photoY}" width="${w}" height="${photoH}" fill="#18181b" />
       <text x="${w/2}" y="${photoY + photoH/2}" text-anchor="middle" fill="#a1a1aa" font-family="${FONT_CLEAN}" font-size="30" font-weight="bold">INSTAGRAM POST</text>`;
  }

  const barY = photoY + photoH + 46;
  const likesY = barY + 52;
  const capY = likesY + 38;
  const h = capY + Math.max(1, capLinhas.length) * 34 + 28;

  const capSvg = capLinhas.map((ln, idx) => {
    if (idx === 0) {
      const rest = ln.slice(userLimpo.length).trim();
      const uRen = renderLinhaColoridaSvg({ texto: userLimpo, x: 28, y: capY, fontSize: 24, fill: '#111111', fontWeight: 'bold' });
      const rRen = rest ? renderLinhaColoridaSvg({ texto: rest, x: 28 + uRen.widthPx + 10, y: capY, fontSize: 24, fill: '#111111', highlightMentions: true, mentionColor: '#00376b' }) : { svg: '' };
      return `${uRen.svg}${rRen.svg}`;
    }
    return renderLinhaColoridaSvg({ texto: ln, x: 28, y: capY + idx * 34, fontSize: 24, fill: '#111111', highlightMentions: true, mentionColor: '#00376b' }).svg;
  }).join('\n');

  const headerUserRen = renderLinhaColoridaSvg({ texto: userLimpo, x: 94, y: localLimpo ? 42 : 54, fontSize: 24, fill: '#111111', fontWeight: 'bold' });
  const headerLocRen = localLimpo ? renderLinhaColoridaSvg({ texto: localLimpo, x: 94, y: 68, fontSize: 18, fill: '#52525b' }) : { svg: '' };

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <clipPath id="igAvClip"><circle cx="52" cy="46" r="26" /></clipPath>
    ${photoDefs}
  </defs>
  <rect width="${w}" height="${h}" fill="#ffffff" />

  ${avatarCircleSvg(avUri, 52, 46, 26, userLimpo, 'igAvClip', '#e5e7eb')}
  ${headerUserRen.svg}
  ${headerLocRen.svg}
  <circle cx="${w - 36}" cy="34" r="3.5" fill="#111111" />
  <circle cx="${w - 36}" cy="46" r="3.5" fill="#111111" />
  <circle cx="${w - 36}" cy="58" r="3.5" fill="#111111" />

  ${photoPart}

  <g stroke="#111111" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="M 48 ${barY+8} C 48 ${barY+8} 28 ${barY-4} 28 ${barY-16} C 28 ${barY-25} 39 ${barY-28} 48 ${barY-18} C 57 ${barY-28} 68 ${barY-25} 68 ${barY-16} C 68 ${barY-4} 48 ${barY+8} 48 ${barY+8} Z" />
    <circle cx="114" cy="${barY-9}" r="18" />
    <path d="M 103 ${barY+6} L 96 ${barY+11} L 100 ${barY+1}" fill="#ffffff" />
    <polygon points="158,${barY-24} 196,${barY-24} 174,${barY+8} 170,${barY-8}" />
    <path d="M ${w - 58} ${barY-24} L ${w - 28} ${barY-24} L ${w - 28} ${barY+10} L ${w - 43} ${barY-2} L ${w - 58} ${barY+10} Z" />
  </g>

  <text x="28" y="${likesY}" fill="#111111" font-family="${FONT_CLEAN}" font-size="24" font-weight="bold">${escRich(curtidas)} likes</text>
  ${capSvg}
</svg>`;
  return svgToPng(svg);
}

/**
 * 4. PRINT REALISTA: STORY DO INSTAGRAM (9:16 com foto, local, legenda e barra!)
 */
async function gerarPrintInstaStory({
  usuario = 'luka.couffaine',
  local = 'Barco Liberty, Paris',
  legenda = 'A melodia da noite em Paris',
  tempo = '2h',
  avatarBuf = null,
  avatarUrl = null,
  fotoBuf = null
}) {
  const w = 720, h = 1280;
  const avUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const fotoUri = fotoBuf ? bufferToDataUri(fotoBuf) : null;
  const userLimpo = normalizarTextoSvg(usuario).replace(/^@/, '').slice(0, 24);
  const localLimpo = local ? normalizarTextoSvg(local).slice(0, 28) : '';
  const legLinhas = legenda ? wrapLines(legenda, 28, 3) : [];

  const bgPart = fotoUri
    ? `<image href="${fotoUri}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" />
       <rect width="${w}" height="180" fill="url(#topShade)" />
       <rect y="${h - 240}" width="${w}" height="240" fill="url(#botShade)" />`
    : `<rect width="${w}" height="${h}" fill="url(#storyGrad)" />`;

  const capBoxY = h - 320;
  const capBoxH = legLinhas.length ? (36 + legLinhas.length * 40) : 0;
  const capSvg = legLinhas.length ? `
    <rect x="64" y="${capBoxY}" width="${w - 128}" height="${capBoxH}" rx="20" fill="#000000" fill-opacity="0.62" />
    ${legLinhas.map((ln, idx) => `<text x="${w/2}" y="${capBoxY + 46 + idx * 40}" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="30" font-weight="bold">${esc(ln)}</text>`).join('')}
  ` : '';

  const locSvg = localLimpo ? `
    <rect x="${w/2 - 190}" y="185" width="380" height="54" rx="14" fill="#ffffff" fill-opacity="0.92" />
    <text x="${w/2}" y="220" text-anchor="middle" fill="#1d4ed8" font-family="DejaVu Sans, sans-serif" font-size="22" font-weight="bold">★ ${esc(localLimpo.toUpperCase())}</text>
  ` : '';

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="storyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0f172a" />
      <stop offset="50%" stop-color="#312e81" />
      <stop offset="100%" stop-color="#0f766e" />
    </linearGradient>
    <linearGradient id="topShade" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#000000" stop-opacity="0.72" />
      <stop offset="100%" stop-color="#000000" stop-opacity="0" />
    </linearGradient>
    <linearGradient id="botShade" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#000000" stop-opacity="0" />
      <stop offset="100%" stop-color="#000000" stop-opacity="0.78" />
    </linearGradient>
    <clipPath id="stAvClip"><circle cx="58" cy="96" r="28" /></clipPath>
  </defs>
  ${bgPart}

  <!-- Progress bars -->
  <rect x="20" y="28" width="330" height="5" rx="3" fill="#ffffff" />
  <rect x="364" y="28" width="336" height="5" rx="3" fill="#ffffff" fill-opacity="0.4" />

  <!-- User header -->
  ${avatarCircleSvg(avUri, 58, 96, 28, userLimpo, 'stAvClip', '#334155')}
  <text x="102" y="94" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="24" font-weight="bold">${esc(userLimpo)}  <tspan fill="#cbd5e1" font-weight="normal">${esc(tempo)}</tspan></text>
  ${localLimpo ? `<text x="102" y="122" fill="#e2e8f0" font-family="DejaVu Sans, sans-serif" font-size="18">${esc(localLimpo)}</text>` : ''}

  ${locSvg}
  ${capSvg}

  <!-- Bottom Send Message bar -->
  <rect x="24" y="${h - 104}" width="530" height="68" rx="34" fill="#000000" fill-opacity="0.4" stroke="#ffffff" stroke-opacity="0.65" stroke-width="2" />
  <text x="56" y="${h - 62}" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="24">Send message...</text>
  <path d="M 594 ${h - 54} C 594 ${h - 54} 576 ${h - 65} 576 ${h - 76} C 576 ${h - 84} 585 ${h - 86} 594 ${h - 78} C 603 ${h - 86} 612 ${h - 84} 612 ${h - 76} C 612 ${h - 65} 594 ${h - 54} 594 ${h - 54} Z" fill="none" stroke="#ffffff" stroke-width="3" />
  <polygon points="642,${h - 84} 686,${h - 84} 662,${h - 52} 656,${h - 68}" fill="none" stroke="#ffffff" stroke-width="3" />
</svg>`;
  return svgToPng(svg);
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
  return svgToPng(svg);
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
  return svgToPng(svg);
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
  return svgToPng(svg);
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
  return svgToPng(svg);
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
  return svgToPng(svg);
}

module.exports = {
  gerarPrintDMX,
  gerarPrintTweetX,
  gerarPrintInstaPost,
  gerarPrintInstaStory,
  gerarPrintTikTok,
  gerarPrintPortalParis,
  gerarPrintSpotify,
  gerarPrintWhatsApp,
  gerarCardEspecialV20,
  fmtNum
};
