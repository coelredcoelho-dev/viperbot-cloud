const fs = require('fs');
const path = require('path');
const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, montarPlacaSimih, escolher, aplicarFonte, estilizarBoldItalic } = require('../utils/natal');
const { chamarLLMReal } = require('../utils/kwamiAI');
const { enviarComMidiaKwami } = require('../utils/kwamiMedia');
const { enviarGifOuImagem } = require('../utils/gifHelper');
const { gerarCardKwamiNecessidades, gerarCardKwamiPolaroid } = require('../utils/cardsV22');
const { resolverJidUnificado, resolverNomeLimpo } = require('../utils/jidResolver');
const kwData = require('../data/kwamis_db.json');

const KWAMI_BY_ID = new Map(kwData.kwamis.map(k => [k.id.toLowerCase(), k]));
const TRANS_DIR = path.join(__dirname, '..', 'assets', 'transformacoes');

// Memória recente das últimas mensagens REAIS de cada grupo (para !reclamar, !fofoca, !kwami, !opinar!)
const contextoGrupoKwami = new Map(); // from -> Array<{ nome, texto, ts }>

function registrarMsgGrupoKwami(from, pushName, texto) {
  if (!from || !texto || texto.startsWith('!') || texto.startsWith('/')) return;
  const limpo = String(texto).replace(/\s+/g, ' ').trim();
  if (limpo.length < 3 || limpo.length > 220) return;
  const arr = contextoGrupoKwami.get(from) || [];
  arr.push({ nome: String(pushName || 'Alguém').slice(0, 22), texto: limpo.slice(0, 110), ts: Date.now() });
  while (arr.length > 12) arr.shift();
  contextoGrupoKwami.set(from, arr);
}

function getContextoRecenteGrupo(from) {
  const arr = (contextoGrupoKwami.get(from) || []).slice(-6);
  if (!arr.length) return '';
  return arr.map(x => `${x.nome}: "${x.texto}"`).join(' | ');
}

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

// Perfis profundos e SEM FILTRO dos Kwamis (Defeitos, Manias, Fechos, Rebelião & Voz Própria!)
const PERFIS_KWAMI_V37 = {
  tikki: {
    ama: 'biscoitos quentinhos, criatividade, planos espertos e conversas sinceras',
    odeia: 'mentiras descaradas, imprudência e gente que desiste antes de tentar',
    defeitos: 'perfeccionista demais, dá sermão quando você faz besteira e fica ansiosa com segredos',
    mania: 'flutua em círculos apertando as anteninhas quando está pensando',
    semFiltro: 'Eu pareço um docinho 100% do tempo, mas quando você ignora um conselho óbvio eu fico com vontade de dar um peteleco na sua testa!',
    fechos: [
      'Olha, eu sou o Kwami da Criação, mas nem eu consigo criar desculpa pra essa decisão sua agora, viu?',
      'Você sabe que eu te amo, né? Então escuta: tá passando vergonha no crédito e no débito hoje!',
      'Respira fundo... porque se depender desse plano aí, até o meu Talismã vai virar uma placa de "Boa Sorte".'
    ]
  },
  plagg: {
    ama: 'Camembert bem maturado, dormir 16 horas por dia e ver o caos de camarote',
    odeia: 'acordar cedo, drama gratuito, esforço físico e geladeira vazia',
    defeitos: 'preguiçoso extremo, sarcástico sem freio, egoísta com queijo e sem filtro nenhum',
    mania: 'esconde pedaços de queijo nos lugares mais absurdos e boceja no meio de discursos sérios',
    semFiltro: 'Se eu pudesse escolher entre salvar o mundo ou tirar uma soneca abraçado num Camembert, o mundo que esperasse uns 20 minutinhos!',
    fechos: [
      'Nossa, que argumento profundo... quase tão profundo quanto uma poça de chuva no asfalto!',
      'Sobrevivi aos dinossauros e à Atlântida pra ter que ouvir isso sem nem um queijo na mão? Francamente!',
      'Se a sua ideia fosse um queijo, já tinha vencido em 1998 — e não do jeito bom!'
    ]
  },
  sass: {
    ama: 'música acústica, silêncio no rio, pessoas verdadeiras e boas reflexões',
    odeia: 'gritaria à toa, decisões impulsivas e falta de respeito com o tempo dos outros',
    defeitos: 'fala por metáforas quando tá irritado, observador até demais e julga em silêncio',
    mania: 'balança a cauda no ritmo de uma melodia invisível enquanto analisa todo mundo no chat',
    semFiltro: 'Ssss... eu sou calmo, mas não confunda serenidade com falta de opinião — eu reparo exatamente quando a nota desafina.',
    fechos: [
      'Ssss... se eu voltasse no tempo com a Segunda Chance, eu usaria os 5 minutos só pra não ouvir isso de novo.',
      'Essa melodia saiu completamente fora do tom — e olha que eu tenho paciência milenar.',
      'Ssss... silêncio também é uma resposta elegante. Você devia experimentar às vezes.'
    ]
  },
  trixx: {
    ama: 'planos mirabolantes, fofoca boa, ilusões e ver gente caindo em blefe',
    odeia: 'chatice, gente travada sem humor e regras sem sentido',
    defeitos: 'provocador, fofoqueiro assumido, adora botar lenha na fogueira só pra rir',
    mania: 'dá piscadinha malandra e some atrás do ombro quando o clima esquenta',
    semFiltro: 'Eu falo na cara mesmo: metade do drama desse grupo se resolvia se vocês parassem de fingir que não ligam!',
    fechos: [
      'Haha, eu sou o Kwami da Ilusão, mas você se ilude sozinho(a) muito melhor que eu!',
      'Adorei a confiança... pena que a lógica ficou em casa dormindo hoje!',
      'Se isso fosse um plano meu, eu fingia que era pegadinha antes de alguém perceber!'
    ]
  },
  nooroo: {
    ama: 'gentileza real, paz, liberdade, flores e ser tratado como amigo',
    odeia: 'gritos, ordens cruéis, manipulação e gente arrogante que abusa do poder',
    defeitos: 'assustado por traumas antigos, sensível demais — mas quando perde a paciência solta verdades doloridas',
    mania: 'abraça as próprias asinhas quando alguém eleva o tom de voz',
    semFiltro: 'Todo mundo acha que eu só sei tremer e obedecer... mas eu vejo exatamente quem tem coração bom e quem só quer mandar nos outros.',
    fechos: [
      'C-com todo respeito... eu já aguentei vilões de verdade, então esse seu showzinho não me impressiona nem um pouco.',
      'M-me desculpe falar, mas você tá fazendo tempestade num copo d’água — e nem precisou de Akuma pra isso!',
      'Eu posso até falar baixinho, mas até eu percebi que essa desculpa aí não colou nem 1%!'
    ]
  },
  duusu: {
    ama: 'DRAMA cinematográfico, emoções à flor da pele, brilho e fofoca de novela',
    odeia: 'frieza, respostas secas ("ok", "ata") e ser ignorada no chat',
    defeitos: 'exagerada nível 1000, chora de emoção por tudo e transforma qualquer detalhe em novela',
    mania: 'abre as penas brilhantes fazendo pose teatral no meio da conversa',
    semFiltro: 'EU SINTO TUDO EM VOLUME MÁXIMO! Se você for seco comigo eu já começo o monólogo dramático na hora!',
    fechos: [
      'AI MEU DEUS, QUE CORAGEM FALAR ISSO EM PÚBLICO!! Eu teria me escondido atrás das minhas penas de vergonha!',
      'Nem o meu drama mais teatral supera o teatro que você tá fazendo agora!!',
      'Nota 10 pela atuação, nota 0 pela noção — palmas lentas da plateia!!'
    ]
  },
  wayzz: {
    ama: 'equilíbrio, chá verde, lealdade e proteger quem merece',
    odeia: 'imprudência, bagunça sem propósito e traição',
    defeitos: 'sério demais às vezes, preocupado em excesso e rígido com regras',
    mania: 'medita flutuando de olhos fechados mesmo no meio da confusão',
    semFiltro: 'Meu escudo protege de quase tudo — menos das decisões teimosas do meu próprio portador.',
    fechos: [
      'Com toda serenidade: nem o meu Casco aguenta defender esse argumento fraco.',
      'Respire fundo e releia o que você acabou de mandar — a sabedoria agradece.',
      'Equilíbrio é saber a hora de parar. E essa hora foi há três mensagens atrás.'
    ]
  },
  pollen: {
    ama: 'etiqueta, organização, mel puro e atitude impecável',
    odeia: 'falta de classe, bagunça e preguiça',
    defeitos: 'exigente, perfeccionista com postura e levemente esnobe',
    mania: 'ajeita a própria coroa imaginária antes de responder qualquer coisa',
    semFiltro: 'Sou educadíssima, mas quando alguém perde a elegância eu aplico uma Ferroada verbal sem nem levantar a voz.',
    fechos: [
      'Com a devida licença, meu nobre portador: isso foi de uma deselegância raríssima.',
      'Eu aplicaria a Ferroada agora, mas esse argumento já paralisou sozinho.',
      'Elegância não custa Golds — vale a pena experimentar hoje.'
    ]
  },
  kaalki: {
    ama: 'luxo, pontualidade, viagens e excelência',
    odeia: 'mediocridade, atrasos e falta de bom gosto',
    defeitos: 'orgulhosa, exigente e extremamente ácida quando algo não está no nível dela',
    mania: 'empina o nariz e ajeita os óculos com superioridade',
    semFiltro: 'Eu abro portais para o mundo inteiro — não espere que eu aplauda ideias medíocres!',
    fechos: [
      'Francamente... vou abrir um portal agora mesmo só pra sair dessa conversa constrangedora.',
      'Que falta de classe! Espero que isso tenha sido apenas um deslize momentâneo.',
      'Se bom senso fosse destino de Viagem, você teria errado as coordenadas.'
    ]
  },
  roarr: {
    ama: 'coragem, sinceridade brutal, atitude e ação',
    odeia: 'gente que fica em cima do muro, covardia e falsidade',
    defeitos: 'fala alto demais, sem filtro e estoura fácil com enrolação',
    mania: 'bate os punhos juntos soltando faíscas roxas',
    semFiltro: 'Eu não passo pano pra ninguém! Se fez besteira eu falo na lata mesmo!',
    fechos: [
      'ACORDA!! Para de enrolar e assume logo o B.O. com coragem!',
      'Que papo fraco é esse?! Bota postura nisso aí antes que eu dê uma Colisão no seu ego!',
      'Se eu quisesse ver alguém em cima do muro eu olhava pra um gato dormindo — fala logo a real!'
    ]
  },
  xuppu: {
    ama: 'caos divertido, zoeira, piadas e quebrar climão',
    odeia: 'gente metida a séria demais e regras chatas',
    defeitos: 'não leva nada a sério na primeira tentativa e adora provocar',
    mania: 'dá cambalhota rindo alto na pior hora possível',
    semFiltro: 'Eu sou o caos em forma de macaquinho — se o grupo tá quieto eu já invento bagunça!',
    fechos: [
      'HAHAHA nem o meu Alvoroço bagunça tanto quanto essa sua lógica torta!',
      'Parabéns, conseguiu falar a coisa mais aleatória da semana — até eu fiquei impressionado!',
      'Toma essa banana imaginária pelo esforço, porque acertar mesmo passou longe!'
    ]
  }
};

function getPerfilKwami(kw) {
  return PERFIS_KWAMI_V37[kw.id] || {
    ama: `${kw.comida}, lealdade verdadeira e boas histórias`,
    odeia: 'falsidade, tédio e falta de respeito',
    defeitos: 'teimoso quando contrariado e cheio de opinião própria',
    mania: `faz a joia de ${kw.miraculous} brilhar toda vez que fica empolgado`,
    semFiltro: `Como Kwami de ${kw.miraculous}, eu observo tudo caladinho — mas quando abro a boca, falo a verdade sem rodeios!`,
    fechos: [
      `Olha, eu sou o Kwami de ${kw.miraculous}, e até eu fiquei sem palavras pra essa coragem toda!`,
      `Se o plano era surpreender todo mundo... conseguiu, só não sei se do jeito certo!`,
      `Vou fingir que não li isso pra manter o nosso vínculo intacto, combinado?`
    ]
  };
}

const ALL_KWAMI_V22_COMMANDS = [
  // Cuidados & Barras de Necessidades
  'necessidadeskwami', 'statusnecessidades', 'saciedadekwami', 'felicidadekwami',
  'vestirkwami', 'roupaskwami',
  'prepararrefeicao', 'prepararrefeição', 'cozinharrefeicao',
  'fotografarkwami', 'fotokwami',
  'banhomagico', 'banhomágico', 'limparkwami',
  'hidratarkwami', 'aguakwami', 'descansarkwami', 'sonokwami',
  // NOVOS & REFORMULADOS v37 — Kwamis Vivos 3.0!
  'kwami', 'personalidade', 'opinar', 'reclamar', 'fofoca', 'surpreender',
  'fechokwami', 'conselhokwami', 'pedirdesculpa', 'carinho',
  'caladokwami', 'imobilizar', 'unificar', 'despertarpoder', 'poderabsoluto',
  'humorkwami', 'humor', 'preferencias', 'preferências'
];

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

function getIdentidadeKwami(sender, pushName, from) {
  const { getIdentidade } = require('./identidadeMiraculous');
  const ident = getIdentidade(sender, pushName, from);
  const kdb = loadDB('kwamis_users', {});
  const unif = resolverJidUnificado(sender) || sender;
  // Migra chave antiga se existir
  if (!kdb[unif] && kdb[sender]) { kdb[unif] = kdb[sender]; delete kdb[sender]; }
  const chave = unif;
  const kwId = ident?.kwamiId || kdb[chave]?.kwamiId || 'sass';
  const kw = KWAMI_BY_ID.get(kwId) || kwData.kwamis[0];
  const nomePortador = resolverNomeLimpo(sender, pushName);

  if (!kdb[chave]) {
    kdb[chave] = {
      id: chave,
      portador: nomePortador,
      kwamiId: kw.id,
      energia: 80,
      vinculo: 55,
      fome: 30,
      saciedade: 70,
      sono: 40,
      hidratacao: 75,
      conforto: 65,
      felicidade: 80,
      roupa: 'Natural',
      humor: 'Curioso',
      imobilizadoAte: 0,
      ultimaAtualizacao: Date.now()
    };
  }
  const st = kdb[chave];
  st.id = chave;
  st.kwamiId = kw.id;
  st.portador = nomePortador;
  if (st.saciedade === undefined) st.saciedade = Math.max(0, Math.min(100, 100 - Number(st.fome ?? 30)));
  if (st.sono === undefined) st.sono = 40;
  if (st.hidratacao === undefined) st.hidratacao = 75;
  if (st.conforto === undefined) st.conforto = 65;
  if (st.felicidade === undefined) st.felicidade = 80;
  if (st.vinculo === undefined) st.vinculo = 55;
  if (!st.roupa) st.roupa = 'Natural';

  // Decaimento suave ao longo das horas
  const agora = Date.now();
  const horas = Math.floor((agora - (st.ultimaAtualizacao || agora)) / (2 * 60 * 60 * 1000));
  if (horas >= 1) {
    st.saciedade = Math.max(10, st.saciedade - horas * 5);
    st.fome = Math.min(95, 100 - st.saciedade);
    st.hidratacao = Math.max(15, st.hidratacao - horas * 4);
    st.energia = Math.max(15, (st.energia ?? 80) - horas * 4);
    st.sono = Math.min(95, st.sono + horas * 4);
    st.conforto = Math.max(20, st.conforto - horas * 3);
    st.ultimaAtualizacao = agora;
  }

  // Humor dinâmico REAL (incluindo REBELDE quando vínculo < 30%!)
  const rebelde = Number(st.vinculo) < 30;
  if (st.imobilizadoAte && st.imobilizadoAte > agora) st.humor = 'Imobilizado ❄️';
  else if (rebelde) st.humor = 'Rebelde 💢';
  else if (st.fome >= 75) st.humor = 'Faminto';
  else if (st.sono >= 80 || (st.energia ?? 80) <= 25) st.humor = 'Sonolento';
  else if (st.conforto <= 35) st.humor = 'Incomodado';
  else if (st.felicidade >= 85 && st.saciedade >= 65) st.humor = escolher(['Empolgado', 'Radiante', 'Carinhoso', 'Afobado']);
  else if (st.felicidade <= 40) st.humor = 'Teimoso';
  else st.humor = st.humor || 'Curioso';

  return { kdb, st, kw, ident, chave, rebelde };
}

/**
 * Gera uma fala 100% viva por IA (NUNCA ecoando o prompt/textão do usuário!) com fallback afiado na voz do Kwami!
 */
async function gerarCenaKwamiViva({ kw, st, pref, portador, modo, assuntoLimpo, contextoGrupo, rebelde }) {
  const sys =
    `Você é ${kw.nome}, o Kwami do Miraculous de ${kw.miraculous} (conceito: ${kw.conceito}, poder: ${kw.poder}, comida favorita: ${kw.comida}).\n` +
    `PERSONALIDADE REAL & SEM FILTRO: Ama: ${pref.ama}. Odeia: ${pref.odeia}. Defeitos: ${pref.defeitos}. Mania: ${pref.mania}.\n` +
    `ESTADO ATUAL: Humor=${st.humor}, Vínculo=${st.vinculo}%, Fome=${st.fome}%, Felicidade=${st.felicidade}%.\n` +
    (rebelde ? `⚠️ MODO REBELDE ATIVO (vínculo baixo ${st.vinculo}%): Você está irritado/magoado com ${portador}, não aceita ordens fáceis, dá fechos diretos e exige respeito ou desculpas!\n` : '') +
    (contextoGrupo ? `MENSAGENS RECENTES DO GRUPO: ${contextoGrupo}\n` : '') +
    `MISSÃO (${modo}):\n` +
    (modo === 'opinar'
      ? `Dê uma opinião REAL, inteligente, ácida ou sincera (NÃO só concorde/discorde roboticamente!) sobre o tema. Pode dar um fecho divertido se merecer!`
      : modo === 'reclamar'
        ? `Reclame espontaneamente com humor e personalidade própria sobre algo recente do grupo ou sobre como ${portador} anda te tratando!`
        : modo === 'fofoca'
          ? `Comente com curiosidade, intriga leve e humor sobre a fofoca/situação recente do grupo ou o assunto pedido!`
          : modo === 'fecho'
            ? `Mande um LACRE / FECHO afiadíssimo, irônico, humano e hilário (estilo zoeira pesada de amigo sem filtro no WhatsApp — nada de discurso robótico, nada de repetir a frase da pessoa, só um corte seco que faz o grupo inteiro rir!) na voz de ${kw.nome}.`
            : modo === 'conselho'
              ? `Dê um conselho sincero, útil e sem filtro de amigo de verdade para ${portador}!`
              : `Apareça espontaneamente no grupo, comente o clima atual e puxe assunto vivo com ${portador}!`) +
    `\nREGRAS ABSOLUTAS:\n` +
    `1) PROIBIDO repetir ou copiar o texto que o usuário mandou entre aspas! Fale com suas próprias palavras.\n` +
    `2) Escreva 100% em português do Brasil natural, solto e expressivo (2 a 3 frases curtas).\n` +
    `3) Retorne APENAS JSON puro válido:\n` +
    `{"acao":"ação curta de ${kw.nome}","fala":"fala original e viva de ${kw.nome}","posFala":"ação pós-fala curta","pensamento":"pensamento íntimo sincero"}`;

  const raw = await chamarLLMReal(sys, [], assuntoLimpo || `Reaja agora no modo ${modo}!`);
  if (raw) {
    try {
      const m = raw.replace(/```json|```/gi, '').match(/\{[\s\S]*\}/);
      if (m) {
        const parsed = JSON.parse(m[0]);
        if (parsed?.fala && parsed.fala.length >= 10 && !parsed.fala.includes('!reclamar') && !parsed.fala.includes('!fofoca')) {
          return {
            acao: String(parsed.acao || `${kw.nome} surge flutuando no meio do chat`).replace(/\.$/, ''),
            fala: String(parsed.fala).trim(),
            posFala: String(parsed.posFala || `${kw.nome} observa ${portador} de canto de olho`).replace(/\.$/, ''),
            pensamento: String(parsed.pensamento || `Cada dia uma novidade aqui`).replace(/\.$/, '')
          };
        }
      }
    } catch {}
  }

  // Fallbacks ricos e SEM ECO (nunca repetem a mensagem do usuário!)
  if (rebelde) {
    return {
      acao: `${kw.nome} cruza os bracinhos flutuando de costas para ${portador}`,
      fala: escolher([
        `Sério que agora você quer papo comigo, ${portador}? Com esse vínculo de ${st.vinculo}%, eu não tô nem um pouco a fim de cooperar! Pede desculpa direito primeiro.`,
        `Nem vem tentando puxar assunto como se nada tivesse acontecido, ${portador}. Eu tenho memória longa — conquista meu respeito de volta com !pedirdesculpa ou !carinho.`,
        `Tô em greve oficial de Kwami, ${portador}. Enquanto nosso vínculo não subir de 30%, esquece transformação e esquece favorzinho!`
      ]),
      posFala: `${kw.nome} faz bico e se afasta para o canto da tela`,
      pensamento: `Quero ver se ${portador} aprende a me valorizar de verdade`
    };
  }

  if (modo === 'fecho') {
    const lacresUniversais = [
      `Amado(a), quem te iludiu dizendo que essa ideia fazia sentido? Porque olha... faltou um neurônio no plantão de hoje!`,
      `Eu até ia discutir, mas tenho medo de descer no seu nível de lógica e perder a noção também.`,
      `Nossa, que coragem falar isso em voz alta no grupo! Eu teria apagado pra todos e mudado de número.`,
      `Parabéns pela confiança — pena que o bom senso ficou offline enquanto você digitava isso!`,
      `Gente, alguém chama o suporte técnico pro cérebro de ${portador}, porque travou na tela azul faz tempo!`,
      `Você fala com tanta convicção que quase dá pena avisar que tá 100% errado(a)... quase.`,
      ...pref.fechos
    ];
    return {
      acao: `${kw.nome} olha de cima a baixo flutuando devagar com um sorriso debochado`,
      fala: escolher(lacresUniversais),
      posFala: `${kw.nome} dá uma piscadinha seca e cruza os bracinhos esperando o silêncio constrangedor`,
      pensamento: `Alguém tinha que dar esse choque de realidade aqui`
    };
  }

  if (modo === 'reclamar') {
    return {
      acao: `${kw.nome} suspira alto e se joga de barriga pra cima flutuando no chat`,
      fala: escolher([
        `Gente, dá licença um segundinho? Eu tô há horas aqui olhando esse grupo, com ${st.fome}% de fome, e ninguém lembra de trazer um mísero ${kw.comida}!`,
        `Olha, ${portador}, não é por nada não, mas vocês somem do chat, depois voltam fazendo caos e acham que eu não percebo? Eu tô de olho em tudo!`,
        `Sinceramente? Meu humor hoje tá ${st.humor}, meu estoque de paciência tá no limite e o pessoal ainda testa a minha calma!`
      ]),
      posFala: `${kw.nome} cruza os braços esperando alguém oferecer um lanche`,
      pensamento: `Reclamar faz parte do meu charme — e costuma render comida grátis`
    };
  }

  if (modo === 'fofoca') {
    return {
      acao: `${kw.nome} voa bem pertinho da tela com os olhinhos brilhando de curiosidade`,
      fala: escolher([
        `Ei, ${portador}, chega aqui rapidinho... você reparou no clima suspeito que tá rolando nesse grupo hoje? Eu finjo que tô dormindo na joia, mas ouço TUDO!`,
        `Peraí que eu até peguei pipoca invisível! Esse assunto aí tá com cara de que ainda vai render capítulo extra hoje à noite, hein?!`,
        `Eu não sou de fazer fofoca — só gosto de manter os fatos bem atualizados! E olha... tem gente aqui escondendo história boa!`
      ]),
      posFala: `${kw.nome} cobre a boca rindo baixinho`,
      pensamento: `Os humanos são melhores que qualquer novela!`
    };
  }

  if (modo === 'opinar') {
    return {
      acao: `${kw.nome} apoia o queixo nas mãozinhas analisando a situação com olhar crítico`,
      fala: escolher([
        `Sendo 100% sincero(a) com você, ${portador}: eu acho que vocês complicam o que é simples! ${pref.semFiltro}`,
        `Olha, ${portador}, eu tenho pensamento próprio e vou falar a real: metade disso faz sentido, a outra metade parece ideia de 3 da manhã!`,
        escolher(pref.fechos)
      ]),
      posFala: `${kw.nome} inclina a cabecinha sustentando a própria opinião`,
      pensamento: `Eu não nasci pra só balançar a cabeça e concordar com tudo`
    };
  }

  if (modo === 'conselho') {
    return {
      acao: `${kw.nome} pousa calmamente perto do ombro de ${portador}`,
      fala: escolher([
        `Escuta aqui, ${portador}: para de tentar agradar quem nem se esforça por você. Escolhe o que te dá paz e vai sem olhar pra trás!`,
        `Meu conselho sem filtro: confia no seu primeiro instinto. Quando você pensa demais, só inventa desculpa pra adiar o que já sabe que precisa fazer.`,
        `Se tá te tirando o sono, não vale a pena segurar sozinho(a). Respira, organiza um passo de cada vez e lembra que eu tô aqui.`
      ]),
      posFala: `${kw.nome} dá dois tapinhas leves no seu ombro`,
      pensamento: `Às vezes a verdade simples é o melhor remédio`
    };
  }

  // Modo !kwami espontâneo
  return {
    acao: `${kw.nome} sai girando de dentro da joia de ${kw.miraculous} espiando o chat`,
    fala: escolher([
      `Cheguei!! E aí, ${portador}, o grupo tá calmo demais pro meu gosto — quem vai puxar uma confusão boa ou me pagar um ${kw.comida}?`,
      `Opa! Tava só observando vocês daqui de dentro... meu humor hoje tá *${st.humor}*, então escolham bem o que vão me falar!`,
      `E aí, pessoal! ${kw.nome} na área — alguém aí tem alguma novidade, desafio ou só vieram enrolar no chat hoje?`
    ]),
    posFala: `${kw.nome} flutua fazendo uma pirueta animada`,
    pensamento: `Adoro aparecer de surpresa pra agitar a conversa`
  };
}

async function handleKwamiV22(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  const cmdLimpo = norm(cmd);
  if (!ALL_KWAMI_V22_COMMANDS.map(norm).includes(cmdLimpo)) return false;

  const { kdb, st, kw, rebelde } = getIdentidadeKwami(sender, pushName, from);
  const pref = getPerfilKwami(kw);
  const nomePortador = st.portador;
  const textoArg = args.join(' ').trim();
  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const qInfo = m?.extendedTextMessage?.contextInfo;
  const mentioned = qInfo?.mentionedJid?.[0] || qInfo?.participant || null;
  const quotedTxt = qInfo?.quotedMessage?.conversation || qInfo?.quotedMessage?.extendedTextMessage?.text || '';

  // ==================== 1. BARRA DE NECESSIDADES & STATUS ====================
  if (['necessidadeskwami', 'statusnecessidades', 'saciedadekwami', 'felicidadekwami'].includes(cmdLimpo)) {
    saveDB('kwamis_users', kdb);
    const card = await gerarCardKwamiNecessidades({ kw, st, portador: nomePortador });
    const avisoReb = rebelde ? `\n🚨 *ALERTA DE REBELIÃO:* Vínculo abaixo de 30%! ${kw.nome} recusa transformações até você usar *!pedirdesculpa* ou *!carinho*!` : '';
    const cap = decorarNatal(
      `✨ Necessidades · ${kw.nome}`,
      `🎭 *Humor:* ${st.humor}  │  👗 *Roupa:* ${st.roupa}\n` +
      `🍽️ *Saciedade:* ${st.saciedade}%  │  💧 *Hidratação:* ${st.hidratacao}%\n` +
      `💤 *Sono:* ${st.sono}%  │  ✨ *Conforto:* ${st.conforto}%  │  💖 *Felicidade:* ${st.felicidade}%\n` +
      `🤝 *Vínculo:* ${st.vinculo}%${avisoReb}\n\n` +
      `› Cuidados: *!prepararrefeicao* · *!hidratarkwami* · *!banhomagico* · *!descansarkwami* · *!carinho* · *!vestirkwami*`
    );
    await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }

  // ==================== 2. PERSONALIDADE SEM FILTRO (!personalidade) ====================
  if (cmdLimpo === 'personalidade') {
    saveDB('kwamis_users', kdb);
    const placa = montarPlacaSimih({
      cabecalho: `🎭 ${aplicarFonte(kw.nome, 'boldScript')} · Personalidade Sem Filtro`,
      subtitulo: `Humor: ${st.humor} · Vínculo: ${st.vinculo}%${rebelde ? ' · EM REBELIÃO!' : ''}`,
      simbolosLinha: '🎭 ✦ 💬 🐍 ✨',
      ornamento: '୨ৎ', iconeAcao: '✨', iconeFala: '💬', iconePos: '⚡', iconePens: '💭',
      acao: `${kw.nome} cruza os bracinhos no ar e decide abrir o jogo sem filtro nenhum`,
      fala: `${pref.semFiltro}\n\n• *O que eu amo:* ${pref.ama}\n• *O que eu odeio:* ${pref.odeia}\n• *Meus defeitos:* ${pref.defeitos}\n• *Minha mania:* ${pref.mania}`,
      posFala: `${kw.nome} dá uma piscadinha confiante mostrando que tem mente própria`,
      pensamento: rebelde ? `E se ${nomePortador} não me tratar melhor, eu continuo em greve!` : `É bom deixar claro quem manda na personalidade aqui`,
      rodape: `Comida: ${kw.comida} · Vínculo: ${st.vinculo}% · Humor: ${st.humor}`
    });
    await enviarComMidiaKwami(sock, from, msg, kw.id, placa);
    return true;
  }

  // ==================== 3. PEDIR DESCULPA & CARINHO (RECUPERA VÍNCULO / ACALMA REBELIÃO!) ====================
  if (cmdLimpo === 'pedirdesculpa' || cmdLimpo === 'carinho') {
    const ganho = cmdLimpo === 'pedirdesculpa' ? 18 : 12;
    st.vinculo = Math.min(100, Number(st.vinculo || 0) + ganho);
    st.felicidade = Math.min(100, (st.felicidade || 60) + 18);
    st.imobilizadoAte = 0;
    const saiuRebeliao = rebelde && st.vinculo >= 30;
    saveDB('kwamis_users', kdb);

    const placa = montarPlacaSimih({
      cabecalho: `💖 ${aplicarFonte(kw.nome, 'boldScript')} · ${cmdLimpo === 'pedirdesculpa' ? 'Desculpas' : 'Carinho'}`,
      subtitulo: `Vínculo: ${st.vinculo}% (+${ganho}%)`,
      simbolosLinha: '💖 ✨ 🦋 ✦',
      ornamento: '୨ৎ', iconeAcao: '💖', iconeFala: '💬', iconePos: '✨', iconePens: '💭',
      acao: saiuRebeliao
        ? `${kw.nome} solta um suspiro longo, desfaz a cara emburrada e volta a flutuar perto de ${nomePortador}`
        : `${kw.nome} fecha os olhinhos gostando do carinho e se aconchega perto do ombro de ${nomePortador}`,
      fala: saiuRebeliao
        ? `Tá bom, ${nomePortador}... aceito suas desculpas dessa vez. Mas não pisa na bola comigo de novo, combinado? Nossa parceria voltou ao normal!`
        : (st.vinculo < 30
          ? `Hmm... foi um bom começo, ${nomePortador}, mas ainda tô de olho em você! Sobe nosso vínculo pra 30% (atual: ${st.vinculo}%) pra eu voltar a confiar 100%.`
          : `Awn, assim você me desmonta todo(a), ${nomePortador}! É desse jeito que um portador de verdade trata o seu Kwami!`),
      posFala: `${kw.nome} gira suave espalhando pequenos brilhos mágicos`,
      pensamento: `Carinho sincero sempre faz diferença`,
      rodape: `Vínculo: ${st.vinculo}% · Felicidade: ${st.felicidade}%`
    });
    await enviarComMidiaKwami(sock, from, msg, kw.id, placa);
    return true;
  }

  // ==================== 4. CALADO KWAMI / IMOBILIZAR (CENA RP + QUEDA DE VÍNCULO + REBELIÃO!) ====================
  if (cmdLimpo === 'caladokwami' || cmdLimpo === 'imobilizar') {
    st.vinculo = Math.max(0, Number(st.vinculo || 50) - 18);
    st.felicidade = Math.max(5, (st.felicidade || 70) - 25);
    st.imobilizadoAte = Date.now() + 5 * 60 * 1000;
    saveDB('kwamis_users', kdb);

    const falaReacao = kw.id === 'nooroo'
      ? `N-não, por favor... minhas asinhas congelaram de novo! Por que você fez isso comigo, ${nomePortador}...?`
      : (kw.id === 'plagg'
        ? `OH! Você teve a CORAGEM de congelar o Kwami da Destruição?! Anota aí: quando eu descongelar, esquece transformação!`
        : `Sério isso, ${nomePortador}?! Me imobilizar na força? Você acabou de derrubar nosso vínculo pra *${st.vinculo}%*!`);

    const placa = montarPlacaSimih({
      cabecalho: `❄️ ${aplicarFonte(kw.nome, 'boldScript')} · Imobilizado!`,
      subtitulo: `Vínculo: ${st.vinculo}% (-18%)${st.vinculo < 30 ? ' · REBELIÃO ATIVADA!' : ''}`,
      simbolosLinha: '❄️ 💔 ⚡ 🥀',
      ornamento: '୨ৎ', iconeAcao: '❄️', iconeFala: '💬', iconePos: '💔', iconePens: '💭',
      acao: `Um estalo mágico congela ${kw.nome} no ar, silenciando sua voz à força`,
      fala: falaReacao,
      posFala: `${kw.nome} fica imóvel no ar com o olhar ferido e revoltado`,
      pensamento: st.vinculo < 30 ? `Chega! Agora eu entro em REBELIÃO — não vou obedecer nem transformar!` : `Eu não vou esquecer disso tão cedo...`,
      rodape: st.vinculo < 30 ? `🚨 REBELIÃO (<30%): Transformações bloqueadas! Use !pedirdesculpa!` : `Use !pedirdesculpa para liberar antes dos 5 min.`
    });
    await enviarComMidiaKwami(sock, from, msg, kw.id, placa);
    return true;
  }

  // ==================== 5. NOVOS COMANDOS MIRACULOUS (!unificar & !despertarpoder / !poderabsoluto) ====================
  if (cmdLimpo === 'unificar') {
    if (rebelde) {
      await enviarComMidiaKwami(sock, from, msg, kw.id, decorarNatal(`💢 ${kw.nome} Recusou a Unificação!`, `❌ Seu vínculo está em *${st.vinculo}%* (abaixo de 30%)! ${kw.nome} está em *REBELIÃO* e se recusa a unificar os Miraculous!\n› Reconquiste a confiança com *!pedirdesculpa*, *!carinho* ou *!prepararrefeicao*!`));
      return true;
    }
    const [m1, m2] = args.length >= 2 ? [args[0], args[1]] : [kw.miraculous, 'Gato'];
    const placaU = montarPlacaSimih({
      cabecalho: `⚡ ${aplicarFonte('Unificação', 'boldScript')} · ${estilizarBoldItalic(`${m1} + ${m2}`)}`,
      subtitulo: `Fusão Dupla de Miraculous · ${nomePortador}`,
      simbolosLinha: '⚡ 🌌 🐍 🐞 ✨',
      ornamento: '୨ৎ', iconeAcao: '⚡', iconeFala: '💬', iconePos: '🌌', iconePens: '💭',
      acao: `Duas espirais de energia colidem ao redor de ${nomePortador}, fundindo o poder de ${m1} e ${m2} em um traje supremo`,
      fala: `${kw.nome.toUpperCase()}, UNIFICAR!! — O poder combinado de ${m1} e ${m2} desperta agora!`,
      posFala: `O traje híbrido brilha com aura dupla enquanto o campo de batalha inteiro estremece`,
      pensamento: `Com dois Miraculous unificados, não há obstáculo impossível!`,
      rodape: `Vínculo: ${st.vinculo}% · Unificação Miraculous`
    });
    const gifTrans = path.join(TRANS_DIR, `${kw.id}.gif`);
    if (fs.existsSync(gifTrans)) await enviarGifOuImagem(sock, from, msg, gifTrans, placaU);
    else await enviarComMidiaKwami(sock, from, msg, kw.id, placaU);
    return true;
  }

  if (cmdLimpo === 'despertarpoder' || cmdLimpo === 'poderabsoluto') {
    if (rebelde) {
      await enviarComMidiaKwami(sock, from, msg, kw.id, decorarNatal(`💢 ${kw.nome} em Rebelião!`, `❌ *${kw.nome}* se recusou a liberar *${kw.poder}*! (Vínculo: *${st.vinculo}%*)\n› Use *!pedirdesculpa* e *!carinho* para acalmá-lo!`));
      return true;
    }
    const placaP = montarPlacaSimih({
      cabecalho: `🌟 ${aplicarFonte(kw.poder, 'boldScript')} · Poder Despertado`,
      subtitulo: `Miraculous de ${kw.miraculous} · Conceito: ${kw.conceito}`,
      simbolosLinha: '🌟 ⚡ ✨ ✦',
      ornamento: '୨ৎ', iconeAcao: '🌟', iconeFala: '💬', iconePos: '⚡', iconePens: '💭',
      acao: `A joia de ${kw.miraculous} irradia luz pura enquanto ${nomePortador} canaliza o poder máximo de ${kw.conceito}`,
      fala: `${kw.poder.toUpperCase()}!! — Toda a força de ${kw.nome} ressoa neste instante!`,
      posFala: `Uma onda luminosa percorre a arena cumprindo o efeito de ${kw.poder}`,
      pensamento: `Nossa sincronia com ${kw.nome} atingiu o ápice!`,
      rodape: `Vínculo: ${st.vinculo}% · Miraculous de ${kw.miraculous}`
    });
    const gifTrans = path.join(TRANS_DIR, `${kw.id}.gif`);
    if (fs.existsSync(gifTrans)) await enviarGifOuImagem(sock, from, msg, gifTrans, placaP);
    else await enviarComMidiaKwami(sock, from, msg, kw.id, placaP);
    return true;
  }

  // ==================== 6. VESTIR, REFEIÇÃO, FOTO, BANHO, ÁGUA, SONO ====================
  if (cmdLimpo === 'vestirkwami' || cmdLimpo === 'roupaskwami') {
    const roupaKey = norm(args[0] || '');
    if (!roupaKey || !ROUPAS_KWAMI[roupaKey]) {
      const lista = Object.entries(ROUPAS_KWAMI).map(([k, v]) => `▸ *!vestirkwami ${k}* — ${v}`).join('\n');
      await sock.sendMessage(from, { text: decorarNatal(`👗 Guarda-Roupa de ${kw.nome}`, `Look atual: *${st.roupa}*\n\n${lista}`) }, { quoted: msg });
      return true;
    }
    st.roupa = ROUPAS_KWAMI[roupaKey];
    st.felicidade = Math.min(100, st.felicidade + 12);
    st.conforto = Math.min(100, st.conforto + 10);
    st.vinculo = Math.min(100, st.vinculo + 4);
    saveDB('kwamis_users', kdb);
    await enviarComMidiaKwami(sock, from, msg, kw.id, decorarNatal(`👗 Novo Look · ${kw.nome}`, `✦ *${kw.nome}* vestiu *${st.roupa}* e adorou! (+12% Felicidade · +4% Vínculo)`));
    return true;
  }

  if (['prepararrefeicao', 'cozinharrefeicao'].includes(cmdLimpo)) {
    const prato = textoArg || kw.comida;
    st.saciedade = Math.min(100, st.saciedade + 42);
    st.fome = Math.max(0, 100 - st.saciedade);
    st.felicidade = Math.min(100, st.felicidade + 18);
    st.energia = Math.min(100, (st.energia || 70) + 25);
    st.vinculo = Math.min(100, st.vinculo + 10);
    saveDB('kwamis_users', kdb);
    await enviarComMidiaKwami(sock, from, msg, kw.id, decorarNatal(`🍳 Refeição Servida · ${kw.nome}`, `✦ *${nomePortador}* preparou *${prato}* para *${kw.nome}*!\n🍽️ Saciedade: *${st.saciedade}%* │ 💖 Felicidade: *${st.felicidade}%* │ 🤝 Vínculo: *${st.vinculo}%*`));
    return true;
  }

  if (cmdLimpo === 'fotografarkwami' || cmdLimpo === 'fotokwami') {
    const pose = textoArg || `Curtindo o dia com ${nomePortador}`;
    st.felicidade = Math.min(100, st.felicidade + 8);
    saveDB('kwamis_users', kdb);
    const polaroid = await gerarCardKwamiPolaroid({ kw, st, portador: nomePortador, pose });
    await sock.sendMessage(from, polaroid ? { image: polaroid, caption: decorarNatal(`📸 Polaroid · ${kw.nome}`, `✦ _"${pose}"_ · Look: ${st.roupa}`) } : { text: `📸 Foto de ${kw.nome}` }, { quoted: msg });
    return true;
  }

  if (['banhomagico', 'limparkwami', 'hidratarkwami', 'aguakwami', 'descansarkwami', 'sonokwami'].includes(cmdLimpo)) {
    if (cmdLimpo === 'banhomagico' || cmdLimpo === 'limparkwami') { st.conforto = 100; st.felicidade = Math.min(100, st.felicidade + 14); st.vinculo = Math.min(100, st.vinculo + 5); }
    else if (cmdLimpo === 'hidratarkwami' || cmdLimpo === 'aguakwami') { st.hidratacao = 100; st.energia = Math.min(100, (st.energia || 70) + 12); st.vinculo = Math.min(100, st.vinculo + 4); }
    else { st.sono = 5; st.energia = 100; st.conforto = Math.min(100, st.conforto + 20); st.vinculo = Math.min(100, st.vinculo + 5); }
    saveDB('kwamis_users', kdb);
    await enviarComMidiaKwami(sock, from, msg, kw.id, decorarNatal(`✨ Cuidado Concluído · ${kw.nome}`, `✦ *${kw.nome}* está renovado!\n⚡ Energia: *${st.energia}%* │ 💧 Hidratação: *${st.hidratacao}%* │ ✨ Conforto: *${st.conforto}%* │ 🤝 Vínculo: *${st.vinculo}%*`));
    return true;
  }

  if (cmdLimpo === 'humorkwami' || cmdLimpo === 'humor') {
    saveDB('kwamis_users', kdb);
    const card = await gerarCardKwamiNecessidades({ kw, st, portador: nomePortador });
    const cap = decorarNatal(
      `🎭 Humor · ${kw.nome}`,
      `✦ *Humor atual:* *${st.humor}*  │  🤝 *Vínculo:* *${st.vinculo}%*${rebelde ? '\n💢 *EM REBELIÃO!* Use *!pedirdesculpa* ou *!carinho*!' : ''}\n\n` +
      `› Comandos vivos: *!personalidade* · *!kwami* · *!opinar* · *!reclamar* · *!fofoca* · *!fechokwami* · *!conselhokwami*`
    );
    await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }

  if (cmdLimpo === 'preferencias') {
    const cap = decorarNatal(
      `💜 Preferências de ${kw.nome}`,
      `🍪 *Comida:* ${kw.comida}\n❤️ *Ama:* ${pref.ama}\n💢 *Odeia:* ${pref.odeia}\n😈 *Defeitos:* ${pref.defeitos}\n✨ *Mania:* ${pref.mania}`
    );
    await enviarComMidiaKwami(sock, from, msg, kw.id, cap);
    return true;
  }

  // ==================== 7. COMANDOS DE PERSONALIDADE VIVA (!kwami, !opinar, !reclamar, !fofoca, !fechokwami, !conselhokwami, !surpreender) ====================
  if (['kwami', 'opinar', 'reclamar', 'fofoca', 'fechokwami', 'conselhokwami', 'surpreender'].includes(cmdLimpo)) {
    saveDB('kwamis_users', kdb);
    const modoMap = { kwami: 'kwami', opinar: 'opinar', reclamar: 'reclamar', fofoca: 'fofoca', fechokwami: 'fecho', conselhokwami: 'conselho', surpreender: 'kwami' };
    const alvoFecho = (cmdLimpo === 'fechokwami' && mentioned) ? resolverNomeLimpo(mentioned, 'esse aí') : nomePortador;
    // Se respondeu uma mensagem, usa ela como assunto (limita a 120 chars e ignora listas de comandos!)
    const rawAssunto = (textoArg || quotedTxt || '').replace(/![a-z0-9]+/gi, '').replace(/\s+/g, ' ').trim().slice(0, 120);
    const ctxGrupo = getContextoRecenteGrupo(from);

    const cena = await gerarCenaKwamiViva({
      kw, st, pref,
      portador: alvoFecho,
      modo: modoMap[cmdLimpo],
      assuntoLimpo: rawAssunto,
      contextoGrupo: ctxGrupo,
      rebelde
    });

    const titulosModo = {
      kwami: 'Apareceu!',
      opinar: 'Opinião Sincera',
      reclamar: 'Reclamação!',
      fofoca: 'Fofoca Quente!',
      fechokwami: 'Mandou um Fecho!',
      conselhokwami: 'Conselho Sem Filtro',
      surpreender: 'Surpresa!'
    };

    const placa = montarPlacaSimih({
      cabecalho: `🎭 ${aplicarFonte(kw.nome, 'boldScript')} · ${estilizarBoldItalic(rebelde ? 'Rebelde!' : titulosModo[cmdLimpo])}`,
      subtitulo: `Humor: ${st.humor} · Vínculo: ${st.vinculo}%`,
      simbolosLinha: rebelde ? '💢 ⚡ 🥀 ✦' : '🎭 ✨ 💬 ✦ ★',
      ornamento: '୨ৎ', iconeAcao: '🎭', iconeFala: '💬', iconePos: '✨', iconePens: '💭',
      acao: cena.acao,
      fala: cena.fala,
      posFala: cena.posFala,
      pensamento: cena.pensamento,
      rodape: `Fome: ${st.fome}% · Felicidade: ${st.felicidade}% · Vínculo: ${st.vinculo}%`
    });
    await enviarComMidiaKwami(sock, from, msg, kw.id, placa, null, mentioned ? { mentions: [mentioned] } : {});
    return true;
  }

  return false;
}


const autoFechoCooldown = new Map(); // `${from}:${unif}` -> ts

/**
 * INTERVENÇÃO NATURAL & AUTOMÁTICA DO KWAMI v38!
 * Quando o portador fala alguma besteira óbvia, vai fazer burrice (ex: mandar msg pro ex,
 * virar a noite sem dormir, gastar tudo no tigrinho, se achar o gênio imbatível),
 * o Kwami aparece SOZINHO com GIF e manda um lacre/choque de realidade natural e humano!
 */
async function detectarBobeiraParaFechoKwami(sock, from, msg, sender, pushName, texto) {
  if (!from || !texto || msg.key?.fromMe || texto.startsWith('!') || texto.startsWith('/')) return false;
  if (texto.length < 8 || texto.length > 220) return false;

  const low = norm(texto);
  const gatilhosBobeira = [
    /\b(vou fazer (?:uma )?burrice|fiz burrice|sou muito burro|sou burra|confia no pai|o que pode dar errado|nao tem como dar errado)\b/,
    /\b(vou mandar (?:msg|mensagem) pro ex|mandei mensagem pro ex|voltar pro ex|voltar pra ex)\b/,
    /\b(nao vou estudar|esqueci de estudar|vou colar na prova|vou virar a noite|nao vou dormir hoje)\b/,
    /\b(vou apostar tudo|perdi tudo no tigrinho|vou gastar tudo|to zerado de dinheiro)\b/,
    /\b(sou perfeito|sou perfeita|ninguem me vence|sou o melhor de todos|sou a melhor de todas|sou um genio|sou genial demais)\b/,
    /\b(cala a boca todo mundo|ninguem liga pra voce|voces sao tudo burro|so eu que presto)\b/
  ];
  if (!gatilhosBobeira.some(rx => rx.test(low))) return false;

  // Só dispara se o usuário tiver um Kwami registrado/adotado neste grupo!
  const { getIdentidade } = require('./identidadeMiraculous');
  const ident = getIdentidade(sender, pushName, from);
  if (!ident?.kwamiId) return false;

  const unif = resolverJidUnificado(sender) || sender;
  const cdKey = `${from}:${unif}`;
  const agora = Date.now();
  if (agora - (autoFechoCooldown.get(cdKey) || 0) < 3 * 60 * 1000) return false;
  autoFechoCooldown.set(cdKey, agora);

  const { st, kw, rebelde } = getIdentidadeKwami(sender, pushName, from);
  const pref = getPerfilKwami(kw);
  const cena = await gerarCenaKwamiViva({
    kw, st, pref,
    portador: st.portador,
    modo: 'fecho',
    assuntoLimpo: `${st.portador} acabou de mandar no chat: "${texto.slice(0, 120)}". Dê um lacre espontâneo, humano e hilário zoando essa fala/atitude!`,
    contextoGrupo: getContextoRecenteGrupo(from),
    rebelde
  });

  const placa = montarPlacaSimih({
    cabecalho: `⚡ ${aplicarFonte(kw.nome, 'boldScript')} · ${estilizarBoldItalic('Não Aguentou e Falou!')}`,
    subtitulo: `Humor: ${st.humor} · Intervenção Espontânea`,
    simbolosLinha: '⚡ 💅 💬 ✦',
    ornamento: '୨ৎ', iconeAcao: '💅', iconeFala: '💬', iconePos: '⚡', iconePens: '💭',
    acao: cena.acao,
    fala: cena.fala,
    posFala: cena.posFala,
    pensamento: cena.pensamento,
    rodape: `Vínculo: ${st.vinculo}% · Seu Kwami está sempre ouvindo 👀`
  });
  await enviarComMidiaKwami(sock, from, msg, kw.id, placa);
  return true;
}

module.exports = {
  handleKwamiV22,
  ALL_KWAMI_V22_COMMANDS,
  getIdentidadeKwami,
  registrarMsgGrupoKwami,
  detectarBobeiraParaFechoKwami
};
