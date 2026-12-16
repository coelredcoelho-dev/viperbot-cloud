const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');
const { chamarLLMReal } = require('../utils/kwamiAI');
const { resolverJidUnificado, resolverNomeLimpo } = require('../utils/jidResolver');
const { enviarInterativo, botaoRapido, botaoUrl } = require('../utils/interactive');
const { getBaseUrlPublica } = require('./webAppV36');
const fs = require('fs');
const path = require('path');
const os = require('os');
const dashAtivos = new Map();
const {
  gerarCardAnagramaDesafioV32,
  gerarCardAnagramaResolvidoV32,
  gerarCardJuizV32,
  gerarCardDinoV32,
  gerarCardViperDashV38,
  gerarCardShippoV32
} = require('../utils/cardsV32');

const ALL_JOGOS_V32_COMMANDS = [
  // Quiz A-E completo com pontos, tentativas e ranking
  'quiz', 'rankquiz', 'pararquiz',
  // Anagrama HD (estilo blocos neon!)
  'anagrama', 'pular', 'rankanagrama',
  // Jogos com Juiz IA
  'tribunal', 'acusar', 'defesa', 'veredito', 'debater', 'sobreviveria', 'juiz',
  // Dino Interativo
  'dino', 'dinopular', 'dinoabaixar', 'dinocorrer', 'dinorank', 'viperdash', 'sonic', 'speedydash', 'dashboost', 'dashpular',
  // Shippo / Dupla HD
  'dupla', 'shippo'
];

// ==================== BANCO DE QUIZ A-E (40+ PERGUNTAS VARIADAS) ====================
const QUIZ_PERGUNTAS = [
  { cat: 'Ciências', p: 'Qual planeta é conhecido como Planeta Vermelho?', ops: ['Vênus', 'Júpiter', 'Marte', 'Saturno', 'Netuno'], r: 'C' },
  { cat: 'Ciências', p: 'Qual é o maior órgão do corpo humano?', ops: ['Coração', 'Fígado', 'Pele', 'Pulmão', 'Cérebro'], r: 'C' },
  { cat: 'Ciências', p: 'Qual gás as plantas absorvem na fotossíntese?', ops: ['Oxigênio', 'Nitrogênio', 'Gás Carbônico (CO2)', 'Hélio', 'Hidrogênio'], r: 'C' },
  { cat: 'Ciências', p: 'Quantos ossos aproximadamente tem o corpo humano adulto?', ops: ['106', '206', '306', '156', '250'], r: 'B' },
  { cat: 'Ciências', p: 'Qual é o símbolo químico do Ouro?', ops: ['Ag', 'Fe', 'Go', 'Au', 'Cu'], r: 'D' },
  { cat: 'Geografia', p: 'Qual é o maior oceano do planeta Terra?', ops: ['Atlântico', 'Índico', 'Ártico', 'Pacífico', 'Antártico'], r: 'D' },
  { cat: 'Geografia', p: 'Qual é a capital do Japão?', ops: ['Quioto', 'Osaka', 'Tóquio', 'Seul', 'Hiroshima'], r: 'C' },
  { cat: 'Geografia', p: 'Em qual continente fica o deserto do Saara?', ops: ['Ásia', 'África', 'América do Sul', 'Oceania', 'Europa'], r: 'B' },
  { cat: 'Geografia', p: 'Qual o país com maior área territorial do mundo?', ops: ['China', 'Canadá', 'Estados Unidos', 'Brasil', 'Rússia'], r: 'E' },
  { cat: 'Geografia', p: 'Qual é a capital da França?', ops: ['Lyon', 'Marselha', 'Paris', 'Nice', 'Bordeaux'], r: 'C' },
  { cat: 'História', p: 'Em que ano o Brasil proclamou sua independência?', ops: ['1808', '1822', '1889', '1500', '1840'], r: 'B' },
  { cat: 'História', p: 'Qual civilização antiga construiu as pirâmides de Gizé?', ops: ['Romanos', 'Gregos', 'Maias', 'Egípcios', 'Incas'], r: 'D' },
  { cat: 'História', p: 'Em que ano o homem pisou na Lua pela primeira vez?', ops: ['1959', '1965', '1969', '1972', '1980'], r: 'C' },
  { cat: 'Games', p: 'Qual bloco no Minecraft NÃO pode ser quebrado no modo sobrevivência?', ops: ['Obsidiana', 'Netherite', 'Bedrock', 'Diamante', 'Esmeralda'], r: 'C' },
  { cat: 'Games', p: 'Qual empresa criou o jogo Roblox?', ops: ['Mojang', 'Epic Games', 'Roblox Corporation', 'Nintendo', 'Valve'], r: 'C' },
  { cat: 'Games', p: 'Qual é o mascote oficial da Nintendo?', ops: ['Sonic', 'Crash', 'Pikachu', 'Mario', 'Link'], r: 'D' },
  { cat: 'Games', p: 'No Minecraft, quantas barras de ferro são necessárias para fazer uma bigorna?', ops: ['9', '27', '31', '18', '15'], r: 'C' },
  { cat: 'Natal', p: 'Em qual país surgiu a tradição da árvore de Natal decorada?', ops: ['França', 'Alemanha', 'Brasil', 'Japão', 'Itália'], r: 'B' },
  { cat: 'Música', p: 'Quantas cordas tem normalmente uma guitarra ou violão padrão?', ops: ['4', '5', '6', '7', '8'], r: 'C' },
  { cat: 'Esportes', p: 'Quantos jogadores de cada time entram em campo numa partida oficial de futebol?', ops: ['9', '10', '11', '12', '7'], r: 'C' },
  { cat: 'Tecnologia', p: 'Qual linguagem é o motor principal dos navegadores web e do Node.js?', ops: ['Java', 'Python', 'JavaScript', 'C++', 'Ruby'], r: 'C' },
  { cat: 'Cultura Pop', p: 'Qual banda lançou o clássico "Bohemian Rhapsody"?', ops: ['The Beatles', 'Queen', 'Nirvana', 'Coldplay', 'AC/DC'], r: 'B' },
  { cat: 'Cultura Pop', p: 'Em Naruto, qual é o nome da raposa de nove caudas?', ops: ['Shukaku', 'Gyuki', 'Kurama', 'Matatabi', 'Son Goku'], r: 'C' },
  { cat: 'Cultura Pop', p: 'Qual é o poder principal do Satoru Gojo em Jujutsu Kaisen?', ops: ['Chamas Azuis', 'Ilimitado (Infinito)', 'Controle de Sombras', 'Alquimia', 'Teletransporte Simples'], r: 'B' },
  { cat: 'Esportes', p: 'Quantos jogadores de cada time começam em campo no futebol?', ops: ['7', '9', '10', '11', '12'], r: 'D' },
  { cat: 'Esportes', p: 'Qual país tem mais títulos da Copa do Mundo FIFA?', ops: ['Alemanha', 'Itália', 'Argentina', 'Brasil', 'França'], r: 'D' },
  { cat: 'Tecnologia', p: 'O que significa a sigla "HTML"?', ops: ['HyperText Markup Language', 'High Tech Modern Link', 'Home Tool Markup List', 'Hyperlink Transfer Mode', 'Host Text Machine Logic'], r: 'A' },
  { cat: 'Lógica', p: 'Quanto é 12 × 12?', ops: ['124', '132', '144', '156', '148'], r: 'C' },
  { cat: 'Lógica', p: 'Se um trem elétrico viaja para o norte, para onde vai a fumaça?', ops: ['Sul', 'Norte', 'Leste', 'Oeste', 'Trem elétrico não solta fumaça'], r: 'E' },
  { cat: 'Astronomia', p: 'Qual é a estrela mais próxima da Terra?', ops: ['Sirius', 'Alpha Centauri', 'Sol', 'Betelgeuse', 'Polaris'], r: 'C' }
];

// ==================== BANCO DE ANAGRAMA HD ====================
const PALAVRAS_ANAGRAMA_V32 = [
  { palavra: 'SUCO', dica: 'BEBIDA' },
  { palavra: 'ESPECTADOR', dica: 'PESSOA QUE ASSISTE' },
  { palavra: 'GUITARRA', dica: 'INSTRUMENTO MUSICAL' },
  { palavra: 'CONSTELACAO', dica: 'CONJUNTO DE ESTRELAS' },
  { palavra: 'DIAMANTE', dica: 'MINÉRIO RARO' },
  { palavra: 'PANETONE', dica: 'DOCE DE NATAL' },
  { palavra: 'BORBOLETA', dica: 'INSETO COM ASAS' },
  { palavra: 'CHOCOLATE', dica: 'DOCE FAVORITO' },
  { palavra: 'TEMPESTADE', dica: 'CHUVA COM RAIOS' },
  { palavra: 'COMPUTADOR', dica: 'TECNOLOGIA' },
  { palavra: 'AVENTURA', dica: 'VIAGEM INCRÍVEL' },
  { palavra: 'UNIVERSO', dica: 'ESPAÇO SIDERAL' },
  { palavra: 'AMIZADE', dica: 'LAÇO ESPECIAL' },
  { palavra: 'MISTERIO', dica: 'ALGO SECRETO' },
  { palavra: 'CORACAO', dica: 'ÓRGÃO E SENTIMENTO' },
  { palavra: 'FLAMINGO', dica: 'AVE ROSA' },
  { palavra: 'VULCAO', dica: 'SOLTA LAVA' },
  { palavra: 'PLANETA', dica: 'CORPO CELESTE' },
  { palavra: 'HORIZONTE', dica: 'ONDE O CÉU ENCONTRA O MAR' },
  { palavra: 'CARAMELO', dica: 'DOCE OU CACHORRO' },
  { palavra: 'MELODIA', dica: 'SOM HARMONIOSO' },
  { palavra: 'CASTELO', dica: 'MORADA REAL' },
  { palavra: 'RELAMPAGO', dica: 'LUZ NO CÉU' },
  { palavra: 'LENDARIO', dica: 'RARIDADE MÁXIMA' }
];

const quizAtivos = new Map();       // from -> { q, tentativas: Map<uId, number>, ts }
const anagramasAtivos = new Map();  // from -> { palavra, embaralhada, dica, recompensa, pontos, ts }
const tribunaisAtivos = new Map();  // from -> { reuNome, acusacao, argumentos: [], ts }
const dinosAtivos = new Map();      // `${from}:${uId}` -> { pontos, obstaculo, vivo, ts }

function normLimpo(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '').trim();
}

function embaralharPalavra(p) {
  const arr = [...p];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  const s = arr.join('');
  return s === p ? [...p].reverse().join('') : s;
}

function darGoldsRapido(userId, valor, pushName) {
  const unif = resolverJidUnificado(userId);
  const gdb = loadDB('golds_vida', {});
  if (!gdb[unif]) gdb[unif] = { id: unif, nome: pushName || 'Membro', carteira: 500, banco: 250, investido: 0, valorCasa: 0 };
  gdb[unif].carteira = (gdb[unif].carteira || 0) + valor;
  saveDB('golds_vida', gdb);
}

async function lancarNovoAnagrama(sock, from, msg = null) {
  const item = escolher(PALAVRAS_ANAGRAMA_V32);
  const emb = embaralharPalavra(item.palavra);
  const st = { palavra: item.palavra, embaralhada: emb, dica: item.dica, recompensa: 1000, pontos: 10, ts: Date.now() };
  anagramasAtivos.set(from, st);
  const card = await gerarCardAnagramaDesafioV32(st);
  const cap = `🧩 *ANAGRAMA ATIVO!*\n💡 Dica: *${item.dica}*\n🔤 Letras: *${emb.split('').join(' ')}*\n› _Basta digitar a palavra certa no chat!_`;
  await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: decorarNatal('Desafio do Anagrama', cap) }, msg ? { quoted: msg } : {});
}

/**
 * DETECTOR DE RESPOSTAS DIRETAS NO CHAT (Quiz A/B/C/D/E & Anagrama HD!)
 */
async function detectarRespostaJogosV32(sock, from, msg, sender, pushName, texto) {
  if (!texto || texto.startsWith('!') || texto.startsWith('/')) return false;
  const unif = resolverJidUnificado(sender);
  const nome = resolverNomeLimpo(sender, pushName);

  // 1. RESPOSTA DIRETA DO ANAGRAMA HD!
  const ana = anagramasAtivos.get(from);
  if (ana && Date.now() - ana.ts < 10 * 60 * 1000) {
    if (normLimpo(texto) === normLimpo(ana.palavra)) {
      anagramasAtivos.delete(from);
      darGoldsRapido(sender, ana.recompensa, nome);
      const rDb = loadDB('rank_anagrama_v32', {});
      if (!rDb[unif]) rDb[unif] = { nome, pts: 0, acertos: 0 };
      rDb[unif].nome = nome;
      rDb[unif].pts += ana.pontos;
      rDb[unif].acertos += 1;
      saveDB('rank_anagrama_v32', rDb);

      let avUrl = null;
      try { avUrl = await sock.profilePictureUrl(sender, 'image'); } catch {}
      const cardWin = await gerarCardAnagramaResolvidoV32({
        palavra: ana.palavra, dica: ana.dica, vencedor: nome, avatarUrl: avUrl, recompensa: ana.recompensa
      });
      await sock.sendMessage(from, cardWin
        ? { image: cardWin, caption: `🏆 *${nome}* desvendou *${ana.palavra}* e ganhou *+${ana.recompensa} Golds* (+${ana.pontos} pts)!` }
        : { text: decorarNatal('🏆 Anagrama Resolvido!', `*${nome}* acertou *${ana.palavra}*! (+${ana.recompensa} Golds)`) }, { quoted: msg });
      return true;
    }
  }

  // 2. RESPOSTA DIRETA DO QUIZ (APENAS A, B, C, D ou E!)
  const qz = quizAtivos.get(from);
  if (qz && Date.now() - qz.ts < 5 * 60 * 1000) {
    const letra = texto.trim().toUpperCase();
    if (/^[ABCDE]$/.test(letra)) {
      const hoje = new Date().toISOString().slice(0, 10);
      const qDb = loadDB('rank_quiz_v32', {});
      if (!qDb[unif]) qDb[unif] = { nome, pts: 0, acertos: 0, dia: hoje, respHoje: 0 };
      if (qDb[unif].dia !== hoje) { qDb[unif].dia = hoje; qDb[unif].respHoje = 0; }
      qDb[unif].nome = nome;

      const tent = (qz.tentativas.get(unif) || 0) + 1;
      qz.tentativas.set(unif, tent);

      if (letra === qz.q.r) {
        quizAtivos.delete(from);
        const ptsGanho = tent === 1 ? 10 : (tent === 2 ? 5 : (tent === 3 ? 2 : 0));
        qDb[unif].pts += ptsGanho;
        qDb[unif].acertos += 1;
        qDb[unif].respHoje += 1;
        saveDB('rank_quiz_v32', qDb);
        const golds = ptsGanho * 50;
        if (golds > 0) darGoldsRapido(sender, golds, nome);

        await sock.sendMessage(from, {
          text: decorarNatal(
            '🎯 QUIZ ACERTADO!',
            `🏆 *${nome}* acertou na *${tent}ª tentativa*!\n` +
            `✅ *Resposta:* *${qz.q.r}) ${qz.q.ops['ABCDE'.indexOf(qz.q.r)]}*\n` +
            `⚡ *Ganhos:* *+${ptsGanho} pontos*${golds ? ` · *+${golds} Golds*` : ''}\n` +
            `⏰ *Respostas hoje:* ${qDb[unif].respHoje}/10  │  *Total:* ${qDb[unif].pts} pts\n› Próxima pergunta: *!quiz*`
          )
        }, { quoted: msg });
        return true;
      } else {
        qDb[unif].pts = Math.max(0, qDb[unif].pts - 1);
        saveDB('rank_quiz_v32', qDb);
        await sock.sendMessage(from, {
          text: `❌ *${nome}*, letra *${letra}* incorreta! *(-1 ponto)* — Tente outra letra (A, B, C, D ou E)!`
        }, { quoted: msg });
        return true;
      }
    }
  }

  return false;
}

async function handleJogosV32(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_JOGOS_V32_COMMANDS.includes(cmd)) return false;

  const unif = resolverJidUnificado(sender);
  const nome = resolverNomeLimpo(sender, pushName);
  const textoArg = args.join(' ').trim();
  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const qInfo = m?.extendedTextMessage?.contextInfo;
  const mentioned = qInfo?.mentionedJid || [];

  // ==================== 1. QUIZ A-E (EXATAMENTE NO FORMATO PEDIDO!) ====================
  if (cmd === 'pararquiz') {
    quizAtivos.delete(from);
    await sock.sendMessage(from, { text: decorarNatal('Quiz Encerrado', '◈ Rodada de quiz finalizada! Inicie outra com *!quiz*.') }, { quoted: msg });
    return true;
  }

  if (cmd === 'rankquiz') {
    const qDb = loadDB('rank_quiz_v32', {});
    const top = Object.values(qDb).sort((a, b) => (b.pts || 0) - (a.pts || 0)).slice(0, 10);
    const txt = top.length
      ? top.map((u, i) => `${['🥇','🥈','🥉'][i] || `${i+1}º`} *${u.nome}* — *${u.pts} pts* _(${u.acertos} acertos)_`).join('\n')
      : '◈ Ninguém pontuou no Quiz ainda! Use *!quiz* para começar!';
    await sock.sendMessage(from, { text: decorarNatal('🏆 Ranking Quiz', txt) }, { quoted: msg });
    return true;
  }

  if (cmd === 'quiz') {
    const q = escolher(QUIZ_PERGUNTAS);
    quizAtivos.set(from, { q, tentativas: new Map(), ts: Date.now() });
    const hoje = new Date().toISOString().slice(0, 10);
    const qDb = loadDB('rank_quiz_v32', {});
    const respHoje = (qDb[unif]?.dia === hoje ? qDb[unif].respHoje : 0) || 0;

    const msgQuiz =
      `╭━━━━━━━━━━━━━━━━━╮\n` +
      `┃  🎯 *QUIZ* 🎯\n` +
      `╰━━━━━━━━━━━━━━━━━╯\n\n` +
      `📚 *Categoria:* ${q.cat}\n\n` +
      `❓ *Pergunta:*\n${q.p}\n\n` +
      `*Alternativas:*\n\n` +
      `🅰️ ${q.ops[0]}\n` +
      `🅱️ ${q.ops[1]}\n` +
      `🅲 ${q.ops[2]}\n` +
      `🅳 ${q.ops[3]}\n` +
      `🅴 ${q.ops[4]}\n\n` +
      `⚡ *Sistema de pontos:*\n` +
      `🥇 1ª tentativa: +10 pontos\n` +
      `🥈 2ª tentativa: +5 pontos\n` +
      `🥉 3ª tentativa: +2 pontos\n` +
      `⚪ 4ª+ tentativa: 0 pontos\n` +
      `❌ Erro: -1 ponto\n\n` +
      `📝 Digite apenas a letra (A, B, C, D ou E)\n` +
      `⏰ Respostas hoje: ${respHoje}/10`;

    await sock.sendMessage(from, { text: msgQuiz }, { quoted: msg });
    return true;
  }

  // ==================== 2. ANAGRAMA HD ====================
  if (cmd === 'anagrama' || cmd === 'pular') {
    await lancarNovoAnagrama(sock, from, msg);
    return true;
  }

  if (cmd === 'rankanagrama') {
    const rDb = loadDB('rank_anagrama_v32', {});
    const top = Object.values(rDb).sort((a, b) => (b.pts || 0) - (a.pts || 0)).slice(0, 10);
    const txt = top.length
      ? top.map((u, i) => `${['🥇','🥈','🥉'][i] || `${i+1}º`} *${u.nome}* — *${u.pts} pts* _(${u.acertos} palavras)_`).join('\n')
      : '◈ Nenhum vencedor de anagrama ainda! Comece com *!anagrama*!';
    await sock.sendMessage(from, { text: decorarNatal('🏆 Ranking Anagrama', txt) }, { quoted: msg });
    return true;
  }

  // ==================== 3. JOGOS COM JUIZ IA (!tribunal, !acusar, !defesa, !veredito, !debater, !sobreviveria, !juiz) ====================
  if (cmd === 'tribunal') {
    const alvoJid = mentioned[0] || qInfo?.participant || null;
    const acusacao = textoArg.replace(/@\d+/g, '').trim() || 'roubou o último pedaço de pizza do grupo e fingiu demência';
    const reuNome = alvoJid ? resolverNomeLimpo(alvoJid, 'Réu') : nome;
    tribunaisAtivos.set(from, { reuNome, acusacao, argumentos: [`Acusação inicial (${nome}): ${acusacao}`], ts: Date.now() });
    await sock.sendMessage(from, {
      text: decorarNatal(
        '⚖️ SESSÃO DO TRIBUNAL ABERTA!',
        `👤 *Réu no banco:* *${reuNome}*\n📜 *Acusação:* _${acusacao}_\n\n` +
        `▸ Acuse mais: *!acusar <prova/argumento>*\n` +
        `▸ Defenda o réu: *!defesa <argumento>*\n` +
        `▸ Chamar o Juiz IA: *!veredito*`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'acusar' || cmd === 'defesa') {
    const tb = tribunaisAtivos.get(from);
    if (!tb) {
      await sock.sendMessage(from, { text: decorarNatal('⚖️ Tribunal', '◈ Nenhum julgamento aberto! Abra um com *!tribunal @pessoa motivo*!') }, { quoted: msg });
      return true;
    }
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal('⚖️ Argumento', `Escreva seu argumento! Ex: *!${cmd} eu tenho prints provando tudo!*`) }, { quoted: msg });
      return true;
    }
    tb.argumentos.push(`${cmd === 'acusar' ? 'Promotoria' : 'Defesa'} (${nome}): ${textoArg}`);
    await sock.sendMessage(from, { text: decorarNatal(cmd === 'acusar' ? '📜 Nova Prova Anexada!' : '🛡️ Defesa Registrada!', `✦ *${nome}* falou ao tribunal! Quando quiser a sentença do Juiz IA, use *!veredito*.`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'veredito') {
    const tb = tribunaisAtivos.get(from);
    if (!tb) {
      await sock.sendMessage(from, { text: decorarNatal('⚖️ Veredito', '◈ Nenhum julgamento aberto! Use *!tribunal @pessoa motivo*.') }, { quoted: msg });
      return true;
    }
    tribunaisAtivos.delete(from);
    const sys = `Você é um Juiz de Tribunal de WhatsApp super criativo, engraçado e justo. Julgue o caso de "${tb.reuNome}" com base nos autos:\n${tb.argumentos.join('\n')}\nRetorne APENAS JSON:\n{"veredito":"CULPADO! ou INOCENTE!","nota":88,"vencedor":"nome de quem teve melhor argumento","resumo":"sentença engraçada e criativa em até 2 frases"}`;
    let res = null;
    const raw = await chamarLLMReal(sys, [], tb.acusacao);
    if (raw) { try { const mm = raw.match(/\{[\s\S]*\}/); if (mm) res = JSON.parse(mm[0]); } catch {} }
    if (!res?.veredito) {
      const culp = Math.random() < 0.55;
      res = {
        veredito: culp ? 'CULPADO COM AGRAVANTE DE CARA DE PAU!' : 'INOCENTE POR FALTA DE PROVAS!',
        nota: Math.floor(Math.random() * 30) + 70,
        vencedor: nome,
        resumo: culp ? `O juiz bateu o martelo! ${tb.reuNome} terá que pagar 1 elogio no chat e admitir tudo!` : `A defesa convenceu a corte inteira! ${tb.reuNome} sai livre sob aplausos!`
      };
    }
    const card = await gerarCardJuizV32({ titulo: `TRIBUNAL · RÉU: ${tb.reuNome}`, ...res });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('⚖️ Veredito do Juiz IA!', `*${res.veredito}*\n${res.resumo}`) } : { text: decorarNatal('⚖️ Veredito', `${res.veredito}\n${res.resumo}`) }, { quoted: msg });
    return true;
  }

  if (['debater', 'sobreviveria', 'juiz'].includes(cmd)) {
    if (!textoArg) {
      const ex = cmd === 'sobreviveria'
        ? '*!sobreviveria eu me escondo num mercado cheio de doces e faço amizade com os zumbis*'
        : (cmd === 'debater' ? '*!debater pizza com abacaxi deveria ser proibida*' : '*!juiz quem tem razão: dormir cedo ou virar a madrugada jogando?*');
      await sock.sendMessage(from, { text: decorarNatal(`⚖️ Juiz IA · !${cmd}`, `Mande sua ideia/plano/dilema pro Juiz IA julgar com nota de 0 a 100!\n› Ex: ${ex}`) }, { quoted: msg });
      return true;
    }
    const modoDesc = cmd === 'sobreviveria'
      ? 'Avalie se o plano de sobrevivência do jogador funcionaria num apocalipse real ou se ele morreria nos primeiros 5 minutos!'
      : (cmd === 'debater' ? 'Avalie a força do argumento de debate do jogador com humor inteligente!' : 'Dê um veredito imparcial e espirituoso para o dilema apresentado!');
    const sys = `Você é o Juiz IA do grupo. ${modoDesc} Jogador: "${nome}". Retorne APENAS JSON:\n{"veredito":"frase curta impactante (máx 32 chars)","nota":75,"resumo":"julgamento inteligente e divertido em 2 frases"}`;
    let res = null;
    const raw = await chamarLLMReal(sys, [], textoArg);
    if (raw) { try { const mm = raw.match(/\{[\s\S]*\}/); if (mm) res = JSON.parse(mm[0]); } catch {} }
    if (!res?.veredito) {
      const nt = Math.floor(Math.random() * 75) + 20;
      res = {
        veredito: nt >= 65 ? 'APROVADO PELO JUIZ! ⚖️' : 'REPROVADO SEM RECURSO! 💥',
        nota: nt,
        resumo: nt >= 65 ? `${nome} apresentou uma estratégia sólida que convenceu a bancada!` : `O Juiz analisou com carinho, mas o plano de ${nome} não duraria nem 10 minutos na prática!`
      };
    }
    const premio = (Number(res.nota) || 50) >= 70 ? 250 : 0;
    if (premio) darGoldsRapido(sender, premio, nome);
    const card = await gerarCardJuizV32({ titulo: `JUIZ IA · ${cmd.toUpperCase()}`, ...res, vencedor: premio ? `${nome} (+${premio} Golds)` : nome });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal(`⚖️ Nota ${res.nota}/100`, `${res.veredito}\n${res.resumo}`) } : { text: decorarNatal('⚖️ Juiz IA', res.resumo) }, { quoted: msg });
    return true;
  }

  // ==================== 4. DINO INTERATIVO COM BOTÕES CLICÁVEIS (v40!) ====================
  if (['dino', 'dinopular', 'dinoabaixar', 'dinocorrer', 'dinorank'].includes(cmd)) {
    const dk = `${from}:${unif}`;
    const urlDino60 = `${getBaseUrlPublica()}/app/jogo/dino`;

    if (cmd === 'dinorank') {
      const dDb = loadDB('rank_dino_v32', {});
      const top = Object.values(dDb).sort((a, b) => (b.recorde || 0) - (a.recorde || 0)).slice(0, 10);
      const txt = top.length ? top.map((u, i) => `${['🥇','🥈','🥉'][i] || `${i+1}º`} *${u.nome}* — *${u.recorde} pts*`).join('\n') : '◈ Sem recordes ainda! Comece com *!dino*!';
      await sock.sendMessage(from, { text: decorarNatal('🦖 Ranking Dino Runner', txt) }, { quoted: msg });
      return true;
    }

    const enviarFrameDino = async (cardBuf, bodyTxt, vivo) => {
      let tmpImg = null;
      if (cardBuf) {
        tmpImg = path.join(os.tmpdir(), `dino40_${Date.now()}_${Math.random().toString(36).slice(2,5)}.png`);
        fs.writeFileSync(tmpImg, cardBuf);
      }
      try {
        const btns = vivo
          ? [botaoRapido('⬆️ PULAR (!dinopular)', '!dinopular'), botaoRapido('⬇️ ABAIXAR (!dinoabaixar)', '!dinoabaixar'), botaoUrl('🕹️ Jogar 60fps Live', urlDino60)]
          : [botaoRapido('🔄 Jogar de Novo', '!dino'), botaoRapido('🏆 Ranking Dino', '!dinorank'), botaoUrl('🕹️ Jogar 60fps Live', urlDino60)];
        await enviarInterativo(sock, from, msg, {
          mediaPath: tmpImg,
          bodyText: bodyTxt,
          footerText: '∞ ViperBot · Cyber Dino Runner',
          buttons: btns
        });
      } finally {
        try { if (tmpImg && fs.existsSync(tmpImg)) fs.unlinkSync(tmpImg); } catch {}
      }
    };

    if (cmd === 'dino') {
      const obs = Math.random() < 0.6 ? 'cacto' : 'ptero';
      dinosAtivos.set(dk, { pontos: 0, obstaculo: obs, vivo: true, ts: Date.now() });
      const frase = obs === 'cacto' ? 'CACTO NA FRENTE! Toque em PULAR!' : 'PTERODACTILO VOANDO BAIXO! Toque em ABAIXAR!';
      const card = await gerarCardDinoV32({ jogador: nome, pontos: 0, obstaculo: obs, estado: 'vivo', frase });
      await enviarFrameDino(card, decorarNatal('🦖 Cyber Dino Iniciado!', `▸ ${frase}`), true);
      return true;
    }

    const st = dinosAtivos.get(dk);
    if (!st || !st.vivo) {
      await sock.sendMessage(from, { text: decorarNatal('🦖 Dino', 'Inicie uma corrida primeiro com *!dino*!') }, { quoted: msg });
      return true;
    }
    const acertou = (st.obstaculo === 'cacto' && cmd === 'dinopular') || (st.obstaculo === 'ptero' && cmd === 'dinoabaixar') || (cmd === 'dinocorrer' && Math.random() < 0.45);
    if (acertou) {
      st.pontos += 100;
      st.obstaculo = Math.random() < 0.55 ? 'cacto' : 'ptero';
      const frase = st.obstaculo === 'cacto' ? `Desviou! (+100) — CACTO chegando! Toque em PULAR!` : `Desviou! (+100) — PTERO baixo! Toque em ABAIXAR!`;
      const card = await gerarCardDinoV32({ jogador: nome, pontos: st.pontos, obstaculo: st.obstaculo, estado: 'vivo', frase });
      await enviarFrameDino(card, decorarNatal(`🦖 Score: ${st.pontos}`, `▸ ${frase}`), true);
    } else {
      st.vivo = false;
      dinosAtivos.delete(dk);
      const dDb = loadDB('rank_dino_v32', {});
      const prevRec = dDb[unif]?.recorde || 0;
      if (st.pontos > prevRec) { dDb[unif] = { nome, recorde: st.pontos }; saveDB('rank_dino_v32', dDb); }
      const premio = Math.round(st.pontos * 1.5);
      if (premio > 0) darGoldsRapido(sender, premio, nome);
      const frase = `BATEU NO ${st.obstaculo === 'cacto' ? 'CACTO' : 'PTERO'}! Score Final: ${st.pontos} (+${premio} Golds)`;
      const card = await gerarCardDinoV32({ jogador: nome, pontos: st.pontos, obstaculo: st.obstaculo, estado: 'morto', frase });
      await enviarFrameDino(card, decorarNatal('🦖 Game Over!', `▸ ${frase}`), false);
    }
    return true;
  }

  // ==================== 4B. VIPER DASH / SONIC JOGÁVEL DENTRO DA MENSAGEM (COM BOTÕES CLICÁVEIS + LINK 60FPS!) ====================
  if (['viperdash', 'sonic', 'speedydash', 'dashboost', 'dashpular'].includes(cmd)) {
    const dk = `${from}:${unif}`;
    const baseWeb = getBaseUrlPublica();
    const urlDash60 = `${baseWeb}/app/jogo/viperdash`;

    const enviarFrameDash = async (cardBuf, bodyTxt, vivo) => {
      let tmpImg = null;
      if (cardBuf) {
        tmpImg = path.join(os.tmpdir(), `vdash_${Date.now()}_${Math.random().toString(36).slice(2,5)}.png`);
        fs.writeFileSync(tmpImg, cardBuf);
      }
      try {
        const btns = vivo
          ? [botaoRapido('⚡ BOOST (+Rings)', '!dashboost'), botaoRapido('⬆️ JUMP (Pular)', '!dashpular'), botaoUrl('🕹️ Jogar 60fps Live', urlDash60)]
          : [botaoRapido('🔄 Jogar de Novo', '!viperdash'), botaoUrl('🕹️ Abrir 60fps Live', urlDash60)];
        await enviarInterativo(sock, from, msg, {
          mediaPath: tmpImg,
          bodyText: bodyTxt,
          footerText: '∞ ViperBot · Viper Dash Interativo',
          buttons: btns
        });
      } finally {
        try { if (tmpImg && fs.existsSync(tmpImg)) fs.unlinkSync(tmpImg); } catch {}
      }
    };

    if (['viperdash', 'sonic', 'speedydash'].includes(cmd)) {
      const perigo = escolher(['ring', 'laser', 'ring']);
      const st = { rings: 0, score: 0, speed: 1.0, perigo, vivo: true };
      dashAtivos.set(dk, st);
      const aviso = perigo === 'laser' ? 'LASER VERMELHO! Toque em JUMP para pular!' : 'RINGS NA PISTA! Toque em BOOST para acelerar!';
      const card = await gerarCardViperDashV38({ jogador: nome, ...st, estado: 'vivo', aviso });
      await enviarFrameDash(card, `⚡ *VIPER DASH INICIADO!*\n${aviso}\n▸ Rings: *0* │ Score: *0*`, true);
      return true;
    }

    const st = dashAtivos.get(dk);
    if (!st || !st.vivo) {
      await sock.sendMessage(from, { text: decorarNatal('⚡ Viper Dash', 'Inicie a corrida primeiro com *!viperdash* ou *!sonic*!') }, { quoted: msg });
      return true;
    }

    const acertou = (st.perigo === 'laser' && cmd === 'dashpular')
      || (st.perigo === 'boss' && cmd === 'dashboost')
      || (st.perigo === 'ring' && (cmd === 'dashboost' || cmd === 'dashpular'));

    if (acertou) {
      const ganhoR = cmd === 'dashboost' ? Math.floor(Math.random() * 8) + 6 : Math.floor(Math.random() * 4) + 3;
      st.rings += ganhoR;
      st.score += ganhoR * 35;
      st.speed = +(Math.min(4.5, st.speed + 0.2)).toFixed(1);
      st.perigo = (st.rings > 0 && st.rings % 25 < 7) ? 'boss' : escolher(['ring', 'laser', 'ring']);
      const aviso = st.perigo === 'laser'
        ? `+${ganhoR} Rings! CUIDADO: LASER VERMELHO — Toque em JUMP!`
        : (st.perigo === 'boss' ? `BOSS APARECEU! Toque em BOOST para atacar o Boss!` : `+${ganhoR} Rings coletados! Toque em BOOST ou JUMP!`);
      const card = await gerarCardViperDashV38({ jogador: nome, ...st, estado: 'vivo', aviso });
      await enviarFrameDash(card, `⚡ *${nome}* · Rings: *${st.rings}* │ Score: *${st.score}* │ *${st.speed}x*\n${aviso}`, true);
    } else {
      const perda = Math.max(1, Math.round(st.rings * 0.25));
      st.rings = Math.max(0, st.rings - perda);
      if (st.rings <= 0) {
        st.vivo = false;
        dashAtivos.delete(dk);
        const premio = Math.round(st.score * 0.4);
        if (premio > 0) darGoldsRapido(sender, premio, nome);
        const card = await gerarCardViperDashV38({ jogador: nome, ...st, estado: 'morto', aviso: `ACERTOU O OBSTÁCULO! Score Final: ${st.score} (+${premio} Golds)` });
        await enviarFrameDash(card, `💥 *FIM DE CORRIDA!*\n🏆 Score: *${st.score}* (+${premio} Golds)`, false);
      } else {
        st.perigo = escolher(['ring', 'laser']);
        const aviso = `Bateu! Perdeu ${perda} rings (restam ${st.rings})! Continue correndo!`;
        const card = await gerarCardViperDashV38({ jogador: nome, ...st, estado: 'vivo', aviso });
        await enviarFrameDash(card, `⚠️ *Quase!* Restam *${st.rings} rings* — ${st.perigo === 'laser' ? 'PULE o laser!' : 'Use BOOST!'}`, true);
      }
    }
    return true;
  }

  // ==================== 5. SHIPPO / DUPLA HD (Fiel ao print 210822.jpg!) ====================
  if (cmd === 'dupla' || cmd === 'shippo') {
    let j1 = mentioned[0] || sender;
    let j2 = mentioned[1] || (mentioned[0] ? sender : qInfo?.participant || null);

    // Se for !dupla sem marcar ninguém em grupo, sorteia 2 participantes reais do grupo!
    if (!j2 && from.endsWith('@g.us')) {
      try {
        const meta = await sock.groupMetadata(from);
        const parts = (meta?.participants || []).map(p => p.id).filter(Boolean);
        if (parts.length >= 2) {
          const sh = parts.sort(() => Math.random() - 0.5);
          j1 = sh[0];
          j2 = sh[1];
        }
      } catch {}
    }
    if (!j2) j2 = sender;

    const n1 = resolverNomeLimpo(j1, pushName);
    const n2 = resolverNomeLimpo(j2, 'Crush');
    let av1 = null, av2 = null;
    try { av1 = await sock.profilePictureUrl(j1, 'image'); } catch {}
    try { av2 = await sock.profilePictureUrl(j2, 'image'); } catch {}
    const pct = Math.floor(Math.random() * 101);
    const status = pct >= 85 ? '🔥 CASAL PERFEITO! VAI DAR NAMORO!' : pct >= 60 ? '💖 QUÍMICA FORTE NO AR!' : pct >= 35 ? '👀 TEM FUTURO SE CONVERSAREM!' : '💀 SÓ AMIZADE MESMO!';
    const card = await gerarCardShippoV32({ nome1: n1, nome2: n2, av1Url: av1, av2Url: av2, pct });
    const cap = `💘 *SHIPPO DO GRUPO* 💘\n\n💑 *${n1}* x *${n2}*\n❤️ *Amor:* ${pct}%\n💭 *Status:* ${status}`;
    await sock.sendMessage(from, card ? { image: card, caption: cap, mentions: [j1, j2] } : { text: cap, mentions: [j1, j2] }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = {
  handleJogosV32,
  detectarRespostaJogosV32,
  ALL_JOGOS_V32_COMMANDS
};
