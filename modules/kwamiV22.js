const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, montarPlacaSimih, escolher, aplicarFonte, estilizarBoldItalic } = require('../utils/natal');
const { chamarLLMReal } = require('../utils/kwamiAI');
const { enviarComMidiaKwami } = require('../utils/kwamiMedia');
const { gerarCardKwamiNecessidades, gerarCardKwamiPolaroid } = require('../utils/cardsV22');
const kwData = require('../data/kwamis_db.json');

const KWAMI_BY_ID = new Map(kwData.kwamis.map(k => [k.id.toLowerCase(), k]));

const ROUPAS_KWAMI = {
  cachecol:  'Cachecol de Inverno',
  coroa:     'Coroa Real Dourada',
  oculos:    'Óculos Estrela Neon',
  capa:      'Capinha de Super-Herói',
  laco:      'Laço Coquette Rosa',
  fone:      'Fone do Luka (Turquesa)',
  natal:     'Gorro de Natal',
  rock:      'Jaqueta Rock Estilosa',
  galaxia:   'Capa Galáxia Estrelada',
  boina:     'Boina Parisiense',
  sakura:    'Mantinho Cherry Blossom',
  chef:      'Chapéu de Chef',
  pijama:    'Pijama de Nuvens',
  nenhuma:   'Natural (Sem Roupa)'
};

const PREFERENCIAS_KWAMI = {
  tikki:  { ama: 'biscoitos quentinhos, criatividade, desenhos e momentos de carinho', odeia: 'mentiras, injustiça e pressa sem cuidado', atividade: 'ajudar a bolar planos criativos e passear pela padaria' },
  plagg:  { ama: 'queijo Camembert bem fedido, tirar sonecas longas e piadas sarcásticas', odeia: 'acordar cedo, exercícios físicos e ficar sem queijo', atividade: 'comer queijo escondido e fazer comentários irônicos' },
  sass:   { ama: 'música acústica, silêncio no Rio Sena e conversas profundas', odeia: 'gritaria desnecessária, impulsividade e falta de respeito', atividade: 'ouvir guitarra no Barco Liberty e meditar' },
  trixx:  { ama: 'ilusões espertas, uvas doces, desafios mentais e pegadinhas leves', odeia: 'tédio, regras rígidas demais e gente sem senso de humor', atividade: 'inventar truques visuais e explorar Paris' },
  wayzz:  { ama: 'chá verde morno, paz, meditação e proteger quem ama', odeia: 'imprudência e brigas sem motivo', atividade: 'treinar equilíbrio e vigiar a segurança do grupo' },
  pollen: { ama: 'mel puro, elegância, respeito e organização impecável', odeia: 'falta de educação, bagunça e roupas amassadas', atividade: 'tomar chá real e planejar grandes entradas' },
  nooroo: { ama: 'gentileza, paz, flores, carinho sincero e liberdade', odeia: 'gritos, ameaças, maldade e corromper borboletas', atividade: 'conversar em paz longe de brigas e ouvir palavras gentis' },
  duusu:  { ama: 'drama teatral, histórias emocionantes, brilho e abraços exagerados', odeia: 'frieza, ser ignorada e clima sem graça', atividade: 'encenar cenas dramáticas e torcer muito pelo portador' },
  fluff:  { ama: 'cenouras crocantes, viagens no tempo e surpresas rápidas', odeia: 'ficar parada esperando sem fazer nada', atividade: 'contar histórias do futuro e correr em círculos' }
};

const ALL_KWAMI_V22_COMMANDS = [
  // Cuidados & Barras de Necessidades
  'necessidadeskwami', 'statusnecessidades', 'saciedadekwami', 'felicidadekwami',
  'vestirkwami', 'roupaskwami',
  'prepararrefeicao', 'prepararrefeição', 'cozinharrefeicao',
  'fotografarkwami', 'fotokwami',
  'banhomagico', 'banhomágico', 'limparkwami',
  'hidratarkwami', 'aguakwami', 'descansarkwami', 'sonokwami',
  // Sistema de Personalidade Kwami (aceita ! e /)
  'humorkwami', 'humor', 'opinar', 'reclamar', 'surpreender', 'preferencias', 'preferências'
];

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

function getIdentidadeKwami(sender, pushName, from) {
  const { getIdentidade } = require('./identidadeMiraculous');
  const ident = getIdentidade(sender, pushName, from);
  const kdb = loadDB('kwamis_users', {});
  const kwId = ident?.kwamiId || kdb[sender]?.kwamiId || 'sass';
  const kw = KWAMI_BY_ID.get(kwId) || kwData.kwamis[0];

  if (!kdb[sender]) {
    kdb[sender] = {
      portador: pushName,
      kwamiId: kw.id,
      energia: 80,
      vinculo: 50,
      fome: 35,        // % de fome (quanto maior, mais fome precisa matar!)
      saciedade: 65,   // % de satisfação alimentar
      sono: 45,        // % de necessidade de descanso (ou disposição; aqui 100% = totalmente descansado, ou mostra barra!)
      hidratacao: 70,  // % de hidratação
      conforto: 55,    // % de bem-estar físico
      felicidade: 80,  // % de felicidade
      roupa: 'Natural',
      humor: 'Empolgado',
      ultimaAtualizacao: Date.now()
    };
  }
  const st = kdb[sender];
  st.kwamiId = kw.id;
  st.portador = pushName;
  if (st.saciedade === undefined) st.saciedade = Math.max(0, Math.min(100, Number(st.fome ?? 65)));
  if (st.sono === undefined) st.sono = 55;
  if (st.hidratacao === undefined) st.hidratacao = 70;
  if (st.conforto === undefined) st.conforto = 60;
  if (st.felicidade === undefined) st.felicidade = 80;
  if (!st.roupa) st.roupa = 'Natural';

  // Decaimento suave ao longo das horas (realista, sem punir demais!)
  const agora = Date.now();
  const horas = Math.floor((agora - (st.ultimaAtualizacao || agora)) / (2 * 60 * 60 * 1000));
  if (horas >= 1) {
    st.saciedade = Math.max(10, st.saciedade - horas * 6);
    st.fome = Math.min(95, 100 - st.saciedade);
    st.hidratacao = Math.max(15, st.hidratacao - horas * 5);
    st.energia = Math.max(15, (st.energia ?? 80) - horas * 4);
    st.sono = Math.min(95, st.sono + horas * 5);
    st.conforto = Math.max(20, st.conforto - horas * 3);
    st.ultimaAtualizacao = agora;
  }

  // Calcula humor dinâmico real!
  if (st.fome >= 75) st.humor = 'Faminto';
  else if (st.sono >= 80 || (st.energia ?? 80) <= 25) st.humor = 'Sonolento';
  else if (st.conforto <= 35) st.humor = 'Incomodado';
  else if (st.felicidade >= 85 && st.saciedade >= 65) st.humor = escolher(['Empolgado', 'Radiante', 'Carinhoso']);
  else if (st.felicidade <= 40) st.humor = 'Teimoso';
  else st.humor = st.humor || 'Curioso';

  return { kdb, st, kw, ident };
}

function kwamiRecusaAtividade(st, kw) {
  if (st.fome >= 80) {
    return `Nem pensar agora! Tô com *${st.fome}% de fome* — minha barriga tá roncando alto! Prepara algo com *!prepararrefeicao ${kw.comida}* primeiro!`;
  }
  if (st.sono >= 85 || (st.energia ?? 80) <= 18) {
    return `Ahh... eu me recuso a fazer esforço agora, tô caindo de sono! Me deixa descansar com *!descansarkwami* primeiro, vai...`;
  }
  if (st.hidratacao <= 20) {
    return `Minha garganta tá seca demais (*${st.hidratacao}% de hidratação*)! Dá uma aguinha com *!hidratarkwami* antes!`;
  }
  return null;
}

async function handleKwamiV22(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  const cmdLimpo = norm(cmd);
  if (!ALL_KWAMI_V22_COMMANDS.includes(cmd) && !ALL_KWAMI_V22_COMMANDS.includes(cmdLimpo)) return false;

  const textoArg = args.join(' ').trim();
  const { kdb, st, kw } = getIdentidadeKwami(sender, pushName, from);
  const pref = PREFERENCIAS_KWAMI[kw.id] || {
    ama: `${kw.comida}, conversas legais e proteger Paris`,
    odeia: 'injustiça, tédio e ficar sem comida',
    atividade: `treinar o poder de ${kw.poder} ao lado de ${pushName}`
  };

  // ==================== 1. NECESSIDADES / SACIEDADE / FELICIDADE (CARD DARK IGUAL IMAGEM 27!) ====================
  if (['necessidadeskwami', 'statusnecessidades', 'saciedadekwami', 'felicidadekwami'].includes(cmdLimpo)) {
    if (cmdLimpo === 'felicidadekwami' && textoArg) {
      st.felicidade = Math.min(100, st.felicidade + 8);
      st.vinculo = Math.min(100, (st.vinculo || 50) + 2);
    }
    saveDB('kwamis_users', kdb);
    const card = await gerarCardKwamiNecessidades({ kw, st, portador: pushName });
    const cap = decorarNatal(
      `Necessidades de ${kw.nome} ✨`,
      `🍓 *Fome:* ${st.fome}%  │  🍪 *Saciedade:* ${st.saciedade}%\n` +
      `⚡ *Energia:* ${st.energia}%  │  🌙 *Sono:* ${st.sono}%\n` +
      `💧 *Hidratação:* ${st.hidratacao}%  │  🛋️ *Conforto:* ${st.conforto}%\n` +
      `💛 *Felicidade:* ${st.felicidade}%  │  💚 *Vínculo:* ${st.vinculo}%\n` +
      `🎭 *Humor atual:* *${st.humor}*  │  👗 *Roupa:* *${st.roupa}*\n\n` +
      `› Cuide dele com: *!prepararrefeicao*, *!banhomagico*, *!hidratarkwami*, *!descansarkwami*, *!vestirkwami* e *!fotografarkwami*!`
    );
    await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }

  // ==================== 2. VESTIR KWAMI (!vestirkwami <roupa> / !roupaskwami) ====================
  if (cmdLimpo === 'roupaskwami') {
    const lista = Object.entries(ROUPAS_KWAMI).map(([k, nome]) => `👗 *!vestirkwami ${k}* — ${nome}`).join('\n');
    await sock.sendMessage(from, { text: decorarNatal('Guarda-Roupa dos Kwamis', `${lista}\n\n› Você também pode inventar qualquer roupa livre: *!vestirkwami suéter azul*!`) }, { quoted: msg });
    return true;
  }

  if (cmdLimpo === 'vestirkwami') {
    if (!textoArg) {
      const lista = Object.entries(ROUPAS_KWAMI).map(([k, nome]) => `• \`${k}\` (${nome})`).join('\n');
      await sock.sendMessage(from, { text: decorarNatal(`Vestir ${kw.nome}`, `Escolha uma roupinha ou invente uma!\n${lista}\n\n› Ex: *!vestirkwami fone* ou *!vestirkwami cachecol*`) }, { quoted: msg });
      return true;
    }
    const chave = norm(args[0]);
    const roupaNome = ROUPAS_KWAMI[chave] || textoArg.slice(0, 26);

    // Kwami pode opinar/reclamar se não curtiu ou amar o look!
    const plaggReclamou = kw.id === 'plagg' && /laco|sakura|vestido/i.test(norm(roupaNome));
    st.roupa = roupaNome;
    st.conforto = Math.min(100, st.conforto + (plaggReclamou ? -5 : 15));
    st.felicidade = Math.min(100, st.felicidade + (plaggReclamou ? 2 : 12));
    st.vinculo = Math.min(100, (st.vinculo || 50) + 3);
    saveDB('kwamis_users', kdb);

    const card = await gerarCardKwamiPolaroid({
      kw, st, portador: pushName,
      legenda: plaggReclamou ? `Plagg: "So visto isso por queijo!"` : `${kw.nome} estreando ${roupaNome}!`
    });
    const fala = plaggReclamou
      ? `Sério isso, ${pushName}?! Me vestindo de *${roupaNome}*?! Só não tiro agora se você me der um Camembert inteiro!`
      : `Olha só como eu fiquei estiloso(a) com *${roupaNome}*, ${pushName}!! Tira uma foto minha com *!fotografarkwami*!`;

    const cap = decorarNatal(`👗 Novo Look de ${kw.nome}!`, `✦ *Roupa equipada:* ${roupaNome}\n💬 _“${fala}”_\n◈ *Conforto:* ${st.conforto}% │ *Felicidade:* ${st.felicidade}%`);
    await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }

  // ==================== 3. PREPARAR REFEIÇÃO (!prepararrefeicao <comida>) ====================
  if (['prepararrefeicao', 'cozinharrefeicao'].includes(cmdLimpo)) {
    const comida = textoArg || kw.comida;
    const ehFavorita = norm(comida).includes(norm(kw.comida).split(' ')[0]);
    const bonusSac = ehFavorita ? 45 : 30;
    st.saciedade = Math.min(100, st.saciedade + bonusSac);
    st.fome = Math.max(0, 100 - st.saciedade);
    st.energia = Math.min(100, (st.energia ?? 70) + (ehFavorita ? 30 : 20));
    st.hidratacao = Math.min(100, st.hidratacao + 12);
    st.felicidade = Math.min(100, st.felicidade + (ehFavorita ? 20 : 10));
    st.vinculo = Math.min(100, (st.vinculo || 50) + (ehFavorita ? 5 : 3));
    st.humor = 'Radiante';
    saveDB('kwamis_users', kdb);

    const card = await gerarCardKwamiNecessidades({ kw, st, portador: pushName });
    const reacao = ehFavorita
      ? `OH MEU DEUS!! *${comida}* é a minha comida favorita no universo, ${pushName}!! Nham nham nham!!`
      : `Hmm, *${comida}* ficou bem gostoso, ${pushName}! (Mas confesso que ainda sonho com *${kw.comida}* depois, hehe!)`;

    const cap = decorarNatal(
      `🍽️ Refeição Servida para ${kw.nome}!`,
      `👨‍🍳 *${pushName}* preparou *${comida}* com todo carinho!\n💬 _“${reacao}”_\n\n` +
      `◈ *Fome:* ${st.fome}% │ *Saciedade:* ${st.saciedade}% │ *Energia:* ${st.energia}% │ *Vínculo:* ${st.vinculo}%`
    );
    await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }

  // ==================== 4. FOTOGRAFAR KWAMI (!fotografarkwami) ====================
  if (cmdLimpo === 'fotografarkwami' || cmdLimpo === 'fotokwami') {
    const recusa = kwamiRecusaAtividade(st, kw);
    if (recusa && Math.random() < 0.5) {
      await enviarComMidiaKwami(sock, from, msg, kw.id, decorarNatal(`${kw.nome} Recusou a Foto! 😤`, `💬 _“${recusa}”_`));
      return true;
    }
    st.felicidade = Math.min(100, st.felicidade + 8);
    st.vinculo = Math.min(100, (st.vinculo || 50) + 2);
    saveDB('kwamis_users', kdb);
    const card = await gerarCardKwamiPolaroid({ kw, st, portador: pushName, legenda: textoArg });
    const cap = decorarNatal(`📸 Click! Foto de ${kw.nome}`, `✦ *Pose registrada!* Look: *${st.roupa}* │ Humor: *${st.humor}*\n💬 _“Hehe, salva essa foto na galeria, ${pushName}!”_`);
    await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }

  // ==================== 5. BANHO MÁGICO / HIDRATAR / DESCANSAR ====================
  if (['banhomagico', 'limparkwami'].includes(cmdLimpo)) {
    st.conforto = 100;
    st.hidratacao = Math.min(100, st.hidratacao + 25);
    st.felicidade = Math.min(100, st.felicidade + 18);
    st.vinculo = Math.min(100, (st.vinculo || 50) + 4);
    st.humor = 'Radiante';
    saveDB('kwamis_users', kdb);
    const card = await gerarCardKwamiNecessidades({ kw, st, portador: pushName });
    const cap = decorarNatal(
      `🫧 Banho Mágico em ${kw.nome}!`,
      `✨ Bolhas cintilantes e pó estelar envolveram *${kw.nome}*, deixando-o(a) limpinho(a), cheiroso(a) e brilhando!\n` +
      `◈ *Conforto:* 100% │ *Hidratação:* ${st.hidratacao}% │ *Felicidade:* ${st.felicidade}% │ *Vínculo:* ${st.vinculo}%`
    );
    await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }

  if (cmdLimpo === 'hidratarkwami' || cmdLimpo === 'aguakwami') {
    const bebida = textoArg || escolher(['água fresca cristalina', 'chá quentinho de Paris', 'suco de frutas mágicas', 'chocolate quente']);
    st.hidratacao = 100;
    st.conforto = Math.min(100, st.conforto + 10);
    st.felicidade = Math.min(100, st.felicidade + 8);
    saveDB('kwamis_users', kdb);
    const card = await gerarCardKwamiNecessidades({ kw, st, portador: pushName });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal(`💧 ${kw.nome} Hidratado!`, `✦ *${pushName}* deu *${bebida}* para *${kw.nome}*!\n◈ *Hidratação:* 100% │ *Conforto:* ${st.conforto}%`) } : { text: decorarNatal('Hidratação', `💧 ${kw.nome} bebeu ${bebida}!`) }, { quoted: msg });
    return true;
  }

  if (cmdLimpo === 'descansarkwami' || cmdLimpo === 'sonokwami') {
    st.sono = 10;
    st.energia = 100;
    st.conforto = Math.min(100, st.conforto + 20);
    st.humor = 'Descansado';
    saveDB('kwamis_users', kdb);
    const card = await gerarCardKwamiNecessidades({ kw, st, portador: pushName });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal(`🌙 Soneca Revigorante de ${kw.nome}`, `✦ *${kw.nome}* dormiu num travesseirinho macio e acordou 100% renovado!\n◈ *Energia:* 100% │ *Sono:* 10% (descansado!) │ *Conforto:* ${st.conforto}%`) } : { text: decorarNatal('Descanso', `🌙 ${kw.nome} descansou!`) }, { quoted: msg });
    return true;
  }

  // ==================== 6. SISTEMA DE PERSONALIDADE KWAMI (HUMOR, OPINAR, RECLAMAR, SURPREENDER, PREFERÊNCIAS!) ====================
  if (cmdLimpo === 'humorkwami' || cmdLimpo === 'humor') {
    const card = await gerarCardKwamiNecessidades({ kw, st, portador: pushName });
    const descHumor = {
      Faminto: 'Está de mau humor só pensando em comida! Pode até recusar pedidos até comer.',
      Sonolento: 'Bocejando sem parar — precisa de !descansarkwami urgente.',
      Incomodado: 'Precisa de um !banhomagico ou carinho para melhorar o conforto.',
      Teimoso: 'Hoje está do contra! Vai discordar de quase tudo que você propor.',
      Empolgado: 'Cheio de energia, animado e pronto para qualquer missão ou conversa!',
      Radiante: 'No auge da felicidade — ama tudo o que vocês fazem juntos!',
      Carinhoso: 'Super grudento e fofo, elogiando tudo com muito carinho.'
    }[st.humor] || 'Atento, curioso e observando tudo no grupo!';
    const cap = decorarNatal(
      `🎭 Humor & Personalidade · ${kw.nome}`,
      `✦ *Humor atual:* *${st.humor}*\n◈ _${descHumor}_\n\n` +
      `› Interaja com a personalidade dele:\n• */opinar <assunto>* (ou *!opinar*)\n• */reclamar <assunto>* (ou *!reclamar*)\n• */surpreender* · */preferencias*`
    );
    await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }

  if (cmdLimpo === 'preferencias') {
    const cap = decorarNatal(
      `💜 Preferências de ${kw.nome}`,
      `🍪 *Comida Favorita:* ${kw.comida}\n` +
      `❤️ *O que AMA:* ${pref.ama}\n` +
      `💢 *O que ODEIA:* ${pref.odeia}\n` +
      `🎯 *Atividade Favorita:* ${pref.atividade}\n` +
      `🎭 *Humor Agora:* ${st.humor} │ 👗 *Look:* ${st.roupa}`
    );
    await enviarComMidiaKwami(sock, from, msg, kw.id, cap);
    return true;
  }

  if (['opinar', 'reclamar', 'surpreender'].includes(cmdLimpo)) {
    const assunto = textoArg || (cmdLimpo === 'surpreender' ? 'fazer uma surpresa espontânea' : 'o que está acontecendo no grupo hoje');
    const vaiDiscordar = st.humor === 'Teimoso' || st.humor === 'Faminto' || Math.random() < 0.42;

    const instrucaoModo = cmdLimpo === 'opinar'
      ? `Dê uma OPINIÃO FORTE e sincera sobre "${assunto}". ${vaiDiscordar ? 'DESTA VEZ DISCORDE abertamente (com personalidade, argumentos divertidos e sem perder o jeito do Kwami)!' : 'CONCORDE com empolgação genuína conectando com suas preferências!'} (O que você ama: ${pref.ama}; o que odeia: ${pref.odeia}).`
      : cmdLimpo === 'reclamar'
        ? `RECLAME dramaticamente e com humor/personalidade sobre "${assunto}" levando em conta seu estado atual (Fome ${st.fome}%, Sono ${st.sono}%, Conforto ${st.conforto}%, Humor ${st.humor}). Você pode até se recusar a participar de algo até receber carinho ou ${kw.comida}!`
        : `SURPREENDA ${pushName} de forma inesperada! Pode trazer um segredinho de Paris, um mini-presente simbólico, uma confissão engraçada ou uma brincadeira espontânea combinando com seu humor (${st.humor}).`;

    const sys =
      `Você é ${kw.nome}, Kwami de ${kw.miraculous} (Miraculous). Humor atual: ${st.humor}. Fome: ${st.fome}%. Sono: ${st.sono}%. Conforto: ${st.conforto}%.\n` +
      `${instrucaoModo}\n` +
      `Responda em português do Brasil em 2-3 frases expressivas, naturais e cheias de personalidade. Retorne APENAS JSON:\n` +
      `{"acao":"ação expressiva curta","fala":"fala natural de ${kw.nome}","posFala":"ação pós-fala","pensamento":"pensamento secreto"}`;

    let obj = null;
    const raw = await chamarLLMReal(sys, [], assunto);
    if (raw) {
      try {
        const m = raw.match(/\{[\s\S]*\}/);
        if (m) obj = JSON.parse(m[0]);
      } catch {}
    }

    if (!obj?.fala) {
      if (cmdLimpo === 'opinar') {
        obj = vaiDiscordar
          ? { acao: `${kw.nome} cruza os bracinhos no ar balançando a cabeça em discordância`, fala: `Olha, ${pushName}, eu gosto muito de você, mas sobre "${assunto}" eu DISCORDO totalmente! Do jeito que eu penso, isso não combina nada com ${pref.ama}!`, posFala: `${kw.nome} vira de lado fazendo biquinho convicto`, pensamento: `Alguém precisava falar a verdade por aqui` }
          : { acao: `${kw.nome} brilha os olhos dando uma pirueta empolgada`, fala: `SIM!! Sobre "${assunto}", eu tô 100% com você, ${pushName}! Isso tem tudo a ver com o que eu amo — bora fazer acontecer!`, posFala: `${kw.nome} bate palminhas animado flutuando em volta`, pensamento: `Que ideia genial!` };
      } else if (cmdLimpo === 'reclamar') {
        obj = {
          acao: `${kw.nome} suspira dramático e se joga flutuando de barriga pra cima`,
          fala: `Ai, ${pushName}, sério mesmo?! Eu tô com *${st.fome}% de fome* e *${st.sono}% de sono* e ainda tenho que lidar com "${assunto}"? Hoje eu me recuso a mexer um dedo antes de ganhar ${kw.comida}!`,
          posFala: `${kw.nome} faz cara de drama absoluto esperando você mimá-lo`,
          pensamento: `Um pouquinho de drama sempre garante lanche grátis`
        };
      } else {
        obj = {
          acao: `${kw.nome} aparece de repente atrás do ombro de ${pushName} segurando algo brilhante`,
          fala: `SURPRESA, ${pushName}!! Eu guardei uma estrelinha mágica da minha dimensão especialmente pra você hoje — pra te lembrar que você é um portador incrível!`,
          posFala: `${kw.nome} gira espalhando faíscas coloridas pelo chat`,
          pensamento: `Adoro ver o sorriso dele quando faço surpresa!`
        };
      }
    }

    const placa = montarPlacaSimih({
      cabecalho: `🎭 ${aplicarFonte(kw.nome, 'boldScript')} · ${estilizarBoldItalic(cmdLimpo === 'opinar' ? (vaiDiscordar ? 'Discordou!' : 'Opinou!') : cmdLimpo === 'reclamar' ? 'Reclamação!' : 'Surpresa!')}`,
      subtitulo: `Humor: ${st.humor} · Personalidade Viva`,
      simbolosLinha: '🎭 ✨ 💬 ✦ ★',
      ornamento: '୨ৎ', iconeAcao: '🎭', iconeFala: '💬', iconePos: '✨', iconePens: '💭',
      acao: String(obj.acao || `${kw.nome} reage`).replace(/\.$/, ''),
      fala: String(obj.fala).trim(),
      posFala: String(obj.posFala || `${kw.nome} observa sua reação`).replace(/\.$/, ''),
      pensamento: String(obj.pensamento || `Tenho personalidade própria!`).replace(/\.$/, ''),
      rodape: `Fome: ${st.fome}% · Felicidade: ${st.felicidade}% · Vínculo: ${st.vinculo}%`
    });
    await enviarComMidiaKwami(sock, from, msg, kw.id, placa);
    return true;
  }

  return false;
}

module.exports = { handleKwamiV22, ALL_KWAMI_V22_COMMANDS, getIdentidadeKwami };
