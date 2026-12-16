const { decorarNatal, escolher } = require('../utils/natal');
const { resolverNomeLimpo } = require('../utils/jidResolver');
const { gerarCardBrincadeiraV42 } = require('../utils/cardsV42');
const exp500Data = require('../data/expansao500_v43.json');

const MAP_EXP500 = new Map(exp500Data.map(x => [x.cmd, x]));
const ALL_EXP500_V43_COMMANDS = exp500Data.map(x => x.cmd);

const POOLS_500 = {
  presente: ['uma caixa gigante de chocolates artesanais 🍫', 'um fone bluetooth futurístico 🎧', 'um vale-viagem surpresa ✈️', 'um moletom natalino super quentinho 🧣', 'uma guitarra acústica edição especial 🎸', 'um kit gamer neon 🎮', 'uma cesta cheia de biscoitos e doces 🍪'],
  ceia: ['peru assado douradinho 🍗', 'rabanada com canela 🍞', 'chocotone trufado 🍰', 'farofa crocante especial 🥘', 'salpicão caprichado 🥗', 'pavê de chocolate cremoso 🍮'],
  cor: ['Verde Pinheiro 🌲', 'Dourado Estrela ⭐', 'Turquesa Gelo ❄️', 'Vermelho Natal 🎅', 'Azul Meia-Noite 🌌', 'Violeta Aurora 🟣'],
  simnao: ['SIM, com certeza! ✅', 'NÃO, melhor repensar! ❌', 'COM CERTEZA ABSOLUTA! 🌟', 'Sinais apontam que SIM! ✨', 'Melhor esperar um pouco! ⏳'],
  projeto: ['NovaAurora', 'ViperCloud', 'EstrelaLab', 'PixelPulse', 'FrostCore', 'LuminaTech', 'NebulaHub'],
  paleta: ['#04131c · #48f5c7 · #facc15', '#1b0b12 · #f43f5e · #fde047', '#071c2b · #38bdf8 · #c084fc', '#052218 · #4ade80 · #f8fafc']
};

async function handleExpansao500V43(cmd, ctx) {
  const item = MAP_EXP500.get(cmd);
  if (!item) return false;

  const { sock, from, msg, sender, pushName } = ctx;
  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const qInfo = m?.extendedTextMessage?.contextInfo;
  const mentioned = qInfo?.mentionedJid?.[0] || qInfo?.participant || null;

  let alvoJid = mentioned;
  if (!alvoJid && item.tpl.includes('{alvo}') && from.endsWith('@g.us')) {
    try {
      const meta = await sock.groupMetadata(from);
      const outros = (meta?.participants || []).map(p => p.id).filter(id => id && id !== sender);
      if (outros.length) alvoJid = escolher(outros);
    } catch {}
  }

  const user = resolverNomeLimpo(sender, pushName);
  const alvo = alvoJid ? resolverNomeLimpo(alvoJid, 'Amigo') : 'o grupo todo';
  const pct = Math.floor(Math.random() * 101);
  const pct2 = 100 - pct;
  const num = Math.floor(Math.random() * 90) + 10;
  const nota = (Math.random() * 3.5 + 6.5).toFixed(1);
  const pin = String(Math.floor(100000 + Math.random() * 899999));
  const letra = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.floor(Math.random() * 26)];

  let texto = item.tpl
    .replace(/\{user\}/g, user)
    .replace(/\{alvo\}/g, alvo)
    .replace(/\{pct\}/g, String(pct))
    .replace(/\{pct2\}/g, String(pct2))
    .replace(/\{num\}/g, String(num))
    .replace(/\{min\}/g, String(Math.max(1, Math.round(num / 20))))
    .replace(/\{nota\}/g, nota)
    .replace(/\{pin\}/g, pin)
    .replace(/\{letra\}/g, letra);

  for (const [k, arr] of Object.entries(POOLS_500)) {
    texto = texto.replace(new RegExp(`\\{${k}\\}`, 'g'), escolher(arr));
  }

  const mentions = alvoJid ? [sender, alvoJid] : [sender];

  if (['NATAL', 'SOCIAL', 'RPG_GERAL'].includes(item.cat)) {
    let av1 = null, av2 = null;
    try { av1 = await sock.profilePictureUrl(sender, 'image'); } catch {}
    if (alvoJid && item.tpl.includes('{alvo}')) { try { av2 = await sock.profilePictureUrl(alvoJid, 'image'); } catch {} }
    const coresCat = {
      NATAL: ['#48f5c7', '#f43f5e'],
      SOCIAL: ['#facc15', '#38bdf8'],
      RPG_GERAL: ['#c084fc', '#48f5c7']
    }[item.cat];
    let card = null;
    try {
      card = await gerarCardBrincadeiraV42({
        titulo: item.titulo,
        subtitulo: `VIPERBOT NATAL · ${item.cat.replace('_', ' ')}`,
        nome1: user,
        nome2: (alvoJid && item.tpl.includes('{alvo}')) ? alvo : '',
        resultado: texto,
        nota: item.tpl.includes('{pct}') ? `${pct}%` : '',
        av1Url: av1,
        av2Url: av2,
        cor1: coresCat[0],
        cor2: coresCat[1]
      });
    } catch {}
    const cap = decorarNatal(`🎄 ${item.titulo}`, texto);
    await sock.sendMessage(from, card ? { image: card, caption: cap, mentions } : { text: cap, mentions }, { quoted: msg });
    return true;
  }

  await sock.sendMessage(from, { text: decorarNatal(`❄️ ${item.titulo}`, texto), mentions }, { quoted: msg });
  return true;
}

module.exports = {
  handleExpansao500V43,
  ALL_EXP500_V43_COMMANDS
};
