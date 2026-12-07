const fs = require('fs');
const path = require('path');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');
const { chamarLLMReal } = require('../utils/kwamiAI');
const { gerarPrintDMX, gerarPrintTweetX, gerarPrintInstaPost, gerarPrintInstaStory, gerarPrintTikTok } = require('../utils/socialTemplates');
const { gerarPrintPerfilX, gerarPrintTweetThread, gerarCardNaoDeNemAgua, gerarCardUniversalAuto } = require('../utils/cardsV23');

const REDES_DIR = path.join(__dirname, '..', 'assets', 'redes_perfis');
if (!fs.existsSync(REDES_DIR)) fs.mkdirSync(REDES_DIR, { recursive: true });

const ALL_REDES_V23_COMMANDS = [
  // Criar & Gerenciar Perfis de Redes Sociais (salvos 1x, usados automaticamente!)
  'criarperfilx', 'criarperfiltr', 'criarperfiltwitter', 'criarperfilinsta', 'criarperfiltiktok',
  'setavatarrede', 'setbannerx', 'setbiorede', 'setnascimentox', 'setseguidores',
  'verperfilx', 'verperfilinsta', 'meuperfilrede',
  // Postar fácil (IA organiza mesmo fora de ordem!) + Responder Twitter (Thread!)
  'tweet', 'tuitar', 'postarx', 'postarinsta', 'postarstory', 'postartiktok', 'postfacil', 'dmfacil',
  'respondertwitter', 'responderx', 'comentartweet', 'curtirtweet',
  // Memes & Cards Sociais Especiais (!naodenemagua!)
  'naodenemagua', 'nemagua', 'proibidowater', 'boletim', 'multasocial', 'certidaovip', 'nota10'
];

// Cache dos últimos tweets por grupo + por messageId para !respondertwitter funcionar respondendo ou direto!
const ultimosTweetsGrupo = new Map(); // from -> tweetObj
const tweetsPorMsgId = new Map();     // msgId -> tweetObj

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

function getPerfilRede(db, sender, pushName) {
  if (!db[sender]) {
    const baseHandle = String(pushName || 'usuario').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '').slice(0, 16) || 'user';
    db[sender] = {
      nome: pushName || 'Usuário',
      arrobaX: `@${baseHandle}`,
      arrobaInsta: baseHandle,
      arrobaTiktok: `@${baseHandle}`,
      bio: 'Vivendo grandes histórias na Yang House',
      nasceu: '29 de abril',
      entrou: 'novembro 2025',
      seguindo: String(Math.floor(Math.random() * 180) + 40),
      seguidores: `${Math.floor(Math.random() * 45) + 5}K`,
      avatarPath: null,
      bannerPath: null,
      ultimoPost: null
    };
  }
  return db[sender];
}

function lerBufSeguro(p) {
  try { if (p && fs.existsSync(p)) return fs.readFileSync(p); } catch {}
  return null;
}

/**
 * IA ESPERTA: Se a pessoa escrever de qualquer jeito sem `|`, organiza automaticamente nome, @, texto, local e curtidas!
 */
async function organizarPostLivreComIA(rede, textoLivre, perfilPadrao) {
  if (textoLivre.includes('|')) {
    const p = textoLivre.split('|').map(x => x.trim());
    return {
      nome: p[0] || perfilPadrao.nome,
      arroba: p[1] || perfilPadrao.arrobaX,
      texto: p[2] || p[1] || p[0] || 'Olá Paris!',
      local: p[3] || 'Paris, França',
      curtidas: p[4] || `${Math.floor(Math.random() * 45) + 3}K`
    };
  }

  // Se o texto não tem | e parece uma frase normal de post, usa direto o perfil salvo da pessoa!
  // Só chama a IA se detectar múltiplos campos soltos misturados (ex: menção de @ + local + curtidas/likes no meio)
  const temCamposMisturados = /@\S+/.test(textoLivre) && /\b(likes|curtidas|local|views|dm|resposta)\b/i.test(textoLivre);
  if (!temCamposMisturados) {
    return {
      nome: perfilPadrao.nome,
      arroba: rede === 'insta' ? perfilPadrao.arrobaInsta : (rede === 'tiktok' ? perfilPadrao.arrobaTiktok : perfilPadrao.arrobaX),
      texto: textoLivre || 'Mais um dia incrível em Paris!',
      local: 'Paris, França',
      curtidas: `${Math.floor(Math.random() * 45) + 5}.${Math.floor(Math.random() * 9)}K`
    };
  }

  const sys =
    `O usuário escreveu um pedido de post para "${rede}" fora de ordem: "${textoLivre}".\n` +
    `Perfil padrão salvo do usuário: nome="${perfilPadrao.nome}", arroba="${perfilPadrao.arrobaX}".\n` +
    `Organize os campos limpos em português. Retorne APENAS JSON puro:\n` +
    `{"nome":"...","arroba":"@...", "texto":"legenda ou texto principal do post","local":"local se citado ou Paris, França","curtidas":"ex: 14K","resposta":"se for DM com 2 falas, a 2a fala"}`;

  const raw = await chamarLLMReal(sys, [], textoLivre);
  if (raw) {
    try {
      const m = raw.match(/\{[\s\S]*\}/);
      if (m) {
        const j = JSON.parse(m[0]);
        if (j.texto) return { ...j, nome: j.nome || perfilPadrao.nome, arroba: j.arroba || perfilPadrao.arrobaX };
      }
    } catch {}
  }

  return {
    nome: perfilPadrao.nome,
    arroba: perfilPadrao.arrobaX,
    texto: textoLivre,
    local: 'Paris, França',
    curtidas: `${Math.floor(Math.random() * 50) + 5}K`
  };
}

/**
 * Gatilho natural sem prefixo: se alguém escrever "respondertwitter <mensagem>" no chat!
 */
async function detectarResponderTwitterNatural(sock, from, msg, sender, pushName, texto) {
  const m = String(texto || '').trim().match(/^respondertwitter\s+([\s\S]+)/i);
  if (!m) return false;
  const ctx = { sock, from, msg, sender, pushName, args: m[1].trim().split(/\s+/), texto };
  return await handleRedesSociaisV23('respondertwitter', ctx);
}

async function handleRedesSociaisV23(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_REDES_V23_COMMANDS.includes(cmd)) return false;

  const textoArg = args.join(' ').trim();
  const db = loadDB('redes_perfis_v23', {});
  const perf = getPerfilRede(db, sender, pushName);
  const safeId = sender.replace(/[^a-zA-Z0-9]/g, '_');
  const m = desembrulhar(msg.message);
  const quotedInfo = m?.extendedTextMessage?.contextInfo;
  const mentioned = quotedInfo?.mentionedJid?.[0] || quotedInfo?.participant || null;

  let waAvatarUrl = null;
  try { waAvatarUrl = await sock.profilePictureUrl(sender, 'image'); } catch {}

  // ==================== 1. CRIAR / EDITAR PERFIL NAS REDES (X, INSTAGRAM, TIKTOK) ====================
  if (['criarperfilx', 'criarperfiltr', 'criarperfiltwitter', 'criarperfilinsta', 'criarperfiltiktok'].includes(cmd)) {
    const rede = cmd.includes('insta') ? 'Instagram' : (cmd.includes('tiktok') ? 'TikTok' : 'X / Twitter');
    if (!textoArg) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          `Criar Perfil · ${rede}`,
          `Salve seu perfil uma única vez e depois poste só digitando *!tweet texto* ou *!postarinsta legenda*!\n\n` +
          `› *Formato:* *!${cmd} Nome | @arroba | Bio*\n` +
          `› *Ou escreva solto:* *!${cmd} Coelred @Coelred amo música e Miraculous*\n` +
          `_(Dica: responda uma foto junto para já salvar como foto do perfil!)_`
        )
      }, { quoted: msg });
      return true;
    }

    const fotoAnex = await baixarFotoMsg(msg);
    if (fotoAnex) {
      const dest = path.join(REDES_DIR, `av_${safeId}.jpg`);
      fs.writeFileSync(dest, fotoAnex);
      perf.avatarPath = dest;
    }

    if (textoArg.includes('|')) {
      const [n, ar, bio] = textoArg.split('|').map(x => x.trim());
      if (n) perf.nome = n.slice(0, 26);
      if (ar) {
        const cleanAr = ar.replace(/^@/, '').replace(/\s+/g, '');
        if (rede === 'Instagram') perf.arrobaInsta = cleanAr;
        else if (rede === 'TikTok') perf.arrobaTiktok = '@' + cleanAr;
        else perf.arrobaX = '@' + cleanAr;
      }
      if (bio) perf.bio = bio.slice(0, 90);
    } else {
      const matchAr = textoArg.match(/@([a-zA-Z0-9._]+)/);
      const cleanAr = matchAr ? matchAr[1] : perf.arrobaX.replace(/^@/, '');
      const resto = textoArg.replace(/@[a-zA-Z0-9._]+/, '').trim();
      const palavras = resto.split(/\s+/);
      if (palavras[0]) perf.nome = palavras.slice(0, 2).join(' ').slice(0, 26);
      if (palavras.length > 2) perf.bio = palavras.slice(2).join(' ').slice(0, 90);
      if (rede === 'Instagram') perf.arrobaInsta = cleanAr;
      else if (rede === 'TikTok') perf.arrobaTiktok = '@' + cleanAr;
      else perf.arrobaX = '@' + cleanAr;
    }
    saveDB('redes_perfis_v23', db);

    const png = await gerarPrintPerfilX({
      nome: perf.nome,
      arroba: rede === 'Instagram' ? perf.arrobaInsta : (rede === 'TikTok' ? perf.arrobaTiktok : perf.arrobaX),
      bio: perf.bio, nasceu: perf.nasceu, entrou: perf.entrou,
      seguindo: perf.seguindo, seguidores: perf.seguidores,
      avatarBuf: lerBufSeguro(perf.avatarPath), avatarUrl: waAvatarUrl,
      bannerBuf: lerBufSeguro(perf.bannerPath), ultimoPost: perf.ultimoPost
    });
    const cap = decorarNatal(
      `Perfil ${rede} Criado! ✨`,
      `✦ *Nome:* ${perf.nome}\n◈ *X:* ${perf.arrobaX} │ *Insta:* @${perf.arrobaInsta} │ *TikTok:* ${perf.arrobaTiktok}\n◈ *Bio:* _${perf.bio}_\n\n› Agora basta mandar *!tweet sua mensagem*, *!postarinsta legenda* ou *!postarstory legenda* (sem precisar digitar nome nem @)!`
    );
    await sock.sendMessage(from, png ? { image: png, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }

  if (cmd === 'setavatarrede' || cmd === 'setbannerx') {
    const buf = await baixarFotoMsg(msg);
    if (!buf) {
      await sock.sendMessage(from, { text: decorarNatal('Foto da Rede Social', `Responda ou envie uma foto com *!${cmd}*!`) }, { quoted: msg });
      return true;
    }
    const prefix = cmd === 'setbannerx' ? 'bn' : 'av';
    const dest = path.join(REDES_DIR, `${prefix}_${safeId}.jpg`);
    fs.writeFileSync(dest, buf);
    if (cmd === 'setbannerx') perf.bannerPath = dest;
    else perf.avatarPath = dest;
    saveDB('redes_perfis_v23', db);
    await sock.sendMessage(from, { text: decorarNatal('Salvo com Sucesso!', `✦ ${cmd === 'setbannerx' ? 'Banner do X' : 'Avatar das Redes Sociais'} atualizado! Veja com *!verperfilx*.`) }, { quoted: msg });
    return true;
  }

  if (['setbiorede', 'setnascimentox', 'setseguidores'].includes(cmd)) {
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal('Editar Perfil Social', `Informe o valor após *!${cmd}*!`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'setbiorede') perf.bio = textoArg.slice(0, 95);
    else if (cmd === 'setnascimentox') perf.nasceu = textoArg.slice(0, 26);
    else perf.seguidores = textoArg.slice(0, 12);
    saveDB('redes_perfis_v23', db);
    await sock.sendMessage(from, { text: decorarNatal('Perfil Atualizado!', `✦ Alteração salva! Veja em *!verperfilx*.`) }, { quoted: msg });
    return true;
  }

  if (['verperfilx', 'verperfilinsta', 'meuperfilrede'].includes(cmd)) {
    const alvoJid = mentioned || sender;
    const alvoPerf = getPerfilRede(db, alvoJid, alvoJid === sender ? pushName : `@${alvoJid.split('@')[0]}`);
    let alvoAv = waAvatarUrl;
    if (alvoJid !== sender) { try { alvoAv = await sock.profilePictureUrl(alvoJid, 'image'); } catch { alvoAv = null; } }
    const png = await gerarPrintPerfilX({
      nome: alvoPerf.nome, arroba: alvoPerf.arrobaX, bio: alvoPerf.bio,
      nasceu: alvoPerf.nasceu, entrou: alvoPerf.entrou,
      seguindo: alvoPerf.seguindo, seguidores: alvoPerf.seguidores,
      avatarBuf: lerBufSeguro(alvoPerf.avatarPath), avatarUrl: alvoAv,
      bannerBuf: lerBufSeguro(alvoPerf.bannerPath), ultimoPost: alvoPerf.ultimoPost
    });
    const cap = decorarNatal(`Perfil Social · ${alvoPerf.nome}`, `✦ *X:* ${alvoPerf.arrobaX} │ *Instagram:* @${alvoPerf.arrobaInsta} │ *TikTok:* ${alvoPerf.arrobaTiktok}\n◈ *Seguidores:* ${alvoPerf.seguidores}\n› Edite com *!criarperfilx*, *!setavatarrede* e *!setbannerx*!`);
    await sock.sendMessage(from, png ? { image: png, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }

  // ==================== 2. POSTAR NO TWITTER/X USANDO PERFIL SALVO + IA ORGANIZADORA! ====================
  if (['tweet', 'tuitar', 'postarx', 'postfacil'].includes(cmd)) {
    if (!textoArg) {
      await sock.sendMessage(from, {
        text: decorarNatal('Postar no X / Twitter', 'Escreva seu tweet de qualquer jeito (com ou sem foto anexada)!\n› Exemplo: *!tweet Hoje o show no Barco Liberty foi épico!*\n› Outros membros podem comentar respondendo com *!respondertwitter <mensagem>*!')
      }, { quoted: msg });
      return true;
    }
    const fotoPost = await baixarFotoMsg(msg);
    const org = await organizarPostLivreComIA('x', textoArg, perf);
    const agora = new Date();
    const horaData = `${agora.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })} · ${agora.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
    const views = `${Math.floor(Math.random() * 140) + 12}K`;

    perf.ultimoPost = org.texto;
    saveDB('redes_perfis_v23', db);

    const avBuf = lerBufSeguro(perf.avatarPath);
    const png = await gerarPrintTweetX({
      nome: org.nome, arroba: org.arroba, texto: org.texto,
      avatarBuf: avBuf, avatarUrl: avBuf ? null : waAvatarUrl,
      fotoBuf: fotoPost, horaData, views,
      comentarios: '0',
      retweets: String(Math.floor(Math.random() * 480) + 25),
      curtidas: org.curtidas || `${Math.floor(Math.random() * 18) + 2}K`,
      salvos: String(Math.floor(Math.random() * 90) + 12)
    });

    const tweetObj = {
      nome: org.nome, arroba: org.arroba, texto: org.texto,
      avatarBuf: avBuf, avatarUrl: avBuf ? null : waAvatarUrl,
      fotoBuf: fotoPost, horaData, views,
      comentarios: []
    };

    const sent = await sock.sendMessage(from, png ? {
      image: png,
      caption: decorarNatal('Postado no X! 🐦', `✦ *${org.nome}* (${org.arroba})\n› Comente neste post usando *respondertwitter sua mensagem* (ou *!respondertwitter*)!`)
    } : { text: decorarNatal('Tweet', org.texto) }, { quoted: msg });

    ultimosTweetsGrupo.set(from, tweetObj);
    if (sent?.key?.id) {
      tweetsPorMsgId.set(sent.key.id, tweetObj);
      if (tweetsPorMsgId.size > 120) tweetsPorMsgId.delete(tweetsPorMsgId.keys().next().value);
    }
    return true;
  }

  // ==================== 3. RESPONDER TWITTER (REFAZ A IMAGEM COM O COMENTÁRIO NO TWEET!) ====================
  if (['respondertwitter', 'responderx', 'comentartweet'].includes(cmd)) {
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal('Responder Tweet', 'Escreva seu comentário! Ex: *!respondertwitter kkkk amei demais!* (ou responda o print do tweet com *respondertwitter sua mensagem*!)') }, { quoted: msg });
      return true;
    }
    const qId = quotedInfo?.stanzaId;
    const tweetAlvo = (qId && tweetsPorMsgId.get(qId)) || ultimosTweetsGrupo.get(from);
    if (!tweetAlvo) {
      await sock.sendMessage(from, { text: decorarNatal('Nenhum Tweet Recente', '◈ Poste um tweet primeiro com *!tweet sua mensagem* para poder comentar nele!') }, { quoted: msg });
      return true;
    }

    const avBuf = lerBufSeguro(perf.avatarPath);
    tweetAlvo.comentarios.push({
      nome: perf.nome,
      arroba: perf.arrobaX,
      texto: textoArg.slice(0, 180),
      avatarBuf: avBuf,
      avatarUrl: avBuf ? null : waAvatarUrl,
      tempo: 'agora'
    });

    const png = await gerarPrintTweetThread({ tweet: tweetAlvo, comentarios: tweetAlvo.comentarios });
    const sent = await sock.sendMessage(from, png ? {
      image: png,
      caption: decorarNatal('💬 Nova Resposta no Tweet!', `✦ *${perf.nome}* (${perf.arrobaX}) respondeu ao post de *${tweetAlvo.nome}*!\n› Total de comentários na thread: *${tweetAlvo.comentarios.length}*`)
    } : { text: decorarNatal('Resposta no Tweet', `${perf.arrobaX}: ${textoArg}`) }, { quoted: msg });

    if (sent?.key?.id) tweetsPorMsgId.set(sent.key.id, tweetAlvo);
    return true;
  }

  if (cmd === 'curtirtweet') {
    const t = ultimosTweetsGrupo.get(from);
    await sock.sendMessage(from, { text: decorarNatal('❤️ Tweet Curtido!', t ? `*${perf.nome}* curtiu o post de *${t.nome}* (${t.arroba})!` : '❤️ Curtida registrada!') }, { quoted: msg });
    return true;
  }

  // ==================== 4. INSTAGRAM, STORY, TIKTOK & DM FÁCEIS (COM PERFIL SALVO!) ====================
  if (cmd === 'postarinsta') {
    const foto = await baixarFotoMsg(msg);
    const org = await organizarPostLivreComIA('insta', textoArg || 'Momento especial em Paris!', perf);
    const avBuf = lerBufSeguro(perf.avatarPath);
    const png = await gerarPrintInstaPost({
      usuario: perf.arrobaInsta, local: org.local || 'Paris, França',
      legenda: org.texto, curtidas: org.curtidas || '14,820',
      avatarBuf: avBuf, avatarUrl: avBuf ? null : waAvatarUrl, fotoBuf: foto
    });
    if (png) await sock.sendMessage(from, { image: png, caption: decorarNatal('📸 Novo Post no Instagram!', `✦ Publicado por *@${perf.arrobaInsta}*`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'postarstory') {
    const foto = await baixarFotoMsg(msg);
    const org = await organizarPostLivreComIA('story', textoArg || '', perf);
    const avBuf = lerBufSeguro(perf.avatarPath);
    const png = await gerarPrintInstaStory({
      usuario: perf.arrobaInsta, local: org.local || 'Paris, França',
      legenda: org.texto, tempo: 'agora',
      avatarBuf: avBuf, avatarUrl: avBuf ? null : waAvatarUrl, fotoBuf: foto
    });
    if (png) await sock.sendMessage(from, { image: png, caption: decorarNatal('🎞️ Novo Story no Instagram!', `✦ Story de *@${perf.arrobaInsta}*`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'postartiktok') {
    const foto = await baixarFotoMsg(msg);
    const org = await organizarPostLivreComIA('tiktok', textoArg || 'Novo vídeo na Yang House! #paris #fyp', perf);
    const avBuf = lerBufSeguro(perf.avatarPath);
    const png = await gerarPrintTikTok({
      arroba: perf.arrobaTiktok, legenda: org.texto, musica: `Som original - ${perf.nome}`,
      avatarBuf: avBuf, avatarUrl: avBuf ? null : waAvatarUrl, fotoBuf: foto
    });
    if (png) await sock.sendMessage(from, { image: png, caption: decorarNatal('🎬 Novo TikTok Postado!', `✦ Por *${perf.arrobaTiktok}*`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'dmfacil') {
    const org = await organizarPostLivreComIA('dm', textoArg || 'Oi! | Tudo bem?', perf);
    const avBuf = lerBufSeguro(perf.avatarPath);
    const msgs = [{ lado: 'esq', texto: org.texto, hora: '13:00 PM' }];
    if (org.resposta) msgs.push({ lado: 'dir', texto: org.resposta, hora: '13:01 PM', visto: true });
    const png = await gerarPrintDMX({
      nome: org.nome, arroba: org.arroba,
      avatarBuf: avBuf, avatarUrl: avBuf ? null : waAvatarUrl,
      seguidores: perf.seguidores, mensagens: msgs
    });
    if (png) await sock.sendMessage(from, { image: png, caption: decorarNatal('💬 Print DM Pronto!', `✦ Gerado para *${org.nome}*`) }, { quoted: msg });
    return true;
  }

  // ==================== 5. MEME "ATENÇÃO!!!! NÃO DÊ NEM ÁGUA" (@membro ou foto!) ====================
  if (['naodenemagua', 'nemagua', 'proibidowater'].includes(cmd)) {
    const fotoAnex = await baixarFotoMsg(msg);
    const alvoJid = mentioned || sender;
    const alvoNome = mentioned ? (textoArg.replace(/@\d+/g, '').trim() || `@${alvoJid.split('@')[0]}`) : (textoArg || pushName);
    let avUrl = null;
    if (!fotoAnex) {
      try { avUrl = await sock.profilePictureUrl(alvoJid, 'image'); } catch {}
    }
    const png = await gerarCardNaoDeNemAgua({ nomeAlvo: alvoNome, avatarBuf: fotoAnex, avatarUrl: avUrl });
    const cap = decorarNatal('🚫 ATENÇÃO!!!! NÃO DÊ NEM ÁGUA!', `⚠️ Aviso oficial da Yang House emitido para ${mentioned ? `@${alvoJid.split('@')[0]}` : `*${alvoNome}*`}!! 😂`);
    await sock.sendMessage(from, png ? { image: png, caption: cap, mentions: mentioned ? [mentioned] : undefined } : { text: cap }, { quoted: msg });
    return true;
  }

  // ==================== 6. EXTRAS CARDS DIVERTIDOS (!boletim, !multasocial, !certidaovip, !nota10) ====================
  const extrasCards = {
    boletim:      ['BOLETIM ESCOLAR · PARIS', `Aluno(a): ${mentioned ? '@' + mentioned.split('@')[0] : pushName}\n• Plaquinhas RPG: 10.0\n• Drama no Chat: 9.8\n• Presença na Yang House: 10.0\n• Foco nos Estudos: ${(Math.random()*3+7).toFixed(1)}\nResultado: APROVADO COM HONRAS!`, '#0f172a', '#1e3a8a', '#38bdf8'],
    multasocial:  ['MULTA OFICIAL DA YANG HOUSE', `Infrator(a): ${mentioned ? '@' + mentioned.split('@')[0] : pushName}\nMotivo: ${textoArg.replace(/@\d+/g, '').trim() || 'Excesso de estilo e carisma sem licença!'}\nValor da Multa: 250 Golds (ou 1 elogio no grupo!)`, '#2b0909', '#7f1d1d', '#f87171'],
    certidaovip:  ['CERTIDÃO VIP OFICIAL', `Certificamos que ${mentioned ? '@' + mentioned.split('@')[0] : pushName} é oficialmente LENDA DA YANG HOUSE!\nMotivo: ${textoArg.replace(/@\d+/g, '').trim() || 'Alegria garantida em Paris'}\nVálido para todo o sempre!`, '#1a1204', '#713f12', '#facc15'],
    nota10:       ['AVALIAÇÃO OFICIAL · NOTA 10!', `Alvo: ${mentioned ? '@' + mentioned.split('@')[0] : pushName}\nCarisma: 10/10\nCriatividade: 10/10\nEstilo: 10/10\nVeredito: APROVADO PELO LUKA COUFFAINE!`, '#052e16', '#0f4c5c', '#48f5c7']
  };
  if (extrasCards[cmd]) {
    const [tit, corpo, c1, c2, acc] = extrasCards[cmd];
    const png = gerarCardUniversalAuto({ titulo: tit, corpo, categoria: 'CARD SOCIAL · VIPERBOT v23', cor1: c1, cor2: c2, accent: acc });
    await sock.sendMessage(from, png ? { image: png, caption: decorarNatal(tit, corpo), mentions: mentioned ? [mentioned] : undefined } : { text: decorarNatal(tit, corpo) }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = { handleRedesSociaisV23, detectarResponderTwitterNatural, ALL_REDES_V23_COMMANDS };
