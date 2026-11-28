const { loadDB, saveDB } = require('./db');

const DEFAULTS_PERS = {
  nomeBot: 'ViperBot · ∞',
  subtitulo: 'Tempo Ressonado · Edição de Inverno',
  dono: 'Coelred',
  prefixo: '!',
  moldura: 'viper', // viper | natal | coquette | dark | paris
  emojiPadrao: '',
  fotoMenuPath: null,
  audioMenuPath: null,
  bemvindoMsg: '୨ৎ Bem-vindo(a), {user}, ao grupo *{grupo}*! Digite *!menu* ou *!ajuda* para começar.',
  despedidaMsg: '𓂃 ࣪˖ {user} saiu do grupo *{grupo}*. Até a próxima melodia!'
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
  getGroupSettings,
  updateGroupSettings,
  resetGroupPers
};
