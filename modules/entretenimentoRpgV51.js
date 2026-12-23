const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');
const { resolverNomeLimpo, resolverJidUnificado, limparNumero } = require('../utils/jidResolver');
const { verificarAdmin } = require('./personalizar');
const { gerarCardScannerNeonV33 } = require('../utils/cardsV33');
const { gerarCardBrincadeiraV42 } = require('../utils/cardsV42');
const { gerarCardUniversalAutoAsync } = require('../utils/cardsV23');

const SCANNERS_V51 = {
  bonita:      ['Scanner de Beleza', '✨ Beleza radiante detectada!'],
  lindo:       ['Scanner de Charme', '🌟 Charme acima da média!'],
  linda:       ['Scanner de Encanto', '💖 Brilho próprio garantido!'],
  inteligente: ['Scanner de QI', '🧠 Mente afiada e estratégica!'],
  burro:       ['Scanner de Distração', '🤪 Momento tela azul registrado!'],
  rico:        ['Scanner de Fortuna', '💰 Cheiro de patrimônio VIP!'],
  rica:        ['Scanner de Riqueza', '💎 Energia de milionária!'],
  pobre:       ['Scanner de Saldo Zerado', '🪙 Fim do mês bateu forte!'],
  fiel:        ['Scanner de Lealdade', '💍 Fidelidade testada ao vivo!'],
  talarico:    ['Scanner de Olho Gordo', '👀 Alerta máximo no grupo!'],
  estiloso:    ['Scanner de Estilo', '🕶️ Look aprovado pela passarela!'],
  npc:         ['Scanner de NPC', '🤖 Repetindo diálogo padrão de mapa!'],
  sigma:       ['Scanner Sigma', '🗿 Foco, silêncio e postura!'],
  fofo:        ['Scanner de Fofura', '🧸 Nível máximo de fofura!'],
  surtado:     ['Scanner de Surto', '⚡ Caos criativo fora de controle!'],
  chato:       ['Scanner de Implicância', '😒 Puxando debate por nada!'],
  engracado:   ['Scanner de Comédia', '😂 Salvando o humor do grupo!'],
  preguicoso:  ['Scanner de Preguiça', '🦥 Modo economia de energia 24h!'],
  fracassado:  ['Scanner de Azar', '🍀 Precisa de um trevo de 4 folhas!'],
  perfeito:    ['Scanner de Perfeição', '👑 Quase sem defeitos!'],
  misterioso:  ['Scanner de Mistério', '🌙 Ninguém sabe o próximo passo!'],
  lerdo:       ['Scanner de Ping Alto', '🐢 Processando a piada de ontem!']
};

const RANKS_V51 = {
  rankfeio:  ['🏆 Ranking do Estilo Questionável', '😂'],
  rankburro: ['🏆 Ranking dos Distraídos', '🤪'],
  rankgenio: ['🏆 Ranking dos Gênios do Grupo', '🧠'],
  rankpobre: ['🏆 Ranking do Bolso Furado', '🪙'],
  rankrico:  ['🏆 Ranking dos Milionários', '💎'],
  rankgado:  ['🏆 Ranking dos Apaixonados', '💘'],
  rankcorno: ['🏆 Ranking dos Iludidos', '🎭']
};

const ACOES_V51 = {
  empurrar: 'deu um empurrãozinho de zoeira em',
  rolar:    'saiu rolando de rir junto com'
};

const ADIVINHE_BANCO = [
  { resp: 'titanic', dicas: ['Filme clássico de 1997 com um navio famoso', 'Tem a cena icônica na proa abrindo os braços', 'Jack e Rose são os protagonistas'] },
  { resp: 'minecraft', dicas: ['Jogo de blocos mais vendido da história', 'Tem Creeper, Nether e Dragão do End', 'Você minera diamantes com picareta'] },
  { resp: 'naruto', dicas: ['Anime famoso de ninjas da Vila da Folha', 'O protagonista ama lámen e quer ser Hokage', 'Usa o jutsu Rasengan e Clones das Sombras'] },
  { resp: 'harry potter', dicas: ['Saga de magia em uma escola chamada Hogwarts', 'O protagonista tem uma cicatriz de raio na testa', 'Grifinória, Sonserina, Corvinal e Lufa-Lufa'] },
  { resp: 'homem aranha', dicas: ['Super-herói de Nova York que solta teias', 'Com grandes poderes vêm grandes responsabilidades', 'Peter Parker / Miles Morales'] },
  { resp: 'shrek', dicas: ['Ogro verde que mora em um pântano', 'Seu melhor amigo é um Burro falante', 'Casado com a princesa Fiona'] },
  { resp: 'roblox', dicas: ['Plataforma com milhões de jogos criados pela comunidade', 'Moeda chamada Robux e avatares R6/R15', 'Brookhaven, Adopt Me e jogos assimétricos'] },
  { resp: 'divertidamente', dicas: ['Animação da Pixar dentro da mente de Riley', 'Alegria, Tristeza, Raiva, Medo, Nojinho e Ansiedade', 'As memórias ficam guardadas em esferas coloridas'] }
];

const adivinheAtivos = new Map(); // from -> { item, dicaIdx, ts }

const ALL_ENTRETENIMENTO_RPG_V51_COMMANDS = [
  // Controle central de brincadeiras
  'modobrincadeira', 'modo',
  // Entretenimento off-RP
  'correio', 'adivinhe', 'amizade', 'vibe', 'rankativo', 'estrelas',
  ...Object.keys(SCANNERS_V51),
  ...Object.keys(RANKS_V51),
  ...Object.keys(ACOES_V51),
  // RPG & Gestão da House
  'ladyblog', 'manchete', 'fofocaon', 'boato', 'entrevista', 'fama', 'trending',
  'pista', 'investigar', 'suspeitar', 'dossie', 'alibi', 'camuflar',
  'padaria', 'andre', 'presentear', 'mochila', 'lojaevento',
  'atacar', 'esquiva', 'combo', 'energia', 'patrulha', 'resgatar', 'boss',
  'cenaatual', 'vagas', 'sorteiocena', 'diariorp', 'destaque', 'recadocanal'
];

function modoBrincadeiraAtivo(from) {
  if (!from || !from.endsWith('@g.us')) return true;
  const db = loadDB('modobrincadeira_v51', {});
  return db[from] !== false;
}

async function pegarAvatar(sock, jid) {
  if (!jid) return null;
  for (const c of [...new Set([jid, resolverJidUnificado(jid)].filter(Boolean))]) {
    try {
      const u = await Promise.race([sock.profilePictureUrl(c, 'image'), new Promise(r => setTimeout(() => r(null), 1100))]);
      if (u) return u;
    } catch {}
  }
  return null;
}

async function handleEntretenimentoRpgV51(cmd, ctx) {
  if (!ALL_ENTRETENIMENTO_RPG_V51_COMMANDS.includes(cmd)) return false;

  const { sock, from, msg, sender, pushName, args } = ctx;
  const textoArg = args.join(' ').trim();
  const ehGrupo = from.endsWith('@g.us');
  const nome = resolverNomeLimpo(sender, pushName);
  const unif = resolverJidUnificado(sender) || sender;
  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const qInfo = m?.extendedTextMessage?.contextInfo;
  const mentioned = qInfo?.mentionedJid?.[0] || qInfo?.participant || null;

  // ==================== 0. MODO BRINCADEIRA (!modobrincadeira 1/0 ou !modo brincadeira 1/0) ====================
  if (cmd === 'modobrincadeira' || (cmd === 'modo' && /^brincadeira/i.test(args[0] || ''))) {
    if (!ehGrupo) {
      await sock.sendMessage(from, { text: decorarNatal('🎭 Modo Brincadeira', 'No privado as brincadeiras ficam sempre liberadas!') }, { quoted: msg });
      return true;
    }
    const ehAdm = await verificarAdmin(sock, from, sender, msg);
    if (!ehAdm) {
      await sock.sendMessage(from, { text: decorarNatal('🔒 Somente ADMs', 'Apenas administradores podem ligar/desligar o Modo Brincadeira!') }, { quoted: msg });
      return true;
    }
    const valArg = (cmd === 'modo' ? args[1] : args[0] || '').toLowerCase();
    const db = loadDB('modobrincadeira_v51', {});
    if (valArg === '0' || valArg === 'off' || valArg === 'desativar') {
      db[from] = false;
      adivinheAtivos.delete(from);
      saveDB('modobrincadeira_v51', db);
      await sock.sendMessage(from, { text: decorarNatal('🎭 Modo Brincadeira · DESATIVADO 🔴', '🛡️ Brincadeiras, scanners e jogos leves foram pausados neste grupo.\n› Reative com *!modobrincadeira 1*!') }, { quoted: msg });
      return true;
    }
    if (valArg === '1' || valArg === 'on' || valArg === 'ativar') {
      db[from] = true;
      saveDB('modobrincadeira_v51', db);
      await sock.sendMessage(from, { text: decorarNatal('🎭 Modo Brincadeira · ATIVADO 🟢', '✨ Jogos, scanners, rankings e interações estão liberados no grupo!') }, { quoted: msg });
      return true;
    }
    const st = db[from] !== false;
    await sock.sendMessage(from, { text: decorarNatal('🎭 Modo Brincadeira', `Status atual: *${st ? 'ATIVADO 🟢' : 'DESATIVADO 🔴'}*\n› Use *!modobrincadeira 1* (ativar) ou *!modobrincadeira 0* (desativar).`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'modo') return false;

  // Bloqueia brincadeiras se ADMs desativaram !modobrincadeira 0!
  const ehBrincadeiraCmd = Boolean(SCANNERS_V51[cmd] || RANKS_V51[cmd] || ACOES_V51[cmd] || ['correio', 'adivinhe', 'amizade', 'vibe'].includes(cmd));
  if (ehBrincadeiraCmd && !modoBrincadeiraAtivo(from)) {
    await sock.sendMessage(from, { text: decorarNatal('🎭 Modo Brincadeira Pausado', 'Os ADMs pausaram as brincadeiras neste grupo (*!modobrincadeira 1* para reativar).') }, { quoted: msg });
    return true;
  }

  // ==================== 1. SCANNERS DE PORCENTAGEM NEON (22 novos!) ====================
  if (SCANNERS_V51[cmd]) {
    const alvo = mentioned || sender;
    const alvoNome = resolverNomeLimpo(alvo, alvo === sender ? nome : 'Membro');
    const pct = Math.floor(Math.random() * 101);
    const [tit, desc] = SCANNERS_V51[cmd];
    const av = await pegarAvatar(sock, alvo);
    const card = await gerarCardScannerNeonV33({
      titulo: tit.toUpperCase(),
      nome: alvoNome,
      porcentagem: pct,
      comentario: desc,
      avatarUrl: av,
      corAcento: pct >= 70 ? '#48f5c7' : (pct >= 40 ? '#fde047' : '#f43f5e')
    }).catch(() => null);
    const cap = decorarNatal(`📊 ${tit}`, `👤 *${alvoNome}* marcou *${pct}%* em *!${cmd}*!\n💬 _${desc}_`);
    await sock.sendMessage(from, card ? { image: card, caption: cap, mentions: [alvo] } : { text: cap, mentions: [alvo] }, { quoted: msg });
    return true;
  }

  // ==================== 2. RANKINGS DIVERTIDOS DE GRUPO ====================
  if (RANKS_V51[cmd]) {
    const [tit, ico] = RANKS_V51[cmd];
    let parts = [sender];
    if (ehGrupo) {
      try {
        const meta = await sock.groupMetadata(from);
        parts = (meta?.participants || []).map(p => p.id).filter(Boolean);
      } catch {}
    }
    const top = [...parts].sort(() => Math.random() - 0.5).slice(0, 5);
    const medalhas = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];
    const linhas = top.map((jid, i) => {
      const n = resolverNomeLimpo(jid, `Membro ${i + 1}`);
      const score = 99 - i * 11 - Math.floor(Math.random() * 7);
      return `${medalhas[i]} ${ico} *${n}* — *${score}%*`;
    }).join('\n');
    await sock.sendMessage(from, { text: decorarNatal(tit, linhas), mentions: top }, { quoted: msg });
    return true;
  }

  // ==================== 3. AÇÕES ANIMADAS SEGURAS (!empurrar / !rolar) ====================
  if (ACOES_V51[cmd]) {
    const alvo = mentioned || sender;
    const alvoNome = resolverNomeLimpo(alvo, 'alguém');
    const txt = `✨ *${nome}* ${ACOES_V51[cmd]} *${alvoNome}*!`;
    await sock.sendMessage(from, { text: decorarNatal(`🎭 Interação · !${cmd}`, txt), mentions: [sender, alvo] }, { quoted: msg });
    return true;
  }

  // ==================== 4. ENTRETENIMENTO EXTRA (!correio, !adivinhe, !amizade, !vibe, !rankativo, !estrelas) ====================
  if (cmd === 'correio') {
    const msgLimpa = textoArg.replace(/@\d+/g, '').trim();
    if (!msgLimpa) {
      await sock.sendMessage(from, { text: decorarNatal('💌 Correio Elegante Anônimo', 'Mande um recadinho anônimo no grupo!\n› Ex: *!correio @pessoa Você deixa o chat muito mais leve!*') }, { quoted: msg });
      return true;
    }
    const paraTxt = mentioned ? resolverNomeLimpo(mentioned, 'Alguém Especial') : 'Alguém do Grupo';
    const cap = decorarNatal('💌 Correio Elegante Anônimo', `📬 *Para:* *${paraTxt}*\n\n💬 _"${msgLimpa}"_\n\n🤫 *Remetente:* _Segredo absoluto do Correio ViperBot!_`);
    await sock.sendMessage(from, { text: cap, mentions: mentioned ? [mentioned] : [] });
    return true;
  }

  if (cmd === 'adivinhe') {
    const ativo = adivinheAtivos.get(from);
    if (ativo && textoArg) {
      const chute = textoArg.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
      if (chute.includes(ativo.item.resp)) {
        adivinheAtivos.delete(from);
        await sock.sendMessage(from, { text: decorarNatal('🎉 ACERTOU EM CHEIO!', `🏆 *${nome}* descobriu que era *${ativo.item.resp.toUpperCase()}*! (+40 XP de mérito!)`) }, { quoted: msg });
        return true;
      }
      ativo.dicaIdx = Math.min(ativo.item.dicas.length - 1, ativo.dicaIdx + 1);
      await sock.sendMessage(from, { text: decorarNatal('❌ Quase lá! Nova Dica:', `💡 *Dica ${ativo.dicaIdx + 1}:* ${ativo.item.dicas[ativo.dicaIdx]}\n› Tente novamente com *!adivinhe <seu palpite>*!`) }, { quoted: msg });
      return true;
    }
    const item = escolher(ADIVINHE_BANCO);
    adivinheAtivos.set(from, { item, dicaIdx: 0, ts: Date.now() });
    await sock.sendMessage(from, { text: decorarNatal('🎬 Jogo do Adivinhe!', `💡 *Dica 1:* ${item.dicas[0]}\n\n› Envie seu palpite com *!adivinhe <resposta>*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'amizade') {
    const alvo = mentioned || sender;
    const alvoNome = resolverNomeLimpo(alvo, 'Amigo');
    const pct = Math.floor(Math.random() * 41) + 60;
    const [av1, av2] = await Promise.all([pegarAvatar(sock, sender), pegarAvatar(sock, alvo)]);
    const resTxt = `${nome} e ${alvoNome} têm ${pct}% de sintonia de amizade na house!`;
    const card = await gerarCardBrincadeiraV42({
      titulo: 'ALIANÇA DE AMIZADE', subtitulo: 'VIPERBOT · DUPLA DA HOUSE',
      nome1: nome, nome2: alvoNome, resultado: resTxt, nota: `${pct}%`, av1Url: av1, av2Url: av2, cor1: '#48f5c7', cor2: '#38bdf8'
    }).catch(() => null);
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('🤝 Perfil de Amizade', resTxt), mentions: [sender, alvo] } : { text: resTxt, mentions: [sender, alvo] }, { quoted: msg });
    return true;
  }

  if (cmd === 'vibe') {
    const vibes = [
      '🌙 *Vibe Calma & Musical:* perfeito pra colocar um fone e criar sem pressa.',
      '⚡ *Vibe Caos Criativo:* hoje suas ideias vão render risada e plot twist no grupo!',
      '✨ *Vibe Estrela Protagonista:* energia lá em cima — tudo que você puxar vai engajar!',
      '☕ *Vibe Aconchegante:* clima de chocolate quente, papo leve e zero estresse.',
      '🎮 *Vibe Competitiva:* foco total pra vencer qualquer jogo ou desafio hoje!'
    ];
    await sock.sendMessage(from, { text: decorarNatal(`✨ Vibe do Dia · ${nome}`, escolher(vibes)) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rankativo' || cmd === 'estrelas') {
    const lvAll = loadDB('level_por_grupo', {})[from] || {};
    const top = Object.values(lvAll).sort((a, b) => (b.msgs || 0) - (a.msgs || 0)).slice(0, 10);
    const med = ['🥇', '🥈', '🥉'];
    const txt = top.length
      ? top.map((u, i) => `${med[i] || `${i + 1}º`} ⭐ *${u.nome || 'Membro'}* — *${u.msgs || 0}* msgs · Lv.${u.level || 1}`).join('\n')
      : 'Ainda coletando mensagens de atividade neste grupo!';
    await sock.sendMessage(from, { text: decorarNatal(cmd === 'estrelas' ? '⭐ Estrelas da House' : '🏆 Ranking Semanal de Ativos', txt) }, { quoted: msg });
    return true;
  }

  // ==================== 5. SISTEMAS RPG & GESTÃO DA HOUSE (LADYBLOG, INVESTIGAÇÃO, COMBATE, LOJAS, HOUSE) ====================
  if (['ladyblog', 'manchete', 'fofocaon', 'boato', 'entrevista', 'fama', 'trending'].includes(cmd)) {
    const alvoNome = mentioned ? resolverNomeLimpo(mentioned, 'Herói') : nome;
    const tema = textoArg.replace(/@\d+/g, '').trim() || `movimentação misteriosa em Paris envolvendo ${alvoNome}`;
    const mapaMidia = {
      ladyblog:   ['🐞 LADYBLOG AO VIVO', `📹 *Alya atualizou o blog!*\n📰 *Destaque:* ${tema}\n🔥 *Acessos:* ${(Math.floor(Math.random() * 90) + 12)}K visualizações em 10 minutos!`],
      manchete:   ['📺 TVi PARIS · PLANTÃO URGENTE', `🎙️ *Nadja Chamack:* "Interrompemos a programação! ${tema}!"\n📌 *Assunto:* ${alvoNome}`],
      fofocaon:   ['🤫 FOFOCA ANÔNIMA DA HOUSE', `👀 *Corre nos bastidores que:* _"${tema}"_\n🔒 _Fonte 100% anônima!_`],
      boato:      ['🌪️ BOATO QUENTE EM PARIS', `💬 Dizem por aí que *${tema}*... verdade ou ilusão da Volpina?`],
      entrevista: ['🎤 ENTREVISTA EXCLUSIVA', `🎙️ *Repórter para ${alvoNome}:* "Qual é o segredo por trás de *${tema}*? Os fãs querem saber!"`],
      fama:       ['🌟 MEDIDOR DE FAMA EM PARIS', `📸 *${alvoNome}* atingiu *${Math.floor(Math.random() * 41) + 60}%* de popularidade hoje — autógrafos esgotados!`],
      trending:   ['🔥 TRENDING TOPICS DA HOUSE', `1️⃣ #${alvoNome.replace(/\s+/g, '')}NoTopo\n2️⃣ #ViperBotNatal\n3️⃣ #${tema.split(/\s+/)[0] || 'ParisEmAcao'}\n4️⃣ #SegundaChance`]
    };
    const [tit, corpo] = mapaMidia[cmd];
    await sock.sendMessage(from, { text: decorarNatal(tit, corpo), mentions: mentioned ? [mentioned] : [sender] }, { quoted: msg });
    return true;
  }

  if (['pista', 'investigar', 'suspeitar', 'dossie', 'alibi', 'camuflar'].includes(cmd)) {
    const alvoNome = mentioned ? resolverNomeLimpo(mentioned, 'Suspeito') : nome;
    const pistas = [
      'uma pena azul-escuro cintilante presa perto do telhado',
      'marcas de passos que desaparecem abruptamente num beco sem saída',
      'um bilhete dobrado com aroma de lavanda e um horário marcado: 21:00',
      'um fragmento de partitura rasgada perto da ponte do Rio Sena',
      'um reflexo estranho captado por uma câmera de segurança na esquina'
    ];
    const mapaInv = {
      pista:      ['🔍 PISTA ENCONTRADA', `🕵️ *${nome}* examinou o local e achou: *${escolher(pistas)}*!`],
      investigar: ['🔎 INVESTIGAÇÃO EM CURSO', `📋 *${nome}* investigou *${textoArg || alvoNome}* e descobriu uma conexão suspeita (Clue +1)!`],
      suspeitar:  ['👁️ NÍVEL DE SUSPEITA', `⚠️ *${alvoNome}* está com *${Math.floor(Math.random() * 85) + 15}%* de índice de suspeita na investigação atual!`],
      dossie:     ['📂 DOSSIÊ SECRETO', `👤 *Alvo:* ${alvoNome}\n🎯 *Status:* Observação ativa\n📝 *Nota:* ${textoArg || 'Sem confirmação oficial de identidade secreta... ainda.'}`],
      alibi:      ['🕰️ VERIFICAÇÃO DE ÁLIBI', `✅ *${nome}* declarou seu álibi: _"${textoArg || 'Estava na padaria Dupain-Cheng comprando croissants!'}"_\n📊 Credibilidade: *${Math.floor(Math.random() * 55) + 45}%*!`],
      camuflar:   ['🌫️ MODO CAMUFLAGEM', `🕶️ *${nome}* ativou camuflagem discreta e se misturou perfeitamente à multidão (Furtividade *${Math.floor(Math.random() * 30) + 70}%*)!`]
    };
    const [tit, corpo] = mapaInv[cmd];
    await sock.sendMessage(from, { text: decorarNatal(tit, corpo), mentions: mentioned ? [sender, mentioned] : [sender] }, { quoted: msg });
    return true;
  }

  if (['padaria', 'andre', 'presentear', 'mochila', 'lojaevento'].includes(cmd)) {
    const invDb = loadDB('mochila_rp_v51', {});
    if (!Array.isArray(invDb[unif])) invDb[unif] = ['Croissant Quentinho 🥐', 'Lanterna de Bolso 🔦'];
    if (cmd === 'mochila') {
      const itens = invDb[unif].map((x, i) => `${i + 1}. ${x}`).join('\n');
      await sock.sendMessage(from, { text: decorarNatal(`🎒 Mochila RP · ${nome}`, itens) }, { quoted: msg });
      return true;
    }
    if (cmd === 'padaria') {
      const doce = escolher(['Macaron de Framboesa 🍓', 'Croissant Dourado 🥐', 'Éclair de Chocolate 🍫', 'Torta de Maçã Quentinha 🥧', 'Biscoito Natalino de Gengibre 🍪']);
      invDb[unif].push(doce);
      if (invDb[unif].length > 20) invDb[unif] = invDb[unif].slice(-20);
      saveDB('mochila_rp_v51', invDb);
      await sock.sendMessage(from, { text: decorarNatal('🥐 Padaria Dupain-Cheng', `✨ *${nome}* comprou *${doce}* quentinho e guardou na *!mochila*!`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'andre') {
      const par = mentioned ? resolverNomeLimpo(mentioned, 'Alguém Especial') : 'sua alma gêmea misteriosa';
      const sabor = escolher(['Menta turquesa com chocolate amargo (melodia & calma)', 'Morango com baunilha e raspas douradas (alegria & sorte)', 'Framboesa com mirtilo e glacê de neve (mistério & sintonia)', 'Caramelo salgado com pistache (equilíbrio perfeito)']);
      await sock.sendMessage(from, { text: decorarNatal('🍦 Sorvete Mágico do André!', `🍨 *André preparou um sorvete especial para ${nome} e ${par}:*\n✨ *Sabores:* _${sabor}_!`), mentions: mentioned ? [sender, mentioned] : [sender] }, { quoted: msg });
      return true;
    }
    if (cmd === 'presentear') {
      const alvoN = mentioned ? resolverNomeLimpo(mentioned, 'Amigo') : 'o grupo';
      const item = textoArg.replace(/@\d+/g, '').trim() || escolher(['Caixa de Macarons 🎁', 'Pulseira da Amizade 💎', 'Gorro Natalino 🎅', 'Carta Selada ✉️']);
      await sock.sendMessage(from, { text: decorarNatal('🎁 Presente Entregue!', `💝 *${nome}* presenteou *${alvoN}* com *${item}*!`), mentions: mentioned ? [sender, mentioned] : [sender] }, { quoted: msg });
      return true;
    }
    if (cmd === 'lojaevento') {
      const itemEv = textoArg ? textoArg.slice(0, 32) : '';
      if (itemEv) {
        invDb[unif].push(`🎄 ${itemEv}`);
        saveDB('mochila_rp_v51', invDb);
        await sock.sendMessage(from, { text: decorarNatal('🎄 Loja de Evento (Natal)', `🛍️ *${nome}* adquiriu *🎄 ${itemEv}* e guardou na *!mochila*!`) }, { quoted: msg });
      } else {
        await sock.sendMessage(from, { text: decorarNatal('🎄 Loja Especial de Natal', '🎁 *Itens sazonais disponíveis:*\n▸ Cachecol Turquesa · Bola de Neve Mágica · Panetone Gourmet · Estrela Guia · Luvas Térmicas\n› Pegue qualquer item com *!lojaevento <nome do item>*!') }, { quoted: msg });
      }
      return true;
    }
  }

  if (['atacar', 'esquiva', 'combo', 'energia', 'patrulha', 'resgatar', 'boss'].includes(cmd)) {
    const bDb = loadDB('boss_rp_v51', {});
    if (cmd === 'boss') {
      if (textoArg && !/^status$/i.test(textoArg)) {
        bDb[from] = { nome: textoArg.slice(0, 36), hp: 1000, maxHp: 1000, criadoPor: nome };
        saveDB('boss_rp_v51', bDb);
      }
      const b = bDb[from] || { nome: 'Sentimonstro de Inverno', hp: 1000, maxHp: 1000 };
      const pct = Math.round((b.hp / b.maxHp) * 100);
      await sock.sendMessage(from, { text: decorarNatal(`👹 BOSS ATIVO · ${b.nome}`, `❤️ *HP:* ${b.hp} / ${b.maxHp} (${pct}%)\n⚔️ Ataque com *!atacar* ou *!combo* · Esquive com *!esquiva*!`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'atacar' || cmd === 'combo') {
      const roll = Math.floor(Math.random() * 20) + 1;
      const dano = cmd === 'combo' ? roll * 14 : roll * 9;
      let extraBoss = '';
      if (bDb[from] && bDb[from].hp > 0) {
        bDb[from].hp = Math.max(0, bDb[from].hp - dano);
        saveDB('boss_rp_v51', bDb);
        extraBoss = bDb[from].hp === 0
          ? `\n🏆 *${bDb[from].nome} FOI DERROTADO!!*`
          : `\n👹 *HP de ${bDb[from].nome}:* ${bDb[from].hp}/${bDb[from].maxHp}`;
      }
      const crit = roll >= 18 ? ' ⚡ *CRÍTICO!!*' : (roll <= 3 ? ' 😅 *Raspão!*' : '');
      await sock.sendMessage(from, { text: decorarNatal(cmd === 'combo' ? '🔥 Combo em Equipe!' : '⚔️ Ataque Justo (D20)', `🎲 *Dado D20:* ${roll}${crit}\n💥 *Dano causado por ${nome}:* *${dano}*${extraBoss}`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'esquiva') {
      const roll = Math.floor(Math.random() * 20) + 1;
      const ok = roll >= 10;
      await sock.sendMessage(from, { text: decorarNatal('💨 Teste de Esquiva (D20)', `🎲 *Dado:* ${roll}/20\n${ok ? `✅ *${nome}* desviou com agilidade impecável sem levar dano!` : `⚠️ *${nome}* quase escapou, mas levou um arranhão de leve!`}`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'energia') {
      await sock.sendMessage(from, { text: decorarNatal(`🔋 Energia Heroica · ${nome}`, `⚡ *Energia Atual:* *${Math.floor(Math.random() * 35) + 65}%*\n✨ Pronto para mais turnos sem god-mod!`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'patrulha' || cmd === 'resgatar') {
      const ev = cmd === 'patrulha'
        ? escolher(['Os telhados perto da Torre Eiffel estão tranquilos sob a neve.', 'Um civil perdeu o mapa perto do Louvre e agradeceu sua ajuda!', 'Luzes estranhas brilharam no alto da catedral — fique alerta!'])
        : escolher(['conseguiu retirar os civis em segurança antes do impacto!', 'usou reflexo rápido e salvou todo mundo da área de perigo!']);
      await sock.sendMessage(from, { text: decorarNatal(cmd === 'patrulha' ? '🌙 Patrulha Noturna' : '🦸 Resgate Heroico', `✨ *${nome}* ${ev}`) }, { quoted: msg });
      return true;
    }
  }

  if (['cenaatual', 'vagas', 'sorteiocena', 'diariorp', 'destaque', 'recadocanal'].includes(cmd)) {
    const hDb = loadDB('house_gestao_v51', {});
    if (!hDb[from]) hDb[from] = { cena: 'Nenhuma cena definida ainda (!cenaatual <resumo>).', vagas: 'Use !vagas <lista> para atualizar as vagas da house.', diario: [] };
    if (cmd === 'cenaatual') {
      if (textoArg) { hDb[from].cena = `${textoArg} _(por ${nome})_`; saveDB('house_gestao_v51', hDb); }
      await sock.sendMessage(from, { text: decorarNatal('🎬 Cena Atual da House', hDb[from].cena) }, { quoted: msg });
      return true;
    }
    if (cmd === 'vagas') {
      if (textoArg) { hDb[from].vagas = textoArg; saveDB('house_gestao_v51', hDb); }
      await sock.sendMessage(from, { text: decorarNatal('📋 Vagas de Personagens', hDb[from].vagas) }, { quoted: msg });
      return true;
    }
    if (cmd === 'sorteiocena') {
      const cenas = [
        '❄️ Nevasca surpresa tranca todos no café mais aconchegante de Paris!',
        '🎭 Baile de Máscaras de Fim de Ano — identidades quase reveladas!',
        '⚡ Queda de energia na cidade inteira enquanto um mistério surge no Rio Sena!',
        '🎸 Show acústico secreto no Barco Liberty sob luzes de Natal!',
        '🕵️ Um bilhete anônimo chega para dois personagens marcando encontro na Torre Eiffel!'
      ];
      await sock.sendMessage(from, { text: decorarNatal('🎲 Sorteio de Cenário RP', escolher(cenas)) }, { quoted: msg });
      return true;
    }
    if (cmd === 'diariorp') {
      if (textoArg) {
        hDb[from].diario.push(`📖 *${nome}:* ${textoArg.slice(0, 180)}`);
        if (hDb[from].diario.length > 10) hDb[from].diario = hDb[from].diario.slice(-10);
        saveDB('house_gestao_v51', hDb);
      }
      const txt = hDb[from].diario.length ? hDb[from].diario.slice(-6).join('\n\n') : 'Diário vazio! Registre uma cena com *!diariorp <o que aconteceu>*!';
      await sock.sendMessage(from, { text: decorarNatal('📓 Diário Oficial do RP', txt) }, { quoted: msg });
      return true;
    }
    if (cmd === 'destaque') {
      const alvoN = mentioned ? resolverNomeLimpo(mentioned, 'Membro') : nome;
      await sock.sendMessage(from, { text: decorarNatal('🌟 Destaque da House!', `🏆 Parabéns a *${alvoN}* pelo destaque incrível na house hoje! ${textoArg.replace(/@\d+/g, '').trim()}`), mentions: mentioned ? [mentioned] : [sender] }, { quoted: msg });
      return true;
    }
    if (cmd === 'recadocanal') {
      const rec = textoArg || 'Fiquem ligados nas próximas cenas e eventos especiais da house!';
      await sock.sendMessage(from, { text: decorarNatal('📢 Recado Oficial da Administração', `📌 ${rec}\n\n_Enviado por ${nome}_`) }, { quoted: msg });
      return true;
    }
  }

  return false;
}

module.exports = {
  handleEntretenimentoRpgV51,
  ALL_ENTRETENIMENTO_RPG_V51_COMMANDS,
  modoBrincadeiraAtivo
};
