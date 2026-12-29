const fs = require('fs');
const path = require('path');
const { comandoExiste, rodarBinarioSeguro } = require('./mediaEngine');
const { gerarFotoReacaoKwamiV58 } = require('./kwamiReacoesV58');

const KWAMIS_DIR = path.join(__dirname, '..', 'assets', 'kwamis');
const KWAMIS_CUSTOM_DIR = path.join(__dirname, '..', 'assets', 'kwamis_custom');
const KWAMIS_FACES_DIR = path.join(__dirname, '..', 'assets', 'kwamis_faces');
if (!fs.existsSync(KWAMIS_DIR)) fs.mkdirSync(KWAMIS_DIR, { recursive: true });
if (!fs.existsSync(KWAMIS_CUSTOM_DIR)) fs.mkdirSync(KWAMIS_CUSTOM_DIR, { recursive: true });

const ultimoUsadoKwami = new Map();

/**
 * Converte QUALQUER GIF animado para MP4 ultraleve compatível 100% com WhatsApp (gifPlayback: true).
 * Rápido no Render (ultrafast + baseline + yuv420p) para os GIFs dos Kwamis voltarem a rodar liso!
 */
async function garantirMp4DoGif(gifPath) {
  const mp4Path = gifPath.replace(/\.gif$/i, '_v37.mp4');
  if (fs.existsSync(mp4Path) && fs.statSync(mp4Path).size > 1500) {
    return mp4Path;
  }
  if (!comandoExiste('ffmpeg') || !fs.existsSync(gifPath)) return null;
  const tamBytes = fs.statSync(gifPath).size;
  const loopArgs = tamBytes < 250000 ? ['-stream_loop', '2'] : ['-stream_loop', '1'];
  try {
    await rodarBinarioSeguro('ffmpeg', [
      '-nostdin', '-y',
      ...loopArgs,
      '-i', gifPath,
      '-an',
      '-t', '6',
      '-movflags', '+faststart',
      '-pix_fmt', 'yuv420p',
      '-profile:v', 'baseline',
      '-level', '3.0',
      '-vf', 'fps=15,scale=min(420\\,iw):-2:flags=fast_bilinear,scale=trunc(iw/2)*2:trunc(ih/2)*2',
      '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '25',
      mp4Path
    ], 22000);
    if (fs.existsSync(mp4Path) && fs.statSync(mp4Path).size > 1500) {
      return mp4Path;
    }
  } catch (e) {
    console.log('[KWAMI GIF->MP4 AVISO]', e.message);
  }
  return null;
}

/**
 * Anima suavemente uma imagem estática de Kwami em MP4 rápido (<1.5s) quando o Kwami só tiver .jpg!
 */
async function animarFotoKwamiSuave(imgPath) {
  const mp4Path = imgPath.replace(/\.(jpg|jpeg|png|webp)$/i, '_float_v37.mp4');
  if (fs.existsSync(mp4Path) && fs.statSync(mp4Path).size > 1500) return mp4Path;
  if (!comandoExiste('ffmpeg') || !fs.existsSync(imgPath)) return null;
  try {
    await rodarBinarioSeguro('ffmpeg', [
      '-nostdin', '-y', '-loop', '1', '-i', imgPath,
      '-t', '2.5', '-an',
      '-vf', "scale=360:360:force_original_aspect_ratio=increase,crop=360:360,zoompan=z='1+0.06*sin(on*PI/18)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s=320x320:fps=12,format=yuv420p",
      '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '25',
      '-profile:v', 'baseline', '-movflags', '+faststart',
      mp4Path
    ], 15000);
    if (fs.existsSync(mp4Path) && fs.statSync(mp4Path).size > 1500) return mp4Path;
  } catch {}
  return null;
}

function listarArquivosKwami(dir, id) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(fn => {
    const low = fn.toLowerCase();
    if (low.includes('_v23.mp4') || low.includes('_v37.mp4') || low.includes('_float_')) return false;
    return (low.startsWith(`${id}_`) || low.startsWith(`${id}.`)) && /\.(mp4|gif|jpg|jpeg|png|webp)$/i.test(low);
  });
}

function limparMidiaCustomKwami(kwamiId) {
  const id = String(kwamiId || '').toLowerCase().trim();
  if (!id || !fs.existsSync(KWAMIS_CUSTOM_DIR)) return;
  for (const fn of fs.readdirSync(KWAMIS_CUSTOM_DIR)) {
    const low = fn.toLowerCase();
    if (low.startsWith(`${id}_`) || low.startsWith(`${id}.`)) {
      try { fs.unlinkSync(path.join(KWAMIS_CUSTOM_DIR, fn)); } catch {}
    }
  }
}

function buscarFotoEstaticaKwami(kwamiId) {
  const id = String(kwamiId || '').toLowerCase().trim();
  if (!id) return null;
  for (const dir of [KWAMIS_CUSTOM_DIR, KWAMIS_FACES_DIR, KWAMIS_DIR]) {
    if (!fs.existsSync(dir)) continue;
    for (const ext of ['.jpg', '.jpeg', '.png', '.webp']) {
      const p = path.join(dir, `${id}${ext}`);
      if (fs.existsSync(p)) return p;
    }
    const imgs = listarArquivosKwami(dir, id).filter(f => /\.(jpg|jpeg|png|webp)$/i.test(f));
    if (imgs.length) return path.join(dir, imgs[0]);
  }
  return null;
}

async function buscarMidiaKwami(kwamiId, mood = null) {
  const id = String(kwamiId || '').toLowerCase().trim();
  if (!id) return null;

  // 1. PRIORIDADE ABSOLUTA: Mídia personalizada (!setfotokwami)
  const customFiles = listarArquivosKwami(KWAMIS_CUSTOM_DIR, id);
  if (customFiles.length) {
    const mp4 = customFiles.find(f => f.toLowerCase().endsWith('.mp4'));
    if (mp4) return { tipo: 'gif', path: path.join(KWAMIS_CUSTOM_DIR, mp4), custom: true };
    const gif = customFiles.find(f => f.toLowerCase().endsWith('.gif'));
    if (gif) {
      const full = path.join(KWAMIS_CUSTOM_DIR, gif);
      const mp4Conv = await garantirMp4DoGif(full);
      if (mp4Conv) return { tipo: 'gif', path: mp4Conv, custom: true };
      return { tipo: 'image', path: full, custom: true };
    }
    const img = customFiles.find(f => /\.(jpg|jpeg|png|webp)$/i.test(f));
    if (img) {
      const full = path.join(KWAMIS_CUSTOM_DIR, img);
      const anim = await animarFotoKwamiSuave(full);
      return anim ? { tipo: 'gif', path: anim, custom: true } : { tipo: 'image', path: full, custom: true };
    }
  }

  // 1A. MODO 8 REAÇÕES PRÉ-RENDERIZADAS POR KWAMI v60.1 (<1ms, ZERO FFMPEG, ZERO TRAVAMENTO!)
  // Funciona tanto com mood explícito quanto em !escolhermiraculous / falas sem mood!
  const reac = gerarFotoReacaoKwamiV58(id, mood || 'feliz');
  if (reac?.path && fs.existsSync(reac.path)) {
    return { tipo: 'image', path: reac.path, custom: Boolean(reac.custom), mood: reac.mood };
  }

  // 1B. PRIORIDADE DE ÍCONES NOVOS (assets/kwamis_faces/<id>.jpg — fotos fofas novas enviadas pelo dono!)
  if (fs.existsSync(KWAMIS_FACES_DIR)) {
    for (const ext of ['.jpg', '.jpeg', '.png', '.webp']) {
      const faceP = path.join(KWAMIS_FACES_DIR, `${id}${ext}`);
      if (fs.existsSync(faceP) && fs.statSync(faceP).size > 1000) {
        return { tipo: 'image', path: faceP, custom: false, isFaceIcon: true };
      }
    }
  }

  // 2. Galeria padrão (para os demais Kwamis que ainda não têm ícone novo em kwamis_faces):
  const arquivos = listarArquivosKwami(KWAMIS_DIR, id);
  if (!arquivos.length) return null;

  const gifsTodos = [];
  const fotos = [];
  for (const fn of arquivos) {
    const full = path.join(KWAMIS_DIR, fn);
    const ext = path.extname(fn).toLowerCase();
    const sz = fs.statSync(full).size;
    if (ext === '.mp4' || (ext === '.gif' && sz >= 8000)) {
      gifsTodos.push({ base: fn, full, ext, sz });
    } else if (/\.(jpg|jpeg|png|webp)$/i.test(ext)) {
      fotos.push({ base: fn, full, ext, sz });
    }
  }

  // Se houver GIFs grandes (>100KB), prioriza eles; senão usa TODOS os GIFs disponíveis (inclusive os de 50KB!), e só depois fotos animadas!
  const gifsGrandes = gifsTodos.filter(g => g.ext === '.mp4' || g.sz > 100000);
  const pool = gifsGrandes.length ? gifsGrandes : (gifsTodos.length ? gifsTodos : fotos);
  const ultimo = ultimoUsadoKwami.get(id);
  const filtrados = pool.length > 1 ? pool.filter(c => c.base !== ultimo) : pool;
  const escolhido = filtrados[Math.floor(Math.random() * filtrados.length)];
  ultimoUsadoKwami.set(id, escolhido.base);

  if (escolhido.ext === '.mp4') return { tipo: 'gif', path: escolhido.full, custom: false };
  if (escolhido.ext === '.gif') {
    const mp4 = await garantirMp4DoGif(escolhido.full);
    if (mp4) return { tipo: 'gif', path: mp4, custom: false };
    return { tipo: 'image', path: escolhido.full, custom: false };
  }
  const anim = await animarFotoKwamiSuave(escolhido.full);
  if (anim) return { tipo: 'gif', path: anim, custom: false };
  return { tipo: 'image', path: escolhido.full, custom: false };
}

async function enviarComMidiaKwami(sock, from, msg, kwamiId, caption, fallbackCardBuffer = null, extraOpts = {}) {
  const midia = await buscarMidiaKwami(kwamiId, extraOpts.mood || null);
  const basePayload = extraOpts.mentions ? { mentions: extraOpts.mentions } : {};
  const sendOpts = msg ? { quoted: msg } : {};
  if (midia?.tipo === 'gif') {
    return sock.sendMessage(from, {
      ...basePayload,
      video: fs.readFileSync(midia.path),
      gifPlayback: true,
      mimetype: 'video/mp4',
      caption
    }, sendOpts);
  }
  if (midia?.tipo === 'image') {
    return sock.sendMessage(from, { ...basePayload, image: fs.readFileSync(midia.path), caption }, sendOpts);
  }
  if (fallbackCardBuffer) {
    return sock.sendMessage(from, { ...basePayload, image: fallbackCardBuffer, caption }, sendOpts);
  }
  return sock.sendMessage(from, { ...basePayload, text: caption }, sendOpts);
}

module.exports = {
  KWAMIS_DIR,
  KWAMIS_CUSTOM_DIR,
  buscarMidiaKwami,
  buscarFotoEstaticaKwami,
  limparMidiaCustomKwami,
  enviarComMidiaKwami,
  garantirMp4DoGif
};
