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
  const fatorBold = isBold ? 1.06 : 1.0;
  let w = 0;
  for (const ch of String(str || '')) {
    if (ZERO_WIDTH_RE.test(ch)) continue;
    const cp = ch.codePointAt(0);
    // Para letras estilizadas (Math Bold/Script/Italic U+1D400..U+1D7FF), mede pela letra base NFKD!
    let baseCh = ch;
    if (cp >= 0x1D400 && cp <= 0x1D7FF) {
      try {
        const n = ch.normalize('NFKD');
        if (n && n.length) baseCh = n[0];
      } catch {}
    }
    const bcp = baseCh.codePointAt(0);
    if (baseCh === ' ') w += fontSize * 0.30;
    else if ('ilI1|!.,;:\'`´˙·'.includes(baseCh)) w += fontSize * 0.30;
    else if ('frtj()[]{}°'.includes(baseCh)) w += fontSize * 0.38;
    else if ('MW@#%&QGDO'.includes(baseCh)) w += fontSize * 0.80;
    else if ('mw'.includes(baseCh)) w += fontSize * 0.78;
    else if (bcp >= 0x41 && bcp <= 0x5A) w += fontSize * 0.67;
    else if (bcp >= 0x61 && bcp <= 0x7A) w += fontSize * 0.56;
    else if (bcp >= 0x30 && bcp <= 0x39) w += fontSize * 0.58;
    else if (cp > 0x024F) w += fontSize * 0.58; // Enfeites Tumblr / símbolos compactos
    else w += fontSize * 0.56;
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
  const s = String(texto ?? '');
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
      out += `<text x="${curX.toFixed(1)}" y="${y}" fill="${fill}" font-family="${FONT_CLEAN}" font-size="${fontSize}">${escXml(em)}</text>`;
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
  FONT_CLEAN
};
