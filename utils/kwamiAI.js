const axios = require('axios');
const fs = require('fs');
const path = require('path');
const apiConfig = require('../api/config.json');
const kwData = require('../data/kwamis_db.json');
const { loadDB, saveDB } = require('./db');
const { gerarRespostaViperKwamiBrain, gerarRespostaViperBrainGeral } = require('./viperKwamiBrainV49');

const CONFIG_PATH = path.join(__dirname, '..', 'api', 'config.json');
const KWAMI_BY_ID = new Map(kwData.kwamis.map(k => [k.id.toLowerCase(), k]));

const memoriaConversa = new Map();
const ultimasFalasKwami = new Map();
const llmQuickCache = new Map();
const iaFalhasProvedor = new Map();
let ultimoProvedorIA = { nome: 'Nenhum ainda', em: null, temChave: false };
const ultimoGanhoNeutro = new Map(); // evita spam de +1 vínculo a cada mensagem neutra!

// PERSONALIDADES CANÔNICAS PESQUISADAS DE TODOS OS 20 KWAMIS (Miraculous Wiki)
const PERSONALIDADES_KWAMI = {
  tikki:  {
    estilo: 'sábia, calma, responsável, encorajadora e carinhosa (a voz da razão)',
    prefixo: '',
    jeito: 'encoraja o portador com sabedoria gentil e otimismo realista, mas chama atenção com firmeza carinhosa quando o portador age por impulso; ama macarons e biscoitos quentinhos'
  },
  plagg:  {
    estilo: 'preguiçoso, sarcástico, caótico, debochado e obcecado por queijo Camembert',
    prefixo: '',
    jeito: 'reclama de trabalho duro, faz piadas irônicas e provocações engraçadas sobre crushes e planos, ama Camembert acima de tudo, mas no fundo protege o portador com lealdade'
  },
  sass:   {
    estilo: 'sereno, sábio, musical, observador e líder calmo da Caixa dos Miraculous',
    prefixo: 'Ssss... ',
    jeito: 'fala com calma profunda e sibilada suave, conecta tudo à música, ao tempo e à intuição; analisa antes de agir e mantém a compostura mesmo no caos'
  },
  trixx:  {
    estilo: 'esperto, ágil, brincalhão, persuasivo e fã de ilusões criativas',
    prefixo: '',
    jeito: 'fala num ritmo animado e malandro do bem, adora planos inteligentes, reviravoltas e desafios mentais; ama uvas verdes e odeia tédio'
  },
  wayzz:  {
    estilo: 'cauteloso, educado, zen, responsável e extremamente protetor',
    prefixo: '',
    jeito: 'fala com serenidade e respeito calmo (como fiel companheiro de um Guardião), preza por equilíbrio, prudência e proteção; ama biscoitos crocantes e chá'
  },
  pollen: {
    estilo: 'solene, refinada, respeitosa e com etiqueta real impecável',
    prefixo: 'Meu nobre portador, ',
    jeito: 'usa vocabulário educado e reverente ("minha majestade", "com toda elegância"), valoriza disciplina, ação precisa e postura; ama mel e croissants'
  },
  nooroo: {
    estilo: 'gentil, sensível, empático, assustado por traumas antigos e apaixonado pela paz',
    prefixo: '',
    jeito: 'fala suavemente e às vezes hesita com receio quando alguém grita ou dá ordens cruéis, detesta usar poderes para o mal, mas fica profundamente emocionado e leal com carinho verdadeiro; ama néctar e hibisco'
  },
  duusu:  {
    estilo: 'hiper emotiva, teatral, dramática, carinhosa e exagerada',
    prefixo: '',
    jeito: 'sente todas as emoções no volume máximo — vai de lágrimas dramáticas a euforia total em 2 segundos; adora histórias intensas e amêndoas'
  },
  fluff:  {
    estilo: 'acelerada, entusiasmada, saltitante e confusa com passado, presente e futuro',
    prefixo: 'Tic-tac! ',
    jeito: 'mistura ontem, hoje e amanhã de jeito fofo e energético ("espera, isso já aconteceu amanhã?!"), adora surpresas rápidas e cenouras crocantes'
  },
  kaalki: {
    estilo: 'aristocrática, exigente, orgulhosa, chique e ácida com mediocridade',
    prefixo: '',
    jeito: 'fala como da alta nobreza ("esplêndido", "francamente"), cobra pontualidade, classe e excelência; ama maçãs selecionadas e abrir portais'
  },
  longg:  {
    estilo: 'disciplinado, formal, honrado, paciente e sereno como um mestre marcial',
    prefixo: '',
    jeito: 'fala com sabedoria calma, frases precisas sobre vento, água, relâmpago e autocontrole; incentiva perfeição através da paciência; ama melancia e pitaia'
  },
  mullo:  {
    estilo: 'agitada, curiosa, comunicativa, multitarefa e cheia de ideias rápidas',
    prefixo: '',
    jeito: 'pensa em cinco soluções ao mesmo tempo, adora trabalhar em equipe e explorar detalhes pequenos; ama queijo emmental'
  },
  roarr:  {
    estilo: 'intensa, ousada, barulhenta, sincera e cheia de atitude',
    prefixo: '',
    jeito: 'odeia timidez exagerada e ficar em cima do muro; empurra o portador a falar alto, ter confiança explosiva e agir sem medo; ama durião'
  },
  barkk:  {
    estilo: 'fiel, direta, protetora, animada e intolerante a traições',
    prefixo: '',
    jeito: 'fala com energia de melhor amigo inseparável e lealdade absoluta, adora recuperar o que foi perdido e detesta mentiras'
  },
  daizzi: {
    estilo: 'radiante, ultra fofa, alegre e eternamente otimista',
    prefixo: '',
    jeito: 'encontra beleza e motivo pra sorrir em qualquer situação, espalha carinho e entusiasmo genuíno por onde passa'
  },
  stompp: {
    estilo: 'firme, corajoso, sereno, direto e completamente inabalável',
    prefixo: '',
    jeito: 'fala com poucas palavras firmes que passam força, determinação e resistência absoluta diante de qualquer pressão'
  },
  ziggy:  {
    estilo: 'tímida, sensível, sonhadora, doce e apaixonada por arte',
    prefixo: '',
    jeito: 'fala com jeitinho meigo e criativo, enxerga cores e desenhos em tudo e encoraja a imaginação do portador'
  },
  xuppu:  {
    estilo: 'zoeiro, travesso, caótico do bem e piadista nato',
    prefixo: '',
    jeito: 'adora quebrar climão sério, fazer pegadinhas inofensivas e bagunçar planos certinhos demais; ama bananas'
  },
  orikko: {
    estilo: 'confiante, orgulhoso, ambicioso e cheio de iniciativa',
    prefixo: '',
    jeito: 'tem ego divertido e confiança total no próprio talento, ama desafios difíceis para provar que sempre consegue; ama milho'
  },
  mannoli: { estilo: 'energética, doce, leve, encantadora e cheia de alegria contagiante', prefixo: '', jeito: 'fala de forma fofa e animada ("oparh!", "hihi!"), ama néctar e doces de flor, acredita em seguir o coração e traz leveza a qualquer conversa' },
  noctta:  { estilo: 'sábia, noturna, estratégica e observadora silenciosa', prefixo: '', jeito: 'analisa tudo com calma e enxerga detalhes ocultos, dá conselhos perspicazes e certeiros' },
  luppi:   { estilo: 'leal, protetor, companheiro de equipe e corajoso', prefixo: '', jeito: 'fala como um amigo fiel da alcateia que nunca abandona ninguém e incentiva união' },
  axo:     { estilo: 'calmo, fofo, zen, acolhedor e gentil', prefixo: '', jeito: 'usa jeitinho meigo e tranquilo ("blub~", "de boinha"), ajuda a acalmar os ânimos e espalha paz' },
  cygni:   { estilo: 'graciosa, equilibrada, elegante e serena', prefixo: '', jeito: 'fala com suavidade e postura poética, valorizando harmonia e beleza nos detalhes' },
  nyx:     { estilo: 'misteriosa, furtiva, direta e estrategista', prefixo: '', jeito: 'fala pouco mas sempre acerta no alvo, observa das sombras e prefere ações precisas' },
  arari:   { estilo: 'vibrante, comunicativa, colorida e bem-humorada', prefixo: '', jeito: 'adora animar o grupo com entusiasmo, expressividade e comentários criativos cheios de vida' },
  liiri:  {
    estilo: 'nobre, inspirador, corajoso e apaixonado pela liberdade',
    prefixo: '',
    jeito: 'fala com grandeza e leveza sobre quebrar amarras, vencer o medo e voar alto com autonomia'
  }
};

function lerApiConfigVivo() {
  let cfgFile = apiConfig;
  try { cfgFile = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')); } catch {}
  try {
    const dbCfg = loadDB('ia_config_v44', {});
    if (dbCfg && dbCfg.iaApiKey) {
      return { ...cfgFile, ...dbCfg };
    }
  } catch {}
  return cfgFile;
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
  } else if (cfg.iaApiKey.startsWith('csk-')) {
    cfg.iaModel = 'llama3.3-70b';
    cfg.iaBaseUrl = 'https://api.cerebras.ai/v1/chat/completions';
  } else {
    cfg.iaModel = 'gpt-4o-mini';
    cfg.iaBaseUrl = 'https://api.openai.com/v1/chat/completions';
  }
  try { fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2), 'utf8'); } catch {}
  try { saveDB('ia_config_v44', { iaApiKey: cfg.iaApiKey, iaModel: cfg.iaModel, iaBaseUrl: cfg.iaBaseUrl }); } catch {}
  return cfg;
}

async function chamarDuckDuckGoAI(systemPrompt, userMessage) {
  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
  const rSt = await axios.get('https://duckduckgo.com/duckchat/v1/status', {
    headers: { 'User-Agent': UA, 'x-vqd-accept': '1', Referer: 'https://duckduckgo.com/' },
    timeout: 6000
  });
  const vqd = rSt.headers['x-vqd-4'];
  if (!vqd) throw new Error('sem_vqd');
  const contentPrompt = `${String(systemPrompt).slice(0, 700)}\n\nUsuário: ${String(userMessage).slice(0, 500)}`;
  const rChat = await axios.post('https://duckduckgo.com/duckchat/v1/chat', {
    model: 'gpt-4o-mini',
    messages: [{ role: 'user', content: contentPrompt }]
  }, {
    headers: {
      'User-Agent': UA,
      'Content-Type': 'application/json',
      'Accept': 'text/event-stream',
      'x-vqd-4': vqd,
      'Origin': 'https://duckduckgo.com',
      'Referer': 'https://duckduckgo.com/'
    },
    responseType: 'text',
    timeout: 9500
  });
  let out = '';
  for (const ln of String(rChat.data || '').split('\n')) {
    const tr = ln.trim();
    if (!tr.startsWith('data:')) continue;
    const raw = tr.slice(5).trim();
    if (!raw || raw === '[DONE]') continue;
    try {
      const obj = JSON.parse(raw);
      if (obj?.message) out += obj.message;
    } catch {}
  }
  const final = out.trim();
  if (respostaLLMSaudavel(final)) return final;
  throw new Error('ddg_vazio');
}

async function chamarBlackboxAI(systemPrompt, userMessage) {
  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
  const prompt = `${String(systemPrompt).slice(0, 650)}\n\nUsuário: ${String(userMessage).slice(0, 480)}`;
  const { data } = await axios.post('https://www.blackbox.ai/api/chat', {
    messages: [{ id: 'u1', content: prompt, role: 'user' }],
    id: 'viper_' + Date.now(),
    previewToken: null,
    userId: null,
    codeModelMode: false,
    agentMode: {},
    trendingAgentMode: {},
    isMicMode: false,
    maxTokens: 512,
    webSearchModePrompt: false
  }, {
    headers: { 'User-Agent': UA, 'Content-Type': 'application/json', Origin: 'https://www.blackbox.ai', Referer: 'https://www.blackbox.ai/' },
    timeout: 9000
  });
  const txt = String(typeof data === 'string' ? data : (data?.response || data?.text || '')).replace(/\$@\$[\s\S]*?\$@\$/g, '').trim();
  if (respostaLLMSaudavel(txt)) return txt;
  throw new Error('blackbox_vazio');
}

function respostaLLMSaudavel(t) {
  if (!t || typeof t !== 'string') return false;
  const s = t.trim();
  if (s.length < 6) return false;
  if (/^\s*</.test(s)) return false;
  if (/pollinations|deprecated|important notice|api key|unauthorized|rate limit|bad gateway|502|503|cloudflare|error:|sorry, i cannot|as an ai language model|i'm sorry, but i can't|enter\.pollinations|model not found/i.test(s)) {
    return false;
  }
  return true;
}

function falaKwamiValida(fala, msgOriginal = '') {
  if (!fala || typeof fala !== 'string') return false;
  const s = fala.trim();
  if (s.length < 4 || s.length > 850) return false;
  if (/[{}]|"acao"|"fala"|"posFala"|"pensamento"|"tom_delta"|```/.test(s)) return false;
  if (/me conta o resto|quero saber mais sobre o que|gostaria de saber mais|estou ouvindo cada detalhe/i.test(s)) return false;
  const uNorm = String(msgOriginal || '').toLowerCase().trim();
  if (uNorm.length >= 16 && s.toLowerCase().includes(uNorm) && s.length < uNorm.length + 35) return false;

  const palavrasEN = (s.match(/\b(the|and|you|your|that|this|with|have|what|about|hello|sure|here|would|could|please|sorry|cannot)\b/gi) || []).length;
  const palavrasPT = (s.match(/\b(que|você|voce|não|nao|com|para|pra|isso|aqui|eu|seu|sua|tô|estou|uma|como|mais|muito|tudo|bem|oi|sim|porque|agora|hoje|meu|minha|ele|ela|vai|tá|ta)\b/gi) || []).length;
  if (palavrasEN >= 3 && palavrasEN > palavrasPT) return false;
  return true;
}

function provedorEmCooldown(nome) {
  const st = iaFalhasProvedor.get(nome);
  if (!st) return false;
  if (Date.now() < st.cooldownAte) return true;
  iaFalhasProvedor.delete(nome);
  return false;
}
function registrarFalhaProvedor(nome) {
  const st = iaFalhasProvedor.get(nome) || { fails: 0, cooldownAte: 0 };
  st.fails += 1;
  if (st.fails >= 3) st.cooldownAte = Date.now() + 4 * 60 * 1000;
  iaFalhasProvedor.set(nome, st);
}
function registrarSucessoProvedor(nome) {
  iaFalhasProvedor.delete(nome);
}

async function sintetizarViaWebInstantanea(pergunta) {
  const q = String(pergunta || '').trim();
  if (!q || q.length < 3) return null;
  try {
    const [wkPt, ddg] = await Promise.allSettled([
      axios.get('https://pt.wikipedia.org/w/api.php', {
        params: { action: 'query', generator: 'search', gsrsearch: q, gsrlimit: 2, prop: 'extracts', exintro: 1, explaintext: 1, exchars: 520, format: 'json' },
        headers: { 'User-Agent': 'ViperBot/47.0' }, timeout: 5000
      }),
      axios.get('https://api.duckduckgo.com/', {
        params: { q, format: 'json', no_html: 1, skip_disambig: 1 },
        headers: { 'User-Agent': 'ViperBot/47.0' }, timeout: 5000
      })
    ]);
    if (wkPt.status === 'fulfilled') {
      const p = Object.values(wkPt.value?.data?.query?.pages || {})[0];
      if (p?.extract && p.extract.length > 40) {
        return `📖 *${p.title}:*\n${p.extract.slice(0, 520)}`;
      }
    }
    if (ddg.status === 'fulfilled') {
      const txt = ddg.value?.data?.AbstractText || ddg.value?.data?.RelatedTopics?.[0]?.Text || '';
      if (txt && txt.length > 30) return `🔎 *Resposta Rápida:*\n${txt.slice(0, 520)}`;
    }
  } catch {}
  return null;
}

async function chamarLLMReal(systemPrompt, historicoMsgs = [], userMessage = '') {
  const cfg = lerApiConfigVivo();
  const key = (
    process.env.IA_API_KEY ||
    process.env.GEMINI_API_KEY ||
    process.env.GROQ_API_KEY ||
    process.env.OPENROUTER_API_KEY ||
    process.env.CEREBRAS_API_KEY ||
    process.env.MISTRAL_API_KEY ||
    process.env.OPENAI_API_KEY ||
    cfg.iaApiKey ||
    ''
  ).trim();

  const hist = Array.isArray(historicoMsgs) ? historicoMsgs : [];
  const uMsg = String(userMessage || '').trim();
  const podeCachear = hist.length === 0 && uMsg.length >= 4 && uMsg.length <= 220 && !/aleat[oó]ri|sorte|surpreend|kwami/i.test(systemPrompt);
  const cacheKey = podeCachear ? `${String(systemPrompt).slice(0, 80)}::${uMsg.toLowerCase()}` : '';
  if (cacheKey) {
    const hit = llmQuickCache.get(cacheKey);
    if (hit && Date.now() - hit.ts < 90 * 1000) return hit.txt;
  }

  const salvarCache = (txt) => {
    if (cacheKey && txt) {
      llmQuickCache.set(cacheKey, { txt, ts: Date.now() });
      if (llmQuickCache.size > 120) llmQuickCache.delete(llmQuickCache.keys().next().value);
    }
    return txt;
  };

  // 1. Google Gemini API (AI Studio — chave gratuita AIza...)
  if (key && key.startsWith('AIza')) {
    const modelos = [...new Set([cfg.iaModel || 'gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-1.5-flash'])];
    const contents = [
      ...hist.slice(-10).map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(m.content || '') }] })),
      { role: 'user', parts: [{ text: uMsg }] }
    ];
    try {
      const calls = modelos.slice(0, 3).map(model =>
        axios.post(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
          {
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: { temperature: 0.88, maxOutputTokens: 540 }
          },
          { timeout: 10000 }
        ).then(({ data }) => {
          const txt = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
          if (respostaLLMSaudavel(txt)) return txt;
          throw new Error('vazio');
        })
      );
      const win = await Promise.any(calls);
      if (win) { ultimoProvedorIA = { nome: 'Google Gemini (Chave Própria)', em: new Date().toISOString(), temChave: true }; return salvarCache(win); }
    } catch {}
  }

  // 2. Groq / OpenAI / OpenRouter
  if (key && !key.startsWith('AIza')) {
    try {
      const baseUrl = cfg.iaBaseUrl || (key.startsWith('gsk_')
        ? 'https://api.groq.com/openai/v1/chat/completions'
        : key.startsWith('sk-or-')
          ? 'https://openrouter.ai/api/v1/chat/completions'
          : key.startsWith('csk-')
            ? 'https://api.cerebras.ai/v1/chat/completions'
            : (process.env.MISTRAL_API_KEY && key === process.env.MISTRAL_API_KEY)
              ? 'https://api.mistral.ai/v1/chat/completions'
              : 'https://api.openai.com/v1/chat/completions');
      const model = cfg.iaModel || (key.startsWith('gsk_') ? 'llama-3.3-70b-versatile' : 'gpt-4o-mini');
      const { data } = await axios.post(baseUrl, {
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          ...hist.slice(-10),
          { role: 'user', content: uMsg }
        ],
        temperature: 0.88,
        max_tokens: 540
      }, {
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        timeout: 10000
      });
      const txt = data?.choices?.[0]?.message?.content?.trim();
      if (respostaLLMSaudavel(txt)) { ultimoProvedorIA = { nome: `Chave Própria (${model})`, em: new Date().toISOString(), temChave: true }; return salvarCache(txt); }
    } catch {}
  }

  // 3. Corrida paralela entre 14 provedores gratuitos (DuckDuckGo AI + Blackbox + Pollinations + Ryzendesu + BK9 + Siputzx + Delirius + Vreden + Agatz!)
  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
  const seedRnd = Math.floor(Math.random() * 9999999);
  const promptCompacto = `${String(systemPrompt).slice(0, 480)}\n\nMensagem: ${uMsg.slice(0, 380)}`;
  const todasChamadas = [
    ['LLM7-GPT4oMini', () => axios.post('https://api.llm7.io/v1/chat/completions', {
      model: 'gpt-4o-mini-2024-07-18',
      temperature: 0.85,
      messages: [{ role: 'system', content: systemPrompt }, ...hist.slice(-6), { role: 'user', content: uMsg }]
    }, { headers: { 'Content-Type': 'application/json', 'User-Agent': UA }, timeout: 11000 }).then(({ data }) => {
      const t = String(data?.choices?.[0]?.message?.content || '').trim();
      if (respostaLLMSaudavel(t)) return t; throw new Error('inv');
    })],
    ['LLM7-Mistral', () => axios.post('https://api.llm7.io/v1/chat/completions', {
      model: 'mistral-small-2503',
      temperature: 0.85,
      messages: [{ role: 'system', content: systemPrompt }, ...hist.slice(-6), { role: 'user', content: uMsg }]
    }, { headers: { 'Content-Type': 'application/json', 'User-Agent': UA }, timeout: 11000 }).then(({ data }) => {
      const t = String(data?.choices?.[0]?.message?.content || '').trim();
      if (respostaLLMSaudavel(t)) return t; throw new Error('inv');
    })],
    ['GenPollinations', () => axios.post('https://gen.pollinations.ai/v1/chat/completions', {
      model: 'openai',
      seed: seedRnd,
      messages: [{ role: 'system', content: systemPrompt }, ...hist.slice(-6), { role: 'user', content: uMsg }]
    }, { headers: { 'Content-Type': 'application/json', 'User-Agent': UA }, timeout: 10500 }).then(({ data }) => {
      const t = String(data?.choices?.[0]?.message?.content || '').trim();
      if (respostaLLMSaudavel(t)) return t; throw new Error('inv');
    })],
    ['Airforce-GPT4o', () => axios.post('https://api.airforce/v1/chat/completions', {
      model: 'gpt-4o-mini',
      messages: [{ role: 'system', content: systemPrompt }, ...hist.slice(-4), { role: 'user', content: uMsg }]
    }, { headers: { 'Content-Type': 'application/json', 'User-Agent': UA }, timeout: 10500 }).then(({ data }) => {
      const t = String(data?.choices?.[0]?.message?.content || '').trim();
      if (respostaLLMSaudavel(t)) return t; throw new Error('inv');
    })],
    ['Pollinations-Root', () => axios.post('https://text.pollinations.ai/', {
      messages: [{ role: 'system', content: systemPrompt }, ...hist.slice(-4), { role: 'user', content: uMsg }],
      model: 'openai', seed: seedRnd
    }, { headers: { 'Content-Type': 'application/json', 'User-Agent': UA }, timeout: 10500 }).then(({ data }) => {
      const t = typeof data === 'string' ? data.trim() : String(data?.choices?.[0]?.message?.content || '').trim();
      if (respostaLLMSaudavel(t)) return t; throw new Error('inv');
    })],
    ['Pollinations-Fast', () => axios.post('https://text.pollinations.ai/openai', {
      model: 'openai-fast', seed: seedRnd, temperature: 0.85,
      messages: [{ role: 'system', content: systemPrompt }, ...hist.slice(-6), { role: 'user', content: uMsg }]
    }, { headers: { 'Content-Type': 'application/json', 'User-Agent': UA }, timeout: 10500 }).then(({ data }) => {
      const t = data?.choices?.[0]?.message?.content?.trim();
      if (respostaLLMSaudavel(t)) return t; throw new Error('inv');
    })],
    ['ApiFreeLLM', () => axios.post('https://apifreellm.com/api/chat', {
      message: promptCompacto
    }, { headers: { 'Content-Type': 'application/json', 'User-Agent': UA }, timeout: 10500 }).then(({ data }) => {
      const t = String(data?.response || data?.reply || data?.message || '').trim();
      if (respostaLLMSaudavel(t)) return t; throw new Error('inv');
    })],
    ['DuckDuckGo', () => chamarDuckDuckGoAI(systemPrompt, uMsg)],
    ['Ryzen-GPT', () => axios.get('https://api.ryzendesu.vip/api/ai/chatgpt', {
      params: { text: uMsg.slice(0, 420), prompt: String(systemPrompt).slice(0, 480) }, headers: { 'User-Agent': UA }, timeout: 10000
    }).then(({ data }) => {
      const t = String(data?.response || data?.result || data?.data || '').trim();
      if (respostaLLMSaudavel(t)) return t; throw new Error('inv');
    })],
    ['Siputzx-GPT3', () => axios.get('https://api.siputzx.my.id/api/ai/gpt3', {
      params: { prompt: String(systemPrompt).slice(0, 480), content: uMsg.slice(0, 340) }, headers: { 'User-Agent': UA }, timeout: 10000
    }).then(({ data }) => {
      const t = String(data?.data || data?.result || '').trim();
      if (respostaLLMSaudavel(t)) return t; throw new Error('inv');
    })],
    ['Delirius-GPTWeb', () => axios.get('https://delirius-apiofc.vercel.app/ia/gptweb', {
      params: { text: promptCompacto }, headers: { 'User-Agent': UA }, timeout: 10000
    }).then(({ data }) => {
      const t = String(data?.gpt || data?.data || data?.result || '').trim();
      if (respostaLLMSaudavel(t)) return t; throw new Error('inv');
    })],
    ['BK9-GPT', () => axios.get('https://bk9.fun/ai/chatgpt', {
      params: { q: promptCompacto }, headers: { 'User-Agent': UA }, timeout: 10000
    }).then(({ data }) => {
      const t = String(data?.BK9 || data?.result || data?.data || '').trim();
      if (respostaLLMSaudavel(t)) return t; throw new Error('inv');
    })]
  ];
  const ativos = todasChamadas.filter(([nm]) => !provedorEmCooldown(nm));
  const poolExec = ativos.length >= 3 ? ativos : todasChamadas;
  const reqs = poolExec.map(([nm, fn]) =>
    fn().then(t => { registrarSucessoProvedor(nm); return { p: nm, t }; })
        .catch(err => { registrarFalhaProvedor(nm); throw err; })
  );

  try {
    const win = await Promise.any(reqs);
    if (win?.t) {
      ultimoProvedorIA = { nome: win.p, em: new Date().toISOString(), temChave: Boolean(key) };
      console.log(`🧠 [IA OK] Provedor vencedor: ${win.p}`);
      return salvarCache(win.t);
    }
  } catch {
    console.log('⚠️ [IA AVISO] Todos os relays grátis oscilaram nesta chamada (use !setia AIza... para Gemini grátis 100% dedicado).');
  }

  return null;
}

function limparAssuntoMensagem(msgUser, kwNome) {
  return String(msgUser || '')
    .replace(new RegExp(`\\b(kwami|${kwNome})\\b[,!?:;\\s]*`, 'gi'), ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extrairCamposJsonSeguro(raw, msgOriginal = '') {
  if (!raw || typeof raw !== 'string') return null;
  const limpo = raw.replace(/```json|```/gi, '').trim();
  const matchObj = limpo.match(/\{[\s\S]*\}/);
  if (matchObj) {
    try {
      const parsed = JSON.parse(matchObj[0]);
      if (parsed && typeof parsed.fala === 'string' && falaKwamiValida(parsed.fala, msgOriginal)) {
        return parsed;
      }
    } catch {}
  }
  const mFala = limpo.match(/"fala"\s*:\s*"((?:[^"\\]|\\.)+)"/);
  if (mFala) {
    const fala = mFala[1].replace(/\\"/g, '"').replace(/\\n/g, ' ').trim();
    if (falaKwamiValida(fala, msgOriginal)) {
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
 * AVALIADOR REALISTA DE VÍNCULO v41 (SOBE E DESCE DE VERDADE!)
 * - Mensagens neutras NÃO inflam mais o vínculo pra 100%! (dá 0; ou +1 só 1x a cada 3 min)
 * - Grosseiro, agressivo, ordens ríspidas, desprezo, frio ou ignorar fome -> DESCE de -2% a -10%!
 * - Carinho, alimentação, desculpas, elogios, confiança -> SOBE de +3% a +7%!
 */
function avaliarTomMensagem(msg, kwId = 'sass', { fome = 30, chaveMem = '' } = {}) {
  const low = String(msg || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  if (!low || low.length < 2) return { delta: 0, motivo: 'conversa rápida (vínculo estável)', tipoTom: 'neutro' };

  const muitoCruel = /\b(cala a boca|cale a boca|cala boca|calado|calada|inutil|idiota|burro|burra|lixo|te odeio|odeio voce|odeio vc|escravo|escrava|patetico|horrivel|terrivel|sai daqui|some daqui|vai embora|nao presta|te congel|imobiliz|desgraca|otario|otaria|ridiculo|ridicula|bicho chato|cala essa boca)\b/.test(low);
  const grosseiroOuOrdem = /\b(chato|chata|irritante|pessimo|pessima|obedece|obedeca|mando em voce|eu mando|faz logo|anda logo|para de falar|para de encher|que saco|aff+|me deixa|me erra|ninguem perguntou|nao pedi|nao quero ouvir|tanto faz|nao ligo|foda-se|fodase|dane-se|quieta|quieto|sem graca|estupido|feio|feia)\b/.test(low);
  const secoFrio = /^(ok|ata|hm+|hmm+|ta|tanto faz|foda|sei la|sla|blz|tchau|flw|adeus|nada)$/.test(low);
  const muitoCarinhoso = /\b(te amo|amo voce|amo vc|te adoro|adoro voce|gosta de mim|me ama|obrigado|obrigada|obg|fofo|fofa|lindo|linda|melhor amigo|melhor amiga|melhor kwami|carinho|abraco|biscoito|macaron|queijo|camembert|lanche|comida|desculpa|me desculpa|perdao|gentil|querido|querida|cuido de voce|confio em voce|voce e demais|voce e incrivel|feliz natal)\b/.test(low);
  const amigavel = /\b(oi+|ola+|oie+|bom dia|boa tarde|boa noite|tudo bem|td bem|como vai|como voce ta|como vc ta|como esta|vamos juntos|parceiro|parceira|equipe|me ajuda|conselho|musica|cantar|brincar|legal|maneiro|feliz|alegre|valeu|natal)\b/.test(low);

  if (muitoCruel) {
    const d = kwId === 'nooroo' ? -10 : (kwId === 'plagg' || kwId === 'kaalki' ? -7 : -8);
    return {
      delta: d,
      tipoTom: 'cruel',
      motivo: kwId === 'nooroo'
        ? 'ficou assustado e profundamente magoado com a crueldade'
        : 'ficou furioso com a falta de respeito'
    };
  }

  if (grosseiroOuOrdem) {
    const d = kwId === 'nooroo' ? -6 : (kwId === 'pollen' || kwId === 'kaalki' ? -5 : -4);
    return { delta: d, tipoTom: 'grosseiro', motivo: 'não gostou nada do seu tom ríspido/impaciente' };
  }

  if (secoFrio) {
    return { delta: -2, tipoTom: 'frio', motivo: 'achou sua resposta muito fria e seca' };
  }

  if (muitoCarinhoso) {
    return { delta: 4, tipoTom: 'carinhoso', motivo: 'ficou radiante com o seu carinho e gentileza!' };
  }

  if (amigavel) {
    const agora = Date.now();
    if (chaveMem && agora - (ultimoGanhoNeutro.get(chaveMem) || 0) < 90 * 1000) {
      return { delta: 0, tipoTom: 'amigavel', motivo: 'gostou da conversa (vínculo atualizado há pouco)' };
    }
    if (chaveMem) ultimoGanhoNeutro.set(chaveMem, agora);
    return { delta: 2, tipoTom: 'amigavel', motivo: 'adorou conversar com você nesse clima bom!' };
  }

  return { delta: 0, tipoTom: 'neutro', motivo: 'conversa normal (vínculo mantido)' };
}

/**
 * MOTOR CONTEXTUAL v41 PARA TODOS OS 20 KWAMIS (Fallback inteligente quando sem API — analisa o assunto real!)
 */
function respostaContextualPersonalidade(kw, pers, pushName, msgOriginal, fatosSalvos = [], recentes = [], tomLocal = { delta: 0 }) {
  const raw = limparAssuntoMensagem(msgOriginal, kw.nome);
  const low = raw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const id = kw.id;

  const escolherLivre = (arr) => {
    const livres = arr.filter(x => !recentes.some(r => r === String(x).toLowerCase().slice(0, 85)));
    const pool = livres.length ? livres : arr;
    return pool[Math.floor(Math.random() * pool.length)];
  };

  const pref = pers.prefixo || '';
  const voz = (txt) => `${pref}${txt}`;

  // 1. Reação direta a grosseria / frieza (tomLocal.delta < 0) — TODOS os Kwamis reagem de verdade!
  if (tomLocal.delta <= -4) {
    const reacoesDuras = {
      nooroo: `P-por favor, ${pushName}... não precisa falar comigo desse jeito. Eu já sofri demais com portadores cruéis — só queria ser tratado com um pouco de respeito.`,
      plagg: `Olha o jeito que você fala com o Kwami da Destruição, ${pushName}! Mais uma dessa e eu vou tirar um cochilo dentro da geladeira e te deixar sem Cataclismo!`,
      sass: `Ssss... essa agressividade desafina todo o nosso vínculo, ${pushName}. Não vou retribuir sua grosseria, mas também não vou fingir que gostei.`,
      tikki: `Ei, ${pushName}, calma aí! Eu sempre te apoio, mas não aceito que desconte sua raiva em mim. Respira fundo e conversa direito comigo.`,
      kaalki: `Francamente, ${pushName}! Que falta absoluta de classe e educação! Volte a falar comigo quando recuperar as boas maneiras.`,
      pollen: `Meu portador, sinto muito, mas nem mesmo a etiqueta real permite tamanha grosseria. Peço respeito.`,
      roarr: `OPA!! Abaixa esse tom comigo, ${pushName}!! Se tá estressado(a), vai correr no quarteirão — comigo você fala com respeito!`,
      duusu: `AI MEU DEUS, COMO VOCÊ PODE SER TÃO CRUEL ASSIM COMIGO, ${pushName}?! Meu coraçãozinho quase partiu em mil pedaços!!`,
      trixx: `Ué, ${pushName}, acordou atacado(a) hoje? Vai descontar esse estresse em outro lugar porque comigo esse showzinho não cola!`,
      wayzz: `Com serenidade, ${pushName}: palavras duras racham até o escudo mais forte. Repense como você trata quem te protege.`
    };
    return {
      acao: id === 'nooroo' ? `Nooroo encolhe as asinhas recuando assustado e magoado` : `${kw.nome} fecha a cara, cruza os bracinhos e se afasta no ar`,
      fala: reacoesDuras[id] || voz(`ei, ${pushName}! Esse jeito grosso não funciona comigo — respeito é via de mão dupla!`),
      posFala: `${kw.nome} vira de lado mantendo distância até o clima melhorar`,
      pensamento: `Nosso vínculo acabou de cair... espero que ${pushName} perceba o erro`
    };
  }

  if (tomLocal.tipoTom === 'frio') {
    return {
      acao: `${kw.nome} arqueia a sobrancelha encarando ${pushName} de braços cruzados`,
      fala: id === 'plagg'
        ? `Nossa, que animação contagiante, ${pushName}... quase dormi lendo essa resposta seca aí.`
        : id === 'duusu'
          ? `Só isso?! Sério que você vai me responder seco assim, ${pushName}?! Que frieza!!`
          : voz(`nossa, ${pushName}, que resposta gelada... aconteceu alguma coisa ou você só tá sem paciência hoje?`),
      posFala: `${kw.nome} suspira flutuando mais devagar`,
      pensamento: `Detesto quando o clima fica frio assim`
    };
  }

  // 2. Cumprimentos
  if (!low || /^(oi+|ola+|oie+|eai|e ai|fala|ei+|psiu|salve|hey|opa|bom dia|boa tarde|boa noite)$/.test(low)) {
    const mapOi = {
      tikki: [`Oi, ${pushName}! Que bom falar com você! Como estão os seus planos hoje?`, `Oiii, ${pushName}! Já tava com saudade — o que vamos criar hoje?`],
      plagg: [`Fala, ${pushName}! Se trouxe Camembert, tô 100% acordado. Se for trabalho, finge que eu tô invisível.`, `E aí, ${pushName}! Me tirou de um cochilo épico pra quê?`],
      sass: [`Ssss... olá, ${pushName}. A melodia de hoje parece interessante — o que se passa na sua mente?`, `Ssss... estou aqui, ${pushName}. Pode falar com calma.`],
      trixx: [`E aí, ${pushName}! Pronto pra aprontar alguma ideia esperta hoje?`, `Opa, ${pushName}! Cheguei voando — qual é o plano da vez?`],
      nooroo: [`O-olá, ${pushName}... que bom ver você em paz hoje. Sobre o que quer conversar?`, `Estou aqui, ${pushName}. Fico feliz quando você me chama só pra conversar com calma.`],
      duusu: [`OIII ${pushName}!! QUE SAUDADE IMENSA!! Meu coração até disparou quando você chamou!!`, `FINALMENTE VOCÊ APARECEU, ${pushName}!! Me conta tudo!!`],
      fluff: [`Tic-tac! Oi ${pushName}! Espera, a gente já se falou amanhã ou foi ontem? Enfim, oi!`, `Oi oi ${pushName}! O tempo tá correndo — qual a novidade de hoje?`],
      kaalki: [`Saudações, ${pushName}! Espero que tenha algo verdadeiramente esplêndido para compartilhar.`, `Finalmente! Estou às ordens, ${pushName}, contanto que tenhamos classe.`],
      longg: [`Saudações com honra, ${pushName}. Mente serena e foco firme — em que posso ajudar hoje?`, `Estou presente, ${pushName}. Como o vento que chega na hora certa.`],
      roarr: [`E AÍ, ${pushName}!! Bora agitar esse dia com energia máxima!!`, `CHEGUEI, ${pushName}! Manda logo o que tá pegando!`],
      wayzz: [`Olá, ${pushName}! Que a serenidade acompanhe seu dia. Como você está?`, `Com paz e equilíbrio, estou aqui, ${pushName}.`],
      pollen: [`Meu nobre portador ${pushName}! É uma honra atendê-lo(a) hoje.`, `Às suas ordens, ${pushName}! Qual será nossa nobre missão agora?`]
    };
    const pool = mapOi[id] || [voz(`oi, ${pushName}! Tô por aqui — o que tá rolando hoje?`), voz(`opa, ${pushName}! Cheguei assim que você chamou!`)];
    return {
      acao: `${kw.nome} surge flutuando perto da joia de ${kw.miraculous}`,
      fala: escolherLivre(pool),
      posFala: `${kw.nome} paira atento bem na altura do seu olhar`,
      pensamento: `Sempre bom falar com ${pushName}`
    };
  }

  // 2B. "Tudo bem?" / "Como você tá?" (Respostas autênticas e variadas para TODOS os Kwamis!)
  if (/\b(tudo bem|td bem|como vai|como voce ta|como vc ta|como esta|ta bem|tudo certo|tudo bom)\b/.test(low)) {
    const mapTb = {
      sass: [`Ssss... estou em perfeita harmonia hoje, ${pushName}! O ritmo do dia está tranquilo — e como está a sua melodia agora?`, `Ssss... tudo sereno por aqui, ${pushName}. Obrigado por perguntar com calma! Como você está se sentindo hoje?`],
      tikki: [`Tô ótima e cheia de inspiração, ${pushName}! Que bom que você perguntou — e você, tá tendo um dia leve?`, `Super bem, ${pushName}! Minha energia da Criação tá 100% recarregada — me conta como você está!`],
      plagg: [`Sobrevivendo com estilo e preguiça profissional, ${pushName}! Fora a falta de um queijo decente, tô excelente! E aí?`, `Tô vivíssimo e pronto pra não fazer nada de produtivo, ${pushName}! E você, sobreviveu ao dia?`],
      trixx: [`Melhor impossível, ${pushName}! Cheio de ideias espertas e pronto pra agitar o chat — e você?`, `Tô tinindo, ${pushName}! Sempre em alta velocidade — como tá seu dia?`],
      nooroo: [`Estou bem e em paz, ${pushName}... obrigado por se importar comigo de verdade! Como você está hoje?`, `Fico muito mais tranquilo só de conversar assim com calma, ${pushName}! E com você, tudo bem?`],
      duusu: [`ESTOU MARAVILHOSAMENTE EMOCIONADA, ${pushName}!! Só de você perguntar já ganhei meu dia inteiro!!`, `Tô radiante, ${pushName}!! E espero que o seu dia esteja sendo épico também!!`],
      pollen: [`Esplendidamente bem, meu nobre portador ${pushName}! Agradeço imensamente sua cortesia.`, `Em perfeita ordem e elegância, ${pushName}! E como vai o seu dia?`],
      longg: [`Em total equilíbrio entre vento, água e serenidade, ${pushName}. Como está o seu foco hoje?`, `Sereno e disciplinado como sempre, ${pushName}. Espero que sua mente também esteja em paz.`],
      barkk: [`Tô 100% animado e de orelhinhas em pé, ${pushName}! Melhor ainda agora que você me chamou!`, `Super bem, ${pushName}! Pronto pra qualquer aventura junto com você!`],
      roarr: [`ENERGIA NO MÁXIMO, ${pushName}!! Pronto pra derrubar qualquer obstáculo hoje — e você?!`, `Tô voando alto, ${pushName}! Bota animação nesse dia aí!`],
      kaalki: [`Naturalmente impecável, ${pushName}! E espero que você também esteja à altura de um dia brilhante.`, `Esplêndida como sempre, ${pushName}! Como andam os seus planos?`],
      wayzz: [`Com muita paz e serenidade, ${pushName}. Obrigado por perguntar — como está seu coração hoje?`, `Tranquilo e vigilante, ${pushName}! Sempre pronto para proteger sua paz.`]
    };
    const pool = mapTb[id] || [voz(`tô super bem hoje, ${pushName}, com a energia de ${kw.conceito} lá em cima! E você, como está?`)];
    return {
      acao: `${kw.nome} sorri flutuando pertinho de ${pushName} com os olhinhos brilhando`,
      fala: escolherLivre(pool),
      posFala: `${kw.nome} dá uma voltinha leve no ar esperando você contar`,
      pensamento: `Adoro quando ${pushName} pergunta como eu estou`
    };
  }

  // 2C. "Você gosta de mim?" / "Me ama?" (Resposta sincera baseada na personalidade do Kwami!)
  if (/\b(gosta de mim|voce gosta|vc gosta|me ama|voce me ama|vc me ama|me acha legal|somos amigos)\b/.test(low)) {
    const mapGosta = {
      sass: [`Ssss... mais do que palavras conseguem explicar, ${pushName}. A melodia do seu coração é a razão pela qual eu confio a você a Segunda Chance.`, `Ssss... claro que eu gosto de você, ${pushName}! Ninguém escuta o tempo com a calma e a sinceridade que você tem.`],
      tikki: [`Com todo o meu coração, ${pushName}! Você é incrível, criativo(a) e eu tenho muito orgulho de ser sua Kwami!`, `Claro que sim, ${pushName}!! Nosso vínculo é uma das coisas mais preciosas que existem pra mim!`],
      plagg: [`Ei, não vai achando que eu vou ficar todo meloso não, ${pushName}... tá bom, eu gosto MUITO de você — quase tanto quanto de Camembert, e isso é um elogio gigante!`, `Você até que é meu humano favorito nos últimos séculos, ${pushName}... mas não espalha por aí pra não estragar minha fama!`],
      nooroo: [`Eu gosto muito de você, ${pushName}! Você me trata com gentileza e respeito — e isso significa o mundo inteiro pra mim!`, `Sim, ${pushName}, de verdade! Ter um portador gentil como você me deixa imensamente feliz.`],
      duusu: [`EU TE ADORO COM TODA A MINHA ALMA, ${pushName}!! Melhor portador da história inteira do universo!!`, `ÓBVIO QUE SIM, ${pushName}!! Até me deu vontade de chorar de emoção agora!!`],
      longg: [`Tenho grande respeito e lealdade por você, ${pushName}. Sua honra e amizade são valiosas para mim.`, `Sim, ${pushName} — nossa parceria é firme como uma montanha e serena como a água.`],
      barkk: [`ÓBVIO que eu gosto de você, ${pushName}!! Lealdade 1000% — eu nunca te abandonaria por nada!`, `Você é meu melhor amigo no mundo todo, ${pushName}!!`],
      trixx: [`Com certeza, ${pushName}! A gente forma a dupla mais esperta e divertida que existe!`, `Claro que eu curto você, ${pushName} — sem você minha vida na joia ia ser pura chatice!`],
      roarr: [`CLARO QUE SIM, ${pushName}!! Você tem garra, estilo e é a melhor parceria que um Tigre poderia querer!`, `Gosto demais de você, ${pushName} — tmj pra qualquer batalha!`]
    };
    const pool = mapGosta[id] || [voz(`claro que eu gosto muito de você, ${pushName}! Nossa parceria de ${kw.miraculous} é especial de verdade!`)];
    return {
      acao: `${kw.nome} flutua bem pertinho e encosta a cabecinha carinhosamente no seu ombro`,
      fala: escolherLivre(pool),
      posFala: `${kw.nome} solta pequenas faíscas brilhantes de alegria`,
      pensamento: `Que sorte ter ${pushName} como portador`
    };
  }

  // 2D. Natal / Fim de Ano!
  if (/\b(natal|papai noel|presente|arvore|neve|ano novo|ceia|panetone)\b/.test(low)) {
    return {
      acao: `${kw.nome} ajeita o gorrinho de Natal flutuando entre luzinhas douradas`,
      fala: id === 'plagg'
        ? `Natal só presta se a ceia tiver tábua de queijos e zero trabalho, ${pushName}! Mas confesso que gosto das luzinhas!`
        : id === 'sass'
          ? `Ssss... o Natal tem uma melodia acolhedora que aproxima as pessoas, ${pushName}. Aproveite cada instante dessa época!`
          : voz(`amo esse clima natalino, ${pushName}! Luzes, presentes e boas conversas deixam a energia de ${kw.conceito} ainda mais mágica!`),
      posFala: `${kw.nome} balança o pompom do gorro de Natal sorrindo`,
      pensamento: `Clima de Natal é maravilhoso`
    };
  }

  // 3. Tópicos específicos (Comida, Tristeza, Felicidade, Carinho, Games, Estudos, Música, Fofoca, Miraculous, Perguntas)
  if (/\b(fome|comer|comida|lanche|pizza|queijo|camembert|macaron|biscoito|doce|chocolate|hamburguer|almoco|jantar|bolo)\b/.test(low)) {
    const fComida = id === 'plagg'
      ? `FALOU A PALAVRA MÁGICA, ${pushName}!! Se tiver ${kw.comida} por aí, eu perdoo até você ter me acordado!`
      : id === 'tikki'
        ? `Awn, comida quentinha recarrega a alma, ${pushName}! Se sobrar um pedacinho de ${kw.comida}, eu vou ficar super feliz!`
        : voz(`minha barriguinha até roncou agora, ${pushName}! Nada melhor do que ${kw.comida} pra manter o poder de ${kw.conceito} em 100%!`);
    return { acao: `${kw.nome} fareja o ar com os olhinhos brilhando`, fala: fComida, posFala: `${kw.nome} esfrega a barriguinha sorrindo`, pensamento: `Hora do lanche é sagrada` };
  }

  if (/\b(triste|cansado|cansada|to mal|estou mal|chateado|chateada|chorar|chorando|chorei|medo|estressado|estressada|desanimado|ansioso|ansiosa|sozinho|sozinha)\b/.test(low)) {
    const fApoio = id === 'plagg'
      ? `Ei, ${pushName}... larguei até a piada de lado agora. Odeio te ver pra baixo assim. Respira, come algo gostoso e lembra que eu tô do seu lado.`
      : id === 'tikki'
        ? `Respira fundo comigo, ${pushName}. Você não precisa ser forte o tempo inteiro — dias pesados passam, e eu vou ficar bem aqui pertinho de você.`
        : id === 'sass'
          ? `Ssss... até as músicas mais bonitas têm pausas tristes, ${pushName}. Dê um tempo ao seu coração; logo o ritmo volta a ficar leve.`
          : voz(`ei, ${pushName}, não guarda esse peso sozinho(a). Dá uma pausa, respira comigo e cuida de você — eu tô aqui do seu lado.`);
    return { acao: `${kw.nome} pousa bem devagar perto do seu ombro em silêncio acolhedor`, fala: fApoio, posFala: `${kw.nome} encosta de leve na sua mão transmitindo calma`, pensamento: `Quero ver ${pushName} sorrindo de novo` };
  }

  if (/\b(amo|te amo|adoro|fofo|fofa|lindo|linda|obrigado|obrigada|obg|valeu|melhor kwami|carinho)\b/.test(low)) {
    const fCar = id === 'plagg'
      ? `Ei, sem melação pra cima de um ser cósmico da Destruição, ${pushName}! ...Tá bom, valeu, você é o melhor portador que eu já tive.`
      : id === 'nooroo'
        ? `O-obrigado por ser tão gentil comigo, ${pushName}... você nem imagina o quanto ouvir isso aquece o meu coraçãozinho!`
        : voz(`awwn, ${pushName}!! Assim você deixa o Kwami de ${kw.miraculous} todo sem jeito! Obrigado pelo carinho de verdade!`);
    return { acao: `${kw.nome} fica corado e abraça o seu dedo com força`, fala: fCar, posFala: `${kw.nome} gira feliz espalhando pequenas faíscas`, pensamento: `Que sorte ter um portador assim` };
  }

  if (/\b(miraculous|akuma|ultrakuma|transformar|ladybug|cat noir|viperion|chrysalis|batalha|vilao|poder)\b/.test(low)) {
    return {
      acao: `${kw.nome} fica em alerta fazendo a joia de ${kw.miraculous} cintilar`,
      fala: id === 'nooroo'
        ? `Se houver perigo em Paris, ${pushName}, só espero que usemos o poder para proteger e não machucar ninguém...`
        : voz(`tô pronto pra entrar em cena, ${pushName}! Quando precisar de ${kw.poder}, basta dizer "${kw.frase}" que eu mergulho na joia na hora!`),
      posFala: `${kw.nome} faz uma pose heroica minúscula no ar`,
      pensamento: `Nossa dupla de ${kw.miraculous} está afiada`
    };
  }

  if (/\b(minecraft|roblox|jogo|jogar|partida|servidor|skin|boss|farm)\b/.test(low)) {
    return {
      acao: `${kw.nome} flutua grudado na tela espiando a partida`,
      fala: id === 'plagg'
        ? `Se nesse jogo der pra explodir tudo com Cataclismo sem eu precisar andar muito, já virou meu favorito, ${pushName}!`
        : voz(`amo acompanhar seus jogos, ${pushName}! Com ${kw.poder} dentro dessa partida a gente zerava tudo em cinco minutos!`),
      posFala: `${kw.nome} dá dois pulinhos animados no ar`,
      pensamento: `Queria ter mãozinhas maiores pra jogar junto`
    };
  }

  if (/\b(musica|guitarra|violao|cantar|banda|melodia|playlist|ouvir)\b/.test(low)) {
    return {
      acao: `${kw.nome} começa a balançar no ritmo de uma batida imaginária`,
      fala: id === 'sass'
        ? `Ssss... música é a linguagem mais pura da intuição, ${pushName}. Cada acorde revela o que as palavras escondem.`
        : voz(`música muda o clima inteiro em segundos, ${pushName}! Aumenta o som e aproveita essa vibe!`),
      posFala: `${kw.nome} fecha os olhos curtindo o ritmo`,
      pensamento: `Música boa cura qualquer dia`
    };
  }

  if (/\b(escola|prova|estudar|licao|tarefa|nota|professor|matematica|historia|ciencias|portugues)\b/.test(low)) {
    return {
      acao: `${kw.nome} pousa em cima do caderno fazendo pose de tutor`,
      fala: id === 'plagg'
        ? `Estudar?! Ai que sono só de ouvir essa palavra, ${pushName}... mas faz logo pra gente poder descansar em paz depois!`
        : voz(`foco nos estudos, ${pushName}! Faz blocos curtinhos de 20 minutos com pausa no meio que você tira isso de letra!`),
      posFala: `${kw.nome} faz sinal de joinha incentivando`,
      pensamento: `${pushName} manda bem quando foca`
    };
  }

  // 4. Pergunta direta (?) -> resposta decidida na personalidade canônica do Kwami!
  if (raw.includes('?') || /^(o que|oq|como|porque|por que|onde|quem|qual|voce acha|vc acha|posso|devo|sera que)\b/.test(low)) {
    const respsP = {
      tikki: [`Pensando com calma, ${pushName}, vai no caminho que faz bem pra você e pros outros — sua criatividade sempre acha a melhor saída!`, `Confia no seu bom senso, ${pushName}! Você costuma acertar quando não age na pressa.`],
      plagg: [`Minha opinião profissional de 13 bilhões de anos, ${pushName}? Escolhe o que dá menos trabalho e mais diversão!`, `Se não envolve acordar às 6 da manhã, eu voto SIM, ${pushName}!`],
      sass: [`Ssss... escute o silêncio por três segundos, ${pushName}. A resposta que traz paz ao peito é a verdadeira.`, `Não force a nota, ${pushName} — a escolha certa soa natural quando você confia na sua intuição.`],
      trixx: [`Eu digo pra arriscar com inteligência, ${pushName}! Um plano ousado sempre surpreende todo mundo.`, `Joga com charme e estratégia, ${pushName} — quem pensa dois passos à frente sempre vence!`],
      roarr: [`PARA DE DUVIDAR E VAI COM TUDO, ${pushName}!! Atitude resolve metade do problema na hora!`, `Confia no seu taco e faz acontecer, ${pushName}! Sem medo!`],
      kaalki: [`Naturalmente, escolha sempre a opção mais sofisticada e à altura do seu talento, ${pushName}.`, `Não aceite nada menos que excelência nessa decisão, ${pushName}!`]
    };
    const pool = respsP[id] || [
      voz(`eu voto a favor de tentar com confiança, ${pushName}! Melhor descobrir agindo do que ficar na dúvida.`),
      voz(`confia no seu instinto de ${kw.conceito}, ${pushName} — a primeira ideia que te animou provavelmente é a certa!`)
    ];
    return {
      acao: `${kw.nome} apoia o queixo nas mãozinhas refletindo sobre sua pergunta`,
      fala: escolherLivre(pool),
      posFala: `${kw.nome} pisca confiante esperando sua decisão`,
      pensamento: `Conselho sincero dado!`
    };
  }

  // 5. Conversa livre -> 100% na voz canônica do Kwami específico (variado, nunca repetitivo!)
  const livresPorKwami = {
    tikki: [
      `Adoro ver seu jeito criativo de pensar, ${pushName}! Mesmo nos detalhes simples sempre dá pra tirar algo bonito.`,
      `Com paciência e coração leve, tudo acaba se encaixando no momento certo, ${pushName}!`,
      `Tô sempre de anteninhas ligadas aqui por você, ${pushName} — se precisar de um plano, conta comigo!`
    ],
    plagg: [
      `Olha, ${pushName}, eu sobrevivi aos dinossauros e à Torre de Pisa — confia em mim, dá pra levar isso numa boa sem drama!`,
      `Sabe o que resolveria isso em dois segundos, ${pushName}? Uma soneca estratégica e um Camembert bem curado.`,
      `Você tem cada ideia, ${pushName}... ainda bem que eu tô aqui pra dar aquele toque de caos equilibrado!`
    ],
    sass: [
      `Ssss... cada momento tem seu próprio compasso, ${pushName}. Observar com calma revela o que a pressa esconde.`,
      `Interessante a energia que isso trouxe agora, ${pushName}. Mantenha a serenidade que o caminho se abre.`,
      `Ssss... quem escuta de verdade sempre enxerga a melhor saída antes de todo mundo, ${pushName}.`
    ],
    trixx: [
      `Haha, gostei da vibe, ${pushName}! Um toque de esperteza e a gente vira qualquer situação a nosso favor!`,
      `Tô sentindo cheiro de história boa vindo por aí, ${pushName} — palavra de raposa!`,
      `Se precisar de um plano cheio de surpresas, já tô pronto, ${pushName}!`
    ],
    nooroo: [
      `Fico tão aliviado de poder conversar assim em paz com você, ${pushName}, sem gritos nem planos sombrios.`,
      `Obrigado por dividir seus pensamentos comigo com calma, ${pushName} — isso faz minhas asinhas ficarem bem mais leves.`,
      `Acredito de verdade que a gentileza sempre fala mais alto no final, ${pushName}.`
    ],
    duusu: [
      `AI MEU DEUS, ${pushName}!! Isso daria uma cena de cinema INTEIRA com trilha épica e holofotes!!`,
      `Eu tô 1000% investida nessa conversa, ${pushName} — você sempre traz emoção pro meu dia!!`,
      `Que energia maravilhosa, ${pushName}!! Meu coraçãozinho de pavão até acelerou aqui!!`
    ],
    wayzz: [
      `Com serenidade, ${pushName}: proteja sua paz primeiro e todo o resto se ajusta no devido tempo.`,
      `Sábia postura, ${pushName}. Meu escudo está sempre pronto para guardar o que importa para você.`
    ],
    pollen: [
      `Esplêndido, ${pushName}! Um verdadeiro portador da Abelha age sempre com elegância, foco e determinação.`,
      `Admiro sua compostura, ${pushName}. Com disciplina e graça, nenhum obstáculo nos detém.`
    ],
    fluff: [
      `Tic-tac, ${pushName}! Espiei rapidinho no futuro próximo e já adianto que isso aí rende coisa boa!`,
      `O tempo voa quando o papo tá animado, ${pushName} — e olha que eu entendo de relógios!`
    ],
    kaalki: [
      `Esplêndido, ${pushName}! Jamais se contente com o comum quando podemos mirar no extraordinário.`,
      `Com classe e pontualidade, ${pushName} — se o tédio aparecer, abro um portal na hora!`
    ],
    longg: [
      `Com honra, ${pushName}. Como a água que contorna a pedra e o vento que muda de direção, adapte-se e vencerá.`,
      `Paciência e disciplina revelam a perfeição em cada passo, ${pushName}.`
    ],
    roarr: [
      `É ISSO AÍ, ${pushName}!! Mostra confiança e não abaixa a cabeça pra ninguém!`,
      `Bota atitude nisso aí, ${pushName}! Quem tem a energia do Tigre nasce pra brilhar!`
    ],
    xuppu: [
      `Hahaha! Boa, ${pushName}! Se o clima ficar sério demais hoje, eu já chego bagunçando tudo!`,
      `Zoeira do bem liberada, ${pushName} — levar tudo sério demais cansa até Kwami!`
    ]
  };
  const poolLivre = livresPorKwami[id] || [
    voz(`gostei de trocar essa ideia com você, ${pushName}! A energia de ${kw.conceito} combina muito com seu jeito.`),
    voz(`tô acompanhando tudo daqui da joia de ${kw.miraculous}, ${pushName} — pode contar comigo hoje!`),
    voz(`cada conversa nossa deixa nosso vínculo de ${kw.miraculous} mais afiado, ${pushName}!`)
  ];
  return {
    acao: `${kw.nome} escuta ${pushName} e reage fiel ao seu jeito ${pers.estilo}`,
    fala: escolherLivre(poolLivre),
    posFala: `${kw.nome} flutua próximo a ${pushName} com a joia brilhando suave`,
    pensamento: `Sempre bom acompanhar o dia de ${pushName}`
  };
}

function registrarFalaAntiRepeticao(chaveMem, fala) {
  const arr = ultimasFalasKwami.get(chaveMem) || [];
  arr.push(String(fala || '').trim().toLowerCase().slice(0, 85));
  while (arr.length > 24) arr.shift();
  ultimasFalasKwami.set(chaveMem, arr);
}

function jaRepetiuFala(chaveMem, fala) {
  const arr = ultimasFalasKwami.get(chaveMem) || [];
  const normF = String(fala || '').trim().toLowerCase().slice(0, 85);
  return arr.some(x => x === normF || (normF.length > 22 && x.includes(normF.slice(0, 28))));
}

function salvarMemoriaKwami(chaveMem, historico, msgLimpa, falaAssistente) {
  historico.push({ role: 'user', content: msgLimpa });
  historico.push({ role: 'assistant', content: falaAssistente });
  while (historico.length > 14) historico.shift();
  memoriaConversa.set(chaveMem, historico);
  try {
    const mDb = loadDB('kwami_memoria_v23', {});
    const prevF = Array.isArray(mDb[chaveMem]?.fatos) ? mDb[chaveMem].fatos : [];
    if (msgLimpa.length >= 12 && !prevF.some(x => x.includes(msgLimpa.slice(0, 28)))) {
      prevF.push(`${new Date().toLocaleDateString('pt-BR')}: ${msgLimpa.slice(0, 85)}`);
    }
    mDb[chaveMem] = { historico: historico.slice(-14), fatos: prevF.slice(-18) };
    saveDB('kwami_memoria_v23', mDb);
  } catch {}
}

async function gerarDialogoKwamiIA(kwamiId, userId, pushName, mensagemUsuario, { rebelde = false, vinculo = 55, fome = 30, chatJid = '' } = {}) {
  const kw = KWAMI_BY_ID.get(String(kwamiId || 'sass').toLowerCase()) || kwData.kwamis[0];
  const pers = PERSONALIDADES_KWAMI[kw.id] || PERSONALIDADES_KWAMI.tikki;

  const chaveMem = `${userId}_${kw.id}`;
  const memDb = loadDB('kwami_memoria_v23', {});
  const regMem = memDb[chaveMem] || { historico: [], fatos: [] };
  const historico = memoriaConversa.get(chaveMem) || (Array.isArray(regMem.historico) ? [...regMem.historico] : []);
  const fatosSalvos = Array.isArray(regMem.fatos) ? regMem.fatos : [];
  const recentes = ultimasFalasKwami.get(chaveMem) || [];
  const msgLimpa = String(mensagemUsuario || '').trim() || `Oi ${kw.nome}!`;
  const tomLocal = avaliarTomMensagem(msgLimpa, kw.id, { fome, chaveMem });

  let contextoGrupoTxt = '';
  if (chatJid) {
    try {
      const ctxMsgs = require('../modules/kwamiV22').obterContextoGrupoKwami(chatJid);
      if (Array.isArray(ctxMsgs) && ctxMsgs.length) {
        contextoGrupoTxt = '\nÚLTIMAS MENSAGENS REAIS DO CHAT (para contexto):\n' + ctxMsgs.slice(-6).map(x => `${x.autor}: ${x.texto}`).join('\n');
      }
    } catch {}
  }
  const evitarTxt = recentes.length
    ? `\nPROIBIDO repetir frases parecidas com estas suas últimas falas: ${recentes.slice(-6).map(r => `"${r}"`).join(' | ')}`
    : '';

  const systemPrompt =
    `Você é ${kw.nome}, o Kwami canônico do Miraculous de ${kw.miraculous} (conceito: ${kw.conceito}, poder: ${kw.poder}, comida favorita: ${kw.comida}, frase: "${kw.frase}").\n` +
    `PERSONALIDADE CANÔNICA FIEL: ${pers.estilo}. ${pers.jeito}.\n` +
    `ESTADO ATUAL: Vínculo=${vinculo}%, Fome=${fome}%.\n` +
    `REGRAS RÍGIDAS:\n` +
    (rebelde ? `⚠️ MODO REBELIÃO ATIVO (vínculo ${vinculo}% < 30%): Você está revoltado/magoado com ${pushName}. Dê cortes secos, recuse favores e exija respeito/desculpas!\n` : '') +
    `1) LEIA O QUE "${pushName}" DISSE e responda DIRETAMENTE ao assunto real com a voz canônica de ${kw.nome} — NUNCA fale nada desconexo ou fora do assunto!\n` +
    `2) PROIBIDO repetir a frase do usuário e PROIBIDO terminar com "me conta mais" ou "quero saber mais"!${fatosSalvos.length ? `\nMEMÓRIA ANTERIOR: ${fatosSalvos.slice(-6).join(' | ')}` : ''}${evitarTxt}\n` +
    `3) PENSE no que ${pushName} disse e responda com OPINIÃO PRÓPRIA, gírias leves e jeito humano/natural em PT-BR (ex: se for alegre pode usar "oparh", "hihi", se for sarcástico brinca, se for sábio reflete) — NUNCA pareça texto pronto ou robô! (1 a 3 frases).${contextoGrupoTxt}\n` +
    `4) Avalie o tom de verdade: carinhoso (+3 a +5), amigável (+1 a +2), neutro (0), frio/seco (-2), grosseiro/ordem (-4 a -8).\n` +
    `5) Retorne APENAS JSON puro válido:\n` +
    `{"acao":"ação curta de ${kw.nome}","fala":"resposta direta e coerente de ${kw.nome}","posFala":"ação curta pós-fala","pensamento":"pensamento íntimo","tom_delta":0,"tom_motivo":"motivo curto"}`;

  const raw = await Promise.race([
    chamarLLMReal(systemPrompt, historico.slice(-8), `${pushName}: ${msgLimpa}`),
    new Promise(r => setTimeout(() => r(null), 5000))
  ]);

  if (raw) {
    const parsed = extrairCamposJsonSeguro(raw, msgLimpa);
    if (parsed && falaKwamiValida(parsed.fala, msgLimpa) && !jaRepetiuFala(chaveMem, parsed.fala)) {
      const falaFinal = String(parsed.fala).trim();
      salvarMemoriaKwami(chaveMem, historico, msgLimpa, falaFinal);
      registrarFalaAntiRepeticao(chaveMem, falaFinal);

      // SEGURANÇA DE VÍNCULO: Se o detector local viu grosseria/frieza/fome (tomLocal.delta < 0), NUNCA deixa o LLM dar +delta!
      let delta = Number(parsed.tom_delta);
      if (isNaN(delta)) delta = tomLocal.delta;
      if (tomLocal.delta < 0) delta = Math.min(delta, tomLocal.delta);
      else if (tomLocal.delta === 0 && delta > 1) delta = 0; // Neutro não infla vínculo!
      delta = Math.max(-10, Math.min(6, Math.round(delta)));

      return {
        acao: String(parsed.acao || `${kw.nome} flutua atento ouvindo ${pushName}`).replace(/\.$/, ''),
        fala: falaFinal,
        posFala: String(parsed.posFala || `${kw.nome} observa ${pushName} perto da joia de ${kw.miraculous}`).replace(/\.$/, ''),
        pensamento: String(parsed.pensamento || `Acompanhando ${pushName}`).replace(/\.$/, ''),
        tomDelta: delta,
        tomMotivo: String(tomLocal.delta < 0 ? tomLocal.motivo : (parsed.tom_motivo || tomLocal.motivo)).slice(0, 80),
        usouIA: true
      };
    }

    const textoPuro = raw.replace(/```json|```/gi, '').trim().slice(0, 340);
    if (falaKwamiValida(textoPuro, msgLimpa) && !jaRepetiuFala(chaveMem, textoPuro)) {
      salvarMemoriaKwami(chaveMem, historico, msgLimpa, textoPuro);
      registrarFalaAntiRepeticao(chaveMem, textoPuro);
      return {
        acao: `${kw.nome} olha para ${pushName} reagindo com seu jeito ${pers.estilo}`,
        fala: textoPuro,
        posFala: `${kw.nome} flutua perto de ${pushName}`,
        pensamento: `Acompanhando a conversa com ${pushName}`,
        tomDelta: tomLocal.delta,
        tomMotivo: tomLocal.motivo,
        usouIA: true
      };
    }
  }

  // Motor Próprio ViperKwamiBrain v49 (100% local, instantâneo, sem chave externa e fiel aos 20 Kwamis!)
  const brainRes = await gerarRespostaViperKwamiBrain({
    kwamiId: kw.id,
    userId,
    pushName,
    mensagemUsuario: msgLimpa,
    rebelde,
    vinculo,
    fome,
    tomLocal
  });
  salvarMemoriaKwami(chaveMem, historico, msgLimpa, brainRes.fala);
  registrarFalaAntiRepeticao(chaveMem, brainRes.fala);
  return brainRes;
}

async function gerarRespostaIAGeral(pergunta, comandosCandidatosTexto = '') {
  const sys =
    `Você é a IA assistente integrada do ViperBot no WhatsApp (dono: Coelred). ` +
    `Responda em português do Brasil de forma clara, criativa e útil. ` +
    (comandosCandidatosTexto ? `Recomende os comandos mais certos desta lista real do bot:\n${comandosCandidatosTexto}` : '');
  const r = await chamarLLMReal(sys, [], pergunta);
  if (r) return r;
  const w = await sintetizarViaWebInstantanea(pergunta);
  if (w) return w;
  return await gerarRespostaViperBrainGeral(pergunta);
}

async function gerarImagemIA(promptUsuario, { largura = 1024, altura = 1024, estilo = 'masterpiece, ultra detailed, cinematic lighting, vibrant colors, sharp focus' } = {}) {
  const promptOriginal = String(promptUsuario || 'superhero in paris at sunset').trim();
  let promptMelhorado = promptOriginal;

  try {
    const sysEnh =
      'You are an expert AI image prompt engineer. Translate the user request into a vivid, rich, accurate English image prompt (max 45 words) preserving every subject, character, pose, clothing, lighting, and setting accurately. Output ONLY the final English prompt, nothing else.';
    const enh = await Promise.race([
      chamarLLMReal(sysEnh, [], promptOriginal),
      new Promise(r => setTimeout(() => r(null), 3500))
    ]);
    if (enh && enh.length > 8 && enh.length < 320 && !/error|limit|sorry/i.test(enh.slice(0, 40))) {
      promptMelhorado = enh.replace(/^["']|["']$/g, '').trim();
    }
  } catch {}

  const promptFinal = `${promptMelhorado}, ${estilo}`;
  const seed = Math.floor(Math.random() * 9999999);
  const urls = [
    `https://image.pollinations.ai/prompt/${encodeURIComponent(promptFinal)}?width=${largura}&height=${altura}&seed=${seed}&nologo=true&enhance=true&model=flux`,
    `https://api.siputzx.my.id/api/ai/flux?prompt=${encodeURIComponent(promptFinal)}`,
    `https://api.ryzendesu.vip/api/ai/flux?prompt=${encodeURIComponent(promptFinal)}`,
    `https://bk9.fun/ai/magicstudio?prompt=${encodeURIComponent(promptFinal)}`,
    `https://image.pollinations.ai/prompt/${encodeURIComponent(promptFinal)}?width=768&height=768&seed=${seed}&nologo=true&model=turbo`
  ];
  for (const url of urls) {
    try {
      const res = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 24000,
        headers: { 'User-Agent': 'ViperBot/41.0' }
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


async function diagnosticarMotorIA() {
  const cfg = lerApiConfigVivo();
  const key = (
    process.env.IA_API_KEY || process.env.GEMINI_API_KEY || process.env.GROQ_API_KEY ||
    process.env.OPENROUTER_API_KEY || process.env.CEREBRAS_API_KEY || process.env.OPENAI_API_KEY || cfg.iaApiKey || ''
  ).trim();
  const t0 = Date.now();
  const resp = await chamarLLMReal('Responda em 1 frase curta em português do Brasil confirmando que a IA está online.', [], 'Olá, teste rápido!');
  const ms = Date.now() - t0;
  return {
    ok: true,
    iaExternaOk: Boolean(resp),
    iaPropriaOk: true,
    motorProprio: 'ViperKwamiBrain v52 (100% Online · 27 Kwamis)',
    ms,
    temChave: Boolean(key),
    tipoChave: !key ? 'Nenhuma (Relays Gratuitos)' : key.startsWith('AIza') ? 'Google Gemini (AIza)' : key.startsWith('gsk_') ? 'Groq (gsk_)' : key.startsWith('csk-') ? 'Cerebras (csk-)' : key.startsWith('sk-or-') ? 'OpenRouter (sk-or-)' : 'OpenAI',
    provedor: ultimoProvedorIA.nome,
    amostra: resp ? resp.slice(0, 140) : (await gerarRespostaViperKwamiBrain({ kwamiId: 'sass', pushName: 'Coelred', mensagemUsuario: 'Oi Sass, tudo bem?' })).fala.slice(0, 140)
  };
}

module.exports = {
  PERSONALIDADES_KWAMI,
  chamarLLMReal,
  gerarDialogoKwamiIA,
  gerarRespostaIAGeral,
  gerarImagemIA,
  avaliarTomMensagem,
  salvarChaveIA,
  lerApiConfigVivo,
  sintetizarViaWebInstantanea,
  diagnosticarMotorIA
};
