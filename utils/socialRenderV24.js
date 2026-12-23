const { getImageDimensions } = require('./imageDims');
const fs = require('fs');
const path = require('path');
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

const FONT_STACK = FONT_CLEAN;
const AI_AVATARS_DIR = path.join(__dirname, '..', 'assets', 'ai_avatars');
if (!fs.existsSync(AI_AVATARS_DIR)) fs.mkdirSync(AI_AVATARS_DIR, { recursive: true });

// Paletas e estilos únicos para gerar fotos de perfil estilizadas de cada persona de IA!
const AI_AVATAR_STYLES = {
  '@centralnewsbr':  { c1: '#b91c1c', c2: '#1e1b4b', acc: '#facc15', sym: 'TV',  tipo: 'news' },
  '@cineseriesofc':  { c1: '#7c3aed', c2: '#0f172a', acc: '#f472b6', sym: '★',   tipo: 'cinema' },
  '@dudinha_txt':    { c1: '#ec4899', c2: '#4c1d95', acc: '#fbcfe8', sym: 'D',   tipo: 'girl' },
  '@rafa_play':      { c1: '#0284c7', c2: '#0f172a', acc: '#38bdf8', sym: 'R',   tipo: 'gamer' },
  '@mundomusicabr':  { c1: '#0d9488', c2: '#134e4a', acc: '#48f5c7', sym: '♪',   tipo: 'music' },
  '@clarinha_off':   { c1: '#f43f5e', c2: '#3b0764', acc: '#fde047', sym: 'C',   tipo: 'girl' },
  '@pedro_real01':   { c1: '#1d4ed8', c2: '#111827', acc: '#60a5fa', sym: 'P',   tipo: 'boy' },
  '@sofi.vibes':     { c1: '#a855f7', c2: '#831843', acc: '#f9a8d4', sym: 'S',   tipo: 'girl' },
  '@lucaz_br':       { c1: '#059669', c2: '#064e3b', acc: '#6ee7b7', sym: 'L',   tipo: 'boy' },
  '@bianca_txt':     { c1: '#d946ef', c2: '#312e81', acc: '#f0abfc', sym: 'B',   tipo: 'girl' },
  '@chefemcasa':     { c1: '#ea580c', c2: '#431407', acc: '#fdba74', sym: '★',   tipo: 'food' },
  '@viagensbr':      { c1: '#0891b2', c2: '#0c4a6e', acc: '#67e8f9', sym: '✈',   tipo: 'travel' },
  '@esteticadiaria': { c1: '#db2777', c2: '#1f2937', acc: '#fbcfe8', sym: '✦',   tipo: 'art' }
};

function obterAvatarPersonaIA(arroba, nome = 'IA') {
  const key = String(arroba || nome || 'ia').toLowerCase().trim();
  const safe = key.replace(/[^a-z0-9]/g, '_') || 'ia_default';
  const cachePath = path.join(AI_AVATARS_DIR, `av_${safe}.png`);
  if (fs.existsSync(cachePath)) {
    try { return fs.readFileSync(cachePath); } catch {}
  }

  const st = AI_AVATAR_STYLES[key] || {
    c1: ['#0f766e', '#7c3aed', '#be123c', '#1d4ed8', '#c2410c'][safe.length % 5],
    c2: '#0f172a',
    acc: '#fde047',
    sym: (String(nome || 'I')[0] || 'I').toUpperCase(),
    tipo: 'person'
  };

  // Gera avatar ilustrado estilizado em alta nitidez (retrato moderno ou ícone de portal!)
  const ilustra = (st.tipo === 'girl' || st.tipo === 'boy' || st.tipo === 'gamer' || st.tipo === 'person')
    ? `
      <circle cx="100" cy="78" r="34" fill="#fde6d2" />
      <path d="M 52 178 Q 100 122 148 178 Z" fill="${st.acc}" fill-opacity="0.92" />
      ${st.tipo === 'girl'
        ? `<path d="M 60 76 Q 62 34 100 34 Q 138 34 140 76 L 146 116 Q 130 98 128 74 Q 100 56 72 74 Q 70 98 54 116 Z" fill="#1e1b4b" />`
        : `<path d="M 64 74 Q 68 38 100 38 Q 132 38 136 74 Q 118 54 100 56 Q 82 54 64 74 Z" fill="#18181b" />`}
      <circle cx="88" cy="78" r="4" fill="#18181b" />
      <circle cx="112" cy="78" r="4" fill="#18181b" />
      <path d="M 91 92 Q 100 100 109 92" fill="none" stroke="#9f1239" stroke-width="3" stroke-linecap="round" />
      ${st.tipo === 'gamer' ? `<path d="M 62 74 A 38 38 0 0 1 138 74" fill="none" stroke="#38bdf8" stroke-width="6" /><rect x="56" y="66" width="12" height="24" rx="5" fill="#38bdf8" /><rect x="132" y="66" width="12" height="24" rx="5" fill="#38bdf8" />` : ''}
    `
    : `
      <circle cx="100" cy="100" r="62" fill="#000000" fill-opacity="0.28" stroke="${st.acc}" stroke-width="5" />
      <text x="100" y="122" text-anchor="middle" fill="${st.acc}" font-family="${FONT_STACK}" font-size="60" font-weight="bold">${escRich(st.sym)}</text>
    `;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200">
  <defs>
    <linearGradient id="aBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${st.c1}" />
      <stop offset="100%" stop-color="${st.c2}" />
    </linearGradient>
  </defs>
  <rect width="200" height="200" fill="url(#aBg)" />
  <circle cx="165" cy="35" r="40" fill="${st.acc}" fill-opacity="0.16" />
  <circle cx="35" cy="165" r="32" fill="#ffffff" fill-opacity="0.08" />
  ${ilustra}
</svg>`;
  const png = svgToPng(svg, { natal: false });
  if (png) {
    try { fs.writeFileSync(cachePath, png); } catch {}
  }
  return png;
}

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

function verifiedBadgeV24(x, y, size = 24, cor = 'azul') {
  const fill = cor === 'ouro' || cor === 'gold' ? '#eab308' : (cor === 'cinza' || cor === 'gray' ? '#94a3b8' : '#1d9bf0');
  const r = size / 2;
  return `
    <g transform="translate(${x.toFixed(1)}, ${y.toFixed(1)})">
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
 * 1. PERFIL X / TWITTER v25 (Full-Color Twemoji, Zero Overlap no Selo, Números Limpos!)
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
  await prepararEmojisTexto(nome, bio, local, ultimoPost, '📍🔗🎂📅');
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

  const nomeSize = fontSizeRichAuto(nome, 33, 21, 21);
  const nomeRender = renderLinhaColoridaSvg({ texto: nome, x: 32, y: 356, fontSize: nomeSize, fill: fg, fontWeight: 'bold' });
  const badgeX = Math.min(w - 64, 32 + nomeRender.widthPx + 20);

  const yHandle = 386;
  const yBio = yHandle + 36;
  let y = yBio + bioLinhas.length * 30 + 6;

  const metaLinhas = [];
  if (local) metaLinhas.push(`📍 ${local}`);
  if (link) metaLinhas.push(`🔗 ${link}`);
  if (nasceu) metaLinhas.push(`🎂 Nasceu em ${nasceu}`);
  metaLinhas.push(`📅 Participa desde ${entrou}`);

  const yMetaStart = y + 6;
  y = yMetaStart + metaLinhas.length * 32 + 12;
  const yStats = y + 6;
  const yBtns = yStats + 20;
  const yTabs = yBtns + 78;
  let yEnd = yTabs + 18;

  let postSvg = '';
  if (postLinhas.length) {
    const yPostTop = yTabs + 36;
    const pHead = renderLinhaColoridaSvg({ texto: nome, x: 32, y: yPostTop + 20, fontSize: 22, fill: fg, fontWeight: 'bold' });
    const hX = Math.min(w - 220, 32 + pHead.widthPx + 10);
    postSvg = `
      <line x1="0" y1="${yTabs + 12}" x2="${w}" y2="${yTabs + 12}" stroke="${border}" stroke-width="1.5" />
      ${pHead.svg}
      <text x="${hX}" y="${yPostTop + 20}" fill="${sub}" font-family="${FONT_STACK}" font-size="20">${escRich(handle)} · recente</text>
      ${postLinhas.map((ln, i) => renderLinhaColoridaSvg({ texto: ln, x: 32, y: yPostTop + 58 + i * 33, fontSize: 24, fill: fg, highlightMentions: true }).svg).join('')}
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

  ${nomeRender.svg}
  ${verificado ? verifiedBadgeV24(badgeX, 356 - nomeSize * 0.78, 25, corVerificado) : ''}
  <text x="32" y="${yHandle}" fill="${sub}" font-family="${FONT_STACK}" font-size="22">${escRich(handle)}</text>

  ${bioLinhas.map((ln, i) => renderLinhaColoridaSvg({ texto: ln, x: 32, y: yBio + i * 32, fontSize: 23, fill: fg, highlightMentions: true }).svg).join('')}
  ${metaLinhas.map((ln, i) => renderLinhaColoridaSvg({ texto: ln, x: 32, y: yMetaStart + i * 32, fontSize: 21, fill: sub }).svg).join('')}

  <text x="32" y="${yStats}" fill="${sub}" font-family="${FONT_STACK}" font-size="22"><tspan fill="${fg}" font-weight="bold">${escRich(seguindo)}</tspan> Seguindo    <tspan fill="${fg}" font-weight="bold">${escRich(seguidores)}</tspan> Seguidores</text>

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
  return svgToPng(svg, { natal: false });
}

/**
 * 2. PERFIL PRÓPRIO DO INSTAGRAM v25 (Full-Color Twemoji + Sugestões com Foto!)
 */
async function gerarPrintPerfilInsta_V24({
  usuario = 'usuario.oficial',
  nome = 'Usuário',
  pronome = '',
  categoria = 'Criador de conteúdo digital',
  bio = 'Perfil oficial no Instagram',
  link = '',
  nota = '',
  musica = '',
  destaques = ['Destaques', 'Edits', 'Favoritos', 'Momentos'],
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
  await prepararEmojisTexto(nome, categoria, bio, link, nota, musica, ...(destaques || []));
  const w = 780;
  const bg = temaClaro ? '#ffffff' : '#0b0e13';
  const cardBg = temaClaro ? '#f4f4f5' : '#21262e';
  const fg = temaClaro ? '#111111' : '#f8fafc';
  const sub = temaClaro ? '#52525b' : '#9ca3af';
  const border = temaClaro ? '#e4e4e7' : '#262b36';

  const avUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const handle = String(usuario || 'usuario').replace(/^@/, '');
  const bioLinhas = wrapRichLines(bio, 48, 5);

  let yCur = 276;
  const catSvg = categoria ? `<text x="28" y="${yCur}" fill="${sub}" font-family="${FONT_STACK}" font-size="20">${escRich(categoria.slice(0, 38))}</text>` : '';
  if (categoria) yCur += 30;

  const bioSvg = bioLinhas.map((ln, i) =>
    renderLinhaColoridaSvg({ texto: ln, x: 28, y: yCur + i * 30, fontSize: 21, fill: fg, highlightMentions: true, mentionColor: '#93c5fd' }).svg
  ).join('');
  yCur += bioLinhas.length * 30 + 6;

  const linkSvg = link ? `<text x="28" y="${yCur + 14}" fill="#93c5fd" font-family="${FONT_STACK}" font-size="20" font-weight="bold">🔗 ${escRich(link.slice(0, 44))}</text>` : '';
  if (link) yCur += 32;

  const musSvg = musica ? `
    <rect x="28" y="${yCur + 4}" width="${w - 56}" height="38" rx="10" fill="${cardBg}" />
    ${renderLinhaColoridaSvg({ texto: `♪ ${musica.slice(0, 44)}`, x: 46, y: yCur + 30, fontSize: 18, fill: fg, fontWeight: 'bold' }).svg}
  ` : '';
  if (musica) yCur += 48;

  const yBtns = yCur + 12;
  const yDest = yBtns + 74;

  // Destaques (Highlights) circles — Fiel ao print 95!
  const destList = (Array.isArray(destaques) && destaques.length ? destaques : ['Destaques', 'Edits', 'Favoritos', 'Momentos']).slice(0, 4);
  const destCores = ['#f472b6', '#a855f7', '#38bdf8', '#fb923c'];
  const destIcons = ['★', '✦', '♡', '♪'];
  let destSvg = '';
  for (let i = 0; i < destList.length; i++) {
    const cx = 92 + i * 192;
    const cy = yDest + 52;
    destSvg += `
      <circle cx="${cx}" cy="${cy}" r="50" fill="none" stroke="${border}" stroke-width="3" />
      <circle cx="${cx}" cy="${cy}" r="43" fill="${destCores[i % destCores.length]}" fill-opacity="0.24" />
      <text x="${cx}" y="${cy + 13}" text-anchor="middle" fill="${destCores[i % destCores.length]}" font-family="${FONT_STACK}" font-size="34" font-weight="bold">${destIcons[i % destIcons.length]}</text>
      <text x="${cx}" y="${cy + 74}" text-anchor="middle" fill="${fg}" font-family="${FONT_STACK}" font-size="18">${escRich(String(destList[i]).slice(0, 14))}</text>`;
  }

  const yTabs = yDest + 158;
  const yGrid = yTabs + 26;
  const temFotos = fotosPosts.length > 0;
  const gridRows = temFotos ? Math.min(2, Math.ceil(fotosPosts.length / 3)) : 1;
  const h = yGrid + gridRows * 258 + 18;

  let gridSvg = '', gridDefs = '';
  const cellW = 256;
  if (temFotos) {
    for (let i = 0; i < Math.min(6, fotosPosts.length); i++) {
      const row = Math.floor(i / 3), col = i % 3;
      const gx = 3 + col * 259, gy = yGrid + row * 259;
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
      <rect x="28" y="${yGrid + 24}" width="${w - 56}" height="186" rx="18" fill="${cardBg}" stroke="${border}" />
      <text x="${w/2}" y="${yGrid + 106}" text-anchor="middle" fill="${fg}" font-family="${FONT_STACK}" font-size="23" font-weight="bold">Ainda sem publicações</text>
      <text x="${w/2}" y="${yGrid + 144}" text-anchor="middle" fill="${sub}" font-family="${FONT_STACK}" font-size="18">Use !postarinsta para montar seu feed! (10 posts = Verificado ✓)</text>
    `;
  }

  const headRen = renderLinhaColoridaSvg({ texto: handle, x: 88, y: 54, fontSize: 27, fill: fg, fontWeight: 'bold' });
  const nomeRen = renderLinhaColoridaSvg({ texto: nome, x: 220, y: 138, fontSize: 24, fill: fg, fontWeight: 'bold' });
  const notaSvg = nota ? `
    <rect x="26" y="84" width="174" height="52" rx="18" fill="${cardBg}" stroke="${border}" stroke-width="1.5" />
    ${renderLinhaColoridaSvg({ texto: nota.slice(0, 18), x: 113, y: 116, fontSize: 16, fill: fg, anchor: 'middle' }).svg}
  ` : '';

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <clipPath id="igPClip"><circle cx="106" cy="176" r="64" /></clipPath>
    <linearGradient id="igRing" x1="0%" y1="100%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#facc15" /><stop offset="50%" stop-color="#ec4899" /><stop offset="100%" stop-color="#8b5cf6" />
    </linearGradient>
    ${gridDefs}
  </defs>
  <rect width="${w}" height="${h}" fill="${bg}" />

  <!-- Authentic Top Bar (← username + 🔔 ⋮) -->
  <path d="M 52 44 L 32 44 M 42 34 L 32 44 L 42 54" fill="none" stroke="${fg}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" />
  ${headRen.svg}
  ${verificado ? verifiedBadgeV24(88 + headRen.widthPx + 10, 34, 22, 'azul') : ''}
  <circle cx="${w - 30}" cy="34" r="3" fill="${fg}" />
  <circle cx="${w - 30}" cy="44" r="3" fill="${fg}" />
  <circle cx="${w - 30}" cy="54" r="3" fill="${fg}" />

  <!-- Avatar + Story Ring + Stats -->
  ${avatarSvgV24(avUri, 106, 176, 64, nome, 'igPClip', '#27272a')}
  <circle cx="106" cy="176" r="68" fill="none" stroke="url(#igRing)" stroke-width="4" />
  ${notaSvg}

  ${nomeRen.svg}
  ${pronome ? `<text x="${Math.min(w - 90, 220 + nomeRen.widthPx + 10)}" y="138" fill="${sub}" font-family="${FONT_STACK}" font-size="20">${escRich(pronome)}</text>` : ''}

  <text x="220" y="192" fill="${fg}" font-family="${FONT_STACK}" font-size="25" font-weight="bold">${escRich(String(postsCount))}</text>
  <text x="220" y="218" fill="${sub}" font-family="${FONT_STACK}" font-size="18">posts</text>

  <text x="380" y="192" fill="${fg}" font-family="${FONT_STACK}" font-size="25" font-weight="bold">${escRich(String(seguidores))}</text>
  <text x="380" y="218" fill="${sub}" font-family="${FONT_STACK}" font-size="18">seguidores</text>

  <text x="576" y="192" fill="${fg}" font-family="${FONT_STACK}" font-size="25" font-weight="bold">${escRich(String(seguindo))}</text>
  <text x="576" y="218" fill="${sub}" font-family="${FONT_STACK}" font-size="18">seguindo</text>

  <!-- Category + Bio + Link + Music -->
  ${catSvg}
  ${bioSvg}
  ${linkSvg}
  ${musSvg}

  <!-- Buttons Row -->
  <rect x="28" y="${yBtns}" width="322" height="48" rx="12" fill="${cardBg}" />
  <text x="189" y="${yBtns + 31}" text-anchor="middle" fill="${fg}" font-family="${FONT_STACK}" font-size="19" font-weight="bold">Editar perfil</text>
  <rect x="362" y="${yBtns}" width="322" height="48" rx="12" fill="${cardBg}" />
  <text x="523" y="${yBtns + 31}" text-anchor="middle" fill="${fg}" font-family="${FONT_STACK}" font-size="19" font-weight="bold">Compartilhar</text>
  <rect x="696" y="${yBtns}" width="56" height="48" rx="12" fill="${cardBg}" />
  <text x="724" y="${yBtns + 31}" text-anchor="middle" fill="${fg}" font-family="${FONT_STACK}" font-size="22">+</text>

  <!-- Destaques (Highlights) -->
  ${destSvg}

  <!-- 4 Official Tabs (Grid, Reels, Reposts, Tagged) -->
  <line x1="0" y1="${yTabs - 22}" x2="${w}" y2="${yTabs - 22}" stroke="${border}" />
  <text x="98" y="${yTabs + 6}" text-anchor="middle" fill="${fg}" font-family="${FONT_STACK}" font-size="26">⊞</text>
  <rect x="36" y="${yTabs + 18}" width="124" height="3.5" fill="${fg}" />
  <text x="292" y="${yTabs + 6}" text-anchor="middle" fill="${sub}" font-family="${FONT_STACK}" font-size="24">▷</text>
  <text x="488" y="${yTabs + 6}" text-anchor="middle" fill="${sub}" font-family="${FONT_STACK}" font-size="25">⇄</text>
  <text x="682" y="${yTabs + 6}" text-anchor="middle" fill="${sub}" font-family="${FONT_STACK}" font-size="24">◉</text>
  ${gridSvg}
</svg>`;
  return svgToPng(svg, { natal: false });
}

/**
 * 3. PERFIL PRÓPRIO DO TIKTOK v25 (Full-Color Twemoji + Zero Overlap!)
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
  await prepararEmojisTexto(nome, bio);
  const w = 780;
  const avUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const handle = '@' + String(arroba || 'usuario').replace(/^@/, '');
  const bioLinhas = wrapRichLines(bio, 42, 4);
  const yBio = 468;
  const yTabs = yBio + bioLinhas.length * 30 + 26;
  const yGrid = yTabs + 24;
  const h = yGrid + 310;

  let vSvg = '', vDefs = '';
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

  const nomeRen = renderLinhaColoridaSvg({ texto: nome, x: w/2, y: 54, fontSize: 25, fill: '#ffffff', fontWeight: 'bold', anchor: 'middle' });
  const handleRen = renderLinhaColoridaSvg({ texto: handle, x: w/2, y: 266, fontSize: 23, fill: '#ffffff', fontWeight: 'bold', anchor: 'middle' });

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <clipPath id="ttPClip"><circle cx="${w/2}" cy="158" r="68" /></clipPath>
    ${vDefs}
  </defs>
  <rect width="${w}" height="${h}" fill="#0a0a0c" />
  ${nomeRen.svg}

  ${avatarSvgV24(avUri, w/2, 158, 68, nome, 'ttPClip', '#27272a')}
  <circle cx="${w/2}" cy="158" r="70" fill="none" stroke="#fe2c55" stroke-width="3" />

  ${handleRen.svg}
  ${verificado ? verifiedBadgeV24(w/2 + handleRen.widthPx/2 + 10, 245, 22, 'azul') : ''}

  <text x="190" y="324" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="26" font-weight="bold">${escRich(seguindo)}</text>
  <text x="190" y="350" text-anchor="middle" fill="#a1a1aa" font-family="${FONT_STACK}" font-size="18">Seguindo</text>

  <text x="${w/2}" y="324" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="26" font-weight="bold">${escRich(seguidores)}</text>
  <text x="${w/2}" y="350" text-anchor="middle" fill="#a1a1aa" font-family="${FONT_STACK}" font-size="18">Seguidores</text>

  <text x="${w - 190}" y="324" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="26" font-weight="bold">${escRich(curtidas)}</text>
  <text x="${w - 190}" y="350" text-anchor="middle" fill="#a1a1aa" font-family="${FONT_STACK}" font-size="18">Curtidas</text>

  <rect x="170" y="378" width="210" height="52" rx="10" fill="#fe2c55" />
  <text x="275" y="411" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="20" font-weight="bold">Seguir</text>
  <rect x="394" y="378" width="210" height="52" rx="10" fill="#27272a" />
  <text x="499" y="411" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="20" font-weight="bold">Mensagem</text>

  ${bioLinhas.map((ln, i) => renderLinhaColoridaSvg({ texto: ln, x: w/2, y: yBio + i * 30, fontSize: 20, fill: '#e4e4e7', anchor: 'middle', highlightMentions: true }).svg).join('')}

  <line x1="0" y1="${yTabs}" x2="${w}" y2="${yTabs}" stroke="#27272a" />
  <rect x="120" y="${yTabs - 3}" width="120" height="3" fill="#ffffff" />
  ${vSvg}
</svg>`;
  return svgToPng(svg, { natal: false });
}

/**
 * 4. PERFIL PRÓPRIO DO WHATSAPP v25
 */
async function gerarPrintPerfilWhatsApp_V24({ nome = 'Contato', numero = '+55 21 99999-9999', recado = 'Disponível', avatarBuf = null, avatarUrl = null }) {
  await prepararEmojisTexto(nome, recado, '💬📞🎥');
  const w = 740, h = 680;
  const avUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const recLinhas = wrapRichLines(recado, 42, 3);
  const nomeRen = renderLinhaColoridaSvg({ texto: nome, x: w/2, y: 302, fontSize: fontSizeRichAuto(nome, 34, 22, 22), fill: '#e9edef', fontWeight: 'bold', anchor: 'middle' });

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs><clipPath id="waPClip"><circle cx="${w/2}" cy="164" r="88" /></clipPath></defs>
  <rect width="${w}" height="${h}" fill="#0b141a" />
  <text x="32" y="54" fill="#e9edef" font-family="${FONT_STACK}" font-size="26" font-weight="bold">←   Dados do contato</text>
  ${avatarSvgV24(avUri, w/2, 164, 88, nome, 'waPClip', '#005c4b')}
  <circle cx="${w/2}" cy="164" r="90" fill="none" stroke="#25d366" stroke-width="3" />
  ${nomeRen.svg}
  <text x="${w/2}" y="340" text-anchor="middle" fill="#8696a0" font-family="${FONT_STACK}" font-size="22">${escRich(numero)}</text>

  <rect x="64" y="376" width="186" height="82" rx="16" fill="#111b21" stroke="#233138" />
  ${renderLinhaColoridaSvg({ texto: '💬 Conversar', x: 157, y: 428, fontSize: 20, fill: '#25d366', fontWeight: 'bold', anchor: 'middle' }).svg}
  <rect x="276" y="376" width="186" height="82" rx="16" fill="#111b21" stroke="#233138" />
  ${renderLinhaColoridaSvg({ texto: '📞 Ligar', x: 369, y: 428, fontSize: 20, fill: '#25d366', fontWeight: 'bold', anchor: 'middle' }).svg}
  <rect x="488" y="376" width="186" height="82" rx="16" fill="#111b21" stroke="#233138" />
  ${renderLinhaColoridaSvg({ texto: '🎥 Vídeo', x: 581, y: 428, fontSize: 20, fill: '#25d366', fontWeight: 'bold', anchor: 'middle' }).svg}

  <rect x="28" y="488" width="${w - 56}" height="156" rx="18" fill="#111b21" stroke="#233138" />
  <text x="54" y="526" fill="#8696a0" font-family="${FONT_STACK}" font-size="18">Recado</text>
  ${recLinhas.map((ln, i) => renderLinhaColoridaSvg({ texto: ln, x: 54, y: 564 + i * 32, fontSize: 23, fill: '#e9edef' }).svg).join('')}
</svg>`;
  return svgToPng(svg, { natal: false });
}

/**
 * 5. PRINT TWEET & THREAD v25 (Full-Color Twemoji, Zero Overlap, Zero Clipping, Avatares nas IAs!)
 */
function calcularCaixaImagemProporcional(buf, maxW, maxH, defaultH = 400) {
  const dims = buf ? getImageDimensions(buf) : null;
  if (!dims || !dims.width || !dims.height) return { drawW: maxW, drawH: defaultH };
  const ratio = dims.width / dims.height;
  let drawW = maxW;
  let drawH = Math.round(drawW / ratio);
  if (drawH > maxH) {
    drawH = maxH;
    drawW = Math.round(drawH * ratio);
  }
  if (drawW > maxW) {
    drawW = maxW;
    drawH = Math.round(drawW / ratio);
  }
  return { drawW: Math.max(180, drawW), drawH: Math.max(150, drawH) };
}

async function gerarPrintTweetThreadV24({ tweet, comentarios = [], repostadoPor = null, temaClaro = false, paraVideoOverlay = false }) {
  const todosTextos = [
    tweet.nome, tweet.texto, repostadoPor, '💬🔁🔖👎',
    ...comentarios.slice(-8).flatMap(r => [r.nome, r.texto])
  ];
  await prepararEmojisTexto(...todosTextos);

  const w = 780;
  const bg = temaClaro ? '#ffffff' : '#000000';
  const fg = temaClaro ? '#0f1419' : '#e7e9ea';
  const sub = temaClaro ? '#536471' : '#71767b';
  const border = temaClaro ? '#eff3f4' : '#2f3336';

  const avUri = tweet.avatarBuf ? bufferToDataUri(tweet.avatarBuf) : await urlToDataUri(tweet.avatarUrl);
  const fotoUri = tweet.fotoBuf ? bufferToDataUri(tweet.fotoBuf) : null;
  const fotoUri2 = tweet.fotoBuf2 ? bufferToDataUri(tweet.fotoBuf2) : null;
  const nome = String(tweet.nome || 'Usuário');
  const handle = '@' + String(tweet.arroba || 'usuario').replace(/^@/, '');
  const textoLinhas = wrapRichLines(tweet.texto || '', 36, 90);

  const topOffset = repostadoPor ? 42 : 0;
  const avCy = 66 + topOffset;
  const textStartY = 132 + topOffset;
  const textEndY = textStartY + (textoLinhas.length - 1) * 38 + 14;

  let curY = textEndY + 8;
  let mediaSvg = '';
  let extraDefs = '';
  let videoBox = null;

  if (paraVideoOverlay && tweet.ehVideo) {
    // Cria janela transparente exata onde o FFmpeg vai encaixar o vídeo rodando em loop (GIF animado)!
    const { drawW, drawH } = calcularCaixaImagemProporcional(tweet.fotoBuf, w - 64, 580, 420);
    const vx = 32;
    const vy = curY;
    videoBox = { x: vx, y: vy, w: drawW, h: drawH };
    extraDefs += `
      <mask id="vidCutoutMask">
        <rect width="${w}" height="4000" fill="#ffffff" />
        <rect x="${vx}" y="${vy}" width="${drawW}" height="${drawH}" rx="20" fill="#000000" />
      </mask>`;
    mediaSvg = `<rect x="${vx}" y="${vy}" width="${drawW}" height="${drawH}" rx="20" fill="none" stroke="${border}" stroke-width="2" />`;
    curY += drawH + 22;
  } else if (fotoUri && fotoUri2) {
    // 2 IMAGENS LADO A LADO (Grid oficial do X/Twitter sem cortes estranhos!)
    const totalW = w - 64;
    const halfW = Math.floor((totalW - 6) / 2);
    const mediaH = 380;
    extraDefs += `
      <clipPath id="twM24A"><rect x="32" y="${curY}" width="${halfW}" height="${mediaH}" rx="16" /></clipPath>
      <clipPath id="twM24B"><rect x="${32 + halfW + 6}" y="${curY}" width="${halfW}" height="${mediaH}" rx="16" /></clipPath>`;
    mediaSvg = `
      <rect x="32" y="${curY}" width="${halfW}" height="${mediaH}" rx="16" fill="#090c10" />
      <image href="${fotoUri}" x="32" y="${curY}" width="${halfW}" height="${mediaH}" preserveAspectRatio="xMidYMid meet" clip-path="url(#twM24A)" />
      <rect x="32" y="${curY}" width="${halfW}" height="${mediaH}" rx="16" fill="none" stroke="${border}" stroke-width="1.5" />
      <rect x="${32 + halfW + 6}" y="${curY}" width="${halfW}" height="${mediaH}" rx="16" fill="#090c10" />
      <image href="${fotoUri2}" x="${32 + halfW + 6}" y="${curY}" width="${halfW}" height="${mediaH}" preserveAspectRatio="xMidYMid meet" clip-path="url(#twM24B)" />
      <rect x="${32 + halfW + 6}" y="${curY}" width="${halfW}" height="${mediaH}" rx="16" fill="none" stroke="${border}" stroke-width="1.5" />`;
    curY += mediaH + 22;
  } else if (fotoUri) {
    // 1 IMAGEM: caixa ajustada EXATAMENTE na proporção real (ZERO barras pretas, ZERO recorte, ZERO achatamento!)
    const { drawW, drawH } = calcularCaixaImagemProporcional(tweet.fotoBuf, w - 64, 1120, 420);
    extraDefs += `<clipPath id="twM24"><rect x="32" y="${curY}" width="${drawW}" height="${drawH}" rx="20" /></clipPath>`;
    mediaSvg = `
      <rect x="32" y="${curY}" width="${drawW}" height="${drawH}" rx="20" fill="#090c10" />
      <image href="${fotoUri}" x="32" y="${curY}" width="${drawW}" height="${drawH}" preserveAspectRatio="xMidYMid meet" clip-path="url(#twM24)" />
      <rect x="32" y="${curY}" width="${drawW}" height="${drawH}" rx="20" fill="none" stroke="${border}" stroke-width="1.5" />
      ${tweet.ehVideo ? videoPlayOverlaySvg(32, curY, drawW, drawH, tweet.duracao || '0:15') : ''}
    `;
    curY += drawH + 22;
  } else if (tweet.ehAudio) {
    mediaSvg = audioBubbleSvg(32, curY, w - 64, tweet.duracao || '0:14', '#1d9bf0');
    curY += 76;
  } else {
    curY += 12;
  }

  const metaY = curY + 14;
  const actY = metaY + 44;
  curY = actY + 18;

  // Replies (com suporte a 1 ou 2 fotos proporcionais SEM barras pretas!)
  let repliesSvg = '';
  const visiveis = comentarios.slice(-8);
  for (let i = 0; i < visiveis.length; i++) {
    const rep = visiveis[i];
    const rAvBuf = rep.avatarBuf || (rep.isIA ? obterAvatarPersonaIA(rep.arroba, rep.nome) : null);
    const rAvUri = rAvBuf ? bufferToDataUri(rAvBuf) : await urlToDataUri(rep.avatarUrl);
    const rNome = String(rep.nome || 'Membro');
    const rHandle = '@' + String(rep.arroba || 'user').replace(/^@/, '');
    const rLinhas = rep.texto ? wrapRichLines(rep.texto, 38, 40) : [];
    const rFotoUri = rep.fotoBuf ? bufferToDataUri(rep.fotoBuf) : null;
    const rFotoUri2 = rep.fotoBuf2 ? bufferToDataUri(rep.fotoBuf2) : null;
    const cid = `rpA24_${i}`;

    repliesSvg += `<line x1="26" y1="${curY}" x2="${w - 26}" y2="${curY}" stroke="${border}" stroke-width="1.2" />`;
    curY += 22;
    extraDefs += `<clipPath id="${cid}"><circle cx="62" cy="${curY + 24}" r="26" /></clipPath>`;
    repliesSvg += avatarSvgV24(rAvUri, 62, curY + 24, 26, rNome, cid, '#27272a');

    const rNomeRen = renderLinhaColoridaSvg({ texto: rNome, x: 104, y: curY + 18, fontSize: 21, fill: fg, fontWeight: 'bold' });
    const rHandX = Math.min(w - 210, 104 + rNomeRen.widthPx + 8);
    repliesSvg += rNomeRen.svg;
    repliesSvg += `<text x="${rHandX}" y="${curY + 18}" fill="${sub}" font-family="${FONT_STACK}" font-size="18">${escRich(rHandle)} · ${escRich(rep.tempo || 'agora')}</text>`;
    repliesSvg += `<text x="104" y="${curY + 44}" fill="${sub}" font-family="${FONT_STACK}" font-size="17">Respondendo a <tspan fill="#1d9bf0">${escRich(rep.respondendoA || handle)}</tspan></text>`;

    let ry = curY + 74;
    for (const ln of rLinhas) {
      repliesSvg += renderLinhaColoridaSvg({ texto: ln, x: 104, y: ry, fontSize: 23, fill: fg, highlightMentions: true }).svg;
      ry += 32;
    }
    if (rFotoUri && rFotoUri2) {
      const rw = w - 138;
      const hw = Math.floor((rw - 6) / 2);
      const rh = 280;
      extraDefs += `
        <clipPath id="rpMA_${i}"><rect x="104" y="${ry - 10}" width="${hw}" height="${rh}" rx="14" /></clipPath>
        <clipPath id="rpMB_${i}"><rect x="${104 + hw + 6}" y="${ry - 10}" width="${hw}" height="${rh}" rx="14" /></clipPath>`;
      repliesSvg += `
        <rect x="104" y="${ry - 10}" width="${hw}" height="${rh}" rx="14" fill="#090c10" /><image href="${rFotoUri}" x="104" y="${ry - 10}" width="${hw}" height="${rh}" preserveAspectRatio="xMidYMid meet" clip-path="url(#rpMA_${i})" />
        <rect x="${104 + hw + 6}" y="${ry - 10}" width="${hw}" height="${rh}" rx="14" fill="#090c10" /><image href="${rFotoUri2}" x="${104 + hw + 6}" y="${ry - 10}" width="${hw}" height="${rh}" preserveAspectRatio="xMidYMid meet" clip-path="url(#rpMB_${i})" />`;
      ry += rh + 12;
    } else if (rFotoUri) {
      const mcid = `rpM24_${i}`;
      const { drawW: rw, drawH: rh } = calcularCaixaImagemProporcional(rep.fotoBuf, w - 138, 860, 280);
      extraDefs += `<clipPath id="${mcid}"><rect x="104" y="${ry - 10}" width="${rw}" height="${rh}" rx="16" /></clipPath>`;
      repliesSvg += `<rect x="104" y="${ry - 10}" width="${rw}" height="${rh}" rx="16" fill="#090c10" /><image href="${rFotoUri}" x="104" y="${ry - 10}" width="${rw}" height="${rh}" preserveAspectRatio="xMidYMid meet" clip-path="url(#${mcid})" />`;
      repliesSvg += `<rect x="104" y="${ry - 10}" width="${rw}" height="${rh}" rx="16" fill="none" stroke="${border}" stroke-width="1.2" />`;
      if (rep.ehVideo) repliesSvg += videoPlayOverlaySvg(104, ry - 10, rw, rh, rep.duracao || '0:10');
      ry += rh + 12;
    } else if (rep.ehAudio) {
      repliesSvg += audioBubbleSvg(104, ry - 10, w - 160, rep.duracao || '0:09', '#1d9bf0');
      ry += 68;
    }
    curY = ry + 10;
  }

  const h = curY + 8;
  const nomeSize = fontSizeRichAuto(nome, 27, 22, 20);
  const nomeRender = renderLinhaColoridaSvg({ texto: nome, x: 118, y: avCy - 6, fontSize: nomeSize, fill: fg, fontWeight: 'bold' });
  const badgeX = Math.min(w - 110, 118 + nomeRender.widthPx + 18);
  const dislikesVal = Number(tweet.dislikes || 0);
  const dislikeRen = renderLinhaColoridaSvg({ texto: `👎 ${dislikesVal}`, x: 528, y: actY + 3, fontSize: 19, fill: dislikesVal > 0 ? '#f87171' : sub });

  const bgRect = paraVideoOverlay
    ? `<rect width="${w}" height="${h}" fill="${bg}" mask="url(#vidCutoutMask)" />`
    : `<rect width="${w}" height="${h}" fill="${bg}" />`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <clipPath id="twAv24"><circle cx="68" cy="${avCy}" r="36" /></clipPath>
    ${extraDefs}
  </defs>
  ${bgRect}
  ${repostadoPor ? renderLinhaColoridaSvg({ texto: `🔁 ${repostadoPor} republicou`, x: 48, y: 32, fontSize: 18, fill: sub, fontWeight: 'bold' }).svg : ''}

  ${avatarSvgV24(avUri, 68, avCy, 36, nome, 'twAv24', '#27272a')}
  ${nomeRender.svg}
  ${tweet.verificado !== false ? verifiedBadgeV24(badgeX, avCy - 6 - nomeSize * 0.78, 24, tweet.corVerificado || 'azul') : ''}
  <text x="118" y="${avCy + 26}" fill="${sub}" font-family="${FONT_STACK}" font-size="21">${escRich(handle)}</text>
  <text x="${w - 36}" y="${avCy + 8}" text-anchor="end" fill="${fg}" font-family="${FONT_STACK}" font-size="38" font-weight="bold">X</text>

  ${textoLinhas.map((ln, idx) => renderLinhaColoridaSvg({ texto: ln, x: 32, y: textStartY + idx * 40, fontSize: 29, fill: fg, highlightMentions: true }).svg).join('')}
  ${mediaSvg}

  <text x="32" y="${metaY}" fill="${sub}" font-family="${FONT_STACK}" font-size="19">${escRich(tweet.horaData || 'Agora')}  ·  <tspan fill="${fg}" font-weight="bold">${escRich(tweet.views || '42K')}</tspan> Views${comentarios.length ? `  ·  <tspan fill="#1d9bf0" font-weight="bold">${comentarios.length} resp.</tspan>` : ''}</text>
  <line x1="32" y1="${metaY + 18}" x2="${w - 32}" y2="${metaY + 18}" stroke="${border}" stroke-width="1.2" />

  <g stroke="${sub}" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="M 46 ${actY-8} C 46 ${actY-16} 64 ${actY-16} 64 ${actY-8} C 64 ${actY-1} 57 ${actY+2} 52 ${actY+2} L 45 ${actY+7} L 46 ${actY-1} Z" />
    <path d="M 188 ${actY-10} L 204 ${actY-10} L 204 ${actY+1} M 198 ${actY-15} L 204 ${actY-10} L 198 ${actY-5} M 209 ${actY+4} L 193 ${actY+4} L 193 ${actY-7} M 199 ${actY+9} L 193 ${actY+4} L 199 ${actY-1}" />
    <path d="M 656 ${actY-14} L 672 ${actY-14} L 672 ${actY+6} L 664 ${actY} L 656 ${actY+6} Z" />
  </g>
  <text x="74" y="${actY + 3}" fill="${sub}" font-family="${FONT_STACK}" font-size="19">${comentarios.length || tweet.comentariosCount || 0}</text>
  <text x="220" y="${actY + 3}" fill="${sub}" font-family="${FONT_STACK}" font-size="19">${escRich(String(tweet.retweets || 0))}</text>
  <text x="352" y="${actY + 3}" fill="#f91880" font-family="${FONT_STACK}" font-size="20" font-weight="bold">♥  <tspan fill="${sub}" font-weight="normal">${escRich(String(tweet.curtidas || '1.2K'))}</tspan></text>
  ${dislikeRen.svg}
  <text x="682" y="${actY + 3}" fill="${sub}" font-family="${FONT_STACK}" font-size="19">${escRich(String(tweet.salvos || 18))}</text>

  ${repliesSvg}
</svg>`;
  const pngBuf = svgToPng(svg, { natal: false });
  if (paraVideoOverlay) {
    return { pngBuf, videoBox, totalW: w, totalH: h };
  }
  return pngBuf;
}

/**
 * 6. TIMELINE INTERATIVA v25 (X, INSTAGRAM & TIKTOK — IAs COM FOTO DE PERFIL REAL + EMOJIS COLORIDOS!)
 */
async function gerarPrintTimelineV24({ rede = 'x', posts = [], pagina = 1 }) {
  await prepararEmojisTexto(...posts.flatMap(p => [p.nome, p.texto]));
  const w = 780;
  const ehInsta = rede === 'insta';
  const ehTik = rede === 'tiktok';
  const bg = ehInsta ? '#0c0f14' : (ehTik ? '#09090d' : '#000000');
  const fg = '#f8fafc';
  const sub = '#71767b';
  const border = '#27272a';
  const accRede = ehInsta ? '#ec4899' : (ehTik ? '#fe2c55' : '#1d9bf0');
  const titRede = ehInsta ? 'Instagram · Feed' : (ehTik ? 'TikTok · Para Você' : 'X · Para Você');

  let curY = 92;
  let itemsSvg = '';
  let defs = '';

  for (let i = 0; i < posts.slice(0, 4).length; i++) {
    const p = posts[i];
    // TODA conta de IA recebe foto de perfil estilizada exclusiva!
    const avBuf = p.avatarBuf || (p.isIA ? obterAvatarPersonaIA(p.arroba, p.nome) : null);
    const avUri = avBuf ? bufferToDataUri(avBuf) : await urlToDataUri(p.avatarUrl);
    const phUri = p.fotoBuf ? bufferToDataUri(p.fotoBuf) : null;
    const linhas = wrapRichLines(p.texto || '', 40, 5);
    const cid = `tlA${i}`;

    itemsSvg += `<line x1="0" y1="${curY}" x2="${w}" y2="${curY}" stroke="${border}" stroke-width="1.5" />`;
    curY += 20;
    defs += `<clipPath id="${cid}"><circle cx="56" cy="${curY + 26}" r="26" /></clipPath>`;
    itemsSvg += avatarSvgV24(avUri, 56, curY + 26, 26, p.nome, cid, '#1e293b');
    if (ehInsta) itemsSvg += `<circle cx="56" cy="${curY + 26}" r="28" fill="none" stroke="#ec4899" stroke-width="2" />`;

    const nomeStr = String(p.nome || 'Usuário').slice(0, 20);
    const nRen = renderLinhaColoridaSvg({ texto: nomeStr, x: 96, y: curY + 20, fontSize: 20, fill: fg, fontWeight: 'bold' });
    const hX = Math.min(w - 245, 96 + nRen.widthPx + 8);
    itemsSvg += nRen.svg;
    itemsSvg += `<text x="${hX}" y="${curY + 20}" fill="${sub}" font-family="${FONT_STACK}" font-size="17">${escRich(p.arroba || '@user')} · ${escRich(p.tempo || 'agora')}</text>`;

    itemsSvg += `<rect x="${w - 134}" y="${curY + 2}" width="108" height="28" rx="14" fill="${p.isIA ? '#1e1b4b' : '#064e3b'}" />
      <text x="${w - 80}" y="${curY + 21}" text-anchor="middle" fill="${p.isIA ? '#a5b4fc' : '#6ee7b7'}" font-family="${FONT_STACK}" font-size="14" font-weight="bold">#${p.idNum} ${p.isIA ? 'IA' : 'REAL'}</text>`;

    let py = curY + 56;
    for (const ln of linhas) {
      itemsSvg += renderLinhaColoridaSvg({ texto: ln, x: 96, y: py, fontSize: 21, fill: fg, highlightMentions: true }).svg;
      py += 30;
    }
    if (phUri) {
      const mcid = `tlM${i}`;
      const twW = w - 126;
      const tDims = p.fotoBuf ? getImageDimensions(p.fotoBuf) : null;
      const twH = (tDims && tDims.width > 0 && tDims.height > 0)
        ? Math.max(180, Math.min(440, Math.round(twW * (tDims.height / tDims.width))))
        : 260;
      defs += `<clipPath id="${mcid}"><rect x="96" y="${py - 8}" width="${twW}" height="${twH}" rx="16" /></clipPath>`;
      itemsSvg += `<rect x="96" y="${py - 8}" width="${twW}" height="${twH}" rx="16" fill="#09090b" /><image href="${phUri}" x="96" y="${py - 8}" width="${twW}" height="${twH}" preserveAspectRatio="xMidYMid meet" clip-path="url(#${mcid})" />`;
      if (p.ehVideo || ehTik) itemsSvg += videoPlayOverlaySvg(96, py - 8, twW, twH, p.duracao || '0:18');
      py += twH + 14;
    }
    itemsSvg += `<text x="96" y="${py + 12}" fill="${sub}" font-family="${FONT_STACK}" font-size="18">Respostas: ${p.coments || 0}   ·   Reposts: ${p.rts || 0}   ·   <tspan fill="#f91880">♥</tspan> ${escRich(String(p.likes || '1.1K'))}   ·   ${escRich(String(p.views || '12K'))} views</text>`;
    curY = py + 32;
  }

  const h = curY + 46;
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>${defs}</defs>
  <rect width="${w}" height="${h}" fill="${bg}" />
  <rect x="0" y="0" width="${w}" height="6" fill="${accRede}" />
  <text x="32" y="56" fill="${fg}" font-family="${FONT_STACK}" font-size="28" font-weight="bold">${escRich(titRede)}</text>
  <text x="${w - 32}" y="56" text-anchor="end" fill="${accRede}" font-family="${FONT_STACK}" font-size="19" font-weight="bold">Pág ${pagina} · !rolartimeline</text>
  ${itemsSvg}
  <text x="${w/2}" y="${h - 16}" text-anchor="middle" fill="${sub}" font-family="${FONT_STACK}" font-size="15">Interaja: !curtirpost #ID · !republicar #ID · !respondertwitter #ID msg · !rolartimeline</text>
</svg>`;
  return svgToPng(svg, { natal: false });
}

/**
 * 7. DM INTERATIVA ENTRE 2 PESSOAS v25 (Full-Color Twemoji + Zero Badge Overlap!)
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
  await prepararEmojisTexto(nomeOutro, ...mensagens.slice(-8).map(m => m.texto));
  const w = 740;
  const avUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const handle = '@' + String(arrobaOutro || 'contato').replace(/^@/, '');

  const nomeCurto = String(nomeOutro || 'Contato').slice(0, 22);
  const nomeRen = renderLinhaColoridaSvg({ texto: nomeCurto, x: 202, y: 58, fontSize: 25, fill: '#ffffff', fontWeight: 'bold' });
  const badgeX = Math.min(w - 90, 202 + nomeRen.widthPx + 10);

  let yCur = 382;
  let bubbles = '', defs = '';
  const vis = mensagens.slice(-8);

  for (let i = 0; i < vis.length; i++) {
    const m = vis[i];
    const isDir = m.lado === 'dir';
    const linhas = m.texto ? wrapRichLines(m.texto, 28, 12) : [];
    const fotoUri = m.fotoBuf ? bufferToDataUri(m.fotoBuf) : null;
    const maxLen = Math.max(...linhas.map(l => [...l].length), 6);
    const boxW = fotoUri ? 380 : (m.ehAudio ? 340 : Math.min(520, Math.max(170, maxLen * 16 + 52)));
    const bx = isDir ? (w - 28 - boxW) : 28;

    bubbles += `<text x="${isDir ? (w - 30) : 30}" y="${yCur}" text-anchor="${isDir ? 'end' : 'start'}" fill="#71767b" font-family="${FONT_STACK}" font-size="18">${escRich(m.autorNome ? `${m.autorNome} · ` : '')}${escRich(m.hora || 'agora')}</text>`;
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
        bubbles += renderLinhaColoridaSvg({ texto: ln, x: bx + 24, y: yCur + 40 + idx * 34, fontSize: 24, fill: isDir ? '#ffffff' : '#e7e9ea' }).svg;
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
  ${nomeRen.svg}
  ${verificado ? verifiedBadgeV24(badgeX, 37, 23, corVerificado) : ''}
  <text x="202" y="90" fill="#71767b" font-family="${FONT_STACK}" font-size="21">${escRich(handle)}</text>

  <text x="${w/2}" y="196" text-anchor="middle" fill="#71767b" font-family="${FONT_STACK}" font-size="24">Entrou em ${escRich(entrouEm)}</text>
  <text x="${w/2}" y="236" text-anchor="middle" fill="#71767b" font-family="${FONT_STACK}" font-size="24"><tspan fill="#ffffff" font-weight="bold">${escRich(seguidores)}</tspan> Seguidores</text>
  <rect x="245" y="266" width="250" height="58" rx="29" fill="#16181c" stroke="#2f3336" stroke-width="2" />
  <text x="${w/2}" y="303" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="24" font-weight="bold">Ver Perfil</text>

  ${bubbles}

  <circle cx="54" cy="${h - 54}" r="30" fill="#16181c" stroke="#2f3336" stroke-width="2" />
  <text x="54" y="${h - 45}" text-anchor="middle" fill="#1d9bf0" font-family="${FONT_STACK}" font-size="30" font-weight="bold">+</text>
  <rect x="102" y="${h - 84}" width="530" height="60" rx="30" fill="#16181c" stroke="#2f3336" stroke-width="2" />
  <text x="134" y="${h - 46}" fill="#71767b" font-family="${FONT_STACK}" font-size="22">Responder com !responderdm...</text>
  <circle cx="${w - 54}" cy="${h - 54}" r="30" fill="#16181c" stroke="#2f3336" stroke-width="2" />
  <rect x="${w - 60}" y="${h - 68}" width="12" height="18" rx="6" fill="#1d9bf0" />
</svg>`;
  return svgToPng(svg, { natal: false });
}

/**
 * 8. CARD ENCONTRAR PESSOAS v25 (Com Twemoji Colorido!)
 */
async function gerarPrintEncontrarPessoasV24({ perfis = [] }) {
  await prepararEmojisTexto(...perfis.map(p => p.nome));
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
    const nRen = renderLinhaColoridaSvg({ texto: String(p.nome || 'Usuário').slice(0, 24), x: 128, y: y + 34, fontSize: 22, fill: '#ffffff', fontWeight: 'bold' });
    rows += `
      <rect x="28" y="${y}" width="${w - 56}" height="86" rx="18" fill="#161a22" stroke="#262b36" />
      ${avatarSvgV24(avUri, 76, y + 42, 34, p.nome, cid, '#27272a')}
      ${nRen.svg}
      <text x="128" y="${y + 64}" fill="#9ca3af" font-family="${FONT_STACK}" font-size="18">${escRich(p.arroba || '@user')}  •  ${escRich(String(p.seguidores || '0'))} seguidores</text>
      <rect x="${w - 178}" y="${y + 22}" width="132" height="42" rx="12" fill="#4f46e5" />
      <text x="${w - 112}" y="${y + 49}" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="18" font-weight="bold">Seguir</text>
    `;
  }

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>${defs}</defs>
  <rect width="${w}" height="${h}" fill="#0c0f14" />
  <text x="32" y="54" fill="#ffffff" font-family="${FONT_STACK}" font-size="28" font-weight="bold">Encontrar Pessoas</text>
  <text x="32" y="84" fill="#9ca3af" font-family="${FONT_STACK}" font-size="18">Perfis criados nas redes · Use !seguir @arroba ou !verperfilinsta @membro</text>
  ${rows}
</svg>`;
  return svgToPng(svg, { natal: false });
}

/**
 * 9. PRINT WHATSAPP CHAT INTERATIVO v25 (Com Twemoji Colorido!)
 */
async function gerarPrintWhatsAppChatV24({ titulo = 'Conversa', mensagens = [] }) {
  await prepararEmojisTexto(titulo, ...mensagens.slice(-7).map(m => m.texto));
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
    if (!isDir) body += renderLinhaColoridaSvg({ texto: m.autor || 'Contato', x: bx + 18, y: y + 26, fontSize: 18, fill: '#25d366', fontWeight: 'bold' }).svg;
    const startT = isDir ? (y + 34) : (y + 52);
    linhas.forEach((ln, idx) => {
      body += renderLinhaColoridaSvg({ texto: ln, x: bx + 18, y: startT + idx * 30, fontSize: 22, fill: '#e9edef' }).svg;
    });
    body += `<text x="${bx + bw - 14}" y="${y + bh - 10}" text-anchor="end" fill="#8696a0" font-family="${FONT_STACK}" font-size="14">${escRich(m.hora || 'agora')}${isDir ? ' ✓✓' : ''}</text>`;
    y += bh + 14;
  }
  const h = Math.max(260, y + 24);
  const titRen = renderLinhaColoridaSvg({ texto: `←  ${titulo.slice(0, 30)}`, x: 28, y: 46, fontSize: 24, fill: '#e9edef', fontWeight: 'bold' });
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <rect width="${w}" height="${h}" fill="#0b141a" />
  <rect width="${w}" height="72" fill="#202c33" />
  ${titRen.svg}
  ${body}
</svg>`;
  return svgToPng(svg, { natal: false });
}


/**
 * 10. PRINT ENQUETE DO X / TWITTER (!enquetex Pergunta | Op1 | Op2 | Op3)
 */
async function gerarPrintEnqueteX_V28({ nome, arroba, pergunta, opcoes = [], avatarBuf = null, avatarUrl = null, verificado = true, corVerificado = 'azul', temaClaro = false }) {
  await prepararEmojisTexto(nome, pergunta, ...opcoes);
  const w = 780;
  const bg = temaClaro ? '#ffffff' : '#000000';
  const fg = temaClaro ? '#0f1419' : '#e7e9ea';
  const sub = temaClaro ? '#536471' : '#71767b';
  const border = temaClaro ? '#eff3f4' : '#2f3336';
  const avUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const handle = '@' + String(arroba || 'user').replace(/^@/, '');
  const qLinhas = wrapRichLines(pergunta, 36, 5);
  const nomeRen = renderLinhaColoridaSvg({ texto: nome, x: 118, y: 60, fontSize: 26, fill: fg, fontWeight: 'bold' });
  const badgeX = Math.min(w - 110, 118 + nomeRen.widthPx + 18);

  const optsClean = opcoes.slice(0, 4);
  // Gera porcentagens somando 100%
  const pesos = optsClean.map(() => Math.floor(Math.random() * 50) + 12);
  const soma = pesos.reduce((a, b) => a + b, 0) || 1;
  const pcts = pesos.map((p, idx) => idx === pesos.length - 1 ? 0 : Math.round((p / soma) * 100));
  pcts[pcts.length - 1] = Math.max(0, 100 - pcts.slice(0, -1).reduce((a, b) => a + b, 0));
  const maxPct = Math.max(...pcts);

  let yCur = 148 + qLinhas.length * 38 + 16;
  let barsSvg = '';
  for (let i = 0; i < optsClean.length; i++) {
    const pct = pcts[i];
    const ehWin = pct === maxPct;
    const fillW = Math.max(14, Math.round(((w - 64) * pct) / 100));
    barsSvg += `<rect x="32" y="${yCur}" width="${w - 64}" height="56" rx="12" fill="${temaClaro ? '#f1f5f9' : '#16181c'}" stroke="${border}" />`;
    barsSvg += `<rect x="32" y="${yCur}" width="${fillW}" height="56" rx="12" fill="${ehWin ? '#1d9bf0' : '#334155'}" fill-opacity="${ehWin ? '0.45' : '0.35'}" />`;
    barsSvg += renderLinhaColoridaSvg({ texto: optsClean[i].slice(0, 34), x: 52, y: yCur + 36, fontSize: 22, fill: fg, fontWeight: ehWin ? 'bold' : 'normal' }).svg;
    barsSvg += `<text x="${w - 50}" y="${yCur + 36}" text-anchor="end" fill="${fg}" font-family="${FONT_STACK}" font-size="22" font-weight="bold">${pct}%</text>`;
    yCur += 68;
  }
  const votos = (Math.floor(Math.random() * 2400) + 180).toLocaleString('pt-BR');
  const h = yCur + 64;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs><clipPath id="eqAv"><circle cx="68" cy="66" r="36" /></clipPath></defs>
  <rect width="${w}" height="${h}" fill="${bg}" />
  ${avatarSvgV24(avUri, 68, 66, 36, nome, 'eqAv', '#27272a')}
  ${nomeRen.svg}
  ${verificado ? verifiedBadgeV24(badgeX, 38, 24, corVerificado) : ''}
  <text x="118" y="92" fill="${sub}" font-family="${FONT_STACK}" font-size="21">${escRich(handle)}</text>
  <text x="${w - 36}" y="74" text-anchor="end" fill="${fg}" font-family="${FONT_STACK}" font-size="38" font-weight="bold">X</text>
  ${qLinhas.map((ln, idx) => renderLinhaColoridaSvg({ texto: ln, x: 32, y: 148 + idx * 38, fontSize: 28, fill: fg, highlightMentions: true }).svg).join('')}
  ${barsSvg}
  <text x="32" y="${yCur + 28}" fill="${sub}" font-family="${FONT_STACK}" font-size="20">${votos} votos  ·  Enquete ativa · X</text>
</svg>`;
  return svgToPng(svg, { natal: false });
}

/**
 * 11. PRINT QUOTE TWEET / CITAR TWEET (!citartweet / !quote)
 */
async function gerarPrintQuoteTweetV28({ autor, textoComentario, citado, temaClaro = false }) {
  await prepararEmojisTexto(autor.nome, textoComentario, citado.nome, citado.texto);
  const w = 780;
  const bg = temaClaro ? '#ffffff' : '#000000';
  const fg = temaClaro ? '#0f1419' : '#e7e9ea';
  const sub = temaClaro ? '#536471' : '#71767b';
  const border = temaClaro ? '#d1d5db' : '#2f3336';

  const av1 = autor.avatarBuf ? bufferToDataUri(autor.avatarBuf) : await urlToDataUri(autor.avatarUrl);
  const av2 = citado.avatarBuf ? bufferToDataUri(citado.avatarBuf) : await urlToDataUri(citado.avatarUrl);
  const cLinhas = wrapRichLines(textoComentario, 36, 20);
  const qLinhas = wrapRichLines(citado.texto || '', 38, 8);

  const n1Ren = renderLinhaColoridaSvg({ texto: autor.nome, x: 118, y: 60, fontSize: 26, fill: fg, fontWeight: 'bold' });
  const b1X = Math.min(w - 110, 118 + n1Ren.widthPx + 18);

  const yQuoteBox = 148 + cLinhas.length * 38 + 14;
  const qBoxH = 84 + qLinhas.length * 32 + 18;
  const n2Ren = renderLinhaColoridaSvg({ texto: citado.nome, x: 102, y: yQuoteBox + 42, fontSize: 21, fill: fg, fontWeight: 'bold' });
  const yMeta = yQuoteBox + qBoxH + 42;
  const h = yMeta + 46;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <clipPath id="qtA1"><circle cx="68" cy="66" r="36" /></clipPath>
    <clipPath id="qtA2"><circle cx="72" cy="${yQuoteBox + 38}" r="20" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="${bg}" />
  ${avatarSvgV24(av1, 68, 66, 36, autor.nome, 'qtA1', '#27272a')}
  ${n1Ren.svg}
  ${autor.verificado !== false ? verifiedBadgeV24(b1X, 38, 24, autor.corVerificado || 'azul') : ''}
  <text x="118" y="92" fill="${sub}" font-family="${FONT_STACK}" font-size="21">${escRich(autor.arroba)}</text>
  <text x="${w - 36}" y="74" text-anchor="end" fill="${fg}" font-family="${FONT_STACK}" font-size="38" font-weight="bold">X</text>

  ${cLinhas.map((ln, idx) => renderLinhaColoridaSvg({ texto: ln, x: 32, y: 148 + idx * 38, fontSize: 28, fill: fg, highlightMentions: true }).svg).join('')}

  <!-- Quoted Tweet Card -->
  <rect x="32" y="${yQuoteBox}" width="${w - 64}" height="${qBoxH}" rx="20" fill="${temaClaro ? '#f8fafc' : '#0a0a0c'}" stroke="${border}" stroke-width="1.8" />
  ${avatarSvgV24(av2, 72, yQuoteBox + 38, 20, citado.nome, 'qtA2', '#27272a')}
  ${n2Ren.svg}
  <text x="${Math.min(w - 180, 102 + n2Ren.widthPx + 10)}" y="${yQuoteBox + 42}" fill="${sub}" font-family="${FONT_STACK}" font-size="18">${escRich(citado.arroba)}</text>
  ${qLinhas.map((ln, idx) => renderLinhaColoridaSvg({ texto: ln, x: 52, y: yQuoteBox + 84 + idx * 32, fontSize: 22, fill: fg, highlightMentions: true }).svg).join('')}

  <text x="32" y="${yMeta}" fill="${sub}" font-family="${FONT_STACK}" font-size="20">Agora  ·  <tspan fill="${fg}" font-weight="bold">${Math.floor(Math.random()*90)+10}K</tspan> Visualizações</text>
</svg>`;
  return svgToPng(svg, { natal: false });
}

/**
 * 12. PRINT TRENDING TOPICS DO X (!tendenciasx)
 */
async function gerarPrintTendenciasX_V28({ itens = [] }) {
  await prepararEmojisTexto(...itens.map(x => `${x.cat} ${x.tag}`));
  const w = 760;
  const h = 128 + itens.slice(0, 6).length * 102 + 24;
  let rows = '';
  for (let i = 0; i < Math.min(6, itens.length); i++) {
    const it = itens[i];
    const y = 112 + i * 100;
    rows += `<line x1="28" y1="${y - 14}" x2="${w - 28}" y2="${y - 14}" stroke="#2f3336" stroke-width="1" />`;
    rows += `<text x="32" y="${y + 12}" fill="#71767b" font-family="${FONT_STACK}" font-size="18">${i + 1} · ${escRich(it.cat || 'Assuntos do Momento')}</text>`;
    rows += renderLinhaColoridaSvg({ texto: it.tag || '#Trending', x: 32, y: y + 48, fontSize: 25, fill: '#ffffff', fontWeight: 'bold', highlightMentions: true }).svg;
    rows += `<text x="32" y="${y + 76}" fill="#71767b" font-family="${FONT_STACK}" font-size="18">${escRich(it.posts || '42,8 mil posts')}</text>`;
  }
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <rect width="${w}" height="${h}" fill="#000000" />
  <text x="32" y="58" fill="#ffffff" font-family="${FONT_STACK}" font-size="30" font-weight="bold">O que está acontecendo</text>
  <text x="${w - 32}" y="58" text-anchor="end" fill="#1d9bf0" font-family="${FONT_STACK}" font-size="24" font-weight="bold">X</text>
  ${rows}
</svg>`;
  return svgToPng(svg, { natal: false });
}

/**
 * 13. PRINT CHAT ANÔNIMO DENTRO DE POST DO X (!chataleatorio — Estilo 205127.jpg!)
 */
async function gerarPrintChatAnonimoX_V28({ autor, legenda = 'gente isso não existe KKKKK', falas = [] }) {
  await prepararEmojisTexto(autor.nome, legenda, ...falas);
  const w = 780;
  const avUri = autor.avatarBuf ? bufferToDataUri(autor.avatarBuf) : await urlToDataUri(autor.avatarUrl);
  const legLinhas = wrapRichLines(legenda, 38, 3);
  const nRen = renderLinhaColoridaSvg({ texto: autor.nome, x: 118, y: 122, fontSize: 25, fill: '#ffffff', fontWeight: 'bold' });

  const boxY = 194 + legLinhas.length * 36;
  let by = boxY + 62;
  let chatBubbles = '';
  for (let i = 0; i < Math.min(8, falas.length); i++) {
    const f = falas[i];
    const isDir = i % 2 === 0;
    const fl = wrapRichLines(f, 30, 3);
    const maxL = Math.max(...fl.map(l => [...l].length), 5);
    const bw = Math.min(460, Math.max(120, maxL * 15 + 42));
    const bh = 28 + fl.length * 30;
    const bx = isDir ? (w - 58 - bw) : 58;
    chatBubbles += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="16" fill="${isDir ? '#facc55' : '#ffffff'}" stroke="${isDir ? '#78350f' : '#e5e7eb'}" stroke-width="1.8" />`;
    fl.forEach((ln, li) => {
      chatBubbles += renderLinhaColoridaSvg({ texto: ln, x: bx + 18, y: by + 32 + li * 30, fontSize: 21, fill: '#18181b', fontWeight: isDir ? 'bold' : 'normal' }).svg;
    });
    by += bh + 12;
  }
  const boxH = Math.max(220, (by - boxY) + 18);
  const yMeta = boxY + boxH + 46;
  const h = yMeta + 110;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs><clipPath id="caAv"><circle cx="68" cy="128" r="34" /></clipPath></defs>
  <rect width="${w}" height="${h}" fill="#000000" />
  <text x="32" y="54" fill="#ffffff" font-family="${FONT_STACK}" font-size="28" font-weight="bold">←   Post</text>
  <text x="${w - 36}" y="54" text-anchor="end" fill="#ffffff" font-family="${FONT_STACK}" font-size="30" font-weight="bold">X</text>

  ${avatarSvgV24(avUri, 68, 128, 34, autor.nome, 'caAv', '#27272a')}
  ${nRen.svg}
  <text x="118" y="154" fill="#71767b" font-family="${FONT_STACK}" font-size="21">${escRich(autor.arroba)}</text>
  <rect x="${w - 166}" y="104" width="128" height="44" rx="22" fill="#ffffff" />
  <text x="${w - 102}" y="133" text-anchor="middle" fill="#000000" font-family="${FONT_STACK}" font-size="20" font-weight="bold">Seguir</text>

  ${legLinhas.map((ln, i) => renderLinhaColoridaSvg({ texto: ln, x: 32, y: 192 + i * 36, fontSize: 26, fill: '#e7e9ea', highlightMentions: true }).svg).join('')}

  <!-- Beige Omegle/Stranger Chat Card -->
  <rect x="32" y="${boxY}" width="${w - 64}" height="${boxH}" rx="22" fill="#fefce8" />
  <text x="${w/2}" y="${boxY + 38}" text-anchor="middle" fill="#3f3f46" font-family="${FONT_STACK}" font-size="20" font-weight="bold">Connected to a stranger in Brazil! Say hi!</text>
  ${chatBubbles}

  <text x="32" y="${yMeta}" fill="#71767b" font-family="${FONT_STACK}" font-size="21">Agora · <tspan fill="#ffffff" font-weight="bold">322K</tspan> Visualizações</text>
  <line x1="32" y1="${yMeta + 18}" x2="${w - 32}" y2="${yMeta + 18}" stroke="#2f3336" />
  <text x="48" y="${yMeta + 56}" fill="#71767b" font-family="${FONT_STACK}" font-size="20">💬 104     🔁 299     <tspan fill="#f91880">♥</tspan> 14K     🔖 778</text>
  <text x="32" y="${h - 18}" fill="#71767b" font-family="${FONT_STACK}" font-size="20">Postar sua resposta...</text>
</svg>`;
  return svgToPng(svg, { natal: false });
}

module.exports = {
  obterAvatarPersonaIA,
  gerarPrintPerfilX_V24,
  gerarPrintPerfilInsta_V24,
  gerarPrintPerfilTikTok_V24,
  gerarPrintPerfilWhatsApp_V24,
  gerarPrintTweetThreadV24,
  gerarPrintTimelineV24,
  gerarPrintDMInterativaV24,
  gerarPrintEncontrarPessoasV24,
  gerarPrintWhatsAppChatV24,
  gerarPrintEnqueteX_V28,
  gerarPrintTendenciasX_V28,
  gerarPrintChatAnonimoX_V28,
  gerarPrintQuoteTweetV28,
  lerBufPath
};
