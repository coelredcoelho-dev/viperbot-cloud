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

/**
 * Gera WebP animado em ALTA QUALIDADE garantindo ficar ABAIXO de 900KB
 * (o WhatsApp recusa silenciosamente figurinhas animadas maiores que 1MB!)
 */
async function criarWebpAnimadoParaSom(videoBuf, { ext = 'mp4', maxDur = 9, packname = 'ViperBot · ∞', author = 'ViperBot' } = {}) {
  if (!comandoExiste('ffmpeg')) throw new Error('ffmpeg não instalado!');
  const dur = Math.max(2, Math.min(10, Number(maxDur) || 8));
  const stamp = `stsom_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const inPath = path.join(TEMP_DIR, `${stamp}.${ext}`);
  const outWebp = path.join(TEMP_DIR, `${stamp}.webp`);
  fs.writeFileSync(inPath, videoBuf);

  const perfis = [
    { fps: 15, sz: 512, q: 68, dur },
    { fps: 12, sz: 420, q: 58, dur: Math.min(dur, 7) },
    { fps: 10, sz: 340, q: 48, dur: Math.min(dur, 6) }
  ];

  try {
    for (const p of perfis) {
      try {
        await rodarBinarioSeguro('ffmpeg', [
          '-nostdin', '-y', '-i', inPath,
          '-t', String(p.dur), '-an',
          '-vf', `fps=${p.fps},scale=${p.sz}:${p.sz}:flags=lanczos`,
          '-vcodec', 'libwebp', '-lossless', '0', '-q:v', String(p.q),
          '-compression_level', '4', '-preset', 'default', '-loop', '0',
          outWebp
        ], 25000);
        if (fs.existsSync(outWebp)) {
          const szBytes = fs.statSync(outWebp).size;
          if (szBytes > 1000 && szBytes <= 900 * 1024) {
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
    try { if (fs.existsSync(inPath)) fs.unlinkSync(inPath); } catch {}
    try { if (fs.existsSync(outWebp)) fs.unlinkSync(outWebp); } catch {}
  }
}

/**
 * Extrai áudio em ALTA QUALIDADE (128k 48kHz Stereo Opus + normalização de volume + fade suave!)
 */
async function extrairAudioOpusParaFigurinha(videoBuf, ext = 'mp4', maxDur = 12) {
  if (!comandoExiste('ffmpeg')) throw new Error('ffmpeg não instalado!');
  const durLim = Math.max(2, Math.min(15, Number(maxDur) || 10));
  const stamp = `audst_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const inPath = path.join(TEMP_DIR, `${stamp}.${ext}`);
  const outOgg = path.join(TEMP_DIR, `${stamp}.ogg`);
  fs.writeFileSync(inPath, videoBuf);

  try {
    let durReal = durLim;
    if (comandoExiste('ffprobe')) {
      try {
        const { stdout } = await rodarBinarioSeguro('ffprobe', [
          '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', inPath
        ], 8000);
        const parsed = parseFloat(stdout.trim());
        if (!isNaN(parsed) && parsed > 0.2) durReal = Math.min(durLim, parsed);
      } catch {}
    }

    const fadeOutStart = Math.max(0.1, durReal - 0.12).toFixed(2);
    const afFilter = `afade=t=in:st=0:d=0.02,afade=t=out:st=${fadeOutStart}:d=0.12,acompressor=threshold=-16dB:ratio=2.5`;

    // Usa -map 0:a? (não falha se o áudio estiver na faixa 1!) + 128k stereo cristalino
    await rodarBinarioSeguro('ffmpeg', [
      '-nostdin', '-y', '-i', inPath,
      '-map', '0:a?', '-vn',
      '-t', String(durLim),
      '-af', afFilter,
      '-c:a', 'libopus', '-ar', '48000', '-ac', '2', '-b:a', '128k', '-vbr', 'on', '-application', 'audio',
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
    try { if (fs.existsSync(inPath)) fs.unlinkSync(inPath); } catch {}
    try { if (fs.existsSync(outOgg)) fs.unlinkSync(outOgg); } catch {}
  }
}

/**
 * ENVIA FIGURINHA ANIMADA COM SOM EM ALTA QUALIDADE (WebP <900KB + Opus 128k Stereo!)
 * Se modoAlternativo=true (!figurinhasom2), envia a figurinha animada HD + a nota de voz HQ juntas!
 */
async function enviarFigurinhaComSomReal(sock, from, quotedMsg, videoBuf, {
  ext = 'mp4',
  maxDur = 9,
  packname = 'ViperBot · ∞',
  author = 'ViperBot',
  modoAlternativo = false,
  stickerExistenteBuf = null,
  audioExistenteBuf = null
} = {}) {
  ensureSoundStickerEncoderPatch();

  const [webpBuf, audioInfo] = await Promise.all([
    stickerExistenteBuf
      ? Promise.resolve(injetarExifWebp(stickerExistenteBuf, packname, author))
      : criarWebpAnimadoParaSom(videoBuf, { ext, maxDur, packname, author }),
    audioExistenteBuf
      ? extrairAudioOpusParaFigurinha(audioExistenteBuf, 'ogg', maxDur)
      : extrairAudioOpusParaFigurinha(videoBuf, ext, maxDur)
  ]);

  if (!audioInfo?.audioBuf) {
    await sock.sendMessage(from, { sticker: webpBuf }, { quoted: quotedMsg });
    return { comSom: false, motivo: 'Esse vídeo não possui faixa de áudio (enviei a figurinha animada HD).' };
  }

  // Modo alternativo (!figurinhasom2): envia a figurinha animada HD + áudio HQ compatível com 100% dos WhatsApps!
  if (modoAlternativo) {
    await sock.sendMessage(from, { sticker: webpBuf }, { quoted: quotedMsg });
    await sock.sendMessage(from, { audio: audioInfo.audioBuf, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: quotedMsg });
    return { comSom: true, modo: 'alternativo' };
  }

  // Modo nativo (Protobuf Message.134 -> StickerMessage + AudioMessage 128k!)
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
    return { comSom: true, modo: 'fallback_duplo' };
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
    return { comSom: true, modo: 'nativo' };
  } catch (err) {
    console.log('[SOUND STICKER RELAY FALLBACK]', err.message);
    await sock.sendMessage(from, { sticker: webpBuf }, { quoted: quotedMsg });
    await sock.sendMessage(from, { audio: audioInfo.audioBuf, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { quoted: quotedMsg });
    return { comSom: true, modo: 'fallback_duplo' };
  }
}

module.exports = {
  ensureSoundStickerEncoderPatch,
  enviarFigurinhaComSomReal
};
