const { loadDB, saveDB } = require('./db');

const TEMAS_CARDS_GRUPO = {
  viper:         ['#061822', '#0f4c5c', '#48f5c7'],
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

const DEFAULTS_PERS = {
  temaPrincipal: 'viperion', // 'viperion' | 'intergalactic'
  audioPreset: 'pablo',      // 'pablo' | 'viperion'
  nomeBot: 'ViperBot · ∞',
  subtitulo: 'Tempo Ressonado · Edição Suprema',
  dono: 'Coelred',
  prefixo: '!',
  moldura: 'viper',          // viper | intergalactic | natal | coquette | dark | paris | chrysalis | sakura | cyber | realeza | estrela
  temaCards: 'viper',
  corGrupo: '',
  fonteTitulo: 'boldScript', // boldScript | boldItalic | script | serifBold | smallCaps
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
  bemvindoMsg: '୨ৎ Bem-vindo(a), {user}, ao grupo *{grupo}*! Digite *!menu* ou *!ajuda* para começar.',
  despedidaMsg: '𓂃 ࣪˖ {user} saiu do grupo *{grupo}*. Até a próxima!'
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
  return {
    pers: { ...DEFAULTS_PERS, ...(cur.pers || {}) },
    auto: { ...DEFAULTS_AUTO, ...(cur.auto || {}) }
  };
}

function updateGroupSettings(jid, section, patch) {
  const db = loadDB('grupos_personalizacao', {});
  if (!db[jid]) db[jid] = { pers: { ...DEFAULTS_PERS }, auto: { ...DEFAULTS_AUTO } };
  db[jid][section] = { ...(db[jid][section] || {}), ...patch };
  saveDB('grupos_personalizacao', db);
  return db[jid];
}

function resetGroupPers(jid) {
  const db = loadDB('grupos_personalizacao', {});
  if (!db[jid]) db[jid] = { pers: { ...DEFAULTS_PERS }, auto: { ...DEFAULTS_AUTO } };
  else db[jid].pers = { ...DEFAULTS_PERS };
  saveDB('grupos_personalizacao', db);
  return db[jid].pers;
}

module.exports = {
  DEFAULTS_PERS,
  DEFAULTS_AUTO,
  TEMAS_CARDS_GRUPO,
  getGroupSettings,
  updateGroupSettings,
  resetGroupPers
};
