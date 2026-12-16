const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal } = require('../utils/natal');
const { verificarAdmin, getGroupMetadataCached } = require('./personalizar');
const { resolverArrobaOuNome, resolverNomeLimpo, resolverJidUnificado, limparNumero } = require('../utils/jidResolver');

// Lista inicial de 16 números da Black List global informados pelos ADMs
const BLACKLIST_GLOBAL_INICIAL = [
  '556792851570', '5511975469663', '558598568856', '559691795824',
  '13652559705',  '5521965030553', '639759807188', '558599588548',
  '5521974117191','558592414967',  '553182916750', '5521973375033',
  '5521998427762','5521959179015', '554799850586', '558199058547'
];

const ALL_SEGURANCA_V28_COMMANDS = [
  // Anti-Raid, Entradas & Alertas
  'raidalerta', 'bloquearentrada', 'historicoentrada', 'limitarentrada', 'alertainvasao', 'alertageral',
  // Filtros & Moderação (Isentos p/ ADMs!)
  'antiexcesso', 'antidocumento', 'antilink', 'antispam', 'antipalavrao', 'addpalavrao', 'rempalavrao',
  'antimencao', 'antirepeticao', 'antigolpe', 'antisus', 'antistatus', 'antifantasma',
  // Recepção
  'liberarrecepcao', 'setrecepcao',
  // Black List Avançada
  'blackcheck', 'blackalerta', 'blackrevisar', 'blackaddglobal', 'blackremglobal',
  // Lista Negra de Símbolos & Nomes Suspeitos
  'simbolosblack', 'addsimbolo', 'remsimbolo', 'verificarnome', 'nomealerta', 'nomesuspeito', 'vernomesuspeitos',
  // Protocolos de Emergência & Lockdown Individual
  'setemergencia', 'unlockdown'
];

const DEFAULT_V28_CFG = {
  bloquearEntrada: false,
  limiteEntradaQtd: 4,
  limiteEntradaMin: 5,
  alertaInvasao: true,
  antiExcesso: true,
  antiDocumento: false,
  antiLink: true,           // NUNCA aplica a ADMs!
  antiSpamNovato: true,
  antiPalavrao: false,
  antiMencaoExcesso: true,
  antiRepeticao: true,      // Apaga duplicadas (texto/foto/vídeo) na hora!
  antiGolpe: true,
  antiSus: true,
  antiStatus: true,
  antiFantasma: true,
  blackAlerta: true,
  nomeAlerta: false,
  recepcaoTexto: '✦ Sua ficha foi verificada pelos ADMs! Bem-vindo(a) oficialmente — leia as regras e divirta-se com respeito!',
  protocoloEmergencia: ['trancar', 'revogarlink', 'aprovacao', 'bloquearentrada', 'alertaradms'],
  lockdownMembros: []       // números/JIDs em lockdown individual!
};

const PALAVROES_PADRAO = ['pornografia', 'pack de nudes', 'vendo nudes', 'estupro', 'pedofilia'];
const PADROES_GOLPE = /\b(urubu\s+do\s+pix|pix\s+premiado|dobra\s+seu\s+pix|ganhe\s+r\$\s*\d{3,}|manda\s+o\s+c[oó]digo\s+de\s+6\s+d[ií]gitos|clonar\s+whatsapp|empr[eé]stimo\s+f[aá]cil\s+no\s+zap|tigrinho\s+bugado|plataforma\s+pagando\s+muito)\b/i;
const LINKS_SUS_PHISHING = /\b(grabify\.link|iplogger\.org|2no\.co|blasze\.tk|ps3cfw\.com|bit\.ly\/[a-z0-9]{5,}.*(?:gratis|pix|premio|nude)|ngrok-free\.app|serveo\.net|localtunnel\.me)\b/i;

// Buffers leves em RAM
const entradasTimestamps = new Map(); // from -> number[]
const grupoBurstMsgs = new Map();     // from -> number[]
const ultimasMidiasUser = new Map();  // `${from}:${num}` -> { sig, count, ts, encCount }
const alertaCd = new Map();

function extrairMultiplosNumeros(texto) {
  // Captura números internacionais formatados como "+55 67 9285-1570", "+1 (365) 255-9705", "+63 975 980 7188"
  const encontrados = new Set();
  const matches = String(texto || '').match(/\+?\d[\d\s().-]{8,19}\d/g) || [];
  for (const m of matches) {
    const dig = m.replace(/\D/g, '');
    if (dig.length >= 10 && dig.length <= 16) encontrados.add(dig);
  }
  return [...encontrados];
}

function getCfgV28(from) {
  const db = loadDB('seguranca_v28_cfg', {});
  if (!db[from]) {
    db[from] = { ...DEFAULT_V28_CFG };
    saveDB('seguranca_v28_cfg', db);
  }
  return { db, cfg: { ...DEFAULT_V28_CFG, ...db[from] } };
}

function setCfgV28(from, patch) {
  const db = loadDB('seguranca_v28_cfg', {});
  db[from] = { ...DEFAULT_V28_CFG, ...(db[from] || {}), ...patch };
  saveDB('seguranca_v28_cfg', db);
  return db[from];
}

/**
 * Gera variantes de número brasileiro (com e sem o 9º dígito após o DDD!)
 * Resolve casos como 553799971697 vs 5537999971697!
 */
function variantesNumeroBR(raw) {
  const n = limparNumero(raw);
  if (!n) return [];
  const out = new Set([n]);
  if (n.startsWith('55') && n.length === 12) {
    // 55 + DD + 8 dígitos -> adiciona 9 após DDD
    out.add(n.slice(0, 4) + '9' + n.slice(4));
  } else if (n.startsWith('55') && n.length === 13 && n[4] === '9') {
    // 55 + DD + 9 + 8 dígitos -> versão sem o 9
    out.add(n.slice(0, 4) + n.slice(5));
  }
  return [...out];
}

function getWhitelistGlobalSet(from = '') {
  const wlGlob = loadDB('seguranca_whitelist_global_v40', { numeros: [] });
  const wlLocal = loadDB('seguranca_whitelist_v21', {});
  const arr = [
    ...(Array.isArray(wlGlob.numeros) ? wlGlob.numeros : []),
    ...(from && Array.isArray(wlLocal[from]) ? wlLocal[from] : [])
  ];
  const set = new Set();
  for (const x of arr) {
    for (const v of variantesNumeroBR(x)) set.add(v);
  }
  return { wlGlob, wlLocal, wlSet: set };
}

function adicionarWhitelistGlobal(numerosRaw = [], from = '') {
  const wlGlob = loadDB('seguranca_whitelist_global_v40', { numeros: [] });
  if (!Array.isArray(wlGlob.numeros)) wlGlob.numeros = [];
  const remDb = loadDB('seguranca_blacklist_removidos_v40', { numeros: [] });
  if (!Array.isArray(remDb.numeros)) remDb.numeros = [];
  const gBl = loadDB('seguranca_blacklist_global_v28', { numeros: [...BLACKLIST_GLOBAL_INICIAL] });
  if (!Array.isArray(gBl.numeros)) gBl.numeros = [...BLACKLIST_GLOBAL_INICIAL];
  const localBl = loadDB('seguranca_blacklist_v21', {});
  const localWl = loadDB('seguranca_whitelist_v21', {});
  if (from && !Array.isArray(localWl[from])) localWl[from] = [];

  const todasVars = new Set();
  for (const r of numerosRaw) {
    for (const v of variantesNumeroBR(r)) todasVars.add(v);
  }

  for (const v of todasVars) {
    if (!wlGlob.numeros.includes(v)) wlGlob.numeros.push(v);
    if (!remDb.numeros.includes(v)) remDb.numeros.push(v);
    if (from && !localWl[from].includes(v)) localWl[from].push(v);
  }

  // REMOVE DE TODAS AS BLACKLISTS (Global + TODOS os grupos!)
  gBl.numeros = gBl.numeros.filter(x => !variantesNumeroBR(x).some(v => todasVars.has(v)));
  for (const gKey of Object.keys(localBl)) {
    if (Array.isArray(localBl[gKey])) {
      localBl[gKey] = localBl[gKey].filter(x => !variantesNumeroBR(x).some(v => todasVars.has(v)));
    }
  }

  saveDB('seguranca_whitelist_global_v40', wlGlob);
  saveDB('seguranca_blacklist_removidos_v40', remDb);
  saveDB('seguranca_blacklist_global_v28', gBl);
  saveDB('seguranca_blacklist_v21', localBl);
  if (from) saveDB('seguranca_whitelist_v21', localWl);
  return [...todasVars];
}

function removerWhitelistGlobal(numerosRaw = [], from = '') {
  const wlGlob = loadDB('seguranca_whitelist_global_v40', { numeros: [] });
  const localWl = loadDB('seguranca_whitelist_v21', {});
  const todasVars = new Set();
  for (const r of numerosRaw) for (const v of variantesNumeroBR(r)) todasVars.add(v);
  if (Array.isArray(wlGlob.numeros)) {
    wlGlob.numeros = wlGlob.numeros.filter(x => !variantesNumeroBR(x).some(v => todasVars.has(v)));
  }
  for (const gKey of Object.keys(localWl)) {
    if (Array.isArray(localWl[gKey])) {
      localWl[gKey] = localWl[gKey].filter(x => !variantesNumeroBR(x).some(v => todasVars.has(v)));
    }
  }
  saveDB('seguranca_whitelist_global_v40', wlGlob);
  saveDB('seguranca_whitelist_v21', localWl);
}

function removerDaBlacklistGlobalTotal(numerosRaw = []) {
  const remDb = loadDB('seguranca_blacklist_removidos_v40', { numeros: [] });
  if (!Array.isArray(remDb.numeros)) remDb.numeros = [];
  const gBl = loadDB('seguranca_blacklist_global_v28', { numeros: [...BLACKLIST_GLOBAL_INICIAL] });
  if (!Array.isArray(gBl.numeros)) gBl.numeros = [...BLACKLIST_GLOBAL_INICIAL];
  const localBl = loadDB('seguranca_blacklist_v21', {});
  const todasVars = new Set();
  for (const r of numerosRaw) for (const v of variantesNumeroBR(r)) todasVars.add(v);
  for (const v of todasVars) if (!remDb.numeros.includes(v)) remDb.numeros.push(v);
  gBl.numeros = gBl.numeros.filter(x => !variantesNumeroBR(x).some(v => todasVars.has(v)));
  for (const gKey of Object.keys(localBl)) {
    if (Array.isArray(localBl[gKey])) {
      localBl[gKey] = localBl[gKey].filter(x => !variantesNumeroBR(x).some(v => todasVars.has(v)));
    }
  }
  saveDB('seguranca_blacklist_removidos_v40', remDb);
  saveDB('seguranca_blacklist_global_v28', gBl);
  saveDB('seguranca_blacklist_v21', localBl);
}

function getBlacklistGlobalEModulo(from) {
  const remDb = loadDB('seguranca_blacklist_removidos_v40', { numeros: [] });
  const remSet = new Set();
  for (const x of (Array.isArray(remDb.numeros) ? remDb.numeros : [])) {
    for (const v of variantesNumeroBR(x)) remSet.add(v);
  }
  const { wlSet } = getWhitelistGlobalSet(from);

  const gDb = loadDB('seguranca_blacklist_global_v28', { numeros: [...BLACKLIST_GLOBAL_INICIAL] });
  if (!Array.isArray(gDb.numeros)) gDb.numeros = [...BLACKLIST_GLOBAL_INICIAL];
  const localDb = loadDB('seguranca_blacklist_v21', {});
  const locais = Array.isArray(localDb[from]) ? localDb[from].map(limparNumero) : [];

  const todos = new Set();
  for (const rawNum of [...gDb.numeros, ...locais]) {
    const vars = variantesNumeroBR(rawNum);
    // Se QUALQUER variante estiver na Whitelist Global/Grupo ou Removidos -> NÃO está na Blacklist!
    if (vars.some(v => wlSet.has(v) || remSet.has(v))) continue;
    for (const v of vars) todos.add(v);
  }
  return { gDb, localDb, todos, wlSet };
}

function getSimbolosBlack() {
  const db = loadDB('seguranca_simbolos_v28', { simbolos: [], suspeitos: [] });
  if (!Array.isArray(db.simbolos)) db.simbolos = [];
  if (!Array.isArray(db.suspeitos)) db.suspeitos = [];
  return db;
}

async function getAdminsDoGrupo(sock, from) {
  if (!from.endsWith('@g.us')) return [];
  try {
    const meta = await getGroupMetadataCached(sock, from);
    return (meta?.participants || []).filter(p => p.admin === 'admin' || p.admin === 'superadmin').map(p => p.id);
  } catch {
    return [];
  }
}

function registrarEntradaSaidaDetalhada(from, acao, jids, autor = '') {
  const db = loadDB('historico_entradas_v28', {});
  if (!Array.isArray(db[from])) db[from] = [];
  const agora = new Date();
  const horaMin = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const data = agora.toLocaleDateString('pt-BR');
  for (const j of (jids || [])) {
    db[from].push({
      acao,
      jid: j,
      nome: resolverArrobaOuNome(j, 'Membro'),
      autor: autor ? resolverArrobaOuNome(autor, 'ADM') : 'Link / Próprio',
      data,
      hora: horaMin,
      ts: Date.now()
    });
  }
  if (db[from].length > 200) db[from] = db[from].slice(-200);
  saveDB('historico_entradas_v28', db);
}

/**
 * HOOK DE ENTRADA/SAÍDA DE PARTICIPANTES v28:
 * - Registra histórico detalhado com HH:MM
 * - Bloqueio temporário de entradas (!bloquearentrada)
 * - Limite de entradas por período (!limitarentrada) & Detecção de Raid em Massa (!antiraid)
 * - Alerta imediato se alguém da Black List entrar (!blackalerta)
 * - Verificação de símbolos suspeitos no nome ao entrar (!nomealerta)
 */
async function processarEntradaSaidaV28(sock, update) {
  const { id: from, participants, action, author } = update || {};
  if (!from || !from.endsWith('@g.us') || !Array.isArray(participants)) return;

  if (action === 'add' || action === 'remove') {
    registrarEntradaSaidaDetalhada(from, action === 'add' ? 'ENTROU' : 'SAIU/REMOVIDO', participants, author);
  }
  if (action !== 'add') return;

  const { cfg } = getCfgV28(from);
  const { todos: blackSet } = getBlacklistGlobalEModulo(from);
  const admIds = await getAdminsDoGrupo(sock, from);
  const agora = Date.now();

  // 1. BLACK LIST AUTO-BAN IMEDIATO AO ENTRAR (Global + Grupo — checa JID cru e JID unificado!)
  for (const p of participants) {
    const pVars = [...new Set([...variantesNumeroBR(p), ...variantesNumeroBR(resolverJidUnificado(p))])];
    const { wlSet: wlJoin } = getWhitelistGlobalSet(from);
    if (pVars.some(v => wlJoin.has(v))) continue;
    if (pVars.some(v => blackSet.has(v))) {
      let banido = false;
      try {
        await sock.groupParticipantsUpdate(from, [p], 'remove');
        banido = true;
      } catch {
        // Retry rápido após 600ms caso o WhatsApp ainda esteja propagando a entrada
        await new Promise(r => setTimeout(r, 600));
        try {
          await sock.groupParticipantsUpdate(from, [p], 'remove');
          banido = true;
        } catch {}
      }

      const nomeP = resolverArrobaOuNome(p, pUnifNum ? `+${pUnifNum}` : `+${pNum}`);
      await sock.sendMessage(from, {
        text: decorarNatal(
          '🚫 BANIMENTO AUTOMÁTICO · BLACK LIST',
          `⚠️ *Conta detectada:* *${nomeP}*\n` +
          `📋 *Motivo:* Consta na *BLACK LIST* oficial dos administradores.\n` +
          (banido
            ? `🔨 *Ação:* *BANIDO IMEDIATAMENTE* ao entrar no grupo!\n`
            : `⚠️ *Ação:* Não consegui remover automaticamente _(verifique se o bot é ADM deste grupo!)_\n`) +
          `🛡️ *ADMs notificados:* ${admIds.map(a => `@${limparNumero(a)}`).join(' ') || 'Equipe ADM'}`
        ),
        mentions: [...new Set([p, ...admIds])]
      }).catch(() => {});
      continue;
    }

    // 2. Se !bloquearentrada estiver ativo -> remove recém-entrante!
    if (cfg.bloquearEntrada && !admIds.includes(p)) {
      await sock.groupParticipantsUpdate(from, [p], 'remove').catch(() => {});
      continue;
    }
  }

  // 3. Limite de entradas por período (!limitarentrada) + Raid em Massa (!antiraid)
  let arr = entradasTimestamps.get(from) || [];
  for (let i = 0; i < participants.length; i++) arr.push(agora);
  const janelaMs = Math.max(1, Number(cfg.limiteEntradaMin || 5)) * 60 * 1000;
  arr = arr.filter(t => agora - t <= janelaMs);
  entradasTimestamps.set(from, arr);

  const limiteQtd = Math.max(2, Number(cfg.limiteEntradaQtd || 4));
  const entradasUlt30s = arr.filter(t => agora - t <= 30000).length;

  if (arr.length > limiteQtd || entradasUlt30s >= 3) {
    const cdK = `raid_join:${from}`;
    if (agora - (alertaCd.get(cdK) || 0) > 25000) {
      alertaCd.set(cdK, agora);
      try { await sock.groupSettingUpdate(from, 'announcement'); } catch {}
      await sock.sendMessage(from, {
        text: decorarNatal(
          '🚨 ANTI-RAID · ENTRADAS EM MASSA!',
          `⚠️ Detectadas *${arr.length} entradas* nos últimos *${cfg.limiteEntradaMin} min* (limite: ${limiteQtd})!\n` +
          `🔒 Grupo trancado temporariamente para proteção.\n` +
          `🛡️ *ADMs:* ${admIds.map(a => `@${limparNumero(a)}`).join(' ') || 'Equipe ADM'}\n` +
          `› Use *!historicoentrada* para ver hora/minuto de todos e *!destrancar* quando estiver seguro.`
        ),
        mentions: admIds
      }).catch(() => {});
    }
  }
}

/**
 * HOOK DE MENSAGENS v28 (NUNCA aplica a ADMs!):
 * - Lockdown individual (!lockdown @membro)
 * - Alerta de invasão (movimentação anormal)
 * - Anti-Link (NUNCA para ADMs), Anti-Documento, Anti-Excesso (encaminhadas), Anti-Menção, Anti-Repetição (apaga na hora!), Anti-Palavrão, Anti-Golpe, Anti-Sus, Nome Alerta (símbolos proibidos -> marca ADMs e fecha chat!)
 */
async function processarSegurancaMensagemV28(sock, from, msg, sender, pushName, texto) {
  if (!from || !from.endsWith('@g.us') || msg.key?.fromMe) return { bloquear: false };
  const ehAdmin = await verificarAdmin(sock, from, sender, msg);
  if (ehAdmin) return { bloquear: false }; // REGRA ABSOLUTA: NENHUM filtro se aplica a administradores!

  const { cfg } = getCfgV28(from);
  const agora = Date.now();
  const sNum = limparNumero(sender);
  const m = msg.message?.ephemeralMessage?.message || msg.message || {};

  // 0. BLACK LIST IMEDIATA EM MENSAGEM (se um usuário da Black List entrou enquanto o bot estava offline!)
  const { todos: blackSetMsg, wlSet: wlMsg } = getBlacklistGlobalEModulo(from);
  const sVars = [...new Set([...variantesNumeroBR(sender), ...variantesNumeroBR(resolverJidUnificado(sender))])];
  if (!sVars.some(v => wlMsg.has(v)) && sVars.some(v => blackSetMsg.has(v))) {
    await sock.sendMessage(from, { delete: msg.key }).catch(() => {});
    let bMsg = false;
    try { await sock.groupParticipantsUpdate(from, [sender], 'remove'); bMsg = true; } catch {}
    const cdB = `bl_msg:${from}:${sNum}`;
    if (agora - (alertaCd.get(cdB) || 0) > 20000) {
      alertaCd.set(cdB, agora);
      const admIds = await getAdminsDoGrupo(sock, from);
      await sock.sendMessage(from, {
        text: decorarNatal(
          '🚫 BANIMENTO AUTOMÁTICO · BLACK LIST',
          `⚠️ *${resolverArrobaOuNome(sender, 'Membro')}* consta na *BLACK LIST* oficial!\n` +
          (bMsg ? `🔨 *Ação:* Mensagem apagada e *BANIDO IMEDIATAMENTE* do grupo.` : `⚠️ *Ação:* Mensagem apagada _(dê ADM ao bot para banir automaticamente)_.`)
        ),
        mentions: [...new Set([sender, ...admIds])]
      }).catch(() => {});
    }
    return { bloquear: true };
  }

  // 1. LOCKDOWN INDIVIDUAL (!lockdown @membro)
  if (Array.isArray(cfg.lockdownMembros) && cfg.lockdownMembros.includes(sNum)) {
    await sock.sendMessage(from, { delete: msg.key }).catch(() => {});
    return { bloquear: true };
  }

  // 2. NOME ALERTA (verifica símbolos restritos da lista negra no nome!)
  if (cfg.nomeAlerta && pushName) {
    const sDb = getSimbolosBlack();
    const batidos = sDb.simbolos.filter(sym => sym && pushName.includes(sym));
    if (batidos.length) {
      const cdK = `nomealerta:${from}:${sNum}`;
      if (agora - (alertaCd.get(cdK) || 0) > 60000) {
        alertaCd.set(cdK, agora);
        const admIds = await getAdminsDoGrupo(sock, from);
        try { await sock.groupSettingUpdate(from, 'announcement'); } catch {}
        await sock.sendMessage(from, {
          text: decorarNatal(
            '🚨 NOME ALERTA · REVISÃO ADM!',
            `⚠️ O nome *${pushName}* contém caractere(s) da lista de revisão: \`${batidos.join(' ')}\`.\n` +
            `🔒 *Chat fechado temporariamente* para revisão administrativa.\n` +
            `ℹ️ _Lembrete: nomes e símbolos sozinhos não confirmam identidade — verifiquem com calma!_\n` +
            `🛡️ *ADMs:* ${admIds.map(a => `@${limparNumero(a)}`).join(' ')}`
          ),
          mentions: [...new Set([sender, ...admIds])]
        }).catch(() => {});
      }
    }
  }

  // 3. ALERTA DE INVASÃO (movimentação anormal no grupo: > 24 msgs em 10s!)
  if (cfg.alertaInvasao) {
    let gArr = grupoBurstMsgs.get(from) || [];
    gArr.push(agora);
    gArr = gArr.filter(t => agora - t <= 10000);
    grupoBurstMsgs.set(from, gArr);
    if (gArr.length >= 24) {
      const cdK = `invasao:${from}`;
      if (agora - (alertaCd.get(cdK) || 0) > 30000) {
        alertaCd.set(cdK, agora);
        const admIds = await getAdminsDoGrupo(sock, from);
        await sock.sendMessage(from, {
          text: decorarNatal(
            '🚨 ALERTA DE INVASÃO · MOVIMENTAÇÃO ANORMAL!',
            `⚠️ Detectado pico anormal de *${gArr.length} mensagens em 10 segundos*!\n` +
            `🛡️ *ADMs:* ${admIds.map(a => `@${limparNumero(a)}`).join(' ')}\n` +
            `› Se for ataque, use *!emergencia* ou *!lockdown*!`
          ),
          mentions: admIds
        }).catch(() => {});
      }
    }
  }

  // 4. ANTI-LINK (NUNCA aplica a ADMs!)
  if (cfg.antiLink && /(?:https?:\/\/|chat\.whatsapp\.com\/|t\.me\/|discord\.gg\/)\S+/i.test(texto)) {
    await sock.sendMessage(from, { delete: msg.key }).catch(() => {});
    return { bloquear: true };
  }

  // 5. ANTI-SUS (links de roubo de dados / phishing) & ANTI-GOLPE
  if (cfg.antiSus && LINKS_SUS_PHISHING.test(texto)) {
    await sock.sendMessage(from, { delete: msg.key }).catch(() => {});
    const admIds = await getAdminsDoGrupo(sock, from);
    await sock.sendMessage(from, {
      text: decorarNatal('🚨 LINK SUSPEITO BLOQUEADO (!antisus)', `⚠️ Link suspeito de phishing/roubo de dados removido imediatamente!\n🛡️ *ADMs:* ${admIds.map(a => `@${limparNumero(a)}`).join(' ')}`),
      mentions: admIds
    }).catch(() => {});
    return { bloquear: true };
  }
  if (cfg.antiGolpe && PADROES_GOLPE.test(texto)) {
    await sock.sendMessage(from, { delete: msg.key }).catch(() => {});
    await sock.sendMessage(from, {
      text: decorarNatal('🛡️ ANTI-GOLPE ATIVADO', `⚠️ Mensagem com padrão conhecido de golpe foi removida automaticamente para segurança do grupo!`)
    }).catch(() => {});
    return { bloquear: true };
  }

  // 6. ANTI-DOCUMENTO (bloqueia documentos e vídeos sem autorização quando ligado!)
  if (cfg.antiDocumento && (m.documentMessage || m.videoMessage)) {
    await sock.sendMessage(from, { delete: msg.key }).catch(() => {});
    return { bloquear: true };
  }

  // 7. ANTI-EXCESSO (mensagens encaminhadas em excesso)
  const ctxInfo = m.extendedTextMessage?.contextInfo || m.imageMessage?.contextInfo || m.videoMessage?.contextInfo || {};
  const isFwd = Boolean(ctxInfo.isForwarded || (ctxInfo.forwardingScore && ctxInfo.forwardingScore > 0));
  const uKey = `${from}:${sNum}`;
  let uSt = ultimasMidiasUser.get(uKey) || { sig: '', count: 0, ts: 0, encCount: 0, encTs: 0 };

  if (cfg.antiExcesso && isFwd) {
    if (agora - uSt.encTs > 30000) uSt.encCount = 0;
    uSt.encCount += 1;
    uSt.encTs = agora;
    ultimasMidiasUser.set(uKey, uSt);
    if (uSt.encCount >= 4) {
      await sock.sendMessage(from, { delete: msg.key }).catch(() => {});
      return { bloquear: true };
    }
  }

  // 7B. ANTI-STATUS MENTION & ANTI-FANTASMA (caracteres invisíveis/zero-width!)
  if (cfg.antiStatus && (m.groupStatusMentionMessage || m.statusMentionMessage)) {
    await sock.sendMessage(from, { delete: msg.key }).catch(() => {});
    return { bloquear: true };
  }
  if (cfg.antiFantasma && texto) {
    const invCount = (texto.match(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFEFF]/g) || []).length;
    if (invCount >= 18) {
      await sock.sendMessage(from, { delete: msg.key }).catch(() => {});
      return { bloquear: true };
    }
  }

  // 8. ANTI-MENÇÃO EXCESSIVA
  if (cfg.antiMencaoExcesso && (ctxInfo.mentionedJid?.length || 0) >= 8) {
    await sock.sendMessage(from, { delete: msg.key }).catch(() => {});
    return { bloquear: true };
  }

  // 9. ANTI-PALAVRÃO
  if (cfg.antiPalavrao && texto) {
    const pDb = loadDB('seguranca_palavroes_v28', { lista: [...PALAVROES_PADRAO] });
    const low = texto.toLowerCase();
    if ((pDb.lista || []).some(p => p && low.includes(p.toLowerCase()))) {
      await sock.sendMessage(from, { delete: msg.key }).catch(() => {});
      return { bloquear: true };
    }
  }

  // 10. ANTI-REPETIÇÃO (APAGA NA HORA mensagens, fotos ou vídeos duplicados enviados repetidamente!)
  if (cfg.antiRepeticao || cfg.antiSpamNovato) {
    let sig = '';
    if (m.imageMessage) sig = `img:${m.imageMessage.fileLength || 0}`;
    else if (m.videoMessage) sig = `vid:${m.videoMessage.fileLength || 0}:${m.videoMessage.seconds || 0}`;
    else if (texto && texto.length >= 4) sig = `txt:${texto.toLowerCase().trim()}`;

    if (sig) {
      if (sig === uSt.sig && agora - uSt.ts < 25000) {
        uSt.count += 1;
      } else {
        uSt.sig = sig;
        uSt.count = 1;
      }
      uSt.ts = agora;
      ultimasMidiasUser.set(uKey, uSt);

      if (cfg.antiRepeticao && uSt.count >= 3) {
        await sock.sendMessage(from, { delete: msg.key }).catch(() => {});
        return { bloquear: true };
      }
    }
  }

  return { bloquear: false };
}

/**
 * HANDLER DOS COMANDOS DE SEGURANÇA v28 — 100% EXCLUSIVO PARA ADMINISTRADORES!
 */
async function handleSegurancaV28(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_SEGURANCA_V28_COMMANDS.includes(cmd)) return false;

  // REGRA ABSOLUTA: NENHUM COMANDO DE SEGURANÇA FICA DISPONÍVEL PARA MEMBROS COMUNS!
  const ehAdmin = await verificarAdmin(sock, from, sender, msg);
  if (!ehAdmin) {
    await sock.sendMessage(from, {
      text: decorarNatal('🔒 Acesso Negado · Somente ADMs', '◈ Nenhum comando de segurança pode ser utilizado por membros comuns.')
    }, { quoted: msg });
    return true;
  }

  const { cfg } = getCfgV28(from);
  const textoArg = args.join(' ').trim();
  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const mentioned = m?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
    || m?.extendedTextMessage?.contextInfo?.participant
    || null;
  const admIds = await getAdminsDoGrupo(sock, from);

  // ==================== 1. ALERTAS DE RAID / GERAL ====================
  if (cmd === 'raidalerta' || cmd === 'alertageral') {
    const motivo = textoArg || (cmd === 'raidalerta' ? 'Possível invasão / raid detectada no grupo!' : 'Atenção imediata da equipe administrativa solicitada!');
    await sock.sendMessage(from, {
      text: decorarNatal(
        cmd === 'raidalerta' ? '🚨 RAID ALERTA · ADMS!' : '📢 ALERTA GERAL · ADMS!',
        `⚠️ *Motivo:* ${motivo}\n` +
        `👤 *Acionado por:* ${pushName}\n` +
        `🛡️ *ADMs convocados:* ${admIds.map(a => `@${limparNumero(a)}`).join(' ') || 'Todos os ADMs'}\n` +
        `› Ações rápidas: *!bloquearentrada on* · *!lockdown* · *!emergencia*`
      ),
      mentions: admIds
    }, { quoted: msg });
    return true;
  }

  // ==================== 2. HISTÓRICO DE ENTRADAS E SAÍDAS COM HORA E MINUTO ====================
  if (cmd === 'historicoentrada') {
    const db = loadDB('historico_entradas_v28', {});
    const lista = (db[from] || []).slice(-25).reverse();
    if (!lista.length) {
      await sock.sendMessage(from, { text: decorarNatal('Histórico de Entradas & Saídas', '◈ Ainda não há registros de entradas ou saídas neste grupo.') }, { quoted: msg });
      return true;
    }
    const linhas = lista.map((r, i) => `${i + 1}. [${r.data} às *${r.hora}*] *${r.acao}* — ${r.nome} _(por: ${r.autor})_`).join('\n');
    await sock.sendMessage(from, { text: decorarNatal(`📋 Histórico de Entradas (${lista.length})`, linhas) }, { quoted: msg });
    return true;
  }

  // ==================== 3. LIMITAR ENTRADAS POR PERÍODO (!limitarentrada <qtd> [min]) ====================
  if (cmd === 'limitarentrada') {
    const qtd = parseInt(args[0], 10);
    const min = parseInt(args[1], 10) || 5;
    if (isNaN(qtd) || qtd < 1 || qtd > 50) {
      await sock.sendMessage(from, {
        text: decorarNatal('Limite de Entradas', `Atual: máximo *${cfg.limiteEntradaQtd} entradas* a cada *${cfg.limiteEntradaMin} min*.\n› Para mudar: *!limitarentrada 3 5* (3 entradas a cada 5 min)`)
      }, { quoted: msg });
      return true;
    }
    setCfgV28(from, { limiteEntradaQtd: qtd, limiteEntradaMin: Math.max(1, Math.min(60, min)) });
    await sock.sendMessage(from, {
      text: decorarNatal('🛡️ Limite de Entradas Salvo!', `✦ Máximo definido: *${qtd} entrada(s)* a cada *${min} minuto(s)*.\n› Se ultrapassar, o bot alerta os ADMs e tranca o grupo automaticamente!`)
    }, { quoted: msg });
    return true;
  }

  // ==================== 4. RECEPÇÃO (!liberarrecepcao @membro / !setrecepcao <texto>) ====================
  if (cmd === 'setrecepcao') {
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal('Texto da Recepção', `Texto atual:\n_${cfg.recepcaoTexto}_\n\n› Para alterar: *!setrecepcao <novo texto de instruções>*`) }, { quoted: msg });
      return true;
    }
    setCfgV28(from, { recepcaoTexto: textoArg.slice(0, 1200) });
    await sock.sendMessage(from, { text: decorarNatal('✦ Texto de Recepção Salvo!', 'Agora quando um ADM usar *!liberarrecepcao @membro*, essas instruções serão enviadas!') }, { quoted: msg });
    return true;
  }

  if (cmd === 'liberarrecepcao') {
    if (!mentioned) {
      await sock.sendMessage(from, { text: decorarNatal('Liberar Recepção', 'Marque o membro após verificar a ficha!\n› Ex: *!liberarrecepcao @membro*') }, { quoted: msg });
      return true;
    }
    const nomeAlvo = resolverArrobaOuNome(mentioned, 'Novo Membro');
    await sock.sendMessage(from, {
      text: decorarNatal(
        '✦ Recepção Liberada!',
        `👤 *Membro aprovado:* *${nomeAlvo}* (@${limparNumero(mentioned)})\n` +
        `🛡️ *Verificado por:* ${pushName}\n\n` +
        `${cfg.recepcaoTexto}`
      ),
      mentions: [mentioned]
    }, { quoted: msg });
    return true;
  }

  // ==================== 5. BLACK LIST AVANÇADA (!blackcheck / !blackrevisar / !blackaddglobal / !blackremglobal) ====================
  if (cmd === 'blackcheck') {
    const { todos } = getBlacklistGlobalEModulo(from);
    const nums = mentioned ? [limparNumero(mentioned)] : extrairMultiplosNumeros(textoArg);
    if (!nums.length) {
      await sock.sendMessage(from, { text: decorarNatal('Black Check', 'Marque alguém ou informe o número!\n› Ex: *!blackcheck +55 21 96503-0553* ou *!blackcheck @membro*') }, { quoted: msg });
      return true;
    }
    const res = nums.map(n => todos.has(n) ? `🔴 *+${n}* — *CONSTA NA BLACK LIST!*` : `🟢 *+${n}* — Limpo (não está na Black List).`).join('\n');
    await sock.sendMessage(from, { text: decorarNatal('🔍 Verificação · Black List', `${res}\n\n_ℹ️ Lembrete: sempre verifique contexto além do número._`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'blackrevisar') {
    const { todos } = getBlacklistGlobalEModulo(from);
    const arr = [...todos];
    const lista = arr.length ? arr.map((n, i) => `${i + 1}. 🚫 \`+${n}\``).join('\n') : 'Nenhum registro na Black List.';
    await sock.sendMessage(from, {
      text: decorarNatal(`📋 Revisão da Black List (${arr.length})`, `${lista}\n\n› Adicionar vários de uma vez: *!blacklist +55 ... +55 ...*\n› Remover: *!unblacklist <número>* ou *!blackremglobal <número>*`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'blackaddglobal' || cmd === 'blackremglobal') {
    const nums = mentioned ? [limparNumero(mentioned)] : extrairMultiplosNumeros(textoArg);
    if (!nums.length) {
      await sock.sendMessage(from, { text: decorarNatal('Black List Global', `Informe 1 ou mais números! Ex: *!${cmd} +55 21 99999-9999*`) }, { quoted: msg });
      return true;
    }
    const { gDb } = getBlacklistGlobalEModulo(from);
    if (cmd === 'blackaddglobal') {
      for (const n of nums) if (!gDb.numeros.includes(n)) gDb.numeros.push(n);
    } else {
      gDb.numeros = gDb.numeros.filter(x => !nums.includes(x));
    }
    saveDB('seguranca_blacklist_global_v28', gDb);
    await sock.sendMessage(from, { text: decorarNatal('Black List Global Atualizada', `✦ *${nums.length}* número(s) ${cmd === 'blackaddglobal' ? 'adicionados' : 'removidos'}!\nTotal global: *${gDb.numeros.length}*`) }, { quoted: msg });
    return true;
  }

  // ==================== 6. LISTA NEGRA DE SÍMBOLOS & NOMES SUSPEITOS ====================
  if (cmd === 'simbolosblack') {
    const sDb = getSimbolosBlack();
    const lista = sDb.simbolos.length ? sDb.simbolos.map((s, i) => `${i + 1}. \`${s}\``).join('  ·  ') : 'Nenhum símbolo cadastrado ainda.';
    await sock.sendMessage(from, {
      text: decorarNatal(`🔣 Símbolos em Revisão (${sDb.simbolos.length})`, `${lista}\n\n› Adicionar: *!addsimbolo <símbolos>*\n› Remover: *!remsimbolo <símbolo>*\n› Alerta automático c/ fechamento do chat: *!nomealerta on*`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'addsimbolo' || cmd === 'remsimbolo') {
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal('Símbolos Suspeitos', `Informe o(s) símbolo(s) após *!${cmd}*!\n› Ex: *!${cmd} ꧁ ꧂ 卐*`) }, { quoted: msg });
      return true;
    }
    const sDb = getSimbolosBlack();
    const itens = textoArg.split(/\s+/).filter(Boolean);
    if (cmd === 'addsimbolo') {
      for (const it of itens) if (!sDb.simbolos.includes(it)) sDb.simbolos.push(it);
    } else {
      sDb.simbolos = sDb.simbolos.filter(x => !itens.includes(x));
    }
    saveDB('seguranca_simbolos_v28', sDb);
    await sock.sendMessage(from, { text: decorarNatal('Lista de Símbolos Atualizada!', `✦ ${itens.length} símbolo(s) ${cmd === 'addsimbolo' ? 'adicionado(s)' : 'removido(s)'}!\nTotal monitorado: *${sDb.simbolos.length}*`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'verificarnome') {
    const nomeAnalisar = mentioned ? resolverNomeLimpo(mentioned, textoArg) : textoArg;
    if (!nomeAnalisar) {
      await sock.sendMessage(from, { text: decorarNatal('Verificar Nome', 'Marque um membro ou digite o nome!\n› Ex: *!verificarnome @membro*') }, { quoted: msg });
      return true;
    }
    const sDb = getSimbolosBlack();
    const batidos = sDb.simbolos.filter(sym => sym && nomeAnalisar.includes(sym));
    const especiais = [...nomeAnalisar].filter(c => c.codePointAt(0) > 0x024F).length;
    await sock.sendMessage(from, {
      text: decorarNatal(
        '🔍 Análise de Nome',
        `▸ *Nome analisado:* ${nomeAnalisar}\n` +
        `▸ *Caracteres especiais/Unicode:* ${especiais}\n` +
        `▸ *Símbolos da Black List encontrados:* ${batidos.length ? `🔴 SIM (\`${batidos.join(' ')}\`)` : '🟢 Nenhum'}\n\n` +
        `_ℹ️ Aviso: nunca confie exclusivamente em nomes ou números para identificar alguém — use sempre verificação administrativa completa._`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'nomesuspeito' || cmd === 'vernomesuspeitos') {
    const sDb = getSimbolosBlack();
    if (cmd === 'vernomesuspeitos') {
      const txt = sDb.suspeitos.length
        ? sDb.suspeitos.slice(-15).reverse().map((x, i) => `${i + 1}. *${x.nome}* — _${x.motivo}_ (por ${x.por} em ${x.em})`).join('\n')
        : 'Nenhum nome encaminhado para revisão.';
      await sock.sendMessage(from, { text: decorarNatal('📋 Fila de Nomes Suspeitos', txt) }, { quoted: msg });
      return true;
    }
    const alvoNome = mentioned ? resolverNomeLimpo(mentioned, 'Membro') : (args[0] || '');
    const motivo = textoArg.replace(/@\d+/g, '').trim() || 'Encaminhado para análise administrativa';
    if (!alvoNome) {
      await sock.sendMessage(from, { text: decorarNatal('Encaminhar Nome Suspeito', 'Ex: *!nomesuspeito @membro símbolo estranho na conta*') }, { quoted: msg });
      return true;
    }
    sDb.suspeitos.push({ nome: alvoNome, motivo, por: pushName, em: new Date().toLocaleString('pt-BR') });
    saveDB('seguranca_simbolos_v28', sDb);
    await sock.sendMessage(from, {
      text: decorarNatal(
        '⚠️ Nome Encaminhado p/ Análise ADM',
        `▸ *Perfil:* ${alvoNome}\n▸ *Motivo:* ${motivo}\n🛡️ *ADMs:* ${admIds.map(a => `@${limparNumero(a)}`).join(' ')}\n› Ver fila: *!vernomesuspeitos*`
      ),
      mentions: admIds
    }, { quoted: msg });
    return true;
  }

  // ==================== 7. PALAVRÕES CUSTOM & PROTOCOLO EMERGÊNCIA & UNLOCKDOWN ====================
  if (cmd === 'addpalavrao' || cmd === 'rempalavrao') {
    const pDb = loadDB('seguranca_palavroes_v28', { lista: [...PALAVROES_PADRAO] });
    const pal = textoArg.toLowerCase();
    if (!pal) { await sock.sendMessage(from, { text: decorarNatal('Filtro de Palavras', `Ex: *!${cmd} palavra*`) }, { quoted: msg }); return true; }
    if (cmd === 'addpalavrao') { if (!pDb.lista.includes(pal)) pDb.lista.push(pal); }
    else { pDb.lista = pDb.lista.filter(x => x !== pal); }
    saveDB('seguranca_palavroes_v28', pDb);
    await sock.sendMessage(from, { text: decorarNatal('Lista de Palavras Atualizada', `✦ Palavra ${cmd === 'addpalavrao' ? 'adicionada' : 'removida'}! Total: *${pDb.lista.length}*`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setemergencia') {
    const opcoesValidas = ['trancar', 'revogarlink', 'aprovacao', 'bloquearentrada', 'alertaradms', 'limparchat'];
    if (!textoArg) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          '⚙️ Configurar Protocolos de !emergencia',
          `Protocolos ativos agora:\n▸ \`${(cfg.protocoloEmergencia || []).join(' · ')}\`\n\n` +
          `Opções disponíveis:\n\`${opcoesValidas.join(' · ')}\`\n\n` +
          `› Exemplo: *!setemergencia trancar revogarlink aprovacao alertaradms*`
        )
      }, { quoted: msg });
      return true;
    }
    const escolhidos = args.map(a => a.toLowerCase()).filter(a => opcoesValidas.includes(a));
    if (!escolhidos.length) {
      await sock.sendMessage(from, { text: decorarNatal('Protocolos', `Escolha entre: ${opcoesValidas.join(', ')}`) }, { quoted: msg });
      return true;
    }
    setCfgV28(from, { protocoloEmergencia: escolhidos });
    await sock.sendMessage(from, { text: decorarNatal('✅ Protocolo de Emergência Salvo!', `✦ Quando um ADM acionar *!emergencia*, o bot executará:\n▸ \`${escolhidos.join(' → ')}\``) }, { quoted: msg });
    return true;
  }

  if (cmd === 'unlockdown') {
    if (!mentioned) {
      setCfgV28(from, { lockdownMembros: [] });
      await sock.sendMessage(from, { text: decorarNatal('🔓 Lockdown Individual Limpo', '✦ Todos os membros em lockdown individual foram liberados!') }, { quoted: msg });
      return true;
    }
    const numAlvo = limparNumero(mentioned);
    const novaLista = (cfg.lockdownMembros || []).filter(x => x !== numAlvo);
    setCfgV28(from, { lockdownMembros: novaLista });
    await sock.sendMessage(from, { text: decorarNatal('🔓 Membro Liberado do Lockdown', `✦ *${resolverArrobaOuNome(mentioned, 'Membro')}* pode interagir normalmente de novo!`), mentions: [mentioned] }, { quoted: msg });
    return true;
  }

  // ==================== 8. TOGGLES DE SEGURANÇA v28 ====================
  const togglesV28 = {
    bloquearentrada: ['bloquearEntrada',   'Bloqueio Temporário de Entradas',     'Impede novas entradas temporariamente (ativa aprovação + remove entrantes até desligar).'],
    alertainvasao:   ['alertaInvasao',     'Alerta de Invasão / Pico Anormal',    'Alerta os ADMs ao detectar movimentação anormal de mensagens em poucos segundos.'],
    antiexcesso:     ['antiExcesso',       'Anti-Excesso de Encaminhadas',        'Bloqueia envio repetido de mensagens encaminhadas.'],
    antidocumento:   ['antiDocumento',     'Anti-Documento & Vídeo Sem Permissão','Apaga documentos e vídeos enviados sem autorização por não-ADMs.'],
    antilink:        ['antiLink',          'Anti-Link (Exclusivo Não-ADMs)',      'Apaga links de membros comuns automaticamente — NUNCA se aplica a ADMs!'],
    antispam:        ['antiSpamNovato',    'Anti-Spam de Novos Membros',          'Monitora e bloqueia mensagens repetitivas de membros comuns.'],
    antipalavrao:    ['antiPalavrao',      'Anti-Palavrão / Palavras Proibidas',  'Detecta e apaga palavras proibidas (gerencie com !addpalavrao).'],
    antimencao:      ['antiMencaoExcesso', 'Anti-Menção Excessiva',               'Bloqueia quem marca muitas pessoas sem parar.'],
    antirepeticao:   ['antiRepeticao',     'Anti-Repetição (Apaga na Hora!)',     'Detecta e apaga na hora mensagens, fotos ou vídeos duplicados repetidamente.'],
    antigolpe:       ['antiGolpe',         'Anti-Golpe Automático',               'Identifica e remove padrões conhecidos de golpes no WhatsApp.'],
    antisus:         ['antiSus',           'Anti-Links Suspeitos (Phishing)',     'Alerta ADMs e apaga links suspeitos de roubo de dados.'],
    antistatus:      ['antiStatus',        'Anti-Menção de Status',               'Apaga automaticamente mensagens marcando o grupo em Status.'],
    antifantasma:    ['antiFantasma',      'Anti-Caracteres Fantasma/Invisíveis', 'Apaga mensagens cheias de caracteres invisíveis ou travas ocultas.'],
    blackalerta:     ['blackAlerta',       'Alerta de Correspondência Black List','Marca ADMs imediatamente se um número da Black List tentar entrar.'],
    nomealerta:      ['nomeAlerta',        'Nome Alerta (Símbolos Proibidos)',    'Marca ADMs e fecha o chat temporariamente se detectar símbolo da lista negra no nome!']
  };

  if (togglesV28[cmd]) {
    const [campo, tit, desc] = togglesV28[cmd];
    const a = (args[0] || '').toLowerCase();
    const novo = (a === 'on' || a === 'ligar') ? true : ((a === 'off' || a === 'desligar') ? false : !Boolean(cfg[campo]));
    setCfgV28(from, { [campo]: novo });
    if (cmd === 'bloquearentrada' && from.endsWith('@g.us')) {
      try { await sock.groupJoinApprovalMode(from, novo ? 'on' : 'off'); } catch {}
    }
    await sock.sendMessage(from, {
      text: decorarNatal(`🛡️ ${tit} · ${novo ? 'ATIVADO ✦' : 'DESATIVADO ✕'}`, `${desc}\n› Alterne com *!${cmd} on* ou *!${cmd} off*.`)
    }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = {
  handleSegurancaV28,
  processarSegurancaMensagemV28,
  processarEntradaSaidaV28,
  getCfgV28,
  setCfgV28,
  extrairMultiplosNumeros,
  getBlacklistGlobalEModulo,
  getWhitelistGlobalSet,
  adicionarWhitelistGlobal,
  removerWhitelistGlobal,
  removerDaBlacklistGlobalTotal,
  variantesNumeroBR,
  ALL_SEGURANCA_V28_COMMANDS
};
