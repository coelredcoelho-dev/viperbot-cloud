const fs = require('fs');
const path = require('path');

const REACOES_DIR = path.join(__dirname, '..', 'assets', 'kwamis_reacoes');
const FACES_DIR = path.join(__dirname, '..', 'assets', 'kwamis_faces');
const KWAMIS_DIR = path.join(__dirname, '..', 'assets', 'kwamis');

if (!fs.existsSync(REACOES_DIR)) fs.mkdirSync(REACOES_DIR, { recursive: true });

const MOODS_ORDEM = ['feliz', 'deboche', 'tumblr', 'bravo', 'musica'];
const MOOD_PARA_SLOT = { feliz: 1, deboche: 2, tumblr: 3, bravo: 4, musica: 5 };
const SLOT_PARA_MOOD = { 1: 'feliz', 2: 'deboche', 3: 'tumblr', 4: 'bravo', 5: 'musica' };

const ultimoMoodPorKwami = new Map();

function normalizarMood(mood) {
  const m = String(mood || '').toLowerCase().trim();
  if (MOODS_ORDEM.includes(m)) return m;
  if (/^[1-5]$/.test(m)) return SLOT_PARA_MOOD[Number(m)] || 'feliz';
  if (/brav|rebel|surt|odio|raiv|fecho/.test(m)) return 'bravo';
  if (/deboc|flop|sarcas|close|lacre|diva/.test(m)) return 'deboche';
  if (/tumb|kylie|sol|aesth|vint/.test(m)) return 'tumblr';
  if (/musi|cant|som|dj|quadrad|danc|pagod|funk/.test(m)) return 'musica';
  return 'feliz';
}

function detectarMoodTexto(textoFala = '', textoUsuario = '', { rebelde = false, ehMusica = false } = {}) {
  if (ehMusica) return 'musica';
  if (rebelde) return 'bravo';
  const comb = `${textoUsuario} ${textoFala}`
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (/\b(caixa de som|quadradinho|canta|musica|pagode|funk|toca|batida|playlist|solta o som|dj|microfone|ouvir|show|karaoke|hit)\b/.test(comb)) return 'musica';
  if (/\b(fecho|ridicul|inveja|recalcad|se manca|respeit|surto|raiva|odeio|cala|nao sou obrigad|processar|palhac|deselegante|inferno|atacar|beije meus pes|servo)\b/.test(comb)) return 'bravo';
  if (/\b(tumblr|kylie|solzinho|querendo ou nao|estetica|aesthetic|glow|look do dia|vintage|polaroid|servi|entreg)\b/.test(comb)) return 'tumblr';
  if (/\b(deboche|malevola|ygona|afonsinha|ray pugliese|luana coutto|maria jose|cururu|blogueirinha|close|lacre|aura|chanel|rolex|todos|autoestima|muito cara|choro e livre|falei to leve|pff|haha|patixa|pepita)\b/.test(comb)) return 'deboche';

  // Rotaciona entre feliz / tumblr / deboche para as 5 reações sempre mudarem!
  const pool = ['feliz', 'tumblr', 'deboche'];
  return pool[Math.floor(Math.random() * pool.length)];
}

function salvarReacaoCustomKwami(kwamiId, slotOuMood, buffer) {
  const id = String(kwamiId || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const slot = Number(slotOuMood) >= 1 && Number(slotOuMood) <= 5
    ? Number(slotOuMood)
    : (MOOD_PARA_SLOT[normalizarMood(slotOuMood)] || 1);
  const mood = SLOT_PARA_MOOD[slot] || 'feliz';
  const dest = path.join(REACOES_DIR, `${id}_custom_${slot}_${mood}.jpg`);
  fs.writeFileSync(dest, buffer);
  return { id, slot, mood, path: dest };
}

function buscarReacaoCustomKwami(kwamiId, mood) {
  const id = String(kwamiId || '').toLowerCase().trim();
  const m = normalizarMood(mood);
  const slot = MOOD_PARA_SLOT[m] || 1;
  const candidatos = [
    `${id}_custom_${slot}_${m}.jpg`,
    `${id}_custom_${slot}_${m}.png`,
    `${id}_${m}.jpg`,
    `${id}_${slot}.jpg`
  ];
  for (const cand of candidatos) {
    const p = path.join(REACOES_DIR, cand);
    if (fs.existsSync(p) && fs.statSync(p).size > 800) return p;
  }
  return null;
}

/**
 * Carrega instantaneamente (<1ms, zero CPU/RAM!) uma das 5 imagens pré-geradas em `assets/kwamis_reacoes/`
 * para QUALQUER um dos 27 Kwamis (135 imagens reais já incluídas no projeto!).
 */
function gerarFotoReacaoKwamiV58(kwamiId, moodEntrada = 'feliz') {
  const id = String(kwamiId || 'sass').toLowerCase().replace(/[^a-z0-9]/g, '').trim();
  let mood = normalizarMood(moodEntrada);

  if (moodEntrada === 'auto') {
    const ult = ultimoMoodPorKwami.get(id);
    const opts = MOODS_ORDEM.filter(m => m !== ult);
    mood = opts[Math.floor(Math.random() * opts.length)];
  }
  // Evita mostrar exatamente o mesmo mood 2 vezes seguidas em falas neutras
  if (mood === ultimoMoodPorKwami.get(id) && (mood === 'feliz' || mood === 'tumblr' || mood === 'deboche')) {
    const alt = ['feliz', 'tumblr', 'deboche'].filter(x => x !== mood);
    mood = alt[Math.floor(Math.random() * alt.length)];
  }
  ultimoMoodPorKwami.set(id, mood);

  const slot = MOOD_PARA_SLOT[mood] || 1;

  // 1. Foto customizada do usuário (!setreacaokwami)
  const customP = buscarReacaoCustomKwami(id, mood);
  if (customP) return { tipo: 'image', path: customP, mood, slot, custom: true };

  // 2. Imagem oficial pré-gerada em assets/kwamis_reacoes/<id>_<slot>_<mood>.jpg (135 imagens reais!)
  const bundledP = path.join(REACOES_DIR, `${id}_${slot}_${mood}.jpg`);
  if (fs.existsSync(bundledP) && fs.statSync(bundledP).size > 800) {
    return { tipo: 'image', path: bundledP, mood, slot, custom: false };
  }

  // 3. Fallback: qualquer reação daquele Kwami ou face HD
  for (const sTry of [1, 2, 3, 4, 5]) {
    const mTry = SLOT_PARA_MOOD[sTry];
    const pTry = path.join(REACOES_DIR, `${id}_${sTry}_${mTry}.jpg`);
    if (fs.existsSync(pTry) && fs.statSync(pTry).size > 800) {
      return { tipo: 'image', path: pTry, mood: mTry, slot: sTry, custom: false };
    }
  }
  for (const ext of ['.jpg', '.jpeg', '.png', '.webp']) {
    const pFace = path.join(FACES_DIR, `${id}${ext}`);
    if (fs.existsSync(pFace) && fs.statSync(pFace).size > 800) {
      return { tipo: 'image', path: pFace, mood, slot, custom: false };
    }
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
  MOODS_ORDEM,
  MOOD_PARA_SLOT,
  SLOT_PARA_MOOD,
  REACOES_CUSTOM_DIR: REACOES_DIR,
  normalizarMood,
  detectarMoodTexto,
  salvarReacaoCustomKwami,
  buscarReacaoCustomKwami,
  gerarFotoReacaoKwamiV58,
  listarTodasReacoesKwami
};
