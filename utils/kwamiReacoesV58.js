const fs = require('fs');
const path = require('path');
const os = require('os');
const { svgToPng } = require('./graphics');

const REACOES_DIR = path.join(__dirname, '..', 'assets', 'kwamis_reacoes');
const FACES_DIR = path.join(__dirname, '..', 'assets', 'kwamis_faces');
const KWAMIS_DIR = path.join(__dirname, '..', 'assets', 'kwamis');
const VAR_CACHE_DIR = path.join(os.tmpdir(), 'viper_kwami_10vars_v61');

if (!fs.existsSync(REACOES_DIR)) fs.mkdirSync(REACOES_DIR, { recursive: true });
if (!fs.existsSync(VAR_CACHE_DIR)) fs.mkdirSync(VAR_CACHE_DIR, { recursive: true });

const MOODS_ORDEM = ['feliz', 'deboche', 'tumblr', 'bravo', 'musica', 'verao', 'apaixonado', 'choque'];
const MOOD_PARA_SLOT = { feliz: 1, deboche: 2, tumblr: 3, bravo: 4, musica: 5, verao: 6, apaixonado: 7, choque: 8 };
const SLOT_PARA_MOOD = { 1: 'feliz', 2: 'deboche', 3: 'tumblr', 4: 'bravo', 5: 'musica', 6: 'verao', 7: 'apaixonado', 8: 'choque' };

const ultimoMoodPorKwami = new Map();
const shuffleBags = new Map();

const VARIACOES_10 = [
  { id: 0, tf: 'translate(0,0) scale(1.00)',                          grad: ['#fde047', '#f97316'], op: 0.12, ring: '#fde047', dash: '0',     tag: '01/10', decor: 'stars' },
  { id: 1, tf: 'translate(512,0) scale(-1.06,1.06) translate(12,-10)', grad: ['#f472b6', '#fb923c'], op: 0.18, ring: '#f472b6', dash: '14 8',  tag: '02/10', decor: 'sparkles' },
  { id: 2, tf: 'translate(-20,-18) scale(1.08)',                       grad: ['#38bdf8', '#facc15'], op: 0.16, ring: '#38bdf8', dash: '0',     tag: '03/10', decor: 'waves' },
  { id: 3, tf: 'translate(-32,-26) scale(1.13)',                       grad: ['#a855f7', '#ec4899'], op: 0.20, ring: '#c084fc', dash: '10 6',  tag: '04/10', decor: 'glow' },
  { id: 4, tf: 'translate(512,0) scale(-1.10,1.10) translate(22,-18)', grad: ['#f97316', '#fde047'], op: 0.22, ring: '#fb923c', dash: '0',     tag: '05/10', decor: 'sun' },
  { id: 5, tf: 'translate(-12,-28) scale(1.07)',                       grad: ['#22d3ee', '#818cf8'], op: 0.17, ring: '#48f5c7', dash: '18 8',  tag: '06/10', decor: 'hud' },
  { id: 6, tf: 'translate(-24,-10) scale(1.10)',                       grad: ['#fb7185', '#f59e0b'], op: 0.19, ring: '#fda4af', dash: '0',     tag: '07/10', decor: 'hearts' },
  { id: 7, tf: 'translate(512,0) scale(-1.04,1.04) translate(8,-6)',   grad: ['#facc15', '#22c55e'], op: 0.15, ring: '#facc15', dash: '12 6',  tag: '08/10', decor: 'polaroid' },
  { id: 8, tf: 'translate(-36,-34) scale(1.15)',                       grad: ['#ec4899', '#6366f1'], op: 0.21, ring: '#f472b6', dash: '0',     tag: '09/10', decor: 'stars' },
  { id: 9, tf: 'translate(512,0) scale(-1.12,1.12) translate(26,-22)', grad: ['#fb923c', '#38bdf8'], op: 0.18, ring: '#fde047', dash: '16 10', tag: '10/10', decor: 'sun' }
];

function sacarVariacaoSemRepetir(kwamiId, mood) {
  const key = `${kwamiId}:${mood}`;
  let bag = shuffleBags.get(key);
  if (!Array.isArray(bag) || bag.length === 0) {
    bag = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    shuffleBags.set(key, bag);
  }
  return bag.pop();
}

function limparCacheAntigoSeNecessario() {
  try {
    const files = fs.readdirSync(VAR_CACHE_DIR);
    if (files.length <= 140) return;
    const ordenados = files.map(fn => {
      const p = path.join(VAR_CACHE_DIR, fn);
      return { p, mt: fs.statSync(p).mtimeMs };
    }).sort((a, b) => a.mt - b.mt);
    for (const item of ordenados.slice(0, 45)) {
      try { fs.unlinkSync(item.p); } catch {}
    }
  } catch {}
}

function normalizarMood(mood) {
  const m = String(mood || '').toLowerCase().trim();
  if (MOODS_ORDEM.includes(m)) return m;
  if (/^[1-8]$/.test(m)) return SLOT_PARA_MOOD[Number(m)] || 'feliz';
  if (/brav|rebel|surt|odio|raiv|fecho/.test(m)) return 'bravo';
  if (/deboc|flop|sarcas|close|lacre|diva/.test(m)) return 'deboche';
  if (/tumb|kylie|aesth|vint/.test(m)) return 'tumblr';
  if (/musi|cant|som|dj|quadrad|danc|pagod|funk/.test(m)) return 'musica';
  if (/vera|praia|sol|calor|tropical|vipersun|bronze|onda|churrasco|caipirinha|coco/.test(m)) return 'verao';
  if (/apaix|amor|carinh|fof|coracao|beijo|mimo|saudad/.test(m)) return 'apaixonado';
  if (/choq|passad|chocado|chocada|socorro|mds|meu deus|fofoca|plot|surpres/.test(m)) return 'choque';
  return 'feliz';
}

function detectarMoodTexto(textoFala = '', textoUsuario = '', { rebelde = false, ehMusica = false } = {}) {
  if (ehMusica) return 'musica';
  if (rebelde) return 'bravo';
  const comb = `${textoUsuario} ${textoFala}`.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/\b(caixa de som|quadradinho|canta|musica|pagode|funk|toca|batida|playlist|solta o som|dj|microfone|ouvir|show|karaoke|hit|housewife|midnight sun)\b/.test(comb)) return 'musica';
  if (/\b(fecho|ridicul|inveja|recalcad|se manca|respeit|surto|raiva|odeio|cala|nao sou obrigad|processar|palhac|deselegante|inferno|atacar|beije meus pes|servo)\b/.test(comb)) return 'bravo';
  if (/\b(passada|chocado|chocada|socorro|meu deus|mds|fofoca|babado|mentira|impossivel|que isso|eita|uau)\b/.test(comb)) return 'choque';
  if (/\b(te amo|amo voce|te adoro|carinho|abraco|beijinho|fofo|fofa|meu amor|coracao|mimo|saudade|parceiro|melhor amigo)\b/.test(comb)) return 'apaixonado';
  if (/\b(praia|verao|vipersun|tropical|sol|calor|piscina|bronze|churrasco|caipirinha|agua de coco|luau|por do sol|surfar|picole)\b/.test(comb)) return 'verao';
  if (/\b(tumblr|kylie|solzinho|querendo ou nao|estetica|aesthetic|glow|look do dia|vintage|polaroid|servi|entreg)\b/.test(comb)) return 'tumblr';
  if (/\b(deboche|malevola|ygona|afonsinha|ray pugliese|luana coutto|maria jose|cururu|blogueirinha|close|lacre|aura|chanel|rolex|todos|autoestima|muito cara|choro e livre|falei to leve|pff|haha|patixa|pepita)\b/.test(comb)) return 'deboche';

  let era = 'vipersun';
  try { era = require('./natal').getTemaAtivoChat() || 'vipersun'; } catch {}
  const pool = era === 'vipersun' ? ['verao', 'feliz', 'tumblr', 'deboche'] : ['feliz', 'tumblr', 'deboche'];
  return pool[Math.floor(Math.random() * pool.length)];
}

function salvarReacaoCustomKwami(kwamiId, slotOuMood, buffer) {
  const id = String(kwamiId || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const slot = Number(slotOuMood) >= 1 && Number(slotOuMood) <= 8 ? Number(slotOuMood) : (MOOD_PARA_SLOT[normalizarMood(slotOuMood)] || 1);
  const mood = SLOT_PARA_MOOD[slot] || 'feliz';
  const dest = path.join(REACOES_DIR, `${id}_custom_${slot}_${mood}.jpg`);
  fs.writeFileSync(dest, buffer);
  return { id, slot, mood, path: dest };
}

function buscarReacaoCustomKwami(kwamiId, mood) {
  const id = String(kwamiId || '').toLowerCase().trim();
  const m = normalizarMood(mood);
  const slot = MOOD_PARA_SLOT[m] || 1;
  for (const cand of [`${id}_custom_${slot}_${m}.jpg`, `${id}_custom_${slot}_${m}.png`, `${id}_${m}.jpg`, `${id}_${slot}.jpg`]) {
    const p = path.join(REACOES_DIR, cand);
    if (fs.existsSync(p) && fs.statSync(p).size > 800) return p;
  }
  return null;
}

function coletarFontesReaisKwami(id, slotPreferido, mood) {
  const fontes = [];
  const bundled = path.join(REACOES_DIR, `${id}_${slotPreferido}_${mood}.jpg`);
  if (fs.existsSync(bundled) && fs.statSync(bundled).size > 800) fontes.push(bundled);
  for (const ext of ['.jpg', '.jpeg', '.png', '.webp']) {
    const fp = path.join(FACES_DIR, `${id}${ext}`);
    if (fs.existsSync(fp) && fs.statSync(fp).size > 800 && !fontes.includes(fp)) fontes.push(fp);
  }
  if (fs.existsSync(KWAMIS_DIR)) {
    for (const fn of fs.readdirSync(KWAMIS_DIR).sort()) {
      const low = fn.toLowerCase();
      if ((low.startsWith(`${id}.`) || low.startsWith(`${id}_`)) && /\.(jpe?g|png|webp)$/i.test(low)) {
        const fp = path.join(KWAMIS_DIR, fn);
        if (fs.statSync(fp).size > 800 && !fontes.includes(fp)) fontes.push(fp);
      }
    }
  }
  for (let s = 1; s <= 8; s++) {
    const mS = SLOT_PARA_MOOD[s];
    const pS = path.join(REACOES_DIR, `${id}_${s}_${mS}.jpg`);
    if (fs.existsSync(pS) && fs.statSync(pS).size > 800 && !fontes.includes(pS)) fontes.push(pS);
  }
  return fontes;
}

function decorSvgVariacao(tipo, cor) {
  if (tipo === 'sun') return `<circle cx="446" cy="64" r="34" fill="#fef08a" fill-opacity="0.48"/><circle cx="446" cy="64" r="18" fill="#ffffff" fill-opacity="0.72"/>`;
  if (tipo === 'waves') return `<path d="M 24 468 Q 56 452 88 468 T 152 468 T 216 468" fill="none" stroke="#38bdf8" stroke-width="5" stroke-linecap="round" opacity="0.82"/>`;
  if (tipo === 'hearts') return `<circle cx="436" cy="64" r="12" fill="#f43f5e" opacity="0.85"/><circle cx="454" cy="64" r="12" fill="#f43f5e" opacity="0.85"/><polygon points="424,68 466,68 445,92" fill="#f43f5e" opacity="0.85"/>`;
  if (tipo === 'polaroid') return `<rect x="18" y="18" width="476" height="476" rx="14" fill="none" stroke="#fff7ed" stroke-width="10" opacity="0.82"/>`;
  if (tipo === 'hud') return `<path d="M 24 68 L 24 24 L 68 24 M 444 24 L 488 24 L 488 68 M 24 444 L 24 488 L 68 488 M 444 488 L 488 488 L 488 444" fill="none" stroke="${cor}" stroke-width="6" stroke-linecap="round" opacity="0.88"/>`;
  return `<path d="M 442 42 L 448 60 L 466 66 L 448 72 L 442 90 L 436 72 L 418 66 L 436 60 Z" fill="#fef08a" opacity="0.9"/><circle cx="404" cy="102" r="6" fill="${cor}" opacity="0.85"/>`;
}

function renderizarVariacaoKwami(id, mood, slot, varIdx) {
  const bundledP = path.join(REACOES_DIR, `${id}_${slot}_${mood}.jpg`);
  if (varIdx === 0 && fs.existsSync(bundledP) && fs.statSync(bundledP).size > 800) return bundledP;
  const cacheP = path.join(VAR_CACHE_DIR, `${id}_${mood}_v${varIdx}.png`);
  if (fs.existsSync(cacheP) && fs.statSync(cacheP).size > 2000) return cacheP;
  const fontes = coletarFontesReaisKwami(id, slot, mood);
  if (!fontes.length) return null;

  const srcPath = fontes[varIdx % fontes.length];
  const v = VARIACOES_10[varIdx % VARIACOES_10.length];
  const ext = path.extname(srcPath).toLowerCase();
  const mime = ext === '.png' ? 'image/png' : (ext === '.webp' ? 'image/webp' : 'image/jpeg');
  const uri = `data:${mime};base64,${fs.readFileSync(srcPath).toString('base64')}`;
  const dashAttr = v.dash !== '0' ? `stroke-dasharray="${v.dash}"` : '';

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs><linearGradient id="kvG" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${v.grad[0]}"/><stop offset="100%" stop-color="${v.grad[1]}"/></linearGradient></defs>
  <g transform="${v.tf}"><image href="${uri}" x="0" y="0" width="512" height="512" preserveAspectRatio="xMidYMid slice"/></g>
  <rect width="512" height="512" fill="url(#kvG)" fill-opacity="${v.op}"/>
  ${decorSvgVariacao(v.decor, v.ring)}
  <rect x="10" y="10" width="492" height="492" rx="26" fill="none" stroke="${v.ring}" stroke-width="6" ${dashAttr} opacity="0.86"/>
  <rect x="24" y="454" width="114" height="32" rx="16" fill="#0f172a" fill-opacity="0.82" stroke="${v.ring}" stroke-width="2"/>
  <text x="81" y="475" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="14" font-weight="bold">${mood.toUpperCase()} ${v.tag}</text>
</svg>`;

  try {
    const png = svgToPng(svg, { natal: false });
    if (png && png.length > 2000) {
      limparCacheAntigoSeNecessario();
      fs.writeFileSync(cacheP, png);
      return cacheP;
    }
  } catch {}
  return fs.existsSync(bundledP) ? bundledP : srcPath;
}

function gerarFotoReacaoKwamiV58(kwamiId, moodEntrada = 'feliz') {
  const id = String(kwamiId || 'sass').toLowerCase().replace(/[^a-z0-9]/g, '').trim();
  let mood = normalizarMood(moodEntrada);
  if (moodEntrada === 'auto') {
    const ult = ultimoMoodPorKwami.get(id);
    const opts = MOODS_ORDEM.filter(m => m !== ult);
    mood = opts[Math.floor(Math.random() * opts.length)];
  }
  ultimoMoodPorKwami.set(id, mood);
  const slot = MOOD_PARA_SLOT[mood] || 1;
  const customP = buscarReacaoCustomKwami(id, mood);
  if (customP) return { tipo: 'image', path: customP, mood, slot, variacao: 0, custom: true };

  const varIdx = sacarVariacaoSemRepetir(id, mood);
  const imgPath = renderizarVariacaoKwami(id, mood, slot, varIdx);
  if (imgPath && fs.existsSync(imgPath)) return { tipo: 'image', path: imgPath, mood, slot, variacao: varIdx + 1, custom: false };

  for (const ext of ['.jpg', '.jpeg', '.png', '.webp']) {
    const pFace = path.join(FACES_DIR, `${id}${ext}`);
    if (fs.existsSync(pFace) && fs.statSync(pFace).size > 800) return { tipo: 'image', path: pFace, mood, slot, variacao: 1, custom: false };
  }
  return null;
}

function listarTodasReacoesKwami(kwamiId) {
  const id = String(kwamiId || 'sass').toLowerCase().replace(/[^a-z0-9]/g, '').trim();
  return MOODS_ORDEM.map((m, idx) => {
    const slot = idx + 1;
    const customP = buscarReacaoCustomKwami(id, m);
    const bundledP = path.join(REACOES_DIR, `${id}_${slot}_${m}.jpg`);
    const p = customP || (fs.existsSync(bundledP) ? bundledP : null);
    return { slot, mood: m, path: p, custom: Boolean(customP) };
  });
}

module.exports = {
  MOODS_ORDEM, MOOD_PARA_SLOT, SLOT_PARA_MOOD, REACOES_CUSTOM_DIR: REACOES_DIR,
  normalizarMood, detectarMoodTexto, salvarReacaoCustomKwami, buscarReacaoCustomKwami,
  gerarFotoReacaoKwamiV58, listarTodasReacoesKwami
};
