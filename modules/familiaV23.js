const fs = require('fs');
const path = require('path');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');
const { gerarCardFamiliaV23, gerarCardUniversalAuto } = require('../utils/cardsV23');

const FAM_DIR = path.join(__dirname, '..', 'assets', 'familias_fotos');
if (!fs.existsSync(FAM_DIR)) fs.mkdirSync(FAM_DIR, { recursive: true });

const MORADIAS = [
  { nivel: 1, nome: 'Cabana Aconchegante', minXp: 0,    bonus: 5,  desc: 'Um cantinho de madeira cheio de afeto para começar o legado.' },
  { nivel: 2, nome: 'Casa Parisiense',     minXp: 250,  bonus: 10, desc: 'Casa charmosa com varanda florida perto do Rio Sena.' },
  { nivel: 3, nome: 'Sobrado da House',    minXp: 750,  bonus: 15, desc: 'Dois andares espaçosos, sala de música e jardim iluminado.' },
  { nivel: 4, nome: 'Mansão Real',         minXp: 1800, bonus: 20, desc: 'Mansão luxuosa com piscina, estúdio VIP e salão de festas.' },
  { nivel: 5, nome: 'Castelo Familiar',    minXp: 4000, bonus: 25, desc: 'O ápice do legado: Castelo Lendário com +25% no !diario e XP turbo!' }
];

const ALL_FAMILIA_V23_COMMANDS = [
  'menufamilia', 'criarfamilia', 'entrarfamilia', 'sairfamilia', 'arvorefamilia',
  'moradia', 'cofrefamilia', 'depositarfamilia', 'sacarfamilia', 'dividirheranca', 'almocofamilia',
  'casarfamilia', 'adotarfilhofam', 'conviteneto', 'conviteneta', 'aceitarfamilia',
  'testamento', 'heranca', 'fotofamilia'
];

const convitesFam = new Map(); // alvoJid -> { famId, tipo, deJid, deNome, ts }

function numLimpo(j) { return String(j || '').split('@')[0].split(':')[0].replace(/\D/g, ''); }

function desembrulhar(raw) {
  let m = raw;
  if (!m) return null;
  if (m.ephemeralMessage?.message) m = m.ephemeralMessage.message;
  if (m.viewOnceMessage?.message) m = m.viewOnceMessage.message;
  if (m.viewOnceMessageV2?.message) m = m.viewOnceMessageV2.message;
  return m;
}

async function baixarFotoMsg(msg) {
  const m = desembrulhar(msg.message);
  const quoted = desembrulhar(m?.extendedTextMessage?.contextInfo?.quotedMessage);
  for (const f of [m, quoted].filter(Boolean)) {
    if (f.imageMessage) {
      const stream = await downloadContentFromMessage(f.imageMessage, 'image');
      let buf = Buffer.from([]);
      for await (const c of stream) buf = Buffer.concat([buf, c]);
      return buf;
    }
  }
  return null;
}

function getMoradiaPorXp(xp) {
  let atual = MORADIAS[0];
  for (const m of MORADIAS) {
    if ((xp || 0) >= m.minXp) atual = m;
  }
  const prox = MORADIAS.find(m => m.nivel === atual.nivel + 1) || null;
  const xpPct = prox ? Math.min(100, Math.round((((xp || 0) - atual.minXp) / (prox.minXp - atual.minXp)) * 100)) : 100;
  return { atual, prox, xpPct };
}

function acharFamiliaUsuario(db, userId) {
  for (const [id, fam] of Object.entries(db)) {
    if (fam.lider === userId || (fam.membros || []).some(m => m.id === userId)) {
      return { famId: id, fam };
    }
  }
  return null;
}

/**
 * Sobe XP da Família automaticamente quando membros conversam no grupo!
 */
function registrarInteracaoFamilia(sender) {
  const db = loadDB('familias_v23', {});
  const hit = acharFamiliaUsuario(db, sender);
  if (!hit) return 0;
  hit.fam.xp = (hit.fam.xp || 0) + 6;
  saveDB('familias_v23', db);
  return getMoradiaPorXp(hit.fam.xp).atual.bonus;
}

function getBonusFamiliaUsuario(sender) {
  const db = loadDB('familias_v23', {});
  const hit = acharFamiliaUsuario(db, sender);
  if (!hit) return 0;
  return getMoradiaPorXp(hit.fam.xp || 0).atual.bonus;
}

async function handleFamiliaV23(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_FAMILIA_V23_COMMANDS.includes(cmd)) return false;

  const db = loadDB('familias_v23', {});
  const textoArg = args.join(' ').trim();
  const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
    || msg.message?.extendedTextMessage?.contextInfo?.participant
    || null;

  if (cmd === 'menufamilia') {
    const corpo =
      `👨‍👩‍👧‍👦 SISTEMA DE FAMÍLIA 2.0 · Comunidade\n` +
      `• Criar / Árvore: !criarfamilia <nome> · !arvorefamilia · !fotofamilia (ou remover)\n` +
      `• Moradia Evolutiva: !moradia (Cabana -> Casa -> Sobrado -> Mansão -> Castelo +25%!)\n` +
      `• Cofre & Economia: !cofrefamilia · !depositarfamilia <valor> · !sacarfamilia <valor> · !dividirheranca\n` +
      `• Banquete Diário: !almocofamilia (rende Golds e XP pra família toda!)\n` +
      `• Linhagem: !casarfamilia @ · !adotarfilhofam @ · !conviteneto @ · !conviteneta @ · !aceitarfamilia\n` +
      `• Sucessão: !testamento @membro · !heranca`;
    const card = gerarCardUniversalAuto({ titulo: 'SISTEMA DE FAMÍLIA 2.0', corpo, categoria: 'FAMÍLIA 2.0 · MORADIA & COFRE', cor1: '#1e1b4b', cor2: '#4c0519', accent: '#f472b6' });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('👨‍👩‍👧‍👦 Menu Família 2.0', corpo) } : { text: decorarNatal('Menu Família 2.0', corpo) }, { quoted: msg });
    return true;
  }

  if (cmd === 'criarfamilia') {
    if (acharFamiliaUsuario(db, sender)) {
      await sock.sendMessage(from, { text: decorarNatal('Família 2.0', '◈ Você já faz parte de uma família! Veja em *!moradia* ou *!arvorefamilia* (saia com *!sairfamilia*).') }, { quoted: msg });
      return true;
    }
    const nomeFam = textoArg.slice(0, 28) || `Família ${pushName.split(' ')[0]}`;
    const famId = `fam_${Date.now()}`;
    db[famId] = {
      nome: nomeFam,
      lider: sender,
      liderNome: pushName,
      xp: 0,
      cofre: 0,
      extrato: ['Família fundada!'],
      herdeiro: null,
      fotoPath: null,
      ultimoAlmoco: '',
      membros: [{ id: sender, nome: pushName, papel: 'Fundador(a)' }]
    };
    saveDB('familias_v23', db);
    const card = await gerarCardFamiliaV23({ nomeFamilia: nomeFam, moradiaNome: MORADIAS[0].nome, nivel: 1, xpPct: 0, bonusPct: 5, cofre: 0, membrosCount: 1, liderNome: pushName });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('🏡 Família Fundada!', `✦ *${nomeFam}* criada por *${pushName}*!\n› Conversem no chat para evoluir da *Cabana* até o *Castelo Familiar (+25% !diario)*!`) } : { text: decorarNatal('Família Criada!', `✦ ${nomeFam} criada!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'aceitarfamilia') {
    const conv = convitesFam.get(sender);
    if (!conv || !db[conv.famId]) {
      await sock.sendMessage(from, { text: decorarNatal('Convite de Família', '◈ Você não tem nenhum convite pendente agora!') }, { quoted: msg });
      return true;
    }
    convitesFam.delete(sender);
    const fam = db[conv.famId];
    if (!fam.membros.some(m => m.id === sender)) {
      fam.membros.push({ id: sender, nome: pushName, papel: conv.papel });
      fam.xp = (fam.xp || 0) + 45;
      saveDB('familias_v23', db);
    }
    await sock.sendMessage(from, {
      text: decorarNatal('💖 Bem-vindo(a) à Família!', `✦ @${numLimpo(sender)} entrou oficialmente na *${fam.nome}* como *${conv.papel}*! (+45 XP Familiar!)`),
      mentions: [sender, conv.deJid]
    }, { quoted: msg });
    return true;
  }

  const hit = acharFamiliaUsuario(db, sender);
  if (!hit) {
    await sock.sendMessage(from, { text: decorarNatal('Sem Família Ainda', '◈ Crie a sua com *!criarfamilia NomeDaFamilia* ou aguarde um convite de família!') }, { quoted: msg });
    return true;
  }
  const { famId, fam } = hit;

  if (cmd === 'sairfamilia') {
    fam.membros = fam.membros.filter(m => m.id !== sender);
    if (!fam.membros.length) delete db[famId];
    else if (fam.lider === sender) { fam.lider = fam.membros[0].id; fam.liderNome = fam.membros[0].nome; }
    saveDB('familias_v23', db);
    await sock.sendMessage(from, { text: decorarNatal('Saída de Família', `◈ Você saiu da *${fam.nome}*.`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'moradia' || cmd === 'arvorefamilia') {
    const { atual, prox, xpPct } = getMoradiaPorXp(fam.xp || 0);
    const listaMem = fam.membros.map((m, i) => `${i + 1}. ✦ @${numLimpo(m.id)} — *${m.papel}*`).join('\n');
    const card = await gerarCardFamiliaV23({
      nomeFamilia: fam.nome, moradiaNome: atual.nome, nivel: atual.nivel, xpPct,
      bonusPct: atual.bonus, cofre: fam.cofre || 0, membrosCount: fam.membros.length,
      liderNome: fam.liderNome || pushName, fotoPath: fam.fotoPath
    });
    const cap = decorarNatal(
      `🏡 ${fam.nome} · ${atual.nome}`,
      `✨ _${atual.desc}_\n◈ *Nível:* ${atual.nivel}/5 · *XP:* ${fam.xp || 0}${prox ? `/${prox.minXp} (${prox.nome})` : ' (MÁXIMO!)'}\n` +
      `🎁 *Bônus Passivo:* +${atual.bonus}% no !diario e XP acelerado!\n` +
      `🏦 *Cofre Familiar:* ${(fam.cofre || 0).toLocaleString('pt-BR')} G\n` +
      (fam.herdeiro ? `📜 *Herdeiro em Testamento:* @${numLimpo(fam.herdeiro)}\n` : '') +
      `\n👨‍👩‍👧‍👦 *Árvore Familiar (${fam.membros.length}):*\n${listaMem}`
    );
    const mentions = [...new Set([...fam.membros.map(m => m.id), ...(fam.herdeiro ? [fam.herdeiro] : [])])];
    await sock.sendMessage(from, card ? { image: card, caption: cap, mentions } : { text: cap, mentions }, { quoted: msg });
    return true;
  }

  if (cmd === 'cofrefamilia') {
    const { atual } = getMoradiaPorXp(fam.xp || 0);
    const ext = (fam.extrato || []).slice(-6).reverse().map(e => `• ${e}`).join('\n');
    const corpo = `🏦 Cofre de ${fam.nome}\n💰 Saldo no Cofre: ${(fam.cofre || 0).toLocaleString('pt-BR')} G\n🏡 Moradia: ${atual.nome} (+${atual.bonus}% bônus)\n\n📜 Últimas Movimentações:\n${ext}\n\n› !depositarfamilia <valor> · !sacarfamilia <valor> · !dividirheranca`;
    const card = gerarCardUniversalAuto({ titulo: `Cofre · ${fam.nome}`, corpo, categoria: 'ECONOMIA FAMILIAR 2.0', cor1: '#090d16', cor2: '#3b0764', accent: '#facc15' });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('🏦 Cofre Familiar', corpo) } : { text: decorarNatal('Cofre Familiar', corpo) }, { quoted: msg });
    return true;
  }

  if (cmd === 'depositarfamilia' || cmd === 'sacarfamilia') {
    const valor = parseInt(String(args[0] || '').replace(/\D/g, ''), 10);
    if (!valor || valor <= 0) {
      await sock.sendMessage(from, { text: decorarNatal('Cofre Familiar', `Informe o valor! Ex: *!${cmd} 500*`) }, { quoted: msg });
      return true;
    }
    const gdb = loadDB('golds_vida', {});
    if (!gdb[sender]) gdb[sender] = { id: sender, nome: pushName, carteira: 500, banco: 250, investido: 0, valorCasa: 0 };
    const uG = gdb[sender];

    if (cmd === 'depositarfamilia') {
      const saldoDisp = (uG.carteira || 0) + (uG.banco || 0);
      if (saldoDisp < valor) {
        await sock.sendMessage(from, { text: decorarNatal('Saldo Insuficiente', `◈ Você tem *${saldoDisp.toLocaleString('pt-BR')} G* disponíveis.`) }, { quoted: msg });
        return true;
      }
      if (uG.carteira >= valor) uG.carteira -= valor;
      else { const f = valor - uG.carteira; uG.carteira = 0; uG.banco -= f; }
      fam.cofre = (fam.cofre || 0) + valor;
      fam.xp = (fam.xp || 0) + Math.min(50, Math.floor(valor / 50));
      fam.extrato = [...(fam.extrato || []), `+${valor} G depositado por ${pushName}`].slice(-12);
    } else {
      if ((fam.cofre || 0) < valor) {
        await sock.sendMessage(from, { text: decorarNatal('Cofre Insuficiente', `◈ O cofre tem *${(fam.cofre || 0).toLocaleString('pt-BR')} G*.`) }, { quoted: msg });
        return true;
      }
      fam.cofre -= valor;
      uG.carteira = (uG.carteira || 0) + valor;
      fam.extrato = [...(fam.extrato || []), `-${valor} G sacado por ${pushName}`].slice(-12);
    }
    saveDB('golds_vida', gdb);
    saveDB('familias_v23', db);
    const saldoRest = (uG.carteira || 0) + (uG.banco || 0);
    await sock.sendMessage(from, {
      text: decorarNatal(cmd === 'depositarfamilia' ? '🏦 Depósito Familiar!' : '💸 Saque Familiar!', `✦ Operação de *${valor.toLocaleString('pt-BR')} G* concluída!\n◈ *Cofre da Família:* ${fam.cofre.toLocaleString('pt-BR')} G\n💰 *Seu saldo restante atualizado:* ${saldoRest.toLocaleString('pt-BR')} G`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'dividirheranca') {
    if (fam.lider !== sender && fam.herdeiro !== sender) {
      await sock.sendMessage(from, { text: decorarNatal('Permissão', '◈ Apenas o líder ou herdeiro em testamento pode dividir o cofre!') }, { quoted: msg });
      return true;
    }
    const saldo = fam.cofre || 0;
    if (saldo < fam.membros.length) {
      await sock.sendMessage(from, { text: decorarNatal('Cofre Vazio', '◈ Deposite Golds no cofre com *!depositarfamilia* antes de dividir!') }, { quoted: msg });
      return true;
    }
    const parte = Math.floor(saldo / fam.membros.length);
    fam.cofre = 0;
    const gdb = loadDB('golds_vida', {});
    for (const m of fam.membros) {
      if (!gdb[m.id]) gdb[m.id] = { id: m.id, nome: m.nome, carteira: 500, banco: 250, investido: 0, valorCasa: 0 };
      gdb[m.id].banco = (gdb[m.id].banco || 0) + parte;
    }
    fam.extrato = [...(fam.extrato || []), `Herança dividida: ${parte} G para cada parente`].slice(-12);
    saveDB('golds_vida', gdb);
    saveDB('familias_v23', db);
    await sock.sendMessage(from, {
      text: decorarNatal('💎 Herança Dividida!', `✦ Cada um dos *${fam.membros.length}* membros de *${fam.nome}* recebeu *+${parte.toLocaleString('pt-BR')} G* direto no banco!`),
      mentions: fam.membros.map(m => m.id)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'almocofamilia') {
    const hoje = new Date().toLocaleDateString('pt-BR');
    if (fam.ultimoAlmoco === hoje) {
      await sock.sendMessage(from, { text: decorarNatal('Almoço de Família', '🍽️ A família já fez o banquete diário hoje! Voltem amanhã!') }, { quoted: msg });
      return true;
    }
    fam.ultimoAlmoco = hoje;
    const bonusXp = 90 + fam.membros.length * 25;
    const bonusGolds = 300 + fam.membros.length * 80;
    fam.xp = (fam.xp || 0) + bonusXp;
    fam.cofre = (fam.cofre || 0) + bonusGolds;
    fam.extrato = [...(fam.extrato || []), `Almoço em família (+${bonusGolds} G, +${bonusXp} XP)`].slice(-12);
    saveDB('familias_v23', db);
    await sock.sendMessage(from, {
      text: decorarNatal('🍽️ Banquete Diário da Família!', `✦ *${fam.nome}* se reuniu para um almoço especial!\n🪙 *+${bonusGolds} G* adicionados ao Cofre Familiar!\n✨ *+${bonusXp} XP* para evoluir a *!moradia*!`),
      mentions: fam.membros.map(m => m.id)
    }, { quoted: msg });
    return true;
  }

  if (['casarfamilia', 'adotarfilhofam', 'conviteneto', 'conviteneta', 'entrarfamilia'].includes(cmd)) {
    if (!mentioned || mentioned === sender) {
      await sock.sendMessage(from, { text: decorarNatal('Linhagem Familiar', `Marque a pessoa! Ex: *!${cmd} @membro*`) }, { quoted: msg });
      return true;
    }
    const meuReg = fam.membros.find(m => m.id === sender);
    const ehFilho = meuReg && /filh/i.test(meuReg.papel);
    const papelMap = {
      casarfamilia: ehFilho ? 'Genro / Nora' : 'Cônjuge',
      adotarfilhofam: 'Filho(a)',
      conviteneto: 'Neto',
      conviteneta: 'Neta',
      entrarfamilia: 'Parente'
    };
    const papel = papelMap[cmd];
    convitesFam.set(mentioned, { famId, papel, deJid: sender, deNome: pushName, ts: Date.now() });
    await sock.sendMessage(from, {
      text: decorarNatal('💍 Convite Familiar Enviado!', `✦ *${pushName}* convidou @${numLimpo(mentioned)} para entrar na *${fam.nome}* como *${papel}*!\n› Para aceitar, @${numLimpo(mentioned)} deve digitar *!aceitarfamilia*!`),
      mentions: [mentioned, sender]
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'testamento' || cmd === 'heranca') {
    if (cmd === 'heranca') {
      await sock.sendMessage(from, {
        text: decorarNatal('📜 Testamento & Sucessão', fam.herdeiro ? `✦ Herdeiro oficial nomeado de *${fam.nome}*: @${numLimpo(fam.herdeiro)}\n🏦 Cofre atual: *${(fam.cofre || 0).toLocaleString('pt-BR')} G*` : '◈ Nenhum herdeiro definido ainda! O líder pode nomear com *!testamento @membro*.'),
        mentions: fam.herdeiro ? [fam.herdeiro] : undefined
      }, { quoted: msg });
      return true;
    }
    if (!mentioned) {
      await sock.sendMessage(from, { text: decorarNatal('Testamento', 'Marque seu herdeiro oficial! Ex: *!testamento @membro*') }, { quoted: msg });
      return true;
    }
    fam.herdeiro = mentioned;
    saveDB('familias_v23', db);
    await sock.sendMessage(from, {
      text: decorarNatal('📜 Testamento Registrado!', `✦ @${numLimpo(mentioned)} foi nomeado(a) herdeiro(a) oficial do legado de *${fam.nome}*!`),
      mentions: [mentioned]
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'fotofamilia') {
    if (args[0]?.toLowerCase() === 'remover') {
      fam.fotoPath = null;
      saveDB('familias_v23', db);
      await sock.sendMessage(from, { text: decorarNatal('Foto da Família Removida', '◈ Card da família voltou ao visual padrão!') }, { quoted: msg });
      return true;
    }
    const buf = await baixarFotoMsg(msg);
    if (!buf) {
      await sock.sendMessage(from, { text: decorarNatal('Foto da Família', 'Envie ou *responda uma imagem* com *!fotofamilia* (ou use *!fotofamilia remover*)!') }, { quoted: msg });
      return true;
    }
    const dest = path.join(FAM_DIR, `${famId}.jpg`);
    fs.writeFileSync(dest, buf);
    fam.fotoPath = dest;
    saveDB('familias_v23', db);
    await sock.sendMessage(from, { text: decorarNatal('📸 Foto da Família Salva!', '✦ Veja o novo card da sua família com *!moradia*!') }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = { handleFamiliaV23, registrarInteracaoFamilia, getBonusFamiliaUsuario, ALL_FAMILIA_V23_COMMANDS };
