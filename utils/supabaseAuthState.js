const fs = require('fs');
const path = require('path');
const { BufferJSON, initAuthCreds, proto } = require('@whiskeysockets/baileys');
const { cloudEnabled, upsertLote, deletarChave } = require('./cloudStorage');

function fixFileName(file) {
  return String(file || '').replace(/\//g, '__').replace(/:/g, '-');
}

const pendingUpserts = new Map(); // fname -> rawJsonString
const pendingDeletes = new Set(); // fname
let flushTimer = null;
let flushing = false;
let _ultimoRamCacheRef = null;
function limparRamCacheAuth() {
  try { if (_ultimoRamCacheRef) _ultimoRamCacheRef.clear(); } catch {}
}

async function flushSupabaseAuthNow() {
  if (!cloudEnabled || flushing) return;
  if (!pendingUpserts.size && !pendingDeletes.size) return;

  flushing = true;
  try {
    const upEntries = [...pendingUpserts.entries()];
    const delEntries = [...pendingDeletes.values()];
    pendingUpserts.clear();
    pendingDeletes.clear();

    if (upEntries.length) {
      const nowIso = new Date().toISOString();
      const rows = upEntries.map(([fname, raw]) => ({
        key: `auth:${fname}`,
        value: { raw },
        updated_at: nowIso
      }));
      const ok = await upsertLote(rows).catch(() => false);
      if (!ok) {
        for (const [k, v] of upEntries) {
          if (!pendingUpserts.has(k)) pendingUpserts.set(k, v);
        }
      }
    }

    for (const fname of delEntries) {
      await deletarChave(`auth:${fname}`).catch(() => {});
    }
  } finally {
    flushing = false;
  }
}

function agendarFlushAuth(delayMs = 350) {
  if (!cloudEnabled) return;
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    flushSupabaseAuthNow().catch(() => {});
  }, delayMs);
}

/**
 * AuthState em Tempo Real (RAM + Disco + Supabase em ~350ms):
 * Substitui `useMultiFileAuthState` usando os MESMOS arquivos `auth:*` da tabela `viper_store`,
 * eliminando perda de chaves Signal (`Bad MAC` / `MessageCounterError`) quando o container reinicia!
 */
async function useSupabaseAuthState(folder = './auth_info') {
  const dir = path.resolve(folder);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const ramCache = new Map();
  const setRamCache = (k, v) => {
    if (ramCache.has(k)) ramCache.delete(k);
    ramCache.set(k, v);
    if (ramCache.size > 400) ramCache.delete(ramCache.keys().next().value);
  };
  _ultimoRamCacheRef = ramCache;

  const readData = (fileName) => {
    const fname = fixFileName(fileName);
    if (ramCache.has(fname)) {
      const cached = ramCache.get(fname);
      return cached === null ? null : cached;
    }
    const fp = path.join(dir, fname);
    try {
      if (!fs.existsSync(fp)) {
        setRamCache(fname, null);
        return null;
      }
      const raw = fs.readFileSync(fp, 'utf8');
      const parsed = JSON.parse(raw, BufferJSON.reviver);
      setRamCache(fname, parsed);
      return parsed;
    } catch {
      return null;
    }
  };

  const writeData = (data, fileName) => {
    const fname = fixFileName(fileName);
    setRamCache(fname, data);
    const raw = JSON.stringify(data, BufferJSON.replacer);
    try {
      fs.writeFile(path.join(dir, fname), raw, 'utf8', () => {});
    } catch {}
    if (cloudEnabled) {
      pendingDeletes.delete(fname);
      pendingUpserts.set(fname, raw);
      agendarFlushAuth(350);
    }
  };

  const removeData = (fileName) => {
    const fname = fixFileName(fileName);
    setRamCache(fname, null);
    try {
      const fp = path.join(dir, fname);
      if (fs.existsSync(fp)) fs.unlinkSync(fp);
    } catch {}
    if (cloudEnabled) {
      pendingUpserts.delete(fname);
      pendingDeletes.add(fname);
      agendarFlushAuth(250);
    }
  };

  const creds = readData('creds.json') || initAuthCreds();

  return {
    state: {
      creds,
      keys: {
        get: async (type, ids) => {
          const data = {};
          for (const id of ids) {
            let value = readData(`${type}-${id}.json`);
            if (type === 'app-state-sync-key' && value) {
              try {
                value = proto.Message.AppStateSyncKeyData.fromObject(value);
              } catch {}
            }
            data[id] = value;
          }
          return data;
        },
        set: async (data) => {
          for (const category of Object.keys(data || {})) {
            for (const id of Object.keys(data[category] || {})) {
              const value = data[category][id];
              const file = `${category}-${id}.json`;
              if (value) writeData(value, file);
              else removeData(file);
            }
          }
        }
      }
    },
    saveCreds: async () => {
      writeData(creds, 'creds.json');
    }
  };
}

module.exports = {
  useSupabaseAuthState,
  flushSupabaseAuthNow,
  limparRamCacheAuth
};
