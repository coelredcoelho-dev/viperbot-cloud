const fs = require('fs');
const path = require('path');
const { loadDB, saveDB } = require('./db');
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

function salvarMidiaCustomKwami(kwamiId, { tipo, buffer, thumbJpgBuffer = null }) {
  const id = String(kwamiId || '').toLowerCase().trim();
  const db = loadDB('kwamis_midia_custom', {});
  const ext = tipo === 'gif' ? 'mp4' : 'jpg';
  const customFile = path.join(KWAMIS_DIR, `${id}_custom.${ext}`);
  const customThumb = path.join(KWAMIS_DIR, `${id}_custom.jpg`);

  // Remove custom anterior
  for (const oldExt of ['.mp4', '.gif', '.jpg', '.jpeg', '.png', '.webp']) {
    const p = path.join(KWAMIS_DIR, `${id}_custom${oldExt}`);
    try { if (fs.existsSync(p)) fs.unlinkSync(p); } catch {}
  }

  fs.writeFileSync(customFile, buffer);
  if (thumbJpgBuffer && Buffer.isBuffer(thumbJpgBuffer)) {
    fs.writeFileSync(customThumb, thumbJpgBuffer);
  }

  db[id] = {
    tipo,
    ext,
    updatedAt: Date.now(),
    base64: buffer.length <= 1500000 ? buffer.toString('base64') : null,
    thumbBase64: thumbJpgBuffer && thumbJpgBuffer.length <= 500000 ? thumbJpgBuffer.toString('base64') : null
  };
  saveDB('kwamis_midia_custom', db);
  return { tipo, path: customFile };
}

function removerMidiaCustomKwami(kwamiId) {
  const id = String(kwamiId || '').toLowerCase().trim();
  const db = loadDB('kwamis_midia_custom', {});
  delete db[id];
  saveDB('kwamis_midia_custom', db);
  for (const oldExt of ['.mp4', '.gif', '.jpg', '.jpeg', '.png', '.webp']) {
    const p = path.join(KWAMIS_DIR, `${id}_custom${oldExt}`);
    try { if (fs.existsSync(p)) fs.unlinkSync(p); } catch {}
  }
}

function buscarFotoCardKwami(kwamiId) {
  const id = String(kwamiId || '').toLowerCase().trim();
  if (!id || !fs.existsSync(KWAMIS_DIR)) return null;

  // 1) Sempre prioriza foto/thumb customizada do !setfotokwami (restaurando do DB se precisar!)
  const db = loadDB('kwamis_midia_custom', {});
  const reg = db[id];
  const customJpg = path.join(KWAMIS_DIR, `${id}_custom.jpg`);
  if (fs.existsSync(customJpg) && fs.statSync(customJpg).size > 200) return customJpg;
  if (reg?.thumbBase64) {
    try {
      fs.writeFileSync(customJpg, Buffer.from(reg.thumbBase64, 'base64'));
      return customJpg;
    } catch {}
  } else if (reg?.tipo === 'image' && reg?.base64) {
    try {
      fs.writeFileSync(customJpg, Buffer.from(reg.base64, 'base64'));
      return customJpg;
    } catch {}
  }

  // 2) Fallback para arquivos padrão na pasta assets/kwamis/
  const imgs = fs.readdirSync(KWAMIS_DIR).filter(f =>
    (f.toLowerCase().startsWith(`${id}.`) || f.toLowerCase().startsWith(`${id}_`)) &&
    /\.(jpg|jpeg|png|webp)$/i.test(f)
  );
  return imgs.length ? path.join(KWAMIS_DIR, imgs[0]) : null;
}

async function buscarMidiaKwami(kwamiId) {
  const id = String(kwamiId || '').toLowerCase().trim();
  if (!id || !fs.existsSync(KWAMIS_DIR)) return null;

  // 1) PRIORIDADE ABSOLUTA: mídia definida com !setfotokwami (pega em TODOS os comandos!)
  const db = loadDB('kwamis_midia_custom', {});
  const reg = db[id];
  const customMp4 = path.join(KWAMIS_DIR, `${id}_custom.mp4`);
  const customJpg = path.join(KWAMIS_DIR, `${id}_custom.jpg`);

  if (fs.existsSync(customMp4) && fs.statSync(customMp4).size > 500) {
    return { tipo: 'gif', path: customMp4, custom: true };
  }
  if (fs.existsSync(customJpg) && fs.statSync(customJpg).size > 300) {
    return { tipo: 'image', path: customJpg, custom: true };
  }
  if (reg?.base64) {
    try {
      const dest = path.join(KWAMIS_DIR, `${id}_custom.${reg.ext || (reg.tipo === 'gif' ? 'mp4' : 'jpg')}`);
      fs.writeFileSync(dest, Buffer.from(reg.base64, 'base64'));
      return { tipo: reg.tipo === 'gif' ? 'gif' : 'image', path: dest, custom: true };
    } catch {}
  }

  // 2) Mídia padrão da pasta assets/kwamis/
  const arquivos = fs.readdirSync(KWAMIS_DIR).filter(fn => {
    const low = fn.toLowerCase();
    return (low.startsWith(`${id}_`) || low.startsWith(`${id}.`)) &&
      !low.includes('_custom') &&
      /\.(mp4|gif|jpg|jpeg|png|webp)$/i.test(low);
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

  const candidatos = [...porBase.values()];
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

async function enviarComMidiaKwami(sock, from, msg, kwamiId, caption, fallbackCardBuffer = null, extraOpts = {}) {
  const midia = await buscarMidiaKwami(kwamiId);
  const quoteOpt = msg ? { quoted: msg } : {};
  if (midia?.tipo === 'gif') {
    return sock.sendMessage(from, {
      video: fs.readFileSync(midia.path),
      gifPlayback: true,
      caption,
      ...extraOpts
    }, quoteOpt);
  }
  if (midia?.tipo === 'image') {
    return sock.sendMessage(from, { image: fs.readFileSync(midia.path), caption, ...extraOpts }, quoteOpt);
  }
  if (fallbackCardBuffer) {
    return sock.sendMessage(from, { image: fallbackCardBuffer, caption, ...extraOpts }, quoteOpt);
  }
  return sock.sendMessage(from, { text: caption, ...extraOpts }, quoteOpt);
}

module.exports = {
  KWAMIS_DIR,
  buscarMidiaKwami,
  buscarFotoCardKwami,
  salvarMidiaCustomKwami,
  removerMidiaCustomKwami,
  enviarComMidiaKwami,
  garantirMp4DoGif
};
