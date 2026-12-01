const fs = require('fs');
const path = require('path');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, aplicarFonte } = require('../utils/natal');
const { gerarCardLevel, TEMAS_PERFIL } = require('../utils/graphics');
const { enviarInterativo, botaoRapido } = require('../utils/interactive');

const PERFIL_MEDIA_DIR = path.join(__dirname, '..', 'assets', 'perfis_custom');
if (!fs.existsSync(PERFIL_MEDIA_DIR)) fs.mkdirSync(PERFIL_MEDIA_DIR, { recursive: true });

const MOLDURAS_PERFIL = ['dourada', 'dupla', 'neon', 'coroa', 'diamante', 'borboleta', 'sakura', 'galaxia'];

const CORES_PERFIL = {
  turquesa: '#48f5c7', esmeralda: '#10b981', dourado: '#ffd700', roxo: '#c084fc',
  rosa: '#f472b6', vermelho: '#ef4444', azul: '#38bdf8', laranja: '#fb923c',
  branco: '#f8fafc', ciano: '#22d3ee', lilas: '#d8b4fe', menta: '#6ee7b7'
};

const ALL_PERFIL_CUSTOM_COMMANDS = [
  'meuperfilcustom', 'perfilcard', 'verperfil', 'previewperfil',
  'setnick', 'setbio', 'setbanner', 'removerbanner', 'setavatar', 'removeravatar',
  'setcorperfil', 'settemaperfil', 'temasperfil', 'setmolduraperfil', 'moldurasperfil',
  'settituloperfil', 'setbadges', 'setpronome', 'setsigno', 'setaniversario',
  'setmusicaperfil', 'setfraseperfil', 'setstatusperfil', 'copiarlayout', 'resetperfil', 'ajudaperfil'
];

function normJid(jid) {
  const s = String(jid || '').trim();
  if (!s) return '';
  const [u, d] = s.split('@');
  const b = (u || '').split(':')[0];
  return d ? `${b}@${d}` : b;
}

function desembrulhar(raw) {
  let m = raw;
  if (!m) return null;
  if (m.ephemeralMessage?.message) m = m.ephemeralMessage.message;
  if (m.viewOnceMessage?.message) m = m.viewOnceMessage.message;
  if (m.viewOnceMessageV2?.message) m = m.viewOnceMessageV2.message;
  return m;
}

async function baixarFotoMsg(msg) {
  const m = desembrulhar(msg.message);
  const quoted = desembrulhar(m?.extendedTextMessage?.contextInfo?.quotedMessage);
  for (const f of [m, quoted].filter(Boolean)) {
    if (f.imageMessage) {
      const stream = await downloadContentFromMessage(f.imageMessage, 'image');
      let buf = Buffer.from([]);
      for await (const c of stream) buf = Buffer.concat([buf, c]);
      return buf;
    }
  }
  return null;
}

function getPerfilUsuario(db, jid) {
  const k = normJid(jid);
  if (!db[k]) {
    db[k] = {
      nick: '', bio: '', titulo: '', tema: 'viper', cor: '', moldura: 'dourada',
      badges: '✦ 🐍 ∞', pronome: '', signo: '', aniversario: '', musica: '',
      frase: '', bannerPath: null, avatarPath: null
    };
  }
  return { k, p: db[k] };
}

async function renderizarCardPerfil(sock, from, alvoJid, pushName) {
  const dbAll = loadDB('level_por_grupo', {});
  const g = dbAll[from] || {};
  const ordenados = Object.values(g).sort((a, b) => b.msgs - a.msgs || b.level - a.level);
  const k = normJid(alvoJid);
  const u = g[k] || g[alvoJid] || { id: k, nome: pushName, msgs: 1, xp: 10, level: 1 };
  const pos = Math.max(1, ordenados.findIndex(x => normJid(x.id) === k) + 1);

  const pDb = loadDB('perfil_custom', {});
  const custom = pDb[k] || pDb[alvoJid] || null;
  let avatarUrl = null;
  try { avatarUrl = await sock.profilePictureUrl(alvoJid, 'image'); } catch {}

  const idDb = loadDB('identidades_por_grupo', {});
  const identG = idDb[from]?.[alvoJid] || idDb[from]?.[k] || null;
  const vincDb = loadDB('kwami_vinculos_v20', {});
  const vincSt = vincDb[from]?.[k] || vincDb[from]?.[alvoJid] || null;
  const card = await gerarCardLevel({
    nome: u.nome || pushName,
    avatarUrl,
    level: u.level || 1,
    xp: u.xp || 0,
    xpProx: (u.level || 1) * 120 + 80,
    posicao: pos,
    msgs: u.msgs || 1,
    titulo: custom?.titulo || 'Guardião Ressonado',
    custom,
    extraInfo: {
      miraculous: identG?.miraculous || '',
      kwami: identG?.kwamiNome || '',
      vinculo: typeof vincSt?.vinculo === 'number' ? vincSt.vinculo : null
    }
  });
  return { card, u, pos, custom };
}

async function handlePerfilCustom(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_PERFIL_CUSTOM_COMMANDS.includes(cmd)) return false;

  const textoArg = args.join(' ').trim();
  const db = loadDB('perfil_custom', {});
  const { k, p } = getPerfilUsuario(db, sender);
  const safeId = k.replace(/[^a-zA-Z0-9]/g, '_');

  if (cmd === 'ajudaperfil') {
    await sock.sendMessage(from, {
      text: decorarNatal(
        'Personalizar Perfil · Guia Especial',
        `✦ *Monte seu card VIP exclusivo do ViperBot!*\n\n` +
        `◈ *!setnick <nome>* — Muda seu nick no card\n` +
        `◈ *!setbio <frase>* — Escreve sua bio\n` +
        `◈ *!setbanner* (responda foto) — Coloca imagem de fundo\n` +
        `◈ *!setavatar* (responda foto) — Troca a foto do perfil no card\n` +
        `◈ *!settemaperfil <tema>* — 12 temas prontos (*!temasperfil*)\n` +
        `◈ *!setcorperfil <cor/#hex>* — Cor do destaque e barras\n` +
        `◈ *!setmolduraperfil <estilo>* — dourada, dupla, neon, coroa\n` +
        `◈ *!settituloperfil <título>* — Subtítulo VIP no topo\n` +
        `◈ *!setbadges <emojis>* — Insígnias no canto superior\n` +
        `◈ *!setpronome* · *!setsigno* · *!setaniversario* · *!setmusicaperfil*\n\n` +
        `› Veja o resultado na hora com *!perfil* ou *!perfilcard*!`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'temasperfil') {
    const lista = Object.keys(TEMAS_PERFIL).map(t => `✦ *!settemaperfil ${t}*`).join('\n');
    await sock.sendMessage(from, { text: decorarNatal('Temas de Perfil (12)', lista) }, { quoted: msg });
    return true;
  }

  if (cmd === 'moldurasperfil') {
    const lista = MOLDURAS_PERFIL.map(m => `✦ *!setmolduraperfil ${m}*`).join('\n');
    await sock.sendMessage(from, { text: decorarNatal('Molduras de Avatar', lista) }, { quoted: msg });
    return true;
  }

  if (['meuperfilcustom', 'perfilcard', 'verperfil', 'previewperfil'].includes(cmd)) {
    const m = desembrulhar(msg.message);
    const alvoJid = m?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
      || m?.extendedTextMessage?.contextInfo?.participant
      || sender;
    const { card, u, pos, custom } = await renderizarCardPerfil(sock, from, alvoJid, alvoJid === sender ? pushName : alvoJid.split('@')[0]);
    const resumo =
      `✦ *Membro:* @${alvoJid.split('@')[0]}\n` +
      `◈ *Nick:* ${custom?.nick || u.nome || 'Padrão'}  │  *Tema:* ${custom?.tema || 'viper'}\n` +
      `◈ *Moldura:* ${custom?.moldura || 'dourada'}  │  *Banner:* ${custom?.bannerPath ? 'Personalizado ✓' : 'Gradiente'}\n` +
      `◈ *Rank no Grupo:* #${pos}  │  *Nível:* ${u.level || 1} (${u.msgs || 1} msgs)` +
      (custom?.frase ? `\n\n«♪ _"${custom.frase}"_ ♪»` : '');

    if (card) {
      await sock.sendMessage(from, { image: card, caption: decorarNatal('Card de Perfil VIP', resumo), mentions: [alvoJid] }, { quoted: msg });
    } else {
      await sock.sendMessage(from, { text: decorarNatal('Card de Perfil VIP', resumo), mentions: [alvoJid] }, { quoted: msg });
    }
    return true;
  }

  if (cmd === 'setbanner') {
    const buf = await baixarFotoMsg(msg);
    if (!buf) {
      await sock.sendMessage(from, { text: decorarNatal('Banner do Perfil', '◈ Envie ou *responda uma foto* com *!setbanner* para definir seu fundo personalizado!') }, { quoted: msg });
      return true;
    }
    const dest = path.join(PERFIL_MEDIA_DIR, `banner_${safeId}.jpg`);
    fs.writeFileSync(dest, buf);
    p.bannerPath = dest;
    saveDB('perfil_custom', db);
    const { card } = await renderizarCardPerfil(sock, from, sender, pushName);
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('Banner Aplicado!', '✦ Seu novo banner já está ativo no *!perfil*!') } : { text: decorarNatal('Banner Aplicado!', '✦ Banner salvo! Use *!perfil* para ver.') }, { quoted: msg });
    return true;
  }

  if (cmd === 'removerbanner') {
    p.bannerPath = null;
    saveDB('perfil_custom', db);
    await sock.sendMessage(from, { text: decorarNatal('Banner Removido', '◈ Seu perfil voltou ao fundo gradiente do tema escolhido!') }, { quoted: msg });
    return true;
  }

  if (cmd === 'setavatar') {
    const buf = await baixarFotoMsg(msg);
    if (!buf) {
      await sock.sendMessage(from, { text: decorarNatal('Avatar do Perfil', '◈ Envie ou *responda uma foto* com *!setavatar* para colocar a foto do seu personagem no card!') }, { quoted: msg });
      return true;
    }
    const dest = path.join(PERFIL_MEDIA_DIR, `avatar_${safeId}.jpg`);
    fs.writeFileSync(dest, buf);
    p.avatarPath = dest;
    saveDB('perfil_custom', db);
    const { card } = await renderizarCardPerfil(sock, from, sender, pushName);
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('Avatar Atualizado!', '✦ Foto personalizada aplicada no seu *!perfil*!') } : { text: decorarNatal('Avatar Atualizado!', '✦ Avatar salvo!') }, { quoted: msg });
    return true;
  }

  if (cmd === 'removeravatar') {
    p.avatarPath = null;
    saveDB('perfil_custom', db);
    await sock.sendMessage(from, { text: decorarNatal('Avatar Removido', '◈ Seu card voltou a usar sua foto do WhatsApp!') }, { quoted: msg });
    return true;
  }

  if (cmd === 'settemaperfil') {
    const t = (args[0] || '').toLowerCase();
    if (!TEMAS_PERFIL[t]) {
      await sock.sendMessage(from, { text: decorarNatal('Escolher Tema', `Escolha um dos 12 temas:\n${Object.keys(TEMAS_PERFIL).map(x => `› *!settemaperfil ${x}*`).join('\n')}`) }, { quoted: msg });
      return true;
    }
    p.tema = t;
    p.cor = '';
    saveDB('perfil_custom', db);
    await sock.sendMessage(from, { text: decorarNatal('Tema Aplicado!', `✦ Tema do perfil alterado para *${t}*! Veja com *!perfil*.`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setcorperfil') {
    const cRaw = (args[0] || '').toLowerCase();
    const corFinal = CORES_PERFIL[cRaw] || (/^#[0-9a-f]{6}$/i.test(cRaw) ? cRaw : null);
    if (!corFinal) {
      await sock.sendMessage(from, { text: decorarNatal('Cor do Perfil', `Escolha uma cor pronta ou código HEX:\n${Object.keys(CORES_PERFIL).join(' · ')}\n› Ex: *!setcorperfil turquesa* ou *!setcorperfil #48f5c7*`) }, { quoted: msg });
      return true;
    }
    p.cor = corFinal;
    saveDB('perfil_custom', db);
    await sock.sendMessage(from, { text: decorarNatal('Cor Salva!', `✦ Cor de destaque alterada para *${corFinal}*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setmolduraperfil') {
    const mEst = (args[0] || '').toLowerCase();
    if (!MOLDURAS_PERFIL.includes(mEst)) {
      await sock.sendMessage(from, { text: decorarNatal('Moldura do Avatar', `Opções disponíveis: ${MOLDURAS_PERFIL.map(x => `\`${x}\``).join(' · ')}\n› Ex: *!setmolduraperfil coroa*`) }, { quoted: msg });
      return true;
    }
    p.moldura = mEst;
    saveDB('perfil_custom', db);
    await sock.sendMessage(from, { text: decorarNatal('Moldura Atualizada!', `✦ Moldura *${mEst}* aplicada ao seu avatar!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'copiarlayout') {
    const m = desembrulhar(msg.message);
    const alvoJid = m?.extendedTextMessage?.contextInfo?.mentionedJid?.[0] || m?.extendedTextMessage?.contextInfo?.participant;
    if (!alvoJid) {
      await sock.sendMessage(from, { text: decorarNatal('Copiar Layout', 'Marque alguém para copiar tema, cor e moldura! Ex: *!copiarlayout @amigo*') }, { quoted: msg });
      return true;
    }
    const alvoP = db[normJid(alvoJid)];
    if (!alvoP) {
      await sock.sendMessage(from, { text: decorarNatal('Copiar Layout', 'Essa pessoa ainda usa o layout padrão!') }, { quoted: msg });
      return true;
    }
    p.tema = alvoP.tema; p.cor = alvoP.cor; p.moldura = alvoP.moldura;
    saveDB('perfil_custom', db);
    await sock.sendMessage(from, { text: decorarNatal('Layout Copiado!', `✦ Tema (*${p.tema}*), cor e moldura (*${p.moldura}*) aplicados ao seu perfil!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'resetperfil') {
    delete db[k];
    saveDB('perfil_custom', db);
    await sock.sendMessage(from, { text: decorarNatal('Perfil Resetado', '◈ Suas personalizações voltaram ao padrão ViperBot!') }, { quoted: msg });
    return true;
  }

  // Campos de texto simples
  const camposTexto = {
    setnick:         ['nick', 'Nick no Card', 24, 'Luka 🐍'],
    setbio:          ['bio', 'Bio do Perfil', 56, 'A música sempre encontra o caminho certo'],
    settituloperfil: ['titulo', 'Título VIP', 30, 'Mestre do Tempo Ressonado'],
    setbadges:       ['badges', 'Badges / Insígnias', 16, '🐍 🎸 ⏳ ★'],
    setpronome:      ['pronome', 'Pronomes', 16, 'ele/dele'],
    setsigno:        ['signo', 'Signo', 16, 'Peixes'],
    setaniversario:  ['aniversario', 'Aniversário', 14, '28/11'],
    setmusicaperfil: ['musica', 'Música Favorita', 28, 'Second Chance'],
    setfraseperfil:  ['frase', 'Frase Assinatura', 90, 'Cada coração tem sua própria melodia.'],
    setstatusperfil: ['status', 'Status VIP', 28, 'Online em Paris ✨']
  };

  if (camposTexto[cmd]) {
    const [campo, rotulo, maxLen, ex] = camposTexto[cmd];
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal(rotulo, `Digite o texto após o comando!\n› Exemplo: *!${cmd} ${ex}*`) }, { quoted: msg });
      return true;
    }
    p[campo] = textoArg.slice(0, maxLen);
    saveDB('perfil_custom', db);
    await enviarInterativo(sock, from, msg, {
      bodyText: decorarNatal(`${rotulo} Salvo!`, `✦ *Novo valor:* ${p[campo]}\n› Toque abaixo para visualizar seu card atualizado!`),
      footerText: '© ViperBot · Perfil VIP',
      buttons: [
        botaoRapido('🖼️ Ver Meu Card', '!perfilcard'),
        botaoRapido('🎨 Ver Temas', '!temasperfil')
      ]
    });
    return true;
  }

  return false;
}

module.exports = { handlePerfilCustom, ALL_PERFIL_CUSTOM_COMMANDS };
