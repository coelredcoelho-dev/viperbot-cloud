const fs = require('fs');
const path = require('path');

const BGS_DIR = path.join(__dirname, '..', 'assets', 'vipersun_bgs');
const cacheUris = [];
let idxBg = 0;

function carregarBgsViperSun() {
  if (cacheUris.length) return cacheUris;
  if (!fs.existsSync(BGS_DIR)) return cacheUris;
  const files = fs.readdirSync(BGS_DIR).filter(f => /\.(jpe?g|png|webp)$/i.test(f)).sort();
  for (const fn of files) {
    try {
      const fp = path.join(BGS_DIR, fn);
      const b64 = fs.readFileSync(fp).toString('base64');
      cacheUris.push({ nome: fn, path: fp, uri: `data:image/jpeg;base64,${b64}` });
    } catch {}
  }
  return cacheUris;
}

function getViperSunBgLayerSvg(w, h, opacity = 0.36, darkScrim = 0.54) {
  let era = 'vipersun';
  try { era = require('./natal').getTemaAtivoChat() || 'vipersun'; } catch {}
  if (era !== 'vipersun') return '';
  const list = carregarBgsViperSun();
  if (!list.length) return '';
  const pick = list[idxBg % list.length];
  idxBg = (idxBg + 1) % list.length;
  return `
  <image href="${pick.uri}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" opacity="${opacity}" />
  <rect width="${w}" height="${h}" fill="#2b0f06" fill-opacity="${darkScrim}" />`;
}

function getPresetWallpaperViperSun(num) {
  const list = carregarBgsViperSun();
  const idx = Math.max(0, Math.min(list.length - 1, (parseInt(num, 10) || 1) - 1));
  return list[idx]?.path || null;
}

module.exports = {
  BGS_DIR,
  carregarBgsViperSun,
  getViperSunBgLayerSvg,
  getPresetWallpaperViperSun
};
