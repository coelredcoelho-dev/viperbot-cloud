const fs = require('fs');
const path = require('path');
const {
  proto,
  prepareWAMessageMedia,
  generateWAMessageFromContent
} = require('@whiskeysockets/baileys');
const { svgToPng, escRich, bufferToDataUri } = require('./graphics');
const { FONT_CLEAN } = require('./emojiEngine');

const WALLPAPER_DIR = path.join(__dirname, '..', 'assets', 'chat_wallpapers');
if (!fs.existsSync(WALLPAPER_DIR)) fs.mkdirSync(WALLPAPER_DIR, { recursive: true });

// Mapa completo de cores de balões (nomes amigáveis + nome técnico oficial WhatsApp + paleta HEX)
const CORES_BALAO_CHAT = {
  padrao:     { nome: 'Padrão',       tec: 'Default@Minimal',          bg: '#005c4b', bg2: '#075e54', acc: '#48f5c7', temaCard: 'viper' },
  azul:       { nome: 'Azul',         tec: 'Default-Blue@Minimal',     bg: '#1d4ed8', bg2: '#1e3a8a', acc: '#60a5fa', temaCard: 'oceano' },
  roxo:       { nome: 'Roxo',         tec: 'Purple@Minimal',           bg: '#6d28d9', bg2: '#4c1d95', acc: '#c084fc', temaCard: 'roxo' },
  lilas:      { nome: 'Lilás',        tec: 'Lavender@Minimal',         bg: '#7c3aed', bg2: '#5b21b6', acc: '#d8b4fe', temaCard: 'roxo' },
  lavanda:    { nome: 'Lavanda',      tec: 'Lavender@Minimal',         bg: '#7c3aed', bg2: '#5b21b6', acc: '#d8b4fe', temaCard: 'roxo' },
  rosa:       { nome: 'Rosa',         tec: 'Pink@Minimal',             bg: '#be185d', bg2: '#831843', acc: '#f472b6', temaCard: 'rosa' },
  sakura:     { nome: 'Sakura',       tec: 'Rose@Minimal',             bg: '#db2777', bg2: '#9d174d', acc: '#f9a8d4', temaCard: 'sakura' },
  vermelho:   { nome: 'Vermelho',     tec: 'Red@Minimal',              bg: '#b91c1c', bg2: '#7f1d1d', acc: '#fb7185', temaCard: 'fogo' },
  vinho:      { nome: 'Vinho',        tec: 'Burgundy@Minimal',         bg: '#881337', bg2: '#4c0519', acc: '#fda4af', temaCard: 'fogo' },
  laranja:    { nome: 'Laranja',      tec: 'Orange@Minimal',           bg: '#c2410c', bg2: '#7c2d12', acc: '#fb923c', temaCard: 'fogo' },
  coral:      { nome: 'Coral',        tec: 'Coral@Minimal',            bg: '#e11d48', bg2: '#881337', acc: '#fda4af', temaCard: 'rosa' },
  amarelo:    { nome: 'Amarelo',      tec: 'Yellow@Minimal',           bg: '#a16207', bg2: '#713f12', acc: '#fde047', temaCard: 'ouro' },
  ouro:       { nome: 'Dourado',      tec: 'Gold@Minimal',             bg: '#b45309', bg2: '#78350f', acc: '#facc15', temaCard: 'ouro' },
  dourado:    { nome: 'Dourado',      tec: 'Gold@Minimal',             bg: '#b45309', bg2: '#78350f', acc: '#facc15', temaCard: 'ouro' },
  verde:      { nome: 'Verde',        tec: 'Green@Minimal',            bg: '#15803d', bg2: '#14532d', acc: '#4ade80', temaCard: 'esmeralda' },
  floresta:   { nome: 'Floresta',     tec: 'Forest@Minimal',           bg: '#166534', bg2: '#052e16', acc: '#4ade80', temaCard: 'esmeralda' },
  esmeralda:  { nome: 'Esmeralda',    tec: 'Emerald@Minimal',          bg: '#047857', bg2: '#064e3b', acc: '#34d399', temaCard: 'esmeralda' },
  turquesa:   { nome: 'Turquesa',     tec: 'Teal@Minimal',             bg: '#0f766e', bg2: '#134e4a', acc: '#48f5c7', temaCard: 'viper' },
  ciano:      { nome: 'Ciano',        tec: 'Cyan@Minimal',             bg: '#0e7490', bg2: '#164e63', acc: '#22d3ee', temaCard: 'cyber' },
  oceano:     { nome: 'Oceano',       tec: 'Ocean@Minimal',            bg: '#0369a1', bg2: '#0c4a6e', acc: '#38bdf8', temaCard: 'oceano' },
  meianoite:  { nome: 'Meia-Noite',   tec: 'Midnight@Minimal',         bg: '#1e1b4b', bg2: '#0f172a', acc: '#818cf8', temaCard: 'intergalactic' },
  preto:      { nome: 'Preto',        tec: 'Dark@Minimal',             bg: '#18181b', bg2: '#09090b', acc: '#e4e4e7', temaCard: 'dark' },
  escuro:     { nome: 'Escuro',       tec: 'Dark@Minimal',             bg: '#1f2937', bg2: '#111827', acc: '#cbd5e1', temaCard: 'dark' },
  cinza:      { nome: 'Cinza',        tec: 'Gray@Minimal',             bg: '#374151', bg2: '#1f2937', acc: '#d1d5db', temaCard: 'dark' },
  natal:      { nome: 'Natal',        tec: 'Red@Minimal',              bg: '#991b1b', bg2: '#14532d', acc: '#fde047', temaCard: 'fogo' },
  viperion:   { nome: 'Viperion',     tec: 'Teal@Minimal',             bg: '#0f766e', bg2: '#062832', acc: '#48f5c7', temaCard: 'viper' }
};

function normCor(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9@._-]/g, '').trim();
}

function resolverCorBalao(entradaRaw) {
  const raw = String(entradaRaw || '').trim();
  if (!raw) return null;
  const k = normCor(raw);
  if (CORES_BALAO_CHAT[k]) return { chave: k, ...CORES_BALAO_CHAT[k] };

  // Aceita nome técnico direto (ex: Default-Blue@Minimal, Purple@Minimal)
  if (raw.includes('@') || /^[A-Za-z]+-[A-Za-z]+/.test(raw)) {
    const baseNome = raw.split('@')[0].replace(/[-_]/g, ' ');
    return {
      chave: 'custom',
      nome: baseNome,
      tec: raw,
      bg: '#1d4ed8',
      bg2: '#1e293b',
      acc: '#48f5c7',
      temaCard: 'viper'
    };
  }
  // Aceita HEX direto (#7c3aed)
  if (/^#?[0-9a-f]{6}$/i.test(raw)) {
    const hex = raw.startsWith('#') ? raw : `#${raw}`;
    return {
      chave: 'hex',
      nome: hex.toUpperCase(),
      tec: `Custom-${hex.slice(1).toUpperCase()}@Minimal`,
      bg: hex,
      bg2: '#0f172a',
      acc: hex,
      temaCard: 'viper'
    };
  }
  return null;
}

/**
 * Tenta aplicar nativamente o Tema / Cor dos Balões / Wallpaper do Chat no WhatsApp
 * usando introspecção 100% segura da versão instalada do Baileys (ZERO risco de bad-request ou queda!).
 */
async function tentarAplicarTemaNativoWhatsApp(sock, jid, { themeId = null, wallpaperBuf = null } = {}) {
  const res = { nativoAplicado: false, metodo: 'visual_bot' };
  if (!sock || !jid) return res;

  try {
    // 1. Verifica se a versão instalada do Baileys já expõe método nativo de tema
    for (const fnName of ['setChatTheme', 'updateChatTheme', 'setThreadTheme']) {
      if (typeof sock[fnName] === 'function') {
        try {
          await Promise.race([
            sock[fnName](jid, wallpaperBuf ? { wallpaper: wallpaperBuf, themeId } : { themeId }),
            new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 7000))
          ]);
          return { nativoAplicado: true, metodo: fnName };
        } catch {}
      }
    }

    // 2. Verifica se proto.Message.ProtocolMessage.Type tem tipo de tema (CHAT_THEME / THREAD_THEME / WALLPAPER)
    const PMType = proto?.Message?.ProtocolMessage?.Type || {};
    const themeEnumKey = Object.keys(PMType).find(k => /THEME|WALLPAPER|BUBBLE/i.test(k));
    if (themeEnumKey && PMType[themeEnumKey] !== undefined) {
      let mediaPart = {};
      if (wallpaperBuf) {
        try {
          const up = await prepareWAMessageMedia({ image: wallpaperBuf, mimetype: 'image/jpeg' }, { upload: sock.waUploadToServer });
          if (up?.imageMessage) mediaPart = { wallpaperImage: up.imageMessage, backgroundImage: up.imageMessage };
        } catch {}
      }
      const pmPayload = {
        type: PMType[themeEnumKey],
        ...(themeId ? { themeId, chatTheme: { themeId, ...mediaPart } } : { chatTheme: { ...mediaPart } })
      };
      const waMsg = generateWAMessageFromContent(jid, { protocolMessage: pmPayload }, { userJid: sock.user?.id });
      await Promise.race([
        sock.relayMessage(jid, waMsg.message, { messageId: waMsg.key.id }),
        new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 7000))
      ]);
      return { nativoAplicado: true, metodo: `protocolMessage.${themeEnumKey}` };
    }

    // 3. Verifica se proto.Message tem campo direto chatThemeMessage / threadThemeMessage
    const msgFields = Object.keys(proto?.Message?.prototype || {});
    const themeMsgField = msgFields.find(k => /chatTheme|threadTheme/i.test(k));
    if (themeMsgField) {
      let wpPayload = {};
      if (wallpaperBuf) {
        try {
          const up = await prepareWAMessageMedia({ image: wallpaperBuf, mimetype: 'image/jpeg' }, { upload: sock.waUploadToServer });
          if (up?.imageMessage) wpPayload = { wallpaper: up.imageMessage };
        } catch {}
      }
      const waMsg = generateWAMessageFromContent(
        jid,
        { [themeMsgField]: { ...(themeId ? { themeId } : {}), ...wpPayload } },
        { userJid: sock.user?.id }
      );
      await Promise.race([
        sock.relayMessage(jid, waMsg.message, { messageId: waMsg.key.id }),
        new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 7000))
      ]);
      return { nativoAplicado: true, metodo: themeMsgField };
    }
  } catch (e) {
    console.log('[TEMA CHAT AVISO]', e?.message || e);
  }

  return res;
}

/**
 * Gera um Card Preview lindo mostrando como ficaram os balões e o papel de parede do grupo/PV!
 */
async function gerarCardPreviewTemaChat({ titulo = 'COR DOS BALÕES ATUALIZADA!', corObj = null, wallpaperBuf = null, autorNome = 'Membro', ehGrupo = true }) {
  const w = 980, h = 520;
  const bg1 = corObj?.bg || '#6d28d9';
  const bg2 = corObj?.bg2 || '#1e1b4b';
  const acc = corObj?.acc || '#c084fc';
  const nomeCor = corObj?.nome || 'Personalizado';
  const nomeTec = corObj?.tec || 'Custom-Wallpaper@Minimal';
  const wpUri = wallpaperBuf ? bufferToDataUri(wallpaperBuf) : null;

  const fundoSvg = wpUri
    ? `<image href="${wpUri}" x="24" y="24" width="${w - 48}" height="${h - 48}" preserveAspectRatio="xMidYMid slice" clip-path="url(#wpClip50)" />
       <rect x="24" y="24" width="${w - 48}" height="${h - 48}" rx="26" fill="#040a12" fill-opacity="0.45" />`
    : `<rect x="24" y="24" width="${w - 48}" height="${h - 48}" rx="26" fill="url(#th50Bg)" />`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="th50Bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#07111a" /><stop offset="55%" stop-color="${bg2}" /><stop offset="100%" stop-color="#050812" />
    </linearGradient>
    <linearGradient id="th50Bub" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${bg1}" /><stop offset="100%" stop-color="${bg2}" />
    </linearGradient>
    <clipPath id="wpClip50"><rect x="24" y="24" width="${w - 48}" height="${h - 48}" rx="26" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="#040a12" />
  ${fundoSvg}
  <rect x="24" y="24" width="${w - 48}" height="${h - 48}" rx="26" fill="none" stroke="${acc}" stroke-width="3.5" />

  <!-- Top Pill -->
  <rect x="64" y="54" width="380" height="38" rx="19" fill="#040c14" fill-opacity="0.82" stroke="${acc}" stroke-width="1.5" />
  <text x="254" y="79" text-anchor="middle" fill="${acc}" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">★ VIPERBOT · TEMA DO ${ehGrupo ? 'GRUPO' : 'PRIVADO'} ★</text>

  <!-- Simulated Incoming Bubble -->
  <rect x="64" y="124" width="440" height="84" rx="20" fill="#182229" fill-opacity="0.92" stroke="#ffffff" stroke-opacity="0.16" />
  <text x="90" y="156" fill="${acc}" font-family="${FONT_CLEAN}" font-size="17" font-weight="bold">${escRich(String(autorNome).slice(0, 22))}</text>
  <text x="90" y="188" fill="#e2e8f0" font-family="${FONT_CLEAN}" font-size="21">Novo visual aplicado com sucesso!</text>

  <!-- Simulated Outgoing Colored Bubble -->
  <rect x="${w - 504}" y="232" width="440" height="92" rx="22" fill="url(#th50Bub)" stroke="${acc}" stroke-width="2" />
  <text x="${w - 476}" y="272" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="23" font-weight="bold">${escRich(titulo.slice(0, 28))}</text>
  <text x="${w - 476}" y="304" fill="#f8fafc" fill-opacity="0.9" font-family="${FONT_CLEAN}" font-size="17">Cor: ${escRich(nomeCor)}  •  ${escRich(nomeTec.slice(0, 24))}</text>

  <!-- Bottom Bar -->
  <rect x="64" y="366" width="${w - 128}" height="96" rx="20" fill="#040c14" fill-opacity="0.84" stroke="${acc}" stroke-opacity="0.5" />
  <text x="${w/2}" y="406" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="24" font-weight="bold">${escRich(titulo.slice(0, 38))}</text>
  <text x="${w/2}" y="440" text-anchor="middle" fill="#cbd5e1" font-family="${FONT_CLEAN}" font-size="17">Alterado por ${escRich(String(autorNome).slice(0, 20))}  •  Use !balao &lt;cor&gt; ou !papeldeparede</text>
</svg>`;
  return svgToPng(svg);
}

function salvarWallpaperChat(chatJid, buffer) {
  const safeId = String(chatJid || 'chat').replace(/[^a-z0-9_-]/gi, '_').slice(0, 48);
  const fp = path.join(WALLPAPER_DIR, `wp_${safeId}.jpg`);
  fs.writeFileSync(fp, buffer);
  return fp;
}

module.exports = {
  CORES_BALAO_CHAT,
  resolverCorBalao,
  tentarAplicarTemaNativoWhatsApp,
  gerarCardPreviewTemaChat,
  salvarWallpaperChat
};
