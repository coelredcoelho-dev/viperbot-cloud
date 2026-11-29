const {
  proto,
  prepareWAMessageMedia,
  generateWAMessageFromContent
} = require('@whiskeysockets/baileys');

const CORES_STATUS = {
  viper:   0xFF0E3A47,
  natal:   0xFF7A1218,
  verde:   0xFF14452F,
  roxo:    0xFF4A156B,
  azul:    0xFF143D7A,
  rosa:    0xFFC94A7C,
  preto:   0xFF121417,
  dourado: 0xFFB8860B,
  vermelho:0xFFC1121F,
  laranja: 0xFFD95D1E
};

const FONTES_STATUS = {
  padrao: 0,
  sans: 1,
  serif: 2,
  cursiva: 3,
  negrito: 4,
  mono: 5
};

function resolverCorArgb(corNomeOuHex) {
  if (!corNomeOuHex) return CORES_STATUS.viper;
  const low = String(corNomeOuHex).toLowerCase().trim();
  if (CORES_STATUS[low]) return CORES_STATUS[low];
  const hex = low.replace(/^#/, '');
  if (/^[0-9a-f]{6}$/i.test(hex)) return parseInt('FF' + hex, 16) >>> 0;
  if (/^[0-9a-f]{8}$/i.test(hex)) return parseInt(hex, 16) >>> 0;
  return CORES_STATUS.viper;
}

function resolverFonte(fonteInput) {
  if (fonteInput === undefined || fonteInput === null) return 1;
  const low = String(fonteInput).toLowerCase().trim();
  if (FONTES_STATUS[low] !== undefined) return FONTES_STATUS[low];
  const n = parseInt(low, 10);
  return (!isNaN(n) && n >= 0 && n <= 5) ? n : 1;
}

async function enviarStatusNoGrupo(sock, groupJid, { text = '', mediaBuf = null, mediaType = null, caption = '', color = 'viper', font = 'sans' } = {}) {
  if (!groupJid || !groupJid.endsWith('@g.us')) {
    throw new Error('Este comando só funciona dentro de um grupo do WhatsApp!');
  }

  const argb = resolverCorArgb(color);
  const fontId = resolverFonte(font);
  const ctxInfo = { isGroupStatus: true };

  let innerMessage = {};
  if (mediaBuf && mediaType === 'image') {
    const up = await prepareWAMessageMedia({ image: mediaBuf }, { upload: sock.waUploadToServer });
    up.imageMessage.caption = caption || '';
    up.imageMessage.contextInfo = ctxInfo;
    innerMessage = { imageMessage: up.imageMessage };
  } else if (mediaBuf && mediaType === 'video') {
    const up = await prepareWAMessageMedia({ video: mediaBuf }, { upload: sock.waUploadToServer });
    up.videoMessage.caption = caption || '';
    up.videoMessage.contextInfo = ctxInfo;
    innerMessage = { videoMessage: up.videoMessage };
  } else if (mediaBuf && mediaType === 'audio') {
    const up = await prepareWAMessageMedia(
      { audio: mediaBuf, mimetype: 'audio/ogg; codecs=opus', ptt: true },
      { upload: sock.waUploadToServer }
    );
    up.audioMessage.backgroundArgb = argb;
    up.audioMessage.contextInfo = ctxInfo;
    innerMessage = { audioMessage: up.audioMessage };
  } else {
    const textoLimpo = String(text || caption || '').trim();
    if (!textoLimpo) throw new Error('Informe um texto ou responda uma foto, vídeo ou áudio!');
    innerMessage = {
      extendedTextMessage: {
        text: textoLimpo,
        textArgb: 0xFFFFFFFF >>> 0,
        backgroundArgb: argb >>> 0,
        font: fontId,
        previewType: 0,
        contextInfo: ctxInfo
      }
    };
  }

  const wrappers = [];
  const temV2 = Boolean(proto.Message?.prototype && 'groupStatusMessageV2' in proto.Message.prototype)
    || Boolean(proto.Message?.fields?.groupStatusMessageV2);
  if (temV2) wrappers.push({ groupStatusMessageV2: { message: innerMessage } });
  wrappers.push({ groupStatusMessage: { message: innerMessage } });
  wrappers.push({
    messageContextInfo: { messageSecret: Buffer.alloc(32, 7) },
    groupStatusMessageV2: { message: innerMessage }
  });

  let ultimoErr = null;
  for (const wrapper of wrappers) {
    try {
      const waMsg = generateWAMessageFromContent(groupJid, wrapper, { userJid: sock.user?.id });
      await sock.relayMessage(groupJid, waMsg.message, {
        messageId: waMsg.key.id,
        additionalNodes: [{ tag: 'meta', attrs: { is_group_status: 'true', origin: 'group_status' } }]
      });
      return { ok: true, id: waMsg.key.id };
    } catch (e) {
      ultimoErr = e;
    }
  }
  throw new Error(ultimoErr?.message || 'Não foi possível enviar o Status do Grupo nesta versão do WhatsApp/Baileys.');
}

module.exports = { enviarStatusNoGrupo, CORES_STATUS, FONTES_STATUS };
