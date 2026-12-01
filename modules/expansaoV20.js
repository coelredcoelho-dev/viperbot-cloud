const { loadDB, saveDB } = require('../utils/db');
const {
  decorarNatal,
  escolher,
  aplicarFonte,
  estilizarBoldItalic,
  paraSmallCaps,
  KAOMOJIS
} = require('../utils/natal');
const { gerarTextoIA } = require('../utils/aiEngine');

// =========================================================================
// +55 NOVOS COMANDOS DE IA (CADA UM COM PROMPT ESPECIALIZADO + FALLBACK)
// =========================================================================
const IA_CMDS_V20 = {
  // Miraculous & RPG IA (22)
  sentimonstroia:     ['Sentimonstro por IA', 'Crie um Sentimonstro inédito de Miraculous com nome, aparência, poder e objeto do Amok.', 'um sentimento misterioso'],
  planoheroi:         ['Plano Estratégico de Herói', 'Monte um plano tático criativo em 3 passos digno da Ladybug/Viperion para vencer uma batalha em Paris.', 'vencer um akumatizado na Torre Eiffel'],
  planovilao:         ['Plano Secreto de Chrysalis', 'Crie um plano maquiavélico digno de Chrysalis (6ª temporada) em 3 passos para emboscar os heróis.', 'conseguir o Miraculous sem revelar a identidade'],
  cenaia:             ['Gerador de Cena RPG', 'Escreva uma abertura imersiva de cena de RPG em Paris (4-5 linhas) com gancho aberto para os jogadores reagirem.', 'uma noite chuvosa no Barco Liberty'],
  dialogoia:          ['Diálogo de Cena IA', 'Crie um diálogo intenso e natural (4 falas) entre dois personagens de Miraculous sobre o tema pedido.', 'Luka e Marinette falando sobre um segredo'],
  monologochrysalis:  ['Monólogo da Chrysalis', 'Escreva um monólogo sombrio, elegante e arrepiante de Chrysalis falando com uma vítima antes de enviar um Ultrakuma.', 'alguém traído pelos amigos'],
  fichaoc:            ['Ficha Completa de OC', 'Crie uma ficha completa de personagem OC para RPG de Miraculous (Nome, Idade, Personalidade, Miraculous/Civil, Segredo e Aparência).', 'um estudante misterioso de Paris'],
  historiaoc:         ['Backstory de OC', 'Escreva uma história de origem emocionante (5 linhas) para um OC de RPG em Paris.', 'um jovem músico que esconde um segredo'],
  poderoc:            ['Poder Inédito de Miraculous', 'Invente um Miraculous + Kwami + Poder Especial inédito e equilibrado para RPG.', 'animal raro e conceito único'],
  fusaoia:            ['Fusão de Miraculous IA', 'Crie uma fusão épica de dois Miraculous com nome de herói, visual do traje, arma combinada e frase de unificação.', 'Cobra + Gato'],
  enigmaia:           ['Enigma de RPG IA', 'Crie um enigma misterioso para uma investigação em Paris com 1 dica oculta e resposta no final.', 'mistério no Museu do Louvre'],
  missaoia:           ['Missão do Guardião IA', 'Crie uma missão oficial da Ordem dos Guardiões em Paris com Objetivo, Local, Perigo e Recompensa.', 'proteger um artefato perdido'],
  reviravoltaia:      ['Plot Twist de RPG IA', 'Invente uma reviravolta cinematográfica surpreendente para agitar a cena atual do RPG.', 'uma revelação inesperada em plena batalha'],
  npcparis:           ['NPC Instantâneo de Paris', 'Crie um NPC rápido de Paris para RPG (Nome, Profissão, Jeito de Falar e Informação Secreta que ele sabe).', 'um dono de café perto do Sena'],
  entrevistaladyblog: ['Entrevista Ladyblog IA', 'Simule uma mini entrevista divertida da Alya para o Ladyblog com perguntas criativas sobre o tema.', 'o herói favorito de Paris'],
  diarioluka:         ['Página do Diário do Luka', 'Escreva um trecho poético e musical como se fosse uma página do diário de Luka Couffaine.', 'sobre ouvir a melodia das pessoas'],
  conselholuka:       ['Conselho do Luka', 'Dê um conselho calmo, empático e poético na voz de Luka Couffaine usando metáforas de música.', 'como manter a calma em momentos difíceis'],
  terapiakwami:       ['Sessão Zen com Kwami', 'Acolha o desabafo com a sabedoria gentil e fofa de um Kwami experiente.', 'estou cansado hoje'],
  profeciaia:         ['Profecia Ancestral IA', 'Escreva uma profecia enigmática em 4 versos sobre o futuro de Paris e dos portadores.', 'o destino dos Miraculous'],
  armamiraculousia:   ['Arma Mágica IA', 'Invente uma arma mágica estilosa de herói Miraculous com 2 modos de uso criativos.', 'espada musical'],
  vilaooc:            ['Vilão Independente IA', 'Crie um vilão original (não akumatizado) com motivação profunda, base secreta e habilidades.', 'colecionador de relíquias'],
  resumocenaia:       ['Resumo Narrativo IA', 'Transforme o texto enviado em um resumo narrativo épico estilo abertura de episódio ("No episódio anterior...").', 'os heróis descobriram uma pista nova'],

  // Redes Sociais & Criação de Conteúdo IA (16)
  bioia:              ['Bio Estética IA', 'Crie 3 opções de bio estilosa e curta para Instagram/WhatsApp com símbolos delicados sobre o tema.', 'fã de Miraculous e música'],
  legendaia:          ['Legenda de Foto IA', 'Crie 3 legendas criativas e naturais para foto de Instagram/Twitter sobre o tema.', 'selfie em Paris com amigos'],
  threadia:           ['Thread Viral IA', 'Crie uma mini thread de 3 tweets envolventes sobre o tema pedido.', 'curiosidades secretas de Paris'],
  roteirotiktok:      ['Roteiro TikTok IA', 'Monte um roteiro rápido de vídeo vertical TikTok (Gancho 3s + Desenvolvimento + Final marcante).', 'edit épica de Miraculous'],
  ideiavideo:         ['Ideias de Vídeo IA', 'Gere 5 ideias criativas e virais de vídeos curtos sobre o tema.', 'Miraculous e RPG'],
  nomegrupoia:        ['Nomes para Grupo IA', 'Sugira 6 nomes criativos, estilosos e estéticos para grupo de WhatsApp sobre o tema.', 'RPG Miraculous Paris'],
  regrasia:           ['Regras Estéticas IA', 'Escreva uma lista clara, educada e estilosa de 6 regras para grupo de RPG sobre o tema.', 'convivência e respeito nas cenas'],
  anuncioia:          ['Anúncio Oficial IA', 'Redija um comunicado bonito e chamativo para anunciar algo no grupo.', 'novo evento no fim de semana'],
  criticaia:          ['Resenha / Crítica IA', 'Faça uma crítica equilibrada e divertida (nota de 0 a 10 + pontos fortes) sobre o tema.', 'temporada 6 de Miraculous'],
  entrevistaia:       ['Perguntas de Entrevista IA', 'Crie 5 perguntas criativas e fora do comum para entrevistar um personagem ou amigo.', 'personagem de RPG'],
  mancheteia:         ['Manchete Urgente IA', 'Crie 3 manchetes jornalísticas chamativas estilo jornal de Paris sobre o tema.', 'sumiço misterioso no Louvre'],
  slogania:           ['Slogan & Frase IA', 'Crie 4 slogans curtos e marcantes sobre o tema.', 'comunidade de RPG Yang House'],
  hashtagsparis:      ['Hashtags Virais IA', 'Gere 12 hashtags certeiras e criativas em português/inglês para o post.', 'Miraculous Paris RP'],
  nickia:             ['Nicks Estilosos IA', 'Crie 8 sugestões de nicks criativos e memoráveis para jogos ou perfil.', 'tema serpente e música'],
  conviteia:          ['Convite Especial IA', 'Escreva um convite elegante e envolvente para chamar pessoas para o evento/grupo.', 'baile de máscaras da Yang House'],
  descgrupoia:        ['Descrição de Grupo IA', 'Escreva uma descrição organizada e acolhedora para grupo de WhatsApp.', 'RPG de Miraculous 6ª temporada'],

  // Criatividade, Estudo & Diversão IA (18)
  poemaia:            ['Poema Original IA', 'Escreva um poema bonito e rimado (2 estrofes) sobre o tema.', 'estrelas sobre o Rio Sena'],
  rapia:              ['Batalha de Rap IA', 'Escreva uma rima de rap estilosa (8 versos) com punchlines criativas sobre o tema.', 'heróis contra vilões em Paris'],
  musicaia:           ['Letra de Música IA', 'Crie um refrão + verso emocionante de música sobre o tema.', 'uma segunda chance no tempo'],
  cartaia:            ['Carta Emocionante IA', 'Escreva uma carta sincera e poética (em personagem ou real) sobre o tema.', 'amizade verdadeira'],
  horoscopoia:        ['Horóscopo Mágico IA', 'Faça uma previsão divertida e inspiradora de horóscopo do dia para o signo informado.', 'Peixes'],
  sonhoia:            ['Interpretação de Sonho IA', 'Interprete de forma criativa, leve e simbólica o sonho descrito.', 'voar sobre uma cidade iluminada'],
  conselhoia:         ['Conselho Sábio IA', 'Dê um conselho acolhedor, maduro e prático para a situação descrita.', 'organizar melhor o tempo'],
  debateria:          ['Debate 2 Lados IA', 'Apresente 2 argumentos a favor e 2 contra, de forma inteligente e divertida, sobre o tema.', 'qual o Miraculous mais poderoso'],
  traduziria:         ['Tradutor Inteligente IA', 'Traduza o texto com naturalidade (se estiver em português, traduza para inglês e francês; se estrangeiro, para português).', 'A música sempre encontra o caminho'],
  corrigiria:         ['Corretor de Texto IA', 'Corrija ortografia, pontuação e deixe o texto mais bonito mantendo a ideia original.', 'oi tudo bem com voce hoje'],
  explicaria:         ['Explicador Fácil IA', 'Explique o assunto de forma super simples, com exemplo do dia a dia e 1 macete fácil de lembrar.', 'como funciona o sistema solar'],
  resumotexto:        ['Resumo Rápido IA', 'Resuma o texto enviado em 4 tópicos curtos e diretos.', 'texto para resumir'],
  quizia:             ['Quiz Instantâneo IA', 'Crie 1 pergunta desafiadora de múltipla escolha (A, B, C, D) sobre o tema, com gabarito oculto no final.', 'Miraculous Ladybug'],
  historiaia:         ['Mini Conto IA', 'Escreva um mini conto criativo e completo (6 linhas) com começo, meio e final marcante.', 'um relógio que voltava 5 minutos'],
  elogioia:           ['Elogio Criativo IA', 'Crie um elogio sincero, poético e único para a pessoa ou personagem mencionado.', 'um amigo especial'],
  desculpaia:         ['Desculpa Criativa IA', 'Crie uma desculpa bem-humorada e criativa para a situação.', 'atrasei para a patrulha em Paris'],
  cantadaia:          ['Cantada Fofa IA', 'Crie uma cantada criativa, respeitosa e divertida (estilo Chat Noir!) sobre o tema.', 'estrelas e música'],
  teoriaia:           ['Teoria Miraculous IA', 'Crie uma teoria fascinante e bem argumentada sobre o tema no universo Miraculous.', 'os planos secretos da Chrysalis na 6ª temporada']
};

// =========================================================================
// +110 NOVOS COMANDOS NORMAIS & RPG (INTERATIVOS, BANCO DE DADOS & DECORADOS)
// =========================================================================
const LOCAIS_PARIS_RPG = {
  padaria:      ['Padaria Dupain-Cheng 🥐', 'O cheirinho de croissants e macarons recém-saídos do forno toma conta da esquina!'],
  barcoliberty: ['Barco Liberty 🎸', 'As ondas calmas do Rio Sena balançam o convés enquanto acordes suaves de guitarra ecoam ao vento.'],
  torreeiffel:  ['Torre Eiffel 🗼', 'Do alto das vigas iluminadas, toda Paris brilha sob o céu estrelado — ponto perfeito para vigia dos heróis!'],
  louvre:       ['Museu do Louvre 🏛️', 'A pirâmide de vidro reflete a lua enquanto relíquias antigas guardam segredos de séculos atrás.'],
  colegio:      ['Colégio Françoise Dupont 🏫', 'O pátio movimentado está cheio de conversas, planos secretos e olhares trocados entre aulas.'],
  parque:       ['Jardim de Luxemburgo 🌸', 'Pétalas caem suavemente perto da fonte enquanto artistas desenham nos bancos tranquilos.'],
  esgotos:      ['Catacumbas & Túneis 🕳️', 'Ecos distantes e sombras suspeitas... ótimo lugar para investigar pistas de Chrysalis!'],
  grandpalais:  ['Grand Palais ✨', 'O teto colossal de cristal brilha em dourado — cenário perfeito para bailes, desfiles e emboscadas!'],
  trocadero:    ['Praça Trocadéro ⛲', 'As fontes dançam iluminadas com a vista panorâmica mais famosa de Paris ao fundo.'],
  pontedasartes:['Ponte das Artes 🔒', 'O vento suave do Sena passa pelos cadeados coloridos enquanto o pôr do sol pinta a água de rosa.']
};

const ACOES_SOCIAIS_RPG = {
  abracar:         ['Abraço Aconchegante 🫂', 'deu um abraço apertado e super carinhoso em'],
  cafune:          ['Cafuné Suave ✨', 'fez um cafuné bem calminho nos cabelos de'],
  tocarviolao:     ['Melodia Dedicada 🎸', 'tocou uma música linda no violão especialmente para'],
  cantarpara:      ['Serenata em Paris 🎤', 'cantou um trecho emocionante olhando direto para'],
  elogiar:         ['Elogio Brilhante 💫', 'fez um elogio sincero que iluminou o sorriso de'],
  provocar:        ['Provocação de RPG 😏', 'lançou um olhar travesso e provocou em cena'],
  desculpar:       ['Pedido de Desculpas 🌸', 'pediu desculpas com o coração aberto para'],
  piscar:          ['Piscadinha Estilosa 😉', 'deu uma piscadinha cheia de charme para'],
  corar:           ['Coração Acelerado 😳', 'corou todinho(a) ao trocar olhares com'],
  aplaudir:        ['Aplausos de Pé 👏', 'aplaudiu de pé a atuação incrível de'],
  dancar:          ['Dança em Paris 💃', 'puxou para uma dança digna de baile de máscaras'],
  enviarflor:      ['Buquê Especial 🌹', 'entregou uma rosa luminosa com bilhetinho para'],
  enviarchocolate: ['Caixa de Chocolates 🍫', 'presenteou com macarons e chocolates finos de Paris'],
  brindar:         ['Brinde Especial 🥂', 'ergueu a taça em um brinde inesquecível com'],
  selfie:          ['Selfie em Paris 📸', 'tirou uma selfie icônica bem juntinho(a) com'],
  cumprimentar:    ['Saudação Heroica 🤜🤛', 'fez um "Zerou!" épico de punho fechado com'],
  proteger:        ['Escudo Protetor 🛡️', 'saltou na frente para proteger corajosamente'],
  sussurrar:       ['Segredo ao Pé do Ouvido 🤫', 'chegou bem perto e sussurrou um segredo misterioso para'],
  desafiar:        ['Desafio Lançado ⚔️', 'lançou um desafio oficial de duelo RPG contra'],
  alianca:         ['Aliança Selada 🤝', 'selou uma aliança estratégica de confiança com']
};

const ACOES_SOLO_RPG = {
  rir:          ['Risada Contagiante 😂', 'soltou uma risada tão gostosa que animou toda a cena!'],
  chorar:       ['Lágrimas em Cena 😢', 'deixou uma lágrima escapar em silêncio... cuidado para não atrair um Ultrakuma!'],
  surtar:       ['Surto Coletivo 🤯', 'entrou em modo surto total girando pela sala!'],
  dormir:       ['Soneca Merecida 😴', 'encostou a cabeça e tirou um cochilo tranquilo entre uma patrulha e outra.'],
  acordar:      ['Despertar Renovado ☀️', 'espreguiçou com energia nova pronto(a) para a próxima cena!'],
  meditar:      ['Foco Zen 🧘', 'respirou fundo alinhando mente, coração e a energia do Miraculous.'],
  esquivar:     ['Esquiva Acrobática 🤸', 'deu um salto mortal impecável desviando do golpe por um triz!'],
  contraataque: ['Contra-Ataque Relâmpago ⚡', 'aproveitou a brecha do adversário e devolveu um golpe certeiro!'],
  curaraliado:  ['Cura de Equipe 💚', 'ajudou a recuperar o fôlego e a energia de todo o time na cena!'],
  escudotime:   ['Barreira Coletiva 🛡️', 'ergueu uma defesa brilhante protegendo todos os aliados ao redor!'],
  investigar:   ['Investigação Detetive 🔍', 'encontrou uma pista brilhante quase invisível escondida no cenário!'],
  esconderijo:  ['Base Secreta 🗝️', 'entrou discretamente no esconderijo secreto sem deixar rastros.'],
  patrulhar:    ['Patrulha Noturna 🌙', 'saltou pelos telhados de Paris observando cada esquina sob o luar.'],
  posar:        ['Pose de Capa ✨', 'fez uma pose cinematográfica no alto do prédio com o vento batendo!'],
  planejar:     ['Mente Estrategista 🧠', 'traçou o mapa tático perfeito para a próxima jogada do grupo.']
};

const COMANDOS_UTIL_DIV = [
  'comprarcroissant', 'comprarmacaron', 'fama', 'reputacao', 'diarioheroi', 'medalhas',
  'conquistas', 'inventario', 'usarpocao', 'equipar', 'missoesdiarias', 'aceitarmissao',
  'concluirmissao', 'rankherois', 'rankviloes', 'mapa', 'climaemparis', 'horarioemparis',
  'boletimparis', 'cardapiokwami', 'humor', 'estado', 'relacionamento', 'pedirnamoro',
  'aceitarnamoro', 'terminar', 'melhoramigo', 'rival', 'sortearcena', 'sortearpar',
  'sortearlocal', 'sortearemocao', 'verdade', 'desafio', 'nuncafiz', 'quememais',
  'shipreal', 'compatibilidade', 'frasealeatoria', 'motivar', 'curiosidade', 'charada',
  'piada', 'roleta', 'caraoucoroa', 'boladecristal', 'sorte', 'azar', 'numero',
  'letra', 'cor', 'emoji', 'kaomoji', 'fonte', 'divisoria', 'presentear', 'setstatusrpg',
  'verstatusrpg', 'batalharpg', 'treinarheroi', 'energia', 'descansar', 'abrirbau',
  'sortearpoder', 'sortearkwami', 'sortearvilao', 'sorteartema', 'sortearcomida',
  'tagsecreta', 'apelido', 'meutime', 'entrarherois', 'entrarviloes', 'virarcivil',
  'placarfaccao'
];

const ALL_EXPANSAO_V20_COMMANDS = [
  ...Object.keys(IA_CMDS_V20),
  ...Object.keys(LOCAIS_PARIS_RPG),
  ...Object.keys(ACOES_SOCIAIS_RPG),
  ...Object.keys(ACOES_SOLO_RPG),
  ...COMANDOS_UTIL_DIV
];

function getFichaRPG(chatJid, userId, pushName) {
  const db = loadDB('rpg_paris_v20', {});
  if (!db[chatJid]) db[chatJid] = {};
  if (!db[chatJid][userId]) {
    db[chatJid][userId] = {
      nome: pushName,
      faccao: 'Herói 🐞',
      fama: 10,
      energia: 100,
      local: 'Torre Eiffel 🗼',
      status: 'Pronto para a cena!',
      humor: 'Animado ✨',
      croissants: 2,
      macarons: 2,
      pocoes: 1,
      medalhas: ['Estreante de Paris ✦'],
      missaoAtiva: null,
      missoesFeitas: 0,
      par: null,
      melhorAmigo: null,
      rival: null
    };
    saveDB('rpg_paris_v20', db);
  }
  return { db, f: db[chatJid][userId] };
}

async function handleExpansaoV20(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_EXPANSAO_V20_COMMANDS.includes(cmd)) return false;

  const textoArg = args.join(' ').trim();
  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const mentioned = m?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
    || m?.extendedTextMessage?.contextInfo?.participant
    || null;

  // 1. TODOS OS +55 COMANDOS DE IA
  if (IA_CMDS_V20[cmd]) {
    const [titulo, instrucao, exemplo] = IA_CMDS_V20[cmd];
    const pedido = textoArg || exemplo;
    const resp = await gerarTextoIA(
      `Você é a IA criativa do ViperBot v20 no WhatsApp (foco em RPG de Miraculous, estética bonita e utilidade). ${instrucao} Responda em português do Brasil de forma envolvente, clara e pronta para WhatsApp (use negrito *assim* quando útil).`,
      `Pedido de ${pushName}: ${pedido}`,
      { chaveAntiRep: `ia20_${cmd}_${from}` }
    );
    const corpo = resp || `✦ *${titulo}*\n◈ _Tema:_ ${pedido}\n\n✧ A inspiração veio forte em Paris — tente especificar um detalhe extra após *!${cmd}* para uma geração ainda mais personalizada!`;
    await sock.sendMessage(from, {
      text: decorarNatal(`${titulo} · IA`, corpo, `Prompt: ${pedido.slice(0, 48)}`)
    }, { quoted: msg });
    return true;
  }

  // 2. LOCAIS DE PARIS RPG (10)
  if (LOCAIS_PARIS_RPG[cmd]) {
    const [nomeLocal, desc] = LOCAIS_PARIS_RPG[cmd];
    const { db, f } = getFichaRPG(from, sender, pushName);
    f.local = nomeLocal;
    f.fama = (f.fama || 0) + 2;
    saveDB('rpg_paris_v20', db);
    await sock.sendMessage(from, {
      text: decorarNatal(`Viagem · ${nomeLocal}`, `✦ *${pushName}* chegou em *${nomeLocal}*!\n\n◈ _${desc}_\n\n› Fama de RPG: *${f.fama}* (+2)`)
    }, { quoted: msg });
    return true;
  }

  // 3. AÇÕES SOCIAIS RPG (20)
  if (ACOES_SOCIAIS_RPG[cmd]) {
    const [tit, verbo] = ACOES_SOCIAIS_RPG[cmd];
    const alvoTag = mentioned ? `@${mentioned.split('@')[0]}` : (textoArg || 'todo o grupo');
    const mentions = mentioned ? [sender, mentioned] : [sender];
    await sock.sendMessage(from, {
      text: decorarNatal(tit, `✦ @${sender.split('@')[0]} *${verbo}* ${alvoTag}! ${escolher(KAOMOJIS)}`),
      mentions
    }, { quoted: msg });
    return true;
  }

  // 4. AÇÕES SOLO RPG (15)
  if (ACOES_SOLO_RPG[cmd]) {
    const [tit, acao] = ACOES_SOLO_RPG[cmd];
    const { db, f } = getFichaRPG(from, sender, pushName);
    f.fama = (f.fama || 0) + 1;
    saveDB('rpg_paris_v20', db);
    await sock.sendMessage(from, {
      text: decorarNatal(tit, `✦ *${pushName}* ${acao}\n◈ _Local atual:_ ${f.local}`)
    }, { quoted: msg });
    return true;
  }

  // 5. ECONOMIA / RPG / UTILIDADES / DIVERSÃO (75+)
  const { db, f } = getFichaRPG(from, sender, pushName);

  if (cmd === 'comprarcroissant') {
    f.croissants = (f.croissants || 0) + 1; saveDB('rpg_paris_v20', db);
    await sock.sendMessage(from, { text: decorarNatal('Padaria Dupain-Cheng 🥐', `✦ Você pegou um croissant quentinho!\n◈ Estoque na mochila: *${f.croissants} croissants*`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'comprarmacaron') {
    f.macarons = (f.macarons || 0) + 1; saveDB('rpg_paris_v20', db);
    await sock.sendMessage(from, { text: decorarNatal('Padaria Dupain-Cheng 🧁', `✦ Você garantiu um macaron delicioso!\n◈ Estoque na mochila: *${f.macarons} macarons*`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'fama' || cmd === 'reputacao' || cmd === 'diarioheroi') {
    await sock.sendMessage(from, {
      text: decorarNatal(
        `Diário de ${pushName}`,
        `✦ *Facção:* ${f.faccao}\n◈ *Fama em Paris:* ${f.fama} pts\n◈ *Energia:* ${f.energia}/100\n◈ *Local Atual:* ${f.local}\n◈ *Humor:* ${f.humor}\n◈ *Status:* ${f.status}\n◈ *Missões Concluídas:* ${f.missoesFeitas}`
      )
    }, { quoted: msg });
    return true;
  }
  if (cmd === 'medalhas' || cmd === 'conquistas') {
    const mList = (f.medalhas || []).map(x => `♛ ${x}`).join('\n');
    await sock.sendMessage(from, { text: decorarNatal('Suas Conquistas', mList) }, { quoted: msg });
    return true;
  }
  if (cmd === 'inventario') {
    await sock.sendMessage(from, {
      text: decorarNatal('Mochila de Paris 🎒', `🥐 *Croissants:* ${f.croissants}\n🧁 *Macarons:* ${f.macarons}\n🧪 *Poções de Energia:* ${f.pocoes}\n📍 *Local:* ${f.local}`)
    }, { quoted: msg });
    return true;
  }
  if (cmd === 'usarpocao' || cmd === 'descansar' || cmd === 'energia') {
    if (cmd === 'usarpocao' && f.pocoes > 0) f.pocoes -= 1;
    f.energia = 100; saveDB('rpg_paris_v20', db);
    await sock.sendMessage(from, { text: decorarNatal('Energia Restaurada ⚡', `✦ Energia atual de *${pushName}*: *${f.energia}/100*!`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'equipar') {
    const item = textoArg || 'Ioiô / Lira Mágica';
    f.status = `Equipado com ${item}`; saveDB('rpg_paris_v20', db);
    await sock.sendMessage(from, { text: decorarNatal('Item Equipado ✨', `✦ *${pushName}* equipou *${item}* para a cena!`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'missoesdiarias' || cmd === 'aceitarmissao') {
    const pool = [
      'Patrulhar o topo da Torre Eiffel e relatar sinais de Ultrakuma',
      'Entregar 2 macarons frescos para um aliado na Padaria Dupain-Cheng',
      'Investigar uma pista misteriosa deixada no Museu do Louvre',
      'Treinar sincronia com seu Kwami usando !treinarkwami',
      'Participar de uma cena na Ponte das Artes com outro portador'
    ];
    f.missaoAtiva = escolher(pool); saveDB('rpg_paris_v20', db);
    await sock.sendMessage(from, { text: decorarNatal('Missão de Paris 📜', `✦ *Objetivo:* ${f.missaoAtiva}\n› Quando terminar, use *!concluirmissao* para ganhar +15 Fama!`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'concluirmissao') {
    f.fama += 15; f.missoesFeitas += 1; f.missaoAtiva = null;
    if (f.missoesFeitas >= 3 && !f.medalhas.includes('Guardião Dedicado 🏆')) f.medalhas.push('Guardião Dedicado 🏆');
    saveDB('rpg_paris_v20', db);
    await sock.sendMessage(from, { text: decorarNatal('Missão Concluída! 🏆', `✦ Parabéns, *${pushName}*! Você ganhou *+15 Fama* (Total: ${f.fama})!`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'rankherois' || cmd === 'rankviloes' || cmd === 'placarfaccao') {
    const todos = Object.values(db[from] || {}).sort((a, b) => (b.fama || 0) - (a.fama || 0));
    const filt = cmd === 'rankherois' ? todos.filter(x => /Herói/i.test(x.faccao))
      : cmd === 'rankviloes' ? todos.filter(x => /Vilão/i.test(x.faccao)) : todos;
    const linhas = filt.slice(0, 10).map((x, i) => `${i + 1}º ✦ *${x.nome}* (${x.faccao}) — *${x.fama} fama*`).join('\n') || '◈ Ninguém pontuou ainda! Use *!patrulhar* ou *!aceitarmissao*.';
    await sock.sendMessage(from, { text: decorarNatal('Ranking RPG de Paris', linhas) }, { quoted: msg });
    return true;
  }
  if (cmd === 'entrarherois' || cmd === 'entrarviloes' || cmd === 'virarcivil') {
    f.faccao = cmd === 'entrarherois' ? 'Herói 🐞' : cmd === 'entrarviloes' ? 'Vilão 🦋' : 'Civil de Paris 🥐';
    saveDB('rpg_paris_v20', db);
    await sock.sendMessage(from, { text: decorarNatal('Facção Atualizada!', `✦ Agora *${pushName}* faz parte de: *${f.faccao}*!`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'mapa') {
    const lista = Object.entries(LOCAIS_PARIS_RPG).map(([k, [n]]) => `📍 *!${k}* — ${n}`).join('\n');
    await sock.sendMessage(from, { text: decorarNatal('Mapa Interativo de Paris 🗺️', `${lista}\n\n› Seu local atual: *${f.local}*`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'climaemparis') {
    const climas = ['Ensolarado com brisa leve no Sena ☀️ (21°C)', 'Pôr do sol rosado sobre a Torre Eiffel 🌅 (18°C)', 'Chuva fina poética em Paris 🌧️ (14°C)', 'Noite estrelada cristalina 🌙 (12°C)', 'Neve suave de inverno ❄️ (2°C)'];
    await sock.sendMessage(from, { text: decorarNatal('Clima no RPG · Paris', `✦ *Condição atual:* ${escolher(climas)}`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'horarioemparis') {
    const horaParis = new Date().toLocaleTimeString('pt-BR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit' });
    await sock.sendMessage(from, { text: decorarNatal('Horário Real de Paris 🗼', `✦ Agora em Paris são *${horaParis}*!`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'boletimparis') {
    const man = escolher([
      'Padaria Dupain-Cheng lançou macarons edição especial turquesa!',
      'Alerta preventivo: borboletas suspeitas avistadas perto do Louvre.',
      'Show acústico confirmado no Barco Liberty hoje à noite!',
      'Desfile da nova coleção de Paris movimenta o Grand Palais!'
    ]);
    await sock.sendMessage(from, { text: decorarNatal('Boletim Rápido de Paris 📰', `✦ ${man}`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'cardapiokwami') {
    await sock.sendMessage(from, {
      text: decorarNatal('Cardápio Oficial dos Kwamis 🍪', '🐞 Tikki: Macarons & Cookies\n🐈‍⬛ Plagg: Queijo Camembert\n🐍 Sass: Frutas Cítricas & Chá\n🦊 Trixx: Frutas Vermelhas\n🐢 Wayzz: Folhas Frescas & Chá Verde\n🐝 Pollen: Mel Puro\n🦋 Nooroo: Bolo de Lavanda\n🦚 Duusu: Frutas Tropicais\n\n› Use *!comidakwami* ou *!darmagicarron <tipo>*!')
    }, { quoted: msg });
    return true;
  }
  if (cmd === 'humor' || cmd === 'estado' || cmd === 'setstatusrpg' || cmd === 'verstatusrpg') {
    if (textoArg && cmd !== 'verstatusrpg') {
      if (cmd === 'humor') f.humor = textoArg.slice(0, 40);
      else f.status = textoArg.slice(0, 80);
      saveDB('rpg_paris_v20', db);
    }
    await sock.sendMessage(from, { text: decorarNatal('Status em Cena', `✦ *Humor:* ${f.humor}\n◈ *Status:* ${f.status}`) }, { quoted: msg });
    return true;
  }
  if (['relacionamento', 'pedirnamoro', 'aceitarnamoro', 'terminar', 'melhoramigo', 'rival'].includes(cmd)) {
    const alvoTag = mentioned ? `@${mentioned.split('@')[0]}` : (textoArg || null);
    if (cmd === 'relacionamento') {
      await sock.sendMessage(from, { text: decorarNatal('Laços de RPG 💞', `💘 *Par:* ${f.par || 'Solteiro(a)'}\n🤝 *Melhor Amigo(a):* ${f.melhorAmigo || 'Nenhum'}\n⚔️ *Rival:* ${f.rival || 'Nenhum'}`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'terminar') { f.par = null; saveDB('rpg_paris_v20', db); await sock.sendMessage(from, { text: decorarNatal('Fim de Ciclo 💔', `◈ *${pushName}* encerrou o relacionamento no RPG.`) }, { quoted: msg }); return true; }
    if (!alvoTag) { await sock.sendMessage(from, { text: decorarNatal('Laços de RPG', `◈ Marque alguém! Ex: *!${cmd} @membro*`) }, { quoted: msg }); return true; }
    if (cmd === 'pedirnamoro' || cmd === 'aceitarnamoro') f.par = alvoTag;
    if (cmd === 'melhoramigo') f.melhorAmigo = alvoTag;
    if (cmd === 'rival') f.rival = alvoTag;
    saveDB('rpg_paris_v20', db);
    await sock.sendMessage(from, { text: decorarNatal('Laço Atualizado 💞', `✦ *${pushName}* atualizou seu laço (*${cmd}*) com ${alvoTag}!`), mentions: mentioned ? [sender, mentioned] : undefined }, { quoted: msg });
    return true;
  }
  if (cmd === 'batalharpg' || cmd === 'treinarheroi') {
    const d20 = Math.floor(Math.random() * 20) + 1;
    f.fama += d20 >= 12 ? 8 : 3; saveDB('rpg_paris_v20', db);
    await sock.sendMessage(from, { text: decorarNatal('Ação de Combate ⚔️', `🎲 *Dado d20:* *${d20}*\n✦ ${d20 >= 15 ? 'ACERTO CRÍTICO ÉPICO!! (+8 fama)' : d20 >= 10 ? 'Golpe certeiro e estiloso! (+8 fama)' : 'Esquiva tensa, mas você aprendeu! (+3 fama)'}`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'abrirbau') {
    const premio = escolher(['+2 Macarons 🧁', '+2 Croissants 🥐', '+1 Poção de Energia 🧪', '+12 Fama em Paris 🏆', 'Ingrediente Secreto de Magicarron ✨']);
    f.fama += 10; f.macarons += 1; saveDB('rpg_paris_v20', db);
    await sock.sendMessage(from, { text: decorarNatal('Baú Misterioso Aberto 🎁', `✦ Você encontrou: *${premio}*!`) }, { quoted: msg });
    return true;
  }

  // Sorteios, Jogos Rápidos & Estética Unicode
  if (cmd === 'fonte') {
    const txt = textoArg || pushName;
    const out =
      `✦ *Bold Italic:* ${aplicarFonte(txt, 'boldItalic')}\n` +
      `✦ *Bold Script:* ${aplicarFonte(txt, 'boldScript')}\n` +
      `✦ *Script:* ${aplicarFonte(txt, 'script')}\n` +
      `✦ *Serif Bold:* ${aplicarFonte(txt, 'serifBold')}\n` +
      `✦ *Small Caps:* ${paraSmallCaps(txt)}`;
    await sock.sendMessage(from, { text: decorarNatal('Gerador de Fontes Bonitas ✨', out) }, { quoted: msg });
    return true;
  }
  if (cmd === 'kaomoji') {
    const todos = [
      ...KAOMOJIS, '(✿◠‿◠)', '(≧◡≦) ♡', '(づ｡◕‿‿◕｡)づ', 'ʕ•ᴥ•ʔ', '(ง •̀_•́)ง',
      '(¬‿¬)', '(ಥ﹏ಥ)', '(づ￣ ³￣)づ', 'ヾ(≧▽≦*)o', '(✯◡✯)'
    ];
    await sock.sendMessage(from, { text: decorarNatal('Kaomojis Prontos ✨', todos.join('   ')) }, { quoted: msg });
    return true;
  }
  if (cmd === 'divisoria') {
    const divs = [
      '୨ৎ 𓂃 ࣪˖ ִֶָ ✦ ━━ ∞ ━━ ✦ ִֶָ˖ ࣪ 𓂃 ୨ৎ',
      '╭─ ༄° ✦ ━━ ♪ ━━ ✦ °༄ ─╮',
      '⋆｡ﾟ☁︎｡⋆｡ ﾟ☾ ﾟ｡⋆ ━━━ ✦ ━━━ ⋆｡ﾟ☁︎｡⋆',
      '╰─ 𓂃 ࣪˖ ♡ ━━ ୨ৎ ━━ ♡ ˖ ࣪ 𓂃 ─╯',
      '✧･ﾟ: *✧･ﾟ:* ━━ 🦋 ━━ *:･ﾟ✧*:･ﾟ✧'
    ];
    await sock.sendMessage(from, { text: decorarNatal('Divisórias Estéticas', divs.join('\n\n')) }, { quoted: msg });
    return true;
  }
  if (cmd === 'shipreal' || cmd === 'compatibilidade') {
    const pct = Math.floor(Math.random() * 101);
    const bar = '💖'.repeat(Math.ceil(pct / 20)) + '🤍'.repeat(5 - Math.ceil(pct / 20));
    await sock.sendMessage(from, { text: decorarNatal('Compatibilidade 💘', `✦ *Casal/Dupla:* ${textoArg || `${pushName} + Mistério`}\n◈ *Sintonia:* *${pct}%* ${bar}`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'caraoucoroa') {
    await sock.sendMessage(from, { text: decorarNatal('Cara ou Coroa 🪙', `✦ Caiu: *${escolher(['CARA 👑', 'COROA 🦅'])}*!`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'numero') {
    const max = Math.max(2, parseInt(args[0], 10) || 100);
    await sock.sendMessage(from, { text: decorarNatal('Número Sorteado 🎲', `✦ Resultado (1 a ${max}): *${Math.floor(Math.random() * max) + 1}*`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'letra') {
    await sock.sendMessage(from, { text: decorarNatal('Letra Sorteada 🔤', `✦ Letra: *${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.floor(Math.random() * 26)]}*`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'cor') {
    const c = escolher(['Turquesa Viperion #48f5c7', 'Carmesim Ladybug #e11d48', 'Roxo Chrysalis #9333ea', 'Dourado Solar #f59e0b', 'Rosa Coquette #f472b6', 'Azul Paris #38bdf8']);
    await sock.sendMessage(from, { text: decorarNatal('Cor Sorteada 🎨', `✦ *${c}*`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'emoji') {
    await sock.sendMessage(from, { text: decorarNatal('Combo de Emojis', escolher(['🐍 🎸 ∞ ✨', '🐞 🗼 🌸 💫', '🦋 🔮 🖤 ⚡', '🥐 ☕ 🎶 🌙', '🦚 🪶 💙 ✧'])) }, { quoted: msg });
    return true;
  }

  // Fallback organizado para os demais comandos de sorteio/diversão da lista
  const POOLS = {
    sortearcena:   ['Encontro secreto sob a chuva na Ponte das Artes', 'Baile de máscaras invadido por um Ultrakuma', 'Treino noturno secreto no topo da Torre Eiffel', 'Descoberta de uma passagem escondida no Louvre', 'Show surpresa no Barco Liberty'],
    sortearpar:    ['Parceiros de Patrulha', 'Rivais que viram aliados', 'Identidades secretas frente a frente', 'Dupla de investigação'],
    sortearlocal:  Object.values(LOCAIS_PARIS_RPG).map(x => x[0]),
    sortearemocao: ['Coragem', 'Nostalgia', 'Mistério', 'Paixão', 'Determinação', 'Adrenalina', 'Serenidade'],
    verdade:       ['Qual personagem de Miraculous mais combina com você?', 'Qual foi a melhor cena de RPG que você já fez aqui?', 'Se tivesse um Miraculous real, qual escolheria sem pensar?', 'Quem do grupo você levaria para uma patrulha secreta?'],
    desafio:       ['Mande uma plaquinha de RPG em 2 minutos usando uma frase musical!', 'Use o comando !tweet criando uma fofoca engraçada do seu personagem!', 'Fale com seu Kwami elogiando ele agora!', 'Mude seu !setstatusrpg para algo misterioso por 1 hora!'],
    nuncafiz:      ['Eu nunca esqueci de destransformar antes da hora!', 'Eu nunca criei uma teoria maluca sobre a 6ª temporada!', 'Eu nunca ri no meio de uma cena séria de RPG!', 'Eu nunca mandei mensagem no grupo errado!'],
    quememais:     ['Quem é mais provável de ser akumatizado primeiro?', 'Quem é mais provável de descobrir a identidade de todo mundo?', 'Quem é mais provável de esquecer o lanche do Kwami?', 'Quem faz as plaquinhas mais épicas do grupo?'],
    frasealeatoria:['"A música sempre encontra a verdade que o silêncio esconde."', '"Cada segunda chance é um novo começo."', '"Mesmo na noite mais escura de Paris, uma faísca basta."'],
    motivar:       ['Você está mandando muito bem — dê um passo de cada vez! (๑•̀ㅂ•́)و✧', 'Confie na sua intuição e na sua criatividade hoje! ✨', 'Grandes histórias começam nos detalhes simples! 💫'],
    curiosidade:   ['A Torre Eiffel cresce até 15 cm no verão por causa da dilatação do ferro!', 'O nome Kwami mistura "quantum" com "kami" (espírito em japonês)!', 'Paris tem mais de 37 pontes cruzando o Rio Sena!'],
    charada:       ['O que passa por Paris sem sair do lugar? Resposta: O Rio Sena!', 'Tem dentes mas não morde? Resposta: O pente!', 'Quanto mais você tira, maior fica? Resposta: Um buraco!'],
    piada:         ['Por que o Plagg nunca perde o queijo? Porque ele sempre deixa um rastro... de cheiro! 🧀😂', 'O que a Ladybug disse para o relógio? "Sem tempo para akumas hoje!" 🐞'],
    roleta:        ['🎯 Jackpot! +20 Fama de RPG!', '🧁 Você ganhou 1 Macaron raro!', '🦋 Quase! Uma borboleta passou raspando!', '✨ Sorte dobrada na sua próxima cena!'],
    boladecristal: ['Com certeza sim! ✨', 'As estrelas de Paris dizem que sim! 🌙', 'Melhor tentar uma Segunda Chance antes... 🐍', 'Sinais apontam para uma surpresa incrível! 🔮', 'Talvez... depende da sua coragem! 💫'],
    sorte:         ['Sua sorte hoje está em 96% — dia de brilhar! ✨', 'Sorte em 82% — boas surpresas chegando! 🍀', 'Sorte em 100% — nível Talismã Mágico! 🐞'],
    azar:          ['Azar em 12% — quase zero, relaxa! 😌', 'Azar em 45% — cuidado com o Cataclismo alheio! 🐈‍⬛'],
    presentear:    ['🎁 Um buquê de flores luminosas', '🎁 Uma caixa de macarons da padaria Dupain-Cheng', '🎁 Uma palheta autografada do Luka', '🎁 Um broche brilhante de Paris'],
    sortearpoder:  ['Segunda Chance 🐍', 'Talismã Mágico 🐞', 'Cataclismo 🐈‍⬛', 'Miragem 🦊', 'Proteção 🐢', 'Veneno 🐝', 'Viagem 🐴', 'Toca do Tempo 🐰'],
    sortearkwami:  ['Tikki 🐞', 'Plagg 🐈‍⬛', 'Sass 🐍', 'Trixx 🦊', 'Wayzz 🐢', 'Pollen 🐝', 'Nooroo 🦋', 'Duusu 🦚', 'Fluff 🐰', 'Longg 🐉'],
    sortearvilao:  ['IllustrHater 🖌️', 'Climatiqueen ⛈️', 'Sublimation ⚡', 'Werepapas 🐺', 'The Ruler 📐', 'Revelator 📡', 'Vampigami 🦇', 'Yaksi Gozen ⚔️'],
    sorteartema:   ['Chuva Neon', 'Baile de Máscaras', 'Eclipse Lunar', 'Música Proibida', 'Relógio Quebrado', 'Espelhos de Cristal'],
    sortearcomida: ['Croissant Quentinho 🥐', 'Macaron de Framboesa 🧁', 'Queijo Camembert 🧀', 'Crêpe de Chocolate 🥞', 'Sorvete do André 🍨'],
    tagsecreta:    ['Agente Turquesa', 'Guardião da Noite', 'Eco de Paris', 'Sombra Dourada', 'Estrela da Yang House'],
    apelido:       ['Estrelinha de Paris', 'Mestre das Plaquinhas', 'Guardião VIP', 'Alma Musical', 'Lenda Ressonada'],
    meutime:       [`Sua facção atual é: *${f.faccao}* (use *!entrarherois*, *!entrarviloes* ou *!virarcivil* para trocar)`]
  };

  const respPool = POOLS[cmd] ? escolher(POOLS[cmd]) : `✦ Comando *!${cmd}* ativado com sucesso por *${pushName}*!`;
  await sock.sendMessage(from, {
    text: decorarNatal(`${cmd.toUpperCase()} · v20`, `✦ ${respPool}`)
  }, { quoted: msg });
  return true;
}

module.exports = {
  handleExpansaoV20,
  ALL_EXPANSAO_V20_COMMANDS,
  IA_CMDS_V20,
  LOCAIS_PARIS_RPG,
  ACOES_SOCIAIS_RPG,
  ACOES_SOLO_RPG,
  COMANDOS_UTIL_DIV
};
