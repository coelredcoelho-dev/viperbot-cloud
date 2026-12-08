const { loadDB, saveDB } = require('./db');

const memLidToPn = new Map();
const memPnToLid = new Map();
const memNomePorId = new Map();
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

function ehLidBruto(str) {
  const s = String(str || '').trim();
  if (!s) return false;
  if (s.endsWith('@lid') || /@lid\b/i.test(s)) return true;
  const digs = s.replace(/\D/g, '');
  // Números reais de telefone (E.164) têm até 13 dígitos; LIDs do WhatsApp têm 14-16 dígitos!
  if (digs.length >= 14 && digs.length <= 17 && /^@?\d+$/.test(s)) return true;
  return false;
}

function garantirCarregado() {
  if (carregado) return;
  carregado = true;
  try {
    const db = loadDB('jid_identidade_v25', { lidToPn: {}, nomes: {} });
    for (const [lid, pn] of Object.entries(db.lidToPn || {})) {
      memLidToPn.set(lid, pn);
      memPnToLid.set(pn, lid);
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
        nomes: Object.fromEntries(memNomePorId.entries())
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
  if (nomeLimpo && !ehLidBruto(nomeLimpo) && nomeLimpo !== 'Visitante' && !/^@?\d{10,}$/.test(nomeLimpo)) {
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
  else if (s && pushName) vincularLidEPn(s, '', pushName);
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
    else if (id && nome) vincularLidEPn(id, '', nome);
  }
}

/**
 * Resolve qualquer JID (@lid ou @s.whatsapp.net) para uma chave ÚNICA unificada!
 * Evita que perfis sumam ou dupliquem quando o WhatsApp troca entre @lid e telefone!
 */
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

/**
 * Busca/migra registro de um banco de dados tanto pelo JID unificado quanto pelo JID antigo (@lid ou phone)!
 */
function acharOuMigrarRegistro(dbObj, rawJid) {
  if (!dbObj || !rawJid) return { chave: normBaseJid(rawJid), reg: null };
  garantirCarregado();
  const unif = resolverJidUnificado(rawJid);
  const rawBase = normBaseJid(rawJid);
  const lidAlt = memPnToLid.get(unif) || memPnToLid.get(limparNumero(unif)) || '';

  if (dbObj[unif]) return { chave: unif, reg: dbObj[unif] };
  for (const cand of [rawBase, rawJid, lidAlt].filter(Boolean)) {
    if (dbObj[cand]) {
      // Migra automaticamente para a chave unificada preservando todos os dados!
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
 * Retorna um nome bonito para exibir em cards e textos — NUNCA mostra número @lid feio!
 */
function resolverNomeLimpo(jid, fallback = 'Membro') {
  garantirCarregado();
  const unif = resolverJidUnificado(jid);
  const raw = normBaseJid(jid);
  const numUnif = limparNumero(unif);
  const numRaw = limparNumero(raw);

  // 1. Tenta perfil custom ou perfil social salvo!
  try {
    const pCust = loadDB('perfil_custom', {});
    const pc = pCust[unif] || pCust[raw];
    if (pc?.nick && !ehLidBruto(pc.nick)) return pc.nick;
  } catch {}
  try {
    const rPerf = loadDB('redes_perfis_v23', {});
    const rp = rPerf[unif] || rPerf[raw];
    if (rp?.nomeX && !ehLidBruto(rp.nomeX)) return rp.nomeX;
    if (rp?.nome && !ehLidBruto(rp.nome)) return rp.nome;
  } catch {}

  // 2. Tenta memória de nomes aprendidos nas mensagens!
  for (const k of [unif, raw, numUnif, numRaw].filter(Boolean)) {
    const nm = memNomePorId.get(k);
    if (nm && !ehLidBruto(nm)) return nm;
  }

  // 3. Fallback limpo (jamais devolve 15 dígitos de @lid!)
  const fb = String(fallback || '').trim();
  if (fb && !ehLidBruto(fb) && !/^@?\d{13,}$/.test(fb)) return fb;
  return 'Membro';
}

/**
 * Formata texto removendo qualquer @lid ou número gigante de LID que apareça por acidente!
 */
function limparLidsEmTexto(texto) {
  garantirCarregado();
  let s = String(texto ?? '');
  if (!s) return s;

  // Remove sufixo literal @lid se escapar em algum texto
  s = s.replace(/(\d{10,17})@lid\b/gi, (_, num) => {
    const nome = resolverNomeLimpo(`${num}@lid`, 'Membro');
    return nome;
  });

  // Substitui @253089655316579 (14-17 dígitos que são LIDs, NÃO telefones!) pelo nome real quando não for menção real
  s = s.replace(/@(\d{14,17})\b/g, (full, num) => {
    const nome = memNomePorId.get(num) || memNomePorId.get(`${num}@lid`);
    if (nome) return nome;
    const pn = memLidToPn.get(num) || memLidToPn.get(`${num}@lid`);
    if (pn) {
      const n2 = resolverNomeLimpo(pn, '');
      if (n2 && n2 !== 'Membro') return n2;
    }
    return 'Membro';
  });

  return s;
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
  limparLidsEmTexto
};
