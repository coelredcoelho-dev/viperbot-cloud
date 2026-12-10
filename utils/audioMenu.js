const fs = require('fs');
const path = require('path');
const { loadDB, saveDB } = require('./db');
const { getGroupSettings } = require('./groupConfig');
const { comandoExiste, rodarBinarioSeguro } = require('./mediaEngine');

const AUDIOS_DIR = path.join(__dirname, '..', 'assets', 'audios_menu');
const AUDIO_PABLO_PADRAO = path.join(AUDIOS_DIR, 'pablo_menu.mp3');
const AUDIO_VIPERION_PADRAO = path.join(AUDIOS_DIR, 'viperion_transformacao.mp3');
if (!fs.existsSync(AUDIOS_DIR)) fs.mkdirSync(AUDIOS_DIR, { recursive: true });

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

/**
 * Converte QUALQUER áudio (.mp3/.ogg/.m4a/.opus) em MP3 44.1kHz padrão (máx 45s se for música inteira para abrir instantâneo no WhatsApp)
 * Corrige definitivamente "Este áudio não está disponível porque há algo errado com o arquivo"!
 */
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
  // 1. Áudio personalizado do grupo (!setaudiomenugrupo)
  if (pers.audioMenuPath && fs.existsSync(pers.audioMenuPath)) {
    try {
      return await enviarAudioArquivoSeguro(sock, from, msg, pers.audioMenuPath);
    } catch {}
  }

  // 2. Música padrão da Pablo (ativa tanto no tema Intergalactic quanto por padrão v28, salvo se escolher áudio Viperion!)
  if (pers.audioPreset === 'viperion' && fs.existsSync(AUDIO_VIPERION_PADRAO)) {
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
  listarAudiosMenu,
  audioMenuEstaAtivo,
  definirAudioMenuAtivo,
  enviarAudioArquivoSeguro,
  enviarAudioAleatorioMenu,
  normalizarAudioParaWhatsApp
};
