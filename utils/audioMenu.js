const fs = require('fs');
const path = require('path');
const { loadDB, saveDB } = require('./db');
const { getGroupSettings } = require('./groupConfig');
const { comandoExiste, rodarBinarioSeguro, baixarMidiaRapido } = require('./mediaEngine');

const AUDIOS_DIR = path.join(__dirname, '..', 'assets', 'audios_menu');
const AUDIO_PABLO_PADRAO = path.join(AUDIOS_DIR, 'pablo_menu.mp3');
const AUDIO_VIPERION_PADRAO = path.join(AUDIOS_DIR, 'viperion_transformacao.mp3');
const AUDIO_HOUSEWIFE = path.join(AUDIOS_DIR, 'tate_mcrae_housewife.mp3');
const AUDIO_MIDNIGHT_SUN = path.join(AUDIOS_DIR, 'zara_larsson_midnight_sun.mp3');

if (!fs.existsSync(AUDIOS_DIR)) fs.mkdirSync(AUDIOS_DIR, { recursive: true });

const FAIXAS_VIPERSUN = [
  { id: 'housewife',    path: AUDIO_HOUSEWIFE,    query: 'Tate McRae Housewife audio',       titulo: 'Housewife — Tate McRae' },
  { id: 'midnightsun',  path: AUDIO_MIDNIGHT_SUN, query: 'Zara Larsson Midnight Sun audio',  titulo: 'Midnight Sun — Zara Larsson' }
];

const downloadsEmCurso = new Map();

function listarAudiosMenu() {
  if (!fs.existsSync(AUDIOS_DIR)) return [];
  return fs.readdirSync(AUDIOS_DIR).filter(f => /\.(mp3|ogg|opus|m4a)$/i.test(f) && !f.includes('.norm.'));
}

function audioMenuEstaAtivo() {
  const cfg = loadDB('audio_menu_cfg', { ativo: true });
  return cfg.ativo !== false;
}

function definirAudioMenuAtivo(ativo) {
  const cfg = loadDB('audio_menu_cfg', { ativo: true });
  cfg.ativo = Boolean(ativo);
  saveDB('audio_menu_cfg', cfg);
}

async function garantirFaixaViperSunBaixada(faixaObj) {
  if (!faixaObj) return null;
  if (fs.existsSync(faixaObj.path) && fs.statSync(faixaObj.path).size > 8000) {
    return faixaObj.path;
  }
  if (downloadsEmCurso.has(faixaObj.id)) {
    return downloadsEmCurso.get(faixaObj.id);
  }
  const prom = (async () => {
    try {
      console.log(`🎵 [AUDIO MENU VIPERSUN] Baixando e salvando no cache: ${faixaObj.titulo}...`);
      const dl = await baixarMidiaRapido(faixaObj.query, 'mp3');
      if (dl?.buffer && dl.buffer.length > 8000) {
        fs.writeFileSync(faixaObj.path, dl.buffer);
        console.log(`✦ [AUDIO MENU VIPERSUN] ${faixaObj.titulo} salvo (${Math.round(dl.buffer.length / 1024)} KB)!`);
        return faixaObj.path;
      }
    } catch (e) {
      console.log(`⚠️ [AUDIO MENU VIPERSUN] Aviso ao baixar ${faixaObj.titulo}:`, e?.message || e);
    } finally {
      downloadsEmCurso.delete(faixaObj.id);
    }
    return null;
  })();
  downloadsEmCurso.set(faixaObj.id, prom);
  return prom;
}

async function preBaixarFaixasViperSun() {
  const res = [];
  for (const fx of FAIXAS_VIPERSUN) {
    const p = await garantirFaixaViperSunBaixada(fx);
    res.push({ titulo: fx.titulo, ok: Boolean(p) });
  }
  return res;
}

async function normalizarAudioParaWhatsApp(fullPath) {
  if (!fullPath || !fs.existsSync(fullPath)) return null;
  const normMp3 = fullPath + '.norm.mp3';
  if (fs.existsSync(normMp3) && fs.statSync(normMp3).size > 2000) {
    return { path: normMp3, mimetype: 'audio/mpeg', ptt: false };
  }
  if (comandoExiste('ffmpeg')) {
    try {
      await rodarBinarioSeguro('ffmpeg', [
        '-nostdin', '-y', '-i', fullPath,
        '-vn', '-map_metadata', '-1',
        '-ar', '44100', '-ac', '2', '-b:a', '128k',
        '-c:a', 'libmp3lame',
        normMp3
      ], 35000);
      if (fs.existsSync(normMp3) && fs.statSync(normMp3).size > 2000) {
        return { path: normMp3, mimetype: 'audio/mpeg', ptt: false };
      }
    } catch (e) {
      console.log('[AUDIO NORM AVISO]', e.message);
    }
  }
  const ext = path.extname(fullPath).toLowerCase();
  return {
    path: fullPath,
    mimetype: ext === '.ogg' || ext === '.opus' ? 'audio/ogg; codecs=opus' : (ext === '.m4a' ? 'audio/mp4' : 'audio/mpeg'),
    ptt: false
  };
}

async function enviarAudioArquivoSeguro(sock, from, msg, fullPath) {
  if (!fullPath || !fs.existsSync(fullPath)) return false;
  const pronto = await normalizarAudioParaWhatsApp(fullPath);
  if (!pronto || !fs.existsSync(pronto.path)) return false;
  const buf = fs.readFileSync(pronto.path);
  await sock.sendMessage(from, {
    audio: buf,
    mimetype: pronto.mimetype,
    ptt: false
  }, { quoted: msg });
  return true;
}

async function enviarAudioAleatorioMenu(sock, from, msg) {
  if (!audioMenuEstaAtivo()) return false;

  const pers = getGroupSettings(from).pers;
  if (pers.audioMenuPath && fs.existsSync(pers.audioMenuPath)) {
    try {
      return await enviarAudioArquivoSeguro(sock, from, msg, pers.audioMenuPath);
    } catch {}
  }

  const preset = String(pers.audioPreset || (pers.temaPrincipal === 'vipersun' ? 'vipersun' : 'pablo')).toLowerCase();

  if (preset === 'vipersun' || preset === 'housewife' || preset === 'midnightsun') {
    const escolha = preset === 'housewife'
      ? FAIXAS_VIPERSUN[0]
      : preset === 'midnightsun'
        ? FAIXAS_VIPERSUN[1]
        : FAIXAS_VIPERSUN[Math.floor(Math.random() * FAIXAS_VIPERSUN.length)];

    const outra = FAIXAS_VIPERSUN.find(x => x.id !== escolha.id);
    const pEsc = await garantirFaixaViperSunBaixada(escolha);
    if (pEsc) {
      if (outra && !fs.existsSync(outra.path)) garantirFaixaViperSunBaixada(outra).catch(() => {});
      try { return await enviarAudioArquivoSeguro(sock, from, msg, pEsc); } catch {}
    }
    if (outra) {
      const pOut = await garantirFaixaViperSunBaixada(outra);
      if (pOut) {
        try { return await enviarAudioArquivoSeguro(sock, from, msg, pOut); } catch {}
      }
    }
  }

  if (preset === 'viperion' && fs.existsSync(AUDIO_VIPERION_PADRAO)) {
    try { return await enviarAudioArquivoSeguro(sock, from, msg, AUDIO_VIPERION_PADRAO); } catch {}
  }
  if (fs.existsSync(AUDIO_PABLO_PADRAO)) {
    try { return await enviarAudioArquivoSeguro(sock, from, msg, AUDIO_PABLO_PADRAO); } catch {}
  }
  if (fs.existsSync(AUDIO_VIPERION_PADRAO)) {
    try { return await enviarAudioArquivoSeguro(sock, from, msg, AUDIO_VIPERION_PADRAO); } catch {}
  }

  const lista = listarAudiosMenu();
  if (!lista.length) return false;
  return await enviarAudioArquivoSeguro(sock, from, msg, path.join(AUDIOS_DIR, lista[0]));
}

module.exports = {
  AUDIOS_DIR,
  AUDIO_PABLO_PADRAO,
  AUDIO_VIPERION_PADRAO,
  AUDIO_HOUSEWIFE,
  AUDIO_MIDNIGHT_SUN,
  FAIXAS_VIPERSUN,
  listarAudiosMenu,
  audioMenuEstaAtivo,
  definirAudioMenuAtivo,
  garantirFaixaViperSunBaixada,
  preBaixarFaixasViperSun,
  enviarAudioArquivoSeguro,
  enviarAudioAleatorioMenu,
  normalizarAudioParaWhatsApp
};
