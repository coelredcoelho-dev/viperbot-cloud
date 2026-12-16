const { GAME_BY_SLUG, GAMES_CATALOG_V36 } = require('./webAppGamesListV36');
const { getTemaWeb } = require('./webAppPortalV36');

/**
 * RENDERIZA A ARENA REAL-TIME PARA QUALQUER UM DOS 36 JOGOS WEBAPP (/app/jogo/:slug)!
 * Suporta gráficos HTML5 Canvas 60fps, Tabuleiros 1v1/2v2 sincronizados em sala live,
 * controles touch para celular e compartilhamento direto pro WhatsApp!
 */
function renderJogoWebAppHtml({ slug = 'velha', tema = 'viperion', roomId = '', player = '' } = {}) {
  const g = GAME_BY_SLUG.get(slug) || GAMES_CATALOG_V36[0];
  const t = getTemaWeb(tema);

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
<title>${g.icone} ${g.nome} · ViperBot Arcade</title>
<style>
  :root { --bg1:${t.bg1}; --bg2:${t.bg2}; --card:${t.card}; --border:${t.border}; --acc:${t.acc}; --acc2:${t.acc2}; }
  * { box-sizing:border-box; user-select:none; -webkit-tap-highlight-color:transparent; }
  body { margin:0; font-family:system-ui,-apple-system,sans-serif; background:radial-gradient(circle at top,var(--bg2),var(--bg1) 70%); color:#f8fafc; min-height:100vh; }
  .wrap { max-width:620px; margin:0 auto; padding:12px; }
  .bar { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:10px; }
  .btn-sm { padding:7px 12px; border-radius:999px; background:var(--card); border:1px solid var(--border); color:#fff; font-weight:700; font-size:12.5px; text-decoration:none; cursor:pointer; }
  .btn-sm.acc { background:linear-gradient(135deg,var(--acc),var(--acc2)); color:#04131c; border:none; }
  .hud { background:var(--card); border:1.5px solid var(--border); border-radius:18px; padding:12px 14px; margin-bottom:10px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px; }
  .hud h1 { margin:0; font-size:17px; color:#fff; }
  .hud small { color:var(--acc); font-weight:700; font-size:12px; display:block; }
  .score { font-size:20px; font-weight:900; color:var(--acc); }
  .stage { background:#030b12; border:1.5px solid var(--acc); border-radius:20px; padding:12px; min-height:360px; display:flex; flex-direction:column; align-items:center; justify-content:center; position:relative; overflow:hidden; box-shadow:0 12px 35px rgba(0,0,0,0.5); }
  canvas { max-width:100%; border-radius:14px; background:#02080d; display:block; touch-action:none; }
  .status-txt { margin:10px 0 6px; font-size:15px; font-weight:800; color:#e2e8f0; text-align:center; min-height:22px; }
  .controls { display:flex; gap:8px; flex-wrap:wrap; justify-content:center; margin-top:10px; width:100%; }
  .gbtn { padding:11px 16px; border-radius:13px; border:1px solid var(--border); background:#0c2333; color:#fff; font-weight:800; font-size:14px; cursor:pointer; min-width:86px; }
  .gbtn:active { transform:scale(0.95); border-color:var(--acc); }
  .gbtn.primary { background:linear-gradient(135deg,var(--acc),var(--acc2)); color:#04131c; border:none; }
  .gbtn.wa { background:linear-gradient(135deg,#25d366,#128c7e); color:#fff; border:none; }
  .board { display:grid; gap:6px; width:100%; max-width:360px; margin:6px auto; }
  .cell { aspect-ratio:1; border-radius:12px; background:#0a2030; border:1.5px solid var(--border); display:flex; align-items:center; justify-content:center; font-size:28px; font-weight:900; cursor:pointer; color:#fff; transition:0.12s; }
  .cell:active { transform:scale(0.94); border-color:var(--acc); }
  .room-bar { background:#06232e; border:1px solid var(--acc); border-radius:14px; padding:9px 12px; margin-bottom:10px; display:flex; align-items:center; justify-content:space-between; gap:8px; font-size:12.5px; }
  input.ginp { width:100%; max-width:340px; padding:11px 14px; border-radius:12px; background:#081c28; border:1.5px solid var(--border); color:#fff; font-size:16px; outline:none; text-align:center; }
  input.ginp:focus { border-color:var(--acc); }
  .dpad { display:grid; grid-template-columns:repeat(3,56px); gap:6px; margin-top:10px; }
  .dpad button { height:50px; border-radius:12px; border:1px solid var(--border); background:#0c2536; color:var(--acc); font-size:20px; font-weight:900; cursor:pointer; }
</style>
</head>
<body>
<div class="wrap">
  <div class="bar">
    <a class="btn-sm" href="/app/jogos?tema=${tema}">← Todos os 36 Jogos</a>
    <div style="display:flex;gap:6px;">
      <button class="btn-sm" id="btnSound" onclick="toggleSom()">🔊 Som</button>
      <button class="btn-sm acc" onclick="criarOuConvidarSala()">👥 Sala 1v1/2v2</button>
    </div>
  </div>

  <div id="roomBar" class="room-bar" style="display:none;">
    <span id="roomInfo">🔗 Sala Live</span>
    <a class="btn-sm acc" id="btnInviteWa" target="_blank" href="#">📲 Convidar no WhatsApp</a>
  </div>

  <div class="hud">
    <div>
      <h1>${g.icone} ${g.nome}</h1>
      <small id="subMode">${g.modos.join(' • ').toUpperCase()}</small>
    </div>
    <div class="score" id="scoreBox">0 PTS</div>
  </div>

  <div class="stage" id="stage"></div>
  <div class="status-txt" id="statusTxt">Carregando arena...</div>

  <div class="controls" id="bottomControls">
    <button class="gbtn primary" onclick="reiniciarJogo()">🔄 Reiniciar</button>
    <a class="gbtn wa" id="btnShareScore" target="_blank" href="#">🏆 Enviar Placar no WhatsApp</a>
  </div>
</div>

<script>
const SLUG = ${JSON.stringify(g.slug)};
const GAME_NAME = ${JSON.stringify(g.nome)};
const TEMA = ${JSON.stringify(tema)};
const params = new URLSearchParams(location.search);
let ROOM_ID = params.get('room') || ${JSON.stringify(roomId || '')};
let PLAYER = params.get('player') || ${JSON.stringify(player || '')} || localStorage.getItem('viper_player') || ('Player' + Math.floor(Math.random()*90+10));
localStorage.setItem('viper_player', PLAYER);
let MY_TEAM = params.get('team') || 'A';
let soundOn = true;
let scoreAtual = 0;
let loopId = null;
let roomPollId = null;

// Web Audio API synth beep (zero arquivos externos!)
const AudioCtx = window.AudioContext || window.webkitAudioContext;
let actx = null;
function beep(freq=520, dur=0.09, type='sine'){
  if(!soundOn || !AudioCtx) return;
  try {
    if(!actx) actx = new AudioCtx();
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.12, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + dur);
    o.connect(g); g.connect(actx.destination);
    o.start(); o.stop(actx.currentTime + dur);
  } catch {}
}
function toggleSom(){ soundOn = !soundOn; document.getElementById('btnSound').textContent = soundOn ? '🔊 Som' : '🔇 Mudo'; }

function setScore(v, label){
  scoreAtual = v;
  document.getElementById('scoreBox').textContent = label || (v + ' PTS');
  const txt = '🏆 Joguei ' + GAME_NAME + ' no ViperBot Arcade e fiz ' + (label || (v + ' pontos')) + '! Bora jogar também: ' + location.href;
  document.getElementById('btnShareScore').href = 'https://api.whatsapp.com/send?text=' + encodeURIComponent(txt);
}
function setStatus(s){ document.getElementById('statusTxt').textContent = s; }

async function criarOuConvidarSala(){
  if (!ROOM_ID) {
    const nm = prompt('Seu nome na sala multiplayer:', PLAYER) || PLAYER;
    PLAYER = nm; localStorage.setItem('viper_player', nm);
    const r = await fetch('/api/rooms/create', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ slug: SLUG, modo: '1v1', criador: PLAYER })
    });
    const d = await r.json();
    if (d.ok && d.sala) {
      location.href = '/app/jogo/' + SLUG + '?room=' + d.sala.id + '&player=' + encodeURIComponent(PLAYER) + '&tema=' + TEMA;
      return;
    }
  }
  const urlConv = location.origin + '/app/jogo/' + SLUG + '?room=' + ROOM_ID + '&tema=' + TEMA;
  window.open('https://api.whatsapp.com/send?text=' + encodeURIComponent('🎮 Bora jogar ' + GAME_NAME + ' ao vivo comigo na Sala #' + ROOM_ID + '?! Entra aqui: ' + urlConv), '_blank');
}

async function roomAction(payload){
  if (!ROOM_ID) return null;
  try {
    const r = await fetch('/api/rooms/' + ROOM_ID + '/action', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify({ player: PLAYER, team: MY_TEAM, ...payload })
    });
    return await r.json();
  } catch { return null; }
}

if (ROOM_ID) {
  document.getElementById('roomBar').style.display = 'flex';
  const urlConv = location.origin + '/app/jogo/' + SLUG + '?room=' + ROOM_ID + '&tema=' + TEMA;
  document.getElementById('btnInviteWa').href = 'https://api.whatsapp.com/send?text=' + encodeURIComponent('🎮 Entra na minha sala ao vivo de ' + GAME_NAME + ' (#' + ROOM_ID + '): ' + urlConv);
  roomAction({ tipo: 'join' });
}

function limparStage(){
  if (loopId) { cancelAnimationFrame(loopId); clearInterval(loopId); loopId = null; }
  if (roomPollId) { clearInterval(roomPollId); roomPollId = null; }
  document.getElementById('stage').innerHTML = '';
}

function reiniciarJogo(){
  limparStage();
  setScore(0);
  if (ROOM_ID) roomAction({ tipo: 'reset' });
  iniciarJogo();
}

// ==================== MOTOR UNIFICADO DOS 36 JOGOS ====================
function iniciarJogo(){
  const st = document.getElementById('stage');

  // 1 & 2. VELHA 3x3 & SUPER VELHA 4x4 (2v2!)
  if (SLUG === 'velha' || SLUG === 'velha2v2') {
    const N = SLUG === 'velha2v2' ? 4 : 3;
    let board = Array(N*N).fill('');
    let turno = 'X', fim = false;
    st.innerHTML = '<div class="board" id="vb" style="grid-template-columns:repeat('+N+',1fr)"></div>';
    const checkWin = (b) => {
      const lines = [];
      for(let r=0;r<N;r++){ lines.push(Array.from({length:N},(_,c)=>r*N+c)); lines.push(Array.from({length:N},(_,c)=>c*N+r)); }
      lines.push(Array.from({length:N},(_,i)=>i*N+i), Array.from({length:N},(_,i)=>i*N+(N-1-i)));
      for(const ln of lines){ const v=b[ln[0]]; if(v && ln.every(k=>b[k]===v)) return v; }
      return b.every(Boolean) ? 'EMPATE' : '';
    };
    const draw = () => {
      document.getElementById('vb').innerHTML = board.map((v,i)=>
        '<div class="cell" style="color:'+(v==='X'?'#48f5c7':'#f472b6')+'" onclick="window._vClick('+i+')">'+v+'</div>'
      ).join('');
    };
    window._vClick = (i) => {
      if (fim || board[i]) return;
      board[i] = turno; beep(turno==='X'?540:420);
      const w = checkWin(board);
      if (w) { fim = true; setStatus(w==='EMPATE'?'🤝 Empate!':'🏆 Vitória de '+w+'!'); if(w==='X') setScore(scoreAtual+100); }
      else {
        turno = turno==='X'?'O':'X'; setStatus('Vez de: ' + turno);
        if (!ROOM_ID && turno==='O') {
          setTimeout(()=>{
            const livres = board.map((x,k)=>!x?k:-1).filter(k=>k>=0);
            if(livres.length && !fim) window._vClick(livres[Math.floor(Math.random()*livres.length)]);
          }, 320);
        }
      }
      if (ROOM_ID) roomAction({ tipo:'board_move', board, turno: turno==='X'?0:1, vencedor: w });
      draw();
    };
    if (ROOM_ID) {
      roomPollId = setInterval(async()=>{
        const d = await (await fetch('/api/rooms/'+ROOM_ID+'/state')).json();
        if (d.ok && d.sala) {
          document.getElementById('roomInfo').textContent = '🔗 Sala #'+ROOM_ID+' • '+(d.sala.jogadores.length)+' online';
          if (Array.isArray(d.sala.estado.board) && d.sala.estado.board.length === N*N) {
            board = d.sala.estado.board; turno = d.sala.estado.turno===0?'X':'O';
            if (d.sala.estado.vencedor) { fim = true; setStatus('🏆 ' + d.sala.estado.vencedor); }
            draw();
          }
        }
      }, 900);
    }
    setStatus('Vez de: X (Turquesa)'); draw(); return;
  }

  // 3. LIGUE 4 (Connect4 7x6!)
  if (SLUG === 'connect4') {
    const R=6, C=7; let g = Array.from({length:R},()=>Array(C).fill(0)), turn=1, over=false;
    st.innerHTML = '<div class="board" id="c4" style="grid-template-columns:repeat(7,1fr);max-width:400px;"></div>';
    const winCheck = (p) => {
      for(let r=0;r<R;r++) for(let c=0;c<C;c++)
        for(const [dr,dc] of [[0,1],[1,0],[1,1],[1,-1]])
          if([0,1,2,3].every(k=>g[r+dr*k]?.[c+dc*k]===p)) return true;
      return false;
    };
    const draw = () => {
      let html='';
      for(let r=0;r<R;r++) for(let c=0;c<C;c++){
        const v=g[r][c];
        html+='<div class="cell" style="border-radius:50%;background:'+(v===1?'#48f5c7':v===2?'#f43f5e':'#071824')+'" onclick="window._c4('+c+')"></div>';
      }
      document.getElementById('c4').innerHTML = html;
    };
    window._c4 = (col) => {
      if (over) return;
      for(let r=R-1;r>=0;r--){
        if(!g[r][col]){
          g[r][col]=turn; beep(turn===1?520:380);
          if(winCheck(turn)){ over=true; setStatus('🏆 Jogador '+(turn===1?'Turquesa':'Rosa')+' venceu!'); if(turn===1) setScore(scoreAtual+150); }
          else {
            turn = turn===1?2:1; setStatus('Vez do Jogador '+(turn===1?'Turquesa':'Rosa'));
            if(!ROOM_ID && turn===2){
              setTimeout(()=>{
                const cols=[0,1,2,3,4,5,6].filter(x=>!g[0][x]);
                if(cols.length && !over) window._c4(cols[Math.floor(Math.random()*cols.length)]);
              }, 350);
            }
          }
          if(ROOM_ID) roomAction({ tipo:'board_move', board:g, turno:turn });
          draw(); return;
        }
      }
    };
    setStatus('Toque em uma coluna para soltar sua ficha!'); draw(); return;
  }

  // 4, 5, 6, 7. TABULEIROS CLÁSSICOS (Damas, Xadrez, Reversi, Batalha Naval)
  if (['damas','xadrez','reversi','batalhanaval'].includes(SLUG)) {
    const N = 8;
    if (SLUG === 'batalhanaval') {
      const ships = new Set();
      while (ships.size < 10) ships.add(Math.floor(Math.random()*64));
      const hits = new Set(), misses = new Set();
      st.innerHTML = '<div class="board" id="bn" style="grid-template-columns:repeat(8,1fr);max-width:380px;"></div>';
      const draw = () => {
        document.getElementById('bn').innerHTML = Array.from({length:64},(_,i)=>{
          const bg = hits.has(i)?'#ef4444':(misses.has(i)?'#1e293b':'#082436');
          const ic = hits.has(i)?'💥':(misses.has(i)?'•':'🌊');
          return '<div class="cell" style="font-size:18px;background:'+bg+'" onclick="window._bn('+i+')">'+ic+'</div>';
        }).join('');
      };
      window._bn = (i) => {
        if (hits.has(i)||misses.has(i)) return;
        if (ships.has(i)) { hits.add(i); beep(680,0.12); setScore(hits.size*100); setStatus('💥 ACERTOU NAVIO! ('+hits.size+'/10)'); if(hits.size>=10) setStatus('🏆 FROTA INIMIGA AFUNDADA!'); }
        else { misses.add(i); beep(240,0.06); setStatus('🌊 Água! Faltam '+(10-hits.size)+' acertos.'); }
        draw();
      };
      setStatus('🚢 Encontre os 10 alvos escondidos no oceano!'); draw(); return;
    }

    // Xadrez / Damas / Reversi (8x8 interativo com peças Unicode!)
    let b = Array(64).fill('');
    if (SLUG === 'xadrez') {
      const top = ['♜','♞','♝','♛','♚','♝','♞','♜'], bot = ['♖','♘','♗','♕','♔','♗','♘','♖'];
      for(let i=0;i<8;i++){ b[i]=top[i]; b[8+i]='♟'; b[48+i]='♙'; b[56+i]=bot[i]; }
    } else if (SLUG === 'damas') {
      for(let r=0;r<3;r++) for(let c=0;c<8;c++) if((r+c)%2) b[r*8+c]='🔴';
      for(let r=5;r<8;r++) for(let c=0;c<8;c++) if((r+c)%2) b[r*8+c]='🟢';
    } else {
      b[27]='⚪'; b[28]='⚫'; b[35]='⚫'; b[36]='⚪';
    }
    let sel = -1, turn = 0;
    st.innerHTML = '<div class="board" id="gb8" style="grid-template-columns:repeat(8,1fr);max-width:390px;gap:2px;"></div>';
    const draw = () => {
      document.getElementById('gb8').innerHTML = b.map((v,i)=>{
        const r=Math.floor(i/8), c=i%8, dark=(r+c)%2;
        const bg = i===sel ? '#14b8a6' : (dark ? '#0b2230' : '#16394f');
        return '<div class="cell" style="border-radius:4px;font-size:21px;background:'+bg+'" onclick="window._g8('+i+')">'+v+'</div>';
      }).join('');
    };
    window._g8 = (i) => {
      if (SLUG === 'reversi') {
        if (b[i]) return;
        const me = turn%2===0?'⚫':'⚪', opp = me==='⚫'?'⚪':'⚫';
        const r0=Math.floor(i/8), c0=i%8; let flipped=[];
        for(const [dr,dc] of [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]]){
          let path=[], r=r0+dr, c=c0+dc;
          while(r>=0&&r<8&&c>=0&&c<8&&b[r*8+c]===opp){ path.push(r*8+c); r+=dr; c+=dc; }
          if(path.length && r>=0&&r<8&&c>=0&&c<8&&b[r*8+c]===me) flipped.push(...path);
        }
        if(!flipped.length) { setStatus('Jogada precisa cercar peças adversárias!'); return; }
        b[i]=me; flipped.forEach(k=>b[k]=me); turn++; beep(540);
        setScore(b.filter(x=>x==='⚫').length, '⚫ '+b.filter(x=>x==='⚫').length+' × '+b.filter(x=>x==='⚪').length+' ⚪');
        setStatus('Vez de: '+(turn%2===0?'⚫':'⚪')); draw(); return;
      }
      if (sel === -1) { if (b[i]) { sel = i; beep(420,0.05); draw(); } }
      else {
        if (sel !== i) {
          if (b[i]) setScore(scoreAtual + 50);
          b[i] = b[sel]; b[sel] = '';
          if (SLUG === 'damas' && Math.abs(Math.floor(i/8)-Math.floor(sel/8))===2) {
            const mid = (sel + i) / 2; b[mid] = ''; setScore(scoreAtual + 100);
          }
          turn++; beep(580,0.08);
          setStatus('Jogada #' + turn + ' realizada!');
          if (ROOM_ID) roomAction({ tipo:'board_move', board:b, turno:turn });
        }
        sel = -1; draw();
      }
    };
    setStatus('Toque em uma peça e depois na casa de destino!'); draw(); return;
  }

  // 8. CAMPO MINADO PRO
  if (SLUG === 'campo') {
    const N=8, mines=new Set(); while(mines.size<10) mines.add(Math.floor(Math.random()*64));
    const rev=new Set(); let over=false;
    const countM = (i) => {
      const r=Math.floor(i/N), c=i%N; let cnt=0;
      for(let dr=-1;dr<=1;dr++) for(let dc=-1;dc<=1;dc++){
        const nr=r+dr, nc=c+dc; if(nr>=0&&nr<N&&nc>=0&&nc<N&&mines.has(nr*N+nc)) cnt++;
      }
      return cnt;
    };
    st.innerHTML='<div class="board" id="cm" style="grid-template-columns:repeat(8,1fr);max-width:380px;gap:4px;"></div>';
    const draw=()=>{
      document.getElementById('cm').innerHTML = Array.from({length:64},(_,i)=>{
        const open = rev.has(i);
        const m = mines.has(i);
        const bg = open ? (m ? '#ef4444' : '#0d2e3d') : '#071824';
        const txt = open ? (m ? '💣' : (countM(i)||'')) : '';
        return '<div class="cell" style="font-size:17px;background:'+bg+';color:#48f5c7" onclick="window._cm('+i+')">'+txt+'</div>';
      }).join('');
    };
    window._cm=(i)=>{
      if(over||rev.has(i)) return;
      rev.add(i);
      if(mines.has(i)){ over=true; mines.forEach(x=>rev.add(x)); beep(160,0.25,'sawtooth'); setStatus('💥 BOOM! Você pisou numa mina!'); }
      else {
        beep(520,0.06); setScore(rev.size*20);
        if(rev.size>=64-mines.size){ over=true; setStatus('🏆 CAMPO DESARMADO COM SUCESSO!'); }
        else setStatus('Casas seguras abertas: '+rev.size+'/'+(64-mines.size));
      }
      draw();
    };
    setStatus('💣 Desarme o campo evitando as 10 minas!'); draw(); return;
  }

  // 9. 2048 TURQUESA
  if (SLUG === '2048') {
    let g = Array(16).fill(0);
    const add = () => { const e=g.map((v,i)=>!v?i:-1).filter(i=>i>=0); if(e.length) g[e[Math.floor(Math.random()*e.length)]] = Math.random()<0.9?2:4; };
    add(); add();
    const slide = (arr) => {
      let f = arr.filter(Boolean);
      for(let i=0;i<f.length-1;i++) if(f[i]===f[i+1]){ f[i]*=2; setScore(scoreAtual+f[i]); f.splice(i+1,1); }
      while(f.length<4) f.push(0);
      return f;
    };
    const move = (dir) => {
      const old = g.join(',');
      for(let i=0;i<4;i++){
        let line=[];
        for(let j=0;j<4;j++) line.push(dir==='L'?g[i*4+j]:dir==='R'?g[i*4+(3-j)]:dir==='U'?g[j*4+i]:g[(3-j)*4+i]);
        const s = slide(line);
        for(let j=0;j<4;j++){
          const idx = dir==='L'?i*4+j:dir==='R'?i*4+(3-j):dir==='U'?j*4+i:(3-j)*4+i;
          g[idx] = s[j];
        }
      }
      if(g.join(',')!==old){ add(); beep(500,0.05); draw(); }
    };
    st.innerHTML = '<div class="board" id="b2048" style="grid-template-columns:repeat(4,1fr);max-width:340px;"></div><div class="dpad"><div></div><button onclick="window._m2(\\'U\\')">▲</button><div></div><button onclick="window._m2(\\'L\\')">◀</button><button onclick="window._m2(\\'D\\')">▼</button><button onclick="window._m2(\\'R\\')">▶</button></div>';
    window._m2 = move;
    const draw = () => {
      document.getElementById('b2048').innerHTML = g.map(v=>'<div class="cell" style="font-size:'+(v>999?18:24)+'px;background:'+(v?'#0d3b4c':'#071824')+';color:'+(v>=16?'#48f5c7':'#fff')+'">'+(v||'')+'</div>').join('');
    };
    document.onkeydown = (e) => { const m={ArrowLeft:'L',ArrowRight:'R',ArrowUp:'U',ArrowDown:'D'}[e.key]; if(m){ e.preventDefault(); move(m); } };
    setStatus('Combine blocos iguais até chegar em 2048!'); draw(); return;
  }

  // 10. MEMÓRIA VIPERION
  if (SLUG === 'memoria') {
    const syms = ['🐍','🎸','🦋','🌌','⚡','💎','🔥','👑'];
    const deck = [...syms,...syms].sort(()=>Math.random()-0.5);
    let open=[], done=new Set(), lock=false;
    st.innerHTML = '<div class="board" id="mem" style="grid-template-columns:repeat(4,1fr);max-width:340px;"></div>';
    const draw = () => {
      document.getElementById('mem').innerHTML = deck.map((s,i)=>{
        const show = open.includes(i)||done.has(i);
        return '<div class="cell" style="background:'+(done.has(i)?'#064e3b':show?'#0e364a':'#071824')+'" onclick="window._mem('+i+')">'+(show?s:'✦')+'</div>';
      }).join('');
    };
    window._mem = (i) => {
      if(lock||open.includes(i)||done.has(i)) return;
      open.push(i); beep(480,0.06); draw();
      if(open.length===2){
        lock=true;
        if(deck[open[0]]===deck[open[1]]){
          done.add(open[0]); done.add(open[1]); open=[]; lock=false; beep(720,0.12);
          setScore(done.size*50);
          if(done.size===deck.length) setStatus('🏆 PARABÉNS! Todos os pares encontrados!');
          draw();
        } else {
          setTimeout(()=>{ open=[]; lock=false; draw(); }, 650);
        }
      }
    };
    setStatus('🃏 Encontre os 8 pares escondidos!'); draw(); return;
  }

  // 11. SUDOKU RELÂMPAGO 6x6
  if (SLUG === 'sudoku') {
    const sol = [1,2,3,4,5,6, 4,5,6,1,2,3, 2,3,1,6,4,5, 5,6,4,3,1,2, 3,1,2,5,6,4, 6,4,5,2,3,1];
    const grid = sol.map(v => Math.random()<0.48 ? v : 0);
    const fixed = grid.map(v => v!==0);
    st.innerHTML='<div class="board" id="sdk" style="grid-template-columns:repeat(6,1fr);max-width:360px;"></div>';
    const draw=()=>{
      document.getElementById('sdk').innerHTML = grid.map((v,i)=>
        '<div class="cell" style="font-size:20px;background:'+(fixed[i]?'#0d2d3d':'#071824')+';color:'+(fixed[i]?'#94a3b8':'#48f5c7')+'" onclick="window._sdk('+i+')">'+(v||'')+'</div>'
      ).join('');
    };
    window._sdk=(i)=>{
      if(fixed[i]) return;
      grid[i] = (grid[i]%6)+1; beep(460,0.05); draw();
      if(grid.every((v,k)=>v===sol[k])){ setScore(500); setStatus('🏆 SUDOKU 6×6 RESOLVIDO!'); }
    };
    setStatus('🧩 Toque nas casas vazias para preencher de 1 a 6 sem repetir!'); draw(); return;
  }

  // ==================== ARCADE 60FPS EM HTML5 CANVAS ====================
  if (['viperdash','snake','dino','flappy','pong','airhockey','breakout','spaceshooter','tetris','corrida','penalti','labirinto','roleta'].includes(SLUG)) {
    const cw = 360, ch = 400;
    st.innerHTML = '<canvas id="cv" width="'+cw+'" height="'+ch+'"></canvas><div id="padWrap"></div>';
    const cv = document.getElementById('cv'), ctx = cv.getContext('2d');

    if (SLUG === 'viperdash') {
      let y=288, vy=0, rings=0, sc=0, spd=5.2, boost=0, frame=0, dead=false, laserT=0;
      let items=[{x:380,y:280,t:'ring'},{x:420,y:280,t:'ring'},{x:460,y:280,t:'ring'}];
      const doJump = () => { if(y>=285 && !dead){ vy=-13.2; beep(640,0.08); } };
      const doBoost = () => { if(!dead){ boost=42; beep(820,0.1); } };
      document.getElementById('padWrap').innerHTML =
        '<div class="controls"><button class="gbtn" style="background:linear-gradient(135deg,#f59e0b,#ea580c);color:#fff;border:none;flex:1;padding:15px;font-size:17px;" onclick="window._vdBoost()">⚡ BOOST</button>' +
        '<button class="gbtn primary" style="flex:1;padding:15px;font-size:17px;" onclick="window._vdJump()">⬆️ JUMP</button></div>';
      window._vdJump = doJump; window._vdBoost = doBoost;
      cv.onclick = doJump; cv.ontouchstart = (e)=>{ e.preventDefault(); doJump(); };
      document.onkeydown = (e)=>{ if(e.code==='Space'||e.key==='ArrowUp') doJump(); if(e.key==='ArrowRight'||e.key==='Shift') doBoost(); };
      setStatus('⚡ Colete rings, use BOOST e pule quando o LASER vermelho piscar!');
      const tick = () => {
        if(!dead){
          frame++; const curSpd = spd + (boost>0?4.5:0); if(boost>0) boost--;
          vy+=0.75; y=Math.min(288,y+vy);
          sc += boost>0?2:1;
          if(frame%12===0) setScore(sc, rings+' RINGS • '+sc);
          if(frame%210===0){ laserT=75; }
          if(laserT>0) laserT--;
          if(frame%28===0){
            const tp = Math.random()<0.68 ? 'ring' : 'enemy';
            items.push({x:cw+30, y:tp==='ring'?(Math.random()<0.4?210:282):286, t:tp});
          }
          items.forEach(it=>it.x-=curSpd);
          items = items.filter(it=>it.x>-40);
          for(const it of items){
            const dx=Math.abs(78-it.x), dy=Math.abs((y+16)-it.y);
            if(dx<24 && dy<24 && !it.hit){
              it.hit=true;
              if(it.t==='ring'){ rings++; sc+=25; beep(780,0.05); spd=Math.min(9.5,5.2+rings*0.04); }
              else if(boost>0){ sc+=80; beep(920,0.08); }
              else { rings=Math.max(0,Math.floor(rings*0.9)-1); beep(190,0.16,'sawtooth'); if(rings<=0){ dead=true; setStatus('💥 Fim de corrida! Score: '+sc); } }
            }
          }
          if(laserT>0 && laserT<22 && y>=265){ rings=Math.max(0,rings-3); beep(160,0.2,'sawtooth'); if(rings<=0){ dead=true; setStatus('⚡ Atingido pelo LASER! Score: '+sc); } }
        }
        const gSky=ctx.createLinearGradient(0,0,0,320); gSky.addColorStop(0,'#061d3a'); gSky.addColorStop(1,'#0c4a6e');
        ctx.fillStyle=gSky; ctx.fillRect(0,0,cw,325);
        ctx.fillStyle='#065f46'; ctx.fillRect(0,325,cw,75);
        ctx.fillStyle='#4ade80'; ctx.fillRect(0,325,cw,8);
        if(laserT>0){
          ctx.fillStyle = laserT<22 ? '#ef4444' : 'rgba(239,68,68,'+(frame%6<3?0.7:0.2)+')';
          ctx.fillRect(0,300,cw,laserT<22?14:4);
        }
        items.forEach(it=>{
          if(it.hit) return;
          if(it.t==='ring'){ ctx.strokeStyle='#facc15'; ctx.lineWidth=4; ctx.beginPath(); ctx.arc(it.x,it.y,10,0,Math.PI*2); ctx.stroke(); }
          else { ctx.fillStyle='#ef4444'; ctx.beginPath(); ctx.arc(it.x,it.y,14,0,Math.PI*2); ctx.fill(); }
        });
        if(boost>0){ ctx.fillStyle='rgba(72,245,199,0.4)'; ctx.fillRect(20,y+4,54,28); }
        ctx.fillStyle='#0ea5e9'; ctx.strokeStyle='#48f5c7'; ctx.lineWidth=3;
        ctx.beginPath(); ctx.arc(78,y+16,18,0,Math.PI*2); ctx.fill(); ctx.stroke();
        if(!dead) loopId = requestAnimationFrame(tick);
      };
      loopId = requestAnimationFrame(tick); return;
    }

    if (SLUG === 'snake') {
      let sn=[{x:9,y:9},{x:8,y:9}], dx=1, dy=0, food={x:14,y:9}, dead=false;
      document.getElementById('padWrap').innerHTML = '<div class="dpad"><div></div><button onclick="window._sd(0,-1)">▲</button><div></div><button onclick="window._sd(-1,0)">◀</button><button onclick="window._sd(0,1)">▼</button><button onclick="window._sd(1,0)">▶</button></div>';
      window._sd=(nx,ny)=>{ if(nx!==-dx||ny!==-dy){ dx=nx; dy=ny; } };
      document.onkeydown=(e)=>{ if(e.key==='ArrowUp')window._sd(0,-1); if(e.key==='ArrowDown')window._sd(0,1); if(e.key==='ArrowLeft')window._sd(-1,0); if(e.key==='ArrowRight')window._sd(1,0); };
      setStatus('🐍 Use as setas para comer os cristais!');
      loopId = setInterval(()=>{
        if(dead) return;
        const h = {x:(sn[0].x+dx+18)%18, y:(sn[0].y+dy+20)%20};
        if(sn.some(s=>s.x===h.x&&s.y===h.y)){ dead=true; beep(150,0.3,'sawtooth'); setStatus('💀 Game Over! Pontos: '+scoreAtual); return; }
        sn.unshift(h);
        if(h.x===food.x&&h.y===food.y){ beep(680,0.08); setScore(scoreAtual+20); food={x:Math.floor(Math.random()*18),y:Math.floor(Math.random()*20)}; }
        else sn.pop();
        ctx.fillStyle='#02080d'; ctx.fillRect(0,0,cw,ch);
        ctx.fillStyle='#f43f5e'; ctx.beginPath(); ctx.arc(food.x*20+10, food.y*20+10, 7, 0, Math.PI*2); ctx.fill();
        sn.forEach((s,i)=>{ ctx.fillStyle = i===0?'#48f5c7':'#0d9488'; ctx.fillRect(s.x*20+2,s.y*20+2,16,16); });
      }, 125);
      return;
    }

    if (SLUG === 'dino') {
      let y=300, vy=0, obs=[{x:380,w:22,h:42}], sc=0, dead=false;
      const jump = () => { if(y>=298 && !dead){ vy=-13; beep(580,0.08); } };
      cv.onclick = jump; cv.ontouchstart = (e)=>{ e.preventDefault(); jump(); };
      document.onkeydown = (e)=>{ if(e.code==='Space'||e.key==='ArrowUp') jump(); };
      setStatus('🦖 Toque na tela para PULAR os cactos!');
      const tick = () => {
        if(!dead){
          vy+=0.75; y=Math.min(300,y+vy); sc++; if(sc%10===0) setScore(Math.floor(sc/5));
          obs.forEach(o=>o.x-=5.2);
          if(obs[obs.length-1].x < 170) obs.push({x:cw+Math.random()*110, w:20, h:32+Math.random()*22});
          obs = obs.filter(o=>o.x>-30);
          for(const o of obs){ if(60+28>o.x && 60<o.x+o.w && y+36>340-o.h){ dead=true; beep(160,0.25,'sawtooth'); setStatus('💥 Bateu no cacto! Score: '+Math.floor(sc/5)); } }
        }
        ctx.fillStyle='#02080d'; ctx.fillRect(0,0,cw,ch);
        ctx.strokeStyle='#144459'; ctx.lineWidth=3; ctx.beginPath(); ctx.moveTo(0,340); ctx.lineTo(cw,340); ctx.stroke();
        ctx.fillStyle=dead?'#ef4444':'#48f5c7'; ctx.fillRect(60,y,30,40);
        ctx.fillStyle='#22c55e'; obs.forEach(o=>ctx.fillRect(o.x,340-o.h,o.w,o.h));
        if(!dead) loopId = requestAnimationFrame(tick);
      };
      loopId = requestAnimationFrame(tick); return;
    }

    if (SLUG === 'flappy') {
      let y=180, vy=0, pipes=[{x:380,gap:150}], sc=0, dead=false;
      const flap=()=>{ if(!dead){ vy=-7.5; beep(620,0.07); } };
      cv.onclick=flap; cv.ontouchstart=(e)=>{ e.preventDefault(); flap(); };
      setStatus('🦋 Toque na tela para bater as asas!');
      const tick=()=>{
        if(!dead){
          vy+=0.42; y+=vy;
          pipes.forEach(p=>{ p.x-=3.2; if(!p.pass && p.x<70){ p.pass=true; sc+=10; setScore(sc); beep(740,0.07); } });
          if(pipes[pipes.length-1].x<180) pipes.push({x:cw+40, gap:70+Math.random()*180});
          pipes=pipes.filter(p=>p.x>-50);
          if(y<0||y>ch-20) dead=true;
          for(const p of pipes){ if(70+14>p.x && 70-14<p.x+44 && (y-14<p.gap || y+14>p.gap+115)) dead=true; }
          if(dead){ beep(150,0.25,'sawtooth'); setStatus('💥 Fim de voo! Pontos: '+sc); }
        }
        ctx.fillStyle='#03111c'; ctx.fillRect(0,0,cw,ch);
        ctx.fillStyle='#0d9488'; pipes.forEach(p=>{ ctx.fillRect(p.x,0,44,p.gap); ctx.fillRect(p.x,p.gap+115,44,ch); });
        ctx.fillStyle='#48f5c7'; ctx.beginPath(); ctx.arc(70,y,14,0,Math.PI*2); ctx.fill();
        if(!dead) loopId = requestAnimationFrame(tick);
      };
      loopId = requestAnimationFrame(tick); return;
    }

    if (SLUG === 'pong' || SLUG === 'airhockey') {
      let px=130, bx=180, by=200, bvx=3.6, bvy=4.2, ax=130, sMe=0, sAi=0;
      const setX = (clientX) => { const r=cv.getBoundingClientRect(); px=Math.max(0,Math.min(cw-90,(clientX-r.left)*(cw/r.width)-45)); };
      cv.onmousemove=(e)=>setX(e.clientX);
      cv.ontouchmove=(e)=>{ e.preventDefault(); setX(e.touches[0].clientX); };
      setStatus(SLUG==='airhockey'?'🏒 Arraste o dedo para defender e marcar 7 gols!':'🏓 Arraste a barra turquesa!');
      const tick=()=>{
        bx+=bvx; by+=bvy;
        if(bx<8||bx>cw-8) bvx*=-1;
        ax += (bx - (ax+45)) * 0.085;
        if(by>ch-32 && bx>px && bx<px+90 && bvy>0){ bvy*=-1.04; beep(600,0.06); }
        if(by<32 && bx>ax && bx<ax+90 && bvy<0){ bvy*=-1.04; beep(420,0.06); }
        if(by<0){ sMe++; beep(780,0.12); bx=180; by=200; bvy=4.2; setScore(sMe, sMe+' × '+sAi); }
        if(by>ch){ sAi++; beep(180,0.15,'sawtooth'); bx=180; by=200; bvy=-4.2; setScore(sMe, sMe+' × '+sAi); }
        ctx.fillStyle='#020a12'; ctx.fillRect(0,0,cw,ch);
        ctx.strokeStyle='#144459'; ctx.setLineDash([8,8]); ctx.beginPath(); ctx.moveTo(0,ch/2); ctx.lineTo(cw,ch/2); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle='#f43f5e'; ctx.fillRect(ax,16,90,12);
        ctx.fillStyle='#48f5c7'; ctx.fillRect(px,ch-28,90,12);
        ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(bx,by,9,0,Math.PI*2); ctx.fill();
        loopId = requestAnimationFrame(tick);
      };
      loopId = requestAnimationFrame(tick); return;
    }

    if (SLUG === 'breakout') {
      let px=135, bx=180, by=300, bvx=3.5, bvy=-4.2, bricks=[];
      for(let r=0;r<4;r++) for(let c=0;c<6;c++) bricks.push({x:12+c*57,y:32+r*26,w:50,h:18,alive:true,col:['#48f5c7','#38bdf8','#a855f7','#f472b6'][r]});
      const setX=(cx)=>{ const r=cv.getBoundingClientRect(); px=Math.max(0,Math.min(cw-90,(cx-r.left)*(cw/r.width)-45)); };
      cv.onmousemove=(e)=>setX(e.clientX); cv.ontouchmove=(e)=>{ e.preventDefault(); setX(e.touches[0].clientX); };
      setStatus('🧱 Quebre todos os blocos neon!');
      const tick=()=>{
        bx+=bvx; by+=bvy;
        if(bx<8||bx>cw-8) bvx*=-1;
        if(by<8) bvy*=-1;
        if(by>ch-30 && bx>px && bx<px+90 && bvy>0){ bvy*=-1; beep(520,0.05); }
        if(by>ch){ setStatus('💥 A bola caiu! Pontos: '+scoreAtual); return; }
        bricks.forEach(b=>{ if(b.alive && bx>b.x && bx<b.x+b.w && by>b.y && by<b.y+b.h){ b.alive=false; bvy*=-1; setScore(scoreAtual+25); beep(680,0.06); } });
        ctx.fillStyle='#02080d'; ctx.fillRect(0,0,cw,ch);
        bricks.forEach(b=>{ if(b.alive){ ctx.fillStyle=b.col; ctx.fillRect(b.x,b.y,b.w,b.h); } });
        ctx.fillStyle='#48f5c7'; ctx.fillRect(px,ch-24,90,12);
        ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(bx,by,8,0,Math.PI*2); ctx.fill();
        if(bricks.every(b=>!b.alive)){ setStatus('🏆 TODOS OS BLOCOS DESTRUÍDOS!'); return; }
        loopId=requestAnimationFrame(tick);
      };
      loopId=requestAnimationFrame(tick); return;
    }

    if (SLUG === 'spaceshooter' || SLUG === 'corrida') {
      let px=165, bullets=[], foes=[], frame=0, dead=false;
      const setX=(cx)=>{ const r=cv.getBoundingClientRect(); px=Math.max(10,Math.min(cw-40,(cx-r.left)*(cw/r.width)-15)); };
      cv.onmousemove=(e)=>setX(e.clientX); cv.ontouchmove=(e)=>{ e.preventDefault(); setX(e.touches[0].clientX); };
      setStatus(SLUG==='corrida'?'🏎️ Desvie dos carros na pista neon!':'🚀 Arraste sua nave — tiros automáticos!');
      const tick=()=>{
        frame++;
        if(SLUG==='spaceshooter' && frame%14===0) bullets.push({x:px+14,y:ch-44});
        if(frame%28===0) foes.push({x:18+Math.random()*(cw-56),y:-28,w:32,h:32});
        bullets.forEach(b=>b.y-=8); foes.forEach(f=>f.y+=4.2);
        bullets=bullets.filter(b=>b.y>0);
        for(const f of foes){
          if(SLUG==='spaceshooter'){
            for(const b of bullets){ if(b.x>f.x&&b.x<f.x+f.w&&b.y>f.y&&b.y<f.y+f.h){ f.dead=true; b.y=-99; setScore(scoreAtual+20); beep(650,0.05); } }
          }
          if(px+28>f.x && px<f.x+f.w && ch-42<f.y+f.h && ch-12>f.y){ dead=true; beep(160,0.25,'sawtooth'); setStatus('💥 Colisão! Pontos finais: '+scoreAtual); }
        }
        foes=foes.filter(f=>!f.dead && f.y<ch+20);
        if(SLUG==='corrida' && frame%15===0 && !dead) setScore(scoreAtual+10);
        ctx.fillStyle='#02080d'; ctx.fillRect(0,0,cw,ch);
        ctx.fillStyle='#48f5c7'; ctx.fillRect(px,ch-42,30,30);
        ctx.fillStyle='#fde047'; bullets.forEach(b=>ctx.fillRect(b.x,b.y,4,12));
        ctx.fillStyle='#f43f5e'; foes.forEach(f=>ctx.fillRect(f.x,f.y,f.w,f.h));
        if(!dead) loopId=requestAnimationFrame(tick);
      };
      loopId=requestAnimationFrame(tick); return;
    }

    if (SLUG === 'tetris') {
      const W=10, H=16, sz=22;
      let board=Array.from({length:H},()=>Array(W).fill(0));
      const shapes=[[[1,1,1,1]],[[1,1],[1,1]],[[0,1,0],[1,1,1]],[[1,0,0],[1,1,1]],[[0,0,1],[1,1,1]]];
      let cur={m:shapes[0],x:3,y:0};
      const spawn=()=>{ cur={m:shapes[Math.floor(Math.random()*shapes.length)],x:3,y:0}; };
      const collides=(m,ox,oy)=>m.some((r,y)=>r.some((v,x)=>v&&(oy+y>=H||ox+x<0||ox+x>=W||board[oy+y]?.[ox+x])));
      document.getElementById('padWrap').innerHTML='<div class="controls"><button class="gbtn" onclick="window._tm(-1,0)">◀</button><button class="gbtn" onclick="window._tr()">↻ Girar</button><button class="gbtn" onclick="window._tm(1,0)">▶</button><button class="gbtn primary" onclick="window._tm(0,1)">▼</button></div>';
      window._tm=(dx,dy)=>{ if(!collides(cur.m,cur.x+dx,cur.y+dy)){ cur.x+=dx; cur.y+=dy; renderT(); } };
      window._tr=()=>{ const rot=cur.m[0].map((_,i)=>cur.m.map(r=>r[i]).reverse()); if(!collides(rot,cur.x,cur.y)){ cur.m=rot; beep(520,0.05); renderT(); } };
      const renderT=()=>{
        ctx.fillStyle='#02080d'; ctx.fillRect(0,0,cw,ch);
        const ox=70, oy=24;
        ctx.strokeStyle='#144459'; ctx.strokeRect(ox,oy,W*sz,H*sz);
        board.forEach((r,y)=>r.forEach((v,x)=>{ if(v){ ctx.fillStyle='#38bdf8'; ctx.fillRect(ox+x*sz+1,oy+y*sz+1,sz-2,sz-2); } }));
        cur.m.forEach((r,y)=>r.forEach((v,x)=>{ if(v){ ctx.fillStyle='#48f5c7'; ctx.fillRect(ox+(cur.x+x)*sz+1,oy+(cur.y+y)*sz+1,sz-2,sz-2); } }));
      };
      setStatus('🟦 Encaixe os blocos e complete linhas!');
      loopId = setInterval(()=>{
        if(!collides(cur.m,cur.x,cur.y+1)){ cur.y++; }
        else {
          cur.m.forEach((r,y)=>r.forEach((v,x)=>{ if(v&&board[cur.y+y]) board[cur.y+y][cur.x+x]=1; }));
          board = board.filter(r=>!r.every(Boolean));
          while(board.length<H){ board.unshift(Array(W).fill(0)); setScore(scoreAtual+100); beep(740,0.1); }
          spawn();
          if(collides(cur.m,cur.x,cur.y)){ clearInterval(loopId); setStatus('💀 Fim de jogo! Pontos: '+scoreAtual); }
        }
        renderT();
      }, 420);
      renderT(); return;
    }

    if (SLUG === 'penalti') {
      let gols=0, cobr=0;
      const drawGoal=(ballX=180,ballY=330,gkX=180)=>{
        ctx.fillStyle='#042416'; ctx.fillRect(0,0,cw,ch);
        ctx.strokeStyle='#fff'; ctx.lineWidth=6; ctx.strokeRect(40,60,280,140);
        ctx.fillStyle='#f43f5e'; ctx.fillRect(gkX-24,130,48,65);
        ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(ballX,ballY,14,0,Math.PI*2); ctx.fill();
      };
      document.getElementById('padWrap').innerHTML='<div class="controls"><button class="gbtn primary" onclick="window._pk(85)">↖ Esquerda</button><button class="gbtn primary" onclick="window._pk(180)">⬆ Centro</button><button class="gbtn primary" onclick="window._pk(275)">↗ Direita</button></div>';
      window._pk=(tx)=>{
        if(cobr>=5) return;
        cobr++; const gk=[85,180,275][Math.floor(Math.random()*3)];
        drawGoal(tx,120,gk);
        if(tx!==gk){ gols++; beep(740,0.14); setScore(gols*100, gols+'/'+cobr+' GOLS'); setStatus('⚽ GOLAÇO!! ('+gols+'/'+cobr+')'); }
        else { beep(200,0.2,'sawtooth'); setStatus('🧤 O goleiro defendeu! ('+gols+'/'+cobr+')'); }
        if(cobr>=5) setStatus('🏁 Fim das 5 cobranças: '+gols+' gols!');
      };
      setStatus('⚽ Escolha o canto para bater o pênalti!'); drawGoal(); return;
    }

    if (SLUG === 'labirinto') {
      const N=9, grid=Array.from({length:N},(_,r)=>Array.from({length:N},(_,c)=>(r===0||c===0||r===N-1||c===N-1||(r%2===0&&c%2===0))?1:0));
      for(let r=2;r<N-2;r+=2) for(let c=2;c<N-2;c+=2) grid[r+(Math.random()<0.5?1:0)][c+(Math.random()<0.5?0:1)]=1;
      grid[1][1]=0; grid[N-2][N-2]=0; grid[N-2][N-3]=0;
      let px=1, py=1, steps=0;
      document.getElementById('padWrap').innerHTML='<div class="dpad"><div></div><button onclick="window._lm(0,-1)">▲</button><div></div><button onclick="window._lm(-1,0)">◀</button><button onclick="window._lm(0,1)">▼</button><button onclick="window._lm(1,0)">▶</button></div>';
      const draw=()=>{
        ctx.fillStyle='#02080d'; ctx.fillRect(0,0,cw,ch);
        const s=36, ox=18, oy=36;
        for(let r=0;r<N;r++) for(let c=0;c<N;c++){
          ctx.fillStyle = grid[r][c]?'#144459':(r===N-2&&c===N-2?'#facc15':'#05141e');
          ctx.fillRect(ox+c*s+1,oy+r*s+1,s-2,s-2);
        }
        ctx.fillStyle='#48f5c7'; ctx.beginPath(); ctx.arc(ox+px*s+18,oy+py*s+18,12,0,Math.PI*2); ctx.fill();
      };
      window._lm=(dx,dy)=>{
        if(grid[py+dy]?.[px+dx]===0){ px+=dx; py+=dy; steps++; beep(460,0.04); draw(); if(px===N-2&&py===N-2){ setScore(Math.max(100,500-steps*10)); setStatus('🏆 ESCAPOU EM '+steps+' PASSOS!'); beep(800,0.2); } }
      };
      setStatus('🌀 Chegue até o portal dourado!'); draw(); return;
    }

    if (SLUG === 'roleta') {
      const premios=[100,250,0,500,150,1000,50,300], cores=['#0d9488','#0284c7','#334155','#7c3aed','#059669','#eab308','#db2777','#2563eb'];
      let ang=0, spinning=false;
      const draw=()=>{
        ctx.fillStyle='#02080d'; ctx.fillRect(0,0,cw,ch);
        const cx=180, cy=200, r=155, step=Math.PI*2/premios.length;
        premios.forEach((p,i)=>{
          ctx.beginPath(); ctx.moveTo(cx,cy); ctx.arc(cx,cy,r,ang+i*step,ang+(i+1)*step); ctx.fillStyle=cores[i]; ctx.fill();
          ctx.save(); ctx.translate(cx,cy); ctx.rotate(ang+(i+0.5)*step); ctx.fillStyle='#fff'; ctx.font='bold 18px sans-serif'; ctx.fillText(p+' G',70,6); ctx.restore();
        });
        ctx.fillStyle='#48f5c7'; ctx.beginPath(); ctx.moveTo(cx-12,26); ctx.lineTo(cx+12,26); ctx.lineTo(cx,54); ctx.fill();
      };
      document.getElementById('padWrap').innerHTML='<div class="controls"><button class="gbtn primary" onclick="window._spin()">🎡 GIRAR ROLETA!</button></div>';
      window._spin=()=>{
        if(spinning) return; spinning=true; let vel=0.35+Math.random()*0.25;
        const t=()=>{
          ang+=vel; vel*=0.978; draw();
          if(vel>0.004){ loopId=requestAnimationFrame(t); }
          else {
            spinning=false;
            const norm=((-ang - Math.PI/2) % (Math.PI*2) + Math.PI*2) % (Math.PI*2);
            const idx=Math.floor(norm/(Math.PI*2/premios.length))%premios.length;
            const won=premios[idx]; setScore(scoreAtual+won); beep(won?720:200,0.18);
            setStatus(won?'🎉 Você ganhou +'+won+' fichas!!':'💨 Quase! Gire novamente!');
          }
        };
        loopId=requestAnimationFrame(t);
      };
      setStatus('🎡 Toque em GIRAR ROLETA!'); draw(); return;
    }
  }

  // ==================== PARTY MULTIPLAYER LIVE (Cabo de Guerra, Clicker 2v2, Reflexo, Simon, Digitação, PPT, Desenho!) ====================
  if (SLUG === 'caboguerra' || SLUG === 'clicker2v2') {
    let pos=50, a=0, b=0, tempo=20;
    st.innerHTML =
      '<div style="width:100%;max-width:420px;text-align:center;">' +
      '<div style="display:flex;justify-content:space-between;font-weight:900;margin-bottom:8px;"><span style="color:#48f5c7">EQUIPE A: <b id="sA">0</b></span><span style="color:#38bdf8">EQUIPE B: <b id="sB">0</b></span></div>' +
      '<div style="height:26px;border-radius:13px;background:#0f293b;overflow:hidden;border:1.5px solid var(--acc);margin-bottom:18px;"><div id="tugBar" style="height:100%;width:50%;background:linear-gradient(90deg,#48f5c7,#38bdf8);transition:0.08s;"></div></div>' +
      '<div class="controls"><button class="gbtn primary" style="padding:20px;font-size:18px;" onclick="window._pux(\\'A\\')">⚡ PUXAR EQUIPE A</button><button class="gbtn" style="padding:20px;font-size:18px;border-color:#38bdf8;" onclick="window._pux(\\'B\\')">🔥 PUXAR EQUIPE B</button></div></div>';
    window._pux=(tm)=>{
      if(tm==='A'){ a++; pos=Math.max(0,pos-3); } else { b++; pos=Math.min(100,pos+3); }
      beep(tm==='A'?580:460,0.04);
      document.getElementById('sA').textContent=a; document.getElementById('sB').textContent=b;
      document.getElementById('tugBar').style.width = pos+'%';
      setScore(Math.max(a,b), a+' × '+b);
      if(ROOM_ID) roomAction({ tipo: SLUG==='caboguerra'?'tug_pull':'score_add', team: tm, pts:1 });
      if(SLUG==='caboguerra' && (pos<=4||pos>=96)) setStatus(pos<=4?'🏆 EQUIPE A VENCEU!':'🏆 EQUIPE B VENCEU!');
    };
    if(ROOM_ID){
      roomPollId=setInterval(async()=>{
        const d=await (await fetch('/api/rooms/'+ROOM_ID+'/state')).json();
        if(d.ok&&d.sala){
          document.getElementById('roomInfo').textContent='🔗 Sala #'+ROOM_ID+' • '+d.sala.jogadores.length+' online';
          pos=d.sala.estado.tugPos??50; a=d.sala.estado.scoreA||0; b=d.sala.estado.scoreB||0;
          document.getElementById('sA').textContent=a; document.getElementById('sB').textContent=b;
          document.getElementById('tugBar').style.width=pos+'%';
          if(d.sala.estado.vencedor) setStatus('🏆 '+d.sala.estado.vencedor);
        }
      }, 600);
    }
    setStatus('⚡ Cliquem o mais rápido possível!'); return;
  }

  if (SLUG === 'reacao') {
    let estado='wait', t0=0;
    st.innerHTML='<div id="rBox" style="width:100%;height:280px;border-radius:18px;background:#7f1d1d;display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:900;cursor:pointer;" onclick="window._rClick()">AGUARDE FICAR TURQUESA...</div>';
    const arm=()=>{
      estado='wait'; const b=document.getElementById('rBox'); b.style.background='#7f1d1d'; b.textContent='AGUARDE...';
      setTimeout(()=>{ if(estado==='wait'){ estado='go'; t0=performance.now(); b.style.background='#0d9488'; b.textContent='⚡ TOQUE AGORA!!'; beep(760,0.08); } }, 1500+Math.random()*2800);
    };
    window._rClick=()=>{
      if(estado==='go'){ const ms=Math.round(performance.now()-t0); estado='done'; setScore(ms, ms+' ms'); setStatus('⚡ Seu reflexo: '+ms+'ms! Toque de novo para tentar bater!'); document.getElementById('rBox').textContent=ms+' ms! (Toque p/ repetir)'; }
      else if(estado==='done') arm();
      else { beep(180,0.15); setStatus('❌ Cedo demais! Espere ficar turquesa!'); }
    };
    arm(); setStatus('🎯 Teste seus reflexos em milissegundos!'); return;
  }

  if (SLUG === 'simon') {
    const notas=[261,329,392,523], cores=['#48f5c7','#38bdf8','#a855f7','#f43f5e'];
    let seq=[], idx=0, playing=false;
    st.innerHTML='<div class="board" style="grid-template-columns:repeat(2,1fr);max-width:290px;">'+cores.map((c,i)=>'<div class="cell" id="sm'+i+'" style="background:'+c+';opacity:0.45;" onclick="window._sm('+i+')">♪</div>').join('')+'</div>';
    const flash=(i)=>{ const el=document.getElementById('sm'+i); el.style.opacity='1'; beep(notas[i],0.22); setTimeout(()=>el.style.opacity='0.45',320); };
    const next=()=>{
      seq.push(Math.floor(Math.random()*4)); idx=0; playing=true; setStatus('🎸 Ouça a melodia ('+seq.length+' notas)...');
      seq.forEach((n,k)=>setTimeout(()=>{ flash(n); if(k===seq.length-1){ playing=false; setStatus('Sua vez! Repita a sequência!'); } }, 550*(k+1)));
    };
    window._sm=(i)=>{
      if(playing) return; flash(i);
      if(i===seq[idx]){ idx++; if(idx===seq.length){ setScore(seq.length*50); setTimeout(next,700); } }
      else { beep(150,0.3,'sawtooth'); setStatus('❌ Errou a nota! Chegou na rodada '+seq.length+'!'); seq=[]; }
    };
    next(); return;
  }

  if (SLUG === 'desenho') {
    st.innerHTML='<canvas id="dcv" width="350" height="310" style="background:#fff;"></canvas><div class="controls"><button class="gbtn" onclick="window._dc(\\'#09090b\\')">⚫</button><button class="gbtn" onclick="window._dc(\\'#ef4444\\')">🔴</button><button class="gbtn" onclick="window._dc(\\'#0ea5e9\\')">🔵</button><button class="gbtn" onclick="window._dc(\\'#10b981\\')">🟢</button><button class="gbtn" onclick="window._dclr()">🧹 Limpar</button></div>';
    const cv=document.getElementById('dcv'), c=cv.getContext('2d'); let col='#09090b', down=false, lx=0, ly=0;
    window._dc=(x)=>col=x;
    window._dclr=()=>{ c.clearRect(0,0,350,310); if(ROOM_ID) roomAction({tipo:'draw_clear'}); };
    const pos=(e)=>{ const r=cv.getBoundingClientRect(), t=e.touches?e.touches[0]:e; return [(t.clientX-r.left)*(350/r.width),(t.clientY-r.top)*(310/r.height)]; };
    const start=(e)=>{ e.preventDefault(); down=true; [lx,ly]=pos(e); };
    const mv=(e)=>{
      if(!down) return; e.preventDefault(); const [x,y]=pos(e);
      c.strokeStyle=col; c.lineWidth=4; c.lineCap='round'; c.beginPath(); c.moveTo(lx,ly); c.lineTo(x,y); c.stroke();
      if(ROOM_ID) roomAction({tipo:'draw_stroke', stroke:[lx,ly,x,y,col]});
      lx=x; ly=y;
    };
    cv.onmousedown=start; cv.onmousemove=mv; window.onmouseup=()=>down=false;
    cv.ontouchstart=start; cv.ontouchmove=mv; cv.ontouchend=()=>down=false;
    if(ROOM_ID){
      roomPollId=setInterval(async()=>{
        const d=await (await fetch('/api/rooms/'+ROOM_ID+'/state')).json();
        if(d.ok&&d.sala){
          c.clearRect(0,0,350,310);
          (d.sala.estado.strokes||[]).forEach(s=>{ c.strokeStyle=s[4]; c.lineWidth=4; c.lineCap='round'; c.beginPath(); c.moveTo(s[0],s[1]); c.lineTo(s[2],s[3]); c.stroke(); });
        }
      }, 850);
    }
    setStatus('🎨 Desenhe na tela — quem estiver na sala vê ao vivo!'); return;
  }

  // ==================== 8 NOVOS JOGOS LIVE v39 ====================
  if (SLUG === 'aimtrainer') {
    const cw=360, ch=380;
    st.innerHTML='<canvas id="cv" width="'+cw+'" height="'+ch+'"></canvas>';
    const cv=document.getElementById('cv'), ctx=cv.getContext('2d');
    let tx=180, ty=190, hits=0, miss=0, tempo=30, over=false;
    const draw=()=>{
      ctx.fillStyle='#02080d'; ctx.fillRect(0,0,cw,ch);
      if(!over){
        ctx.strokeStyle='#48f5c7'; ctx.lineWidth=3; ctx.beginPath(); ctx.arc(tx,ty,26,0,Math.PI*2); ctx.stroke();
        ctx.fillStyle='#f43f5e'; ctx.beginPath(); ctx.arc(tx,ty,13,0,Math.PI*2); ctx.fill();
      }
      ctx.fillStyle='#94a3b8'; ctx.font='bold 16px sans-serif'; ctx.fillText('Tempo: '+tempo+'s  |  Acertos: '+hits, 14, 26);
    };
    const tap=(cx,cy)=>{
      if(over) return;
      const r=cv.getBoundingClientRect(), x=(cx-r.left)*(cw/r.width), y=(cy-r.top)*(ch/r.height);
      if(Math.hypot(x-tx,y-ty)<=30){ hits++; beep(720,0.06); setScore(hits*50, hits+' ALVOS'); tx=36+Math.random()*(cw-72); ty=52+Math.random()*(ch-84); }
      else { miss++; beep(200,0.06,'sawtooth'); }
      draw();
    };
    cv.onclick=(e)=>tap(e.clientX,e.clientY);
    setStatus('🎯 Acerte o máximo de alvos em 30 segundos!'); draw();
    loopId=setInterval(()=>{ tempo--; draw(); if(tempo<=0){ over=true; clearInterval(loopId); const acc=Math.round((hits/Math.max(1,hits+miss))*100); setStatus('🏆 Fim! '+hits+' acertos ('+acc+'% precisão)!'); } }, 1000);
    return;
  }

  if (SLUG === 'towerstack') {
    const cw=360, ch=400;
    st.innerHTML='<canvas id="cv" width="'+cw+'" height="'+ch+'"></canvas><div class="controls"><button class="gbtn primary" style="padding:14px 28px;font-size:17px;" onclick="window._tsDrop()">🏗️ SOLTAR BLOCO</button></div>';
    const cv=document.getElementById('cv'), ctx=cv.getContext('2d');
    let stack=[{x:100,w:160}], cur={x:0,w:160,vx:4.2}, dead=false;
    window._tsDrop=()=>{
      if(dead) return;
      const top=stack[stack.length-1];
      const left=Math.max(top.x,cur.x), right=Math.min(top.x+top.w,cur.x+cur.w), overlap=right-left;
      if(overlap<=6){ dead=true; beep(160,0.25,'sawtooth'); setStatus('💥 Caiu! Altura da torre: '+(stack.length-1)+' andares!'); return; }
      stack.push({x:left,w:overlap}); beep(460+stack.length*22,0.08);
      setScore((stack.length-1)*100, (stack.length-1)+' ANDARES');
      cur={x:0,w:overlap,vx:Math.min(9,4.2+stack.length*0.25)};
      if(stack.length>14) stack.shift();
    };
    cv.onclick=window._tsDrop;
    setStatus('🏗️ Solte o bloco alinhado com o de baixo!');
    const tick=()=>{
      if(!dead){ cur.x+=cur.vx; if(cur.x<0||cur.x+cur.w>cw) cur.vx*=-1; }
      ctx.fillStyle='#02080d'; ctx.fillRect(0,0,cw,ch);
      stack.forEach((b,i)=>{ ctx.fillStyle='hsl('+(165+i*12)+',80%,55%)'; ctx.fillRect(b.x,ch-26-i*24,b.w,22); });
      if(!dead){ ctx.fillStyle='#facc15'; ctx.fillRect(cur.x,ch-26-stack.length*24,cur.w,22); loopId=requestAnimationFrame(tick); }
    };
    loopId=requestAnimationFrame(tick); return;
  }

  if (SLUG === 'whackkwami') {
    let slots=Array(9).fill(''), tempo=30, sc=0;
    st.innerHTML='<div class="board" id="wk" style="grid-template-columns:repeat(3,1fr);max-width:320px;"></div>';
    const draw=()=>{
      document.getElementById('wk').innerHTML=slots.map((v,i)=>
        '<div class="cell" style="font-size:36px;background:'+(v==='akuma'?'#4c1d95':v==='kwami'?'#064e3b':'#071824')+'" onclick="window._wk('+i+')">'+(v==='akuma'?'🦋':v==='kwami'?'🐍':'')+'</div>'
      ).join('');
    };
    window._wk=(i)=>{
      if(tempo<=0||!slots[i]) return;
      if(slots[i]==='akuma'){ sc+=50; beep(700,0.07); }
      else { sc=Math.max(0,sc-40); beep(180,0.14,'sawtooth'); }
      slots[i]=''; setScore(sc); draw();
    };
    setStatus('🦋 Acerte os INVASORES roxos! Não toque no aliado verde!'); draw();
    loopId=setInterval(()=>{
      tempo--; slots=Array(9).fill('');
      const idx=Math.floor(Math.random()*9);
      slots[idx]=Math.random()<0.75?'akuma':'kwami';
      draw(); setStatus('⏱️ '+tempo+'s restantes • Pontos: '+sc);
      if(tempo<=0){ clearInterval(loopId); slots=Array(9).fill(''); draw(); setStatus('🏆 Tempo esgotado! Pontuação: '+sc+' pts!'); }
    }, 780);
    return;
  }

  if (SLUG === 'colormatch') {
    const pal=[['TURQUESA','#48f5c7'],['ROSA','#f43f5e'],['AMARELO','#facc15'],['AZUL','#38bdf8'],['ROXO','#c084fc']];
    let cur=null, sc=0, tempo=25;
    const novo=()=>{
      const w=pal[Math.floor(Math.random()*pal.length)];
      const match=Math.random()<0.5;
      const c=match?w:pal[Math.floor(Math.random()*pal.length)];
      cur={txt:w[0],cor:c[1],igual:w[0]===c[0]};
      st.innerHTML='<div style="text-align:center;"><div style="font-size:13px;color:#94a3b8;margin-bottom:8px;">A COR BATE COM A PALAVRA? ('+tempo+'s)</div><div style="font-size:44px;font-weight:900;color:'+cur.cor+';margin:18px 0;">'+cur.txt+'</div><div class="controls"><button class="gbtn primary" onclick="window._cmAns(true)">✅ SIM</button><button class="gbtn" style="border-color:#f43f5e;color:#fda4af;" onclick="window._cmAns(false)">❌ NÃO</button></div></div>';
    };
    window._cmAns=(resp)=>{
      if(tempo<=0) return;
      if(resp===cur.igual){ sc+=50; beep(720,0.06); } else { sc=Math.max(0,sc-25); beep(180,0.12,'sawtooth'); }
      setScore(sc); novo();
    };
    setStatus('🌈 Responda rápido antes do tempo acabar!'); novo();
    loopId=setInterval(()=>{ tempo--; if(tempo<=0){ clearInterval(loopId); setStatus('🏆 Fim do Stroop Rush! Score: '+sc+' pts!'); } }, 1000);
    return;
  }

  if (SLUG === 'fruitslice' || SLUG === 'escapemeteor') {
    const cw=360, ch=400;
    st.innerHTML='<canvas id="cv" width="'+cw+'" height="'+ch+'"></canvas>';
    const cv=document.getElementById('cv'), ctx=cv.getContext('2d');
    if (SLUG === 'fruitslice') {
      let objs=[], dead=false, frame=0;
      const cut=(cx,cy)=>{
        if(dead) return;
        const r=cv.getBoundingClientRect(), x=(cx-r.left)*(cw/r.width), y=(cy-r.top)*(ch/r.height);
        objs.forEach(o=>{
          if(!o.cut && Math.hypot(x-o.x,y-o.y)<28){
            o.cut=true;
            if(o.bomb){ dead=true; beep(140,0.3,'sawtooth'); setStatus('💣 Cortou a bomba! Pontos: '+scoreAtual); }
            else { setScore(scoreAtual+30); beep(760,0.06); }
          }
        });
      };
      cv.onmousemove=(e)=>{ if(e.buttons) cut(e.clientX,e.clientY); };
      cv.onclick=(e)=>cut(e.clientX,e.clientY);
      cv.ontouchmove=(e)=>{ e.preventDefault(); cut(e.touches[0].clientX,e.touches[0].clientY); };
      setStatus('⚔️ Fatie os cristais brilhantes — evite bombas vermelhas!');
      const tick=()=>{
        frame++;
        if(frame%34===0) objs.push({x:40+Math.random()*(cw-80),y:ch+10,vx:(Math.random()-0.5)*3,vy:-(9.5+Math.random()*3.5),bomb:Math.random()<0.22,col:['#48f5c7','#38bdf8','#facc15','#c084fc'][frame%4]});
        ctx.fillStyle='#02080d'; ctx.fillRect(0,0,cw,ch);
        objs.forEach(o=>{ o.x+=o.vx; o.y+=o.vy; o.vy+=0.26; if(!o.cut){ ctx.fillStyle=o.bomb?'#ef4444':o.col; ctx.beginPath(); ctx.arc(o.x,o.y,18,0,Math.PI*2); ctx.fill(); } });
        objs=objs.filter(o=>o.y<ch+40&&!o.cut);
        if(!dead) loopId=requestAnimationFrame(tick);
      };
      loopId=requestAnimationFrame(tick); return;
    }
    // escapemeteor
    let px=180, py=330, mets=[], frame=0, dead=false;
    const setP=(cx)=>{ const r=cv.getBoundingClientRect(); px=Math.max(18,Math.min(cw-18,(cx-r.left)*(cw/r.width))); };
    cv.onmousemove=(e)=>setP(e.clientX); cv.ontouchmove=(e)=>{ e.preventDefault(); setP(e.touches[0].clientX); };
    setStatus('☄️ Arraste sua nave para desviar dos meteoros!');
    const tick=()=>{
      frame++; if(frame%16===0) mets.push({x:20+Math.random()*(cw-40),y:-20,vy:3.5+Math.random()*3.5,star:Math.random()<0.25});
      if(frame%12===0 && !dead) setScore(scoreAtual+5);
      ctx.fillStyle='#02080d'; ctx.fillRect(0,0,cw,ch);
      mets.forEach(m=>{
        m.y+=m.vy;
        ctx.fillStyle=m.star?'#facc15':'#f43f5e'; ctx.beginPath(); ctx.arc(m.x,m.y,m.star?11:15,0,Math.PI*2); ctx.fill();
        if(!m.hit && Math.hypot(px-m.x,py-m.y)<24){
          m.hit=true;
          if(m.star){ setScore(scoreAtual+50); beep(820,0.07); }
          else { dead=true; beep(150,0.28,'sawtooth'); setStatus('☄️ Atingido por meteoro! Score: '+scoreAtual); }
        }
      });
      mets=mets.filter(m=>!m.hit&&m.y<ch+30);
      ctx.fillStyle='#48f5c7'; ctx.beginPath(); ctx.arc(px,py,15,0,Math.PI*2); ctx.fill();
      if(!dead) loopId=requestAnimationFrame(tick);
    };
    loopId=requestAnimationFrame(tick); return;
  }

  if (SLUG === 'guitarviper') {
    const cw=360, ch=360, freqs=[261,329,392,523], cols=['#48f5c7','#38bdf8','#c084fc','#f472b6'];
    st.innerHTML='<canvas id="cv" width="'+cw+'" height="'+ch+'"></canvas><div class="controls">'+[0,1,2,3].map(i=>'<button class="gbtn" style="flex:1;min-width:66px;border-color:'+cols[i]+';color:'+cols[i]+';padding:16px 6px;" onclick="window._gv('+i+')">♪ '+(i+1)+'</button>').join('')+'</div>';
    const cv=document.getElementById('cv'), ctx=cv.getContext('2d');
    let notes=[], frame=0, combo=0;
    window._gv=(lane)=>{
      const hit=notes.find(n=>!n.hit&&n.lane===lane&&Math.abs(n.y-305)<38);
      if(hit){ hit.hit=true; combo++; beep(freqs[lane],0.12); setScore(scoreAtual+25*Math.min(4,combo), scoreAtual+25*Math.min(4,combo)+' PTS ('+combo+'x)'); setStatus('🎸 PERFEITO! Combo '+combo+'x!'); }
      else { combo=0; beep(160,0.08,'sawtooth'); setStatus('✕ Fora do tempo! Combo zerado.'); }
    };
    setStatus('🎸 Toque na corda certa quando a nota cruzar a linha luminosa!');
    const tick=()=>{
      frame++; if(frame%28===0) notes.push({lane:Math.floor(Math.random()*4),y:-14});
      ctx.fillStyle='#02080d'; ctx.fillRect(0,0,cw,ch);
      for(let i=0;i<4;i++){ ctx.strokeStyle='rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.moveTo(45+i*90,0); ctx.lineTo(45+i*90,ch); ctx.stroke(); }
      ctx.fillStyle='rgba(72,245,199,0.22)'; ctx.fillRect(0,295,cw,20);
      notes.forEach(n=>{ n.y+=4.2; if(!n.hit){ ctx.fillStyle=cols[n.lane]; ctx.beginPath(); ctx.arc(45+n.lane*90,n.y,18,0,Math.PI*2); ctx.fill(); } });
      notes=notes.filter(n=>!n.hit&&n.y<ch+20);
      loopId=requestAnimationFrame(tick);
    };
    loopId=requestAnimationFrame(tick); return;
  }

  if (SLUG === 'cartaselem') {
    const elems=[{id:'Fogo',ic:'🔥',win:['Planta','Sombra']},{id:'Água',ic:'💧',win:['Fogo','Raio']},{id:'Planta',ic:'🌿',win:['Água','Raio']},{id:'Raio',ic:'⚡',win:['Fogo','Sombra']},{id:'Sombra',ic:'🌑',win:['Água','Planta']}];
    let hpMe=3, hpBot=3;
    const renderC=()=>{
      st.innerHTML='<div style="text-align:center;width:100%;"><div style="display:flex;justify-content:space-around;font-size:18px;font-weight:900;margin-bottom:14px;"><span style="color:#48f5c7">VOCÊ: '+'❤️'.repeat(hpMe)+'</span><span style="color:#f43f5e">RIVAL: '+'❤️'.repeat(hpBot)+'</span></div><div class="controls">'+elems.map(e=>'<button class="gbtn primary" onclick="window._ce(\\''+e.id+'\\')">'+e.ic+' '+e.id+'</button>').join('')+'</div></div>';
    };
    window._ce=(esc)=>{
      if(hpMe<=0||hpBot<=0) return;
      const me=elems.find(x=>x.id===esc), bot=elems[Math.floor(Math.random()*elems.length)];
      if(me.id===bot.id) setStatus('🤝 Empate! Ambos jogaram '+me.ic+' '+me.id);
      else if(me.win.includes(bot.id)){ hpBot--; setScore(scoreAtual+150); beep(740,0.12); setStatus('✅ '+me.ic+' '+me.id+' venceu '+bot.ic+' '+bot.id+'!'); }
      else { hpMe--; beep(190,0.16,'sawtooth'); setStatus('💥 '+bot.ic+' '+bot.id+' venceu '+me.ic+' '+me.id+'!'); }
      if(hpBot<=0) setStatus('🏆 VITÓRIA ELEMENTAL! Você derrotou o rival!');
      else if(hpMe<=0) setStatus('💀 O rival venceu o duelo! Clique em Reiniciar.');
      renderC();
    };
    setStatus('🔥 Escolha sua carta elemental para o duelo!'); renderC(); return;
  }

  // ==================== 5 NOVOS JOGOS LIVE v41 (TOTAL 50 JOGOS!) ====================
  if (SLUG === 'pacviper') {
    const cw=360, ch=360, N=9, S=40;
    st.innerHTML='<canvas id="cv" width="'+cw+'" height="'+ch+'"></canvas><div class="dpad"><div></div><button onclick="window._pv(0,-1)">▲</button><div></div><button onclick="window._pv(-1,0)">◀</button><button onclick="window._pv(0,1)">▼</button><button onclick="window._pv(1,0)">▶</button></div>';
    const cv=document.getElementById('cv'), ctx=cv.getContext('2d');
    let px=1, py=1, gx=7, gy=7, dots=new Set(), dead=false;
    for(let r=0;r<N;r++) for(let c=0;c<N;c++) if((r+c)%3!==0) dots.add(r+','+c);
    dots.delete('1,1');
    const draw=()=>{
      ctx.fillStyle='#02080d'; ctx.fillRect(0,0,cw,ch);
      dots.forEach(k=>{ const [r,c]=k.split(',').map(Number); ctx.fillStyle='#facc15'; ctx.beginPath(); ctx.arc(c*S+20,r*S+20,5,0,Math.PI*2); ctx.fill(); });
      ctx.fillStyle='#48f5c7'; ctx.beginPath(); ctx.arc(px*S+20,py*S+20,15,0.2,Math.PI*1.9); ctx.lineTo(px*S+20,py*S+20); ctx.fill();
      ctx.fillStyle='#f43f5e'; ctx.beginPath(); ctx.arc(gx*S+20,gy*S+20,14,0,Math.PI*2); ctx.fill();
    };
    window._pv=(dx,dy)=>{
      if(dead) return;
      px=Math.max(0,Math.min(N-1,px+dx)); py=Math.max(0,Math.min(N-1,py+dy));
      if(dots.has(py+','+px)){ dots.delete(py+','+px); setScore(scoreAtual+25); beep(680,0.05); }
      if(Math.random()<0.65){ if(gx<px)gx++; else if(gx>px)gx--; else if(gy<py)gy++; else if(gy>py)gy--; }
      if(px===gx&&py===gy){ dead=true; beep(160,0.25,'sawtooth'); setStatus('👻 O fantasma te pegou! Score: '+scoreAtual); }
      else if(dots.size===0){ dead=true; beep(820,0.2); setStatus('🏆 TODAS AS NOTAS COLETADAS! Score: '+scoreAtual); }
      draw();
    };
    setStatus('🟡 Coma todas as notas fugindo do fantasma rosa!'); draw(); return;
  }

  if (SLUG === 'neonjump' || SLUG === 'dodgeballs') {
    const cw=360, ch=400;
    st.innerHTML='<canvas id="cv" width="'+cw+'" height="'+ch+'"></canvas>';
    const cv=document.getElementById('cv'), ctx=cv.getContext('2d');
    if (SLUG === 'neonjump') {
      let px=180, py=280, vy=-10, plats=Array.from({length:7},(_,i)=>({x:30+Math.random()*230,y:60+i*52,w:72})), dead=false;
      const setX=(cx)=>{ const r=cv.getBoundingClientRect(); px=Math.max(12,Math.min(cw-12,(cx-r.left)*(cw/r.width))); };
      cv.onmousemove=(e)=>setX(e.clientX); cv.ontouchmove=(e)=>{ e.preventDefault(); setX(e.touches[0].clientX); };
      setStatus('⬆️ Arraste pro lado para pular nas plataformas!');
      const tick=()=>{
        if(!dead){
          vy+=0.38; py+=vy;
          if(vy>0) plats.forEach(p=>{ if(px>p.x-8&&px<p.x+p.w+8&&py+14>=p.y&&py+14<=p.y+16){ vy=-10.8; beep(620,0.06); } });
          if(py<160){ const d=160-py; py=160; setScore(scoreAtual+Math.round(d)); plats.forEach(p=>{ p.y+=d; if(p.y>ch){ p.y=10; p.x=20+Math.random()*250; } }); }
          if(py>ch+20){ dead=true; beep(150,0.25,'sawtooth'); setStatus('💥 Caiu! Altura alcançada: '+scoreAtual); }
        }
        ctx.fillStyle='#02080d'; ctx.fillRect(0,0,cw,ch);
        ctx.fillStyle='#38bdf8'; plats.forEach(p=>ctx.fillRect(p.x,p.y,p.w,10));
        ctx.fillStyle='#48f5c7'; ctx.beginPath(); ctx.arc(px,py,14,0,Math.PI*2); ctx.fill();
        if(!dead) loopId=requestAnimationFrame(tick);
      };
      loopId=requestAnimationFrame(tick); return;
    }
    let px=180, py=200, balls=Array.from({length:5},()=>({x:Math.random()*320+20,y:30,vx:(Math.random()<0.5?3:-3),vy:3.2+Math.random()*2})), frame=0, dead=false;
    const setP=(cx,cy)=>{ const r=cv.getBoundingClientRect(); px=Math.max(16,Math.min(cw-16,(cx-r.left)*(cw/r.width))); py=Math.max(16,Math.min(ch-16,(cy-r.top)*(ch/r.height))); };
    cv.onmousemove=(e)=>setP(e.clientX,e.clientY); cv.ontouchmove=(e)=>{ e.preventDefault(); setP(e.touches[0].clientX,e.touches[0].clientY); };
    setStatus('🟣 Arraste seu núcleo desviando das esferas!');
    const tick=()=>{
      frame++; if(frame%15===0&&!dead) setScore(scoreAtual+10);
      if(frame%180===0) balls.push({x:20,y:20,vx:3.6,vy:3.6});
      ctx.fillStyle='#02080d'; ctx.fillRect(0,0,cw,ch);
      balls.forEach(b=>{
        b.x+=b.vx; b.y+=b.vy; if(b.x<12||b.x>cw-12) b.vx*=-1; if(b.y<12||b.y>ch-12) b.vy*=-1;
        ctx.fillStyle='#f43f5e'; ctx.beginPath(); ctx.arc(b.x,b.y,12,0,Math.PI*2); ctx.fill();
        if(Math.hypot(px-b.x,py-b.y)<24){ dead=true; beep(150,0.25,'sawtooth'); setStatus('💥 Atingido! Sobreviveu: '+scoreAtual+' pts!'); }
      });
      ctx.fillStyle='#48f5c7'; ctx.beginPath(); ctx.arc(px,py,14,0,Math.PI*2); ctx.fill();
      if(!dead) loopId=requestAnimationFrame(tick);
    };
    loopId=requestAnimationFrame(tick); return;
  }

  if (SLUG === 'mathrush2v2') {
    let tempo=30, sc=0, ans=0;
    const nova=()=>{
      const a=Math.floor(Math.random()*16)+3, b=Math.floor(Math.random()*14)+2, op=Math.random()<0.5?'+':'×';
      ans = op==='+' ? a+b : a*b;
      const ops=[ans,ans+2,ans-1,ans+4].sort(()=>Math.random()-0.5);
      st.innerHTML='<div style="text-align:center;"><div style="color:#48f5c7;font-weight:800;">⏱️ '+tempo+'s restantes</div><h2 style="font-size:38px;margin:14px 0;">'+a+' '+op+' '+b+' = ?</h2><div class="controls">'+ops.map(o=>'<button class="gbtn primary" onclick="window._mr('+o+')">'+o+'</button>').join('')+'</div></div>';
    };
    window._mr=(v)=>{ if(tempo<=0) return; if(v===ans){ sc+=100; beep(740,0.07); } else { sc=Math.max(0,sc-30); beep(180,0.12,'sawtooth'); } setScore(sc); nova(); };
    setStatus('⚡ Resolva o máximo de contas em 30s!'); nova();
    loopId=setInterval(()=>{ tempo--; if(tempo<=0){ clearInterval(loopId); setStatus('🏆 Fim do Math Rush! Pontuação: '+sc+' pts!'); } }, 1000);
    return;
  }

  if (SLUG === 'wordchain') {
    const usadas=new Set(['GALAXIA']); let ultima='VIPERION';
    const renderW=()=>{
      const l=ultima[ultima.length-1];
      st.innerHTML='<div style="text-align:center;"><div style="color:#94a3b8;font-size:14px;">Palavra atual:</div><h2 style="color:#48f5c7;font-size:32px;margin:8px 0;">'+ultima+'</h2><div style="margin-bottom:10px;">Digite uma palavra começando com <b style="color:#facc15;font-size:22px;">'+l+'</b></div><input class="ginp" id="wcInp" placeholder="Sua palavra..." /><div class="controls"><button class="gbtn primary" onclick="window._wc()">Enviar</button></div></div>';
    };
    window._wc=()=>{
      const v=(document.getElementById('wcInp').value||'').toUpperCase().replace(/[^A-Z]/g,'');
      const l=ultima[ultima.length-1];
      if(v.length<3||v[0]!==l||usadas.has(v)){ beep(180,0.12,'sawtooth'); setStatus('❌ Precisa começar com "'+l+'", ter 3+ letras e não repetir!'); return; }
      usadas.add(v); ultima=v; setScore(scoreAtual+50, (usadas.size-1)+' PALAVRAS'); beep(700,0.08); setStatus('✅ Boa! Próxima letra: '+v[v.length-1]); renderW();
    };
    setStatus('🔗 Forme a maior corrente de palavras!'); renderW(); return;
  }

  // ==================== PALAVRAS, QUIZ, DIGITAÇÃO, PPT, MATEMÁTICA & BLACKJACK ====================
  if (SLUG === 'termo') {
    const words=['COBRA','SONHO','FESTA','NOITE','PRAIA','MAGIA','CHUVA','MUNDO','ASTRO','PODER','JOGOS','TEMPO'];
    const sec = words[Math.floor(Math.random()*words.length)];
    let tries=[];
    st.innerHTML='<div id="tGrid" style="display:grid;gap:6px;margin-bottom:10px;"></div><input class="ginp" id="tInp" maxlength="5" placeholder="Digite 5 letras..." /><div class="controls"><button class="gbtn primary" onclick="window._tGo()">Enviar</button></div>';
    const draw=()=>{
      document.getElementById('tGrid').innerHTML = tries.map(w=>'<div style="display:flex;gap:6px;justify-content:center;">'+[...w].map((ch,i)=>{
        const bg = ch===sec[i]?'#10b981':(sec.includes(ch)?'#eab308':'#1e293b');
        return '<div style="width:46px;height:46px;border-radius:10px;background:'+bg+';display:flex;align-items:center;justify-content:center;font-weight:900;font-size:22px;">'+ch+'</div>';
      }).join('')+'</div>').join('');
    };
    window._tGo=()=>{
      const v=(document.getElementById('tInp').value||'').toUpperCase().replace(/[^A-Z]/g,'');
      if(v.length!==5) return;
      tries.push(v); document.getElementById('tInp').value=''; beep(520,0.08); draw();
      if(v===sec){ setScore(600-tries.length*80); setStatus('🏆 ACERTOU A PALAVRA: '+sec+'!'); }
      else if(tries.length>=6) setStatus('💀 Era: '+sec+'!');
    };
    setStatus('🟩 Descubra a palavra secreta de 5 letras!'); return;
  }

  if (SLUG === 'forca' || SLUG === 'anagramaweb') {
    const lista=[['ASTRONAUTA','Viaja pelo espaço'],['INTERGALACTIC','Ilha das estrelas'],['GUITARRA','Instrumento musical'],['DIAMANTE','Minério raro'],['CONSTELACAO','Estrelas no céu'],['CHOCOLATE','Doce favorito']];
    const [pal,dica]=lista[Math.floor(Math.random()*lista.length)];
    const emb=[...pal].sort(()=>Math.random()-0.5).join(' ');
    st.innerHTML='<div style="text-align:center;"><div style="font-size:14px;color:#48f5c7;font-weight:800;margin-bottom:8px;">💡 DICA: '+dica+'</div><div style="font-size:28px;letter-spacing:4px;font-weight:900;margin-bottom:14px;">'+(SLUG==='anagramaweb'?emb:pal.replace(/./g,'_ '))+'</div><input class="ginp" id="wInp" placeholder="Digite a palavra completa..." /><div class="controls"><button class="gbtn primary" onclick="window._wChk()">Verificar</button></div></div>';
    window._wChk=()=>{
      const v=(document.getElementById('wInp').value||'').toUpperCase().trim();
      if(v===pal){ beep(740,0.16); setScore(scoreAtual+200); setStatus('🏆 PERFEITO!! Era '+pal+'!'); }
      else { beep(200,0.14,'sawtooth'); setStatus('❌ Ainda não — olhe bem a dica: '+dica); }
    };
    setStatus('🔤 Desvende a palavra secreta!'); return;
  }

  if (SLUG === 'digitacao') {
    const frases=['a musica sempre encontra o caminho certo para o coracao','viperbot arcade tem trinta e seis jogos em tempo real','sob a mesma constelacao nenhum segredo fica escondido'];
    const fr=frases[Math.floor(Math.random()*frases.length)]; let t0=0;
    st.innerHTML='<div style="text-align:center;max-width:440px;"><p style="font-size:17px;font-weight:800;color:#48f5c7;background:#081f2e;padding:12px;border-radius:14px;">'+fr+'</p><input class="ginp" id="dgInp" placeholder="Comece a digitar..." oninput="window._dg()" /></div>';
    window._dg=()=>{
      const v=document.getElementById('dgInp').value;
      if(!t0) t0=performance.now();
      if(v.trim().toLowerCase()===fr){
        const seg=(performance.now()-t0)/1000; const ppm=Math.round((fr.split(' ').length/seg)*60);
        beep(740,0.18); setScore(ppm, ppm+' PPM'); setStatus('🏆 Concluído em '+seg.toFixed(1)+'s ('+ppm+' palavras/min)!');
      }
    };
    setStatus('⌨️ Digite a frase o mais rápido que conseguir!'); return;
  }

  if (SLUG === 'pptarena') {
    const ops=[['🪨','Pedra'],['📄','Papel'],['✂️','Tesoura'],['🦎','Lagarto'],['🖖','Spock']];
    st.innerHTML='<div class="controls">'+ops.map(([ic,nm])=>'<button class="gbtn primary" onclick="window._ppt(\\''+nm+'\\')">'+ic+' '+nm+'</button>').join('')+'</div>';
    const wins={Pedra:['Tesoura','Lagarto'],Papel:['Pedra','Spock'],Tesoura:['Papel','Lagarto'],Lagarto:['Spock','Papel'],Spock:['Tesoura','Pedra']};
    window._ppt=(esc)=>{
      const bot=ops[Math.floor(Math.random()*ops.length)][1];
      if(esc===bot) setStatus('🤝 Empate! Ambos escolheram '+esc);
      else if(wins[esc].includes(bot)){ setScore(scoreAtual+100); beep(720,0.12); setStatus('🏆 '+esc+' vence '+bot+'! Você ganhou!'); }
      else { beep(200,0.14,'sawtooth'); setStatus('💥 '+bot+' vence '+esc+'!'); }
    };
    setStatus('✂️ Escolha sua jogada!'); return;
  }

  if (SLUG === 'quizarena' || SLUG === 'matduelo') {
    const qs = SLUG==='matduelo'
      ? Array.from({length:12},()=>{ const a=Math.floor(Math.random()*25)+4, b=Math.floor(Math.random()*18)+3, r=a+b; return {p:'Quanto é '+a+' + '+b+'?', ops:[r,r+2,r-1,r+5].sort(()=>Math.random()-0.5), c:r}; })
      : [
          {p:'Qual planeta é o Planeta Vermelho?', ops:['Vênus','Marte','Júpiter','Saturno'], c:'Marte'},
          {p:'Qual é o maior planeta do Sistema Solar?', ops:['Terra','Saturno','Júpiter','Netuno'], c:'Júpiter'},
          {p:'Capital do Japão?', ops:['Seul','Tóquio','Quioto','Osaka'], c:'Tóquio'},
          {p:'Maior oceano da Terra?', ops:['Atlântico','Pacífico','Índico','Ártico'], c:'Pacífico'},
          {p:'Bloco indestrutível no Minecraft?', ops:['Obsidiana','Bedrock','Diamante','Ferro'], c:'Bedrock'}
        ];
    let qi=0;
    const renderQ=()=>{
      const q=qs[qi%qs.length];
      st.innerHTML='<div style="text-align:center;width:100%;max-width:420px;"><h3 style="margin-top:0;color:#48f5c7;">'+q.p+'</h3><div class="controls" style="flex-direction:column;">'+q.ops.map(o=>'<button class="gbtn" onclick="window._qa('+JSON.stringify(o).replace(/"/g,'&quot;')+')">'+o+'</button>').join('')+'</div></div>';
    };
    window._qa=(v)=>{
      const q=qs[qi%qs.length];
      if(v===q.c){ beep(740,0.1); setScore(scoreAtual+100); setStatus('✅ ACERTOU! +100 pts'); }
      else { beep(200,0.15,'sawtooth'); setStatus('❌ Resposta certa: '+q.c); }
      qi++; setTimeout(renderQ, 650);
    };
    renderQ(); return;
  }

  // BLACKJACK 21 VIP
  if (SLUG === 'blackjack') {
    const drawCard=()=>Math.min(11, Math.floor(Math.random()*10)+2);
    let me=[drawCard(),drawCard()], dl=[drawCard(),drawCard()], over=false;
    const sum=(a)=>a.reduce((x,y)=>x+y,0);
    const renderBJ=()=>{
      st.innerHTML='<div style="text-align:center;"><h3>Banca: '+(over?dl.join(' + ')+' ('+sum(dl)+')':dl[0]+' + ?')+'</h3><h2 style="color:#48f5c7;">Suas Cartas: '+me.join(' + ')+' = '+sum(me)+'</h2><div class="controls"><button class="gbtn primary" onclick="window._bjHit()">🃏 Pedir Carta</button><button class="gbtn" onclick="window._bjStop()">✋ Parar</button></div></div>';
    };
    window._bjHit=()=>{ if(over) return; me.push(drawCard()); beep(520,0.06); if(sum(me)>21){ over=true; setStatus('💥 Estourou 21! Banca venceu.'); } renderBJ(); };
    window._bjStop=()=>{
      if(over) return; over=true; while(sum(dl)<17) dl.push(drawCard());
      const sm=sum(me), sd=sum(dl);
      if(sd>21||sm>sd){ setScore(scoreAtual+200); beep(740,0.15); setStatus('🏆 VOCÊ VENCEU A BANCA ('+sm+' vs '+sd+')!'); }
      else if(sm===sd) setStatus('🤝 Empate ('+sm+')!');
      else { beep(180,0.18,'sawtooth'); setStatus('💥 Banca venceu ('+sd+' vs '+sm+')!'); }
      renderBJ();
    };
    setStatus('🂡 Chegue perto de 21 sem estourar!'); renderBJ(); return;
  }
}

iniciarJogo();
</script>
</body>
</html>`;
}

module.exports = { renderJogoWebAppHtml };
