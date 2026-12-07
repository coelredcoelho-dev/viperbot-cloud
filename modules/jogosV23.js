const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');
const { gerarCardJogoDaVelha, gerarCardPPT, gerarCardWhatBeatsRock } = require('../utils/cardsV23');
const { gerarCardAkinator } = require('../utils/graphics');
const { chamarLLMReal } = require('../utils/kwamiAI');
const { enviarInterativo, botaoRapido } = require('../utils/interactive');

const ALL_JOGOS_V23_COMMANDS = [
  // Jogo da Velha Neon (PvP & vs Bot)
  'jogodavelha', 'velha', 'jdv', 'velhaparar',
  // Pedra, Papel e Tesoura com Card
  'ppt', 'jokenpo', 'pedrapapeltesoura',
  // What Beats Rock Game (IA Inteligente!)
  'whatbeatsrock', 'whatsbeatsrock', 'oqueganhadepedra', 'vencepedra', 'wbr', 'wbrparar', 'wbrrank',
  // Akinator IA Global (QUALQUER personagem do mundo, não só Miraculous!)
  'akinatoria', 'akinatorglobal', 'akinator', 'aksim', 'aknao', 'aknaosei', 'akprovsim', 'akprovnao', 'akacertei', 'akerrei', 'akparar'
];

const velhaAtivos = new Map();     // from -> { board, p1, p2, p1Nome, p2Nome, turno, vsBot, av1, av2, ts }
const wbrAtivos = new Map();       // from -> { atual, usados: Set, seq, jogador, ts }
const akiIAAtivos = new Map();     // `${from}_${sender}` -> { perguntas: [{p, r}], perguntaAtual, palpiteAtual, passo, ts }

function numLimpo(j) {
  return String(j || '').split('@')[0].split(':')[0].replace(/\D/g, '');
}

function checarVencedorVelha(b) {
  const linhas = [
    [0,1,2],[3,4,5],[6,7,8],
    [0,3,6],[1,4,7],[2,5,8],
    [0,4,8],[2,4,6]
  ];
  for (const [a, c, d] of linhas) {
    if (b[a] && b[a] === b[c] && b[a] === b[d]) return b[a];
  }
  if (b.every(x => x)) return 'EMPATE';
  return null;
}

function jogadaInteligenteBotVelha(b) {
  // 1. Tenta ganhar
  for (let i = 0; i < 9; i++) {
    if (!b[i]) { b[i] = 'O'; if (checarVencedorVelha(b) === 'O') { b[i] = ''; return i; } b[i] = ''; }
  }
  // 2. Bloqueia X
  for (let i = 0; i < 9; i++) {
    if (!b[i]) { b[i] = 'X'; if (checarVencedorVelha(b) === 'X') { b[i] = ''; return i; } b[i] = ''; }
  }
  if (!b[4]) return 4;
  const cantos = [0, 2, 6, 8].filter(i => !b[i]);
  if (cantos.length) return escolher(cantos);
  const livres = b.map((v, i) => (!v ? i : -1)).filter(i => i >= 0);
  return livres.length ? escolher(livres) : -1;
}

function premiarGolds(userId, valor) {
  const gdb = loadDB('golds_vida', {});
  if (gdb[userId]) {
    gdb[userId].carteira = (gdb[userId].carteira || 0) + valor;
    saveDB('golds_vida', gdb);
  }
}

async function julgarWhatBeatsRockIA(itemAtual, itemNovo) {
  const sys =
    `Você é o juiz criativo e inteligente do jogo "What Beats Rock?" (O que vence pedra?) em português do Brasil.\n` +
    `O item atual no ringue é: "${itemAtual}". O jogador propôs: "${itemNovo}".\n` +
    `Decida com lógica, criatividade e senso de humor se "${itemNovo}" REALMENTE vence "${itemAtual}".\n` +
    `Se fizer sentido físico, lógico, cultural ou criativo (ex: Papel vence Pedra, Água vence Fogo, Vulcão vence Papel, Buraco Negro vence Planeta, Cataclismo vence Escudo), responda venceu=true. Se for sem sentido ou mais fraco, responda venceu=false.\n` +
    `Retorne APENAS JSON puro válido:\n` +
    `{"venceu":true,"motivo":"explicação curta, espirituosa e divertida em 1 frase (máx 110 chars)"}`;

  const raw = await chamarLLMReal(sys, [], `"${itemNovo}" vence "${itemAtual}"?`);
  if (raw) {
    try {
      const m = raw.match(/\{[\s\S]*\}/);
      if (m) {
        const p = JSON.parse(m[0]);
        if (typeof p.venceu === 'boolean' && p.motivo) return p;
      }
    } catch {}
  }

  // Fallback inteligente local caso API esteja ocupada
  const a = itemAtual.toLowerCase(), n = itemNovo.toLowerCase();
  if (a === n) return { venceu: false, motivo: `${itemNovo} não pode vencer a si mesmo!` };
  const obvios = [
    ['pedra', /papel|agua|lava|vulcao|dinamite|bomba|martelo|picareta|laser|cataclismo|terremoto|meteoro/],
    ['papel', /tesoura|fogo|agua|chuva|triturador|lava|vento|acido|isqueiro/],
    ['fogo', /agua|extintor|chuva|gelo|areia|tsunami|oceano|vacuo/],
    ['agua', /sol|calor|esponja|eletricidade|raio|gelo|seca|caldeira/]
  ];
  for (const [k, rx] of obvios) {
    if (a.includes(k) && rx.test(n)) return { venceu: true, motivo: `${itemNovo} domina ${itemAtual} facilmente!` };
  }
  const win = Math.random() < 0.72;
  return {
    venceu: win,
    motivo: win ? `${itemNovo} encontrou um jeito genial de derrotar ${itemAtual}!` : `${itemAtual} resistiu firme ao ataque de ${itemNovo}!`
  };
}

async function proximaJogadaAkinatorIA(sessao) {
  const histTxt = sessao.perguntas.map((x, i) => `${i + 1}. P: ${x.p} -> R: ${x.r}`).join('\n');
  const num = sessao.perguntas.length;

  const sys =
    `Você é o Gênio AKINATOR GLOBAL ultra-inteligente em português do Brasil.\n` +
    `REGRA CRUCIAL: O jogador pode estar pensando em QUALQUER personagem ou pessoa do mundo inteiro — animes (Naruto, Jujutsu, One Piece, Dragon Ball, Demon Slayer), games (Minecraft, Roblox, Pokémon, Mario, FNAF, Sonic), filmes, séries (Stranger Things, Harry Potter, Disney, Marvel, DC), desenhos (The Owl House, Gravity Falls, Miraculous, Bob Esponja), celebridades reais, cantores, jogadores de futebol ou youtubers. NÃO presuma Miraculous logo no começo! Comece com perguntas amplas (real vs ficção, humano vs não-humano, anime/game/filme/série/desenho, gênero) e vá afunilando inteligentemente!\n` +
    `Histórico até agora (${num} perguntas):\n${histTxt || 'Nenhuma pergunta ainda.'}\n` +
    `Se você já tiver >= 82% de certeza (ou após 12 perguntas), faça um palpite ("tipo":"palpite"). Caso contrário, faça UMA única pergunta estratégica nova ("tipo":"pergunta") que divida bem as possibilidades.\n` +
    `Retorne APENAS JSON puro válido (sem markdown):\n` +
    `Para pergunta: {"tipo":"pergunta","texto":"Sua pergunta curta e clara?","confianca":35}\n` +
    `Para palpite: {"tipo":"palpite","nome":"Nome do Personagem","descricao":"Frase curta de quem é","confianca":92}`;

  const raw = await chamarLLMReal(sys, [], `Passo ${num + 1}`);
  if (raw) {
    try {
      const m = raw.match(/\{[\s\S]*\}/);
      if (m) {
        const p = JSON.parse(m[0]);
        if (p.tipo === 'palpite' && p.nome) return p;
        if (p.tipo === 'pergunta' && p.texto) return p;
      }
    } catch {}
  }

  // Fallback amplo (NÃO focado só em Miraculous!)
  const perguntasFallback = [
    'Seu personagem existe na vida real (pessoa real, cantor, jogador, youtuber)?',
    'Seu personagem vem de um anime, mangá ou desenho animado?',
    'Seu personagem é do gênero feminino?',
    'Seu personagem tem superpoderes, magia ou habilidades especiais?',
    'Seu personagem é famoso principalmente por videogames?',
    'Seu personagem é um herói ou protagonista principal?',
    'Seu personagem usa alguma máscara, traje ou acessório marcante?'
  ];
  const prox = perguntasFallback[num] || null;
  if (prox) return { tipo: 'pergunta', texto: prox, confianca: Math.min(75, 15 + num * 10) };
  return { tipo: 'palpite', nome: 'Personagem Misterioso', descricao: 'Você venceu o gênio desta vez! Tente configurar !setia para Akinator IA ilimitado.', confianca: 70 };
}

/**
 * RESPOSTAS NATURAIS NO CHAT PARA:
 * 1) Jogo da Velha (basta digitar 1 a 9!)
 * 2) What Beats Rock (basta responder com o nome do que vence!)
 * 3) Akinator IA Global (sim / não / não sei / provavelmente sim / provavelmente não!)
 */
async function verificarRespostaJogosV23(sock, from, msg, sender, pushName, texto) {
  const t = String(texto || '').trim();
  const low = t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  // 1. JOGO DA VELHA (digitar número de 1 a 9!)
  if (velhaAtivos.has(from) && /^[1-9]$/.test(t)) {
    const j = velhaAtivos.get(from);
    if (Date.now() - j.ts > 10 * 60 * 1000) { velhaAtivos.delete(from); return false; }

    const vezJid = j.turno === 'X' ? j.p1 : j.p2;
    if (!j.vsBot && sender !== vezJid) return false;
    if (j.vsBot && sender !== j.p1) return false;

    const pos = parseInt(t, 10) - 1;
    if (j.board[pos]) {
      await sock.sendMessage(from, { text: decorarNatal('Posição Ocupada', `◈ A casa *${t}* já foi marcada! Escolha outro número livre de 1 a 9.`) }, { quoted: msg });
      return true;
    }

    j.board[pos] = j.turno;
    j.ts = Date.now();
    let res = checarVencedorVelha(j.board);

    if (!res && j.vsBot) {
      const botPos = jogadaInteligenteBotVelha(j.board);
      if (botPos >= 0) j.board[botPos] = 'O';
      res = checarVencedorVelha(j.board);
      j.turno = 'X';
    } else if (!res) {
      j.turno = j.turno === 'X' ? 'O' : 'X';
    }

    let statusTxt = '';
    let cap = '';
    const mentions = [j.p1, ...(j.vsBot ? [] : [j.p2])];

    if (res) {
      velhaAtivos.delete(from);
      if (res === 'EMPATE') {
        statusTxt = 'DEU VELHA! (EMPATE)';
        cap = decorarNatal('🎮 Jogo da Velha · EMPATE!', `🤝 Partida disputadíssima entre *${j.p1Nome}* e *${j.p2Nome}*! Ninguém cedeu!\n› Jogue de novo com *!velha*!`);
      } else {
        const winNome = res === 'X' ? j.p1Nome : j.p2Nome;
        const winJid = res === 'X' ? j.p1 : j.p2;
        if (!j.vsBot || res === 'X') premiarGolds(winJid, 220);
        statusTxt = `VENCEDOR: ${winNome} (${res})!`;
        cap = decorarNatal('🏆 Jogo da Velha · VITÓRIA!', `★ *${winNome}* (${res}) fechou a linha e venceu a partida!\n🪙 Prêmio: *+220 Golds*!`);
      }
    } else {
      const proxTag = j.turno === 'X' ? `@${numLimpo(j.p1)}` : (j.vsBot ? 'ViperBot' : `@${numLimpo(j.p2)}`);
      statusTxt = `VEZ DE: ${j.turno === 'X' ? j.p1Nome : j.p2Nome} (${j.turno})`;
      cap = `🎮 *JOGO DA VELHA*\n❌: @${numLimpo(j.p1)}\n⭕: ${j.vsBot ? 'ViperBot' : `@${numLimpo(j.p2)}`}\n\n👉 *Sua vez:* ${proxTag} (${j.turno === 'X' ? '❌' : '⭕'})\nEnvie um número de *1 a 9* para jogar!`;
    }

    const card = await gerarCardJogoDaVelha({
      board: j.board, p1Nome: j.p1Nome, p2Nome: j.p2Nome,
      av1Url: j.av1, av2Url: j.av2, turno: j.turno, statusTexto: statusTxt
    });
    await sock.sendMessage(from, card ? { image: card, caption: cap, mentions } : { text: cap, mentions }, { quoted: msg });
    return true;
  }

  // 2. AKINATOR IA GLOBAL (respostas diretas no chat!)
  const akKey = `${from}_${sender}`;
  if (akiIAAtivos.has(akKey)) {
    const mapaResp = {
      sim: 'Sim', s: 'Sim', yes: 'Sim',
      nao: 'Não', n: 'Não', no: 'Não',
      'nao sei': 'Não sei', ns: 'Não sei',
      'provavelmente sim': 'Provavelmente sim', 'talvez sim': 'Provavelmente sim',
      'provavelmente nao': 'Provavelmente não', 'talvez nao': 'Provavelmente não'
    };
    if (mapaResp[low]) {
      return await processarRespostaAkinatorIA(sock, from, msg, sender, pushName, mapaResp[low]);
    }
  }

  return false;
}

async function processarRespostaAkinatorIA(sock, from, msg, sender, pushName, respostaTexto) {
  const akKey = `${from}_${sender}`;
  const ses = akiIAAtivos.get(akKey);
  if (!ses) return false;

  ses.perguntas.push({ p: ses.perguntaAtual, r: respostaTexto });
  ses.ts = Date.now();
  const prox = await proximaJogadaAkinatorIA(ses);

  if (prox.tipo === 'palpite' || ses.perguntas.length >= 16) {
    ses.palpiteAtual = prox.nome;
    const card = gerarCardAkinator({
      estado: 'palpite',
      perguntaNum: ses.perguntas.length,
      texto: prox.nome || 'Desconhecido',
      subtexto: prox.descricao || 'O Gênio leu sua mente!',
      confianca: prox.confianca || 90,
      jogador: pushName
    });
    const leg = decorarNatal(
      `🔮 Akinator IA · Eu Acho Que Sei!`,
      `✨ Você está pensando em...\n\n★ *${prox.nome}*!\n_${prox.descricao || ''}_\n\n› Acertei? Digite *!akacertei* ou *!akerrei*!`
    );
    await sock.sendMessage(from, card ? { image: card, caption: leg } : { text: leg }, { quoted: msg });
    return true;
  }

  ses.perguntaAtual = prox.texto;
  const card = gerarCardAkinator({
    estado: 'pergunta',
    perguntaNum: ses.perguntas.length + 1,
    texto: prox.texto,
    subtexto: 'Responda: sim · não · não sei · provavelmente sim · provavelmente não',
    confianca: prox.confianca || Math.min(85, 18 + ses.perguntas.length * 7),
    jogador: pushName
  });
  const leg = decorarNatal(
    `🔮 Akinator IA · Pergunta #${ses.perguntas.length + 1}`,
    `💬 *${prox.texto}*\n\n› Responda no chat: \`sim\`, \`não\`, \`não sei\`, \`provavelmente sim\` ou \`provavelmente não\`!`
  );
  await sock.sendMessage(from, card ? { image: card, caption: leg } : { text: leg }, { quoted: msg });
  return true;
}

async function handleJogosV23(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_JOGOS_V23_COMMANDS.includes(cmd)) return false;

  const textoArg = args.join(' ').trim();
  const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
    || msg.message?.extendedTextMessage?.contextInfo?.participant
    || null;

  // ==================== 1. JOGO DA VELHA NEON (!velha / !jogodavelha) ====================
  if (cmd === 'velhaparar') {
    velhaAtivos.delete(from);
    await sock.sendMessage(from, { text: decorarNatal('Jogo da Velha Encerrado', '◈ Partida encerrada! Comece outra quando quiser com *!velha* ou *!velha @membro*.') }, { quoted: msg });
    return true;
  }

  if (['jogodavelha', 'velha', 'jdv'].includes(cmd)) {
    const vsBot = !mentioned || mentioned === sender;
    let av1 = null, av2 = null;
    try { av1 = await sock.profilePictureUrl(sender, 'image'); } catch {}
    if (!vsBot) { try { av2 = await sock.profilePictureUrl(mentioned, 'image'); } catch {} }

    const p2Nome = vsBot ? 'ViperBot IA' : `@${numLimpo(mentioned)}`;
    const j = {
      board: ['','','','','','','','',''],
      p1: sender, p2: vsBot ? 'bot' : mentioned,
      p1Nome: pushName, p2Nome,
      av1, av2, turno: 'X', vsBot, ts: Date.now()
    };
    velhaAtivos.set(from, j);

    const card = await gerarCardJogoDaVelha({
      board: j.board, p1Nome: j.p1Nome, p2Nome: j.p2Nome,
      av1Url: av1, av2Url: av2, turno: 'X'
    });
    const mentions = vsBot ? [sender] : [sender, mentioned];
    const cap = `🎮 *JOGO DA VELHA*\n\n❌: @${numLimpo(sender)}\n⭕: ${vsBot ? 'ViperBot IA' : `@${numLimpo(mentioned)}`}\n\n👉 *Sua vez:* @${numLimpo(sender)} (❌)\nEnvie um número de *1 a 9* para jogar! _(Encerre com !velhaparar)_`;
    await sock.sendMessage(from, card ? { image: card, caption: cap, mentions } : { text: cap, mentions }, { quoted: msg });
    return true;
  }

  // ==================== 2. PEDRA, PAPEL E TESOURA COM CARD (!ppt) ====================
  if (['ppt', 'jokenpo', 'pedrapapeltesoura'].includes(cmd)) {
    const raw = (args[0] || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const opcoes = ['pedra', 'papel', 'tesoura'];
    const escolha = opcoes.find(o => raw.startsWith(o.slice(0, 3))) || null;
    if (!escolha) {
      await sock.sendMessage(from, {
        text: decorarNatal('✊🖐️✌️ Pedra, Papel e Tesoura', 'Escolha sua jogada!\n› *!ppt pedra*\n› *!ppt papel*\n› *!ppt tesoura*\n› Ou desafie alguém: *!ppt pedra @membro*')
      }, { quoted: msg });
      return true;
    }

    const botEsc = escolher(opcoes);
    const oponenteNome = mentioned ? `@${numLimpo(mentioned)}` : 'ViperBot';
    let resultado = 'EMPATE!';
    let premio = 'Ninguém perdeu nada — tente de novo!';
    if (
      (escolha === 'pedra' && botEsc === 'tesoura') ||
      (escolha === 'papel' && botEsc === 'pedra') ||
      (escolha === 'tesoura' && botEsc === 'papel')
    ) {
      resultado = `${pushName.toUpperCase()} VENCEU!!`;
      premiarGolds(sender, 150);
      premio = '+150 Golds creditados na sua carteira!';
    } else if (escolha !== botEsc) {
      resultado = `${oponenteNome.toUpperCase()} VENCEU!`;
      premio = 'Mais sorte na próxima rodada!';
    }

    const card = gerarCardPPT({ nome1: pushName, esc1: escolha, nome2: oponenteNome, esc2: botEsc, resultado, premio });
    const cap = decorarNatal('✊🖐️✌️ Pedra, Papel e Tesoura', `✦ *${pushName}:* ${escolha.toUpperCase()}\n◈ *${oponenteNome}:* ${botEsc.toUpperCase()}\n\n★ *${resultado}*\n${premio}`);
    await sock.sendMessage(from, card ? { image: card, caption: cap, mentions: mentioned ? [mentioned, sender] : [sender] } : { text: cap }, { quoted: msg });
    return true;
  }

  // ==================== 3. WHAT BEATS ROCK GAME COM IA INTELIGENTE (!whatbeatsrock / !wbr) ====================
  if (cmd === 'wbrparar') {
    wbrAtivos.delete(from);
    await sock.sendMessage(from, { text: decorarNatal('What Beats Rock · Reiniciado', '◈ Jogo zerado! Comece um novo com *!wbr* ou *!whatbeatsrock papel*!') }, { quoted: msg });
    return true;
  }

  if (cmd === 'wbrrank') {
    const rk = loadDB('wbr_ranking_v23', {});
    const top = Object.values(rk).sort((a, b) => b.recorde - a.recorde).slice(0, 10);
    const txt = top.length
      ? top.map((x, i) => `${i + 1}º 🏆 *${x.nome}* — Sequência de *${x.recorde}* (Último: ${x.ultimoItem})`).join('\n')
      : '◈ Nenhum recorde ainda! Jogue com *!whatbeatsrock papel*!';
    await sock.sendMessage(from, { text: decorarNatal('🏆 Ranking · What Beats Rock?', txt) }, { quoted: msg });
    return true;
  }

  if (['whatbeatsrock', 'whatsbeatsrock', 'oqueganhadepedra', 'vencepedra', 'wbr'].includes(cmd)) {
    let ses = wbrAtivos.get(from);
    if (!ses || !textoArg) {
      if (!ses) {
        ses = { atual: 'Pedra', usados: new Set(['pedra']), seq: 0, ts: Date.now() };
        wbrAtivos.set(from, ses);
      }
      if (!textoArg) {
        await sock.sendMessage(from, {
          text: decorarNatal(
            '🪨⚡ What Beats Rock? (IA Juiz)',
            `🎯 *No ringue agora:* *${ses.atual}* (Sequência atual: *${ses.seq}*)\n\n` +
            `› Diga qualquer coisa que vença *${ses.atual}* usando:\n` +
            `*!wbr <sua ideia>* ou *!whatbeatsrock <sua ideia>*\n\n` +
            `💡 _Exemplos: !wbr papel → !wbr fogo → !wbr oceano → !wbr sol → !wbr buraco negro!_`
          )
        }, { quoted: msg });
        return true;
      }
    }

    const itemNovo = textoArg.slice(0, 40);
    const normNovo = itemNovo.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
    if (ses.usados.has(normNovo)) {
      await sock.sendMessage(from, { text: decorarNatal('Já Foi Usado!', `✕ *${itemNovo}* já foi usado nesta sequência! Pense em algo criativo diferente para vencer *${ses.atual}*!`) }, { quoted: msg });
      return true;
    }

    const veredito = await julgarWhatBeatsRockIA(ses.atual, itemNovo);
    const rk = loadDB('wbr_ranking_v23', {});
    const recAnterior = rk[sender]?.recorde || 0;

    let seqExib = ses.seq;
    const itemAnterior = ses.atual;
    if (veredito.venceu) {
      ses.seq += 1;
      seqExib = ses.seq;
      ses.atual = itemNovo;
      ses.usados.add(normNovo);
      ses.ts = Date.now();
      premiarGolds(sender, 60 + ses.seq * 15);
      if (ses.seq > recAnterior) {
        rk[sender] = { nome: pushName, recorde: ses.seq, ultimoItem: itemNovo };
        saveDB('wbr_ranking_v23', rk);
      }
    } else {
      wbrAtivos.delete(from);
    }

    const card = gerarCardWhatBeatsRock({
      itemAtual: itemAnterior,
      itemNovo,
      venceu: veredito.venceu,
      motivo: veredito.motivo,
      sequencia: seqExib,
      recorde: Math.max(recAnterior, seqExib),
      jogador: pushName
    });

    const cap = decorarNatal(
      veredito.venceu ? `✅ ${itemNovo} VENCEU!` : `❌ GAME OVER!`,
      `⚖️ *IA Juiz:* _“${veredito.motivo}”_\n\n` +
      (veredito.venceu
        ? `🔥 *Sequência:* ${ses.seq} (+${60 + ses.seq * 15} Golds)\n👉 *Próximo desafio:* O que vence *${ses.atual}*? Mande *!wbr <algo>*!`
        : `💥 Sua sequência parou em *${seqExib}*! Comece outra rodada com *!wbr papel*!`)
    );
    await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }

  // ==================== 4. AKINATOR IA GLOBAL (!akinator — QUALQUER PERSONAGEM DO MUNDO!) ====================
  const akKey = `${from}_${sender}`;
  if (cmd === 'akparar') {
    akiIAAtivos.delete(akKey);
    await sock.sendMessage(from, { text: decorarNatal('Akinator Encerrado', '🔮 Partida encerrada! Comece de novo com *!akinator*.') }, { quoted: msg });
    return true;
  }
  if (cmd === 'akacertei') {
    const ses = akiIAAtivos.get(akKey);
    akiIAAtivos.delete(akKey);
    await sock.sendMessage(from, { text: decorarNatal('🔮 O Gênio Acertou!!', `✨ Haha! Eu sabia que era *${ses?.palpiteAtual || 'esse personagem'}*! Quer tentar me vencer de novo com *!akinator*?`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'akerrei') {
    const ses = akiIAAtivos.get(akKey);
    if (!ses) {
      await sock.sendMessage(from, { text: decorarNatal('Akinator', 'Comece uma nova partida com *!akinator*!') }, { quoted: msg });
      return true;
    }
    return await processarRespostaAkinatorIA(sock, from, msg, sender, pushName, `Não era ${ses.palpiteAtual || 'esse'}, continue perguntando!`);
  }
  if (['aksim', 'aknao', 'aknaosei', 'akprovsim', 'akprovnao'].includes(cmd)) {
    const mapC = { aksim: 'Sim', aknao: 'Não', aknaosei: 'Não sei', akprovsim: 'Provavelmente sim', akprovnao: 'Provavelmente não' };
    return await processarRespostaAkinatorIA(sock, from, msg, sender, pushName, mapC[cmd]);
  }
  if (['akinator', 'akinatoria', 'akinatorglobal'].includes(cmd)) {
    const ses = { perguntas: [], perguntaAtual: '', palpiteAtual: '', ts: Date.now() };
    const p1 = await proximaJogadaAkinatorIA(ses);
    ses.perguntaAtual = p1.texto || 'Seu personagem existe na vida real?';
    akiIAAtivos.set(akKey, ses);

    const card = gerarCardAkinator({
      estado: 'pergunta',
      perguntaNum: 1,
      texto: ses.perguntaAtual,
      subtexto: 'Pense em QUALQUER personagem/pessoa (anime, game, filme, série, Miraculous, real!)',
      confianca: 15,
      jogador: pushName
    });
    const cap = decorarNatal(
      '🔮 Akinator Global IA · Pergunta #1',
      `✨ Pense em *QUALQUER* personagem ou pessoa do mundo (animes, filmes, séries, games, futebol, música, Miraculous...)\n\n` +
      `💬 *${ses.perguntaAtual}*\n\n› Responda direto no chat: \`sim\`, \`não\`, \`não sei\`, \`provavelmente sim\` ou \`provavelmente não\`!`
    );
    await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = { handleJogosV23, verificarRespostaJogosV23, ALL_JOGOS_V23_COMMANDS };
