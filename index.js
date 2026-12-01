// ==============================================================================
// PROTEÇÃO ANTI-CRASH 24h (Impede que Connection Closed / 500 / sendRetryRequest derrubem o bot!)
// ==============================================================================
process.on('unhandledRejection', (reason) => {
  const msg = String(reason?.message || reason || '');
  if (/Connection Closed|Timed Out|Stream Errored|ECONNRESET|socket hang up|500|428|408/i.test(msg)) {
    console.log('◈ [ANTI-CRASH] Queda temporária de rede ignorada com segurança:', msg.slice(0, 90));
    return;
  }
  console.error('⚠️ [ANTI-CRASH unhandledRejection]:', msg.slice(0, 180));
});

process.on('uncaughtException', (err) => {
  const msg = String(err?.message || err || '');
  if (/Connection Closed|Timed Out|Stream Errored|ECONNRESET|socket hang up|500|428|408/i.test(msg)) {
    console.log('◈ [ANTI-CRASH] Exceção de rede absorvida (reconexão automática ativa):', msg.slice(0, 90));
    return;
  }
  console.error('⚠️ [ANTI-CRASH uncaughtException]:', msg.slice(0, 180));
});

const {
  default: makeWASocket,
  useMultiFileAuthState,
  makeCacheableSignalKeyStore,
  DisconnectReason,
  Browsers,
  fetchLatestBaileysVersion
} = require('@whiskeysockets/baileys');
const pino = require('pino');
const readline = require('readline');

const { iniciarApi } = require('./api/server');
const { botState } = require('./utils/botState');
const {
  restaurarNuvemSeAtivo,
  sincronizarAuthParaNuvem,
  backupCompletoNuvem,
  iniciarRotinaCloud24h
} = require('./utils/cloudStorage');
const { ensureSoundStickerEncoderPatch } = require('./utils/soundSticker');
const { loadDB } = require('./utils/db');
const { getGroupSettings } = require('./utils/groupConfig');
const { decorarNatal, setCurrentChat } = require('./utils/natal');
const { descreverComando } = require('./utils/descriptions');
const { sugerirComandosParecidos, getEmojiReacao } = require('./utils/commandMatcher');
const { enviarInterativo, botaoRapido } = require('./utils/interactive');

const { handleMenus, MENU_COMMANDS, CATEGORIAS } = require('./modules/menus');
const { handleAjuda, AJUDA_COMMANDS } = require('./modules/ajuda');
const { handlePersonalizar, ALL_PERSONALIZAR_COMMANDS } = require('./modules/personalizar');
const { handleAutomaticos, processarAutomaticosMensagem, processarEntradaSaidaGrupo, ALL_AUTOMATICOS_COMMANDS } = require('./modules/automaticos');
const { handleIdentidade, detectarGatilhoKwamiOuTransformacao, enviarFalaKwamiAuto, ALL_IDENTIDADE_COMMANDS } = require('./modules/identidadeMiraculous');
const { handleAssistenteIA, detectarPerguntaComandoNatural, ALL_IA_COMMANDS } = require('./modules/assistenteIA');
const { handleStatusGrupo, ALL_STATUS_VIDEO_COMMANDS } = require('./modules/statusGrupo');
const { handleSimuladores, ALL_SIMULADORES_COMMANDS } = require('./modules/simuladores');
const { handleEventoAkuma, processarEventoAkumaMensagem, ALL_EVENTOAKUMA_COMMANDS } = require('./modules/eventoAkuma');
const { handleMiraculousInterativo, ALL_PODERES_MIRA_COMMANDS } = require('./modules/miraculousInterativo');
const { handleComandosRecentes, ALL_RECENTES_COMMANDS } = require('./modules/comandosRecentes');
const { handleUnificados, ALL_UNIFICADOS_COMMANDS } = require('./modules/unificados');
const { handleEfeitos, ALL_EFEITOS_COMMANDS } = require('./modules/efeitos');
const { handleEntretenimento, verificarRespostaAtiva, ALL_ENTRETENIMENTO_COMMANDS } = require('./modules/entretenimento');
const { handleNatalEspecial, ALL_NATAL_COMMANDS } = require('./modules/natalEspecial');
const { handleMiraculous, ALL_MIRACULOUS_COMMANDS } = require('./modules/miraculous');
const { handleKwami, ALL_KWAMI_COMMANDS } = require('./modules/kwami');
const { handleGolds, ALL_GOLDS_COMMANDS } = require('./modules/golds');
const { handleRPG, ALL_RPG_COMMANDS } = require('./modules/rpg');
const { handleEnigmas, ALL_ENIGMAS_COMMANDS } = require('./modules/enigmas');
const { handleCidadeDorme, ALL_CIDADEDORME_COMMANDS } = require('./modules/cidadeDorme');
const { handleMusica, ALL_MUSICA_COMMANDS } = require('./modules/musica');
const { handlePets, ALL_PETS_COMMANDS } = require('./modules/pets');
const { handleJogos, ALL_JOGOS_COMMANDS } = require('./modules/jogos');
const { handleDownloads, ALL_DOWNLOAD_COMMANDS } = require('./modules/downloads');
const { registrarAtividadeMensagem, handleLevelAndUtils, ALL_LEVEL_UTIL_COMMANDS } = require('./modules/levelSystem');
const { handleSocial, ALL_SOCIAL_COMMANDS } = require('./modules/social');
const { handleCombate, ALL_COMBATE_COMMANDS } = require('./modules/combate');
const { handleEscola, ALL_ESCOLA_COMMANDS } = require('./modules/escola');
const { handleGeek, ALL_GEEK_COMMANDS } = require('./modules/geek');
const { handleArtes, ALL_ARTES_COMMANDS } = require('./modules/artes');
const { handleGrupos, ALL_GRUPOS_COMMANDS } = require('./modules/grupos');
const { handleAleatorios, ALL_ALEATORIOS_COMMANDS } = require('./modules/aleatorios');
const { handleExpansao, ALL_EXP_COMMANDS } = require('./modules/expansao');
const { handleExpansaoV8, V8_ALL_CMDS } = require('./modules/expansaoV8');
const { handleExpansaoV16, V16_ALL_CMDS } = require('./modules/expansaoV16');
const { handlePerfilCustom, ALL_PERFIL_CUSTOM_COMMANDS } = require('./modules/perfilCustom');
const { handleJogosV19, verificarRespostaJogosV19, ALL_JOGOS_V19_COMMANDS } = require('./modules/jogosV19');
const { handleMiraculousV19, processarEventosV19, ALL_MIRA_V19_COMMANDS } = require('./modules/miraculousV19');
const { handleExpansaoV19, V19_ALL_CMDS } = require('./modules/expansaoV19');
const { handleYangHouseV20, ALL_YANGV20_COMMANDS } = require('./modules/yangHouseV20');
const { handleRedesSociaisRP, processarIARedesAuto, ALL_REDES_COMMANDS } = require('./modules/redesSociaisRP');
const { handleIASupremaV20, ALL_IASUPREMA_COMMANDS } = require('./modules/iaSupremaV20');
const { handleRpgExtraV20, ALL_RPGEXTRA_COMMANDS } = require('./modules/rpgExtraV20');

// Lista limpa de comandos principais priorizados para sugestão quando o usuário digita errado
const COMANDOS_PARA_SUGESTAO = [...new Set([
  ...MENU_COMMANDS, ...AJUDA_COMMANDS, ...ALL_UNIFICADOS_COMMANDS,
  ...ALL_IA_COMMANDS, ...ALL_EVENTOAKUMA_COMMANDS, ...ALL_PODERES_MIRA_COMMANDS, ...ALL_RECENTES_COMMANDS, ...ALL_STATUS_VIDEO_COMMANDS, ...ALL_SIMULADORES_COMMANDS, ...ALL_PERSONALIZAR_COMMANDS, ...ALL_AUTOMATICOS_COMMANDS, ...ALL_IDENTIDADE_COMMANDS,
  ...CATEGORIAS.flatMap(c => c.lista),
  ...ALL_EFEITOS_COMMANDS, ...ALL_ENTRETENIMENTO_COMMANDS, ...ALL_DOWNLOAD_COMMANDS,
  ...ALL_GOLDS_COMMANDS, ...ALL_MIRACULOUS_COMMANDS, ...ALL_KWAMI_COMMANDS,
  ...ALL_NATAL_COMMANDS, ...ALL_RPG_COMMANDS, ...ALL_ENIGMAS_COMMANDS,
  ...ALL_CIDADEDORME_COMMANDS, ...ALL_MUSICA_COMMANDS, ...ALL_PETS_COMMANDS,
  ...ALL_JOGOS_COMMANDS, ...ALL_LEVEL_UTIL_COMMANDS, ...ALL_SOCIAL_COMMANDS,
  ...ALL_COMBATE_COMMANDS, ...ALL_ESCOLA_COMMANDS, ...ALL_GEEK_COMMANDS,
  ...ALL_ARTES_COMMANDS, ...ALL_GRUPOS_COMMANDS, ...ALL_ALEATORIOS_COMMANDS,
  ...ALL_EXP_COMMANDS, ...V8_ALL_CMDS, ...V16_ALL_CMDS,
  ...ALL_PERFIL_CUSTOM_COMMANDS, ...ALL_JOGOS_V19_COMMANDS, ...ALL_MIRA_V19_COMMANDS, ...V19_ALL_CMDS,
  ...ALL_YANGV20_COMMANDS, ...ALL_REDES_COMMANDS, ...ALL_IASUPREMA_COMMANDS, ...ALL_RPGEXTRA_COMMANDS
])];

const DISPATCH_UNIFICADOS = {
  aleatorios: handleAleatorios,
  expansaoV8: handleExpansaoV8,
  golds: handleGolds,
  pets: handlePets,
  miraculous: handleMiraculous,
  kwami: handleKwami,
  efeitos: handleEfeitos,
  cidadeDorme: handleCidadeDorme,
  escola: handleEscola,
  musica: handleMusica,
  combate: handleCombate
};

const botSentIds = new Set();
const msgCache = new Map();

function registrarMensagemBot(id, messageObj) {
  if (!id) return;
  botSentIds.add(id);
  if (messageObj) msgCache.set(id, messageObj);
  if (botSentIds.size > 500) botSentIds.delete(botSentIds.values().next().value);
  if (msgCache.size > 300) msgCache.delete(msgCache.keys().next().value);
}

function perguntar(texto) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(resolve => {
    rl.question(texto, resposta => {
      rl.close();
      resolve(resposta);
    });
  });
}

function desembrulharMensagem(raw) {
  let m = raw;
  if (!m) return null;
  if (m.ephemeralMessage?.message) m = m.ephemeralMessage.message;
  if (m.viewOnceMessage?.message) m = m.viewOnceMessage.message;
  if (m.viewOnceMessageV2?.message) m = m.viewOnceMessageV2.message;
  if (m.documentWithCaptionMessage?.message) m = m.documentWithCaptionMessage.message;
  return m;
}

function extrairTexto(msg) {
  const m = desembrulharMensagem(msg.message);
  if (!m) return '';

  if (m.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson) {
    try {
      const parsed = JSON.parse(m.interactiveResponseMessage.nativeFlowResponseMessage.paramsJson);
      if (parsed?.id) return String(parsed.id);
    } catch {}
  }

  if (m.templateButtonReplyMessage?.selectedId) return m.templateButtonReplyMessage.selectedId;
  if (m.buttonsResponseMessage?.selectedButtonId) return m.buttonsResponseMessage.selectedButtonId;
  if (m.listResponseMessage?.singleSelectReply?.selectedRowId) return m.listResponseMessage.singleSelectReply.selectedRowId;

  return (
    m.conversation ||
    m.extendedTextMessage?.text ||
    m.imageMessage?.caption ||
    m.videoMessage?.caption ||
    ''
  );
}

let numeroSalvoNaExecucao = process.env.NUMERO || '';
let reconectando = false;
let sockAtual = null;
let tentativasReconexao = 0;

async function iniciarBot() {
  reconectando = false;
  // Limpa listeners do socket antigo para evitar conflito de sessão e retries fantasmas
  if (sockAtual) {
    try { sockAtual.ev.removeAllListeners(); } catch {}
    try { sockAtual.ws?.close(); } catch {}
    sockAtual = null;
  }
  const logger = pino({ level: 'silent' });
  const { state, saveCreds } = await useMultiFileAuthState('./auth_info');

  let version;
  try {
    const v = await fetchLatestBaileysVersion();
    version = v.version;
  } catch {
    version = undefined;
  }

  const authConfig = {
    creds: state.creds,
    keys: typeof makeCacheableSignalKeyStore === 'function'
      ? makeCacheableSignalKeyStore(state.keys, logger)
      : state.keys
  };

  const sock = makeWASocket({
    ...(version ? { version } : {}),
    auth: authConfig,
    logger,
    printQRInTerminal: false,
    browser: Browsers.ubuntu('Chrome'),
    syncFullHistory: false,
    markOnlineOnConnect: true,
    keepAliveIntervalMs: 25000,
    connectTimeoutMs: 60000,
    retryRequestDelayMs: 1500,
    getMessage: async (key) => msgCache.get(key?.id) || undefined
  });

  sockAtual = sock;
  const originalSendMessage = sock.sendMessage.bind(sock);
  sock.sendMessage = async (...args) => {
    const res = await originalSendMessage(...args);
    if (res?.key?.id) registrarMensagemBot(res.key.id, res.message);
    return res;
  };

  const originalRelayMessage = sock.relayMessage.bind(sock);
  sock.relayMessage = async (jid, message, opts = {}) => {
    if (opts?.messageId) registrarMensagemBot(opts.messageId, message);
    const id = await originalRelayMessage(jid, message, opts);
    if (id) registrarMensagemBot(id, message);
    return id;
  };

  const ehAmbienteNuvem = !process.stdin.isTTY || Boolean(process.env.RENDER || process.env.KOYEB || process.env.RAILWAY_ENVIRONMENT || process.env.CLOUD === '1');

  const gerarCodigoPareamento = async (numeroRaw) => {
    const numeroLimpo = String(numeroRaw || '').replace(/\D/g, '');
    if (numeroLimpo.length < 10) throw new Error('Número inválido! Use DDI + DDD + número (ex: 5521999999999).');
    numeroSalvoNaExecucao = numeroLimpo;
    botState.status = 'pareando';
    botState.numeroPareamento = numeroLimpo;
    const codigo = await sock.requestPairingCode(numeroLimpo);
    const formatado = codigo?.match(/.{1,4}/g)?.join('-') || codigo;
    botState.codigoPareamento = formatado;
    console.log('\n✦====================================================✦');
    console.log(`  SEU CÓDIGO DE PAREAMENTO:  ${formatado}`);
    console.log('  WhatsApp > Aparelhos conectados > Conectar aparelho');
    console.log('  > Conectar com número de telefone > Digite o código!');
    console.log('✦====================================================✦\n');
    return formatado;
  };

  botState.solicitarPareamentoFn = gerarCodigoPareamento;

  if (!sock.authState.creds.registered) {
    botState.conectado = false;
    if (!numeroSalvoNaExecucao && !ehAmbienteNuvem) {
      console.log('\n╭🐍━━◈━━∞━━◈━━🎸╮');
      console.log('  ViperBot · Conexão por Código de Pareamento');
      console.log('  Digite seu número com DDI + DDD (SÓ NÚMEROS)');
      console.log('  Exemplo Brasil (RJ): 5521999999999');
      console.log('╰🐍━━◈━━∞━━◈━━🎸╯');
      numeroSalvoNaExecucao = await perguntar('› Seu número do WhatsApp: ');
    }

    if (numeroSalvoNaExecucao) {
      setTimeout(() => {
        gerarCodigoPareamento(numeroSalvoNaExecucao).catch((err) => {
          botState.ultimaErroPareamento = err?.message || String(err);
          console.error('✕ Erro ao gerar código:', err?.message || err);
        });
      }, 3000);
    } else {
      botState.status = 'aguardando_numero';
      console.log('🌐 [CLOUD] Abra o link do Painel Web no navegador para digitar seu número e gerar o código de pareamento!');
    }
  }

  sock.ev.on('creds.update', async () => {
    await saveCreds();
    sincronizarAuthParaNuvem(false).catch(() => {});
  });

  // Evento de entrada / saída para Automáticos (Boas-vindas & Despedida)
  sock.ev.on('group-participants.update', async (update) => {
    try {
      await processarEntradaSaidaGrupo(sock, update);
    } catch (e) {
      console.error('Erro em group-participants.update:', e.message);
    }
  });

  sock.ev.on('connection.update', ({ connection, lastDisconnect }) => {
    if (connection === 'close') {
      botState.conectado = false;
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const reconectar = statusCode !== DisconnectReason.loggedOut;
      botState.status = reconectar ? 'reconectando' : 'desconectado';
      tentativasReconexao += 1;
      const esperaMs = Math.min(30000, 3000 * Math.min(tentativasReconexao, 5));
      console.log(`◈ Conexão fechada (${statusCode || '?'}). ${reconectar ? `Reconectando em ${Math.round(esperaMs / 1000)}s...` : 'Sessão encerrada.'}`);
      if (reconectar && !reconectando) {
        reconectando = true;
        setTimeout(iniciarBot, esperaMs);
      }
    } else if (connection === 'open') {
      tentativasReconexao = 0;
      botState.conectado = true;
      botState.status = 'conectado';
      botState.codigoPareamento = '';
      botState.ultimaConexaoEm = new Date().toISOString();
      botState.numeroConectado = (sock.user?.id || '').split(':')[0].split('@')[0];
      sincronizarAuthParaNuvem(true).catch(() => {});
      console.log('\n╭─ ୨ৎ 𓂃 ࣪˖ ◈ ━━ ∞ ━━ ◈ ˖ ࣪ 𓂃 ୨ৎ ─╮');
      console.log('  ✦ ViperBot v20.0 Supremo Yang House conectado! (｡•̀ᴗ-)✧');
      console.log('  › 41 Categorias · +4.000 Comandos · IA Imagens, Prints X/Insta & Nuvem 24h');
      console.log('╰─ 𓂃 ࣪˖ ✦ ━━ ∞ ━━ ✦ ˖ ࣪ 𓂃 ─╯\n');
    }
  });

  sock.ev.on('messages.upsert', async ({ messages }) => {
    if (!Array.isArray(messages)) return;
    const agoraSeg = Math.floor(Date.now() / 1000);

    for (const msg of messages) {
      if (!msg?.message) continue;

      const msgId = msg.key?.id;
      const from = msg.key?.remoteJid;
      if (!from || from === 'status@broadcast') continue;
      if (msgId && botSentIds.has(msgId)) continue;

      const ts = Number(msg.messageTimestamp || 0);
      if (ts && (agoraSeg - ts > 120)) continue;

      const sender = msg.key.participant || msg.key.remoteJid;
      const pushName = msg.pushName || 'Visitante';
      const texto = extrairTexto(msg).trim();
      const ehGrupo = from.endsWith('@g.us');

      // Define o contexto de chat para personalização de molduras e nomes
      setCurrentChat(from);

      const { pers, auto } = getGroupSettings(from);
      const gcfgLegacy = ehGrupo ? (loadDB('grupos_config', {})[from] || {}) : {};
      const botDesativado = Boolean(auto.botDesativado || gcfgLegacy.botDesativado);
      const levelDesativado = Boolean(auto.levelDesativado || gcfgLegacy.levelDesativado);
      const prefixoGrupo = pers.prefixo || '!';

      // Se o bot estiver desativado neste grupo, só aceita boton / ativarbot
      if (ehGrupo && botDesativado) {
        const lower = texto.toLowerCase();
        if (
          lower !== `${prefixoGrupo}boton` && lower !== `${prefixoGrupo}ativarbot` &&
          lower !== '!boton' && lower !== '!ativarbot'
        ) continue;
      }

      // Anti-Link legado do grupos.js
      if (!msg.key.fromMe && ehGrupo && gcfgLegacy.antilink && /chat\.whatsapp\.com\/[A-Za-z0-9]+/i.test(texto)) {
        try {
          await sock.sendMessage(from, { delete: msg.key });
          await sock.sendMessage(from, {
            text: decorarNatal('Anti-Link Ativo', `◈ @${sender.split('@')[0]}, links de grupos não são permitidos aqui!`),
            mentions: [sender]
          });
        } catch {}
        continue;
      }

      // Contador de Atividade (SEMPRE registra última mensagem para !inativos não bugar; XP respeita !leveloff)
      if (!msg.key.fromMe) {
        try {
          await registrarAtividadeMensagem(sock, from, msg, sender, pushName, texto, { contarLevel: !(ehGrupo && levelDesativado) });
        } catch (e) {
          console.error('Erro no contador de atividade:', e.message);
        }
      }

      // Detecta prefixo configurado no grupo (ou '!' como fallback seguro)
      const usouPrefixoGrupo = texto.startsWith(prefixoGrupo);
      const usouExclamacao = prefixoGrupo !== '!' && texto.startsWith('!');
      const ehComando = usouPrefixoGrupo || usouExclamacao;

      if (!ehComando) {
        // 1. Verifica gatilhos naturais de Transformação (em qualquer texto!) e Chamada Direta ao Kwami ("kwami" ou nome do Kwami)
        try {
          const acionouKwami = await detectarGatilhoKwamiOuTransformacao(sock, from, msg, sender, pushName, texto);
          if (acionouKwami) continue;
        } catch (e) {
          console.error('Erro no gatilho Kwami/Transformação:', e.message);
        }

        // 2. Verifica perguntas naturais para a IA de comandos ("qual comando uso pra baixar video do tiktok?")
        try {
          const respondeuIA = await detectarPerguntaComandoNatural(sock, from, msg, texto, COMANDOS_PARA_SUGESTAO);
          if (respondeuIA) continue;
        } catch (e) {
          console.error('Erro na IA natural:', e.message);
        }

        // 2B. Eventos RPG de Akumatizados (interação contínua com heróis + disparo eventual quando !eventoaku on)
        try {
          const consumidoAkuma = await processarEventoAkumaMensagem(sock, from, msg, sender, pushName, texto);
          if (consumidoAkuma) continue;
        } catch (e) {
          console.error('Erro no evento Akuma:', e.message);
        }

        // 2C. Eventos v19: gatilho "eventos on/off", gravação automática de plaquinhas p/ !resumirrpg, Kwami espontâneo (fome/conversa) e eventos aleatórios!
        try {
          const consumidoV19 = await processarEventosV19(sock, from, msg, sender, pushName, texto);
          if (consumidoV19) continue;
        } catch (e) {
          console.error('Erro em eventos v19:', e.message);
        }

        // 2D. Respostas naturais para Akinator e O Que Você Prefere
        try {
          const consumidoJogoV19 = await verificarRespostaJogosV19(sock, from, msg, sender, pushName, texto);
          if (consumidoJogoV19) continue;
        } catch {}

        // 3. Verifica respostas diretas no chat para jogos ativos (Forca, Termo, Quem Sou Eu, Emoji, Quiz)
        try {
          const consumido = await verificarRespostaAtiva(sock, from, msg, sender, pushName, texto);
          if (consumido) continue;
        } catch {}

        // 3B. IA Automática de Portais/Tweets no Grupo de Redes (quando !iaredes on)
        try {
          await processarIARedesAuto(sock, from, msg, texto);
        } catch {}

        // 4. Processa os Automáticos do grupo (Auto-Figurinha, Auto-Reação, Auto-Resposta, Auto-Akuma, Auto-Golds, Auto-Kwami, Auto-AntiFlood, Auto-AntiLink)
        try {
          await processarAutomaticosMensagem(sock, from, msg, sender, pushName, texto, enviarFalaKwamiAuto);
        } catch {}
        continue;
      }

      const prefUsado = usouPrefixoGrupo ? prefixoGrupo : '!';
      const corpoCmd = texto.slice(prefUsado.length).trim();
      if (!corpoCmd) continue;

      const partes = corpoCmd.split(/\s+/);
      const cmd = (partes.shift() || '').toLowerCase();
      // Ignora pontuação solta tipo "!!!" ou "???"
      if (!/^[a-z0-9à-ÿ_-]+$/i.test(cmd)) continue;

      const args = partes;
      const ctx = { sock, from, msg, sender, pushName, args, texto };

      console.log(`✦ [CMD] ${prefUsado}${cmd} recebido de ${pushName}`);

      // Reage com o emoji específico da categoria/comando!
      const emoji = getEmojiReacao(cmd, from);

      try {
        let executado = false;

        // 0. Assistente IA de Comandos (!ia, !achar, !comofaz...)
        if (ALL_IA_COMMANDS.includes(cmd)) {
          await sock.sendMessage(from, { react: { text: emoji, key: msg.key } }).catch(() => {});
          executado = await handleAssistenteIA(cmd, ctx, COMANDOS_PARA_SUGESTAO);
        }

        // 0B. Módulos Supremo v20 (prioridade para !akuma 6ª+, !akumaoc-tema, !resumir IA, !evoluir, !kwagatama, !renunciar, !addevento, !tweet/!instapost, +55 IA & +110 RPG!)
        if (!executado) {
          const v20Handlers = [handleYangHouseV20, handleRedesSociaisRP, handleIASupremaV20, handleRpgExtraV20];
          const ehCmdV20 = cmd.startsWith('akumaoc-') ||
            ALL_YANGV20_COMMANDS.includes(cmd) || ALL_REDES_COMMANDS.includes(cmd) ||
            ALL_IASUPREMA_COMMANDS.includes(cmd) || ALL_RPGEXTRA_COMMANDS.includes(cmd);
          if (ehCmdV20) {
            await sock.sendMessage(from, { react: { text: emoji, key: msg.key } }).catch(() => {});
            for (const fn20 of v20Handlers) {
              const ok20 = await fn20(cmd, ctx);
              if (ok20) { executado = true; break; }
            }
          }
        }

        // 1. Verifica comandos unificados (!medidor, !qual, !status, !casa, etc.)
        if (!executado && ALL_UNIFICADOS_COMMANDS.includes(cmd)) {
          await sock.sendMessage(from, { react: { text: emoji, key: msg.key } }).catch(() => {});
          executado = await handleUnificados(cmd, ctx, DISPATCH_UNIFICADOS);
        }

        // 2. Percorre os demais módulos
        if (!executado) {
          const handlers = [
            handleMenus,
            handleAjuda,
            handlePerfilCustom,
            handleJogosV19,
            handleMiraculousV19,
            handlePersonalizar,
            handleAutomaticos,
            handleIdentidade,
            handleStatusGrupo,
            handleSimuladores,
            handleEventoAkuma,
            handleMiraculousInterativo,
            handleComandosRecentes,
            handleEfeitos,
            handleEntretenimento,
            handleNatalEspecial,
            handleMiraculous,
            handleKwami,
            handleGolds,
            handleRPG,
            handleEnigmas,
            handleCidadeDorme,
            handleMusica,
            handlePets,
            handleJogos,
            handleDownloads,
            handleLevelAndUtils,
            handleSocial,
            handleCombate,
            handleEscola,
            handleGeek,
            handleArtes,
            handleGrupos,
            handleAleatorios,
            handleExpansao,
            handleExpansaoV8,
            handleExpansaoV16,
            handleExpansaoV19
          ];

          // Verifica antes se o comando pertence a algum handler para reagir imediatamente
          if (COMANDOS_PARA_SUGESTAO.includes(cmd)) {
            await sock.sendMessage(from, { react: { text: emoji, key: msg.key } }).catch(() => {});
          }

          for (const fn of handlers) {
            const ok = await fn(cmd, ctx);
            if (ok) {
              executado = true;
              break;
            }
          }
        }

        // 3. COMANDO NÃO EXISTE -> REAGE COM ❓ E SUGERE COMANDOS PARECIDOS COM BOTÕES CLICÁVEIS!
        if (!executado) {
          await sock.sendMessage(from, { react: { text: '❓', key: msg.key } }).catch(() => {});
          const parecidas = sugerirComandosParecidos(cmd, COMANDOS_PARA_SUGESTAO, 4);

          if (parecidas.length) {
            const listaSug = parecidas.map(s => `│♪│ ✦ *${prefUsado}${s}* — _${descreverComando(s)}_`).join('\n');
            const botoes = parecidas.slice(0, 3).map(s => botaoRapido(`✦ ${prefUsado}${s}`, `${prefUsado}${s}`));
            botoes.push(botaoRapido('◈ Abrir Menu', `${prefUsado}menu`));

            await enviarInterativo(sock, from, msg, {
              bodyText: decorarNatal(
                'Comando Não Encontrado',
                `✕ O comando *${prefUsado}${cmd}* não existe.\n\n◈ *Você quis dizer algum destes?*\n${listaSug}\n\n› Toque em um botão abaixo ou digite *${prefUsado}ajuda*!`
              ),
              footerText: `© ${pers.nomeBot}`,
              buttons: botoes
            });
          } else {
            await enviarInterativo(sock, from, msg, {
              bodyText: decorarNatal(
                'Comando Não Encontrado',
                `✕ O comando *${prefUsado}${cmd}* não existe.\n› Abra *${prefUsado}menu* ou *${prefUsado}ajuda* para ver todas as categorias organizadas!`
              ),
              footerText: `© ${pers.nomeBot}`,
              buttons: [
                botaoRapido('◈ Abrir Menu', `${prefUsado}menu`),
                botaoRapido('✦ Ver Ajuda', `${prefUsado}ajuda`)
              ]
            });
          }
        }
      } catch (err) {
        console.error(`✕ Erro no comando ${prefUsado}${cmd}:`, err);
      }
    }
  });
}

async function bootstrap() {
  ensureSoundStickerEncoderPatch();
  // Inicia servidor HTTP imediatamente para passar no health check do Render/Koyeb!
  iniciarApi();
  // Restaura TODOS os bancos (rankings, miraculous, golds...) e sessão WhatsApp do Supabase antes de iniciar o bot
  await restaurarNuvemSeAtivo();
  iniciarRotinaCloud24h();
  await iniciarBot();
}

// Salva backup final na nuvem se a host reiniciar o container (zero perda de registros!)
async function encerramentoSeguro(sinal) {
  console.log(`◈ [${sinal}] Salvando backup final na nuvem antes de encerrar...`);
  try { await backupCompletoNuvem(); } catch {}
  process.exit(0);
}
process.on('SIGTERM', () => encerramentoSeguro('SIGTERM'));
process.on('SIGINT', () => encerramentoSeguro('SIGINT'));

bootstrap().catch(err => {
  console.error('✕ Erro fatal na inicialização:', err);
});
