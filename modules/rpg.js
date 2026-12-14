const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');
const { resolverNomeLimpo } = require('../utils/jidResolver');

const UNIVERSOS_RPG = [
  {
    nome: 'Fantasia Medieval · Reino de Eldoria',
    climas: ['🌧️ Chuva forte batendo nas torres de pedra do castelo', '🌫️ Névoa dourada cobrindo a Floresta Ancestral', '☀️ Sol alto iluminando a Praça da Guilda dos Aventureiros', '🌙 Lua cheia escarlate pairando sobre as Montanhas Geladas'],
    locais: ['Taverna do Dragão Adormecido', 'Biblioteca Arcana Subterrânea', 'Ponte de Cristal', 'Ruínas do Templo Antigo', 'Mercado de Poções', 'Fortaleza do Norte'],
    ganchos: [
      'Um mensageiro ferido cai na porta da taverna segurando um mapa que brilha no escuro!',
      'Os sinos da cidade tocam fora de hora: uma fenda mágica se abriu na praça central!',
      'Um mercador encapuzado oferece uma chave dourada em troca de um favor perigoso antes da meia-noite.',
      'A estátua de pedra do fundador do reino move a cabeça lentamente apontando para o subsolo.'
    ],
    viloes: ['Necromante das Cinzas', 'Dragão de Obsidiana', 'Lorde das Ilusões', 'Guardião Corrompido'],
    npcs: ['Bardo Misterioso', 'Ferreira Anã', 'Maga Arquivista', 'Caçador de Relíquias']
  },
  {
    nome: 'Cyberpunk 2099 · Neo-Metrópole',
    climas: ['🌧️ Chuva ácida refletindo letreiros de neon rosa e ciano', '⚡ Tempestade eletromagnética derrubando drones no setor 4', '🌆 Neblina tecnológica cobrindo os arranha-céus flutuantes'],
    locais: ['Beco do Mercado Clandestino', 'Torre da Megacorporação Nexus', 'Bar Holográfico Neon', 'Estação de Metrô Subterrânea', 'Laboratório de Chips'],
    ganchos: [
      'Todos os celulares do setor piscam ao mesmo tempo exibindo uma contagem regressiva de 10 minutos!',
      'Um androide fugitivo pede abrigo ao grupo carregando um pen-drive criptografado.',
      'Os drones de segurança trancam todas as saídas do quarteirão procurando um invasor.'
    ],
    viloes: ['IA Rebelde Ômega', 'Ciborgue Mercenário', 'Diretor da Nexus Corp', 'Hacker Fantasma'],
    npcs: ['Mecânica de Implantes', 'Informante do Submundo', 'Piloto de Moto Aérea', 'Operadora de Rádio']
  },
  {
    nome: 'Ilha Misteriosa · Expedição Perdida',
    climas: ['🌊 Vento salgado forte anunciando maré alta', '🌌 Céu estrelado com constelações que nunca aparecem nos mapas', '⛈️ Relâmpagos silenciosos iluminando o vulcão ao fundo'],
    locais: ['Acampamento da Praia Norte', 'Farol Abandonado', 'Caverna dos Símbolos', 'Floresta de Pinheiros Negros', 'Observatório Antigo'],
    ganchos: [
      'Um rádio velho no acampamento liga sozinho transmitindo coordenadas em código Morse!',
      'Pegadas enormes aparecem na areia indo direto para a entrada da caverna lacrada.',
      'Uma caixa metálica lacrada dá à praia trazendo fotos antigas da própria ilha.'
    ],
    viloes: ['Guardião das Marés', 'Sombra da Névoa', 'Cientista Desaparecido', 'Entidade do Farol'],
    npcs: ['Cartógrafo Solitário', 'Sobrevivente Misterioso', 'Exploradora de Ruínas', 'Guia da Ilha']
  },
  {
    nome: 'Mistério na Mansão Vitoriana',
    climas: ['⛈️ Tempestade de trovões cortando a energia da mansão', '🕯️ Noite silenciosa iluminada apenas por velas tremeluzentes', '🌫️ Neblina espessa cercando os portões de ferro'],
    locais: ['Salão de Baile', 'Biblioteca com Passagem Secreta', 'Estufa de Vidro', 'Sótão Trancado', 'Adega Antiga'],
    ganchos: [
      'As luzes apagam por 5 segundos — quando voltam, o quadro principal desapareceu e há uma pista no chão!',
      'Um relógio parado há 50 anos começa a bater meia-noite revelando uma porta oculta.',
      'Cada convidado recebe um envelope lacrado com um segredo diferente.'
    ],
    viloes: ['Colecionador Mascarado', 'Herdeiro Sombrio', 'Fantasma do Relógio', 'Mestre dos Enigmas'],
    npcs: ['Mordomo Desconfiado', 'Detetive Convidada', 'Restaurador de Arte', 'Jornalista Curioso']
  },
  {
    nome: 'Viagem Espacial · Nave Estelar',
    climas: ['🌌 Chuva de meteoros brilhantes cruzando o visor da ponte', '☄️ Anomalia gravitacional fazendo objetos flutuarem', '✨ Nebulosa violeta iluminando todo o casco da nave'],
    locais: ['Ponte de Comando', 'Hangar de Cápsulas', 'Sala de Motores', 'Estação Orbital Abandonada', 'Laboratório Xenobiológico'],
    ganchos: [
      'Os sensores detectam um pedido de socorro vindo de uma nave fantasma à deriva!',
      'Um compartimento secreto no porão se abre revelando um artefato alienígena pulsante.',
      'O computador de bordo muda a rota sozinho para um planeta que não existe nas cartas estelares!'
    ],
    viloes: ['Pirata Espacial', 'Parasita Cósmico', 'Comandante Traidor', 'Colmeia Mecânica'],
    npcs: ['Engenheiro Chefe', 'Piloto Veterana', 'Androide Médico', 'Comerciante Galáctico']
  },
  {
    nome: 'Sobrevivência · Cidade Silenciosa',
    climas: ['🌧️ Garoa fria caindo sobre carros abandonados', '🌇 Pôr do sol alaranjado avisando que a noite vai cair', '🌫️ Neblina densa reduzindo a visão a 10 metros'],
    locais: ['Shopping Abandonado', 'Hospital Central', 'Estação de Rádio', 'Refúgio no Terraço', 'Supermercado Saqueado'],
    ganchos: [
      'Um sinalizador vermelho sobe no horizonte a poucos quarteirões do refúgio!',
      'O gerador do abrigo começa a falhar e será preciso buscar combustível antes de escurecer.',
      'Um grupo desconhecido bate no portão pedindo troca de suprimentos.'
    ],
    viloes: ['Líder dos Saqueadores', 'Colosso Infectado', 'Emboscada Noturna', 'Caçador Silencioso'],
    npcs: ['Médica de Campo', 'Rádio-Amador', 'Batedor Ágil', 'Mecânico do Refúgio']
  }
];

const TWISTS_UNIVERSAIS = [
  '🌀 *PLOT TWIST:* O objeto que vocês estavam procurando era uma cópia — o verdadeiro está bem mais perto do que imaginam!',
  '🌀 *PLOT TWIST:* Um aliado que parecia confiável acaba de deixar escapar um detalhe suspeito!',
  '🌀 *PLOT TWIST:* A saída principal foi selada — vocês terão que improvisar um novo caminho!',
  '🌀 *PLOT TWIST:* O verdadeiro vilão estava observando o grupo disfarçado o tempo inteiro!',
  '🌀 *PLOT TWIST:* Um segundo perigo surge de repente e força rivais a cooperarem por um turno!',
  '🌀 *PLOT TWIST:* O tempo começa a correr ao contrário por 60 segundos revelando uma pista oculta!'
];

const CLASSES_RPG = ['Estrategista', 'Guerreiro(a)', 'Mago(a)/Hacker', 'Investigador(a)', 'Ladino(a)/Ágil', 'Curandeiro(a)/Suporte', 'Atirador(a)', 'Explorador(a)'];
const PODERES_ALEATORIOS = ['Telecinese Curta', 'Visão de Padrões', 'Passos Silenciosos', 'Manipulação de Sombras', 'Campo de Energia', 'Reflexos Relâmpago', 'Controle Elemental', 'Invisibilidade Temporária', 'Leitura de Pistas', 'Alquimia Rápida'];

const ALL_RPG_COMMANDS = [
  'rpgon', 'rpgoff', 'rpgstatus', 'rpgdica', 'rpguniverso', 'cartaorpg',
  'rpgcena', 'rpgnarrar', 'rpgturno', 'rpgproximo', 'rpgordem', 'rpgclima', 'rpghora',
  'rpglocal', 'rpgalerta', 'rpgtwist', 'rpgdano', 'rpgcura', 'rpgstatusficha',
  'rpgtimer5min', 'rpgpoder', 'rpgsussurro', 'rpgpensamento', 'rpgflashback', 'rpgtimeskip', 'rpgnpc', 'rpgevento', 'rpgresumo', 'rpgencerrar',
  'd4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100', 'rolar', 'testesorte', 'testeataque', 'testedefesa', 'testefurtividade', 'testepersuasao',
  'criarficha', 'minhaficha', 'editarhistoria', 'editarpoder', 'editaraparencia',
  'geraroc', 'gerartrama', 'gerarvilao', 'gerarfala', 'diariorpg', 'regrasrpg'
];

function getUniversoSala(sala) {
  const idx = typeof sala.universoIdx === 'number' && UNIVERSOS_RPG[sala.universoIdx]
    ? sala.universoIdx
    : Math.floor(Math.random() * UNIVERSOS_RPG.length);
  sala.universoIdx = idx;
  return UNIVERSOS_RPG[idx];
}

function getGrupoRPG(db, from) {
  if (!db[from]) {
    const idx = Math.floor(Math.random() * UNIVERSOS_RPG.length);
    const uni = UNIVERSOS_RPG[idx];
    db[from] = {
      ativo: false,
      universoIdx: idx,
      universoNome: uni.nome,
      tituloCena: 'Nenhuma cena ativa',
      local: escolher(uni.locais),
      clima: escolher(uni.climas),
      hora: `${String(Math.floor(Math.random() * 24)).padStart(2, '0')}:${escolher(['00', '15', '30', '45'])}`,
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
      classe: escolher(CLASSES_RPG),
      habilidade: escolher(PODERES_ALEATORIOS),
      aparencia: 'Personalize com !editaraparencia <texto>',
      historia: 'Use !editarhistoria <texto> para escrever a origem do seu personagem!',
      vida: 100,
      energia: 100,
      nivel: 1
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
  const uni = getUniversoSala(sala);
  const nomeUser = resolverNomeLimpo(sender, pushName);
  const ficha = getFicha(fichasDb, sender, nomeUser);
  const textoArg = args.join(' ').trim();

  // ==================== 1. DADOS & TESTES ====================
  const dadosMap = { d4: 4, d6: 6, d8: 8, d10: 10, d12: 12, d20: 20, d100: 100 };
  if (dadosMap[cmd] || cmd === 'rolar') {
    const lados = dadosMap[cmd] || Math.min(1000, Math.max(2, parseInt(args[0], 10) || 20));
    const res = rolarDado(lados);
    const crit = res === lados ? ' 🌟 *SUCESSO CRÍTICO!*' : res === 1 ? ' 💥 *FALHA CRÍTICA!*' : '';
    await sock.sendMessage(from, {
      text: decorarNatal(`Dado d${lados}`, `🎲 *${nomeUser}* rolou *1d${lados}* e tirou: *${res}*!${crit}`)
    }, { quoted: msg });
    return true;
  }

  if (cmd.startsWith('teste')) {
    const tipo = cmd.replace('teste', '').toUpperCase();
    const d = rolarDado(20);
    const status = d >= 18 ? '🌟 Sucesso Crítico!' : d >= 12 ? '✦ Sucesso!' : d >= 7 ? '◈ Sucesso Parcial (com custo)' : '✕ Falhou na tentativa!';
    await sock.sendMessage(from, {
      text: decorarNatal(`Teste de ${tipo}`, `🎲 *${nomeUser}* rolou *${d}/20*\n▸ *Resultado:* ${status}`)
    }, { quoted: msg });
    return true;
  }

  // ==================== 2. TROCAR / SORTEAR UNIVERSO ALEATÓRIO ====================
  if (cmd === 'rpguniverso') {
    let novoIdx = Math.floor(Math.random() * UNIVERSOS_RPG.length);
    if (textoArg) {
      const q = textoArg.toLowerCase();
      const hit = UNIVERSOS_RPG.findIndex(u => u.nome.toLowerCase().includes(q));
      if (hit >= 0) novoIdx = hit;
    }
    sala.universoIdx = novoIdx;
    const novoUni = UNIVERSOS_RPG[novoIdx];
    sala.universoNome = novoUni.nome;
    sala.local = escolher(novoUni.locais);
    sala.clima = escolher(novoUni.climas);
    saveDB('rpg_cenas', rpgDb);
    await sock.sendMessage(from, {
      text: decorarNatal(
        '🌌 Universo de RPG Alterado!',
        `▸ *Novo Mundo:* *${novoUni.nome}*\n▸ *Local Inicial:* ${sala.local}\n▸ *Clima:* ${sala.clima}\n\n› Universos disponíveis: Fantasia, Cyberpunk, Ilha, Mansão, Espacial, Sobrevivência (ou mande *!rpguniverso* para sortear!)`
      )
    }, { quoted: msg });
    return true;
  }

  // ==================== 3. CONTROLE DE CENA ====================
  if (cmd === 'rpgon') {
    sala.ativo = true;
    const uRnd = UNIVERSOS_RPG[Math.floor(Math.random() * UNIVERSOS_RPG.length)];
    if (!textoArg) {
      sala.universoIdx = UNIVERSOS_RPG.indexOf(uRnd);
      sala.universoNome = uRnd.nome;
      sala.local = escolher(uRnd.locais);
      sala.clima = escolher(uRnd.climas);
    }
    const uAt = getUniversoSala(sala);
    sala.tituloCena = textoArg || `Aventura em ${uAt.nome}`;
    sala.log.push(`Cena aberta: ${sala.tituloCena}`);
    saveDB('rpg_cenas', rpgDb);
    await sock.sendMessage(from, {
      text: decorarNatal('🎲 Modo RPG Ativado!', `🌌 *Universo:* ${uAt.nome}\n🎬 *Cena:* ${sala.tituloCena}\n📍 *Local:* ${sala.local}\n🌦️ *Clima:* ${sala.clima}\n\n› Puxe um gancho com *!rpgcena*, troque o mundo com *!rpguniverso* ou jogue com Mestre IA usando *!rpgia*!`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpgoff' || cmd === 'rpgencerrar') {
    sala.ativo = false;
    saveDB('rpg_cenas', rpgDb);
    await sock.sendMessage(from, {
      text: decorarNatal('Modo RPG Encerrado', '◈ Cena encerrada com sucesso! Abra outra aventura aleatória quando quiser com *!rpgon*!')
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpgstatus') {
    await sock.sendMessage(from, {
      text: decorarNatal(
        'Status da Mesa de RPG',
        `▸ *Estado:* ${sala.ativo ? '🟢 Em Cena' : '⚪ Livre'}\n▸ *Universo:* ${uni.nome}\n▸ *Cena:* ${sala.tituloCena}\n▸ *Local:* ${sala.local}  │  *Hora:* ${sala.hora}\n▸ *Clima:* ${sala.clima}\n▸ *Participantes:* ${sala.participantes.join(', ') || 'Use !rpgturno para entrar'}`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpgcena') {
    const gancho = escolher(uni.ganchos);
    sala.log.push(gancho);
    saveDB('rpg_cenas', rpgDb);
    await sock.sendMessage(from, {
      text: decorarNatal(`🎬 Nova Cena · ${uni.nome}`, `📍 *Local:* ${sala.local}\n🌦️ *Clima:* ${sala.clima}\n\n📜 *Gancho:*\n${gancho}`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpgnarrar') {
    const txt = textoArg || escolher(uni.ganchos);
    sala.log.push(`Narrador: ${txt}`);
    saveDB('rpg_cenas', rpgDb);
    await sock.sendMessage(from, { text: decorarNatal('🎙️ Narração', `_${txt}_`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpgclima') {
    sala.clima = textoArg || escolher(uni.climas);
    saveDB('rpg_cenas', rpgDb);
    await sock.sendMessage(from, { text: decorarNatal('🌦️ Clima da Cena', sala.clima) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpglocal') {
    sala.local = textoArg || escolher(uni.locais);
    saveDB('rpg_cenas', rpgDb);
    await sock.sendMessage(from, { text: decorarNatal('📍 Mudança de Cenário', `A equipe chegou em: *${sala.local}* _(${uni.nome})_!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpghora') {
    sala.hora = textoArg || `${String(Math.floor(Math.random() * 24)).padStart(2, '0')}:30`;
    saveDB('rpg_cenas', rpgDb);
    await sock.sendMessage(from, { text: decorarNatal('🕰️ Horário no RPG', `Agora são *${sala.hora}* no universo *${uni.nome}*.`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpgtwist') {
    const tw = escolher(TWISTS_UNIVERSAIS);
    sala.log.push(tw);
    saveDB('rpg_cenas', rpgDb);
    await sock.sendMessage(from, { text: decorarNatal('🌀 Reviravolta!', tw) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpgalerta' || cmd === 'rpgevento') {
    const vil = escolher(uni.viloes);
    await sock.sendMessage(from, {
      text: decorarNatal('🚨 Evento Inesperado!', `⚠️ *${vil}* acaba de surgir em *${sala.local}*!\n▸ *Situação:* ${escolher(uni.ganchos)}`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpgturno') {
    if (!sala.participantes.includes(nomeUser)) sala.participantes.push(nomeUser);
    saveDB('rpg_cenas', rpgDb);
    await sock.sendMessage(from, { text: decorarNatal('🎲 Ordem de Turnos', `✦ *${nomeUser}* entrou na fila!\n▸ Ordem: ${sala.participantes.map((p, i) => `${i + 1}. ${p}`).join(' → ')}`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpgproximo') {
    if (!sala.participantes.length) { await sock.sendMessage(from, { text: decorarNatal('Turnos', 'Ninguém na fila ainda! Use *!rpgturno* para entrar.') }, { quoted: msg }); return true; }
    sala.turnoAtual = (sala.turnoAtual + 1) % sala.participantes.length;
    saveDB('rpg_cenas', rpgDb);
    await sock.sendMessage(from, { text: decorarNatal('▶️ Próximo Turno', `🎲 Agora é a vez de *${sala.participantes[sala.turnoAtual]}* agir na cena!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpgordem') {
    await sock.sendMessage(from, { text: decorarNatal('📋 Fila de Turnos', sala.participantes.length ? sala.participantes.map((p, i) => `${i === sala.turnoAtual ? '▶️ ' : ''}${i + 1}. *${p}*`).join('\n') : 'Vazia (!rpgturno)') }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpgdano' || cmd === 'rpgcura') {
    const val = Math.max(1, Math.min(100, parseInt(args[0], 10) || 15));
    ficha.vida = cmd === 'rpgdano' ? Math.max(0, ficha.vida - val) : Math.min(100, ficha.vida + val);
    saveDB('rpg_fichas', fichasDb);
    await sock.sendMessage(from, { text: decorarNatal(cmd === 'rpgdano' ? '💥 Dano Sofrido!' : '💚 Vida Restaurada!', `👤 *${ficha.nome}* ${cmd === 'rpgdano' ? `perdeu -${val}` : `recuperou +${val}`} HP!\n❤️ *HP Atual:* ${ficha.vida}/100`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpgpoder') {
    ficha.energia = Math.max(0, ficha.energia - 25);
    saveDB('rpg_fichas', fichasDb);
    await sock.sendMessage(from, { text: decorarNatal('⚡ Habilidade Ativada!', `✦ *${ficha.nome}* usou *${ficha.habilidade}*!\n⚡ *Energia restante:* ${ficha.energia}/100`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpgtimer5min') {
    await sock.sendMessage(from, { text: decorarNatal('⏳ Contagem Regressiva!', `⏰ *5 minutos* críticos iniciados para a ação de *${ficha.nome}*!`) }, { quoted: msg });
    return true;
  }

  if (['rpgsussurro', 'rpgpensamento', 'rpgflashback', 'rpgtimeskip'].includes(cmd)) {
    const labels = { rpgsussurro: '🤫 Sussurro', rpgpensamento: '💭 Pensamento', rpgflashback: '⏪ Flashback', rpgtimeskip: '⏩ Salto no Tempo' };
    await sock.sendMessage(from, { text: decorarNatal(labels[cmd], `_${ficha.nome}: ${textoArg || 'observa o cenário em silêncio...'}_`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpgnpc') {
    const npc = escolher(uni.npcs);
    await sock.sendMessage(from, { text: decorarNatal('👤 NPC em Cena', `✦ *${npc}* aparece em *${sala.local}*!\n💬 _“Se vocês quiserem sair daqui inteiros, escutem bem o que eu descobri...”_`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpgresumo' || cmd === 'diariorpg') {
    const log = sala.log.slice(-8).map((l, i) => `${i + 1}. ${l}`).join('\n') || 'Nenhum evento registrado nesta cena ainda.';
    await sock.sendMessage(from, { text: decorarNatal('📖 Diário da Aventura', `🌌 *Universo:* ${uni.nome}\n\n${log}`) }, { quoted: msg });
    return true;
  }

  // ==================== 4. FICHAS & GERADORES ALEATÓRIOS (SEM MIRACULOUS!) ====================
  if (cmd === 'criarficha') {
    const [nm, cl, hab] = textoArg.split('|').map(x => x.trim());
    if (!nm) {
      await sock.sendMessage(from, { text: decorarNatal('📝 Criar Ficha de RPG', 'Use: *!criarficha Nome | Classe | Habilidade*\n› Ex: *!criarficha Kael | Estrategista | Leitura de Pistas*') }, { quoted: msg });
      return true;
    }
    ficha.nome = nm.slice(0, 32);
    ficha.classe = (cl || escolher(CLASSES_RPG)).slice(0, 26);
    ficha.habilidade = (hab || escolher(PODERES_ALEATORIOS)).slice(0, 40);
    saveDB('rpg_fichas', fichasDb);
    await sock.sendMessage(from, { text: decorarNatal('✨ Ficha de RPG Criada!', `👤 *Personagem:* ${ficha.nome}\n⚔️ *Classe:* ${ficha.classe}\n⚡ *Habilidade:* ${ficha.habilidade}\n❤️ *Vida:* ${ficha.vida}/100  │  🔋 *Energia:* ${ficha.energia}/100`) }, { quoted: msg });
    return true;
  }

  if (['minhaficha', 'rpgstatusficha', 'cartaorpg'].includes(cmd)) {
    await sock.sendMessage(from, {
      text: decorarNatal(
        `📜 Ficha RPG · ${ficha.nome}`,
        `⚔️ *Classe:* ${ficha.classe}  │  ⭐ *Nível:* ${ficha.nivel || 1}\n` +
        `⚡ *Habilidade:* ${ficha.habilidade}\n` +
        `❤️ *Vida:* ${ficha.vida}/100  │  🔋 *Energia:* ${ficha.energia}/100\n` +
        `🎨 *Aparência:* ${ficha.aparencia}\n` +
        `📖 *História:* ${ficha.historia}`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'editarhistoria' || cmd === 'editarpoder' || cmd === 'editaraparencia') {
    if (!textoArg) { await sock.sendMessage(from, { text: decorarNatal('Editar Ficha', `Escreva o novo texto após *!${cmd}*!`) }, { quoted: msg }); return true; }
    if (cmd === 'editarhistoria') ficha.historia = textoArg.slice(0, 240);
    else if (cmd === 'editarpoder') ficha.habilidade = textoArg.slice(0, 60);
    else ficha.aparencia = textoArg.slice(0, 140);
    saveDB('rpg_fichas', fichasDb);
    await sock.sendMessage(from, { text: decorarNatal('✅ Ficha Atualizada!', `✦ Alteração salva em *${ficha.nome}*! Veja com *!cartaorpg*.`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'geraroc') {
    const nomes = ['Kael', 'Lyra', 'Soren', 'Nyx', 'Dante', 'Iris', 'Rowan', 'Zara', 'Vex', 'Ayla'];
    const tracos = ['Observador e calmo', 'Impulsivo e corajoso', 'Sarcástico mas leal', 'Curioso e estrategista', 'Misterioso e protetor'];
    await sock.sendMessage(from, {
      text: decorarNatal('🎭 Personagem Original (OC) Sorteado', `👤 *Nome:* ${escolher(nomes)}\n⚔️ *Classe:* ${escolher(CLASSES_RPG)}\n⚡ *Habilidade:* ${escolher(PODERES_ALEATORIOS)}\n🧠 *Personalidade:* ${escolher(tracos)}\n🌌 *Universo sugerido:* ${escolher(UNIVERSOS_RPG).nome}`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'gerartrama') {
    const uS = escolher(UNIVERSOS_RPG);
    await sock.sendMessage(from, {
      text: decorarNatal('📖 Trama Aleatória de RPG', `🌌 *Mundo:* ${uS.nome}\n📍 *Cenário:* ${escolher(uS.locais)}\n😈 *Antagonista:* ${escolher(uS.viloes)}\n🎬 *Gancho:* ${escolher(uS.ganchos)}`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'gerarvilao') {
    const uS = escolher(UNIVERSOS_RPG);
    await sock.sendMessage(from, {
      text: decorarNatal('😈 Antagonista Aleatório', `👤 *Nome:* ${escolher(uS.viloes)}\n🌌 *Origem:* ${uS.nome}\n⚡ *Habilidade:* ${escolher(PODERES_ALEATORIOS)}\n🎯 *Objetivo:* Controlar o artefato escondido em *${escolher(uS.locais)}*!`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'gerarfala') {
    const falas = [
      '“Se este plano der errado, finge que a ideia foi sua.”',
      '“Você ouviu esse barulho vindo de trás da porta? Melhor não olhar...”',
      '“Eu não cheguei até aqui seguindo regras de quem nunca saiu do castelo.”',
      '“Tem algo errado com esse mapa — essa ilha não estava aqui ontem.”'
    ];
    await sock.sendMessage(from, { text: decorarNatal('💬 Fala Pronta de RPG', escolher(falas)) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpgdica' || cmd === 'regrasrpg') {
    await sock.sendMessage(from, {
      text: decorarNatal('📜 Guia Rápido de RPG', '1. *!rpguniverso* — Sorteia ou escolhe o mundo (Fantasia, Cyberpunk, Ilha, Mansão, Espaço, Sobrevivência)\n2. *!criarficha Nome | Classe | Habilidade* — Cria seu personagem\n3. *!rpgon* + *!rpgcena* + *!d20* — Abre cena e rola dados\n4. *!rpgia <tema>* — Joga com Mestre IA dinâmico em qualquer tema!')
    }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = { handleRPG, ALL_RPG_COMMANDS };
