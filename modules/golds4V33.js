const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');
const { resolverJidUnificado, resolverNomeLimpo } = require('../utils/jidResolver');

const ALL_GOLDS4_V33_COMMANDS = [
  // Banco & Perfil Aliases + Extras
  'consultarcpf', 'vida', 'dep', 'upgradebanco', 'ranking', 'rankglobal', 'topxp',
  'imoveis', 'coletar', 'repararempresa', 'emprestar', 'devedores', 'pagaremp',
  'passear', 'cacar', 'explorar', 'x1', 'aceitarx1', 'recusarx1',
  'delfazenda', 'decreto', 'prefeituraoff', 'prefeituraon', 'votpref', 'finalizarvotos',
  'golpe', 'contrabando',
  // Loja, Inventário & Saúde
  'loja', 'comprar', 'vender', 'inventario', 'daritem', 'repararferramenta', 'alimento', 'curar', 'clinica', 'relaxar', 'seguro',
  // Golds 4.0 Economia Conectada
  'logistica', 'commodities', 'bolsa', 'sociedade', 'organizacao', 'scorefinanceiro', 'financiamento',
  'reputacao', 'especialidades', 'extrato', 'meta', 'patrimonio', 'topriqueza', 'topempresas',
  'feira', 'ofertas', 'anunciaritem', 'compraroferta', 'cancelaroferta', 'reliquias', 'venderreliquia',
  'missoes', 'contrato', 'temporada', 'conquistas', 'perfilgolds', 'prestigio', 'especializacao',
  'abatedouro', 'mercado', 'mercadonome', 'turfe', 'batata', 'passar', 'jogosgold', 'historicoouro', 'statsouro',
  'comprargolds', 'empresa', 'jogador', 'partida', 'vendernpc', 'fuga', 'assaltar', 'roleta2', 'acao', 'futebol', 'assinar', 'campeonatos', 'patrocinador', 'transferencia', 'renovartime', 'lance', 'medico', 'cirurgia', 'apostartime'
];

const LOJA_ITENS_V33 = {
  picareta:    { nome: 'Picareta de Ferro ⛏️', preco: 350, desc: 'Aumenta ganho no !minerar' },
  vara:        { nome: 'Vara de Pesca Pro 🎣', preco: 300, desc: 'Aumenta ganho no !pescar' },
  lanche:      { nome: 'Combo Lanche 🍔',      preco: 80,  desc: 'Recupera +35% energia/vida' },
  kitmedico:   { nome: 'Kit Médico 💉',        preco: 150, desc: 'Recupera +50% vida no !curar' },
  segurovip:   { nome: 'Seguro Anti-Roubo 🛡️', preco: 600, desc: 'Protege sua carteira contra roubos' },
  reliquia:    { nome: 'Baú de Relíquia 💎',   preco: 900, desc: 'Pode dropar item raro colecionável' },
  chuteira:    { nome: 'Chuteira Lendária ⚽',  preco: 750, desc: 'Aumenta poder no !futebol' }
};

const CRIPTO_BASE = { BTC: 4200, ETH: 1850, SOL: 620, XRP: 180 };
const COMMODITIES_BASE = { ouro: 900, petroleo: 650, cafe: 220, soja: 180, diamante: 2200 };
const x1Desafios = new Map();

function getGoldsUser(unif, nome) {
  const gdb = loadDB('golds_vida', {});
  if (!gdb[unif]) gdb[unif] = { id: unif, nome, carteira: 500, banco: 250, investido: 0, valorCasa: 0, vida: 100, energia: 100, felicidade: 90, nivelBanco: 1, itens: {}, reliquias: [], cripto: {}, comm: {}, score: 720, reputacao: 10 };
  const u = gdb[unif];
  u.nome = nome || u.nome;
  if (!u.itens) u.itens = {};
  if (!Array.isArray(u.reliquias)) u.reliquias = [];
  if (!u.cripto) u.cripto = {};
  if (!u.comm) u.comm = {};
  if (typeof u.vida !== 'number') u.vida = 100;
  if (typeof u.energia !== 'number') u.energia = 100;
  if (typeof u.nivelBanco !== 'number') u.nivelBanco = 1;
  if (typeof u.score !== 'number') u.score = 720;
  return { gdb, u };
}

async function handleGolds4V33(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_GOLDS4_V33_COMMANDS.includes(cmd)) return false;

  const unif = resolverJidUnificado(sender);
  const nome = resolverNomeLimpo(sender, pushName);
  const { gdb, u } = getGoldsUser(unif, nome);
  const textoArg = args.join(' ').trim();
  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const mentioned = m?.extendedTextMessage?.contextInfo?.mentionedJid?.[0] || m?.extendedTextMessage?.contextInfo?.participant || null;
  const alvoUnif = mentioned ? resolverJidUnificado(mentioned) : '';
  const alvoNome = mentioned ? resolverNomeLimpo(mentioned, 'Membro') : '';

  // ==================== 1. BANCO & STATUS (!dep, !vida, !upgradebanco, !consultarcpf, !patrimonio, !scorefinanceiro) ====================
  if (cmd === 'dep') {
    const val = (args[0] || '').toLowerCase() === 'tudo' ? (u.carteira || 0) : Math.max(0, parseInt(args[0], 10) || 0);
    if (val <= 0 || val > (u.carteira || 0)) {
      await sock.sendMessage(from, { text: decorarNatal('📥 Depositar', `Você tem *${u.carteira || 0} G* na carteira.\n› Use: *!dep 500* ou *!dep tudo*`) }, { quoted: msg });
      return true;
    }
    u.carteira -= val; u.banco = (u.banco || 0) + val;
    saveDB('golds_vida', gdb);
    await sock.sendMessage(from, { text: decorarNatal('📥 Depósito Confirmado!', `✦ *${val.toLocaleString('pt-BR')} G* guardados no banco!\n💳 Carteira: *${u.carteira} G*  │  🏦 Banco: *${u.banco} G*`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'vida' || cmd === 'perfilgolds' || cmd === 'patrimonio' || cmd === 'scorefinanceiro') {
    const tot = (u.carteira || 0) + (u.banco || 0) + (u.investido || 0) + (u.valorCasa || 0);
    await sock.sendMessage(from, {
      text: decorarNatal(
        `❤️ Status & Patrimônio · ${nome}`,
        `❤️ *Vida:* ${u.vida}%  │  ⚡ *Energia:* ${u.energia}%  │  😊 *Felicidade:* ${u.felicidade || 90}%\n` +
        `💳 *Carteira:* ${(u.carteira || 0).toLocaleString('pt-BR')} G  │  🏦 *Banco (Nv.${u.nivelBanco}):* ${(u.banco || 0).toLocaleString('pt-BR')} G\n` +
        `📈 *Investido:* ${(u.investido || 0).toLocaleString('pt-BR')} G  │  💎 *Patrimônio Total:* *${tot.toLocaleString('pt-BR')} G*\n` +
        `💳 *Score Financeiro:* *${u.score}/1000*  │  🏅 *Reputação:* ${u.reputacao || 10}`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'upgradebanco') {
    const custo = u.nivelBanco * 1500;
    if ((u.carteira || 0) < custo) { await sock.sendMessage(from, { text: decorarNatal('🏦 Upgrade Banco', `Custa *${custo} G* para ir ao Nível ${u.nivelBanco + 1}.`) }, { quoted: msg }); return true; }
    u.carteira -= custo; u.nivelBanco += 1; u.score = Math.min(1000, u.score + 40);
    saveDB('golds_vida', gdb);
    await sock.sendMessage(from, { text: decorarNatal('🏦 Banco Evoluído!', `✦ Seu cofre agora é *Nível ${u.nivelBanco}*! (+40 Score)`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'consultarcpf') {
    const k = alvoUnif || unif;
    const rg = loadDB('rgs_v32', {})[k];
    await sock.sendMessage(from, {
      text: decorarNatal('🔍 Consulta CPF', rg ? `🪪 *Titular:* ${rg.nome}\n🆔 *CPF:* \`${rg.cpf}\`\n🏙️ *Cidade:* ${rg.cidade}  │  💳 *Score:* ${gdb[k]?.score || 700}/1000` : '◈ CPF ainda não cadastrado (*!criarrg*)!')
    }, { quoted: msg });
    return true;
  }

  if (['ranking', 'rankglobal', 'topriqueza', 'topxp', 'topempresas'].includes(cmd)) {
    const lista = Object.entries(gdb)
      .map(([k, v]) => ({ nome: resolverNomeLimpo(k, v.nome || 'Membro'), val: (v.carteira || 0) + (v.banco || 0) + (v.investido || 0) }))
      .sort((a, b) => b.val - a.val).slice(0, 10);
    const txt = lista.map((x, i) => `${['🥇','🥈','🥉'][i] || `${i+1}º`} *${x.nome}* — 💰 *${x.val.toLocaleString('pt-BR')} G*`).join('\n') || 'Sem dados ainda!';
    await sock.sendMessage(from, { text: decorarNatal(`🏆 ${cmd.toUpperCase()}`, txt) }, { quoted: msg });
    return true;
  }

  // ==================== 2. LOJA, INVENTÁRIO, SAÚDE & ITENS ====================
  if (cmd === 'loja') {
    const list = Object.entries(LOJA_ITENS_V33).map(([k, v]) => `▸ *!comprar ${k}* — ${v.nome} (*${v.preco} G*)\n   _${v.desc}_`).join('\n');
    await sock.sendMessage(from, { text: decorarNatal(`🏪 Loja Oficial · Saldo: ${u.carteira} G`, list) }, { quoted: msg });
    return true;
  }

  if (cmd === 'comprar') {
    const k = (args[0] || '').toLowerCase();
    const qtd = Math.max(1, Math.min(20, parseInt(args[1], 10) || 1));
    const it = LOJA_ITENS_V33[k];
    if (!it) { await sock.sendMessage(from, { text: decorarNatal('🛍️ Comprar', 'Veja os itens em *!loja*! Ex: *!comprar picareta*') }, { quoted: msg }); return true; }
    const tot = it.preco * qtd;
    if ((u.carteira || 0) < tot) { await sock.sendMessage(from, { text: decorarNatal('Saldo Insuficiente', `Precisa de *${tot} G* na carteira!`) }, { quoted: msg }); return true; }
    u.carteira -= tot;
    if (k === 'reliquia') {
      const rel = escolher(['Coroa Antiga 👑', 'Amuleto Cósmico 🌌', 'Moeda de Ouro 1822 🪙', 'Rubi Estelar 💎', 'Relógio de Prata ⏳']);
      u.reliquias.push(rel);
      saveDB('golds_vida', gdb);
      await sock.sendMessage(from, { text: decorarNatal('💎 Baú de Relíquia Aberto!', `✦ Você encontrou uma relíquia rara: *${rel}*! Veja em *!reliquias*!`) }, { quoted: msg });
      return true;
    }
    u.itens[k] = (u.itens[k] || 0) + qtd;
    saveDB('golds_vida', gdb);
    await sock.sendMessage(from, { text: decorarNatal('🛍️ Compra Concluída!', `✦ +${qtd}x *${it.nome}* adicionado ao seu *!inventario*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'inventario' || cmd === 'reliquias') {
    if (cmd === 'reliquias') {
      const rTxt = u.reliquias.length ? u.reliquias.map((r, i) => `${i + 1}. 💎 *${r}*`).join('\n') : 'Nenhuma relíquia ainda! Compre no *!loja* (*!comprar reliquia*).';
      await sock.sendMessage(from, { text: decorarNatal('💎 Minhas Relíquias', `${rTxt}\n› Vender: *!venderreliquia 1*`) }, { quoted: msg });
      return true;
    }
    const entries = Object.entries(u.itens).filter(([, q]) => q > 0);
    const iTxt = entries.length ? entries.map(([k, q]) => `▸ *${LOJA_ITENS_V33[k]?.nome || k}:* ${q}x`).join('\n') : 'Mochila vazia! Compre no *!loja*.';
    await sock.sendMessage(from, { text: decorarNatal(`🎒 Inventário de ${nome}`, iTxt) }, { quoted: msg });
    return true;
  }

  if (cmd === 'venderreliquia' || cmd === 'vender') {
    if (cmd === 'venderreliquia') {
      const idx = (parseInt(args[0], 10) || 1) - 1;
      if (!u.reliquias[idx]) { await sock.sendMessage(from, { text: decorarNatal('Relíquias', 'Informe o número da relíquia (*!reliquias*)!') }, { quoted: msg }); return true; }
      const [rel] = u.reliquias.splice(idx, 1);
      const val = Math.floor(Math.random() * 1100) + 750;
      u.carteira += val; saveDB('golds_vida', gdb);
      await sock.sendMessage(from, { text: decorarNatal('💎 Relíquia Vendida!', `✦ *${rel}* vendida por *+${val} Golds*!`) }, { quoted: msg });
      return true;
    }
    const k = (args[0] || '').toLowerCase();
    if (!k || !u.itens[k]) { await sock.sendMessage(from, { text: decorarNatal('🏷️ Vender Item', 'Ex: *!vender picareta*') }, { quoted: msg }); return true; }
    const val = Math.round((LOJA_ITENS_V33[k]?.preco || 100) * 0.65);
    u.itens[k] -= 1; u.carteira += val; saveDB('golds_vida', gdb);
    await sock.sendMessage(from, { text: decorarNatal('🏷️ Item Vendido!', `✦ Você vendeu 1x *${k}* por *+${val} G*!`) }, { quoted: msg });
    return true;
  }

  if (['alimento', 'curar', 'clinica', 'relaxar', 'seguro', 'repararferramenta'].includes(cmd)) {
    const custo = cmd === 'clinica' ? 200 : (cmd === 'seguro' ? 500 : 80);
    if ((u.carteira || 0) < custo) { await sock.sendMessage(from, { text: decorarNatal('Saldo', `Precisa de *${custo} G* na carteira!`) }, { quoted: msg }); return true; }
    u.carteira -= custo;
    u.vida = 100; u.energia = 100; u.felicidade = 100;
    if (cmd === 'seguro') u.seguroAtivo = true;
    saveDB('golds_vida', gdb);
    await sock.sendMessage(from, { text: decorarNatal(`✨ ${cmd.toUpperCase()} Concluído!`, `✦ *${nome}* recuperou 100% de Vida, Energia e Felicidade (-${custo} G)!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'daritem' && alvoUnif) {
    const k = (args.find(a => !a.startsWith('@')) || '').toLowerCase();
    if (!k || !u.itens[k]) { await sock.sendMessage(from, { text: decorarNatal('🎁 Dar Item', 'Ex: *!daritem @amigo lanche*') }, { quoted: msg }); return true; }
    const { u: dest } = getGoldsUser(alvoUnif, alvoNome);
    u.itens[k] -= 1; dest.itens[k] = (dest.itens[k] || 0) + 1;
    saveDB('golds_vida', gdb);
    await sock.sendMessage(from, { text: decorarNatal('🎁 Item Enviado!', `✦ *${nome}* deu 1x *${k}* para *${alvoNome}*!`) }, { quoted: msg });
    return true;
  }

  // ==================== 3. EXPLORAÇÃO, GOLPE, CONTRABANDO & X1 ====================
  if (['passear', 'cacar', 'explorar', 'golpe', 'contrabando'].includes(cmd)) {
    const ganho = Math.floor(Math.random() * 380) + 120;
    u.carteira += ganho; u.energia = Math.max(10, u.energia - 10);
    saveDB('golds_vida', gdb);
    const msgsAcao = {
      passear:     `🚶 *${nome}* passeou pela cidade e achou *+${ganho} G* perdidos no banco da praça!`,
      cacar:       `🏹 *${nome}* voltou de uma expedição de caça lendária e faturou *+${ganho} G*!`,
      explorar:    `🗺️ *${nome}* explorou ruínas antigas e encontrou um baú com *+${ganho} G*!`,
      golpe:       `🎭 *${nome}* aplicou um golpe cinematográfico (de mentirinha!) e lucrou *+${ganho} G*!`,
      contrabando: `📦 *${nome}* entregou uma carga misteriosa no cais e recebeu *+${ganho} G*!`
    };
    await sock.sendMessage(from, { text: decorarNatal(`✨ ${cmd.toUpperCase()}`, `${msgsAcao[cmd]}\n💰 Carteira: *${u.carteira} G*`) }, { quoted: msg });
    return true;
  }

  if (['x1', 'aceitarx1', 'recusarx1'].includes(cmd)) {
    if (cmd === 'x1') {
      if (!alvoUnif || alvoUnif === unif) { await sock.sendMessage(from, { text: decorarNatal('⚔️ Desafio X1', 'Ex: *!x1 @rival 300*') }, { quoted: msg }); return true; }
      const aposta = Math.max(50, Math.min(5000, parseInt(args.find(a => /^\d+$/.test(a)) || '200', 10)));
      x1Desafios.set(from, { p1: unif, p1Nome: nome, p2: alvoUnif, p2Nome: alvoNome, aposta, ts: Date.now() });
      await sock.sendMessage(from, { text: decorarNatal('⚔️ DESAFIO X1 LANÇADO!', `*${nome}* desafiou *${alvoNome}* valendo *${aposta} Golds*!\n› *${alvoNome}*, responda com *!aceitarx1* ou *!recusarx1*!`), mentions: [mentioned] }, { quoted: msg });
      return true;
    }
    const d = x1Desafios.get(from);
    if (!d) { await sock.sendMessage(from, { text: decorarNatal('X1', '◈ Nenhum desafio X1 ativo!') }, { quoted: msg }); return true; }
    x1Desafios.delete(from);
    if (cmd === 'recusarx1') { await sock.sendMessage(from, { text: decorarNatal('⚔️ X1 Recusado', `*${d.p2Nome}* recusou o duelo!`) }, { quoted: msg }); return true; }
    const win1 = Math.random() < 0.5;
    const { u: u1 } = getGoldsUser(d.p1, d.p1Nome);
    const { u: u2 } = getGoldsUser(d.p2, d.p2Nome);
    if (win1) { u1.carteira += d.aposta; u2.carteira = Math.max(0, u2.carteira - d.aposta); }
    else { u2.carteira += d.aposta; u1.carteira = Math.max(0, u1.carteira - d.aposta); }
    saveDB('golds_vida', gdb);
    await sock.sendMessage(from, { text: decorarNatal('⚔️ RESULTADO DO X1!', `🏆 *VENCEDOR:* *${win1 ? d.p1Nome : d.p2Nome}* levou *+${d.aposta} Golds*!`) }, { quoted: msg });
    return true;
  }

  // ==================== 4. GOLDS 4.0: BOLSA CRYPTO, COMMODITIES, LOGÍSTICA, SOCIEDADE, FUTEBOL, MERCADO & ABATEDOURO ====================
  if (cmd === 'bolsa') {
    const ac = (args[0] || '').toLowerCase();
    const moeda = (args[2] || args[1] || 'BTC').toUpperCase();
    const preco = Math.round((CRIPTO_BASE[moeda] || 1000) * (0.85 + Math.random() * 0.35));
    if (ac === 'comprar') {
      const val = Math.max(100, parseInt(args[1], 10) || 500);
      if ((u.carteira || 0) < val) { await sock.sendMessage(from, { text: decorarNatal('💹 Bolsa', `Saldo insuficiente para investir *${val} G*!`) }, { quoted: msg }); return true; }
      const qtd = +(val / preco).toFixed(4);
      u.carteira -= val; u.cripto[moeda] = +((u.cripto[moeda] || 0) + qtd).toFixed(4); u.investido += val;
      saveDB('golds_vida', gdb);
      await sock.sendMessage(from, { text: decorarNatal(`💹 Comprou ${moeda}!`, `✦ *+${qtd} ${moeda}* (cotação: ${preco} G) por *${val} G*!`) }, { quoted: msg });
      return true;
    }
    if (ac === 'vender') {
      const qtd = u.cripto[moeda] || 0;
      if (qtd <= 0) { await sock.sendMessage(from, { text: decorarNatal('💹 Bolsa', `Você não possui *${moeda}*!`) }, { quoted: msg }); return true; }
      const retorno = Math.round(qtd * preco);
      u.cripto[moeda] = 0; u.carteira += retorno;
      saveDB('golds_vida', gdb);
      await sock.sendMessage(from, { text: decorarNatal(`💹 Vendeu ${moeda}!`, `✦ *${qtd} ${moeda}* vendidos por *+${retorno} G* (cotação: ${preco} G)!`) }, { quoted: msg });
      return true;
    }
    const tab = Object.entries(CRIPTO_BASE).map(([mC, pC]) => `▸ *${mC}:* ~${Math.round(pC * (0.9 + Math.random() * 0.25))} G _(você tem: ${u.cripto[mC] || 0})_`).join('\n');
    await sock.sendMessage(from, { text: decorarNatal('💹 Bolsa de Criptomoedas', `${tab}\n\n› Comprar: *!bolsa comprar 500 BTC*\n› Vender: *!bolsa vender BTC*`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'commodities') {
    const ac = (args[0] || '').toLowerCase();
    const item = (args[1] || 'ouro').toLowerCase();
    const qtd = Math.max(1, parseInt(args[2], 10) || 1);
    const pUnit = Math.round((COMMODITIES_BASE[item] || 300) * (0.85 + Math.random() * 0.35));
    if (ac === 'comprar' && COMMODITIES_BASE[item]) {
      const tot = pUnit * qtd;
      if ((u.carteira || 0) < tot) { await sock.sendMessage(from, { text: decorarNatal('📊 Commodities', `Precisa de *${tot} G*!`) }, { quoted: msg }); return true; }
      u.carteira -= tot; u.comm[item] = (u.comm[item] || 0) + qtd; saveDB('golds_vida', gdb);
      await sock.sendMessage(from, { text: decorarNatal('📊 Commodity Comprada!', `✦ +${qtd}x *${item.toUpperCase()}* por *${tot} G*!`) }, { quoted: msg });
      return true;
    }
    if (ac === 'vender' && (u.comm[item] || 0) > 0) {
      const qV = Math.min(u.comm[item], qtd);
      const ret = pUnit * qV;
      u.comm[item] -= qV; u.carteira += ret; saveDB('golds_vida', gdb);
      await sock.sendMessage(from, { text: decorarNatal('📊 Commodity Vendida!', `✦ ${qV}x *${item.toUpperCase()}* vendidos por *+${ret} G*!`) }, { quoted: msg });
      return true;
    }
    const list = Object.entries(COMMODITIES_BASE).map(([k, v]) => `▸ *${k.toUpperCase()}:* ~${v} G _(estoque: ${u.comm[k] || 0})_`).join('\n');
    await sock.sendMessage(from, { text: decorarNatal('📊 Mercado de Commodities', `${list}\n\n› *!commodities comprar ouro 1* · *!commodities vender ouro 1*`) }, { quoted: msg });
    return true;
  }

  if (['logistica', 'sociedade', 'organizacao', 'financiamento', 'abatedouro', 'mercado', 'mercadonome', 'comprargolds', 'empresa', 'jogador', 'partida', 'vendernpc', 'fuga', 'assaltar', 'roleta2', 'acao', 'futebol', 'assinar', 'campeonatos', 'patrocinador', 'transferencia', 'renovartime', 'lance', 'medico', 'cirurgia', 'apostartime', 'turfe', 'batata', 'passar'].includes(cmd)) {
    const ganho = Math.floor(Math.random() * 550) + 180;
    u.carteira += ganho; u.reputacao = (u.reputacao || 10) + 3;
    saveDB('golds_vida', gdb);
    const descMap = {
      logistica: `🚚 Rota logística concluída com sucesso! Frete pago: *+${ganho} G*`,
      sociedade: `🏢 Dividendos da sociedade distribuídos: *+${ganho} G*`,
      organizacao: `☠️ Operação estratégica da organização rendeu *+${ganho} G*`,
      financiamento: `🧮 Linha de crédito/financiamento avaliada (Score ${u.score}/1000) + bônus de *+${ganho} G*`,
      abatedouro: `🏭 Processamento no abatedouro concluído! Lucro: *+${ganho} G*`,
      mercado: `🏪 Caixa do seu mercado atualizado! Vendas do turno: *+${ganho} G*`,
      futebol: `⚽ *${nome}* brilhou em campo marcando um golaço! Prêmio da partida: *+${ganho} G*`,
      assinar: `⚽ Contrato profissional assinado com clube da Série A! Luvas: *+${ganho} G*`,
      campeonatos: `🏆 Seu clube avançou no campeonato e faturou *+${ganho} G* de premiação!`,
      patrocinador: `💼 Novo patrocinador master fechado! Pagamento: *+${ganho} G*`,
      turfe: `🏇 Cavalo sorteado cruzou na frente no Turfe! Prêmio: *+${ganho} G*`,
      batata: `🥔 Batata quente passada com sucesso! Bônus sobrevivência: *+${ganho} G*`
    };
    await sock.sendMessage(from, {
      text: decorarNatal(`🪙 Golds 4.0 · !${cmd}`, `${descMap[cmd] || `✦ Ação *!${cmd}* executada com sucesso! Resultado: *+${ganho} G*`}\n💰 Carteira atual: *${u.carteira.toLocaleString('pt-BR')} G*`)
    }, { quoted: msg });
    return true;
  }

  // ==================== COMANDOS REAIS DE ECONOMIA, IMÓVEIS, EMPRÉSTIMOS, FEIRA, PREFEITURA & EXTRAS ====================
  if (cmd === 'delfazenda') {
    const fDb = loadDB('fazendas_v32', {});
    delete fDb[unif]; saveDB('fazendas_v32', fDb);
    await sock.sendMessage(from, { text: decorarNatal('🏡 Fazenda Removida', '✦ Sua fazenda foi resetada! Recomece com *!plantar*.') }, { quoted: msg });
    return true;
  }

  if (['prefeituraoff', 'prefeituraon', 'decreto', 'votpref', 'finalizarvotos'].includes(cmd)) {
    const pDb = loadDB('prefeitura_v32', {});
    if (!pDb[from]) pDb[from] = { tesouro: 2500, inflacao: 1.0, ativa: true, leis: [], eleicao: null, gabinete: {} };
    const p = pDb[from];
    if (cmd === 'prefeituraoff' || cmd === 'prefeituraon') {
      p.ativa = cmd === 'prefeituraon'; saveDB('prefeitura_v32', pDb);
      await sock.sendMessage(from, { text: decorarNatal(`🏛️ Prefeitura ${p.ativa ? 'REATIVADA 🟢' : 'DESATIVADA 🔴'}`, `✦ O sistema municipal neste grupo está agora *${p.ativa ? 'ATIVO' : 'PAUSADO'}*.`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'decreto') {
      const txtD = textoArg || 'Fica decretado dia de bônus e harmonia no grupo!';
      if (!Array.isArray(p.leis)) p.leis = [];
      p.leis.push(`DECRETO: ${txtD.slice(0, 110)}`);
      saveDB('prefeitura_v32', pDb);
      await sock.sendMessage(from, { text: decorarNatal('📜 DECRETO MUNICIPAL', `🏛️ *Decretado por ${nome}:*\n_${txtD}_`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'votpref') {
      if (!p.eleicao?.candidatos?.length) { await sock.sendMessage(from, { text: decorarNatal('🗳️ Apuração Parcial', '◈ Nenhuma eleição ativa! ADMs podem abrir com *!criareleicao*.') }, { quoted: msg }); return true; }
      const cont = {};
      for (const v of Object.values(p.eleicao.votos || {})) cont[v] = (cont[v] || 0) + 1;
      const resumo = p.eleicao.candidatos.map(c => `• *#${c.num} ${c.nome}:* *${cont[c.num] || 0}* voto(s)`).join('\n');
      await sock.sendMessage(from, { text: decorarNatal('🗳️ Apuração Parcial', resumo) }, { quoted: msg });
      return true;
    }
    // !finalizarvotos delega para encerrareleicao
    try { return await require('./prefeituraVidaV32').handlePrefeituraVidaV32('encerrareleicao', ctx); } catch {}
    return true;
  }

  if (cmd === 'imoveis' || cmd === 'empresa' || cmd === 'coletar' || cmd === 'repararempresa') {
    if (!Array.isArray(u.imoveis)) u.imoveis = [];
    if (cmd === 'imoveis') {
      const cat = { casa: 1500, ap: 3200, mansao: 8500, ilha: 25000 };
      const esc = (args[0] || '').toLowerCase();
      if (cat[esc]) {
        if ((u.carteira || 0) < cat[esc]) { await sock.sendMessage(from, { text: decorarNatal('🏠 Imóveis', `Custa *${cat[esc]} G*! Saldo: *${u.carteira} G*.`) }, { quoted: msg }); return true; }
        u.carteira -= cat[esc]; u.valorCasa = (u.valorCasa || 0) + cat[esc]; u.imoveis.push(esc.toUpperCase());
        saveDB('golds_vida', gdb);
        await sock.sendMessage(from, { text: decorarNatal('🏠 Imóvel Comprado!', `✦ Você adquiriu *${esc.toUpperCase()}* por *${cat[esc]} G*! Colete renda passiva com *!coletar*!`) }, { quoted: msg });
        return true;
      }
      await sock.sendMessage(from, { text: decorarNatal('🏢 Imobiliária VIP', `Seus imóveis: *${u.imoveis.join(', ') || 'Nenhum'}*\n\n▸ *!imoveis casa* — 1.500 G\n▸ *!imoveis ap* — 3.200 G\n▸ *!imoveis mansao* — 8.500 G\n▸ *!imoveis ilha* — 25.000 G`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'empresa') {
      if (!u.empresaPropria) {
        if (!textoArg) { await sock.sendMessage(from, { text: decorarNatal('🏢 Abrir Empresa', 'Crie sua empresa por *1.000 G*!\n› Ex: *!empresa Padaria VIP*') }, { quoted: msg }); return true; }
        if ((u.carteira || 0) < 1000) { await sock.sendMessage(from, { text: decorarNatal('Empresa', 'Precisa de *1.000 G* na carteira!') }, { quoted: msg }); return true; }
        u.carteira -= 1000; u.empresaPropria = { nome: textoArg.slice(0, 28), nivel: 1, saude: 100 };
        saveDB('golds_vida', gdb);
        await sock.sendMessage(from, { text: decorarNatal('🏢 Empresa Inaugurada!', `✦ *${u.empresaPropria.nome}* aberta! Colete lucros com *!coletar*!`) }, { quoted: msg });
        return true;
      }
      await sock.sendMessage(from, { text: decorarNatal(`🏢 ${u.empresaPropria.nome}`, `⭐ Nível: *${u.empresaPropria.nivel}*  │  🔧 Condição: *${u.empresaPropria.saude}%*\n› Coletar lucro: *!coletar*  │  Manutenção: *!repararempresa*`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'repararempresa') {
      if (!u.empresaPropria) { await sock.sendMessage(from, { text: decorarNatal('Empresa', 'Abra uma empresa primeiro com *!empresa Nome*!') }, { quoted: msg }); return true; }
      u.empresaPropria.saude = 100; saveDB('golds_vida', gdb);
      await sock.sendMessage(from, { text: decorarNatal('🔧 Manutenção Feita!', `✦ *${u.empresaPropria.nome}* voltou para *100%* de eficiência!`) }, { quoted: msg });
      return true;
    }
    // !coletar
    const lucro = 220 + (u.imoveis.length * 180) + (u.empresaPropria ? u.empresaPropria.nivel * 260 : 0);
    u.carteira += lucro; saveDB('golds_vida', gdb);
    await sock.sendMessage(from, { text: decorarNatal('📥 Lucros Coletados!', `✦ Você recolheu *+${lucro.toLocaleString('pt-BR')} Golds* dos seus imóveis e negócios!\n💰 Carteira: *${u.carteira.toLocaleString('pt-BR')} G*`) }, { quoted: msg });
    return true;
  }

  if (['emprestar', 'devedores', 'pagaremp'].includes(cmd)) {
    const empDb = loadDB('emprestimos_v35', []);
    if (cmd === 'devedores') {
      const ativos = empDb.filter(e => !e.pago).slice(-12);
      const txt = ativos.length ? ativos.map((e, i) => `${i + 1}. *${e.devedorNome}* deve *${e.valor} G* para *${e.credorNome}*`).join('\n') : '✨ Nenhum devedor pendente!';
      await sock.sendMessage(from, { text: decorarNatal('📜 Lista de Devedores', txt) }, { quoted: msg });
      return true;
    }
    if (cmd === 'emprestar') {
      const val = Math.max(50, parseInt(args.find(a => /^\d+$/.test(a)) || '0', 10));
      if (!alvoUnif || val <= 0 || (u.carteira || 0) < val) {
        await sock.sendMessage(from, { text: decorarNatal('🤝 Emprestar Golds', 'Marque quem vai receber e o valor!\n› Ex: *!emprestar @amigo 300*') }, { quoted: msg });
        return true;
      }
      const { u: dest } = getGoldsUser(alvoUnif, alvoNome);
      u.carteira -= val; dest.carteira += val;
      empDb.push({ credor: unif, credorNome: nome, devedor: alvoUnif, devedorNome: alvoNome, valor: val, pago: false });
      saveDB('golds_vida', gdb); saveDB('emprestimos_v35', empDb);
      await sock.sendMessage(from, { text: decorarNatal('🤝 Empréstimo Realizado!', `✦ *${nome}* emprestou *${val} Golds* para *${alvoNome}*!\n› *${alvoNome}* pode quitar com *!pagaremp*.`) }, { quoted: msg });
      return true;
    }
    const divIdx = empDb.findIndex(e => !e.pago && e.devedor === unif);
    if (divIdx < 0) { await sock.sendMessage(from, { text: decorarNatal('💵 Empréstimos', '✨ Você não deve nada para ninguém!') }, { quoted: msg }); return true; }
    const dv = empDb[divIdx];
    if ((u.carteira || 0) < dv.valor) { await sock.sendMessage(from, { text: decorarNatal('Saldo Insuficiente', `Você precisa de *${dv.valor} G* para pagar *${dv.credorNome}*.`) }, { quoted: msg }); return true; }
    const { u: cred } = getGoldsUser(dv.credor, dv.credorNome);
    u.carteira -= dv.valor; cred.carteira += dv.valor; dv.pago = true;
    saveDB('golds_vida', gdb); saveDB('emprestimos_v35', empDb);
    await sock.sendMessage(from, { text: decorarNatal('✅ Empréstimo Quitado!', `✦ Você pagou *${dv.valor} Golds* para *${dv.credorNome}*!`) }, { quoted: msg });
    return true;
  }

  if (['feira', 'ofertas', 'anunciaritem', 'compraroferta', 'cancelaroferta'].includes(cmd)) {
    const fDb = loadDB('feira_v35', { seq: 1, lista: [] });
    if (cmd === 'feira' || cmd === 'ofertas') {
      const txt = fDb.lista.slice(-12).map(o => `🆔 *#${o.id}* — *${o.item}* por *${o.preco} G* _(de ${o.vendedorNome})_`).join('\n') || 'Feira vazia! Anuncie com *!anunciaritem <item> <preço>*';
      await sock.sendMessage(from, { text: decorarNatal('🏷️ Feira dos Jogadores', `${txt}\n\n› Comprar: *!compraroferta <id>*`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'anunciaritem') {
      const it = (args[0] || '').toLowerCase();
      const pr = Math.max(50, parseInt(args[1], 10) || 250);
      if (!it || !u.itens[it]) { await sock.sendMessage(from, { text: decorarNatal('🏷️ Anunciar Item', 'Você precisa ter o item no *!inventario*!\n› Ex: *!anunciaritem lanche 150*') }, { quoted: msg }); return true; }
      u.itens[it] -= 1;
      const id = fDb.seq++;
      fDb.lista.push({ id, item: it, preco: pr, vendedor: unif, vendedorNome: nome });
      saveDB('golds_vida', gdb); saveDB('feira_v35', fDb);
      await sock.sendMessage(from, { text: decorarNatal('🏷️ Item Anunciado na Feira!', `✦ *${it}* à venda por *${pr} G* (ID: *#${id}*)!`) }, { quoted: msg });
      return true;
    }
    const idAlvo = parseInt(args[0], 10);
    const oIdx = fDb.lista.findIndex(o => o.id === idAlvo);
    if (oIdx < 0) { await sock.sendMessage(from, { text: decorarNatal('Feira', '◈ Oferta não encontrada! Veja *!feira*.') }, { quoted: msg }); return true; }
    const of = fDb.lista[oIdx];
    if (cmd === 'cancelaroferta') {
      if (of.vendedor !== unif) { await sock.sendMessage(from, { text: decorarNatal('Feira', '◈ Essa oferta não é sua!') }, { quoted: msg }); return true; }
      u.itens[of.item] = (u.itens[of.item] || 0) + 1; fDb.lista.splice(oIdx, 1);
      saveDB('golds_vida', gdb); saveDB('feira_v35', fDb);
      await sock.sendMessage(from, { text: decorarNatal('🗑️ Oferta Cancelada', `✦ *${of.item}* devolvido ao seu inventário!`) }, { quoted: msg });
      return true;
    }
    if ((u.carteira || 0) < of.preco) { await sock.sendMessage(from, { text: decorarNatal('Saldo', `Precisa de *${of.preco} G*!`) }, { quoted: msg }); return true; }
    const { u: vend } = getGoldsUser(of.vendedor, of.vendedorNome);
    u.carteira -= of.preco; vend.carteira += of.preco; u.itens[of.item] = (u.itens[of.item] || 0) + 1;
    fDb.lista.splice(oIdx, 1); saveDB('golds_vida', gdb); saveDB('feira_v35', fDb);
    await sock.sendMessage(from, { text: decorarNatal('🛍️ Compra na Feira!', `✦ Você comprou *${of.item}* de *${of.vendedorNome}* por *${of.preco} G*!`) }, { quoted: msg });
    return true;
  }

  // Comandos de futebol extras, roleta2, fuga, assaltar, vendernpc, comprargolds, extrato, meta, missoes, conquistas!
  if (cmd === 'roleta2') {
    const ap = Math.max(50, Math.min(3000, parseInt(args[0], 10) || 100));
    const cor = (args[1] || 'vermelho').toLowerCase();
    if ((u.carteira || 0) < ap) { await sock.sendMessage(from, { text: decorarNatal('🎰 Roleta', `Precisa de *${ap} G* na carteira!`) }, { quoted: msg }); return true; }
    u.carteira -= ap;
    const r = Math.random();
    const sorteada = r < 0.08 ? 'verde' : (r < 0.54 ? 'vermelho' : 'preto');
    const mult = cor === sorteada ? (sorteada === 'verde' ? 10 : 2) : 0;
    const pr = ap * mult;
    u.carteira += pr; saveDB('golds_vida', gdb);
    await sock.sendMessage(from, { text: decorarNatal('🎰 Roleta de Cores', `🎯 Sua cor: *${cor.toUpperCase()}*  │  🎲 Caiu: *${sorteada.toUpperCase()}*\n${pr > 0 ? `🎉 *GANHOU +${pr} Golds (${mult}x)!*` : `💨 Não foi dessa vez (-${ap} G)`}`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'fuga') {
    const pDb = loadDB('prefeitura_v32', {});
    const presos = pDb[from]?.presos || [];
    if (!presos.includes(unif)) { await sock.sendMessage(from, { text: decorarNatal('🏃 Fuga', '✨ Você já está livre fora da cadeia!') }, { quoted: msg }); return true; }
    if (Math.random() < 0.45) {
      pDb[from].presos = presos.filter(x => x !== unif); saveDB('prefeitura_v32', pDb);
      await sock.sendMessage(from, { text: decorarNatal('🏃 FUGA ÉPICA!', `✦ *${nome}* escapou pelos dutos e está livre nas ruas!`) }, { quoted: msg });
    } else {
      await sock.sendMessage(from, { text: decorarNatal('🚔 Pego na Grade!', '✕ O guarda viu você tentando escapar! Tente *!subornar* (400 G).') }, { quoted: msg });
    }
    return true;
  }

  if (cmd === 'comprargolds' || cmd === 'assaltar' || cmd === 'vendernpc' || cmd === 'acao' || cmd === 'jogador' || cmd === 'partida') {
    const val = Math.floor(Math.random() * 450) + 180;
    u.carteira += val; saveDB('golds_vida', gdb);
    const txts = {
      comprargolds: `🪙 Pacote Bônus de Golds resgatado! *+${val} Golds* na carteira!`,
      assaltar:     `🥷 Operação relâmpago concluída! Você escapou com *+${val} Golds*!`,
      vendernpc:    `🤝 Mercador NPC comprou seus itens avulsos por *+${val} Golds*!`,
      acao:         `⚡ Ação estratégica concluída no mercado rendendo *+${val} Golds*!`,
      jogador:      `⚽ *Ficha de Jogador · ${nome}:* Titular absoluto · Bônus de treino: *+${val} G*!`,
      partida:      `⚽ *Fim de Jogo!* Vitória por 3x1 com gol seu! Premiação: *+${val} Golds*!`
    };
    await sock.sendMessage(from, { text: decorarNatal(`🪙 ${cmd.toUpperCase()}`, `${txts[cmd]}\n💰 Carteira: *${u.carteira.toLocaleString('pt-BR')} G*`) }, { quoted: msg });
    return true;
  }

  // Relatórios reais: extrato, meta, missoes, contrato, temporada, conquistas, prestigio, especializacao, reputacao, especialidades, jogosgold, historicoouro, statsouro
  if (cmd === 'meta') {
    if (args[0] && /^\d+$/.test(args[0])) { u.metaGolds = parseInt(args[0], 10); saveDB('golds_vida', gdb); }
    const alvoM = u.metaGolds || 10000;
    const atualM = (u.carteira || 0) + (u.banco || 0);
    await sock.sendMessage(from, { text: decorarNatal('🎯 Meta Financeira', `💰 Atual: *${atualM.toLocaleString('pt-BR')} G*  │  🎯 Meta: *${alvoM.toLocaleString('pt-BR')} G* (${Math.min(100, Math.round((atualM / alvoM) * 100))}%)\n› Definir meta: *!meta 50000*`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'missoes' || cmd === 'contrato') {
    await sock.sendMessage(from, { text: decorarNatal('📅 Missões & Contratos de Hoje', `1. Trabalhe com *!trabalhar* ou *!freelance* (+300 G)\n2. Plante e colha na *!plantar* / *!colher* (+400 G)\n3. Invista na *!bolsa comprar 200 BTC*\n4. Vença um *!quiz* ou *!anagrama* (+1.000 G)`) }, { quoted: msg });
    return true;
  }

  const totFinal = (u.carteira || 0) + (u.banco || 0) + (u.investido || 0);
  await sock.sendMessage(from, {
    text: decorarNatal(
      `📊 Relatório · !${cmd}`,
      `👤 *Titular:* *${nome}*\n💰 *Carteira:* ${(u.carteira || 0).toLocaleString('pt-BR')} G  │  🏦 *Banco:* ${(u.banco || 0).toLocaleString('pt-BR')} G\n📈 *Patrimônio:* *${totFinal.toLocaleString('pt-BR')} G*  │  🏅 *Reputação:* ${u.reputacao || 10}  │  💳 *Score:* ${u.score}/1000`
    )
  }, { quoted: msg });
  return true;
}

module.exports = { handleGolds4V33, ALL_GOLDS4_V33_COMMANDS };
