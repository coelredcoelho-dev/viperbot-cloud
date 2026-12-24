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
// WIRE-LEVEL PROTOBUF ENCODER EXATO (WAProto.proto 2026: CHAT_THEME_SETTING)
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

function encodeFixed32Field(fieldNumber, uint32Val) {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(uint32Val >>> 0, 0);
  return Buffer.concat([encodeTag(fieldNumber, 5), b]);
}

function encodeFloat32Field(fieldNumber, floatVal) {
  const b = Buffer.alloc(4);
  b.writeFloatLE(Number(floatVal) || 0, 0);
  return Buffer.concat([encodeTag(fieldNumber, 5), b]);
}

function encodeBytesField(fieldNumber, buf) {
  const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf || []);
  return Buffer.concat([encodeTag(fieldNumber, 2), encodeVarint64(b.length), b]);
}

function encodeStringField(fieldNumber, str) {
  return encodeBytesField(fieldNumber, Buffer.from(String(str || ''), 'utf8'));
}

function ensureChatThemeEncoderPatch() {
  if (themeEncoderPatched) return;
  themeEncoderPatched = true;

  // CRÍTICO v54: Baileys `encodeWAMessage()` chama `proto.Message.fromObject(msg)` ANTES de `proto.Message.encode()`!
  // Sem preservar o Symbol no `fromObject`, o Baileys descartava todos os bytes do `chatThemeSetting`!
  const previousFromObject = proto.Message.fromObject.bind(proto.Message);
  proto.Message.fromObject = function patchedThemeFromObject(obj) {
    const out = previousFromObject(obj);
    if (obj && obj[CHAT_THEME_MARKER]) {
      out[CHAT_THEME_MARKER] = obj[CHAT_THEME_MARKER];
      out.__viperChatTheme = true;
    }
    return out;
  };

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

// IDs OFICIAIS VERIFICADOS NO WHATSAPP (2026):
// Default-Blue@Minimal, Default-Blue@Tonal@Minimal, Emerald@Minimal, Emerald@Tonal@Minimal,
// Pink@Minimal, Pink@Tonal@Minimal, Red@Minimal, Red@Tonal@Minimal,
// Royal-Blue@Minimal, Royal-Blue@Tonal@Minimal, Tyrian-Purple@Minimal, Tyrian-Purple@Tonal@Minimal,
// WhatsApp-Green@Minimal, WhatsApp-Green@Tonal@Minimal
const CORES_BALAO_CHAT = {
  padrao:     { nome: 'Verde WhatsApp',  tec: 'WhatsApp-Green@Minimal',        argbLight: 0xFFEFEAE2, argbDark: 0xFF0B141A, acc: '#48f5c7', temaCard: 'viper' },
  verde:      { nome: 'Verde',           tec: 'WhatsApp-Green@Minimal',        argbLight: 0xFFDCFCE7, argbDark: 0xFF052E16, acc: '#4ade80', temaCard: 'esmeralda' },
  verdetonal: { nome: 'Verde Tonal',     tec: 'WhatsApp-Green@Tonal@Minimal',  argbLight: 0xFFDCFCE7, argbDark: 0xFF064E3B, acc: '#4ade80', temaCard: 'esmeralda' },
  esmeralda:  { nome: 'Esmeralda',       tec: 'Emerald@Minimal',               argbLight: 0xFFD1FAE5, argbDark: 0xFF064E3B, acc: '#34d399', temaCard: 'esmeralda' },
  turquesa:   { nome: 'Turquesa',        tec: 'Emerald@Tonal@Minimal',         argbLight: 0xFFCCFBF1, argbDark: 0xFF062832, acc: '#48f5c7', temaCard: 'viper' },
  viperion:   { nome: 'Viperion',        tec: 'Emerald@Tonal@Minimal',         argbLight: 0xFFCCFBF1, argbDark: 0xFF062832, acc: '#48f5c7', temaCard: 'viper' },
  ciano:      { nome: 'Ciano',           tec: 'Default-Blue@Tonal@Minimal',    argbLight: 0xFFCFFAFE, argbDark: 0xFF083344, acc: '#22d3ee', temaCard: 'cyber' },
  azul:       { nome: 'Azul',            tec: 'Default-Blue@Minimal',          argbLight: 0xFFDBEAFE, argbDark: 0xFF0A2463, acc: '#60a5fa', temaCard: 'oceano' },
  oceano:     { nome: 'Oceano',          tec: 'Default-Blue@Tonal@Minimal',    argbLight: 0xFFE0F2FE, argbDark: 0xFF0C4A6E, acc: '#38bdf8', temaCard: 'oceano' },
  azulreal:   { nome: 'Azul Real',       tec: 'Royal-Blue@Minimal',            argbLight: 0xFFE0E7FF, argbDark: 0xFF1E1B4B, acc: '#818cf8', temaCard: 'oceano' },
  meianoite:  { nome: 'Meia-Noite',      tec: 'Royal-Blue@Tonal@Minimal',      argbLight: 0xFFE0E7FF, argbDark: 0xFF0F172A, acc: '#818cf8', temaCard: 'intergalactic' },
  roxo:       { nome: 'Roxo',            tec: 'Tyrian-Purple@Minimal',         argbLight: 0xFFF3E8FF, argbDark: 0xFF3B0764, acc: '#c084fc', temaCard: 'roxo' },
  lilas:      { nome: 'Lilás',           tec: 'Tyrian-Purple@Tonal@Minimal',   argbLight: 0xFFF5D0FE, argbDark: 0xFF4C1D95, acc: '#d8b4fe', temaCard: 'roxo' },
  lavanda:    { nome: 'Lavanda',         tec: 'Tyrian-Purple@Tonal@Minimal',   argbLight: 0xFFF3E8FF, argbDark: 0xFF4C1D95, acc: '#d8b4fe', temaCard: 'roxo' },
  rosa:       { nome: 'Rosa',            tec: 'Pink@Minimal',                  argbLight: 0xFFFCE7F3, argbDark: 0xFF831843, acc: '#f472b6', temaCard: 'rosa' },
  sakura:     { nome: 'Sakura',          tec: 'Pink@Tonal@Minimal',            argbLight: 0xFFFCE7F3, argbDark: 0xFF9D174D, acc: '#f9a8d4', temaCard: 'sakura' },
  vermelho:   { nome: 'Vermelho',        tec: 'Red@Minimal',                   argbLight: 0xFFFEE2E2, argbDark: 0xFF7F1D1D, acc: '#fb7185', temaCard: 'fogo' },
  vinho:      { nome: 'Vinho',           tec: 'Red@Tonal@Minimal',             argbLight: 0xFFFFE4E6, argbDark: 0xFF4C0519, acc: '#fda4af', temaCard: 'fogo' },
  natal:      { nome: 'Natal',           tec: 'Red@Minimal',                   argbLight: 0xFFFEE2E2, argbDark: 0xFF6B0F1A, acc: '#fde047', temaCard: 'fogo' },
  preto:      { nome: 'Preto',           tec: 'Default-Blue@Tonal@Minimal',    argbLight: 0xFF18181B, argbDark: 0xFF09090B, acc: '#e4e4e7', temaCard: 'dark', preferSolid: true }
};

function normCor(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9@._#-]/g, '').trim();
}

function resolverCorBalao(entradaRaw) {
  const raw = String(entradaRaw || '').trim();
  if (!raw) return null;
  const k = normCor(raw);
  if (CORES_BALAO_CHAT[k]) return { chave: k, ...CORES_BALAO_CHAT[k] };

  // Aceita nome técnico oficial direto (ex: Default-Blue@Minimal, Tyrian-Purple@Minimal, Red@Tonal@Minimal)
  if (raw.includes('@') || /^[A-Za-z]+-[A-Za-z]+/.test(raw)) {
    const baseNome = raw.split('@')[0].replace(/[-_]/g, ' ');
    return {
      chave: 'custom',
      nome: baseNome,
      tec: raw,
      argbLight: 0xFFE0F2FE,
      argbDark: 0xFF0A2463,
      acc: '#48f5c7',
      temaCard: 'viper'
    };
  }
  // Aceita HEX direto (#7c3aed) -> aplica como cor sólida ARGB!
  if (/^#?[0-9a-f]{6}$/i.test(raw)) {
    const hex = raw.startsWith('#') ? raw : `#${raw}`;
    const argb = parseInt('FF' + hex.slice(1), 16) >>> 0;
    return {
      chave: 'hex',
      nome: hex.toUpperCase(),
      tec: 'Default-Blue@Minimal',
      argbLight: argb,
      argbDark: argb,
      acc: hex,
      temaCard: 'viper',
      preferSolid: true
    };
  }
  return null;
}

/**
 * APLICA TEMA NATIVO NO WHATSAPP (COR DOS BALÕES / PAPEL DE PAREDE / COR SÓLIDA / RESET)!
 * 1) Se o socket possuir método nativo (ex: fork com setChatTheme/setChatWallpaper), usa direto!
 * 2) Caso contrário, envia ProtocolMessage type=34 (CHAT_THEME_SETTING) com `__viperChatTheme: true`
 *    (que faz o patch em `messages-send.js` enviar `mediatype="chat_theme"` no <enc>!)
 */
async function aplicarTemaNativoWhatsApp(sock, jid, {
  colorSchemeId = null,
  wallpaperBuf = null,
  solidColorLightArgb = null,
  solidColorDarkArgb = null,
  isDoodleEnabled = true,
  clearTheme = false,
  defaultWallpaper = false,
  dimLevel = 0.0
} = {}) {
  ensureChatThemeEncoderPatch();
  if (!sock || !jid) return { ok: false, motivo: 'Socket indisponível.' };

  try {
    // 1. Se a biblioteca já expor helpers nativos de chat theme, usa direto!
    if (clearTheme && typeof sock.clearChatTheme === 'function') {
      await sock.clearChatTheme(jid);
      return { ok: true, metodo: 'sock.clearChatTheme' };
    }
    if (wallpaperBuf && typeof sock.setChatWallpaper === 'function') {
      await sock.setChatWallpaper(jid, wallpaperBuf, { dimLevel });
      return { ok: true, metodo: 'sock.setChatWallpaper' };
    }
    if (solidColorDarkArgb && !wallpaperBuf && typeof sock.setChatThemeColor === 'function') {
      await sock.setChatThemeColor(jid, {
        backgroundLightArgb: solidColorLightArgb >>> 0,
        backgroundDarkArgb: solidColorDarkArgb >>> 0,
        isDoodleEnabled: Boolean(isDoodleEnabled)
      });
      return { ok: true, metodo: 'sock.setChatThemeColor' };
    }
    if (colorSchemeId && !wallpaperBuf && !solidColorDarkArgb && !defaultWallpaper && typeof sock.setChatTheme === 'function') {
      await sock.setChatTheme(jid, colorSchemeId);
      return { ok: true, metodo: 'sock.setChatTheme' };
    }

    // 2. Encoder Protobuf EXATO (WAProto.proto: Message.protocolMessage(12) -> type(2)=34 + chatThemeSetting(30))
    const settingParts = [];
    // Field 1: settingTimestampMs (int64)
    settingParts.push(encodeVarintField(1, BigInt(Date.now())));

    if (clearTheme) {
      // Field 2: clearTheme = true
      settingParts.push(encodeVarintField(2, 1));
    } else {
      // Field 3: colorSchemeId (ex: "Tyrian-Purple@Minimal", "Red@Minimal", "Default-Blue@Minimal")
      if (colorSchemeId) {
        settingParts.push(encodeStringField(3, colorSchemeId));
      }

      // Wallpaper oneof: 10=defaultWallpaper, 11=solidColor, 13=customImage
      if (defaultWallpaper) {
        const defWp = encodeVarintField(1, isDoodleEnabled ? 1 : 0);
        settingParts.push(encodeBytesField(10, defWp));
      } else if (wallpaperBuf && Buffer.isBuffer(wallpaperBuf) && wallpaperBuf.length > 200) {
        let uploaded = null;
        try {
          uploaded = await prepareWAMessageMedia(
            { image: wallpaperBuf, mimetype: 'image/jpeg' },
            { upload: sock.waUploadToServer, mediaTypeOverride: 'chat-wallpaper-image' }
          );
        } catch {}
        if (!uploaded?.imageMessage?.directPath) {
          uploaded = await prepareWAMessageMedia(
            { image: wallpaperBuf, mimetype: 'image/jpeg' },
            { upload: sock.waUploadToServer }
          );
        }
        const imgMsg = uploaded?.imageMessage;
        if (!imgMsg?.directPath || !imgMsg?.mediaKey) {
          throw new Error('Falha no upload da imagem para o servidor do WhatsApp.');
        }
        // ChatCustomImageWallpaper: directPath=1(string), mediaKey=2(bytes), fileEncSha256=3(bytes), fileSha256=4(bytes), dimLevel=5(float 0..1)
        const customWpParts = [
          encodeStringField(1, imgMsg.directPath),
          encodeBytesField(2, Buffer.from(imgMsg.mediaKey))
        ];
        if (imgMsg.fileEncSha256) customWpParts.push(encodeBytesField(3, Buffer.from(imgMsg.fileEncSha256)));
        if (imgMsg.fileSha256) customWpParts.push(encodeBytesField(4, Buffer.from(imgMsg.fileSha256)));
        const dimFloat = Math.max(0, Math.min(1, Number(dimLevel) || 0));
        if (dimFloat > 0) customWpParts.push(encodeFloat32Field(5, dimFloat));

        settingParts.push(encodeBytesField(13, Buffer.concat(customWpParts)));
      } else if (solidColorDarkArgb) {
        // ChatSolidColorWallpaper: backgroundLightArgb=1(fixed32), backgroundDarkArgb=2(fixed32), isDoodleEnabled=3(bool)
        const solidParts = [
          encodeFixed32Field(1, (solidColorLightArgb || solidColorDarkArgb) >>> 0),
          encodeFixed32Field(2, solidColorDarkArgb >>> 0),
          encodeVarintField(3, isDoodleEnabled ? 1 : 0)
        ];
        settingParts.push(encodeBytesField(11, Buffer.concat(solidParts)));
      }
    }

    const chatThemeSettingBytes = Buffer.concat(settingParts);
    const protocolMsgBytes = Buffer.concat([
      encodeVarintField(2, 34),
      encodeBytesField(30, chatThemeSettingBytes)
    ]);
    const outerMessageBytes = encodeBytesField(12, protocolMsgBytes);

    const stubMsg = generateWAMessageFromContent(jid, { protocolMessage: { type: 0 } }, {
      userJid: sock.user?.id
    });

    // __viperChatTheme + protocolMessage.type=34 ativa `mediatype="chat_theme"` no patch do Baileys!
    const markedMessage = {
      __viperChatTheme: true,
      protocolMessage: { type: 34 },
      [CHAT_THEME_MARKER]: outerMessageBytes
    };

    await Promise.race([
      sock.relayMessage(jid, markedMessage, { messageId: stubMsg.key.id, additionalAttributes: { type: 'media' } }),
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout_tema_wa')), 12000))
    ]);

    return { ok: true, metodo: 'protocolMessage.CHAT_THEME_SETTING(34)+mediatype:chat_theme', messageId: stubMsg.key.id };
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


// =========================================================================
// MOTOR DE CAPTURA REAL (SNIFFING) & REPLAY DE TEMAS DO WHATSAPP (v55)
// Quando o dono muda o tema/wallpaper para "Todos" no celular, o bot captura
// os bytes/JSON exatos enviados pelo WhatsApp oficial e salva no Supabase!
// =========================================================================
const { loadDB, saveDB } = require('./db');
const capturaPendente = new Map(); // chatJid -> { nome, expiraEm }

function ativarModoCapturaTema(chatJid, nomeTema) {
  const k = String(nomeTema || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 24);
  if (!k) return null;
  capturaPendente.set(chatJid, { nome: k, expiraEm: Date.now() + 3 * 60 * 1000 });
  return k;
}

function capturarTemaRecebido(msg) {
  try {
    const from = msg?.key?.remoteJid;
    const rawMsg = msg?.message;
    if (!from || !rawMsg) return null;

    // Detecta ProtocolMessage type 34 (CHAT_THEME_SETTING) ou qualquer campo *Theme* / *Wallpaper*
    const pm = rawMsg.protocolMessage || rawMsg.ephemeralMessage?.message?.protocolMessage;
    const ehTema = Boolean(
      (pm && (Number(pm.type) === 34 || pm.chatThemeSetting || pm.threadTheme)) ||
      rawMsg.chatThemeMessage || rawMsg.threadThemeMessage
    );
    if (!ehTema) return null;

    const pend = capturaPendente.get(from);
    const colorId = pm?.chatThemeSetting?.colorSchemeId || '';
    const autoNome = (pend && Date.now() < pend.expiraEm)
      ? pend.nome
      : (colorId ? colorId.split('@')[0].toLowerCase().replace(/[^a-z0-9_-]/g, '') : `tema_${Date.now().toString(36).slice(-4)}`);

    if (pend) capturaPendente.delete(from);

    // Serializa os bytes reais exatos que o WhatsApp oficial gerou!
    let rawB64 = '';
    try {
      rawB64 = Buffer.from(proto.Message.encode(rawMsg).finish()).toString('base64');
    } catch {}

    const db = loadDB('temas_capturados_v55', {});
    db[autoNome] = {
      nome: autoNome,
      colorSchemeId: colorId,
      rawB64,
      capturadoEm: new Date().toISOString(),
      deChat: from
    };
    saveDB('temas_capturados_v55', db);
    console.log(`🎨 [SNIFFER TEMA v55] Tema nativo capturado com sucesso como "${autoNome}" (${rawB64.length} chars b64)!`);
    return { nome: autoNome, colorSchemeId: colorId };
  } catch {
    return null;
  }
}

async function reproduzirTemaCapturado(sock, jid, nomeTema) {
  ensureChatThemeEncoderPatch();
  const k = String(nomeTema || '').toLowerCase().replace(/[^a-z0-9_-]/g, '');
  const db = loadDB('temas_capturados_v55', {});
  const reg = db[k];
  if (!reg?.rawB64) return { ok: false, motivo: 'Tema capturado não encontrado.' };

  try {
    const rawBytes = Buffer.from(reg.rawB64, 'base64');
    const stubMsg = generateWAMessageFromContent(jid, { protocolMessage: { type: 0 } }, { userJid: sock.user?.id });
    const marked = {
      __viperChatTheme: true,
      protocolMessage: { type: 34 },
      [CHAT_THEME_MARKER]: rawBytes
    };
    await Promise.race([
      sock.relayMessage(jid, marked, { messageId: stubMsg.key.id, additionalAttributes: { type: 'media' } }),
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout_replay_tema')), 12000))
    ]);
    return { ok: true, metodo: 'replay_capturado_v55', nome: reg.nome };
  } catch (e) {
    return { ok: false, motivo: String(e?.message || 'Erro no replay') };
  }
}

function listarTemasCapturados() {
  const db = loadDB('temas_capturados_v55', {});
  return Object.values(db);
}

module.exports = {
  CORES_BALAO_CHAT,
  ensureChatThemeEncoderPatch,
  resolverCorBalao,
  aplicarTemaNativoWhatsApp,
  salvarWallpaperChat,
  ativarModoCapturaTema,
  capturarTemaRecebido,
  reproduzirTemaCapturado,
  listarTemasCapturados
};
