const { loadDB, saveDB } = require('./db');
const { decorarNatal } = require('./natal');
const { verificarAdmin } = require('../modules/personalizar');
const { limparNumero } = require('./jidResolver');

const ALL_ANTIBAN_V29_COMMANDS = [
  'modoantiban', 'antiban', 'statusantiban', 'antispambot',
  'pausarbotglobal', 'retomarbotglobal', 'setlimitebot', 'setcooldowncmd'
];

const PERFIS_ANTIBAN = {
  seguro: {
    maxMsgsPorMinGlobal: 32,
    maxMsgsGrupo15s: 8,
    minDelayMs: 180,
    maxDelayMs: 360,
    cooldownUsuarioSegs: 1.0,
    cooldownAdmSegs: 0.4,
    maxCmdsUsuarioMin: 14,
    maxCmdsGrupoMin: 30,
    bloquearAutoDisparos: false,
    simularDigitando: false,
    pularReacoesEmCarga: true
  },
  extremo: {
    maxMsgsPorMinGlobal: 10,
    maxMsgsGrupo15s: 3,
    minDelayMs: 2000,
    maxDelayMs: 3400,
    cooldownUsuarioSegs: 6,
    cooldownAdmSegs: 4,
    maxCmdsUsuarioMin: 3,
    maxCmdsGrupoMin: 6,
    bloquearAutoDisparos: true,
    simularDigitando: true,
    pularReacoesEmCarga: true
  },
  normal: {
    maxMsgsPorMinGlobal: 26,
    maxMsgsGrupo15s: 7,
    minDelayMs: 650,
    maxDelayMs: 1200,
    cooldownUsuarioSegs: 1.5,
    cooldownAdmSegs: 1.2,
    maxCmdsUsuarioMin: 10,
    maxCmdsGrupoMin: 24,
    bloquearAutoDisparos: false,
    simularDigitando: false,
    pularReacoesEmCarga: false
  }
};

// Estado em memória (rápido e leve)
const enviosGlobaisTs = [];              // timestamps de envios reais nos últimos 60s
const enviosPorGrupoTs = new Map();      // groupJid -> timestamps nos últimos 15s
const filaEnvios = [];                   // fila FIFO serializada
let processandoFila = false;
let inicioTarefaAtualTs = 0;
let ultimoEnvioTs = 0;
let bloqueioGlobalAte = 0;               // resfriamento automático se estourar limite global!

// Rastreamento universal de flood de comandos (QUALQUER comando!)
const ultimoCmdUser = new Map();         // `${from}:${uNum}` -> { cmd, ts }
const cmdsUserMin = new Map();           // `${from}:${uNum}` -> number[] (últimos 60s)
const cmdsGrupoMin = new Map();          // from -> number[] (últimos 60s)
const userSilenciadoCmdAte = new Map();  // `${from}:${uNum}` -> { ate, avisado }
const grupoCooldownCmdAte = new Map();   // from -> { ate, avisado }
const avisoInvalidoCd = new Map();       // `${from}:${uNum}` -> ts

const statsAntiBan = {
  totalEnviados: 0,
  totalCmdsBloqueados: 0,
  totalReacoesPuladas: 0,
  totalFilaDescartada: 0,
  cooldownsAcionados: 0
};

function getAntiBanCfg() {
  const db = loadDB('antiban_cfg_v29', { modo: 'seguro', pausadoGlobalAte: 0, overrides: {} });
  const modo = PERFIS_ANTIBAN[db.modo] ? db.modo : 'seguro';
  return {
    db,
    modo,
    pausadoGlobalAte: Number(db.pausadoGlobalAte || 0),
    cfg: { ...PERFIS_ANTIBAN[modo], ...(db.overrides || {}) }
  };
}

function setAntiBanCfg(patch) {
  const db = loadDB('antiban_cfg_v29', { modo: 'seguro', pausadoGlobalAte: 0, overrides: {} });
  const novo = { ...db, ...patch };
  saveDB('antiban_cfg_v29', novo);
  return novo;
}

function randEntre(min, max) {
  return Math.floor(Math.random() * Math.max(1, max - min + 1)) + min;
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

function limparJanelaGlobal(agora) {
  while (enviosGlobaisTs.length && agora - enviosGlobaisTs[0] > 60000) {
    enviosGlobaisTs.shift();
  }
}

function getTaxaEnviosMinuto() {
  limparJanelaGlobal(Date.now());
  return enviosGlobaisTs.length;
}

function getResumoAntiBan() {
  const { modo, pausadoGlobalAte, cfg } = getAntiBanCfg();
  const agora = Date.now();
  const msgsMin = getTaxaEnviosMinuto();
  const pausado = pausadoGlobalAte > agora;
  const pctUso = Math.round((msgsMin / (cfg.maxMsgsPorMinGlobal || 18)) * 100);
  const risco = pausado
    ? 'PAUSADO (Proteção Total)'
    : pctUso >= 85 ? 'ALTO (Resfriando automaticamente)'
      : pctUso >= 55 ? 'MODERADO (Fila humanizada ativa)'
        : 'BAIXO (Conta 100% segura ✓)';

  return {
    modo,
    pausado,
    pausadoMinRestantes: pausado ? Math.ceil((pausadoGlobalAte - agora) / 60000) : 0,
    msgsMin,
    limiteMin: cfg.maxMsgsPorMinGlobal,
    filaAtual: filaEnvios.length,
    risco,
    ...statsAntiBan
  };
}

/**
 * Decide se disparos automáticos NÃO solicitados (Level Up, Kwami espontâneo, eventos aleatórios,
 * notícias auto, spawn Pokémon) podem rodar agora sem gerar suspeita de spam no WhatsApp!
 */
function permitirDisparoAutomatico(from = '') {
  const { pausadoGlobalAte, cfg } = getAntiBanCfg();
  const agora = Date.now();
  if (pausadoGlobalAte > agora || bloqueioGlobalAte > agora) return false;
  if (cfg.bloquearAutoDisparos) return false;
  if (filaEnvios.length >= 2) return false;
  if (getTaxaEnviosMinuto() >= Math.floor(cfg.maxMsgsPorMinGlobal * 0.6)) return false;
  if (from) {
    const gCd = grupoCooldownCmdAte.get(from);
    if (gCd && gCd.ate > agora) return false;
  }
  return true;
}

/**
 * Controla o aviso de "Comando não encontrado" para evitar spam por comandos falsos (!aaa, !bbb...)
 */
function podeResponderComandoInvalido(from, sender) {
  const k = `${from}:${limparNumero(sender)}`;
  const agora = Date.now();
  const ult = avisoInvalidoCd.get(k) || 0;
  if (agora - ult < 45000) return false;
  avisoInvalidoCd.set(k, agora);
  return true;
}

function ehProprioBot(sock, msg, sender) {
  if (msg?.key?.fromMe) return true;
  const botNum = limparNumero(sock?.user?.id || process.env.NUMERO || '');
  const sNum = limparNumero(sender);
  return Boolean(botNum && sNum && botNum === sNum);
}

/**
 * PORTÃO UNIVERSAL ANTI-FLOOD DE COMANDOS (v29)
 * Roda em 100% dos comandos ANTES de qualquer módulo — protege a conta do bot contra flood individual e coletivo!
 */
async function avaliarAntiFloodComandoUniversal(sock, from, msg, sender, cmd, ehGrupo) {
  const { pausadoGlobalAte, cfg } = getAntiBanCfg();
  const agora = Date.now();
  const sNum = limparNumero(sender);
  const ehDonoBot = ehProprioBot(sock, msg, sender);

  // Comandos de controle do próprio dono sempre passam!
  if (ehDonoBot && ALL_ANTIBAN_V29_COMMANDS.includes(cmd)) {
    return { permitir: true };
  }

  // 1. Bot em Pausa Global (ex: conta em resfriamento pós-restrição!)
  if (pausadoGlobalAte > agora) {
    statsAntiBan.totalCmdsBloqueados += 1;
    if (ehDonoBot) {
      const restMin = Math.ceil((pausadoGlobalAte - agora) / 60000);
      return {
        permitir: false,
        avisoUnico: decorarNatal('⏸️ Bot em Pausa Global', `⏳ Os envios estão pausados por mais *${restMin} min*.
› Para reativar agora mesmo, envie *!retomarbotglobal*!`)
      };
    }
    return { permitir: false, silencioso: true };
  }

  // 2. Circuito Global de Resfriamento (se a conta chegou perto do teto de spam)
  if (bloqueioGlobalAte > agora) {
    statsAntiBan.totalCmdsBloqueados += 1;
    return { permitir: false, silencioso: true };
  }

  // 3. Grupo inteiro em cooldown temporário por excesso coletivo de comandos
  const gCd = grupoCooldownCmdAte.get(from);
  if (gCd && gCd.ate > agora && !ehDonoBot) {
    statsAntiBan.totalCmdsBloqueados += 1;
    return { permitir: false, silencioso: true };
  }

  const uKey = `${from}:${sNum}`;

  // 4. Usuário em castigo de 5 min por floodar comandos
  const uSil = userSilenciadoCmdAte.get(uKey);
  if (uSil && uSil.ate > agora && !ehDonoBot) {
    statsAntiBan.totalCmdsBloqueados += 1;
    return { permitir: false, silencioso: true };
  } else if (uSil) {
    userSilenciadoCmdAte.delete(uKey);
  }

  const ehAdm = ehDonoBot || (ehGrupo ? await verificarAdmin(sock, from, sender, msg) : false);

  // 5. Bloqueia MESMO comando repetido em menos de 15s (ex: !menu !menu, !play !play) — silencioso!
  const prev = ultimoCmdUser.get(uKey);
  if (prev && !ehDonoBot) {
    const diffMs = agora - prev.ts;
    if (prev.cmd === cmd && diffMs < 2000) {
      statsAntiBan.totalCmdsBloqueados += 1;
      return { permitir: false, silencioso: true };
    }
    // 6. Cooldown mínimo entre QUALQUER comando (4s membro / 2.5s ADM) — silencioso!
    const minIntervalMs = (ehAdm ? cfg.cooldownAdmSegs : cfg.cooldownUsuarioSegs) * 1000;
    if (diffMs < minIntervalMs) {
      statsAntiBan.totalCmdsBloqueados += 1;
      return { permitir: false, silencioso: true };
    }
  }
  ultimoCmdUser.set(uKey, { cmd, ts: agora });

  // 7. Limite de comandos por minuto por usuário (membros comuns: max 4/min -> silêncio 5 min!)
  if (!ehAdm) {
    let arrU = cmdsUserMin.get(uKey) || [];
    arrU.push(agora);
    arrU = arrU.filter(t => agora - t <= 60000);
    cmdsUserMin.set(uKey, arrU);

    if (arrU.length > cfg.maxCmdsUsuarioMin) {
      cmdsUserMin.delete(uKey);
      userSilenciadoCmdAte.set(uKey, { ate: agora + 5 * 60 * 1000, avisado: true });
      statsAntiBan.totalCmdsBloqueados += 1;
      statsAntiBan.cooldownsAcionados += 1;
      return {
        permitir: false,
        avisoUnico: decorarNatal(
          '🛡️ Anti-Flood de Comandos',
          `⏳ Você enviou comandos rápido demais (máximo *${cfg.maxCmdsUsuarioMin} por minuto*).\n` +
          `▸ Para proteger a conta do bot contra bloqueio de spam do WhatsApp, seus comandos ficam pausados por *5 minutos*.`
        )
      };
    }
  }

  // 8. Limite COLETIVO do grupo inteiro (evita 10 pessoas floodando juntas derrubarem a conta do bot!)
  if (ehGrupo && !ehDonoBot) {
    let arrG = cmdsGrupoMin.get(from) || [];
    arrG.push(agora);
    arrG = arrG.filter(t => agora - t <= 60000);
    cmdsGrupoMin.set(from, arrG);

    if (arrG.length > cfg.maxCmdsGrupoMin) {
      cmdsGrupoMin.delete(from);
      grupoCooldownCmdAte.set(from, { ate: agora + 90 * 1000, avisado: true });
      statsAntiBan.totalCmdsBloqueados += 1;
      statsAntiBan.cooldownsAcionados += 1;
      return {
        permitir: false,
        avisoUnico: decorarNatal(
          '🛡️ Pausa Anti-Spam do Grupo (90s)',
          `⚠️ Muitos comandos foram enviados ao mesmo tempo neste grupo (*+${cfg.maxCmdsGrupoMin}/min*).\n` +
          `▸ Pausa automática de *90 segundos* ativada para evitar restrição de spam no WhatsApp do bot!`
        )
      };
    }
  }

  return { permitir: true };
}

/**
 * FILA GLOBAL HUMANIZADA DE ENVIOS (Anti-Spam / Anti-Restrição WhatsApp)
 * Garante ritmo natural com jitter aleatório, limite por minuto, limite por grupo e presença "digitando..."!
 */
function comTimeout(promise, ms, label = 'timeout') {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(label)), ms);
    Promise.resolve(promise).then(
      val => { clearTimeout(t); resolve(val); },
      err => { clearTimeout(t); reject(err); }
    );
  });
}

function resetarFilaAoReconectar() {
  bloqueioGlobalAte = 0;
  if (filaEnvios.length > 6) {
    while (filaEnvios.length > 6) {
      const descartada = filaEnvios.shift();
      try { descartada?.resolve(null); } catch {}
    }
  }
  if (processandoFila && inicioTarefaAtualTs && Date.now() - inicioTarefaAtualTs > 20000) {
    processandoFila = false;
    inicioTarefaAtualTs = 0;
  }
}

function liberarUsuarioAntiBan(from, jidOrNum = '') {
  const num = limparNumero(jidOrNum);
  if (!num) {
    for (const k of [...userSilenciadoCmdAte.keys()]) if (k.startsWith(`${from}:`)) userSilenciadoCmdAte.delete(k);
    for (const k of [...ultimoCmdUser.keys()]) if (k.startsWith(`${from}:`)) ultimoCmdUser.delete(k);
    for (const k of [...cmdsUserMin.keys()]) if (k.startsWith(`${from}:`)) cmdsUserMin.delete(k);
    grupoCooldownCmdAte.delete(from);
    cmdsGrupoMin.delete(from);
    bloqueioGlobalAte = 0;
    return;
  }
  const uKey = `${from}:${num}`;
  userSilenciadoCmdAte.delete(uKey);
  ultimoCmdUser.delete(uKey);
  cmdsUserMin.delete(uKey);
  avisoInvalidoCd.delete(uKey);
}

// Watchdog anti-travamento da fila: se uma tarefa travar >30s por queda de rede, destrava a fila sozinho!
setInterval(() => {
  if (processandoFila && inicioTarefaAtualTs && Date.now() - inicioTarefaAtualTs > 30000) {
    console.log('⚠️ [WATCHDOG FILA] Fila de envios travada >30s detectada — destravando automaticamente!');
    processandoFila = false;
    inicioTarefaAtualTs = 0;
  }
}, 15000);

async function drenarFilaEnvios(sockRef) {
  if (processandoFila) {
    // Se travou há mais de 30s, força destrave imediato!
    if (inicioTarefaAtualTs && Date.now() - inicioTarefaAtualTs > 30000) {
      processandoFila = false;
    } else {
      return;
    }
  }
  processandoFila = true;

  try {
    while (filaEnvios.length > 0) {
      const tarefa = filaEnvios.shift();
      inicioTarefaAtualTs = Date.now();
      const { cfg } = getAntiBanCfg();
      const agora = Date.now();
      limparJanelaGlobal(agora);

      if (enviosGlobaisTs.length >= cfg.maxMsgsPorMinGlobal) {
        const maisAntiga = enviosGlobaisTs[0] || agora;
        const esperaMs = Math.max(2000, Math.min(12000, 61000 - (agora - maisAntiga)));
        console.log(`🛡️ [ANTI-BAN] Teto de ${cfg.maxMsgsPorMinGlobal} msgs/min atingido. Resfriando ${Math.round(esperaMs / 1000)}s...`);
        await sleep(esperaMs);
      }

      if (tarefa.jid && tarefa.jid.endsWith('@g.us') && !tarefa.ehDelete) {
        let gArr = enviosPorGrupoTs.get(tarefa.jid) || [];
        const now2 = Date.now();
        gArr = gArr.filter(t => now2 - t <= 15000);
        if (gArr.length >= cfg.maxMsgsGrupo15s) {
          await sleep(randEntre(2200, 3400));
        }
        gArr.push(Date.now());
        enviosPorGrupoTs.set(tarefa.jid, gArr);
      }

      const delayAlvo = tarefa.ehDelete
        ? randEntre(650, 950)
        : tarefa.ehSticker
          ? randEntre(45, 95)
          : tarefa.ehMidiaPesada
            ? randEntre(Math.max(900, cfg.minDelayMs), Math.max(1600, cfg.maxDelayMs))
            : randEntre(cfg.minDelayMs, cfg.maxDelayMs);

      const passado = Date.now() - ultimoEnvioTs;
      if (passado < delayAlvo) {
        await sleep(delayAlvo - passado);
      }

      // Simula "digitando..." com timeout de 3s para NUNCA travar a fila!
      if (cfg.simularDigitando && !tarefa.ehDelete && !tarefa.ehReacao && tarefa.jid && sockRef?.sendPresenceUpdate) {
        try {
          await comTimeout(sockRef.sendPresenceUpdate('composing', tarefa.jid), 2500, 'presence_timeout');
          await sleep(randEntre(320, 620));
          await comTimeout(sockRef.sendPresenceUpdate('paused', tarefa.jid), 2000, 'presence_timeout');
        } catch {}
      }

      try {
        const res = await comTimeout(tarefa.execFn(), 22000, 'send_timeout');
        ultimoEnvioTs = Date.now();
        if (!tarefa.ehReacao) {
          enviosGlobaisTs.push(ultimoEnvioTs);
          statsAntiBan.totalEnviados += 1;
        }
        tarefa.resolve(res);
      } catch (err) {
        ultimoEnvioTs = Date.now();
        tarefa.reject(err);
      }
    }
  } finally {
    processandoFila = false;
    inicioTarefaAtualTs = 0;
  }
}

function enfileirarEnvioSeguro(sockRef, jid, payload, execFn) {
  const { cfg } = getAntiBanCfg();
  const ehReacao = Boolean(payload && typeof payload === 'object' && payload.react);
  const ehDelete = Boolean(payload && typeof payload === 'object' && payload.delete);
  const ehSticker = Boolean(payload && typeof payload === 'object' && payload.sticker);
  const ehMidiaPesada = Boolean(payload && typeof payload === 'object' && (payload.video || payload.audio || payload.document));

  // Reações: pula automaticamente se houver fila ou carga alta (economiza requisições pro WhatsApp!)
  if (ehReacao) {
    if (cfg.pularReacoesEmCarga && (filaEnvios.length >= 2 || getTaxaEnviosMinuto() >= Math.floor(cfg.maxMsgsPorMinGlobal * 0.5))) {
      statsAntiBan.totalReacoesPuladas += 1;
      return Promise.resolve(null);
    }
    return execFn().catch(() => null);
  }

  // Proteção contra cascata: se a fila já tiver 14 mensagens acumuladas, descarta excesso com segurança!
  if (filaEnvios.length >= 14 && !ehDelete) {
    statsAntiBan.totalFilaDescartada += 1;
    bloqueioGlobalAte = Date.now() + 20 * 1000;
    console.log('🛡️ [ANTI-BAN] Fila lotada (14+). Ativando resfriamento de 20s para proteger a conta!');
    return Promise.resolve(null);
  }

  return new Promise((resolve, reject) => {
    filaEnvios.push({ jid, ehReacao, ehDelete, ehSticker, ehMidiaPesada, execFn, resolve, reject });
    drenarFilaEnvios(sockRef).catch(() => {});
  });
}

// ==================== COMANDOS DE CONTROLE (!modoantiban / !pausarbotglobal / !retomarbotglobal) ====================
async function handleAntiBanV29(cmd, ctx) {
  const { sock, from, msg, sender, args } = ctx;
  if (!ALL_ANTIBAN_V29_COMMANDS.includes(cmd)) return false;

  const ehDono = ehProprioBot(sock, msg, sender);
  const ehAdm = ehDono || (from.endsWith('@g.us') ? await verificarAdmin(sock, from, sender, msg) : false);

  if (!ehAdm) {
    await sock.sendMessage(from, { text: decorarNatal('🔒 Acesso Restrito', '◈ Apenas o dono do bot ou ADMs podem configurar o Escudo Anti-Ban!') }, { quoted: msg });
    return true;
  }

  if (cmd === 'statusantiban' || cmd === 'antiban' || (cmd === 'modoantiban' && (!args[0] || args[0].toLowerCase() === 'status'))) {
    const r = getResumoAntiBan();
    const corpo =
      `🛡️ *Modo Atual:* \`${r.modo.toUpperCase()}\`\n` +
      `📊 *Envios no último minuto:* *${r.msgsMin} / ${r.limiteMin}*\n` +
      `📦 *Fila atual:* ${r.filaAtual}  │  *Risco de Spam:* *${r.risco}*\n` +
      `🚫 *Comandos barrados por anti-flood:* ${r.totalCmdsBloqueados}\n` +
      `⏳ *Pausas de proteção acionadas:* ${r.cooldownsAcionados}\n\n` +
      `▸ *!modoantiban seguro* — Padrão equilibrado (18 msgs/min, 4s entre cmds)\n` +
      `▸ *!modoantiban extremo* — Ideal pós-restrição! (10 msgs/min, 6s entre cmds, pausa automáticos)\n` +
      `▸ *!modoantiban normal* — Mais ágil (26 msgs/min, 2.5s entre cmds)\n` +
      `▸ *!pausarbotglobal 60* / *!retomarbotglobal* — Pausa/retoma o bot inteiro`;
    await sock.sendMessage(from, { text: decorarNatal('🛡️ Escudo Anti-Ban & Anti-Spam', corpo) }, { quoted: msg });
    return true;
  }

  if (cmd === 'modoantiban' || cmd === 'antispambot') {
    const escolha = (args[0] || '').toLowerCase();
    if (!PERFIS_ANTIBAN[escolha]) {
      await sock.sendMessage(from, { text: decorarNatal('Modo Anti-Ban', 'Escolha: *!modoantiban seguro* · *!modoantiban extremo* · *!modoantiban normal*') }, { quoted: msg });
      return true;
    }
    setAntiBanCfg({ modo: escolha, overrides: {} });
    const p = PERFIS_ANTIBAN[escolha];
    await sock.sendMessage(from, {
      text: decorarNatal(
        `🛡️ Modo Anti-Ban · ${escolha.toUpperCase()}`,
        `✦ Perfil *${escolha}* ativado em toda a conta!\n` +
        `▸ Limite global: *${p.maxMsgsPorMinGlobal} msgs/min* · Delay humanizado: *${(p.minDelayMs/1000).toFixed(1)}s–${(p.maxDelayMs/1000).toFixed(1)}s*\n` +
        `▸ Cooldown comandos: *${p.cooldownUsuarioSegs}s* · Máx. usuário: *${p.maxCmdsUsuarioMin}/min* · Máx. grupo: *${p.maxCmdsGrupoMin}/min*\n` +
        `▸ Disparos automáticos: *${p.bloquearAutoDisparos ? 'PAUSADOS (Máxima proteção!)' : 'Controlados com limite'}*`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'pausarbotglobal' || cmd === 'retomarbotglobal') {
    if (!ehDono) {
      await sock.sendMessage(from, { text: decorarNatal('Acesso Exclusivo', '◈ Apenas o número principal do bot pode pausar/retomar globalmente!') }, { quoted: msg });
      return true;
    }
    if (cmd === 'retomarbotglobal') {
      setAntiBanCfg({ pausadoGlobalAte: 0 });
      bloqueioGlobalAte = 0;
      await sock.sendMessage(from, { text: decorarNatal('▶️ Bot Retomado Globalmente!', '✦ Envios reativados com o Escudo Anti-Ban ligado!') }, { quoted: msg });
      return true;
    }
    const mins = Math.max(1, Math.min(1440, parseInt(args[0], 10) || 60));
    setAntiBanCfg({ pausadoGlobalAte: Date.now() + mins * 60 * 1000 });
    await sock.sendMessage(from, { text: decorarNatal('⏸️ Bot Pausado Globalmente', `🛡️ Todos os envios foram pausados por *${mins} minuto(s)* para resfriamento da conta!\n› Retome antes quando quiser com *!retomarbotglobal*.`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setlimitebot' || cmd === 'setcooldowncmd') {
    const val = parseInt(args[0], 10);
    if (isNaN(val) || val < 2 || val > 40) {
      await sock.sendMessage(from, { text: decorarNatal('Ajuste Anti-Ban', `Informe um número válido!\n› Ex: *!setlimitebot 15* (msgs/min) ou *!setcooldowncmd 5* (segundos entre comandos)`) }, { quoted: msg });
      return true;
    }
    const { db } = getAntiBanCfg();
    const overrides = { ...(db.overrides || {}) };
    if (cmd === 'setlimitebot') overrides.maxMsgsPorMinGlobal = Math.min(30, Math.max(6, val));
    else overrides.cooldownUsuarioSegs = Math.min(30, Math.max(2, val));
    setAntiBanCfg({ overrides });
    await sock.sendMessage(from, { text: decorarNatal('🛡️ Ajuste Anti-Ban Salvo!', `✦ Novo valor configurado com sucesso! Veja tudo em *!statusantiban*.`) }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = {
  ALL_ANTIBAN_V29_COMMANDS,
  getAntiBanCfg,
  setAntiBanCfg,
  getResumoAntiBan,
  permitirDisparoAutomatico,
  podeResponderComandoInvalido,
  avaliarAntiFloodComandoUniversal,
  enfileirarEnvioSeguro,
  handleAntiBanV29,
  resetarFilaAoReconectar,
  liberarUsuarioAntiBan
};
