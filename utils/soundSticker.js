const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const {
  proto,
  prepareWAMessageMedia,
  generateWAMessageFromContent,
  getMediaKeys
} = require('@whiskeysockets/baileys');
const { comandoExiste, rodarBinarioSeguro, criarStickerRapido } = require('./mediaEngine');

const TEMP_DIR = path.join(os.tmpdir(), 'viper_sound_sticker');
if (!fs.existsSync(TEMP_DIR)) fs.mkdirSync(TEMP_DIR, { recursive: true });

const SOUND_STICKER_MARKER = Symbol('viperSoundStickerBytes');
let encoderPatched = false;

function encodeVarint(value) {
  let v = value >>> 0;
  const bytes = [];
  while (v > 0x7f) {
    bytes.push((v & 0x7f) | 0x80);
    v >>>= 7;
  }
  bytes.push(v);
  return Buffer.from(bytes);
}

function encodeLengthDelimitedField(fieldNumber, payloadBuf) {
  const tag = (fieldNumber << 3) | 2;
  return Buffer.concat([encodeVarint(tag), encodeVarint(payloadBuf.length), payloadBuf]);
}

/**
 * Patch seguro em proto.Message.encode:
 * Só altera o encoding quando a mensagem tem o marcador SOUND_STICKER_MARKER!
 * Todas as outras mensagens do bot saem 100% idênticas ao Baileys original.
 */
function ensureSoundStickerEncoderPatch() {
  if (encoderPatched) return;
  encoderPatched = true;

  const originalEncode = proto.Message.encode.bind(proto.Message);

  proto.Message.encode = function patchedEncode(message, writer) {
    const rawSoundBytes = message && message[SOUND_STICKER_MARKER];
    if (!rawSoundBytes || !Buffer.isBuffer(rawSoundBytes)) {
      return originalEncode(message, writer);
    }

    // Preserva messageContextInfo (campo 35) se o Baileys tiver injetado deviceListMetadata!
    let finalBytes = rawSoundBytes;
    if (message.messageContextInfo) {
      try {
        const ctxBytes = Buffer.from(proto.MessageContextInfo.encode(message.messageContextInfo).finish());
        finalBytes = Buffer.concat([rawSoundBytes, encodeLengthDelimitedField(35, ctxBytes)]);
      } catch {}
    }

    if (writer && typeof writer.bytes === 'function') {
      // Escreve os bytes já codificados direto no buffer interno do protobufjs Writer
      for (let i = 0; i < finalBytes.length; i++) {
        writer.uint32(finalBytes[i]);
      }
      return writer;
    }

    return {
      finish: () => new Uint8Array(finalBytes)
    };
  };
}

/**
 * Calcula o streamingSidecar oficial do WhatsApp para o áudio cifrado:
 * HMAC-SHA256(macKey, bloco de 64 KiB + IV), truncado em 10 bytes por bloco.
 */
async function calcularStreamingSidecar(audioPlainBuf, mediaKey) {
  const keys = await getMediaKeys(mediaKey, 'audio');
  const iv = Buffer.from(keys.iv);
  const cipherKey = Buffer.from(keys.cipherKey);
  const macKey = Buffer.from(keys.macKey);

  // Cifra em AES-256-CBC igual ao upload do WhatsApp
  const cipher = crypto.createCipheriv('aes-256-cbc', cipherKey, iv);
  const ciphertext = Buffer.concat([cipher.update(audioPlainBuf), cipher.final()]);

  // Bloco completo: IV (16 bytes) + ciphertext
  const streamBuf = Buffer.concat([iv, ciphertext]);
  const CHUNK_SIZE = 64 * 1024; // 65536 bytes
  const sidecarParts = [];

  for (let offset = 0; offset < ciphertext.length; offset += CHUNK_SIZE) {
    const end = Math.min(streamBuf.length, offset + CHUNK_SIZE + 16);
    const block = streamBuf.subarray(offset, end);
    const hmac = crypto.createHmac('sha256', macKey).update(block).digest().subarray(0, 10);
    sidecarParts.push(hmac);
  }

  return Buffer.concat(sidecarParts);
}

/**
 * Extrai duração em segundos e converte o áudio do vídeo em Ogg/Opus mono 48 kHz
 * com fade-in (20ms) e fade-out (120ms) para loop limpo sem estalos!
 */
async function extrairAudioOpusParaFigurinha(videoBuf, ext = 'mp4', maxDur = 30) {
  if (!comandoExiste('ffmpeg')) throw new Error('ffmpeg não instalado!');
  const durLim = Math.max(2, Math.min(45, Number(maxDur) || 30));
  const stamp = `audst_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const inPath = path.join(TEMP_DIR, `${stamp}.${ext}`);
  const outOgg = path.join(TEMP_DIR, `${stamp}.ogg`);
  fs.writeFileSync(inPath, videoBuf);

  try {
    // 1. Descobre duração real (se ffprobe existir)
    let durReal = durLim;
    if (comandoExiste('ffprobe')) {
      try {
        const { stdout } = await rodarBinarioSeguro('ffprobe', [
          '-v', 'error', '-select_streams', 'a:0',
          '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', inPath
        ], 10000);
        const parsed = parseFloat(stdout.trim());
        if (!isNaN(parsed) && parsed > 0.2) durReal = Math.min(durLim, parsed);
      } catch {}
    }

    const fadeOutStart = Math.max(0.1, durReal - 0.12).toFixed(2);
    const afFilter = `afade=t=in:st=0:d=0.02,afade=t=out:st=${fadeOutStart}:d=0.12`;

    await rodarBinarioSeguro('ffmpeg', [
      '-nostdin', '-y', '-i', inPath,
      '-map', '0:a:0', '-vn',
      '-t', String(durLim),
      '-af', afFilter,
      '-c:a', 'libopus', '-ar', '48000', '-ac', '2', '-b:a', '96k', '-vbr', 'on', '-application', 'audio',
      '-avoid_negative_ts', 'make_zero',
      outOgg
    ], 45000);

    if (!fs.existsSync(outOgg) || fs.statSync(outOgg).size < 300) {
      return null;
    }
    return {
      audioBuf: fs.readFileSync(outOgg),
      seconds: Math.max(1, Math.round(durReal))
    };
  } catch {
    return null;
  } finally {
    try { if (fs.existsSync(inPath)) fs.unlinkSync(inPath); } catch {}
    try { if (fs.existsSync(outOgg)) fs.unlinkSync(outOgg); } catch {}
  }
}

/**
 * ENVIA A VERDADEIRA FIGURINHA ANIMADA COM SOM DO WHATSAPP (PROTOBUF NOV/2026)!
 * Sobe o WebP animado (512x512 esticado) e o Ogg/Opus separadamente,
 * gera o streamingSidecar e encapsula em Message.134 -> 1 -> 26 StickerMessage -> 26 AudioMessage!
 */
async function enviarFigurinhaComSomReal(sock, from, quotedMsg, videoBuf, { ext = 'mp4', maxDur = 30, packname = '𝒱𝒾𝓅𝑒𝓇𝐵𝑜𝓉 · ∞', author = 'Coelred' } = {}) {
  ensureSoundStickerEncoderPatch();

  // 1. Converte o vídeo em WebP animado (esticado 512x512) e extrai o Ogg/Opus em paralelo!
  const [webpBuf, audioInfo] = await Promise.all([
    criarStickerRapido(videoBuf, { ext, animado: true, maxDur, packname, author }),
    extrairAudioOpusParaFigurinha(videoBuf, ext, maxDur)
  ]);

  // Se o vídeo não tiver áudio nenhum, envia como figurinha animada normal
  if (!audioInfo?.audioBuf) {
    await sock.sendMessage(from, { sticker: webpBuf }, { quoted: quotedMsg });
    return { comSom: false, motivo: 'O vídeo não tinha áudio para extrair (enviei a figurinha animada sem som).' };
  }

  // 2. Faz upload das duas mídias separadamente para os servidores do WhatsApp
  const [upSticker, upAudio] = await Promise.all([
    prepareWAMessageMedia({ sticker: webpBuf }, { upload: sock.waUploadToServer }),
    prepareWAMessageMedia(
      { audio: audioInfo.audioBuf, mimetype: 'audio/ogg; codecs=opus', ptt: true },
      { upload: sock.waUploadToServer }
    )
  ]);

  const stickerMsg = upSticker?.stickerMessage;
  const audioMsg = upAudio?.audioMessage;
  if (!stickerMsg || !audioMsg) {
    await sock.sendMessage(from, { sticker: webpBuf }, { quoted: quotedMsg });
    return { comSom: false, motivo: 'Falha no upload de mídia (enviei sem som).' };
  }

  // 3. Ajusta metadados obrigatórios da figurinha e do áudio + calcula streamingSidecar
  stickerMsg.isAnimated = true;
  stickerMsg.width = 512;
  stickerMsg.height = 512;
  stickerMsg.mimetype = 'image/webp';

  audioMsg.mimetype = 'audio/ogg; codecs=opus';
  audioMsg.ptt = true;
  audioMsg.seconds = audioInfo.seconds;
  if (!audioMsg.streamingSidecar || audioMsg.streamingSidecar.length === 0) {
    try {
      audioMsg.streamingSidecar = await calcularStreamingSidecar(audioInfo.audioBuf, audioMsg.mediaKey);
    } catch (e) {
      console.log('[SOUND STICKER SIDECAR AVISO]', e.message);
    }
  }

  // Anexa contextInfo de resposta (quoted) dentro do StickerMessage
  if (quotedMsg?.key) {
    stickerMsg.contextInfo = {
      stanzaId: quotedMsg.key.id,
      participant: quotedMsg.key.participant || quotedMsg.key.remoteJid,
      quotedMessage: quotedMsg.message
    };
  }

  // 4. Monta o protobuf oficial da Figurinha com Som (Message.134 -> 1 -> 26 -> 26)!
  const stickerBytes = Buffer.from(proto.Message.StickerMessage.encode(stickerMsg).finish());
  const audioBytes = Buffer.from(proto.Message.AudioMessage.encode(audioMsg).finish());

  const stickerComAudioBytes = Buffer.concat([
    stickerBytes,
    encodeLengthDelimitedField(26, audioBytes)
  ]);
  const innerMessageBytes = encodeLengthDelimitedField(26, stickerComAudioBytes);
  const futureProofBytes = encodeLengthDelimitedField(1, innerMessageBytes);
  const outerMessageBytes = encodeLengthDelimitedField(134, futureProofBytes);

  // 5. Envia via relayMessage usando o objeto marcado para o encoder patched
  const stubMsg = generateWAMessageFromContent(from, { stickerMessage: stickerMsg }, {
    quoted: quotedMsg,
    userJid: sock.user?.id
  });
  const markedMessage = {
    [SOUND_STICKER_MARKER]: outerMessageBytes
  };

  try {
    await sock.relayMessage(from, markedMessage, { messageId: stubMsg.key.id });
    return { comSom: true };
  } catch (err) {
    console.log('[SOUND STICKER RELAY FALLBACK]', err.message);
    await sock.sendMessage(from, { sticker: webpBuf }, { quoted: quotedMsg });
    return { comSom: false, motivo: 'O WhatsApp recusou o formato com som neste envio; mandei a figurinha animada normal.' };
  }
}

module.exports = {
  ensureSoundStickerEncoderPatch,
  enviarFigurinhaComSomReal
};
