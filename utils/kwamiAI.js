const axios = require('axios');
const fs = require('fs');
const path = require('path');
const apiConfig = require('../api/config.json');
const kwData = require('../data/kwamis_db.json');

const CONFIG_PATH = path.join(__dirname, '..', 'api', 'config.json');
const KWAMI_BY_ID = new Map(kwData.kwamis.map(k => [k.id.toLowerCase(), k]));

// Memória curta de conversa por usuário+kwami (últimos 8 turnos!)
const memoriaConversa = new Map();
const ultimasEscolhasKw = new Map();
function escolherSemRepetirKw(chave, arr) {
  if (!Array.isArray(arr) || !arr.length) return '';
  if (arr.length === 1) return arr[0];
  const hist = ultimasEscolhasKw.get(chave) || [];
  let cands = arr.map((_, i) => i).filter(i => !hist.includes(i));
  if (!cands.length) {
    cands = arr.map((_, i) => i).filter(i => i !== hist[hist.length - 1]);
    ultimasEscolhasKw.set(chave, []);
  }
  const idx = cands[Math.floor(Math.random() * cands.length)];
  ultimasEscolhasKw.set(chave, [...(ultimasEscolhasKw.get(chave) || []), idx].slice(-Math.min(4, arr.length - 1)));
  return arr[idx];
}

function avaliarVinculoLocal(msgOriginal, kw) {
  const low = String(msgOriginal || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/odeio|idiota|inutil|cala a boca|cale a boca|lixo|horrivel|terrivel|burro|chato|irritante|some|mando|obedec|imobiliz/.test(low)) {
    return { deltaVinculo: -6, motivoVinculo: 'Fala rude ou agressiva deixou o Kwami chateado' };
  }
  if (/amo|obrigad|valeu|fofo|lindo|melhor kwami|desculpa|carinho|abraco|gentil|amigo|parceir|confio|orgulho|saudade/.test(low)) {
    return { deltaVinculo: 6, motivoVinculo: 'Carinho e gentileza fortaleceram o vínculo!' };
  }
  const comNorm = String(kw?.comida || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/comer|comida|lanche|queijo|macaron|morango|mel|cookie|uva|cenoura|banana|biscoito/.test(low) || (comNorm && low.includes(comNorm.split(' ')[0]))) {
    return { deltaVinculo: 5, motivoVinculo: 'Lembrou do lanche do Kwami!' };
  }
  if (/triste|desabaf|ajuda|conselho|juntos|proteger|equipe|plano|melodia|musica/.test(low)) {
    return { deltaVinculo: 4, motivoVinculo: 'Conversa sincera aproximou vocês!' };
  }
  return { deltaVinculo: 2, motivoVinculo: 'Boa conversa aumentou a sintonia!' };
}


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
  const key = process.env.IA_API_KEY || process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || cfg.iaApiKey || '';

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
    const temaCurto = raw.replace(/[?!.]+$/g, '').slice(0, 48);
    const opcoesPergunta = id === 'plagg'
      ? [
          `Olha, ${pushName}, sobre "${temaCurto}": faz o que der menos dor de cabeça e mais tempo livre pra comer ${kw.comida}!`,
          `Minha opinião de ser cósmico milenar? Vai sem pensar demais, ${pushName} — no máximo a gente resolve no improviso!`,
          `Se eu fosse você, ${pushName}, escolhia a opção mais divertida e menos chata. Regra número 1 do Plagg!`
        ]
      : id === 'sass'
        ? [
            `Ssss... pensando com calma no que você perguntou, ${pushName}: escute qual escolha mantém sua melodia em paz mesmo depois que a poeira baixar.`,
            `Se fosse um compasso musical, ${pushName}, eu pausaria um segundo antes de responder — a intuição quase sempre mostra a nota certa no silêncio.`,
            `Mesmo sem girar a Segunda Chance, ${pushName}, olhe qual caminho te faria olhar pra trás com orgulho amanhã.`
          ]
        : [
            voz(`sobre isso, ${pushName}: avalia com calma qual opção combina mais com o que você realmente quer agora — sem pressão dos outros!`),
            voz(`boa pergunta, ${pushName}! Às vezes testar o primeiro passo já responde metade da dúvida — e eu tô aqui com a energia de ${kw.conceito} pra te apoiar!`),
            voz(`se eu estivesse no seu lugar, ${pushName}, ouviria tanto a cabeça quanto o coração antes de fechar essa escolha!`),
            voz(`curioso você perguntar isso agora, ${pushName}... no fundo acho que você já sabe qual lado pesa mais, só queria confirmar em voz alta!`)
          ];
    const acoesPerg = [
      `${kw.nome} apoia o queixo nas mãozinhas flutuando pensativo sobre a pergunta de ${pushName}`,
      `${kw.nome} gira devagar no ar ponderando cada detalhe do que ${pushName} perguntou`,
      `${kw.nome} inclina a cabecinha atento, olhando direto nos olhos de ${pushName}`
    ];
    const posPerg = [
      `${kw.nome} sorri sereno aguardando o que ${pushName} vai decidir`,
      `${kw.nome} faz um leve aceno de confiança flutuando perto do seu ombro`,
      `${kw.nome} pisca encorajando ${pushName} a seguir com firmeza`
    ];
    return {
      acao: escolherSemRepetirKw(`ac_q_${id}`, acoesPerg),
      fala: escolherSemRepetirKw(`fl_q_${id}_${pushName}`, opcoesPergunta),
      posFala: escolherSemRepetirKw(`ps_q_${id}`, posPerg),
      pensamento: escolherSemRepetirKw(`pn_q_${id}`, [
        `No fundo ${pushName} tem a clareza certa pra decidir`,
        `Adoro quando ${pushName} confia em mim pra pensar junto`,
        `Com um pouco de calma tudo se encaixa`
      ])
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
    `3) NUNCA repita falas anteriores (${historico.filter(h => h.role === 'assistant').map(h => h.content.slice(0, 60)).slice(-3).join(' | ') || 'nenhuma'}). Seja criativo e específico!\n` +
    `4) Avalie o tom de ${pushName} com você e defina "deltaVinculo" (número inteiro de -8 a +8: positivo se foi gentil/carinhoso/legal/criativo, negativo se foi grosso/rude/ameaçador).\n` +
    `5) Responda APENAS um JSON puro válido (sem crases/markdown) neste formato:\n` +
    `{"acao":"ação curta de ${kw.nome}","fala":"resposta direta e natural na voz de ${kw.nome}","posFala":"ação curta após falar","pensamento":"pensamento interno curto","deltaVinculo":4,"motivoVinculo":"motivo curto"}`;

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
            deltaVinculo: Math.max(-8, Math.min(10, parseInt(parsed.deltaVinculo, 10) || avaliarVinculoLocal(msgLimpa, kw).deltaVinculo)),
            motivoVinculo: String(parsed.motivoVinculo || avaliarVinculoLocal(msgLimpa, kw).motivoVinculo),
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
  const av = avaliarVinculoLocal(msgLimpa, kw);
  return { ...fb, ...av, usouIA: false };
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
  lerApiConfigVivo,
  avaliarVinculoLocal
};
