const fs = require('fs');
const path = require('path');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal } = require('../utils/natal');
const { gerarCardLevel, TEMAS_PERFIL } = require('../utils/graphics');
const { enviarInterativo, botaoRapido } = require('../utils/interactive');
const { comandoExiste, rodarBinarioSeguro } = require('../utils/mediaEngine');
const kwData = require('../data/kwamis_db.json');

const PERFIL_MEDIA_DIR = path.join(__dirname, '..', 'assets', 'perfis_custom');
if (!fs.existsSync(PERFIL_MEDIA_DIR)) fs.mkdirSync(PERFIL_MEDIA_DIR, { recursive: true });

const KWAMI_BY_ID = new Map(kwData.kwamis.map(k => [k.id.toLowerCase(), k]));

const MOLDURAS_PERFIL = ['dourada', 'dupla', 'neon', 'coroa', 'safira', 'cristal', 'borboleta', 'estrela'];

const CORES_PERFIL = {
  turquesa: '#48f5c7', esmeralda: '#10b981', dourado: '#ffd700', roxo: '#c084fc',
  safira: '#60a5fa', violeta: '#8b5cf6', rosa: '#f472b6', vermelho: '#ef4444',
  azul: '#38bdf8', laranja: '#fb923c', branco: '#f8fafc', ciano: '#22d3ee',
  lilas: '#d8b4fe', menta: '#6ee7b7', indigo: '#6366f1'
};

const ALL_PERFIL_CUSTOM_COMMANDS = [
  'meuperfilcustom', 'perfilcard', 'verperfil', 'previewperfil',
  'setnick', 'setbio', 'setbanner', 'removerbanner', 'setavatar', 'setfoto', 'removeravatar',
  'setcorperfil', 'settemaperfil', 'temasperfil', 'setmolduraperfil', 'moldurasperfil',
  'settituloperfil', 'setbadges', 'setpronome', 'setsigno', 'setaniversario',
  'setmusicaperfil', 'setfraseperfil', 'setpersonagem', 'setuser', 'setstatus', 'setopacidade',
  'copiarlayout', 'resetperfil', 'ajudaperfil'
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
  if (m.viewOnceMessageV2Extension?.message) m = m.viewOnceMessageV2Extension.message;
  if (m.documentWithCaptionMessage?.message) m = m.documentWithCaptionMessage.message;
  return m;
}

/**
 * Baixa FOTO, GIF/VÍDEO CURTO, FIGURINHA ou DOCUMENTO DE IMAGEM/VÍDEO!
 * Se for GIF/vídeo curto, extrai o primeiro frame em JPG via ffmpeg para o card SVG
 * e também guarda o vídeo/GIF para enviar animado se o usuário quiser!
 */
async function baixarMidiaPerfil(msg) {
  const m = desembrulhar(msg.message);
  const quoted = desembrulhar(m?.extendedTextMessage?.contextInfo?.quotedMessage);
  for (const f of [m, quoted].filter(Boolean)) {
    if (f.imageMessage) {
      const stream = await downloadContentFromMessage(f.imageMessage, 'image');
      let buf = Buffer.from([]);
      for await (const c of stream) buf = Buffer.concat([buf, c]);
      return { buf, ehGif: false, ext: 'jpg', videoBuf: null };
    }
    if (f.videoMessage) {
      const stream = await downloadContentFromMessage(f.videoMessage, 'video');
      let buf = Buffer.from([]);
      for await (const c of stream) buf = Buffer.concat([buf, c]);
      let frameJpg = null;
      if (comandoExiste('ffmpeg') && buf.length > 200) {
        const tmpIn = path.join(PERFIL_MEDIA_DIR, `tmp_vid_${Date.now()}.mp4`);
        const tmpOut = path.join(PERFIL_MEDIA_DIR, `tmp_frm_${Date.now()}.jpg`);
        try {
          fs.writeFileSync(tmpIn, buf);
          await rodarBinarioSeguro('ffmpeg', ['-nostdin', '-y', '-i', tmpIn, '-vframes', '1', '-q:v', '3', tmpOut], 15000);
          if (fs.existsSync(tmpOut)) frameJpg = fs.readFileSync(tmpOut);
        } catch {}
        finally {
          try { if (fs.existsSync(tmpIn)) fs.unlinkSync(tmpIn); } catch {}
          try { if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut); } catch {}
        }
      }
      return { buf: frameJpg, ehGif: true, ext: 'mp4', videoBuf: buf };
    }
    if (f.stickerMessage) {
      const stream = await downloadContentFromMessage(f.stickerMessage, 'sticker');
      let buf = Buffer.from([]);
      for await (const c of stream) buf = Buffer.concat([buf, c]);
      let frameJpg = buf;
      if (comandoExiste('ffmpeg') && buf.length > 200) {
        const tmpIn = path.join(PERFIL_MEDIA_DIR, `tmp_stk_${Date.now()}.webp`);
        const tmpOut = path.join(PERFIL_MEDIA_DIR, `tmp_stk_${Date.now()}.jpg`);
        try {
          fs.writeFileSync(tmpIn, buf);
          await rodarBinarioSeguro('ffmpeg', ['-nostdin', '-y', '-i', tmpIn, '-vframes', '1', tmpOut], 12000);
          if (fs.existsSync(tmpOut)) frameJpg = fs.readFileSync(tmpOut);
        } catch {}
        finally {
          try { if (fs.existsSync(tmpIn)) fs.unlinkSync(tmpIn); } catch {}
          try { if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut); } catch {}
        }
      }
      return { buf: frameJpg, ehGif: Boolean(f.stickerMessage.isAnimated), ext: 'jpg', videoBuf: null };
    }
    if (f.documentMessage && /^(image|video)\//i.test(f.documentMessage.mimetype || '')) {
      const stream = await downloadContentFromMessage(f.documentMessage, 'document');
      let buf = Buffer.from([]);
      for await (const c of stream) buf = Buffer.concat([buf, c]);
      const isVid = /video|gif/i.test(f.documentMessage.mimetype || '');
      let frameJpg = buf;
      if (isVid && comandoExiste('ffmpeg')) {
        const tmpIn = path.join(PERFIL_MEDIA_DIR, `tmp_doc_${Date.now()}.bin`);
        const tmpOut = path.join(PERFIL_MEDIA_DIR, `tmp_doc_${Date.now()}.jpg`);
        try {
          fs.writeFileSync(tmpIn, buf);
          await rodarBinarioSeguro('ffmpeg', ['-nostdin', '-y', '-i', tmpIn, '-vframes', '1', tmpOut], 15000);
          if (fs.existsSync(tmpOut)) frameJpg = fs.readFileSync(tmpOut);
        } catch {}
        finally {
          try { if (fs.existsSync(tmpIn)) fs.unlinkSync(tmpIn); } catch {}
          try { if (fs.existsSync(tmpOut)) fs.unlinkSync(tmpOut); } catch {}
        }
      }
      return { buf: frameJpg, ehGif: isVid, ext: isVid ? 'mp4' : 'jpg', videoBuf: isVid ? buf : null };
    }
  }
  return null;
}

function getPerfilUsuario(db, jid) {
  const k = normJid(jid);
  if (!db[k]) {
    db[k] = {
      nick: '', bio: '', titulo: '', tema: 'noitesafira', cor: '', moldura: 'dourada',
      badges: '* VIP *', pronome: '', signo: '', aniversario: '', musica: '',
      frase: '', personagem: '', userRede: '', status: '', opacidade: 0.56,
      bannerPath: null, bannerBase64: null, avatarPath: null, avatarBase64: null
    };
  }
  return { k, p: db[k] };
}

function coletarExtrasMiraculous(from, alvoJid) {
  const k = normJid(alvoJid);
  const identAll = loadDB('identidades_por_grupo', {});
  const ident = identAll[from]?.[alvoJid] || identAll[from]?.[k] || null;
  const kdb = loadDB('kwamis_users', {});
  const kst = kdb[`${from}_${alvoJid}`] || kdb[`${from}_${k}`] || kdb[alvoJid] || kdb[k] || null;
  const v20 = loadDB('yanghouse_v20', { portadores: {} });
  const pv = v20.portadores?.[k] || v20.portadores?.[alvoJid] || {};

  const kwId = ident?.kwamiId || kst?.kwamiId || null;
  const kw = kwId ? KWAMI_BY_ID.get(kwId) : null;
  return {
    personagem: ident?.personagem || '',
    heroi: ident?.heroi || '',
    kwamiNome: kw?.nome || '',
    vinculo: kst?.vinculo ?? 60,
    kwagatama: Boolean(pv.kwagatama),
    magicarrons: Array.isArray(pv.magicarrons) ? pv.magicarrons : [],
    talisma: Array.isArray(pv.talismas) && pv.talismas.length > 0,
    sentimonstro: pv.sentimonstroAtivo || null
  };
}

async function renderizarCardPerfil(sock, from, alvoJid, pushName) {
  const dbAll = loadDB('level_por_grupo', {});
  const g = dbAll[from] || {};
  const ordenados = Object.values(g).sort((a, b) => b.msgs - a.msgs || b.level - a.level);
  const k = normJid(alvoJid);
  const u = g[k] || g[alvoJid] || Object.values(g).find(x => normJid(x.id) === k) || { id: k, nome: pushName, msgs: 1, xp: 10, level: 1 };
  const pos = Math.max(1, ordenados.findIndex(x => normJid(x.id) === k) + 1);

  const pDb = loadDB('perfil_custom', {});
  const custom = pDb[k] || pDb[alvoJid] || null;
  const extraInfo = coletarExtrasMiraculous(from, alvoJid);

  let avatarUrl = null;
  try { avatarUrl = await sock.profilePictureUrl(alvoJid, 'image'); } catch {}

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
    extraInfo
  });
  return { card, u, pos, custom, extraInfo };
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
        'Personalizar Perfil VIP v20',
        `✦ *Monte seu card VIP exclusivo (agora aceita GIFs e corrige nicks com fontes!)*\n\n` +
        `◈ *!setnick <nome>* — Muda seu nick no card\n` +
        `◈ *!setbio <frase>* — Escreve sua bio\n` +
        `◈ *!setbanner* (envie/responda FOTO ou GIF!) — Fundo personalizado\n` +
        `◈ *!setavatar* / *!setfoto* (foto ou GIF!) — Avatar no card\n` +
        `◈ *!setpersonagem <nome>* — Personagem no perfil\n` +
        `◈ *!setuser <@user>* — Seu @ das redes (usado em !tweet e !instapost!)\n` +
        `◈ *!settemaperfil <tema>* — 20 temas prontos (*!temasperfil*)\n` +
        `◈ *!setcorperfil <cor/#hex>* — Cor do destaque e barras\n` +
        `◈ *!setmolduraperfil <estilo>* — 8 molduras (*!moldurasperfil*)\n` +
        `◈ *!setopacidade <0.2 a 0.9>* — Transparência sobre o banner\n` +
        `◈ *!settituloperfil* · *!setbadges* · *!setpronome* · *!setsigno* · *!setaniversario* · *!setmusicaperfil* · *!setfraseperfil*\n\n` +
        `› Veja o resultado completo com *!perfil* ou *!perfilcard*!`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'temasperfil') {
    const lista = Object.keys(TEMAS_PERFIL).map(t => `✦ *!settemaperfil ${t}*`).join('\n');
    await sock.sendMessage(from, { text: decorarNatal(`Temas de Perfil (${Object.keys(TEMAS_PERFIL).length})`, lista) }, { quoted: msg });
    return true;
  }

  if (cmd === 'moldurasperfil') {
    const lista = MOLDURAS_PERFIL.map(m => `✦ *!setmolduraperfil ${m}*`).join('\n');
    await sock.sendMessage(from, { text: decorarNatal(`Molduras de Avatar (${MOLDURAS_PERFIL.length})`, lista) }, { quoted: msg });
    return true;
  }

  if (['meuperfilcustom', 'perfilcard', 'verperfil', 'previewperfil'].includes(cmd)) {
    const m = desembrulhar(msg.message);
    const alvoJid = m?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
      || m?.extendedTextMessage?.contextInfo?.participant
      || sender;
    const { card, u, pos, custom, extraInfo } = await renderizarCardPerfil(sock, from, alvoJid, alvoJid === sender ? pushName : alvoJid.split('@')[0]);
    const resumo =
      `✦ *Membro:* @${alvoJid.split('@')[0]}\n` +
      `◈ *Nick:* ${custom?.nick || u.nome || 'Padrão'}  │  *User:* ${custom?.userRede || '—'}\n` +
      `◈ *Personagem:* ${custom?.personagem || extraInfo.personagem || 'Não definido'}\n` +
      `◈ *Tema:* ${custom?.tema || 'noitesafira'}  │  *Moldura:* ${custom?.moldura || 'dourada'}  │  *Banner:* ${custom?.bannerPath || custom?.bannerBase64 ? 'Personalizado ✓' : 'Gradiente'}\n` +
      `◈ *Rank:* #${pos}  │  *Nível:* ${u.level || 1} (${u.msgs || 1} msgs)\n` +
      (extraInfo.kwamiNome ? `🦋 *Kwami:* ${extraInfo.kwamiNome} (${extraInfo.vinculo}%) ${extraInfo.kwagatama ? '│ 💎 Kwagatama ✓' : ''}\n` : '') +
      (extraInfo.magicarrons?.length ? `✨ *Magicarrons:* ${extraInfo.magicarrons.join(', ')}\n` : '') +
      (extraInfo.talisma ? `🛡️ *Talismã Mágico:* Protegido ✓\n` : '') +
      (extraInfo.sentimonstro ? `🦚 *Sentimonstro:* ${extraInfo.sentimonstro.nome}\n` : '') +
      (custom?.frase ? `\n«♪ _"${custom.frase}"_ ♪»` : '');

    if (card) {
      await sock.sendMessage(from, { image: card, caption: decorarNatal('Card de Perfil VIP', resumo), mentions: [alvoJid] }, { quoted: msg });
    } else {
      await sock.sendMessage(from, { text: decorarNatal('Card de Perfil VIP', resumo), mentions: [alvoJid] }, { quoted: msg });
    }
    return true;
  }

  if (cmd === 'setbanner') {
    const midia = await baixarMidiaPerfil(msg);
    if (!midia || !midia.buf) {
      await sock.sendMessage(from, {
        text: decorarNatal('Banner do Perfil', '◈ Envie ou *responda uma foto, GIF ou figurinha* com *!setbanner* para definir seu fundo personalizado!')
      }, { quoted: msg });
      return true;
    }
    const dest = path.join(PERFIL_MEDIA_DIR, `banner_${safeId}.jpg`);
    fs.writeFileSync(dest, midia.buf);
    p.bannerPath = dest;
    p.bannerBase64 = midia.buf.length <= 750000 ? midia.buf.toString('base64') : null;
    saveDB('perfil_custom', db);
    const { card } = await renderizarCardPerfil(sock, from, sender, pushName);
    await sock.sendMessage(
      from,
      card
        ? { image: card, caption: decorarNatal('Banner Aplicado!', `✦ Seu novo banner (${midia.ehGif ? 'extraído do GIF!' : 'imagem'}) já está ativo e salvo no *!perfil*!`) }
        : { text: decorarNatal('Banner Aplicado!', '✦ Banner salvo! Use *!perfil* para ver.') },
      { quoted: msg }
    );
    return true;
  }

  if (cmd === 'removerbanner') {
    p.bannerPath = null;
    p.bannerBase64 = null;
    saveDB('perfil_custom', db);
    await sock.sendMessage(from, { text: decorarNatal('Banner Removido', '◈ Seu perfil voltou ao fundo gradiente do tema escolhido!') }, { quoted: msg });
    return true;
  }

  if (cmd === 'setavatar' || cmd === 'setfoto') {
    const midia = await baixarMidiaPerfil(msg);
    if (!midia || !midia.buf) {
      await sock.sendMessage(from, {
        text: decorarNatal('Avatar do Perfil', '◈ Envie ou *responda uma foto, GIF ou figurinha* com *!setavatar* (ou *!setfoto*) para colocar no seu card!')
      }, { quoted: msg });
      return true;
    }
    const dest = path.join(PERFIL_MEDIA_DIR, `avatar_${safeId}.jpg`);
    fs.writeFileSync(dest, midia.buf);
    p.avatarPath = dest;
    p.avatarBase64 = midia.buf.length <= 750000 ? midia.buf.toString('base64') : null;
    saveDB('perfil_custom', db);
    const { card } = await renderizarCardPerfil(sock, from, sender, pushName);
    await sock.sendMessage(
      from,
      card
        ? { image: card, caption: decorarNatal('Avatar Atualizado!', '✦ Nova foto aplicada no seu *!perfil* e nos prints de *!tweet* / *!instapost*!') }
        : { text: decorarNatal('Avatar Atualizado!', '✦ Avatar salvo!') },
      { quoted: msg }
    );
    return true;
  }

  if (cmd === 'removeravatar') {
    p.avatarPath = null;
    p.avatarBase64 = null;
    saveDB('perfil_custom', db);
    await sock.sendMessage(from, { text: decorarNatal('Avatar Removido', '◈ Seu card voltou a usar sua foto do WhatsApp!') }, { quoted: msg });
    return true;
  }

  if (cmd === 'settemaperfil') {
    const t = (args[0] || '').toLowerCase();
    if (!TEMAS_PERFIL[t]) {
      await sock.sendMessage(from, { text: decorarNatal('Escolher Tema', `Escolha um dos ${Object.keys(TEMAS_PERFIL).length} temas:\n${Object.keys(TEMAS_PERFIL).map(x => `› *!settemaperfil ${x}*`).join('\n')}`) }, { quoted: msg });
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
      await sock.sendMessage(from, { text: decorarNatal('Cor do Perfil', `Escolha uma cor pronta ou código HEX:\n${Object.keys(CORES_PERFIL).join(' · ')}\n› Ex: *!setcorperfil safira* ou *!setcorperfil #60a5fa*`) }, { quoted: msg });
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
      await sock.sendMessage(from, { text: decorarNatal('Moldura do Avatar', `Opções disponíveis: ${MOLDURAS_PERFIL.map(x => `\`${x}\``).join(' · ')}\n› Ex: *!setmolduraperfil safira*`) }, { quoted: msg });
      return true;
    }
    p.moldura = mEst;
    saveDB('perfil_custom', db);
    await sock.sendMessage(from, { text: decorarNatal('Moldura Atualizada!', `✦ Moldura *${mEst}* aplicada ao seu avatar!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setopacidade') {
    const op = parseFloat(args[0]);
    if (isNaN(op) || op < 0.2 || op > 0.9) {
      await sock.sendMessage(from, { text: decorarNatal('Opacidade do Banner', 'Informe um número entre `0.2` (banner bem claro) e `0.9` (mais escuro).\n› Ex: *!setopacidade 0.4*') }, { quoted: msg });
      return true;
    }
    p.opacidade = op;
    saveDB('perfil_custom', db);
    await sock.sendMessage(from, { text: decorarNatal('Opacidade Salva!', `✦ Opacidade sobre o banner ajustada para *${op}*!`) }, { quoted: msg });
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

  const camposTexto = {
    setnick:         ['nick', 'Nick no Card', 26, 'Luka Couffaine'],
    setbio:          ['bio', 'Bio do Perfil', 62, 'A música sempre encontra o caminho certo'],
    settituloperfil: ['titulo', 'Título VIP', 34, 'Mestre do Tempo Ressonado'],
    setbadges:       ['badges', 'Badges / Insígnias', 20, '* VIP *'],
    setpronome:      ['pronome', 'Pronomes', 16, 'ele/dele'],
    setsigno:        ['signo', 'Signo', 16, 'Peixes'],
    setaniversario:  ['aniversario', 'Aniversário', 14, '29/04'],
    setmusicaperfil: ['musica', 'Música Favorita', 28, 'Second Chance'],
    setfraseperfil:  ['frase', 'Frase Assinatura', 90, 'Cada coração tem sua própria melodia.'],
    setpersonagem:   ['personagem', 'Personagem no Perfil', 32, 'Luka Couffaine'],
    setuser:         ['userRede', 'User das Redes (@)', 28, '@luka.melodia'],
    setstatus:       ['status', 'Status do Perfil', 90, 'No Baile de Máscaras']
  };

  if (camposTexto[cmd]) {
    const [campo, rotulo, maxLen, ex] = camposTexto[cmd];
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal(rotulo, `Digite o texto após o comando!\n› Exemplo: *!${cmd} ${ex}*`) }, { quoted: msg });
      return true;
    }
    let val = textoArg.slice(0, maxLen);
    if (campo === 'userRede' && !val.startsWith('@')) val = '@' + val;
    p[campo] = val;
    saveDB('perfil_custom', db);
    await enviarInterativo(sock, from, msg, {
      bodyText: decorarNatal(`${rotulo} Salvo!`, `✦ *Novo valor:* ${p[campo]}\n› Toque abaixo para visualizar seu card atualizado!`),
      footerText: '© ViperBot · Perfil VIP',
      buttons: [
        botaoRapido('🖼️ Ver Meu Card', '!perfilcard'),
        botaoRapido('🎨 Ver 20 Temas', '!temasperfil')
      ]
    });
    return true;
  }

  return false;
}

module.exports = { handlePerfilCustom, renderizarCardPerfil, coletarExtrasMiraculous, ALL_PERFIL_CUSTOM_COMMANDS };
