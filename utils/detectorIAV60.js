const { chamarLLMReal } = require('./kwamiAI');
const { svgToPng, escRich } = require('./graphics');

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

const ASSINATURAS_IA_DIRETAS = [
  { rx: /\b(?:ola|oi)[,!.\s]+(?:eu\s+)?sou\s+(?:o|a|um|uma)?\s*(?:gemini|chatgpt|gpt|claude|copilot|meta ai|deepseek|llama|grok|assistente virtual|inteligencia artificial)\b/i, peso: 95, label: 'Auto-identificação direta como IA' },
  { rx: /\bcomo\s+(?:um|uma)\s+(?:modelo\s+de\s+linguagem|ia|inteligencia\s+artificial|assistente\s+(?:virtual|de\s+ia))\b/i, peso: 93, label: 'Frase padrão de modelo de linguagem' },
  { rx: /\b(?:nao\s+tenho\s+sentimentos|nao\s+possuo\s+opiniao\s+pessoal|fui\s+treinado\s+pela|treinado\s+pelo\s+google|desenvolvido\s+pela\s+openai)\b/i, peso: 91, label: 'Declaração típica de treinamento de IA' },
  { rx: /^(?:com\s+certeza|claro|certamente|sem\s+problemas|otima\s+pergunta)[!.,]\s*(?:aqui\s+esta|posso\s+te\s+ajudar|vamos\s+la|veja\s+abaixo|confira)/i, peso: 42, label: 'Abertura clássica de assistente de IA' },
  { rx: /\b(?:espero\s+que\s+isso\s+ajude|se\s+precisar\s+de\s+mais\s+alguma\s+coisa|estou\s+a\s+disposicao\s+para\s+ajudar|posso\s+ajudar\s+em\s+mais\s+alguma\s+coisa)\b/i, peso: 36, label: 'Encerramento clássico de chatbot' }
];

const CLICHES_IA_PTBR = [
  [/\bem suma\b/i, '“em suma”'],
  [/\bvale ressaltar\b/i, '“vale ressaltar”'],
  [/\be importante destacar\b/i, '“é importante destacar”'],
  [/\bdesempenha um papel fundamental\b/i, '“desempenha um papel fundamental”'],
  [/\bnesse sentido\b/i, '“nesse sentido”'],
  [/\bdiante desse cenario\b/i, '“diante desse cenário”'],
  [/\bno cenario atual\b/i, '“no cenário atual”'],
  [/\bem conclusao\b/i, '“em conclusão”'],
  [/\bpor outro lado\b/i, '“por outro lado”'],
  [/\balem disso\b/i, '“além disso”'],
  [/\bno entanto\b/i, '“no entanto”'],
  [/\bportanto\b/i, '“portanto”'],
  [/\bcontudo\b/i, '“contudo”'],
  [/\btodavia\b/i, '“todavia”'],
  [/\bpor fim\b/i, '“por fim”'],
  [/\bfundamental compreender\b/i, '“fundamental compreender”'],
  [/\bmergulhar fundo\b/i, '“mergulhar fundo”'],
  [/\bsem duvida alguma\b/i, '“sem dúvida alguma”'],
  [/\babarca diversos aspectos\b/i, '“abarca diversos aspectos”'],
  [/\bpodemos observar que\b/i, '“podemos observar que”'],
  [/\btrata-se de\b/i, '“trata-se de”'],
  [/\bdestaca-se que\b/i, '“destaca-se que”'],
  [/\bdessa forma\b/i, '“dessa forma”'],
  [/\bimpacto significativo\b/i, '“impacto significativo”'],
  [/\bpromover a reflexao\b/i, '“promover a reflexão”']
];

const SINAIS_HUMANOS_BR = [
  /\b(vc|vcs|pq|tb|tbm|blz|mano|vei|veio|cara|ne|pra|pro|ta|to|tava|mds|slk|eh|qnd|cmg|msg|obg|vlw|pfv|pf|nd|td|oq|vdd|serio|aff|oxe|uai|mermao|caraca|tipo assim|sei la|sla|kkkk+|rsrs+|haha+)\b/gi,
  /(.)\1{2,}/g
];

function analisarEstilometriaLocal(textoOriginal) {
  const texto = String(textoOriginal || '').trim();
  const textoNorm = norm(texto);
  const palavras = textoNorm.split(/[^a-z0-9à-ÿ]+/i).filter(Boolean);
  const totalPalavras = palavras.length;

  const sinaisIA = [];
  const sinaisHumanos = [];
  let scoreIA = 32;

  let assinaturaDiretaMax = 0;
  for (const a of ASSINATURAS_IA_DIRETAS) {
    if (a.rx.test(textoNorm)) {
      sinaisIA.push(a.label);
      if (a.peso >= 80) assinaturaDiretaMax = Math.max(assinaturaDiretaMax, a.peso);
      else scoreIA += a.peso;
    }
  }

  const clichesAchados = [];
  for (const [rx, nome] of CLICHES_IA_PTBR) {
    if (rx.test(textoNorm)) clichesAchados.push(nome);
  }
  if (clichesAchados.length >= 1) {
    scoreIA += Math.min(36, clichesAchados.length * 10);
    sinaisIA.push(`Conectores/clichês típicos de IA (${clichesAchados.slice(0, 3).join(', ')})`);
  }

  const boldColonBullets = (texto.match(/(?:^|\n)\s*(?:[-*•]|\d+\.)\s*\*\*[^*\n]{2,40}:\*\*/g) || []).length;
  const travessoes = (texto.match(/—/g) || []).length;
  if (boldColonBullets >= 2) {
    scoreIA += 22;
    sinaisIA.push(`Estrutura de lista Markdown padronizada (${boldColonBullets} tópicos)`);
  }
  if (travessoes >= 2) {
    scoreIA += Math.min(16, travessoes * 5);
    sinaisIA.push(`Uso repetido de travessão formal “—” (${travessoes}x)`);
  }

  const frases = texto
    .split(/(?<=[.!?\n])\s+/)
    .map(f => f.trim())
    .filter(f => f.split(/\s+/).length >= 3);

  let burstiness = null;
  let mediaPalavrasFrase = 0;
  if (frases.length >= 3) {
    const lens = frases.map(f => f.split(/\s+/).filter(Boolean).length);
    mediaPalavrasFrase = lens.reduce((a, b) => a + b, 0) / lens.length;
    const variancia = lens.reduce((acc, v) => acc + Math.pow(v - mediaPalavrasFrase, 2), 0) / lens.length;
    const desvio = Math.sqrt(variancia);
    burstiness = mediaPalavrasFrase > 0 ? Number((desvio / mediaPalavrasFrase).toFixed(2)) : 0;

    if (burstiness < 0.28 && mediaPalavrasFrase >= 10) {
      scoreIA += 18;
      sinaisIA.push(`Burstiness baixo (${burstiness}) — frases muito uniformes (~${Math.round(mediaPalavrasFrase)} palavras)`);
    } else if (burstiness > 0.56) {
      scoreIA -= 14;
      sinaisHumanos.push(`Burstiness alto (${burstiness}) — ritmo irregular natural humano`);
    }
  }

  let ttr = 0;
  if (totalPalavras >= 12) {
    const unicas = new Set(palavras);
    ttr = Number((unicas.size / totalPalavras).toFixed(2));
    if (totalPalavras >= 35 && ttr < 0.52) {
      scoreIA += 8;
      sinaisIA.push(`Vocabulário previsível/repetitivo (TTR ${Math.round(ttr * 100)}%)`);
    } else if (totalPalavras >= 25 && ttr > 0.78) {
      scoreIA -= 6;
      sinaisHumanos.push(`Vocabulário variado e espontâneo (TTR ${Math.round(ttr * 100)}%)`);
    }
  }

  const girias = textoNorm.match(SINAIS_HUMANOS_BR[0]) || [];
  const alongamentos = textoNorm.match(SINAIS_HUMANOS_BR[1]) || [];
  const semAcentosLong = totalPalavras >= 12 && !/[áàâãéêíóôõúç]/i.test(texto);
  const minusculaInicio = totalPalavras >= 6 && /^[a-z]/.test(texto);

  if (girias.length >= 1) {
    scoreIA -= Math.min(34, girias.length * 10);
    sinaisHumanos.push(`Linguagem informal/gírias BR (${[...new Set(girias.map(g => g.toLowerCase()))].slice(0, 4).join(', ')})`);
  }
  if (alongamentos.length >= 1) {
    scoreIA -= 12;
    sinaisHumanos.push('Alongamento expressivo espontâneo (ex: kkk/oiii)');
  }
  if (semAcentosLong) {
    scoreIA -= 14;
    sinaisHumanos.push('Escrita sem acentuação formal (digitação humana)');
  }
  if (minusculaInicio) {
    scoreIA -= 8;
    sinaisHumanos.push('Início em minúscula espontâneo');
  }

  if (assinaturaDiretaMax > 0) {
    scoreIA = Math.max(scoreIA, assinaturaDiretaMax);
  }

  const confianca = assinaturaDiretaMax >= 80
    ? 'Alta (assinatura direta)'
    : (totalPalavras >= 35 ? 'Alta' : (totalPalavras >= 14 ? 'Média' : 'Baixa (texto curto)'));

  const scoreFinal = Math.max(2, Math.min(99, Math.round(scoreIA)));
  return {
    scoreLocal: scoreFinal,
    assinaturaDireta: assinaturaDiretaMax >= 80,
    totalPalavras,
    totalFrases: frases.length,
    burstiness,
    ttr,
    confianca,
    sinaisIA,
    sinaisHumanos
  };
}

async function verificarTextoIA(textoOriginal) {
  const texto = String(textoOriginal || '').trim();
  const est = analisarEstilometriaLocal(texto);

  let scoreLLM = null;
  let explicacaoLLM = '';

  if (!est.assinaturaDireta && texto.length >= 12) {
    try {
      const sysAudit =
        'Você é um perito forense em linguística computacional especializado em detectar textos escritos por IA vs humanos em português do Brasil.\n' +
        'Analise perplexidade aparente, ritmo/burstiness, naturalidade, gírias humanas vs conectores artificiais.\n' +
        'Retorne APENAS JSON puro sem markdown:\n' +
        '{"probabilidade_ia": 0_a_100, "motivo": "explicação objetiva em 1 frase curta em PT-BR"}';
      const promptUsr = `TEXTO PARA ANÁLISE (${est.totalPalavras} palavras, burstiness=${est.burstiness ?? 'n/a'}):\n<<<${texto.slice(0, 1200)}>>>`;
      const raw = await chamarLLMReal(sysAudit, [], promptUsr);
      if (raw) {
        const mObj = String(raw).match(/\{[\s\S]*\}/);
        if (mObj) {
          const parsed = JSON.parse(mObj[0]);
          const p = Number(parsed?.probabilidade_ia);
          if (!isNaN(p) && p >= 0 && p <= 100) {
            scoreLLM = Math.round(p);
            explicacaoLLM = String(parsed?.motivo || '').trim().slice(0, 180);
          }
        }
      }
    } catch {}
  }

  let probabilidadeIA = est.scoreLocal;
  if (est.assinaturaDireta) {
    probabilidadeIA = Math.max(95, est.scoreLocal);
  } else if (scoreLLM !== null) {
    const pesoEst = est.totalPalavras >= 30 ? 0.55 : 0.40;
    probabilidadeIA = Math.round(est.scoreLocal * pesoEst + scoreLLM * (1 - pesoEst));
  }
  probabilidadeIA = Math.max(2, Math.min(99, probabilidadeIA));

  const veredito = probabilidadeIA >= 75
    ? { emoji: '🤖', titulo: 'ALTÍSSIMA CHANCE DE IA', cor: '#ef4444' }
    : probabilidadeIA >= 45
      ? { emoji: '⚠️', titulo: 'MISTURA / EDITADO COM IA', cor: '#f59e0b' }
      : { emoji: '🧑', titulo: 'PROVAVELMENTE HUMANO', cor: '#22c55e' };

  return {
    probabilidadeIA,
    probabilidadeHumano: 100 - probabilidadeIA,
    veredito,
    est,
    scoreLLM,
    explicacaoLLM,
    textoAmostra: texto.slice(0, 160)
  };
}

function gerarCardDetectorIAV60(res) {
  const w = 960, h = 470;
  const pct = res.probabilidadeIA;
  const barW = Math.max(12, Math.round((pct / 100) * 580));
  const cor = res.veredito.cor;
  const burstTxt = res.est.burstiness !== null ? String(res.est.burstiness) : 'Curto';
  const ttrTxt = res.est.ttr ? `${Math.round(res.est.ttr * 100)}%` : 'Curto';
  const amostra = escRich(res.textoAmostra.replace(/\s+/g, ' ').slice(0, 68) + (res.textoAmostra.length > 68 ? '...' : ''));
  const motivo = escRich((res.explicacaoLLM || res.est.sinaisIA[0] || res.est.sinaisHumanos[0] || 'Analise estilometrica concluida').slice(0, 74));

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="bgDet" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#431407"/>
      <stop offset="55%" stop-color="#7c2d12"/>
      <stop offset="100%" stop-color="#1c1917"/>
    </linearGradient>
    <linearGradient id="barDet" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#facc15"/>
      <stop offset="100%" stop-color="${cor}"/>
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" rx="26" fill="url(#bgDet)"/>
  <rect x="34" y="34" width="${w - 68}" height="82" rx="18" fill="#000000" fill-opacity="0.45" stroke="${cor}" stroke-opacity="0.7" stroke-width="2"/>
  <text x="62" y="70" fill="#fde047" font-family="DejaVu Sans, sans-serif" font-size="16" font-weight="bold" letter-spacing="2">SCANNER FORENSE DE IA  ·  VIPERSUN v60</text>
  <text x="62" y="102" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="27" font-weight="bold">${escRich(res.veredito.titulo)}</text>

  <circle cx="150" cy="252" r="88" fill="#000000" fill-opacity="0.45" stroke="#ffffff" stroke-opacity="0.16" stroke-width="12"/>
  <circle cx="150" cy="252" r="88" fill="none" stroke="${cor}" stroke-width="12" stroke-dasharray="${Math.round((pct / 100) * 553)} 553" transform="rotate(-90 150 252)" stroke-linecap="round"/>
  <text x="150" y="256" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="44" font-weight="bold">${pct}%</text>
  <text x="150" y="286" text-anchor="middle" fill="#fde047" font-family="DejaVu Sans, sans-serif" font-size="15" font-weight="bold">CHANCE DE IA</text>

  <rect x="276" y="142" width="650" height="260" rx="18" fill="#000000" fill-opacity="0.42" stroke="#ffffff" stroke-opacity="0.16"/>
  <text x="304" y="176" fill="#fed7aa" font-family="DejaVu Sans, sans-serif" font-size="15">TEXTO ANALISADO:</text>
  <text x="304" y="204" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="18" font-weight="bold">"${amostra}"</text>

  <rect x="304" y="226" width="580" height="22" rx="11" fill="#ffffff" fill-opacity="0.12"/>
  <rect x="304" y="226" width="${barW}" height="22" rx="11" fill="url(#barDet)"/>
  <text x="304" y="274" fill="#fde047" font-family="DejaVu Sans, sans-serif" font-size="15" font-weight="bold">PALAVRAS: ${res.est.totalPalavras}   |   BURSTINESS: ${burstTxt}   |   VOCAB: ${ttrTxt}   |   CONFIANCA: ${escRich(res.est.confianca.toUpperCase())}</text>

  <text x="304" y="314" fill="#fed7aa" font-family="DejaVu Sans, sans-serif" font-size="15">PRINCIPAL SINAL DETECTADO:</text>
  <text x="304" y="344" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="17">${motivo}</text>
  <text x="304" y="382" fill="#cbd5e1" font-family="DejaVu Sans, sans-serif" font-size="13">Nota: deteccao de IA e probabilistica (sinais linguisticos), nao prova absoluta.</text>
</svg>`;
  return svgToPng(svg);
}

module.exports = {
  analisarEstilometriaLocal,
  verificarTextoIA,
  gerarCardDetectorIAV60
};
