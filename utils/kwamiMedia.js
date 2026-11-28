const fs = require('fs');
const path = require('path');
const { comandoExiste, rodarBinarioSeguro } = require('./mediaEngine');

const KWAMIS_DIR = path.join(__dirname, '..', 'assets', 'kwamis');
if (!fs.existsSync(KWAMIS_DIR)) fs.mkdirSync(KWAMIS_DIR, { recursive: true });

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

async function buscarMidiaKwami(kwamiId) {
  const id = String(kwamiId || '').toLowerCase().trim();
  if (!id || !fs.existsSync(KWAMIS_DIR)) return null;

  const arquivos = fs.readdirSync(KWAMIS_DIR).filter(fn => {
    const low = fn.toLowerCase();
    return (low.startsWith(`${id}_`) || low.startsWith(`${id}.`)) && /\.(mp4|gif|jpg|jpeg|png)$/i.test(low);
  });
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

  let candidatos = [...porBase.values()];
  const numerados = candidatos.filter(c => c.base.includes('_'));
  const animados = candidatos.filter(c => c.rank >= 2);
  if (numerados.length >= 2) {
    candidatos = numerados;
  } else if (animados.length >= 1 && candidatos.every(c => c.base === id)) {
    candidatos = animados;
  }

  const ultimo = ultimoUsadoKwami.get(id);
  const filtrados = candidatos.length > 1 ? candidatos.filter(c => c.base !== ultimo) : candidatos;
  const escolhido = filtrados[Math.floor(Math.random() * filtrados.length)];
  ultimoUsadoKwami.set(id, escolhido.base);

  if (escolhido.ext === '.mp4') return { tipo: 'gif', path: escolhido.full };
  if (escolhido.ext === '.gif') {
    const mp4 = await garantirMp4DoGif(escolhido.full);
    if (mp4) return { tipo: 'gif', path: mp4 };
    return { tipo: 'image', path: escolhido.full };
  }
  return { tipo: 'image', path: escolhido.full };
}

async function enviarComMidiaKwami(sock, from, msg, kwamiId, caption, fallbackCardBuffer = null) {
  const midia = await buscarMidiaKwami(kwamiId);
  if (midia?.tipo === 'gif') {
    return sock.sendMessage(from, {
      video: fs.readFileSync(midia.path),
      gifPlayback: true,
      caption
    }, { quoted: msg });
  }
  if (fallbackCardBuffer) {
    return sock.sendMessage(from, { image: fallbackCardBuffer, caption }, { quoted: msg });
  }
  if (midia?.tipo === 'image') {
    return sock.sendMessage(from, { image: fs.readFileSync(midia.path), caption }, { quoted: msg });
  }
  return sock.sendMessage(from, { text: caption }, { quoted: msg });
}

module.exports = { KWAMIS_DIR, buscarMidiaKwami, enviarComMidiaKwami, garantirMp4DoGif };
