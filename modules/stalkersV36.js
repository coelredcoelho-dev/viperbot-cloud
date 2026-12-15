const axios = require('axios');
const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal } = require('../utils/natal');
const { resolverJidUnificado } = require('../utils/jidResolver');
const {
  gerarCardStalkerUniversalV36,
  gerarCardLastFMV36,
  gerarCardPartidasFutebolV36
} = require('../utils/cardsV36');
const { buscarPerfilRobloxCompleto, gerarCardRobloxStalkV34 } = require('../utils/robloxStalkV34');

const ALL_STALKERS_V36_COMMANDS = [
  'stalk', 'ffstalk', 'freefire', 'ttstalk', 'tiktokstalk', 'igstalk', 'instastalk',
  'ytstalk', 'youtubestalk', 'ghstalk', 'github', 'mcstalk', 'minecraftstalk',
  'spotifystalk', 'lastfm', 'lt', 'topart', 'topalb', 'partidas', 'jogoshoje'
];

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36';

function fmtN(n) {
  const v = Number(n || 0);
  if (isNaN(v)) return String(n || '0');
  if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (v >= 10_000) return `${(v / 1_000).toFixed(1)}K`;
  return v.toLocaleString('pt-BR');
}

async function buscarFreeFire(uidRaw) {
  const uid = String(uidRaw || '').replace(/\D/g, '');
  if (!uid || uid.length < 5) throw new Error('Informe o UID numérico do Free Fire! Ex: !ffstalk 123456789');

  const endpoints = [
    `https://api.siputzx.my.id/api/stalk/freefire?uid=${uid}`,
    `https://api.vreden.my.id/api/ffstalk?id=${uid}`,
    `https://ff-info-api.vercel.app/api/info?uid=${uid}&region=BR`,
    `https://api.agatz.xyz/api/ffstalk?id=${uid}`
  ];
  for (const ep of endpoints) {
    try {
      const { data } = await axios.get(ep, { headers: { 'User-Agent': UA }, timeout: 9000 });
      const d = data?.data || data?.result || data?.basicInfo || data;
      const nick = d?.nickname || d?.name || d?.username || d?.AccountName || d?.basicInfo?.nickname;
      if (nick) {
        const b = d?.basicInfo || d;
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
  throw new Error(`Não consegui puxar o UID ${uid} agora (servidor público do Free Fire ocupado). Tente novamente em alguns segundos!`);
}

async function buscarTikTokStalk(userRaw) {
  const u = String(userRaw || '').replace(/^@/, '').trim();
  if (!u) throw new Error('Informe o @ do TikTok! Ex: !ttstalk khaby.lame');

  // 1. TikWM User Info API (super estável!)
  try {
    const { data } = await axios.get(`https://www.tikwm.com/api/user/info?unique_id=${encodeURIComponent(u)}`, {
      headers: { 'User-Agent': UA, Referer: 'https://www.tikwm.com/' },
      timeout: 10000
    });
    const info = data?.data;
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

  // 2. Fallback Siputzx / Vreden
  for (const ep of [
    `https://api.siputzx.my.id/api/stalk/tiktok?username=${encodeURIComponent(u)}`,
    `https://api.vreden.my.id/api/tiktokstalk?query=${encodeURIComponent(u)}`
  ]) {
    try {
      const { data } = await axios.get(ep, { headers: { 'User-Agent': UA }, timeout: 9000 });
      const d = data?.data || data?.result;
      const usr = d?.user || d;
      const st = d?.stats || d;
      if (usr?.uniqueId || usr?.username) {
        const un = usr.uniqueId || usr.username;
        return {
          nome: usr.nickname || usr.name || un,
          handle: '@' + un,
          id: usr.id || '',
          bio: usr.signature || usr.bio || '',
          verificado: Boolean(usr.verified),
          avatarUrl: usr.avatarLarger || usr.avatar || null,
          seguidores: st.followerCount || st.followers || 0,
          seguindo: st.followingCount || st.following || 0,
          curtidas: st.heartCount || st.likes || 0,
          videos: st.videoCount || st.videos || 0,
          url: `https://www.tiktok.com/@${un}`
        };
      }
    } catch {}
  }
  throw new Error(`Perfil TikTok "@${u}" não encontrado ou privado!`);
}

async function buscarInstagramStalk(userRaw) {
  const u = String(userRaw || '').replace(/^@/, '').trim();
  if (!u) throw new Error('Informe o @ do Instagram! Ex: !igstalk instagram');

  // 1. Relays públicos IG Stalk
  for (const ep of [
    `https://api.siputzx.my.id/api/stalk/instagram?username=${encodeURIComponent(u)}`,
    `https://api.vreden.my.id/api/igstalk?query=${encodeURIComponent(u)}`,
    `https://api.agatz.xyz/api/igstalk?username=${encodeURIComponent(u)}`
  ]) {
    try {
      const { data } = await axios.get(ep, { headers: { 'User-Agent': UA }, timeout: 9500 });
      const d = data?.data || data?.result;
      if (d?.username || d?.full_name || d?.fullname) {
        return {
          nome: d.full_name || d.fullname || d.name || u,
          handle: '@' + (d.username || u),
          bio: d.biography || d.bio || '',
          verificado: Boolean(d.is_verified || d.verified),
          privado: Boolean(d.is_private || d.private),
          avatarUrl: d.profile_pic_url_hd || d.profile_pic_url || d.photo || d.avatar || null,
          seguidores: d.followers_count ?? d.followers ?? 0,
          seguindo: d.following_count ?? d.following ?? 0,
          posts: d.posts_count ?? d.posts ?? 0,
          url: `https://www.instagram.com/${d.username || u}/`
        };
      }
    } catch {}
  }

  // 2. Fallback meta-tags públicos da página do Instagram
  try {
    const { data: html } = await axios.get(`https://www.instagram.com/${encodeURIComponent(u)}/`, {
      headers: { 'User-Agent': UA, 'Accept-Language': 'pt-BR,pt;q=0.9' },
      timeout: 8000
    });
    const mDesc = html.match(/property="og:description" content="([^"]+)"/i);
    const mImg = html.match(/property="og:image" content="([^"]+)"/i);
    const mTit = html.match(/property="og:title" content="([^"]+)"/i);
    if (mDesc || mTit) {
      const desc = (mDesc?.[1] || '').replace(/&amp;/g, '&').replace(/&#x27;/g, "'");
      const mF = desc.match(/([\d.,]+[KMB]?)\s+Followers/i);
      const mFg = desc.match(/([\d.,]+[KMB]?)\s+Following/i);
      const mP = desc.match(/([\d.,]+[KMB]?)\s+Posts/i);
      return {
        nome: (mTit?.[1] || u).split('(')[0].trim(),
        handle: '@' + u,
        bio: desc.split('—')[1]?.trim() || desc.slice(0, 110),
        verificado: false,
        privado: false,
        avatarUrl: mImg?.[1]?.replace(/&amp;/g, '&') || null,
        seguidores: mF?.[1] || '—',
        seguindo: mFg?.[1] || '—',
        posts: mP?.[1] || '—',
        url: `https://www.instagram.com/${u}/`
      };
    }
  } catch {}

  throw new Error(`Não consegui acessar o perfil Instagram "@${u}" agora (pode ser privado ou estar bloqueando consultas temporariamente).`);
}

async function buscarYouTubeCanal(canalRaw) {
  const q = String(canalRaw || '').replace(/^@/, '').trim();
  if (!q) throw new Error('Informe o nome ou @ do canal do YouTube! Ex: !ytstalk mrbeast');

  for (const host of ['https://api.piped.private.coffee', 'https://pipedapi.kavin.rocks', 'https://pipedapi.adminforge.de']) {
    try {
      const { data } = await axios.get(`${host}/search`, { params: { q, filter: 'channels' }, timeout: 8000 });
      const ch = (data?.items || []).find(x => x.type === 'channel' || x.url?.includes('/channel/'));
      if (ch) {
        return {
          nome: ch.name || q,
          handle: '@' + q,
          bio: ch.description || 'Canal oficial no YouTube',
          verificado: Boolean(ch.verified),
          avatarUrl: ch.thumbnail || null,
          inscritos: ch.subscribers >= 0 ? fmtN(ch.subscribers) : 'Oculto',
          videos: ch.videos >= 0 ? fmtN(ch.videos) : '—',
          url: ch.url?.startsWith('http') ? ch.url : `https://www.youtube.com${ch.url || '/@' + q}`
        };
      }
    } catch {}
  }
  throw new Error(`Canal "${q}" não encontrado no YouTube!`);
}

async function buscarGitHub(userRaw) {
  const u = String(userRaw || '').replace(/^@/, '').trim();
  if (!u) throw new Error('Informe o usuário do GitHub! Ex: !ghstalk torvalds');
  const { data } = await axios.get(`https://api.github.com/users/${encodeURIComponent(u)}`, {
    headers: { 'User-Agent': 'ViperBot-v36' },
    timeout: 8000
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
  if (!nick) throw new Error('Informe o nick do Minecraft! Ex: !mcstalk Notch');
  const { data } = await axios.get(`https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(nick)}`, { timeout: 8000 });
  if (!data?.id) throw new Error(`Jogador "${nick}" não encontrado no Minecraft Java!`);
  return {
    nome: data.name,
    uuid: data.id,
    avatarUrl: `https://mc-heads.net/body/${encodeURIComponent(data.id)}/right`,
    headUrl: `https://mc-heads.net/avatar/${encodeURIComponent(data.id)}/256`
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

  // ==================== 1. STALKER UNIVERSAL (!stalk <rede> <user>) ====================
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
      roblox: 'robloxstalk', rb: 'robloxstalk',
      spotify: 'spotifystalk'
    };
    if (!mapa[rede] || !alvo) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          '🔎 Stalker Universal de Redes & Jogos',
          'Consulte qualquer perfil público com Card VIP detalhado:\n' +
          '▸ *!ffstalk <UID>* — Free Fire\n' +
          '▸ *!ttstalk <@user>* — TikTok\n' +
          '▸ *!igstalk <@user>* — Instagram\n' +
          '▸ *!ytstalk <@canal>* — YouTube\n' +
          '▸ *!robloxstalk <user>* — Roblox (Skin 3D + Badges + Mapas)\n' +
          '▸ *!mcstalk <nick>* — Minecraft (Skin 3D + UUID)\n' +
          '▸ *!ghstalk <user>* — GitHub\n' +
          '▸ *!spotifystalk <link ou user>* — Perfil/Playlist pública do Spotify\n' +
          '› Ou use: *!stalk tiktok @usuario*'
        )
      }, { quoted: msg });
      return true;
    }
    if (mapa[rede] === 'robloxstalk') {
      try {
        const d = await buscarPerfilRobloxCompleto(alvo);
        const card = await gerarCardRobloxStalkV34(d);
        await sock.sendMessage(from, card ? { image: card, caption: decorarNatal(`🎮 Roblox · ${d.displayName}`, `👤 @${d.username} │ ID ${d.id}\n🔗 ${d.profileUrl}`) } : { text: d.profileUrl }, { quoted: msg });
      } catch (e) { await sock.sendMessage(from, { text: decorarNatal('Roblox Stalk', `✕ ${e.message}`) }, { quoted: msg }); }
      return true;
    }
    return await handleStalkersV36(mapa[rede], { ...ctx, args: alvo.split(/\s+/) });
  }

  // ==================== 2. FREE FIRE (!ffstalk / !freefire) ====================
  if (cmd === 'ffstalk' || cmd === 'freefire') {
    try {
      const ff = await buscarFreeFire(textoArg);
      const card = await gerarCardStalkerUniversalV36({
        plataforma: 'FREE FIRE',
        corAcento: '#fb923c',
        nome: ff.nome,
        handle: `UID ${ff.uid}`,
        idConta: ff.uid,
        bio: ff.bio,
        status: `Região ${ff.regiao}`,
        avatarUrl: ff.avatarUrl,
        stats: [
          { label: 'Nível', valor: ff.nivel },
          { label: 'Likes', valor: fmtN(ff.likes) },
          { label: 'Rank BR', valor: ff.rankBr },
          { label: 'Rank CS', valor: ff.rankCs },
          { label: 'Guilda', valor: String(ff.guilda).slice(0, 12) },
          { label: 'Região', valor: ff.regiao }
        ],
        detalhes: [
          `Guilda Atual: ${ff.guilda}`,
          `Assinatura: ${ff.bio}`,
          `UID Oficial: ${ff.uid}`
        ]
      });
      await sock.sendMessage(from, card ? { image: card, caption: decorarNatal(`🔥 Free Fire · ${ff.nome}`, `🆔 UID: \`${ff.uid}\` │ 🌟 Nível: *${ff.nivel}* │ ❤️ Likes: *${fmtN(ff.likes)}*\n🛡️ Guilda: *${ff.guilda}*`) } : { text: ff.nome }, { quoted: msg });
    } catch (e) {
      await sock.sendMessage(from, { text: decorarNatal('🔥 Free Fire Stalker', `✕ ${e.message}`) }, { quoted: msg });
    }
    return true;
  }

  // ==================== 3. TIKTOK (!ttstalk / !tiktokstalk) ====================
  if (cmd === 'ttstalk' || cmd === 'tiktokstalk') {
    try {
      const tt = await buscarTikTokStalk(textoArg);
      const card = await gerarCardStalkerUniversalV36({
        plataforma: 'TIKTOK',
        corAcento: '#fe2c55',
        nome: tt.nome,
        handle: tt.handle + (tt.verificado ? ' ✓' : ''),
        idConta: tt.id,
        bio: tt.bio,
        status: tt.verificado ? 'Verificado ✓' : 'Público',
        avatarUrl: tt.avatarUrl,
        stats: [
          { label: 'Seguidores', valor: fmtN(tt.seguidores) },
          { label: 'Seguindo', valor: fmtN(tt.seguindo) },
          { label: 'Curtidas', valor: fmtN(tt.curtidas) },
          { label: 'Vídeos', valor: fmtN(tt.videos) },
          { label: 'Verificado', valor: tt.verificado ? 'Sim ✓' : 'Não' },
          { label: 'Rede', valor: 'TikTok' }
        ],
        detalhes: [`Link Oficial: ${tt.url}`, `Bio: ${tt.bio || 'Sem bio'}`]
      });
      await sock.sendMessage(from, card ? { image: card, caption: decorarNatal(`🎵 TikTok · ${tt.nome}`, `👤 ${tt.handle} │ 👥 *${fmtN(tt.seguidores)}* seguidores │ ❤️ *${fmtN(tt.curtidas)}* likes\n🔗 ${tt.url}`) } : { text: tt.url }, { quoted: msg });
    } catch (e) {
      await sock.sendMessage(from, { text: decorarNatal('🎵 TikTok Stalker', `✕ ${e.message}`) }, { quoted: msg });
    }
    return true;
  }

  // ==================== 4. INSTAGRAM (!igstalk / !instastalk) ====================
  if (cmd === 'igstalk' || cmd === 'instastalk') {
    try {
      const ig = await buscarInstagramStalk(textoArg);
      const card = await gerarCardStalkerUniversalV36({
        plataforma: 'INSTAGRAM',
        corAcento: '#ec4899',
        nome: ig.nome,
        handle: ig.handle + (ig.verificado ? ' ✓' : ''),
        bio: ig.bio,
        status: ig.privado ? 'Privado 🔒' : 'Público',
        avatarUrl: ig.avatarUrl,
        stats: [
          { label: 'Seguidores', valor: fmtN(ig.seguidores) },
          { label: 'Seguindo', valor: fmtN(ig.seguindo) },
          { label: 'Posts', valor: fmtN(ig.posts) },
          { label: 'Verificado', valor: ig.verificado ? 'Sim ✓' : 'Não' },
          { label: 'Conta', valor: ig.privado ? 'Privada' : 'Aberta' },
          { label: 'Rede', valor: 'Instagram' }
        ],
        detalhes: [`Link: ${ig.url}`, `Bio: ${ig.bio || 'Sem bio'}`]
      });
      await sock.sendMessage(from, card ? { image: card, caption: decorarNatal(`📸 Instagram · ${ig.nome}`, `👤 ${ig.handle} │ 👥 *${fmtN(ig.seguidores)}* seguidores │ 🖼️ *${fmtN(ig.posts)}* posts\n🔗 ${ig.url}`) } : { text: ig.url }, { quoted: msg });
    } catch (e) {
      await sock.sendMessage(from, { text: decorarNatal('📸 Instagram Stalker', `✕ ${e.message}`) }, { quoted: msg });
    }
    return true;
  }

  // ==================== 5. YOUTUBE, GITHUB, MINECRAFT & SPOTIFY PUBLIC PROFILE ====================
  if (cmd === 'ytstalk' || cmd === 'youtubestalk') {
    try {
      const yt = await buscarYouTubeCanal(textoArg);
      const card = await gerarCardStalkerUniversalV36({
        plataforma: 'YOUTUBE', corAcento: '#ef4444', nome: yt.nome, handle: yt.handle, bio: yt.bio,
        status: yt.verificado ? 'Verificado ✓' : 'Canal', avatarUrl: yt.avatarUrl,
        stats: [{ label: 'Inscritos', valor: yt.inscritos }, { label: 'Vídeos', valor: yt.videos }, { label: 'Plataforma', valor: 'YouTube' }],
        detalhes: [`Canal: ${yt.url}`]
      });
      await sock.sendMessage(from, card ? { image: card, caption: decorarNatal(`▶️ YouTube · ${yt.nome}`, `👥 *${yt.inscritos}* inscritos │ 🎬 *${yt.videos}* vídeos\n🔗 ${yt.url}`) } : { text: yt.url }, { quoted: msg });
    } catch (e) { await sock.sendMessage(from, { text: decorarNatal('▶️ YouTube Stalker', `✕ ${e.message}`) }, { quoted: msg }); }
    return true;
  }

  if (cmd === 'ghstalk' || cmd === 'github') {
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

  if (cmd === 'mcstalk' || cmd === 'minecraftstalk') {
    try {
      const mc = await buscarMinecraft(textoArg);
      const card = await gerarCardStalkerUniversalV36({
        plataforma: 'MINECRAFT', corAcento: '#4ade80', nome: mc.nome, handle: mc.nome, idConta: mc.uuid.slice(0, 12),
        bio: 'Jogador Oficial Minecraft Java Edition', status: 'Original ✓', avatarUrl: mc.headUrl,
        stats: [{ label: 'Edição', valor: 'Java' }, { label: 'Skin 3D', valor: 'Ativa ✓' }, { label: 'Conta', valor: 'Oficial' }],
        detalhes: [`UUID: ${mc.uuid}`, `Skin completa: https://namemc.com/profile/${mc.nome}`]
      });
      await sock.sendMessage(from, card ? { image: card, caption: decorarNatal(`⛏️ Minecraft · ${mc.nome}`, `🆔 UUID: \`${mc.uuid}\`\n🔗 https://namemc.com/profile/${mc.nome}`) } : { text: mc.nome }, { quoted: msg });
    } catch (e) { await sock.sendMessage(from, { text: decorarNatal('⛏️ Minecraft', `✕ ${e.message}`) }, { quoted: msg }); }
    return true;
  }

  if (cmd === 'spotifystalk') {
    if (!textoArg) { await sock.sendMessage(from, { text: decorarNatal('🎧 Spotify Perfil / Playlist', 'Envie um link público do Spotify (perfil, música ou playlist)!\n› Ex: *!spotifystalk https://open.spotify.com/track/...*') }, { quoted: msg }); return true; }
    try {
      const targetUrl = /^https?:\/\//i.test(textoArg) ? textoArg : `https://open.spotify.com/user/${encodeURIComponent(textoArg)}`;
      const { data } = await axios.get(`https://open.spotify.com/oembed?url=${encodeURIComponent(targetUrl)}`, { timeout: 8000 });
      const card = await gerarCardStalkerUniversalV36({
        plataforma: 'SPOTIFY', corAcento: '#1db954', nome: data.title || textoArg, handle: data.provider_name || 'Spotify',
        bio: `Conteúdo público verificado no Spotify`, status: 'Spotify Público', avatarUrl: data.thumbnail_url || null,
        stats: [{ label: 'Tipo', valor: data.type || 'link' }, { label: 'Plataforma', valor: 'Spotify' }, { label: 'Acesso', valor: 'Público' }],
        detalhes: [`Link: ${targetUrl}`]
      });
      await sock.sendMessage(from, card ? { image: card, caption: decorarNatal(`🎧 Spotify · ${data.title}`, `🔗 ${targetUrl}`) } : { text: targetUrl }, { quoted: msg });
    } catch {
      await sock.sendMessage(from, { text: decorarNatal('🎧 Spotify', '◈ Envie um link público válido de música, álbum, artista ou perfil do Spotify!') }, { quoted: msg });
    }
    return true;
  }

  // ==================== 6. LIVE LAST.FM + VIPERION VINYL CARD ====================
  if (['lastfm', 'lt', 'topart', 'topalb'].includes(cmd)) {
    const fmDb = loadDB('lastfm_v33', {});
    const userFm = (textoArg && !textoArg.startsWith('!')) ? textoArg.split(/\s+/)[0] : fmDb[unif];
    if (!userFm) {
      await sock.sendMessage(from, { text: decorarNatal('🎧 Last.fm', 'Vincule seu usuário primeiro com *!configfm seu_usuario* (ou digite *!lastfm seu_usuario*)!') }, { quoted: msg });
      return true;
    }
    try {
      // Tenta API pública Last.fm ou scraping limpo da página pública do perfil!
      const { data: html } = await axios.get(`https://www.last.fm/user/${encodeURIComponent(userFm)}`, {
        headers: { 'User-Agent': UA, 'Accept-Language': 'pt-BR,pt;q=0.9' },
        timeout: 9000
      });
      const mScrob = html.match(/header-metadata-display[\s\S]*?<a[^>]*>([\d.,]+)<\/a>/i);
      const mTrack = html.match(/class="chartlist-name"[\s\S]*?title="([^"]+)"/i);
      const mArt = html.match(/class="chartlist-artist"[\s\S]*?title="([^"]+)"/i);
      const mImg = html.match(/class="chartlist-image"[\s\S]*?<img[^>]+src="([^"]+)"/i);
      const aoVivo = /Scrobbling now|Ouvindo agora/i.test(html);

      const musica = (mTrack?.[1] || 'Nenhuma faixa recente').replace(/&amp;/g, '&').replace(/&#39;/g, "'");
      const artista = (mArt?.[1] || '—').replace(/&amp;/g, '&').replace(/&#39;/g, "'");
      const scrobbles = mScrob?.[1] || '—';
      const capaUrl = mImg?.[1] ? mImg[1].replace('/64s/', '/300x300/') : null;

      const card = await gerarCardLastFMV36({ usuario: userFm, musica, artista, album: 'Last.fm Profile', scrobbles, aoVivo, capaUrl });
      const cap = decorarNatal(
        `🎧 Last.fm · ${userFm}`,
        `👤 *Usuário:* ${userFm}  │  💿 *Scrobbles:* ${scrobbles}\n` +
        `📡 *Status:* ${aoVivo ? 'Ao vivo 🟢' : 'Última faixa tocada'}\n` +
        `🎵 *Música:* ${musica}\n🎸 *Artista:* ${artista}\n🔗 https://www.last.fm/user/${encodeURIComponent(userFm)}`
      );
      await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
    } catch {
      await sock.sendMessage(from, { text: decorarNatal('🎧 Last.fm', `Perfil *${userFm}*:\nhttps://www.last.fm/user/${encodeURIComponent(userFm)}`) }, { quoted: msg });
    }
    return true;
  }

  // ==================== 7. PARTIDAS DE FUTEBOL AO VIVO + VIPERION MATCHDAY CARD ====================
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
