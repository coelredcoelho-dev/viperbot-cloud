const fs = require('fs');
const path = require('path');
const {
  proto,
  prepareWAMessageMedia,
  generateWAMessageFromContent
} = require('@whiskeysockets/baileys');

const WALLPAPER_DIR = path.join(__dirname, '..', 'assets', 'chat_wallpapers');
if (!fs.existsSync(WALLPAPER_DIR)) fs.mkdirSync(WALLPAPER_DIR, { recursive: true });

const CHAT_THEME_MARKER = Symbol('viperChatThemeRawBytes');
let themeEncoderPatched = false;

// =========================================================================
// ENCODER PROTOBUF RAW (WIRE-LEVEL) PARA CHAT_THEME_SETTING (ProtocolMessage type=34)
// Compatível com qualquer versão do @whiskeysockets/baileys 6.7.x (encadeado com soundSticker.js!)
// =========================================================================
function encodeVarint64(val) {
  let v = typeof val === 'bigint' ? val : BigInt(Math.max(0, Math.floor(Number(val) || 0)));
  if (v < 0n) v = BigInt.asUintN(64, v);
  const bytes = [];
  while (v > 0x7fn) {
    bytes.push(Number((v & 0x7fn) | 0x80n));
    v >>= 7n;
  }
  bytes.push(Number(v));
  return Buffer.from(bytes);
}

function encodeTag(fieldNumber, wireType) {
  return encodeVarint64((BigInt(fieldNumber) << 3n) | BigInt(wireType));
}

function encodeVarintField(fieldNumber, value) {
  return Buffer.concat([encodeTag(fieldNumber, 0), encodeVarint64(value)]);
}

function encodeBytesField(fieldNumber, buf) {
  const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf || []);
  return Buffer.concat([encodeTag(fieldNumber, 2), encodeVarint64(b.length), b]);
}

function encodeStringField(fieldNumber, str) {
  const b = Buffer.from(String(str || ''), 'utf8');
  return encodeBytesField(fieldNumber, b);
}

function ensureChatThemeEncoderPatch() {
  if (themeEncoderPatched) return;
  themeEncoderPatched = true;
  const previousEncode = proto.Message.encode.bind(proto.Message);

  proto.Message.encode = function patchedThemeEncode(message, writer) {
    const rawThemeBytes = message && message[CHAT_THEME_MARKER];
    if (!rawThemeBytes || !Buffer.isBuffer(rawThemeBytes)) {
      return previousEncode(message, writer);
    }

    let finalBytes = rawThemeBytes;
    if (message.messageContextInfo) {
      try {
        const ctxBytes = Buffer.from(proto.MessageContextInfo.encode(message.messageContextInfo).finish());
        finalBytes = Buffer.concat([rawThemeBytes, encodeBytesField(35, ctxBytes)]);
      } catch {}
    }

    if (writer && typeof writer.uint32 === 'function') {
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

// Mapa oficial de cores de balões -> IDs técnicos reais do WhatsApp (@Minimal / @Tonal@Minimal) + ARGB para cor sólida
const CORES_BALAO_CHAT = {
  padrao:     { nome: 'Padrão',       tec: 'Default@Minimal',              argb: 0xFF0B141A, bg: '#005c4b', bg2: '#075e54', acc: '#48f5c7', temaCard: 'viper' },
  azul:       { nome: 'Azul',         tec: 'Default-Blue@Minimal',         argb: 0xFF0A2463, bg: '#1d4ed8', bg2: '#1e3a8a', acc: '#60a5fa', temaCard: 'oceano' },
  azulreal:   { nome: 'Azul Real',    tec: 'Royal-Blue@Minimal',           argb: 0xFF1E3A8A, bg: '#1e40af', bg2: '#172554', acc: '#60a5fa', temaCard: 'oceano' },
  oceano:     { nome: 'Oceano',       tec: 'Default-Blue@Tonal@Minimal',   argb: 0xFF0C4A6E, bg: '#0369a1', bg2: '#0c4a6e', acc: '#38bdf8', temaCard: 'oceano' },
  ciano:      { nome: 'Ciano',        tec: 'Default-Blue@Tonal@Minimal',   argb: 0xFF0E7490, bg: '#0e7490', bg2: '#164e63', acc: '#22d3ee', temaCard: 'cyber' },
  roxo:       { nome: 'Roxo',         tec: 'Purple@Minimal',               argb: 0xFF3B0764, bg: '#6d28d9', bg2: '#4c1d95', acc: '#c084fc', temaCard: 'roxo' },
  lilas:      { nome: 'Lilás',        tec: 'Purple@Tonal@Minimal',         argb: 0xFF4C1D95, bg: '#7c3aed', bg2: '#5b21b6', acc: '#d8b4fe', temaCard: 'roxo' },
  lavanda:    { nome: 'Lavanda',      tec: 'Purple@Tonal@Minimal',         argb: 0xFF4C1D95, bg: '#7c3aed', bg2: '#5b21b6', acc: '#d8b4fe', temaCard: 'roxo' },
  rosa:       { nome: 'Rosa',         tec: 'Pink@Minimal',                 argb: 0xFF831843, bg: '#be185d', bg2: '#831843', acc: '#f472b6', temaCard: 'rosa' },
  sakura:     { nome: 'Sakura',       tec: 'Pink@Tonal@Minimal',           argb: 0xFF9D174D, bg: '#db2777', bg2: '#9d174d', acc: '#f9a8d4', temaCard: 'sakura' },
  vermelho:   { nome: 'Vermelho',     tec: 'Red@Minimal',                  argb: 0xFF7F1D1D, bg: '#b91c1c', bg2: '#7f1d1d', acc: '#fb7185', temaCard: 'fogo' },
  vinho:      { nome: 'Vinho',        tec: 'Red@Tonal@Minimal',            argb: 0xFF4C0519, bg: '#881337', bg2: '#4c0519', acc: '#fda4af', temaCard: 'fogo' },
  coral:      { nome: 'Coral',        tec: 'Sunset-Orange@Minimal',        argb: 0xFF9A3412, bg: '#e11d48', bg2: '#881337', acc: '#fda4af', temaCard: 'rosa' },
  laranja:    { nome: 'Laranja',      tec: 'Sunset-Orange@Minimal',        argb: 0xFF7C2D12, bg: '#c2410c', bg2: '#7c2d12', acc: '#fb923c', temaCard: 'fogo' },
  amarelo:    { nome: 'Amarelo',      tec: 'Yellow@Minimal',               argb: 0xFF713F12, bg: '#a16207', bg2: '#713f12', acc: '#fde047', temaCard: 'ouro' },
  ouro:       { nome: 'Dourado',      tec: 'Yellow@Tonal@Minimal',         argb: 0xFF78350F, bg: '#b45309', bg2: '#78350f', acc: '#facc15', temaCard: 'ouro' },
  dourado:    { nome: 'Dourado',      tec: 'Yellow@Tonal@Minimal',         argb: 0xFF78350F, bg: '#b45309', bg2: '#78350f', acc: '#facc15', temaCard: 'ouro' },
  verde:      { nome: 'Verde',        tec: 'Emerald@Minimal',              argb: 0xFF064E3B, bg: '#15803d', bg2: '#14532d', acc: '#4ade80', temaCard: 'esmeralda' },
  esmeralda:  { nome: 'Esmeralda',    tec: 'Emerald@Minimal',              argb: 0xFF065F46, bg: '#047857', bg2: '#064e3b', acc: '#34d399', temaCard: 'esmeralda' },
  floresta:   { nome: 'Floresta',     tec: 'Emerald@Tonal@Minimal',        argb: 0xFF052E16, bg: '#166534', bg2: '#052e16', acc: '#4ade80', temaCard: 'esmeralda' },
  turquesa:   { nome: 'Turquesa',     tec: 'Emerald@Tonal@Minimal',        argb: 0xFF134E4A, bg: '#0f766e', bg2: '#134e4a', acc: '#48f5c7', temaCard: 'viper' },
  viperion:   { nome: 'Viperion',     tec: 'Emerald@Tonal@Minimal',        argb: 0xFF062832, bg: '#0f766e', bg2: '#062832', acc: '#48f5c7', temaCard: 'viper' },
  natal:      { nome: 'Natal',        tec: 'Red@Minimal',                  argb: 0xFF6B0F1A, bg: '#991b1b', bg2: '#14532d', acc: '#fde047', temaCard: 'fogo' },
  meianoite:  { nome: 'Meia-Noite',   tec: 'Royal-Blue@Tonal@Minimal',     argb: 0xFF0F172A, bg: '#1e1b4b', bg2: '#0f172a', acc: '#818cf8', temaCard: 'intergalactic' },
  preto:      { nome: 'Preto',        tec: 'Dark@Minimal',                 argb: 0xFF09090B, bg: '#18181b', bg2: '#09090b', acc: '#e4e4e7', temaCard: 'dark' },
  escuro:     { nome: 'Escuro',       tec: 'Dark@Minimal',                 argb: 0xFF111827, bg: '#1f2937', bg2: '#111827', acc: '#cbd5e1', temaCard: 'dark' },
  cinza:      { nome: 'Cinza',        tec: 'Dark@Tonal@Minimal',           argb: 0xFF1F2937, bg: '#374151', bg2: '#1f2937', acc: '#d1d5db', temaCard: 'dark' }
};

function normCor(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9@._#-]/g, '').trim();
}

function resolverCorBalao(entradaRaw) {
  const raw = String(entradaRaw || '').trim();
  if (!raw) return null;
  const k = normCor(raw);
  if (CORES_BALAO_CHAT[k]) return { chave: k, ...CORES_BALAO_CHAT[k] };

  // Aceita nome técnico direto do WhatsApp (ex: Default-Blue@Minimal, Emerald@Minimal, Pink@Tonal@Minimal)
  if (raw.includes('@') || /^[A-Za-z]+-[A-Za-z]+/.test(raw)) {
    const baseNome = raw.split('@')[0].replace(/[-_]/g, ' ');
    return {
      chave: 'custom',
      nome: baseNome,
      tec: raw,
      argb: 0xFF0A2463,
      bg: '#1d4ed8',
      bg2: '#1e293b',
      acc: '#48f5c7',
      temaCard: 'viper'
    };
  }
  // Aceita código HEX (#7c3aed)
  if (/^#?[0-9a-f]{6}$/i.test(raw)) {
    const hex = raw.startsWith('#') ? raw : `#${raw}`;
    const argb = parseInt('FF' + hex.slice(1), 16) >>> 0;
    return {
      chave: 'hex',
      nome: hex.toUpperCase(),
      tec: `Default-Blue@Minimal`,
      argb,
      bg: hex,
      bg2: '#0f172a',
      acc: hex,
      temaCard: 'viper'
    };
  }
  return null;
}

/**
 * Monta o pacote binário oficial de `Message { protocolMessage (12): { type (2): 34, chatThemeSetting (30): ... } }`
 * e dispara via `sock.relayMessage` mudando a cor dos balões e/ou o papel de parede PARA TODOS na conversa!
 */
async function aplicarTemaNativoWhatsApp(sock, jid, {
  colorSchemeId = null,
  wallpaperBuf = null,
  solidColorArgb = null,
  clearTheme = false,
  defaultWallpaper = false,
  dimLevel = 15
} = {}) {
  ensureChatThemeEncoderPatch();
  if (!sock || !jid) return { ok: false, motivo: 'Socket indisponível.' };

  try {
    const settingParts = [];
    // Field 1: settingTimestampMs (int64 varint)
    settingParts.push(encodeVarintField(1, BigInt(Date.now())));

    if (clearTheme) {
      // Field 2: clearTheme = true
      settingParts.push(encodeVarintField(2, 1));
    } else {
      // Field 3: colorSchemeId (ex: "Purple@Minimal", "Default-Blue@Minimal")
      if (colorSchemeId) {
        settingParts.push(encodeStringField(3, colorSchemeId));
      }

      // Wallpaper oneof: 10=defaultWallpaper, 11=solidColor, 13=customImage
      if (defaultWallpaper) {
        settingParts.push(encodeBytesField(10, Buffer.alloc(0)));
      } else if (wallpaperBuf && Buffer.isBuffer(wallpaperBuf) && wallpaperBuf.length > 200) {
        // Faz upload criptografado da imagem para os servidores do WhatsApp
        const uploaded = await prepareWAMessageMedia(
          { image: wallpaperBuf, mimetype: 'image/jpeg' },
          { upload: sock.waUploadToServer }
        );
        const imgMsg = uploaded?.imageMessage;
        if (!imgMsg?.directPath || !imgMsg?.mediaKey) {
          throw new Error('Falha no upload da imagem para o servidor do WhatsApp.');
        }
        const customWpParts = [
          encodeStringField(1, imgMsg.directPath),
          encodeBytesField(2, Buffer.from(imgMsg.mediaKey))
        ];
        if (imgMsg.fileEncSha256) customWpParts.push(encodeBytesField(3, Buffer.from(imgMsg.fileEncSha256)));
        if (imgMsg.fileSha256) customWpParts.push(encodeBytesField(4, Buffer.from(imgMsg.fileSha256)));
        customWpParts.push(encodeVarintField(5, Math.max(0, Math.min(100, Number(dimLevel) || 15))));

        settingParts.push(encodeBytesField(13, Buffer.concat(customWpParts)));
      } else if (solidColorArgb) {
        settingParts.push(encodeVarintField(11, solidColorArgb >>> 0));
      }
    }

    const chatThemeSettingBytes = Buffer.concat(settingParts);

    // ProtocolMessage: field 2 = type (34 = CHAT_THEME_SETTING), field 30 = chatThemeSetting
    const protocolMsgBytes = Buffer.concat([
      encodeVarintField(2, 34),
      encodeBytesField(30, chatThemeSettingBytes)
    ]);

    // Outer Message: field 12 = protocolMessage
    const outerMessageBytes = encodeBytesField(12, protocolMsgBytes);

    const stubMsg = generateWAMessageFromContent(jid, { protocolMessage: { type: 0 } }, {
      userJid: sock.user?.id
    });
    const markedMessage = { [CHAT_THEME_MARKER]: outerMessageBytes };

    await Promise.race([
      sock.relayMessage(jid, markedMessage, { messageId: stubMsg.key.id }),
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout_tema_wa')), 12000))
    ]);

    return { ok: true, metodo: 'protocolMessage.CHAT_THEME_SETTING(34)', messageId: stubMsg.key.id };
  } catch (e) {
    console.log('[TEMA NATIVO WA AVISO]', e?.message || e);
    return { ok: false, motivo: String(e?.message || 'Erro ao enviar pacote de tema') };
  }
}

function salvarWallpaperChat(chatJid, buffer) {
  const safeId = String(chatJid || 'chat').replace(/[^a-z0-9_-]/gi, '_').slice(0, 48);
  const fp = path.join(WALLPAPER_DIR, `wp_${safeId}.jpg`);
  fs.writeFileSync(fp, buffer);
  return fp;
}

module.exports = {
  CORES_BALAO_CHAT,
  ensureChatThemeEncoderPatch,
  resolverCorBalao,
  aplicarTemaNativoWhatsApp,
  salvarWallpaperChat
};
