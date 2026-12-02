const fs = require('fs');
const path = require('path');
const { comandoExiste, rodarBinarioSeguro } = require('./mediaEngine');

const KWAMIS_DIR = path.join(__dirname, '..', 'assets', 'kwamis');
const KWAMIS_CUSTOM_DIR = path.join(__dirname, '..', 'assets', 'kwamis_custom');
if (!fs.existsSync(KWAMIS_DIR)) fs.mkdirSync(KWAMIS_DIR, { recursive: true });
if (!fs.existsSync(KWAMIS_CUSTOM_DIR)) fs.mkdirSync(KWAMIS_CUSTOM_DIR, { recursive: true });

const ultimoUsadoKwami = new Map();

async function garantirMp4DoGif(gifPath) {
  const mp4Path = gifPath.replace(/\.gif$/i, '.mp4');
  if (fs.existsSync(mp4Path) && fs.statSync(mp4Path).size > 500) {
    return mp4Path;
  }
  if (!comandoExiste('ffmpeg')) return null;
  try {
    await rodarBinarioSeguro('ffmpeg', [
      '-nostdin', '-y', '-i', gifPath,
      '-an', '-movflags', '+faststart', '-pix_fmt', 'yuv420p',
      '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2',
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24',
      mp4Path
    ], 28000);
    if (fs.existsSync(mp4Path) && fs.statSync(mp4Path).size > 500) {
      return mp4Path;
    }
  } catch (e) {
    console.log('[KWAMI GIF->MP4 AVISO]', e.message);
  }
  return null;
}

function listarArquivosKwami(dir, id) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(fn => {
    const low = fn.toLowerCase();
    return (low.startsWith(`${id}_`) || low.startsWith(`${id}.`)) && /\.(mp4|gif|jpg|jpeg|png|webp)$/i.test(low);
  });
}

function limparMidiaCustomKwami(kwamiId) {
  const id = String(kwamiId || '').toLowerCase().trim();
  if (!id || !fs.existsSync(KWAMIS_CUSTOM_DIR)) return;
  for (const fn of listarArquivosKwami(KWAMIS_CUSTOM_DIR, id)) {
    try { fs.unlinkSync(path.join(KWAMIS_CUSTOM_DIR, fn)); } catch {}
  }
}

function buscarFotoEstaticaKwami(kwamiId) {
  const id = String(kwamiId || '').toLowerCase().trim();
  if (!id) return null;
  // 1. Prioridade absoluta: foto custom definida por !setfotokwami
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

  // 2. Fallback: Galeria padrão em assets/kwamis
  const arquivos = listarArquivosKwami(KWAMIS_DIR, id);
  if (!arquivos.length) return null;

  const porBase = new Map();
  for (const fn of arquivos) {
    const ext = path.extname(fn).toLowerCase();
    const base = fn.slice(0, -ext.length).toLowerCase();
    const full = path.join(KWAMIS_DIR, fn);
    const cur = porBase.get(base);
    const rank = ext === '.mp4' ? 3 : ext === '.gif' ? 2 : 1;
    if (!cur || rank > cur.rank) porBase.set(base, { base, full, ext, rank });
  }

  const candidatos = [...porBase.values()];
  const ultimo = ultimoUsadoKwami.get(id);
  const filtrados = candidatos.length > 1 ? candidatos.filter(c => c.base !== ultimo) : candidatos;
  const escolhido = filtrados[Math.floor(Math.random() * filtrados.length)];
  ultimoUsadoKwami.set(id, escolhido.base);

  if (escolhido.ext === '.mp4') return { tipo: 'gif', path: escolhido.full, custom: false };
  if (escolhido.ext === '.gif') {
    const mp4 = await garantirMp4DoGif(escolhido.full);
    if (mp4) return { tipo: 'gif', path: mp4, custom: false };
    return { tipo: 'image', path: escolhido.full, custom: false };
  }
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
