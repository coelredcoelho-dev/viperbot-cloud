const fs = require('fs');
const path = require('path');
const { svgToPng, escRich, urlToDataUri, bufferToDataUri } = require('./graphics');

const TIERS_DIR = path.join(__dirname, '..', 'assets', 'd20_tiers');

const TIER_META = {
  crit_fail: { file: 'tier_1_crit_fail.jpg', acc: '#ef4444', hi: '#fca5a5', dark: '#450a0a', mid: '#991b1b', label: 'FALHA CRITICA · DESASTRE' },
  fail:      { file: 'tier_2_fail.jpg',      acc: '#f97316', hi: '#fdba74', dark: '#431407', mid: '#9a3412', label: 'FALHA · NAO DEU CERTO' },
  partial:   { file: 'tier_3_partial.jpg',   acc: '#facc15', hi: '#fef08a', dark: '#422006', mid: '#854d0e', label: 'SUCESSO PARCIAL · COM CUSTO' },
  clean:     { file: 'tier_4_clean.jpg',     acc: '#34d399', hi: '#a7f3d0', dark: '#022c22', mid: '#0f766e', label: 'SUCESSO LIMPO · PERFEITO' },
  crit_win:  { file: 'tier_5_crit_win.jpg',  acc: '#facc15', hi: '#f9a8d4', dark: '#2e1065', mid: '#7e22ce', label: 'SUCESSO CRITICO · LENDARIO!' }
};

const tierUriCache = new Map();
function getTierBgUri(faixaKey) {
  const meta = TIER_META[faixaKey] || TIER_META.partial;
  if (tierUriCache.has(meta.file)) return tierUriCache.get(meta.file);
  const fp = path.join(TIERS_DIR, meta.file);
  if (fs.existsSync(fp)) {
    const uri = `data:image/jpeg;base64,${fs.readFileSync(fp).toString('base64')}`;
    tierUriCache.set(meta.file, uri);
    return uri;
  }
  return '';
}

function quebrarLinhasSimples(txt, maxChars = 34, maxLinhas = 3) {
  const palavras = String(txt || '').replace(/\s+/g, ' ').trim().split(' ');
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
  if (linhas.length === maxLinhas && palavras.join(' ').length > linhas.join(' ').length) {
    linhas[maxLinhas - 1] = linhas[maxLinhas - 1].slice(0, maxChars - 3) + '...';
  }
  return linhas;
}

/**
 * CAMINHO B: Combina o card-base ultra detalhado da faixa com o Icosaedro D20 gigante
 * desenhado em alta resolução com o número exato (1 a 20) + Avatar + Selo Anti-Apelação!
 */
async function gerarCardD20V63({
  numero = 20,
  faixaKey = 'clean',
  vereditoCurto = 'DEU CERTO!',
  nomeJogador = 'Jogador',
  personagem = 'Portador',
  acao = 'Ação na cena',
  ehExtrema = false,
  modoExtra = '',
  avatarUrl = null,
  avatarBuf = null
}) {
  const w = 960, h = 540;
  const meta = TIER_META[faixaKey] || TIER_META.partial;
  const bgUri = getTierBgUri(faixaKey);

  let avUri = null;
  if (avatarBuf) avUri = bufferToDataUri(avatarBuf);
  else if (avatarUrl) {
    try { avUri = await Promise.race([urlToDataUri(avatarUrl), new Promise(r => setTimeout(() => r(null), 1500))]); } catch {}
  }

  // Coordenadas do Icosaedro D20 gigante (centro em cx=210, cy=275, raio externo=130)
  const cx = 210, cy = 275;
  const numStr = String(numero);
  const fontSizeNum = numStr.length >= 2 ? 84 : 96;

  const linhasAcao = quebrarLinhasSimples(acao, 34, 3);
  const acaoSvg = linhasAcao.map((ln, i) =>
    `<text x="436" y="${268 + i * 32}" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="21" font-weight="bold">${escRich(ln)}</text>`
  ).join('\n');

  const tagModo = modoExtra
    ? `<rect x="414" y="138" width="230" height="30" rx="15" fill="${meta.acc}" fill-opacity="0.25" stroke="${meta.acc}" stroke-width="1.6"/>
       <text x="529" y="158" text-anchor="middle" fill="${meta.hi}" font-family="DejaVu Sans, sans-serif" font-size="13" font-weight="bold">${escRich(modoExtra.toUpperCase())}</text>`
    : '';

  const tagExtrema = ehExtrema
    ? `<rect x="656" y="138" width="256" height="30" rx="15" fill="#dc2626" fill-opacity="0.40" stroke="#f87171" stroke-width="1.6"/>
       <text x="784" y="158" text-anchor="middle" fill="#fecaca" font-family="DejaVu Sans, sans-serif" font-size="13" font-weight="bold">ACAO EXTREMA (EXIGE 18-20)</text>`
    : '';

  const avatarSvg = avUri
    ? `<defs><clipPath id="d20AvClip"><circle cx="468" cy="84" r="34"/></clipPath></defs>
       <circle cx="468" cy="84" r="38" fill="${meta.acc}" fill-opacity="0.35" stroke="${meta.hi}" stroke-width="2.5"/>
       <image href="${avUri}" x="434" y="50" width="68" height="68" preserveAspectRatio="xMidYMid slice" clip-path="url(#d20AvClip)"/>`
    : `<circle cx="468" cy="84" r="36" fill="${meta.mid}" stroke="${meta.hi}" stroke-width="2.5"/>
       <text x="468" y="95" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="28" font-weight="bold">${escRich((personagem || 'P')[0].toUpperCase())}</text>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="d20Face" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${meta.hi}" stop-opacity="0.95"/>
      <stop offset="48%" stop-color="${meta.acc}"/>
      <stop offset="100%" stop-color="${meta.mid}"/>
    </linearGradient>
    <linearGradient id="d20Facet1" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${meta.mid}"/>
      <stop offset="100%" stop-color="${meta.dark}"/>
    </linearGradient>
  </defs>

  ${bgUri ? `<image href="${bgUri}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/>` : `<rect width="${w}" height="${h}" fill="${meta.dark}"/>`}

  <!-- D20 ICOSAEDRO 3D FACETADO GIGANTE A ESQUERDA -->
  <g transform="translate(${cx}, ${cy})">
    <!-- Sombra e halo externo -->
    <polygon points="0,-136 118,-68 118,68 0,136 -118,68 -118,-68" fill="#000000" fill-opacity="0.52" transform="translate(6, 10)"/>
    <polygon points="0,-134 116,-67 116,67 0,134 -116,67 -116,-67" fill="url(#d20Facet1)" stroke="${meta.hi}" stroke-width="4.5"/>

    <!-- Facetas laterais geometricas -->
    <polygon points="0,-134 116,-67 74,-44" fill="${meta.mid}" fill-opacity="0.88" stroke="${meta.hi}" stroke-width="1.8"/>
    <polygon points="0,-134 -116,-67 -74,-44" fill="${meta.acc}" fill-opacity="0.45" stroke="${meta.hi}" stroke-width="1.8"/>
    <polygon points="116,-67 116,67 74,-44" fill="${meta.dark}" fill-opacity="0.85" stroke="${meta.hi}" stroke-width="1.8"/>
    <polygon points="-116,-67 -116,67 -74,-44" fill="${meta.mid}" fill-opacity="0.72" stroke="${meta.hi}" stroke-width="1.8"/>
    <polygon points="116,67 0,134 0,88" fill="${meta.dark}" fill-opacity="0.92" stroke="${meta.hi}" stroke-width="1.8"/>
    <polygon points="-116,67 0,134 0,88" fill="${meta.mid}" fill-opacity="0.80" stroke="${meta.hi}" stroke-width="1.8"/>
    <polygon points="116,67 0,88 74,-44" fill="${meta.mid}" fill-opacity="0.65" stroke="${meta.hi}" stroke-width="1.8"/>
    <polygon points="-116,67 0,88 -74,-44" fill="${meta.acc}" fill-opacity="0.35" stroke="${meta.hi}" stroke-width="1.8"/>

    <!-- Triangulo central luminoso onde brilha o numero -->
    <polygon points="0,-84 74,-44 0,88" fill="url(#d20Face)" fill-opacity="0.90" stroke="#ffffff" stroke-opacity="0.75" stroke-width="2.2"/>
    <polygon points="0,-84 -74,-44 0,88" fill="url(#d20Face)" fill-opacity="0.96" stroke="#ffffff" stroke-opacity="0.75" stroke-width="2.2"/>
    <polygon points="-74,-44 74,-44 0,88" fill="url(#d20Face)" stroke="#ffffff" stroke-width="3"/>

    <!-- Numero Gigante 1..20 com sombra nitida -->
    <text x="3" y="25" text-anchor="middle" fill="#000000" fill-opacity="0.65" font-family="DejaVu Sans, sans-serif" font-size="${fontSizeNum}" font-weight="bold">${numStr}</text>
    <text x="0" y="22" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="${fontSizeNum}" font-weight="bold">${numStr}</text>
  </g>

  <!-- Pill de nota embaixo do D20 -->
  <rect x="92" y="438" width="236" height="44" rx="22" fill="#000000" fill-opacity="0.68" stroke="${meta.acc}" stroke-width="2.4"/>
  <text x="210" y="466" text-anchor="middle" fill="${meta.hi}" font-family="DejaVu Sans, sans-serif" font-size="18" font-weight="bold">RESULTADO: ${numStr} / 20</text>

  <!-- PAINEL DIREITO: JOGADOR + ACAO + VEREDITO -->
  <rect x="394" y="36" width="532" height="468" rx="22" fill="#000000" fill-opacity="0.58" stroke="${meta.acc}" stroke-opacity="0.65" stroke-width="2"/>

  ${avatarSvg}
  <text x="520" y="74" fill="${meta.hi}" font-family="DejaVu Sans, sans-serif" font-size="15" font-weight="bold" letter-spacing="1.5">MESA DE DADOS  ·  DESTINO D20</text>
  <text x="520" y="106" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="25" font-weight="bold">${escRich(String(personagem || nomeJogador).slice(0, 26))}</text>

  ${tagModo}
  ${tagExtrema}

  <!-- Caixa da Acao Declarada -->
  <rect x="414" y="186" width="492" height="170" rx="16" fill="#ffffff" fill-opacity="0.06" stroke="#ffffff" stroke-opacity="0.16"/>
  <text x="436" y="218" fill="${meta.hi}" font-family="DejaVu Sans, sans-serif" font-size="14" font-weight="bold" letter-spacing="1">ACAO DECLARADA NA CENA:</text>
  ${acaoSvg}

  <!-- Barra de Veredito & Faixa -->
  <rect x="414" y="376" width="492" height="72" rx="16" fill="${meta.acc}" fill-opacity="0.24" stroke="${meta.acc}" stroke-width="2.2"/>
  <text x="660" y="407" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="22" font-weight="bold">${escRich(meta.label)}</text>
  <text x="660" y="434" text-anchor="middle" fill="${meta.hi}" font-family="DejaVu Sans, sans-serif" font-size="15" font-weight="bold">${escRich(vereditoCurto.slice(0, 52))}</text>

  <text x="904" y="492" text-anchor="end" fill="${meta.hi}" fill-opacity="0.82" font-family="DejaVu Sans, sans-serif" font-size="13" font-weight="bold">VIPERSUN v63 · SALA DO DADO D20</text>
</svg>`;

  return svgToPng(svg, { natal: false });
}

/**
 * CARD COMICO DO MEME "BATER COXA / BATENDO COXA" (TORNADO & VENTANIA!)
 */
async function gerarCardBaterCoxaV63({
  nome = 'Membro',
  alvoNome = '',
  velocidadeKmh = 320,
  escalaEF = 'EF4',
  estrago = 'Levantou um tornado no meio da praia!',
  avatarUrl = null
}) {
  const w = 960, h = 460;
  let avUri = null;
  if (avatarUrl) {
    try { avUri = await Promise.race([urlToDataUri(avatarUrl), new Promise(r => setTimeout(() => r(null), 1300))]); } catch {}
  }
  const pct = Math.min(100, Math.round((velocidadeKmh / 500) * 100));
  const barW = Math.max(20, Math.round((pct / 100) * 560));
  const linhas = quebrarLinhasSimples(estrago, 42, 2);
  const estSvg = linhas.map((l, i) => `<text x="300" y="${296 + i * 30}" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="20" font-weight="bold">${escRich(l)}</text>`).join('\n');

  const avSvg = avUri
    ? `<defs><clipPath id="bcAvClip"><circle cx="150" cy="240" r="88"/></clipPath></defs>
       <circle cx="150" cy="240" r="95" fill="#facc15" fill-opacity="0.3" stroke="#fde047" stroke-width="5"/>
       <image href="${avUri}" x="62" y="152" width="176" height="176" preserveAspectRatio="xMidYMid slice" clip-path="url(#bcAvClip)"/>`
    : `<circle cx="150" cy="240" r="90" fill="#ea580c" stroke="#fde047" stroke-width="5"/>
       <text x="150" y="264" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="68" font-weight="bold">${escRich((nome || 'M')[0].toUpperCase())}</text>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="bcBg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#431407"/>
      <stop offset="50%" stop-color="#9a3412"/>
      <stop offset="100%" stop-color="#0f172a"/>
    </linearGradient>
    <linearGradient id="bcBar" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#fde047"/>
      <stop offset="55%" stop-color="#f97316"/>
      <stop offset="100%" stop-color="#ef4444"/>
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" rx="26" fill="url(#bcBg)"/>
  <!-- Ondas de choque do vento -->
  <g fill="none" stroke="#fde047" stroke-opacity="0.28" stroke-width="4" stroke-linecap="round">
    <path d="M 40 90 Q 240 40 460 95 T 920 80"/>
    <path d="M 30 390 Q 280 340 520 395 T 930 375"/>
    <circle cx="150" cy="240" r="118" stroke-dasharray="18 12"/>
  </g>
  <rect x="20" y="20" width="${w - 40}" height="${h - 40}" rx="22" fill="none" stroke="#facc15" stroke-opacity="0.7" stroke-width="3.5"/>

  <rect x="44" y="38" width="${w - 88}" height="68" rx="16" fill="#000000" fill-opacity="0.52" stroke="#facc15" stroke-width="2"/>
  <text x="68" y="80" fill="#fde047" font-family="DejaVu Sans, sans-serif" font-size="25" font-weight="bold">ALERTA METEOROLOGICO · BATENDO COXA (${escRich(escalaEF)})</text>

  ${avSvg}

  <rect x="278" y="132" width="638" height="276" rx="18" fill="#000000" fill-opacity="0.48" stroke="#ffffff" stroke-opacity="0.16"/>
  <text x="300" y="168" fill="#fdba74" font-family="DejaVu Sans, sans-serif" font-size="15" font-weight="bold">EPICENTRO DO TORNADO:</text>
  <text x="300" y="200" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="24" font-weight="bold">${escRich(nome.slice(0, 26))}${alvoNome ? ` -> ${escRich(alvoNome.slice(0, 20))}` : ''}</text>

  <text x="300" y="232" fill="#fde047" font-family="DejaVu Sans, sans-serif" font-size="16" font-weight="bold">RAJADA DE VENTO: ${velocidadeKmh} KM/H  ·  ESCALA ${escRich(escalaEF)}</text>
  <rect x="300" y="244" width="560" height="20" rx="10" fill="#ffffff" fill-opacity="0.15"/>
  <rect x="300" y="244" width="${barW}" height="20" rx="10" fill="url(#bcBar)"/>

  ${estSvg}
  <text x="896" y="394" text-anchor="end" fill="#fde047" font-size="13" font-family="DejaVu Sans, sans-serif" font-weight="bold">VIPERSUN v63 · MEME BATENDO COXA</text>
</svg>`;
  return svgToPng(svg, { natal: false });
}

module.exports = {
  TIER_META,
  gerarCardD20V63,
  gerarCardBaterCoxaV63
};
