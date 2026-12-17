const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const p1 = require('../data/diversao_p1.json');
const p2 = require('../data/diversao_p2.json');
const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, barraProgresso } = require('../utils/natal');
const { enviarInterativo, botaoRapido } = require('../utils/interactive');
const { gerarMemeImagem, urlParaBuffer } = require('../utils/memes');
const { gerarCardForca, gerarCardTermo } = require('../utils/graphics');

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
}

/**
 * BARALHO SEM REPETIÇÃO: embaralha todos os 105+ índices e só reinicia quando TODOS já tiverem saído!
 */
function sacarSemRepetir(chaveDeck, lista) {
  const decks = loadDB('decks_sem_repetir', {});
  if (!Array.isArray(decks[chaveDeck]) || decks[chaveDeck].length === 0) {
    const idxs = Array.from({ length: lista.length }, (_, i) => i);
    for (let i = idxs.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [idxs[i], idxs[j]] = [idxs[j], idxs[i]];
    }
    decks[chaveDeck] = idxs;
  }
  const escolhidoIdx = decks[chaveDeck].pop();
  const restantes = decks[chaveDeck].length;
  saveDB('decks_sem_repetir', decks);
  return { item: lista[escolhidoIdx], restantes, total: lista.length };
}

function desembrulhar(raw) {
  let m = raw;
  if (!m) return null;
  if (m.ephemeralMessage?.message) m = m.ephemeralMessage.message;
  if (m.viewOnceMessage?.message) m = m.viewOnceMessage.message;
  if (m.viewOnceMessageV2?.message) m = m.viewOnceMessageV2.message;
  return m;
}

async function pegarFotoParaMeme(sock, msg, sender) {
  const m = desembrulhar(msg.message);
  const quoted = desembrulhar(m?.extendedTextMessage?.contextInfo?.quotedMessage);

  // 1. Foto enviada direto ou respondida
  const imgObj = m?.imageMessage || quoted?.imageMessage;
  if (imgObj) {
    const stream = await downloadContentFromMessage(imgObj, 'image');
    let buf = Buffer.from([]);
    for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);
    return { buffer: buf, nome: msg.pushName || 'Foto' };
  }

  // 2. Foto de perfil de alguém marcado (ou de quem mandou)
  const mentioned = m?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
    || m?.extendedTextMessage?.contextInfo?.participant
    || sender;
  let url = null;
  try { url = await sock.profilePictureUrl(mentioned, 'image'); } catch {}
  if (!url) return { buffer: null, nome: '@' + mentioned.split('@')[0] };
  const buf = await urlParaBuffer(url);
  return { buffer: buf, nome: mentioned === sender ? (msg.pushName || 'Você') : '@' + mentioned.split('@')[0] };
}

const BONECO_FORCA = [
  '  +---+\n  |   |\n      |\n      |\n      |\n=========',
  '  +---+\n  |   |\n  O   |\n      |\n      |\n=========',
  '  +---+\n  |   |\n  O   |\n  |   |\n      |\n=========',
  '  +---+\n  |   |\n  O   |\n /|   |\n      |\n=========',
  '  +---+\n  |   |\n  O   |\n /|\\  |\n      |\n=========',
  '  +---+\n  |   |\n  O   |\n /|\\  |\n /    |\n=========',
  '  +---+\n  |   |\n  O   |\n /|\\  |\n / \\  |\n========='
];

const ALL_ENTRETENIMENTO_COMMANDS = [
  // PPP (Pego, Penso ou Passo)
  'ppp', 'pppmembro', 'ppppego', 'ppppenso', 'ppppasso', 'ppprank',
  // Medidores com 100+ frases sem repetir
  'gado', 'sorte', 'ship', 'qi',
  // Verdade ou Desafio (105+ cada sem repetir)
  'verdade', 'desafio', 'voud', 'verdadeoudesafio',
  // Horóscopo & Tarot (108 + 105 sem repetir)
  'horoscopo', 'signos', 'tarot', 'cartadodia',
  // Gerador de Memes (foto ou foto de perfil marcada)
  'procurado', 'wanted', 'wasted', 'preso', 'jail', 'triggered', 'lenda', 'mito', 'gadofoto', 'lixo', 'meme',
  // Adivinhação + Quiz & Trivia (105+ cada sem repetir + resposta automática no chat!)
  'forca', 'letra', 'chutarforca',
  'termo', 'tentar',
  'quemsoueu', 'adivinhaemoji', 'emojifilme', 'emojimusica',
  'quiz', 'trivia', 'revelar', 'rankadivinha'
];

function pontuarAdivinha(userId, nome, pts = 20) {
  const db = loadDB('adivinha_rank', {});
  if (!db[userId]) db[userId] = { nome, pts: 0, acertos: 0 };
  db[userId].nome = nome;
  db[userId].pts += pts;
  db[userId].acertos += 1;
  saveDB('adivinha_rank', db);
  return db[userId];
}

/**
 * VERIFICAÇÃO AUTOMÁTICA DE RESPOSTA NO CHAT (SEM PRECISAR DE COMANDO!):
 * Assim que alguém escreve uma tentativa para Quem Sou Eu, Adivinha por Emojis ou Quiz/Trivia,
 * o bot confere na hora e já anuncia se acertou ou revela a resposta certa!
 */

function distanciaLevenshtein(a, b) {
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function limparArtigosQuiz(s) {
  return String(s || '')
    .replace(/^(o|a|os|as|um|uma|uns|umas|do|da|de)\s+/i, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function avaliarAproximacaoQuiz(tentativaNorm, respostaRaw) {
  const t = limparArtigosQuiz(tentativaNorm);
  const r = limparArtigosQuiz(norm(respostaRaw));
  if (!t || !r) return { ok: false, exato: false };
  if (t === r) return { ok: true, exato: true };
  if (r.length >= 4 && (t.includes(r) || (t.length >= 4 && r.includes(t) && t.length >= Math.ceil(r.length * 0.7)))) {
    return { ok: true, exato: false };
  }
  const dist = distanciaLevenshtein(t, r);
  const maxLen = Math.max(t.length, r.length);
  const sim = 1 - (dist / maxLen);
  if ((r.length >= 4 && dist <= 1) || (r.length >= 6 && dist <= 2) || (r.length >= 9 && dist <= 3) || sim >= 0.74) {
    return { ok: true, exato: false };
  }
  const pR = r.split(' ').filter(w => w.length >= 4);
  const pT = t.split(' ').filter(w => w.length >= 3);
  if (pR.length && pT.length) {
    let hits = 0;
    for (const wr of pR) {
      if (pT.some(wt => wt === wr || distanciaLevenshtein(wt, wr) <= (wr.length >= 6 ? 2 : 1))) hits++;
    }
    if (hits / pR.length >= 0.65) return { ok: true, exato: false };
  }
  return { ok: false, exato: false };
}

async function verificarRespostaAtiva(sock, from, msg, sender, pushName, texto) {
  if (!texto || texto.startsWith('!')) return false;
  const jogos = loadDB('adivinha_ativos', {});
  const jogo = jogos[from];
  if (!jogo) return false;

  const tentativa = norm(texto);
  if (!tentativa) return false;

  // 1. FORCA: se digitar 1 letra só, joga automaticamente na forca!
  if (jogo.tipo === 'forca' && /^[a-z]$/.test(tentativa)) {
    const ch = tentativa.toUpperCase();
    if (jogo.usadas.includes(ch)) return false;
    jogo.usadas.push(ch);
    if (!jogo.palavra.includes(ch)) jogo.erros += 1;

    const mascara = jogo.palavra.split('').map(l => jogo.usadas.includes(l) ? l : '_').join(' ');
    const venceu = !mascara.includes('_');
    const perdeu = jogo.erros >= 6;

    const acertadas = jogo.usadas.filter(l => jogo.palavra.includes(l));
    const erradas = jogo.usadas.filter(l => !jogo.palavra.includes(l));

    if (venceu || perdeu) {
      delete jogos[from];
      saveDB('adivinha_ativos', jogos);
      if (venceu) pontuarAdivinha(sender, pushName, 30, from);
      const cardFim = await gerarCardForca({
        palavra: jogo.palavra, acertadas, erradas, dica: jogo.dica,
        statusTexto: venceu ? '★ VENCEU!' : '✕ FIM DE JOGO'
      });
      const legFim = decorarNatal(
        venceu ? 'Forca · Vitória!' : 'Forca · Fim de Jogo',
        `◈ *Palavra certa:* ${jogo.palavra}\n` +
        (venceu ? `★ *${pushName}* completou a palavra! (+30 pts)` : `✕ O boneco foi enforcado! Tente outra com *!forca*.`)
      );
      await sock.sendMessage(from, cardFim ? { image: cardFim, caption: legFim } : { text: legFim }, { quoted: msg });
      return true;
    }

    saveDB('adivinha_ativos', jogos);
    const cardJog = await gerarCardForca({ palavra: jogo.palavra, acertadas, erradas, dica: jogo.dica });
    const legJog = decorarNatal(
      'Jogo da Forca',
      `✦ *Palavra:* \`${mascara}\`\n◈ *Letras usadas:* ${jogo.usadas.join(', ')} │ *Erros:* ${jogo.erros}/6`
    );
    await sock.sendMessage(from, cardJog ? { image: cardJog, caption: legJog } : { text: legJog }, { quoted: msg });
    return true;
  }

  // 2. TERMO: se digitar exatamente 5 letras no chat, avalia a tentativa no Card Gráfico!
  if (jogo.tipo === 'termo' && /^[a-z]{5}$/.test(tentativa)) {
    const chute = tentativa.toUpperCase();
    const alvo = jogo.palavra;
    if (!Array.isArray(jogo.tentativasRaw)) jogo.tentativasRaw = [];
    jogo.tentativasRaw.push(chute);

    const acertou = chute === alvo;
    const acabou = acertou || jogo.tentativasRaw.length >= 6;
    const cardT = await gerarCardTermo({
      tentativas: jogo.tentativasRaw,
      secreta: alvo,
      statusTexto: acertou ? `★ ${pushName} acertou!` : (acabou ? `Resposta: ${alvo}` : `Tentativa ${jogo.tentativasRaw.length}/6`)
    });

    if (acabou) {
      delete jogos[from];
      saveDB('adivinha_ativos', jogos);
      if (acertou) pontuarAdivinha(sender, pushName, 35, from);
      const legFim = decorarNatal(
        acertou ? 'Termo · Acertou!' : 'Termo · Resposta Revelada',
        acertou
          ? `★ *${pushName}* acertou a palavra *${alvo}*! (+35 pts)`
          : `◈ Fim das 6 tentativas! A palavra secreta era *${alvo}*. Jogue outra com *!termo*!`
      );
      await sock.sendMessage(from, cardT ? { image: cardT, caption: legFim } : { text: legFim }, { quoted: msg });
      return true;
    }

    saveDB('adivinha_ativos', jogos);
    const legJog = decorarNatal('Termo · Grade Atual', `◈ Tentativa *${jogo.tentativasRaw.length}/6* — mande outra palavra de 5 letras!`);
    await sock.sendMessage(from, cardT ? { image: cardT, caption: legJog } : { text: legJog }, { quoted: msg });
    return true;
  }

  // 3. QUEM SOU EU / ADIVINHA POR EMOJIS / QUIZ & TRIVIA:
  // Assim que alguém responde no chat, o bot confere e já diz se acertou OU revela a resposta certa!
  if (['quemsoueu', 'emoji', 'quiz'].includes(jogo.tipo)) {
    let acertou = false;
    let foiAproximado = false;
    for (const r of jogo.respostas) {
      const res = avaliarAproximacaoQuiz(tentativa, r);
      if (res.ok) {
        acertou = true;
        if (!res.exato) foiAproximado = true;
        break;
      }
    }
    const respostaPrincipal = jogo.respostas[0].toUpperCase();
    delete jogos[from];
    saveDB('adivinha_ativos', jogos);

    if (acertou) {
      const u = pontuarAdivinha(sender, pushName, 25, from);
      const msgAcerto = foiAproximado
        ? `★ *${pushName}* chegou super perto e *GANHOU A RODADA!* (tolerância ativa ✦)\n◈ *Grafia oficial:* ${respostaPrincipal}\n◈ Pontuação total: *${u.pts} pts* (${u.acertos} acertos)`
        : `★ *${pushName}* acertou em cheio!\n◈ *Resposta:* ${respostaPrincipal}\n◈ Pontuação total: *${u.pts} pts* (${u.acertos} acertos)`;
      await sock.sendMessage(from, {
        text: decorarNatal(foiAproximado ? 'Acertou por Pouco · Ponto Validado!' : 'Resposta Certa!', msgAcerto)
      }, { quoted: msg });
    } else {
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Resposta Revelada',
          `✕ Quase, *${pushName}*! Você chutou _"${texto.slice(0, 40)}"_.\n✦ *A resposta certa era:* *${respostaPrincipal}*\n\n› Mande *!${jogo.cmdOrigem}* para a próxima rodada!`
        )
      }, { quoted: msg });
    }
    return true;
  }

  return false;
}

async function handleEntretenimento(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_ENTRETENIMENTO_COMMANDS.includes(cmd)) return false;

  const textoArg = args.join(' ').trim();
  const m = desembrulhar(msg.message);
  const mentionedList = m?.extendedTextMessage?.contextInfo?.mentionedJid || [];
  const quotedPart = m?.extendedTextMessage?.contextInfo?.participant;

  // =========================================================================
  // 1. SISTEMA PPP (PEGO, PENSO OU PASSO) — 105+ PERSONAGENS OU MEMBROS!
  // =========================================================================
  if (cmd === 'ppp' || cmd === 'pppmembro') {
    let alvo = '';
    if (cmd === 'pppmembro' && from.endsWith('@g.us')) {
      try {
        const meta = await sock.groupMetadata(from);
        const lista = meta?.participants || [];
        if (lista.length) {
          const esc = lista[Math.floor(Math.random() * lista.length)];
          alvo = '@' + esc.id.split('@')[0];
        }
      } catch {}
    }
    let rodape = '';
    if (!alvo) {
      const { item, restantes, total } = sacarSemRepetir(`ppp_${from}`, p2.ppp);
      alvo = item;
      rodape = '';
    }

    const pppDb = loadDB('ppp_db', { atual: {}, votos: {} });
    pppDb.atual[from] = alvo;
    saveDB('ppp_db', pppDb);

    await enviarInterativo(sock, from, msg, {
      bodyText: decorarNatal(
        'Pego, Penso ou Passo (PPP)',
        `◈ *Alvo da rodada:*\n✦ *${alvo}*\n\nEscolha sua resposta tocando nos botões abaixo ou digitando *!ppppego*, *!ppppenso* ou *!ppppasso*!`,
        rodape
      ),
      footerText: '© ViperBot · PPP',
      buttons: [
        botaoRapido('✦ Pego', '!ppppego'),
        botaoRapido('◈ Penso', '!ppppenso'),
        botaoRapido('✕ Passo', '!ppppasso'),
        botaoRapido('» Próximo', '!ppp')
      ]
    });
    return true;
  }

  if (['ppppego', 'ppppenso', 'ppppasso'].includes(cmd)) {
    const pppDb = loadDB('ppp_db', { atual: {}, votos: {} });
    const alvo = pppDb.atual[from] || 'o alvo anterior';
    if (!pppDb.votos[sender]) pppDb.votos[sender] = { nome: pushName, pego: 0, penso: 0, passo: 0 };
    pppDb.votos[sender].nome = pushName;
    const escolha = cmd.replace('ppp', '');
    pppDb.votos[sender][escolha] += 1;
    saveDB('ppp_db', pppDb);
    const rotulo = escolha === 'pego' ? 'PEGO ✦' : escolha === 'penso' ? 'PENSO ◈' : 'PASSO ✕';
    await sock.sendMessage(from, {
      text: decorarNatal('Voto PPP Registrado', `◈ *${pushName}* escolheu *${rotulo}* para *${alvo}*!\n› Jogue outro com *!ppp*!`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'ppprank') {
    const pppDb = loadDB('ppp_db', { atual: {}, votos: {} });
    const entries = Object.entries(pppDb.votos).sort((a, b) => (b[1].pego + b[1].penso + b[1].passo) - (a[1].pego + a[1].penso + a[1].passo)).slice(0, 10);
    const mentions = entries.map(([id]) => id);
    const txt = entries.map(([id, u], i) => `${i + 1}º ✦ @${id.split('@')[0]} — Pego:${u.pego} │ Penso:${u.penso} │ Passo:${u.passo}`).join('\n') || 'Ninguém jogou PPP ainda! Comece com *!ppp*!';
    await sock.sendMessage(from, { text: decorarNatal('Placar PPP do Grupo', txt), mentions }, { quoted: msg });
    return true;
  }

  // =========================================================================
  // 2. MEDIDORES ENGRAÇADOS (!gado, !sorte, !ship @p1 @p2, !qi)
  // =========================================================================
  if (cmd === 'ship') {
    const {
      resolverNomeLimpo,
      resolverJidUnificado,
      registrarParticipantesGrupo,
      limparNumero
    } = require('../utils/jidResolver');
    const { loadDB } = require('../utils/db');
    const { gerarCardShipNatalV46 } = require('../utils/cardsV46');

    const mE = msg.message?.ephemeralMessage?.message || msg.message;
    const ctxI = mE?.extendedTextMessage?.contextInfo;
    const ments = ctxI?.mentionedJid || [];

    const botPhone = limparNumero(sock?.user?.id || process.env.NUMERO || '');
    const botJidReal = botPhone ? `${botPhone}@s.whatsapp.net` : '';
    const botLidReal = sock?.user?.lid ? `${sock.user.lid.split(':')[0].split('@')[0]}@lid` : '';

    // Carrega mapa de participantes do grupo + bancos locais para resolver nomes REAIS (zero "Membro 1"!)
    let groupParts = [];
    const phonePorId = new Map();
    const notifyPorId = new Map();
    if (from.endsWith('@g.us')) {
      try {
        const meta = await sock.groupMetadata(from);
        groupParts = Array.isArray(meta?.participants) ? meta.participants : [];
        registrarParticipantesGrupo(groupParts);
        for (const p of groupParts) {
          if (!p?.id) continue;
          const pn = p.phoneNumber || (p.id.endsWith('@s.whatsapp.net') ? p.id : '');
          if (pn) phonePorId.set(p.id, pn);
          if (p.notify || p.name) notifyPorId.set(p.id, p.notify || p.name);
        }
      } catch {}
    }

    const levelGrp = loadDB('level_por_grupo', {})[from] || {};
    const identGrp = loadDB('identidades_por_grupo', {})[from] || {};
    const goldsAll = loadDB('golds_vida', {});

    const resolverNomeRealShip = (jid, fallbackName = '') => {
      if (!jid) return fallbackName || 'Alguém';
      const unif = resolverJidUnificado(jid) || phonePorId.get(jid) || jid;
      const num = limparNumero(unif) || limparNumero(jid);
      if (botPhone && num === botPhone) return 'ViperBot 🐍';
      if (jid === sender && pushName && pushName !== 'Visitante') return pushName;
      if (notifyPorId.get(jid)) return notifyPorId.get(jid);

      const resJr = resolverNomeLimpo(jid, '');
      if (resJr && !/^membro/i.test(resJr) && !/^\+?\d{12,}$/.test(resJr)) return resJr;
      const resJr2 = resolverNomeLimpo(unif, '');
      if (resJr2 && !/^membro/i.test(resJr2) && !/^\+?\d{12,}$/.test(resJr2)) return resJr2;

      for (const dbMap of [levelGrp, identGrp, goldsAll]) {
        const reg = dbMap[unif] || dbMap[jid] || Object.values(dbMap).find(x => x && limparNumero(x.id || '') === num);
        const nm = reg?.nome || reg?.usuarioNome || reg?.personagemCurto;
        if (nm && !/^membro/i.test(nm)) return nm;
      }
      const pnStr = limparNumero(phonePorId.get(jid) || unif);
      if (pnStr && pnStr.startsWith('55') && pnStr.length >= 12) return `+${pnStr.slice(2, 4)} ${pnStr.slice(-4)}`;
      return fallbackName || `@${num.slice(-6) || 'user'}`;
    };

    const buscarAvatarShip = async (jid) => {
      const cands = [...new Set([
        jid,
        phonePorId.get(jid),
        resolverJidUnificado(jid),
        (botPhone && (limparNumero(jid) === botPhone || jid === botLidReal)) ? botJidReal : ''
      ].filter(Boolean))];
      for (const c of cands) {
        try {
          const u = await Promise.race([
            sock.profilePictureUrl(c, 'image'),
            new Promise(r => setTimeout(() => r(null), 1500))
          ]);
          if (u) return u;
        } catch {}
      }
      return null;
    };

    // 1. Escolhe os 2 alvos: 2 mencionados | 1 mencionado/reply + sender | 2 aleatórios REAIS do grupo (INCLUINDO O BOT!)
    let j1 = null, j2 = null;
    if (ments.length >= 2) {
      j1 = ments[0];
      j2 = ments[1];
    } else if (ments.length === 1) {
      j1 = sender;
      j2 = ments[0];
    } else if (ctxI?.participant && ctxI.participant !== sender) {
      j1 = sender;
      j2 = ctxI.participant;
    } else if (groupParts.length >= 2) {
      const todosIds = [...new Set(groupParts.map(p => p.id).filter(Boolean))];
      // Garante que o próprio número do bot possa ser sorteado!
      if (botJidReal && !todosIds.some(x => limparNumero(x) === botPhone || x === botLidReal)) {
        todosIds.push(botJidReal);
      }
      // Prioriza participantes cujo nome real já é conhecido (incluindo o bot) para nunca sair genérico!
      const comNome = todosIds.filter(id => {
        const n = resolverNomeRealShip(id, '');
        return n && !n.startsWith('@') && !/^membro/i.test(n);
      });
      const pool = comNome.length >= 2 ? comNome : todosIds;
      const emb = [...pool].sort(() => Math.random() - 0.5);
      j1 = emb[0];
      j2 = emb.find(x => x !== j1) || emb[1] || sender;
    } else {
      j1 = sender;
      j2 = botJidReal || sender;
    }

    const pA = resolverNomeRealShip(j1, j1 === sender ? pushName : 'Participante');
    const pB = resolverNomeRealShip(j2, j2 === sender ? pushName : 'ViperBot');
    const pct = Math.floor(Math.random() * 101);
    const limpoA = pA.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z]/g, '');
    const limpoB = pB.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z]/g, '');
    const nomeShip = ((limpoA.slice(0, Math.max(3, Math.ceil(limpoA.length / 2))) + limpoB.slice(-Math.max(3, Math.ceil(limpoB.length / 2)))) || 'SuperCasal').slice(0, 18);

    const barra = '💖'.repeat(Math.round(pct / 20)) + '🤍'.repeat(5 - Math.round(pct / 20));
    const frase = pct >= 90 ? 'ALMAS GÊMEAS DE NATAL!! O grupo inteiro já pode encomendar o bolo!'
      : pct >= 70 ? 'Química forte demais — até o Papai Noel shippa esse casal!'
      : pct >= 45 ? 'Tem potencial hein... só falta chamar no privado!'
      : pct >= 20 ? 'Melhor manter na amizade sincera e trocar presentes!'
      : 'Água e óleo — mas os opostos sempre rendem história!';

    const [av1, av2] = await Promise.all([buscarAvatarShip(j1), buscarAvatarShip(j2)]);
    let card = null;
    try {
      card = await gerarCardShipNatalV46({ nome1: pA, nome2: pB, shipNome: nomeShip, pct, frase, av1Url: av1, av2Url: av2 });
    } catch {}

    const tagA = `@${limparNumero(j1) || pA}`;
    const tagB = `@${limparNumero(j2) || pB}`;
    const cap = decorarNatal(
      '💘 SHIP DO GRUPO · NATAL',
      `💞 *${pA}* (${tagA})  +  *${pB}* (${tagB})\n` +
      `✨ *Nome do Ship:* *#${nomeShip}*\n` +
      `${barra} *${pct}%*\n` +
      `💬 _${frase}_`
    );
    await sock.sendMessage(from, card ? { image: card, caption: cap, mentions: [j1, j2] } : { text: cap, mentions: [j1, j2] }, { quoted: msg });
    return true;
  }

  if (['gado', 'sorte', 'qi'].includes(cmd)) {
    const alvoJid = mentionedList[0] || quotedPart;
    const alvoNome = alvoJid ? '@' + alvoJid.split('@')[0] : (textoArg || pushName);
    const mentions = alvoJid ? [alvoJid] : undefined;

    if (cmd === 'qi') {
      const qi = Math.floor(Math.random() * 165) + 45;
      const { item: frase } = sacarSemRepetir(`qi_${from}`, p1.frases_qi);
      await sock.sendMessage(from, {
        text: decorarNatal('Teste de QI', `◈ *Analisado:* ${alvoNome}\n★ *QI Medido:* *${qi} pontos*\n✦ _"${frase}"_`),
        mentions
      }, { quoted: msg });
      return true;
    }

    const pct = Math.floor(Math.random() * 101);
    const lista = cmd === 'gado' ? p1.frases_gado : p1.frases_sorte;
    const { item: frase } = sacarSemRepetir(`${cmd}_${from}`, lista);
    await sock.sendMessage(from, {
      text: decorarNatal(
        cmd === 'gado' ? 'Medidor de Gado' : 'Medidor de Sorte',
        `◈ *Alvo:* ${alvoNome}\n◈ ${barraProgresso(pct, 100, 10)}\n✦ _"${frase}"_`
      ),
      mentions
    }, { quoted: msg });
    return true;
  }

  // =========================================================================
  // 3. VERDADE OU DESAFIO (105 VERDADES + 105 DESAFIOS SEM REPETIR!)
  // =========================================================================
  if (['verdade', 'desafio', 'voud', 'verdadeoudesafio'].includes(cmd)) {
    const tipo = (cmd === 'voud' || cmd === 'verdadeoudesafio')
      ? (Math.random() < 0.5 ? 'verdade' : 'desafio')
      : cmd;
    const lista = tipo === 'verdade' ? p1.verdades : p1.desafios;
    const { item, restantes, total } = sacarSemRepetir(`${tipo}_${from}`, lista);

    await enviarInterativo(sock, from, msg, {
      bodyText: decorarNatal(
        tipo === 'verdade' ? 'Verdade' : 'Desafio',
        `◈ *Para ${pushName}:*\n\n✦ _"${item}"_`,
        ''
      ),
      footerText: '© ViperBot · Verdade ou Desafio',
      buttons: [
        botaoRapido('✦ Nova Verdade', '!verdade'),
        botaoRapido('◈ Novo Desafio', '!desafio')
      ]
    });
    return true;
  }

  // =========================================================================
  // 4. HORÓSCOPO (108 PREVISÕES) & TAROT (105 CARTAS SEM REPETIR!)
  // =========================================================================
  if (cmd === 'signos') {
    const lista = Object.entries(p1.horoscopo).map(([k, v]) => `✦ *!horoscopo ${k}* — ${v.nome}`).join('\n');
    await sock.sendMessage(from, { text: decorarNatal('Signos do Zodíaco', lista) }, { quoted: msg });
    return true;
  }

  if (cmd === 'horoscopo') {
    const chave = norm(textoArg);
    const info = p1.horoscopo[chave];
    if (!info) {
      await sock.sendMessage(from, {
        text: decorarNatal('Horóscopo Diário', 'Informe seu signo após o comando!\n› Exemplo: *!horoscopo leao* ou *!horoscopo peixes*\n› Veja todos em *!signos*.')
      }, { quoted: msg });
      return true;
    }
    const { item: prev, restantes, total } = sacarSemRepetir(`horo_${chave}_${from}`, info.previsoes);
    const corSorte = ['Azul Safira', 'Prata', 'Dourado', 'Turquesa', 'Vinho', 'Branco Neve', 'Esmeralda'][Math.floor(Math.random() * 7)];
    const numSorte = Math.floor(Math.random() * 99) + 1;
    await sock.sendMessage(from, {
      text: decorarNatal(
        `Horóscopo · ${info.nome}`,
        `✦ *Previsão de Hoje:*\n${prev}\n\n◈ *Cor da Sorte:* ${corSorte} │ *Número:* ${numSorte}`,
        ''
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'tarot' || cmd === 'cartadodia') {
    const { item, restantes, total } = sacarSemRepetir(`tarot_${from}`, p1.tarot);
    await sock.sendMessage(from, {
      text: decorarNatal(
        `Tarot · ${item.carta}`,
        `◈ *Carta tirada para ${pushName}:*\n★ *${item.carta}*\n\n✦ _${item.msg}_`,
        ''
      )
    }, { quoted: msg });
    return true;
  }

  // =========================================================================
  // 5. GERADOR DE MEMES (FOTO ENVIADA OU FOTO DE PERFIL DE ALGUÉM MARCADO!)
  // =========================================================================
  if (['procurado', 'wanted', 'wasted', 'preso', 'jail', 'triggered', 'lenda', 'mito', 'gadofoto', 'lixo', 'meme'].includes(cmd)) {
    try {
      let buffer = null;
      let nome = pushName;
      let legendaExtra = '';
      const alvoJidMeme = mentionedList[0] || quotedPart || sender;

      if ((cmd === 'procurado' || cmd === 'wanted') && !m?.imageMessage && !desembrulhar(m?.extendedTextMessage?.contextInfo?.quotedMessage)?.imageMessage) {
        try {
          const { getIdentidade } = require('./identidadeMiraculous');
          const { buscarImagemAkumatizado } = require('../utils/wiki');
          const { buscarMidiaKwami } = require('../utils/kwamiMedia');
          const ident = getIdentidade(alvoJidMeme, pushName, from);
          if (ident) {
            const nomeBusca = (ident.heroi || ident.personagem || '').split('(')[0].trim();
            const nomeCivil = (ident.personagem || '').split('(')[0].trim();
            buffer = await buscarImagemAkumatizado(nomeBusca, nomeBusca) || await buscarImagemAkumatizado(nomeCivil, nomeCivil);
            if (!buffer && ident.kwamiId) {
              const km = await buscarMidiaKwami(ident.kwamiId);
              if (km?.tipo === 'image' && require('fs').existsSync(km.path)) {
                buffer = require('fs').readFileSync(km.path);
              }
            }
            nome = `${ident.heroi} (${alvoJidMeme.split('@')[0]})`;
            const crimes = [
              'Roubar a cena no RPG com estilo demais',
              'Fugir do cerco dos heróis em Paris',
              'Esconder pistas secretas na Feira Literária',
              'Usar poderes evoluídos sem avisar o grupo',
              'Sumir do chat deixando todo mundo curioso'
            ];
            legendaExtra = `\n◈ *Personagem:* ${ident.personagem} (*${ident.heroi}*)\n⚠️ *Motivo da Busca:* _${crimes[Math.floor(Math.random() * crimes.length)]}_`;
          }
        } catch {}
      }

      if (!buffer) {
        const resFoto = await pegarFotoParaMeme(sock, msg, sender);
        buffer = resFoto.buffer;
        if (!legendaExtra) nome = resFoto.nome;
      }

      let textoCima = '', textoBaixo = '';
      if (cmd === 'meme') {
        const partes = textoArg.split('|').map(x => x.trim());
        textoCima = partes[0] || 'QUANDO O GRUPO';
        textoBaixo = partes[1] || 'FICA EM SILÊNCIO';
      }
      const png = await gerarMemeImagem(cmd, buffer, { nome, textoCima, textoBaixo });
      await sock.sendMessage(from, {
        image: png,
        caption: decorarNatal(cmd === 'procurado' || cmd === 'wanted' ? 'Cartaz de Procurado · Paris' : `Meme · ${cmd}`, `✦ Gerado para @${alvoJidMeme.split('@')[0]}!${legendaExtra}`),
        mentions: [alvoJidMeme]
      }, { quoted: msg });
    } catch (err) {
      await sock.sendMessage(from, {
        text: decorarNatal('Gerador de Memes', `✕ ${err.message}\n\n› *Como usar:* Responda uma foto ou marque alguém (ex: *!wasted @amigo* ou *!procurado @amigo*).\n› Para texto customizado: *!meme Texto cima | Texto baixo*`)
      }, { quoted: msg });
    }
    return true;
  }

  // =========================================================================
  // 6. JOGOS DE ADIVINHAÇÃO + QUIZ & TRIVIA (105+ CADA SEM REPETIR!)
  // =========================================================================
  const jogos = loadDB('adivinha_ativos', {});

  if (cmd === 'revelar') {
    const j = jogos[from];
    if (!j) {
      await sock.sendMessage(from, { text: decorarNatal('Adivinhação', 'Nenhum jogo ativo neste chat agora!') }, { quoted: msg });
      return true;
    }
    const resp = j.palavra || j.respostas?.[0]?.toUpperCase() || '?';
    delete jogos[from];
    saveDB('adivinha_ativos', jogos);
    await sock.sendMessage(from, { text: decorarNatal('Resposta Revelada', `✦ A resposta correta era: *${resp}*!`) }, { quoted: msg });
    return true;
  }

  // FORCA (105 palavras sem repetir)
  if (cmd === 'forca') {
    const { item } = sacarSemRepetir(`forca_${from}`, p2.forca);
    jogos[from] = { tipo: 'forca', palavra: item.palavra.toUpperCase(), dica: item.dica, usadas: [], erros: 0 };
    saveDB('adivinha_ativos', jogos);
    const card = await gerarCardForca({ palavra: item.palavra.toUpperCase(), acertadas: [], erradas: [], dica: item.dica });
    const legenda = decorarNatal(
      'Jogo da Forca',
      `✦ *Palavra (${item.palavra.length} letras)*\n◈ *Dica:* ${item.dica}\n› Digite apenas *1 letra* no chat (ou *!letra a*) ou chute com *!chutarforca <palavra>*!`
    );
    await sock.sendMessage(from, card ? { image: card, caption: legenda } : { text: legenda }, { quoted: msg });
    return true;
  }

  if (cmd === 'letra' || cmd === 'chutarforca') {
    const j = jogos[from];
    if (!j || j.tipo !== 'forca') {
      await sock.sendMessage(from, { text: decorarNatal('Forca', 'Nenhuma forca ativa! Comece com *!forca*.') }, { quoted: msg });
      return true;
    }
    if (cmd === 'chutarforca') {
      const chute = norm(textoArg).toUpperCase().replace(/\s+/g, '');
      const certa = j.palavra;
      delete jogos[from];
      saveDB('adivinha_ativos', jogos);
      if (chute === certa) {
        pontuarAdivinha(sender, pushName, 35, from);
        await sock.sendMessage(from, { text: decorarNatal('Forca · Acertou!', `★ *${pushName}* cravou a palavra *${certa}*! (+35 pts)`) }, { quoted: msg });
      } else {
        await sock.sendMessage(from, { text: decorarNatal('Forca · Errou!', `✕ Não era *${chute}*! A palavra certa era *${certa}*!`) }, { quoted: msg });
      }
      return true;
    }
    if (args[0]) {
      await verificarRespostaAtiva(sock, from, msg, sender, pushName, args[0][0]);
      return true;
    }
  }

  // TERMO (105 palavras de 5 letras sem repetir)
  if (cmd === 'termo') {
    const { item } = sacarSemRepetir(`termo_${from}`, p2.termo);
    jogos[from] = { tipo: 'termo', palavra: item.toUpperCase(), historico: [], tentativasRaw: [] };
    saveDB('adivinha_ativos', jogos);
    const cardT = await gerarCardTermo({ tentativas: [], secreta: item.toUpperCase() });
    const legT = decorarNatal(
      'Termo · Palavra de 5 Letras',
      `◈ Descubra a palavra secreta em até *6 tentativas*!\n🟩 Lugar certo · 🟨 Outro lugar · ⬛ Não existe\n› Escreva qualquer palavra de *5 letras* no chat (ou *!tentar livro*)!`
    );
    await sock.sendMessage(from, cardT ? { image: cardT, caption: legT } : { text: legT }, { quoted: msg });
    return true;
  }

  if (cmd === 'tentar' && args[0]) {
    const ok = await verificarRespostaAtiva(sock, from, msg, sender, pushName, args[0]);
    if (!ok) {
      await sock.sendMessage(from, { text: decorarNatal('Termo', 'Digite uma palavra válida de exatamente *5 letras* (e inicie com *!termo* se ainda não começou)!') }, { quoted: msg });
    }
    return true;
  }

  // QUEM SOU EU? (105 personagens sem repetir — resposta automática ao escrever no chat!)
  if (cmd === 'quemsoueu') {
    const { item, restantes, total } = sacarSemRepetir(`qse_${from}`, p2.quemsoueu);
    jogos[from] = { tipo: 'quemsoueu', respostas: item.respostas, cmdOrigem: 'quemsoueu' };
    saveDB('adivinha_ativos', jogos);
    await sock.sendMessage(from, {
      text: decorarNatal(
        'Quem Sou Eu?',
        `◈ *Pista:*\n✦ _"${item.dica}"_\n\n› *Escreva seu palpite direto no chat!* Assim que alguém responder, eu digo se acertou e revelo a resposta certa!`,
        ''
      )
    }, { quoted: msg });
    return true;
  }

  // ADIVINHE POR EMOJIS (105 filmes, músicas, desenhos & games sem repetir!)
  if (['adivinhaemoji', 'emojifilme', 'emojimusica'].includes(cmd)) {
    let pool = p2.emoji_adivinha;
    let deckKey = `emoji_all_${from}`;
    if (cmd === 'emojifilme') { pool = p2.emoji_adivinha.filter(x => x.cat === 'Filme'); deckKey = `emoji_filme_${from}`; }
    if (cmd === 'emojimusica') { pool = p2.emoji_adivinha.filter(x => x.cat === 'Música'); deckKey = `emoji_mus_${from}`; }
    const { item, restantes, total } = sacarSemRepetir(deckKey, pool);
    jogos[from] = { tipo: 'emoji', respostas: item.respostas, cmdOrigem: cmd };
    saveDB('adivinha_ativos', jogos);
    await sock.sendMessage(from, {
      text: decorarNatal(
        `Adivinhe por Emojis · ${item.cat}`,
        `✦  ${item.emojis}\n\n› *Escreva o nome direto no chat!* Assim que responderem, eu aviso se acertou e falo a resposta certa!`,
        ''
      )
    }, { quoted: msg });
    return true;
  }

  // QUIZ & TRIVIA (105 perguntas sem repetir!)
  if (cmd === 'quiz' || cmd === 'trivia') {
    const { item, restantes, total } = sacarSemRepetir(`quiz_${from}`, p2.quiz_trivia);
    jogos[from] = { tipo: 'quiz', respostas: item.respostas, cmdOrigem: cmd };
    saveDB('adivinha_ativos', jogos);
    await sock.sendMessage(from, {
      text: decorarNatal(
        'Quiz & Trivia',
        `◈ *Pergunta:*\n✦ ${item.pergunta}\n\n› *Responda direto no chat!* Assim que escreverem, eu confirmo e revelo a resposta certa!`,
        ''
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'rankadivinha') {
    const dbAll = loadDB('adivinha_rank_grupos', {});
    const db = dbAll[from] || {};
    const entries = Object.entries(db).sort((a, b) => b[1].pts - a[1].pts).slice(0, 10);
    const mentions = entries.map(([id]) => id);
    const txt = entries.map(([id, u], i) => `${i + 1}º ♛ @${id.split('@')[0]} — ${u.pts} pts (${u.acertos} acertos)`).join('\n') || 'Ninguém pontuou ainda! Jogue *!forca*, *!termo*, *!quemsoueu*, *!adivinhaemoji* ou *!quiz*!';
    await sock.sendMessage(from, { text: decorarNatal('Ranking de Adivinhação & Quiz', txt), mentions }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = { handleEntretenimento, verificarRespostaAtiva, ALL_ENTRETENIMENTO_COMMANDS };
