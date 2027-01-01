const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const axios = require('axios');
const { botState } = require('./botState');

const SUPABASE_URL = (process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
const SUPABASE_KEY = (process.env.SUPABASE_KEY || '').trim();
const TABLE = (process.env.SUPABASE_TABLE || 'viper_store').replace(/[^a-z0-9_]/gi, '');

const ROOT_DIR = path.join(__dirname, '..');
const DB_DIR = path.join(ROOT_DIR, 'database');
const AUTH_DIR = path.join(ROOT_DIR, 'auth_info');

// Pastas de mídias de usuários que agora vão para o backup permanente no Supabase!
const MEDIA_BACKUP_DIRS = [
  'assets/perfis_custom',
  'assets/redes_perfis',
  'assets/pets',
  'assets/familias_fotos',
  'assets/kwamis_custom',
  'assets/kwamis_reacoes',
  'assets/grupos_custom',
  'assets/chars_ai'
];
const MAX_MEDIA_BYTES = 950 * 1024; // Até 480KB por arquivo (avatares, banners, áudios curtos)

const urlValida = /^https?:\/\/[^\s]+\.[^\s]+/i.test(SUPABASE_URL);
if (SUPABASE_URL && !urlValida) {
  console.error('⚠️ [CLOUD CONFIG ERRO] SUPABASE_URL inválida (deve começar com https://...supabase.co — você provavelmente colou a SUPABASE_KEY no campo SUPABASE_URL!). Modo local ativado até corrigir no Render.');
}
const cloudEnabled = Boolean(urlValida && SUPABASE_KEY);
botState.cloudAtiva = cloudEnabled;
botState.cloudStatus = cloudEnabled ? 'Supabase Conectado (Permanente)' : 'Local (Disco do Dispositivo)';

const pendingTimers = new Map();
const authHashes = new Map();
const mediaHashes = new Map();
const lastKnownDbSizes = new Map(); // Anti-wipe: guarda quantidade de registros conhecidos por banco!
let syncAuthEmAndamento = false;
let syncMediaEmAndamento = false;
let cloudWriteProtected = false; // Trava anti-sobrescrita se falhar restauração no boot!

function getHeaders(extra = {}) {
  return {
    apikey: SUPABASE_KEY,
    Authorization: `Bearer ${SUPABASE_KEY}`,
    'Content-Type': 'application/json',
    ...extra
  };
}

function endpoint() {
  return `${SUPABASE_URL}/rest/v1/${TABLE}`;
}

function hashStr(s) {
  return crypto.createHash('md5').update(s).digest('hex');
}

function contarEntradasObj(val) {
  if (!val || typeof val !== 'object') return 0;
  return Array.isArray(val) ? val.length : Object.keys(val).length;
}

async function upsertChave(key, valueObj) {
  if (!cloudEnabled) return false;
  if (cloudWriteProtected && key.startsWith('db:')) {
    console.log(`🛡️ [ANTI-WIPE] Escrita bloqueada em '${key}' pois a restauração inicial falhou.`);
    return false;
  }
  try {
    await axios.post(
      endpoint(),
      [{ key, value: valueObj, updated_at: new Date().toISOString() }],
      {
        headers: getHeaders({ Prefer: 'resolution=merge-duplicates,return=minimal' }),
        timeout: 15000
      }
    );
    botState.cloudUltimoBackup = new Date().toISOString();
    return true;
  } catch (err) {
    const detalhe = err.response?.data?.message || err.message;
    console.error(`⚠️ [CLOUD] Erro ao salvar '${key}':`, detalhe);
    return false;
  }
}

async function upsertLote(rows) {
  if (!cloudEnabled || !rows.length) return false;
  try {
    for (let i = 0; i < rows.length; i += 20) {
      const slice = rows.slice(i, i + 20);
      await axios.post(endpoint(), slice, {
        headers: getHeaders({ Prefer: 'resolution=merge-duplicates,return=minimal' }),
        timeout: 25000
      });
    }
    botState.cloudUltimoBackup = new Date().toISOString();
    return true;
  } catch (err) {
    const detalhe = err.response?.data?.message || err.message;
    console.error('⚠️ [CLOUD] Erro no backup em lote:', detalhe);
    return false;
  }
}

async function deletarChave(key) {
  if (!cloudEnabled) return false;
  try {
    await axios.delete(endpoint(), {
      params: { key: `eq.${key}` },
      headers: getHeaders(),
      timeout: 12000
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * RESTAURAÇÃO BLINDADA v25 (até 5 tentativas + restaura DBs, Sessão WhatsApp E Mídias de Perfis/Pets/Kwamis!)
 */
async function restaurarNuvemSeAtivo() {
  if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });
  if (!fs.existsSync(AUTH_DIR)) fs.mkdirSync(AUTH_DIR, { recursive: true });
  for (const rel of MEDIA_BACKUP_DIRS) {
    const full = path.join(ROOT_DIR, rel);
    if (!fs.existsSync(full)) fs.mkdirSync(full, { recursive: true });
  }

  if (!cloudEnabled) {
    console.log('◈ [STORAGE] Modo Local ativo (SUPABASE_URL não configurado).');
    return { restoredDb: 0, restoredAuth: 0, restoredMedia: 0 };
  }

  console.log('☁️ [CLOUD v25] Restaurando bancos, mídias (avatares/banners/áudios) e sessão do Supabase...');
  let restoredDb = 0;
  let restoredAuth = 0;
  let restoredMedia = 0;

  for (let tentativa = 1; tentativa <= 5; tentativa++) {
    restoredDb = 0;
    restoredAuth = 0;
    restoredMedia = 0;
    let offset = 0;
    const pageSize = 300;
    try {
      while (true) {
        const res = await axios.get(endpoint(), {
          params: { select: 'key,value', order: 'key.asc' },
          headers: getHeaders({ Range: `${offset}-${offset + pageSize - 1}` }),
          timeout: 25000
        });

        const rows = Array.isArray(res.data) ? res.data : [];
        if (!rows.length) break;

        for (const row of rows) {
          if (!row?.key) continue;
          if (row.key.startsWith('db:')) {
            const nome = row.key.slice(3).replace(/[^a-z0-9_\-.]/gi, '');
            if (!nome) continue;
            const file = path.join(DB_DIR, `${nome}.json`);
            const val = row.value ?? {};
            fs.writeFileSync(file, JSON.stringify(val, null, 2), 'utf8');
            lastKnownDbSizes.set(nome, contarEntradasObj(val));
            restoredDb += 1;
          } else if (row.key.startsWith('auth:')) {
            const fname = row.key.slice(5).replace(/[/\\]/g, '');
            if (!fname) continue;
            const file = path.join(AUTH_DIR, fname);
            const rawStr = typeof row.value === 'string'
              ? row.value
              : (row.value?.raw ?? JSON.stringify(row.value));
            fs.writeFileSync(file, rawStr, 'utf8');
            authHashes.set(fname, hashStr(rawStr));
            restoredAuth += 1;
          } else if (row.key.startsWith('media:')) {
            const relPath = row.key.slice(6).replace(/\.\./g, '').replace(/^\/+/, '');
            if (!relPath || !MEDIA_BACKUP_DIRS.some(d => relPath.startsWith(d + '/'))) continue;
            const b64 = row.value?.b64;
            if (typeof b64 === 'string' && b64.length > 10) {
              const dest = path.join(ROOT_DIR, relPath);
              const dirP = path.dirname(dest);
              if (!fs.existsSync(dirP)) fs.mkdirSync(dirP, { recursive: true });
              const buf = Buffer.from(b64, 'base64');
              fs.writeFileSync(dest, buf);
              mediaHashes.set(relPath, hashStr(b64));
              restoredMedia += 1;
            }
          }
        }

        if (rows.length < pageSize) break;
        offset += pageSize;
      }

      cloudWriteProtected = false;
      botState.cloudTotalRegistros = restoredDb + restoredAuth + restoredMedia;
      botState.cloudStatus = `Supabase Blindado (${restoredDb} bancos · ${restoredMedia} mídias · ${restoredAuth} chaves)`;
      try { require('./db').invalidarCacheDB(); } catch {}
      console.log(`✦ [CLOUD v25] Restauração concluída: ${restoredDb} banco(s), ${restoredMedia} mídia(s) e ${restoredAuth} chave(s) recuperados!`);
      return { restoredDb, restoredAuth, restoredMedia };
    } catch (err) {
      const detalhe = err.response?.data?.message || err.message;
      console.error(`⚠️ [CLOUD] Tentativa ${tentativa}/5 falhou ao restaurar:`, detalhe);
      if (tentativa < 5) await new Promise(r => setTimeout(r, tentativa * 3000));
    }
  }

  // TRAVA ANTI-WIPE: se todas as 5 tentativas falharem, bloqueia sobrescrita para NUNCA apagar dados da nuvem!
  cloudWriteProtected = true;
  botState.cloudStatus = '🛡️ Modo Protegido (Falha na leitura inicial — dados da nuvem protegidos!)';
  console.error('🛡️ [ANTI-WIPE] Modo somente-leitura ativado para proteger seus dados na nuvem.');
  return { restoredDb: 0, restoredAuth: 0, restoredMedia: 0 };
}

/**
 * Chamado por utils/db.js com proteção anti-wipe (bloqueia sobrescrita de banco grande por objeto vazio!)
 */
function agendarSyncDB(name, data) {
  if (!cloudEnabled || cloudWriteProtected) return;
  const novoTam = contarEntradasObj(data);
  const antTam = lastKnownDbSizes.get(name) || 0;
  // Proteção anti-wipe: se o banco tinha >= 3 registros e agora ficou totalmente vazio (0), bloqueia sobrescrita acidental!
  if (antTam >= 3 && novoTam === 0 && !/ativos|log|cache|plaquinhas/i.test(name)) {
    console.log(`🛡️ [ANTI-WIPE] Bloqueada sobrescrita vazia do banco '${name}' (tinha ${antTam} registros).`);
    return;
  }
  if (novoTam > antTam) lastKnownDbSizes.set(name, novoTam);

  if (pendingTimers.has(name)) clearTimeout(pendingTimers.get(name));
  const snapshot = JSON.parse(JSON.stringify(data));
  const timer = setTimeout(() => {
    pendingTimers.delete(name);
    upsertChave(`db:${name}`, snapshot).catch(() => {});
  }, 3500);
  pendingTimers.set(name, timer);
}

/**
 * Sincroniza todas as fotos/avatares/banners/áudios das pastas custom para o Supabase!
 */
async function sincronizarMidiasParaNuvem(forcarTodas = false) {
  if (!cloudEnabled || cloudWriteProtected || syncMediaEmAndamento) return { enviadas: 0 };
  syncMediaEmAndamento = true;
  let enviadas = 0;
  try {
    const lote = [];
    const nowIso = new Date().toISOString();
    for (const relDir of MEDIA_BACKUP_DIRS) {
      const absDir = path.join(ROOT_DIR, relDir);
      if (!fs.existsSync(absDir)) continue;
      for (const fn of fs.readdirSync(absDir)) {
        if (relDir === 'assets/kwamis_reacoes' && !fn.includes('_custom_')) continue;
        if (!/\.(jpg|jpeg|png|webp|mp3|ogg|mp4|gif)$/i.test(fn)) continue;
        if (fn.startsWith('tmp_') || fn.includes('_v23.mp4') || fn.includes('_float_v23.mp4')) continue;
        const absFile = path.join(absDir, fn);
        try {
          const st = fs.statSync(absFile);
          if (!st.isFile() || st.size === 0 || st.size > MAX_MEDIA_BYTES) continue;
          const relPath = `${relDir}/${fn}`;
          const b64 = fs.readFileSync(absFile).toString('base64');
          const h = hashStr(b64);
          if (!forcarTodas && mediaHashes.get(relPath) === h) continue;
          mediaHashes.set(relPath, h);
          lote.push({ key: `media:${relPath}`, value: { b64, size: st.size }, updated_at: nowIso });
        } catch {}
      }
    }
    if (lote.length) {
      // Envia em blocos pequenos de 5 para não estourar limite HTTP com base64!
      for (let i = 0; i < lote.length; i += 5) {
        await upsertLote(lote.slice(i, i + 5));
      }
      enviadas = lote.length;
    }
  } finally {
    syncMediaEmAndamento = false;
  }
  return { enviadas };
}

async function sincronizarAuthParaNuvem(forcarTodos = false) {
  if (!cloudEnabled || syncAuthEmAndamento || botState.status === 'resetando') return { enviados: 0 };
  if (!fs.existsSync(AUTH_DIR)) return { enviados: 0 };

  syncAuthEmAndamento = true;
  let enviados = 0;
  try {
    const files = fs.readdirSync(AUTH_DIR).filter(f => f.endsWith('.json'));
    const lote = [];
    const nowIso = new Date().toISOString();

    for (const f of files) {
      try {
        const raw = fs.readFileSync(path.join(AUTH_DIR, f), 'utf8');
        if (!raw) continue;
        const h = hashStr(raw);
        if (!forcarTodos && authHashes.get(f) === h) continue;
        authHashes.set(f, h);
        lote.push({ key: `auth:${f}`, value: { raw }, updated_at: nowIso });
      } catch {}
    }

    if (lote.length) {
      const ok = await upsertLote(lote);
      if (ok) {
        enviados = lote.length;
        botState.cloudTotalRegistros = Math.max(botState.cloudTotalRegistros, authHashes.size + mediaHashes.size);
      }
    }
  } finally {
    syncAuthEmAndamento = false;
  }
  return { enviados };
}

async function salvarSnapshotDiario() {
  if (!cloudEnabled || cloudWriteProtected) return false;
  try { require('./db').flushAllDBSync(); } catch {}
  const dias = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];
  const diaKey = dias[new Date().getDay()];
  const pacote = {};
  if (fs.existsSync(DB_DIR)) {
    for (const f of fs.readdirSync(DB_DIR).filter(x => x.endsWith('.json'))) {
      try { pacote[f.slice(0, -5)] = JSON.parse(fs.readFileSync(path.join(DB_DIR, f), 'utf8')); } catch {}
    }
  }
  const ok = await upsertChave(`snapshot:${diaKey}`, { salvoEm: new Date().toISOString(), bancos: pacote });
  if (ok) console.log(`📸 [SNAPSHOT] Backup diário congelado salvo em snapshot:${diaKey}!`);
  return ok;
}

async function restaurarSnapshotNuvem(diaKey = '') {
  if (!cloudEnabled) return { ok: false, erro: 'Supabase não ativo.' };
  const dias = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];
  const alvo = dias.includes(diaKey) ? diaKey : dias[(new Date().getDay() + 6) % 7]; // Padrão: ontem!
  try {
    const res = await axios.get(endpoint(), {
      params: { select: 'key,value', key: `eq.snapshot:${alvo}` },
      headers: getHeaders(),
      timeout: 20000
    });
    const row = Array.isArray(res.data) ? res.data[0] : null;
    if (!row?.value?.bancos) return { ok: false, erro: `Nenhum snapshot salvo encontrado para '${alvo}'.` };
    let qtd = 0;
    const rowsUpsert = [];
    const nowIso = new Date().toISOString();
    for (const [nome, val] of Object.entries(row.value.bancos)) {
      fs.writeFileSync(path.join(DB_DIR, `${nome}.json`), JSON.stringify(val, null, 2), 'utf8');
      lastKnownDbSizes.set(nome, contarEntradasObj(val));
      rowsUpsert.push({ key: `db:${nome}`, value: val, updated_at: nowIso });
      qtd++;
    }
    cloudWriteProtected = false;
    await upsertLote(rowsUpsert);
    try { require('./db').invalidarCacheDB(); } catch {}
    return { ok: true, dia: alvo, bancos: qtd, salvoEm: row.value.salvoEm };
  } catch (e) {
    return { ok: false, erro: e.message };
  }
}

function exportarBackupCompletoJson() {
  try { require('./db').flushAllDBSync(); } catch {}
  const bancos = {};
  if (fs.existsSync(DB_DIR)) {
    for (const f of fs.readdirSync(DB_DIR).filter(x => x.endsWith('.json'))) {
      try { bancos[f.slice(0, -5)] = JSON.parse(fs.readFileSync(path.join(DB_DIR, f), 'utf8')); } catch {}
    }
  }
  const midias = {};
  for (const relDir of MEDIA_BACKUP_DIRS) {
    const absDir = path.join(ROOT_DIR, relDir);
    if (!fs.existsSync(absDir)) continue;
    for (const fn of fs.readdirSync(absDir)) {
      if (!/\.(jpg|jpeg|png|webp|mp3|ogg)$/i.test(fn)) continue;
      const absFile = path.join(absDir, fn);
      try {
        const st = fs.statSync(absFile);
        if (st.isFile() && st.size > 0 && st.size <= MAX_MEDIA_BYTES) {
          midias[`${relDir}/${fn}`] = fs.readFileSync(absFile).toString('base64');
        }
      } catch {}
    }
  }
  return { versao: '25.0.0', exportadoEm: new Date().toISOString(), bancos, midias };
}

async function importarBackupCompletoJson(obj) {
  if (!obj || typeof obj !== 'object' || !obj.bancos) return { ok: false, erro: 'Arquivo JSON de backup inválido.' };
  let nBancos = 0, nMidias = 0;
  const rows = [];
  const nowIso = new Date().toISOString();
  for (const [nome, val] of Object.entries(obj.bancos)) {
    const limpo = nome.replace(/[^a-z0-9_\-.]/gi, '');
    if (!limpo) continue;
    fs.writeFileSync(path.join(DB_DIR, `${limpo}.json`), JSON.stringify(val, null, 2), 'utf8');
    lastKnownDbSizes.set(limpo, contarEntradasObj(val));
    rows.push({ key: `db:${limpo}`, value: val, updated_at: nowIso });
    nBancos++;
  }
  if (obj.midias && typeof obj.midias === 'object') {
    for (const [relPath, b64] of Object.entries(obj.midias)) {
      if (!MEDIA_BACKUP_DIRS.some(d => relPath.startsWith(d + '/'))) continue;
      const dest = path.join(ROOT_DIR, relPath.replace(/\.\./g, ''));
      const dirP = path.dirname(dest);
      if (!fs.existsSync(dirP)) fs.mkdirSync(dirP, { recursive: true });
      fs.writeFileSync(dest, Buffer.from(String(b64), 'base64'));
      nMidias++;
    }
  }
  cloudWriteProtected = false;
  try { require('./db').invalidarCacheDB(); } catch {}
  if (cloudEnabled) {
    await upsertLote(rows);
    await sincronizarMidiasParaNuvem(true);
  }
  return { ok: true, bancos: nBancos, midias: nMidias };
}

async function backupCompletoNuvem() {
  try { require('./db').flushAllDBSync(); } catch {}
  if (!cloudEnabled) return { ok: false, motivo: 'Modo local (sem SUPABASE_URL)' };
  if (cloudWriteProtected) return { ok: false, motivo: 'Trava Anti-Wipe ativa! Reinicie o servidor para ler o Supabase primeiro.' };

  const rows = [];
  const nowIso = new Date().toISOString();
  if (fs.existsSync(DB_DIR)) {
    for (const f of fs.readdirSync(DB_DIR).filter(x => x.endsWith('.json'))) {
      try {
        const nome = f.slice(0, -5);
        const val = JSON.parse(fs.readFileSync(path.join(DB_DIR, f), 'utf8'));
        const tam = contarEntradasObj(val);
        const ant = lastKnownDbSizes.get(nome) || 0;
        if (ant >= 3 && tam === 0) continue;
        rows.push({ key: `db:${nome}`, value: val, updated_at: nowIso });
      } catch {}
    }
  }
  await upsertLote(rows);
  const authRes = await sincronizarAuthParaNuvem(true);
  const mediaRes = await sincronizarMidiasParaNuvem(true);
  await salvarSnapshotDiario().catch(() => {});
  botState.cloudTotalRegistros = rows.length + authHashes.size + mediaHashes.size;
  return { ok: true, bancos: rows.length, midias: mediaRes.enviadas, sessao: authRes.enviados };
}

async function limparSessaoNuvem() {
  authHashes.clear();
  if (!cloudEnabled) return true;
  try {
    await axios.delete(endpoint(), {
      params: { key: 'like.auth:%' },
      headers: getHeaders(),
      timeout: 20000
    });
    console.log('🧹 [CLOUD] Chaves antigas de sessão (auth:*) removidas do Supabase (bancos db:* e mídias media:* 100% preservados!).');
    return true;
  } catch (err) {
    console.error('⚠️ [CLOUD] Erro ao limpar sessão na nuvem:', err.response?.data?.message || err.message);
    return false;
  }
}

async function limparChavesBadMacNuvem(incluirSessoes1a1 = true) {
  let removidasMem = 0;
  for (const k of [...authHashes.keys()]) {
    const ehGrupo = k.startsWith('sender-key-') || k.startsWith('sender-key-memory-') || k.startsWith('device-list-') || k.startsWith('tctoken-');
    const eh1a1 = incluirSessoes1a1 && (k.startsWith('session-') || k.startsWith('app-state-sync-version-'));
    if (ehGrupo || eh1a1) {
      authHashes.delete(k);
      removidasMem++;
    }
  }
  if (!cloudEnabled) return removidasMem;

  let removidasNuvem = 0;
  const padroes = incluirSessoes1a1
    ? [
        'like.auth:sender-key-*',
        'like.auth:sender-key-memory-*',
        'like.auth:session-*',
        'like.auth:device-list-*',
        'like.auth:tctoken-*',
        'like.auth:app-state-sync-version-*'
      ]
    : ['like.auth:sender-key-*', 'like.auth:sender-key-memory-*', 'like.auth:device-list-*'];

  for (const padrao of padroes) {
    try {
      const resp = await axios.delete(endpoint(), {
        params: { key: padrao },
        headers: getHeaders({ Prefer: 'return=representation' }),
        timeout: 20000
      });
      if (Array.isArray(resp.data)) removidasNuvem += resp.data.length;
    } catch (err) {
      console.error(`⚠️ [CLOUD] Erro ao limpar ${padrao}:`, err.response?.data?.message || err.message);
    }
  }
  console.log(`🧹 [CLOUD v62.1] ${removidasNuvem} chave(s) Signal limpas no Supabase (creds.json preservado!).`);
  return Math.max(removidasNuvem, removidasMem);
}

function iniciarRotinaCloud24h() {
  if (!cloudEnabled) return;
  // v65.2: useSupabaseAuthState já salva chaves em tempo real (350ms)! Varredura de segurança a cada 15min economiza ~80% de banda no Render!
  setInterval(() => {
    sincronizarAuthParaNuvem(false).catch(() => {});
  }, 15 * 60 * 1000);

  // Sincroniza novas fotos de perfil/banners/áudios/pets/chars a cada 10 minutos (economia de banda Render 5GB!)
  setInterval(() => {
    sincronizarMidiasParaNuvem(false).catch(() => {});
  }, 10 * 60 * 1000);

  // Snapshot diário + heartbeat a cada 6 horas
  setInterval(() => {
    salvarSnapshotDiario().catch(() => {});
    upsertChave('meta:heartbeat', { aliveAt: new Date().toISOString(), status: botState.status }).catch(() => {});
  }, 6 * 60 * 60 * 1000);

  // Primeiro snapshot 5 min após ligar
  setTimeout(() => { salvarSnapshotDiario().catch(() => {}); }, 5 * 60 * 1000);
}

module.exports = {
  cloudEnabled,
  restaurarNuvemSeAtivo,
  agendarSyncDB,
  sincronizarAuthParaNuvem,
  sincronizarMidiasParaNuvem,
  backupCompletoNuvem,
  salvarSnapshotDiario,
  restaurarSnapshotNuvem,
  exportarBackupCompletoJson,
  importarBackupCompletoJson,
  limparSessaoNuvem,
  limparChavesBadMacNuvem,
  iniciarRotinaCloud24h,
  deletarChave,
  upsertLote
};
