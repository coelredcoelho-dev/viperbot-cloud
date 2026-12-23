const fs = require('fs');
const path = require('path');

/**
 * PATCH AUTOMÁTICO NO BAILEYS (v53) — HABILITA `mediatype="chat_theme"` E `chat-wallpaper-image`!
 * Sem esse patch no `getMediaType` de `messages-send.js`, o WhatsApp ignora o ProtocolMessage type=34
 * porque o Baileys padrão envia a stanza como `type="text"` em vez de `type="media" / mediatype="chat_theme"`!
 */
function aplicarPatchBaileysChatTheme() {
  const rootNm = path.join(__dirname, '..', 'node_modules', '@whiskeysockets', 'baileys');
  if (!fs.existsSync(rootNm)) {
    return { ok: false, motivo: 'node_modules/@whiskeysockets/baileys ainda não instalado' };
  }

  let patchedSend = false;
  let patchedDefaults = false;

  // 1. Patch `lib/Socket/messages-send.js` -> getMediaType() retorna 'chat_theme' para ProtocolMessage type 34!
  const sendCandidates = [
    path.join(rootNm, 'lib', 'Socket', 'messages-send.js'),
    path.join(rootNm, 'dist', 'Socket', 'messages-send.js')
  ];
  for (const fp of sendCandidates) {
    if (!fs.existsSync(fp)) continue;
    try {
      let src = fs.readFileSync(fp, 'utf8');
      if (src.includes('VIPER_CHAT_THEME_PATCH_V53')) {
        patchedSend = true;
        continue;
      }
      // Encontra `const getMediaType = (message) => {` ou `function getMediaType(message) {`
      const rx = /((?:const|let|var)\s+getMediaType\s*=\s*(?:function\s*)?\(\s*message\s*\)\s*(?:=>\s*)?\{|function\s+getMediaType\s*\(\s*message\s*\)\s*\{)/;
      if (rx.test(src)) {
        src = src.replace(
          rx,
          `$1\n        /* VIPER_CHAT_THEME_PATCH_V53 */ if (message?.__viperChatTheme || message?.protocolMessage?.type === 34) { return 'chat_theme'; }`
        );
        fs.writeFileSync(fp, src, 'utf8');
        patchedSend = true;
      }
    } catch (e) {
      console.log('⚠️ [PATCH BAILEYS messages-send]:', e.message);
    }
  }

  // 2. Patch `lib/Defaults/index.js` -> registra `chat-wallpaper-image` em MEDIA_PATH_MAP e MEDIA_HKDF_KEY_MAPPING!
  const defCandidates = [
    path.join(rootNm, 'lib', 'Defaults', 'index.js'),
    path.join(rootNm, 'dist', 'Defaults', 'index.js')
  ];
  for (const fp of defCandidates) {
    if (!fs.existsSync(fp)) continue;
    try {
      let src = fs.readFileSync(fp, 'utf8');
      if (src.includes('chat-wallpaper-image')) {
        patchedDefaults = true;
        continue;
      }
      let changed = false;
      if (src.includes("image: '/mms/image',")) {
        src = src.replace("image: '/mms/image',", "image: '/mms/image',\n    'chat-wallpaper-image': '/mms/image',");
        changed = true;
      }
      if (src.includes("image: 'Image',")) {
        src = src.replace("image: 'Image',", "image: 'Image',\n    'chat-wallpaper-image': 'Image',");
        changed = true;
      }
      if (changed) {
        fs.writeFileSync(fp, src, 'utf8');
        patchedDefaults = true;
      }
    } catch (e) {
      console.log('⚠️ [PATCH BAILEYS Defaults]:', e.message);
    }
  }

  if (patchedSend) {
    console.log(`✦ [PATCH BAILEYS v53] Suporte nativo a chat_theme (Balão & Wallpaper) ativo! (send=${patchedSend}, defaults=${patchedDefaults})`);
  }
  return { ok: patchedSend, patchedSend, patchedDefaults };
}

module.exports = { aplicarPatchBaileysChatTheme };
