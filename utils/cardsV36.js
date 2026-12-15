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

/**
 * 1. CARD LAST.FM / TOCANDO AGORA (Original Viperion Vinyl Edition!)
 */
async function gerarCardLastFMV36({ usuario = 'usuario', musica = 'Nenhuma música', artista = '—', album = '—', scrobbles = '0', aoVivo = false, capaUrl = null }) {
  await prepararEmojisTexto(usuario, musica, artista, album);
  const w = 920, h = 500;
  const capaUri = await urlToDataUri(capaUrl);
  const corStatus = aoVivo ? '#48f5c7' : '#38bdf8';

  const capaSvg = capaUri
    ? `<image href="${capaUri}" x="56" y="100" width="286" height="286" preserveAspectRatio="xMidYMid slice" clip-path="url(#lfmCap)" />`
    : `<rect x="56" y="100" width="286" height="286" rx="22" fill="#0b2938" /><text x="199" y="274" text-anchor="middle" fill="#48f5c7" font-family="${FONT_CLEAN}" font-size="96">♪</text>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="lfmBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#031119" /><stop offset="55%" stop-color="#082436" /><stop offset="100%" stop-color="#130f2c" />
    </linearGradient>
    <linearGradient id="lfmBar" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#48f5c7" /><stop offset="100%" stop-color="#38bdf8" />
    </linearGradient>
    <clipPath id="lfmCap"><rect x="56" y="100" width="286" height="286" rx="22" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#lfmBg)" />
  <rect x="18" y="18" width="${w - 36}" height="${h - 36}" rx="28" fill="#030b12" fill-opacity="0.6" stroke="#48f5c7" stroke-width="3" />

  <circle cx="62" cy="58" r="7" fill="${corStatus}" />
  <text x="80" y="64" fill="${corStatus}" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">${aoVivo ? 'TOCANDO AO VIVO • LAST.FM' : 'ÚLTIMA FAIXA • LAST.FM'}</text>
  <text x="${w - 56}" y="64" text-anchor="end" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">@${escRich(usuario.slice(0, 22))}</text>

  ${capaSvg}
  <rect x="56" y="100" width="286" height="286" rx="22" fill="none" stroke="#48f5c7" stroke-width="3" />

  ${renderLinhaColoridaSvg({ texto: musica.slice(0, 30), x: 380, y: 158, fontSize: fontSizeRichAuto(musica, 34, 22, 22), fill: '#ffffff', fontWeight: 'bold' }).svg}
  ${renderLinhaColoridaSvg({ texto: `🎸 ${artista.slice(0, 30)}`, x: 380, y: 204, fontSize: 24, fill: '#48f5c7', fontWeight: 'bold' }).svg}
  ${renderLinhaColoridaSvg({ texto: `💿 ${album.slice(0, 34)}`, x: 380, y: 244, fontSize: 20, fill: '#94a3b8' }).svg}

  <rect x="380" y="274" width="220" height="44" rx="14" fill="#0c2638" stroke="#38bdf8" stroke-opacity="0.5" />
  <text x="490" y="302" text-anchor="middle" fill="#e2e8f0" font-family="${FONT_CLEAN}" font-size="18" font-weight="bold">🎧 ${escRich(String(scrobbles))} Scrobbles</text>

  <!-- Playback bar -->
  <rect x="380" y="352" width="484" height="8" rx="4" fill="#0f293b" />
  <rect x="380" y="352" width="${aoVivo ? 250 : 484}" height="8" rx="4" fill="url(#lfmBar)" />
  <circle cx="${aoVivo ? 630 : 864}" cy="356" r="10" fill="#48f5c7" />

  <text x="${w/2}" y="${h - 36}" text-anchor="middle" fill="#64748b" font-family="${FONT_CLEAN}" font-size="15">VIPERBOT MUSIC  •  Configure sua conta com !configfm &lt;usuario&gt;</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 2. CARD JOGOS DE HOJE / PARTIDAS DE FUTEBOL (Original Viperion Matchday HUD!)
 */
async function gerarCardPartidasFutebolV36({ liga = 'Jogos de Hoje', dataTxt = '', jogos = [] }) {
  const vis = jogos.slice(0, 6);
  await prepararEmojisTexto(liga, ...vis.flatMap(j => [j.casa, j.fora]));
  const w = 960;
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
      <stop offset="0%" stop-color="#030f18" /><stop offset="50%" stop-color="#072133" /><stop offset="100%" stop-color="#0e122b" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#ftBg)" />
  <rect x="16" y="16" width="${w - 32}" height="${h - 32}" rx="26" fill="none" stroke="#48f5c7" stroke-width="3.5" />
  <text x="48" y="66" fill="#48f5c7" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">⚽ VIPERBOT ESPORTES  •  PLACAR AO VIVO</text>
  <text x="${w - 48}" y="66" text-anchor="end" fill="#38bdf8" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">${escRich(dataTxt || new Date().toLocaleDateString('pt-BR'))}</text>
  <text x="48" y="114" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="34" font-weight="bold">${escRich(liga.slice(0, 34))}</text>
  <line x1="48" y1="138" x2="${w - 48}" y2="138" stroke="#48f5c7" stroke-opacity="0.35" stroke-width="2" />
  ${rows}
  <text x="${w/2}" y="${h - 24}" text-anchor="middle" fill="#64748b" font-family="${FONT_CLEAN}" font-size="14">VIPERBOT v36  •  Atualizado em tempo real</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 3. CARD STALKER UNIVERSAL VIPERION (Free Fire, TikTok, Instagram, YouTube, GitHub, Minecraft, Spotify!)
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
  stats = [],      // [{ label, valor }] até 6
  detalhes = []    // string[] até 4
}) {
  await prepararEmojisTexto(plataforma, nome, handle, bio, ...detalhes);
  const w = 1040, h = 620;
  const avUri = await urlToDataUri(avatarUrl);

  const avSvg = avUri
    ? `<image href="${avUri}" x="66" y="116" width="212" height="212" preserveAspectRatio="xMidYMid slice" clip-path="url(#stUAv)" />`
    : `<circle cx="172" cy="222" r="106" fill="#0b2938" /><text x="172" y="254" text-anchor="middle" fill="${corAcento}" font-family="${FONT_CLEAN}" font-size="84" font-weight="bold">${escRich((nome[0] || 'U').toUpperCase())}</text>`;

  const boxesSvg = stats.slice(0, 6).map((st, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const bx = 342 + col * 218;
    const by = 104 + row * 94;
    return `
      <rect x="${bx}" y="${by}" width="204" height="80" rx="16" fill="#071824" stroke="${corAcento}" stroke-opacity="0.4" stroke-width="1.8" />
      <text x="${bx + 16}" y="${by + 28}" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="13" font-weight="bold">${escRich(String(st.label).toUpperCase().slice(0, 16))}</text>
      <text x="${bx + 16}" y="${by + 62}" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="25" font-weight="bold">${escRich(String(st.valor).slice(0, 14))}</text>`;
  }).join('');

  const detSvg = detalhes.slice(0, 4).map((ln, i) =>
    renderLinhaColoridaSvg({ texto: `▸ ${String(ln).slice(0, 64)}`, x: 360, y: 446 + i * 32, fontSize: 17, fill: '#e2e8f0' }).svg
  ).join('');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="stUBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#030f18" /><stop offset="55%" stop-color="#082032" /><stop offset="100%" stop-color="#130c29" />
    </linearGradient>
    <clipPath id="stUAv"><circle cx="172" cy="222" r="106" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#stUBg)" />
  <rect x="18" y="18" width="${w - 36}" height="${h - 36}" rx="28" fill="#030b12" fill-opacity="0.58" stroke="${corAcento}" stroke-width="3.5" />

  <!-- Left Identity Column -->
  <rect x="42" y="42" width="266" height="${h - 84}" rx="22" fill="#071824" stroke="${corAcento}" stroke-opacity="0.35" stroke-width="1.8" />
  <rect x="64" y="60" width="222" height="34" rx="17" fill="${corAcento}" />
  <text x="175" y="83" text-anchor="middle" fill="#04111a" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">★ ${escRich(plataforma.toUpperCase())}</text>

  ${avSvg}
  <circle cx="172" cy="222" r="108" fill="none" stroke="${corAcento}" stroke-width="5" />

  ${renderLinhaColoridaSvg({ texto: nome.slice(0, 18), x: 175, y: 374, fontSize: fontSizeRichAuto(nome, 26, 14, 18), fill: '#ffffff', fontWeight: 'bold', anchor: 'middle' }).svg}
  <text x="175" y="404" text-anchor="middle" fill="${corAcento}" font-family="${FONT_CLEAN}" font-size="18" font-weight="bold">${escRich(handle.slice(0, 22))}</text>

  <rect x="60" y="432" width="230" height="118" rx="16" fill="#040d14" stroke="#ffffff" stroke-opacity="0.1" />
  <text x="175" y="464" text-anchor="middle" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="14">STATUS: <tspan fill="#48f5c7" font-weight="bold">${escRich(status.slice(0, 16))}</tspan></text>
  ${idConta ? `<text x="175" y="494" text-anchor="middle" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="14">ID: <tspan fill="#ffffff" font-weight="bold">${escRich(String(idConta).slice(0, 16))}</tspan></text>` : ''}
  ${criadoEm ? `<text x="175" y="524" text-anchor="middle" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="14">DESDE: <tspan fill="#38bdf8" font-weight="bold">${escRich(criadoEm.slice(0, 18))}</tspan></text>` : ''}

  <!-- Right Stats & Details -->
  <text x="342" y="76" fill="${corAcento}" font-family="${FONT_CLEAN}" font-size="18" font-weight="bold">🔎 VIPERBOT STALKER PRO  •  ${escRich(plataforma.toUpperCase())}</text>
  ${boxesSvg}

  <rect x="342" y="302" width="644" height="86" rx="16" fill="#071824" stroke="#ffffff" stroke-opacity="0.12" />
  <text x="360" y="330" fill="${corAcento}" font-family="${FONT_CLEAN}" font-size="14" font-weight="bold">📝 BIO / DESCRIÇÃO</text>
  ${renderLinhaColoridaSvg({ texto: (bio || 'Sem bio pública exibida neste perfil.').slice(0, 62), x: 360, y: 364, fontSize: 18, fill: '#e2e8f0' }).svg}

  <rect x="342" y="404" width="644" height="174" rx="16" fill="#071824" stroke="${corAcento}" stroke-opacity="0.3" />
  ${detSvg || `<text x="360" y="454" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="17">Dados públicos carregados com sucesso via ViperBot v36!</text>`}
</svg>`;
  return svgToPng(svg);
}

/**
 * 4. CARD POKÉDEX NACIONAL VIPERION (Inspirado no layout rico de Pokédex, 100% redesenhado na paleta Viperion!)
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
      <stop offset="0%" stop-color="#031119" /><stop offset="55%" stop-color="#082436" /><stop offset="100%" stop-color="#170b30" />
    </linearGradient>
    <linearGradient id="pxBar" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#48f5c7" /><stop offset="100%" stop-color="#38bdf8" />
    </linearGradient>
    <clipPath id="pxAv"><circle cx="94" cy="140" r="38" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#pxBg)" />
  <rect x="16" y="16" width="${w - 32}" height="${h - 32}" rx="26" fill="#040d15" fill-opacity="0.6" stroke="#48f5c7" stroke-width="3.5" />

  <!-- Top Bar -->
  <rect x="18" y="18" width="${w - 36}" height="64" rx="22" fill="#082838" />
  <circle cx="58" cy="50" r="18" fill="#38bdf8" stroke="#ffffff" stroke-width="3" />
  <text x="92" y="58" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="26" font-weight="bold">POKÉDEX VIPERION · CATÁLOGO NACIONAL</text>
  <text x="${w - 48}" y="58" text-anchor="end" fill="#48f5c7" font-family="${FONT_CLEAN}" font-size="18" font-weight="bold">🪙 ${pokecoins} Coins</text>

  <!-- Left Trainer & Progress Panel -->
  ${avSvg}
  <circle cx="94" cy="140" r="39" fill="none" stroke="#48f5c7" stroke-width="3" />
  ${renderLinhaColoridaSvg({ texto: nome.slice(0, 22), x: 150, y: 136, fontSize: 24, fill: '#ffffff', fontWeight: 'bold' }).svg}
  <text x="150" y="164" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="16">Treinador Oficial • ${pokemons.length} na mochila</text>

  <text x="56" y="218" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="15" font-weight="bold">PROGRESSO DA POKÉDEX</text>
  <text x="56" y="254" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="30" font-weight="bold">${vistosCount} <tspan fill="#64748b" font-size="22">/ ${totalDex}</tspan></text>
  <text x="564" y="254" text-anchor="end" fill="#48f5c7" font-family="${FONT_CLEAN}" font-size="28" font-weight="bold">${pct}%</text>
  <rect x="56" y="268" width="508" height="14" rx="7" fill="#0d2230" />
  <rect x="56" y="268" width="${Math.max(14, Math.round(508 * pct / 100))}" height="14" rx="7" fill="url(#pxBar)" />

  <!-- 4 Mini Stats -->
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

  <!-- Rarity Breakdown -->
  <rect x="56" y="394" width="508" height="134" rx="16" fill="#071926" stroke="#ffffff" stroke-opacity="0.1" />
  <text x="76" y="424" fill="#48f5c7" font-family="${FONT_CLEAN}" font-size="15" font-weight="bold">DOMÍNIO POR RARIDADE</text>
  <text x="76" y="458" fill="#cbd5e1" font-family="${FONT_CLEAN}" font-size="17">⚪ Comum: <tspan fill="#fff" font-weight="bold">${countRar('Comum')}</tspan>    🔵 Incomum: <tspan fill="#fff" font-weight="bold">${countRar('Incomum')}</tspan>    🟢 Raro: <tspan fill="#fff" font-weight="bold">${countRar('Raro')}</tspan></text>
  <text x="76" y="494" fill="#cbd5e1" font-family="${FONT_CLEAN}" font-size="17">🟣 Épico: <tspan fill="#fff" font-weight="bold">${countRar('Épico')}</tspan>    🟡 Lendário: <tspan fill="#fff" font-weight="bold">${countRar('Lendário')}</tspan>    🔴 Mítico: <tspan fill="#fff" font-weight="bold">${countRar('Mítico')}</tspan></text>

  <!-- Right Best Pokémon Showcase -->
  <rect x="596" y="102" width="400" height="426" rx="22" fill="#071926" stroke="#48f5c7" stroke-width="2.5" />
  <rect x="650" y="116" width="292" height="32" rx="16" fill="#48f5c7" />
  <text x="796" y="138" text-anchor="middle" fill="#04111a" font-family="${FONT_CLEAN}" font-size="14" font-weight="bold">★ MELHOR POKÉMON DO TREINADOR ★</text>

  ${bestUri ? `<image href="${bestUri}" x="686" y="156" width="220" height="220" preserveAspectRatio="xMidYMid meet" />` : ''}
  <text x="796" y="408" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="30" font-weight="bold">${escRich((best?.nome || 'PIKACHU').toUpperCase())}${best?.shiny ? ' ✨' : ''}</text>
  <text x="796" y="438" text-anchor="middle" fill="#38bdf8" font-family="${FONT_CLEAN}" font-size="17" font-weight="bold">${escRich(best ? `${best.raridade} • ${best.tipo}` : 'Capture com !procurarpokemon')}</text>

  <rect x="626" y="456" width="340" height="52" rx="14" fill="#040d15" stroke="#48f5c7" stroke-opacity="0.4" />
  <text x="796" y="489" text-anchor="middle" fill="#fde047" font-family="${FONT_CLEAN}" font-size="20" font-weight="bold">LVL ${best?.nivel || 1}  •  ⚡ PODER: ${best?.poder || 0}  •  IV ${best?.iv || 15}/31</text>
</svg>`;
  return svgToPng(svg);
}

module.exports = {
  gerarCardLastFMV36,
  gerarCardPartidasFutebolV36,
  gerarCardStalkerUniversalV36,
  gerarCardPokedexNacionalV36
};
