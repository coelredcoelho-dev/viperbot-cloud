const fs = require('fs');
const path = require('path');
const { agendarSyncDB } = require('./cloudStorage');

const DB_DIR = path.join(__dirname, '..', 'database');
if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });

// Cache em RAM (elimina travamentos de leitura/escrita em disco durante conversas e floods!)
const memCache = new Map();
const dirtyTimers = new Map();
const dirtySet = new Set();

function loadDB(name, defaultData = {}) {
  if (memCache.has(name)) {
    return memCache.get(name);
  }
  const file = path.join(DB_DIR, `${name}.json`);
  if (!fs.existsSync(file)) {
    const clone = JSON.parse(JSON.stringify(defaultData));
    memCache.set(name, clone);
    try {
      fs.writeFileSync(file, JSON.stringify(clone), 'utf8');
    } catch {}
    return clone;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    memCache.set(name, parsed);
    return parsed;
  } catch {
    const clone = JSON.parse(JSON.stringify(defaultData));
    memCache.set(name, clone);
    return clone;
  }
}

function saveDB(name, data) {
  memCache.set(name, data);
  dirtySet.add(name);

  // Grava em disco em segundo plano (debounce de 1.5s) para manter o bot ultrarrápido!
  if (!dirtyTimers.has(name)) {
    const t = setTimeout(() => {
      dirtyTimers.delete(name);
      dirtySet.delete(name);
      const file = path.join(DB_DIR, `${name}.json`);
      const latest = memCache.get(name);
      if (latest === undefined) return;
      try {
        fs.writeFile(file, JSON.stringify(latest), 'utf8', () => {});
      } catch {}
    }, 1500);
    dirtyTimers.set(name, t);
  }

  agendarSyncDB(name, data);
}

function flushAllDBSync() {
  for (const [name, t] of dirtyTimers.entries()) {
    clearTimeout(t);
    dirtyTimers.delete(name);
  }
  for (const name of [...dirtySet, ...memCache.keys()]) {
    const latest = memCache.get(name);
    if (latest === undefined) continue;
    try {
      fs.writeFileSync(path.join(DB_DIR, `${name}.json`), JSON.stringify(latest), 'utf8');
    } catch {}
  }
  dirtySet.clear();
}

function invalidarCacheDB() {
  memCache.clear();
}

module.exports = { loadDB, saveDB, flushAllDBSync, invalidarCacheDB };
