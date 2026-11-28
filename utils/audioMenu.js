const fs = require('fs');
const path = require('path');
const { loadDB, saveDB } = require('./db');
const { getGroupSettings } = require('./groupConfig');

const AUDIOS_DIR = path.join(__dirname, '..', 'assets', 'audios_menu');
const AUDIO_VIPERION_PADRAO = path.join(AUDIOS_DIR, 'viperion_transformacao.mp3');
if (!fs.existsSync(AUDIOS_DIR)) fs.mkdirSync(AUDIOS_DIR, { recursive: true });

function listarAudiosMenu() {
  if (!fs.existsSync(AUDIOS_DIR)) return [];
  return fs.readdirSync(AUDIOS_DIR).filter(f => /\.(mp3|ogg|opus|m4a)$/i.test(f) && !f.endsWith('.cache.ogg'));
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

async function enviarAudioArquivoSeguro(sock, from, msg, fullPath) {
  if (!fullPath || !fs.existsSync(fullPath)) return false;
  const ext = path.extname(fullPath).toLowerCase();
  const buf = fs.readFileSync(fullPath);

  if (ext === '.ogg' || ext === '.opus') {
    await sock.sendMessage(from, {
      audio: buf,
      mimetype: 'audio/ogg; codecs=opus',
      ptt: true
    }, { quoted: msg });
    return true;
  }

  await sock.sendMessage(from, {
    audio: buf,
    mimetype: ext === '.m4a' ? 'audio/mp4' : 'audio/mpeg',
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

  if (fs.existsSync(AUDIO_VIPERION_PADRAO)) {
    try {
      return await enviarAudioArquivoSeguro(sock, from, msg, AUDIO_VIPERION_PADRAO);
    } catch (err) {
      console.error('[AUDIO MENU ERRO]', err.message);
      return false;
    }
  }

  const lista = listarAudiosMenu();
  if (!lista.length) return false;
  return await enviarAudioArquivoSeguro(sock, from, msg, path.join(AUDIOS_DIR, lista[0]));
}

module.exports = {
  AUDIOS_DIR,
  AUDIO_VIPERION_PADRAO,
  listarAudiosMenu,
  audioMenuEstaAtivo,
  definirAudioMenuAtivo,
  enviarAudioArquivoSeguro,
  enviarAudioAleatorioMenu
};
