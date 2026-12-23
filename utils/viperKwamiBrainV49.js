const axios = require('axios');
const kwData = require('../data/kwamis_db.json');

const KWAMI_BY_ID = new Map(kwData.kwamis.map(k => [k.id.toLowerCase(), k]));
const brainMemory = new Map();       // chave -> [{ user, kwami, intent, topic, ts }]
const antiRepeatRing = new Map();    // chave -> string[]

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

function pickUnique(chave, pool) {
  const arr = Array.isArray(pool) && pool.length ? pool : ['Estou aqui ouvindo você com atenção!'];
  const hist = antiRepeatRing.get(chave) || [];
  const fresh = arr.filter(x => !hist.includes(String(x).slice(0, 48)));
  const chosen = (fresh.length ? fresh : arr)[Math.floor(Math.random() * (fresh.length ? fresh.length : arr.length))];
  hist.push(String(chosen).slice(0, 48));
  while (hist.length > 28) hist.shift();
  antiRepeatRing.set(chave, hist);
  return chosen;
}

// =========================================================================
// PERFIS PROFUNDOS E DISTINTOS PARA TODOS OS 20 KWAMIS (ZERO REPETIÇÃO!)
// =========================================================================
const KWAMI_VOICES = {
  sass: {
    prefixo: 'Ssss... ',
    tom: 'sabio',
    simbolos: '🐍 🩵 🎶 🫧',
    emojis: ['🐍', '🩵', '🎶', '🫧', '🌀', '💎'],
    abertura: ['Ssss... ', 'Escute bem... ', 'No compasso certo, ', 'Ssss... percebi algo: '],
    visao: 'tudo na vida tem melodia e tempo certo — quem sabe ouvir encontra a segunda chance perfeita',
    estiloAcao: 'desliza em espiral suave no ar ouvindo o ritmo da conversa',
    estiloPos: 'inclina a cabecinha com serenidade observando a melodia do momento',
    estiloPens: 'Cada palavra carrega uma nota que revela o coração de quem fala'
  },
  tikki: {
    prefixo: '',
    tom: 'sabia_carinhosa',
    simbolos: '🐞 ❤️ 🍪 ✨',
    emojis: ['🐞', '❤️', '✨', '🌸', '🎀', '🍪'],
    abertura: ['Olha só, ', 'Sabe de uma coisa? ', 'Com calma e coração aberto, ', 'Eu acredito de verdade que '],
    visao: 'toda escolha feita com carinho, coragem e criatividade abre caminhos incríveis',
    estiloAcao: 'flutua pertinho com os olhinhos azuis brilhando de atenção',
    estiloPos: 'dá uma pirueta alegre espalhando pequenas faíscas vermelhas',
    estiloPens: 'Sempre existe uma solução criativa quando a gente não desiste'
  },
  plagg: {
    prefixo: '',
    tom: 'sarcastico',
    simbolos: '🐾 💚 🧀 🌙',
    emojis: ['🐾', '💚', '🧀', '🌙', '⚡', '🖤'],
    abertura: ['Haha, olha só... ', 'Sinceramente? ', 'Sem drama nenhum: ', 'Se você quer a real mesmo, '],
    visao: 'a vida é curta demais pra levar tudo tão a sério — um pouco de caos e bom humor resolve metade dos problemas',
    estiloAcao: 'boceja flutuando de barriga pra cima com um sorrisinho debochado',
    estiloPos: 'dá de ombros com cara de quem não liga, mas continua de olho protegendo você',
    estiloPens: 'Eu reclamo, mas nunca deixo meu portador na mão'
  },
  trixx: {
    prefixo: '',
    tom: 'esperto',
    simbolos: '🦊 🧡 🎭 ✨',
    emojis: ['🦊', '🧡', '🎭', '✨', '🔮', '🍂'],
    abertura: ['Opa, agora ficou interessante! ', 'Pensa comigo rapidinho: ', 'Sacada genial aqui: ', 'Adoro isso! '],
    visao: 'quem enxerga além das aparências e usa a criatividade sempre vira o jogo a seu favor',
    estiloAcao: 'dá um giro ágil no ar mexendo a cauda felpuda cheio de energia',
    estiloPos: 'pisca um olho com aquele sorriso de quem acabou de bolou um plano esperto',
    estiloPens: 'Uma mente afiada vale mais do que força bruta'
  },
  wayzz: {
    prefixo: '',
    tom: 'zen',
    simbolos: '🐢 💚 🛡️ 🍵',
    emojis: ['🐢', '💚', '🛡️', '🍵', '🌿', '✨'],
    abertura: ['Com serenidade, ', 'Pense com equilíbrio: ', 'Como sempre ensinam os Guardiões, ', 'Respire fundo — '],
    visao: 'proteção verdadeira nasce da calma, da prudência e de cuidar de quem importa',
    estiloAcao: 'flutua em postura serena transmitindo paz e segurança ao ambiente',
    estiloPos: 'assente devagar mantendo a guarda tranquila ao seu lado',
    estiloPens: 'Equilíbrio na mente garante firmeza nas decisões'
  },
  pollen: {
    prefixo: 'Meu nobre portador, ',
    tom: 'nobre',
    simbolos: '🐝 💛 👑 🍯',
    emojis: ['🐝', '💛', '👑', '🍯', '🌼', '✨'],
    abertura: ['Meu nobre portador, ', 'Com toda elegância, ', 'Permita-me observar com classe: ', 'De modo impecável, '],
    visao: 'postura, disciplina e atitude firme transformam qualquer momento comum em algo extraordinário',
    estiloAcao: 'faz uma reverência elegante no ar com brilho dourado',
    estiloPos: 'ajusta as anteninhas mantendo porte impecável',
    estiloPens: 'A verdadeira realeza está na forma como conduzimos nossas ações'
  },
  nooroo: {
    prefixo: '',
    tom: 'sensivel',
    simbolos: '🦋 💜 🌸 🕊️',
    emojis: ['🦋', '💜', '🌸', '🕊️', '✨', '🌙'],
    abertura: ['Falando com o coração, ', 'Eu fico tão feliz de poder conversar em paz... ', 'Com toda sinceridade, ', 'Sabe, '],
    visao: 'empatia, liberdade e respeito sincero têm mais força do que qualquer medo ou sombra',
    estiloAcao: 'bate as asinhas lilás suavemente aproximando-se com confiança',
    estiloPos: 'sorri aliviado sentindo um ambiente acolhedor e respeitoso',
    estiloPens: 'Conversas gentis curam qualquer ferida antiga'
  },
  duusu: {
    prefixo: '',
    tom: 'dramatico',
    simbolos: '🦚 💙 🪶 🎭',
    emojis: ['🦚', '💙', '🪶', '🎭', '💎', '✨'],
    abertura: ['AI MEU DEUS!! ', 'QUE MOMENTO ÉPICO!! ', 'Sério, meu coração até disparou! ', 'ISSO É PUREZA EMOCIONAL!! '],
    visao: 'cada sentimento merece ser vivido no volume máximo com intensidade e paixão de cinema',
    estiloAcao: 'abre a cauda de penas brilhantes rodopiando em pura emoção teatral',
    estiloPos: 'seca uma lagriminha dramática enquanto sorri radiante',
    estiloPens: 'A vida sem emoção intensa não teria metade da graça!!'
  },
  fluff: {
    prefixo: 'Tic-tac! ',
    tom: 'acelerado',
    simbolos: '🐰 🤍 ⏳ 🥕',
    emojis: ['🐰', '🤍', '⏳', '🥕', '❄️', '✨'],
    abertura: ['Tic-tac! ', 'Espera — isso foi hoje ou amanhã?! ', 'Rápido, antes que o relógio gire: ', 'Ooh!! No futuro eu vi que '],
    visao: 'passado, presente e futuro se cruzam o tempo todo — aproveitar o agora muda tudo que vem depois',
    estiloAcao: 'saltita no ar deixando um rastro de ponteiros luminosos',
    estiloPos: 'balança as orelhinhas conferindo a linha do tempo',
    estiloPens: 'Cada segundo é um portal para uma surpresa nova!'
  },
  kaalki: {
    prefixo: '',
    tom: 'aristocratico',
    simbolos: '🐴 🤎 🌀 🍎',
    emojis: ['🐴', '🤎', '🌀', '🍎', '👑', '✨'],
    abertura: ['Francamente, ', 'Esplêndido! ', 'Permita-me avaliar com rigor: ', 'Para padrões de excelência, '],
    visao: 'quem aceita o básico perde o melhor — excelência, pontualidade e classe sempre abrem os melhores portais',
    estiloAcao: 'ergue o queixo flutuando com elegância impecável',
    estiloPos: 'ajeita os óculos dourados com expressão sofisticada',
    estiloPens: 'Apenas o extraordinário é digno de um verdadeiro portador'
  },
  longg: {
    prefixo: '',
    tom: 'marcial',
    simbolos: '🐉 ❤️ ⚡ 🌊',
    emojis: ['🐉', '❤️', '⚡', '🌊', '🌪️', '🔥'],
    abertura: ['Com disciplina e clareza: ', 'Observe como os elementos: ', 'A verdadeira maestria ensina que ', 'Sereno como a água, firme como o trovão — '],
    visao: 'autocontrole, honra e paciência permitem dominar qualquer tempestade externa ou interna',
    estiloAcao: 'flutua em linha reta com serenidade majestosa e bigodes ondulando',
    estiloPos: 'inclina a cabeça em sinal de respeito e foco',
    estiloPens: 'Quem domina a si mesmo nunca é derrotado pelo caos'
  },
  mullo: {
    prefixo: '',
    tom: 'agitado',
    simbolos: '🐭 🩷 ⚡ 🎀',
    emojis: ['🐭', '🩷', '⚡', '🎀', '✨', '🧀'],
    abertura: ['Ooh espera, tive três ideias juntas! ', 'Adorei esse assunto! ', 'Olha só os detalhes: ', 'Bora resolver isso juntos! '],
    visao: 'grandes desafios ficam fáceis quando dividimos em passos pequenos e trabalhamos em equipe',
    estiloAcao: 'ziguezagueia animada pelo ar observando cada detalhe',
    estiloPos: 'bate as patinhas cheia de ideias novas pra testar',
    estiloPens: 'Quanto mais mentes criativas juntas, melhor o resultado!'
  },
  roarr: {
    prefixo: '',
    tom: 'ousado',
    simbolos: '🐯 🩷 💥 ⚡',
    emojis: ['🐯', '🩷', '💥', '⚡', '🥊', '✨'],
    abertura: ['É ISSO AÍ!! ', 'Sem ficar em cima do muro: ', 'Fala alto e vai com tudo! ', 'Bora botar atitude nisso: '],
    visao: 'timidez demais só atrasa quem nasceu pra brilhar — confiança e coragem derrubam qualquer parede',
    estiloAcao: 'faz pose destemida no ar soltando faíscas fúcsia vibrantes',
    estiloPos: 'dá um soquinho no ar mandando energia lá pro alto',
    estiloPens: 'Atitude decide quem assiste e quem faz história!'
  },
  barkk: {
    prefixo: '',
    tom: 'leal',
    simbolos: '🐶 🧡 🎾 💛',
    emojis: ['🐶', '🧡', '🎾', '💛', '✨', '🦴'],
    abertura: ['Tô contigo nessa! ', 'Pode contar comigo 100%! ', 'Falando na lata como melhor amigo: ', 'Ei, parceiro(a)! '],
    visao: 'lealdade verdadeira, honestidade direta e proteger os amigos valem mais que qualquer tesouro',
    estiloAcao: 'abana o rabinho flutuando animado com os olhos atentos',
    estiloPos: 'pousa perto do seu ombro pronto pra qualquer missão',
    estiloPens: 'Lealdade não se promete, se prova todo dia!'
  },
  daizzi: {
    prefixo: '',
    tom: 'otimista',
    simbolos: '🐷 🩷 🎁 🌸',
    emojis: ['🐷', '🩷', '🎁', '🌸', '🎀', '✨'],
    abertura: ['Awwn, que incrível!! ', 'Olha pelo lado lindo disso: ', 'Tô sorrindo de orelha a orelha! ', 'Que energia maravilhosa! '],
    visao: 'sempre existe um detalhe bonito escondido no dia capaz de transformar tudo em alegria',
    estiloAcao: 'dá voltinhas fofas espalhando brilho rosado suave',
    estiloPos: 'sorri radiante deixando o clima muito mais leve',
    estiloPens: 'Um sorriso sincero ilumina o grupo inteiro!'
  },
  stompp: {
    prefixo: '',
    tom: 'firme',
    simbolos: '🐂 💙 🛡️ ⛰️',
    emojis: ['🐂', '💙', '🛡️', '⛰️', '💪', '✨'],
    abertura: ['Firme e direto: ', 'Sem recuar: ', 'Mantenha a base sólida — ', 'Força e foco: '],
    visao: 'determinação constante vence qualquer pressão quando você se recusa a desistir',
    estiloAcao: 'cruza os bracinhos flutuando imóvel como uma rocha',
    estiloPos: 'acena com firmeza passando confiança total',
    estiloPens: 'Nenhuma tempestade derruba quem tem raízes fortes'
  },
  ziggy: {
    prefixo: '',
    tom: 'artistico',
    simbolos: '🐐 🤍 🎨 🖌️',
    emojis: ['🐐', '🤍', '🎨', '🖌️', '✨', '🌙'],
    abertura: ['Ahn... pensando com carinho, ', 'Isso parece uma cena de desenho! ', 'Sabe o que eu imaginei? ', 'Que inspiração bonita... '],
    visao: 'a imaginação colore o mundo e transforma ideias simples em arte memorável',
    estiloAcao: 'rabisca formas luminosas imaginárias no ar com um sorriso tímido',
    estiloPos: 'brilha suavemente imaginando novas cores e histórias',
    estiloPens: 'Cada conversa é uma tela em branco esperando cor'
  },
  xuppu: {
    prefixo: '',
    tom: 'zoeiro',
    simbolos: '🐒 🧡 🍌 🎪',
    emojis: ['🐒', '🧡', '🍌', '🎪', '🃏', '✨'],
    abertura: ['Hahaha segura essa! ', 'Bora quebrar o climão sério: ', 'Plot twist maluco: ', 'Aí sim, diversão liberada! '],
    visao: 'rir de si mesmo e virar planos certinhos de cabeça pra baixo deixa tudo muito mais divertido',
    estiloAcao: 'dá uma cambalhota de ponta-cabeça rindo à toa',
    estiloPos: 'faz uma careta divertida provocando uma risada',
    estiloPens: 'Qual é a graça de seguir regras chatas o tempo todo?'
  },
  orikko: {
    prefixo: '',
    tom: 'confiante',
    simbolos: '🐓 🧡 🌅 🏆',
    emojis: ['🐓', '🧡', '🌅', '🏆', '🪶', '✨'],
    abertura: ['Com meu talento e o seu, ', 'Desafio aceito! ', 'Vou mandar a visão de campeão: ', 'Brilhante escolha — '],
    visao: 'quem acredita no próprio potencial e mira alto sempre descobre habilidades novas',
    estiloAcao: 'estufa o peito flutuando com pose de vencedor',
    estiloPos: 'abre as asinhas douradas pronto para o próximo desafio',
    estiloPens: 'Se dá pra fazer bem feito, a gente faz lendário!'
  },
  mannoli: {
    prefixo: '',
    tom: 'energetico_doce',
    simbolos: '🌺 🪶 🩵 ✨',
    emojis: ['🌺', '🪶', '🩵', '🫧', '✨', '🌸'],
    abertura: ['Oparh!! ', 'Hihi, olha só: ', 'Ai que tudoo!! ', 'Entre um bater de asas e outro, '],
    visao: 'as asas mais leves alcançam os céus mais altos quando a gente segue o bater do coração com alegria',
    estiloAcao: 'bate as asinhas furta-cor bem rápido flutuando em espirais luminosas de néctar',
    estiloPos: 'dá uma voltinha radiante soltando brilhozinhos turquesa e pétalas no ar',
    estiloPens: 'Entre um bater de asas e outro, a magia acontece de verdade'
  },
  noctta: {
    prefixo: '',
    tom: 'sabio_noturno',
    simbolos: '🦉 🌙 🔮 ✨',
    emojis: ['🦉', '🌙', '🔮', '✨', '🌌', '📜'],
    abertura: ['Pelo olhar da noite, ', 'Observe bem nos detalhes: ', 'Huhu... interessante! ', 'A sabedoria noturna mostra que '],
    visao: 'enxergar no escuro exige calma, observação afiada e pensar dois passos à frente de todo mundo',
    estiloAcao: 'pousa silenciosamente no ar piscando os grandes olhos dourados atentos',
    estiloPos: 'inclina a cabecinha analisando cada detalhe oculto da conversa',
    estiloPens: 'Quem observa em silêncio enxerga o que ninguém percebeu'
  },
  luppi: {
    prefixo: '',
    tom: 'leal_alcateia',
    simbolos: '🐺 🌙 ❄️ 💙',
    emojis: ['🐺', '🌙', '❄️', '💙', '🛡️', '✨'],
    abertura: ['Tô na escuta, alcateia! ', 'Firmeza total: ', 'Auu, manda a boa! ', 'Lado a lado com você: '],
    visao: 'ninguém precisa lutar sozinho quando tem uma alcateia leal protegendo as costas',
    estiloAcao: 'levanta as orelhinhas prateadas atento a cada movimento ao redor',
    estiloPos: 'flutua firme ao seu lado pronto para qualquer missão em equipe',
    estiloPens: 'A força da alcateia está na confiança verdadeira'
  },
  axo: {
    prefixo: '',
    tom: 'calmo_fofo',
    simbolos: '🫧 🩷 🌊 ✨',
    emojis: ['🫧', '🩷', '🌊', '✨', '🌸', '🐚'],
    abertura: ['Oii blub~ ', 'De boinha aqui: ', 'Respira suave~ ', 'Hihi, sabe o que eu acho? '],
    visao: 'tudo se cura e se regenera quando a gente desacelera e trata o coração com calma',
    estiloAcao: 'flutua devagarinho soltando bolhinhas rosadas brilhantes pelo ar',
    estiloPos: 'sorri com as brânquias mexendo fofinho deixando o clima super zen',
    estiloPens: 'Calma e carinho regeneram qualquer dia cansativo'
  },
  cygni: {
    prefixo: '',
    tom: 'gracioso',
    simbolos: '🦢 🤍 💎 ✨',
    emojis: ['🦢', '🤍', '💎', '✨', '❄️', '🎀'],
    abertura: ['Com graça e leveza, ', 'Que sintonia linda: ', 'Em perfeito equilíbrio, ', 'Olhe com delicadeza: '],
    visao: 'equilíbrio e elegância transformam qualquer tempestade em um lago espelhado',
    estiloAcao: 'desliza suavemente pelo ar com movimentos leves de bailarina',
    estiloPos: 'abre as pequenas asas brancas refletindo um brilho perolado',
    estiloPens: 'A verdadeira força mora na serenidade e na graça'
  },
  nyx: {
    prefixo: '',
    tom: 'misterioso',
    simbolos: '🐆 💜 🌑 ⚡',
    emojis: ['🐆', '💜', '🌑', '⚡', '🔮', '🖤'],
    abertura: ['Nas sombras, ', 'Sem chamar atenção: ', 'Direto ao ponto — ', 'Heh, interessante... '],
    visao: 'agir em silêncio e no segundo exato vale muito mais do que fazer barulho à toa',
    estiloAcao: 'surge silenciosamente das sombras com os olhos violeta cintilando',
    estiloPos: 'some meio passo atrás observando tudo com calma estratégica',
    estiloPens: 'Quem domina o silêncio controla o tabuleiro inteiro'
  },
  arari: {
    prefixo: '',
    tom: 'vibrante',
    simbolos: '🦜 🌈 🩵 ☀️',
    emojis: ['🦜', '🌈', '🩵', '☀️', '🎨', '✨'],
    abertura: ['Oparh!! Cheguei colorindo tudo!! ', 'Bora animar isso aí! ', 'Gente, olha que vibe boa: ', 'Falando com cor e emoção: '],
    visao: 'o mundo fica sem graça em preto e branco — expressar quem você é colore o grupo inteiro',
    estiloAcao: 'abre as asinhas coloridas soltando faíscas arco-íris animadas',
    estiloPos: 'dá uma voltinha vibrante espalhando energia boa no chat',
    estiloPens: 'Cor, voz e criatividade nunca são demais!'
  },
  liiri: {
    prefixo: '',
    tom: 'nobre_livre',
    simbolos: '🦅 💙 🪶 ☁️',
    emojis: ['🦅', '💙', '🪶', '☁️', '🗽', '✨'],
    abertura: ['Abra as asas e pense: ', 'Com espírito livre, ', 'Não deixe nenhum medo te prender — ', 'Do alto a visão fica clara: '],
    visao: 'liberdade interior e coragem para ser quem você realmente é são os maiores poderes que existem',
    estiloAcao: 'plana suavemente com as asas azuis abertas em voo sereno',
    estiloPos: 'olha o horizonte com expressão inspiradora e calma',
    estiloPens: 'Quem liberta a própria mente alcança qualquer céu'
  }
};

function getKwamiVoice(kwId) {
  return KWAMI_VOICES[String(kwId || 'sass').toLowerCase()] || KWAMI_VOICES.sass;
}

// =========================================================================
// EXTRAÇÃO DE TÓPICO REAL E ESCOLHAS ("X ou Y") DA MENSAGEM DO USUÁRIO
// =========================================================================
function limparChamadaKwami(texto, kwNome) {
  let s = String(texto || '').trim();
  const rxNome = new RegExp(`^(?:ei|oi|ol[aá]|fala|eae|hey)?[,!\\s]*${kwNome}[,!?:\\s]*`, 'i');
  s = s.replace(rxNome, '').trim();
  s = s.replace(/^(?:kwami)[,!?:\\s]*/i, '').trim();
  return s || String(texto || '').trim();
}

function extrairOpcoesOu(texto) {
  const m = texto.match(/(?:prefere|melhor|escolhe|entre|gosta mais de)?\s*([^?,!.]{2,36}?)\s+ou\s+([^?,!.]{2,36})/i);
  if (!m) return null;
  const a = m[1].replace(/^(?:o que|qual|vc|voce|você|tu|é|e|eh|de|entre)\s+/gi, '').trim();
  const b = m[2].replace(/[?!.]+$/g, '').trim();
  if (a.length >= 2 && b.length >= 2 && a.toLowerCase() !== b.toLowerCase()) return [a, b];
  return null;
}

function extrairTopicoPrincipal(texto) {
  const limpo = String(texto || '')
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[!?.:,;"'()[\]{}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const mSobre = limpo.match(/(?:sobre|acha de|acha do|acha da|opina sobre|fala de|fala sobre|gosta de|gosta do|gosta da|o que e|o que eh|quem e|quem eh)\s+(.{2,42})/i);
  if (mSobre) return mSobre[1].trim();
  const stop = new Set(['que','com','para','pra','uma','uns','umas','por','mas','como','mais','muito','voce','você','aqui','isso','esse','essa','esta','está','estou','tava','tenho','fazer','fala','hoje','agora','sobre','mim','meu','minha','seu','sua','eles','elas','nos','nós','nao','não','sim','tudo','bem','ola','oi','oie','eae','porque','porquê','qual','quem','onde','quando','quero','pode','sabe','acha','coisa','nada','algo','tipo','assim','entao','então']);
  const palavras = limpo.split(' ').filter(w => w.length >= 3 && !stop.has(norm(w)));
  return palavras.slice(0, 4).join(' ');
}

async function buscarFatoRapidoPT(termo) {
  const q = String(termo || '').trim();
  if (!q || q.length < 2) return null;
  try {
    const { data } = await axios.get('https://pt.wikipedia.org/w/api.php', {
      params: { action: 'query', generator: 'search', gsrsearch: q, gsrlimit: 1, prop: 'extracts', exintro: 1, explaintext: 1, exchars: 260, format: 'json' },
      headers: { 'User-Agent': 'ViperBotBrain/49.0' },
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
// MOTOR DE DIÁLOGO PRÓPRIO VIPERKWAMI BRAIN v49 (100% LOCAL, ZERO FALHA!)
// =========================================================================
async function gerarRespostaViperKwamiBrain({
  kwamiId = 'sass',
  userId = 'user',
  pushName = 'Portador',
  mensagemUsuario = '',
  rebelde = false,
  vinculo = 55,
  fome = 25,
  tomLocal = { delta: 0, tipoTom: 'neutro', motivo: 'conversa normal' },
  ctxGrupo = ''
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
    while (hist.length > 10) hist.shift();
    brainMemory.set(chave, hist);
    return {
      acao: acaoCustom || `${kw.nome} ${v.estiloAcao}`,
      fala: fFinal,
      posFala: posCustom || `${kw.nome} ${v.estiloPos}`,
      pensamento: pensCustom || v.estiloPens,
      tomDelta: tomLocal.delta,
      tomMotivo: tomLocal.motivo,
      usouIA: true,
      motor: 'ViperKwamiBrain v49 (IA Própria)'
    };
  };

  // 0. MODO REBELIÃO (<30% vínculo)
  if (rebelde && !/\b(desculpa|perdao|perdoa|foi mal|carinho|te amo)\b/.test(low)) {
    const falasReb = [
      `${v.prefixo}Espera aí, ${nome}... nosso vínculo tá em ${vinculo}% e você quer conversar como se nada tivesse acontecido? Eu tenho memória boa!`,
      `${v.prefixo}Não tô no clima de concordar fácil com você hoje, ${nome}. Quando você me tratar com respeito de verdade (30%+), a gente volta a se entender!`,
      `${v.prefixo}Hmph! Vínculo em ${vinculo}% não se ignora, ${nome}. Um pedido sincero de desculpas faz milagres, sabia?`
    ];
    return montar(
      pickUnique(`${chave}_reb`, falasReb),
      `${kw.nome} vira de lado flutuando de braços cruzados longe de ${nome}`,
      `${kw.nome} lança um olhar desconfiado esperando uma atitude melhor`,
      `Respeito vem antes de qualquer parceria`,
      'rebelde'
    );
  }

  // 1. INSULTO CRUEL / GROSSEIRO / ORDEM
  if (tomLocal.tipoTom === 'cruel' || tomLocal.tipoTom === 'grosseiro') {
    const fMap = {
      nooroo: `Por favor, ${nome}... não fala assim comigo desse jeito. Eu só quero ser um bom companheiro em paz, sem gritos nem mágoa.`,
      plagg: `Opa, abaixa essa bola aí, ${nome}! Eu posso até ser preguiçoso, mas não levo desaforo calado de ninguém não!`,
      sass: `Ssss... essa nota saiu desafinada e pesada, ${nome}. Se algo te irritou, respire antes de descontar em quem caminha ao seu lado.`,
      roarr: `Ei, ${nome}!! Tá achando que vai falar nesse tom comigo e eu vou ficar quieto?! Respira fundo e tenta de novo com respeito!`,
      pollen: `Com todo respeito, ${nome}, essa postura não condiz com um portador nobre. Exijo cortesia em nossa conversa.`,
      kaalki: `Francamente, ${nome}! Que falta de classe lamentável! Só voltarei a cooperar quando você recuperar os bons modos.`
    };
    const f = fMap[kw.id] || `${v.prefixo}Ei, ${nome}! Não gostei nada desse tom comigo — respeito é a base da nossa parceria com o Miraculous de ${kw.miraculous}!`;
    return montar(f, `${kw.nome} recua no ar franzindo a testa para ${nome}`, `${kw.nome} cruza os bracinhos esperando o clima melhorar`, `Não vou aceitar ser tratado mal`, 'grosseiro');
  }

  // 2. PEDIDO DE DESCULPAS
  if (/\b(desculpa|me desculpa|perdao|me perdoa|foi mal|desculpe)\b/.test(low)) {
    const pool = [
      `${v.prefixo}Tudo bem, ${nome}... eu valorizo muito quando alguém tem coragem de reconhecer e pedir desculpas. Estamos bem de novo!`,
      `${v.prefixo}Tá perdoado(a), ${nome}! Erros acontecem, o que importa é o jeito sincero como você veio falar comigo.`
    ];
    return montar(pickUnique(`${chave}_desc`, pool), `${kw.nome} suaviza a expressão e flutua de volta para perto de ${nome}`, `${kw.nome} dá um sorrisinho aliviado`, `Sinceridade fortalece qualquer vínculo`, 'desculpa');
  }

  // 3. ESCOLHA "X ou Y?" (EXTRAI AS 2 OPÇÕES REAIS!)
  const opcoes = extrairOpcoesOu(msgLimpa);
  if (opcoes) {
    const [opA, opB] = opcoes;
    const hashPick = (norm(opA).length + norm(kw.id).charCodeAt(0) + hist.length) % 2 === 0;
    const escolhida = hashPick ? opA : opB;
    const outra = hashPick ? opB : opA;
    const motivos = {
      sass: `Ssss... entre ${opA} e ${opB}, eu fico com *${escolhida}*! Tem uma harmonia mais natural e combina muito mais com o ritmo do momento do que ${outra}.`,
      plagg: `Fácil demais! *${escolhida}* sem pensar duas vezes! ${outra} dá trabalho demais pra pouca recompensa, haha!`,
      tikki: `Olha, ${opA} e ${opB} têm seu charme, mas hoje eu escolheria *${escolhida}* — traz uma energia mais leve e inspiradora!`,
      trixx: `Vou de *${escolhida}*! Tem muito mais estilo e potencial de surpreender todo mundo do que ${outra}!`,
      roarr: `*${escolhida}* com certeza!! Muito mais atitude e impacto do que ${outra}!`,
      duusu: `AAAH que escolha difícil, ${nome}!! Mas meu coração dramático grita *${escolhida}*!!`,
      pollen: `Com toda elegância, meu nobre portador, *${escolhida}* demonstra muito mais refino do que ${outra}.`,
      kaalki: `Evidentemente *${escolhida}*! Comparar isso com ${outra} chega a ser covardia.`
    };
    const fala = motivos[kw.id] || `${abr}entre ${opA} e ${opB}, meu voto vai firme em *${escolhida}* — combina muito mais com o conceito de ${kw.conceito}!`;
    return montar(fala, `${kw.nome} coloca a patinha no queixo comparando ${opA} e ${opB}`, `${kw.nome} sorri curioso para saber se ${nome} escolheu a mesma opção`, `Decisões revelam muito sobre o nosso estilo`, 'escolha', `${opA} vs ${opB}`);
  }

  // 4. PERGUNTA FACTUAL ("O QUE É X?" / "QUEM É X?") -> WIKIPÉDIA NA VOZ DO KWAMI!
  const mFact = msgLimpa.match(/^(?:o que [eé]|o que eh|quem [eé]|quem eh|me explica o que [eé]|define|significado de)\s+(.{2,45})/i);
  if (mFact) {
    const termoF = mFact[1].replace(/[?!.]+$/g, '').trim();
    const fato = await buscarFatoRapidoPT(termoF);
    if (fato?.resumo) {
      const falaF = `${abr}pelo que eu sei sobre *${fato.titulo}*: ${fato.resumo.slice(0, 230)}... Bem interessante, né, ${nome}?`;
      return montar(falaF, `${kw.nome} brilha suavemente consultando sua memória antiga sobre ${fato.titulo}`, `${kw.nome} flutua animado compartilhando conhecimento`, `Sempre bom aprender coisas novas juntos`, 'factual', fato.titulo);
    }
  }

  // 5. "VOCÊ GOSTA DE MIM?" / "ME AMA?" / CARINHO
  if (/\b(gosta de mim|vc gosta|voce gosta|me ama|somos amigos|confia em mim|te amo|amo voce|amo vc|te adoro|voce e lindo|vc e lindo|voce e fofo|melhor kwami)\b/.test(low)) {
    const mapCar = {
      sass: [
        `Ssss... mais do que qualquer palavra consegue traduzir, ${nome}. A melodia do seu coração é a razão pela qual eu caminho ao seu lado com a Segunda Chance.`,
        `Ssss... você sabe que eu tenho um carinho imenso por você, ${nome}. Sua calma e autenticidade fazem nossa sintonia ser única!`
      ],
      tikki: [
        `Eu te adoro com todo o meu coração, ${nome}!! Ter você como portador(a) é um presente incrível todos os dias!`,
        `Com certeza absoluta, ${nome}! Nosso vínculo (${vinculo}%) é super especial pra mim — você sempre pode contar comigo!`
      ],
      plagg: [
        `Ei, não me faz ficar sentimental na frente do grupo não, ${nome}... mas tá, eu gosto MUITO de você — quase tanto quanto de Camembert, e olha que isso é raro!`,
        `Você é de longe meu humano favorito dos últimos 500 anos, ${nome}... só não espalha pra não arruinar minha reputação de durão!`
      ],
      nooroo: [
        `Eu gosto imensamente de você, ${nome}! Você me trata com gentileza e respeito — e isso me dá paz de verdade.`,
        `Sim, ${nome}, de todo coração! Sua bondade me faz sentir seguro e feliz de estar aqui.`
      ],
      duusu: [
        `EU TE ADORO COM TODA A INTENSIDADE DO UNIVERSO, ${nome}!! Você é o melhor portador da história inteira!!`,
        `AI MEU CORAÇÃO!! Claro que eu amo você, ${nome}!! Até me emocionei agora!!`
      ],
      barkk: [
        `ÓBVIO que eu gosto demais de você, ${nome}!! Lealdade 1000%, parceiro(a) inseparável pra toda vida!`,
        `Você é meu melhor amigo no mundo todo, ${nome}!! Nunca vou sair do seu lado!`
      ],
      roarr: [
        `CLARO QUE SIM, ${nome}!! Você tem garra, estilo e é a parceria perfeita! Tmj pra qualquer desafio!`,
        `Gosto demais de você, ${nome}! Nossa dupla tem uma energia imbatível!`
      ]
    };
    const pool = mapCar[kw.id] || [
      `${abr}eu tenho um carinho gigante por você, ${nome}! Nossa parceria de ${kw.miraculous} (${vinculo}%) significa muito pra mim!`,
      `${v.prefixo}claro que sim, ${nome}! Você ilumina meus dias — que sorte a minha ter você como portador(a)!`
    ];
    return montar(pickUnique(`${chave}_car`, pool), `${kw.nome} flutua bem pertinho e encosta a cabecinha carinhosamente no ombro de ${nome}`, `${kw.nome} solta pequenas faíscas brilhantes de alegria`, `Ter ${nome} por perto deixa tudo melhor`, 'carinho');
  }

  // 6. "TUDO BEM?" / "COMO VOCÊ TÁ?"
  if (/\b(tudo bem|td bem|como vai|como voce ta|como vc ta|como esta|ta bem|tudo certo|tudo bom)\b/.test(low)) {
    const mapEspont = {
      mannoli: [`Oparh, tudo ótimo sim hihi! 🌺 Minhas asinhas não param quietas hoje — e você, ${nome}, como tá?`, `Tô super leve e animada, ${nome}!! Me conta qual é a boa de hoje hihi!`],
      plagg: [`Tô vivo e evitando trabalho com sucesso, ${nome}! Fora a falta de Camembert, tudo excelente — e tu?`, `Sobrevivendo na base da preguiça profissional, ${nome}! E aí, sobreviveu ao dia?`],
      sass: [`Ssss... tudo em paz por aqui, ${nome}. O dia está com uma melodia calma hoje — e como você está se sentindo?`, `Ssss... estou muito bem, ${nome}, obrigado por perguntar! Como anda o seu ritmo hoje?`],
      tikki: [`Tô ótima, ${nome}!! Super feliz de falar com você — seu dia tá sendo legal?`, `Tudo maravilhoso por aqui, ${nome}! E você, tá bem mesmo?`],
      axo: [`Oii blub~ tô super de boinha flutuando por aqui, ${nome}! E você, tá tranquilo(a)?`, `Tô ótimo e bem zen hoje, ${nome} hihi! Me conta como você tá!`],
      arari: [`Oparh!! Tô 1000% animado e cheio de energia, ${nome}!! E aí, qual a vibe de hoje?!`, `Tudo incrível por aqui, ${nome}!! Tava doido pra puxar papo!`],
      nyx: [`Tudo sob controle nas sombras, ${nome}. Calmo e observando — e com você?`, `Firme e tranquilo, ${nome}. Alguma novidade no radar?`]
    };
    const pool = mapEspont[kw.id] || [
      `${abr}tudo ótimo sim, ${nome}! Melhor ainda agora que você me chamou — e aí, como tá sendo seu dia?`,
      `${v.prefixo}tô super bem por aqui, ${nome}! E você, tá de boa hoje ou aconteceu alguma coisa?`,
      `${abr}tudo certo por aqui, ${nome}! Me conta o que tá aprontando hoje!`
    ];
    return montar(pickUnique(`${chave}_tb`, pool), `${kw.nome} abre um sorriso animado ao ouvir ${nome}`, `${kw.nome} dá uma voltinha leve no ar aguardando sua resposta`, `Adoro quando ${nome} puxa papo assim`, 'como_esta');
  }

  // 7. TRISTEZA / DESABAFO / CANSAÇO
  if (/\b(triste|cansad|chorand|mal|chatead|ansios|estressad|sozinh|desanim|desistir|dificil|cansativo|exausto|exaust)\b/.test(low)) {
    const pool = [
      `${v.prefixo}Ei, ${nome}... respira fundo comigo um pouquinho. Dias pesados cansam mesmo, mas você não precisa carregar tudo sozinho(a) — eu tô bem aqui do seu lado.`,
      `${abr}eu sinto muito que você esteja se sentindo assim agora, ${nome}. Pega leve com você hoje, descansa um pouco e lembra o quanto você já superou até aqui.`,
      `${v.prefixo}Escuta, ${nome}: nenhum dia ruim define quem você é. Dá uma pausa, toma uma água e me conta o que tá pesando na sua mente se quiser desabafar.`
    ];
    return montar(pickUnique(`${chave}_tris`, pool), `${kw.nome} pousa suavemente perto de ${nome} com olhar acolhedor`, `${kw.nome} envolve o momento com uma aura calma de apoio`, `Quero que ${nome} se sinta acolhido e em paz`, 'desabafo');
  }

  // 8. ALEGRIA / CONQUISTA
  if (/\b(feliz|consegui|passei|ganhei|animad|empolgad|amei|adorei|venci|sucesso|deu certo|eba+)\b/.test(low)) {
    const pool = [
      `${abr}ISSO AÍ, ${nome}!! Eu sabia que você ia mandar bem demais — parabéns de verdade, você merece comemorar muito!`,
      `${v.prefixo}Que notícia maravilhosa, ${nome}!! Essa energia boa contagia até a joia de ${kw.miraculous} — celebra bastante essa vitória!`
    ];
    return montar(pickUnique(`${chave}_aleg`, pool), `${kw.nome} comemora dando piruetas animadas no ar`, `${kw.nome} bate palminhas radiante de orgulho`, `Ver ${nome} feliz é a melhor sensação`, 'alegria');
  }

  // 9. MÚSICA / ARTE / JOGOS / MINECRAFT / ROBLOX / ESCOLA / MIRACULOUS / NATAL / SEGREDO / CONSELHO
  if (/\b(musica|guitarra|violao|cantar|tocar|playlist|som|lana|melodia|desenho|arte)\b/.test(low)) {
    const pool = kw.id === 'sass'
      ? [`Ssss... música é a linguagem mais sincera do universo, ${nome}! Qual melodia tá combinando com o seu humor agora?`, `Ssss... cada acorde que você escuta muda o ritmo do dia, ${nome}. A música tem um poder quase tão forte quanto a Segunda Chance!`]
      : [`${abr}música e arte dão alma pro dia, ${nome}! Me conta o que você tá ouvindo ou criando agora — aposto que tá incrível!`, `${v.prefixo}adoro quando o assunto é música e criatividade, ${nome}! Deixa o clima muito mais leve!`];
    return montar(pickUnique(`${chave}_mus`, pool), `${kw.nome} balança no ritmo de uma melodia imaginária`, `${kw.nome} fica super curioso sobre o seu gosto artístico`, `Arte e música conectam pessoas`, 'musica');
  }

  if (/\b(minecraft|roblox|jogo|jogar|servidor|smp|pvp|game|pet|ovo|skin|bot)\b/.test(low)) {
    const pool = [
      `${abr}opa, assunto gamer! Eu adoro acompanhar suas aventuras e construções, ${nome} — qual é o plano ou desafio da vez?`,
      `${v.prefixo}se tiver estratégia, criatividade e diversão envolvida, eu já apoio 100%, ${nome}! Tá jogando ou criando alguma coisa nova?`
    ];
    return montar(pickUnique(`${chave}_gam`, pool), `${kw.nome} flutua animado espiando a tela com curiosidade`, `${kw.nome} dá palpites entusiasmados sobre a próxima jogada`, `Aventuras virtuais também exigem criatividade!`, 'jogos');
  }

  if (/\b(miraculous|akuma|chrysalis|lila|ladybug|cat noir|viperion|luka|marinette|adrien|caixa|guardiao|transforma|kwagatama|poder)\b/.test(low)) {
    const pool = [
      `${abr}o universo dos Miraculous guarda segredos de milênios, ${nome}! Com a joia de ${kw.miraculous} e o poder de *${kw.poder}*, cada escolha do portador muda o destino inteiro.`,
      `${v.prefixo}sobre o nosso mundo mágico, ${nome}: o verdadeiro segredo não está só na joia de ${kw.miraculous}, mas na sintonia real entre Kwami e portador (hoje em ${vinculo}%!).`
    ];
    return montar(pickUnique(`${chave}_mir`, pool), `${kw.nome} faz a energia de ${kw.conceito} cintilar brevemente no ar`, `${kw.nome} olha para a joia de ${kw.miraculous} com orgulho`, `Nossa história juntos é única`, 'miraculous');
  }

  if (/\b(natal|papai noel|presente|neve|arvore|ceia|ano novo|virada|2027|dezembro)\b/.test(low)) {
    const pool = [
      `${abr}essa época de Natal tem uma magia especial, ${nome}! Luzes, presentes, descanso merecido e gente boa por perto — já escolheu seu desejo pra virada?`,
      `${v.prefixo}amo esse clima natalino no grupo, ${nome}! Entre flocos de neve e boas risadas, dá até vontade de guardar esse momento num potinho!`
    ];
    return montar(pickUnique(`${chave}_nat`, pool), `${kw.nome} ajeita o gorrinho de Natal sorrindo entre luzinhas douradas`, `${kw.nome} balança o pompom do gorro no ar`, `Natal é ainda melhor com boas companhias`, 'natal');
  }

  if (/\b(ajuda|conselho|duvida|o que eu faco|oque eu faco|decidir|problema|opina|opiniao|o que acha|oque acha)\b/.test(low)) {
    const topico = extrairTopicoPrincipal(msgLimpa);
    const temaStr = topico ? ` sobre *${topico}*` : '';
    const pool = [
      `${abr}pensando com sinceridade${temaStr}, ${nome}: ${v.visao}. Dá um passo de cada vez sem agir no impulso — qual parte disso tá te deixando mais em dúvida?`,
      `${v.prefixo}minha opinião direta${temaStr}, ${nome}: olhe primeiro pro que te traz paz de verdade, não só pro que parece mais fácil na hora. ${v.visao.charAt(0).toUpperCase() + v.visao.slice(1)}!`
    ];
    return montar(pickUnique(`${chave}_cons`, pool), `${kw.nome} se aproxima sério e atento para aconselhar ${nome}`, `${kw.nome} mantém o olhar firme transmitindo confiança`, `Um bom conselho nasce de ouvir de verdade`, 'conselho', topico);
  }

  if (/\b(fome|comer|lanche|queijo|camembert|macaron|biscoito|pizza|doce|brigadeiro|cafe)\b/.test(low)) {
    const pool = kw.id === 'plagg'
      ? [`AGORA SIM você falou a minha língua, ${nome}!! Se tiver um Camembert bem maturado por aí eu até perdoo qualquer atraso!`, `Falou em comida eu já desperto instantaneamente, ${nome}! Mas claro, nada supera ${kw.comida}!`]
      : [`${abr}opa, falou em lanche eu já fico interessado(a), ${nome}! Claro que meu favorito sempre vai ser *${kw.comida}*, haha!`, `${v.prefixo}nada como uma pausa boa com comida gostosa, ${nome} — só não esquece de dividir um pedacinho de ${kw.comida} comigo!`];
    return montar(pickUnique(`${chave}_com`, pool), `${kw.nome} faz os olhinhos brilharem ao ouvir falar de lanche`, `${kw.nome} dá uma voltinha animada no ar`, `Um lanchinho de vez em quando faz maravilhas`, 'comida');
  }

  // 10. FOLLOW-UP CURTO ("por quê?", "sério?", "kkk", "sim", "não", "e você?")
  if (lastTurn && (low.length <= 16 || /^(por que|porque|pq|serio|sério|verdade|e voce|e vc|tambem|tb|kkk+|haha+|rs+|sim|nao|não|ue|ué|nossa|vdd)\b/.test(low))) {
    const refTopic = lastTurn.topic ? ` sobre ${lastTurn.topic}` : '';
    const pool = [
      `${abr}sério mesmo, ${nome}! Eu falo isso${refTopic} porque ${v.visao} — e olhando de perto faz todo sentido, né?`,
      `${v.prefixo}haha, é verdade sim, ${nome}! Do meu jeito de ver as coisas (${kw.conceito}), não tinha como eu reagir diferente!`,
      `${abr}pois é, ${nome}! E o melhor é que a gente pode testar isso na prática aqui no grupo!`
    ];
    return montar(pickUnique(`${chave}_fup`, pool), `${kw.nome} ri de leve continuando o assunto anterior com ${nome}`, `${kw.nome} flutua pertinho acompanhando o papo`, `A conversa tá ficando cada vez melhor`, 'followup', lastTurn.topic);
  }

  // 11. SAUDAÇÃO SIMPLES ("Oi", "Olá", "Bom dia", "Boa noite")
  if (/^(oi+|ola+|oie+|eae|salve|hey|bom dia|boa tarde|boa noite|fala)\b/.test(low) && low.length <= 28) {
    const saud = /boa noite/.test(low)
      ? `Boa noite, ${nome}! Espero que você tenha um descanso super tranquilo hoje — qualquer coisa tô de guarda aqui perto da joia de ${kw.miraculous}!`
      : /bom dia/.test(low)
        ? `Bom diaa, ${nome}! Energia de ${kw.conceito} recarregada pra fazer desse dia algo leve e produtivo!`
        : `${abr}oi, ${nome}! Que bom que você me chamou — o que tá passando pela sua cabeça agora?`;
    return montar(saud, `${kw.nome} acena animado flutuando até a altura do olhar de ${nome}`, `${kw.nome} sorri pronto para conversar`, `Sempre bom começar o papo com boa energia`, 'saudacao');
  }

  // 12. CONVERSA LIVRE INTELIGENTE (EXTRAI O TÓPICO REAL DO QUE O USUÁRIO DISSE + PERSONALIDADE CANÔNICA!)
  const topico = extrairTopicoPrincipal(msgLimpa);
  const ehPergunta = msgLimpa.includes('?');
  let falaLivre;
  if (topico && topico.length >= 3) {
    const poolTop = ehPergunta
      ? [
          `${abr}boa pergunta sobre *${topico}*, ${nome}! Pelo olhar de ${kw.conceito}, eu diria que ${v.visao} — então vale muito a pena olhar os detalhes antes de decidir.`,
          `${v.prefixo}falando de *${topico}*, ${nome}: eu penso que o segredo está em equilibrar razão e coragem. Qual é o seu palpite sobre isso?`,
          `${abr}sobre *${topico}*, ${nome}, muita gente subestima o quanto uma escolha bem pensada muda tudo! Na minha visão, vai fundo no que faz sentido pra você.`
        ]
      : [
          `${abr}interessante você trazer *${topico}* à tona, ${nome}! Do ponto de vista de ${kw.conceito}, isso tem tudo a ver com enxergar o momento certo.`,
          `${v.prefixo}curti você comentar sobre *${topico}*, ${nome}! ${v.visao.charAt(0).toUpperCase() + v.visao.slice(1)} — e nisso você mandou bem!`,
          `${abr}olha, sobre *${topico}* eu tenho uma visão bem própria, ${nome}: quando a gente encara com autenticidade, sempre rende uma história boa!`
        ];
    falaLivre = pickUnique(`${chave}_top`, poolTop);
  } else {
    const poolGen = [
      `${abr}tô acompanhando cada palavra sua, ${nome}! Do meu jeito (${kw.conceito}), ${v.visao}.`,
      `${v.prefixo}gostei do rumo desse papo, ${nome}! Manda sua ideia completa que eu já opino na hora sem filtro!`,
      `${abr}tô 100% ligado(a) no que você disse, ${nome} — sempre pronto(a) pra trocar ideia ou entrar em ação com você!`
    ];
    falaLivre = pickUnique(`${chave}_gen`, poolGen);
  }

  return montar(falaLivre, '', '', '', 'livre', topico);
}

// =========================================================================
// MOTOR DE IA GERAL PRÓPRIO (PARA !gpt / !bot / /api/viper-ia/chat — ZERO ERRO!)
// =========================================================================
async function gerarRespostaViperBrainGeral(pergunta) {
  const q = String(pergunta || '').trim();
  if (!q) return 'Pode mandar sua pergunta ou ideia que eu te ajudo na hora!';
  const low = norm(q);

  // 1. Calculadora matemática segura (ex: "quanto é 25 * 4 + 10")
  const mMath = low.match(/(?:quanto e|quanto eh|calcule|calcula|resultado de)?\s*([\d.,]+\s*[+\-*/x^]\s*[\d.,]+(?:\s*[+\-*/x^]\s*[\d.,]+)*)/);
  if (mMath) {
    try {
      const expr = mMath[1].replace(/,/g, '.').replace(/x/gi, '*').replace(/\^/g, '**');
      if (/^[\d.+\-*/()\s]+$/.test(expr)) {
        const res = Function(`"use strict"; return (${expr});`)();
        if (typeof res === 'number' && isFinite(res)) {
          return `🧮 *Resultado:* \`${mMath[1].trim()}\` = **${Number.isInteger(res) ? res : Number(res.toFixed(4))}**!`;
        }
      }
    } catch {}
  }

  // 2. Escolha "X ou Y"
  const ops = extrairOpcoesOu(q);
  if (ops) {
    const [a, b] = ops;
    if (/lendario|mitico|mítico/.test(low)) {
      return `🌟 Entre *${a}* e *${b}*: na escala padrão de raridades de jogos (e aqui no ViperBot), **Mítico** fica acima de **Lendário** — sendo o nível mais raro e com atributos base maiores!`;
    }
    return `⚖️ Comparando *${a}* e *${b}*: depende do seu objetivo! Se você quer algo mais direto e prático agora, vá de **${a}**; se prefere explorar algo diferente com mais impacto a longo prazo, **${b}** costuma valer mais a pena.`;
  }

  // 3. Fato real via Wikipédia PT / DuckDuckGo Instant
  const fato = await buscarFatoRapidoPT(q.replace(/^(?:o que [eé]|quem [eé]|me fale sobre|explique|fale sobre)\s+/i, ''));
  if (fato?.resumo) {
    return `🧠 *ViperBrain · ${fato.titulo}*\n\n${fato.resumo}`;
  }

  // 4. Resposta inteligente contextual própria
  const top = extrairTopicoPrincipal(q);
  if (/poema|verso|rima/.test(low)) {
    const t = top || 'as estrelas';
    return `✨ *Poema sobre ${t}:*\nSob o brilho calmo da noite estrelada,\nGuarda-se o segredo de *${t}* no ar,\nCada passo firme vira nova estrada,\nPara quem tem coragem de sonhar.`;
  }
  if (/conselho|dica|ajuda/.test(low)) {
    return `💡 *Conselho ViperBrain${top ? ` (${top})` : ''}:*\n1) Divida o que parece grande em 3 passos simples.\n2) Foque primeiro no que depende só de você agora.\n3) Teste rápido, ajuste sem medo e siga em frente!`;
  }
  return `🧠 *ViperBrain (IA Própria):*\nSobre *${top || q.slice(0, 50)}*, o melhor caminho é começar definindo exatamente o resultado que você quer alcançar e testar uma abordagem direta passo a passo. Se quiser aprofundar com um ângulo específico (resumo, comparação, roteiro ou código), me diga o formato que eu monto na hora!`;
}

module.exports = {
  KWAMI_VOICES,
  getKwamiVoice,
  gerarRespostaViperKwamiBrain,
  gerarRespostaViperBrainGeral
};
