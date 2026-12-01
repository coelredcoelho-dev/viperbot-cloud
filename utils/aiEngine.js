const axios = require('axios');
const { chamarLLMReal } = require('./kwamiAI');

const memoriaAntiRep = new Map();

function registrarResposta(chave, texto) {
  if (!chave || !texto) return;
  const arr = memoriaAntiRep.get(chave) || [];
  arr.push(String(texto).slice(0, 140));
  while (arr.length > 8) arr.shift();
  memoriaAntiRep.set(chave, arr);
}

/**
 * MOTOR DE TEXTO IA UNIVERSAL (SEM CHAVE OBRIGATÓRIA!)
 * Ordem: 1) Gemini/Groq/OpenAI configurada -> 2) Pollinations OpenAI -> 3) Pollinations GET com seed
 */
async function gerarTextoIA(systemPrompt, userPrompt, { historico = [], chaveAntiRep = '', maxChars = 1400 } = {}) {
  let promptFinal = String(userPrompt || '').trim();
  if (chaveAntiRep && memoriaAntiRep.has(chaveAntiRep)) {
    const recentes = memoriaAntiRep.get(chaveAntiRep).slice(-4).join(' || ');
    promptFinal += `\n[REGRA CRÍTICA: seja 100% original e NÃO repita frases nem estruturas usadas recentemente: ${recentes}]`;
  }

  // 1. Tenta motor principal (Gemini/Groq/OpenAI ou Pollinations POST)
  let resposta = await chamarLLMReal(systemPrompt, historico, promptFinal);

  // 2. Fallback gratuito Pollinations GET com seed aleatório (ótimo no Termux/Cloud)
  if (!resposta) {
    const models = ['openai', 'mistral'];
    for (const mdl of models) {
      try {
        const seed = Math.floor(Math.random() * 9999999);
        const combinado = `${systemPrompt}\n\nPedido do usuário: ${promptFinal}`;
        const url = `https://text.pollinations.ai/${encodeURIComponent(combinado.slice(0, 2600))}?seed=${seed}&model=${mdl}`;
        const { data } = await axios.get(url, {
          timeout: 14000,
          headers: { 'User-Agent': 'ViperBot/20.0' }
        });
        const txt = typeof data === 'string' ? data.trim() : '';
        if (txt && txt.length > 6 && !/error|unauthorized|rate limit|bad gateway|<!doctype/i.test(txt.slice(0, 100))) {
          resposta = txt;
          break;
        }
      } catch {}
    }
  }

  if (resposta) {
    const limpa = String(resposta).replace(/```[a-z]*\n?/gi, '').replace(/```/g, '').trim().slice(0, maxChars);
    if (chaveAntiRep) registrarResposta(chaveAntiRep, limpa);
    return limpa;
  }
  return null;
}

/**
 * IA DE GERAÇÃO DE IMAGENS (100% GRATUITA — SEM CHAVE)
 */
async function gerarImagemIA(promptUsuario, {
  largura = 1024,
  altura = 1024,
  estilo = 'vibrant 3D Miraculous animation style, cinematic lighting, high detail, sharp focus'
} = {}) {
  const seed = Math.floor(Math.random() * 99999999);
  const promptFinal = `${String(promptUsuario || 'Paris at sunset').trim()}, ${estilo}`;
  const urls = [
    `https://image.pollinations.ai/prompt/${encodeURIComponent(promptFinal)}?width=${largura}&height=${altura}&seed=${seed}&nologo=true&model=flux`,
    `https://image.pollinations.ai/prompt/${encodeURIComponent(promptFinal)}?width=${largura}&height=${altura}&seed=${seed + 7}&nologo=true`
  ];
  for (const url of urls) {
    try {
      const res = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 38000,
        headers: { 'User-Agent': 'ViperBot/20.0' }
      });
      const buf = Buffer.from(res.data);
      if (buf.length > 2500) return buf;
    } catch {}
  }
  return null;
}

/**
 * AVALIADOR DE TOM POR IA PARA VÍNCULO DO KWAMI
 * Mede se o usuário foi carinhoso, respeitoso, neutro ou rude e devolve delta (-6 a +8).
 */
async function avaliarTomParaVinculo(kwamiNome, personalidade, mensagem, comidaFavorita = '') {
  const msgLimpa = String(mensagem || '').trim();
  const sys =
    `Você avalia a reação emocional do Kwami ${kwamiNome} (${personalidade}; comida favorita: ${comidaFavorita || 'doces'}) ao que o portador falou.\n` +
    `Responda SOMENTE JSON válido sem crases: {"delta": inteiro entre -6 e 8, "humor": "apaixonado|feliz|carinhoso|curioso|neutro|chateado|magoado", "motivo": "frase curta de até 10 palavras"}`;

  const raw = await gerarTextoIA(sys, `Mensagem do portador para ${kwamiNome}: "${msgLimpa}"`, { maxChars: 240 });
  if (raw) {
    try {
      const m = raw.match(/\{[\s\S]*\}/);
      if (m) {
        const parsed = JSON.parse(m[0]);
        const delta = Math.max(-6, Math.min(8, Math.round(Number(parsed.delta) || 0)));
        return {
          delta,
          humor: String(parsed.humor || 'feliz').slice(0, 20),
          motivo: String(parsed.motivo || 'reagiu ao seu tom de voz').slice(0, 80),
          usouIA: true
        };
      }
    } catch {}
  }

  // Fallback lexical inteligente caso offline
  const low = msgLimpa.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/odeio|cala boca|calado|chato|inutil|lixo|burro|idiota|some|sai daqui|feio|horrivel|irritante/.test(low)) {
    return { delta: -5, humor: 'magoado', motivo: 'ficou triste com o tom rude', usouIA: false };
  }
  if (/desculpa|perdao|foi mal/.test(low)) {
    return { delta: 4, humor: 'carinhoso', motivo: 'aceitou suas desculpas com carinho', usouIA: false };
  }
  if (/amo|adoro|lindo|fofo|perfeito|obrigad|amigo|parceiro|melhor|carinho|abraco|beijo|queijo|camembert|macaron|biscoito|cookie|doce|fruta|mel|cha/.test(low)) {
    return { delta: 6, humor: 'carinhoso', motivo: 'amou seu jeito carinhoso e atencioso', usouIA: false };
  }
  if (/oi|ola|tudo bem|bom dia|boa tarde|boa noite|vamos|ajuda|conselho|treino|missao/.test(low)) {
    return { delta: 3, humor: 'feliz', motivo: 'gostou de conversar e se conectar', usouIA: false };
  }
  return { delta: 2, humor: 'curioso', motivo: 'adorou a atenção recebida', usouIA: false };
}

/**
 * GERADOR DE AKUMATIZADO OC POR TEMA (6ª TEMPORADA+ · CHRYSALIS)
 */
async function gerarAkumatizadoOCIA(tema = 'tempestade', criador = 'Chrysalis') {
  const temaLimpo = String(tema || 'tempestade').trim().slice(0, 60);
  const sys =
    `Você é o criador oficial de vilões Akumatizados OC da 6ª temporada de Miraculous (era Chrysalis / Ultrakuma). ` +
    `Dado um tema, crie um vilão 100% inédito e criativo em português do Brasil.\n` +
    `Responda APENAS um JSON puro sem markdown:\n` +
    `{"nome":"Nome épico do vilão","civil":"Nome da identidade civil","local":"Local famoso de Paris","objeto":"Objeto onde o Ultrakuma pousou","visual":"Descrição visual curta e marcante","poder":"Poder principal detalhado","fraqueza":"Ponto fraco tático","citacao":"Frase épica de entrada","icone":"1 emoji temático","simbolos":"4 emojis separados por espaço"}`;

  const raw = await gerarTextoIA(sys, `Tema do Akumatizado OC: ${temaLimpo}. Criado por: ${criador}.`, {
    chaveAntiRep: `akumaoc_${temaLimpo.toLowerCase()}`,
    maxChars: 900
  });

  if (raw) {
    try {
      const m = raw.match(/\{[\s\S]*\}/);
      if (m) {
        const j = JSON.parse(m[0]);
        if (j.nome && j.poder) {
          return {
            nome: String(j.nome).slice(0, 40),
            civil: String(j.civil || `Vítima de ${temaLimpo}`).slice(0, 40),
            local: String(j.local || 'Torre Eiffel · Paris').slice(0, 50),
            objeto: String(j.objeto || `Amuleto de ${temaLimpo}`).slice(0, 45),
            visual: String(j.visual || `Traje sombrio neon inspirado em ${temaLimpo}`).slice(0, 180),
            poder: String(j.poder).slice(0, 220),
            fraqueza: String(j.fraqueza || 'Quebrar o objeto akumatizado durante o carregamento do golpe').slice(0, 140),
            citacao: String(j.citacao || `Sim, Chrysalis... Paris inteira vai sentir a força de ${temaLimpo}!`).slice(0, 150),
            icone: String(j.icone || '🦋').slice(0, 4),
            ornamento: '୨ৎ',
            simbolos: String(j.simbolos || '🦋 ⚡ 🌑 ✨').slice(0, 24),
            hp: 115,
            temporada: 'OC · 6ª Temporada+ (IA)',
            usouIA: true
          };
        }
      }
    } catch {}
  }

  // Fallback criativo por tema caso offline
  const cap = temaLimpo.charAt(0).toUpperCase() + temaLimpo.slice(1);
  const locais = ['Ponte das Artes', 'Torre Eiffel', 'Museu do Louvre', 'Jardim de Luxemburgo', 'Praça Trocadéro', 'Barco Liberty'];
  const loc = locais[Math.floor(Math.random() * locais.length)];
  return {
    nome: `Lorde ${cap}`,
    civil: `Artista de ${cap}`,
    local: `${loc} · Paris`,
    objeto: `Pingente de ${cap}`,
    visual: `Armadura roxa-escura e néon com detalhes vivos de ${temaLimpo} e máscara luminosa de Chrysalis`,
    poder: `Manipulação total de ${temaLimpo}, criando ondas de energia, armadilhas ambientais e clones temáticos`,
    fraqueza: `Ao sobrecarregar o golpe supremo de ${temaLimpo}, o objeto akumatizado brilha por 3 segundos`,
    citacao: `Sim, Chrysalis! Se ninguém me ouviu, ${cap} vai falar por mim em toda Paris!`,
    icone: '🦋',
    ornamento: '୨ৎ',
    simbolos: '🦋 ⚡ 🌀 ✨',
    hp: 115,
    temporada: 'OC · 6ª Temporada+ (Gerado)',
    usouIA: false
  };
}

module.exports = {
  gerarTextoIA,
  gerarImagemIA,
  avaliarTomParaVinculo,
  gerarAkumatizadoOCIA
};
