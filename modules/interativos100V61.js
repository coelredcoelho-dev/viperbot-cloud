const DATA_100 = require('../data/interativos100_v61.json');
const { decorarNatal, escolher } = require('../utils/natal');
const { resolverNomeLimpo } = require('../utils/jidResolver');
const { gerarCardScannerNeonV33 } = require('../utils/cardsV33');
const { gerarCardBrincadeiraV42 } = require('../utils/cardsV42');

const CMD_MAP_100 = new Map(DATA_100.map(x => [x.cmd, x]));
const ALL_INTERATIVOS_100_V61_COMMANDS = DATA_100.map(x => x.cmd);

async function pegarAv(sock, jid) {
  if (!jid) return null;
  try { return await Promise.race([sock.profilePictureUrl(jid, 'image'), new Promise(r => setTimeout(() => r(null), 900))]); } catch { return null; }
}
async function sortearParticipantesReais(sock, from, sender, qtd = 1, excluirSender = false) {
  if (!from || !from.endsWith('@g.us')) return [sender];
  try {
    const meta = await sock.groupMetadata(from);
    let ids = (meta?.participants || []).map(p => p.id).filter(Boolean);
    if (excluirSender && ids.length > qtd) ids = ids.filter(id => id !== sender);
    ids.sort(() => Math.random() - 0.5);
    return ids.slice(0, qtd);
  } catch { return [sender]; }
}

async function handleInterativos100V61(cmd, ctx) {
  const item = CMD_MAP_100.get(cmd);
  if (!item) return false;
  const { sock, from, msg, sender, pushName, args } = ctx;
  const nome = resolverNomeLimpo(sender, pushName);
  const textoArg = args.join(' ').trim();
  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const qInfo = m?.extendedTextMessage?.contextInfo;
  const mentioned = qInfo?.mentionedJid?.[0] || qInfo?.participant || null;

  if (item.tipo === 'poll') {
    await sock.sendMessage(from, { poll: { name: `${item.ico} ${item.tit}`, values: item.payload, selectableCount: 1 } }, { quoted: msg });
    return true;
  }
  if (item.tipo === 'scanner') {
    const alvo = mentioned || sender;
    const alvoNome = mentioned ? resolverNomeLimpo(alvo, 'Membro') : nome;
    const pct = Math.floor(Math.random() * 101);
    const av = await pegarAv(sock, alvo);
    const comentario = pct >= 85 ? 'Nível lendário — entregou 100% na New Era!' : pct >= 55 ? 'Mandando super bem e chamando atenção!' : pct >= 25 ? 'Na média tranquila, cheio de potencial!' : 'Modo econômico ativado hoje — recarrega no sol!';
    const card = await gerarCardScannerNeonV33({ titulo: item.tit, nome: alvoNome, porcentagem: pct, comentario, avatarUrl: av, corAcento: item.payload }).catch(() => null);
    const cap = decorarNatal(`${item.ico} ${item.tit}`, `👤 *${alvoNome}* marcou *${pct}%*!\n💬 _${comentario}_`);
    await sock.sendMessage(from, card ? { image: card, caption: cap, mentions: [alvo] } : { text: cap, mentions: [alvo] }, { quoted: msg });
    return true;
  }
  if (item.tipo === 'dupla') {
    const sorteado = mentioned || (await sortearParticipantesReais(sock, from, sender, 1, true))[0] || sender;
    const n2 = resolverNomeLimpo(sorteado, 'Membro');
    const [av1, av2] = await Promise.all([pegarAv(sock, sender), pegarAv(sock, sorteado)]);
    const pct = Math.floor(Math.random() * 31) + 70;
    const frase = `${nome} ${item.payload} ${n2}!`;
    const card = await gerarCardBrincadeiraV42({ titulo: item.tit.toUpperCase(), subtitulo: 'INTERAÇÃO DO GRUPO · VIPERSUN', nome1: nome, nome2: n2, resultado: frase, nota: `${pct}%`, av1Url: av1, av2Url: av2, cor1: '#f97316', cor2: '#facc15' }).catch(() => null);
    const cap = decorarNatal(`${item.ico} ${item.tit}`, `✨ *${nome}* ${item.payload} @${sorteado.split('@')[0]}!\n🔥 *Sintonia:* *${pct}%*`);
    await sock.sendMessage(from, card ? { image: card, caption: cap, mentions: [sender, sorteado] } : { text: cap, mentions: [sender, sorteado] }, { quoted: msg });
    return true;
  }
  if (item.tipo === 'trio') {
    const extras = await sortearParticipantesReais(sock, from, sender, 2, true);
    const todos = [...new Set([sender, ...extras])];
    const lista = todos.map((j, i) => `${['🥇', '🥈', '🥉'][i % 3]} @${j.split('@')[0]}`).join('\n');
    await sock.sendMessage(from, { text: decorarNatal(`${item.ico} ${item.tit}`, `✨ *${nome}* ${item.payload}:\n\n${lista}`), mentions: todos }, { quoted: msg });
    return true;
  }
  if (item.tipo === 'acao') {
    const alvo = mentioned || (await sortearParticipantesReais(sock, from, sender, 1, true))[0] || sender;
    await sock.sendMessage(from, { text: decorarNatal(`${item.ico} ${item.tit}`, `✨ *${nome}* ${item.payload} @${alvo.split('@')[0]}!`), mentions: [sender, alvo] }, { quoted: msg });
    return true;
  }
  if (item.tipo === 'duelo') {
    const alvo = mentioned || (await sortearParticipantesReais(sock, from, sender, 1, true))[0] || sender;
    const n2 = resolverNomeLimpo(alvo, 'Membro');
    const r1 = Math.floor(Math.random() * 20) + 1, r2 = Math.floor(Math.random() * 20) + 1;
    const vencedorJid = r1 >= r2 ? sender : alvo, vencedorNome = r1 >= r2 ? nome : n2;
    let bonusEst = '';
    try {
      const { adicionarEstrelasGrupo } = require('./sistemaEstrelasV61');
      if (adicionarEstrelasGrupo(from, vencedorJid, vencedorNome, 2, 'destaque')) bonusEst = `\n⭐ *${vencedorNome}* ganhou *+2 ⭐* (Destaque) pela vitória!`;
    } catch {}
    await sock.sendMessage(from, { text: decorarNatal(`${item.ico} ${item.tit}`, `⚔️ *${nome}* ${item.payload} @${alvo.split('@')[0]}!\n\n🎲 *${nome}:* *${r1}*  ×  *${n2}:* *${r2}*\n🏆 *Vencedor(a):* *${vencedorNome}*!${bonusEst}`), mentions: [sender, alvo] }, { quoted: msg });
    return true;
  }
  if (item.tipo === 'premio') {
    const alvo = mentioned || (await sortearParticipantesReais(sock, from, sender, 1, false))[0] || sender;
    await sock.sendMessage(from, { text: decorarNatal(`${item.ico} ${item.tit}`, `🎉 Parabéns @${alvo.split('@')[0]}! Você ${item.payload}`), mentions: [alvo] }, { quoted: msg });
    return true;
  }
  if (['oraculo', 'roda', 'aventura'].includes(item.tipo)) {
    const escolhido = Array.isArray(item.payload) ? escolher(item.payload) : String(item.payload);
    const corpo = item.tipo === 'aventura' ? `🧭 *${nome}* ${escolhido}` : (item.tipo === 'roda' ? `💬 *Para o grupo responder:*\n${escolhido}` : `✨ *Para ${nome}:*\n${escolhido}`);
    await sock.sendMessage(from, { text: decorarNatal(`${item.ico} ${item.tit}`, corpo) }, { quoted: msg });
    return true;
  }
  const extra = textoArg ? `\n📝 _"${textoArg}"_` : '';
  await sock.sendMessage(from, { text: decorarNatal(`${item.ico} ${item.tit}`, `✨ *${nome}* ${item.payload}${extra}`) }, { quoted: msg });
  return true;
}

module.exports = { ALL_INTERATIVOS_100_V61_COMMANDS, DATA_100, handleInterativos100V61 };
