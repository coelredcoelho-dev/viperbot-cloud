const { chamarLLMReal } = require('./kwamiAI');
const { svgToPng, escRich } = require('./graphics');

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

const ASSINATURAS_IA_DIRETAS = [
  { rx: /\b(?:ola|oi)[,!.\s]+(?:eu\s+)?sou\s+(?:o|a|um|uma)?\s*(?:gemini|chatgpt|gpt|claude|copilot|meta ai|deepseek|llama|grok|assistente virtual|inteligencia artificial)\b/i, peso: 96, label: 'Auto-identificação direta como IA' },
  { rx: /\bcomo\s+(?:um|uma)\s+(?:modelo\s+de\s+linguagem|ia|inteligencia\s+artificial|assistente\s+(?:virtual|de\s+ia))\b/i, peso: 95, label: 'Frase padrão de modelo de linguagem' },
  { rx: /\b(?:nao\s+tenho\s+sentimentos|nao\s+possuo\s+opiniao\s+pessoal|fui\s+treinado\s+pela|treinado\s+pelo\s+google|desenvolvido\s+pela\s+openai|minha\s+base\s+de\s+conhecimento|meu\s+corte\s+de\s+conhecimento)\b/i, peso: 93, label: 'Declaração típica de treinamento de IA' },
  { rx: /^(?:com\s+certeza|claro|certamente|sem\s+problemas|otima\s+pergunta|excelente\s+pergunta|entendi\s+perfeitamente)[!.,]\s*(?:aqui\s+esta|posso\s+te\s+ajudar|vamos\s+la|veja\s+abaixo|confira|abaixo)/i, peso: 46, label: 'Abertura clássica de chatbot/assistente' },
  { rx: /\b(?:espero\s+que\s+isso\s+ajude|se\s+precisar\s+de\s+mais\s+alguma\s+coisa|estou\s+a\s+disposicao\s+para\s+ajudar|posso\s+ajudar\s+em\s+mais\s+alguma\s+coisa|fique\s+a\s+vontade\s+para\s+perguntar|caso\s+queira\s+aprofundar)\b/i, peso: 40, label: 'Encerramento clássico de assistente de IA' }
];

const CLICHES_IA_EXPANDIDOS = [
  [/\bem suma\b/i, '“em suma”'], [/\bvale ressaltar\b/i, '“vale ressaltar”'], [/\bvale a pena notar\b/i, '“vale a pena notar”'],
  [/\be importante destacar\b/i, '“é importante destacar”'], [/\be importante lembrar\b/i, '“é importante lembrar”'],
  [/\be fundamental compreender\b/i, '“é fundamental compreender”'], [/\bdesempenha um papel fundamental\b/i, '“desempenha um papel fundamental”'],
  [/\bdesempenha um papel crucial\b/i, '“desempenha um papel crucial”'], [/\bnesse sentido\b/i, '“nesse sentido”'],
  [/\bdiante desse cenario\b/i, '“diante desse cenário”'], [/\bno cenario atual\b/i, '“no cenário atual”'],
  [/\bem conclusao\b/i, '“em conclusão”'], [/\bem resumo\b/i, '“em resumo”'], [/\bem ultima analise\b/i, '“em última análise”'],
  [/\bpor outro lado\b/i, '“por outro lado”'], [/\balem disso\b/i, '“além disso”'], [/\bno entanto\b/i, '“no entanto”'],
  [/\bportanto\b/i, '“portanto”'], [/\bcontudo\b/i, '“contudo”'], [/\btodavia\b/i, '“todavia”'], [/\bpor fim\b/i, '“por fim”'],
  [/\bno que diz respeito\b/i, '“no que diz respeito”'], [/\bmergulhar fundo\b/i, '“mergulhar fundo”'],
  [/\bsem duvida alguma\b/i, '“sem dúvida alguma”'], [/\babarca diversos aspectos\b/i, '“abarca diversos aspectos”'],
  [/\bpodemos observar que\b/i, '“podemos observar que”'], [/\btrata-se de\b/i, '“trata-se de”'], [/\bdestaca-se que\b/i, '“destaca-se que”'],
  [/\bdessa forma\b/i, '“dessa forma”'], [/\bimpacto significativo\b/i, '“impacto significativo”'],
  [/\bpromover a reflexao\b/i, '“promover a reflexão”'], [/\boferece uma experiencia\b/i, '“oferece uma experiência”'],
  [/\buma ampla gama de\b/i, '“uma ampla gama de”'], [/\bnao apenas\b.{3,40}\bmas tambem\b/i, '“não apenas... mas também”'],
  [/\bmultifacetad[oa]\b/i, '“multifacetado(a)”'], [/\btapecaria\b/i, '“tapeçaria”'],
  [/\bdelve into|in conclusion|it is important to note|furthermore|moreover|comprehensive overview\b/i, 'estrutura padrão de LLM em inglês']
];

const SINAIS_HUMANOS_BR = [
  /\b(vc|vcs|pq|tb|tbm|blz|mano|vei|veio|cara|ne|pra|pro|ta|to|tava|mds|slk|eh|qnd|cmg|msg|obg|vlw|pfv|pf|nd|td|oq|vdd|serio|aff|oxe|uai|mermao|caraca|tipo assim|sei la|sla|kkkk+|rsrs+|haha+|ashua+|pqp|vish|eita|ue|ata|tendi|pdc|tmj|flw|sdds|nossa senhora|gente do ceu|na moral|de boa|mto|mt)\b/gi,
  /(.)\1{2,}/g,
  /[?!]{2,}/g
];

function calcularEntropiaShannon(palavras) {
  if (!palavras.length) return 0;
  const freq = new Map();
  for (const p of palavras) freq.set(p, (freq.get(p) || 0) + 1);
  let ent = 0;
  const n = palavras.length;
  for (const c of freq.values()) { const prob = c / n; ent -= prob * Math.log2(prob); }
  return Number(ent.toFixed(2));
}

function pontuarFraseSuspeita(fraseOriginal) {
  const fNorm = norm(fraseOriginal);
  let pts = 0;
  for (const a of ASSINATURAS_IA_DIRETAS) if (a.rx.test(fNorm)) pts += 60;
  for (const [rx] of CLICHES_IA_EXPANDIDOS) if (rx.test(fNorm)) pts += 18;
  if (/—/.test(fraseOriginal)) pts += 10;
  if (/\*\*[^*]+:\*\*/.test(fraseOriginal)) pts += 16;
  if (SINAIS_HUMANOS_BR[0].test(fNorm)) pts -= 24;
  SINAIS_HUMANOS_BR[0].lastIndex = 0;
  return pts;
}

function analisarEstilometriaLocal(textoOriginal) {
  const texto = String(textoOriginal || '').trim();
  const textoNorm = norm(texto);
  const palavras = textoNorm.split(/[^a-z0-9à-ÿ]+/i).filter(Boolean);
  const totalPalavras = palavras.length;
  const sinaisIA = [], sinaisHumanos = [];
  let scoreIA = 30, assinaturaDiretaMax = 0;

  for (const a of ASSINATURAS_IA_DIRETAS) {
    if (a.rx.test(textoNorm)) {
      sinaisIA.push(a.label);
      if (a.peso >= 80) assinaturaDiretaMax = Math.max(assinaturaDiretaMax, a.peso);
      else scoreIA += a.peso;
    }
  }

  const narrowNbsp = (texto.match(/\u202F|\u2009/g) || []).length;
  const zeroWidth = (texto.match(/[\u200B\u200C\u200D\uFEFF]/g) || []).length;
  if (narrowNbsp >= 1) { scoreIA += Math.min(26, narrowNbsp * 14); sinaisIA.push(`Espaço Unicode especial típico de ChatGPT/LLM (${narrowNbsp}x)`); }
  if (zeroWidth >= 2) { scoreIA += 14; sinaisIA.push(`Caracteres invisíveis de cópia/geração detectados (${zeroWidth}x)`); }

  const clichesAchados = [];
  for (const [rx, nome] of CLICHES_IA_EXPANDIDOS) if (rx.test(textoNorm)) clichesAchados.push(nome);
  if (clichesAchados.length >= 1) { scoreIA += Math.min(42, clichesAchados.length * 10); sinaisIA.push(`Padrões lexicais de IA (${clichesAchados.slice(0, 3).join(', ')})`); }

  const boldColonBullets = (texto.match(/(?:^|\n)\s*(?:[-*•]|\d+\.)\s*\*\*[^*\n]{2,45}:\*\*/g) || []).length;
  const mdHeaders = (texto.match(/(?:^|\n)#{1,4}\s+/g) || []).length;
  const travessoes = (texto.match(/—/g) || []).length;
  const smartQuotes = (texto.match(/[“”]/g) || []).length;
  if (boldColonBullets >= 2) { scoreIA += 24; sinaisIA.push(`Lista Markdown padronizada **Tópico:** (${boldColonBullets} itens)`); }
  if (mdHeaders >= 1) { scoreIA += 16; sinaisIA.push('Cabeçalhos Markdown (#) típicos de resposta copiada de IA'); }
  if (travessoes >= 2) { scoreIA += Math.min(18, travessoes * 6); sinaisIA.push(`Alta densidade de travessão formal “—” (${travessoes}x)`); }
  if (smartQuotes >= 4 && totalPalavras >= 20) scoreIA += 8;

  const frases = texto.split(/(?<=[.!?\n])\s+/).map(f => f.trim()).filter(f => f.split(/\s+/).length >= 3);
  let burstiness = null, mediaPalavrasFrase = 0, fraseMaisSuspeita = '', maxPtsFrase = 0;
  for (const fr of frases) {
    const ptsF = pontuarFraseSuspeita(fr);
    if (ptsF > maxPtsFrase) { maxPtsFrase = ptsF; fraseMaisSuspeita = fr.slice(0, 120); }
  }
  if (frases.length >= 3) {
    const lens = frases.map(f => f.split(/\s+/).filter(Boolean).length);
    mediaPalavrasFrase = lens.reduce((a, b) => a + b, 0) / lens.length;
    const desvio = Math.sqrt(lens.reduce((acc, v) => acc + Math.pow(v - mediaPalavrasFrase, 2), 0) / lens.length);
    burstiness = mediaPalavrasFrase > 0 ? Number((desvio / mediaPalavrasFrase).toFixed(2)) : 0;
    if (burstiness < 0.27 && mediaPalavrasFrase >= 10) { scoreIA += 20; sinaisIA.push(`Burstiness muito baixo (${burstiness}) — frases muito uniformes (~${Math.round(mediaPalavrasFrase)} palavras)`); }
    else if (burstiness > 0.56) { scoreIA -= 15; sinaisHumanos.push(`Burstiness alto (${burstiness}) — ritmo irregular natural humano`); }
  }

  const entropia = calcularEntropiaShannon(palavras);
  let ttr = 0;
  if (totalPalavras >= 12) {
    const freqMap = new Map();
    for (const p of palavras) freqMap.set(p, (freqMap.get(p) || 0) + 1);
    ttr = Number((freqMap.size / totalPalavras).toFixed(2));
    const hapax = [...freqMap.values()].filter(v => v === 1).length / freqMap.size;
    if (totalPalavras >= 35 && ttr < 0.52) { scoreIA += 9; sinaisIA.push(`Vocabulário previsível/repetitivo (TTR ${Math.round(ttr * 100)}%)`); }
    else if (totalPalavras >= 25 && (ttr > 0.78 || hapax > 0.82)) { scoreIA -= 8; sinaisHumanos.push(`Vocabulário diverso e espontâneo (TTR ${Math.round(ttr * 100)}%)`); }
  }

  const girias = textoNorm.match(SINAIS_HUMANOS_BR[0]) || [];
  const alongamentos = textoNorm.match(SINAIS_HUMANOS_BR[1]) || [];
  const pontExpr = texto.match(SINAIS_HUMANOS_BR[2]) || [];
  if (girias.length >= 1) { scoreIA -= Math.min(38, girias.length * 10); sinaisHumanos.push(`Gírias/abreviações BR (${[...new Set(girias.map(g => g.toLowerCase()))].slice(0, 4).join(', ')})`); }
  if (alongamentos.length >= 1) { scoreIA -= 14; sinaisHumanos.push('Alongamento expressivo humano (ex: kkk/oiii/muitooo)'); }
  if (pontExpr.length >= 1) { scoreIA -= 8; sinaisHumanos.push('Pontuação enfática espontânea (?? / !!)'); }
  if (totalPalavras >= 12 && !/[áàâãéêíóôõúç]/i.test(texto)) { scoreIA -= 15; sinaisHumanos.push('Digitação natural sem acentuação formal'); }
  if (totalPalavras >= 6 && /^[a-z]/.test(texto)) { scoreIA -= 8; sinaisHumanos.push('Início espontâneo em minúscula'); }
  if (assinaturaDiretaMax > 0) scoreIA = Math.max(scoreIA, assinaturaDiretaMax);

  const confianca = assinaturaDiretaMax >= 80 ? 'Muito Alta (assinatura direta)' : (totalPalavras >= 40 ? 'Alta' : (totalPalavras >= 15 ? 'Média' : 'Baixa (texto curto)'));
  return {
    scoreLocal: Math.max(2, Math.min(99, Math.round(scoreIA))),
    assinaturaDireta: assinaturaDiretaMax >= 80,
    totalPalavras, totalFrases: frases.length, burstiness, ttr, entropia, confianca,
    fraseMaisSuspeita: maxPtsFrase >= 16 ? fraseMaisSuspeita : '', sinaisIA, sinaisHumanos
  };
}

async function verificarTextoIA(textoOriginal) {
  const texto = String(textoOriginal || '').trim();
  const est = analisarEstilometriaLocal(texto);
  let scoreLLM = null, explicacaoLLM = '', trechoLLM = '';

  if (!est.assinaturaDireta && texto.length >= 12) {
    try {
      const sysAudit =
        'Você é um perito forense em linguística computacional especializado em distinguir textos gerados por IA de textos humanos naturais em PT-BR.\n' +
        'Avalie perplexidade estilística, estrutura, excesso de polidez/clichês vs imperfeições, emoção e gírias humanas.\n' +
        'Responda APENAS JSON puro sem markdown:\n' +
        '{"probabilidade_ia": 0_a_100, "motivo": "explicação técnica curta em PT-BR (1 frase)", "trecho_suspeito": "trecho curto mais artificial ou vazio"}';
      const promptUsr = `TEXTO (${est.totalPalavras} palavras | burstiness=${est.burstiness ?? 'n/a'} | entropia=${est.entropia} | sinais_ia=${est.sinaisIA.length} | sinais_hum=${est.sinaisHumanos.length}):\n<<<${texto.slice(0, 1500)}>>>`;
      const raw = await chamarLLMReal(sysAudit, [], promptUsr);
      if (raw) {
        const mObj = String(raw).match(/\{[\s\S]*\}/);
        if (mObj) {
          const parsed = JSON.parse(mObj[0]);
          const p = Number(parsed?.probabilidade_ia);
          if (!isNaN(p) && p >= 0 && p <= 100) {
            scoreLLM = Math.round(p);
            explicacaoLLM = String(parsed?.motivo || '').trim().slice(0, 185);
            trechoLLM = String(parsed?.trecho_suspeito || '').trim().slice(0, 110);
          }
        }
      }
    } catch {}
  }

  let probabilidadeIA = est.scoreLocal;
  if (est.assinaturaDireta) probabilidadeIA = Math.max(96, est.scoreLocal);
  else if (scoreLLM !== null) {
    const pesoEst = est.totalPalavras >= 35 ? 0.52 : 0.36;
    probabilidadeIA = Math.round(est.scoreLocal * pesoEst + scoreLLM * (1 - pesoEst));
  }
  probabilidadeIA = Math.max(2, Math.min(99, probabilidadeIA));

  const veredito = probabilidadeIA >= 75
    ? { emoji: '🤖', titulo: 'ALTÍSSIMA CHANCE DE IA', cor: '#ef4444' }
    : probabilidadeIA >= 45
      ? { emoji: '⚠️', titulo: 'MISTURA / EDITADO COM IA', cor: '#f59e0b' }
      : { emoji: '🧑', titulo: 'PROVAVELMENTE HUMANO', cor: '#22c55e' };

  return {
    probabilidadeIA, probabilidadeHumano: 100 - probabilidadeIA, veredito, est,
    scoreLLM, explicacaoLLM, trechoSuspeito: trechoLLM || est.fraseMaisSuspeita || '',
    textoAmostra: texto.slice(0, 160)
  };
}

function gerarCardDetectorIAV60(res) {
  const w = 960, h = 490;
  const pct = res.probabilidadeIA;
  const barW = Math.max(12, Math.round((pct / 100) * 580));
  const cor = res.veredito.cor;
  const burstTxt = res.est.burstiness !== null ? String(res.est.burstiness) : 'Curto';
  const ttrTxt = res.est.ttr ? `${Math.round(res.est.ttr * 100)}%` : 'Curto';
  const entTxt = res.est.entropia ? String(res.est.entropia) : '0';
  const amostra = escRich(res.textoAmostra.replace(/\s+/g, ' ').slice(0, 68) + (res.textoAmostra.length > 68 ? '...' : ''));
  const motivo = escRich((res.explicacaoLLM || res.est.sinaisIA[0] || res.est.sinaisHumanos[0] || 'Analise estilometrica concluida').slice(0, 74));

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="bgDet" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#431407"/><stop offset="55%" stop-color="#7c2d12"/><stop offset="100%" stop-color="#1c1917"/></linearGradient>
    <linearGradient id="barDet" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#facc15"/><stop offset="100%" stop-color="${cor}"/></linearGradient>
  </defs>
  <rect width="${w}" height="${h}" rx="26" fill="url(#bgDet)"/>
  <rect x="34" y="34" width="${w - 68}" height="82" rx="18" fill="#000000" fill-opacity="0.45" stroke="${cor}" stroke-opacity="0.72" stroke-width="2"/>
  <text x="62" y="70" fill="#fde047" font-family="DejaVu Sans, sans-serif" font-size="16" font-weight="bold" letter-spacing="2">SCANNER FORENSE DE IA PRO  ·  VIPERSUN v61</text>
  <text x="62" y="102" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="27" font-weight="bold">${escRich(res.veredito.titulo)}</text>
  <circle cx="150" cy="264" r="88" fill="#000000" fill-opacity="0.45" stroke="#ffffff" stroke-opacity="0.16" stroke-width="12"/>
  <circle cx="150" cy="264" r="88" fill="none" stroke="${cor}" stroke-width="12" stroke-dasharray="${Math.round((pct / 100) * 553)} 553" transform="rotate(-90 150 264)" stroke-linecap="round"/>
  <text x="150" y="268" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="44" font-weight="bold">${pct}%</text>
  <text x="150" y="298" text-anchor="middle" fill="#fde047" font-family="DejaVu Sans, sans-serif" font-size="15" font-weight="bold">CHANCE DE IA</text>
  <rect x="276" y="142" width="650" height="284" rx="18" fill="#000000" fill-opacity="0.44" stroke="#ffffff" stroke-opacity="0.16"/>
  <text x="304" y="176" fill="#fed7aa" font-family="DejaVu Sans, sans-serif" font-size="15">TEXTO ANALISADO:</text>
  <text x="304" y="204" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="18" font-weight="bold">"${amostra}"</text>
  <rect x="304" y="226" width="580" height="22" rx="11" fill="#ffffff" fill-opacity="0.12"/>
  <rect x="304" y="226" width="${barW}" height="22" rx="11" fill="url(#barDet)"/>
  <text x="304" y="274" fill="#fde047" font-family="DejaVu Sans, sans-serif" font-size="14" font-weight="bold">PALAVRAS: ${res.est.totalPalavras}  |  BURST: ${burstTxt}  |  ENTROPIA: ${entTxt}  |  VOCAB: ${ttrTxt}</text>
  <text x="304" y="298" fill="#fb923c" font-family="DejaVu Sans, sans-serif" font-size="14" font-weight="bold">ESTILOMETRIA: ${res.est.scoreLocal}%  |  AUDITORIA IA: ${res.scoreLLM !== null ? res.scoreLLM + '%' : 'LOCAL'}  |  CONFIANCA: ${escRich(res.est.confianca.toUpperCase())}</text>
  <text x="304" y="336" fill="#fed7aa" font-family="DejaVu Sans, sans-serif" font-size="15">PRINCIPAL SINAL DETECTADO:</text>
  <text x="304" y="366" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="17">${motivo}</text>
  <text x="304" y="404" fill="#cbd5e1" font-family="DejaVu Sans, sans-serif" font-size="13">Nota: deteccao de IA e probabilistica (estilometria + semantica), nao prova absoluta.</text>
</svg>`;
  return svgToPng(svg);
}

module.exports = { analisarEstilometriaLocal, verificarTextoIA, gerarCardDetectorIAV60 };
