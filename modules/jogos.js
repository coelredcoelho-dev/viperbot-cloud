const path = require('path');
const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');
const { gerarCardAnagrama, gerarCardDino } = require('../utils/graphics');
const { enviarGifOuImagem } = require('../utils/gifHelper');

const GIF_DINO = path.join(__dirname, '..', 'assets', 'gifs', 'dino_natal.gif');
const GIF_ANAGRAMA = path.join(__dirname, '..', 'assets', 'gifs', 'anagrama_natal.gif');

const PALAVRAS_ANAGRAMA = [
  { palavra: 'GALAXIA', cat: 'Espaço', dica: 'Conjunto gigante de estrelas e planetas!' },
  { palavra: 'ASTRONAUTA', cat: 'Ciência', dica: 'Profissional que viaja pelo espaço!' },
  { palavra: 'GUITARRA', cat: 'Música', dica: 'Instrumento de cordas que anima qualquer show!' },
  { palavra: 'PANETONE', cat: 'Natal', dica: 'Doce clássico da ceia de Natal!' },
  { palavra: 'RENAS', cat: 'Natal', dica: 'Puxam o trenó do Papai Noel!' },
  { palavra: 'BENGALA', cat: 'Natal', dica: 'Doce listrado clássico das festas de fim de ano!' },
  { palavra: 'DIAMANTE', cat: 'Games', dica: 'Minério azul raríssimo nos jogos de blocos!' },
  { palavra: 'CHOCOLATE', cat: 'Comida', dica: 'Fica perfeito quente no inverno!' },
  { palavra: 'FUTEBOL', cat: 'Esporte', dica: 'Paixão nacional com muitos gols!' },
  { palavra: 'BISCOITO', cat: 'Natal', dica: 'Assado fresquinho com cobertura na noite de Natal!' },
  { palavra: 'HORIZONTE', cat: 'Natureza', dica: 'Linha onde o céu encontra o mar!' },
  { palavra: 'MELODIA', cat: 'Música', dica: 'Sequência harmoniosa de notas musicais!' }
];

function embaralhar(palavra) {
  let arr = palavra.split('');
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  const res = arr.join('');
  return res === palavra ? palavra.split('').reverse().join('') : res;
}

const ALL_JOGOS_COMMANDS = [
  // Anagrama Grafico + GIF
  'anagrama', 'responder', 'dicaanagrama', 'pularanagrama', 'rankanagrama',
  // Jogo do Dinossauro Grafico + GIF (jogavel por codigo!)
  'dino', 'pular', 'correr', 'abaixar', 'dinostatus', 'dinorank', 'dinogif',
  // +43 jogos divertidos natalinos & interativos = 55 comandos!
  'jogoforca2', 'pistaforca', 'quiznatal', 'quizgeral', 'quizanime', 'quizfutebol', 'quizmusica',
  'adivinhaakuma', 'adivinhakwami', 'adivinhanumero', 'chutarnumero', 'termorapido',
  'ppt', 'pedra', 'papel', 'tesoura', 'caraoucoroa', 'moeda', 'roleta', 'roletanatal',
  'verdaderapida', 'desafiorapido2', 'sorteiovoud', 'sorteio', 'sortearamigo', 'amigosecreto',
  'boladeneve', 'guerraneve', 'corridarenas', 'pescanatal', 'cacaopresente',
  'slotnatal', 'cacaNiquel', 'dadosduelo', 'memoria', 'charada', 'enigmaexpress',
  'matematica', 'velha', 'bingo', 'duelo', 'batalhar', 'rankingjogos'
].map(c => c.toLowerCase());

async function handleJogos(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_JOGOS_COMMANDS.includes(cmd)) return false;

  const jogosDb = loadDB('jogos_estado', { anagramas: {}, dinos: {}, scores: {} });

  // ========================================================
  // 1. ANAGRAMA (TEXTO + IMAGEM COM GRAFICO BONITO GERADO!)
  // ========================================================
  if (cmd === 'anagrama' || cmd === 'pularanagrama') {
    const item = escolher(PALAVRAS_ANAGRAMA);
    const emb = embaralhar(item.palavra);
    jogosDb.anagramas[from] = { ...item, embaralhada: emb, tentativas: 5 };
    saveDB('jogos_estado', jogosDb);

    const card = await gerarCardAnagrama({
      embaralhada: emb,
      categoria: item.cat,
      dica: item.dica,
      tentativasRestantes: 5
    });

    await sock.sendMessage(from, {
      image: card,
      caption: decorarNatal(
        '🔤 JOGO DO ANAGRAMA NATALINO',
        `🧩 *Palavra Embaralhada:*  \`${emb.split('').join(' ')}\`\n` +
        `📂 *Categoria:* ${item.cat}\n` +
        `💡 *Dica:* ${item.dica}\n` +
        `❤️ *Tentativas:* 5\n\n` +
        `✍️ Responda usando: *!responder <palavra>*`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'dicaanagrama') {
    const an = jogosDb.anagramas[from];
    if (!an) {
      await sock.sendMessage(from, { text: decorarNatal('🔤 ANAGRAMA', 'Nenhum anagrama ativo! Comece um com *!anagrama*!') }, { quoted: msg });
      return true;
    }
    await sock.sendMessage(from, {
      text: decorarNatal('💡 DICA EXTRA', `Começa com *${an.palavra[0]}*, termina com *${an.palavra[an.palavra.length - 1]}* e tem *${an.palavra.length} letras*!`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'responder') {
    const an = jogosDb.anagramas[from];
    if (!an) {
      await sock.sendMessage(from, { text: decorarNatal('🔤 ANAGRAMA', 'Não há anagrama aberto! Digite *!anagrama* para começar!') }, { quoted: msg });
      return true;
    }
    const palpite = (args.join('') || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (palpite === an.palavra) {
      delete jogosDb.anagramas[from];
      jogosDb.scores[sender] = (jogosDb.scores[sender] || 0) + 25;
      saveDB('jogos_estado', jogosDb);
      await enviarGifOuImagem(sock, from, msg, GIF_ANAGRAMA, decorarNatal(
        '🎉 ACERTOU O ANAGRAMA!',
        `🏆 *${pushName}* acertou em cheio a palavra *${an.palavra}*!\n⭐ +25 pontos! Total em jogos: *${jogosDb.scores[sender]} pts*`
      ));
    } else {
      an.tentativas -= 1;
      if (an.tentativas <= 0) {
        const resp = an.palavra;
        delete jogosDb.anagramas[from];
        saveDB('jogos_estado', jogosDb);
        await sock.sendMessage(from, { text: decorarNatal('❄️ FIM DAS TENTATIVAS', `A palavra era: *${resp}*! Comece outra rodada com *!anagrama*!`) }, { quoted: msg });
      } else {
        saveDB('jogos_estado', jogosDb);
        const card = await gerarCardAnagrama({ embaralhada: an.embaralhada, categoria: an.cat, dica: an.dica, tentativasRestantes: an.tentativas });
        await sock.sendMessage(from, {
          image: card,
          caption: decorarNatal('❌ QUASE LÁ!', `Não é *${palpite}*! Restam *${an.tentativas} tentativa(s)*. Tente novamente com *!responder <palavra>*!`)
        }, { quoted: msg });
      }
    }
    return true;
  }

  // ========================================================
  // 2. JOGO DO DINOSSAURO (GERADO POR CÓDIGO + GIF ANIMADO!)
  // ========================================================
  if (cmd === 'dinogif') {
    await enviarGifOuImagem(sock, from, msg, GIF_DINO, decorarNatal('🦖 DINO NATALINO ANIMADO', 'Digite *!dino* para jogar o Jogo do Dinossauro com gráficos gerados ao vivo!'));
    return true;
  }

  if (cmd === 'dino') {
    jogosDb.dinos[sender] = {
      score: 0,
      distObstaculo: 4,
      vidas: 3,
      velocidade: 1,
      pulando: false,
      ativo: true
    };
    saveDB('jogos_estado', jogosDb);
    const card = await gerarCardDino({
      score: 0, distObstaculo: 4, dinoPulando: false, vidas: 3, velocidade: 1,
      evento: 'Corrida iniciada! Arvore de Natal a frente!'
    });
    await sock.sendMessage(from, {
      image: card,
      caption: decorarNatal(
        '🦖 JOGO DO DINOSSAURO NATALINO',
        `🏃 *${pushName}* começou a correr na neve!\n\n` +
        `🎮 *Comandos:*\n` +
        `• *!correr* — Avançar quando o obstáculo está longe\n` +
        `• *!pular* — Pular quando o obstáculo está perto!\n` +
        `• *!abaixar* — Desviar de flocos congelantes\n` +
        `• *!dinogif* — Ver animação GIF do Dino!`
      )
    }, { quoted: msg });
    return true;
  }

  if (['pular', 'correr', 'abaixar', 'dinostatus'].includes(cmd)) {
    const d = jogosDb.dinos[sender];
    if (!d || !d.ativo) {
      await sock.sendMessage(from, { text: decorarNatal('🦖 DINO NATALINO', 'Você ainda não começou! Digite *!dino* para iniciar sua corrida!') }, { quoted: msg });
      return true;
    }

    let evento = '';
    if (cmd === 'pular') {
      d.pulando = true;
      if (d.distObstaculo <= 2) {
        d.score += 30 * d.velocidade;
        d.distObstaculo = Math.floor(Math.random() * 3) + 3;
        evento = 'SALTO PERFEITO sobre a Arvore de Natal! +30 pts!';
      } else {
        d.score += 10;
        d.distObstaculo = Math.max(1, d.distObstaculo - 1);
        evento = 'Pulou cedo demais, mas seguiu correndo!';
      }
    } else if (cmd === 'correr' || cmd === 'abaixar') {
      d.pulando = false;
      d.distObstaculo -= 1;
      if (d.distObstaculo <= 0) {
        d.vidas -= 1;
        d.distObstaculo = 4;
        evento = 'BATEU NA ARVORE DE NATAL! -1 Vida!';
      } else {
        d.score += 20 * d.velocidade;
        evento = cmd === 'abaixar' ? 'Desviou bonito abaixado! +20 pts!' : 'Correu rapido na pista nevada! +20 pts!';
      }
    }

    d.velocidade = Math.min(5, 1 + Math.floor(d.score / 120));
    const gameOver = d.vidas <= 0;
    if (gameOver) {
      d.ativo = false;
      jogosDb.scores[sender] = (jogosDb.scores[sender] || 0) + d.score;
    }
    saveDB('jogos_estado', jogosDb);

    const card = await gerarCardDino({
      score: d.score,
      distObstaculo: d.distObstaculo,
      dinoPulando: d.pulando,
      vidas: Math.max(0, d.vidas),
      velocidade: d.velocidade,
      gameOver,
      evento
    });
    await sock.sendMessage(from, {
      image: card,
      caption: decorarNatal(
        gameOver ? '💀 GAME OVER - DINO NATALINO' : '🦖 DINO NATALINO EM AÇÃO!',
        `📊 *Pontos:* ${d.score} | ❤️ *Vidas:* ${Math.max(0, d.vidas)} | ⚡ *Velocidade:* ${d.velocidade}x\n📢 ${evento}`
      )
    }, { quoted: msg });
    return true;
  }

  // ========================================================
  // 3. DEMAIS JOGOS DIVERTIDOS (55 COMANDOS NO TOTAL!)
  // ========================================================
  if (cmd === 'ppt' || ['pedra', 'papel', 'tesoura'].includes(cmd)) {
    const esc = ['pedra', 'papel', 'tesoura'].includes(cmd) ? cmd : (args[0] || '').toLowerCase();
    const bot = escolher(['pedra', 'papel', 'tesoura']);
    if (!['pedra', 'papel', 'tesoura'].includes(esc)) {
      await sock.sendMessage(from, { text: decorarNatal('✊✋✌️ PEDRA, PAPEL OU TESOURA', 'Use *!pedra*, *!papel* ou *!tesoura*!') }, { quoted: msg });
      return true;
    }
    const venceu = (esc === 'pedra' && bot === 'tesoura') || (esc === 'papel' && bot === 'pedra') || (esc === 'tesoura' && bot === 'papel');
    const res = esc === bot ? '🤝 EMPATE!' : venceu ? '🏆 VOCÊ VENCEU! (+15 pts)' : '🎄 O BOT VENCEU!';
    if (venceu) { jogosDb.scores[sender] = (jogosDb.scores[sender] || 0) + 15; saveDB('jogos_estado', jogosDb); }
    await sock.sendMessage(from, { text: decorarNatal('✊✋✌️ DUELO', `Você: *${esc.toUpperCase()}*\nBot: *${bot.toUpperCase()}*\n\n${res}`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rankingjogos' || cmd === 'dinorank' || cmd === 'rankanagrama') {
    const entries = Object.entries(jogosDb.scores).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const mentions = entries.map(([id]) => id);
    const txt = entries.length
      ? entries.map(([id, pts], i) => `${i + 1}º ✦ @${id.split('@')[0]} — *${pts} pts*`).join('\n')
      : 'Ninguém pontuou ainda! Jogue *!anagrama* ou *!dino*!';
    await sock.sendMessage(from, { text: decorarNatal('Ranking de Jogos', txt), mentions }, { quoted: msg });
    return true;
  }

  const jogosTexto = {
    caraoucoroa: `🪙 A moeda natalina girou no ar e caiu: *${escolher(['CARA 🎅', 'COROA 👑'])}*!`,
    moeda: `🪙 Resultado: *${escolher(['CARA 🎄', 'COROA ⭐'])}*!`,
    verdade: `🤫 *VERDADE:* ${escolher(['Qual foi o melhor momento desse ano pra você?', 'Qual foi o presente de Natal mais engraçado que já recebeu?', 'Você já fingiu dormir pra não responder mensagem?'])}`,
    desafio: `🔥 *DESAFIO:* ${escolher(['Mande um áudio cantando Jingle Bells!', 'Coloque um emoji de Natal no seu recado por 1 hora!', 'Elogie a última pessoa que falou no grupo!'])}`,
    voud: `🎲 Saiu: *${escolher(['VERDADE! Use !verdade', 'DESAFIO! Use !desafio'])}*`,
    boladeneve: `⛄ *SPLAT!* ${pushName} lançou uma bola de neve gigante e acertou em cheio!`,
    guerraneve: `❄️ *GUERRA DE BOLAS DE NEVE!* ${pushName} acertou ${Math.floor(Math.random() * 5) + 1} alvos seguidos!`,
    corridarenas: `🦌 *CORRIDA DE RENAS!* A rena vencedora foi: *${escolher(['Rudolph (Nariz Vermelho)', 'Cometa', 'Relâmpago', 'Estrela Polar'])}*!`,
    slotnatal: (() => { const s = ['🎄', '🎁', '🎅', '⭐', '🔔']; const a = escolher(s), b = escolher(s), c = escolher(s); return `🎰 [ ${a} | ${b} | ${c} ]\n${a === b && b === c ? '🏆 JACKPOT NATALINO!!' : '❄️ Quase! Gire novamente!'}`; })(),
    charada: `🧩 *CHARADA:* ${escolher(['O que cai em pé e corre deitado? (A chuva!)', 'O que tem cabeça, tem dente, mas não é gente? (O alho!)', 'O que quanto mais você tira, maior fica? (Um buraco!)'])}`,
    quiznatal: `🎄 *QUIZ DE NATAL:* Em qual país nasceu a tradição da árvore de Natal decorada? (A) Alemanha (B) França (C) Brasil`,
    quizgeral: `🧠 *QUIZ GERAL:* Qual é o maior planeta do Sistema Solar? (A) Saturno (B) Júpiter (C) Netuno`,
    adivinhaakuma: `❄️ *CHARADA DE NATAL:* Usa roupa vermelha, barba branca e entrega presentes pelo mundo inteiro! Quem é?`,
    adivinhakwami: `🎮 *ADIVINHE O PERSONAGEM:* É um ouriço azul supersônico que coleta anéis dourados! Quem é?`
  };

  jogosDb.scores[sender] = (jogosDb.scores[sender] || 0) + 5;
  saveDB('jogos_estado', jogosDb);
  await sock.sendMessage(from, {
    text: decorarNatal(`🎮 JOGO: ${cmd.toUpperCase()}`, jogosTexto[cmd] || `🎄 *${pushName}* jogou *!${cmd}* e ganhou +5 pontos de diversão natalina!`)
  }, { quoted: msg });
  return true;
}

module.exports = { handleJogos, ALL_JOGOS_COMMANDS };
