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

function limparNickCard(str, fb = 'Membro') {
  const nfkd = String(str || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  const limpo = nfkd.replace(/[^\x20-\x7EÀ-ÿ\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const temLetra = /[A-Za-zÀ-ÿ0-9]/.test(limpo);
  return (temLetra ? limpo : fb).slice(0, 22);
}

function hudBrackets(w, h, cor) {
  return `
    <path d="M 18 54 L 18 22 Q 18 18 22 18 L 54 18" fill="none" stroke="${cor}" stroke-width="4" stroke-linecap="round" />
    <path d="M ${w - 54} 18 L ${w - 22} 18 Q ${w - 18} 18 ${w - 18} 22 L ${w - 18} 54" fill="none" stroke="${cor}" stroke-width="4" stroke-linecap="round" />
    <path d="M 18 ${h - 54} L 18 ${h - 22} Q 18 ${h - 18} 22 ${h - 18} L 54 ${h - 18}" fill="none" stroke="${cor}" stroke-width="4" stroke-linecap="round" />
    <path d="M ${w - 54} ${h - 18} L ${w - 22} ${h - 18} Q ${w - 18} ${h - 18} ${w - 18} ${h - 22} L ${w - 18} ${h - 54}" fill="none" stroke="${cor}" stroke-width="4" stroke-linecap="round" />`;
}

/**
 * 1. CARD ANÁLISE DE PORCENTAGEM FUTURÍSTICO (30+ comandos de zoeira — 0% a 100%!)
 */
async function gerarCardAnaliseCyberV40({ titulo = 'ANÁLISE', pct = 75, nomeAlvo = 'Membro', veredito = '', avatarUrl = null, cor1 = '#48f5c7', cor2 = '#f43f5e' }) {
  const nome = limparNickCard(nomeAlvo, 'Membro');
  await prepararEmojisTexto(titulo, nome, veredito);
  const w = 860, h = 640;
  const avUri = await urlToDataUri(avatarUrl);
  const p = Math.max(0, Math.min(100, Math.round(Number(pct) || 0)));
  const barW = 680;
  const fillW = Math.max(22, Math.round((barW * p) / 100));

  const avSvg = avUri
    ? `<image href="${avUri}" x="312" y="138" width="236" height="236" preserveAspectRatio="xMidYMid slice" clip-path="url(#an40Av)" />`
    : `<circle cx="430" cy="256" r="118" fill="#0d1e2e" /><text x="430" y="290" text-anchor="middle" fill="${cor1}" font-family="${FONT_CLEAN}" font-size="88" font-weight="bold">${escRich(nome[0].toUpperCase())}</text>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="an40Bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#050814" /><stop offset="50%" stop-color="#140924" /><stop offset="100%" stop-color="#071d2e" />
    </linearGradient>
    <linearGradient id="an40Bar" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${cor1}" /><stop offset="55%" stop-color="#a855f7" /><stop offset="100%" stop-color="${cor2}" />
    </linearGradient>
    <pattern id="an40Grid" width="34" height="34" patternUnits="userSpaceOnUse">
      <path d="M 34 0 L 0 0 0 34" fill="none" stroke="#ffffff" stroke-opacity="0.035" stroke-width="1" />
    </pattern>
    <clipPath id="an40Av"><circle cx="430" cy="256" r="118" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#an40Bg)" />
  <rect width="${w}" height="${h}" fill="url(#an40Grid)" />
  <circle cx="140" cy="110" r="140" fill="${cor2}" fill-opacity="0.12" />
  <circle cx="720" cy="540" r="150" fill="${cor1}" fill-opacity="0.11" />

  <rect x="24" y="24" width="${w - 48}" height="${h - 48}" rx="28" fill="#040812" fill-opacity="0.65" stroke="url(#an40Bar)" stroke-width="3" />
  ${hudBrackets(w, h, cor1)}

  <text x="${w/2}" y="64" text-anchor="middle" fill="${cor1}" font-family="${FONT_CLEAN}" font-size="14" font-weight="bold">∞  VIPERBOT ANALYTICS  •  SCANNER NEURAL  ∞</text>
  <text x="${w/2}" y="110" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="${fontSizeRichAuto(titulo, 38, 22, 24)}" font-weight="bold">${escRich(titulo.toUpperCase().slice(0, 30))}</text>

  <circle cx="430" cy="256" r="134" fill="none" stroke="${cor2}" stroke-opacity="0.35" stroke-width="2" stroke-dasharray="12 8" />
  ${avSvg}
  <circle cx="430" cy="256" r="120" fill="none" stroke="url(#an40Bar)" stroke-width="6" />

  <text x="${w/2}" y="422" text-anchor="middle" fill="#bae6fd" font-family="${FONT_CLEAN}" font-size="25" font-weight="bold">${escRich(nome)}</text>
  <text x="${w/2}" y="498" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="76" font-weight="bold">${p}%</text>

  <rect x="${(w - barW)/2}" y="520" width="${barW}" height="20" rx="10" fill="#0d1b2a" stroke="${cor1}" stroke-opacity="0.35" />
  <rect x="${(w - barW)/2}" y="520" width="${fillW}" height="20" rx="10" fill="url(#an40Bar)" />

  <text x="${w/2}" y="574" text-anchor="middle" fill="#e2e8f0" font-family="${FONT_CLEAN}" font-size="18" font-weight="bold">${escRich(String(veredito || 'Análise concluída pelo ViperBot!').slice(0, 56))}</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 2. CARD TINDER 2.0 GLOBAL (Perfil com foto, ID exclusivo, idade, gênero, interesse, privacidade & likes!)
 */
async function gerarCardTinderPerfilV40(perfil) {
  const nome = limparNickCard(perfil.nome, 'Usuário');
  const bio = String(perfil.bio || 'Pronto(a) para novas conexões!').slice(0, 92);
  await prepararEmojisTexto(nome, bio);
  const w = 940, h = 580;

  let fotoUri = null;
  if (perfil.fotoPath && fs.existsSync(perfil.fotoPath)) {
    try { fotoUri = bufferToDataUri(fs.readFileSync(perfil.fotoPath)); } catch {}
  } else if (perfil.avatarUrl) {
    fotoUri = await urlToDataUri(perfil.avatarUrl);
  }

  const fotoSvg = fotoUri
    ? `<image href="${fotoUri}" x="52" y="88" width="320" height="390" preserveAspectRatio="xMidYMid slice" clip-path="url(#tnPh)" />`
    : `<rect x="52" y="88" width="320" height="390" rx="22" fill="#2a0a24" /><text x="212" y="304" text-anchor="middle" fill="#f472b6" font-family="${FONT_CLEAN}" font-size="92" font-weight="bold">${escRich(nome[0].toUpperCase())}</text>`;

  const contatoTxt = perfil.mostrarNumero && perfil.telefone ? `+${perfil.telefone}` : 'Oculto (Privacidade Ativa)';

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="tnBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#140415" /><stop offset="55%" stop-color="#260824" /><stop offset="100%" stop-color="#071929" />
    </linearGradient>
    <linearGradient id="tnBar" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#ff2e93" /><stop offset="100%" stop-color="#48f5c7" />
    </linearGradient>
    <clipPath id="tnPh"><rect x="52" y="88" width="320" height="390" rx="22" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#tnBg)" />
  <rect x="20" y="20" width="${w - 40}" height="${h - 40}" rx="28" fill="#09040d" fill-opacity="0.68" stroke="url(#tnBar)" stroke-width="3" />
  ${hudBrackets(w, h, '#ff2e93')}

  <text x="52" y="64" fill="#ff2e93" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">♥ VIPER TINDER 2.0  •  PERFIL GLOBAL</text>
  <rect x="${w - 210}" y="40" width="158" height="34" rx="17" fill="#2a0a24" stroke="#ff2e93" />
  <text x="${w - 131}" y="62" text-anchor="middle" fill="#fbcfe8" font-family="${FONT_CLEAN}" font-size="14" font-weight="bold">ID: ${escRich(perfil.id || 'TND-001')}</text>

  ${fotoSvg}
  <rect x="52" y="88" width="320" height="390" rx="22" fill="none" stroke="url(#tnBar)" stroke-width="3.5" />

  <!-- Right Details -->
  <text x="408" y="138" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="${fontSizeRichAuto(nome, 36, 18, 24)}" font-weight="bold">${escRich(nome)}, ${escRich(String(perfil.idade || 18))}</text>
  <text x="408" y="174" fill="#48f5c7" font-family="${FONT_CLEAN}" font-size="18" font-weight="bold">Gênero: ${escRich(perfil.genero || 'Livre')}  •  Interesse: ${escRich(perfil.interesse || 'Todos')}</text>

  <rect x="408" y="198" width="230" height="72" rx="16" fill="#17071a" stroke="#ff2e93" stroke-opacity="0.45" />
  <text x="428" y="226" fill="#f9a8d4" font-family="${FONT_CLEAN}" font-size="12" font-weight="bold">CURTIDAS RECEBIDAS</text>
  <text x="428" y="256" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="26" font-weight="bold">♥ ${Number(perfil.likes || 0)}</text>

  <rect x="654" y="198" width="234" height="72" rx="16" fill="#17071a" stroke="#48f5c7" stroke-opacity="0.45" />
  <text x="674" y="226" fill="#48f5c7" font-family="${FONT_CLEAN}" font-size="12" font-weight="bold">MATCHES ATIVOS</text>
  <text x="674" y="256" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="26" font-weight="bold">★ ${(perfil.matches || []).length}</text>

  <rect x="408" y="288" width="480" height="114" rx="16" fill="#120616" stroke="#ffffff" stroke-opacity="0.14" />
  <text x="428" y="318" fill="#ff2e93" font-family="${FONT_CLEAN}" font-size="13" font-weight="bold">✦ SOBRE MIM</text>
  ${renderLinhaColoridaSvg({ texto: bio.slice(0, 44), x: 428, y: 350, fontSize: 19, fill: '#f8fafc' }).svg}
  ${bio.length > 44 ? renderLinhaColoridaSvg({ texto: bio.slice(44, 92), x: 428, y: 380, fontSize: 19, fill: '#e2e8f0' }).svg : ''}

  <rect x="408" y="418" width="480" height="60" rx="16" fill="#091b29" stroke="#38bdf8" stroke-opacity="0.4" />
  <text x="428" y="454" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="16">Contato: <tspan fill="#ffffff" font-weight="bold">${escRich(contatoTxt)}</tspan></text>

  <text x="${w/2}" y="${h - 42}" text-anchor="middle" fill="#cbd5e1" font-family="${FONT_CLEAN}" font-size="15" font-weight="bold">COMANDOS: !curtir · !amei · !tinder · !tdenunciar · !tindernumero</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 3. CARD DE MATCH DO TINDER 2.0 (Duas fotos + coração neon!)
 */
async function gerarCardTinderMatchV40({ nome1, nome2, av1Url = null, av2Url = null, compat = 98 }) {
  const n1 = limparNickCard(nome1, 'Pessoa 1');
  const n2 = limparNickCard(nome2, 'Pessoa 2');
  const [u1, u2] = await Promise.all([urlToDataUri(av1Url), urlToDataUri(av2Url)]);
  const w = 960, h = 440;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="tmBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#21041c" /><stop offset="50%" stop-color="#3d082d" /><stop offset="100%" stop-color="#071e30" />
    </linearGradient>
    <linearGradient id="tmBar" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#ff2e93" /><stop offset="100%" stop-color="#48f5c7" />
    </linearGradient>
    <clipPath id="tmA1"><circle cx="210" cy="220" r="110" /></clipPath>
    <clipPath id="tmA2"><circle cx="${w - 210}" cy="220" r="110" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#tmBg)" />
  <rect x="20" y="20" width="${w - 40}" height="${h - 40}" rx="28" fill="#08030c" fill-opacity="0.58" stroke="url(#tmBar)" stroke-width="3.5" />
  ${hudBrackets(w, h, '#ff2e93')}

  <text x="${w/2}" y="76" text-anchor="middle" fill="#ff2e93" font-family="${FONT_CLEAN}" font-size="34" font-weight="bold">♥ DEU MATCH!! ♥</text>

  ${u1 ? `<image href="${u1}" x="100" y="110" width="220" height="220" preserveAspectRatio="xMidYMid slice" clip-path="url(#tmA1)" />` : `<circle cx="210" cy="220" r="110" fill="#3b072e" />`}
  <circle cx="210" cy="220" r="112" fill="none" stroke="#ff2e93" stroke-width="6" />

  ${u2 ? `<image href="${u2}" x="${w - 320}" y="110" width="220" height="220" preserveAspectRatio="xMidYMid slice" clip-path="url(#tmA2)" />` : `<circle cx="${w - 210}" cy="220" r="110" fill="#082838" />`}
  <circle cx="${w - 210}" cy="220" r="112" fill="none" stroke="#48f5c7" stroke-width="6" />

  <text x="${w/2}" y="220" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="62" font-weight="bold">${compat}%</text>
  <text x="${w/2}" y="256" text-anchor="middle" fill="#fbcfe8" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">CONEXÃO CONFIRMADA</text>

  <text x="210" y="374" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="22" font-weight="bold">${escRich(n1)}</text>
  <text x="${w - 210}" y="374" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="22" font-weight="bold">${escRich(n2)}</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 4. CARD PET v2.3 COMPLETO (Estágio, Personalidade + Bônus, Habilidades, Filhote & 5 Barras Neon!)
 */
async function gerarCardPetV40(pet) {
  const w = 1040, h = 520;
  let fotoUri = null;
  if (pet.fotoPath && fs.existsSync(pet.fotoPath)) {
    try { fotoUri = bufferToDataUri(fs.readFileSync(pet.fotoPath)); } catch {}
  }

  const nomePet = limparNickCard(pet.nome, 'Pet');
  const especie = String(pet.especie || 'Companheiro').toUpperCase().slice(0, 18);
  const estagio = String(pet.estagio || 'Filhote').toUpperCase();
  const pers = String(pet.personalidade || 'Carinhoso');
  const nivel = Number(pet.nivel || 1);
  const vida = Math.max(0, Math.min(100, Number(pet.saude ?? 100)));
  const fome = Math.max(0, Math.min(100, Number(pet.fome ?? 80)));
  const higiene = Math.max(0, Math.min(100, Number(pet.higiene ?? 95)));
  const feliz = Math.max(0, Math.min(100, Number(pet.felicidade ?? 85)));
  const energia = Math.max(0, Math.min(100, Number(pet.energia ?? 90)));

  const bar = (y, label, pct, c1, c2) => {
    const bw = 560;
    const fw = pct > 0 ? Math.max(16, Math.round((bw * pct) / 100)) : 0;
    const gid = `pv40_${y}`;
    return `
      <defs><linearGradient id="${gid}" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="${c1}" /><stop offset="100%" stop-color="${c2}" /></linearGradient></defs>
      <text x="396" y="${y}" fill="#cbd5e1" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">${label}</text>
      <text x="956" y="${y}" text-anchor="end" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">${pct}%</text>
      <rect x="396" y="${y + 8}" width="${bw}" height="14" rx="7" fill="#0d1e2e" />
      ${fw ? `<rect x="396" y="${y + 8}" width="${fw}" height="14" rx="7" fill="url(#${gid})" />` : ''}`;
  };

  const avSvg = fotoUri
    ? `<image href="${fotoUri}" x="66" y="106" width="244" height="244" preserveAspectRatio="xMidYMid slice" clip-path="url(#p40Clip)" />`
    : `<circle cx="188" cy="228" r="122" fill="#0b2436" /><text x="188" y="264" text-anchor="middle" fill="#48f5c7" font-family="${FONT_CLEAN}" font-size="92" font-weight="bold">${escRich(nomePet[0].toUpperCase())}</text>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="p40Bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#030c14" /><stop offset="55%" stop-color="#082032" /><stop offset="100%" stop-color="#170a2e" />
    </linearGradient>
    <linearGradient id="p40Ring" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#48f5c7" /><stop offset="50%" stop-color="#38bdf8" /><stop offset="100%" stop-color="#c084fc" />
    </linearGradient>
    <clipPath id="p40Clip"><circle cx="188" cy="228" r="122" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#p40Bg)" />
  <rect x="20" y="20" width="${w - 40}" height="${h - 40}" rx="28" fill="#040c14" fill-opacity="0.6" stroke="url(#p40Ring)" stroke-width="3" />
  ${hudBrackets(w, h, '#48f5c7')}

  <rect x="52" y="48" width="272" height="32" rx="16" fill="#063d34" stroke="#48f5c7" />
  <text x="188" y="69" text-anchor="middle" fill="#48f5c7" font-family="${FONT_CLEAN}" font-size="14" font-weight="bold">★ ESTÁGIO: ${escRich(estagio)}</text>

  ${avSvg}
  <circle cx="188" cy="228" r="124" fill="none" stroke="url(#p40Ring)" stroke-width="7" />

  <rect x="52" y="376" width="272" height="96" rx="16" fill="#061724" stroke="#38bdf8" stroke-opacity="0.4" />
  <text x="188" y="406" text-anchor="middle" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="13" font-weight="bold">PERSONALIDADE</text>
  <text x="188" y="432" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="19" font-weight="bold">${escRich(pers.slice(0, 18))}</text>
  <text x="188" y="458" text-anchor="middle" fill="#48f5c7" font-family="${FONT_CLEAN}" font-size="14" font-weight="bold">ATK ${pet.atk || (18 + nivel * 4)}  •  DEF ${pet.def || (14 + nivel * 3)}</text>

  <text x="396" y="84" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="${fontSizeRichAuto(nomePet, 42, 16, 26)}" font-weight="bold">${escRich(nomePet.toUpperCase())}</text>
  <text x="396" y="116" fill="#48f5c7" font-family="${FONT_CLEAN}" font-size="19" font-weight="bold">LVL ${nivel}  •  ${escRich(especie)}  •  SEXO: ${escRich(pet.sexo || 'F')}</text>

  ${bar(160, '+ VIDA', vida, '#ec4899', '#ef4444')}
  ${bar(214, '◈ FOME', fome, '#f97316', '#facc15')}
  ${bar(268, '+ HIGIENE', higiene, '#06b6d4', '#48f5c7')}
  ${bar(322, '★ FELIZ', feliz, '#eab308', '#fef08a')}
  ${bar(376, '✦ ENERGIA', energia, '#a855f7', '#d946ef')}

  <rect x="396" y="424" width="560" height="48" rx="14" fill="#061724" stroke="#48f5c7" stroke-opacity="0.35" />
  <text x="416" y="454" fill="#e2e8f0" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">Equipamento: <tspan fill="#48f5c7">${escRich(String(pet.equipamento || 'Coleira Básica').slice(0, 22))}</tspan>  •  Filhotes: <tspan fill="#facc15">${(pet.filhotes || []).length}</tspan></text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 5. CARD DO FILHOTE & GENÉTICA PET v2.3
 */
async function gerarCardFilhoteV40({ filhote, pai1 = 'Pet A', pai2 = 'Pet B' }) {
  const nm = limparNickCard(filhote.nome, 'Filhote');
  const w = 920, h = 390;
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="flBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#051624" /><stop offset="100%" stop-color="#24082b" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#flBg)" />
  <rect x="20" y="20" width="${w - 40}" height="${h - 40}" rx="26" fill="#040b14" fill-opacity="0.62" stroke="#f472b6" stroke-width="3" />
  ${hudBrackets(w, h, '#48f5c7')}

  <text x="52" y="68" fill="#f472b6" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">★ FILHOTE &amp; GENÉTICA PET  •  VIPERBOT</text>
  <text x="52" y="124" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="38" font-weight="bold">${escRich(nm.toUpperCase())}</text>
  <text x="52" y="160" fill="#48f5c7" font-family="${FONT_CLEAN}" font-size="20" font-weight="bold">Espécie: ${escRich(filhote.especie || 'Híbrido')}  •  Nível ${filhote.nivel || 1}  •  XP ${filhote.xp || 0}</text>

  <rect x="52" y="186" width="816" height="148" rx="18" fill="#071826" stroke="#48f5c7" stroke-opacity="0.35" />
  <text x="76" y="224" fill="#facc15" font-family="${FONT_CLEAN}" font-size="18" font-weight="bold">✦ Pais: ${escRich(limparNickCard(pai1))}  +  ${escRich(limparNickCard(pai2))}</text>
  <text x="76" y="262" fill="#e2e8f0" font-family="${FONT_CLEAN}" font-size="18">▸ Traço Herdado: <tspan fill="#48f5c7" font-weight="bold">${escRich(filhote.traco || 'Energia Pura')}</tspan></text>
  <text x="76" y="300" fill="#e2e8f0" font-family="${FONT_CLEAN}" font-size="18">▸ Poder Base: <tspan fill="#f472b6" font-weight="bold">${filhote.poder || 55}</tspan>  •  Treine com !treinarfilhote</text>
</svg>`;
  return svgToPng(svg);
}

module.exports = {
  limparNickCard,
  gerarCardAnaliseCyberV40,
  gerarCardTinderPerfilV40,
  gerarCardTinderMatchV40,
  gerarCardPetV40,
  gerarCardFilhoteV40
};
