const fs = require('fs');
const path = require('path');
const axios = require('axios');

const EMOJI_CACHE_DIR = path.join(__dirname, '..', 'assets', 'emoji_cache');
if (!fs.existsSync(EMOJI_CACHE_DIR)) fs.mkdirSync(EMOJI_CACHE_DIR, { recursive: true });

const memEmojiUri = new Map(); // codeHex -> data:image/png;base64,... | null
const FONT_CLEAN = 'DejaVu Sans, Noto Sans, sans-serif';

// Regex abrangente para clusters de emoji (com modificadores de pele, ZWJ, bandeiras e símbolos coloridos!)
const EMOJI_CLUSTER_RE = /(?:\p{RI}\p{RI}|(?:\p{Extended_Pictographic}(?:\uFE0F|\u{1F3FB}|\u{1F3FC}|\u{1F3FD}|\u{1F3FE}|\u{1F3FF})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\u{1F3FB}|\u{1F3FC}|\u{1F3FD}|\u{1F3FE}|\u{1F3FF})?)*))/gu;

function emojiParaTwemojiHex(emojiStr) {
  const cps = [];
  for (const ch of emojiStr) {
    const cp = ch.codePointAt(0);
    // Twemoji omite FE0F quando não há ZWJ (200D)
    if (cp === 0xFE0F && !emojiStr.includes('\u200D')) continue;
    cps.push(cp.toString(16));
  }
  return cps.join('-');
}

async function obterTwemojiDataUri(emojiStr) {
  const hex = emojiParaTwemojiHex(emojiStr);
  if (!hex) return null;
  if (memEmojiUri.has(hex)) return memEmojiUri.get(hex);

  const cacheFile = path.join(EMOJI_CACHE_DIR, `${hex}.png`);
  if (fs.existsSync(cacheFile)) {
    try {
      const buf = fs.readFileSync(cacheFile);
      if (buf.length > 100) {
        const uri = `data:image/png;base64,${buf.toString('base64')}`;
        memEmojiUri.set(hex, uri);
        return uri;
      }
    } catch {}
  }

  // Baixa PNG colorido 72x72 do Twemoji CDN e guarda em cache permanente local!
  const candidatos = [
    `https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/${hex}.png`,
    `https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/72x72/${hex}.png`
  ];
  // Se tiver -fe0f, tenta também sem -fe0f
  if (hex.includes('-fe0f')) {
    const semFe = hex.replace(/-fe0f/g, '');
    candidatos.push(`https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/${semFe}.png`);
  }

  for (const url of candidatos) {
    try {
      const res = await axios.get(url, { responseType: 'arraybuffer', timeout: 4500 });
      const buf = Buffer.from(res.data);
      if (buf.length > 120) {
        try { fs.writeFileSync(cacheFile, buf); } catch {}
        const uri = `data:image/png;base64,${buf.toString('base64')}`;
        memEmojiUri.set(hex, uri);
        return uri;
      }
    } catch {}
  }

  memEmojiUri.set(hex, null);
  return null;
}

/**
 * Pré-carrega em paralelo todos os emojis encontrados em um ou vários textos (ultra rápido!)
 */
async function prepararEmojisTexto(...textos) {
  const unicos = new Set();
  for (const t of textos) {
    if (!t) continue;
    const matches = String(t).match(EMOJI_CLUSTER_RE);
    if (matches) for (const e of matches) unicos.add(e);
  }
  if (!unicos.size) return;
  await Promise.all([...unicos].slice(0, 35).map(e => obterTwemojiDataUri(e).catch(() => null)));
}


/**
 * Remove surrogates órfãos (causa do diamante preto com "?") e caracteres decorativos
 * sem glifo no DejaVu Sans (FE35, FE57, ꐎ, ꫂ, Braille, CJK compat) ANTES de desenhar em SVG!
 */
function sanitizarTextoParaSvg(str) {
  let s = String(str ?? '');
  let limpo = '';
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    if (code >= 0xD800 && code <= 0xDBFF) {
      const next = i + 1 < s.length ? s.charCodeAt(i + 1) : 0;
      if (next >= 0xDC00 && next <= 0xDFFF) {
        limpo += s[i] + s[i + 1];
        i++;
      }
    } else if (code >= 0xDC00 && code <= 0xDFFF) {
      continue;
    } else {
      limpo += s[i];
    }
  }
  s = limpo;
  s = s.replace(/ꐎꐎ\s*(?:❄️|☾|✦|🎀|🌸|🌌|🦇|⚡)?\s*︵͡⌒\s*﹗\s*/gu, '');
  s = s.replace(/ꫂ᷼\s*♱ᩙ\s*࡙\s*(?:🎅|🎄|🕯️⃞|✦)?\s*/gu, '');
  s = s.replace(/୨୧\s*𓂃\s*࣪˖[\s\S]{0,16}?ִֶָ\s*/gu, '');
  s = s.replace(/͝\s*⏝\s*‿\s*︶[\s\S]{0,18}?︶\s*‿\s*⏝\s*͝/gu, '');
  s = s.replace(/[\u{1D400}-\u{1D7FF}]/gu, ch => {
    try { return ch.normalize('NFKD'); } catch { return ''; }
  });
  s = s
    .replace(/\uFFFD/g, '')
    .replace(/[\uFE30-\uFE6F\u2800-\u28FF\uA000-\uA9FF\uAA00-\uABFF\u0E80-\u1CFF\u3164\u034F\u200B-\u200E\u202A-\u202E\u2060-\u206F\uFEFF]/g, '')
    .replace(/[\u0300-\u036F]/g, (m, off, full) => {
      const prev = off > 0 ? full[off - 1] : '';
      return /[A-Za-z]/.test(prev) ? m : '';
    });
  return s.replace(/\s{2,}/g, ' ').trim();
}

function cortarSeguro(str, maxLen = 40) {
  return [...String(str ?? '')].slice(0, maxLen).join('');
}

function escXml(str) {
  return String(str ?? '')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const ZERO_WIDTH_RE = /[\p{Mn}\p{Me}\p{Cf}\u034F\u115F\u1160\u17B4\u17B5\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFEFF]/u;

function medirLarguraTextoPuro(str, fontSize, isBold = false) {
  const fatorBold = isBold ? 1.07 : 1.0;
  let w = 0;
  for (const ch of String(str || '')) {
    if (ZERO_WIDTH_RE.test(ch)) continue;
    const cp = ch.codePointAt(0);

    // 1. Letras estilizadas (Mathematical Script/Bold/Fraktur/Double-Struck U+1D400..U+1D7FF e Letterlike U+2100..U+214F como ℴ, ℊ, ℋ, ℳ)
    //    No librsvg/DejaVu/Noto, fontes cursivas e script são ~25-40% MAIS LARGAS que Latin comum!
    if ((cp >= 0x1D400 && cp <= 0x1D7FF) || (cp >= 0x2100 && cp <= 0x214F)) {
      let baseCh = ch;
      try { const n = ch.normalize('NFKD'); if (n && n.length) baseCh = n[0]; } catch {}
      const bcp = baseCh.codePointAt(0);
      if (bcp >= 0x41 && bcp <= 0x5A) w += fontSize * 0.96; // Maiúsculas cursivas (𝓐, 𝒜) são bem largas!
      else if ('ilI1'.includes(baseCh)) w += fontSize * 0.48;
      else if ('mwMW'.includes(baseCh)) w += fontSize * 0.98;
      else w += fontSize * 0.72;
      continue;
    }

    // 2. Hiragana, Katakana, CJK e símbolos asiáticos (ex: あ, の, ツ) ocupam largura cheia (1.0 em)!
    if ((cp >= 0x3000 && cp <= 0x9FFF) || (cp >= 0xFF00 && cp <= 0xFFEF)) {
      w += fontSize * 1.02;
      continue;
    }

    // 3. Outros blocos Unicode estilizados/Tumblr (Cherokee, Georgiano, Símbolos diversos)
    if (cp > 0x024F) {
      w += fontSize * 0.78;
      continue;
    }

    if (ch === ' ') w += fontSize * 0.34;
    else if ('ilI1|!.,;:\'`´˙·'.includes(ch)) w += fontSize * 0.33;
    else if ('frtj()[]{}°'.includes(ch)) w += fontSize * 0.44;
    else if ('MW@#%&QGDO'.includes(ch)) w += fontSize * 0.86;
    else if ('mw'.includes(ch)) w += fontSize * 0.84;
    else if (cp >= 0x41 && cp <= 0x5A) w += fontSize * 0.72;
    else if (cp >= 0x61 && cp <= 0x7A) w += fontSize * 0.60;
    else if (cp >= 0x30 && cp <= 0x39) w += fontSize * 0.62;
    else w += fontSize * 0.62;
  }
  return w * fatorBold;
}

function medirLarguraTotalComEmojis(texto, fontSize, isBold = false) {
  const s = String(texto || '');
  let total = 0;
  let lastIdx = 0;
  EMOJI_CLUSTER_RE.lastIndex = 0;
  let m;
  while ((m = EMOJI_CLUSTER_RE.exec(s)) !== null) {
    if (m.index > lastIdx) {
      total += medirLarguraTextoPuro(s.slice(lastIdx, m.index), fontSize, isBold);
    }
    total += fontSize * 1.04;
    lastIdx = m.index + m[0].length;
  }
  if (lastIdx < s.length) {
    total += medirLarguraTextoPuro(s.slice(lastIdx), fontSize, isBold);
  }
  return Math.ceil(total);
}

function formatarSegmentoTexto(seg, highlightMentions, mentionColor = '#1d9bf0') {
  if (!highlightMentions) return escXml(seg);
  const parts = seg.split(/((?:@|#)[a-zA-Z0-9À-ÿ_.-]+)/g);
  return parts.map(p => {
    if (!p) return '';
    if (/^(?:@|#)[a-zA-Z0-9À-ÿ_.-]+$/.test(p)) {
      return `<tspan fill="${mentionColor}" font-weight="bold">${escXml(p)}</tspan>`;
    }
    return escXml(p);
  }).join('');
}

/**
 * Renderiza uma linha de texto no SVG com EMOJIS 100% COLORIDOS (Twemoji PNG inline!)
 * e devolve { svg, widthPx } com a largura real exata — eliminando qualquer sobreposição com selo verificado!
 */
function renderLinhaColoridaSvg({
  texto = '',
  x = 0,
  y = 0,
  fontSize = 24,
  fill = '#ffffff',
  fontWeight = 'normal',
  fontStyle = 'normal',
  anchor = 'start',
  highlightMentions = false,
  mentionColor = '#1d9bf0'
}) {
  const s = sanitizarTextoParaSvg(texto ?? '');
  const isBold = fontWeight === 'bold' || Number(fontWeight) >= 600;
  const totalW = medirLarguraTotalComEmojis(s, fontSize, isBold);

  // Se não tem emoji nenhum, renderiza 1 único <text> super leve!
  EMOJI_CLUSTER_RE.lastIndex = 0;
  if (!EMOJI_CLUSTER_RE.test(s)) {
    const inner = formatarSegmentoTexto(s, highlightMentions, mentionColor);
    const svg = `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${fill}" font-family="${FONT_CLEAN}" font-size="${fontSize}" font-weight="${fontWeight}" font-style="${fontStyle}">${inner}</text>`;
    return { svg, widthPx: totalW };
  }

  // Calcula posição inicial conforme alinhamento (start / middle / end)
  let curX = anchor === 'middle' ? (x - totalW / 2) : (anchor === 'end' ? (x - totalW) : x);
  const emojiSize = Math.round(fontSize * 1.06);
  const emojiY = Math.round(y - fontSize * 0.84);

  let out = '';
  let lastIdx = 0;
  EMOJI_CLUSTER_RE.lastIndex = 0;
  let m;
  while ((m = EMOJI_CLUSTER_RE.exec(s)) !== null) {
    if (m.index > lastIdx) {
      const seg = s.slice(lastIdx, m.index);
      const segW = medirLarguraTextoPuro(seg, fontSize, isBold);
      const inner = formatarSegmentoTexto(seg, highlightMentions, mentionColor);
      out += `<text x="${curX.toFixed(1)}" y="${y}" fill="${fill}" font-family="${FONT_CLEAN}" font-size="${fontSize}" font-weight="${fontWeight}" font-style="${fontStyle}">${inner}</text>`;
      curX += segW;
    }
    const em = m[0];
    const hex = emojiParaTwemojiHex(em);
    const uri = hex ? memEmojiUri.get(hex) : null;
    if (uri) {
      out += `<image href="${uri}" x="${(curX + 1).toFixed(1)}" y="${emojiY}" width="${emojiSize}" height="${emojiSize}" />`;
    } else {
      curX -= fontSize * 0.72;
    }
    curX += fontSize * 1.04;
    lastIdx = m.index + em.length;
  }
  if (lastIdx < s.length) {
    const seg = s.slice(lastIdx);
    const inner = formatarSegmentoTexto(seg, highlightMentions, mentionColor);
    out += `<text x="${curX.toFixed(1)}" y="${y}" fill="${fill}" font-family="${FONT_CLEAN}" font-size="${fontSize}" font-weight="${fontWeight}" font-style="${fontStyle}">${inner}</text>`;
  }

  return { svg: out, widthPx: totalW };
}

module.exports = {
  prepararEmojisTexto,
  obterTwemojiDataUri,
  medirLarguraTotalComEmojis,
  renderLinhaColoridaSvg,
  FONT_CLEAN,
  sanitizarTextoParaSvg,
  cortarSeguro
};
