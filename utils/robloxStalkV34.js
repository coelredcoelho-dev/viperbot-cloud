const axios = require('axios');
const {
  escRich,
  fontSizeRichAuto,
  svgToPng,
  urlToDataUri
} = require('./graphics');
const {
  prepararEmojisTexto,
  renderLinhaColoridaSvg,
  FONT_CLEAN
} = require('./emojiEngine');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36';

function fmtNum(n) {
  const v = Number(n || 0);
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 10_000) return `${(v / 1_000).toFixed(1)}K`;
  return v.toLocaleString('pt-BR');
}

function calcularTempoConta(isoDate) {
  if (!isoDate) return { dataPt: 'Desconhecida', tempoTxt: '—', anos: 0 };
  const d = new Date(isoDate);
  if (isNaN(d.getTime())) return { dataPt: 'Desconhecida', tempoTxt: '—', anos: 0 };
  const dataPt = d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
  const diffMs = Math.max(0, Date.now() - d.getTime());
  const diasTot = Math.floor(diffMs / 86400000);
  const anos = Math.floor(diasTot / 365);
  const meses = Math.floor((diasTot % 365) / 30);
  const tempoTxt = anos > 0
    ? `${anos} ano(s)${meses > 0 ? ` e ${meses}m` : ''}`
    : (meses > 0 ? `${meses} mês(es)` : `${diasTot} dia(s)`);
  return { dataPt, tempoTxt, anos };
}

/**
 * Busca TODOS os dados públicos oficiais do perfil Roblox em paralelo!
 * Retorna skin 3D completa, amigos, seguidores, seguindo, grupos, badges, mapas criados, visitas, data e status!
 */
async function buscarPerfilRobloxCompleto(usernameRaw) {
  const username = String(usernameRaw || '').replace(/^@/, '').trim();
  if (!username) throw new Error('Informe o nome de usuário do Roblox! Ex: !robloxstalk caioseedorf29');

  // 1. Resolve username -> userId
  const { data: lookup } = await axios.post(
    'https://users.roblox.com/v1/usernames/users',
    { usernames: [username], excludeBannedUsers: false },
    { headers: { 'User-Agent': UA, 'Content-Type': 'application/json' }, timeout: 9000 }
  );
  const hit = lookup?.data?.[0];
  if (!hit?.id) {
    throw new Error(`Usuário "${username}" não encontrado no Roblox! Confira se digitou o @ certinho.`);
  }
  const uid = hit.id;

  // 2. Consulta todas as APIs oficiais do Roblox em PARALELO (~1.5s total!)
  const [
    rInfo,
    rAvatarFull,
    rFriends,
    rFollowers,
    rFollowings,
    rGroups,
    rBadges,
    rGames,
    rPresence
  ] = await Promise.allSettled([
    axios.get(`https://users.roblox.com/v1/users/${uid}`, { headers: { 'User-Agent': UA }, timeout: 8000 }),
    axios.get(`https://thumbnails.roblox.com/v1/users/avatar?userIds=${uid}&size=420x420&format=Png&isCircular=false`, { headers: { 'User-Agent': UA }, timeout: 8000 }),
    axios.get(`https://friends.roblox.com/v1/users/${uid}/friends/count`, { headers: { 'User-Agent': UA }, timeout: 7000 }),
    axios.get(`https://friends.roblox.com/v1/users/${uid}/followers/count`, { headers: { 'User-Agent': UA }, timeout: 7000 }),
    axios.get(`https://friends.roblox.com/v1/users/${uid}/followings/count`, { headers: { 'User-Agent': UA }, timeout: 7000 }),
    axios.get(`https://groups.roblox.com/v2/users/${uid}/groups/roles`, { headers: { 'User-Agent': UA }, timeout: 8000 }),
    axios.get(`https://badges.roblox.com/v1/users/${uid}/badges?limit=50&sortOrder=Desc`, { headers: { 'User-Agent': UA }, timeout: 8500 }),
    axios.get(`https://games.roblox.com/v2/users/${uid}/games?accessFilter=Public&limit=10`, { headers: { 'User-Agent': UA }, timeout: 8000 }),
    axios.post('https://presence.roblox.com/v1/presence/users', { userIds: [uid] }, { headers: { 'User-Agent': UA, 'Content-Type': 'application/json' }, timeout: 7000 })
  ]);

  const info = rInfo.status === 'fulfilled' ? rInfo.value.data : {};
  const skinUrl = rAvatarFull.status === 'fulfilled' ? (rAvatarFull.value.data?.data?.[0]?.imageUrl || null) : null;
  const amigos = rFriends.status === 'fulfilled' ? Number(rFriends.value.data?.count || 0) : 0;
  const seguidores = rFollowers.status === 'fulfilled' ? Number(rFollowers.value.data?.count || 0) : 0;
  const seguindo = rFollowings.status === 'fulfilled' ? Number(rFollowings.value.data?.count || 0) : 0;

  const gruposArr = rGroups.status === 'fulfilled' ? (rGroups.value.data?.data || []) : [];
  const badgesArr = rBadges.status === 'fulfilled' ? (rBadges.value.data?.data || []) : [];
  const temMaisBadges = rBadges.status === 'fulfilled' && Boolean(rBadges.value.data?.nextPageCursor);
  const gamesArr = rGames.status === 'fulfilled' ? (rGames.value.data?.data || []) : [];
  const presObj = rPresence.status === 'fulfilled' ? (rPresence.value.data?.userPresences?.[0] || null) : null;

  const visitasTotais = gamesArr.reduce((acc, g) => acc + Number(g.placeVisits || 0), 0);
  const presTipo = Number(presObj?.userPresenceType || 0);
  const statusOnline = presTipo === 2
    ? `Jogando${presObj?.lastLocation ? `: ${presObj.lastLocation}` : ''}`
    : (presTipo === 1 ? 'Online no Site' : (presTipo === 3 ? 'No Roblox Studio' : 'Ativo / Offline'));

  const ultimaVez = presObj?.lastOnline
    ? new Date(presObj.lastOnline).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
    : 'Privado';

  const { dataPt, tempoTxt, anos } = calcularTempoConta(info.created);

  // Busca miniaturas das 4 primeiras badges em paralelo!
  const topBadges = badgesArr.slice(0, 4).map(b => ({
    id: b.id,
    nome: b.name || 'Badge',
    jogo: b.awarder?.name || b.description || 'Roblox',
    ganhadores: b.statistics?.awardedCount || 0,
    iconUrl: null
  }));
  if (topBadges.length) {
    try {
      const bIds = topBadges.map(b => b.id).join(',');
      const { data: bTh } = await axios.get(
        `https://thumbnails.roblox.com/v1/badges/icons?badgeIds=${bIds}&size=150x150&format=Png&isCircular=true`,
        { headers: { 'User-Agent': UA }, timeout: 6500 }
      );
      const mapTh = new Map((bTh?.data || []).map(x => [x.targetId, x.imageUrl]));
      for (const b of topBadges) b.iconUrl = mapTh.get(b.id) || null;
    } catch {}
  }

  const topMapas = gamesArr.slice(0, 3).map(g => ({
    nome: g.name || 'Mapa',
    visitas: Number(g.placeVisits || 0)
  }));

  const topGrupos = gruposArr
    .sort((a, b) => Number(b.group?.memberCount || 0) - Number(a.group?.memberCount || 0))
    .slice(0, 3)
    .map(g => ({
      nome: g.group?.name || 'Grupo',
      cargo: g.role?.name || 'Membro',
      membros: Number(g.group?.memberCount || 0)
    }));

  // Calcula raridade visual estilo AvatarFlex
  const score = amigos + seguidores * 3 + badgesArr.length * 10 + gruposArr.length * 5 + anos * 120;
  const tier = score >= 1800 ? { nome: 'LENDÁRIO', cor: '#facc15', estrelas: 5 }
    : (score >= 900 ? { nome: 'ÉPICO', cor: '#d946ef', estrelas: 4 }
      : (score >= 350 ? { nome: 'RARO', cor: '#38bdf8', estrelas: 3 }
        : { nome: 'ATIVO', cor: '#22c55e', estrelas: 2 }));

  return {
    id: uid,
    username: info.name || hit.name,
    displayName: info.displayName || hit.displayName || hit.name,
    bio: String(info.description || '').replace(/\s+/g, ' ').trim().slice(0, 120),
    banido: Boolean(info.isBanned),
    verificado: Boolean(info.hasVerifiedBadge || hit.hasVerifiedBadge),
    criadaEm: dataPt,
    tempoConta: tempoTxt,
    statusOnline,
    ultimaVez,
    skinUrl,
    amigos,
    seguidores,
    seguindo,
    gruposCount: gruposArr.length,
    badgesCount: temMaisBadges ? `${badgesArr.length}+` : String(badgesArr.length),
    mapasCount: gamesArr.length,
    visitasTotais,
    topBadges,
    topMapas,
    topGrupos,
    tier,
    profileUrl: `https://www.roblox.com/users/${uid}/profile`
  };
}

/**
 * RENDERIZA CARD PREMIUM DO ROBLOX STALK (Estilo Osintly + AvatarFlex Dark Cyberpunk Neon!)
 */
async function gerarCardRobloxStalkV34(p) {
  await prepararEmojisTexto(p.displayName, p.username, p.bio, ...p.topBadges.map(b => b.nome), ...p.topMapas.map(m => m.nome));

  const w = 1160, h = 760;
  const skinUri = await urlToDataUri(p.skinUrl);
  const badgeUris = await Promise.all((p.topBadges || []).slice(0, 4).map(b => urlToDataUri(b.iconUrl)));

  const statBox = (x, y, bw, bh, label, valor, accent) => `
    <rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="16" fill="#11131c" stroke="${accent}" stroke-opacity="0.45" stroke-width="1.8" />
    <text x="${x + 18}" y="${y + 28}" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="14" font-weight="bold">${escRich(label)}</text>
    <text x="${x + 18}" y="${y + 62}" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="28" font-weight="bold">${escRich(String(valor))}</text>`;

  // Left Holographic Skin Card (x: 34..376)
  const skinPart = skinUri
    ? `<image href="${skinUri}" x="52" y="130" width="306" height="340" preserveAspectRatio="xMidYMid meet" />`
    : `<circle cx="205" cy="300" r="88" fill="#1e1b4b" /><text x="205" y="330" text-anchor="middle" fill="#c084fc" font-family="${FONT_CLEAN}" font-size="78" font-weight="bold">R</text>`;

  const starsStr = '★'.repeat(p.tier?.estrelas || 4);
  const dispRen = renderLinhaColoridaSvg({
    texto: p.displayName.slice(0, 18),
    x: 205,
    y: 558,
    fontSize: fontSizeRichAuto(p.displayName, 30, 14, 20),
    fill: '#ffffff',
    fontWeight: 'bold',
    anchor: 'middle'
  });

  // Recent Badges rows (right panel)
  let badgesSvg = '';
  let badgeDefs = '';
  if (p.topBadges.length) {
    for (let i = 0; i < Math.min(4, p.topBadges.length); i++) {
      const b = p.topBadges[i];
      const col = i % 2;
      const row = Math.floor(i / 2);
      const bx = 414 + col * 356;
      const by = 410 + row * 72;
      const cid = `rbBdg_${i}`;
      badgeDefs += `<clipPath id="${cid}"><circle cx="${bx + 32}" cy="${by + 30}" r="22" /></clipPath>`;
      const bAv = badgeUris[i]
        ? `<image href="${badgeUris[i]}" x="${bx + 10}" y="${by + 8}" width="44" height="44" preserveAspectRatio="xMidYMid slice" clip-path="url(#${cid})" />`
        : `<circle cx="${bx + 32}" cy="${by + 30}" r="22" fill="#312e81" /><text x="${bx + 32}" y="${by + 37}" text-anchor="middle" fill="#fde047" font-family="${FONT_CLEAN}" font-size="20">★</text>`;
      badgesSvg += `
        <rect x="${bx}" y="${by}" width="342" height="60" rx="14" fill="#11131c" stroke="#ffffff" stroke-opacity="0.1" />
        ${bAv}
        <text x="${bx + 66}" y="${by + 27}" fill="#f8fafc" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">${escRich(String(b.nome).slice(0, 24))}</text>
        <text x="${bx + 66}" y="${by + 48}" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="13">${b.ganhadores ? `${fmtNum(b.ganhadores)} jogadores` : 'Conquista Roblox'}</text>`;
    }
  } else {
    badgesSvg = `<rect x="414" y="410" width="698" height="62" rx="14" fill="#11131c" /><text x="763" y="447" text-anchor="middle" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="17">Nenhuma badge pública exibida neste perfil</text>`;
  }

  // Maps & Top Groups footer box (y: 590..714)
  const mapasTxt = p.topMapas.length
    ? p.topMapas.map(m => `${m.nome.slice(0, 18)} (${fmtNum(m.visitas)} vis.)`).join('  •  ')
    : 'Nenhum mapa público criado';
  const gruposTxt = p.topGrupos.length
    ? p.topGrupos.map(g => `${g.nome.slice(0, 18)} [${g.cargo.slice(0, 12)}]`).join('  •  ')
    : 'Nenhum grupo público';

  const statusCor = p.banido ? '#ef4444' : (p.statusOnline.startsWith('Jogando') || p.statusOnline.startsWith('Online') ? '#22c55e' : '#38bdf8');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="rbBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#070812" />
      <stop offset="50%" stop-color="#110c24" />
      <stop offset="100%" stop-color="#081322" />
    </linearGradient>
    <linearGradient id="rbCardGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#2e1065" />
      <stop offset="55%" stop-color="#1e1b4b" />
      <stop offset="100%" stop-color="#0f172a" />
    </linearGradient>
    <pattern id="rbGrid" width="38" height="38" patternUnits="userSpaceOnUse">
      <path d="M 38 0 L 0 0 0 38" fill="none" stroke="#ffffff" stroke-opacity="0.03" stroke-width="1" />
    </pattern>
    ${badgeDefs}
  </defs>

  <rect width="${w}" height="${h}" fill="url(#rbBg)" />
  <rect width="${w}" height="${h}" fill="url(#rbGrid)" />
  <circle cx="1050" cy="90" r="170" fill="#a855f7" fill-opacity="0.14" />
  <circle cx="150" cy="680" r="160" fill="#ec4899" fill-opacity="0.12" />

  <!-- Outer Neon Chamfered Frame -->
  <polygon points="36,16 1124,16 1144,36 1144,724 1124,744 36,744 16,724 16,36" fill="none" stroke="#a855f7" stroke-width="3.5" />

  <!-- LEFT PANEL: HOLOGRAPHIC SKIN CARD -->
  <rect x="34" y="36" width="344" height="688" rx="24" fill="url(#rbCardGrad)" stroke="${p.tier.cor}" stroke-width="3" />
  <rect x="52" y="54" width="118" height="32" rx="16" fill="${p.tier.cor}" />
  <text x="111" y="75" text-anchor="middle" fill="#09090b" font-family="${FONT_CLEAN}" font-size="15" font-weight="bold">★ ${escRich(p.tier.nome)}</text>

  <rect x="206" y="54" width="154" height="32" rx="16" fill="#090d16" stroke="${statusCor}" stroke-width="1.8" />
  <circle cx="224" cy="70" r="5" fill="${statusCor}" />
  <text x="238" y="75" fill="#f8fafc" font-family="${FONT_CLEAN}" font-size="13" font-weight="bold">${escRich(p.banido ? 'BANIDO' : p.statusOnline.slice(0, 15))}</text>

  <!-- Skin Glow Halo -->
  <circle cx="205" cy="300" r="138" fill="${p.tier.cor}" fill-opacity="0.12" />
  ${skinPart}

  <!-- Stars Pill -->
  <rect x="130" y="484" width="150" height="34" rx="17" fill="#090d16" stroke="#facc15" stroke-opacity="0.5" />
  <text x="205" y="507" text-anchor="middle" fill="#facc15" font-family="${FONT_CLEAN}" font-size="20" font-weight="bold">${starsStr}</text>

  ${dispRen.svg}
  <text x="205" y="588" text-anchor="middle" fill="#c4b5fd" font-family="${FONT_CLEAN}" font-size="20" font-weight="bold">@${escRich(p.username.slice(0, 22))}${p.verificado ? ' ✓' : ''}</text>

  <rect x="58" y="612" width="294" height="86" rx="16" fill="#090d16" fill-opacity="0.68" stroke="#ffffff" stroke-opacity="0.12" />
  <text x="205" y="640" text-anchor="middle" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="15">ID DA CONTA: <tspan fill="#ffffff" font-weight="bold">${p.id}</tspan></text>
  <text x="205" y="666" text-anchor="middle" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="15">CRIADA EM: <tspan fill="#38bdf8" font-weight="bold">${escRich(p.criadaEm)}</tspan></text>
  <text x="205" y="688" text-anchor="middle" fill="#fde047" font-family="${FONT_CLEAN}" font-size="14" font-weight="bold">⏳ Tempo de Conta: ${escRich(p.tempoConta)}</text>

  <!-- RIGHT PANEL: DASHBOARD -->
  <text x="414" y="72" fill="#c084fc" font-family="${FONT_CLEAN}" font-size="17" font-weight="bold">🎮 ROBLOX STALKER PRO  •  PERFIL COMPLETO</text>
  <text x="1112" y="72" text-anchor="end" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="15">Última vez online: ${escRich(p.ultimaVez)}</text>

  <!-- 6 Stats Grid (2 rows x 3 cols) -->
  ${statBox(414, 92,  222, 82, '👥 AMIGOS',     fmtNum(p.amigos),      '#38bdf8')}
  ${statBox(652, 92,  222, 82, '⭐ SEGUIDORES', fmtNum(p.seguidores),  '#ec4899')}
  ${statBox(890, 92,  222, 82, '➡️ SEGUINDO',   fmtNum(p.seguindo),    '#a855f7')}

  ${statBox(414, 188, 222, 82, '🛡️ GRUPOS',     fmtNum(p.gruposCount), '#4ade80')}
  ${statBox(652, 188, 222, 82, '🏅 BADGES',     p.badgesCount,         '#facc15')}
  ${statBox(890, 188, 222, 82, '🗺️ MAPAS / VIS.', `${p.mapasCount} (${fmtNum(p.visitasTotais)})`, '#fb923c')}

  <!-- Bio / Account Signals -->
  <rect x="414" y="286" width="698" height="74" rx="16" fill="#11131c" stroke="#38bdf8" stroke-opacity="0.35" />
  <text x="434" y="313" fill="#38bdf8" font-family="${FONT_CLEAN}" font-size="15" font-weight="bold">📝 BIO / DESCRIÇÃO DA CONTA</text>
  ${renderLinhaColoridaSvg({ texto: (p.bio || 'Sem descrição configurada no perfil do Roblox.').slice(0, 68), x: 434, y: 344, fontSize: 17, fill: '#e2e8f0' }).svg}

  <!-- Recent Badges Header + Cards -->
  <text x="414" y="394" fill="#fde047" font-family="${FONT_CLEAN}" font-size="17" font-weight="bold">🏅 BADGES RECENTES CONQUISTADAS</text>
  ${badgesSvg}

  <!-- Maps & Top Groups -->
  <rect x="414" y="574" width="698" height="148" rx="18" fill="#11131c" stroke="#a855f7" stroke-opacity="0.4" />
  <text x="434" y="606" fill="#4ade80" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">🗺️ MAPAS CRIADOS (${p.mapasCount} · ${fmtNum(p.visitasTotais)} visitas)</text>
  <text x="434" y="634" fill="#e2e8f0" font-family="${FONT_CLEAN}" font-size="16">${escRich(mapasTxt.slice(0, 74))}</text>
  <line x1="434" y1="650" x2="1092" y2="650" stroke="#ffffff" stroke-opacity="0.1" />
  <text x="434" y="676" fill="#f472b6" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">🛡️ GRUPOS EM DESTAQUE (${p.gruposCount} grupos)</text>
  <text x="434" y="704" fill="#e2e8f0" font-family="${FONT_CLEAN}" font-size="16">${escRich(gruposTxt.slice(0, 74))}</text>
</svg>`;
  return svgToPng(svg);
}

module.exports = {
  buscarPerfilRobloxCompleto,
  gerarCardRobloxStalkV34
};
