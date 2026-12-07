const dbData = require('../data/golds_db.json');
const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, barraProgresso, escolher } = require('../utils/natal');
const { gerarCardCarteiraGolds, gerarCardRankingUniversal } = require('../utils/cardsV22');

const empMap = new Map(dbData.empregos.map(x => [x.cmd, x]));
const casaMap = new Map(dbData.casas.map(x => [x.cmd, x]));
const movMap = new Map(dbData.moveis.map(x => [x.cmd, x]));
const veiMap = new Map(dbData.veiculos.map(x => [x.cmd, x]));
const emprMap = new Map(dbData.empresas.map(x => [x.cmd, x]));
const compMap = new Map(dbData.compras.map(x => [x.cmd, x]));
const viajMap = new Map(dbData.viagens.map(x => [x.cmd, x]));
const acaoMap = new Map(dbData.acoes.map(x => [x.cmd, x]));

const ALL_GOLDS_COMMANDS = [
  ...empMap.keys(), ...casaMap.keys(), ...movMap.keys(),
  ...veiMap.keys(), ...emprMap.keys(), ...compMap.keys(),
  ...viajMap.keys(), ...acaoMap.keys(),
  'roubar', 'bolsa', 'missoesgolds', 'resgatarmissao', 'abrirgoldsbox',
  'rankdinheiro', 'rankingdinheiro', 'topricos', 'lojacivilizacao', 'catalogogolds',
  'adddinheiro', 'addgolds', 'dardinheiro', 'removerdinheiro', 'remgolds', 'tirardinheiro', 'setdinheiro',
  'minerar', 'pescar', 'fazenda'
];

function fmt(n) {
  return Number(n || 0).toLocaleString('pt-BR') + ' G';
}

function getVida(db, userId, nome) {
  if (!db[userId]) {
    db[userId] = {
      id: userId,
      nome,
      carteira: 500,
      banco: 250,
      investido: 0,
      divida: 0,
      emprego: 'Estagiário Iniciante',
      salario: 180,
      nivelCargo: 1,
      estudos: 0,
      casa: 'Quarto Alugado',
      valorCasa: 0,
      moveis: [],
      veiculos: [],
      empresas: [],
      itens: [],
      fome: 85,
      energia: 90,
      saude: 100,
      felicidade: 85,
      higiene: 95,
      social: 50,
      fama: 10,
      viagens: [],
      ultimoDiario: 0,
      ultimoTrabalho: 0,
      ultimoLucro: 0,
      extrato: ['+500 G (Bônus inicial de vida)']
    };
  }
  db[userId].nome = nome;
  return db[userId];
}

function logExtrato(u, txt) {
  u.extrato = u.extrato || [];
  u.extrato.push(txt);
  if (u.extrato.length > 12) u.extrato.shift();
}

function classeSocial(u) {
  const total = u.carteira + u.banco + u.investido + u.valorCasa;
  if (total >= 500000) return 'Magnata Lendário ♛';
  if (total >= 150000) return 'Milionário VIP ★';
  if (total >= 45000) return 'Classe Alta ✦';
  if (total >= 12000) return 'Vida Confortável ◈';
  if (total >= 2500) return 'Estável ♪';
  return 'Iniciante na Cidade';
}

function pagar(u, valor) {
  if (u.carteira >= valor) { u.carteira -= valor; return true; }
  if (u.carteira + u.banco >= valor) {
    const falta = valor - u.carteira;
    u.carteira = 0;
    u.banco -= falta;
    return true;
  }
  return false;
}

function limparNumGolds(j) {
  return String(j || '').split('@')[0].split(':')[0].replace(/\D/g, '');
}

function ehSomenteNumeroDoBot(sock, msg, sender) {
  if (msg?.key?.fromMe) return true;
  const botNum = limparNumGolds(sock?.user?.id || process.env.NUMERO || '');
  const botLid = limparNumGolds(sock?.user?.lid || '');
  const sNum = limparNumGolds(sender);
  const sPn = limparNumGolds(msg?.key?.participantPn || msg?.key?.senderPn || '');
  if (botNum && (sNum === botNum || sPn === botNum)) return true;
  if (botLid && (sNum === botLid || sPn === botLid)) return true;
  return false;
}

async function handleGolds(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_GOLDS_COMMANDS.includes(cmd)) return false;

  const db = loadDB('golds_vida', {});
  const u = getVida(db, sender, pushName);

  // ==================== CONTROLE EXCLUSIVO DO NÚMERO DO BOT (!adddinheiro / !removerdinheiro / !setdinheiro) ====================
  if (['adddinheiro', 'addgolds', 'dardinheiro', 'removerdinheiro', 'remgolds', 'tirardinheiro', 'setdinheiro',
  'minerar', 'pescar', 'fazenda'].includes(cmd)) {
    if (!ehSomenteNumeroDoBot(sock, msg, sender)) {
      await sock.sendMessage(from, {
        text: decorarNatal('🔒 Acesso Exclusivo · Número do Bot', '◈ Apenas o *próprio número do bot* pode adicionar, remover ou definir dinheiro na civilização!')
      }, { quoted: msg });
      return true;
    }

    const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
      || msg.message?.extendedTextMessage?.contextInfo?.participant
      || null;
    const valorArg = args.find(a => /^\d+$/.test(a.replace(/[.,]/g, '')));
    const valor = parseInt(String(valorArg || '').replace(/[.,]/g, ''), 10);

    if (isNaN(valor) || valor < 0) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Banco Central · Controle do Bot',
          `Use informando o valor (sem marcar ninguém = altera o saldo do *PRÓPRIO BOT*, ou marque @membro!):\n\n` +
          `› *!adddinheiro 5000* _(adiciona no saldo do próprio bot)_\n` +
          `› *!adddinheiro 5000 @membro* _(adiciona para o membro)_\n` +
          `› *!removerdinheiro 2000* _(tira do próprio bot)_\n` +
          `› *!removerdinheiro 2000 @membro* _(tira do membro)_\n` +
          `› *!setdinheiro 10000 @membro* _(define saldo exato)_`
        )
      }, { quoted: msg });
      return true;
    }

    // Se não marcou ninguém -> altera o saldo do PRÓPRIO NÚMERO DO BOT!
    const botJid = sock?.user?.id ? `${limparNumGolds(sock.user.id)}@s.whatsapp.net` : sender;
    const alvoJid = mentioned || botJid;
    const ehProprioBot = !mentioned || limparNumGolds(alvoJid) === limparNumGolds(botJid);
    const alvoNome = ehProprioBot ? (pushName || 'Bot (Banco Central)') : `@${limparNumGolds(alvoJid)}`;
    const alvoU = getVida(db, alvoJid, alvoNome);

    let acaoTxt = '';
    if (['adddinheiro', 'addgolds', 'dardinheiro'].includes(cmd)) {
      alvoU.carteira = (alvoU.carteira || 0) + valor;
      logExtrato(alvoU, `+${valor} G (Banco Central · Bot)`);
      acaoTxt = `✦ Adicionado *+${fmt(valor)}* na carteira de *${alvoNome}*!`;
    } else if (['removerdinheiro', 'remgolds', 'tirardinheiro'].includes(cmd)) {
      let restante = valor;
      if (alvoU.carteira >= restante) {
        alvoU.carteira -= restante;
      } else {
        restante -= alvoU.carteira;
        alvoU.carteira = 0;
        alvoU.banco = Math.max(0, (alvoU.banco || 0) - restante);
      }
      logExtrato(alvoU, `-${valor} G (Removido · Bot)`);
      acaoTxt = `◈ Removido *-${fmt(valor)}* da conta de *${alvoNome}*!`;
    } else {
      alvoU.carteira = valor;
      logExtrato(alvoU, `= ${valor} G (Definido · Bot)`);
      acaoTxt = `✦ Carteira de *${alvoNome}* definida para *${fmt(valor)}*!`;
    }

    saveDB('golds_vida', db);
    let avUrl = null;
    try { avUrl = await sock.profilePictureUrl(alvoJid, 'image'); } catch {}
    const card = await gerarCardCarteiraGolds({ u: alvoU, avatarUrl: avUrl, classe: classeSocial(alvoU), posicao: 1 });
    const cap = decorarNatal(
      '🏦 Banco Central · Operação Concluída',
      `${acaoTxt}\n\n◈ *Carteira Atual:* ${fmt(alvoU.carteira)}\n◈ *Banco:* ${fmt(alvoU.banco)}\n★ *Total:* ${fmt(alvoU.carteira + alvoU.banco + alvoU.investido)}`
    );
    await sock.sendMessage(from, card ? { image: card, caption: cap, mentions: mentioned ? [mentioned] : undefined } : { text: cap, mentions: mentioned ? [mentioned] : undefined }, { quoted: msg });
    return true;
  }

  // ==================== MINERAÇÃO, PESCA & FAZENDA (ECONOMIA ATÔMICA v23!) ====================
  if (['minerar', 'pescar', 'fazenda'].includes(cmd)) {
    const mapas = {
      minerar: { tit: '⛏️ Mineração em Paris', min: 140, max: 420, achados: ['Cristal Turquesa', 'Pepita de Ouro', 'Minério de Prata', 'Rubi Bruto'] },
      pescar:  { tit: '🎣 Pesca no Rio Sena',  min: 110, max: 360, achados: ['Salmão Dourado', 'Baú Submerso', 'Carpa Brilhante', 'Relíquia Antiga'] },
      fazenda: { tit: '🌾 Colheita da Fazenda',min: 150, max: 450, achados: ['Trigo Premium', 'Cesta de Morangos', 'Mel Puro de Pollen', 'Maçãs Douradas'] }
    };
    const info = mapas[cmd];
    const ganho = Math.floor(Math.random() * (info.max - info.min)) + info.min;
    const item = escolher(info.achados);
    u.carteira = (u.carteira || 0) + ganho;
    u.energia = Math.max(10, (u.energia || 90) - 8);
    logExtrato(u, `+${ganho} G (${cmd}: ${item})`);
    saveDB('golds_vida', db);
    const saldoAtual = (u.carteira || 0) + (u.banco || 0);
    await sock.sendMessage(from, {
      text: decorarNatal(info.tit, `✦ *${pushName}* conseguiu *${item}* e vendeu por *+${fmt(ganho)}*!\n💰 *Saldo atualizado na hora:* *${fmt(saldoAtual)}* (Carteira: ${fmt(u.carteira)})`)
    }, { quoted: msg });
    return true;
  }

  // ==================== LOJA COMPLETA DA CIVILIZAÇÃO ====================
  if (cmd === 'lojacivilizacao' || cmd === 'catalogogolds') {
    const corpo =
      `🏙️ *CONSTRUA SUA CIVILIZAÇÃO NA YANG HOUSE!*\n\n` +
      `💼 *Empregos (${dbData.empregos.length}):* use *!emprego* _(ex: !emprego prefeito, !emprego astronauta, !emprego musico)_\n` +
      `🏠 *Imóveis & Mansões (${dbData.casas.length}):* use *!casa* _(ex: !casabarcoliberty, !casacasteloparis, !casailhaprivada)_\n` +
      `🛋️ *Móveis (${dbData.moveis.length}):* use *!movel* _(ex: !movelpcgamer, !movelpiscina)_\n` +
      `🏎️ *Veículos & Jatinhos (${dbData.veiculos.length}):* use *!carro* _(ex: !carrojatinho, !carriate, !carrotesla)_\n` +
      `🏢 *Empresas Lucrativas (${dbData.empresas.length}):* use *!empresa* _(ex: !empresabanco, !empresagravadora, !empresashopping)_\n` +
      `🛍️ *Shopping & Luxo (${dbData.compras.length}):* use *!comprar* _(ex: !comprarcoroadiamante, !comprarrolex, !comerbanquete)_\n` +
      `✈️ *Viagens (${dbData.viagens.length}):* use *!viajar* _(ex: !viajar paris, !viajar toquio)_\n` +
      `🐾 *Loja Pet:* use *!lojapet* para equipar seu pet para batalhas!\n\n` +
      `› Veja seu cartão bancário em *!golds* e o Top 10 em *!rankdinheiro*!`;
    await sock.sendMessage(from, { text: decorarNatal('Catálogo da Civilização · Golds', corpo) }, { quoted: msg });
    return true;
  }

  // 1. ESCOLHER PROFISSÃO (35 cmds)
  if (empMap.has(cmd)) {
    const e = empMap.get(cmd);
    u.emprego = e.nome;
    u.salario = e.salario;
    u.nivelCargo = 1;
    saveDB('golds_vida', db);
    await sock.sendMessage(from, {
      text: decorarNatal('Novo Emprego!', `✦ *${pushName}* foi contratado(a) como *${e.nome}*!\n◈ *Salário Base:* ${fmt(e.salario)} por expediente\n› Use *!trabalhar* para começar a faturar Golds e *!estudar* para conseguir promoções!`)
    }, { quoted: msg });
    return true;
  }

  // 2. COMPRAR CASA / IMÓVEL (25 cmds)
  if (casaMap.has(cmd)) {
    const c = casaMap.get(cmd);
    if (!pagar(u, c.preco)) {
      await sock.sendMessage(from, {
        text: decorarNatal('Golds Insuficientes', `◈ *${c.nome}* custa *${fmt(c.preco)}*.\n◈ Seu saldo total: *${fmt(u.carteira + u.banco)}*\n› Trabalhe com *!trabalhar* ou pegue *!diario*!`)
      }, { quoted: msg });
      return true;
    }
    u.casa = c.nome;
    u.valorCasa = c.preco;
    u.felicidade = Math.min(100, u.felicidade + 25);
    logExtrato(u, `-${c.preco} G (Comprou ${c.nome})`);
    saveDB('golds_vida', db);
    await sock.sendMessage(from, {
      text: decorarNatal('Chaves na Mão!', `✦ Parabéns, *${pushName}*! Você comprou *${c.nome}* por *${fmt(c.preco)}*!\n◈ Decore com móveis (*!movelpcgamer*, *!movelestudio*, *!movelpiscina*) e veja tudo em *!minhacasa*!`)
    }, { quoted: msg });
    return true;
  }

  // 3. MÓVEIS & DECORAÇÃO (20 cmds)
  if (movMap.has(cmd)) {
    const m = movMap.get(cmd);
    if (!pagar(u, m.preco)) {
      await sock.sendMessage(from, { text: decorarNatal('Loja de Móveis', `◈ *${m.nome}* custa *${fmt(m.preco)}*. Você tem *${fmt(u.carteira + u.banco)}*.`) }, { quoted: msg });
      return true;
    }
    if (!u.moveis.includes(m.nome)) u.moveis.push(m.nome);
    u.valorCasa += Math.floor(m.preco * 0.7);
    u.felicidade = Math.min(100, u.felicidade + 12);
    logExtrato(u, `-${m.preco} G (${m.nome})`);
    saveDB('golds_vida', db);
    await sock.sendMessage(from, { text: decorarNatal('Casa Decorada!', `✦ *${m.nome}* instalado em *${u.casa}*!\n◈ Total de móveis: *${u.moveis.length}*`) }, { quoted: msg });
    return true;
  }

  // 4. VEÍCULOS (20 cmds)
  if (veiMap.has(cmd)) {
    const v = veiMap.get(cmd);
    if (!pagar(u, v.preco)) {
      await sock.sendMessage(from, { text: decorarNatal('Concessionária', `◈ *${v.nome}* custa *${fmt(v.preco)}*. Seu saldo: *${fmt(u.carteira + u.banco)}*.`) }, { quoted: msg });
      return true;
    }
    if (!u.veiculos.includes(v.nome)) u.veiculos.push(v.nome);
    u.fama += 15;
    logExtrato(u, `-${v.preco} G (${v.nome})`);
    saveDB('golds_vida', db);
    await sock.sendMessage(from, { text: decorarNatal('Novo Veículo na Garagem!', `✦ *${pushName}* comprou *${v.nome}* por *${fmt(v.preco)}*!\n› Veja sua frota em *!garagem* ou dê um rolê com *!passearcarro*!`) }, { quoted: msg });
    return true;
  }

  // 5. EMPRESAS (20 cmds)
  if (emprMap.has(cmd)) {
    const emp = emprMap.get(cmd);
    if (!pagar(u, emp.preco)) {
      await sock.sendMessage(from, { text: decorarNatal('Abrir Empresa', `◈ *${emp.nome}* requer capital de *${fmt(emp.preco)}* (rende *${fmt(emp.lucro)}* por coleta!).`) }, { quoted: msg });
      return true;
    }
    u.empresas.push({ nome: emp.nome, lucro: emp.lucro, nivel: 1, funcionarios: 2 });
    u.fama += 25;
    logExtrato(u, `-${emp.preco} G (Abriu ${emp.nome})`);
    saveDB('golds_vida', db);
    await sock.sendMessage(from, {
      text: decorarNatal('Empresa Inaugurada!', `♛ *${pushName}* abriu *${emp.nome}*!\n◈ Lucro por coleta: *${fmt(emp.lucro)}*\n› Use *!coletarlucro* para recolher seus rendimentos!`)
    }, { quoted: msg });
    return true;
  }

  // 6. COMIDAS & COMPRAS (30 cmds)
  if (compMap.has(cmd)) {
    const item = compMap.get(cmd);
    if (!pagar(u, item.preco)) {
      await sock.sendMessage(from, { text: decorarNatal('Saldo Insuficiente', `◈ *${item.nome}* custa *${fmt(item.preco)}*.`) }, { quoted: msg });
      return true;
    }
    if (item.fome > 0) {
      u.fome = Math.min(100, u.fome + item.fome);
      u.energia = Math.min(100, u.energia + 10);
    } else {
      u.itens.push(item.nome);
      u.fama += 8;
    }
    u.felicidade = Math.min(100, u.felicidade + item.feliz);
    logExtrato(u, `-${item.preco} G (${item.nome})`);
    saveDB('golds_vida', db);
    await sock.sendMessage(from, {
      text: decorarNatal(item.fome > 0 ? 'Refeição Deliciosa!' : 'Compra Realizada!', `✦ *${pushName}* adquiriu *${item.nome}* por *${fmt(item.preco)}*!\n◈ Saciedade: ${u.fome}% │ Felicidade: ${u.felicidade}% │ Saldo restante atualizado: ${fmt(u.carteira + u.banco)}`)
    }, { quoted: msg });
    return true;
  }

  // 7. VIAGENS (15 cmds)
  if (viajMap.has(cmd)) {
    const vj = viajMap.get(cmd);
    if (!pagar(u, vj.preco)) {
      await sock.sendMessage(from, { text: decorarNatal('Agência de Viagens', `◈ Passagem para *${vj.nome}* custa *${fmt(vj.preco)}*.`) }, { quoted: msg });
      return true;
    }
    if (!u.viagens.includes(vj.nome)) u.viagens.push(vj.nome);
    u.felicidade = 100;
    u.social = Math.min(100, u.social + 20);
    u.fama += 20;
    logExtrato(u, `-${vj.preco} G (Viagem: ${vj.nome})`);
    saveDB('golds_vida', db);
    await sock.sendMessage(from, {
      text: decorarNatal(`Boa Viagem · ${vj.nome}`, `✦ *${pushName}* embarcou para *${vj.nome}*!\n◈ Felicidade: *100%* │ Passaporte: *${u.viagens.length} destino(s)* carimbado(s)!`)
    }, { quoted: msg });
    return true;
  }

  // 8. AÇÕES PRINCIPAIS DE GOLDS, BANCO, TRABALHO E VIDA REAL (85 cmds)
  if (['golds', 'saldo', 'carteira', 'banco', 'patrimonio'].includes(cmd)) {
    const alvoJid = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
      || msg.message?.extendedTextMessage?.contextInfo?.participant
      || sender;
    const alvoU = alvoJid === sender ? u : getVida(db, alvoJid, '@' + limparNumGolds(alvoJid));
    const ordenados = Object.values(db).sort((a, b) => (b.carteira + b.banco + b.investido + b.valorCasa) - (a.carteira + a.banco + a.investido + a.valorCasa));
    const pos = Math.max(1, ordenados.findIndex(x => x.id === alvoJid) + 1);
    let avUrl = null;
    try { avUrl = await sock.profilePictureUrl(alvoJid, 'image'); } catch {}

    const card = await gerarCardCarteiraGolds({ u: alvoU, avatarUrl: avUrl, classe: classeSocial(alvoU), posicao: pos });
    const cap = decorarNatal(
      `Finanças · ${alvoU.nome}`,
      `◈ *Carteira:* ${fmt(alvoU.carteira)}  │  *Banco:* ${fmt(alvoU.banco)}\n` +
      `◈ *Investido:* ${fmt(alvoU.investido)}  │  *Imóvel:* ${fmt(alvoU.valorCasa)}\n` +
      `★ *Patrimônio Total:* ${fmt(alvoU.carteira + alvoU.banco + alvoU.investido + alvoU.valorCasa)}\n` +
      `♛ *Rank:* #${pos} · *Classe:* ${classeSocial(alvoU)}\n\n› Veja tudo pra comprar em *!lojacivilizacao*!`
    );
    await sock.sendMessage(from, card ? { image: card, caption: cap, mentions: [alvoJid] } : { text: cap, mentions: [alvoJid] }, { quoted: msg });
    return true;
  }

  if (cmd === 'minhavida' || cmd === 'estilodevida') {
    await sock.sendMessage(from, {
      text: decorarNatal(
        `Vida Real · ${pushName}`,
        `♛ *Classe:* ${classeSocial(u)}\n` +
        `◈ *Golds:* ${fmt(u.carteira + u.banco)} (Carteira: ${fmt(u.carteira)})\n` +
        `◈ *Emprego:* ${u.emprego} (Nv.${u.nivelCargo} · ${fmt(u.salario)})\n` +
        `◈ *Casa:* ${u.casa} (${u.moveis.length} móveis)\n` +
        `◈ *Garagem:* ${u.veiculos.length} veículo(s) │ *Empresas:* ${u.empresas.length}\n\n` +
        `✦ *Saciedade:* ${barraProgresso(u.fome, 100, 8)}\n` +
        `✦ *Energia:*   ${barraProgresso(u.energia, 100, 8)}\n` +
        `✦ *Saúde:*     ${barraProgresso(u.saude, 100, 8)}\n` +
        `✦ *Felicidade:*${barraProgresso(u.felicidade, 100, 8)}\n` +
        `✦ *Social:*    ${barraProgresso(u.social, 100, 8)}`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'trabalhar' || cmd === 'horaextra' || cmd === 'freelance' || cmd === 'bico') {
    if (u.energia < 15) {
      await sock.sendMessage(from, { text: decorarNatal('Sem Energia!', '◈ Você está exausto(a)! Durma com *!dormirvida* ou coma algo (*!comercafe*) antes de trabalhar.') }, { quoted: msg });
      return true;
    }
    const mult = cmd === 'horaextra' ? 1.5 : cmd === 'freelance' ? 1.2 : cmd === 'bico' ? 0.7 : 1;
    const ganho = Math.round((u.salario + (u.nivelCargo - 1) * 85 + u.estudos * 15) * mult);
    u.carteira += ganho;
    u.energia = Math.max(0, u.energia - (cmd === 'horaextra' ? 28 : 16));
    u.fome = Math.max(0, u.fome - 12);
    logExtrato(u, `+${ganho} G (${cmd}: ${u.emprego})`);
    saveDB('golds_vida', db);
    await sock.sendMessage(from, {
      text: decorarNatal('Expediente Concluído!', `✦ *${pushName}* trabalhou como *${u.emprego}* e recebeu *+${fmt(ganho)}*!\n◈ Carteira: *${fmt(u.carteira)}* │ Energia: ${u.energia}% │ Fome: ${u.fome}%`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'diario' || cmd === 'semanal' || cmd === 'mensal' || cmd === 'bonusnatal') {
    const premios = { diario: 450, semanal: 1500, mensal: 3500, bonusnatal: 1200 };
    const esperaMs = { diario: 12 * 3600000, semanal: 72 * 3600000, mensal: 168 * 3600000, bonusnatal: 24 * 3600000 };
    const campo = `ultimo_${cmd}`;
    const agora = Date.now();
    if (u[campo] && agora - u[campo] < esperaMs[cmd]) {
      const faltaH = Math.ceil((esperaMs[cmd] - (agora - u[campo])) / 3600000);
      await sock.sendMessage(from, { text: decorarNatal('Bônus em Recarga', `◈ Você já coletou *!${cmd}* recentemente! Volte em *~${faltaH}h*.`) }, { quoted: msg });
      return true;
    }
    u[campo] = agora;
    u.carteira += premios[cmd];
    logExtrato(u, `+${premios[cmd]} G (${cmd})`);
    saveDB('golds_vida', db);
    await sock.sendMessage(from, { text: decorarNatal(`Bônus Coletado · !${cmd}`, `★ *+${fmt(premios[cmd])}* adicionados à sua carteira!\n◈ Novo saldo: *${fmt(u.carteira)}*`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'depositar' || cmd === 'sacar') {
    const valRaw = (args[0] || '').toLowerCase();
    const origem = cmd === 'depositar' ? u.carteira : u.banco;
    const val = (valRaw === 'tudo' || valRaw === 'all') ? origem : parseInt(valRaw, 10);
    if (!val || val <= 0 || val > origem) {
      await sock.sendMessage(from, { text: decorarNatal('Banco', `Use: *!${cmd} <valor>* ou *!${cmd} tudo*\n◈ Disponível: *${fmt(origem)}*`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'depositar') { u.carteira -= val; u.banco += val; }
    else { u.banco -= val; u.carteira += val; }
    saveDB('golds_vida', db);
    await sock.sendMessage(from, { text: decorarNatal('Operação Bancária', `✦ *${fmt(val)}* ${cmd === 'depositar' ? 'depositados no banco' : 'sacados para a carteira'}!\n◈ Carteira: ${fmt(u.carteira)} │ Banco: ${fmt(u.banco)}`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'pix' || cmd === 'transferir') {
    const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
      || msg.message?.extendedTextMessage?.contextInfo?.participant;
    const valor = parseInt(args.find(a => /^\d+$/.test(a)), 10);
    if (!mentioned || !valor || valor <= 0) {
      await sock.sendMessage(from, { text: decorarNatal('Pix de Golds', 'Marque ou responda alguém com o valor!\n› Exemplo: *!pix @amigo 500*') }, { quoted: msg });
      return true;
    }
    if (!pagar(u, valor)) {
      await sock.sendMessage(from, { text: decorarNatal('Pix Recusado', `Você não tem *${fmt(valor)}* disponível!`) }, { quoted: msg });
      return true;
    }
    const alvo = getVida(db, mentioned, '@' + mentioned.split('@')[0]);
    alvo.banco += valor;
    logExtrato(u, `-${valor} G (Pix enviado)`);
    logExtrato(alvo, `+${valor} G (Pix de ${pushName})`);
    saveDB('golds_vida', db);
    await sock.sendMessage(from, {
      text: decorarNatal('Pix Enviado!', `✦ *${pushName}* transferiu *${fmt(valor)}* para @${mentioned.split('@')[0]}!`),
      mentions: [mentioned]
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'apostar' || cmd === 'roletagold' || cmd === 'cassino' || cmd === 'raspadinha' || cmd === 'loteria') {
    const valor = parseInt(args[0], 10) || 100;
    if (valor <= 0 || !pagar(u, valor)) {
      await sock.sendMessage(from, { text: decorarNatal('Aposta', `Saldo insuficiente para apostar *${fmt(valor)}*!`) }, { quoted: msg });
      return true;
    }
    const ganhou = Math.random() < 0.48;
    const mult = cmd === 'loteria' ? 4 : cmd === 'cassino' ? 2.5 : 2;
    if (ganhou) {
      const premio = Math.round(valor * mult);
      u.carteira += premio;
      logExtrato(u, `+${premio} G (${cmd})`);
      saveDB('golds_vida', db);
      await sock.sendMessage(from, { text: decorarNatal('Vitória nos Golds!', `★ Sorte grande! *${pushName}* ganhou *+${fmt(premio)}* em *!${cmd}*!\n◈ Carteira: *${fmt(u.carteira)}*`) }, { quoted: msg });
    } else {
      logExtrato(u, `-${valor} G (${cmd})`);
      saveDB('golds_vida', db);
      await sock.sendMessage(from, { text: decorarNatal('Não Foi Desta Vez', `◈ Você perdeu *${fmt(valor)}* em *!${cmd}*. Carteira: *${fmt(u.carteira)}*`) }, { quoted: msg });
    }
    return true;
  }

  if (cmd === 'investir' || cmd === 'cripto') {
    const val = parseInt(args[0], 10) || 300;
    if (!pagar(u, val)) {
      await sock.sendMessage(from, { text: decorarNatal('Investimentos', `Você precisa de *${fmt(val)}* para investir!`) }, { quoted: msg });
      return true;
    }
    u.investido += val;
    saveDB('golds_vida', db);
    await sock.sendMessage(from, { text: decorarNatal('Investimento Aplicado', `✦ *${fmt(val)}* aplicados na Bolsa/ViperCoin!\n◈ Total investido: *${fmt(u.investido)}* — resgate com rendimento usando *!resgatar*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'resgatar' || cmd === 'juros') {
    if (u.investido <= 0 && cmd === 'resgatar') {
      await sock.sendMessage(from, { text: decorarNatal('Bolsa', 'Você não tem valores investidos! Use *!investir 500*.') }, { quoted: msg });
      return true;
    }
    if (cmd === 'resgatar') {
      const fator = 0.85 + Math.random() * 0.5; // -15% a +35%
      const total = Math.round(u.investido * fator);
      const dif = total - u.investido;
      u.investido = 0;
      u.banco += total;
      saveDB('golds_vida', db);
      await sock.sendMessage(from, { text: decorarNatal('Resgate da Bolsa', `✦ Você resgatou *${fmt(total)}* (${dif >= 0 ? 'lucro +' : ''}${fmt(dif)}) direto para o banco!`) }, { quoted: msg });
      return true;
    }
    const rend = Math.max(15, Math.round(u.banco * 0.04));
    u.banco += rend;
    saveDB('golds_vida', db);
    await sock.sendMessage(from, { text: decorarNatal('Rendimento Bancário', `✦ Sua poupança rendeu *+${fmt(rend)}*! Banco: *${fmt(u.banco)}*`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'coletarlucro' || cmd === 'minhasempresas') {
    if (!u.empresas.length) {
      await sock.sendMessage(from, { text: decorarNatal('Empresas', 'Você ainda não tem empresa! Abra uma com *!empresapadaria*, *!empresacafeteria* ou *!empresagamedev*.') }, { quoted: msg });
      return true;
    }
    if (cmd === 'minhasempresas') {
      const txt = u.empresas.map((e, i) => `${i + 1}. *${e.nome}* (Nv.${e.nivel}) — Rende ${fmt(e.lucro * e.nivel)}`).join('\n');
      await sock.sendMessage(from, { text: decorarNatal('Suas Empresas', `${txt}\n\n› Recolha ganhos com *!coletarlucro*!`) }, { quoted: msg });
      return true;
    }
    const total = u.empresas.reduce((acc, e) => acc + e.lucro * e.nivel, 0);
    u.banco += total;
    logExtrato(u, `+${total} G (Lucro das empresas)`);
    saveDB('golds_vida', db);
    await sock.sendMessage(from, { text: decorarNatal('Lucro Recolhido!', `♛ Suas *${u.empresas.length} empresa(s)* renderam *+${fmt(total)}* direto no banco!`) }, { quoted: msg });
    return true;
  }

  if (['rankgolds', 'topricos', 'rankdinheiro', 'rankingdinheiro'].includes(cmd)) {
    const top = Object.values(db)
      .map(x => ({ id: x.id, nome: x.nome, total: (x.carteira || 0) + (x.banco || 0) + (x.investido || 0) + (x.valorCasa || 0), emprego: x.emprego }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);
    const mentions = top.map(x => x.id).filter(Boolean);
    const txt = top.map((x, i) => `${i + 1}º ♛ ${x.id ? '@' + x.id.split('@')[0] : '*' + x.nome + '*'} — *${fmt(x.total)}* _(${x.emprego})_`).join('\n') || 'Ninguém no ranking ainda!';
    const card = top.length ? await gerarCardRankingUniversal({
      titulo: 'TOP 10 MAIS RICOS · CIVILIZAÇÃO',
      subtitulo: 'RANKING DE PATRIMÔNIO EM GOLDS (CARTEIRA + BANCO + IMÓVEIS)',
      cor1: '#090d16', cor2: '#422006', accent: '#facc15',
      itens: top.map(x => ({ nome: x.nome || x.id?.split('@')[0], valorNum: x.total, rotulo: fmt(x.total) }))
    }) : null;
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('Ranking Dinheiro · Top 10 Golds', txt), mentions } : { text: decorarNatal('Top 10 Mais Ricos · Golds', txt), mentions }, { quoted: msg });
    return true;
  }

  // NOVO: ROUBAR GOLDS (com risco de multa!)
  if (cmd === 'roubar') {
    const alvoJid = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
      || msg.message?.extendedTextMessage?.contextInfo?.participant;
    if (!alvoJid || alvoJid === sender) {
      await sock.sendMessage(from, { text: decorarNatal('Assalto de Golds', 'Marque alguém para tentar roubar da carteira (o dinheiro no banco é protegido!): *!roubar @pessoa*') }, { quoted: msg });
      return true;
    }
    const alvo = getVida(db, alvoJid, '@' + alvoJid.split('@')[0]);
    if ((alvo.carteira || 0) < 50) {
      await sock.sendMessage(from, { text: decorarNatal('Carteira Vazia', `◈ @${alvoJid.split('@')[0]} guardou tudo no banco (menos de 50 G na carteira)!`), mentions: [alvoJid] }, { quoted: msg });
      return true;
    }
    const sucesso = Math.random() < 0.45;
    if (sucesso) {
      const roubado = Math.max(30, Math.floor(alvo.carteira * (0.15 + Math.random() * 0.25)));
      alvo.carteira -= roubado;
      u.carteira += roubado;
      logExtrato(u, `+${roubado} G (Roubou carteira)`);
      saveDB('golds_vida', db);
      await sock.sendMessage(from, {
        text: decorarNatal('Golpe Bem-Sucedido!', `✦ *${pushName}* levou *${fmt(roubado)}* da carteira de @${alvoJid.split('@')[0]}!
› Dica: guarde seus Golds no banco com *!depositar tudo*!`),
        mentions: [alvoJid]
      }, { quoted: msg });
    } else {
      const multa = Math.min(u.carteira, 180);
      u.carteira -= multa;
      logExtrato(u, `-${multa} G (Multa policial)`);
      saveDB('golds_vida', db);
      await sock.sendMessage(from, {
        text: decorarNatal('Pego em Flagrante!', `✕ *${pushName}* tentou roubar @${alvoJid.split('@')[0]}, mas a polícia apareceu!
◈ Multa paga: *-${fmt(multa)}*`),
        mentions: [alvoJid]
      }, { quoted: msg });
    }
    return true;
  }

  // NOVO: BOLSA DE VALORES AO VIVO
  if (cmd === 'bolsa') {
    const acoes = [
      { nome: 'ViperTech', var: (Math.random() * 24 - 8).toFixed(1) },
      { nome: 'ParisModa', var: (Math.random() * 20 - 7).toFixed(1) },
      { nome: 'KwamiEnergy', var: (Math.random() * 28 - 9).toFixed(1) },
      { nome: 'NeveBank', var: (Math.random() * 14 - 4).toFixed(1) }
    ];
    const linhas = acoes.map(a => `◈ *${a.nome}:* ${Number(a.var) >= 0 ? '▲ +' : '▼ '}${a.var}%`).join('\n');
    await sock.sendMessage(from, {
      text: decorarNatal('Bolsa de Valores · Golds', `${linhas}\n\n◈ Seu valor aplicado agora: *${fmt(u.investido)}*\n› Invista com *!investir 500* e saque o lucro com *!resgatar*!`)
    }, { quoted: msg });
    return true;
  }

  // NOVO: CAIXA MISTERIOSA DE GOLDS (500 G -> prêmios de até 3.500 G ou itens raros!)
  if (cmd === 'abrirgoldsbox') {
    if (!pagar(u, 500)) {
      await sock.sendMessage(from, { text: decorarNatal('Caixa Misteriosa', '◈ A Caixa Misteriosa custa *500 G*! Você tem ' + fmt(u.carteira + u.banco) + '.') }, { quoted: msg });
      return true;
    }
    const r = Math.random();
    let msgPremio = '';
    if (r < 0.12) {
      u.carteira += 3200;
      msgPremio = '♛ *JACKPOT LENDÁRIO!* Você achou *+3.200 G* em barras douradas!';
    } else if (r < 0.30) {
      const itemRaro = escolher(['Relógio de Platina', 'Guitarra Edição Ouro', 'Ingresso VIP Paris', 'Drone Dourado']);
      u.itens.push(itemRaro);
      u.fama += 35;
      msgPremio = `★ *ITEM RARO!* Você ganhou *${itemRaro}* (+35 Fama)!`;
    } else if (r < 0.70) {
      const ganho = Math.floor(Math.random() * 650) + 450;
      u.carteira += ganho;
      msgPremio = `✦ Você achou *+${fmt(ganho)}* dentro da caixa!`;
    } else {
      u.carteira += 200;
      msgPremio = '◈ Caixa simples: recuperou *+200 G*!';
    }
    saveDB('golds_vida', db);
    await sock.sendMessage(from, { text: decorarNatal('Caixa Misteriosa Aberta!', msgPremio) }, { quoted: msg });
    return true;
  }

  // NOVO: MISSÕES DIÁRIAS DE GOLDS
  if (cmd === 'missoesgolds' || cmd === 'resgatarmissao') {
    const hoje = new Date().toLocaleDateString('pt-BR');
    if (cmd === 'resgatarmissao') {
      if (u.ultimaMissao === hoje) {
        await sock.sendMessage(from, { text: decorarNatal('Missão Já Resgatada', '◈ Você já resgatou sua recompensa diária de missões hoje! Volte amanhã.') }, { quoted: msg });
        return true;
      }
      u.ultimaMissao = hoje;
      u.banco += 950;
      logExtrato(u, '+950 G (Missões Diárias)');
      saveDB('golds_vida', db);
      await sock.sendMessage(from, { text: decorarNatal('Missões Concluídas!', '★ Recompensa de *+950 G* depositada no seu banco!') }, { quoted: msg });
      return true;
    }
    await sock.sendMessage(from, {
      text: decorarNatal(
        'Missões Diárias · Golds',
        `1. Trabalhe 1 expediente (*!trabalhar*)\n` +
        `2. Cuide da sua saúde (*!banho* ou *!academia*)\n` +
        `3. Faça um investimento (*!investir 200*)\n\n` +
        `★ *Prêmio:* +950 Golds no banco\n` +
        `› Status de hoje: ${u.ultimaMissao === hoje ? 'Concluída ✓' : 'Disponível — use *!resgatarmissao*!'}`
      )
    }, { quoted: msg });
    return true;
  }

  // Ações de rotina de vida (dormir, banho, academia, estudar, promoção, casa, garagem, mochila, etc.)
  if (cmd === 'dormirvida' || cmd === 'descansar') { u.energia = 100; u.saude = Math.min(100, u.saude + 10); saveDB('golds_vida', db); }
  if (cmd === 'banho') { u.higiene = 100; u.felicidade = Math.min(100, u.felicidade + 8); saveDB('golds_vida', db); }
  if (cmd === 'hospital') { u.saude = 100; saveDB('golds_vida', db); }
  if (cmd === 'academia' || cmd === 'correrparque') { u.saude = Math.min(100, u.saude + 15); u.energia = Math.max(0, u.energia - 12); saveDB('golds_vida', db); }
  if (cmd === 'estudar' || cmd === 'faculdade' || cmd === 'curso') { u.estudos += 1; u.energia = Math.max(0, u.energia - 10); saveDB('golds_vida', db); }
  if (cmd === 'promocao') { u.nivelCargo += 1; u.salario += 95; saveDB('golds_vida', db); }
  if (cmd === 'cozinhar') { u.fome = Math.min(100, u.fome + 35); saveDB('golds_vida', db); }
  if (['spa', 'cinema', 'shopping', 'praia', 'parquediversao', 'sairamigos', 'festanoturna', 'festaemcasa'].includes(cmd)) {
    u.felicidade = Math.min(100, u.felicidade + 20);
    u.social = Math.min(100, u.social + 15);
    saveDB('golds_vida', db);
  }

  const respostasRapidas = {
    minhacasa: `◈ *Imóvel:* ${u.casa} (Valor: ${fmt(u.valorCasa)})\n◈ *Móveis (${u.moveis.length}):* ${u.moveis.join(', ') || 'Nenhum ainda (!movelpcgamer)'}`,
    garagem: `◈ *Veículos (${u.veiculos.length}):* ${u.veiculos.join(', ') || 'Garagem vazia (!carromoto, !carroporsche)'}`,
    mochila: `◈ *Itens (${u.itens.length}):* ${u.itens.slice(-15).join(', ') || 'Mochila vazia (!comprarcelular, !comprarguitarra)'}`,
    extrato: `◈ *Últimas movimentações:*\n${(u.extrato || []).slice(-8).map(x => `› ${x}`).join('\n')}`,
    patrimonio: `♛ *Patrimônio Total de ${pushName}:*\n◈ Dinheiro + Banco: ${fmt(u.carteira + u.banco)}\n◈ Investido: ${fmt(u.investido)}\n◈ Casa + Móveis: ${fmt(u.valorCasa)}\n★ *TOTAL:* ${fmt(u.carteira + u.banco + u.investido + u.valorCasa)}`,
    curriculo: `◈ *Profissão:* ${u.emprego} (Nível ${u.nivelCargo})\n◈ *Salário:* ${fmt(u.salario)}\n◈ *Cursos/Estudos:* ${u.estudos} concluído(s)`,
    guiagolds: '◈ *Comece sua Vida em Golds:*\n1. Escolha profissão: *!empregoprogramador*, *!empregomusico*, *!empregochef*\n2. Trabalhe e colete: *!trabalhar*, *!diario*, *!pix*\n3. Compre casa & carro: *!casamansao*, *!movelestudio*, *!carroporsche*\n4. Abra empresa: *!empresagamedev* e recolha *!coletarlucro*\n5. Veja tudo em: *!minhavida* e *!rankgolds*!'
  };

  const infoAcao = acaoMap.get(cmd);
  await sock.sendMessage(from, {
    text: decorarNatal(
      infoAcao ? infoAcao.nome : `Vida · ${cmd}`,
      respostasRapidas[cmd] || `✦ *${pushName}* realizou: *${infoAcao?.nome || cmd}*!\n◈ Carteira: ${fmt(u.carteira)} │ Energia: ${u.energia}% │ Felicidade: ${u.felicidade}%`
    )
  }, { quoted: msg });
  return true;
}

module.exports = { handleGolds, ALL_GOLDS_COMMANDS };
