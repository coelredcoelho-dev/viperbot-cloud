const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');
const axios = require('axios');
const config = require('./config.json');
const { buscarWiki, buscarImagemAkumatizado } = require('../utils/wiki');
const { gerarWallpaperFallback } = require('../utils/graphics');
const { loadDB } = require('../utils/db');
const { botState } = require('../utils/botState');
const { criarSalaJogo, getSalaJogo, aplicarAcaoSala, renderMenuWebAppHtml, renderArcadeHubHtml } = require('../utils/webAppPortalV36');
const { renderJogoWebAppHtml } = require('../utils/webAppGamesHtmlV36');
const { GAMES_CATALOG_V36 } = require('../utils/webAppGamesListV36');
const { descreverComando } = require('../utils/descriptions');
const { backupCompletoNuvem, restaurarSnapshotNuvem, exportarBackupCompletoJson, importarBackupCompletoJson } = require('../utils/cloudStorage');
const {
  comandoExiste,
  criarStickerRapido,
  converterMidiaRapido,
  buscarYouTubeRapido,
  baixarMidiaRapido,
  buscarImagemWebReal
} = require('../utils/mediaEngine');


// CACHE EM MEMÓRIA COM TTL (Deixa /api/clima, /api/wiki, /api/lyrics, /api/search/youtube e /api/traduzir instantâneos!)
const apiCache = new Map();
function getCache(key) {
  const hit = apiCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.exp) { apiCache.delete(key); return null; }
  return hit.val;
}
function setCache(key, val, ttlMs = 10 * 60 * 1000) {
  if (apiCache.size > 400) apiCache.delete(apiCache.keys().next().value);
  apiCache.set(key, { val, exp: Date.now() + ttlMs });
}

function enviarJson(res, status, obj) {
  const body = JSON.stringify(obj, null, 2);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*'
  });
  res.end(body);
}

function lerBodyBuffer(req, limiteBytes = 30 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', chunk => {
      total += chunk.length;
      if (total > limiteBytes) {
        reject(new Error('Arquivo maior que 30MB.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function validarKey(urlObj, req) {
  const key = urlObj.searchParams.get('apikey') || req.headers['x-api-key'];
  if (!config.apiKey) return true;
  return key === config.apiKey;
}

function lerJsonBody(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', c => { raw += c.toString(); if (raw.length > 25 * 1024 * 1024) req.destroy(); });
    req.on('end', () => {
      try { resolve(JSON.parse(raw || '{}')); } catch { resolve({}); }
    });
    req.on('error', () => resolve({}));
  });
}

function htmlPainel() {
  const temYtdlp = comandoExiste('yt-dlp');
  const temFfmpeg = comandoExiste('ffmpeg');
  const temRsvg = comandoExiste('rsvg-convert');
  const precisaSenha = Boolean(process.env.PAINEL_SENHA);

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>ViperBot 24h · Painel na Nuvem</title>
<style>
  * { box-sizing: border-box; }
  body { background: radial-gradient(circle at top, #122638 0%, #09111a 70%); color:#e6f1ff; font-family:system-ui,-apple-system,sans-serif; padding:20px; max-width:760px; margin:auto; min-height:100vh; }
  h1 { color:#4de1c1; margin:0 0 6px; font-size:26px; }
  .sub { color:#90b4ce; margin:0 0 16px; font-size:14px; }
  .tags { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:14px; }
  .tag { display:inline-block; padding:6px 12px; border-radius:999px; background:#142433; border:1px solid #2b4c65; font-size:13px; }
  .ok { border-color:#22c55e; color:#86efac; }
  .warn { border-color:#f59e0b; color:#fde68a; }
  .card { background:rgba(17,29,42,0.92); border:1px solid #22384d; border-radius:16px; padding:18px; margin:14px 0; box-shadow:0 8px 24px rgba(0,0,0,0.3); }
  .card h3 { margin:0 0 10px; color:#7dd3fc; font-size:17px; }
  input { width:100%; padding:12px 14px; border-radius:10px; border:1px solid #2b4c65; background:#0b1520; color:#fff; font-size:15px; margin:6px 0 10px; }
  button { background:linear-gradient(135deg,#14b8a6,#0ea5e9); color:#04131c; font-weight:700; border:none; border-radius:10px; padding:12px 18px; font-size:15px; cursor:pointer; width:100%; }
  button.sec { background:#1e293b; color:#e2e8f0; border:1px solid #334155; margin-top:8px; }
  button:disabled { opacity:0.6; cursor:not-allowed; }
  .codebox { font-size:32px; letter-spacing:4px; font-weight:800; text-align:center; padding:16px; border-radius:12px; background:#07131e; border:2px dashed #4de1c1; color:#ffd166; margin:12px 0; }
  .muted { color:#94a3b8; font-size:13px; line-height:1.5; }
  code { color:#ffd166; background:#091018; padding:2px 6px; border-radius:6px; font-size:13px; }
</style>
</head>
<body>
  <h1>🐍 ViperSun v65.1 · IA Generativa Real (AQ./Gemini/Groq) & Tema Nativo Fix</h1>
  <p class="sub">Painel de status, memória permanente no Supabase e pareamento do WhatsApp</p>

  <div class="tags">
    <div id="tagBot" class="tag warn">Bot: Carregando...</div>
    <div id="tagCloud" class="tag">Nuvem: ...</div>
    <div class="tag">FFmpeg: ${temFfmpeg ? 'OK ✓' : '—'}</div>
    <div class="tag">yt-dlp: ${temYtdlp ? 'OK ✓' : '—'}</div>
    <div class="tag">Cards SVG: ${temRsvg ? 'OK ✓' : '—'}</div>
  </div>

  ${precisaSenha ? `<div class="card" id="cardSenhaAdmin">
    <h3>🔐 Senha de Administração (PAINEL_SENHA)</h3>
    <p class="muted">Digite sua senha do painel uma vez aqui para liberar todos os botões abaixo (parear, reconectar, limpar chaves e resetar sessão).</p>
    <input id="inpSenha" type="password" placeholder="Digite sua PAINEL_SENHA aqui" oninput="salvarSenhaLocal()" />
  </div>` : ''}

  <div class="card" style="border-color:#48f5c7;">
    <h3>🌐 Portais Interativos WebApp (Viperion)</h3>
    <p class="muted">Abra o Menu Interativo Web com busca e envio direto pro WhatsApp ou a Arena de 50 Jogos em Tempo Real (1v1 / 2v2 / Solo):</p>
    <a href="/app/menu" style="display:block;text-decoration:none;"><button type="button">🐍 Abrir Menu Interativo WebApp (/app/menu)</button></a>
    <a href="/app/jogos" style="display:block;text-decoration:none;"><button type="button" class="sec" style="border-color:#38bdf8;color:#7dd3fc;">🎮 Abrir Arcade de 50 Jogos Live (/app/jogos)</button></a>
  </div>

  <div class="card" id="cardParear">
    <h3>📱 Conectar WhatsApp (Código de Pareamento)</h3>
    <p class="muted">Quando o bot ainda não estiver conectado, digite o número do WhatsApp com <b>DDI + DDD</b> (só números, ex: <code>5521999999999</code>) para gerar o código de 8 dígitos aqui mesmo.</p>
    <input id="inpNumero" placeholder="5521999999999" inputmode="numeric" />
    <button id="btnParear" onclick="pedirCodigo()">Gerar Código de Pareamento</button>
    <div id="boxCodigo" style="display:none;">
      <div class="codebox" id="txtCodigo">----</div>
      <p class="muted">No WhatsApp: <b>Aparelhos conectados &gt; Conectar aparelho &gt; Conectar com número de telefone</b> e digite este código.</p>
    </div>
    <p id="msgParear" class="muted"></p>
  </div>

  <div class="card">
    <h3>☁️ Memória Permanente &amp; Controle Admin</h3>
    <p class="muted" id="txtInfo">Verificando servidor...</p>
    <button class="sec" onclick="fazerBackup()">☁️ Salvar Backup Completo (Bancos + Mídias + Snapshot)</button>
    <button class="sec" onclick="baixarBackupArquivo()" style="border-color:#22c55e;color:#86efac;">💾 Baixar Backup Completo (.json) no Celular</button>
    <button class="sec" onclick="document.getElementById('inpArquivoBkp').click()" style="border-color:#a78bfa;color:#ddd6fe;">📂 Restaurar Backup (.json) do Celular</button>
    <input id="inpArquivoBkp" type="file" accept=".json,application/json" style="display:none;" onchange="subirBackupArquivo(event)" />
    <button class="sec" onclick="restaurarSnapshotOntem()" style="border-color:#14b8a6;color:#5eead4;">🕰️ Restaurar Snapshot Automático de Ontem</button>
    <button class="sec" onclick="reconectarSocket()" style="border-color:#38bdf8;color:#7dd3fc;">⚡ Reconectar Socket (Sem Apagar Chaves)</button>
    <button class="sec" onclick="limparBadMac()" style="border-color:#f59e0b;color:#fde68a;">🧹 Limpar Chaves BadMAC (Grupos + Privado)</button>
    <button class="sec" onclick="resetarSessao()" style="border-color:#ef4444;color:#fca5a5;">🔄 Resetar Sessão do WhatsApp (Novo Código · Mantém Bancos)</button>
    <p id="msgBackup" class="muted"></p>
  </div>

  <div class="card">
    <h3>🛡️ Escudo Anti-Ban &amp; Anti-Spam (Proteção da Conta)</h3>
    <p class="muted" id="txtAntiBan">Carregando proteção anti-spam...</p>
    <button class="sec" onclick="mudarAntiBan('extremo')" style="border-color:#22c55e;color:#86efac;">🛡️ Ativar Modo EXTREMO (Ideal Pós-Restrição · 10 msgs/min)</button>
    <button class="sec" onclick="mudarAntiBan('seguro')" style="border-color:#38bdf8;color:#7dd3fc;">✅ Ativar Modo SEGURO (Padrão · 18 msgs/min)</button>
    <button class="sec" onclick="pausarGlobal(60)" style="border-color:#f59e0b;color:#fde68a;">⏸️ Pausar Todos os Envios (60 min · Resfriamento)</button>
    <button class="sec" onclick="pausarGlobal(0)" style="border-color:#a78bfa;color:#ddd6fe;">▶️ Retomar Envios do Bot Agora</button>
    <p id="msgAntiBan" class="muted"></p>
  </div>

  <div class="card" style="border-color:#c084fc;">
    <h3>🧠 Motor de IA Real (Kwamis &amp; !gpt 100% IA)</h3>
    <p class="muted">Para garantir que <b>TODOS os 20 Kwamis</b> e o <b>!gpt</b> respondam com IA real em 0,5s sem nunca cair em fala pronta, cole aqui uma chave <b>100% grátis</b> do <b>Vertex AI Express</b> (<code>AQ....</code>), <b>Google Gemini</b> (<code>AIza...</code>) ou <b>Groq</b> (<code>gsk_...</code>) — ela fica salva pra sempre no Supabase!</p>
    <input id="inpChaveIA" type="password" placeholder="Cole sua chave AQ.... / AIza... / gsk_... aqui" />
    <button onclick="salvarChaveIAPainel()" style="background:linear-gradient(135deg,#a855f7,#38bdf8);color:#fff;">💾 Salvar Chave IA no Supabase</button>
    <button class="sec" onclick="testarIAPainel()" style="border-color:#48f5c7;color:#48f5c7;">⚡ Testar Motor de IA Agora</button>
    <p id="msgIA" class="muted"></p>
  </div>

  <div class="card">
    <h3>⏰ Monitor 24h (UptimeRobot)</h3>
    <p class="muted">Use o link <code>${'https://SEU-LINK-AQUI/health'}</code> no UptimeRobot a cada 5 minutos para manter o plano gratuito sempre acordado.</p>
  </div>

<script>
function salvarSenhaLocal() {
  const el = document.getElementById('inpSenha');
  if (el) try { sessionStorage.setItem('viper_painel_senha', el.value); } catch {}
}
(function carregarSenhaLocal() {
  const el = document.getElementById('inpSenha');
  if (el) try { el.value = sessionStorage.getItem('viper_painel_senha') || ''; } catch {}
})();

async function mudarAntiBan(modo) {
  const msg = document.getElementById('msgAntiBan');
  const senha = (document.getElementById('inpSenha') || {}).value || '';
  msg.textContent = 'Aplicando modo ' + modo + '...';
  try {
    const r = await fetch('/cloud/antiban', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senha, modo })
    });
    const d = await r.json();
    msg.textContent = d.ok ? ('Pronto! Modo ' + modo.toUpperCase() + ' ativado!') : ('Aviso: ' + (d.erro || 'Falha'));
    atualizar();
  } catch (e) { msg.textContent = 'Erro: ' + e.message; }
}

async function pausarGlobal(mins) {
  const msg = document.getElementById('msgAntiBan');
  const senha = (document.getElementById('inpSenha') || {}).value || '';
  msg.textContent = mins > 0 ? ('Pausando envios por ' + mins + ' min...') : 'Retomando envios...';
  try {
    const r = await fetch('/cloud/pausar-global', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senha, minutos: mins })
    });
    const d = await r.json();
    msg.textContent = d.ok ? d.mensagem : ('Aviso: ' + (d.erro || 'Falha'));
    atualizar();
  } catch (e) { msg.textContent = 'Erro: ' + e.message; }
}

async function salvarChaveIAPainel() {
  const msg = document.getElementById('msgIA');
  const chave = (document.getElementById('inpChaveIA') || {}).value || '';
  const senha = (document.getElementById('inpSenha') || {}).value || '';
  if (!chave.trim()) { msg.textContent = 'Cole sua chave AQ.... / AIza... / gsk_... primeiro!'; return; }
  msg.textContent = 'Salvando chave IA no Supabase e testando...';
  try {
    const r = await fetch('/cloud/set-ia-key', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senha, chave: chave.trim() })
    });
    const d = await r.json();
    msg.textContent = d.ok ? ('✅ ' + d.mensagem) : ('⚠️ ' + (d.erro || 'Falha'));
  } catch (e) { msg.textContent = 'Erro: ' + e.message; }
}

async function testarIAPainel() {
  const msg = document.getElementById('msgIA');
  msg.textContent = 'Testando provedores de IA em paralelo...';
  try {
    const r = await fetch('/cloud/testar-ia');
    const d = await r.json();
    msg.textContent = d.ok
      ? ('✅ IA ONLINE (' + d.provedor + ' · ' + d.ms + 'ms): "' + d.amostra + '"')
      : ('⚠️ ' + (d.erro || 'IA externa inativa') + ' (' + d.tipoChave + ')');
  } catch (e) { msg.textContent = 'Erro: ' + e.message; }
}

async function reconectarSocket() {
  const msg = document.getElementById('msgBackup');
  const senhaEl = document.getElementById('inpSenha');
  const senha = senhaEl ? senhaEl.value : '';
  msg.textContent = 'Reiniciando conexão do WhatsApp sem apagar chaves...';
  try {
    const r = await fetch('/cloud/reconectar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senha })
    });
    const d = await r.json();
    msg.textContent = d.ok ? ('Pronto! ' + d.mensagem) : ('Aviso: ' + (d.erro || 'Falha'));
    setTimeout(atualizar, 2500);
  } catch (e) { msg.textContent = 'Erro: ' + e.message; }
}

async function atualizar() {
  try {
    const r = await fetch('/cloud/status');
    const d = await r.json();
    const tagBot = document.getElementById('tagBot');
    tagBot.textContent = d.conectado ? '🟢 WhatsApp Conectado' : ('🟡 Status: ' + d.status);
    tagBot.className = 'tag ' + (d.conectado ? 'ok' : 'warn');

    const tagCloud = document.getElementById('tagCloud');
    tagCloud.textContent = d.cloudAtiva ? '☁️ ' + d.cloudStatus : '📱 ' + d.cloudStatus;
    tagCloud.className = 'tag ' + (d.cloudAtiva ? 'ok' : 'warn');

    const cardP = document.getElementById('cardParear');
    if (d.conectado) {
      cardP.style.display = 'none';
    } else {
      cardP.style.display = 'block';
      if (d.codigoPareamento) {
        document.getElementById('boxCodigo').style.display = 'block';
        document.getElementById('txtCodigo').textContent = d.codigoPareamento;
      }
    }

    const min = Math.floor((d.uptimeSegundos || 0) / 60);
    document.getElementById('txtInfo').innerHTML =
      '<b>Tempo ligado:</b> ' + min + ' min' +
      (d.numeroConectado ? '<br><b>Número ativo:</b> +' + d.numeroConectado : '') +
      '<br><b>Registros na nuvem:</b> ' + (d.cloudTotalRegistros || 0) +
      '<br><b>Último backup:</b> ' + (d.cloudUltimoBackup ? new Date(d.cloudUltimoBackup).toLocaleString('pt-BR') : 'Aguardando alteração') +
      '<br><b>Mensagens recebidas:</b> ' + (d.totalMensagensRecebidas || 0) + ' &nbsp;|&nbsp; <b>Comandos:</b> ' + (d.totalComandosExecutados || 0) +
      '<br><b>Última msg recebida:</b> ' + (d.ultimaMensagemEm ? new Date(d.ultimaMensagemEm).toLocaleString('pt-BR') : 'Nenhuma ainda') +
      (d.errosDecrypt ? '<br><span style="color:#fde68a;"><b>⚠️ Erros decrypt (CIPHERTEXT):</b> ' + d.errosDecrypt + '</span>' : '');
    if (d.antiBan) {
      const ab = d.antiBan;
      document.getElementById('txtAntiBan').innerHTML =
        '<b>Modo:</b> ' + ab.modo.toUpperCase() + ' &nbsp;|&nbsp; <b>Risco:</b> ' + ab.risco +
        '<br><b>Ritmo atual:</b> ' + ab.msgsMin + ' / ' + ab.limiteMin + ' msgs por minuto (Fila: ' + ab.filaAtual + ')' +
        '<br><b>Comandos bloqueados por flood:</b> ' + (ab.totalCmdsBloqueados || 0) +
        (ab.pausado ? '<br><span style="color:#fde68a;"><b>⏸️ PAUSADO por mais ' + ab.pausadoMinRestantes + ' min</b></span>' : '');
    }
  } catch (e) {}
}

async function pedirCodigo() {
  const btn = document.getElementById('btnParear');
  const msg = document.getElementById('msgParear');
  const numero = document.getElementById('inpNumero').value.replace(/\\D/g, '');
  const senhaEl = document.getElementById('inpSenha');
  const senha = senhaEl ? senhaEl.value : '';
  if (numero.length < 10) { msg.textContent = 'Digite um número válido com DDI + DDD (ex: 5521999999999).'; return; }
  btn.disabled = true;
  msg.textContent = 'Gerando código junto ao WhatsApp...';
  try {
    const r = await fetch('/cloud/parear', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ numero, senha })
    });
    const d = await r.json();
    if (!d.ok) {
      msg.textContent = 'Aviso: ' + (d.erro || 'Não foi possível gerar agora.');
    } else {
      document.getElementById('boxCodigo').style.display = 'block';
      document.getElementById('txtCodigo').textContent = d.codigo;
      msg.textContent = 'Código gerado! Digite rápido no WhatsApp.';
    }
  } catch (e) {
    msg.textContent = 'Erro de rede: ' + e.message;
  } finally {
    btn.disabled = false;
  }
}

function baixarBackupArquivo() {
  const senhaEl = document.getElementById('inpSenha');
  const senha = senhaEl ? senhaEl.value : '';
  window.location.href = '/cloud/export-json?senha=' + encodeURIComponent(senha);
}

async function subirBackupArquivo(ev) {
  const file = ev.target?.files?.[0];
  if (!file) return;
  const msg = document.getElementById('msgBackup');
  const senhaEl = document.getElementById('inpSenha');
  const senha = senhaEl ? senhaEl.value : '';
  if (!confirm('Restaurar este arquivo de backup (.json) na nuvem?')) return;
  msg.textContent = 'Restaurando bancos e mídias do arquivo...';
  try {
    const txt = await file.text();
    const dados = JSON.parse(txt);
    const r = await fetch('/cloud/import-json', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senha, dados })
    });
    const d = await r.json();
    msg.textContent = d.ok ? ('Restaurado! ' + d.bancos + ' banco(s) e ' + d.midias + ' mídia(s) salvos na nuvem!') : ('Aviso: ' + (d.erro || 'Falha'));
    atualizar();
  } catch (e) { msg.textContent = 'Erro ao ler arquivo: ' + e.message; }
}

async function restaurarSnapshotOntem() {
  if (!confirm('Restaurar o snapshot automático de ontem salvo no Supabase?')) return;
  const msg = document.getElementById('msgBackup');
  const senhaEl = document.getElementById('inpSenha');
  const senha = senhaEl ? senhaEl.value : '';
  msg.textContent = 'Recuperando snapshot diário no Supabase...';
  try {
    const r = await fetch('/cloud/restaurar-snapshot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senha })
    });
    const d = await r.json();
    msg.textContent = d.ok ? ('Snapshot (' + d.dia + ') restaurado! ' + d.bancos + ' banco(s) recuperados!') : ('Aviso: ' + (d.erro || 'Nenhum snapshot encontrado'));
    atualizar();
  } catch (e) { msg.textContent = 'Erro: ' + e.message; }
}

async function fazerBackup() {
  const msg = document.getElementById('msgBackup');
  msg.textContent = 'Salvando bancos e chaves no Supabase...';
  try {
    const r = await fetch('/cloud/backup', { method: 'POST' });
    const d = await r.json();
    msg.textContent = d.ok ? ('Backup salvo! ' + d.bancos + ' banco(s) e ' + d.sessao + ' arquivo(s) de sessão.') : ('Aviso: ' + (d.motivo || d.erro));
    atualizar();
  } catch (e) { msg.textContent = 'Erro: ' + e.message; }
}

async function limparBadMac() {
  const msg = document.getElementById('msgBackup');
  const senhaEl = document.getElementById('inpSenha');
  const senha = senhaEl ? senhaEl.value : '';
  msg.textContent = 'Limpando chaves Signal corrompidas (bancos preservados)...';
  try {
    const r = await fetch('/cloud/limpar-badmac', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senha })
    });
    const d = await r.json();
    msg.textContent = d.ok ? ('Pronto! ' + d.mensagem) : ('Aviso: ' + (d.erro || 'Falha'));
    setTimeout(atualizar, 2500);
  } catch (e) { msg.textContent = 'Erro: ' + e.message; }
}

async function resetarSessao() {
  if (!confirm('Limpar apenas a sessão antiga do WhatsApp (erro 401/Connection Closed) para gerar um código novo? Seus bancos de dados (ranking, perfis, Miraculous) NÃO serão apagados!')) return;
  const msg = document.getElementById('msgBackup');
  const senhaEl = document.getElementById('inpSenha');
  const senha = senhaEl ? senhaEl.value : '';
  msg.textContent = 'Limpando sessão antiga na nuvem e reiniciando socket...';
  try {
    const r = await fetch('/cloud/reset-sessao', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ senha })
    });
    const d = await r.json();
    msg.textContent = d.ok ? ('Pronto! ' + d.mensagem) : ('Aviso: ' + (d.erro || 'Falha'));
    setTimeout(atualizar, 3000);
  } catch (e) { msg.textContent = 'Erro: ' + e.message; }
}

atualizar();
setInterval(atualizar, 5000);
</script>
</body>
</html>`;
}

async function handleRequest(req, res) {
  const urlObj = new URL(req.url, `http://${req.headers.host || '127.0.0.1'}`);
  const rota = urlObj.pathname;

  // ==================== ROTAS WEBAPP v36 (MENU INTERATIVO + 36 JOGOS REAL-TIME + SALAS LIVE!) ====================
  if (/^\/assets\/(luka_christmas\.jpg|luka_christmas_logo\.jpg|luka_gallery\/luka_[1-7]\.jpg|kwamis_faces\/[a-z]+\.jpg|menu_luka\.mp4|menu_luka_poster\.jpg|menu_luka_logo\.jpg|menu_2\.gif|menu_intergalactic\.jpg|menu\.gif)$/.test(rota)) {
    const abs = path.join(__dirname, '..', rota.replace(/^\//, ''));
    if (fs.existsSync(abs)) {
      const stat = fs.statSync(abs);
      const mime = rota.endsWith('.mp4') ? 'video/mp4' : (rota.endsWith('.gif') ? 'image/gif' : 'image/jpeg');
      const range = req.headers.range;
      if (range && rota.endsWith('.mp4')) {
        const parts = range.replace(/bytes=/, '').split('-');
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
        res.writeHead(206, {
          'Content-Range': `bytes ${start}-${end}/${stat.size}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': (end - start) + 1,
          'Content-Type': mime,
          'Cache-Control': 'public, max-age=86400'
        });
        return fs.createReadStream(abs, { start, end }).pipe(res);
      }
      res.writeHead(200, {
        'Content-Type': mime,
        'Content-Length': stat.size,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=86400'
      });
      return fs.createReadStream(abs).pipe(res);
    }
    res.writeHead(404); return res.end('Not found');
  }

  if (rota === '/app/menu' && req.method === 'GET') {
    const tema = urlObj.searchParams.get('tema') || 'natal';
    const pref = urlObj.searchParams.get('pref') || '!';
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store, no-cache, must-revalidate' });
    return res.end(renderMenuWebAppHtml({ tema, prefixo: pref, botNumero: botState.numeroConectado || '' }));
  }

  if (rota === '/app/jogos' && req.method === 'GET') {
    const tema = urlObj.searchParams.get('tema') || 'natal';
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store, no-cache, must-revalidate' });
    return res.end(renderArcadeHubHtml({ tema }));
  }

  if (rota.startsWith('/app/jogo/') && req.method === 'GET') {
    const slug = rota.slice('/app/jogo/'.length).replace(/[^a-z0-9_-]/gi, '').toLowerCase();
    const tema = urlObj.searchParams.get('tema') || 'natal';
    const roomId = urlObj.searchParams.get('room') || '';
    const player = urlObj.searchParams.get('player') || '';
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store, no-cache, must-revalidate' });
    return res.end(renderJogoWebAppHtml({ slug, tema, roomId, player }));
  }

  if (rota === '/api/menu-data' && req.method === 'GET') {
    let catsRaw = [];
    try { catsRaw = require('../modules/menus').CATEGORIAS || []; } catch {}
    const unicosGlobal = new Set();
    const categorias = catsRaw.map(c => {
      const un = [...new Set(c.lista || [])];
      un.forEach(x => unicosGlobal.add(x));
      return {
        cmd: c.cmd,
        nome: c.nome,
        sub: c.sub || '',
        cmds: un.map(x => ({ cmd: x, desc: descreverComando(x) }))
      };
    });
    return enviarJson(res, 200, { ok: true, totalUnicos: unicosGlobal.size, categorias, jogos: GAMES_CATALOG_V36 });
  }

  // ==================== API REST FUNCIONAL v43 (IA, BUSCA WEB, TIKTOK, KWAMIS & COMANDOS!) ====================
  // ==================== API PRÓPRIA VIPER-IA v49 (100% LOCAL · 20 KWAMIS · ZERO DEPENDÊNCIA EXTERNA!) ====================
  if (rota === '/api/viper-ia/status' && req.method === 'GET') {
    const { KWAMI_PROFILES } = require('../utils/viperAI');
    return enviarJson(res, 200, {
      ok: true,
      engine: 'ViperAI v53 (IA Própria Criada do Zero · 27 Kwamis)',
      online: true,
      kwamisDisponiveis: Object.keys(KWAMI_PROFILES),
      totalKwamis: Object.keys(KWAMI_PROFILES).length,
      uptimeSegundos: Math.floor(process.uptime())
    });
  }

  if (rota === '/api/viper-ia/kwami' && (req.method === 'GET' || req.method === 'POST')) {
    const body = req.method === 'POST' ? await lerJsonBody(req) : {};
    const kwamiId = String(urlObj.searchParams.get('kwami') || body?.kwami || 'sass').toLowerCase().trim();
    const mensagem = String(urlObj.searchParams.get('msg') || urlObj.searchParams.get('q') || body?.msg || 'Oi, tudo bem?').trim();
    const nome = String(urlObj.searchParams.get('nome') || body?.nome || 'Portador').trim();
    try {
      const { gerarDialogoKwamiProprio } = require('../utils/viperAI');
      const { avaliarTomMensagem } = require('../utils/kwamiAI');
      const tomLocal = avaliarTomMensagem(mensagem, kwamiId);
      const r = await gerarDialogoKwamiProprio({ kwamiId, userId: `api_${nome}`, pushName: nome, mensagemUsuario: mensagem, tomLocal });
      return enviarJson(res, 200, { ok: true, kwami: kwamiId, ...r });
    } catch (e) {
      return enviarJson(res, 500, { ok: false, erro: e.message });
    }
  }

  if (rota === '/api/viper-ia/chat' && (req.method === 'GET' || req.method === 'POST')) {
    const body = req.method === 'POST' ? await lerJsonBody(req) : {};
    const q = String(urlObj.searchParams.get('q') || urlObj.searchParams.get('msg') || body?.q || body?.msg || '').trim();
    if (!q) return enviarJson(res, 400, { ok: false, erro: 'Informe ?q=sua_pergunta' });
    try {
      const { gerarRespostaViperIAPropria } = require('../utils/viperAI');
      const resposta = await gerarRespostaViperIAPropria('ViperAI', q);
      return enviarJson(res, 200, { ok: true, motor: 'ViperBrain v49 (IA Própria)', pergunta: q, resposta });
    } catch (e) {
      return enviarJson(res, 500, { ok: false, erro: e.message });
    }
  }

  if (rota === '/api/comandos' && req.method === 'GET') {
    const q = (urlObj.searchParams.get('q') || '').toLowerCase().trim();
    let catsRaw = [];
    try { catsRaw = require('../modules/menus').CATEGORIAS || []; } catch {}
    const set = new Map();
    for (const c of catsRaw) {
      for (const x of (c.lista || [])) {
        if (!set.has(x)) set.set(x, { cmd: x, categoria: c.nome, desc: descreverComando(x) });
      }
    }
    let lista = [...set.values()];
    if (q) lista = lista.filter(i => i.cmd.includes(q) || i.desc.toLowerCase().includes(q));
    return enviarJson(res, 200, { ok: true, total: lista.length, comandos: lista.slice(0, 150) });
  }

  if (rota === '/api/ia' && (req.method === 'GET' || req.method === 'POST')) {
    const body = req.method === 'POST' ? await lerJsonBody(req) : {};
    const q = String(urlObj.searchParams.get('q') || urlObj.searchParams.get('prompt') || body?.q || body?.prompt || '').trim();
    if (!q) return enviarJson(res, 400, { ok: false, erro: 'Informe ?q=sua_pergunta' });
    try {
      const { gerarRespostaIAGeral } = require('../utils/kwamiAI');
      const resposta = await gerarRespostaIAGeral(q);
      return enviarJson(res, 200, { ok: Boolean(resposta), pergunta: q, resposta: resposta || 'Tente novamente em instantes ou configure sua chave gratuita com !setia.' });
    } catch (e) {
      return enviarJson(res, 500, { ok: false, erro: e.message });
    }
  }

  if (rota === '/api/kwami/falar' && (req.method === 'GET' || req.method === 'POST')) {
    const body = req.method === 'POST' ? await lerJsonBody(req) : {};
    const kwId = String(urlObj.searchParams.get('kwami') || body?.kwami || 'sass').toLowerCase().trim();
    const msgTxt = String(urlObj.searchParams.get('msg') || urlObj.searchParams.get('q') || body?.msg || 'Oi, tudo bem?').trim();
    const autor = String(urlObj.searchParams.get('nome') || body?.nome || 'Portador').trim();
    try {
      const { gerarDialogoKwamiIA } = require('../utils/kwamiAI');
      const resKw = await gerarDialogoKwamiIA(kwId, `api_${autor}`, autor, msgTxt);
      return enviarJson(res, 200, { ok: true, kwami: kwId, ...resKw });
    } catch (e) {
      return enviarJson(res, 500, { ok: false, erro: e.message });
    }
  }

  if (rota === '/api/pinterest' && req.method === 'GET') {
    const q = (urlObj.searchParams.get('q') || '').trim();
    if (!q) return enviarJson(res, 400, { ok: false, erro: 'Informe ?q=termo' });
    try {
      const { buscarPinterestSearch } = require('../utils/mediaEngine');
      const hits = await buscarPinterestSearch(q, 4);
      return enviarJson(res, 200, { ok: true, query: q, total: hits.length, imagens: hits.map(h => ({ url: h.url, fonte: h.fonte })) });
    } catch (e) {
      return enviarJson(res, 500, { ok: false, erro: e.message });
    }
  }

  if (rota === '/api/search' && req.method === 'GET') {
    const q = (urlObj.searchParams.get('q') || '').trim();
    if (!q) return enviarJson(res, 400, { ok: false, erro: 'Informe ?q=termo' });
    try {
      const { pesquisarPersonagemWeb } = require('../utils/voiceAIV38');
      const r = await pesquisarPersonagemWeb(q);
      return enviarJson(res, 200, { ok: true, query: q, ...r });
    } catch (e) {
      return enviarJson(res, 500, { ok: false, erro: e.message });
    }
  }

  if (rota === '/api/tiktok' && req.method === 'GET') {
    const q = (urlObj.searchParams.get('q') || '').trim();
    if (!q) return enviarJson(res, 400, { ok: false, erro: 'Informe ?q=termo' });
    try {
      const { data } = await axios.get('https://www.tikwm.com/api/feed/search', {
        params: { keywords: q, count: 6, cursor: 0, web: 1, hd: 1 },
        headers: { 'User-Agent': 'Mozilla/5.0' }, timeout: 9000
      });
      const vids = (data?.data?.videos || []).map(v => ({
        titulo: v.title || q,
        criador: v.author?.unique_id ? `@${v.author.unique_id}` : '@tiktok',
        curtidas: v.digg_count || 0,
        views: v.play_count || 0,
        videoUrl: v.play ? (v.play.startsWith('http') ? v.play : `https://www.tikwm.com${v.play}`) : ''
      }));
      return enviarJson(res, 200, { ok: true, query: q, total: vids.length, videos: vids });
    } catch (e) {
      return enviarJson(res, 500, { ok: false, erro: e.message });
    }
  }

  if (rota === '/api/kwami/personalidades' && req.method === 'GET') {
    const { PERSONALIDADES_KWAMI } = require('../utils/kwamiAI');
    return enviarJson(res, 200, { ok: true, total: Object.keys(PERSONALIDADES_KWAMI).length, personalidades: PERSONALIDADES_KWAMI });
  }

  if (rota === '/api/rooms/create' && req.method === 'POST') {
    const body = await lerJsonBody(req);
    const sala = criarSalaJogo({ slug: body.slug || 'velha', modo: body.modo || '1v1', criador: body.criador || 'Jogador' });
    return enviarJson(res, 200, { ok: true, sala });
  }

  if (rota.startsWith('/api/rooms/') && rota.endsWith('/state') && req.method === 'GET') {
    const id = rota.split('/')[3];
    const sala = getSalaJogo(id);
    if (!sala) return enviarJson(res, 404, { ok: false, erro: 'Sala não encontrada' });
    return enviarJson(res, 200, { ok: true, sala });
  }

  if (rota.startsWith('/api/rooms/') && rota.endsWith('/action') && req.method === 'POST') {
    const id = rota.split('/')[3];
    const body = await lerJsonBody(req);
    const sala = aplicarAcaoSala(id, body);
    if (!sala) return enviarJson(res, 404, { ok: false, erro: 'Sala não encontrada' });
    return enviarJson(res, 200, { ok: true, sala });
  }

  if ((rota === '/health' || rota === '/ping') && (req.method === 'GET' || req.method === 'HEAD')) {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    if (req.method === 'HEAD') return res.end();
    return res.end(JSON.stringify({
      ok: true,
      bot: 'ViperSun v65.2 Cloud',
      conectado: botState.conectado,
      status: botState.status,
      cloudAtiva: botState.cloudAtiva,
      rssMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
      uptimeSegundos: Math.floor(process.uptime())
    }));
  }

  // Rota segura para o Guardião Externo (GitHub Actions): só reconecta se REALMENTE estiver desconectado há >3min (cooldown 8min)!
  if (rota === '/cloud/auto-curar' && (req.method === 'POST' || req.method === 'GET')) {
    const agora = Date.now();
    const ultCuraExt = Number(botState._ultimaAutoCuraExtTs || 0);
    if (botState.conectado) {
      return enviarJson(res, 200, { ok: true, acao: 'nenhuma', motivo: 'WhatsApp já está conectado.' });
    }
    if (botState.status === 'aguardando_numero') {
      return enviarJson(res, 200, { ok: true, acao: 'nenhuma', motivo: 'Aguardando pareamento manual no painel.' });
    }
    if (process.uptime() < 180 || (agora - ultCuraExt < 8 * 60 * 1000)) {
      return enviarJson(res, 200, { ok: true, acao: 'cooldown', motivo: 'Aguardando janela segura de reconexão.' });
    }
    botState._ultimaAutoCuraExtTs = agora;
    if (typeof botState.reconectarFn === 'function') {
      botState.reconectarFn().catch(() => {});
      return enviarJson(res, 200, { ok: true, acao: 'reconectando', motivo: 'Reconexão limpa acionada pelo Guardião 24h!' });
    }
    return enviarJson(res, 503, { ok: false, erro: 'reconectarFn indisponível.' });
  }

  if (rota === '/cloud/status' && req.method === 'GET') {
    return enviarJson(res, 200, {
      ok: true,
      status: botState.status,
      conectado: botState.conectado,
      numeroConectado: botState.numeroConectado,
      codigoPareamento: botState.codigoPareamento,
      cloudAtiva: botState.cloudAtiva,
      cloudStatus: botState.cloudStatus,
      cloudUltimoBackup: botState.cloudUltimoBackup,
      cloudTotalRegistros: botState.cloudTotalRegistros,
      ultimaMensagemEm: botState.ultimaMensagemEm,
      totalMensagensRecebidas: botState.totalMensagensRecebidas,
      totalComandosExecutados: botState.totalComandosExecutados,
      errosDecrypt: botState.errosDecrypt,
      antiBan: typeof botState.getAntiBanResumoFn === 'function' ? botState.getAntiBanResumoFn() : null,
      uptimeSegundos: Math.floor(process.uptime())
    });
  }

  if (rota === '/cloud/parear' && req.method === 'POST') {
    const body = await lerJsonBody(req);
    if (process.env.PAINEL_SENHA && body.senha !== process.env.PAINEL_SENHA) {
      return enviarJson(res, 403, { ok: false, erro: 'Senha do painel incorreta.' });
    }
    if (botState.conectado) {
      return enviarJson(res, 400, { ok: false, erro: 'O bot já está conectado ao WhatsApp!' });
    }
    if (typeof botState.solicitarPareamentoFn !== 'function') {
      return enviarJson(res, 503, { ok: false, erro: 'Bot ainda inicializando. Aguarde 5 segundos e tente novamente.' });
    }
    try {
      const codigo = await botState.solicitarPareamentoFn(body.numero);
      return enviarJson(res, 200, { ok: true, codigo });
    } catch (e) {
      return enviarJson(res, 500, { ok: false, erro: e.message || 'Erro ao gerar código.' });
    }
  }

  if (rota === '/cloud/export-json' && req.method === 'GET') {
    const senha = urlObj.searchParams.get('senha') || '';
    if (process.env.PAINEL_SENHA && senha !== process.env.PAINEL_SENHA) {
      return enviarJson(res, 403, { ok: false, erro: 'Digite sua PAINEL_SENHA no campo acima primeiro.' });
    }
    const snap = exportarBackupCompletoJson();
    const jsonStr = JSON.stringify(snap);
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="viperbot-backup-${new Date().toISOString().slice(0,10)}.json"`
    });
    return res.end(jsonStr);
  }

  if (rota === '/cloud/import-json' && req.method === 'POST') {
    const body = await lerJsonBody(req);
    if (process.env.PAINEL_SENHA && body.senha !== process.env.PAINEL_SENHA) {
      return enviarJson(res, 403, { ok: false, erro: 'Digite sua PAINEL_SENHA no campo acima primeiro.' });
    }
    const rImp = await importarBackupCompletoJson(body.dados);
    return enviarJson(res, rImp.ok ? 200 : 400, rImp);
  }

  if (rota === '/cloud/restaurar-snapshot' && req.method === 'POST') {
    const body = await lerJsonBody(req);
    if (process.env.PAINEL_SENHA && body.senha !== process.env.PAINEL_SENHA) {
      return enviarJson(res, 403, { ok: false, erro: 'Digite sua PAINEL_SENHA no campo acima primeiro.' });
    }
    const rSnap = await restaurarSnapshotNuvem(body.dia || '');
    return enviarJson(res, rSnap.ok ? 200 : 400, rSnap);
  }

  if (rota === '/cloud/backup' && req.method === 'POST') {
    const resBkp = await backupCompletoNuvem();
    return enviarJson(res, 200, resBkp);
  }

  if (rota === '/cloud/antiban' && req.method === 'POST') {
    const body = await lerJsonBody(req);
    if (process.env.PAINEL_SENHA && body.senha !== process.env.PAINEL_SENHA) {
      return enviarJson(res, 403, { ok: false, erro: 'Digite sua PAINEL_SENHA no campo acima primeiro.' });
    }
    if (typeof botState.setModoAntiBanFn === 'function') botState.setModoAntiBanFn(body.modo || 'seguro');
    return enviarJson(res, 200, { ok: true, modo: body.modo || 'seguro' });
  }

  if (rota === '/cloud/pausar-global' && req.method === 'POST') {
    const body = await lerJsonBody(req);
    if (process.env.PAINEL_SENHA && body.senha !== process.env.PAINEL_SENHA) {
      return enviarJson(res, 403, { ok: false, erro: 'Digite sua PAINEL_SENHA no campo acima primeiro.' });
    }
    const mins = Math.max(0, Math.min(1440, parseInt(body.minutos, 10) || 0));
    if (typeof botState.setPausaGlobalFn === 'function') botState.setPausaGlobalFn(mins);
    return enviarJson(res, 200, { ok: true, mensagem: mins > 0 ? `Bot pausado por ${mins} min para resfriamento!` : 'Envios retomados com segurança!' });
  }

  if (rota === '/cloud/testar-ia' && req.method === 'GET') {
    try {
      const { diagnosticarMotorIA } = require('../utils/kwamiAI');
      const d = await diagnosticarMotorIA();
      return enviarJson(res, 200, d);
    } catch (e) {
      return enviarJson(res, 500, { ok: false, erro: e.message });
    }
  }

  if (rota === '/cloud/set-ia-key' && req.method === 'POST') {
    const body = await lerJsonBody(req);
    if (process.env.PAINEL_SENHA && body.senha !== process.env.PAINEL_SENHA) {
      return enviarJson(res, 403, { ok: false, erro: 'Digite sua PAINEL_SENHA no campo acima primeiro.' });
    }
    const chave = String(body.chave || '').trim();
    if (chave.length < 12) return enviarJson(res, 400, { ok: false, erro: 'Chave inválida! Cole uma chave AQ...., AIza..., gsk_..., csk-... ou sk-or-...' });
    try {
      const { salvarChaveIA, diagnosticarMotorIA } = require('../utils/kwamiAI');
      const cfg = salvarChaveIA(chave);
      const teste = await diagnosticarMotorIA();
      return enviarJson(res, 200, {
        ok: true,
        mensagem: `Chave salva no Supabase (${cfg.iaModel})! Teste: ${teste.ok ? `ONLINE em ${teste.ms}ms (${teste.provedor}) — "${teste.amostra}"` : `Erro: ${teste.erro || 'verifique a chave'}`}`
      });
    } catch (e) {
      return enviarJson(res, 500, { ok: false, erro: e.message });
    }
  }

  if (rota === '/cloud/reconectar' && req.method === 'POST') {
    const body = await lerJsonBody(req);
    if (process.env.PAINEL_SENHA && body.senha !== process.env.PAINEL_SENHA) {
      return enviarJson(res, 403, { ok: false, erro: 'Senha do painel incorreta. Digite sua PAINEL_SENHA no campo acima.' });
    }
    if (typeof botState.reconectarFn !== 'function') {
      return enviarJson(res, 503, { ok: false, erro: 'Bot ainda inicializando. Aguarde 5s.' });
    }
    try {
      await botState.reconectarFn();
      return enviarJson(res, 200, { ok: true, mensagem: 'WebSocket reiniciado com sucesso!' });
    } catch (e) {
      return enviarJson(res, 500, { ok: false, erro: e.message || 'Erro ao reconectar.' });
    }
  }

  if (rota === '/cloud/reset-sessao' && req.method === 'POST') {
    const body = await lerJsonBody(req);
    if (process.env.PAINEL_SENHA && body.senha !== process.env.PAINEL_SENHA) {
      return enviarJson(res, 403, { ok: false, erro: 'Digite a senha do painel (PAINEL_SENHA) no campo acima primeiro.' });
    }
    if (typeof botState.resetarSessaoFn !== 'function') {
      return enviarJson(res, 503, { ok: false, erro: 'Função ainda carregando. Aguarde 5s.' });
    }
    try {
      await botState.resetarSessaoFn();
      return enviarJson(res, 200, { ok: true, mensagem: 'Sessão antiga apagada (bancos preservados!). Aguarde 5 segundos e clique em Gerar Código de Pareamento.' });
    } catch (e) {
      return enviarJson(res, 500, { ok: false, erro: e.message || 'Erro ao resetar sessão.' });
    }
  }

  if (rota === '/cloud/limpar-badmac' && req.method === 'POST') {
    const body = await lerJsonBody(req);
    if (process.env.PAINEL_SENHA && body.senha !== process.env.PAINEL_SENHA) {
      return enviarJson(res, 403, { ok: false, erro: 'Digite a senha do painel (PAINEL_SENHA) no campo acima primeiro.' });
    }
    if (typeof botState.limparBadMacFn !== 'function') {
      return enviarJson(res, 503, { ok: false, erro: 'Função ainda carregando. Aguarde 5s.' });
    }
    try {
      const n = await botState.limparBadMacFn();
      return enviarJson(res, 200, { ok: true, mensagem: `${n} chave(s) Signal corrompida(s) limpa(s)! Bot reconectando...` });
    } catch (e) {
      return enviarJson(res, 500, { ok: false, erro: e.message || 'Erro ao limpar BadMAC.' });
    }
  }

  if (rota === '/' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store, no-cache, must-revalidate' });
    return res.end(htmlPainel());
  }

  if (rota.startsWith('/api/') && !validarKey(urlObj, req)) {
    return enviarJson(res, 401, { ok: false, erro: 'API Key inválida.' });
  }

  try {
    if (rota === '/api/status') {
      return enviarJson(res, 200, {
        ok: true, nome: config.nome, dono: config.dono,
        uptimeSegundos: Math.floor(process.uptime()),
        ferramentas: {
          ytDlp: comandoExiste('yt-dlp'),
          ffmpeg: comandoExiste('ffmpeg'),
          rsvgConvert: comandoExiste('rsvg-convert')
        }
      });
    }

    if (rota === '/api/clima') {
      const cidade = (urlObj.searchParams.get('cidade') || 'Rio de Janeiro').trim();
      const ck = 'clima:' + cidade.toLowerCase();
      const cached = getCache(ck); if (cached) return enviarJson(res, 200, cached);
      const { data: geo } = await axios.get(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cidade)}&count=1&language=pt&format=json`, { timeout: 8000 });
      const lugar = geo?.results?.[0];
      if (!lugar) return enviarJson(res, 404, { ok: false, erro: 'Cidade não encontrada.' });
      const { data: w } = await axios.get(`https://api.open-meteo.com/v1/forecast?latitude=${lugar.latitude}&longitude=${lugar.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,weather_code&timezone=auto`, { timeout: 8000 });
      const cur = w.current || {};
      const codigos = { 0:'Céu limpo',1:'Predominantemente limpo',2:'Parcialmente nublado',3:'Nublado',45:'Neblina',51:'Garoa leve',61:'Chuva fraca',63:'Chuva moderada',65:'Chuva forte',71:'Neve leve',80:'Pancadas de chuva',95:'Tempestade' };
      const respClima = {
        ok: true,
        cidade: `${lugar.name}${lugar.admin1 ? ', ' + lugar.admin1 : ''} - ${lugar.country || ''}`,
        temperatura: cur.temperature_2m, sensacao: cur.apparent_temperature,
        umidade: cur.relative_humidity_2m, ventoKmh: cur.wind_speed_10m,
        condicao: codigos[cur.weather_code] || 'Tempo variável'
      };
      setCache(ck, respClima, 10 * 60 * 1000);
      return enviarJson(res, 200, respClima);
    }

    if (rota === '/api/traduzir') {
      const texto = (urlObj.searchParams.get('texto') || '').trim();
      const para = (urlObj.searchParams.get('para') || 'pt').trim().toLowerCase();
      if (!texto) return enviarJson(res, 400, { ok: false, erro: 'Informe ?texto=...' });
      const { data } = await axios.get(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(para)}&dt=t&q=${encodeURIComponent(texto)}`, { timeout: 8000 });
      const traduzido = Array.isArray(data?.[0]) ? data[0].map(p => p[0]).join('') : texto;
      return enviarJson(res, 200, { ok: true, origem: data?.[2] || 'auto', destino: para, original: texto, traduzido });
    }

    if (rota === '/api/wiki') {
      const q = (urlObj.searchParams.get('q') || '').trim();
      const ck = 'wiki:' + q.toLowerCase();
      const cached = getCache(ck); if (cached) return enviarJson(res, 200, cached);
      const info = await buscarWiki(q);
      if (!info) return enviarJson(res, 404, { ok: false, erro: 'Termo não encontrado.' });
      const out = { ok: true, ...info };
      setCache(ck, out, 30 * 60 * 1000);
      return enviarJson(res, 200, out);
    }

    if (rota === '/api/lyrics') {
      const q = (urlObj.searchParams.get('q') || '').trim();
      const { data } = await axios.get(`https://lrclib.net/api/search?q=${encodeURIComponent(q)}`, { headers: { 'User-Agent': 'ViperAPI/6.0' }, timeout: 9000 });
      const hit = Array.isArray(data) ? data.find(x => x.plainLyrics) || data[0] : null;
      if (!hit) return enviarJson(res, 404, { ok: false, erro: 'Letra não encontrada.' });
      return enviarJson(res, 200, { ok: true, musica: hit.trackName, artista: hit.artistName, letra: hit.plainLyrics || 'Instrumental.' });
    }

    if (rota === '/api/search/youtube') {
      const q = (urlObj.searchParams.get('q') || '').trim();
      const ck = 'yt:' + q.toLowerCase();
      const cached = getCache(ck); if (cached) return enviarJson(res, 200, cached);
      const resultados = await buscarYouTubeRapido(q, 5);
      const out = { ok: true, query: q, resultados };
      setCache(ck, out, 10 * 60 * 1000);
      return enviarJson(res, 200, out);
    }

    if (rota === '/api/download') {
      const alvo = (urlObj.searchParams.get('url') || urlObj.searchParams.get('q') || '').trim();
      const tipo = (urlObj.searchParams.get('tipo') || 'mp4').toLowerCase();
      const dl = await baixarMidiaRapido(alvo, tipo);
      res.writeHead(200, { 'Content-Type': dl.mimetype, 'Content-Length': dl.buffer.length });
      return res.end(dl.buffer);
    }

    if (rota === '/api/gif') {
      const q = (urlObj.searchParams.get('q') || 'winter').trim();
      const tenorKey = process.env.TENOR_API_KEY || 'LIVDSRZULELA';
      const { data } = await axios.get(`https://g.tenor.com/v1/search?q=${encodeURIComponent(q)}&key=${tenorKey}&limit=10&media_filter=minimal`, { timeout: 8000 });
      const results = (data?.results || []).map(r => ({ mp4: r.media?.[0]?.mp4?.url || null, gif: r.media?.[0]?.gif?.url || null })).filter(x => x.mp4 || x.gif);
      return enviarJson(res, 200, { ok: true, query: q, resultados: results });
    }

    if (rota === '/api/wallpaper') {
      const q = (urlObj.searchParams.get('q') || 'winter paris').trim();
      try {
        const hit = await buscarImagemWebReal(q);
        if (hit?.buffer) {
          res.writeHead(200, { 'Content-Type': hit.mimetype || 'image/jpeg', 'Content-Length': hit.buffer.length });
          return res.end(hit.buffer);
        }
      } catch {}
      if (/luka|ladybug|miraculous|viperion|cat noir|chat noir|chrysalis|chrysmion|kagami|juleka|adrien|marinette/i.test(q)) {
        try {
          const buf = await buscarImagemAkumatizado(q, q);
          if (buf && buf.length > 2000) {
            res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': buf.length });
            return res.end(buf);
          }
        } catch {}
      }
      try {
        const { data: wh } = await axios.get(`https://wallhaven.cc/api/v1/search?q=${encodeURIComponent(q)}&purity=100&sorting=relevance&page=1`, {
          headers: { 'User-Agent': 'ViperBot/19.0' }, timeout: 8500
        });
        const list = (wh?.data || []).filter(x => x.path || x.thumbs?.large);
        if (list.length) {
          const pick = list[Math.floor(Math.random() * Math.min(list.length, 10))];
          const imgRes = await axios.get(pick.path || pick.thumbs.large, { responseType: 'arraybuffer', timeout: 10000 });
          const buf = Buffer.from(imgRes.data);
          if (buf.length > 3000) {
            res.writeHead(200, { 'Content-Type': imgRes.headers['content-type'] || 'image/jpeg', 'Content-Length': buf.length });
            return res.end(buf);
          }
        }
      } catch {}
      try {
        const { data } = await axios.get(`https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(q)}&gsrlimit=8&prop=imageinfo&iiprop=url|mime&iiurlwidth=1080&format=json`, { headers: { 'User-Agent': 'ViperAPI/19.0' }, timeout: 8000 });
        const imgs = Object.values(data?.query?.pages || {}).map(p => p.imageinfo?.[0]).filter(i => i && /^image\/(jpeg|png|webp)/.test(i.mime || ''));
        if (imgs.length) {
          const esc = imgs[Math.floor(Math.random() * imgs.length)];
          const imgRes = await axios.get(esc.thumburl || esc.url, { responseType: 'arraybuffer', timeout: 9000 });
          const buf = Buffer.from(imgRes.data);
          if (buf.length > 3000) {
            res.writeHead(200, { 'Content-Type': esc.mime || 'image/jpeg', 'Content-Length': buf.length });
            return res.end(buf);
          }
        }
      } catch {}
      const fb = gerarWallpaperFallback(q);
      if (fb) {
        res.writeHead(200, { 'Content-Type': 'image/png', 'Content-Length': fb.length });
        return res.end(fb);
      }
      return enviarJson(res, 404, { ok: false, erro: 'Wallpaper não encontrado.' });
    }

    if (req.method === 'POST' && rota.startsWith('/api/media/')) {
      const acao = rota.replace('/api/media/', '');
      const extIn = (urlObj.searchParams.get('ext') || 'jpg').replace(/[^a-z0-9]/gi, '');
      const body = await lerBodyBuffer(req);
      let out;
      if (acao === 'sticker') {
        out = await criarStickerRapido(body, { ext: extIn, animado: urlObj.searchParams.get('animado') === '1' });
        res.writeHead(200, { 'Content-Type': 'image/webp', 'Content-Length': out.length });
        return res.end(out);
      }
      out = await converterMidiaRapido(body, acao, extIn);
      const mime = acao === 'toimg' ? 'image/png' : acao === 'tomp3' ? 'audio/mpeg' : 'video/mp4';
      res.writeHead(200, { 'Content-Type': mime, 'Content-Length': out.length });
      return res.end(out);
    }

    if (rota === '/api/bot/ranking') {
      const db = loadDB('level_ativo', {});
      const top = Object.values(db).sort((a, b) => b.msgs - a.msgs || b.level - a.level).slice(0, 20);
      return enviarJson(res, 200, { ok: true, totalUsuarios: Object.keys(db).length, ranking: top });
    }

    return enviarJson(res, 404, { ok: false, erro: `Rota '${rota}' não encontrada.` });
  } catch (err) {
    return enviarJson(res, 500, { ok: false, erro: err.message || 'Erro interno.' });
  }
}

let servidorAtivo = null;
function iniciarApi(porta = process.env.PORT || config.port || 3030) {
  if (servidorAtivo) return servidorAtivo;
  servidorAtivo = http.createServer((req, res) => {
    handleRequest(req, res).catch(e => enviarJson(res, 500, { ok: false, erro: e.message }));
  });
  servidorAtivo.on('error', err => {
    if (err.code === 'EADDRINUSE') console.log(`◈ ViperAPI já está ativa na porta ${porta}.`);
    else console.error('✕ Erro na ViperAPI:', err.message);
  });
    // SELF-KEEPALIVE v64: ping leve em /health a cada 10min no Render para nunca hibernar!
  const hfHost = (process.env.SPACE_HOST || '').trim();
  const selfUrl = (process.env.RENDER_EXTERNAL_URL || process.env.PUBLIC_URL || (hfHost ? `https://${hfHost}` : '')).trim().replace(/\/$/, '');
  if (selfUrl && /^https?:\/\//i.test(selfUrl)) {
    setInterval(() => {
      axios.get(`${selfUrl}/health`, { timeout: 8000 }).catch(() => {});
    }, 10 * 60 * 1000);
  }
  servidorAtivo.listen(porta, '0.0.0.0', () => {
    console.log(`✦ ViperAPI Turbo online em: http://127.0.0.1:${porta}`);
  });
  return servidorAtivo;
}

if (require.main === module) iniciarApi();
module.exports = { iniciarApi };
