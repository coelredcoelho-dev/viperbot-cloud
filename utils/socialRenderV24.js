const fs = require('fs');
const {
  escRich,
  formatRichMentionsSvg,
  fontSizeRichAuto,
  svgToPng,
  bufferToDataUri,
  urlToDataUri,
  FONT_STACK
} = require('./graphics');

/**
 * Quebra texto SEM LIMITE artificial de caracteres preservando emojis, acentos e símbolos Tumblr!
 */
function wrapRichLines(text, maxChars = 36, maxLines = 80) {
  const out = [];
  const raw = String(text ?? '').replace(/\r/g, '');
  for (const para of raw.split('\n')) {
    const trimmed = para.trim();
    if (!trimmed) {
      if (out.length && out[out.length - 1] !== '') out.push('');
      continue;
    }
    const words = trimmed.split(/\s+/);
    let cur = '';
    for (const w of words) {
      const candidate = cur ? `${cur} ${w}` : w;
      if ([...candidate].length <= maxChars) {
        cur = candidate;
      } else {
        if (cur) out.push(cur);
        // Quebra palavras gigantes em pedaços de maxChars
        let rem = [...w];
        while (rem.length > maxChars && out.length < maxLines) {
          out.push(rem.slice(0, maxChars).join(''));
          rem = rem.slice(maxChars);
        }
        cur = rem.join('');
      }
      if (out.length >= maxLines) break;
    }
    if (cur && out.length < maxLines) out.push(cur);
    if (out.length >= maxLines) break;
  }
  return out.length ? out : [''];
}

function estimateTextWidthPx(str, fontSize) {
  const chars = [...String(str || '')];
  let w = 0;
  for (const ch of chars) {
    const cp = ch.codePointAt(0);
    if (cp >= 0x1F000) w += fontSize * 1.12;
    else if ('ilI1|!.,;:\'" '.includes(ch)) w += fontSize * 0.36;
    else if ('MW@#%'.includes(ch)) w += fontSize * 0.92;
    else w += fontSize * 0.62;
  }
  return Math.round(w);
}

function verifiedBadgeV24(x, y, size = 24, cor = 'azul') {
  const fill = cor === 'ouro' || cor === 'gold' ? '#eab308' : (cor === 'cinza' || cor === 'gray' ? '#94a3b8' : '#1d9bf0');
  const r = size / 2;
  return `
    <g transform="translate(${x}, ${y})">
      <circle cx="${r}" cy="${r}" r="${r}" fill="${fill}" />
      <path d="M ${size*0.28} ${size*0.52} L ${size*0.44} ${size*0.68} L ${size*0.74} ${size*0.34}" fill="none" stroke="#ffffff" stroke-width="${Math.max(2, size*0.11)}" stroke-linecap="round" stroke-linejoin="round" />
    </g>`;
}

function avatarSvgV24(uri, cx, cy, r, fallbackChar = 'U', clipId = 'avC', bg = '#1e293b') {
  const ch = escRich(([...String(fallbackChar || 'U')][0] || 'U').toUpperCase());
  if (uri) {
    return `<image href="${uri}" x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})" />`;
  }
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${bg}" /><text x="${cx}" y="${cy + r * 0.36}" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="${Math.round(r * 0.88)}" font-weight="bold">${ch}</text>`;
}

function videoPlayOverlaySvg(x, y, w, h, duracao = '0:15') {
  const cx = x + w / 2, cy = y + h / 2;
  return `
    <circle cx="${cx}" cy="${cy}" r="38" fill="#000000" fill-opacity="0.68" stroke="#ffffff" stroke-width="3" />
    <polygon points="${cx - 11},${cy - 16} ${cx + 18},${cy} ${cx - 11},${cy + 16}" fill="#ffffff" />
    <rect x="${x + 14}" y="${y + h - 42}" width="78" height="28" rx="8" fill="#000000" fill-opacity="0.72" />
    <text x="${x + 53}" y="${y + h - 22}" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="16" font-weight="bold">${escRich(duracao)}</text>
  `;
}

function audioBubbleSvg(x, y, w, duracao = '0:12', corBarra = '#1d9bf0') {
  const bars = [10, 22, 16, 28, 34, 18, 26, 32, 14, 24, 30, 18, 12, 26, 20, 14, 24, 16];
  const barSvg = bars.map((bh, i) =>
    `<rect x="${x + 68 + i * 11}" y="${y + 30 - bh / 2}" width="5" height="${bh}" rx="2.5" fill="${corBarra}" />`
  ).join('');
  return `
    <rect x="${x}" y="${y}" width="${w}" height="60" rx="30" fill="#16181c" stroke="#2f3336" stroke-width="1.5" />
    <circle cx="${x + 32}" cy="${y + 30}" r="20" fill="${corBarra}" />
    <polygon points="${x + 27},${y + 22} ${x + 41},${y + 30} ${x + 27},${y + 38}" fill="#ffffff" />
    ${barSvg}
    <text x="${x + w - 18}" y="${y + 36}" text-anchor="end" fill="#e7e9ea" font-family="${FONT_STACK}" font-size="17" font-weight="bold">${escRich(duracao)}</text>
  `;
}

function lerBufPath(p) {
  try { if (p && fs.existsSync(p)) return fs.readFileSync(p); } catch {}
  return null;
}

/**
 * 1. PERFIL X / TWITTER (SEM ESPAÇOS VAZIOS, COM EMOJIS/TUMBLR, VERIFICADO & POSTS RECENTES!)
 */
async function gerarPrintPerfilX_V24({
  nome = 'Usuário',
  arroba = '@usuario',
  bio = 'Perfil oficial no X',
  local = '',
  link = '',
  nasceu = '',
  entrou = 'dezembro 2026',
  seguindo = '55',
  seguidores = '1.2K',
  verificado = true,
  corVerificado = 'azul',
  temaClaro = false,
  avatarBuf = null,
  avatarUrl = null,
  bannerBuf = null,
  ultimoPost = null
}) {
  const w = 780;
  const bg = temaClaro ? '#ffffff' : '#000000';
  const fg = temaClaro ? '#0f1419' : '#ffffff';
  const sub = temaClaro ? '#536471' : '#71767b';
  const border = temaClaro ? '#eff3f4' : '#2f3336';

  const avUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const bnUri = bannerBuf ? bufferToDataUri(bannerBuf) : null;
  const handle = '@' + String(arroba || 'usuario').replace(/^@/, '');
  const bioLinhas = wrapRichLines(bio, 44, 6);
  const postLinhas = ultimoPost ? wrapRichLines(ultimoPost, 42, 6) : [];

  const nomeW = Math.min(540, estimateTextWidthPx(nome, 34));
  let y = 358;
  const yHandle = y + 36;
  let yBio = yHandle + 44;
  const bioH = bioLinhas.length * 32;
  y = yBio + bioH + 14;

  const metaLinhas = [];
  if (local) metaLinhas.push(`📍 ${local}`);
  if (link) metaLinhas.push(`🔗 ${link}`);
  if (nasceu) metaLinhas.push(`🎂 Nasceu em ${nasceu}`);
  metaLinhas.push(`📅 Participa desde ${entrou}`);

  const yMetaStart = y + 6;
  y = yMetaStart + metaLinhas.length * 32 + 12;
  const yStats = y + 6;
  const yBtns = yStats + 26;
  const yTabs = yBtns + 90;
  let yEnd = yTabs + 24;

  let postSvg = '';
  if (postLinhas.length) {
    const yPostTop = yTabs + 36;
    postSvg = `
      <line x1="0" y1="${yTabs + 12}" x2="${w}" y2="${yTabs + 12}" stroke="${border}" stroke-width="1.5" />
      <text x="32" y="${yPostTop + 20}" fill="${fg}" font-family="${FONT_STACK}" font-size="22" font-weight="bold">${escRich(nome)} <tspan fill="${sub}" font-weight="normal">${escRich(handle)} · recente</tspan></text>
      ${postLinhas.map((ln, i) => `<text x="32" y="${yPostTop + 58 + i * 33}" fill="${fg}" font-family="${FONT_STACK}" font-size="24">${formatRichMentionsSvg(ln)}</text>`).join('')}
    `;
    yEnd = yPostTop + 64 + postLinhas.length * 33 + 18;
  }

  const h = yEnd;
  const bnPart = bnUri
    ? `<image href="${bnUri}" x="0" y="0" width="${w}" height="230" preserveAspectRatio="xMidYMid slice" />`
    : `<rect width="${w}" height="230" fill="url(#xpBn24)" />`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="xpBn24" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0f4c5c" /><stop offset="100%" stop-color="#1e1b4b" />
    </linearGradient>
    <clipPath id="xpAv24"><circle cx="94" cy="232" r="64" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="${bg}" />
  ${bnPart}
  ${avatarSvgV24(avUri, 94, 232, 64, nome, 'xpAv24', '#1e293b')}
  <circle cx="94" cy="232" r="64" fill="none" stroke="${bg}" stroke-width="6" />

  <text x="32" y="358" fill="${fg}" font-family="${FONT_STACK}" font-size="${fontSizeRichAuto(nome, 34, 22, 22)}" font-weight="bold">${escRich(nome)}</text>
  ${verificado ? verifiedBadgeV24(42 + nomeW, 333, 26, corVerificado) : ''}
  <text x="32" y="${yHandle}" fill="${sub}" font-family="${FONT_STACK}" font-size="23">${escRich(handle)}</text>

  ${bioLinhas.map((ln, i) => `<text x="32" y="${yBio + i * 32}" fill="${fg}" font-family="${FONT_STACK}" font-size="23">${formatRichMentionsSvg(ln)}</text>`).join('')}

  ${metaLinhas.map((ln, i) => `<text x="32" y="${yMetaStart + i * 32}" fill="${sub}" font-family="${FONT_STACK}" font-size="21">${escRich(ln)}</text>`).join('')}

  <text x="32" y="${yStats}" fill="${sub}" font-family="${FONT_STACK}" font-size="23"><tspan fill="${fg}" font-weight="bold">${escRich(seguindo)}</tspan> Seguindo    <tspan fill="${fg}" font-weight="bold">${escRich(seguidores)}</tspan> Seguidores</text>

  <rect x="32" y="${yBtns}" width="344" height="52" rx="26" fill="none" stroke="${border}" stroke-width="2" />
  <text x="204" y="${yBtns + 33}" text-anchor="middle" fill="${fg}" font-family="${FONT_STACK}" font-size="21" font-weight="bold">Compartilhar</text>
  <rect x="404" y="${yBtns}" width="344" height="52" rx="26" fill="none" stroke="${border}" stroke-width="2" />
  <text x="576" y="${yBtns + 33}" text-anchor="middle" fill="${fg}" font-family="${FONT_STACK}" font-size="21" font-weight="bold">Editar perfil</text>

  <text x="90" y="${yTabs}" text-anchor="middle" fill="${fg}" font-family="${FONT_STACK}" font-size="21" font-weight="bold">Posts</text>
  <rect x="36" y="${yTabs + 8}" width="108" height="4" rx="2" fill="#1d9bf0" />
  <text x="290" y="${yTabs}" text-anchor="middle" fill="${sub}" font-family="${FONT_STACK}" font-size="21">Respostas</text>
  <text x="510" y="${yTabs}" text-anchor="middle" fill="${sub}" font-family="${FONT_STACK}" font-size="21">Mídia</text>
  <text x="690" y="${yTabs}" text-anchor="middle" fill="${sub}" font-family="${FONT_STACK}" font-size="21">Curtidas</text>
  ${postSvg}
</svg>`;
  return svgToPng(svg);
}

/**
 * 2. PERFIL PRÓPRIO DO INSTAGRAM (Baseado fielmente na imagem 54: nota, pronomes, música, Encontrar pessoas & grade 3x3!)
 */
async function gerarPrintPerfilInsta_V24({
  usuario = 'usuario.oficial',
  nome = 'Usuário',
  pronome = '',
  bio = 'Perfil oficial no Instagram',
  nota = '',
  musica = '',
  postsCount = 0,
  seguidores = '120',
  seguindo = '80',
  verificado = false,
  temaClaro = false,
  avatarBuf = null,
  avatarUrl = null,
  sugestoes = [],
  fotosPosts = []
}) {
  const w = 780;
  const bg = temaClaro ? '#ffffff' : '#0c0f14';
  const cardBg = temaClaro ? '#f4f4f5' : '#161a22';
  const fg = temaClaro ? '#111111' : '#f8fafc';
  const sub = temaClaro ? '#52525b' : '#9ca3af';
  const border = temaClaro ? '#e4e4e7' : '#262b36';

  const avUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const handle = String(usuario || 'usuario').replace(/^@/, '');
  const bioLinhas = wrapRichLines(bio, 48, 4);

  let yBio = 290;
  const yAfterBio = yBio + bioLinhas.length * 30;
  const yMusica = musica ? yAfterBio + 14 : yAfterBio;
  const yBtns = musica ? yMusica + 54 : yAfterBio + 14;
  const ySugTitle = yBtns + 92;
  const temSug = sugestoes.length > 0;
  const yGridTabs = temSug ? ySugTitle + 286 : yBtns + 78;
  const yGrid = yGridTabs + 34;
  const temFotos = fotosPosts.length > 0;
  const gridRows = temFotos ? Math.min(2, Math.ceil(fotosPosts.length / 3)) : 1;
  const h = yGrid + gridRows * 256 + 24;

  // Render "Encontrar pessoas" cards
  let sugSvg = '';
  let sugDefs = '';
  if (temSug) {
    sugSvg += `<text x="28" y="${ySugTitle}" fill="${fg}" font-family="${FONT_STACK}" font-size="22" font-weight="bold">Encontrar pessoas</text>`;
    sugSvg += `<text x="${w - 28}" y="${ySugTitle}" text-anchor="end" fill="#6366f1" font-family="${FONT_STACK}" font-size="20" font-weight="bold">Ver tudo</text>`;
    for (let i = 0; i < Math.min(3, sugestoes.length); i++) {
      const s = sugestoes[i];
      const sx = 28 + i * 246;
      const sy = ySugTitle + 20;
      const sAvUri = s.avatarBuf ? bufferToDataUri(s.avatarBuf) : await urlToDataUri(s.avatarUrl);
      const cid = `igSug${i}`;
      sugDefs += `<clipPath id="${cid}"><circle cx="${sx + 116}" cy="${sy + 76}" r="50" /></clipPath>`;
      sugSvg += `
        <rect x="${sx}" y="${sy}" width="232" height="244" rx="16" fill="${cardBg}" stroke="${border}" stroke-width="1.5" />
        ${avatarSvgV24(sAvUri, sx + 116, sy + 76, 50, s.nome, cid, '#27272a')}
        <text x="${sx + 116}" y="${sy + 154}" text-anchor="middle" fill="${fg}" font-family="${FONT_STACK}" font-size="19" font-weight="bold">${escRich(String(s.nome || 'Perfil').slice(0, 16))}</text>
        <text x="${sx + 116}" y="${sy + 178}" text-anchor="middle" fill="${sub}" font-family="${FONT_STACK}" font-size="15">${escRich(String(s.sub || 'Sugestão').slice(0, 20))}</text>
        <rect x="${sx + 18}" y="${sy + 194}" width="196" height="36" rx="10" fill="#4f46e5" />
        <text x="${sx + 116}" y="${sy + 218}" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="17" font-weight="bold">Seguir</text>
      `;
    }
  }

  // Render 3-column post grid
  let gridSvg = '';
  let gridDefs = '';
  const cellW = 256;
  if (temFotos) {
    for (let i = 0; i < Math.min(6, fotosPosts.length); i++) {
      const row = Math.floor(i / 3), col = i % 3;
      const gx = 4 + col * 258, gy = yGrid + row * 258;
      const pUri = fotosPosts[i].fotoBuf ? bufferToDataUri(fotosPosts[i].fotoBuf) : null;
      const cid = `igG${i}`;
      if (pUri) {
        gridDefs += `<clipPath id="${cid}"><rect x="${gx}" y="${gy}" width="${cellW}" height="${cellW}" /></clipPath>`;
        gridSvg += `<image href="${pUri}" x="${gx}" y="${gy}" width="${cellW}" height="${cellW}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${cid})" />`;
      } else {
        gridSvg += `<rect x="${gx}" y="${gy}" width="${cellW}" height="${cellW}" fill="${cardBg}" stroke="${border}" />
          <text x="${gx + cellW/2}" y="${gy + cellW/2}" text-anchor="middle" fill="${sub}" font-family="${FONT_STACK}" font-size="18">${escRich(String(fotosPosts[i].texto || 'Post').slice(0, 18))}</text>`;
      }
    }
  } else {
    gridSvg = `
      <rect x="28" y="${yGrid + 24}" width="${w - 56}" height="180" rx="18" fill="${cardBg}" stroke="${border}" />
      <text x="${w/2}" y="${yGrid + 106}" text-anchor="middle" fill="${fg}" font-family="${FONT_STACK}" font-size="23" font-weight="bold">Ainda sem publicações</text>
      <text x="${w/2}" y="${yGrid + 144}" text-anchor="middle" fill="${sub}" font-family="${FONT_STACK}" font-size="18">Use !postarinsta para preencher seu feed!</text>
    `;
  }

  const notaSvg = nota ? `
    <rect x="34" y="88" width="176" height="58" rx="18" fill="${cardBg}" stroke="${border}" stroke-width="1.5" />
    <text x="122" y="122" text-anchor="middle" fill="${fg}" font-family="${FONT_STACK}" font-size="16">${escRich(nota.slice(0, 20))}</text>
  ` : '';

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <clipPath id="igPClip"><circle cx="106" cy="190" r="64" /></clipPath>
    ${sugDefs}
    ${gridDefs}
  </defs>
  <rect width="${w}" height="${h}" fill="${bg}" />

  <!-- Top Bar -->
  <text x="34" y="56" fill="${fg}" font-family="${FONT_STACK}" font-size="32" font-weight="bold">+</text>
  <text x="${w/2}" y="54" text-anchor="middle" fill="${fg}" font-family="${FONT_STACK}" font-size="25" font-weight="bold">🔒 ${escRich(handle)}</text>
  ${verificado ? verifiedBadgeV24(w/2 + estimateTextWidthPx(handle, 25)/2 + 24, 34, 22, 'azul') : ''}
  <text x="${w - 34}" y="56" text-anchor="end" fill="${fg}" font-family="${FONT_STACK}" font-size="28">☰</text>

  <!-- Avatar & Stats -->
  ${avatarSvgV24(avUri, 106, 190, 64, nome, 'igPClip', '#27272a')}
  <circle cx="106" cy="190" r="68" fill="none" stroke="#ec4899" stroke-width="3.5" />
  <circle cx="154" cy="236" r="18" fill="#ffffff" stroke="${bg}" stroke-width="3" />
  <text x="154" y="243" text-anchor="middle" fill="#000000" font-family="${FONT_STACK}" font-size="24" font-weight="bold">+</text>
  ${notaSvg}

  <text x="218" y="146" fill="${fg}" font-family="${FONT_STACK}" font-size="23" font-weight="bold">${escRich(nome)} ${pronome ? `<tspan fill="${sub}" font-weight="normal" font-size="19">${escRich(pronome)}</tspan>` : ''}</text>

  <text x="218" y="200" fill="${fg}" font-family="${FONT_STACK}" font-size="26" font-weight="bold">${escRich(String(postsCount))}</text>
  <text x="218" y="226" fill="${sub}" font-family="${FONT_STACK}" font-size="18">posts</text>

  <text x="378" y="200" fill="${fg}" font-family="${FONT_STACK}" font-size="26" font-weight="bold">${escRich(String(seguidores))}</text>
  <text x="378" y="226" fill="${sub}" font-family="${FONT_STACK}" font-size="18">seguidores</text>

  <text x="576" y="200" fill="${fg}" font-family="${FONT_STACK}" font-size="26" font-weight="bold">${escRich(String(seguindo))}</text>
  <text x="576" y="226" fill="${sub}" font-family="${FONT_STACK}" font-size="18">seguindo</text>

  <!-- Bio -->
  ${bioLinhas.map((ln, i) => `<text x="28" y="${yBio + i * 30}" fill="${fg}" font-family="${FONT_STACK}" font-size="21">${formatRichMentionsSvg(ln)}</text>`).join('')}

  <!-- Music Bar -->
  ${musica ? `<rect x="28" y="${yMusica}" width="${w - 56}" height="40" rx="12" fill="${cardBg}" />
    <text x="46" y="${yMusica + 27}" fill="${fg}" font-family="${FONT_STACK}" font-size="19" font-weight="bold">▷ ${escRich(musica.slice(0, 46))}</text>` : ''}

  <!-- Action Buttons -->
  <rect x="28" y="${yBtns}" width="328" height="48" rx="12" fill="${cardBg}" />
  <text x="192" y="${yBtns + 31}" text-anchor="middle" fill="${fg}" font-family="${FONT_STACK}" font-size="19" font-weight="bold">Editar perfil</text>
  <rect x="368" y="${yBtns}" width="328" height="48" rx="12" fill="${cardBg}" />
  <text x="532" y="${yBtns + 31}" text-anchor="middle" fill="${fg}" font-family="${FONT_STACK}" font-size="19" font-weight="bold">Compartilhar perfil</text>
  <rect x="708" y="${yBtns}" width="44" height="48" rx="12" fill="${cardBg}" />
  <text x="730" y="${yBtns + 31}" text-anchor="middle" fill="${fg}" font-family="${FONT_STACK}" font-size="20">👤+</text>

  <!-- Encontrar Pessoas -->
  ${sugSvg}

  <!-- Grid Tabs -->
  <line x1="0" y1="${yGridTabs - 18}" x2="${w}" y2="${yGridTabs - 18}" stroke="${border}" />
  <text x="130" y="${yGridTabs + 8}" text-anchor="middle" fill="${fg}" font-family="${FONT_STACK}" font-size="24">⊞</text>
  <rect x="65" y="${yGridTabs + 18}" width="130" height="3" fill="${fg}" />
  <text x="${w/2}" y="${yGridTabs + 8}" text-anchor="middle" fill="${sub}" font-family="${FONT_STACK}" font-size="24">⇄</text>
  <text x="${w - 130}" y="${yGridTabs + 8}" text-anchor="middle" fill="${sub}" font-family="${FONT_STACK}" font-size="24">🏷️</text>
  ${gridSvg}
</svg>`;
  return svgToPng(svg);
}

/**
 * 3. PERFIL PRÓPRIO DO TIKTOK (Layout oficial dark centrado!)
 */
async function gerarPrintPerfilTikTok_V24({
  nome = 'Criador',
  arroba = '@usuario',
  bio = 'Vídeos incríveis todos os dias',
  seguindo = '42',
  seguidores = '18.5K',
  curtidas = '240K',
  verificado = true,
  avatarBuf = null,
  avatarUrl = null,
  videos = []
}) {
  const w = 780;
  const avUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const handle = '@' + String(arroba || 'usuario').replace(/^@/, '');
  const bioLinhas = wrapRichLines(bio, 42, 4);
  const yBio = 468;
  const yTabs = yBio + bioLinhas.length * 30 + 26;
  const yGrid = yTabs + 24;
  const h = yGrid + 310;

  let vSvg = '';
  let vDefs = '';
  for (let i = 0; i < 3; i++) {
    const gx = 10 + i * 256;
    const item = videos[i];
    if (item?.fotoBuf) {
      const u = bufferToDataUri(item.fotoBuf);
      vDefs += `<clipPath id="ttG${i}"><rect x="${gx}" y="${yGrid}" width="248" height="286" rx="8" /></clipPath>`;
      vSvg += `<image href="${u}" x="${gx}" y="${yGrid}" width="248" height="286" preserveAspectRatio="xMidYMid slice" clip-path="url(#ttG${i})" />
        <text x="${gx + 14}" y="${yGrid + 268}" fill="#ffffff" font-family="${FONT_STACK}" font-size="18" font-weight="bold">▷ ${escRich(item.views || '14.2K')}</text>`;
    } else {
      vSvg += `<rect x="${gx}" y="${yGrid}" width="248" height="286" rx="8" fill="#18181b" stroke="#27272a" />
        <text x="${gx + 124}" y="${yGrid + 150}" text-anchor="middle" fill="#71717a" font-family="${FONT_STACK}" font-size="22">▷ Vídeo ${i + 1}</text>`;
    }
  }

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <clipPath id="ttPClip"><circle cx="${w/2}" cy="158" r="68" /></clipPath>
    ${vDefs}
  </defs>
  <rect width="${w}" height="${h}" fill="#0a0a0c" />
  <text x="${w/2}" y="54" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="25" font-weight="bold">${escRich(nome)}</text>

  ${avatarSvgV24(avUri, w/2, 158, 68, nome, 'ttPClip', '#27272a')}
  <circle cx="${w/2}" cy="158" r="70" fill="none" stroke="#fe2c55" stroke-width="3" />

  <text x="${w/2}" y="266" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="23" font-weight="bold">${escRich(handle)}</text>
  ${verificado ? verifiedBadgeV24(w/2 + estimateTextWidthPx(handle, 23)/2 + 12, 245, 22, 'azul') : ''}

  <!-- Stats -->
  <text x="190" y="324" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="26" font-weight="bold">${escRich(seguindo)}</text>
  <text x="190" y="350" text-anchor="middle" fill="#a1a1aa" font-family="${FONT_STACK}" font-size="18">Seguindo</text>

  <text x="${w/2}" y="324" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="26" font-weight="bold">${escRich(seguidores)}</text>
  <text x="${w/2}" y="350" text-anchor="middle" fill="#a1a1aa" font-family="${FONT_STACK}" font-size="18">Seguidores</text>

  <text x="${w - 190}" y="324" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="26" font-weight="bold">${escRich(curtidas)}</text>
  <text x="${w - 190}" y="350" text-anchor="middle" fill="#a1a1aa" font-family="${FONT_STACK}" font-size="18">Curtidas</text>

  <!-- Buttons -->
  <rect x="170" y="378" width="210" height="52" rx="10" fill="#fe2c55" />
  <text x="275" y="411" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="20" font-weight="bold">Seguir</text>
  <rect x="394" y="378" width="210" height="52" rx="10" fill="#27272a" />
  <text x="499" y="411" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="20" font-weight="bold">Mensagem</text>

  ${bioLinhas.map((ln, i) => `<text x="${w/2}" y="${yBio + i * 30}" text-anchor="middle" fill="#e4e4e7" font-family="${FONT_STACK}" font-size="20">${formatRichMentionsSvg(ln)}</text>`).join('')}

  <line x1="0" y1="${yTabs}" x2="${w}" y2="${yTabs}" stroke="#27272a" />
  <rect x="120" y="${yTabs - 3}" width="120" height="3" fill="#ffffff" />
  ${vSvg}
</svg>`;
  return svgToPng(svg);
}

/**
 * 4. PERFIL PRÓPRIO DO WHATSAPP (Dark Mode nativo!)
 */
async function gerarPrintPerfilWhatsApp_V24({ nome = 'Contato', numero = '+55 21 99999-9999', recado = 'Disponível', avatarBuf = null, avatarUrl = null }) {
  const w = 740, h = 680;
  const avUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const recLinhas = wrapRichLines(recado, 42, 3);
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs><clipPath id="waPClip"><circle cx="${w/2}" cy="164" r="88" /></clipPath></defs>
  <rect width="${w}" height="${h}" fill="#0b141a" />
  <text x="32" y="54" fill="#e9edef" font-family="${FONT_STACK}" font-size="26" font-weight="bold">←   Dados do contato</text>
  ${avatarSvgV24(avUri, w/2, 164, 88, nome, 'waPClip', '#005c4b')}
  <circle cx="${w/2}" cy="164" r="90" fill="none" stroke="#25d366" stroke-width="3" />
  <text x="${w/2}" y="302" text-anchor="middle" fill="#e9edef" font-family="${FONT_STACK}" font-size="${fontSizeRichAuto(nome, 34, 22, 22)}" font-weight="bold">${escRich(nome)}</text>
  <text x="${w/2}" y="340" text-anchor="middle" fill="#8696a0" font-family="${FONT_STACK}" font-size="22">${escRich(numero)}</text>

  <!-- Action buttons -->
  <rect x="64" y="376" width="186" height="82" rx="16" fill="#111b21" stroke="#233138" />
  <text x="157" y="428" text-anchor="middle" fill="#25d366" font-family="${FONT_STACK}" font-size="21" font-weight="bold">💬 Conversar</text>
  <rect x="276" y="376" width="186" height="82" rx="16" fill="#111b21" stroke="#233138" />
  <text x="369" y="428" text-anchor="middle" fill="#25d366" font-family="${FONT_STACK}" font-size="21" font-weight="bold">📞 Ligar</text>
  <rect x="488" y="376" width="186" height="82" rx="16" fill="#111b21" stroke="#233138" />
  <text x="581" y="428" text-anchor="middle" fill="#25d366" font-family="${FONT_STACK}" font-size="21" font-weight="bold">🎥 Vídeo</text>

  <rect x="28" y="488" width="${w - 56}" height="156" rx="18" fill="#111b21" stroke="#233138" />
  <text x="54" y="526" fill="#8696a0" font-family="${FONT_STACK}" font-size="18">Recado</text>
  ${recLinhas.map((ln, i) => `<text x="54" y="${564 + i * 32}" fill="#e9edef" font-family="${FONT_STACK}" font-size="23">${escRich(ln)}</text>`).join('')}
</svg>`;
  return svgToPng(svg);
}

/**
 * 5. PRINT TWEET & THREAD v24 (SEM LIMITE DE CARACTERES, @AZUL, FOTO/VÍDEO/ÁUDIO NAS RESPOSTAS, ZERO ESPAÇOS VAZIOS!)
 */
async function gerarPrintTweetThreadV24({ tweet, comentarios = [], repostadoPor = null, temaClaro = false }) {
  const w = 780;
  const bg = temaClaro ? '#ffffff' : '#000000';
  const fg = temaClaro ? '#0f1419' : '#e7e9ea';
  const sub = temaClaro ? '#536471' : '#71767b';
  const border = temaClaro ? '#eff3f4' : '#2f3336';

  const avUri = tweet.avatarBuf ? bufferToDataUri(tweet.avatarBuf) : await urlToDataUri(tweet.avatarUrl);
  const fotoUri = tweet.fotoBuf ? bufferToDataUri(tweet.fotoBuf) : null;
  const nome = String(tweet.nome || 'Usuário');
  const handle = '@' + String(tweet.arroba || 'usuario').replace(/^@/, '');
  const textoLinhas = wrapRichLines(tweet.texto || '', 36, 90);

  const topOffset = repostadoPor ? 42 : 0;
  const avCy = 66 + topOffset;
  const textStartY = 148 + topOffset;
  const textEndY = textStartY + textoLinhas.length * 40;

  let curY = textEndY + 8;
  let mediaSvg = '';
  let extraDefs = '';
  if (fotoUri) {
    const mediaH = 400;
    extraDefs += `<clipPath id="twM24"><rect x="32" y="${curY}" width="${w - 64}" height="${mediaH}" rx="20" /></clipPath>`;
    mediaSvg = `
      <image href="${fotoUri}" x="32" y="${curY}" width="${w - 64}" height="${mediaH}" preserveAspectRatio="xMidYMid slice" clip-path="url(#twM24)" />
      <rect x="32" y="${curY}" width="${w - 64}" height="${mediaH}" rx="20" fill="none" stroke="${border}" stroke-width="1.5" />
      ${tweet.ehVideo ? videoPlayOverlaySvg(32, curY, w - 64, mediaH, tweet.duracao || '0:15') : ''}
    `;
    curY += mediaH + 22;
  } else if (tweet.ehAudio) {
    mediaSvg = audioBubbleSvg(32, curY, w - 64, tweet.duracao || '0:14', '#1d9bf0');
    curY += 76;
  } else {
    curY += 12;
  }

  const metaY = curY + 18;
  const actY = metaY + 48;
  curY = actY + 26;

  // Replies (com suporte a texto sem limite + FOTO + VÍDEO + ÁUDIO!)
  let repliesSvg = '';
  const visiveis = comentarios.slice(-8);
  for (let i = 0; i < visiveis.length; i++) {
    const rep = visiveis[i];
    const rAvUri = rep.avatarBuf ? bufferToDataUri(rep.avatarBuf) : await urlToDataUri(rep.avatarUrl);
    const rNome = String(rep.nome || 'Membro');
    const rHandle = '@' + String(rep.arroba || 'user').replace(/^@/, '');
    const rLinhas = rep.texto ? wrapRichLines(rep.texto, 38, 40) : [];
    const rFotoUri = rep.fotoBuf ? bufferToDataUri(rep.fotoBuf) : null;
    const cid = `rpA24_${i}`;

    repliesSvg += `<line x1="26" y1="${curY}" x2="${w - 26}" y2="${curY}" stroke="${border}" stroke-width="1.2" />`;
    curY += 22;
    extraDefs += `<clipPath id="${cid}"><circle cx="62" cy="${curY + 24}" r="26" /></clipPath>`;
    repliesSvg += avatarSvgV24(rAvUri, 62, curY + 24, 26, rNome, cid, '#27272a');
    repliesSvg += `<text x="104" y="${curY + 18}" fill="${fg}" font-family="${FONT_STACK}" font-size="22" font-weight="bold">${escRich(rNome)} <tspan fill="${sub}" font-weight="normal" font-size="19">${escRich(rHandle)} · ${escRich(rep.tempo || 'agora')}</tspan></text>`;
    repliesSvg += `<text x="104" y="${curY + 44}" fill="${sub}" font-family="${FONT_STACK}" font-size="17">Respondendo a <tspan fill="#1d9bf0">${escRich(rep.respondendoA || handle)}</tspan></text>`;

    let ry = curY + 74;
    for (const ln of rLinhas) {
      repliesSvg += `<text x="104" y="${ry}" fill="${fg}" font-family="${FONT_STACK}" font-size="23">${formatRichMentionsSvg(ln)}</text>`;
      ry += 32;
    }
    if (rFotoUri) {
      const mcid = `rpM24_${i}`;
      const rh = 250;
      extraDefs += `<clipPath id="${mcid}"><rect x="104" y="${ry - 10}" width="${w - 138}" height="${rh}" rx="16" /></clipPath>`;
      repliesSvg += `<image href="${rFotoUri}" x="104" y="${ry - 10}" width="${w - 138}" height="${rh}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${mcid})" />`;
      if (rep.ehVideo) repliesSvg += videoPlayOverlaySvg(104, ry - 10, w - 138, rh, rep.duracao || '0:10');
      ry += rh + 12;
    } else if (rep.ehAudio) {
      repliesSvg += audioBubbleSvg(104, ry - 10, w - 160, rep.duracao || '0:09', '#1d9bf0');
      ry += 68;
    }
    curY = ry + 10;
  }

  const h = curY + 14;
  const nomeW = Math.min(480, estimateTextWidthPx(nome, 28));

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <clipPath id="twAv24"><circle cx="68" cy="${avCy}" r="36" /></clipPath>
    ${extraDefs}
  </defs>
  <rect width="${w}" height="${h}" fill="${bg}" />
  ${repostadoPor ? `<text x="58" y="34" fill="${sub}" font-family="${FONT_STACK}" font-size="19" font-weight="bold">🔁 ${escRich(repostadoPor)} republicou</text>` : ''}

  ${avatarSvgV24(avUri, 68, avCy, 36, nome, 'twAv24', '#27272a')}
  <text x="118" y="${avCy - 6}" fill="${fg}" font-family="${FONT_STACK}" font-size="28" font-weight="bold">${escRich(nome)}</text>
  ${tweet.verificado !== false ? verifiedBadgeV24(126 + nomeW, avCy - 29, 24, tweet.corVerificado || 'azul') : ''}
  <text x="118" y="${avCy + 26}" fill="${sub}" font-family="${FONT_STACK}" font-size="22">${escRich(handle)}</text>
  <text x="${w - 36}" y="${avCy + 8}" text-anchor="end" fill="${fg}" font-family="${FONT_STACK}" font-size="38" font-weight="bold">X</text>

  ${textoLinhas.map((ln, idx) => `<text x="32" y="${textStartY + idx * 40}" fill="${fg}" font-family="${FONT_STACK}" font-size="30">${formatRichMentionsSvg(ln)}</text>`).join('')}
  ${mediaSvg}

  <text x="32" y="${metaY}" fill="${sub}" font-family="${FONT_STACK}" font-size="21">${escRich(tweet.horaData || 'Agora')}  ·  <tspan fill="${fg}" font-weight="bold">${escRich(tweet.views || '42K')}</tspan> Views${comentarios.length ? `  ·  <tspan fill="#1d9bf0" font-weight="bold">${comentarios.length} respostas</tspan>` : ''}</text>
  <line x1="32" y1="${metaY + 18}" x2="${w - 32}" y2="${metaY + 18}" stroke="${border}" stroke-width="1.2" />

  <text x="48" y="${actY}" fill="${sub}" font-family="${FONT_STACK}" font-size="21">💬 ${comentarios.length || tweet.comentariosCount || 0}</text>
  <text x="220" y="${actY}" fill="${sub}" font-family="${FONT_STACK}" font-size="21">🔁 ${escRich(String(tweet.retweets || 0))}</text>
  <text x="410" y="${actY}" fill="#f91880" font-family="${FONT_STACK}" font-size="21">♥ ${escRich(String(tweet.curtidas || '1.2K'))}</text>
  <text x="610" y="${actY}" fill="${sub}" font-family="${FONT_STACK}" font-size="21">🔖 ${escRich(String(tweet.salvos || 18))}</text>

  ${repliesSvg}
</svg>`;
  return svgToPng(svg);
}

/**
 * 6. TIMELINE INTERATIVA (X / INSTAGRAM / TIKTOK — MISTURA POSTS REAIS + POSTS IA!)
 */
async function gerarPrintTimelineV24({ rede = 'x', posts = [], pagina = 1 }) {
  const w = 780;
  const ehInsta = rede === 'insta';
  const bg = ehInsta ? '#0c0f14' : '#000000';
  const fg = '#f8fafc';
  const sub = '#71767b';
  const border = '#27272a';
  const titRede = ehInsta ? 'Instagram · Feed' : (rede === 'tiktok' ? 'TikTok · Para Você' : 'X · Para Você');

  let curY = 92;
  let itemsSvg = '';
  let defs = '';

  for (let i = 0; i < posts.slice(0, 4).length; i++) {
    const p = posts[i];
    const avUri = p.avatarBuf ? bufferToDataUri(p.avatarBuf) : await urlToDataUri(p.avatarUrl);
    const phUri = p.fotoBuf ? bufferToDataUri(p.fotoBuf) : null;
    const linhas = wrapRichLines(p.texto || '', 40, 5);
    const cid = `tlA${i}`;

    itemsSvg += `<line x1="0" y1="${curY}" x2="${w}" y2="${curY}" stroke="${border}" stroke-width="1.5" />`;
    curY += 20;
    defs += `<clipPath id="${cid}"><circle cx="56" cy="${curY + 26}" r="26" /></clipPath>`;
    itemsSvg += avatarSvgV24(avUri, 56, curY + 26, 26, p.nome, cid, '#1e293b');

    const badgeTag = p.isIA ? '🤖 IA' : '✦ REAL';
    itemsSvg += `<text x="96" y="${curY + 20}" fill="${fg}" font-family="${FONT_STACK}" font-size="21" font-weight="bold">${escRich(String(p.nome || 'Usuário').slice(0, 22))} <tspan fill="${sub}" font-weight="normal" font-size="18">${escRich(p.arroba || '@user')} · ${escRich(p.tempo || 'agora')}</tspan></text>`;
    itemsSvg += `<rect x="${w - 134}" y="${curY + 2}" width="108" height="28" rx="14" fill="${p.isIA ? '#1e1b4b' : '#064e3b'}" />
      <text x="${w - 80}" y="${curY + 21}" text-anchor="middle" fill="${p.isIA ? '#a5b4fc' : '#6ee7b7'}" font-family="${FONT_STACK}" font-size="14" font-weight="bold">#${p.idNum} ${badgeTag}</text>`;

    let py = curY + 56;
    for (const ln of linhas) {
      itemsSvg += `<text x="96" y="${py}" fill="${fg}" font-family="${FONT_STACK}" font-size="22">${formatRichMentionsSvg(ln)}</text>`;
      py += 30;
    }
    if (phUri) {
      const mcid = `tlM${i}`;
      defs += `<clipPath id="${mcid}"><rect x="96" y="${py - 8}" width="${w - 126}" height="220" rx="16" /></clipPath>`;
      itemsSvg += `<image href="${phUri}" x="96" y="${py - 8}" width="${w - 126}" height="220" preserveAspectRatio="xMidYMid slice" clip-path="url(#${mcid})" />`;
      if (p.ehVideo) itemsSvg += videoPlayOverlaySvg(96, py - 8, w - 126, 220, p.duracao || '0:18');
      py += 230;
    }
    itemsSvg += `<text x="96" y="${py + 12}" fill="${sub}" font-family="${FONT_STACK}" font-size="18">💬 ${p.coments || 0}    🔁 ${p.rts || 0}    ♥ ${p.likes || '1.1K'}    👁️ ${p.views || '12K'}</text>`;
    curY = py + 32;
  }

  const h = curY + 46;
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>${defs}</defs>
  <rect width="${w}" height="${h}" fill="${bg}" />
  <text x="32" y="54" fill="${fg}" font-family="${FONT_STACK}" font-size="28" font-weight="bold">${escRich(titRede)}</text>
  <text x="${w - 32}" y="54" text-anchor="end" fill="#1d9bf0" font-family="${FONT_STACK}" font-size="20" font-weight="bold">Página ${pagina} · !rolartimeline</text>
  ${itemsSvg}
  <text x="${w/2}" y="${h - 16}" text-anchor="middle" fill="${sub}" font-family="${FONT_STACK}" font-size="15">Interaja: !curtirpost #ID · !republicar #ID · !respondertwitter #ID msg · !seguir @arroba</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 7. DM INTERATIVA ENTRE 2 PESSOAS (Sem overlap no selo azul, altura dinâmica limpa, texto + foto/vídeo/áudio!)
 */
async function gerarPrintDMInterativaV24({
  nomeOutro = 'Contato',
  arrobaOutro = '@contato',
  avatarBuf = null,
  avatarUrl = null,
  verificado = true,
  corVerificado = 'azul',
  entrouEm = 'Dezembro 2026',
  seguidores = '12K',
  mensagens = []
}) {
  const w = 740;
  const avUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const handle = '@' + String(arrobaOutro || 'contato').replace(/^@/, '');
  const nomeW = Math.min(340, estimateTextWidthPx(nomeOutro, 26));

  let yCur = 382;
  let bubbles = '';
  let defs = '';
  const vis = mensagens.slice(-8);

  for (let i = 0; i < vis.length; i++) {
    const m = vis[i];
    const isDir = m.lado === 'dir';
    const linhas = m.texto ? wrapRichLines(m.texto, 28, 12) : [];
    const fotoUri = m.fotoBuf ? bufferToDataUri(m.fotoBuf) : null;
    const maxLen = Math.max(...linhas.map(l => [...l].length), 6);
    const boxW = fotoUri ? 380 : (m.ehAudio ? 340 : Math.min(520, Math.max(170, maxLen * 16 + 52)));
    const bx = isDir ? (w - 28 - boxW) : 28;

    bubbles += `<text x="${isDir ? (w - 30) : 30}" y="${yCur}" text-anchor="${isDir ? 'end' : 'start'}" fill="#71767b" font-family="${FONT_STACK}" font-size="19">${escRich(m.autorNome ? `${m.autorNome} · ` : '')}${escRich(m.hora || 'agora')}</text>`;
    yCur += 14;

    if (fotoUri) {
      const cid = `dmM24_${i}`;
      defs += `<clipPath id="${cid}"><rect x="${bx}" y="${yCur}" width="${boxW}" height="240" rx="22" /></clipPath>`;
      bubbles += `<image href="${fotoUri}" x="${bx}" y="${yCur}" width="${boxW}" height="240" preserveAspectRatio="xMidYMid slice" clip-path="url(#${cid})" />`;
      if (m.ehVideo) bubbles += videoPlayOverlaySvg(bx, yCur, boxW, 240, m.duracao || '0:12');
      yCur += 252;
    } else if (m.ehAudio) {
      bubbles += audioBubbleSvg(bx, yCur, boxW, m.duracao || '0:10', isDir ? '#38bdf8' : '#1d9bf0');
      yCur += 72;
    }

    if (linhas.length && m.texto) {
      const boxH = 34 + linhas.length * 34;
      bubbles += `<rect x="${bx}" y="${yCur}" width="${boxW}" height="${boxH}" rx="24" fill="${isDir ? '#1d9bf0' : '#202327'}" />`;
      linhas.forEach((ln, idx) => {
        bubbles += `<text x="${bx + 24}" y="${yCur + 40 + idx * 34}" fill="${isDir ? '#ffffff' : '#e7e9ea'}" font-family="${FONT_STACK}" font-size="25">${escRich(ln)}</text>`;
      });
      yCur += boxH + 14;
    }
    if (isDir && i === vis.length - 1) {
      bubbles += `<text x="${w - 32}" y="${yCur + 12}" text-anchor="end" fill="#71767b" font-family="${FONT_STACK}" font-size="18">Visto</text>`;
      yCur += 24;
    }
    yCur += 18;
  }

  const h = Math.max(540, yCur + 108);
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <clipPath id="dmAv24"><circle cx="148" cy="64" r="36" /></clipPath>
    ${defs}
  </defs>
  <rect width="${w}" height="${h}" fill="#000000" />
  <circle cx="54" cy="64" r="30" fill="#0f1113" stroke="#2f3336" stroke-width="2" />
  <path d="M 60 52 L 46 64 L 60 76" fill="none" stroke="#ffffff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" />

  ${avatarSvgV24(avUri, 148, 64, 36, nomeOutro, 'dmAv24', '#27272a')}
  <text x="202" y="58" fill="#ffffff" font-family="${FONT_STACK}" font-size="26" font-weight="bold">${escRich(nomeOutro.slice(0, 20))}</text>
  ${verificado ? verifiedBadgeV24(212 + nomeW, 36, 23, corVerificado) : ''}
  <text x="202" y="90" fill="#71767b" font-family="${FONT_STACK}" font-size="21">${escRich(handle)}</text>

  <text x="${w/2}" y="196" text-anchor="middle" fill="#71767b" font-family="${FONT_STACK}" font-size="24">Entrou em ${escRich(entrouEm)}</text>
  <text x="${w/2}" y="236" text-anchor="middle" fill="#71767b" font-family="${FONT_STACK}" font-size="24"><tspan fill="#ffffff" font-weight="bold">${escRich(seguidores)}</tspan> Seguidores</text>
  <rect x="245" y="266" width="250" height="58" rx="29" fill="#16181c" stroke="#2f3336" stroke-width="2" />
  <text x="${w/2}" y="303" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="24" font-weight="bold">Ver Perfil</text>

  ${bubbles}

  <circle cx="54" cy="${h - 54}" r="30" fill="#16181c" stroke="#2f3336" stroke-width="2" />
  <text x="54" y="${h - 45}" text-anchor="middle" fill="#1d9bf0" font-family="${FONT_STACK}" font-size="30" font-weight="bold">+</text>
  <rect x="102" y="${h - 84}" width="530" height="60" rx="30" fill="#16181c" stroke="#2f3336" stroke-width="2" />
  <text x="134" y="${h - 46}" fill="#71767b" font-family="${FONT_STACK}" font-size="23">Responder com !responderdm...</text>
  <circle cx="${w - 54}" cy="${h - 54}" r="30" fill="#16181c" stroke="#2f3336" stroke-width="2" />
  <text x="${w - 54}" y="${h - 46}" text-anchor="middle" fill="#1d9bf0" font-family="${FONT_STACK}" font-size="24">🎤</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 8. CARD ENCONTRAR PESSOAS (DIRETÓRIO DE PERFIS CRIADOS!)
 */
async function gerarPrintEncontrarPessoasV24({ perfis = [] }) {
  const w = 820;
  const lista = perfis.slice(0, 8);
  const h = Math.max(280, 126 + lista.length * 102);
  let defs = '', rows = '';

  for (let i = 0; i < lista.length; i++) {
    const p = lista[i];
    const y = 104 + i * 100;
    const avUri = p.avatarBuf ? bufferToDataUri(p.avatarBuf) : await urlToDataUri(p.avatarUrl);
    const cid = `epAv${i}`;
    defs += `<clipPath id="${cid}"><circle cx="76" cy="${y + 42}" r="34" /></clipPath>`;
    rows += `
      <rect x="28" y="${y}" width="${w - 56}" height="86" rx="18" fill="#161a22" stroke="#262b36" />
      ${avatarSvgV24(avUri, 76, y + 42, 34, p.nome, cid, '#27272a')}
      <text x="128" y="${y + 34}" fill="#ffffff" font-family="${FONT_STACK}" font-size="22" font-weight="bold">${escRich(String(p.nome || 'Usuário').slice(0, 24))}</text>
      <text x="128" y="${y + 64}" fill="#9ca3af" font-family="${FONT_STACK}" font-size="18">${escRich(p.arroba || '@user')}  •  ${escRich(String(p.seguidores || '0'))} seguidores</text>
      <rect x="${w - 178}" y="${y + 22}" width="132" height="42" rx="12" fill="#4f46e5" />
      <text x="${w - 112}" y="${y + 49}" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="18" font-weight="bold">Seguir</text>
    `;
  }

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>${defs}</defs>
  <rect width="${w}" height="${h}" fill="#0c0f14" />
  <text x="32" y="54" fill="#ffffff" font-family="${FONT_STACK}" font-size="28" font-weight="bold">👥 Encontrar Pessoas</text>
  <text x="32" y="84" fill="#9ca3af" font-family="${FONT_STACK}" font-size="18">Perfis criados nas redes · Use !seguir @arroba ou !verperfilinsta @membro</text>
  ${rows}
</svg>`;
  return svgToPng(svg);
}

/**
 * 9. PRINT WHATSAPP CHAT INTERATIVO (!zapchat)
 */
async function gerarPrintWhatsAppChatV24({ titulo = 'Conversa', mensagens = [] }) {
  const w = 740;
  let y = 96;
  let body = '';
  for (const m of mensagens.slice(-7)) {
    const isDir = m.lado === 'dir';
    const linhas = wrapRichLines(m.texto || '', 34, 8);
    const maxL = Math.max(...linhas.map(l => [...l].length), 8);
    const bw = Math.min(540, Math.max(190, maxL * 15.5 + 48));
    const bh = 52 + linhas.length * 30;
    const bx = isDir ? (w - 28 - bw) : 28;
    body += `<rect x="${bx}" y="${y}" width="${bw}" height="${bh}" rx="18" fill="${isDir ? '#005c4b' : '#202c33'}" />`;
    if (!isDir) body += `<text x="${bx + 18}" y="${y + 26}" fill="#25d366" font-family="${FONT_STACK}" font-size="18" font-weight="bold">${escRich(m.autor || 'Contato')}</text>`;
    const startT = isDir ? (y + 34) : (y + 52);
    linhas.forEach((ln, idx) => {
      body += `<text x="${bx + 18}" y="${startT + idx * 30}" fill="#e9edef" font-family="${FONT_STACK}" font-size="22">${escRich(ln)}</text>`;
    });
    body += `<text x="${bx + bw - 14}" y="${y + bh - 10}" text-anchor="end" fill="#8696a0" font-family="${FONT_STACK}" font-size="14">${escRich(m.hora || 'agora')}${isDir ? ' ✓✓' : ''}</text>`;
    y += bh + 14;
  }
  const h = Math.max(260, y + 24);
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <rect width="${w}" height="${h}" fill="#0b141a" />
  <rect width="${w}" height="72" fill="#202c33" />
  <text x="28" y="46" fill="#e9edef" font-family="${FONT_STACK}" font-size="25" font-weight="bold">←  ${escRich(titulo.slice(0, 30))}</text>
  ${body}
</svg>`;
  return svgToPng(svg);
}

module.exports = {
  gerarPrintPerfilX_V24,
  gerarPrintPerfilInsta_V24,
  gerarPrintPerfilTikTok_V24,
  gerarPrintPerfilWhatsApp_V24,
  gerarPrintTweetThreadV24,
  gerarPrintTimelineV24,
  gerarPrintDMInterativaV24,
  gerarPrintEncontrarPessoasV24,
  gerarPrintWhatsAppChatV24,
  lerBufPath
};
