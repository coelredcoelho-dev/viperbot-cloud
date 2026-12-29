const fs = require('fs');
const path = require('path');
const axios = require('axios');
const { spawnSync } = require('child_process');

const FALLBACK_IMG = path.join(__dirname, '..', 'assets', 'imagens', 'fallback_card.png');

const { buscarFotoEstaticaKwami } = require('./kwamiMedia');

const SMALL_CAPS_MAP = {
  'ᴀ':'A','ʙ':'B','ᴄ':'C','ᴅ':'D','ᴇ':'E','ғ':'F','ɢ':'G','ʜ':'H','ɪ':'I','ᴊ':'J','ᴋ':'K','ʟ':'L','ᴍ':'M',
  'ɴ':'N','ᴏ':'O','ᴘ':'P','ǫ':'Q','ʀ':'R','ᴛ':'T','ᴜ':'U','ᴠ':'V','ᴡ':'W','ʏ':'Y','ᴢ':'Z',
  'ᵃ':'a','ᵇ':'b','ᶜ':'c','ᵈ':'d','ᵉ':'e','ᶠ':'f','ᵍ':'g','ʰ':'h','ⁱ':'i','ʲ':'j','ᵏ':'k','ˡ':'l','ᵐ':'m',
  'ⁿ':'n','ᵒ':'o','ᵖ':'p','ʳ':'r','ˢ':'s','ᵗ':'t','ᵘ':'u','ᵛ':'v','ʷ':'w','ˣ':'x','ʸ':'y','ᶻ':'z',
  'Ł':'L','ł':'l','Đ':'D','đ':'d','Ø':'O','ø':'o','ß':'ss','Æ':'AE','æ':'ae','Œ':'OE','œ':'oe'
};

/**
 * Normaliza nicks com fontes Unicode estilizadas (ex: ꧁┆Amelia𝘢 ᵕ̈ , 「⚡︎ ࣪𖥔 𝖄𝗎𝗎𝗁 °. 🪩」)
 * para caracteres limpos que o librsvg/DejaVu Sans renderiza SEM quadradinhos quebrados!
 */
function normalizarTextoSvg(str) {
  let s = String(str ?? '');
  try { s = s.normalize('NFKD'); } catch {}
  try { s = s.normalize('NFC'); } catch {}
  let out = '';
  for (const ch of s) {
    const cp = ch.codePointAt(0);
    if (SMALL_CAPS_MAP[ch]) { out += SMALL_CAPS_MAP[ch]; continue; }
    if (
      (cp >= 0xFE00 && cp <= 0xFE0F) ||
      (cp >= 0x200B && cp <= 0x200F) ||
      (cp >= 0x202A && cp <= 0x202E) ||
      (cp >= 0x0600 && cp <= 0x06FF) ||
      (cp >= 0x0E00 && cp <= 0x0E7F) ||
      (cp >= 0x13000 && cp <= 0x1342F) ||
      (cp >= 0x1F000 && cp <= 0x1FAFF) ||
      (cp >= 0xE000 && cp <= 0xF8FF) ||
      (cp >= 0x0300 && cp <= 0x036F)
    ) {
      continue;
    }
    if ('꧁꧂「」『』【】〔〕《》〈〉'.includes(ch)) { out += ' '; continue; }
    if ('┆┃│║'.includes(ch)) { out += ' '; continue; }
    if ('𖥔✦✧★☆✩✪✫✬✭✮✯✰'.includes(ch)) { out += '★'; continue; }
    if ('ᵕ̈ツシッ'.includes(ch)) { out += ' '; continue; }
    if (cp >= 0x2600 && cp <= 0x27BF) {
      if ('★☆♪♫♠♣♥♦⚡❄✦✧◈∞'.includes(ch)) out += ch;
      continue;
    }
    if (cp < 0x20 || (cp >= 0x7F && cp < 0xA0)) continue;
    if (cp > 0x024F && !'—–•·…«»°∞★☆♪♫◈✦✧♥♡⚡❄'.includes(ch)) continue;
    out += ch;
  }
  out = out.replace(/\s+/g, ' ').trim();
  return out;
}

function esc(str) {
  return normalizarTextoSvg(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const { prepararEmojisTexto, renderLinhaColoridaSvg, FONT_CLEAN } = require('./emojiEngine');
const FONT_STACK = FONT_CLEAN;

/**
 * Escapa texto XML PRESERVANDO 100% dos emojis, símbolos Tumblr e fontes estilizadas
 * (ex: "oioii★☻︴ ꫀׁׅܻ݊tׁׅᝯׁ֒", kaomojis, corações, emojis coloridos)!
 */
function escRich(str) {
  let s = String(str ?? '');
  let clean = '';
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0xD800 && c <= 0xDBFF) {
      const n = i + 1 < s.length ? s.charCodeAt(i + 1) : 0;
      if (n >= 0xDC00 && n <= 0xDFFF) { clean += s[i] + s[i + 1]; i++; }
    } else if (c >= 0xDC00 && c <= 0xDFFF) {
      continue;
    } else {
      clean += s[i];
    }
  }
  return clean
    .replace(/\uFFFD/g, '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/[\uFE30-\uFE6F\u2800-\u28FF\uA000-\uABFF\u0E80-\u1CFF]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Formata texto para SVG destacando @arrobas e #hashtags em azul (#1d9bf0) preservando emojis e símbolos!
 */
function formatRichMentionsSvg(str, highlightColor = '#1d9bf0') {
  const s = String(str ?? '').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
  const parts = s.split(/((?:@|#)[a-zA-Z0-9À-ÿ_.-]+)/g);
  return parts.map(part => {
    if (!part) return '';
    if (/^(?:@|#)[a-zA-Z0-9À-ÿ_.-]+$/.test(part)) {
      return `<tspan fill="${highlightColor}" font-weight="bold">${escRich(part)}</tspan>`;
    }
    return escRich(part);
  }).join('');
}

function fontSizeRichAuto(texto, baseSize, maxChars, minSize = 16) {
  const len = [...String(texto || '')].length;
  if (len <= maxChars) return baseSize;
  return Math.max(minSize, Math.floor((baseSize * maxChars) / len));
}

function escRaw(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function fontSizeAuto(texto, baseSize, maxChars, minSize = 16) {
  const len = normalizarTextoSvg(texto).length;
  if (len <= maxChars) return baseSize;
  return Math.max(minSize, Math.floor((baseSize * maxChars) / len));
}

function snowSvg(w, h, count = 45) {
  let out = '';
  for (let i = 0; i < count; i++) {
    const x = (i * 97 + 23) % w;
    const y = (i * 53 + 17) % h;
    const r = ((i % 4) + 1.5).toFixed(1);
    out += `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffffff" fill-opacity="0.32" />`;
  }
  return out;
}

function borderSvg(w, h) {
  return `
    <rect x="10" y="10" width="${w - 20}" height="${h - 20}" rx="18" ry="18" fill="none" stroke="#ffd700" stroke-width="6" />
    <rect x="18" y="18" width="${w - 36}" height="${h - 36}" rx="14" ry="14" fill="none" stroke="#ffffff" stroke-opacity="0.35" stroke-width="2" />
  `;
}

function barSvg(x, y, w, h, pct, fillColor, label = '') {
  const clamped = Math.max(0, Math.min(1, Number(pct) || 0));
  const fillW = clamped > 0 ? Math.max(h, Math.round(w * clamped)) : 0;
  const r = Math.round(h / 2);
  return `
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" ry="${r}" fill="#000000" fill-opacity="0.45" />
    ${fillW > 0 ? `<rect x="${x}" y="${y}" width="${fillW}" height="${h}" rx="${r}" ry="${r}" fill="${fillColor}" />` : ''}
    ${label ? `<text x="${x + 14}" y="${y + h - 8}" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="16" font-weight="bold">${esc(label)}</text>` : ''}
  `;
}

async function urlToDataUri(url) {
  if (!url) return null;
  try {
    const res = await axios.get(url, { responseType: 'arraybuffer', timeout: 6000 });
    const ct = (res.headers['content-type'] || 'image/jpeg').split(';')[0];
    return `data:${ct};base64,${Buffer.from(res.data).toString('base64')}`;
  } catch {
    return null;
  }
}

function bufferToDataUri(buf) {
  if (!buf || !Buffer.isBuffer(buf)) return null;
  const isPng = buf[0] === 0x89 && buf[1] === 0x50;
  const mime = isPng ? 'image/png' : 'image/jpeg';
  return `data:${mime};base64,${buf.toString('base64')}`;
}

function gerarOverlayNatalSvg(w, h) {
  const lampCores = ['#fde047', '#f43f5e', '#48f5c7', '#38bdf8', '#fb923c', '#ffffff'];
  const passos = Math.max(8, Math.min(18, Math.floor(w / 72)));
  let fio = `M 14 14`;
  let luzes = '';
  for (let i = 0; i <= passos; i++) {
    const x = Math.round(18 + ((w - 36) * i) / passos);
    const y = i % 2 === 0 ? 13 : 22;
    if (i > 0) fio += ` Q ${Math.round(x - (w - 36) / (passos * 2))} ${y + 6} ${x} ${y}`;
    if (i > 0 && i < passos) {
      const cor = lampCores[i % lampCores.length];
      luzes += `<circle cx="${x}" cy="${y + 3}" r="7.5" fill="${cor}" fill-opacity="0.22" />` +
               `<circle cx="${x}" cy="${y + 3}" r="3.4" fill="${cor}" />`;
    }
  }

  const floco = (cx, cy, r, op = 0.34) => {
    const d = Math.round(r * 0.72);
    return `<g stroke="#e0f2fe" stroke-opacity="${op}" stroke-width="1.6" stroke-linecap="round">` +
      `<line x1="${cx - r}" y1="${cy}" x2="${cx + r}" y2="${cy}" />` +
      `<line x1="${cx}" y1="${cy - r}" x2="${cx}" y2="${cy + r}" />` +
      `<line x1="${cx - d}" y1="${cy - d}" x2="${cx + d}" y2="${cy + d}" />` +
      `<line x1="${cx - d}" y1="${cy + d}" x2="${cx + d}" y2="${cy - d}" />` +
      `<circle cx="${cx}" cy="${cy}" r="${Math.max(2, Math.round(r * 0.22))}" fill="#ffffff" fill-opacity="${op}" stroke="none" />` +
      `</g>`;
  };

  const holly = (x, y, flip = 1) => `
    <g transform="translate(${x},${y}) scale(${flip},1)">
      <ellipse cx="-14" cy="-3" rx="12" ry="5.5" transform="rotate(-24 -14 -3)" fill="#16a34a" fill-opacity="0.88" stroke="#4ade80" stroke-width="1" />
      <ellipse cx="14" cy="-3" rx="12" ry="5.5" transform="rotate(24 14 -3)" fill="#15803d" fill-opacity="0.88" stroke="#4ade80" stroke-width="1" />
      <circle cx="0" cy="-2" r="4.5" fill="#ef4444" stroke="#fecaca" stroke-width="0.9" />
      <circle cx="-5.5" cy="3.5" r="4" fill="#dc2626" stroke="#fecaca" stroke-width="0.8" />
      <circle cx="5.5" cy="3.5" r="4" fill="#ef4444" stroke="#fecaca" stroke-width="0.8" />
    </g>`;

  return `
  <g pointer-events="none">
    <path d="${fio}" fill="none" stroke="#fef08a" stroke-opacity="0.42" stroke-width="1.6" />
    ${luzes}
    ${floco(34, 46, 11, 0.36)}
    ${floco(w - 42, h - 42, 12, 0.34)}
    ${floco(w - 78, 52, 7.5, 0.28)}
    ${floco(66, h - 38, 8, 0.28)}
    ${floco(Math.round(w * 0.5), 34, 6.5, 0.24)}
    ${holly(w - 36, 30, 1)}
    ${holly(36, h - 24, -1)}
    <rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="28" fill="none" stroke="#fde047" stroke-opacity="0.22" stroke-width="1.5" stroke-dasharray="14 10" />
  </g>`;
}

function gerarOverlayViperSunSvg(w, h) {
  return `
  <g id="vipersun-era-overlay" pointer-events="none">
    <defs>
      <radialGradient id="vsSunGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="#fef08a" stop-opacity="0.72"/>
        <stop offset="55%" stop-color="#f97316" stop-opacity="0.28"/>
        <stop offset="100%" stop-color="#f97316" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="vsBorderGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#fde047"/>
        <stop offset="50%" stop-color="#f97316"/>
        <stop offset="100%" stop-color="#38bdf8"/>
      </linearGradient>
    </defs>
    <circle cx="${w - 72}" cy="54" r="64" fill="url(#vsSunGlow)"/>
    <circle cx="${w - 72}" cy="54" r="18" fill="#fef08a" fill-opacity="0.65"/>
    <g fill="#fb923c" fill-opacity="0.32" stroke="#facc15" stroke-opacity="0.48" stroke-width="1.4">
      <path d="M 8 10 Q 52 6 88 26 Q 48 22 8 10 Z"/>
      <path d="M 8 10 Q 40 32 62 66 Q 34 44 8 10 Z"/>
      <path d="M ${w - 8} 10 Q ${w - 52} 6 ${w - 88} 26 Q ${w - 48} 22 ${w - 8} 10 Z"/>
    </g>
    <path d="M 22 ${h - 14} Q 54 ${h - 24} 86 ${h - 14} T 150 ${h - 14} T 214 ${h - 14}" fill="none" stroke="#38bdf8" stroke-opacity="0.52" stroke-width="2.6" stroke-linecap="round"/>
    <rect x="8" y="8" width="${w - 16}" height="${h - 16}" rx="20" fill="none" stroke="url(#vsBorderGrad)" stroke-opacity="0.58" stroke-width="2.4" stroke-dasharray="14 8"/>
  </g>`;
}

function gerarOverlayViperionSvg(w, h) {
  return `
  <g id="viperion-era-overlay" pointer-events="none">
    <defs>
      <linearGradient id="vpBorderGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#48f5c7"/>
        <stop offset="50%" stop-color="#22d3ee"/>
        <stop offset="100%" stop-color="#818cf8"/>
      </linearGradient>
    </defs>
    <path d="M 18 46 L 18 18 L 46 18" fill="none" stroke="#48f5c7" stroke-width="3.2" stroke-linecap="round" opacity="0.8"/>
    <path d="M ${w - 46} 18 L ${w - 18} 18 L ${w - 18} 46" fill="none" stroke="#22d3ee" stroke-width="3.2" stroke-linecap="round" opacity="0.8"/>
    <path d="M 18 ${h - 46} L 18 ${h - 18} L 46 ${h - 18}" fill="none" stroke="#22d3ee" stroke-width="3.2" stroke-linecap="round" opacity="0.8"/>
    <path d="M ${w - 46} ${h - 18} L ${w - 18} ${h - 18} L ${w - 18} ${h - 46}" fill="none" stroke="#48f5c7" stroke-width="3.2" stroke-linecap="round" opacity="0.8"/>
    <g transform="translate(${w - 64}, 22)" fill="#48f5c7" opacity="0.55">
      <circle cx="8" cy="24" r="5"/><circle cx="24" cy="20" r="5"/>
      <path d="M 12 24 L 12 6 L 28 2 L 28 20 L 24 20 L 24 7 L 15 9 L 15 24 Z"/>
    </g>
    <rect x="8" y="8" width="${w - 16}" height="${h - 16}" rx="20" fill="none" stroke="url(#vpBorderGrad)" stroke-opacity="0.48" stroke-width="2" stroke-dasharray="16 10"/>
  </g>`;
}

function aplicarDecoracaoNatalinaSvg(svgString) {
  if (!svgString || typeof svgString !== 'string') return svgString;
  const idxEnd = svgString.lastIndexOf('</svg>');
  if (idxEnd === -1) return svgString;
  const mW = svgString.match(/<svg[^>]*\bwidth=["'](\d+(?:\.\d+)?)["']/i);
  const mH = svgString.match(/<svg[^>]*\bheight=["'](\d+(?:\.\d+)?)["']/i);
  const w = mW ? Math.round(Number(mW[1])) : 0;
  const h = mH ? Math.round(Number(mH[1])) : 0;
  if (w < 760 || h < 340) return svgString;
  let era = 'vipersun';
  try { era = require('./natal').getTemaAtivoChat() || 'vipersun'; } catch {}
  const overlay = era === 'natal'
    ? gerarOverlayNatalSvg(w, h)
    : era === 'viperion'
      ? gerarOverlayViperionSvg(w, h)
      : gerarOverlayViperSunSvg(w, h);
  return svgString.slice(0, idxEnd) + overlay + svgString.slice(idxEnd);
}

function svgToPng(svgString, { natal = true } = {}) {
  const finalSvg = natal ? aplicarDecoracaoNatalinaSvg(svgString) : svgString;
  const res = spawnSync('rsvg-convert', ['-f', 'png'], {
    input: Buffer.from(finalSvg, 'utf8'),
    maxBuffer: 20 * 1024 * 1024
  });
  if (res.status === 0 && res.stdout && res.stdout.length > 0) {
    return res.stdout;
  }
  console.log('[AVISO GRAFICOS] rsvg-convert nao encontrado. Rode: pkg install -y librsvg');
  if (fs.existsSync(FALLBACK_IMG)) {
    return fs.readFileSync(FALLBACK_IMG);
  }
  return null;
}

/**
 * 1. CARD DE LEVEL / PERFIL NATALINO COM FOTO DE PERFIL
 */
const TEMAS_PERFIL = {
  vipersun:  ['#431407', '#c2410c', '#ea580c', '#facc15'],
  viper:     ['#061822', '#0f4c5c', '#1b8a78', '#48f5c7'],
  yanghouse: ['#0a192f', '#134e4a', '#065f46', '#6ee7b7'],
  ladybug:   ['#24060b', '#8c101b', '#d62828', '#ffccd5'],
  catnoir:   ['#090b10', '#16241a', '#1b4332', '#52b788'],
  chrysmion: ['#140724', '#3c096c', '#7b2cbf', '#e0aaff'],
  chrysalis: ['#1a0429', '#4a0e4e', '#892cdc', '#f0abfc'],
  luka:      ['#051622', '#0c3b5e', '#1ba098', '#7df9ff'],
  galaxia:   ['#0b0924', '#240046', '#3c096c', '#9d4edd'],
  sakura:    ['#2b0d1f', '#72264f', '#c94a7c', '#ffc8dd'],
  cyberpunk: ['#090d1e', '#1a1040', '#0a3d62', '#00f5d4'],
  ouro:      ['#1a1204', '#5c4009', '#b8860b', '#ffd700'],
  gelo:      ['#061a2b', '#0d4f8b', '#38bdf8', '#e0f2fe'],
  fogo:      ['#1f0704', '#7f1d1d', '#ea580c', '#fde047'],
  floresta:  ['#071a12', '#14532d', '#15803d', '#86efac'],
  noite:     ['#030712', '#111827', '#1f2937', '#93c5fd'],
  cristal:   ['#0f172a', '#1e3a8a', '#0284c7', '#bae6fd']
};

async function gerarCardLevel({
  nome, avatarUrl, avatarBuffer = null, level, xp, xpProx, posicao, msgs,
  titulo = 'Estrela Ressonada',
  custom = null,
  extraInfo = null
}) {
  const w = 1040, h = 480;
  const cx = 162, cy = 200, radius = 104;

  const temaKey = (custom?.tema && TEMAS_PERFIL[custom.tema]) ? custom.tema : 'viper';
  const [c1, c2, c3, accentDef] = TEMAS_PERFIL[temaKey];
  const accent = (custom?.cor && /^#[0-9a-f]{6}$/i.test(custom.cor)) ? custom.cor : accentDef;
  const corBarra = (custom?.corBarra && /^#[0-9a-f]{6}$/i.test(custom.corBarra)) ? custom.corBarra : accent;
  const opBanner = custom?.opacidadeBanner !== undefined ? Math.max(0.25, Math.min(0.85, Number(custom.opacidadeBanner))) : 0.56;

  let bannerUri = null;
  if (custom?.bannerPath && fs.existsSync(custom.bannerPath)) {
    try { bannerUri = bufferToDataUri(fs.readFileSync(custom.bannerPath)); } catch {}
  }

  let dataUri = null;
  if (avatarBuffer && Buffer.isBuffer(avatarBuffer)) {
    dataUri = bufferToDataUri(avatarBuffer);
  } else if (custom?.avatarPath && fs.existsSync(custom.avatarPath)) {
    try { dataUri = bufferToDataUri(fs.readFileSync(custom.avatarPath)); } catch {}
  }
  if (!dataUri) dataUri = await urlToDataUri(avatarUrl);

  const nomeExib = String(custom?.nick || nome || 'Membro').trim().slice(0, 32);
  await prepararEmojisTexto(nomeExib, custom?.bio, custom?.titulo, custom?.badges, custom?.status);
  const nomeSize = fontSizeAuto(nomeExib, 38, 16, 24);
  const tituloExib = normalizarTextoSvg(custom?.titulo || titulo || 'Estrela Ressonada').slice(0, 34);
  const bioExib = String(custom?.bio || 'Personalize com !setbio, !setbanner e !musicaperfil').trim().slice(0, 68);
  const badgesExib = String(custom?.badges || '★ ∞ ♪').trim().slice(0, 22);

  const extras1 = [];
  if (custom?.pronome) extras1.push(custom.pronome);
  if (custom?.signo) extras1.push(`Signo: ${custom.signo}`);
  if (custom?.aniversario) extras1.push(`Niver: ${custom.aniversario}`);
  if (custom?.status) extras1.push(`Status: ${custom.status}`);
  if (custom?.musica) extras1.push(`Som: ${String(custom.musica).slice(0, 20)}`);
  const linhaExtras1 = normalizarTextoSvg(extras1.join('  •  ')).slice(0, 74);

  const extras2 = [];
  if (extraInfo?.miraculous) extras2.push(`Miraculous: ${extraInfo.miraculous}`);
  if (extraInfo?.kwami) extras2.push(`Kwami: ${extraInfo.kwami} (${extraInfo.vinculo ?? 50}%)`);
  if (extraInfo?.golds !== undefined) extras2.push(`Golds: ${extraInfo.golds}`);
  if (custom?.instagram) extras2.push(`@${String(custom.instagram).replace(/^@/, '')}`);
  const linhaExtras2 = normalizarTextoSvg(extras2.join('  •  ')).slice(0, 74);

  const inicial = esc((nomeExib || 'M')[0].toUpperCase());
  const moldura = custom?.moldura || 'dourada';
  let frameSvg = `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${accent}" stroke-width="7" />`;
  if (moldura === 'dupla') {
    frameSvg = `<circle cx="${cx}" cy="${cy}" r="${radius + 8}" fill="none" stroke="#ffffff" stroke-opacity="0.6" stroke-width="2.5" /><circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="${accent}" stroke-width="6" />`;
  } else if (moldura === 'neon') {
    frameSvg = `<circle cx="${cx}" cy="${cy}" r="${radius + 6}" fill="none" stroke="${accent}" stroke-opacity="0.45" stroke-width="12" /><circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="#ffffff" stroke-width="4" />`;
  } else if (moldura === 'coroa') {
    frameSvg = `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="#ffd700" stroke-width="7" /><polygon points="${cx-36},${cy-radius-4} ${cx-22},${cy-radius-34} ${cx},${cy-radius-14} ${cx+22},${cy-radius-34} ${cx+36},${cy-radius-4}" fill="#ffd700" stroke="#7a4f00" stroke-width="2" />`;
  } else if (moldura === 'borboleta') {
    frameSvg = `<circle cx="${cx}" cy="${cy}" r="${radius + 5}" fill="none" stroke="#c084fc" stroke-width="4" stroke-dasharray="10 6" /><circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="#a855f7" stroke-width="6" />`;
  } else if (moldura === 'sakura') {
    frameSvg = `<circle cx="${cx}" cy="${cy}" r="${radius + 6}" fill="none" stroke="#fbcfe8" stroke-width="4" /><circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="#f472b6" stroke-width="6" />`;
  } else if (moldura === 'galaxia') {
    frameSvg = `<circle cx="${cx}" cy="${cy}" r="${radius + 8}" fill="none" stroke="#38bdf8" stroke-opacity="0.55" stroke-width="5" /><circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="#a855f7" stroke-width="6" />`;
  } else if (moldura === 'cobra') {
    frameSvg = `<circle cx="${cx}" cy="${cy}" r="${radius + 7}" fill="none" stroke="#2dd4bf" stroke-width="3" stroke-dasharray="14 4" /><circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="#14b8a6" stroke-width="7" />`;
  }

  const avatarPart = dataUri
    ? `<image href="${dataUri}" x="${cx - radius}" y="${cy - radius}" width="${radius * 2}" height="${radius * 2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#avatarClip)" />`
    : `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="#1f4e3d" />
       <text x="${cx}" y="${cy + 26}" text-anchor="middle" fill="${accent}" font-family="DejaVu Sans, sans-serif" font-size="74" font-weight="bold">${inicial}</text>`;

  const bannerPart = bannerUri
    ? `<image href="${bannerUri}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" />
       <rect width="${w}" height="${h}" fill="#050b14" fill-opacity="${opBanner}" />`
    : `<rect width="${w}" height="${h}" fill="url(#bg)" />`;

  const kwagatamaBadge = extraInfo?.kwagatama
    ? `<rect x="${cx - 72}" y="${cy + 126}" width="144" height="30" rx="14" fill="#7c3aed" stroke="#ffd700" stroke-width="2" /><text x="${cx}" y="${cy + 146}" text-anchor="middle" fill="#ffd700" font-family="DejaVu Sans, sans-serif" font-size="14" font-weight="bold">★ KWAGATAMA</text>`
    : '';

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${c1}" />
      <stop offset="52%" stop-color="${c2}" />
      <stop offset="100%" stop-color="${c3}" />
    </linearGradient>
    <clipPath id="avatarClip">
      <circle cx="${cx}" cy="${cy}" r="${radius}" />
    </clipPath>
  </defs>
  ${bannerPart}
  ${snowSvg(w, h, 45)}
  <rect x="12" y="12" width="${w - 24}" height="${h - 24}" rx="22" fill="none" stroke="${accent}" stroke-width="5" />
  <rect x="292" y="34" width="714" height="412" rx="20" fill="#000000" fill-opacity="0.44" stroke="${accent}" stroke-opacity="0.48" stroke-width="2" />
  ${avatarPart}
  ${frameSvg}

  <rect x="${cx - 64}" y="${cy + 78}" width="128" height="38" rx="16" fill="${c2}" stroke="${accent}" stroke-width="3" />
  <text x="${cx}" y="${cy + 104}" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="21" font-weight="bold">LVL ${esc(level)}</text>
  ${kwagatamaBadge}

  <text x="318" y="76" fill="${accent}" font-family="DejaVu Sans, sans-serif" font-size="18" font-weight="bold">${esc(tituloExib.toUpperCase())}</text>
  ${renderLinhaColoridaSvg({ texto: badgesExib, x: 984, y: 76, fontSize: 20, fill: "#ffd700", fontWeight: "bold", anchor: "end" }).svg}

  ${renderLinhaColoridaSvg({ texto: nomeExib, x: 318, y: 128, fontSize: fontSizeRichAuto(nomeExib, 36, 18, 22), fill: "#ffffff", fontWeight: "bold" }).svg}
  ${renderLinhaColoridaSvg({ texto: `"${bioExib}"`, x: 318, y: 164, fontSize: 17, fill: "#cbd5e1", fontStyle: "italic" }).svg}

  <text x="318" y="210" fill="#e2f8f0" font-family="DejaVu Sans, sans-serif" font-size="20" font-weight="bold">RANK: #${esc(posicao)}   |   MENSAGENS: ${esc(msgs)}${extraInfo?.evolucao ? `   |   PODER NV.${esc(extraInfo.evolucao)}` : ''}</text>
  ${barSvg(318, 228, 662, 34, xp / (xpProx || 100), corBarra, `XP: ${xp} / ${xpProx}`)}
  <text x="318" y="290" fill="#ffd700" font-family="DejaVu Sans, sans-serif" font-size="16">Faltam ${Math.max(0, (xpProx || 100) - (xp || 0))} XP para o Nivel ${(level || 1) + 1}</text>

  <rect x="318" y="312" width="662" height="52" rx="12" fill="#ffffff" fill-opacity="0.08" />
  <text x="334" y="344" fill="#e2e8f0" font-family="DejaVu Sans, sans-serif" font-size="15" font-weight="bold">${esc(linhaExtras2 || 'Use !escolhermiraculous e !golds para exibir seu Miraculous e Golds aqui')}</text>

  <rect x="318" y="376" width="662" height="48" rx="12" fill="#ffffff" fill-opacity="0.06" />
  <text x="334" y="406" fill="#94a3b8" font-family="DejaVu Sans, sans-serif" font-size="15">${esc(linhaExtras1 || 'Use !menuperfil para trocar banner, nick, tema, moldura, bio e status')}</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 2. CARD DE RANKING ATIVO POR MENSAGENS
 */
async function gerarCardRanking(topLista, tituloGrupo = 'RANKING ATIVO DE NATAL') {
  const w = 900, h = 680;
  const maxMsgs = topLista[0]?.msgs || 1;

  const linhas = topLista.slice(0, 10).map((u, idx) => {
    const y = 105 + idx * 54;
    const bgFill = idx < 3 ? '#ffd700' : '#000000';
    const bgOp = idx < 3 ? '0.18' : '0.32';
    const medalha = idx === 0 ? '1o' : idx === 1 ? '2o' : idx === 2 ? '3o' : `${idx + 1}o`;
    const mColor = idx === 0 ? '#ffd700' : idx === 1 ? '#e0e0e0' : idx === 2 ? '#cd7f32' : '#ffffff';
    return `
      <rect x="42" y="${y}" width="816" height="44" rx="10" ry="10" fill="${bgFill}" fill-opacity="${bgOp}" />
      <text x="58" y="${y + 30}" fill="${mColor}" font-family="DejaVu Sans, sans-serif" font-size="22" font-weight="bold">${esc(medalha)}</text>
      <text x="118" y="${y + 30}" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="21" font-weight="bold">${esc(String(u.nome || 'Membro').slice(0, 20))}</text>
      ${barSvg(430, y + 10, 235, 24, (u.msgs || 0) / maxMsgs, idx < 3 ? '#f4a261' : '#2ecc71')}
      <text x="680" y="${y + 29}" fill="#ffd700" font-family="DejaVu Sans, sans-serif" font-size="18" font-weight="bold">LVL ${esc(u.level)} • ${esc(u.msgs)} msgs</text>
    `;
  }).join('');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#102530" />
      <stop offset="50%" stop-color="#6b0f1a" />
      <stop offset="100%" stop-color="#123d2a" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)" />
  ${snowSvg(w, h, 70)}
  ${borderSvg(w, h)}
  <text x="48" y="72" fill="#ffd700" font-family="DejaVu Sans, sans-serif" font-size="33" font-weight="bold">${esc(tituloGrupo.slice(0, 34))}</text>
  ${linhas}
</svg>`;
  return svgToPng(svg);
}
async function gerarCardAnagrama({ embaralhada, categoria, dica, tentativasRestantes }) {
  const w = 900, h = 420;
  const letras = String(embaralhada || 'NATAL').toUpperCase().split('');
  const boxSize = Math.min(64, Math.floor(760 / Math.max(letras.length, 1)) - 8);
  const totalW = letras.length * (boxSize + 8);
  const startX = Math.round((w - totalW) / 2);

  const caixas = letras.map((ch, i) => {
    const bx = startX + i * (boxSize + 8);
    const by = 160;
    const cor = i % 2 === 0 ? '#b5172d' : '#1b7a46';
    const fontSize = Math.floor(boxSize * 0.56);
    return `
      <rect x="${bx}" y="${by}" width="${boxSize}" height="${boxSize + 14}" rx="12" ry="12" fill="${cor}" stroke="#ffd700" stroke-width="3" />
      <text x="${bx + boxSize / 2}" y="${by + boxSize * 0.78}" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="${fontSize}" font-weight="bold">${esc(ch)}</text>
    `;
  }).join('');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#5e0b15" />
      <stop offset="50%" stop-color="#193829" />
      <stop offset="100%" stop-color="#0d1b2a" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)" />
  ${snowSvg(w, h, 50)}
  ${borderSvg(w, h)}
  <text x="450" y="74" text-anchor="middle" fill="#ffd700" font-family="DejaVu Sans, sans-serif" font-size="34" font-weight="bold">JOGO DO ANAGRAMA NATALINO</text>
  <text x="450" y="114" text-anchor="middle" fill="#d8f3dc" font-family="DejaVu Sans, sans-serif" font-size="21" font-weight="bold">CATEGORIA: ${esc(String(categoria).toUpperCase())}   |   TENTATIVAS: ${esc(tentativasRestantes)}</text>
  ${caixas}
  <rect x="70" y="286" width="760" height="82" rx="14" ry="14" fill="#000000" fill-opacity="0.45" />
  <text x="95" y="322" fill="#ffd700" font-family="DejaVu Sans, sans-serif" font-size="20" font-weight="bold">DICA: ${esc(String(dica).slice(0, 62))}</text>
  <text x="95" y="352" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="18">Responda com: !responder &lt;palavra&gt;   ou   !dicaanagrama</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 4. CARD DO JOGO DO DINOSSAURO (CENA INTERATIVA GERADA POR CÓDIGO)
 */
async function gerarCardDino({ score, distObstaculo, dinoPulando, vidas, velocidade, gameOver = false, evento = '' }) {
  const w = 900, h = 380;
  const dinoX = 140;
  const dinoY = dinoPulando ? 145 : 225;
  const obsX = Math.max(210, Math.min(780, 190 + (distObstaculo || 3) * 110));
  const dinoCor = gameOver ? '#e63946' : '#2ecc71';
  const coracoes = '♥'.repeat(Math.max(0, vidas || 0)) || '0';
  const statusTxt = gameOver
    ? `GAME OVER! Pontuacao final: ${score}  •  Use !dino para jogar novamente`
    : `${evento || 'Obstaculo se aproximando!'}  •  Use !pular, !correr ou !abaixar`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="sky" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#0a192f" />
      <stop offset="100%" stop-color="#1d3557" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#sky)" />
  ${snowSvg(w, h, 45)}
  <circle cx="790" cy="82" r="34" fill="#fff3b0" />
  <rect x="24" y="285" width="${w - 48}" height="70" fill="#e8f1f5" />
  <rect x="24" y="285" width="${w - 48}" height="8" fill="#c1121f" />
  ${borderSvg(w, h)}

  <text x="44" y="62" fill="#ffd700" font-family="DejaVu Sans, sans-serif" font-size="24" font-weight="bold">DINO NATALINO   |   PONTOS: ${esc(score)}   |   VEL: ${esc(velocidade)}x   |   VIDAS: ${esc(coracoes)}</text>

  <!-- Dinossauro -->
  <rect x="${dinoX}" y="${dinoY}" width="64" height="52" rx="10" ry="10" fill="${dinoCor}" />
  <rect x="${dinoX + 38}" y="${dinoY - 26}" width="46" height="36" rx="8" ry="8" fill="${dinoCor}" />
  <polygon points="${dinoX + 38},${dinoY - 26} ${dinoX + 60},${dinoY - 56} ${dinoX + 84},${dinoY - 26}" fill="#d62828" />
  <circle cx="${dinoX + 60}" cy="${dinoY - 58}" r="7" fill="#ffffff" />
  <rect x="${dinoX + 64}" y="${dinoY - 16}" width="8" height="8" fill="#111111" />
  <rect x="${dinoX + 10}" y="${dinoY + 50}" width="12" height="12" fill="#1e8449" />
  <rect x="${dinoX + 40}" y="${dinoY + 50}" width="12" height="12" fill="#1e8449" />

  <!-- Obstaculo Arvore de Natal -->
  <polygon points="${obsX},285 ${obsX + 32},200 ${obsX + 64},285" fill="#1b8a4b" />
  <polygon points="${obsX + 8},245 ${obsX + 32},185 ${obsX + 56},245" fill="#23a35a" />
  <circle cx="${obsX + 32}" cy="182" r="8" fill="#ffd700" />

  <text x="44" y="330" fill="#111111" font-family="DejaVu Sans, sans-serif" font-size="19" font-weight="bold">${esc(statusTxt.slice(0, 74))}</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 5. CARD DO PET (SUPORTA FOTO ESCOLHIDA PELO USUÁRIO!)
 */
async function gerarCardPet(pet) {
  try { return await require('./cardsV40').gerarCardPetV40(pet); } catch {}
  const w = 1020, h = 520;
  const px = 46, py = 74, size = 270;
  let fotoUri = null;
  if (pet.fotoPath && fs.existsSync(pet.fotoPath)) {
    try { fotoUri = bufferToDataUri(fs.readFileSync(pet.fotoPath)); } catch {}
  }

  const nomePet = String(pet.nome || 'Companheiro').replace(/\s+de\s*$/i, '').trim() || 'Companheiro';
  const especie = String(pet.especie || 'Pet Especial').trim();
  const estagio = String(pet.estagio || 'Filhote');
  const personalidade = String(pet.personalidade || 'Carinhoso');
  const nivel = Number(pet.nivel || 1);
  const xp = Number(pet.xp || 0);
  const xpMax = nivel * 100;
  const fome = Math.max(0, Math.min(100, Number(pet.fome ?? 80)));
  const feliz = Math.max(0, Math.min(100, Number(pet.felicidade ?? 85)));
  const energia = Math.max(0, Math.min(100, Number(pet.energia ?? 90)));
  const saude = Math.max(0, Math.min(100, Number(pet.saude ?? 100)));
  const atk = 22 + nivel * 9 + (pet.atkBonus || 0);
  const def = 12 + nivel * 5 + (pet.defBonus || 0);
  const vitorias = Number(pet.vitorias || 0);
  const roupa = String(pet.roupa || 'Coleira Estelar').replace(/Gorro de Papai Noel/i, 'Coleira Estelar');
  const humor = String(pet.humor || 'Radiante').replace(/🎄/g, '✨');

  const petBar = (x, y, bw, pct, cor, label) => {
    const fw = pct > 0 ? Math.max(22, Math.round((bw * pct) / 100)) : 0;
    return `
      <rect x="${x}" y="${y}" width="${bw}" height="28" rx="14" fill="#090d16" fill-opacity="0.72" stroke="#ffffff" stroke-opacity="0.1" />
      ${fw ? `<rect x="${x}" y="${y}" width="${fw}" height="28" rx="14" fill="${cor}" />` : ''}
      <text x="${x + 14}" y="${y + 20}" fill="#ffffff" font-family="${FONT_STACK}" font-size="15" font-weight="bold">${escRich(label)}: ${pct}%</text>
    `;
  };

  const fotoPart = fotoUri
    ? `<image href="${fotoUri}" x="${px}" y="${py}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid slice" clip-path="url(#petClip)" />`
    : `<rect x="${px}" y="${py}" width="${size}" height="${size}" rx="28" fill="url(#petAvBg)" />
       <circle cx="${px + 135}" cy="${py + 150}" r="76" fill="#f3c68f" />
       <ellipse cx="${px + 74}" cy="${py + 94}" rx="24" ry="42" fill="#c88a4b" transform="rotate(-22 ${px+74} ${py+94})" />
       <ellipse cx="${px + 196}" cy="${py + 94}" rx="24" ry="42" fill="#c88a4b" transform="rotate(22 ${px+196} ${py+94})" />
       <ellipse cx="${px + 135}" cy="${py + 168}" rx="34" ry="24" fill="#fff7ed" />
       <circle cx="${px + 106}" cy="${py + 138}" r="11" fill="#18181b" />
       <circle cx="${px + 164}" cy="${py + 138}" r="11" fill="#18181b" />
       <circle cx="${px + 103}" cy="${py + 134}" r="3.5" fill="#ffffff" />
       <circle cx="${px + 161}" cy="${py + 134}" r="3.5" fill="#ffffff" />
       <ellipse cx="${px + 135}" cy="${py + 158}" rx="10" ry="7" fill="#18181b" />
       <path d="M ${px+124} ${py+172} Q ${px+135} ${py+184} ${px+146} ${py+172}" fill="none" stroke="#18181b" stroke-width="3.5" stroke-linecap="round" />
       <circle cx="${px + 88}" cy="${py + 156}" r="10" fill="#fb7185" fill-opacity="0.45" />
       <circle cx="${px + 182}" cy="${py + 156}" r="10" fill="#fb7185" fill-opacity="0.45" />`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="petBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#071320" />
      <stop offset="52%" stop-color="#0f2942" />
      <stop offset="100%" stop-color="#1e1b4b" />
    </linearGradient>
    <linearGradient id="petAvBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0f766e" />
      <stop offset="100%" stop-color="#312e81" />
    </linearGradient>
    <clipPath id="petClip"><rect x="${px}" y="${py}" width="${size}" height="${size}" rx="28" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#petBg)" />
  <circle cx="910" cy="90" r="140" fill="#48f5c7" fill-opacity="0.08" />
  <circle cx="120" cy="460" r="160" fill="#8b5cf6" fill-opacity="0.1" />
  <rect x="14" y="14" width="${w - 28}" height="${h - 28}" rx="26" fill="none" stroke="#48f5c7" stroke-width="4" />

  <!-- Left Avatar & Badges -->
  ${fotoPart}
  <rect x="${px}" y="${py}" width="${size}" height="${size}" rx="28" fill="none" stroke="#48f5c7" stroke-width="4" />

  <rect x="${px}" y="364" width="${size}" height="44" rx="14" fill="#000000" fill-opacity="0.48" stroke="#48f5c7" stroke-opacity="0.5" />
  <text x="${px + size/2}" y="392" text-anchor="middle" fill="#48f5c7" font-family="${FONT_STACK}" font-size="17" font-weight="bold">★ ${escRich(estagio.toUpperCase())}  •  NV. ${nivel}</text>

  <rect x="${px}" y="420" width="${size}" height="44" rx="14" fill="#000000" fill-opacity="0.42" stroke="#a78bfa" stroke-opacity="0.5" />
  <text x="${px + size/2}" y="448" text-anchor="middle" fill="#e9d5ff" font-family="${FONT_STACK}" font-size="16" font-weight="bold">⚔️ ATK ${atk}  |  🛡️ DEF ${def}  |  🏆 ${vitorias}V</text>

  <!-- Right Glass Info Panel -->
  <rect x="346" y="42" width="632" height="436" rx="22" fill="#000000" fill-opacity="0.42" stroke="#ffffff" stroke-opacity="0.14" />
  <text x="374" y="84" fill="#48f5c7" font-family="${FONT_STACK}" font-size="17" font-weight="bold">🐾 COMPANHEIRO VIRTUAL  •  ${escRich(especie.toUpperCase())}</text>
  <text x="374" y="134" fill="#ffffff" font-family="${FONT_STACK}" font-size="${fontSizeRichAuto(nomePet, 38, 18, 24)}" font-weight="bold">${escRich(nomePet.slice(0, 26))}</text>
  <text x="374" y="168" fill="#cbd5e1" font-family="${FONT_STACK}" font-size="17">Humor: ${escRich(humor)}  •  Personalidade: ${escRich(personalidade)}  •  Look: ${escRich(roupa.slice(0, 18))}</text>

  <!-- 4 Stat Bars -->
  ${petBar(374, 196, 576, fome, '#f59e0b', 'SACIEDADE')}
  ${petBar(374, 238, 576, feliz, '#ec4899', 'FELICIDADE')}
  ${petBar(374, 280, 576, energia, '#06b6d4', 'ENERGIA')}
  ${petBar(374, 322, 576, saude, '#22c55e', 'SAÚDE')}

  <!-- XP Bar -->
  <text x="374" y="382" fill="#fde047" font-family="${FONT_STACK}" font-size="15" font-weight="bold">PROGRESSO DE EVOLUÇÃO: XP ${xp} / ${xpMax}</text>
  ${petBar(374, 392, 576, Math.round((xp / (xpMax || 100)) * 100), '#8b5cf6', 'EXPERIÊNCIA')}

  <text x="374" y="454" fill="#94a3b8" font-family="${FONT_STACK}" font-size="15">📸 Troque a foto com !petfoto  •  Central completa: !menupet  •  Arena: !batalhapet @</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 6. CARD DO KWAMI
 */
async function gerarCardKwami(kwami, estado) {
  const w = 900, h = 420;
  const cor = kwami.cor || '#d62828';
  const inicial = esc((kwami.nome || 'K')[0].toUpperCase());

  // Procura foto real do Kwami em assets/kwamis/<id>.jpg|.png
  let kwFotoUri = null;
  const kwDir = path.join(__dirname, '..', 'assets', 'kwamis');
  for (const ext of ['.jpg', '.jpeg', '.png', '.webp']) {
    const p = path.join(kwDir, `${kwami.id}${ext}`);
    if (fs.existsSync(p)) {
      try { kwFotoUri = bufferToDataUri(fs.readFileSync(p)); break; } catch {}
    }
  }

  const retratoKwami = kwFotoUri
    ? `<circle cx="165" cy="210" r="110" fill="#ffffff" fill-opacity="0.15" />
       <image href="${kwFotoUri}" x="65" y="110" width="200" height="200" preserveAspectRatio="xMidYMid slice" clip-path="url(#kwClip)" />
       <circle cx="165" cy="210" r="100" fill="none" stroke="#ffd700" stroke-width="6" />`
    : `<circle cx="165" cy="210" r="108" fill="#ffffff" fill-opacity="0.16" />
       <circle cx="165" cy="210" r="76" fill="${esc(cor)}" stroke="#ffd700" stroke-width="5" />
       <text x="165" y="230" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="60" font-weight="bold">${inicial}</text>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#160b24" />
      <stop offset="55%" stop-color="${esc(cor)}" />
      <stop offset="100%" stop-color="#0e1c26" />
    </linearGradient>
    <clipPath id="kwClip">
      <circle cx="165" cy="210" r="100" />
    </clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)" />
  ${snowSvg(w, h, 45)}
  ${borderSvg(w, h)}
  ${retratoKwami}

  <text x="300" y="76" fill="#ffd700" font-family="DejaVu Sans, sans-serif" font-size="19" font-weight="bold">MIRACULOUS: ${esc(kwami.miraculous.toUpperCase())}  •  CONCEITO: ${esc(kwami.conceito.toUpperCase())}</text>
  <text x="300" y="128" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="38" font-weight="bold">${esc(kwami.nome)} (${estado.transformado ? 'TRANSFORMADO' : 'EM REPOUSO'})</text>
  <text x="300" y="168" fill="#f8f9fa" font-family="DejaVu Sans, sans-serif" font-size="19">Comida: ${esc(kwami.comida)}  |  Poder: ${esc(kwami.poder)}</text>

  ${barSvg(300, 200, 540, 32, (estado.energia ?? 100) / 100, '#ffd166', `ENERGIA MAGICA: ${estado.energia ?? 100}%`)}
  ${barSvg(300, 250, 540, 32, (estado.vinculo ?? 50) / 100, '#ef476f', `VINCULO COM PORTADOR: ${estado.vinculo ?? 50}%`)}
  ${barSvg(300, 300, 540, 32, (estado.fome ?? 80) / 100, '#06d6a0', `SACIEDADE: ${estado.fome ?? 80}%`)}

  <text x="300" y="368" fill="#ffd700" font-family="DejaVu Sans, sans-serif" font-size="18" font-weight="bold">Frase: "${esc(kwami.frase)}"</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 7. CARD DE GOL / PLACAR
 */
async function gerarCardGol({ jogador, time, golsTotal, jogada, placarCasa, placarFora, estadio }) {
  const w = 900, h = 380;
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0a3d20" />
      <stop offset="50%" stop-color="#146c37" />
      <stop offset="100%" stop-color="#5e0b15" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)" />
  ${snowSvg(w, h, 35)}
  ${borderSvg(w, h)}

  <text x="450" y="74" text-anchor="middle" fill="#ffd700" font-family="DejaVu Sans, sans-serif" font-size="33" font-weight="bold">SISTEMA DE GOLS - EDICAO DE NATAL</text>
  <rect x="60" y="108" width="780" height="125" rx="18" ry="18" fill="#000000" fill-opacity="0.45" />
  <text x="450" y="182" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="36" font-weight="bold">${esc(time || 'SELECAO NATAL')}  ${esc(placarCasa)}  x  ${esc(placarFora)}  RIVAL</text>

  <text x="64" y="282" fill="#ffd700" font-family="DejaVu Sans, sans-serif" font-size="24" font-weight="bold">ARTILHEIRO: ${esc(jogador)}   |   GOLS NA CARREIRA: ${esc(golsTotal)}</text>
  <text x="64" y="326" fill="#e8f5e9" font-family="DejaVu Sans, sans-serif" font-size="20">JOGADA: ${esc(jogada)}  •  ESTADIO: ${esc(estadio || 'Arena Polo Norte')}</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 8. CARD DE AKUMATIZADO (USA IMAGEM REAL DA WIKI QUANDO DISPONIVEL!)
 */
async function gerarCardAkumatizado(vilao, imagemBuffer = null) {
  const w = 920, h = 460;
  const px = 45, py = 55, pw = 270, ph = 350;
  const imgUri = bufferToDataUri(imagemBuffer);

  const imgPart = imgUri
    ? `<image href="${imgUri}" x="${px}" y="${py}" width="${pw}" height="${ph}" preserveAspectRatio="xMidYMid slice" clip-path="url(#akumaClip)" />`
    : `<rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="18" ry="18" fill="#2d0c46" />
       <polygon points="${px + 135},${py + 175} ${px + 40},${py + 100} ${px + 55},${py + 235}" fill="#a855f7" />
       <polygon points="${px + 135},${py + 175} ${px + 230},${py + 100} ${px + 215},${py + 235}" fill="#a855f7" />
       <text x="${px + 135}" y="${py + 315}" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="22" font-weight="bold">AKUMATIZADO</text>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#12071f" />
      <stop offset="50%" stop-color="#4b116f" />
      <stop offset="100%" stop-color="#1e0b2e" />
    </linearGradient>
    <clipPath id="akumaClip">
      <rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="18" ry="18" />
    </clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)" />
  ${snowSvg(w, h, 40)}
  ${borderSvg(w, h)}
  ${imgPart}
  <rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="18" ry="18" fill="none" stroke="#d8b4fe" stroke-width="4" />

  <text x="345" y="80" fill="#e9d5ff" font-family="DejaVu Sans, sans-serif" font-size="19" font-weight="bold">ARQUIVO DE AKUMATIZADOS DE PARIS</text>
  <text x="345" y="134" fill="#ffd700" font-family="DejaVu Sans, sans-serif" font-size="38" font-weight="bold">${esc(vilao.nome.toUpperCase())}</text>
  <text x="345" y="182" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="21" font-weight="bold">Identidade Civil: ${esc(vilao.civil)}</text>
  <text x="345" y="222" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="21" font-weight="bold">Objeto: ${esc(String(vilao.objeto).slice(0, 36))}</text>
  <text x="345" y="262" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="21" font-weight="bold">Episodio: ${esc(vilao.episodio)}</text>
  <text x="345" y="302" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="21" font-weight="bold">Ameaca: ${esc(vilao.ameaca)}</text>

  ${barSvg(345, 330, 520, 32, (vilao.poderNivel || 85) / 100, '#a855f7', `PODER DESTRUTIVO: ${vilao.poderNivel || 85}/100`)}
  <text x="345" y="400" fill="#f3e8ff" font-family="DejaVu Sans, sans-serif" font-size="18">Poder: ${esc(String(vilao.poder).slice(0, 56))}</text>
</svg>`;
  return svgToPng(svg);
}


/**
 * 9. CARD GRÁFICO DE BOAS-VINDAS (FOTO DO NOVO MEMBRO + NOME DO GRUPO + CONTADOR)
 */
async function gerarCardBoasVindas({ nome, avatarUrl, nomeGrupo, totalMembros }) {
  const w = 920, h = 380;
  const cx = 160, cy = 190, radius = 104;
  const dataUri = await urlToDataUri(avatarUrl);
  const inicial = esc((nome || 'U')[0].toUpperCase());

  const avatarPart = dataUri
    ? `<image href="${dataUri}" x="${cx - radius}" y="${cy - radius}" width="${radius * 2}" height="${radius * 2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#bvClip)" />`
    : `<circle cx="${cx}" cy="${cy}" r="${radius}" fill="#143a47" />
       <text x="${cx}" y="${cy + 28}" text-anchor="middle" fill="#ffd700" font-family="DejaVu Sans, sans-serif" font-size="78" font-weight="bold">${inicial}</text>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0b1d26" />
      <stop offset="48%" stop-color="#134e5e" />
      <stop offset="100%" stop-color="#5e1120" />
    </linearGradient>
    <clipPath id="bvClip">
      <circle cx="${cx}" cy="${cy}" r="${radius}" />
    </clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)" />
  ${snowSvg(w, h, 55)}
  ${borderSvg(w, h)}
  ${avatarPart}
  <circle cx="${cx}" cy="${cy}" r="${radius}" fill="none" stroke="#ffd700" stroke-width="7" />

  <rect x="${cx - 64}" y="${cy + 78}" width="128" height="36" rx="14" ry="14" fill="#14452f" stroke="#ffd700" stroke-width="3" />
  <text x="${cx}" y="${cy + 102}" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="18" font-weight="bold">MEMBRO #${esc(totalMembros || 1)}</text>

  <text x="300" y="92" fill="#ffd700" font-family="DejaVu Sans, sans-serif" font-size="22" font-weight="bold">✦ BEM-VINDO(A) AO GRUPO ✦</text>
  <text x="300" y="154" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="42" font-weight="bold">${esc(String(nome || 'Novo Membro').slice(0, 20))}</text>
  <text x="300" y="206" fill="#a8f0e4" font-family="DejaVu Sans, sans-serif" font-size="26" font-weight="bold">${esc(String(nomeGrupo || 'Nosso Grupo').slice(0, 30))}</text>

  <rect x="300" y="242" width="560" height="74" rx="14" ry="14" fill="#000000" fill-opacity="0.38" />
  <text x="322" y="274" fill="#ffd700" font-family="DejaVu Sans, sans-serif" font-size="18" font-weight="bold">Digite !menu para abrir os botões ou !ajuda para o guia</text>
  <text x="322" y="302" fill="#e8f5e9" font-family="DejaVu Sans, sans-serif" font-size="17">Escolha seu Miraculous com !escolhermiraculous &lt;nome&gt;</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 10. CARD DE CITAÇÃO (!quote / !fraseimg) COM FOTO DE PERFIL E TEXTO DA MENSAGEM!
 */
async function gerarCardQuote({ nome, avatarUrl, texto }) {
  const w = 800, h = 360;
  const cx = 110, cy = 180, r = 64;
  const dataUri = await urlToDataUri(avatarUrl);
  const inicial = esc((nome || 'U')[0].toUpperCase());

  // Quebra texto em até 4 linhas de ~34 caracteres
  const palavras = String(texto || '...').trim().split(/\s+/);
  const linhas = [];
  let atual = '';
  for (const p of palavras) {
    if ((atual + ' ' + p).trim().length > 34) {
      linhas.push(atual.trim());
      atual = p;
      if (linhas.length >= 3) break;
    } else {
      atual = (atual + ' ' + p).trim();
    }
  }
  if (atual && linhas.length < 4) linhas.push(atual);

  const textoSvg = linhas.map((l, idx) =>
    `<text x="215" y="${155 + idx * 38}" fill="#f1f5f9" font-family="DejaVu Sans, sans-serif" font-size="26">“${esc(l)}${idx === linhas.length - 1 ? '”' : ''}</text>`
  ).join('');

  const avatarPart = dataUri
    ? `<image href="${dataUri}" x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#qClip)" />`
    : `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#1b3b4b" />
       <text x="${cx}" y="${cy + 20}" text-anchor="middle" fill="#ffd700" font-family="DejaVu Sans, sans-serif" font-size="48" font-weight="bold">${inicial}</text>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="qbg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0f172a" />
      <stop offset="100%" stop-color="#1e293b" />
    </linearGradient>
    <clipPath id="qClip"><circle cx="${cx}" cy="${cy}" r="${r}" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" rx="28" ry="28" fill="url(#qbg)" />
  <rect x="10" y="10" width="${w - 20}" height="${h - 20}" rx="22" ry="22" fill="none" stroke="#38bdf8" stroke-opacity="0.55" stroke-width="3" />
  ${avatarPart}
  <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#ffd700" stroke-width="4" />
  <text x="215" y="96" fill="#ffd700" font-family="DejaVu Sans, sans-serif" font-size="28" font-weight="bold">${esc(String(nome || 'Membro').slice(0, 26))}</text>
  ${textoSvg}
  <text x="215" y="318" fill="#94a3b8" font-family="DejaVu Sans, sans-serif" font-size="16">✦ ViperBot · Quote</text>
</svg>`;
  return svgToPng(svg);
}


/**
 * 11. CARD GRÁFICO DA FORCA (ILUSTRAÇÃO REAL + CAIXINHAS DE LETRAS + LETRAS ERRADAS)
 */
async function gerarCardForca({ palavra, acertadas = [], erradas = [], dica = '', maxErros = 6, statusTexto = '' }) {
  const w = 920, h = 480;
  const erros = erradas.length;
  const chars = [...String(palavra || 'VIPER').toUpperCase()];
  const boxW = Math.min(48, Math.floor(470 / Math.max(1, chars.length)) - 6);
  const totalW = chars.length * (boxW + 6);
  const startX = 360 + Math.max(0, Math.floor((500 - totalW) / 2));

  const caixasLetras = chars.map((ch, idx) => {
    const x = startX + idx * (boxW + 6);
    const revelada = ch === ' ' || acertadas.includes(ch) || statusTexto.includes('VENCEU') || statusTexto.includes('FIM');
    const letra = ch === ' ' ? '' : (revelada ? esc(ch) : '');
    const fill = ch === ' ' ? 'none' : (revelada ? '#14532d' : '#0f172a');
    const stroke = ch === ' ' ? 'none' : (revelada ? '#4ade80' : '#38bdf8');
    return `<rect x="${x}" y="220" width="${boxW}" height="56" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="3" />` +
           `<text x="${x + boxW / 2}" y="258" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="${Math.min(30, boxW - 10)}" font-weight="bold">${letra}</text>`;
  }).join('');

  const erradasBadges = erradas.slice(0, 8).map((l, i) => {
    const bx = 365 + i * 52;
    return `<rect x="${bx}" y="346" width="42" height="38" rx="8" fill="#7f1d1d" stroke="#f87171" stroke-width="2" />` +
           `<text x="${bx + 21}" y="372" text-anchor="middle" fill="#fecaca" font-family="DejaVu Sans, sans-serif" font-size="22" font-weight="bold">${esc(l)}</text>`;
  }).join('');

  const boneco = [
    erros >= 1 ? '<circle cx="215" cy="182" r="24" fill="none" stroke="#fde047" stroke-width="5" />' : '',
    erros >= 2 ? '<line x1="215" y1="206" x2="215" y2="288" stroke="#fde047" stroke-width="5" stroke-linecap="round" />' : '',
    erros >= 3 ? '<line x1="215" y1="224" x2="178" y2="260" stroke="#fde047" stroke-width="5" stroke-linecap="round" />' : '',
    erros >= 4 ? '<line x1="215" y1="224" x2="252" y2="260" stroke="#fde047" stroke-width="5" stroke-linecap="round" />' : '',
    erros >= 5 ? '<line x1="215" y1="288" x2="184" y2="342" stroke="#fde047" stroke-width="5" stroke-linecap="round" />' : '',
    erros >= 6 ? '<line x1="215" y1="288" x2="246" y2="342" stroke="#fde047" stroke-width="5" stroke-linecap="round" />' : ''
  ].join('');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="fbg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#090d1a" />
      <stop offset="55%" stop-color="#14213d" />
      <stop offset="100%" stop-color="#1b1035" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#fbg)" />
  ${borderSvg(w, h)}

  <rect x="44" y="44" width="278" height="392" rx="20" fill="#060b14" fill-opacity="0.65" stroke="#38bdf8" stroke-opacity="0.35" stroke-width="2" />
  <line x1="78" y1="392" x2="275" y2="392" stroke="#cbd5e1" stroke-width="7" stroke-linecap="round" />
  <line x1="115" y1="392" x2="115" y2="105" stroke="#cbd5e1" stroke-width="7" stroke-linecap="round" />
  <line x1="115" y1="105" x2="215" y2="105" stroke="#cbd5e1" stroke-width="7" stroke-linecap="round" />
  <line x1="115" y1="145" x2="155" y2="105" stroke="#94a3b8" stroke-width="5" stroke-linecap="round" />
  <line x1="215" y1="105" x2="215" y2="156" stroke="#f59e0b" stroke-width="4" />
  ${boneco}

  <text x="360" y="88" fill="#ffd700" font-family="DejaVu Sans, sans-serif" font-size="30" font-weight="bold">✦ JOGO DA FORCA · VIPERBOT</text>
  <text x="360" y="124" fill="#93c5fd" font-family="DejaVu Sans, sans-serif" font-size="20">Dica: ${esc(String(dica || 'Descubra a palavra!').slice(0, 44))}</text>

  <rect x="360" y="144" width="215" height="34" rx="12" fill="${erros >= 5 ? '#7f1d1d' : '#1e293b'}" stroke="#ffd700" stroke-width="2" />
  <text x="467" y="167" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="16" font-weight="bold">Erros: ${erros} / ${maxErros}</text>

  ${statusTexto ? `<text x="595" y="167" fill="#4ade80" font-family="DejaVu Sans, sans-serif" font-size="18" font-weight="bold">${esc(statusTexto.slice(0, 28))}</text>` : ''}

  ${caixasLetras}

  <text x="365" y="330" fill="#fca5a5" font-family="DejaVu Sans, sans-serif" font-size="18" font-weight="bold">Letras erradas:</text>
  ${erradasBadges || '<text x="365" y="370" fill="#64748b" font-family="DejaVu Sans, sans-serif" font-size="17">Nenhuma ainda — ótima mira!</text>'}

  <text x="365" y="432" fill="#cbd5e1" font-family="DejaVu Sans, sans-serif" font-size="16">Digite uma letra no chat (ou !letra a) · !revelar para desistir</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 12. CARD GRÁFICO DO TERMO (GRADE COLORIDA 6x5 REAL!)
 */
async function gerarCardTermo({ tentativas = [], secreta = 'TERMO', maxTentativas = 6, statusTexto = '' }) {
  const w = 640, h = 640;
  const sec = String(secreta || 'TERMO').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const cell = 74, gap = 10;
  const gridW = 5 * cell + 4 * gap;
  const startX = Math.floor((w - gridW) / 2);
  const startY = 105;

  const tiles = [];
  for (let r = 0; r < maxTentativas; r++) {
    const pal = tentativas[r] ? String(tentativas[r]).toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') : '';
    const cores = new Array(5).fill('#1e293b');
    const bordas = new Array(5).fill('#475569');
    if (pal.length === 5) {
      const rest = sec.split('');
      for (let i = 0; i < 5; i++) {
        if (pal[i] === sec[i]) { cores[i] = '#16a34a'; bordas[i] = '#4ade80'; rest[i] = null; }
      }
      for (let i = 0; i < 5; i++) {
        if (cores[i] !== '#16a34a') {
          const pos = rest.indexOf(pal[i]);
          if (pos !== -1) { cores[i] = '#ca8a04'; bordas[i] = '#fde047'; rest[pos] = null; }
          else { cores[i] = '#334155'; bordas[i] = '#64748b'; }
        }
      }
    }
    for (let c = 0; c < 5; c++) {
      const x = startX + c * (cell + gap);
      const y = startY + r * (cell + gap);
      const ch = pal[c] ? esc(pal[c]) : '';
      tiles.push(
        `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="12" fill="${cores[c]}" stroke="${bordas[c]}" stroke-width="3" />` +
        `<text x="${x + cell / 2}" y="${y + 49}" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="38" font-weight="bold">${ch}</text>`
      );
    }
  }

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="tbg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0a0f1c" />
      <stop offset="100%" stop-color="#172033" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#tbg)" />
  ${borderSvg(w, h)}
  <text x="${w / 2}" y="66" text-anchor="middle" fill="#ffd700" font-family="DejaVu Sans, sans-serif" font-size="32" font-weight="bold">✦ TERMO · 5 LETRAS ✦</text>
  ${tiles.join('')}
  <text x="${w / 2}" y="612" text-anchor="middle" fill="#cbd5e1" font-family="DejaVu Sans, sans-serif" font-size="17">${esc(statusTexto || 'Digite uma palavra de 5 letras no chat (ou !tentar livro)')}</text>
</svg>`;
  return svgToPng(svg);
}


function gerarCardAkinator({ pergunta, passo = 1, certeza = 15, modo = 'pergunta', chuteNome = '', chuteDesc = '' }) {
  const w = 900, h = 520;
  const pct = Math.max(5, Math.min(100, Math.round(certeza)));
  const tituloTopo = modo === 'chute' ? 'EU ACHO QUE VOCE PENSOU EM...' : `AKINATOR · PERGUNTA #${passo}`;
  const corpoTexto = modo === 'chute' ? chuteNome : pergunta;

  const palavras = String(corpoTexto || '').split(' ');
  const linhas = [];
  let cur = '';
  for (const p of palavras) {
    if ((cur + ' ' + p).trim().length > 34) {
      linhas.push(cur.trim());
      cur = p;
    } else {
      cur = (cur + ' ' + p).trim();
    }
  }
  if (cur.trim()) linhas.push(cur.trim());

  const textoSvg = linhas.slice(0, 4).map((ln, idx) =>
    `<text x="580" y="${210 + idx * 38}" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="${modo === 'chute' ? 32 : 25}" font-weight="bold">${esc(ln)}</text>`
  ).join('');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="akbg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0d1b3e" />
      <stop offset="55%" stop-color="#1d3572" />
      <stop offset="100%" stop-color="#4c1d95" />
    </linearGradient>
    <radialGradient id="lampGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#fde047" stop-opacity="0.7" />
      <stop offset="100%" stop-color="#fde047" stop-opacity="0" />
    </radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#akbg)" />
  ${snowSvg(w, h, 40)}
  ${borderSvg(w, h)}
  <circle cx="170" cy="270" r="145" fill="url(#lampGlow)" />
  <ellipse cx="170" cy="145" rx="68" ry="44" fill="#f8fafc" stroke="#eab308" stroke-width="5" />
  <circle cx="170" cy="136" r="15" fill="#dc2626" stroke="#fde047" stroke-width="4" />
  <path d="M170 92 Q195 108 175 125" fill="none" stroke="#fde047" stroke-width="6" stroke-linecap="round" />
  <ellipse cx="170" cy="205" rx="48" ry="52" fill="#60a5fa" stroke="#1e3a8a" stroke-width="4" />
  <ellipse cx="152" cy="196" rx="8" ry="10" fill="#0f172a" />
  <ellipse cx="188" cy="196" rx="8" ry="10" fill="#0f172a" />
  <circle cx="154" cy="193" r="3" fill="#ffffff" />
  <circle cx="190" cy="193" r="3" fill="#ffffff" />
  <path d="M148 228 Q170 245 192 228" fill="none" stroke="#0f172a" stroke-width="5" stroke-linecap="round" />
  <polygon points="158,246 182,246 170,276" fill="#0f172a" />
  <path d="M115 268 Q170 245 225 268 L212 375 Q170 405 128 375 Z" fill="#2563eb" stroke="#fde047" stroke-width="4" />
  <path d="M140 372 Q170 445 122 455 Q190 455 198 372 Z" fill="#93c5fd" fill-opacity="0.85" />
  <ellipse cx="170" cy="458" rx="62" ry="18" fill="#f59e0b" stroke="#fef08a" stroke-width="3" />
  <rect x="310" y="54" width="540" height="310" rx="22" fill="#0f172a" fill-opacity="0.82" stroke="#fde047" stroke-width="4" />
  <text x="580" y="106" text-anchor="middle" fill="#fde047" font-family="DejaVu Sans, sans-serif" font-size="22" font-weight="bold">${esc(tituloTopo)}</text>
  <line x1="350" y1="126" x2="810" y2="126" stroke="#fde047" stroke-opacity="0.4" stroke-width="2" />
  ${textoSvg}
  ${chuteDesc ? `<text x="580" y="328" text-anchor="middle" fill="#93c5fd" font-family="DejaVu Sans, sans-serif" font-size="18">${esc(String(chuteDesc).slice(0, 52))}</text>` : ''}
  <text x="315" y="405" fill="#e2e8f0" font-family="DejaVu Sans, sans-serif" font-size="18" font-weight="bold">CERTEZA DO GENIO: ${pct}%</text>
  ${barSvg(315, 420, 535, 34, pct / 100, pct >= 75 ? '#22c55e' : '#f59e0b', `${pct}%`)}
  <text x="580" y="486" text-anchor="middle" fill="#cbd5e1" font-family="DejaVu Sans, sans-serif" font-size="16">Responda: sim · nao · nao sei · provavelmente (ou toque nos botoes!)</text>
</svg>`;
  return svgToPng(svg);
}

function gerarCardJogoDaVida({ jogador, casa = 0, totalCasas = 24, dinheiro = 10000, carreira = 'Estudante', filhos = 0, casado = false, felicidade = 80, eventoTitulo = 'Inicio da Jornada', eventoDesc = 'Gire a roleta para comecar sua vida!' }) {
  const w = 940, h = 580;
  const coresCasas = ['#22c55e', '#3b82f6', '#f59e0b', '#ec4899', '#8b5cf6', '#ef4444', '#14b8a6', '#eab308'];
  const nodes = [];
  for (let i = 0; i < totalCasas; i++) {
    const row = Math.floor(i / 8);
    const colInRow = i % 8;
    const col = row % 2 === 0 ? colInRow : (7 - colInRow);
    nodes.push({ i, x: 86 + col * 106, y: 128 + row * 94 });
  }
  let pathLines = '';
  for (let i = 0; i < nodes.length - 1; i++) {
    pathLines += `<line x1="${nodes[i].x}" y1="${nodes[i].y}" x2="${nodes[i + 1].x}" y2="${nodes[i + 1].y}" stroke="#ffffff" stroke-opacity="0.45" stroke-width="10" stroke-linecap="round" />`;
  }
  let tilesSvg = '';
  for (const n of nodes) {
    const cor = coresCasas[n.i % coresCasas.length];
    const atual = n.i === Math.min(totalCasas - 1, casa);
    tilesSvg += `<circle cx="${n.x}" cy="${n.y}" r="${atual ? 28 : 22}" fill="${cor}" stroke="${atual ? '#fde047' : '#ffffff'}" stroke-width="${atual ? 6 : 3}" />`;
    tilesSvg += `<text x="${n.x}" y="${n.y + 6}" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="16" font-weight="bold">${n.i + 1}</text>`;
    if (atual) {
      tilesSvg += `<polygon points="${n.x},${n.y - 44} ${n.x - 13},${n.y - 22} ${n.x + 13},${n.y - 22}" fill="#fde047" stroke="#0f172a" stroke-width="2" />`;
    }
  }
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="jvbg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#062c30" />
      <stop offset="50%" stop-color="#05595b" />
      <stop offset="100%" stop-color="#1e3a8a" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#jvbg)" />
  ${borderSvg(w, h)}
  <text x="${w / 2}" y="58" text-anchor="middle" fill="#fde047" font-family="DejaVu Sans, sans-serif" font-size="30" font-weight="bold">JOGO DA VIDA · ${esc(String(jogador).slice(0, 20).toUpperCase())}</text>
  <rect x="34" y="76" width="872" height="288" rx="18" fill="#0f172a" fill-opacity="0.55" stroke="#38bdf8" stroke-opacity="0.6" stroke-width="2" />
  ${pathLines}
  ${tilesSvg}
  <rect x="34" y="380" width="420" height="162" rx="16" fill="#0f172a" fill-opacity="0.78" stroke="#fde047" stroke-width="3" />
  <text x="56" y="414" fill="#4ade80" font-family="DejaVu Sans, sans-serif" font-size="22" font-weight="bold">SALDO: R$ ${esc(Number(dinheiro).toLocaleString('pt-BR'))}</text>
  <text x="56" y="448" fill="#e2e8f0" font-family="DejaVu Sans, sans-serif" font-size="18">Carreira: ${esc(String(carreira).slice(0, 24))}</text>
  <text x="56" y="478" fill="#e2e8f0" font-family="DejaVu Sans, sans-serif" font-size="18">Estado: ${casado ? 'Casado(a)' : 'Solteiro(a)'}  |  Filhos: ${esc(filhos)}</text>
  ${barSvg(56, 496, 376, 28, felicidade / 100, '#f472b6', `Felicidade: ${felicidade}%`)}
  <rect x="470" y="380" width="436" height="162" rx="16" fill="#1e1b4b" fill-opacity="0.88" stroke="#c084fc" stroke-width="3" />
  <text x="688" y="416" text-anchor="middle" fill="#fde047" font-family="DejaVu Sans, sans-serif" font-size="20" font-weight="bold">${esc(String(eventoTitulo).slice(0, 32))}</text>
  <text x="688" y="456" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="17">${esc(String(eventoDesc).slice(0, 44))}</text>
  <text x="688" y="484" text-anchor="middle" fill="#e2e8f0" font-family="DejaVu Sans, sans-serif" font-size="17">${esc(String(eventoDesc).slice(44, 88))}</text>
  <text x="688" y="524" text-anchor="middle" fill="#93c5fd" font-family="DejaVu Sans, sans-serif" font-size="15">Casa ${casa + 1}/${totalCasas}  •  Use !vidagirar para continuar</text>
</svg>`;
  return svgToPng(svg);
}

function gerarCardDisfarce({ alvoNome, identidadeFalsa, papelFalso, motivo, duracao = '24 horas' }) {
  const w = 900, h = 440;
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="dsbg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#140424" />
      <stop offset="50%" stop-color="#3b0764" />
      <stop offset="100%" stop-color="#0f172a" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#dsbg)" />
  ${borderSvg(w, h)}
  <path d="M120 210 Q160 120 230 185 Q300 120 340 210 Q300 280 230 238 Q160 280 120 210 Z" fill="#a855f7" fill-opacity="0.32" stroke="#e9d5ff" stroke-width="5" />
  <ellipse cx="185" cy="205" rx="26" ry="14" fill="#140424" stroke="#f0abfc" stroke-width="3" />
  <ellipse cx="275" cy="205" rx="26" ry="14" fill="#140424" stroke="#f0abfc" stroke-width="3" />
  <text x="230" y="320" text-anchor="middle" fill="#e9d5ff" font-family="DejaVu Sans, sans-serif" font-size="22" font-weight="bold">MASCARA DE CHRYSALIS</text>
  <text x="230" y="352" text-anchor="middle" fill="#c084fc" font-family="DejaVu Sans, sans-serif" font-size="16">DISFARCE ATIVO: ${esc(duracao)}</text>
  <rect x="380" y="48" width="474" height="344" rx="18" fill="#000000" fill-opacity="0.45" stroke="#c084fc" stroke-width="3" />
  <text x="410" y="96" fill="#f0abfc" font-family="DejaVu Sans, sans-serif" font-size="20" font-weight="bold">DOSSIE DE IDENTIDADE FALSA</text>
  <text x="410" y="148" fill="#cbd5e1" font-family="DejaVu Sans, sans-serif" font-size="18">Membro Real:</text>
  <text x="410" y="178" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="26" font-weight="bold">${esc(String(alvoNome).slice(0, 24))}</text>
  <text x="410" y="224" fill="#cbd5e1" font-family="DejaVu Sans, sans-serif" font-size="18">Nova Identidade Ficticia:</text>
  <text x="410" y="256" fill="#fde047" font-family="DejaVu Sans, sans-serif" font-size="28" font-weight="bold">${esc(String(identidadeFalsa).slice(0, 26))}</text>
  <text x="410" y="302" fill="#e9d5ff" font-family="DejaVu Sans, sans-serif" font-size="18">Papel: ${esc(String(papelFalso).slice(0, 34))}</text>
  <text x="410" y="340" fill="#cbd5e1" font-family="DejaVu Sans, sans-serif" font-size="16">Missao: ${esc(String(motivo).slice(0, 42))}</text>
</svg>`;
  return svgToPng(svg);
}

function gerarCardProdigio({ usuario, renling, animal, virtude, poder, cor = '#ef4444' }) {
  const w = 900, h = 440;
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="prbg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#1a090d" />
      <stop offset="55%" stop-color="#450a0a" />
      <stop offset="100%" stop-color="#1e1b4b" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#prbg)" />
  ${borderSvg(w, h)}
  <polygon points="180,95 255,125 285,200 255,275 180,305 105,275 75,200 105,125" fill="#111827" stroke="#ffd700" stroke-width="7" />
  <circle cx="180" cy="200" r="68" fill="${cor}" fill-opacity="0.88" stroke="#fef08a" stroke-width="4" />
  <text x="180" y="195" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="26" font-weight="bold">${esc(renling.toUpperCase())}</text>
  <text x="180" y="226" text-anchor="middle" fill="#fef08a" font-family="DejaVu Sans, sans-serif" font-size="17">${esc(animal)}</text>
  <text x="180" y="352" text-anchor="middle" fill="#ffd700" font-family="DejaVu Sans, sans-serif" font-size="19" font-weight="bold">PRODIGIOUS · XANGAI</text>
  <rect x="330" y="54" width="522" height="332" rx="18" fill="#000000" fill-opacity="0.48" stroke="#ffd700" stroke-width="3" />
  <text x="360" y="102" fill="#ffd700" font-family="DejaVu Sans, sans-serif" font-size="20" font-weight="bold">DESPERTAR DO RENLING</text>
  <text x="360" y="152" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="30" font-weight="bold">${esc(String(usuario).slice(0, 24))}</text>
  <text x="360" y="198" fill="#fde047" font-family="DejaVu Sans, sans-serif" font-size="22" font-weight="bold">Forma: Lady/Lord ${esc(animal)} (${esc(renling)})</text>
  <text x="360" y="242" fill="#bbf7d0" font-family="DejaVu Sans, sans-serif" font-size="20">Virtude Exigida: ${esc(virtude)}</text>
  <text x="360" y="288" fill="#e2e8f0" font-family="DejaVu Sans, sans-serif" font-size="18">Poder: ${esc(String(poder).slice(0, 44))}</text>
  <text x="360" y="316" fill="#cbd5e1" font-family="DejaVu Sans, sans-serif" font-size="18">${esc(String(poder).slice(44, 88))}</text>
</svg>`;
  return svgToPng(svg);
}

function gerarCardFusao({ nomeFusao, combo, desc, cor1 = '#5b21b6', cor2 = '#d97706' }) {
  const w = 920, h = 420;
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="fsbg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${cor1}" />
      <stop offset="50%" stop-color="#0f172a" />
      <stop offset="100%" stop-color="${cor2}" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#fsbg)" />
  ${snowSvg(w, h, 45)}
  ${borderSvg(w, h)}
  <text x="${w / 2}" y="82" text-anchor="middle" fill="#fde047" font-family="DejaVu Sans, sans-serif" font-size="22" font-weight="bold">UNIFICACAO DE MIRACULOUS · VIPERBOT v19</text>
  <text x="${w / 2}" y="148" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="44" font-weight="bold">${esc(String(nomeFusao).slice(0, 28))}</text>
  <rect x="70" y="178" width="780" height="54" rx="14" fill="#000000" fill-opacity="0.45" stroke="#fde047" stroke-width="2" />
  <text x="${w / 2}" y="213" text-anchor="middle" fill="#6ee7b7" font-family="DejaVu Sans, sans-serif" font-size="22" font-weight="bold">${esc(String(combo).slice(0, 56))}</text>
  <text x="${w / 2}" y="280" text-anchor="middle" fill="#e2e8f0" font-family="DejaVu Sans, sans-serif" font-size="20">${esc(String(desc).slice(0, 62))}</text>
  <text x="${w / 2}" y="314" text-anchor="middle" fill="#e2e8f0" font-family="DejaVu Sans, sans-serif" font-size="20">${esc(String(desc).slice(62, 124))}</text>
  <text x="${w / 2}" y="348" text-anchor="middle" fill="#cbd5e1" font-family="DejaVu Sans, sans-serif" font-size="18">${esc(String(desc).slice(124, 186))}</text>
</svg>`;
  return svgToPng(svg);
}

function gerarWallpaperFallback(termo = 'ViperBot Paris') {
  const low = String(termo).toLowerCase();
  let c1 = '#061a24', c2 = '#0f4c5c', c3 = '#10b981', acc = '#6ee7b7';
  if (/natal|neve|winter/.test(low)) { c1 = '#0c1824'; c2 = '#7a1218'; c3 = '#14532d'; acc = '#fde047'; }
  else if (/ladybug|miraculous/.test(low)) { c1 = '#24050a'; c2 = '#991b1b'; c3 = '#dc2626'; acc = '#fecdd3'; }
  else if (/gamer|cyber|neon/.test(low)) { c1 = '#09071f'; c2 = '#312e81'; c3 = '#0891b2'; acc = '#00f5d4'; }
  else if (/pastel|sakura|rosa/.test(low)) { c1 = '#2e1028'; c2 = '#9d174d'; c3 = '#f472b6'; acc = '#fce7f3'; }
  else if (/espaco|galax|nebula|dark/.test(low)) { c1 = '#030712'; c2 = '#1e1b4b'; c3 = '#4c1d95'; acc = '#c084fc'; }

  const w = 1080, h = 1920;
  let stars = '';
  for (let i = 0; i < 90; i++) {
    const x = (i * 137 + 41) % w;
    const y = (i * 211 + 83) % h;
    const r = ((i % 4) + 1.5).toFixed(1);
    stars += `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffffff" fill-opacity="0.45" />`;
  }
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="wpbg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${c1}" />
      <stop offset="50%" stop-color="${c2}" />
      <stop offset="100%" stop-color="${c3}" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#wpbg)" />
  ${stars}
  <circle cx="540" cy="720" r="260" fill="${acc}" fill-opacity="0.16" />
  <circle cx="540" cy="720" r="190" fill="none" stroke="${acc}" stroke-width="5" stroke-opacity="0.65" />
  <circle cx="540" cy="720" r="145" fill="none" stroke="#ffffff" stroke-width="2" stroke-opacity="0.45" />
  <path d="M0 1560 Q270 1440 540 1560 T1080 1560 L1080 1920 L0 1920 Z" fill="#000000" fill-opacity="0.35" />
  <text x="540" y="736" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="52" font-weight="bold">${esc(String(termo).slice(0, 20).toUpperCase())}</text>
  <text x="540" y="1760" text-anchor="middle" fill="${acc}" font-family="DejaVu Sans, sans-serif" font-size="30" font-weight="bold">VIPERBOT · WALLPAPER HD</text>
</svg>`;
  return svgToPng(svg);
}


/**
 * CARD HD DE LEVEL UP (Substitui o GIF antigo feio por um card moderno glassmorphic com foto e Twemoji!)
 */
async function gerarCardLevelUp({ nome = 'Membro', avatarUrl = null, levelAntigo = 1, levelNovo = 2, titulo = 'Nota Musical', msgs = 25, xpProx = 1200 }) {
  await prepararEmojisTexto(nome, titulo, '⭐👑🎉');
  const w = 960, h = 420;
  const avUri = await urlToDataUri(avatarUrl);
  const nomeLimpo = String(nome || 'Membro').trim().slice(0, 26);
  const nomeSize = fontSizeRichAuto(nomeLimpo, 38, 18, 24);
  const nomeRen = renderLinhaColoridaSvg({ texto: nomeLimpo, x: 320, y: 158, fontSize: nomeSize, fill: '#ffffff', fontWeight: 'bold' });
  const titRen = renderLinhaColoridaSvg({ texto: `👑 Título: ${titulo}`, x: 320, y: 204, fontSize: 21, fill: '#fde047', fontWeight: 'bold' });

  const avPart = avUri
    ? `<image href="${avUri}" x="56" y="88" width="212" height="212" preserveAspectRatio="xMidYMid slice" clip-path="url(#luAv)" />`
    : `<circle cx="162" cy="194" r="106" fill="#134e4a" /><text x="162" y="224" text-anchor="middle" fill="#48f5c7" font-family="${FONT_STACK}" font-size="82" font-weight="bold">${escRich((nomeLimpo[0] || 'M').toUpperCase())}</text>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="luBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#051320" />
      <stop offset="50%" stop-color="#0d3b4c" />
      <stop offset="100%" stop-color="#2e1065" />
    </linearGradient>
    <clipPath id="luAv"><circle cx="162" cy="194" r="106" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#luBg)" />
  <circle cx="880" cy="70" r="130" fill="#48f5c7" fill-opacity="0.11" />
  <circle cx="120" cy="380" r="140" fill="#a855f7" fill-opacity="0.12" />
  <rect x="14" y="14" width="${w - 28}" height="${h - 28}" rx="26" fill="none" stroke="#48f5c7" stroke-width="4" />

  <!-- Avatar + Crown Glow -->
  ${avPart}
  <circle cx="162" cy="194" r="112" fill="none" stroke="#fde047" stroke-opacity="0.45" stroke-width="4" stroke-dasharray="14 8" />
  <circle cx="162" cy="194" r="106" fill="none" stroke="#48f5c7" stroke-width="6" />

  <rect x="86" y="284" width="152" height="44" rx="22" fill="#facc15" />
  <text x="162" y="313" text-anchor="middle" fill="#090d16" font-family="${FONT_STACK}" font-size="22" font-weight="bold">NV. ${levelNovo} ★</text>

  <!-- Right Glass Panel -->
  <rect x="294" y="42" width="628" height="336" rx="22" fill="#000000" fill-opacity="0.44" stroke="#48f5c7" stroke-opacity="0.4" stroke-width="2" />
  <rect x="320" y="64" width="234" height="36" rx="18" fill="#48f5c7" />
  <text x="437" y="88" text-anchor="middle" fill="#04131c" font-family="${FONT_STACK}" font-size="18" font-weight="bold">★ SUBIU DE NÍVEL! ★</text>

  <text x="896" y="89" text-anchor="end" fill="#cbd5e1" font-family="${FONT_STACK}" font-size="21" font-weight="bold">NV.${levelAntigo}  ➔  <tspan fill="#fde047">NV.${levelNovo}</tspan></text>

  ${nomeRen.svg}
  ${titRen.svg}

  <rect x="320" y="232" width="576" height="68" rx="16" fill="#ffffff" fill-opacity="0.07" />
  <text x="344" y="264" fill="#e2e8f0" font-family="${FONT_STACK}" font-size="19" font-weight="bold">Mensagens Ativas: <tspan fill="#48f5c7">${msgs}</tspan></text>
  <text x="872" y="264" text-anchor="end" fill="#e2e8f0" font-family="${FONT_STACK}" font-size="19" font-weight="bold">Próx. Nível: <tspan fill="#c4b5fd">${xpProx} XP</tspan></text>
  <rect x="344" y="276" width="528" height="10" rx="5" fill="#1e293b" />
  <rect x="344" y="276" width="120" height="10" rx="5" fill="#48f5c7" />

  <text x="320" y="346" fill="#94a3b8" font-family="${FONT_STACK}" font-size="16">Use !perfil para ver seu card completo ou !menuperfil para personalizar!</text>
</svg>`;
  return svgToPng(svg);
}

module.exports = {
  normalizarTextoSvg,
  esc,
  escRaw,
  escRich,
  formatRichMentionsSvg,
  fontSizeRichAuto,
  FONT_STACK,
  svgToPng,
  bufferToDataUri,
  urlToDataUri,
  fontSizeAuto,
  TEMAS_PERFIL,
  gerarCardLevel,
  gerarCardLevelUp,
  gerarCardRanking,
  gerarCardAnagrama,
  gerarCardDino,
  gerarCardPet,
  gerarCardKwami,
  gerarCardGol,
  gerarCardAkumatizado,
  gerarCardBoasVindas,
  gerarCardQuote,
  gerarCardForca,
  gerarCardTermo,
  gerarCardAkinator,
  gerarCardJogoDaVida,
  gerarCardDisfarce,
  gerarCardProdigio,
  gerarCardFusao,
  gerarWallpaperFallback
};