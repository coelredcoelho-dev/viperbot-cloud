const fs = require('fs');
const path = require('path');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { getGroupSettings, updateGroupSettings, resetGroupPers, TEMAS_CARDS_GRUPO } = require('../utils/groupConfig');
const { decorarNatal, MOLDURAS, FONTES } = require('../utils/natal');
const { comandoExiste, rodarBinarioSeguro } = require('../utils/mediaEngine');
const { registrarParticipantesGrupo } = require('../utils/jidResolver');

const CUSTOM_MEDIA_DIR = path.join(__dirname, '..', 'assets', 'grupos_custom');
if (!fs.existsSync(CUSTOM_MEDIA_DIR)) fs.mkdirSync(CUSTOM_MEDIA_DIR, { recursive: true });

const CORES_GRUPO_MAP = {
  turquesa: '#48f5c7', roxo: '#c084fc', rosa: '#f472b6', dourado: '#facc15',
  azul: '#38bdf8', vermelho: '#ef4444', verde: '#4ade80', laranja: '#fb923c',
  branco: '#f8fafc', ciano: '#22d3ee', lilas: '#d8b4fe'
};

const ALL_PERSONALIZAR_COMMANDS = [
  'setnomebot', 'setsubtitulo', 'setdono', 'setprefixo',
  'setfotomenugrupo', 'setaudiomenugrupo', 'setmoldura', 'vermolduras', 'setemoji',
  'setbemvindo', 'setdespedida', 'setrodape', 'setassinatura',
  // Novos comandos v25 de personalização avançada por grupo!
  'setcorgrupo', 'settemacards', 'vertemascards', 'setfontebot', 'setkaomoji',
  'setnomecasa', 'setestilo', 'setfotobemvindo', 'setfotodespedida', 'setregrasgrupo',
  'verpersonalizacao', 'resetpersonalizacao'
];

function desembrulhar(raw) {
  let m = raw;
  if (!m) return null;
  if (m.ephemeralMessage?.message) m = m.ephemeralMessage.message;
  if (m.viewOnceMessage?.message) m = m.viewOnceMessage.message;
  if (m.viewOnceMessageV2?.message) m = m.viewOnceMessageV2.message;
  return m;
}

function limparNum(j) {
  return String(j || '').split('@')[0].split(':')[0].replace(/\D/g, '');
}

async function baixarMidia(msg) {
  const m = desembrulhar(msg.message);
  const quoted = desembrulhar(m?.extendedTextMessage?.contextInfo?.quotedMessage);
  for (const f of [m, quoted].filter(Boolean)) {
    for (const [key, tipo, ext] of [
      ['imageMessage', 'image', 'jpg'],
      ['videoMessage', 'video', 'mp4'],
      ['audioMessage', 'audio', 'ogg']
    ]) {
      if (f[key]) {
        const stream = await downloadContentFromMessage(f[key], tipo);
        let buf = Buffer.from([]);
        for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);
        return { tipo, ext, buffer: buf };
      }
    }
  }
  return null;
}

// CORRIGIDO v25: chama sock.groupMetadata(from) corretamente (sem recursão!) e alimenta o jidResolver!
const metaAdminCache = new Map();
async function getGroupMetadataCached(sock, from, force = false) {
  const hit = metaAdminCache.get(from);
  if (!force && hit && Date.now() - hit.ts < 45000) return hit.meta;
  const meta = await sock.groupMetadata(from);
  if (meta?.participants) {
    try { registrarParticipantesGrupo(meta.participants); } catch {}
  }
  metaAdminCache.set(from, { meta, ts: Date.now() });
  return meta;
}
function invalidarMetaGrupo(from) { metaAdminCache.delete(from); }

async function verificarAdmin(sock, from, sender, msg) {
  if (!from.endsWith('@g.us')) return true;
  if (msg.key?.fromMe) return true;
  try {
    const meta = await getGroupMetadataCached(sock, from);
    const senderNum = limparNum(sender);
    const senderPn = limparNum(msg?.key?.participantPn || msg?.key?.senderPn || '');
    const botNum = limparNum(sock.user?.id || '');
    if (botNum && (senderNum === botNum || senderPn === botNum)) return true;

    const admins = (meta?.participants || []).filter(p => p.admin === 'admin' || p.admin === 'superadmin');
    for (const a of admins) {
      const cands = [a.id, a.lid, a.phoneNumber].filter(Boolean);
      if (cands.includes(sender)) return true;
      const nums = cands.map(limparNum).filter(n => n.length >= 6);
      if (senderNum && nums.includes(senderNum)) return true;
      if (senderPn && nums.includes(senderPn)) return true;
    }
    return false;
  } catch {
    return false;
  }
}

async function handlePersonalizar(cmd, ctx) {
  const { sock, from, msg, sender, args } = ctx;
  if (!ALL_PERSONALIZAR_COMMANDS.includes(cmd)) return false;

  const textoArg = args.join(' ').trim();
  const safeJid = from.replace(/[^a-zA-Z0-9]/g, '_');

  if (cmd === 'vermolduras') {
    const lista = Object.keys(MOLDURAS).map(m => `✦ *!setmoldura ${m}* — ${MOLDURAS[m].marca}`).join('\n');
    await sock.sendMessage(from, { text: decorarNatal(`Molduras Disponíveis (${Object.keys(MOLDURAS).length})`, lista) }, { quoted: msg });
    return true;
  }

  if (cmd === 'vertemascards') {
    const lista = Object.keys(TEMAS_CARDS_GRUPO).map(t => `🎨 *!settemacards ${t}* (${TEMAS_CARDS_GRUPO[t][2]})`).join('\n');
    await sock.sendMessage(from, { text: decorarNatal(`Temas de Cards por Grupo (${Object.keys(TEMAS_CARDS_GRUPO).length})`, lista) }, { quoted: msg });
    return true;
  }

  if (cmd === 'verpersonalizacao') {
    const { pers } = getGroupSettings(from);
    await sock.sendMessage(from, {
      text: decorarNatal(
        'Personalização Exclusiva Deste Grupo',
        `◈ *Nome do Bot:* ${pers.nomeBot}\n` +
        `◈ *Subtítulo:* ${pers.subtitulo}\n` +
        `◈ *Nome/Selo nos Cards:* ${pers.nomeCasa || 'Padrão (Neutro)'}\n` +
        `◈ *Dono/Responsável:* ${pers.dono}  │  *Prefixo:* \`${pers.prefixo}\`\n` +
        `◈ *Moldura:* ${pers.moldura}  │  *Fonte Título:* ${pers.fonteTitulo}\n` +
        `◈ *Tema dos Cards:* ${pers.temaCards}  │  *Cor Destaque:* ${pers.corGrupo || 'Do tema'}\n` +
        `◈ *Kaomoji:* ${pers.kaomojiFixo || 'Aleatório'}  │  *Emoji:* ${pers.emojiPadrao || 'Por categoria'}\n` +
        `◈ *Estilo:* ${pers.estiloTexto}  │  *Rodapé:* ${pers.rodapeExtra || 'Padrão'}\n` +
        `◈ *Capa Menu:* ${pers.fotoMenuPath ? 'Personalizada ✓' : 'Padrão'}  │  *Áudio Menu:* ${pers.audioMenuPath ? 'Personalizado ✓' : 'Padrão'}\n` +
        `◈ *Foto Boas-Vindas:* ${pers.fotoBemVindoPath ? 'Sim ✓' : 'Padrão'}  │  *Foto Despedida:* ${pers.fotoDespedidaPath ? 'Sim ✓' : 'Padrão'}`
      )
    }, { quoted: msg });
    return true;
  }

  const ehAdmin = await verificarAdmin(sock, from, sender, msg);
  if (!ehAdmin) {
    await sock.sendMessage(from, {
      text: decorarNatal('Acesso Restrito · ADMs', '◈ Apenas *administradores do grupo* podem personalizar o bot por aqui!')
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'setnomebot') {
    if (!textoArg) { await sock.sendMessage(from, { text: decorarNatal('Nome do Bot', 'Ex: *!setnomebot MeuBot*') }, { quoted: msg }); return true; }
    updateGroupSettings(from, 'pers', { nomeBot: textoArg.slice(0, 36) });
    await sock.sendMessage(from, { text: decorarNatal('Nome Atualizado!', `✦ Agora neste grupo eu me chamo *${textoArg.slice(0, 36)}*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setsubtitulo') {
    if (!textoArg) { await sock.sendMessage(from, { text: decorarNatal('Subtítulo do Menu', 'Ex: *!setsubtitulo Central Oficial*') }, { quoted: msg }); return true; }
    updateGroupSettings(from, 'pers', { subtitulo: textoArg.slice(0, 56) });
    await sock.sendMessage(from, { text: decorarNatal('Subtítulo Salvo!', `✦ Novo subtítulo do menu: _${textoArg.slice(0, 56)}_`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setnomecasa') {
    updateGroupSettings(from, 'pers', { nomeCasa: textoArg.slice(0, 30) });
    await sock.sendMessage(from, { text: decorarNatal('Selo do Grupo Salvo!', textoArg ? `✦ Os cards deste grupo agora exibem *${textoArg.slice(0, 30)}* no cabeçalho!` : '✦ Selo dos cards voltou ao padrão neutro!') }, { quoted: msg });
    return true;
  }

  if (cmd === 'settemacards') {
    const t = (args[0] || '').toLowerCase();
    if (!TEMAS_CARDS_GRUPO[t]) {
      await sock.sendMessage(from, { text: decorarNatal('Tema dos Cards do Grupo', `Escolha um tema:\n${Object.keys(TEMAS_CARDS_GRUPO).map(x => `› *!settemacards ${x}*`).join('\n')}`) }, { quoted: msg });
      return true;
    }
    updateGroupSettings(from, 'pers', { temaCards: t, corGrupo: '' });
    await sock.sendMessage(from, { text: decorarNatal('Tema de Cards Aplicado!', `🎨 Todos os cards deste grupo agora usam o tema *${t}*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setcorgrupo') {
    const raw = (args[0] || '').toLowerCase();
    const cor = CORES_GRUPO_MAP[raw] || (/^#[0-9a-f]{6}$/i.test(raw) ? raw : null);
    if (!cor) {
      await sock.sendMessage(from, { text: decorarNatal('Cor de Destaque do Grupo', `Escolha uma cor ou HEX:\n${Object.keys(CORES_GRUPO_MAP).join(' · ')}\n› Ex: *!setcorgrupo roxo* ou *!setcorgrupo #f472b6*`) }, { quoted: msg });
      return true;
    }
    updateGroupSettings(from, 'pers', { corGrupo: cor });
    await sock.sendMessage(from, { text: decorarNatal('Cor Salva!', `🎨 Cor de destaque dos cards neste grupo definida para *${cor}*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setfontebot') {
    const f = args[0] || '';
    const opcoes = Object.keys(FONTES);
    if (!opcoes.includes(f)) {
      await sock.sendMessage(from, { text: decorarNatal('Fonte dos Títulos', `Escolha: ${opcoes.map(x => `\`${x}\``).join(' · ')}\n› Ex: *!setfontebot boldScript*`) }, { quoted: msg });
      return true;
    }
    updateGroupSettings(from, 'pers', { fonteTitulo: f });
    await sock.sendMessage(from, { text: decorarNatal('Fonte Atualizada!', `✦ Fonte dos títulos neste grupo alterada para *${f}*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setkaomoji') {
    const val = (!textoArg || textoArg.toLowerCase() === 'auto') ? '' : textoArg.slice(0, 22);
    updateGroupSettings(from, 'pers', { kaomojiFixo: val });
    await sock.sendMessage(from, { text: decorarNatal('Kaomoji do Grupo', val ? `✦ Kaomoji fixo definido: ${val}` : '✦ Kaomojis voltaram ao modo aleatório!') }, { quoted: msg });
    return true;
  }

  if (cmd === 'setestilo') {
    const est = (args[0] || '').toLowerCase();
    if (!['padrao', 'formal', 'descontraido', 'poetico', 'gamer'].includes(est)) {
      await sock.sendMessage(from, { text: decorarNatal('Estilo do Grupo', 'Opções: `padrao` · `formal` · `descontraido` · `poetico` · `gamer`\n› Ex: *!setestilo formal*') }, { quoted: msg });
      return true;
    }
    updateGroupSettings(from, 'pers', { estiloTexto: est });
    await sock.sendMessage(from, { text: decorarNatal('Estilo Atualizado!', `✦ Estilo do grupo definido para *${est}*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setregrasgrupo') {
    if (!textoArg) { await sock.sendMessage(from, { text: decorarNatal('Regras do Grupo', 'Digite as regras após *!setregrasgrupo*!') }, { quoted: msg }); return true; }
    updateGroupSettings(from, 'pers', { regrasCustom: textoArg.slice(0, 800) });
    await sock.sendMessage(from, { text: decorarNatal('Regras Salvas!', '✦ Regras personalizadas salvas para este grupo!') }, { quoted: msg });
    return true;
  }

  if (cmd === 'setfotobemvindo' || cmd === 'setfotodespedida') {
    const midia = await baixarMidia(msg);
    if (!midia || midia.tipo !== 'image') {
      await sock.sendMessage(from, { text: decorarNatal('Foto Personalizada', `Responda uma foto com *!${cmd}*!`) }, { quoted: msg });
      return true;
    }
    const campo = cmd === 'setfotobemvindo' ? 'fotoBemVindoPath' : 'fotoDespedidaPath';
    const dest = path.join(CUSTOM_MEDIA_DIR, `${campo}_${safeJid}.jpg`);
    fs.writeFileSync(dest, midia.buffer);
    updateGroupSettings(from, 'pers', { [campo]: dest });
    await sock.sendMessage(from, { text: decorarNatal('Foto Salva!', `✦ Imagem de ${cmd === 'setfotobemvindo' ? 'Boas-Vindas' : 'Despedida'} salva para este grupo!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setdono' || cmd === 'setassinatura') {
    if (!textoArg) { await sock.sendMessage(from, { text: decorarNatal('Dono / Assinatura', `Ex: *!${cmd} Nome*`) }, { quoted: msg }); return true; }
    updateGroupSettings(from, 'pers', { dono: textoArg.slice(0, 30) });
    await sock.sendMessage(from, { text: decorarNatal('Atualizado!', `✦ Responsável alterado para *${textoArg.slice(0, 30)}*.`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setrodape') {
    updateGroupSettings(from, 'pers', { rodapeExtra: textoArg.slice(0, 70) });
    await sock.sendMessage(from, { text: decorarNatal('Rodapé Salvo!', textoArg ? `✦ Rodapé personalizado: _${textoArg.slice(0, 70)}_` : '✦ Rodapé voltou ao padrão!') }, { quoted: msg });
    return true;
  }

  if (cmd === 'setprefixo') {
    const pref = (args[0] || '').trim().slice(0, 2);
    if (!pref) { await sock.sendMessage(from, { text: decorarNatal('Prefixo do Grupo', 'Ex: *!setprefixo .* ou *!setprefixo !*') }, { quoted: msg }); return true; }
    updateGroupSettings(from, 'pers', { prefixo: pref });
    await sock.sendMessage(from, { text: decorarNatal('Prefixo Alterado!', `✦ Novo prefixo neste grupo: \`${pref}\``) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setmoldura') {
    const estilo = (args[0] || '').toLowerCase();
    const disponiveis = Object.keys(MOLDURAS);
    if (!disponiveis.includes(estilo)) {
      await sock.sendMessage(from, { text: decorarNatal('Estilos de Moldura', disponiveis.map(x => `› *!setmoldura ${x}*`).join('\n')) }, { quoted: msg });
      return true;
    }
    updateGroupSettings(from, 'pers', { moldura: estilo });
    await sock.sendMessage(from, { text: decorarNatal('Moldura Aplicada!', `✦ Visual do grupo atualizado para *${estilo}*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setemoji') {
    if (!textoArg || textoArg.toLowerCase() === 'auto' || textoArg.toLowerCase() === 'padrao') {
      updateGroupSettings(from, 'pers', { emojiPadrao: '' });
      await sock.sendMessage(from, { text: decorarNatal('Reação Automática', '✦ Reações restauradas por categoria!') }, { quoted: msg });
      return true;
    }
    const emoji = [...textoArg][0];
    updateGroupSettings(from, 'pers', { emojiPadrao: emoji });
    await sock.sendMessage(from, { text: decorarNatal('Emoji Salvo!', `✦ Agora reagirei com ${emoji} neste grupo!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setbemvindo' || cmd === 'setdespedida') {
    if (!textoArg) { await sock.sendMessage(from, { text: decorarNatal('Mensagem', `Use \`{user}\` e \`{grupo}\`!\n› Ex: *!${cmd} Olá {user}!*`) }, { quoted: msg }); return true; }
    const campo = cmd === 'setbemvindo' ? 'bemvindoMsg' : 'despedidaMsg';
    updateGroupSettings(from, 'pers', { [campo]: textoArg.slice(0, 260) });
    await sock.sendMessage(from, { text: decorarNatal('Mensagem Salva!', `✦ Configurada:\n_${textoArg.slice(0, 260)}_`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setfotomenugrupo') {
    const midia = await baixarMidia(msg);
    if (!midia || (midia.tipo !== 'image' && midia.tipo !== 'video')) {
      await sock.sendMessage(from, { text: decorarNatal('Foto/GIF do Menu', 'Responda uma *foto* ou *vídeo/GIF curto* com *!setfotomenugrupo*!') }, { quoted: msg });
      return true;
    }
    const dest = path.join(CUSTOM_MEDIA_DIR, `menu_${safeJid}.${midia.ext}`);
    fs.writeFileSync(dest, midia.buffer);
    updateGroupSettings(from, 'pers', { fotoMenuPath: dest });
    await sock.sendMessage(from, { text: decorarNatal('Capa do Menu Atualizada!', '✦ A nova capa do *!menu* foi salva exclusivamente para este grupo!') }, { quoted: msg });
    return true;
  }

  if (cmd === 'setaudiomenugrupo') {
    const midia = await baixarMidia(msg);
    if (!midia || (midia.tipo !== 'audio' && midia.tipo !== 'video')) {
      await sock.sendMessage(from, { text: decorarNatal('Áudio do Menu', 'Responda um *áudio*, *nota de voz* ou *vídeo* com *!setaudiomenugrupo*!') }, { quoted: msg });
      return true;
    }
    let dest = path.join(CUSTOM_MEDIA_DIR, `audio_${safeJid}.mp3`);
    if (midia.tipo === 'video' && comandoExiste('ffmpeg')) {
      const tmpIn = path.join(CUSTOM_MEDIA_DIR, `tmp_${safeJid}.mp4`);
      fs.writeFileSync(tmpIn, midia.buffer);
      try { await rodarBinarioSeguro('ffmpeg', ['-nostdin', '-y', '-i', tmpIn, '-vn', '-b:a', '128k', dest], 25000); }
      finally { try { fs.unlinkSync(tmpIn); } catch {} }
    } else {
      dest = path.join(CUSTOM_MEDIA_DIR, `audio_${safeJid}.${midia.ext}`);
      fs.writeFileSync(dest, midia.buffer);
    }
    try { if (fs.existsSync(dest + '.cache.ogg')) fs.unlinkSync(dest + '.cache.ogg'); } catch {}
    updateGroupSettings(from, 'pers', { audioMenuPath: dest });
    await sock.sendMessage(from, { text: decorarNatal('Áudio do Menu Salvo!', '✦ O novo áudio do *!menu* para este grupo já está ativo!') }, { quoted: msg });
    return true;
  }

  if (cmd === 'resetpersonalizacao') {
    resetGroupPers(from);
    await sock.sendMessage(from, { text: decorarNatal('Personalização Resetada', '✦ Todas as personalizações deste grupo voltaram ao padrão!') }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = { handlePersonalizar, ALL_PERSONALIZAR_COMMANDS, verificarAdmin, getGroupMetadataCached, invalidarMetaGrupo };
