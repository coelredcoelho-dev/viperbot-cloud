const fs = require('fs');
const path = require('path');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { getGroupSettings, updateGroupSettings, resetGroupPers } = require('../utils/groupConfig');
const { decorarNatal, MOLDURAS } = require('../utils/natal');
const { comandoExiste, rodarBinarioSeguro } = require('../utils/mediaEngine');

const CUSTOM_MEDIA_DIR = path.join(__dirname, '..', 'assets', 'grupos_custom');
if (!fs.existsSync(CUSTOM_MEDIA_DIR)) fs.mkdirSync(CUSTOM_MEDIA_DIR, { recursive: true });

const ALL_PERSONALIZAR_COMMANDS = [
  'setnomebot', 'setsubtitulo', 'setdono', 'setprefixo',
  'setfotomenugrupo', 'setaudiomenugrupo', 'setmoldura', 'setemoji',
  'setbemvindo', 'setdespedida', 'verpersonalizacao', 'resetpersonalizacao'
];

function desembrulhar(raw) {
  let m = raw;
  if (!m) return null;
  if (m.ephemeralMessage?.message) m = m.ephemeralMessage.message;
  if (m.viewOnceMessage?.message) m = m.viewOnceMessage.message;
  if (m.viewOnceMessageV2?.message) m = m.viewOnceMessageV2.message;
  return m;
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

function soNumPers(jid) {
  return String(jid || '').split('@')[0].split(':')[0].replace(/\D/g, '');
}

async function verificarAdmin(sock, from, sender, msg) {
  if (!from.endsWith('@g.us')) return true; // No privado, o dono pode testar livremente
  if (msg.key?.fromMe) return true;
  try {
    const meta = await sock.groupMetadata(from);
    const sNum = soNumPers(sender);
    const sPn = soNumPers(msg.key?.participantPn || '');
    return (meta?.participants || []).some(p => {
      if (p.admin !== 'admin' && p.admin !== 'superadmin') return false;
      const ids = [p.id, p.lid, p.phoneNumber].filter(Boolean);
      if (ids.includes(sender)) return true;
      const nums = ids.map(soNumPers).filter(Boolean);
      return (sNum && nums.includes(sNum)) || (sPn && nums.includes(sPn));
    });
  } catch {
    return false;
  }
}

async function handlePersonalizar(cmd, ctx) {
  const { sock, from, msg, sender, args } = ctx;
  if (!ALL_PERSONALIZAR_COMMANDS.includes(cmd)) return false;

  const textoArg = args.join(' ').trim();
  const safeJid = from.replace(/[^a-zA-Z0-9]/g, '_');

  if (cmd === 'verpersonalizacao') {
    const { pers } = getGroupSettings(from);
    await sock.sendMessage(from, {
      text: decorarNatal(
        'Personalização do Grupo',
        `◈ *Nome do Bot:* ${pers.nomeBot}\n` +
        `◈ *Subtítulo:* ${pers.subtitulo}\n` +
        `◈ *Dono/Responsável:* ${pers.dono}\n` +
        `◈ *Prefixo:* \`${pers.prefixo}\`\n` +
        `◈ *Moldura/Tema:* ${pers.moldura}\n` +
        `◈ *Emoji de Reação:* ${pers.emojiPadrao || 'Automático por categoria'}\n` +
        `◈ *Capa do Menu:* ${pers.fotoMenuPath ? 'Personalizada ✓' : 'Padrão (Luka)'}\n` +
        `◈ *Áudio do Menu:* ${pers.audioMenuPath ? 'Personalizado ✓' : 'Padrão (Viperion)'}\n` +
        `◈ *Boas-Vindas:* ${pers.bemvindoMsg}\n` +
        `◈ *Despedida:* ${pers.despedidaMsg}`
      )
    }, { quoted: msg });
    return true;
  }

  // Somente ADMs podem alterar!
  const ehAdmin = await verificarAdmin(sock, from, sender, msg);
  if (!ehAdmin) {
    await sock.sendMessage(from, {
      text: decorarNatal('Acesso Restrito · ADMs', '◈ Apenas *administradores do grupo* podem personalizar o bot por aqui!')
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'setnomebot') {
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal('Nome do Bot', 'Informe o novo nome! Ex: *!setnomebot LukaBot · Natal*') }, { quoted: msg });
      return true;
    }
    updateGroupSettings(from, 'pers', { nomeBot: textoArg.slice(0, 32) });
    await sock.sendMessage(from, { text: decorarNatal('Nome Atualizado!', `✦ Agora neste grupo eu me chamo *${textoArg.slice(0, 32)}*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setsubtitulo') {
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal('Subtítulo do Menu', 'Informe o subtítulo! Ex: *!setsubtitulo Melodia de Inverno*') }, { quoted: msg });
      return true;
    }
    updateGroupSettings(from, 'pers', { subtitulo: textoArg.slice(0, 50) });
    await sock.sendMessage(from, { text: decorarNatal('Subtítulo Salvo!', `✦ Novo subtítulo do menu: _${textoArg.slice(0, 50)}_`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setdono') {
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal('Dono no Menu', 'Informe o nome! Ex: *!setdono Coelred*') }, { quoted: msg });
      return true;
    }
    updateGroupSettings(from, 'pers', { dono: textoArg.slice(0, 28) });
    await sock.sendMessage(from, { text: decorarNatal('Dono Atualizado!', `✦ Responsável exibido no menu alterado para *${textoArg.slice(0, 28)}*.`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setprefixo') {
    const pref = (args[0] || '').trim().slice(0, 2);
    if (!pref) {
      await sock.sendMessage(from, { text: decorarNatal('Prefixo do Grupo', 'Escolha um símbolo! Ex: *!setprefixo .* ou *!setprefixo /* ou *!setprefixo !*') }, { quoted: msg });
      return true;
    }
    updateGroupSettings(from, 'pers', { prefixo: pref });
    await sock.sendMessage(from, { text: decorarNatal('Prefixo Alterado!', `✦ Novo prefixo neste grupo: \`${pref}\` (ex: *${pref}menu*)`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setmoldura') {
    const estilo = (args[0] || '').toLowerCase();
    const disponiveis = Object.keys(MOLDURAS);
    if (!disponiveis.includes(estilo)) {
      await sock.sendMessage(from, {
        text: decorarNatal('Estilos de Moldura', `Escolha um estilo:\n${disponiveis.map(x => `› *!setmoldura ${x}*`).join('\n')}`)
      }, { quoted: msg });
      return true;
    }
    updateGroupSettings(from, 'pers', { moldura: estilo });
    await sock.sendMessage(from, { text: decorarNatal('Moldura Aplicada!', `✦ Visual do grupo atualizado para o tema *${estilo}*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setemoji') {
    if (!textoArg || textoArg.toLowerCase() === 'auto' || textoArg.toLowerCase() === 'padrao') {
      updateGroupSettings(from, 'pers', { emojiPadrao: '' });
      await sock.sendMessage(from, { text: decorarNatal('Reação Automática', '✦ Reações restauradas para *emoji específico de cada categoria*!') }, { quoted: msg });
      return true;
    }
    const emoji = [...textoArg][0];
    updateGroupSettings(from, 'pers', { emojiPadrao: emoji });
    await sock.sendMessage(from, { text: decorarNatal('Emoji de Reação Salvo!', `✦ Agora reagirei com ${emoji} neste grupo! (Use *!setemoji auto* para voltar por categoria.)`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setbemvindo' || cmd === 'setdespedida') {
    if (!textoArg) {
      await sock.sendMessage(from, {
        text: decorarNatal(cmd === 'setbemvindo' ? 'Mensagem de Boas-Vindas' : 'Mensagem de Despedida', `Use \`{user}\` para marcar a pessoa e \`{grupo}\` para o nome do grupo!\n› Exemplo: *!${cmd} Bem-vindo(a) {user} ao {grupo}!*`)
      }, { quoted: msg });
      return true;
    }
    const campo = cmd === 'setbemvindo' ? 'bemvindoMsg' : 'despedidaMsg';
    updateGroupSettings(from, 'pers', { [campo]: textoArg.slice(0, 260) });
    await sock.sendMessage(from, { text: decorarNatal('Mensagem Salva!', `✦ Nova mensagem configurada:\n_${textoArg.slice(0, 260)}_`) }, { quoted: msg });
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
    await sock.sendMessage(from, { text: decorarNatal('Capa do Menu Atualizada!', '✦ A nova foto/GIF do *!menu* foi salva exclusivamente para este grupo!') }, { quoted: msg });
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
      try {
        await rodarBinarioSeguro('ffmpeg', ['-nostdin', '-y', '-i', tmpIn, '-vn', '-b:a', '128k', dest], 25000);
      } finally {
        try { fs.unlinkSync(tmpIn); } catch {}
      }
    } else {
      dest = path.join(CUSTOM_MEDIA_DIR, `audio_${safeJid}.${midia.ext}`);
      fs.writeFileSync(dest, midia.buffer);
    }
    // Remove cache antigo caso exista
    try { if (fs.existsSync(dest + '.cache.ogg')) fs.unlinkSync(dest + '.cache.ogg'); } catch {}
    updateGroupSettings(from, 'pers', { audioMenuPath: dest });
    await sock.sendMessage(from, { text: decorarNatal('Áudio do Menu Salvo!', '✦ O novo áudio do *!menu* para este grupo já está ativo!') }, { quoted: msg });
    return true;
  }

  if (cmd === 'resetpersonalizacao') {
    resetGroupPers(from);
    await sock.sendMessage(from, { text: decorarNatal('Personalização Resetada', '✦ Todas as personalizações deste grupo voltaram para o padrão do ViperBot!') }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = { handlePersonalizar, ALL_PERSONALIZAR_COMMANDS };
