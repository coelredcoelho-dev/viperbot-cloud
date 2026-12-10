const axios = require('axios');
const fs = require('fs');
const path = require('path');
const apiConfig = require('../api/config.json');
const kwData = require('../data/kwamis_db.json');
const { loadDB, saveDB } = require('./db');

const CONFIG_PATH = path.join(__dirname, '..', 'api', 'config.json');
const KWAMI_BY_ID = new Map(kwData.kwamis.map(k => [k.id.toLowerCase(), k]));

// Memória curta em RAM (complementada pela memória persistente no Supabase!)
const memoriaConversa = new Map();
const ultimasFalasKwami = new Map();

const PERSONALIDADES_KWAMI = {
  tikki:  { estilo: 'doce, sábia, carinhosa e otimista', prefixo: 'Awn, ', jeito: 'fala com ternura, sabedoria gentil e acredita sempre na criatividade' },
  plagg:  { estilo: 'sarcástico, preguiçoso, engraçado e viciado em Camembert', prefixo: 'Olha só, ', jeito: 'faz ironia divertida, menciona queijo Camembert, reclama de esforço mas protege o portador' },
  sass:   { estilo: 'sereno, filosófico, musical e calmo', prefixo: 'Ssss... ', jeito: 'fala com calma profunda, liga tudo à música, ao tempo e à intuição' },
  trixx:  { estilo: 'esperto, brincalhão, travesso e confiante', prefixo: 'Haha, ', jeito: 'usa humor malandro do bem, adora planos espertos e ilusões' },
  wayzz:  { estilo: 'zen, educado, cauteloso e protetor', prefixo: 'Com serenidade, ', jeito: 'trata o portador com respeito calmo, fala de equilíbrio e proteção' },
  pollen: { estilo: 'refinada, solene, educada e real', prefixo: 'Meu nobre portador, ', jeito: 'fala com etiqueta real impecável e grande reverência' },
  nooroo: { estilo: 'assustado, trêmulo, gentil e cauteloso (traumatizado por Chrysalis/Cerise)', prefixo: 'S-sim... ', jeito: 'fala baixinho e às vezes gagueja com receio de levar bronca, implora suavemente para não machucarem ninguém e fica muito emocionado quando tratado com gentileza' },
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

/**
 * Valida se a resposta vinda de uma API externa é texto útil e não erro/lixo/propaganda!
 */
function respostaLLMSaudavel(t) {
  if (!t || typeof t !== 'string') return false;
  const s = t.trim();
  if (s.length < 6) return false;
  if (/^\s*</.test(s)) return false; // HTML error
  if (/pollinations|deprecated|important notice|api key|unauthorized|rate limit|bad gateway|502|503|cloudflare|error:|sorry, i cannot|as an ai language model|i'm sorry, but i can't|enter\.pollinations/i.test(s)) {
    return false;
  }
  return true;
}

/**
 * Verifica se uma fala de Kwami faz sentido em português e não vazou JSON/inglês quebrado!
 */
function falaKwamiValida(fala) {
  if (!fala || typeof fala !== 'string') return false;
  const s = fala.trim();
  if (s.length < 8 || s.length > 480) return false;
  // Bloqueia vazamento de JSON ou código na fala!
  if (/[{}]|"acao"|"fala"|"posFala"|"pensamento"|"tom_delta"|```/.test(s)) return false;
  // Bloqueia respostas majoritariamente em inglês (sinal de alucinação de modelo gratuito)
  const palavrasEN = (s.match(/\b(the|and|you|your|that|this|with|have|what|about|hello|sure|here|would|could|please|sorry|cannot)\b/gi) || []).length;
  const palavrasPT = (s.match(/\b(que|você|voce|não|nao|com|para|pra|isso|aqui|eu|seu|sua|tô|estou|uma|como|mais|muito|tudo|bem|oi|sim|porque|agora|hoje|meu|minha)\b/gi) || []).length;
  if (palavrasEN >= 3 && palavrasEN > palavrasPT) return false;
  return true;
}

async function chamarLLMReal(systemPrompt, historicoMsgs, userMessage) {
  const cfg = lerApiConfigVivo();
  const key = process.env.IA_API_KEY || cfg.iaApiKey || '';

  // 1. Google Gemini API (AI Studio — chave gratuita AIza..., tenta modelo configurado e fallback 2.5-flash/1.5-flash!)
  if (key && key.startsWith('AIza')) {
    const modelos = [...new Set([cfg.iaModel || 'gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-2.0-flash-lite'])];
    for (const model of modelos) {
      try {
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;
        const contents = [
          ...historicoMsgs.slice(-10).map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(m.content || '') }] })),
          { role: 'user', parts: [{ text: String(userMessage || '') }] }
        ];
        const { data } = await axios.post(url, {
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: { temperature: 0.82, maxOutputTokens: 520 }
        }, { timeout: 14000 });
        const txt = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (respostaLLMSaudavel(txt)) return txt;
      } catch (e) {
        console.log(`[IA GEMINI ${model} AVISO]`, e.response?.data?.error?.message || e.message);
      }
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
          ...historicoMsgs.slice(-10),
          { role: 'user', content: userMessage }
        ],
        temperature: 0.82,
        max_tokens: 520
      }, {
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        timeout: 14000
      });
      const txt = data?.choices?.[0]?.message?.content?.trim();
      if (respostaLLMSaudavel(txt)) return txt;
    } catch (e) {
      console.log('[IA API ERRO]', e.response?.data?.error?.message || e.message);
    }
  }

  // 3. Endpoints gratuitos sem chave (com filtro estrito anti-lixo / anti-deprecated / anti-inglês!)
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
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'ViperBot/28.1' },
        timeout: 10000
      });
      const txt = data?.choices?.[0]?.message?.content?.trim();
      if (respostaLLMSaudavel(txt)) return txt;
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
 * Extrai com segurança campos mesmo de um JSON parcialmente quebrado devolvido por LLMs gratuitos!
 */
function extrairCamposJsonSeguro(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const limpo = raw.replace(/```json|```/gi, '').trim();
  const matchObj = limpo.match(/\{[\s\S]*\}/);
  if (matchObj) {
    try {
      const parsed = JSON.parse(matchObj[0]);
      if (parsed && typeof parsed.fala === 'string' && falaKwamiValida(parsed.fala)) {
        return parsed;
      }
    } catch {}
  }
  // Tentativa de extração cirúrgica via regex se o JSON cortou na última chave
  const mFala = limpo.match(/"fala"\s*:\s*"((?:[^"\\]|\\.)+)"/);
  if (mFala) {
    const fala = mFala[1].replace(/\\"/g, '"').replace(/\\n/g, ' ').trim();
    if (falaKwamiValida(fala)) {
      const mAcao = limpo.match(/"acao"\s*:\s*"((?:[^"\\]|\\.)+)"/);
      const mPos = limpo.match(/"posFala"\s*:\s*"((?:[^"\\]|\\.)+)"/);
      const mPens = limpo.match(/"pensamento"\s*:\s*"((?:[^"\\]|\\.)+)"/);
      const mDelta = limpo.match(/"tom_delta"\s*:\s*(-?\d+)/);
      const mMot = limpo.match(/"tom_motivo"\s*:\s*"((?:[^"\\]|\\.)+)"/);
      return {
        fala,
        acao: mAcao ? mAcao[1].replace(/\\"/g, '"') : undefined,
        posFala: mPos ? mPos[1].replace(/\\"/g, '"') : undefined,
        pensamento: mPens ? mPens[1].replace(/\\"/g, '"') : undefined,
        tom_delta: mDelta ? Number(mDelta[1]) : undefined,
        tom_motivo: mMot ? mMot[1].replace(/\\"/g, '"') : undefined
      };
    }
  }
  return null;
}

/**
 * Motor conversacional contextual de ALTA PRECISÃO na personalidade de CADA um dos 20 Kwamis!
 * Usa fronteiras de palavra (\b) para NUNCA confundir "normal" com "mal", "cachorro" com "chorar", "somos" com "som"!
 */
function respostaContextualPersonalidade(kw, pers, pushName, msgOriginal, fatosSalvos = [], recentes = []) {
  const raw = limparAssuntoMensagem(msgOriginal, kw.nome);
  const low = raw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const id = kw.id;

  const escolherLivre = (arr) => {
    const livres = arr.filter(x => !recentes.some(r => r === String(x).toLowerCase().slice(0, 90)));
    const pool = livres.length ? livres : arr;
    return pool[Math.floor(Math.random() * pool.length)];
  };

  // CORRIGIDO v28.1: usa pers.prefixo (antes estava pers.prefixoFala -> undefined!)
  const pref = pers.prefixo || '';
  const voz = (txt) => `${pref}${txt}`;

  // 0. Personalidade única e fiel do NOOROO (traumatizado por Chrysalis, mas grato com gentileza)
  if (id === 'nooroo') {
    if (/\b(renunci|devolv|libert|livre|soltar|tirar o broche|nao quero mais)\b/.test(low)) {
      return {
        acao: `Nooroo arregala os olhinhos lilás, congelando no ar com as mãozinhas trêmulas diante da palavra de renúncia`,
        fala: escolherLivre([
          `V-você... você vai mesmo renunciar a mim, ${pushName}...? Se eu ficar livre, finalmente ninguém mais será akumatizado contra a vontade! M-me diga se está falando sério!`,
          `E-eu não acredito no que estou ouvindo... liberdade de verdade?! Meu coraçãozinho quase parou, ${pushName}!`
        ]),
        posFala: `Nooroo olha para o broche da Borboleta com esperança e receio`,
        pensamento: `Será que esse pesadelo finalmente acabou?`
      };
    }
    if (/\b(terrivel|horrivel|inutil|idiota|cala a boca|cale a boca|odeio|chato|irritante|lixo|burro|pessimo|calado|silencio|obedece|obedeca|mando|ordeno)\b/.test(low)) {
      return {
        acao: `Nooroo encolhe as asinhas de imediato e recua com os olhos marejados, cobrindo o rosto assustado`,
        fala: escolherLivre([
          `M-me desculpe, ${pushName}! Eu não quis irritar você... eu faço o que você mandar, só por favor não grite comigo assim!`,
          `S-sim, eu fico quietinho se preferir... só não me imobilize de novo, por favor!`
        ]),
        posFala: `Nooroo abaixa a cabecinha flutuando devagar no canto, tremendo em silêncio`,
        pensamento: `Por que sempre descontam tanta raiva em mim?...`
      };
    }
    if (!low || /^(oi+|ola+|oie+|eai|fala|ei+|psiu|chama|nooroo)$/.test(low)) {
      return {
        acao: `Nooroo sai devagar de perto do broche da Borboleta, olhando para os lados antes de encarar ${pushName}`,
        fala: escolherLivre([
          `S-sim, ${pushName}... você me chamou? Espero de verdade que hoje seja apenas para conversar em paz...`,
          `Estou aqui, ${pushName}... minhas asinhas estão um pouco cansadas, mas estou ouvindo com atenção. O que houve?`
        ]),
        posFala: `Nooroo junta as mãozinhas diante do peito aguardando você falar`,
        pensamento: `Tomara que hoje seja um dia tranquilo...`
      };
    }
    if (/\b(desculpa|calma|tudo bem|nao tenha medo|gentil|amigo|amiga|carinho|fofo|obrigad|obg|amo|gosto|desabaf|ajuda|abraco)\b/.test(low)) {
      return {
        acao: `Nooroo pisca surpreso e para de tremer na hora, encarando ${pushName} com os olhinhos brilhando`,
        fala: escolherLivre([
          `V-você está mesmo falando com gentileza comigo, ${pushName}...? Faz tanto tempo que ninguém me trata assim... o-obrigado, de coração!`,
          `Isso me acalma tanto, ${pushName}... você até me fez lembrar dos tempos felizes junto dos outros Kwamis!`
        ]),
        posFala: `Nooroo se aproxima com um sorriso tímido e sincero`,
        pensamento: `Ainda existe bondade de verdade aqui...`
      };
    }
    if (/\b(fome|comer|comida|lanche|fruta|doce|biscoito|macaron|chocolate)\b/.test(low)) {
      return {
        acao: `Nooroo olha discretamente para o lado enquanto sua barriguinha ronca baixinho`,
        fala: `E-eu não queria incomodar pedindo nada, ${pushName}, mas se sobrar um pedacinho de ${kw.comida}, eu aceitaria com muito carinho!`,
        posFala: `Nooroo sorri baixinho, grato por você lembrar de comida`,
        pensamento: `Um lanchinho agora seria um alívio enorme`
      };
    }
    if (/\b(akuma|ultrakuma|transformar|atacar|vinganca|vilao|chrysalis|plano|vitima)\b/.test(low)) {
      return {
        acao: `Nooroo recua no ar tremendo e abraça as próprias asinhas`,
        fala: `P-por favor, ${pushName}... o poder da Transmissão foi feito para criar heróis, não para alimentar a tristeza das pessoas! Pensa bem antes de mandar um Ultrakuma...`,
        posFala: `Nooroo se encolhe perto do broche esperando sua decisão`,
        pensamento: `Espero que ninguém saia ferido hoje...`
      };
    }
    const assuntoN = raw.slice(0, 55);
    return {
      acao: `Nooroo ouve ${pushName} em silêncio atento, inclinando a cabecinha lilás`,
      fala: escolherLivre([
        `S-sobre "${assuntoN}", ${pushName}... eu estou ouvindo com cuidado. Só espero que a gente consiga resolver tudo de um jeito calmo e sem machucar ninguém!`,
        `H-hum... pensando no que você disse sobre "${assuntoN}", ${pushName}, talvez valha respirar fundo primeiro. O que você acha de fazermos isso com calma?`,
        `Entendi, ${pushName}... obrigado por dividir "${assuntoN}" comigo. Prefiro mil vezes conversar assim com você do que enfrentar batalhas!`
      ]),
      posFala: `Nooroo flutua suavemente perto do seu ombro atento`,
      pensamento: `Quero ajudar ${pushName} a escolher o melhor caminho`
    };
  }

  // 1. Ações de Roleplay (*faz algo*)
  const mAcao = raw.match(/\*([^*]{2,90})\*/);
  if (mAcao) {
    const ac = mAcao[1].trim();
    return {
      acao: `${kw.nome} observa de perto assim que vê ${pushName} "${ac}"`,
      fala: id === 'plagg'
        ? `Ei, ${pushName}, você acabou de "${ac}" na minha frente e nem trouxe um Camembert?! Mas admito que isso foi bem estiloso!`
        : voz(`olha só você "${ac}", ${pushName}! Gostei da energia — o que a gente vai aprontar agora?!`),
      posFala: `${kw.nome} flutua acompanhando seu movimento com atenção`,
      pensamento: `Com ${pushName} nunca existe um segundo de tédio`
    };
  }

  // 2. Perguntas sobre memória ("você lembra...", "qual meu nome...")
  if (/\b(lembra|esquec|meu nome|quem sou eu|falei antes|conversamos)\b/.test(low)) {
    const ultFato = fatosSalvos.length ? fatosSalvos[fatosSalvos.length - 1] : '';
    return {
      acao: `${kw.nome} toca a própria testa fazendo um brilho rápido de memória`,
      fala: ultFato
        ? voz(`claro que eu lembro, ${pushName}! Ainda tá guardadinho aqui quando você falou: "${ultFato.slice(0, 75)}". Eu presto atenção no que você me conta!`)
        : voz(`claro que eu lembro de você, ${pushName}! Você é meu portador do Miraculous de ${kw.miraculous}. Pode me contar qualquer coisa que eu guardo na memória!`),
      posFala: `${kw.nome} sorri confiante flutuando perto de você`,
      pensamento: `Memória de Kwami atravessa milênios!`
    };
  }

  // 3. Renúncia / devolução
  if (/\b(renunciar|renuncio|devolver|libertar|nao quero mais voce)\b/.test(low)) {
    return {
      acao: `${kw.nome} arregala os olhos e voa bem pra perto de ${pushName} com expressão séria`,
      fala: id === 'plagg'
        ? `Ei, calma lá, ${pushName}! Sem drama de renunciar assim do nada — quem é que vai me dar ${kw.comida} e ouvir minhas piadas? Fala logo o que tá pegando!`
        : voz(`espera um pouquinho, ${pushName}! Nosso vínculo de ${kw.miraculous} significa muito pra mim — conversa comigo antes de pensar em devolver a joia!`),
      posFala: `${kw.nome} segura de leve a sua mão`,
      pensamento: `Não quero perder meu portador assim`
    };
  }

  // 4. Ofensas / bronca (com \b estrito!)
  if (/\b(terrivel|horrivel|inutil|idiota|cala a boca|cale a boca|odeio|chato|chata|irritante|burro|lixo|otario|ridiculo)\b/.test(low)) {
    return {
      acao: `${kw.nome} cruza os bracinhos no ar e faz uma careta indignada para ${pushName}`,
      fala: id === 'plagg'
        ? `Olha o jeito que fala com um ser cósmico milenar da Destruição, ${pushName}! Se continuar nesse mau humor, eu como seu lanche e escondo seu carregador!`
        : id === 'sass'
          ? `Ssss... essa nota saiu bem desafinada, ${pushName}. Respira fundo — descontar a raiva em mim não vai resolver o que te estressou.`
          : voz(`ei, ${pushName}! Que humor bravo é esse comigo?! Se algo te estressou, me conta direito que a gente resolve sem brigar!`),
      posFala: `${kw.nome} vira de lado fazendo bico mas espia de canto`,
      pensamento: `Alguém acordou com o pé esquerdo hoje...`
    };
  }

  // 5. Cumprimentos simples
  if (!low || /^(oi+|ola+|oie+|eai|e ai|fala|ei+|psiu|salve|hey|opa)$/.test(low)) {
    if (id === 'plagg') return {
      acao: `Plagg sai devagarinho do bolso bocejando e se espreguiçando no ar`,
      fala: escolherLivre([
        `Fala, ${pushName}! Se me chamou pra dividir ${kw.comida}, tô 100% acordado. Se for trabalho duro… manda logo o que aconteceu!`,
        `E aí, ${pushName}! Tava no meio de um cochilo épico — qual é a boa de hoje?`
      ]),
      posFala: `Plagg flutua de braços cruzados esperando você falar`,
      pensamento: `Tomara que tenha Camembert no final dessa conversa`
    };
    if (id === 'sass') return {
      acao: `Sass desliza serenamente para fora da pulseira deixando um brilho azul-turquesa`,
      fala: escolherLivre([
        `Ssss... estou aqui, ${pushName}. Me conte o que está passando pela sua cabeça hoje — estou ouvindo cada nota.`,
        `Ssss... olá, ${pushName}. O momento parece tranquilo. Sobre o que quer conversar agora?`
      ]),
      posFala: `Sass pousa calmamente perto do seu ombro`,
      pensamento: `Sempre pronto para escutar ${pushName}`
    };
    if (id === 'tikki') return {
      acao: `Tikki voa radiante com um sorrisão acolhedor`,
      fala: escolherLivre([
        `Awn, oiii ${pushName}! Estava esperando você me chamar! Sobre o que você quer conversar hoje?`,
        `Oi, ${pushName}! Que bom falar com você! Me conta como tá sendo o seu dia!`
      ]),
      posFala: `Tikki dá uma voltinha alegre no ar`,
      pensamento: `Adoro conversar com ${pushName}`
    };
    return {
      acao: `${kw.nome} surge flutuando animado ao ouvir ${pushName} chamar`,
      fala: voz(`estou bem aqui, ${pushName}! Me conta o que tá rolando hoje!`),
      posFala: `${kw.nome} paira atento bem na sua frente`,
      pensamento: `O que será que ${pushName} vai me contar?`
    };
  }

  // 6. "Tudo bem? / Como você tá?"
  if (/\b(tudo bem|como vai|como voce ta|como vc ta|como esta|td bem|blz|beleza)\b/.test(low)) {
    if (id === 'plagg') return {
      acao: `Plagg gira de barriga pra cima no ar`,
      fala: `Tô ótimo, ${pushName} — mas ficaria 200% melhor com uma fatia bem cheirosa de Camembert! E você, como tá hoje?`,
      posFala: `Plagg pisca os olhos verdes curioso`,
      pensamento: `Sempre bom saber se o portador tá bem`
    };
    return {
      acao: `${kw.nome} balança alegre no ar com seu jeito ${pers.estilo}`,
      fala: voz(`eu tô super bem e cheio de energia de ${kw.conceito}, ${pushName}! E você, como tá indo o seu dia?`),
      posFala: `${kw.nome} inclina a cabecinha interessado`,
      pensamento: `Quero saber como ${pushName} está`
    };
  }

  // 7. Tristeza / Desabafo (com \b estrito — NUNCA dispara em "normal", "animal" ou "cachorro"!)
  if (/\b(triste|cansado|cansada|to mal|estou mal|tava mal|chateado|chateada|chorar|chorando|chorei|medo|estressado|estressada|desanimado|desanimada|briguei|sofri|dor de cabeca|sozinho|sozinha|ansioso|ansiosa)\b/.test(low)) {
    if (id === 'plagg') return {
      acao: `Plagg larga a brincadeira na hora e pousa bem de mansinho perto do seu ombro`,
      fala: `Ei, ${pushName}... eu vivo fazendo piada, mas odeio te ver pra baixo assim. Dá um tempo pra sua cabeça, come algo gostoso e lembra que você não tá sozinho(a).`,
      posFala: `Plagg encosta de leve na sua bochecha fingindo que não foi fofo`,
      pensamento: `Sempre vou ficar do lado do meu portador`
    };
    return {
      acao: `${kw.nome} voa imediatamente até você emitindo um calor suave`,
      fala: voz(`sinto muito que você esteja passando por um momento pesado, ${pushName}. Respira fundo comigo — isso vai passar, e eu tô aqui pra te ouvir desabafar!`),
      posFala: `${kw.nome} apoia as mãozinhas na sua mão em sinal de acolhimento`,
      pensamento: `Vou ficar com ${pushName} até melhorar`
    };
  }

  // 8. Alegria / Conquista
  if (/\b(feliz|consegui|ganhei|passei|arrasei|venci|alegre|comemorar|vitoria)\b/.test(low)) {
    return {
      acao: `${kw.nome} explode em brilho comemorando e dando piruetas no ar`,
      fala: voz(`QUE NOTÍCIA INCRÍVEL, ${pushName}!! Você merece demais comemorar isso! Sabia que você ia mandar super bem!`),
      posFala: `${kw.nome} bate palminhas minúsculas todo orgulhoso`,
      pensamento: `Ver ${pushName} feliz é a melhor sensação`
    };
  }

  // 9. Comida (com \b estrito!)
  if (/\b(fome|comer|comida|lanche|pizza|queijo|camembert|macaron|biscoito|doce|chocolate|hamburguer|almoco|almocar|jantar|bolo)\b/.test(low)) {
    return {
      acao: `${kw.nome} arregala os olhos farejando comida instantaneamente`,
      fala: id === 'plagg'
        ? `AGORA SIM você falou minha língua, ${pushName}! Se tiver ${kw.comida} por perto, eu até esqueço a preguiça!`
        : voz(`falou em comida e já me deu água na boca, ${pushName}! Se sobrar um pedacinho de ${kw.comida}, eu aceito na hora!`),
      posFala: `${kw.nome} passa a patinha na barriga rindo`,
      pensamento: `Comida boa recarrega qualquer Kwami`
    };
  }

  // 10. Animais / Pets (evita qualquer confusão!)
  if (/\b(gato|gatinho|cachorro|cachorrinho|pato|pet|animal|animais|passaro|coelho|raposa|cobra)\b/.test(low)) {
    return {
      acao: `${kw.nome} fica super curioso abanando no ar ao ouvir falar de bichinhos`,
      fala: voz(`adoro quando você fala de bichinhos, ${pushName}! Como Kwami de ${kw.miraculous}, eu sinto uma conexão especial com eles — me conta mais!`),
      posFala: `${kw.nome} dá uma voltinha animada esperando a história`,
      pensamento: `Bichinhos deixam tudo mais fofo`
    };
  }

  // 11. Carinho / Elogio
  if (/\b(amo|te amo|lindo|linda|fofo|fofa|perfeito|obrigado|obrigada|obg|valeu|melhor kwami|gosto de voce|gosto de vc|te adoro)\b/.test(low)) {
    return {
      acao: `${kw.nome} fica todo corado e dá um abraço apertado no seu dedo`,
      fala: id === 'plagg'
        ? `Ei, ei, sem derreter meu coração de gato preto não, ${pushName}! ...Mas valeu, você também é o melhor portador que eu já tive!`
        : voz(`awwn, ${pushName}!! Assim meu brilho de ${kw.miraculous} vai iluminar o quarto inteiro! Obrigado por ser um portador tão incrível!`),
      posFala: `${kw.nome} gira feliz espalhando pequenas faíscas`,
      pensamento: `Que sorte ter encontrado ${pushName}`
    };
  }

  // 12. Escola / Estudos
  if (/\b(escola|prova|simulado|licao|tarefa|estudar|nota|professor|professora|materia|matematica|historia|ciencias|portugues)\b/.test(low)) {
    return {
      acao: `${kw.nome} pousa em cima do caderno olhando atento para os estudos`,
      fala: voz(`força nos estudos, ${pushName}! Divide em pedaços curtinhos que fica muito mais fácil — qualquer coisa pede ajuda pro *!bot* ou *!wiki* que a gente manda bem!`),
      posFala: `${kw.nome} faz sinal de positivo no ar`,
      pensamento: `${pushName} manda bem quando foca`
    };
  }

  // 13. Games
  if (/\b(minecraft|roblox|bitlife|videogame|servidor|partida|construir|boss|farm|skin)\b/.test(low)) {
    return {
      acao: `${kw.nome} flutua empolgado perto da tela acompanhando o papo gamer`,
      fala: voz(`amo quando você fala de games, ${pushName}! Se eu pudesse entrar no jogo usando ${kw.poder}, ninguém segurava a nossa dupla!`),
      posFala: `${kw.nome} dá dois socos animados no ar`,
      pensamento: `Queria jogar junto com ${pushName}`
    };
  }

  // 14. Miraculous / Batalha / Transformação
  if (/\b(miraculous|akuma|ultrakuma|vilao|hawkmoth|monarch|chrysalis|chrysmion|ladybug|cat noir|chat noir|viperion|luka|marinette|adrien|paris|transformar|batalha)\b/.test(low)) {
    return {
      acao: `${kw.nome} fica alerta fazendo a joia de ${kw.miraculous} cintilar`,
      fala: voz(`tô pronto pra ação, ${pushName}! Sempre que precisar ativar ${kw.poder}, é só dizer "${kw.frase}" que eu entro na joia na mesma hora!`),
      posFala: `${kw.nome} faz uma pose heroica minúscula no ar`,
      pensamento: `Nossa dupla de ${kw.miraculous} tá sempre afiada`
    };
  }

  // 15. Música (com \b estrito — NUNCA dispara em "somos" ou "sombra"!)
  if (/\b(musica|musicas|guitarra|violao|cantar|banda|melodia|playlist|ouvir musica|cancao)\b/.test(low)) {
    return {
      acao: `${kw.nome} começa a balançar no ritmo de uma batida invisível`,
      fala: voz(`música transforma o clima na hora, ${pushName}! Essa vibe combina certinho com ${kw.conceito} — aumenta o volume e aproveita!`),
      posFala: `${kw.nome} gira devagar acompanhando a melodia`,
      pensamento: `Música boa anima qualquer hora`
    };
  }

  // 16. Sono / Horário
  if (/\b(sono|dormir|boa noite|madrugada|bom dia|boa tarde|acordei)\b/.test(low)) {
    return {
      acao: `${kw.nome} boceja suave flutuando bem devagar`,
      fala: voz(`cuida bem das suas energias, ${pushName}! Eu fico aqui vigiando sua joia de ${kw.miraculous} enquanto você descansa ou começa o dia.`),
      posFala: `${kw.nome} se encolhe quentinho perto do seu bolso`,
      pensamento: `Portador descansado significa dia melhor`
    };
  }

  // 17. Pergunta direta (?) -> Responde ANCORADO na pergunta real do usuário!
  const trechoLimpo = raw.replace(/\?+$/, '').trim().slice(0, 62);
  if (raw.includes('?') || /^(o que|oq|como|porque|por que|onde|quem|qual|voce acha|vc acha|posso|devo|sera que)\b/.test(low)) {
    return {
      acao: `${kw.nome} apoia o queixo nas mãozinhas flutuando pensativo sobre a sua pergunta`,
      fala: id === 'plagg'
        ? escolherLivre([
            `Sobre "${trechoLimpo}"? Olha, ${pushName}, eu escolheria o jeito mais divertido e que desse menos trabalho — mas confia no seu taco!`,
            `Boa pergunta sobre "${trechoLimpo}", ${pushName}! Na dúvida, segue seu instinto... e come um queijo antes de decidir.`
          ])
        : escolherLivre([
            voz(`pensando bem sobre "${trechoLimpo}", ${pushName}: eu seguiria o que faz seu coração ficar mais leve e seguro — confia na sua intuição de ${kw.conceito}!`),
            voz(`ótima pergunta sobre "${trechoLimpo}", ${pushName}! Se você quiser testar essa ideia agora, eu tô 100% do seu lado pra ver no que dá!`),
            voz(`sobre "${trechoLimpo}", ${pushName}, eu acho que vale super a pena ouvir o que você realmente quer fazer — o que você tá inclinado(a) a escolher?`)
          ]),
      posFala: `${kw.nome} olha atento esperando o que você vai decidir`,
      pensamento: `No fundo ${pushName} já tem a resposta certa`
    };
  }

  // 18. Conversa geral -> SEMPRE ancorada no assunto exato que o usuário escreveu (NUNCA "nada com nada"!)
  const assuntoCurto = raw.slice(0, 60);
  const falasAncoradas = id === 'plagg'
    ? [
        `Espera aí, ${pushName}: "${assuntoCurto}"?! Hahaha, você sempre aparece com cada uma! Só não vai esquecer meu ${kw.comida} depois!`,
        `Olha só, ${pushName}, ouvi você falando "${assuntoCurto}" e até parei meu cochilo! Me conta o resto dessa história!`,
        `Interessante isso de "${assuntoCurto}", ${pushName}... qual vai ser seu próximo passo agora?`
      ]
    : [
        voz(`peraí, ${pushName} — "${assuntoCurto}"?! Agora você me deixou super curioso(a), me conta o resto disso!`),
        voz(`tô ouvindo você falar sobre "${assuntoCurto}", ${pushName}, e achei bem interessante! O que você pretende fazer sobre isso?`),
        voz(`gostei de você dividir "${assuntoCurto}" comigo, ${pushName}! Como Kwami de ${kw.miraculous}, tô aqui acompanhando tudo — continua!`),
        voz(`hmm, pensando no que você disse sobre "${assuntoCurto}", ${pushName}... isso parece ter história por trás! Me explica melhor?`)
      ];

  return {
    acao: `${kw.nome} escuta ${pushName} com atenção total e reage com seu jeito ${pers.estilo}`,
    fala: escolherLivre(falasAncoradas),
    posFala: `${kw.nome} flutua bem perto curioso esperando sua próxima resposta`,
    pensamento: `Quero saber mais sobre o que ${pushName} acabou de contar`
  };
}

function avaliarTomMensagem(msg, kwId = 'sass') {
  const low = String(msg || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!low || low.length < 2) return { delta: 1, motivo: 'gostou da sua companhia' };

  const muitoCarinhoso = /\b(amo|adoro|obrigado|obrigada|obg|valeu|fofo|fofa|lindo|linda|melhor amigo|melhor kwami|carinho|abraco|biscoito|macaron|queijo|camembert|lanche|comida|parabens|incrivel|perfeito|confio|desculpa|gentil|querido|querida|te cuido|voce e demais)\b/.test(low);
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
  return arr.some(x => x === normF || (normF.length > 22 && x.includes(normF.slice(0, 30))));
}

function salvarMemoriaKwami(chaveMem, historico, msgLimpa, falaAssistente) {
  historico.push({ role: 'user', content: msgLimpa });
  historico.push({ role: 'assistant', content: falaAssistente });
  while (historico.length > 12) historico.shift();
  memoriaConversa.set(chaveMem, historico);
  try {
    const mDb = loadDB('kwami_memoria_v23', {});
    const prevF = Array.isArray(mDb[chaveMem]?.fatos) ? mDb[chaveMem].fatos : [];
    if (msgLimpa.length >= 12 && !prevF.some(x => x.includes(msgLimpa.slice(0, 28)))) {
      prevF.push(`${new Date().toLocaleDateString('pt-BR')}: ${msgLimpa.slice(0, 85)}`);
    }
    mDb[chaveMem] = { historico: historico.slice(-12), fatos: prevF.slice(-18) };
    saveDB('kwami_memoria_v23', mDb);
  } catch {}
}

async function gerarDialogoKwamiIA(kwamiId, userId, pushName, mensagemUsuario) {
  const kw = KWAMI_BY_ID.get(String(kwamiId || 'sass').toLowerCase()) || kwData.kwamis[0];
  const pers = PERSONALIDADES_KWAMI[kw.id] || PERSONALIDADES_KWAMI.tikki;

  const chaveMem = `${userId}_${kw.id}`;
  const memDb = loadDB('kwami_memoria_v23', {});
  const regMem = memDb[chaveMem] || { historico: [], fatos: [] };
  const historico = memoriaConversa.get(chaveMem) || (Array.isArray(regMem.historico) ? [...regMem.historico] : []);
  const fatosSalvos = Array.isArray(regMem.fatos) ? regMem.fatos : [];
  const recentes = ultimasFalasKwami.get(chaveMem) || [];
  const msgLimpa = String(mensagemUsuario || '').trim() || `Oi ${kw.nome}!`;
  const tomLocal = avaliarTomMensagem(msgLimpa, kw.id);

  const evitarTxt = recentes.length
    ? `\nNUNCA repita nenhuma destas falas recentes: ${recentes.slice(-4).map(r => `"${r}"`).join(' | ')}`
    : '';

  const systemPrompt =
    `Você é ${kw.nome}, o Kwami do Miraculous de ${kw.miraculous} (conceito: ${kw.conceito}, poder: ${kw.poder}, comida favorita: ${kw.comida}, frase de transformação: "${kw.frase}") da série Miraculous.\n` +
    `PERSONALIDADE FIXA: ${pers.estilo}. ${pers.jeito}.\n` +
    `REGRAS OBRIGATÓRIAS:\n` +
    `1) Leia ATENTAMENTE a última mensagem de "${pushName}" e responda DIRETA e COERENTEMENTE ao que ela disse — NUNCA fale nada desconexo ou fora do assunto! Se ela mudou de tema, acompanhe o novo tema; se ela perguntar sobre algo anterior, use a memória salva.${fatosSalvos.length ? `\nMEMÓRIA ANTERIOR COM ${pushName}: ${fatosSalvos.slice(-8).join(' | ')}` : ''}${evitarTxt}\n` +
    `2) Escreva 100% em português do Brasil natural e expressivo (2 a 3 frases), totalmente na voz de ${kw.nome}.\n` +
    `3) Avalie o tom da mensagem do portador (+3 a +5 carinhoso; +1 a +2 amigável; -1 a -2 frio; -3 a -5 grosseiro).\n` +
    `4) Retorne APENAS um JSON puro válido (sem crases, sem texto fora do JSON):\n` +
    `{"acao":"ação curta de ${kw.nome} antes de falar","fala":"resposta direta e coerente de ${kw.nome}","posFala":"ação curta após falar","pensamento":"pensamento curto de ${kw.nome}","tom_delta":2,"tom_motivo":"motivo curto"}`;

  const raw = await chamarLLMReal(systemPrompt, historico.slice(-8), `${pushName} disse: "${msgLimpa}"`);

  if (raw) {
    // 1. Tenta parse seguro de JSON (nunca vaza JSON cru na fala!)
    const parsed = extrairCamposJsonSeguro(raw);
    if (parsed && falaKwamiValida(parsed.fala) && !jaRepetiuFala(chaveMem, parsed.fala)) {
      const falaFinal = String(parsed.fala).trim();
      salvarMemoriaKwami(chaveMem, historico, msgLimpa, falaFinal);
      registrarFalaAntiRepeticao(chaveMem, falaFinal);

      let delta = Number(parsed.tom_delta);
      if (isNaN(delta)) delta = tomLocal.delta;
      delta = Math.max(-5, Math.min(6, Math.round(delta)));

      return {
        acao: String(parsed.acao || `${kw.nome} flutua atento ouvindo ${pushName}`).replace(/\.$/, ''),
        fala: falaFinal,
        posFala: String(parsed.posFala || `${kw.nome} observa ${pushName} perto da joia de ${kw.miraculous}`).replace(/\.$/, ''),
        pensamento: String(parsed.pensamento || `Boa conversa com ${pushName}`).replace(/\.$/, ''),
        tomDelta: delta,
        tomMotivo: String(parsed.tom_motivo || tomLocal.motivo).slice(0, 80),
        usouIA: true
      };
    }

    // 2. Se o modelo respondeu em texto normal limpo (sem chaves JSON, em PT-BR coerente), aproveita!
    const textoPuro = raw.replace(/```json|```/gi, '').trim().slice(0, 340);
    if (falaKwamiValida(textoPuro) && !jaRepetiuFala(chaveMem, textoPuro)) {
      salvarMemoriaKwami(chaveMem, historico, msgLimpa, textoPuro);
      registrarFalaAntiRepeticao(chaveMem, textoPuro);
      return {
        acao: `${kw.nome} olha para ${pushName} reagindo com seu jeito ${pers.estilo}`,
        fala: textoPuro,
        posFala: `${kw.nome} flutua animado perto de ${pushName}`,
        pensamento: `Sempre bom conversar com ${pushName}`,
        tomDelta: tomLocal.delta,
        tomMotivo: tomLocal.motivo,
        usouIA: true
      };
    }
  }

  // Fallback contextual de alta precisão (sempre coerente, sem falsos positivos e com memória!)
  const fb = respostaContextualPersonalidade(kw, pers, pushName, msgLimpa, fatosSalvos, recentes);
  salvarMemoriaKwami(chaveMem, historico, msgLimpa, fb.fala);
  registrarFalaAntiRepeticao(chaveMem, fb.fala);
  return { ...fb, tomDelta: tomLocal.delta, tomMotivo: tomLocal.motivo, usouIA: false };
}

async function gerarRespostaIAGeral(pergunta, comandosCandidatosTexto = '') {
  const sys =
    `Você é a IA assistente integrada do ViperBot no WhatsApp (dono: Coelred). ` +
    `Responda em português do Brasil de forma clara, criativa e útil. ` +
    (comandosCandidatosTexto ? `Recomende os comandos mais certos desta lista real do bot:\n${comandosCandidatosTexto}` : '');
  return await chamarLLMReal(sys, [], pergunta);
}

async function gerarImagemIA(promptUsuario, { largura = 1024, altura = 1024, estilo = 'masterpiece, ultra detailed, cinematic lighting, vibrant colors, sharp focus' } = {}) {
  const promptOriginal = String(promptUsuario || 'superhero in paris at sunset').trim();
  let promptMelhorado = promptOriginal;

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
        headers: { 'User-Agent': 'ViperBot/28.1' }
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
