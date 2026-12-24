const axios = require('axios');
const fs = require('fs');
const path = require('path');
const apiConfig = require('../api/config.json');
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
    if (dbCfg && typeof dbCfg === 'object') return { ...cfgFile, ...dbCfg };
  } catch {}
  return cfgFile;
}

function salvarChaveIA(novaKey, modeloOpcional = '') {
  const cfg = lerApiConfigVivo();
  cfg.iaApiKey = String(novaKey || '').trim();
  if (modeloOpcional) cfg.iaModel = modeloOpcional.trim();
  try { fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2), 'utf8'); } catch {}
  try { saveDB('ia_config_v44', { iaApiKey: cfg.iaApiKey, iaModel: cfg.iaModel, iaBaseUrl: cfg.iaBaseUrl }); } catch {}
  return cfg;
}

// MODO 100% PRÓPRIO v56: ESQUECE API EXTERNA — ZERO 404, ZERO LIMITE, ZERO ATRASO (~2ms)!
async function chamarLLMReal(systemPrompt, historicoMsgs = [], userMessage = '') {
  return await gerarRespostaViperIAPropria(systemPrompt, userMessage);
}

async function gerarDialogoKwamiIA(kwamiId, userId, pushName, mensagemUsuario, opts = {}) {
  return await gerarDialogoKwamiProprio({
    kwamiId,
    userId,
    pushName,
    mensagemUsuario,
    rebelde: Boolean(opts.rebelde),
    vinculo: Number(opts.vinculo ?? 55),
    fome: Number(opts.fome ?? 25)
  });
}

async function gerarRespostaIAGeral(pergunta) {
  return await gerarRespostaViperIAPropria('Você é a ViperAI do ViperBot.', pergunta);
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
      const r = await axios.get(u, { responseType: 'arraybuffer', timeout: 18000, headers: { 'User-Agent': 'ViperBot/56.0' } });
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
  const t0 = Date.now();
  const sample = await gerarDialogoKwamiProprio({
    kwamiId: 'sass',
    pushName: 'Luka',
    mensagemUsuario: 'Sass, tudo bem?'
  });
  return {
    ok: true,
    iaGenerativaAtiva: true,
    ms: Date.now() - t0,
    temChave: false,
    tipoChave: 'ViperAI v56 · 100% Própria (Sem API externa!)',
    provedor: 'ViperAI v56 (Naive Bayes + TF-IDF + 27 Kwamis + !ensinar)',
    amostra: sample.fala.slice(0, 180),
    erro: ''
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
