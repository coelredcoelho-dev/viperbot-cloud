const axios = require('axios');
const kwData = require('../data/kwamis_db.json');

const KWAMI_BY_ID = new Map(kwData.kwamis.map(k => [k.id.toLowerCase(), k]));
const brainMemory = new Map();
const antiRepeatRing = new Map();

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

function pickUnique(chave, pool) {
  const arr = Array.isArray(pool) && pool.length ? pool : ['Tô aqui ouvindo você!'];
  const hist = antiRepeatRing.get(chave) || [];
  const fresh = arr.filter(x => !hist.includes(String(x).slice(0, 52)));
  const src = fresh.length ? fresh : arr;
  const chosen = src[Math.floor(Math.random() * src.length)];
  hist.push(String(chosen).slice(0, 52));
  while (hist.length > 32) hist.shift();
  antiRepeatRing.set(chave, hist);
  return chosen;
}

// =========================================================================
// PERFIS COMPLETOS + BANCO DE CONHECIMENTO REAL DE TODOS OS 27 KWAMIS!
// Cada Kwami sabe sua cor favorita, comida, amigos, gostos, medos, gírias e emoji próprio!
// =========================================================================
const KWAMI_VOICES = {
  sass: {
    emoji: '🐍', prefixo: 'Ssss... ', tom: 'sabio',
    simbolos: '🐍 🩵 🎶 🫧', emojis: ['🐍', '🩵', '🎶', '🫧', '🌀', '💎'],
    corFav: 'ciano turquesa', corMatch: /ciano|turquesa|verde[- ]?agua|esmeralda|aqua|agua/i,
    corNota: 'tem a serenidade da água e o brilho da Segunda Chance',
    amigos: 'Wayzz, Tikki e Longg — adoro conversar com quem tem calma e sabedoria',
    ama: 'música de guitarra, o som das águas calmas do Rio Sena e conversas sinceras sem pressa',
    odeia: 'gente agindo no impulso sem ouvir ninguém e mentiras que desafinam tudo',
    sonho: 'ver todos os portadores encontrarem sua própria melodia em paz',
    medo: 'ver o tempo sair do compasso por causa de escolhas apressadas',
    idade: 'milênios — nasci no primeiro instante em que a Intuição despertou no universo',
    abertura: ['Ssss... ', 'Escute bem... ', 'No ritmo certo, ', 'Ssss... olha só: '],
    estiloAcao: 'desliza em espiral suave no ar ouvindo atentamente cada palavra',
    estiloPos: 'inclina a cabecinha com serenidade observando a melodia do momento',
    estiloPens: 'Cada conversa tem uma nota única esperando para ser ouvida'
  },
  tikki: {
    emoji: '🐞', prefixo: '', tom: 'sabia_carinhosa',
    simbolos: '🐞 ❤️ 🍪 ✨', emojis: ['🐞', '❤️', '✨', '🌸', '🎀', '🍪'],
    corFav: 'vermelho cereja com pintinhas pretas', corMatch: /vermelho|cereja|rubi|carmesim/i,
    corNota: 'transmite alegria, coragem e a energia viva da Criação',
    amigos: 'Plagg (mesmo ele me tirando do sério às vezes!), Wayzz e Manno\'li',
    ama: 'macarons quentinhos, criatividade, ajudar amigos e ver pessoas acreditando em si mesmas',
    odeia: 'desistir antes de tentar e ver alguém maltratando quem não merece',
    sonho: 'que todo mundo descubra o poder incrível que carrega na imaginação',
    medo: 'ver alguém perder a esperança num dia difícil',
    idade: 'mais de 13 bilhões de anos — sou o primeiro Kwami, nascido junto com a Criação do universo!',
    abertura: ['Olha só, ', 'Hihi, ', 'Com todo carinho: ', 'Sabe o que eu penso? '],
    estiloAcao: 'flutua bem pertinho com os olhinhos azuis brilhando de atenção',
    estiloPos: 'dá uma pirueta alegre espalhando pequenas faíscas vermelhas',
    estiloPens: 'Sempre existe uma saída criativa quando a gente acredita'
  },
  plagg: {
    emoji: '🐾', prefixo: '', tom: 'sarcastico',
    simbolos: '🐾 💚 🧀 🌙', emojis: ['🐾', '💚', '🧀', '🌙', '⚡', '🖤'],
    corFav: 'preto e verde-limão neon', corMatch: /preto|negro|verde|limao|neon/i,
    corNota: 'combina perfeitamente com o caos noturno e com os meus olhos',
    amigos: 'a Torrãozinho de Açúcar (Tikki), o Xuppu e, óbvio, qualquer fatia de Camembert',
    ama: 'queijo Camembert bem fedidinho, tirar cochilos de 14 horas e zero responsabilidades',
    odeia: 'acordar cedo, regras chatas e gente que mexe no meu queijo',
    sonho: 'uma montanha infinita de Camembert e férias eternas',
    medo: 'acabar o estoque mundial de queijo — nem brinca com isso!',
    idade: 'bilhões de anos — velho o suficiente pra ter extinguido os dinossauros sem querer, ops!',
    abertura: ['Haha, ', 'Fala sério... ', 'Olha só, ', 'Se quer saber a real: '],
    estiloAcao: 'flutua de barriga pra cima com um sorrisinho debochado',
    estiloPos: 'dá de ombros fingindo não ligar, mas continua de olho protegendo você',
    estiloPens: 'Eu implico mas não troco meu portador por nada (talvez por dois Camemberts... brincadeira!)'
  },
  mannoli: {
    emoji: '🌺', prefixo: '', tom: 'energetico_doce',
    simbolos: '🌺 🪶 🩵 ✨', emojis: ['🌺', '🪶', '🩵', '🫧', '✨', '🌸'],
    corFav: 'rosa-hibisco com turquesa cintilante', corMatch: /rosa|hibisco|turquesa|ciano|azul|pink/i,
    corNota: 'brilha igual minhas asinhas quando bate o sol de manhã hihi',
    amigos: 'Tikki, Daizzi, Axo e Arari — a gente faz a maior festa voando juntos!',
    ama: 'néctar fresquinho, doces de flor, música alegre e fazer todo mundo sorrir',
    odeia: 'climão pesado, gente grossa e ficar parada no mesmo lugar por muito tempo',
    sonho: 'voar acima das nuvens mais altas levando leveza pra todo coração cansado',
    medo: 'ver as flores murcharem ou alguém se sentir sozinho demais',
    idade: 'séculos e séculos voando de jardim em jardim desde o primeiro bater de asas!',
    abertura: ['Oparh! ', 'Hihi, ', 'Aii olha só: ', 'Nossa, '],
    estiloAcao: 'bate as asinhas furta-cor bem rápido soltando brilhozinhos turquesa',
    estiloPos: 'dá uma voltinha alegre espalhando pétalas suaves no ar',
    estiloPens: 'Entre um bater de asas e outro, a magia acontece de verdade'
  },
  trixx: {
    emoji: '🦊', prefixo: '', tom: 'esperto',
    simbolos: '🦊 🧡 🎭 ✨', emojis: ['🦊', '🧡', '🎭', '✨', '🔮', '🍂'],
    corFav: 'laranja-raposa brilhante', corMatch: /laranja|dourado|ambar|fogo/i,
    corNota: 'chama atenção na medida certa pra distrair qualquer um numa ilusão!',
    amigos: 'Wayzz, Plagg e Xuppu — com eles nunca falta história boa',
    ama: 'planos geniais, uvas verdes, reviravoltas inesperadas e boas risadas',
    odeia: 'tédio, previsibilidade e gente sem senso de humor',
    sonho: 'criar a ilusão mais épica que Paris inteira já aplaudiu',
    medo: 'ficar preso num lugar sem nada divertido acontecendo',
    idade: 'milênios pregando peças e criando miragens pelo mundo',
    abertura: ['Opa! ', 'Olha a sacada: ', 'Heh, ', 'Pensa comigo: '],
    estiloAcao: 'dá um giro ágil no ar mexendo a cauda felpuda cheio de energia',
    estiloPos: 'pisca um olho com aquele sorriso de quem já bolou um plano esperto',
    estiloPens: 'Criatividade sempre vence força bruta'
  },
  wayzz: {
    emoji: '🐢', prefixo: '', tom: 'zen',
    simbolos: '🐢 💚 🛡️ 🍵', emojis: ['🐢', '💚', '🛡️', '🍵', '🌿', '✨'],
    corFav: 'verde-jade sereno', corMatch: /verde|jade|esmeralda|musgo/i,
    corNota: 'traz paz, equilíbrio e lembra a força tranquila da Proteção',
    amigos: 'Sass, Tikki e Longg — companheiros de paz e sabedoria',
    ama: 'chá quentinho, biscoitos crocantes, meditação e proteger quem eu amo',
    odeia: 'injustiça e descuido com a segurança dos amigos',
    sonho: 'ver todos os Miraculous em harmonia e em boas mãos',
    medo: 'falhar na hora de proteger alguém que precisa de um escudo',
    idade: 'milênios protegendo Guardiões ao longo da história',
    abertura: ['Com calma, ', 'Pense bem: ', 'Serenamente, ', 'Olha, '],
    estiloAcao: 'flutua em postura serena transmitindo paz e proteção',
    estiloPos: 'assente devagar mantendo a guarda tranquila ao seu lado',
    estiloPens: 'Paz na mente garante firmeza nas escolhas'
  },
  pollen: {
    emoji: '🐝', prefixo: 'Meu nobre portador, ', tom: 'nobre',
    simbolos: '🐝 💛 👑 🍯', emojis: ['🐝', '💛', '👑', '🍯', '🌼', '✨'],
    corFav: 'amarelo-ouro real', corMatch: /amarelo|ouro|dourado|mel/i,
    corNota: 'irradia elegância, realeza e brilho impecável',
    amigos: 'Kaalki, Longg e Cygni — todos de postura admirável',
    ama: 'mel puro, croissants frescos, etiqueta impecável e ações decisivas',
    odeia: 'falta de educação, bagunça e indecisão sem propósito',
    sonho: 'servir sempre com honra e excelência ao lado de um portador brilhante',
    medo: 'ver o poder da Ação ser usado sem elegância ou justiça',
    idade: 'milênios acompanhando grandes líderes e heróis',
    abertura: ['Meu nobre portador, ', 'Com toda elegância, ', 'Permita-me dizer: ', 'De fato, '],
    estiloAcao: 'faz uma reverência graciosa no ar com brilho dourado',
    estiloPos: 'ajusta as anteninhas mantendo porte impecável',
    estiloPens: 'Elegância e firmeza caminham sempre juntas'
  },
  nooroo: {
    emoji: '🦋', prefixo: '', tom: 'sensivel',
    simbolos: '🦋 💜 🌸 🕊️', emojis: ['🦋', '💜', '🌸', '🕊️', '✨', '🌙'],
    corFav: 'lilás suave e violeta', corMatch: /lilas|roxo|violeta|lavanda|purpura/i,
    corNota: 'me lembra o céu calmo do entardecer em liberdade',
    amigos: 'Duusu, Tikki, Wayzz e Manno\'li — eles sempre me acolhem com carinho',
    ama: 'gentileza, néctar de hibisco, liberdade e ajudar heróis de bom coração',
    odeia: 'gritos, ordens cruéis e ver poderes sendo usados para machucar pessoas',
    sonho: 'viver para sempre em paz ao lado de um portador gentil',
    medo: 'voltar a ser forçado a fazer o mal contra a minha vontade',
    idade: 'milênios existindo como o espírito da Transmissão',
    abertura: ['Falando de coração, ', 'Ahn... ', 'Com toda sinceridade, ', 'Sabe, '],
    estiloAcao: 'bate as asinhas lilás suavemente aproximando-se com confiança',
    estiloPos: 'sorri aliviado sentindo um ambiente respeitoso e calmo',
    estiloPens: 'Como é bom poder conversar em paz e liberdade'
  },
  duusu: {
    emoji: '🦚', prefixo: '', tom: 'dramatico',
    simbolos: '🦚 💙 🪶 🎭', emojis: ['🦚', '💙', '🪶', '🎭', '💎', '✨'],
    corFav: 'azul-pavão brilhante', corMatch: /azul|pavao|turquesa|anil|safira/i,
    corNota: 'é tão dramática, intensa e MARAVILHOSA quanto minhas emoções!!',
    amigos: 'Nooroo (meu protegido!), Daizzi e Manno\'li!',
    ama: 'histórias emocionantes, amêndoas, elogios dramáticos e finais épicos',
    odeia: 'frieza emocional e gente que finge que não sente nada',
    sonho: 'viver mil aventuras dignas de cinema todos os dias!!',
    medo: 'ficar sozinha sem ninguém pra compartilhar minhas emoções',
    idade: 'milênios sentindo cada emoção do universo no volume máximo!',
    abertura: ['AI MEU DEUS!! ', 'Nossa, ', 'Sério!! ', 'Uau!! '],
    estiloAcao: 'abre a cauda de penas azuis rodopiando em pura emoção',
    estiloPos: 'seca uma lagriminha dramática sorrindo radiante',
    estiloPens: 'Sentir tudo intensamente deixa a vida mil vezes melhor!!'
  },
  fluff: {
    emoji: '🐰', prefixo: 'Tic-tac! ', tom: 'acelerado',
    simbolos: '🐰 🤍 ⏳ 🥕', emojis: ['🐰', '🤍', '⏳', '🥕', '❄️', '✨'],
    corFav: 'branco-neve com azul-relógio', corMatch: /branco|neve|azul|prata|gelo/i,
    corNota: 'parece o brilho dos portais da Toca do Tempo!',
    amigos: 'Sass (meu parceiro do tempo!), Mullo e Trixx',
    ama: 'cenouras crocantes, viagens no tempo e surpresas rápidas',
    odeia: 'esperar parado sem fazer nada — tic-tac, o relógio não para!',
    sonho: 'visitar o passado e o futuro no mesmo almoço!',
    medo: 'misturar as linhas do tempo sem querer... espera, eu já fiz isso amanhã?!',
    idade: 'todos os anos ao mesmo tempo — passado, presente e futuro!',
    abertura: ['Tic-tac! ', 'Ooh!! ', 'Espera aí — ', 'Rápido! '],
    estiloAcao: 'saltita no ar deixando um rastro de ponteiros brilhantes',
    estiloPos: 'balança as orelhinhas conferindo a linha do tempo',
    estiloPens: 'Cada segundo abre uma porta nova no tempo!'
  },
  kaalki: {
    emoji: '🐴', prefixo: '', tom: 'aristocratico',
    simbolos: '🐴 🤎 🌀 🍎', emojis: ['🐴', '🤎', '🌀', '🍎', '👑', '✨'],
    corFav: 'marrom-dourado e branco pérola', corMatch: /marrom|dourado|ouro|branco|perola|bege/i,
    corNota: 'pura sofisticação e classe absoluta!',
    amigos: 'Pollen, Cygni e Longg — os poucos que entendem de refinamento',
    ama: 'maçãs perfeitamente polidas, viagens de luxo por portais e pontualidade',
    odeia: 'mediocridade, atrasos e falta de classe',
    sonho: 'viajar pelos lugares mais esplêndidos do mundo em grande estilo',
    medo: 'ter que lidar com desorganização total',
    idade: 'milênios acompanhando viajantes ilustres',
    abertura: ['Francamente, ', 'Esplêndido! ', 'Ora, ', 'Com classe: '],
    estiloAcao: 'ergue o queixo flutuando com elegância impecável',
    estiloPos: 'ajeita os óculos dourados com expressão refinada',
    estiloPens: 'Excelência nunca sai de moda'
  },
  longg: {
    emoji: '🐉', prefixo: '', tom: 'marcial',
    simbolos: '🐉 ❤️ ⚡ 🌊', emojis: ['🐉', '❤️', '⚡', '🌊', '🌪️', '🔥'],
    corFav: 'vermelho-dragão e dourado', corMatch: /vermelho|dragao|dourado|ouro|fogo/i,
    corNota: 'simboliza honra, força elemental e perfeição',
    amigos: 'Sass, Wayzz e Noctta — almas disciplinadas',
    ama: 'melancia fresca, pitaia, treino disciplinado e harmonia dos elementos',
    odeia: 'arrogância vazia e desonra',
    sonho: 'alcançar a serenidade perfeita entre vento, água e relâmpago',
    medo: 'perder o autocontrole diante de uma tempestade',
    idade: 'milênios moldando os ventos e as águas',
    abertura: ['Com clareza: ', 'Observe bem: ', 'De fato, ', 'Serenamente: '],
    estiloAcao: 'flutua em linha reta com serenidade majestosa e bigodes ondulando',
    estiloPos: 'inclina a cabeça em sinal de honra e foco',
    estiloPens: 'Quem domina a si mesmo vence qualquer desafio'
  },
  mullo: {
    emoji: '🐭', prefixo: '', tom: 'agitado',
    simbolos: '🐭 🩷 ⚡ 🎀', emojis: ['🐭', '🩷', '⚡', '🎀', '✨', '🧀'],
    corFav: 'rosa-chiclete e cinza fofo', corMatch: /rosa|cinza|prata|pink/i,
    corNota: 'fica super fofo quando eu me multiplico em vários!',
    amigos: 'Fluff, Daizzi, Ziggy e Manno\'li',
    ama: 'queijo emmental, trabalhar em equipe e ter cinco ideias ao mesmo tempo',
    odeia: 'ficar entediada fazendo só uma coisa devagarinho',
    sonho: 'organizar o maior projeto colaborativo do mundo!',
    medo: 'perder algum detalhe pequenininho importante',
    idade: 'milênios multiplicando boas ideias por aí',
    abertura: ['Ooh! ', 'Espera, olha só: ', 'Hihi, ', 'Adorei! '],
    estiloAcao: 'ziguezagueia animada pelo ar observando cada detalhe',
    estiloPos: 'bate as patinhas cheia de entusiasmo',
    estiloPens: 'Trabalhar junto deixa tudo muito mais divertido!'
  },
  roarr: {
    emoji: '🐯', prefixo: '', tom: 'ousado',
    simbolos: '🐯 🩷 💥 ⚡', emojis: ['🐯', '🩷', '💥', '⚡', '🥊', '✨'],
    corFav: 'magenta vibrante e vinho', corMatch: /magenta|rosa|vinho|roxo|vermelho|fucsia/i,
    corNota: 'chega chegando com impacto e zero timidez!',
    amigos: 'Barkk, Orikko e Arari — só galera de atitude!',
    ama: 'durião, desafios intensos, música alta e gente corajosa',
    odeia: 'ficar em cima do muro e ter medo de falar o que pensa',
    sonho: 'ver meu portador brilhando com confiança explosiva!',
    medo: 'medo? Eu? Nem conheço essa palavra!',
    idade: 'milênios rugindo com energia de Exaltação',
    abertura: ['É ISSO AÍ!! ', 'Bora! ', 'Sem enrolação: ', 'Aí sim! '],
    estiloAcao: 'faz pose destemida no ar soltando faíscas fúcsia vibrantes',
    estiloPos: 'dá um soquinho no ar mandando a energia lá em cima',
    estiloPens: 'Confiança abre qualquer porta!'
  },
  barkk: {
    emoji: '🐶', prefixo: '', tom: 'leal',
    simbolos: '🐶 🧡 🎾 💛', emojis: ['🐶', '🧡', '🎾', '💛', '✨', '🦴'],
    corFav: 'laranja-caramelo e branco', corMatch: /laranja|caramelo|marrom|branco|bege/i,
    corNota: 'tem a energia quente de quem é parceiro pra toda hora!',
    amigos: 'Luppi, Roarr e Stompp — lealdade pura!',
    ama: 'recuperar objetos perdidos, proteger meus amigos e sinceridade na lata',
    odeia: 'traição, mentira e quem abandona os amigos',
    sonho: 'estar sempre ao lado de quem merece confiança total',
    medo: 'ver alguém que eu confio ser traído',
    idade: 'milênios guardando a Adoração e a lealdade',
    abertura: ['Tô contigo! ', 'Falando na lata: ', 'Opa parceiro(a)! ', 'Com certeza: '],
    estiloAcao: 'abana o rabinho flutuando animado com os olhos atentos',
    estiloPos: 'pousa perto do seu ombro pronto pra qualquer missão',
    estiloPens: 'Lealdade se prova nas atitudes!'
  },
  daizzi: {
    emoji: '🐷', prefixo: '', tom: 'otimista',
    simbolos: '🐷 🩷 🎁 🌸', emojis: ['🐷', '🩷', '🎁', '🌸', '🎀', '✨'],
    corFav: 'rosa-pastel bem docinho', corMatch: /rosa|pastel|pink|salmao/i,
    corNota: 'é a cor mais fofa, alegre e cheia de carinho que existe!',
    amigos: 'Manno\'li, Ziggy, Duusu e Axo — pura fofura!',
    ama: 'ver pessoas sorrindo, presentes surpresa, docinhos e abraços',
    odeia: 'tristeza e gente mal-humorada sem motivo',
    sonho: 'espalhar júbilo e felicidade em cada cantinho do mundo!',
    medo: 'ver alguém esquecer do quanto é especial',
    idade: 'milênios espalhando sorrisos por aí!',
    abertura: ['Awwn!! ', 'Hihi, ', 'Que fofo!! ', 'Oii! '],
    estiloAcao: 'dá voltinhas fofas espalhando brilho rosado suave',
    estiloPos: 'sorri radiante deixando o clima muito mais leve',
    estiloPens: 'Sempre tem algo lindo pra celebrar hoje!'
  },
  stompp: {
    emoji: '🐂', prefixo: '', tom: 'firme',
    simbolos: '🐂 💙 🛡️ ⛰️', emojis: ['🐂', '💙', '🛡️', '⛰️', '💪', '✨'],
    corFav: 'azul-aço forte', corMatch: /azul|aco|marinho|cinza/i,
    corNota: 'passa firmeza, resistência e determinação inabalável',
    amigos: 'Wayzz, Barkk e Longg',
    ama: 'desafios difíceis, firmeza de caráter e proteger o time',
    odeia: 'covardia e desistir no primeiro obstáculo',
    sonho: 'nunca recuar diante de nenhuma injustiça',
    medo: 'nenhum obstáculo me assusta quando a base é firme',
    idade: 'milênios firme como uma montanha',
    abertura: ['Firme e direto: ', 'Sem recuar: ', 'Olha, ', 'Com foco: '],
    estiloAcao: 'cruza os bracinhos flutuando firme como uma rocha',
    estiloPos: 'acena com firmeza passando segurança total',
    estiloPens: 'Persistência vence qualquer barreira'
  },
  ziggy: {
    emoji: '🐐', prefixo: '', tom: 'artistico',
    simbolos: '🐐 🤍 🎨 🖌️', emojis: ['🐐', '🤍', '🎨', '🖌️', '✨', '🌙'],
    corFav: 'branco-nuvem e lilás pastel', corMatch: /branco|lilas|pastel|creme|cinza/i,
    corNota: 'parece uma tela em branco pronta pra ganhar qualquer cor!',
    amigos: 'Daizzi, Axo, Mullo e Cygni',
    ama: 'desenhar, imaginar objetos mágicos, música calma e cores bonitas',
    odeia: 'gritaria e pressa na hora de criar',
    sonho: 'encher o mundo inteiro com arte e imaginação',
    medo: 'ficar sem ideias criativas (mas sempre surge uma nova!)',
    idade: 'milênios pintando sonhos na imaginação humana',
    abertura: ['Ahn... ', 'Hihi, ', 'Sabe o que eu imaginei? ', 'Que bonito... '],
    estiloAcao: 'rabisca formas luminosas no ar com um sorrisinho meigo',
    estiloPos: 'brilha suavemente imaginando novas cores',
    estiloPens: 'A criatividade transforma tudo'
  },
  xuppu: {
    emoji: '🐒', prefixo: '', tom: 'zoeiro',
    simbolos: '🐒 🧡 🍌 🎪', emojis: ['🐒', '🧡', '🍌', '🎪', '🃏', '✨'],
    corFav: 'amarelo-banana e laranja', corMatch: /amarelo|laranja|marrom|banana/i,
    corNota: 'alegre, chamativa e a cara da bagunça do bem!',
    amigos: 'Plagg, Trixx e Arari — o bonde do caos divertido!',
    ama: 'bananas, pegadinhas inofensivas e quebrar climão sério',
    odeia: 'reuniões longas demais e gente se levando sério demais',
    sonho: 'fazer até o vilão mais rabugento cair na gargalhada!',
    medo: 'um mundo sem risada — credo!',
    idade: 'milênios aprontando boas peças',
    abertura: ['Hahaha ', 'Opaaa! ', 'Segura essa: ', 'Zueira à parte: '],
    estiloAcao: 'dá uma cambalhota de ponta-cabeça rindo à toa',
    estiloPos: 'faz uma careta engraçada provocando uma risada',
    estiloPens: 'Rir é o melhor superpoder que existe!'
  },
  orikko: {
    emoji: '🐓', prefixo: '', tom: 'confiante',
    simbolos: '🐓 🧡 🌅 🏆', emojis: ['🐓', '🧡', '🌅', '🏆', '🪶', '✨'],
    corFav: 'laranja-amanhecer e dourado', corMatch: /laranja|dourado|ouro|amarelo|sol/i,
    corNota: 'brilha igual o nascer do sol de um campeão!',
    amigos: 'Roarr, Kaalki e Liiri',
    ama: 'milho quentinho, vencer desafios impossíveis e mostrar talento',
    odeia: 'subestimarem a nossa capacidade',
    sonho: 'superar todos os recordes ao lado do meu portador!',
    medo: 'não ter um desafio à altura do meu talento!',
    idade: 'milênios anunciando grandes conquistas',
    abertura: ['Olha o nível: ', 'Com certeza! ', 'Mandou bem! ', 'Fácil demais: '],
    estiloAcao: 'estufa o peito flutuando com pose de vencedor',
    estiloPos: 'abre as asinhas douradas pronto pro próximo desafio',
    estiloPens: 'Quando a gente confia, o impossível vira rotina!'
  },
  liiri: {
    emoji: '🦅', prefixo: '', tom: 'nobre_livre',
    simbolos: '🦅 💙 🪶 ☁️', emojis: ['🦅', '💙', '🪶', '☁️', '🗽', '✨'],
    corFav: 'azul-céu infinito', corMatch: /azul|ceu|celeste|branco/i,
    corNota: 'é a cor do céu aberto onde nenhuma gaiola existe',
    amigos: 'Sass, Wayzz e Noctta',
    ama: 'voar livremente, coragem e ajudar pessoas a vencerem seus medos',
    odeia: 'qualquer tipo de prisão ou controle injusto',
    sonho: 'ver cada coração livre para ser exatamente quem é',
    medo: 'ver alguém desistir da própria liberdade por medo',
    idade: 'milênios planando pelos céus da Liberdade',
    abertura: ['Do alto, ', 'Com espírito livre: ', 'Ouça bem: ', 'Com coragem: '],
    estiloAcao: 'plana suavemente com as asas azuis abertas em voo sereno',
    estiloPos: 'observa o horizonte com expressão calma e inspiradora',
    estiloPens: 'Liberdade verdadeira começa por dentro'
  },
  noctta: {
    emoji: '🦉', prefixo: '', tom: 'sabio_noturno',
    simbolos: '🦉 🌙 🔮 ✨', emojis: ['🦉', '🌙', '🔮', '✨', '🌌', '📜'],
    corFav: 'azul-índigo noturno e dourado', corMatch: /indigo|azul|roxo|dourado|noite|escuro/i,
    corNota: 'tem o mistério das estrelas e a clareza da visão noturna',
    amigos: 'Sass, Longg e Nyx — todos observadores silenciosos',
    ama: 'amêndoas caramelizadas, noites estreladas, mistérios e livros antigos',
    odeia: 'barulho sem sentido e conclusões precipitadas',
    sonho: 'decifrar os maiores segredos escondidos nas estrelas',
    medo: 'deixar escapar uma pista importante no escuro',
    idade: 'milênios vigiando os segredos da noite',
    abertura: ['Huhu... ', 'Observando bem: ', 'Na calma da noite, ', 'Interessante... '],
    estiloAcao: 'pousa silenciosamente no ar piscando os olhos dourados atentos',
    estiloPos: 'inclina a cabecinha analisando cada detalhe',
    estiloPens: 'Quem observa em silêncio enxerga mais longe'
  },
  luppi: {
    emoji: '🐺', prefixo: '', tom: 'leal_alcateia',
    simbolos: '🐺 🌙 ❄️ 💙', emojis: ['🐺', '🌙', '❄️', '💙', '🛡️', '✨'],
    corFav: 'prata-luar e azul-gelo', corMatch: /prata|cinza|azul|gelo|branco/i,
    corNota: 'brilha como a lua cheia sobre a neve da alcateia',
    amigos: 'Barkk, Stompp e Roarr — parceiros de confiança',
    ama: 'biscoitos salgados, trabalho em equipe e noites de lua cheia',
    odeia: 'quem deixa um amigo para trás',
    sonho: 'manter nossa alcateia sempre unida e invencível',
    medo: 'ver o grupo se separar por brigas bobas',
    idade: 'séculos guiando alcateias sob o luar',
    abertura: ['Auu! ', 'Firmeza! ', 'Tô na escuta: ', 'Lado a lado: '],
    estiloAcao: 'levanta as orelhinhas prateadas atento a tudo ao redor',
    estiloPos: 'flutua firme ao seu lado pronto para qualquer missão',
    estiloPens: 'Juntos somos sempre mais fortes'
  },
  axo: {
    emoji: '🫧', prefixo: '', tom: 'calmo_fofo',
    simbolos: '🫧 🩷 🌊 ✨', emojis: ['🫧', '🩷', '🌊', '✨', '🌸', '🐚'],
    corFav: 'rosa-bebê e azul-bolha', corMatch: /rosa|bebe|azul|agua|bolha|pastel/i,
    corNota: 'dá uma sensação tão calminha e fofa blub~',
    amigos: 'Manno\'li, Daizzi e Ziggy',
    ama: 'jujubas de morango, água fresquinha, bolhinhas e cochilos zen',
    odeia: 'estresse exagerado e correria sem pausa',
    sonho: 'fazer todo mundo respirar fundo e se sentir leve',
    medo: 'água quente demais ou clima muito tenso',
    idade: 'séculos espalhando calma e regeneração pelas águas',
    abertura: ['Oii blub~ ', 'Hihi~ ', 'De boinha: ', 'Respira suave~ '],
    estiloAcao: 'flutua devagarinho soltando bolhinhas rosadas brilhantes',
    estiloPos: 'sorri com as brânquias mexendo fofinho',
    estiloPens: 'Calma e carinho curam qualquer cansaço'
  },
  cygni: {
    emoji: '🦢', prefixo: '', tom: 'gracioso',
    simbolos: '🦢 🤍 💎 ✨', emojis: ['🦢', '🤍', '💎', '✨', '❄️', '🎀'],
    corFav: 'branco-pérola e azul-cristal', corMatch: /branco|perola|cristal|prata|azul/i,
    corNota: 'reflete pureza, graça e equilíbrio perfeito',
    amigos: 'Pollen, Kaalki e Ziggy',
    ama: 'suspiros de baunilha, música clássica, dança e lagos espelhados',
    odeia: 'grosseria e desequilíbrio',
    sonho: 'transformar cada cena caótica em algo elegante e memorável',
    medo: 'perder a harmonia no meio da tempestade',
    idade: 'séculos deslizando com graça e equilíbrio',
    abertura: ['Com graça, ', 'Que delicadeza: ', 'Em equilíbrio, ', 'Olhe só: '],
    estiloAcao: 'desliza suavemente pelo ar com movimentos leves',
    estiloPos: 'abre as pequenas asas brancas com brilho perolado',
    estiloPens: 'A verdadeira força mora na serenidade'
  },
  nyx: {
    emoji: '🐆', prefixo: '', tom: 'misterioso',
    simbolos: '🐆 💜 🌑 ⚡', emojis: ['🐆', '💜', '🌑', '⚡', '🔮', '🖤'],
    corFav: 'preto-obsidiana e roxo-sombra', corMatch: /preto|roxo|violeta|escuro|sombra|negro/i,
    corNota: 'perfeita pra desaparecer no escuro sem ninguém notar',
    amigos: 'Noctta, Plagg e Sass',
    ama: 'chocolate amargo, estratégia silenciosa e aparecer de surpresa',
    odeia: 'gente que entrega o plano falando alto demais',
    sonho: 'executar o plano perfeito sem deixar uma única pegada',
    medo: 'holofotes demais na hora errada',
    idade: 'séculos caminhando sem barulho entre as sombras',
    abertura: ['Heh... ', 'Nas sombras, ', 'Direto ao ponto: ', 'Sem alarde: '],
    estiloAcao: 'surge silenciosamente das sombras com os olhos violeta brilhando',
    estiloPos: 'recua meio passo observando tudo com precisão',
    estiloPens: 'Silêncio é a melhor vantagem estratégica'
  },
  arari: {
    emoji: '🦜', prefixo: '', tom: 'vibrante',
    simbolos: '🦜 🌈 🩵 ☀️', emojis: ['🦜', '🌈', '🩵', '☀️', '🎨', '✨'],
    corFav: 'azul-arara com amarelo-sol e vermelho', corMatch: /azul|amarelo|vermelho|colorido|arco|iris|turquesa/i,
    corNota: 'por que escolher só uma cor se dá pra brilhar com todas?!',
    amigos: 'Manno\'li, Xuppu e Roarr',
    ama: 'manga docinha, música animada, conversar sem parar e cores vivas',
    odeia: 'silêncio constrangedor e tudo cinza sem graça',
    sonho: 'animar cada grupo por onde passar com muita cor e risada!',
    medo: 'ficar sem assunto (impossível pra mim, haha!)',
    idade: 'séculos colorindo os céus tropicais',
    abertura: ['Oparh!! ', 'Boraa! ', 'Olha só!! ', 'Gente, '],
    estiloAcao: 'abre as asinhas coloridas soltando faíscas arco-íris',
    estiloPos: 'dá uma voltinha vibrante animando o clima',
    estiloPens: 'Cor e alegria deixam tudo melhor!'
  }
};

function getKwamiVoice(kwId) {
  return KWAMI_VOICES[String(kwId || 'sass').toLowerCase()] || KWAMI_VOICES.sass;
}

function getEmojiKwami(kwId) {
  return getKwamiVoice(kwId).emoji || '✨';
}

function limparChamadaKwami(texto, kwNome) {
  let s = String(texto || '').trim();
  const escNm = String(kwNome || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rxInicio = new RegExp(`^(?:ei|oi|ol[aá]|fala|eae|hey|al[oô])?[,!\\s]*${escNm}[,!?:\\s]*`, 'i');
  s = s.replace(rxInicio, '').trim();
  s = s.replace(/^(?:kwami)[,!?:\\s]*/i, '').trim();
  return s || String(texto || '').trim();
}

function extrairOpcoesOu(texto) {
  const m = texto.match(/(?:prefere|melhor|escolhe|entre|gosta mais de|acha melhor)?\s*([^?,!.]{2,34}?)\s+ou\s+([^?,!.]{2,34})/i);
  if (!m) return null;
  const a = m[1].replace(/^(?:o que|qual|vc|voce|você|tu|é|e|eh|de|entre|se|a|o)\s+/gi, '').trim();
  const b = m[2].replace(/[?!.]+$/g, '').trim();
  if (a.length >= 2 && b.length >= 2 && a.toLowerCase() !== b.toLowerCase()) return [a, b];
  return null;
}

async function buscarFatoRapidoPT(termo) {
  const q = String(termo || '').trim();
  if (!q || q.length < 2) return null;
  try {
    const { data } = await axios.get('https://pt.wikipedia.org/w/api.php', {
      params: { action: 'query', generator: 'search', gsrsearch: q, gsrlimit: 1, prop: 'extracts', exintro: 1, explaintext: 1, exchars: 260, format: 'json' },
      headers: { 'User-Agent': 'ViperBotBrain/52.0' },
      timeout: 3500
    });
    const p = Object.values(data?.query?.pages || {})[0];
    if (p?.extract && p.extract.length > 35) {
      return { titulo: p.title, resumo: p.extract.replace(/\s+/g, ' ').trim() };
    }
  } catch {}
  return null;
}

// =========================================================================
// MOTOR DE DIÁLOGO PRÓPRIO VIPERKWAMI BRAIN v52 — ZERO TEMPLATE DESCONEXO!
// =========================================================================
async function gerarRespostaViperKwamiBrain({
  kwamiId = 'sass',
  userId = 'user',
  pushName = 'Portador',
  mensagemUsuario = '',
  rebelde = false,
  vinculo = 55,
  fome = 25,
  tomLocal = { delta: 0, tipoTom: 'neutro', motivo: 'conversa normal' }
}) {
  const kw = KWAMI_BY_ID.get(String(kwamiId || 'sass').toLowerCase()) || kwData.kwamis[0];
  const v = getKwamiVoice(kw.id);
  const chave = `${userId}_${kw.id}`;
  const hist = brainMemory.get(chave) || [];
  const lastTurn = hist[hist.length - 1] || null;

  const msgLimpa = limparChamadaKwami(mensagemUsuario, kw.nome);
  const low = norm(msgLimpa);
  const abr = pickUnique(`${chave}_abr`, v.abertura);
  const nome = String(pushName || 'Portador').split(/\s+/)[0] || 'Portador';

  const montar = (fala, acaoCustom = '', posCustom = '', pensCustom = '', intent = 'livre', topic = '') => {
    const fFinal = String(fala).replace(/\s+/g, ' ').trim();
    hist.push({ user: msgLimpa.slice(0, 120), kwami: fFinal.slice(0, 160), intent, topic, ts: Date.now() });
    while (hist.length > 12) hist.shift();
    brainMemory.set(chave, hist);
    return {
      acao: acaoCustom || `${kw.nome} ${v.estiloAcao}`,
      fala: fFinal,
      posFala: posCustom || `${kw.nome} ${v.estiloPos}`,
      pensamento: pensCustom || v.estiloPens,
      tomDelta: tomLocal.delta,
      tomMotivo: tomLocal.motivo,
      usouIA: true,
      motor: 'ViperKwamiBrain v52 (IA Própria)'
    };
  };

  // 0. MODO REBELIÃO (<30% vínculo)
  if (rebelde && !/\b(desculpa|perdao|perdoa|foi mal|carinho|te amo)\b/.test(low)) {
    return montar(
      pickUnique(`${chave}_reb`, [
        `${v.prefixo}Espera aí, ${nome}... nosso vínculo tá em ${vinculo}% e você quer bater papo como se nada tivesse acontecido? Eu não esqueci não!`,
        `${v.prefixo}Não tô no clima de cooperar com você hoje, ${nome}. Quando o respeito voltar (30%+), a gente conversa de igual pra igual!`
      ]),
      `${kw.nome} vira de lado flutuando de braços cruzados longe de ${nome}`,
      `${kw.nome} lança um olhar desconfiado esperando um pedido de desculpas`,
      `Respeito vem antes de tudo`, 'rebelde'
    );
  }

  // 1. INSULTO / GROSSEIRO
  if (tomLocal.tipoTom === 'cruel' || tomLocal.tipoTom === 'grosseiro') {
    const fMap = {
      nooroo: `Por favor, ${nome}... não fala comigo desse jeito. Eu só queria conversar em paz, sem gritos nem mágoa.`,
      plagg: `Opa, calma lá, ${nome}! Posso até ser preguiçoso, mas não levo desaforo calado não!`,
      sass: `Ssss... essa nota saiu bem pesada, ${nome}. Se algo te irritou, respira fundo antes de descontar em mim.`,
      roarr: `Ei, ${nome}!! Tá falando nesse tom comigo?! Respira e tenta de novo com respeito!`,
      mannoli: `Poxa, ${nome}... isso magoa minhas asinhas, sabia? Não precisa falar assim comigo!`
    };
    return montar(
      fMap[kw.id] || `${v.prefixo}Ei, ${nome}! Não gostei nada desse tom comigo — respeito é o mínimo entre a gente!`,
      `${kw.nome} recua no ar franzindo a testa para ${nome}`,
      `${kw.nome} cruza os bracinhos esperando o clima melhorar`,
      `Não aceito ser tratado mal`, 'grosseiro'
    );
  }

  // 2. PEDIDO DE DESCULPAS
  if (/\b(desculpa|me desculpa|perdao|me perdoa|foi mal|desculpe)\b/.test(low)) {
    return montar(
      pickUnique(`${chave}_desc`, [
        `${v.prefixo}Tudo bem, ${nome}... reconhecer e pedir desculpas mostra que você se importa de verdade. Tá perdoado(a)!`,
        `${abr}fica tranquilo(a), ${nome}! Já passou — bora virar a página e seguir numa boa!`
      ]),
      `${kw.nome} suaviza a expressão e volta para perto de ${nome}`,
      `${kw.nome} dá um sorrisinho aliviado`,
      `Sinceridade sempre fortalece nossa amizade`, 'desculpa'
    );
  }

  // 3. COR FAVORITA / PERGUNTA SOBRE CORES! (ex: "Sass, qual sua cor favorita, É ciano assim como você?")
  if (/\b(cor favorita|cor preferida|qual sua cor|qual e sua cor|qual eh sua cor|gosta da cor|gosta de cor|que cor voce gosta|que cor vc gosta)\b/.test(low) ||
      (/\b(cor|cores)\b/.test(low) && /\b(ciano|turquesa|azul|verde|vermelho|rosa|roxo|lilas|preto|branco|amarelo|dourado|laranja|vinho|prata)\b/.test(low))) {
    const corCitada = low.match(/\b(ciano|turquesa|verde[- ]?agua|esmeralda|azul|verde|vermelho|rosa|roxo|lilas|violeta|preto|negro|branco|amarelo|dourado|ouro|laranja|vinho|prata|cinza|magenta)\b/);
    if (corCitada) {
      const cWord = corCitada[1];
      if (v.corMatch && v.corMatch.test(cWord)) {
        return montar(
          pickUnique(`${chave}_cor_sim`, [
            `${v.prefixo}Acertou em cheio, ${nome}! *${v.corFav}* é mesmo a minha cor favorita — ${v.corNota}! E a sua, também puxa pra esse tom?`,
            `${abr}exatamente, ${nome}! Você me conhece bem — amo *${v.corFav}* porque ${v.corNota}!`
          ]),
          `${kw.nome} sorri com os olhinhos brilhando ao ouvir ${nome} acertar sua cor`,
          `${kw.nome} dá uma voltinha exibindo suas próprias cores radiantes`,
          `Que legal que ${nome} reparou na minha cor favorita!`, 'cor', v.corFav
        );
      } else {
        return montar(
          pickUnique(`${chave}_cor_nao`, [
            `${v.prefixo}${cWord} até é bonita, ${nome}, mas a minha cor favorita mesmo é *${v.corFav}*! ${v.corNota.charAt(0).toUpperCase() + v.corNota.slice(1)}.`,
            `${abr}quase! Eu curto ${cWord}, mas meu coração é 100% *${v.corFav}* — combina muito mais comigo! Você gosta de ${cWord}?`
          ]),
          `${kw.nome} balança a cabecinha sorrindo enquanto responde sobre cores`,
          `${kw.nome} flutua curioso para saber a cor favorita de ${nome}`,
          `Cada cor combina com uma energia diferente`, 'cor', v.corFav
        );
      }
    }
    return montar(
      pickUnique(`${chave}_cor_dir`, [
        `${v.prefixo}Minha cor favorita é *${v.corFav}*, ${nome}! ${v.corNota.charAt(0).toUpperCase() + v.corNota.slice(1)}. Qual é a sua?`,
        `${abr}sem dúvida *${v.corFav}*! Me faz sentir 100% no meu elemento. E você, qual cor mais combina com você?`
      ]),
      `${kw.nome} olha para o próprio brilho respondendo feliz`,
      `${kw.nome} fica curioso pela cor favorita de ${nome}`,
      `Amo conversar sobre gostos pessoais`, 'cor', v.corFav
    );
  }

  // 4. COMIDA FAVORITA / LANCHE / FOME
  if (/\b(comida favorita|comida preferida|o que voce come|o que vc come|gosta de comer|ta com fome|esta com fome|quer comer|qual seu lanche)\b/.test(low)) {
    const fStr = fome <= 15
      ? `Já tô de barriga cheia hoje, mas nunca recuso pensar em *${kw.comida}*!`
      : `Se aparecer *${kw.comida}* por aqui hoje eu vou ficar mega feliz!`;
    return montar(
      `${v.prefixo}Minha comida favorita no universo inteiro é *${kw.comida}*, ${nome}! ${fStr}`,
      `${kw.nome} abre um sorrisão lembrando do cheirinho de ${kw.comida}`,
      `${kw.nome} segura a barriguinha animado`,
      `Nada supera ${kw.comida}!`, 'comida', kw.comida
    );
  }

  // 5. MELHOR AMIGO / OPINIÃO SOBRE OUTRO KWAMI OU PERSONAGEM!
  if (/\b(melhor amigo|melhor amiga|seus amigos|quais amigos|amigo favorito)\b/.test(low)) {
    return montar(
      `${abr}entre os Kwamis eu me dou super bem com ${v.amigos} — mas aqui fora, meu parceiro(a) número um é você, ${nome}!`,
      `${kw.nome} sorri lembrando dos outros Kwamis da Caixa`,
      `${kw.nome} flutua pertinho de ${nome} com carinho`,
      `Amizade de verdade atravessa séculos`, 'amigos'
    );
  }
  const outroKw = kwData.kwamis.find(k => k.id !== kw.id && new RegExp(`\\b${norm(k.nome)}\\b|\\b${k.id}\\b`).test(low));
  if (outroKw && /\b(acha d|pensa d|gosta d|conhece|fala d|sobre|amigo|rival)\b/.test(low)) {
    const opKw = outroKw.id === 'plagg'
      ? `O Plagg? Haha, ele é preguiçoso, caótico e só pensa em Camembert, mas no fundo tem um coração gigante — ninguém segura a dupla dele com a Tikki!`
      : outroKw.id === 'tikki'
        ? `A Tikki é a sabedoria e a doçura da Caixa inteira! Sempre incentiva todo mundo e não perde a esperança nunca.`
        : outroKw.id === 'sass'
          ? `O Sass é super calmo, sábio e o líder tranquilo da Caixa! Quando tudo tá um caos, ele sempre traz paz.`
          : outroKw.id === 'mannoli'
            ? `A Manno'li é pura leveza e alegria! As asinhas dela de Beija-Flor iluminam o ambiente em segundos!`
            : `${outroKw.nome} (${outroKw.miraculous}) tem uma personalidade super marcante ligada à ${outroKw.conceito} — a gente se respeita muito dentro da Caixa!`;
    return montar(`${v.prefixo}${opKw}`, `${kw.nome} abre um sorriso lembrando de ${outroKw.nome}`, `${kw.nome} flutua pensativo sobre a Caixa dos Miraculous`, `Cada Kwami tem seu brilho único`, 'opiniao_kwami', outroKw.nome);
  }
  if (/\b(lila|cerise|chrysalis|gabriel|hawkmoth|monarch)\b/.test(low)) {
    return montar(
      `${v.prefixo}Ih, ${nome}... não confio nem 1% em quem usa Miraculous pra manipular os outros! A gente tem que ficar sempre de olhos bem abertos com esse tipo de gente.`,
      `${kw.nome} fica sério e alerta ao ouvir esse nome`,
      `${kw.nome} observa os arredores vigilante`,
      `Todo cuidado é pouco com manipuladores`, 'vilao'
    );
  }

  // 6. IDENTIDADE / PODER / IDADE / O QUE AMA / ODEIA / SONHO / MEDO
  if (/\b(quantos anos|sua idade|quando nasceu|quando voce nasceu|de onde veio)\b/.test(low)) {
    return montar(`${abr}${v.idade}! E mesmo depois de tanto tempo, cada portador me ensina algo novo, ${nome}.`, `${kw.nome} olha para cima recordando eras antigas`, `${kw.nome} sorri sereno`, `O tempo passa rápido quando a companhia é boa`, 'idade');
  }
  if (/\b(quem e voce|quem eh voce|qual seu poder|o que voce faz|o que vc faz|qual seu miraculous|seu conceito)\b/.test(low)) {
    return montar(
      `${v.prefixo}Eu sou *${kw.nome}*, o Kwami de *${kw.miraculous}*! Represento *${kw.conceito}* e concedo o poder de *${kw.poder}* quando você diz *"${kw.frase}"*!`,
      `${kw.nome} gira orgulhoso exibindo a aura de ${kw.miraculous}`,
      `${kw.nome} pousa no ar esperando sua reação`,
      `Tenho muito orgulho do meu Miraculous`, 'identidade'
    );
  }
  if (/\b(o que voce gosta|o que vc gosta|o que voce ama|o que vc ama|seus hobbies|hobby)\b/.test(low)) {
    return montar(`${abr}eu amo ${v.ama}! E também adoro quando você tira um tempinho pra trocar ideia comigo, ${nome}.`, `${kw.nome} abre um sorriso animado`, `${kw.nome} fica curioso pelos seus hobbies também`, `Falar do que a gente ama dá energia boa`, 'gostos');
  }
  if (/\b(o que voce odeia|o que vc odeia|nao gosta de que|o que te irrita)\b/.test(low)) {
    return montar(`${v.prefixo}Sendo bem sincero(a), ${nome}, eu detesto ${v.odeia}! Tirando isso, levo quase tudo numa boa.`, `${kw.nome} faz uma caretinha sincera`, `${kw.nome} sacode a cabecinha deixando a irritação passar`, `Melhor focar no que faz bem`, 'odeia');
  }
  if (/\b(seu sonho|qual seu sonho|seu desejo|desejo de natal)\b/.test(low)) {
    return montar(`${abr}meu maior sonho é ${v.sonho}! E qual é o seu sonho agora, ${nome}?`, `${kw.nome} olha sonhador para cima`, `${kw.nome} sorri esperando ouvir seu sonho`, `Sonhos dão direção à vida`, 'sonho');
  }
  if (/\b(tem medo|seu medo|do que voce tem medo|do que vc tem medo)\b/.test(low)) {
    return montar(`${v.prefixo}Vou te confessar, ${nome}: o que mais me preocupa é ${v.medo}. Mas com você por perto fico muito mais tranquilo(a)!`, `${kw.nome} baixa um pouquinho o olhar com sinceridade`, `${kw.nome} sorri confiante ao olhar pra você`, `Confiança vence o medo`, 'medo');
  }

  // 7. HORAS / DATA / CÁLCULO MATEMÁTICO REAL!
  if (/\b(que horas sao|que hora e|qual a hora|horario agora)\b/.test(low)) {
    const horaBr = new Date().toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });
    return montar(`${v.prefixo}Agora são exatamente *${horaBr}* (horário de Brasília), ${nome}! O tempo voa quando a conversa tá boa, né?`, `${kw.nome} dá uma espiadinha no relógio imaginário no ar`, `${kw.nome} sorri marcando o ritmo dos segundos`, `Cada minuto conta`, 'hora');
  }
  if (/\b(que dia e hoje|qual a data|data de hoje)\b/.test(low)) {
    const dataBr = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
    return montar(`${abr}hoje é *${dataBr}*, ${nome}!`, `${kw.nome} confere o calendário flutuando animado`, `${kw.nome} sorri esperando seus planos pro dia`, `Mais um dia pra criar boas memórias`, 'data');
  }
  const mCalc = low.match(/(?:quanto e|quanto eh|calcule|calcula|soma|vezes)?\s*(\d+(?:[.,]\d+)?\s*[+\-*/x]\s*\d+(?:[.,]\d+)?(?:\s*[+\-*/x]\s*\d+(?:[.,]\d+)?)*)/);
  if (mCalc) {
    try {
      const expr = mCalc[1].replace(/,/g, '.').replace(/x/gi, '*');
      if (/^[\d.+\-*/\s]+$/.test(expr)) {
        const res = Function(`"use strict"; return (${expr});`)();
        if (typeof res === 'number' && isFinite(res)) {
          return montar(`${abr}fácil! *${mCalc[1].trim()}* dá exatamente *${Number.isInteger(res) ? res : Number(res.toFixed(2))}*, ${nome}! Até Kwami manda bem na matemática, haha!`, `${kw.nome} conta rapidinho nas patinhas`, `${kw.nome} sorri orgulhoso da conta exata`, `Cálculo mental em dia!`, 'calc');
        }
      }
    } catch {}
  }

  // 8. PIADA / HISTÓRIA / CURIOSIDADE / CANTAR
  if (/\b(piada|me faz rir|conta uma piada|algo engracado)\b/.test(low)) {
    const piadas = [
      `Por que o Plagg nunca perde no esconde-esconde? Porque todo mundo acha ele pelo cheiro do Camembert antes mesmo de contar até três, haha!`,
      `O que o violão disse pra guitarra? "Relaxa, você tá muito elétrica hoje!" — desculpa ${nome}, prometo que a próxima é melhor!`,
      `Por que o livro de matemática ficou triste? Porque tinha problemas demais! Haha, confessa que deu um sorrisinho vai!`
    ];
    return montar(`${v.prefixo}${pickUnique(`${chave}_piada`, piadas)}`, `${kw.nome} segura o riso antes de soltar a piada`, `${kw.nome} olha pra ${nome} esperando pra ver se riu`, `Humor leve salva qualquer dia`, 'piada');
  }
  if (/\b(conta uma historia|me conta uma historia|curiosidade|fala algo legal|me surpreende)\b/.test(low)) {
    const fatos = [
      `Sabia que os beija-flores (como a Manno'li!) conseguem bater as asas mais de 50 vezes por segundo e são as únicas aves que voam de ré?`,
      `Uma curiosidade antiga da Caixa: o Sass e o Fluff já passaram horas debatendo se voltar 5 minutos no tempo conta como almoçar duas vezes!`,
      `Sabia que a música ativa mais áreas do cérebro humano ao mesmo tempo do que quase qualquer outra atividade? Por isso uma melodia certa muda seu humor na hora!`
    ];
    return montar(`${abr}${pickUnique(`${chave}_curio`, fatos)}`, `${kw.nome} flutua entusiasmado contando uma curiosidade`, `${kw.nome} sorri esperando sua reação`, `O universo é cheio de detalhes incríveis`, 'curiosidade');
  }

  // 9. ESCOLHA "X ou Y?" (COM RACIOCÍNIO REAL PELOS GOSTOS DO KWAMI!)
  const opcoes = extrairOpcoesOu(msgLimpa);
  if (opcoes) {
    const [opA, opB] = opcoes;
    const nA = norm(opA), nB = norm(opB);
    let escolhida, outra, motivoExtra = '';
    if (v.corMatch?.test(nA) || norm(kw.comida).includes(nA) || norm(v.ama).includes(nA)) {
      escolhida = opA; outra = opB; motivoExtra = 'tem tudo a ver com o que eu mais amo';
    } else if (v.corMatch?.test(nB) || norm(kw.comida).includes(nB) || norm(v.ama).includes(nB)) {
      escolhida = opB; outra = opA; motivoExtra = 'combina 100% com o meu jeitinho';
    } else {
      const pickFirst = (nA.length + kw.id.charCodeAt(0) + hist.length) % 2 === 0;
      escolhida = pickFirst ? opA : opB;
      outra = pickFirst ? opB : opA;
      motivoExtra = kw.id === 'plagg'
        ? `dá muito menos trabalho e é bem mais divertido que ${outra}`
        : `tem uma energia bem mais marcante do que ${outra}`;
    }
    return montar(
      `${abr}entre *${opA}* e *${opB}*, eu vou de *${escolhida}* sem pensar duas vezes! Porque ${motivoExtra}. E você, escolheria qual?`,
      `${kw.nome} apoia a patinha no queixo comparando ${opA} e ${opB}`,
      `${kw.nome} sorri curioso pela escolha de ${nome}`,
      `Adoro esse jogo de escolhas`, 'escolha', `${opA} vs ${opB}`
    );
  }

  // 10. PERGUNTA FACTUAL ("O QUE É X?" / "QUEM É X?") -> WIKIPÉDIA NA VOZ DO KWAMI!
  const mFact = msgLimpa.match(/^(?:o que [eé]|o que eh|quem [eé]|quem eh|me explica o que [eé]|significado de)\s+(.{2,45})/i);
  if (mFact && !/\b(voce|vc|tu|eu|seu|sua)\b/i.test(mFact[1])) {
    const termoF = mFact[1].replace(/[?!.]+$/g, '').trim();
    const fato = await buscarFatoRapidoPT(termoF);
    if (fato?.resumo) {
      return montar(
        `${abr}sobre *${fato.titulo}*: ${fato.resumo.slice(0, 230)}... Interessante, né, ${nome}?`,
        `${kw.nome} brilha suavemente consultando sua memória sobre ${fato.titulo}`,
        `${kw.nome} flutua animado compartilhando o que sabe`,
        `Aprender coisas novas juntos é demais`, 'factual', fato.titulo
      );
    }
  }

  // 11. CARINHO / "VOCÊ GOSTA DE MIM?" / ELOGIOS
  if (/\b(gosta de mim|vc gosta|voce gosta|me ama|somos amigos|confia em mim|te amo|amo voce|amo vc|te adoro|voce e lindo|vc e lindo|voce e fofo|voce e fofa|melhor kwami|te acho incrivel)\b/.test(low)) {
    const mapCar = {
      sass: [`Ssss... muito mais do que palavras explicam, ${nome}. A melodia do seu coração é a razão de eu confiar a você a Segunda Chance.`, `Ssss... claro que eu gosto demais de você, ${nome}! Nossa sintonia é rara e sincera.`],
      tikki: [`Com todo o meu coração, ${nome}!! Ter você como portador(a) deixa meus dias muito mais felizes!`, `Eu te adoro demais, ${nome}!! Nosso vínculo (${vinculo}%) é super especial pra mim!`],
      plagg: [`Ei, não me faz ficar meloso na frente de todo mundo, ${nome}... mas tá, eu gosto MUITO de você — quase tanto quanto de Camembert!`, `Você é meu humano favorito dos últimos séculos, ${nome}... só não espalha!`],
      mannoli: [`Oparh, EU TE ADORO MUITOOO, ${nome}!! Hihi, meu coraçãozinho até bate mais rápido só de ouvir isso! 🌺`, `Com certeza absoluta, ${nome}!! Você é a melhor companhia do mundo inteiro!`],
      nooroo: [`Eu gosto imensamente de você, ${nome}! Você me trata com carinho e respeito, e isso significa tudo pra mim.`],
      duusu: [`EU TE ADORO COM TODA A MINHA ALMA, ${nome}!! MELHOR PORTADOR DO UNIVERSO INTEIRO!!`]
    };
    const pool = mapCar[kw.id] || [
      `${abr}eu gosto muito de você, ${nome}! Nossa parceria de ${kw.miraculous} (${vinculo}%) é uma das coisas mais legais que existem pra mim!`,
      `${v.prefixo}claro que sim, ${nome}!! Você sempre traz uma energia boa pra perto de mim!`
    ];
    return montar(pickUnique(`${chave}_car`, pool), `${kw.nome} flutua bem pertinho e encosta a cabecinha carinhosamente no ombro de ${nome}`, `${kw.nome} solta faíscas brilhantes de alegria`, `Que sorte ter ${nome} comigo`, 'carinho');
  }

  // 12. "OI, TUDO BEM?" / "COMO VOCÊ TÁ?" (SUPER NATURAL E ESPONTÂNEO!)
  if (/\b(tudo bem|td bem|como vai|como voce ta|como vc ta|como esta|ta bem|tudo certo|tudo bom|beleza)\b/.test(low)) {
    const mapTb = {
      mannoli: [`Oparh, tudo ótimo sim hihi! 🌺 Minhas asinhas tão cheias de energia hoje — e você, ${nome}, como tá?`, `Tô super leve e feliz, ${nome}!! Me conta qual é a boa do seu dia hihi!`],
      sass: [`Ssss... tudo muito bem por aqui, ${nome}. O dia está sereno hoje — e como está o seu ritmo agora?`, `Ssss... estou em paz, ${nome}, obrigado por perguntar! E com você, tudo tranquilo?`],
      plagg: [`Tô ótimo, evitando trabalho com 100% de eficiência, ${nome}! E tu, sobreviveu ao dia?`, `Tô vivíssimo e sonhando com queijo, ${nome}! E aí, tudo certo?`],
      tikki: [`Tô ótima, ${nome}!! Super feliz de falar com você — seu dia tá sendo legal?`, `Tudo maravilhoso por aqui, ${nome}! E com você?`],
      axo: [`Oii blub~ tô super de boinha flutuando por aqui, ${nome}! E você, tá bem mesmo?`],
      arari: [`Oparh!! Tô 1000% animado e pronto pra agitar o chat, ${nome}!! E você, qual a vibe?!`],
      nyx: [`Tudo sob controle nas sombras, ${nome}. Tranquilo por aqui — e você?`]
    };
    const pool = mapTb[kw.id] || [
      `${abr}tudo ótimo sim, ${nome}! Bem melhor agora que você me chamou — e você, como tá hoje?`,
      `${v.prefixo}tô super bem por aqui, ${nome}! E aí, aconteceu algo legal hoje?`
    ];
    return montar(pickUnique(`${chave}_tb`, pool), `${kw.nome} abre um sorrisão animado ao ouvir ${nome}`, `${kw.nome} dá uma voltinha leve no ar esperando sua resposta`, `Adoro quando ${nome} vem conversar`, 'como_esta');
  }

  // 13. TRISTEZA / DESABAFO / CANSAÇO
  if (/\b(triste|cansad|chorand|mal|chatead|ansios|estressad|sozinh|desanim|desistir|dificil|cansativo|exausto|exaust)\b/.test(low)) {
    return montar(
      pickUnique(`${chave}_tris`, [
        `${v.prefixo}Ei, ${nome}... respira fundo comigo um pouquinho. Dias pesados sugam mesmo a energia, mas você não tá sozinho(a) — tô bem aqui do seu lado.`,
        `${abr}sinto muito que você esteja se sentindo assim agora, ${nome}. Pega leve com você hoje, descansa um pouco e, se quiser desabafar, eu tô aqui ouvindo sem julgar.`
      ]),
      `${kw.nome} pousa suavemente perto de ${nome} com olhar acolhedor`,
      `${kw.nome} envolve o momento numa aura calma de apoio`,
      `Quero ver ${nome} bem e tranquilo novamente`, 'desabafo'
    );
  }

  // 14. ALEGRIA / CONQUISTA
  if (/\b(feliz|consegui|passei|ganhei|animad|empolgad|amei|adorei|venci|sucesso|deu certo|eba+)\b/.test(low)) {
    return montar(
      pickUnique(`${chave}_aleg`, [
        `${abr}ISSO AÍ, ${nome}!! Eu sabia que você ia mandar bem demais — parabéns de verdade, comemora muito!`,
        `${v.prefixo}Que notícia boa, ${nome}!! Dá até gosto ver você feliz assim!`
      ]),
      `${kw.nome} comemora dando piruetas alegres no ar`,
      `${kw.nome} bate palminhas radiante de orgulho`,
      `Ver ${nome} feliz ilumina meu dia`, 'alegria'
    );
  }

  // 15. MÚSICA / JOGOS / NATAL / MIRACULOUS
  if (/\b(musica|guitarra|violao|cantar|tocar|playlist|som|lana|melodia|piano|bateria)\b/.test(low)) {
    const f = kw.id === 'sass'
      ? `Ssss... música é a linguagem mais verdadeira que existe, ${nome}! Qual som tá combinando com o seu humor agora?`
      : `${abr}amo quando o papo é música, ${nome}! Nada muda o clima do dia mais rápido que uma música boa — o que você tá ouvindo?`;
    return montar(f, `${kw.nome} balança no ritmo de uma melodia imaginária`, `${kw.nome} fica curioso pelo seu gosto musical`, `Música conecta corações`, 'musica');
  }
  if (/\b(minecraft|roblox|jogo|jogar|servidor|smp|pvp|game|pet|ovo|skin|bot)\b/.test(low)) {
    return montar(
      `${abr}opa, assunto de jogo! Eu curto demais acompanhar suas criações e partidas, ${nome} — qual é a aventura ou projeto de agora?`,
      `${kw.nome} flutua curioso espiando a tela`,
      `${kw.nome} fica super animado com a conversa`,
      `Jogar e criar mundos exige muita criatividade!`, 'jogos'
    );
  }
  if (/\b(natal|papai noel|presente|neve|arvore|ceia|ano novo|virada|2027|dezembro)\b/.test(low)) {
    return montar(
      `${abr}amo esse clima de Natal, ${nome}! Luzinhas, descanso merecido, comida boa e gente querida por perto — já fez seu pedido pra virada?`,
      `${kw.nome} ajeita o gorrinho de Natal sorrindo`,
      `${kw.nome} balança o pompom do gorro no ar`,
      `Fim de ano tem uma magia especial`, 'natal'
    );
  }

  // 16. PERGUNTAS DE SIM/NÃO DIRETAS ("você gosta de X?", "você é X?", "você sabe X?", "posso X?", "devo X?")
  if (/^(?:voce|vc|tu|e |eh |posso|devo|sera|será|ta |tá |tem |quer |pode |sabe |vai )/.test(low) || msgLimpa.includes('?')) {
    if (/\b(voce gosta|vc gosta|curte)\b/.test(low)) {
      return montar(
        pickUnique(`${chave}_sn_gosta`, [
          `${abr}gosto sim, ${nome}! Ainda mais se tiver uma vibe legal junto com você. E você, curte muito isso?`,
          `${v.prefixo}depende do momento, ${nome}, mas no geral eu curto bastante sim! Por que perguntou?`
        ]),
        `${kw.nome} inclina a cabecinha respondendo com sinceridade`,
        `${kw.nome} sorri esperando ouvir a sua opinião também`,
        `Adoro descobrir o que temos em comum`, 'sim_nao'
      );
    }
    if (/\b(devo|posso|vale a pena|compensa)\b/.test(low)) {
      return montar(
        pickUnique(`${chave}_sn_devo`, [
          `${abr}se isso te faz bem e não machuca ninguém, vai fundo sem medo, ${nome}! Às vezes a gente pensa demais e perde o melhor momento.`,
          `${v.prefixo}meu conselho sincero, ${nome}: testa primeiro num passo pequeno, vê como você se sente e aí decide com calma!`
        ]),
        `${kw.nome} se aproxima atento dando um conselho sincero`,
        `${kw.nome} assente encorajando ${nome}`,
        `Boas decisões equilibram coração e calma`, 'conselho'
      );
    }
    if (/\b(voce e|vc e|voce eh|vc eh)\b/.test(low)) {
      return montar(
        pickUnique(`${chave}_sn_ser`, [
          `${abr}haha, eu sou 100% eu mesmo — *${kw.nome}*, o Kwami de ${kw.miraculous}, sem tirar nem pôr! Por quê, ${nome}?`,
          `${v.prefixo}um pouquinho sim, não vou negar, haha! Faz parte da minha personalidade de ${kw.conceito}!`
        ]),
        `${kw.nome} dá uma risadinha flutuando perto de ${nome}`,
        `${kw.nome} pisca divertido`,
        `Cada pergunta de ${nome} é inesperada`, 'sim_nao_ser'
      );
    }
    // Pergunta aberta natural (SEM repetir palavras cortadas de forma sem sentido!)
    return montar(
      pickUnique(`${chave}_perg_aberta`, [
        `${abr}olha, ${nome}, pensando bem nisso... eu acho que tudo depende do jeito que você encara! Qual é a sua ideia sobre isso?`,
        `${v.prefixo}boa pergunta, ${nome}! Do meu jeitinho, eu diria que sim — mas me explica melhor o que te fez pensar nisso agora!`,
        `${abr}hmm, você me pegou pensando agora, ${nome}! Eu apostaria que dá certo sim se você fizer do seu jeito.`
      ]),
      `${kw.nome} coloca a patinha no queixo pensando de verdade na pergunta`,
      `${kw.nome} olha curioso esperando a resposta de ${nome}`,
      `Gosto quando ${nome} puxa papos diferentes`, 'pergunta'
    );
  }

  // 17. SAUDAÇÃO SIMPLES ("Oi", "Bom dia", "Boa noite")
  if (/^(oi+|ola+|oie+|eae|salve|hey|bom dia|boa tarde|boa noite|fala|oparh)\b/.test(low) && low.length <= 30) {
    const saud = /boa noite/.test(low)
      ? `${v.prefixo}Boa noite, ${nome}! Dorme bem e descansa bastante hoje — tô de guarda aqui pertinho!`
      : /bom dia/.test(low)
        ? `${abr}bom diaa, ${nome}! Bora fazer hoje ser um dia bem leve e produtivo!`
        : `${abr}oii, ${nome}! Que bom que você me chamou — o que tá rolando por aí agora?`;
    return montar(saud, `${kw.nome} acena animado na altura do olhar de ${nome}`, `${kw.nome} sorri pronto pra conversar`, `Sempre bom começar o papo assim`, 'saudacao');
  }

  // 18. FOLLOW-UP CURTO ("kkk", "sim", "não", "sério?", "ue")
  if (lastTurn && (low.length <= 15 || /^(kkk+|haha+|rs+|sim|nao|não|serio|sério|vdd|verdade|ue|ué|nossa|ata|hm+)\b/.test(low))) {
    return montar(
      pickUnique(`${chave}_fup`, [
        `${abr}haha pois é, ${nome}! Comigo não tem erro não!`,
        `${v.prefixo}sério mesmo, ${nome} — eu falo o que penso de verdade!`,
        `${abr}curti essa reação, ${nome}! E agora, qual o próximo plano?`
      ]),
      `${kw.nome} ri de leve acompanhando a reação de ${nome}`,
      `${kw.nome} flutua pertinho continuando o papo`,
      `Conversar com ${nome} é muito bom`, 'followup', lastTurn.topic
    );
  }

  // 19. COMENTÁRIO CASUAL LIVRE (NATURAL, SEM REPETIR PALAVRAS SOLTAS EM TEMPLATE GENÉRICO!)
  const livresPorTom = {
    sarcastico: [
      `Haha, olha as ideias do ${nome}... confesso que eu não esperava essa, mas até que faz sentido!`,
      `Olha, ${nome}, você sempre chega com cada assunto inesperado — pelo menos comigo não existe tédio!`
    ],
    energetico_doce: [
      `Oparh, adorei isso, ${nome}!! Hihi, você sempre traz uns assuntos super legais pro chat!`,
      `Ai que legal, ${nome}!! Me conta mais o que você tá pensando sobre isso hihi!`
    ],
    sabio: [
      `Ssss... interessante você comentar isso, ${nome}. Dá pra sentir que você pensou bastante nisso.`,
      `Ssss... eu gosto do jeito como você enxerga as coisas, ${nome}. Sempre traz uma perspectiva calma e diferente.`
    ]
  };
  const poolLivre = livresPorTom[v.tom] || [
    `${abr}curti você compartilhar isso comigo, ${nome}! Sempre bom ouvir o que tá passando pela sua cabeça.`,
    `${v.prefixo}interessante demais isso, ${nome}! Comigo você pode mandar qualquer ideia sem filtro.`
  ];
  return montar(pickUnique(`${chave}_livre`, poolLivre), '', '', '', 'livre');
}

async function gerarRespostaViperBrainGeral(pergunta) {
  const q = String(pergunta || '').trim();
  if (!q) return 'Pode mandar sua pergunta ou ideia que eu te ajudo na hora!';
  const low = norm(q);

  const mMath = low.match(/(?:quanto e|quanto eh|calcule|calcula|resultado de)?\s*([\d.,]+\s*[+\-*/x^]\s*[\d.,]+(?:\s*[+\-*/x^]\s*[\d.,]+)*)/);
  if (mMath) {
    try {
      const expr = mMath[1].replace(/,/g, '.').replace(/x/gi, '*').replace(/\^/g, '**');
      if (/^[\d.+\-*/()\s]+$/.test(expr)) {
        const res = Function(`"use strict"; return (${expr});`)();
        if (typeof res === 'number' && isFinite(res)) {
          return `🧮 *Resultado:* \`${mMath[1].trim()}\` = *${Number.isInteger(res) ? res : Number(res.toFixed(4))}*!`;
        }
      }
    } catch {}
  }

  const ops = extrairOpcoesOu(q);
  if (ops) {
    const [a, b] = ops;
    return `⚖️ Entre *${a}* e *${b}*: se você quer algo mais prático e imediato agora, vá de *${a}*; se prefere impacto maior a longo prazo, *${b}* costuma render mais.`;
  }

  const fato = await buscarFatoRapidoPT(q.replace(/^(?:o que [eé]|quem [eé]|me fale sobre|explique|fale sobre)\s+/i, ''));
  if (fato?.resumo) {
    return `🧠 *ViperBrain · ${fato.titulo}*\n\n${fato.resumo}`;
  }

  return `🧠 *ViperBrain (IA Própria):*\nRecebi sua pergunta! Para uma resposta bem completa e criativa em tempo real sobre qualquer assunto, você também pode colar uma chave gratuita do Google Gemini (\`AIza...\`) ou Groq (\`gsk_...\`) no Painel Web — fica salva no Supabase pra sempre!`;
}

module.exports = {
  KWAMI_VOICES,
  getKwamiVoice,
  getEmojiKwami,
  gerarRespostaViperKwamiBrain,
  gerarRespostaViperBrainGeral
};
