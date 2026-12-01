const {
  esc,
  normalizarTextoBanner,
  bufferToDataUri,
  urlToDataUri,
  svgToPng
} = require('./graphics');

function quebrarLinhas(texto, maxChars = 40, maxLinhas = 5) {
  const palavras = String(texto || '').trim().split(/\s+/).filter(Boolean);
  const linhas = [];
  let atual = '';
  for (const p of palavras) {
    if ((atual + ' ' + p).trim().length <= maxChars) {
      atual = (atual + ' ' + p).trim();
    } else {
      if (atual) linhas.push(atual);
      atual = p;
      if (linhas.length >= maxLinhas - 1) break;
    }
  }
  if (atual && linhas.length < maxLinhas) linhas.push(atual);
  return linhas.length ? linhas : [''];
}

function destacarMencoesSvg(linha, x, y, corBase = '#ffffff', corDestaque = '#1d9bf0', size = 30) {
  const partes = String(linha || '').split(/(@[\w.]+|#[\wÀ-ÿ]+)/g);
  const spans = partes.map(p => {
    if (/^(@|#)/.test(p)) return `<tspan fill="${corDestaque}">${esc(p)}</tspan>`;
    return `<tspan fill="${corBase}">${esc(p)}</tspan>`;
  }).join('');
  return `<text x="${x}" y="${y}" font-family="DejaVu Sans, sans-serif" font-size="${size}">${spans}</text>`;
}

function numAleatorioK(min, max) {
  const n = Math.floor(Math.random() * (max - min + 1)) + min;
  return n >= 1000 ? `${(n / 1000).toFixed(n % 1000 >= 100 ? 1 : 0)}K` : String(n);
}

/**
 * 1. PRINT REALISTA DO X / TWITTER (DARK MODE - fiel à imagem 1)
 */
async function gerarPrintTweet({
  nome = 'Usuário',
  arroba = '@usuario',
  texto = '',
  local = '',
  fotoBuf = null,
  avatarBuf = null,
  avatarUrl = null,
  verificado = true,
  hora = null,
  views = null,
  replies = null,
  retweets = null,
  likes = null,
  saves = null
}) {
  const w = 820;
  const textoLimpo = normalizarTextoBanner(texto, 230);
  const linhas = quebrarLinhas(textoLimpo, 38, 5);
  const temFoto = Boolean(fotoBuf);
  const textoY = 178;
  const fotoY = textoY + linhas.length * 42 + 16;
  const fotoH = temFoto ? 440 : 0;
  const rodapeY = temFoto ? fotoY + fotoH + 46 : textoY + linhas.length * 42 + 44;
  const h = rodapeY + 92;

  const avatarUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const fotoUri = fotoBuf ? bufferToDataUri(fotoBuf) : null;
  const nomeLimpo = normalizarTextoBanner(nome, 24);
  const arrobaLimpo = normalizarTextoBanner(arroba.startsWith('@') ? arroba : `@${arroba}`, 26);

  const agora = new Date();
  const mes = agora.toLocaleString('en-US', { month: 'short' });
  const horaPadrao = `${agora.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })} · ${mes} ${agora.getDate()}, ${agora.getFullYear()}`;
  const dataStr = hora || horaPadrao;
  const localStr = local ? ` · ${normalizarTextoBanner(local, 22)}` : '';

  const vViews = views || numAleatorioK(12000, 290000);
  const vRep = replies || String(Math.floor(Math.random() * 880 + 45));
  const vRt = retweets || String(Math.floor(Math.random() * 950 + 60));
  const vLik = likes || numAleatorioK(2500, 68000);
  const vSav = saves || String(Math.floor(Math.random() * 420 + 18));

  const badgeX = Math.min(w - 110, 128 + nomeLimpo.length * 15);

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <clipPath id="twAv"><circle cx="70" cy="70" r="36" /></clipPath>
    <clipPath id="twImg"><rect x="34" y="${fotoY}" width="${w - 68}" height="${fotoH}" rx="22" ry="22" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="#000000" />
  ${avatarUri
    ? `<image href="${avatarUri}" x="34" y="34" width="72" height="72" clip-path="url(#twAv)" preserveAspectRatio="xMidYMid slice" />`
    : `<circle cx="70" cy="70" r="36" fill="#1d9bf0" /><text x="70" y="82" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans" font-size="30" font-weight="bold">${esc(nomeLimpo[0] || 'X')}</text>`}

  <text x="122" y="64" fill="#f7f9f9" font-family="DejaVu Sans, sans-serif" font-size="27" font-weight="bold">${esc(nomeLimpo)}</text>
  ${verificado ? `<circle cx="${badgeX}" cy="55" r="11" fill="#1d9bf0" /><text x="${badgeX}" y="60" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans" font-size="14" font-weight="bold">✓</text>` : ''}
  <text x="122" y="96" fill="#71767b" font-family="DejaVu Sans, sans-serif" font-size="22">${esc(arrobaLimpo)}</text>

  <text x="${w - 68}" y="76" fill="#e7e9ea" font-family="DejaVu Sans, sans-serif" font-size="42" font-weight="bold">X</text>

  ${linhas.map((l, i) => destacarMencoesSvg(l, 34, textoY + i * 42, '#f7f9f9', '#1d9bf0', 31)).join('\n  ')}

  ${fotoUri ? `<image href="${fotoUri}" x="34" y="${fotoY}" width="${w - 68}" height="${fotoH}" clip-path="url(#twImg)" preserveAspectRatio="xMidYMid slice" />
  <rect x="34" y="${fotoY}" width="${w - 68}" height="${fotoH}" rx="22" fill="none" stroke="#2f3336" stroke-width="2" />` : ''}

  <text x="34" y="${rodapeY}" fill="#71767b" font-family="DejaVu Sans, sans-serif" font-size="21">${esc(dataStr)}${esc(localStr)} · <tspan fill="#f7f9f9" font-weight="bold">${esc(vViews)}</tspan> Views</text>
  <line x1="34" y1="${rodapeY + 22}" x2="${w - 34}" y2="${rodapeY + 22}" stroke="#2f3336" stroke-width="1.5" />

  <text x="48" y="${rodapeY + 64}" fill="#71767b" font-family="DejaVu Sans" font-size="22">○ ${esc(vRep)}</text>
  <text x="215" y="${rodapeY + 64}" fill="#71767b" font-family="DejaVu Sans" font-size="22">⇄ ${esc(vRt)}</text>
  <text x="385" y="${rodapeY + 64}" fill="#71767b" font-family="DejaVu Sans" font-size="22">♡ ${esc(vLik)}</text>
  <text x="565" y="${rodapeY + 64}" fill="#71767b" font-family="DejaVu Sans" font-size="22">▣ ${esc(vSav)}</text>
  <text x="${w - 66}" y="${rodapeY + 64}" fill="#71767b" font-family="DejaVu Sans" font-size="22">↗</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 2. PRINT REALISTA DE POST DO INSTAGRAM (LIGHT MODE - fiel à imagem 4)
 */
async function gerarPrintInstaPost({
  username = 'theofficialchloebourgeois',
  local = 'Paris, França',
  legenda = '',
  fotoBuf = null,
  avatarBuf = null,
  avatarUrl = null,
  likes = null,
  verificado = true
}) {
  const w = 800;
  const imgH = 740;
  const userLimpo = normalizarTextoBanner(username, 28).replace(/\s+/g, '.').toLowerCase();
  const localLimpo = local ? normalizarTextoBanner(local, 36) : '';
  const legLimpa = normalizarTextoBanner(legenda, 210);
  const linhas = quebrarLinhas(`${userLimpo}  ${legLimpa}`, 46, 4);
  const likesStr = likes || Number(Math.floor(Math.random() * 180000 + 8500)).toLocaleString('en-US');
  const h = 92 + imgH + 108 + linhas.length * 32 + 34;

  const avatarUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const fotoUri = fotoBuf ? bufferToDataUri(fotoBuf) : null;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <clipPath id="igAv"><circle cx="48" cy="46" r="24" /></clipPath>
    <linearGradient id="igRing" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#feda75"/><stop offset="50%" stop-color="#d62976"/><stop offset="100%" stop-color="#4f5bd5"/>
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="#ffffff" />
  <circle cx="48" cy="46" r="27" fill="none" stroke="url(#igRing)" stroke-width="3" />
  ${avatarUri
    ? `<image href="${avatarUri}" x="24" y="22" width="48" height="48" clip-path="url(#igAv)" preserveAspectRatio="xMidYMid slice" />`
    : `<circle cx="48" cy="46" r="24" fill="#d62976" /><text x="48" y="54" text-anchor="middle" fill="#fff" font-size="22" font-weight="bold" font-family="DejaVu Sans">${esc(userLimpo[0]?.toUpperCase() || 'I')}</text>`}

  <text x="88" y="${localLimpo ? 42 : 53}" fill="#262626" font-family="DejaVu Sans" font-size="23" font-weight="bold">${esc(userLimpo)}</text>
  ${verificado ? `<circle cx="${98 + userLimpo.length * 13}" cy="${localLimpo ? 34 : 45}" r="9" fill="#0095f6" /><text x="${98 + userLimpo.length * 13}" y="${localLimpo ? 38 : 49}" text-anchor="middle" fill="#fff" font-size="11" font-weight="bold">✓</text>` : ''}
  ${localLimpo ? `<text x="88" y="68" fill="#737373" font-family="DejaVu Sans" font-size="17">${esc(localLimpo)}</text>` : ''}
  <text x="${w - 40}" y="54" fill="#262626" font-family="DejaVu Sans" font-size="28" font-weight="bold">⋮</text>

  ${fotoUri
    ? `<image href="${fotoUri}" x="0" y="92" width="${w}" height="${imgH}" preserveAspectRatio="xMidYMid slice" />`
    : `<rect x="0" y="92" width="${w}" height="${imgH}" fill="#12141a" /><text x="${w / 2}" y="${92 + imgH / 2}" text-anchor="middle" fill="#94a3b8" font-family="DejaVu Sans" font-size="26">Responda uma foto com !instapost</text>`}

  <text x="26" y="${92 + imgH + 46}" fill="#262626" font-family="DejaVu Sans" font-size="36">♡   ○   ➢</text>
  <text x="${w - 58}" y="${92 + imgH + 46}" fill="#262626" font-family="DejaVu Sans" font-size="32">▣</text>
  <text x="26" y="${92 + imgH + 88}" fill="#262626" font-family="DejaVu Sans" font-size="23" font-weight="bold">${esc(likesStr)} likes</text>
  ${linhas.map((l, i) => {
    if (i === 0 && l.startsWith(userLimpo)) {
      const resto = l.slice(userLimpo.length);
      return `<text x="26" y="${92 + imgH + 124}" fill="#262626" font-family="DejaVu Sans" font-size="22"><tspan font-weight="bold">${esc(userLimpo)}</tspan>${esc(resto)}</text>`;
    }
    return `<text x="26" y="${92 + imgH + 124 + i * 32}" fill="#262626" font-family="DejaVu Sans" font-size="22">${esc(l)}</text>`;
  }).join('\n  ')}
</svg>`;
  return svgToPng(svg);
}

/**
 * 3. PRINT REALISTA DE DM / CHAT (DARK MODE - fiel à imagem 5)
 */
async function gerarPrintDM({
  nome = 'Mamãe querida~',
  arroba = '@Tomoe.tsurugi.0',
  seguidores = '83K Followers',
  entrada = 'Joined Novembro 2026',
  msgEsq = 'Não quero você perto da minha filha!',
  msgDir = 'Tarde demais',
  horaEsq = '13:00 PM',
  horaDir = '13:01 PM',
  avatarBuf = null,
  avatarUrl = null,
  verificado = true
}) {
  const w = 720, h = 1040;
  const avatarUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const nomeLimpo = normalizarTextoBanner(nome, 22);
  const arrobaLimpo = normalizarTextoBanner(arroba.startsWith('@') ? arroba : `@${arroba}`, 24);
  const lEsq = quebrarLinhas(normalizarTextoBanner(msgEsq, 120), 25, 4);
  const lDir = quebrarLinhas(normalizarTextoBanner(msgDir, 120), 22, 4);
  const hEsq = lEsq.length * 34 + 38;
  const hDir = lDir.length * 34 + 38;
  const yDirBox = 550 + hEsq + 64;
  const badgeX = Math.min(w - 150, 194 + nomeLimpo.length * 14);

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
  <defs><clipPath id="dmAv"><circle cx="136" cy="60" r="32" /></clipPath></defs>
  <rect width="${w}" height="${h}" fill="#000000" />
  <circle cx="50" cy="60" r="24" fill="#121417" stroke="#26292e" stroke-width="1.5" />
  <text x="50" y="69" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans" font-size="24">&lt;</text>

  ${avatarUri
    ? `<image href="${avatarUri}" x="104" y="28" width="64" height="64" clip-path="url(#dmAv)" preserveAspectRatio="xMidYMid slice" />`
    : `<circle cx="136" cy="60" r="32" fill="#1d9bf0" /><text x="136" y="70" text-anchor="middle" fill="#fff" font-size="26" font-weight="bold" font-family="DejaVu Sans">${esc(nomeLimpo[0] || 'M')}</text>`}

  <text x="184" y="54" fill="#ffffff" font-family="DejaVu Sans" font-size="25" font-weight="bold">${esc(nomeLimpo)}</text>
  ${verificado ? `<circle cx="${badgeX}" cy="46" r="10" fill="#1d9bf0" /><text x="${badgeX}" y="50" text-anchor="middle" fill="#fff" font-size="12" font-weight="bold">✓</text>` : ''}
  <text x="184" y="84" fill="#71767b" font-family="DejaVu Sans" font-size="20">${esc(arrobaLimpo)}</text>
  <text x="${w - 114}" y="68" fill="#ffffff" font-family="DejaVu Sans" font-size="25">☎   ▣</text>

  <text x="${w / 2}" y="200" text-anchor="middle" fill="#71767b" font-family="DejaVu Sans" font-size="24">${esc(normalizarTextoBanner(entrada, 32))}</text>
  <text x="${w / 2}" y="255" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans" font-size="25" font-weight="bold">${esc(normalizarTextoBanner(seguidores, 24))}</text>
  <rect x="${w / 2 - 118}" y="290" width="236" height="64" rx="32" fill="#1c1f24" />
  <text x="${w / 2}" y="330" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans" font-size="24" font-weight="bold">View Profile</text>

  <text x="28" y="485" fill="#71767b" font-family="DejaVu Sans" font-size="21">${esc(horaEsq)}</text>
  <rect x="26" y="505" width="490" height="${hEsq}" rx="28" fill="#1c1f24" />
  ${lEsq.map((l, i) => `<text x="52" y="${548 + i * 34}" fill="#ffffff" font-family="DejaVu Sans" font-size="25">${esc(l)}</text>`).join('\n  ')}

  <text x="${w - 135}" y="${yDirBox - 18}" fill="#71767b" font-family="DejaVu Sans" font-size="21">${esc(horaDir)}</text>
  <rect x="${w - 404}" y="${yDirBox}" width="378" height="${hDir}" rx="28" fill="#1d9bf0" />
  ${lDir.map((l, i) => `<text x="${w - 374}" y="${yDirBox + 42 + i * 34}" fill="#ffffff" font-family="DejaVu Sans" font-size="25">${esc(l)}</text>`).join('\n  ')}
  <text x="${w - 86}" y="${yDirBox + hDir + 36}" fill="#71767b" font-family="DejaVu Sans" font-size="21">Seen</text>

  <rect x="24" y="${h - 92}" width="64" height="64" rx="32" fill="#121417" stroke="#2f3336" />
  <text x="56" y="${h - 50}" text-anchor="middle" fill="#1d9bf0" font-size="34" font-family="DejaVu Sans">+</text>
  <rect x="106" y="${h - 92}" width="${w - 130}" height="64" rx="32" fill="#121417" stroke="#2f3336" />
  <text x="136" y="${h - 52}" fill="#71767b" font-family="DejaVu Sans" font-size="24">Message</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 4. PRINT REALISTA DE STORY DO INSTAGRAM (9:16 VERTICAL)
 */
async function gerarPrintStory({
  username = 'ladyblog.paris',
  local = 'Torre Eiffel · Paris',
  texto = '',
  fotoBuf = null,
  avatarBuf = null,
  avatarUrl = null
}) {
  const w = 720, h = 1280;
  const avatarUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const fotoUri = fotoBuf ? bufferToDataUri(fotoBuf) : null;
  const userLimpo = normalizarTextoBanner(username, 24).replace(/\s+/g, '.').toLowerCase();
  const localLimpo = local ? normalizarTextoBanner(local, 28) : '';
  const linhas = texto ? quebrarLinhas(normalizarTextoBanner(texto, 150), 26, 4) : [];

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="stBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#140d2b"/><stop offset="50%" stop-color="#3b0764"/><stop offset="100%" stop-color="#831843"/>
    </linearGradient>
    <clipPath id="stAv"><circle cx="56" cy="86" r="24" /></clipPath>
  </defs>
  ${fotoUri
    ? `<image href="${fotoUri}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" /><rect width="${w}" height="${h}" fill="#000000" fill-opacity="0.22" />`
    : `<rect width="${w}" height="${h}" fill="url(#stBg)" />`}

  <rect x="20" y="26" width="${w - 40}" height="5" rx="3" fill="#ffffff" fill-opacity="0.35" />
  <rect x="20" y="26" width="${Math.round((w - 40) * 0.62)}" height="5" rx="3" fill="#ffffff" />

  ${avatarUri
    ? `<image href="${avatarUri}" x="32" y="62" width="48" height="48" clip-path="url(#stAv)" preserveAspectRatio="xMidYMid slice" />`
    : `<circle cx="56" cy="86" r="24" fill="#ec4899" />`}
  <text x="94" y="94" fill="#ffffff" font-family="DejaVu Sans" font-size="24" font-weight="bold">${esc(userLimpo)}  <tspan fill="#d1d5db" font-weight="normal">2 h</tspan></text>
  <text x="${w - 48}" y="96" fill="#ffffff" font-family="DejaVu Sans" font-size="30" font-weight="bold">⋮</text>

  ${localLimpo ? `<rect x="${w / 2 - 205}" y="210" width="410" height="56" rx="16" fill="#ffffff" fill-opacity="0.93" />
  <text x="${w / 2}" y="246" text-anchor="middle" fill="#e1306c" font-family="DejaVu Sans" font-size="22" font-weight="bold">◎ ${esc(localLimpo.toUpperCase())}</text>` : ''}

  ${linhas.length ? `<rect x="56" y="870" width="${w - 112}" height="${linhas.length * 44 + 44}" rx="22" fill="#000000" fill-opacity="0.62" />
  ${linhas.map((l, i) => `<text x="${w / 2}" y="${918 + i * 44}" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans" font-size="28" font-weight="bold">${esc(l)}</text>`).join('\n  ')}` : ''}

  <rect x="26" y="${h - 94}" width="${w - 154}" height="62" rx="31" fill="none" stroke="#ffffff" stroke-opacity="0.82" stroke-width="2" />
  <text x="58" y="${h - 55}" fill="#ffffff" font-family="DejaVu Sans" font-size="22">Enviar mensagem...</text>
  <text x="${w - 108}" y="${h - 52}" fill="#ffffff" font-family="DejaVu Sans" font-size="34">♡  ➢</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 5. PRINT DE PLANTÃO TVi PARIS (NOTÍCIAS URGENTES EM IMAGEM)
 */
async function gerarPrintPlantaoParis({
  manchete = 'ALERTA DE ULTRAKUMA NA TORRE EIFFEL!',
  subtitulo = 'Nadja Chamack ao vivo pela TVi Paris — Heróis mobilizados agora!',
  fotoBuf = null
}) {
  const w = 960, h = 540;
  const fotoUri = fotoBuf ? bufferToDataUri(fotoBuf) : null;
  const lManchete = quebrarLinhas(normalizarTextoBanner(manchete, 90).toUpperCase(), 32, 2);
  const subLimpo = normalizarTextoBanner(subtitulo, 78);

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="tviBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0f172a"/><stop offset="55%" stop-color="#1e1b4b"/><stop offset="100%" stop-color="#4c1d95"/>
    </linearGradient>
  </defs>
  ${fotoUri
    ? `<image href="${fotoUri}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice" /><rect width="${w}" height="${h}" fill="#020617" fill-opacity="0.42" />`
    : `<rect width="${w}" height="${h}" fill="url(#tviBg)" />`}

  <rect x="28" y="26" width="160" height="44" rx="8" fill="#dc2626" />
  <text x="108" y="55" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans" font-size="21" font-weight="bold">● AO VIVO</text>
  <rect x="${w - 186}" y="26" width="158" height="44" rx="8" fill="#1d4ed8" />
  <text x="${w - 107}" y="55" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans" font-size="21" font-weight="bold">TVi PARIS</text>

  <rect x="0" y="${h - 175}" width="${w}" height="175" fill="#090d1a" fill-opacity="0.92" />
  <rect x="0" y="${h - 175}" width="${w}" height="6" fill="#dc2626" />
  <rect x="28" y="${h - 156}" width="250" height="32" rx="6" fill="#dc2626" />
  <text x="153" y="${h - 134}" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans" font-size="16" font-weight="bold">PLANTÃO URGENTE · PARIS</text>
  ${lManchete.map((l, i) => `<text x="28" y="${h - 86 + i * 36}" fill="#ffffff" font-family="DejaVu Sans" font-size="31" font-weight="bold">${esc(l)}</text>`).join('\n  ')}
  <text x="28" y="${h - 18}" fill="#93c5fd" font-family="DejaVu Sans" font-size="19">${esc(subLimpo)}</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 6. PRINT DE PERFIL DO INSTAGRAM (DARK MODE)
 */
async function gerarPrintPerfilIG({
  username = 'luka.couffaine.rp',
  nome = 'Luka Couffaine',
  bio = 'A música sempre revela o que as palavras escondem.',
  posts = '42',
  seguidores = '18.4K',
  seguindo = '210',
  avatarBuf = null,
  avatarUrl = null
}) {
  const w = 780, h = 560;
  const avatarUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const userLimpo = normalizarTextoBanner(username, 26).replace(/\s+/g, '.').toLowerCase();
  const nomeLimpo = normalizarTextoBanner(nome, 28);
  const lBio = quebrarLinhas(normalizarTextoBanner(bio, 130), 46, 3);

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <clipPath id="pigAv"><circle cx="110" cy="180" r="68" /></clipPath>
    <linearGradient id="pigRing" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#feda75"/><stop offset="50%" stop-color="#d62976"/><stop offset="100%" stop-color="#4f5bd5"/>
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="#000000" />
  <text x="36" y="64" fill="#ffffff" font-family="DejaVu Sans" font-size="29" font-weight="bold">${esc(userLimpo)}</text>
  <circle cx="${46 + userLimpo.length * 16}" cy="54" r="11" fill="#0095f6" />
  <text x="${46 + userLimpo.length * 16}" y="59" text-anchor="middle" fill="#fff" font-size="14" font-weight="bold">✓</text>
  <text x="${w - 50}" y="64" fill="#ffffff" font-family="DejaVu Sans" font-size="30">☰</text>

  <circle cx="110" cy="180" r="74" fill="none" stroke="url(#pigRing)" stroke-width="5" />
  ${avatarUri
    ? `<image href="${avatarUri}" x="42" y="112" width="136" height="136" clip-path="url(#pigAv)" preserveAspectRatio="xMidYMid slice" />`
    : `<circle cx="110" cy="180" r="68" fill="#1e293b" /><text x="110" y="200" text-anchor="middle" fill="#fff" font-size="48" font-weight="bold" font-family="DejaVu Sans">${esc(nomeLimpo[0] || 'U')}</text>`}

  <text x="305" y="172" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans" font-size="28" font-weight="bold">${esc(posts)}</text>
  <text x="305" y="204" text-anchor="middle" fill="#a8a8a8" font-family="DejaVu Sans" font-size="20">posts</text>
  <text x="475" y="172" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans" font-size="28" font-weight="bold">${esc(seguidores)}</text>
  <text x="475" y="204" text-anchor="middle" fill="#a8a8a8" font-family="DejaVu Sans" font-size="20">followers</text>
  <text x="655" y="172" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans" font-size="28" font-weight="bold">${esc(seguindo)}</text>
  <text x="655" y="204" text-anchor="middle" fill="#a8a8a8" font-family="DejaVu Sans" font-size="20">following</text>

  <text x="36" y="302" fill="#ffffff" font-family="DejaVu Sans" font-size="24" font-weight="bold">${esc(nomeLimpo)}</text>
  ${lBio.map((l, i) => `<text x="36" y="${338 + i * 32}" fill="#e2e8f0" font-family="DejaVu Sans" font-size="21">${esc(l)}</text>`).join('\n  ')}

  <rect x="36" y="${h - 92}" width="340" height="54" rx="12" fill="#0095f6" />
  <text x="206" y="${h - 57}" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans" font-size="22" font-weight="bold">Follow</text>
  <rect x="394" y="${h - 92}" width="350" height="54" rx="12" fill="#262626" />
  <text x="569" y="${h - 57}" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans" font-size="22" font-weight="bold">Message</text>
</svg>`;
  return svgToPng(svg);
}

module.exports = {
  gerarPrintTweet,
  gerarPrintInstaPost,
  gerarPrintDM,
  gerarPrintStory,
  gerarPrintPlantaoParis,
  gerarPrintPerfilIG
};
