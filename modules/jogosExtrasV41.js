const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');
const { resolverJidUnificado, resolverNomeLimpo } = require('../utils/jidResolver');
const { svgToPng, urlToDataUri, escRich } = require('../utils/graphics');
const { FONT_CLEAN } = require('../utils/emojiEngine');

const ALL_JOGOS_EXTRAS_V41_COMMANDS = [
  'ppp', 'pegopensopasso',
  'roletarussa2', 'roletarussa3', 'tiro',
  'falta', 'baterfalta',
  'pontos', 'rankjogos',
  'iniciar_forca', 'levelon', 'ranklevel', 'level'
];

const roleta2Salas = new Map(); // from -> { bala, camara, vivos: Set, jogadores: Map, ts }
const faltaSalas = new Map();   // `${from}:${unif}` -> { gols, chutes, ts }

function somarPontoJogo(unif, nome, pts, golds = 0) {
  const db = loadDB('pontos_jogos_v41', {});
  if (!db[unif]) db[unif] = { nome, pts: 0, vitorias: 0 };
  db[unif].nome = nome;
  db[unif].pts += pts;
  db[unif].vitorias += 1;
  saveDB('pontos_jogos_v41', db);

  if (golds > 0) {
    const gdb = loadDB('golds_vida', {});
    if (!gdb[unif]) gdb[unif] = { id: unif, nome, carteira: 500, banco: 250 };
    gdb[unif].carteira = (gdb[unif].carteira || 0) + golds;
    saveDB('golds_vida', gdb);
  }
}

async function gerarCardPPPV41(pessoas = []) {
  const w = 1020, h = 440;
  const uris = await Promise.all(pessoas.map(p => urlToDataUri(p.avUrl)));
  const cols = ['#48f5c7', '#facc15', '#f43f5e'];
  const labels = ['PEGO?', 'PENSO?', 'PASSO?'];

  let defs = '', body = '';
  for (let i = 0; i < 3; i++) {
    const p = pessoas[i] || { nome: `Pessoa ${i + 1}` };
    const cx = 186 + i * 324;
    const cid = `pppC${i}`;
    defs += `<clipPath id="${cid}"><circle cx="${cx}" cy="200" r="92" /></clipPath>`;
    const av = uris[i]
      ? `<image href="${uris[i]}" x="${cx - 92}" y="108" width="184" height="184" preserveAspectRatio="xMidYMid slice" clip-path="url(#${cid})" />`
      : `<circle cx="${cx}" cy="200" r="92" fill="#0b2436" /><text x="${cx}" y="226" text-anchor="middle" fill="${cols[i]}" font-family="${FONT_CLEAN}" font-size="68" font-weight="bold">${escRich((p.nome[0] || '?').toUpperCase())}</text>`;
    body += `
      <rect x="${cx - 142}" y="76" width="284" height="320" rx="22" fill="#061623" stroke="${cols[i]}" stroke-opacity="0.6" stroke-width="2.5" />
      ${av}
      <circle cx="${cx}" cy="200" r="94" fill="none" stroke="${cols[i]}" stroke-width="5" />
      <text x="${cx}" y="330" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="22" font-weight="bold">${escRich(String(p.nome).slice(0, 16))}</text>
      <rect x="${cx - 86}" y="346" width="172" height="34" rx="17" fill="${cols[i]}" />
      <text x="${cx}" y="369" text-anchor="middle" fill="#04111a" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">${labels[i]}</text>`;
  }

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="pppBg" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#030c14" /><stop offset="100%" stop-color="#190829" /></linearGradient>
    ${defs}
  </defs>
  <rect width="${w}" height="${h}" fill="url(#pppBg)" />
  <rect x="16" y="16" width="${w - 32}" height="${h - 32}" rx="26" fill="none" stroke="#48f5c7" stroke-width="3" />
  <text x="${w/2}" y="54" text-anchor="middle" fill="#48f5c7" font-family="${FONT_CLEAN}" font-size="24" font-weight="bold">★ PEGO, PENSO OU PASSO?! ★</text>
  ${body}
</svg>`;
  return svgToPng(svg);
}

async function gerarCardFaltaV41({ jogador = 'Jogador', canto = 'centro', goleiro = 'esquerda', gol = true, gols = 1, chutes = 1 }) {
  const w = 920, h = 440;
  const posX = { esquerda: 240, centro: 460, direita: 680 };
  const bx = posX[canto] || 460;
  const gx = posX[goleiro] || 240;
  const cor = gol ? '#4ade80' : '#f43f5e';

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <rect width="${w}" height="${h}" fill="#041c13" />
  <rect x="18" y="18" width="${w - 36}" height="${h - 36}" rx="24" fill="#06281b" stroke="${cor}" stroke-width="3.5" />
  <text x="48" y="64" fill="#48f5c7" font-family="${FONT_CLEAN}" font-size="22" font-weight="bold">⚽ COBRANÇA DE FALTA  •  ${escRich(jogador.slice(0, 18).toUpperCase())}</text>
  <text x="${w - 48}" y="64" text-anchor="end" fill="#fde047" font-family="${FONT_CLEAN}" font-size="22" font-weight="bold">GOLS: ${gols}/${chutes}</text>

  <!-- Goal Frame -->
  <rect x="150" y="96" width="620" height="210" fill="#041710" stroke="#ffffff" stroke-width="8" />
  <!-- Keeper -->
  <rect x="${gx - 34}" y="188" width="68" height="114" rx="14" fill="#f43f5e" stroke="#ffffff" stroke-width="3" />
  <circle cx="${gx}" cy="168" r="22" fill="#fda4af" />
  <!-- Ball -->
  <circle cx="${bx}" cy="${gol ? 148 : 220}" r="22" fill="#ffffff" stroke="#09090b" stroke-width="4" />

  <rect x="48" y="334" width="${w - 96}" height="64" rx="16" fill="#03120c" stroke="${cor}" stroke-width="2" />
  <text x="${w/2}" y="375" text-anchor="middle" fill="${cor}" font-family="${FONT_CLEAN}" font-size="26" font-weight="bold">${gol ? 'GOLAÇO NO ÂNGULO!! (+150 GOLDS)' : 'DEFENDEU O GOLEIRO!! TENTE OUTRO CANTO!'}</text>
</svg>`;
  return svgToPng(svg);
}

async function handleJogosExtrasV41(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_JOGOS_EXTRAS_V41_COMMANDS.includes(cmd)) return false;

  const unif = resolverJidUnificado(sender) || sender;
  const nome = resolverNomeLimpo(sender, pushName);

  // Atalhos diretos para módulos já existentes
  if (cmd === 'iniciar_forca') {
    return await require('./brincadeirasProV40').handleBrincadeirasProV40('forca', ctx);
  }
  if (['levelon', 'ranklevel', 'level'].includes(cmd)) {
    const mapaLv = { levelon: 'levelon', ranklevel: 'rankativo', level: 'perfil' };
    return await require('./levelSystem').handleLevelAndUtils(mapaLv[cmd], ctx);
  }

  // ==================== 1. PEGO, PENSO OU PASSO (.ppp) ====================
  if (cmd === 'ppp' || cmd === 'pegopensopasso') {
    let sorteados = [];
    if (from.endsWith('@g.us')) {
      try {
        const meta = await sock.groupMetadata(from);
        const parts = (meta?.participants || []).map(p => p.id).filter(id => id && id !== sender);
        sorteados = parts.sort(() => Math.random() - 0.5).slice(0, 3);
      } catch {}
    }
    const pessoas = [];
    for (let i = 0; i < 3; i++) {
      const j = sorteados[i] || null;
      const nm = j ? resolverNomeLimpo(j, `Membro ${i + 1}`) : escolher(['Crush Misterioso', 'Estrela do Chat', 'Protagonista']);
      let avUrl = null;
      if (j) { try { avUrl = await sock.profilePictureUrl(j, 'image'); } catch {} }
      pessoas.push({ jid: j, nome: nm, avUrl });
    }
    const card = await gerarCardPPPV41(pessoas);
    const cap = decorarNatal(
      '💘 PEGO, PENSO OU PASSO?!',
      `1️⃣ *${pessoas[0].nome}*\n2️⃣ *${pessoas[1].nome}*\n3️⃣ *${pessoas[2].nome}*\n\n💬 *Responda no chat quem você PEGA, quem você PENSA e quem você PASSA!*`
    );
    await sock.sendMessage(from, card ? { image: card, caption: cap, mentions: sorteados } : { text: cap, mentions: sorteados }, { quoted: msg });
    return true;
  }

  // ==================== 2. ROLETA RUSSA 2 (MULTIPLAYER + !tiro) & ROLETA RUSSA 3 (PRÊMIOS/CASTIGOS) ====================
  if (cmd === 'roletarussa2') {
    roleta2Salas.set(from, { bala: Math.floor(Math.random() * 6) + 1, camara: 1, sobrev: [], ts: Date.now() });
    await sock.sendMessage(from, {
      text: decorarNatal('🔫 ROLETA RUSSA 2 · MESA ABERTA!', '✦ Tambor girado com *6 câmaras* e *1 bala*!\n\n👉 Cada jogador puxa o gatilho mandando *!tiro* no chat!\n🏆 Quem sobreviver ganha *+150 Golds* por clique!')
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'tiro') {
    const s = roleta2Salas.get(from);
    if (!s || Date.now() - s.ts > 5 * 60 * 1000) {
      await sock.sendMessage(from, { text: decorarNatal('🔫 Roleta Russa 2', 'Abra uma mesa primeiro com *!roletarussa2*!') }, { quoted: msg });
      return true;
    }
    const atual = s.camara;
    if (atual === s.bala) {
      roleta2Salas.delete(from);
      await sock.sendMessage(from, {
        text: decorarNatal('💥 BANG!! ELIMINADO!', `💦 *${nome}* disparou na câmara *${atual}/6* e levou o jato de tinta em cheio!\n› Nova partida: *!roletarussa2*`)
      }, { quoted: msg });
    } else {
      s.camara += 1;
      somarPontoJogo(unif, nome, 20, 150);
      await sock.sendMessage(from, {
        text: decorarNatal(`🔫 *CLICK!* Câmara ${atual}/6 vazia!`, `😅 *${nome}* sobreviveu e ganhou *+150 Golds* (+20 pts)!\n👉 Próximo jogador, mande *!tiro*! _(Restam ${7 - s.camara} câmaras)_`)
      }, { quoted: msg });
    }
    return true;
  }

  if (cmd === 'roletarussa3') {
    const eventos = [
      { ok: true,  pts: 40, g: 450, txt: `🎉 *JACKPOT NA ROLETA 3!* *${nome}* caiu na casa dourada e faturou *+450 Golds*!` },
      { ok: true,  pts: 25, g: 250, txt: `🍀 *SORTE PURA!* *${nome}* escapou ileso e achou *+250 Golds*!` },
      { ok: false, pts: 5,  g: 0,   txt: `🤡 *CASTIGO MALUCO!* *${nome}* caiu no desafio: mandar um elogio exagerado para a última pessoa que falou!` },
      { ok: false, pts: 5,  g: 0,   txt: `💦 *BANHO SURPRESA!* A roleta explodiu confete e água gelada em *${nome}*!` },
      { ok: true,  pts: 50, g: 600, txt: `💎 *CASA LENDÁRIA!* *${nome}* levou *+600 Golds* e *+50 pontos*!` }
    ];
    const ev = escolher(eventos);
    somarPontoJogo(unif, nome, ev.pts, ev.g);
    await sock.sendMessage(from, { text: decorarNatal('🎰 Roleta Russa 3 · Caos', ev.txt) }, { quoted: msg });
    return true;
  }

  // ==================== 3. COBRANÇA DE FALTA (.falta / .baterfalta <esquerda|centro|direita>) ====================
  if (cmd === 'falta' || cmd === 'baterfalta') {
    const canto = (args[0] || '').toLowerCase();
    if (!['esquerda', 'centro', 'direita'].includes(canto)) {
      await sock.sendMessage(from, {
        text: decorarNatal('⚽ Cobrança de Falta!', 'Escolha onde bater na bola:\n▸ *!baterfalta esquerda*\n▸ *!baterfalta centro*\n▸ *!baterfalta direita*\n🏆 Cada golaço vale *+150 Golds* e *+25 pontos*!')
      }, { quoted: msg });
      return true;
    }
    const goleiro = escolher(['esquerda', 'centro', 'direita']);
    const gol = canto !== goleiro;
    const fk = `${from}:${unif}`;
    const st = faltaSalas.get(fk) || { gols: 0, chutes: 0 };
    st.chutes += 1;
    if (gol) { st.gols += 1; somarPontoJogo(unif, nome, 25, 150); }
    faltaSalas.set(fk, st);

    const card = await gerarCardFaltaV41({ jogador: nome, canto, goleiro, gol, gols: st.gols, chutes: st.chutes });
    const cap = decorarNatal(gol ? '⚽ GOLAÇO DE FALTA!!' : '🧤 DEFENDEU O GOLEIRO!', `🎯 Seu chute: *${canto.toUpperCase()}*  │  🧤 Goleiro pulou: *${goleiro.toUpperCase()}*\n📊 Aproveitamento: *${st.gols}/${st.chutes}*${gol ? ' · *+150 Golds (+25 pts)*' : ''}`);
    await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }

  // ==================== 4. PONTOS & RANKING UNIFICADO DE JOGOS (.pontos / .rankjogos) ====================
  if (cmd === 'pontos' || cmd === 'rankjogos') {
    const pJog = loadDB('pontos_jogos_v41', {});
    const pQuiz = loadDB('rank_quiz_v32', {});
    const pAna = loadDB('rank_anagrama_v32', {});
    const pBand = loadDB('rank_bandeira_v39', {});
    const totalPorUser = new Map();

    const add = (id, nm, pts) => {
      const cur = totalPorUser.get(id) || { nome: nm || 'Jogador', pts: 0 };
      if (nm) cur.nome = nm;
      cur.pts += Number(pts || 0);
      totalPorUser.set(id, cur);
    };
    for (const [k, v] of Object.entries(pJog)) add(k, v.nome, v.pts);
    for (const [k, v] of Object.entries(pQuiz)) add(k, v.nome, v.pts);
    for (const [k, v] of Object.entries(pAna)) add(k, v.nome, v.pts);
    for (const [k, v] of Object.entries(pBand)) add(k, v.nome, (v.pts || 0) * 15);

    if (cmd === 'pontos') {
      const meu = totalPorUser.get(unif) || { nome, pts: 0 };
      await sock.sendMessage(from, { text: decorarNatal(`🏆 Pontos de Jogos · ${nome}`, `⭐ *Pontuação Total:* *${meu.pts} pontos*\n▸ Soma de Quiz, Anagrama, Bandeira, Falta e Roletas!\n› Ver ranking geral: *!rankjogos*`) }, { quoted: msg });
      return true;
    }

    const top = [...totalPorUser.values()].sort((a, b) => b.pts - a.pts).slice(0, 10);
    const med = ['🥇', '🥈', '🥉'];
    const txt = top.length
      ? top.map((u, i) => `${med[i] || `${i + 1}º`} *${u.nome}* — ⭐ *${u.pts} pts*`).join('\n')
      : 'Ninguém pontuou nos jogos ainda! Jogue *!quiz*, *!anagrama*, *!bandeira* ou *!baterfalta*!';
    await sock.sendMessage(from, { text: decorarNatal('🏆 Ranking Geral de Jogos', txt) }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = {
  handleJogosExtrasV41,
  ALL_JOGOS_EXTRAS_V41_COMMANDS
};
