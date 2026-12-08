const axios = require('axios');
const fs = require('fs');
const path = require('path');
const apiConfig = require('../api/config.json');
const kwData = require('../data/kwamis_db.json');
const { loadDB, saveDB } = require('./db');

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

  // 3. Endpoints gratuitos sem chave (com filtro estrito anti-lixo / anti-erro!)
  const ehRespostaValida = (t) => {
    if (!t || typeof t !== 'string') return false;
    const s = t.trim();
    if (s.length < 6) return false;
    if (/^\s*</.test(s)) return false; // HTML error page
    if (/api key|unauthorized|rate limit|pollinations|bad gateway|502|503|cloudflare|error:|sorry, i cannot|as an ai/i.test(s.slice(0, 120))) return false;
    return true;
  };

  const freeEndpoints = [
    { url: 'https://text.pollinations.ai/openai', model: 'openai' },
    { url: 'https://text.pollinations.ai/openai', model: 'openai-fast' },
    { url: 'https://text.pollinations.ai/openai', model: 'mistral' }
  ];
  for (const ep of freeEndpoints) {
    try {
      const { data } = await axios.post(ep.url, {
        model: ep.model,
        seed: Math.floor(Math.random() * 999999),
        messages: [
          { role: 'system', content: systemPrompt },
          ...historicoMsgs.slice(-6),
          { role: 'user', content: userMessage }
        ]
      }, {
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'ViperBot/26.0' },
        timeout: 11000
      });
      const txt = data?.choices?.[0]?.message?.content?.trim();
      if (ehRespostaValida(txt)) return txt;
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
  const raw = limparAssuntoMensagem(msgOriginal, kw.nome);
  const low = raw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const id = kw.id;

  const escolherLocal = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const pref = pers.prefixoFala ? `${pers.prefixoFala} ` : '';
  const voz = (txt) => `${pref}${txt}`;

  if (id === 'nooroo') {
    if (/renunci|devolv|libert|livre|soltar|tirar o broche|nao quero mais/.test(low)) {
      return {
        acao: `Nooroo arregala os olhinhos lilás, congelando no ar com as mãozinhas trêmulas diante da palavra de renúncia`,
        fala: escolherLocal([
          `V-você... você vai mesmo renunciar a mim, ${pushName}...? Se eu voltar para a caixa, finalmente ninguém vai mais ser akumatizado contra a vontade... m-mas, por favor, me diga se está falando sério!`,
          `E-eu não acredito no que estou ouvindo... liberdade de verdade?! Meu coraçãozinho quase parou, ${pushName}... eu nunca mais teria que criar Akumas para machucar Paris!`
        ]),
        posFala: `Nooroo olha para o broche da Borboleta com uma mistura intensa de esperança e receio`,
        pensamento: `Será que esse pesadelo finalmente acabou... ou é só mais um teste?`
      };
    }
    if (/terrivel|horrivel|inutil|idiota|cala a boca|cale a boca|odeio|chato|irritante|lixo|burro|pessimo|calado|silencio|obedec|mando|ordeno/.test(low)) {
      return {
        acao: `Nooroo encolhe as asinhas de imediato e recua com os olhos cheios de lágrimas, cobrindo o rosto assustado`,
        fala: escolherLocal([
          `M-me desculpe, ${pushName}! Eu não quis irritar você... eu faço o que você mandar, só por favor não grite comigo assim!`,
          `E-eu sei que você me acha fraco demais, ${pushName}... eu não tenho escolha a não ser obedecer ao portador do broche, mas isso dói muito ouvir...`,
          `S-sim, eu fico em silêncio se preferir... só não me imobilize de novo, por favor. Eu prometo tentar não atrapalhar!`
        ]),
        posFala: `Nooroo abaixa a cabecinha flutuando bem devagar no canto, tremendo em silêncio`,
        pensamento: `Por que os portadores da Borboleta sempre descontam tanta raiva em mim?...`
      };
    }
    if (!low || /^(oi+|ola+|oie+|eai|fala|ei+|psiu|chama|nooroo)$/.test(low)) {
      return {
        acao: `Nooroo sai devagar de perto do broche da Borboleta, olhando para os lados antes de encarar ${pushName}`,
        fala: escolherLocal([
          `S-sim, ${pushName}... você me chamou? Espero de verdade que hoje seja apenas para conversar, sem precisar corromper nenhuma borboleta...`,
          `Estou aqui, ${pushName}... minhas asinhas ainda estão um pouco cansadas, mas estou ouvindo com atenção. O que você precisa?`
        ]),
        posFala: `Nooroo junta as mãozinhas diante do peito aguardando sua próxima palavra`,
        pensamento: `Tomara que hoje seja um dia calmo e ninguém saia ferido...`
      };
    }
    if (/akuma|ultrakuma|transform|mal|atacar|vinganca|poder|vilao|ladybug|cat noir|chrysmion|chrysalis|plano|vitima|tristeza/.test(low)) {
      return {
        acao: `Nooroo recua no ar tremendo visivelmente e abraça as próprias asinhas com os olhos marejados`,
        fala: escolherLocal([
          `P-por favor, ${pushName}... os Miraculous foram criados para proteger as pessoas, não para alimentar a tristeza delas! Eu sei que não posso desobedecer, mas ainda imploro que pense bem...`,
          `O poder da Transmissão devia gerar campeões de esperança, ${pushName}... usar um Ultrakuma assim só aumenta a dor em Paris. M-mas se você ordenar, eu não consigo impedir...`
        ]),
        posFala: `Nooroo se encolhe perto do broche com o olhar triste, esperando a decisão da portadora`,
        pensamento: `Será que os outros heróis vão conseguir parar esse plano antes que alguém se machuque?`
      };
    }
    if (/desculpa|calma|tudo bem|nao tenha medo|gentil|amigo|carinho|fofo|obrigad|amo|gosto|desabaf|ajuda/.test(low)) {
      return {
        acao: `Nooroo pisca surpreso e para de tremer por um segundo, encarando ${pushName} com os olhos brilhando`,
        fala: escolherLocal([
          `V-você está mesmo falando com gentileza comigo, ${pushName}...? Faz tanto tempo que ninguém me trata sem gritar... o-obrigado, de coração!`,
          `Isso me acalma tanto, ${pushName}... é tão raro ouvir uma palavra boa sem ameaças. Você até me fez lembrar dos tempos felizes na Caixa dos Miraculous!`
        ]),
        posFala: `Nooroo se aproxima só um pouquinho com um sorriso tímido e sincero`,
        pensamento: `Talvez ainda exista um lado gentil escondido aqui...`
      };
    }
    if (/fome|comer|comida|lanche|fruta|doce|biscoito|macaron|chocolate/.test(low)) {
      return {
        acao: `Nooroo olha discretamente para o lado enquanto sua barriguinha faz um barulhinho tímido`,
        fala: `E-eu não queria incomodar pedindo nada, ${pushName}, mas se sobrar um pedacinho de ${kw.comida}, eu aceitaria com muito carinho... quase não consigo manter minhas energias direito.`,
        posFala: `Nooroo sorri baixinho, grato só por você lembrar de comida`,
        pensamento: `Um lanchinho agora seria um alívio enorme`
      };
    }
    return {
      acao: `Nooroo ouve ${pushName} em silêncio atento, inclinando a cabecinha lilás enquanto pondera o que dizer`,
      fala: escolherLocal([
        `Entendi o que você quer dizer, ${pushName}... eu só espero que possamos resolver tudo isso sem precisar machucar ninguém inocente em Paris.`,
        `Fico um pouco nervoso quando as coisas ficam intensas assim, ${pushName}, mas estou ouvindo cada detalhe. Se quiser conversar com calma, eu prefiro mil vezes isso a uma batalha.`,
        `H-hum... pensando com cuidado nisso, ${pushName}, talvez exista um caminho mais tranquilo do que forçar tudo pela raiva. O que você pretende fazer agora?`,
        `Sinto uma energia bem forte vindo da sua voz hoje, ${pushName}... respira um pouquinho comigo antes de tomar uma decisão impulsiva, tudo bem?`
      ]),
      posFala: `Nooroo flutua suavemente perto do seu ombro mantendo o olhar cauteloso e atento`,
      pensamento: `Preciso manter a calma e tentar guiar a conversa para algo pacífico`
    };
  }

  if (/renunci|devolv|libert|nao quero mais voce/.test(low)) {
    return {
      acao: `${kw.nome} arregala os olhos e voa bem pra perto do rosto de ${pushName} com expressão séria`,
      fala: id === 'plagg'
        ? `Ei, calma lá, ${pushName}! Sem drama de renunciar assim do nada — quem é que vai me dar ${kw.comida} e rir das minhas piadas? Fala logo o que tá pegando!`
        : voz(`espera um pouquinho, ${pushName}! Você tem certeza disso? Nosso vínculo de ${kw.miraculous} significa muito pra mim — conversa comigo antes de devolver a joia!`),
      posFala: `${kw.nome} segura de leve a sua mão, esperando você respirar fundo`,
      pensamento: `Não quero perder meu portador assim sem entender o motivo`
    };
  }

  if (/terrivel|horrivel|inutil|idiota|cala a boca|cale a boca|odeio|chato|irritante|burro|lixo/.test(low)) {
    return {
      acao: `${kw.nome} cruza os bracinhos no ar e faz uma careta indignada para ${pushName}`,
      fala: id === 'plagg'
        ? `Olha o jeito que fala com um ser cósmico milenar da Destruição, ${pushName}! Se continuar nesse mau humor, eu escondo sua meia e como seu lanche!`
        : id === 'sass'
          ? `Ssss... essa nota saiu bem desafinada, ${pushName}. Respira fundo — descarregar a raiva em mim não vai afinar o que tá te incomodando.`
          : voz(`ei, ${pushName}! Que humor bravo é esse hoje?! Não precisa descontar em mim não — me conta logo quem te estressou que a gente resolve!`),
      posFala: `${kw.nome} vira de costas fingindo bico, mas olha de canto pra ver se você se acalmou`,
      pensamento: `Alguém acordou com o pé esquerdo hoje...`
    };
  }

  if (!low || /^(oi+|ola+|oie+|eai|fala|ei+|psiu|chama)$/.test(low)) {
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

  if (/triste|cansad|mal|chatead|chor|medo|estress|ruim|dificil|desanim|briguei|sofri/.test(low)) {
    if (id === 'plagg') return {
      acao: `Plagg larga a brincadeira na hora e pousa bem de mansinho perto do seu ombro`,
      fala: `Ei, ${pushName}... eu sei que vivo fazendo piada, mas odeio te ver pra baixo assim. Dá um tempo pra sua cabeça, come algo gostoso e lembra que você não tá sozinho(a).`,
      posFala: `Plagg encosta de leve na sua bochecha fingindo que não foi fofo`,
      pensamento: `Ninguém mexe com o humor do meu portador sem eu ficar do lado dele`
    };
    return {
      acao: `${kw.nome} voa imediatamente até você emitindo um calor suave de ${kw.conceito}`,
      fala: voz(`sinto muito que você esteja passando por um momento pesado, ${pushName}. Respira fundo comigo — isso vai passar, e eu tô bem aqui pra te ouvir desabafar!`),
      posFala: `${kw.nome} apoia as mãozinhas na sua mão em sinal de acolhimento`,
      pensamento: `Vou ficar do lado de ${pushName} até o sorriso voltar`
    };
  }

  if (/feliz|consegui|ganhei|passei|legal|incrivel|amei|arrasei|venci|alegre/.test(low)) {
    return {
      acao: `${kw.nome} explode em brilho comemorando e dando piruetas no ar`,
      fala: voz(`QUE NOTÍCIA BOA, ${pushName}!! Você merece demais comemorar isso! Sabia que com a energia de ${kw.conceito} você ia mandar super bem!`),
      posFala: `${kw.nome} bate palminhas minúsculas todo orgulhoso`,
      pensamento: `Ver ${pushName} feliz é a melhor sensação do universo`
    };
  }

  if (/fome|comer|comida|lanche|pizza|queijo|macaron|doce|chocolate|hamburguer|almo|jantar/.test(low)) {
    return {
      acao: `${kw.nome} arregala os olhos farejando comida instantaneamente`,
      fala: id === 'plagg'
        ? `AGORA SIM você falou minha língua, ${pushName}! Se rolar ${kw.comida} agora, eu até perdoo você me acordar!`
        : voz(`falou em comida e já me deu água na boca, ${pushName}! Aproveita bem — e se sobrar um pouquinho de ${kw.comida}, eu aceito na hora!`),
      posFala: `${kw.nome} passa a patinha na barriga rindo`,
      pensamento: `Comida boa recarrega qualquer portador e qualquer Kwami`
    };
  }

  if (/escola|prova|simulado|licao|tarefa|trabalho|estudar|nota|professor|materia|matematica|historia|ciencias|portugues/.test(low)) {
    return {
      acao: `${kw.nome} pousa em cima do caderno olhando atento para os estudos`,
      fala: voz(`sobre estudos, ${pushName}: divide em pedaços curtinhos que fica muito mais leve! Se quiser treinar rápido comigo, usa *!simulado* ou *!wiki* que a gente manda bem!`),
      posFala: `${kw.nome} faz sinal de positivo no ar incentivando`,
      pensamento: `${pushName} é super inteligente — só precisa de foco e calma`
    };
  }

  if (/minecraft|roblox|bitlife|jogar|jogo|game|servidor|partida|construir|boss|farm/.test(low)) {
    return {
      acao: `${kw.nome} flutua empolgado bem perto da tela acompanhando o papo gamer`,
      fala: voz(`amo quando você fala de games, ${pushName}! Se eu pudesse entrar na partida com o poder de ${kw.poder}, a gente zerava tudo rapidinho!`),
      posFala: `${kw.nome} dá dois socos animados no ar`,
      pensamento: `Queria ter mãozinhas grandes pra jogar uma partida com ${pushName}`
    };
  }

  if (/miraculous|akuma|vilao|hawkmoth|monarch|chrysalis|chrysmion|luka|ladybug|cat noir|chat noir|marinette|adrien|paris|caixa|rpg|cena/.test(low)) {
    return {
      acao: `${kw.nome} fica alerta fazendo a joia de ${kw.miraculous} cintilar`,
      fala: voz(`tô sentindo clima de ação em Paris, ${pushName}! Sempre que precisar ativar ${kw.poder}, é só soltar "${kw.frase}" que eu entro na joia na hora!`),
      posFala: `${kw.nome} faz uma pose heroica minúscula no ar`,
      pensamento: `Nossa dupla de ${kw.miraculous} está sempre pronta`
    };
  }

  if (/musica|guitarra|violao|cantar|banda|melodia|som|playlist|ouvir/.test(low)) {
    return {
      acao: `${kw.nome} começa a balançar no ritmo de uma batida invisível`,
      fala: voz(`música transforma o clima na hora, ${pushName}! Essa vibe combina certinho com ${kw.conceito} — coloca no volume bom e aproveita!`),
      posFala: `${kw.nome} gira devagar acompanhando a melodia`,
      pensamento: `Música boa deixa até a Caixa dos Miraculous mais animada`
    };
  }

  if (/o que voce acha|o que vc acha|qual eu|me ajuda|me diz|me fala|conselho|escolho|devo|vale a pena|\?/.test(low)) {
    return {
      acao: `${kw.nome} apoia o queixo nas mãozinhas flutuando pensativo sobre a sua pergunta`,
      fala: voz(`pensando bem nisso, ${pushName}: eu seguiria o caminho que te deixa mais tranquilo(a) e fiel ao que você acredita — confia no seu instinto de ${kw.conceito}!`),
      posFala: `${kw.nome} olha firme para você com confiança`,
      pensamento: `No fundo ${pushName} já tem a intuição certa pra decidir`
    };
  }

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

  if (/sono|dormir|boa noite|madrugada|bom dia|acordei/.test(low)) {
    return {
      acao: `${kw.nome} boceja suave flutuando bem devagar`,
      fala: voz(`cuida bem das suas energias, ${pushName}! Eu fico aqui vigiando sua joia de ${kw.miraculous} enquanto você descansa ou se prepara pro dia.`),
      posFala: `${kw.nome} se encolhe quentinho perto do seu bolso`,
      pensamento: `Portador descansado significa missão bem-sucedida`
    };
  }

  const falasNaturais = id === 'plagg'
    ? [
        `Hã? Olha, ${pushName}, eu tô ouvindo... mas você não acha que esse assunto ficaria mil vezes melhor com um queijo Camembert do lado?`,
        `Interessante isso aí, ${pushName}! Só não vai me inventar nenhuma missão cansativa agora que eu acabei de achar uma posição boa pra cochilar!`,
        `Hmm, gostei da sua linha de raciocínio, ${pushName}. Qual vai ser o nosso próximo passo agora?`
      ]
    : [
        voz(`gostei do jeito que você trouxe isso, ${pushName}! Com o poder de ${kw.conceito}, aposto que isso ainda vai render uma história ótima — me conta mais!`),
        voz(`estou prestando atenção em cada detalhe, ${pushName}! O que você tá planejando fazer em seguida?`),
        voz(`curioso você puxar esse papo agora, ${pushName}... eu estava justamente pensando em como você sempre traz ideias diferentes pro grupo!`),
        voz(`adorei ouvir isso de você, ${pushName}! Se quiser continuar esse assunto ou partir pra alguma ação com o Miraculous de ${kw.miraculous}, tô aqui!`)
      ];

  return {
    acao: `${kw.nome} ouve atentamente ${pushName} e reage com seu jeito ${pers.estilo}`,
    fala: escolherLocal(falasNaturais),
    posFala: `${kw.nome} inclina a cabecinha curioso esperando você continuar a conversa`,
    pensamento: `Quero ouvir o resto do que ${pushName} tem pra contar`
  };
}

const ultimasFalasKwami = new Map();

function avaliarTomMensagem(msg, kwId = 'sass') {
  const low = String(msg || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!low || low.length < 2) return { delta: 1, motivo: 'gostou da sua companhia' };

  const muitoCarinhoso = /\b(amo|adoro|obrigad|obg|valeu|fofo|fofa|lindo|linda|melhor amigo|melhor kwami|carinho|abraco|biscoito|macaron|queijo|camembert|lanche|comida|parabens|incrivel|perfeito|confio|desculpa|gentil|querido|querida|te cuido|voce e demais)\b/.test(low);
  const animadoPositivo = /\b(oi+|ola+|bom dia|boa tarde|boa noite|tudo bem|como voce ta|vamos|juntos|parceiro|parceira|equipe|ajuda|conselho|musica|cantar|brincar|treinar|legal|maneiro|feliz|alegre|proteger|paris)\b/.test(low);
  const grosseiro = /\b(cala a boca|cale a boca|inutil|idiota|burro|lixo|odeio|chato|irritante|horrivel|terrivel|sai daqui|sumir|pessimo|cala boca|otario|ridiculo|nao presta|escravo|obedeca|calado|te odeio)\b/.test(low);
  const frio = /\b(tanto faz|nao ligo|foda|fodase|dane-se|chato demais|para de falar|me deixa|ninguem perguntou)\b/.test(low);

  if (grosseiro) {
    const d = kwId === 'nooroo' ? -4 : -3;
    return { delta: d, motivo: kwId === 'nooroo' ? 'ficou assustado e magoado com o tom duro' : 'não gostou nada do jeito que você falou' };
  }
  if (frio) {
    return { delta: -2, motivo: 'sentiu seu tom meio frio e distante' };
  }
  if (muitoCarinhoso) {
    return { delta: 5, motivo: 'ficou radiante com o seu carinho e gentileza!' };
  }
  if (animadoPositivo) {
    return { delta: 3, motivo: 'adorou conversar com você nesse clima bom!' };
  }
  return { delta: 1, motivo: 'gostou de bater papo com você' };
}

function registrarFalaAntiRepeticao(chaveMem, fala) {
  const arr = ultimasFalasKwami.get(chaveMem) || [];
  arr.push(String(fala || '').trim().toLowerCase().slice(0, 90));
  while (arr.length > 6) arr.shift();
  ultimasFalasKwami.set(chaveMem, arr);
}

function jaRepetiuFala(chaveMem, fala) {
  const arr = ultimasFalasKwami.get(chaveMem) || [];
  const normF = String(fala || '').trim().toLowerCase().slice(0, 90);
  return arr.some(x => x === normF || (normF.length > 20 && x.includes(normF.slice(0, 28))));
}

async function gerarDialogoKwamiIA(kwamiId, userId, pushName, mensagemUsuario) {
  const kw = KWAMI_BY_ID.get(String(kwamiId || 'sass').toLowerCase()) || kwData.kwamis[0];
  const pers = PERSONALIDADES_KWAMI[kw.id] || PERSONALIDADES_KWAMI.tikki;

  const chaveMem = `${userId}_${kw.id}`;
  const memDb = loadDB('kwami_memoria_v23', {});
  const regMem = memDb[chaveMem] || { historico: [], fatos: [] };
  const historico = memoriaConversa.get(chaveMem) || regMem.historico || [];
  const fatosSalvos = Array.isArray(regMem.fatos) ? regMem.fatos : [];
  const recentes = ultimasFalasKwami.get(chaveMem) || [];
  const msgLimpa = String(mensagemUsuario || '').trim() || `Oi ${kw.nome}!`;
  const tomLocal = avaliarTomMensagem(msgLimpa, kw.id);

  const evitarTxt = recentes.length
    ? `\nNUNCA repita nem recicle nenhuma destas falas recentes: ${recentes.slice(-4).map(r => `"${r}"`).join(' | ')}`
    : '';

  const systemPrompt =
    `Você é ${kw.nome}, o Kwami do Miraculous de ${kw.miraculous} (conceito: ${kw.conceito}, poder: ${kw.poder}, comida favorita: ${kw.comida}, transformação: "${kw.frase}") da série Miraculous.\n` +
    `PERSONALIDADE VIVA E ÚNICA: ${pers.estilo}. ${pers.jeito}.\n` +
    `REGRAS OBRIGATÓRIAS:\n` +
    `1) Responda DIRETAMENTE ao assunto ATUAL que "${pushName}" acabou de mandar — NÃO fique preso em assuntos antigos se a pessoa mudou de tema! Porém, se ela perguntar algo sobre conversas passadas, USE a memória salva para lembrar com precisão.${fatosSalvos.length ? `\nMEMÓRIA DE ASSUNTOS ANTERIORES COM ${pushName}: ${fatosSalvos.slice(-8).join(' | ')}` : ''}${evitarTxt}\n` +
    `2) Fale em português do Brasil fluente, com 2 a 3 frases expressivas bem no jeito de ${kw.nome}.\n` +
    `3) Avalie o TOM da mensagem do portador para você (carinhoso/gentil = +3 a +6; amigável = +1 a +3; frio = -1 a -2; grosseiro/cruel = -3 a -5).\n` +
    `4) Retorne APENAS JSON puro válido (sem markdown):\n` +
    `{"acao":"ação expressiva curta de ${kw.nome}","fala":"fala original e direta de ${kw.nome}","posFala":"ação pós-fala curta","pensamento":"pensamento íntimo de ${kw.nome}","tom_delta":3,"tom_motivo":"motivo curto do porquê o vínculo mudou"}`;

  const raw = await chamarLLMReal(systemPrompt, historico, msgLimpa);

  if (raw) {
    try {
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (parsed.fala && !jaRepetiuFala(chaveMem, parsed.fala)) {
          historico.push({ role: 'user', content: msgLimpa });
          historico.push({ role: 'assistant', content: parsed.fala });
          while (historico.length > 10) historico.shift();
          memoriaConversa.set(chaveMem, historico);
          try {
            const mDb2 = loadDB('kwami_memoria_v23', {});
            const prevF = mDb2[chaveMem]?.fatos || [];
            if (msgLimpa.length >= 12 && !prevF.some(x => x.includes(msgLimpa.slice(0, 28)))) {
              prevF.push(`${new Date().toLocaleDateString('pt-BR')}: ${msgLimpa.slice(0, 85)}`);
            }
            mDb2[chaveMem] = { historico: historico.slice(-10), fatos: prevF.slice(-15) };
            saveDB('kwami_memoria_v23', mDb2);
          } catch {}
          registrarFalaAntiRepeticao(chaveMem, parsed.fala);

          let delta = Number(parsed.tom_delta);
          if (isNaN(delta)) delta = tomLocal.delta;
          delta = Math.max(-5, Math.min(6, Math.round(delta)));

          return {
            acao: String(parsed.acao || `${kw.nome} flutua atento a ${pushName}`).replace(/\.$/, ''),
            fala: String(parsed.fala).trim(),
            posFala: String(parsed.posFala || `${kw.nome} observa ${pushName} perto da joia de ${kw.miraculous}`).replace(/\.$/, ''),
            pensamento: String(parsed.pensamento || `Boa conversa com ${pushName}`).replace(/\.$/, ''),
            tomDelta: delta,
            tomMotivo: String(parsed.tom_motivo || tomLocal.motivo).slice(0, 80),
            usouIA: true
          };
        }
      }
      const falaLimpa = raw.replace(/```json|```/g, '').trim().slice(0, 340);
      if (falaLimpa.length > 6 && !jaRepetiuFala(chaveMem, falaLimpa)) {
        historico.push({ role: 'user', content: msgLimpa });
        historico.push({ role: 'assistant', content: falaLimpa });
        while (historico.length > 10) historico.shift();
        memoriaConversa.set(chaveMem, historico);
          try {
            const mDb2 = loadDB('kwami_memoria_v23', {});
            const prevF = mDb2[chaveMem]?.fatos || [];
            if (msgLimpa.length >= 12 && !prevF.some(x => x.includes(msgLimpa.slice(0, 28)))) {
              prevF.push(`${new Date().toLocaleDateString('pt-BR')}: ${msgLimpa.slice(0, 85)}`);
            }
            mDb2[chaveMem] = { historico: historico.slice(-10), fatos: prevF.slice(-15) };
            saveDB('kwami_memoria_v23', mDb2);
          } catch {}
        registrarFalaAntiRepeticao(chaveMem, falaLimpa);
        return {
          acao: `${kw.nome} olha para ${pushName} reagindo com seu jeito ${pers.estilo}`,
          fala: falaLimpa,
          posFala: `${kw.nome} flutua animado perto de ${pushName}`,
          pensamento: `Sempre bom conversar com ${pushName}`,
          tomDelta: tomLocal.delta,
          tomMotivo: tomLocal.motivo,
          usouIA: true
        };
      }
    } catch {}
  }

  // Fallback contextual com variação anti-repetição!
  let fb = respostaContextualPersonalidade(kw, pers, pushName, msgLimpa);
  if (jaRepetiuFala(chaveMem, fb.fala)) {
    const assunto = limparAssuntoMensagem(msgLimpa, kw.nome) || 'isso';
    const variacoes = [
      `${pers.prefixo}estava pensando no que você disse sobre "${assunto.slice(0, 40)}", ${pushName}! Como Kwami de ${kw.miraculous}, eu sinto que a melhor jogada agora é confiar no nosso vínculo.`,
      `${pushName}, cada vez que você fala comigo sobre "${assunto.slice(0, 40)}", eu fico com mais vontade de te ajudar — aliás, não esquece do meu ${kw.comida} depois, hein!`,
      `Hmm... ouvindo você dizer "${assunto.slice(0, 40)}", ${pushName}, me deu uma ideia incrível usando o conceito de ${kw.conceito}! Quer testar comigo?`,
      `Sabe, ${pushName}, adoro quando você puxa papo comigo! Sobre "${assunto.slice(0, 40)}", pode contar comigo pro que der e vier em Paris!`
    ];
    fb = {
      ...fb,
      fala: variacoes[Math.floor(Math.random() * variacoes.length)]
    };
  }
  registrarFalaAntiRepeticao(chaveMem, fb.fala);
  return { ...fb, tomDelta: tomLocal.delta, tomMotivo: tomLocal.motivo, usouIA: false };
}

async function gerarRespostaIAGeral(pergunta, comandosCandidatosTexto = '') {
  const sys =
    `Você é a IA assistente integrada do ViperBot v20 no WhatsApp (dono: Coelred). ` +
    `Responda em português do Brasil de forma clara, criativa e útil. ` +
    (comandosCandidatosTexto ? `Recomende os comandos mais certos desta lista real do bot:\n${comandosCandidatosTexto}` : '');
  return await chamarLLMReal(sys, [], pergunta);
}

/**
 * GERADOR DE IMAGENS POR IA ZERO-CONFIG (Pollinations Flux/Turbo + Fallback SVG HD)
 */
async function gerarImagemIA(promptUsuario, { largura = 1024, altura = 1024, estilo = 'masterpiece, ultra detailed, cinematic lighting, vibrant colors, sharp focus' } = {}) {
  const promptOriginal = String(promptUsuario || 'superhero in paris at sunset').trim();
  let promptMelhorado = promptOriginal;

  // IA traduz e enriquece o prompt em português para inglês cinematográfico detalhado (gera imagens MUITO melhores!)
  try {
    const sysEnh =
      'You are an expert AI image prompt engineer. Translate the user request into a vivid, rich, accurate English image prompt (max 45 words) preserving every subject, character, pose, clothing, lighting, and setting accurately. Output ONLY the final English prompt, nothing else.';
    const enh = await chamarLLMReal(sysEnh, [], promptOriginal);
    if (enh && enh.length > 8 && enh.length < 320 && !/error|limit|sorry/i.test(enh.slice(0, 40))) {
      promptMelhorado = enh.replace(/^["']|["']$/g, '').trim();
    }
  } catch {}

  const promptFinal = `${promptMelhorado}, ${estilo}`;
  const seed = Math.floor(Math.random() * 9999999);
  const urls = [
    `https://image.pollinations.ai/prompt/${encodeURIComponent(promptFinal)}?width=${largura}&height=${altura}&seed=${seed}&nologo=true&enhance=true&model=flux`,
    `https://image.pollinations.ai/prompt/${encodeURIComponent(promptFinal)}?width=768&height=768&seed=${seed}&nologo=true&model=flux-realism`,
    `https://image.pollinations.ai/prompt/${encodeURIComponent(promptMelhorado)}?width=768&height=768&seed=${seed}&nologo=true&model=turbo`
  ];
  for (const url of urls) {
    try {
      const res = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 32000,
        headers: { 'User-Agent': 'ViperBot/23.0' }
      });
      const buf = Buffer.from(res.data);
      if (buf && buf.length > 4500) {
        return { buffer: buf, usouIA: true, promptUsado: promptMelhorado };
      }
    } catch (e) {
      console.log('[IA IMG AVISO]', e.message);
    }
  }
  try {
    const { gerarCardEspecialV20 } = require('./socialTemplates');
    const fb = await gerarCardEspecialV20({
      cabecalho: 'ARTE GERADA · VIPERBOT IA',
      titulo: promptOriginal.slice(0, 32),
      subtitulo: 'Visual estilizado local (servidor de imagem ocupado)',
      detalhes: ['Prompt: ' + promptOriginal.slice(0, 50), 'Tente novamente em alguns segundos para render Flux HD!'],
      cor1: '#0f172a', cor2: '#134e4a', accent: '#48f5c7'
    });
    return { buffer: fb, usouIA: false, promptUsado: promptOriginal };
  } catch {
    return { buffer: null, usouIA: false, promptUsado: promptOriginal };
  }
}

module.exports = {
  PERSONALIDADES_KWAMI,
  chamarLLMReal,
  gerarDialogoKwamiIA,
  gerarRespostaIAGeral,
  gerarImagemIA,
  avaliarTomMensagem,
  salvarChaveIA,
  lerApiConfigVivo
};
