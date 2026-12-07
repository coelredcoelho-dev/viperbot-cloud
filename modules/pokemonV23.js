const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');
const { gerarCardPokedex, gerarCardUniversalAuto } = require('../utils/cardsV23');

const ALL_POKEMON_V23_COMMANDS = [
  'menupokemon', 'pokedex', 'meuspokemons', 'capturar', 'pegar', 'spawnar', 'procurarpokemon',
  'pokespawn', 'treinarpokemon', 'repetirtreino', 'rtreino', 'pocaoxp', 'evoluirpokemon',
  'batalhapokemon', 'lojapokemon', 'comprarpokebola', 'comprarpocaoxp', 'pokecoin'
];

// Catálogo oficial (id, nome, tipo, raridade, evoParaId) — usa sprites oficiais da PokeAPI!
const POKE_DEX = [
  [1,'Bulbasaur','Planta','Comum',2],[2,'Ivysaur','Planta','Incomum',3],[3,'Venusaur','Planta','Raro',null],
  [4,'Charmander','Fogo','Comum',5],[5,'Charmeleon','Fogo','Incomum',6],[6,'Charizard','Fogo','Raro',null],
  [7,'Squirtle','Água','Comum',8],[8,'Wartortle','Água','Incomum',9],[9,'Blastoise','Água','Raro',null],
  [25,'Pikachu','Elétrico','Comum',26],[26,'Raichu','Elétrico','Incomum',null],
  [37,'Vulpix','Fogo','Comum',38],[38,'Ninetales','Fogo','Raro',null],
  [39,'Jigglypuff','Fada','Comum',40],[40,'Wigglytuff','Fada','Incomum',null],
  [52,'Meowth','Normal','Comum',53],[53,'Persian','Normal','Incomum',null],
  [54,'Psyduck','Água','Comum',55],[55,'Golduck','Água','Incomum',null],
  [58,'Growlithe','Fogo','Comum',59],[59,'Arcanine','Fogo','Raro',null],
  [63,'Abra','Psíquico','Comum',64],[64,'Kadabra','Psíquico','Incomum',65],[65,'Alakazam','Psíquico','Épico',null],
  [92,'Gastly','Fantasma','Comum',93],[93,'Haunter','Fantasma','Incomum',94],[94,'Gengar','Fantasma','Épico',null],
  [131,'Lapras','Água/Gelo','Raro',null],[133,'Eevee','Normal','Comum',134],
  [134,'Vaporeon','Água','Raro',null],[135,'Jolteon','Elétrico','Raro',null],[136,'Flareon','Fogo','Raro',null],
  [143,'Snorlax','Normal','Épico',null],[144,'Articuno','Gelo','Lendário',null],
  [145,'Zapdos','Elétrico','Lendário',null],[146,'Moltres','Fogo','Lendário',null],
  [147,'Dratini','Dragão','Incomum',148],[148,'Dragonair','Dragão','Raro',149],[149,'Dragonite','Dragão','Épico',null],
  [150,'Mewtwo','Psíquico','Lendário',null],[151,'Mew','Psíquico','Mítico',null],
  [196,'Espeon','Psíquico','Raro',null],[197,'Umbreon','Sombrio','Raro',null],
  [248,'Tyranitar','Pedra/Sombrio','Épico',null],[249,'Lugia','Psíquico','Lendário',null],[250,'Ho-Oh','Fogo','Lendário',null],
  [282,'Gardevoir','Psíquico/Fada','Épico',null],[384,'Rayquaza','Dragão','Lendário',null],[386,'Deoxys','Psíquico','Mítico',null],
  [445,'Garchomp','Dragão','Épico',null],[448,'Lucario','Lutador/Aço','Épico',null],[658,'Greninja','Água/Sombrio','Épico',null],
  [700,'Sylveon','Fada','Raro',null],[778,'Mimikyu','Fantasma/Fada','Raro',null],[887,'Dragapult','Dragão','Épico',null]
];

const POKE_BY_ID = new Map(POKE_DEX.map(p => [p[0], { id: p[0], nome: p[1], tipo: p[2], raridade: p[3], evo: p[4], sprite: `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${p[0]}.png` }]));

const spawnsAtivos = new Map();     // from -> { poke, shiny, nivel, ts }
const contadorSpawnChat = new Map(); // from -> count

function getTreinador(db, userId, pushName) {
  if (!db[userId]) {
    db[userId] = {
      nome: pushName,
      pokebolas: 8,
      ultrabolas: 2,
      masterbolas: 0,
      pocoesXp: 3,
      pokecoins: 300,
      vistos: [],
      pokemons: [],
      ultimoTreinoIndices: []
    };
  }
  db[userId].nome = pushName || db[userId].nome;
  return db[userId];
}

function calcStatsPoke(base, nivel, shiny) {
  const mult = (base.raridade === 'Mítico' ? 1.55 : base.raridade === 'Lendário' ? 1.45 : base.raridade === 'Épico' ? 1.25 : base.raridade === 'Raro' ? 1.15 : 1) * (shiny ? 1.15 : 1);
  const atk = Math.round((45 + nivel * 7) * mult);
  const def = Math.round((40 + nivel * 6) * mult);
  const hp = Math.round((70 + nivel * 10) * mult);
  const poder = Math.round((atk + def + hp) * 3.2);
  return { atk, def, hp, poder };
}

function sortearPokemonSelvagem() {
  const r = Math.random();
  let pool;
  if (r < 0.04) pool = POKE_DEX.filter(x => x[3] === 'Mítico' || x[3] === 'Lendário');
  else if (r < 0.16) pool = POKE_DEX.filter(x => x[3] === 'Épico');
  else if (r < 0.42) pool = POKE_DEX.filter(x => x[3] === 'Raro');
  else pool = POKE_DEX.filter(x => x[3] === 'Comum' || x[3] === 'Incomum');
  const raw = escolher(pool.length ? pool : POKE_DEX);
  const poke = POKE_BY_ID.get(raw[0]);
  const shiny = Math.random() < 0.07;
  const nivel = Math.floor(Math.random() * 14) + 5;
  return { poke, shiny, nivel, ts: Date.now() };
}

async function dispararSpawnPokemon(sock, from, quotedMsg = null) {
  const sp = sortearPokemonSelvagem();
  spawnsAtivos.set(from, sp);
  const corpo =
    `🌿 Um *${sp.poke.nome}${sp.shiny ? ' ✨ SHINY!!' : ''}* selvagem apareceu!\n` +
    `• Tipo: ${sp.poke.tipo}  ·  Raridade: ${sp.poke.raridade}  ·  Nível: ${sp.nivel}\n\n` +
    `› Capture agora com *!capturar* (ou *!capturar ultra* / *!capturar master*)!`;
  const card = gerarCardUniversalAuto({
    titulo: `🌿 ${sp.poke.nome.toUpperCase()}${sp.shiny ? ' ★ SHINY' : ''} APARECEU!`,
    corpo,
    categoria: `POKÉMON SPAWN · ${sp.poke.raridade.toUpperCase()}`,
    cor1: sp.shiny ? '#422006' : '#052e16',
    cor2: '#1e1b4b',
    accent: sp.shiny ? '#fde047' : '#4ade80'
  });
  await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('🌿 Pokémon Selvagem!', corpo) } : { text: decorarNatal('🌿 Pokémon Selvagem!', corpo) }, quotedMsg ? { quoted: quotedMsg } : {});
}

/**
 * SPAWN ATIVO DE POKÉMON NAS CONVERSAS DO GRUPO (corrigido p/ surgir ativamente!)
 */
async function processarSpawnPokemonMensagem(sock, from, msg) {
  if (!from || !from.endsWith('@g.us') || msg.key?.fromMe) return false;
  const cfgDb = loadDB('pokemon_spawn_cfg', {});
  if (cfgDb[from]?.ativo === false) return false; // Ligado por padrão se ativarem ou usar !pokespawn on!
  if (!cfgDb[from]?.ativo) return false;

  const n = (contadorSpawnChat.get(from) || 0) + 1;
  contadorSpawnChat.set(from, n);
  if (n >= 18) {
    contadorSpawnChat.set(from, 0);
    await dispararSpawnPokemon(sock, from, null).catch(() => {});
  }
  return false;
}

async function handlePokemonV23(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_POKEMON_V23_COMMANDS.includes(cmd)) return false;

  const db = loadDB('pokemon_treinadores_v23', {});
  const tr = getTreinador(db, sender, pushName);

  if (cmd === 'menupokemon') {
    const corpo =
      `⚡ SISTEMA POKÉMON · POKÉDEX NACIONAL\n` +
      `• Capturar & Spawn: !procurarpokemon · !capturar [ultra/master] · !pokespawn on/off\n` +
      `• Coleção & Card: !pokedex [pág] · !meuspokemons · !evoluirpokemon <nº>\n` +
      `• Treino Rápido: !treinarpokemon <nº> · !repetirtreino (!rtreino) · !pocaoxp <nº>\n` +
      `• Batalha & Loja: !batalhapokemon @membro · !lojapokemon · !comprarpokebola · !comprarpocaoxp`;
    const card = gerarCardUniversalAuto({ titulo: 'CENTRAL POKÉMON · Comunidade', corpo, categoria: 'SISTEMA POKÉMON v23', cor1: '#450a0a', cor2: '#1e1b4b', accent: '#facc15' });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('⚡ Menu Pokémon', corpo) } : { text: decorarNatal('⚡ Menu Pokémon', corpo) }, { quoted: msg });
    return true;
  }

  if (cmd === 'pokespawn') {
    const cfgDb = loadDB('pokemon_spawn_cfg', {});
    const atual = Boolean(cfgDb[from]?.ativo);
    const a = (args[0] || '').toLowerCase();
    const novo = (a === 'on' || a === 'ligar') ? true : ((a === 'off' || a === 'desligar') ? false : !atual);
    cfgDb[from] = { ativo: novo, ts: Date.now() };
    saveDB('pokemon_spawn_cfg', cfgDb);
    await sock.sendMessage(from, { text: decorarNatal(`🌿 Spawn de Pokémon · ${novo ? 'ATIVADO ✦' : 'DESATIVADO'}`, novo ? 'Pokémons selvagens agora vão surgir ativamente durante as conversas deste grupo!' : 'Spawn automático pausado neste grupo (você ainda pode usar *!procurarpokemon*).') }, { quoted: msg });
    return true;
  }

  if (cmd === 'procurarpokemon' || cmd === 'spawnar') {
    await dispararSpawnPokemon(sock, from, msg);
    return true;
  }

  if (cmd === 'capturar' || cmd === 'pegar') {
    const sp = spawnsAtivos.get(from);
    if (!sp) {
      await sock.sendMessage(from, { text: decorarNatal('Nenhum Pokémon Agora', '🌿 Nenhum Pokémon selvagem à vista! Procure um com *!procurarpokemon* ou ligue *!pokespawn on*!') }, { quoted: msg });
      return true;
    }
    const tipoBola = (args[0] || 'poke').toLowerCase();
    let chance = 0.70, nomeBola = 'Pokébola';
    if (tipoBola.startsWith('master')) {
      if (tr.masterbolas <= 0) { await sock.sendMessage(from, { text: decorarNatal('Sem Master Ball', '◈ Compre em *!lojapokemon*!') }, { quoted: msg }); return true; }
      tr.masterbolas -= 1; chance = 1.0; nomeBola = 'Master Ball';
    } else if (tipoBola.startsWith('ultra')) {
      if (tr.ultrabolas <= 0) { await sock.sendMessage(from, { text: decorarNatal('Sem Ultra Ball', '◈ Compre em *!lojapokemon*!') }, { quoted: msg }); return true; }
      tr.ultrabolas -= 1; chance = 0.90; nomeBola = 'Ultra Ball';
    } else {
      if (tr.pokebolas <= 0) { await sock.sendMessage(from, { text: decorarNatal('Sem Pokébolas', '◈ Compre mais com *!comprarpokebola*!') }, { quoted: msg }); return true; }
      tr.pokebolas -= 1;
    }

    if (!tr.vistos.includes(sp.poke.id)) tr.vistos.push(sp.poke.id);
    if (sp.poke.raridade === 'Lendário' || sp.poke.raridade === 'Mítico') chance = Math.min(1, chance * 0.65);

    if (Math.random() <= chance) {
      spawnsAtivos.delete(from);
      const stats = calcStatsPoke(sp.poke, sp.nivel, sp.shiny);
      tr.pokemons.push({
        id: sp.poke.id, nome: sp.poke.nome, tipo: sp.poke.tipo, raridade: sp.poke.raridade,
        nivel: sp.nivel, xp: 0, shiny: sp.shiny, sprite: sp.poke.sprite, ...stats
      });
      tr.pokecoins = (tr.pokecoins || 0) + 120;
      saveDB('pokemon_treinadores_v23', db);
      const corpo = `🎉 ${pushName} lançou uma ${nomeBola} e CAPTUROU ${sp.poke.nome}${sp.shiny ? ' ✨ SHINY' : ''} (Nv.${sp.nivel})!\n⚡ Poder: ${stats.poder} pts · +120 PokéCoins!\n› Veja sua coleção em !pokedex ou !meuspokemons!`;
      const card = gerarCardUniversalAuto({ titulo: `CAPTURADO: ${sp.poke.nome.toUpperCase()}!`, corpo, categoria: 'POKÉMON CAPTURADO', cor1: '#052e16', cor2: '#0f4c5c', accent: '#4ade80' });
      await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('Pokébola Clicou! ✨', corpo) } : { text: decorarNatal('Capturado!', corpo) }, { quoted: msg });
    } else {
      saveDB('pokemon_treinadores_v23', db);
      await sock.sendMessage(from, { text: decorarNatal('Escapou!', `💨 *${sp.poke.nome}* escapou da ${nomeBola}! Tente de novo com *!capturar* ou *!capturar ultra*!`) }, { quoted: msg });
    }
    return true;
  }

  // ==================== POKÉDEX NACIONAL COM CARD GRÁFICO (IGUAL PRINT 45!) ====================
  if (cmd === 'pokedex') {
    const capIds = new Set(tr.pokemons.map(p => p.id));
    const vistosSet = new Set([...tr.vistos, ...capIds]);
    const shinies = tr.pokemons.filter(p => p.shiny).length;
    const melhor = [...tr.pokemons].sort((a, b) => (b.poder || 0) - (a.poder || 0))[0] || null;
    const porPag = 15;
    const totalPags = Math.max(1, Math.ceil(POKE_DEX.length / porPag));
    const pag = Math.max(1, Math.min(totalPags, parseInt(args[0], 10) || 1));
    const fatia = POKE_DEX.slice((pag - 1) * porPag, pag * porPag);

    let avUrl = null;
    try { avUrl = await sock.profilePictureUrl(sender, 'image'); } catch {}

    const card = await gerarCardPokedex({
      treinador: pushName, avatarUrl: avUrl,
      capturados: capIds.size, total: POKE_DEX.length,
      vistos: vistosSet.size, shinies, melhorPoke: melhor,
      pagina: pag, totalPags
    });

    const listaTxt = fatia.map(([id, nome, tipo]) => {
      const tem = capIds.has(id);
      const viu = vistosSet.has(id);
      const ic = tem ? '✅' : (viu ? '👁️' : '⬜');
      return `${ic} #${String(id).padStart(4, '0')} *${nome}* _(${tipo})_`;
    }).join('\n');

    const cap = decorarNatal(
      `📖 POKÉDEX NACIONAL · Pág ${pag}/${totalPags}`,
      `👤 *Treinador:* ${pushName}\n✅ *Capturados:* ${capIds.size}/${POKE_DEX.length} (${((capIds.size / POKE_DEX.length) * 100).toFixed(1)}%) │ ✨ *Shinies:* ${shinies}\n` +
      (melhor ? `🏆 *Melhor:* *${melhor.nome.toUpperCase()}* (Nv.${melhor.nivel} · ${melhor.poder} pts)\n` : '') +
      `\n${listaTxt}\n\n› Veja próxima página: *!pokedex ${Math.min(totalPags, pag + 1)}*`
    );
    await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }

  if (cmd === 'meuspokemons') {
    if (!tr.pokemons.length) {
      await sock.sendMessage(from, { text: decorarNatal('Meus Pokémons', '◈ Você ainda não capturou nenhum Pokémon! Use *!procurarpokemon* e *!capturar*!') }, { quoted: msg });
      return true;
    }
    const linhas = tr.pokemons.map((p, i) => `*${i + 1}.* ${p.shiny ? '✨' : '⚡'} *${p.nome}* (Nv.${p.nivel} · ${p.poder} pts · ${p.tipo})`).join('\n');
    const card = gerarCardUniversalAuto({ titulo: `Time de ${pushName} (${tr.pokemons.length})`, corpo: linhas, categoria: 'MEUS POKÉMONS', cor1: '#0f172a', cor2: '#7f1d1d', accent: '#facc15' });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('Meus Pokémons', `${linhas}\n\n› Treine com *!treinarpokemon 1* ou use *!pocaoxp 1*!`) } : { text: decorarNatal('Meus Pokémons', linhas) }, { quoted: msg });
    return true;
  }

  // ==================== TREINO RÁPIDO (!treinarpokemon & !repetirtreino / !rtreino) ====================
  if (['treinarpokemon', 'repetirtreino', 'rtreino'].includes(cmd)) {
    if (!tr.pokemons.length) {
      await sock.sendMessage(from, { text: decorarNatal('Treino Pokémon', '◈ Capture seu primeiro Pokémon com *!procurarpokemon* + *!capturar*!') }, { quoted: msg });
      return true;
    }
    let indices = [];
    if (cmd === 'repetirtreino' || cmd === 'rtreino') {
      indices = (tr.ultimoTreinoIndices || []).filter(i => i >= 0 && i < tr.pokemons.length);
      if (!indices.length) indices = [0];
    } else {
      const nums = args.map(a => parseInt(a, 10) - 1).filter(i => !isNaN(i) && i >= 0 && i < tr.pokemons.length);
      indices = nums.length ? [...new Set(nums)].slice(0, 3) : [0];
      tr.ultimoTreinoIndices = indices;
    }

    const resLinhas = [];
    for (const idx of indices) {
      const p = tr.pokemons[idx];
      const ganhoXp = Math.floor(Math.random() * 45) + 40;
      p.xp = (p.xp || 0) + ganhoXp;
      let subiu = false;
      while (p.xp >= p.nivel * 80) {
        p.xp -= p.nivel * 80;
        p.nivel += 1;
        subiu = true;
      }
      const baseP = POKE_BY_ID.get(p.id) || { raridade: p.raridade };
      Object.assign(p, calcStatsPoke(baseP, p.nivel, p.shiny));
      resLinhas.push(`⚡ *#${idx + 1} ${p.nome}* +${ganhoXp} XP → *Nv.${p.nivel}* (${p.poder} pts)${subiu ? ' 🌟 *LEVEL UP!*' : ''}`);
    }
    saveDB('pokemon_treinadores_v23', db);
    const corpo = `${cmd !== 'treinarpokemon' ? '🔄 Treino Repetido Automaticamente!\n' : ''}${resLinhas.join('\n')}\n\n› Repita com 1 toque usando *!rtreino* (ou *!repetirtreino*)!`;
    const card = gerarCardUniversalAuto({ titulo: '⚡ Treino Pokémon Concluído!', corpo, categoria: 'SISTEMA POKÉMON · TREINO', cor1: '#052e16', cor2: '#1e3a8a', accent: '#38bdf8' });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('Treino Pokémon', corpo) } : { text: decorarNatal('Treino Pokémon', corpo) }, { quoted: msg });
    return true;
  }

  // ==================== POÇÃO XP (CORRIGIDO: SELEÇÃO EXATA POR NÚMERO OU NOME!) ====================
  if (cmd === 'pocaoxp') {
    if (!tr.pokemons.length) {
      await sock.sendMessage(from, { text: decorarNatal('Poção XP', '◈ Você ainda não tem Pokémons!') }, { quoted: msg });
      return true;
    }
    if ((tr.pocoesXp || 0) <= 0) {
      await sock.sendMessage(from, { text: decorarNatal('Sem Poções XP', '◈ Você não tem Poções XP! Compre em *!comprarpocaoxp* (250 G).') }, { quoted: msg });
      return true;
    }
    const q = args.join(' ').trim();
    let idx = parseInt(q, 10) - 1;
    if (isNaN(idx) || idx < 0 || idx >= tr.pokemons.length) {
      if (q) idx = tr.pokemons.findIndex(p => p.nome.toLowerCase().includes(q.toLowerCase()));
      else idx = 0;
    }
    if (idx < 0 || idx >= tr.pokemons.length) {
      await sock.sendMessage(from, { text: decorarNatal('Selecionar Pokémon', '◈ Informe o número ou nome exato do Pokémon em *!meuspokemons*! Ex: *!pocaoxp 1* ou *!pocaoxp pikachu*') }, { quoted: msg });
      return true;
    }
    const p = tr.pokemons[idx];
    tr.pocoesXp -= 1;
    p.nivel += 2;
    const baseP = POKE_BY_ID.get(p.id) || { raridade: p.raridade };
    Object.assign(p, calcStatsPoke(baseP, p.nivel, p.shiny));
    saveDB('pokemon_treinadores_v23', db);
    await sock.sendMessage(from, { text: decorarNatal('🧪 Poção XP Aplicada!', `✨ *#${idx + 1} ${p.nome}* subiu +2 níveis → *Nv.${p.nivel}* (${p.poder} pts)!\n🧪 Poções XP restantes: *${tr.pocoesXp}*`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'evoluirpokemon') {
    const idx = Math.max(0, (parseInt(args[0], 10) || 1) - 1);
    const p = tr.pokemons[idx];
    if (!p) { await sock.sendMessage(from, { text: decorarNatal('Evoluir Pokémon', '◈ Informe o número do Pokémon em *!meuspokemons*!') }, { quoted: msg }); return true; }
    const baseP = POKE_BY_ID.get(p.id);
    if (!baseP?.evo || !POKE_BY_ID.has(baseP.evo)) {
      await sock.sendMessage(from, { text: decorarNatal('Evolução', `◈ *${p.nome}* já está na forma final!`) }, { quoted: msg });
      return true;
    }
    if (p.nivel < 12) {
      await sock.sendMessage(from, { text: decorarNatal('Nível Insuficiente', `◈ *${p.nome}* precisa atingir *Nv.12* para evoluir (atual: Nv.${p.nivel}). Use *!rtreino* ou *!pocaoxp*!`) }, { quoted: msg });
      return true;
    }
    const evoP = POKE_BY_ID.get(baseP.evo);
    const nomeAntigo = p.nome;
    p.id = evoP.id; p.nome = evoP.nome; p.tipo = evoP.tipo; p.raridade = evoP.raridade; p.sprite = evoP.sprite;
    Object.assign(p, calcStatsPoke(evoP, p.nivel, p.shiny));
    if (!tr.vistos.includes(evoP.id)) tr.vistos.push(evoP.id);
    saveDB('pokemon_treinadores_v23', db);
    await sock.sendMessage(from, { text: decorarNatal('🌟 EVOLUÇÃO POKÉMON!!', `✨ *${nomeAntigo}* evoluiu para *${evoP.nome}* (Nv.${p.nivel} · ${p.poder} pts)!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'batalhapokemon') {
    const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0] || msg.message?.extendedTextMessage?.contextInfo?.participant;
    if (!tr.pokemons.length) { await sock.sendMessage(from, { text: decorarNatal('Batalha Pokémon', '◈ Capture um Pokémon primeiro com *!procurarpokemon* + *!capturar*!') }, { quoted: msg }); return true; }
    const p1 = [...tr.pokemons].sort((a, b) => (b.poder || 0) - (a.poder || 0))[0];
    const rivalTr = mentioned && db[mentioned]?.pokemons?.length ? db[mentioned] : null;
    const p2 = rivalTr ? [...rivalTr.pokemons].sort((a, b) => (b.poder || 0) - (a.poder || 0))[0] : { nome: escolher(POKE_DEX)[1], nivel: p1.nivel, poder: Math.round(p1.poder * (0.8 + Math.random() * 0.4)) };
    const win = (p1.poder + Math.random() * 250) >= (p2.poder + Math.random() * 250);
    if (win) { tr.pokecoins = (tr.pokecoins || 0) + 280; p1.xp = (p1.xp || 0) + 55; saveDB('pokemon_treinadores_v23', db); }
    const corpo = `⚡ ${p1.nome} (Nv.${p1.nivel} · ${p1.poder} pts) VS ${p2.nome} (Nv.${p2.nivel} · ${p2.poder} pts)\n\n${win ? `🏆 VITÓRIA DE ${pushName.toUpperCase()}! (+280 PokéCoins · +55 XP)` : `💥 ${p2.nome} venceu esta rodada! Treine com !rtreino e tente de novo!`}`;
    const card = gerarCardUniversalAuto({ titulo: win ? '🏆 VITÓRIA NA ARENA POKÉMON!' : '⚔️ BATALHA POKÉMON', corpo, categoria: 'ARENA POKÉMON', cor1: '#450a0a', cor2: '#0f172a', accent: '#facc15' });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('Batalha Pokémon', corpo) } : { text: decorarNatal('Batalha Pokémon', corpo) }, { quoted: msg });
    return true;
  }

  if (['lojapokemon', 'pokecoin', 'comprarpokebola', 'comprarpocaoxp'].includes(cmd)) {
    const gdb = loadDB('golds_vida', {});
    if (!gdb[sender]) gdb[sender] = { id: sender, nome: pushName, carteira: 500, banco: 250, investido: 0, valorCasa: 0 };
    const uG = gdb[sender];

    if (cmd === 'comprarpokebola' || cmd === 'comprarpocaoxp') {
      const preco = cmd === 'comprarpocaoxp' ? 250 : 150;
      const saldo = (uG.carteira || 0) + (uG.banco || 0);
      if (saldo < preco) {
        await sock.sendMessage(from, { text: decorarNatal('Golds Insuficientes', `◈ Custa *${preco} G*. Seu saldo: *${saldo.toLocaleString('pt-BR')} G*.`) }, { quoted: msg });
        return true;
      }
      if (uG.carteira >= preco) uG.carteira -= preco;
      else { const f = preco - uG.carteira; uG.carteira = 0; uG.banco -= f; }
      saveDB('golds_vida', gdb);
      if (cmd === 'comprarpocaoxp') tr.pocoesXp = (tr.pocoesXp || 0) + 1;
      else { tr.pokebolas = (tr.pokebolas || 0) + 5; tr.ultrabolas = (tr.ultrabolas || 0) + 1; }
      saveDB('pokemon_treinadores_v23', db);
      const saldoRest = (uG.carteira || 0) + (uG.banco || 0);
      await sock.sendMessage(from, {
        text: decorarNatal('🛒 Compra Pokémon Concluída!', `✦ ${cmd === 'comprarpocaoxp' ? '+1 Poção XP' : '+5 Pokébolas & +1 Ultra Ball'} adicionados!\n💰 *Saldo restante atualizado:* *${saldoRest.toLocaleString('pt-BR')} G*`)
      }, { quoted: msg });
      return true;
    }

    const corpo =
      `🎒 Mochila Pokémon de ${pushName}:\n` +
      `• Pokébolas: ${tr.pokebolas} │ Ultra Balls: ${tr.ultrabolas} │ Master Balls: ${tr.masterbolas}\n` +
      `• Poções XP: ${tr.pocoesXp} │ PokéCoins: ${tr.pokecoins}\n\n` +
      `🛒 Loja:\n• !comprarpokebola (150 G → 5 Pokébolas + 1 Ultra Ball)\n• !comprarpocaoxp (250 G → +2 Níveis p/ 1 Pokémon)`;
    const card = gerarCardUniversalAuto({ titulo: 'Loja & Mochila Pokémon', corpo, categoria: 'POKÉMART', cor1: '#172554', cor2: '#7f1d1d', accent: '#38bdf8' });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('PokéMart', corpo) } : { text: decorarNatal('PokéMart', corpo) }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = { handlePokemonV23, processarSpawnPokemonMensagem, ALL_POKEMON_V23_COMMANDS };
