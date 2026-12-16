const path = require('path');
const fs = require('fs');
const { esc, normalizarTextoSvg, svgToPng, bufferToDataUri, urlToDataUri, fontSizeAuto } = require('./graphics');
const { buscarFotoEstaticaKwami } = require('./kwamiMedia');

function barraModernaSvg(x, y, w, h, pct, corBarra = '#a78bfa', corFundo = '#27272a') {
  const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
  const fillW = clamped > 0 ? Math.max(h, Math.round((w * clamped) / 100)) : 0;
  const r = Math.round(h / 2);
  return `
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${corFundo}" />
    ${fillW > 0 ? `<rect x="${x}" y="${y}" width="${fillW}" height="${h}" rx="${r}" fill="${corBarra}" />` : ''}
  `;
}

/**
 * 1. CARD NECESSIDADES DO KWAMI (Baseado exatamente na UI dark elegante da imagem enviada!)
 */
async function gerarCardKwamiNecessidades({ kw, st, portador }) {
  const w = 820, h = 980;
  let fotoUri = null;
  try {
    const fp = buscarFotoEstaticaKwami(kw?.id);
    if (fp && fs.existsSync(fp)) fotoUri = bufferToDataUri(fs.readFileSync(fp));
  } catch {}

  const fome = Math.max(0, Math.min(100, Number(st.fome ?? 35)));
  const saciedade = Math.max(0, Math.min(100, Number(st.saciedade ?? (100 - fome))));
  const energia = Math.max(0, Math.min(100, Number(st.energia ?? 80)));
  const sono = Math.max(0, Math.min(100, Number(st.sono ?? 45)));
  const hidratacao = Math.max(0, Math.min(100, Number(st.hidratacao ?? 70)));
  const conforto = Math.max(0, Math.min(100, Number(st.conforto ?? 55)));
  const felicidade = Math.max(0, Math.min(100, Number(st.felicidade ?? 80)));
  const vinculo = Math.max(0, Math.min(100, Number(st.vinculo ?? 50)));
  const humor = st.humor || 'Animado';
  const roupa = st.roupa || 'Natural';

  const barras = [
    { nome: 'Fome',       sub: 'Alimentação necessária',      val: fome,       cor: '#a78bfa' },
    { nome: 'Saciedade',  sub: 'Satisfação alimentar',        val: saciedade,  cor: '#8b5cf6' },
    { nome: 'Energia',    sub: 'Disposição para atividades',  val: energia,    cor: '#a855f7' },
    { nome: 'Sono',       sub: 'Necessidade de descanso',     val: sono,       cor: '#c084fc' },
    { nome: 'Hidratação', sub: 'Necessidade de água',         val: hidratacao, cor: '#818cf8' },
    { nome: 'Conforto',   sub: 'Bem-estar físico',            val: conforto,   cor: '#a78bfa' }
  ];

  const linhasBarras = barras.map((b, i) => {
    const y = 335 + i * 96;
    return `
      <text x="64" y="${y}" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="24" font-weight="bold">${esc(b.nome)}</text>
      <text x="${w - 64}" y="${y}" text-anchor="end" fill="#a1a1aa" font-family="DejaVu Sans, sans-serif" font-size="22" font-weight="bold">${b.val}%</text>
      ${barraModernaSvg(64, y + 14, w - 128, 16, b.val, b.cor, '#27272a')}
      <text x="64" y="${y + 52}" fill="#a1a1aa" font-family="DejaVu Sans, sans-serif" font-size="16">${esc(b.sub)}</text>
    `;
  }).join('\n');

  const avPart = fotoUri
    ? `<image href="${fotoUri}" x="56" y="48" width="128" height="128" preserveAspectRatio="xMidYMid slice" clip-path="url(#kwAvClip)" />`
    : `<circle cx="120" cy="112" r="64" fill="#2e1065" /><text x="120" y="132" text-anchor="middle" fill="#c084fc" font-family="DejaVu Sans, sans-serif" font-size="54" font-weight="bold">${esc((kw?.nome || 'K')[0].toUpperCase())}</text>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <clipPath id="kwAvClip"><circle cx="120" cy="112" r="64" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="#070709" />
  <rect x="20" y="20" width="${w - 40}" height="${h - 40}" rx="28" fill="#0d0d11" stroke="#27272a" stroke-width="2" />

  <!-- Header -->
  ${avPart}
  <circle cx="120" cy="112" r="64" fill="none" stroke="#a78bfa" stroke-width="4" />
  <text x="210" y="84" fill="#c4b5fd" font-family="DejaVu Sans, sans-serif" font-size="18" font-weight="bold">SISTEMA DE INTERAÇÃO · KWAMIS</text>
  <text x="210" y="128" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="36" font-weight="bold">${esc(kw?.nome || 'Kwami')} · ${esc(kw?.miraculous || 'Miraculous')}</text>
  <text x="210" y="162" fill="#a1a1aa" font-family="DejaVu Sans, sans-serif" font-size="18">Portador: ${esc(portador)}  •  Humor: ${esc(humor)}  •  Look: ${esc(roupa)}</text>

  <!-- Badges row -->
  <rect x="44" y="200" width="232" height="50" rx="14" fill="#18181b" stroke="#3f3f46" stroke-width="1.5" />
  <text x="160" y="232" text-anchor="middle" fill="#fde047" font-family="DejaVu Sans, sans-serif" font-size="18" font-weight="bold">★ Felicidade: ${felicidade}%</text>

  <rect x="294" y="200" width="232" height="50" rx="14" fill="#18181b" stroke="#3f3f46" stroke-width="1.5" />
  <text x="410" y="232" text-anchor="middle" fill="#4ade80" font-family="DejaVu Sans, sans-serif" font-size="18" font-weight="bold">♥ Vínculo: ${vinculo}%</text>

  <rect x="544" y="200" width="232" height="50" rx="14" fill="#18181b" stroke="#3f3f46" stroke-width="1.5" />
  <text x="660" y="232" text-anchor="middle" fill="#38bdf8" font-family="DejaVu Sans, sans-serif" font-size="18" font-weight="bold">★ ${esc((kw?.comida || 'Doce').slice(0, 14))}</text>

  <!-- Main Dark Box (Necessidades físicas) -->
  <rect x="40" y="272" width="${w - 80}" height="648" rx="22" fill="#111115" stroke="#27272a" stroke-width="2" />
  <text x="64" y="308" fill="#f4f4f5" font-family="DejaVu Sans, sans-serif" font-size="22" font-weight="bold">● Necessidades físicas</text>
  ${linhasBarras}

  <text x="${w / 2}" y="${h - 32}" text-anchor="middle" fill="#71717a" font-family="DejaVu Sans, sans-serif" font-size="14">Use !prepararrefeicao · !banhomagico · !hidratarkwami · !descansarkwami · !vestirkwami</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 2. CARD POLAROID DO KWAMI (!fotografarkwami)
 */
async function gerarCardKwamiPolaroid({ kw, st, portador, legenda = '' }) {
  const w = 720, h = 880;
  let fotoUri = null;
  try {
    const fp = buscarFotoEstaticaKwami(kw?.id);
    if (fp && fs.existsSync(fp)) fotoUri = bufferToDataUri(fs.readFileSync(fp));
  } catch {}

  const cap = normalizarTextoSvg(legenda || `${kw?.nome || 'Kwami'} posando com look ${st.roupa || 'natural'}!`).slice(0, 44);
  const dataStr = new Date().toLocaleDateString('pt-BR');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="polBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#1e1b4b" />
      <stop offset="100%" stop-color="#0f172a" />
    </linearGradient>
    <clipPath id="polImg"><rect x="64" y="64" width="592" height="570" rx="14" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#polBg)" />
  <rect x="34" y="34" width="${w - 68}" height="${h - 68}" rx="20" fill="#fafafa" />

  ${fotoUri
    ? `<image href="${fotoUri}" x="64" y="64" width="592" height="570" preserveAspectRatio="xMidYMid slice" clip-path="url(#polImg)" />`
    : `<rect x="64" y="64" width="592" height="570" rx="14" fill="#312e81" />
       <text x="360" y="370" text-anchor="middle" fill="#c4b5fd" font-family="DejaVu Sans, sans-serif" font-size="88" font-weight="bold">${esc((kw?.nome || 'KWAMI').toUpperCase())}</text>`}

  <!-- Tag de Look & Humor -->
  <rect x="82" y="82" width="250" height="42" rx="21" fill="#000000" fill-opacity="0.65" />
  <text x="207" y="109" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="18" font-weight="bold">★ ${esc((st.roupa || 'Natural').slice(0, 20))}</text>

  <rect x="468" y="82" width="170" height="42" rx="21" fill="#7c3aed" fill-opacity="0.9" />
  <text x="553" y="109" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="18" font-weight="bold">${esc((st.humor || 'Feliz').slice(0, 14))}</text>

  <!-- Polaroid Footer -->
  <text x="360" y="700" text-anchor="middle" fill="#18181b" font-family="DejaVu Sans, sans-serif" font-size="32" font-weight="bold">${esc(kw?.nome || 'Kwami')} · ${esc(kw?.miraculous || '')}</text>
  <text x="360" y="744" text-anchor="middle" fill="#52525b" font-family="DejaVu Sans, sans-serif" font-size="21" font-style="italic">"${esc(cap)}"</text>
  <text x="64" y="810" fill="#71717a" font-family="DejaVu Sans, sans-serif" font-size="17">Foto por: ${esc(portador.slice(0, 22))}</text>
  <text x="656" y="810" text-anchor="end" fill="#71717a" font-family="DejaVu Sans, sans-serif" font-size="17">${esc(dataStr)} · VIPERBOT</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 3. CARD CARTEIRA / BANCO / CIVILIZAÇÃO GOLDS (!golds, !saldo, !banco, !minhavida)
 */
async function gerarCardCarteiraGolds({ u, avatarUrl = null, classe = 'Cidadão', posicao = 1 }) {
  const w = 1020, h = 520;
  const avUri = await urlToDataUri(avatarUrl);
  const total = (u.carteira || 0) + (u.banco || 0) + (u.investido || 0) + (u.valorCasa || 0);
  const fmtG = (n) => Number(n || 0).toLocaleString('pt-BR') + ' G';
  const nome = normalizarTextoSvg(u.nome || 'Cidadão').slice(0, 24);
  const nSize = fontSizeAuto(nome, 36, 18, 22);

  const avPart = avUri
    ? `<image href="${avUri}" x="46" y="46" width="136" height="136" preserveAspectRatio="xMidYMid slice" clip-path="url(#gAv)" />`
    : `<circle cx="114" cy="114" r="68" fill="#78350f" /><text x="114" y="136" text-anchor="middle" fill="#fde047" font-family="DejaVu Sans, sans-serif" font-size="56" font-weight="bold">${esc(nome[0]?.toUpperCase() || 'G')}</text>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="goldBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#090d16" />
      <stop offset="55%" stop-color="#172554" />
      <stop offset="100%" stop-color="#1e1b4b" />
    </linearGradient>
    <clipPath id="gAv"><circle cx="114" cy="114" r="68" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#goldBg)" />
  <rect x="14" y="14" width="${w - 28}" height="${h - 28}" rx="24" fill="none" stroke="#facc15" stroke-width="4" />

  <!-- Top Header -->
  ${avPart}
  <circle cx="114" cy="114" r="68" fill="none" stroke="#facc15" stroke-width="5" />
  <text x="208" y="80" fill="#fde047" font-family="DejaVu Sans, sans-serif" font-size="18" font-weight="bold">BANCO CENTRAL · CIVILIZAÇÃO Comunidade  |  RANK #${posicao}</text>
  <text x="208" y="128" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="${nSize}" font-weight="bold">${esc(nome)}</text>
  <text x="208" y="164" fill="#93c5fd" font-family="DejaVu Sans, sans-serif" font-size="20" font-weight="bold">${esc(classe)}  •  ${esc((u.emprego || 'Estagiário').slice(0, 26))} (Nv.${u.nivelCargo || 1})</text>

  <!-- 3 Financial Boxes -->
  <rect x="44" y="208" width="294" height="104" rx="16" fill="#000000" fill-opacity="0.45" stroke="#4ade80" stroke-width="2" />
  <text x="64" y="242" fill="#86efac" font-family="DejaVu Sans, sans-serif" font-size="17" font-weight="bold">CARTEIRA (NA MÃO)</text>
  <text x="64" y="288" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="30" font-weight="bold">${esc(fmtG(u.carteira))}</text>

  <rect x="362" y="208" width="294" height="104" rx="16" fill="#000000" fill-opacity="0.45" stroke="#38bdf8" stroke-width="2" />
  <text x="382" y="242" fill="#7dd3fc" font-family="DejaVu Sans, sans-serif" font-size="17" font-weight="bold">BANCO + INVESTIDO</text>
  <text x="382" y="288" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="30" font-weight="bold">${esc(fmtG((u.banco || 0) + (u.investido || 0)))}</text>

  <rect x="680" y="208" width="296" height="104" rx="16" fill="#000000" fill-opacity="0.45" stroke="#facc15" stroke-width="2" />
  <text x="700" y="242" fill="#fde047" font-family="DejaVu Sans, sans-serif" font-size="17" font-weight="bold">PATRIMÔNIO TOTAL</text>
  <text x="700" y="288" fill="#facc15" font-family="DejaVu Sans, sans-serif" font-size="30" font-weight="bold">${esc(fmtG(total))}</text>

  <!-- Assets & Life -->
  <rect x="44" y="332" width="932" height="142" rx="16" fill="#ffffff" fill-opacity="0.06" stroke="#ffffff" stroke-opacity="0.16" />
  <text x="68" y="368" fill="#e2e8f0" font-family="DejaVu Sans, sans-serif" font-size="18" font-weight="bold">Casa: ${esc((u.casa || 'Quarto Alugado').slice(0, 26))}  |  Empresas: ${(u.empresas || []).length}  |  Veículos: ${(u.veiculos || []).length}  |  Itens: ${(u.itens || []).length}</text>

  <text x="68" y="408" fill="#cbd5e1" font-family="DejaVu Sans, sans-serif" font-size="16">Energia ${u.energia ?? 90}%</text>
  ${barraModernaSvg(68, 418, 260, 14, u.energia ?? 90, '#38bdf8')}

  <text x="374" y="408" fill="#cbd5e1" font-family="DejaVu Sans, sans-serif" font-size="16">Saciedade ${u.fome ?? 85}%</text>
  ${barraModernaSvg(374, 418, 260, 14, u.fome ?? 85, '#4ade80')}

  <text x="680" y="408" fill="#cbd5e1" font-family="DejaVu Sans, sans-serif" font-size="16">Felicidade ${u.felicidade ?? 85}%</text>
  ${barraModernaSvg(680, 418, 260, 14, u.felicidade ?? 85, '#facc15')}

  <text x="956" y="462" text-anchor="end" fill="#94a3b8" font-family="DejaVu Sans, sans-serif" font-size="14">Salário: ${esc(fmtG(u.salario || 180))} · Use !lojacivilizacao · !trabalhar · !rankdinheiro</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 4. CARD RANKING UNIVERSAL TOP 10 (RANKING DINHEIRO & RANKING PET!)
 */
async function gerarCardRankingUniversal({ titulo = 'TOP 10 RANKING', subtitulo = 'Comunidade', cor1 = '#0f172a', cor2 = '#312e81', accent = '#facc15', itens = [] }) {
  const w = 940, h = 720;
  const maxVal = Math.max(1, ...itens.map(x => Number(x.valorNum) || 0));

  const linhas = itens.slice(0, 10).map((it, idx) => {
    const y = 128 + idx * 55;
    const isTop = idx < 3;
    const corMedalha = idx === 0 ? '#ffd700' : idx === 1 ? '#e2e8f0' : idx === 2 ? '#fb923c' : '#94a3b8';
    const pct = Math.max(8, Math.round(((Number(it.valorNum) || 0) / maxVal) * 100));
    return `
      <rect x="42" y="${y}" width="${w - 84}" height="46" rx="12" fill="${isTop ? accent : '#000000'}" fill-opacity="${isTop ? '0.16' : '0.35'}" stroke="${isTop ? corMedalha : '#334155'}" stroke-opacity="0.45" />
      <text x="64" y="${y + 31}" fill="${corMedalha}" font-family="DejaVu Sans, sans-serif" font-size="22" font-weight="bold">#${idx + 1}</text>
      <text x="122" y="${y + 30}" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="20" font-weight="bold">${esc(String(it.nome || 'Membro').slice(0, 24))}</text>
      ${barraModernaSvg(450, y + 14, 210, 18, pct, isTop ? corMedalha : accent, '#1e293b')}
      <text x="${w - 60}" y="${y + 30}" text-anchor="end" fill="${corMedalha}" font-family="DejaVu Sans, sans-serif" font-size="18" font-weight="bold">${esc(String(it.rotulo || '').slice(0, 22))}</text>
    `;
  }).join('\n');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="rkBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${cor1}" />
      <stop offset="100%" stop-color="${cor2}" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#rkBg)" />
  <rect x="14" y="14" width="${w - 28}" height="${h - 28}" rx="22" fill="none" stroke="${accent}" stroke-width="4" />
  <text x="46" y="68" fill="${accent}" font-family="DejaVu Sans, sans-serif" font-size="34" font-weight="bold">★ ${esc(titulo)}</text>
  <text x="46" y="100" fill="#cbd5e1" font-family="DejaVu Sans, sans-serif" font-size="18">${esc(subtitulo)}</text>
  ${linhas}
  <text x="${w - 44}" y="${h - 28}" text-anchor="end" fill="#94a3b8" font-family="DejaVu Sans, sans-serif" font-size="14">VIPERBOT v22 · RANKING OFICIAL</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 5. CARD BATALHA DE PETS (!batalhapet @membro)
 */
async function gerarCardBatalhaPet({ pet1, pet2, hp1Pct, hp2Pct, vencedorNome, resumoRodada, premioTxt }) {
  const w = 1020, h = 540;
  let img1 = null, img2 = null;
  try { if (pet1.fotoPath && fs.existsSync(pet1.fotoPath)) img1 = bufferToDataUri(fs.readFileSync(pet1.fotoPath)); } catch {}
  try { if (pet2.fotoPath && fs.existsSync(pet2.fotoPath)) img2 = bufferToDataUri(fs.readFileSync(pet2.fotoPath)); } catch {}

  const p1Box = img1
    ? `<image href="${img1}" x="66" y="106" width="150" height="150" preserveAspectRatio="xMidYMid slice" clip-path="url(#p1c)" />`
    : `<circle cx="141" cy="181" r="75" fill="#065f46" /><text x="141" y="204" text-anchor="middle" fill="#6ee7b7" font-family="DejaVu Sans, sans-serif" font-size="58" font-weight="bold">${esc((pet1.nome || 'P')[0].toUpperCase())}</text>`;

  const p2Box = img2
    ? `<image href="${img2}" x="${w - 216}" y="106" width="150" height="150" preserveAspectRatio="xMidYMid slice" clip-path="url(#p2c)" />`
    : `<circle cx="${w - 141}" cy="181" r="75" fill="#7f1d1d" /><text x="${w - 141}" y="204" text-anchor="middle" fill="#fca5a5" font-family="DejaVu Sans, sans-serif" font-size="58" font-weight="bold">${esc((pet2.nome || 'P')[0].toUpperCase())}</text>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="bpBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#06282a" />
      <stop offset="50%" stop-color="#111827" />
      <stop offset="100%" stop-color="#3b0a18" />
    </linearGradient>
    <clipPath id="p1c"><circle cx="141" cy="181" r="75" /></clipPath>
    <clipPath id="p2c"><circle cx="${w - 141}" cy="181" r="75" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bpBg)" />
  <rect x="14" y="14" width="${w - 28}" height="${h - 28}" rx="22" fill="none" stroke="#facc15" stroke-width="4" />
  <text x="${w / 2}" y="66" text-anchor="middle" fill="#facc15" font-family="DejaVu Sans, sans-serif" font-size="32" font-weight="bold">⚡ ARENA DE BATALHA PET ⚡</text>

  <!-- Pet 1 (Left) -->
  ${p1Box}
  <circle cx="141" cy="181" r="75" fill="none" stroke="#34d399" stroke-width="5" />
  <text x="66" y="294" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="25" font-weight="bold">${esc((pet1.nome || 'Pet 1').slice(0, 18))}</text>
  <text x="66" y="322" fill="#6ee7b7" font-family="DejaVu Sans, sans-serif" font-size="16">${esc((pet1.especie || '').slice(0, 22))} · Nv.${pet1.nivel || 1}</text>
  ${barraModernaSvg(66, 336, 330, 20, hp1Pct, '#10b981', '#1f2937')}
  <text x="66" y="378" fill="#cbd5e1" font-family="DejaVu Sans, sans-serif" font-size="15">Dono: ${esc((pet1.dono || '').slice(0, 20))}  •  HP: ${hp1Pct}%</text>

  <!-- VS Badge -->
  <circle cx="${w / 2}" cy="200" r="48" fill="#dc2626" stroke="#facc15" stroke-width="4" />
  <text x="${w / 2}" y="216" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="38" font-weight="bold">VS</text>

  <!-- Pet 2 (Right) -->
  ${p2Box}
  <circle cx="${w - 141}" cy="181" r="75" fill="none" stroke="#f87171" stroke-width="5" />
  <text x="${w - 66}" y="294" text-anchor="end" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="25" font-weight="bold">${esc((pet2.nome || 'Pet 2').slice(0, 18))}</text>
  <text x="${w - 66}" y="322" text-anchor="end" fill="#fca5a5" font-family="DejaVu Sans, sans-serif" font-size="16">${esc((pet2.especie || '').slice(0, 22))} · Nv.${pet2.nivel || 1}</text>
  ${barraModernaSvg(w - 396, 336, 330, 20, hp2Pct, '#ef4444', '#1f2937')}
  <text x="${w - 66}" y="378" text-anchor="end" fill="#cbd5e1" font-family="DejaVu Sans, sans-serif" font-size="15">HP: ${hp2Pct}%  •  Dono: ${esc((pet2.dono || '').slice(0, 20))}</text>

  <!-- Winner Banner -->
  <rect x="52" y="406" width="${w - 104}" height="96" rx="16" fill="#000000" fill-opacity="0.55" stroke="#facc15" stroke-width="2" />
  <text x="${w / 2}" y="444" text-anchor="middle" fill="#fde047" font-family="DejaVu Sans, sans-serif" font-size="26" font-weight="bold">★ VENCEDOR: ${esc(vencedorNome.slice(0, 32))} ★</text>
  <text x="${w / 2}" y="482" text-anchor="middle" fill="#e2e8f0" font-family="DejaVu Sans, sans-serif" font-size="17">${esc((premioTxt || resumoRodada || '').slice(0, 78))}</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 6. CARD COMEMORAÇÕES (ANIVERSÁRIO & FELIZ NATAL!)
 */
async function gerarCardComemoracao({ tipo = 'aniversario', titulo = 'FELIZ ANIVERSÁRIO!', nomeAlvo = 'Membro Especial', mensagem = 'Muita saúde, alegria e momentos incríveis!', avatarUrl = null }) {
  const w = 960, h = 480;
  const avUri = await urlToDataUri(avatarUrl);
  const ehNatal = tipo === 'natal';
  const c1 = ehNatal ? '#0c2d1c' : '#2e1065';
  const c2 = ehNatal ? '#7f1d1d' : '#701a75';
  const accent = ehNatal ? '#fde047' : '#f472b6';
  const nomeLimpo = normalizarTextoSvg(nomeAlvo).slice(0, 28);
  const nSize = fontSizeAuto(nomeLimpo, 42, 18, 24);

  let confetti = '';
  for (let i = 0; i < 65; i++) {
    const x = (i * 113 + 31) % w;
    const y = (i * 67 + 19) % h;
    const r = (i % 5) + 2;
    const cor = ehNatal ? (i % 2 === 0 ? '#ffffff' : '#fde047') : ['#f472b6', '#fde047', '#38bdf8', '#c084fc'][i % 4];
    confetti += `<circle cx="${x}" cy="${y}" r="${r}" fill="${cor}" fill-opacity="0.45" />`;
  }

  const avPart = avUri
    ? `<image href="${avUri}" x="58" y="130" width="210" height="210" preserveAspectRatio="xMidYMid slice" clip-path="url(#celAv)" />`
    : `<circle cx="163" cy="235" r="105" fill="#000000" fill-opacity="0.35" /><text x="163" y="264" text-anchor="middle" fill="${accent}" font-family="DejaVu Sans, sans-serif" font-size="82" font-weight="bold">${ehNatal ? '❄' : '★'}</text>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="celBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${c1}" />
      <stop offset="100%" stop-color="${c2}" />
    </linearGradient>
    <clipPath id="celAv"><circle cx="163" cy="235" r="105" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#celBg)" />
  ${confetti}
  <rect x="16" y="16" width="${w - 32}" height="${h - 32}" rx="24" fill="none" stroke="${accent}" stroke-width="5" />
  <rect x="304" y="54" width="612" height="372" rx="22" fill="#000000" fill-opacity="0.42" stroke="${accent}" stroke-opacity="0.55" stroke-width="2" />

  ${avPart}
  <circle cx="163" cy="235" r="105" fill="none" stroke="${accent}" stroke-width="6" />

  <text x="336" y="114" fill="${accent}" font-family="DejaVu Sans, sans-serif" font-size="24" font-weight="bold">★ ${esc(titulo.toUpperCase())} ★</text>
  <text x="336" y="182" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="${nSize}" font-weight="bold">${esc(nomeLimpo)}</text>
  <text x="336" y="246" fill="#f1f5f9" font-family="DejaVu Sans, sans-serif" font-size="21">${esc(mensagem.slice(0, 48))}</text>
  <text x="336" y="282" fill="#e2e8f0" font-family="DejaVu Sans, sans-serif" font-size="21">${esc(mensagem.slice(48, 96))}</text>
  <text x="336" y="388" fill="${accent}" font-family="DejaVu Sans, sans-serif" font-size="18" font-weight="bold">Comunidade · VIPERBOT v22</text>
</svg>`;
  return svgToPng(svg);
}

module.exports = {
  gerarCardKwamiNecessidades,
  gerarCardKwamiPolaroid,
  gerarCardCarteiraGolds,
  gerarCardRankingUniversal,
  gerarCardBatalhaPet,
  gerarCardComemoracao
};
