const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal } = require('../utils/natal');
const { resolverJidUnificado, resolverNomeLimpo } = require('../utils/jidResolver');
const { gerarCardJogoV42 } = require('../utils/cardsV42');
const jogosData = require('../data/jogos100_v42.json');

const JOGO_MAP = new Map(jogosData.map(j => [j.cmd, j]));
const ALL_JOGOS_100_V42_COMMANDS = jogosData.map(j => j.cmd);

async function escolherRivalGrupo(sock, from, sender, mentioned) {
  if (mentioned && mentioned !== sender) return mentioned;
  if (from.endsWith('@g.us')) {
    try {
      const meta = await sock.groupMetadata(from);
      const outros = (meta?.participants || []).map(p => p.id).filter(id => id && id !== sender);
      if (outros.length) return outros[Math.floor(Math.random() * outros.length)];
    } catch {}
  }
  return null;
}

async function handleJogos100V42(cmd, ctx) {
  const jogo = JOGO_MAP.get(cmd);
  if (!jogo) return false;

  const { sock, from, msg, sender, pushName } = ctx;
  const unif = resolverJidUnificado(sender) || sender;
  const nome = resolverNomeLimpo(sender, pushName);
  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const qInfo = m?.extendedTextMessage?.contextInfo;
  const mentioned = qInfo?.mentionedJid?.[0] || qInfo?.participant || null;

  let rivalJid = null;
  let rivalNome = '';
  if (jogo.vs) {
    rivalJid = await escolherRivalGrupo(sock, from, sender, mentioned);
    rivalNome = rivalJid ? resolverNomeLimpo(rivalJid, 'Desafiante') : 'Desafiante Pro';
  }

  const venceu = Math.random() < 0.62;
  const pct = venceu ? Math.floor(Math.random() * 28) + 73 : Math.floor(Math.random() * 42) + 15;
  const pontos = venceu ? Math.floor(Math.random() * 35) + 25 : 8;
  const golds = venceu ? Math.floor(Math.random() * 180) + 120 : 25;

  // Salva pontos & Golds
  const pDb = loadDB('pontos_jogos_v41', {});
  if (!pDb[unif]) pDb[unif] = { nome, pts: 0, vitorias: 0 };
  pDb[unif].nome = nome;
  pDb[unif].pts += pontos;
  if (venceu) pDb[unif].vitorias += 1;
  saveDB('pontos_jogos_v41', pDb);

  const gdb = loadDB('golds_vida', {});
  if (!gdb[unif]) gdb[unif] = { id: unif, nome, carteira: 500, banco: 250 };
  gdb[unif].carteira = (gdb[unif].carteira || 0) + golds;
  saveDB('golds_vida', gdb);

  const descFinal = (venceu ? jogo.win : jogo.lose).replace(/\{rival\}/g, rivalNome || 'o rival');

  let av1 = null, av2 = null;
  try { av1 = await sock.profilePictureUrl(sender, 'image'); } catch {}
  if (rivalJid) { try { av2 = await sock.profilePictureUrl(rivalJid, 'image'); } catch {} }

  let card = null;
  try {
    card = await gerarCardJogoV42({
      titulo: jogo.titulo,
      categoria: jogo.cat,
      jogador: nome,
      rival: rivalNome,
      resultado: venceu ? 'VITÓRIA!' : 'QUASE LÁ!',
      descricao: descFinal,
      pontos,
      golds,
      pct,
      venceu,
      avatarUrl: av1,
      rivalAvatarUrl: av2
    });
  } catch {}

  const mentions = rivalJid ? [sender, rivalJid] : [sender];
  const cap = decorarNatal(
    `🎮 ${jogo.titulo} · ${venceu ? 'VITÓRIA!' : 'TENTE NOVAMENTE!'}`,
    `👤 *Jogador:* *${nome}*${rivalNome ? `  🆚  *${rivalNome}*` : ''}\n` +
    `📜 ${descFinal}\n` +
    `🏆 *+${pontos} Pontos*  │  🪙 *+${golds} Golds*  │  📊 *${pct}%*`
  );
  await sock.sendMessage(from, card ? { image: card, caption: cap, mentions } : { text: cap, mentions }, { quoted: msg });
  return true;
}

module.exports = {
  handleJogos100V42,
  ALL_JOGOS_100_V42_COMMANDS
};
