const fs = require('fs');
const path = require('path');
const os = require('os');
const { svgToPng } = require('./graphics');
const kwData = require('../data/kwamis_db.json');

const REACOES_CUSTOM_DIR = path.join(__dirname, '..', 'assets', 'kwamis_reacoes');
const REACOES_CACHE_DIR = path.join(os.tmpdir(), 'viper_kwami_reacoes_v58');
const FACES_DIR = path.join(__dirname, '..', 'assets', 'kwamis_faces');
const KWAMIS_DIR = path.join(__dirname, '..', 'assets', 'kwamis');

if (!fs.existsSync(REACOES_CUSTOM_DIR)) fs.mkdirSync(REACOES_CUSTOM_DIR, { recursive: true });
if (!fs.existsSync(REACOES_CACHE_DIR)) fs.mkdirSync(REACOES_CACHE_DIR, { recursive: true });

const KWAMI_MAP = new Map((kwData.kwamis || []).map(k => [String(k.id || '').toLowerCase(), k]));

const MOODS_ORDEM = ['feliz', 'deboche', 'tumblr', 'bravo', 'musica'];
const MOOD_PARA_SLOT = { feliz: 1, deboche: 2, tumblr: 3, bravo: 4, musica: 5 };
const SLOT_PARA_MOOD = { 1: 'feliz', 2: 'deboche', 3: 'tumblr', 4: 'bravo', 5: 'musica' };

const ultimoMoodPorKwami = new Map();

function normalizarMood(mood) {
  const m = String(mood || '').toLowerCase().trim();
  if (MOODS_ORDEM.includes(m)) return m;
  if (/brav|rebel|surt|odio|raiv|fecho/.test(m)) return 'bravo';
  if (/deboc|flop|sarcas|close|lacre|diva/.test(m)) return 'deboche';
  if (/tumb|kylie|sol|aesth|vint/.test(m)) return 'tumblr';
  if (/musi|cant|som|dj|quadrad|danc|pagod/.test(m)) return 'musica';
  return 'feliz';
}

function detectarMoodTexto(textoFala = '', textoUsuario = '', { rebelde = false, ehMusica = false } = {}) {
  if (ehMusica) return 'musica';
  if (rebelde) return 'bravo';
  const comb = `${textoUsuario} ${textoFala}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (/\b(caixa de som|quadradinho|canta|musica|pagode|funk|toca|batida|playlist|solta o som|dj|microfone)\b/.test(comb)) return 'musica';
  if (/\b(fecho|ridicul|inveja|recalcad|se manca|respeit|surto|raiva|odeio|cala|nao sou obrigad|processar|palhac|deselegante|inferno|atacar)\b/.test(comb)) return 'bravo';
  if (/\b(tumblr|kylie|solzinho|querendo ou nao|estetica|aesthetic|glow|look do dia|vintage|polaroid|servi|entreg)\b/.test(comb)) return 'tumblr';
  if (/\b(deboche|malevola|ygona|afonsinha|ray pugliese|luana coutto|maria jose|cururu|blogueirinha|close|lacre|aura|chanel|rolex|todos|autoestima|muito cara|choro e livre|falei to leve|pff|haha|patixa|pepita)\b/.test(comb)) return 'deboche';

  // Alterna suavemente para nunca ficar travado sempre na mesma reação!
  const pool = ['feliz', 'tumblr', 'deboche'];
  return pool[Math.floor(Math.random() * pool.length)];
}

function encontrarBaseImagemKwami(kwamiId) {
  const id = String(kwamiId || 'sass').toLowerCase().trim();
  // 1. Face HD em assets/kwamis_faces/
  for (const ext of ['.jpg', '.jpeg', '.png', '.webp']) {
    const p = path.join(FACES_DIR, `${id}${ext}`);
    if (fs.existsSync(p) && fs.statSync(p).size > 800) return p;
  }
  // 2. Foto estática em assets/kwamis/ (tenta escolher entre várias se houver _1, _2, _3!)
  if (fs.existsSync(KWAMIS_DIR)) {
    const imgs = fs.readdirSync(KWAMIS_DIR).filter(fn => {
      const low = fn.toLowerCase();
      return (low.startsWith(`${id}_`) || low.startsWith(`${id}.`)) && /\.(jpg|jpeg|png|webp)$/i.test(low);
    });
    if (imgs.length) return path.join(KWAMIS_DIR, imgs[0]);
  }
  return null;
}

function listarGaleriaEstaticaKwami(kwamiId) {
  const id = String(kwamiId || '').toLowerCase().trim();
  const res = [];
  if (fs.existsSync(FACES_DIR)) {
    for (const ext of ['.jpg', '.jpeg', '.png', '.webp']) {
      const p = path.join(FACES_DIR, `${id}${ext}`);
      if (fs.existsSync(p) && fs.statSync(p).size > 800) res.push(p);
    }
  }
  if (fs.existsSync(KWAMIS_DIR)) {
    for (const fn of fs.readdirSync(KWAMIS_DIR).sort()) {
      const low = fn.toLowerCase();
      if ((low.startsWith(`${id}_`) || low.startsWith(`${id}.`)) && /\.(jpg|jpeg|png|webp)$/i.test(low)) {
        const full = path.join(KWAMIS_DIR, fn);
        if (!res.includes(full) && fs.statSync(full).size > 800) res.push(full);
      }
    }
  }
  return res;
}

function salvarReacaoCustomKwami(kwamiId, slotOuMood, buffer) {
  const id = String(kwamiId || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const slot = Number(slotOuMood) >= 1 && Number(slotOuMood) <= 5
    ? Number(slotOuMood)
    : (MOOD_PARA_SLOT[normalizarMood(slotOuMood)] || 1);
  const mood = SLOT_PARA_MOOD[slot] || 'feliz';
  const dest = path.join(REACOES_CUSTOM_DIR, `${id}_${mood}.jpg`);
  fs.writeFileSync(dest, buffer);
  // Invalida cache correspondente
  const cached = path.join(REACOES_CACHE_DIR, `reacao_${id}_${mood}.png`);
  try { if (fs.existsSync(cached)) fs.unlinkSync(cached); } catch {}
  return { id, slot, mood, path: dest };
}

function buscarReacaoCustomKwami(kwamiId, mood) {
  const id = String(kwamiId || '').toLowerCase().trim();
  const m = normalizarMood(mood);
  const slot = MOOD_PARA_SLOT[m] || 1;
  for (const cand of [`${id}_${m}.jpg`, `${id}_${m}.png`, `${id}_${slot}.jpg`, `${id}_${slot}.png`]) {
    const p = path.join(REACOES_CUSTOM_DIR, cand);
    if (fs.existsSync(p) && fs.statSync(p).size > 800) return p;
  }
  return null;
}

function escXml(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function criarRetratoVetorialOC(kw, mood) {
  const cor = (kw?.cor && /^#[0-9a-f]{6}$/i.test(kw.cor)) ? kw.cor : '#f472b6';
  const nome = escXml(kw?.nome || 'Kwami');
  const mir = escXml(kw?.miraculous || 'Magico');
  const olhos = mood === 'bravo'
    ? `<ellipse cx="195" cy="245" rx="34" ry="30" fill="#ffffff" stroke="#111827" stroke-width="5"/><ellipse cx="317" cy="245" rx="34" ry="30" fill="#ffffff" stroke="#111827" stroke-width="5"/><circle cx="202" cy="248" r="14" fill="#111827"/><circle cx="310" cy="248" r="14" fill="#111827"/><line x1="158" y1="205" x2="232" y2="228" stroke="#111827" stroke-width="9" stroke-linecap="round"/><line x1="354" y1="205" x2="280" y2="228" stroke="#111827" stroke-width="9" stroke-linecap="round"/><path d="M 228 312 Q 256 292 284 312" fill="none" stroke="#111827" stroke-width="6" stroke-linecap="round"/>`
    : mood === 'deboche'
      ? `<ellipse cx="195" cy="245" rx="34" ry="26" fill="#ffffff" stroke="#111827" stroke-width="5"/><ellipse cx="317" cy="245" rx="34" ry="26" fill="#ffffff" stroke="#111827" stroke-width="5"/><circle cx="206" cy="247" r="13" fill="#111827"/><circle cx="328" cy="247" r="13" fill="#111827"/><rect x="152" y="216" width="88" height="20" rx="6" fill="${cor}"/><rect x="272" y="216" width="88" height="20" rx="6" fill="${cor}"/><path d="M 232 302 Q 262 316 286 294" fill="none" stroke="#111827" stroke-width="6" stroke-linecap="round"/>`
      : mood === 'musica'
        ? `<path d="M 164 246 Q 195 222 226 246" fill="none" stroke="#111827" stroke-width="8" stroke-linecap="round"/><path d="M 286 246 Q 317 222 348 246" fill="none" stroke="#111827" stroke-width="8" stroke-linecap="round"/><ellipse cx="256" cy="306" rx="18" ry="22" fill="#111827"/><ellipse cx="256" cy="314" rx="11" ry="9" fill="#fb7185"/>`
        : `<ellipse cx="195" cy="245" rx="36" ry="38" fill="#ffffff" stroke="#111827" stroke-width="5"/><ellipse cx="317" cy="245" rx="36" ry="38" fill="#ffffff" stroke="#111827" stroke-width="5"/><circle cx="198" cy="248" r="16" fill="#111827"/><circle cx="314" cy="248" r="16" fill="#111827"/><circle cx="190" cy="236" r="6" fill="#ffffff"/><circle cx="306" cy="236" r="6" fill="#ffffff"/><path d="M 226 300 Q 256 326 286 300" fill="none" stroke="#111827" stroke-width="6" stroke-linecap="round"/>`;

  return `
    <defs>
      <radialGradient id="ocBg" cx="50%" cy="40%" r="65%">
        <stop offset="0%" stop-color="${cor}" stop-opacity="0.95"/>
        <stop offset="100%" stop-color="#0f172a"/>
      </radialGradient>
    </defs>
    <rect width="512" height="512" fill="url(#ocBg)"/>
    <circle cx="256" cy="256" r="175" fill="${cor}" stroke="#ffffff" stroke-opacity="0.35" stroke-width="6"/>
    <ellipse cx="152" cy="282" rx="22" ry="12" fill="#fda4af" opacity="0.55"/>
    <ellipse cx="360" cy="282" rx="22" ry="12" fill="#fda4af" opacity="0.55"/>
    ${olhos}
    <text x="256" y="458" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="24" font-weight="bold" opacity="0.9">${nome} · ${mir}</text>`;
}

/**
 * Gera (e faz cache instantâneo em disco) uma das 5 imagens de reação únicas de QUALQUER um dos 27 Kwamis!
 * Moods: feliz | deboche | tumblr | bravo | musica
 */
function gerarFotoReacaoKwamiV58(kwamiId, moodEntrada = 'feliz') {
  const id = String(kwamiId || 'sass').toLowerCase().trim();
  let mood = normalizarMood(moodEntrada);

  // Evita repetir exatamente a mesma reação 2 vezes seguidas se for estado neutro
  if (moodEntrada === 'auto') {
    const ult = ultimoMoodPorKwami.get(id);
    const opts = MOODS_ORDEM.filter(m => m !== ult);
    mood = opts[Math.floor(Math.random() * opts.length)];
  }
  ultimoMoodPorKwami.set(id, mood);

  // 1. Se o dono definiu foto personalizada para esse slot (!setreacaokwami), usa direto!
  const customP = buscarReacaoCustomKwami(id, mood);
  if (customP) return { tipo: 'image', path: customP, mood, custom: true };

  // 2. Cache em disco (reutiliza em <1ms!)
  const cachePath = path.join(REACOES_CACHE_DIR, `reacao_${id}_${mood}.png`);
  if (fs.existsSync(cachePath) && fs.statSync(cachePath).size > 2000) {
    return { tipo: 'image', path: cachePath, mood, custom: false };
  }

  // 3. Monta a reação visual exclusiva combinando a foto do Kwami + transformação + selo artístico!
  const galeria = listarGaleriaEstaticaKwami(id);
  const slotIdx = (MOOD_PARA_SLOT[mood] || 1) - 1;
  // Se o Kwami tiver múltiplas fotos na galeria (ex: sass_1, sass_2, sass_3), cada reação usa uma foto diferente!
  const imgBasePath = galeria.length ? galeria[slotIdx % galeria.length] : encontrarBaseImagemKwami(id);
  const kw = KWAMI_MAP.get(id) || { nome: id.toUpperCase(), miraculous: 'Kwami', cor: '#48f5c7' };

  let baseLayer = '';
  if (imgBasePath && fs.existsSync(imgBasePath)) {
    const ext = path.extname(imgBasePath).toLowerCase();
    const mime = ext === '.png' ? 'image/png' : (ext === '.webp' ? 'image/webp' : 'image/jpeg');
    const b64 = fs.readFileSync(imgBasePath).toString('base64');
    const uri = `data:${mime};base64,${b64}`;

    // Enquadramentos distintos para cada uma das 5 reações!
    const tfMap = {
      feliz:   'translate(0,0) scale(1.02)',
      deboche: 'translate(512,0) scale(-1.08, 1.08) translate(16,-14)',
      tumblr:  'translate(-18,-18) scale(1.07)',
      bravo:   'translate(-34,-34) scale(1.14)',
      musica:  'translate(-14,-14) scale(1.06)'
    };
    baseLayer = `<g transform="${tfMap[mood] || ''}"><image href="${uri}" x="0" y="0" width="512" height="512" preserveAspectRatio="xMidYMid slice"/></g>`;
  } else {
    baseLayer = criarRetratoVetorialOC(kw, mood);
  }

  // Overlays exclusivos para cada um dos 5 humores (limpos, sem texto bugado e sem cara de IA genérica!)
  const overlays = {
    feliz: {
      tint: '<rect width="512" height="512" fill="url(#gFeliz)" opacity="0.28"/>',
      defs: '<linearGradient id="gFeliz" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fde047"/><stop offset="100%" stop-color="#f472b6"/></linearGradient>',
      decor: `
        <path d="M 62 72 L 70 50 L 78 72 L 100 80 L 78 88 L 70 110 L 62 88 L 40 80 Z" fill="#fef08a" opacity="0.92"/>
        <path d="M 436 86 L 441 70 L 446 86 L 462 91 L 446 96 L 441 112 L 436 96 L 420 91 Z" fill="#ffffff" opacity="0.9"/>
        <circle cx="442" cy="148" r="8" fill="#f9a8d4" opacity="0.85"/>
        <rect x="14" y="14" width="484" height="484" rx="28" fill="none" stroke="#fde047" stroke-width="5" opacity="0.7"/>`,
      badgeBg: '#ec4899',
      badgeTxt: 'VIBE FELIZ'
    },
    deboche: {
      tint: '<rect width="512" height="512" fill="url(#gDeb)" opacity="0.34"/>',
      defs: '<linearGradient id="gDeb" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#7c3aed"/><stop offset="100%" stop-color="#f59e0b"/></linearGradient>',
      decor: `
        <!-- Óculos escuros Floptok no canto superior direito -->
        <g transform="translate(352, 34) rotate(-8)">
          <rect x="0" y="0" width="54" height="28" rx="9" fill="#09090b" stroke="#facc15" stroke-width="3.5"/>
          <rect x="64" y="0" width="54" height="28" rx="9" fill="#09090b" stroke="#facc15" stroke-width="3.5"/>
          <line x1="54" y1="11" x2="64" y2="11" stroke="#facc15" stroke-width="4"/>
          <line x1="10" y1="8" x2="26" y2="20" stroke="#ffffff" stroke-width="2.5" opacity="0.7"/>
          <line x1="74" y1="8" x2="90" y2="20" stroke="#ffffff" stroke-width="2.5" opacity="0.7"/>
        </g>
        <rect x="14" y="14" width="484" height="484" rx="28" fill="none" stroke="#facc15" stroke-width="6" opacity="0.85"/>`,
      badgeBg: '#7c3aed',
      badgeTxt: 'MODO FLOPTOK'
    },
    tumblr: {
      tint: '<rect width="512" height="512" fill="url(#gTumblr)" opacity="0.36"/>',
      defs: '<linearGradient id="gTumblr" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#fb923c"/><stop offset="50%" stop-color="#f472b6"/><stop offset="100%" stop-color="#312e81"/></linearGradient>',
      decor: `
        <!-- Estética Polaroid / Solzinho Tumblr -->
        <circle cx="84" cy="78" r="36" fill="#fef08a" opacity="0.55"/>
        <circle cx="84" cy="78" r="20" fill="#ffffff" opacity="0.7"/>
        <rect x="18" y="18" width="476" height="476" rx="18" fill="none" stroke="#fff7ed" stroke-width="10" opacity="0.82"/>
        <rect x="28" y="28" width="456" height="456" rx="12" fill="none" stroke="#fb7185" stroke-width="2" stroke-dasharray="10 6" opacity="0.7"/>`,
      badgeBg: '#db2777',
      badgeTxt: 'SOLZINHO TUMBLR'
    },
    bravo: {
      tint: '<rect width="512" height="512" fill="url(#gBravo)" opacity="0.38"/>',
      defs: '<radialGradient id="gBravo" cx="50%" cy="50%" r="65%"><stop offset="35%" stop-color="#000000" stop-opacity="0"/><stop offset="100%" stop-color="#dc2626" stop-opacity="0.95"/></radialGradient>',
      decor: `
        <!-- Símbolo de raiva anime / surto -->
        <g transform="translate(396, 44)" stroke="#ef4444" stroke-width="7" stroke-linecap="round" fill="none">
          <path d="M 10 28 Q 28 28 28 10"/>
          <path d="M 46 10 Q 46 28 64 28"/>
          <path d="M 10 46 Q 28 46 28 64"/>
          <path d="M 64 46 Q 46 46 46 64"/>
        </g>
        <rect x="14" y="14" width="484" height="484" rx="28" fill="none" stroke="#ef4444" stroke-width="7" opacity="0.9"/>`,
      badgeBg: '#dc2626',
      badgeTxt: 'FECHO / SURTO'
    },
    musica: {
      tint: '<rect width="512" height="512" fill="url(#gMus)" opacity="0.34"/>',
      defs: '<linearGradient id="gMus" x1="0" y1="1" x2="1" y2="0"><stop offset="0%" stop-color="#06b6d4"/><stop offset="100%" stop-color="#a855f7"/></linearGradient>',
      decor: `
        <!-- Barras de Equalizador DJ Caixa de Som na base -->
        <g transform="translate(34, 392)" opacity="0.88">
          <rect x="0" y="28" width="12" height="34" rx="4" fill="#22d3ee"/>
          <rect x="18" y="12" width="12" height="50" rx="4" fill="#f472b6"/>
          <rect x="36" y="20" width="12" height="42" rx="4" fill="#48f5c7"/>
          <rect x="54" y="4" width="12" height="58" rx="4" fill="#fde047"/>
          <rect x="72" y="18" width="12" height="44" rx="4" fill="#c084fc"/>
          <rect x="90" y="30" width="12" height="32" rx="4" fill="#22d3ee"/>
        </g>
        <!-- Nota musical estilizada no topo -->
        <g transform="translate(418, 42)" fill="#48f5c7" stroke="#0f172a" stroke-width="2">
          <circle cx="14" cy="48" r="11"/>
          <circle cx="48" cy="40" r="11"/>
          <path d="M 23 48 L 23 10 L 57 2 L 57 40 L 50 40 L 50 12 L 30 17 L 30 48 Z"/>
        </g>
        <rect x="14" y="14" width="484" height="484" rx="28" fill="none" stroke="#48f5c7" stroke-width="6" opacity="0.88"/>`,
      badgeBg: '#0891b2',
      badgeTxt: 'DJ CAIXA DE SOM'
    }
  };

  const ov = overlays[mood] || overlays.feliz;
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>${ov.defs}</defs>
  ${baseLayer}
  ${ov.tint}
  ${ov.decor}
  <rect x="278" y="446" width="206" height="40" rx="20" fill="${ov.badgeBg}" fill-opacity="0.92" stroke="#ffffff" stroke-opacity="0.45" stroke-width="2"/>
  <text x="381" y="472" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="16" font-weight="bold" letter-spacing="1">${ov.badgeTxt}</text>
</svg>`;

  try {
    const png = svgToPng(svg, { natal: false });
    if (png && png.length > 2000) {
      fs.writeFileSync(cachePath, png);
      return { tipo: 'image', path: cachePath, mood, custom: false };
    }
  } catch (e) {
    console.log('[KWAMI REACAO V58 AVISO]', e?.message || e);
  }

  return imgBasePath ? { tipo: 'image', path: imgBasePath, mood, custom: false } : null;
}

module.exports = {
  MOODS_ORDEM,
  MOOD_PARA_SLOT,
  SLOT_PARA_MOOD,
  REACOES_CUSTOM_DIR,
  normalizarMood,
  detectarMoodTexto,
  salvarReacaoCustomKwami,
  buscarReacaoCustomKwami,
  gerarFotoReacaoKwamiV58
};
