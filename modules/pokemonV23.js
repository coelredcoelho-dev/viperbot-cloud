const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');
const { resolverJidUnificado, resolverNomeLimpo } = require('../utils/jidResolver');
const { gerarCardUniversalAuto } = require('../utils/cardsV23');
const { gerarCardPokedexNacionalV36: gerarCardPokedex } = require('../utils/cardsV36');
const { gerarCardPokemonSpawnV32, gerarCardQuemEssePokemonV32 } = require('../utils/cardsV32');

const ALL_POKEMON_V23_COMMANDS = [
  'sistempokemon', 'menupokemon', 'pokemon', 'carteirapokemon', 'pokedex', 'meuspokemons', 'verpokemon', 'buscarpokemon', 'apelidopokemon',
  'capturar', 'pegar', 'spawnar', 'procurarpokemon', 'pokespawn',
  'treinarpokemon', 'treinar', 'treino', 'coletartreino', 'cancelartreino', 'treinobooster', 'repetirtreino', 'rtreino', 'pocaoxp',
  'evoluirpokemon', 'evoluir', 'batalhapokemon', 'duelopokemon', 'doarpokemon',
  'lojapokemon', 'pokeshop', 'compraritem', 'usaritem', 'comprarpokebola', 'comprarpocaoxp', 'comprarpokecoins', 'pokecoin', 'droppokemon',
  'buffs', 'pesquisarpokemon', 'mercadopokemon', 'meumercadopokemon', 'limparmercadopokemon', 'venderpokemon', 'comprarmercado', 'cancelarvenda', 'ofertapokemon', 'trocarpokemon', 'ofertaspokemon', 'vendaspokemon', 'minhasvendaspokemon', 'historicosantuario',
  'santuario', 'abandonarpokemon', 'rankpokemon',
  'quizpokemon', 'rankquizpokemon'
];

// Catálogo expandido (54 Pokémon oficiais com artwork real da PokeAPI!)
const POKE_DEX = [
  [1,'Bulbasaur','Planta','Comum',2],[2,'Ivysaur','Planta','Incomum',3],[3,'Venusaur','Planta','Raro',null],
  [4,'Charmander','Fogo','Comum',5],[5,'Charmeleon','Fogo','Incomum',6],[6,'Charizard','Fogo/Voador','Raro',null],
  [7,'Squirtle','Água','Comum',8],[8,'Wartortle','Água','Incomum',9],[9,'Blastoise','Água','Raro',null],
  [25,'Pikachu','Elétrico','Comum',26],[26,'Raichu','Elétrico','Incomum',null],
  [37,'Vulpix','Fogo','Comum',38],[38,'Ninetales','Fogo','Raro',null],
  [39,'Jigglypuff','Fada','Comum',40],[40,'Wigglytuff','Fada','Incomum',null],
  [52,'Meowth','Normal','Comum',53],[53,'Persian','Normal','Incomum',null],
  [54,'Psyduck','Água','Comum',55],[55,'Golduck','Água','Incomum',null],
  [58,'Growlithe','Fogo','Comum',59],[59,'Arcanine','Fogo','Raro',null],
  [63,'Abra','Psíquico','Comum',64],[64,'Kadabra','Psíquico','Incomum',65],[65,'Alakazam','Psíquico','Épico',null],
  [92,'Gastly','Fantasma','Comum',93],[93,'Haunter','Fantasma','Incomum',94],[94,'Gengar','Fantasma','Épico',null],
  [131,'Lapras','Água/Gelo','Raro',null],[132,'Ditto','Normal','Comum',null],[133,'Eevee','Normal','Comum',134],
  [134,'Vaporeon','Água','Raro',null],[135,'Jolteon','Elétrico','Raro',null],[136,'Flareon','Fogo','Raro',null],
  [143,'Snorlax','Normal','Épico',null],[144,'Articuno','Gelo/Voador','Lendário',null],
  [145,'Zapdos','Elétrico/Voador','Lendário',null],[146,'Moltres','Fogo/Voador','Lendário',null],
  [147,'Dratini','Dragão','Incomum',148],[148,'Dragonair','Dragão','Raro',149],[149,'Dragonite','Dragão/Voador','Épico',null],
  [150,'Mewtwo','Psíquico','Lendário',null],[151,'Mew','Psíquico','Mítico',null],
  [196,'Espeon','Psíquico','Raro',null],[197,'Umbreon','Sombrio','Raro',null],
  [248,'Tyranitar','Pedra/Sombrio','Épico',null],[249,'Lugia','Psíquico/Voador','Lendário',null],[250,'Ho-Oh','Fogo/Voador','Lendário',null],
  [254,'Sceptile','Planta','Épico',null],[282,'Gardevoir','Psíquico/Fada','Épico',null],[376,'Metagross','Aço/Psíquico','Épico',null],
  [378,'Regice','Gelo','Lendário',null],[384,'Rayquaza','Dragão/Voador','Lendário',null],[448,'Lucario','Lutador/Aço','Épico',null],
  [799,'Guzzlord','Sombrio/Dragão','Ultra Beast',null],[801,'Magearna','Aço/Fada','Mítico',null],[802,'Marshadow','Lutador/Fantasma','Mítico',null],
  [861,'Grimmsnarl','Sombrio/Fada','Épico',null],[1007,'Koraidon','Lutador/Dragão','Lendário',null]
];

const POKE_BY_ID = new Map(POKE_DEX.map(([id, nome, tipo, raridade, evo]) => [id, { id, nome, tipo, raridade, evo }]));
const RAR_ICON = { 'Mítico': '🔴', 'Ultra Beast': '⚫', 'Lendário': '🟡', 'Épico': '🟣', 'Raro': '🟢', 'Incomum': '🔵', 'Comum': '⚪' };
const RAR_ORD = { 'Mítico': 6, 'Ultra Beast': 5, 'Lendário': 4, 'Épico': 3, 'Raro': 2, 'Incomum': 1, 'Comum': 0 };

const spawnsAtivos = new Map();       // from -> { poke, shiny, nivel, ts }
const quizPokeAtivos = new Map();     // from -> { poke, ts, coins, xp }
const contadorSpawnChat = new Map();

function normPk(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '').trim();
}

function getTreinador(db, rawId, pushName) {
  const unif = resolverJidUnificado(rawId);
  if (!db[unif] && db[rawId]) { db[unif] = db[rawId]; delete db[rawId]; }
  if (!db[unif]) {
    db[unif] = {
      id: unif,
      tid: Math.floor(1000 + Math.random() * 8999),
      nome: resolverNomeLimpo(rawId, pushName),
      nivel: 1,
      xp: 0,
      pokebolas: 10,
      greatballs: 3,
      ultrabolas: 2,
      masterbolas: 0,
      pocoesXp: 3,
      caixas: 1,
      boosters: 1,
      pokecoins: 500,
      vitorias: 0,
      derrotas: 0,
      vistos: [],
      pokemons: [],
      treinoVagas: [],
      ultimoTreinoIndices: []
    };
  }
  const t = db[unif];
  t.nome = resolverNomeLimpo(rawId, pushName || t.nome);
  if (!t.tid) t.tid = Math.floor(1000 + Math.random() * 8999);
  if (!Array.isArray(t.treinoVagas)) t.treinoVagas = [];
  if (!Array.isArray(t.pokemons)) t.pokemons = [];
  if (!Array.isArray(t.vistos)) t.vistos = [];
  if (typeof t.greatballs !== 'number') t.greatballs = 2;
  if (typeof t.caixas !== 'number') t.caixas = 1;
  if (typeof t.boosters !== 'number') t.boosters = 1;
  return { chave: unif, tr: t };
}

function calcStatsPoke(base, nivel, shiny, iv = 15) {
  const mult = (base.raridade === 'Mítico' ? 1.55 : base.raridade === 'Ultra Beast' ? 1.50 : base.raridade === 'Lendário' ? 1.45 : base.raridade === 'Épico' ? 1.25 : base.raridade === 'Raro' ? 1.15 : 1) * (shiny ? 1.15 : 1) * (1 + iv / 120);
  const atk = Math.round((45 + nivel * 6) * mult);
  const def = Math.round((40 + nivel * 5.5) * mult);
  const hp = Math.round((70 + nivel * 9) * mult);
  const poder = Math.round((atk + def + hp) * 2.5);
  return { atk, def, hp, poder };
}

function sortearPokemonSelvagem() {
  const r = Math.random();
  let pool;
  if (r < 0.06) pool = POKE_DEX.filter(x => ['Mítico', 'Ultra Beast', 'Lendário'].includes(x[3]));
  else if (r < 0.22) pool = POKE_DEX.filter(x => x[3] === 'Épico');
  else if (r < 0.48) pool = POKE_DEX.filter(x => x[3] === 'Raro');
  else pool = POKE_DEX.filter(x => x[3] === 'Comum' || x[3] === 'Incomum');
  const raw = escolher(pool.length ? pool : POKE_DEX);
  const poke = POKE_BY_ID.get(raw[0]);
  const shiny = Math.random() < 0.08;
  const nivel = Math.floor(Math.random() * 18) + 4;
  return { poke, shiny, nivel, ts: Date.now() };
}

async function dispararSpawnPokemon(sock, from, quotedMsg = null) {
  const sp = sortearPokemonSelvagem();
  spawnsAtivos.set(from, sp);
  const ic = RAR_ICON[sp.poke.raridade] || '⚪';
  const cap =
    `╭─── ◓ *POKÉMON SELVAGEM!*\n` +
    `│ Um *${sp.poke.nome.toUpperCase()}* (Lvl ${sp.nivel})${sp.shiny ? ' ✨ SHINY!!' : ''} apareceu!\n` +
    `│ ⭐ Raridade: ${ic} *${sp.poke.raridade}*\n` +
    `│ 🏷️ Tipo: ${sp.poke.tipo}\n` +
    `│ 🎒 Para capturar, digite:\n` +
    `│ 👉 *!capturar <pokebola>* _(pokebola / greatball / ultraball / masterball)_\n` +
    `╰───────────────── ◓`;
  const card = await gerarCardPokemonSpawnV32({
    id: sp.poke.id, nome: sp.poke.nome, raridade: sp.poke.raridade, tipo: sp.poke.tipo, nivel: sp.nivel, shiny: sp.shiny
  });
  await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, quotedMsg ? { quoted: quotedMsg } : {});
}

async function processarSpawnPokemonMensagem(sock, from, msg) {
  if (!from || !from.endsWith('@g.us') || msg.key?.fromMe) return false;
  const cfgDb = loadDB('pokemon_spawn_cfg', {});
  if (!cfgDb[from]?.ativo) return false;
  const n = (contadorSpawnChat.get(from) || 0) + 1;
  contadorSpawnChat.set(from, n);
  if (n >= 18) {
    contadorSpawnChat.set(from, 0);
    await dispararSpawnPokemon(sock, from, null).catch(() => {});
  }
  return false;
}

/**
 * DETECTOR DIRETO NO CHAT PARA "QUEM É ESSE POKÉMON?!" (!quizpokemon)
 */
async function detectarRespostaQuizPokemon(sock, from, msg, sender, pushName, texto) {
  if (!texto || texto.startsWith('!') || texto.startsWith('/')) return false;
  const qz = quizPokeAtivos.get(from);
  if (!qz) return false;
  if (Date.now() - qz.ts > 3 * 60 * 1000) { quizPokeAtivos.delete(from); return false; }

  if (normPk(texto) === normPk(qz.poke.nome)) {
    quizPokeAtivos.delete(from);
    if (cmd === 'sistempokemon') {
    const { verificarAdmin } = require('./personalizar');
    if (!(await verificarAdmin(sock, from, sender, msg))) {
      await sock.sendMessage(from, { text: decorarNatal('🔒 Somente ADMs', 'Apenas ADMs podem ativar/desativar o sistema Pokémon neste grupo!') }, { quoted: msg });
      return true;
    }
    const cfg = loadDB('sistempokemon_cfg_v41', {});
    const novo = args[0] === '0' || args[0] === 'off' ? false : (args[0] === '1' || args[0] === 'on' ? true : cfg[from] === false);
    cfg[from] = novo;
    saveDB('sistempokemon_cfg_v41', cfg);
    await sock.sendMessage(from, { text: decorarNatal(`⚡ Sistema Pokémon · ${novo ? 'ATIVADO 🟢' : 'DESATIVADO 🔴'}`, novo ? '✦ Sistema Pokémon liberado neste grupo!' : '🔒 Sistema Pokémon pausado neste grupo.') }, { quoted: msg });
    return true;
  }
  if (loadDB('sistempokemon_cfg_v41', {})[from] === false) {
    await sock.sendMessage(from, { text: decorarNatal('⚡ Sistema Pokémon Pausado', 'Os ADMs pausaram o sistema Pokémon neste grupo (*!sistempokemon on*).') }, { quoted: msg });
    return true;
  }

  const db = loadDB('pokemon_treinadores_v23', {});
    const { chave, tr } = getTreinador(db, sender, pushName);
    tr.pokecoins += qz.coins;
    tr.xp += qz.xp;
    tr.nivel = Math.max(tr.nivel, Math.floor(tr.xp / 250) + 1);
    saveDB('pokemon_treinadores_v23', db);

    const rDb = loadDB('pokemon_quiz_rank_v32', {});
    if (!rDb[chave]) rDb[chave] = { nome: tr.nome, acertos: 0 };
    rDb[chave].nome = tr.nome;
    rDb[chave].acertos += 1;
    saveDB('pokemon_quiz_rank_v32', rDb);

    const cardRev = await gerarCardQuemEssePokemonV32({
      id: qz.poke.id, recompensaCoins: qz.coins, recompensaXp: qz.xp, reveladoNome: qz.poke.nome
    });
    const cap = `🎉 *ACERTOU!! É O ${qz.poke.nome.toUpperCase()}!* 🎉\n\n🏆 *Vencedor:* *${tr.nome}*\n🪙 *+${qz.coins} PokéCoins*  │  ⭐ *+${qz.xp} XP*\n› Nova silhueta: *!quizpokemon*`;
    await sock.sendMessage(from, cardRev ? { image: cardRev, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }
  return false;
}

async function handlePokemonV23(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_POKEMON_V23_COMMANDS.includes(cmd)) return false;

  if (cmd === 'sistempokemon') {
    const { verificarAdmin } = require('./personalizar');
    if (!(await verificarAdmin(sock, from, sender, msg))) {
      await sock.sendMessage(from, { text: decorarNatal('🔒 Somente ADMs', 'Apenas ADMs podem ativar/desativar o sistema Pokémon neste grupo!') }, { quoted: msg });
      return true;
    }
    const cfg = loadDB('sistempokemon_cfg_v41', {});
    const novo = args[0] === '0' || args[0] === 'off' ? false : (args[0] === '1' || args[0] === 'on' ? true : cfg[from] === false);
    cfg[from] = novo;
    saveDB('sistempokemon_cfg_v41', cfg);
    await sock.sendMessage(from, { text: decorarNatal(`⚡ Sistema Pokémon · ${novo ? 'ATIVADO 🟢' : 'DESATIVADO 🔴'}`, novo ? '✦ Sistema Pokémon liberado neste grupo!' : '🔒 Sistema Pokémon pausado neste grupo.') }, { quoted: msg });
    return true;
  }
  if (loadDB('sistempokemon_cfg_v41', {})[from] === false) {
    await sock.sendMessage(from, { text: decorarNatal('⚡ Sistema Pokémon Pausado', 'Os ADMs pausaram o sistema Pokémon neste grupo (*!sistempokemon on*).') }, { quoted: msg });
    return true;
  }

  const db = loadDB('pokemon_treinadores_v23', {});
  const { chave: unif, tr } = getTreinador(db, sender, pushName);
  const textoArg = args.join(' ').trim();
  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const mentioned = m?.extendedTextMessage?.contextInfo?.mentionedJid?.[0] || m?.extendedTextMessage?.contextInfo?.participant || null;

  // ==================== 1. CARTEIRA DO TREINADOR (!carteirapokemon / !pokemon / !menupokemon) ====================
  if (['sistempokemon', 'menupokemon', 'pokemon', 'carteirapokemon'].includes(cmd)) {
    const maisForte = tr.pokemons.length ? [...tr.pokemons].sort((a, b) => (b.poder || 0) - (a.poder || 0))[0] : null;
    const shinies = tr.pokemons.filter(p => p.shiny).length;
    const barra = '🟦'.repeat(Math.min(10, Math.floor((tr.xp % 250) / 25))) + '⬜'.repeat(Math.max(0, 10 - Math.floor((tr.xp % 250) / 25)));
    const carteira =
      `╭━━ ◓ *CARTEIRA DO TREINADOR*\n` +
      `┃ 👤 Treinador: *${tr.nome}*\n` +
      `┃ 🆔 ID Treinador: *${tr.tid}*\n` +
      `┣━━ 📊 *STATUS GERAL*\n` +
      `┃ 🏅 Nível *${tr.nivel}* (XP: *${tr.xp}*)\n` +
      `┃ ${barra}\n` +
      `┃ 🪙 PokéCoins: *${tr.pokecoins}*\n` +
      `┃ 🎒 Capturados: *${tr.pokemons.length}*  │  ✨ Shinies: *${shinies}*\n` +
      `┃ 📖 Pokédex: *${tr.vistos.length}* / *${POKE_DEX.length}*\n` +
      `┃ ⚔️ Batalhas: *${tr.vitorias || 0}V* / *${tr.derrotas || 0}D*\n` +
      (maisForte ? `┃ 🏆 *Mais forte:* ${maisForte.nome.toUpperCase()} [Nvl ${maisForte.nivel}] ┃ ❤️ HP: ${maisForte.hp}\n` : '') +
      `┣━━ 🎒 *ITENS & POKÉBOLAS*\n` +
      `┃ ⚪ pokebola: *${tr.pokebolas}*  │  🔵 greatball: *${tr.greatballs}*\n` +
      `┃ 🟡 ultraball: *${tr.ultrabolas}*  │  🟤 masterball: *${tr.masterbolas}*\n` +
      `┃ 🧪 pocaoxp: *${tr.pocoesXp}*  │  📦 caixa: *${tr.caixas}*  │  ⚡ booster: *${tr.boosters}*\n` +
      `┣━━ 📜 *COMANDOS PRINCIPAIS*\n` +
      `┃ 🎯 !procurarpokemon · !capturar <bola> · !pokespawn on/off\n` +
      `┃ 🗂️ !meuspokemons · !verpokemon <nº> · !apelidopokemon <nº> <nome>\n` +
      `┃ 🛒 !pokeshop · !compraritem <item> <qtd> · !usaritem <item> <nº>\n` +
      `┃ 🏃 !treinar <nº> · !treino · !coletartreino · !treinobooster · !droppokemon\n` +
      `┃ 🏪 !mercadopokemon · !venderpokemon <nº> <preço> · !comprarmercado <id>\n` +
      `┃ ⚔️ !duelopokemon <nº> @ · !doarpokemon <nº> @ · !evoluir <nº>\n` +
      `┃ 🌿 !santuario · !abandonarpokemon <nº> · !quizpokemon · !rankpokemon\n` +
      `╰━━━━━━━━━━━━━━━━━━ ◓`;
    await sock.sendMessage(from, { text: carteira }, { quoted: msg });
    return true;
  }

  // ==================== 2. QUEM É ESSE POKÉMON?! (SILHUETA HD!) ====================
  if (cmd === 'quizpokemon') {
    const raw = escolher(POKE_DEX);
    const poke = POKE_BY_ID.get(raw[0]);
    quizPokeAtivos.set(from, { poke, coins: 500, xp: 100, ts: Date.now() });
    const card = await gerarCardQuemEssePokemonV32({ id: poke.id, recompensaCoins: 500, recompensaXp: 100 });
    const cap =
      `╭─── ❓ *QUEM É ESSE POKÉMON?!*\n` +
      `│ 👁️ Reconhece a silhueta deste Pokémon?\n` +
      `│ ⏱️ Tempo: *3 minutos*\n` +
      `│ 💡 Como responder: *Digite apenas o nome dele no chat!*\n` +
      `│ 🪙 Recompensa: *+500 PokéCoins*  │  ⭐ *+100 XP*\n` +
      `╰───────────────── ◓`;
    await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }

  if (cmd === 'rankquizpokemon') {
    const rDb = loadDB('pokemon_quiz_rank_v32', {});
    const top = Object.values(rDb).sort((a, b) => (b.acertos || 0) - (a.acertos || 0)).slice(0, 10);
    await sock.sendMessage(from, { text: decorarNatal('🏆 Ranking Quiz Pokémon', top.map((u, i) => `${['🥇','🥈','🥉'][i] || `${i+1}º`} *${u.nome}* — ${u.acertos} acertos`).join('\n') || 'Ninguém acertou ainda (!quizpokemon)!') }, { quoted: msg });
    return true;
  }

  // ==================== 3. SPAWN & CAPTURA ====================
  if (cmd === 'pokespawn') {
    const cfgDb = loadDB('pokemon_spawn_cfg', {});
    const a = (args[0] || '').toLowerCase();
    const novo = a === 'off' ? false : (a === 'on' ? true : !cfgDb[from]?.ativo);
    cfgDb[from] = { ativo: novo };
    saveDB('pokemon_spawn_cfg', cfgDb);
    await sock.sendMessage(from, { text: decorarNatal(`Spawn Automático · ${novo ? 'ATIVADO ✦' : 'DESATIVADO'}`, novo ? '🌿 Pokémons selvagens vão aparecer automaticamente nas conversas do grupo!' : '◈ Spawn automático desligado.') }, { quoted: msg });
    return true;
  }

  if (cmd === 'spawnar' || cmd === 'procurarpokemon') {
    await dispararSpawnPokemon(sock, from, msg);
    return true;
  }

  if (cmd === 'capturar' || cmd === 'pegar') {
    const sp = spawnsAtivos.get(from);
    if (!sp || Date.now() - sp.ts > 5 * 60 * 1000) {
      await sock.sendMessage(from, { text: decorarNatal('Nenhum Pokémon na Área', '◈ Use *!procurarpokemon* primeiro para encontrar um Pokémon selvagem!') }, { quoted: msg });
      return true;
    }
    const bolaArg = normPk(args[0] || 'pokebola');
    let chance = 0.56, bolaNome = 'Pokébola';
    if (bolaArg.includes('master')) {
      if (tr.masterbolas <= 0) { await sock.sendMessage(from, { text: decorarNatal('Sem Master Ball', '◈ Compre no *!pokeshop*!') }, { quoted: msg }); return true; }
      tr.masterbolas -= 1; chance = 1.0; bolaNome = 'Master Ball';
    } else if (bolaArg.includes('ultra')) {
      if (tr.ultrabolas <= 0) { await sock.sendMessage(from, { text: decorarNatal('Sem Ultra Ball', '◈ Compre no *!pokeshop*!') }, { quoted: msg }); return true; }
      tr.ultrabolas -= 1; chance = 0.85; bolaNome = 'Ultra Ball';
    } else if (bolaArg.includes('great')) {
      if (tr.greatballs <= 0) { await sock.sendMessage(from, { text: decorarNatal('Sem Great Ball', '◈ Compre no *!pokeshop*!') }, { quoted: msg }); return true; }
      tr.greatballs -= 1; chance = 0.72; bolaNome = 'Great Ball';
    } else {
      if (tr.pokebolas <= 0) { await sock.sendMessage(from, { text: decorarNatal('Sem Pokébolas', '◈ Compre no *!pokeshop*!') }, { quoted: msg }); return true; }
      tr.pokebolas -= 1;
    }
    if (['Lendário', 'Mítico', 'Ultra Beast'].includes(sp.poke.raridade) && chance < 1) chance *= 0.65;

    if (Math.random() <= chance) {
      spawnsAtivos.delete(from);
      const iv = Math.floor(Math.random() * 31) + 1;
      const st = calcStatsPoke(sp.poke, sp.nivel, sp.shiny, iv);
      tr.pokemons.push({
        dexId: sp.poke.id, nome: sp.poke.nome, apelido: '', tipo: sp.poke.tipo, raridade: sp.poke.raridade,
        shiny: sp.shiny, nivel: sp.nivel, xp: 0, iv, ...st
      });
      if (!tr.vistos.includes(sp.poke.id)) tr.vistos.push(sp.poke.id);
      tr.pokecoins += 150;
      tr.xp += 60;
      tr.nivel = Math.max(tr.nivel, Math.floor(tr.xp / 250) + 1);
      saveDB('pokemon_treinadores_v23', db);
      await sock.sendMessage(from, {
        text: decorarNatal(`🎉 ${sp.poke.nome.toUpperCase()} CAPTURADO!`, `✦ *${tr.nome}* usou *${bolaNome}* e pegou *${sp.poke.nome}*${sp.shiny ? ' ✨ SHINY!' : ''} (Lvl ${sp.nivel} · IV ${iv}/31)!\n🪙 +150 PokéCoins  │  ⭐ +60 XP\n› Veja sua coleção em *!meuspokemons*!`)
      }, { quoted: msg });
    } else {
      saveDB('pokemon_treinadores_v23', db);
      await sock.sendMessage(from, { text: decorarNatal('💨 Escapou!', `*${sp.poke.nome}* quebrou a *${bolaNome}*! Tente novamente rápido com *!capturar ultraball*!`) }, { quoted: msg });
    }
    return true;
  }

  // ==================== 4. COLEÇÃO DETALHADA (!meuspokemons, !verpokemon, !buscarpokemon, !apelidopokemon) ====================
  if (cmd === 'meuspokemons' || cmd === 'pokedex') {
    if (cmd === 'pokedex') {
      let avTrUrl = null; try { avTrUrl = await sock.profilePictureUrl(sender, 'image'); } catch {}
      const card = await gerarCardPokedex({ nome: tr.nome, avatarUrl: avTrUrl, pokemons: tr.pokemons, vistosCount: tr.vistos.length, totalDex: POKE_DEX.length, pokecoins: tr.pokecoins });
      await sock.sendMessage(from, card ? { image: card, caption: `📖 *Pokédex de ${tr.nome}* (${tr.vistos.length}/${POKE_DEX.length})` } : { text: `📖 Pokédex: ${tr.vistos.length}/${POKE_DEX.length}` }, { quoted: msg });
      return true;
    }
    if (!tr.pokemons.length) {
      await sock.sendMessage(from, { text: decorarNatal('🎒 Meus Pokémons', '◈ Você ainda não capturou nenhum! Use *!procurarpokemon* e *!capturar*!') }, { quoted: msg });
      return true;
    }
    const linhas = tr.pokemons.slice(0, 30).map((p, i) => {
      const ic = RAR_ICON[p.raridade] || '⚪';
      const ivEst = (p.iv || 12) >= 20 ? '⭐⭐' : '⭐';
      return `┣━━ ${ic} *${i + 1}. ${p.nome.toUpperCase()}*${p.apelido ? ` "${p.apelido}"` : ''}${p.shiny ? ' ✨' : ''}\n┃ 🌟 Lvl: ${p.nivel} | ${p.raridade}\n┃ ❤️ HP: ${p.hp} | ⚔️ Atk: ${p.atk} | 🛡️ Def: ${p.def}\n┃ 🧬 IV: ${ivEst} *(${p.iv || 15}/31)*`;
    }).join('\n┃\n');
    const msgList =
      `╭━━ 🎒 *MEUS POKÉMONS* (${tr.pokemons.length})\n┃\n${linhas}\n┃\n` +
      `┣━━ 📌 *COMANDOS ÚTEIS*\n┃ 🔍 *!verpokemon <nº>* · 🏷️ *!apelidopokemon <nº> <nome>*\n┃ 🔄 *!evoluir <nº>* · ⚔️ *!duelopokemon <nº> @* · 🏃 *!treinar <nº>*\n╰━━━━━━━━━━━━━━━━━━ ◓`;
    await sock.sendMessage(from, { text: msgList }, { quoted: msg });
    return true;
  }

  if (cmd === 'verpokemon') {
    const idx = (parseInt(args[0], 10) || 1) - 1;
    const p = tr.pokemons[idx];
    if (!p) { await sock.sendMessage(from, { text: decorarNatal('Pokémon', 'Informe um número válido de *!meuspokemons*! Ex: *!verpokemon 1*') }, { quoted: msg }); return true; }
    const card = await gerarCardPokemonSpawnV32({ id: p.dexId, nome: p.apelido ? `${p.nome} "${p.apelido}"` : p.nome, raridade: p.raridade, tipo: p.tipo, nivel: p.nivel, shiny: p.shiny });
    const cap = `🔍 *#${idx + 1} ${p.nome.toUpperCase()}*${p.shiny ? ' ✨' : ''}\n🌟 Lvl: *${p.nivel}* │ Raridade: *${p.raridade}*\n❤️ HP: *${p.hp}* │ ⚔️ Atk: *${p.atk}* │ 🛡️ Def: *${p.def}*\n🧬 IV: *${p.iv || 15}/31* │ ⚡ Poder: *${p.poder}*`;
    await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }

  if (cmd === 'buscarpokemon') {
    const q = normPk(textoArg);
    const ach = tr.pokemons.map((p, i) => ({ ...p, num: i + 1 })).filter(p => normPk(p.nome).includes(q) || normPk(p.apelido).includes(q));
    await sock.sendMessage(from, { text: decorarNatal('🔎 Buscar Pokémon', ach.length ? ach.map(p => `*#${p.num}* ${p.nome} (Lvl ${p.nivel} · ${p.raridade})`).join('\n') : `Nenhum Pokémon seu encontrado para *"${textoArg}"*.`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'apelidopokemon') {
    const idx = (parseInt(args[0], 10) || 0) - 1;
    const ap = args.slice(1).join(' ').trim().slice(0, 18);
    if (!tr.pokemons[idx] || !ap) { await sock.sendMessage(from, { text: decorarNatal('Apelido', 'Ex: *!apelidopokemon 1 Bakugou*') }, { quoted: msg }); return true; }
    tr.pokemons[idx].apelido = ap;
    saveDB('pokemon_treinadores_v23', db);
    await sock.sendMessage(from, { text: decorarNatal('🏷️ Apelido Salvo!', `✦ *${tr.pokemons[idx].nome}* agora se chama *"${ap}"*!`) }, { quoted: msg });
    return true;
  }

  // ==================== 5. CENTRO DE TREINAMENTO (3 VAGAS + BOOSTER + COLETAR!) ====================
  if (['treinar', 'treinarpokemon', 'repetirtreino', 'rtreino', 'treino', 'coletartreino', 'cancelartreino', 'treinobooster', 'pocaoxp'].includes(cmd)) {
    if (cmd === 'treino') {
      const vagas = tr.treinoVagas.map((v, i) => {
        const restMin = Math.max(0, Math.ceil((v.prontoEm - Date.now()) / 60000));
        return `Vaga ${i + 1}: *${v.nome}* — ${restMin <= 0 ? '✅ PRONTO (!coletartreino)' : `⏳ faltam ${restMin} min`}`;
      }).join('\n') || 'Todas as 3 vagas livres! Use *!treinar 1*';
      await sock.sendMessage(from, { text: decorarNatal('⚡ Centro de Treinamento (3 Vagas)', vagas) }, { quoted: msg });
      return true;
    }
    if (cmd === 'cancelartreino') {
      tr.treinoVagas = [];
      saveDB('pokemon_treinadores_v23', db);
      await sock.sendMessage(from, { text: decorarNatal('Treino Cancelado', '✦ Todas as vagas foram liberadas!') }, { quoted: msg });
      return true;
    }
    if (cmd === 'treinobooster') {
      if ((tr.boosters || 0) <= 0) { await sock.sendMessage(from, { text: decorarNatal('Booster', '◈ Sem Treino Booster! Compre no *!pokeshop*.') }, { quoted: msg }); return true; }
      tr.boosters -= 1;
      for (const v of tr.treinoVagas) v.prontoEm = Date.now() - 1000;
      saveDB('pokemon_treinadores_v23', db);
      await sock.sendMessage(from, { text: decorarNatal('⚡ Treino Booster Aplicado!', '✦ Todos os seus Pokémons em treino ficaram *PRONTOS AGORA*! Use *!coletartreino*!') }, { quoted: msg });
      return true;
    }
    if (cmd === 'coletartreino') {
      const prontos = tr.treinoVagas.filter(v => Date.now() >= v.prontoEm);
      if (!prontos.length) { await sock.sendMessage(from, { text: decorarNatal('Centro de Treino', '⏳ Nenhum treino terminou ainda! Veja em *!treino* ou acelere com *!treinobooster*.') }, { quoted: msg }); return true; }
      const resumo = [];
      for (const v of prontos) {
        const p = tr.pokemons[v.idx];
        if (!p) continue;
        const up = Math.floor(Math.random() * 3) + 2;
        p.nivel += up;
        const baseP = POKE_BY_ID.get(p.dexId) || p;
        Object.assign(p, calcStatsPoke(baseP, p.nivel, p.shiny, p.iv || 15));
        resumo.push(`⚡ *${p.nome}* subiu *+${up} níveis* (agora Lvl ${p.nivel} · Poder ${p.poder})!`);
      }
      tr.treinoVagas = tr.treinoVagas.filter(v => Date.now() < v.prontoEm);
      saveDB('pokemon_treinadores_v23', db);
      await sock.sendMessage(from, { text: decorarNatal('🎁 Treino Coletado!', resumo.join('\n') || 'Concluído!') }, { quoted: msg });
      return true;
    }
    if (cmd === 'pocaoxp') {
      const idx = (parseInt(args[0], 10) || 1) - 1;
      const p = tr.pokemons[idx];
      if (!p || tr.pocoesXp <= 0) { await sock.sendMessage(from, { text: decorarNatal('Poção XP', 'Verifique se tem poções (*!pokeshop*) e escolha o número do Pokémon!') }, { quoted: msg }); return true; }
      tr.pocoesXp -= 1; p.nivel += 3;
      Object.assign(p, calcStatsPoke(POKE_BY_ID.get(p.dexId) || p, p.nivel, p.shiny, p.iv || 15));
      saveDB('pokemon_treinadores_v23', db);
      await sock.sendMessage(from, { text: decorarNatal('🧪 Poção XP Usada!', `✦ *${p.nome}* saltou para o *Nível ${p.nivel}* (Poder: ${p.poder})!`) }, { quoted: msg });
      return true;
    }

    // !treinar 1 2 3 ou !repetirtreino
    let indices = (cmd === 'repetirtreino' || cmd === 'rtreino')
      ? (tr.ultimoTreinoIndices || [0])
      : args.map(a => parseInt(a, 10) - 1).filter(i => !isNaN(i) && tr.pokemons[i]);
    if (!indices.length) {
      await sock.sendMessage(from, { text: decorarNatal('🏃 Treinar Pokémon', 'Informe os números de até 3 Pokémons!\n› Ex: *!treinar 1 2* (ou *!rtreino* para repetir)') }, { quoted: msg });
      return true;
    }
    tr.ultimoTreinoIndices = indices.slice(0, 3);
    const colocados = [];
    for (const i of indices.slice(0, 3)) {
      if (tr.treinoVagas.length >= 3) break;
      if (tr.treinoVagas.some(v => v.idx === i)) continue;
      tr.treinoVagas.push({ idx: i, nome: tr.pokemons[i].nome, prontoEm: Date.now() + 20 * 60 * 1000 });
      colocados.push(`*${tr.pokemons[i].nome}*`);
    }
    saveDB('pokemon_treinadores_v23', db);
    await sock.sendMessage(from, { text: decorarNatal('🏃 Treino Iniciado!', `✦ Em treinamento (20 min): ${colocados.join(', ') || 'Vagas já ocupadas'}\n› Colete depois com *!coletartreino* (ou acelere com *!treinobooster*)!`) }, { quoted: msg });
    return true;
  }

  // ==================== 6. LOJA, DROP, EVOLUÇÃO, DUELO, MERCADO & SANTUÁRIO ====================
  if (['pokeshop', 'lojapokemon', 'compraritem', 'usaritem', 'comprarpokebola', 'comprarpocaoxp', 'comprarpokecoins', 'pokecoin', 'droppokemon'].includes(cmd)) {
    const itens = {
      pokebola:       { campo: 'pokebolas',      preco: 80,   nome: 'Pokébola ⚪' },
      greatball:      { campo: 'greatballs',     preco: 180,  nome: 'Great Ball 🔵' },
      ultraball:      { campo: 'ultrabolas',     preco: 350,  nome: 'Ultra Ball 🟡' },
      luxuryball:     { campo: 'luxuryballs',    preco: 450,  nome: 'Luxury Ball 🟣 (Bônus amizade/XP)' },
      quickball:      { campo: 'quickballs',     preco: 320,  nome: 'Quick Ball ⚡ (Alta taxa inicial)' },
      duskball:       { campo: 'duskballs',      preco: 340,  nome: 'Dusk Ball 🌑 (Forte p/ Sombrio/Fantasma)' },
      diveball:       { campo: 'diveballs',      preco: 300,  nome: 'Dive Ball 🌊 (Forte p/ Água/Gelo)' },
      masterball:     { campo: 'masterbolas',    preco: 2000, nome: 'Master Ball 🟤 (100% captura!)' },
      pocaoxp:        { campo: 'pocoesXp',       preco: 250,  nome: 'Poção XP 🧪 (+3 Níveis)' },
      rarecandy:      { campo: 'rarecandies',    preco: 520,  nome: 'Rare Candy 🍬 (+5 Níveis direto!)' },
      luckyegg:       { campo: 'luckyeggs',      preco: 480,  nome: 'Lucky Egg 🥚 (2x XP nas batalhas)' },
      coinbooster:    { campo: 'coinboosters',   preco: 460,  nome: 'Coin Booster 🪙 (2x PokéCoins)' },
      incensoshiny:   { campo: 'incensoshiny',   preco: 750,  nome: 'Incenso Shiny ✨ (+Chance Shiny)' },
      pedraevolucao:  { campo: 'pedrasevo',      preco: 650,  nome: 'Pedra da Evolução 💎' },
      pocaomaxima:    { campo: 'pocoesmax',      preco: 220,  nome: 'Poção Máxima ❤️ (Cura total)' },
      treinobooster:  { campo: 'boosters',       preco: 400,  nome: 'Treino Booster ⚡ (Finaliza treino)' },
      caixamisteriosa:{ campo: 'caixas',         preco: 600,  nome: 'Caixa Misteriosa 📦 (Pokémon IV alto)' },
      caixalendaria:  { campo: 'caixaslend',     preco: 2600, nome: 'Caixa Lendária 🌟 (Épico/Lendário/Mítico!)' },
      caixa:          { campo: 'caixas',         preco: 600,  nome: 'Caixa Misteriosa 📦' }
    };
    if (cmd === 'pokecoin') {
      await sock.sendMessage(from, { text: decorarNatal('🪙 PokéCoins', `✦ Seu saldo: *${tr.pokecoins} PokéCoins*`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'comprarpokecoins') {
      const gdb = loadDB('golds_vida', {});
      const qtd = Math.max(100, parseInt(args[0], 10) || 500);
      if (!gdb[unif] || (gdb[unif].carteira || 0) < qtd) {
        await sock.sendMessage(from, { text: decorarNatal('Converter Golds → PokéCoins', `◈ Você precisa de *${qtd} Golds* na carteira! Ex: *!comprarpokecoins 500*`) }, { quoted: msg });
        return true;
      }
      gdb[unif].carteira -= qtd; tr.pokecoins += qtd;
      saveDB('golds_vida', gdb); saveDB('pokemon_treinadores_v23', db);
      await sock.sendMessage(from, { text: decorarNatal('🪙 Conversão Concluída!', `✦ *${qtd} Golds* convertidos em *+${qtd} PokéCoins*!`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'usaritem' && normPk(args[0] || '').includes('rarecandy')) {
      const idxR = (parseInt(args[1], 10) || 1) - 1;
      const pR = tr.pokemons[idxR];
      if (!pR || !(tr.rarecandies > 0)) { await sock.sendMessage(from, { text: decorarNatal('🍬 Rare Candy', 'Compre no *!pokeshop* (*!compraritem rarecandy 1*) e use: *!usaritem rarecandy 1*') }, { quoted: msg }); return true; }
      tr.rarecandies -= 1; pR.nivel += 5;
      Object.assign(pR, calcStatsPoke(POKE_BY_ID.get(pR.dexId) || pR, pR.nivel, pR.shiny, pR.iv || 15));
      saveDB('pokemon_treinadores_v23', db);
      await sock.sendMessage(from, { text: decorarNatal('🍬 RARE CANDY USADO!!', `✦ *${pR.nome}* saltou *+5 níveis* para o *Nível ${pR.nivel}* (Poder: ${pR.poder})!`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'usaritem' && normPk(args[0] || '').includes('caixalend')) {
      if (!(tr.caixaslend > 0)) { await sock.sendMessage(from, { text: decorarNatal('🌟 Caixa Lendária', 'Compre no *!pokeshop* (*!compraritem caixalendaria 1*)!') }, { quoted: msg }); return true; }
      tr.caixaslend -= 1;
      const poolL = POKE_DEX.filter(x => ['Épico', 'Lendário', 'Mítico', 'Ultra Beast'].includes(x[3]));
      const rawL = escolher(poolL);
      const pkL = POKE_BY_ID.get(rawL[0]);
      const shinyL = Math.random() < 0.22;
      const ivL = Math.floor(Math.random() * 10) + 22;
      const stL = calcStatsPoke(pkL, 18, shinyL, ivL);
      tr.pokemons.push({ dexId: pkL.id, nome: pkL.nome, apelido: '', tipo: pkL.tipo, raridade: pkL.raridade, shiny: shinyL, nivel: 18, xp: 0, iv: ivL, ...stL });
      if (!tr.vistos.includes(pkL.id)) tr.vistos.push(pkL.id);
      saveDB('pokemon_treinadores_v23', db);
      await sock.sendMessage(from, { text: decorarNatal('🌟 CAIXA LENDÁRIA ABERTA!!', `🎉 Saiu um *${pkL.nome.toUpperCase()}*${shinyL ? ' ✨ SHINY!!' : ''} (*${pkL.raridade}* · Lvl 18 · IV ${ivL}/31)!`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'droppokemon' || (cmd === 'usaritem' && normPk(args[0]).includes('caixa'))) {
      if ((tr.caixas || 0) <= 0) { await sock.sendMessage(from, { text: decorarNatal('📦 Caixa Misteriosa', '◈ Você não tem caixas! Compre no *!pokeshop* (600 PokéCoins).') }, { quoted: msg }); return true; }
      tr.caixas -= 1;
      const sp = sortearPokemonSelvagem();
      const iv = Math.floor(Math.random() * 15) + 17; // IV alto garantido!
      const st = calcStatsPoke(sp.poke, sp.nivel + 4, sp.shiny, iv);
      tr.pokemons.push({ dexId: sp.poke.id, nome: sp.poke.nome, apelido: '', tipo: sp.poke.tipo, raridade: sp.poke.raridade, shiny: sp.shiny, nivel: sp.nivel + 4, xp: 0, iv, ...st });
      if (!tr.vistos.includes(sp.poke.id)) tr.vistos.push(sp.poke.id);
      saveDB('pokemon_treinadores_v23', db);
      await sock.sendMessage(from, { text: decorarNatal('📦 CAIXA MISTERIOSA ABERTA!', `🎉 Saiu um *${sp.poke.nome}*${sp.shiny ? ' ✨ SHINY!' : ''} (${sp.poke.raridade} · Lvl ${sp.nivel + 4} · IV ${iv}/31)!`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'pokeshop' || cmd === 'lojapokemon') {
      const lista = Object.entries(itens).map(([k, v]) => `▸ *!compraritem ${k} 1* — ${v.nome} (*${v.preco}* PokéCoins)`).join('\n');
      await sock.sendMessage(from, { text: decorarNatal(`🛒 PokéShop · Saldo: ${tr.pokecoins} Coins`, `${lista}\n\n💡 Converta Golds em Coins com *!comprarpokecoins 500*!`) }, { quoted: msg });
      return true;
    }
    const itemKey = cmd === 'comprarpokebola' ? 'pokebola' : (cmd === 'comprarpocaoxp' ? 'pocaoxp' : normPk(args[0] || ''));
    const qtd = Math.max(1, Math.min(50, parseInt(cmd === 'compraritem' ? args[1] : args[0], 10) || 1));
    const it = itens[itemKey];
    if (!it) { await sock.sendMessage(from, { text: decorarNatal('PokéShop', 'Item inválido! Veja a lista em *!pokeshop*.') }, { quoted: msg }); return true; }
    const total = it.preco * qtd;
    if (tr.pokecoins < total) { await sock.sendMessage(from, { text: decorarNatal('Saldo Insuficiente', `◈ Custa *${total} PokéCoins* e você tem *${tr.pokecoins}*.`) }, { quoted: msg }); return true; }
    tr.pokecoins -= total; tr[it.campo] = (tr[it.campo] || 0) + qtd;
    saveDB('pokemon_treinadores_v23', db);
    await sock.sendMessage(from, { text: decorarNatal('🛍️ Compra Realizada!', `✦ +${qtd}x *${it.nome}* comprados por *${total} PokéCoins*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'evoluir' || cmd === 'evoluirpokemon') {
    const idx = (parseInt(args[0], 10) || 1) - 1;
    const p = tr.pokemons[idx];
    if (!p) { await sock.sendMessage(from, { text: decorarNatal('Evoluir', 'Ex: *!evoluir 1*') }, { quoted: msg }); return true; }
    const baseP = POKE_BY_ID.get(p.dexId);
    if (!baseP?.evo) { await sock.sendMessage(from, { text: decorarNatal('Evolução', `◈ *${p.nome}* já está em sua forma máxima!`) }, { quoted: msg }); return true; }
    const prox = POKE_BY_ID.get(baseP.evo);
    const antigo = p.nome;
    p.dexId = prox.id; p.nome = prox.nome; p.tipo = prox.tipo; p.raridade = prox.raridade; p.nivel += 5;
    Object.assign(p, calcStatsPoke(prox, p.nivel, p.shiny, p.iv || 15));
    if (!tr.vistos.includes(prox.id)) tr.vistos.push(prox.id);
    saveDB('pokemon_treinadores_v23', db);
    await sock.sendMessage(from, { text: decorarNatal('✨ EVOLUÇÃO CONCLUÍDA!', `⚡ *${antigo}* evoluiu para *${prox.nome.toUpperCase()}* (Lvl ${p.nivel} · Poder ${p.poder})!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'duelopokemon' || cmd === 'batalhapokemon') {
    if (!mentioned) { await sock.sendMessage(from, { text: decorarNatal('⚔️ Duelo Pokémon', 'Ex: *!duelopokemon 1 @amigo*') }, { quoted: msg }); return true; }
    const idx = Math.max(0, (parseInt(args[0], 10) || 1) - 1);
    const p1 = tr.pokemons[idx] || tr.pokemons[0];
    const { tr: tr2 } = getTreinador(db, mentioned, 'Rival');
    const p2 = tr2.pokemons[0];
    if (!p1 || !p2) { await sock.sendMessage(from, { text: decorarNatal('Duelo Pokémon', '◈ Ambos os treinadores precisam ter pelo menos 1 Pokémon!') }, { quoted: msg }); return true; }
    const s1 = p1.poder + Math.floor(Math.random() * 140);
    const s2 = p2.poder + Math.floor(Math.random() * 140);
    const win1 = s1 >= s2;
    if (win1) { tr.vitorias = (tr.vitorias || 0) + 1; tr2.derrotas = (tr2.derrotas || 0) + 1; tr.pokecoins += 250; tr.xp += 80; }
    else { tr2.vitorias = (tr2.vitorias || 0) + 1; tr.derrotas = (tr.derrotas || 0) + 1; tr2.pokecoins += 250; tr2.xp += 80; }
    saveDB('pokemon_treinadores_v23', db);
    await sock.sendMessage(from, {
      text: decorarNatal('⚔️ ARENA POKÉMON!', `🔴 *${p1.nome}* (${tr.nome}) — ⚡ ${s1}\n🔵 *${p2.nome}* (${tr2.nome}) — ⚡ ${s2}\n\n🏆 *VENCEDOR:* *${win1 ? tr.nome : tr2.nome}* (+250 PokéCoins · +80 XP)!`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'doarpokemon') {
    const idx = (parseInt(args[0], 10) || 0) - 1;
    if (!mentioned || !tr.pokemons[idx]) { await sock.sendMessage(from, { text: decorarNatal('🎁 Doar Pokémon', 'Ex: *!doarpokemon 1 @amigo*') }, { quoted: msg }); return true; }
    const { tr: dest } = getTreinador(db, mentioned, 'Amigo');
    const [poke] = tr.pokemons.splice(idx, 1);
    dest.pokemons.push(poke);
    if (!dest.vistos.includes(poke.dexId)) dest.vistos.push(poke.dexId);
    saveDB('pokemon_treinadores_v23', db);
    await sock.sendMessage(from, { text: decorarNatal('🎁 Pokémon Doado!', `✦ *${tr.nome}* doou *${poke.nome}* (Lvl ${poke.nivel}) para *${dest.nome}*!`) }, { quoted: msg });
    return true;
  }

  if (['mercadopokemon', 'venderpokemon', 'comprarmercado', 'cancelarvenda'].includes(cmd)) {
    const mDb = loadDB('pokemon_mercado_v32', { seq: 1, ofertas: [] });
    if (cmd === 'mercadopokemon') {
      const lista = mDb.ofertas.slice(-12).map(o => `🆔 *#${o.id}* — ${o.poke.nome} (Lvl ${o.poke.nivel} · ${o.poke.raridade}) por *${o.preco} Coins* _(de ${o.vendedorNome})_`).join('\n') || 'Mercado vazio! Anuncie com *!venderpokemon <nº> <preço>*';
      await sock.sendMessage(from, { text: decorarNatal('🏪 Mercado Pokémon', `${lista}\n\n› Comprar: *!comprarmercado <id>*`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'venderpokemon') {
      const idx = (parseInt(args[0], 10) || 0) - 1;
      const preco = Math.max(50, parseInt(args[1], 10) || 500);
      if (!tr.pokemons[idx]) { await sock.sendMessage(from, { text: decorarNatal('Vender Pokémon', 'Ex: *!venderpokemon 1 800*') }, { quoted: msg }); return true; }
      const [poke] = tr.pokemons.splice(idx, 1);
      const id = mDb.seq++;
      mDb.ofertas.push({ id, vendedorJid: unif, vendedorNome: tr.nome, preco, poke });
      saveDB('pokemon_treinadores_v23', db); saveDB('pokemon_mercado_v32', mDb);
      await sock.sendMessage(from, { text: decorarNatal('🏷️ Anunciado no Mercado!', `✦ *${poke.nome}* à venda por *${preco} PokéCoins* (ID: *#${id}*)!`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'comprarmercado') {
      const id = parseInt(args[0], 10);
      const oIdx = mDb.ofertas.findIndex(o => o.id === id);
      if (oIdx < 0) { await sock.sendMessage(from, { text: decorarNatal('Mercado', '◈ Oferta não encontrada! Veja *!mercadopokemon*.') }, { quoted: msg }); return true; }
      const of = mDb.ofertas[oIdx];
      if (tr.pokecoins < of.preco) { await sock.sendMessage(from, { text: decorarNatal('Saldo Insuficiente', `◈ Precisa de *${of.preco} PokéCoins*.`) }, { quoted: msg }); return true; }
      tr.pokecoins -= of.preco; tr.pokemons.push(of.poke);
      if (db[of.vendedorJid]) db[of.vendedorJid].pokecoins += of.preco;
      mDb.ofertas.splice(oIdx, 1);
      saveDB('pokemon_treinadores_v23', db); saveDB('pokemon_mercado_v32', mDb);
      await sock.sendMessage(from, { text: decorarNatal('🤝 Compra Concluída!', `✦ *${tr.nome}* comprou *${of.poke.nome}* por *${of.preco} PokéCoins*!`) }, { quoted: msg });
      return true;
    }
    const idC = parseInt(args[0], 10);
    const cIdx = mDb.ofertas.findIndex(o => o.id === idC && o.vendedorJid === unif);
    if (cIdx < 0) { await sock.sendMessage(from, { text: decorarNatal('Cancelar Venda', '◈ Venda sua não encontrada!') }, { quoted: msg }); return true; }
    const [of] = mDb.ofertas.splice(cIdx, 1);
    tr.pokemons.push(of.poke);
    saveDB('pokemon_treinadores_v23', db); saveDB('pokemon_mercado_v32', mDb);
    await sock.sendMessage(from, { text: decorarNatal('🗑️ Venda Cancelada', `✦ *${of.poke.nome}* voltou para sua mochila!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'santuario' || cmd === 'abandonarpokemon') {
    const sDb = loadDB('pokemon_santuario_v32', { lista: [] });
    if (cmd === 'santuario') {
      const txt = sDb.lista.slice(-15).reverse().map((x, i) => `${i+1}. 🌿 *${x.nome}* (Lvl ${x.nivel}) — libertado por ${x.por}`).join('\n') || 'O Santuário ainda está tranquilo e vazio.';
      await sock.sendMessage(from, { text: decorarNatal('🌿 Santuário Pokémon', txt) }, { quoted: msg });
      return true;
    }
    const idx = (parseInt(args[0], 10) || 0) - 1;
    if (!tr.pokemons[idx]) { await sock.sendMessage(from, { text: decorarNatal('Libertar Pokémon', 'Ex: *!abandonarpokemon 3*') }, { quoted: msg }); return true; }
    const [p] = tr.pokemons.splice(idx, 1);
    tr.pokecoins += 120;
    sDb.lista.push({ nome: p.nome, nivel: p.nivel, por: tr.nome, em: new Date().toLocaleDateString('pt-BR') });
    saveDB('pokemon_treinadores_v23', db); saveDB('pokemon_santuario_v32', sDb);
    await sock.sendMessage(from, { text: decorarNatal('🍃 Libertado no Santuário', `✦ *${p.nome}* foi viver livre no Santuário! (+120 PokéCoins de gratidão)`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rankpokemon') {
    const top = Object.values(db).sort((a, b) => (b.pokemons?.length || 0) - (a.pokemons?.length || 0)).slice(0, 10);
    await sock.sendMessage(from, {
      text: decorarNatal('🏆 Ranking de Treinadores Pokémon', top.map((t, i) => `${['🥇','🥈','🥉'][i] || `${i+1}º`} *${t.nome}* — ${t.pokemons?.length || 0} Pokémons · Nvl ${t.nivel || 1} · ${t.pokecoins || 0} Coins`).join('\n') || 'Sem treinadores ainda!')
    }, { quoted: msg });
    return true;
  }

  // ==================== 7. COMANDOS EXTRAS POKÉMON (BUFFS, MERCADO AVANÇADO, TROCAS & HISTÓRICO SANTUÁRIO) ====================
  if (cmd === 'buffs') {
    await sock.sendMessage(from, { text: decorarNatal('🌟 Buffs Ativos · Treinador', `⚡ *Boosters:* ${tr.boosters || 0}x\n🧪 *Poções XP:* ${tr.pocoesXp || 0}x\n📦 *Caixas Misteriosas:* ${tr.caixas || 0}x\n› Use *!treinobooster* ou *!pocaoxp <nº>*!`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'pesquisarpokemon') {
    const q = normPk(textoArg);
    const ach = POKE_DEX.filter(x => normPk(x[1]).includes(q) || normPk(x[2]).includes(q)).slice(0, 10);
    await sock.sendMessage(from, { text: decorarNatal(`🔎 Pokédex · ${textoArg || 'Catálogo'}`, ach.map(x => `${RAR_ICON[x[3]] || '⚪'} *#${x[0]} ${x[1]}* — ${x[2]} (${x[3]})`).join('\n') || 'Nenhum Pokémon encontrado na Pokédex!') }, { quoted: msg });
    return true;
  }
  if (['meumercadopokemon', 'limparmercadopokemon', 'vendaspokemon', 'minhasvendaspokemon', 'ofertaspokemon', 'ofertapokemon', 'trocarpokemon'].includes(cmd)) {
    const mDb = loadDB('pokemon_mercado_v32', { seq: 1, ofertas: [] });
    if (cmd === 'limparmercadopokemon') {
      const meus = mDb.ofertas.filter(o => o.vendedorJid === unif);
      for (const of of meus) tr.pokemons.push(of.poke);
      mDb.ofertas = mDb.ofertas.filter(o => o.vendedorJid !== unif);
      saveDB('pokemon_treinadores_v23', db); saveDB('pokemon_mercado_v32', mDb);
      await sock.sendMessage(from, { text: decorarNatal('🧹 Mercado Limpo!', `✦ *${meus.length}* Pokémon(s) devolvidos à sua mochila!`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'trocarpokemon') {
      const meuIdx = (parseInt(args[0], 10) || 0) - 1;
      const idOf = parseInt(args[1], 10);
      const oIdx = mDb.ofertas.findIndex(o => o.id === idOf);
      if (!tr.pokemons[meuIdx] || oIdx < 0) { await sock.sendMessage(from, { text: decorarNatal('🔄 Trocar Pokémon', 'Ex: *!trocarpokemon <seu_nº> <id_mercado>*') }, { quoted: msg }); return true; }
      const of = mDb.ofertas[oIdx];
      const [meuPk] = tr.pokemons.splice(meuIdx, 1);
      tr.pokemons.push(of.poke);
      if (db[of.vendedorJid]) db[of.vendedorJid].pokemons.push(meuPk);
      mDb.ofertas.splice(oIdx, 1);
      saveDB('pokemon_treinadores_v23', db); saveDB('pokemon_mercado_v32', mDb);
      await sock.sendMessage(from, { text: decorarNatal('🔄 Troca Realizada!', `✦ *${meuPk.nome}* trocado por *${of.poke.nome}*!`) }, { quoted: msg });
      return true;
    }
    const lista = (cmd.includes('meu') || cmd.includes('minhas')) ? mDb.ofertas.filter(o => o.vendedorJid === unif) : mDb.ofertas;
    await sock.sendMessage(from, { text: decorarNatal(`🏪 ${cmd.toUpperCase()}`, lista.slice(-12).map(o => `🆔 *#${o.id}* ${o.poke.nome} (Lvl ${o.poke.nivel}) — *${o.preco} Coins*`).join('\n') || 'Nenhuma oferta encontrada!') }, { quoted: msg });
    return true;
  }
  if (cmd === 'historicosantuario') {
    const sDb = loadDB('pokemon_santuario_v32', { lista: [] });
    await sock.sendMessage(from, { text: decorarNatal('📖 Histórico do Santuário', sDb.lista.slice(-15).reverse().map((x, i) => `${i + 1}. 🌿 *${x.nome}* (Lvl ${x.nivel}) — por ${x.por} em ${x.em}`).join('\n') || 'Sem registros no santuário ainda.') }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = {
  handlePokemonV23,
  processarSpawnPokemonMensagem,
  detectarRespostaQuizPokemon,
  ALL_POKEMON_V23_COMMANDS
};
