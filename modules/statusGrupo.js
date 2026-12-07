const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal } = require('../utils/natal');
const { enviarStatusNoGrupo, CORES_STATUS, FONTES_STATUS } = require('../utils/groupStatus');
const {
  criarStickerRapido,
  converterVideoParaGif,
  editarVideoRapido
} = require('../utils/mediaEngine');
const { enviarFigurinhaComSomReal } = require('../utils/soundSticker');

const ALL_STATUS_VIDEO_COMMANDS = [
  // Status no Grupo (Nova Atualização WhatsApp!)
  'postarstatus', 'statusnogrupo', 'storygrupo', 'swgrupo', 'statustexto', 'statusfoto', 'statusvideo', 'statusaudio',
  'statuscor', 'statusfonte', 'statusinfo',
  // Vídeo -> GIF & Stickers Longos (30s / 45s)
  'togif', 'videogif', 'paragif', 'togifdoc',
  'sticker30', 's30', 'sticker45', 's45',
  // Editores Rápidos de Vídeo
  'cortarvideo', 'velocidadevideo', 'videoreverso', 'semsom', 'boomerang'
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

async function baixarMidia(msg) {
  const m = desembrulhar(msg.message);
  const quoted = desembrulhar(m?.extendedTextMessage?.contextInfo?.quotedMessage);
  for (const f of [m, quoted].filter(Boolean)) {
    for (const [k, tipo, ext] of [
      ['videoMessage', 'video', 'mp4'],
      ['imageMessage', 'image', 'jpg'],
      ['audioMessage', 'audio', 'ogg'],
      ['stickerMessage', 'sticker', 'webp']
    ]) {
      if (f[k]) {
        const stream = await downloadContentFromMessage(f[k], tipo);
        let buf = Buffer.from([]);
        for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);
        return { tipo, ext, buffer: buf };
      }
    }
  }
  return null;
}

async function handleStatusGrupo(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_STATUS_VIDEO_COMMANDS.includes(cmd)) return false;

  const textoArg = args.join(' ').trim();
  const prefStatus = loadDB('status_prefs', {});
  if (!prefStatus[from]) prefStatus[from] = { cor: 'viper', fonte: 'sans' };

  // ==================== 1. CONFIGURAR COR / FONTE / INFO DO STATUS DO GRUPO ====================
  if (cmd === 'statuscor') {
    const escolha = (args[0] || '').toLowerCase();
    if (!escolha) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Cores do Status no Grupo',
          `◈ Cor atual: *${prefStatus[from].cor}*\n\n✦ *Cores prontas:* ${Object.keys(CORES_STATUS).map(c => `\`${c}\``).join(' · ')}\n› Ou use código HEX: *!statuscor #7A1218*`
        )
      }, { quoted: msg });
      return true;
    }
    prefStatus[from].cor = escolha;
    saveDB('status_prefs', prefStatus);
    await sock.sendMessage(from, { text: decorarNatal('Cor do Status Salva!', `✦ Cor de fundo dos próximos status de texto/áudio no grupo: *${escolha}*`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'statusfonte') {
    const escolha = (args[0] || '').toLowerCase();
    if (!escolha || FONTES_STATUS[escolha] === undefined) {
      await sock.sendMessage(from, {
        text: decorarNatal('Fontes do Status no Grupo', `◈ Fonte atual: *${prefStatus[from].fonte}*\n✦ *Opções:* ${Object.keys(FONTES_STATUS).map(f => `\`${f}\``).join(' · ')}\n› Exemplo: *!statusfonte cursiva*`)
      }, { quoted: msg });
      return true;
    }
    prefStatus[from].fonte = escolha;
    saveDB('status_prefs', prefStatus);
    await sock.sendMessage(from, { text: decorarNatal('Fonte do Status Salva!', `✦ Fonte definida para *${escolha}*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'statusinfo') {
    await sock.sendMessage(from, {
      text: decorarNatal(
        'Status no Grupo · Guia',
        'A nova atualização do WhatsApp permite postar *Status (Stories) direto dentro do grupo*!\n\n' +
        '› *!postarstatus <texto>* ou *!statustexto <texto>* — Status de texto colorido\n' +
        '› *!postarstatus* (respondendo foto/vídeo/áudio) — Posta mídia nos Status do grupo!\n' +
        '› *!statusfoto* / *!statusvideo* / *!statusaudio* — Atalhos diretos por mídia\n' +
        '› *!statuscor <cor>* e *!statusfonte <fonte>* — Personalizam cor e letra!\n\n' +
        `◈ Configuração atual: Cor *${prefStatus[from].cor}* │ Fonte *${prefStatus[from].fonte}*`
      )
    }, { quoted: msg });
    return true;
  }

  // ==================== 2. POSTAR STATUS NO GRUPO (TEXTO / FOTO / VÍDEO / ÁUDIO!) ====================
  if (['postarstatus', 'statusnogrupo', 'storygrupo', 'swgrupo', 'statustexto', 'statusfoto', 'statusvideo', 'statusaudio'].includes(cmd)) {
    if (!from.endsWith('@g.us')) {
      await sock.sendMessage(from, { text: decorarNatal('Status no Grupo', '◈ Use este comando dentro de um *grupo* para publicar no Status do grupo!') }, { quoted: msg });
      return true;
    }

    const midia = cmd === 'statustexto' ? null : await baixarMidia(msg);
    if (!midia && !textoArg) {
      await sock.sendMessage(from, {
        text: decorarNatal('Postar Status no Grupo', `Envie texto após o comando ou *responda* uma foto, vídeo ou áudio!\n› Exemplo: *!${cmd} Boa noite, grupo!*`)
      }, { quoted: msg });
      return true;
    }

    try {
      await enviarStatusNoGrupo(sock, from, {
        text: !midia ? textoArg : '',
        mediaBuf: midia?.buffer || null,
        mediaType: midia?.tipo || null,
        caption: textoArg || '',
        color: prefStatus[from].cor,
        font: prefStatus[from].fonte
      });
      await sock.sendMessage(from, {
        text: decorarNatal('Status Publicado no Grupo!', `✦ Status de *${midia ? midia.tipo : 'texto'}* enviado para o Status/Stories deste grupo!\n◈ Toque na foto/círculo de status do grupo para visualizar.`)
      }, { quoted: msg });
    } catch (err) {
      await sock.sendMessage(from, {
        text: decorarNatal('Aviso · Status no Grupo', `✕ ${err.message}\n\n◈ _Se o seu WhatsApp ainda não liberou Status de Grupo nessa conta/versão do Baileys, tente atualizar o WhatsApp ou a biblioteca Baileys._`)
      }, { quoted: msg });
    }
    return true;
  }

  // ==================== 3. TRANSFORMAR VÍDEO EM GIF (!togif / !videogif / !paragif / !togifdoc) ====================
  if (['togif', 'videogif', 'paragif', 'togifdoc'].includes(cmd)) {
    const midia = await baixarMidia(msg);
    if (!midia || (midia.tipo !== 'video' && midia.tipo !== 'sticker')) {
      await sock.sendMessage(from, {
        text: decorarNatal('Vídeo → GIF', `◈ Envie ou *responda* um vídeo com *!${cmd}* (ou *!${cmd} 10* para escolher os segundos)!\n› *!togif* envia GIF animado tocando em loop no WhatsApp.\n› *!togifdoc* envia o arquivo \`.gif\` real para salvar na galeria!`)
      }, { quoted: msg });
      return true;
    }
    const maxDur = parseInt(args[0], 10) || 15;
    try {
      const res = await converterVideoParaGif(midia.buffer, {
        ext: midia.ext,
        maxDur,
        comoArquivoGif: cmd === 'togifdoc'
      });
      if (res.isGifDoc) {
        await sock.sendMessage(from, {
          document: res.buffer,
          mimetype: 'image/gif',
          fileName: `viperbot_${Date.now()}.gif`,
          caption: decorarNatal('Arquivo GIF Pronto!', '✦ Arquivo `.gif` real gerado — já pode salvar na galeria ou usar em qualquer lugar!')
        }, { quoted: msg });
      } else {
        await sock.sendMessage(from, {
          video: res.buffer,
          gifPlayback: true,
          caption: decorarNatal('Vídeo → GIF Animado', '✦ Convertido em GIF em loop pelo ViperBot!')
        }, { quoted: msg });
      }
    } catch (err) {
      await sock.sendMessage(from, { text: decorarNatal('Erro Vídeo → GIF', `✕ ${err.message}`) }, { quoted: msg });
    }
    return true;
  }

  // ==================== 4. STICKERS LONGOS ATÉ 30s / 45s (!sticker30 / !s30 / !sticker45 / !s45) ====================
  if (['sticker30', 's30', 'sticker45', 's45'].includes(cmd)) {
    const midia = await baixarMidia(msg);
    if (!midia || (midia.tipo !== 'video' && midia.tipo !== 'sticker')) {
      await sock.sendMessage(from, {
        text: decorarNatal(`Figurinha Longa (${cmd.includes('45') ? '45s' : '30s'})`, `◈ Responda um vídeo com *!${cmd}* (ou *!${cmd} som* para enviar com som até 30s!)`)
      }, { quoted: msg });
      return true;
    }
    const maxDur = cmd.includes('45') ? 45 : 30;
    const querSom = /\bsom\b/i.test(textoArg);
    try {
      if (querSom) {
        await enviarFigurinhaComSomReal(sock, from, msg, midia.buffer, {
          ext: midia.ext, maxDur, packname: '𝒱𝒾𝓅𝑒𝓇𝐵𝑜𝓉 · ∞', author: pushName || 'Coelred'
        });
      } else {
        const webp = await criarStickerRapido(midia.buffer, {
          ext: midia.ext, animado: true, maxDur, packname: '𝒱𝒾𝓅𝑒𝓇𝐵𝑜𝓉 · ∞', author: pushName || 'Coelred'
        });
        await sock.sendMessage(from, { sticker: webp }, { quoted: msg });
      }
    } catch (err) {
      await sock.sendMessage(from, { text: decorarNatal('Erro na Figurinha Longa', `✕ ${err.message}`) }, { quoted: msg });
    }
    return true;
  }

  // ==================== 5. EDITORES RÁPIDOS DE VÍDEO ====================
  if (['cortarvideo', 'velocidadevideo', 'videoreverso', 'semsom', 'boomerang'].includes(cmd)) {
    const midia = await baixarMidia(msg);
    if (!midia || (midia.tipo !== 'video' && midia.tipo !== 'sticker')) {
      await sock.sendMessage(from, {
        text: decorarNatal(`Editor de Vídeo · !${cmd}`, `◈ Responda um *vídeo* com *!${cmd}*!\n› Exemplos:\n• *!cortarvideo 0 10* (início e duração em seg)\n• *!velocidadevideo 1.5* (0.5 a 2.0)\n• *!videoreverso* · *!semsom* · *!boomerang*`)
      }, { quoted: msg });
      return true;
    }
    try {
      let bufOut;
      if (cmd === 'cortarvideo') {
        const inicio = parseFloat(args[0]) || 0;
        const duracao = parseFloat(args[1]) || 15;
        bufOut = await editarVideoRapido(midia.buffer, 'cortar', { ext: midia.ext, inicio, duracao });
      } else if (cmd === 'velocidadevideo') {
        const fator = parseFloat(args[0]) || 1.5;
        bufOut = await editarVideoRapido(midia.buffer, 'velocidade', { ext: midia.ext, fator });
      } else if (cmd === 'videoreverso') {
        bufOut = await editarVideoRapido(midia.buffer, 'reverso', { ext: midia.ext });
      } else if (cmd === 'semsom') {
        bufOut = await editarVideoRapido(midia.buffer, 'semsom', { ext: midia.ext });
      } else {
        bufOut = await editarVideoRapido(midia.buffer, 'boomerang', { ext: midia.ext });
      }
      await sock.sendMessage(from, {
        video: bufOut,
        gifPlayback: cmd === 'boomerang',
        caption: decorarNatal(`Vídeo Editado · ${cmd}`, '✦ Processado com sucesso!')
      }, { quoted: msg });
    } catch (err) {
      await sock.sendMessage(from, { text: decorarNatal('Erro ao Editar Vídeo', `✕ ${err.message}`) }, { quoted: msg });
    }
    return true;
  }

  return false;
}

module.exports = { handleStatusGrupo, ALL_STATUS_VIDEO_COMMANDS };
