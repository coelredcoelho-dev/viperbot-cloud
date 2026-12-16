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
  viperion:      { bg1: '#031018', bg2: '#072233', card: '#081b27', border: '#144459', acc: '#48f5c7', acc2: '#38bdf8', badgeBg: '#063d34', title: 'ViperBot · Second Chance' },
  intergalactic: { bg1: '#070614', bg2: '#1a1038', card: '#120c29', border: '#3c2578', acc: '#c084fc', acc2: '#38bdf8', badgeBg: '#2e1065', title: 'Intergalactic · Estrelas' },
  sakura:        { bg1: '#1a0713', bg2: '#381029', card: '#260b1d', border: '#6b1d4a', acc: '#f472b6', acc2: '#fbcfe8', badgeBg: '#500724', title: 'ViperBot · Sakura Edition' },
  cyber:         { bg1: '#050816', bg2: '#111638', card: '#0d122e', border: '#2a377a', acc: '#00f5d4', acc2: '#f43f5e', badgeBg: '#0a2e38', title: 'ViperBot · Cyber Neon' },
  ouro:          { bg1: '#140f04', bg2: '#2e2208', card: '#1f1706', border: '#6b4f12', acc: '#facc15', acc2: '#fb923c', badgeBg: '#422006', title: 'ViperBot · Royal Gold' }
};

function getTemaWeb(temaKey) {
  return TEMAS_WEB[String(temaKey || 'viperion').toLowerCase()] || TEMAS_WEB.viperion;
}

/**
 * 1. RENDERIZA O MENU INTERATIVO WEBAPP ESTILO VIPERION (Com a foto/GIF menu_2.gif + busca ao vivo + Enviar no WhatsApp!)
 */
function renderMenuWebAppHtml({ tema = 'viperion', prefixo = '!', botNumero = '' } = {}) {
  const t = getTemaWeb(tema);
  const numLimpo = String(botNumero || botState.numeroConectado || process.env.NUMERO || '').replace(/\D/g, '');
  const isInter = tema === 'intergalactic';
  const posterUrl = isInter ? '/assets/menu_intergalactic.jpg' : '/assets/menu_luka_poster.jpg';
  const logoUrl = isInter ? '/assets/menu_intergalactic.jpg' : '/assets/menu_luka_logo.jpg';

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,viewport-fit=cover" />
<meta name="theme-color" content="${t.bg1}" />
<meta property="og:title" content="${t.title} · Menu Interativo" />
<meta property="og:description" content="Explore todos os comandos, pesquise em tempo real e jogue 37 jogos live no ViperBot v42!" />
<meta property="og:image" content="${posterUrl}" />
<title>${t.title} · Menu Interativo v39</title>
<style>
  :root {
    --bg1: ${t.bg1}; --bg2: ${t.bg2}; --card: ${t.card};
    --border: ${t.border}; --acc: ${t.acc}; --acc2: ${t.acc2}; --badge: ${t.badgeBg};
  }
  * { box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
  body {
    margin: 0; font-family: 'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
    background: radial-gradient(circle at 15% -10%, var(--bg2), var(--bg1) 58%), #02080f;
    color: #f8fafc; min-height: 100vh; padding-bottom: 76px;
  }
  .wrap { max-width: 760px; margin: 0 auto; padding: 14px; }
  .topbar { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 6px 2px 14px; }
  .brand { display: flex; align-items: center; gap: 11px; min-width: 0; }
  .brand-logo {
    width: 44px; height: 44px; border-radius: 14px; object-fit: cover; flex-shrink: 0;
    border: 2px solid var(--acc); box-shadow: 0 0 18px rgba(72,245,199,0.4); background: #082032;
  }
  .brand h1 { margin: 0; font-size: 17px; font-weight: 900; color: #fff; white-space: nowrap; }
  .brand small { display: block; font-size: 10.5px; letter-spacing: 1.5px; color: var(--acc); font-weight: 800; }
  .pills-top { display: flex; gap: 6px; align-items: center; flex-shrink: 0; }
  .pill {
    padding: 6px 11px; border-radius: 999px; font-size: 11.5px; font-weight: 800; white-space: nowrap;
    background: rgba(8,27,39,0.85); border: 1px solid var(--border); color: #e2e8f0;
  }
  .pill.acc { background: var(--badge); border-color: var(--acc); color: var(--acc); box-shadow: 0 0 12px rgba(72,245,199,0.18); }

  .hero {
    position: relative; border-radius: 24px; overflow: hidden;
    border: 1.5px solid var(--acc); margin-bottom: 14px;
    min-height: 224px; display: flex; flex-direction: column; justify-content: flex-end;
    box-shadow: 0 18px 44px rgba(0,0,0,0.58), 0 0 28px rgba(72,245,199,0.16);
    background: linear-gradient(135deg, #062133, #11153a);
  }
  .hero-bg { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; filter: brightness(0.76) saturate(1.18); }
  .hero-grad { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(2,10,18,0.18) 0%, rgba(2,10,18,0.55) 48%, rgba(2,10,18,0.95) 100%); }
  .hero-top-row { position: absolute; top: 12px; left: 12px; right: 12px; display: flex; justify-content: space-between; align-items: center; z-index: 2; gap: 8px; }
  .hero-tag {
    padding: 5px 12px; border-radius: 999px; font-size: 11px; font-weight: 800;
    background: rgba(2,12,20,0.72); border: 1px solid rgba(72,245,199,0.65); color: var(--acc); backdrop-filter: blur(8px);
  }
  .hero-body { position: relative; z-index: 2; padding: 16px; }
  .hero-body h2 {
    margin: 0 0 4px; font-size: 26px; font-weight: 900; letter-spacing: -0.3px;
    background: linear-gradient(90deg, #ffffff, var(--acc)); -webkit-background-clip: text; -webkit-text-fill-color: transparent;
  }
  .hero-body p { margin: 0 0 12px; font-size: 13px; color: #dbeafe; line-height: 1.42; }
  .hero-chips { display: flex; flex-wrap: wrap; gap: 7px; }
  .chip {
    padding: 7px 12px; border-radius: 12px; font-size: 12px; font-weight: 800;
    background: rgba(5,18,28,0.86); border: 1px solid var(--border); color: #f8fafc;
    text-decoration: none; display: inline-flex; align-items: center; gap: 5px; backdrop-filter: blur(6px);
  }
  .chip.glow { background: linear-gradient(135deg, var(--acc), var(--acc2)); color: #03111a; border: none; box-shadow: 0 4px 16px rgba(72,245,199,0.32); }

  /* Galeria Luka Couffaine / Viperion (tocar troca a capa ao vivo!) */
  .luka-strip { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 10px; margin-bottom: 6px; scrollbar-width: none; }
  .luka-strip::-webkit-scrollbar { display: none; }
  .luka-thumb {
    width: 78px; height: 54px; border-radius: 13px; object-fit: cover; flex-shrink: 0;
    border: 1.5px solid var(--border); cursor: pointer; transition: 0.18s; opacity: 0.85;
  }
  .luka-thumb:hover, .luka-thumb.sel { border-color: var(--acc); opacity: 1; transform: scale(1.04); box-shadow: 0 0 12px rgba(72,245,199,0.35); }
  .search-box {
    display: flex; align-items: center; gap: 10px;
    background: rgba(8,27,39,0.78); border: 1.5px solid var(--border); border-radius: 16px;
    padding: 12px 15px; margin-bottom: 12px; backdrop-filter: blur(8px);
  }
  .search-box:focus-within { border-color: var(--acc); box-shadow: 0 0 0 3px rgba(72,245,199,0.16); }
  .search-box input { flex: 1; background: transparent; border: none; outline: none; color: #fff; font-size: 15px; }
  .tabs { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 8px; margin-bottom: 10px; scrollbar-width: none; }
  .tabs::-webkit-scrollbar { display: none; }
  .tab {
    flex: 0 0 auto; padding: 9px 14px; border-radius: 999px; font-size: 12.5px; font-weight: 800;
    background: rgba(8,27,39,0.85); border: 1px solid var(--border); color: #cbd5e1;
    cursor: pointer; display: inline-flex; align-items: center; gap: 6px; transition: 0.18s;
  }
  .tab.active { background: linear-gradient(135deg, var(--acc), var(--acc2)); color: #03111a; border-color: transparent; box-shadow: 0 4px 14px rgba(72,245,199,0.3); }
  .tab .cnt { font-size: 11px; opacity: 0.85; padding: 1px 6px; border-radius: 999px; background: rgba(0,0,0,0.22); }

  .cat-head {
    background: linear-gradient(135deg, rgba(8,27,39,0.92), rgba(14,34,54,0.88));
    border: 1px solid var(--border); border-radius: 18px;
    padding: 14px 16px; margin-bottom: 12px; display: flex; align-items: center; justify-content: space-between; gap: 10px;
  }
  .cat-head-left { display: flex; align-items: center; gap: 12px; min-width: 0; }
  .cat-ico-box {
    width: 44px; height: 44px; border-radius: 14px; flex-shrink: 0;
    background: linear-gradient(135deg, rgba(72,245,199,0.18), rgba(56,189,248,0.16));
    border: 1.5px solid var(--acc); display: flex; align-items: center; justify-content: center; font-size: 21px;
  }
  .cat-head h3 { margin: 0 0 3px; font-size: 16.5px; color: #fff; }
  .tag-hd { font-size: 9.5px; font-weight: 900; padding: 2px 6px; border-radius: 999px; background: rgba(72,245,199,0.16); color: var(--acc); border: 1px solid rgba(72,245,199,0.4); margin-left: 4px; }
  .web-footer { text-align: center; padding: 26px 10px 8px; color: #64748b; font-size: 12px; }
  .web-footer b { color: var(--acc); }
  .cat-head p { margin: 0; font-size: 12px; color: #94a3b8; }

  .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 9px; }
  .cmd-card {
    background: linear-gradient(160deg, rgba(9,29,43,0.92), rgba(5,17,26,0.96));
    border: 1px solid var(--border); border-radius: 16px;
    padding: 12px 13px; cursor: pointer; transition: 0.16s;
    display: flex; align-items: center; justify-content: space-between; gap: 8px;
  }
  .cmd-card:hover, .cmd-card:active { border-color: var(--acc); transform: translateY(-2px); box-shadow: 0 6px 18px rgba(72,245,199,0.14); }
  .cmd-left { min-width: 0; flex: 1; }
  .cmd-name { font-size: 14px; font-weight: 900; color: #fff; display: flex; align-items: center; gap: 6px; margin-bottom: 4px; word-break: break-word; }
  .dot { width: 7px; height: 7px; border-radius: 50%; background: var(--acc); box-shadow: 0 0 8px var(--acc); flex-shrink: 0; }
  .cmd-desc { font-size: 11.5px; color: #94a3b8; line-height: 1.35; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .chev { color: var(--acc); opacity: 0.65; font-size: 18px; font-weight: 800; flex-shrink: 0; }

  .modal-bg { position: fixed; inset: 0; background: rgba(2,8,14,0.78); backdrop-filter: blur(8px); display: none; align-items: flex-end; justify-content: center; z-index: 99; padding: 14px; }
  .modal-bg.open { display: flex; }
  .modal { width: 100%; max-width: 520px; background: linear-gradient(180deg, #092030, #04101a); border: 1.5px solid var(--acc); border-radius: 24px; padding: 20px; box-shadow: 0 24px 60px rgba(0,0,0,0.75); }
  .modal h3 { margin: 0 0 6px; font-size: 22px; color: var(--acc); }
  .modal p { margin: 0 0 14px; font-size: 14px; color: #e2e8f0; line-height: 1.45; }
  .modal input { width: 100%; padding: 12px 14px; border-radius: 13px; border: 1px solid var(--border); background: #020a12; color: #fff; font-size: 14px; margin-bottom: 12px; outline: none; }
  .modal input:focus { border-color: var(--acc); }
  .btn-row { display: flex; gap: 8px; flex-wrap: wrap; }
  .btn { flex: 1; min-width: 120px; padding: 12px; border-radius: 13px; border: none; font-weight: 800; font-size: 14px; cursor: pointer; text-align: center; text-decoration: none; display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
  .btn-wa { background: linear-gradient(135deg, #25d366, #128c7e); color: #fff; }
  .btn-cp { background: linear-gradient(135deg, var(--acc), var(--acc2)); color: #03111a; }
  .btn-sec { background: #0c2233; color: #e2e8f0; border: 1px solid var(--border); }
  .toast { position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%); background: var(--acc); color: #03111a; padding: 10px 18px; border-radius: 999px; font-weight: 900; font-size: 13px; display: none; z-index: 120; box-shadow: 0 6px 20px rgba(72,245,199,0.4); }
</style>
</head>
<body>
<div class="wrap">
  <div class="topbar">
    <div class="brand">
      <img class="brand-logo" src="${logoUrl}" onerror="this.src='/assets/menu_luka_poster.jpg'" alt="ViperBot" />
      <div>
        <h1>ViperBot · ∞</h1>
        <small>MENU FUTURÍSTICO VIPERION</small>
      </div>
    </div>
    <div class="pills-top">
      <span class="pill">Prefixo: <b id="lblPref">${prefixo}</b></span>
      <span class="pill acc" id="lblTotal">... cmds</span>
    </div>
  </div>

  <div class="hero">
    <img class="hero-bg" src="${isInter ? '/assets/menu_intergalactic.jpg' : '/assets/luka_gallery/luka_2.jpg'}" onerror="this.src='/assets/menu_luka_poster.jpg'" alt="Luka Couffaine · ViperBot" />
    <div class="hero-grad"></div>
    <div class="hero-top-row">
      <span class="hero-tag">🐍 VIPERION · v42 PRO</span>
      <span class="hero-tag" id="lblFavs" onclick="verFavoritos()" style="cursor:pointer;">★ 0 SALVOS</span>
    </div>
    <div class="hero-body">
      <h2>ViperBot v42</h2>
      <p>Toque em qualquer comando para ver detalhes, copiar ou enviar direto pro WhatsApp — e teste o novo Estúdio de Vozes BR (!vozluka / !vozia)!</p>
      <div class="hero-chips">
        <span class="chip" id="chipCats">📂 Categorias</span>
        <span class="chip">🎙️ Voz IA BR</span>
        <a class="chip glow" href="/app/jogos?tema=${tema}">🎮 Abrir 50 Jogos Live →</a>
      </div>
    </div>
  </div>

  <div class="luka-strip" id="lukaGallery">
    <img class="luka-thumb sel" src="/assets/luka_gallery/luka_2.jpg" title="Luka Violão" onclick="trocarCapaHero('/assets/luka_gallery/luka_2.jpg',this)" alt="Luka 1" />
    <img class="luka-thumb" src="/assets/menu_luka_poster.jpg" title="Vídeo Luka" onclick="trocarCapaHero('video',this)" alt="Luka Intro" /> title="Luka Violão" onclick="trocarCapaHero('/assets/luka_gallery/luka_2.jpg',this)" alt="Luka 1" />
    <img class="luka-thumb" src="/assets/luka_gallery/luka_1.jpg" title="Luka Noite" onclick="trocarCapaHero('/assets/luka_gallery/luka_1.jpg',this)" alt="Luka 2" />
    <img class="luka-thumb" src="/assets/luka_gallery/luka_4.jpg" title="Viperion" onclick="trocarCapaHero('/assets/luka_gallery/luka_4.jpg',this)" alt="Viperion" />
    <img class="luka-thumb" src="/assets/luka_gallery/luka_3.jpg" title="Luka & Sass" onclick="trocarCapaHero('/assets/luka_gallery/luka_3.jpg',this)" alt="Luka Sass" />
    <img class="luka-thumb" src="/assets/luka_gallery/luka_5.jpg" title="Viperion Cena" onclick="trocarCapaHero('/assets/luka_gallery/luka_5.jpg',this)" alt="Viperion Cena" />
    <img class="luka-thumb" src="/assets/luka_gallery/luka_6.jpg" title="Luka Acústico" onclick="trocarCapaHero('/assets/luka_gallery/luka_6.jpg',this)" alt="Luka Acústico" />
  </div>

  <div class="search-box">
    <span>🔎</span>
    <input id="inpBusca" placeholder="Buscar comando ou função (ex: vozluka, vozia, play, stalktt)..." oninput="renderizar()" />
  </div>

  <div class="tabs" id="tabsBar"></div>

  <div class="cat-head" id="catHead">
    <div class="cat-head-left">
      <div class="cat-ico-box" id="catIco">⚡</div>
      <div><h3 id="catTit">Carregando...</h3><p id="catSub">Preparando comandos...</p></div>
    </div>
    <span class="pill acc" id="catCnt">0</span>
  </div>

  <div class="grid" id="cmdGrid"></div>
  <div class="web-footer">🐍 <b>ViperBot v42</b> • Menu Interativo Oficial • +100 Jogos & +100 Brincadeiras</div>
</div>

<div class="modal-bg" id="modalBg" onclick="if(event.target===this)fecharModal()">
  <div class="modal">
    <h3 id="mCmd">!comando</h3>
    <p id="mDesc">Descrição</p>
    <input id="mExtra" placeholder="Argumento opcional (ex: nome da música, @pessoa, frase)..." oninput="atualizarLinksModal()" />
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
let favs = JSON.parse(localStorage.getItem('viper_favs') || '[]');
let modalCmdObj = null;

function toast(msg){ const el = document.getElementById('toast'); el.textContent = msg; el.style.display = 'block'; setTimeout(()=> el.style.display = 'none', 1800); }
function atualizarBadgeFavs(){ document.getElementById('lblFavs').textContent = '★ ' + favs.length + ' SALVOS'; }
function escapeHtml(s){ return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

async function carregar(){
  const r = await fetch('/api/menu-data');
  const d = await r.json();
  CATS = d.categorias || [];
  document.getElementById('lblTotal').textContent = (d.totalUnicos || 0) + ' cmds';
  document.getElementById('chipCats').textContent = '📂 ' + CATS.length + ' categorias';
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
function selecionarCat(i){ activeIdx = i; document.getElementById('inpBusca').value = ''; renderTabs(); renderizar(); }
function verFavoritos(){ if (!favs.length) { toast('Toque em um comando e salve nos favoritos!'); return; } activeIdx = -1; renderTabs(); renderizar(); }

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
    document.getElementById('catTit').textContent = '🔎 Busca: "' + q + '"';
    document.getElementById('catSub').textContent = 'Resultados instantâneos em todo o ViperBot';
  } else if (activeIdx === -1) {
    const todosMap = new Map();
    CATS.forEach(c => c.cmds.forEach(it => todosMap.set(it.cmd, it)));
    lista = favs.map(k => todosMap.get(k) || { cmd: k, desc: 'Comando salvo nos favoritos' });
    document.getElementById('catTit').textContent = '★ Meus Comandos Favoritos';
    document.getElementById('catSub').textContent = 'Acesso rápido aos seus favoritos';
  } else {
    const c = CATS[activeIdx] || { nome: 'Menu', sub: '', cmds: [] };
    lista = c.cmds;
    const icoMap = ['🎮','🎭','🎨','🎙️','🔎','🐾','⚡','🪙','🛡️','🤖','🌐','✨'];
    const ci = document.getElementById('catIco'); if (ci) ci.textContent = icoMap[activeIdx % icoMap.length];
    document.getElementById('catTit').textContent = c.nome;
    document.getElementById('catSub').textContent = c.sub || 'Toque em qualquer comando para usar!';
  }

  document.getElementById('catCnt').textContent = lista.length;
  const grid = document.getElementById('cmdGrid');
  if (!lista.length) { grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:28px;color:#94a3b8;">Nenhum comando encontrado.</div>'; return; }
  grid.innerHTML = lista.slice(0, 120).map(it =>
    '<div class="cmd-card" onclick="abrirModal(' + JSON.stringify(it.cmd).replace(/"/g, '&quot;') + ',' + JSON.stringify(it.desc).replace(/"/g, '&quot;') + ')">' +
      '<div class="cmd-left"><div class="cmd-name"><span class="dot"></span>' + escapeHtml(PREF + it.cmd) + (favs.includes(it.cmd) ? ' ★' : '') + '</div>' +
      '<div class="cmd-desc">' + escapeHtml(it.desc) + '</div></div><span class="chev">›</span>' +
    '</div>'
  ).join('');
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
function trocarCapaHero(src, el){
  document.querySelectorAll('.luka-thumb').forEach(x => x.classList.remove('sel'));
  if(el) el.classList.add('sel');
  const hero = document.querySelector('.hero');
  const old = hero.querySelector('.hero-bg');
  if(old) old.remove();
  if(src === 'video'){
    const v = document.createElement('video');
    v.className = 'hero-bg'; v.autoplay = true; v.loop = true; v.muted = true; v.playsInline = true;
    v.poster = '/assets/menu_luka_poster.jpg';
    v.innerHTML = '<source src="/assets/menu_luka.mp4" type="video/mp4" />';
    hero.insertBefore(v, hero.firstChild);
  } else {
    const im = document.createElement('img');
    im.className = 'hero-bg'; im.src = src; im.alt = 'Luka Viperion';
    hero.insertBefore(im, hero.firstChild);
  }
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
    <img src="/assets/luka_gallery/luka_4.jpg" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0.35;pointer-events:none;" alt="Viperion Arcade" />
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
