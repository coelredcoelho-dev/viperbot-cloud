const fs = require('fs');
const path = require('path');
const os = require('os');
const { botState } = require('./botState');
const { decorarNatal } = require('./natal');

const DB_DIR = path.join(__dirname, '..', 'database');
const ALL_AUTOHEAL_V36_COMMANDS = ['saudebot', 'autoheal', 'diagnostico', 'limparram'];

const healStats = {
  iniciadoEm: Date.now(),
  errosCapturados: 0,
  bancosReparados: 0,
  limpezasRam: 0,
  autoReconexoes: 0,
  autoBadMacFixes: 0,
  ultimoErro: null,
  ultimasAcoes: []
};

function logHeal(msg) {
  const linha = `[${new Date().toLocaleTimeString('pt-BR')}] ${msg}`;
  healStats.ultimasAcoes.push(linha);
  if (healStats.ultimasAcoes.length > 20) healStats.ultimasAcoes.shift();
  console.log(`🛡️ [AUTO-HEAL] ${msg}`);
}

/**
 * 1. VERIFICA E REPARA AUTOMATICAMENTE BANCOS JSON CORROMPIDOS NO BOOT!
 */
function validarERepararBancosNoBoot() {
  if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });
  let reparados = 0;
  for (const fn of fs.readdirSync(DB_DIR).filter(f => f.endsWith('.json'))) {
    const full = path.join(DB_DIR, fn);
    try {
      const raw = fs.readFileSync(full, 'utf8');
      if (!raw || !raw.trim()) throw new Error('vazio');
      JSON.parse(raw);
    } catch {
      try {
        fs.copyFileSync(full, full + '.corrupt.bak');
      } catch {}
      fs.writeFileSync(full, '{}', 'utf8');
      reparados++;
      healStats.bancosReparados++;
      logHeal(`Banco corrompido reparado automaticamente: ${fn}`);
    }
  }
  return reparados;
}

/**
 * 2. LIMPEZA SEGURA DE ARQUIVOS TEMPORÁRIOS E MEMÓRIA RAM (EVITA OOM 512MB NO RENDER!)
 */
function limparArquivosTemporariosAntigos() {
  const tmpBase = os.tmpdir();
  const pastasAlvo = ['viper_media_v19', 'viper_sound_sticker', 'viper_v34_fx'];
  let removidos = 0;
  const limiteTs = Date.now() - 10 * 60 * 1000;
  for (const sub of pastasAlvo) {
    const dir = path.join(tmpBase, sub);
    if (!fs.existsSync(dir)) continue;
    for (const fn of fs.readdirSync(dir)) {
      const fp = path.join(dir, fn);
      try {
        const st = fs.statSync(fp);
        if (st.isFile() && st.mtimeMs < limiteTs) {
          fs.unlinkSync(fp);
          removidos++;
        }
      } catch {}
    }
  }
  if (removidos > 0) {
    healStats.limpezasRam++;
    logHeal(`Limpeza automática removeu ${removidos} arquivo(s) temporário(s).`);
  }
  return removidos;
}

/**
 * 3. WATCHDOG CONTÍNUO DE SAÚDE (RAM, DECRYPT CIPHERTEXT, SOCKET PRESO!)
 */
let ultimoDecryptCheck = 0;
let ultimoDecryptCount = 0;
let ultimoAutoBadMacTs = 0;

let _picosRamSeguidos = 0;

function iniciarWatchdogAutoCura({ limparBadMacFn, reconectarFn, limparCachesExtrasFn, reciclarLimpoFn } = {}) {
  setInterval(() => {
    const agora = Date.now();

    // A. Watchdog de RAM Blindado v65.2 (Render Free = 512 MB -> GC real em 335 MB + reciclagem limpa em 430 MB!)
    const rssMb = process.memoryUsage().rss / (1024 * 1024);
    if (rssMb > 335) {
      logHeal(`RAM alta detectada (${rssMb.toFixed(0)} MB) — rodando GC real e limpando caches!`);
      limparArquivosTemporariosAntigos();
      if (typeof limparCachesExtrasFn === 'function') {
        try { limparCachesExtrasFn(); } catch {}
      }
      if (typeof global.gc === 'function') {
        try { global.gc(); } catch {}
      }
      healStats.limpezasRam++;

      const rssAposGc = process.memoryUsage().rss / (1024 * 1024);
      if (process.env.RENDER && rssAposGc > 430) {
        _picosRamSeguidos += 1;
        if (_picosRamSeguidos >= 2 && typeof reciclarLimpoFn === 'function') {
          _picosRamSeguidos = 0;
          logHeal(`RAM crítica (${rssAposGc.toFixed(0)} MB / 512 MB) — acionando reciclagem limpa de 2s via Supervisor!`);
          reciclarLimpoFn('RAM preventiva > 430 MB').catch(() => {});
          return;
        }
      } else {
        _picosRamSeguidos = 0;
      }
    } else {
      _picosRamSeguidos = 0;
      if (agora % (10 * 60 * 1000) < 46000) {
        limparArquivosTemporariosAntigos();
      }
    }

    // B. Monitoramento passivo de Decrypt (v50): NUNCA apaga chaves Signal automaticamente em segundo plano!
    // O Baileys gerencia retries sozinho; limpeza manual fica disponível no Painel Web se necessário.
    const curErr = Number(botState.errosDecrypt || 0);
    if (ultimoDecryptCheck && (agora - ultimoDecryptCheck <= 150000)) {
      const delta = curErr - ultimoDecryptCount;
      const ultMsgMs = botState.ultimaMensagemEm ? new Date(botState.ultimaMensagemEm).getTime() : 0;
      const semMsgValidaHa = ultMsgMs ? (agora - ultMsgMs) : 0;
      if (delta >= 25 && botState.conectado && semMsgValidaHa > 5 * 60 * 1000 && (agora - ultimoAutoBadMacTs > 20 * 60 * 1000)) {
        ultimoAutoBadMacTs = agora;
        healStats.autoBadMacFixes++;
        logHeal(`Bot travado em ${delta} CIPHERTEXT sem mensagens válidas há ${Math.round(semMsgValidaHa / 60000)}min — limpando sender-keys e reconectando!`);
        if (typeof limparBadMacFn === 'function') limparBadMacFn().catch(() => {});
      }
    }
    ultimoDecryptCheck = agora;
    ultimoDecryptCount = curErr;

    // C. Watchdog de Socket Desconectado Preso
    if (!botState.conectado && botState.status === 'reconectando' && botState.ultimaConexaoEm) {
      const semConectarMs = agora - new Date(botState.ultimaConexaoEm).getTime();
      if (semConectarMs > 4 * 60 * 1000 && typeof reconectarFn === 'function') {
        healStats.autoReconexoes++;
        logHeal('Socket travado em reconexão >4min — forçando reconexão limpa!');
        reconectarFn().catch(() => {});
      }
    }
  }, 45 * 1000);
}

/**
 * 4. WRAPPER DE ISOLAMENTO DE ERROS (NUNCA DERRUBA O BOT E NUNCA MOSTRA ERRO FEIO DE JS NO CHAT!)
 */
function registrarErroSeguro(cmd, err) {
  healStats.errosCapturados++;
  const msg = String(err?.message || err || 'Erro interno').slice(0, 140);
  healStats.ultimoErro = `!${cmd}: ${msg}`;
  console.error(`🛡️ [AUTO-HEAL CAPTURED !${cmd}]:`, msg);
  return msg;
}

function getResumoSaude() {
  const rssMb = (process.memoryUsage().rss / (1024 * 1024)).toFixed(1);
  const heapMb = (process.memoryUsage().heapUsed / (1024 * 1024)).toFixed(1);
  const uptimeMin = Math.floor(process.uptime() / 60);
  return {
    status: Number(rssMb) < 380 ? 'SAUDÁVEL 🟢' : 'ATENÇÃO 🟡',
    rssMb,
    heapMb,
    uptimeMin,
    conectado: botState.conectado,
    errosDecrypt: botState.errosDecrypt || 0,
    ...healStats
  };
}

async function handleAutoHealV36(cmd, ctx) {
  const { sock, from, msg, sender } = ctx;
  if (!ALL_AUTOHEAL_V36_COMMANDS.includes(cmd)) return false;

  if (cmd === 'limparram' || cmd === 'autoheal') {
    const rem = limparArquivosTemporariosAntigos();
    const rep = validarERepararBancosNoBoot();
    const s = getResumoSaude();
    await sock.sendMessage(from, {
      text: decorarNatal(
        '🛡️ ViperGuard Auto-Cura Executada!',
        `✦ *Status:* ${s.status}\n` +
        `▸ *RAM em uso:* ${s.rssMb} MB (Heap: ${s.heapMb} MB)\n` +
        `▸ *Temp limpos:* ${rem}  │  *Bancos verificados/reparados:* ${rep}\n` +
        `▸ *Erros isolados com segurança:* ${s.errosCapturados}\n` +
        `▸ *Auto-curas BadMAC/Socket:* ${s.autoBadMacFixes} / ${s.autoReconexoes}`
      )
    }, { quoted: msg });
    return true;
  }

  const s = getResumoSaude();
  const acoesTxt = s.ultimasAcoes.slice(-4).join('\n') || 'Nenhuma anomalia detectada — operando 100% liso!';
  await sock.sendMessage(from, {
    text: decorarNatal(
      '🛡️ Diagnóstico & Saúde do Bot',
      `▸ *Estado Geral:* *${s.status}*\n` +
      `▸ *RAM:* ${s.rssMb} MB / 512 MB  │  *Online há:* ${s.uptimeMin} min\n` +
      `▸ *WhatsApp:* ${s.conectado ? 'Conectado 🟢' : 'Reconectando 🟡'}  │  *Decrypt Errs:* ${s.errosDecrypt}\n` +
      `▸ *Erros interceptados:* ${s.errosCapturados}  │  *Limpezas RAM:* ${s.limpezasRam}\n` +
      (s.ultimoErro ? `▸ *Último erro isolado:* \`${s.ultimoErro}\`\n` : '') +
      `\n📜 *Log ViperGuard:*\n${acoesTxt}\n› Rodar limpeza agora: *!autoheal*`
    )
  }, { quoted: msg });
  return true;
}

module.exports = {
  ALL_AUTOHEAL_V36_COMMANDS,
  validarERepararBancosNoBoot,
  limparArquivosTemporariosAntigos,
  iniciarWatchdogAutoCura,
  registrarErroSeguro,
  getResumoSaude,
  handleAutoHealV36
};
