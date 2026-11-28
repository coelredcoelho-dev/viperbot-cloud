const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');
const { enviarAkumatizadoCompleto, akumaList } = require('./miraculous');

const CLIMAS_PARIS = [
  '❄️ Nevasca suave cobrindo os telhados de Paris com luzes de Natal piscando.',
  '🌙 Noite estrelada gelada sobre a Torre Eiffel e o Rio Sena.',
  '⛈️ Tempestade repentina de raios roxos — sinal claro de um Akuma próximo!',
  '☀️ Manhã ensolarada de inverno com neblina leve na Ponte das Artes.',
  '🌅 Pôr do sol dourado refletindo nas janelas do Colégio Françoise Dupont.'
];

const GANCHOS_CENA = [
  'Um grito ecoa da Praça do Trocadéro enquanto a árvore de Natal gigante começa a flutuar!',
  'Uma borboleta roxa pousa silenciosamente no celular de um estudante abalado na biblioteca.',
  'As luzes da Torre Eiffel se apagam de repente e um holograma gigante aparece no céu de Paris!',
  'Um bilhete anônimo com selo dos Guardiões é deixado na porta da Padaria Dupain-Cheng.',
  'Um portal azul se abre no meio do Rio Sena trazendo uma versão alternativa de um aliado!'
];

const TWISTS = [
  '🌀 *PLOT TWIST:* O objeto akumatizado que vocês acharam era uma ilusão — o verdadeiro está com um civil assustado!',
  '🌀 *PLOT TWIST:* Um Sentimonstro oculto desperta no meio da cena para proteger o vilão!',
  '🌀 *PLOT TWIST:* O brinco/anel de um dos heróis apita: restam apenas 2 minutos antes de destransformar!',
  '🌀 *PLOT TWIST:* Um aliado inesperado aparece no telhado oferecendo ajuda — mas será confiável?',
  '🌀 *PLOT TWIST:* A nevasca apaga a visibilidade e força heróis e civis a se abrigarem juntos!'
];

const LOCAIS_CENA = [
  'Torre Eiffel', 'Padaria Dupain-Cheng', 'Colégio Françoise Dupont', 'Barco Liberty',
  'Museu do Louvre', 'Ponte das Artes', 'Hotel Le Grand Paris', 'Mansão Agreste',
  'Jardim das Tulherias', 'Metrô de Paris', 'Telhados de Montmartre', 'Praça do Trocadéro'
];

const ALL_RPG_COMMANDS = [
  // Controle de modo (Em Cena vs Fora de Cena)
  'rpgon', 'rpgoff', 'rpgstatus', 'rpgdica',
  // Auxilio EM CENA (sem moedas!)
  'rpgcena', 'rpgnarrar', 'rpgturno', 'rpgproximo', 'rpgordem', 'rpgclima', 'rpghora',
  'rpglocal', 'rpgakuma', 'rpgalerta', 'rpgtwist', 'rpgdano', 'rpgcura', 'rpgstatusficha',
  'rpgtransformar', 'rpgdestransformar', 'rpgtimer5min', 'rpgpoder', 'rpgacao', 'rpgsussurro',
  'rpgpensamento', 'rpgflashback', 'rpgtimeskip', 'rpgnpc', 'rpgevento', 'rpgresumo', 'rpgencerrar',
  // Dados de RPG
  'd4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100', 'rolar', 'testesorte', 'testeataque', 'testedefesa', 'testefurtividade', 'testepersuasao',
  // Auxilio FORA DE CENA (criacao, preparo e arquivo!)
  'criarficha', 'minhaficha', 'editarhistoria', 'editarpoder', 'editaraparencia',
  'geraroc', 'gerartrama', 'gerarvilao', 'gerarfala', 'diariorpg', 'regrasrpg'
];

function getGrupoRPG(db, from) {
  if (!db[from]) {
    db[from] = {
      ativo: false,
      tituloCena: 'Nenhuma cena ativa',
      local: 'Torre Eiffel',
      clima: CLIMAS_PARIS[0],
      hora: '20:30 (Véspera de Natal)',
      participantes: [],
      turnoAtual: 0,
      log: []
    };
  }
  return db[from];
}

function getFicha(fichas, userId, pushName) {
  if (!fichas[userId]) {
    fichas[userId] = {
      dono: pushName,
      nome: pushName,
      identidadeHeroi: 'Sem identidade definida',
      kwami: 'Nenhum',
      poder: 'A definir',
      aparencia: 'Traje natalino parisiense',
      historia: 'Use !editarhistoria <texto> para escrever sua história!',
      vida: 100,
      energia: 100,
      transformado: false,
      timerInicio: null
    };
  }
  return fichas[userId];
}

function rolarDado(lados) {
  return Math.floor(Math.random() * lados) + 1;
}

async function handleRPG(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_RPG_COMMANDS.includes(cmd)) return false;

  const rpgDb = loadDB('rpg_cenas', {});
  const fichasDb = loadDB('rpg_fichas', {});
  const sala = getGrupoRPG(rpgDb, from);
  const ficha = getFicha(fichasDb, sender, pushName);
  const textoArg = args.join(' ').trim();

  // DADOS (funcionam em cena ou fora!)
  const dadosMap = { d4: 4, d6: 6, d8: 8, d10: 10, d12: 12, d20: 20, d100: 100 };
  if (dadosMap[cmd] || cmd === 'rolar') {
    const lados = dadosMap[cmd] || (parseInt(args[0], 10) || 20);
    const val = rolarDado(lados);
    const crit = val === lados ? ' 🌟 *SUCESSO CRÍTICO!*' : val === 1 ? ' 💀 *FALHA CRÍTICA!*' : '';
    await sock.sendMessage(from, {
      text: decorarNatal(`🎲 ROLAGEM DE DADO (d${lados})`, `🎭 *${ficha.nome}* rolou *1d${lados}* e tirou: *${val}*!${crit}`)
    }, { quoted: msg });
    return true;
  }

  if (['testesorte', 'testeataque', 'testedefesa', 'testefurtividade', 'testepersuasao'].includes(cmd)) {
    const tipo = cmd.replace('teste', '').toUpperCase();
    const val = rolarDado(20);
    const res = val >= 15 ? '✅ Sucesso Brilhante!' : val >= 10 ? '⚡ Sucesso Parcial (com pequeno custo narrativo)' : '❌ Falha na ação — o adversário ganha vantagem!';
    await sock.sendMessage(from, {
      text: decorarNatal(`🎭 TESTE DE ${tipo}`, `🎲 *${ficha.nome}* tirou *${val}/20*\n📌 *Resultado:* ${res}`)
    }, { quoted: msg });
    return true;
  }

  // CONTROLE DE MODO EM CENA / FORA DE CENA
  if (cmd === 'rpgon') {
    sala.ativo = true;
    sala.tituloCena = textoArg || 'Noite de Natal em Paris';
    sala.log = [`Cena iniciada: ${sala.tituloCena}`];
    saveDB('rpg_cenas', rpgDb);
    await sock.sendMessage(from, {
      text: decorarNatal(
        '🎭 MODO RPG: EM CENA ATIVADO!',
        `🎬 *Cena:* ${sala.tituloCena}\n📍 *Local:* ${sala.local}\n🌦️ *Clima:* ${sala.clima}\n🕒 *Horário:* ${sala.hora}\n\n` +
        `✨ *Lembrete:* Este sistema NÃO usa moedas — ele serve para enriquecer sua história!\n` +
        `Use *!rpgturno* para entrar na fila, *!rpgakuma* para invocar um vilão com imagem, *!d20* para testes e *!rpgtwist* para reviravoltas!`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpgoff') {
    sala.ativo = false;
    saveDB('rpg_cenas', rpgDb);
    await sock.sendMessage(from, {
      text: decorarNatal(
        '📖 MODO RPG: FORA DE CENA',
        'A cena foi pausada! Enquanto não estão jogando, use as ferramentas criativas:\n' +
        '• *!criarficha <Nome> | <Herói>* — Montar seu personagem\n' +
        '• *!geraroc* — Ideia completa de novo personagem\n' +
        '• *!gerartrama* — Gerar episódio/arco novo\n' +
        '• *!gerarvilao* — Ideia de Akumatizado inédito\n' +
        '• *!diariorpg* — Ler o resumo das cenas anteriores'
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpgstatus' || cmd === 'rpgcena') {
    const fila = sala.participantes.length ? sala.participantes.map((p, i) => `${i === sala.turnoAtual ? '▶️' : '•'} ${p}`).join('\n') : 'Ninguém na fila ainda (!rpgturno)';
    await sock.sendMessage(from, {
      text: decorarNatal(
        `🎭 PAINEL DE CENA (${sala.ativo ? '🟢 EM CENA' : '🟡 FORA DE CENA'})`,
        `🎬 *Cena:* ${sala.tituloCena}\n📍 *Local:* ${sala.local}\n🌦️ *Clima:* ${sala.clima}\n🕒 *Horário:* ${sala.hora}\n\n👥 *Ordem de Turnos:*\n${fila}`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpgakuma' || cmd === 'rpgalerta') {
    const ak = escolher(akumaList);
    sala.log.push(`Alerta de Akuma: ${ak.nome} apareceu em ${sala.local}!`);
    saveDB('rpg_cenas', rpgDb);
    await enviarAkumatizadoCompleto(sock, from, msg, ak);
    return true;
  }

  if (cmd === 'rpgturno') {
    if (!sala.participantes.includes(ficha.nome)) sala.participantes.push(ficha.nome);
    saveDB('rpg_cenas', rpgDb);
    await sock.sendMessage(from, { text: decorarNatal('📋 FILA DE TURNOS', `✅ *${ficha.nome}* entrou na ordem de turnos!\n👥 Fila: ${sala.participantes.join(' → ')}`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpgproximo' || cmd === 'rpgordem') {
    if (!sala.participantes.length) {
      await sock.sendMessage(from, { text: decorarNatal('📋 TURNOS', 'Adicione jogadores primeiro com *!rpgturno*!') }, { quoted: msg });
      return true;
    }
    if (cmd === 'rpgproximo') sala.turnoAtual = (sala.turnoAtual + 1) % sala.participantes.length;
    saveDB('rpg_cenas', rpgDb);
    await sock.sendMessage(from, { text: decorarNatal('▶️ VEZ DE INTERPRETAR!', `🎭 Agora é o turno de: *${sala.participantes[sala.turnoAtual]}*!\n👥 Ordem completa: ${sala.participantes.join(' → ')}`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpgclima') {
    sala.clima = textoArg || escolher(CLIMAS_PARIS);
    saveDB('rpg_cenas', rpgDb);
    await sock.sendMessage(from, { text: decorarNatal('🌦️ CLIMA EM PARIS ATUALIZADO', sala.clima) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpglocal') {
    sala.local = textoArg || escolher(LOCAIS_CENA);
    saveDB('rpg_cenas', rpgDb);
    await sock.sendMessage(from, { text: decorarNatal('📍 CENÁRIO MUDOU!', `🗼 A cena agora se passa em: *${sala.local}*`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpghora') {
    sala.hora = textoArg || escolher(['08:15 (Manhã Gelada)', '14:30 (Tarde de Neve)', '19:45 (Anoitecer em Paris)', '23:55 (Quase Meia-Noite de Natal)']);
    saveDB('rpg_cenas', rpgDb);
    await sock.sendMessage(from, { text: decorarNatal('🕒 RELÓGIO DA CENA', `⏰ Horário atual no RPG: *${sala.hora}*`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpgnarrar' || cmd === 'rpgevento') {
    const nar = textoArg || escolher(GANCHOS_CENA);
    sala.log.push(`Narrador: ${nar}`);
    saveDB('rpg_cenas', rpgDb);
    await sock.sendMessage(from, { text: decorarNatal('🎙️ NARRAÇÃO DE CENA', `_${nar}_`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpgtwist') {
    const tw = escolher(TWISTS);
    sala.log.push(tw);
    saveDB('rpg_cenas', rpgDb);
    await sock.sendMessage(from, { text: decorarNatal('⚡ REVIRAVOLTA NA CENA!', tw) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpgdano') {
    const qtd = parseInt(args[0], 10) || 15;
    ficha.vida = Math.max(0, ficha.vida - qtd);
    saveDB('rpg_fichas', fichasDb);
    await sock.sendMessage(from, { text: decorarNatal('💥 DANO EM CENA', `🎭 *${ficha.nome}* sofreu *-${qtd} HP*! Vida atual: *${ficha.vida}/100*`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpgcura') {
    const qtd = parseInt(args[0], 10) || 25;
    ficha.vida = Math.min(100, ficha.vida + qtd);
    ficha.energia = Math.min(100, ficha.energia + 25);
    saveDB('rpg_fichas', fichasDb);
    await sock.sendMessage(from, { text: decorarNatal('💚 RECUPERAÇÃO EM CENA', `✨ *${ficha.nome}* recuperou fôlego! Vida: *${ficha.vida}/100* | Energia: *${ficha.energia}/100*`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpgtransformar' || cmd === 'rpgdestransformar') {
    ficha.transformado = cmd === 'rpgtransformar';
    ficha.timerInicio = null;
    saveDB('rpg_fichas', fichasDb);
    await sock.sendMessage(from, {
      text: decorarNatal(
        ficha.transformado ? '✨ TRANSFORMAÇÃO EM CENA!' : '🌟 DESTRANSFORMAÇÃO EM CENA',
        ficha.transformado
          ? `🦸 *${ficha.nome}* se transforma em *${ficha.identidadeHeroi}* diante das luzes de Natal de Paris!`
          : `👤 *${ficha.identidadeHeroi}* retorna à sua forma civil (*${ficha.nome}*) em um beco seguro.`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpgtimer5min') {
    if (!ficha.timerInicio) {
      ficha.timerInicio = Date.now();
      saveDB('rpg_fichas', fichasDb);
      await sock.sendMessage(from, { text: decorarNatal('⏱️ CONTAGEM DOS 5 MINUTOS INICIADA!', `⚠️ *${ficha.identidadeHeroi}* usou seu poder especial! Restam *5 minutos* antes de destransformar!`) }, { quoted: msg });
    } else {
      const segs = Math.max(0, 300 - Math.floor((Date.now() - ficha.timerInicio) / 1000));
      const min = Math.floor(segs / 60), rem = segs % 60;
      if (segs === 0) ficha.timerInicio = null;
      saveDB('rpg_fichas', fichasDb);
      await sock.sendMessage(from, { text: decorarNatal('⏱️ JOIA PISCANDO!', segs > 0 ? `⚠️ Restam *${min}m ${rem}s* antes da destransformação!` : '🚨 TEMPO ESGOTADO! Você destransformou automaticamente!') }, { quoted: msg });
    }
    return true;
  }

  // FICHAS & FERRAMENTAS FORA DE CENA
  if (cmd === 'criarficha') {
    const partes = textoArg.split('|').map(x => x.trim());
    if (partes[0]) ficha.nome = partes[0];
    if (partes[1]) ficha.identidadeHeroi = partes[1];
    if (partes[2]) ficha.kwami = partes[2];
    saveDB('rpg_fichas', fichasDb);
    await sock.sendMessage(from, {
      text: decorarNatal('📜 FICHA RPG SALVA!', `👤 *Civil:* ${ficha.nome}\n🦸 *Herói:* ${ficha.identidadeHeroi}\n🦋 *Kwami:* ${ficha.kwami}\n\n_Use !editarpoder, !editaraparencia e !editarhistoria para completar!_`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'editarpoder' && textoArg) { ficha.poder = textoArg; saveDB('rpg_fichas', fichasDb); }
  if (cmd === 'editaraparencia' && textoArg) { ficha.aparencia = textoArg; saveDB('rpg_fichas', fichasDb); }
  if (cmd === 'editarhistoria' && textoArg) { ficha.historia = textoArg; saveDB('rpg_fichas', fichasDb); }

  if (['minhaficha', 'rpgstatusficha', 'editarpoder', 'editaraparencia', 'editarhistoria'].includes(cmd)) {
    await sock.sendMessage(from, {
      text: decorarNatal(
        `📜 FICHA DE RPG: ${ficha.nome}`,
        `🦸 *Identidade:* ${ficha.identidadeHeroi} (${ficha.transformado ? 'Transformado ✨' : 'Civil'})\n` +
        `🦋 *Kwami:* ${ficha.kwami}\n⚡ *Poder:* ${ficha.poder}\n🎨 *Aparência:* ${ficha.aparencia}\n` +
        `❤️ *Vida:* ${ficha.vida}/100 | 🔋 *Energia:* ${ficha.energia}/100\n📖 *História:* ${ficha.historia}`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'geraroc') {
    const nomes = ['Camille Laurent', 'Théo Moreau', 'Chloé Vance', 'Enzo Chevalier', 'Noémie Blanc'];
    const animais = ['Coruja Nevada', 'Lobo Ártico', 'Cisne Dourado', 'Lince Prateado', 'Cervo Estelar'];
    const poderes = ['Criar Escudos de Cristal de Gelo', 'Eco Sonoro de Distração', 'Passo Sombrio Silencioso', 'Luz Curativa de Natal'];
    await sock.sendMessage(from, {
      text: decorarNatal('✨ GERADOR DE OC (FORA DE CENA)', `👤 *Nome:* ${escolher(nomes)}\n💎 *Miraculous:* ${escolher(animais)}\n⚡ *Poder:* ${escolher(poderes)}\n🎭 *Personalidade:* Leal, observador(a) e cheio(a) de mistérios!`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'gerartrama' || cmd === 'gerarvilao') {
    await sock.sendMessage(from, {
      text: decorarNatal(
        cmd === 'gerartrama' ? '🎬 GERADOR DE EPISÓDIO RPG' : '🦋 GERADOR DE AKUMATIZADO INÉDITO',
        cmd === 'gerartrama'
          ? `📍 *Cenário:* ${escolher(LOCAIS_CENA)}\n🌟 *Gancho:* ${escolher(GANCHOS_CENA)}\n⚡ *Reviravolta:* ${escolher(TWISTS)}`
          : `🦋 *Vilão:* ${escolher(['Crono-Neve', 'Sinfonia Sombria', 'Espelho Quebrado', 'Estrela Cadente'])}\n🔮 *Objeto:* ${escolher(['Relógio de Bolso', 'Violino Quebrado', 'Bola de Neve de Vidro', 'Diário Rasgado'])}\n⚡ *Motivação:* Sentiu-se esquecido na noite de Natal em Paris.`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'diariorpg' || cmd === 'rpgresumo') {
    const hist = sala.log.length ? sala.log.slice(-10).map((l, i) => `${i + 1}. ${l}`).join('\n') : 'Nenhum registro ainda! Inicie uma cena com !rpgon';
    await sock.sendMessage(from, { text: decorarNatal('📖 DIÁRIO DE CENAS DO RPG', hist) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpgencerrar') {
    sala.ativo = false;
    sala.participantes = [];
    sala.turnoAtual = 0;
    saveDB('rpg_cenas', rpgDb);
    await sock.sendMessage(from, { text: decorarNatal('🎬 CENA ENCERRADA!', '👏 Parabéns a todos pela interpretação incrível! Use *!diariorpg* para reler os melhores momentos.') }, { quoted: msg });
    return true;
  }

  // Demais comandos auxiliares de interpretacao
  const mapasRapidos = {
    rpgacao: `🎬 *AÇÃO DE ${ficha.nome.toUpperCase()}:* _${textoArg || 'observa atentamente os telhados nevados de Paris.'}_`,
    rpgsussurro: `🤫 *SUSSURRO DE ${ficha.nome}:* _"${textoArg || 'Tem algo estranho naquela torre...'}"_`,
    rpgpensamento: `💭 *PENSAMENTO DE ${ficha.nome}:* _(${textoArg || 'Preciso manter minha identidade em segredo!'})_`,
    rpgflashback: `⏳ *FLASHBACK:* _As luzes se suavizam revelando uma memória decisiva do passado..._ ${textoArg}`,
    rpgtimeskip: `⏩ *AVANÇO DE TEMPO:* _Algumas horas se passam sobre Paris coberta de neve..._ ${textoArg}`,
    rpgnpc: `🗣️ *NPC DA CENA (${escolher(['Nadja Chamack', 'André Sorveteiro', 'Tom Dupain', 'Mestre Fu'])}):* _"${textoArg || 'Heróis! Ainda bem que vocês chegaram!'}"_`,
    rpgpoder: `⚡ *${ficha.identidadeHeroi}* ativa seu poder (*${ficha.poder}*) iluminando toda a cena!`,
    gerarfala: `💬 *Inspiração de Fala:* _"${escolher(['A música do seu coração ainda pode vencer essa escuridão.', 'Enquanto estivermos juntos, Paris não cai!', 'Nenhuma nevasca apaga a esperança.'])}"_`,
    regrasrpg: '1️⃣ Sem Godmodding (não controle o personagem do outro)\n2️⃣ Respeite a ordem de turnos (!rpgturno / !rpgproximo)\n3️⃣ Use !d20 em ações arriscadas\n4️⃣ Este RPG é focado 100% na história (sem moedas)!'
  };

  await sock.sendMessage(from, { text: decorarNatal(`🎭 RPG AUXILIAR`, mapasRapidos[cmd] || 'Use *!menurpg* para ver todos os comandos de cena e fora de cena!') }, { quoted: msg });
  return true;
}

module.exports = { handleRPG, ALL_RPG_COMMANDS };
