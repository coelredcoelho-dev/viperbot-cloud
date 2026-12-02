const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const axios = require('axios');
const { botState } = require('./botState');

const SUPABASE_URL = (process.env.SUPABASE_URL || '').trim().replace(/\/$/, '');
const SUPABASE_KEY = (process.env.SUPABASE_KEY || '').trim();
const TABLE = (process.env.SUPABASE_TABLE || 'viper_store').replace(/[^a-z0-9_]/gi, '');

const DB_DIR = path.join(__dirname, '..', 'database');
const AUTH_DIR = path.join(__dirname, '..', 'auth_info');

const cloudEnabled = Boolean(SUPABASE_URL && SUPABASE_KEY);
botState.cloudAtiva = cloudEnabled;
botState.cloudStatus = cloudEnabled ? 'Supabase Conectado (Permanente)' : 'Local (Disco do Dispositivo)';

const pendingTimers = new Map();
const authHashes = new Map();
let syncAuthEmAndamento = false;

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

async function upsertChave(key, valueObj) {
  if (!cloudEnabled) return false;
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
    // Envia em blocos de 25 para não exceder limite de payload HTTP
    for (let i = 0; i < rows.length; i += 25) {
      const slice = rows.slice(i, i + 25);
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
 * Baixa TODOS os registros salvos no Supabase na inicialização
 * e recria ./database/*.json e ./auth_info/*.json antes do bot conectar!
 */
async function restaurarNuvemSeAtivo() {
  if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });
  if (!fs.existsSync(AUTH_DIR)) fs.mkdirSync(AUTH_DIR, { recursive: true });

  if (!cloudEnabled) {
    console.log('◈ [STORAGE] Modo Local ativo (SUPABASE_URL não configurado).');
    return { restoredDb: 0, restoredAuth: 0 };
  }

  console.log('☁️ [CLOUD] Restaurando registros e sessão do WhatsApp do Supabase...');
  let restoredDb = 0;
  let restoredAuth = 0;
  let offset = 0;
  const pageSize = 500;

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
          fs.writeFileSync(file, JSON.stringify(row.value ?? {}, null, 2), 'utf8');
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
        }
      }

      if (rows.length < pageSize) break;
      offset += pageSize;
    }

    botState.cloudTotalRegistros = restoredDb + restoredAuth;
    botState.cloudStatus = `Supabase Ativo (${restoredDb} bancos · ${restoredAuth} chaves)`;
    try { require('./db').invalidarCacheDB(); } catch {}
    console.log(`✦ [CLOUD] Restauração concluída: ${restoredDb} banco(s) e ${restoredAuth} arquivo(s) de sessão recuperados!`);
  } catch (err) {
    const detalhe = err.response?.data?.message || err.message;
    botState.cloudStatus = `Aviso Supabase: ${detalhe}`;
    console.error('⚠️ [CLOUD] Falha ao restaurar do Supabase (verifique tabela viper_store e chaves):', detalhe);
  }

  return { restoredDb, restoredAuth };
}

/**
 * Chamado automaticamente por utils/db.js toda vez que saveDB() roda.
 * Faz debounce de 1.5s para não sobrecarregar a rede e mantém tudo salvo na nuvem!
 */
function agendarSyncDB(name, data) {
  if (!cloudEnabled) return;
  if (pendingTimers.has(name)) clearTimeout(pendingTimers.get(name));
  const snapshot = JSON.parse(JSON.stringify(data));
  const timer = setTimeout(() => {
    pendingTimers.delete(name);
    upsertChave(`db:${name}`, snapshot).catch(() => {});
  }, 4000);
  pendingTimers.set(name, timer);
}

/**
 * Sincroniza apenas os arquivos novos ou alterados de ./auth_info/ para o Supabase.
 */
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
        botState.cloudTotalRegistros = Math.max(botState.cloudTotalRegistros, authHashes.size);
      }
    }
  } finally {
    syncAuthEmAndamento = false;
  }
  return { enviados };
}

/**
 * Faz backup completo de TODOS os arquivos de database/ e auth_info/ para a nuvem!
 */
async function backupCompletoNuvem() {
  try { require('./db').flushAllDBSync(); } catch {}
  if (!cloudEnabled) return { ok: false, motivo: 'Modo local (sem SUPABASE_URL)' };

  const rows = [];
  const nowIso = new Date().toISOString();
  if (fs.existsSync(DB_DIR)) {
    for (const f of fs.readdirSync(DB_DIR).filter(x => x.endsWith('.json'))) {
      try {
        const val = JSON.parse(fs.readFileSync(path.join(DB_DIR, f), 'utf8'));
        rows.push({ key: `db:${f.slice(0, -5)}`, value: val, updated_at: nowIso });
      } catch {}
    }
  }
  await upsertLote(rows);
  const authRes = await sincronizarAuthParaNuvem(true);
  botState.cloudTotalRegistros = rows.length + authHashes.size;
  return { ok: true, bancos: rows.length, sessao: authRes.enviados };
}

/**
 * Limpa a sessão salva na nuvem (útil se precisar desconectar e parear outro número)
 */
async function limparSessaoNuvem() {
  authHashes.clear();
  if (!cloudEnabled) return true;
  try {
    await axios.delete(endpoint(), {
      params: { key: 'like.auth:%' },
      headers: getHeaders(),
      timeout: 20000
    });
    console.log('🧹 [CLOUD] Chaves antigas de sessão (auth:*) removidas do Supabase (bancos db:* 100% preservados!).');
    return true;
  } catch (err) {
    console.error('⚠️ [CLOUD] Erro ao limpar sessão na nuvem:', err.response?.data?.message || err.message);
    return false;
  }
}

/**
 * Remove APENAS chaves de criptografia Signal corrompidas (session-* e sender-key-*)
 * no Supabase, preservando creds.json e TODOS os bancos (db:*)!
 */
async function limparChavesBadMacNuvem() {
  for (const k of [...authHashes.keys()]) {
    if (k.startsWith('session-') || k.startsWith('sender-key-') || k.startsWith('sender-key-memory-')) authHashes.delete(k);
  }
  if (!cloudEnabled) return true;
  let ok = true;
  for (const padrao of ['like.auth:session-%', 'like.auth:sender-key-%', 'like.auth:sender-key-memory-%']) {
    try {
      await axios.delete(endpoint(), {
        params: { key: padrao },
        headers: getHeaders(),
        timeout: 20000
      });
    } catch (err) {
      ok = false;
      console.error(`⚠️ [CLOUD] Erro ao limpar ${padrao}:`, err.response?.data?.message || err.message);
    }
  }
  if (ok) console.log('🧹 [CLOUD] Chaves BadMAC (session-* e sender-key-*) limpas no Supabase!');
  return ok;
}

function iniciarRotinaCloud24h() {
  if (!cloudEnabled) return;
  // Sincroniza novas chaves de sessão a cada 30 segundos
  setInterval(() => {
    sincronizarAuthParaNuvem(false).catch(() => {});
  }, 30 * 1000);

  // Ping leve no banco a cada 6 horas para impedir que o plano gratuito do Supabase pause por inatividade
  setInterval(() => {
    upsertChave('meta:heartbeat', { aliveAt: new Date().toISOString(), status: botState.status }).catch(() => {});
  }, 6 * 60 * 60 * 1000);
}

module.exports = {
  cloudEnabled,
  restaurarNuvemSeAtivo,
  agendarSyncDB,
  sincronizarAuthParaNuvem,
  backupCompletoNuvem,
  limparSessaoNuvem,
  limparChavesBadMacNuvem,
  iniciarRotinaCloud24h,
  deletarChave
};
