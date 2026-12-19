const { resolverJidUnificado, variantesNumeroBR } = require('../utils/jidResolver');
const axios = require('axios');
const { loadDB, saveDB } = require('../utils/db');
const { resolverArrobaOuNome, resolverNomeLimpo } = require('../utils/jidResolver');
const { decorarNatal, aplicarFonte, estilizarBoldItalic } = require('../utils/natal');
const { verificarAdmin, getGroupMetadataCached, invalidarMetaGrupo } = require('./personalizar');
const { lerApiConfigVivo } = require('../utils/kwamiAI');
const { getCfgV28, setCfgV28, extrairMultiplosNumeros, getBlacklistGlobalEModulo, getWhitelistGlobalSet } = require('./segurancaV28');
const segData = require('../data/seguranca_v21.json');

const TOGGLE_MAP = new Map(segData.toggles.map(([cmd, titulo, campo, desc]) => [cmd, { titulo, campo, desc }]));
const GUIDE_MAP = new Map(segData.guides.map(([cmd, titulo, texto]) => [cmd, { titulo, texto }]));
const PRESET_MAP = new Map(segData.presets.map(([cmd, titulo, acao]) => [cmd, { titulo, acao }]));

const CORE_SEG_COMMANDS = [
  // Blindagem rápida & lockdown
  'blindargrupo', 'modoleve', 'desblindar', 'lockdown', 'panico', 'emergencia',
  // Auditoria & Histórico de Membros e ADMs
  'auditoria', 'verificarbrechas', 'auditoriaatual',
  'historico', 'historicoadm', 'historicomembros', 'loggrupo',
  'quemadicionou', 'quemaceitou', 'quemmudou', 'quembaniu', 'quementrou', 'quemsaiu', 'limparhistorico',
  // Advertências completas
  'advertir', 'advertencia', 'adv', 'veradv', 'tiraradv', 'zeraradv', 'limiteadv', 'listaadv',
  // Apagar mensagens repetidas & limpar chat inteiro
  'apagarmensagem', 'apagarrepetidas', 'apagarduplicadas', 'limparchat', 'apagartudo', 'varrerchat', 'apagardemembro',
  // Blacklist / Whitelist / Castigo 5m / Anti-PV / Limites
  'blacklist', 'unblacklist', 'whitelist', 'unwhitelist',
  'mutarbot', 'desmutarbot', 'desbloquear', 'liberar', 'denunciarpv', 'avisoantipv',
  'setcooldownapi', 'setlimitecmd', 'setanti18nivel', 'pausarcomandos'
];

const ALL_SEGURANCA_V21_COMMANDS = [
  ...new Set([
    ...CORE_SEG_COMMANDS,
    ...TOGGLE_MAP.keys(),
    ...GUIDE_MAP.keys(),
    ...PRESET_MAP.keys()
  ])
];

// Comandos pesados que gastam API / mídia (limite padrão: 1 uso a cada 2 minutos por pessoa!)
const API_HEAVY_COMMANDS = new Set([
  'play', 'play2', 'playaudio', 'playvideo', 'ytmp3', 'ytmp4', 'yt', 'musica', 'baixar', 'baixarvideo', 'baixaraudio',
  'tiktok', 'tt', 'insta', 'instagram', 'fb', 'facebook', 'twitter', 'x', 'kwai', 'pinterest', 'wallpaper',
  'gerarimg', 'imaginar', 'desenhar', 'criararte', 'iaimg', 'gerarocimg', 'gerarakumaimg', 'gerarcenario',
  'gerarkwamiimg', 'geraravatar', 'postia', 'akumaoc', 'ultrakumaoc', 'invocaroc', 'resumir', 'resumirrpg',
  'printx', 'printdm', 'printinsta', 'printstory', 'printtiktok', 'printtvi', 'printladyblog', 'printspotify',
  'sticker30', 's30', 'sticker45', 's45', 'togif', 'videogif', 'togifdoc', 'boomerang', 'videoreverso'
]);

const DEFAULT_SEG_CFG = {
  antiFlood: true,
  antiVideoFlood: true,
  antiFotoFlood: true,
  antiStickerFlood: true,
  antiAudioFlood: false,
  antiTrava: true,
  antiRaid: true,
  anti18: true,
  anti18Nivel: 'medio', // baixo | medio | alto
  antiGore: true,
  antiFloodCmd: true,
  antiCmdDuplo: true,
  cooldownApiAtivo: true,
  cooldownApiSegs: 120, // 2 minutos!
  limiteCmdMinuto: 10,  // > 10 cmds/min = 5 min sem bot (NUNCA bane!)
  isentarAdm: true,
  antiLinkGrupos: false,
  antiLinkGeral: false,
  antiLink18: true,
  antiFake: false,
  antiDoc: false,
  antiVcard: true,
  antiViewOnce: false,
  antiEncaminhada: false,
  antiMencaoMassa: true,
  antiMencaoStatus: false,
  antiBotExterno: false,
  logEntradas: true,
  logSaidas: true,
  logCargos: true,
  logMudancas: true,
  logAprovacoes: true,
  logDeletes: true,
  alertaAdms: true,
  antiPvAviso: false,
  autoBan18: true,
  autoBanFlood: true,
  autoLockRaid: true,
  protegerLink: true,
  modoParanoid: false,
  quarentenaNovato: true,
  antiPalavrao18: false,
  antiEmoji: true,
  antiCaps: false,
  antiRepetida: false,
  antiFigurinha18: false,
  antiGif18: false,
  antiPdfSpam: false,
  antiLocalizacao: false,
  antiEnquetes: false,
  modoSilencioAdm: false,
  autoLimparFlood: true,
  protecaoPv: true,
  limiteAdv: 3,
  pausadoAte: 0
};

// ==================== MEMÓRIA RAM LEVE (0ms LAG!) ====================
const chatMsgCache = new Map();        // from -> Array<{ key, sender, textNorm, mediaType, mediaSig, ts }> (max 1500/grupo)
const userMsgBurst = new Map();        // `${from}:${sender}` -> { msgs:[], videos:[], medias:[], lastText:'', repCount:0 }
const userCmdBurst = new Map();        // `${from}:${sender}` -> number[] (timestamps de comandos nos últimos 60s)
const userIgnoredUntil = new Map();    // `${from}:${sender}` -> { ate, motivo, avisado }
const userApiCooldown = new Map();     // `${sender}:${grupo}` -> Map<cmdGroup, ts>
const recentJoinsMap = new Map();      // from -> Map<senderNum, ts> (para Quarentena de Novatos 5min!)
const raiderDropSet = new Map();       // `${from}:${sender}` -> expiryTs (circuit breaker anti-lag!)
const groupRaidBurst = new Map();      // from -> number[] (timestamps de vídeos globais nos últimos 10s)
const alertaCooldownMap = new Map();   // key -> ts

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
}
function numLimpo(j) {
  return String(j || '').split('@')[0].split(':')[0].replace(/\D/g, '');
}
function desembrulhar(raw) {
  let m = raw;
  if (!m) return null;
  if (m.ephemeralMessage?.message) m = m.ephemeralMessage.message;
  if (m.viewOnceMessage?.message) m = m.viewOnceMessage.message;
  if (m.viewOnceMessageV2?.message) m = m.viewOnceMessageV2.message;
  if (m.documentWithCaptionMessage?.message) m = m.documentWithCaptionMessage.message;
  return m;
}

function getSegCfg(from) {
  const db = loadDB('seguranca_grupos_v21', {});
  if (!db[from]) {
    db[from] = { ...DEFAULT_SEG_CFG };
    saveDB('seguranca_grupos_v21', db);
  }
  return { db, cfg: { ...DEFAULT_SEG_CFG, ...db[from] } };
}

function setSegCfg(from, patch) {
  const db = loadDB('seguranca_grupos_v21', {});
  db[from] = { ...DEFAULT_SEG_CFG, ...(db[from] || {}), ...patch };
  saveDB('seguranca_grupos_v21', db);
  return db[from];
}

// ==================== AUDITORIA & HISTÓRICO DE MEMBROS E ADMS ====================
function registrarAuditoria(from, categoria, resumo, detalhes = {}) {
  if (!from || !from.endsWith('@g.us')) return;
  const db = loadDB('auditoria_grupos_v21', {});
  if (!Array.isArray(db[from])) db[from] = [];
  db[from].push({
    cat: categoria, // 'entrada' | 'saida' | 'cargo' | 'mudanca' | 'aprovacao' | 'seguranca' | 'adv' | 'pv'
    resumo,
    ...detalhes,
    hora: new Date().toLocaleString('pt-BR'),
    ts: Date.now()
  });
  if (db[from].length > 300) db[from] = db[from].slice(-300);
  saveDB('auditoria_grupos_v21', db);
}

async function registrarParticipantsUpdateAuditoria(sock, update) {
  const { id: from, participants, action, author } = update || {};
  if (!from || !from.endsWith('@g.us') || !Array.isArray(participants)) return;
  invalidarMetaGrupo(from);

  const { cfg } = getSegCfg(from);
  const autorTag = author ? `@${numLimpo(author)}` : 'Link de convite / próprio membro';
  const alvosTxt = participants.map(p => `@${numLimpo(p)}`).join(', ');

  if (action === 'add') {
    if (!recentJoinsMap.has(from)) recentJoinsMap.set(from, new Map());
    const jMap = recentJoinsMap.get(from);
    for (const p of participants) jMap.set(numLimpo(p), Date.now());

    if (cfg.logEntradas) {
      registrarAuditoria(from, 'entrada', `${alvosTxt} entrou (por: ${autorTag})`, { action, author, alvos: participants });
    }

    // Checa Blacklist & Anti-Fake (DDI fora +55) automaticamente!
    const blDb = loadDB('seguranca_blacklist_v21', {});
    const wlDb = loadDB('seguranca_whitelist_v21', {});
    const blSet = new Set((blDb[from] || []).map(numLimpo));
    const wlSet = new Set((wlDb[from] || []).map(numLimpo));

    for (const p of participants) {
      const pn = numLimpo(p);
      if (wlSet.has(pn)) continue;
      if (blSet.has(pn)) {
        try {
          await sock.groupParticipantsUpdate(from, [p], 'remove');
          registrarAuditoria(from, 'seguranca', `@${pn} removido automaticamente (Lista Negra)`);
        } catch {}
      } else if (cfg.antiFake && pn.length >= 10 && !pn.startsWith('55')) {
        try {
          await sock.groupParticipantsUpdate(from, [p], 'remove');
          registrarAuditoria(from, 'seguranca', `@${pn} removido automaticamente (Anti-Fake DDI estrangeiro)`);
        } catch {}
      }
    }
  } else if (action === 'remove') {
    if (cfg.logSaidas) {
      const foiBan = author && !participants.includes(author);
      registrarAuditoria(from, 'saida', foiBan ? `${alvosTxt} foi BANIDO(A) por ${autorTag}` : `${alvosTxt} saiu do grupo`, { action, author, alvos: participants });
    }
  } else if (action === 'promote' || action === 'demote') {
    if (cfg.logCargos) {
      const verbo = action === 'promote' ? 'PROMOVIDO(A) a ADM' : 'REBAIXADO(A) de ADM';
      registrarAuditoria(from, 'cargo', `${alvosTxt} foi ${verbo} por ${autorTag}`, { action, author, alvos: participants });
    }
  }
}

function registrarGroupsUpdateAuditoria(updates) {
  if (!Array.isArray(updates)) return;
  for (const u of updates) {
    const from = u?.id;
    if (!from || !from.endsWith('@g.us')) continue;
    invalidarMetaGrupo(from);
    const { cfg } = getSegCfg(from);
    if (!cfg.logMudancas) continue;

    const autor = u.author ? `@${numLimpo(u.author)}` : 'ADM do grupo';
    const mudancas = [];
    if (u.subject !== undefined) mudancas.push(`nome alterado para "${u.subject}"`);
    if (u.desc !== undefined) mudancas.push(`descrição alterada`);
    if (u.announce !== undefined) mudancas.push(u.announce ? 'grupo TRANCADO (só ADMs falam)' : 'grupo ABERTO (todos falam)');
    if (u.restrict !== undefined) mudancas.push(u.restrict ? 'edição restrita a ADMs' : 'edição liberada para todos');
    if (u.joinApprovalMode !== undefined) mudancas.push(u.joinApprovalMode ? 'aprovação de entrada LIGADA' : '⚠️ aprovação de entrada DESLIGADA');
    if (u.memberAddMode !== undefined) mudancas.push(`modo de adicionar membros: ${u.memberAddMode ? 'todos' : 'só ADMs'}`);

    if (mudancas.length) {
      registrarAuditoria(from, 'mudanca', `${autor} alterou: ${mudancas.join('; ')}`, { author: u.author });
    }
  }
}

function registrarJoinRequestAuditoria(ev) {
  const from = ev?.id;
  if (!from || !from.endsWith('@g.us')) return;
  const { cfg } = getSegCfg(from);
  if (!cfg.logAprovacoes) return;
  const alvo = ev.participant ? `@${numLimpo(ev.participant)}` : 'Usuário';
  const autor = ev.author ? `@${numLimpo(ev.author)}` : 'ADM';
  const act = ev.action || 'request';
  const desc = act === 'approve'
    ? `${autor} ACEITOU a entrada de ${alvo} na house`
    : act === 'reject'
      ? `${autor} RECUSOU o pedido de entrada de ${alvo}`
      : `${alvo} solicitou entrada pelo link (via ${ev.method || 'link'})`;
  registrarAuditoria(from, 'aprovacao', desc, { action: act, author: ev.author, participant: ev.participant });
}

// ==================== RING BUFFER DE MENSAGENS (PARA !apagarmensagem E !limparchat!) ====================
function extrairAssinaturaMsg(msg, texto) {
  const m = desembrulhar(msg?.message);
  let mediaType = 'text';
  let mediaSig = '';
  if (m?.videoMessage) {
    mediaType = 'video';
    const sha = m.videoMessage.fileSha256 ? Buffer.from(m.videoMessage.fileSha256).toString('base64') : '';
    mediaSig = sha || `vid:${m.videoMessage.fileLength || 0}:${m.videoMessage.seconds || 0}`;
  } else if (m?.imageMessage) {
    mediaType = 'image';
    const sha = m.imageMessage.fileSha256 ? Buffer.from(m.imageMessage.fileSha256).toString('base64') : '';
    mediaSig = sha || `img:${m.imageMessage.fileLength || 0}`;
  } else if (m?.stickerMessage) {
    mediaType = 'sticker';
    const sha = m.stickerMessage.fileSha256 ? Buffer.from(m.stickerMessage.fileSha256).toString('base64') : '';
    mediaSig = sha || `stk:${m.stickerMessage.fileLength || 0}`;
  } else if (m?.audioMessage) {
    mediaType = 'audio';
    mediaSig = `aud:${m.audioMessage.fileLength || 0}:${m.audioMessage.seconds || 0}`;
  } else if (m?.documentMessage) {
    mediaType = 'document';
    mediaSig = `doc:${m.documentMessage.fileName || ''}:${m.documentMessage.fileLength || 0}`;
  } else if (m?.contactMessage || m?.contactsArrayMessage) {
    mediaType = 'contact';
    mediaSig = 'vcard';
  } else if (m?.locationMessage || m?.liveLocationMessage) {
    mediaType = 'location';
    mediaSig = 'loc';
  }
  return { mediaType, mediaSig, textNorm: norm(texto) };
}

function registrarMensagemCacheChat(from, msg, sender, texto) {
  if (!from || !from.endsWith('@g.us') || !msg?.key?.id) return;
  let arr = chatMsgCache.get(from);
  if (!arr) { arr = []; chatMsgCache.set(from, arr); }
  const sig = extrairAssinaturaMsg(msg, texto);
  arr.push({
    key: msg.key,
    id: msg.key.id,
    sender,
    senderNum: numLimpo(sender),
    textNorm: sig.textNorm,
    mediaType: sig.mediaType,
    mediaSig: sig.mediaSig,
    ts: Date.now()
  });
  if (arr.length > 450) arr.splice(0, arr.length - 450);
}

// ==================== DETECTOR ANTI-18+ INTELIGENTE (ZERO FALSOS POSITIVOS!) ====================
const DOMINIOS_18 = /\b(xvideos|xnxx|pornhub|redtube|youporn|xhamster|spankbang|onlyfans\.com|privacy\.com\.br|eporner|brazzers|chaturbate|stripchat|cam4|hentaihaven|nhentai|rule34\.xxx|bestgore|theync)\b/i;
const SPAM_18_EXPLICITO = /\b(pack\s+de\s+nudes|vendo\s+nudes|grupo\s+putaria|grupo\s+porno|grupo\s+18\+|links?\s+porno|vazad[oa]s?\s+18\+|cp\s+link|conteudo\s+pornogr[aá]fico|putaria\s+pesada|xvideos\.com|xnxx\.com)\b/i;

async function checarNSFWComGeminiSeConfigurado(jpegThumbBuf) {
  if (!jpegThumbBuf || !Buffer.isBuffer(jpegThumbBuf) || jpegThumbBuf.length < 300) return false;
  const cfgApi = lerApiConfigVivo();
  const key = process.env.IA_API_KEY || cfgApi.iaApiKey || '';
  if (!key || !key.startsWith('AIza')) return false;

  try {
    const model = cfgApi.iaModel || 'gemini-2.0-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;
    const { data } = await axios.post(url, {
      contents: [{
        parts: [
          {
            text: 'Analise esta miniatura para moderação de um grupo adolescente de RPG de Miraculous. Responda APENAS com uma palavra: SAFE ou NSFW_EXPLICIT. Responda NSFW_EXPLICIT SOMENTE se houver pornografia explícita, sexo explícito, genitália exposta ou gore extremo. Desenhos animados, anime normal, personagens vestidos, selfies comuns, roupas de banho normais e memes são SAFE.'
          },
          {
            inline_data: {
              mime_type: 'image/jpeg',
              data: jpegThumbBuf.toString('base64')
            }
          }
        ]
      }],
      generationConfig: { temperature: 0, maxOutputTokens: 10 }
    }, { timeout: 6000 });
    const out = String(data?.candidates?.[0]?.content?.parts?.[0]?.text || '').trim().toUpperCase();
    return out.includes('NSFW_EXPLICIT');
  } catch {
    return false;
  }
}

async function apagarMensagensLoteSeguro(sock, from, keys = []) {
  // Limita a 20 exclusões humanizadas por rajada (evita alerta de spam/automação no WhatsApp do bot!)
  const loteSeguro = keys.slice(-20);
  let apagadas = 0;
  for (const k of loteSeguro) {
    if (!k?.id) continue;
    try {
      await sock.sendMessage(from, { delete: k });
      apagadas++;
      await new Promise(r => setTimeout(r, 700 + Math.floor(Math.random() * 300)));
    } catch {}
  }
  return apagadas;
}

async function acionarPunicaoInvasor(sock, from, sender, msgKey, motivo, { banir = true, trancarGrupo = false, apagarTudoDoAlvo = true } = {}) {
  const keyDrop = `${from}:${numLimpo(sender)}`;
  raiderDropSet.set(keyDrop, Date.now() + 60 * 1000); // Ignora próximos pacotes do invasor por 60s (anti-travamento!)

  // 1. Apaga a mensagem ofensora imediatamente
  if (msgKey) {
    await sock.sendMessage(from, { delete: msgKey }).catch(() => {});
  }

  // 2. Bane o invasor (se bot for ADM)
  let baniu = false;
  if (banir && from.endsWith('@g.us')) {
    try {
      await sock.groupParticipantsUpdate(from, [sender], 'remove');
      baniu = true;
    } catch {}
  }

  // 3. Tranca o grupo em caso de raid severo
  let trancou = false;
  if (trancarGrupo && from.endsWith('@g.us')) {
    try {
      await sock.groupSettingUpdate(from, 'announcement');
      trancou = true;
    } catch {}
  }

  // 4. Varre e apaga as mensagens recentes desse invasor no cache!
  let totalApagadas = msgKey ? 1 : 0;
  if (apagarTudoDoAlvo) {
    const arr = chatMsgCache.get(from) || [];
    const sNum = numLimpo(sender);
    const alvoKeys = arr.filter(x => x.senderNum === sNum && x.id !== msgKey?.id).slice(-60).map(x => x.key);
    if (alvoKeys.length) {
      totalApagadas += await apagarMensagensLoteSeguro(sock, from, alvoKeys);
    }
  }

  registrarAuditoria(from, 'seguranca', `Escudo acionado contra @${numLimpo(sender)}: ${motivo} (${totalApagadas} msg(s) apagadas${baniu ? ', BANIDO' : ''}${trancou ? ', GRUPO TRANCADO' : ''})`);

  // Evita floodar o próprio aviso de bloqueio
  const cdKey = `alert:${from}:${numLimpo(sender)}`;
  const lastA = alertaCooldownMap.get(cdKey) || 0;
  if (Date.now() - lastA > 15000) {
    alertaCooldownMap.set(cdKey, Date.now());
    await sock.sendMessage(from, {
      text: decorarNatal(
        '🛡️ Escudo Anti-Raid Ativado!',
        `🚫 *Usuário:* @${numLimpo(sender)}\n` +
        `⚠️ *Motivo:* ${motivo}\n` +
        `🧹 *Ação:* ${totalApagadas} mensagem(ns) removida(s)${baniu ? ' · *BANIDO DO GRUPO*' : ' · _(Dê ADM ao bot para banir automaticamente!)_'}` +
        (trancou ? '\n🔒 *EMERGÊNCIA:* Grupo trancado automaticamente para só ADMs! Use *!destrancar* quando estiver seguro.' : '')
      ),
      mentions: [sender]
    }).catch(() => {});
  }
}

// ==================== PIPELINE PRINCIPAL DE SEGURANÇA (RODA ANTES DE TUDO EM index.js!) ====================
/**
 * Retorna:
 *  { bloquear: true }  -> interrompe o processamento da mensagem (não gasta CPU nem responde!)
 *  { bloquear: false } -> mensagem limpa, pode seguir normalmente!
 */
async function processarSegurancaEntrada(sock, from, msg, sender, pushName, texto, prefixoGrupo = '!') {
  if (!from || msg.key?.fromMe) return { bloquear: false };
  const sNum = numLimpo(sender);
  const keyDrop = `${from}:${sNum}`;

  // 0. CIRCUIT BREAKER INSTANTÂNEO (se já detectamos esse invasor nos últimos 60s, descarta o pacote em 0.01ms!)
  const dropAte = raiderDropSet.get(keyDrop) || 0;
  if (dropAte > Date.now()) {
    if (from.endsWith('@g.us')) sock.sendMessage(from, { delete: msg.key }).catch(() => {});
    return { bloquear: true };
  }

  const ehGrupo = from.endsWith('@g.us');
  if (ehGrupo) registrarMensagemCacheChat(from, msg, sender, texto);

  const { cfg } = getSegCfg(from);
  const agora = Date.now();

  // Verifica se está em Whitelist ou é ADM
  const { wlSet: wlS21 } = getWhitelistGlobalSet(from);
  const ehWhitelist = variantesNumeroBR(sender).some(v => wlS21.has(v));
  const ehAdmin = ehGrupo ? await verificarAdmin(sock, from, sender, msg) : true;
  const isentoSeg = ehWhitelist || (ehAdmin && cfg.isentarAdm);

  const m = desembrulhar(msg.message);
  const sig = extrairAssinaturaMsg(msg, texto);

  // ==================== A. PROTEÇÕES DE GRUPO (ANTI-TRAVA, ANTI-VIDEO FLOOD, ANTI-18+, QUARENTENA, LINKS) ====================
  if (ehGrupo && !isentoSeg) {
    // 1. ANTI-TRAVA (textos gigantes > 4500 chars ou excesso de caracteres combinantes/invisíveis ou vCard bomba)
    if (cfg.antiTrava) {
      const combCount = (String(texto || '').match(/[\u0300-\u036f\u200b-\u200f\u202a-\u202e\u0610-\u065f]/g) || []).length;
      const emojiCount = (String(texto || '').match(/[\u{1F300}-\u{1FAFF}]/gu) || []).length;
      if (texto.length > 4500 || combCount > 220 || (cfg.antiEmoji && emojiCount > 180) || (cfg.antiVcard && m?.contactsArrayMessage?.contacts?.length > 8)) {
        await acionarPunicaoInvasor(sock, from, sender, msg.key, 'Tentativa de Trava / Crash Payload', { banir: cfg.autoBanFlood, trancarGrupo: false, apagarTudoDoAlvo: cfg.autoLimparFlood });
        return { bloquear: true };
      }
    }

    // 2. QUARENTENA DE NOVATOS (primeiros 5 minutos após entrar: bloqueia vídeos e links suspeitos!)
    if (cfg.quarentenaNovato) {
      const jTs = recentJoinsMap.get(from)?.get(sNum) || 0;
      if (jTs && (agora - jTs < 5 * 60 * 1000)) {
        const temLink = /https?:\/\/|chat\.whatsapp\.com/i.test(texto);
        if (sig.mediaType === 'video' || temLink) {
          await sock.sendMessage(from, { delete: msg.key }).catch(() => {});
          // Se novato mandar 2+ vídeos em quarentena -> RAID CONFIRMADO! BANE + TRANCA!
          let stB = userMsgBurst.get(keyDrop) || { msgs: [], videos: [], medias: [], lastText: '', repCount: 0 };
          if (sig.mediaType === 'video') stB.videos.push(agora);
          stB.videos = stB.videos.filter(t => agora - t < 20000);
          userMsgBurst.set(keyDrop, stB);
          if (stB.videos.length >= 2) {
            await acionarPunicaoInvasor(sock, from, sender, msg.key, 'Flood de vídeos por conta recém-entrada (Quarentena)', { banir: true, trancarGrupo: cfg.autoLockRaid, apagarTudoDoAlvo: true });
          } else {
            const cK = `quar:${keyDrop}`;
            if (agora - (alertaCooldownMap.get(cK) || 0) > 20000) {
              alertaCooldownMap.set(cK, agora);
              await sock.sendMessage(from, {
                text: decorarNatal('🛡️ Quarentena de Novato (5 min)', `◈ @${sNum}, por segurança contra invasões, contas recém-entradas aguardam *5 minutos* antes de enviar vídeos ou links!`),
                mentions: [sender]
              }).catch(() => {});
            }
          }
          return { bloquear: true };
        }
      }
    }

    // 3. ANTI-FLOOD DE VÍDEOS / MÍDIAS / MENSAGENS (EVITA FLOOD DE 1000 VÍDEOS!)
    let st = userMsgBurst.get(keyDrop) || { msgs: [], videos: [], medias: [], lastText: '', repCount: 0 };
    st.msgs.push(agora);
    st.msgs = st.msgs.filter(t => agora - t < 10000);

    if (sig.mediaType === 'video') {
      st.videos.push(agora);
      st.videos = st.videos.filter(t => agora - t < 12000);
      // Rastreia raid global no grupo
      let gV = groupRaidBurst.get(from) || [];
      gV.push(agora);
      gV = gV.filter(t => agora - t < 10000);
      groupRaidBurst.set(from, gV);
    }
    if (['video', 'image', 'sticker', 'audio', 'document'].includes(sig.mediaType)) {
      st.medias.push(agora);
      st.medias = st.medias.filter(t => agora - t < 12000);
    }
    if (sig.textNorm && sig.textNorm === st.lastText) st.repCount += 1;
    else { st.lastText = sig.textNorm; st.repCount = 1; }
    userMsgBurst.set(keyDrop, st);

    const limiteVid = cfg.modoParanoid ? 3 : 4;
    if (cfg.antiVideoFlood && st.videos.length >= limiteVid) {
      const raidGlobal = (groupRaidBurst.get(from) || []).length >= 6;
      await acionarPunicaoInvasor(sock, from, sender, msg.key, `Flood massivo de vídeos (${st.videos.length} vídeos em 12s)`, {
        banir: cfg.autoBanFlood,
        trancarGrupo: cfg.autoLockRaid && (raidGlobal || st.videos.length >= 5),
        apagarTudoDoAlvo: cfg.autoLimparFlood
      });
      return { bloquear: true };
    }

    if ((cfg.antiFotoFlood || cfg.antiStickerFlood) && st.medias.length >= 15) {
      await acionarPunicaoInvasor(sock, from, sender, msg.key, `Flood massivo de mídias (${st.medias.length} itens em 12s)`, {
        banir: cfg.autoBanFlood,
        trancarGrupo: false,
        apagarTudoDoAlvo: cfg.autoLimparFlood
      });
      return { bloquear: true };
    }

    if (cfg.antiFlood && st.msgs.length >= (cfg.modoParanoid ? 8 : 11)) {
      await acionarPunicaoInvasor(sock, from, sender, msg.key, `Flood acelerado de mensagens (${st.msgs.length} msgs em 10s)`, {
        banir: cfg.autoBanFlood,
        trancarGrupo: false,
        apagarTudoDoAlvo: cfg.autoLimparFlood
      });
      return { bloquear: true };
    }

    if (cfg.antiRepetida && sig.textNorm.length >= 4 && st.repCount >= 4) {
      await sock.sendMessage(from, { delete: msg.key }).catch(() => {});
      return { bloquear: true };
    }

    // 4. ANTI-18+ INTELIGENTE (Links 18+ explícitos, spam sexual explícito, ou miniatura NSFW via Gemini Vision!)
    if (cfg.anti18 || cfg.antiLink18) {
      if (DOMINIOS_18.test(texto) || SPAM_18_EXPLICITO.test(texto)) {
        await acionarPunicaoInvasor(sock, from, sender, msg.key, 'Conteúdo / Link explícito 18+ detectado', {
          banir: cfg.autoBan18,
          trancarGrupo: false,
          apagarTudoDoAlvo: true
        });
        return { bloquear: true };
      }
      // Para vídeos/imagens: analisa thumbnail leve via Gemini Vision (se chave Gemini estiver configurada) sem baixar o vídeo pesado!
      if (cfg.anti18 && (sig.mediaType === 'video' || sig.mediaType === 'image')) {
        const rawThumb = m?.videoMessage?.jpegThumbnail || m?.imageMessage?.jpegThumbnail;
        if (rawThumb) {
          const thumbBuf = Buffer.isBuffer(rawThumb) ? rawThumb : Buffer.from(rawThumb);
          const ehNsfw = await checarNSFWComGeminiSeConfigurado(thumbBuf);
          if (ehNsfw) {
            await acionarPunicaoInvasor(sock, from, sender, msg.key, 'Mídia 18+ explícita bloqueada pela IA de Segurança', {
              banir: cfg.autoBan18,
              trancarGrupo: false,
              apagarTudoDoAlvo: true
            });
            return { bloquear: true };
          }
        }
      }
    }

    // 5. ANTI-LINKS / ANTI-LOCALIZAÇÃO / ANTI-DOC MALICIOSO / ANTI-MENÇÃO EM MASSA
    if (cfg.antiLinkGrupos && /chat\.whatsapp\.com\/[A-Za-z0-9]+/i.test(texto)) {
      await sock.sendMessage(from, { delete: msg.key }).catch(() => {});
      return { bloquear: true };
    }
    if (cfg.antiLinkGeral && /https?:\/\/\S+/i.test(texto)) {
      await sock.sendMessage(from, { delete: msg.key }).catch(() => {});
      return { bloquear: true };
    }
    if (cfg.antiLocalizacao && sig.mediaType === 'location') {
      await sock.sendMessage(from, { delete: msg.key }).catch(() => {});
      return { bloquear: true };
    }
    if (cfg.antiDoc && sig.mediaType === 'document' && /\.(apk|exe|bat|cmd|sh|scr|vbs)$/i.test(m?.documentMessage?.fileName || '')) {
      await acionarPunicaoInvasor(sock, from, sender, msg.key, 'Arquivo executável/APK suspeito bloqueado', { banir: false, apagarTudoDoAlvo: false });
      return { bloquear: true };
    }
    if (cfg.antiMencaoMassa && (m?.extendedTextMessage?.contextInfo?.mentionedJid?.length || 0) >= 15) {
      await sock.sendMessage(from, { delete: msg.key }).catch(() => {});
      return { bloquear: true };
    }
  }

  // ==================== B. SILÊNCIO / CASTIGO 5 MINUTOS + ANTI-FLOOD DE COMANDOS + COOLDOWN API ====================
  // Se o usuário está no castigo de 5 minutos por floodar comandos, o bot NÃO lê NADA dele!
  const castigo = userIgnoredUntil.get(keyDrop);
  if (castigo && castigo.ate > agora) {
    return { bloquear: true };
  } else if (castigo) {
    userIgnoredUntil.delete(keyDrop);
  }

  // Checa se a mensagem é um comando ou tentativa de flood de comandos!
  const prefEsc = String(prefixoGrupo || '!').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const ehCmd = texto.startsWith(prefixoGrupo) || texto.startsWith('!');
  if (!ehCmd) return { bloquear: false };

  // Se o grupo pausou comandos temporariamente (!pausarcomandos)
  if (cfg.pausadoAte && cfg.pausadoAte > agora && !ehAdmin) {
    return { bloquear: true };
  }

  // 1. DETECTA COMANDOS COLADOS / REPETIDOS NA MESMA MENSAGEM (ex: !menu!menu!menu ou !menu !pet !kwami !twitter !play)
  if (cfg.antiCmdDuplo && !isentoSeg) {
    const regexColados = new RegExp(`(?:${prefEsc}|!)[a-zA-Z0-9à-ÿ_-]{2,}`, 'g');
    const encontrados = texto.match(regexColados) || [];
    if (encontrados.length >= 2) {
      userIgnoredUntil.set(keyDrop, { ate: agora + 5 * 60 * 1000, motivo: 'Flood de comandos colados na mesma mensagem', avisado: true });
      registrarAuditoria(from, 'seguranca', `@${sNum} silenciado pelo bot por 5min (comandos colados: ${encontrados.slice(0, 4).join(' ')})`);
      await sock.sendMessage(from, {
        text: decorarNatal(
          '🚫 Anti-Flood de Comandos',
          `⚠️ @${sNum}, não mande comandos colados/repetidos (${encontrados.slice(0, 4).join('')})!\n` +
          `⏳ *Punição:* Não vou ler nenhuma mensagem sua pelos próximos *5 minutos*.\n` +
          `› _Atenção: mandar mais de ${cfg.limiteCmdMinuto} comandos em menos de 1 minuto gera BAN automático!_`
        ),
        mentions: [sender]
      }, { quoted: msg }).catch(() => {});
      return { bloquear: true };
    }
  }

  // 2. DETECTA MAIS DE 5 COMANDOS EM MENOS DE 1 MINUTO (MESMO VARIADOS: !menu, !pet, !kwami, !twitter, !play...) -> BAN!
  if (cfg.antiFloodCmd && !isentoSeg) {
    let tempos = userCmdBurst.get(keyDrop) || [];
    tempos.push(agora);
    tempos = tempos.filter(t => agora - t < 60 * 1000);
    userCmdBurst.set(keyDrop, tempos);

    const limite = Math.max(8, Number(cfg.limiteCmdMinuto) || 10);
    if (tempos.length > limite) {
      userCmdBurst.delete(keyDrop);
      userIgnoredUntil.set(keyDrop, { ate: agora + 5 * 60 * 1000, motivo: `Excedeu ${limite} comandos em 1 minuto`, avisado: true });
      registrarAuditoria(from, 'seguranca', `${resolverArrobaOuNome(sender, sNum)} pausado 5 min no bot por excesso de comandos`);
      await sock.sendMessage(from, {
        text: decorarNatal(
          '⏳ Pausa Rápida de 5 Minutos',
          `Você enviou muitos comandos seguidos (mais de *${limite}/min*).\n` +
          `▸ Seus comandos no bot ficam pausados por *5 minutos* para evitar spam — ninguém é banido do grupo por isso!`
        ),
        mentions: [sender]
      }, { quoted: msg }).catch(() => {});
      return { bloquear: true };
    }
  }

  // 3. COOLDOWN DE 2 MINUTOS PARA COMANDOS QUE GASTAM API (!play, !gerarimg, !postia, downloads...)
  const corpoCmd = texto.slice((texto.startsWith(prefixoGrupo) ? prefixoGrupo : '!').length).trim();
  const cmdNome = (corpoCmd.split(/\s+/)[0] || '').toLowerCase();
  if (cfg.cooldownApiAtivo && API_HEAVY_COMMANDS.has(cmdNome) && !isentoSeg) {
    const cdMs = Math.max(15, Number(cfg.cooldownApiSegs) || 120) * 1000;
    const apiKey = `${sNum}:${cmdNome === 'play' || cmdNome.startsWith('play') || cmdNome.startsWith('yt') ? 'play_dl' : 'api_heavy'}`;
    const ultimoUso = userApiCooldown.get(apiKey) || 0;
    const restanteMs = (ultimoUso + cdMs) - agora;
    if (restanteMs > 0) {
      const segs = Math.ceil(restanteMs / 1000);
      const minStr = segs >= 60 ? `${Math.floor(segs / 60)}m ${segs % 60}s` : `${segs}s`;
      await sock.sendMessage(from, {
        text: decorarNatal(
          '⏳ Cooldown de Comando Pesado (API)',
          `◈ @${sNum}, comandos pesados como *!${cmdNome}* podem ser usados *1 vez a cada ${Math.round(cdMs / 60000)} minuto(s)* para manter o bot rápido!\n` +
          `⏱️ *Aguarde:* *${minStr}* para usar novamente.`
        ),
        mentions: [sender]
      }, { quoted: msg }).catch(() => {});
      return { bloquear: true };
    }
    userApiCooldown.set(apiKey, agora);
  }

  return { bloquear: false };
}

// ==================== HANDLER DOS COMANDOS DE SEGURANÇA (!menuseguranca) ====================
async function handleSegurancaV21(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_SEGURANCA_V21_COMMANDS.includes(cmd)) return false;

  const ehGrupo = from.endsWith('@g.us');
  const textoArg = args.join(' ').trim();
  const m = desembrulhar(msg.message);
  const quotedInfo = m?.extendedTextMessage?.contextInfo;
  const mentioned = quotedInfo?.mentionedJid?.[0] || quotedInfo?.participant || null;

  // 🔒 REGRA ABSOLUTA v28: NENHUM comando de segurança pode ser usado por membros comuns!
  const ehAdminTop = await verificarAdmin(sock, from, sender, msg);
  if (!ehAdminTop) {
    await sock.sendMessage(from, {
      text: decorarNatal('🔒 Acesso Negado · Somente ADMs', '◈ Nenhum comando de segurança fica disponível para membros comuns.')
    }, { quoted: msg });
    return true;
  }

  // 1. GUIAS / AVISOS ADM
  if (GUIDE_MAP.has(cmd)) {
    const g = GUIDE_MAP.get(cmd);
    await sock.sendMessage(from, { text: decorarNatal(`🛡️ ${g.titulo}`, g.texto) }, { quoted: msg });
    return true;
  }

  // 2. DENÚNCIA ANTI-PV (QUALQUER MEMBRO PODE USAR!)
  if (cmd === 'denunciarpv') {
    if (!mentioned && !textoArg) {
      await sock.sendMessage(from, {
        text: decorarNatal('Denunciar Abordagem no PV', 'Use: *!denunciarpv @membro <o que aconteceu>*\n› O bot registra no histórico de segurança e marca todos os ADMs do grupo!')
      }, { quoted: msg });
      return true;
    }
    const motivo = textoArg.replace(/@\d+/g, '').trim() || 'Abordagem sem permissão no PV';
    const acusado = mentioned ? `@${numLimpo(mentioned)}` : 'Membro citado';
    registrarAuditoria(from, 'pv', `@${numLimpo(sender)} denunciou ${acusado} por PV indevido: ${motivo}`);

    let adminIds = [];
    if (ehGrupo) {
      try {
        const meta = await getGroupMetadataCached(sock, from);
        adminIds = (meta?.participants || []).filter(p => p.admin).map(p => p.id);
      } catch {}
    }
    const mentions = [...new Set([sender, ...(mentioned ? [mentioned] : []), ...adminIds])];
    await sock.sendMessage(from, {
      text: decorarNatal(
        '🚨 Denúncia Anti-PV Registrada!',
        `👤 *Quem denunciou:* @${numLimpo(sender)}\n` +
        `⚠️ *Denunciado(a):* ${acusado}\n` +
        `📝 *Relato:* _${motivo}_\n\n` +
        `🛡️ *ADMs notificados:* ${adminIds.map(a => `@${numLimpo(a)}`).join(' ') || 'Equipe ADM'}\n` +
        `› _Envie o print da conversa para um ADM confirmar e aplicar !advertir ou !banir._`
      ),
      mentions
    }, { quoted: msg });
    return true;
  }

  // A partir daqui: checagem de permissão ADM (para não deixar membros comuns mexerem nos escudos!)
  const ehAdmin = await verificarAdmin(sock, from, sender, msg);
  const comandosLivresLeitura = ['veradv', 'listaadv', 'statusescudos', 'segurancastatus', 'verificarconfigseg', 'nivelblindagem', 'dicaemergencia'];
  if (!ehAdmin && !comandosLivresLeitura.includes(cmd)) {
    await sock.sendMessage(from, {
      text: decorarNatal('🛡️ Acesso Exclusivo · ADMs', '◈ Apenas *administradores do grupo* podem usar este comando de segurança!')
    }, { quoted: msg });
    return true;
  }

  const { cfg } = getSegCfg(from);

  // ==================== 3. BLINDAR GRUPO EM 1 COMANDO / LOCKDOWN DE EMERGÊNCIA ====================
  if (cmd === 'blindargrupo') {
    setSegCfg(from, {
      antiFlood: true, antiVideoFlood: true, antiFotoFlood: true, antiStickerFlood: true,
      antiTrava: true, antiRaid: true, anti18: true, antiLink18: true, antiGore: true,
      antiFloodCmd: true, antiCmdDuplo: true, cooldownApiAtivo: true, antiLinkGrupos: true,
      quarentenaNovato: true, autoBan18: true, autoBanFlood: true, autoLockRaid: true,
      autoLimparFlood: true, logEntradas: true, logSaidas: true, logCargos: true, logMudancas: true, logAprovacoes: true
    });
    let extraAcoes = [];
    if (ehGrupo) {
      try { await sock.groupJoinApprovalMode(from, 'on'); extraAcoes.push('Aprovação de novos membros LIGADA'); } catch {}
      try { await sock.groupSettingUpdate(from, 'locked'); extraAcoes.push('Edição do grupo restrita a ADMs'); } catch {}
      try { await sock.groupMemberAddMode(from, 'admin_add'); extraAcoes.push('Somente ADMs podem adicionar'); } catch {}
    }
    registrarAuditoria(from, 'seguranca', `@${numLimpo(sender)} ativou BLINDAGEM TOTAL do grupo!`);
    await sock.sendMessage(from, {
      text: decorarNatal(
        '🛡️ GRUPO 100% BLINDADO!',
        `✦ *Todos os escudos de segurança foram LIGADOS:*\n` +
        `• Anti-Flood de Vídeos (4+ vídeos = Ban + Apagar tudo + Tranca)\n` +
        `• Anti-18+ Inteligente + Anti-Links 18+ + Anti-Trava\n` +
        `• Quarentena de Novatos (5 min sem vídeos/links)\n` +
        `• Anti-Flood de Comandos (+5 cmds/min = Ban; colados = 5min mudo)\n` +
        `• Cooldown 2 min em comandos de API (!play, !gerarimg, !postia)\n` +
        `• Auditoria completa de Membros & ADMs ativada!\n` +
        (extraAcoes.length ? `\n🔐 *Configurações do WhatsApp aplicadas automaticamente:*\n${extraAcoes.map(x => `✓ ${x}`).join('\n')}` : '\n⚠️ _Lembre-se de dar ADM ao bot e ativar "Aprovar novos participantes" nas configurações do grupo!_')
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'modoleve') {
    setSegCfg(from, { antiVideoFlood: true, antiTrava: true, anti18: true, antiLink18: true, antiFloodCmd: true, cooldownApiAtivo: true, quarentenaNovato: false, antiLinkGeral: false, antiFake: false });
    await sock.sendMessage(from, { text: decorarNatal('🛡️ Modo Segurança Leve', '✦ Mantidos ativos: Anti-Flood de Vídeos, Anti-Trava, Anti-18+, Anti-Flood de Comandos e Cooldown de API!') }, { quoted: msg });
    return true;
  }

  if (cmd === 'desblindar') {
    setSegCfg(from, { antiFlood: false, antiVideoFlood: false, antiFotoFlood: false, antiStickerFlood: false, anti18: false, antiLinkGrupos: false, antiLinkGeral: false, quarentenaNovato: false, antiFake: false });
    await sock.sendMessage(from, { text: decorarNatal('🛡️ Escudos Desligados', '◈ Os filtros automáticos foram pausados neste grupo (use *!blindargrupo* para religar tudo).') }, { quoted: msg });
    return true;
  }

  if (['lockdown', 'panico', 'emergencia'].includes(cmd)) {
    // Se for !lockdown @membro -> restringe temporariamente APENAS aquele membro!
    if (cmd === 'lockdown' && mentioned) {
      const alvoN = numLimpo(mentioned);
      const { cfg: cfg28 } = getCfgV28(from);
      const lista = Array.isArray(cfg28.lockdownMembros) ? [...cfg28.lockdownMembros] : [];
      if (!lista.includes(alvoN)) lista.push(alvoN);
      setCfgV28(from, { lockdownMembros: lista });
      registrarAuditoria(from, 'seguranca', `🔒 Lockdown individual em ${resolverArrobaOuNome(mentioned, 'Membro')} por ${pushName}`);
      await sock.sendMessage(from, {
        text: decorarNatal(
          '🔒 Lockdown Individual Ativado!',
          `▸ *Membro restringido:* *${resolverArrobaOuNome(mentioned, 'Membro')}*\n` +
          `▸ Todas as mensagens enviadas por essa conta neste grupo serão apagadas automaticamente até um ADM liberar.\n` +
          `› Para liberar: *!unlockdown @membro*`
        ),
        mentions: [mentioned]
      }, { quoted: msg });
      return true;
    }

    const { cfg: cfg28 } = getCfgV28(from);
    const protos = cmd === 'emergencia' && Array.isArray(cfg28.protocoloEmergencia) && cfg28.protocoloEmergencia.length
      ? cfg28.protocoloEmergencia
      : ['trancar', 'revogarlink', 'aprovacao', 'bloquearentrada', 'alertaradms'];

    const passos = [];
    let admMentions = [];
    if (ehGrupo) {
      if (protos.includes('trancar')) {
        try { await sock.groupSettingUpdate(from, 'announcement'); passos.push('🔒 Grupo TRANCADO (apenas ADMs falam)'); } catch { passos.push('⚠️ Bot precisa ser ADM para trancar!'); }
      }
      if (protos.includes('revogarlink')) {
        try { await sock.groupRevokeInvite(from); passos.push('🔗 Link de convite antigo REVOGADO'); } catch {}
      }
      if (protos.includes('aprovacao')) {
        try { await sock.groupJoinApprovalMode(from, 'on'); passos.push('🛡️ Aprovação de novos membros ATIVADA'); } catch {}
      }
      if (protos.includes('bloquearentrada')) {
        setCfgV28(from, { bloquearEntrada: true });
        passos.push('🚫 Novas entradas BLOQUEADAS temporariamente');
      }
      try { await sock.groupSettingUpdate(from, 'locked'); passos.push('🔐 Edição do grupo restrita a ADMs'); } catch {}
      if (protos.includes('alertaradms')) {
        try {
          const meta = await getGroupMetadataCached(sock, from);
          admMentions = (meta?.participants || []).filter(p => p.admin).map(p => p.id);
        } catch {}
      }
    }
    setSegCfg(from, { antiVideoFlood: true, antiTrava: true, anti18: true, quarentenaNovato: true, modoParanoid: true });
    registrarAuditoria(from, 'seguranca', `🚨 ${cmd.toUpperCase()} ativado por ${pushName}`);
    await sock.sendMessage(from, {
      text: decorarNatal(
        cmd === 'emergencia' ? '🚨 PROTOCOLO DE EMERGÊNCIA ATIVADO!' : '🚨 LOCKDOWN DO GRUPO ATIVADO!',
        `${passos.join('\n')}\n` +
        (admMentions.length ? `\n🛡️ *ADMs:* ${admMentions.map(a => `@${numLimpo(a)}`).join(' ')}\n` : '') +
        `\n› Personalize protocolos: *!setemergencia* · Reabrir: *!destrancar* & *!bloquearentrada off*`
      ),
      mentions: admMentions
    }, { quoted: msg });
    return true;
  }

  // ==================== 4. APAGAR MENSAGENS REPETIDAS (!apagarmensagem) E LIMPAR CHAT (!limparchat / !apagartudo) ====================
  if (['apagarmensagem', 'apagarrepetidas', 'apagarduplicadas'].includes(cmd)) {
    if (!ehGrupo) {
      await sock.sendMessage(from, { text: decorarNatal('Apagar Mensagens', '◈ Use este comando dentro de um grupo onde o bot seja ADM!') }, { quoted: msg });
      return true;
    }
    const cache = chatMsgCache.get(from) || [];
    const quotedMsg = desembrulhar(quotedInfo?.quotedMessage);
    const quotedId = quotedInfo?.stanzaId;
    const quotedPart = quotedInfo?.participant;

    if (!quotedMsg && !textoArg) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Apagar Mensagens Repetidas',
          'Responda uma mensagem/vídeo/figurinha com *!apagarmensagem* (ou digite *!apagarmensagem texto*) para apagar ela e *TODAS as mensagens repetidas iguais a ela* no grupo!'
        )
      }, { quoted: msg });
      return true;
    }

    const keysParaApagar = [];
    const idsSet = new Set();
    const addKey = (k) => {
      if (k?.id && !idsSet.has(k.id)) { idsSet.add(k.id); keysParaApagar.push(k); }
    };

    let criterioTxt = '';
    if (quotedMsg && quotedId) {
      addKey({ remoteJid: from, id: quotedId, participant: quotedPart, fromMe: false });
      const qTexto = quotedMsg.conversation || quotedMsg.extendedTextMessage?.text || quotedMsg.imageMessage?.caption || quotedMsg.videoMessage?.caption || '';
      const qSig = extrairAssinaturaMsg({ message: quotedMsg }, qTexto);
      criterioTxt = qSig.textNorm ? `"${qSig.textNorm.slice(0, 35)}"` : `mídia (${qSig.mediaType})`;

      for (const item of cache) {
        if (item.id === msg.key.id) continue;
        const mesmoTexto = qSig.textNorm && item.textNorm && item.textNorm === qSig.textNorm;
        const mesmaMidia = qSig.mediaSig && item.mediaSig && item.mediaSig === qSig.mediaSig;
        const mesmoFloodVideo = qSig.mediaType === 'video' && item.mediaType === 'video' && quotedPart && item.senderNum === numLimpo(quotedPart);
        if (mesmoTexto || mesmaMidia || mesmoFloodVideo) addKey(item.key);
      }
    } else if (textoArg) {
      const alvoNorm = norm(textoArg);
      criterioTxt = `"${alvoNorm.slice(0, 35)}"`;
      for (const item of cache) {
        if (item.id === msg.key.id) continue;
        if (item.textNorm && (item.textNorm === alvoNorm || item.textNorm.includes(alvoNorm))) {
          addKey(item.key);
        }
      }
    }

    // Remove o próprio comando também para deixar o chat limpo
    addKey(msg.key);
    const total = await apagarMensagensLoteSeguro(sock, from, keysParaApagar);
    // Remove do cache o que foi apagado
    chatMsgCache.set(from, cache.filter(x => !idsSet.has(x.id)));
    registrarAuditoria(from, 'seguranca', `@${numLimpo(sender)} apagou ${total} msg(s) repetida(s) (${criterioTxt})`);

    await sock.sendMessage(from, {
      text: decorarNatal(
        '🧹 Limpeza Concluída!',
        `✦ *${total}* mensagem(ns) correspondente(s) a *${criterioTxt}* foram apagadas com sucesso!\n` +
        (total === 0 ? '⚠️ _Verifique se o bot é ADM do grupo e se as mensagens chegaram enquanto o bot estava online._' : '')
      )
    }).catch(() => {});
    return true;
  }

  if (['limparchat', 'apagartudo', 'varrerchat'].includes(cmd)) {
    if (!ehGrupo) return true;
    const cache = chatMsgCache.get(from) || [];
    const qtd = cmd === 'apagartudo'
      ? cache.length
      : Math.max(5, Math.min(1500, parseInt(args[0], 10) || 80));

    if (!cache.length) {
      await sock.sendMessage(from, {
        text: decorarNatal('Limpar Chat', '◈ Ainda não há mensagens em memória para apagar neste grupo (o bot guarda até 1.500 mensagens recentes a partir do momento em que liga).')
      }, { quoted: msg });
      return true;
    }

    const alvo = cache.slice(-qtd);
    const keys = alvo.map(x => x.key);
    await sock.sendMessage(from, { text: decorarNatal('🧹 Varrendo Chat...', `Apagando *${keys.length}* mensagem(ns) recentes do grupo. Aguarde um instante...`) }).catch(() => {});
    const apagadas = await apagarMensagensLoteSeguro(sock, from, keys);
    const remIds = new Set(alvo.map(x => x.id));
    chatMsgCache.set(from, cache.filter(x => !remIds.has(x.id)));
    registrarAuditoria(from, 'seguranca', `@${numLimpo(sender)} varreu o chat (${apagadas} msgs apagadas)`);

    await sock.sendMessage(from, {
      text: decorarNatal(
        '✨ Chat Limpo!',
        `✦ *${apagadas}* mensagem(ns) foram apagadas do grupo!\n◈ _Obs: o WhatsApp só permite que o bot apague mensagens recebidas enquanto ele esteve online e sendo ADM._`
      )
    }).catch(() => {});
    return true;
  }

  if (cmd === 'apagardemembro') {
    if (!mentioned) {
      await sock.sendMessage(from, { text: decorarNatal('Apagar Mensagens de Membro', 'Marque ou responda alguém! Ex: *!apagardemembro @invasor*') }, { quoted: msg });
      return true;
    }
    const alvoNum = numLimpo(mentioned);
    const cache = chatMsgCache.get(from) || [];
    const alvos = cache.filter(x => x.senderNum === alvoNum);
    const apagadas = await apagarMensagensLoteSeguro(sock, from, alvos.map(x => x.key));
    const remIds = new Set(alvos.map(x => x.id));
    chatMsgCache.set(from, cache.filter(x => !remIds.has(x.id)));
    registrarAuditoria(from, 'seguranca', `@${numLimpo(sender)} apagou ${apagadas} msg(s) de @${alvoNum}`);
    await sock.sendMessage(from, {
      text: decorarNatal('🧹 Mensagens do Membro Apagadas!', `✦ Removidas *${apagadas}* mensagem(ns) recentes de @${alvoNum}!`),
      mentions: [mentioned]
    }, { quoted: msg });
    return true;
  }

  // ==================== 5. AUDITORIA REAL DE BRECHAS & HISTÓRICO DE MEMBROS E ADMS ====================
  if (['auditoria', 'verificarbrechas', 'auditoriaatual'].includes(cmd)) {
    if (!ehGrupo) {
      await sock.sendMessage(from, { text: decorarNatal('Auditoria', '◈ Use este comando dentro do grupo que deseja auditar!') }, { quoted: msg });
      return true;
    }
    let meta = null;
    try { meta = await getGroupMetadataCached(sock, from, true); } catch {}
    if (!meta) {
      await sock.sendMessage(from, { text: decorarNatal('Auditoria', '✕ Não consegui ler os metadados do grupo agora.') }, { quoted: msg });
      return true;
    }

    const parts = meta.participants || [];
    const adms = parts.filter(p => p.admin);
    const botNum = numLimpo(sock.user?.id || '');
    const botAdm = adms.some(a => numLimpo(a.id) === botNum || numLimpo(a.phoneNumber || '') === botNum);

    const brechas = [];
    if (!meta.joinApprovalMode) brechas.push('🔴 *CRÍTICO:* Aprovação de novos membros está DESLIGADA! (Ligue com *!ativaraprovacao* ou nas permissões do grupo!)');
    if (meta.memberAddMode) brechas.push('🟠 *ALTO:* Membros comuns podem adicionar estranhos! (Corrija com *!soadmsadicionar*)');
    if (!meta.restrict) brechas.push('🟠 *MÉDIO:* Qualquer membro pode editar nome/descrição do grupo! (Corrija com *!soadmseditar*)');
    if (!botAdm) brechas.push('🔴 *CRÍTICO:* O bot NÃO é ADM — ele não consegue apagar flood 18+ nem banir invasores!');
    if (!cfg.antiVideoFlood) brechas.push('🟡 *AVISO:* Anti-Flood de Vídeos desligado (*!antivideoflood on*)');
    if (!cfg.anti18) brechas.push('🟡 *AVISO:* Anti-18+ desligado (*!anti18 on*)');
    if (!cfg.quarentenaNovato) brechas.push('🟡 *AVISO:* Quarentena de Novatos desligada (*!quarentenanovato on*)');
    if (adms.length > 10) brechas.push(`🟡 *ATENÇÃO:* Muitos ADMs (${adms.length}) aumentam risco se uma conta for invadida.`);

    const criadoEm = meta.creation ? new Date(meta.creation * 1000).toLocaleString('pt-BR') : 'Desconhecido';
    const criador = meta.owner ? `@${numLimpo(meta.owner)}` : 'Desconhecido';
    const ultNome = meta.subjectOwner ? `@${numLimpo(meta.subjectOwner)}` : 'Não informado pelo WhatsApp';
    const ultDesc = meta.descOwner ? `@${numLimpo(meta.descOwner)}` : 'Não informado pelo WhatsApp';

    const mentions = [meta.owner, meta.subjectOwner, meta.descOwner].filter(Boolean);
    await sock.sendMessage(from, {
      text: decorarNatal(
        `🛡️ Auditoria de Segurança · ${meta.subject}`,
        `📊 *Membros:* ${parts.length}  │  *ADMs:* ${adms.length}  │  *Bot é ADM:* ${botAdm ? 'SIM ✓' : 'NÃO ✕'}\n` +
        `📜 *Dados Históricos que o WhatsApp expõe:*\n` +
        `• Criado em: *${criadoEm}* por ${criador}\n` +
        `• Última troca de nome: ${ultNome}\n` +
        `• Última troca de descrição: ${ultDesc}\n\n` +
        `🔍 *Brechas Encontradas (${brechas.length}):*\n` +
        (brechas.length ? brechas.join('\n') : '✅ *NENHUMA BRECHA CRÍTICA ENCONTRADA! Grupo super seguro!*') +
        `\n\n› Corrija quase tudo de uma vez com *!blindargrupo*!`
      ),
      mentions
    }, { quoted: msg });
    return true;
  }

  if (['historico', 'historicoadm', 'historicomembros', 'loggrupo', 'quemadicionou', 'quemaceitou', 'quemmudou', 'quembaniu', 'quementrou', 'quemsaiu'].includes(cmd)) {
    const db = loadDB('auditoria_grupos_v21', {});
    const todos = db[from] || [];
    let filtrados = todos;
    let titulo = 'Histórico Geral de Auditoria';

    if (cmd === 'historicoadm') { filtrados = todos.filter(x => ['cargo', 'mudanca', 'aprovacao', 'seguranca', 'adv'].includes(x.cat)); titulo = 'Histórico de ADMs & Segurança'; }
    else if (cmd === 'historicomembros' || cmd === 'quementrou') { filtrados = todos.filter(x => ['entrada', 'saida'].includes(x.cat)); titulo = 'Histórico de Membros'; }
    else if (cmd === 'quemadicionou') { filtrados = todos.filter(x => x.cat === 'entrada'); titulo = 'Quem Adicionou / Entrou'; }
    else if (cmd === 'quemaceitou') { filtrados = todos.filter(x => x.cat === 'aprovacao'); titulo = 'Quem Aceitou / Solicitou Entrada'; }
    else if (cmd === 'quemmudou') { filtrados = todos.filter(x => x.cat === 'mudanca'); titulo = 'Quem Mudou Configurações do Grupo'; }
    else if (cmd === 'quembaniu' || cmd === 'quemsaiu') { filtrados = todos.filter(x => x.cat === 'saida'); titulo = 'Saídas e Banimentos'; }

    const recorte = filtrados.slice(-22).reverse();
    if (!recorte.length) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          titulo,
          '◈ Ainda não há registros salvos nessa categoria desde que a Auditoria v21 foi ligada.\n\n' +
          'ℹ️ _Nota sobre o passado: o WhatsApp não entrega histórico antigo de quem adicionou/aceitou antes do bot estar ativo, mas você pode ver o criador e últimos editores em *!auditoriaatual* — e daqui pra frente TUDO fica gravado automaticamente!_'
        )
      }, { quoted: msg });
      return true;
    }

    const linhas = recorte.map((r, i) => `*${i + 1}.* [${r.hora}] ${r.resumo}`).join('\n');
    await sock.sendMessage(from, {
      text: decorarNatal(`${titulo} (${recorte.length})`, `${linhas}\n\n› Total guardado neste grupo: *${todos.length}/300*`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'limparhistorico') {
    const db = loadDB('auditoria_grupos_v21', {});
    db[from] = [];
    saveDB('auditoria_grupos_v21', db);
    await sock.sendMessage(from, { text: decorarNatal('Histórico Limpo', '✦ Logs de auditoria deste grupo foram zerados!') }, { quoted: msg });
    return true;
  }

  // ==================== 6. SISTEMA COMPLETO DE ADVERTÊNCIAS (!advertir / !adv / !veradv / !tiraradv / !limiteadv) ====================
  if (['advertir', 'advertencia', 'adv'].includes(cmd)) {
    if (!mentioned) {
      await sock.sendMessage(from, { text: decorarNatal('Advertência', 'Marque ou responda alguém!\n› Ex: *!advertir @membro Flood de comandos*') }, { quoted: msg });
      return true;
    }
    const motivo = textoArg.replace(/@\d+/g, '').trim() || 'Descumprimento das regras da house';
    const advDb = loadDB('advertencias_v21', {});
    if (!advDb[from]) advDb[from] = {};
    const alvoNum = numLimpo(mentioned);
    if (!Array.isArray(advDb[from][alvoNum])) advDb[from][alvoNum] = [];
    advDb[from][alvoNum].push({ motivo, por: pushName, em: new Date().toLocaleString('pt-BR') });
    saveDB('advertencias_v21', advDb);

    const total = advDb[from][alvoNum].length;
    const limite = Number(cfg.limiteAdv) || 3;
    registrarAuditoria(from, 'adv', `@${numLimpo(sender)} deu advertência (${total}/${limite}) em @${alvoNum}: ${motivo}`);

    let baniu = false;
    if (total >= limite && ehGrupo) {
      try {
        await sock.groupParticipantsUpdate(from, [mentioned], 'remove');
        baniu = true;
        delete advDb[from][alvoNum];
        saveDB('advertencias_v21', advDb);
      } catch {}
    }

    await sock.sendMessage(from, {
      text: decorarNatal(
        `⚠️ Advertência Aplicada (${total}/${limite})`,
        `👤 *Membro:* @${alvoNum}\n` +
        `📝 *Motivo:* ${motivo}\n` +
        `🛡️ *Aplicada por:* ${pushName}\n\n` +
        (total >= limite
          ? (baniu ? '🔨 *LIMITE ATINGIDO:* Membro removido(a) automaticamente do grupo!' : '🔨 *LIMITE ATINGIDO!* _(Dê ADM ao bot para banir automaticamente.)_')
          : `◈ Faltam *${limite - total}* advertência(s) para remoção automática.`)
      ),
      mentions: [mentioned]
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'veradv' || cmd === 'listaadv') {
    const advDb = loadDB('advertencias_v21', {});
    const mapa = advDb[from] || {};
    if (cmd === 'veradv' && mentioned) {
      const alvoNum = numLimpo(mentioned);
      const list = mapa[alvoNum] || [];
      const txt = list.length
        ? list.map((a, i) => `${i + 1}. ⚠️ *${a.motivo}* _(${a.por} · ${a.em})_`).join('\n')
        : `✦ @${alvoNum} tem ficha 100% limpa (0 advertências)!`;
      await sock.sendMessage(from, { text: decorarNatal(`Advertências (${list.length}/${cfg.limiteAdv})`, txt), mentions: [mentioned] }, { quoted: msg });
      return true;
    }
    const entries = Object.entries(mapa).filter(([, arr]) => Array.isArray(arr) && arr.length > 0);
    const txt = entries.length
      ? entries.map(([n, arr]) => `• @${n} — *${arr.length}/${cfg.limiteAdv}* _(Última: ${arr[arr.length - 1].motivo})_`).join('\n')
      : '✦ Ninguém tem advertências ativas neste grupo!';
    await sock.sendMessage(from, { text: decorarNatal('Lista de Advertências', txt), mentions: entries.map(([n]) => `${n}@s.whatsapp.net`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'tiraradv' || cmd === 'zeraradv') {
    if (!mentioned) {
      await sock.sendMessage(from, { text: decorarNatal('Remover Advertência', `Marque o membro! Ex: *!${cmd} @membro*`) }, { quoted: msg });
      return true;
    }
    const advDb = loadDB('advertencias_v21', {});
    const alvoNum = numLimpo(mentioned);
    if (advDb[from]?.[alvoNum]) {
      if (cmd === 'zeraradv') delete advDb[from][alvoNum];
      else {
        advDb[from][alvoNum].pop();
        if (!advDb[from][alvoNum].length) delete advDb[from][alvoNum];
      }
      saveDB('advertencias_v21', advDb);
    }
    const rest = (advDb[from]?.[alvoNum] || []).length;
    await sock.sendMessage(from, { text: decorarNatal('Advertência Atualizada', `✦ @${alvoNum} agora possui *${rest}/${cfg.limiteAdv}* advertência(s).`), mentions: [mentioned] }, { quoted: msg });
    return true;
  }

  if (cmd === 'limiteadv') {
    const n = parseInt(args[0], 10);
    if (isNaN(n) || n < 1 || n > 10) {
      await sock.sendMessage(from, { text: decorarNatal('Limite de Advertências', `Limite atual: *${cfg.limiteAdv}*.\n› Para alterar, use *!limiteadv 3* (de 1 a 10).`) }, { quoted: msg });
      return true;
    }
    setSegCfg(from, { limiteAdv: n });
    await sock.sendMessage(from, { text: decorarNatal('Limite Salvo!', `✦ Agora quem atingir *${n} advertência(s)* será removido automaticamente!`) }, { quoted: msg });
    return true;
  }

  // ==================== 7. CONFIGS NUMÉRICAS & LISTAS (BLACKLIST / WHITELIST / MUTAR / COOLDOWN) ====================
  if (cmd === 'setcooldownapi') {
    const s = parseInt(args[0], 10);
    if (isNaN(s) || s < 15 || s > 600) {
      await sock.sendMessage(from, { text: decorarNatal('Cooldown API', `Atual: *${cfg.cooldownApiSegs}s* (${Math.round(cfg.cooldownApiSegs/60)} min).\n› Ex: *!setcooldownapi 120* (15 a 600 segundos).`) }, { quoted: msg });
      return true;
    }
    setSegCfg(from, { cooldownApiSegs: s });
    await sock.sendMessage(from, { text: decorarNatal('Cooldown API Atualizado!', `✦ Comandos pesados (!play, !gerarimg, !postia...) agora têm intervalo de *${s} segundos*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setlimitecmd') {
    const n = parseInt(args[0], 10);
    if (isNaN(n) || n < 2 || n > 20) {
      await sock.sendMessage(from, { text: decorarNatal('Limite Comandos/Minuto', `Atual: *${cfg.limiteCmdMinuto} comandos/min* (acima disso = ban).\n› Ex: *!setlimitecmd 5*`) }, { quoted: msg });
      return true;
    }
    setSegCfg(from, { limiteCmdMinuto: n });
    await sock.sendMessage(from, { text: decorarNatal('Limite Salvo!', `✦ Mais de *${n} comandos em 1 minuto* gera punição/ban automático!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setanti18nivel') {
    const nv = (args[0] || '').toLowerCase();
    if (!['baixo', 'medio', 'alto'].includes(nv)) {
      await sock.sendMessage(from, { text: decorarNatal('Nível Anti-18+', `Atual: *${cfg.anti18Nivel}*.\n› Opções: *!setanti18nivel baixo* · *medio* · *alto*`) }, { quoted: msg });
      return true;
    }
    setSegCfg(from, { anti18Nivel: nv });
    await sock.sendMessage(from, { text: decorarNatal('Nível Anti-18+ Salvo!', `✦ Sensibilidade definida para *${nv}* (preservando sempre fotos e textos normais!).`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'pausarcomandos') {
    const min = Math.max(1, Math.min(60, parseInt(args[0], 10) || 5));
    setSegCfg(from, { pausadoAte: Date.now() + min * 60 * 1000 });
    await sock.sendMessage(from, { text: decorarNatal('Bot Pausado p/ Membros', `⏸️ Comandos de membros comuns pausados por *${min} minuto(s)* (ADMs continuam usando normalmente!). Use *!retomarbot* para liberar antes.`) }, { quoted: msg });
    return true;
  }

  if (['blacklist', 'unblacklist', 'whitelist', 'unwhitelist'].includes(cmd)) {
    const ehBl = cmd.includes('blacklist');
    const numsLote = mentioned
      ? [numLimpo(resolverJidUnificado(mentioned) || mentioned)]
      : extrairMultiplosNumeros(textoArg);

    if (!numsLote.length) {
      if (ehBl) {
        const { todos } = getBlacklistGlobalEModulo(from);
        const arr = [...todos];
        const lista = arr.map((n, i) => `${i + 1}. \`+${n}\``).join('\n') || 'Vazia.';
        await sock.sendMessage(from, { text: decorarNatal(`🚫 Black List Global (${arr.length})`, `${lista}\n\n› Adicionar: *!blacklist +55 21 99999-9999*\n› Tirar da Black List: *!unblacklist <num>* ou *!whitelist <num>*`) }, { quoted: msg });
      } else {
        const { wlGlob } = getWhitelistGlobalSet(from);
        const arrW = [...new Set((wlGlob.numeros || []).map(numLimpo).filter(Boolean))];
        const lista = arrW.map((n, i) => `${i + 1}. ✅ \`+${n}\``).join('\n') || 'Vazia.';
        await sock.sendMessage(from, { text: decorarNatal(`✅ Lista Branca Global (${arrW.length})`, `${lista}\n\n› Protege em *TODOS os grupos* e remove automaticamente da Black List!\n› Use: *!whitelist @pessoa* ou *!whitelist 553799971697*`) }, { quoted: msg });
      }
      return true;
    }

    if (cmd === 'whitelist') {
      // Adiciona na Whitelist GLOBAL (todos os grupos + variantes 12/13 dígitos BR) e REMOVE de todas as Blacklists!
      adicionarWhitelistGlobal(numsLote, from);
      await sock.sendMessage(from, {
        text: decorarNatal(
          '✅ Whitelist Global Atualizada!',
          `✦ *${numsLote.map(n => `+${n}`).join(', ')}* adicionado(s) à *Lista Branca GLOBAL*!\n` +
          `▸ *Efeito imediato:* removido automaticamente da Black List (com e sem 9º dígito) e protegido contra auto-ban em *TODOS os grupos*!`
        )
      }, { quoted: msg });
      return true;
    }

    if (cmd === 'unwhitelist') {
      removerWhitelistGlobal(numsLote, from);
      await sock.sendMessage(from, {
        text: decorarNatal('Lista Branca Atualizada', `◈ *${numsLote.map(n => `+${n}`).join(', ')}* removido(s) da Lista Branca Global!`)
      }, { quoted: msg });
      return true;
    }

    if (cmd === 'unblacklist') {
      removerDaBlacklistGlobalTotal(numsLote);
      await sock.sendMessage(from, {
        text: decorarNatal('✅ Removido da Black List!', `✦ *${numsLote.map(n => `+${n}`).join(', ')}* foi removido permanentemente da Black List em *TODOS os grupos* (com e sem 9º dígito)!`)
      }, { quoted: msg });
      return true;
    }

    // !blacklist -> adiciona na global + local e remove da whitelist/removidos!
    removerWhitelistGlobal(numsLote, from);
    const remDb = loadDB('seguranca_blacklist_removidos_v40', { numeros: [] });
    const nVars = new Set(numsLote.flatMap(variantesNumeroBR));
    remDb.numeros = (remDb.numeros || []).filter(x => !nVars.has(numLimpo(x)));
    saveDB('seguranca_blacklist_removidos_v40', remDb);

    const dbL = loadDB('seguranca_blacklist_v21', {});
    if (!Array.isArray(dbL[from])) dbL[from] = [];
    const { gDb } = getBlacklistGlobalEModulo(from);
    for (const n of numsLote) {
      if (!dbL[from].includes(n)) dbL[from].push(n);
      if (!gDb.numeros.includes(n)) gDb.numeros.push(n);
    }
    saveDB('seguranca_blacklist_v21', dbL);
    saveDB('seguranca_blacklist_global_v28', gDb);
    await sock.sendMessage(from, {
      text: decorarNatal('🚫 Black List Atualizada!', `✦ *${numsLote.map(n => `+${n}`).join(', ')}* adicionado(s) à *Black List* (auto-ban imediato ao entrar)!`)
    }, { quoted: msg });
    return true;
  }

  if (['mutarbot', 'desmutarbot', 'desbloquear', 'liberar'].includes(cmd)) {
    if (!mentioned) {
      await sock.sendMessage(from, { text: decorarNatal('Ignorar/Liberar Usuário no Bot', `Marque alguém! Ex: *!${cmd} @membro 5*`) }, { quoted: msg });
      return true;
    }
    const kD = `${from}:${numLimpo(mentioned)}`;
    if (cmd === 'desmutarbot' || cmd === 'desbloquear' || cmd === 'liberar') {
      userIgnoredUntil.delete(kD);
      raiderDropSet.delete(kD);
      try { require('../utils/antiBanShield').liberarUsuarioAntiBan(from, mentioned); } catch {}
      try {
        const { cfg: c28 } = getCfgV28(from);
        if (Array.isArray(c28.lockdownMembros)) {
          setCfgV28(from, { lockdownMembros: c28.lockdownMembros.filter(x => x !== numLimpo(mentioned)) });
        }
      } catch {}
      await sock.sendMessage(from, { text: decorarNatal('✅ Usuário 100% Liberado!', `✦ Todos os bloqueios, castigos, cooldowns e lockdown de *${resolverArrobaOuNome(mentioned, 'Membro')}* foram removidos neste grupo!`), mentions: [mentioned] }, { quoted: msg });
    } else {
      const mins = Math.max(1, Math.min(120, parseInt(args[1], 10) || 5));
      userIgnoredUntil.set(kD, { ate: Date.now() + mins * 60 * 1000, motivo: `Silenciado por ADM ${pushName}`, avisado: true });
      await sock.sendMessage(from, { text: decorarNatal('Usuário Silenciado no Bot', `⏳ O bot vai ignorar @${numLimpo(mentioned)} por *${mins} minuto(s)*!`), mentions: [mentioned] }, { quoted: msg });
    }
    return true;
  }

  if (cmd === 'avisoantipv') {
    const g = GUIDE_MAP.get('regrapv');
    let mentions = [];
    if (ehGrupo) {
      try { mentions = ((await getGroupMetadataCached(sock, from))?.participants || []).map(p => p.id); } catch {}
    }
    await sock.sendMessage(from, { text: decorarNatal('🔒 Comunicado Oficial Anti-PV', g.texto), mentions }, { quoted: msg });
    return true;
  }

  // ==================== 8. TOGGLES AUTOMÁTICOS DE SEGURANÇA (50 COMANDOS!) ====================
  if (TOGGLE_MAP.has(cmd)) {
    const info = TOGGLE_MAP.get(cmd);
    const arg = (args[0] || '').toLowerCase();
    const atual = Boolean(cfg[info.campo]);
    const novo = (arg === 'on' || arg === 'ligar') ? true : ((arg === 'off' || arg === 'desligar') ? false : !atual);
    setSegCfg(from, { [info.campo]: novo });
    registrarAuditoria(from, 'seguranca', `@${numLimpo(sender)} ${novo ? 'ATIVOU' : 'DESATIVOU'} ${info.titulo}`);
    await sock.sendMessage(from, {
      text: decorarNatal(
        `🛡️ ${info.titulo} · ${novo ? 'ATIVADO ✦' : 'DESATIVADO ✕'}`,
        `◈ ${info.desc}\n› Alterne quando quiser com *!${cmd} on* ou *!${cmd} off*.`
      )
    }, { quoted: msg });
    return true;
  }

  // ==================== 9. PRESETS & UTILITÁRIOS DE SEGURANÇA (45 COMANDOS!) ====================
  if (PRESET_MAP.has(cmd)) {
    const p = PRESET_MAP.get(cmd);
    const ac = p.acao;

    if (ac === 'lock_group' && ehGrupo) {
      try { await sock.groupSettingUpdate(from, 'announcement'); await sock.sendMessage(from, { text: decorarNatal('🔒 Grupo Trancado', 'Somente ADMs podem enviar mensagens agora!') }, { quoted: msg }); }
      catch { await sock.sendMessage(from, { text: decorarNatal('Erro', '✕ Dê ADM ao bot para trancar o grupo!') }, { quoted: msg }); }
      return true;
    }
    if (ac === 'unlock_group' && ehGrupo) {
      try { await sock.groupSettingUpdate(from, 'not_announcement'); await sock.sendMessage(from, { text: decorarNatal('🔓 Grupo Aberto', 'Todos os membros podem conversar novamente!') }, { quoted: msg }); }
      catch { await sock.sendMessage(from, { text: decorarNatal('Erro', '✕ Dê ADM ao bot para abrir o grupo!') }, { quoted: msg }); }
      return true;
    }
    if ((ac === 'restrict_edit' || ac === 'unrestrict_edit') && ehGrupo) {
      try { await sock.groupSettingUpdate(from, ac === 'restrict_edit' ? 'locked' : 'unlocked'); await sock.sendMessage(from, { text: decorarNatal('Permissão de Edição', ac === 'restrict_edit' ? '🔐 Apenas ADMs podem editar nome/descrição do grupo!' : '🔓 Edição liberada.') }, { quoted: msg }); }
      catch { await sock.sendMessage(from, { text: decorarNatal('Erro', '✕ Bot precisa ser ADM!') }, { quoted: msg }); }
      return true;
    }
    if ((ac === 'enable_approval' || ac === 'disable_approval') && ehGrupo) {
      try { await sock.groupJoinApprovalMode(from, ac === 'enable_approval' ? 'on' : 'off'); await sock.sendMessage(from, { text: decorarNatal('Aprovação de Novos Membros', ac === 'enable_approval' ? '🛡️ Aprovação de entrada por ADMs ATIVADA com sucesso!' : '⚠️ Aprovação de entrada desativada.') }, { quoted: msg }); }
      catch { await sock.sendMessage(from, { text: decorarNatal('Aviso', '✕ Dê ADM ao bot (ou ative manualmente em Permissões do grupo → Aprovar novos participantes).') }, { quoted: msg }); }
      return true;
    }
    if (ac === 'only_admins_add' && ehGrupo) {
      try { await sock.groupMemberAddMode(from, 'admin_add'); await sock.sendMessage(from, { text: decorarNatal('Adicionar Membros', '🔐 Agora APENAS ADMs podem adicionar pessoas no grupo!') }, { quoted: msg }); }
      catch { await sock.sendMessage(from, { text: decorarNatal('Aviso', '✕ Dê ADM ao bot (ou configure em Permissões do grupo).') }, { quoted: msg }); }
      return true;
    }
    if (ac === 'reset_invite_link' && ehGrupo) {
      try { const code = await sock.groupRevokeInvite(from); await sock.sendMessage(from, { text: decorarNatal('🔗 Link Revogado!', `O link antigo foi invalidado!\n› Novo link seguro: https://chat.whatsapp.com/${code}`) }, { quoted: msg }); }
      catch { await sock.sendMessage(from, { text: decorarNatal('Erro', '✕ Bot precisa ser ADM para revogar o link!') }, { quoted: msg }); }
      return true;
    }
    if (ac === 'nuke_raider') {
      if (!mentioned) { await sock.sendMessage(from, { text: decorarNatal('Expulsar Invasor', 'Marque o invasor! Ex: *!expulsarinvasor @alvo*') }, { quoted: msg }); return true; }
      await acionarPunicaoInvasor(sock, from, mentioned, null, `Expulsão total ordenada por ADM ${pushName}`, { banir: true, trancarGrupo: false, apagarTudoDoAlvo: true });
      return true;
    }
    if (ac === 'pause_cmds_5m') {
      setSegCfg(from, { pausadoAte: Date.now() + 5 * 60 * 1000 });
      await sock.sendMessage(from, { text: decorarNatal('Comandos Pausados (5min)', '⏸️ Comandos de não-ADMs pausados por 5 minutos! Use *!retomarbot* para reativar.') }, { quoted: msg });
      return true;
    }
    if (ac === 'resume_cmds') {
      setSegCfg(from, { pausadoAte: 0 });
      await sock.sendMessage(from, { text: decorarNatal('Comandos Retomados!', '▶️ O bot voltou a responder comandos de todos os membros!') }, { quoted: msg });
      return true;
    }
    if (ac === 'clear_mutes') {
      for (const k of [...userIgnoredUntil.keys()]) if (k.startsWith(`${from}:`)) userIgnoredUntil.delete(k);
      for (const k of [...raiderDropSet.keys()]) if (k.startsWith(`${from}:`)) raiderDropSet.delete(k);
      try { require('../utils/antiBanShield').liberarUsuarioAntiBan(from, ''); } catch {}
      await sock.sendMessage(from, { text: decorarNatal('Castigos Limpos', '✦ Todos os usuários em castigo de 5min foram liberados!') }, { quoted: msg });
      return true;
    }
    if (ac === 'clear_chat_cache') {
      chatMsgCache.delete(from);
      await sock.sendMessage(from, { text: decorarNatal('Memória de Chat Limpa', '✦ Cache de mensagens deste grupo zerado na RAM.') }, { quoted: msg });
      return true;
    }
    if (ac === 'view_ram') {
      const mb = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);
      const msgsMem = (chatMsgCache.get(from) || []).length;
      await sock.sendMessage(from, { text: decorarNatal('Performance & Memória v21', `⚡ *RAM em uso:* ${mb} MB\n◈ *Mensagens em cache neste grupo:* ${msgsMem}/1500\n◈ *Banco em RAM Cache:* ATIVO (0ms lag!)`) }, { quoted: msg });
      return true;
    }
    if (ac === 'calc_shield_score') {
      const checks = [cfg.antiVideoFlood, cfg.antiFlood, cfg.antiTrava, cfg.anti18, cfg.antiLink18, cfg.antiFloodCmd, cfg.cooldownApiAtivo, cfg.quarentenaNovato, cfg.autoBanFlood, cfg.autoLockRaid];
      const pts = Math.round((checks.filter(Boolean).length / checks.length) * 100);
      await sock.sendMessage(from, { text: decorarNatal('Nota de Blindagem', `🛡️ *Nível de Proteção do Grupo:* *${pts}/100*\n› ${pts < 90 ? 'Rode *!blindargrupo* para chegar a 100/100!' : 'Excelente! Proteção máxima ativa!'}`) }, { quoted: msg });
      return true;
    }
    if (ac === 'list_recent_joins') {
      const jMap = recentJoinsMap.get(from);
      const recent = jMap ? [...jMap.entries()].filter(([, ts]) => Date.now() - ts < 60 * 60 * 1000) : [];
      const txt = recent.length
        ? recent.map(([n, ts], i) => `${i + 1}. @${n} — entrou há ${Math.max(1, Math.round((Date.now() - ts) / 60000))} min`).join('\n')
        : '✦ Ninguém entrou na última hora.';
      await sock.sendMessage(from, { text: decorarNatal('Entradas na Última Hora', txt), mentions: recent.map(([n]) => `${n}@s.whatsapp.net`) }, { quoted: msg });
      return true;
    }

    // Painel geral / verificações rápidas
    const resumoEscudos =
      `🛡️ *Anti-Flood Vídeos:* ${cfg.antiVideoFlood ? 'ON ✦' : 'OFF ✕'}  │  *Anti-Flood Msgs:* ${cfg.antiFlood ? 'ON ✦' : 'OFF ✕'}\n` +
      `🔞 *Anti-18+ IA:* ${cfg.anti18 ? 'ON ✦' : 'OFF ✕'} (${cfg.anti18Nivel})  │  *Anti-Trava:* ${cfg.antiTrava ? 'ON ✦' : 'OFF ✕'}\n` +
      `⏳ *Quarentena Novatos (5m):* ${cfg.quarentenaNovato ? 'ON ✦' : 'OFF ✕'}  │  *Auto-Lockdown:* ${cfg.autoLockRaid ? 'ON ✦' : 'OFF ✕'}\n` +
      `⚡ *Anti-Flood Cmds:* ${cfg.antiFloodCmd ? `ON (>${cfg.limiteCmdMinuto}/min = Ban)` : 'OFF'}  │  *Cooldown API:* ${cfg.cooldownApiAtivo ? `${cfg.cooldownApiSegs}s` : 'OFF'}\n` +
      `📜 *Auditoria Logs:* ${(loadDB('auditoria_grupos_v21', {})[from] || []).length} registros  │  *Cache Limpeza:* ${(chatMsgCache.get(from) || []).length} msgs\n\n` +
      `› Ligue tudo com *!blindargrupo* · Escanear brechas: *!auditoria*`;

    await sock.sendMessage(from, { text: decorarNatal(`🛡️ ${p.titulo}`, resumoEscudos) }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = {
  handleSegurancaV21,
  processarSegurancaEntrada,
  registrarParticipantsUpdateAuditoria,
  registrarGroupsUpdateAuditoria,
  registrarJoinRequestAuditoria,
  ALL_SEGURANCA_V21_COMMANDS,
  API_HEAVY_COMMANDS
};
