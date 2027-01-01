// Silencia apenas o dump gigante interno do libsignal ("Closing session: SessionEntry") para manter os logs do Render limpos!
const _origConsoleInfo = console.info.bind(console);
console.info = (...args) => {
  if (typeof args[0] === 'string' && args[0].startsWith('Closing session:')) return;
  return _origConsoleInfo(...args);
};

// ==============================================================================
// PROTEÇÃO ANTI-CRASH 24h (Impede que Connection Closed / 500 / sendRetryRequest derrubem o bot!)
// ==============================================================================
process.on('unhandledRejection', (reason) => {
  const msg = String(reason?.message || reason || '');
  if (/Connection Closed|Timed Out|Stream Errored|ECONNRESET|socket hang up|bad-request|500|428|408/i.test(msg)) {
    console.log('◈ [ANTI-CRASH] Queda temporária de rede ignorada com segurança:', msg.slice(0, 90));
    return;
  }
  console.error('⚠️ [ANTI-CRASH unhandledRejection]:', msg.slice(0, 180));
});

process.on('uncaughtException', (err) => {
  const msg = String(err?.message || err || '');
  if (/Connection Closed|Timed Out|Stream Errored|ECONNRESET|socket hang up|bad-request|500|428|408/i.test(msg)) {
    console.log('◈ [ANTI-CRASH] Exceção de rede absorvida (reconexão automática ativa):', msg.slice(0, 90));
    return;
  }
  console.error('⚠️ [ANTI-CRASH uncaughtException]:', msg.slice(0, 180));
});

// Aplica patch de mediatype='chat_theme' no Baileys ANTES de carregar o socket!
try { require('./utils/patchBaileysChatTheme').aplicarPatchBaileysChatTheme(); } catch {}

const {
  default: makeWASocket,
  useMultiFileAuthState,
  makeCacheableSignalKeyStore,
  DisconnectReason,
  Browsers,
  fetchLatestBaileysVersion,
  S_WHATSAPP_NET
} = require('@whiskeysockets/baileys');
const pino = require('pino');
const fs = require('fs');
const path = require('path');
const readline = require('readline');

const { iniciarApi } = require('./api/server');
const { botState } = require('./utils/botState');
const { useSupabaseAuthState, flushSupabaseAuthNow, limparRamCacheAuth } = require('./utils/supabaseAuthState');

// ============================================================================
// AUTO-CURA CIRÚRGICA v62.1: `Bad MAC` + `MessageCounterError` EM SESSÕES 1:1 / @LID
// Corrige o bug: `Session error: MessageCounterError: Key used already or never filled ... at 2242694357027.0`
// Limpa a sessão corrompida no DISCO, no SUPABASE e na RAM do Baileys (evita loop infinito sem derrubar o bot!)
// ============================================================================
const _origConsoleError = console.error.bind(console);
const _badMacPorSessao = new Map();
const _badMacCuraCd = new Map();
let _badMacGlobalTs = [];
let _badMacGlobalHealCd = 0;

function _tratarBadMacLibsignal(textoLog) {
  if (!textoLog || !/(?:Bad MAC|MessageCounterError|Key used already|Invalid PreKey ID|No matching sessions|decryptWithSessions)/i.test(textoLog)) return;
  const agora = Date.now();
  _badMacGlobalTs.push(agora);
  _badMacGlobalTs = _badMacGlobalTs.filter(t => agora - t < 180000);

  const ehCounterErr = /MessageCounterError|Key used already/i.test(textoLog);
  const mSess = textoLog.match(/\b(\d{8,20})(?:\.(\d+))?\b/);
  if (mSess) {
    const baseNum = mSess[1];
    const sessKey = mSess[2] !== undefined ? `${baseNum}.${mSess[2]}` : baseNum;
    let arr = _badMacPorSessao.get(sessKey) || [];
    arr.push(agora);
    arr = arr.filter(t => agora - t < 180000);
    _badMacPorSessao.set(sessKey, arr);

    const ultCura = _badMacCuraCd.get(sessKey) || 0;
    const limiar = ehCounterErr ? 1 : 2;
    if (arr.length >= limiar && (agora - ultCura > 3 * 60 * 1000)) {
      _badMacCuraCd.set(sessKey, agora);
      _badMacPorSessao.set(sessKey, []);
      try {
        const authDir = path.join(__dirname, 'auth_info');
        let rem = 0;
        if (fs.existsSync(authDir)) {
          for (const arq of fs.readdirSync(authDir)) {
            if (arq.startsWith('session-') && (arq.includes(sessKey) || arq.includes(baseNum))) {
              try { fs.unlinkSync(path.join(authDir, arq)); rem++; } catch {}
              try { deletarChave(`auth:${arq}`).catch(() => {}); } catch {}
            }
          }
        }
        // Evict da RAM do makeCacheableSignalKeyStore se ativo!
        try {
          if (sockAtual?.authState?.keys?.set) {
            const nullMap = {};
            nullMap[sessKey] = null;
            nullMap[`${baseNum}.0`] = null;
            sockAtual.authState.keys.set({ session: nullMap }).catch(() => {});
          }
        } catch {}
        console.log(`🩺 [AUTO-CURA SIGNAL v62.1] Sessão ${sessKey} (${ehCounterErr ? 'MessageCounterError' : 'Bad MAC'}) limpa (${rem} arquivo(s) disco+RAM+Supabase — creds.json preservado!).`);
      } catch {}
    }
  }

  // Failsafe global: se acumulou 6+ erros Signal em 3 min sem mensagem válida nos últimos 90s -> limpa Signal e reconecta!
  const ultValida = botState.ultimaMensagemEm ? new Date(botState.ultimaMensagemEm).getTime() : 0;
  const semMsgValida = ultValida ? (agora - ultValida) : 120000;
  if (_badMacGlobalTs.length >= 6 && semMsgValida > 90 * 1000 && (agora - _badMacGlobalHealCd > 10 * 60 * 1000)) {
    _badMacGlobalHealCd = agora;
    _badMacGlobalTs = [];
    console.log('🩺 [AUTO-CURA SIGNAL GLOBAL v62.1] Explosão de erros Signal sem mensagens válidas — limpando chaves e reconectando sem apagar creds.json!');
    if (typeof botState.limparBadMacFn === 'function') {
      botState.limparBadMacFn().catch(() => {});
    }
  }
}

console.error = (...args) => {
  try {
    const joined = args.map(a => (a instanceof Error ? `${a.message}\n${a.stack || ''}` : String(a ?? ''))).join(' ');
    _tratarBadMacLibsignal(joined);
  } catch {}
  return _origConsoleError(...args);
};

const {
  restaurarNuvemSeAtivo,
  sincronizarAuthParaNuvem,
  backupCompletoNuvem,
  limparSessaoNuvem,
  limparChavesBadMacNuvem,
  deletarChave,
  iniciarRotinaCloud24h
} = require('./utils/cloudStorage');
const { ensureSoundStickerEncoderPatch } = require('./utils/soundSticker');
const { ensureChatThemeEncoderPatch, capturarTemaRecebido } = require('./utils/chatThemeV50');
const { loadDB, flushAllDBSync } = require('./utils/db');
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
const { handleMiraculousV20, ALL_MIRA_V20_COMMANDS } = require('./modules/miraculousV20');
const { handleMidiaParisV20, processarMidiaParisAuto, ALL_MIDIA_PARIS_COMMANDS } = require('./modules/midiaParisV20');
const { handleIAComandosV20, ALL_IA_V20_COMMANDS } = require('./modules/iaComandosV20');
const { handleExtrasV20, ALL_EXTRAS_V20_COMMANDS } = require('./modules/extrasV20');
const {
  handleSegurancaV21,
  processarSegurancaEntrada,
  registrarParticipantsUpdateAuditoria,
  registrarGroupsUpdateAuditoria,
  registrarJoinRequestAuditoria,
  ALL_SEGURANCA_V21_COMMANDS
} = require('./modules/segurancaV21');
const { handleListasComandosV21, ALL_LISTAS_COMMANDS } = require('./modules/listasComandosV21');
const { handleComemoracoesV22, iniciarRotinaAniversarios, ALL_COMEMORACOES_V22_COMMANDS } = require('./modules/comemoracoesV22');
const { handleKwamiV22, ALL_KWAMI_V22_COMMANDS, registrarMsgGrupoKwami } = require('./modules/kwamiV22');
const { handleVozesV38, ALL_VOZES_V38_COMMANDS } = require('./modules/vozesV38');
const { handleJogosV23, verificarRespostaJogosV23, ALL_JOGOS_V23_COMMANDS } = require('./modules/jogosV23');
const { handleRedesSociaisV23, detectarResponderTwitterNatural, ALL_REDES_V23_COMMANDS } = require('./modules/redesSociaisV23');
const { handlePetsV23, ALL_PETS_V23_COMMANDS } = require('./modules/petsV23');
const { handleFamiliaV23, registrarInteracaoFamilia, ALL_FAMILIA_V23_COMMANDS } = require('./modules/familiaV23');
const { handlePokemonV23, processarSpawnPokemonMensagem, detectarRespostaQuizPokemon, ALL_POKEMON_V23_COMMANDS } = require('./modules/pokemonV23');
const { handleJogosV32, detectarRespostaJogosV32, ALL_JOGOS_V32_COMMANDS } = require('./modules/jogosJuizQuizV32');
const { handlePrefeituraVidaV32, ALL_PREFEITURA_VIDA_V32_COMMANDS } = require('./modules/prefeituraVidaV32');
const { handleWarnAdminV33, processarAfkMensagemV33, ALL_WARN_ADMIN_V33_COMMANDS } = require('./modules/warnAdminV33');
const { handleGolds4V33, ALL_GOLDS4_V33_COMMANDS } = require('./modules/golds4V33');
const { handleSocialEfeitosV33, ALL_SOCIAL_EFEITOS_V33_COMMANDS } = require('./modules/socialEfeitosV33');
const { handleEfeitosV34, ALL_EFEITOS_V34_COMMANDS } = require('./modules/efeitosV34');
const { handleExtrasV35, ALL_EXTRAS_V35_COMMANDS } = require('./modules/extrasV35');
const { handleStalkersV36, ALL_STALKERS_V36_COMMANDS } = require('./modules/stalkersV36');
const { handleWebAppV36, ALL_WEBAPP_V36_COMMANDS } = require('./modules/webAppV36');
const {
  ALL_AUTOHEAL_V36_COMMANDS,
  validarERepararBancosNoBoot,
  iniciarWatchdogAutoCura,
  registrarErroSeguro,
  handleAutoHealV36
} = require('./utils/autoHealV36');
const { resolverNomeLimpo: resolverNomeCardV34 } = require('./utils/jidResolver');
const avatarCardCache = new Map(); // jid -> { url, ts }
const { handleBotIAV23, comandoEstaRestritoNoGrupo, autoCardEstaAtivo, ALL_BOT_IA_V23_COMMANDS } = require('./modules/botIAV23');
const { handleRpgIAV24, ALL_RPG_IA_V24_COMMANDS } = require('./modules/rpgIAV24');
const { handleCharacterAIV25, detectarRespostaDiretaCharacterAI, ALL_CAI_V25_COMMANDS } = require('./modules/characterAIV25');
const { handleDonoV27, ALL_DONO_V27_COMMANDS, ehNumeroDoBot, estaEmManutencao, ehBloqueadoPeloDono } = require('./modules/donoV27');
const { handleJogosV39, detectarRespostaJogosV39, ALL_JOGOS_V39_COMMANDS } = require('./modules/jogosV39');
const { handleExtrasV39, ALL_EXTRAS_V39_COMMANDS } = require('./modules/extrasV39');
const { handleBrincadeirasProV40, detectarRespostaBrincadeirasV40, ALL_BRINCADEIRAS_PRO_V40_COMMANDS } = require('./modules/brincadeirasProV40');
const { handlePetsV40, ALL_PETS_V40_COMMANDS } = require('./modules/petsV40');
const { handleFigurinhasProV41, ALL_FIGURINHAS_PRO_V41_COMMANDS } = require('./modules/figurinhasProV41');
const { handlePetsV41, ALL_PETS_V41_COMMANDS } = require('./modules/petsV41');
const { handleJogosExtrasV41, ALL_JOGOS_EXTRAS_V41_COMMANDS } = require('./modules/jogosExtrasV41');
const { handleJogos100V42, ALL_JOGOS_100_V42_COMMANDS } = require('./modules/jogos100V42');
const { handleBrincadeiras100V42, ALL_BRINCADEIRAS_100_V42_COMMANDS } = require('./modules/brincadeiras100V42');
const { handleIABusca100V43, ALL_IA_BUSCA_100_V43_COMMANDS } = require('./modules/iaBusca100V43');
const { handleExpansao500V43, ALL_EXP500_V43_COMMANDS } = require('./modules/expansao500V43');
const { handleInterativosNatalV46, ALL_INTERATIVOS_NATAL_V46_COMMANDS } = require('./modules/interativosNatalV46');
const { handleExpansao500V47, ALL_EXP500_V47_COMMANDS } = require('./modules/expansao500V47');
const { handleTemaChatV50, ALL_TEMA_CHAT_V50_COMMANDS } = require('./modules/temaChatV50');
const { handleEntretenimentoRpgV51, ALL_ENTRETENIMENTO_RPG_V51_COMMANDS } = require('./modules/entretenimentoRpgV51');
const { handleEnquetesJogosV55, ALL_ENQUETES_V55_COMMANDS } = require('./modules/enquetesJogosV55');
const { handleKwamiInterativoV58, ALL_KWAMI_INTERATIVO_V58_COMMANDS } = require('./modules/kwamiInterativoV58');
const { handleVeraoDetectorV60, ALL_VERAO_DETECTOR_V60_COMMANDS } = require('./modules/veraoDetectorV60');
const { handleSistemaEstrelasV61, interceptarEconomiaEstrelas, registrarParticipacaoEstrelaMsg, aplicarMascaraEstrelasTexto, garantirResetGoldsV62UmaVez, ALL_ESTRELAS_V61_COMMANDS } = require('./modules/sistemaEstrelasV61');
const { handleVidaVirtualV62, ALL_VIDA_VIRTUAL_V62_COMMANDS } = require('./modules/vidaVirtualV62');
const { handleMesaDadoD20V63, ALL_MESA_D20_V63_COMMANDS } = require('./modules/mesaDadoD20V63');
const { handleQuizMiraculousV64, processarQuizMiraculousViperBot, ALL_QUIZ_MIRACULOUS_COMMANDS } = require('./commands/quizMiraculous');
const { handleAnoNovoV65, ALL_ANO_NOVO_V65_COMMANDS } = require('./modules/anoNovoV65');
const { handleLimparChatV61, ALL_LIMPAR_CHAT_V61_COMMANDS } = require('./modules/limparChatV61');
const { handleInterativos100V61, ALL_INTERATIVOS_100_V61_COMMANDS } = require('./modules/interativos100V61');
const { handleSegurancaV28, processarSegurancaMensagemV28, processarEntradaSaidaV28, ALL_SEGURANCA_V28_COMMANDS } = require('./modules/segurancaV28');
const { handlePlaquinhasV30, ALL_PLAQUINHAS_V30_COMMANDS } = require('./modules/plaquinhasV30');
const { handleBrincadeirasV30, ALL_BRINCADEIRAS_V30_COMMANDS } = require('./modules/brincadeirasV30');
const { registrarContatoMensagem, limparLidsEmTexto } = require('./utils/jidResolver');
const {
  ALL_ANTIBAN_V29_COMMANDS,
  getResumoAntiBan,
  setAntiBanCfg,
  permitirDisparoAutomatico,
  podeResponderComandoInvalido,
  avaliarAntiFloodComandoUniversal,
  enfileirarEnvioSeguro,
  handleAntiBanV29,
  resetarFilaAoReconectar
} = require('./utils/antiBanShield');
const { gerarCardUniversalAutoAsync, gerarCardBannerMenuV35 } = require('./utils/cardsV23');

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
  ...ALL_WARN_ADMIN_V33_COMMANDS, ...ALL_GOLDS4_V33_COMMANDS, ...ALL_LIMPAR_CHAT_V61_COMMANDS, ...ALL_ESTRELAS_V61_COMMANDS, ...ALL_ANO_NOVO_V65_COMMANDS, ...ALL_QUIZ_MIRACULOUS_COMMANDS, ...ALL_MESA_D20_V63_COMMANDS, ...ALL_VIDA_VIRTUAL_V62_COMMANDS, ...ALL_INTERATIVOS_100_V61_COMMANDS, ...ALL_VERAO_DETECTOR_V60_COMMANDS, ...ALL_KWAMI_INTERATIVO_V58_COMMANDS, ...ALL_ENQUETES_V55_COMMANDS, ...ALL_ENTRETENIMENTO_RPG_V51_COMMANDS, ...ALL_TEMA_CHAT_V50_COMMANDS, ...ALL_EXP500_V47_COMMANDS, ...ALL_INTERATIVOS_NATAL_V46_COMMANDS, ...ALL_IA_BUSCA_100_V43_COMMANDS, ...ALL_EXP500_V43_COMMANDS, ...ALL_JOGOS_100_V42_COMMANDS, ...ALL_BRINCADEIRAS_100_V42_COMMANDS, ...ALL_FIGURINHAS_PRO_V41_COMMANDS, ...ALL_PETS_V41_COMMANDS, ...ALL_JOGOS_EXTRAS_V41_COMMANDS, ...ALL_BRINCADEIRAS_PRO_V40_COMMANDS, ...ALL_PETS_V40_COMMANDS, ...ALL_JOGOS_V39_COMMANDS, ...ALL_EXTRAS_V39_COMMANDS, ...ALL_VOZES_V38_COMMANDS, ...ALL_WEBAPP_V36_COMMANDS, ...ALL_STALKERS_V36_COMMANDS, ...ALL_AUTOHEAL_V36_COMMANDS, ...ALL_EXTRAS_V35_COMMANDS, ...ALL_EFEITOS_V34_COMMANDS, ...ALL_SOCIAL_EFEITOS_V33_COMMANDS, ...ALL_JOGOS_V32_COMMANDS, ...ALL_PREFEITURA_VIDA_V32_COMMANDS, ...ALL_PLAQUINHAS_V30_COMMANDS, ...ALL_BRINCADEIRAS_V30_COMMANDS, ...ALL_ANTIBAN_V29_COMMANDS, ...ALL_SEGURANCA_V28_COMMANDS, ...ALL_DONO_V27_COMMANDS, ...ALL_CAI_V25_COMMANDS, ...ALL_RPG_IA_V24_COMMANDS, ...ALL_JOGOS_V23_COMMANDS, ...ALL_REDES_V23_COMMANDS, ...ALL_PETS_V23_COMMANDS, ...ALL_FAMILIA_V23_COMMANDS, ...ALL_POKEMON_V23_COMMANDS, ...ALL_BOT_IA_V23_COMMANDS,
  ...ALL_COMEMORACOES_V22_COMMANDS, ...ALL_KWAMI_V22_COMMANDS,
  ...ALL_SEGURANCA_V21_COMMANDS, ...ALL_LISTAS_COMMANDS,
  ...ALL_MIRA_V20_COMMANDS, ...ALL_MIDIA_PARIS_COMMANDS, ...ALL_IA_V20_COMMANDS, ...ALL_EXTRAS_V20_COMMANDS
])];

const DISPATCH_UNIFICADOS = {
  aleatorios: handleAleatorios,
  expansaoV8: handleExpansaoV8,
  golds: handleGolds,
  pets: handlePets,
  miraculous: handleMiraculous,
  miraculousV20: handleMiraculousV20,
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
let reconnTimer = null;
let resetEmAndamento = false;
let sockAtual = null;
let tentativasReconexao = 0;
let socketProntoParaParear = false;

const AUTH_DIR = path.join(__dirname, 'auth_info');

function limparAuthLocalCompleto() {
  try {
    if (fs.existsSync(AUTH_DIR)) fs.rmSync(AUTH_DIR, { recursive: true, force: true });
    fs.mkdirSync(AUTH_DIR, { recursive: true });
  } catch (e) {
    console.error('⚠️ Erro ao limpar auth_info local:', e.message);
  }
}

function limparBadMacLocal(incluirSessoes1a1 = false) {
  let removidos = 0;
  try {
    if (!fs.existsSync(AUTH_DIR)) return 0;
    for (const arq of fs.readdirSync(AUTH_DIR)) {
      if (arq === 'creds.json' || arq.startsWith('pre-key-')) continue;
      const ehChaveGrupo = arq.startsWith('sender-key-') || arq.startsWith('sender-key-memory-') || arq.startsWith('device-list-') || arq.startsWith('tctoken-');
      const ehSessao1a1 = incluirSessoes1a1 && (arq.startsWith('session-') || arq.startsWith('app-state-sync-version-'));
      if (ehChaveGrupo || ehSessao1a1) {
        try { fs.unlinkSync(path.join(AUTH_DIR, arq)); removidos++; } catch {}
      }
    }
  } catch {}
  return removidos;
}

// Cache de retries Signal para Baileys recuperar Bad MAC / CIPHERTEXT automaticamente sem apagar chaves!
const retryMap = new Map();
const msgRetryCounterCache = {
  get: (key) => {
    const hit = retryMap.get(key);
    if (!hit) return undefined;
    if (Date.now() > hit.exp) { retryMap.delete(key); return undefined; }
    return hit.val;
  },
  set: (key, val) => {
    if (retryMap.size > 1500) {
      const firstKey = retryMap.keys().next().value;
      if (firstKey !== undefined) retryMap.delete(firstKey);
    }
    retryMap.set(key, { val, exp: Date.now() + 10 * 60 * 1000 });
  },
  del: (key) => { retryMap.delete(key); },
  flushAll: () => { retryMap.clear(); }
};

async function fecharSocketAtual() {
  socketProntoParaParear = false;
  if (sockAtual) {
    try { sockAtual.ev.removeAllListeners(); } catch {}
    try { sockAtual.ws?.close(); } catch {}
    try { sockAtual.end?.(new Error('reset')); } catch {}
    sockAtual = null;
  }
}

function cancelarTimerReconexao() {
  if (reconnTimer) {
    clearTimeout(reconnTimer);
    reconnTimer = null;
  }
}

async function reconectarSocketLimpo(motivo = 'Reconexão solicitada') {
  console.log(`⚡ [RECONECTAR] ${motivo} — reiniciando WebSocket sem apagar creds.json...`);
  cancelarTimerReconexao();
  resetEmAndamento = false;
  reconectando = true;
  botState.conectado = false;
  botState.status = 'reconectando';
  try {
    await fecharSocketAtual();
    await new Promise(r => setTimeout(r, 1200));
    await iniciarBot({ pularAutoPareamento: true });
  } finally {
    reconectando = false;
  }
}

async function resetarSessaoEReconectar(motivo = 'Reset manual') {
  if (resetEmAndamento) return;
  cancelarTimerReconexao();
  resetEmAndamento = true;
  reconectando = true;
  botState.conectado = false;
  botState.status = 'resetando';
  botState.codigoPareamento = '';
  botState.numeroConectado = '';
  console.log(`🧹 [RESET SESSÃO] ${motivo} — limpando chaves antigas (bancos db:* 100% preservados)...`);
  try {
    await fecharSocketAtual();
    limparAuthLocalCompleto();
    await limparSessaoNuvem().catch(() => {});
  } finally {
    resetEmAndamento = false;
    reconectando = false;
    tentativasReconexao = 0;
  }
  await new Promise(r => setTimeout(r, 1500));
  await iniciarBot({ pularAutoPareamento: true });
}

async function limparBadMacEReconectar() {
  cancelarTimerReconexao();
  resetEmAndamento = false;
  reconectando = true;
  botState.conectado = false;
  botState.status = 'resetando';
  let nLocal = 0;
  let nNuvem = 0;
  try {
    await fecharSocketAtual();
    nLocal = limparBadMacLocal(true);
    try { limparRamCacheAuth(); } catch {}
    nNuvem = await limparChavesBadMacNuvem(true).catch(() => 0);
    if (typeof nNuvem !== 'number') nNuvem = 0;
    try { resetarFilaAoReconectar(); } catch {}
    console.log(`🧹 [LIMPAR BADMAC v62.1] ${nLocal} chave(s) local + ${nNuvem} na nuvem limpas (grupos + 1:1 — creds.json 100% preservado!). Reconectando...`);
    botState.status = 'reconectando';
    await new Promise(r => setTimeout(r, 1500));
    await iniciarBot({ pularAutoPareamento: true });
  } finally {
    reconectando = false;
  }
  return Math.max(nLocal, nNuvem);
}

// WATCHDOG ESTÁVEL v64.0 (NUNCA DERRUBA CONEXÃO SAUDÁVEL!)
// - Removido `sendPresenceUpdate` em loop (que dava timeout e desconectava o bot a cada 6min!)
// - Removido auto-disconnect por 30min de silêncio (que derrubava o bot sozinho quando o grupo ficava quieto!)
// - Baileys já mantém o WebSocket vivo com `keepAliveIntervalMs: 25000`.
// - Aqui só reconecta se o WebSocket estiver REALMENTE FECHADO (readyState === 3) por 2 checagens seguidas!
let wsFechadoSeguidas = 0;

setInterval(() => {
  if (resetEmAndamento || reconectando || !sockAtual) return;
  const wsState = sockAtual.ws?.readyState;
  if (botState.conectado && wsState === 3) {
    wsFechadoSeguidas += 1;
    if (wsFechadoSeguidas >= 2) {
      wsFechadoSeguidas = 0;
      console.log('⚠️ [WATCHDOG v64] WebSocket confirmado FECHADO (readyState=3). Reconectando limpo...');
      reconectarSocketLimpo('Watchdog WebSocket fechado').catch(() => {});
    }
  } else {
    wsFechadoSeguidas = 0;
  }
}, 60 * 1000);

botState.reconectarFn = () => reconectarSocketLimpo('Reconexão solicitada pelo Painel Web');
botState.resetarSessaoFn = () => resetarSessaoEReconectar('Reset solicitado pelo Painel Web');
botState.limparBadMacFn = () => limparBadMacEReconectar();
botState.getAntiBanResumoFn = () => getResumoAntiBan();
botState.setModoAntiBanFn = (modo) => setAntiBanCfg({ modo, overrides: {} });
botState.setPausaGlobalFn = (mins) => setAntiBanCfg({ pausadoGlobalAte: mins > 0 ? (Date.now() + mins * 60 * 1000) : 0 });

async function aguardarSocketAberto(timeoutMs = 12000) {
  const inicio = Date.now();
  while (Date.now() - inicio < timeoutMs) {
    if (sockAtual && sockAtual.ws && sockAtual.ws.readyState === 1) return true;
    await new Promise(r => setTimeout(r, 250));
  }
  return Boolean(sockAtual && sockAtual.ws && sockAtual.ws.readyState === 1);
}

let _iniciarBotPromise = null;
let _waVersionCache = { version: undefined, exp: 0 };

async function obterVersaoBaileysSegura() {
  if (_waVersionCache.version && Date.now() < _waVersionCache.exp) {
    return _waVersionCache.version;
  }
  try {
    const v = await Promise.race([
      fetchLatestBaileysVersion(),
      new Promise((_, rej) => setTimeout(() => rej(new Error('wa_version_timeout')), 3500))
    ]);
    if (v?.version) {
      _waVersionCache = { version: v.version, exp: Date.now() + 6 * 60 * 60 * 1000 };
      return v.version;
    }
  } catch {}
  return _waVersionCache.version || undefined;
}

async function iniciarBot(opts = {}) {
  // TRAVA SINGLE-FLIGHT v64: impede 100% dois sockets abrirem juntos (fim definitivo do loop 440/quedas!)
  if (_iniciarBotPromise) {
    return _iniciarBotPromise;
  }
  _iniciarBotPromise = _iniciarBotInterno(opts).finally(() => {
    _iniciarBotPromise = null;
  });
  return _iniciarBotPromise;
}

async function _iniciarBotInterno({ pularAutoPareamento = false } = {}) {
  await fecharSocketAtual();

  if (!fs.existsSync(AUTH_DIR)) fs.mkdirSync(AUTH_DIR, { recursive: true });
  const logger = pino({ level: 'silent' });
  const { state, saveCreds } = await useSupabaseAuthState('./auth_info');

  const version = await obterVersaoBaileysSegura();

  const authConfig = {
    creds: state.creds,
    keys: typeof makeCacheableSignalKeyStore === 'function'
      ? makeCacheableSignalKeyStore(state.keys, logger)
      : state.keys
  };

  // Cache REAL de metadados de grupos para Baileys v62.1 (popula no miss + dedupe de queries -> acaba com bad-request e travamento em grupos!)
  const groupMetaCache = new Map();
  const groupMetaInFlight = new Map();
  let _sockRefForMeta = null;
  const cachedGroupMetadata = async (jid) => {
    if (!jid || !jid.endsWith('@g.us')) return undefined;
    const hit = groupMetaCache.get(jid);
    if (hit && Date.now() - hit.ts < 5 * 60 * 1000) return hit.data;
    if (!_sockRefForMeta || typeof _sockRefForMeta.groupMetadata !== 'function') return undefined;
    if (groupMetaInFlight.has(jid)) return groupMetaInFlight.get(jid);
    const p = _sockRefForMeta.groupMetadata(jid)
      .then((meta) => {
        if (meta) {
          groupMetaCache.set(jid, { data: meta, ts: Date.now() });
          if (groupMetaCache.size > 120) groupMetaCache.delete(groupMetaCache.keys().next().value);
        }
        return meta;
      })
      .catch(() => hit?.data || undefined)
      .finally(() => groupMetaInFlight.delete(jid));
    groupMetaInFlight.set(jid, p);
    return p;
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
    retryRequestDelayMs: 800,
    maxMsgRetryCount: 5,
    defaultQueryTimeoutMs: 30000,
    shouldIgnoreJid: (jid) => !jid || jid === 'status@broadcast' || jid.endsWith('@broadcast') || jid.endsWith('@newsletter'),
    cachedGroupMetadata,
    msgRetryCounterCache,
    getMessage: async (key) => msgCache.get(key?.id) || undefined
  });

  _sockRefForMeta = sock;
  // Mantém o cache de metadados sincronizado com atualizações reais de grupos
  sock.ev.on('groups.update', (ups) => {
    for (const u of (ups || [])) {
      if (u?.id && groupMetaCache.has(u.id)) {
        const cur = groupMetaCache.get(u.id);
        groupMetaCache.set(u.id, { data: { ...cur.data, ...u }, ts: Date.now() });
      }
    }
  });
  sock.ev.on('group-participants.update', (ev) => {
    if (ev?.id) groupMetaCache.delete(ev.id);
  });

  sockAtual = sock;
  socketProntoParaParear = true;

  const originalSendMessage = sock.sendMessage.bind(sock);
  sock.sendMessage = async (jid, content, ...restArgs) => {
    let payload = content;
    if (payload && typeof payload === 'object') {
      if (typeof payload.text === 'string' && /@lid|[@+]\d{12,18}\b/i.test(payload.text)) {
        payload = { ...payload, text: limparLidsEmTexto(payload.text) };
      }
      if (typeof payload.caption === 'string' && /@lid|[@+]\d{12,18}\b/i.test(payload.caption)) {
        payload = { ...payload, caption: limparLidsEmTexto(payload.caption) };
      }
      try {
        if (typeof payload.text === 'string' && /\bGolds?\b|\d\s*G\b/i.test(payload.text)) {
          payload = { ...payload, text: aplicarMascaraEstrelasTexto(jid, payload.text) };
        }
        if (typeof payload.caption === 'string' && /\bGolds?\b|\d\s*G\b/i.test(payload.caption)) {
          payload = { ...payload, caption: aplicarMascaraEstrelasTexto(jid, payload.caption) };
        }
      } catch {}
    }
    return enfileirarEnvioSeguro(sock, jid, payload, async () => {
      const res = await originalSendMessage(jid, payload, ...restArgs);
      if (res?.key?.id) registrarMensagemBot(res.key.id, res.message);
      return res;
    });
  };

  const originalRelayMessage = sock.relayMessage.bind(sock);
  sock.relayMessage = async (jid, message, opts = {}) => {
    return enfileirarEnvioSeguro(sock, jid, { text: 'interactive' }, async () => {
      if (opts?.messageId) registrarMensagemBot(opts.messageId, message);
      const id = await originalRelayMessage(jid, message, opts);
      if (id) registrarMensagemBot(id, message);
      return id;
    });
  };

  const ehAmbienteNuvem = !process.stdin.isTTY || Boolean(process.env.RENDER || process.env.KOYEB || process.env.RAILWAY_ENVIRONMENT || process.env.CLOUD === '1');

  const gerarCodigoPareamento = async (numeroRaw) => {
    const numeroLimpo = String(numeroRaw || '').replace(/\D/g, '');
    if (numeroLimpo.length < 10) throw new Error('Número inválido! Use DDI + DDD + número (ex: 5521999999999).');
    numeroSalvoNaExecucao = numeroLimpo;

    // Se o socket atual estiver fechado, desconectado ou com sessão antiga revogada, cria um socket limpo antes de pedir o código!
    const wsAberto = sockAtual && sockAtual.ws && sockAtual.ws.readyState === 1;
    const jaRegistradoVelho = Boolean(sockAtual?.authState?.creds?.registered);
    if (!sockAtual || !wsAberto || jaRegistradoVelho) {
      console.log('🔄 [PAREAMENTO] Preparando nova sessão limpa antes de gerar o código...');
      await resetarSessaoEReconectar('Preparando socket limpo para pareamento');
      await aguardarSocketAberto(12000);
      await new Promise(r => setTimeout(r, 1200));
    }

    if (!sockAtual) throw new Error('Socket ainda reiniciando. Aguarde 5 segundos e clique novamente.');
    botState.status = 'pareando';
    botState.numeroPareamento = numeroLimpo;
    const codigo = await sockAtual.requestPairingCode(numeroLimpo);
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
    botState.status = 'aguardando_numero';
    if (!numeroSalvoNaExecucao && !ehAmbienteNuvem) {
      console.log('\n╭🐍━━◈━━∞━━◈━━🎸╮');
      console.log('  ViperBot · Conexão por Código de Pareamento');
      console.log('  Digite seu número com DDI + DDD (SÓ NÚMEROS)');
      console.log('  Exemplo Brasil (RJ): 5521999999999');
      console.log('╰🐍━━◈━━∞━━◈━━🎸╯');
      numeroSalvoNaExecucao = await perguntar('› Seu número do WhatsApp: ');
    }

    if (numeroSalvoNaExecucao && !pularAutoPareamento) {
      setTimeout(() => {
        if (sockAtual === sock && !botState.conectado) {
          gerarCodigoPareamento(numeroSalvoNaExecucao).catch((err) => {
            botState.ultimaErroPareamento = err?.message || String(err);
            console.error('✕ Erro ao gerar código:', err?.message || err);
          });
        }
      }, 3500);
    } else {
      console.log('🌐 [CLOUD] Sessão limpa pronta! Abra o Painel Web para digitar seu número e gerar o código de pareamento.');
    }
  }

  let _credsSyncTimer = null;
  sock.ev.on('creds.update', async () => {
    await saveCreds();
    if (!_credsSyncTimer) {
      _credsSyncTimer = setTimeout(() => {
        _credsSyncTimer = null;
        sincronizarAuthParaNuvem(false).catch(() => {});
      }, 1500);
    }
  });

  // Evento de entrada / saída + Auditoria Completa de Membros & ADMs (v21)
  sock.ev.on('group-participants.update', async (update) => {
    try {
      await registrarParticipantsUpdateAuditoria(sock, update);
      await processarEntradaSaidaV28(sock, update);
    } catch (e) {
      console.error('Erro auditoria participants:', e.message);
    }
    try {
      await processarEntradaSaidaGrupo(sock, update);
    } catch (e) {
      console.error('Erro em group-participants.update:', e.message);
    }
  });

  // Auditoria de alterações do grupo (nome, descrição, tranca, aprovação de membros)
  sock.ev.on('groups.update', (updates) => {
    try { registrarGroupsUpdateAuditoria(updates); } catch {}
  });

  // Auditoria de pedidos de entrada pelo link e quem aceitou/recusou!
  sock.ev.on('group.join-request', (ev) => {
    try { registrarJoinRequestAuditoria(ev); } catch {}
  });

  sock.ev.on('connection.update', ({ connection, lastDisconnect }) => {
    if (sock !== sockAtual) return; // Ignora eventos de sockets antigos já fechados!

    if (connection === 'close') {
      botState.conectado = false;
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const msgDisc = String(lastDisconnect?.error?.message || '');
      const ehConflito440 = statusCode === 440 || /conflict|replaced/i.test(msgDisc);
      // CRÍTICO v48: 405 NÃO é loggedOut! Nunca mais apaga a sessão no erro 405 ou quedas de rede!
      const foiDeslogado = statusCode === DisconnectReason.loggedOut || statusCode === 401;

      if (foiDeslogado) {
        console.log(`◈ Conexão revogada oficialmente pelo WhatsApp (${statusCode}). Limpando sessão antiga para novo pareamento...`);
        resetarSessaoEReconectar(`Erro ${statusCode} (loggedOut oficial)`).catch((e) => {
          console.error('✕ Erro no auto-reset 401:', e.message);
        });
        return;
      }

      const aindaNaoRegistrado = !sock.authState?.creds?.registered;
      if (aindaNaoRegistrado) {
        botState.status = 'aguardando_numero';
        botState.codigoPareamento = '';
        console.log(`◈ Socket sem pareamento encerrado (${statusCode || '?'}). Aguardando número no Painel Web para gerar novo código!`);
        return;
      }

      botState.status = 'reconectando';
      tentativasReconexao += 1;
      const esperaMs = ehConflito440
        ? Math.min(45000, 12000 + (tentativasReconexao - 1) * 5000)
        : (statusCode === 405
          ? Math.min(25000, 6000 + tentativasReconexao * 2000)
          : Math.min(25000, 2500 * Math.min(tentativasReconexao, 5)));
      console.log(`◈ Conexão fechada (${statusCode || '?'}${ehConflito440 ? ' · CONFLITO 440' : ''}). Mantendo sessão salva e reconectando em ${Math.round(esperaMs / 1000)}s...`);
      if (!reconectando && !resetEmAndamento) {
        reconectando = true;
        cancelarTimerReconexao();
        reconnTimer = setTimeout(() => {
          reconnTimer = null;
          iniciarBot({ pularAutoPareamento: true }).catch(e => {
            reconectando = false;
            console.error('✕ Erro na reconexão:', e.message);
          });
        }, esperaMs);
      }
    } else if (connection === 'open') {
      reconectando = false;
      tentativasReconexao = 0;
      try { resetarFilaAoReconectar(); } catch {}
      botState.conectado = true;
      botState.status = 'conectado';
      botState.codigoPareamento = '';
      botState.ultimaConexaoEm = new Date().toISOString();
      botState.numeroConectado = (sock.user?.id || '').split(':')[0].split('@')[0];
      sincronizarAuthParaNuvem(true).catch(() => {});
      console.log('\n╭─ ୨ৎ 𓂃 ࣪˖ ◈ ━━ ∞ ━━ ◈ ˖ ࣪ 𓂃 ୨ৎ ─╮');
      console.log('  ✦ ViperSun v65.2 (New Era Tropical + Viperion + Natal) IA Generativa Real (AQ./Gemini/Groq) 27 Kwamis & Fix fromObject (!balao/!wallpaper) Conectado! (｡•̀ᴗ-)✧');
      console.log('  › 51 Categorias · Backup Mídias+Snapshots, Character.AI, Twemoji Colorido & Zero @lid · Termux & Nuvem 24h');
      console.log('╰─ 𓂃 ࣪˖ ✦ ━━ ∞ ━━ ✦ ˖ ࣪ 𓂃 ─╯\n');
    }
  });

  sock.ev.on('messages.upsert', ({ messages }) => {
    if (!Array.isArray(messages)) return;
    const agoraSeg = Math.floor(Date.now() / 1000);

    for (const msg of messages) { (async () => {
      const msgId = msg.key?.id;
      const from = msg.key?.remoteJid;
      // CRÍTICO v50: Ignora status@broadcast, newsletters e broadcasts ANTES de qualquer contagem de decrypt!
      if (!from || from === 'status@broadcast' || from.endsWith('@broadcast') || from.endsWith('@newsletter')) return;

      if (!msg?.message) {
        if (msg?.messageStubType === 2) {
          botState.errosDecrypt += 1;
          const agoraD = Date.now();
          if (!botState._decryptPorChat) botState._decryptPorChat = new Map();
          if (!botState._curaPorChatCd) botState._curaPorChatCd = new Map();
          let arrC = botState._decryptPorChat.get(from) || [];
          arrC.push(agoraD);
          arrC = arrC.filter(t => agoraD - t < 120000);
          botState._decryptPorChat.set(from, arrC);

          if (botState.errosDecrypt <= 5 || botState.errosDecrypt % 15 === 0) {
            console.log(`⚠️ [DECRYPT CIPHERTEXT #${botState.errosDecrypt}] Mensagem sem chave em ${from} (${arrC.length} nos últimos 2min)`);
          }

          // AUTO-CURA CIRÚRGICA POR GRUPO v55: se UM grupo tiver 6+ CIPHERTEXT em 2min, limpa APENAS as sender-keys daquele grupo (sem derrubar o bot!)
          const ultCura = botState._curaPorChatCd.get(from) || 0;
          if (from.endsWith('@g.us') && arrC.length >= 6 && agoraD - ultCura > 10 * 60 * 1000) {
            botState._curaPorChatCd.set(from, agoraD);
            botState._decryptPorChat.set(from, []);
            try {
              let rem = 0;
              if (fs.existsSync(AUTH_DIR)) {
                const prefG = from.split('@')[0];
                for (const arq of fs.readdirSync(AUTH_DIR)) {
                  if ((arq.startsWith('sender-key-') || arq.startsWith('sender-key-memory-')) && arq.includes(prefG)) {
                    try { fs.unlinkSync(path.join(AUTH_DIR, arq)); rem++; } catch {}
                  }
                }
              }
              // Também limpa no Supabase e renova socket se 0 chaves locais foram encontradas
              limparChavesBadMacNuvem(false).catch(() => {});
              console.log(`🩺 [AUTO-CURA GRUPO v62.1] ${rem} sender-key(s) corrompida(s) limpa(s) em ${from}.`);
              // v64: Nunca derruba o socket inteiro por CIPHERTEXT isolado!
              sock.sendPresenceUpdate('available', from).catch(() => {});
            } catch {}
          }
        }
        return;
      }

      // 🎨 SNIFFER PASSIVO DE TEMA NATIVO v55: captura automaticamente pacotes de tema/wallpaper aplicados pelo dono no celular!
      try {
        const capT = capturarTemaRecebido(msg);
        if (capT) {
          sock.sendMessage(from, {
            text: `🎨 *TEMA NATIVO CAPTURADO COM SUCESSO!*\n▸ Salvo como: *${capT.nome}*${capT.colorSchemeId ? ` (\`${capT.colorSchemeId}\`)` : ''}\n▸ Agora qualquer um pode aplicar com *!balao ${capT.nome}*!`
          }).catch(() => {});
        }
      } catch {}
      botState.ultimaMensagemEm = new Date().toISOString();
      botState.totalMensagensRecebidas += 1;
      if (msgId && botSentIds.has(msgId)) return;

      const ts = Number(msg.messageTimestamp || 0);
      if (ts && (agoraSeg - ts > 120)) return;

      const botSelfJid = sock.user?.id ? `${sock.user.id.split(':')[0].split('@')[0]}@s.whatsapp.net` : '';
      const sender = msg.key.participant || (msg.key.fromMe && botSelfJid ? botSelfJid : msg.key.remoteJid);
      const _persTmp = getGroupSettings(from).pers;
      const pushName = msg.pushName || (msg.key.fromMe ? (_persTmp?.dono || 'Coelred') : 'Visitante');
      const texto = extrairTexto(msg).trim();
      const ehGrupo = from.endsWith('@g.us');

      // Aprende mapeamento lid <-> telefone <-> nome (nunca perder perfis nem mostrar @lid!)
      try { registrarContatoMensagem(msg, sender, pushName); } catch {}

      // Define o contexto de chat para personalização de molduras e nomes
      setCurrentChat(from);

      const { pers, auto } = getGroupSettings(from);
      const gcfgLegacy = ehGrupo ? (loadDB('grupos_config', {})[from] || {}) : {};
      const botDesativado = Boolean(auto.botDesativado || gcfgLegacy.botDesativado);
      const levelDesativado = Boolean(auto.levelDesativado || gcfgLegacy.levelDesativado);
      const prefixoGrupo = pers.prefixo || '!';

      // 🛡️ MOTOR DE SEGURANÇA v21 (Anti-Video Flood, Anti-Trava, Anti-18+, Quarentena, Anti-Flood Comandos 5/min, Cooldown API 2min!)
      try {
        const resSeg = await processarSegurancaEntrada(sock, from, msg, sender, pushName, texto, prefixoGrupo);
        if (resSeg?.bloquear) { console.log(`🛡️ [DROP segV21] ${pushName}: ${texto.slice(0, 32)}`); return; }
        const resSeg28 = await processarSegurancaMensagemV28(sock, from, msg, sender, pushName, texto);
        if (resSeg28?.bloquear) { console.log(`🛡️ [DROP segV28] ${pushName}: ${texto.slice(0, 32)}`); return; }
      } catch (e) {
        console.error('Erro no escudo v21:', e.message);
      }

      // Se o bot estiver desativado neste grupo, só aceita boton / ativarbot
      if (ehGrupo && botDesativado) {
        const lower = texto.toLowerCase();
        if (
          lower !== `${prefixoGrupo}boton` && lower !== `${prefixoGrupo}ativarbot` &&
          lower !== '!boton' && lower !== '!ativarbot'
        ) return;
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
        return;
      }

      // Contador de Atividade v62 (inclui o próprio número do bot/dono; respostas automáticas já foram filtradas por botSentIds!)
      try {
        await registrarAtividadeMensagem(sock, from, msg, sender, pushName, texto, { contarLevel: !(ehGrupo && levelDesativado) });
      } catch (e) {
        console.error('Erro no contador de atividade:', e.message);
      }

      // Detecta prefixo configurado no grupo (ou '!' como fallback seguro)
      const usouPrefixoGrupo = texto.startsWith(prefixoGrupo);
      const usouExclamacao = prefixoGrupo !== '!' && texto.startsWith('!');
      const usouBarraKwami = /^\/(opinar|reclamar|fofoca|kwami|personalidade|vontadekwami|atitudekwami|rebelar|brigakwami|desafiarkwami|reagirkwami|duplakwami|discutirkwamis|conversarkwamis|rivalidadekwamis|memoriaancestral|miraculous|portadorkwami|lembrancakwami|lembrançakwami|transformacao|transformação|reuniaokwamis|reuniao|reunião|debate|fechokwami|conselhokwami|pedirdesculpa|carinho|caladokwami|imobilizar|unificar|despertarpoder|surpreender|preferencias|preferências|humor|humorkwami)\b/i.test(texto);
      const usouBarraQualquer = (texto.startsWith('/') || texto.startsWith('.')) && /^[\/.][a-z0-9à-ÿ_-]{1,28}/i.test(texto) && !/^\.{2,}/.test(texto);
      const ehComando = usouPrefixoGrupo || usouExclamacao || usouBarraKwami || usouBarraQualquer;

      if (!ehComando) {
        // 00. Memória de contexto do grupo para os Kwamis (!reclamar, !fofoca, !kwami, !opinar)
        try { const idCtxRp = getIdentidade(sender, pushName, from); registrarMsgGrupoKwami(from, idCtxRp?.personagemCurto || pushName, texto); } catch {}
      try { registrarParticipacaoEstrelaMsg(from, sender, pushName, texto); } catch {}

        // 0A. Sistema AFK (avisa quando marcam alguém AFK ou quando volta!)
        try { await processarAfkMensagemV33(sock, from, msg, sender, pushName, texto); } catch {}

        // 0. Respostas diretas no chat para Quiz (A-E), Anagrama HD & Quiz Pokémon Silhueta!
        try {
          if (await processarQuizMiraculousViperBot(sock, msg, sender, pushName, texto)) return;
          if (await detectarRespostaJogosV32(sock, from, msg, sender, pushName, texto)) return;
          if (await detectarRespostaJogosV39(sock, from, msg, sender, pushName, texto)) return;
          if (await detectarRespostaBrincadeirasV40(sock, from, msg, sender, pushName, texto)) return;
          if (await detectarRespostaQuizPokemon(sock, from, msg, sender, pushName, texto)) return;
        } catch {}

        // 1. Verifica gatilhos naturais de Transformação (em qualquer texto!) e Chamada Direta ao Kwami ("kwami" ou nome do Kwami)
        try {
          const acionouKwami = await detectarGatilhoKwamiOuTransformacao(sock, from, msg, sender, pushName, texto);
          if (acionouKwami) return;
          // Regra 1: Proibido disparo automático por palavras aleatórias!
        } catch (e) {
          console.error('Erro no gatilho Kwami/Transformação:', e.message);
        }

        // 2. Verifica perguntas naturais para a IA de comandos ("qual comando uso pra baixar video do tiktok?")
        try {
          const respondeuIA = await detectarPerguntaComandoNatural(sock, from, msg, texto, COMANDOS_PARA_SUGESTAO);
          if (respondeuIA) return;
        } catch (e) {
          console.error('Erro na IA natural:', e.message);
        }

        // 2B. Eventos RPG de Akumatizados (interação contínua com heróis + disparo eventual quando !eventoaku on)
        try {
          const consumidoAkuma = await processarEventoAkumaMensagem(sock, from, msg, sender, pushName, texto);
          if (consumidoAkuma) return;
        } catch (e) {
          console.error('Erro no evento Akuma:', e.message);
        }

        // 2C. Eventos v19: gatilho "eventos on/off", gravação automática de plaquinhas p/ !resumirrpg, Kwami espontâneo (fome/conversa) e eventos aleatórios!
        try {
          const consumidoV19 = await processarEventosV19(sock, from, msg, sender, pushName, texto);
          if (consumidoV19) return;
        } catch (e) {
          console.error('Erro em eventos v19:', e.message);
        }

        // 2C-v20. Portal Automático de Notícias/Tweets de Paris (respeita Escudo Anti-Ban!)
        try {
          if (permitirDisparoAutomatico(from)) await processarMidiaParisAuto(sock, from, msg, texto);
        } catch (e) {
          console.error('Erro em MidiaParis v20:', e.message);
        }

        // 2C-v25. Resposta direta (reply) para personagens & salas Character.AI (c.ai)!
        try {
          if (await detectarRespostaDiretaCharacterAI(sock, from, msg, sender, pushName, texto)) return;
        } catch {}

        // 2C-v23. Família 2.0 XP passivo + Spawn Pokémon + respondertwitter natural + Jogo da Velha (1-9) / Akinator IA!
        try { registrarInteracaoFamilia(sender); } catch {}
        try { if (permitirDisparoAutomatico(from)) await processarSpawnPokemonMensagem(sock, from, msg); } catch {}
        try {
          if (await detectarResponderTwitterNatural(sock, from, msg, sender, pushName, texto)) return;
        } catch {}
        try {
          if (await verificarRespostaJogosV23(sock, from, msg, sender, pushName, texto)) return;
        } catch {}

        // 2D. Respostas naturais para Akinator e O Que Você Prefere
        try {
          const consumidoJogoV19 = await verificarRespostaJogosV19(sock, from, msg, sender, pushName, texto);
          if (consumidoJogoV19) return;
        } catch {}

        // 3. Verifica respostas diretas no chat para jogos ativos (Forca, Termo, Quem Sou Eu, Emoji, Quiz)
        try {
          const consumido = await verificarRespostaAtiva(sock, from, msg, sender, pushName, texto);
          if (consumido) return;
        } catch {}

        // 4. Processa os Automáticos do grupo (respeita Escudo Anti-Ban!)
        try {
          if (permitirDisparoAutomatico(from)) await processarAutomaticosMensagem(sock, from, msg, sender, pushName, texto, enviarFalaKwamiAuto);
        } catch {}
        return;
      }

      const prefUsado = usouBarraKwami ? '/' : (usouBarraQualquer ? texto[0] : (usouPrefixoGrupo ? prefixoGrupo : '!'));
      const corpoCmd = texto.slice(prefUsado.length).trim();
      if (!corpoCmd) return;

      const partes = corpoCmd.split(/\s+/);
      const cmdRaw = (partes.shift() || '').toLowerCase();
      const cmd = COMANDOS_PARA_SUGESTAO.includes(cmdRaw) ? cmdRaw : cmdRaw.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      // Ignora pontuação solta tipo "!!!" ou "???"
      if (!/^[a-z0-9à-ÿ_-]+$/i.test(cmd)) return;

      const args = partes;

      // 👑 BLOQUEIO GLOBAL DO DONO & MODO MANUTENÇÃO (v39)
      if (!ehNumeroDoBot(sock, msg, sender)) {
        if (ehBloqueadoPeloDono(sender)) return;
        if (estaEmManutencao()) {
          await sock.sendMessage(from, { text: decorarNatal('🔧 Bot em Manutenção', '⏳ O dono ativou o Modo Manutenção temporariamente. Voltamos já!') }, { quoted: msg }).catch(() => {});
          return;
        }
      }

      // 🛡️ ESCUDO UNIVERSAL ANTI-BAN & ANTI-FLOOD DE COMANDOS (Protege a conta contra restrição de spam!)
      try {
        const resAntiBan = await avaliarAntiFloodComandoUniversal(sock, from, msg, sender, cmd, ehGrupo);
        if (!resAntiBan.permitir) {
          console.log(`🛡️ [DROP antiBan !${cmd}] ${pushName} (silencioso=${Boolean(resAntiBan.silencioso)})`);
          if (resAntiBan.avisoUnico) {
            await sock.sendMessage(from, { text: resAntiBan.avisoUnico }, { quoted: msg }).catch(() => {});
          }
          return;
        }
      } catch (e) {
        console.error('Erro no Escudo Anti-Ban:', e.message);
      }

      // 📌 COMBO DE COMANDOS ("&&") — Executa até 2 comandos em 1 única mensagem (ex: !minerar && !trabalhar)!
      if (texto.includes('&&')) {
        const blocosRaw = texto.split('&&').map(s => s.trim()).filter(Boolean);
        const ehPrefValido = (s) => s.startsWith(prefixoGrupo) || s.startsWith('!') || ((s.startsWith('/') || s.startsWith('.')) && /^[\/.][a-z0-9à-ÿ_-]{1,28}/i.test(s) && !/^\.{2,}/.test(s));
        // Só ativa o combo se os dois primeiros blocos começarem com prefixo (ex: "!gpt a && b" NÃO é combo!)
        if (blocosRaw.length >= 2 && ehPrefValido(blocosRaw[0]) && ehPrefValido(blocosRaw[1])) {
          const comboItems = blocosRaw.slice(0, 2);
          const respostasCombo = [];
          const handlersCombo = [
            handleDonoV27, handleMenus, handleAjuda, handlePerfilCustom, handleJogosV19,
            handleWarnAdminV33, handleGolds4V33, handleAutoHealV36,
            handleInterativosNatalV46, handleTemaChatV50, handleLimparChatV61, handleSistemaEstrelasV61, interceptarEconomiaEstrelas, handleAnoNovoV65, handleQuizMiraculousV64, handleMesaDadoD20V63, handleVidaVirtualV62, handleInterativos100V61, handleVeraoDetectorV60, handleKwamiInterativoV58, handleEnquetesJogosV55, handleEntretenimentoRpgV51, handleFigurinhasProV41, handlePetsV41, handleJogosExtrasV41, handleKwamiV22, handleJogos100V42, handleBrincadeiras100V42, handleIABusca100V43, handleExpansao500V43, handleExpansao500V47, handleBrincadeirasProV40, handlePetsV40, handleJogosV39, handleExtrasV39,
            handleVozesV38, handleWebAppV36, handleStalkersV36, handleExtrasV35, handleEfeitosV34,
            handleSocialEfeitosV33, handleJogosV32, handlePrefeituraVidaV32, handlePlaquinhasV30,
            handleBrincadeirasV30, handleCharacterAIV25, handleRpgIAV24, handleJogosV23,
            handleRedesSociaisV23, handlePetsV23, handleFamiliaV23, handlePokemonV23,
            handleComemoracoesV22, handleKwamiV22, handleMiraculousV20, handleMidiaParisV20,
            handleIAComandosV20, handleMiraculousV19, handlePersonalizar, handleAutomaticos,
            handleIdentidade, handleStatusGrupo, handleSimuladores, handleEventoAkuma,
            handleMiraculousInterativo, handleComandosRecentes, handleEntretenimento,
            handleNatalEspecial, handleMiraculous, handleKwami, handleGolds, handleRPG,
            handleEnigmas, handleCidadeDorme, handleMusica, handlePets, handleJogos,
            handleDownloads, handleLevelAndUtils, handleSocial, handleCombate, handleEscola,
            handleGeek, handleArtes, handleGrupos, handleAleatorios, handleExpansao,
            handleExpansaoV8, handleExpansaoV16, handleExpansaoV19
          ];

          for (const seg of comboItems) {
            const pSeg = seg.startsWith(prefixoGrupo) ? prefixoGrupo : seg[0];
            const cBody = seg.slice(pSeg.length).trim();
            const cParts = cBody.split(/\s+/);
            const cRaw = (cParts.shift() || '').toLowerCase();
            const cCmd = COMANDOS_PARA_SUGESTAO.includes(cRaw) ? cRaw : cRaw.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
            const cArgs = cParts;

            const textosCapturados = [];
            let enviouMidiaDireta = false;
            const comboSock = new Proxy(sock, {
              get(target, prop) {
                if (prop === 'sendMessage') {
                  return async (jid, content, opts) => {
                    if (content && content.react) return null;
                    if (content && typeof content.text === 'string' && !content.image && !content.video && !content.audio && !content.sticker && !content.document && !content.delete && !content.poll) {
                      textosCapturados.push(content.text.trim());
                      return { key: { id: 'combo_' + Date.now() } };
                    }
                    // Mídias reais (!fig, !toimg, !gerarimg, áudio, vídeo, delete) continuam enviando normalmente!
                    enviouMidiaDireta = true;
                    return await target.sendMessage(jid, content, opts);
                  };
                }
                const val = target[prop];
                return typeof val === 'function' ? val.bind(target) : val;
              }
            });

            const cCtx = { sock: comboSock, from, msg, sender, pushName, args: cArgs, texto: seg };
            try {
              let okC = false;
              if (!okC && ALL_ANTIBAN_V29_COMMANDS.includes(cCmd)) okC = await handleAntiBanV29(cCmd, cCtx);
              if (!okC && ALL_SEGURANCA_V28_COMMANDS.includes(cCmd)) okC = await handleSegurancaV28(cCmd, cCtx);
              if (!okC && ALL_SEGURANCA_V21_COMMANDS.includes(cCmd)) okC = await handleSegurancaV21(cCmd, cCtx);
              if (!okC && ALL_BOT_IA_V23_COMMANDS.includes(cCmd)) okC = await handleBotIAV23(cCmd, cCtx, { CATEGORIAS, TODOS_COMANDOS: COMANDOS_PARA_SUGESTAO });
              if (!okC && ALL_IA_COMMANDS.includes(cCmd)) okC = await handleAssistenteIA(cCmd, cCtx, COMANDOS_PARA_SUGESTAO);
              if (!okC && ALL_UNIFICADOS_COMMANDS.includes(cCmd)) okC = await handleUnificados(cCmd, cCtx, DISPATCH_UNIFICADOS);
              if (!okC) {
                for (const fn of handlersCombo) {
                  okC = await fn(cCmd, cCtx);
                  if (okC) break;
                }
              }
              if (textosCapturados.length) {
                respostasCombo.push(`▸ *${cCmd}*\n${textosCapturados.join('\n')}`);
              } else if (enviouMidiaDireta) {
                respostasCombo.push(`▸ *${cCmd}*\n✦ Mídia/ação enviada separadamente!`);
              } else if (!okC) {
                respostasCombo.push(`▸ *${cCmd}*\n✕ Comando não encontrado.`);
              }
            } catch (errC) {
              registrarErroSeguro(cCmd, errC);
              respostasCombo.push(`▸ *${cCmd}*\n✕ Erro ao executar: ${String(errC.message || 'falha interna').slice(0, 90)}`);
            }
          }

          if (respostasCombo.length) {
            const comboFinal = respostasCombo.join('\n\n━━━━━━━━━━━━━━\n\n');
            await sock.sendMessage(from, { text: comboFinal }, { quoted: msg }).catch(() => {});
          }
          return;
        }
      }

      // 🔒 Checa se ADMs restringiram este comando ou categoria neste grupo!
      const motivoRestr = comandoEstaRestritoNoGrupo(from, cmd, CATEGORIAS);
      if (motivoRestr) {
        const ehAdmRestr = await require('./modules/personalizar').verificarAdmin(sock, from, sender, msg);
        if (!ehAdmRestr) {
          await sock.sendMessage(from, { text: decorarNatal('Comando Restrito Neste Grupo', `🚫 ${motivoRestr}`) }, { quoted: msg }).catch(() => {});
          return;
        }
      }

      // 🎨 UNIVERSAL AUTO-CARD ENGINE v23: transforma respostas de texto puro de comandos em Cards Gráficos HD automaticamente!
      const CMDS_BANNER_PANEL = ['quiz', 'prefeitura', 'carteirapokemon', 'pokemon', 'menupokemon', 'meuspokemons', 'carreira', 'topmagnatas', 'magnatas', 'comousarredes', 'ajudaredes', 'guiaredes', 'menudono', 'comandosia', 'iatwitter', 'listaiatwitter'];
      const ehPainelBanner = autoCardEstaAtivo(from) && CMDS_BANNER_PANEL.includes(cmd);
      const usarAutoCard = autoCardEstaAtivo(from) && !['todos', 'comandos', 'todoscomandos', 'listacompleta', 'indiceslistas', 'listas', 'lista', 'brincadeiras', 'utilitarios', 'msg', 'menu', 'menutodos', 'resumir', 'resumirrpg', 'balao', 'corbalao', 'baloes', 'temachat', 'temagrupo', 'coresbalao', 'resettema', 'wallpaper', 'wallpapers', 'papeldeparede', 'setwallpaper', 'wallpapergrupo', 'wallpaperchat', 'removerwallpaper', 'salvarwallpaper', 'listawallpapers', 'verificaria', 'detectaria', 'eia', 'checkia', 'iaouhumano', 'limpar', 'clear', 'clearchat', 'limpartela', 'ativarestrelas', 'sistemaestrelas', 'estrelasinfo', 'enviarakuma', 'enviar', 'akumaia', 'd20', 'dado20', 'rolard20', 'destinod20', 'acaod20', 'd20extremo', 'd20vantagem', 'd20desvantagem', 'testeatributo', 'batercoxa', 'batendocoxa', 'coxa', 'quizmiraculous', 'chapeu', 'chapeuseletor', 'miraculousalma', 'cancelarquiz', 'anonovo', 'felizanonovo', 'feliz2027', 'virada'].includes(cmd) && !/^lista\d+$/i.test(cmd) && !/^menu/i.test(cmd);
      const buscarAvatarSolicitanteV47 = async (targetSock, jidAlvo) => {
        const hitAv = avatarCardCache.get(jidAlvo);
        if (hitAv && Date.now() - hitAv.ts < 8 * 60 * 1000) return hitAv.url;
        const { resolverJidUnificado } = require('./utils/jidResolver');
        const cands = [...new Set([jidAlvo, resolverJidUnificado(jidAlvo)].filter(Boolean))];
        let urlAchada = null;
        for (const c of cands) {
          try {
            urlAchada = await Promise.race([
              targetSock.profilePictureUrl(c, 'image'),
              new Promise(r => setTimeout(() => r(null), 600))
            ]);
            if (urlAchada) break;
          } catch {}
        }
        avatarCardCache.set(jidAlvo, { url: urlAchada, ts: Date.now() });
        if (avatarCardCache.size > 300) avatarCardCache.delete(avatarCardCache.keys().next().value);
        return urlAchada;
      };

      const sockParaCmd = !usarAutoCard ? sock : new Proxy(sock, {
        get(target, prop) {
          if (prop === 'sendMessage') {
            return async (jid, content, opts) => {
              const ehPlacaSimih = content && typeof content.text === 'string' && (content.text.includes('𝑨𝒄̧𝒂̃𝒐') || content.text.includes('Ação Pós-Fala') || content.text.includes('Página '));
              const ehTextoPuro = content && typeof content.text === 'string' && !ehPlacaSimih && !content.image && !content.video && !content.audio && !content.sticker && !content.document && !content.react && !content.delete && !content.poll && !content.pin && content.text.length >= 10 && content.text.length <= 2400;
              if (ehPainelBanner && content && typeof content.text === 'string' && !content.image && !content.video && !content.audio && content.text.length <= 3900) {
                try {
                  const avSolic = await buscarAvatarSolicitanteV47(target, sender);
                  const nomeSolic = resolverNomeCardV34(sender, pushName);
                  const bCard = await gerarCardBannerMenuV35({
                    cmd,
                    titulo: `!${cmd.toUpperCase()}`,
                    subtitulo: require('./utils/descriptions').descreverComando(cmd),
                    chatJid: from,
                    avatarUrl: avSolic,
                    nomeUsuario: nomeSolic
                  });
                  if (bCard) {
                    const { text, ...rest } = content;
                    return await target.sendMessage(jid, { ...rest, image: bCard, caption: text }, opts);
                  }
                } catch {}
              }
              if (ehTextoPuro) {
                try {
                  const nomeSolic = resolverNomeCardV34(sender, pushName);
                  const avSolicUrl = await buscarAvatarSolicitanteV47(target, sender);
                  const cardBuf = await Promise.race([
                    gerarCardUniversalAutoAsync({
                      cmd,
                      titulo: `!${cmd.toUpperCase()}`,
                      corpo: content.text,
                      categoria: `VIPERSUN · !${cmd}`,
                      chatJid: from,
                      avatarUrl: avSolicUrl,
                      nomeUsuario: nomeSolic
                    }),
                    new Promise(r => setTimeout(() => r(null), 2800))
                  ]);
                  if (cardBuf) {
                    const { text, ...rest } = content;
                    return await target.sendMessage(jid, { ...rest, image: cardBuf, caption: text }, opts);
                  }
                } catch {}
              }
              return await target.sendMessage(jid, content, opts);
            };
          }
          const val = target[prop];
          return typeof val === 'function' ? val.bind(target) : val;
        }
      });

      const ctx = { sock: sockParaCmd, from, msg, sender, pushName, args, texto };

      botState.totalComandosExecutados += 1;
      console.log(`✦ [CMD] ${prefUsado}${cmd} recebido de ${pushName}`);

      // Reage com o emoji específico da categoria/comando!
      const emoji = getEmojiReacao(cmd, from);

      try {
        let executado = false;

        // 000-EXPRESS. Via Expressa de Figurinhas (!s / !f / !sticker) + Quiz Chapéu Seletor (ZERO atraso, ZERO Auto-Card!)
        if (!executado && ['s', 'f', 'sticker', 'figurinha', 'sgif', 'stickergif', 'st'].includes(cmd)) {
          await sock.sendMessage(from, { react: { text: '🎨', key: msg.key } }).catch(() => {});
          executado = await handleDownloads(cmd, { ...ctx, sock });
        }
        if (!executado && ALL_QUIZ_MIRACULOUS_COMMANDS.includes(cmd)) {
          await sock.sendMessage(from, { react: { text: '🎩', key: msg.key } }).catch(() => {});
          executado = await handleQuizMiraculousV64(cmd, { ...ctx, sock });
        }

        // 000. Limpar tela visual (!limpar / !clear) — prioridade absoluta sem Auto-Card!
        if (!executado && ALL_LIMPAR_CHAT_V61_COMMANDS.includes(cmd)) {
          executado = await handleLimparChatV61(cmd, { ...ctx, sock });
        }

        // 00. Listas Decoradas (!lista1..42, !todoscomandos) & Segurança Suprema v21 (!menuseguranca, !advertir, !apagarmensagem, !blindargrupo...)
        if (!executado && (ALL_LISTAS_COMMANDS.includes(cmd) || /^lista\d+$/i.test(cmd))) {
          await sock.sendMessage(from, { react: { text: '📜', key: msg.key } }).catch(() => {});
          executado = await handleListasComandosV21(cmd, ctx, CATEGORIAS);
        }
        if (!executado && ALL_ANTIBAN_V29_COMMANDS.includes(cmd)) {
          executado = await handleAntiBanV29(cmd, ctx);
        }
        if (!executado && ALL_SEGURANCA_V28_COMMANDS.includes(cmd)) {
          await sock.sendMessage(from, { react: { text: '🛡️', key: msg.key } }).catch(() => {});
          executado = await handleSegurancaV28(cmd, ctx);
        }
        if (!executado && ALL_SEGURANCA_V21_COMMANDS.includes(cmd)) {
          await sock.sendMessage(from, { react: { text: '🛡️', key: msg.key } }).catch(() => {});
          executado = await handleSegurancaV21(cmd, ctx);
        }

        // 0-v23. IA /bot (lê todos os arquivos), Restrições ADM & Auto-Card
        if (!executado && ALL_BOT_IA_V23_COMMANDS.includes(cmd)) {
          await sock.sendMessage(from, { react: { text: '🤖', key: msg.key } }).catch(() => {});
          executado = await handleBotIAV23(cmd, ctx, { CATEGORIAS, TODOS_COMANDOS: COMANDOS_PARA_SUGESTAO });
        }

        // 0. Assistente IA de Comandos (!ia, !achar, !comofaz...)
        if (ALL_IA_COMMANDS.includes(cmd)) {
          await sock.sendMessage(from, { react: { text: emoji, key: msg.key } }).catch(() => {});
          executado = await handleAssistenteIA(cmd, ctx, COMANDOS_PARA_SUGESTAO);
        }

        // 1. Verifica comandos unificados (!medidor, !qual, !status, !casa, !akuma, etc.)
        if (!executado && ALL_UNIFICADOS_COMMANDS.includes(cmd)) {
          await sock.sendMessage(from, { react: { text: emoji, key: msg.key } }).catch(() => {});
          executado = await handleUnificados(cmd, ctx, DISPATCH_UNIFICADOS);
        }

        // 2. Percorre os demais módulos
        if (!executado) {
          const handlers = [
            handleDonoV27,
            handleMenus,
            handleAjuda,
            handlePerfilCustom,
            handleSistemaEstrelasV61,
            interceptarEconomiaEstrelas,
            handleAnoNovoV65,
            handleMesaDadoD20V63,
            handleVidaVirtualV62,
            handleInterativos100V61,
            handleVeraoDetectorV60,
            handleKwamiInterativoV58,
            handleEnquetesJogosV55,
            handleJogosV19,
            handleWarnAdminV33,
            handleGolds4V33,
            handleAutoHealV36,
            handleInterativosNatalV46,
            handleTemaChatV50,
            handleEntretenimentoRpgV51,
            handleFigurinhasProV41,
            handleDownloads,
            handleEfeitos,
            handlePetsV41,
            handleJogosExtrasV41,
            handleJogos100V42,
            handleKwamiV22,
            handleBrincadeiras100V42,
            handleIABusca100V43,
            handleExpansao500V43,
            handleExpansao500V47,
            handleBrincadeirasProV40,
            handlePetsV40,
            handleJogosV39,
            handleExtrasV39,
            handleVozesV38,
            handleWebAppV36,
            handleStalkersV36,
            handleExtrasV35,
            handleEfeitosV34,
            handleSocialEfeitosV33,
            handleJogosV32,
            handlePrefeituraVidaV32,
            handlePlaquinhasV30,
            handleBrincadeirasV30,
            handleCharacterAIV25,
            handleRpgIAV24,
            handleJogosV23,
            handleRedesSociaisV23,
            handlePetsV23,
            handleFamiliaV23,
            handlePokemonV23,
            handleComemoracoesV22,
            handleKwamiV22,
            handleMiraculousV20,
            handleMidiaParisV20,
            handleIAComandosV20,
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
            handleExpansaoV19,
            handleExtrasV20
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

        // 3. COMANDO NÃO EXISTE -> BOTÕES INTERATIVOS CLICÁVEIS + fallback texto decorado estilo Ficha!
        if (!executado) {
          if (!podeResponderComandoInvalido(from, sender)) return;
          await sock.sendMessage(from, { react: { text: '❓', key: msg.key } }).catch(() => {});
          const parecidas = sugerirComandosParecidos(cmd, COMANDOS_PARA_SUGESTAO, 4);
          const { emojiParaComando } = require('./utils/menuFormatterV47');

          if (parecidas.length) {
            const listaSug = parecidas.map((s, idxS) =>
              `┃ ${emojiParaComando(s, 'sass', idxS)} ✧ *${prefUsado}${s}* — _${descreverComando(s)}_`
            ).join('\n');
            const corpoSug =
              `୨୧ 𓂃 ࣪˖ ִֶָ 🐍 ❓ 🩵 ִֶָ ˖ ࣪ 𓂃 ୨୧\n\n` +
              `ꫂ᷼ ♱ᩙ ࡙ 🕯️⃞ *𝓒𝓸𝓶𝓪𝓷𝓭𝓸 𝓝𝓪̃𝓸 𝓔𝓷𝓬𝓸𝓷𝓽𝓻𝓪𝓭𝓸* !\n` +
              `ꐎꐎ ☾ ︵͡⌒ ﹗ ⊹ O comando *${prefUsado}${cmd}* não existe.\n\n` +
              `┏━────╯⌬╰────━┓\n` +
              `*┣━━「 ✨ 𝑽𝒐𝒄𝒆̂ 𝒒𝒖𝒊𝒔 𝒅𝒊𝒛𝒆𝒓? 」*\n` +
              `┃\n` +
              `${listaSug}\n` +
              `┗━────╮⌬╭────━┛\n\n` +
              `͝ ⏝ ‿ ︶ ᩥ 🐍 ᩥ ︶ ‿ ⏝ ͝\n` +
              `ꐎꐎ ☾ ︵͡⌒ ﹗ ✧ _Toque em um botão abaixo para executar na hora!_`;
            const botoes = parecidas.slice(0, 3).map(s => botaoRapido(`${emojiParaComando(s)} ${prefUsado}${s}`, `${prefUsado}${s}`));
            botoes.push(botaoRapido('🎄 Abrir Menu', `${prefUsado}menu`));
            await enviarInterativo(sock, from, msg, {
              bodyText: corpoSug,
              footerText: `© ${pers.nomeBot} · Toque no comando certo abaixo`,
              buttons: botoes
            });
          } else {
            const corpoVazio =
              `୨୧ 𓂃 ࣪˖ ִֶָ 🐍 ❓ 🩵 ִֶָ ˖ ࣪ 𓂃 ୨୧\n\n` +
              `ꫂ᷼ ♱ᩙ ࡙ 🕯️⃞ *𝓒𝓸𝓶𝓪𝓷𝓭𝓸 𝓝𝓪̃𝓸 𝓔𝓷𝓬𝓸𝓷𝓽𝓻𝓪𝓭𝓸* !\n` +
              `ꐎꐎ ☾ ︵͡⌒ ﹗ ⊹ O comando *${prefUsado}${cmd}* não existe.\n` +
              `ꐎꐎ ☾ ︵͡⌒ ﹗ ✧ Toque em um botão abaixo ou pergunte com *${prefUsado}bot*!`;
            await enviarInterativo(sock, from, msg, {
              bodyText: corpoVazio,
              footerText: `© ${pers.nomeBot}`,
              buttons: [
                botaoRapido('🎄 Abrir Menu', `${prefUsado}menu`),
                botaoRapido('🌐 Site WebApp', `${prefUsado}menuweb`),
                botaoRapido('🤖 Ajuda IA', `${prefUsado}bot`)
              ]
            });
          }
        }
      } catch (err) {
        console.error(`✕ Erro no comando ${prefUsado}${cmd}:`, err);
        await sock.sendMessage(from, {
          text: `⚠️ Ops! Deu um erro ao executar *${prefUsado}${cmd}*: \`${String(err?.message || err).slice(0, 110)}\``
        }, { quoted: msg }).catch(() => {});
      }
    })().catch(e => console.error('⚠️ [MSG WORKER]:', e?.message || e)); }
  });
}

async function bootstrap() {
  ensureSoundStickerEncoderPatch();
  ensureChatThemeEncoderPatch();
  // Inicia servidor HTTP imediatamente para passar no health check do Render/Koyeb!
  iniciarApi();
  if (process.env.RENDER) {
    console.log('⏳ [RENDER v56] Aguardando 5.5s para a instância anterior encerrar e salvar as chaves Signal finais no Supabase...');
    await new Promise(r => setTimeout(r, 5500));
  }
  // Restaura TODOS os bancos (rankings, miraculous, golds...) e chaves Signal atualizadas do Supabase!
  await restaurarNuvemSeAtivo();
  try { validarERepararBancosNoBoot(); } catch {}
  try { garantirResetGoldsV62UmaVez(); } catch (e) { console.log('⚠️ [RESET GOLDS V62]:', e.message); }
  iniciarRotinaCloud24h();
  iniciarWatchdogAutoCura({
    limparBadMacFn: () => limparBadMacEReconectar(),
    reconectarFn: () => reconectarSocketLimpo('Auto-Heal reconexão'),
    limparCachesExtrasFn: () => {
      avatarCardCache.clear();
      msgCache.clear();
      try { limparRamCacheAuth(); } catch {}
    },
    reciclarLimpoFn: async (motivo) => {
      console.log(`♻️ [RECICLAGEM LIMPA v65.2] ${motivo} — salvando tudo no Supabase antes de reiniciar em 2s...`);
      resetEmAndamento = true;
      reconectando = true;
      botState.conectado = false;
      try { await fecharSocketAtual(); } catch {}
      try { flushAllDBSync(); } catch {}
      try { await Promise.race([flushSupabaseAuthNow(), new Promise(r => setTimeout(r, 2500))]); } catch {}
      process.exit(42); // Supervisor religa em 2s com RAM limpa!
    }
  });
  iniciarRotinaAniversarios(() => sockAtual);
  await iniciarBot();
}

// Salva backup final na nuvem se a host reiniciar o container (zero perda de registros!)
async function encerramentoSeguro(sinal) {
  console.log(`◈ [${sinal}] Fechando WhatsApp e salvando chaves Signal finais no Supabase (zero perda de sessão no deploy!)...`);
  resetEmAndamento = true;
  reconectando = true;
  botState.conectado = false;
  try { await fecharSocketAtual(); } catch {}
  try { flushAllDBSync(); } catch {}
  try {
    await Promise.race([
      Promise.all([flushSupabaseAuthNow(), sincronizarAuthParaNuvem(false)]),
      new Promise(r => setTimeout(r, 2500))
    ]);
  } catch {}
  process.exit(0);
}
process.on('SIGTERM', () => encerramentoSeguro('SIGTERM'));
process.on('SIGINT', () => encerramentoSeguro('SIGINT'));

bootstrap().catch(err => {
  console.error('✕ Erro fatal na inicialização:', err);
});
