const { loadDB, saveDB } = require('./db');

const memLidToPn = new Map();
const memPnToLid = new Map();
const memNomePorId = new Map();
const memKnownLids = new Set();
let carregado = false;

function limparNumero(j) {
  return String(j || '').split('@')[0].split(':')[0].replace(/\D/g, '');
}

function normBaseJid(j) {
  const s = String(j || '').trim();
  if (!s) return '';
  const [u, d] = s.split('@');
  const b = (u || '').split(':')[0];
  return d ? `${b}@${d}` : b;
}

/**
 * Detecta se um JID ou número é um LID interno do WhatsApp (12 a 17 dígitos!).
 * Telefones brasileiros válidos começam com 55 e têm 12 ou 13 dígitos (55 + DDD + 8/9 dígitos).
 * Números de 12-17 dígitos que NÃO começam com 55 (ex: 2242694357027, 3196277772449, 63209704783991)
 * ou que terminam em @lid são LIDs!
 */
function ehLidBruto(str) {
  const s = String(str || '').trim();
  if (!s) return false;
  if (s.endsWith('@lid') || /@lid\b/i.test(s)) return true;
  const digs = s.replace(/\D/g, '');
  if (!digs) return false;
  if (memKnownLids.has(digs)) return true;
  if (/^[@+]?\d+$/.test(s)) {
    if (digs.length >= 14 && digs.length <= 18) return true;
    // 12-13 dígitos que NÃO começam com 55 (Brasil) nem 1 (EUA/Canadá 11 dígitos) nem 351 (Portugal 12 dígitos)
    if (digs.length >= 12 && !digs.startsWith('55') && !digs.startsWith('351')) return true;
  }
  return false;
}

function garantirCarregado() {
  if (carregado) return;
  carregado = true;
  try {
    const db = loadDB('jid_identidade_v25', { lidToPn: {}, nomes: {}, knownLids: [] });
    for (const [lid, pn] of Object.entries(db.lidToPn || {})) {
      memLidToPn.set(lid, pn);
      memPnToLid.set(pn, lid);
      const ln = limparNumero(lid);
      if (ln) memKnownLids.add(ln);
    }
    for (const ln of (db.knownLids || [])) {
      if (ln) memKnownLids.add(ln);
    }
    for (const [k, nome] of Object.entries(db.nomes || {})) {
      if (nome && !ehLidBruto(nome)) memNomePorId.set(k, nome);
    }
  } catch {}
}

let saveTimer = null;
function agendarSalvarIdentidade() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      const db = {
        lidToPn: Object.fromEntries(memLidToPn.entries()),
        nomes: Object.fromEntries(memNomePorId.entries()),
        knownLids: [...memKnownLids].slice(-1000)
      };
      saveDB('jid_identidade_v25', db);
    } catch {}
  }, 3000);
}

function vincularLidEPn(lidRaw, pnRaw, nomeOpcional = '') {
  garantirCarregado();
  const lid = normBaseJid(lidRaw);
  const pn = normBaseJid(pnRaw);
  let mudou = false;

  if (lid.endsWith('@lid')) {
    const ln = limparNumero(lid);
    if (ln && !memKnownLids.has(ln)) { memKnownLids.add(ln); mudou = true; }
  }
  if (pn.endsWith('@lid')) {
    const ln = limparNumero(pn);
    if (ln && !memKnownLids.has(ln)) { memKnownLids.add(ln); mudou = true; }
  }

  if (lid && pn && lid !== pn) {
    const lidNum = limparNumero(lid);
    const pnNum = limparNumero(pn);
    if (lid.endsWith('@lid') && pn.endsWith('@s.whatsapp.net')) {
      if (memLidToPn.get(lid) !== pn) { memLidToPn.set(lid, pn); mudou = true; }
      if (memLidToPn.get(lidNum) !== pn) { memLidToPn.set(lidNum, pn); mudou = true; }
      memPnToLid.set(pn, lid);
      memPnToLid.set(pnNum, lid);
    } else if (pn.endsWith('@lid') && lid.endsWith('@s.whatsapp.net')) {
      if (memLidToPn.get(pn) !== lid) { memLidToPn.set(pn, lid); mudou = true; }
      if (memLidToPn.get(pnNum) !== lid) { memLidToPn.set(pnNum, lid); mudou = true; }
      memPnToLid.set(lid, pn);
      memPnToLid.set(lidNum, pn);
    }
  }

  const nomeLimpo = String(nomeOpcional || '').trim();
  if (nomeLimpo && !ehLidBruto(nomeLimpo) && nomeLimpo !== 'Visitante' && !/^[@+]?\d{10,}$/.test(nomeLimpo)) {
    for (const k of [lid, pn, limparNumero(lid), limparNumero(pn)].filter(Boolean)) {
      if (memNomePorId.get(k) !== nomeLimpo) {
        memNomePorId.set(k, nomeLimpo);
        mudou = true;
      }
    }
  }
  if (mudou) agendarSalvarIdentidade();
}

function registrarContatoMensagem(msg, sender, pushName) {
  garantirCarregado();
  const s = normBaseJid(sender);
  const altPn = normBaseJid(msg?.key?.participantPn || msg?.key?.senderPn || '');
  const altLid = normBaseJid(msg?.key?.participantLid || msg?.key?.senderLid || '');
  if (altPn && s && altPn !== s) vincularLidEPn(s, altPn, pushName);
  else if (altLid && s && altLid !== s) vincularLidEPn(altLid, s, pushName);
  else if (s) vincularLidEPn(s, '', pushName);
}

function registrarParticipantesGrupo(participants = []) {
  garantirCarregado();
  if (!Array.isArray(participants)) return;
  for (const p of participants) {
    if (!p) continue;
    const id = p.id || '';
    const lid = p.lid || (id.endsWith('@lid') ? id : '');
    const pn = p.phoneNumber || (id.endsWith('@s.whatsapp.net') ? id : '');
    const nome = p.notify || p.name || '';
    if (lid && pn) vincularLidEPn(lid, pn, nome);
    else if (id) vincularLidEPn(id, '', nome);
  }
}

function resolverJidUnificado(jid) {
  garantirCarregado();
  const base = normBaseJid(jid);
  if (!base) return '';
  if (base.endsWith('@s.whatsapp.net')) return base;
  if (memLidToPn.has(base)) return memLidToPn.get(base);
  const num = limparNumero(base);
  if (num && memLidToPn.has(num)) return memLidToPn.get(num);
  return base;
}

function acharOuMigrarRegistro(dbObj, rawJid) {
  if (!dbObj || !rawJid) return { chave: normBaseJid(rawJid), reg: null };
  garantirCarregado();
  const unif = resolverJidUnificado(rawJid);
  const rawBase = normBaseJid(rawJid);
  const lidAlt = memPnToLid.get(unif) || memPnToLid.get(limparNumero(unif)) || '';

  if (dbObj[unif]) return { chave: unif, reg: dbObj[unif] };
  for (const cand of [rawBase, rawJid, lidAlt].filter(Boolean)) {
    if (dbObj[cand]) {
      if (unif && cand !== unif) {
        dbObj[unif] = { ...dbObj[cand], id: unif };
        delete dbObj[cand];
      }
      return { chave: unif || cand, reg: dbObj[unif || cand] };
    }
  }
  return { chave: unif || rawBase, reg: null };
}

/**
 * Retorna SEMPRE o @arroba ou nome real limpo do usuário — JAMAIS devolve LID ou número cru!
 */
function resolverNomeLimpo(jid, fallback = 'Membro') {
  garantirCarregado();
  const unif = resolverJidUnificado(jid);
  const raw = normBaseJid(jid);
  const numUnif = limparNumero(unif);
  const numRaw = limparNumero(raw);

  // 1. Tenta perfil custom ou perfil social salvo (prioridade máxima!)
  try {
    const pCust = loadDB('perfil_custom', {});
    const pc = pCust[unif] || pCust[raw];
    if (pc?.nick && !ehLidBruto(pc.nick)) return pc.nick;
  } catch {}
  try {
    const rPerf = loadDB('redes_perfis_v23', {});
    const rp = rPerf[unif] || rPerf[raw] || Object.values(rPerf).find(x => limparNumero(x?.id) === numRaw || limparNumero(x?.id) === numUnif);
    if (rp?.nomeX && !ehLidBruto(rp.nomeX)) return rp.nomeX;
    if (rp?.arrobaX && !ehLidBruto(rp.arrobaX)) return rp.arrobaX;
    if (rp?.nome && !ehLidBruto(rp.nome)) return rp.nome;
  } catch {}

  // 2. Memória de nomes aprendidos nas mensagens!
  for (const k of [unif, raw, numUnif, numRaw].filter(Boolean)) {
    const nm = memNomePorId.get(k);
    if (nm && !ehLidBruto(nm)) return nm;
  }

  // 3. Fallback limpo (jamais devolve LID!)
  const fb = String(fallback || '').trim();
  if (fb && !ehLidBruto(fb) && !/^[@+]?\d{11,}$/.test(fb)) return fb;
  return 'Membro';
}

function resolverArrobaOuNome(jid, fallback = 'Membro') {
  garantirCarregado();
  const unif = resolverJidUnificado(jid);
  const raw = normBaseJid(jid);
  const numRaw = limparNumero(raw);
  try {
    const rPerf = loadDB('redes_perfis_v23', {});
    const rp = rPerf[unif] || rPerf[raw] || Object.values(rPerf).find(x => limparNumero(x?.id) === numRaw);
    if (rp?.arrobaX && !ehLidBruto(rp.arrobaX)) return rp.arrobaX.startsWith('@') ? rp.arrobaX : `@${rp.arrobaX}`;
  } catch {}
  return resolverNomeLimpo(jid, fallback);
}

/**
 * Sanitizador global: remove qualquer @lid, @2242694357027, +2242694357027 ou 3196277772449
 * substituindo pelo @arroba ou nome real do usuário!
 */
function limparLidsEmTexto(texto) {
  garantirCarregado();
  let s = String(texto ?? '');
  if (!s) return s;

  // 1. Remove sufixo literal @lid
  s = s.replace(/(\d{10,18})@lid\b/gi, (_, num) => resolverArrobaOuNome(`${num}@lid`, 'Membro'));

  // 2. Substitui @NUM ou +NUM quando NUM é LID (12-18 dígitos fora do padrão de telefone BR ou conhecido em memKnownLids)
  s = s.replace(/([@+])(\d{12,18})\b/g, (full, prefixo, num) => {
    const ehTelBrasilValido = num.startsWith('55') && (num.length === 12 || num.length === 13) && !memKnownLids.has(num);
    if (ehTelBrasilValido) return full;
    const nome = resolverArrobaOuNome(`${num}@lid`, '');
    if (nome && nome !== 'Membro') return nome;
    const pn = memLidToPn.get(num) || memLidToPn.get(`${num}@lid`);
    if (pn) {
      const n2 = resolverArrobaOuNome(pn, '');
      if (n2 && n2 !== 'Membro') return n2;
    }
    return 'Membro';
  });

  return s;
}


/**
 * Retorna variantes brasileiras (com e sem o 9º dígito após o DDD) de qualquer JID/número.
 */
function variantesNumeroBR(raw) {
  const n = limparNumero(raw);
  if (!n) return [];
  const out = new Set([n]);
  if (n.startsWith('55') && n.length === 12) {
    out.add(n.slice(0, 4) + '9' + n.slice(4));
  } else if (n.startsWith('55') && n.length === 13 && n[4] === '9') {
    out.add(n.slice(0, 4) + n.slice(5));
  }
  return [...out];
}

module.exports = {
  limparNumero,
  normBaseJid,
  ehLidBruto,
  vincularLidEPn,
  registrarContatoMensagem,
  registrarParticipantesGrupo,
  resolverJidUnificado,
  acharOuMigrarRegistro,
  resolverNomeLimpo,
  resolverArrobaOuNome,
  limparLidsEmTexto,
  variantesNumeroBR
};
