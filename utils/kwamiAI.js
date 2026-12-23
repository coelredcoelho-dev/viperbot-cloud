const axios = require('axios');
const fs = require('fs');
const path = require('path');
const apiConfig = require('../api/config.json');
const kwData = require('../data/kwamis_db.json');
const { loadDB, saveDB } = require('./db');
const {
  KWAMI_PROFILES,
  getKwamiVoice,
  getEmojiKwami,
  avaliarTomMensagem,
  gerarDialogoKwamiProprio,
  gerarRespostaViperIAPropria,
  buscarWikipediaPT
} = require('./viperAI');

const CONFIG_PATH = path.join(__dirname, '..', 'api', 'config.json');
const KWAMI_BY_ID = new Map(kwData.kwamis.map(k => [k.id.toLowerCase(), k]));

const memoriaConversa = new Map();
const llmQuickCache = new Map();
let ultimoStatusIA = {
  provedor: 'Nenhum ainda',
  modelo: '',
  em: null,
  ultimoErro: ''
};

// Mantém PERSONALIDADES_KWAMI no formato esperado por kwamiV22.js e api/server.js!
const PERSONALIDADES_KWAMI = Object.fromEntries(
  Object.entries(KWAMI_PROFILES).map(([id, p]) => [
    id,
    { estilo: p.estilo, prefixo: p.prefixo || '', jeito: p.jeito }
  ])
);

function lerApiConfigVivo() {
  let cfgFile = apiConfig;
  try { cfgFile = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')); } catch {}
  try {
    const dbCfg = loadDB('ia_config_v44', {});
    if (dbCfg && dbCfg.iaApiKey) return { ...cfgFile, ...dbCfg, _origemDb: true };
  } catch {}
  return cfgFile;
}

function obterChaveAtiva() {
  const cfg = lerApiConfigVivo();
  const chaveEnv = (
    process.env.IA_API_KEY ||
    process.env.GEMINI_API_KEY ||
    process.env.VERTEX_API_KEY ||
    process.env.GROQ_API_KEY ||
    process.env.OPENROUTER_API_KEY ||
    process.env.CEREBRAS_API_KEY ||
    process.env.MISTRAL_API_KEY ||
    process.env.OPENAI_API_KEY ||
    ''
  ).trim();
  const chaveDb = String(cfg.iaApiKey || '').trim();

  // Se o dono salvou uma chave nova pelo Painel Web ou !setia (Supabase), ela tem prioridade sobre env antiga!
  const key = (cfg._origemDb && chaveDb) ? chaveDb : (chaveEnv || chaveDb);
  const origem = (cfg._origemDb && chaveDb) ? 'Supabase (!setia / Painel Web)' : (chaveEnv ? 'Render Environment' : (chaveDb ? 'api/config.json' : 'Nenhuma'));
  return { key, cfg, origem };
}

function identificarTipoChave(key) {
  if (!key) return 'Nenhuma (usando ViperAI local)';
  if (key.startsWith('AQ.')) return 'Google AI Studio / Gemini (AQ.)';
  if (key.startsWith('AIza')) return 'Google AI Studio / Gemini (AIza)';
  if (key.startsWith('gsk_')) return 'Groq Llama 3.3 (gsk_)';
  if (key.startsWith('sk-or-')) return 'OpenRouter (sk-or-)';
  if (key.startsWith('csk-')) return 'Cerebras (csk-)';
  if (key.startsWith('sk-')) return 'OpenAI (sk-)';
  return 'Chave Personalizada';
}

function salvarChaveIA(novaKey, modeloOpcional = '') {
  const cfg = lerApiConfigVivo();
  const limpa = String(novaKey || '').replace(/[\s"'`]/g, '').trim();
  cfg.iaApiKey = limpa;
  if (modeloOpcional) {
    cfg.iaModel = modeloOpcional.trim();
  } else if (limpa.startsWith('AQ.') || limpa.startsWith('AIza')) {
    cfg.iaModel = 'gemini-3.5-flash-lite';
    cfg.iaBaseUrl = 'https://generativelanguage.googleapis.com/v1beta/models';
  } else if (limpa.startsWith('gsk_')) {
    cfg.iaModel = 'llama-3.3-70b-versatile';
    cfg.iaBaseUrl = 'https://api.groq.com/openai/v1/chat/completions';
  } else if (limpa.startsWith('sk-or-')) {
    cfg.iaModel = 'meta-llama/llama-3.3-70b-instruct:free';
    cfg.iaBaseUrl = 'https://openrouter.ai/api/v1/chat/completions';
  } else if (limpa.startsWith('csk-')) {
    cfg.iaModel = 'llama-3.3-70b';
    cfg.iaBaseUrl = 'https://api.cerebras.ai/v1/chat/completions';
  } else {
    cfg.iaModel = 'gpt-4o-mini';
    cfg.iaBaseUrl = 'https://api.openai.com/v1/chat/completions';
  }
  const registro = {
    iaApiKey: cfg.iaApiKey,
    iaModel: cfg.iaModel,
    iaBaseUrl: cfg.iaBaseUrl,
    atualizadoEm: Date.now()
  };
  try { fs.writeFileSync(CONFIG_PATH, JSON.stringify({ ...cfg, ...registro }, null, 2), 'utf8'); } catch {}
  try { saveDB('ia_config_v44', registro); } catch {}
  ultimoStatusIA.ultimoErro = '';
  return { ...cfg, ...registro };
}

function respostaLLMSaudavel(t) {
  if (!t || typeof t !== 'string') return false;
  const s = t.trim();
  if (s.length < 2) return false;
  if (/^\s*</.test(s)) return false;
  if (/api key not valid|unauthorized|invalid_api_key|rate limit exceeded|quota exceeded|as an ai language model/i.test(s)) return false;
  return true;
}

function formatarErroAxios(err) {
  const st = err?.response?.status;
  const msgApi = err?.response?.data?.error?.message || err?.response?.data?.message || err?.message || 'erro desconhecido';
  return `${st ? `HTTP ${st}: ` : ''}${String(msgApi).slice(0, 140)}`;
}

/**
 * MOTOR GENERATIVO REAL v54.1:
 * - Google AI Studio (`AQ.` e `AIza`): usa header oficial `x-goog-api-key` em `generativelanguage.googleapis.com`
 *   PRIMEIRO + `thinkingConfig: { thinkingBudget: 0 }` nos modelos 2.5 (evita cortar JSON no pensamento!),
 *   com fallback OpenAI-compat (`v1beta/openai/chat/completions`) e Vertex AI Express por último!
 * - Groq (`gsk_`), OpenRouter (`sk-or-`), Cerebras (`csk-`), OpenAI (`sk-`).
 */
const modelosDescobertosCache = new Map(); // keyPrefix -> { lista, ts }

/**
 * Consulta GET /v1beta/models na conta do usuário para descobrir automaticamente
 * quais modelos Gemini estão ativos (ex: gemini-3.5-flash-lite, gemini-3.8-flash, etc.)
 * — assim o bot NUNCA mais quebra com HTTP 404 quando o Google trocar versões!
 */
async function descobrirModelosGeminiDisponiveis(key) {
  const kId = String(key || '').slice(0, 14);
  const hit = modelosDescobertosCache.get(kId);
  if (hit && Date.now() - hit.ts < 30 * 60 * 1000) return hit.lista;

  try {
    const { data } = await axios.get('https://generativelanguage.googleapis.com/v1beta/models', {
      headers: { 'x-goog-api-key': key },
      timeout: 7000
    });
    const raw = Array.isArray(data?.models) ? data.models : [];
    const validos = raw
      .filter(m =>
        Array.isArray(m?.supportedGenerationMethods) &&
        m.supportedGenerationMethods.includes('generateContent') &&
        /^models\/gemini-/i.test(String(m?.name || '')) &&
        !/embedding|imagen|veo|tts|audio|live|aqa|vision-only|robotics|computer-use/i.test(String(m?.name || ''))
      )
      .map(m => String(m.name).replace(/^models\//i, '').trim());

    // Ordena priorizando flash-lite e flash mais recentes!
    const pontuar = (nm) => {
      let s = 0;
      const mVer = nm.match(/gemini-(\d+(?:\.\d+)?)/i);
      if (mVer) s += parseFloat(mVer[1]) * 100;
      if (/flash-lite/i.test(nm)) s += 40;
      else if (/flash/i.test(nm)) s += 30;
      if (/exp|preview/i.test(nm)) s -= 12;
      if (/pro/i.test(nm)) s -= 5;
      return s;
    };
    const ordenados = [...new Set(validos)].sort((a, b) => pontuar(b) - pontuar(a));
    if (ordenados.length) {
      modelosDescobertosCache.set(kId, { lista: ordenados, ts: Date.now() });
      console.log('🧠 [GEMINI AUTO-DISCOVERY] Modelos ativos na chave:', ordenados.slice(0, 5).join(', '));
      return ordenados;
    }
  } catch (e) {
    console.log('⚠️ [GEMINI AUTO-DISCOVERY]:', formatarErroAxios(e));
  }
  return [];
}

async function chamarLLMComChave(systemPrompt, historicoMsgs = [], userMessage = '', { maxTokens = 900, temperature = 0.88 } = {}) {
  const { key, cfg } = obterChaveAtiva();
  if (!key) return null;

  const hist = Array.isArray(historicoMsgs) ? historicoMsgs : [];
  const uMsg = String(userMessage || '').trim();
  if (!uMsg) return null;

  const podeCachear = hist.length === 0 && uMsg.length >= 4 && uMsg.length <= 200 && !/kwami|aleat[oó]ri|sorte/i.test(systemPrompt);
  const cacheKey = podeCachear ? `${String(systemPrompt).slice(0, 70)}::${uMsg.toLowerCase()}` : '';
  if (cacheKey) {
    const hit = llmQuickCache.get(cacheKey);
    if (hit && Date.now() - hit.ts < 90 * 1000) return hit.txt;
  }

  const registrarWin = (txt, provedor, modelo) => {
    ultimoStatusIA = { provedor, modelo, em: new Date().toISOString(), ultimoErro: '' };
    if (cacheKey && txt) {
      llmQuickCache.set(cacheKey, { txt, ts: Date.now() });
      if (llmQuickCache.size > 120) llmQuickCache.delete(llmQuickCache.keys().next().value);
    }
    return txt;
  };

  // 1. GOOGLE AI STUDIO (AQ. e AIza) COM AUTO-DESCOBERTA DE MODELOS + GEMINI 3.5/3.8 + RETRY INTELIGENTE!
  if (key.startsWith('AQ.') || key.startsWith('AIza')) {
    const descobertos = await descobrirModelosGeminiDisponiveis(key);
    const modeloSalvo = cfg.iaModel && /gemini/i.test(cfg.iaModel) && !/gemini-2\.(0|5)-flash/i.test(cfg.iaModel) ? cfg.iaModel : '';
    const modelos = [...new Set([
      ...(modeloSalvo ? [modeloSalvo] : []),
      ...descobertos.slice(0, 4),
      'gemini-3.5-flash-lite',
      'gemini-3.8-flash',
      'gemini-2.5-flash',
      'gemini-2.5-flash-lite'
    ])];

    const contents = [
      ...hist.slice(-10).map(m => ({
        role: m.role === 'assistant' || m.role === 'model' ? 'model' : 'user',
        parts: [{ text: String(m.content || '') }]
      })),
      { role: 'user', parts: [{ text: uMsg }] }
    ];

    const montarPayload = () => ({
      systemInstruction: { parts: [{ text: String(systemPrompt || 'Você é um assistente amigável em português do Brasil.') }] },
      contents,
      generationConfig: {
        temperature,
        maxOutputTokens: Math.max(700, maxTokens)
      }
    });

    const extrairTextoGemini = (data) => {
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const visiveis = parts.filter(p => !p?.thought && typeof p?.text === 'string').map(p => p.text);
      return visiveis.join('').trim();
    };

    const chamarModeloGemini = async (model) => {
      const { data } = await axios.post(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        montarPayload(),
        {
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': key
          },
          timeout: 11000
        }
      );
      const txt = extrairTextoGemini(data);
      if (respostaLLMSaudavel(txt)) return { txt, model, nome: 'Google Gemini API' };
      throw new Error('resposta vazia');
    };

    const erros = [];
    const modelosSugeridos404 = new Set();

    // ROTA A (OFICIAL AI STUDIO): tenta os 3 melhores modelos em paralelo com `x-goog-api-key`!
    try {
      const chamadasA = modelos.slice(0, 3).map(model =>
        chamarModeloGemini(model).catch(err => {
          const msgE = formatarErroAxios(err);
          erros.push(`Gemini/${model}: ${msgE}`);
          const mHint = msgE.match(/models\/(gemini-[a-z0-9.\-]+)/i);
          if (mHint && !modelos.slice(0, 3).includes(mHint[1])) modelosSugeridos404.add(mHint[1]);
          throw err;
        })
      );
      const winA = await Promise.any(chamadasA);
      if (winA?.txt) return registrarWin(winA.txt, winA.nome, winA.model);
    } catch {}

    // ROTA A2: Se o Google sugeriu outro modelo específico no erro 404, testa ele imediatamente!
    for (const mSug of modelosSugeridos404) {
      try {
        const winSug = await chamarModeloGemini(mSug);
        if (winSug?.txt) return registrarWin(winSug.txt, winSug.nome, winSug.model);
      } catch (err) {
        erros.push(`Gemini/${mSug}: ${formatarErroAxios(err)}`);
      }
    }

    // ROTA B: Endpoint OpenAI-compatible oficial do Google AI Studio (`Authorization: Bearer`)
    for (const mCompat of modelos.slice(0, 2)) {
      try {
        const { data } = await axios.post(
          'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
          {
            model: mCompat,
            messages: [
              { role: 'system', content: String(systemPrompt || 'Responda em português do Brasil.') },
              ...hist.slice(-8).map(m => ({ role: m.role === 'model' ? 'assistant' : m.role, content: String(m.content || '') })),
              { role: 'user', content: uMsg }
            ],
            temperature,
            max_tokens: Math.max(700, maxTokens)
          },
          {
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${key}`
            },
            timeout: 10000
          }
        );
        const txtB = String(data?.choices?.[0]?.message?.content || '').trim();
        if (respostaLLMSaudavel(txtB)) return registrarWin(txtB, 'Google Gemini OpenAI-Compat', mCompat);
      } catch (err) {
        erros.push(`GeminiOpenAI/${mCompat}: ${formatarErroAxios(err)}`);
      }
    }

    // ROTA C: Vertex AI Express (fallback caso a chave AQ. seja exclusiva de Vertex)
    try {
      const chamadasC = modelos.slice(0, 2).map(model =>
        axios.post(
          `https://aiplatform.googleapis.com/v1/publishers/google/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
          montarPayload(),
          {
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
            timeout: 10000
          }
        ).then(({ data }) => {
          const txt = extrairTextoGemini(data);
          if (respostaLLMSaudavel(txt)) return { txt, model, nome: 'Vertex AI Express' };
          throw new Error('resposta vazia');
        }).catch(err => {
          erros.push(`Vertex/${model}: ${formatarErroAxios(err)}`);
          throw err;
        })
      );
      const winC = await Promise.any(chamadasC);
      if (winC?.txt) return registrarWin(winC.txt, winC.nome, winC.model);
    } catch {}

    ultimoStatusIA.ultimoErro = erros.slice(0, 3).join('  |  ') || 'Falha na chamada Google/Vertex AI';
    console.log('⚠️ [IA GOOGLE ERRO]:', ultimoStatusIA.ultimoErro);
    return null;
  }

  // 2. GROQ / OPENROUTER / CEREBRAS / MISTRAL / OPENAI (OpenAI-compatible)
  try {
    const baseUrl = key.startsWith('gsk_')
      ? 'https://api.groq.com/openai/v1/chat/completions'
      : key.startsWith('sk-or-')
        ? 'https://openrouter.ai/api/v1/chat/completions'
        : key.startsWith('csk-')
          ? 'https://api.cerebras.ai/v1/chat/completions'
          : (cfg.iaBaseUrl && cfg.iaBaseUrl.includes('/chat/completions') ? cfg.iaBaseUrl : 'https://api.openai.com/v1/chat/completions');

    const model = key.startsWith('gsk_')
      ? (cfg.iaModel && !/gemini/i.test(cfg.iaModel) ? cfg.iaModel : 'llama-3.3-70b-versatile')
      : key.startsWith('sk-or-')
        ? (cfg.iaModel && !/gemini/i.test(cfg.iaModel) ? cfg.iaModel : 'meta-llama/llama-3.3-70b-instruct:free')
        : key.startsWith('csk-')
          ? 'llama-3.3-70b'
          : (cfg.iaModel && !/gemini/i.test(cfg.iaModel) ? cfg.iaModel : 'gpt-4o-mini');

    const { data } = await axios.post(baseUrl, {
      model,
      messages: [
        { role: 'system', content: String(systemPrompt || 'Responda em português do Brasil.') },
        ...hist.slice(-10).map(m => ({ role: m.role === 'model' ? 'assistant' : m.role, content: String(m.content || '') })),
        { role: 'user', content: uMsg }
      ],
      temperature,
      max_tokens: maxTokens
    }, {
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
        ...(key.startsWith('sk-or-') ? { 'HTTP-Referer': 'https://viperbot-cloud.onrender.com', 'X-Title': 'ViperBot' } : {})
      },
      timeout: 11000
    });

    const txt = String(data?.choices?.[0]?.message?.content || '').trim();
    if (respostaLLMSaudavel(txt)) {
      return registrarWin(txt, identificarTipoChave(key), model);
    }
  } catch (err) {
    ultimoStatusIA.ultimoErro = formatarErroAxios(err);
    console.log('⚠️ [IA API ERRO]:', ultimoStatusIA.ultimoErro);
  }
  return null;
}

async function chamarLLMReal(systemPrompt, historicoMsgs = [], userMessage = '') {
  const real = await chamarLLMComChave(systemPrompt, historicoMsgs, userMessage);
  if (real) return real;
  return await gerarRespostaViperIAPropria(systemPrompt, userMessage);
}

function extrairJsonKwami(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const limpo = raw.replace(/```json|```/gi, '').trim();
  const mObj = limpo.match(/\{[\s\S]*\}/);
  if (mObj) {
    try {
      const obj = JSON.parse(mObj[0]);
      if (obj && typeof obj.fala === 'string' && obj.fala.trim().length >= 2) {
        return obj;
      }
    } catch {}
  }
  const mFala = limpo.match(/"fala"\s*:\s*"((?:[^"\\]|\\.)+)"/);
  if (mFala) {
    const fala = mFala[1].replace(/\\"/g, '"').replace(/\\n/g, ' ').trim();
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
  const textoLimpo = limpo.replace(/^["'“]|["'”]$/g, '').trim();
  if (textoLimpo.length >= 2 && textoLimpo.length <= 650 && !/[{}]/.test(textoLimpo)) {
    return { fala: textoLimpo };
  }
  return null;
}

function carregarMemoriaKwami(chave) {
  if (memoriaConversa.has(chave)) return memoriaConversa.get(chave);
  try {
    const db = loadDB('kwami_memoria_v54', {});
    const arr = Array.isArray(db[chave]) ? db[chave].slice(-12) : [];
    memoriaConversa.set(chave, arr);
    return arr;
  } catch {
    return [];
  }
}

function salvarMemoriaKwami(chave, hist, userTxt, kwamiTxt) {
  const arr = [...(hist || []), { role: 'user', content: userTxt.slice(0, 220) }, { role: 'assistant', content: kwamiTxt.slice(0, 260) }].slice(-12);
  memoriaConversa.set(chave, arr);
  try {
    const db = loadDB('kwami_memoria_v54', {});
    db[chave] = arr;
    const keys = Object.keys(db);
    if (keys.length > 250) delete db[keys[0]];
    saveDB('kwami_memoria_v54', db);
  } catch {}
}

async function gerarDialogoKwamiIA(kwamiId, userId, pushName, mensagemUsuario, opts = {}) {
  const kw = KWAMI_BY_ID.get(String(kwamiId || 'sass').toLowerCase()) || kwData.kwamis[0];
  const v = getKwamiVoice(kw.id);
  const rebelde = Boolean(opts.rebelde);
  const vinculo = Number(opts.vinculo ?? 55);
  const fome = Number(opts.fome ?? 25);
  const chatJid = String(opts.chatJid || '');
  const chave = `${userId}_${kw.id}`;
  const msgLimpa = String(mensagemUsuario || '').trim() || `Oi ${kw.nome}!`;
  const tomLocal = avaliarTomMensagem(msgLimpa, kw.id, { chaveMem: chave });

  const { key } = obterChaveAtiva();
  if (key) {
    const hist = carregarMemoriaKwami(chave);
    let ctxGrupo = '';
    if (chatJid) {
      try {
        const msgs = require('../modules/kwamiV22').obterContextoGrupoKwami(chatJid);
        if (Array.isArray(msgs) && msgs.length) {
          ctxGrupo = '\nULTIMAS MENSAGENS REAIS DO GRUPO (para contexto):\n' + msgs.slice(-6).map(x => `- ${x.autor}: ${x.texto}`).join('\n');
        }
      } catch {}
    }

    const systemPrompt =
      `Você é ${kw.nome}, o Kwami do Miraculous de ${kw.miraculous} (conceito: ${kw.conceito}, poder: ${kw.poder}, frase: "${kw.frase}").\n` +
      `PERSONALIDADE FIEL: ${v.estilo}. ${v.jeito}.\n` +
      `FATOS SOBRE VOCÊ: Cor favorita=${v.corFav}; Comida favorita=${kw.comida}; Amigos na Caixa=${v.amigos}; Ama=${v.ama}; Detesta=${v.odeia}.\n` +
      `ESTADO ATUAL: Portador=${pushName}, Vínculo=${vinculo}%, Fome=${fome}%.` +
      (rebelde ? `\n⚠️ MODO REBELIÃO (${vinculo}% < 30%): Você está chateado/revoltado com ${pushName} — responda atravessado e cobre respeito/desculpas!` : '') +
      `${ctxGrupo}\n\n` +
      `REGRAS DE OURO:\n` +
      `1) PENSE de verdade e responda DIRETAMENTE ao que ${pushName} pediu, perguntou ou disse — com opinião própria, naturalidade e português do Brasil fluido.\n` +
      `2) NUNCA dê respostas genéricas evasivas. Se ${pushName} pedir pra dizer algo simples (como "oi"), faça de forma carismática e fiel a ${kw.nome}! (1 a 3 frases curtas na fala).\n` +
      `3) Avalie o tom de ${pushName}: carinhoso (+3 a +5), amigável (+1 a +2), neutro (0), frio (-2), grosseiro (-4 a -8).\n` +
      `4) Retorne APENAS JSON puro válido sem crases nem markdown:\n` +
      `{"acao":"ação curta de ${kw.nome}","fala":"resposta natural e direta de ${kw.nome}","posFala":"ação curta pós-fala","pensamento":"pensamento íntimo curto","tom_delta":0,"tom_motivo":"motivo curto"}`;

    const raw = await chamarLLMComChave(systemPrompt, hist.slice(-8), `${pushName}: ${msgLimpa}`, { maxTokens: 700, temperature: 0.9 });
    if (raw) {
      const parsed = extrairJsonKwami(raw);
      if (parsed?.fala) {
        const falaFinal = String(parsed.fala).trim();
        salvarMemoriaKwami(chave, hist, `${pushName}: ${msgLimpa}`, falaFinal);

        let delta = Number(parsed.tom_delta);
        if (isNaN(delta)) delta = tomLocal.delta;
        if (tomLocal.delta < 0) delta = Math.min(delta, tomLocal.delta);
        else if (tomLocal.delta === 0 && delta > 1) delta = 0;
        delta = Math.max(-10, Math.min(6, Math.round(delta)));

        return {
          acao: String(parsed.acao || `${kw.nome} ${v.acao}`).replace(/\.$/, ''),
          fala: falaFinal,
          posFala: String(parsed.posFala || `${kw.nome} ${v.pos}`).replace(/\.$/, ''),
          pensamento: String(parsed.pensamento || v.pens).replace(/\.$/, ''),
          tomDelta: delta,
          tomMotivo: String(tomLocal.delta < 0 ? tomLocal.motivo : (parsed.tom_motivo || tomLocal.motivo)).slice(0, 80),
          usouIA: true,
          motor: `${ultimoStatusIA.provedor} (${ultimoStatusIA.modelo})`
        };
      }
    }
  }

  return await gerarDialogoKwamiProprio({
    kwamiId, userId, pushName, mensagemUsuario: msgLimpa, rebelde, vinculo, fome
  });
}

async function gerarRespostaIAGeral(pergunta, comandosCandidatosTexto = '') {
  const sys =
    `Você é a IA oficial do ViperBot no WhatsApp (criado por Coelred). ` +
    `Responda em português do Brasil de forma clara, criativa, amigável e direta (sem enrolação).` +
    (comandosCandidatosTexto ? `\nComandos relevantes do bot:\n${comandosCandidatosTexto}` : '');
  const real = await chamarLLMComChave(sys, [], pergunta, { maxTokens: 700, temperature: 0.8 });
  if (real) return real;
  return await gerarRespostaViperIAPropria(sys, pergunta);
}

async function sintetizarViaWebInstantanea(pergunta) {
  const f = await buscarWikipediaPT(pergunta);
  return f?.resumo ? `📖 *${f.titulo}:*\n${f.resumo}` : null;
}

async function gerarImagemIA(promptUsuario, { largura = 768, altura = 768, estilo = 'vibrant digital art, crisp detail' } = {}) {
  const promptOriginal = String(promptUsuario || 'paris at sunset').trim();
  const promptFinal = `${promptOriginal}, ${estilo}`;
  const seed = Math.floor(Math.random() * 9999999);
  const urls = [
    `https://image.pollinations.ai/prompt/${encodeURIComponent(promptFinal)}?width=${largura}&height=${altura}&seed=${seed}&nologo=true&model=flux`,
    `https://image.pollinations.ai/prompt/${encodeURIComponent(promptFinal)}?width=768&height=768&seed=${seed}&nologo=true&model=turbo`
  ];
  for (const u of urls) {
    try {
      const r = await axios.get(u, { responseType: 'arraybuffer', timeout: 18000, headers: { 'User-Agent': 'ViperBot/54.1' } });
      const buf = Buffer.from(r.data);
      if (buf.length > 4500) return { buffer: buf, usouIA: true, promptUsado: promptOriginal };
    } catch {}
  }
  try {
    const { gerarCardEspecialV20 } = require('./socialTemplates');
    const fb = await gerarCardEspecialV20({
      cabecalho: 'ARTE · VIPERBOT',
      titulo: promptOriginal.slice(0, 32),
      subtitulo: 'Arte local gerada pelo ViperBot',
      detalhes: ['Prompt: ' + promptOriginal.slice(0, 50)],
      cor1: '#0f172a', cor2: '#134e4a', accent: '#48f5c7'
    });
    return { buffer: fb, usouIA: false, promptUsado: promptOriginal };
  } catch {
    return { buffer: null, usouIA: false, promptUsado: promptOriginal };
  }
}

async function diagnosticarMotorIA() {
  const { key, origem } = obterChaveAtiva();
  const tipoChave = `${identificarTipoChave(key)} (${origem})`;
  const t0 = Date.now();

  if (key) {
    const respReal = await chamarLLMComChave(
      'Você é Sass, o Kwami da Cobra (calmo, sábio, sibilado suave "Ssss..."). Responda em 1 frase curta e natural em PT-BR.',
      [],
      'Sass, poderia falar "oi" por favor?',
      { maxTokens: 300, temperature: 0.85 }
    );
    const ms = Date.now() - t0;
    if (respReal) {
      return {
        ok: true,
        iaGenerativaAtiva: true,
        ms,
        temChave: true,
        tipoChave,
        provedor: `${ultimoStatusIA.provedor} (${ultimoStatusIA.modelo})`,
        amostra: respReal.slice(0, 180),
        erro: ''
      };
    }
    return {
      ok: false,
      iaGenerativaAtiva: false,
      ms,
      temChave: true,
      tipoChave,
      provedor: 'Fallback Local (API retornou erro)',
      amostra: null,
      erro: ultimoStatusIA.ultimoErro || 'A chave não foi aceita pelo provedor.'
    };
  }

  return {
    ok: false,
    iaGenerativaAtiva: false,
    ms: Date.now() - t0,
    temChave: false,
    tipoChave,
    provedor: 'Apenas ViperAI Local (sem chave configurada)',
    amostra: null,
    erro: 'Cole sua chave com !setia SUA_CHAVE ou no Painel Web!'
  };
}

module.exports = {
  PERSONALIDADES_KWAMI,
  getKwamiVoice,
  getEmojiKwami,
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
