const fs = require('fs');
const path = require('path');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { loadDB, saveDB } = require('../utils/db');
const { resolverJidUnificado, acharOuMigrarRegistro, resolverNomeLimpo, ehLidBruto } = require('../utils/jidResolver');
const { decorarNatal, escolher } = require('../utils/natal');
const { chamarLLMReal } = require('../utils/kwamiAI');
const { extrairFrameVideo, compilarTweetVideoGif } = require('../utils/mediaEngine');
const { parseCamposPostInteligente } = require('../utils/smartPostParser');
const { gerarPrintInstaPost, gerarPrintInstaStory, gerarPrintInstaStoryRepost, gerarPrintComentariosInsta_V31, gerarPrintTikTok } = require('../utils/socialTemplates');
const { gerarCardNaoDeNemAgua, gerarCardMemeFotoV26, gerarCardCasalPerfeito, MEME_TEMPLATES_V26, gerarCardUniversalAuto } = require('../utils/cardsV23');
const {
  obterAvatarPersonaIA,
  gerarPrintPerfilX_V24,
  gerarPrintPerfilInsta_V24,
  gerarPrintPerfilTikTok_V24,
  gerarPrintPerfilWhatsApp_V24,
  gerarPrintTweetThreadV24,
  gerarPrintTimelineV24,
  gerarPrintDMInterativaV24,
  gerarPrintEncontrarPessoasV24,
  gerarPrintWhatsAppChatV24,
  gerarPrintEnqueteX_V28,
  gerarPrintTendenciasX_V28,
  gerarPrintChatAnonimoX_V28,
  gerarPrintQuoteTweetV28,
  lerBufPath
} = require('../utils/socialRenderV24');

const REDES_DIR = path.join(__dirname, '..', 'assets', 'redes_perfis');
const REDES_POSTS_DIR = path.join(__dirname, '..', 'assets', 'redes_posts');
if (!fs.existsSync(REDES_DIR)) fs.mkdirSync(REDES_DIR, { recursive: true });
if (!fs.existsSync(REDES_POSTS_DIR)) fs.mkdirSync(REDES_POSTS_DIR, { recursive: true });

const ALL_REDES_V23_COMMANDS = [
  // Perfis individuais por rede (X, Instagram, TikTok, WhatsApp)
  'criarperfilx', 'criarperfiltr', 'criarperfiltwitter', 'criarperfilinsta', 'criarperfiltiktok', 'criarperfilzap', 'criarconta2', 'trocarconta', 'conta1', 'conta2', 'minhascontas', 'apagarconta2',
  'verperfilx', 'verperfilinsta', 'verperfiltiktok', 'verperfilzap', 'meuperfilrede',
  // Personalização completa das redes (suporta emojis & caracteres Tumblr!)
  'setavatarrede', 'setbannerx', 'setbiorede', 'setbiox', 'setbioinsta', 'setbiotiktok', 'setbiozap',
  'setnomex', 'setnomeinsta', 'setnometiktok', 'setnomezap',
  'setarrobax', 'setarrobainsta', 'setarrobatiktok',
  'setnascimentox', 'setlocalx', 'setlinkx', 'setseguidores', 'setseguindo',
  'setverificado', 'setcorverificado', 'setnotainsta', 'setmusicainsta', 'setpronomeinsta', 'setcategoria', 'setdestaques', 'settemaapp',
  // Postar (sem limite de chars, foto/vídeo/áudio), Republicar, Responder & Curtir
  'tweet', 'tuitar', 'postarx', 'postarinsta', 'postarstory', 'repostarstory', 'repostarinsta', 'comentarinsta', 'comentariosinsta', 'vercomentarios', 'abacomentarios', 'comousarredes', 'ajudaredes', 'guiaredes', 'postartiktok', 'publicarvideo', 'postfacil',
  'respondertwitter', 'responderx', 'comentartweet', 'republicar', 'retweet', 'curtirtweet', 'curtirpost', 'tweetia', 'citartweet', 'quote', 'enquetex', 'tendenciasx', 'chataleatorio', 'omegleprint', 'dislike', 'descurtir', 'disliketweet', 'dislikepost', 'addfoto2', 'addimagem', 'editartweet', 'editartw', 'editarresposta', 'apagartweet', 'deletartweet', 'customtweet', 'personalizartweet', 'metricastweet',
  // Timeline Interativa (Real + IA) para X, Instagram e TikTok!
  'timeline', 'timelinex', 'rolartimeline', 'rolarx', 'rolarinsta', 'rolartiktok', 'foru', 'timelineinsta', 'feedinsta', 'timelinetiktok', 'fyptiktok', 'recuperarperfil',
  // IAs comentando nos tweets como pessoas reais
  'iacomentarios', 'comentariosia',
  // Encontrar Pessoas & Seguir
  'encontrarpessoas', 'seguir', 'deixardeseguir', 'seguidores',
  // DM Interativa entre 2 pessoas + WhatsApp Chat Interativo
  'dm', 'dmfacil', 'responderdm', 'verdm', 'limpardm',
  'zapchat', 'responderzap',
  // Desativar / Ativar texto embaixo das imagens geradas das redes!
  'textoredes', 'semlegenda', 'comlegenda',
  // Memes & Cards Sociais
  'naodenemagua', 'nemagua', 'proibidowater', 'procuradovivo', 'presopolicial', 'cadeia', 'passaportevip', 'carteirinha', 'trouxacertificado', 'cancelado', 'lenda', 'fofoqueiro', 'sumido', 'casalperfeito', 'boletim', 'multasocial', 'certidaovip', 'nota10'
];

// Estado em RAM para acesso rápido + persistência em DB para Timeline & DMs!
const ultimosTweetsGrupo = new Map(); // from -> tweetObj
const ultimoInstaGrupo = new Map();   // from -> instaPostObj
const instaPorMsgId = new Map();      // msgId -> instaPostObj
const tweetsPorMsgId = new Map();     // msgId -> tweetObj
const ultimaDmGrupo = new Map();      // from -> dmKey
const dmsPorMsgId = new Map();        // msgId -> dmKey
const ultimoZapGrupo = new Map();     // from -> { titulo, mensagens }
const timelineCursorMap = new Map();  // from -> { rede: 'x', pagina: 1 }

const PERSONAS_IA_COMENTARIOS = [
  { nome: '✧ 𝓒𝓵𝓪𝓻𝓪 (｡•̀ᴗ-)✧', arroba: '@clarinha_off', jeito: 'engraçada, jovem brasileira do Twitter, usa gírias naturais tipo "mano", "socorro", "real"' },
  { nome: '★ 𝑷𝒆𝒅𝒓𝒐 ︴⚡',      arroba: '@pedro_real01', jeito: 'sarcástico leve e bem-humorado, faz piadas inteligentes curtas' },
  { nome: '୨ৎ 𝒮𝑜𝒻𝒾𝒶 ⋆｡°',      arroba: '@sofi.vibes',   jeito: 'animada, empática e expressiva com emojis' },
  { nome: '❖ 𝐋𝐮𝐜𝐚𝐬.𝐞𝐱𝐞',       arroba: '@lucaz_br',     jeito: 'direto, opinativo de forma divertida e curiosa' },
  { nome: '♡ 𝓑𝓲𝓪 ᵕ̈',          arroba: '@bianca_txt',   jeito: 'dramática de brincadeira estilo fã-clube do Twitter' }
];

const CONTAS_IA_TIMELINE = [
  { nome: '📺 𝐂𝐞𝐧𝐭𝐫𝐚𝐥 𝐍𝐞𝐰𝐬 ✦',    arroba: '@CentralNewsBR', tema: 'notícia rápida de tecnologia, cultura pop ou curiosidade mundial' },
  { nome: '🎬 𝑪𝒊𝒏𝒆 & 𝑺𝒆́𝒓𝒊𝒆𝒔 ★',    arroba: '@CineSeriesOfc', tema: 'comentário sobre filmes, séries e estreias' },
  { nome: '✦ 𝒟𝓊𝒹𝒶 𓂃 ࣪˖',          arroba: '@dudinha_txt',   tema: 'desabafo engraçado e cotidiano do dia a dia' },
  { nome: '⚡ 𝑹𝒂𝒇𝒂𝒆𝒍 (✧ω✧)',       arroba: '@rafa_play',     tema: 'opinião divertida sobre games, música ou rotina' },
  { nome: '♪ 𝓜𝓾𝓷𝓭𝓸 𝓜𝓾́𝓼𝓲𝓬𝓪 ∞',     arroba: '@MundoMusicaBR', tema: 'novidade ou pergunta sobre músicas e artistas' },
  { nome: '🍳 𝑪𝒉𝒆𝒇 𝒆𝒎 𝑪𝒂𝒔𝒂 ✧',     arroba: '@ChefEmCasa',    tema: 'dica rápida de receita ou comida gostosa' },
  { nome: '✈️ 𝑽𝒊𝒂𝒈𝒆𝒏𝒔 𝑩𝑹 ⋆',       arroba: '@ViagensBR',     tema: 'lugar incrível para conhecer e curiosidade de viagem' },
  { nome: '🌸 𝑬𝒔𝒕𝒆́𝒕𝒊𝒄𝒂 𝑫𝒊𝒂́𝒓𝒊𝒂 ୨ৎ', arroba: '@EsteticaDiaria',tema: 'inspiração de arte, fotografia ou estilo' }
];

function numLimpo(j) {
  return String(j || '').split('@')[0].split(':')[0].replace(/\D/g, '');
}

function desembrulhar(raw) {
  let m = raw;
  if (!m) return null;
  if (m.ephemeralMessage?.message) m = m.ephemeralMessage.message;
  if (m.viewOnceMessage?.message) m = m.viewOnceMessage.message;
  if (m.viewOnceMessageV2?.message) m = m.viewOnceMessageV2.message;
  return m;
}

async function baixarMidiaQualquer(msg) {
  const m = desembrulhar(msg.message);
  const quoted = desembrulhar(m?.extendedTextMessage?.contextInfo?.quotedMessage);
  for (const f of [m, quoted].filter(Boolean)) {
    if (f.imageMessage) {
      const stream = await downloadContentFromMessage(f.imageMessage, 'image');
      let buf = Buffer.from([]);
      for await (const c of stream) buf = Buffer.concat([buf, c]);
      return { tipo: 'image', buffer: buf };
    }
    if (f.videoMessage) {
      const stream = await downloadContentFromMessage(f.videoMessage, 'video');
      let buf = Buffer.from([]);
      for await (const c of stream) buf = Buffer.concat([buf, c]);
      const frame = await extrairFrameVideo(buf, 'mp4');
      const segs = Number(f.videoMessage.seconds || 15);
      const dur = `${Math.floor(segs / 60)}:${String(segs % 60).padStart(2, '0')}`;
      return { tipo: 'video', buffer: buf, frameBuf: frame, duracao: dur };
    }
    if (f.audioMessage) {
      const segs = Number(f.audioMessage.seconds || 10);
      const dur = `${Math.floor(segs / 60)}:${String(segs % 60).padStart(2, '0')}`;
      return { tipo: 'audio', duracao: dur };
    }
  }
  return null;
}


/**
 * Lê mídia SOMENTE da mensagem atual (ou da mensagem respondida APENAS se ela NÃO for um print de tweet/DM do bot!)
 * Corrige definitivamente o bug onde responder um tweet colocava o print do tweet dentro do comentário!
 */
async function baixarMidiaParaRespostaTweet(msg, sock, tweetsPorMsgIdMap) {
  const m = desembrulhar(msg.message);
  const quotedInfo = m?.extendedTextMessage?.contextInfo;
  const quoted = desembrulhar(quotedInfo?.quotedMessage);
  const qId = quotedInfo?.stanzaId;
  const botNum = numLimpo(sock?.user?.id || '');
  const qPartNum = numLimpo(quotedInfo?.participant || '');
  const ehQuotedDoBot = Boolean((qId && tweetsPorMsgIdMap.has(qId)) || (botNum && qPartNum && qPartNum === botNum));

  // Se o usuário respondeu o próprio print do tweet do bot, SÓ lê mídia anexada na mensagem NOVA do usuário!
  const fontes = ehQuotedDoBot ? [m].filter(Boolean) : [m, quoted].filter(Boolean);
  for (const f of fontes) {
    if (f.imageMessage) {
      const stream = await downloadContentFromMessage(f.imageMessage, 'image');
      let buf = Buffer.from([]);
      for await (const c of stream) buf = Buffer.concat([buf, c]);
      return { tipo: 'image', buffer: buf };
    }
    if (f.videoMessage) {
      const stream = await downloadContentFromMessage(f.videoMessage, 'video');
      let buf = Buffer.from([]);
      for await (const c of stream) buf = Buffer.concat([buf, c]);
      const frame = await extrairFrameVideo(buf, 'mp4');
      const segs = Number(f.videoMessage.seconds || 15);
      const dur = `${Math.floor(segs / 60)}:${String(segs % 60).padStart(2, '0')}`;
      return { tipo: 'video', buffer: buf, frameBuf: frame, duracao: dur };
    }
    if (f.audioMessage) {
      const segs = Number(f.audioMessage.seconds || 10);
      const dur = `${Math.floor(segs / 60)}:${String(segs % 60).padStart(2, '0')}`;
      return { tipo: 'audio', duracao: dur };
    }
  }
  return null;
}


async function baixarAteDuasFotos(msg, sock, botMsgMap = null) {
  const m = desembrulhar(msg.message);
  const qInfo = m?.extendedTextMessage?.contextInfo;
  const q = desembrulhar(qInfo?.quotedMessage);
  const qId = qInfo?.stanzaId;
  const botNum = numLimpo(sock?.user?.id || '');
  const qPartNum = numLimpo(qInfo?.participant || '');
  const ehQuotedBot = Boolean((qId && botMsgMap && botMsgMap.has(qId)) || (botNum && qPartNum && qPartNum === botNum));

  const fontes = ehQuotedBot ? [m].filter(Boolean) : [m, q].filter(Boolean);
  const fotos = [];
  let video = null;
  let audio = null;

  for (const f of fontes) {
    if (f.imageMessage) {
      const stream = await downloadContentFromMessage(f.imageMessage, 'image');
      let b = Buffer.from([]);
      for await (const c of stream) b = Buffer.concat([b, c]);
      if (b.length > 200) fotos.push(b);
    } else if (f.videoMessage && !video) {
      const stream = await downloadContentFromMessage(f.videoMessage, 'video');
      let b = Buffer.from([]);
      for await (const c of stream) b = Buffer.concat([b, c]);
      const frame = await extrairFrameVideo(b, 'mp4');
      const segs = Number(f.videoMessage.seconds || 10);
      const dur = `${Math.floor(segs / 60)}:${String(segs % 60).padStart(2, '0')}`;
      video = { buffer: b, frameBuf: frame, duracao: dur, segundos: segs };
    } else if (f.audioMessage && !audio) {
      const segs = Number(f.audioMessage.seconds || 10);
      const dur = `${Math.floor(segs / 60)}:${String(segs % 60).padStart(2, '0')}`;
      audio = { duracao: dur };
    }
  }
  return { fotos, video, audio };
}

function criarEsqueletoConta(sender, nomeSeguro, slotNum = 1) {
  const cleanBase = String(nomeSeguro || 'usuario')
    .toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9._]/g, '').slice(0, 15) || `user${Math.floor(Math.random() * 8999) + 1000}`;
  const suf = slotNum === 2 ? '2' : '';
  return {
    id: sender,
    slot: slotNum,
    nome: nomeSeguro,
    nomeX: nomeSeguro,
    nomeInsta: nomeSeguro,
    nomeTiktok: nomeSeguro,
    nomeZap: nomeSeguro,
    arrobaX: `@${cleanBase}${suf}`,
    arrobaInsta: `${cleanBase}${suf}`,
    arrobaTiktok: `@${cleanBase}${suf}`,
    bio: 'Perfil oficial',
    bioX: 'Perfil oficial no X',
    bioInsta: 'Perfil oficial no Instagram',
    bioTiktok: 'Criando vídeos incríveis',
    bioZap: 'Disponível',
    notaInsta: '',
    musicaInsta: '',
    pronomeInsta: '',
    localX: '',
    linkX: '',
    nasceu: '',
    entrou: 'dezembro 2026',
    seguindo: String(Math.floor(Math.random() * 120) + 20),
    seguidores: String(Math.floor(Math.random() * 400) + 50),
    seguidoresIds: [],
    seguindoIds: [],
    verificado: false,
    verificadoManualDono: false,
    postsCount: 0,
    categoriaInsta: 'Criador de conteúdo digital',
    destaquesInsta: ['Destaques', 'Edits', 'Favoritos', 'Momentos'],
    corVerificado: 'azul',
    temaClaro: false,
    avatarPath: null,
    bannerPath: null,
    ultimoPost: null,
    criadoManualmente: false
  };
}

function getGrupoPerfisDB(from) {
  const allDb = loadDB('redes_perfis_por_grupo_v27', {});
  const gKey = from || 'global';
  if (!allDb[gKey]) allDb[gKey] = {};
  return { allDb, gKey, db: allDb[gKey] };
}

function salvarGrupoPerfisDB(allDb) {
  saveDB('redes_perfis_por_grupo_v27', allDb);
}

/**
 * Retorna a CONTA ATIVA (1 ou 2) do usuário EXCLUSIVAMENTE para o grupo atual!
 */
function getPerfilRede(db, rawSender, pushName, forcarSlot = null) {
  const { chave: sender, reg: existente } = acharOuMigrarRegistro(db, rawSender);
  const nomeSeguro = (!ehLidBruto(pushName) && pushName && pushName !== 'Visitante') ? pushName : resolverNomeLimpo(rawSender, 'Usuário');

  if (!existente) {
    db[sender] = criarEsqueletoConta(sender, nomeSeguro, 1);
  }
  const raiz = db[sender];
  raiz.id = sender;
  if (!raiz.contaAtiva) raiz.contaAtiva = 1;
  if (!raiz.contas) raiz.contas = {};

  const slot = forcarSlot || raiz.contaAtiva || 1;
  if (slot === 2 && raiz.contas[2]) {
    const c2 = raiz.contas[2];
    c2.id = sender;
    c2.slot = 2;
    if (!Array.isArray(c2.seguidoresIds)) c2.seguidoresIds = [];
    if (!Array.isArray(c2.seguindoIds)) c2.seguindoIds = [];
    if (typeof c2.postsCount !== 'number') c2.postsCount = 0;
    if (!c2.verificadoManualDono && c2.postsCount < 10) c2.verificado = false;
    return c2;
  }

  // Slot 1 = própria raiz (100% compatível com perfis antigos!)
  raiz.slot = 1;
  if (!raiz.nomeX || ehLidBruto(raiz.nomeX)) raiz.nomeX = nomeSeguro;
  if (!raiz.nomeInsta || ehLidBruto(raiz.nomeInsta)) raiz.nomeInsta = nomeSeguro;
  if (!raiz.nomeTiktok || ehLidBruto(raiz.nomeTiktok)) raiz.nomeTiktok = nomeSeguro;
  if (!raiz.nomeZap || ehLidBruto(raiz.nomeZap)) raiz.nomeZap = nomeSeguro;
  if (!raiz.bioX) raiz.bioX = raiz.bio || 'Perfil oficial no X';
  if (!raiz.bioInsta) raiz.bioInsta = raiz.bio || 'Perfil oficial no Instagram';
  if (!raiz.bioTiktok) raiz.bioTiktok = raiz.bio || 'Criando vídeos';
  if (!raiz.bioZap) raiz.bioZap = 'Disponível';
  if (!Array.isArray(raiz.seguidoresIds)) raiz.seguidoresIds = [];
  if (!Array.isArray(raiz.seguindoIds)) raiz.seguindoIds = [];
  if (typeof raiz.postsCount !== 'number') raiz.postsCount = 0;
  if (!raiz.verificadoManualDono && raiz.postsCount < 10) raiz.verificado = false;
  return raiz;
}


/**
 * REGRA v31: Em TODAS as redes sociais (X, Instagram, TikTok), o selo verificado
 * só é conquistado automaticamente quando a pessoa atinge 10 posts (ou concedido pelo dono)!
 */
function registrarPostEVerificar(perf, allDb) {
  perf.postsCount = (Number(perf.postsCount) || 0) + 1;
  let desbloqueouAgora = false;
  if (!perf.verificado && perf.postsCount >= 10) {
    perf.verificado = true;
    desbloqueouAgora = true;
  }
  salvarGrupoPerfisDB(allDb);
  return {
    postsCount: perf.postsCount,
    verificado: Boolean(perf.verificado),
    desbloqueouAgora,
    avisoVerificado: desbloqueouAgora
      ? `\n🎉 *PARABÉNS!! Você bateu 10 posts e DESBLOQUEOU O SELO VERIFICADO ✓ em todas as redes!*`
      : (!perf.verificado ? `\n✦ Progresso Verificado: *${perf.postsCount}/10 posts*` : '')
  };
}

function textoLegendaRedesAtivo(from) {
  const cfg = loadDB('redes_cfg_v24', {});
  if (cfg[from]?.semLegenda === true) return false;
  return true;
}

function iaComentariosAtivo(from) {
  const cfg = loadDB('redes_cfg_v24', {});
  return Boolean(cfg[from]?.iaComentarios);
}

/**
 * Converte menções @5521... do WhatsApp no texto para o @arroba bonito do perfil da pessoa!
 */
function resolverMencoesParaArrobas(texto, msg, db) {
  let out = String(texto || '');
  const m = desembrulhar(msg.message);
  const mencoes = m?.extendedTextMessage?.contextInfo?.mentionedJid || [];
  for (const jid of mencoes) {
    const num = numLimpo(jid);
    if (!num) continue;
    const unif = resolverJidUnificado(jid);
    const pAlvo = db[unif] || db[jid] || Object.values(db).find(x => numLimpo(x?.id) === num);
    let arrobaLimpa = pAlvo?.arrobaX || '';
    if (!arrobaLimpa) {
      const nm = resolverNomeLimpo(jid, 'membro');
      const slug = String(nm).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9._]/g, '').slice(0, 16) || 'membro';
      arrobaLimpa = '@' + slug;
    }
    if (!arrobaLimpa.startsWith('@')) arrobaLimpa = '@' + arrobaLimpa;
    arrobaLimpa = arrobaLimpa.replace(/\s+/g, '');
    out = out.replace(new RegExp(`@${num}`, 'g'), arrobaLimpa);
  }
  return out;
}

function salvarPostNaTimeline(from, rede, postObj) {
  const tlDb = loadDB('redes_timeline_v24', {});
  if (!tlDb[from]) tlDb[from] = { seq: 1, x: [], insta: [], tiktok: [] };
  if (!Array.isArray(tlDb[from][rede])) tlDb[from][rede] = [];
  const idNum = tlDb[from].seq++;
  const reg = {
    idNum,
    rede,
    autorJid: postObj.autorJid || '',
    nome: postObj.nome,
    arroba: postObj.arroba,
    texto: postObj.texto,
    fotoPath: postObj.fotoPath || null,
    avatarPath: postObj.avatarPath || null,
    ehVideo: Boolean(postObj.ehVideo),
    duracao: postObj.duracao || '',
    horaData: postObj.horaData || 'Agora',
    views: postObj.views || `${Math.floor(Math.random() * 90) + 8}K`,
    likes: postObj.likes || Math.floor(Math.random() * 500) + 15,
    rts: postObj.rts || 0,
    coments: 0,
    isIA: Boolean(postObj.isIA),
    ts: Date.now()
  };
  tlDb[from][rede].push(reg);
  if (tlDb[from][rede].length > 50) tlDb[from][rede] = tlDb[from][rede].slice(-50);
  saveDB('redes_timeline_v24', tlDb);
  return reg;
}

async function gerarComentariosIAParaTweet(tweetObj, qtd = 2) {
  const escolhidas = [...PERSONAS_IA_COMENTARIOS].sort(() => Math.random() - 0.5).slice(0, qtd);
  const sys =
    `Você simula comentários realistas de usuários brasileiros comuns no X/Twitter respondendo ao post de ${tweetObj.nome} (${tweetObj.arroba}):\n"${tweetObj.texto}"\n` +
    `Crie exatamente ${qtd} respostas curtas, espontâneas e divertidas (máx 110 chars cada) usando estes perfis:\n` +
    escolhidas.map((p, i) => `${i + 1}) ${p.nome} (${p.arroba}) — estilo: ${p.jeito}`).join('\n') +
    `\nNUNCA cite nomes de grupos específicos. Retorne APENAS JSON array:\n[{"nome":"...","arroba":"@...","texto":"..."}]`;

  const raw = await chamarLLMReal(sys, [], tweetObj.texto);
  if (raw) {
    try {
      const m = raw.match(/\[[\s\S]*\]/);
      if (m) {
        const arr = JSON.parse(m[0]);
        if (Array.isArray(arr) && arr.length) {
          return arr.slice(0, qtd).map((c, idx) => ({
            nome: String(c.nome || escolhidas[idx]?.nome || 'usuário'),
            arroba: String(c.arroba || escolhidas[idx]?.arroba || '@user'),
            texto: String(c.texto || 'kkkk amei isso!'),
            tempo: 'agora',
            isIA: true
          }));
        }
      }
    } catch {}
  }
  return escolhidas.map(p => ({
    nome: p.nome,
    arroba: p.arroba,
    texto: escolher(['mano eu não tava preparado pra ler isso hoje kkkk', 'pior que faz total sentido isso aí', 'salvei aqui porque tá bom demais 😂', 'alguém emoldura esse post pfvr']),
    tempo: 'agora',
    isIA: true
  }));
}

async function gerarPostsIATimeline(rede, qtd = 2) {
  const contas = [...CONTAS_IA_TIMELINE].sort(() => Math.random() - 0.5).slice(0, qtd);
  const sys =
    `Crie ${qtd} posts curtos, naturais e interessantes em português do Brasil para uma timeline do ${rede.toUpperCase()} (estilo pessoas reais e portais gerais de notícias/entretenimento). NUNCA mencione "house", "Yang House" ou "BCB".\n` +
    `Contas:\n${contas.map((c, i) => `${i + 1}) ${c.nome} (${c.arroba}) — ${c.tema}`).join('\n')}\n` +
    `Retorne APENAS JSON array:\n[{"nome":"...","arroba":"@...","texto":"..."}]`;
  const raw = await chamarLLMReal(sys, [], `Timeline ${rede}`);
  if (raw) {
    try {
      const m = raw.match(/\[[\s\S]*\]/);
      if (m) {
        const arr = JSON.parse(m[0]);
        if (Array.isArray(arr) && arr.length) return arr.slice(0, qtd);
      }
    } catch {}
  }
  return contas.map(c => ({
    nome: c.nome,
    arroba: c.arroba,
    texto: escolher([
      'Mais alguém sentiu que essa semana passou em velocidade 2x? #Cotidiano',
      'Curiosidade do dia: ouvir música enquanto estuda ou cria projetos aumenta o foco e reduz o estresse. 🎧',
      'Plantão Cultura: qual foi o melhor filme ou série que vocês assistiram este mês? Comentem aí! 🎬',
      'Atualização rápida: céu limpo e clima agradável hoje, ótimo dia para colocar os projetos em dia! ✨'
    ])
  }));
}

async function organizarPostLivreComIA(rede, textoLivre, perfilPadrao) {
  if (textoLivre.includes('|')) {
    const p = textoLivre.split('|').map(x => x.trim());
    return {
      nome: p[0] || perfilPadrao.nomeX,
      arroba: p[1] || perfilPadrao.arrobaX,
      texto: p.slice(2).join(' | ') || p[1] || p[0] || '',
      local: '',
      curtidas: `${Math.floor(Math.random() * 45) + 3}K`
    };
  }
  return {
    nome: rede === 'insta' ? perfilPadrao.nomeInsta : (rede === 'tiktok' ? perfilPadrao.nomeTiktok : perfilPadrao.nomeX),
    arroba: rede === 'insta' ? perfilPadrao.arrobaInsta : (rede === 'tiktok' ? perfilPadrao.arrobaTiktok : perfilPadrao.arrobaX),
    texto: textoLivre,
    local: '',
    curtidas: `${Math.floor(Math.random() * 35) + 2}.${Math.floor(Math.random() * 9)}K`
  };
}

/**
 * Gatilho natural sem prefixo: "respondertwitter <msg>"
 */
async function detectarResponderTwitterNatural(sock, from, msg, sender, pushName, texto) {
  const m = String(texto || '').trim().match(/^respondertwitter\s*([\s\S]*)/i);
  if (!m) return false;
  const resto = (m[1] || '').trim();
  const ctx = { sock, from, msg, sender, pushName, args: resto ? resto.split(/\s+/) : [], texto };
  return await handleRedesSociaisV23('respondertwitter', ctx);
}

async function enviarImagemSocial(sock, from, msg, pngBuf, captionTexto, mentions = undefined) {
  const mostrarTexto = textoLegendaRedesAtivo(from);
  const payload = { image: pngBuf };
  if (mostrarTexto && captionTexto) payload.caption = captionTexto;
  if (mentions && mentions.length) payload.mentions = mentions;
  return await sock.sendMessage(from, payload, { quoted: msg });
}

async function handleRedesSociaisV23(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_REDES_V23_COMMANDS.includes(cmd)) return false;

  const textoArgRaw = args.join(' ').trim();
  const { allDb, gKey, db } = getGrupoPerfisDB(from);
  const perf = getPerfilRede(db, sender, pushName);
  const textoArg = resolverMencoesParaArrobas(textoArgRaw, msg, db).replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');
  const safeId = `${from.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 18)}_${sender.replace(/[^a-zA-Z0-9]/g, '_')}_c${perf.slot || 1}`;
  const m = desembrulhar(msg.message);
  const quotedInfo = m?.extendedTextMessage?.contextInfo;
  const mentioned = quotedInfo?.mentionedJid?.[0] || quotedInfo?.participant || null;

  let waAvatarUrl = null;
  try { waAvatarUrl = await sock.profilePictureUrl(sender, 'image'); } catch {}

  // ==================== 0. ATIVAR/DESATIVAR LEGENDA EMBAIXO DAS IMAGENS + IA COMENTÁRIOS ====================
  if (['textoredes', 'semlegenda', 'comlegenda'].includes(cmd)) {
    const cfg = loadDB('redes_cfg_v24', {});
    if (!cfg[from]) cfg[from] = { semLegenda: false, iaComentarios: false };
    const a = (args[0] || '').toLowerCase();
    let sem = cfg[from].semLegenda;
    if (cmd === 'semlegenda' || a === 'off' || a === 'desativar') sem = true;
    else if (cmd === 'comlegenda' || a === 'on' || a === 'ativar') sem = false;
    else sem = !sem;
    cfg[from].semLegenda = sem;
    saveDB('redes_cfg_v24', cfg);
    await sock.sendMessage(from, {
      text: decorarNatal(
        `Textos das Imagens Sociais · ${sem ? 'DESATIVADOS (Limpo!)' : 'ATIVADOS'}`,
        sem
          ? '✦ Agora todos os prints de X/Twitter, Instagram, TikTok, DM e Perfis serão enviados *apenas como imagem limpa* (sem texto embaixo)! Reative com *!textoredes on*.'
          : '✦ Legendas abaixo dos prints sociais reativadas!'
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'iacomentarios') {
    const cfg = loadDB('redes_cfg_v24', {});
    if (!cfg[from]) cfg[from] = { semLegenda: false, iaComentarios: false };
    const a = (args[0] || '').toLowerCase();
    const novo = (a === 'on' || a === 'ligar') ? true : ((a === 'off' || a === 'desligar') ? false : !cfg[from].iaComentarios);
    cfg[from].iaComentarios = novo;
    saveDB('redes_cfg_v24', cfg);
    await sock.sendMessage(from, {
      text: decorarNatal(
        `Comentários IA nos Tweets · ${novo ? 'ATIVADOS ✦' : 'DESATIVADOS'}`,
        novo
          ? '🤖 Ativado! Agora, sempre que alguém postar um *!tweet*, personas de IA vão comentar automaticamente como pessoas reais no print!'
          : '◈ Comentários automáticos de IA desativados (você ainda pode chamar manualmente com *!comentariosia*).'
      )
    }, { quoted: msg });
    return true;
  }

  // ==================== 0B. SISTEMA DE 2 CONTAS POR GRUPO (!criarconta2 / !trocarconta / !conta1 / !conta2) ====================
  if (['criarconta2', 'trocarconta', 'conta1', 'conta2', 'minhascontas', 'apagarconta2'].includes(cmd)) {
    const { chave: unifK } = acharOuMigrarRegistro(db, sender);
    const raiz = db[unifK];

    if (cmd === 'minhascontas') {
      const c1 = raiz;
      const c2 = raiz.contas?.[2] || null;
      const txt =
        `👤 *Conta 1 ${(raiz.contaAtiva || 1) === 1 ? '(ATIVA ✓)' : ''}:*\n   *${c1.nomeX}* (${c1.arrobaX}) · Insta: @${c1.arrobaInsta}\n\n` +
        (c2
          ? `👤 *Conta 2 ${raiz.contaAtiva === 2 ? '(ATIVA ✓)' : ''}:*\n   *${c2.nomeX}* (${c2.arrobaX}) · Insta: @${c2.arrobaInsta}\n\n› Alterne quando quiser com *!trocarconta*, *!conta1* ou *!conta2*!`
          : `◈ Você ainda não criou sua 2ª conta neste grupo!\n› Crie com: *!criarconta2 Nome | @arroba | Bio*`);
      await sock.sendMessage(from, { text: decorarNatal('👥 Minhas Contas Neste Grupo', txt) }, { quoted: msg });
      return true;
    }

    if (cmd === 'apagarconta2') {
      if (!raiz.contas?.[2]) {
        await sock.sendMessage(from, { text: decorarNatal('Conta 2', '◈ Você não tem uma 2ª conta neste grupo!') }, { quoted: msg });
        return true;
      }
      delete raiz.contas[2];
      raiz.contaAtiva = 1;
      salvarGrupoPerfisDB(allDb);
      await sock.sendMessage(from, { text: decorarNatal('Conta 2 Apagada', '✦ Sua 2ª conta foi removida e você voltou automaticamente para a *Conta 1*!') }, { quoted: msg });
      return true;
    }

    if (cmd === 'trocarconta' || cmd === 'conta1' || cmd === 'conta2') {
      const alvoSlot = cmd === 'conta1' ? 1 : (cmd === 'conta2' ? 2 : ((raiz.contaAtiva || 1) === 1 ? 2 : 1));
      if (alvoSlot === 2 && !raiz.contas?.[2]) {
        await sock.sendMessage(from, { text: decorarNatal('Conta 2 Não Criada', '◈ Crie sua 2ª conta neste grupo primeiro com:\n*!criarconta2 Nome | @arroba | Bio*') }, { quoted: msg });
        return true;
      }
      raiz.contaAtiva = alvoSlot;
      salvarGrupoPerfisDB(allDb);
      const ativa = getPerfilRede(db, sender, pushName, alvoSlot);
      await sock.sendMessage(from, {
        text: decorarNatal(`🔄 Trocado para Conta ${alvoSlot}!`, `✦ Agora você está usando *${ativa.nomeX}* (${ativa.arrobaX}) neste grupo!\n› Veja com *!verperfilx* ou volte com *!trocarconta*.`)
      }, { quoted: msg });
      return true;
    }

    // !criarconta2 Nome | @arroba | Bio (aceita foto respondida!)
    if (!textoArgRaw) {
      await sock.sendMessage(from, {
        text: decorarNatal('✨ Criar 2ª Conta no Twitter/Redes', 'Crie sua 2ª conta exclusiva neste grupo:\n› *!criarconta2 Nome | @arroba | Bio*\n_(Responda uma foto junto para já definir o avatar da Conta 2!)_')
      }, { quoted: msg });
      return true;
    }
    let n = '', ar = '', bio = '';
    if (textoArgRaw.includes('|')) {
      [n, ar, bio] = textoArgRaw.split('|').map(x => x.trim());
    } else {
      const mAr = textoArgRaw.match(/@([^\s|]+)/);
      ar = mAr ? mAr[1] : '';
      const resto = textoArgRaw.replace(/@[^\s|]+/, '').trim().split(/\s+/);
      n = resto.slice(0, 2).join(' ');
      bio = resto.slice(2).join(' ');
    }
    const c2 = criarEsqueletoConta(unifK, n || `${pushName} 2`, 2);
    if (n) { c2.nome = n.slice(0, 40); c2.nomeX = c2.nome; c2.nomeInsta = c2.nome; c2.nomeTiktok = c2.nome; }
    if (ar) {
      const cl = ar.replace(/^@/, '').slice(0, 28);
      c2.arrobaX = '@' + cl; c2.arrobaInsta = cl; c2.arrobaTiktok = '@' + cl;
    }
    if (bio) { c2.bio = bio.slice(0, 160); c2.bioX = c2.bio; c2.bioInsta = c2.bio; c2.bioTiktok = c2.bio; }
    c2.criadoManualmente = true;

    const midiaC2 = await baixarMidiaQualquer(msg);
    if (midiaC2?.tipo === 'image') {
      const dest = path.join(REDES_DIR, `av_${gKey.replace(/[^a-zA-Z0-9]/g, '_').slice(0,18)}_${unifK.replace(/[^a-zA-Z0-9]/g, '_')}_c2.jpg`);
      fs.writeFileSync(dest, midiaC2.buffer);
      c2.avatarPath = dest;
    }
    if (!raiz.contas) raiz.contas = {};
    raiz.contas[2] = c2;
    raiz.contaAtiva = 2;
    salvarGrupoPerfisDB(allDb);
    return await handleRedesSociaisV23('verperfilx', { ...ctx, args: [] });
  }

  // ==================== 1. CRIAR PERFIL INDIVIDUAL POR REDE (X, INSTAGRAM, TIKTOK, WHATSAPP) ====================
  if (['criarperfilx', 'criarperfiltr', 'criarperfiltwitter', 'criarperfilinsta', 'criarperfiltiktok', 'criarperfilzap'].includes(cmd)) {
    const rede = cmd.includes('insta') ? 'insta' : (cmd.includes('tiktok') ? 'tiktok' : (cmd.includes('zap') ? 'zap' : 'x'));
    const titRede = { x: 'X / Twitter', insta: 'Instagram', tiktok: 'TikTok', zap: 'WhatsApp' }[rede];

    if (!textoArgRaw) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          `Criar Perfil · ${titRede}`,
          `Aceita *emojis e caracteres Tumblr* (ex: \`oioii★☻︴ ꫀׁׅܻ݊tׁׅᝯׁ֒\`)!\n\n` +
          `› *Formato:* *!${cmd} Nome | @arroba | Bio*\n` +
          `› *Exemplo:* *!${cmd} oioii★☻︴ | @meu_user | Vivendo a vida ✨*\n` +
          `_(Responda uma foto junto para já salvar como avatar!)_`
        )
      }, { quoted: msg });
      return true;
    }

    const midia = await baixarMidiaQualquer(msg);
    if (midia?.tipo === 'image') {
      const dest = path.join(REDES_DIR, `av_${safeId}.jpg`);
      fs.writeFileSync(dest, midia.buffer);
      perf.avatarPath = dest;
    }

    let n = '', ar = '', bio = '';
    if (textoArgRaw.includes('|')) {
      [n, ar, bio] = textoArgRaw.split('|').map(x => x.trim());
    } else {
      const mAr = textoArgRaw.match(/@([^\s|]+)/);
      ar = mAr ? mAr[1] : '';
      const resto = textoArgRaw.replace(/@[^\s|]+/, '').trim();
      const parts = resto.split(/\s+/);
      n = parts.slice(0, 2).join(' ');
      bio = parts.slice(2).join(' ');
    }

    perf.criadoManualmente = true;
    if (rede === 'x') {
      if (n) { perf.nomeX = n.slice(0, 40); perf.nome = perf.nomeX; }
      if (ar) perf.arrobaX = '@' + ar.replace(/^@/, '').slice(0, 28);
      if (bio) { perf.bioX = bio.slice(0, 160); perf.bio = perf.bioX; }
    } else if (rede === 'insta') {
      if (n) perf.nomeInsta = n.slice(0, 40);
      if (ar) perf.arrobaInsta = ar.replace(/^@/, '').slice(0, 28);
      if (bio) perf.bioInsta = bio.slice(0, 160);
    } else if (rede === 'tiktok') {
      if (n) perf.nomeTiktok = n.slice(0, 40);
      if (ar) perf.arrobaTiktok = '@' + ar.replace(/^@/, '').slice(0, 28);
      if (bio) perf.bioTiktok = bio.slice(0, 160);
    } else {
      if (n) perf.nomeZap = n.slice(0, 40);
      if (bio || ar) perf.bioZap = (bio || ar).slice(0, 140);
    }
    salvarGrupoPerfisDB(allDb);

    // Exibe o perfil PRÓPRIO da rede escolhida!
    const verCmd = { x: 'verperfilx', insta: 'verperfilinsta', tiktok: 'verperfiltiktok', zap: 'verperfilzap' }[rede];
    return await handleRedesSociaisV23(verCmd, { ...ctx, args: [] });
  }

  // ==================== 2. VISUALIZAR PERFIL PRÓPRIO DE CADA REDE (BUG CORRIGIDO!) ====================
  if (['verperfilx', 'verperfilinsta', 'verperfiltiktok', 'verperfilzap', 'meuperfilrede'].includes(cmd)) {
    const alvoJid = mentioned || sender;
    const alvoPerf = getPerfilRede(db, alvoJid, alvoJid === sender ? pushName : 'Usuário');
    let alvoAv = waAvatarUrl;
    if (alvoJid !== sender) { try { alvoAv = await sock.profilePictureUrl(alvoJid, 'image'); } catch { alvoAv = null; } }
    const avBuf = lerBufPath(alvoPerf.avatarPath);
    const tlDb = loadDB('redes_timeline_v24', {});
    const tlGrupo = tlDb[from] || { x: [], insta: [], tiktok: [] };

    if (cmd === 'verperfilinsta') {
      // Monta sugestões reais de "Encontrar pessoas" com outros perfis criados!
      const outros = Object.values(db)
        .filter(x => x.id && x.id !== alvoJid)
        .slice(0, 3)
        .map(x => ({
          nome: x.nomeInsta || x.nome,
          sub: `@${x.arrobaInsta || 'user'}`,
          avatarBuf: lerBufPath(x.avatarPath),
          avatarUrl: null
        }));
      const postsDoUser = (tlGrupo.insta || []).filter(p => p.autorJid === alvoJid).slice(-6).reverse().map(p => ({
        fotoBuf: lerBufPath(p.fotoPath), texto: p.texto
      }));
      const png = await gerarPrintPerfilInsta_V24({
        usuario: alvoPerf.arrobaInsta,
        nome: alvoPerf.nomeInsta,
        pronome: alvoPerf.pronomeInsta,
        categoria: alvoPerf.categoriaInsta || 'Criador de conteúdo digital',
        bio: alvoPerf.bioInsta,
        link: alvoPerf.linkX || '',
        destaques: alvoPerf.destaquesInsta || ['Destaques', 'Edits', 'Favoritos', 'Momentos'],
        nota: alvoPerf.notaInsta,
        musica: alvoPerf.musicaInsta,
        postsCount: Math.max(postsDoUser.length, Number(alvoPerf.postsCount || 0)),
        seguidores: alvoPerf.seguidores,
        seguindo: alvoPerf.seguindo,
        verificado: alvoPerf.verificado,
        temaClaro: alvoPerf.temaClaro,
        avatarBuf: avBuf, avatarUrl: avBuf ? null : alvoAv,
        sugestoes: outros,
        fotosPosts: postsDoUser
      });
      if (png) await enviarImagemSocial(sock, from, msg, png, decorarNatal(`📸 Instagram · @${alvoPerf.arrobaInsta}`, `✦ *${alvoPerf.nomeInsta}*\n◈ Edite: *!setnomeinsta*, *!setbioinsta*, *!setnotainsta*, *!setmusicainsta*, *!setpronomeinsta*`));
      return true;
    }

    if (cmd === 'verperfiltiktok') {
      const vidsUser = (tlGrupo.tiktok || []).filter(p => p.autorJid === alvoJid).slice(-3).reverse().map(p => ({
        fotoBuf: lerBufPath(p.fotoPath), views: p.views
      }));
      const png = await gerarPrintPerfilTikTok_V24({
        nome: alvoPerf.nomeTiktok, arroba: alvoPerf.arrobaTiktok, bio: alvoPerf.bioTiktok,
        seguindo: alvoPerf.seguindo, seguidores: alvoPerf.seguidores, curtidas: `${Math.floor(Math.random() * 190) + 12}K`,
        verificado: alvoPerf.verificado, avatarBuf: avBuf, avatarUrl: avBuf ? null : alvoAv, videos: vidsUser
      });
      if (png) await enviarImagemSocial(sock, from, msg, png, decorarNatal(`🎬 TikTok · ${alvoPerf.arrobaTiktok}`, `✦ *${alvoPerf.nomeTiktok}*\n◈ Edite: *!setnometiktok*, *!setarrobatiktok*, *!setbiotiktok*`));
      return true;
    }

    if (cmd === 'verperfilzap') {
      const png = await gerarPrintPerfilWhatsApp_V24({
        nome: alvoPerf.nomeZap, numero: `+${numLimpo(alvoJid)}`, recado: alvoPerf.bioZap,
        avatarBuf: avBuf, avatarUrl: avBuf ? null : alvoAv
      });
      if (png) await enviarImagemSocial(sock, from, msg, png, decorarNatal(`💚 WhatsApp · ${alvoPerf.nomeZap}`, `◈ Edite: *!setnomezap*, *!setbiozap*`));
      return true;
    }

    // Padrão: Perfil X / Twitter (sem espaços vazios!)
    const png = await gerarPrintPerfilX_V24({
      nome: alvoPerf.nomeX, arroba: alvoPerf.arrobaX, bio: alvoPerf.bioX,
      local: alvoPerf.localX, link: alvoPerf.linkX, nasceu: alvoPerf.nasceu, entrou: alvoPerf.entrou,
      seguindo: alvoPerf.seguindo, seguidores: alvoPerf.seguidores,
      verificado: alvoPerf.verificado, corVerificado: alvoPerf.corVerificado, temaClaro: alvoPerf.temaClaro,
      avatarBuf: avBuf, avatarUrl: avBuf ? null : alvoAv,
      bannerBuf: lerBufPath(alvoPerf.bannerPath), ultimoPost: alvoPerf.ultimoPost
    });
    if (png) await enviarImagemSocial(sock, from, msg, png, decorarNatal(`🐦 Perfil X · ${alvoPerf.nomeX}`, `✦ ${alvoPerf.arrobaX} │ Seguidores: *${alvoPerf.seguidores}*\n◈ Personalize: *!setnomex*, *!setbiox*, *!setbannerx*, *!setlocalx*, *!setseguidores*, *!setcorverificado*`));
    return true;
  }

  // ==================== 3. PERSONALIZAÇÃO COMPLETA (EMOJIS + TUMBLR + SEGUIDORES + VERIFICADO + TEMA!) ====================
  if (cmd === 'setavatarrede' || cmd === 'setbannerx') {
    const midia = await baixarMidiaQualquer(msg);
    if (!midia || midia.tipo !== 'image') {
      await sock.sendMessage(from, { text: decorarNatal('Imagem do Perfil', `Envie ou responda uma foto com *!${cmd}*!`) }, { quoted: msg });
      return true;
    }
    const dest = path.join(REDES_DIR, `${cmd === 'setbannerx' ? 'bn' : 'av'}_${safeId}.jpg`);
    fs.writeFileSync(dest, midia.buffer);
    if (cmd === 'setbannerx') perf.bannerPath = dest;
    else perf.avatarPath = dest;
    salvarGrupoPerfisDB(allDb);
    await sock.sendMessage(from, { text: decorarNatal('Imagem Salva! ✨', `✦ ${cmd === 'setbannerx' ? 'Banner do X' : 'Avatar das Redes'} atualizado!`) }, { quoted: msg });
    return true;
  }

  const settersRede = {
    setnomex:        ['nomeX', 40, 'Nome no X'],
    setnomeinsta:    ['nomeInsta', 40, 'Nome no Instagram'],
    setnometiktok:   ['nomeTiktok', 40, 'Nome no TikTok'],
    setnomezap:      ['nomeZap', 40, 'Nome no WhatsApp'],
    setbiox:         ['bioX', 180, 'Bio do X'],
    setbioinsta:     ['bioInsta', 180, 'Bio do Instagram'],
    setbiotiktok:    ['bioTiktok', 160, 'Bio do TikTok'],
    setbiozap:       ['bioZap', 140, 'Recado do WhatsApp'],
    setbiorede:      ['bioX', 180, 'Bio das Redes'],
    setnascimentox:  ['nasceu', 30, 'Nascimento no X'],
    setlocalx:       ['localX', 34, 'Localização no X'],
    setlinkx:        ['linkX', 40, 'Link no X'],
    setseguidores:   ['seguidores', 14, 'Número de Seguidores'],
    setseguindo:     ['seguindo', 14, 'Número de Seguindo'],
    setnotainsta:    ['notaInsta', 26, 'Nota do Instagram'],
    setmusicainsta:  ['musicaInsta', 48, 'Música do Instagram'],
    setpronomeinsta: ['pronomeInsta', 18, 'Pronomes no Instagram'],
    setcategoria:    ['categoriaInsta', 38, 'Categoria no Instagram']
  };
  if (settersRede[cmd]) {
    const [campo, maxL, rotulo] = settersRede[cmd];
    if (!textoArgRaw) {
      await sock.sendMessage(from, { text: decorarNatal(rotulo, `Digite o texto após *!${cmd}*! (Aceita emojis e caracteres Tumblr!)`) }, { quoted: msg });
      return true;
    }
    perf[campo] = textoArgRaw.slice(0, maxL);
    if (cmd === 'setbiorede') { perf.bioInsta = perf[campo]; perf.bioTiktok = perf[campo]; }
    if (cmd === 'setnomex') perf.nome = perf[campo];
    perf.criadoManualmente = true;
    salvarGrupoPerfisDB(allDb);
    await sock.sendMessage(from, { text: decorarNatal(`${rotulo} Atualizado!`, `✦ Novo valor: *${perf[campo]}*`) }, { quoted: msg });
    return true;
  }

  if (['setarrobax', 'setarrobainsta', 'setarrobatiktok'].includes(cmd)) {
    const ar = (args[0] || '').replace(/^@/, '').slice(0, 28);
    if (!ar) { await sock.sendMessage(from, { text: decorarNatal('Alterar @Arroba', `Ex: *!${cmd} meu_perfil*`) }, { quoted: msg }); return true; }
    if (cmd === 'setarrobax') perf.arrobaX = '@' + ar;
    else if (cmd === 'setarrobainsta') perf.arrobaInsta = ar;
    else perf.arrobaTiktok = '@' + ar;
    salvarGrupoPerfisDB(allDb);
    await sock.sendMessage(from, { text: decorarNatal('@Arroba Salvo!', `✦ Atualizado para *@${ar}*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setdestaques') {
    const itens = textoArgRaw.split('|').map(x => x.trim()).filter(Boolean).slice(0, 4);
    if (!itens.length) {
      await sock.sendMessage(from, { text: decorarNatal('Destaques do Instagram', 'Separe até 4 nomes de destaques com `|`!\n› Ex: *!setdestaques Edits | Viagens | Amigos | Música*') }, { quoted: msg });
      return true;
    }
    perf.destaquesInsta = itens;
    salvarGrupoPerfisDB(allDb);
    await sock.sendMessage(from, { text: decorarNatal('✨ Destaques Salvos!', `✦ Destaques do seu Instagram: *${itens.join(' · ')}*`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setverificado') {
    const qtdPosts = Number(perf.postsCount || 0);
    if (!perf.verificadoManualDono && qtdPosts < 10) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          '🔒 Selo Verificado · Meta de 10 Posts',
          `◈ Para conquistar o *Selo Verificado ✓* nas redes sociais, você precisa atingir *10 posts*!\n` +
          `▸ *Seu progresso atual:* *${qtdPosts} / 10 posts*\n` +
          `› Poste com *!tweet*, *!postarinsta*, *!postarstory* ou *!postartiktok* para desbloquear automaticamente!`
        )
      }, { quoted: msg });
      return true;
    }
    const a = (args[0] || '').toLowerCase();
    perf.verificado = a === 'off' ? false : (a === 'on' ? true : !perf.verificado);
    salvarGrupoPerfisDB(allDb);
    await sock.sendMessage(from, { text: decorarNatal('Selo de Verificado', `✦ Selo verificado agora está: *${perf.verificado ? 'ATIVADO ✓' : 'DESATIVADO'}*`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setcorverificado') {
    const c = (args[0] || 'azul').toLowerCase();
    perf.corVerificado = ['azul', 'ouro', 'gold', 'cinza', 'gray'].includes(c) ? c : 'azul';
    salvarGrupoPerfisDB(allDb);
    await sock.sendMessage(from, { text: decorarNatal('Cor do Verificado', `✦ Cor definida para *${perf.corVerificado}* (opções: azul, ouro, cinza)!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'settemaapp') {
    const a = (args[0] || '').toLowerCase();
    perf.temaClaro = a === 'claro' ? true : (a === 'escuro' ? false : !perf.temaClaro);
    salvarGrupoPerfisDB(allDb);
    await sock.sendMessage(from, { text: decorarNatal('Tema das Redes', `✦ Tema dos seus prints alterado para *${perf.temaClaro ? 'Modo Claro ☀️' : 'Modo Escuro 🌙'}*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'recuperarperfil') {
    const ar = (args[0] || '').toLowerCase().replace(/^@/, '');
    if (!ar) {
      await sock.sendMessage(from, { text: decorarNatal('Recuperar Perfil Antigo', 'Informe seu @arroba antigo para puxar seus dados para sua conta atual!\n› Exemplo: *!recuperarperfil meu_arroba*') }, { quoted: msg });
      return true;
    }
    const legacyDb = loadDB('redes_perfis_v23', {});
    const achEntry = [...Object.entries(db), ...Object.entries(legacyDb)].find(([, x]) =>
      (x.arrobaX || '').toLowerCase().replace(/^@/, '') === ar ||
      (x.arrobaInsta || '').toLowerCase() === ar ||
      (x.arrobaTiktok || '').toLowerCase().replace(/^@/, '') === ar
    );
    if (!achEntry) {
      await sock.sendMessage(from, { text: decorarNatal('Recuperar Perfil', `◈ Não encontrei nenhum perfil com arroba *@${ar}* salvo neste banco.`) }, { quoted: msg });
      return true;
    }
    const [oldKey, oldData] = achEntry;
    const unif = resolverJidUnificado(sender);
    db[unif] = { ...oldData, id: unif };
    if (oldKey !== unif) delete db[oldKey];
    salvarGrupoPerfisDB(allDb);
    await sock.sendMessage(from, { text: decorarNatal('✦ Perfil Recuperado!', `Seu perfil *${oldData.nomeX || oldData.nome}* (${oldData.arrobaX}) foi vinculado com segurança à sua conta atual! Veja com *!verperfilx* ou *!verperfilinsta*.`) }, { quoted: msg });
    return true;
  }

  // ==================== 4. ENCONTRAR PESSOAS & SEGUIR / DEIXAR DE SEGUIR ====================
  if (cmd === 'encontrarpessoas') {
    const todos = Object.values(db).filter(x => x.id).slice(-8).reverse();
    if (!todos.length) {
      await sock.sendMessage(from, { text: decorarNatal('Encontrar Pessoas', '◈ Nenhum perfil criado ainda! Crie o seu com *!criarperfilx* ou *!criarperfilinsta*!') }, { quoted: msg });
      return true;
    }
    const listaCard = todos.map(x => ({
      nome: x.nomeInsta || x.nomeX || x.nome,
      arroba: x.arrobaX || `@${x.arrobaInsta}`,
      seguidores: x.seguidores,
      avatarBuf: lerBufPath(x.avatarPath)
    }));
    const png = await gerarPrintEncontrarPessoasV24({ perfis: listaCard });
    const txt = todos.map((x, i) => `${i + 1}. *${x.nomeX || x.nome}* (${x.arrobaX}) — *${x.seguidores}* seguidores`).join('\n');
    await enviarImagemSocial(sock, from, msg, png, decorarNatal('👥 Encontrar Pessoas', `${txt}\n\n› Siga alguém com *!seguir @arroba* ou *!seguir @membro*!`));
    return true;
  }

  if (cmd === 'seguir' || cmd === 'deixardeseguir') {
    const buscaAr = (args[0] || '').toLowerCase().replace(/^@/, '');
    let alvoPerf = mentioned ? db[mentioned] : null;
    if (!alvoPerf && buscaAr) {
      alvoPerf = Object.values(db).find(x =>
        (x.arrobaX || '').toLowerCase().replace(/^@/, '') === buscaAr ||
        (x.arrobaInsta || '').toLowerCase() === buscaAr ||
        (x.arrobaTiktok || '').toLowerCase().replace(/^@/, '') === buscaAr
      );
    }
    if (!alvoPerf) {
      await sock.sendMessage(from, { text: decorarNatal('Seguir Perfil', `Marque um membro ou digite o @arroba visto em *!encontrarpessoas*!\n› Ex: *!${cmd} @usuario*`) }, { quoted: msg });
      return true;
    }
    if (alvoPerf.id === sender) {
      await sock.sendMessage(from, { text: decorarNatal('Seguir', '◈ Você não pode seguir a si mesmo!') }, { quoted: msg });
      return true;
    }

    const ajustarCont = (str, delta) => {
      const n = parseInt(String(str || '0').replace(/\D/g, ''), 10);
      if (/[kmbi]/i.test(String(str || '')) || isNaN(n)) return str;
      return String(Math.max(0, n + delta));
    };

    if (cmd === 'seguir') {
      if (!alvoPerf.seguidoresIds.includes(sender)) {
        alvoPerf.seguidoresIds.push(sender);
        alvoPerf.seguidores = ajustarCont(alvoPerf.seguidores, 1);
      }
      if (!perf.seguindoIds.includes(alvoPerf.id)) {
        perf.seguindoIds.push(alvoPerf.id);
        perf.seguindo = ajustarCont(perf.seguindo, 1);
      }
      salvarGrupoPerfisDB(allDb);
      await sock.sendMessage(from, { text: decorarNatal('✦ Seguindo!', `Você começou a seguir *${alvoPerf.nomeX}* (${alvoPerf.arrobaX})!\n◈ Seguidores dele(a): *${alvoPerf.seguidores}*`) }, { quoted: msg });
    } else {
      alvoPerf.seguidoresIds = alvoPerf.seguidoresIds.filter(x => x !== sender);
      alvoPerf.seguidores = ajustarCont(alvoPerf.seguidores, -1);
      perf.seguindoIds = perf.seguindoIds.filter(x => x !== alvoPerf.id);
      perf.seguindo = ajustarCont(perf.seguindo, -1);
      salvarGrupoPerfisDB(allDb);
      await sock.sendMessage(from, { text: decorarNatal('Deixou de Seguir', `Você deixou de seguir *${alvoPerf.nomeX}* (${alvoPerf.arrobaX}).`) }, { quoted: msg });
    }
    return true;
  }

  if (cmd === 'seguidores') {
    const segs = (perf.seguidoresIds || []).map(id => db[id]?.arrobaX || `@${numLimpo(id)}`);
    await sock.sendMessage(from, {
      text: decorarNatal(`Seguidores de ${perf.nomeX}`, `◈ Total exibido: *${perf.seguidores}* · Seguindo: *${perf.seguindo}*\n✦ Seguidores reais do grupo (${segs.length}): ${segs.join(', ') || 'Nenhum ainda'}`)
    }, { quoted: msg });
    return true;
  }

  // ==================== 5. POSTAR NO X/TWITTER (2 FOTOS + VÍDEO VIRA GIF ANIMADO + SEM LIMITE + DISLIKE!) ====================
  if (['tweet', 'tuitar', 'postarx', 'postfacil', 'publicarvideo'].includes(cmd)) {
    const midias = await baixarAteDuasFotos(msg, sock, tweetsPorMsgId);
    const temMidia = midias.fotos.length > 0 || Boolean(midias.video) || Boolean(midias.audio);
    if (!textoArg && !temMidia) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Postar no X / Twitter',
          'Escreva seu tweet de qualquer tamanho (aceita emojis, Tumblr, @menções azuis, *1 ou 2 fotos*, *vídeo que vira GIF animado* ou *áudio*)!\n' +
          '› *2 fotos:* responda a 1ª foto enviando a 2ª com `!tweet texto` (ou use `!addfoto2` depois!).\n' +
          '› *Vídeo → GIF:* envie ou responda um vídeo com `!tweet texto`!'
        )
      }, { quoted: msg });
      return true;
    }

    const org = await organizarPostLivreComIA('x', textoArg, perf);
    const agora = new Date();
    const horaData = `${agora.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })} · ${agora.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
    const views = `${Math.floor(Math.random() * 140) + 12}K`;

    let fotoBuf = null, fotoBuf2 = null, fotoPath = null, ehVideo = false, videoBufRaw = null, ehAudio = false, duracao = '';
    if (midias.fotos.length) {
      fotoBuf = midias.fotos[0];
      fotoPath = path.join(REDES_POSTS_DIR, `tw_${Date.now()}.jpg`);
      fs.writeFileSync(fotoPath, fotoBuf);
      if (midias.fotos[1]) fotoBuf2 = midias.fotos[1];
    } else if (midias.video) {
      fotoBuf = midias.video.frameBuf || null;
      videoBufRaw = midias.video.buffer;
      ehVideo = true;
      duracao = midias.video.duracao || '0:08';
      if (fotoBuf) { fotoPath = path.join(REDES_POSTS_DIR, `twv_${Date.now()}.jpg`); fs.writeFileSync(fotoPath, fotoBuf); }
    } else if (midias.audio) {
      ehAudio = true;
      duracao = midias.audio.duracao || '0:12';
    }

    perf.ultimoPost = org.texto;
    const verInfoTw = registrarPostEVerificar(perf, allDb);

    const avBuf = lerBufPath(perf.avatarPath);
    const unifAutor = resolverJidUnificado(sender);
    const tweetObj = {
      autorJid: unifAutor,
      nome: org.nome, arroba: org.arroba, texto: org.texto,
      avatarBuf: avBuf, avatarUrl: avBuf ? null : waAvatarUrl,
      fotoBuf, fotoBuf2, fotoPath, ehVideo, ehAudio, duracao,
      verificado: perf.verificado, corVerificado: perf.corVerificado,
      temaClaro: perf.temaClaro,
      horaData, views,
      retweets: Math.floor(Math.random() * 320) + 12,
      curtidas: org.curtidas || `${Math.floor(Math.random() * 18) + 1}K`,
      dislikes: 0,
      salvos: Math.floor(Math.random() * 80) + 8,
      comentarios: []
    };

    if (iaComentariosAtivo(from)) {
      const comsIA = await gerarComentariosIAParaTweet(tweetObj, 2);
      tweetObj.comentarios.push(...comsIA);
    }

    const regTL = salvarPostNaTimeline(from, 'x', { ...tweetObj, avatarPath: perf.avatarPath });
    tweetObj.idNum = regTL.idNum;

    const legendaCap = decorarNatal(`Postado no X · #${regTL.idNum}`, `✦ *${org.nome}* (${org.arroba})${verInfoTw.avisoVerificado}\n› *!respondertwitter* · *!addfoto2* · *!dislike* · *!editartweet*`);
    let sent = null;

    // SE FOR VÍDEO -> COMPILA COMO GIF ANIMADO REAL TOCANDO DENTRO DO PRINT DO TWITTER!
    if (ehVideo && videoBufRaw) {
      try {
        const ovRes = await gerarPrintTweetThreadV24({
          tweet: tweetObj, comentarios: tweetObj.comentarios, temaClaro: perf.temaClaro, paraVideoOverlay: true
        });
        if (ovRes?.pngBuf && ovRes?.videoBox) {
          const gifMp4 = await compilarTweetVideoGif(ovRes.pngBuf, videoBufRaw, {
            ...ovRes.videoBox, totalW: ovRes.totalW, totalH: ovRes.totalH, maxDur: 8
          });
          if (gifMp4) {
            const payloadVid = { video: gifMp4, gifPlayback: true };
            if (textoLegendaRedesAtivo(from)) payloadVid.caption = legendaCap;
            sent = await sock.sendMessage(from, payloadVid, { quoted: msg });
          }
        }
      } catch (e) {
        console.log('[TWEET GIF FALLBACK]', e.message);
      }
    }

    if (!sent) {
      const png = await gerarPrintTweetThreadV24({
        tweet: tweetObj, comentarios: tweetObj.comentarios, temaClaro: perf.temaClaro
      });
      sent = await enviarImagemSocial(sock, from, msg, png, legendaCap);
    }

    if (sent?.key) tweetObj.sentKey = sent.key;
    ultimosTweetsGrupo.set(from, tweetObj);
    if (sent?.key?.id) {
      tweetsPorMsgId.set(sent.key.id, tweetObj);
      if (tweetsPorMsgId.size > 25) tweetsPorMsgId.delete(tweetsPorMsgId.keys().next().value);
    }
    return true;
  }

  // ==================== 5B. ADICIONAR 2ª FOTO LADO A LADO NO TWEET (!addfoto2 / !addimagem) ====================
  if (cmd === 'addfoto2' || cmd === 'addimagem') {
    const qId = quotedInfo?.stanzaId;
    const tweetAlvo = (qId && tweetsPorMsgId.get(qId)) || ultimosTweetsGrupo.get(from);
    if (!tweetAlvo) {
      await sock.sendMessage(from, { text: decorarNatal('Adicionar 2ª Foto', '◈ Poste um tweet com foto primeiro usando *!tweet*!') }, { quoted: msg });
      return true;
    }
    const midia2 = await baixarMidiaParaRespostaTweet(msg, sock, tweetsPorMsgId);
    if (!midia2 || midia2.tipo !== 'image') {
      await sock.sendMessage(from, { text: decorarNatal('Adicionar 2ª Foto', 'Envie a 2ª imagem com a legenda *!addfoto2* (respondendo seu tweet)!') }, { quoted: msg });
      return true;
    }
    if (!tweetAlvo.fotoBuf) tweetAlvo.fotoBuf = midia2.buffer;
    else tweetAlvo.fotoBuf2 = midia2.buffer;
    tweetAlvo.ehVideo = false;
    if (tweetAlvo.sentKey) await sock.sendMessage(from, { delete: tweetAlvo.sentKey }).catch(() => {});

    const png = await gerarPrintTweetThreadV24({ tweet: tweetAlvo, comentarios: tweetAlvo.comentarios || [], temaClaro: tweetAlvo.temaClaro });
    const sent = await enviarImagemSocial(sock, from, msg, png, decorarNatal('🖼️ 2ª Foto Adicionada!', '✦ Agora seu tweet exibe as duas imagens lado a lado!'));
    if (sent?.key) { tweetAlvo.sentKey = sent.key; tweetsPorMsgId.set(sent.key.id, tweetAlvo); }
    ultimosTweetsGrupo.set(from, tweetAlvo);
    return true;
  }

  // ==================== 6. RESPONDER TWITTER (COM FOTO, VÍDEO, ÁUDIO, @AZUL E SEM LIMITE!) ====================
  if (['respondertwitter', 'responderx', 'comentartweet', 'comentariosia'].includes(cmd)) {
    const qId = quotedInfo?.stanzaId;
    let tweetAlvo = (qId && tweetsPorMsgId.get(qId)) || ultimosTweetsGrupo.get(from);

    // Permite responder um post da Timeline por ID (ex: !respondertwitter #3 adorei!)
    const idMatch = textoArg.match(/^#?(\d+)\s+([\s\S]+)/);
    let textoResp = textoArg;
    if (idMatch) {
      const tlDb = loadDB('redes_timeline_v24', {});
      const ach = (tlDb[from]?.x || []).find(p => p.idNum === parseInt(idMatch[1], 10));
      if (ach) {
        tweetAlvo = {
          ...ach,
          avatarBuf: lerBufPath(ach.avatarPath),
          fotoBuf: lerBufPath(ach.fotoPath),
          comentarios: ach.comentarios || []
        };
        textoResp = idMatch[2].trim();
      }
    }

    if (!tweetAlvo) {
      await sock.sendMessage(from, { text: decorarNatal('Nenhum Tweet Recente', '◈ Poste um tweet primeiro com *!tweet sua mensagem* (ou veja *!timelinex*)!') }, { quoted: msg });
      return true;
    }

    if (cmd === 'comentariosia') {
      const coms = await gerarComentariosIAParaTweet(tweetAlvo, 2);
      tweetAlvo.comentarios.push(...coms);
      const png = await gerarPrintTweetThreadV24({ tweet: tweetAlvo, comentarios: tweetAlvo.comentarios, temaClaro: tweetAlvo.temaClaro });
      const sent = await enviarImagemSocial(sock, from, msg, png, decorarNatal('🤖 Comentários IA Adicionados!', `✦ ${coms.length} respostas geradas no post de *${tweetAlvo.nome}*!`));
      if (sent?.key?.id) tweetsPorMsgId.set(sent.key.id, tweetAlvo);
      return true;
    }

    const midiaResp = await baixarMidiaParaRespostaTweet(msg, sock, tweetsPorMsgId);
    if (!textoResp && !midiaResp) {
      await sock.sendMessage(from, { text: decorarNatal('Responder Tweet', 'Escreva seu comentário ou envie/responda uma *foto, vídeo ou áudio* junto com *!respondertwitter*!') }, { quoted: msg });
      return true;
    }

    const avBuf = lerBufPath(perf.avatarPath);
    let rFotoBuf = null, ehVideo = false, ehAudio = false, duracao = '';
    if (midiaResp?.tipo === 'image') rFotoBuf = midiaResp.buffer;
    else if (midiaResp?.tipo === 'video') { rFotoBuf = midiaResp.frameBuf || null; ehVideo = true; duracao = midiaResp.duracao || '0:10'; }
    else if (midiaResp?.tipo === 'audio') { ehAudio = true; duracao = midiaResp.duracao || '0:09'; }

    tweetAlvo.comentarios.push({
      autorJid: resolverJidUnificado(sender),
      nome: perf.nomeX,
      arroba: perf.arrobaX,
      texto: textoResp,
      avatarBuf: avBuf, avatarUrl: avBuf ? null : waAvatarUrl,
      fotoBuf: rFotoBuf, ehVideo, ehAudio, duracao,
      respondendoA: tweetAlvo.arroba,
      tempo: 'agora'
    });

    const png = await gerarPrintTweetThreadV24({ tweet: tweetAlvo, comentarios: tweetAlvo.comentarios, temaClaro: tweetAlvo.temaClaro });
    const sent = await enviarImagemSocial(
      sock, from, msg, png,
      decorarNatal('💬 Nova Resposta no Tweet!', `✦ *${perf.nomeX}* (${perf.arrobaX}) respondeu ao post de *${tweetAlvo.nome}*!`)
    );
    if (sent?.key) tweetAlvo.sentKey = sent.key;
    ultimosTweetsGrupo.set(from, tweetAlvo);
    if (sent?.key?.id) tweetsPorMsgId.set(sent.key.id, tweetAlvo);
    return true;
  }

  // ==================== 7. REPUBLICAR / RETWEET & CURTIR ====================
  if (cmd === 'republicar' || cmd === 'retweet') {
    const qId = quotedInfo?.stanzaId;
    const tweetAlvo = (qId && tweetsPorMsgId.get(qId)) || ultimosTweetsGrupo.get(from);
    if (!tweetAlvo) {
      await sock.sendMessage(from, { text: decorarNatal('Republicar', '◈ Nenhum tweet recente para republicar!') }, { quoted: msg });
      return true;
    }
    tweetAlvo.retweets = (Number(tweetAlvo.retweets) || 0) + 1;
    const png = await gerarPrintTweetThreadV24({
      tweet: tweetAlvo, comentarios: tweetAlvo.comentarios,
      repostadoPor: perf.nomeX, temaClaro: tweetAlvo.temaClaro
    });
    const sent = await enviarImagemSocial(sock, from, msg, png, decorarNatal('🔁 Republicado!', `✦ *${perf.nomeX}* republicou o post de *${tweetAlvo.nome}*!`));
    if (sent?.key?.id) tweetsPorMsgId.set(sent.key.id, tweetAlvo);
    return true;
  }

  if (['dislike', 'descurtir', 'disliketweet', 'dislikepost'].includes(cmd)) {
    const qId = quotedInfo?.stanzaId;
    const tweetAlvo = (qId && tweetsPorMsgId.get(qId)) || ultimosTweetsGrupo.get(from);
    if (!tweetAlvo) {
      await sock.sendMessage(from, { text: decorarNatal('👎 Dislike', '◈ Nenhum tweet recente para dar dislike!') }, { quoted: msg });
      return true;
    }
    tweetAlvo.dislikes = (Number(tweetAlvo.dislikes) || 0) + 1;
    const png = await gerarPrintTweetThreadV24({ tweet: tweetAlvo, comentarios: tweetAlvo.comentarios || [], temaClaro: tweetAlvo.temaClaro });
    const sent = await enviarImagemSocial(sock, from, msg, png, decorarNatal('👎 Dislike Registrado!', `*${perf.nomeX}* deu dislike no post de *${tweetAlvo.nome}* (${tweetAlvo.dislikes} dislikes)!`));
    if (sent?.key) { tweetAlvo.sentKey = sent.key; tweetsPorMsgId.set(sent.key.id, tweetAlvo); }
    return true;
  }

  // ==================== 7B. NOVAS FUNÇÕES INTELIGENTES DO TWITTER/X (v28!) ====================
  if (cmd === 'tweetia') {
    const tema = textoArg || 'algo engraçado ou interessante sobre o dia de hoje';
    const sys = `Escreva 1 tweet super natural, criativo e envolvente em português do Brasil (máximo 200 caracteres, pode usar 1-2 hashtags) sobre: "${tema}". Retorne APENAS o texto do tweet sem aspas.`;
    const textoGerado = await chamarLLMReal(sys, [], tema) || `Pensando aqui sobre ${tema}... alguém mais concorda ou só eu? ✨`;
    return await handleRedesSociaisV23('tweet', { ...ctx, args: textoGerado.trim().split(/\s+/) });
  }

  if (cmd === 'citartweet' || cmd === 'quote') {
    const qId = quotedInfo?.stanzaId;
    const citado = (qId && tweetsPorMsgId.get(qId)) || ultimosTweetsGrupo.get(from);
    if (!citado) {
      await sock.sendMessage(from, { text: decorarNatal('Citar Tweet', '◈ Poste ou responda um tweet primeiro com *!citartweet seu comentário*!') }, { quoted: msg });
      return true;
    }
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal('Citar Tweet', 'Escreva seu comentário! Ex: *!citartweet kkkk eu não acredito nisso*') }, { quoted: msg });
      return true;
    }
    const avBuf = lerBufPath(perf.avatarPath);
    const png = await gerarPrintQuoteTweetV28({
      autor: { nome: perf.nomeX, arroba: perf.arrobaX, avatarBuf: avBuf, avatarUrl: avBuf ? null : waAvatarUrl, verificado: perf.verificado, corVerificado: perf.corVerificado },
      textoComentario: textoArg,
      citado,
      temaClaro: perf.temaClaro
    });
    if (png) await enviarImagemSocial(sock, from, msg, png, decorarNatal('🔁 Quote Tweet!', `✦ *${perf.nomeX}* citou o post de *${citado.nome}*!`));
    return true;
  }

  if (cmd === 'enquetex') {
    const partes = textoArg.split('|').map(x => x.trim()).filter(Boolean);
    if (partes.length < 3) {
      await sock.sendMessage(from, { text: decorarNatal('📊 Enquete no X', 'Separe pergunta e opções com `|`:\n› *!enquetex Melhor tema do bot? | Intergalactic | Viperion | Os dois*') }, { quoted: msg });
      return true;
    }
    const [pergunta, ...opcoes] = partes;
    const avBuf = lerBufPath(perf.avatarPath);
    const png = await gerarPrintEnqueteX_V28({
      nome: perf.nomeX, arroba: perf.arrobaX, pergunta, opcoes,
      avatarBuf: avBuf, avatarUrl: avBuf ? null : waAvatarUrl,
      verificado: perf.verificado, corVerificado: perf.corVerificado, temaClaro: perf.temaClaro
    });
    if (png) await enviarImagemSocial(sock, from, msg, png, decorarNatal('📊 Enquete Publicada no X!', `✦ Enquete de *${perf.nomeX}*`));
    return true;
  }

  if (cmd === 'tendenciasx') {
    const tema = textoArg || 'Brasil, cultura pop, música, games e memes';
    const sys = `Crie 5 Trending Topics realistas do X/Twitter em português do Brasil sobre: "${tema}". Retorne APENAS JSON array:\n[{"cat":"Entretenimento · Assunto do Momento","tag":"#HashtagOuAssunto","posts":"84,2 mil posts"}]`;
    let itens = null;
    const raw = await chamarLLMReal(sys, [], tema);
    if (raw) { try { const m = raw.match(/\[[\s\S]*\]/); if (m) itens = JSON.parse(m[0]); } catch {} }
    if (!Array.isArray(itens) || !itens.length) {
      itens = [
        { cat: 'Música · Assunto do Momento', tag: '#PlaylistDaNoite', posts: '68,4 mil posts' },
        { cat: 'Games · Tendência', tag: 'Intergalactic', posts: '51,9 mil posts' },
        { cat: 'Entretenimento', tag: '#SextouNoChat', posts: '44,1 mil posts' },
        { cat: 'Cultura Pop', tag: 'Novas Séries 2026', posts: '31,7 mil posts' },
        { cat: 'Tecnologia', tag: 'Inteligência Artificial', posts: '29,3 mil posts' }
      ];
    }
    const png = await gerarPrintTendenciasX_V28({ itens });
    if (png) await enviarImagemSocial(sock, from, msg, png, decorarNatal('🔥 Assuntos do Momento · X', '✦ Trending Topics atualizados!'));
    return true;
  }

  if (cmd === 'chataleatorio' || cmd === 'omegleprint') {
    const partes = textoArg.split('|').map(x => x.trim()).filter(Boolean);
    if (partes.length < 3) {
      await sock.sendMessage(from, { text: decorarNatal('💬 Chat Aleatório no X', 'Separe legenda e falas alternadas com `|`:\n› *!chataleatorio gente isso não existe KKKKK | VOCÊ TEM TWITTER? | MDS IA PERGUNTAR AGORA | CONEXÃO | A NÃO*') }, { quoted: msg });
      return true;
    }
    const [legenda, ...falas] = partes;
    const avBuf = lerBufPath(perf.avatarPath);
    const png = await gerarPrintChatAnonimoX_V28({
      autor: { nome: perf.nomeX, arroba: perf.arrobaX, avatarBuf: avBuf, avatarUrl: avBuf ? null : waAvatarUrl },
      legenda, falas
    });
    if (png) await enviarImagemSocial(sock, from, msg, png, decorarNatal('💬 Print Chat Aleatório no X!', `✦ Postado por *${perf.nomeX}*`));
    return true;
  }

  if (cmd === 'curtirtweet' || cmd === 'curtirpost') {
    const t = ultimosTweetsGrupo.get(from);
    await sock.sendMessage(from, { text: decorarNatal('♥ Post Curtido!', t ? `*${perf.nomeX}* curtiu a publicação de *${t.nome}* (${t.arroba})!` : '♥ Curtida registrada!') }, { quoted: msg });
    return true;
  }

  // ==================== 8. TIMELINES INTERATIVAS (REAL + IA COM FOTOS DE PERFIL + ROLAGEM CONTÍNUA!) ====================
  if (['timeline', 'timelinex', 'rolartimeline', 'rolarx', 'rolarinsta', 'rolartiktok', 'foru', 'timelineinsta', 'feedinsta', 'timelinetiktok', 'fyptiktok'].includes(cmd)) {
    const prevCursor = timelineCursorMap.get(from) || { rede: 'x', pagina: 0 };
    let rede = prevCursor.rede;
    if (cmd.includes('insta')) rede = 'insta';
    else if (cmd.includes('tiktok') || cmd.includes('fyp')) rede = 'tiktok';
    else if (cmd === 'timelinex' || cmd === 'rolarx' || cmd === 'foru') rede = 'x';

    const ehRolar = cmd.startsWith('rolar');
    const pagArg = parseInt(args[0], 10);
    const pagina = !isNaN(pagArg) && pagArg >= 1
      ? pagArg
      : (ehRolar ? (prevCursor.rede === rede ? prevCursor.pagina + 1 : 2) : 1);
    timelineCursorMap.set(from, { rede, pagina });

    const tlDb = loadDB('redes_timeline_v24', {});
    const todosReais = (tlDb[from]?.[rede] || []).slice().reverse();
    const offsetReais = ((pagina - 1) * 2) % Math.max(1, todosReais.length);
    const reais = todosReais.slice(offsetReais, offsetReais + 2).map(p => ({
      ...p,
      avatarBuf: lerBufPath(p.avatarPath),
      fotoBuf: lerBufPath(p.fotoPath),
      tempo: 'recente'
    }));

    const qtdIA = Math.max(2, 4 - reais.length);
    const iaRaw = await gerarPostsIATimeline(rede, qtdIA);
    const iaPosts = iaRaw.map((p, idx) => ({
      idNum: 100 + pagina * 10 + idx,
      nome: p.nome,
      arroba: p.arroba,
      texto: p.texto,
      avatarBuf: obterAvatarPersonaIA(p.arroba, p.nome),
      tempo: `${Math.floor(Math.random() * 45) + 2}min`,
      coments: Math.floor(Math.random() * 80) + 4,
      rts: Math.floor(Math.random() * 140) + 5,
      likes: `${Math.floor(Math.random() * 18) + 1}.${Math.floor(Math.random() * 9)}K`,
      views: `${Math.floor(Math.random() * 95) + 12}K`,
      isIA: true
    }));

    const misturados = [];
    const maxLen = Math.max(reais.length, iaPosts.length);
    for (let i = 0; i < maxLen; i++) {
      if (reais[i]) misturados.push(reais[i]);
      if (iaPosts[i]) misturados.push(iaPosts[i]);
    }

    const png = await gerarPrintTimelineV24({ rede, posts: misturados.slice(0, 4), pagina });
    await enviarImagemSocial(
      sock, from, msg, png,
      decorarNatal(`📱 Timeline ${rede.toUpperCase()} · Página ${pagina}`, `✦ Posts reais + IAs com foto de perfil!\n› Rolar mais: *!rolartimeline* · Trocar rede: *!timelinex*, *!timelineinsta* ou *!timelinetiktok*`)
    );
    return true;
  }

  // ==================== 9. INSTAGRAM DARK MODE PRO, REPOST DE STORY, ABA DE COMENTÁRIOS & GUIA FÁCIL (v31!) ====================
  if (['comousarredes', 'ajudaredes', 'guiaredes'].includes(cmd)) {
    const guia =
      `📱 *GUIA FÁCIL DAS REDES SOCIAIS (X · INSTAGRAM · TIKTOK)*\n\n` +
      `1️⃣ *Crie seu perfil primeiro:*\n` +
      `▸ X/Twitter: *!criarperfilx SeuNome | @arroba | Sua bio*\n` +
      `▸ Instagram: *!criarperfilinsta SeuNome | @arroba | Sua bio*\n` +
      `▸ TikTok: *!criarperfiltiktok SeuNome | @arroba | Sua bio*\n` +
      `_(Envie ou responda uma foto junto para já colocar sua foto de perfil!)_\n\n` +
      `2️⃣ *Como postar:*\n` +
      `▸ X/Twitter: *!tweet sua mensagem* _(aceita 1 ou 2 fotos, vídeo que vira GIF, áudio e @menções azuis!)_\n` +
      `▸ Instagram Post: envie uma foto com *!postarinsta sua legenda* _(ou use rótulos: \`local: Paris | musica: Legião Urbana | legenda: texto\`)_\n` +
      `▸ Instagram Story: envie uma foto com *!postarstory texto opcional*\n` +
      `▸ TikTok: envie foto/vídeo com *!postartiktok legenda*\n\n` +
      `3️⃣ *Interagir, Repostar & Abrir Comentários:*\n` +
      `▸ Comentar no X: responda o tweet com *!respondertwitter sua resposta*\n` +
      `▸ Comentar no Insta: *!comentarinsta seu comentário* · Abrir aba: *!comentariosinsta*\n` +
      `▸ Repostar Story (estilo card flutuante!): *!repostarstory* _(responda uma foto/post ou reposta o último!)_\n` +
      `▸ Repostar Post Insta: *!repostarinsta* · Repostar Tweet: *!republicar*\n` +
      `▸ Ver Feed/Timeline: *!timelinex*, *!timelineinsta*, *!timelinetiktok* e *!rolartimeline*\n\n` +
      `4️⃣ *Como ganhar o Selo Verificado ✓:*\n` +
      `▸ Poste *10 vezes* nas redes do grupo e o *Selo Verificado ✓* desbloqueia automaticamente em todas as suas redes!\n` +
      `▸ Personalize mais: *!setbannerx*, *!setdestaques*, *!setcategoria*, *!setmusicainsta*, *!setnotainsta*, *!criarconta2*`;
    await sock.sendMessage(from, { text: decorarNatal('📱 Como Usar as Redes Sociais', guia) }, { quoted: msg });
    return true;
  }

  if (cmd === 'postarinsta') {
    const midias = await baixarAteDuasFotos(msg, sock, tweetsPorMsgId);
    const parsed = await parseCamposPostInteligente('instagram', textoArg, {
      usuario: perf.arrobaInsta,
      local: '',
      musica: perf.musicaInsta || '',
      curtidas: String(Math.floor(Math.random() * 850) + 24)
    });
    const verInfo = registrarPostEVerificar(perf, allDb);
    const avBuf = lerBufPath(perf.avatarPath);
    const fotoBuf = midias.fotos[0] || (midias.video ? midias.video.frameBuf : null);
    const fotoBuf2 = midias.fotos[1] || null;
    let fotoPath = null;
    if (fotoBuf) { fotoPath = path.join(REDES_POSTS_DIR, `ig_${Date.now()}.jpg`); fs.writeFileSync(fotoPath, fotoBuf); }

    salvarPostNaTimeline(from, 'insta', {
      autorJid: resolverJidUnificado(sender), nome: perf.nomeInsta, arroba: `@${parsed.usuario}`,
      texto: parsed.legenda || '', fotoPath, avatarPath: perf.avatarPath,
      ehVideo: Boolean(midias.video), duracao: midias.video?.duracao || ''
    });

    const igPostObj = {
      autorJid: resolverJidUnificado(sender),
      usuario: parsed.usuario,
      local: parsed.local,
      musica: parsed.musica,
      legenda: parsed.legenda || '',
      curtidas: parsed.curtidas || '142',
      verificado: perf.verificado,
      temaClaro: perf.temaClaro,
      avatarBuf: avBuf,
      avatarUrl: avBuf ? null : waAvatarUrl,
      fotoBuf, fotoBuf2,
      comentarios: []
    };
    ultimoInstaGrupo.set(from, igPostObj);

    const png = await gerarPrintInstaPost({
      ...igPostObj,
      comentariosCount: 0,
      curtidoPor: 'amigos'
    });
    if (png) {
      const sentIg = await enviarImagemSocial(
        sock, from, msg, png,
        decorarNatal('📸 Postado no Instagram!', `✦ Por *@${parsed.usuario}*${verInfo.avisoVerificado}\n› Comentar: *!comentarinsta <msg>* · Ver aba: *!comentariosinsta* · Repostar nos Stories: *!repostarstory*`)
      );
      if (sentIg?.key?.id) {
        instaPorMsgId.set(sentIg.key.id, igPostObj);
        if (instaPorMsgId.size > 30) instaPorMsgId.delete(instaPorMsgId.keys().next().value);
      }
    }
    return true;
  }

  if (cmd === 'comentarinsta' || cmd === 'comentariosinsta' || cmd === 'vercomentarios' || cmd === 'abacomentarios') {
    const qIdIg = quotedInfo?.stanzaId;
    const igAlvo = (qIdIg && instaPorMsgId.get(qIdIg)) || ultimoInstaGrupo.get(from);
    if (!igAlvo) {
      await sock.sendMessage(from, { text: decorarNatal('💬 Comentários do Instagram', '◈ Poste algo no Instagram primeiro com *!postarinsta*!') }, { quoted: msg });
      return true;
    }
    if (cmd === 'comentarinsta') {
      if (!textoArg) {
        await sock.sendMessage(from, { text: decorarNatal('💬 Comentar no Instagram', 'Escreva seu comentário!\n› Ex: *!comentarinsta Amei essa foto!! 😍*') }, { quoted: msg });
        return true;
      }
      const avBuf = lerBufPath(perf.avatarPath);
      igAlvo.comentarios.push({
        usuario: perf.arrobaInsta || perf.nomeInsta,
        texto: textoArg,
        verificado: Boolean(perf.verificado),
        avatarBuf: avBuf,
        avatarUrl: avBuf ? null : waAvatarUrl,
        tempo: 'agora',
        likes: Math.floor(Math.random() * 18) + 1
      });
    }
    const png = await gerarPrintComentariosInsta_V31({
      autorPost: igAlvo.usuario,
      comentarios: igAlvo.comentarios
    });
    if (png) {
      await enviarImagemSocial(
        sock, from, msg, png,
        decorarNatal(`💬 Comentários · @${igAlvo.usuario}`, `✦ ${igAlvo.comentarios.length} comentário(s) · Comente com *!comentarinsta <mensagem>*!`)
      );
    }
    return true;
  }

  if (cmd === 'repostarinsta') {
    const qIdIg = quotedInfo?.stanzaId;
    const igAlvo = (qIdIg && instaPorMsgId.get(qIdIg)) || ultimoInstaGrupo.get(from);
    if (!igAlvo) {
      await sock.sendMessage(from, { text: decorarNatal('🔁 Repostar no Instagram', '◈ Nenhum post recente do Instagram para repostar!') }, { quoted: msg });
      return true;
    }
    const verInfo = registrarPostEVerificar(perf, allDb);
    const png = await gerarPrintInstaPost({
      ...igAlvo,
      repostadoPor: perf.arrobaInsta,
      comentariosCount: igAlvo.comentarios?.length || 0,
      curtidoPor: perf.arrobaInsta
    });
    if (png) {
      await enviarImagemSocial(
        sock, from, msg, png,
        decorarNatal('🔁 Post Repostado no Instagram!', `✦ *@${perf.arrobaInsta}* repostou a publicação de *@${igAlvo.usuario}*!${verInfo.avisoVerificado}`)
      );
    }
    return true;
  }

  if (cmd === 'postarstory') {
    const midias = await baixarAteDuasFotos(msg, sock, tweetsPorMsgId);
    const parsed = await parseCamposPostInteligente('story', textoArg, { usuario: perf.arrobaInsta, local: '', musica: perf.musicaInsta || '' });
    const verInfo = registrarPostEVerificar(perf, allDb);
    const fotoBuf = midias.fotos[0] || (midias.video ? midias.video.frameBuf : null);
    const avBuf = lerBufPath(perf.avatarPath);
    const png = await gerarPrintInstaStory({
      usuario: parsed.usuario, local: parsed.local, musica: parsed.musica,
      legenda: parsed.legenda || '', tempo: 'agora', verificado: perf.verificado,
      avatarBuf: avBuf, avatarUrl: avBuf ? null : waAvatarUrl, fotoBuf
    });
    if (png) {
      await enviarImagemSocial(
        sock, from, msg, png,
        decorarNatal('🎞️ Novo Story!', `✦ Story de *@${parsed.usuario}*${verInfo.avisoVerificado}\n› Reposte este Story com *!repostarstory*!`)
      );
    }
    return true;
  }

  if (cmd === 'repostarstory') {
    const midias = await baixarAteDuasFotos(msg, sock, tweetsPorMsgId);
    const qIdSt = quotedInfo?.stanzaId;
    const igUlt = (qIdSt && instaPorMsgId.get(qIdSt)) || ultimoInstaGrupo.get(from);
    const twUlt = ultimosTweetsGrupo.get(from);
    const verInfo = registrarPostEVerificar(perf, allDb);

    const fotoCard = midias.fotos[0] || igUlt?.fotoBuf || twUlt?.fotoBuf || null;
    const autorOrig = textoArgRaw.match(/@[a-zA-Z0-9._À-ÿ-]+/)?.[0] || (igUlt ? `@${igUlt.usuario}` : (twUlt?.arroba || `@${perf.arrobaInsta}`));
    const legLimpa = textoArg.replace(/@[a-zA-Z0-9._À-ÿ-]+/, '').trim();
    const avBuf = lerBufPath(perf.avatarPath);

    const png = await gerarPrintInstaStoryRepost({
      usuarioRepost: perf.arrobaInsta,
      autorOriginal: autorOrig,
      legenda: legLimpa,
      tempo: 'agora',
      verificado: perf.verificado,
      avatarBuf: avBuf,
      avatarUrl: avBuf ? null : waAvatarUrl,
      fotoBuf: fotoCard
    });
    if (png) {
      await enviarImagemSocial(
        sock, from, msg, png,
        decorarNatal('🔁 Story Repostado!', `✦ *@${perf.arrobaInsta}* repostou nos Stories o post de *${autorOrig}*!${verInfo.avisoVerificado}`)
      );
    }
    return true;
  }

  if (cmd === 'postartiktok') {
    const midias = await baixarAteDuasFotos(msg, sock, tweetsPorMsgId);
    const parsed = await parseCamposPostInteligente('tiktok', textoArg, {
      usuario: perf.arrobaTiktok,
      musica: `Som original - ${perf.nomeTiktok}`
    });
    const verInfo = registrarPostEVerificar(perf, allDb);
    const fotoBuf = midias.fotos[0] || (midias.video ? midias.video.frameBuf : null);
    let fotoPath = null;
    if (fotoBuf) { fotoPath = path.join(REDES_POSTS_DIR, `tt_${Date.now()}.jpg`); fs.writeFileSync(fotoPath, fotoBuf); }
    const arrobaTT = '@' + parsed.usuario.replace(/^@/, '');
    salvarPostNaTimeline(from, 'tiktok', {
      autorJid: resolverJidUnificado(sender), nome: perf.nomeTiktok, arroba: arrobaTT,
      texto: parsed.legenda || 'Novo vídeo! #fyp', fotoPath, avatarPath: perf.avatarPath,
      ehVideo: true, duracao: midias.video?.duracao || '0:15'
    });
    const avBuf = lerBufPath(perf.avatarPath);
    const png = await gerarPrintTikTok({
      arroba: arrobaTT,
      legenda: parsed.legenda || 'Novo vídeo! #fyp',
      musica: parsed.musica || `Som original - ${perf.nomeTiktok}`,
      avatarBuf: avBuf, avatarUrl: avBuf ? null : waAvatarUrl, fotoBuf
    });
    if (png) await enviarImagemSocial(sock, from, msg, png, decorarNatal('🎬 Postado no TikTok!', `✦ Por *${arrobaTT}*${verInfo.avisoVerificado}`));
    return true;
  }

  // ==================== 10. DM INTERATIVA ENTRE 2 PESSOAS (!dm @membro msg / !responderdm msg / !verdm / !limpardm) ====================
  if (['dm', 'dmfacil', 'responderdm', 'verdm', 'limpardm'].includes(cmd)) {
    const dmDb = loadDB('redes_dms_v24', {});
    const qId = quotedInfo?.stanzaId;

    if (cmd === 'limpardm') {
      const k = (qId && dmsPorMsgId.get(qId)) || ultimaDmGrupo.get(from);
      if (k && dmDb[k]) { delete dmDb[k]; saveDB('redes_dms_v24', dmDb); }
      await sock.sendMessage(from, { text: decorarNatal('DM Limpa', '◈ Conversa de DM zerada! Inicie uma nova com *!dm @membro olá!*') }, { quoted: msg });
      return true;
    }

    let dmKey = (qId && dmsPorMsgId.get(qId)) || ultimaDmGrupo.get(from) || null;
    let outroJid = mentioned;

    if (cmd === 'dm' || cmd === 'dmfacil') {
      if (mentioned && mentioned !== sender) {
        const pair = [sender, mentioned].sort().join('__');
        dmKey = `${from}::${pair}`;
      } else if (!dmKey) {
        await sock.sendMessage(from, {
          text: decorarNatal('💬 DM Interativa', 'Para iniciar uma DM real entre 2 pessoas:\n› *!dm @membro sua mensagem*\n› Depois a outra pessoa só responde com *!responderdm resposta dela* (aceita foto, vídeo e áudio) — cada um fala só por si!')
        }, { quoted: msg });
        return true;
      }
    }

    if (!dmKey) {
      await sock.sendMessage(from, { text: decorarNatal('DM Interativa', '◈ Nenhuma DM ativa ainda! Inicie com *!dm @membro oi!*') }, { quoted: msg });
      return true;
    }

    if (!dmDb[dmKey]) {
      dmDb[dmKey] = {
        pA: sender,
        pB: outroJid || sender,
        mensagens: []
      };
    }
    const conv = dmDb[dmKey];

    if (cmd !== 'verdm') {
      const midiaDm = await baixarMidiaParaRespostaTweet(msg, sock, dmsPorMsgId);
      const msgLimpa = textoArgRaw.replace(/@\d+/g, '').trim();
      if (!msgLimpa && !midiaDm) {
        await sock.sendMessage(from, { text: decorarNatal('Enviar na DM', `Digite a mensagem ou anexe foto/vídeo/áudio com *!${cmd}*!`) }, { quoted: msg });
        return true;
      }
      let fotoPath = null, ehVideo = false, ehAudio = false, duracao = '';
      if (midiaDm?.tipo === 'image') { fotoPath = path.join(REDES_POSTS_DIR, `dm_${Date.now()}.jpg`); fs.writeFileSync(fotoPath, midiaDm.buffer); }
      else if (midiaDm?.tipo === 'video') { ehVideo = true; duracao = midiaDm.duracao || '0:12'; if (midiaDm.frameBuf) { fotoPath = path.join(REDES_POSTS_DIR, `dmv_${Date.now()}.jpg`); fs.writeFileSync(fotoPath, midiaDm.frameBuf); } }
      else if (midiaDm?.tipo === 'audio') { ehAudio = true; duracao = midiaDm.duracao || '0:09'; }

      const hora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      conv.mensagens.push({
        autorJid: sender,
        autorNome: perf.nomeX,
        texto: msgLimpa,
        fotoPath, ehVideo, ehAudio, duracao, hora
      });
      if (conv.mensagens.length > 15) conv.mensagens = conv.mensagens.slice(-15);
      saveDB('redes_dms_v24', dmDb);
    }

    // Lado direito = remetente atual (pA da visão atual); lado esquerdo = a outra pessoa!
    const outroId = conv.pA === sender ? conv.pB : conv.pA;
    const outroPerf = getPerfilRede(db, outroId, 'Contato');
    let outroAvUrl = null;
    try { outroAvUrl = await sock.profilePictureUrl(outroId, 'image'); } catch {}

    const msgsRender = conv.mensagens.map(item => ({
      lado: item.autorJid === conv.pA ? 'dir' : 'esq',
      autorNome: item.autorNome,
      texto: item.texto,
      fotoBuf: lerBufPath(item.fotoPath),
      ehVideo: item.ehVideo,
      ehAudio: item.ehAudio,
      duracao: item.duracao,
      hora: item.hora
    }));

    const png = await gerarPrintDMInterativaV24({
      nomeOutro: outroPerf.nomeX,
      arrobaOutro: outroPerf.arrobaX,
      avatarBuf: lerBufPath(outroPerf.avatarPath),
      avatarUrl: outroPerf.avatarPath ? null : outroAvUrl,
      verificado: outroPerf.verificado,
      corVerificado: outroPerf.corVerificado,
      entrouEm: outroPerf.entrou,
      seguidores: outroPerf.seguidores,
      mensagens: msgsRender
    });

    const sent = await enviarImagemSocial(
      sock, from, msg, png,
      decorarNatal('💬 DM Interativa', `✦ Responda esta conversa usando *!responderdm sua mensagem*!`)
    );
    ultimaDmGrupo.set(from, dmKey);
    if (sent?.key?.id) dmsPorMsgId.set(sent.key.id, dmKey);
    return true;
  }

  // ==================== 11. WHATSAPP CHAT INTERATIVO (!zapchat / !responderzap) ====================
  if (cmd === 'zapchat' || cmd === 'responderzap') {
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal('💬 Print WhatsApp Interativo', 'Use *!zapchat <mensagem>* e outra pessoa pode continuar com *!responderzap <mensagem>*!') }, { quoted: msg });
      return true;
    }
    let stZap = ultimoZapGrupo.get(from);
    if (cmd === 'zapchat' || !stZap) {
      stZap = { p1: sender, titulo: perf.nomeZap, mensagens: [] };
      ultimoZapGrupo.set(from, stZap);
    }
    const hora = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    stZap.mensagens.push({
      lado: sender === stZap.p1 ? 'dir' : 'esq',
      autor: perf.nomeZap,
      texto: textoArg,
      hora
    });
    if (stZap.mensagens.length > 7) stZap.mensagens = stZap.mensagens.slice(-7);
    const png = await gerarPrintWhatsAppChatV24({ titulo: stZap.titulo, mensagens: stZap.mensagens });
    if (png) await enviarImagemSocial(sock, from, msg, png, decorarNatal('💚 Conversa WhatsApp', '› Continue com *!responderzap <mensagem>*!'));
    return true;
  }

  // ==================== 11B. EDITAR, APAGAR & PERSONALIZAR MÉTRICAS DO TWEET (v26!) ====================
  if (['editartweet', 'editartw', 'editarresposta', 'apagartweet', 'deletartweet', 'customtweet', 'personalizartweet', 'metricastweet'].includes(cmd)) {
    const qId = quotedInfo?.stanzaId;
    let tweetAlvo = (qId && tweetsPorMsgId.get(qId)) || ultimosTweetsGrupo.get(from);

    if (!tweetAlvo) {
      await sock.sendMessage(from, { text: decorarNatal('Tweet Não Encontrado', '◈ Responda o print do tweet ou poste um com *!tweet* primeiro!') }, { quoted: msg });
      return true;
    }

    if (cmd === 'apagartweet' || cmd === 'deletartweet') {
      if (tweetAlvo.sentKey) {
        await sock.sendMessage(from, { delete: tweetAlvo.sentKey }).catch(() => {});
      }
      if (qId) {
        await sock.sendMessage(from, { delete: { remoteJid: from, id: qId, fromMe: true } }).catch(() => {});
        tweetsPorMsgId.delete(qId);
      }
      if (ultimosTweetsGrupo.get(from) === tweetAlvo) ultimosTweetsGrupo.delete(from);
      if (tweetAlvo.idNum) {
        const tlDb = loadDB('redes_timeline_v24', {});
        if (tlDb[from]?.x) {
          tlDb[from].x = tlDb[from].x.filter(p => p.idNum !== tweetAlvo.idNum);
          saveDB('redes_timeline_v24', tlDb);
        }
      }
      await sock.sendMessage(from, { text: decorarNatal('🗑️ Tweet Apagado!', '✦ A publicação foi apagada do chat e removida da timeline!') }, { quoted: msg });
      return true;
    }

    if (cmd === 'editartweet' || cmd === 'editartw' || cmd === 'editarresposta') {
      const midiaNova = await baixarMidiaParaRespostaTweet(msg, sock, tweetsPorMsgId);
      if (!textoArg && !midiaNova) {
        await sock.sendMessage(from, {
          text: decorarNatal('✏️ Editar Sua Mensagem/Resposta', 'Responda o tweet com:\n*!editartweet Novo texto corrigido!*\n› Edita *apenas a sua própria resposta* na thread (ou seu próprio tweet se o tweet for seu!).\n› Para forçar editar o tweet original sendo o autor: *!editartweet original <texto>*')
        }, { quoted: msg });
        return true;
      }

      const unifSender = resolverJidUnificado(sender);
      const ehAutorOriginal = tweetAlvo.autorJid && (tweetAlvo.autorJid === unifSender || numLimpo(tweetAlvo.autorJid) === numLimpo(sender));
      // Procura a ÚLTIMA resposta DENTRO DA THREAD que pertence a ESTA pessoa!
      const coms = tweetAlvo.comentarios || [];
      let idxMinhaResp = -1;
      for (let i = coms.length - 1; i >= 0; i--) {
        const c = coms[i];
        if (
          (c.autorJid && (c.autorJid === unifSender || numLimpo(c.autorJid) === numLimpo(sender))) ||
          (!c.autorJid && c.arroba && c.arroba.toLowerCase() === (perf.arrobaX || '').toLowerCase())
        ) {
          idxMinhaResp = i;
          break;
        }
      }

      const querForcarOriginal = /^original\s+/i.test(textoArg);
      const textoCorrigido = querForcarOriginal ? textoArg.replace(/^original\s+/i, '').trim() : textoArg;

      // Prioridade: se a pessoa comentou na thread (e não forçou "original"), edita A RESPOSTA DELA!
      if (idxMinhaResp >= 0 && (!querForcarOriginal || !ehAutorOriginal)) {
        const alvoResp = coms[idxMinhaResp];
        if (textoCorrigido) alvoResp.texto = textoCorrigido;
        if (midiaNova?.tipo === 'image') { alvoResp.fotoBuf = midiaNova.buffer; alvoResp.ehVideo = false; }
        else if (midiaNova?.tipo === 'video') { alvoResp.fotoBuf = midiaNova.frameBuf || null; alvoResp.ehVideo = true; alvoResp.duracao = midiaNova.duracao || '0:10'; }
        if (tweetAlvo.sentKey) await sock.sendMessage(from, { delete: tweetAlvo.sentKey }).catch(() => {});

        const png = await gerarPrintTweetThreadV24({ tweet: tweetAlvo, comentarios: coms, temaClaro: tweetAlvo.temaClaro });
        const sent = await enviarImagemSocial(sock, from, msg, png, decorarNatal('✏️ Sua Resposta Foi Editada!', `✦ Comentário de *${perf.nomeX}* atualizado sem alterar o tweet original!`));
        if (sent?.key) { tweetAlvo.sentKey = sent.key; tweetsPorMsgId.set(sent.key.id, tweetAlvo); }
        ultimosTweetsGrupo.set(from, tweetAlvo);
        return true;
      }

      // Se NÃO tem resposta na thread, só pode editar o tweet original se FOR o autor dele!
      if (!ehAutorOriginal) {
        await sock.sendMessage(from, {
          text: decorarNatal('🔒 Permissão Negada', '◈ Você só pode editar o *seu próprio tweet* ou o *seu próprio comentário* nesta thread!')
        }, { quoted: msg });
        return true;
      }

      if (textoCorrigido) tweetAlvo.texto = textoCorrigido;
      if (midiaNova?.tipo === 'image') { tweetAlvo.fotoBuf = midiaNova.buffer; tweetAlvo.ehVideo = false; }
      else if (midiaNova?.tipo === 'video') { tweetAlvo.fotoBuf = midiaNova.frameBuf || null; tweetAlvo.ehVideo = true; tweetAlvo.duracao = midiaNova.duracao || '0:15'; }

      if (tweetAlvo.idNum) {
        const tlDb = loadDB('redes_timeline_v24', {});
        const hit = (tlDb[from]?.x || []).find(p => p.idNum === tweetAlvo.idNum);
        if (hit && textoCorrigido) { hit.texto = textoCorrigido; saveDB('redes_timeline_v24', tlDb); }
      }
      if (tweetAlvo.sentKey) await sock.sendMessage(from, { delete: tweetAlvo.sentKey }).catch(() => {});

      const png = await gerarPrintTweetThreadV24({ tweet: tweetAlvo, comentarios: coms, temaClaro: tweetAlvo.temaClaro });
      const sent = await enviarImagemSocial(sock, from, msg, png, decorarNatal('✏️ Seu Tweet Foi Editado!', `✦ Publicação de *${tweetAlvo.nome}* atualizada!`));
      if (sent?.key) { tweetAlvo.sentKey = sent.key; tweetsPorMsgId.set(sent.key.id, tweetAlvo); }
      ultimosTweetsGrupo.set(from, tweetAlvo);
      return true;
    }

    // !customtweet Views | Curtidas | Retweets | Salvos | Hora/Data
    if (!textoArgRaw) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          '⚙️ Personalizar Métricas do Tweet',
          'Separe com `|` (responda um tweet ou altera o último):\n*!customtweet Views | Curtidas | Retweets | Salvos | Hora/Data*\n\n' +
          '› *Exemplo:*\n*!customtweet 1.2M | 89K | 14K | 3.2K | 23:45 · Dec 8, 2026*'
        )
      }, { quoted: msg });
      return true;
    }
    const [vw, lk, rt, sv, hd] = textoArgRaw.split('|').map(x => x.trim());
    if (vw) tweetAlvo.views = vw.slice(0, 14);
    if (lk) tweetAlvo.curtidas = lk.slice(0, 14);
    if (rt) tweetAlvo.retweets = rt.slice(0, 14);
    if (sv) tweetAlvo.salvos = sv.slice(0, 14);
    if (hd) tweetAlvo.horaData = hd.slice(0, 32);

    const png = await gerarPrintTweetThreadV24({ tweet: tweetAlvo, comentarios: tweetAlvo.comentarios || [], temaClaro: tweetAlvo.temaClaro });
    const sent = await enviarImagemSocial(sock, from, msg, png, decorarNatal('⚙️ Tweet Personalizado!', '✦ Métricas atualizadas com sucesso!'));
    if (sent?.key) { tweetAlvo.sentKey = sent.key; tweetsPorMsgId.set(sent.key.id, tweetAlvo); }
    return true;
  }

  // ==================== 11C. 11 NOVAS BRINCADEIRAS DE PLACA / CARD COM FOTO (ESTILO !naodenemagua!) ====================
  if (MEME_TEMPLATES_V26[cmd]) {
    const midia = await baixarMidiaQualquer(msg);
    const fotoAnex = midia?.tipo === 'image' ? midia.buffer : null;
    const alvoJid = mentioned || sender;
    const motivoArg = textoArgRaw.replace(/@\d+/g, '').trim();
    const alvoNome = resolverNomeLimpo(alvoJid, alvoJid === sender ? pushName : 'Membro');
    let avUrl = null;
    if (!fotoAnex) { try { avUrl = await sock.profilePictureUrl(alvoJid, 'image'); } catch {} }
    const png = await gerarCardMemeFotoV26({ tipoCmd: cmd, nomeAlvo: alvoNome, motivoExtra: motivoArg, avatarBuf: fotoAnex, avatarUrl: avUrl });
    const cap = decorarNatal(`🎭 ${MEME_TEMPLATES_V26[cmd].topo}`, `✦ Gerado para *${alvoNome}*!${motivoArg ? `\n◈ _${motivoArg}_` : ''}`);
    await enviarImagemSocial(sock, from, msg, png, cap, mentioned ? [mentioned] : undefined);
    return true;
  }

  if (cmd === 'casalperfeito') {
    const mencoes = m?.extendedTextMessage?.contextInfo?.mentionedJid || [];
    const j1 = mencoes[0] || sender;
    const j2 = mencoes[1] || (mencoes[0] ? sender : (quotedInfo?.participant || sender));
    const n1 = resolverNomeLimpo(j1, pushName);
    const n2 = resolverNomeLimpo(j2, 'Crush');
    let av1 = null, av2 = null;
    try { av1 = await sock.profilePictureUrl(j1, 'image'); } catch {}
    try { av2 = await sock.profilePictureUrl(j2, 'image'); } catch {}
    const pct = Math.floor(Math.random() * 46) + 55;
    const frase = pct >= 90 ? 'Alma gêmea confirmada! Já podem marcar o casamento! 💍' : pct >= 75 ? 'Química absurda — casal nota 10! 💖' : 'Tem futuro demais se chamarem na DM! 👀';
    const png = await gerarCardCasalPerfeito({ nome1: n1, nome2: n2, av1Url: av1, av2Url: av2, pct, frase });
    await enviarImagemSocial(sock, from, msg, png, decorarNatal('💖 Casal Perfeito', `*${n1}* + *${n2}* = *${pct}%*\n${frase}`), [j1, j2]);
    return true;
  }

  // ==================== 12. MEME "ATENÇÃO!!!! NÃO DÊ NEM ÁGUA" (CORRIGIDO: NOME REAL EM VEZ DE NÚMERO CRU!) ====================
  if (['naodenemagua', 'nemagua', 'proibidowater'].includes(cmd)) {
    const midia = await baixarMidiaQualquer(msg);
    const fotoAnex = midia?.tipo === 'image' ? midia.buffer : null;
    const alvoJid = mentioned || sender;
    const alvoPerfil = db[alvoJid] || loadDB('perfil_custom', {})[alvoJid] || null;
    const nomeArgLimpo = textoArgRaw.replace(/@\d+/g, '').trim();
    const alvoNome = nomeArgLimpo || alvoPerfil?.nick || alvoPerfil?.nome || (alvoJid === sender ? pushName : 'Este Membro');
    let avUrl = null;
    if (!fotoAnex) {
      try { avUrl = await sock.profilePictureUrl(alvoJid, 'image'); } catch {}
    }
    const png = await gerarCardNaoDeNemAgua({ nomeAlvo: alvoNome, avatarBuf: fotoAnex, avatarUrl: avUrl });
    const cap = decorarNatal('🚫 ATENÇÃO!!!! NÃO DÊ NEM ÁGUA!', `⚠️ Aviso oficial emitido para ${mentioned ? `@${numLimpo(alvoJid)}` : `*${alvoNome}*`}!`);
    await enviarImagemSocial(sock, from, msg, png, cap, mentioned ? [mentioned] : undefined);
    return true;
  }

  // ==================== 13. CARDS SOCIAIS EXTRAS ====================
  const extrasCards = {
    boletim:     ['BOLETIM OFICIAL', `Aluno(a): ${mentioned ? (db[mentioned]?.nome || 'Membro') : pushName}\n• Participação: 10.0\n• Criatividade: 9.8\n• Carisma: 10.0\n• Foco: ${(Math.random()*3+7).toFixed(1)}\nResultado: APROVADO COM HONRAS!`, '#0f172a', '#1e3a8a', '#38bdf8'],
    multasocial: ['MULTA OFICIAL', `Infrator(a): ${mentioned ? (db[mentioned]?.nome || 'Membro') : pushName}\nMotivo: ${textoArgRaw.replace(/@\d+/g, '').trim() || 'Excesso de estilo e carisma sem licença!'}\nValor: 250 Golds`, '#2b0909', '#7f1d1d', '#f87171'],
    certidaovip: ['CERTIDÃO VIP OFICIAL', `Certificamos que ${mentioned ? (db[mentioned]?.nome || 'Membro') : pushName} é oficialmente DESTAQUE VIP!\nMotivo: ${textoArgRaw.replace(/@\d+/g, '').trim() || 'Presença lendária no grupo'}`, '#1a1204', '#713f12', '#facc15'],
    nota10:      ['AVALIAÇÃO OFICIAL · NOTA 10!', `Alvo: ${mentioned ? (db[mentioned]?.nome || 'Membro') : pushName}\nCarisma: 10/10\nCriatividade: 10/10\nEstilo: 10/10\nVeredito: APROVADO!`, '#052e16', '#0f4c5c', '#48f5c7']
  };
  if (extrasCards[cmd]) {
    const [tit, corpo, c1, c2, acc] = extrasCards[cmd];
    const png = gerarCardUniversalAuto({ titulo: tit, corpo, categoria: 'CARD SOCIAL · VIPERBOT v24', cor1: c1, cor2: c2, accent: acc });
    await enviarImagemSocial(sock, from, msg, png, decorarNatal(tit, corpo), mentioned ? [mentioned] : undefined);
    return true;
  }

  return false;
}

module.exports = { handleRedesSociaisV23, detectarResponderTwitterNatural, ALL_REDES_V23_COMMANDS };
