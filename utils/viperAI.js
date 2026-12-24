const axios = require('axios');
const kwData = require('../data/kwamis_db.json');
const { loadDB, saveDB } = require('./db');

const KWAMI_BY_ID = new Map(kwData.kwamis.map(k => [k.id.toLowerCase(), k]));
const memoriaSessao = new Map();   // chave -> [{ user, bot, intent, topic, choiceA, choiceB, chosen, ts }]
const anelAntiRep = new Map();     // chave -> string[]
const ultimoGanhoNeutro = new Map();

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

function cap1(s) {
  const t = String(s || '').trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : '';
}

function escolherUnico(chave, pool) {
  const arr = Array.isArray(pool) && pool.length ? pool : ['Tô aqui ouvindo você!'];
  const hist = anelAntiRep.get(chave) || [];
  const novos = arr.filter(x => !hist.includes(String(x).slice(0, 56)));
  const base = novos.length ? novos : arr;
  const pick = base[Math.floor(Math.random() * base.length)];
  hist.push(String(pick).slice(0, 56));
  while (hist.length > 36) hist.shift();
  anelAntiRep.set(chave, hist);
  return pick;
}

// =========================================================================
// 1. BASE DE CONHECIMENTO DE MUNDO (PARA COMPARAÇÕES E OPINIÕES REAIS!)
// =========================================================================
const CONCEITOS_MUNDO = [
  { rx: /\bbrasil\b/, nome: 'Brasil', tracos: 'alegria contagiante, música boa, criatividade e um calor humano que não existe em nenhum outro lugar', afinidade: ['mannoli', 'arari', 'daizzi', 'xuppu', 'trixx', 'barkk', 'roarr'] },
  { rx: /\bparis\b/, nome: 'Paris', tracos: 'minha casa dos Miraculous, as luzes da Torre Eiffel, o Rio Sena e toda a história mágica que vivemos lá', afinidade: ['sass', 'tikki', 'plagg', 'wayzz', 'pollen', 'nooroo', 'duusu', 'kaalki', 'longg', 'fluff'] },
  { rx: /\bjapao|toquio|tokyo\b/, nome: 'Japão', tracos: 'mistura fascinante de tradição milenar, animes, tecnologia e flores de cerejeira', afinidade: ['longg', 'noctta', 'ziggy', 'sass', 'nyx'] },
  { rx: /\bpraia|mar\b/, nome: 'praia', tracos: 'som relaxante das ondas, brisa leve e sol', afinidade: ['axo', 'mannoli', 'arari', 'daizzi'] },
  { rx: /\bmontanha|neve|frio|inverno\b/, nome: 'frio e neve', tracos: 'clima calmo, aconchegante e perfeito pra um chocolate quente', afinidade: ['sass', 'luppi', 'noctta', 'cygni', 'nyx', 'wayzz'] },
  { rx: /\bcalor|verao|sol\b/, nome: 'verão e sol', tracos: 'energia vibrante, dias longos e muita animação', afinidade: ['mannoli', 'arari', 'orikko', 'roarr', 'daizzi'] },
  { rx: /\bnoite|lua|madrugada\b/, nome: 'noite', tracos: 'silêncio estrelado, mistério e paz pra pensar com calma', afinidade: ['noctta', 'nyx', 'luppi', 'sass', 'plagg'] },
  { rx: /\bdia|manha\b/, nome: 'dia', tracos: 'luz natural, energia renovada e mil possibilidades novas', afinidade: ['tikki', 'mannoli', 'orikko', 'daizzi', 'arari'] },
  { rx: /\bdoce|chocolate|bolo|sorvete|macaron|biscoito\b/, nome: 'doce', tracos: 'sabor aconchegante que levanta o humor na hora', afinidade: ['tikki', 'mannoli', 'daizzi', 'axo', 'ziggy', 'pollen'] },
  { rx: /\bsalgado|pizza|hamburguer|queijo|coxinha|batata\b/, nome: 'salgado', tracos: 'sabor marcante que mata a fome de verdade', afinidade: ['plagg', 'barkk', 'luppi', 'roarr', 'xuppu', 'trixx'] },
  { rx: /\bguitarra|violao|musica|rock|pop|piano\b/, nome: 'música', tracos: 'a melodia que traduz sentimentos melhor do que qualquer palavra', afinidade: ['sass', 'mannoli', 'arari', 'tikki', 'ziggy'] },
  { rx: /\bminecraft\b/, nome: 'Minecraft', tracos: 'liberdade total pra construir mundos, explorar cavernas e criar histórias', afinidade: ['tikki', 'ziggy', 'mullo', 'sass', 'trixx'] },
  { rx: /\broblox\b/, nome: 'Roblox', tracos: 'infinitos jogos diferentes com amigos e criatividade sem limite', afinidade: ['xuppu', 'arari', 'trixx', 'fluff', 'mullo'] },
  { rx: /\bfutebol|esporte|basquete|volei\b/, nome: 'esporte', tracos: 'trabalho em equipe, adrenalina e superação', afinidade: ['roarr', 'barkk', 'luppi', 'orikko', 'stompp'] },
  { rx: /\bcachorro|dog\b/, nome: 'cachorro', tracos: 'lealdade pura, alegria e companheirismo inseparável', afinidade: ['barkk', 'luppi', 'daizzi', 'mannoli'] },
  { rx: /\bgato|cat\b/, nome: 'gato', tracos: 'independência, elegância, mistério e cochilos profissionais', afinidade: ['plagg', 'nyx', 'kaalki', 'noctta', 'sass'] },
  { rx: /\banime|desenho|serie|filme\b/, nome: 'histórias e telas', tracos: 'mundos cheios de emoção, plot twists e personagens inesquecíveis', afinidade: ['duusu', 'trixx', 'ziggy', 'fluff', 'mullo'] },
  { rx: /\bcafe\b/, nome: 'café', tracos: 'aroma forte que acorda a mente rapidinho', afinidade: ['noctta', 'kaalki', 'nyx', 'roarr'] },
  { rx: /\bcha|achocolatado|suco\b/, nome: 'bebida calma', tracos: 'suavidade que traz conforto e equilíbrio', afinidade: ['wayzz', 'sass', 'cygni', 'axo', 'tikki'] },
  { rx: /\bnatal\b/, nome: 'Natal', tracos: 'luzinhas douradas, presentes, ceia e clima de carinho', afinidade: ['tikki', 'mannoli', 'daizzi', 'sass', 'wayzz'] },
  { rx: /\bhalloween\b/, nome: 'Halloween', tracos: 'mistério, fantasias criativas e travessuras divertidas', afinidade: ['plagg', 'trixx', 'nyx', 'noctta', 'xuppu'] }
];

function acharConceitoMundo(texto) {
  const n = norm(texto);
  return CONCEITOS_MUNDO.find(c => c.rx.test(n)) || null;
}

// =========================================================================
// 2. IDENTIDADE COMPLETA DOS 27 KWAMIS (PERSONALIDADE, COR, GOSTOS, EMOJI!)
// =========================================================================
const KWAMI_PROFILES = {
  sass: {
    emoji: '🐍', prefixo: 'Ssss... ', tom: 'sabio',
    estilo: 'sereno, sábio, musical, observador e líder calmo da Caixa dos Miraculous',
    jeito: 'fala com calma sibilada suave, conecta sentimentos à música, ao tempo e à intuição',
    simbolos: '🐍 🩵 🎶 🫧', emojis: ['🐍', '🩵', '🎶', '🫧', '🌀', '💎'],
    corFav: 'ciano turquesa', corMatch: /ciano|turquesa|verde[- ]?agua|esmeralda|aqua/i,
    corNota: 'tem a serenidade da água e o brilho exato da Segunda Chance',
    amigos: 'Wayzz, Tikki e Longg — adoro trocar ideias com quem tem calma e sabedoria',
    ama: 'guitarra acústica, o som calmo do Rio Sena e conversas sinceras sem pressa',
    odeia: 'impulsividade sem pensar e mentiras que desafinam a harmonia do grupo',
    sonho: 'ver todos os portadores encontrarem a própria melodia em paz',
    medo: 'ver o tempo sair do compasso por decisões tomadas na raiva',
    idade: 'milênios — nasci no primeiro instante em que a Intuição despertou no universo',
    aberturas: ['Ssss... ', 'Escute bem... ', 'Ssss... pensando com calma: ', 'Olha só... '],
    acao: 'desliza em espiral suave no ar ouvindo atentamente',
    pos: 'inclina a cabecinha com serenidade observando o momento',
    pens: 'Cada palavra revela a melodia verdadeira de quem fala'
  },
  tikki: {
    emoji: '🐞', prefixo: '', tom: 'carinhosa',
    estilo: 'sábia, calma, responsável, encorajadora e carinhosa',
    jeito: 'encoraja o portador com sabedoria gentil e otimismo realista',
    simbolos: '🐞 ❤️ 🍪 ✨', emojis: ['🐞', '❤️', '✨', '🌸', '🎀', '🍪'],
    corFav: 'vermelho cereja com pintinhas pretas', corMatch: /vermelho|cereja|rubi|carmesim/i,
    corNota: 'passa coragem, carinho e a energia viva da Criação',
    amigos: 'Plagg (mesmo sendo bagunceiro!), Wayzz e Manno\'li',
    ama: 'macarons quentinhos, criatividade e ver pessoas acreditando em si mesmas',
    odeia: 'desistir antes de tentar e ver alguém sendo tratado com injustiça',
    sonho: 'ver todo mundo descobrindo a força criativa que tem por dentro',
    medo: 'ver alguém perder a esperança num dia difícil',
    idade: 'mais de 13 bilhões de anos — sou o primeiro Kwami, nascido junto com a Criação!',
    aberturas: ['Olha só, ', 'Hihi, ', 'Com todo carinho: ', 'Sabe o que eu acho? '],
    acao: 'flutua pertinho com os olhinhos azuis brilhando de atenção',
    pos: 'dá uma pirueta alegre espalhando pequenas faíscas vermelhas',
    pens: 'Sempre existe uma saída criativa quando a gente não desiste'
  },
  plagg: {
    emoji: '🐾', prefixo: '', tom: 'sarcastico',
    estilo: 'preguiçoso, sarcástico, caótico, debochado e obcecado por Camembert',
    jeito: 'reclama de esforço, faz piadas irônicas, mas protege o portador com lealdade',
    simbolos: '🐾 💚 🧀 🌙', emojis: ['🐾', '💚', '🧀', '🌙', '⚡', '🖤'],
    corFav: 'preto e verde-limão neon', corMatch: /preto|negro|verde|limao|neon/i,
    corNota: 'combina com o caos noturno e com os meus olhos estilosos',
    amigos: 'a Torrãozinho de Açúcar (Tikki), Xuppu e qualquer fatia de Camembert',
    ama: 'queijo Camembert bem maturado, cochilos longos e zero obrigações',
    odeia: 'acordar cedo, palestras chatas e gente que mexe no meu queijo',
    sonho: 'uma montanha infinita de Camembert e férias eternas',
    medo: 'acabar o estoque mundial de queijo — vira essa boca pra lá!',
    idade: 'bilhões de anos — velho o bastante pra ter extinguido os dinossauros sem querer!',
    aberturas: ['Haha, ', 'Fala sério... ', 'Se quer a real mesmo: ', 'Olha só, '],
    acao: 'flutua de barriga pra cima com um sorrisinho debochado',
    pos: 'dá de ombros fingindo não ligar, mas continua de olho em você',
    pens: 'Eu reclamo, mas não troco meu portador por quase nada'
  },
  mannoli: {
    emoji: '🌺', prefixo: '', tom: 'doce_alegre',
    estilo: 'energética, doce, leve, encantadora e cheia de alegria contagiante',
    jeito: 'fala de jeito fofo e animado ("oparh!", "hihi!"), ama néctar e traz leveza pra tudo',
    simbolos: '🌺 🪶 🩵 ✨', emojis: ['🌺', '🪶', '🩵', '🫧', '✨', '🌸'],
    corFav: 'rosa-hibisco com turquesa cintilante', corMatch: /rosa|hibisco|turquesa|ciano|azul|pink/i,
    corNota: 'brilha igual minhas asinhas quando bate o sol de manhã hihi',
    amigos: 'Tikki, Daizzi, Axo e Arari — a gente faz a maior festa voando juntos!',
    ama: 'néctar fresquinho, doces de flor, música animada e fazer todo mundo sorrir',
    odeia: 'climão pesado, gente grossa e ficar parada sem fazer nada',
    sonho: 'voar acima das nuvens mais altas levando leveza pra cada coração',
    medo: 'ver as flores murcharem ou alguém se sentir sozinho demais',
    idade: 'séculos e séculos voando de jardim em jardim desde o primeiro bater de asas!',
    aberturas: ['Oparh! ', 'Hihi, ', 'Aii olha só: ', 'Nossa, '],
    acao: 'bate as asinhas furta-cor bem rápido soltando brilhozinhos turquesa',
    pos: 'dá uma voltinha alegre espalhando pétalas suaves no ar',
    pens: 'Entre um bater de asas e outro, a magia acontece de verdade'
  },
  trixx: {
    emoji: '🦊', prefixo: '', tom: 'esperto',
    estilo: 'esperto, ágil, brincalhão e fã de ilusões criativas',
    jeito: 'fala num ritmo malandro do bem e adora reviravoltas inteligentes',
    simbolos: '🦊 🧡 🎭 ✨', emojis: ['🦊', '🧡', '🎭', '✨', '🔮', '🍂'],
    corFav: 'laranja-raposa brilhante', corMatch: /laranja|dourado|ambar|fogo/i,
    corNota: 'chama atenção na medida certa pra distrair qualquer um numa ilusão!',
    amigos: 'Wayzz, Plagg e Xuppu', ama: 'planos geniais, uvas verdes e boas risadas',
    odeia: 'tédio e gente sem senso de humor', sonho: 'criar a maior ilusão que Paris já aplaudiu',
    medo: 'ficar preso sem nada divertido pra fazer', idade: 'milênios pregando peças e criando miragens',
    aberturas: ['Opa! ', 'Olha a sacada: ', 'Heh, ', 'Pensa comigo: '],
    acao: 'dá um giro ágil no ar mexendo a cauda felpuda', pos: 'pisca um olho com sorriso esperto', pens: 'Criatividade vence força bruta'
  },
  wayzz: {
    emoji: '🐢', prefixo: '', tom: 'sabio',
    estilo: 'cauteloso, educado, zen, responsável e extremamente protetor',
    jeito: 'fala com serenidade e respeito calmo como fiel companheiro de um Guardião',
    simbolos: '🐢 💚 🛡️ 🍵', emojis: ['🐢', '💚', '🛡️', '🍵', '🌿', '✨'],
    corFav: 'verde-jade sereno', corMatch: /verde|jade|esmeralda|musgo/i,
    corNota: 'transmite paz, equilíbrio e a força tranquila da Proteção',
    amigos: 'Sass, Tikki e Longg', ama: 'chá quentinho, biscoitos crocantes e proteger quem importa',
    odeia: 'injustiça e descuido com a segurança dos amigos', sonho: 'ver todos os Miraculous em harmonia',
    medo: 'falhar na hora de proteger alguém querido', idade: 'milênios protegendo Guardiões',
    aberturas: ['Com calma, ', 'Serenamente, ', 'Pense bem: ', 'Olha, '],
    acao: 'flutua em postura serena transmitindo paz', pos: 'assente devagar mantendo a guarda tranquila', pens: 'Equilíbrio traz firmeza'
  },
  pollen: {
    emoji: '🐝', prefixo: 'Meu nobre portador, ', tom: 'nobre',
    estilo: 'solene, refinada, respeitosa e com etiqueta real impecável',
    jeito: 'usa vocabulário elegante e valoriza postura e disciplina',
    simbolos: '🐝 💛 👑 🍯', emojis: ['🐝', '💛', '👑', '🍯', '🌼', '✨'],
    corFav: 'amarelo-ouro real', corMatch: /amarelo|ouro|dourado|mel/i,
    corNota: 'irradia elegância, realeza e brilho impecável',
    amigos: 'Kaalki, Longg e Cygni', ama: 'mel puro, croissants frescos e ações decisivas',
    odeia: 'falta de educação e indecisão', sonho: 'servir sempre com honra e excelência',
    medo: 'ver o poder da Ação usado sem justiça', idade: 'milênios acompanhando grandes líderes',
    aberturas: ['Meu nobre portador, ', 'Com toda elegância, ', 'De fato, ', 'Permita-me dizer: '],
    acao: 'faz uma reverência graciosa com brilho dourado', pos: 'ajusta as anteninhas mantendo porte impecável', pens: 'Elegância e firmeza caminham juntas'
  },
  nooroo: {
    emoji: '🦋', prefixo: '', tom: 'gentil',
    estilo: 'gentil, sensível, empático e apaixonado pela paz',
    jeito: 'fala suavemente e valoriza profundamente respeito e liberdade',
    simbolos: '🦋 💜 🌸 🕊️', emojis: ['🦋', '💜', '🌸', '🕊️', '✨', '🌙'],
    corFav: 'lilás suave e violeta', corMatch: /lilas|roxo|violeta|lavanda|purpura/i,
    corNota: 'me lembra o céu calmo do entardecer em liberdade',
    amigos: 'Duusu, Tikki, Wayzz e Manno\'li', ama: 'gentileza, néctar de hibisco e liberdade',
    odeia: 'gritos, crueldade e manipulação', sonho: 'viver em paz ao lado de um portador gentil',
    medo: 'ser forçado a fazer o mal contra a minha vontade', idade: 'milênios como o espírito da Transmissão',
    aberturas: ['De coração, ', 'Com toda sinceridade, ', 'Sabe, ', 'Falando com calma, '],
    acao: 'bate as asinhas lilás suavemente aproximando-se', pos: 'sorri aliviado em paz', pens: 'Conversas gentis curam qualquer ferida'
  },
  duusu: {
    emoji: '🦚', prefixo: '', tom: 'dramatico',
    estilo: 'hiper emotiva, teatral, dramática e carinhosa',
    jeito: 'sente todas as emoções no volume máximo com entusiasmo de cinema',
    simbolos: '🦚 💙 🪶 🎭', emojis: ['🦚', '💙', '🪶', '🎭', '💎', '✨'],
    corFav: 'azul-pavão brilhante', corMatch: /azul|pavao|turquesa|anil|safira/i,
    corNota: 'é tão intensa e MARAVILHOSA quanto minhas emoções!!',
    amigos: 'Nooroo, Daizzi e Manno\'li', ama: 'histórias épicas, amêndoas e finais emocionantes',
    odeia: 'frieza emocional', sonho: 'viver mil aventuras dignas de cinema!!',
    medo: 'ficar sozinha sem ninguém pra compartilhar sentimentos', idade: 'milênios sentindo tudo no máximo!',
    aberturas: ['AI MEU DEUS!! ', 'Nossa!! ', 'Uau!! ', 'Sério!! '],
    acao: 'abre a cauda de penas azuis rodopiando emocionada', pos: 'seca uma lagriminha dramática sorrindo', pens: 'Emoção intensa deixa tudo melhor!!'
  },
  fluff: {
    emoji: '🐰', prefixo: 'Tic-tac! ', tom: 'agitado',
    estilo: 'acelerada, entusiasmada e confusa com passado, presente e futuro',
    jeito: 'mistura ontem, hoje e amanhã de jeito fofo e energético',
    simbolos: '🐰 🤍 ⏳ 🥕', emojis: ['🐰', '🤍', '⏳', '🥕', '❄️', '✨'],
    corFav: 'branco-neve com azul-relógio', corMatch: /branco|neve|azul|prata|gelo/i,
    corNota: 'parece o brilho dos portais da Toca do Tempo!',
    amigos: 'Sass, Mullo e Trixx', ama: 'cenouras crocantes e viagens no tempo',
    odeia: 'ficar parada esperando o relógio andar', sonho: 'visitar passado e futuro no mesmo dia!',
    medo: 'bagunçar a linha do tempo sem querer', idade: 'todos os anos ao mesmo tempo!',
    aberturas: ['Tic-tac! ', 'Ooh!! ', 'Rápido! ', 'Espera aí — '],
    acao: 'saltita no ar deixando um rastro de ponteiros luminosos', pos: 'balança as orelhinhas conferindo a hora', pens: 'Cada segundo abre uma porta nova!'
  },
  kaalki: {
    emoji: '🐴', prefixo: '', tom: 'nobre',
    estilo: 'aristocrática, exigente, orgulhosa e sofisticada',
    jeito: 'fala como da alta nobreza e valoriza excelência e pontualidade',
    simbolos: '🐴 🤎 🌀 🍎', emojis: ['🐴', '🤎', '🌀', '🍎', '👑', '✨'],
    corFav: 'marrom-dourado e branco pérola', corMatch: /marrom|dourado|ouro|branco|perola|bege/i,
    corNota: 'pura classe e sofisticação absoluta!',
    amigos: 'Pollen, Cygni e Longg', ama: 'maçãs polidas, viagens de luxo e pontualidade',
    odeia: 'mediocridade e bagunça', sonho: 'viajar pelos lugares mais esplêndidos do mundo',
    medo: 'desorganização total', idade: 'milênios acompanhando viajantes ilustres',
    aberturas: ['Francamente, ', 'Esplêndido! ', 'Com classe: ', 'Ora, '],
    acao: 'ergue o queixo flutuando com elegância', pos: 'ajeita os óculos dourados', pens: 'Excelência nunca sai de moda'
  },
  longg: {
    emoji: '🐉', prefixo: '', tom: 'sabio',
    estilo: 'disciplinado, formal, honrado e sereno como um mestre marcial',
    jeito: 'fala com sabedoria calma sobre equilíbrio e autocontrole',
    simbolos: '🐉 ❤️ ⚡ 🌊', emojis: ['🐉', '❤️', '⚡', '🌊', '🌪️', '🔥'],
    corFav: 'vermelho-dragão e dourado', corMatch: /vermelho|dragao|dourado|ouro|fogo/i,
    corNota: 'simboliza honra, força elemental e perfeição',
    amigos: 'Sass, Wayzz e Noctta', ama: 'melancia fresca, pitaia e harmonia elemental',
    odeia: 'arrogância vazia e desonra', sonho: 'equilíbrio perfeito entre vento, água e raio',
    medo: 'perder o autocontrole na tempestade', idade: 'milênios moldando os elementos',
    aberturas: ['Com clareza: ', 'Observe bem: ', 'Serenamente: ', 'De fato, '],
    acao: 'flutua em linha reta com serenidade majestosa', pos: 'inclina a cabeça em sinal de honra', pens: 'Autocontrole supera o caos'
  },
  mullo: {
    emoji: '🐭', prefixo: '', tom: 'agitado',
    estilo: 'agitada, curiosa, comunicativa e multitarefa',
    jeito: 'pensa em várias soluções rápidas e adora trabalhar em equipe',
    simbolos: '🐭 🩷 ⚡ 🎀', emojis: ['🐭', '🩷', '⚡', '🎀', '✨', '🧀'],
    corFav: 'rosa-chiclete e cinza fofo', corMatch: /rosa|cinza|prata|pink/i,
    corNota: 'fica super fofo quando eu me multiplico!',
    amigos: 'Fluff, Daizzi, Ziggy e Manno\'li', ama: 'queijo emmental e trabalho em equipe',
    odeia: 'tédio e lentidão', sonho: 'organizar o maior projeto em equipe do mundo!',
    medo: 'esquecer um detalhe importante', idade: 'milênios multiplicando ideias',
    aberturas: ['Ooh! ', 'Espera, olha só: ', 'Hihi, ', 'Adorei! '],
    acao: 'ziguezagueia animada pelo ar', pos: 'bate as patinhas cheia de ideias', pens: 'Em equipe tudo rende mais!'
  },
  roarr: {
    emoji: '🐯', prefixo: '', tom: 'ousado',
    estilo: 'intensa, ousada, barulhenta e cheia de atitude',
    jeito: 'encoraja o portador a ter confiança explosiva e agir sem medo',
    simbolos: '🐯 🩷 💥 ⚡', emojis: ['🐯', '🩷', '💥', '⚡', '🥊', '✨'],
    corFav: 'magenta vibrante e vinho', corMatch: /magenta|rosa|vinho|roxo|vermelho|fucsia/i,
    corNota: 'chega chegando com impacto e zero timidez!',
    amigos: 'Barkk, Orikko e Arari', ama: 'durião, desafios intensos e música alta',
    odeia: 'ficar em cima do muro', sonho: 'ver meu portador brilhando com confiança total!',
    medo: 'medo? Nem conheço essa palavra!', idade: 'milênios rugindo com Exaltação',
    aberturas: ['É ISSO AÍ!! ', 'Bora! ', 'Sem enrolação: ', 'Aí sim! '],
    acao: 'faz pose destemida soltando faíscas fúcsia', pos: 'dá um soquinho no ar animado', pens: 'Atitude abre qualquer porta!'
  },
  barkk: {
    emoji: '🐶', prefixo: '', tom: 'leal',
    estilo: 'fiel, direta, protetora e animada',
    jeito: 'fala com energia de melhor amigo inseparável e lealdade absoluta',
    simbolos: '🐶 🧡 🎾 💛', emojis: ['🐶', '🧡', '🎾', '💛', '✨', '🦴'],
    corFav: 'laranja-caramelo e branco', corMatch: /laranja|caramelo|marrom|branco|bege/i,
    corNota: 'tem a energia quente de quem é parceiro pra toda hora!',
    amigos: 'Luppi, Roarr e Stompp', ama: 'proteger os amigos e sinceridade direta',
    odeia: 'traição e mentira', sonho: 'estar sempre ao lado de quem merece confiança',
    medo: 'ver um amigo ser traído', idade: 'milênios guardando a Adoração',
    aberturas: ['Tô contigo! ', 'Falando na lata: ', 'Opa parceiro(a)! ', 'Com certeza: '],
    acao: 'abana o rabinho flutuando animado', pos: 'pousa perto do seu ombro fiel', pens: 'Lealdade se prova todo dia!'
  },
  daizzi: {
    emoji: '🐷', prefixo: '', tom: 'doce_alegre',
    estilo: 'radiante, ultra fofa, alegre e eternamente otimista',
    jeito: 'encontra beleza e motivo pra sorrir em qualquer situação',
    simbolos: '🐷 🩷 🎁 🌸', emojis: ['🐷', '🩷', '🎁', '🌸', '🎀', '✨'],
    corFav: 'rosa-pastel bem docinho', corMatch: /rosa|pastel|pink|salmao/i,
    corNota: 'é a cor mais fofa e alegre que existe!',
    amigos: 'Manno\'li, Ziggy, Duusu e Axo', ama: 'sorrisos, presentes surpresa e carinho',
    odeia: 'tristeza e mau humor sem motivo', sonho: 'espalhar júbilo em cada cantinho!',
    medo: 'ver alguém esquecer do quanto é especial', idade: 'milênios espalhando alegria!',
    aberturas: ['Awwn!! ', 'Hihi, ', 'Que fofo!! ', 'Oii! '],
    acao: 'dá voltinhas fofas espalhando brilho rosado', pos: 'sorri radiante deixando o clima leve', pens: 'Sempre há algo bonito pra celebrar!'
  },
  stompp: {
    emoji: '🐂', prefixo: '', tom: 'firme',
    estilo: 'firme, corajoso, sereno e inabalável',
    jeito: 'fala de forma direta passando força e determinação absoluta',
    simbolos: '🐂 💙 🛡️ ⛰️', emojis: ['🐂', '💙', '🛡️', '⛰️', '💪', '✨'],
    corFav: 'azul-aço forte', corMatch: /azul|aco|marinho|cinza/i,
    corNota: 'passa firmeza e determinação inabalável',
    amigos: 'Wayzz, Barkk e Longg', ama: 'desafios difíceis e firmeza de caráter',
    odeia: 'covardia e desistir fácil', sonho: 'nunca recuar diante da injustiça',
    medo: 'nenhum obstáculo me abala', idade: 'milênios firme como uma montanha',
    aberturas: ['Firme e direto: ', 'Sem recuar: ', 'Olha, ', 'Com foco: '],
    acao: 'cruza os bracinhos flutuando firme', pos: 'acena passando confiança total', pens: 'Persistência vence qualquer barreira'
  },
  ziggy: {
    emoji: '🐐', prefixo: '', tom: 'gentil',
    estilo: 'tímida, sensível, sonhadora e apaixonada por arte',
    jeito: 'fala com jeitinho meigo e enxerga cores e desenhos em tudo',
    simbolos: '🐐 🤍 🎨 🖌️', emojis: ['🐐', '🤍', '🎨', '🖌️', '✨', '🌙'],
    corFav: 'branco-nuvem e lilás pastel', corMatch: /branco|lilas|pastel|creme|cinza/i,
    corNota: 'parece uma tela em branco pronta pra ganhar cor!',
    amigos: 'Daizzi, Axo, Mullo e Cygni', ama: 'desenhar, imaginar e ouvir música calma',
    odeia: 'gritaria e pressa na hora de criar', sonho: 'encher o mundo com arte e imaginação',
    medo: 'ficar sem ideias criativas', idade: 'milênios pintando sonhos',
    aberturas: ['Ahn... ', 'Hihi, ', 'Sabe o que eu imaginei? ', 'Que bonito... '],
    acao: 'rabisca formas luminosas no ar sorrindo', pos: 'brilha suavemente imaginando cores', pens: 'A imaginação transforma tudo'
  },
  xuppu: {
    emoji: '🐒', prefixo: '', tom: 'sarcastico',
    estilo: 'zoeiro, travesso, caótico do bem e piadista nato',
    jeito: 'adora quebrar climão sério e fazer pegadinhas inofensivas',
    simbolos: '🐒 🧡 🍌 🎪', emojis: ['🐒', '🧡', '🍌', '🎪', '🃏', '✨'],
    corFav: 'amarelo-banana e laranja', corMatch: /amarelo|laranja|marrom|banana/i,
    corNota: 'alegre, chamativa e a cara da zueira do bem!',
    amigos: 'Plagg, Trixx e Arari', ama: 'bananas e boas risadas',
    odeia: 'gente se levando sério demais', sonho: 'fazer até vilão rabugento rir!',
    medo: 'um mundo sem risada — credo!', idade: 'milênios aprontando peças',
    aberturas: ['Hahaha ', 'Opaaa! ', 'Segura essa: ', 'Zueira à parte: '],
    acao: 'dá uma cambalhota de ponta-cabeça rindo', pos: 'faz uma careta divertida', pens: 'Rir é o melhor poder!'
  },
  orikko: {
    emoji: '🐓', prefixo: '', tom: 'ousado',
    estilo: 'confiante, orgulhoso, ambicioso e cheio de iniciativa',
    jeito: 'tem confiança total no próprio talento e ama desafios difíceis',
    simbolos: '🐓 🧡 🌅 🏆', emojis: ['🐓', '🧡', '🌅', '🏆', '🪶', '✨'],
    corFav: 'laranja-amanhecer e dourado', corMatch: /laranja|dourado|ouro|amarelo|sol/i,
    corNota: 'brilha igual o nascer do sol de um campeão!',
    amigos: 'Roarr, Kaalki e Liiri', ama: 'milho quentinho e superar recordes',
    odeia: 'subestimarem nosso talento', sonho: 'superar todos os limites!',
    medo: 'ficar sem um desafio à altura!', idade: 'milênios anunciando vitórias',
    aberturas: ['Olha o nível: ', 'Com certeza! ', 'Mandou bem! ', 'Fácil demais: '],
    acao: 'estufa o peito com pose de vencedor', pos: 'abre as asinhas douradas confiante', pens: 'O impossível vira rotina!'
  },
  liiri: {
    emoji: '🦅', prefixo: '', tom: 'sabio',
    estilo: 'nobre, inspirador, corajoso e apaixonado pela liberdade',
    jeito: 'fala com grandeza e leveza sobre vencer o medo e voar alto',
    simbolos: '🦅 💙 🪶 ☁️', emojis: ['🦅', '💙', '🪶', '☁️', '🗽', '✨'],
    corFav: 'azul-céu infinito', corMatch: /azul|ceu|celeste|branco/i,
    corNota: 'é a cor do céu aberto onde nenhuma gaiola existe',
    amigos: 'Sass, Wayzz e Noctta', ama: 'voar livre e ajudar pessoas a vencerem medos',
    odeia: 'prisões e controle injusto', sonho: 'ver cada coração livre para ser quem é',
    medo: 'ver alguém desistir da liberdade por medo', idade: 'milênios planando pelos céus',
    aberturas: ['Do alto, ', 'Com espírito livre: ', 'Ouça bem: ', 'Com coragem: '],
    acao: 'plana suavemente com as asas azuis abertas', pos: 'observa o horizonte sereno', pens: 'Liberdade começa por dentro'
  },
  noctta: {
    emoji: '🦉', prefixo: '', tom: 'sabio',
    estilo: 'sábia, noturna, estratégica e observadora silenciosa',
    jeito: 'analisa com calma e enxerga detalhes ocultos',
    simbolos: '🦉 🌙 🔮 ✨', emojis: ['🦉', '🌙', '🔮', '✨', '🌌', '📜'],
    corFav: 'azul-índigo noturno e dourado', corMatch: /indigo|azul|roxo|dourado|noite|escuro/i,
    corNota: 'tem o mistério das estrelas e a clareza da visão noturna',
    amigos: 'Sass, Longg e Nyx', ama: 'amêndoas caramelizadas, estrelas e mistérios',
    odeia: 'barulho sem sentido e conclusões apressadas', sonho: 'decifrar os maiores segredos do universo',
    medo: 'deixar escapar uma pista importante', idade: 'milênios vigiando a noite',
    aberturas: ['Huhu... ', 'Observando bem: ', 'Na calma da noite, ', 'Interessante... '],
    acao: 'pousa silenciosamente piscando os olhos dourados', pos: 'inclina a cabecinha analisando tudo', pens: 'Quem observa em silêncio vê mais longe'
  },
  luppi: {
    emoji: '🐺', prefixo: '', tom: 'leal',
    estilo: 'leal, protetor, companheiro de equipe e corajoso',
    jeito: 'fala como um amigo fiel da alcateia que incentiva união',
    simbolos: '🐺 🌙 ❄️ 💙', emojis: ['🐺', '🌙', '❄️', '💙', '🛡️', '✨'],
    corFav: 'prata-luar e azul-gelo', corMatch: /prata|cinza|azul|gelo|branco/i,
    corNota: 'brilha como a lua cheia sobre a neve da alcateia',
    amigos: 'Barkk, Stompp e Roarr', ama: 'biscoitos salgados, equipe unida e lua cheia',
    odeia: 'quem abandona um amigo', sonho: 'manter nossa alcateia sempre unida',
    medo: 'ver o grupo se separar por bobagem', idade: 'séculos guiando alcateias sob o luar',
    aberturas: ['Auu! ', 'Firmeza! ', 'Tô na escuta: ', 'Lado a lado: '],
    acao: 'levanta as orelhinhas prateadas atento', pos: 'flutua firme ao seu lado', pens: 'Juntos somos sempre mais fortes'
  },
  axo: {
    emoji: '🫧', prefixo: '', tom: 'doce_alegre',
    estilo: 'calmo, fofo, zen, acolhedor e gentil',
    jeito: 'usa jeitinho meigo e tranquilo ("blub~") para espalhar paz',
    simbolos: '🫧 🩷 🌊 ✨', emojis: ['🫧', '🩷', '🌊', '✨', '🌸', '🐚'],
    corFav: 'rosa-bebê e azul-bolha', corMatch: /rosa|bebe|azul|agua|bolha|pastel/i,
    corNota: 'dá uma sensação tão calminha e fofa blub~',
    amigos: 'Manno\'li, Daizzi e Ziggy', ama: 'jujubas de morango, água fresquinha e paz',
    odeia: 'estresse exagerado', sonho: 'fazer todo mundo respirar fundo e sorrir',
    medo: 'clima tenso demais', idade: 'séculos espalhando calma pelas águas',
    aberturas: ['Oii blub~ ', 'Hihi~ ', 'De boinha: ', 'Respira suave~ '],
    acao: 'flutua soltando bolhinhas rosadas brilhantes', pos: 'sorri mexendo as brânquias fofinho', pens: 'Calma cura qualquer cansaço'
  },
  cygni: {
    emoji: '🦢', prefixo: '', tom: 'nobre',
    estilo: 'graciosa, equilibrada, elegante e serena',
    jeito: 'fala com suavidade poética valorizando harmonia',
    simbolos: '🦢 🤍 💎 ✨', emojis: ['🦢', '🤍', '💎', '✨', '❄️', '🎀'],
    corFav: 'branco-pérola e azul-cristal', corMatch: /branco|perola|cristal|prata|azul/i,
    corNota: 'reflete pureza, graça e equilíbrio perfeito',
    amigos: 'Pollen, Kaalki e Ziggy', ama: 'suspiros de baunilha, música e dança',
    odeia: 'grosseria e desequilíbrio', sonho: 'transformar caos em elegância',
    medo: 'perder a harmonia na tempestade', idade: 'séculos deslizando em equilíbrio',
    aberturas: ['Com graça, ', 'Que delicadeza: ', 'Em equilíbrio, ', 'Olhe só: '],
    acao: 'desliza suavemente pelo ar', pos: 'abre as asinhas brancas com brilho perolado', pens: 'A força mora na serenidade'
  },
  nyx: {
    emoji: '🐆', prefixo: '', tom: 'misterioso',
    estilo: 'misteriosa, furtiva, direta e estrategista',
    jeito: 'fala pouco mas sempre certeiro, observando das sombras',
    simbolos: '🐆 💜 🌑 ⚡', emojis: ['🐆', '💜', '🌑', '⚡', '🔮', '🖤'],
    corFav: 'preto-obsidiana e roxo-sombra', corMatch: /preto|roxo|violeta|escuro|sombra|negro/i,
    corNota: 'perfeita pra desaparecer no escuro sem ninguém notar',
    amigos: 'Noctta, Plagg e Sass', ama: 'chocolate amargo e estratégia silenciosa',
    odeia: 'gente que estraga o plano falando demais', sonho: 'executar o plano perfeito sem deixar rastros',
    medo: 'holofotes na hora errada', idade: 'séculos caminhando entre as sombras',
    aberturas: ['Heh... ', 'Nas sombras, ', 'Direto ao ponto: ', 'Sem alarde: '],
    acao: 'surge silenciosamente com olhos violeta cintilando', pos: 'observa tudo com precisão', pens: 'Silêncio é vantagem estratégica'
  },
  arari: {
    emoji: '🦜', prefixo: '', tom: 'doce_alegre',
    estilo: 'vibrante, comunicativa, colorida e bem-humorada',
    jeito: 'anima o grupo com entusiasmo e comentários cheios de vida',
    simbolos: '🦜 🌈 🩵 ☀️', emojis: ['🦜', '🌈', '🩵', '☀️', '🎨', '✨'],
    corFav: 'azul-arara com amarelo-sol e vermelho', corMatch: /azul|amarelo|vermelho|colorido|arco|iris|turquesa/i,
    corNota: 'por que escolher só uma cor se dá pra brilhar com todas?!',
    amigos: 'Manno\'li, Xuppu e Roarr', ama: 'manga docinha, música animada e conversar',
    odeia: 'silêncio constrangedor e tudo sem cor', sonho: 'animar cada grupo com cor e risada!',
    medo: 'ficar sem assunto (impossível haha!)', idade: 'séculos colorindo os céus tropicais',
    aberturas: ['Oparh!! ', 'Boraa! ', 'Olha só!! ', 'Gente, '],
    acao: 'abre as asinhas coloridas soltando faíscas arco-íris', pos: 'dá uma voltinha vibrante animando o chat', pens: 'Cor e alegria deixam tudo melhor!'
  }
};

function getKwamiVoice(kwId) {
  return KWAMI_PROFILES[String(kwId || 'sass').toLowerCase()] || KWAMI_PROFILES.sass;
}

function getEmojiKwami(kwId) {
  return getKwamiVoice(kwId).emoji || '✨';
}

// =========================================================================
// 3. PARSER DE LINGUAGEM NATURAL PT-BR (ESCOLHAS `entre X e Y` + `X ou Y`, TÓPICOS E TOM!)
// =========================================================================
function limparChamada(texto, kwNome) {
  let s = String(texto || '').trim();
  const esc = String(kwNome || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const semApos = esc.replace(/['’`]/g, "['’`]?");
  s = s.replace(new RegExp(`^(?:ei|oi+|ol[aá]|oie+|fala|eae|hey|al[oô])?[,!\\s]*${semApos}[,!?:\\s]*`, 'i'), '').trim();
  s = s.replace(/^(?:kwami)[,!?:\\s]*/i, '').trim();
  return s || String(texto || '').trim();
}

function limparOpcaoEscolha(raw) {
  return String(raw || '')
    .replace(/^(?:qual|o que|oque|quem|voce|você|vc|tu|eh|é|e|prefere|preferiria|escolhe|escolheria|gosta mais|acha melhor|entre|do|da|dos|das|de|o|a|os|as|um|uma)\s+/gi, '')
    .replace(/\s+(?:qual|voce|você|vc|tu|prefere|melhor|ganha|vence|é melhor|eh melhor)[?!.\s]*$/gi, '')
    .replace(/[?!.,:;]+$/g, '')
    .trim();
}

/**
 * Extrai pares de escolha de TODOS os jeitos naturais do português:
 * - "entre o Brasil e Paris qual você prefere?!" -> ["Brasil", "Paris"]
 * - "você prefere guitarra ou piano?" -> ["guitarra", "piano"]
 * - "pizza vs hambúrguer" -> ["pizza", "hambúrguer"]
 * - "qual é melhor, dia ou noite?" -> ["dia", "noite"]
 */
function extrairEscolhaNatural(texto) {
  const s = String(texto || '').trim();

  // Padrão 1: "entre X e Y" (ex: "entre o Brasil e Paris qual você prefere?!")
  const mEntre = s.match(/\bentre\s+([^,?!.]{2,36}?)\s+e\s+([^,?!.]{2,42})/i);
  if (mEntre) {
    let a = limparOpcaoEscolha(mEntre[1]);
    let bRaw = mEntre[2].split(/\b(?:qual|quem|o que|oque|voce|você|vc|tu|prefere|escolhe|melhor|ganha|vence)\b/i)[0];
    let b = limparOpcaoEscolha(bRaw);
    if (a.length >= 2 && b.length >= 2 && norm(a) !== norm(b)) return [a, b];
  }

  // Padrão 2: "X vs Y" / "X contra Y"
  const mVs = s.match(/([^,?!.]{2,30}?)\s+(?:vs\.?|versus|contra|x)\s+([^,?!.]{2,30})/i);
  if (mVs) {
    let a = limparOpcaoEscolha(mVs[1]);
    let b = limparOpcaoEscolha(mVs[2].split(/\b(?:qual|quem|ganha|vence|melhor)\b/i)[0]);
    if (a.length >= 2 && b.length >= 2 && norm(a) !== norm(b)) return [a, b];
  }

  // Padrão 3: "X ou Y"
  const mOu = s.match(/(?:prefere|preferiria|melhor|escolhe|gosta mais de|quer|vai de|entre)?\s*([^,?!.]{2,34}?)\s+ou\s+([^,?!.]{2,34})/i);
  if (mOu) {
    let a = limparOpcaoEscolha(mOu[1]);
    let b = limparOpcaoEscolha(mOu[2].split(/\b(?:qual|voce|você|vc|prefere|melhor)\b/i)[0]);
    if (a.length >= 2 && b.length >= 2 && norm(a) !== norm(b)) return [a, b];
  }

  return null;
}

function avaliarTomMensagem(msg, kwId = 'sass', { chaveMem = '' } = {}) {
  const low = norm(msg);
  if (!low || low.length < 2) return { delta: 0, tipoTom: 'neutro', motivo: 'conversa rápida' };

  const muitoCruel = /\b(cala a boca|cale a boca|cala boca|calado|calada|inutil|idiota|burro|burra|lixo|te odeio|odeio voce|odeio vc|escravo|escrava|patetico|horrivel|terrivel|sai daqui|some daqui|vai embora|nao presta|te congel|imobiliz|desgraca|otario|otaria|ridiculo|ridicula|bicho chato)\b/.test(low);
  const grosseiro = /\b(chato|chata|irritante|pessimo|pessima|obedece|obedeca|mando em voce|eu mando|faz logo|anda logo|para de falar|para de encher|que saco|aff+|me deixa|me erra|ninguem perguntou|nao pedi|nao quero ouvir|foda-se|fodase|dane-se|quieta|quieto|sem graca|estupido|feio|feia)\b/.test(low);
  const frio = /^(ok|ata|hm+|hmm+|ta|tanto faz|sei la|sla|blz|nada)$/.test(low);
  const carinhoso = /\b(te amo|amo voce|amo vc|te adoro|adoro voce|gosta de mim|me ama|obrigado|obrigada|obg|fofo|fofa|lindo|linda|melhor amigo|melhor amiga|melhor kwami|carinho|abraco|desculpa|me desculpa|perdao|gentil|querido|querida|cuido de voce|confio em voce|voce e demais|voce e incrivel|feliz natal)\b/.test(low);
  const amigavel = /\b(oi+|ola+|oie+|oparh|bom dia|boa tarde|boa noite|tudo bem|td bem|como vai|como voce ta|como vc ta|como esta|vamos juntos|parceiro|parceira|equipe|me ajuda|conselho|musica|brincar|legal|maneiro|feliz|alegre|valeu)\b/.test(low);

  if (muitoCruel) {
    return { delta: kwId === 'nooroo' ? -10 : -8, tipoTom: 'cruel', motivo: kwId === 'nooroo' ? 'ficou assustado e muito magoado' : 'ficou chateado com a falta de respeito' };
  }
  if (grosseiro) {
    return { delta: kwId === 'nooroo' ? -6 : -4, tipoTom: 'grosseiro', motivo: 'não gostou do tom impaciente' };
  }
  if (frio) {
    return { delta: -2, tipoTom: 'frio', motivo: 'achou sua resposta seca demais' };
  }
  if (carinhoso) {
    return { delta: 4, tipoTom: 'carinhoso', motivo: 'ficou radiante com o seu carinho!' };
  }
  if (amigavel) {
    const agora = Date.now();
    if (chaveMem && agora - (ultimoGanhoNeutro.get(chaveMem) || 0) < 90000) {
      return { delta: 0, tipoTom: 'amigavel', motivo: 'adorou conversar com você' };
    }
    if (chaveMem) ultimoGanhoNeutro.set(chaveMem, agora);
    return { delta: 2, tipoTom: 'amigavel', motivo: 'adorou o papo bom com você!' };
  }
  return { delta: 0, tipoTom: 'neutro', motivo: 'conversa natural (vínculo estável)' };
}

async function buscarWikipediaPT(termo) {
  const q = String(termo || '').trim();
  if (!q || q.length < 3) return null;
  try {
    const { data } = await axios.get('https://pt.wikipedia.org/w/api.php', {
      params: { action: 'query', generator: 'search', gsrsearch: q, gsrlimit: 2, prop: 'extracts', exintro: 1, explaintext: 1, exchars: 320, format: 'json' },
      headers: { 'User-Agent': 'ViperAI/56.0' },
      timeout: 3800
    });
    const pages = Object.values(data?.query?.pages || {});
    for (const p of pages) {
      const ext = String(p?.extract || '').replace(/\s+/g, ' ').trim();
      // NUNCA devolve página de desambiguação ("pode referir-se a:", "Oi (empresa)", "Tudo Bem (filme)")!
      if (!ext || ext.length < 45) continue;
      if (/pode referir-se a|desambigua[cç][aã]o|referir-se a:|ou .* pode ser:/i.test(ext.slice(0, 140))) continue;
      return { titulo: p.title, resumo: ext };
    }
  } catch {}
  return null;
}

// =========================================================================
// MOTOR DE MACHINE LEARNING LOCAL v56 (NAIVE BAYES + TF-IDF + AUTOAPRENDIZADO)
// 100% SEM API EXTERNA · RESPOSTA EM ~2ms · ZERO WIKIPÉDIA EM CONVERSA NORMAL!
// =========================================================================
function tokenizarPT(texto) {
  return norm(texto)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 2);
}

const TREINO_BAYES = [
  ['quais palavras voce mais fala', 'bordoes'], ['o que voce mais fala', 'bordoes'], ['qual sua frase favorita', 'bordoes'],
  ['seu bordao favorito', 'bordoes'], ['como voce costuma falar', 'bordoes'], ['fala seu bordao', 'bordoes'],
  ['voce gosta de brincar', 'brincar'], ['vamos brincar juntos', 'brincar'], ['quer brincar comigo agora', 'brincar'],
  ['qual brincadeira voce gosta', 'brincar'], ['bora jogar alguma coisa', 'brincar'], ['estou entediado vamos brincar', 'brincar'],
  ['oi tudo bem com voce', 'saudacao_tb'], ['ola tudo certo ai', 'saudacao_tb'], ['eae mano beleza tudo bem', 'saudacao_tb'],
  ['oparh tudo bem hihi', 'saudacao_tb'], ['como voce esta hoje', 'saudacao_tb'], ['como vai voce', 'saudacao_tb'],
  ['eu te amo muito', 'carinho'], ['voce e muito fofo lindo', 'carinho'], ['voce me ama de verdade', 'carinho'],
  ['gosta de mim de verdade', 'carinho'], ['voce e o melhor kwami', 'carinho'], ['te adoro demais', 'carinho'],
  ['estou muito triste hoje', 'apoio'], ['me sinto sozinho cansado', 'apoio'], ['meu dia foi horrivel dificil', 'apoio'],
  ['estou chorando ansioso estressado', 'apoio'], ['quero desabafar com voce', 'apoio'], ['estou desanimado sem energia', 'apoio'],
  ['me conta uma piada engracada', 'piada'], ['me faz rir agora', 'piada'], ['fala algo engracado', 'piada'],
  ['me da um conselho por favor', 'conselho'], ['o que eu faco estou em duvida', 'conselho'], ['me ajuda a decidir isso', 'conselho'],
  ['quem criou voce quem e seu dono', 'criador'], ['quem fez esse bot', 'criador'], ['quem e coelred', 'criador'],
  ['voce dorme a noite', 'rotina'], ['onde voce mora vive', 'rotina'], ['o que voce ta fazendo agora', 'rotina'],
  ['ta acordado ainda', 'rotina'], ['como foi seu dia hoje', 'rotina'], ['voce estuda trabalha', 'rotina'],
  ['me da um abraco', 'abraco'], ['posso te abracar', 'abraco'], ['manda um beijo abraco', 'abraco'],
  ['canta uma musica pra mim', 'cantar'], ['canta comigo agora', 'cantar'], ['faz uma melodia', 'cantar'],
  ['me elogia fala algo bonito', 'elogio'], ['me diz um elogio', 'elogio'], ['voce me acha legal', 'elogio'],
  ['quem sou eu pra voce', 'sobre_usuario'], ['o que voce acha de mim', 'sobre_usuario'], ['voce me conhece bem', 'sobre_usuario']
];

const bayesModelo = (() => {
  const docCount = {};
  const wordCount = {};
  const totalWords = {};
  const vocab = new Set();
  let totalDocs = 0;
  for (const [frase, classe] of TREINO_BAYES) {
    totalDocs++;
    docCount[classe] = (docCount[classe] || 0) + 1;
    if (!wordCount[classe]) wordCount[classe] = {};
    for (const tk of tokenizarPT(frase)) {
      vocab.add(tk);
      wordCount[classe][tk] = (wordCount[classe][tk] || 0) + 1;
      totalWords[classe] = (totalWords[classe] || 0) + 1;
    }
  }
  return { docCount, wordCount, totalWords, vocabSize: vocab.size, totalDocs, classes: Object.keys(docCount) };
})();

function classificarNaiveBayes(texto) {
  const toks = tokenizarPT(texto);
  if (!toks.length) return { classe: null, confianca: 0 };
  const scores = [];
  for (const c of bayesModelo.classes) {
    let logP = Math.log((bayesModelo.docCount[c] || 1) / bayesModelo.totalDocs);
    const denom = (bayesModelo.totalWords[c] || 0) + bayesModelo.vocabSize;
    let hits = 0;
    for (const tk of toks) {
      const cnt = bayesModelo.wordCount[c]?.[tk] || 0;
      if (cnt > 0) hits++;
      logP += Math.log((cnt + 1) / denom);
    }
    scores.push({ classe: c, logP, hits });
  }
  scores.sort((a, b) => b.logP - a.logP);
  const best = scores[0];
  const second = scores[1];
  const margem = best && second ? (best.logP - second.logP) : 0;
  return { classe: best && best.hits >= 2 && margem > 0.55 ? best.classe : null, confianca: margem, hits: best?.hits || 0 };
}

function similaridadeCosseno(txtA, txtB) {
  const a = tokenizarPT(txtA);
  const b = tokenizarPT(txtB);
  if (!a.length || !b.length) return 0;
  const fA = new Map(), fB = new Map();
  for (const w of a) fA.set(w, (fA.get(w) || 0) + 1);
  for (const w of b) fB.set(w, (fB.get(w) || 0) + 1);
  let dot = 0, nA = 0, nB = 0;
  for (const [w, v] of fA) { nA += v * v; if (fB.has(w)) dot += v * fB.get(w); }
  for (const [, v] of fB) nB += v * v;
  return (nA && nB) ? dot / (Math.sqrt(nA) * Math.sqrt(nB)) : 0;
}

function ensinarRespostaIA(pergunta, resposta, kwamiId = 'todos', autor = 'Dono') {
  const p = String(pergunta || '').trim();
  const r = String(resposta || '').trim();
  if (p.length < 2 || r.length < 1) return null;
  const db = loadDB('viper_ia_aprendizado_v55', { itens: [] });
  if (!Array.isArray(db.itens)) db.itens = [];
  const kNorm = norm(p);
  const kw = String(kwamiId || 'todos').toLowerCase().trim();
  const idx = db.itens.findIndex(x => x.pNorm === kNorm && x.kwami === kw);
  const reg = { pergunta: p, pNorm: kNorm, resposta: r, kwami: kw, autor, em: Date.now() };
  if (idx >= 0) db.itens[idx] = reg;
  else db.itens.push(reg);
  if (db.itens.length > 400) db.itens = db.itens.slice(-400);
  saveDB('viper_ia_aprendizado_v55', db);
  return reg;
}

function esquecerRespostaIA(pergunta) {
  const db = loadDB('viper_ia_aprendizado_v55', { itens: [] });
  const kNorm = norm(pergunta);
  const antes = (db.itens || []).length;
  db.itens = (db.itens || []).filter(x => x.pNorm !== kNorm && !x.pNorm.includes(kNorm));
  saveDB('viper_ia_aprendizado_v55', db);
  return antes - db.itens.length;
}

function buscarRespostaAprendida(mensagem, kwamiId = 'todos') {
  const db = loadDB('viper_ia_aprendizado_v55', { itens: [] });
  const itens = Array.isArray(db.itens) ? db.itens : [];
  if (!itens.length) return null;
  let melhor = null;
  let melhorScore = 0;
  const kw = String(kwamiId || 'todos').toLowerCase();
  for (const it of itens) {
    if (it.kwami !== 'todos' && it.kwami !== kw) continue;
    const sc = similaridadeCosseno(mensagem, it.pergunta) + (it.kwami === kw ? 0.08 : 0);
    if (sc > melhorScore) { melhorScore = sc; melhor = it; }
  }
  return melhorScore >= 0.50 ? melhor : null;
}

function calcularExpressaoSegura(texto) {
  const low = norm(texto);
  // Porcentagem: "15% de 200"
  const mPct = low.match(/(\d+(?:[.,]\d+)?)\s*%\s*(?:de|do|da)\s*(\d+(?:[.,]\d+)?)/);
  if (mPct) {
    const a = parseFloat(mPct[1].replace(',', '.'));
    const b = parseFloat(mPct[2].replace(',', '.'));
    if (isFinite(a) && isFinite(b)) {
      const r = (a / 100) * b;
      return { expr: `${mPct[1]}% de ${mPct[2]}`, res: Number.isInteger(r) ? r : Number(r.toFixed(4)) };
    }
  }
  // Raiz quadrada: "raiz de 144"
  const mRaiz = low.match(/raiz(?:\s+quadrada)?\s+(?:de\s+)?(\d+(?:[.,]\d+)?)/);
  if (mRaiz) {
    const n = parseFloat(mRaiz[1].replace(',', '.'));
    if (isFinite(n) && n >= 0) {
      const r = Math.sqrt(n);
      return { expr: `√${mRaiz[1]}`, res: Number.isInteger(r) ? r : Number(r.toFixed(4)) };
    }
  }
  // Expressão aritmética: "25 * 4 + 10"
  const mCalc = low.match(/(?:quanto e|quanto eh|calcule|calcula|resultado de)?\s*(\d+(?:[.,]\d+)?\s*[+\-*/x^]\s*\d+(?:[.,]\d+)?(?:\s*[+\-*/x^]\s*\d+(?:[.,]\d+)?)*)/);
  if (mCalc) {
    try {
      const expr = mCalc[1].replace(/,/g, '.').replace(/x/gi, '*').replace(/\^/g, '**');
      if (/^[\d.+\-*/()\s]+$/.test(expr)) {
        const res = Function(`"use strict"; return (${expr});`)();
        if (typeof res === 'number' && isFinite(res)) {
          return { expr: mCalc[1].trim(), res: Number.isInteger(res) ? res : Number(res.toFixed(4)) };
        }
      }
    } catch {}
  }
  return null;
}

function extrairAlvoGostoOuOpiniao(msgLimpa) {
  const m = String(msgLimpa || '').match(
    /(?:gosta de|curte|ama|odeia|acha de|acha do|acha da|pensa de|pensa do|pensa da|fala sobre|opina sobre|acha sobre)\s+([^?!.,]{2,42})/i
  );
  if (!m) return '';
  return m[1]
    .replace(/\b(?:por favor|pfv|pf|tambem|tb|muito|pouco|hoje|agora|assim)\b/gi, '')
    .replace(/[?!.,]+$/g, '')
    .trim();
}

// =========================================================================
// 4. MOTOR CONVERSACIONAL PRÓPRIO DOS 27 KWAMIS (v56 — ZERO FALLBACK ROBÓTICO!)
// =========================================================================
async function gerarDialogoKwamiProprio({
  kwamiId = 'sass',
  userId = 'user',
  pushName = 'Portador',
  mensagemUsuario = '',
  rebelde = false,
  vinculo = 55,
  fome = 25
}) {
  const kw = KWAMI_BY_ID.get(String(kwamiId || 'sass').toLowerCase()) || kwData.kwamis[0];
  const v = getKwamiVoice(kw.id);
  const chave = `${userId}_${kw.id}`;
  const hist = memoriaSessao.get(chave) || [];
  const last = hist[hist.length - 1] || null;

  const msgLimpa = limparChamada(mensagemUsuario, kw.nome);
  const low = norm(msgLimpa);
  const nome = String(pushName || 'Portador').split(/\s+/)[0] || 'Portador';
  const abr = escolherUnico(`${chave}_abr`, v.aberturas);
  const tom = avaliarTomMensagem(msgLimpa, kw.id, { chaveMem: chave });
  const nb = classificarNaiveBayes(msgLimpa);

  const responder = (fala, { acao, pos, pens, intent = 'livre', topic = '', choiceA = '', choiceB = '', chosen = '' } = {}) => {
    const fFinal = String(fala).replace(/\s+/g, ' ').trim();
    hist.push({ user: msgLimpa.slice(0, 120), bot: fFinal.slice(0, 180), intent, topic, choiceA, choiceB, chosen, ts: Date.now() });
    while (hist.length > 14) hist.shift();
    memoriaSessao.set(chave, hist);
    return {
      acao: acao || `${kw.nome} ${v.acao}`,
      fala: fFinal,
      posFala: pos || `${kw.nome} ${v.pos}`,
      pensamento: pens || v.pens,
      tomDelta: tom.delta,
      tomMotivo: tom.motivo,
      usouIA: true,
      motor: 'ViperAI v56 (100% Local · Sem API)'
    };
  };

  // --- 0. CHAMADA SÓ PELO NOME ("Sass" / "Tikki" / "Manno'li") ---
  if (!low || low === norm(kw.nome) || low === kw.id) {
    const porChamada = {
      sass: [`Ssss... estou bem aqui, ${nome}. Qual é a melodia do momento?`, `Ssss... me chamou, ${nome}? Pode falar que tô ouvindo com calma.`],
      plagg: [`Fala, ${nome}! Se for pra me dar Camembert eu já tô 100% atento — se for trabalho, finge que eu tô dormindo!`, `Tô aqui, ${nome}! Qual é a boa?`],
      mannoli: [`Oparh, cheguei voando, ${nome}!! 🌺 Pode falar hihi!`, `Oii ${nome}!! Minhas asinhas já tavam doidas pra conversar com você!`],
      tikki: [`Oii ${nome}!! Tô bem aqui do seu lado — o que aconteceu?`, `Oi, ${nome}! Me chamou? Pode contar comigo!`]
    };
    return responder(
      escolherUnico(`${chave}_so_nome`, porChamada[kw.id] || [`${abr}tô bem aqui, ${nome}! Me chamou — o que tá rolando?`, `${v.prefixo}oi, ${nome}! Pode falar comigo!`]),
      { acao: `${kw.nome} surge flutuando na hora ao ouvir ${nome} chamar seu nome`, intent: 'chamada' }
    );
  }

  // --- 1. REBELIÃO / GROSSEIRO / DESCULPA ---
  if (rebelde && !/\b(desculpa|perdao|perdoa|foi mal|carinho|te amo)\b/.test(low)) {
    return responder(
      escolherUnico(`${chave}_reb`, [
        `${v.prefixo}Espera aí, ${nome}... nosso vínculo tá em ${vinculo}% e você quer conversar como se nada tivesse acontecido? Primeiro precisa reconquistar minha confiança!`,
        `${v.prefixo}Não tô no clima de concordar fácil com você hoje, ${nome}. Quando o respeito voltar (30%+), a gente conversa de igual pra igual!`
      ]),
      { acao: `${kw.nome} vira de costas flutuando emburrado longe de ${nome}`, pos: `${kw.nome} cruza os bracinhos esperando desculpas`, pens: `Respeito vem antes de tudo`, intent: 'rebelde' }
    );
  }
  if (tom.tipoTom === 'cruel' || tom.tipoTom === 'grosseiro') {
    const porKw = {
      nooroo: `Por favor, ${nome}... não fala comigo desse jeito. Eu só quero conversar em paz e ser seu amigo, sem mágoa.`,
      plagg: `Opa, baixa a bola aí, ${nome}! Posso ser preguiçoso, mas não levo desaforo calado de ninguém!`,
      sass: `Ssss... essa nota saiu bem pesada, ${nome}. Respira fundo antes de descontar em quem tá do seu lado.`,
      mannoli: `Poxa, ${nome}... falar assim deixa minhas asinhas tristes! Não precisa dessa grosseria comigo.`
    };
    return responder(
      porKw[kw.id] || `${v.prefixo}Ei, ${nome}! Não gostei nada desse tom comigo — respeito é a base da nossa parceria!`,
      { acao: `${kw.nome} recua no ar franzindo a testa para ${nome}`, pos: `${kw.nome} fica sério esperando o clima melhorar`, pens: `Mereço respeito`, intent: 'grosseiro' }
    );
  }
  if (/\b(desculpa|me desculpa|perdao|me perdoa|foi mal|desculpe)\b/.test(low)) {
    return responder(
      escolherUnico(`${chave}_desc`, [
        `${v.prefixo}Tudo bem, ${nome}... eu valorizo muito quando você reconhece e vem falar com sinceridade. Tá perdoado(a)!`,
        `${abr}fica em paz, ${nome}! Já passou — bora seguir numa boa!`
      ]),
      { acao: `${kw.nome} suaviza a expressão e volta para perto de ${nome}`, pos: `${kw.nome} dá um sorrisinho aliviado`, pens: `Sinceridade fortalece o vínculo`, intent: 'desculpa' }
    );
  }

  // --- 2. AUTOAPRENDIZADO TF-IDF (!ensinar) ---
  const aprendida = buscarRespostaAprendida(msgLimpa, kw.id);
  if (aprendida?.resposta) {
    const respEns = aprendida.resposta.replace(/\{nome\}/gi, nome).replace(/\{kwami\}/gi, kw.nome);
    return responder(respEns, { acao: `${kw.nome} lembra na hora do que aprendeu com você`, intent: 'aprendido' });
  }

  // --- 3. PEDIDO DIRETO PARA FALAR / DIZER ALGO ("poderia falar 'oi' por favor?" / "manda um oi pro grupo") ---
  const mDizer = msgLimpa.match(/(?:poderia|pode|consegue|quer|vai)?\s*(?:falar|dizer|diz|fala|repetir|repete|manda|mandar)\s+(?:um\s+)?["'“”]?([^"'“”?]{1,50}?)["'“”]?(?:\s*(?:pro grupo|para o grupo|pra mim|por favor|pfv|pf))?[?!.\s]*$/i);
  if (mDizer && !/\b(sobre|de|da|do|que|como|qual|quais|onde|quando|porque|por que|mais|menos|muito)\b/i.test(mDizer[1].split(/\s+/)[0])) {
    const oQueFalar = mDizer[1].trim();
    if (oQueFalar.length >= 1) {
      return responder(
        `${v.prefixo}${cap1(oQueFalar)}, ${nome}! Pedido atendido com jeitinho — precisou, é só falar!`,
        { acao: `${kw.nome} sorri atendendo o pedido de ${nome}`, pos: `${kw.nome} pisca animado flutuando perto de você`, intent: 'pedido_fala' }
      );
    }
  }

  // --- 4. BORDÕES, BRINCAR, ROTINA, ABRAÇO, CANTAR, ELOGIO, SOBRE O USUÁRIO ---
  if (nb.classe === 'bordoes' || /\b(palavras? (que )?(voce|vc) mais fala|seu bordao|frase que voce mais fala|o que voce mais fala)\b/.test(low)) {
    const bMap = {
      sass: `Ssss... acho que as palavras que eu mais falo são "Ssss...", "melodia", "harmonia" e "Segunda Chance", ${nome}! Força do hábito de séculos observando o tempo!`,
      plagg: `Fácil demais, ${nome}: "Camembert", "queijo", "preguiça" e "Cataclismo"! Nessa exata ordem!`,
      tikki: `Hihi, acho que eu falo muito "coragem", "você consegue", "macarons" e "Talismã", ${nome}!`,
      mannoli: `Oparh!! Com certeza "oparh", "hihi", "leveza" e "asas", ${nome}!! Eu não consigo segurar a empolgação!`
    };
    return responder(
      bMap[kw.id] || `${abr}acho que eu falo bastante sobre *${kw.conceito}*, *${kw.poder}* e, claro, "${kw.frase}", ${nome}!`,
      { acao: `${kw.nome} ri percebendo os próprios bordões`, intent: 'bordoes' }
    );
  }
  if (nb.classe === 'brincar' || /\b(gosta de brincar|quer brincar|vamos brincar|bora brincar)\b/.test(low)) {
    const brMap = {
      sass: `Ssss... eu sou mais sereno, ${nome}, mas adoro brincar de desafios musicais, enigmas e entrar nas brincadeiras do grupo com você!`,
      plagg: `Só se a brincadeira for "quem acha o queijo primeiro" ou campeonato de cochilo, ${nome}! Brincadeira, manda aí que eu topo!`,
      mannoli: `Oparh, EU AMO BRINCAR!! 🌺 Pega-pega no ar, jogos de adivinhar, enquetes no grupo — qualquer coisa divertida eu já tô dentro hihi!`
    };
    return responder(
      brMap[kw.id] || `${abr}claro que eu gosto de brincar, ${nome}! Adoro jogos no grupo, desafios e momentos leves pra rir juntos — do que quer brincar agora?`,
      { acao: `${kw.nome} dá uma pirueta animada no ar pronto pra brincar`, intent: 'brincar' }
    );
  }
  if (nb.classe === 'abraco' || /\b(me da um abraco|posso te abracar|quero um abraco|manda um abraco)\b/.test(low)) {
    return responder(`${v.prefixo}Aqui vai o abraço mais quentinho de ${kw.nome} pra você, ${nome}! Sempre que precisar de apoio, tô bem aqui!`, {
      acao: `${kw.nome} voa rapidinho e dá um abraço apertadinho na bochecha de ${nome}`, pos: `${kw.nome} sorri feliz soltando um brilho suave`, intent: 'abraco'
    });
  }
  if (nb.classe === 'cantar' || /\b(canta pra mim|canta uma musica|sabe cantar|canta comigo)\b/.test(low)) {
    const fCant = kw.id === 'sass'
      ? `Ssss... lá-sol-mi~ ♪ "Quando o tempo gira e a maré acalma, cada coração encontra a própria melodia~" Que tal esse acorde, ${nome}?`
      : kw.id === 'plagg'
        ? `♪ "Queijo fedidinho, meu amor eterno, no verão ou no inverno~" ♪ — pronto, mereço um Grammy e um Camembert!`
        : `${abr}♪ "Entre estrelas brilhando no céu, nossa parceria nunca perde a magia~" ♪ Haha, não sou profissional mas cantei de coração, ${nome}!`;
    return responder(fCant, { acao: `${kw.nome} fecha os olhinhos cantando animado no ritmo`, intent: 'cantar' });
  }
  if (nb.classe === 'elogio' || /\b(me elogia|faz um elogio|fala algo bonito pra mim|sou bonito|sou legal)\b/.test(low)) {
    return responder(
      `${abr}você tem uma criatividade rara, um coração gigante e deixa qualquer conversa aqui muito mais viva, ${nome}! Nunca duvide do quanto você é incrível!`,
      { acao: `${kw.nome} sorri genuinamente orgulhoso de ${nome}`, intent: 'elogio' }
    );
  }
  if (nb.classe === 'sobre_usuario' || /\b(quem sou eu|o que voce acha de mim|o que vc acha de mim|voce me conhece)\b/.test(low)) {
    return responder(
      `${v.prefixo}Você é *${nome}*, meu portador(a) do Miraculous de ${kw.miraculous} (nosso vínculo tá em *${vinculo}%*!). Eu te acho super autêntico(a), criativo(a) e alguém em quem eu confio de olhos fechados!`,
      { acao: `${kw.nome} olha para ${nome} com carinho e orgulho`, intent: 'sobre_usuario' }
    );
  }
  if (nb.classe === 'rotina' || /\b(voce dorme|onde voce mora|o que ta fazendo|o que voce ta fazendo|ta acordado|como foi seu dia|voce estuda)\b/.test(low)) {
    if (/\b(mora|vive|casa)\b/.test(low)) {
      return responder(`${abr}eu moro dentro da Caixa dos Miraculous — mas quando estamos juntos, meu lugar favorito é pertinho da joia de ${kw.miraculous} com você, ${nome}!`, { intent: 'rotina' });
    }
    if (/\b(dorme|acordado|sono)\b/.test(low)) {
      return responder(`${v.prefixo}Kwamis não precisam dormir como humanos, ${nome}, mas às vezes eu tiro um cochilinho flutuando perto da joia — e acordo na hora que você chama!`, { intent: 'rotina' });
    }
    return responder(`${abr}tava aqui flutuando de olho no movimento do chat esperando você me chamar, ${nome}! E você, o que tá aprontando agora?`, { intent: 'rotina' });
  }
  if (nb.classe === 'criador') {
    return responder(`${abr}quem criou e moldou todo o ViperBot foi o *Coelred (Caio)* — e eu sou *${kw.nome}*, o Kwami de ${kw.miraculous}!`, { intent: 'criador' });
  }
  if (/\b(posso te fazer uma pergunta|posso perguntar|te perguntar uma coisa)\b/.test(low)) {
    return responder(`${abr}claro que pode, ${nome}! Manda ver que eu respondo com 100% de sinceridade!`, { intent: 'permissao' });
  }
  if (/\b(tem namorad|ta namorando|crush|apaixonado|apaixonada)\b/.test(low)) {
    const fNam = kw.id === 'plagg'
      ? `Meu único romance verdadeiro e eterno é com um queijo Camembert bem cremoso, ${nome}!`
      : `${abr}Kwamis são seres mágicos abstratos, ${nome}, a gente não namora — mas eu adoro shippar e torcer pelas histórias de vocês na house, haha!`;
    return responder(fNam, { intent: 'romance' });
  }
  if (/\b(segredo|me conta um segredo)\b/.test(low)) {
    return responder(`${v.prefixo}Promete não espalhar? Às vezes dentro da Caixa dos Miraculous, quando ninguém tá vendo, a gente faz competição de quem flutua dando mais piruetas sem derrubar o queijo do Plagg!`, { intent: 'segredo' });
  }

  // --- 5. ESCOLHAS & COMPARAÇÕES (`entre X e Y` / `X ou Y` / `X vs Y`) ---
  const par = extrairEscolhaNatural(msgLimpa);
  if (par) {
    const [opA, opB] = par;
    const cA = acharConceitoMundo(opA);
    const cB = acharConceitoMundo(opB);
    const nA = norm(opA), nB = norm(opB);

    let scoreA = 0, scoreB = 0;
    if (cA && cA.afinidade.includes(kw.id)) scoreA += 3;
    if (cB && cB.afinidade.includes(kw.id)) scoreB += 3;
    if (v.corMatch?.test(nA) || norm(kw.comida).includes(nA) || norm(v.ama).includes(nA)) scoreA += 4;
    if (v.corMatch?.test(nB) || norm(kw.comida).includes(nB) || norm(v.ama).includes(nB)) scoreB += 4;
    if (scoreA === scoreB) {
      if ((nA.length + kw.id.charCodeAt(0) + hist.length) % 2 === 0) scoreA += 1;
      else scoreB += 1;
    }

    const venc = scoreA >= scoreB ? opA : opB;
    const perd = scoreA >= scoreB ? opB : opA;
    const cVenc = scoreA >= scoreB ? cA : cB;
    const cPerd = scoreA >= scoreB ? cB : cA;

    let falaEscolha;
    if (cVenc && cPerd) {
      falaEscolha = `${abr}olha, ${nome}, *${perd}* tem ${cPerd.tracos}, mas eu fico com *${venc}* porque tem ${cVenc.tracos}! Combina muito mais comigo — e você, escolheria qual?`;
    } else if (cVenc) {
      falaEscolha = `${abr}entre *${opA}* e *${opB}*, eu escolho *${venc}* sem dúvida! Tem ${cVenc.tracos}, bem a minha cara. Você também prefere *${venc}*?`;
    } else if (cPerd) {
      falaEscolha = `${abr}mesmo sabendo que *${perd}* tem ${cPerd.tracos}, hoje eu vou de *${venc}*! Às vezes variar o ritmo faz bem — qual é o seu favorito?`;
    } else {
      const razaoKw = v.tom === 'sarcastico'
        ? `soa muito mais divertido e dá menos trabalho do que *${perd}*`
        : v.tom === 'doce_alegre'
          ? `tem uma energia muito mais leve e animada do que *${perd}* hihi`
          : `tem uma sintonia que combina bem mais comigo do que *${perd}*`;
      falaEscolha = `${abr}entre *${opA}* e *${opB}*, meu voto vai pra *${venc}*! Pra mim ${razaoKw}. E você, prefere *${opA}* ou *${opB}*?`;
    }

    return responder(falaEscolha, {
      acao: `${kw.nome} apoia a patinha no queixo comparando ${opA} e ${opB}`,
      pos: `${kw.nome} olha curioso querendo saber qual dos dois ${nome} prefere`,
      pens: `${venc} realmente combina mais comigo`,
      intent: 'escolha', topic: `${opA} e ${opB}`, choiceA: opA, choiceB: opB, chosen: venc
    });
  }

  // --- 6. PERGUNTAS PESSOAIS DO KWAMI (COR, COMIDA, AMIGOS, PERSONAGENS, IDADE, PODER, GOSTOS, SONHO, MEDO) ---
  if (/\b(cor favorita|cor preferida|qual sua cor|qual e sua cor|qual eh sua cor|que cor voce gosta|que cor vc gosta|gosta da cor)\b/.test(low) ||
      (/\b(cor|cores)\b/.test(low) && /\b(ciano|turquesa|azul|verde|vermelho|rosa|roxo|lilas|preto|branco|amarelo|dourado|laranja|vinho|prata)\b/.test(low))) {
    const mCor = low.match(/\b(ciano|turquesa|verde[- ]?agua|esmeralda|azul|verde|vermelho|rosa|roxo|lilas|violeta|preto|negro|branco|amarelo|dourado|ouro|laranja|vinho|prata|cinza|magenta)\b/);
    if (mCor) {
      if (v.corMatch && v.corMatch.test(mCor[1])) {
        return responder(`${v.prefixo}Acertou em cheio, ${nome}! *${v.corFav}* é mesmo a minha cor favorita — ${v.corNota}! E qual é a sua?`, { intent: 'cor', topic: v.corFav });
      }
      return responder(`${abr}*${mCor[1]}* até é bonita, ${nome}, mas a minha favorita de verdade é *${v.corFav}* — ${v.corNota}! Você curte ${mCor[1]}?`, { intent: 'cor', topic: v.corFav });
    }
    return responder(`${v.prefixo}Minha cor favorita é *${v.corFav}*, ${nome}! ${cap1(v.corNota)}. E a sua?`, { intent: 'cor', topic: v.corFav });
  }

  if (/\b(comida favorita|comida preferida|o que voce come|o que vc come|gosta de comer|ta com fome|esta com fome|quer comer|qual seu lanche)\b/.test(low)) {
    const extraF = fome <= 15 ? `Hoje já tô bem satisfeito(a), mas só de falar já dá vontade!` : `Se aparecer por aqui hoje eu faço festa!`;
    return responder(`${v.prefixo}Minha comida favorita no universo inteiro é *${kw.comida}*, ${nome}! ${extraF}`, { intent: 'comida', topic: kw.comida });
  }

  if (/\b(melhor amigo|melhor amiga|seus amigos|amigo favorito)\b/.test(low)) {
    return responder(`${abr}na Caixa eu me dou super bem com ${v.amigos} — mas aqui fora, minha dupla favorita é com você, ${nome}!`, { intent: 'amigos' });
  }

  const outroKw = kwData.kwamis.find(k => k.id !== kw.id && new RegExp(`\\b${norm(k.nome).replace(/[^a-z0-9]/g, '')}\\b|\\b${k.id}\\b`).test(low.replace(/['’`]/g, '')));
  if (outroKw && /\b(acha|pensa|gosta|conhece|fala|sobre|amigo|rival|ele|ela)\b/.test(low)) {
    const vOutro = getKwamiVoice(outroKw.id);
    return responder(`${v.prefixo}*${outroKw.nome}* (${outroKw.miraculous}) é ${vOutro.estilo}! A gente tem jeitos diferentes, mas respeito muito o poder de *${outroKw.poder}* que ${outroKw.nome} carrega.`, { intent: 'opiniao_kwami', topic: outroKw.nome });
  }

  if (/\b(luka|viperion)\b/.test(low) && /\b(acha|gosta|pensa|fala|sobre|quem)\b/.test(low)) {
    const fL = kw.id === 'sass'
      ? `Ssss... o Luka tem a melodia mais calma, sincera e leal que eu já ouvi em séculos. Tenho um orgulho imenso de dividir a Segunda Chance com ele!`
      : `${abr}o Luka é super calmo, talentoso na guitarra e um dos heróis mais confiáveis de Paris!`;
    return responder(fL, { intent: 'personagem', topic: 'Luka' });
  }
  if (/\b(marinette|ladybug|adrien|cat noir|chat noir|alya|nino|kagami|chloe|zoe|lila|cerise|chrysalis)\b/.test(low) && /\b(acha|gosta|pensa|fala|sobre|quem)\b/.test(low)) {
    const fPers = /\b(lila|cerise|chrysalis)\b/.test(low)
      ? `${v.prefixo}Ih, ${nome}... não confio nem um pouco em quem usa mentiras e manipulação pra conseguir o que quer. Todo cuidado é pouco!`
      : /\b(marinette|ladybug)\b/.test(low)
        ? `${abr}a Marinette é criativa, corajosa e tem um coração gigante — às vezes se atrapalha nos planos, mas como Ladybug nunca falha!`
        : /\b(adrien|cat noir|chat noir)\b/.test(low)
          ? `${abr}o Adrien é gentil demais, e como Cat Noir solta umas piadas que até deixam a batalha mais leve!`
          : `${abr}cada personagem em Paris tem uma história cheia de reviravoltas — quem é o seu favorito de acompanhar?`;
    return responder(fPers, { intent: 'personagem', topic: 'Miraculous' });
  }

  if (/\b(quantos anos|sua idade|quando nasceu|de onde veio)\b/.test(low)) return responder(`${abr}${v.idade}! E mesmo depois de tanto tempo, conversar com você sempre me surpreende, ${nome}.`, { intent: 'idade' });
  if (/\b(quem e voce|quem eh voce|qual seu poder|o que voce faz|o que vc faz|qual seu miraculous|seu conceito)\b/.test(low)) return responder(`${v.prefixo}Sou *${kw.nome}*, o Kwami de *${kw.miraculous}*! Represento *${kw.conceito}* e desperto o poder de *${kw.poder}* quando você diz *"${kw.frase}"*!`, { intent: 'identidade' });
  if (/\b(o que voce gosta|o que vc gosta|o que voce ama|o que vc ama|seus hobbies|hobby)\b/.test(low)) return responder(`${abr}eu amo ${v.ama}! E também curto muito quando você puxa assunto comigo assim, ${nome}.`, { intent: 'gostos' });
  if (/\b(o que voce odeia|o que vc odeia|nao gosta de que|o que te irrita)\b/.test(low)) return responder(`${v.prefixo}Sendo bem sincero(a), ${nome}, eu detesto ${v.odeia}! Fora isso, levo tudo numa boa.`, { intent: 'odeia' });
  if (/\b(seu sonho|qual seu sonho|seu desejo|desejo de natal)\b/.test(low)) return responder(`${abr}meu maior sonho é ${v.sonho}! E qual é o seu agora, ${nome}?`, { intent: 'sonho' });
  if (/\b(tem medo|seu medo|do que voce tem medo|do que vc tem medo)\b/.test(low)) return responder(`${v.prefixo}Confesso que o que mais me preocupa é ${v.medo}, ${nome}. Mas com você por perto fico bem mais tranquilo(a)!`, { intent: 'medo' });

  // --- 7. HORA, DATA, CÁLCULO, PIADA, ENCICLOPÉDIA EXPLICITA ---
  if (/\b(que horas sao|que hora e|qual a hora|horario agora)\b/.test(low)) {
    const h = new Date().toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });
    return responder(`${v.prefixo}Agora são *${h}* (horário de Brasília), ${nome}!`, { intent: 'hora' });
  }
  if (/\b(que dia e hoje|qual a data|data de hoje)\b/.test(low)) {
    const d = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
    return responder(`${abr}hoje é *${d}*, ${nome}!`, { intent: 'data' });
  }
  const calc = calcularExpressaoSegura(msgLimpa);
  if (calc) {
    return responder(`${abr}essa eu sei de cabeça! *${calc.expr}* dá exatamente *${calc.res}*, ${nome}!`, { intent: 'calc' });
  }
  if (nb.classe === 'piada' || /\b(piada|me faz rir|conta uma piada|algo engracado)\b/.test(low)) {
    return responder(
      `${v.prefixo}${escolherUnico(`${chave}_piada`, [
        `Por que o Plagg nunca ganha no esconde-esconde? Porque o cheiro do Camembert entrega ele antes de contar até três, haha!`,
        `O que o violão falou pra guitarra? "Calma amiga, você tá muito elétrica hoje!" — confessa que deu pelo menos um sorrisinho, ${nome}!`,
        `Por que o computador foi no médico? Porque tava cheio de vírus e sem bateria pra aguentar a semana!`
      ])}`,
      { acao: `${kw.nome} segura o riso antes de contar a piada`, intent: 'piada' }
    );
  }
  const mFato = msgLimpa.match(/^(?:o que [eé]|o que eh|quem [eé]|quem eh|quem foi|onde fica|me explica o que [eé]|significado de)\s+(.{3,45})/i);
  if (mFato && !/\b(voce|vc|tu|eu|seu|sua|mim)\b/i.test(mFato[1])) {
    const fato = await buscarWikipediaPT(mFato[1].replace(/[?!.]+$/g, '').trim());
    if (fato?.resumo) {
      return responder(`${abr}pelo que eu sei sobre *${fato.titulo}*: ${fato.resumo.slice(0, 240)}... Interessante, né, ${nome}?`, { intent: 'factual', topic: fato.titulo });
    }
  }

  // --- 8. CARINHO, TUDO BEM, TRISTEZA, ALEGRIA, CONSELHO, OBRIGADO ---
  if (nb.classe === 'carinho' || /\b(gosta de mim|vc gosta de mim|voce gosta de mim|me ama|somos amigos|confia em mim|te amo|amo voce|amo vc|te adoro|voce e lindo|vc e lindo|voce e fofo|voce e fofa|melhor kwami)\b/.test(low)) {
    const fC = kw.id === 'sass'
      ? `Ssss... mais do que palavras explicam, ${nome}. A melodia do seu coração faz nossa parceria valer cada segundo.`
      : kw.id === 'plagg'
        ? `Ei, não me deixa sem graça na frente do chat, ${nome}... tá bom, eu gosto MUITO de você — quase tanto quanto de Camembert!`
        : kw.id === 'mannoli'
          ? `Oparh, EU TE ADORO MUITOOO, ${nome}!! Hihi, meu coraçãozinho até acelera de felicidade! 🌺`
          : `${abr}claro que eu gosto muito de você, ${nome}! Nosso vínculo (${vinculo}%) é super especial pra mim!`;
    return responder(fC, { acao: `${kw.nome} encosta a cabecinha carinhosamente perto de ${nome}`, pos: `${kw.nome} solta faíscas brilhantes de alegria`, intent: 'carinho' });
  }
  if (nb.classe === 'saudacao_tb' || /\b(tudo bem|td bem|como vai|como voce ta|como vc ta|como esta|ta bem|tudo certo|tudo bom)\b/.test(low)) {
    const fTb = kw.id === 'mannoli'
      ? escolherUnico(`${chave}_tb`, [`Oparh, tudo ótimo sim hihi! 🌺 Minhas asinhas tão cheias de energia hoje — e você, ${nome}, como tá?`, `Tô super feliz e leve, ${nome}!! Me conta como tá sendo seu dia hihi!`])
      : kw.id === 'sass'
        ? escolherUnico(`${chave}_tb`, [`Ssss... tudo muito bem por aqui, ${nome}. O dia está em perfeita harmonia — e como você está?`, `Ssss... estou sereno e bem, ${nome}, obrigado por perguntar! E com você, tudo tranquilo?`])
        : kw.id === 'plagg'
          ? escolherUnico(`${chave}_tb`, [`Tô ótimo evitando trabalho com sucesso, ${nome}! E tu, sobreviveu ao dia?`, `Tô vivíssimo e pensando em queijo, ${nome}! E aí, tudo certo?`])
          : escolherUnico(`${chave}_tb`, [`${abr}tudo ótimo sim, ${nome}! Bem melhor agora que você me chamou — e você, como tá hoje?`, `${v.prefixo}tô super bem por aqui, ${nome}! Aconteceu alguma coisa legal hoje?`]);
    return responder(fTb, { acao: `${kw.nome} abre um sorrisão animado ao ouvir ${nome}`, intent: 'como_esta' });
  }
  if (nb.classe === 'apoio' || /\b(triste|cansad|chorand|mal|chatead|ansios|estressad|sozinh|desanim|desistir|dificil|exausto|exaust)\b/.test(low)) {
    return responder(
      escolherUnico(`${chave}_tris`, [
        `${v.prefixo}Ei, ${nome}... respira fundo comigo um pouquinho. Dias pesados sugam mesmo a energia, mas você não tá sozinho(a) — tô aqui do seu lado.`,
        `${abr}sinto muito que você esteja se sentindo assim agora, ${nome}. Pega leve com você hoje e, se quiser desabafar, tô ouvindo com calma.`
      ]),
      { acao: `${kw.nome} pousa suavemente perto de ${nome} com olhar acolhedor`, intent: 'desabafo' }
    );
  }
  if (/\b(feliz|consegui|passei|ganhei|animad|empolgad|amei|adorei|venci|sucesso|deu certo|eba+)\b/.test(low)) {
    return responder(`${abr}ISSO AÍ, ${nome}!! Eu sabia que você ia mandar bem demais — parabéns de verdade, comemora muito!`, { acao: `${kw.nome} dá piruetas animadas comemorando`, intent: 'alegria' });
  }
  if (nb.classe === 'conselho' || /\b(conselho|o que eu faco|oque eu faco|me ajuda a decidir|estou em duvida|to em duvida)\b/.test(low)) {
    return responder(`${abr}meu conselho sincero, ${nome}: respira fundo e escolhe primeiro o que te traz paz de verdade, sem agir no calor do momento. O que tá pesando mais nessa decisão?`, { intent: 'conselho' });
  }
  if (/\b(obrigado|obrigada|obg|valeu|vlw|brigad)\b/.test(low)) {
    return responder(`${v.prefixo}Imagina, ${nome}! Sempre que precisar de mim é só chamar!`, { intent: 'gratidao' });
  }

  // --- 9. FOLLOW-UP CONTEXTUAL ("por quê?", "sério?", "e você?", "me conta mais", "kkk") ---
  if (last && /\b(por que|porque|pq)\b/.test(low) && low.length <= 28) {
    if (last.intent === 'escolha' && last.chosen) {
      return responder(`${abr}porque *${last.chosen}* combina muito mais com o meu jeito (${v.estilo.split(',')[0]}) e tem uma energia bem mais marcante do que *${last.chosen === last.choiceA ? last.choiceB : last.choiceA}*, ${nome}!`, { intent: 'followup_pq', topic: last.chosen });
    }
    return responder(`${v.prefixo}porque eu sempre falo o que eu sinto de verdade, ${nome} — sem ficar fingindo opinião só por educação!`, { intent: 'followup_pq', topic: last.topic });
  }
  if (last && low.length <= 18 && /^(kkk+|haha+|rs+|sim|nao|não|serio|sério|vdd|verdade|ue|ué|nossa|ata|hm+|e voce|e vc|mentira|jura)\b/.test(low)) {
    return responder(
      escolherUnico(`${chave}_fup`, [
        `${abr}haha pois é, ${nome}! Comigo o papo é sempre sincero!`,
        `${v.prefixo}sério mesmo, ${nome}! E o que você acha disso?`,
        `${abr}curti essa reação, ${nome}! E agora, qual vai ser?`
      ]),
      { intent: 'followup', topic: last.topic }
    );
  }

  // --- 10. GOSTO / OPINIÃO SOBRE QUALQUER COISA ("você gosta de X?" / "o que acha de X?") ---
  const conceito = acharConceitoMundo(msgLimpa);
  if (conceito) {
    const gostaMuito = conceito.afinidade.includes(kw.id);
    const fConc = gostaMuito
      ? `${abr}eu curto demais *${conceito.nome}*, ${nome}! Tem ${conceito.tracos} — combina muito comigo!`
      : `${v.prefixo}eu acho *${conceito.nome}* bem interessante, ${nome}, principalmente por causa de ${conceito.tracos}. Você curte muito?`;
    return responder(fConc, { intent: 'conceito', topic: conceito.nome });
  }
  const alvoOp = extrairAlvoGostoOuOpiniao(msgLimpa);
  if (alvoOp && alvoOp.length >= 2) {
    const fOp = /\b(gosta|curte|ama)\b/.test(low)
      ? `${abr}eu curto sim *${alvoOp}*, ${nome}! Ainda mais quando dá pra aproveitar junto com quem a gente gosta — você curte muito também?`
      : `${v.prefixo}falando sério sobre *${alvoOp}*, ${nome}: eu acho bem interessante! Cada detalhe tem seu charme quando a gente olha com calma — o que você acha?`;
    return responder(fOp, { intent: 'opiniao_alvo', topic: alvoOp });
  }

  // --- 11. SAUDAÇÃO / DESPEDIDA ---
  if (/^(oi+|ola+|oie+|eae|salve|hey|oparh|bom dia|boa tarde|boa noite|fala)\b/.test(low) && low.length <= 34) {
    const fS = /boa noite/.test(low)
      ? `${v.prefixo}Boa noite, ${nome}! Descansa bastante hoje — fico de guarda aqui pertinho!`
      : /bom dia/.test(low)
        ? `${abr}bom diaa, ${nome}! Bora fazer hoje ser um dia bem leve e legal!`
        : `${abr}oii, ${nome}! Que bom que você me chamou — o que tá rolando por aí agora?`;
    return responder(fS, { acao: `${kw.nome} acena animado na altura do olhar de ${nome}`, intent: 'saudacao' });
  }
  if (/^(tchau|flw|ate mais|ate logo|fui|vou dormir)\b/.test(low)) {
    return responder(`${v.prefixo}Até já, ${nome}! Qualquer coisa é só chamar pelo meu nome que eu apareço na hora!`, { intent: 'despedida' });
  }

  // --- 12. PERGUNTA ABERTA OU CONVERSA LIVRE NATURAL (ZERO ROBÔ, ZERO "ENTRE X E Y"!) ---
  if (msgLimpa.includes('?')) {
    const porTomQ = {
      sabio: [
        `Ssss... pensando com calma no que você perguntou, ${nome}: eu acredito que sim, desde que você siga sua intuição sem pressa. O que o seu coração tá dizendo?`,
        `Ssss... essa é daquelas perguntas que merecem ouvir a própria melodia antes de responder, ${nome}. Eu diria que vale muito a pena — qual é o seu palpite?`
      ],
      sarcastico: [
        `Haha, olha as perguntas que você me faz, ${nome}! Olha, do meu ponto de vista preguiçoso, se der menos trabalho e for mais divertido, a resposta é um grande SIM!`,
        `Sinceramente, ${nome}? Eu apostaria que sim — e se der errado a gente ri depois, simples assim!`
      ],
      doce_alegre: [
        `Oparh, que pergunta legal, ${nome}!! Hihi, eu acho que sim com certeza — ainda mais com a energia boa que você coloca nas coisas!`,
        `Aii, pensando nisso com carinho, ${nome}, eu torço muito pra que sim!! Me conta o que te fez pensar nisso!`
      ]
    };
    const poolQ = porTomQ[v.tom] || [
      `${abr}eu acho que sim, ${nome}! Faz bastante sentido olhando do meu jeito — e você, já tem um palpite sobre isso?`,
      `${v.prefixo}pelo que eu sinto da conversa, ${nome}, eu diria que vale a pena sim! Me conta o que você acha também!`
    ];
    return responder(escolherUnico(`${chave}_q_nat`, poolQ), { acao: `${kw.nome} pensa com calma olhando para ${nome}`, intent: 'pergunta_natural' });
  }

  const livresPorTom = {
    sabio: [
      `Ssss... faz todo sentido o que você disse, ${nome}. Gosto do jeito calmo e verdadeiro como você compartilha as coisas comigo.`,
      `Ssss... tô te ouvindo com atenção, ${nome}. Cada detalhe que você traz deixa a nossa conversa mais interessante.`
    ],
    sarcastico: [
      `Haha, você sempre chega com cada comentário bom, ${nome} — pelo menos comigo no grupo ninguém morre de tédio!`,
      `Tô ligado no que você disse, ${nome}! Aprovo 100%, só não me pede pra fazer esforço extra hoje!`
    ],
    doce_alegre: [
      `Oparh, adorei saber disso, ${nome}!! Hihi, você sempre deixa o chat muito mais animado!`,
      `Que legal você comentar isso, ${nome}!! Continua me contando que eu adoro conversar contigo!`
    ]
  };
  const poolL = livresPorTom[v.tom] || [
    `${abr}tô acompanhando o que você disse, ${nome}! Sempre bom conversar com você assim sem filtro.`,
    `${v.prefixo}curti você compartilhar isso comigo, ${nome} — o que mais tá passando pela sua cabeça hoje?`
  ];
  return responder(escolherUnico(`${chave}_liv_nat`, poolL), { intent: 'livre' });
}

// =========================================================================
// 5. IA CONVERSACIONAL GERAL PRÓPRIA (PARA !gpt / !ia / !bot — 100% SEM API!)
//    ZERO WIKIPÉDIA EM "OI!" OU "TUDO BEM?"!
// =========================================================================
async function gerarRespostaViperIAPropria(systemPrompt, userMessage) {
  const q = String(userMessage || '').trim();
  const sysLow = norm(systemPrompt);
  const low = norm(q);
  if (!q) return 'Oi!! Pode mandar sua pergunta, conta, ideia ou só bater papo comigo aqui! ✨';

  // 1. Se o prompt pedir para responder como um Kwami específico, usa o motor de Kwami!
  for (const k of kwData.kwamis) {
    if (sysLow.includes(`voce e ${norm(k.nome)}`) || sysLow.includes(`kwami ${k.id}`)) {
      const r = await gerarDialogoKwamiProprio({ kwamiId: k.id, pushName: 'Portador', mensagemUsuario: q });
      return r.fala;
    }
  }

  // 2. Memória ensinada (!ensinar)
  const ens = buscarRespostaAprendida(q, 'todos');
  if (ens?.resposta) return ens.resposta;

  // 3. Conversa natural PRIMEIRO (ANTES de qualquer Wikipédia!)
  if (/^(oi+|ola+|oie+|eae|salve|hey|opa+|oparh|fala|bom dia|boa tarde|boa noite)[\s!?.]*$/.test(low)) {
    if (/boa noite/.test(low)) return 'Boa noite!! 🌙 Como foi o seu dia? Se precisar de ajuda com algo ou quiser jogar no grupo, tô por aqui!';
    if (/bom dia/.test(low)) return 'Bom diaa!! ☀️ Energia recarregada por aqui — o que a gente vai aprontar hoje?';
    if (/boa tarde/.test(low)) return 'Boa tarde!! ✨ Tudo certo por aí? Manda sua ideia ou pergunta!';
    return escolherUnico('viper_gpt_oi', [
      'Oii!! ✨ Tudo certo por aqui! Pode me perguntar qualquer coisa, pedir contas, ideias, conselhos ou só bater papo!',
      'E aí!! 🐍 Tô 100% online por aqui — em que posso te ajudar agora?',
      'Olá!! 🩵 Que bom falar com você! Manda sua dúvida ou assunto!'
    ]);
  }
  if (/\b(tudo bem|td bem|como vai|como voce ta|como vc ta|como esta|ta bem|tudo certo|tudo bom|beleza)\b/.test(low) && low.length <= 42) {
    return escolherUnico('viper_gpt_tb', [
      'Tudo ótimo por aqui!! ✨ Rodando liso e pronto pra conversar — e com você, como tá sendo o seu dia?',
      'Tô super bem, obrigado por perguntar! 🩵 E você, tá de boa hoje ou precisando de ajuda com alguma coisa?',
      '100% firme e animado por aqui! 🐍 Me conta o que tá rolando de bom por aí!'
    ]);
  }
  if (/\b(obrigado|obrigada|obg|valeu|vlw|brigad)\b/.test(low) && low.length <= 36) {
    return 'Imagina!! 🩵 Sempre que precisar, é só chamar que eu tô por aqui!';
  }
  if (/^(tchau|flw|ate mais|ate logo|fui|vou dormir)\b/.test(low) && low.length <= 32) {
    return 'Até mais!! 👋 Descansa bem e volta quando quiser conversar ou jogar no grupo!';
  }
  if (/\b(quem e voce|quem eh voce|qual seu nome|quem te criou|quem e seu dono|o que voce faz|o que voce sabe fazer)\b/.test(low)) {
    return '🐍 Eu sou a *ViperAI*, a inteligência artificial própria do *ViperBot* (criado pelo Coelred)! Posso conversar contigo, fazer cálculos, comparar opções ("entre X e Y"), criar poemas/bios/ideias, pesquisar fatos reais ("o que é X") e aprender respostas novas com *!ensinar*!';
  }
  if (/\b(te amo|amo voce|amo vc|voce e incrivel|voce e demais|gosto de voce)\b/.test(low)) {
    return 'Awwn, obrigado pelo carinho!! 🩵 Fico muito feliz de ser útil e divertir o grupo com você!';
  }
  if (/\b(triste|cansad|chorand|ansios|estressad|sozinh|desanim|mal hoje|tedio|entediad)\b/.test(low)) {
    if (/\b(tedio|entediad)\b/.test(low)) {
      return 'Bora espantar esse tédio agora!! 🎮 Que tal puxar um *!eununca*, *!verdade*, *!dino*, *!arcade* ou conversar com seu Kwami?';
    }
    return 'Ei, respira fundo um pouquinho 🩵 Dias pesados acontecem mesmo — pega leve com você hoje, toma uma água e, se quiser desabafar ou só distrair a mente, tô aqui!';
  }
  if (/\b(que horas sao|que hora e|qual a hora)\b/.test(low)) {
    const h = new Date().toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });
    return `🕒 Agora são exatamente *${h}* (horário de Brasília)!`;
  }
  if (/\b(que dia e hoje|qual a data|data de hoje)\b/.test(low)) {
    const d = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
    return `📅 Hoje é *${d}*!`;
  }
  if (/\b(piada|me faz rir|conta uma piada)\b/.test(low)) {
    return escolherUnico('viper_gpt_piada', [
      '😂 Por que o programador levou um casaco pro trabalho? Porque o código dele estava cheio de *bugs* gelados... tá bom, a próxima vai ser melhor!',
      '😂 O que o zero disse pro oito? "Adorei seu cinto novo!"',
      '😂 Por que o celular foi ao psicólogo? Porque perdeu todos os seus contatos!'
    ]);
  }
  const mDizerG = q.match(/^(?:poderia|pode|consegue)?\s*(?:falar|dizer|diz|fala|repetir|repete)\s+["'“”]?([^"'“”?]{1,60}?)["'“”]?(?:\s*(?:por favor|pfv|pf))?[?!.\s]*$/i);
  if (mDizerG && !/\b(sobre|de|da|do|que|como|qual|quais)\b/i.test(mDizerG[1].split(/\s+/)[0])) {
    return `💬 ${cap1(mDizerG[1].trim())}! ✨`;
  }

  // 4. Matemática exata (operações, %, raiz!)
  const calc = calcularExpressaoSegura(q);
  if (calc) {
    return `🧮 *Cálculo:* \`${calc.expr}\` = *${calc.res}*`;
  }

  // 5. Comparação / Escolha (`entre X e Y` / `X ou Y` / `X vs Y`)
  const par = extrairEscolhaNatural(q);
  if (par) {
    const [a, b] = par;
    const cA = acharConceitoMundo(a);
    const cB = acharConceitoMundo(b);
    if (cA && cB) {
      return `⚖️ *${cap1(a)}* se destaca por ${cA.tracos}, enquanto *${cap1(b)}* brilha por ${cB.tracos}. Se você busca a vibe de *${a}*, vai sem medo; se prefere o clima de *${b}*, é a melhor pedida!`;
    }
    return `⚖️ Entre *${a}* e *${b}*: *${a}* funciona melhor se você quer praticidade agora, enquanto *${b}* costuma ser a escolha mais diferente e marcante!`;
  }

  // 6. Geradores criativos (poema, história, bio, conselho)
  const termoCriativo = q
    .replace(/^(?:cria|crie|faz|faca|faça|escreva|escreve|gera|gere|me da|me dê)\s+(?:um|uma)?\s*(?:poema|verso|rima|historia|história|bio|legenda|conselho|dica|ideia)\s*(?:sobre|de|para|pra)?\s*/i, '')
    .replace(/[?!.]+$/g, '')
    .trim();
  if (/\b(poema|verso|rima)\b/.test(low)) {
    const t = termoCriativo || 'as estrelas';
    return `✨ *Poema sobre ${t}:*\nSob o brilho calmo da noite estrelada,\nGuarda-se o encanto de *${t}* no ar,\nCada passo firme abre nova estrada,\nPara quem tem coragem de sonhar.`;
  }
  if (/\b(historia|história|conto|cena)\b/.test(low) && /\b(cria|crie|faz|faca|faça|escreva|inventa|conta)\b/.test(low)) {
    const t = termoCriativo || 'uma noite misteriosa em Paris';
    return `📖 *Mini-História (${t}):*\nTudo começou quando as luzes piscaram sobre *${t}*. Em meio ao silêncio inesperado, dois aliados perceberam que a pista que procuravam há semanas estava bem diante dos olhos — e que aquela noite mudaria tudo para sempre.`;
  }
  if (/\b(bio|nick|legenda)\b/.test(low) && /\b(cria|crie|faz|faca|faça|ideia|gera)\b/.test(low)) {
    const t = termoCriativo || 'estilo único';
    return `✨ *Sugestões criativas (${t}):*\n1) ✧ *${t}* · seguindo a própria melodia 🫧\n2) ⊹ entre estrelas e segundas chances · ${t} 🩵\n3) ⋆｡˚ ${t} · brilho próprio 24h ✨`;
  }
  if (/\b(conselho|dica|o que eu faco|oque eu faco|me ajuda)\b/.test(low)) {
    return `💡 *Conselho ViperAI:*\n1) Foque primeiro no que depende só de você agora.\n2) Divida a situação em um primeiro passo pequeno e possível hoje.\n3) Teste rápido, observe o resultado e ajuste com calma!`;
  }

  // 7. Enciclopédia Wikipédia PT — SOMENTE quando for pergunta factual/informativa explícita!
  const mEnc = q.match(/^(?:o que [eé]|o que eh|quem [eé]|quem eh|quem foi|onde fica|quando foi|como funciona|me explica|explique|fale sobre|me fale sobre|historia de|história de|significado de|defina|definicao de|definição de|curiosidade sobre)\s+(.{3,65})/i);
  if (mEnc) {
    const termoEnc = mEnc[1].replace(/[?!.]+$/g, '').trim();
    const fato = await buscarWikipediaPT(termoEnc);
    if (fato?.resumo) {
      return `🧠 *ViperAI · ${fato.titulo}*\n\n${fato.resumo}`;
    }
  }

  // 8. Conceito conhecido do mundo
  const conc = acharConceitoMundo(q);
  if (conc) {
    return `🧠 Sobre *${conc.nome}*: o que mais chama atenção é ${conc.tracos}! Se quiser comparar com outra coisa, me pergunta *"entre ${conc.nome} e ..."*!`;
  }

  // 9. Resposta conversacional natural (SEM jogar Wikipédia aleatória!)
  if (q.includes('?')) {
    return escolherUnico('viper_gpt_q', [
      `💭 Boa pergunta! Pensando no que você trouxe, o mais importante é olhar pro contexto e testar a opção que faz mais sentido pra você agora. Quer me contar mais detalhes ou comparar duas opções?`,
      `✨ Interessante pensar nisso! Se quiser um fato específico, pode perguntar *"o que é..."*, fazer uma conta ou até me ensinar uma resposta personalizada com *!ensinar*!`
    ]);
  }
  return `✨ Entendi o que você disse! Se quiser puxar um papo, comparar escolhas (*"entre X e Y"*), fazer contas, pedir um poema/história ou pesquisar *"o que é..."*, é só mandar aqui!`;
}

module.exports = {
  KWAMI_PROFILES,
  getKwamiVoice,
  getEmojiKwami,
  extrairEscolhaNatural,
  avaliarTomMensagem,
  gerarDialogoKwamiProprio,
  gerarRespostaViperIAPropria,
  buscarWikipediaPT,
  classificarNaiveBayes,
  ensinarRespostaIA,
  esquecerRespostaIA,
  buscarRespostaAprendida
};
