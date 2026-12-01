function limparNum(jid) {
  return String(jid || '').split('@')[0].split(':')[0].replace(/\D/g, '');
}

function normJid(jid) {
  const s = String(jid || '').trim();
  if (!s) return '';
  const [u, d] = s.split('@');
  const b = (u || '').split(':')[0];
  return d ? `${b}@${d}` : b;
}

async function ehAdminGrupo(sock, from, sender, msg = null) {
  if (!from || !from.endsWith('@g.us')) return true;
  if (msg?.key?.fromMe) return true;
  try {
    const meta = await sock.groupMetadata(from);
    const participants = meta?.participants || [];
    const sNorm = normJid(sender);
    const sNum = limparNum(sender);
    const altPn = msg?.key?.participantPn || msg?.key?.senderPn || '';
    const altNum = limparNum(altPn);

    for (const p of participants) {
      if (p.admin !== 'admin' && p.admin !== 'superadmin') continue;
      const candIds = [p.id, p.lid, p.phoneNumber].filter(Boolean);
      for (const c of candIds) {
        if (normJid(c) === sNorm) return true;
        const cNum = limparNum(c);
        if (cNum && cNum.length >= 8 && (cNum === sNum || (altNum && cNum === altNum))) return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

module.exports = { ehAdminGrupo, limparNum, normJid };
