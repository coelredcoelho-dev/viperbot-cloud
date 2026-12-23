const fs = require('fs');
const path = require('path');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { decorarNatal } = require('../utils/natal');
const { enviarFigurinhaComSomReal } = require('../utils/soundSticker');
const {
  criarStickerRapido,
  aplicarEfeitoAudio,
  aplicarEfeitoImagem,
  AUDIO_FILTERS,
  IMAGE_FILTERS
} = require('../utils/mediaEngine');
const {
  AUDIOS_DIR,
  listarAudiosMenu,
  definirAudioMenuAtivo,
  enviarAudioAleatorioMenu
} = require('../utils/audioMenu');
const { urlParaBuffer } = require('../utils/memes');

const AUDIO_CMDS = Object.keys(AUDIO_FILTERS); // 31 efeitos reais de audio!
const IMAGE_CMDS = Object.keys(IMAGE_FILTERS); // 25 efeitos reais de imagem!
const STICKER_EXTRA_CMDS = ['stickersom', 'ssom', 'figs', 'sticker20', 's20', 's30', 's40', 'sticker40'];
const AUDIO_MENU_CMDS = ['addaudio', 'listaaudios', 'audiomenuon', 'audiomenuoff', 'testaraudiomenu'];

const ALL_EFEITOS_COMMANDS = [
  ...STICKER_EXTRA_CMDS,
  ...AUDIO_MENU_CMDS,
  ...AUDIO_CMDS,
  ...IMAGE_CMDS
];

function desembrulhar(raw) {
  let m = raw;
  if (!m) return null;
  if (m.ephemeralMessage?.message) m = m.ephemeralMessage.message;
  if (m.viewOnceMessage?.message) m = m.viewOnceMessage.message;
  if (m.viewOnceMessageV2?.message) m = m.viewOnceMessageV2.message;
  if (m.documentWithCaptionMessage?.message) m = m.documentWithCaptionMessage.message;
  return m;
}

async function streamParaBuffer(mediaObj, tipo) {
  let lastErr = null;
  for (let t = 0; t < 2; t++) {
    try {
      const stream = await downloadContentFromMessage(mediaObj, tipo);
      let buf = Buffer.from([]);
      for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);
      if (buf.length > 0) return buf;
    } catch (e) {
      lastErr = e;
      await new Promise(r => setTimeout(r, 450));
    }
  }
  if (lastErr) throw lastErr;
  return Buffer.from([]);
}

async function baixarAudioOuVideo(msg) {
  const m = desembrulhar(msg.message);
  const quoted = desembrulhar(m?.extendedTextMessage?.contextInfo?.quotedMessage);
  for (const f of [m, quoted].filter(Boolean)) {
    if (f.audioMessage) return { tipo: 'audio', ext: 'ogg', buffer: await streamParaBuffer(f.audioMessage, 'audio') };
    if (f.videoMessage) return { tipo: 'video', ext: 'mp4', buffer: await streamParaBuffer(f.videoMessage, 'video') };
  }
  return null;
}

async function baixarImagemOuPerfil(sock, msg, sender) {
  const m = desembrulhar(msg.message);
  const quoted = desembrulhar(m?.extendedTextMessage?.contextInfo?.quotedMessage);
  for (const f of [m, quoted].filter(Boolean)) {
    if (f.imageMessage) return { ext: 'jpg', buffer: await streamParaBuffer(f.imageMessage, 'image') };
    if (f.stickerMessage) return { ext: 'webp', buffer: await streamParaBuffer(f.stickerMessage, 'sticker') };
  }
  const alvo = m?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
    || m?.extendedTextMessage?.contextInfo?.participant
    || sender;
  try {
    const url = await sock.profilePictureUrl(alvo, 'image');
    const buf = await urlParaBuffer(url);
    if (buf) return { ext: 'jpg', buffer: buf };
  } catch {}
  return null;
}

async function handleEfeitos(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_EFEITOS_COMMANDS.includes(cmd)) return false;

  const query = args.join(' ').trim();

  // =========================================================================
  // 1. FIGURINHA COM SOM (!stickersom / !ssom / !figs) & ATÉ 20s (!sticker20)
  // =========================================================================
  if (STICKER_EXTRA_CMDS.includes(cmd)) {
    const midia = await baixarAudioOuVideo(msg);
    if (!midia || midia.tipo !== 'video') {
      await sock.sendMessage(from, {
        text: decorarNatal(
          cmd.includes('som') || cmd === 'figs' ? 'Figurinha com Som' : 'Figurinha 20 Segundos',
          `◈ Envie ou *responda* um *vídeo* (de até 40 segundos!) usando *!${cmd}*!\n` +
          `› *!stickersom* / *!ssom* — Cria uma única figurinha quadrada 512×512 com som integrado (até 40s completos!)!\n` +
          `› *!sticker20* / *!s20* — Faz figurinha animada longa de até *20 segundos*!`
        )
      }, { quoted: msg });
      return true;
    }

    let { packname, author } = require('./figurinhasProV41').getAutoRenameUser(sender, pushName);
    if (query.includes('|')) {
      const [p, a] = query.split('|').map(x => x.trim());
      if (p) packname = p.slice(0, 30);
      if (a) author = a.slice(0, 30);
    } else if (query) {
      packname = query.slice(0, 30);
    }

    try {
      if (cmd === 'stickersom' || cmd === 'ssom' || cmd === 'figs') {
        await sock.sendMessage(from, { react: { text: '⏳', key: msg.key } }).catch(() => {});
        const resSom = await enviarFigurinhaComSomReal(sock, from, msg, midia.buffer, {
          ext: midia.ext,
          maxDur: 40,
          packname,
          author
        });
        await sock.sendMessage(from, { react: { text: resSom.comSom ? '🔊' : '✅', key: msg.key } }).catch(() => {});
        if (!resSom.comSom && resSom.motivo) {
          await sock.sendMessage(from, { text: decorarNatal('Aviso · Figurinha com Som', `◈ ${resSom.motivo}`) }, { quoted: msg });
        }
      } else {
        const webp = await criarStickerRapido(midia.buffer, {
          ext: midia.ext,
          animado: true,
          maxDur: 40,
          packname,
          author
        });
        await sock.sendMessage(from, { sticker: webp }, { quoted: msg });
      }
    } catch (err) {
      await sock.sendMessage(from, { text: decorarNatal('Erro na Figurinha', `✕ ${err.message}`) }, { quoted: msg });
    }
    return true;
  }

  // =========================================================================
  // 2. GERENCIAR ÁUDIOS ALEATÓRIOS DO !menu (DIRETO PELO WHATSAPP!)
  // =========================================================================
  if (cmd === 'addaudio') {
    const midia = await baixarAudioOuVideo(msg);
    if (!midia) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Adicionar Áudio ao Menu',
          '◈ *Responda* qualquer áudio ou nota de voz com *!addaudio* (ou *!addaudio nome*) para salvar na pasta `assets/audios_menu/`!\n' +
          '› Toda vez que alguém pedir *!menu*, o bot vai sortear e enviar um áudio dessa pasta automaticamente!'
        )
      }, { quoted: msg });
      return true;
    }
    const nomeLimpo = (query || `menu_audio_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 28);
    const dest = path.join(AUDIOS_DIR, `${nomeLimpo}.${midia.ext === 'mp4' ? 'mp3' : 'ogg'}`);
    try {
      let bufSalvar = midia.buffer;
      if (midia.tipo === 'video') {
        const conv = await aplicarEfeitoAudio(midia.buffer, 'tovoice', 'mp4');
        bufSalvar = conv.buffer;
      }
      fs.writeFileSync(dest, bufSalvar);
      const total = listarAudiosMenu().length;
      await sock.sendMessage(from, {
        text: decorarNatal('Áudio Salvo no Menu!', `✦ Arquivo *${path.basename(dest)}* adicionado à pasta \`assets/audios_menu/\`!\n◈ Total de áudios no sorteio do menu: *${total}*`)
      }, { quoted: msg });
    } catch (err) {
      await sock.sendMessage(from, { text: decorarNatal('Erro ao Salvar Áudio', `✕ ${err.message}`) }, { quoted: msg });
    }
    return true;
  }

  if (cmd === 'listaaudios') {
    const lista = listarAudiosMenu();
    const txt = lista.length
      ? lista.map((a, i) => `${i + 1}. ♪ \`${a}\``).join('\n')
      : 'Pasta vazia! Responda um áudio com *!addaudio* ou coloque arquivos `.mp3/.ogg` em `assets/audios_menu/`.';
    await sock.sendMessage(from, {
      text: decorarNatal('Áudios do Menu', `${txt}\n\n› Adicione mais respondendo qualquer áudio com *!addaudio*!`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'audiomenuon' || cmd === 'audiomenuoff') {
    const ativar = cmd === 'audiomenuon';
    definirAudioMenuAtivo(ativar);
    await sock.sendMessage(from, {
      text: decorarNatal(ativar ? 'Áudio do Menu Ativado' : 'Áudio do Menu Desativado', ativar ? '✦ Agora o bot enviará um áudio aleatório logo após o *!menu*!' : '◈ Áudio automático após o *!menu* pausado.')
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'testaraudiomenu') {
    const ok = await enviarAudioAleatorioMenu(sock, from, msg);
    if (!ok) {
      await sock.sendMessage(from, { text: decorarNatal('Áudio do Menu', 'Nenhum áudio ativo encontrado! Use *!audiomenuon* ou *!addaudio*.') }, { quoted: msg });
    }
    return true;
  }

  // =========================================================================
  // 3. MODIFICADORES DE ÁUDIO (31 EFEITOS REAIS VIA FFMPEG!)
  // =========================================================================
  if (AUDIO_CMDS.includes(cmd)) {
    const midia = await baixarAudioOuVideo(msg);
    if (!midia) {
      await sock.sendMessage(from, {
        text: decorarNatal(`Modificador de Áudio · !${cmd}`, `◈ *Responda* um áudio, nota de voz ou vídeo com *!${cmd}* para aplicar o efeito!`)
      }, { quoted: msg });
      return true;
    }
    try {
      const out = await aplicarEfeitoAudio(midia.buffer, cmd, midia.ext);
      await sock.sendMessage(from, {
        audio: out.buffer,
        mimetype: out.mimetype,
        ptt: out.ptt
      }, { quoted: msg });
    } catch (err) {
      await sock.sendMessage(from, { text: decorarNatal('Erro no Efeito de Áudio', `✕ ${err.message}`) }, { quoted: msg });
    }
    return true;
  }

  // =========================================================================
  // 4. MODIFICADORES DE IMAGEM (25 EFEITOS REAIS VIA FFMPEG!)
  // =========================================================================
  if (IMAGE_CMDS.includes(cmd)) {
    const midia = await baixarImagemOuPerfil(sock, msg, sender);
    if (!midia) {
      await sock.sendMessage(from, {
        text: decorarNatal(`Filtro de Imagem · !${cmd}`, `◈ Envie/responda uma foto ou marque alguém (*!${cmd} @pessoa*) para aplicar o filtro!`)
      }, { quoted: msg });
      return true;
    }
    try {
      const png = await aplicarEfeitoImagem(midia.buffer, cmd, midia.ext);
      await sock.sendMessage(from, {
        image: png,
        caption: decorarNatal(`Efeito Aplicado · ${cmd}`, '✦ Processado pelo Estúdio de Efeitos do ViperBot!')
      }, { quoted: msg });
    } catch (err) {
      await sock.sendMessage(from, { text: decorarNatal('Erro no Filtro de Imagem', `✕ ${err.message}`) }, { quoted: msg });
    }
    return true;
  }

  return false;
}

module.exports = { handleEfeitos, ALL_EFEITOS_COMMANDS };
