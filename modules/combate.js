const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, barraProgresso, escolher } = require('../utils/natal');

const CLASSES = {
  classeespadachim: { nome: 'Espadachim', atk: 24, def: 16, mana: 80 },
  classemago: { nome: 'Mago Arcano', atk: 28, def: 12, mana: 140 },
  classebardo: { nome: 'Bardo Ressonante', atk: 20, def: 18, mana: 120 },
  classeladino: { nome: 'Ladino Sombrio', atk: 26, def: 14, mana: 95 },
  classeguardiao: { nome: 'Guardião Temporal', atk: 19, def: 25, mana: 110 },
  classearqueiro: { nome: 'Arqueiro Estelar', atk: 25, def: 14, mana: 90 },
  classealquimista: { nome: 'Alquimista', atk: 21, def: 17, mana: 130 },
  classepaladino: { nome: 'Paladino da Neve', atk: 22, def: 23, mana: 100 }
};

const MAGIAS = {
  magiafogo: { nome: 'Chama Carmesim', dano: 32, mana: 20 },
  magiagelo: { nome: 'Lança Glacial', dano: 30, mana: 18 },
  magiaraio: { nome: 'Trovão Celestial', dano: 38, mana: 26 },
  magiasombra: { nome: 'Eclipse Sombrio', dano: 35, mana: 24 },
  magialuz: { nome: 'Clarão Solar', dano: 28, mana: 16 },
  magiatempo: { nome: 'Eco da Segunda Chance', dano: 42, mana: 32 },
  magiavento: { nome: 'Tempestade Cortante', dano: 29, mana: 17 },
  magiamelodia: { nome: 'Sinfonia Atordoante', dano: 34, mana: 22 },
  magiacristal: { nome: 'Prisão de Cristal', dano: 31, mana: 20 },
  magiacaos: { nome: 'Explosão Cósmica', dano: 48, mana: 38 }
};

const ARMAS = {
  armaespada: { nome: 'Espada de Gelo Eterno', bonus: 12 },
  armacajado: { nome: 'Cajado das Estrelas', bonus: 14 },
  armalira: { nome: 'Lira de Viperion', bonus: 13 },
  armaarco: { nome: 'Arco Lunar', bonus: 12 },
  armaadaga: { nome: 'Adagas Gêmeas Sombrias', bonus: 15 },
  armalanca: { nome: 'Lança do Guardião', bonus: 14 },
  armamachado: { nome: 'Machado Rúnico', bonus: 16 },
  armaescudo: { nome: 'Escudo Real Indestrutível', bonus: 11 }
};

const ALL_COMBATE_COMMANDS = [
  'meuheroiarena', 'duelar', 'atacarboss', 'invocarboss', 'bossstatus', 'defenderarena',
  'curararena', 'meditarmana', 'treinararena', 'explorarcalabouco', 'abrirbau', 'forjaritem',
  'armaduraferro', 'armaduraouro', 'armaduracristal', 'armaduracosmica',
  'pocaovida', 'pocaomana', 'pocaoforca', 'pocaoescudo',
  'combofatal', 'esquivar', 'contraataque', 'invocarpetbatalha', 'bencaoarena',
  'torneioarena', 'missoesarena', 'conquistasarena', 'rankarena',
  ...Object.keys(CLASSES),
  ...Object.keys(MAGIAS),
  ...Object.keys(ARMAS)
];

function getLutador(db, id, nome) {
  if (!db.lutadores[id]) {
    db.lutadores[id] = {
      id, nome, classe: 'Aprendiz', nivel: 1, xp: 0,
      hp: 120, hpMax: 120, mana: 100, manaMax: 100,
      atk: 18, def: 12, arma: 'Adaga Simples', bonusArma: 4,
      armadura: 'Capa de Inverno', vitorias: 0, bossesDerrotados: 0
    };
  }
  db.lutadores[id].nome = nome;
  return db.lutadores[id];
}

async function handleCombate(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_COMBATE_COMMANDS.includes(cmd)) return false;

  const db = loadDB('arena_combate', { lutadores: {}, boss: null });
  const l = getLutador(db, sender, pushName);

  if (CLASSES[cmd]) {
    const c = CLASSES[cmd];
    l.classe = c.nome; l.atk = c.atk + l.nivel * 2; l.def = c.def + l.nivel;
    l.manaMax = c.mana; l.mana = c.mana;
    saveDB('arena_combate', db);
    await sock.sendMessage(from, {
      text: decorarNatal(`Classe Escolhida · ${c.nome}`, `✦ *${pushName}* agora luta como *${c.nome}*!\n◈ ATK: ${l.atk} │ DEF: ${l.def} │ Mana: ${l.manaMax}`)
    }, { quoted: msg });
    return true;
  }

  if (ARMAS[cmd]) {
    const a = ARMAS[cmd];
    l.arma = a.nome; l.bonusArma = a.bonus;
    saveDB('arena_combate', db);
    await sock.sendMessage(from, {
      text: decorarNatal('Arma Equipada!', `⚔ *${pushName}* empunhou *${a.nome}* (+${a.bonus} ATK)!`)
    }, { quoted: msg });
    return true;
  }

  if (MAGIAS[cmd]) {
    const m = MAGIAS[cmd];
    if (l.mana < m.mana) {
      await sock.sendMessage(from, { text: decorarNatal('Mana Insuficiente', `◈ *${m.nome}* custa ${m.mana} Mana (você tem ${l.mana}). Use *!meditarmana* ou *!pocaomana*!`) }, { quoted: msg });
      return true;
    }
    l.mana -= m.mana;
    const dano = m.dano + l.bonusArma + Math.floor(Math.random() * 14);
    let extra = '';
    if (db.boss && db.boss.hp > 0) {
      db.boss.hp = Math.max(0, db.boss.hp - dano);
      extra = `\n◈ Acertou o Boss *${db.boss.nome}*! HP do Boss: *${db.boss.hp}/${db.boss.hpMax}*`;
      if (db.boss.hp === 0) {
        l.bossesDerrotados += 1; l.xp += 120; l.vitorias += 1;
        extra += `\n♛ *BOSS DERROTADO POR ${pushName.toUpperCase()}!* (+120 XP)`;
      }
    }
    saveDB('arena_combate', db);
    await sock.sendMessage(from, {
      text: decorarNatal(`Magia · ${m.nome}`, `✦ *${pushName}* lançou *${m.nome}* causando *${dano} de dano mágico*!${extra}\n◈ Mana restante: ${l.mana}/${l.manaMax}`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'meuheroiarena') {
    await sock.sendMessage(from, {
      text: decorarNatal(
        `Guerreiro · ${pushName}`,
        `◈ *Classe:* ${l.classe} │ ★ *Nível:* ${l.nivel} (${l.xp} XP)\n` +
        `◈ *Arma:* ${l.arma} (+${l.bonusArma}) │ *Armadura:* ${l.armadura}\n` +
        `✦ *HP:*   ${barraProgresso(l.hp, l.hpMax, 8)}\n` +
        `✦ *Mana:* ${barraProgresso(l.mana, l.manaMax, 8)}\n` +
        `♛ *Vitórias:* ${l.vitorias} │ *Bosses:* ${l.bossesDerrotados}`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'invocarboss' || cmd === 'bossstatus') {
    if (cmd === 'invocarboss' || !db.boss || db.boss.hp <= 0) {
      const chefes = ['Dragão de Obsidiana', 'Soberano do Eclipse', 'Titã de Cristal Nevado', 'Sentimonstro Colossal', 'Lorde das Sombras'];
      const hp = 350 + Math.floor(Math.random() * 250);
      db.boss = { nome: escolher(chefes), hp, hpMax: hp };
      saveDB('arena_combate', db);
    }
    await sock.sendMessage(from, {
      text: decorarNatal(
        `Boss Mundial · ${db.boss.nome}`,
        `◈ *Vida:* ${barraProgresso(db.boss.hp, db.boss.hpMax, 10)}\n◈ HP: *${db.boss.hp} / ${db.boss.hpMax}*\n\n› Todos podem atacar juntos com *!atacarboss* ou usando *!magiafogo*, *!magiatempo*, *!magiaraio*!`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'atacarboss') {
    if (!db.boss || db.boss.hp <= 0) {
      await sock.sendMessage(from, { text: decorarNatal('Arena', 'Nenhum Boss ativo! Invoque um com *!invocarboss*!') }, { quoted: msg });
      return true;
    }
    const dano = l.atk + l.bonusArma + Math.floor(Math.random() * 20);
    db.boss.hp = Math.max(0, db.boss.hp - dano);
    l.xp += 25;
    if (l.xp >= l.nivel * 100) { l.xp -= l.nivel * 100; l.nivel += 1; l.hpMax += 20; l.hp = l.hpMax; l.atk += 4; }
    let fim = '';
    if (db.boss.hp === 0) { l.bossesDerrotados += 1; l.vitorias += 1; fim = `\n♛ *GOLPE FINAL!* *${pushName}* derrotou *${db.boss.nome}*!`; }
    saveDB('arena_combate', db);
    await sock.sendMessage(from, {
      text: decorarNatal('Ataque ao Boss!', `⚔ *${pushName}* acertou *${dano} de dano* com *${l.arma}*!\n◈ Boss *${db.boss.nome}*: ${db.boss.hp}/${db.boss.hpMax} HP${fim}`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'duelar') {
    const alvo = args.join(' ').trim() || 'Guardião da Arena';
    const poderA = l.atk + l.bonusArma + Math.floor(Math.random() * 40);
    const poderB = 25 + Math.floor(Math.random() * 45);
    const venceu = poderA >= poderB;
    if (venceu) { l.vitorias += 1; l.xp += 35; }
    if (l.xp >= l.nivel * 100) { l.xp -= l.nivel * 100; l.nivel += 1; l.atk += 3; }
    saveDB('arena_combate', db);
    await sock.sendMessage(from, {
      text: decorarNatal(
        'Duelo na Arena',
        `⚔ *${pushName}* (${l.classe}) vs *${alvo}*\n◈ Poder de Combate: *${poderA}* vs *${poderB}*\n\n${venceu ? `♛ *VITÓRIA DE ${pushName.toUpperCase()}!* (+35 XP)` : `◈ *${alvo}* levou a melhor! Treine com *!treinararena*!`}`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'rankarena') {
    const entries = Object.entries(db.lutadores).sort((a, b) => b[1].vitorias - a[1].vitorias || b[1].nivel - a[1].nivel).slice(0, 10);
    const mentions = entries.map(([id]) => id);
    const txt = entries.map(([id, x], i) => `${i + 1}º ♛ @${id.split('@')[0]} (${x.classe}) — Nv.${x.nivel} │ ${x.vitorias} vitórias`).join('\n') || 'Ninguém lutou ainda!';
    await sock.sendMessage(from, { text: decorarNatal('Ranking da Arena', txt), mentions }, { quoted: msg });
    return true;
  }

  if (cmd === 'curararena' || cmd === 'pocaovida') { l.hp = l.hpMax; saveDB('arena_combate', db); }
  if (cmd === 'meditarmana' || cmd === 'pocaomana') { l.mana = l.manaMax; saveDB('arena_combate', db); }
  if (cmd.startsWith('armadura')) { l.armadura = cmd.replace('armadura', 'Armadura de ').toUpperCase(); l.def += 5; saveDB('arena_combate', db); }
  if (cmd === 'treinararena' || cmd === 'explorarcalabouco' || cmd === 'abrirbau') { l.xp += 30; l.atk += 1; saveDB('arena_combate', db); }

  await sock.sendMessage(from, {
    text: decorarNatal(`Arena · ${cmd}`, `✦ *${pushName}* (${l.classe} Nv.${l.nivel}) executou *!${cmd}*!\n◈ HP: ${l.hp}/${l.hpMax} │ Mana: ${l.mana}/${l.manaMax} │ ATK: ${l.atk + l.bonusArma}`)
  }, { quoted: msg });
  return true;
}

module.exports = { handleCombate, ALL_COMBATE_COMMANDS };
