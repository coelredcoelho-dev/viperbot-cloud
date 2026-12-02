const expData = require('../data/expansao_v20.json');
const { decorarNatal, escolher, aplicarFonte } = require('../utils/natal');

const MAPA_V20 = new Map();
const V20_BY_CAT = {
  rpg_miraculous_v20: [],
  social_extras_v20: []
};

for (const [cat, arr] of Object.entries(expData)) {
  for (const [cmd, titulo, respostas] of arr) {
    MAPA_V20.set(cmd, { titulo, respostas });
    V20_BY_CAT[cat].push(cmd);
  }
}

const ALL_EXTRAS_V20_COMMANDS = [...MAPA_V20.keys()];

async function handleExtrasV20(cmd, ctx) {
  const { sock, from, msg, pushName, args } = ctx;
  if (!MAPA_V20.has(cmd)) return false;

  const textoArg = args.join(' ').trim();
  const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
    || msg.message?.extendedTextMessage?.contextInfo?.participant
    || null;
  const alvoTag = mentioned ? `@${mentioned.split('@')[0]}` : (textoArg || pushName);
  const mentions = mentioned ? [mentioned] : undefined;

  if (cmd === 'fonteestilo') {
    const t = textoArg || pushName;
    const corpo =
      `✦ *Bold Italic:* ${aplicarFonte(t, 'boldItalic')}\n` +
      `✦ *Script:* ${aplicarFonte(t, 'boldScript')}\n` +
      `✦ *Cursiva:* ${aplicarFonte(t, 'script')}\n` +
      `✦ *Serif Bold:* ${aplicarFonte(t, 'serifBold')}`;
    await sock.sendMessage(from, { text: decorarNatal('Gerador de Fontes Estilizadas', corpo) }, { quoted: msg });
    return true;
  }

  const item = MAPA_V20.get(cmd);
  const resp = escolher(item.respostas);
  const socialPrefix = ['abracovirtual', 'cafune', 'tocaai', 'brinde', 'piscadinha', 'aplaudir', 'coroavip'].includes(cmd);
  const corpoFinal = socialPrefix
    ? `✦ *${pushName}* ${resp}${mentioned ? `\n◈ *Para:* ${alvoTag}` : ''}`
    : (mentioned ? `✦ *Alvo:* ${alvoTag}\n◈ ${resp}` : `✦ *${pushName}:*\n◈ ${resp}`);

  await sock.sendMessage(from, {
    text: decorarNatal(item.titulo, corpoFinal),
    mentions
  }, { quoted: msg });
  return true;
}

module.exports = { handleExtrasV20, ALL_EXTRAS_V20_COMMANDS, V20_BY_CAT };
