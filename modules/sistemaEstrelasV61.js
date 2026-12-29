const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, barraProgresso } = require('../utils/natal');
const { verificarAdmin } = require('./personalizar');
const { resolverJidUnificado, resolverNomeLimpo } = require('../utils/jidResolver');

const ALL_ESTRELAS_V61_COMMANDS = [
  'ativarestrelas', 'desativarestrelas',
  'resetgoldsgeral', 'resetargolds', 'zerargolds',
  'sistemaestrelas', 'estrelasinfo',
  'minhasestrelas', 'saldoestrelas', 'estrelas',
  'lojarestrelas', 'recompensas', 'tabelaestrelas',
  'resgatarestrela', 'resgatarrecompensa', 'trocarestrelas',
  'rankestrelas', 'topestrelas', 'rankingestrelas',
  'presenca', 'checkin',
  'darestrela', 'addestrela', 'addestrelas', 'premiarestrela',
  'tirarestrela', 'remestrela', 'removerestrela',
  'pedidosestrelas', 'entregarpremio', 'resetestrelasmes'
];

const COMANDOS_ECONOMIA_SUBSTITUIDOS = new Set([
  'carteira', 'banco', 'saldo', 'golds', 'gold',
  'diario', 'daily',
  'pix', 'transferir', 'doargolds',
  'ranking', 'rankdinheiro', 'rankingdinheiro', 'topricos', 'topriqueza',
  'addgolds', 'adddinheiro', 'dardinheiro', 'remgolds', 'removerdinheiro', 'tirardinheiro'
]);

const TABELA_RECOMPENSAS_YANG = [
  { id: 1, key: 'icon',       nome: 'Icon do personagem',      valor: 40,  icone: '🖼️' },
  { id: 2, key: 'banner',     nome: 'Banner do personagem',    valor: 65,  icone: '🌅' },
  { id: 3, key: 'packfig',    nome: 'Pack de figurinhas',      valor: 80,  icone: '🎨' },
  { id: 4, key: 'design',     nome: 'Design personalizado',    valor: 110, icone: '✨' },
  { id: 5, key: 'habilidade', nome: 'Nova habilidade',         valor: 120, icone: '⚡' },
  { id: 6, key: 'cenario',    nome: 'Decidir cenário novo',    valor: 130, icone: '🏝️' },
  { id: 7, key: 'game',       nome: 'Decidir game novo',       valor: 150, icone: '🎮' },
  { id: 8, key: 'evolucao',   nome: 'Nova evolução de poder',  valor: 180, icone: '🦋' },
  { id: 9, key: 'packfa',     nome: 'Pack de fã exclusivo',    valor: 220, icone: '👑' }
];

const TEXTO_OFICIAL_YANG_HOUSE =
`୨ৎ 𓂃 ࣪˖ 𝐒𝐈𝐒𝐓𝐄𝐌𝐀 𝐃𝐄 𝐄𝐒𝐓𝐑𝐄𝐋𝐀𝐒 — YANG HOUSE ☯

*_O sistema de estrelas é uma forma de reconhecimento e recompensa aos membros da Yang House. Através de atividades, RPGs, interações, jogos, presença e eventos, cada membro acumula estrelas conforme sua participação._*

\`✦ 𝐂𝐎𝐌𝐎 𝐅𝐔𝐍𝐂𝐈𝐎𝐍𝐀?\`

*Cada atividade pode oferecer uma quantidade de estrelas, divididas em categorias como:*

- ⭐ Participação *(+1 ⭐ a cada 20 msgs/RP no chat, !trabalhar, !rotina, !minerar)*.
- 🌟 Destaque *(vencer !batalhavida +3 ⭐, !arenapet +2 ⭐, duelos D20 +2 ⭐ ou destaque de ADM)*.
- ✦ Presença *(!presenca / !diario: +2 ⭐ por dia + bônus de +5 ⭐ a cada 7 dias!)*.
- ♡ Atividades especiais e eventos *(derrotar Akumatizado +4 ⭐, eventos da House +5 a +15 ⭐)*.

*_No final de cada mês acontece o Ranking de Estrelas, apresentando os cinco membros com maior pontuação (Top 1 ao Top 5), seus nomes e o total acumulado durante o mês._*

\`✦ 𝐑𝐄𝐂𝐎𝐌𝐏𝐄𝐍𝐒𝐀𝐒\`

_*As estrelas acumuladas podem ser trocadas por benefícios exclusivos dentro da comunidade. Cada recompensa possui um custo específico, e o membro precisa ter a quantidade necessária para resgatá-la.*_

\`𝐓𝐀𝐁𝐄𝐋𝐀 𝐃𝐄 𝐑𝐄𝐂𝐎𝐌𝐏𝐄𝐍𝐒𝐀𝐒\`

*Recompensa | Valor*

- 1. Icon do personagem | *40 ⭐*
- 2. Banner do personagem | *65 ⭐*
- 3. Pack de figurinhas | *80 ⭐*
- 4. Design personalizado | *110 ⭐*
- 5. Nova habilidade | *120 ⭐*
- 6. Decidir cenário novo | *130 ⭐*
- 7. Decidir game novo | *150 ⭐*
- 8. Nova evolução de poder | *180 ⭐*
- 9. Pack de fã exclusivo | *220 ⭐*

*_♡ 𝐈𝐌𝐏𝐎𝐑𝐓𝐀𝐍𝐓𝐄: O Pack de Fã é a recompensa mais especial, incluindo vídeos, fotos, GIFs, informações e conteúdos exclusivos do personagem ocupado pelo membro._*

*_As estrelas são uma moeda de reconhecimento: quanto mais o membro participa e contribui com a Yang House, mais oportunidades tem de conquistar benefícios exclusivos!_*

› *Comandos:* *!presenca* · *!minhasestrelas* · *!lojarestrelas* · *!resgatarestrela <1..9>* · *!rankestrelas* · *!menuvida*`;

function getMesAtualKey() { return new Date().toISOString().slice(0, 7); }
function getDbEstrelas() { return loadDB('estrelas_yang_v61', { gruposAtivos: {}, usuarios: {}, pedidos: [], resetV62Aplicado: false }); }
function salvarDbEstrelas(db) { saveDB('estrelas_yang_v61', db); }

function estrelasAtivasNoGrupo(groupJid) {
  if (!groupJid) return false;
  const db = getDbEstrelas();
  return Boolean(db.gruposAtivos && db.gruposAtivos[groupJid]);
}

function getPerfilEstrela(db, groupJid, userId, nome) {
  const unif = resolverJidUnificado(userId) || userId;
  const chave = `${groupJid}::${unif}`;
  const mesAtual = getMesAtualKey();
  if (!db.usuarios[chave]) {
    db.usuarios[chave] = {
      groupJid, id: unif, nome: nome || 'Membro',
      saldo: 0, totalMes: 0, mesRef: mesAtual, totalHistorico: 0,
      streak: 0, ultimoCheckinDia: '', ultimoTrabalhoTs: 0,
      msgsContagem: 0, ultimoGanhoMsgTs: 0,
      categorias: { participacao: 0, destaque: 0, presenca: 0, evento: 0 },
      itens: []
    };
  }
  const u = db.usuarios[chave];
  if (nome && nome !== 'Membro' && nome !== 'Visitante') u.nome = nome;
  if (u.mesRef !== mesAtual) { u.mesRef = mesAtual; u.totalMes = 0; }
  return u;
}

function sincronizarVidaComEstrelas(groupJid, userId, nome, vidaObj) {
  if (!estrelasAtivasNoGrupo(groupJid) || !vidaObj) return false;
  const db = getDbEstrelas();
  const est = getPerfilEstrela(db, groupJid, userId, nome);
  vidaObj.carteira = Math.max(0, Math.round(Number(est.saldo) || 0));
  vidaObj.banco = 0;
  return true;
}

function salvarSaldoVidaParaEstrelas(groupJid, userId, nome, novoSaldoTotal, categoria = 'participacao') {
  if (!estrelasAtivasNoGrupo(groupJid)) return false;
  const db = getDbEstrelas();
  const est = getPerfilEstrela(db, groupJid, userId, nome);
  const anterior = Math.max(0, Math.round(Number(est.saldo) || 0));
  const novo = Math.max(0, Math.round(Number(novoSaldoTotal) || 0));
  const diff = novo - anterior;
  est.saldo = novo;
  if (diff > 0) {
    est.totalMes += diff;
    est.totalHistorico += diff;
    if (!est.categorias) est.categorias = { participacao: 0, destaque: 0, presenca: 0, evento: 0 };
    const catK = ['participacao', 'destaque', 'presenca', 'evento'].includes(categoria) ? categoria : 'participacao';
    est.categorias[catK] = (est.categorias[catK] || 0) + diff;
  }
  salvarDbEstrelas(db);
  return true;
}

function sincronizarEstrelaParaVida(userId, novoSaldo) {
  try {
    const gdb = loadDB('golds_vida', {});
    const unif = resolverJidUnificado(userId) || userId;
    for (const k of [userId, unif]) {
      if (gdb[k]) {
        gdb[k].carteira = Math.max(0, Math.round(Number(novoSaldo) || 0));
        gdb[k].banco = 0;
      }
    }
    saveDB('golds_vida', gdb);
  } catch {}
}

function resetarGoldsGeral(incluirBens = false) {
  const gdb = loadDB('golds_vida', {});
  let totalContas = 0;
  for (const [k, u] of Object.entries(gdb)) {
    if (!u || typeof u !== 'object') continue;
    u.carteira = 0;
    u.banco = 0;
    u.investido = 0;
    u.divida = 0;
    u.salario = Math.min(Number(u.salario || 2), 16);
    if (u.salario > 16 || u.salario < 2) u.salario = 2;
    u.extrato = ['🔄 Economia reiniciada na Era Estrelas (v62)'];
    if (incluirBens) {
      u.casa = 'Quarto Alugado';
      u.valorCasa = 0;
      u.moveis = [];
      u.veiculos = [];
      u.empresas = [];
      u.itens = [];
      u.viagens = [];
      u.emprego = 'Estagiário Iniciante';
      u.nivelCargo = 1;
      u.estudos = 0;
      u.fama = 0;
    }
    gdb[k] = u;
    totalContas++;
  }
  saveDB('golds_vida', gdb);
  return totalContas;
}

function garantirResetGoldsV62UmaVez() {
  const db = getDbEstrelas();
  if (db.resetV62Aplicado) return false;
  const n = resetarGoldsGeral(false);
  db.resetV62Aplicado = true;
  db.resetV62Em = Date.now();
  salvarDbEstrelas(db);
  console.log(`⭐ [V62 RESET GOLDS] Reset único aplicado em ${n} conta(s) antigas de Golds!`);
  return true;
}

function aplicarMascaraEstrelasTexto(chatJid, texto) {
  if (!texto || typeof texto !== 'string' || !estrelasAtivasNoGrupo(chatJid)) return texto;
  return texto
    .replace(/(?<![!/.a-zA-Z0-9_])Golds\b/g, 'Estrelas ⭐')
    .replace(/(?<![!/.a-zA-Z0-9_])GOLDS\b/g, 'ESTRELAS ⭐')
    .replace(/(?<![!/.a-zA-Z0-9_])golds\b/g, 'estrelas ⭐')
    .replace(/(?<![!/.a-zA-Z0-9_])Gold\b/g, 'Estrela ⭐')
    .replace(/(?<![!/.a-zA-Z0-9_])GOLD\b/g, 'ESTRELA ⭐')
    .replace(/(\d[\d.]*)\s*G\b/g, '$1 ⭐');
}

function adicionarEstrelasGrupo(groupJid, userId, nome, qtd, categoria = 'participacao') {
  if (!estrelasAtivasNoGrupo(groupJid)) return null;
  const val = Math.max(1, Math.round(Number(qtd) || 1));
  const db = getDbEstrelas();
  const u = getPerfilEstrela(db, groupJid, userId, nome);
  u.saldo += val; u.totalMes += val; u.totalHistorico += val;
  if (!u.categorias) u.categorias = { participacao: 0, destaque: 0, presenca: 0, evento: 0 };
  const catK = ['participacao', 'destaque', 'presenca', 'evento'].includes(categoria) ? categoria : 'participacao';
  u.categorias[catK] = (u.categorias[catK] || 0) + val;
  salvarDbEstrelas(db);
  sincronizarEstrelaParaVida(userId, u.saldo);
  return u;
}

function registrarParticipacaoEstrelaMsg(groupJid, sender, pushName, texto) {
  if (!groupJid || !groupJid.endsWith('@g.us') || !estrelasAtivasNoGrupo(groupJid)) return null;
  if (!texto || texto.trim().length < 4 || /^[!/.]/.test(texto.trim())) return null;
  const db = getDbEstrelas();
  const u = getPerfilEstrela(db, groupJid, sender, resolverNomeLimpo(sender, pushName));
  u.msgsContagem = (u.msgsContagem || 0) + 1;
  const agora = Date.now();
  if (u.msgsContagem >= 20 && (agora - (u.ultimoGanhoMsgTs || 0) > 8 * 60 * 1000)) {
    u.msgsContagem = 0; u.ultimoGanhoMsgTs = agora;
    u.saldo += 1; u.totalMes += 1; u.totalHistorico += 1;
    u.categorias.participacao = (u.categorias.participacao || 0) + 1;
    salvarDbEstrelas(db);
    sincronizarEstrelaParaVida(sender, u.saldo);
    return { ganhou: 1, saldo: u.saldo };
  }
  if (u.msgsContagem % 5 === 0) salvarDbEstrelas(db);
  return null;
}

function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim(); }

async function interceptarEconomiaEstrelas(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!estrelasAtivasNoGrupo(from) || !COMANDOS_ECONOMIA_SUBSTITUIDOS.has(cmd)) return false;
  const nome = resolverNomeLimpo(sender, pushName);
  const db = getDbEstrelas();
  const u = getPerfilEstrela(db, from, sender, nome);

  if (['carteira', 'banco', 'saldo', 'golds', 'gold'].includes(cmd)) {
    const prox = TABELA_RECOMPENSAS_YANG.find(r => r.valor > u.saldo) || TABELA_RECOMPENSAS_YANG[TABELA_RECOMPENSAS_YANG.length - 1];
    const prog = barraProgresso(Math.min(u.saldo, prox.valor), prox.valor, 10);
    await sock.sendMessage(from, {
      text: decorarNatal(
        `⭐ Estrelas · ${u.nome}`,
        `☯ *Modo Estrelas — Yang House Ativo!*\n\n` +
        `⭐ *Saldo Atual:* *${u.saldo} ⭐*\n` +
        `🏆 *Acumulado no Mês:* *${u.totalMes} ⭐*\n` +
        `🔥 *Sequência de Presença:* *${u.streak} dia(s)*\n` +
        `🎯 *Próxima Recompensa:* ${prox.icone} *${prox.nome}* (${prox.valor} ⭐)\n` +
        `📊 ${prog}\n\n` +
        `📂 *Categorias:* ⭐ Part: ${u.categorias.participacao || 0} · 🌟 Dest: ${u.categorias.destaque || 0} · ✦ Pres: ${u.categorias.presenca || 0} · ♡ Ev: ${u.categorias.evento || 0}\n` +
        `› Vida Virtual: *!minhavida* · Loja Vida: *!vidaloja* · Prêmios House: *!lojarestrelas* · Check-in: *!presenca*`
      )
    }, { quoted: msg });
    return true;
  }

  if (['diario', 'daily'].includes(cmd)) return await handleSistemaEstrelasV61('presenca', ctx);

  if (['pix', 'transferir', 'doargolds'].includes(cmd)) {
    const m = msg.message?.ephemeralMessage?.message || msg.message;
    const alvoJid = m?.extendedTextMessage?.contextInfo?.mentionedJid?.[0] || m?.extendedTextMessage?.contextInfo?.participant;
    const qtd = parseInt(args.find(a => /^\d+$/.test(a)), 10) || 0;
    if (!alvoJid || qtd < 1) { await sock.sendMessage(from, { text: decorarNatal('⭐ Transferir Estrelas', 'Use: *!pix @pessoa 5*') }, { quoted: msg }); return true; }
    if (u.saldo < qtd) { await sock.sendMessage(from, { text: decorarNatal('⭐ Saldo Insuficiente', `Você tem *${u.saldo} ⭐* e tentou enviar *${qtd} ⭐*.`) }, { quoted: msg }); return true; }
    const dest = getPerfilEstrela(db, from, alvoJid, resolverNomeLimpo(alvoJid, 'Membro'));
    u.saldo -= qtd; dest.saldo += qtd;
    salvarDbEstrelas(db);
    sincronizarEstrelaParaVida(sender, u.saldo);
    sincronizarEstrelaParaVida(alvoJid, dest.saldo);
    await sock.sendMessage(from, { text: decorarNatal('⭐ Transferência de Estrelas!', `✨ *${u.nome}* enviou *${qtd} ⭐* para @${alvoJid.split('@')[0]}!\n▸ Seu saldo: *${u.saldo} ⭐* · Saldo dele(a): *${dest.saldo} ⭐*`), mentions: [sender, alvoJid] }, { quoted: msg });
    return true;
  }

  if (['ranking', 'rankdinheiro', 'rankingdinheiro', 'topricos', 'topriqueza'].includes(cmd)) return await handleSistemaEstrelasV61('rankestrelas', ctx);
  if (['addgolds', 'adddinheiro', 'dardinheiro'].includes(cmd)) return await handleSistemaEstrelasV61('darestrela', ctx);
  if (['remgolds', 'removerdinheiro', 'tirardinheiro'].includes(cmd)) return await handleSistemaEstrelasV61('tirarestrela', ctx);
  return false;
}

async function handleSistemaEstrelasV61(cmd, ctx) {
  if (!ALL_ESTRELAS_V61_COMMANDS.includes(cmd)) return false;
  const { sock, from, msg, sender, pushName, args } = ctx;
  const ehGrupo = from.endsWith('@g.us');
  const nome = resolverNomeLimpo(sender, pushName);
  const db = getDbEstrelas();

  if (['resetgoldsgeral', 'resetargolds', 'zerargolds'].includes(cmd)) {
    if (ehGrupo && !(await verificarAdmin(sock, from, sender, msg))) {
      await sock.sendMessage(from, { text: decorarNatal('🔒 Somente ADMs', 'Apenas administradores podem resetar a economia de todos!') }, { quoted: msg });
      return true;
    }
    const incluirBens = /^(tudo|total|all|vida)$/i.test(String(args[0] || '').trim());
    const nContas = resetarGoldsGeral(incluirBens);
    await sock.sendMessage(from, {
      text: decorarNatal(
        '🔄 Economia Resetada com Sucesso!',
        `✅ *${nContas} conta(s)* tiveram os saldos antigos zerados!\n` +
        (incluirBens ? `🏠 _Casas, veículos, empresas e empregos também foram reiniciados do zero._\n` : `🏠 _Saldos antigos zerados; para zerar também imóveis e empregos use *!resetgoldsgeral tudo*._\n`) +
        `⭐ _Agora todo mundo começa justo na economia de Estrelas!_`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'ativarestrelas' || cmd === 'desativarestrelas') {
    if (ehGrupo && !(await verificarAdmin(sock, from, sender, msg))) {
      await sock.sendMessage(from, { text: decorarNatal('🔒 Somente ADMs', 'Apenas administradores podem ativar/desativar o Sistema de Estrelas!') }, { quoted: msg });
      return true;
    }
    const ligar = cmd === 'ativarestrelas';
    db.gruposAtivos[from] = ligar;
    salvarDbEstrelas(db);
    await sock.sendMessage(from, {
      text: ligar
        ? `${TEXTO_OFICIAL_YANG_HOUSE}\n\n✅ *ATIVADO NESTE GRUPO!* Todo o sistema de economia, Vida Virtual, loja e rankings agora usa *Estrelas ⭐* com preços reduzidos!\n› ADMs podem dar estrelas a membros ou a si mesmos com *!darestrela @pessoa 10* ou *!darestrela 10*!`
        : decorarNatal('🪙 Modo Padrão Restaurado', 'O Sistema de Estrelas foi desativado neste grupo! *(As estrelas acumuladas continuam salvas caso reative com !ativarestrelas.)*')
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'sistemaestrelas' || cmd === 'estrelasinfo') {
    const st = estrelasAtivasNoGrupo(from) ? '✅ ATIVO neste grupo' : '⏳ Desativado (um ADM pode ligar com *!ativarestrelas*)';
    await sock.sendMessage(from, { text: `${TEXTO_OFICIAL_YANG_HOUSE}\n\n📌 *Status:* ${st}` }, { quoted: msg });
    return true;
  }

  if (!estrelasAtivasNoGrupo(from)) {
    await sock.sendMessage(from, { text: decorarNatal('⭐ Sistema de Estrelas Desativado', 'Para ativar o Sistema de Estrelas da Yang House neste grupo, um ADM deve enviar: *!ativarestrelas*\n› Ver regras e tabela: *!sistemaestrelas*') }, { quoted: msg });
    return true;
  }

  const u = getPerfilEstrela(db, from, sender, nome);

  if (cmd === 'presenca' || cmd === 'checkin') {
    const hoje = new Date().toISOString().slice(0, 10);
    if (u.ultimoCheckinDia === hoje) {
      await sock.sendMessage(from, { text: decorarNatal('✦ Presença já Marcada!', `Você já garantiu suas estrelas de presença hoje, *${u.nome}*!\n⭐ *Saldo:* *${u.saldo} ⭐* · 🔥 *Sequência:* *${u.streak} dia(s)*`) }, { quoted: msg });
      return true;
    }
    const ontem = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    u.streak = u.ultimoCheckinDia === ontem ? (u.streak || 0) + 1 : 1;
    u.ultimoCheckinDia = hoje;
    const bonusSemana = u.streak % 7 === 0 ? 5 : 0;
    const ganho = 2 + bonusSemana;
    u.saldo += ganho; u.totalMes += ganho; u.totalHistorico += ganho;
    u.categorias.presenca = (u.categorias.presenca || 0) + ganho;
    salvarDbEstrelas(db);
    sincronizarEstrelaParaVida(sender, u.saldo);
    await sock.sendMessage(from, {
      text: decorarNatal('✦ Presença Confirmada · Yang House', `⭐ *${u.nome}* marcou presença hoje e ganhou *+${ganho} ⭐*!` + (bonusSemana ? `\n🎉 *BÔNUS DE 7 DIAS SEGUIDOS (+5 ⭐ inclusos)!*` : '') + `\n🔥 *Sequência:* *${u.streak} dia(s)*\n⭐ *Saldo:* *${u.saldo} ⭐*  |  🏆 *Mês:* *${u.totalMes} ⭐*`)
    }, { quoted: msg });
    return true;
  }

  if (['minhasestrelas', 'saldoestrelas', 'estrelas'].includes(cmd)) return await interceptarEconomiaEstrelas('carteira', ctx);

  if (['lojarestrelas', 'recompensas', 'tabelaestrelas'].includes(cmd)) {
    const linhas = TABELA_RECOMPENSAS_YANG.map(r => `${u.saldo >= r.valor ? '✅' : '🔒'} *${r.id}.* ${r.icone} *${r.nome}* — *${r.valor} ⭐*`).join('\n');
    await sock.sendMessage(from, { text: decorarNatal('✦ Tabela de Recompensas · Yang House ☯', `${linhas}\n\n♡ _O Pack de Fã Exclusivo (220 ⭐) inclui vídeos, fotos, GIFs, informações e conteúdos exclusivos do seu personagem!_\n\n⭐ *Seu saldo:* *${u.saldo} ⭐*\n› Resgatar: *!resgatarestrela <1..9>* · Loja da Vida Virtual: *!vidaloja*`) }, { quoted: msg });
    return true;
  }

  if (['resgatarestrela', 'resgatarrecompensa', 'trocarestrelas'].includes(cmd)) {
    const q = norm(args.join(' '));
    const rec = TABELA_RECOMPENSAS_YANG.find(r => String(r.id) === q || r.key === q || norm(r.nome).includes(q));
    if (!rec) { await sock.sendMessage(from, { text: decorarNatal('✦ Resgatar Recompensa', 'Use *!resgatarestrela <1..9>*! Veja a lista em *!lojarestrelas*.') }, { quoted: msg }); return true; }
    if (u.saldo < rec.valor) { await sock.sendMessage(from, { text: decorarNatal('🔒 Estrelas Insuficientes', `${rec.icone} *${rec.nome}* custa *${rec.valor} ⭐*. Você tem *${u.saldo} ⭐* (faltam *${rec.valor - u.saldo} ⭐*).`) }, { quoted: msg }); return true; }
    u.saldo -= rec.valor;
    const pedId = `YH${String((db.pedidos || []).length + 1).padStart(3, '0')}`;
    db.pedidos = db.pedidos || [];
    db.pedidos.push({ id: pedId, groupJid: from, userId: u.id, nome: u.nome, recompensa: rec.nome, valor: rec.valor, status: 'pendente', em: Date.now() });
    salvarDbEstrelas(db);
    sincronizarEstrelaParaVida(sender, u.saldo);
    await sock.sendMessage(from, { text: decorarNatal(`🎉 Recompensa Resgatada! (${pedId})`, `✨ *${u.nome}* resgatou ${rec.icone} *${rec.nome}* por *${rec.valor} ⭐*!\n⭐ *Saldo restante:* *${u.saldo} ⭐*\n📌 *Código:* \`${pedId}\` — ADMs veem em *!pedidosestrelas* e concluem com *!entregarpremio ${pedId}*!`) }, { quoted: msg });
    return true;
  }

  if (['rankestrelas', 'topestrelas', 'rankingestrelas'].includes(cmd)) {
    const mes = getMesAtualKey();
    const membros = Object.values(db.usuarios || {}).filter(x => x.groupJid === from && x.mesRef === mes && (x.totalMes || 0) > 0).sort((a, b) => (b.totalMes || 0) - (a.totalMes || 0)).slice(0, 5);
    if (!membros.length) { await sock.sendMessage(from, { text: decorarNatal(`🏆 Ranking de Estrelas (${mes})`, 'Ainda ninguém pontuou este mês! Use *!presenca* (+2 ⭐) para estrear o Top 5!') }, { quoted: msg }); return true; }
    const medalhas = ['🥇 Top 1', '🥈 Top 2', '🥉 Top 3', '🌟 Top 4', '⭐ Top 5'];
    const linhas = membros.map((m, i) => `${medalhas[i]} — *${m.nome}*: *${m.totalMes} ⭐* _(saldo: ${m.saldo} ⭐)_`).join('\n');
    await sock.sendMessage(from, { text: decorarNatal(`🏆 Ranking Mensal de Estrelas · Yang House (${mes})`, `${linhas}\n\n_Top 1 ao Top 5 com maior pontuação acumulada no mês!_`) }, { quoted: msg });
    return true;
  }

  if (ehGrupo && !(await verificarAdmin(sock, from, sender, msg))) {
    await sock.sendMessage(from, { text: decorarNatal('🔒 Somente ADMs', 'Apenas administradores da Yang House podem gerenciar estrelas e entregas!') }, { quoted: msg });
    return true;
  }

  if (['darestrela', 'addestrela', 'addestrelas', 'premiarestrela'].includes(cmd)) {
    const m = msg.message?.ephemeralMessage?.message || msg.message;
    const mencionado = m?.extendedTextMessage?.contextInfo?.mentionedJid?.[0] || m?.extendedTextMessage?.contextInfo?.participant || null;
    const qtd = parseInt(args.find(a => /^\d+$/.test(a)), 10) || 0;
    if (qtd < 1) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          '🌟 Adicionar Estrelas (ADM)',
          `ADMs podem adicionar estrelas tanto para membros quanto na *própria conta*!\n\n` +
          `▸ *Para um membro:* *!darestrela @pessoa 10 destaque ótimo RP!*\n` +
          `▸ *Para você mesmo (ADM):* *!darestrela 10* ou *!darestrela eu 10*\n` +
          `▸ *Categorias:* \`participacao\`, \`destaque\`, \`presenca\`, \`evento\``
        )
      }, { quoted: msg });
      return true;
    }
    const alvoJid = mencionado || sender;
    const resto = args.filter(a => !a.startsWith('@') && !/^\d+$/.test(a) && !/^(eu|mim|me)$/i.test(a));
    const catCand = norm(resto[0] || '');
    const cat = ['participacao', 'destaque', 'presenca', 'evento'].includes(catCand) ? catCand : 'destaque';
    const motivo = (cat === catCand ? resto.slice(1) : resto).join(' ').trim() || 'reconhecimento ADM · Yang House';
    const dest = getPerfilEstrela(db, from, alvoJid, alvoJid === sender ? nome : resolverNomeLimpo(alvoJid, 'Membro'));
    dest.saldo += qtd; dest.totalMes += qtd; dest.totalHistorico += qtd; dest.categorias[cat] = (dest.categorias[cat] || 0) + qtd;
    salvarDbEstrelas(db);
    sincronizarEstrelaParaVida(alvoJid, dest.saldo);
    await sock.sendMessage(from, {
      text: decorarNatal('🌟 Estrelas Adicionadas!', `✨ @${alvoJid.split('@')[0]} recebeu *+${qtd} ⭐* (*${cat}*)!\n📝 *Motivo:* _${motivo}_\n⭐ *Novo saldo:* *${dest.saldo} ⭐* · 🏆 *No mês:* *${dest.totalMes} ⭐*`),
      mentions: [alvoJid]
    }, { quoted: msg });
    return true;
  }

  if (['tirarestrela', 'remestrela', 'removerestrela'].includes(cmd)) {
    const m = msg.message?.ephemeralMessage?.message || msg.message;
    const mencionado = m?.extendedTextMessage?.contextInfo?.mentionedJid?.[0] || m?.extendedTextMessage?.contextInfo?.participant || null;
    const qtd = parseInt(args.find(a => /^\d+$/.test(a)), 10) || 0;
    if (qtd < 1) {
      await sock.sendMessage(from, { text: decorarNatal('⭐ Remover Estrelas (ADM)', 'Use: *!tirarestrela @pessoa 5* ou *!tirarestrela 5* (da própria conta)') }, { quoted: msg });
      return true;
    }
    const alvoJid = mencionado || sender;
    const dest = getPerfilEstrela(db, from, alvoJid, alvoJid === sender ? nome : resolverNomeLimpo(alvoJid, 'Membro'));
    dest.saldo = Math.max(0, dest.saldo - qtd); dest.totalMes = Math.max(0, dest.totalMes - qtd);
    salvarDbEstrelas(db);
    sincronizarEstrelaParaVida(alvoJid, dest.saldo);
    await sock.sendMessage(from, { text: decorarNatal('⭐ Estrelas Ajustadas', `Removidas *${qtd} ⭐* de @${alvoJid.split('@')[0]}.\n▸ *Novo saldo:* *${dest.saldo} ⭐*`), mentions: [alvoJid] }, { quoted: msg });
    return true;
  }

  if (cmd === 'pedidosestrelas') {
    const pends = (db.pedidos || []).filter(p => p.groupJid === from && p.status === 'pendente');
    const txt = pends.length ? pends.map(p => `• \`${p.id}\` — *${p.nome}*: *${p.recompensa}* (${p.valor} ⭐)`).join('\n') + `\n\n› Marcar entregue: *!entregarpremio <código>*` : 'Nenhum resgate pendente neste grupo!';
    await sock.sendMessage(from, { text: decorarNatal('📦 Resgates Pendentes · Yang House', txt) }, { quoted: msg });
    return true;
  }

  if (cmd === 'entregarpremio') {
    const cod = String(args[0] || '').toUpperCase().trim();
    const ped = (db.pedidos || []).find(p => p.groupJid === from && p.id === cod && p.status === 'pendente');
    if (!ped) { await sock.sendMessage(from, { text: decorarNatal('📦 Pedido não Encontrado', 'Confira em *!pedidosestrelas*.') }, { quoted: msg }); return true; }
    ped.status = 'entregue'; ped.entregueEm = Date.now(); salvarDbEstrelas(db);
    await sock.sendMessage(from, { text: decorarNatal('✅ Recompensa Entregue!', `🎉 Pedido \`${ped.id}\` (*${ped.recompensa}* para *${ped.nome}*) marcado como entregue!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'resetestrelasmes') {
    for (const uReg of Object.values(db.usuarios || {})) if (uReg.groupJid === from) { uReg.totalMes = 0; uReg.mesRef = getMesAtualKey(); }
    salvarDbEstrelas(db);
    await sock.sendMessage(from, { text: decorarNatal('🔄 Ranking Mensal Zerado!', 'A pontuação do Top 5 foi reiniciada para o novo mês *(os saldos acumulados continuam salvos!)*') }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = {
  ALL_ESTRELAS_V61_COMMANDS,
  TABELA_RECOMPENSAS_YANG,
  estrelasAtivasNoGrupo,
  getPerfilEstrela,
  sincronizarVidaComEstrelas,
  salvarSaldoVidaParaEstrelas,
  sincronizarEstrelaParaVida,
  resetarGoldsGeral,
  garantirResetGoldsV62UmaVez,
  aplicarMascaraEstrelasTexto,
  adicionarEstrelasGrupo,
  registrarParticipacaoEstrelaMsg,
  interceptarEconomiaEstrelas,
  handleSistemaEstrelasV61
};
