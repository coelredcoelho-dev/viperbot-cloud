const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { getGroupSettings, updateGroupSettings } = require('../utils/groupConfig');
const { verificarAdmin } = require('./personalizar');
const { resolverNomeLimpo } = require('../utils/jidResolver');
const { decorarNatal, aplicarFonte } = require('../utils/natal');
const { garantirJpegValido } = require('../utils/mediaEngine');
const {
  CORES_BALAO_CHAT,
  resolverCorBalao,
  tentarAplicarTemaNativoWhatsApp,
  gerarCardPreviewTemaChat,
  salvarWallpaperChat
} = require('../utils/chatThemeV50');

const ALL_TEMA_CHAT_V50_COMMANDS = [
  'balao', 'corbalao', 'baloes', 'temachat', 'temagrupo', 'coresbalao', 'resettema',
  'wallpaper', 'wallpapers', 'salvarwallpaper', 'listawallpapers', 'papeldeparede', 'setwallpaper', 'wallpapergrupo', 'wallpaperchat', 'removerwallpaper',
  'temalivre'
];

function desembrulhar(raw) {
  let m = raw;
  if (!m) return null;
  if (m.ephemeralMessage?.message) m = m.ephemeralMessage.message;
  if (m.viewOnceMessage?.message) m = m.viewOnceMessage.message;
  if (m.viewOnceMessageV2?.message) m = m.viewOnceMessageV2.message;
  if (m.viewOnceMessageV2Extension?.message) m = m.viewOnceMessageV2Extension.message;
  return m;
}

async function extrairImagemAnexaOuCitada(msg) {
  const m = desembrulhar(msg.message);
  const qRaw = m?.extendedTextMessage?.contextInfo?.quotedMessage || m?.imageMessage?.contextInfo?.quotedMessage;
  const q = desembrulhar(qRaw);
  for (const f of [m, q].filter(Boolean)) {
    if (f.imageMessage) {
      const stream = await downloadContentFromMessage(f.imageMessage, 'image');
      let buf = Buffer.from([]);
      for await (const ch of stream) buf = Buffer.concat([buf, ch]);
      const valid = await garantirJpegValido(buf);
      return valid?.buffer || buf;
    }
  }
  return null;
}

async function handleTemaChatV50(cmd, ctx) {
  if (!ALL_TEMA_CHAT_V50_COMMANDS.includes(cmd)) return false;

  const { sock, from, msg, sender, pushName, args } = ctx;
  const ehGrupo = from.endsWith('@g.us');
  const textoArg = args.join(' ').trim();
  const { pers } = getGroupSettings(from);
  const pref = pers.prefixo || '!';
  const nomeSolic = resolverNomeLimpo(sender, pushName);


  // Controle opcional para ADMs (!temalivre on/off) — PADRÃO LIBERADO PARA TODOS OS MEMBROS!
  if (cmd === 'temalivre') {
    if (!ehGrupo) {
      await sock.sendMessage(from, { text: decorarNatal('🎨 Tema no Privado', 'No PV você já tem liberdade total para mudar o wallpaper e os balões!') }, { quoted: msg });
      return true;
    }
    const ehAdm = await verificarAdmin(sock, from, sender, msg);
    if (!ehAdm) {
      await sock.sendMessage(from, { text: decorarNatal('🔒 Somente ADMs', 'Apenas administradores podem ativar/desativar o modo livre de tema!') }, { quoted: msg });
      return true;
    }
    const a = textoArg.toLowerCase();
    const novoVal = a === 'off' || a === '0' || a === 'nao' ? false : true;
    updateGroupSettings(from, 'pers', { temaLivre: novoVal });
    await sock.sendMessage(from, {
      text: decorarNatal(
        novoVal ? '🎨 Tema Liberado para Todos!' : '🔒 Tema Restrito a ADMs',
        novoVal
          ? `✨ Agora *todos os membros* do grupo podem usar *${pref}balao <cor>* e *${pref}papeldeparede*!`
          : `🛡️ Apenas *ADMs* podem alterar o wallpaper e a cor dos balões agora.`
      )
    }, { quoted: msg });
    return true;
  }

  // Verifica permissão (em PV sempre liberado; em grupo liberado para TODOS os membros quando temaLivre !== false!)
  if (ehGrupo && pers.temaLivre === false) {
    const ehAdm = await verificarAdmin(sock, from, sender, msg);
    if (!ehAdm) {
      await sock.sendMessage(from, { text: decorarNatal('🔒 Tema Restrito', `Os ADMs restringiram a troca de tema neste grupo. (Liberar: *${pref}temalivre on*)`) }, { quoted: msg });
      return true;
    }
  }

  // ==================== 1. RESETAR TEMA / REMOVER WALLPAPER ====================
  if (cmd === 'resettema' || cmd === 'removerwallpaper') {
    const patch = cmd === 'removerwallpaper'
      ? { wallpaperChatPath: null }
      : { corBalaoChat: '', temaChatTec: '', wallpaperChatPath: null, temaCards: 'viper' };
    updateGroupSettings(from, 'pers', patch);
    await tentarAplicarTemaNativoWhatsApp(sock, from, { themeId: 'Default@Minimal' });
    await sock.sendMessage(from, {
      text: decorarNatal(
        cmd === 'removerwallpaper' ? '🖼️ Wallpaper Removido!' : '🎨 Tema da Conversa Resetado!',
        `✨ Visual restaurado para o padrão por *${nomeSolic}*!`
      )
    }, { quoted: msg });
    return true;
  }

  // ==================== 2A. GALERIA DE WALLPAPERS SALVOS (!salvarwallpaper / !listawallpapers) ====================
  if (cmd === 'listawallpapers') {
    const wDb = require('../utils/db').loadDB('wallpapers_salvos_v51', {});
    const chaves = Object.keys(wDb);
    const lista = chaves.length
      ? chaves.map(k => `┃ 🖼️ ✧ *${pref}wallpaper ${k}* _(salvo por ${wDb[k].autor})_`).join('\n')
      : `┃ 🫧 Nenhum wallpaper salvo ainda! Responda uma foto com *${pref}salvarwallpaper natal*!`;
    await sock.sendMessage(from, {
      text: `୨୧ 𓂃 ࣪˖ ִֶָ 🖼️ 🎄 ✨ ִֶָ ˖ ࣪ 𓂃 ୨୧\n\nꫂ᷼ ♱ᩙ ࡙ 🕯️⃞ *𝓖𝓪𝓵𝓮𝓻𝓲𝓪 𝓭𝓮 𝓦𝓪𝓵𝓵𝓹𝓪𝓹𝓮𝓻𝓼* !\n┏━────╯⌬╰────━┓\n${lista}\n┗━────╮⌬╭────━┛\n\n͝ ⏝ ‿ ︶ ᩥ 🐍 ᩥ ︶ ‿ ⏝ ͝`
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'salvarwallpaper') {
    const nomeWp = textoArg.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 20);
    const imgS = await extrairImagemAnexaOuCitada(msg);
    if (!nomeWp || !imgS) {
      await sock.sendMessage(from, { text: decorarNatal('🖼️ Salvar Wallpaper', `Envie ou responda uma foto com *${pref}salvarwallpaper <nome>*!\n› Ex: *${pref}salvarwallpaper luka* (depois qualquer um aplica com *${pref}wallpaper luka*!)`) }, { quoted: msg });
      return true;
    }
    const fp = salvarWallpaperChat(`preset_${nomeWp}`, imgS);
    const { loadDB, saveDB } = require('../utils/db');
    const wDb = loadDB('wallpapers_salvos_v51', {});
    wDb[nomeWp] = { path: fp, autor: nomeSolic, em: Date.now() };
    saveDB('wallpapers_salvos_v51', wDb);
    await sock.sendMessage(from, { text: decorarNatal('🖼️ Wallpaper Salvo na Galeria!', `✨ Salvo como *${nomeWp}*!\n› Aplique em qualquer grupo ou PV com *${pref}wallpaper ${nomeWp}*!`) }, { quoted: msg });
    return true;
  }

  // ==================== 2B. PAPEL DE PAREDE DO GRUPO / PV (!wallpaper / !wallpapers / !papeldeparede / !setwallpaper) ====================
  if (['wallpaper', 'wallpapers', 'papeldeparede', 'setwallpaper', 'wallpapergrupo', 'wallpaperchat'].includes(cmd)) {
    let imgBuf = await extrairImagemAnexaOuCitada(msg);
    if (!imgBuf && textoArg) {
      const kWp = textoArg.toLowerCase().replace(/[^a-z0-9_-]/g, '');
      const wDb = require('../utils/db').loadDB('wallpapers_salvos_v51', {});
      const hitWp = wDb[kWp];
      if (hitWp?.path && require('fs').existsSync(hitWp.path)) {
        imgBuf = require('fs').readFileSync(hitWp.path);
      }
    }
    if (!imgBuf) {
      await sock.sendMessage(from, {
        text:
          `୨୧ 𓂃 ࣪˖ ִֶָ 🖼️ 🎀 ✨ ִֶָ ˖ ࣪ 𓂃 ୨୧\n\n` +
          `ꫂ᷼ ♱ᩙ ࡙ 🕯️⃞ *${aplicarFonte('Papel de Parede do Chat', 'boldScript')}* !\n` +
          `ꐎꐎ ☾ ︵͡⌒ ﹗ ✧ Envie ou *responda uma foto* com *${pref}wallpaper* (ou *${pref}wallpaper <nome_salvo>* · salvar: *${pref}salvarwallpaper <nome>* · ver galeria: *${pref}listawallpapers*)!\n` +
          `ꐎꐎ ☾ ︵͡⌒ ﹗ ⊹ Funciona em *grupos e privado* — liberado para *todos os membros*!\n` +
          `ꐎꐎ ☾ ︵͡⌒ ﹗ ✧ Remover: *${pref}removerwallpaper*\n\n` +
          `͝ ⏝ ‿ ︶ ᩥ 🐍 ᩥ ︶ ‿ ⏝ ͝`
      }, { quoted: msg });
      return true;
    }

    const wpPath = salvarWallpaperChat(from, imgBuf);
    updateGroupSettings(from, 'pers', { wallpaperChatPath: wpPath });
    const resWa = await tentarAplicarTemaNativoWhatsApp(sock, from, { wallpaperBuf: imgBuf, themeId: pers.temaChatTec || 'Default@Minimal' });

    const corAtual = resolverCorBalao(pers.corBalaoChat || 'viperion');
    const card = await gerarCardPreviewTemaChat({
      titulo: 'PAPEL DE PAREDE ATUALIZADO!',
      corObj: corAtual,
      wallpaperBuf: imgBuf,
      autorNome: nomeSolic,
      ehGrupo
    });

    const notaWa = resWa.nativoAplicado
      ? `✨ *Tema nativo enviado ao WhatsApp!* Se ainda mostrar o fundo antigo, feche e abra a conversa.`
      : `✨ *Wallpaper salvo e aplicado nos cards e citações deste ${ehGrupo ? 'grupo' : 'chat'}!* _(Se o seu WhatsApp não atualizar o fundo da tela automaticamente, toque nos 3 pontinhos > Tema da conversa e use a imagem acima!)_`;

    const cap =
      `୨୧ 𓂃 ࣪˖ ִֶָ 🖼️ 🎄 ✨ ִֶָ ˖ ࣪ 𓂃 ୨୧\n\n` +
      `ꫂ᷼ ♱ᩙ ࡙ 🕯️⃞ *𝓟𝓪𝓹𝓮𝓵 𝓭𝓮 𝓟𝓪𝓻𝓮𝓭𝓮 𝓐𝓽𝓾𝓪𝓵𝓲𝔃𝓪𝓭𝓸* !\n` +
      `ꐎꐎ ☾ ︵͡⌒ ﹗ ✧ *Alterado por:* ${nomeSolic}\n` +
      `ꐎꐎ ☾ ︵͡⌒ ﹗ ⊹ ${notaWa}\n\n` +
      `͝ ⏝ ‿ ︶ ᩥ 🐍 ᩥ ︶ ‿ ⏝ ͝`;

    await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }

  // ==================== 3. COR DOS BALÕES / TEMA DA CONVERSA (!balao <cor> / !corbalao / !temachat) ====================
  if (!textoArg || /^(lista|cores|ajuda|help|menu)$/i.test(textoArg)) {
    const nomesUnicos = ['roxo', 'azul', 'rosa', 'vermelho', 'vinho', 'verde', 'turquesa', 'ciano', 'oceano', 'laranja', 'amarelo', 'ouro', 'lavanda', 'coral', 'sakura', 'floresta', 'meianoite', 'preto', 'escuro', 'cinza', 'natal', 'viperion', 'padrao'];
    const listaFmt =
      `୨୧ 𓂃 ࣪˖ ִֶָ 🎨 🫧 ✨ ִֶָ ˖ ࣪ 𓂃 ୨୧\n\n` +
      `ꫂ᷼ ♱ᩙ ࡙ 🕯️⃞ *${aplicarFonte('Cor dos Balões & Tema', 'boldScript')}* !\n` +
      `ꐎꐎ ☾ ︵͡⌒ ﹗ ✧ *Liberado para todos os membros* no grupo e PV!\n\n` +
      `┏━────╯⌬╰────━┓\n` +
      `*┣━━「 🎨 𝑪𝒐𝒓𝒆𝒔 𝑫𝒊𝒔𝒑𝒐𝒏𝒊́𝒗𝒆𝒊𝒔 」*\n` +
      `┃\n` +
      `┃ 💜 ✧ ${pref}balao roxo  ·  💙 ${pref}balao azul\n` +
      `┃ 🩷 ⊹ ${pref}balao rosa  ·  ❤️ ${pref}balao vermelho\n` +
      `┃ 🍷 ✧ ${pref}balao vinho  ·  💚 ${pref}balao verde\n` +
      `┃ 🩵 ⊹ ${pref}balao turquesa  ·  🌊 ${pref}balao oceano\n` +
      `┃ 🧡 ✧ ${pref}balao laranja  ·  💛 ${pref}balao ouro\n` +
      `┃ 🖤 ⊹ ${pref}balao preto  ·  🎄 ${pref}balao natal\n` +
      `┃ 🌌 ✧ ${pref}balao meianoite  ·  🌸 ${pref}balao sakura\n` +
      `┃ 🏷️ ⊹ *Técnico:* ${pref}balao Default-Blue@Minimal\n` +
      `┃ 🖼️ ✧ *Wallpaper:* responda uma foto com *${pref}papeldeparede*\n` +
      `┗━────╮⌬╭────━┛\n\n` +
      `͝ ⏝ ‿ ︶ ᩥ 🐍 ᩥ ︶ ‿ ⏝ ͝\n` +
      `ꐎꐎ ☾ ︵͡⌒ ﹗ ⊹ _Cores extras: ${nomesUnicos.join(', ')}_`;
    await sock.sendMessage(from, { text: listaFmt }, { quoted: msg });
    return true;
  }

  const corObj = resolverCorBalao(textoArg);
  if (!corObj) {
    await sock.sendMessage(from, {
      text: decorarNatal('🎨 Cor Não Reconhecida', `Não encontrei a cor *"${textoArg}"*.\n› Digite *${pref}balao cores* para ver todas as cores ou use um código técnico (ex: \`Default-Blue@Minimal\`) ou HEX (\`#7c3aed\`).`)
    }, { quoted: msg });
    return true;
  }

  updateGroupSettings(from, 'pers', {
    corBalaoChat: corObj.chave === 'custom' ? corObj.nome : corObj.chave,
    temaChatTec: corObj.tec,
    corGrupo: corObj.acc,
    temaCards: corObj.temaCard || pers.temaCards
  });

  const resWa = await tentarAplicarTemaNativoWhatsApp(sock, from, { themeId: corObj.tec });
  let wpBuf = null;
  try {
    if (pers.wallpaperChatPath && require('fs').existsSync(pers.wallpaperChatPath)) {
      wpBuf = require('fs').readFileSync(pers.wallpaperChatPath);
    }
  } catch {}

  const card = await gerarCardPreviewTemaChat({
    titulo: 'COR DOS BALÕES ATUALIZADA!',
    corObj,
    wallpaperBuf: wpBuf,
    autorNome: nomeSolic,
    ehGrupo
  });

  const notaWa = resWa.nativoAplicado
    ? `✨ *Tema enviado ao WhatsApp (${corObj.tec})!* Se ainda mostrar a cor antiga, feche e abra a conversa.`
    : `✨ *Cor ${corObj.nome} (${corObj.tec}) salva e aplicada nos cards e citações deste ${ehGrupo ? 'grupo' : 'chat'}!* _(Obs: o WhatsApp só permite troca automática de cor para todos em contas/servidores habilitados pelo próprio WhatsApp — se o fundo não mudar na hora, feche e abra a conversa ou aplique a cor acima nos 3 pontinhos > Tema da conversa.)_`;

  const cap =
    `୨୧ 𓂃 ࣪˖ ִֶָ 🎨 🫧 ✨ ִֶָ ˖ ࣪ 𓂃 ୨୧\n\n` +
    `ꫂ᷼ ♱ᩙ ࡙ 🕯️⃞ *𝓒𝓸𝓻 𝓭𝓸𝓼 𝓑𝓪𝓵𝓸̃𝓮𝓼 𝓐𝓽𝓾𝓪𝓵𝓲𝔃𝓪𝓭𝓪* !\n` +
    `ꐎꐎ ☾ ︵͡⌒ ﹗ ✧ *Cor:* *${corObj.nome}* (\`${corObj.tec}\`)\n` +
    `ꐎꐎ ☾ ︵͡⌒ ﹗ ⊹ *Alterado por:* ${nomeSolic}\n` +
    `ꐎꐎ ☾ ︵͡⌒ ﹗ ✧ ${notaWa}\n\n` +
    `͝ ⏝ ‿ ︶ ᩥ 🐍 ᩥ ︶ ‿ ⏝ ͝`;

  await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
  return true;
}

module.exports = {
  handleTemaChatV50,
  ALL_TEMA_CHAT_V50_COMMANDS
};
