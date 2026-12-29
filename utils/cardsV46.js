const { getViperSunBgLayerSvg } = require('./vipersunBgs');
const {
  escRich,
  fontSizeRichAuto,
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
const { limparNickCard } = require('./cardsV40');

const MC_CORES = {
  '0': '#000000', '1': '#3b82f6', '2': '#22c55e', '3': '#06b6d4',
  '4': '#ef4444', '5': '#a855f7', '6': '#f59e0b', '7': '#cbd5e1',
  '8': '#64748b', '9': '#60a5fa', 'a': '#55ff55', 'b': '#55ffff',
  'c': '#ff5555', 'd': '#ff55ff', 'e': '#ffff55', 'f': '#ffffff'
};

function wrapLinesSimple(text, maxChars = 34, maxLines = 8) {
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

/**
 * 1. PRINT AUTÊNTICO DE CHAT DO MINECRAFT (Igual ao print 214317.jpg!)
 * Suporta múltiplas linhas (<Nick> mensagem), códigos de cor (&a, &b, &c, &e, &6, &d) e fundo dark Minecraft!
 */
async function gerarPrintMinecraftChatV46({ linhas = [] }) {
  const entradas = [];
  for (const item of (linhas || []).slice(0, 8)) {
    let nick = String(item.nick || '').trim();
    let msg = String(item.texto || '').trim();
    let corTexto = '#ffffff';
    const mCor = msg.match(/^&([0-9a-f])\s*/i);
    if (mCor) {
      corTexto = MC_CORES[mCor[1].toLowerCase()] || '#ffffff';
      msg = msg.slice(mCor[0].length);
    }
    const linhaCompleta = nick ? `<${nick.slice(0, 20)}> ${msg}` : msg;
    const subLinhas = wrapLinesSimple(linhaCompleta, 46, 3);
    for (const sl of subLinhas) {
      entradas.push({ texto: sl, cor: corTexto });
    }
  }
  const vis = entradas.slice(0, 12);
  if (!vis.length) vis.push({ texto: '<Steve> Olá mundo do Minecraft!', cor: '#ffffff' });

  const w = 980;
  const lineH = 44;
  const padY = 24;
  const boxH = vis.length * lineH + padY * 2;
  const h = Math.max(210, boxH + 32);

  // Textura sutil escura de blocos/madeira de fundo (igual ao print do Minecraft!)
  let bgBlocks = '';
  for (let gx = 0; gx < w; gx += 64) {
    for (let gy = 0; gy < h; gy += 64) {
      const shade = ((gx * 7 + gy * 13) % 3 === 0) ? '#1a1410' : (((gx + gy) % 128 === 0) ? '#13100d' : '#16120f');
      bgBlocks += `<rect x="${gx}" y="${gy}" width="64" height="64" fill="${shade}" />`;
    }
  }

  let textSvg = '';
  for (let i = 0; i < vis.length; i++) {
    const y = 16 + padY + 32 + i * lineH;
    const safe = escRich(vis[i].texto);
    // Sombra pixelada clássica do Minecraft (+3px, +3px preta) + texto branco nítido monospace bold!
    textSvg += `
      <text x="31" y="${y + 3}" fill="#141414" font-family="DejaVu Sans Mono, monospace" font-size="31" font-weight="bold" letter-spacing="0.4">${safe}</text>
      <text x="28" y="${y}" fill="${vis[i].cor}" font-family="DejaVu Sans Mono, monospace" font-size="31" font-weight="bold" letter-spacing="0.4">${safe}</text>`;
  }

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <rect width="${w}" height="${h}" fill="#120f0d" />
  ${bgBlocks}
  <!-- Subtle perspective dark chest/wood shadow on right side like real MC HUD -->
  <rect x="${Math.round(w * 0.62)}" y="0" width="${Math.round(w * 0.38)}" height="${h}" fill="#2b1e14" fill-opacity="0.34" />
  <rect x="${Math.round(w * 0.62)}" y="0" width="6" height="${h}" fill="#0a0806" fill-opacity="0.6" />
  <!-- Translucent Minecraft Chat Overlay -->
  <rect x="0" y="16" width="${Math.round(w * 0.92)}" height="${boxH}" fill="#000000" fill-opacity="0.66" />
  ${textSvg}
</svg>`;
  return svgToPng(svg, { natal: false });
}

/**
 * 2. FALA / BOLHA WHATSAPP v46 (Light Mode igual 214412.jpg, Crimson igual 214450.jpg, Dark Mode e Natal!)
 * Com suporte completo a RESPOSTA CITADA (barra lateral colorida + autor citado + texto citado), avatar circular e check!
 */
async function gerarFalaWhatsAppV46({
  nome = 'Membro',
  texto = 'Oi!',
  citadoNome = '',
  citadoTexto = '',
  tema = 'dark', // 'dark' | 'light' | 'crimson' | 'natal'
  hora = '',
  avatarBuf = null,
  avatarUrl = null,
  fundoTransparente = false
}) {
  const horaFinal = hora || new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const nomeLimpo = String(nome || 'Membro').trim().slice(0, 32) || 'Membro';
  const citNome = String(citadoNome || '').trim().slice(0, 32);
  const citTxt = String(citadoTexto || '').trim().slice(0, 110);
  await prepararEmojisTexto(nomeLimpo, texto, citNome, citTxt);

  const avUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const temas = {
    light: {
      bgCanvas: '#e5ddd5', bubBg: '#ffffff', bubStroke: '#e2e8f0',
      nomeCor: '#be123c', txtCor: '#111827', timeCor: '#64748b',
      qBg: '#f1f5f9', qBar: '#e11d48', qName: '#9f1239', qTxt: '#475569',
      txtBold: 'bold', showCheck: false
    },
    crimson: {
      bgCanvas: '#1c0808', bubBg: '#4c1412', bubStroke: '#6b1d1a',
      nomeCor: '#fecdd3', txtCor: '#ffffff', timeCor: '#d6a4a4',
      qBg: '#632220', qBar: '#fb7185', qName: '#ffe4e6', qTxt: '#f5d0d0',
      txtBold: 'normal', showCheck: true
    },
    natal: {
      bgCanvas: '#041219', bubBg: '#0c2c24', bubStroke: '#facc15',
      nomeCor: '#fde047', txtCor: '#f8fafc', timeCor: '#94a3b8',
      qBg: '#081f1a', qBar: '#f43f5e', qName: '#fda4af', qTxt: '#cbd5e1',
      txtBold: 'bold', showCheck: true
    },
    dark: {
      bgCanvas: '#0b141a', bubBg: '#202c33', bubStroke: '#2f3f49',
      nomeCor: '#53bdeb', txtCor: '#e9edef', timeCor: '#8696a0',
      qBg: '#162026', qBar: '#48f5c7', qName: '#48f5c7', qTxt: '#aebac1',
      txtBold: 'normal', showCheck: false
    }
  };
  const pal = temas[tema] || temas.dark;

  const linhasMsg = wrapLinesSimple(texto, 30, 8);
  const temCit = Boolean(citTxt);
  const linhasCit = temCit ? wrapLinesSimple(citTxt, 32, 3) : [];

  const nomeW = medirLarguraTotalComEmojis(nomeLimpo, 24, true);
  const maxMsgW = Math.max(...linhasMsg.map(l => medirLarguraTotalComEmojis(l, 27, pal.txtBold === 'bold')), 180);
  const maxCitW = temCit ? Math.max(medirLarguraTotalComEmojis(citNome || nomeLimpo, 21, true), ...linhasCit.map(l => medirLarguraTotalComEmojis(l, 22, false))) + 38 : 0;
  const bubW = Math.min(620, Math.max(330, Math.max(nomeW, maxMsgW, maxCitW) + 92));

  const bx = tema === 'crimson' ? 32 : 96;
  const citBoxH = temCit ? (42 + linhasCit.length * 30 + 14) : 0;
  const headerH = tema === 'crimson' ? (temCit ? 16 : 52) : 56;
  const bubH = headerH + (temCit ? citBoxH + 14 : 0) + linhasMsg.length * 38 + 44;

  const rawW = Math.max(512, bx + bubW + 32);
  const rawH = bubH + 48;
  const w = fundoTransparente ? Math.max(512, rawW, rawH) : rawW;
  const h = fundoTransparente ? w : rawH;
  const by = fundoTransparente ? Math.max(24, Math.round((h - bubH) / 2)) : 24;

  let curY = by + 16;
  let innerSvg = '';

  // Nome do remetente (no topo da bolha, exceto estilo crimson sent-message quando já tem nome no quote)
  if (tema !== 'crimson' || !temCit) {
    curY += 26;
    innerSvg += renderLinhaColoridaSvg({ texto: nomeLimpo, x: bx + 22, y: curY, fontSize: 24, fill: pal.nomeCor, fontWeight: 'bold' }).svg;
    curY += 16;
  }

  // Caixa de Resposta Citada interna (igual 214412.jpg e 214450.jpg!)
  if (temCit) {
    const qx = bx + 16;
    const qw = bubW - 32;
    const qy = curY;
    innerSvg += `
      <rect x="${qx}" y="${qy}" width="${qw}" height="${citBoxH}" rx="12" fill="${pal.qBg}" />
      <rect x="${qx}" y="${qy}" width="7" height="${citBoxH}" rx="3.5" fill="${pal.qBar}" />
      ${renderLinhaColoridaSvg({ texto: (citNome || nomeLimpo).slice(0, 30), x: qx + 18, y: qy + 30, fontSize: 21, fill: pal.qName, fontWeight: 'bold' }).svg}
      ${linhasCit.map((ln, k) => renderLinhaColoridaSvg({ texto: ln, x: qx + 18, y: qy + 62 + k * 30, fontSize: 22, fill: pal.qTxt }).svg).join('')}`;
    curY += citBoxH + 18;
  }

  // Texto principal da mensagem
  curY += 24;
  for (let i = 0; i < linhasMsg.length; i++) {
    innerSvg += renderLinhaColoridaSvg({
      texto: linhasMsg[i],
      x: bx + 22,
      y: curY + i * 38,
      fontSize: 27,
      fill: pal.txtCor,
      fontWeight: pal.txtBold
    }).svg;
  }

  // Avatar circular à esquerda (exceto bolha crimson enviada à direita)
  const avSvg = tema === 'crimson' ? '' : (
    avUri
      ? `<image href="${avUri}" x="18" y="${by + 2}" width="60" height="60" preserveAspectRatio="xMidYMid slice" clip-path="url(#fq46Av)" /><circle cx="48" cy="${by + 32}" r="30" fill="none" stroke="${pal.nomeCor}" stroke-opacity="0.65" stroke-width="2.5" />`
      : `<circle cx="48" cy="${by + 32}" r="30" fill="${pal.nomeCor}" /><text x="48" y="${by + 43}" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="28" font-weight="bold">${escRich((nomeLimpo[0] || 'U').toUpperCase())}</text>`
  );

  // Cauda da bolha (esquerda para light/dark/natal, direita para crimson!)
  const tailSvg = tema === 'crimson'
    ? `<path d="M ${bx + bubW - 14} ${by + 2} L ${bx + bubW + 14} ${by + 2} L ${bx + bubW - 4} ${by + 26} Z" fill="${pal.bubBg}" />`
    : `<path d="M ${bx - 14} ${by + 4} L ${bx + 18} ${by + 4} L ${bx + 18} ${by + 32} Z" fill="${pal.bubBg}" />`;

  const bgSvg = fundoTransparente ? '' : `<rect width="${w}" height="${h}" fill="${pal.bgCanvas}" />`;
  const timeText = pal.showCheck ? `${horaFinal} ✓` : horaFinal;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs><clipPath id="fq46Av"><circle cx="48" cy="${by + 32}" r="30" /></clipPath></defs>
  ${bgSvg}
  ${avSvg}
  ${tailSvg}
  <rect x="${bx}" y="${by}" width="${bubW}" height="${bubH}" rx="20" fill="${pal.bubBg}" stroke="${pal.bubStroke}" stroke-width="1.5" />
  ${innerSvg}
  <text x="${bx + bubW - 18}" y="${by + bubH - 14}" text-anchor="end" fill="${pal.timeCor}" font-family="${FONT_CLEAN}" font-size="19">${escRich(timeText)}</text>
</svg>`;
  return svgToPng(svg, { natal: false });
}

/**
 * 3. CARD SHIP NATALINO SUPER DETALHADO (v46 — avatares reais, barra de afinidade, #ShipName & veredito!)
 */
async function gerarCardShipNatalV46({ nome1 = 'Pessoa 1', nome2 = 'Pessoa 2', shipNome = 'SuperCasal', pct = 85, frase = '', av1Url = null, av2Url = null }) {
  const n1 = limparNickCard(nome1, 'Pessoa 1');
  const n2 = limparNickCard(nome2, 'Pessoa 2');
  const p = Math.max(0, Math.min(100, Math.round(Number(pct) || 50)));
  const [u1, u2] = await Promise.all([urlToDataUri(av1Url), urlToDataUri(av2Url)]);
  const w = 1040, h = 540;
  const barW = 720;
  const fillW = Math.max(24, Math.round((barW * p) / 100));

  const a1 = u1
    ? `<image href="${u1}" x="108" y="128" width="212" height="212" preserveAspectRatio="xMidYMid slice" clip-path="url(#sh46A1)" />`
    : `<circle cx="214" cy="234" r="106" fill="#3b0d2c" /><text x="214" y="268" text-anchor="middle" fill="#f472b6" font-family="${FONT_CLEAN}" font-size="82" font-weight="bold">${escRich(n1[0].toUpperCase())}</text>`;

  const a2 = u2
    ? `<image href="${u2}" x="${w - 320}" y="128" width="212" height="212" preserveAspectRatio="xMidYMid slice" clip-path="url(#sh46A2)" />`
    : `<circle cx="${w - 214}" cy="234" r="106" fill="#072b28" /><text x="${w - 214}" y="268" text-anchor="middle" fill="#48f5c7" font-family="${FONT_CLEAN}" font-size="82" font-weight="bold">${escRich(n2[0].toUpperCase())}</text>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="sh46Bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#1f0518" /><stop offset="50%" stop-color="#2c0b22" /><stop offset="100%" stop-color="#052122" />
    </linearGradient>
    <linearGradient id="sh46Bar" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#f43f5e" /><stop offset="50%" stop-color="#facc15" /><stop offset="100%" stop-color="#48f5c7" />
    </linearGradient>
    <clipPath id="sh46A1"><circle cx="214" cy="234" r="106" /></clipPath>
    <clipPath id="sh46A2"><circle cx="${w - 214}" cy="234" r="106" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#sh46Bg)" />
  ${getViperSunBgLayerSvg(w, h, 0.42, 0.48)}
  <rect x="22" y="22" width="${w - 44}" height="${h - 44}" rx="28" fill="#08040d" fill-opacity="0.62" stroke="url(#sh46Bar)" stroke-width="3.5" />

  <text x="${w/2}" y="72" text-anchor="middle" fill="#fde047" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">★ VIPERBOT NATAL  •  SHIP DO GRUPO ★</text>
  <text x="${w/2}" y="108" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="32" font-weight="bold">#${escRich(shipNome.slice(0, 22))}</text>

  <circle cx="214" cy="234" r="115" fill="none" stroke="#f43f5e" stroke-opacity="0.35" stroke-width="2.5" stroke-dasharray="10 6" />
  ${a1}
  <circle cx="214" cy="234" r="108" fill="none" stroke="#f43f5e" stroke-width="6" />

  <circle cx="${w - 214}" cy="234" r="115" fill="none" stroke="#48f5c7" stroke-opacity="0.35" stroke-width="2.5" stroke-dasharray="10 6" />
  ${a2}
  <circle cx="${w - 214}" cy="234" r="108" fill="none" stroke="#48f5c7" stroke-width="6" />

  <text x="${w/2}" y="232" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="76" font-weight="bold">${p}%</text>
  <text x="${w/2}" y="268" text-anchor="middle" fill="#fda4af" font-family="${FONT_CLEAN}" font-size="17" font-weight="bold">♥ COMPATIBILIDADE ♥</text>

  <text x="214" y="384" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="${fontSizeRichAuto(n1, 24, 14, 18)}" font-weight="bold">${escRich(n1)}</text>
  <text x="${w - 214}" y="384" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="${fontSizeRichAuto(n2, 24, 14, 18)}" font-weight="bold">${escRich(n2)}</text>

  <rect x="${(w - barW)/2}" y="408" width="${barW}" height="18" rx="9" fill="#181224" />
  <rect x="${(w - barW)/2}" y="408" width="${fillW}" height="18" rx="9" fill="url(#sh46Bar)" />

  <rect x="64" y="442" width="${w - 128}" height="52" rx="14" fill="#0d1624" stroke="#facc15" stroke-opacity="0.4" />
  <text x="${w/2}" y="475" text-anchor="middle" fill="#f8fafc" font-family="${FONT_CLEAN}" font-size="19" font-weight="bold">${escRich(String(frase || 'Química natalina calculada!').slice(0, 62))}</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 4. CARD ÁRVORE DE NATAL DO GRUPO (Desenho vetorial da Árvore decorada com os enfeites reais dos membros!)
 */
async function gerarCardArvoreGrupoV46({ nomeGrupo = 'Nosso Grupo', enfeites = [] }) {
  const w = 1000, h = 600;
  const posBolas = [
    [255, 220, '#f43f5e'], [215, 290, '#facc15'], [295, 295, '#38bdf8'],
    [185, 370, '#48f5c7'], [260, 360, '#f472b6'], [325, 378, '#fb923c'],
    [160, 450, '#fde047'], [235, 445, '#ef4444'], [310, 445, '#c084fc'], [355, 458, '#4ade80']
  ];
  const bolasSvg = posBolas.slice(0, Math.max(4, Math.min(10, enfeites.length + 3))).map(([bx, by, cor]) =>
    `<circle cx="${bx}" cy="${by}" r="14" fill="${cor}" stroke="#ffffff" stroke-width="2" />`
  ).join('');

  const itensSvg = enfeites.slice(-7).map((e, i) =>
    `<rect x="468" y="${150 + i * 54}" width="474" height="44" rx="12" fill="#08241d" stroke="#48f5c7" stroke-opacity="0.38" />` +
    `<text x="488" y="${178 + i * 54}" fill="#fde047" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">★ ${escRich(limparNickCard(e.autor, 'Membro').slice(0, 15))}: <tspan fill="#f8fafc" font-weight="normal">${escRich(String(e.item).slice(0, 26))}</tspan></text>`
  ).join('');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="avBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#03131b" /><stop offset="55%" stop-color="#07281f" /><stop offset="100%" stop-color="#1f0a14" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#avBg)" />
  <rect x="20" y="20" width="${w - 40}" height="${h - 40}" rx="26" fill="#041016" fill-opacity="0.58" stroke="#48f5c7" stroke-width="3" />

  <!-- Pine Tree Silhouette -->
  <rect x="232" y="480" width="46" height="58" rx="8" fill="#78350f" />
  <polygon points="255,120 145,280 365,280" fill="#15803d" stroke="#4ade80" stroke-width="2" />
  <polygon points="255,210 115,385 395,385" fill="#166534" stroke="#4ade80" stroke-width="2" />
  <polygon points="255,310 85,492 425,492" fill="#14532d" stroke="#4ade80" stroke-width="2" />
  <!-- Top Golden Star -->
  <polygon points="255,78 266,108 298,108 272,126 282,156 255,138 228,156 238,126 212,108 244,108" fill="#facc15" stroke="#fef9c3" stroke-width="2" />
  ${bolasSvg}

  <text x="468" y="82" fill="#fde047" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">★ ÁRVORE DE NATAL COLETIVA DO GRUPO ★</text>
  <text x="468" y="124" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="30" font-weight="bold">${escRich(limparNickCard(nomeGrupo, 'Nosso Grupo'))} (${enfeites.length})</text>
  ${itensSvg || `<text x="468" y="220" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="19">Pendure o 1º enfeite com !enfeitararvore &lt;enfeite&gt;!</text>`}

  <text x="705" y="556" text-anchor="middle" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="15">Use !enfeitararvore &lt;seu enfeite&gt; para decorar juntos!</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 5. CARD CARTÃO POSTAL DE NATAL (!cartinhanatal @ <msg>)
 */
async function gerarCardCartinhaNatalV46({ de = 'Amigo', para = 'Você', mensagem = 'Feliz Natal!' }) {
  const w = 980, h = 500;
  const linhas = wrapLinesSimple(mensagem, 46, 5);
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="cnBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#290711" /><stop offset="50%" stop-color="#450c1a" /><stop offset="100%" stop-color="#0a251d" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#cnBg)" />
  <rect x="26" y="26" width="${w - 52}" height="${h - 52}" rx="26" fill="#0d070c" fill-opacity="0.62" stroke="#facc15" stroke-width="3" />
  <text x="${w/2}" y="82" text-anchor="middle" fill="#fde047" font-family="${FONT_CLEAN}" font-size="17" font-weight="bold">★ CARTÃO POSTAL DE NATAL  •  VIPERBOT ★</text>
  <text x="68" y="132" fill="#fda4af" font-family="${FONT_CLEAN}" font-size="22" font-weight="bold">Para: <tspan fill="#ffffff">${escRich(limparNickCard(para, 'Você'))}</tspan></text>
  <rect x="64" y="156" width="${w - 128}" height="236" rx="18" fill="#170b14" stroke="#f43f5e" stroke-opacity="0.45" />
  ${linhas.map((l, i) => `<text x="${w/2}" y="${208 + i * 38}" text-anchor="middle" fill="#f8fafc" font-family="${FONT_CLEAN}" font-size="24" font-weight="bold">${escRich(l)}</text>`).join('')}
  <text x="${w - 68}" y="438" text-anchor="end" fill="#48f5c7" font-family="${FONT_CLEAN}" font-size="22" font-weight="bold">Com carinho, ${escRich(limparNickCard(de, 'Amigo'))} ★</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 6. CARD CONTAGEM REGRESSIVA DE NATAL (!statusnatal) & PLACA NA NEVE (!placaneve)
 */
async function gerarCardStatusNatalV46({ dias = 8, horas = 0, minutos = 0, enfeites = 0, pratos = 0 }) {
  const w = 980, h = 480;
  const box = (x, val, lbl, cor) => `
    <rect x="${x}" y="158" width="210" height="148" rx="22" fill="#071e26" stroke="${cor}" stroke-width="3" />
    <text x="${x + 105}" y="242" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="68" font-weight="bold">${String(val).padStart(2, '0')}</text>
    <text x="${x + 105}" y="284" text-anchor="middle" fill="${cor}" font-family="${FONT_CLEAN}" font-size="18" font-weight="bold">${lbl}</text>`;
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="snBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#041520" /><stop offset="55%" stop-color="#0b3126" /><stop offset="100%" stop-color="#2a0a14" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#snBg)" />
  <rect x="20" y="20" width="${w - 40}" height="${h - 40}" rx="28" fill="#030c12" fill-opacity="0.58" stroke="#fde047" stroke-width="3" />
  <text x="${w/2}" y="76" text-anchor="middle" fill="#fde047" font-family="${FONT_CLEAN}" font-size="18" font-weight="bold">★ CONTAGEM REGRESSIVA OFICIAL PARA O NATAL ★</text>
  <text x="${w/2}" y="122" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="34" font-weight="bold">${dias === 0 && horas === 0 ? 'É NATAL!! FELIZ NATAL A TODOS!!' : 'O NATAL ESTÁ CHEGANDO!!'}</text>
  ${box(125, dias, 'DIAS', '#48f5c7')}
  ${box(385, horas, 'HORAS', '#fde047')}
  ${box(645, minutos, 'MINUTOS', '#f43f5e')}
  <rect x="96" y="346" width="${w - 192}" height="74" rx="18" fill="#071d22" stroke="#48f5c7" stroke-opacity="0.45" />
  <text x="${w/2}" y="391" text-anchor="middle" fill="#e2e8f0" font-family="${FONT_CLEAN}" font-size="21" font-weight="bold">Árvore do Grupo: <tspan fill="#48f5c7">${enfeites} enfeites</tspan>  •  Ceia Coletiva: <tspan fill="#fde047">${pratos} pratos</tspan></text>
</svg>`;
  return svgToPng(svg);
}

async function gerarCardPlacaNeveV46({ texto = 'FELIZ NATAL!' }) {
  const w = 960, h = 440;
  const linhas = wrapLinesSimple(texto, 22, 3);
  const fsSz = linhas.length === 1 ? 66 : (linhas.length === 2 ? 54 : 44);
  const y0 = Math.round(235 - ((linhas.length - 1) * (fsSz + 14)) / 2);
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="pnSky" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#071b33" /><stop offset="45%" stop-color="#1e3a5f" /><stop offset="100%" stop-color="#e0f2fe" />
    </linearGradient>
    <linearGradient id="pnSnow" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#f0f9ff" /><stop offset="100%" stop-color="#bae6fd" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#pnSky)" />
  <path d="M 0 130 Q 240 85 480 120 T 960 110 L 960 440 L 0 440 Z" fill="url(#pnSnow)" />
  <circle cx="150" cy="52" r="3" fill="#ffffff" /><circle cx="380" cy="40" r="2.5" fill="#fde047" />
  <circle cx="710" cy="60" r="3.5" fill="#ffffff" /><circle cx="840" cy="46" r="2.5" fill="#48f5c7" />
  ${linhas.map((l, i) => `
    <text x="${w/2 + 3}" y="${y0 + i * (fsSz + 14) + 3}" text-anchor="middle" fill="#93c5fd" font-family="${FONT_CLEAN}" font-size="${fsSz}" font-weight="bold">${escRich(l.toUpperCase())}</text>
    <text x="${w/2}" y="${y0 + i * (fsSz + 14)}" text-anchor="middle" fill="#0c4a6e" font-family="${FONT_CLEAN}" font-size="${fsSz}" font-weight="bold">${escRich(l.toUpperCase())}</text>
  `).join('')}
  <text x="${w/2}" y="410" text-anchor="middle" fill="#0369a1" font-family="${FONT_CLEAN}" font-size="15" font-weight="bold">★ GRAVADO NA NEVE  •  VIPERBOT NATAL ★</text>
</svg>`;
  return svgToPng(svg);
}

module.exports = {
  gerarPrintMinecraftChatV46,
  gerarFalaWhatsAppV46,
  gerarCardShipNatalV46,
  gerarCardArvoreGrupoV46,
  gerarCardCartinhaNatalV46,
  gerarCardStatusNatalV46,
  gerarCardPlacaNeveV46
};
