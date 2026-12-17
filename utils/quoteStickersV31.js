const {
  escRich,
  svgToPng,
  bufferToDataUri,
  urlToDataUri
} = require('./graphics');
const {
  prepararEmojisTexto,
  renderLinhaColoridaSvg,
  medirLarguraTotalComEmojis,
  FONT_CLEAN
} = require('./emojiEngine');

// Cores vibrantes e 100% legíveis em fundo escuro (#202c33) do WhatsApp Dark Mode!
const CORES_NOMES_DARK = [
  '#53bdeb', '#4ade80', '#fbbf24', '#f472b6', '#c084fc', '#fb923c', '#2dd4bf', '#a3e635'
];

function wrapQuoteLines(text, maxChars = 30, maxLines = 10) {
  const out = [];
  for (const par of String(text || '').replace(/\r/g, '').split('\n')) {
    const tr = par.trim();
    if (!tr) continue;
    const words = tr.split(/\s+/);
    let cur = '';
    for (const w of words) {
      const cand = cur ? `${cur} ${w}` : w;
      if ([...cand].length <= maxChars) cur = cand;
      else {
        if (cur) out.push(cur);
        cur = [...w].slice(0, maxChars).join('');
      }
      if (out.length >= maxLines) break;
    }
    if (cur && out.length < maxLines) out.push(cur);
    if (out.length >= maxLines) break;
  }
  return out.length ? out : ['...'];
}

function avatarCirculoSvg(uri, cx, cy, r, nome, clipId, bg = '#0f766e') {
  const ch = escRich(([...String(nome || 'U')][0] || 'U').toUpperCase());
  if (uri) {
    return `<image href="${uri}" x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})" />`;
  }
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${bg}" /><text x="${cx}" y="${cy + r * 0.36}" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="${Math.round(r * 0.85)}" font-weight="bold">${ch}</text>`;
}

/**
 * 1. FALA / BOLHA DE WHATSAPP v33 (Dark Mode nítido, sem sombra bugada no librsvg, fundo transparente p/ fig!)
 */
async function gerarFalaWhatsAppV31({
  nome = 'Membro',
  tag = '',
  texto = 'Oi!',
  hora = '',
  avatarBuf = null,
  avatarUrl = null,
  corNome = '',
  fundoTransparente = false
}) {
  const horaFinal = hora || new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const nomeLimpo = String(nome || 'Membro').trim().slice(0, 30) || 'Membro';
  await prepararEmojisTexto(nomeLimpo, tag, texto);

  const avUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const corN = corNome || CORES_NOMES_DARK[Math.abs([...nomeLimpo].reduce((a, c) => a + c.codePointAt(0), 0)) % CORES_NOMES_DARK.length];
  const linhas = wrapQuoteLines(texto, 28, 10);

  const nomeW = medirLarguraTotalComEmojis(nomeLimpo, 24, true);
  const tagW = tag ? medirLarguraTotalComEmojis(tag.slice(0, 32), 18, false) + 32 : 0;
  const maxTextoW = Math.max(...linhas.map(l => medirLarguraTotalComEmojis(l, 27, false)), 150);
  const bubW = Math.min(620, Math.max(290, Math.max(nomeW, tagW, maxTextoW) + 88));

  const bubBg = '#202c33';
  const bubStroke = '#2f3f49';
  const txtFill = '#e9edef';
  const tagBg = '#182229';
  const timeFill = '#8696a0';

  const bx = 96;
  const bubH = (tag ? 126 : 82) + linhas.length * 38 + 28;
  const rawW = Math.max(512, bx + bubW + 28);
  const rawH = bubH + 48;
  // Quando for figurinha transparente (!qc / !qc2), centraliza em canvas QUADRADO 1:1 para NUNCA achatar a bolha!
  const w = fundoTransparente ? Math.max(512, rawW, rawH) : rawW;
  const h = fundoTransparente ? w : rawH;
  const by = fundoTransparente ? Math.max(24, Math.round((h - bubH) / 2)) : 22;

  const nomeRen = renderLinhaColoridaSvg({ texto: nomeLimpo, x: bx + 24, y: by + 35, fontSize: 24, fill: corN, fontWeight: 'bold' });
  const tagSvg = tag ? `
    <rect x="${bx + 22}" y="${by + 48}" width="${Math.min(bubW - 44, tagW)}" height="34" rx="17" fill="${tagBg}" />
    ${renderLinhaColoridaSvg({ texto: tag.slice(0, 32), x: bx + 36, y: by + 71, fontSize: 18, fill: corN }).svg}
  ` : '';

  const textSvg = linhas.map((ln, idx) =>
    renderLinhaColoridaSvg({ texto: ln, x: bx + 24, y: by + (tag ? 120 : 76) + idx * 38, fontSize: 27, fill: txtFill }).svg
  ).join('\n');

  const bgSvg = fundoTransparente
    ? ''
    : `<rect width="${w}" height="${h}" fill="#0b141a" />
       <circle cx="${w - 40}" cy="30" r="90" fill="#00a884" fill-opacity="0.06" />`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs><clipPath id="fzAv"><circle cx="48" cy="${by + 32}" r="30" /></clipPath></defs>
  ${bgSvg}
  ${avatarCirculoSvg(avUri, 48, by + 32, 30, nomeLimpo, 'fzAv', corN)}
  <circle cx="48" cy="${by + 32}" r="30" fill="none" stroke="${corN}" stroke-opacity="0.7" stroke-width="2.5" />

  <path d="M ${bx - 12} ${by + 12} L ${bx + 18} ${by + 12} L ${bx + 18} ${by + 36} Z" fill="${bubBg}" />
  <rect x="${bx}" y="${by}" width="${bubW}" height="${bubH}" rx="22" fill="${bubBg}" stroke="${bubStroke}" stroke-width="1.5" />
  ${nomeRen.svg}
  ${tagSvg}
  ${textSvg}
  <text x="${bx + bubW - 20}" y="${by + bubH - 14}" text-anchor="end" fill="${timeFill}" font-family="${FONT_CLEAN}" font-size="19">${escRich(horaFinal)}</text>
</svg>`;
  return svgToPng(svg, { natal: false });
}

/**
 * 2. CONVERSA DE WHATSAPP MULTI-PESSOAS v33 (Dark Mode Realista + Reply Citado + 100% Transparente p/ Sticker!)
 */
async function gerarConversaWhatsAppV31({ mensagens = [], fundoTransparente = false }) {
  const lista = mensagens.slice(0, 6);
  await prepararEmojisTexto(...lista.flatMap(m => [m.nome, m.tag, m.texto, m.citado?.nome, m.citado?.texto]));

  const w = 740;
  const bubBg = '#202c33';
  const bubStroke = '#2f3f49';
  const txtFill = '#e9edef';
  const tagBg = '#182229';
  const quoteBg = '#162026';
  const timeFill = '#8696a0';

  let curY = 22;
  let defs = '';
  let body = '';

  for (let i = 0; i < lista.length; i++) {
    const m = lista[i];
    const nome = String(m.nome || `Pessoa ${i + 1}`).trim().slice(0, 30) || `Pessoa ${i + 1}`;
    const corN = m.corNome || CORES_NOMES_DARK[i % CORES_NOMES_DARK.length];
    const avUri = m.avatarBuf ? bufferToDataUri(m.avatarBuf) : await urlToDataUri(m.avatarUrl);
    const hora = m.hora || new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const linhas = wrapQuoteLines(m.texto || '', 30, 5);

    const nomeW = medirLarguraTotalComEmojis(nome, 23, true);
    const tagW = m.tag ? medirLarguraTotalComEmojis(m.tag.slice(0, 32), 18, false) + 32 : 0;
    const maxTxtW = Math.max(...linhas.map(l => medirLarguraTotalComEmojis(l, 26, false)), 150);
    const quoteW = m.citado ? Math.max(medirLarguraTotalComEmojis(m.citado.nome || '', 20, true), medirLarguraTotalComEmojis((m.citado.texto || '').slice(0, 34), 20, false)) + 56 : 0;
    const bubW = Math.min(w - 118, Math.max(300, Math.max(nomeW, tagW, maxTxtW, quoteW) + 86));

    let innerY = 34;
    const cid = `czAv_${i}`;
    defs += `<clipPath id="${cid}"><circle cx="46" cy="${curY + 32}" r="26" /></clipPath>`;

    let innerSvg = renderLinhaColoridaSvg({ texto: nome, x: 112, y: curY + innerY, fontSize: 23, fill: corN, fontWeight: 'bold' }).svg;
    innerY += 12;

    if (m.tag) {
      innerSvg += `<rect x="110" y="${curY + innerY}" width="${Math.min(bubW - 44, tagW)}" height="32" rx="16" fill="${tagBg}" />`;
      innerSvg += renderLinhaColoridaSvg({ texto: m.tag.slice(0, 32), x: 124, y: curY + innerY + 22, fontSize: 17, fill: corN }).svg;
      innerY += 40;
    }

    if (m.citado) {
      const qBoxY = curY + innerY + 4;
      const qBoxH = 72;
      innerSvg += `<rect x="110" y="${qBoxY}" width="${bubW - 42}" height="${qBoxH}" rx="12" fill="${quoteBg}" />`;
      innerSvg += `<rect x="110" y="${qBoxY}" width="6" height="${qBoxH}" rx="3" fill="#00a884" />`;
      innerSvg += renderLinhaColoridaSvg({ texto: String(m.citado.nome || 'Membro').slice(0, 26), x: 128, y: qBoxY + 27, fontSize: 19, fill: '#00a884', fontWeight: 'bold' }).svg;
      innerSvg += renderLinhaColoridaSvg({ texto: String(m.citado.texto || '').slice(0, 36), x: 128, y: qBoxY + 54, fontSize: 19, fill: '#94a3b8' }).svg;
      innerY += qBoxH + 12;
    }

    innerY += 28;
    for (const ln of linhas) {
      innerSvg += renderLinhaColoridaSvg({ texto: ln, x: 112, y: curY + innerY, fontSize: 26, fill: txtFill }).svg;
      innerY += 35;
    }

    const bubH = innerY + 14;
    body += avatarCirculoSvg(avUri, 46, curY + 32, 26, nome, cid, corN);
    body += `<circle cx="46" cy="${curY + 32}" r="26" fill="none" stroke="${corN}" stroke-opacity="0.5" stroke-width="2" />`;
    body += `<path d="M 78 ${curY + 12} L 106 ${curY + 12} L 106 ${curY + 36} Z" fill="${bubBg}" />`;
    body += `<rect x="90" y="${curY}" width="${bubW}" height="${bubH}" rx="20" fill="${bubBg}" stroke="${bubStroke}" stroke-width="1.5" />`;
    body += innerSvg;
    body += `<text x="${90 + bubW - 18}" y="${curY + bubH - 12}" text-anchor="end" fill="${timeFill}" font-family="${FONT_CLEAN}" font-size="18">${escRich(hora)}</text>`;
    curY += bubH + 16;
  }

  const h = curY + 12;
  const bgSvg = fundoTransparente ? '' : `<rect width="${w}" height="${h}" fill="#0b141a" />`;
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>${defs}</defs>
  ${bgSvg}
  ${body}
</svg>`;
  return svgToPng(svg, { natal: false });
}

/**
 * 3. COMENTÁRIO DO TIKTOK ESTILO ISMEIOW
 */
async function gerarComentarioTikTokV31({
  autor1 = 'usuario',
  texto1 = 'manda um beijo!',
  data1 = '',
  likes1 = '12,5 mil',
  av1Buf = null,
  av1Url = null,
  temResposta = false,
  autor2 = 'Criador',
  texto2 = 'Bj!',
  data2 = '',
  likes2 = '4.464',
  verificado2 = true,
  ehCriador2 = true,
  av2Buf = null,
  av2Url = null
}) {
  const hoje = new Date().toISOString().slice(0, 10);
  const d1 = data1 || hoje;
  const d2 = data2 || hoje;
  await prepararEmojisTexto(autor1, texto1, autor2, texto2);

  const w = 960;
  const uri1 = av1Buf ? bufferToDataUri(av1Buf) : await urlToDataUri(av1Url);
  const uri2 = temResposta ? (av2Buf ? bufferToDataUri(av2Buf) : await urlToDataUri(av2Url)) : null;

  const l1 = wrapQuoteLines(texto1, 38, 6);
  const yText1 = 104;
  const yMeta1 = yText1 + (l1.length - 1) * 44 + 54;

  let curY = yMeta1 + 36;
  let respSvg = '';
  let respDef = '';

  const heartOutline = (x, y) => `
    <path d="M ${x} ${y+10} C ${x} ${y+10} ${x-16} ${y-1} ${x-16} ${y-10} C ${x-16} ${y-18} ${x-7} ${y-21} ${x} ${y-12} C ${x+7} ${y-21} ${x+16} ${y-18} ${x+16} ${y-10} C ${x+16} ${y-1} ${x} ${y+10} ${x} ${y+10} Z" fill="none" stroke="#9ca3af" stroke-width="3" stroke-linejoin="round" />`;
  const thumbDownOutline = (x, y) => `
    <path d="M ${x-10} ${y-12} L ${x+8} ${y-12} L ${x+12} ${y+2} L ${x+2} ${y+2} L ${x+4} ${y+14} C ${x} ${y+16} ${x-4} ${y+12} ${x-5} ${y+4} L ${x-10} ${y-1} Z M ${x-17} ${y-12} L ${x-12} ${y-12} L ${x-12} ${y+2} L ${x-17} ${y+2} Z" fill="none" stroke="#9ca3af" stroke-width="2.6" stroke-linejoin="round" />`;

  if (temResposta) {
    const l2 = wrapQuoteLines(texto2, 34, 6);
    const ryAv = curY + 42;
    const ryName = curY + 34;
    const ryText = curY + 86;
    const ryMeta = ryText + (l2.length - 1) * 44 + 54;

    respDef = `<clipPath id="ttAv2"><circle cx="204" cy="${ryAv}" r="28" /></clipPath>`;
    const a2Ren = renderLinhaColoridaSvg({ texto: autor2.slice(0, 22), x: 256, y: ryName, fontSize: 30, fill: '#b4b6bc', fontWeight: 'bold' });
    let xAfter = 256 + a2Ren.widthPx + 10;
    let badgeSvg = '';
    if (verificado2) {
      badgeSvg = `
        <g transform="translate(${xAfter.toFixed(1)}, ${ryName - 24})">
          <circle cx="14" cy="14" r="14" fill="#20d5ec" />
          <path d="M 7.5 14.5 L 12 19 L 20.5 9.5" fill="none" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" />
        </g>`;
      xAfter += 36;
    }
    const criadorSvg = ehCriador2
      ? `<text x="${xAfter.toFixed(1)}" y="${ryName}" fill="#20d5ec" font-family="${FONT_CLEAN}" font-size="30" font-weight="bold"> · Criador</text>`
      : '';

    respSvg = `
      <line x1="204" y1="${ryAv + 38}" x2="204" y2="${ryMeta + 12}" stroke="#3f3f46" stroke-width="2.5" />
      ${avatarCirculoSvg(uri2, 204, ryAv, 28, autor2, 'ttAv2', '#27272a')}
      ${a2Ren.svg}
      ${badgeSvg}
      ${criadorSvg}
      ${l2.map((ln, idx) => renderLinhaColoridaSvg({ texto: ln, x: 256, y: ryText + idx * 44, fontSize: 36, fill: '#f8fafc', fontWeight: 'bold' }).svg).join('\n')}
      <text x="256" y="${ryMeta}" fill="#9ca3af" font-family="${FONT_CLEAN}" font-size="27">${escRich(d2)}    <tspan font-weight="bold">Responder</tspan></text>
      ${heartOutline(742, ryMeta - 4)}
      <text x="770" y="${ryMeta + 1}" fill="#9ca3af" font-family="${FONT_CLEAN}" font-size="27">${escRich(likes2)}</text>
      ${thumbDownOutline(906, ryMeta - 6)}
    `;
    curY = ryMeta + 42;
  }

  const h = curY + 14;
  const a1Ren = renderLinhaColoridaSvg({ texto: autor1.slice(0, 26), x: 170, y: 54, fontSize: 30, fill: '#b4b6bc', fontWeight: 'bold' });

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <clipPath id="ttAv1"><circle cx="84" cy="96" r="46" /></clipPath>
    ${respDef}
  </defs>
  <rect width="${w}" height="${h}" fill="#18181a" />
  ${avatarCirculoSvg(uri1, 84, 96, 46, autor1, 'ttAv1', '#27272a')}
  ${a1Ren.svg}
  ${l1.map((ln, idx) => renderLinhaColoridaSvg({ texto: ln, x: 170, y: yText1 + idx * 44, fontSize: 37, fill: '#f8fafc', fontWeight: 'bold' }).svg).join('\n')}

  <text x="170" y="${yMeta1}" fill="#9ca3af" font-family="${FONT_CLEAN}" font-size="27">${escRich(d1)}    <tspan font-weight="bold">Responder</tspan></text>
  ${heartOutline(704, yMeta1 - 4)}
  <text x="732" y="${yMeta1 + 1}" fill="#9ca3af" font-family="${FONT_CLEAN}" font-size="27">${escRich(likes1)}</text>
  ${thumbDownOutline(906, yMeta1 - 6)}

  ${respSvg}
</svg>`;
  return svgToPng(svg, { natal: false });
}

module.exports = {
  gerarFalaWhatsAppV31,
  gerarConversaWhatsAppV31,
  gerarComentarioTikTokV31
};
