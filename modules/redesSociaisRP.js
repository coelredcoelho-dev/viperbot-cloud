const fs = require('fs');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');
const { ehAdminGrupo, normJid } = require('../utils/adminHelper');
const { chamarLLMReal } = require('../utils/kwamiAI');
const {
  gerarPrintTweet,
  gerarPrintInstagram,
  gerarPrintStory,
  gerarPrintDM,
  gerarPrintLive,
  gerarPrintNoticia
} = require('../utils/socialGraphics');

const ALL_REDES_COMMANDS = [
  // Prints realistas estilo app!
  'tweet', 'postx', 'tweetprint',
  'instapost', 'feedpost', 'instaprint',
  'storypost', 'storyprint',
  'dmprint', 'pvprint',
  'liveprint', 'aovivoprint',
  'noticiaprint', 'plantao',
  // IA Automática e manual de Redes / Portais de Paris!
  'iaredes', 'iaparis', 'tweetia', 'noticiaia', 'fofocaia', 'faclubeia', 'postia',
  // Templates de texto decorados prontos!
  'modelotweet', 'modelofeed', 'modelostory', 'modelodm', 'modelolive', 'modelothread', 'modeloperfil'
];

const PORTAIS_PARIS = [
  { nome: 'TVi · Nadja Chamack', user: '@tvi.paris.oficial', tipo: 'noticia', badge: '📡 TVi PARIS · PLANTAO' },
  { nome: 'Ladyblog Oficial', user: '@ladyblog.paris', tipo: 'ladyblog', badge: '🔮 LADYBLOG · ALERTA HEROIS' },
  { nome: 'Fofocas do Sena', user: '@fofocas.dosena', tipo: 'fofoca', badge: '🪶 FOFOCAS DO SENA' },
  { nome: 'FC Heróis de Paris', user: '@fc.heroisparis', tipo: 'faclube', badge: '🌌 FA-CLUBE OFICIAL' },
  { nome: 'Paris Flash VIP', user: '@parisflash.vip', tipo: 'evento', badge: '💠 PARIS FLASH MODA' },
  { nome: 'Cidadão Parisiense', user: '@paris.aovivo', tipo: 'cidadao', badge: '🌃 RUAS DE PARIS' }
];

const FALLBACK_POSTS = [
  { p: 0, txt: 'PLANTAO TVi: Movimentacao misteriosa registrada no centro de Paris nesta noite! Testemunhas relatam luzes azul-safira e rumores de uma nova acao de Chrysalis. Nao mude de canal! #TViParis #AlertaParis' },
  { p: 1, txt: 'GENTE!! Alguem mais viu um vulto super rapido passando pelos telhados agora ha pouco?! Os herois ja estao em alerta maximo — mandem fotos na DM do Ladyblog! #Ladyblog #HeroisDeParis' },
  { p: 2, txt: 'Ouvi dizer que teve convidado mascarado saindo as pressas da festa depois de uma ligacao bem estranha... Nao vou citar nomes, mas quem tava perto do bar viu TUDO! #FofocasDoSena #YangNet' },
  { p: 3, txt: 'Viperion, Ladybug, Chat Noir e equipe salvam Paris todo dia e ainda entregam a maior estetica do planeta!! Meu respeito eterno aos nossos herois! #FCHeroisParis #Paris' },
  { p: 4, txt: 'Cobertura VIP direto de Paris: o dress code azul-safira e mascaras venezianas parou completamente a timeline de hoje! Quem levou o titulo de melhor look? #ParisFlash #NoiteSafira' },
  { p: 5, txt: 'Morar em Paris e assim: voce sai pra comprar um croissant tranquilo e do nada aparece um heroi pulando na varanda do vizinho... mas nao troco essa cidade por nada kkkk #ParisAoVivo' }
];

const contadorRedes = new Map();
const ultimoPostRedes = new Map();

function desembrulhar(raw) {
  let m = raw;
  if (!m) return null;
  if (m.ephemeralMessage?.message) m = m.ephemeralMessage.message;
  if (m.viewOnceMessage?.message) m = m.viewOnceMessage.message;
  if (m.viewOnceMessageV2?.message) m = m.viewOnceMessageV2.message;
  return m;
}

async function extrairFotoAnexa(msg) {
  const m = desembrulhar(msg.message);
  const q = desembrulhar(m?.extendedTextMessage?.contextInfo?.quotedMessage);
  for (const f of [m, q].filter(Boolean)) {
    if (f.imageMessage) {
      const stream = await downloadContentFromMessage(f.imageMessage, 'image');
      let buf = Buffer.from([]);
      for await (const c of stream) buf = Buffer.concat([buf, c]);
      return buf;
    }
  }
  return null;
}

async function obterDadosPerfilSocial(sock, from, sender, pushName) {
  const k = normJid(sender);
  const pDb = loadDB('perfil_custom', {});
  const custom = pDb[k] || pDb[sender] || {};
  const identAll = loadDB('identidades_por_grupo', {});
  const ident = identAll[from]?.[sender] || identAll[from]?.[k] || null;

  const nome = custom.nick || custom.personagem || ident?.personagem || pushName || 'Portador';
  const userBase = custom.userRede || ('@' + nome.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '').slice(0, 20));

  let avatarBuffer = null;
  if (custom.avatarPath && fs.existsSync(custom.avatarPath)) {
    try { avatarBuffer = fs.readFileSync(custom.avatarPath); } catch {}
  } else if (custom.avatarBase64) {
    try { avatarBuffer = Buffer.from(custom.avatarBase64, 'base64'); } catch {}
  }
  let avatarUrl = null;
  if (!avatarBuffer) {
    try { avatarUrl = await sock.profilePictureUrl(sender, 'image'); } catch {}
  }

  return { nome, user: userBase, avatarBuffer, avatarUrl };
}

async function gerarConteudoPortalIA(from, tipoForcado = '', tema = '') {
  const portal = tipoForcado
    ? (PORTAIS_PARIS.find(p => p.tipo === tipoForcado) || escolher(PORTAIS_PARIS))
    : escolher(PORTAIS_PARIS);

  // Busca contexto do RP ativo em qualquer grupo para o portal reagir ao que está rolando!
  let ctxRP = '';
  try {
    const meta = loadDB('rpg_eventos_meta', {});
    const logs = loadDB('rpg_plaquinhas_log', {});
    for (const [gid, arr] of Object.entries(logs)) {
      if (Array.isArray(arr) && arr.length) {
        const ult = arr[arr.length - 1];
        ctxRP = `Evento em Paris: ${meta[gid]?.titulo || 'Noite em Paris'}. Movimentação recente: ${ult.personagem} - ${ult.acao}`;
        break;
      }
    }
  } catch {}

  const sys = `Você é a conta "${portal.nome}" (${portal.user}) na rede social fictícia de Paris (RPG Miraculous). Escreva UM post curto, natural e divertido (2 a 3 linhas + 2 hashtags) em português do Brasil. Nunca revele identidades secretas dos heróis.`;
  const prompt = tema
    ? `Escreva um post sobre: ${tema}`
    : (ctxRP ? `Comente, faça fofoca ou noticie o que está circulando em Paris: ${ctxRP}` : 'Escreva uma notícia quente, fofoca ou post de fã-clube sobre Paris e os heróis!');

  const ia = await chamarLLMReal(sys, [], prompt);
  let txt = ia ? ia.replace(/```/g, '').trim().slice(0, 260) : '';
  if (!txt) {
    if (tema) {
      txt = `PLANTAO PARIS: So se fala em "${tema}" pelas ruas e redes da cidade agora! Quem tiver mais pistas ou fotos responde aqui! #YangNet #Paris`;
    } else {
      const fb = escolher(FALLBACK_POSTS);
      return { portal: PORTAIS_PARIS[fb.p] || portal, txt: fb.txt };
    }
  }
  return { portal, txt };
}

async function enviarPostPortal(sock, from, quotedMsg, { tipoForcado = '', tema = '', modo = 'print' } = {}) {
  const { portal, txt } = await gerarConteudoPortalIA(from, tipoForcado, tema);
  const usarPrint = modo === 'print' || (modo === 'misto' && Math.random() < 0.65);

  if (usarPrint) {
    const img = portal.tipo === 'noticia'
      ? await gerarPrintNoticia({ portal: portal.badge, manchete: tema ? tema.toUpperCase() : 'PLANTAO URGENTE EM PARIS!', texto: txt })
      : await gerarPrintTweet({ nome: portal.nome, user: portal.user, texto: txt, verificado: true });

    if (img) {
      const placaCap = `୨୧ 𓂃 ࣪˖ ִֶָ 🌌 𓆩◈𓆪 *${portal.badge}* 𓆩✦𓆪 ִֶָ˖ ࣪ 𓂃 ୨୧\n> *${portal.nome}* _(${portal.user})_\n> 💬 _Responda esta foto com seu @user para comentar em RP!_`;
      await sock.sendMessage(from, { image: img, caption: placaCap }, quotedMsg ? { quoted: quotedMsg } : {});
      return true;
    }
  }

  const placaTexto = `୨୧ 𓂃 ࣪˖ ִֶָ 🌌 𓆩◈𓆪 *${portal.badge}* 𓆩✦𓆪 ִֶָ˖ ࣪ 𓂃 ୨୧\n` +
    `ꐎꐎ ☾ ︵͡⌒ ﹗ *${portal.nome}* · _${portal.user}_ · _agora_ ⋆\n\n` +
    `> ${txt.replace(/\n/g, '\n> ')}\n\n` +
    `　　͝ ⏝ ‿ ︶ ᩥ ᩥ ︶ ‿ ⏝ ͝\n` +
    `╰ 𓂃 💠 💬 Responda · 🔁 Retweet · ✨ Reaja para curtir (✧ω✧) »`;
  await sock.sendMessage(from, { text: placaTexto }, quotedMsg ? { quoted: quotedMsg } : {});
  return true;
}

/**
 * Listener passivo para o Grupo de Instagram/X: posta notícias/tweets automáticos quando !iaredes on!
 */
async function processarIARedesAuto(sock, from, msg, texto) {
  if (!from || !from.endsWith('@g.us') || msg?.key?.fromMe) return;
  const db = loadDB('iaredes_cfg', {});
  const cfg = db[from];
  if (!cfg?.ativo) return;

  const n = (contadorRedes.get(from) || 0) + 1;
  contadorRedes.set(from, n);
  const ult = ultimoPostRedes.get(from) || 0;
  const intervaloMs = (cfg.intervaloMin || 25) * 60 * 1000;

  if (n >= (cfg.minMsgs || 8) && (Date.now() - ult >= intervaloMs)) {
    contadorRedes.set(from, 0);
    ultimoPostRedes.set(from, Date.now());
    await enviarPostPortal(sock, from, null, { modo: cfg.modo || 'print' }).catch(() => {});
  }
}

async function handleRedesSociaisRP(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_REDES_COMMANDS.includes(cmd)) return false;

  const textoArg = args.join(' ').trim();

  // ==================== 1. PRINT REALISTA X / TWITTER (!tweet / !postx) ====================
  if (['tweet', 'postx', 'tweetprint'].includes(cmd)) {
    if (!textoArg) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Gerador de Print · X (Twitter)',
          `Cria uma imagem idêntica a um print real do X/Twitter (modo escuro, selo azul, views e foto)!\n\n` +
          `› *Uso simples (puxa seu !perfil automático):*\n• *!tweet Surpresas que a vida nos dá! Amoo @kyoko.tsurugi*\n  _(envie ou responda uma foto junto se quiser imagem no tweet!)_\n\n` +
          `› *Uso personalizado (outro nome/@):*\n• *!tweet Lila Rossi | @lila.rossi.rs | Surpresas que a vida nos dá!*`
        )
      }, { quoted: msg });
      return true;
    }

    const perf = await obterDadosPerfilSocial(sock, from, sender, pushName);
    const fotoBuffer = await extrairFotoAnexa(msg);
    const partes = textoArg.split('|').map(x => x.trim());
    let nome = perf.nome, user = perf.user, texto = textoArg;
    if (partes.length >= 3) {
      nome = partes[0]; user = partes[1]; texto = partes.slice(2).join(' | ');
    } else if (partes.length === 2) {
      nome = partes[0]; texto = partes[1];
    }

    const png = await gerarPrintTweet({
      nome, user, texto,
      avatarBuffer: perf.avatarBuffer,
      avatarUrl: perf.avatarUrl,
      fotoBuffer,
      verificado: true
    });
    if (png) {
      await sock.sendMessage(from, {
        image: png,
        caption: `🪶 *${nome}* _(${user.startsWith('@') ? user : '@' + user})_ postou no *X* · _Responda esta foto para comentar em RP!_`
      }, { quoted: msg });
    }
    return true;
  }

  // ==================== 2. PRINT REALISTA INSTAGRAM FEED (!instapost / !feedpost) ====================
  if (['instapost', 'feedpost', 'instaprint'].includes(cmd)) {
    const fotoBuffer = await extrairFotoAnexa(msg);
    if (!fotoBuffer && !textoArg) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Gerador de Print · Instagram Feed',
          `Cria uma imagem idêntica a um post real do Instagram!\n\n` +
          `› *Envie ou responda uma foto com:*\n` +
          `• *!instapost Legenda da foto aqui!*\n` +
          `• *!instapost Paris, França | Legenda da foto aqui!*\n` +
          `• *!instapost @theofficialchloebourgeois | Paris | Salvando o dia de novo!*`
        )
      }, { quoted: msg });
      return true;
    }

    const perf = await obterDadosPerfilSocial(sock, from, sender, pushName);
    const partes = textoArg.split('|').map(x => x.trim());
    let user = perf.user, local = 'Paris, França', legenda = textoArg || 'Noite especial em Paris!';
    if (partes.length >= 3) {
      user = partes[0]; local = partes[1]; legenda = partes.slice(2).join(' | ');
    } else if (partes.length === 2) {
      local = partes[0]; legenda = partes[1];
    }

    const png = await gerarPrintInstagram({
      user, local, legenda,
      avatarBuffer: perf.avatarBuffer,
      avatarUrl: perf.avatarUrl,
      fotoBuffer
    });
    if (png) {
      await sock.sendMessage(from, {
        image: png,
        caption: `📸 *${user.startsWith('@') ? user : '@' + user}* postou no *Instagram* · _Reaja para curtir e responda para comentar!_`
      }, { quoted: msg });
    }
    return true;
  }

  // ==================== 3. PRINT REALISTA STORY (!storypost) ====================
  if (cmd === 'storypost' || cmd === 'storyprint') {
    const fotoBuffer = await extrairFotoAnexa(msg);
    if (!fotoBuffer && !textoArg) {
      await sock.sendMessage(from, { text: decorarNatal('Print de Story', 'Envie/responda uma foto ou escreva o texto!\n› Ex: *!storypost Chegando no Baile de Máscaras!*') }, { quoted: msg });
      return true;
    }
    const perf = await obterDadosPerfilSocial(sock, from, sender, pushName);
    const png = await gerarPrintStory({
      user: perf.user,
      texto: textoArg || 'Ao vivo de Paris',
      avatarBuffer: perf.avatarBuffer,
      avatarUrl: perf.avatarUrl,
      fotoBuffer
    });
    if (png) {
      await sock.sendMessage(from, { image: png, caption: `🌃 *Story 24h* de *${perf.user}* · _Responda para mandar Direct!_` }, { quoted: msg });
    }
    return true;
  }

  // ==================== 4. PRINT REALISTA DM/PV (!dmprint) ====================
  if (cmd === 'dmprint' || cmd === 'pvprint') {
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal('Print de DM / PV', 'Use: *!dmprint @destino | Mensagem | Resposta opcional*\n› Ex: *!dmprint @adrien | Você viu quem chegou no baile?*') }, { quoted: msg });
      return true;
    }
    const perf = await obterDadosPerfilSocial(sock, from, sender, pushName);
    const partes = textoArg.split('|').map(x => x.trim());
    const para = partes.length >= 2 ? partes[0] : '@misterioso';
    const mensagem = partes.length >= 2 ? partes[1] : partes[0];
    const resposta = partes[2] || '';

    const png = await gerarPrintDM({
      de: perf.user, para, mensagem, resposta,
      avatarBuffer: perf.avatarBuffer, avatarUrl: perf.avatarUrl
    });
    if (png) {
      await sock.sendMessage(from, { image: png, caption: `🔒 *DM Privada:* ${perf.user} ⟶ ${para}` }, { quoted: msg });
    }
    return true;
  }

  // ==================== 5. PRINT REALISTA LIVE (!liveprint) ====================
  if (cmd === 'liveprint' || cmd === 'aovivoprint') {
    const fotoBuffer = await extrairFotoAnexa(msg);
    const perf = await obterDadosPerfilSocial(sock, from, sender, pushName);
    const partes = textoArg.split('|').map(x => x.trim());
    const titulo = partes[0] || 'AO VIVO DO BAILE DE MASCARAS!';
    const comentario = partes[1] || 'Gente olha esse visual, Paris inteira ta assistindo!!';

    const png = await gerarPrintLive({
      user: perf.user, titulo, comentario,
      avatarBuffer: perf.avatarBuffer, avatarUrl: perf.avatarUrl, fotoBuffer
    });
    if (png) {
      await sock.sendMessage(from, { image: png, caption: `📡 *${perf.user}* está *AO VIVO*! _Responda para aparecer no chat da live!_` }, { quoted: msg });
    }
    return true;
  }

  // ==================== 6. PRINT PLANTÃO DE NOTÍCIAS (!noticiaprint / !plantao) ====================
  if (cmd === 'noticiaprint' || cmd === 'plantao') {
    const fotoBuffer = await extrairFotoAnexa(msg);
    const partes = textoArg.split('|').map(x => x.trim());
    const manchete = partes[0] || 'ALERTA EM PARIS: MOVIMENTACAO SUSPEITA!';
    const texto = partes[1] || 'Nossa equipe acompanha ao vivo os acontecimentos na capital francesa.';
    const png = await gerarPrintNoticia({ portal: 'TVi PARIS · PLANTAO AO VIVO', manchete, texto, fotoBuffer });
    if (png) {
      await sock.sendMessage(from, { image: png, caption: `📡 *PLANTÃO TVi PARIS* · _Comente respondendo esta notícia!_` }, { quoted: msg });
    }
    return true;
  }

  // ==================== 7. IA AUTOMÁTICA DE REDES (!iaredes) & POSTS IA NA HORA ====================
  if (cmd === 'iaredes' || cmd === 'iaparis') {
    if (!from.endsWith('@g.us')) {
      await sock.sendMessage(from, { text: decorarNatal('IA de Redes', '◈ Use este comando dentro do grupo de Instagram / X!') }, { quoted: msg });
      return true;
    }
    const ehAdm = await ehAdminGrupo(sock, from, sender, msg);
    if (!ehAdm) {
      await sock.sendMessage(from, { text: decorarNatal('Acesso Restrito · ADMs', '🔒 Apenas ADMs podem configurar a IA automática das redes!') }, { quoted: msg });
      return true;
    }

    const db = loadDB('iaredes_cfg', {});
    if (!db[from]) db[from] = { ativo: false, modo: 'print', intervaloMin: 25, minMsgs: 8 };
    const sub = (args[0] || 'status').toLowerCase();

    if (sub === 'on' || sub === 'ativar' || sub === 'ligar') {
      db[from].ativo = true;
      saveDB('iaredes_cfg', db);
      await sock.sendMessage(from, {
        text: decorarNatal(
          'IA das Redes ATIVADA! 🌌',
          `✦ Portais de Paris (*TVi*, *Ladyblog*, *Fofocas do Sena*, *Fã-Clubes* e cidadãos) agora vão postar automaticamente neste grupo!\n\n` +
          `◈ *Formato atual:* ${db[from].modo} _(mude com !iaredes modo print | placa | misto)_\n` +
          `◈ *Intervalo:* ${db[from].intervaloMin} min _(mude com !iaredes intervalo 20)_\n` +
          `◈ *Post na hora:* *!tweetia [tema]* · *!noticiaia [tema]* · *!fofocaia* · *!faclubeia*`
        )
      }, { quoted: msg });
      return true;
    }
    if (sub === 'off' || sub === 'desativar' || sub === 'desligar') {
      db[from].ativo = false;
      saveDB('iaredes_cfg', db);
      await sock.sendMessage(from, { text: decorarNatal('IA das Redes Desativada', '◈ Posts automáticos pausados neste grupo.') }, { quoted: msg });
      return true;
    }
    if (sub === 'modo' && ['print', 'placa', 'misto'].includes((args[1] || '').toLowerCase())) {
      db[from].modo = args[1].toLowerCase();
      saveDB('iaredes_cfg', db);
      await sock.sendMessage(from, { text: decorarNatal('Modo Salvo!', `✦ Formato dos posts da IA definido para: *${db[from].modo}*!`) }, { quoted: msg });
      return true;
    }
    if (sub === 'intervalo' || sub === 'tempo') {
      db[from].intervaloMin = Math.max(5, Math.min(240, parseInt(args[1], 10) || 25));
      saveDB('iaredes_cfg', db);
      await sock.sendMessage(from, { text: decorarNatal('Intervalo Salvo!', `⏱️ Posts automáticos ajustados para a cada *${db[from].intervaloMin} minutos*.`) }, { quoted: msg });
      return true;
    }
    await sock.sendMessage(from, {
      text: decorarNatal('Status · IA de Redes', `◈ *Automático:* ${db[from].ativo ? '🟢 ON' : '🔴 OFF'}\n◈ *Modo:* ${db[from].modo}\n◈ *Intervalo:* ${db[from].intervaloMin} min\n› Use: *!iaredes on* · *!iaredes off* · *!iaredes modo print/placa/misto*`)
    }, { quoted: msg });
    return true;
  }

  if (['tweetia', 'noticiaia', 'fofocaia', 'faclubeia', 'postia'].includes(cmd)) {
    const mapaTipo = { noticiaia: 'noticia', fofocaia: 'fofoca', faclubeia: 'faclube' };
    const modo = args[0]?.toLowerCase() === 'placa' ? 'placa' : 'print';
    const temaFinal = args[0]?.toLowerCase() === 'placa' ? args.slice(1).join(' ') : textoArg;
    await enviarPostPortal(sock, from, msg, { tipoForcado: mapaTipo[cmd] || '', tema: temaFinal, modo });
    return true;
  }

  // ==================== 8. TEMPLATES DECORADOS PRONTOS ====================
  const templates = {
    modelotweet: `୨୧ 𓂃 ࣪˖ ִֶָ 🪶 𓆩◈𓆪 𝓨⍺ᥒց 𝖃 · 𝓣𝗐ᧉᧉ𝗍 𓆩✦𓆪 ִֶָ˖ ࣪ 𓂃 ୨୧\nꐎꐎ ☾ ︵͡⌒ ﹗ *Nome* · _@user_ · _agora_ ⋆\n\n> Escreva seu tweet aqui...\n\n╰ 𓂃 🌌 💬 Responda · 🔁 RT · 💠 Curta (｡•̀ᴗ-)✧ »`,
    modelofeed: `୨୧ 𓂃 ࣪˖ ִֶָ 📸 𓆩◈𓆪 𝓨⍺ᥒց 𝕲ɾ⍺ꭑ · 𝓕ᧉᧉᑯ 𓆩✦𓆪 ִֶָ˖ ࣪ 𓂃 ୨୧\nꐎꐎ ☾ ︵͡⌒ ﹗ *@user* · _Paris, França_\n\n> *𝓛ᧉցᧉᥒᑯ⍺:* Escreva aqui...\n> *𝓗⍺𝘀𝗁𝗍⍺ց𝘀:* #YangNet #Paris\n\n╰ 𓂃 💠 Curta na reação · Comente respondendo ( ˘͈ ᵕ ˘͈ ) »`,
    modelostory: `ꫂ᷼ ♱ᩙ ࡙ 🌃 𓆩❖𓆪 𝓢𝗍᪈ɾ𝗒 · 24𝗁 𓆩☾𓆪 ࡙ ♱ᩙ ꫂ᷼\nꐎꐎ ☾ ︵͡⌒ ﹗ *@user* · _agora_ ⋆\n\n> « Frase rápida ou música do story... » 🎶\n\n╰ 𓂃 🔮 Responda para mandar Direct (¬‿¬ ) »`,
    modelodm: `ꫂ᷼ ♱ᩙ ࡙ 🔮 𓆩❖𓆪 𝓨⍺ᥒց 𝕹ᧉ𝗍 · 𝓓𝓜 / 𝓟𝓥 𓆩☾𓆪 ࡙ ♱ᩙ ꫂ᷼\nꐎꐎ ☾ ︵͡⌒ ﹗ *De:* @seu.user ⟶ *Para:* @destino ⋆\n\n> « Mensagem privada aqui... »\n\n╰ 𓂃 🧿 _Apenas o destinatário lê em RP_ (¬‿¬ ) »`,
    modelolive: `ꫂ᷼ ♱ᩙ ࡙ 🌃 𓆩❖𓆪 𝓨⍺ᥒց 𝕹ᧉ𝗍 · 𝓐𝓞 𝓥𝓘𝓥𝓞 𓆩✦𓆪 ࡙ ♱ᩙ ꫂ᷼\nꐎꐎ ☾ ︵͡⌒ ﹗ *@user* iniciou uma live · _👁️ 1,2K assistindo_ ⋆\n\n> *Título:* ...\n> *Cena:* ...\n\n╰ 𓂃 🔮 Responda para comentar no chat da live (✧ω✧) »`,
    modelothread: `୨୧ 𓂃 ࣪˖ ִֶָ 🌌 𓆩◈𓆪 𝓨⍺ᥒց 𝖃 · 𝓣𝗁ɾᧉ⍺ᑯ (𝓕ꪱ᪈) 𓆩✦𓆪 ִֶָ˖ ࣪ 𓂃 ୨୧\nꐎꐎ ☾ ︵͡⌒ ﹗ *Nome* · _@user_ · _1/3_ ⋆\n\n> 1️⃣ Abertura do fio...\n> 2️⃣ Desenvolvimento...\n> 3️⃣ Conclusão!\n\n╰ 𓂃 💠 #YangNet #TrendingParis »`,
    modeloperfil: `୨୧ 𓂃 ࣪˖ ִֶָ 🌌 𓆩◈𓆪 𝓟ᧉɾ𝖿ꪱℓ 𝓞𝖿ꪱᥴꪱ⍺ℓ · 𝓨⍺ᥒց 𝕹ᧉ𝗍 𓆩✦𓆪 ִֶָ˖ ࣪ 𓂃 ୨୧\nꐎꐎ ☾ ︵͡⌒ ﹗ *Nome* · _@user_ 💠\n\n> *Bio:* ...\n> *Seguidores:* 000 · *Seguindo:* 000\n> *Cidade:* Paris, França\n\n╰ 𓂃 🪻 (｡•̀ᴗ-)✧ »`
  };
  if (templates[cmd]) {
    await sock.sendMessage(from, { text: templates[cmd] }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = { handleRedesSociaisRP, processarIARedesAuto, ALL_REDES_COMMANDS };
