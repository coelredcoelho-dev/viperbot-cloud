const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { GAMES_CATALOG_V36, GAME_BY_SLUG } = require('./webAppGamesListV36');
const { botState } = require('./botState');

// Salas Multiplayer em RAM (1v1, 2v2 & Cooperativo — limpa salas antigas > 2h automaticamente!)
const salasJogos = new Map();

setInterval(() => {
  const lim = Date.now() - 2 * 60 * 60 * 1000;
  for (const [id, r] of salasJogos.entries()) {
    if ((r.updatedAt || r.createdAt) < lim) salasJogos.delete(id);
  }
}, 15 * 60 * 1000);

function criarSalaJogo({ slug = 'velha', modo = '1v1', criador = 'Jogador 1', grupo = '' } = {}) {
  const g = GAME_BY_SLUG.get(slug) || GAMES_CATALOG_V36[0];
  const id = crypto.randomBytes(3).toString('hex').toUpperCase();
  const sala = {
    id,
    slug: g.slug,
    nomeJogo: g.nome,
    modo: ['1v1', '2v2', 'solo'].includes(modo) ? modo : (g.modos[0] || '1v1'),
    criador: String(criador || 'Jogador').slice(0, 24),
    grupo,
    jogadores: [],
    estado: {
      turno: 0,
      board: null,
      scoreA: 0,
      scoreB: 0,
      tugPos: 50,
      strokes: [],
      word: '',
      guesses: [],
      vencedor: '',
      rodada: 1,
      moves: {}
    },
    mensagens: [],
    createdAt: Date.now(),
    updatedAt: Date.now()
  };
  salasJogos.set(id, sala);
  return sala;
}

function getSalaJogo(id) {
  return salasJogos.get(String(id || '').toUpperCase()) || null;
}

function aplicarAcaoSala(id, body = {}) {
  const sala = getSalaJogo(id);
  if (!sala) return null;
  sala.updatedAt = Date.now();

  const tipo = String(body.tipo || '').toLowerCase();
  const player = String(body.player || 'Visitante').slice(0, 22);
  const team = body.team === 'B' ? 'B' : 'A';

  if (tipo === 'join') {
    let p = sala.jogadores.find(x => x.nome === player);
    if (!p) {
      const assignedTeam = sala.jogadores.filter(x => x.team === 'A').length <= sala.jogadores.filter(x => x.team === 'B').length ? 'A' : 'B';
      p = { nome: player, team: body.team || assignedTeam, pontos: 0, ultimoPing: Date.now() };
      sala.jogadores.push(p);
    } else {
      p.ultimoPing = Date.now();
    }
  } else if (tipo === 'board_move' && body.board) {
    sala.estado.board = body.board;
    if (typeof body.turno === 'number') sala.estado.turno = body.turno;
    if (body.vencedor) sala.estado.vencedor = String(body.vencedor).slice(0, 40);
  } else if (tipo === 'score_add') {
    const pts = Math.max(1, Math.min(500, Number(body.pts || 1)));
    if (team === 'A') sala.estado.scoreA += pts;
    else sala.estado.scoreB += pts;
    const p = sala.jogadores.find(x => x.nome === player);
    if (p) p.pontos += pts;
  } else if (tipo === 'tug_pull') {
    const delta = team === 'A' ? -3 : 3;
    sala.estado.tugPos = Math.max(0, Math.min(100, (sala.estado.tugPos ?? 50) + delta));
    if (sala.estado.tugPos <= 4) sala.estado.vencedor = 'EQUIPE A (Turquesa) VENCEU!';
    if (sala.estado.tugPos >= 96) sala.estado.vencedor = 'EQUIPE B (Safira) VENCEU!';
  } else if (tipo === 'draw_stroke' && body.stroke) {
    sala.estado.strokes.push(body.stroke);
    if (sala.estado.strokes.length > 400) sala.estado.strokes = sala.estado.strokes.slice(-400);
  } else if (tipo === 'draw_clear') {
    sala.estado.strokes = [];
  } else if (tipo === 'ppt_pick' && body.pick) {
    sala.estado.moves[player] = String(body.pick);
  } else if (tipo === 'chat' && body.texto) {
    sala.mensagens.push({ autor: player, texto: String(body.texto).slice(0, 120), ts: Date.now() });
    if (sala.mensagens.length > 25) sala.mensagens.shift();
  } else if (tipo === 'reset') {
    sala.estado = { turno: 0, board: null, scoreA: 0, scoreB: 0, tugPos: 50, strokes: [], word: '', guesses: [], vencedor: '', rodada: (sala.estado.rodada || 1) + 1, moves: {} };
  }

  return sala;
}

const TEMAS_WEB = {
  vipersun:      { bg1: '#2b0f06', bg2: '#7c2d12', card: '#431407', border: '#ea580c', acc: '#facc15', acc2: '#fb923c', badge: '☀️ VIPERSUN · NEW ERA TROPICAL' },
  natal:         { bg1: '#041219', bg2: '#092a22', card: '#081d22', border: '#1b4f45', acc: '#48f5c7', acc2: '#facc15', accRed: '#ef4444', badgeBg: '#0b382d', title: 'ViperBot · Edição de Natal 🎄' },
  viperion:      { bg1: '#031018', bg2: '#072233', card: '#081b27', border: '#144459', acc: '#48f5c7', acc2: '#38bdf8', badgeBg: '#063d34', title: 'ViperBot · Second Chance' },
  intergalactic: { bg1: '#070614', bg2: '#1a1038', card: '#120c29', border: '#3c2578', acc: '#c084fc', acc2: '#38bdf8', badgeBg: '#2e1065', title: 'Intergalactic · Estrelas' },
  sakura:        { bg1: '#1a0713', bg2: '#381029', card: '#260b1d', border: '#6b1d4a', acc: '#f472b6', acc2: '#fbcfe8', badgeBg: '#500724', title: 'ViperBot · Sakura Edition' },
  cyber:         { bg1: '#050816', bg2: '#111638', card: '#0d122e', border: '#2a377a', acc: '#00f5d4', acc2: '#f43f5e', badgeBg: '#0a2e38', title: 'ViperBot · Cyber Neon' },
  ouro:          { bg1: '#140f04', bg2: '#2e2208', card: '#1f1706', border: '#6b4f12', acc: '#facc15', acc2: '#fb923c', badgeBg: '#422006', title: 'ViperBot · Royal Gold' }
};

function getTemaWeb(temaKey) {
  return TEMAS_WEB[String(temaKey || 'vipersun').toLowerCase()] || TEMAS_WEB.vipersun;
}

/**
 * 1. RENDERIZA O MENU INTERATIVO WEBAPP ESTILO VIPERION (Com a foto/GIF menu_2.gif + busca ao vivo + Enviar no WhatsApp!)
 */
function renderMenuWebAppHtml({ tema = 'vipersun', prefixo = '!', botNumero = '' } = {}) {
  const eraWeb = ['vipersun', 'viperion', 'natal', 'intergalactic'].includes(String(tema || '').toLowerCase()) ? String(tema).toLowerCase() : 'vipersun';
  const t = getTemaWeb(eraWeb);
  const numLimpo = String(botNumero || botState.numeroConectado || process.env.NUMERO || '').replace(/\D/g, '');
  const isInter = eraWeb === 'intergalactic';
  const isSun = eraWeb === 'vipersun';
  const isViper = eraWeb === 'viperion';
  const heroImg = isSun ? '/assets/menu_vipersun.jpg' : (isInter ? '/assets/menu_intergalactic.jpg' : (isViper ? '/assets/menu_luka_poster.jpg' : '/assets/luka_christmas.jpg'));
  const logoImg = isSun ? '/assets/kwamis_faces/mannoli.jpg' : (isInter ? '/assets/menu_intergalactic.jpg' : (isViper ? '/assets/menu_luka_logo.jpg' : '/assets/luka_christmas_logo.jpg'));

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,viewport-fit=cover" />
<meta name="theme-color" content="${t.bg1}" />
<meta property="og:title" content="${t.title} · Menu Interativo" />
<meta property="og:description" content="Explore todos os comandos do ViperBot v60.0 Edição Especial de Natal — busca instantânea, música natalina e 50 jogos ao vivo!" />
<meta property="og:image" content="${heroImg}" />
<title>${t.title} · Menu Interativo v60.0</title>
<style>
  :root {
    --bg1: ${t.bg1}; --bg2: ${t.bg2}; --card: ${t.card};
    --border: ${t.border}; --acc: ${t.acc}; --acc2: ${t.acc2}; --badge: ${t.badgeBg};
    --xmas-red: #f43f5e; --xmas-gold: #fde047;
  }
  * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
  body {
    margin: 0; font-family: 'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
    background: radial-gradient(circle at 18% 0%, #0d362b 0%, var(--bg1) 52%), radial-gradient(circle at 88% 100%, #2a0d17 0%, #030b12 65%);
    color: #f8fafc; min-height: 100vh; padding-bottom: 84px; overflow-x: hidden;
  }
  .garland {
    position: sticky; top: 0; z-index: 40; height: 6px;
    background: linear-gradient(90deg, #ef4444, #facc15, #48f5c7, #38bdf8, #f43f5e, #facc15, #48f5c7);
    background-size: 240% 100%; animation: garlandFlow 9s linear infinite;
    box-shadow: 0 2px 14px rgba(250,204,21,0.28);
  }
  @keyframes garlandFlow { 0%{background-position:0% 50%} 100%{background-position:240% 50%} }
  .snow-layer { position: fixed; inset: 0; pointer-events: none; z-index: 1; overflow: hidden; }
  .snow-layer.off { display: none; }
  .flake { position: absolute; top: -16px; color: rgba(255,255,255,0.68); animation: fall linear infinite; user-select: none; }
  @keyframes fall {
    0%   { transform: translateY(-10px) translateX(0); opacity: 0; }
    12%  { opacity: 0.78; }
    88%  { opacity: 0.6; }
    100% { transform: translateY(104vh) translateX(22px); opacity: 0; }
  }
  .wrap { position: relative; z-index: 2; max-width: 780px; margin: 0 auto; padding: 14px; }
  .topbar { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 6px 2px 14px; flex-wrap: wrap; }
  .brand { display: flex; align-items: center; gap: 11px; min-width: 0; }
  .brand-logo {
    width: 46px; height: 46px; border-radius: 15px; object-fit: cover; flex-shrink: 0;
    border: 2px solid var(--xmas-gold); box-shadow: 0 0 18px rgba(250,204,21,0.3); background: #07221d;
  }
  .brand h1 { margin: 0; font-size: 17.5px; font-weight: 900; color: #fff; white-space: nowrap; }
  .brand small { display: block; font-size: 10.5px; letter-spacing: 1.4px; color: var(--acc); font-weight: 800; }
  .pills-top { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
  .pill {
    padding: 6px 11px; border-radius: 999px; font-size: 11.5px; font-weight: 800; white-space: nowrap;
    background: rgba(8,29,34,0.88); border: 1px solid var(--border); color: #e2e8f0;
  }
  .pill.acc { background: var(--badge); border-color: var(--acc); color: var(--acc); }
  .pill.btn-mini { cursor: pointer; transition: 0.16s; }
  .pill.btn-mini:hover { border-color: var(--xmas-gold); color: var(--xmas-gold); }
  .pill.playing { background: rgba(244,63,94,0.2); border-color: #f43f5e; color: #fda4af; }

  .hero {
    position: relative; border-radius: 26px; overflow: hidden;
    border: 1.5px solid rgba(72,245,199,0.55); margin-bottom: 12px;
    min-height: 238px; display: flex; flex-direction: column; justify-content: flex-end;
    box-shadow: 0 18px 46px rgba(0,0,0,0.55), 0 0 28px rgba(72,245,199,0.12);
    background: linear-gradient(135deg, #07241e, #1d0c16);
  }
  .hero-bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center 22%; filter: brightness(0.76) saturate(1.12); }
  .hero-grad { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(4,18,25,0.14) 0%, rgba(4,18,25,0.52) 48%, rgba(4,18,25,0.96) 100%); }
  .hero-top-row { position: absolute; top: 12px; left: 12px; right: 12px; display: flex; justify-content: space-between; align-items: center; z-index: 2; gap: 8px; }
  .hero-tag {
    padding: 5px 12px; border-radius: 999px; font-size: 11px; font-weight: 800;
    background: rgba(4,18,25,0.78); border: 1px solid rgba(250,204,21,0.55); color: #fef08a; backdrop-filter: blur(8px);
  }
  .hero-body { position: relative; z-index: 2; padding: 18px; }
  .hero-body h2 {
    margin: 0 0 5px; font-size: 25px; font-weight: 900; letter-spacing: -0.3px;
    background: linear-gradient(90deg, #ffffff, #fef08a 55%, var(--acc)); -webkit-background-clip: text; -webkit-text-fill-color: transparent;
  }
  .hero-body p { margin: 0 0 13px; font-size: 13px; color: #e2e8f0; line-height: 1.45; }
  .hero-chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .chip {
    padding: 8px 13px; border-radius: 12px; font-size: 12px; font-weight: 800;
    background: rgba(6,24,28,0.88); border: 1px solid var(--border); color: #f8fafc;
    text-decoration: none; display: inline-flex; align-items: center; gap: 5px; backdrop-filter: blur(6px);
  }
  .chip.glow { background: linear-gradient(135deg, var(--acc), #38bdf8); color: #03111a; border: none; box-shadow: 0 4px 16px rgba(72,245,199,0.28); }

  .luka-strip { display: flex; gap: 8px; overflow-x: auto; padding: 2px 0 12px; scrollbar-width: none; }
  .luka-strip::-webkit-scrollbar { display: none; }
  .luka-thumb {
    width: 72px; height: 52px; border-radius: 13px; object-fit: cover; flex-shrink: 0;
    border: 1.5px solid var(--border); cursor: pointer; transition: 0.18s; opacity: 0.82;
  }
  .luka-thumb:hover, .luka-thumb.sel { border-color: var(--xmas-gold); opacity: 1; transform: scale(1.04); box-shadow: 0 0 12px rgba(250,204,21,0.32); }

  .search-box {
    display: flex; align-items: center; gap: 10px;
    background: rgba(8,29,34,0.86); border: 1.5px solid var(--border); border-radius: 16px;
    padding: 12px 15px; margin-bottom: 12px; backdrop-filter: blur(8px);
  }
  .search-box:focus-within { border-color: var(--acc); box-shadow: 0 0 0 3px rgba(72,245,199,0.14); }
  .search-box input { flex: 1; background: transparent; border: none; outline: none; color: #fff; font-size: 14.5px; }
  .clear-x { background: none; border: none; color: #94a3b8; font-size: 16px; cursor: pointer; display: none; padding: 0 4px; }

  .tabs { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 10px; margin-bottom: 10px; scrollbar-width: none; }
  .tabs::-webkit-scrollbar { display: none; }
  .tab {
    flex: 0 0 auto; padding: 9px 14px; border-radius: 999px; font-size: 12.5px; font-weight: 800;
    background: rgba(8,29,34,0.88); border: 1px solid var(--border); color: #cbd5e1;
    cursor: pointer; display: inline-flex; align-items: center; gap: 6px; transition: 0.18s;
  }
  .tab.active { background: linear-gradient(135deg, #f43f5e, #f59e0b); color: #fff; border-color: transparent; box-shadow: 0 4px 14px rgba(244,63,94,0.32); }
  .tab .cnt { font-size: 10.5px; opacity: 0.9; padding: 1px 6px; border-radius: 999px; background: rgba(0,0,0,0.22); }

  .cat-head {
    background: linear-gradient(135deg, rgba(8,29,34,0.92), rgba(19,20,38,0.88));
    border: 1px solid var(--border); border-radius: 18px;
    padding: 14px 16px; margin-bottom: 12px; display: flex; align-items: center; justify-content: space-between; gap: 10px;
  }
  .cat-head-left { display: flex; align-items: center; gap: 12px; min-width: 0; }
  .cat-ico-box {
    width: 48px; height: 48px; border-radius: 15px; flex-shrink: 0; overflow: hidden;
    background: #07221d; border: 2px solid rgba(250,204,21,0.65);
    display: flex; align-items: center; justify-content: center; box-shadow: 0 0 14px rgba(72,245,199,0.2);
  }
  .cat-ico-box img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .kwami-showcase {
    background: linear-gradient(135deg, rgba(8,29,34,0.9), rgba(26,11,22,0.85));
    border: 1px solid var(--border); border-radius: 18px; padding: 11px 13px; margin-bottom: 12px;
  }
  .kwami-showcase-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }
  .kwami-showcase-head span { font-size: 11.5px; font-weight: 900; letter-spacing: 0.6px; color: #fef08a; }
  .kwami-showcase-head small { font-size: 11px; color: #94a3b8; }
  .kwami-row { display: flex; gap: 10px; overflow-x: auto; scrollbar-width: none; padding-bottom: 2px; }
  .kwami-row::-webkit-scrollbar { display: none; }
  .kw-chip { display: flex; flex-direction: column; align-items: center; gap: 4px; flex-shrink: 0; cursor: pointer; transition: 0.18s; }
  .kw-chip:hover { transform: translateY(-2px); }
  .kw-chip img {
    width: 50px; height: 50px; border-radius: 50%; object-fit: cover;
    border: 2px solid var(--acc); box-shadow: 0 0 12px rgba(72,245,199,0.25); background: #04131c;
  }
  .kw-chip b { font-size: 10.5px; color: #e2e8f0; }
  .cat-head h3 { margin: 0 0 3px; font-size: 16px; color: #fff; }
  .cat-head p { margin: 0; font-size: 12px; color: #94a3b8; line-height: 1.35; }

  .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
  @media (max-width: 430px) { .grid { grid-template-columns: 1fr; } }
  .cmd-card {
    background: linear-gradient(160deg, rgba(10,33,39,0.92), rgba(6,19,24,0.96));
    border: 1px solid var(--border); border-radius: 16px;
    padding: 13px 14px; cursor: pointer; transition: 0.16s;
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
  }
  .cmd-card:hover, .cmd-card:active { border-color: var(--acc); transform: translateY(-2px); box-shadow: 0 6px 18px rgba(72,245,199,0.14); }
  .cmd-left { min-width: 0; flex: 1; }
  .cmd-name { font-size: 14px; font-weight: 900; color: #fff; display: flex; align-items: center; gap: 6px; margin-bottom: 4px; word-break: break-word; }
  .dot { width: 7px; height: 7px; border-radius: 50%; background: var(--acc); box-shadow: 0 0 8px var(--acc); flex-shrink: 0; }
  .cmd-desc { font-size: 12px; color: #94a3b8; line-height: 1.38; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .chev { color: var(--xmas-gold); opacity: 0.72; font-size: 18px; font-weight: 800; flex-shrink: 0; }

  .load-more-wrap { text-align: center; margin-top: 14px; }
  .load-more-btn {
    padding: 10px 22px; border-radius: 999px; border: 1px solid var(--acc);
    background: rgba(8,29,34,0.9); color: var(--acc); font-weight: 800; font-size: 13px; cursor: pointer;
  }
  .web-footer { text-align: center; padding: 26px 10px 8px; color: #94a3b8; font-size: 12px; line-height: 1.6; }
  .web-footer b { color: #fef08a; }

  .modal-bg { position: fixed; inset: 0; background: rgba(2,10,14,0.8); backdrop-filter: blur(8px); display: none; align-items: flex-end; justify-content: center; z-index: 99; padding: 14px; }
  .modal-bg.open { display: flex; }
  .modal { width: 100%; max-width: 520px; background: linear-gradient(180deg, #0a252d, #041117); border: 1.5px solid var(--acc); border-radius: 24px; padding: 20px; box-shadow: 0 24px 60px rgba(0,0,0,0.75); }
  .modal h3 { margin: 0 0 6px; font-size: 22px; color: var(--acc); }
  .modal p { margin: 0 0 14px; font-size: 14px; color: #e2e8f0; line-height: 1.48; }
  .modal input { width: 100%; padding: 12px 14px; border-radius: 13px; border: 1px solid var(--border); background: #030c12; color: #fff; font-size: 14px; margin-bottom: 12px; outline: none; }
  .modal input:focus { border-color: var(--acc); }
  .btn-row { display: flex; gap: 8px; flex-wrap: wrap; }
  .btn { flex: 1; min-width: 120px; padding: 12px; border-radius: 13px; border: none; font-weight: 800; font-size: 14px; cursor: pointer; text-align: center; text-decoration: none; display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
  .btn-wa { background: linear-gradient(135deg, #25d366, #128c7e); color: #fff; }
  .btn-cp { background: linear-gradient(135deg, var(--acc), #38bdf8); color: #03111a; }
  .btn-sec { background: #0d2630; color: #e2e8f0; border: 1px solid var(--border); }
  .toast { position: fixed; bottom: 22px; left: 50%; transform: translateX(-50%); background: var(--acc); color: #03111a; padding: 10px 18px; border-radius: 999px; font-weight: 900; font-size: 13px; display: none; z-index: 120; box-shadow: 0 6px 20px rgba(72,245,199,0.4); }
</style>
</head>
<body>
<div class="garland"></div>
<div class="snow-layer" id="snowLayer"></div>

<div class="wrap">
  <div class="topbar">
    <div class="brand">
      <img class="brand-logo" src="${logoImg}" onerror="this.src='/assets/menu_luka_logo.jpg'" alt="ViperBot Natal" />
      <div>
        <h1>ViperBot · 🎄</h1>
        <small>EDIÇÃO DE NATAL · ( ˘͈ ᵕ ˘͈ )❄️</small>
      </div>
    </div>
    <div class="pills-top">
      <button class="pill btn-mini" id="btnMusic" onclick="toggleMusicaNatal()">🎵 Música Natal</button>
      <button class="pill btn-mini" id="btnSnow" onclick="toggleNeve()">❄️ Neve</button>
      <span class="pill acc" id="lblTotal">... cmds</span>
    </div>
  </div>

  <div class="hero">
    <img class="hero-bg" id="heroImgEl" src="${heroImg}" onerror="this.src='/assets/luka_gallery/luka_2.jpg'" alt="Luka Couffaine Natal" />
    <div class="hero-grad"></div>
    <div class="hero-top-row">
      <span class="hero-tag">${isSun ? "☀️ VIPERSUN · NEW ERA v60.0" : (isViper ? "🐍 VIPERBOT VIPERION · v60.0" : "🎅 VIPERBOT NATAL · v60.0")}</span>
      <span class="hero-tag" id="lblFavs" onclick="verFavoritos()" style="cursor:pointer;">★ 0 SALVOS</span>
    </div>
    <div class="hero-body">
      <h2>${isSun ? "New Era · ViperSun ☀️🌴" : (isViper ? "Tempo Ressonado · Viperion 🐍🎸" : "Feliz Natal · ViperBot 🎄")}</h2><div style="display:flex;gap:6px;flex-wrap:wrap;margin:8px 0 6px;"><a href="/app/menu?tema=vipersun&pref=${encodeURIComponent(prefixo)}" style="padding:5px 10px;border-radius:999px;background:#f97316;color:#fff;font-size:12px;font-weight:700;text-decoration:none;">☀️ ViperSun</a><a href="/app/menu?tema=viperion&pref=${encodeURIComponent(prefixo)}" style="padding:5px 10px;border-radius:999px;background:#0f766e;color:#fff;font-size:12px;font-weight:700;text-decoration:none;">🐍 Viperion</a><a href="/app/menu?tema=natal&pref=${encodeURIComponent(prefixo)}" style="padding:5px 10px;border-radius:999px;background:#be123c;color:#fff;font-size:12px;font-weight:700;text-decoration:none;">🎄 Natal</a></div>
      <p>Interface limpa, fluida e organizada: pesquise qualquer comando, salve seus favoritos ou toque para enviar direto no WhatsApp 🍪🍬</p>
      <div class="hero-chips">
        <span class="chip" id="chipCats">📂 Categorias</span>
        <span class="chip">Prefixo: <b>${prefixo}</b></span>
        <a class="chip glow" href="/app/jogos?tema=natal">🎮 50 Jogos Live →</a>
      </div>
    </div>
  </div>

  <div class="luka-strip" id="lukaGallery">
    <img class="luka-thumb sel" src="/assets/luka_christmas.jpg" title="Luka Natal 🎅" onclick="trocarCapaHero('/assets/luka_christmas.jpg',this)" alt="Luka Natal" />
    <img class="luka-thumb" src="/assets/luka_gallery/luka_2.jpg" title="Luka Violão" onclick="trocarCapaHero('/assets/luka_gallery/luka_2.jpg',this)" alt="Luka 1" />
    <img class="luka-thumb" src="/assets/luka_gallery/luka_1.jpg" title="Luka Noite" onclick="trocarCapaHero('/assets/luka_gallery/luka_1.jpg',this)" alt="Luka 2" />
    <img class="luka-thumb" src="/assets/luka_christmas.jpg" title="Viperion" onclick="trocarCapaHero('/assets/luka_christmas.jpg',this)" alt="Viperion" />
    <img class="luka-thumb" src="/assets/luka_gallery/luka_3.jpg" title="Luka & Sass" onclick="trocarCapaHero('/assets/luka_gallery/luka_3.jpg',this)" alt="Luka Sass" />
    <img class="luka-thumb" src="/assets/luka_gallery/luka_5.jpg" title="Viperion Cena" onclick="trocarCapaHero('/assets/luka_gallery/luka_5.jpg',this)" alt="Viperion Cena" />
    <img class="luka-thumb" src="/assets/luka_gallery/luka_6.jpg" title="Luka Acústico" onclick="trocarCapaHero('/assets/luka_gallery/luka_6.jpg',this)" alt="Luka Acústico" />
  </div>

  <div class="kwami-showcase">
    <div class="kwami-showcase-head">
      <span>🦋 KWAMIS 2.0 · TOQUE PARA VER COMANDOS</span>
      <small>IA + Fotos Novas HD</small>
    </div>
    <div class="kwami-row">
      <div class="kw-chip" onclick="buscarKwamiNoSite('kwami')"><img src="/assets/kwamis_faces/sass.jpg?v=55" alt="Sass" /><b>Sass</b></div>
      <div class="kw-chip" onclick="buscarKwamiNoSite('kwami')"><img src="/assets/kwamis_faces/longg.jpg?v=55" alt="Longg" /><b>Longg</b></div>
      <div class="kw-chip" onclick="buscarKwamiNoSite('kwami')"><img src="/assets/kwamis_faces/barkk.jpg?v=55" alt="Barkk" /><b>Barkk</b></div>
      <div class="kw-chip" onclick="buscarKwamiNoSite('kwami')"><img src="/assets/kwamis_faces/plagg.jpg?v=55" alt="Plagg" /><b>Plagg</b></div>
      <div class="kw-chip" onclick="buscarKwamiNoSite('kwami')"><img src="/assets/kwamis_faces/nooroo.jpg?v=55" alt="Nooroo" /><b>Nooroo</b></div>
      <div class="kw-chip" onclick="buscarKwamiNoSite('kwami')"><img src="/assets/kwamis_faces/pollen.jpg?v=55" alt="Pollen" /><b>Pollen</b></div>
      <div class="kw-chip" onclick="buscarKwamiNoSite('kwami')"><img src="/assets/kwamis_faces/roarr.jpg?v=55" alt="Roarr" /><b>Roarr</b></div>
      <div class="kw-chip" onclick="buscarKwamiNoSite('kwami')"><img src="/assets/kwamis_faces/tikki.jpg?v=55" alt="Tikki" /><b>Tikki</b></div>
      <div class="kw-chip" onclick="buscarKwamiNoSite('kwami')"><img src="/assets/kwamis_faces/trixx.jpg?v=55" alt="Trixx" /><b>Trixx</b></div>
    </div>
  </div>
  </div>

  <div class="search-box">
    <span>🔎</span>
    <input id="inpBusca" placeholder="Buscar comando ou função (ex: play, brat, opinar, regpet, natal)..." oninput="onBuscaInput()" />
    <button class="clear-x" id="btnClearBusca" onclick="limparBusca()">✕</button>
  </div>

  <div class="tabs" id="tabsBar"></div>

  <div class="cat-head" id="catHead">
    <div class="cat-head-left">
      <div class="cat-ico-box" id="catIco"><img id="catIcoImg" src="/assets/luka_christmas_logo.jpg" alt="Categoria" /></div>
      <div><h3 id="catTit">Carregando...</h3><p id="catSub">Organizando os comandos...</p></div>
    </div>
    <span class="pill acc" id="catCnt">0</span>
  </div>

  <div class="grid" id="cmdGrid"></div>
  <div class="load-more-wrap" id="loadMoreWrap" style="display:none;">
    <button class="load-more-btn" onclick="mostrarMais()">❄️ Mostrar mais comandos</button>
  </div>

  <div class="web-footer">
    🎄 <b>ViperBot v60.0 · Edição Especial de Natal</b> 🎅<br/>
    🍪 Feito com carinho e fluidez · (ﾉ◕ヮ◕)ﾉ*:･ﾟ❄️
  </div>
</div>

<div class="modal-bg" id="modalBg" onclick="if(event.target===this)fecharModal()">
  <div class="modal">
    <h3 id="mCmd">!comando</h3>
    <p id="mDesc">Descrição</p>
    <input id="mExtra" placeholder="Argumento opcional (ex: tema, @pessoa, frase)..." oninput="atualizarLinksModal()" />
    <div class="btn-row">
      <a class="btn btn-wa" id="btnWa" target="_blank" href="#">⚡ Enviar no WhatsApp</a>
      <button class="btn btn-cp" onclick="copiarComandoModal()">📋 Copiar</button>
    </div>
    <div class="btn-row" style="margin-top:8px;">
      <button class="btn btn-sec" id="btnFav" onclick="toggleFavModal()">★ Salvar Favorito</button>
      <button class="btn btn-sec" onclick="fecharModal()">Fechar</button>
    </div>
  </div>
</div>
<div class="toast" id="toast">Copiado!</div>

<script>
const PREF = ${JSON.stringify(prefixo || '!')};
const BOT_NUM = ${JSON.stringify(numLimpo)};
let CATS = [];
let activeIdx = 0;
let pageLimit = 36;
let favs = JSON.parse(localStorage.getItem('viper_favs') || '[]');
let modalCmdObj = null;

(function criarNeve(){
  const layer = document.getElementById('snowLayer');
  const syms = ['❄','✦','·','❅'];
  for(let i=0;i<16;i++){
    const f = document.createElement('span');
    f.className = 'flake';
    f.textContent = syms[i % syms.length];
    f.style.left = (Math.random()*98) + '%';
    f.style.fontSize = (10 + Math.random()*10) + 'px';
    f.style.animationDuration = (9 + Math.random()*9) + 's';
    f.style.animationDelay = (-Math.random()*12) + 's';
    layer.appendChild(f);
  }
})();

let snowOn = true;
function toggleNeve(){
  snowOn = !snowOn;
  document.getElementById('snowLayer').classList.toggle('off', !snowOn);
  document.getElementById('btnSnow').textContent = snowOn ? '❄️ Neve' : '❄️ Off';
}

let musicOn = false, mCtx = null, mTimer = null, noteIdx = 0;
const MELODIA_NATAL = [
  [659,0.28],[659,0.28],[659,0.52],[659,0.28],[659,0.28],[659,0.52],
  [659,0.28],[784,0.28],[523,0.38],[587,0.2],[659,0.75],
  [698,0.28],[698,0.28],[698,0.36],[698,0.2],[698,0.28],[659,0.28],[659,0.28],[659,0.2],
  [659,0.28],[587,0.28],[587,0.28],[659,0.28],[587,0.52],[784,0.56],
  [392,0.3],[523,0.32],[523,0.2],[587,0.2],[523,0.2],[494,0.2],[440,0.35],[440,0.35],
  [440,0.3],[587,0.32],[587,0.2],[659,0.2],[587,0.2],[523,0.2],[494,0.35],[392,0.35],
  [392,0.3],[659,0.32],[659,0.2],[698,0.2],[659,0.2],[587,0.2],[523,0.38],[440,0.34],
  [392,0.22],[392,0.22],[440,0.32],[587,0.32],[494,0.32],[523,0.85]
];
function tocarProximaNota(){
  if (!musicOn || !mCtx) return;
  const [freq, dur] = MELODIA_NATAL[noteIdx % MELODIA_NATAL.length];
  noteIdx++;
  const now = mCtx.currentTime;
  const o = mCtx.createOscillator(), g = mCtx.createGain();
  o.type = 'triangle'; o.frequency.setValueAtTime(freq, now);
  g.gain.setValueAtTime(0.001, now);
  g.gain.linearRampToValueAtTime(0.075, now + 0.03);
  g.gain.exponentialRampToValueAtTime(0.001, now + dur * 1.15);
  o.connect(g); g.connect(mCtx.destination);
  o.start(now); o.stop(now + dur * 1.2);
  mTimer = setTimeout(tocarProximaNota, dur * 1000);
}
function toggleMusicaNatal(){
  const btn = document.getElementById('btnMusic');
  if (!musicOn) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { toast('Áudio não suportado neste navegador'); return; }
    if (!mCtx) mCtx = new AC();
    if (mCtx.state === 'suspended') mCtx.resume();
    musicOn = true; btn.classList.add('playing'); btn.textContent = '🔊 Natal ON';
    tocarProximaNota();
  } else {
    musicOn = false; if (mTimer) clearTimeout(mTimer);
    btn.classList.remove('playing'); btn.textContent = '🎵 Música Natal';
  }
}

function toast(msg){ const el = document.getElementById('toast'); el.textContent = msg; el.style.display = 'block'; setTimeout(()=> el.style.display = 'none', 1800); }
function atualizarBadgeFavs(){ document.getElementById('lblFavs').textContent = '★ ' + favs.length + ' SALVOS'; }
function escapeHtml(s){ return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

async function carregar(){
  const r = await fetch('/api/menu-data');
  const d = await r.json();
  CATS = (d.categorias || []).filter(c => c && Array.isArray(c.cmds) && c.cmds.length > 0);
  document.getElementById('lblTotal').textContent = (d.totalUnicos || 0) + ' cmds';
  document.getElementById('chipCats').textContent = '🎄 ' + CATS.length + ' categorias';
  atualizarBadgeFavs();
  renderTabs();
  renderizar();
}

function renderTabs(){
  document.getElementById('tabsBar').innerHTML = CATS.map((c, i) =>
    '<button class="tab ' + (i === activeIdx ? 'active' : '') + '" onclick="selecionarCat(' + i + ')">' +
    escapeHtml(c.nome.slice(0, 22)) + ' <span class="cnt">' + c.cmds.length + '</span></button>'
  ).join('');
}
function selecionarCat(i){ activeIdx = i; pageLimit = 36; document.getElementById('inpBusca').value = ''; document.getElementById('btnClearBusca').style.display='none'; renderTabs(); renderizar(); }
function verFavoritos(){ if (!favs.length) { toast('Toque em um comando e salve nos favoritos!'); return; } activeIdx = -1; pageLimit = 60; renderTabs(); renderizar(); }
function onBuscaInput(){ pageLimit = 36; const v = document.getElementById('inpBusca').value; document.getElementById('btnClearBusca').style.display = v ? 'inline' : 'none'; renderizar(); }
function limparBusca(){ document.getElementById('inpBusca').value = ''; document.getElementById('btnClearBusca').style.display='none'; renderizar(); }
function mostrarMais(){ pageLimit += 40; renderizar(); }

function renderizar(){
  const q = (document.getElementById('inpBusca').value || '').toLowerCase().trim();
  let lista = [];
  if (q) {
    const vistos = new Set();
    for (const c of CATS) {
      for (const item of c.cmds) {
        if (vistos.has(item.cmd)) continue;
        if (item.cmd.toLowerCase().includes(q) || item.desc.toLowerCase().includes(q)) { vistos.add(item.cmd); lista.push(item); }
      }
    }
    const ci1 = document.getElementById('catIcoImg'); if (ci1) ci1.src = '/assets/luka_christmas_logo.jpg';
    document.getElementById('catTit').textContent = 'Busca: "' + q + '"';
    document.getElementById('catSub').textContent = 'Resultados encontrados em todas as categorias';
  } else if (activeIdx === -1) {
    const todosMap = new Map();
    CATS.forEach(c => c.cmds.forEach(it => todosMap.set(it.cmd, it)));
    lista = favs.map(k => todosMap.get(k) || { cmd: k, desc: 'Comando salvo nos favoritos' });
    const ci2 = document.getElementById('catIcoImg'); if (ci2) ci2.src = '/assets/kwamis_faces/sass.jpg?v=55';
    document.getElementById('catTit').textContent = 'Meus Comandos Favoritos';
    document.getElementById('catSub').textContent = 'Acesso rápido aos comandos que você salvou';
  } else {
    const c = CATS[activeIdx] || { nome: 'Menu', sub: '', cmds: [] };
    lista = c.cmds;
    const catImgs = [
      '/assets/luka_christmas_logo.jpg', '/assets/kwamis_faces/sass.jpg?v=55', '/assets/luka_gallery/luka_2.jpg',
      '/assets/kwamis_faces/longg.jpg?v=55', '/assets/luka_gallery/luka_4.jpg', '/assets/kwamis_faces/plagg.jpg?v=55',
      '/assets/kwamis_faces/barkk.jpg?v=55', '/assets/kwamis_faces/pollen.jpg?v=55', '/assets/kwamis_faces/nooroo.jpg?v=55', '/assets/kwamis_faces/roarr.jpg?v=55'
    ];
    const ci3 = document.getElementById('catIcoImg');
    if (ci3) ci3.src = catImgs[activeIdx % catImgs.length];
    document.getElementById('catTit').textContent = c.nome;
    document.getElementById('catSub').textContent = c.sub || 'Toque em qualquer comando para usar!';
  }

  document.getElementById('catCnt').textContent = lista.length;
  const grid = document.getElementById('cmdGrid');
  if (!lista.length) {
    grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:28px;color:#94a3b8;">❄️ Nenhum comando encontrado para esta busca.</div>';
    document.getElementById('loadMoreWrap').style.display = 'none';
    return;
  }
  const visiveis = lista.slice(0, pageLimit);
  grid.innerHTML = visiveis.map(it =>
    '<div class="cmd-card" onclick="abrirModal(' + JSON.stringify(it.cmd).replace(/"/g, '&quot;') + ',' + JSON.stringify(it.desc).replace(/"/g, '&quot;') + ')">' +
      '<div class="cmd-left"><div class="cmd-name"><span class="dot"></span>' + escapeHtml(PREF + it.cmd) + (favs.includes(it.cmd) ? ' ★' : '') + '</div>' +
      '<div class="cmd-desc">' + escapeHtml(it.desc) + '</div></div><span class="chev">›</span>' +
    '</div>'
  ).join('');
  document.getElementById('loadMoreWrap').style.display = lista.length > pageLimit ? 'block' : 'none';
}

function abrirModal(cmd, desc){
  modalCmdObj = { cmd, desc };
  document.getElementById('mCmd').textContent = PREF + cmd;
  document.getElementById('mDesc').textContent = desc;
  document.getElementById('mExtra').value = '';
  document.getElementById('btnFav').textContent = favs.includes(cmd) ? '★ Remover Favorito' : '★ Salvar Favorito';
  atualizarLinksModal();
  document.getElementById('modalBg').classList.add('open');
}
function atualizarLinksModal(){
  if (!modalCmdObj) return;
  const ext = document.getElementById('mExtra').value.trim();
  const fullCmd = PREF + modalCmdObj.cmd + (ext ? ' ' + ext : '');
  document.getElementById('btnWa').href = BOT_NUM
    ? 'https://wa.me/' + BOT_NUM + '?text=' + encodeURIComponent(fullCmd)
    : 'https://api.whatsapp.com/send?text=' + encodeURIComponent(fullCmd);
}
function copiarComandoModal(){
  if (!modalCmdObj) return;
  const ext = document.getElementById('mExtra').value.trim();
  const fullCmd = PREF + modalCmdObj.cmd + (ext ? ' ' + ext : '');
  navigator.clipboard.writeText(fullCmd).then(() => toast('Copiado: ' + fullCmd)).catch(() => toast(fullCmd));
}
function toggleFavModal(){
  if (!modalCmdObj) return;
  const c = modalCmdObj.cmd;
  if (favs.includes(c)) favs = favs.filter(x => x !== c); else favs.push(c);
  localStorage.setItem('viper_favs', JSON.stringify(favs));
  atualizarBadgeFavs();
  document.getElementById('btnFav').textContent = favs.includes(c) ? '★ Remover Favorito' : '★ Salvar Favorito';
  renderizar();
}
function fecharModal(){ document.getElementById('modalBg').classList.remove('open'); }
function buscarKwamiNoSite(q){
  const inp = document.getElementById('inpBusca');
  if (inp) { inp.value = q; onBuscaInput(); inp.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
}
function trocarCapaHero(src, el){
  document.querySelectorAll('.luka-thumb').forEach(x => x.classList.remove('sel'));
  if(el) el.classList.add('sel');
  const img = document.getElementById('heroImgEl');
  if (img) img.src = src;
}
carregar();
</script>
</body>
</html>`;
}

/**
 * 2. RENDERIZA O HUB DE 36 JOGOS REAL-TIME WEBAPP (/app/jogos)!
 */
function renderArcadeHubHtml({ tema = 'viperion' } = {}) {
  const t = getTemaWeb(tema);
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1" />
<title>ViperBot Arcade · 50 Jogos em Tempo Real</title>
<style>
  :root { --bg1:${t.bg1}; --bg2:${t.bg2}; --card:${t.card}; --border:${t.border}; --acc:${t.acc}; --acc2:${t.acc2}; }
  * { box-sizing:border-box; }
  body { margin:0; font-family:system-ui,-apple-system,sans-serif; background:radial-gradient(circle at top,var(--bg2),var(--bg1) 70%); color:#f8fafc; min-height:100vh; padding-bottom:60px; }
  .wrap { max-width:840px; margin:0 auto; padding:14px; }
  .top { display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:14px; }
  .top h1 { margin:0; font-size:21px; color:var(--acc); }
  .back { text-decoration:none; padding:8px 14px; border-radius:999px; background:var(--card); border:1px solid var(--border); color:#fff; font-weight:700; font-size:13px; }
  .hero { background:linear-gradient(135deg,rgba(8,27,39,0.92),rgba(16,18,46,0.92)); border:1.5px solid var(--acc); border-radius:22px; padding:18px; margin-bottom:14px; }
  .hero h2 { margin:0 0 6px; font-size:22px; }
  .hero p { margin:0; color:#94a3b8; font-size:13.5px; }
  .filters { display:flex; gap:8px; overflow-x:auto; padding-bottom:8px; margin-bottom:12px; scrollbar-width:none; }
  .flt { flex:0 0 auto; padding:8px 14px; border-radius:999px; background:var(--card); border:1px solid var(--border); color:#cbd5e1; font-weight:700; font-size:13px; cursor:pointer; }
  .flt.active { background:linear-gradient(135deg,var(--acc),var(--acc2)); color:#04131c; border-color:transparent; }
  .grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(230px,1fr)); gap:12px; }
  .gcard { background:var(--card); border:1px solid var(--border); border-radius:18px; padding:14px; display:flex; flex-direction:column; justify-content:space-between; transition:0.18s; }
  .gcard:hover { border-color:var(--acc); transform:translateY(-2px); }
  .ghead { display:flex; align-items:center; gap:10px; margin-bottom:8px; }
  .gico { width:44px; height:44px; border-radius:14px; background:rgba(72,245,199,0.12); border:1px solid var(--acc); display:flex; align-items:center; justify-content:center; font-size:23px; flex-shrink:0; }
  .ghead h3 { margin:0; font-size:15.5px; color:#fff; }
  .badges { display:flex; gap:5px; margin-top:3px; flex-wrap:wrap; }
  .b { font-size:10.5px; font-weight:800; padding:2px 7px; border-radius:999px; background:#0d2838; color:var(--acc); border:1px solid rgba(72,245,199,0.35); text-transform:uppercase; }
  .gdesc { font-size:12.5px; color:#94a3b8; margin:0 0 12px; line-height:1.38; }
  .acts { display:flex; gap:7px; }
  .playbtn { flex:1; padding:9px; border-radius:11px; border:none; font-weight:800; font-size:12.5px; cursor:pointer; text-decoration:none; text-align:center; background:linear-gradient(135deg,var(--acc),var(--acc2)); color:#04131c; }
  .roombtn { padding:9px 11px; border-radius:11px; border:1px solid var(--border); background:#0c2231; color:#e2e8f0; font-weight:700; font-size:12px; cursor:pointer; }
</style>
</head>
<body>
<div class="wrap">
  <div class="top">
    <h1>🎮 ViperBot Arcade · 50 Jogos Live</h1>
    <a class="back" href="/app/menu?tema=${tema}">← Menu Web</a>
  </div>
  <div class="hero" style="position:relative;overflow:hidden;min-height:155px;display:flex;flex-direction:column;justify-content:flex-end;">
    <img src="/assets/luka_christmas.jpg" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0.35;pointer-events:none;" alt="Viperion Arcade" />
    <div style="position:relative;z-index:2;"><h2>🐍 ViperBot Arcade · 50 Jogos em Tempo Real</h2>
    <p>Toque em <b>Jogar</b> para jogar a 60fps ou em <b>Sala Live</b> para criar uma sala 1v1/2v2 e mandar o link direto no WhatsApp!</p></div>
  </div>
  <div class="filters" id="fltBar">
    <button class="flt active" onclick="setFlt('todos',this)">🌟 Todos (50)</button>
    <button class="flt" onclick="setFlt('1v1',this)">⚔️ 1v1 Multiplayer</button>
    <button class="flt" onclick="setFlt('2v2',this)">👥 2v2 Equipes</button>
    <button class="flt" onclick="setFlt('arcade',this)">🕹️ Arcade 60fps</button>
    <button class="flt" onclick="setFlt('tabuleiro',this)">♟️ Tabuleiro</button>
    <button class="flt" onclick="setFlt('party',this)">🎉 Party Live</button>
    <button class="flt" onclick="setFlt('palavras',this)">🔤 Palavras & Cartas</button>
  </div>
  <div class="grid" id="grid"></div>
</div>
<script>
const GAMES = ${JSON.stringify(GAMES_CATALOG_V36)};
let curFlt = 'todos';
function setFlt(f, btn){
  curFlt = f;
  document.querySelectorAll('.flt').forEach(x => x.classList.remove('active'));
  btn.classList.add('active');
  render();
}
function render(){
  const list = GAMES.filter(g => {
    if (curFlt === 'todos') return true;
    if (curFlt === '1v1' || curFlt === '2v2') return g.modos.includes(curFlt);
    return g.cat === curFlt;
  });
  document.getElementById('grid').innerHTML = list.map(g =>
    '<div class="gcard">' +
      '<div>' +
        '<div class="ghead"><div class="gico">' + g.icone + '</div><div><h3>' + g.nome + '</h3><div class="badges">' + g.modos.map(m => '<span class="b">' + m + '</span>').join('') + '</div></div></div>' +
        '<p class="gdesc">' + g.desc + '</p>' +
      '</div>' +
      '<div class="acts">' +
        '<a class="playbtn" href="/app/jogo/' + g.slug + '?tema=${tema}">▶ Jogar Agora</a>' +
        (g.modos.includes('1v1') || g.modos.includes('2v2') ? '<button class="roombtn" onclick="criarSala(\\'' + g.slug + '\\',\\'' + (g.modos.includes('2v2') ? '2v2' : '1v1') + '\\')">🔗 Sala Live</button>' : '') +
      '</div>' +
    '</div>'
  ).join('');
}
async function criarSala(slug, modo){
  const nome = prompt('Seu apelido na sala:', 'Jogador') || 'Jogador';
  const r = await fetch('/api/rooms/create', {
    method: 'POST', headers: {'Content-Type':'application/json'},
    body: JSON.stringify({ slug, modo, criador: nome })
  });
  const d = await r.json();
  if (d.ok && d.sala) {
    window.location.href = '/app/jogo/' + slug + '?room=' + d.sala.id + '&player=' + encodeURIComponent(nome) + '&tema=${tema}';
  }
}
render();
</script>
</body>
</html>`;
}

module.exports = {
  criarSalaJogo,
  getSalaJogo,
  aplicarAcaoSala,
  getTemaWeb,
  renderMenuWebAppHtml,
  renderArcadeHubHtml,
  salasJogos
};
