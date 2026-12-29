const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, barraProgresso } = require('../utils/natal');
const { verificarAdmin } = require('./personalizar');
const { resolverJidUnificado, resolverNomeLimpo } = require('../utils/jidResolver');

const ALL_ESTRELAS_V61_COMMANDS = [
  'ativarestrelas', 'desativarestrelas', 'sistemaestrelas', 'estrelasinfo',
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
  'carteira', 'banco', 'saldo', 'golds', 'gold', 'vida',
  'trabalhar', 'diario', 'daily', 'minerar', 'pescar', 'cacar', 'explorar',
  'pix', 'transferir', 'doargolds', 'ranking', 'rankdinheiro', 'rankingdinheiro', 'topricos', 'topriqueza',
  'loja', 'comprar', 'lojacivilizacao', 'catalogogolds', 'addgolds', 'adddinheiro', 'dardinheiro'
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

const LOJA_BARATA_ESTRELAS = [
  { id: 1, key: 'agua',      nome: 'Água de Coco Solar 🥥',     valor: 2 },
  { id: 2, key: 'churrasco', nome: 'Espetinho de Churrasco 🍖', valor: 3 },
  { id: 3, key: 'cookie',    nome: 'Cookie Mágico de Kwami 🍪', valor: 4 },
  { id: 4, key: 'caixa',     nome: 'Caixa Surpresa Solar 🎁',   valor: 8 },
  { id: 5, key: 'vipdia',    nome: 'Destaque VIP no Chat 🌟',   valor: 12 }
];

const TEXTO_OFICIAL_YANG_HOUSE =
`୨ৎ 𓂃 ࣪˖ 𝐒𝐈𝐒𝐓𝐄𝐌𝐀 𝐃𝐄 𝐄𝐒𝐓𝐑𝐄𝐋𝐀𝐒 — YANG HOUSE ☯

*_O sistema de estrelas é uma forma de reconhecimento e recompensa aos membros da Yang House. Através de atividades, RPGs, interações, jogos, presença e eventos, cada membro acumula estrelas conforme sua participação._*

\`✦ 𝐂𝐎𝐌𝐎 𝐅𝐔𝐍𝐂𝐈𝐎𝐍𝐀?\`

*Cada atividade pode oferecer uma quantidade de estrelas, divididas em categorias como:*

- ⭐ Participação *(+1 ⭐ a cada 20 msgs/RP no chat, !trabalhar/+1 a 2 ⭐, !minerar/+1 ⭐)*.
- 🌟 Destaque *(vencer jogos/desafios +2 ⭐ ou destaque dado por ADM)*.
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

› *Comandos:* *!presenca* · *!minhasestrelas* · *!lojarestrelas* · *!resgatarestrela <1..9>* · *!rankestrelas*`;

function getMesAtualKey() { return new Date().toISOString().slice(0, 7); }
function getDbEstrelas() { return loadDB('estrelas_yang_v61', { gruposAtivos: {}, usuarios: {}, pedidos: [] }); }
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
      categorias: { participacao: 0, destaque: 0, presenca: 0, evento: 0 }, itens: []
    };
  }
  const u = db.usuarios[chave];
  if (nome && nome !== 'Membro') u.nome = nome;
  if (u.mesRef !== mesAtual) { u.mesRef = mesAtual; u.totalMes = 0; }
  return u;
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

  if (['carteira', 'banco', 'saldo', 'golds', 'gold', 'vida'].includes(cmd)) {
    const prox = TABELA_RECOMPENSAS_YANG.find(r => r.valor > u.saldo) || TABELA_RECOMPENSAS_YANG[TABELA_RECOMPENSAS_YANG.length - 1];
    const prog = barraProgresso(Math.min(u.saldo, prox.valor), prox.valor, 10);
    await sock.sendMessage(from, {
      text: decorarNatal(
        `⭐ Estrelas · ${u.nome}`,
        `☯ *Modo Estrelas — Yang House Ativo!*\n\n⭐ *Saldo Atual:* *${u.saldo} ⭐*\n🏆 *Acumulado no Mês:* *${u.totalMes} ⭐*\n🔥 *Sequência de Presença:* *${u.streak} dia(s)*\n🎯 *Próxima Recompensa:* ${prox.icone} *${prox.nome}* (${prox.valor} ⭐)\n📊 ${prog}\n\n📂 *Categorias:* ⭐ Part: ${u.categorias.participacao || 0} · 🌟 Dest: ${u.categorias.destaque || 0} · ✦ Pres: ${u.categorias.presenca || 0} · ♡ Ev: ${u.categorias.evento || 0}\n› Prêmios: *!lojarestrelas* · Check-in: *!presenca* · Ranking Top 5: *!rankestrelas*`
      )
    }, { quoted: msg });
    return true;
  }
  if (['diario', 'daily'].includes(cmd)) return await handleSistemaEstrelasV61('presenca', ctx);
  if (['trabalhar', 'minerar', 'pescar', 'cacar', 'explorar'].includes(cmd)) {
    const agora = Date.now(), cdMs = 45 * 60 * 1000, resta = cdMs - (agora - (u.ultimoTrabalhoTs || 0));
    if (resta > 0) {
      await sock.sendMessage(from, { text: decorarNatal('⏳ Aguarde um Pouquinho', `Você já fez uma atividade de estrelas recentemente!\n› Volte em *${Math.ceil(resta / 60000)} minuto(s)* ou participe do chat/RP e eventos!`) }, { quoted: msg });
      return true;
    }
    const ganho = cmd === 'trabalhar' ? (Math.random() < 0.35 ? 2 : 1) : 1;
    u.ultimoTrabalhoTs = agora; u.saldo += ganho; u.totalMes += ganho; u.totalHistorico += ganho;
    u.categorias.participacao = (u.categorias.participacao || 0) + ganho;
    salvarDbEstrelas(db);
    await sock.sendMessage(from, { text: decorarNatal('⭐ Atividade Concluída!', `✨ *${u.nome}* completou *!${cmd}* na Yang House e ganhou *+${ganho} ⭐* (Participação)!\n▸ *Saldo:* *${u.saldo} ⭐* · *No mês:* *${u.totalMes} ⭐*`) }, { quoted: msg });
    return true;
  }
  if (['pix', 'transferir', 'doargolds'].includes(cmd)) {
    const m = msg.message?.ephemeralMessage?.message || msg.message;
    const alvoJid = m?.extendedTextMessage?.contextInfo?.mentionedJid?.[0] || m?.extendedTextMessage?.contextInfo?.participant;
    const qtd = parseInt(args.find(a => /^\d+$/.test(a)), 10) || 0;
    if (!alvoJid || qtd < 1) { await sock.sendMessage(from, { text: decorarNatal('⭐ Transferir Estrelas', 'Use: *!pix @pessoa 5*') }, { quoted: msg }); return true; }
    if (u.saldo < qtd) { await sock.sendMessage(from, { text: decorarNatal('⭐ Saldo Insuficiente', `Você tem *${u.saldo} ⭐* e tentou enviar *${qtd} ⭐*.`) }, { quoted: msg }); return true; }
    const dest = getPerfilEstrela(db, from, alvoJid, resolverNomeLimpo(alvoJid, 'Membro'));
    u.saldo -= qtd; dest.saldo += qtd; salvarDbEstrelas(db);
    await sock.sendMessage(from, { text: decorarNatal('⭐ Transferência de Estrelas!', `✨ *${u.nome}* enviou *${qtd} ⭐* para @${alvoJid.split('@')[0]}!\n▸ Seu saldo: *${u.saldo} ⭐* · Saldo dele(a): *${dest.saldo} ⭐*`), mentions: [sender, alvoJid] }, { quoted: msg });
    return true;
  }
  if (['ranking', 'rankdinheiro', 'rankingdinheiro', 'topricos', 'topriqueza'].includes(cmd)) return await handleSistemaEstrelasV61('rankestrelas', ctx);
  if (['loja', 'lojacivilizacao', 'catalogogolds'].includes(cmd)) {
    const linhasRap = LOJA_BARATA_ESTRELAS.map(i => `• *${i.id}.* ${i.nome} — *${i.valor} ⭐*`).join('\n');
    const linhasRec = TABELA_RECOMPENSAS_YANG.map(r => `• *${r.id}.* ${r.icone} ${r.nome} — *${r.valor} ⭐*`).join('\n');
    await sock.sendMessage(from, { text: decorarNatal('⭐ Loja & Recompensas · Yang House', `🎁 *Recompensas Oficiais (!resgatarestrela <1..9>):*\n${linhasRec}\n\n🛒 *Itens Rápidos Baratinhos (!comprar <1..5>):*\n${linhasRap}\n\n⭐ *Seu saldo:* *${u.saldo} ⭐*`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'comprar') {
    const q = norm(args.join(' '));
    const item = LOJA_BARATA_ESTRELAS.find(i => String(i.id) === q || i.key === q || norm(i.nome).includes(q));
    if (!item) { await sock.sendMessage(from, { text: decorarNatal('🛒 Comprar com Estrelas', 'Use *!comprar <1..5>* (veja *!loja*) ou *!resgatarestrela <1..9>*!') }, { quoted: msg }); return true; }
    if (u.saldo < item.valor) { await sock.sendMessage(from, { text: decorarNatal('⭐ Estrelas Insuficientes', `*${item.nome}* custa *${item.valor} ⭐* e você tem *${u.saldo} ⭐*.`) }, { quoted: msg }); return true; }
    u.saldo -= item.valor; u.itens = u.itens || []; u.itens.push(item.nome); salvarDbEstrelas(db);
    await sock.sendMessage(from, { text: decorarNatal('✅ Compra Realizada!', `✨ *${u.nome}* comprou *${item.nome}* por *${item.valor} ⭐*!\n▸ *Saldo restante:* *${u.saldo} ⭐*`) }, { quoted: msg });
    return true;
  }
  if (['addgolds', 'adddinheiro', 'dardinheiro'].includes(cmd)) return await handleSistemaEstrelasV61('darestrela', ctx);
  return false;
}

async function handleSistemaEstrelasV61(cmd, ctx) {
  if (!ALL_ESTRELAS_V61_COMMANDS.includes(cmd)) return false;
  const { sock, from, msg, sender, pushName, args } = ctx;
  const ehGrupo = from.endsWith('@g.us');
  const nome = resolverNomeLimpo(sender, pushName);
  const db = getDbEstrelas();

  if (cmd === 'ativarestrelas' || cmd === 'desativarestrelas') {
    if (ehGrupo && !(await verificarAdmin(sock, from, sender, msg))) {
      await sock.sendMessage(from, { text: decorarNatal('🔒 Somente ADMs', 'Apenas administradores podem ativar/desativar o Sistema de Estrelas!') }, { quoted: msg });
      return true;
    }
    const ligar = cmd === 'ativarestrelas';
    db.gruposAtivos[from] = ligar; salvarDbEstrelas(db);
    await sock.sendMessage(from, {
      text: ligar
        ? `${TEXTO_OFICIAL_YANG_HOUSE}\n\n✅ *ATIVADO NESTE GRUPO!* A moeda *Golds* foi substituída pelas *Estrelas ⭐* com preços mais baratos e recompensas exclusivas da Yang House!`
        : decorarNatal('🪙 Modo Golds Restaurado', 'O Sistema de Estrelas foi desativado neste grupo e a moeda voltou para *Golds (G)*! *(As estrelas acumuladas ficam salvas caso reative com !ativarestrelas.)*')
    }, { quoted: msg });
    return true;
  }
  if (cmd === 'sistemaestrelas' || cmd === 'estrelasinfo') {
    const st = estrelasAtivasNoGrupo(from) ? '✅ ATIVO neste grupo' : '⏳ Desativado (um ADM pode ligar com *!ativarestrelas*)';
    await sock.sendMessage(from, { text: `${TEXTO_OFICIAL_YANG_HOUSE}\n\n📌 *Status:* ${st}` }, { quoted: msg });
    return true;
  }
  if (!estrelasAtivasNoGrupo(from)) {
    await sock.sendMessage(from, { text: decorarNatal('⭐ Sistema de Estrelas Desativado', 'Para trocar os Golds pelas Estrelas da Yang House aqui, um ADM deve enviar: *!ativarestrelas*\n› Ver regras e tabela: *!sistemaestrelas*') }, { quoted: msg });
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
    await sock.sendMessage(from, {
      text: decorarNatal('✦ Presença Confirmada · Yang House', `⭐ *${u.nome}* marcou presença hoje e ganhou *+${ganho} ⭐*!` + (bonusSemana ? `\n🎉 *BÔNUS DE 7 DIAS SEGUIDOS (+5 ⭐ inclusos)!*` : '') + `\n🔥 *Sequência:* *${u.streak} dia(s)*\n⭐ *Saldo:* *${u.saldo} ⭐*  |  🏆 *Mês:* *${u.totalMes} ⭐*`)
    }, { quoted: msg });
    return true;
  }
  if (['minhasestrelas', 'saldoestrelas', 'estrelas'].includes(cmd)) return await interceptarEconomiaEstrelas('carteira', ctx);
  if (['lojarestrelas', 'recompensas', 'tabelaestrelas'].includes(cmd)) {
    const linhas = TABELA_RECOMPENSAS_YANG.map(r => `${u.saldo >= r.valor ? '✅' : '🔒'} *${r.id}.* ${r.icone} *${r.nome}* — *${r.valor} ⭐*`).join('\n');
    await sock.sendMessage(from, { text: decorarNatal('✦ Tabela de Recompensas · Yang House ☯', `${linhas}\n\n♡ _O Pack de Fã Exclusivo (220 ⭐) inclui vídeos, fotos, GIFs, informações e conteúdos exclusivos do seu personagem!_\n\n⭐ *Seu saldo:* *${u.saldo} ⭐*\n› Resgatar: *!resgatarestrela <1..9>*`) }, { quoted: msg });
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
    const alvoJid = m?.extendedTextMessage?.contextInfo?.mentionedJid?.[0] || m?.extendedTextMessage?.contextInfo?.participant;
    const qtd = parseInt(args.find(a => /^\d+$/.test(a)), 10) || 0;
    if (!alvoJid || qtd < 1) { await sock.sendMessage(from, { text: decorarNatal('🌟 Premiar Estrelas (ADM)', 'Use: *!darestrela @pessoa 5 destaque ótimo RP!*') }, { quoted: msg }); return true; }
    const resto = args.filter(a => !a.startsWith('@') && !/^\d+$/.test(a));
    const catCand = norm(resto[0] || '');
    const cat = ['participacao', 'destaque', 'presenca', 'evento'].includes(catCand) ? catCand : 'destaque';
    const motivo = (cat === catCand ? resto.slice(1) : resto).join(' ').trim() || 'reconhecimento da Yang House';
    const dest = getPerfilEstrela(db, from, alvoJid, resolverNomeLimpo(alvoJid, 'Membro'));
    dest.saldo += qtd; dest.totalMes += qtd; dest.totalHistorico += qtd; dest.categorias[cat] = (dest.categorias[cat] || 0) + qtd;
    salvarDbEstrelas(db);
    await sock.sendMessage(from, { text: decorarNatal('🌟 Estrelas Concedidas!', `✨ @${alvoJid.split('@')[0]} recebeu *+${qtd} ⭐* (*${cat}*)!\n📝 *Motivo:* _${motivo}_\n⭐ *Saldo:* *${dest.saldo} ⭐* · 🏆 *Mês:* *${dest.totalMes} ⭐*`), mentions: [alvoJid] }, { quoted: msg });
    return true;
  }
  if (['tirarestrela', 'remestrela', 'removerestrela'].includes(cmd)) {
    const m = msg.message?.ephemeralMessage?.message || msg.message;
    const alvoJid = m?.extendedTextMessage?.contextInfo?.mentionedJid?.[0] || m?.extendedTextMessage?.contextInfo?.participant;
    const qtd = parseInt(args.find(a => /^\d+$/.test(a)), 10) || 0;
    if (!alvoJid || qtd < 1) { await sock.sendMessage(from, { text: decorarNatal('⭐ Remover Estrelas (ADM)', 'Use: *!tirarestrela @pessoa <qtd>*') }, { quoted: msg }); return true; }
    const dest = getPerfilEstrela(db, from, alvoJid, resolverNomeLimpo(alvoJid, 'Membro'));
    dest.saldo = Math.max(0, dest.saldo - qtd); dest.totalMes = Math.max(0, dest.totalMes - qtd); salvarDbEstrelas(db);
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
  ALL_ESTRELAS_V61_COMMANDS, TABELA_RECOMPENSAS_YANG, estrelasAtivasNoGrupo,
  adicionarEstrelasGrupo, registrarParticipacaoEstrelaMsg, interceptarEconomiaEstrelas, handleSistemaEstrelasV61
};
