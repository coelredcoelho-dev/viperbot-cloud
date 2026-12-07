const fs = require('fs');
const path = require('path');
const { comandoExiste, rodarBinarioSeguro } = require('./mediaEngine');

const KWAMIS_DIR = path.join(__dirname, '..', 'assets', 'kwamis');
const KWAMIS_CUSTOM_DIR = path.join(__dirname, '..', 'assets', 'kwamis_custom');
if (!fs.existsSync(KWAMIS_DIR)) fs.mkdirSync(KWAMIS_DIR, { recursive: true });
if (!fs.existsSync(KWAMIS_CUSTOM_DIR)) fs.mkdirSync(KWAMIS_CUSTOM_DIR, { recursive: true });

const ultimoUsadoKwami = new Map();

/**
 * Converte GIF para MP4 compatível 100% com WhatsApp (gifPlayback: true)
 * Corrige bug de GIFs curtos ou com delay 0ms que travavam no frame 1!
 */
async function garantirMp4DoGif(gifPath) {
  const mp4Path = gifPath.replace(/\.gif$/i, '_v23.mp4');
  if (fs.existsSync(mp4Path) && fs.statSync(mp4Path).size > 2000) {
    return mp4Path;
  }
  if (!comandoExiste('ffmpeg')) return null;
  const tamBytes = fs.existsSync(gifPath) ? fs.statSync(gifPath).size : 0;
  // GIFs curtos (<350KB) repetem 2x para o loop ficar suave e visível no WhatsApp!
  const loopArgs = tamBytes < 350000 ? ['-stream_loop', '2'] : ['-stream_loop', '1'];
  try {
    await rodarBinarioSeguro('ffmpeg', [
      '-nostdin', '-y',
      ...loopArgs,
      '-i', gifPath,
      '-an',
      '-t', '7',
      '-movflags', '+faststart',
      '-pix_fmt', 'yuv420p',
      '-profile:v', 'baseline',
      '-level', '3.0',
      '-vf', 'fps=18,scale=min(480\\,iw):-2:flags=lanczos,scale=trunc(iw/2)*2:trunc(ih/2)*2',
      '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '23',
      mp4Path
    ], 30000);
    if (fs.existsSync(mp4Path) && fs.statSync(mp4Path).size > 2000) {
      return mp4Path;
    }
  } catch (e) {
    console.log('[KWAMI GIF->MP4 AVISO]', e.message);
  }
  return null;
}

/**
 * Anima suavemente uma imagem estática de Kwami (efeito flutuante + zoom suave)
 * quando aquele Kwami só tem foto .jpg ou GIF antigo de bolinhas!
 */
async function animarFotoKwamiSuave(imgPath) {
  const mp4Path = imgPath.replace(/\.(jpg|jpeg|png|webp)$/i, '_float_v23.mp4');
  if (fs.existsSync(mp4Path) && fs.statSync(mp4Path).size > 2000) return mp4Path;
  if (!comandoExiste('ffmpeg')) return null;
  try {
    await rodarBinarioSeguro('ffmpeg', [
      '-nostdin', '-y', '-loop', '1', '-i', imgPath,
      '-t', '3.2', '-an',
      '-vf', "scale=480:480:force_original_aspect_ratio=increase,crop=480:480,zoompan=z='1+0.08*sin(on*PI/30)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)+10*sin(on*PI/15)':d=1:s=400x400:fps=20,format=yuv420p",
      '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '23',
      '-profile:v', 'baseline', '-movflags', '+faststart',
      mp4Path
    ], 25000);
    if (fs.existsSync(mp4Path) && fs.statSync(mp4Path).size > 2000) return mp4Path;
  } catch {}
  return null;
}

function listarArquivosKwami(dir, id) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(fn => {
    const low = fn.toLowerCase();
    if (low.includes('_v23.mp4') || low.includes('_float_v23.mp4')) return false;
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
  for (const dir of [KWAMIS_CUSTOM_DIR, KWAMIS_DIR]) {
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

async function buscarMidiaKwami(kwamiId) {
  const id = String(kwamiId || '').toLowerCase().trim();
  if (!id) return null;

  // 1. PRIORIDADE ABSOLUTA: Mídia personalizada pelo comando !setfotokwami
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
    if (img) return { tipo: 'image', path: path.join(KWAMIS_CUSTOM_DIR, img), custom: true };
  }

  // 2. Galeria padrão: prioriza GIFs animados REAIS (>120KB) sobre GIFs antigos de bolinhas (~50KB)!
  const arquivos = listarArquivosKwami(KWAMIS_DIR, id);
  if (!arquivos.length) return null;

  const gifsReais = [];
  const fotos = [];
  const gifsPequenos = [];
  for (const fn of arquivos) {
    const full = path.join(KWAMIS_DIR, fn);
    const ext = path.extname(fn).toLowerCase();
    const sz = fs.statSync(full).size;
    if (ext === '.mp4' || (ext === '.gif' && sz > 120000)) {
      gifsReais.push({ base: fn, full, ext });
    } else if (/\.(jpg|jpeg|png|webp)$/i.test(ext)) {
      fotos.push({ base: fn, full, ext });
    } else {
      gifsPequenos.push({ base: fn, full, ext });
    }
  }

  const pool = gifsReais.length ? gifsReais : (fotos.length ? fotos : gifsPequenos);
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
  // Foto estática -> anima com flutuação suave em MP4 para o Kwami se mexer de verdade!
  const anim = await animarFotoKwamiSuave(escolhido.full);
  if (anim) return { tipo: 'gif', path: anim, custom: false };
  return { tipo: 'image', path: escolhido.full, custom: false };
}

async function enviarComMidiaKwami(sock, from, msg, kwamiId, caption, fallbackCardBuffer = null, extraOpts = {}) {
  const midia = await buscarMidiaKwami(kwamiId);
  const basePayload = extraOpts.mentions ? { mentions: extraOpts.mentions } : {};
  const sendOpts = msg ? { quoted: msg } : {};
  if (midia?.tipo === 'gif') {
    return sock.sendMessage(from, {
      ...basePayload,
      video: fs.readFileSync(midia.path),
      gifPlayback: true,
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
