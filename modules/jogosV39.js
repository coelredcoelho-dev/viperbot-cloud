const axios = require('axios');
const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');
const { resolverJidUnificado, resolverNomeLimpo } = require('../utils/jidResolver');

const ALL_JOGOS_V39_COMMANDS = [
  'bandeira', 'rankbandeira',
  '21', 'blackjackchat', 'pedircarta', 'pararcarta',
  'forcachat', 'letraforca',
  'termochat'
];

const BANDEIRAS = [
  ['br', ['brasil', 'brazil']],
  ['fr', ['franca', 'france']],
  ['jp', ['japao', 'japan']],
  ['kr', ['coreia do sul', 'coreia', 'south korea']],
  ['us', ['estados unidos', 'eua', 'usa']],
  ['ar', ['argentina']],
  ['pt', ['portugal']],
  ['it', ['italia', 'italy']],
  ['de', ['alemanha', 'germany']],
  ['es', ['espanha', 'spain']],
  ['gb', ['reino unido', 'inglaterra', 'uk']],
  ['ca', ['canada']],
  ['mx', ['mexico']],
  ['uy', ['uruguai', 'uruguay']],
  ['cl', ['chile']],
  ['co', ['colombia']],
  ['pe', ['peru']],
  ['au', ['australia']],
  ['cn', ['china']],
  ['in', ['india']],
  ['ru', ['russia']],
  ['eg', ['egito', 'egypt']],
  ['za', ['africa do sul']],
  ['ch', ['suica']],
  ['se', ['suecia']],
  ['no', ['noruega']],
  ['gr', ['grecia']],
  ['tr', ['turquia']],
  ['nl', ['holanda', 'paises baixos']],
  ['be', ['belgica']]
];

const PALAVRAS_FORCA = [
  { p: 'ESTRELAS', dica: 'Brilham no céu à noite' },
  { p: 'GUITARRA', dica: 'Instrumento de cordas' },
  { p: 'MINECRAFT', dica: 'Jogo de blocos' },
  { p: 'GALAXIA', dica: 'Conjunto de estrelas' },
  { p: 'CHOCOLATE', dica: 'Doce amado por todos' },
  { p: 'ASTRONAUTA', dica: 'Viaja pelo espaço' },
  { p: 'DIAMANTE', dica: 'Pedra preciosa rara' },
  { p: 'BORBOLETA', dica: 'Inseto com asas coloridas' },
  { p: 'COMPUTADOR', dica: 'Máquina de tecnologia' },
  { p: 'AVENTURA', dica: 'Jornada cheia de emoção' }
];

const PALAVRAS_TERMO = ['COBRA', 'SONHO', 'NOITE', 'FESTA', 'MAGIA', 'PRAIA', 'MUNDO', 'CHUVA', 'PODER', 'TEMPO', 'ASTRO', 'JOGOS', 'FELIZ', 'VENTO', 'PLANO'];

const bandeirasAtivas = new Map();
const blackjackAtivos = new Map();
const forcasAtivas = new Map();
const termosAtivos = new Map();

function normJ39(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, '').trim();
}

function darGoldsJ39(userId, valor, pushName) {
  const unif = resolverJidUnificado(userId);
  const gdb = loadDB('golds_vida', {});
  if (!gdb[unif]) gdb[unif] = { id: unif, nome: pushName || 'Jogador', carteira: 500, banco: 250 };
  gdb[unif].carteira = (gdb[unif].carteira || 0) + valor;
  saveDB('golds_vida', gdb);
}

async function detectarRespostaJogosV39(sock, from, msg, sender, pushName, texto) {
  if (!texto || texto.startsWith('!') || texto.startsWith('/')) return false;
  const unif = resolverJidUnificado(sender);
  const nome = resolverNomeLimpo(sender, pushName);
  const tNorm = normJ39(texto);

  // 1. Resposta direta do Quiz de Bandeiras!
  const bd = bandeirasAtivas.get(from);
  if (bd && Date.now() - bd.ts < 3 * 60 * 1000) {
    if (bd.respostas.includes(tNorm)) {
      bandeirasAtivas.delete(from);
      darGoldsJ39(sender, 450, nome);
      const rDb = loadDB('rank_bandeira_v39', {});
      if (!rDb[unif]) rDb[unif] = { nome, pts: 0 };
      rDb[unif].nome = nome; rDb[unif].pts += 1;
      saveDB('rank_bandeira_v39', rDb);
      await sock.sendMessage(from, {
        text: decorarNatal('🏳️ BANDEIRA ACERTADA!!', `🏆 *${nome}* acertou: *${bd.respostas[0].toUpperCase()}*!\n🪙 *+450 Golds*  │  🌍 Total de acertos: *${rDb[unif].pts}*\n› Próxima bandeira: *!bandeira*`)
      }, { quoted: msg });
      return true;
    }
  }

  // 2. Resposta direta do Termo no Chat (palavra de 5 letras)!
  const tm = termosAtivos.get(from);
  if (tm && Date.now() - tm.ts < 5 * 60 * 1000 && /^[a-z]{5}$/.test(tNorm)) {
    const ch = tNorm.toUpperCase();
    const sec = tm.palavra;
    const linha = [...ch].map((l, i) => l === sec[i] ? '🟩' : (sec.includes(l) ? '🟨' : '⬛')).join('');
    tm.tentativas.push(`${linha}  *${ch}* _(${nome})_`);
    if (ch === sec) {
      termosAtivos.delete(from);
      darGoldsJ39(sender, 650, nome);
      await sock.sendMessage(from, {
        text: decorarNatal('🟩 TERMO RESOLVIDO!!', `${tm.tentativas.join('\n')}\n\n🏆 *${nome}* descobriu *${sec}* e ganhou *+650 Golds*!`)
      }, { quoted: msg });
      return true;
    }
    if (tm.tentativas.length >= 6) {
      termosAtivos.delete(from);
      await sock.sendMessage(from, {
        text: decorarNatal('⬛ Fim do Termo!', `${tm.tentativas.join('\n')}\n\n😔 A palavra secreta era: *${sec}*! Jogue outra com *!termochat*.`)
      }, { quoted: msg });
      return true;
    }
    await sock.sendMessage(from, {
      text: decorarNatal(`🟩 Termo (${tm.tentativas.length}/6)`, `${tm.tentativas.join('\n')}\n\n› Digite outra palavra de 5 letras no chat!`)
    }, { quoted: msg });
    return true;
  }

  return false;
}

async function handleJogosV39(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_JOGOS_V39_COMMANDS.includes(cmd)) return false;

  const unif = resolverJidUnificado(sender);
  const nome = resolverNomeLimpo(sender, pushName);

  // ==================== 1. QUIZ DE BANDEIRAS (!bandeira / !rankbandeira) ====================
  if (cmd === 'rankbandeira') {
    const rDb = loadDB('rank_bandeira_v39', {});
    const top = Object.values(rDb).sort((a, b) => (b.pts || 0) - (a.pts || 0)).slice(0, 10);
    await sock.sendMessage(from, { text: decorarNatal('🏆 Ranking Bandeiras', top.map((u, i) => `${['🥇','🥈','🥉'][i] || `${i+1}º`} *${u.nome}* — *${u.pts}* acertos`).join('\n') || 'Ninguém acertou ainda! Use *!bandeira*.') }, { quoted: msg });
    return true;
  }

  if (cmd === 'bandeira') {
    const [cod, respostas] = escolher(BANDEIRAS);
    bandeirasAtivas.set(from, { cod, respostas, ts: Date.now() });
    const flagUrl = `https://flagcdn.com/w640/${cod}.png`;
    let buf = null;
    try {
      const r = await axios.get(flagUrl, { responseType: 'arraybuffer', timeout: 8000 });
      buf = Buffer.from(r.data);
    } catch {}
    const cap = decorarNatal('🏳️ DE QUAL PAÍS É ESTA BANDEIRA?', `🌍 *Valendo +450 Golds!*\n💬 _Basta digitar o nome do país direto no chat!_`);
    await sock.sendMessage(from, buf ? { image: buf, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }

  // ==================== 2. BLACKJACK 21 NO CHAT (!21, !pedircarta, !pararcarta) ====================
  if (['21', 'blackjackchat', 'pedircarta', 'pararcarta'].includes(cmd)) {
    const k = `${from}:${unif}`;
    const sacar = () => escolher([2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 10, 11]);
    const soma = (arr) => arr.reduce((a, b) => a + b, 0);

    if (cmd === '21' || cmd === 'blackjackchat') {
      const aposta = Math.max(50, Math.min(3000, parseInt(args[0], 10) || 150));
      const gdb = loadDB('golds_vida', {});
      if (!gdb[unif]) gdb[unif] = { id: unif, nome, carteira: 500, banco: 250 };
      if ((gdb[unif].carteira || 0) < aposta) {
        await sock.sendMessage(from, { text: decorarNatal('🂡 Blackjack 21', `Saldo insuficiente para apostar *${aposta} G*!`) }, { quoted: msg });
        return true;
      }
      gdb[unif].carteira -= aposta;
      saveDB('golds_vida', gdb);
      const st = { me: [sacar(), sacar()], banca: [sacar(), sacar()], aposta };
      blackjackAtivos.set(k, st);
      await sock.sendMessage(from, {
        text: decorarNatal('🂡 Blackjack 21 Iniciado!', `💰 *Aposta:* ${aposta} G\n🃏 *Suas cartas:* ${st.me.join(' + ')} = *${soma(st.me)}*\n🏦 *Banca mostra:* ${st.banca[0]} + ?\n\n› *!pedircarta* (puxar mais 1)  │  *!pararcarta* (encerrar)`)
      }, { quoted: msg });
      return true;
    }

    const st = blackjackAtivos.get(k);
    if (!st) { await sock.sendMessage(from, { text: decorarNatal('🂡 Blackjack 21', 'Comece uma partida com *!21 200*!') }, { quoted: msg }); return true; }

    if (cmd === 'pedircarta') {
      st.me.push(sacar());
      const sMe = soma(st.me);
      if (sMe > 21) {
        blackjackAtivos.delete(k);
        await sock.sendMessage(from, { text: decorarNatal('💥 ESTOUROU 21!', `🃏 *Suas cartas:* ${st.me.join(' + ')} = *${sMe}*\n😔 A banca venceu esta rodada (-${st.aposta} G).`) }, { quoted: msg });
      } else {
        await sock.sendMessage(from, { text: decorarNatal('🂡 Nova Carta!', `🃏 *Suas cartas:* ${st.me.join(' + ')} = *${sMe}*\n› *!pedircarta* ou *!pararcarta*`) }, { quoted: msg });
      }
      return true;
    }

    // !pararcarta
    blackjackAtivos.delete(k);
    while (soma(st.banca) < 17) st.banca.push(sacar());
    const sMe = soma(st.me), sB = soma(st.banca);
    let resTxt = '';
    if (sB > 21 || sMe > sB) {
      const premio = st.aposta * 2;
      darGoldsJ39(sender, premio, nome);
      resTxt = `🏆 *VOCÊ VENCEU!!* Ganhou *+${premio} Golds*!`;
    } else if (sMe === sB) {
      darGoldsJ39(sender, st.aposta, nome);
      resTxt = `🤝 *EMPATE!* Sua aposta de *${st.aposta} G* foi devolvida.`;
    } else {
      resTxt = `😔 *A BANCA VENCEU!* (-${st.aposta} G)`;
    }
    await sock.sendMessage(from, {
      text: decorarNatal('🂡 Resultado do 21', `🃏 *Você:* ${st.me.join(' + ')} = *${sMe}*\n🏦 *Banca:* ${st.banca.join(' + ')} = *${sB}*\n\n${resTxt}`)
    }, { quoted: msg });
    return true;
  }

  // ==================== 3. FORCA INTERATIVA NO CHAT (!forcachat & !letraforca <letra>) ====================
  if (cmd === 'forcachat' || cmd === 'letraforca') {
    const bonecos = ['😀', '😐', '😟', '😰', '😱', '😵', '💀'];
    if (cmd === 'forcachat') {
      const item = escolher(PALAVRAS_FORCA);
      const st = { palavra: item.p, dica: item.dica, usadas: new Set(), erros: 0 };
      forcasAtivas.set(from, st);
      const masc = [...st.palavra].map(() => '_').join(' ');
      await sock.sendMessage(from, {
        text: decorarNatal('🪢 Jogo da Forca Iniciado!', `💡 *Dica:* ${st.dica}\n🔤 *Palavra:* \`${masc}\` _(${st.palavra.length} letras)_\n❤️ *Chances:* 6/6 ${bonecos[0]}\n\n› Chute uma letra com *!letraforca A*`)
      }, { quoted: msg });
      return true;
    }

    const st = forcasAtivas.get(from);
    if (!st) { await sock.sendMessage(from, { text: decorarNatal('🪢 Forca', 'Inicie um jogo primeiro com *!forcachat*!') }, { quoted: msg }); return true; }
    const l = normJ39(args[0] || '').toUpperCase().slice(0, 1);
    if (!l || !/^[A-Z]$/.test(l)) { await sock.sendMessage(from, { text: decorarNatal('🪢 Forca', 'Envie 1 letra! Ex: *!letraforca E*') }, { quoted: msg }); return true; }
    if (st.usadas.has(l)) { await sock.sendMessage(from, { text: decorarNatal('🪢 Forca', `A letra *${l}* já foi tentada!`) }, { quoted: msg }); return true; }
    st.usadas.add(l);
    if (!st.palavra.includes(l)) st.erros += 1;

    const masc = [...st.palavra].map(c => st.usadas.has(c) ? c : '_').join(' ');
    if (!masc.includes('_')) {
      forcasAtivas.delete(from);
      darGoldsJ39(sender, 500, nome);
      await sock.sendMessage(from, { text: decorarNatal('🏆 FORCA VENCIDA!!', `🎉 *${nome}* completou *${st.palavra}* e ganhou *+500 Golds*!`) }, { quoted: msg });
      return true;
    }
    if (st.erros >= 6) {
      forcasAtivas.delete(from);
      await sock.sendMessage(from, { text: decorarNatal('💀 Fim da Forca!', `A palavra era: *${st.palavra}*! Jogue novamente com *!forcachat*.`) }, { quoted: msg });
      return true;
    }
    await sock.sendMessage(from, {
      text: decorarNatal(`🪢 Forca · ${bonecos[st.erros]} (${6 - st.erros} chances)`, `💡 *Dica:* ${st.dica}\n🔤 *Palavra:* \`${masc}\`\n📝 *Usadas:* ${[...st.usadas].join(', ')}\n› Próxima letra: *!letraforca <letra>*`)
    }, { quoted: msg });
    return true;
  }

  // ==================== 4. TERMO NO CHAT (!termochat) ====================
  if (cmd === 'termochat') {
    const pal = escolher(PALAVRAS_TERMO);
    termosAtivos.set(from, { palavra: pal, tentativas: [], ts: Date.now() });
    await sock.sendMessage(from, {
      text: decorarNatal('🟩 TERMO NO CHAT (5 Letras)', `✦ Descobrir a palavra secreta de *5 letras* em até *6 tentativas*!\n🟩 = Letra certa no lugar certo\n🟨 = Letra existe em outro lugar\n⬛ = Não existe na palavra\n\n💬 *Basta digitar qualquer palavra de 5 letras no chat agora!*`)
    }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = {
  handleJogosV39,
  detectarRespostaJogosV39,
  ALL_JOGOS_V39_COMMANDS
};
