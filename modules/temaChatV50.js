const fs = require('fs');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { loadDB, saveDB } = require('../utils/db');
const { getGroupSettings, updateGroupSettings } = require('../utils/groupConfig');
const { verificarAdmin } = require('./personalizar');
const { resolverNomeLimpo, limparNumero } = require('../utils/jidResolver');
const { decorarNatal, aplicarFonte } = require('../utils/natal');
const { garantirJpegValido } = require('../utils/mediaEngine');
const { getPresetWallpaperViperSun } = require('../utils/vipersunBgs');
const {
  CORES_BALAO_CHAT,
  resolverCorBalao,
  aplicarTemaNativoWhatsApp,
  salvarWallpaperChat,
  ativarModoCapturaTema,
  reproduzirTemaCapturado,
  listarTemasCapturados
} = require('../utils/chatThemeV50');

const ALL_TEMA_CHAT_V50_COMMANDS = [
  'balao', 'corbalao', 'baloes', 'temachat', 'temagrupo', 'coresbalao', 'resettema',
  'wallpaper', 'wallpapers', 'salvarwallpaper', 'listawallpapers',
  'papeldeparede', 'setwallpaper', 'wallpapergrupo', 'wallpaperchat', 'removerwallpaper',
  'temalivre', 'capturartema', 'temascapturados'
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
      let lastErr = null;
      for (let t = 0; t < 2; t++) {
        try {
          const stream = await downloadContentFromMessage(f.imageMessage, 'image');
          let buf = Buffer.from([]);
          for await (const ch of stream) buf = Buffer.concat([buf, ch]);
          if (buf.length > 200) {
            const valid = await garantirJpegValido(buf);
            return valid?.buffer || buf;
          }
        } catch (e) {
          lastErr = e;
          await new Promise(r => setTimeout(r, 350));
        }
      }
      if (lastErr) throw lastErr;
    }
  }
  return null;
}

async function checarBotEhAdminGrupo(sock, from) {
  if (!from || !from.endsWith('@g.us')) return true;
  try {
    const meta = await sock.groupMetadata(from);
    const botPhone = limparNumero(sock.user?.id || process.env.NUMERO || '');
    const botLid = limparNumero(sock.user?.lid || '');
    return (meta?.participants || []).some(p => {
      if (!p.admin) return false;
      const pid = limparNumero(p.id);
      const ppn = limparNumero(p.phoneNumber || '');
      return (botPhone && (pid === botPhone || ppn === botPhone)) || (botLid && pid === botLid);
    });
  } catch {
    return true;
  }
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
      await sock.sendMessage(from, { text: decorarNatal('🎨 Tema no Privado', 'No privado você já tem liberdade total para mudar o wallpaper e os balões!') }, { quoted: msg });
      return true;
    }
    const ehAdm = await verificarAdmin(sock, from, sender, msg);
    if (!ehAdm) {
      await sock.sendMessage(from, { text: decorarNatal('🔒 Somente ADMs', 'Apenas administradores podem ativar/desativar o modo livre de tema!') }, { quoted: msg });
      return true;
    }
    const a = textoArg.toLowerCase();
    const novoVal = !(a === 'off' || a === '0' || a === 'nao');
    updateGroupSettings(from, 'pers', { temaLivre: novoVal });
    await sock.sendMessage(from, {
      text: decorarNatal(
        novoVal ? '🎨 Tema Liberado para Todos!' : '🔒 Tema Restrito a ADMs',
        novoVal
          ? `✨ Agora *todos os membros* do grupo podem usar *${pref}balao <cor>* e *${pref}wallpaper*!`
          : `🛡️ Apenas *ADMs* podem alterar o wallpaper e a cor dos balões agora.`
      )
    }, { quoted: msg });
    return true;
  }

  if (ehGrupo && pers.temaLivre === false) {
    const ehAdm = await verificarAdmin(sock, from, sender, msg);
    if (!ehAdm) {
      await sock.sendMessage(from, { text: decorarNatal('🔒 Tema Restrito', `Os ADMs restringiram a troca de tema neste grupo. (Liberar: *${pref}temalivre on*)`) }, { quoted: msg });
      return true;
    }
  }

  // ==================== 0B. MODO CAPTURA REAL DE TEMA DO WHATSAPP (!capturartema / !temascapturados) ====================
  if (cmd === 'temascapturados') {
    const lista = listarTemasCapturados();
    const linhas = lista.length
      ? lista.map(t => `┃ 🎨 ✧ *${pref}balao ${t.nome}* ${t.colorSchemeId ? `(\`${t.colorSchemeId}\`)` : ''}`).join('\n')
      : `┃ 🫧 Nenhum tema capturado ainda!\n┃ 💡 Use *${pref}capturartema roxo* e mude o tema para *Todos* no celular!`;
    await sock.sendMessage(from, {
      text: `୨୧ 𓂃 ࣪˖ ִֶָ 🎨 🫧 ✨ ִֶָ ˖ ࣪ 𓂃 ୨୧\n\nꫂ᷼ ♱ᩙ ࡙ 🕯️⃞ *𝓣𝓮𝓶𝓪𝓼 𝓝𝓪𝓽𝓲𝓿𝓸𝓼 𝓒𝓪𝓹𝓽𝓾𝓻𝓪𝓭𝓸𝓼* !\n┏━────╯⌬╰────━┓\n${linhas}\n┗━────╮⌬╭────━┛`
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'capturartema') {
    const nm = ativarModoCapturaTema(from, textoArg || 'padrao');
    if (!nm) {
      await sock.sendMessage(from, { text: decorarNatal('🎨 Capturar Tema Real', `Digite o nome que quer salvar!\n› Ex: *${pref}capturartema roxo* (depois mude o tema do grupo no seu celular na opção *Todos* em até 3 minutos — o bot captura o pacote exato do WhatsApp e passa a aplicar sempre que digitarem *${pref}balao roxo*!)`) }, { quoted: msg });
      return true;
    }
    await sock.sendMessage(from, {
      text: `🎨 *MODO CAPTURA ATIVADO POR 3 MINUTOS!*\n\n1️⃣ Toque nos *3 pontinhos > Tema da conversa* neste chat.\n2️⃣ Escolha a cor ou papel de parede que quiser e toque em *Definir tema → Todos*.\n3️⃣ O ViperBot vai capturar o pacote oficial do WhatsApp automaticamente e salvar como *${nm}* no Supabase!\n\n› Depois qualquer membro pode aplicar com *${pref}balao ${nm}* ou *${pref}wallpaper ${nm}*!`
    }, { quoted: msg });
    return true;
  }

  // ==================== 1. RESETAR TEMA / REMOVER WALLPAPER ====================
  if (cmd === 'resettema' || cmd === 'removerwallpaper') {
    const ehResetTudo = cmd === 'resettema';
    updateGroupSettings(from, 'pers', ehResetTudo
      ? { corBalaoChat: '', temaChatTec: '', wallpaperChatPath: null, temaCards: 'viper' }
      : { wallpaperChatPath: null }
    );
    const resWa = await aplicarTemaNativoWhatsApp(sock, from, ehResetTudo
      ? { clearTheme: true }
      : { colorSchemeId: pers.temaChatTec || 'Default@Minimal', defaultWallpaper: true }
    );
    await sock.sendMessage(from, {
      text:
        `${ehResetTudo ? '🎨 *TEMA DA CONVERSA RESETADO!*' : '🖼️ *PAPEL DE PAREDE REMOVIDO!*'}\n\n` +
        `O visual padrão foi restaurado${ehGrupo ? ' no grupo' : ' na conversa'}.\n` +
        (resWa.ok ? `_Se o seu WhatsApp ainda mostrar o visual antigo, feche e abra a conversa._` : `⚠️ _Aviso: ${resWa.motivo}_`)
    }, { quoted: msg });
    return true;
  }

  // ==================== 2. GALERIA DE WALLPAPERS SALVOS (!salvarwallpaper / !listawallpapers) ====================
  if (cmd === 'listawallpapers') {
    const wDb = loadDB('wallpapers_salvos_v51', {});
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
    const imgS = await extrairImagemAnexaOuCitada(msg).catch(() => null);
    if (!nomeWp || !imgS) {
      await sock.sendMessage(from, { text: decorarNatal('🖼️ Salvar Wallpaper', `Envie ou responda uma foto com *${pref}salvarwallpaper <nome>*!\n› Ex: *${pref}salvarwallpaper luka* (depois aplique com *${pref}wallpaper luka*!)`) }, { quoted: msg });
      return true;
    }
    const fp = salvarWallpaperChat(`preset_${nomeWp}`, imgS);
    const wDb = loadDB('wallpapers_salvos_v51', {});
    wDb[nomeWp] = { path: fp, autor: nomeSolic, em: Date.now() };
    saveDB('wallpapers_salvos_v51', wDb);
    await sock.sendMessage(from, { text: decorarNatal('🖼️ Wallpaper Salvo na Galeria!', `✨ Salvo como *${nomeWp}*!\n› Aplique em qualquer grupo ou PV com *${pref}wallpaper ${nomeWp}*!`) }, { quoted: msg });
    return true;
  }

  // ==================== 3. PAPEL DE PAREDE DO GRUPO / PV (!wallpaper / !wallpapers / !papeldeparede / !setwallpaper) ====================
  if (['wallpaper', 'wallpapers', 'papeldeparede', 'setwallpaper', 'wallpapergrupo', 'wallpaperchat'].includes(cmd)) {
    let imgBuf = await extrairImagemAnexaOuCitada(msg).catch(() => null);
    let solidCor = null;
    let fonteDesc = 'imagem enviada';

    if (!imgBuf && textoArg) {
      const kWp = textoArg.toLowerCase().replace(/[^a-z0-9_-]/g, '');
      const wDb = loadDB('wallpapers_salvos_v51', {});
      const hitWp = wDb[kWp];
      if (hitWp?.path && fs.existsSync(hitWp.path)) {
        imgBuf = fs.readFileSync(hitWp.path);
        fonteDesc = `preset salvo "${kWp}"`;
      } else {
        // Permite também aplicar cor sólida de fundo: ex !wallpaper preto / !wallpaper roxo / !wallpaper #112233
        const corSol = resolverCorBalao(textoArg);
        if (corSol) {
          solidCor = corSol;
          fonteDesc = `cor sólida ${corSol.nome}`;
        }
      }
    }

    if (!imgBuf && !solidCor) {
      await sock.sendMessage(from, {
        text:
          `🖼️ *MUDAR PAPEL DE PAREDE ${ehGrupo ? 'DO GRUPO' : 'DO CHAT'}*\n\n` +
          `▸ *Com foto:* envie ou responda uma imagem com *${pref}wallpaper*\n` +
          `▸ *Com foto salva:* *${pref}wallpaper <nome>* _(salve com *${pref}salvarwallpaper <nome>* · veja com *${pref}listawallpapers*)_\n` +
          `▸ *Cor sólida:* *${pref}wallpaper roxo* ou *${pref}wallpaper preto*\n` +
          `▸ *Remover:* *${pref}removerwallpaper*`
      }, { quoted: msg });
      return true;
    }

    await sock.sendMessage(from, { react: { text: '🖼️', key: msg.key } }).catch(() => {});
    const botEhAdm = await checarBotEhAdminGrupo(sock, from);

    let resWa;
    if (imgBuf) {
      const wpPath = salvarWallpaperChat(from, imgBuf);
      updateGroupSettings(from, 'pers', { wallpaperChatPath: wpPath });
      resWa = await aplicarTemaNativoWhatsApp(sock, from, {
        wallpaperBuf: imgBuf,
        colorSchemeId: pers.temaChatTec || undefined
      });
    } else {
      updateGroupSettings(from, 'pers', { wallpaperChatPath: null });
      resWa = await aplicarTemaNativoWhatsApp(sock, from, {
        solidColorLightArgb: solidCor.argbLight,
        solidColorDarkArgb: solidCor.argbDark,
        isDoodleEnabled: false
      });
    }

    const avisoAdm = (ehGrupo && !botEhAdm)
      ? `\n\n⚠️ _Nota: o bot não está como ADM neste grupo — se o fundo não mudar para todos os membros, dê ADM ao bot e repita o comando!_`
      : '';

    const textoResp = resWa.ok
      ? `🖼️ *PAPEL DE PAREDE ATUALIZADO!*\n\nA ${fonteDesc} foi aplicada como papel de parede${ehGrupo ? ' do grupo' : ' da conversa'}.\n\n_Se o seu WhatsApp ainda mostrar o fundo antigo, feche e abra a conversa._${avisoAdm}`
      : `⚠️ *Não foi possível enviar o papel de parede ao WhatsApp agora.*\n▸ Detalhe: \`${resWa.motivo}\`${avisoAdm}`;

    await sock.sendMessage(from, { text: textoResp }, { quoted: msg });
    return true;
  }

  // ==================== 4. COR DOS BALÕES (!balao <cor> / !corbalao / !temachat) ====================
  if (!textoArg || /^(lista|cores|ajuda|help|menu)$/i.test(textoArg)) {
    const listaFmt =
      `୨୧ 𓂃 ࣪˖ ִֶָ 🫧 🎨 ✨ ִֶָ ˖ ࣪ 𓂃 ୨୧\n\n` +
      `ꫂ᷼ ♱ᩙ ࡙ 🕯️⃞ *${aplicarFonte('Cor dos Balões do Chat', 'boldScript')}* !\n` +
      `ꐎꐎ ☾ ︵͡⌒ ﹗ ✧ Liberado para *todos os membros* no grupo e PV!\n\n` +
      `┏━────╯⌬╰────━┓\n` +
      `*┣━━「 🎨 𝑪𝒐𝒓𝒆𝒔 𝑫𝒊𝒔𝒑𝒐𝒏𝒊́𝒗𝒆𝒊𝒔 」*\n` +
      `┃\n` +
      `┃ 💜 ✧ ${pref}balao roxo  ·  💙 ${pref}balao azul\n` +
      `┃ 🩷 ⊹ ${pref}balao rosa  ·  ❤️ ${pref}balao vermelho\n` +
      `┃ 🍷 ✧ ${pref}balao vinho  ·  💚 ${pref}balao verde\n` +
      `┃ 🩵 ⊹ ${pref}balao turquesa  ·  💎 ${pref}balao esmeralda\n` +
      `┃ 🌊 ✧ ${pref}balao oceano  ·  🌌 ${pref}balao azulreal\n` +
      `┃ 🔮 ⊹ ${pref}balao lilas  ·  🌸 ${pref}balao sakura\n` +
      `┃ 🖤 ✧ ${pref}balao preto  ·  🎄 ${pref}balao natal\n` +
      `┃ 🔄 ⊹ ${pref}resettema  _(voltar ao padrão)_\n` +
      `┗━────╮⌬╭────━┛\n\n` +
      `💡 _Também aceita o nome técnico da cor, ex:_ \`${pref}balao Default-Blue@Minimal\`\n` +
      `🖼️ _Para mudar o papel de parede, responda uma foto com_ *${pref}wallpaper*!`;
    await sock.sendMessage(from, { text: listaFmt }, { quoted: msg });
    return true;
  }

  // Se existir um tema nativo capturado com esse nome (via !capturartema), reproduz o pacote oficial exato!
  const replayRes = await reproduzirTemaCapturado(sock, from, textoArg);
  if (replayRes.ok) {
    await sock.sendMessage(from, { react: { text: '🫧', key: msg.key } }).catch(() => {});
    await sock.sendMessage(from, {
      text: `🫧 *TEMA NATIVO APLICADO!*

O tema capturado *${replayRes.nome}* foi reaplicado no chat${ehGrupo ? ' do grupo' : ''}.

_Se ainda mostrar o antigo, feche e abra a conversa._`
    }, { quoted: msg });
    return true;
  }

  const corObj = resolverCorBalao(textoArg);
  if (!corObj) {
    await sock.sendMessage(from, {
      text: decorarNatal('🎨 Cor Não Encontrada', `Não encontrei a cor *"${textoArg}"*.\n› Digite *${pref}balao* para ver todas as cores ou use o nome técnico (ex: \`${pref}balao Default-Blue@Minimal\`).`)
    }, { quoted: msg });
    return true;
  }

  await sock.sendMessage(from, { react: { text: '🫧', key: msg.key } }).catch(() => {});
  const botEhAdm = await checarBotEhAdminGrupo(sock, from);

  updateGroupSettings(from, 'pers', {
    corBalaoChat: corObj.chave === 'custom' ? corObj.nome : corObj.chave,
    temaChatTec: corObj.tec,
    corGrupo: corObj.acc,
    temaCards: corObj.temaCard || pers.temaCards
  });

  const resWa = await aplicarTemaNativoWhatsApp(sock, from, corObj.preferSolid
    ? { solidColorLightArgb: corObj.argbLight, solidColorDarkArgb: corObj.argbDark, isDoodleEnabled: true }
    : { colorSchemeId: corObj.tec }
  );

  const avisoAdm = (ehGrupo && !botEhAdm)
    ? `\n\n⚠️ _Nota: o bot não está como ADM neste grupo — se a cor não mudar para todos os membros, dê ADM ao bot e tente novamente!_`
    : '';

  const textoResp = resWa.ok
    ? `🫧 *COR DOS BALÕES ATUALIZADA!*\n\nA cor *${corObj.nome}* (\`${corObj.tec}\`) foi aplicada no chat${ehGrupo ? ' do grupo' : ''}.\n\n_Se o seu WhatsApp ainda mostrar a cor antiga, feche e abra a conversa._${avisoAdm}`
    : `⚠️ *Não foi possível enviar o tema de balão ao WhatsApp agora.*\n▸ Detalhe: \`${resWa.motivo}\`${avisoAdm}`;

  await sock.sendMessage(from, { text: textoResp }, { quoted: msg });
  return true;
}

module.exports = {
  handleTemaChatV50,
  ALL_TEMA_CHAT_V50_COMMANDS
};
