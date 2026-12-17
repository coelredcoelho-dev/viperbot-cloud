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
const { comandoExiste, rodarBinarioSeguro, injetarExifWebp } = require('./mediaEngine');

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

function ensureSoundStickerEncoderPatch() {
  if (encoderPatched) return;
  encoderPatched = true;
  const originalEncode = proto.Message.encode.bind(proto.Message);

  proto.Message.encode = function patchedEncode(message, writer) {
    const rawSoundBytes = message && message[SOUND_STICKER_MARKER];
    if (!rawSoundBytes || !Buffer.isBuffer(rawSoundBytes)) {
      return originalEncode(message, writer);
    }

    let finalBytes = rawSoundBytes;
    if (message.messageContextInfo) {
      try {
        const ctxBytes = Buffer.from(proto.MessageContextInfo.encode(message.messageContextInfo).finish());
        finalBytes = Buffer.concat([rawSoundBytes, encodeLengthDelimitedField(35, ctxBytes)]);
      } catch {}
    }

    if (writer && typeof writer.bytes === 'function') {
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

async function calcularStreamingSidecar(audioPlainBuf, mediaKey) {
  const keys = await getMediaKeys(mediaKey, 'audio');
  const iv = Buffer.from(keys.iv);
  const cipherKey = Buffer.from(keys.cipherKey);
  const macKey = Buffer.from(keys.macKey);

  const cipher = crypto.createCipheriv('aes-256-cbc', cipherKey, iv);
  const ciphertext = Buffer.concat([cipher.update(audioPlainBuf), cipher.final()]);

  const streamBuf = Buffer.concat([iv, ciphertext]);
  const CHUNK_SIZE = 64 * 1024;
  const sidecarParts = [];

  for (let offset = 0; offset < ciphertext.length; offset += CHUNK_SIZE) {
    const end = Math.min(streamBuf.length, offset + CHUNK_SIZE + 16);
    const block = streamBuf.subarray(offset, end);
    const hmac = crypto.createHmac('sha256', macKey).update(block).digest().subarray(0, 10);
    sidecarParts.push(hmac);
  }
  return Buffer.concat(sidecarParts);
}

async function detectarDuracaoVideo(inPath, maxDur = 40) {
  const teto = Math.max(2, Math.min(40, Number(maxDur) || 40));
  if (!comandoExiste('ffprobe')) return Math.min(teto, 15);
  try {
    const { stdout } = await rodarBinarioSeguro('ffprobe', [
      '-v', 'error', '-show_entries', 'format=duration',
      '-of', 'default=noprint_wrappers=1:nokey=1', inPath
    ], 6000);
    const parsed = parseFloat(String(stdout || '').trim());
    if (!isNaN(parsed) && parsed > 0.3) {
      return Math.min(teto, parsed);
    }
  } catch {}
  return Math.min(teto, 15);
}

/**
 * GERA WEBP ANIMADO EM 1 ÚNICA PASSADA RÁPIDA ATÉ 40 SEGUNDOS COMPLETOS!
 * - Calcula FPS/resolução/qualidade EXATOS pela duração real para caber em <960KB já na 1ª tentativa!
 * - NUNCA corta o vídeo mais curto que o áudio (evita repetir o vídeo curto enquanto o som continua)!
 */
async function criarWebpAnimadoParaSom(inPath, durReal, { packname = 'ViperBot · ∞', author = 'ViperBot' } = {}) {
  if (!comandoExiste('ffmpeg')) throw new Error('ffmpeg não instalado!');
  const durStr = durReal.toFixed(2);
  const outWebp = inPath.replace(/\.[^.]+$/, '_som.webp');

  // Perfis adaptativos calibrados para manter o vídeo INTEIRO (até 40s!) fluido e abaixo de 960KB!
  let perfis;
  if (durReal <= 8) {
    perfis = [
      { fps: 15, sz: 512, q: 70 },
      { fps: 12, sz: 384, q: 52 }
    ];
  } else if (durReal <= 16) {
    perfis = [
      { fps: 12, sz: 384, q: 56 },
      { fps: 10, sz: 300, q: 42 }
    ];
  } else if (durReal <= 26) {
    perfis = [
      { fps: 10, sz: 300, q: 44 },
      { fps: 8,  sz: 240, q: 30 }
    ];
  } else {
    // Vídeos longos de 27s a 40s: cobre os 40s INTEIROS sem travar e sem cortar a imagem!
    perfis = [
      { fps: 8,  sz: 240, q: 34 },
      { fps: 7,  sz: 200, q: 24 },
      { fps: 6,  sz: 176, q: 18 }
    ];
  }

  try {
    for (const p of perfis) {
      try {
        await rodarBinarioSeguro('ffmpeg', [
          '-nostdin', '-y', '-threads', '0', '-i', inPath,
          '-t', durStr, '-map', '0:v:0', '-an',
          '-vf', `fps=${p.fps},scale=${p.sz}:${p.sz}:flags=lanczos,setsar=1`,
          '-vcodec', 'libwebp', '-lossless', '0', '-compression_level', '0',
          '-q:v', String(p.q), '-preset', 'default', '-loop', '0',
          outWebp
        ], 35000);
        if (fs.existsSync(outWebp)) {
          const szBytes = fs.statSync(outWebp).size;
          if (szBytes > 1000 && szBytes <= 960 * 1024) {
            return injetarExifWebp(fs.readFileSync(outWebp), packname, author);
          }
        }
      } catch {}
    }
    if (fs.existsSync(outWebp) && fs.statSync(outWebp).size > 1000) {
      return injetarExifWebp(fs.readFileSync(outWebp), packname, author);
    }
    throw new Error('Não consegui gerar o WebP animado para este vídeo.');
  } finally {
    try { if (fs.existsSync(outWebp)) fs.unlinkSync(outWebp); } catch {}
  }
}

/**
 * Extrai o áudio COMPLETO sincronizado (mesma durReal exata de até 40s) em Opus 96k/128k Stereo cristalino!
 */
async function extrairAudioOpusParaFigurinha(inPath, durReal) {
  if (!comandoExiste('ffmpeg')) throw new Error('ffmpeg não instalado!');
  const outOgg = inPath.replace(/\.[^.]+$/, '_aud.ogg');
  const durStr = durReal.toFixed(2);
  const fadeOutStart = Math.max(0.15, durReal - 0.14).toFixed(2);
  const afFilter = `afade=t=in:st=0:d=0.02,afade=t=out:st=${fadeOutStart}:d=0.14,acompressor=threshold=-16dB:ratio=2.4`;
  const bitrate = durReal > 25 ? '96k' : '128k';

  try {
    await rodarBinarioSeguro('ffmpeg', [
      '-nostdin', '-y', '-threads', '0', '-i', inPath,
      '-map', '0:a?', '-vn',
      '-t', durStr,
      '-af', afFilter,
      '-c:a', 'libopus', '-ar', '48000', '-ac', '2', '-b:a', bitrate, '-vbr', 'on', '-application', 'audio',
      '-avoid_negative_ts', 'make_zero',
      outOgg
    ], 25000);

    if (!fs.existsSync(outOgg) || fs.statSync(outOgg).size < 400) {
      return null;
    }
    return {
      audioBuf: fs.readFileSync(outOgg),
      seconds: Math.max(1, Math.round(durReal))
    };
  } catch {
    return null;
  } finally {
    try { if (fs.existsSync(outOgg)) fs.unlinkSync(outOgg); } catch {}
  }
}

/**
 * ENVIA FIGURINHA ANIMADA COM SOM ATÉ 40 SEGUNDOS COM FLUIDEZ E SINCRONIA 1:1!
 * Grava o vídeo em disco 1 única vez, detecta a duração exata (até 40s),
 * processa WebP + Opus em PARALELO e envia sem travar!
 */
async function enviarFigurinhaComSomReal(sock, from, quotedMsg, videoBuf, {
  ext = 'mp4',
  maxDur = 40,
  packname = 'ViperBot · ∞',
  author = 'ViperBot',
  modoAlternativo = false,
  stickerExistenteBuf = null,
  audioExistenteBuf = null
} = {}) {
  ensureSoundStickerEncoderPatch();

  const stamp = `ssom45_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const inPath = path.join(TEMP_DIR, `${stamp}.${ext}`);
  const audInPath = audioExistenteBuf ? path.join(TEMP_DIR, `${stamp}_ext.ogg`) : null;
  fs.writeFileSync(inPath, videoBuf);
  if (audInPath && audioExistenteBuf) fs.writeFileSync(audInPath, audioExistenteBuf);

  try {
    const durReal = await detectarDuracaoVideo(inPath, Math.min(40, Number(maxDur) || 40));

    // Processa VÍDEO (até 40s exatos) e ÁUDIO (até 40s exatos) em PARALELO!
    const [webpBuf, audioInfo] = await Promise.all([
      stickerExistenteBuf
        ? Promise.resolve(injetarExifWebp(stickerExistenteBuf, packname, author))
        : criarWebpAnimadoParaSom(inPath, durReal, { packname, author }),
      extrairAudioOpusParaFigurinha(audInPath || inPath, durReal)
    ]);

    if (!audioInfo?.audioBuf) {
      await sock.sendMessage(from, { sticker: webpBuf }, { quoted: quotedMsg });
      return { comSom: false, motivo: 'Esse vídeo não possui faixa de áudio (enviei a figurinha animada HD).' };
    }

    if (modoAlternativo) {
      await sock.sendMessage(from, { sticker: webpBuf }, { quoted: quotedMsg });
      await sock.sendMessage(from, { audio: audioInfo.audioBuf, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: quotedMsg });
      return { comSom: true, modo: 'alternativo', duracao: Math.round(durReal) };
    }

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
      await sock.sendMessage(from, { audio: audioInfo.audioBuf, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: quotedMsg });
      return { comSom: true, modo: 'fallback_duplo', duracao: Math.round(durReal) };
    }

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
      } catch {}
    }

    if (quotedMsg?.key) {
      stickerMsg.contextInfo = {
        stanzaId: quotedMsg.key.id,
        participant: quotedMsg.key.participant || quotedMsg.key.remoteJid,
        quotedMessage: quotedMsg.message
      };
    }

    const stickerBytes = Buffer.from(proto.Message.StickerMessage.encode(stickerMsg).finish());
    const audioBytes = Buffer.from(proto.Message.AudioMessage.encode(audioMsg).finish());
    const stickerComAudioBytes = Buffer.concat([stickerBytes, encodeLengthDelimitedField(26, audioBytes)]);
    const innerMessageBytes = encodeLengthDelimitedField(26, stickerComAudioBytes);
    const futureProofBytes = encodeLengthDelimitedField(1, innerMessageBytes);
    const outerMessageBytes = encodeLengthDelimitedField(134, futureProofBytes);

    const stubMsg = generateWAMessageFromContent(from, { stickerMessage: stickerMsg }, {
      quoted: quotedMsg,
      userJid: sock.user?.id
    });
    const markedMessage = { [SOUND_STICKER_MARKER]: outerMessageBytes };

    try {
      await sock.relayMessage(from, markedMessage, { messageId: stubMsg.key.id });
      return { comSom: true, modo: 'nativo', duracao: Math.round(durReal) };
    } catch (err) {
      console.log('[SOUND STICKER RELAY FALLBACK]', err.message);
      await sock.sendMessage(from, { sticker: webpBuf }, { quoted: quotedMsg });
      await sock.sendMessage(from, { audio: audioInfo.audioBuf, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: quotedMsg });
      return { comSom: true, modo: 'fallback_duplo', duracao: Math.round(durReal) };
    }
  } finally {
    try { if (fs.existsSync(inPath)) fs.unlinkSync(inPath); } catch {}
    try { if (audInPath && fs.existsSync(audInPath)) fs.unlinkSync(audInPath); } catch {}
  }
}

module.exports = {
  ensureSoundStickerEncoderPatch,
  enviarFigurinhaComSomReal
};
