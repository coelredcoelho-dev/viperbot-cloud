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
  FONT_CLEAN
} = require('./emojiEngine');

// Helper de cantos futurísticos HUD (brackets luminosos)
function hudCorners(w, h, cor) {
  return `
    <path d="M 18 54 L 18 22 Q 18 18 22 18 L 54 18" fill="none" stroke="${cor}" stroke-width="4" stroke-linecap="round" />
    <path d="M ${w - 54} 18 L ${w - 22} 18 Q ${w - 18} 18 ${w - 18} 22 L ${w - 18} 54" fill="none" stroke="${cor}" stroke-width="4" stroke-linecap="round" />
    <path d="M 18 ${h - 54} L 18 ${h - 22} Q 18 ${h - 18} 22 ${h - 18} L 54 ${h - 18}" fill="none" stroke="${cor}" stroke-width="4" stroke-linecap="round" />
    <path d="M ${w - 54} ${h - 18} L ${w - 22} ${h - 18} Q ${w - 18} ${h - 18} ${w - 18} ${h - 22} L ${w - 18} ${h - 54}" fill="none" stroke="${cor}" stroke-width="4" stroke-linecap="round" />`;
}

/**
 * 1. CARD LAST.FM / TOCANDO AGORA (Futurístico Viperion Vinyl HUD — ZERO HEX BOXES!)
 */
async function gerarCardLastFMV36({ usuario = 'usuario', musica = 'Nenhuma música', artista = '—', album = '—', scrobbles = '0', aoVivo = false, capaUrl = null }) {
  await prepararEmojisTexto(usuario, musica, artista, album);
  const w = 960, h = 480;
  const capaUri = await urlToDataUri(capaUrl);
  const corStatus = aoVivo ? '#48f5c7' : '#38bdf8';

  const capaSvg = capaUri
    ? `<image href="${capaUri}" x="54" y="96" width="286" height="286" preserveAspectRatio="xMidYMid slice" clip-path="url(#lfmCap)" />`
    : `<rect x="54" y="96" width="286" height="286" rx="22" fill="#0b2938" /><text x="197" y="268" text-anchor="middle" fill="#48f5c7" font-family="${FONT_CLEAN}" font-size="96">♪</text>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="lfmBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#020b14" /><stop offset="50%" stop-color="#071e30" /><stop offset="100%" stop-color="#130a2e" />
    </linearGradient>
    <linearGradient id="lfmBar" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#48f5c7" /><stop offset="50%" stop-color="#38bdf8" /><stop offset="100%" stop-color="#a855f7" />
    </linearGradient>
    <pattern id="lfmGrid" width="34" height="34" patternUnits="userSpaceOnUse">
      <path d="M 34 0 L 0 0 0 34" fill="none" stroke="#48f5c7" stroke-opacity="0.04" stroke-width="1" />
    </pattern>
    <clipPath id="lfmCap"><rect x="54" y="96" width="286" height="286" rx="22" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#lfmBg)" />
  <rect width="${w}" height="${h}" fill="url(#lfmGrid)" />
  <circle cx="880" cy="70" r="160" fill="#48f5c7" fill-opacity="0.11" />
  <rect x="24" y="24" width="${w - 48}" height="${h - 48}" rx="26" fill="#030b14" fill-opacity="0.65" stroke="url(#lfmBar)" stroke-width="2.5" />
  ${hudCorners(w, h, '#48f5c7')}

  <circle cx="64" cy="58" r="7" fill="${corStatus}" />
  <text x="82" y="64" fill="${corStatus}" font-family="${FONT_CLEAN}" font-size="15" font-weight="bold">${aoVivo ? 'TOCANDO AO VIVO  •  LAST.FM' : 'ÚLTIMA FAIXA  •  LAST.FM'}</text>
  <text x="${w - 54}" y="64" text-anchor="end" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="15" font-weight="bold">@${escRich(usuario.slice(0, 22))}</text>

  ${capaSvg}
  <rect x="54" y="96" width="286" height="286" rx="22" fill="none" stroke="url(#lfmBar)" stroke-width="3.5" />

  ${renderLinhaColoridaSvg({ texto: musica.slice(0, 30), x: 382, y: 154, fontSize: fontSizeRichAuto(musica, 34, 22, 22), fill: '#ffffff', fontWeight: 'bold' }).svg}
  ${renderLinhaColoridaSvg({ texto: `♪ ${artista.slice(0, 30)}`, x: 382, y: 200, fontSize: 24, fill: '#48f5c7', fontWeight: 'bold' }).svg}
  ${renderLinhaColoridaSvg({ texto: `◈ ${album.slice(0, 34)}`, x: 382, y: 238, fontSize: 19, fill: '#94a3b8' }).svg}

  <rect x="382" y="268" width="240" height="44" rx="14" fill="#082032" stroke="#38bdf8" stroke-opacity="0.55" />
  <text x="502" y="296" text-anchor="middle" fill="#e2e8f0" font-family="${FONT_CLEAN}" font-size="18" font-weight="bold">★ ${escRich(String(scrobbles))} Scrobbles</text>

  <rect x="382" y="346" width="516" height="9" rx="4.5" fill="#0d2538" />
  <rect x="382" y="346" width="${aoVivo ? 270 : 516}" height="9" rx="4.5" fill="url(#lfmBar)" />
  <circle cx="${aoVivo ? 652 : 898}" cy="350" r="10" fill="#48f5c7" stroke="#ffffff" stroke-width="2" />

  <text x="${w/2}" y="${h - 36}" text-anchor="middle" fill="#64748b" font-family="${FONT_CLEAN}" font-size="14">VIPERBOT SOUNDWAVE  •  Configure com !configfm &lt;usuario&gt;</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 2. CARD JOGOS DE HOJE / PARTIDAS DE FUTEBOL (Futurístico Viperion Matchday HUD — ZERO HEX BOXES!)
 */
async function gerarCardPartidasFutebolV36({ liga = 'Jogos de Hoje', dataTxt = '', jogos = [] }) {
  const vis = jogos.slice(0, 6);
  await prepararEmojisTexto(liga, ...vis.flatMap(j => [j.casa, j.fora]));
  const w = 980;
  const h = Math.max(360, 178 + Math.max(1, vis.length) * 86 + 44);

  let rows = '';
  if (!vis.length) {
    rows = `<text x="${w/2}" y="260" text-anchor="middle" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="22">Nenhuma partida programada encontrada agora.</text>`;
  } else {
    for (let i = 0; i < vis.length; i++) {
      const j = vis[i];
      const y = 166 + i * 86;
      const aoVivo = /vivo|live|1º|2º|ht/i.test(j.status || '');
      rows += `
        <rect x="44" y="${y}" width="${w - 88}" height="72" rx="16" fill="#071926" stroke="${aoVivo ? '#48f5c7' : '#1e3a52'}" stroke-width="1.8" />
        <text x="72" y="${y + 44}" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="22" font-weight="bold">${escRich(String(j.casa).slice(0, 20))}</text>
        <rect x="${w/2 - 96}" y="${y + 12}" width="192" height="48" rx="12" fill="${aoVivo ? '#064e3b' : '#0f293b'}" stroke="${aoVivo ? '#48f5c7' : '#38bdf8'}" stroke-opacity="0.5" />
        <text x="${w/2}" y="${y + 38}" text-anchor="middle" fill="${aoVivo ? '#48f5c7' : '#ffffff'}" font-family="${FONT_CLEAN}" font-size="21" font-weight="bold">${escRich(j.placarOuHora || 'VS')}</text>
        <text x="${w/2}" y="${y + 54}" text-anchor="middle" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="11" font-weight="bold">${escRich(String(j.status || 'HOJE').slice(0, 18))}</text>
        <text x="${w - 72}" y="${y + 44}" text-anchor="end" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="22" font-weight="bold">${escRich(String(j.fora).slice(0, 20))}</text>`;
    }
  }

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="ftBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#020c14" /><stop offset="50%" stop-color="#072133" /><stop offset="100%" stop-color="#110c2b" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#ftBg)" />
  <rect x="22" y="22" width="${w - 44}" height="${h - 44}" rx="26" fill="#030c14" fill-opacity="0.55" stroke="#48f5c7" stroke-width="2.5" />
  ${hudCorners(w, h, '#48f5c7')}
  <text x="48" y="66" fill="#48f5c7" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">★ VIPERBOT ESPORTES  •  PLACAR AO VIVO</text>
  <text x="${w - 48}" y="66" text-anchor="end" fill="#38bdf8" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">${escRich(dataTxt || new Date().toLocaleDateString('pt-BR'))}</text>
  <text x="48" y="114" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="34" font-weight="bold">${escRich(liga.slice(0, 34))}</text>
  <line x1="48" y1="138" x2="${w - 48}" y2="138" stroke="#48f5c7" stroke-opacity="0.35" stroke-width="2" />
  ${rows}
  <text x="${w/2}" y="${h - 26}" text-anchor="middle" fill="#64748b" font-family="${FONT_CLEAN}" font-size="14">VIPERBOT v38  •  ATUALIZADO EM TEMPO REAL</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 3. CARD STALKER UNIVERSAL FUTURÍSTICO v38 (Free Fire, TikTok, Instagram, YouTube, GitHub, Spotify — ZERO HEX BOXES!)
 */
async function gerarCardStalkerUniversalV36({
  plataforma = 'PERFIL',
  corAcento = '#48f5c7',
  nome = 'Usuário',
  handle = '@user',
  idConta = '',
  bio = '',
  status = 'Perfil Público',
  criadoEm = '',
  avatarUrl = null,
  stats = [],
  detalhes = []
}) {
  await prepararEmojisTexto(plataforma, nome, handle, bio, ...detalhes);
  const w = 1080, h = 630;
  const avUri = await urlToDataUri(avatarUrl);
  const initM = String(nome || 'U').match(/[A-Za-zÀ-ÿ0-9]/);
  const initCh = escRich((initM ? initM[0] : 'U').toUpperCase());

  const avSvg = avUri
    ? `<image href="${avUri}" x="68" y="118" width="212" height="212" preserveAspectRatio="xMidYMid slice" clip-path="url(#stUAv)" />`
    : `<circle cx="174" cy="224" r="106" fill="#0b2938" /><text x="174" y="256" text-anchor="middle" fill="${corAcento}" font-family="${FONT_CLEAN}" font-size="84" font-weight="bold">${initCh}</text>`;

  const boxesSvg = stats.slice(0, 6).map((st, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const bx = 346 + col * 230;
    const by = 104 + row * 94;
    return `
      <rect x="${bx}" y="${by}" width="216" height="80" rx="16" fill="#071826" stroke="${corAcento}" stroke-opacity="0.45" stroke-width="1.8" />
      <text x="${bx + 18}" y="${by + 28}" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="13" font-weight="bold">${escRich(String(st.label).toUpperCase().slice(0, 16))}</text>
      <text x="${bx + 18}" y="${by + 62}" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="25" font-weight="bold">${escRich(String(st.valor).slice(0, 14))}</text>`;
  }).join('');

  const detSvg = detalhes.slice(0, 4).map((ln, i) =>
    renderLinhaColoridaSvg({ texto: `▸ ${String(ln).slice(0, 68)}`, x: 364, y: 446 + i * 32, fontSize: 17, fill: '#e2e8f0' }).svg
  ).join('');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="stUBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#020b14" /><stop offset="55%" stop-color="#082032" /><stop offset="100%" stop-color="#150b2e" />
    </linearGradient>
    <pattern id="stUGrid" width="36" height="36" patternUnits="userSpaceOnUse">
      <path d="M 36 0 L 0 0 0 36" fill="none" stroke="${corAcento}" stroke-opacity="0.04" stroke-width="1" />
    </pattern>
    <clipPath id="stUAv"><circle cx="174" cy="224" r="106" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#stUBg)" />
  <rect width="${w}" height="${h}" fill="url(#stUGrid)" />
  <circle cx="980" cy="80" r="170" fill="${corAcento}" fill-opacity="0.11" />
  <rect x="22" y="22" width="${w - 44}" height="${h - 44}" rx="26" fill="#030b14" fill-opacity="0.62" stroke="${corAcento}" stroke-width="2.5" />
  ${hudCorners(w, h, corAcento)}

  <!-- Left Identity Column -->
  <rect x="44" y="44" width="268" height="${h - 88}" rx="22" fill="#061724" stroke="${corAcento}" stroke-opacity="0.4" stroke-width="1.8" />
  <rect x="66" y="62" width="224" height="34" rx="17" fill="${corAcento}" />
  <text x="178" y="85" text-anchor="middle" fill="#04111a" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">★ ${escRich(plataforma.toUpperCase())}</text>

  <circle cx="174" cy="224" r="115" fill="none" stroke="${corAcento}" stroke-opacity="0.3" stroke-width="2" stroke-dasharray="10 6" />
  ${avSvg}
  <circle cx="174" cy="224" r="108" fill="none" stroke="${corAcento}" stroke-width="4.5" />

  ${renderLinhaColoridaSvg({ texto: nome.slice(0, 18), x: 178, y: 376, fontSize: fontSizeRichAuto(nome, 26, 14, 18), fill: '#ffffff', fontWeight: 'bold', anchor: 'middle' }).svg}
  <text x="178" y="406" text-anchor="middle" fill="${corAcento}" font-family="${FONT_CLEAN}" font-size="18" font-weight="bold">${escRich(handle.slice(0, 22))}</text>

  <rect x="62" y="434" width="232" height="122" rx="16" fill="#030c14" stroke="#ffffff" stroke-opacity="0.12" />
  <text x="178" y="466" text-anchor="middle" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="14">STATUS: <tspan fill="#48f5c7" font-weight="bold">${escRich(status.slice(0, 16))}</tspan></text>
  ${idConta ? `<text x="178" y="496" text-anchor="middle" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="14">ID: <tspan fill="#ffffff" font-weight="bold">${escRich(String(idConta).slice(0, 16))}</tspan></text>` : ''}
  ${criadoEm ? `<text x="178" y="526" text-anchor="middle" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="14">DESDE: <tspan fill="#38bdf8" font-weight="bold">${escRich(criadoEm.slice(0, 18))}</tspan></text>` : ''}

  <!-- Right Stats & Details (Clean geometric symbols, ZERO emoji hex boxes!) -->
  <text x="346" y="78" fill="${corAcento}" font-family="${FONT_CLEAN}" font-size="17" font-weight="bold">◈ VIPERBOT STALKER PRO  •  ${escRich(plataforma.toUpperCase())}</text>
  ${boxesSvg}

  <rect x="346" y="302" width="676" height="86" rx="16" fill="#071826" stroke="#ffffff" stroke-opacity="0.14" />
  <text x="364" y="330" fill="${corAcento}" font-family="${FONT_CLEAN}" font-size="14" font-weight="bold">✦ BIO / DESCRIÇÃO</text>
  ${renderLinhaColoridaSvg({ texto: (bio || 'Sem bio pública exibida neste perfil.').slice(0, 64), x: 364, y: 364, fontSize: 18, fill: '#e2e8f0' }).svg}

  <rect x="346" y="404" width="676" height="178" rx="16" fill="#071826" stroke="${corAcento}" stroke-opacity="0.35" />
  ${detSvg || `<text x="364" y="456" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="17">Dados públicos carregados via ViperBot v38!</text>`}
</svg>`;
  return svgToPng(svg);
}

/**
 * 3B. CARD EXCLUSIVO MINECRAFT v38 (BONECO 3D DA SKIN DO LADO DA FOTO DA CABEÇA + HUD FUTURÍSTICO!)
 */
async function gerarCardMinecraftV38({ nome = 'Player', uuid = '', edicao = 'Java Edition', headUrl = null, bodyUrl = null, skinUrl = '' }) {
  await prepararEmojisTexto(nome, edicao);
  const w = 1100, h = 640;
  const [headUri, bodyUri] = await Promise.all([urlToDataUri(headUrl), urlToDataUri(bodyUrl)]);

  const headSvg = headUri
    ? `<image href="${headUri}" x="76" y="130" width="184" height="184" preserveAspectRatio="xMidYMid slice" clip-path="url(#mcHead)" />`
    : `<circle cx="168" cy="222" r="92" fill="#064e3b" /><text x="168" y="254" text-anchor="middle" fill="#4ade80" font-family="${FONT_CLEAN}" font-size="72" font-weight="bold">M</text>`;

  const bodySvg = bodyUri
    ? `<image href="${bodyUri}" x="336" y="96" width="248" height="456" preserveAspectRatio="xMidYMid meet" />`
    : `<rect x="380" y="160" width="160" height="320" rx="22" fill="#064e3b" /><text x="460" y="330" text-anchor="middle" fill="#4ade80" font-family="${FONT_CLEAN}" font-size="22" font-weight="bold">SKIN 3D</text>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="mcBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#02120b" /><stop offset="50%" stop-color="#06291b" /><stop offset="100%" stop-color="#081a2c" />
    </linearGradient>
    <linearGradient id="mcBar" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#4ade80" /><stop offset="50%" stop-color="#48f5c7" /><stop offset="100%" stop-color="#38bdf8" />
    </linearGradient>
    <pattern id="mcGrid" width="34" height="34" patternUnits="userSpaceOnUse">
      <path d="M 34 0 L 0 0 0 34" fill="none" stroke="#4ade80" stroke-opacity="0.05" stroke-width="1" />
    </pattern>
    <clipPath id="mcHead"><circle cx="168" cy="222" r="92" /></clipPath>
  </defs>

  <rect width="${w}" height="${h}" fill="url(#mcBg)" />
  <rect width="${w}" height="${h}" fill="url(#mcGrid)" />
  <circle cx="460" cy="340" r="210" fill="#4ade80" fill-opacity="0.10" />
  <rect x="22" y="22" width="${w - 44}" height="${h - 44}" rx="26" fill="#030f0a" fill-opacity="0.62" stroke="url(#mcBar)" stroke-width="2.5" />
  ${hudCorners(w, h, '#4ade80')}

  <!-- COLUNA 1: FOTO DA CABEÇA + IDENTIDADE -->
  <rect x="44" y="48" width="248" height="544" rx="22" fill="#051c13" stroke="#4ade80" stroke-opacity="0.4" stroke-width="1.8" />
  <rect x="68" y="68" width="200" height="34" rx="17" fill="url(#mcBar)" />
  <text x="168" y="91" text-anchor="middle" fill="#03120b" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">★ MINECRAFT PRO</text>

  <circle cx="168" cy="222" r="100" fill="none" stroke="#4ade80" stroke-opacity="0.32" stroke-width="2" stroke-dasharray="10 6" />
  ${headSvg}
  <circle cx="168" cy="222" r="93" fill="none" stroke="#4ade80" stroke-width="4.5" />

  <text x="168" y="362" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="${fontSizeRichAuto(nome, 26, 14, 18)}" font-weight="bold">${escRich(nome.slice(0, 18))}</text>
  <text x="168" y="390" text-anchor="middle" fill="#4ade80" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">${escRich(edicao)}</text>

  <rect x="62" y="420" width="212" height="146" rx="16" fill="#03110c" stroke="#4ade80" stroke-opacity="0.25" />
  <text x="168" y="452" text-anchor="middle" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="13" font-weight="bold">STATUS DA CONTA</text>
  <text x="168" y="480" text-anchor="middle" fill="#4ade80" font-family="${FONT_CLEAN}" font-size="19" font-weight="bold">ORIGINAL ✓</text>
  <line x1="82" y1="498" x2="254" y2="498" stroke="#ffffff" stroke-opacity="0.1" />
  <text x="168" y="524" text-anchor="middle" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="12" font-weight="bold">RENDER 3D</text>
  <text x="168" y="548" text-anchor="middle" fill="#38bdf8" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">SKIN COMPLETA</text>

  <!-- COLUNA 2: BONECO 3D DA SKIN EM PÉ (DO LADO DA CABEÇA!) -->
  <rect x="310" y="48" width="300" height="544" rx="22" fill="#051c13" stroke="#48f5c7" stroke-opacity="0.5" stroke-width="2" />
  <text x="460" y="80" text-anchor="middle" fill="#48f5c7" font-family="${FONT_CLEAN}" font-size="15" font-weight="bold">◈ VISUAL 3D DA SKIN</text>
  <ellipse cx="460" cy="542" rx="92" ry="18" fill="#4ade80" fill-opacity="0.22" />
  ${bodySvg}

  <!-- COLUNA 3: FICHA TÉCNICA & LINKS -->
  <text x="634" y="80" fill="#4ade80" font-family="${FONT_CLEAN}" font-size="17" font-weight="bold">◈ VIPERBOT STALKER  •  MINECRAFT</text>

  <rect x="634" y="102" width="204" height="84" rx="16" fill="#051c13" stroke="#4ade80" stroke-opacity="0.45" />
  <text x="652" y="132" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="13" font-weight="bold">EDIÇÃO</text>
  <text x="652" y="168" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="24" font-weight="bold">Java / PC</text>

  <rect x="852" y="102" width="204" height="84" rx="16" fill="#051c13" stroke="#38bdf8" stroke-opacity="0.45" />
  <text x="870" y="132" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="13" font-weight="bold">PERFIL</text>
  <text x="870" y="168" fill="#48f5c7" font-family="${FONT_CLEAN}" font-size="24" font-weight="bold">Verificado ✓</text>

  <rect x="634" y="206" width="422" height="118" rx="16" fill="#051c13" stroke="#ffffff" stroke-opacity="0.14" />
  <text x="654" y="238" fill="#4ade80" font-family="${FONT_CLEAN}" font-size="14" font-weight="bold">✦ UUID OFICIAL MOJANG</text>
  <text x="654" y="274" fill="#e2e8f0" font-family="${FONT_CLEAN}" font-size="17" font-weight="bold">${escRich(uuid.slice(0, 36))}</text>
  <text x="654" y="304" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="14">Conta consultada diretamente na API oficial da Mojang</text>

  <rect x="634" y="344" width="422" height="248" rx="18" fill="#051c13" stroke="#4ade80" stroke-opacity="0.38" />
  <text x="654" y="380" fill="#48f5c7" font-family="${FONT_CLEAN}" font-size="15" font-weight="bold">✦ DETALHES &amp; LINKS DA SKIN</text>
  <text x="654" y="420" fill="#e2e8f0" font-family="${FONT_CLEAN}" font-size="17">▸ Nick: <tspan fill="#ffffff" font-weight="bold">${escRich(nome)}</tspan></text>
  <text x="654" y="456" fill="#e2e8f0" font-family="${FONT_CLEAN}" font-size="17">▸ Cabeça + Corpo 3D carregados ao vivo</text>
  <text x="654" y="492" fill="#e2e8f0" font-family="${FONT_CLEAN}" font-size="16">▸ NameMC: namemc.com/profile/${escRich(nome.slice(0, 18))}</text>
  <rect x="654" y="520" width="382" height="46" rx="12" fill="url(#mcBar)" />
  <text x="845" y="549" text-anchor="middle" fill="#03120b" font-family="${FONT_CLEAN}" font-size="17" font-weight="bold">VIPERBOT v38  •  MINECRAFT SKIN HUD</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 4. CARD POKÉDEX NACIONAL VIPERION (ZERO HEX BOXES!)
 */
async function gerarCardPokedexNacionalV36({ nome = 'Treinador', avatarUrl = null, pokemons = [], vistosCount = 0, totalDex = 58, pokecoins = 0 }) {
  await prepararEmojisTexto(nome);
  const w = 1040, h = 580;
  const avUri = await urlToDataUri(avatarUrl);
  const pct = Math.min(100, Math.round((vistosCount / Math.max(1, totalDex)) * 100));
  const best = pokemons.length ? [...pokemons].sort((a, b) => (b.poder || 0) - (a.poder || 0))[0] : null;
  const bestSpriteUrl = best
    ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${best.shiny ? 'shiny/' : ''}${best.dexId || 25}.png`
    : 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/25.png';
  const bestUri = await urlToDataUri(bestSpriteUrl);

  const countRar = (r) => pokemons.filter(p => p.raridade === r).length;
  const shinies = pokemons.filter(p => p.shiny).length;

  const avSvg = avUri
    ? `<image href="${avUri}" x="56" y="102" width="76" height="76" preserveAspectRatio="xMidYMid slice" clip-path="url(#pxAv)" />`
    : `<circle cx="94" cy="140" r="38" fill="#0b2938" /><text x="94" y="152" text-anchor="middle" fill="#48f5c7" font-family="${FONT_CLEAN}" font-size="34" font-weight="bold">${escRich((nome[0] || 'T').toUpperCase())}</text>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="pxBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#020c14" /><stop offset="55%" stop-color="#082436" /><stop offset="100%" stop-color="#170b30" />
    </linearGradient>
    <linearGradient id="pxBar" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#48f5c7" /><stop offset="100%" stop-color="#38bdf8" />
    </linearGradient>
    <clipPath id="pxAv"><circle cx="94" cy="140" r="38" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#pxBg)" />
  <rect x="20" y="20" width="${w - 40}" height="${h - 40}" rx="26" fill="#040d15" fill-opacity="0.65" stroke="#48f5c7" stroke-width="2.5" />
  ${hudCorners(w, h, '#48f5c7')}

  <rect x="22" y="22" width="${w - 44}" height="62" rx="22" fill="#082838" />
  <circle cx="58" cy="53" r="16" fill="#38bdf8" stroke="#ffffff" stroke-width="3" />
  <text x="90" y="61" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="25" font-weight="bold">POKÉDEX VIPERION  •  CATÁLOGO NACIONAL</text>
  <text x="${w - 48}" y="61" text-anchor="end" fill="#48f5c7" font-family="${FONT_CLEAN}" font-size="18" font-weight="bold">${pokecoins} PokéCoins</text>

  ${avSvg}
  <circle cx="94" cy="140" r="39" fill="none" stroke="#48f5c7" stroke-width="3" />
  ${renderLinhaColoridaSvg({ texto: nome.slice(0, 22), x: 150, y: 136, fontSize: 24, fill: '#ffffff', fontWeight: 'bold' }).svg}
  <text x="150" y="164" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="16">Treinador Oficial • ${pokemons.length} na mochila</text>

  <text x="56" y="218" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="15" font-weight="bold">PROGRESSO DA POKÉDEX</text>
  <text x="56" y="254" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="30" font-weight="bold">${vistosCount} <tspan fill="#64748b" font-size="22">/ ${totalDex}</tspan></text>
  <text x="564" y="254" text-anchor="end" fill="#48f5c7" font-family="${FONT_CLEAN}" font-size="28" font-weight="bold">${pct}%</text>
  <rect x="56" y="268" width="508" height="14" rx="7" fill="#0d2230" />
  <rect x="56" y="268" width="${Math.max(14, Math.round(508 * pct / 100))}" height="14" rx="7" fill="url(#pxBar)" />

  <rect x="56" y="302" width="118" height="74" rx="14" fill="#071926" stroke="#48f5c7" stroke-opacity="0.35" />
  <text x="115" y="328" text-anchor="middle" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="12" font-weight="bold">CAPTURADOS</text>
  <text x="115" y="362" text-anchor="middle" fill="#48f5c7" font-family="${FONT_CLEAN}" font-size="26" font-weight="bold">${pokemons.length}</text>

  <rect x="186" y="302" width="118" height="74" rx="14" fill="#071926" stroke="#facc15" stroke-opacity="0.35" />
  <text x="245" y="328" text-anchor="middle" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="12" font-weight="bold">SHINIES</text>
  <text x="245" y="362" text-anchor="middle" fill="#fde047" font-family="${FONT_CLEAN}" font-size="26" font-weight="bold">${shinies}</text>

  <rect x="316" y="302" width="118" height="74" rx="14" fill="#071926" stroke="#c084fc" stroke-opacity="0.35" />
  <text x="375" y="328" text-anchor="middle" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="12" font-weight="bold">LEND./MÍT.</text>
  <text x="375" y="362" text-anchor="middle" fill="#c084fc" font-family="${FONT_CLEAN}" font-size="26" font-weight="bold">${countRar('Lendário') + countRar('Mítico') + countRar('Ultra Beast')}</text>

  <rect x="446" y="302" width="118" height="74" rx="14" fill="#071926" stroke="#38bdf8" stroke-opacity="0.35" />
  <text x="505" y="328" text-anchor="middle" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="12" font-weight="bold">ÉPICOS</text>
  <text x="505" y="362" text-anchor="middle" fill="#38bdf8" font-family="${FONT_CLEAN}" font-size="26" font-weight="bold">${countRar('Épico')}</text>

  <rect x="56" y="394" width="508" height="134" rx="16" fill="#071926" stroke="#ffffff" stroke-opacity="0.1" />
  <text x="76" y="424" fill="#48f5c7" font-family="${FONT_CLEAN}" font-size="15" font-weight="bold">◈ DOMÍNIO POR RARIDADE</text>
  <text x="76" y="458" fill="#cbd5e1" font-family="${FONT_CLEAN}" font-size="17">Comum: <tspan fill="#fff" font-weight="bold">${countRar('Comum')}</tspan>  •  Incomum: <tspan fill="#fff" font-weight="bold">${countRar('Incomum')}</tspan>  •  Raro: <tspan fill="#fff" font-weight="bold">${countRar('Raro')}</tspan></text>
  <text x="76" y="494" fill="#cbd5e1" font-family="${FONT_CLEAN}" font-size="17">Épico: <tspan fill="#fff" font-weight="bold">${countRar('Épico')}</tspan>  •  Lendário: <tspan fill="#fff" font-weight="bold">${countRar('Lendário')}</tspan>  •  Mítico: <tspan fill="#fff" font-weight="bold">${countRar('Mítico')}</tspan></text>

  <rect x="596" y="102" width="400" height="426" rx="22" fill="#071926" stroke="#48f5c7" stroke-width="2.5" />
  <rect x="650" y="116" width="292" height="32" rx="16" fill="#48f5c7" />
  <text x="796" y="138" text-anchor="middle" fill="#04111a" font-family="${FONT_CLEAN}" font-size="14" font-weight="bold">★ MELHOR POKÉMON DO TREINADOR ★</text>

  ${bestUri ? `<image href="${bestUri}" x="686" y="156" width="220" height="220" preserveAspectRatio="xMidYMid meet" />` : ''}
  <text x="796" y="408" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="30" font-weight="bold">${escRich((best?.nome || 'PIKACHU').toUpperCase())}${best?.shiny ? ' ★' : ''}</text>
  <text x="796" y="438" text-anchor="middle" fill="#38bdf8" font-family="${FONT_CLEAN}" font-size="17" font-weight="bold">${escRich(best ? `${best.raridade} • ${best.tipo}` : 'Capture com !procurarpokemon')}</text>

  <rect x="626" y="456" width="340" height="52" rx="14" fill="#040d15" stroke="#48f5c7" stroke-opacity="0.4" />
  <text x="796" y="489" text-anchor="middle" fill="#fde047" font-family="${FONT_CLEAN}" font-size="20" font-weight="bold">LVL ${best?.nivel || 1}  •  PODER: ${best?.poder || 0}  •  IV ${best?.iv || 15}/31</text>
</svg>`;
  return svgToPng(svg);
}

module.exports = {
  gerarCardLastFMV36,
  gerarCardPartidasFutebolV36,
  gerarCardStalkerUniversalV36,
  gerarCardMinecraftV38,
  gerarCardPokedexNacionalV36
};
