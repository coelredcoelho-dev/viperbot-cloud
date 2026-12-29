const { loadDB, saveDB } = require('./db');

const TEMAS_CARDS_GRUPO = {
  vipersun:      ['#431407', '#c2410c', '#facc15'],
  verao:         ['#431407', '#ea580c', '#fde047'],
  tropical:      ['#431407', '#c2410c', '#fb923c'],
  viper:         ['#061822', '#0f4c5c', '#48f5c7'],
  viperion:      ['#061822', '#0f4c5c', '#48f5c7'],
  natal:         ['#1f070c', '#7f1d1d', '#facc15'],
  intergalactic: ['#070714', '#1e1338', '#c084fc'],
  roxo:          ['#140724', '#3b0764', '#c084fc'],
  rosa:          ['#2b0d1f', '#831843', '#f472b6'],
  ouro:          ['#1a1204', '#713f12', '#facc15'],
  oceano:        ['#061a2b', '#0c4a6e', '#38bdf8'],
  fogo:          ['#1f0704', '#7f1d1d', '#fb923c'],
  dark:          ['#09090b', '#18181b', '#e4e4e7'],
  sakura:        ['#2b0d1f', '#72264f', '#ffc8dd'],
  cyber:         ['#090d1e', '#1e1b4b', '#00f5d4'],
  esmeralda:     ['#052e16', '#065f46', '#4ade80']
};

function normalizarEraBot(raw) {
  const s = String(raw || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  if (/^(vipersun|sun|verao|tropical|praia|sol|laranja|amarelo|newera)$/.test(s)) return 'vipersun';
  if (/^(viperion|viper|normal|padrao|luka|cobra|classico)$/.test(s)) return 'viperion';
  if (/^(natal|christmas|neve|noel|inverno)$/.test(s)) return 'natal';
  if (/^(intergalactic|inter|ilha|galaxia)$/.test(s)) return 'intergalactic';
  return 'vipersun';
}

function getTemaGlobalBot() {
  try {
    const cfg = loadDB('tema_global_v60', { era: 'vipersun' });
    const e = String(cfg?.era || 'vipersun').toLowerCase();
    if (['vipersun', 'viperion', 'natal', 'intergalactic'].includes(e)) return e;
  } catch {}
  return 'vipersun';
}

function setTemaGlobalBot(era) {
  const e = normalizarEraBot(era);
  saveDB('tema_global_v60', { era: e, atualizadoEm: Date.now() });
  return e;
}

function defaultsPorEra(era) {
  const e = normalizarEraBot(era);
  if (e === 'natal') {
    return {
      temaPrincipal: 'natal',
      audioPreset: 'pablo',
      nomeBot: 'ViperBot · 🎄',
      subtitulo: 'Edição Especial de Natal · Tempo Ressonado',
      moldura: 'natal',
      temaCards: 'natal',
      corGrupo: '#facc15',
      webTema: 'natal'
    };
  }
  if (e === 'viperion') {
    return {
      temaPrincipal: 'viperion',
      audioPreset: 'viperion',
      nomeBot: 'ViperBot · ∞',
      subtitulo: 'Tempo Ressonado · Vibe Viperion',
      moldura: 'viper',
      temaCards: 'viper',
      corGrupo: '#48f5c7',
      webTema: 'viperion'
    };
  }
  if (e === 'intergalactic') {
    return {
      temaPrincipal: 'intergalactic',
      audioPreset: 'pablo',
      nomeBot: 'Intergalactic · ✦',
      subtitulo: 'Ilha das Estrelas · Férias na Intergalactic',
      moldura: 'intergalactic',
      temaCards: 'intergalactic',
      corGrupo: '#c084fc',
      webTema: 'intergalactic'
    };
  }
  return {
    temaPrincipal: 'vipersun',
    audioPreset: 'vipersun',
    nomeBot: 'ViperSun · ☀️',
    subtitulo: 'New Era Tropical · Praia, Sol & Verão',
    moldura: 'vipersun',
    temaCards: 'vipersun',
    corGrupo: '#f97316',
    webTema: 'vipersun'
  };
}

const DEFAULTS_PERS = {
  ...defaultsPorEra('vipersun'),
  dono: 'Coelred',
  prefixo: '!',
  fonteTitulo: 'boldScript',
  kaomojiFixo: '',
  nomeCasa: '',
  estiloTexto: 'padrao',
  rodapeExtra: '',
  regrasCustom: '',
  emojiPadrao: '',
  fotoMenuPath: null,
  audioMenuPath: null,
  fotoBemVindoPath: null,
  fotoDespedidaPath: null,
  corBalaoChat: '',
  temaChatTec: '',
  wallpaperChatPath: null,
  temaLivre: true,
  bemvindoMsg: '୨୧ Bem-vindo(a), {user}, ao grupo *{grupo}* na New Era *ViperSun* ☀️🌴! Digite *!menu* ou *!ajuda* para começar.',
  despedidaMsg: '𓂃 ࣪˖ {user} saiu do grupo *{grupo}*. Até o próximo pôr do sol! 🌅'
};

const DEFAULTS_AUTO = {
  botDesativado: false,
  levelDesativado: false,
  autoBoasVindas: false,
  autoDespedida: false,
  autoFigurinha: false,
  autoReacao: false,
  autoAntiLink: false,
  autoAntiFlood: false,
  autoResposta: false,
  autoAkuma: false,
  autoGolds: false,
  autoKwami: false
};

function getGroupSettings(jid) {
  const db = loadDB('grupos_personalizacao', {});
  const cur = db[jid] || {};
  const eraGlobal = getTemaGlobalBot();
  const baseEra = { ...DEFAULTS_PERS, ...defaultsPorEra(eraGlobal) };
  const persSalva = { ...(cur.pers || {}) };
  if (!persSalva.eraDefinidaV60) {
    Object.assign(persSalva, defaultsPorEra(eraGlobal));
  }
  return {
    pers: { ...baseEra, ...persSalva },
    auto: { ...DEFAULTS_AUTO, ...(cur.auto || {}) }
  };
}

function updateGroupSettings(jid, section, patch) {
  const db = loadDB('grupos_personalizacao', {});
  if (!db[jid]) db[jid] = { pers: { ...DEFAULTS_PERS, ...defaultsPorEra(getTemaGlobalBot()) }, auto: { ...DEFAULTS_AUTO } };
  db[jid][section] = { ...(db[jid][section] || {}), ...patch };
  saveDB('grupos_personalizacao', db);
  return db[jid];
}

function resetGroupPers(jid) {
  const db = loadDB('grupos_personalizacao', {});
  const eraGlobal = getTemaGlobalBot();
  if (!db[jid]) db[jid] = { pers: { ...DEFAULTS_PERS, ...defaultsPorEra(eraGlobal) }, auto: { ...DEFAULTS_AUTO } };
  else db[jid].pers = { ...DEFAULTS_PERS, ...defaultsPorEra(eraGlobal) };
  saveDB('grupos_personalizacao', db);
  return db[jid];
}

module.exports = {
  TEMAS_CARDS_GRUPO,
  DEFAULTS_PERS,
  DEFAULTS_AUTO,
  getTemaGlobalBot,
  setTemaGlobalBot,
  normalizarEraBot,
  defaultsPorEra,
  getGroupSettings,
  updateGroupSettings,
  resetGroupPers
};
