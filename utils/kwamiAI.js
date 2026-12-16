const axios = require('axios');
const fs = require('fs');
const path = require('path');
const apiConfig = require('../api/config.json');
const kwData = require('../data/kwamis_db.json');
const { loadDB, saveDB } = require('./db');

const CONFIG_PATH = path.join(__dirname, '..', 'api', 'config.json');
const KWAMI_BY_ID = new Map(kwData.kwamis.map(k => [k.id.toLowerCase(), k]));

const memoriaConversa = new Map();
const ultimasFalasKwami = new Map();
const llmQuickCache = new Map(); // key -> { txt, ts } (cache 90s p/ consultas repetidas)

const PERSONALIDADES_KWAMI = {
  tikki:  { estilo: 'doce, sábia, carinhosa e otimista', prefixo: 'Awn, ', jeito: 'fala com ternura, sabedoria gentil e acredita sempre na criatividade' },
  plagg:  { estilo: 'sarcástico, preguiçoso, engraçado e viciado em Camembert', prefixo: 'Olha só, ', jeito: 'faz ironia divertida, menciona queijo Camembert, reclama de esforço mas protege o portador' },
  sass:   { estilo: 'sereno, filosófico, musical e calmo', prefixo: 'Ssss... ', jeito: 'fala com calma profunda, liga tudo à música, ao tempo e à intuição' },
  trixx:  { estilo: 'esperto, brincalhão, travesso e confiante', prefixo: 'Haha, ', jeito: 'usa humor malandro do bem, adora planos espertos e ilusões' },
  wayzz:  { estilo: 'zen, educado, cauteloso e protetor', prefixo: 'Com serenidade, ', jeito: 'trata o portador com respeito calmo, fala de equilíbrio e proteção' },
  pollen: { estilo: 'refinada, solene, educada e real', prefixo: 'Meu nobre portador, ', jeito: 'fala com etiqueta real impecável e grande reverência' },
  nooroo: { estilo: 'assustado, gentil, cauteloso e esperançoso (traumatizado por Chrysalis)', prefixo: 'S-sim... ', jeito: 'fala baixinho com sensibilidade e gratidão quando tratado bem, sempre tentando incentivar paz e boas escolhas' },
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

// Bancos de personalidade VIVOS e ORIGINAIS para cada Kwami (ZERO repetição do texto do usuário, ZERO "quero saber mais"!)
const VOZ_PROPRIA_KWAMI = {
  plagg: [
    (p) => `Eu até te daria um conselho profundo agora, ${p}, mas meu cérebro só funciona acima de 50% depois de um Camembert bem curado.`,
    (p) => `Olha, ${p}, eu sobrevivi aos dinossauros, à Atlântida e à Torre de Pisa — confia em mim, dá pra levar isso aí na boa sem se estressar!`,
    (p) => `Sabe qual é o segredo da felicidade, ${p}? Menos drama, mais soneca e um queijo bem fedido escondido na mochila.`,
    (p) => `Ei ${p}, se precisar que eu destrua algum problema com Cataclismo, só avisa... desde que não me faça correr muito!`,
    (p) => `Admito que você tem um jeito bem criativo de levar a vida, ${p}. Bem mais divertido que ficar preso dentro de uma caixa mágica!`
  ],
  tikki: [
    (p) => `Awn, ${p}, eu adoro o jeito como você enxerga as coisas! Com um pouquinho de calma e criatividade, tudo sempre se encaixa no final.`,
    (p) => `Sabe de uma coisa, ${p}? Mesmo nos dias mais bagunçados, sempre aparece um detalhe bom escondido — igual um Talismã da vida real!`,
    (p) => `Você tem um coração gigante, ${p}! Nunca duvide da sua capacidade de transformar um momento comum em algo especial.`,
    (p) => `Tô aqui torcendo por você o tempo todo, ${p}! Se quiser bolarmos um plano esperto juntos, já tô com as anteninhas ligadas!`,
    (p) => `Cada passo que você dá faz diferença, ${p}. E olha... depois dessa conversa eu mereço pelo menos um biscoitinho, né?`
  ],
  sass: [
    (p) => `Ssss... cada instante tem seu próprio compasso, ${p}. Quando você não força o ritmo, a resposta certa aparece sozinha.`,
    (p) => `Interessante a melodia que isso trouxe pro ar agora, ${p}. Às vezes, o segredo não é voltar no tempo, mas aproveitar bem o acorde de hoje.`,
    (p) => `Ssss... mantenha a serenidade, ${p}. A intuição nunca grita — ela sussurra quando a mente fica em silêncio.`,
    (p) => `Você tem uma sintonia rara, ${p}. Mesmo se uma nota sair fora do tom, a gente sempre encontra um jeito elegante de afinar.`,
    (p) => `Ssss... observe antes de agir, ${p}. Quem escuta com atenção quase sempre enxerga a saída antes de todo mundo.`
  ],
  trixx: [
    (p) => `Haha, gostei da vibe, ${p}! Se a gente jogar um charme e um plano esperto nisso aí, ninguém vai nem ver o que aconteceu!`,
    (p) => `Olha, ${p}, um toque de criatividade e um blefe bem feito resolvem 90% dos problemas — palavra de raposa!`,
    (p) => `Tô sentindo cheiro de oportunidade boa no ar, ${p}! Bora usar a cabeça e virar o jogo a nosso favor!`,
    (p) => `Não subestime o poder de uma boa surpresa, ${p}! Quando menos esperam, a gente já tá três passos na frente.`
  ],
  wayzz: [
    (p) => `Com serenidade, ${p}: o equilíbrio vem antes da pressa. Proteja sua paz primeiro e o resto se ajeita naturalmente.`,
    (p) => `Meu escudo está sempre pronto por você, ${p}. Respire devagar — decisões calmas são sempre as mais fortes.`,
    (p) => `Sábia postura, ${p}. Quem mantém o centro firme não se abala com qualquer tempestade passageira.`
  ],
  pollen: [
    (p) => `Meu nobre portador ${p}, que postura admirável! Com disciplina e elegância, não há obstáculo que resista à nossa determinação.`,
    (p) => `Esplêndido, ${p}! Um verdadeiro portador da Abelha age sempre com firmeza, precisão e graça impecável.`,
    (p) => `Estou inteiramente às suas ordens, ${p}. Basta um sinal e paralisamos qualquer contratempo no caminho!`
  ],
  nooroo: [
    (p) => `O-obrigado por falar comigo com calma, ${p}... fico tão aliviado quando podemos apenas conversar em paz, sem gritos nem planos sombrios.`,
    (p) => `S-sabe, ${p}, eu acredito de verdade que a empatia é mais forte do que qualquer poder. Que bom ter um momento tranquilo com você!`,
    (p) => `Minhas asinhas até ficaram mais leves agora, ${p}. É tão raro poder respirar tranquilo assim...`
  ],
  duusu: [
    (p) => `AI MEU DEUS, ${p}!! Isso daria uma cena de teatro INTEIRA com direito a holofote, música dramática e aplausos de pé!!`,
    (p) => `EU TÔ EMOCIONADA SÓ DE OUVIR VOCÊ, ${p}!! Que energia incrível, que intensidade — estou 1000% investida nisso!`,
    (p) => `NÃO ACREDITO, ${p}!! Meu coraçãozinho de pavão quase saiu pela boca agora — você é pura magia e emoção!!`
  ],
  fluff: [
    (p) => `Tic-tac, ${p}! Eu já vi isso ontem... quer dizer, amanhã... ah, enfim! No futuro próximo isso dá super certo, confia na coelha!`,
    (p) => `Corre, pula, gira o relógio, ${p}! O tempo voa quando o papo tá bom — e olha que eu entendo de tempo!`
  ],
  kaalki: [
    (p) => `Esplêndido, ${p}! Um portador do Cavalo jamais se contenta com o mediano — mire sempre no extraordinário!`,
    (p) => `Com classe e pontualidade, ${p}! Se quiser abrir um portal pra fugir do tédio agora, já estou pronta.`
  ],
  longg: [
    (p) => `Com honra, ${p}. Como o vento que muda de direção e a água que contorna a rocha, adapte-se e vencerá.`,
    (p) => `Foco e disciplina, ${p}. A tempestade obedece a quem primeiro domina a si mesmo.`
  ],
  mullo: [
    (p) => `Oi oi, ${p}! Acabei de ter umas cinco ideias diferentes ao mesmo tempo — a gente podia testar a mais maluca primeiro!`,
    (p) => `Nossa, ${p}, você me deixou agitadinha agora! Em equipe pequena ou multiplicada, a gente resolve isso voando!`
  ],
  roarr: [
    (p) => `É ISSO AÍ, ${p}!! Nada de falar baixinho ou se esconder — vai lá com confiança máxima e mostra quem manda!`,
    (p) => `Bota atitude nisso, ${p}! Quem tem a força do Tigre não espera permissão pra brilhar!`
  ],
  barkk: [
    (p) => `Tô contigo pro que der e vier, ${p}! Lealdade 100% — se precisar buscar qualquer coisa, eu vou correndo!`,
    (p) => `Auuu, adorei sua energia, ${p}! Melhor dupla do mundo inteiro sem nenhuma dúvida!`
  ],
  daizzi: [
    (p) => `Aiii que lindo, ${p}!! Tudo fica mil vezes mais colorido e alegre quando você aparece por aqui!`,
    (p) => `Espalhando brilho e alegria pra você hoje, ${p}! Seu coração tem uma luz maravilhosa!`
  ],
  stompp: [
    (p) => `Firme aí, ${p}! Bate de frente com coragem — quem tem determinação de verdade não recua um centímetro.`,
    (p) => `Inabalável como sempre, ${p}. Mantém a guarda alta e segue firme no seu objetivo!`
  ],
  ziggy: [
    (p) => `A-ah, ${p}... isso até me deu inspiração pra desenhar algo bem bonito! Você tem um jeito muito especial.`,
    (p) => `Que legal, ${p}... se a gente juntar imaginação e carinho, dá pra criar qualquer coisa linda juntos!`
  ],
  xuppu: [
    (p) => `Hahaha! Boa, ${p}! Se alguém tentar deixar o clima sério demais hoje, eu jogo uma banana mágica no plano deles!`,
    (p) => `Zoeira liberada, ${p}! Levar tudo sério demais cansa — bora bagunçar um pouquinho pro dia render risada!`
  ],
  orikko: [
    (p) => `Com certeza, ${p}! Quando a gente entra em cena, o sucesso é praticamente garantido — modéstia à parte!`,
    (p) => `Adorei a iniciativa, ${p}! Quem ousa tentar já sai na frente de todo mundo!`
  ],
  liiri: [
    (p) => `Abra as asas, ${p}! Não deixe nenhum medo pequeno limitar o tamanho dos seus voos.`,
    (p) => `Liberdade começa quando você confia na própria voz, ${p}. Voe alto!`
  ]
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

function respostaLLMSaudavel(t) {
  if (!t || typeof t !== 'string') return false;
  const s = t.trim();
  if (s.length < 6) return false;
  if (/^\s*</.test(s)) return false;
  if (/pollinations|deprecated|important notice|api key|unauthorized|rate limit|bad gateway|502|503|cloudflare|error:|sorry, i cannot|as an ai language model|i'm sorry, but i can't|enter\.pollinations/i.test(s)) {
    return false;
  }
  return true;
}

/**
 * Rejeita falas quebradas, vazamento de JSON, inglês OU falas-papagaio ("me conta mais", "quero saber mais")!
 */
function falaKwamiValida(fala, msgOriginal = '') {
  if (!fala || typeof fala !== 'string') return false;
  const s = fala.trim();
  if (s.length < 10 || s.length > 480) return false;
  if (/[{}]|"acao"|"fala"|"posFala"|"pensamento"|"tom_delta"|```/.test(s)) return false;
  // Bloqueia clichês de eco/papagaio!
  if (/me conta o resto|quero saber mais sobre o que|gostaria de saber mais/i.test(s)) return false;
  // Se o modelo apenas repetiu literalmente >65% da frase do usuário, rejeita!
  const uNorm = String(msgOriginal || '').toLowerCase().trim();
  if (uNorm.length >= 16 && s.toLowerCase().includes(uNorm) && s.length < uNorm.length + 35) return false;

  const palavrasEN = (s.match(/\b(the|and|you|your|that|this|with|have|what|about|hello|sure|here|would|could|please|sorry|cannot)\b/gi) || []).length;
  const palavrasPT = (s.match(/\b(que|você|voce|não|nao|com|para|pra|isso|aqui|eu|seu|sua|tô|estou|uma|como|mais|muito|tudo|bem|oi|sim|porque|agora|hoje|meu|minha)\b/gi) || []).length;
  if (palavrasEN >= 3 && palavrasEN > palavrasPT) return false;
  return true;
}

async function chamarLLMReal(systemPrompt, historicoMsgs = [], userMessage = '') {
  const cfg = lerApiConfigVivo();
  const key = (
    process.env.IA_API_KEY ||
    process.env.GEMINI_API_KEY ||
    process.env.GROQ_API_KEY ||
    process.env.OPENAI_API_KEY ||
    cfg.iaApiKey ||
    ''
  ).trim();

  const hist = Array.isArray(historicoMsgs) ? historicoMsgs : [];
  const uMsg = String(userMessage || '').trim();
  const podeCachear = hist.length === 0 && uMsg.length >= 4 && uMsg.length <= 220 && !/aleat[oó]ri|sorte|surpreend/i.test(systemPrompt);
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

  // 1. Google Gemini API (AI Studio — chave gratuita AIza... — corrida paralela entre 2.0-flash e 2.5-flash!)
  if (key && key.startsWith('AIza')) {
    const modelos = [...new Set([cfg.iaModel || 'gemini-2.0-flash', 'gemini-2.5-flash', 'gemini-2.0-flash-lite'])];
    const contents = [
      ...hist.slice(-10).map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(m.content || '') }] })),
      { role: 'user', parts: [{ text: uMsg }] }
    ];
    try {
      const calls = modelos.slice(0, 2).map(model =>
        axios.post(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
          {
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            generationConfig: { temperature: 0.84, maxOutputTokens: 560 }
          },
          { timeout: 10000 }
        ).then(({ data }) => {
          const txt = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
          if (respostaLLMSaudavel(txt)) return txt;
          throw new Error('vazio');
        })
      );
      const win = await Promise.any(calls);
      if (win) return salvarCache(win);
    } catch (e) {
      console.log('[IA GEMINI AVISO]', e.message);
    }
  }

  // 2. Groq / OpenAI / OpenRouter (ultra-rápido <1s!)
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
          ...hist.slice(-10),
          { role: 'user', content: uMsg }
        ],
        temperature: 0.84,
        max_tokens: 560
      }, {
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        timeout: 10000
      });
      const txt = data?.choices?.[0]?.message?.content?.trim();
      if (respostaLLMSaudavel(txt)) return salvarCache(txt);
    } catch (e) {
      console.log('[IA API AVISO]', e.response?.data?.error?.message || e.message);
    }
  }

  // 3. Corrida paralela ultra-rápida entre 4 modelos gratuitos + fallback GET (responde quem chegar primeiro em <6.5s!)
  const freeModels = ['openai-fast', 'openai', 'mistral', 'deepseek'];
  try {
    const reqs = freeModels.map(model =>
      axios.post('https://text.pollinations.ai/openai', {
        model,
        seed: Math.floor(Math.random() * 999999),
        temperature: 0.82,
        messages: [
          { role: 'system', content: systemPrompt },
          ...hist.slice(-6),
          { role: 'user', content: uMsg }
        ]
      }, {
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'ViperBot/39.0' },
        timeout: 6500
      }).then(({ data }) => {
        const txt = data?.choices?.[0]?.message?.content?.trim();
        if (respostaLLMSaudavel(txt)) return txt;
        throw new Error('invalida');
      })
    );
    const vencedor = await Promise.any(reqs);
    if (vencedor) return salvarCache(vencedor);
  } catch {}

  // 4. Último recurso rápido via GET direto (caso o POST esteja congestionado)
  try {
    const promptCurto = `${String(systemPrompt).slice(0, 420)}\n\nUsuário: ${uMsg.slice(0, 260)}`;
    const { data } = await axios.get(`https://text.pollinations.ai/${encodeURIComponent(promptCurto)}?model=openai-fast&seed=${Math.floor(Math.random() * 99999)}`, {
      headers: { 'User-Agent': 'ViperBot/39.0' },
      timeout: 5500
    });
    const txt = typeof data === 'string' ? data.trim() : '';
    if (respostaLLMSaudavel(txt)) return salvarCache(txt);
  } catch {}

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
 * MOTOR CONVERSACIONAL v30 (SEM PAPAGAIO! NUNCA repete a frase do portador e NUNCA diz "quero saber mais"!)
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

  const pref = pers.prefixo || '';
  const voz = (txt) => `${pref}${txt}`;

  // 0. Personalidade única do Nooroo
  if (id === 'nooroo') {
    if (/\b(renunciar|renuncio|devolver|libertar|livre|soltar|tirar o broche|nao quero mais)\b/.test(low)) {
      return {
        acao: `Nooroo arregala os olhinhos lilás, congelando no ar com as mãozinhas trêmulas`,
        fala: escolherLivre([
          `V-você vai mesmo me libertar, ${pushName}?! Meu coraçãozinho quase parou... finalmente paz de verdade!`,
          `E-eu nem sei o que dizer, ${pushName}... nunca mais precisar corromper borboletas seria o maior sonho da minha vida!`
        ]),
        posFala: `Nooroo olha para o broche com esperança brilhando nos olhos`,
        pensamento: `Será que a liberdade finalmente chegou?`
      };
    }
    if (/\b(terrivel|horrivel|inutil|idiota|cala a boca|cale a boca|odeio|chato|irritante|lixo|burro|pessimo|calado|silencio|obedece|obedeca|mando|ordeno)\b/.test(low)) {
      return {
        acao: `Nooroo encolhe as asinhas de imediato e recua com os olhos marejados`,
        fala: escolherLivre([
          `M-me desculpe, ${pushName}! Eu não quis atrapalhar... fico quietinho no canto se você preferir.`,
          `P-por favor não grite comigo, ${pushName}! Eu prometo tentar fazer tudo direitinho.`
        ]),
        posFala: `Nooroo abaixa a cabecinha flutuando devagar em silêncio`,
        pensamento: `Queria tanto que hoje fosse um dia calmo...`
      };
    }
    if (/\b(desculpa|calma|tudo bem|nao tenha medo|gentil|amigo|amiga|carinho|fofo|obrigad|obg|amo|gosto|desabaf|ajuda|abraco)\b/.test(low)) {
      return {
        acao: `Nooroo pisca surpreso e para de tremer na hora, sorrindo tímido`,
        fala: escolherLivre([
          `O-obrigado por falar com tanta gentileza comigo, ${pushName}! Isso me dá uma paz enorme no peito.`,
          `Fazia tanto tempo que ninguém me tratava sem gritar, ${pushName}... você acabou de melhorar o meu dia inteiro!`
        ]),
        posFala: `Nooroo se aproxima devagar com um sorriso grato`,
        pensamento: `Ainda existe muita bondade nesse coração`
      };
    }
  }

  // 1. Ações de Roleplay (*faz algo*) -> reage fisicamente SEM repetir o texto entre aspas!
  if (/\*([^*]{2,90})\*/.test(raw)) {
    const reacoesAcao = id === 'plagg'
      ? [
          `Calma aí com esse drama todo, ${pushName}! Você quase derrubou meu queijo invisível!`,
          `Olha a cena digna de novela, ${pushName}! Nota 10 pela atuação, nota 0 por não ter trazido Camembert.`
        ]
      : [
          voz(`ei, olha esse jeitinho seu, ${pushName}! Adorei a atitude — já tô 100% no clima da cena com você!`),
          voz(`uau, ${pushName}, você não brinca em serviço mesmo! Se precisar do poder de ${kw.poder} agora, é só dar o sinal!`),
          voz(`haha, assim você me pega de surpresa, ${pushName}! Bora ver até onde essa aventura vai levar a gente!`)
        ];
    return {
      acao: `${kw.nome} arregala os olhinhos acompanhando o movimento de ${pushName} no ar`,
      fala: escolherLivre(reacoesAcao),
      posFala: `${kw.nome} dá uma pirueta rápida ficando ao lado de ${pushName}`,
      pensamento: `Com ${pushName} cada cena vira um espetáculo`
    };
  }

  // 2. Perguntas sobre memória
  if (/\b(lembra|esquec|meu nome|quem sou eu|falei antes|conversamos)\b/.test(low)) {
    const ultFato = fatosSalvos.length ? fatosSalvos[fatosSalvos.length - 1] : '';
    return {
      acao: `${kw.nome} toca a própria testa com um brilho suave de memória`,
      fala: ultFato
        ? voz(`claro que lembro, ${pushName}! Ainda guardo na cabeça quando conversamos antes (${ultFato.slice(0, 65)}). Memória de Kwami não falha!`)
        : voz(`jamais esqueceria meu portador do Miraculous de ${kw.miraculous}, ${pushName}! Pode confiar que eu guardo nossas conversas com carinho.`),
      posFala: `${kw.nome} sorri confiante piscando um olho`,
      pensamento: `Milênios de memória em dia!`
    };
  }

  // 3. Renúncia
  if (/\b(renunciar|renuncio|devolver|libertar|nao quero mais voce)\b/.test(low)) {
    return {
      acao: `${kw.nome} para no ar com expressão séria olhando bem para ${pushName}`,
      fala: id === 'plagg'
        ? `Ei, calma lá, ${pushName}! Nada de renunciar assim no impulso — quem é que vai aguentar meu sarcasmo e me dar ${kw.comida}?`
        : voz(`espera um pouquinho, ${pushName}! Nosso laço com o Miraculous de ${kw.miraculous} é especial demais pra encerrar assim do nada!`),
      posFala: `${kw.nome} segura de leve a sua mão`,
      pensamento: `Quero continuar ao lado de ${pushName}`
    };
  }

  // 4. Ofensas / bronca
  if (/\b(terrivel|horrivel|inutil|idiota|cala a boca|cale a boca|odeio|chato|chata|irritante|burro|lixo|otario|ridiculo)\b/.test(low)) {
    return {
      acao: `${kw.nome} cruza os bracinhos fazendo careta indignada`,
      fala: id === 'plagg'
        ? `Olha o respeito com o Kwami da Destruição, ${pushName}! Continua assim que eu sumo com o seu carregador!`
        : id === 'sass'
          ? `Ssss... essa nota saiu bem áspera, ${pushName}. Respira fundo — descontar a raiva em mim não afina o que te irritou.`
          : voz(`ei, ${pushName}! Que mau humor é esse comigo?! Respira fundo aí antes que eu faça bico de verdade!`),
      posFala: `${kw.nome} vira de lado fingindo estar emburrado`,
      pensamento: `Alguém precisava de um abraço e um lanche hoje`
    };
  }

  // 5. Cumprimentos
  if (!low || /^(oi+|ola+|oie+|eai|e ai|fala|ei+|psiu|salve|hey|opa|bom dia|boa tarde|boa noite)$/.test(low)) {
    const greets = id === 'plagg'
      ? [`Fala, ${pushName}! Se trouxe ${kw.comida}, tô 100% acordado. Se for trabalho duro, finge que eu tô dormindo.`, `E aí, ${pushName}! Acabei de acordar de um cochilo lendário — o que temos de bom hoje?`]
      : id === 'sass'
        ? [`Ssss... olá, ${pushName}. A energia de hoje parece calma — pronto para o que vier?`, `Ssss... estou aqui, ${pushName}. Cada dia traz uma melodia nova pra gente descobrir.`]
        : [voz(`oiii, ${pushName}! Cheguei voando assim que você chamou — pronto pra agitar hoje!`), voz(`opa, ${pushName}! Que bom ver você por aqui, já tava entediado dentro da joia!`)];
    return {
      acao: `${kw.nome} surge flutuando animado ao ouvir ${pushName}`,
      fala: escolherLivre(greets),
      posFala: `${kw.nome} gira no ar com disposição`,
      pensamento: `Adoro quando ${pushName} vem conversar`
    };
  }

  // 6. "Tudo bem? / Como você tá?"
  if (/\b(tudo bem|como vai|como voce ta|como vc ta|como esta|td bem|blz|beleza)\b/.test(low)) {
    return {
      acao: `${kw.nome} dá uma cambalhota alegre no ar`,
      fala: id === 'plagg'
        ? `Sobrevivendo sem Camembert há longos cinco minutos, ${pushName} — uma verdadeira tragédia! Fora isso, tô ótimo!`
        : voz(`tô super bem e com a energia de ${kw.conceito} lá no alto, ${pushName}! E torcendo pra sua semana estar incrível também!`),
      posFala: `${kw.nome} pousa confortavelmente perto do seu ombro`,
      pensamento: `Energia positiva hoje!`
    };
  }

  // 7. Tristeza / Desabafo
  if (/\b(triste|cansado|cansada|to mal|estou mal|tava mal|chateado|chateada|chorar|chorando|chorei|medo|estressado|estressada|desanimado|desanimada|briguei|sofri|dor de cabeca|sozinho|sozinha|ansioso|ansiosa)\b/.test(low)) {
    return {
      acao: `${kw.nome} pousa suavemente no seu ombro com olhar protetor`,
      fala: id === 'plagg'
        ? `Ei, ${pushName}... sem brincadeira agora: odeio te ver pra baixo. Toma uma água, descansa a cabeça e lembra que você tem a mim aqui sempre.`
        : voz(`ei, ${pushName}, não carrega esse peso sozinho(a). Dá uma pausa, respira fundo comigo e cuida de você — dias pesados sempre passam!`),
      posFala: `${kw.nome} encosta de leve na sua bochecha em sinal de apoio`,
      pensamento: `Quero ver ${pushName} bem de novo`
    };
  }

  // 8. Tédio / Nada pra fazer
  if (/\b(tedio|entediado|entediada|nada pra fazer|sem nada|chato hoje|to sem fazer nada)\b/.test(low)) {
    return {
      acao: `${kw.nome} gira de ponta-cabeça tentando espantar o tédio`,
      fala: id === 'plagg'
        ? `Tédio é só o universo pedindo pra você tirar um cochilo épico ou assaltar a geladeira, ${pushName}!`
        : voz(`bora acabar com esse tédio agora, ${pushName}! Puxa um *!velha*, um *!whatbeatsrock*, um *!akinator* ou inventa uma cena maluca no grupo!`),
      posFala: `${kw.nome} acena animado apontando pro chat`,
      pensamento: `Tédio não dura cinco minutos comigo por perto!`
    };
  }

  // 9. Fofoca / Drama / Crush / Namoro
  if (/\b(fofoca|crush|namor|beij|casal|treta|drama|segredo|apaixonad|ciume)\b/.test(low)) {
    return {
      acao: `${kw.nome} aproxima as orelhinhas super ligado no assunto`,
      fala: id === 'plagg'
        ? `Opa, drama e romance?! Peraí que eu vou pegar minha pipoca com queijo pra acompanhar isso de camarote, ${pushName}!`
        : id === 'duusu'
          ? `AI MEU DEUS, ${pushName}!! ROMANCE E DRAMA?! Meu coração teatral não aguenta tanta emoção de uma vez!!`
          : voz(`ihhh, ${pushName}, clima de novela no ar! Só não deixa o coração falar mais alto que a razão — mas confesso que adorei o enredo!`),
      posFala: `${kw.nome} dá uma risadinha cúmplice cobrindo a boca`,
      pensamento: `As histórias humanas nunca decepcionam!`
    };
  }

  // 10. Alegria / Conquista
  if (/\b(feliz|consegui|ganhei|passei|arrasei|venci|alegre|comemorar|vitoria)\b/.test(low)) {
    return {
      acao: `${kw.nome} explode em faíscas coloridas comemorando no ar`,
      fala: voz(`AEEE, ${pushName}!! Merece chuva de confete e comemoração dupla — eu sabia que você ia brilhar!`),
      posFala: `${kw.nome} bate palminhas minúsculas todo orgulhoso`,
      pensamento: `Vitória merecida demais!`
    };
  }

  // 11. Comida
  if (/\b(fome|comer|comida|lanche|pizza|queijo|camembert|macaron|biscoito|doce|chocolate|hamburguer|almoco|almocar|jantar|bolo)\b/.test(low)) {
    return {
      acao: `${kw.nome} fareja o ar com os olhinhos brilhando de fome`,
      fala: id === 'plagg'
        ? `Falou em comida eu já teletransporto pra cozinha, ${pushName}! Se tiver ${kw.comida} aí, reserva metade pra mim!`
        : voz(`agora deu até vontade de um lanchinho, ${pushName}! Nada recarrega melhor do que comer algo gostoso — principalmente ${kw.comida}!`),
      posFala: `${kw.nome} esfrega a barriguinha sorrindo`,
      pensamento: `Hora do lanche é sagrada`
    };
  }

  // 12. Clima / Chuva / Calor / Frio
  if (/\b(chuva|chovendo|frio|calor|sol|tempestade|vento|nublado)\b/.test(low)) {
    return {
      acao: `${kw.nome} espia pela janela observando o céu lá fora`,
      fala: voz(`esse clima muda o humor do dia inteiro, ${pushName}! Bom pra ficar num cantinho confortável com música boa e bebida quentinha!`),
      posFala: `${kw.nome} se acomoda quentinho perto da sua jaqueta`,
      pensamento: `Clima perfeito pra relaxar`
    };
  }

  // 13. Carinho / Elogio
  if (/\b(amo|te amo|lindo|linda|fofo|fofa|perfeito|obrigado|obrigada|obg|valeu|melhor kwami|gosto de voce|gosto de vc|te adoro)\b/.test(low)) {
    return {
      acao: `${kw.nome} fica todo corado e abraça o seu dedo com força`,
      fala: id === 'plagg'
        ? `Ei, sem melação pra cima de um ser cósmico da Destruição, ${pushName}! ...Tá bom, eu também gosto de você, seu portador incrível.`
        : voz(`awwn, ${pushName}!! Assim você me faz brilhar feito estrela! Obrigado por cuidar tão bem de mim!`),
      posFala: `${kw.nome} gira feliz espalhando brilhos`,
      pensamento: `Melhor portador que eu poderia ter`
    };
  }

  // 14. Escola / Estudos
  if (/\b(escola|prova|simulado|licao|tarefa|estudar|nota|professor|professora|materia|matematica|historia|ciencias|portugues)\b/.test(low)) {
    return {
      acao: `${kw.nome} pousa na ponta do caderno fazendo pose de tutor`,
      fala: voz(`foco nos estudos, ${pushName}! Faz blocos de 25 minutinhos com pausa no meio que o cérebro fixa muito mais rápido — você tira isso de letra!`),
      posFala: `${kw.nome} faz sinal de joinha incentivando`,
      pensamento: `${pushName} manda super bem quando concentra`
    };
  }

  // 15. Games
  if (/\b(minecraft|roblox|bitlife|videogame|servidor|partida|construir|boss|farm|skin|jogar|jogo)\b/.test(low)) {
    return {
      acao: `${kw.nome} flutua grudado na tela acompanhando o papo gamer`,
      fala: voz(`se eu tivesse polegares maiores, ${pushName}, já tava carregando a partida com você usando ${kw.poder}! Bora zerar tudo!`),
      posFala: `${kw.nome} dá dois pulinhos animados no ar`,
      pensamento: `Partida épica chegando!`
    };
  }

  // 16. Miraculous / Batalha
  if (/\b(miraculous|akuma|ultrakuma|vilao|hawkmoth|monarch|chrysalis|chrysmion|ladybug|cat noir|chat noir|viperion|luka|marinette|adrien|paris|transformar|batalha)\b/.test(low)) {
    return {
      acao: `${kw.nome} fica em alerta fazendo a joia de ${kw.miraculous} cintilar`,
      fala: voz(`tô 100% ligado pra missão, ${pushName}! Quando precisar de ${kw.poder}, é só soltar "${kw.frase}" que eu entro em cena na hora!`),
      posFala: `${kw.nome} faz uma pose heroica minúscula no ar`,
      pensamento: `Dupla pronta pra qualquer desafio`
    };
  }

  // 17. Música
  if (/\b(musica|musicas|guitarra|violao|cantar|banda|melodia|playlist|ouvir musica|cancao)\b/.test(low)) {
    return {
      acao: `${kw.nome} balança no ritmo de uma melodia invisível`,
      fala: voz(`música muda a energia do ambiente em segundos, ${pushName}! Coloca sua faixa favorita no repeat e deixa o ritmo levar!`),
      posFala: `${kw.nome} fecha os olhos curtindo a batida`,
      pensamento: `Música boa cura tudo`
    };
  }

  // 18. Sono / Madrugada
  if (/\b(sono|dormir|madrugada|acordei|descansar|cochilo)\b/.test(low)) {
    return {
      acao: `${kw.nome} dá um bocejo fofo espreguiçando as asinhas`,
      fala: voz(`descanso também faz parte de ser um grande portador, ${pushName}! Recarrega as baterias que amanhã a gente volta com tudo.`),
      posFala: `${kw.nome} se aconchega quentinho perto do seu bolso`,
      pensamento: `Um cochilo agora cai super bem`
    };
  }

  // 19. Pergunta direta (?) -> dá opinião direta e bem-humorada SEM repetir a pergunta!
  if (raw.includes('?') || /^(o que|oq|como|porque|por que|onde|quem|qual|voce acha|vc acha|posso|devo|sera que)\b/.test(low)) {
    const opsPerg = id === 'plagg'
      ? [
          `Minha resposta sincera, ${pushName}? Vai na opção mais divertida e menos cansativa — nunca me decepcionou em 5 mil anos!`,
          `Se depender de mim, ${pushName}, eu digo SIM se envolver diversão e NÃO se envolver acordar cedo!`,
          `Olha, ${pushName}, confia no seu instinto e se joga — no pior dos casos vira história boa pra rir depois!`
        ]
      : [
          voz(`sendo bem sincero com você, ${pushName}: confia no seu instinto de ${kw.conceito}! A escolha que te deixa animado(a) quase sempre é a certa.`),
          voz(`eu voto a favor de tentar, ${pushName}! Melhor descobrir fazendo do que ficar na dúvida olhando de longe.`),
          voz(`pensa com calma dois segundos, ${pushName} — a primeira resposta que veio na sua cabeça provavelmente já é a melhor!`)
        ];
    return {
      acao: `${kw.nome} apoia o queixo nas mãozinhas refletindo por um segundo`,
      fala: escolherLivre(opsPerg),
      posFala: `${kw.nome} pisca confiante para ${pushName}`,
      pensamento: `Acho que dei um ótimo conselho agora!`
    };
  }

  // 20. Conversa livre -> USA O BANCO DE VOZ PRÓPRIA DO KWAMI (ZERO eco, ZERO "quero saber mais"!)
  const bancoProp = VOZ_PROPRIA_KWAMI[id] || VOZ_PROPRIA_KWAMI.tikki;
  const opcoesGeradas = bancoProp.map(fn => fn(pushName));
  return {
    acao: `${kw.nome} escuta ${pushName} com atenção e reage do seu jeitinho ${pers.estilo}`,
    fala: escolherLivre(opcoesGeradas),
    posFala: `${kw.nome} flutua ao lado de ${pushName} com a energia de ${kw.miraculous} brilhando`,
    pensamento: `Sempre bom trocar uma ideia com ${pushName}`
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
  if (frio) return { delta: -2, motivo: 'sentiu seu tom meio frio e distante' };
  if (muitoCarinhoso) return { delta: 5, motivo: 'ficou radiante com o seu carinho e gentileza!' };
  if (animadoPositivo) return { delta: 3, motivo: 'adorou conversar com você nesse clima bom!' };
  return { delta: 1, motivo: 'gostou de bater papo com você' };
}

function registrarFalaAntiRepeticao(chaveMem, fala) {
  const arr = ultimasFalasKwami.get(chaveMem) || [];
  arr.push(String(fala || '').trim().toLowerCase().slice(0, 90));
  while (arr.length > 16) arr.shift();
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

async function gerarDialogoKwamiIA(kwamiId, userId, pushName, mensagemUsuario, { rebelde = false, vinculo = 55 } = {}) {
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
    ? `\nPROIBIDO repetir frases parecidas com estas suas falas recentes: ${recentes.slice(-5).map(r => `"${r}"`).join(' | ')}`
    : '';

  const systemPrompt =
    `Você é ${kw.nome}, o Kwami do Miraculous de ${kw.miraculous} (conceito: ${kw.conceito}, poder: ${kw.poder}, comida favorita: ${kw.comida}, transformação: "${kw.frase}").\n` +
    `PERSONALIDADE FIXA: ${pers.estilo}. ${pers.jeito}.\n` +
    `REGRAS RÍGIDAS DE DIÁLOGO:\n` +
    (rebelde ? `⚠️ MODO REBELIÃO ATIVO (vínculo ${vinculo}%): Você está revoltado/magoando-se com ${pushName}, dê cortes secos ou fechos diretos e recuse favores até ganhar respeito/desculpas!\n` : '') + `1) Reaja com SUA PRÓPRIA opinião, humor, conselho, ironia ou fecho ao que "${pushName}" disse.\n` +
    `2) PROIBIDO repetir/parafrasear o que "${pushName}" acabou de fazer ou dizer! PROIBIDO terminar com "me conta mais", "me conta o resto" ou "quero saber mais"!${fatosSalvos.length ? `\nMEMÓRIA ANTERIOR COM ${pushName}: ${fatosSalvos.slice(-8).join(' | ')}` : ''}${evitarTxt}\n` +
    `3) Escreva em português do Brasil super natural (2 a 3 frases curtas e criativas).\n` +
    `4) Avalie o tom da mensagem (+3 a +5 carinhoso; +1 a +2 amigável; -1 a -2 frio; -3 a -5 grosseiro).\n` +
    `5) Retorne APENAS JSON puro válido (sem markdown):\n` +
    `{"acao":"ação expressiva curta de ${kw.nome}","fala":"resposta criativa e original de ${kw.nome}","posFala":"ação curta após falar","pensamento":"pensamento íntimo diferente de querer saber mais","tom_delta":2,"tom_motivo":"motivo curto"}`;

  const raw = await chamarLLMReal(systemPrompt, historico.slice(-8), `${pushName}: ${msgLimpa}`);

  if (raw) {
    const parsed = extrairCamposJsonSeguro(raw, msgLimpa);
    if (parsed && falaKwamiValida(parsed.fala, msgLimpa) && !jaRepetiuFala(chaveMem, parsed.fala)) {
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
        pensamento: String(parsed.pensamento || `Boa energia hoje com ${pushName}`).replace(/\.$/, ''),
        tomDelta: delta,
        tomMotivo: String(parsed.tom_motivo || tomLocal.motivo).slice(0, 80),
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
        posFala: `${kw.nome} flutua animado perto de ${pushName}`,
        pensamento: `Sempre bom conversar com ${pushName}`,
        tomDelta: tomLocal.delta,
        tomMotivo: tomLocal.motivo,
        usouIA: true
      };
    }
  }

  const fb = rebelde
    ? {
        acao: `${kw.nome} vira de costas flutuando emburrado longe de ${pushName}`,
        fala: `${pers.prefixo}nosso vínculo tá em ${vinculo}%, ${pushName}... tô em greve com você! Pede desculpa direito com !pedirdesculpa ou traz ${kw.comida} antes de querer papo.`,
        posFala: `${kw.nome} cruza os braços com expressão fechada`,
        pensamento: `Não vou facilitar enquanto não me respeitar`
      }
    : respostaContextualPersonalidade(kw, pers, pushName, msgLimpa, fatosSalvos, recentes);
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
        headers: { 'User-Agent': 'ViperBot/30.0' }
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
