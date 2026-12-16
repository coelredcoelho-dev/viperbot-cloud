const fs = require('fs');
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
 * 1. CARD ANAGRAMA DESAFIO (Fiel ao print 210830.jpg: Dark neon grid, blocos roxo/ciano com letras, dica & recompensa!)
 */
async function gerarCardAnagramaDesafioV32({ embaralhada = 'COUS', dica = 'BEBIDA', recompensa = 1000, pontos = 10 }) {
  await prepararEmojisTexto(dica, embaralhada);
  const w = 1040, h = 580;
  const letras = [...String(embaralhada || 'CASA').toUpperCase().replace(/\s+/g, '')].slice(0, 14);
  const n = letras.length;
  const tileW = n <= 6 ? 88 : (n <= 9 ? 74 : (n <= 12 ? 62 : 52));
  const tileH = Math.round(tileW * 1.05);
  const gap = n <= 9 ? 14 : 9;
  const totalTilesW = n * tileW + (n - 1) * gap;
  const startX = Math.round((w - totalTilesW) / 2);
  const tileY = Math.round(274 + (110 - tileH) / 2);

  let tilesSvg = '';
  for (let i = 0; i < n; i++) {
    const tx = startX + i * (tileW + gap);
    const corGrad = i % 2 === 0 ? 'url(#anTileP)' : 'url(#anTileC)';
    tilesSvg += `
      <rect x="${tx}" y="${tileY}" width="${tileW}" height="${tileH}" rx="14" fill="${corGrad}" stroke="#ffffff" stroke-opacity="0.35" stroke-width="2" />
      <text x="${tx + tileW / 2}" y="${tileY + tileH * 0.68}" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="${Math.round(tileW * 0.56)}" font-weight="bold">${escRich(letras[i])}</text>`;
  }

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="anBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0a0e1f" /><stop offset="50%" stop-color="#111530" /><stop offset="100%" stop-color="#0b1024" />
    </linearGradient>
    <linearGradient id="anTileP" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#9333ea" /><stop offset="100%" stop-color="#5b21b6" />
    </linearGradient>
    <linearGradient id="anTileC" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#0ea5e9" /><stop offset="100%" stop-color="#0284c7" />
    </linearGradient>
    <pattern id="anGrid" width="44" height="44" patternUnits="userSpaceOnUse">
      <path d="M 44 0 L 0 0 0 44" fill="none" stroke="#ffffff" stroke-opacity="0.035" stroke-width="1" />
    </pattern>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#anBg)" />
  <rect width="${w}" height="${h}" fill="url(#anGrid)" />

  <!-- Top Pill -->
  <rect x="310" y="22" width="420" height="42" rx="21" fill="#1e1b4b" stroke="#8b5cf6" stroke-width="1.8" />
  <text x="${w/2}" y="49" text-anchor="middle" fill="#e2e8f0" font-family="${FONT_CLEAN}" font-size="18" font-weight="bold">★  DESAFIO DO ANAGRAMA  ★</text>
  <text x="${w/2}" y="88" text-anchor="middle" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">ORDENE AS LETRAS E ENCONTRE A PALAVRA SECRETA!</text>

  <!-- Hint Box -->
  <rect x="220" y="106" width="600" height="58" rx="16" fill="#0f172a" stroke="#f59e0b" stroke-opacity="0.55" stroke-width="1.5" />
  <circle cx="256" cy="135" r="10" fill="#facc15" />
  <text x="280" y="142" fill="#fde047" font-family="${FONT_CLEAN}" font-size="19" font-weight="bold">DICA DA PALAVRA:  <tspan fill="#ffffff">"${escRich(String(dica).toUpperCase().slice(0, 32))}"</tspan></text>

  <!-- Main Tiles Box -->
  <rect x="52" y="186" width="${w - 104}" height="214" rx="22" fill="#0b1224" fill-opacity="0.88" stroke="#6366f1" stroke-opacity="0.45" stroke-width="2" />
  <text x="${w/2}" y="224" text-anchor="middle" fill="#c084fc" font-family="${FONT_CLEAN}" font-size="17" font-weight="bold">LETRAS EMBARALHADAS  •  DESEMBARALHE AGORA:</text>
  ${tilesSvg}

  <!-- Bottom 2 Boxes -->
  <rect x="52" y="418" width="456" height="86" rx="16" fill="#0f172a" stroke="#f59e0b" stroke-opacity="0.45" stroke-width="1.5" />
  <text x="80" y="452" fill="#facc15" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">★ RECOMPENSA DESTE ANAGRAMA:</text>
  <text x="80" y="484" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="22" font-weight="bold">${recompensa} Golds  •  +${pontos} PONTOS</text>

  <rect x="532" y="418" width="456" height="86" rx="16" fill="#0f172a" stroke="#38bdf8" stroke-opacity="0.45" stroke-width="1.5" />
  <text x="560" y="452" fill="#38bdf8" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">◈ COMO RESPONDER:</text>
  <text x="560" y="484" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="20" font-weight="bold">Basta enviar a palavra correta no chat!</text>

  <!-- Footer -->
  <rect x="52" y="518" width="${w - 104}" height="42" rx="14" fill="#0b1224" stroke="#ffffff" stroke-opacity="0.12" />
  <text x="${w/2}" y="545" text-anchor="middle" fill="#cbd5e1" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">COMANDOS:  !pular (pular palavra)  •  !anagrama (nova rodada)  •  !rankanagrama (ranking)</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 2. CARD ANAGRAMA RESOLVIDO (Fiel ao print 210831.jpg: Verde esmeralda, blocos verdes, avatar do vencedor + prêmio!)
 */
async function gerarCardAnagramaResolvidoV32({ palavra = 'ESPECTADOR', dica = 'PESSOA QUE ASSISTE', vencedor = 'Jogador', avatarUrl = null, recompensa = 1000 }) {
  await prepararEmojisTexto(vencedor, dica, palavra);
  const w = 1040, h = 580;
  const avUri = await urlToDataUri(avatarUrl);
  const letras = [...String(palavra || 'VITORIA').toUpperCase().replace(/\s+/g, '')].slice(0, 14);
  const n = letras.length;
  const tileW = n <= 7 ? 84 : (n <= 10 ? 74 : 60);
  const tileH = Math.round(tileW * 1.05);
  const gap = n <= 10 ? 12 : 8;
  const totalTilesW = n * tileW + (n - 1) * gap;
  const startX = Math.round((w - totalTilesW) / 2);
  const tileY = Math.round(258 + (108 - tileH) / 2);

  let tilesSvg = '';
  for (let i = 0; i < n; i++) {
    const tx = startX + i * (tileW + gap);
    tilesSvg += `
      <rect x="${tx}" y="${tileY}" width="${tileW}" height="${tileH}" rx="14" fill="url(#anTileG)" stroke="#a7f3d0" stroke-opacity="0.5" stroke-width="2" />
      <text x="${tx + tileW / 2}" y="${tileY + tileH * 0.68}" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="${Math.round(tileW * 0.56)}" font-weight="bold">${escRich(letras[i])}</text>`;
  }

  const avPart = avUri
    ? `<image href="${avUri}" x="76" y="424" width="64" height="64" preserveAspectRatio="xMidYMid slice" clip-path="url(#anWinAv)" />`
    : `<circle cx="108" cy="456" r="32" fill="#065f46" /><text x="108" y="468" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="28" font-weight="bold">${escRich((vencedor[0] || 'V').toUpperCase())}</text>`;

  const vencRen = renderLinhaColoridaSvg({ texto: vencedor.slice(0, 26), x: 162, y: 476, fontSize: 24, fill: '#ffffff', fontWeight: 'bold' });

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="anBgG" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#051c16" /><stop offset="50%" stop-color="#072b23" /><stop offset="100%" stop-color="#041512" />
    </linearGradient>
    <linearGradient id="anTileG" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#10b981" /><stop offset="100%" stop-color="#059669" />
    </linearGradient>
    <clipPath id="anWinAv"><circle cx="108" cy="456" r="32" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#anBgG)" />

  <rect x="310" y="20" width="420" height="42" rx="21" fill="#064e3b" stroke="#34d399" stroke-width="1.8" />
  <text x="${w/2}" y="47" text-anchor="middle" fill="#d1fae5" font-family="${FONT_CLEAN}" font-size="18" font-weight="bold">★  ANAGRAMA RESOLVIDO!  ★</text>
  <text x="${w/2}" y="84" text-anchor="middle" fill="#a7f3d0" font-family="${FONT_CLEAN}" font-size="16">A resposta correta foi adivinhada com sucesso!</text>

  <rect x="220" y="102" width="600" height="54" rx="16" fill="#04221b" stroke="#f59e0b" stroke-opacity="0.5" stroke-width="1.5" />
  <text x="${w/2}" y="136" text-anchor="middle" fill="#fde047" font-family="${FONT_CLEAN}" font-size="18" font-weight="bold">DICA: <tspan fill="#ffffff">"${escRich(String(dica).toUpperCase().slice(0, 34))}"</tspan></text>

  <rect x="52" y="176" width="${w - 104}" height="214" rx="22" fill="#041e18" stroke="#10b981" stroke-opacity="0.5" stroke-width="2" />
  <text x="${w/2}" y="214" text-anchor="middle" fill="#6ee7b7" font-family="${FONT_CLEAN}" font-size="17" font-weight="bold">PALAVRA CORRETA DESVENDADA:</text>
  ${tilesSvg}

  <!-- Winner Banner -->
  <rect x="52" y="408" width="${w - 104}" height="96" rx="18" fill="#041e18" stroke="#34d399" stroke-width="1.8" />
  ${avPart}
  <circle cx="108" cy="456" r="32" fill="none" stroke="#34d399" stroke-width="3" />
  <text x="162" y="444" fill="#6ee7b7" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">★ GRANDE VENCEDOR(A):</text>
  ${vencRen.svg}
  <text x="${w - 80}" y="448" text-anchor="end" fill="#fde047" font-family="${FONT_CLEAN}" font-size="22" font-weight="bold">+${recompensa} Golds RECOMPENSA!</text>
  <text x="${w - 80}" y="480" text-anchor="end" fill="#a7f3d0" font-family="${FONT_CLEAN}" font-size="17">Próxima rodada disponível com !anagrama!</text>

  <rect x="52" y="518" width="${w - 104}" height="42" rx="14" fill="#041e18" stroke="#ffffff" stroke-opacity="0.12" />
  <text x="${w/2}" y="545" text-anchor="middle" fill="#cbd5e1" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">COMANDOS:  !pular  •  !anagrama  •  !rankanagrama</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 3. CARD POKÉMON SPAWN OFICIAL (Fiel ao Screenshot_2026-12-14-16-19-32-216: Arte oficial PokeAPI + sombra + nome grande!)
 */
async function gerarCardPokemonSpawnV32({ id = 250, nome = 'HO-OH', raridade = 'Lendário', tipo = 'Fogo / Voador', nivel = 10, shiny = false }) {
  const spriteUrl = shiny
    ? `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/shiny/${id}.png`
    : `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
  const spriteUri = await urlToDataUri(spriteUrl);

  const paletas = {
    'Mítico':    ['#db2777', '#831843'],
    'Lendário':  ['#f59e0b', '#b45309'],
    'Épico':     ['#9333ea', '#4c1d95'],
    'Raro':      ['#10b981', '#065f46'],
    'Incomum':   ['#3b82f6', '#1e3a8a'],
    'Comum':     ['#64748b', '#1e293b']
  };
  const [c1, c2] = shiny ? ['#facc15', '#a16207'] : (paletas[raridade] || paletas.Comum);
  const w = 820, h = 520;

  const spriteSvg = spriteUri
    ? `<image href="${spriteUri}" x="240" y="84" width="340" height="340" preserveAspectRatio="xMidYMid meet" />`
    : `<circle cx="410" cy="250" r="105" fill="#ffffff" fill-opacity="0.2" /><text x="410" y="280" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="78" font-weight="bold">?</text>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="pkSpBg" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="${c1}" /><stop offset="100%" stop-color="${c2}" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#pkSpBg)" />
  <rect width="${w}" height="74" fill="#18181b" />
  <text x="${w/2}" y="49" text-anchor="middle" fill="#fde047" font-family="${FONT_CLEAN}" font-size="34" font-weight="bold">★ UMA NOVA APARIÇÃO! ★</text>

  <ellipse cx="410" cy="410" rx="180" ry="30" fill="#000000" fill-opacity="0.32" />
  ${spriteSvg}

  <text x="${w/2}" y="478" text-anchor="middle" fill="#ffffff" stroke="#18181b" stroke-width="8" paint-order="stroke" font-family="${FONT_CLEAN}" font-size="${fontSizeRichAuto(nome, 52, 16, 32)}" font-weight="bold">${escRich(String(nome).toUpperCase())}${shiny ? ' ★' : ''}</text>
  <rect x="24" y="92" width="166" height="38" rx="19" fill="#000000" fill-opacity="0.58" />
  <text x="107" y="117" text-anchor="middle" fill="#fde047" font-family="${FONT_CLEAN}" font-size="18" font-weight="bold">${escRich(raridade.toUpperCase())}</text>
  <rect x="${w - 150}" y="92" width="126" height="38" rx="19" fill="#000000" fill-opacity="0.58" />
  <text x="${w - 87}" y="117" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="18" font-weight="bold">LVL ${nivel}</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 4. CARD "QUEM É ESSE POKÉMON?!" (Fiel ao Screenshot_2026-12-14-16-19-20-701: Silhueta PRETA sobre fundo azul sunburst!)
 */
async function gerarCardQuemEssePokemonV32({ id = 376, recompensaCoins = 500, recompensaXp = 100, reveladoNome = null }) {
  const spriteUrl = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;
  const spriteUri = await urlToDataUri(spriteUrl);
  const w = 860, h = 520;

  const spriteSvg = spriteUri
    ? `<image href="${spriteUri}" x="260" y="96" width="340" height="340" preserveAspectRatio="xMidYMid meet" ${reveladoNome ? '' : 'filter="url(#pkSil)"'} />`
    : `<circle cx="430" cy="260" r="105" fill="#000000" />`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <radialGradient id="pkQBg" cx="50%" cy="50%" r="65%">
      <stop offset="0%" stop-color="#38bdf8" />
      <stop offset="55%" stop-color="#1d4ed8" />
      <stop offset="100%" stop-color="#0f172a" />
    </radialGradient>
    <filter id="pkSil">
      <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" />
    </filter>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#pkQBg)" />
  <!-- Sunburst rays -->
  <g fill="#ffffff" fill-opacity="0.08">
    <polygon points="430,260 0,0 180,0" /><polygon points="430,260 360,0 500,0" /><polygon points="430,260 680,0 860,0" />
    <polygon points="430,260 860,160 860,340" /><polygon points="430,260 860,520 680,520" /><polygon points="430,260 500,520 360,520" />
    <polygon points="430,260 180,520 0,520" /><polygon points="430,260 0,340 0,160" />
  </g>

  <rect width="${w}" height="74" fill="#09152b" />
  <rect y="74" width="${w}" height="5" fill="#facc15" />
  <text x="${w/2}" y="50" text-anchor="middle" fill="#fde047" font-family="${FONT_CLEAN}" font-size="34" font-weight="bold">${reveladoNome ? `★ É O ${escRich(reveladoNome.toUpperCase())}! ★` : '?  QUEM É ESSE POKÉMON?  ?'}</text>

  ${spriteSvg}

  <rect y="${h - 74}" width="${w}" height="74" fill="#09152b" />
  <rect y="${h - 79}" width="${w}" height="5" fill="#facc15" />
  <text x="${w/2}" y="${h - 44}" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="18" font-weight="bold">◈ TEMPO: 3 MINUTOS  •  DIGITE APENAS O NOME NO CHAT!</text>
  <text x="${w/2}" y="${h - 16}" text-anchor="middle" fill="#fde047" font-family="${FONT_CLEAN}" font-size="17" font-weight="bold">RECOMPENSA: +${recompensaCoins} POKÉCOINS  |  +${recompensaXp} XP</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 5. CARD PET NEON MODERNO (Fiel ao Screenshot_2026-12-14-16-18-56-152: 5 barras neon coloridas + avatar circular brilhante!)
 */
async function gerarCardPetNeonV32(pet) {
  const w = 960, h = 440;
  let fotoUri = null;
  if (pet.fotoPath && fs.existsSync(pet.fotoPath)) {
    try { fotoUri = bufferToDataUri(fs.readFileSync(pet.fotoPath)); } catch {}
  }

  const nomePet = String(pet.nome || 'Pet').replace(/\s+de\s*$/i, '').trim() || 'Pet';
  const especie = String(pet.especie || 'Pet Especial').toUpperCase();
  const nivel = Number(pet.nivel || 1);
  const vida = Math.max(0, Math.min(100, Number(pet.saude ?? 100)));
  const fome = Math.max(0, Math.min(100, Number(pet.fome ?? 80)));
  const higiene = Math.max(0, Math.min(100, Number(pet.higiene ?? 95)));
  const feliz = Math.max(0, Math.min(100, Number(pet.felicidade ?? 85)));
  const energia = Math.max(0, Math.min(100, Number(pet.energia ?? 90)));

  await prepararEmojisTexto(nomePet, especie);

  const bar = (y, label, pct, c1, c2) => {
    const bw = 530;
    const fw = pct > 0 ? Math.max(14, Math.round((bw * pct) / 100)) : 0;
    const gid = `pb_${y}`;
    return `
      <defs><linearGradient id="${gid}" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="${c1}" /><stop offset="100%" stop-color="${c2}" /></linearGradient></defs>
      <text x="372" y="${y}" fill="#cbd5e1" font-family="${FONT_CLEAN}" font-size="17" font-weight="bold">${label}</text>
      <text x="902" y="${y}" text-anchor="end" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="17" font-weight="bold">${pct}%</text>
      <rect x="372" y="${y + 8}" width="${bw}" height="14" rx="7" fill="#1e293b" />
      ${fw ? `<rect x="372" y="${y + 8}" width="${fw}" height="14" rx="7" fill="url(#${gid})" />` : ''}`;
  };

  const avSvg = fotoUri
    ? `<image href="${fotoUri}" x="56" y="100" width="244" height="244" preserveAspectRatio="xMidYMid slice" clip-path="url(#pnClip)" />`
    : `<circle cx="178" cy="222" r="122" fill="#1e293b" /><text x="178" y="256" text-anchor="middle" fill="#38bdf8" font-family="${FONT_CLEAN}" font-size="96" font-weight="bold">🐾</text>`;

  const nomeRen = renderLinhaColoridaSvg({ texto: nomePet.toUpperCase().slice(0, 22), x: 372, y: 74, fontSize: fontSizeRichAuto(nomePet, 42, 16, 26), fill: '#ffffff', fontWeight: 'bold' });

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="pnBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#060812" /><stop offset="55%" stop-color="#0b1021" /><stop offset="100%" stop-color="#051b1a" />
    </linearGradient>
    <linearGradient id="pnRing" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#ec4899" /><stop offset="50%" stop-color="#a855f7" /><stop offset="100%" stop-color="#06b6d4" />
    </linearGradient>
    <clipPath id="pnClip"><circle cx="178" cy="222" r="122" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#pnBg)" />
  <circle cx="80" cy="360" r="70" fill="#d946ef" fill-opacity="0.22" />
  <circle cx="860" cy="70" r="95" fill="#14b8a6" fill-opacity="0.18" />

  ${avSvg}
  <circle cx="178" cy="222" r="124" fill="none" stroke="url(#pnRing)" stroke-width="8" />

  ${nomeRen.svg}
  <text x="372" y="108" fill="#2dd4bf" font-family="${FONT_CLEAN}" font-size="21" font-weight="bold">LVL ${nivel}  •  ${escRich(especie.slice(0, 22))}</text>

  ${bar(154, '+ VIDA', vida, '#ec4899', '#ef4444')}
  ${bar(208, '◈ FOME', fome, '#f97316', '#facc15')}
  ${bar(262, '+ HIGIENE', higiene, '#06b6d4', '#10b981')}
  ${bar(316, '★ FELIZ', feliz, '#eab308', '#fef08a')}
  ${bar(370, '✦ ENERGIA', energia, '#a855f7', '#d946ef')}
</svg>`;
  return svgToPng(svg);
}

/**
 * 6. CARD ARENA PET VS (Fiel ao Screenshot_2026-12-14-16-19-11-563: Dois cards neon Red vs Blue + raio ⚡ no centro!)
 */
async function gerarCardArenaPetVsV32({ pet1, pet2, poder1 = 150, poder2 = 180 }) {
  const w = 920, h = 440;
  const lerFoto = (p) => { try { if (p?.fotoPath && fs.existsSync(p.fotoPath)) return bufferToDataUri(fs.readFileSync(p.fotoPath)); } catch {} return null; };
  const f1 = lerFoto(pet1), f2 = lerFoto(pet2);
  const n1 = String(pet1?.nome || 'PET 1').toUpperCase().slice(0, 16);
  const n2 = String(pet2?.nome || 'PET 2').toUpperCase().slice(0, 16);

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="avBg" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#220608" /><stop offset="50%" stop-color="#09090b" /><stop offset="100%" stop-color="#060c29" />
    </linearGradient>
    <clipPath id="avP1"><rect x="132" y="56" width="176" height="176" rx="14" /></clipPath>
    <clipPath id="avP2"><rect x="612" y="56" width="176" height="176" rx="14" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#avBg)" />

  <!-- Left Fighter Box (RED) -->
  <rect x="44" y="34" width="352" height="372" rx="16" fill="#180507" fill-opacity="0.85" stroke="#ef4444" stroke-width="3" />
  ${f1 ? `<image href="${f1}" x="132" y="56" width="176" height="176" preserveAspectRatio="xMidYMid slice" clip-path="url(#avP1)" />` : `<rect x="132" y="56" width="176" height="176" rx="14" fill="#3f1015" /><text x="220" y="168" text-anchor="middle" fill="#fca5a5" font-family="${FONT_CLEAN}" font-size="68">🐾</text>`}
  <rect x="132" y="56" width="176" height="176" rx="14" fill="none" stroke="#ef4444" stroke-width="3" />
  <text x="220" y="282" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="30" font-weight="bold">${escRich(n1)}</text>
  <text x="220" y="314" text-anchor="middle" fill="#fca5a5" font-family="${FONT_CLEAN}" font-size="18">Lvl ${pet1?.nivel || 1} • ${escRich(String(pet1?.donoNome || '').slice(0, 14))}</text>
  <text x="220" y="366" text-anchor="middle" fill="#ef4444" font-family="${FONT_CLEAN}" font-size="32" font-weight="bold">⚔ ${poder1}</text>

  <!-- Right Fighter Box (BLUE) -->
  <rect x="524" y="34" width="352" height="372" rx="16" fill="#060c22" fill-opacity="0.85" stroke="#3b82f6" stroke-width="3" />
  ${f2 ? `<image href="${f2}" x="612" y="56" width="176" height="176" preserveAspectRatio="xMidYMid slice" clip-path="url(#avP2)" />` : `<rect x="612" y="56" width="176" height="176" rx="14" fill="#172554" /><text x="700" y="168" text-anchor="middle" fill="#93c5fd" font-family="${FONT_CLEAN}" font-size="68">🐾</text>`}
  <rect x="612" y="56" width="176" height="176" rx="14" fill="none" stroke="#3b82f6" stroke-width="3" />
  <text x="700" y="282" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="30" font-weight="bold">${escRich(n2)}</text>
  <text x="700" y="314" text-anchor="middle" fill="#93c5fd" font-family="${FONT_CLEAN}" font-size="18">Lvl ${pet2?.nivel || 1} • ${escRich(String(pet2?.donoNome || '').slice(0, 14))}</text>
  <text x="700" y="366" text-anchor="middle" fill="#38bdf8" font-family="${FONT_CLEAN}" font-size="32" font-weight="bold">⚔ ${poder2}</text>

  <!-- Center Lightning Bolt -->
  <polygon points="478,150 434,228 462,228 442,296 492,210 464,210" fill="#ffffff" />
</svg>`;
  return svgToPng(svg);
}

/**
 * 7. CARD SHIPPO / DUPLA CRIMSON (Fiel ao print 210822.jpg!)
 */
async function gerarCardShippoV32({ nome1 = 'Pessoa 1', nome2 = 'Pessoa 2', av1Url = null, av2Url = null, pct = 89 }) {
  await prepararEmojisTexto(nome1, nome2);
  const w = 920, h = 360;
  const u1 = await urlToDataUri(av1Url);
  const u2 = await urlToDataUri(av2Url);
  const barW = 460;
  const fillW = Math.max(20, Math.round((barW * pct) / 100));

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="shBg" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#3b0509" /><stop offset="50%" stop-color="#7f0c14" /><stop offset="100%" stop-color="#3b0509" />
    </linearGradient>
    <clipPath id="shA1"><circle cx="156" cy="176" r="106" /></clipPath>
    <clipPath id="shA2"><circle cx="${w - 156}" cy="176" r="106" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#shBg)" />

  ${u1 ? `<image href="${u1}" x="50" y="70" width="212" height="212" preserveAspectRatio="xMidYMid slice" clip-path="url(#shA1)" />` : `<circle cx="156" cy="176" r="106" fill="#4c0519" />`}
  <circle cx="156" cy="176" r="106" fill="none" stroke="#fda4af" stroke-width="6" />

  ${u2 ? `<image href="${u2}" x="${w - 262}" y="70" width="212" height="212" preserveAspectRatio="xMidYMid slice" clip-path="url(#shA2)" />` : `<circle cx="${w - 156}" cy="176" r="106" fill="#4c0519" />`}
  <circle cx="${w - 156}" cy="176" r="106" fill="none" stroke="#fda4af" stroke-width="6" />

  <text x="${w/2}" y="138" text-anchor="middle" fill="#fb7185" font-family="${FONT_CLEAN}" font-size="60">♥</text>
  <text x="${w/2}" y="220" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="72" font-weight="bold">${pct}%</text>

  <rect x="${(w - barW)/2}" y="286" width="${barW}" height="18" rx="9" fill="#18181b" fill-opacity="0.7" />
  <rect x="${(w - barW)/2}" y="286" width="${fillW}" height="18" rx="9" fill="#f43f5e" />

  <text x="156" y="330" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="22" font-weight="bold">${escRich(nome1.toUpperCase().slice(0, 14))}</text>
  <text x="${w - 156}" y="330" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="22" font-weight="bold">${escRich(nome2.toUpperCase().slice(0, 14))}</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 8. CARD TIKTOK AUDIO EXTRACTION (Fiel ao print 210836.jpg!)
 */
async function gerarCardTikTokAudioV32({ titulo = 'Áudio TikTok', autor = 'Criador', thumbUrl = null }) {
  await prepararEmojisTexto(titulo, autor);
  const w = 820, h = 270;
  const thUri = await urlToDataUri(thumbUrl);
  const t1 = String(titulo || 'TikTok Audio').slice(0, 34);
  const t2 = String(titulo || '').length > 34 ? String(titulo).slice(34, 68) : '';

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs><clipPath id="ttTh"><rect x="26" y="26" width="218" height="218" rx="16" /></clipPath></defs>
  <rect width="${w}" height="${h}" fill="#121417" />
  <rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="18" fill="none" stroke="#27272a" stroke-width="3" />
  ${thUri ? `<image href="${thUri}" x="26" y="26" width="218" height="218" preserveAspectRatio="xMidYMid slice" clip-path="url(#ttTh)" />` : `<rect x="26" y="26" width="218" height="218" rx="16" fill="#27272a" /><text x="135" y="155" text-anchor="middle" fill="#2dd4bf" font-family="${FONT_CLEAN}" font-size="68">♪</text>`}

  ${renderLinhaColoridaSvg({ texto: t1, x: 274, y: 74, fontSize: 26, fill: '#ffffff', fontWeight: 'bold' }).svg}
  ${t2 ? renderLinhaColoridaSvg({ texto: t2, x: 274, y: 108, fontSize: 24, fill: '#e4e4e7', fontWeight: 'bold' }).svg : ''}
  ${renderLinhaColoridaSvg({ texto: `👤 ${String(autor).slice(0, 26)}`, x: 274, y: 156, fontSize: 22, fill: '#a1a1aa' }).svg}
  <text x="274" y="186" fill="#71717a" font-family="${FONT_CLEAN}" font-size="19">♪ TikTok Audio · MP3 HD</text>

  <rect x="274" y="204" width="142" height="36" rx="8" fill="#14b8a6" />
  <text x="345" y="229" text-anchor="middle" fill="#042f2e" font-family="${FONT_CLEAN}" font-size="19" font-weight="bold">TIKTOK</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 9. CARD VEREDITO DO JUIZ IA (Para !tribunal, !debater, !sobreviveria, !juiz!)
 */
async function gerarCardJuizV32({ titulo = 'TRIBUNAL DO JUIZ IA', veredito = 'CULPADO!', nota = 85, resumo = '', vencedor = '' }) {
  await prepararEmojisTexto(titulo, veredito, resumo, vencedor);
  const w = 960, h = 440;
  const linhas = [];
  const words = String(resumo || '').trim().split(/\s+/);
  let cur = '';
  for (const wd of words) {
    const c = cur ? `${cur} ${wd}` : wd;
    if ([...c].length <= 54) cur = c;
    else { if (cur) linhas.push(cur); cur = wd; }
    if (linhas.length >= 5) break;
  }
  if (cur && linhas.length < 5) linhas.push(cur);

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="jzBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#1a1204" /><stop offset="55%" stop-color="#0f172a" /><stop offset="100%" stop-color="#1e1b4b" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#jzBg)" />
  <rect x="16" y="16" width="${w - 32}" height="${h - 32}" rx="24" fill="none" stroke="#facc15" stroke-width="4" />
  <text x="52" y="72" fill="#facc15" font-family="${FONT_CLEAN}" font-size="22" font-weight="bold">◈ ${escRich(titulo.toUpperCase())}</text>
  <rect x="${w - 230}" y="40" width="180" height="44" rx="22" fill="#facc15" />
  <text x="${w - 140}" y="69" text-anchor="middle" fill="#090d16" font-family="${FONT_CLEAN}" font-size="22" font-weight="bold">NOTA: ${nota}/100</text>

  ${renderLinhaColoridaSvg({ texto: veredito.slice(0, 36), x: 52, y: 138, fontSize: 34, fill: '#ffffff', fontWeight: 'bold' }).svg}
  ${vencedor ? renderLinhaColoridaSvg({ texto: `🏆 Destaque: ${vencedor}`, x: 52, y: 178, fontSize: 22, fill: '#4ade80', fontWeight: 'bold' }).svg : ''}

  <rect x="44" y="202" width="${w - 88}" height="186" rx="18" fill="#000000" fill-opacity="0.45" stroke="#ffffff" stroke-opacity="0.14" />
  ${linhas.map((ln, i) => renderLinhaColoridaSvg({ texto: ln, x: 68, y: 246 + i * 32, fontSize: 21, fill: '#e2e8f0' }).svg).join('\n')}
</svg>`;
  return svgToPng(svg);
}

/**
 * 10. CARD DINO INTERATIVO v32 (Cena animada estilo Chrome Dino em Neon!)
 */
async function gerarCardDinoV32({ jogador = 'Jogador', pontos = 0, obstaculo = 'cacto', estado = 'vivo', frase = '' }) {
  const _nfkd = String(jogador || 'Jogador').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7EÀ-ÿ\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const nomeLimpo = /[A-Za-zÀ-ÿ0-9]/.test(_nfkd) ? _nfkd : 'Jogador';
  const fraseLimpa = String(frase || (estado === 'vivo' ? 'Toque em PULAR ou ABAIXAR abaixo!' : 'GAME OVER! Jogue novamente!')).replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').trim();
  const w = 960, h = 420;
  const cor = estado === 'vivo' ? '#48f5c7' : '#f43f5e';

  // Futuristic Cyber-Dino silhouette (head, jaw, glowing eye, back spines, tail, legs)
  const dy = estado === 'vivo' ? 0 : 18;
  const dinoSvg = `
    <g transform="translate(130, ${175 + dy})">
      <!-- Tail & Body -->
      <path d="M 0 68 L 22 52 L 32 34 L 58 26 L 64 4 L 106 4 L 112 24 L 86 24 L 86 32 L 104 32 L 104 42 L 74 44 L 74 72 L 62 72 L 62 104 L 48 104 L 48 76 L 34 76 L 34 104 L 20 104 L 20 78 L 6 78 Z" fill="${cor}" stroke="#ffffff" stroke-opacity="0.35" stroke-width="2" />
      <!-- Neon Spine & Eye -->
      <circle cx="80" cy="14" r="4.5" fill="#030b14" />
      <circle cx="81" cy="13" r="1.8" fill="#ffffff" />
      <rect x="64" y="48" width="14" height="6" rx="3" fill="#030b14" fill-opacity="0.35" />
    </g>`;

  const obsSvg = obstaculo === 'ptero'
    ? `<g transform="translate(620, 142)">
         <polygon points="0,36 42,24 62,0 78,24 128,32 76,46 58,64 40,44" fill="#f472b6" stroke="#ffffff" stroke-opacity="0.4" stroke-width="2" />
         <circle cx="24" cy="34" r="3.5" fill="#030b14" />
         <line x1="128" y1="32" x2="180" y2="32" stroke="#f472b6" stroke-opacity="0.4" stroke-width="3" stroke-dasharray="10 6" />
       </g>`
    : `<g transform="translate(650, 200)">
         <rect x="20" y="10" width="26" height="90" rx="12" fill="#22c55e" stroke="#86efac" stroke-width="2" />
         <path d="M 20 44 L 4 44 L 4 24" fill="none" stroke="#22c55e" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" />
         <path d="M 46 56 L 62 56 L 62 32" fill="none" stroke="#22c55e" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" />
       </g>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="dnBg38" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#020a14" /><stop offset="55%" stop-color="#071e30" /><stop offset="100%" stop-color="#170b30" />
    </linearGradient>
    <linearGradient id="dnGround" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#48f5c7" /><stop offset="100%" stop-color="#a855f7" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#dnBg38)" />
  <!-- Futuristic Stars & Horizon -->
  <circle cx="190" cy="110" r="2.5" fill="#48f5c7" fill-opacity="0.7" />
  <circle cx="420" cy="95" r="2" fill="#38bdf8" fill-opacity="0.8" />
  <circle cx="780" cy="118" r="3" fill="#c084fc" fill-opacity="0.7" />
  <circle cx="860" cy="90" r="2" fill="#ffffff" fill-opacity="0.6" />
  <circle cx="520" cy="145" r="1.8" fill="#fde047" fill-opacity="0.7" />

  <rect x="18" y="18" width="${w - 36}" height="${h - 36}" rx="24" fill="#030a12" fill-opacity="0.55" stroke="${cor}" stroke-width="3.5" />
  <text x="48" y="64" fill="${cor}" font-family="${FONT_CLEAN}" font-size="22" font-weight="bold">◈ CYBER DINO RUNNER  •  ${escRich(nomeLimpo.slice(0, 18).toUpperCase())}</text>
  <rect x="${w - 240}" y="34" width="192" height="42" rx="21" fill="#071e30" stroke="#facc15" stroke-width="2" />
  <text x="${w - 144}" y="62" text-anchor="middle" fill="#fde047" font-family="${FONT_CLEAN}" font-size="22" font-weight="bold">SCORE: ${pontos}</text>

  <!-- Neon Ground Track -->
  <rect x="44" y="298" width="${w - 88}" height="5" rx="2.5" fill="url(#dnGround)" />
  <line x1="44" y1="316" x2="${w - 44}" y2="316" stroke="#38bdf8" stroke-opacity="0.3" stroke-width="2" stroke-dasharray="22 14" />

  ${dinoSvg}
  ${obsSvg}

  <rect x="44" y="336" width="${w - 88}" height="48" rx="14" fill="#071826" stroke="${cor}" stroke-opacity="0.4" />
  <text x="${w/2}" y="367" text-anchor="middle" fill="#f8fafc" font-family="${FONT_CLEAN}" font-size="19" font-weight="bold">${escRich(fraseLimpa.slice(0, 66))}</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 11. CARD VIPER DASH (Inspirado no Speedy Dash — Rings dourados, laser vermelho, velocidade & Boss!)
 */
async function gerarCardViperDashV38({ jogador = 'Jogador', rings = 0, score = 0, speed = 1.0, perigo = 'ring', estado = 'vivo', aviso = '' }) {
  const _nfkd = String(jogador || 'Jogador').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7EÀ-ÿ\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const nomeLimpo = /[A-Za-zÀ-ÿ0-9]/.test(_nfkd) ? _nfkd : 'Jogador';
  const w = 960, h = 460;
  const cor = estado === 'vivo' ? '#38bdf8' : '#f43f5e';

  const ringsSvg = [520, 565, 610].map((rx, i) =>
    `<circle cx="${rx}" cy="${perigo === 'laser' ? 190 : 250}" r="14" fill="none" stroke="#facc15" stroke-width="6" />`
  ).join('');

  const hazardSvg = perigo === 'laser'
    ? `<rect x="44" y="276" width="${w - 88}" height="10" rx="5" fill="#ef4444" /><text x="${w/2}" y="264" text-anchor="middle" fill="#fca5a5" font-family="${FONT_CLEAN}" font-size="17" font-weight="bold">!!! LASER VERMELHO ATIVO — PULE AGORA !!!</text>`
    : (perigo === 'boss'
      ? `<circle cx="770" cy="215" r="46" fill="#7f1d1d" stroke="#ef4444" stroke-width="4" /><text x="770" y="224" text-anchor="middle" fill="#fde047" font-family="${FONT_CLEAN}" font-size="22" font-weight="bold">BOSS</text>`
      : `<polygon points="730,295 758,245 786,295" fill="#ef4444" stroke="#fca5a5" stroke-width="2" />`);

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="vdSky" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#061d3a" /><stop offset="60%" stop-color="#0c4a6e" /><stop offset="100%" stop-color="#03111c" />
    </linearGradient>
    <linearGradient id="vdBar" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#48f5c7" /><stop offset="100%" stop-color="#38bdf8" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="#040d18" />
  <rect x="18" y="18" width="${w - 36}" height="${h - 36}" rx="24" fill="#061322" stroke="${cor}" stroke-width="3.5" />

  <!-- Top HUD -->
  <text x="48" y="64" fill="#48f5c7" font-family="${FONT_CLEAN}" font-size="28" font-weight="bold">∞ VIPER DASH</text>
  <text x="48" y="90" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="14" font-weight="bold">EMERALD RUN  •  ${escRich(nomeLimpo.slice(0, 16).toUpperCase())}</text>

  <rect x="430" y="36" width="150" height="58" rx="14" fill="#081d2e" stroke="#facc15" stroke-opacity="0.5" />
  <text x="505" y="58" text-anchor="middle" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="12" font-weight="bold">RINGS</text>
  <text x="505" y="85" text-anchor="middle" fill="#facc15" font-family="${FONT_CLEAN}" font-size="24" font-weight="bold">${rings}</text>

  <rect x="596" y="36" width="160" height="58" rx="14" fill="#081d2e" stroke="#48f5c7" stroke-opacity="0.5" />
  <text x="676" y="58" text-anchor="middle" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="12" font-weight="bold">SCORE</text>
  <text x="676" y="85" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="24" font-weight="bold">${score}</text>

  <rect x="772" y="36" width="144" height="58" rx="14" fill="#081d2e" stroke="#38bdf8" stroke-opacity="0.5" />
  <text x="844" y="58" text-anchor="middle" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="12" font-weight="bold">SPEED</text>
  <text x="844" y="85" text-anchor="middle" fill="#38bdf8" font-family="${FONT_CLEAN}" font-size="24" font-weight="bold">${Number(speed).toFixed(1)}x</text>

  <!-- Game Viewport -->
  <rect x="44" y="112" width="${w - 88}" height="240" rx="18" fill="url(#vdSky)" stroke="#38bdf8" stroke-opacity="0.45" stroke-width="2" />
  <!-- Ground checkers -->
  <rect x="44" y="300" width="${w - 88}" height="52" rx="12" fill="#065f46" />
  <rect x="44" y="300" width="${w - 88}" height="10" fill="#4ade80" />

  <!-- Speed Runner Orb (Blue/Turquoise Dash Trail) -->
  <line x1="90" y1="276" x2="180" y2="276" stroke="#48f5c7" stroke-width="10" stroke-linecap="round" stroke-opacity="0.45" />
  <circle cx="206" cy="274" r="24" fill="#0ea5e9" stroke="#48f5c7" stroke-width="4" />
  <circle cx="215" cy="268" r="5" fill="#ffffff" />

  ${ringsSvg}
  ${hazardSvg}

  <rect x="44" y="370" width="${w - 88}" height="52" rx="14" fill="#081d2e" stroke="${cor}" stroke-opacity="0.45" />
  <text x="${w/2}" y="403" text-anchor="middle" fill="#e2e8f0" font-family="${FONT_CLEAN}" font-size="19" font-weight="bold">${escRich(aviso || 'Toque em BOOST para coletar rings ou JUMP para pular laser/inimigo!')}</text>
</svg>`;
  return svgToPng(svg);
}

module.exports = {
  gerarCardAnagramaDesafioV32,
  gerarCardAnagramaResolvidoV32,
  gerarCardPokemonSpawnV32,
  gerarCardQuemEssePokemonV32,
  gerarCardPetNeonV32,
  gerarCardArenaPetVsV32,
  gerarCardShippoV32,
  gerarCardTikTokAudioV32,
  gerarCardJuizV32,
  gerarCardDinoV32,
  gerarCardViperDashV38
};
