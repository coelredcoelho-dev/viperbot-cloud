const dataV30 = require('../data/brincadeiras_v30.json');
const { decorarNatal, escolher, barraProgresso } = require('../utils/natal');
const { resolverNomeLimpo } = require('../utils/jidResolver');

const ACOES_MAP = new Map(dataV30.acoes.map(([cmd, tit, tpl]) => [cmd, { tit, tpl }]));
const MED_MAP = new Map(dataV30.medidores.map(([cmd, tit, desc]) => [cmd, { tit, desc }]));
const DIN_MAP = new Map(dataV30.dinamicas.map(([cmd, tit, lista]) => [cmd, { tit, lista }]));

const ALL_BRINCADEIRAS_V30_COMMANDS = [
  ...ACOES_MAP.keys(),
  ...MED_MAP.keys(),
  ...DIN_MAP.keys()
];

async function handleBrincadeirasV30(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_BRINCADEIRAS_V30_COMMANDS.includes(cmd)) return false;

  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const qInfo = m?.extendedTextMessage?.contextInfo;
  const mentioned = qInfo?.mentionedJid?.[0] || qInfo?.participant || null;
  const userNome = resolverNomeLimpo(sender, pushName);
  const textoArg = args.join(' ').replace(/@\d+/g, '').trim();
  const alvoNome = mentioned ? resolverNomeLimpo(mentioned, 'Amigo(a)') : (textoArg || userNome);
  const mentions = mentioned ? [sender, mentioned] : [sender];

  if (ACOES_MAP.has(cmd)) {
    const info = ACOES_MAP.get(cmd);
    const corpo = info.tpl
      .replace(/\{user\}/g, `*${userNome}*`)
      .replace(/\{alvo\}/g, `*${alvoNome}*`);
    await sock.sendMessage(from, {
      text: decorarNatal(info.tit, corpo),
      mentions
    }, { quoted: msg });
    return true;
  }

  if (MED_MAP.has(cmd)) {
    const info = MED_MAP.get(cmd);
    const pct = Math.floor(Math.random() * 101);
    const barra = barraProgresso(pct, 100, 10);
    const nivel = pct >= 85 ? 'NÍVEL LENDÁRIO!! 🔥' : pct >= 55 ? 'Bem alto hoje! ✨' : pct >= 25 ? 'Equilibrado 👌' : 'Quase zerado 😌';
    const corpo =
      `▸ *Alvo:* *${alvoNome}*\n` +
      `▸ *Resultado:* ${barra}\n` +
      `▸ *Diagnóstico:* *${pct}%* de ${info.desc} — _${nivel}_`;
    await sock.sendMessage(from, {
      text: decorarNatal(info.tit, corpo),
      mentions
    }, { quoted: msg });
    return true;
  }

  if (DIN_MAP.has(cmd)) {
    const info = DIN_MAP.get(cmd);
    const frase = escolher(info.lista)
      .replace(/\{user\}/g, `*${userNome}*`)
      .replace(/\{alvo\}/g, `*${alvoNome}*`);
    await sock.sendMessage(from, {
      text: decorarNatal(info.tit, frase),
      mentions
    }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = { handleBrincadeirasV30, ALL_BRINCADEIRAS_V30_COMMANDS };
