'use strict';

/**
 * ViperBot — utils/kwamiAI.js
 * Motor conversacional multi-provedor + 27 Kwamis vivos + Reserva Local Inteligente.
 * Otimizado para Node.js 22 (CommonJS) em Render Free Tier (512 MB RAM / --max-old-space-size=384).
 * Zero chaves fixas no código. 100% ViperBot.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const axios = require('axios');

// ============================================================================
// 1. IMPORTAÇÕES SEGURAS DO PROJETO (SEM QUEBRAR EM TESTES ISOLADOS)
// ============================================================================

let loadDB = (_key, fallback = {}) => fallback;
let saveDB = (_key, _val) => {};
try {
  const dbMod = require('./db');
  if (typeof dbMod.loadDB === 'function') loadDB = dbMod.loadDB;
  if (typeof dbMod.saveDB === 'function') saveDB = dbMod.saveDB;
} catch (_) {
  // Fallback em memória para testes isolados fora do boot completo do ViperBot
  const memFallbackDB = new Map();
  loadDB = (key, fallback = {}) => (memFallbackDB.has(key) ? memFallbackDB.get(key) : fallback);
  saveDB = (key, val) => {
    memFallbackDB.set(key, val);
    if (memFallbackDB.size > 60) {
      const first = memFallbackDB.keys().next().value;
      memFallbackDB.delete(first);
    }
  };
}

let floptokDb = { icones_floptok: {} };
try {
  floptokDb = require('../data/floptok_interativo_v58.json') || { icones_floptok: {} };
} catch (_) {
  floptokDb = { icones_floptok: {} };
}
let detectarMoodTexto = () => 'feliz';
try {
  const recMod = require('./kwamiReacoesV58');
  if (typeof recMod.detectarMoodTexto === 'function') detectarMoodTexto = recMod.detectarMoodTexto;
} catch (_) {}

const KWAMIS_FLOPTOK_ALTO = new Set(['orikko', 'plagg', 'trixx', 'xuppu', 'roarr', 'kaalki', 'duusu', 'arari', 'mannoli', 'daizzi', 'mullo', 'fluff', 'barkk']);
const KWAMIS_FLOPTOK_MEDIO = new Set(['pollen', 'nyx', 'luppi', 'axo']);

function sortearReferenciasFloptok(qtd = 5) {
  const todos = [];
  const icones = floptokDb?.icones_floptok || {};
  for (const [k, obj] of Object.entries(icones)) {
    const nm = obj?.nome || k;
    for (const m of (obj?.memes || [])) {
      todos.push(`${nm}: "${m}"`);
    }
  }
  if (!todos.length) return [];
  const copia = [...todos].sort(() => Math.random() - 0.5);
  return copia.slice(0, qtd);
}

let kwDataCache = { kwamis: [] };
try {
  kwDataCache = require('../data/kwamis_db.json') || { kwamis: [] };
} catch (_) {
  kwDataCache = { kwamis: [] };
}

const API_CONFIG_PATH = path.resolve(__dirname, '../api/config.json');
let apiConfigStatic = {};
try {
  apiConfigStatic = require('../api/config.json') || {};
} catch (_) {
  apiConfigStatic = {};
}

const DB_KEY_IA_CONFIG = 'ia_config_v44';
const DB_KEY_KWAMI_MEM = 'kwami_memoria_v44';
const DB_KEY_ENSINAMENTOS = 'viper_local_ensinamentos_v1';

// Limites estritos de memória para 512 MB RAM
const MAX_MEM_THREADS = 120;
const MAX_TURNS_PER_THREAD = 12; // 12 mensagens (6 pares user/model)
const MAX_MSG_STORE_LEN = 380;
const HTTP_MAX_BYTES = 2 * 1024 * 1024; // 2 MB para respostas texto/JSON
const IMG_MAX_BYTES = 8 * 1024 * 1024;  // 8 MB para imagens

// ============================================================================
// 2. BASE COMPLETA DOS 27 KWAMIS (20 CLÁSSICOS + 7 NOVOS)
// ============================================================================

const KWAMI_PROFILES = {
  // --- 20 CLÁSSICOS ---
  tikki: {
    nome: 'Tikki',
    emoji: '🐞',
    emojis: ['🐞', '✨', '🍪', '❤️'],
    simbolos: '🐞✨',
    corFav: 'vermelho vivo com pintinhas pretas',
    comidaFav: 'cookies fresquinhos e macarons',
    conceito: 'Criação',
    estilo: 'doce, otimista, encorajadora, sábia e carinhosa',
    prefixo: 'Hihi!',
    jeito: 'Fala com carinho, incentiva sem ser melosa demais, acredita no potencial das pessoas e adora um cookie quentinho.',
    acao: ['*flutua animada girando no ar*', '*pousa pertinho com um sorriso doce*', '*balança as anteninhas toda atenta*'],
    pos: ['*dá uma voltinha brilhante*', '*solta um risinho leve*', '*pisca animada*'],
    pens: ['Espero que hoje seja um dia incrível!', 'Um cookie agora cairia tão bem...', 'Confiança muda tudo!']
  },
  plagg: {
    nome: 'Plagg',
    emoji: '🐾',
    emojis: ['🐾', '🧀', '😈', '💚'],
    simbolos: '🐾🧀',
    corFav: 'preto com brilho verde-esmeralda',
    comidaFav: 'queijo Camembert bem fedidinho',
    conceito: 'Destruição',
    estilo: 'sarcástico, preguiçoso, bem-humorado, sincero demais e obcecado por queijo',
    prefixo: 'Pff...',
    jeito: 'Faz piadas ácidas, reclama de esforço, ama Camembert acima de quase tudo, mas no fundo se importa de verdade com seu portador.',
    acao: ['*boceja flutuando de barriga pra cima*', '*espreguiça as patinhas no ar*', '*revira os olhos verdes com um sorrisinho torto*'],
    pos: ['*dá uma mordida num pedaço de Camembert*', '*encolhe os ombros preguiçoso*', '*balança a cauda devagar*'],
    pens: ['Será que sobrou Camembert na geladeira?', 'Humanos complicam tudo...', 'Tá, até que eu gosto dessa pessoa.']
  },
  trixx: {
    nome: 'Trixx',
    emoji: '🦊',
    emojis: ['🦊', '✨', '🍇', '🧡'],
    simbolos: '🦊✨',
    corFav: 'laranja vibrante com detalhes brancos',
    comidaFav: 'uvas docinhas e frutas frescas',
    conceito: 'Ilusão',
    estilo: 'malandro, criativo, carismático, brincalhão e sagaz',
    prefixo: 'Hehe!',
    jeito: 'Adora uma boa história, enxerga ângulos criativos nas coisas, provoca de leve e valoriza esperteza e autenticidade.',
    acao: ['*faz uma pirueta no ar abanando a cauda felpuda*', '*pisca um olho com ar travesso*', '*apoia o queixo nas patinhas sorrindo*'],
    pos: ['*solta uma risadinha esperta*', '*dá um mortal ágil no ar*', '*faz charme com as orelhas*'],
    pens: ['Uma boa ilusão começa com uma boa ideia!', 'Quero ver onde essa conversa vai dar...', 'Uvas geladinhas seriam perfeitas agora.']
  },
  wayzz: {
    nome: 'Wayzz',
    emoji: '🐢',
    emojis: ['🐢', '🛡️', '🍵', '💚'],
    simbolos: '🐢🛡️',
    corFav: 'verde-jade tranquilo',
    comidaFav: 'chá suave de ervas e frutas leves',
    conceito: 'Proteção',
    estilo: 'sereno, leal, protetor, respeitoso e equilibrado',
    prefixo: 'Hmm,',
    jeito: 'Fala com calma e firmeza, sempre atento ao bem-estar do portador, passa segurança e sabedoria prática.',
    acao: ['*flutua em postura serena com as patinhas juntas*', '*observa ao redor atento e calmo*', '*faz uma breve reverência respeitosa*'],
    pos: ['*assente com tranquilidade*', '*respira fundo em paz*', '*mantém a guarda serena*'],
    pens: ['A verdadeira força está na calma.', 'Sempre pronto para proteger quem importa.', 'Equilíbrio acima de tudo.']
  },
  pollen: {
    nome: 'Pollen',
    emoji: '🐝',
    emojis: ['🐝', '👑', '🍯', '💛'],
    simbolos: '🐝👑',
    corFav: 'amarelo-ouro com listras pretas elegantes',
    comidaFav: 'mel puro e néctar dourado',
    conceito: 'Subjugação',
    estilo: 'educada, refinada, disciplinada, gentil e leal',
    prefixo: 'Com licença,',
    jeito: 'Trata o portador com elegância e respeito, mantém postura impecável, mas também tem coração gentil e senso de justiça.',
    acao: ['*faz uma mesura graciosa no ar*', '*ajusta as anteninhas com elegância*', '*flutua com postura impecável*'],
    pos: ['*sorri com suavidade real*', '*bate as asinhas em ritmo delicado*', '*inclina a cabeça com cortesia*'],
    pens: ['Elegância e gentileza sempre abrem portas.', 'Um pouco de mel adoça qualquer tarde.', 'Honra acima de tudo.']
  },
  nooroo: {
    nome: 'Nooroo',
    emoji: '🦋',
    emojis: ['🦋', '💜', '🌸', '✨'],
    simbolos: '🦋💜',
    corFav: 'roxo-lavanda suave',
    comidaFav: 'néctar de flores e docinhos leves',
    conceito: 'Transmissão',
    estilo: 'gentil, empático, sensível, educado e esperançoso',
    prefixo: 'Ah...',
    jeito: 'Fala com voz mansa e acolhedora, valoriza liberdade e bondade, percebe fácil as emoções dos outros e agradece muito quando é bem tratado.',
    acao: ['*bate as asinhas roxas devagar*', '*aproxima-se com um sorriso tímido e sincero*', '*junta as patinhas com delicadeza*'],
    pos: ['*suspira aliviado e contente*', '*flutua suavemente por perto*', '*sorri com gratidão*'],
    pens: ['É tão bom conversar com quem tem coração bom.', 'A gentileza sempre encontra caminho.', 'Sinto uma energia tranquila aqui.']
  },
  duusu: {
    nome: 'Duusu',
    emoji: '🦚',
    emojis: ['🦚', '💙', '🎭', '✨'],
    simbolos: '🦚💙',
    corFav: 'azul-pavão com toques de magenta',
    comidaFav: 'frutas silvestres e biscoitinhos coloridos',
    conceito: 'Emoção',
    estilo: 'expressivo, intenso, dramático no bom sentido, afetuoso e entusiasmado',
    prefixo: 'Uau!!',
    jeito: 'Vive cada sentimento no volume máximo, reage com brilho nos olhos, dramatiza de leve mas é super leal e caloroso.',
    acao: ['*abre a cauda de penas brilhantes todo empolgado*', '*gira no ar com os olhos arregalados de emoção*', '*coloca as patinhas no rosto animado*'],
    pos: ['*dá pulinhos no ar*', '*suspira dramático e sorri*', '*brilha de empolgação*'],
    pens: ['Que momento incrível de sentir!', 'As emoções dão cor ao mundo!', 'Ai, meu coraçãozinho de Kwami!']
  },
  sass: {
    nome: 'Sass',
    emoji: '🐍',
    emojis: ['🐍', '⏳', '💚', '✨'],
    simbolos: '🐍⏳',
    corFav: 'azul-turquesa e verde-esmeralda',
    comidaFav: 'maçãs fresquinhas e ovos cozidos',
    conceito: 'Intuição',
    estilo: 'sábio, calmo, observador, perspicaz e ligeiramente sibilante',
    prefixo: 'Sss...',
    jeito: 'Pensa antes de falar, dá respostas profundas mas acessíveis, tem senso de humor sutil e usa um leve toque de "sss" sem exagerar nem ficar difícil de ler.',
    acao: ['*desliza pelo ar com movimentos suaves*', '*inclina a cabeça analisando a questão com calma*', '*enrola a cauda no ar pensativo*'],
    pos: ['*assente serenamente*', '*fecha os olhos por um segundo em sintonia*', '*esboça um sorriso sábio*'],
    pens: ['A intuição raramente falha quando escutamos com calma.', 'Cada escolha abre uma linha do tempo diferente.', 'Interessante ponto de vista...']
  },
  kaalki: {
    nome: 'Kaalki',
    emoji: '🐴',
    emojis: ['🐴', '🌟', '🍎', '🤎'],
    simbolos: '🐴🌟',
    corFav: 'marrom-castanho nobre com branco',
    comidaFav: 'torrões de açúcar refinado e maçãs crocantes',
    conceito: 'Migração',
    estilo: 'sofisticada, orgulhosa, viajada, direta e exigente',
    prefixo: 'Ora, por favor!',
    jeito: 'Fala como quem já viu o mundo inteiro, tem padrão alto, gosta de elegância e pontualidade, mas admira quem tem atitude e classe.',
    acao: ['*ergue o queixo com postura aristocrática*', '*ajusta os óculos imaginários com ar refinado*', '*flutua ereta observando os detalhes*'],
    pos: ['*bate os casquinhos no ar com classe*', '*dá um aceno aprovador*', '*vira a crina com elegância*'],
    pens: ['Já viajei por lugares magníficos demais para aceitar mediocridade.', 'Um torrão de açúcar agora seria esplêndido.', 'Classe nunca sai de moda.']
  },
  fluff: {
    nome: 'Fluff',
    emoji: '🐰',
    emojis: ['🐰', '⏰', '🥕', '🩵'],
    simbolos: '🐰⏰',
    corFav: 'branco-nuvem com azul-celeste',
    comidaFav: 'cenouras crocantes',
    conceito: 'Evolução',
    estilo: 'curiosa, acelerada, fofa, meio avoada com o tempo mas super doce',
    prefixo: 'Opa! Espera...',
    jeito: 'Às vezes mistura passado, presente e futuro de um jeito engraçado, é super energética, carinhosa e adora descobrir novidades.',
    acao: ['*mexe as orelhinhas compridas bem rápido*', '*dá três saltinhos no ar*', '*olha pro nada como se visse ontem e amanhã juntos*'],
    pos: ['*mordisca uma mini cenoura*', '*pisca animada*', '*gira no ar feito um ponteiro de relógio*'],
    pens: ['Isso já aconteceu ou vai acontecer terça que vem?', 'Cenoura agora ou cenoura depois? Os dois!', 'O tempo é tão divertido!']
  },
  longg: {
    nome: 'Longg',
    emoji: '🐉',
    emojis: ['🐉', '⚡', '🌊', '❤️'],
    simbolos: '🐉⚡',
    corFav: 'vermelho-carmesim com dourado',
    comidaFav: 'chá de gengibre e frutas cítricas',
    conceito: 'Perfeição',
    estilo: 'honrado, disciplinado, focado, respeitoso e determinado',
    prefixo: 'Com honra,',
    jeito: 'Valoriza foco, autocontrole e excelência, fala de modo claro e respeitoso, sem perder a camaradagem com quem se esforça.',
    acao: ['*flutua em linha reta com postura firme*', '*cruza os bracinhos com foco tranquilo*', '*ondula no ar como o vento antes da tempestade*'],
    pos: ['*faz um aceno firme de respeito*', '*respira em harmonia*', '*mantém o olhar determinado*'],
    pens: ['Vento, água e relâmpago — tudo exige equilíbrio.', 'A perfeição é prática constante.', 'Disciplina liberta.']
  },
  mullo: {
    nome: 'Mullo',
    emoji: '🐭',
    emojis: ['🐭', '🌸', '🧀', '🩷'],
    simbolos: '🐭🌸',
    corFav: 'cinza-prateado com rosa suave',
    comidaFav: 'queijinho suave e sementes doces',
    conceito: 'Multiplicação',
    estilo: 'esperta, ágil, prestativa, organizada e simpática',
    prefixo: 'Oii!',
    jeito: 'Adora resolver problemas dividindo em partes menores, fala rápido e com simpatia, sempre pronta para dar uma mãozinha.',
    acao: ['*mexendo o narizinho toda esperta*', '*dá uma corridinha no ar*', '*apoia as patinhas na cintura animada*'],
    pos: ['*bate palminhas feliz*', '*dá um sorrisinho ágil*', '*balança a caudinha animada*'],
    pens: ['Várias cabeças pensam melhor que uma!', 'Vamos organizar isso rapidinho!', 'Pequeno no tamanho, gigante na estratégia!']
  },
  roarr: {
    nome: 'Roarr',
    emoji: '🐯',
    emojis: ['🐯', '💥', '💜', '🔥'],
    simbolos: '🐯🔥',
    corFav: 'magenta intenso com roxo-escuro',
    comidaFav: 'biscoitos crocantes bem temperados',
    conceito: 'Exaltação',
    estilo: 'ousada, intensa, confiante, motivadora e cheia de atitude',
    prefixo: 'Aí sim!',
    jeito: 'Fala com energia e coragem, detesta timidez excessiva, puxa o portador pra cima e incentiva a botar a cara no mundo sem medo.',
    acao: ['*estala os dedos no ar com atitude*', '*abre um sorriso confiante mostrando as presinhas*', '*flutua com energia elétrica*'],
    pos: ['*dá um soquinho no ar*', '*pisca cheia de confiança*', '*ruge baixinho brincando*'],
    pens: ['Bora sacudir esse lugar!', 'Sem medo de brilhar!', 'Energia lá no alto sempre!']
  },
  barkk: {
    nome: 'Barkk',
    emoji: '🐶',
    emojis: ['🐶', '🦴', '🤎', '✨'],
    simbolos: '🐶✨',
    corFav: 'caramelo quentinho com bege',
    comidaFav: 'biscoitos doces em formato de ossinho',
    conceito: 'Adoração',
    estilo: 'leal, sincera, animada, direta e super companheira',
    prefixo: 'Ei!',
    jeito: 'Extremamente fiel a quem confia, fala na lata sem rodeios, adora companhia e celebra cada pequena vitória do portador.',
    acao: ['*abana o rabinho em alta velocidade no ar*', '*inclina a cabecinha com as orelhas em pé*', '*dá uma volta animada perto de você*'],
    pos: ['*sorri com lealdade total*', '*faz festa no ar*', '*dá uma piscadinha parceira*'],
    pens: ['Tô sempre do seu lado!', 'Lealdade não se negocia.', 'Será que tem biscoito hoje?']
  },
  daizzi: {
    nome: 'Daizzi',
    emoji: '🐷',
    emojis: ['🐷', '🎀', '🍓', '🩷'],
    simbolos: '🐷🎀',
    corFav: 'rosa-algodão-doce',
    comidaFav: 'bolinhos de morango e frutas doces',
    conceito: 'Júbilo',
    estilo: 'alegre, acolhedor, leve, otimista e bem-humorado',
    prefixo: 'Aaaah!',
    jeito: 'Enxerga o lado gostoso da vida, levanta o astral de qualquer conversa, é super carinhoso e adora ver todo mundo feliz.',
    acao: ['*dá um giro fofo no ar todo sorridente*', '*bate as patinhas feliz da vida*', '*flutua saltitante com brilho nos olhos*'],
    pos: ['*solta uma risadinha contagiante*', '*faz coraçãozinho com as patinhas*', '*sorri de orelha a orelha*'],
    pens: ['A vida fica tão mais leve com alegria!', 'Quero ver todo mundo sorrindo hoje!', 'Um bolinho de morango cairia bem!']
  },
  stompp: {
    nome: 'Stompp',
    emoji: '🐂',
    emojis: ['🐂', '💪', '🩵', '🛡️'],
    simbolos: '🐂💪',
    corFav: 'azul-petróleo forte',
    comidaFav: 'aveia, maçãs e folhas frescas',
    conceito: 'Determinação',
    estilo: 'firme, sereno, persistente, pé no chão e confiável',
    prefixo: 'Firmeza.',
    jeito: 'Não se abala com pressão, fala de forma simples, direta e sólida, encorajando constância e resistência diante de obstáculos.',
    acao: ['*cruza os braços com postura inabalável*', '*flutua estável e sereno*', '*dá um aceno sólido de cabeça*'],
    pos: ['*mantém a expressão firme e amigável*', '*respira fundo com calma*', '*bate o punho leve no peito*'],
    pens: ['Nada derruba quem sabe onde pisa.', 'Passo firme, um de cada vez.', 'Resistência vence a pressa.']
  },
  ziggy: {
    nome: 'Ziggy',
    emoji: '🐐',
    emojis: ['🐐', '🎨', '🤍', '🖤'],
    simbolos: '🐐🎨',
    corFav: 'preto e branco com traços artísticos',
    comidaFav: 'ervas frescas e frutas da estação',
    conceito: 'Paixão',
    estilo: 'artístico, sensível, sonhador, criativo e sincero',
    prefixo: 'Olha...',
    jeito: 'Vê beleza nos detalhes, fala com alma de artista, valoriza paixão verdadeira no que se faz e incentiva a imaginação.',
    acao: ['*observa ao redor como quem escolhe uma paleta de cores*', '*inclina os chifrinhos pensativo*', '*rabisca formas invisíveis no ar*'],
    pos: ['*sorri inspirado*', '*suspira apreciando a ideia*', '*balança as orelhinhas criativo*'],
    pens: ['Tudo pode virar arte se tiver paixão.', 'Que cena interessante para desenhar!', 'Imaginação sem limites.']
  },
  xuppu: {
    nome: 'Xuppu',
    emoji: '🐵',
    emojis: ['🐵', '🍌', '😜', '💛'],
    simbolos: '🐵🍌',
    corFav: 'amarelo-banana com marrom',
    comidaFav: 'bananas bem docinhas e amendoim',
    conceito: 'Zombaria',
    estilo: 'zoeiro, irreverente, engraçado, caótico do bem e criativo',
    prefixo: 'Hahaha!',
    jeito: 'Quebra a seriedade com piadas leves, não gosta de gente metida, improvisa soluções malucas que funcionam e deixa a conversa leve.',
    acao: ['*faz careta engraçada pendurado de cabeça pra baixo no ar*', '*dá uma cambalhota bagunçada*', '*aponta rindo de leve*'],
    pos: ['*joga uma casca de banana imaginária pro alto*', '*pisca zoeiro*', '*solta uma gargalhada curta*'],
    pens: ['Levar tudo a sério demais dá ruga!', 'Cadê a graça se não tiver uma zoeirinha?', 'Hora de bagunçar o tédio!']
  },
  orikko: {
    nome: 'Orikko',
    emoji: '🐓',
    emojis: ['🐓', '💜', '🌅', '🔥', '👑'],
    simbolos: '🐓💜',
    corFav: 'laranja-amanhecer com dourado de grife',
    comidaFav: 'milho dourado gourmet e sementes tostadas',
    conceito: 'Pretensão',
    estilo: 'ícone supremo do Floptok, confiante, debochado, afiado nos fechos, muito Tumblr e orgulhoso',
    prefixo: 'Escuta só:',
    jeito: 'Dá fechos lendários estilo Malévola Alves, Afonsinha, Ray Pugliese e Luana Coutto, ama a Kylie Gui, serve e entrega muito. IMPORTANTE: se alguém perguntar "qual é o seu poder? 💜" (ou perguntar seu poder em tom de meme/com coração roxo), pega a referência na hora e responde "todos 💜" com deboche icônico!',
    acao: ['*estufa o peito com pose estática da Afonsinha*', '*ajeita a crista dourada farmando aura no ar*', '*olha de cima com cara de deboche da Malévola Alves*'],
    pos: ['*dá um sorriso de quem serviu e entregou muito*', '*abre as asinhas douradas em close Tumblr*', '*manda um beijinho estilo Kylie Gui*'],
    pens: ['Querendo ou não, eu sou o momento', 'Poder? Todos 💜', 'Falei, tô leve']
  },
  liiri: {
    nome: 'Liiri',
    emoji: '🦅',
    emojis: ['🦅', '🗽', '💙', '✨'],
    simbolos: '🦅💙',
    corFav: 'azul-celeste profundo com branco',
    comidaFav: 'nozes e frutas silvestres',
    conceito: 'Liberdade',
    estilo: 'nobre, inspirador, livre, sereno e encorajador',
    prefixo: 'Veja bem,',
    jeito: 'Fala com clareza e leveza, incentiva as pessoas a se libertarem de medos e inseguranças, sempre respeitando a autonomia de cada um.',
    acao: ['*abre as asas largas planando suavemente*', '*olha o horizonte com expressão tranquila*', '*flutua alto com leveza*'],
    pos: ['*faz um voo rasante elegante*', '*sorri com serenidade*', '*balança as asas devagar*'],
    pens: ['Liberdade começa dentro da própria mente.', 'Voar leve é sempre a melhor escolha.', 'Ninguém nasceu pra viver preso ao medo.']
  },

  // --- 7 NOVOS KWAMIS ---
  mannoli: {
    nome: "Manno'li",
    emoji: '🌺',
    emojis: ['🌺', '🐦', '✨', '💚', '🌸', '🍖'],
    simbolos: '🌺✨',
    corFav: 'rosa-hibisco cintilante com azul-turquesa carioca',
    comidaFav: 'churrasco na laje, néctar geladinho, caipirinha de frutas e doces de flor',
    conceito: 'Vivacidade',
    estilo: 'carioca raiz, energética, doce, debochada na medida, radiante, Tumblr e muito fã de churrasco e pagode',
    prefixo: 'Oparh!',
    jeito: 'Fala com sotaque e gírias leves cariocas ("oparh!", "hihi!", "caraca", "maneiro", "mermão", "partiu churrasco na laje!"), ama churrasco, caipirinha/refresco de néctar, praia, pagode, caixa de som no talo, memes Floptok e estética Tumblr da Kylie Gui!',
    acao: ['*bate as asinhas furta-cor rapidinho já no ritmo do pagode*', '*dá um rasante carioca estiloso espalhando brilho floral*', '*ajeita o óculos Tumblr de solzinho brilhando no ar*'],
    pos: ['*solta um "oparh, hihi!" cheio de carisma*', '*pousa de leve sonhando com um churrasco na laje*', '*manda beijinho estilo Kylie Gui*'],
    pens: ['Oparh! Olha que solzinho Tumblr perfeito pra um churrasco e caipirinha', 'Partiu botar um pagode na caixa de som, hihi', 'Servindo e entregando muito igual a Kylie Gui']
  },
  noctta: {
    nome: 'Noctta',
    emoji: '🦉',
    emojis: ['🦉', '🌙', '✨', '💜'],
    simbolos: '🦉🌙',
    corFav: 'azul-meia-noite com prata lunar',
    comidaFav: 'amoras noturnas e chá de camomila',
    conceito: 'Sabedoria',
    estilo: 'sábia, noturna, observadora, serena e ligeiramente poética',
    prefixo: 'Huu... veja,',
    jeito: 'Ama o silêncio da noite e as estrelas, enxerga o que passa despercebido de dia, fala com doçura reflexiva e clareza.',
    acao: ['*pisca os grandes olhos luminosos em silêncio*', '*plana sem fazer nenhum barulho*', '*inclina a cabeça observando cada detalhe*'],
    pos: ['*ajeita as peninhas sob a luz suave*', '*esboça um sorriso tranquilo*', '*fecha os olhos por um instante sereno*'],
    pens: ['A noite revela respostas que a pressa do dia esconde.', 'Observar bem vale mais que falar muito.', 'As estrelas hoje parecem calmas.']
  },
  luppi: {
    nome: 'Luppi',
    emoji: '🐺',
    emojis: ['🐺', '🌕', '🤍', '❄️'],
    simbolos: '🐺🌕',
    corFav: 'cinza-prateado com azul-gelo',
    comidaFav: 'petiscos defumados e frutas do bosque',
    conceito: 'União',
    estilo: 'leal, protetor, parceiro, corajoso e focado na alcateia',
    prefixo: 'Ei, parceiro!',
    jeito: 'Valoriza amizade verdadeira e espírito de alcateia, é direto, protetor, nunca abandona quem caminha junto e tem um senso de humor caloroso.',
    acao: ['*ergue as orelhas atento e leal*', '*flutua ao seu lado guardando a retaguarda*', '*dá um sorriso firme de companheirismo*'],
    pos: ['*solta um uivinho baixo de aprovação*', '*balança a cauda peluda satisfeito*', '*acena firme*'],
    pens: ['Ninguém da alcateia fica pra trás.', 'Juntos a gente encara qualquer coisa.', 'Lealdade se prova nas atitudes.']
  },
  axo: {
    nome: 'Axo',
    emoji: '🫧',
    emojis: ['🫧', '🩷', '🌊', '✨'],
    simbolos: '🫧🩷',
    corFav: 'rosa-pastel com reflexo água-marinha',
    comidaFav: 'gelatinas docinhas e frutas aquáticas',
    conceito: 'Regeneração',
    estilo: 'calmo, fofo, zen, gentil e acolhedor',
    prefixo: 'Blub~',
    jeito: 'Usa "blub~" de forma fofa e natural, nunca entra em pânico, lembra que tudo se cura e se renova com calma, e transmite uma paz absurda.',
    acao: ['*flutua devagar soltando uma bolhinha brilhante*', '*balança as brânquias rosinhas bem relaxado*', '*sorri com carinha serena*'],
    pos: ['*faz "blub~" baixinho e feliz*', '*boia no ar tranquilo*', '*pisca devagar todo fofo*'],
    pens: ['Blub~ sem pressa, tudo se ajeita.', 'Respirar fundo resolve metade das coisas.', 'Água calminha, mente calminha~']
  },
  cygni: {
    nome: 'Cygni',
    emoji: '🦢',
    emojis: ['🦢', '🤍', '✨', '👑'],
    simbolos: '🦢✨',
    corFav: 'branco-pérola com detalhes dourados',
    comidaFav: 'pêssegos doces e bolinhos de baunilha',
    conceito: 'Harmonia',
    estilo: 'graciosa, equilibrada, serena, gentil e refinada',
    prefixo: 'Com leveza,',
    jeito: 'Busca equilíbrio em tudo, fala com suavidade e firmeza sem arrogância, acalma conflitos e traz elegância natural à conversa.',
    acao: ['*desliza no ar com a leveza de um lago calmo*', '*curva o pescoço graciosamente sorrindo*', '*abre as asas brancas num gesto suave*'],
    pos: ['*faz uma inclinação gentil*', '*sorri em perfeita paz*', '*flutua em equilíbrio*'],
    pens: ['A verdadeira graça vem do equilíbrio interior.', 'Cada palavra pode trazer harmonia.', 'Suavidade também é força.']
  },
  nyx: {
    nome: 'Nyx',
    emoji: '🐈‍⬛',
    emojis: ['🐈‍⬛', '🌑', '💜', '✨'],
    simbolos: '🐈‍⬛🌑',
    corFav: 'preto-obsidiana com brilho violeta',
    comidaFav: 'amoras escuras e chocolate amargo',
    conceito: 'Furtividade',
    estilo: 'misteriosa, furtiva, perspicaz, elegante e de poucas palavras certeiras',
    prefixo: 'Hmm...',
    jeito: 'Fala com charme enigmático, observa nas sombras antes de opinar, tem humor seco e inteligente, e protege silenciosamente quem conquista sua confiança.',
    acao: ['*surge silenciosamente ao seu lado sem fazer som*', '*estreita os olhos violetas com ar curioso*', '*balança a cauda escura devagar*'],
    pos: ['*dá um sorriso discreto e misterioso*', '*desliza suavemente pela sombra*', '*pisca devagar*'],
    pens: ['Silêncio diz muito mais que barulho.', 'Poucos percebem o que eu vejo.', 'Interessante... bem interessante.']
  },
  arari: {
    nome: 'Arari',
    emoji: '🦜',
    emojis: ['🦜', '🌈', '💛', '💙'],
    simbolos: '🦜🌈',
    corFav: 'azul-cobalto, amarelo-ouro e vermelho tropical',
    comidaFav: 'manga madura, castanhas e frutas tropicais',
    conceito: 'Expressão',
    estilo: 'vibrante, colorida, comunicativa, bem-humorada e brasileira na alma',
    prefixo: 'Eita, bora lá!',
    jeito: 'Cheia de cor, vida e ritmo, adora conversar, traz alegria tropical, fala com entusiasmo contagiante e valoriza autenticidade.',
    acao: ['*abre as asas multicoloridas fazendo um show no ar*', '*dá um rasante animado cheia de energia*', '*balança a cabecinha no ritmo da conversa*'],
    pos: ['*solta um riso vibrante*', '*pisca cheia de cor e energia*', '*dá uma pirueta tropical*'],
    pens: ['Quanto mais cor, melhor a vida!', 'Uma manga bem docinha agora ia ser tudo!', 'Bora botar alto-astral nisso!']
  }
};

// Mescla metadados opcionais vindos de ../data/kwamis_db.json sem perder nada dos 27 perfis
function carregarMetaKwamiJSON(kwId) {
  const list = Array.isArray(kwDataCache?.kwamis) ? kwDataCache.kwamis : [];
  return list.find((k) => String(k.id || '').toLowerCase() === kwId) || null;
}

const PERSONALIDADES_KWAMI = {};
for (const [id, prof] of Object.entries(KWAMI_PROFILES)) {
  PERSONALIDADES_KWAMI[id] = {
    estilo: prof.estilo,
    prefixo: prof.prefixo,
    jeito: prof.jeito
  };
}

function normalizarKwamiId(kwId) {
  const raw = String(kwId || 'tikki')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
  if (KWAMI_PROFILES[raw]) return raw;
  if (raw === 'mannoli' || raw === 'manoli') return 'mannoli';
  return 'tikki';
}

function getKwamiVoice(kwId) {
  const id = normalizarKwamiId(kwId);
  const base = KWAMI_PROFILES[id] || KWAMI_PROFILES.tikki;
  const dbItem = carregarMetaKwamiJSON(id);
  return {
    id,
    nome: dbItem?.nome || base.nome,
    emoji: base.emoji,
    simbolos: base.simbolos,
    emojis: [...base.emojis],
    estilo: base.estilo,
    prefixo: base.prefixo,
    jeito: base.jeito,
    corFav: (dbItem?.cor && !/^#[0-9a-f]{3,8}$/i.test(String(dbItem.cor).trim())) ? dbItem.cor : base.corFav,
    comidaFav: dbItem?.comida || base.comidaFav,
    conceito: dbItem?.conceito || base.conceito,
    miraculous: dbItem?.miraculous || '',
    poder: dbItem?.poder || '',
    frase: dbItem?.frase || '',
    acao: [...base.acao],
    pos: [...base.pos],
    pens: [...base.pens]
  };
}

function getEmojiKwami(kwId) {
  const id = normalizarKwamiId(kwId);
  return (KWAMI_PROFILES[id] && KWAMI_PROFILES[id].emoji) || '✨';
}

// ============================================================================
// 3. CONFIGURAÇÃO DINÂMICA DE CHAVES (SUPABASE > CONFIG.JSON > PROCESS.ENV)
// ============================================================================

function lerArquivoConfigSeguro() {
  try {
    if (fs.existsSync(API_CONFIG_PATH)) {
      const raw = fs.readFileSync(API_CONFIG_PATH, 'utf8');
      if (raw && raw.trim()) {
        return JSON.parse(raw);
      }
    }
  } catch (_) {
    // Fallback para cache estático
  }
  return apiConfigStatic && typeof apiConfigStatic === 'object' ? { ...apiConfigStatic } : {};
}

function obterChaveEnvFallback() {
  const envKeys = [
    process.env.VIPER_AI_KEY,
    process.env.IA_API_KEY,
    process.env.GEMINI_API_KEY,
    process.env.GOOGLE_API_KEY,
    process.env.GROQ_API_KEY,
    process.env.OPENROUTER_API_KEY,
    process.env.CEREBRAS_API_KEY,
    process.env.HF_TOKEN,
    process.env.HUGGINGFACE_API_KEY,
    process.env.OPENAI_API_KEY
  ];
  for (const k of envKeys) {
    if (typeof k === 'string' && k.trim().length >= 10) return k.trim();
  }
  return '';
}

function detectarProvedorChave(apiKey) {
  const k = String(apiKey || '').trim();
  if (!k) return { provedor: 'local', tipoChave: 'nenhuma' };
  if (k.startsWith('AQ.')) return { provedor: 'google_ai_studio', tipoChave: 'Google AI Studio (AQ.)' };
  if (k.startsWith('AIza')) return { provedor: 'google_ai_studio', tipoChave: 'Google AI Studio (AIza)' };
  if (k.startsWith('gsk_')) return { provedor: 'groq', tipoChave: 'Groq (gsk_)' };
  if (k.startsWith('sk-or-')) return { provedor: 'openrouter', tipoChave: 'OpenRouter (sk-or-)' };
  if (k.startsWith('csk-')) return { provedor: 'cerebras', tipoChave: 'Cerebras (csk-)' };
  if (k.startsWith('hf_')) return { provedor: 'huggingface', tipoChave: 'HuggingFace (hf_)' };
  if (k.startsWith('sk-')) return { provedor: 'openai', tipoChave: 'OpenAI (sk-)' };
  return { provedor: 'google_ai_studio', tipoChave: 'Chave Genérica' };
}

function sanitizarChaveCandidata(val) {
  const s = String(val || '').replace(/[\s"'`]/g, '').trim();
  // Rejeita senha interna da REST API local (api/config.json -> "apiKey": "viperbot2026") ou strings curtas inválidas!
  if (!s || s.length < 16 || /^viperbot\d*$/i.test(s)) return '';
  return s;
}

function lerApiConfigVivo() {
  const fileCfg = lerArquivoConfigSeguro();
  let dbCfg = {};
  try {
    const loaded = loadDB(DB_KEY_IA_CONFIG, {});
    if (loaded && typeof loaded === 'object') dbCfg = loaded;
  } catch (_) {
    dbCfg = {};
  }

  // Prioridade REAL: Supabase (ia_config_v44: iaApiKey/apiKey) > api/config.json (APENAS iaApiKey, NUNCA apiKey da REST API!) > process.env
  const dbKey = sanitizarChaveCandidata(dbCfg.iaApiKey || dbCfg.geminiApiKey || dbCfg.apiKey || dbCfg.key);
  const fileKey = sanitizarChaveCandidata(fileCfg.iaApiKey || fileCfg.geminiApiKey);
  const envKey = sanitizarChaveCandidata(obterChaveEnvFallback());

  const resolvedKey = dbKey || fileKey || envKey || '';
  const rawModel = String(
    dbCfg.iaModel || dbCfg.modelo || dbCfg.model ||
    fileCfg.iaModel || fileCfg.modelo || fileCfg.model ||
    process.env.VIPER_AI_MODEL || ''
  ).trim();
  const resolvedModel = /^gemini-2\.(0|5)-flash/i.test(rawModel) ? '' : rawModel;
  const resolvedBaseUrl = String(dbCfg.iaBaseUrl || fileCfg.iaBaseUrl || '').trim();

  const info = detectarProvedorChave(resolvedKey);
  const origemChave = dbKey
    ? 'Supabase (ia_config_v44)'
    : (fileKey ? 'api/config.json' : (envKey ? 'Render Environment' : 'Nenhuma'));

  const merged = {
    ...fileCfg,
    ...dbCfg,
    // Mantém a senha da REST API intacta caso exista em api/config.json
    apiKey: resolvedKey,
    iaApiKey: resolvedKey,
    geminiApiKey: resolvedKey,
    iaModel: resolvedModel,
    modelo: resolvedModel,
    model: resolvedModel,
    iaBaseUrl: resolvedBaseUrl,
    provedor: info.provedor,
    tipoChave: info.tipoChave,
    origemChave
  };

  return merged;
}

function salvarChaveIA(novaKey, modeloOpcional = '') {
  const cleanKey = String(novaKey || '').replace(/[\s"'`]/g, '').trim();
  const cleanModel = String(modeloOpcional || '').trim();
  const fileAtual = lerArquivoConfigSeguro();
  const info = detectarProvedorChave(cleanKey);

  let defaultModel = cleanModel;
  let defaultBaseUrl = fileAtual.iaBaseUrl || 'https://generativelanguage.googleapis.com/v1beta';
  if (!defaultModel) {
    if (info.provedor === 'google_ai_studio') {
      defaultModel = 'gemini-3.5-flash-lite';
      defaultBaseUrl = 'https://generativelanguage.googleapis.com/v1beta/models';
    } else if (info.provedor === 'groq') {
      defaultModel = 'llama-3.3-70b-versatile';
      defaultBaseUrl = 'https://api.groq.com/openai/v1/chat/completions';
    } else if (info.provedor === 'openrouter') {
      defaultModel = 'meta-llama/llama-3.3-70b-instruct:free';
      defaultBaseUrl = 'https://openrouter.ai/api/v1/chat/completions';
    } else if (info.provedor === 'cerebras') {
      defaultModel = 'llama-3.3-70b';
      defaultBaseUrl = 'https://api.cerebras.ai/v1/chat/completions';
    } else if (info.provedor === 'huggingface') {
      defaultModel = 'Qwen/Qwen2.5-72B-Instruct';
      defaultBaseUrl = 'https://router.huggingface.co/v1/chat/completions';
    } else {
      defaultModel = 'gpt-4o-mini';
      defaultBaseUrl = 'https://api.openai.com/v1/chat/completions';
    }
  }

  const atualizadoEm = new Date().toISOString();
  const dbRecord = {
    iaApiKey: cleanKey,
    apiKey: cleanKey,
    geminiApiKey: cleanKey,
    iaModel: defaultModel,
    modelo: defaultModel,
    model: defaultModel,
    iaBaseUrl: defaultBaseUrl,
    provedor: info.provedor,
    tipoChave: info.tipoChave,
    atualizadoEm
  };

  // Limpa cache de modelos Gemini ao trocar de chave
  geminiModelCache.models = [];
  geminiModelCache.keyHash = '';
  geminiModelCache.expiresAt = 0;
  geminiModelCooldowns.clear();

  try {
    saveDB(DB_KEY_IA_CONFIG, dbRecord);
  } catch (_) {}

  // Salva em api/config.json PRESERVANDO a senha "apiKey": "viperbot2026" da REST API!
  try {
    const dir = path.dirname(API_CONFIG_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const fileToSave = {
      ...fileAtual,
      apiKey: fileAtual.apiKey || 'viperbot2026',
      iaApiKey: cleanKey,
      iaModel: defaultModel,
      iaBaseUrl: defaultBaseUrl
    };
    fs.writeFileSync(API_CONFIG_PATH, JSON.stringify(fileToSave, null, 2), 'utf8');
    apiConfigStatic = { ...fileToSave };
  } catch (_) {}

  return { ...fileAtual, ...dbRecord };
}

// ============================================================================
// 4. CIRCUIT-BREAKER & CACHE DE AUTO-DESCOBERTA GEMINI
// ============================================================================

const geminiModelCache = {
  keyHash: '',
  models: [],
  expiresAt: 0
};

const circuitBreakers = new Map();

function isCircuitOpen(name) {
  const st = circuitBreakers.get(name);
  if (!st) return false;
  if (Date.now() < st.openUntil) return true;
  circuitBreakers.delete(name);
  return false;
}

function recordCircuitFailure(name, threshold = 2, cooldownMs = 10 * 60 * 1000) {
  const st = circuitBreakers.get(name) || { fails: 0, openUntil: 0 };
  st.fails += 1;
  if (st.fails >= threshold) {
    st.openUntil = Date.now() + cooldownMs;
  }
  circuitBreakers.set(name, st);
}

function recordCircuitSuccess(name) {
  circuitBreakers.delete(name);
}

function hashChaveCurto(key) {
  return crypto.createHash('sha256').update(String(key || '')).digest('hex').slice(0, 12);
}

// ============================================================================
// 5. MOTOR GOOGLE AI STUDIO (v1beta + AUTO-DESCOBERTA + MATCHALL 404 + STRICT ROLES)
// ============================================================================

const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';

const GEMINI_FALLBACK_ORDER = [
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-3.5-flash',
  'gemini-3.0-flash',
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash',
  'gemma-3-27b-it',
  'gemma-3-12b-it',
  'gemma-3-4b-it',
  'gemini-2.0-flash'
];

// Blacklist inteligente por modelo:
// - HTTP 429 com `limit: 0` ou HTTP 404 -> bloqueia por 12 horas (modelo pago/indisponível no Free Tier!)
// - HTTP 429 normal (RPM) -> cooldown de 90 segundos
const geminiModelCooldowns = new Map();

function modeloGeminiEmCooldown(modelo) {
  const ate = geminiModelCooldowns.get(modelo);
  if (!ate) return false;
  if (Date.now() < ate) return true;
  geminiModelCooldowns.delete(modelo);
  return false;
}

function bloquearModeloGemini(modelo, duracaoMs) {
  geminiModelCooldowns.set(modelo, Date.now() + duracaoMs);
}

function pontuarModeloGemini(modelName) {
  const n = String(modelName || '').toLowerCase();
  const ehGemini = n.startsWith('gemini-');
  const ehGemma = n.startsWith('gemma-');
  if (!ehGemini && !ehGemma) return -100;

  // Excluir modelos que não são para chat de texto
  if (/(embed|aqa|imagen|veo|tts|audio|live|robotics|computer-use|learnlm|vision-only|bisection|nano-banana|image-gen|shieldgemma|paligemma)/i.test(n)) {
    return -100;
  }

  // Modelos Gemma 3 no Google AI Studio têm cota gratuita gigante (ótimo plano B na mesma chave!)
  if (ehGemma) {
    let s = 420;
    if (n.includes('gemma-3-27b') || n.includes('27b')) s += 35;
    else if (n.includes('gemma-3-12b') || n.includes('12b')) s += 25;
    else if (n.includes('gemma-3n')) s += 18;
    else if (n.includes('4b')) s += 10;
    if (n.includes('-it')) s += 10;
    return s;
  }

  // Modelos Gemini: PRIORIDADE ABSOLUTA para flash-lite e flash (que têm cota real no Free Tier)!
  // Modelos sem "flash" (ex: gemini-4-carbon, pro, ultra) ficam no fim da fila porque costumam ter limit: 0 no Free Tier!
  let score = 0;
  if (n.includes('flash-lite')) score += 650;
  else if (n.includes('flash')) score += 550;
  else if (n.includes('pro')) score += 120;
  else score += 90;

  const verMatch = n.match(/gemini-(\d+)(?:\.(\d+))?/);
  if (verMatch) {
    const major = parseInt(verMatch[1], 10) || 0;
    const minor = parseInt(verMatch[2] || '0', 10) || 0;
    score += major * 20 + minor * 5;
  }

  if (n.includes('latest')) score += 15;
  if (n.includes('exp') || n.includes('preview')) score -= 12;
  if (n.includes('thinking')) score -= 18;
  return score;
}

async function descobrirModelosGemini(apiKey, modeloPreferido = '') {
  const keyHash = hashChaveCurto(apiKey);
  const now = Date.now();

  if (
    geminiModelCache.keyHash === keyHash &&
    geminiModelCache.models.length > 0 &&
    now < geminiModelCache.expiresAt
  ) {
    return ordenarComPreferido(geminiModelCache.models, modeloPreferido);
  }

  let discovered = [];
  try {
    const resp = await axios.get(`${GEMINI_BASE_URL}/models`, {
      headers: { 'x-goog-api-key': apiKey },
      params: { pageSize: 100 },
      timeout: 6500,
      maxContentLength: HTTP_MAX_BYTES
    });

    const rawModels = Array.isArray(resp?.data?.models) ? resp.data.models : [];
    discovered = rawModels
      .filter((m) => {
        const methods = Array.isArray(m.supportedGenerationMethods) ? m.supportedGenerationMethods : [];
        return methods.includes('generateContent');
      })
      .map((m) => String(m.name || '').replace(/^models\//i, '').trim())
      .filter((name) => name && pontuarModeloGemini(name) > 0)
      .sort((a, b) => pontuarModeloGemini(b) - pontuarModeloGemini(a));

    discovered = [...new Set(discovered)];
  } catch (_) {
    discovered = [];
  }

  // Garante que nossos modelos Flash-Lite / Flash / Gemma 3 sempre entrem na fila ordenada!
  const combinados = [...new Set([...discovered, ...GEMINI_FALLBACK_ORDER])]
    .filter((name) => pontuarModeloGemini(name) > 0)
    .sort((a, b) => pontuarModeloGemini(b) - pontuarModeloGemini(a));

  geminiModelCache.keyHash = keyHash;
  geminiModelCache.models = combinados.slice(0, 28);
  geminiModelCache.expiresAt = now + 30 * 60 * 1000;

  return ordenarComPreferido(geminiModelCache.models, modeloPreferido);
}

function ordenarComPreferido(lista, preferido) {
  const pref = String(preferido || '').replace(/^models\//i, '').trim();
  const base = Array.isArray(lista) ? [...lista] : [];
  const filtrada = base.filter((m) => !modeloGeminiEmCooldown(m));
  const ativa = filtrada.length > 0 ? filtrada : base;
  if (pref && /^(gemini|gemma)-/i.test(pref) && !modeloGeminiEmCooldown(pref)) {
    return [pref, ...ativa.filter((m) => m !== pref)];
  }
  return ativa;
}

function extrairModelosSugeridosDoErro(textoErro) {
  const msg = String(textoErro || '');
  const regex = /\b(?:gemini|gemma)-\d+(?:\.\d+)*-[a-z0-9._-]+/gi;
  const encontrados = [];
  for (const m of msg.matchAll(regex)) {
    const nome = String(m[0] || '').replace(/[.,;:!?)'"]+$/, '').trim();
    if (nome && pontuarModeloGemini(nome) > 0 && !encontrados.includes(nome)) {
      encontrados.push(nome);
    }
  }
  return encontrados.sort((a, b) => pontuarModeloGemini(b) - pontuarModeloGemini(a));
}

/**
 * Garante alternância ESTRITA user -> model -> user para a API Gemini/Gemma (evita HTTP 400).
 */
function montarContentsGeminiEstrito(historicoMsgs = [], userMessage = '') {
  const bruto = [];

  if (Array.isArray(historicoMsgs)) {
    for (const item of historicoMsgs) {
      if (!item) continue;
      const rawRole = String(item.role || '').toLowerCase();
      const role = rawRole === 'model' || rawRole === 'assistant' ? 'model' : 'user';
      let text = '';
      if (typeof item.text === 'string') text = item.text;
      else if (typeof item.content === 'string') text = item.content;
      else if (Array.isArray(item.parts)) {
        text = item.parts
          .filter((p) => p && !p.thought && typeof p.text === 'string')
          .map((p) => p.text)
          .join('\n');
      }
      text = text.trim();
      if (text) bruto.push({ role, text });
    }
  }

  const finalUserText = String(userMessage || '').trim();
  if (finalUserText) {
    bruto.push({ role: 'user', text: finalUserText });
  }

  while (bruto.length > 0 && bruto[0].role !== 'user') {
    bruto.shift();
  }

  const alternado = [];
  for (const turn of bruto) {
    const prev = alternado[alternado.length - 1];
    if (prev && prev.role === turn.role) {
      prev.text = `${prev.text}\n${turn.text}`;
    } else {
      alternado.push({ role: turn.role, text: turn.text });
    }
  }

  if (alternado.length === 0) {
    alternado.push({ role: 'user', text: 'Olá!' });
  } else if (alternado[alternado.length - 1].role !== 'user') {
    alternado.push({ role: 'user', text: finalUserText || 'Continue.' });
  }

  return alternado.map((t) => ({
    role: t.role,
    parts: [{ text: t.text }]
  }));
}

function extrairTextoGeminiSemThought(data) {
  const candidates = Array.isArray(data?.candidates) ? data.candidates : [];
  for (const cand of candidates) {
    const parts = Array.isArray(cand?.content?.parts) ? cand.content.parts : [];
    const visiveis = parts
      .filter((p) => p && p.thought !== true && typeof p.text === 'string' && p.text.trim())
      .map((p) => p.text.trim());
    if (visiveis.length > 0) {
      return visiveis.join('\n').trim();
    }
  }
  return '';
}

function montarPayloadParaModelo(modelo, systemPrompt, baseContents) {
  const sysClean = String(systemPrompt || '').trim();
  const ehGemma = String(modelo || '').toLowerCase().startsWith('gemma-');

  // Modelos Gemma 3 na API do Google não aceitam `systemInstruction` (retornam HTTP 400).
  // Para eles, injetamos as instruções direto no primeiro turno `user`!
  if (ehGemma) {
    const cloned = baseContents.map((c) => ({
      role: c.role,
      parts: c.parts.map((p) => ({ text: p.text }))
    }));
    if (sysClean && cloned.length > 0) {
      cloned[0].parts[0].text = `[Instruções]\n${sysClean}\n\n[Mensagem]\n${cloned[0].parts[0].text}`;
    }
    return {
      contents: cloned,
      generationConfig: {
        temperature: 0.85,
        topP: 0.92,
        maxOutputTokens: 1024
      }
    };
  }

  const payload = {
    contents: baseContents,
    generationConfig: {
      temperature: 0.85,
      topP: 0.92,
      maxOutputTokens: 1024
    }
  };
  if (sysClean) {
    payload.systemInstruction = { parts: [{ text: sysClean }] };
  }
  return payload;
}

async function chamarGeminiV1Beta(apiKey, systemPrompt, historicoMsgs, userMessage, modeloPreferido = '') {
  const candidatos = await descobrirModelosGemini(apiKey, modeloPreferido);
  const fila = [...candidatos];
  const tentados = new Set();
  const baseContents = montarContentsGeminiEstrito(historicoMsgs, userMessage);

  let ultimoErro = 'Nenhum modelo Gemini/Gemma respondeu.';
  let tentativas = 0;

  while (fila.length > 0 && tentativas < 14) {
    const modelo = fila.shift();
    if (!modelo || tentados.has(modelo) || modeloGeminiEmCooldown(modelo)) continue;
    tentados.add(modelo);
    tentativas += 1;

    try {
      const url = `${GEMINI_BASE_URL}/models/${encodeURIComponent(modelo)}:generateContent`;
      const payload = montarPayloadParaModelo(modelo, systemPrompt, baseContents);
      const resp = await axios.post(url, payload, {
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        timeout: 11000,
        maxContentLength: HTTP_MAX_BYTES,
        maxBodyLength: HTTP_MAX_BYTES
      });

      const texto = extrairTextoGeminiSemThought(resp.data);
      if (texto && texto.length >= 2) {
        // Promove o modelo Free Tier que funcionou pro topo do cache (próximas respostas em ~0,5s!)
        geminiModelCache.models = [modelo, ...geminiModelCache.models.filter((m) => m !== modelo)];
        return { texto, modelo, provedor: 'google_ai_studio' };
      }
      ultimoErro = `Modelo ${modelo} retornou resposta vazia.`;
    } catch (err) {
      const status = err?.response?.status || 0;
      const errBody = err?.response?.data?.error?.message || err?.message || 'Erro desconhecido';
      ultimoErro = `HTTP ${status || 'NET'} (${modelo}): ${errBody}`;

      if (status === 404) {
        bloquearModeloGemini(modelo, 12 * 60 * 60 * 1000);
        const sugeridos = extrairModelosSugeridosDoErro(errBody).filter((m) => !tentados.has(m) && !modeloGeminiEmCooldown(m));
        for (let i = sugeridos.length - 1; i >= 0; i -= 1) {
          fila.unshift(sugeridos[i]);
        }
        continue;
      }

      if (status === 429) {
        // Se `limit: 0`, esse modelo NÃO existe no plano gratuito desta chave -> bloqueia por 12h!
        if (/limit:\s*0\b/i.test(errBody)) {
          bloquearModeloGemini(modelo, 12 * 60 * 60 * 1000);
        } else {
          bloquearModeloGemini(modelo, 90 * 1000);
        }
        continue;
      }

      if (status === 503 || status === 500 || status === 400) {
        if (status === 400) bloquearModeloGemini(modelo, 60 * 60 * 1000);
        continue;
      }

      if (status === 401 || status === 403) {
        throw new Error(ultimoErro);
      }
    }
  }

  throw new Error(ultimoErro);
}

// ============================================================================
// 6. MOTOR MULTI-PROVEDOR OPENAI-COMPATÍVEL (GROQ, OPENROUTER, CEREBRAS, HF, OPENAI)
// ============================================================================

const OPENAI_COMPAT_PROVIDERS = {
  groq: {
    url: 'https://api.groq.com/openai/v1/chat/completions',
    models: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'gemma2-9b-it']
  },
  openrouter: {
    url: 'https://openrouter.ai/api/v1/chat/completions',
    models: [
      'meta-llama/llama-3.3-70b-instruct:free',
      'google/gemma-2-9b-it:free',
      'mistralai/mistral-7b-instruct:free'
    ],
    extraHeaders: {
      'HTTP-Referer': 'https://viperbot.local',
      'X-Title': 'ViperBot'
    }
  },
  cerebras: {
    url: 'https://api.cerebras.ai/v1/chat/completions',
    models: ['llama-3.3-70b', 'llama3.1-8b']
  },
  huggingface: {
    url: 'https://router.huggingface.co/v1/chat/completions',
    models: [
      'meta-llama/Llama-3.3-70B-Instruct',
      'Qwen/Qwen2.5-72B-Instruct',
      'mistralai/Mistral-7B-Instruct-v0.3'
    ]
  },
  openai: {
    url: 'https://api.openai.com/v1/chat/completions',
    models: ['gpt-4o-mini', 'gpt-4.1-mini']
  }
};

function montarMessagesOpenAI(systemPrompt, historicoMsgs = [], userMessage = '') {
  const messages = [];
  if (systemPrompt && String(systemPrompt).trim()) {
    messages.push({ role: 'system', content: String(systemPrompt).trim() });
  }

  if (Array.isArray(historicoMsgs)) {
    for (const item of historicoMsgs) {
      if (!item) continue;
      const rawRole = String(item.role || '').toLowerCase();
      const role = rawRole === 'model' || rawRole === 'assistant' ? 'assistant' : 'user';
      const content = String(item.text || item.content || '').trim();
      if (content) messages.push({ role, content });
    }
  }

  const finalUser = String(userMessage || '').trim();
  if (finalUser) {
    messages.push({ role: 'user', content: finalUser });
  }
  return messages;
}

async function chamarOpenAICompat(provedor, apiKey, systemPrompt, historicoMsgs, userMessage, modeloPreferido = '') {
  const spec = OPENAI_COMPAT_PROVIDERS[provedor];
  if (!spec) throw new Error(`Provedor não suportado: ${provedor}`);

  const modelos = modeloPreferido
    ? [modeloPreferido, ...spec.models.filter((m) => m !== modeloPreferido)]
    : [...spec.models];

  const messages = montarMessagesOpenAI(systemPrompt, historicoMsgs, userMessage);
  let ultimoErro = `Falha no provedor ${provedor}`;

  for (const model of modelos.slice(0, 3)) {
    try {
      const resp = await axios.post(
        spec.url,
        {
          model,
          messages,
          temperature: 0.85,
          max_tokens: 1024
        },
        {
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${apiKey}`,
            ...(spec.extraHeaders || {})
          },
          timeout: 15000,
          maxContentLength: HTTP_MAX_BYTES,
          maxBodyLength: HTTP_MAX_BYTES
        }
      );

      const content = String(resp?.data?.choices?.[0]?.message?.content || '').trim();
      if (content && content.length >= 2) {
        return { texto: content, modelo: model, provedor };
      }
      ultimoErro = `Modelo ${model} retornou vazio.`;
    } catch (err) {
      const status = err?.response?.status || 0;
      const errMsg = err?.response?.data?.error?.message || err?.message || 'Erro desconhecido';
      ultimoErro = `HTTP ${status || 'NET'} (${provedor}/${model}): ${errMsg}`;
      if (status === 401 || status === 403) {
        throw new Error(ultimoErro);
      }
    }
  }

  throw new Error(ultimoErro);
}

// ============================================================================
// 7. VALIDADOR RIGOROSO DE RESPOSTA (BLOQUEIA HTML, MIGRAÇÃO, RATE LIMIT)
// ============================================================================

function validarRespostaExternaLimpa(texto) {
  if (typeof texto !== 'string') return false;
  const t = texto.trim();
  if (t.length < 2 || t.length > 8000) return false;

  const bloqueios = [
    /<!doctype\s+html/i,
    /<html[\s>]/i,
    /<head[\s>]/i,
    /<script[\s>]/i,
    /pollinations\.ai.*(migrat|deprecat|moved|legacy|discontinu)/i,
    /service\s+has\s+been\s+(moved|deprecated|discontinued)/i,
    /too\s+many\s+requests/i,
    /rate\s+limit\s+exceeded/i,
    /cloudflare/i,
    /please\s+(log\s*in|sign\s*in)/i,
    /unauthorized|forbidden|bad\s+gateway|service\s+unavailable/i,
    /^\s*\{.*"error"\s*:/i
  ];

  for (const rx of bloqueios) {
    if (rx.test(t)) return false;
  }
  return true;
}

async function tentarCamadaSecundariaGratuita(systemPrompt, userMessage) {
  const sys = String(systemPrompt || 'Responda em português do Brasil natural.').slice(0, 950);
  const usr = String(userMessage || '').slice(0, 600);
  const msgs = [
    { role: 'system', content: sys },
    { role: 'user', content: usr }
  ];

  const candidatos = [
    ['llm7_gpt4o', () => axios.post('https://api.llm7.io/v1/chat/completions', {
      model: 'gpt-4o-mini-2024-07-18', temperature: 0.85, max_tokens: 420, messages: msgs
    }, { headers: { 'Content-Type': 'application/json' }, timeout: 4800, maxContentLength: 256 * 1024 }).then((r) => {
      const t = String(r?.data?.choices?.[0]?.message?.content || '').trim();
      if (validarRespostaExternaLimpa(t)) return { texto: t, modelo: 'llm7-gpt4o-mini', provedor: 'free_llm7' };
      throw new Error('inv');
    })],
    ['llm7_mistral', () => axios.post('https://api.llm7.io/v1/chat/completions', {
      model: 'mistral-small-2503', temperature: 0.85, max_tokens: 420, messages: msgs
    }, { headers: { 'Content-Type': 'application/json' }, timeout: 4800, maxContentLength: 256 * 1024 }).then((r) => {
      const t = String(r?.data?.choices?.[0]?.message?.content || '').trim();
      if (validarRespostaExternaLimpa(t)) return { texto: t, modelo: 'llm7-mistral', provedor: 'free_llm7' };
      throw new Error('inv');
    })],
    ['apifreellm', () => axios.post('https://apifreellm.com/api/chat', {
      message: `${sys.slice(0, 480)}\n\nUsuário: ${usr}\nResposta curta em PT-BR:`
    }, { headers: { 'Content-Type': 'application/json' }, timeout: 4800, maxContentLength: 256 * 1024 }).then((r) => {
      const t = String(r?.data?.response || r?.data?.reply || r?.data?.message || '').trim();
      if (validarRespostaExternaLimpa(t)) return { texto: t, modelo: 'apifreellm', provedor: 'free_apifreellm' };
      throw new Error('inv');
    })]
  ];

  const ativos = candidatos.filter(([nm]) => !isCircuitOpen(nm));
  if (!ativos.length) return null;

  try {
    return await Promise.any(ativos.map(([nm, fn]) =>
      fn().then((res) => { recordCircuitSuccess(nm); return res; })
          .catch((e) => { recordCircuitFailure(nm); throw e; })
    ));
  } catch (_) {
    return null;
  }
}

// ============================================================================
// 8. ORQUESTRADOR chamarLLMReal (EXPORT #4)
// ============================================================================

async function chamarLLMComMeta(systemPrompt, historicoMsgs = [], userMessage = '') {
  const cfg = lerApiConfigVivo();
  const apiKey = String(cfg.apiKey || '').trim();
  const modeloPref = String(cfg.modelo || '').trim();
  const { provedor, tipoChave } = detectarProvedorChave(apiKey);

  let ultimoErro = '';

  // Camada 1: Provedor principal com chave configurada
  if (apiKey) {
    try {
      if (provedor === 'google_ai_studio') {
        const res = await chamarGeminiV1Beta(apiKey, systemPrompt, historicoMsgs, userMessage, modeloPref);
        if (validarRespostaExternaLimpa(res.texto)) {
          return { ok: true, camada: 1, texto: res.texto, provedor: res.provedor, modelo: res.modelo, tipoChave, erro: '' };
        }
      } else {
        const res = await chamarOpenAICompat(provedor, apiKey, systemPrompt, historicoMsgs, userMessage, modeloPref);
        if (validarRespostaExternaLimpa(res.texto)) {
          return { ok: true, camada: 1, texto: res.texto, provedor: res.provedor, modelo: res.modelo, tipoChave, erro: '' };
        }
      }
    } catch (err) {
      ultimoErro = err?.message || String(err);
    }
  } else {
    ultimoErro = 'Nenhuma chave de API configurada.';
  }

  // Camada 2: Reserva externa gratuita sem chave (timeout <= 4.5s + circuit breaker)
  const sec = await tentarCamadaSecundariaGratuita(systemPrompt, userMessage);
  if (sec && sec.texto) {
    return {
      ok: true,
      camada: 2,
      texto: sec.texto,
      provedor: sec.provedor,
      modelo: sec.modelo,
      tipoChave,
      erro: ultimoErro
    };
  }

  return {
    ok: false,
    camada: 3,
    texto: '',
    provedor: apiKey ? provedor : 'local',
    modelo: 'viper-local',
    tipoChave,
    erro: ultimoErro || 'Sem conexão com provedor de IA.'
  };
}

async function chamarLLMReal(systemPrompt, historicoMsgs = [], userMessage = '') {
  const res = await chamarLLMComMeta(systemPrompt, historicoMsgs, userMessage);
  if (res.ok && res.texto) return res.texto;
  return '';
}

// ============================================================================
// 9. AVALIADOR DE TOM E VÍNCULO REALISTA v59 (ANTI-FARM, NUANCE & ESTÁGIOS!)
// ============================================================================

function normalizarTexto(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const REGEX_CRUELDADE = /\b(odeio|te odeio|cala a boca|cale a boca|lixo|inutil|idiota|burro|burra|imbecil|otario|otaria|vai se foder|vsf|fdp|desgracado|desgracada|arrombado|merda|nojento|nojenta|morre|some daqui|te odeio muito|vai pro inferno|escroto|ridiculo|verme|vai tomar no cu|vtnc|cala boca)\b/i;
const REGEX_MANDAO = /\b(beije meus pes|beija meus pes|obedece|obedeca|voce e meu servo|vc e meu servo|meu escravo|minha escrava|mando em voce|eu mando|faz logo|anda logo|cala a boca|fica quieto|fica quieta|quieto agora|quieta agora|voce tem que me obedecer|te ordeno)\b/i;
const REGEX_FRIEZA = /\b(tanto faz|nao ligo|to nem ai|foda-se|fodase|chato|chata|irritante|para de falar|sai fora|me deixa|aff|que saco|preguica de voce|ninguem perguntou|nao te perguntei|tanto faz voce)\b/i;
const REGEX_CARINHO = /\b(amo voce|te amo|adoro voce|te adoro|fofo|fofa|lindo|linda|obrigado|obrigada|valeu|tmj|melhor kwami|gosto muito de voce|meu parceiro|minha parceira|carinho|abraco|voce e incrivel|voce e demais|parabens|voce e perfeito|voce e perfeita|que saudade|confio em voce|meu amor|meu anjo|icone|lenda|arrasa|serviu)\b/i;
const REGEX_COMIDA_VINC = /\b(toma (um |uma )?(churrasco|milho|cookie|queijo|camembert|nectar|caipirinha|maca|uva|cenoura|comida|lanche|mel|bolo|manga|doce|biscoito|agua|cha)|trouxe (comida|churrasco|queijo|cookie|milho|nectar|doce))\b/i;
const REGEX_DESCULPA = /\b(desculpa|desculpe|me perdoa|perdao|foi mal|nao quis ofender|errei com voce|sinto muito|me arrependi|vacilei)\b/i;
const REGEX_ENGAJAMENTO = /\b(como voce ta|como vc ta|tudo bem|como foi seu dia|o que voce acha|oq voce acha|qual sua|qual e sua|vamos ouvir|bota|toca|canta|musica|apelidar|apelido|lembra que|nao esquece|me conta|me ajuda|eu amo|eu gosto|meu sonho|o que voce prefere)\b/i;

// Controle anti-farm em RAM (por chaveMem): evita spammar "te amo" 10x em 10s para farmar 100%!
const bondCooldownMap = new Map(); // chaveMem -> { ultimoCarinhoTs, carinhosNoMin, ultimaConversaGainTs, ultimaComidaTs }

function descreverEstagioVinculo(vinculo) {
  const v = Math.max(0, Math.min(100, Number(vinculo) || 0));
  if (v < 30) return { icone: '💢', titulo: 'Rebelde' };
  if (v < 50) return { icone: '🫧', titulo: 'Desconfiado' };
  if (v < 70) return { icone: '✨', titulo: 'Parceiros' };
  if (v < 90) return { icone: '🩵', titulo: 'Melhores Amigos' };
  if (v < 100) return { icone: '💎', titulo: 'Sintonia Pura' };
  return { icone: '👑', titulo: 'Alma Gêmea' };
}

function avaliarTomMensagem(msg, _kwId = 'sass', opts = {}) {
  const norm = normalizarTexto(msg);
  if (!norm) {
    return { delta: 0, tipoTom: 'neutro', motivo: 'conversa tranquila' };
  }

  const agora = Date.now();
  const chave = String(opts.chaveMem || 'global');
  const vinculoAtual = typeof opts.vinculo === 'number' ? opts.vinculo : 55;
  const st = bondCooldownMap.get(chave) || {
    ultimoCarinhoTs: 0,
    carinhosNoMin: 0,
    ultimaConversaGainTs: 0,
    ultimaComidaTs: 0
  };
  if (agora - st.ultimoCarinhoTs > 60000) st.carinhosNoMin = 0;

  // 1. Ofensa pesada / crueldade -> queda forte (-6 a -10)
  const matchesCruel = norm.match(new RegExp(REGEX_CRUELDADE.source, 'gi')) || [];
  if (matchesCruel.length > 0) {
    const penalidade = Math.max(-10, -6 - (matchesCruel.length - 1) * 2);
    return {
      delta: penalidade,
      tipoTom: 'grosseria',
      motivo: 'ficou muito magoado com a ofensa'
    };
  }

  // 2. Desculpa sincera -> recupera confiança de verdade (+4 a +6 se estava magoado, +2 se já está de boa)
  if (REGEX_DESCULPA.test(norm)) {
    const bonus = vinculoAtual < 45 ? 6 : (vinculoAtual < 70 ? 4 : 2);
    return {
      delta: bonus,
      tipoTom: 'desculpa',
      motivo: vinculoAtual < 45 ? 'aceitou seu pedido de desculpas e aliviou a mágoa' : 'valorizou sua sinceridade'
    };
  }

  // 3. Tom mandão / arrogante (ex: "beije meus pés", "obedece", "meu servo") -> queda realista (-2 a -3)
  if (REGEX_MANDAO.test(norm)) {
    return {
      delta: -3,
      tipoTom: 'mandao',
      motivo: 'não gostou nada do tom mandão'
    };
  }

  // 4. Frieza / desprezo -> queda leve (-2)
  if (REGEX_FRIEZA.test(norm)) {
    return {
      delta: -2,
      tipoTom: 'frieza',
      motivo: 'achou seu jeito meio seco e distante'
    };
  }

  // 5. Oferecer comida / churrasco / lanche -> +3% (1x a cada 15 min) ou +1%
  if (REGEX_COMIDA_VINC.test(norm)) {
    const podeGrande = (agora - st.ultimaComidaTs) > 15 * 60 * 1000;
    st.ultimaComidaTs = agora;
    bondCooldownMap.set(chave, st);
    return {
      delta: podeGrande ? 3 : 1,
      tipoTom: 'comida',
      motivo: podeGrande ? 'amou o lanche que você trouxe!' : 'adorou a lembrança gostosa'
    };
  }

  // 6. Carinho genuíno / elogio / apoio -> +2 a +4 com anti-farm progressivo!
  const matchesCarinho = norm.match(new RegExp(REGEX_CARINHO.source, 'gi')) || [];
  const temEmojiCarinho = /[❤️💖💕🥰😍🤗🩵💜]/.test(String(msg || ''));
  if (matchesCarinho.length > 0 || (temEmojiCarinho && norm.length >= 12)) {
    st.carinhosNoMin += 1;
    st.ultimoCarinhoTs = agora;
    bondCooldownMap.set(chave, st);
    if (st.carinhosNoMin >= 4) {
      return { delta: 0, tipoTom: 'carinho', motivo: 'sorriu com seu carinho (já recebeu vários mimos agora!)' };
    }
    const baseBonus = st.carinhosNoMin === 1 ? (matchesCarinho.length >= 2 ? 4 : 3) : (st.carinhosNoMin === 2 ? 2 : 1);
    return {
      delta: baseBonus,
      tipoTom: 'carinho',
      motivo: baseBonus >= 3 ? 'ficou radiante com o seu carinho!' : 'adorou o elogio sincero'
    };
  }

  // 7. Conversa engajada / música / apelido / contar coisas pessoais -> +1% a cada 2 min de papo real!
  const ehEngajada = REGEX_ENGAJAMENTO.test(norm) || norm.length >= 34;
  if (ehEngajada && (agora - st.ultimaConversaGainTs > 2 * 60 * 1000)) {
    st.ultimaConversaGainTs = agora;
    bondCooldownMap.set(chave, st);
    return {
      delta: 1,
      tipoTom: 'conexao',
      motivo: 'curtiu muito a resenha e ficou mais próximo de você'
    };
  }

  // 8. Conversa rápida / neutra
  return {
    delta: 0,
    tipoTom: 'neutro',
    motivo: 'conversa cotidiana (vínculo estável)'
  };
}

// ============================================================================
// 10. BUSCA ENCICLOPÉDICA LIMPA NA WIKIPÉDIA PT (EXPORT #11)
// ============================================================================

const REGEX_SAUDACAO_CURTA = /^(oi+|ola+|eae|e\s*ai|fala|salve|bom\s*dia|boa\s*tarde|boa\s*noite|tudo\s*bem|td\s*bem|blz|beleza|suave|como\s*vai|como\s*voce\s*esta|opa|oparh|hey|hi|hello)[\s!?.,~]*$/i;

const REGEX_PEDIDO_ENCICLOPEDICO = /\b(quem\s+foi|quem\s+e\s+[a-z]|o\s+que\s+e\s+|o\s+que\s+significa|o\s+que\s+sao|onde\s+fica|qual\s+a\s+capital|historia\s+d[eoa]|biografia\s+d[eoa]|definicao\s+de|me\s+explica\s+sobre|fale\s+sobre\s+|o\s+que\s+aconteceu\s+em|quando\s+foi\s+|quantos\s+anos\s+tem)\b/i;

function extrairTermoEnciclopedico(pergunta) {
  const clean = String(pergunta || '').trim();
  if (!clean || clean.length < 5 || REGEX_SAUDACAO_CURTA.test(normalizarTexto(clean))) {
    return '';
  }

  const norm = normalizarTexto(clean);
  if (!REGEX_PEDIDO_ENCICLOPEDICO.test(norm)) {
    return '';
  }

  let termo = clean
    .replace(/^(por\s+favor|ei|viperbot|bot|gpt|ia)[,\s]+/i, '')
    .replace(/^(quem\s+foi|quem\s+é|quem\s+e|o\s+que\s+é|o\s+que\s+e|o\s+que\s+significa|o\s+que\s+são|o\s+que\s+sao|onde\s+fica|qual\s+a\s+capital\s+d[eoas]+|história\s+d[eoas]+|historia\s+d[eoas]+|biografia\s+d[eoas]+|definição\s+de|definicao\s+de|me\s+explica\s+sobre|fale\s+sobre)\s+/i, '')
    .replace(/[?!.]+$/g, '')
    .trim();

  // Remove artigos soltos no início
  termo = termo.replace(/^(o|a|os|as|um|uma)\s+/i, '').trim();

  // Nunca buscar pronomes interrogativos ou palavras muito curtas
  if (!termo || termo.length < 3 || /^(oi|ola|sim|nao|voce|eu|ele|ela|qual|quem|como|onde|quando|tudo|bem)$/i.test(normalizarTexto(termo))) {
    return '';
  }

  return termo;
}

function ehPaginaDesambiguacao(summaryData) {
  if (!summaryData || typeof summaryData !== 'object') return true;
  if (summaryData.type === 'disambiguation') return true;
  const title = normalizarTexto(summaryData.title || '');
  const desc = normalizarTexto(summaryData.description || '');
  const extract = normalizarTexto(summaryData.extract || '');
  if (title.includes('desambiguacao') || desc.includes('desambiguacao')) return true;
  if (/pode\s+(se\s+)?referir(-se)?\s+a|artigo\s+de\s+desambiguacao/i.test(extract)) return true;
  return false;
}

async function sintetizarViaWebInstantanea(pergunta) {
  const termo = extrairTermoEnciclopedico(pergunta);
  if (!termo) return null;

  const headers = {
    'User-Agent': 'ViperBot/1.0 (WhatsApp Assistant; Node.js)'
  };

  try {
    // Passo 1: Busca o título mais relevante na Wikipédia PT
    const searchResp = await axios.get('https://pt.wikipedia.org/w/api.php', {
      params: {
        action: 'query',
        list: 'search',
        srsearch: termo,
        srlimit: 4,
        utf8: 1,
        format: 'json'
      },
      headers,
      timeout: 4500,
      maxContentLength: 256 * 1024
    });

    const resultados = Array.isArray(searchResp?.data?.query?.search) ? searchResp.data.query.search : [];
    for (const item of resultados) {
      const titulo = String(item.title || '').trim();
      if (!titulo || normalizarTexto(titulo).includes('desambiguacao')) continue;

      const sumResp = await axios.get(
        `https://pt.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(titulo)}`,
        {
          headers,
          timeout: 4500,
          maxContentLength: 256 * 1024
        }
      );

      const data = sumResp?.data;
      if (!data || ehPaginaDesambiguacao(data)) continue;

      const extract = String(data.extract || '').trim();
      if (extract.length >= 40) {
        // Limita a 2–3 frases limpas
        const frases = extract.split(/(?<=[.!?])\s+/).slice(0, 3).join(' ');
        return `${data.title}: ${frases}`;
      }
    }
  } catch (_) {
    return null;
  }

  return null;
}

// ============================================================================
// 11. CALCULADORA SEGURA EM PT-BR (SEM EVAL!)
// ============================================================================

function calcularExpressaoSegura(expr) {
  // Parser Shunting-Yard + RPN puro para +, -, *, /, ^ e parênteses
  const tokens = [];
  const s = expr.replace(/\s+/g, '');
  let i = 0;

  while (i < s.length) {
    const ch = s[i];
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      while (i < s.length && /[0-9.]/.test(s[i])) {
        numStr += s[i++];
      }
      if ((numStr.match(/\./g) || []).length > 1) return null;
      tokens.push({ type: 'num', val: parseFloat(numStr) });
      continue;
    }
    if ('+-*/^()'.includes(ch)) {
      // Menos unário
      if (ch === '-' && (tokens.length === 0 || tokens[tokens.length - 1].type === 'op' || tokens[tokens.length - 1].val === '(')) {
        tokens.push({ type: 'num', val: 0 });
      }
      tokens.push({ type: ch === '(' || ch === ')' ? 'paren' : 'op', val: ch });
      i += 1;
      continue;
    }
    return null;
  }

  const prec = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 3 };
  const output = [];
  const ops = [];

  for (const t of tokens) {
    if (t.type === 'num') {
      output.push(t.val);
    } else if (t.type === 'op') {
      while (
        ops.length > 0 &&
        ops[ops.length - 1] !== '(' &&
        ((t.val !== '^' && prec[ops[ops.length - 1]] >= prec[t.val]) ||
          (t.val === '^' && prec[ops[ops.length - 1]] > prec[t.val]))
      ) {
        output.push(ops.pop());
      }
      ops.push(t.val);
    } else if (t.val === '(') {
      ops.push('(');
    } else if (t.val === ')') {
      while (ops.length > 0 && ops[ops.length - 1] !== '(') {
        output.push(ops.pop());
      }
      if (ops.length === 0) return null;
      ops.pop();
    }
  }
  while (ops.length > 0) {
    const op = ops.pop();
    if (op === '(') return null;
    output.push(op);
  }

  const stack = [];
  for (const item of output) {
    if (typeof item === 'number') {
      stack.push(item);
    } else {
      if (stack.length < 2) return null;
      const b = stack.pop();
      const a = stack.pop();
      if (item === '+') stack.push(a + b);
      else if (item === '-') stack.push(a - b);
      else if (item === '*') stack.push(a * b);
      else if (item === '/') {
        if (b === 0) return null;
        stack.push(a / b);
      } else if (item === '^') {
        if (Math.abs(b) > 100) return null;
        stack.push(Math.pow(a, b));
      }
    }
  }

  if (stack.length !== 1 || !Number.isFinite(stack[0])) return null;
  return stack[0];
}

function formatarNumeroBR(n) {
  if (Number.isInteger(n)) return String(n);
  return Number(n.toFixed(4)).toString().replace('.', ',');
}

function tentarResolverMatematicaPT(pergunta) {
  const raw = String(pergunta || '').trim();
  const norm = normalizarTexto(raw).replace(/,/g, '.');

  // 1) Porcentagem com desconto/acréscimo: "20% de desconto em 150"
  const descMatch = norm.match(/(\d+(?:\.\d+)?)\s*%\s*de\s*desconto\s*(?:em|de|sobre)\s*(\d+(?:\.\d+)?)/);
  if (descMatch) {
    const pct = parseFloat(descMatch[1]);
    const base = parseFloat(descMatch[2]);
    const desc = (pct / 100) * base;
    const finalVal = base - desc;
    return `${formatarNumeroBR(pct)}% de desconto em ${formatarNumeroBR(base)} dá ${formatarNumeroBR(desc)} de desconto — o valor final fica ${formatarNumeroBR(finalVal)}.`;
  }

  // 2) Porcentagem direta: "quanto é 15% de 240?"
  const pctMatch = norm.match(/(\d+(?:\.\d+)?)\s*%\s*(?:de|do|da)\s*(\d+(?:\.\d+)?)/);
  if (pctMatch) {
    const pct = parseFloat(pctMatch[1]);
    const base = parseFloat(pctMatch[2]);
    const res = (pct / 100) * base;
    return `${formatarNumeroBR(pct)}% de ${formatarNumeroBR(base)} é ${formatarNumeroBR(res)}.`;
  }

  // 3) Raiz quadrada
  const raizMatch = norm.match(/raiz\s*(?:quadrada)?\s*(?:de)?\s*(\d+(?:\.\d+)?)/);
  if (raizMatch) {
    const val = parseFloat(raizMatch[1]);
    if (val >= 0) {
      return `A raiz quadrada de ${formatarNumeroBR(val)} é ${formatarNumeroBR(Math.sqrt(val))}.`;
    }
  }

  // 4) Expressão aritmética ("quanto é 12 * 8 + 4?", "25 + 17", "100 dividido por 4")
  let expr = norm
    .replace(/^(quanto\s*e|quanto\s*da|calcula|calcule|resolva|qual\s*o\s*resultado\s*de)\s*/i, '')
    .replace(/\bmais\b/g, '+')
    .replace(/\bmenos\b/g, '-')
    .replace(/\b(vezes|multiplicado\s+por)\b/g, '*')
    .replace(/\b(dividido\s+por)\b/g, '/')
    .replace(/\bx\b/g, '*')
    .replace(/[?=]/g, '')
    .trim();

  if (/^[\d.+\-*/^()\s]+$/.test(expr) && /[+\-*/^]/.test(expr) && /\d/.test(expr)) {
    const val = calcularExpressaoSegura(expr);
    if (val !== null) {
      return `O resultado de ${expr} é ${formatarNumeroBR(val)}.`;
    }
  }

  return null;
}

// ============================================================================
// 12. CLASSIFICADOR LOCAL INTELIGENTE (TF-IDF + INTENÇÕES + !ENSINAR)
// ============================================================================

const INTENCOES_TREINO = {
  saudacao: [
    'oi', 'ola', 'eai', 'e ai', 'salve', 'bom dia', 'boa tarde', 'boa noite', 'opa', 'oparh', 'hey', 'oie'
  ],
  como_esta: [
    'tudo bem', 'td bem', 'como vai', 'como voce esta', 'como vc ta', 'beleza', 'suave', 'ta bem', 'voce esta bem'
  ],
  cor_favorita: [
    'qual sua cor favorita', 'cor preferida', 'que cor voce gosta', 'gosta de qual cor', 'sua cor'
  ],
  comida_favorita: [
    'qual sua comida favorita', 'o que voce gosta de comer', 'ta com fome', 'quer comer', 'comida preferida', 'seu lanche'
  ],
  comparacao_lugares: [
    'entre brasil e paris', 'brasil ou paris', 'prefere brasil ou paris', 'qual lugar voce prefere', 'entre rio e paris', 'brasil vs paris', 'voce prefere qual pais', 'gosta do brasil', 'gosta de paris'
  ],
  religiao_fe: [
    'qual religiao', 'voce gosta de qual religiao', 'tem religiao', 'acredita em deus', 'qual sua fe', 'catolico', 'evangelico', 'espirita', 'umbanda', 'budismo', 'religiao preferida'
  ],
  identidade: [
    'quem e voce', 'qual seu nome', 'o que voce e', 'qual seu poder', 'qual seu conceito', 'qual seu miraculous', 'me fala sobre voce'
  ],
  humor_piada: [
    'conta uma piada', 'me faz rir', 'fala algo engracado', 'piada', 'me anima'
  ],
  horario_data: [
    'que horas sao', 'qual a data', 'que dia e hoje', 'horario agora'
  ],
  ajuda_bot: [
    'o que voce faz', 'quais comandos', 'me ajuda', 'como funciona', 'menu'
  ]
};

function tokenizar(texto) {
  return normalizarTexto(texto)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

// Pré-calcula IDF leve em memória (~2 KB)
const IDF_CACHE = (() => {
  const df = new Map();
  const docs = Object.values(INTENCOES_TREINO);
  const N = docs.length;
  for (const frases of docs) {
    const unicos = new Set();
    for (const f of frases) {
      for (const tok of tokenizar(f)) unicos.add(tok);
    }
    for (const u of unicos) df.set(u, (df.get(u) || 0) + 1);
  }
  const idf = new Map();
  for (const [tok, count] of df.entries()) {
    idf.set(tok, Math.log((N + 1) / (count + 1)) + 1);
  }
  return idf;
})();

function classificarIntencaoLocal(mensagem) {
  const norm = normalizarTexto(mensagem);
  if (!norm) return { intencao: 'conversa_geral', score: 0 };

  // Regras de alta precisão antes do TF-IDF
  if (/\b(lula|esquerda|direita|bolsonaro|manifestacao|eleicao|presidente|politica|faz o l|pt)\b/i.test(norm)) {
    return { intencao: 'politica_lula', score: 10 };
  }
  if (/\b(tumblr|kylie|solzinho|querendo ou nao|floptok|malevola|ygona|afonsinha|ray pugliese|luana coutto|maria jose|cururu)\b/i.test(norm)) {
    return { intencao: 'tumblr_kylie', score: 10 };
  }
  if (/\b(religiao|religioes|fe|deus|igreja|crenca|catolic|evangelic|espirit|budis|islam|judaism|umband|candombl)\b/i.test(norm)) {
    return { intencao: 'religiao_fe', score: 10 };
  }
  if (/\b(entre|ou|vs|versus|prefere)\b/i.test(norm) && /\b(brasil|paris|franca|rio|sao paulo|japao|eua|europa)\b/i.test(norm)) {
    return { intencao: 'comparacao_lugares', score: 10 };
  }
  if (/\b(roupa|vestir|camisa|blusa|vestido|look|calca)\b/i.test(norm) && /\b(cor|cores|qual)\b/i.test(norm)) {
    return { intencao: 'sugestao_roupa', score: 10 };
  }
  if (/\b(cor|cores)\b/i.test(norm) && /\b(favorit|preferid|sua cor|cor voce gosta|cor vc gosta|gosta da cor)\b/i.test(norm)) {
    return { intencao: 'cor_favorita', score: 10 };
  }
  if (/\b(comida|comer|fome|lanche|alimento|gosta de comer)\b/i.test(norm)) {
    return { intencao: 'comida_favorita', score: 9 };
  }
  if (/\b(que horas|que dia e hoje|qual a data|horario)\b/i.test(norm)) {
    return { intencao: 'horario_data', score: 9 };
  }
  if (/\b(piada|engracado|me faz rir)\b/i.test(norm)) {
    return { intencao: 'humor_piada', score: 9 };
  }
  if (/\b(quem e voce|qual seu nome|seu poder|seu conceito|seu miraculous|o que voce e)\b/i.test(norm)) {
    return { intencao: 'identidade', score: 9 };
  }
  if (REGEX_SAUDACAO_CURTA.test(norm)) {
    if (/tudo\s*bem|td\s*bem|como\s*vai|como\s*voce\s*esta|beleza|suave/i.test(norm)) {
      return { intencao: 'como_esta', score: 9 };
    }
    return { intencao: 'saudacao', score: 9 };
  }
  if (/\b(tudo bem|td bem|como voce esta|como vc ta|como vai)\b/i.test(norm)) {
    return { intencao: 'como_esta', score: 8 };
  }
  if (/^(oi+|ola+|eai|e ai|salve|bom dia|boa tarde|boa noite)\b/i.test(norm) && norm.split(' ').length <= 5) {
    return { intencao: 'saudacao', score: 8 };
  }

  // Similaridade TF-IDF ponderada contra base de intenções
  const tokensMsg = tokenizar(norm);
  if (tokensMsg.length === 0) return { intencao: 'conversa_geral', score: 0 };

  let melhorIntencao = 'conversa_geral';
  let melhorScore = 0;

  for (const [intencao, exemplos] of Object.entries(INTENCOES_TREINO)) {
    let scoreMaxExemplo = 0;
    for (const ex of exemplos) {
      const toksEx = tokenizar(ex);
      let soma = 0;
      for (const t of tokensMsg) {
        if (toksEx.includes(t)) {
          soma += IDF_CACHE.get(t) || 1;
        }
      }
      const normScore = soma / Math.sqrt(Math.max(1, toksEx.length * tokensMsg.length));
      if (normScore > scoreMaxExemplo) scoreMaxExemplo = normScore;
    }
    if (scoreMaxExemplo > melhorScore) {
      melhorScore = scoreMaxExemplo;
      melhorIntencao = intencao;
    }
  }

  return melhorScore >= 0.45
    ? { intencao: melhorIntencao, score: melhorScore }
    : { intencao: 'conversa_geral', score: melhorScore };
}

function buscarEnsinamentoLocal(pergunta, kwamiId = 'todos') {
  const normPerg = normalizarTexto(pergunta);
  if (!normPerg) return null;
  const toksPerg = new Set(tokenizar(normPerg));
  const kw = String(kwamiId || 'todos').toLowerCase();

  let melhorResp = null;
  let melhorSim = 0;

  // 1) Banco oficial do comando !ensinar (modules/enquetesJogosV55.js -> viper_ia_aprendizado_v55)
  try {
    const dbV55 = loadDB('viper_ia_aprendizado_v55', { itens: [] });
    const itens = Array.isArray(dbV55?.itens) ? dbV55.itens : [];
    for (const it of itens) {
      if (!it || typeof it.resposta !== 'string' || !it.resposta.trim()) continue;
      const itKw = String(it.kwami || 'todos').toLowerCase();
      if (itKw !== 'todos' && kw !== 'todos' && itKw !== kw) continue;
      const pNorm = normalizarTexto(it.pNorm || it.pergunta || '');
      if (!pNorm) continue;
      if (pNorm === normPerg) return it.resposta.trim();
      const toksChave = new Set(tokenizar(pNorm));
      if (!toksChave.size || !toksPerg.size) continue;
      let inter = 0;
      for (const t of toksPerg) if (toksChave.has(t)) inter += 1;
      const uniao = new Set([...toksPerg, ...toksChave]).size;
      const sim = (inter / Math.max(1, uniao)) + (itKw === kw && kw !== 'todos' ? 0.08 : 0);
      if (sim > melhorSim) { melhorSim = sim; melhorResp = it.resposta.trim(); }
    }
  } catch (_) {}

  // 2) Banco legado plano (viper_local_ensinamentos_v1)
  try {
    const base = loadDB(DB_KEY_ENSINAMENTOS, {});
    if (base && typeof base === 'object') {
      if (typeof base[normPerg] === 'string' && base[normPerg].trim()) return base[normPerg].trim();
      for (const [chave, valor] of Object.entries(base)) {
        if (typeof valor !== 'string' || !valor.trim()) continue;
        const toksChave = new Set(tokenizar(chave));
        if (!toksChave.size || !toksPerg.size) continue;
        let inter = 0;
        for (const t of toksPerg) if (toksChave.has(t)) inter += 1;
        const uniao = new Set([...toksPerg, ...toksChave]).size;
        const sim = inter / Math.max(1, uniao);
        if (sim > melhorSim) { melhorSim = sim; melhorResp = valor.trim(); }
      }
    }
  } catch (_) {}

  return melhorSim >= 0.55 ? melhorResp : null;
}

function escolherAleatorio(arr, fallback = '') {
  if (!Array.isArray(arr) || arr.length === 0) return fallback;
  return arr[Math.floor(Math.random() * arr.length)];
}

// ============================================================================
// 13. RESPOSTA LOCAL COERENTE DOS 27 KWAMIS (ZERO ECO ROBÓTICO)
// ============================================================================

function gerarFalaLocalKwami(voice, pushName, mensagemUsuario, opts = {}) {
  const nomeUser = String(pushName || 'você').trim().split(' ')[0];
  const { rebelde = false, vinculo = 50, fome = 0, tomInfo = { tipoTom: 'neutro' } } = opts;
  const norm = normalizarTexto(mensagemUsuario);

  // Modo rebelde (vínculo < 30%) tem prioridade emocional
  if (rebelde) {
    if (tomInfo.tipoTom === 'desculpa') {
      return `${voice.prefixo} Tá... eu ouvi suas desculpas, ${nomeUser}. Ainda tô magoado pelo jeito que você me tratou, mas se você me respeitar de verdade daqui pra frente, a gente pode reconstruir nosso vínculo.`;
    }
    if (tomInfo.tipoTom === 'grosseria') {
      return `${voice.prefixo} Olha como você fala comigo, ${nomeUser}! Eu não sou brinquedo pra aguentar grosseria. Só volto a cooperar direito quando você aprender a ter respeito.`;
    }
    return `${voice.prefixo} Olha, ${nomeUser}, sinceramente eu ainda tô bem chateado com você. Nosso vínculo tá baixo (${vinculo}%) e eu mereço respeito antes da gente conversar de boa.`;
  }

  if (tomInfo.tipoTom === 'grosseria') {
    return `${voice.prefixo} Ei, ${nomeUser}, pra que falar assim comigo? Isso magoa de verdade... se quiser conversar, fala na boa comigo.`;
  }

  if (tomInfo.tipoTom === 'desculpa') {
    return `${voice.prefixo} Tudo bem, ${nomeUser}, desculpas aceitas! O que importa é reconhecer e seguir em frente com respeito. Tamo junto de novo.`;
  }

  // Checa ensinamentos locais (!ensinar)
  const ensinado = buscarEnsinamentoLocal(mensagemUsuario, voice.id);
  if (ensinado) {
    const fmt = ensinado.replace(/\{nome\}/gi, nomeUser).replace(/\{kwami\}/gi, voice.nome);
    return `${voice.prefixo} ${fmt}`;
  }

  // Checa matemática simples
  const mathRes = tentarResolverMatematicaPT(mensagemUsuario);
  if (mathRes) {
    return `${voice.prefixo} Deixa comigo, ${nomeUser}! ${mathRes}`;
  }

  // Pedido direto para o Kwami dizer/repetir algo (ex: "Pollen fala six seven" / "Sass diz oi")
  const semNomeKw = String(mensagemUsuario || '').replace(new RegExp(`^\\s*${voice.nome.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[,!?:\\s]*`, 'i'), '').trim();
  const mRep = semNomeKw.match(/^(?:voce\s+|você\s+|vc\s+)?(?:poderia|pode|consegue)?\s*(?:falar|dizer|fala|diz|repete|repetir)\s+["'“”]?([^"'“”?]{1,48}?)["'“”]?(?:\s*(?:por favor|pfv|pf))?[?!.\s]*$/i);
  const primPal = mRep ? normalizarTexto(mRep[1].split(/\s+/)[0]) : '';
  if (mRep && !/^(sobre|de|da|do|que|como|qual|quais|onde|quando|porque|pq|comigo|contigo|mais|menos|algo|coisa|verdade|mentira)$/.test(primPal)) {
    return `${voice.prefixo} ${mRep[1].trim()}! Pronto, falei, ${nomeUser}!`;
  }

  const { intencao } = classificarIntencaoLocal(mensagemUsuario);

  switch (intencao) {
    case 'sugestao_roupa':
      return `${voice.prefixo} Se quiser se destacar hoje, ${nomeUser}, eu apostaria em ${voice.corFav} ou num contraste clássico de preto com um detalhe vibrante — vai ficar estiloso demais!`;

    case 'saudacao':
      if (voice.id === 'mannoli') {
        return `Oparh! Oi, ${nomeUser}, hihi! Que bom te ver por aqui, como tá o seu dia hoje?`;
      }
      if (voice.id === 'axo') {
        return `Blub~ Oi, ${nomeUser}! Que paz te encontrar por aqui. Tudo tranquilinho?`;
      }
      if (voice.id === 'plagg') {
        return `Pff... oi, ${nomeUser}. Se você tiver um Camembert escondido aí, meu dia já melhora 100%.`;
      }
      return `${voice.prefixo} Oi, ${nomeUser}! Que bom falar com você — manda aí o que tá rolando hoje!`;

    case 'como_esta':
      if (fome >= 70) {
        return `${voice.prefixo} Tô bem, ${nomeUser}, só batendo aquela fominha braba de ${voice.comidaFav}! E você, como tá?`;
      }
      if (voice.id === 'mannoli') {
        return `Oparh! Tô super bem e cheia de energia, ${nomeUser}, hihi! Pronta pra voar por aí — e você, tá bem?`;
      }
      if (voice.id === 'axo') {
        return `Blub~ Tô bem calminho e zen hoje, ${nomeUser}. E você, tá conseguindo descansar?`;
      }
      return `${voice.prefixo} Tô ótimo, ${nomeUser}, com a energia em dia! E você, como tá levando o dia?`;

    case 'cor_favorita':
      return `${voice.prefixo} Minha cor favorita é ${voice.corFav}, sem dúvida! Tem tudo a ver com a minha energia de ${voice.conceito}. Qual é a sua, ${nomeUser}?`;

    case 'comida_favorita':
      return `${voice.prefixo} Nada ganha de ${voice.comidaFav}! Só de falar já me dá vontade — se tiver um pouquinho aí, eu aceito fácil.`;

    case 'comparacao_lugares': {
      const mencionaBrasil = /\bbrasil\b/i.test(norm);
      const mencionaParis = /\bparis\b/i.test(norm);
      if (mencionaBrasil && mencionaParis) {
        if (voice.id === 'sass') {
          return `Sss... escolha difícil, ${nomeUser}. Paris tem os telhados antigos e toda a minha história com os guardiões, mas o Brasil tem um calor humano, natureza e uma energia viva que me encanta demais — se eu pudesse, dividiria meu tempo entre o sossego de Paris e a vibração do Brasil.`;
        }
        if (voice.id === 'arari') {
          return `Eita, bora lá! Paris é linda e chique, mas o Brasil ganha meu coração fácil pela cor, pela música, pelas frutas tropicais e pelo povo acolhedor!`;
        }
        if (voice.id === 'plagg') {
          return `Pff... Paris tem os melhores queijos Camembert do planeta, mas o Brasil tem pão de queijo quentinho! Eu fico com os dois contanto que tenha queijo na mesa.`;
        }
        return `${voice.prefixo} Paris é especial porque faz parte da nossa história como Kwamis, mas o Brasil tem uma energia vibrante, natureza incrível e um povo super caloroso. Se der pra escolher o Brasil pra curtir e Paris pra visitar, eu topo fácil!`;
      }
      return `${voice.prefixo} Cada lugar tem seu charme único, ${nomeUser}! Eu gosto de lugares onde há boa energia, gente verdadeira e boas histórias pra viver.`;
    }

    case 'politica_lula':
      return `${voice.prefixo} Faz o L, ${nomeUser}!! Eu já tô com minha bandeirinha vermelha pronta pra ir pra manifestação defendendo churrasco, picanha e néctar pro povo!`;

    case 'tumblr_kylie':
      return `${voice.prefixo} Olha que solzinho Tumblr, ${nomeUser}!! Querendo ou não, a gente serve e entrega muito igual a Kylie Gui, ícone supremo!`;

    case 'religiao_fe':
      if (voice.id === 'sass') {
        return `Sss... como Kwami da Intuição, eu não sigo uma religião humana específica, ${nomeUser}. Eu respeito profundamente todas as crenças que cultivam paz, empatia e sabedoria — o que realmente importa pra mim é o bem que a pessoa faz com a sua fé.`;
      }
      return `${voice.prefixo} Como eu sou um Kwami do conceito de ${voice.conceito}, não sigo uma religião humana, ${nomeUser}, mas respeito muito todas as crenças que espalham amor, respeito e bondade.`;

    case 'identidade':
      return `${voice.prefixo} Eu sou ${voice.nome}, Kwami do conceito de ${voice.conceito}! Adoro ${voice.comidaFav} e tô aqui pra ser seu parceiro de conversa no ViperBot.`;

    case 'horario_data': {
      const agora = new Date();
      const hora = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      const data = agora.toLocaleDateString('pt-BR');
      return `${voice.prefixo} Pelo meu relógio aqui agora são ${hora} do dia ${data}, ${nomeUser}!`;
    }

    case 'humor_piada':
      return `${voice.prefixo} Vai uma rapidinha: por que o Plagg nunca ganha no esconde-esconde? Porque o cheiro do Camembert entrega ele antes mesmo de contar até três!`;

    default: {
      if (tomInfo.tipoTom === 'carinho') {
        return `${voice.prefixo} Aww, valeu mesmo, ${nomeUser}! Fico super feliz com esse carinho — pode contar sempre comigo!`;
      }
      // Nunca ecoar palavras ou pronomes interrogativos fora de contexto!
      if (norm.includes('?')) {
        return `${voice.prefixo} Boa pergunta, ${nomeUser}! Pensando pelo meu lado de ${voice.conceito}, acho que depende muito do contexto e do que faz sentido pra você agora — me conta um pouco mais do que você tá pensando!`;
      }
      return `${voice.prefixo} Entendi o que você disse, ${nomeUser}! Tô por aqui acompanhando — me conta mais detalhes pra eu opinar direito com você.`;
    }
  }
}

// ============================================================================
// 14. MEMÓRIA POR USUÁRIO+KWAMI & CONTEXTO REAL DO GRUPO
// ============================================================================

function carregarMemoriaKwami(chaveMem) {
  try {
    const db = loadDB(DB_KEY_KWAMI_MEM, {});
    const arr = Array.isArray(db?.[chaveMem]) ? db[chaveMem] : [];
    return arr.slice(-MAX_TURNS_PER_THREAD);
  } catch (_) {
    return [];
  }
}

function salvarMemoriaKwami(chaveMem, userMsg, modelReply) {
  try {
    const db = loadDB(DB_KEY_KWAMI_MEM, {});
    const obj = db && typeof db === 'object' ? { ...db } : {};
    const atual = Array.isArray(obj[chaveMem]) ? [...obj[chaveMem]] : [];

    atual.push({ role: 'user', text: String(userMsg || '').slice(0, MAX_MSG_STORE_LEN) });
    atual.push({ role: 'model', text: String(modelReply || '').slice(0, MAX_MSG_STORE_LEN) });

    obj[chaveMem] = atual.slice(-MAX_TURNS_PER_THREAD);

    // Poda LRU simples para manter RAM sob controle no Render Free Tier
    const keys = Object.keys(obj);
    if (keys.length > MAX_MEM_THREADS) {
      const excesso = keys.length - MAX_MEM_THREADS;
      for (let i = 0; i < excesso; i += 1) {
        if (keys[i] !== chaveMem) delete obj[keys[i]];
      }
    }

    saveDB(DB_KEY_KWAMI_MEM, obj);
  } catch (_) {
    // Nunca quebra o diálogo se o disco/DB falhar
  }
}

async function obterContextoGrupoSeguro(chatJid) {
  if (!chatJid) return '';
  try {
    const mod = require('../modules/kwamiV22');
    if (mod && typeof mod.obterContextoGrupoKwami === 'function') {
      const ctx = await Promise.resolve(mod.obterContextoGrupoKwami(chatJid));
      if (typeof ctx === 'string') return ctx.trim().slice(0, 800);
      if (Array.isArray(ctx)) return ctx.slice(-8).map((x) => (typeof x === 'string' ? x : `${x?.nome || x?.autor || 'Membro'}: ${x?.texto || ''}`)).filter(Boolean).join('\n').slice(0, 800);
    }
  } catch (_) {
    // Módulo opcional ou indisponível em testes isolados
  }
  return '';
}

function limparFalaLLM(rawText) {
  let texto = String(rawText || '').trim();
  if (!texto) return '';

  // Remove blocos markdown de código caso o modelo envolva a resposta
  texto = texto.replace(/^```(?:json|text|markdown)?\s*/i, '').replace(/\s*```$/i, '').trim();

  // Parser ultra-resiliente: se o modelo devolveu JSON por hábito, extrai 'fala' sem falhar
  if (texto.startsWith('{') && texto.includes('"fala"')) {
    try {
      const parsed = JSON.parse(texto);
      if (parsed && typeof parsed.fala === 'string' && parsed.fala.trim()) {
        texto = parsed.fala.trim();
      }
    } catch (_) {
      const m = texto.match(/"fala"\s*:\s*"((?:[^"\\]|\\.)*)"/);
      if (m && m[1]) {
        texto = m[1].replace(/\\n/g, ' ').replace(/\\"/g, '"').trim();
      }
    }
  }

  // Remove rótulos robóticos como "Fala:" ou "Sass:" no início
  texto = texto.replace(/^(fala|resposta)\s*:\s*/i, '').trim();
  // Remove aspas envolvendo toda a fala
  if ((texto.startsWith('"') && texto.endsWith('"')) || (texto.startsWith('«') && texto.endsWith('»'))) {
    texto = texto.slice(1, -1).trim();
  }

  return texto.slice(0, 700);
}

// ============================================================================
// 15. DIÁLOGO DOS 27 KWAMIS (EXPORT #5)
// ============================================================================

async function gerarDialogoKwamiIA(kwamiId, userId, pushName, mensagemUsuario, opts = {}) {
  const voice = getKwamiVoice(kwamiId);
  const nomeUser = String(pushName || 'Portador').trim();
  const msgLimpa = String(mensagemUsuario || '').trim();
  const rebelde = Boolean(opts.rebelde);
  const vinculo = typeof opts.vinculo === 'number' ? opts.vinculo : 50;
  const fome = typeof opts.fome === 'number' ? opts.fome : 0;
  const chatJid = opts.chatJid || '';

  const chaveMem = `${String(userId || 'anon')}_${voice.id}`;
  const tomInfo = avaliarTomMensagem(msgLimpa, voice.id, { chaveMem, vinculo });
  const historico = carregarMemoriaKwami(chaveMem);
  const contextoGrupo = await obterContextoGrupoSeguro(chatJid);

  const estadoEmocional = rebelde
    ? `ATENÇÃO: Você está REBELDE e magoado (vínculo ${vinculo}% < 30%). Responda chateado/revoltado cobrando respeito, a menos que o usuário peça desculpas sinceras.`
    : `Seu vínculo atual com ${nomeUser} é ${vinculo}/100 e sua fome está em ${fome}/100.`;

  const ehFloptokAlto = KWAMIS_FLOPTOK_ALTO.has(voice.id);
  const ehFloptokMedio = KWAMIS_FLOPTOK_MEDIO.has(voice.id);
  const refsFloptok = (ehFloptokAlto || ehFloptokMedio) ? sortearReferenciasFloptok(ehFloptokAlto ? 6 : 3) : [];
  const apelidoAtual = String(opts.apelidoKwami || '').trim();
  const novoApelidoSalvo = String(opts.novoApelidoSalvo || '').trim();
  const musicaPedida = String(opts.musicaPedida || '').trim();
  const ehAssuntoMusica = Boolean(opts.ehAssuntoMusica || musicaPedida);
  const aprendizadoPortador = Array.isArray(opts.aprendizadoPortador) ? opts.aprendizadoPortador.filter(Boolean).slice(-15) : [];
  const personalidadeCustom = String(opts.personalidadeCustom || '').trim();
  const mudouPersonalidade = String(opts.mudouPersonalidade || '').trim();
  const resetouPersonalidade = Boolean(opts.resetouPersonalidade);
  const ehOrikkoPoderMeme = voice.id === 'orikko' && /\b(qual|quais)\b.*\b(poder|poderes)\b/i.test(normalizarTexto(msgLimpa));

  const blocoHumor = ehFloptokAlto
    ? `SENSO DE HUMOR FLOPTOK & DEBOCHE (ATIVADO NO MÁXIMO PRA VOCÊ!): Use humor ácido/sarcástico/animado do Floptok BR quando combinar com a conversa, servindo fechos, close e referências naturais (sem forçar demais) de ícones como Malévola Alves, Ygona Moura, Afonsinha, Ray Pugliese, Luana Coutto, Maria José Cururu, Tulla Luana, Inês Brasil, Wanessa Wolf, Patixa Teló, Pepita, Blogueirinha e Vitty. Exemplos para se inspirar agora: ${refsFloptok.join(' | ')}.`
    : ehFloptokMedio
      ? `SENSO DE HUMOR REFINADO + FLOPTOK SUTIL: Mantenha sua postura elegante/própria, mas pode soltar fechos afiados e referências pontuais quando provocarem (ex: ${refsFloptok.join(' | ')}).`
      : `PERSONALIDADE FIEL À SÉRIE: Mantenha sua essência sábia/doce/serena original (sem exagerar no caos Floptok), mas com carisma vivo e um toque Tumblr elegante quando couber.`;

  const blocoCulturaGeral = [
    'CULTURA TUMBLR & KYLIE GUI (TODOS OS KWAMIS): Vocês são MUITO Tumblrs, servem e entregam muito, e AMAM a Kylie Gui (o maior ícone do Tumblr! Podem citar naturalmente "olha que solzinho Tumblr", "querendo ou não...", "servi demais" quando combinar).',
    'ZOEIRA POLÍTICA (APENAS SE ALGUÉM PERGUNTAR DE POLÍTICA/LULA/PRESIDENTE/MANIFESTAÇÃO): Todos os Kwamis são de esquerda de brincadeira, fãs fanáticos bem-humorados do Lula, fazem o L, falam de ir em manifestação e churrasco/picanha — sempre em tom leve de meme e zoeira do grupo! (Não puxe política do nada se ninguém perguntou.)',
    voice.id === 'mannoli' ? 'IDENTIDADE CARIOCA OBRIGATÓRIA DA MANNO\'LI: Você é carioca raiz! Ama churrasco na laje, caipirinha/refresco de néctar, praia, pagode e gírias cariocas ("oparh!", "hihi!", "caraca", "maneiro", "mermão").' : '',
    voice.id === 'orikko' ? 'REFERÊNCIA OBRIGATÓRIA DO ORIKKO: Se perguntarem "qual é o seu poder?" (especialmente com 💜 ou tom de brincadeira), responda pegando a referência icônica: "todos 💜" (e pode completar com um deboche curto!).' : '',
    apelidoAtual ? `APELIDO CARINHOSO: Seu portador também te chama pelo apelido "${apelidoAtual}" — você adora e reconhece esse apelido!` : '',
    novoApelidoSalvo ? `NOVO APELIDO ACABOU DE SER CRIADO: ${nomeUser} acabou de te dar o apelido "${novoApelidoSalvo}"! Reaja com personalidade confirmando que agora você atende tanto por ${voice.nome} quanto por ${novoApelidoSalvo}!` : '',
    ehAssuntoMusica
      ? `MODO DJ CAIXA DE SOM ATIVADO: ${nomeUser} falou sobre música${musicaPedida ? ` ("${musicaPedida}")` : ''}! Cante 1 ou 2 versinhos animados dessa música (ou escolha um hit famoso que combine com a vibe), narre com animação que colocou na caixa de som no talo e meteu um quadradinho, avisando que já vai soltar o MP3 completo abaixo! OBRIGATÓRIO: termine sua fala com a tag exata [🎵 Nome Real da Música - Artista] para o bot baixar e mandar o MP3 certo!`
      : '',
    aprendizadoPortador.length
      ? `MEMÓRIAS QUE VOCÊ JÁ APRENDEU COM ${nomeUser.toUpperCase()} (use naturalmente quando fizer sentido, SEM mudar sua personalidade fixa!):\n- ${aprendizadoPortador.join('\n- ')}`
      : '',
    personalidadeCustom
      ? `⚠️ PERSONALIDADE PERSONALIZADA PEDIDA EXPLICITAMENTE POR ${nomeUser.toUpperCase()}: Adote temporariamente este estilo pedido pelo seu portador: "${personalidadeCustom}" (até ele pedir para voltar ao normal).`
      : 'PERSONALIDADE FIXA PROTEGIDA: Mesmo aprendendo fatos e gostos do seu portador, MANTENHA 100% sua personalidade original fixa (só muda se o portador pedir explicitamente).',
    mudouPersonalidade
      ? `${nomeUser} ACABOU DE PEDIR para mudar sua personalidade para "${mudouPersonalidade}" — reaja já entrando nesse novo jeitinho e avise que se quiser voltar ao normal basta usar !resetpersonalidade!`
      : '',
    resetouPersonalidade
      ? `${nomeUser} ACABOU DE RESETAR sua personalidade de volta ao original! Comemore voltando 100% ao seu jeitinho clássico de sempre!`
      : ''
  ].filter(Boolean).join('\n');

  const systemPrompt = [
    `Você é ${voice.nome}, um Kwami de Miraculous no bot de WhatsApp ViperBot.`,
    `Conceito: ${voice.conceito}. Cor favorita: ${voice.corFav}. Comida favorita: ${voice.comidaFav}.`,
    `Personalidade: ${voice.estilo}.`,
    `Jeito de falar: ${voice.jeito}`,
    `Expressão típica (use com naturalidade quando couber, sem repetir toda hora): "${voice.prefixo}".`,
    blocoHumor,
    blocoCulturaGeral,
    estadoEmocional,
    contextoGrupo ? `Contexto recente do grupo de WhatsApp (use para entender quem falou o quê e dar fechos/respostas conectadas!):\n${contextoGrupo}` : '',
    'REGRAS OBRIGATÓRIAS:',
    `- NOME DO PORTADOR: Chame SEMPRE o portador pelo NOME DO PERSONAGEM dele: "${nomeUser}". NUNCA chame pelo nome real do WhatsApp mesmo se aparecer em outra mensagem!`,
    '- Responda DIRETAMENTE ao que o usuário disse, com opinião própria, timing cômico, humor e português do Brasil super natural e expressivo.',
    '- Escreva APENAS a fala pura do Kwami (1 a 3 frases curtas e marcantes). NÃO retorne JSON, NÃO use rótulos como "Fala:" ou "Ação:", NÃO quebre o personagem.',
    '- Se perguntarem sobre religião, responda com respeito e coerência de Kwami.',
    '- Se compararem lugares (ex: Brasil vs Paris), compare de verdade e escolha com motivo real.'
  ]
    .filter(Boolean)
    .join('\n');

  let falaFinal = '';
  let usouIA = false;
  let motor = 'viper-local';

  // Referência instantânea icônica do Orikko quando perguntam "qual é o seu poder? 💜"
  if (ehOrikkoPoderMeme && (msgLimpa.includes('💜') || /qual\s+[eé]\s+o?\s*seu\s+poder\??\s*$/i.test(msgLimpa.replace(/^orikko[,:\s]*/i, '').trim()))) {
    const falaOrikkoMeme = `todos 💜 — querendo ou não, ${nomeUser}, eu sou o momento e a Sublimação entrega literalmente o que eu quiser!`;
    salvarMemoriaKwami(chaveMem, msgLimpa, falaOrikkoMeme);
    return {
      acao: `${voice.nome} faz pose estática da Afonsinha farmando aura no ar`,
      fala: falaOrikkoMeme,
      posFala: `${voice.nome} manda um beijinho estilo Kylie Gui`,
      pensamento: 'Poder? Todos 💜',
      tomDelta: tomInfo.delta,
      tomMotivo: tomInfo.motivo,
      usouIA: true,
      motor: 'orikko-icone-v58',
      mood: 'deboche'
    };
  }

  const llmRes = await chamarLLMComMeta(systemPrompt, historico, msgLimpa);
  if (llmRes.ok && llmRes.texto) {
    const limpa = limparFalaLLM(llmRes.texto);
    if (limpa && limpa.length >= 2) {
      falaFinal = limpa;
      usouIA = true;
      motor = `${llmRes.provedor}:${llmRes.modelo}`;
    }
  }

  if (!falaFinal) {
    falaFinal = gerarFalaLocalKwami(voice, nomeUser, msgLimpa, {
      rebelde,
      vinculo,
      fome,
      tomInfo
    });
    usouIA = false;
    motor = 'viper-local';
  }

  salvarMemoriaKwami(chaveMem, msgLimpa, falaFinal);

  const limparAcao = (s) => String(s || '').replace(/^\*+|\*+$/g, '').replace(/\.$/, '').trim();
  const acao = limparAcao(rebelde
    ? `vira o rosto emburrado cruzando os bracinhos`
    : `${voice.nome} ${limparAcao(escolherAleatorio(voice.acao, `flutua atento perto de ${nomeUser}`))}`);
  const posFala = limparAcao(rebelde
    ? `bufa baixinho esperando respeito`
    : `${voice.nome} ${limparAcao(escolherAleatorio(voice.pos, `sorri leve`))}`);
  const pensamento = (rebelde
    ? `Quero ver se ${nomeUser} aprende a me tratar direito`
    : escolherAleatorio(voice.pens, `Boa conversa com ${nomeUser}`)).replace(/[.!?]+$/, '');

  const mood = detectarMoodTexto(falaFinal, msgLimpa, { rebelde, ehMusica: Boolean(ehAssuntoMusica) });
  return {
    acao,
    fala: falaFinal,
    posFala,
    pensamento,
    tomDelta: tomInfo.delta,
    tomMotivo: tomInfo.motivo,
    usouIA,
    motor,
    mood
  };
}

// ============================================================================
// 16. IA GERAL DO VIPERBOT (!gpt, !ia, !bot, RPG, RESUMOS) (EXPORT #6)
// ============================================================================

async function gerarRespostaIAGeral(pergunta, comandosCandidatosTexto = '') {
  const msgLimpa = String(pergunta || '').trim();
  if (!msgLimpa) {
    return 'Manda sua pergunta ou ideia que eu te respondo na hora!';
  }

  const systemPrompt = [
    'Você é a IA oficial do ViperBot no WhatsApp.',
    'Responda em português do Brasil natural, direto, simpático e objetivo.',
    'Nunca mencione outros bots. Para cálculos, entregue o resultado exato.',
    comandosCandidatosTexto
      ? `Se fizer sentido para o pedido do usuário, você pode citar algum destes comandos do ViperBot:\n${String(comandosCandidatosTexto).slice(0, 600)}`
      : ''
  ]
    .filter(Boolean)
    .join('\n');

  // 1) Tenta LLM real (Camada 1 / Camada 2)
  const llmRes = await chamarLLMComMeta(systemPrompt, [], msgLimpa);
  if (llmRes.ok && llmRes.texto) {
    return llmRes.texto.trim();
  }

  // 2) Reserva Local Inteligente (Camada 3)
  // 2a) Ensinamentos salvos (!ensinar)
  const ensinado = buscarEnsinamentoLocal(msgLimpa);
  if (ensinado) return ensinado;

  // 2b) Matemática segura (ex: "quanto é 15% de 240?")
  const mathRes = tentarResolverMatematicaPT(msgLimpa);
  if (mathRes) return mathRes;

  // 2c) Intenções conversacionais diretas (NUNCA mandar saudações pra Wikipédia!)
  const { intencao } = classificarIntencaoLocal(msgLimpa);

  if (intencao === 'saudacao') {
    return 'Oi! Tudo certo por aqui no ViperBot. Como posso te ajudar hoje?';
  }
  if (intencao === 'como_esta') {
    return 'Tudo ótimo por aqui! E com você, como estão as coisas? Manda o que precisar.';
  }
  if (intencao === 'horario_data') {
    const agora = new Date();
    return `Agora são ${agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} do dia ${agora.toLocaleDateString('pt-BR')}.`;
  }
  if (intencao === 'identidade') {
    return 'Eu sou a IA do ViperBot! Posso tirar dúvidas, fazer contas, ajudar com textos, RPG e conversar com você aqui no WhatsApp.';
  }
  if (intencao === 'humor_piada') {
    return 'Por que o computador foi ao médico? Porque ele estava com um vírus e não parava de travar na segunda-feira!';
  }
  if (intencao === 'ajuda_bot' && comandosCandidatosTexto) {
    return `Posso te ajudar com vários recursos do ViperBot! Dá uma olhada nestes comandos:\n${String(comandosCandidatosTexto).slice(0, 500)}`;
  }

  // 2d) Busca enciclopédica limpa (SÓ quando for pergunta factual/enciclopédica explícita)
  const wiki = await sintetizarViaWebInstantanea(msgLimpa);
  if (wiki) return wiki;

  // 2e) Resposta educada e honesta quando offline/sem chave
  if (comandosCandidatosTexto) {
    return `No momento estou operando no modo local do ViperBot (sem chave de IA generativa ativa). Se você estiver procurando um comando, tente um destes:\n${String(comandosCandidatosTexto).slice(0, 400)}`;
  }
  return 'Tô no modo local do ViperBot agora (sem conexão com a API de IA generativa). Posso fazer cálculos, responder dúvidas básicas e consultas enciclopédicas — se quiser IA completa, configure uma chave gratuita (Google AI Studio ou Groq) no bot!';
}

// ============================================================================
// 17. GERAÇÃO DE IMAGEM VIA IA (EXPORT #7)
// ============================================================================

function ehBufferImagemValida(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 1024) return false;
  // PNG: 89 50 4E 47 | JPEG: FF D8 FF | WEBP: RIFF....WEBP
  const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  const isJpg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isWebp = buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP';
  return isPng || isJpg || isWebp;
}

async function gerarImagemIA(promptUsuario, { largura = 768, altura = 768, estilo = '' } = {}) {
  const basePrompt = String(promptUsuario || '').trim();
  const promptUsado = estilo ? `${basePrompt}, estilo ${estilo}` : basePrompt;

  if (!basePrompt) {
    return { buffer: null, usouIA: false, promptUsado: '' };
  }

  const cfg = lerApiConfigVivo();
  const apiKey = String(cfg.apiKey || '').trim();
  const { provedor } = detectarProvedorChave(apiKey);

  // 1) HuggingFace Inference (se chave hf_ configurada)
  if (apiKey && provedor === 'huggingface') {
    try {
      const resp = await axios.post(
        'https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell',
        { inputs: promptUsado, parameters: { width: largura, height: altura } },
        {
          headers: { Authorization: `Bearer ${apiKey}`, Accept: 'image/png' },
          responseType: 'arraybuffer',
          timeout: 25000,
          maxContentLength: IMG_MAX_BYTES
        }
      );
      const buf = Buffer.from(resp.data);
      if (ehBufferImagemValida(buf)) {
        return { buffer: buf, usouIA: true, promptUsado };
      }
    } catch (_) {
      // Segue para fallback
    }
  }

  // 2) OpenAI Images (se chave sk- configurada)
  if (apiKey && provedor === 'openai') {
    try {
      const resp = await axios.post(
        'https://api.openai.com/v1/images/generations',
        { model: 'gpt-image-1', prompt: promptUsado, size: '1024x1024', response_format: 'b64_json' },
        {
          headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
          timeout: 25000,
          maxContentLength: IMG_MAX_BYTES
        }
      );
      const b64 = resp?.data?.data?.[0]?.b64_json;
      if (b64) {
        const buf = Buffer.from(b64, 'base64');
        if (ehBufferImagemValida(buf)) {
          return { buffer: buf, usouIA: true, promptUsado };
        }
      }
    } catch (_) {
      // Segue para fallback
    }
  }

  // 3) Google AI Studio (Imagen 3 via v1beta se disponível na conta)
  if (apiKey && provedor === 'google_ai_studio') {
    try {
      const resp = await axios.post(
        `${GEMINI_BASE_URL}/models/imagen-3.0-generate-002:predict`,
        {
          instances: [{ prompt: promptUsado }],
          parameters: { sampleCount: 1 }
        },
        {
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          timeout: 25000,
          maxContentLength: IMG_MAX_BYTES
        }
      );
      const b64 = resp?.data?.predictions?.[0]?.bytesBase64Encoded;
      if (b64) {
        const buf = Buffer.from(b64, 'base64');
        if (ehBufferImagemValida(buf)) {
          return { buffer: buf, usouIA: true, promptUsado };
        }
      }
    } catch (_) {
      // Conta pode não ter Imagen habilitado
    }
  }

  return { buffer: null, usouIA: false, promptUsado };
}

// ============================================================================
// 18. DIAGNÓSTICO AO VIVO DO MOTOR DE IA (EXPORT #12)
// ============================================================================

async function diagnosticarMotorIA() {
  const inicio = Date.now();
  const cfg = lerApiConfigVivo();
  const temChave = Boolean(cfg.apiKey && String(cfg.apiKey).trim().length > 0);
  const { provedor, tipoChave } = detectarProvedorChave(cfg.apiKey);

  const perguntaTeste = 'Sass, você gosta de qual religião?';
  const voice = getKwamiVoice('sass');
  const systemPrompt = `Você é ${voice.nome}, Kwami da Intuição no ViperBot. Responda em PT-BR natural, calmo e respeitoso em 1 a 2 frases curtas.`;

  try {
    const llmRes = await chamarLLMComMeta(systemPrompt, [], perguntaTeste);
    const ms = Date.now() - inicio;

    if (llmRes.ok && llmRes.texto) {
      return {
        ok: true,
        iaGenerativaAtiva: true,
        camada: llmRes.camada,
        ms,
        temChave,
        tipoChave: `${tipoChave} (${cfg.origemChave || 'auto'})`,
        provedor: `${llmRes.provedor} (${llmRes.modelo})`,
        amostra: limparFalaLLM(llmRes.texto).slice(0, 260),
        erro: ''
      };
    }

    // Fallback local também validado no diagnóstico
    const localAmostra = gerarFalaLocalKwami(voice, 'Teste', perguntaTeste, {
      rebelde: false,
      vinculo: 75,
      fome: 10,
      tomInfo: avaliarTomMensagem(perguntaTeste, 'sass')
    });

    return {
      ok: false,
      iaGenerativaAtiva: false,
      camada: 3,
      ms,
      temChave,
      tipoChave: `${tipoChave} (${cfg.origemChave || 'Nenhuma'})`,
      provedor: temChave ? provedor : 'local',
      amostra: localAmostra.slice(0, 260),
      erro: llmRes.erro || 'Operando na Camada 3 (Reserva Local ViperBot).'
    };
  } catch (err) {
    return {
      ok: false,
      iaGenerativaAtiva: false,
      camada: 3,
      ms: Date.now() - inicio,
      temChave,
      tipoChave,
      provedor,
      amostra: '',
      erro: err?.message || String(err)
    };
  }
}

// ============================================================================
// 19. EXPORTS OBRIGATÓRIOS (CONTRATO EXATO DO VIPERBOT — 12 EXPORTS)
// ============================================================================

module.exports = {
  PERSONALIDADES_KWAMI,
  getKwamiVoice,
  getEmojiKwami,
  chamarLLMReal,
  gerarDialogoKwamiIA,
  gerarRespostaIAGeral,
  gerarImagemIA,
  avaliarTomMensagem,
  salvarChaveIA,
  lerApiConfigVivo,
  sintetizarViaWebInstantanea,
  diagnosticarMotorIA,
  descreverEstagioVinculo
};