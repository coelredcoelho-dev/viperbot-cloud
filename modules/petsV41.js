const fs = require('fs');
const path = require('path');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');
const { verificarAdmin } = require('./personalizar');
const { resolverJidUnificado, resolverNomeLimpo } = require('../utils/jidResolver');
const { buscarImagemWebReal } = require('../utils/mediaEngine');
const { gerarCardPetV40 } = require('../utils/cardsV40');
const { gerarCardArenaPetVsV32 } = require('../utils/cardsV32');

const PETS_FOTOS_DIR = path.join(__dirname, '..', 'assets', 'pets_fotos');
if (!fs.existsSync(PETS_FOTOS_DIR)) fs.mkdirSync(PETS_FOTOS_DIR, { recursive: true });

// 36+ ESPÉCIES VARIADAS (Míticas, Fantasia & Reais — CADA UMA BUSCA FOTO REAL NA INTERNET!)
const ESPECIES_PET_V41 = {
  dragao:      { nome: 'Dragão',      rar: 'Lendário', query: 'epic blue fantasy dragon glowing illustration',            atk: 28, def: 24 },
  leviata:     { nome: 'Leviatã',     rar: 'Mítico',   query: 'giant blue sea serpent leviathan ocean dragon fantasy illustration',   atk: 30, def: 26 },
  fenix:       { nome: 'Fênix',       rar: 'Lendário', query: 'fiery golden phoenix bird fantasy art',      atk: 29, def: 22 },
  grifo:       { nome: 'Grifo',       rar: 'Épico',    query: 'griffin fantasy creature art hd',       atk: 25, def: 22 },
  kitsune:     { nome: 'Kitsune',     rar: 'Lendário', query: 'nine tailed kitsune fox fantasy art',   atk: 27, def: 23 },
  unicornio:   { nome: 'Unicórnio',   rar: 'Épico',    query: 'magical unicorn fantasy art hd',        atk: 23, def: 24 },
  pegaso:      { nome: 'Pégaso',      rar: 'Épico',    query: 'pegasus winged horse fantasy art',      atk: 24, def: 22 },
  cerbero:     { nome: 'Cérbero',     rar: 'Mítico',   query: 'cerberus three headed wolf fantasy',    atk: 31, def: 23 },
  hidra:       { nome: 'Hidra',       rar: 'Mítico',   query: 'hydra multi headed dragon fantasy',     atk: 30, def: 25 },
  wyvern:      { nome: 'Wyvern',      rar: 'Épico',    query: 'wyvern dragon fantasy art hd',          atk: 26, def: 21 },
  kraken:      { nome: 'Kraken',      rar: 'Lendário', query: 'kraken sea monster fantasy art',        atk: 28, def: 26 },
  slime:       { nome: 'Slime',       rar: 'Incomum',  query: 'blue jelly slime monster cute fantasy rpg art',          atk: 16, def: 22 },
  lobo:        { nome: 'Lobo',        rar: 'Raro',     query: 'majestic wolf portrait photography',    atk: 24, def: 20 },
  tigre:       { nome: 'Tigre',       rar: 'Raro',     query: 'white tiger portrait photography',      atk: 26, def: 19 },
  pantera:     { nome: 'Pantera',     rar: 'Raro',     query: 'black panther portrait photography',    atk: 25, def: 20 },
  leao:        { nome: 'Leão',        rar: 'Raro',     query: 'majestic lion portrait photography',    atk: 25, def: 21 },
  raposa:      { nome: 'Raposa',      rar: 'Raro',     query: 'cute red fox portrait photography',     atk: 21, def: 19 },
  gato:        { nome: 'Gato',        rar: 'Comum',    query: 'cute cat portrait photography hd',      atk: 18, def: 18 },
  cachorro:    { nome: 'Cachorro',    rar: 'Comum',    query: 'cute puppy portrait photography hd',    atk: 19, def: 19 },
  coelho:      { nome: 'Coelho',      rar: 'Comum',    query: 'cute bunny rabbit photography hd',      atk: 16, def: 18 },
  panda:       { nome: 'Panda',       rar: 'Raro',     query: 'cute giant panda photography hd',       atk: 20, def: 24 },
  coruja:      { nome: 'Coruja',      rar: 'Raro',     query: 'snowy owl portrait photography hd',     atk: 21, def: 20 },
  pato:        { nome: 'Pato',        rar: 'Incomum',  query: 'cute yellow duckling photography hd',   atk: 17, def: 17 },
  capivara:    { nome: 'Capivara',    rar: 'Raro',     query: 'cute capybara photography hd',          atk: 18, def: 26 },
  axolote:     { nome: 'Axolote',     rar: 'Épico',    query: 'cute pink axolotl photography hd',      atk: 20, def: 23 },
  tubarao:     { nome: 'Tubarão',     rar: 'Épico',    query: 'great white shark ocean photography',   atk: 27, def: 21 },
  polvo:       { nome: 'Polvo',       rar: 'Raro',     query: 'blue octopus underwater photography',   atk: 22, def: 22 },
  urso:        { nome: 'Urso',        rar: 'Raro',     query: 'grizzly bear portrait photography',     atk: 24, def: 24 },
  hamster:     { nome: 'Hamster',     rar: 'Comum',    query: 'cute hamster photography hd',           atk: 15, def: 16 },
  cavalo:      { nome: 'Cavalo',      rar: 'Incomum',  query: 'black stallion horse photography hd',   atk: 22, def: 21 },
  cobra:       { nome: 'Cobra',       rar: 'Raro',     query: 'emerald green snake photography hd',    atk: 23, def: 19 },
  falcao:      { nome: 'Falcão',      rar: 'Raro',     query: 'peregrine falcon photography hd',       atk: 24, def: 18 },
  pinguim:     { nome: 'Pinguim',     rar: 'Incomum',  query: 'cute penguin photography hd',           atk: 17, def: 21 },
  koala:       { nome: 'Koala',       rar: 'Incomum',  query: 'cute koala photography hd',             atk: 16, def: 22 },
  dinossauro:  { nome: 'Dinossauro',  rar: 'Lendário', query: 't rex dinosaur realistic art hd',       atk: 29, def: 24 },
  alien:       { nome: 'Alien',       rar: 'Mítico',   query: 'cute green alien extraterrestrial cartoon character illustration',          atk: 27, def: 25 }
};

const LOJA_PET_V41 = {
  racao:       { nome: 'Ração Premium 🍖',      preco: 80,  tipo: 'fome',       val: 45, desc: '+45% Fome e +15 XP' },
  shampoo:     { nome: 'Shampoo Brilho 🛁',     preco: 90,  tipo: 'higiene',    val: 55, desc: '+55% Higiene e +15 XP' },
  remedio:     { nome: 'Remédio Vet 💊',        preco: 130, tipo: 'saude',      val: 60, desc: '+60% Saúde' },
  bola:        { nome: 'Bola Neon 🎾',          preco: 100, tipo: 'felicidade', val: 50, desc: '+50% Felicidade e +20 XP' },
  energetico:  { nome: 'Tônico Energia ⚡',     preco: 110, tipo: 'energia',    val: 55, desc: '+55% Energia' },
  armadura:    { nome: 'Armadura Pet 🛡️',       preco: 480, tipo: 'equip',      val: 16, desc: '+16 DEF permanente' },
  garras:      { nome: 'Garras Turquesa ⚔️',    preco: 520, tipo: 'equipAtk',   val: 18, desc: '+18 ATK permanente' },
  elixirxp:    { nome: 'Elixir XP Turbo 🧪',    preco: 420, tipo: 'xp',         val: 120,desc: '+120 XP instantâneo' }
};

const ALL_PETS_V41_COMMANDS = [
  'sistempet', 'pet', 'mypet', 'verpet', 'regpet', 'delpet', 'reviverpet',
  'nomepet', 'fotopet', 'sexopet',
  'alimentarpet', 'banharpet', 'cagarpet', 'brincarpet', 'passearpet', 'remediopet',
  'lojapet', 'comprarcoins', 'comprarpet',
  'convitetutor', 'excluirtutor', 'sairtutor',
  'xpdiario', 'oponentes', 'atacarpet', 'historicopet', 'duelopet', 'pets', 'rankpet'
];

function normP(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '').trim();
}

function getPetCoins(unif, nome) {
  const gdb = loadDB('golds_vida', {});
  if (!gdb[unif]) gdb[unif] = { id: unif, nome, carteira: 500, banco: 250, petCoins: 500 };
  if (typeof gdb[unif].petCoins !== 'number') gdb[unif].petCoins = 500;
  return { gdb, g: gdb[unif] };
}

function acharPetDoUsuarioOuTutor(pdb, unif, rawSender) {
  if (pdb[unif]) return { donoKey: unif, pet: pdb[unif], ehTutor: false };
  if (pdb[rawSender]) { pdb[unif] = pdb[rawSender]; delete pdb[rawSender]; return { donoKey: unif, pet: pdb[unif], ehTutor: false }; }
  for (const [k, p] of Object.entries(pdb)) {
    if (p && Array.isArray(p.tutores) && p.tutores.includes(unif)) {
      return { donoKey: k, pet: p, ehTutor: true };
    }
  }
  return { donoKey: unif, pet: null, ehTutor: false };
}

async function baixarEGravarFotoPetWeb(unif, termoBusca) {
  try {
    const hit = await buscarImagemWebReal(termoBusca, { modoPinterest: false });
    if (hit?.buffer) {
      const limpo = unif.replace(/[^a-z0-9]/gi, '').slice(0, 18);
      const fp = path.join(PETS_FOTOS_DIR, `pet_${limpo}_${Date.now()}.jpg`);
      fs.writeFileSync(fp, hit.buffer);
      return fp;
    }
  } catch {}
  return null;
}

async function handlePetsV41(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_PETS_V41_COMMANDS.includes(cmd)) return false;

  const unif = resolverJidUnificado(sender) || sender;
  const nomeDono = resolverNomeLimpo(sender, pushName);
  const textoArg = args.join(' ').trim();
  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const qInfo = m?.extendedTextMessage?.contextInfo;
  const mentioned = qInfo?.mentionedJid?.[0] || qInfo?.participant || null;

  // Toggle ADM !sistempet
  if (cmd === 'sistempet') {
    if (!(await verificarAdmin(sock, from, sender, msg))) {
      await sock.sendMessage(from, { text: decorarNatal('🔒 Somente ADMs', 'Apenas ADMs podem ligar/desligar o sistema Pet no grupo!') }, { quoted: msg });
      return true;
    }
    const cfg = loadDB('sistempet_cfg_v41', {});
    const novo = args[0] === '0' || args[0] === 'off' ? false : (args[0] === '1' || args[0] === 'on' ? true : cfg[from] === false);
    cfg[from] = novo;
    saveDB('sistempet_cfg_v41', cfg);
    await sock.sendMessage(from, { text: decorarNatal(`🐾 Sistema Pet · ${novo ? 'ATIVADO 🟢' : 'DESATIVADO 🔴'}`, novo ? '✦ Todos os comandos de Pets liberados neste grupo!' : '🔒 Sistema Pet pausado neste grupo.') }, { quoted: msg });
    return true;
  }

  const cfgPet = loadDB('sistempet_cfg_v41', {});
  if (cfgPet[from] === false) {
    await sock.sendMessage(from, { text: decorarNatal('🐾 Sistema Pet Pausado', 'Os ADMs desativaram os Pets neste grupo (*!sistempet on*).') }, { quoted: msg });
    return true;
  }

  const pdb = loadDB('pets_db', {});

  // ==================== 1. ADOTAR PET (!regpet <tipo> [| nome]) — BUSCA FOTO REAL NA INTERNET! ====================
  if (cmd === 'regpet') {
    if (!textoArg) {
      const listaEsp = Object.values(ESPECIES_PET_V41).map(e => `• *${e.nome}* _(${e.rar})_`).join('\n');
      await sock.sendMessage(from, {
        text: decorarNatal(
          '🐾 Adotar Pet · 36 Espécies (Com Foto Real da Internet!)',
          `Escolha qualquer espécie abaixo — inclusive *Dragão, Leviatã, Fênix, Kitsune, Cérbero, Axolote, Capivara* e muito mais!\n\n` +
          `› *Como usar:* *!regpet leviata* ou *!regpet dragao | Banguela*\n\n${listaEsp}`
        )
      }, { quoted: msg });
      return true;
    }

    const [p1, p2] = textoArg.split('|').map(x => x.trim());
    const espKey = normP(p1);
    const espObj = ESPECIES_PET_V41[espKey]
      || Object.values(ESPECIES_PET_V41).find(e => normP(e.nome) === espKey || espKey.includes(normP(e.nome)))
      || { nome: p1.slice(0, 20), rar: 'Especial', query: `${p1} creature animal art hd`, atk: 20, def: 20 };

    const donoLimpo = String(nomeDono || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-zÀ-ÿ0-9\s]/g, ' ').trim();
    const primeiroDono = donoLimpo.split(/\s+/)[0] || '';
    const nomePet = (p2 || (primeiroDono ? `${espObj.nome} de ${primeiroDono}` : espObj.nome)).slice(0, 24);
    await sock.sendMessage(from, { react: { text: '🐾', key: msg.key } }).catch(() => {});

    // Busca foto REAL na internet para a espécie escolhida!
    const fotoPath = await baixarEGravarFotoPetWeb(unif, espObj.query);

    pdb[unif] = {
      nome: nomePet,
      especie: espObj.nome,
      raridade: espObj.rar,
      dono: unif,
      donoNome: nomeDono,
      grupo: from,
      nivel: 1,
      xp: 0,
      saude: 100,
      fome: 90,
      higiene: 100,
      felicidade: 95,
      energia: 100,
      sexo: '♀',
      personalidade: escolher(['Corajoso', 'Carinhoso', 'Estrategista', 'Sortudo', 'Preguiçoso']),
      estagio: 'Filhote',
      atk: espObj.atk,
      def: espObj.def,
      equipamento: 'Coleira Inicial',
      morto: false,
      revivesUsados: 0,
      vitorias: 0,
      derrotas: 0,
      tutores: [],
      filhotes: [],
      historicoBatalhas: [],
      inventario: { racao: 2, remedio: 1 },
      fotoPath
    };
    saveDB('pets_db', pdb);
    const card = await gerarCardPetV40(pdb[unif]);
    const cap = decorarNatal(
      `🐾 ${nomePet} Adotado!`,
      `✨ *Espécie:* *${espObj.nome}* _(${espObj.rar})_\n🎭 *Personalidade:* ${pdb[unif].personalidade}\n📸 *Foto:* ${fotoPath ? 'Foto real baixada da internet ✓' : 'Avatar padrão'}\n› Cuide dele com *!alimentarpet*, *!banharpet*, *!brincarpet* e *!xpdiario*!`
    );
    await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }

  // ==================== 2. LISTAGENS GLOBAIS/GRUPO (!pets, !oponentes, !rankpet, !lojapet, !comprarcoins) ====================
  if (cmd === 'pets' || cmd === 'oponentes') {
    const lista = Object.entries(pdb)
      .filter(([k, p]) => p && p.nome && !p.morto && (cmd === 'pets' || k !== unif))
      .sort((a, b) => (b[1].nivel || 1) - (a[1].nivel || 1))
      .slice(0, 15);
    const txt = lista.length
      ? lista.map(([, p], i) => `${i + 1}. 🐾 *${p.nome}* (${p.especie}) — Nvl *${p.nivel || 1}* │ ⚔️ ${p.atk || 22} _(Dono: ${p.donoNome || 'Membro'})_`).join('\n')
      : 'Nenhum pet disponível ainda! Adote com *!regpet dragao*!';
    await sock.sendMessage(from, { text: decorarNatal(cmd === 'oponentes' ? '⚔️ Oponentes Disponíveis' : '🐾 Todos os Pets', `${txt}\n\n› Batalhe com *!atacarpet @dono* ou aposte com *!duelopet @dono 200*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rankpet') {
    const top = Object.values(pdb)
      .filter(p => p && p.nome)
      .sort((a, b) => ((b.nivel || 1) * 100 + (b.vitorias || 0) * 40) - ((a.nivel || 1) * 100 + (a.vitorias || 0) * 40))
      .slice(0, 10);
    const med = ['🥇', '🥈', '🥉'];
    const txt = top.length
      ? top.map((p, i) => `${med[i] || `${i + 1}º`} *${p.nome}* (${p.especie}) — 🌟 Nvl *${p.nivel || 1}* │ 🏆 ${p.vitorias || 0}V`).join('\n')
      : 'Sem pets no ranking ainda!';
    await sock.sendMessage(from, { text: decorarNatal('🏆 Ranking de Pets', txt) }, { quoted: msg });
    return true;
  }

  if (cmd === 'lojapet') {
    const { g } = getPetCoins(unif, nomeDono);
    const itens = Object.entries(LOJA_PET_V41).map(([k, v]) => `▸ *!comprarpet ${k} 1* — ${v.nome} (*${v.preco}* PetCoins)\n   _${v.desc}_`).join('\n');
    await sock.sendMessage(from, { text: decorarNatal(`🛍️ Loja Pet · Saldo: ${g.petCoins} PetCoins`, `${itens}\n\n💡 Converta Golds em PetCoins com *!comprarcoins 500*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'comprarcoins') {
    const qtd = Math.max(100, parseInt(args[0], 10) || 500);
    const { gdb, g } = getPetCoins(unif, nomeDono);
    if ((g.carteira || 0) < qtd) {
      await sock.sendMessage(from, { text: decorarNatal('🪙 Comprar PetCoins', `Precisa de *${qtd} Golds* na carteira! Saldo: *${g.carteira || 0} G*.\n› Ex: *!comprarcoins 500*`) }, { quoted: msg });
      return true;
    }
    g.carteira -= qtd; g.petCoins += qtd;
    saveDB('golds_vida', gdb);
    await sock.sendMessage(from, { text: decorarNatal('🪙 PetCoins Comprados!', `✦ *${qtd} Golds* convertidos em *+${qtd} PetCoins*! (Total: *${g.petCoins}*)`) }, { quoted: msg });
    return true;
  }

  // ==================== 3. VER PET DE OUTRO (!verpet @) ====================
  if (cmd === 'verpet') {
    if (!mentioned) { await sock.sendMessage(from, { text: decorarNatal('🐾 Ver Pet', 'Marque o dono do pet! Ex: *!verpet @amigo*') }, { quoted: msg }); return true; }
    const alvoK = resolverJidUnificado(mentioned) || mentioned;
    const pAlvo = pdb[alvoK] || pdb[mentioned];
    if (!pAlvo) { await sock.sendMessage(from, { text: decorarNatal('🐾 Ver Pet', '◈ Essa pessoa ainda não adotou um pet!') }, { quoted: msg }); return true; }
    const card = await gerarCardPetV40(pAlvo);
    const cap = decorarNatal(`🐾 ${pAlvo.nome} (${pAlvo.especie})`, `🌟 Nvl *${pAlvo.nivel || 1}* │ ❤️ ${pAlvo.saude}% │ 🍖 ${pAlvo.fome}% │ ✨ ${pAlvo.higiene ?? 95}% │ ⚡ ${pAlvo.energia}%${pAlvo.morto ? '\n💀 *ESTADO: MORTO (!reviverpet)*' : ''}`);
    await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }

  // ==================== 4. COMANDOS DO SEU PET (OU PET QUE VOCÊ É CO-TUTOR!) ====================
  const { donoKey, pet, ehTutor } = acharPetDoUsuarioOuTutor(pdb, unif, sender);

  if (cmd === 'sairtutor') {
    if (!ehTutor || !pet) { await sock.sendMessage(from, { text: decorarNatal('Tutor', '◈ Você não é co-tutor do pet de ninguém no momento.') }, { quoted: msg }); return true; }
    pet.tutores = (pet.tutores || []).filter(x => x !== unif);
    saveDB('pets_db', pdb);
    await sock.sendMessage(from, { text: decorarNatal('🤝 Saiu da Tutoria', `✦ Você deixou de ser co-tutor de *${pet.nome}*.`) }, { quoted: msg });
    return true;
  }

  if (!pet) {
    await sock.sendMessage(from, { text: decorarNatal('🐾 Você ainda não tem um Pet!', 'Adote entre 36 espécies (Dragão, Leviatã, Fênix, Lobo, Gato...) com foto real da internet:\n› *!regpet dragao* ou *!regpet* para ver a lista!') }, { quoted: msg });
    return true;
  }

  if (cmd === 'delpet') {
    if (ehTutor) { await sock.sendMessage(from, { text: decorarNatal('Pet', '🔒 Apenas o dono original pode deletar o pet!') }, { quoted: msg }); return true; }
    delete pdb[donoKey];
    saveDB('pets_db', pdb);
    await sock.sendMessage(from, { text: decorarNatal('🐾 Pet Removido', '◈ Você pode adotar outro quando quiser com *!regpet <espécie>*!') }, { quoted: msg });
    return true;
  }

  // ==================== 5. SISTEMA DE REVIVE (1ª: 1000 | 2ª: 3000 | 3ª: 5000 — ÚLTIMA CHANCE!) ====================
  if (cmd === 'reviverpet') {
    if (!pet.morto && (pet.saude || 100) > 0) {
      await sock.sendMessage(from, { text: decorarNatal('💎 Reviver Pet', `✨ *${pet.nome}* está vivíssimo e saudável (*${pet.saude}% HP*)!`) }, { quoted: msg });
      return true;
    }
    const usados = Number(pet.revivesUsados || 0);
    if (usados >= 3) {
      await sock.sendMessage(from, { text: decorarNatal('💀 Sem Mais Chances', `😔 *${pet.nome}* já usou todos os 3 revives possíveis. Use *!delpet* e adote um novo companheiro.`) }, { quoted: msg });
      return true;
    }
    const custos = [1000, 3000, 5000];
    const custo = custos[usados];
    const { gdb, g } = getPetCoins(unif, nomeDono);
    if ((g.petCoins || 0) < custo && (g.carteira || 0) < custo) {
      await sock.sendMessage(from, { text: decorarNatal(`💎 Reviver (${usados + 1}ª/3ª vez)`, `Custa *${custo} PetCoins* (ou Golds)!\n▸ 1ª vez: 1.000 · 2ª vez: 3.000 · 3ª vez: 5.000 (última chance)\n› Seu saldo: *${g.petCoins} PetCoins* / *${g.carteira} G*`) }, { quoted: msg });
      return true;
    }
    if ((g.petCoins || 0) >= custo) g.petCoins -= custo;
    else g.carteira -= custo;
    pet.morto = false; pet.saude = 100; pet.fome = 80; pet.energia = 90; pet.revivesUsados = usados + 1;
    saveDB('golds_vida', gdb); saveDB('pets_db', pdb);
    const card = await gerarCardPetV40(pet);
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal(`💎 ${pet.nome} REVIVEU!!`, `✦ Revive *#${pet.revivesUsados}/3* realizado (-${custo} coins)!\n❤️ Saúde restaurada para 100%!`) } : { text: `💎 ${pet.nome} reviveu!` }, { quoted: msg });
    return true;
  }

  if (pet.morto) {
    await sock.sendMessage(from, { text: decorarNatal(`💀 ${pet.nome} Está Desmaiado/Morto!`, `💎 Use *!reviverpet* para trazê-lo de volta!\n• 1ª vez: 1.000 · 2ª vez: 3.000 · 3ª vez: 5.000 coins`) }, { quoted: msg });
    return true;
  }

  // ==================== 6. VER MEU PET (.pet / .mypet) ====================
  if (cmd === 'pet' || cmd === 'mypet') {
    const card = await gerarCardPetV40(pet);
    const cap = decorarNatal(
      `🐾 ${pet.nome} · ${pet.especie}`,
      `🌟 *Nível:* ${pet.nivel || 1} (${pet.estagio || 'Filhote'}) │ XP: ${pet.xp || 0}\n` +
      `❤️ Vida: ${pet.saude}% │ 🍖 Fome: ${pet.fome}% │ ✨ Higiene: ${pet.higiene ?? 95}%\n` +
      `😊 Feliz: ${pet.felicidade}% │ ⚡ Energia: ${pet.energia}% │ Sexo: ${pet.sexo || '♀'}\n` +
      `💎 Revives usados: ${pet.revivesUsados || 0}/3 │ ⚔️ ${pet.vitorias || 0}V / ${pet.derrotas || 0}D`
    );
    await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }

  // ==================== 7. PERSONALIZAÇÃO (.nomepet, .sexopet, .fotopet) ====================
  if (cmd === 'nomepet') {
    if (!textoArg) { await sock.sendMessage(from, { text: decorarNatal('🏷️ Renomear Pet', 'Ex: *!nomepet Draco*') }, { quoted: msg }); return true; }
    pet.nome = textoArg.slice(0, 24);
    saveDB('pets_db', pdb);
    await sock.sendMessage(from, { text: decorarNatal('🏷️ Pet Renomeado!', `✦ Novo nome: *${pet.nome}*`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'sexopet') {
    pet.sexo = /m|macho|♂/i.test(textoArg) ? '♂' : '♀';
    saveDB('pets_db', pdb);
    await sock.sendMessage(from, { text: decorarNatal('⚧️ Sexo Alterado', `✦ *${pet.nome}* agora é *${pet.sexo}*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'fotopet') {
    const qImg = m?.imageMessage || qInfo?.quotedMessage?.imageMessage;
    if (qImg) {
      const stream = await downloadContentFromMessage(qImg, 'image');
      let buf = Buffer.from([]);
      for await (const c of stream) buf = Buffer.concat([buf, c]);
      const fp = path.join(PETS_FOTOS_DIR, `custom_${donoKey.replace(/[^a-z0-9]/gi, '').slice(0, 14)}_${Date.now()}.jpg`);
      fs.writeFileSync(fp, buf);
      pet.fotoPath = fp;
      saveDB('pets_db', pdb);
      const card = await gerarCardPetV40(pet);
      await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('📸 Foto do Pet Salva!', `✦ *${pet.nome}* está de foto nova!`) } : { text: '📸 Foto salva!' }, { quoted: msg });
      return true;
    }
    if (textoArg) {
      const fp = await baixarEGravarFotoPetWeb(donoKey, textoArg);
      if (fp) {
        pet.fotoPath = fp; saveDB('pets_db', pdb);
        const card = await gerarCardPetV40(pet);
        await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('📸 Nova Foto Baixada!', `✦ Foto de *"${textoArg}"* aplicada em *${pet.nome}*!`) } : { text: '📸 Foto atualizada!' }, { quoted: msg });
        return true;
      }
    }
    await sock.sendMessage(from, { text: decorarNatal('📸 Foto do Pet', 'Envie/responda uma foto com *!fotopet* ou busque na internet com *!fotopet dragao azul*!') }, { quoted: msg });
    return true;
  }

  // ==================== 8. CUIDADOS (.alimentarpet, .banharpet, .cagarpet, .brincarpet, .passearpet, .remediopet, .xpdiario) ====================
  if (['alimentarpet', 'banharpet', 'cagarpet', 'brincarpet', 'passearpet', 'remediopet', 'xpdiario'].includes(cmd)) {
    if (cmd === 'xpdiario') {
      const hoje = new Date().toISOString().slice(0, 10);
      if (pet.ultimoXpDiario === hoje) {
        await sock.sendMessage(from, { text: decorarNatal('⭐ XP Diário', '⏳ Você já coletou o XP diário do seu pet hoje!') }, { quoted: msg });
        return true;
      }
      pet.ultimoXpDiario = hoje;
      pet.xp = (pet.xp || 0) + 90;
    } else if (cmd === 'alimentarpet') { pet.fome = Math.min(100, (pet.fome || 60) + 35); pet.xp = (pet.xp || 0) + 20; }
    else if (cmd === 'banharpet') { pet.higiene = 100; pet.felicidade = Math.min(100, (pet.felicidade || 80) + 12); pet.xp = (pet.xp || 0) + 20; }
    else if (cmd === 'cagarpet') { pet.higiene = Math.max(40, (pet.higiene || 85) - 10); pet.saude = Math.min(100, (pet.saude || 85) + 15); pet.felicidade = Math.min(100, (pet.felicidade || 80) + 15); pet.xp = (pet.xp || 0) + 15; }
    else if (cmd === 'brincarpet' || cmd === 'passearpet') { pet.felicidade = 100; pet.energia = Math.max(15, (pet.energia || 85) - 12); pet.xp = (pet.xp || 0) + 28; }
    else if (cmd === 'remediopet') { pet.saude = 100; }

    let subiu = false;
    while ((pet.xp || 0) >= (pet.nivel || 1) * 90) {
      pet.xp -= (pet.nivel || 1) * 90;
      pet.nivel = (pet.nivel || 1) + 1;
      pet.atk = (pet.atk || 20) + 4;
      pet.def = (pet.def || 18) + 3;
      subiu = true;
    }
    saveDB('pets_db', pdb);
    const msgs = {
      alimentarpet: `🍖 *${pet.nome}* devorou a comida feliz da vida! (+35% Fome · +20 XP)`,
      banharpet:    `🛁 *${pet.nome}* saiu cheiroso e brilhando do banho! (100% Higiene · +20 XP)`,
      cagarpet:     `🚽 *${pet.nome}* fez suas necessidades no quintal e ficou aliviado! (+15% Saúde · +15 XP)`,
      brincarpet:   `🎾 *${pet.nome}* se divertiu muito brincando com você! (100% Feliz · +28 XP)`,
      passearpet:   `🚶 *${pet.nome}* adorou o passeio ao ar livre! (100% Feliz · +28 XP)`,
      remediopet:   `💊 *${pet.nome}* tomou o remédio e está 100% curado!`,
      xpdiario:     `⭐ *${pet.nome}* coletou o bônus diário de *+90 XP*!`
    };
    await sock.sendMessage(from, {
      text: decorarNatal(`🐾 Cuidado · ${pet.nome}`, `${msgs[cmd]}${subiu ? `\n🎉 *LEVEL UP!! Agora está no Nível ${pet.nivel}!*` : ''}\n❤️ ${pet.saude}% │ 🍖 ${pet.fome}% │ ✨ ${pet.higiene ?? 95}% │ ⚡ ${pet.energia}%`)
    }, { quoted: msg });
    return true;
  }

  // ==================== 9. COMPRAR NA LOJA PET & TUTORES (.comprarpet, .convitetutor, .excluirtutor) ====================
  if (cmd === 'comprarpet') {
    const k = normP(args[0] || '');
    const qtd = Math.max(1, Math.min(20, parseInt(args[1], 10) || 1));
    const it = LOJA_PET_V41[k];
    if (!it) { await sock.sendMessage(from, { text: decorarNatal('🛍️ Comprar Pet', 'Item inválido! Veja a lista em *!lojapet*.') }, { quoted: msg }); return true; }
    const tot = it.preco * qtd;
    const { gdb, g } = getPetCoins(unif, nomeDono);
    if ((g.petCoins || 0) < tot) { await sock.sendMessage(from, { text: decorarNatal('Saldo Insuficiente', `Custa *${tot} PetCoins* e você tem *${g.petCoins}*! Converta Golds com *!comprarcoins*.`) }, { quoted: msg }); return true; }
    g.petCoins -= tot;
    if (it.tipo === 'equip') { pet.equipamento = it.nome; pet.def = (pet.def || 18) + it.val; }
    else if (it.tipo === 'equipAtk') { pet.equipamento = it.nome; pet.atk = (pet.atk || 20) + it.val; }
    else if (it.tipo === 'xp') { pet.xp = (pet.xp || 0) + it.val * qtd; }
    else { pet[it.tipo] = Math.min(100, (pet[it.tipo] || 60) + it.val * qtd); }
    saveDB('golds_vida', gdb); saveDB('pets_db', pdb);
    await sock.sendMessage(from, { text: decorarNatal('🛍️ Compra Pet Aplicada!', `✦ ${qtd}x *${it.nome}* usado em *${pet.nome}* (-${tot} PetCoins)!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'convitetutor' || cmd === 'excluirtutor') {
    if (ehTutor) { await sock.sendMessage(from, { text: decorarNatal('Tutores', '🔒 Apenas o dono principal gerencia tutores!') }, { quoted: msg }); return true; }
    if (!mentioned) { await sock.sendMessage(from, { text: decorarNatal('🤝 Tutores', `Marque um amigo! Ex: *!${cmd} @amigo*`) }, { quoted: msg }); return true; }
    const tK = resolverJidUnificado(mentioned) || mentioned;
    const tN = resolverNomeLimpo(mentioned, 'Amigo');
    if (!Array.isArray(pet.tutores)) pet.tutores = [];
    if (cmd === 'convitetutor') {
      if (!pet.tutores.includes(tK)) pet.tutores.push(tK);
      saveDB('pets_db', pdb);
      await sock.sendMessage(from, { text: decorarNatal('🤝 Novo Co-Tutor Adicionado!', `✦ *${tN}* agora pode ajudar a cuidar de *${pet.nome}*!`), mentions: [mentioned] }, { quoted: msg });
    } else {
      pet.tutores = pet.tutores.filter(x => x !== tK);
      saveDB('pets_db', pdb);
      await sock.sendMessage(from, { text: decorarNatal('Tutor Removido', `◈ *${tN}* foi removido da tutoria de *${pet.nome}*.`) }, { quoted: msg });
    }
    return true;
  }

  // ==================== 10. BATALHA & DUELO APOSTADO (.atacarpet @, .duelopet @ [valor], .historicopet) ====================
  if (cmd === 'historicopet') {
    const h = (pet.historicoBatalhas || []).slice(-10).reverse().map((x, i) => `${i + 1}. ${x}`).join('\n') || 'Nenhuma batalha registrada ainda! Use *!atacarpet @amigo*.';
    await sock.sendMessage(from, { text: decorarNatal(`📜 Histórico de Combates · ${pet.nome}`, h) }, { quoted: msg });
    return true;
  }

  if (cmd === 'atacarpet' || cmd === 'duelopet') {
    if (!mentioned) { await sock.sendMessage(from, { text: decorarNatal(`⚔️ !${cmd}`, `Marque o dono do pet rival!\n› Ex: *!${cmd} @amigo${cmd === 'duelopet' ? ' 300' : ''}*`) }, { quoted: msg }); return true; }
    const rK = resolverJidUnificado(mentioned) || mentioned;
    const pet2 = pdb[rK] || pdb[mentioned];
    if (!pet2 || pet2.morto || rK === donoKey) {
      await sock.sendMessage(from, { text: decorarNatal('⚔️ Arena Pet', '◈ O alvo precisa ter um pet vivo! Veja a lista em *!oponentes*.') }, { quoted: msg });
      return true;
    }
    const aposta = cmd === 'duelopet' ? Math.max(0, Math.min(5000, parseInt(args.find(a => /^\d+$/.test(a)) || '200', 10))) : 0;
    const { gdb, g: g1 } = getPetCoins(unif, nomeDono);
    if (aposta > 0 && (g1.carteira || 0) < aposta) {
      await sock.sendMessage(from, { text: decorarNatal('Saldo Insuficiente', `Você precisa de *${aposta} Golds* na carteira para apostar!`) }, { quoted: msg });
      return true;
    }

    const p1 = (pet.atk || 22) * 3 + (pet.def || 18) * 2 + (pet.nivel || 1) * 12 + Math.floor(Math.random() * 45);
    const p2 = (pet2.atk || 22) * 3 + (pet2.def || 18) * 2 + (pet2.nivel || 1) * 12 + Math.floor(Math.random() * 45);
    const win1 = p1 >= p2;

    if (win1) {
      pet.vitorias = (pet.vitorias || 0) + 1; pet.xp = (pet.xp || 0) + 45;
      pet2.derrotas = (pet2.derrotas || 0) + 1; pet2.saude = Math.max(0, (pet2.saude || 100) - 25);
      if (pet2.saude <= 0) pet2.morto = true;
      if (aposta > 0) {
        g1.carteira += aposta;
        if (gdb[rK]) gdb[rK].carteira = Math.max(0, (gdb[rK].carteira || 0) - aposta);
      }
    } else {
      pet2.vitorias = (pet2.vitorias || 0) + 1; pet2.xp = (pet2.xp || 0) + 45;
      pet.derrotas = (pet.derrotas || 0) + 1; pet.saude = Math.max(0, (pet.saude || 100) - 25);
      if (pet.saude <= 0) pet.morto = true;
      if (aposta > 0) {
        g1.carteira = Math.max(0, (g1.carteira || 0) - aposta);
        if (gdb[rK]) gdb[rK].carteira = (gdb[rK].carteira || 0) + aposta;
      }
    }
    if (!Array.isArray(pet.historicoBatalhas)) pet.historicoBatalhas = [];
    pet.historicoBatalhas.push(`${win1 ? '🏆 Vitória' : '💥 Derrota'} contra ${pet2.nome} (${p1} vs ${p2})`);
    saveDB('golds_vida', gdb); saveDB('pets_db', pdb);

    const cardVs = await gerarCardArenaPetVsV32({ pet1: pet, pet2, poder1: p1, poder2: p2 });
    const capVs = decorarNatal(
      '⚔️ A ARENA TREME!!',
      `🔴 *${pet.nome}* (${p1} pts)  🆚  🔵 *${pet2.nome}* (${p2} pts)\n\n` +
      `🏆 *VENCEDOR:* *${win1 ? pet.nome : pet2.nome}* (+45 XP${aposta > 0 ? ` · +${aposta} Golds` : ''})!`
    );
    await sock.sendMessage(from, cardVs ? { image: cardVs, caption: capVs, mentions: [sender, mentioned] } : { text: capVs }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = {
  handlePetsV41,
  ESPECIES_PET_V41,
  ALL_PETS_V41_COMMANDS
};
