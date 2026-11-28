const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');

const ALL_SOCIAL_COMMANDS = [
  'casar', 'aceitarcasamento', 'recusarcasamento', 'divorciar', 'meucasamento', 'festacasamento',
  'namorar', 'terminar', 'anel', 'alianca', 'bodas', 'luademel',
  'melhoramigo', 'bff', 'adotarfilho', 'desadotar', 'familia', 'arvorefamiliar',
  'shipp', 'casal', 'compatibilidade', 'abracar', 'beijar', 'cafune',
  'tapa', 'piscar', 'elogiar', 'declarar', 'cartaamor', 'cartaamigo',
  'buque', 'chocolate', 'presentear', 'madrinha', 'padrinho', 'fama',
  'reputacao', 'darrep', 'rankcasais', 'ranksocial',
  'almagemea', 'promessa', 'segredodois', 'encontro', 'jantar',
  'passeioparis', 'olhar', 'sorrir', 'dedicar', 'homenagem'
];

function getSocial(db, userId, pushName) {
  if (!db[userId]) {
    db[userId] = {
      id: userId,
      nome: pushName,
      conjuge: null,
      pedidoDe: null,
      namorado: null,
      bff: null,
      filhos: [],
      rep: 0,
      carinho: 0,
      casadoEm: null
    };
  }
  db[userId].nome = pushName;
  return db[userId];
}

function pegarAlvo(msg, args) {
  const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0];
  const quotedParticipant = msg.message?.extendedTextMessage?.contextInfo?.participant;
  const targetId = mentioned || quotedParticipant || null;
  const targetName = args.join(' ').replace(/@\d+/g, '').trim() || (targetId ? `@${targetId.split('@')[0]}` : 'alguém especial');
  return { targetId, targetName };
}

async function handleSocial(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_SOCIAL_COMMANDS.includes(cmd)) return false;

  const db = loadDB('social_db', {});
  const u = getSocial(db, sender, pushName);
  const { targetId, targetName } = pegarAlvo(msg, args);
  const mentions = targetId ? [targetId] : [];

  if (cmd === 'casar') {
    if (!targetId || targetId === sender) {
      await sock.sendMessage(from, { text: decorarNatal('💍 PEDIDO DE CASAMENTO', 'Marque ou responda a pessoa com quem deseja casar!\n📌 Exemplo: *!casar @pessoa*') }, { quoted: msg });
      return true;
    }
    const alvo = getSocial(db, targetId, targetName);
    alvo.pedidoDe = { id: sender, nome: pushName };
    saveDB('social_db', db);
    await sock.sendMessage(from, {
      text: decorarNatal('💍 PEDIDO DE CASAMENTO SOB A NEVE!', `💖 *${pushName}* se ajoelhou com um anel brilhante e pediu @${targetId.split('@')[0]} em casamento!\n\n✅ Responda com *!aceitarcasamento* ou ❌ *!recusarcasamento*!`),
      mentions
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'aceitarcasamento') {
    if (!u.pedidoDe) {
      await sock.sendMessage(from, { text: decorarNatal('💍 CASAMENTO', 'Você não tem nenhum pedido de casamento pendente no momento!') }, { quoted: msg });
      return true;
    }
    const parceiro = getSocial(db, u.pedidoDe.id, u.pedidoDe.nome);
    u.conjuge = { id: parceiro.id, nome: parceiro.nome };
    parceiro.conjuge = { id: sender, nome: pushName };
    u.casadoEm = new Date().toLocaleDateString('pt-BR');
    parceiro.casadoEm = u.casadoEm;
    u.pedidoDe = null;
    u.carinho += 50;
    parceiro.carinho += 50;
    saveDB('social_db', db);
    await sock.sendMessage(from, {
      text: decorarNatal('💒 RECÉM-CASADOS DE NATAL!', `🎉💍 *${pushName}* e *${parceiro.nome}* disseram SIM diante de todo o grupo!\n🥂 Que comece a festa com *!festacasamento*!`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'recusarcasamento') {
    u.pedidoDe = null;
    saveDB('social_db', db);
    await sock.sendMessage(from, { text: decorarNatal('💔 PEDIDO RECUSADO', `*${pushName}* preferiu continuar solteiro(a) neste Natal!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'divorciar') {
    if (!u.conjuge) {
      await sock.sendMessage(from, { text: decorarNatal('💔 DIVÓRCIO', 'Você nem está casado(a)!') }, { quoted: msg });
      return true;
    }
    const ex = db[u.conjuge.id];
    const exNome = u.conjuge.nome;
    if (ex) ex.conjuge = null;
    u.conjuge = null;
    saveDB('social_db', db);
    await sock.sendMessage(from, { text: decorarNatal('📜 DIVÓRCIO ASSINADO', `*${pushName}* e *${exNome}* seguiram caminhos separados com respeito.`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'meucasamento' || cmd === 'familia' || cmd === 'arvorefamiliar') {
    await sock.sendMessage(from, {
      text: decorarNatal(
        `🏡 FAMÍLIA & SOCIAL DE ${pushName.toUpperCase()}`,
        `💍 *Casado(a) com:* ${u.conjuge ? `${u.conjuge.nome} (desde ${u.casadoEm || 'hoje'})` : 'Solteiro(a)'}\n` +
        `💕 *Namorando:* ${u.namorado || 'Ninguém'}\n` +
        `🤝 *Melhor Amigo (BFF):* ${u.bff || 'Não definido (!melhoramigo)'}\n` +
        `👶 *Filhos Adotados (${u.filhos.length}):* ${u.filhos.join(', ') || 'Nenhum (!adotarfilho)'}\n` +
        `⭐ *Reputação:* ${u.rep} | ❤️ *Carinho:* ${u.carinho}`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'namorar') {
    u.namorado = targetName;
    saveDB('social_db', db);
    await sock.sendMessage(from, { text: decorarNatal('💕 NOVO NAMORO!', `💘 *${pushName}* agora está namorando *${targetName}*! Felicidades ao casal!`), mentions }, { quoted: msg });
    return true;
  }
  if (cmd === 'terminar') {
    u.namorado = null;
    saveDB('social_db', db);
    await sock.sendMessage(from, { text: decorarNatal('💔 SOLTEIRO(A) NOVAMENTE', `*${pushName}* terminou o namoro!`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'melhoramigo' || cmd === 'bff') {
    u.bff = targetName;
    saveDB('social_db', db);
    await sock.sendMessage(from, { text: decorarNatal('🤝 MELHORES AMIGOS!', `✨ *${pushName}* definiu *${targetName}* como seu Melhor Amigo (BFF) oficial!`), mentions }, { quoted: msg });
    return true;
  }
  if (cmd === 'adotarfilho') {
    if (!u.filhos.includes(targetName)) u.filhos.push(targetName);
    saveDB('social_db', db);
    await sock.sendMessage(from, { text: decorarNatal('👶 ADOÇÃO OFICIAL!', `🏡 *${pushName}* adotou *${targetName}* na árvore familiar do grupo!`), mentions }, { quoted: msg });
    return true;
  }
  if (cmd === 'desadotar') {
    u.filhos = u.filhos.filter(x => x !== targetName);
    saveDB('social_db', db);
    await sock.sendMessage(from, { text: decorarNatal('🏡 FAMÍLIA ATUALIZADA', `Lista de filhos atualizada!`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'darrep') {
    if (targetId && targetId !== sender) {
      const alvo = getSocial(db, targetId, targetName);
      alvo.rep += 1;
      saveDB('social_db', db);
      await sock.sendMessage(from, { text: decorarNatal('⭐ +1 REPUTAÇÃO!', `✨ *${pushName}* deu +1 ponto de reputação para @${targetId.split('@')[0]} (Total: ${alvo.rep})!`), mentions }, { quoted: msg });
      return true;
    }
    await sock.sendMessage(from, { text: decorarNatal('⭐ REPUTAÇÃO', 'Marque um amigo para dar +1 de reputação! Ex: *!darrep @amigo*') }, { quoted: msg });
    return true;
  }

  if (cmd === 'shipp' || cmd === 'casal' || cmd === 'compatibilidade') {
    const pct = Math.floor(Math.random() * 101);
    const barra = '❤️'.repeat(Math.round(pct / 20)) + '🤍'.repeat(5 - Math.round(pct / 20));
    await sock.sendMessage(from, {
      text: decorarNatal('💘 MEDIDOR DE SHIPP NATALINO', `✨ *${pushName}* + *${targetName}*\n${barra} *${pct}%*\n${pct >= 80 ? '🔥 Alma gêmea detectada sob o visco!' : pct >= 50 ? '😊 Grande chance de dar namoro!' : '🤝 Melhor amizade linda!'}`),
      mentions
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'rankcasais' || cmd === 'ranksocial') {
    const entries = Object.entries(db).sort((a, b) => (b[1].rep * 5 + b[1].carinho) - (a[1].rep * 5 + a[1].carinho)).slice(0, 10);
    const mentions = entries.map(([id]) => id);
    const txt = entries.length
      ? entries.map(([id, x], i) => `${i + 1}º ♡ @${id.split('@')[0]} — ★ ${x.rep} rep │ ♡ ${x.carinho} carinho ${x.conjuge ? `(${x.conjuge.nome})` : ''}`).join('\n')
      : 'Use os comandos sociais para entrar no ranking!';
    await sock.sendMessage(from, { text: decorarNatal('Ranking Social do Grupo', txt), mentions }, { quoted: msg });
    return true;
  }

  u.carinho += 5;
  saveDB('social_db', db);
  const acoes = {
    abracar: `🤗 *${pushName}* deu um abraço quentinho de Natal em *${targetName}*!`,
    beijar: `💋 *${pushName}* deu um beijo carinhoso em *${targetName}*!`,
    cafune: `🥰 *${pushName}* fez um cafuné relaxante em *${targetName}*!`,
    tapa: `✋ *${pushName}* deu um tapinha de brincadeira em *${targetName}*!`,
    piscar: `😉 *${pushName}* deu aquela piscadinha estilosa para *${targetName}*!`,
    elogiar: `🌟 *${pushName}* elogiou *${targetName}*: _"${escolher(['Você ilumina qualquer conversa!', 'Sua energia é incrível!', 'Melhor pessoa do grupo sem discussão!'])}"_`,
    declarar: `💌 *${pushName}* se declarou para *${targetName}* diante da árvore de Natal!`,
    cartaamor: `💌 Carta romântica selada com lacre vermelho enviada para *${targetName}*!`,
    cartaamigo: `✉️ Cartão de Natal de amizade verdadeira entregue para *${targetName}*!`,
    buque: `💐 *${pushName}* entregou um buquê de rosas natalinas para *${targetName}*!`,
    chocolate: `🍫 *${pushName}* dividiu uma caixa de chocolates suíços com *${targetName}*!`,
    presentear: `🎁 *${pushName}* entregou um presente embrulhado com laço dourado para *${targetName}*!`,
    festacasamento: `🥂🎂 *FESTA DE CASAMENTO LIBERADA!* Música alta, bolo de 5 andares e chuva de flocos brilhantes!`,
    luademel: `✈️🗼 Lua de mel mágica em Paris nevada reservada com vista para a Torre Eiffel!`
  };

  await sock.sendMessage(from, { text: decorarNatal(`💖 SOCIAL: ${cmd.toUpperCase()}`, acoes[cmd] || `✨ *${pushName}* interagiu com *${targetName}*! (+5 Carinho)`), mentions }, { quoted: msg });
  return true;
}

module.exports = { handleSocial, ALL_SOCIAL_COMMANDS };
