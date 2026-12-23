const axios = require('axios');
const { loadDB } = require('../utils/db');
const { decorarNatal } = require('../utils/natal');
const { resolverJidUnificado } = require('../utils/jidResolver');
const {
  gerarCardStalkerUniversalV36,
  gerarCardMinecraftV38,
  gerarCardLastFMV36,
  gerarCardPartidasFutebolV36
} = require('../utils/cardsV36');
const { buscarPerfilRobloxCompleto, gerarCardRobloxStalkV34 } = require('../utils/robloxStalkV34');

const ALL_STALKERS_V36_COMMANDS = [
  'stalk',
  'ffstalk', 'stalkff', 'freefire',
  'ttstalk', 'stalktt', 'tiktokstalk', 'stalktiktok',
  'igstalk', 'stalkig', 'instastalk', 'stalkinsta', 'stalkinstagram',
  'ytstalk', 'stalkyt', 'youtubestalk', 'stalkyoutube',
  'ghstalk', 'stalkgh', 'github',
  'mcstalk', 'stalkmc', 'minecraftstalk', 'stalkminecraft', 'skinmc',
  'stalkroblox',
  'spotifystalk', 'stalkspotify',
  'lastfm', 'lt', 'topart', 'topalb', 'partidas', 'jogoshoje'
];

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
const UA_MOB = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36';

function fmtN(n) {
  if (typeof n === 'string' && /[KMBmil]/i.test(n)) return n;
  const v = Number(String(n || 0).replace(/[^\d.]/g, ''));
  if (isNaN(v) || v === 0) return String(n || '0');
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 10_000) return `${(v / 1_000).toFixed(1)}K`;
  return Math.round(v).toLocaleString('pt-BR');
}

function unescHtml(s) {
  return String(s || '')
    .replace(/&amp;/g, '&').replace(/&#x27;|&#39;|&apos;/gi, "'")
    .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/\\u002F/gi, '/').replace(/\\\//g, '/');
}

// ==================== 1. FREE FIRE STALK ====================
async function buscarFreeFire(uidRaw) {
  const uid = String(uidRaw || '').replace(/\D/g, '');
  if (!uid || uid.length < 5) throw new Error('Informe o UID numérico do Free Fire! Ex: !ffstalk 123456789');

  const endpoints = [
    `https://api.siputzx.my.id/api/stalk/freefire?uid=${uid}`,
    `https://delirius-apiofc.vercel.app/tools/ffstalk?id=${uid}`,
    `https://api.vreden.my.id/api/ffstalk?id=${uid}`,
    `https://ff-info-api.vercel.app/api/info?uid=${uid}&region=BR`,
    `https://api.agatz.xyz/api/ffstalk?id=${uid}`
  ];
  for (const ep of endpoints) {
    try {
      const { data } = await axios.get(ep, { headers: { 'User-Agent': UA }, timeout: 9000 });
      const d = data?.data || data?.result || data?.basicInfo || data;
      const b = d?.basicInfo || d;
      const nick = b?.nickname || b?.name || b?.username || b?.AccountName;
      if (nick) {
        const clan = d?.clanBasicInfo || d?.guild || {};
        return {
          uid,
          nome: String(nick),
          nivel: b.level || b.AccountLevel || '—',
          likes: b.liked || b.likes || b.AccountLikes || 0,
          rankBr: b.rank || b.brRank || b.rankingPoints || '—',
          rankCs: b.csRank || b.csRankingPoints || '—',
          guilda: clan.clanName || clan.name || b.guildName || 'Sem Guilda',
          regiao: b.region || 'BR',
          bio: d?.socialInfo?.signature || b.signature || b.bio || 'Jogador de Free Fire',
          avatarUrl: b.avatarUrl || b.headPic || null
        };
      }
    } catch {}
  }
  throw new Error(`Não consegui consultar o UID ${uid} agora (API pública do Free Fire ocupada). Tente em alguns segundos!`);
}

// ==================== 2. TIKTOK STALK (Direct Rehydration JSON + TikWM + Relays!) ====================
async function buscarTikTokStalk(userRaw) {
  const u = String(userRaw || '').replace(/^@/, '').replace(/https?:\/\/(?:www\.|vm\.|vt\.)?tiktok\.com\/@?/i, '').split(/[/?#]/)[0].trim();
  if (!u) throw new Error('Informe o @ do TikTok! Ex: !stalktt khaby.lame');

  // 1. Extração DIRETA da página oficial do TikTok (__UNIVERSAL_DATA_FOR_REHYDRATION__) — NÃO depende de API externa!
  try {
    const { data: html } = await axios.get(`https://www.tiktok.com/@${encodeURIComponent(u)}`, {
      headers: {
        'User-Agent': UA,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8'
      },
      timeout: 10000
    });
    const mJson = String(html || '').match(/<script[^>]+id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/i);
    if (mJson) {
      const parsed = JSON.parse(mJson[1]);
      const userDetail = parsed?.__DEFAULT_SCOPE__?.['webapp.user-detail']?.userInfo;
      if (userDetail?.user?.uniqueId) {
        const usr = userDetail.user;
        const st = userDetail.stats || {};
        return {
          nome: usr.nickname || usr.uniqueId,
          handle: '@' + usr.uniqueId,
          id: usr.id || '',
          bio: usr.signature || '',
          verificado: Boolean(usr.verified),
          avatarUrl: usr.avatarLarger || usr.avatarMedium || usr.avatarThumb || null,
          seguidores: st.followerCount || 0,
          seguindo: st.followingCount || 0,
          curtidas: st.heartCount || st.heart || 0,
          videos: st.videoCount || 0,
          url: `https://www.tiktok.com/@${usr.uniqueId}`
        };
      }
    }
  } catch {}

  // 2. TikWM User Info (POST & GET)
  for (const method of ['post', 'get']) {
    try {
      const res = method === 'post'
        ? await axios.post('https://www.tikwm.com/api/user/info', new URLSearchParams({ unique_id: u }).toString(), {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA, Referer: 'https://www.tikwm.com/' }, timeout: 9000
          })
        : await axios.get(`https://www.tikwm.com/api/user/info?unique_id=${encodeURIComponent(u)}`, {
            headers: { 'User-Agent': UA, Referer: 'https://www.tikwm.com/' }, timeout: 9000
          });
      const info = res?.data?.data;
      if (info?.user?.uniqueId) {
        return {
          nome: info.user.nickname || info.user.uniqueId,
          handle: '@' + info.user.uniqueId,
          id: info.user.id || '',
          bio: info.user.signature || '',
          verificado: Boolean(info.user.verified),
          avatarUrl: info.user.avatarLarger || info.user.avatarMedium || null,
          seguidores: info.stats?.followerCount || 0,
          seguindo: info.stats?.followingCount || 0,
          curtidas: info.stats?.heartCount || info.stats?.heart || 0,
          videos: info.stats?.videoCount || 0,
          url: `https://www.tiktok.com/@${info.user.uniqueId}`
        };
      }
    } catch {}
  }

  // 3. Relays públicos (Delirius / Siputzx / Vreden / Ryzendesu)
  for (const ep of [
    `https://delirius-apiofc.vercel.app/tools/tiktokstalk?q=${encodeURIComponent(u)}`,
    `https://api.siputzx.my.id/api/stalk/tiktok?username=${encodeURIComponent(u)}`,
    `https://api.vreden.my.id/api/tiktokstalk?query=${encodeURIComponent(u)}`,
    `https://api.ryzendesu.vip/api/stalk/tiktok?username=${encodeURIComponent(u)}`
  ]) {
    try {
      const { data } = await axios.get(ep, { headers: { 'User-Agent': UA }, timeout: 9000 });
      const d = data?.result || data?.data || data;
      const usr = d?.users || d?.user || d;
      const st = d?.stats || d;
      if (usr?.uniqueId || usr?.username) {
        const un = usr.uniqueId || usr.username;
        return {
          nome: usr.nickname || usr.name || un,
          handle: '@' + un,
          id: usr.id || '',
          bio: usr.signature || usr.bio || '',
          verificado: Boolean(usr.verified),
          avatarUrl: usr.avatarLarger || usr.avatar || usr.profile || null,
          seguidores: st.followerCount || st.followers || 0,
          seguindo: st.followingCount || st.following || 0,
          curtidas: st.heartCount || st.likes || 0,
          videos: st.videoCount || st.videos || 0,
          url: `https://www.tiktok.com/@${un}`
        };
      }
    } catch {}
  }
  throw new Error(`Perfil TikTok "@${u}" não encontrado (verifique o @ exato sem espaços)!`);
}

// ==================== 3. INSTAGRAM STALK (Official Web Profile API + 5 Relays + Meta Parser!) ====================
async function buscarInstagramStalk(userRaw) {
  const u = String(userRaw || '').replace(/^@/, '').replace(/https?:\/\/(?:www\.)?instagram\.com\//i, '').split(/[/?#]/)[0].trim();
  if (!u) throw new Error('Informe o @ do Instagram! Ex: !stalkinsta instagram');

  // 1. Official Instagram Web Profile Info API (com X-IG-App-ID oficial!)
  try {
    const { data } = await axios.get(`https://i.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(u)}`, {
      headers: {
        'User-Agent': UA_MOB,
        'x-ig-app-id': '936619743392459',
        'Accept': '*/*',
        'Referer': `https://www.instagram.com/${u}/`
      },
      timeout: 8500
    });
    const usr = data?.data?.user;
    if (usr?.username) {
      return {
        nome: usr.full_name || usr.username,
        handle: '@' + usr.username,
        id: usr.id || '',
        bio: usr.biography || '',
        verificado: Boolean(usr.is_verified),
        privado: Boolean(usr.is_private),
        avatarUrl: usr.profile_pic_url_hd || usr.profile_pic_url || null,
        seguidores: usr.edge_followed_by?.count ?? 0,
        seguindo: usr.edge_follow?.count ?? 0,
        posts: usr.edge_owner_to_timeline_media?.count ?? 0,
        url: `https://www.instagram.com/${usr.username}/`
      };
    }
  } catch {}

  // 2. Relays públicos IG Stalk (Delirius / Siputzx / Vreden / Agatz / Ryzendesu)
  for (const ep of [
    `https://delirius-apiofc.vercel.app/tools/igstalk?username=${encodeURIComponent(u)}`,
    `https://api.siputzx.my.id/api/stalk/instagram?username=${encodeURIComponent(u)}`,
    `https://api.vreden.my.id/api/igstalk?query=${encodeURIComponent(u)}`,
    `https://api.agatz.xyz/api/igstalk?username=${encodeURIComponent(u)}`,
    `https://api.ryzendesu.vip/api/stalk/instagram?username=${encodeURIComponent(u)}`
  ]) {
    try {
      const { data } = await axios.get(ep, { headers: { 'User-Agent': UA }, timeout: 9000 });
      const d = data?.data || data?.result || data;
      if (d?.username || d?.full_name || d?.fullname) {
        return {
          nome: d.full_name || d.fullname || d.name || u,
          handle: '@' + (d.username || u),
          id: d.id || '',
          bio: d.biography || d.bio || '',
          verificado: Boolean(d.is_verified || d.verified),
          privado: Boolean(d.is_private || d.private),
          avatarUrl: d.profile_pic_url_hd || d.profile_pic_url || d.profile || d.photo || d.avatar || null,
          seguidores: d.followers_count ?? d.followers ?? 0,
          seguindo: d.following_count ?? d.following ?? 0,
          posts: d.posts_count ?? d.posts ?? 0,
          url: `https://www.instagram.com/${d.username || u}/`
        };
      }
    } catch {}
  }

  // 3. Fallback HTML Meta-Tags (PT-BR & EN)
  try {
    const { data: html } = await axios.get(`https://www.instagram.com/${encodeURIComponent(u)}/`, {
      headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9,pt-BR;q=0.8' },
      timeout: 8500
    });
    const mDesc = html.match(/property="og:description"\s+content="([^"]+)"/i) || html.match(/name="description"\s+content="([^"]+)"/i);
    const mImg = html.match(/property="og:image"\s+content="([^"]+)"/i);
    const mTit = html.match(/property="og:title"\s+content="([^"]+)"/i);
    if (mDesc && /Follower|Seguidor|Post|Publica/i.test(mDesc[1])) {
      const desc = unescHtml(mDesc[1]);
      const mF = desc.match(/([\d.,]+\s*[KMBmil]*)\s+(?:Followers|Seguidores)/i);
      const mFg = desc.match(/([\d.,]+\s*[KMBmil]*)\s+(?:Following|Seguindo)/i);
      const mP = desc.match(/([\d.,]+\s*[KMBmil]*)\s+(?:Posts|Publica)/i);
      return {
        nome: unescHtml(mTit?.[1] || u).split('(')[0].trim(),
        handle: '@' + u,
        bio: desc.split(/[-—:]/).slice(1).join(' ').trim().slice(0, 110) || 'Perfil no Instagram',
        verificado: false,
        privado: false,
        avatarUrl: mImg?.[1] ? unescHtml(mImg[1]) : null,
        seguidores: mF?.[1]?.trim() || '—',
        seguindo: mFg?.[1]?.trim() || '—',
        posts: mP?.[1]?.trim() || '—',
        url: `https://www.instagram.com/${u}/`
      };
    }
  } catch {}

  throw new Error(`Não foi possível consultar o Instagram "@${u}" agora (conta privada ou bloqueio temporário do Instagram).`);
}

// ==================== 4. YOUTUBE STALK (Direct @handle HTML FIRST -> Real HD Avatar ALWAYS Loads!) ====================
async function buscarYouTubeCanal(canalRaw) {
  const q = String(canalRaw || '').replace(/^@/, '').replace(/https?:\/\/(?:www\.)?youtube\.com\/@?/i, '').split(/[/?#]/)[0].trim();
  if (!q) throw new Error('Informe o @ ou nome do canal do YouTube! Ex: !youtubestalk juliaminegirl');

  const baixarAvatarYt = async (url) => {
    if (!url) return null;
    const cleanU = unescHtml(url).replace(/^\/\//, 'https://').replace(/=s\d+-c-k/, '=s400-c-k');
    try {
      const r = await axios.get(cleanU, {
        responseType: 'arraybuffer',
        headers: { 'User-Agent': UA, Referer: 'https://www.youtube.com/' },
        timeout: 7000
      });
      const b = Buffer.from(r.data);
      return b.length > 800 ? b : null;
    } catch { return null; }
  };

  try {
    const { data: html } = await axios.get(`https://www.youtube.com/@${encodeURIComponent(q)}`, {
      headers: {
        'User-Agent': UA,
        'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8',
        Cookie: 'CONSENT=YES+cb.20240101-01-p0.pt+FX+111'
      },
      timeout: 9500
    });
    const mTit = html.match(/<meta property="og:title" content="([^"]+)"/i) || html.match(/"title"\s*:\s*"([^"]{2,60})"/);
    const mImg = html.match(/<meta property="og:image" content="([^"]+)"/i)
      || html.match(/"avatar"\s*:\s*\{"thumbnails"\s*:\s*\[\{"url"\s*:\s*"(https?:\/\/yt3[^"]+)"/i)
      || html.match(/(https:\/\/yt3\.googleusercontent\.com\/[A-Za-z0-9_=-]+)/i);
    const mDesc = html.match(/<meta property="og:description" content="([^"]*)"/i);
    const mUrl = html.match(/<meta property="og:url" content="([^"]+)"/i);

    const mSubs = html.match(/"subscriberCountText"\s*:\s*\{"simpleText"\s*:\s*"([^"]+)"/)
      || html.match(/"content"\s*:\s*"([\d.,]+\s*(?:mi|mil|K|M|B)?\s*(?:de\s+)?(?:inscritos?|subscribers?))"/i);
    const mVids = html.match(/"videosCountText"\s*:\s*\{"runs"\s*:\s*\[\{"text"\s*:\s*"([\d.,]+\s*(?:mil|K|M)?)"/i)
      || html.match(/"content"\s*:\s*"([\d.,]+\s*(?:mil|K|M)?\s*v[ií]deos?)"/i)
      || html.match(/"text"\s*:\s*"([\d.,]+\s*(?:mil|K|M)?)\s*v[ií]deos?"/i);

    if (mTit) {
      const avUrl = mImg ? unescHtml(mImg[1]) : null;
      const avBuf = await baixarAvatarYt(avUrl);
      return {
        nome: unescHtml(mTit[1]),
        handle: '@' + q,
        bio: unescHtml(mDesc?.[1] || 'Canal oficial no YouTube').slice(0, 120),
        verificado: /"BADGE_STYLE_TYPE_VERIFIED"|CHECK_CIRCLE_THICK/.test(html),
        avatarUrl: avUrl,
        avatarBuf: avBuf,
        inscritos: mSubs ? unescHtml(mSubs[1]).replace(/\s*(de\s+)?(?:inscritos?|subscribers?)/i, '').trim() : '—',
        videos: mVids ? unescHtml(mVids[1]).replace(/\s*v[ií]deos?/i, '').trim() : '—',
        url: unescHtml(mUrl?.[1] || `https://www.youtube.com/@${q}`)
      };
    }
  } catch {}

  for (const host of ['https://api.piped.private.coffee', 'https://pipedapi.kavin.rocks', 'https://pipedapi.adminforge.de']) {
    try {
      const { data } = await axios.get(`${host}/search`, { params: { q, filter: 'channels' }, timeout: 8000 });
      const ch = (data?.items || []).find(x => x.type === 'channel' || x.url?.includes('/channel/'));
      if (ch) {
        const avU = ch.thumbnail ? (ch.thumbnail.startsWith('http') ? ch.thumbnail : `${host}${ch.thumbnail}`) : null;
        const avBuf = await baixarAvatarYt(avU);
        return {
          nome: ch.name || q,
          handle: '@' + q,
          bio: String(ch.description || 'Canal no YouTube').slice(0, 120),
          verificado: Boolean(ch.verified),
          avatarUrl: avU,
          avatarBuf: avBuf,
          inscritos: ch.subscribers >= 0 ? fmtN(ch.subscribers) : '—',
          videos: ch.videos >= 0 ? fmtN(ch.videos) : '—',
          url: ch.url ? `https://www.youtube.com${ch.url}` : `https://www.youtube.com/@${q}`
        };
      }
    } catch {}
  }

  for (const ep of [
    `https://delirius-apiofc.vercel.app/tools/ytstalk?channel=${encodeURIComponent(q)}`,
    `https://api.siputzx.my.id/api/stalk/youtube?username=${encodeURIComponent(q)}`
  ]) {
    try {
      const { data } = await axios.get(ep, { headers: { 'User-Agent': UA }, timeout: 8000 });
      const d = data?.data?.channel || data?.data || data?.result;
      if (d?.username || d?.name || d?.title) {
        const avU = d.avatar || d.avatarUrl || d.thumbnail || null;
        const avBuf = await baixarAvatarYt(avU);
        return {
          nome: d.name || d.title || d.username || q,
          handle: '@' + q,
          bio: String(d.description || 'Canal no YouTube').slice(0, 120),
          verificado: Boolean(d.verified),
          avatarUrl: avU,
          avatarBuf: avBuf,
          inscritos: fmtN(d.subscriber_count || d.subscribers || '—'),
          videos: fmtN(d.video_count || d.videos || '—'),
          url: d.channelUrl || d.url || `https://www.youtube.com/@${q}`
        };
      }
    } catch {}
  }
  throw new Error(`Canal "${q}" não encontrado no YouTube! Tente digitar o @ exato.`);
}

// ==================== 5. GITHUB & MINECRAFT (HEAD + FULL 3D STANDING SKIN!) ====================
async function buscarGitHub(userRaw) {
  const u = String(userRaw || '').replace(/^@/, '').trim();
  if (!u) throw new Error('Informe o usuário do GitHub! Ex: !ghstalk torvalds');
  const { data } = await axios.get(`https://api.github.com/users/${encodeURIComponent(u)}`, {
    headers: { 'User-Agent': 'ViperBot-v38' }, timeout: 8000
  });
  return {
    nome: data.name || data.login,
    handle: '@' + data.login,
    id: data.id,
    bio: data.bio || 'Desenvolvedor no GitHub',
    avatarUrl: data.avatar_url,
    repos: data.public_repos || 0,
    seguidores: data.followers || 0,
    seguindo: data.following || 0,
    local: data.location || 'Não informada',
    criadoEm: data.created_at ? new Date(data.created_at).toLocaleDateString('pt-BR') : '—',
    url: data.html_url
  };
}

async function buscarMinecraft(nickRaw) {
  const nick = String(nickRaw || '').trim();
  if (!nick) throw new Error('Informe o nick do Minecraft! Ex: !mcstalk RobinHoodGamer');
  const { data } = await axios.get(`https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(nick)}`, { timeout: 8500 });
  if (!data?.id) throw new Error(`Jogador "${nick}" não encontrado na Mojang (Minecraft Java)!`);
  return {
    nome: data.name,
    uuid: data.id,
    headUrl: `https://mc-heads.net/avatar/${encodeURIComponent(data.id)}/256`,
    bodyUrl: `https://visage.surgeplay.com/full/512/${encodeURIComponent(data.id)}`,
    bodyFallback: `https://mc-heads.net/body/${encodeURIComponent(data.id)}/right`,
    skinUrl: `https://namemc.com/profile/${encodeURIComponent(data.name)}`
  };
}

async function buscarJogosDeHojeAoVivo() {
  const ligas = [
    ['bra.1', 'Brasileirão Série A'],
    ['uefa.champions', 'UEFA Champions League'],
    ['eng.1', 'Premier League'],
    ['esp.1', 'La Liga']
  ];
  for (const [slug, titulo] of ligas) {
    try {
      const { data } = await axios.get(`https://site.api.espn.com/apis/site/v2/sports/soccer/${slug}/scoreboard`, { timeout: 8000 });
      const evs = data?.events || [];
      if (evs.length) {
        const jogos = evs.slice(0, 6).map(ev => {
          const comp = ev.competitions?.[0];
          const cCasa = comp?.competitors?.find(x => x.homeAway === 'home') || comp?.competitors?.[0];
          const cFora = comp?.competitors?.find(x => x.homeAway === 'away') || comp?.competitors?.[1];
          const st = ev.status?.type;
          const hora = ev.date ? new Date(ev.date).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }) : 'Hoje';
          const placarOuHora = st?.state === 'pre' ? hora : `${cCasa?.score ?? 0} - ${cFora?.score ?? 0}`;
          return {
            casa: cCasa?.team?.shortDisplayName || cCasa?.team?.displayName || 'Casa',
            fora: cFora?.team?.shortDisplayName || cFora?.team?.displayName || 'Fora',
            placarOuHora,
            status: st?.shortDetail || (st?.state === 'in' ? 'AO VIVO' : 'HOJE')
          };
        });
        return { liga: titulo, jogos };
      }
    } catch {}
  }
  return { liga: 'Futebol Mundial', jogos: [] };
}

async function handleStalkersV36(cmd, ctx) {
  const { sock, from, msg, sender, args } = ctx;
  if (!ALL_STALKERS_V36_COMMANDS.includes(cmd)) return false;

  const unif = resolverJidUnificado(sender);
  const textoArg = args.join(' ').trim();

  if (cmd === 'stalk') {
    const rede = (args[0] || '').toLowerCase();
    const alvo = args.slice(1).join(' ').trim();
    const mapa = {
      ff: 'ffstalk', freefire: 'ffstalk',
      tt: 'ttstalk', tiktok: 'ttstalk',
      ig: 'igstalk', insta: 'igstalk', instagram: 'igstalk',
      yt: 'ytstalk', youtube: 'ytstalk',
      gh: 'ghstalk', github: 'ghstalk',
      mc: 'mcstalk', minecraft: 'mcstalk',
      roblox: 'stalkroblox', rb: 'stalkroblox',
      spotify: 'spotifystalk'
    };
    if (!mapa[rede] || !alvo) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          '🔎 Stalker Universal de Redes & Jogos',
          'Consulte qualquer perfil público com Card Futurístico:\n' +
          '▸ *!stalktt <@user>* (ou *!ttstalk*) — TikTok\n' +
          '▸ *!stalkinsta <@user>* (ou *!igstalk*) — Instagram\n' +
          '▸ *!stalkyt <@canal>* (ou *!ytstalk*) — YouTube\n' +
          '▸ *!stalkmc <nick>* (ou *!mcstalk*) — Minecraft (Cabeça + Boneco 3D!)\n' +
          '▸ *!stalkff <UID>* (ou *!ffstalk*) — Free Fire\n' +
          '▸ *!robloxstalk <user>* — Roblox (Skin 3D + Badges + Mapas)\n' +
          '▸ *!ghstalk <user>* · *!spotifystalk <link>*'
        )
      }, { quoted: msg });
      return true;
    }
    return await handleStalkersV36(mapa[rede], { ...ctx, args: alvo.split(/\s+/) });
  }

  if (cmd === 'stalkroblox') {
    try {
      const d = await buscarPerfilRobloxCompleto(textoArg.split(/\s+/)[0]);
      const card = await gerarCardRobloxStalkV34(d);
      await sock.sendMessage(from, card ? { image: card, caption: decorarNatal(`🎮 Roblox · ${d.displayName}`, `👤 @${d.username} │ ID ${d.id}\n🔗 ${d.profileUrl}`) } : { text: d.profileUrl }, { quoted: msg });
    } catch (e) { await sock.sendMessage(from, { text: decorarNatal('Roblox Stalk', `✕ ${e.message}`) }, { quoted: msg }); }
    return true;
  }

  if (['ffstalk', 'stalkff', 'freefire'].includes(cmd)) {
    try {
      const ff = await buscarFreeFire(textoArg);
      const card = await gerarCardStalkerUniversalV36({
        plataforma: 'FREE FIRE', corAcento: '#fb923c', nome: ff.nome, handle: `UID ${ff.uid}`, idConta: ff.uid,
        bio: ff.bio, status: `Região ${ff.regiao}`, avatarUrl: ff.avatarUrl,
        stats: [
          { label: 'Nível', valor: ff.nivel }, { label: 'Likes', valor: fmtN(ff.likes) },
          { label: 'Rank BR', valor: ff.rankBr }, { label: 'Rank CS', valor: ff.rankCs },
          { label: 'Guilda', valor: String(ff.guilda).slice(0, 12) }, { label: 'Região', valor: ff.regiao }
        ],
        detalhes: [`Guilda Atual: ${ff.guilda}`, `Assinatura: ${ff.bio}`, `UID Oficial: ${ff.uid}`]
      });
      await sock.sendMessage(from, card ? { image: card, caption: decorarNatal(`🔥 Free Fire · ${ff.nome}`, `🆔 UID: \`${ff.uid}\` │ 🌟 Nível: *${ff.nivel}* │ ❤️ Likes: *${fmtN(ff.likes)}*\n🛡️ Guilda: *${ff.guilda}*`) } : { text: ff.nome }, { quoted: msg });
    } catch (e) { await sock.sendMessage(from, { text: decorarNatal('🔥 Free Fire Stalker', `✕ ${e.message}`) }, { quoted: msg }); }
    return true;
  }

  if (['ttstalk', 'stalktt', 'tiktokstalk', 'stalktiktok'].includes(cmd)) {
    try {
      const tt = await buscarTikTokStalk(textoArg);
      const card = await gerarCardStalkerUniversalV36({
        plataforma: 'TIKTOK', corAcento: '#fe2c55', nome: tt.nome, handle: tt.handle + (tt.verificado ? ' ✓' : ''),
        idConta: tt.id, bio: tt.bio, status: tt.verificado ? 'Verificado ✓' : 'Público', avatarUrl: tt.avatarUrl,
        stats: [
          { label: 'Seguidores', valor: fmtN(tt.seguidores) }, { label: 'Seguindo', valor: fmtN(tt.seguindo) },
          { label: 'Curtidas', valor: fmtN(tt.curtidas) }, { label: 'Vídeos', valor: fmtN(tt.videos) },
          { label: 'Verificado', valor: tt.verificado ? 'Sim ✓' : 'Não' }, { label: 'Rede', valor: 'TikTok' }
        ],
        detalhes: [`Link Oficial: ${tt.url}`, `Bio: ${tt.bio || 'Sem bio'}`]
      });
      await sock.sendMessage(from, card ? { image: card, caption: decorarNatal(`🎵 TikTok · ${tt.nome}`, `👤 ${tt.handle} │ 👥 *${fmtN(tt.seguidores)}* seguidores │ ❤️ *${fmtN(tt.curtidas)}* likes\n🔗 ${tt.url}`) } : { text: tt.url }, { quoted: msg });
    } catch (e) { await sock.sendMessage(from, { text: decorarNatal('🎵 TikTok Stalker', `✕ ${e.message}`) }, { quoted: msg }); }
    return true;
  }

  if (['igstalk', 'stalkig', 'instastalk', 'stalkinsta', 'stalkinstagram'].includes(cmd)) {
    try {
      const ig = await buscarInstagramStalk(textoArg);
      const card = await gerarCardStalkerUniversalV36({
        plataforma: 'INSTAGRAM', corAcento: '#ec4899', nome: ig.nome, handle: ig.handle + (ig.verificado ? ' ✓' : ''),
        idConta: ig.id || '', bio: ig.bio, status: ig.privado ? 'Privado' : 'Público', avatarUrl: ig.avatarUrl,
        stats: [
          { label: 'Seguidores', valor: fmtN(ig.seguidores) }, { label: 'Seguindo', valor: fmtN(ig.seguindo) },
          { label: 'Posts', valor: fmtN(ig.posts) }, { label: 'Verificado', valor: ig.verificado ? 'Sim ✓' : 'Não' },
          { label: 'Conta', valor: ig.privado ? 'Privada' : 'Aberta' }, { label: 'Rede', valor: 'Instagram' }
        ],
        detalhes: [`Link: ${ig.url}`, `Bio: ${ig.bio || 'Sem bio'}`]
      });
      await sock.sendMessage(from, card ? { image: card, caption: decorarNatal(`📸 Instagram · ${ig.nome}`, `👤 ${ig.handle} │ 👥 *${fmtN(ig.seguidores)}* seguidores │ 🖼️ *${fmtN(ig.posts)}* posts\n🔗 ${ig.url}`) } : { text: ig.url }, { quoted: msg });
    } catch (e) { await sock.sendMessage(from, { text: decorarNatal('📸 Instagram Stalker', `✕ ${e.message}`) }, { quoted: msg }); }
    return true;
  }

  if (['ytstalk', 'stalkyt', 'youtubestalk', 'stalkyoutube'].includes(cmd)) {
    try {
      const yt = await buscarYouTubeCanal(textoArg);
      const card = await gerarCardStalkerUniversalV36({
        plataforma: 'YOUTUBE', corAcento: '#ef4444', nome: yt.nome, handle: yt.handle, bio: yt.bio,
        status: yt.verificado ? 'Verificado ✓' : 'Canal', avatarUrl: yt.avatarUrl,
        avatarBuf: yt.avatarBuf,
        stats: [{ label: 'Inscritos', valor: yt.inscritos }, { label: 'Vídeos', valor: yt.videos }, { label: 'Plataforma', valor: 'YouTube' }],
        detalhes: [`Canal: ${yt.url}`]
      });
      await sock.sendMessage(from, card ? { image: card, caption: decorarNatal(`▶️ YouTube · ${yt.nome}`, `👥 *${yt.inscritos}* inscritos │ 🎬 *${yt.videos}* vídeos\n🔗 ${yt.url}`) } : { text: yt.url }, { quoted: msg });
    } catch (e) { await sock.sendMessage(from, { text: decorarNatal('▶️ YouTube Stalker', `✕ ${e.message}`) }, { quoted: msg }); }
    return true;
  }

  if (['ghstalk', 'stalkgh', 'github'].includes(cmd)) {
    try {
      const gh = await buscarGitHub(textoArg);
      const card = await gerarCardStalkerUniversalV36({
        plataforma: 'GITHUB', corAcento: '#38bdf8', nome: gh.nome, handle: gh.handle, idConta: gh.id, bio: gh.bio,
        criadoEm: gh.criadoEm, status: 'Dev Ativo', avatarUrl: gh.avatarUrl,
        stats: [{ label: 'Repos', valor: gh.repos }, { label: 'Seguidores', valor: fmtN(gh.seguidores) }, { label: 'Seguindo', valor: fmtN(gh.seguindo) }],
        detalhes: [`Local: ${gh.local}`, `URL: ${gh.url}`]
      });
      await sock.sendMessage(from, card ? { image: card, caption: decorarNatal(`💻 GitHub · ${gh.nome}`, `📦 *${gh.repos}* repositórios │ 👥 *${gh.seguidores}* seguidores\n🔗 ${gh.url}`) } : { text: gh.url }, { quoted: msg });
    } catch (e) { await sock.sendMessage(from, { text: decorarNatal('💻 GitHub', `✕ ${e.message}`) }, { quoted: msg }); }
    return true;
  }

  // ==================== MINECRAFT STALK COM CABEÇA + BONECO 3D DA SKIN DO LADO! ====================
  if (['mcstalk', 'stalkmc', 'minecraftstalk', 'stalkminecraft', 'skinmc'].includes(cmd)) {
    try {
      const mc = await buscarMinecraft(textoArg);
      let bodyUsar = mc.bodyUrl;
      // Testa se Visage respondeu rápido, senão usa mc-heads body!
      try {
        await axios.head(mc.bodyUrl, { timeout: 4500 });
      } catch {
        bodyUsar = mc.bodyFallback;
      }
      const card = await gerarCardMinecraftV38({
        nome: mc.nome,
        uuid: mc.uuid,
        edicao: 'Java Edition',
        headUrl: mc.headUrl,
        bodyUrl: bodyUsar,
        skinUrl: mc.skinUrl
      });
      await sock.sendMessage(from, card ? { image: card, caption: decorarNatal(`⛏️ Minecraft · ${mc.nome}`, `👤 *Jogador:* *${mc.nome}* _(Cabeça + Boneco 3D da Skin)_\n🆔 *UUID:* \`${mc.uuid}\`\n🔗 *NameMC:* ${mc.skinUrl}`) } : { text: mc.nome }, { quoted: msg });
    } catch (e) { await sock.sendMessage(from, { text: decorarNatal('⛏️ Minecraft Stalker', `✕ ${e.message}`) }, { quoted: msg }); }
    return true;
  }

  if (['spotifystalk', 'stalkspotify'].includes(cmd)) {
    if (!textoArg) { await sock.sendMessage(from, { text: decorarNatal('🎧 Spotify', 'Envie um link público do Spotify (perfil, música ou playlist)!') }, { quoted: msg }); return true; }
    try {
      const targetUrl = /^https?:\/\//i.test(textoArg) ? textoArg : `https://open.spotify.com/user/${encodeURIComponent(textoArg)}`;
      const { data } = await axios.get(`https://open.spotify.com/oembed?url=${encodeURIComponent(targetUrl)}`, { timeout: 8000 });
      const card = await gerarCardStalkerUniversalV36({
        plataforma: 'SPOTIFY', corAcento: '#1db954', nome: data.title || textoArg, handle: data.provider_name || 'Spotify',
        bio: 'Conteúdo público verificado no Spotify', status: 'Público', avatarUrl: data.thumbnail_url || null,
        stats: [{ label: 'Tipo', valor: data.type || 'link' }, { label: 'Plataforma', valor: 'Spotify' }, { label: 'Acesso', valor: 'Público' }],
        detalhes: [`Link: ${targetUrl}`]
      });
      await sock.sendMessage(from, card ? { image: card, caption: decorarNatal(`🎧 Spotify · ${data.title}`, `🔗 ${targetUrl}`) } : { text: targetUrl }, { quoted: msg });
    } catch { await sock.sendMessage(from, { text: decorarNatal('🎧 Spotify', '◈ Envie um link público válido de música, álbum, artista ou perfil do Spotify!') }, { quoted: msg }); }
    return true;
  }

  if (['lastfm', 'lt', 'topart', 'topalb'].includes(cmd)) {
    const fmDb = loadDB('lastfm_v33', {});
    const userFm = (textoArg && !textoArg.startsWith('!')) ? textoArg.split(/\s+/)[0] : fmDb[unif];
    if (!userFm) {
      await sock.sendMessage(from, { text: decorarNatal('🎧 Last.fm', 'Vincule seu usuário primeiro com *!configfm seu_usuario* (ou digite *!lastfm seu_usuario*)!') }, { quoted: msg });
      return true;
    }
    try {
      const { data: html } = await axios.get(`https://www.last.fm/user/${encodeURIComponent(userFm)}`, {
        headers: { 'User-Agent': UA, 'Accept-Language': 'pt-BR,pt;q=0.9' }, timeout: 9000
      });
      const mScrob = html.match(/header-metadata-display[\s\S]*?<a[^>]*>([\d.,]+)<\/a>/i);
      const mTrack = html.match(/class="chartlist-name"[\s\S]*?title="([^"]+)"/i);
      const mArt = html.match(/class="chartlist-artist"[\s\S]*?title="([^"]+)"/i);
      const mImg = html.match(/class="chartlist-image"[\s\S]*?<img[^>]+src="([^"]+)"/i);
      const aoVivo = /Scrobbling now|Ouvindo agora/i.test(html);
      const musica = unescHtml(mTrack?.[1] || 'Nenhuma faixa recente');
      const artista = unescHtml(mArt?.[1] || '—');
      const scrobbles = mScrob?.[1] || '—';
      const capaUrl = mImg?.[1] ? mImg[1].replace('/64s/', '/300x300/') : null;
      const card = await gerarCardLastFMV36({ usuario: userFm, musica, artista, album: 'Last.fm Profile', scrobbles, aoVivo, capaUrl });
      const cap = decorarNatal(`🎧 Last.fm · ${userFm}`, `👤 *Usuário:* ${userFm}  │  💿 *Scrobbles:* ${scrobbles}\n📡 *Status:* ${aoVivo ? 'Ao vivo 🟢' : 'Última faixa'}\n🎵 *Música:* ${musica}\n🎸 *Artista:* ${artista}`);
      await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
    } catch {
      await sock.sendMessage(from, { text: decorarNatal('🎧 Last.fm', `Perfil *${userFm}*:\nhttps://www.last.fm/user/${encodeURIComponent(userFm)}`) }, { quoted: msg });
    }
    return true;
  }

  if (cmd === 'partidas' || cmd === 'jogoshoje') {
    const res = await buscarJogosDeHojeAoVivo();
    const card = await gerarCardPartidasFutebolV36({ liga: res.liga, jogos: res.jogos });
    const txtJogos = res.jogos.length
      ? res.jogos.map(j => `⚽ *${j.casa}* \`${j.placarOuHora}\` *${j.fora}* _(${j.status})_`).join('\n')
      : 'Nenhum jogo oficial encontrado agora para as principais ligas.';
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal(`⚽ ${res.liga}`, txtJogos) } : { text: decorarNatal('⚽ Partidas', txtJogos) }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = {
  handleStalkersV36,
  ALL_STALKERS_V36_COMMANDS
};
