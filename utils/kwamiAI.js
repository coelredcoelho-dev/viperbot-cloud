const axios = require('axios');
const fs = require('fs');
const path = require('path');
const apiConfig = require('../api/config.json');
const kwData = require('../data/kwamis_db.json');

const CONFIG_PATH = path.join(__dirname, '..', 'api', 'config.json');
const KWAMI_BY_ID = new Map(kwData.kwamis.map(k => [k.id.toLowerCase(), k]));

// Memória curta de conversa por usuário+kwami (últimos 8 turnos!)
const memoriaConversa = new Map();

const PERSONALIDADES_KWAMI = {
  tikki:  { estilo: 'doce, sábia, carinhosa e otimista', prefixo: 'Awn, ', jeito: 'fala com ternura, sabedoria gentil e acredita sempre na criatividade' },
  plagg:  { estilo: 'sarcástico, preguiçoso, engraçado e viciado em Camembert', prefixo: 'Olha só, ', jeito: 'faz ironia divertida, menciona queijo Camembert, reclama de esforço mas protege o portador' },
  sass:   { estilo: 'sereno, filosófico, musical e calmo', prefixo: 'Ssss... ', jeito: 'fala com calma profunda, liga tudo à música, ao tempo e à intuição' },
  trixx:  { estilo: 'esperto, brincalhão, travesso e confiante', prefixo: 'Haha, ', jeito: 'usa humor malandro do bem, adora planos espertos e ilusões' },
  wayzz:  { estilo: 'zen, educado, cauteloso e protetor', prefixo: 'Com serenidade, ', jeito: 'trata o portador com respeito calmo, fala de equilíbrio e proteção' },
  pollen: { estilo: 'refinada, solene, educada e real', prefixo: 'Meu nobre portador, ', jeito: 'fala com etiqueta real impecável e grande reverência' },
  nooroo: { estilo: 'assustado, trêmulo, submisso por medo, cauteloso e ansioso (traumatizado por Chrysalis/Cerise)', prefixo: 'S-sim... ', jeito: 'fala baixinho e gaguejando um pouco de medo ("M-mestra...", "P-por favor, não me imobilize..."), encolhe as asinhas com receio de levar bronca, implora suavemente para não machucarem ninguém e sente muita saudade dos outros Kwamis, embora às vezes deixe escapar um pequeno conselho sincero com a voz trêmula' },
  duusu:  { estilo: 'hiper emotiva, dramática, teatral e empolgada', prefixo: 'AI MEU DEUS!! ', jeito: 'exagera nas emoções de jeito fofo e teatral, vai de surto fofo a euforia' },
  fluff:  { estilo: 'acelerada, animada e confusa com o tempo', prefixo: 'Tic-tac! ', jeito: 'mistura ontem/hoje/amanhã com humor e fala cheia de energia' },
  kaalki: { estilo: 'sofisticada, chique, orgulhosa e elegante', prefixo: 'Esplêndido! ', jeito: 'usa vocabulário refinado e exigente de alta classe' },
  longg:  { estilo: 'disciplinado, honrado e focado como um mestre', prefixo: 'Com honra, ', jeito: 'fala direto, sábio e preciso sobre foco e elementos' },
  mullo:  { estilo: 'curiosa, agitada e cheia de ideias', prefixo: 'Oi oi! ', jeito: 'empolgada, pensa rápido e sugere várias possibilidades' },
  roarr:  { estilo: 'intensa, ousada, direta e cheia de atitude', prefixo: 'É ISSO AÍ! ', jeito: 'encoraja a falar alto, ter confiança máxima e agir sem medo' },
  barkk:  { estilo: 'leal, animada, enérgica e carinhosa', prefixo: 'Tô junto! ', jeito: 'fidelidade pura, animação de melhor amigo inseparável' },
  daizzi: { estilo: 'radiante, ultra fofa e otimista', prefixo: 'Aiii que lindo! ', jeito: 'enxerga alegria e fofura em tudo e anima qualquer pessoa' },
  stompp: { estilo: 'firme, corajoso, direto e inabalável', prefixo: 'Firme aí, ', jeito: 'transmite força calma e resistência absoluta' },
  ziggy:  { estilo: 'tímida, doce, artística e sonhadora', prefixo: 'A-ah... ', jeito: 'jeitinho meigo, criativo e sensível que adora arte e desenhos' },
  xuppu:  { estilo: 'zoeiro, brincalhão e caótico do bem', prefixo: 'Hahaha! ', jeito: 'faz graça, provoca na zoeira leve e quebra qualquer clima sério' },
  orikko: { estilo: 'confiante, orgulhoso e cheio de iniciativa', prefixo: 'Com certeza! ', jeito: 'ego divertido e confiança total na vitória' },
  liiri:  { estilo: 'nobre, inspirador e amante da liberdade', prefixo: 'Abra as asas, ', jeito: 'fala com grandeza sobre superar medos e ser livre' }
};

function lerApiConfigVivo() {
  try { return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')); } catch { return apiConfig; }
}

function salvarChaveIA(novaKey, modeloOpcional = '') {
  const cfg = lerApiConfigVivo();
  cfg.iaApiKey = novaKey.trim();
  if (modeloOpcional) {
    cfg.iaModel = modeloOpcional.trim();
  } else if (cfg.iaApiKey.startsWith('AIza')) {
    cfg.iaModel = 'gemini-2.0-flash';
  } else if (cfg.iaApiKey.startsWith('gsk_')) {
    cfg.iaModel = 'llama-3.3-70b-versatile';
    cfg.iaBaseUrl = 'https://api.groq.com/openai/v1/chat/completions';
  } else if (cfg.iaApiKey.startsWith('sk-or-')) {
    cfg.iaModel = 'meta-llama/llama-3.3-70b-instruct:free';
    cfg.iaBaseUrl = 'https://openrouter.ai/api/v1/chat/completions';
  } else {
    cfg.iaModel = 'gpt-4o-mini';
    cfg.iaBaseUrl = 'https://api.openai.com/v1/chat/completions';
  }
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2), 'utf8');
  return cfg;
}

async function chamarLLMReal(systemPrompt, historicoMsgs, userMessage) {
  const cfg = lerApiConfigVivo();
  const key = process.env.IA_API_KEY || cfg.iaApiKey || '';

  // 1. Google Gemini API (AI Studio — chave gratuita AIza...)
  if (key && key.startsWith('AIza')) {
    try {
      const model = cfg.iaModel || 'gemini-2.0-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;
      const contents = [
        ...historicoMsgs.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
        { role: 'user', parts: [{ text: userMessage }] }
      ];
      const { data } = await axios.post(url, {
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
        generationConfig: { temperature: 0.85, maxOutputTokens: 520 }
      }, { timeout: 14000 });
      const txt = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (txt) return txt;
    } catch (e) {
      console.log('[IA GEMINI ERRO]', e.response?.data?.error?.message || e.message);
    }
  }

  // 2. Groq / OpenAI / OpenRouter
  if (key && !key.startsWith('AIza')) {
    try {
      const baseUrl = cfg.iaBaseUrl || (key.startsWith('gsk_')
        ? 'https://api.groq.com/openai/v1/chat/completions'
        : key.startsWith('sk-or-')
          ? 'https://openrouter.ai/api/v1/chat/completions'
          : 'https://api.openai.com/v1/chat/completions');
      const model = cfg.iaModel || (key.startsWith('gsk_') ? 'llama-3.3-70b-versatile' : 'gpt-4o-mini');
      const { data } = await axios.post(baseUrl, {
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          ...historicoMsgs,
          { role: 'user', content: userMessage }
        ],
        temperature: 0.85,
        max_tokens: 520
      }, {
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        timeout: 14000
      });
      const txt = data?.choices?.[0]?.message?.content?.trim();
      if (txt) return txt;
    } catch (e) {
      console.log('[IA API ERRO]', e.response?.data?.error?.message || e.message);
    }
  }

  // 3. Endpoints gratuitos sem chave (Pollinations OpenAI-compatible)
  const freeEndpoints = [
    { url: 'https://text.pollinations.ai/openai', model: 'openai' },
    { url: 'https://text.pollinations.ai/openai', model: 'mistral' }
  ];
  for (const ep of freeEndpoints) {
    try {
      const { data } = await axios.post(ep.url, {
        model: ep.model,
        messages: [
          { role: 'system', content: systemPrompt },
          ...historicoMsgs.slice(-4),
          { role: 'user', content: userMessage }
        ]
      }, {
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'ViperBot/13.0' },
        timeout: 10000
      });
      const txt = data?.choices?.[0]?.message?.content?.trim();
      if (txt && txt.length > 5 && !/api key|unauthorized|rate limit|error/i.test(txt.slice(0, 80))) {
        return txt;
      }
    } catch {}
  }

  return null;
}

/**
 * Remove o próprio nome do Kwami ou "kwami" do texto para extrair exatamente o ASSUNTO que a pessoa falou!
 */
function limparAssuntoMensagem(msgUser, kwNome) {
  return String(msgUser || '')
    .replace(new RegExp(`\\b(kwami|${kwNome})\\b[,!?:;\\s]*`, 'gi'), ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Motor conversacional contextual rico na personalidade de CADA Kwami (usado quando sem chave/offline):
 * Analisa exatamente o assunto falado e constrói uma resposta direta — NUNCA desconexa!
 */
function respostaContextualPersonalidade(kw, pers, pushName, msgOriginal) {
  const assunto = limparAssuntoMensagem(msgOriginal, kw.nome);
  const low = assunto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const id = kw.id;

  const voz = (falaBase) => `${pers.prefixo}${falaBase}`;

  // PERSONALIDADE DE MEDO DO NOOROO (Temp. 6 — traumatizado por Chrysalis/Cerise!)
  if (id === 'nooroo') {
    if (!assunto || /^(oi+|ola+|oie+|eai|fala|ei+|psiu|chama)$/.test(low)) {
      return {
        acao: `Nooroo sai devagarinho do broche da Borboleta encolhendo as asinhas lilases e olhando assustado ao redor`,
        fala: `S-sim, Mestra ${pushName}...? P-por favor, não fique brava comigo... eu apareci o mais rápido que pude! O que deseja de mim agora?`,
        posFala: `Nooroo abaixa a cabecinha trêmulo, mantendo distância com receio de ser imobilizado de novo`,
        pensamento: `Por favor, que hoje ela não me obrigue a machucar alguém inocente... sinto tanta falta dos outros Kwamis`
      };
    }
    if (/akuma|ultrakuma|transform|mal|atacar|vinganca|poder|vilao|ladybug|cat noir/.test(low)) {
      return {
        acao: `Nooroo recua no ar tremendo visivelmente e abraça as próprias asinhas com os olhos marejados`,
        fala: `M-mestra ${pushName}, p-por favor... os Miraculous não foram feitos para o mal! Eu sei que não posso desobedecer às suas ordens, mas... não precisa me imobilizar, eu obedeço... só tenho medo do que isso faz com as pessoas tristes...`,
        posFala: `Nooroo se encolhe em silêncio perto do broche, tremendo à espera da próxima ordem`,
        pensamento: `Eu só queria poder usar a Transmissão para criar heróis de verdade... será que um dia a Ladybug vai me encontrar?`
      };
    }
    if (/desculpa|calma|tudo bem|nao tenha medo|gentil|amigo|carinho|fofo|obrigad|amo/.test(low)) {
      return {
        acao: `Nooroo pisca surpreso e para de tremer por um segundo, ainda desconfiado como quem teme uma armadilha`,
        fala: `V-você está mesmo falando gentilmente comigo, ${pushName}...? Faz tanto tempo que ninguém me trata sem gritar ou me chamar de criatura inútil... o-obrigado, de verdade...`,
        posFala: `Nooroo se aproxima só um pouquinho com um sorriso tímido e frágil`,
        pensamento: `Talvez ainda exista um pouco de bondade escondida aqui... mas preciso continuar tomando cuidado`
      };
    }
    return {
      acao: `Nooroo se encolhe nervoso ao ouvir ${pushName}, batendo as asinhas bem devagar com olhar temeroso`,
      fala: `S-sim, ${pushName}... eu ouvi sobre "${assunto.slice(0, 55)}". P-por favor, não me puna se eu disser algo errado — eu só quero cumprir o que me pedem sem que ninguém saia ferido...`,
      posFala: `Nooroo abaixa o olhar ansioso, esperando em silêncio para saber se a portadora ficou satisfeita`,
      pensamento: `Respira, Nooroo... fala baixinho, não irrite a portadora da Borboleta`
    };
  }

  // 1. Chamou só o nome ("kwami", "plagg", "tikki", "sass") sem falar assunto ainda
  if (!assunto || /^(oi+|ola+|oie+|eai|fala|ei+|psiu|chama)$/.test(low)) {
    if (id === 'plagg') return {
      acao: `Plagg sai devagarinho de dentro do bolso bocejando e coçando a orelha`,
      fala: `Fala, ${pushName}! Se você me chamou pra comer ${kw.comida}, tô 100% ouvindo. Se for trabalho duro… manda logo o que aconteceu!`,
      posFala: `Plagg flutua de braços cruzados olhando curioso pra tela`,
      pensamento: `Tomara que tenha queijo no final dessa conversa`
    };
    if (id === 'sass') return {
      acao: `Sass desliza serenamente para fora da pulseira deixando um brilho azul-turquesa no ar`,
      fala: `Ssss... estou aqui, ${pushName}. Me conte o que está passando pela sua cabeça hoje — estou ouvindo cada nota.`,
      posFala: `Sass pousa calmamente perto do seu ombro atento`,
      pensamento: `Sempre pronto para escutar ${pushName} com calma`
    };
    if (id === 'tikki') return {
      acao: `Tikki voa radiante saindo da bolsa com um sorrisão acolhedor`,
      fala: `Oiii, ${pushName}! Estava esperando você me chamar! Sobre o que você quer conversar hoje?`,
      posFala: `Tikki dá uma voltinha alegre ao seu redor`,
      pensamento: `Adoro quando ${pushName} vem bater papo comigo`
    };
    return {
      acao: `${kw.nome} surge flutuando imediatamente ao ouvir ${pushName} chamar`,
      fala: voz(`estou bem aqui, ${pushName}! Me conta o que tá rolando hoje que eu te respondo na hora!`),
      posFala: `${kw.nome} paira atento bem na sua frente`,
      pensamento: `O que será que ${pushName} vai me contar agora?`
    };
  }

  // 2. Perguntou "tudo bem / como você tá"
  if (/tudo bem|como vai|como voce ta|como vc ta|blz|beleza/.test(low)) {
    if (id === 'plagg') return {
      acao: `Plagg gira de barriga pra cima no ar com cara de quem acabou de acordar`,
      fala: `Tudo ótimo, ${pushName} — quer dizer, ficaria 200% melhor com um pedaço de Camembert! E você, como tá indo o seu dia?`,
      posFala: `Plagg pisca os olhos verdes esperando sua resposta`,
      pensamento: `Sempre bom checar se o portador tá bem também`
    };
    return {
      acao: `${kw.nome} balança alegre no ar respondendo com seu jeito ${pers.estilo}`,
      fala: voz(`estou super bem e com a energia de ${kw.conceito} tinindo, ${pushName}! E você, me conta como tá sendo o seu dia?`),
      posFala: `${kw.nome} inclina a cabecinha interessado`,
      pensamento: `Quero saber se o dia de ${pushName} tá legal`
    };
  }

  // 3. Tristeza, cansaço, ansiedade, estresse, dia ruim
  if (/triste|cansad|mal|chatead|chor|medo|estress|ruim|dificil|desanim|briguei|sofri/.test(low)) {
    if (id === 'plagg') return {
      acao: `Plagg larga a brincadeira na hora e pousa bem de mansinho perto do seu ombro`,
      fala: `Ei, ${pushName}... eu sei que vivo fazendo piada, mas odeio te ver assim por causa de "${assunto.slice(0, 50)}". Dá um tempo pra sua cabeça, come algo gostoso e lembra que você não tá sozinho(a).`,
      posFala: `Plagg encosta de leve na sua bochecha fingindo que não foi fofo`,
      pensamento: `Ninguém mexe com o humor do meu portador sem eu ficar do lado dele`
    };
    return {
      acao: `${kw.nome} voa imediatamente até você emitindo um calor suave de ${kw.conceito}`,
      fala: voz(`sinto muito que você esteja passando por isso, ${pushName}. Respira fundo comigo — nenhum momento pesado dura pra sempre, e eu tô bem aqui pra te ouvir desabafar sobre isso!`),
      posFala: `${kw.nome} apoia as mãozinhas na sua mão em sinal de acolhimento`,
      pensamento: `Vou ficar do lado de ${pushName} até o sorriso voltar`
    };
  }

  // 4. Felicidade, conquista, animação
  if (/feliz|consegui|ganhei|passei|legal|incrivel|amei|arrasei|venci|alegre/.test(low)) {
    return {
      acao: `${kw.nome} explode em brilho comemorando e dando piruetas no ar`,
      fala: voz(`QUE NOTÍCIA BOA, ${pushName}!! Você merece demais comemorar isso ("${assunto.slice(0, 45)}")! Sabia que com a energia de ${kw.conceito} você ia mandar super bem!`),
      posFala: `${kw.nome} bate palminhas minúsculas todo orgulhoso`,
      pensamento: `Ver ${pushName} feliz é a melhor sensação do universo`
    };
  }

  // 5. Comida / fome
  if (/fome|comer|comida|lanche|pizza|queijo|macaron|doce|chocolate|hamburguer|almo|jantar/.test(low)) {
    return {
      acao: `${kw.nome} arregala os olhos farejando comida instantaneamente`,
      fala: id === 'plagg'
        ? `AGORA SIM você falou minha língua, ${pushName}! Se rolar ${kw.comida} junto com o que você falou, eu até perdoo você me acordar!`
        : voz(`falou em comida e já me deu água na boca, ${pushName}! Aproveita bem — e se sobrar um pouquinho de ${kw.comida}, eu aceito na hora!`),
      posFala: `${kw.nome} passa a patinha na barriga rindo`,
      pensamento: `Comida boa recarrega qualquer portador e qualquer Kwami`
    };
  }

  // 6. Escola, prova, lição, trabalho, estudar
  if (/escola|prova|simulado|licao|tarefa|trabalho|estudar|nota|professor|materia|matematica|historia|ciencias|portugues/.test(low)) {
    return {
      acao: `${kw.nome} pousa em cima do caderno olhando atento para os estudos`,
      fala: voz(`sobre isso da escola/estudos, ${pushName}: divide em pedaços curtinhos que fica muito mais leve! Se quiser treinar rápido comigo ou no bot, usa *!simulado* ou *!wiki* que a gente manda bem!`),
      posFala: `${kw.nome} faz sinal de positivo no ar incentivando`,
      pensamento: `${pushName} é super inteligente — só precisa de foco e calma`
    };
  }

  // 7. Games (Minecraft, Roblox, BitLife, jogar)
  if (/minecraft|roblox|bitlife|jogar|jogo|game|servidor|partida|construir|boss|farm/.test(low)) {
    return {
      acao: `${kw.nome} flutua empolgado bem perto da tela acompanhando o papo gamer`,
      fala: voz(`amo quando você fala de games, ${pushName}! Sobre "${assunto.slice(0, 45)}", se eu pudesse entrar no jogo com o poder de ${kw.poder}, a gente zerava o servidor inteiro rapidinho!`),
      posFala: `${kw.nome} dá dois socos animados no ar`,
      pensamento: `Queria ter mãozinhas grandes pra jogar uma partida com ${pushName}`
    };
  }

  // 8. Miraculous, Akuma, Hawk Moth, Luka, Ladybug, Cat Noir, transformar
  if (/miraculous|akuma|vilao|hawkmoth|monarch|chrysalis|luka|ladybug|cat noir|chat noir|marinette|adrien|paris|caixa/.test(low)) {
    return {
      acao: `${kw.nome} fica alerta fazendo a joia de ${kw.miraculous} cintilar`,
      fala: voz(`ouvi falar de Paris e Miraculous, ${pushName}! Sempre que precisar entrar em ação com ${kw.poder}, é só soltar "${kw.frase}" que eu entro na joia na hora!`),
      posFala: `${kw.nome} faz uma pose heroica minúscula no ar`,
      pensamento: `Nossa dupla de ${kw.miraculous} está sempre pronta`
    };
  }

  // 9. Música, guitarra, cantar
  if (/musica|guitarra|violao|cantar|banda|melodia|som|playlist|ouvir/.test(low)) {
    return {
      acao: `${kw.nome} começa a balançar no ritmo de uma batida invisível`,
      fala: voz(`música transforma o clima na hora, ${pushName}! Essa vibe que você trouxe combina certinho com ${kw.conceito} — coloca no volume bom e aproveita!`),
      posFala: `${kw.nome} gira devagar acompanhando a melodia`,
      pensamento: `Música boa deixa até a Caixa dos Miraculous mais animada`
    };
  }

  // 10. Pedido de opinião / decisão ("o que você acha", "qual escolho", "me ajuda")
  if (/o que voce acha|o que vc acha|qual eu|me ajuda|me diz|me fala|conselho|escolho|devo|vale a pena|\?/.test(low)) {
    return {
      acao: `${kw.nome} apoia o queixo nas mãozinhas flutuando pensativo sobre o que ${pushName} perguntou`,
      fala: voz(`pensando bem no que você perguntou ("${assunto.slice(0, 55)}"), ${pushName}: eu seguiria o caminho que te deixa mais animado(a) e tranquilo(a) ao mesmo tempo — confia no seu instinto de ${kw.conceito}!`),
      posFala: `${kw.nome} olha firme para você com confiança`,
      pensamento: `No fundo ${pushName} já tem a intuição certa pra decidir`
    };
  }

  // 11. Carinho, elogio, "te amo", obrigado
  if (/amo|lindo|fofo|perfeito|obrigad|valeu|incrivel|melhor kwami|gosto de voce|gosto de vc/.test(low)) {
    return {
      acao: `${kw.nome} fica todo corado e dá um abraço apertado no seu dedo`,
      fala: id === 'plagg'
        ? `Ei, ei, sem derreter meu coração de gato preto não, ${pushName}! ...Mas valeu, você também é o melhor portador que eu já tive!`
        : voz(`awwn, ${pushName}!! Assim meu brilho de ${kw.miraculous} vai iluminar a rua inteira! Obrigado por ser um portador tão especial!`),
      posFala: `${kw.nome} gira feliz espalhando pequenas faíscas`,
      pensamento: `Que sorte a minha ter encontrado ${pushName}`
    };
  }

  // 12. Sono / boa noite / bom dia
  if (/sono|dormir|boa noite|madrugada/.test(low)) {
    return {
      acao: `${kw.nome} boceja suave flutuando bem devagar`,
      fala: voz(`tá na hora de recarregar as energias, ${pushName}! Descansa bem que eu fico vigiando sua joia de ${kw.miraculous} a noite toda.`),
      posFala: `${kw.nome} se encolhe quentinho pronto pra cochilar`,
      pensamento: `Bons sonhos pro meu portador favorito`
    };
  }

  // 13. Resposta conversacional direta espelhando o assunto falado (zero aleatoriedade!)
  return {
    acao: `${kw.nome} ouve atentamente o comentário de ${pushName} e reage com seu jeito ${pers.estilo}`,
    fala: voz(`achei super interessante você falar sobre "${assunto.slice(0, 65)}", ${pushName}! Com a energia de ${kw.conceito}, isso ainda vai render bastante assunto — me conta mais sobre o que você tá pensando disso!`),
    posFala: `${kw.nome} inclina a cabecinha curioso esperando você continuar a conversa`,
    pensamento: `Quero ouvir o resto do que ${pushName} tem pra contar`
  };
}

async function gerarDialogoKwamiIA(kwamiId, userId, pushName, mensagemUsuario) {
  const kw = KWAMI_BY_ID.get(String(kwamiId || 'sass').toLowerCase()) || kwData.kwamis[0];
  const pers = PERSONALIDADES_KWAMI[kw.id] || PERSONALIDADES_KWAMI.tikki;

  const chaveMem = `${userId}_${kw.id}`;
  const historico = memoriaConversa.get(chaveMem) || [];
  const msgLimpa = String(mensagemUsuario || '').trim() || `Oi ${kw.nome}!`;

  const systemPrompt =
    `Você é ${kw.nome}, o Kwami do Miraculous de ${kw.miraculous} (conceito: ${kw.conceito}, poder: ${kw.poder}, comida favorita: ${kw.comida}, transformação: "${kw.frase}") da série Miraculous.\n` +
    `PERSONALIDADE FIXA: ${pers.estilo}. ${pers.jeito}.\n` +
    `REGRAS IMPORTANTES:\n` +
    `1) Responda DIRETAMENTE ao que "${pushName}" escreveu — nunca mude de assunto aleatoriamente.\n` +
    `2) Entre 100% no personagem como ${kw.nome} falando em português natural do Brasil. Faça uma fala expressiva e envolvente de 2 a 3 frases completas, reagindo aos detalhes do que ${pushName} disse!\n` +
    `3) Responda APENAS um JSON puro válido (sem crases/markdown) neste formato:\n` +
    `{"acao":"ação curta de ${kw.nome} antes de falar","fala":"resposta direta e natural na voz de ${kw.nome}","posFala":"ação curta após falar","pensamento":"pensamento interno curto de ${kw.nome}"}`;

  const raw = await chamarLLMReal(systemPrompt, historico, msgLimpa);

  if (raw) {
    try {
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (parsed.fala) {
          historico.push({ role: 'user', content: msgLimpa });
          historico.push({ role: 'assistant', content: parsed.fala });
          while (historico.length > 8) historico.shift();
          memoriaConversa.set(chaveMem, historico);
          return {
            acao: String(parsed.acao || `${kw.nome} flutua atento a ${pushName}`).replace(/\.$/, ''),
            fala: String(parsed.fala).trim(),
            posFala: String(parsed.posFala || `${kw.nome} observa ${pushName} perto da joia de ${kw.miraculous}`).replace(/\.$/, ''),
            pensamento: String(parsed.pensamento || `Boa conversa com ${pushName}`).replace(/\.$/, ''),
            usouIA: true
          };
        }
      }
      const falaLimpa = raw.replace(/```json|```/g, '').trim().slice(0, 320);
      if (falaLimpa.length > 4) {
        historico.push({ role: 'user', content: msgLimpa });
        historico.push({ role: 'assistant', content: falaLimpa });
        while (historico.length > 8) historico.shift();
        memoriaConversa.set(chaveMem, historico);
        return {
          acao: `${kw.nome} olha para ${pushName} reagindo com seu jeito ${pers.estilo}`,
          fala: falaLimpa,
          posFala: `${kw.nome} flutua animado perto de ${pushName}`,
          pensamento: `Sempre bom conversar com ${pushName}`,
          usouIA: true
        };
      }
    } catch {}
  }

  const fb = respostaContextualPersonalidade(kw, pers, pushName, msgLimpa);
  return { ...fb, usouIA: false };
}

async function gerarRespostaIAGeral(pergunta, comandosCandidatosTexto = '') {
  const sys =
    `Você é a IA assistente integrada do ViperBot no WhatsApp (dono: Coelred). ` +
    `Responda em português do Brasil de forma clara, direta e útil (máximo 4 linhas). ` +
    (comandosCandidatosTexto ? `Recomende os comandos mais certos desta lista real do bot:\n${comandosCandidatosTexto}` : '');
  return await chamarLLMReal(sys, [], pergunta);
}

module.exports = {
  PERSONALIDADES_KWAMI,
  chamarLLMReal,
  gerarDialogoKwamiIA,
  gerarRespostaIAGeral,
  salvarChaveIA,
  lerApiConfigVivo
};
