const fs = require('fs');
const path = require('path');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { loadDB, saveDB } = require('../utils/db');
const { resolverJidUnificado, acharOuMigrarRegistro, resolverNomeLimpo } = require('../utils/jidResolver');
const { decorarNatal } = require('../utils/natal');
const { gerarCardLevel, TEMAS_PERFIL } = require('../utils/graphics');
const { baixarMidiaRapido } = require('../utils/mediaEngine');
const { enviarInterativo, botaoRapido } = require('../utils/interactive');

const PERFIL_MEDIA_DIR = path.join(__dirname, '..', 'assets', 'perfis_custom');
if (!fs.existsSync(PERFIL_MEDIA_DIR)) fs.mkdirSync(PERFIL_MEDIA_DIR, { recursive: true });

const MOLDURAS_PERFIL = ['dourada', 'dupla', 'neon', 'coroa', 'borboleta', 'sakura', 'galaxia', 'cobra'];

const CORES_PERFIL = {
  turquesa: '#48f5c7', esmeralda: '#10b981', dourado: '#ffd700', roxo: '#c084fc',
  rosa: '#f472b6', vermelho: '#ef4444', azul: '#38bdf8', laranja: '#fb923c',
  branco: '#f8fafc', ciano: '#22d3ee', lilas: '#d8b4fe', menta: '#6ee7b7',
  chrysalis: '#a855f7', vinho: '#be123c', limao: '#a3e635'
};

const ALL_PERFIL_CUSTOM_COMMANDS = [
  'meuperfilcustom', 'perfilcard', 'verperfil', 'previewperfil', 'perfilcompleto',
  'setnick', 'setbio', 'setbanner', 'removerbanner', 'setavatar', 'removeravatar',
  'setcorperfil', 'setcorbarra', 'setopacidadebanner', 'settemaperfil', 'temasperfil',
  'setmolduraperfil', 'moldurasperfil', 'settituloperfil', 'setbadges', 'setpronome',
  'setsigno', 'setaniversario', 'musicaperfil', 'músicaperfil', 'setmusicaperfil', 'removermusicaperfil', 'setfraseperfil', 'setstatusperfil',
  'setinstagram', 'settiktok', 'setcidade', 'setpersonagem', 'setcorborda', 'setfrase2', 'copiarlayout', 'resetperfil', 'ajudaperfil'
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
  const { chave: k, reg } = acharOuMigrarRegistro(db, jid);
  if (!reg) {
    db[k] = {
      nick: '', bio: '', titulo: '', tema: 'viper', cor: '', corBarra: '',
      opacidadeBanner: 0.56, moldura: 'dourada',
      badges: '★ ∞ ♪', pronome: '', signo: '', aniversario: '', musica: '',
      frase: '', status: '', instagram: '', tiktok: '', bannerPath: null, avatarPath: null
    };
  }
  return { k, p: db[k] };
}

function coletarExtraInfoPerfil(alvoJid, from) {
  const k = normJid(alvoJid);
  const idDb = loadDB('identidades_por_grupo', {});
  const ident = idDb[from]?.[alvoJid] || idDb[from]?.[k] || loadDB('identidades_miraculous', {})[alvoJid] || null;
  const kwUsers = loadDB('kwamis_users', {});
  const kwSt = kwUsers[alvoJid] || kwUsers[k] || null;
  const goldsDb = loadDB('golds_vida', {});
  const gSt = goldsDb[alvoJid] || goldsDb[k] || null;
  const evoDb = loadDB('kwami_evolucoes_v20', {});
  const evoSt = evoDb[alvoJid] || evoDb[k] || null;

  return {
    miraculous: ident?.miraculous || null,
    heroi: ident?.heroi || null,
    kwami: ident?.kwamiNome || kwSt?.kwamiId || null,
    vinculo: kwSt?.vinculo ?? null,
    kwagatama: Boolean(evoSt?.kwagatama),
    evolucao: evoSt?.nivelPoder || 1,
    golds: gSt ? ((gSt.carteira || 0) + (gSt.banco || 0)) : undefined
  };
}

async function renderizarCardPerfil(sock, from, alvoJid, pushName) {
  const dbAll = loadDB('level_por_grupo', {});
  const g = dbAll[from] || {};
  const ordenados = Object.values(g).sort((a, b) => b.msgs - a.msgs || b.level - a.level);
  const k = normJid(alvoJid);
  const u = g[k] || g[alvoJid] || { id: k, nome: pushName, msgs: 1, xp: 10, level: 1 };
  const pos = Math.max(1, ordenados.findIndex(x => normJid(x.id) === k) + 1);

  const allPdb = loadDB('perfil_custom_por_grupo_v27', {});
  const pDb = allPdb[from] || {};
  const { reg: custom } = acharOuMigrarRegistro(pDb, alvoJid);
  const extraInfo = coletarExtraInfoPerfil(alvoJid, from);
  let avatarUrl = null;
  try { avatarUrl = await sock.profilePictureUrl(alvoJid, 'image'); } catch {}

  const card = await gerarCardLevel({
    nome: resolverNomeLimpo(alvoJid, u.nome || pushName),
    avatarUrl,
    level: u.level || 1,
    xp: u.xp || 0,
    xpProx: (u.level || 1) * 120 + 80,
    posicao: pos,
    msgs: u.msgs || 1,
    titulo: custom?.titulo || extraInfo.heroi || 'Guardião Ressonado',
    custom,
    extraInfo
  });
  return { card, u, pos, custom, extraInfo };
}

async function handlePerfilCustom(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_PERFIL_CUSTOM_COMMANDS.includes(cmd)) return false;

  const textoArg = args.join(' ').trim();
  const allPdb = loadDB('perfil_custom_por_grupo_v27', {});
  if (!allPdb[from]) allPdb[from] = {};
  const db = allPdb[from];
  const { k, p } = getPerfilUsuario(db, sender);
  const safeId = `${from.replace(/[^a-zA-Z0-9]/g, '_').slice(0,18)}_${k.replace(/[^a-zA-Z0-9]/g, '_')}`;

  if (cmd === 'ajudaperfil') {
    await sock.sendMessage(from, {
      text: decorarNatal(
        'Personalizar Perfil VIP v20 · Guia Completo',
        `✦ *Monte seu card VIP completo do ViperBot v20!*\n\n` +
        `◈ *!setnick <nome>* — Muda seu nick no card (compatível com fontes especiais!)\n` +
        `◈ *!setbio <frase>* — Escreve sua bio\n` +
        `◈ *!setbanner* (responda foto) — Coloca imagem de fundo\n` +
        `◈ *!setopacidadebanner <30-85>* — Controla brilho do banner\n` +
        `◈ *!setavatar* (responda foto) — Troca a foto do perfil no card\n` +
        `◈ *!settemaperfil <tema>* — 16 temas prontos (*!temasperfil*)\n` +
        `◈ *!setcorperfil <cor/#hex>* · *!setcorbarra <cor/#hex>*\n` +
        `◈ *!setmolduraperfil <estilo>* — 8 molduras (*!moldurasperfil*)\n` +
        `◈ *!settituloperfil* · *!setbadges* · *!setstatusperfil*\n` +
        `◈ *!setpronome* · *!setsigno* · *!setaniversario* · *!setmusicaperfil*\n` +
        `◈ *!setinstagram* · *!settiktok* · *!setfraseperfil*\n\n` +
        `› Veja seu card completo com *!perfil* ou *!perfilcompleto*!`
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

  if (['meuperfilcustom', 'perfilcard', 'verperfil', 'previewperfil', 'perfilcompleto'].includes(cmd)) {
    const m = desembrulhar(msg.message);
    const alvoJid = m?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
      || m?.extendedTextMessage?.contextInfo?.participant
      || sender;
    const { card, u, pos, custom, extraInfo } = await renderizarCardPerfil(sock, from, alvoJid, alvoJid === sender ? pushName : alvoJid.split('@')[0]);
    const resumo =
      `✦ *Membro:* @${alvoJid.split('@')[0]}\n` +
      `◈ *Nick:* ${custom?.nick || u.nome || 'Padrão'}  │  *Tema:* ${custom?.tema || 'viper'}\n` +
      `◈ *Bio:* _${custom?.bio || 'Sem bio definida (!setbio)'}_\n` +
      `◈ *Moldura:* ${custom?.moldura || 'dourada'}  │  *Banner:* ${custom?.bannerPath ? 'Personalizado ✓' : 'Gradiente'}\n` +
      `◈ *Rank:* #${pos}  │  *Nível:* ${u.level || 1} (${u.msgs || 1} msgs)` +
      (extraInfo.miraculous ? `\n🐞 *Miraculous:* ${extraInfo.miraculous} · *Kwami:* ${extraInfo.kwami || '—'} (${extraInfo.vinculo ?? 50}%)${extraInfo.kwagatama ? ' · ✦ *Kwagatama*' : ''}` : '') +
      (extraInfo.golds !== undefined ? `\n🪙 *Golds Totais:* ${extraInfo.golds}` : '') +
      (custom?.status ? `\n✧ *Status:* ${custom.status}` : '') +
      (custom?.instagram ? `\n📸 *Instagram:* @${custom.instagram.replace(/^@/, '')}` : '') +
      (custom?.tiktok ? `\n🎬 *TikTok:* @${custom.tiktok.replace(/^@/, '')}` : '') +
      (custom?.frase ? `\n\n«♪ _"${custom.frase}"_ ♪»` : '');

    if (card) {
      await sock.sendMessage(from, { image: card, caption: decorarNatal('Perfil VIP Completo', resumo), mentions: [alvoJid] }, { quoted: msg });
      if (custom?.musicaAudioPath && fs.existsSync(custom.musicaAudioPath)) {
        await sock.sendMessage(from, { audio: fs.readFileSync(custom.musicaAudioPath), mimetype: 'audio/mpeg', ptt: false }, { quoted: msg }).catch(() => {});
      }
    } else {
      await sock.sendMessage(from, { text: decorarNatal('Perfil VIP Completo', resumo), mentions: [alvoJid] }, { quoted: msg });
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
    saveDB('perfil_custom_por_grupo_v27', allPdb);
    const { card } = await renderizarCardPerfil(sock, from, sender, pushName);
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('Banner Aplicado!', '✦ Seu novo banner já está ativo no *!perfil*!') } : { text: decorarNatal('Banner Aplicado!', '✦ Banner salvo! Use *!perfil* para ver.') }, { quoted: msg });
    return true;
  }

  if (cmd === 'removerbanner') {
    p.bannerPath = null;
    saveDB('perfil_custom_por_grupo_v27', allPdb);
    await sock.sendMessage(from, { text: decorarNatal('Banner Removido', '◈ Seu perfil voltou ao fundo gradiente do tema escolhido!') }, { quoted: msg });
    return true;
  }

  if (cmd === 'setopacidadebanner') {
    const val = parseInt(args[0], 10);
    if (isNaN(val) || val < 25 || val > 85) {
      await sock.sendMessage(from, { text: decorarNatal('Opacidade do Banner', 'Informe um número entre *25* (mais claro) e *85* (mais escuro)!\n› Ex: *!setopacidadebanner 45*') }, { quoted: msg });
      return true;
    }
    p.opacidadeBanner = val / 100;
    saveDB('perfil_custom_por_grupo_v27', allPdb);
    await sock.sendMessage(from, { text: decorarNatal('Opacidade Salva!', `✦ Escurecimento do banner ajustado para *${val}%*! Veja com *!perfil*.`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'removermusicaperfil') {
    p.musica = '';
    if (p.musicaAudioPath && fs.existsSync(p.musicaAudioPath)) {
      try { fs.unlinkSync(p.musicaAudioPath); } catch {}
    }
    p.musicaAudioPath = null;
    saveDB('perfil_custom_por_grupo_v27', allPdb);
    await sock.sendMessage(from, { text: decorarNatal('Música do Perfil Removida', '◈ A música e o áudio do seu *!perfil* foram removidos!') }, { quoted: msg });
    return true;
  }

  if (['musicaperfil', 'músicaperfil', 'setmusicaperfil'].includes(cmd)) {
    const mUnw = desembrulhar(msg.message);
    const qUnw = desembrulhar(mUnw?.extendedTextMessage?.contextInfo?.quotedMessage);
    let audioBuf = null;
    for (const f of [mUnw, qUnw].filter(Boolean)) {
      if (f.audioMessage) {
        const stream = await downloadContentFromMessage(f.audioMessage, 'audio');
        let b = Buffer.from([]);
        for await (const c of stream) b = Buffer.concat([b, c]);
        audioBuf = b;
        break;
      }
    }

    if (!textoArg && !audioBuf) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          '🎵 Música / Áudio do Perfil VIP',
          'Escolha a música que vai tocar quando alguém abrir o seu *!perfil*:\n' +
          '› *!musicaperfil Super Fantástico* _(o bot busca e salva o áudio automaticamente!)_\n' +
          '› Ou *responda um áudio* com *!musicaperfil Nome da Música*!\n' +
          '› Remover depois: *!removermusicaperfil*'
        )
      }, { quoted: msg });
      return true;
    }

    const tituloMus = textoArg.slice(0, 42) || 'Áudio Personalizado';
    p.musica = tituloMus;
    const destAud = path.join(PERFIL_MEDIA_DIR, `musica_${safeId}.mp3`);

    if (audioBuf && audioBuf.length > 1000) {
      fs.writeFileSync(destAud, audioBuf);
      p.musicaAudioPath = destAud;
      saveDB('perfil_custom_por_grupo_v27', allPdb);
      await sock.sendMessage(from, { text: decorarNatal('🎵 Áudio do Perfil Salvo!', `✦ *Música:* ${tituloMus}\n◈ Agora toda vez que alguém usar *!perfil*, o áudio será enviado junto com seu card VIP!`) }, { quoted: msg });
      return true;
    }

    // Busca e baixa automaticamente o áudio da música escolhida (YouTube/SoundCloud/Deezer)!
    await sock.sendMessage(from, { text: decorarNatal('🎵 Buscando Música do Perfil...', `◈ Procurando o áudio de *"${tituloMus}"* para salvar no seu perfil VIP...`) }, { quoted: msg });
    try {
      const dl = await baixarMidiaRapido(tituloMus, 'mp3');
      if (dl?.buffer && dl.buffer.length > 3000) {
        fs.writeFileSync(destAud, dl.buffer);
        p.musica = (dl.titulo || tituloMus).slice(0, 42);
        p.musicaAudioPath = destAud;
        saveDB('perfil_custom_por_grupo_v27', allPdb);
        await sock.sendMessage(from, {
          text: decorarNatal('🎵 Música do Perfil Salva!', `✦ *Faixa:* ${p.musica}\n◈ Áudio salvo! Sempre que abrirem seu *!perfil*, essa música será enviada junto!`)
        }, { quoted: msg });
        await sock.sendMessage(from, { audio: dl.buffer, mimetype: dl.mimetype || 'audio/mpeg', ptt: false }, { quoted: msg }).catch(() => {});
        return true;
      }
    } catch {}

    // Se a API falhar, salva pelo menos o nome no card!
    saveDB('perfil_custom_por_grupo_v27', allPdb);
    await sock.sendMessage(from, { text: decorarNatal('🎵 Música Salva no Card', `✦ Nome *"${tituloMus}"* salvo no card do *!perfil*! (Dica: você também pode responder qualquer áudio com *!musicaperfil ${tituloMus}* para anexar o som.)`) }, { quoted: msg });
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
    saveDB('perfil_custom_por_grupo_v27', allPdb);
    const { card } = await renderizarCardPerfil(sock, from, sender, pushName);
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('Avatar Atualizado!', '✦ Foto personalizada aplicada no seu *!perfil*!') } : { text: decorarNatal('Avatar Atualizado!', '✦ Avatar salvo!') }, { quoted: msg });
    return true;
  }

  if (cmd === 'removeravatar') {
    p.avatarPath = null;
    saveDB('perfil_custom_por_grupo_v27', allPdb);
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
    saveDB('perfil_custom_por_grupo_v27', allPdb);
    await sock.sendMessage(from, { text: decorarNatal('Tema Aplicado!', `✦ Tema do perfil alterado para *${t}*! Veja com *!perfil*.`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setcorperfil' || cmd === 'setcorbarra') {
    const cRaw = (args[0] || '').toLowerCase();
    const corFinal = CORES_PERFIL[cRaw] || (/^#[0-9a-f]{6}$/i.test(cRaw) ? cRaw : null);
    if (!corFinal) {
      await sock.sendMessage(from, { text: decorarNatal('Escolher Cor', `Escolha uma cor pronta ou HEX:\n${Object.keys(CORES_PERFIL).join(' · ')}\n› Ex: *!${cmd} turquesa* ou *!${cmd} #48f5c7*`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'setcorbarra') p.corBarra = corFinal;
    else p.cor = corFinal;
    saveDB('perfil_custom_por_grupo_v27', allPdb);
    await sock.sendMessage(from, { text: decorarNatal('Cor Salva!', `✦ Cor aplicada: *${corFinal}*! Veja no *!perfil*.`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setmolduraperfil') {
    const mEst = (args[0] || '').toLowerCase();
    if (!MOLDURAS_PERFIL.includes(mEst)) {
      await sock.sendMessage(from, { text: decorarNatal('Moldura do Avatar', `Opções disponíveis: ${MOLDURAS_PERFIL.map(x => `\`${x}\``).join(' · ')}\n› Ex: *!setmolduraperfil borboleta*`) }, { quoted: msg });
      return true;
    }
    p.moldura = mEst;
    saveDB('perfil_custom_por_grupo_v27', allPdb);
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
    p.tema = alvoP.tema; p.cor = alvoP.cor; p.corBarra = alvoP.corBarra || ''; p.moldura = alvoP.moldura;
    saveDB('perfil_custom_por_grupo_v27', allPdb);
    await sock.sendMessage(from, { text: decorarNatal('Layout Copiado!', `✦ Tema (*${p.tema}*), cor e moldura (*${p.moldura}*) aplicados ao seu perfil!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'resetperfil') {
    delete db[k];
    saveDB('perfil_custom_por_grupo_v27', allPdb);
    await sock.sendMessage(from, { text: decorarNatal('Perfil Resetado', '◈ Suas personalizações voltaram ao padrão ViperBot!') }, { quoted: msg });
    return true;
  }

  const camposTexto = {
    setnick:         ['nick', 'Nick no Card', 26, 'Luka Couffaine'],
    setbio:          ['bio', 'Bio do Perfil', 62, 'A música sempre encontra o caminho certo'],
    settituloperfil: ['titulo', 'Título VIP', 34, 'Mestre do Tempo Ressonado'],
    setbadges:       ['badges', 'Badges / Insígnias', 18, '★ ∞ ♪ ✦'],
    setpronome:      ['pronome', 'Pronomes', 16, 'ele/dele'],
    setsigno:        ['signo', 'Signo', 16, 'Peixes'],
    setaniversario:  ['aniversario', 'Aniversário', 14, '28/11'],
    setmusicaperfil: ['musica', 'Música Favorita', 28, 'Second Chance'],
    setfraseperfil:  ['frase', 'Frase Assinatura', 95, 'Cada coração tem sua própria melodia.'],
    setstatusperfil: ['status', 'Status / Humor', 24, 'Em missão em Paris'],
    setinstagram:    ['instagram', 'Instagram RP', 28, '@usuario.oficial'],
    settiktok:       ['tiktok', 'TikTok RP', 28, '@lukacouffaine.rp'],
    setcidade:       ['cidade', 'Cidade no Perfil', 24, 'Paris, França'],
    setpersonagem:   ['personagem', 'Personagem Favorito', 26, 'Luka Couffaine'],
    setcorborda:     ['cor', 'Cor da Borda (#hex)', 16, '#48f5c7'],
    setfrase2:       ['frase', 'Segunda Frase', 95, 'O tempo sempre encontra a melodia certa.']
  };

  if (camposTexto[cmd]) {
    const [campo, rotulo, maxLen, ex] = camposTexto[cmd];
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal(rotulo, `Digite o texto após o comando!\n› Exemplo: *!${cmd} ${ex}*`) }, { quoted: msg });
      return true;
    }
    p[campo] = textoArg.slice(0, maxLen);
    saveDB('perfil_custom_por_grupo_v27', allPdb);
    if (cmd === 'setaniversario') {
      const mNiv = textoArg.match(/^(\d{1,2})\/(\d{1,2})/);
      if (mNiv) {
        try {
          const ddmm = `${String(parseInt(mNiv[1], 10)).padStart(2, '0')}/${String(parseInt(mNiv[2], 10)).padStart(2, '0')}`;
          require('./comemoracoesV22').salvarAniversarioGrupo(from, sender, pushName, ddmm);
        } catch {}
      }
    }
    await enviarInterativo(sock, from, msg, {
      bodyText: decorarNatal(`${rotulo} Salvo!`, `✦ *Novo valor:* ${p[campo]}\n› Toque abaixo para ver seu *!perfil* atualizado!`),
      footerText: '© ViperBot v20 · Perfil VIP',
      buttons: [
        botaoRapido('🖼️ Ver Meu Perfil', '!perfil'),
        botaoRapido('🎨 Ver Temas', '!temasperfil')
      ]
    });
    return true;
  }

  return false;
}

module.exports = { handlePerfilCustom, ALL_PERFIL_CUSTOM_COMMANDS, coletarExtraInfoPerfil, renderizarCardPerfil };
