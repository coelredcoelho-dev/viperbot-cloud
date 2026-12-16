const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');
const { resolverJidUnificado, resolverNomeLimpo } = require('../utils/jidResolver');
const { gerarCardPetV40, gerarCardFilhoteV40 } = require('../utils/cardsV40');

const ALL_PETS_V40_COMMANDS = [
  'inventariopet', 'evoluirpet', 'habilidadespet', 'missoespet',
  'diariopet', 'eventopet', 'familiapet', 'verfilhote', 'treinarfilhote',
  'bestiariopet', 'rankingpet', 'usaritempet', 'compraritempet'
];

const ESTAGIOS_PET = [
  { min: 1,  nome: 'Filhote',  mult: 1.0 },
  { min: 5,  nome: 'Jovem',    mult: 1.25 },
  { min: 10, nome: 'Adulto',   mult: 1.55 },
  { min: 20, nome: 'Ancião',   mult: 1.9 },
  { min: 30, nome: 'Lendário', mult: 2.4 }
];

const PERSONALIDADES_PET = {
  Corajoso:    { bonus: '+15% ATK em batalhas', hab: 'Investida Feroz' },
  Carinhoso:   { bonus: '+20% XP em cuidados',  hab: 'Cura Afetuosa' },
  Estrategista:{ bonus: '+15% DEF em batalhas', hab: 'Escudo Tático' },
  Sortudo:     { bonus: '+25% Golds em eventos',hab: 'Achado Brilhante' },
  Preguiçoso:  { bonus: '-20% gasto de energia',hab: 'Cochilo Regenerativo' }
};

const BESTIARIO_ESPECIES = [
  { esp: 'Gatinho',   rar: 'Comum',    hab: 'Agilidade Felina' },
  { esp: 'Cachorro',  rar: 'Comum',    hab: 'Lealdade Protetora' },
  { esp: 'Coelho',    rar: 'Comum',    hab: 'Salto Relâmpago' },
  { esp: 'Pato',      rar: 'Incomum',  hab: 'Caos Aquático' },
  { esp: 'Raposa',    rar: 'Raro',     hab: 'Ilusão Esperta' },
  { esp: 'Coruja',    rar: 'Raro',     hab: 'Visão Noturna' },
  { esp: 'Lobo',      rar: 'Épico',    hab: 'Uivo da Alcateia' },
  { esp: 'Panda',     rar: 'Épico',    hab: 'Força Zen' },
  { esp: 'Dragão',    rar: 'Lendário', hab: 'Sopro Turquesa' },
  { esp: 'Fênix',     rar: 'Lendário', hab: 'Renascimento Solar' }
];

const ITENS_PET_LOJA = {
  racaogourmet: { nome: 'Ração Gourmet 🥩',     preco: 120, desc: '+50% Fome e +30 XP' },
  remediovip:   { nome: 'Elixir Veterinário 💊',preco: 160, desc: 'Restaura 100% Saúde' },
  brinquedoneon:{ nome: 'Brinquedo Neon 🎾',    preco: 140, desc: '+45% Felicidade e +25 XP' },
  colarforca:   { nome: 'Colar de Força ⚔️',    preco: 450, desc: 'Equipa +18 ATK permanente' },
  pocaoevo:     { nome: 'Poção de Evolução 🧬', preco: 600, desc: '+100 XP instantâneo pro Pet' }
};

function calcularEstagio(nivel) {
  let est = ESTAGIOS_PET[0];
  for (const e of ESTAGIOS_PET) if (nivel >= e.min) est = e;
  return est;
}

/**
 * PRESERVAÇÃO TOTAL DOS PETS EXISTENTES (migra e enriquece sem perder NENHUM dado antigo!)
 */
function carregarPetPreservado(sender, pushName) {
  const pdb = loadDB('pets_db', {});
  const unif = resolverJidUnificado(sender) || sender;
  if (!pdb[unif] && pdb[sender]) { pdb[unif] = pdb[sender]; delete pdb[sender]; }
  const pet = pdb[unif];
  if (!pet) return { pdb, unif, pet: null };

  if (!pet.personalidade || !PERSONALIDADES_PET[pet.personalidade]) {
    pet.personalidade = escolher(Object.keys(PERSONALIDADES_PET));
  }
  const est = calcularEstagio(pet.nivel || 1);
  pet.estagio = est.nome;
  pet.atk = Math.round((18 + (pet.nivel || 1) * 4) * est.mult) + (pet.bonusAtk || 0);
  pet.def = Math.round((14 + (pet.nivel || 1) * 3) * est.mult) + (pet.bonusDef || 0);
  if (!pet.inventario) pet.inventario = { racaogourmet: 2, remediovip: 1 };
  if (!Array.isArray(pet.diario)) pet.diario = [`Pet registrado e preservado na v2.3 (${est.nome})!`];
  if (!Array.isArray(pet.filhotes)) pet.filhotes = [];
  if (!pet.habilidades) {
    pet.habilidades = [PERSONALIDADES_PET[pet.personalidade].hab, 'Ataque Ágil'];
  }
  if (!pet.donoNome) pet.donoNome = resolverNomeLimpo(sender, pushName);
  return { pdb, unif, pet };
}

function registrarDiarioPet(pet, evento) {
  if (!Array.isArray(pet.diario)) pet.diario = [];
  pet.diario.push(`[${new Date().toLocaleDateString('pt-BR')}] ${evento}`);
  if (pet.diario.length > 20) pet.diario = pet.diario.slice(-20);
}

async function handlePetsV40(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_PETS_V40_COMMANDS.includes(cmd)) return false;

  const nomeDono = resolverNomeLimpo(sender, pushName);
  const { pdb, unif, pet } = carregarPetPreservado(sender, nomeDono);

  // Bestiário e Ranking funcionam mesmo antes de adotar!
  if (cmd === 'bestiariopet') {
    const descobertas = new Set(Object.values(pdb).map(p => String(p?.especie || '').toLowerCase()));
    const lista = BESTIARIO_ESPECIES.map(b => {
      const ok = [...descobertas].some(x => x.includes(b.esp.toLowerCase()));
      return `${ok ? '✅' : '🔒'} *${b.esp}* _(${b.rar})_ — ⚡ ${b.hab}`;
    }).join('\n');
    await sock.sendMessage(from, { text: decorarNatal('📖 Bestiário Pet · Enciclopédia', `${lista}\n\n› Adote ou evolua seu companheiro com *!regpet* e *!evoluirpet*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rankingpet') {
    const top = Object.values(pdb)
      .filter(p => p && p.nome)
      .sort((a, b) => ((b.nivel || 1) * 100 + (b.xp || 0)) - ((a.nivel || 1) * 100 + (a.xp || 0)))
      .slice(0, 10);
    const med = ['🥇', '🥈', '🥉'];
    const txt = top.length
      ? top.map((p, i) => `${med[i] || `${i + 1}º`} *${p.nome}* (${p.especie || 'Pet'}) — 🌟 Nvl *${p.nivel || 1}* _(${calcularEstagio(p.nivel || 1).nome})_`).join('\n')
      : 'Nenhum pet registrado ainda! Use *!regpet Nome | Espécie*.';
    await sock.sendMessage(from, { text: decorarNatal('🏆 Ranking Global de Pets', txt) }, { quoted: msg });
    return true;
  }

  if (!pet) {
    await sock.sendMessage(from, { text: decorarNatal('🐾 Pet v2.3', 'Você ainda não tem um pet! Adote agora com *!regpet Nome | Espécie* (ex: *!regpet Luna | Raposa*)!') }, { quoted: msg });
    return true;
  }

  // ==================== 1. INVENTÁRIO, COMPRA & USO DE ITENS PET ====================
  if (cmd === 'inventariopet') {
    const itensTxt = Object.entries(pet.inventario || {})
      .filter(([, q]) => q > 0)
      .map(([k, q]) => `▸ *${ITENS_PET_LOJA[k]?.nome || k}:* ${q}x _(!usaritempet ${k})_`)
      .join('\n') || 'Inventário vazio!';
    const lojaTxt = Object.entries(ITENS_PET_LOJA).map(([k, v]) => `• *!compraritempet ${k}* (${v.preco} G) — ${v.desc}`).join('\n');
    await sock.sendMessage(from, { text: decorarNatal(`🎒 Inventário de ${pet.nome}`, `${itensTxt}\n\n🛒 *Loja Pet:*\n${lojaTxt}`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'compraritempet') {
    const k = (args[0] || '').toLowerCase();
    const it = ITENS_PET_LOJA[k];
    if (!it) { await sock.sendMessage(from, { text: decorarNatal('🛒 Loja Pet', 'Veja os itens disponíveis em *!inventariopet*!') }, { quoted: msg }); return true; }
    const gdb = loadDB('golds_vida', {});
    if (!gdb[unif] || (gdb[unif].carteira || 0) < it.preco) {
      await sock.sendMessage(from, { text: decorarNatal('Saldo Insuficiente', `Precisa de *${it.preco} Golds* na carteira!`) }, { quoted: msg });
      return true;
    }
    gdb[unif].carteira -= it.preco;
    saveDB('golds_vida', gdb);
    pet.inventario[k] = (pet.inventario[k] || 0) + 1;
    saveDB('pets_db', pdb);
    await sock.sendMessage(from, { text: decorarNatal('🛍️ Item Pet Comprado!', `✦ +1x *${it.nome}* guardado! Use com *!usaritempet ${k}*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'usaritempet') {
    const k = (args[0] || '').toLowerCase();
    if (!pet.inventario[k] || pet.inventario[k] <= 0) {
      await sock.sendMessage(from, { text: decorarNatal('🎒 Usar Item Pet', 'Você não tem esse item! Veja em *!inventariopet*.') }, { quoted: msg });
      return true;
    }
    pet.inventario[k] -= 1;
    if (k === 'racaogourmet') { pet.fome = Math.min(100, (pet.fome || 60) + 50); pet.xp = (pet.xp || 0) + 30; }
    else if (k === 'remediovip') { pet.saude = 100; }
    else if (k === 'brinquedoneon') { pet.felicidade = 100; pet.xp = (pet.xp || 0) + 25; }
    else if (k === 'colarforca') { pet.equipamento = 'Colar de Força ⚔️'; pet.bonusAtk = (pet.bonusAtk || 0) + 18; }
    else if (k === 'pocaoevo') { pet.xp = (pet.xp || 0) + 100; }
    registrarDiarioPet(pet, `Usou ${ITENS_PET_LOJA[k]?.nome || k}`);
    saveDB('pets_db', pdb);
    const card = await gerarCardPetV40(pet);
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal(`✨ Item Usado em ${pet.nome}!`, `✦ *${ITENS_PET_LOJA[k]?.nome || k}* aplicado com sucesso!`) } : { text: 'Item aplicado!' }, { quoted: msg });
    return true;
  }

  // ==================== 2. EVOLUÇÃO & HABILIDADES PET ====================
  if (cmd === 'evoluirpet') {
    const xpNec = (pet.nivel || 1) * 80;
    if ((pet.xp || 0) < xpNec) {
      await sock.sendMessage(from, {
        text: decorarNatal(`🧬 Evolução · ${pet.nome}`, `🌟 *Nível atual:* ${pet.nivel || 1} (${pet.estagio})\n📊 *XP:* ${pet.xp || 0} / ${xpNec}\n› Ganhe XP com *!alimentarpet*, *!brincarpet*, *!missoespet* ou *!eventopet*!`)
      }, { quoted: msg });
      return true;
    }
    pet.xp -= xpNec;
    pet.nivel = (pet.nivel || 1) + 1;
    const novoEst = calcularEstagio(pet.nivel);
    const mudouEstagio = novoEst.nome !== pet.estagio;
    pet.estagio = novoEst.nome;
    if (mudouEstagio && !pet.habilidades.includes(`Aura ${novoEst.nome}`)) {
      pet.habilidades.push(`Aura ${novoEst.nome}`);
    }
    registrarDiarioPet(pet, `Evoluiu para Nível ${pet.nivel} (${pet.estagio})!`);
    saveDB('pets_db', pdb);
    const card = await gerarCardPetV40(pet);
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal(`🧬 ${pet.nome} EVOLUIU!!`, `🌟 Subiu para *Nível ${pet.nivel}*${mudouEstagio ? ` e alcançou o estágio *${pet.estagio}*!!` : ''}!`) } : { text: `🧬 Evoluiu para Nível ${pet.nivel}!` }, { quoted: msg });
    return true;
  }

  if (cmd === 'habilidadespet') {
    const infoP = PERSONALIDADES_PET[pet.personalidade] || PERSONALIDADES_PET.Carinhoso;
    const habs = (pet.habilidades || []).map((h, i) => `${i + 1}. ⚡ *${h}*`).join('\n');
    await sock.sendMessage(from, {
      text: decorarNatal(`⚡ Habilidades · ${pet.nome}`, `🎭 *Personalidade:* *${pet.personalidade}* _(${infoP.bonus})_\n🌟 *Estágio:* ${pet.estagio} │ ⚔️ ATK ${pet.atk} │ 🛡️ DEF ${pet.def}\n\n${habs}`)
    }, { quoted: msg });
    return true;
  }

  // ==================== 3. MISSÕES, EVENTOS & DIÁRIO PET ====================
  if (cmd === 'missoespet') {
    const hoje = new Date().toISOString().slice(0, 10);
    if (pet.ultimaMissao === hoje) {
      await sock.sendMessage(from, { text: decorarNatal('🎯 Missões Pet', '✅ Você já completou a missão diária do seu pet hoje! Volte amanhã.') }, { quoted: msg });
      return true;
    }
    pet.ultimaMissao = hoje;
    const xpG = pet.personalidade === 'Carinhoso' ? 75 : 60;
    const goldG = pet.personalidade === 'Sortudo' ? 350 : 250;
    pet.xp = (pet.xp || 0) + xpG;
    const gdb = loadDB('golds_vida', {});
    if (!gdb[unif]) gdb[unif] = { id: unif, nome: nomeDono, carteira: 500, banco: 250 };
    gdb[unif].carteira += goldG;
    registrarDiarioPet(pet, `Completou missão diária (+${xpG} XP, +${goldG} G)`);
    saveDB('golds_vida', gdb); saveDB('pets_db', pdb);
    await sock.sendMessage(from, { text: decorarNatal(`🎯 Missão Pet Concluída!`, `✦ *${pet.nome}* explorou a cidade com sucesso!\n⭐ *+${xpG} XP*  │  🪙 *+${goldG} Golds*\n› Confira se já pode evoluir com *!evoluirpet*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'eventopet') {
    const eventos = [
      { txt: `${pet.nome} encontrou um baú brilhante escondido no parque!`, xp: 45, g: 280 },
      { txt: `${pet.nome} ajudou outro bichinho perdido e ganhou medalha de honra!`, xp: 55, g: 220 },
      { txt: `${pet.nome} venceu uma corrida improvisada contra os pets da praça!`, xp: 50, g: 310 },
      { txt: `${pet.nome} desenterrou um cristal raro cheio de energia!`, xp: 65, g: 180 }
    ];
    const ev = escolher(eventos);
    pet.xp = (pet.xp || 0) + ev.xp;
    const gdb = loadDB('golds_vida', {});
    if (!gdb[unif]) gdb[unif] = { id: unif, nome: nomeDono, carteira: 500, banco: 250 };
    gdb[unif].carteira += ev.g;
    registrarDiarioPet(pet, ev.txt);
    saveDB('golds_vida', gdb); saveDB('pets_db', pdb);
    await sock.sendMessage(from, { text: decorarNatal('🎲 Evento Especial Pet!', `✨ ${ev.txt}\n⭐ *+${ev.xp} XP*  │  🪙 *+${ev.g} Golds*`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'diariopet') {
    const logs = (pet.diario || []).slice(-10).reverse().map((l, i) => `${i + 1}. ${l}`).join('\n');
    await sock.sendMessage(from, { text: decorarNatal(`📜 Diário de ${pet.nome}`, logs || 'Nenhuma entrada registrada ainda.') }, { quoted: msg });
    return true;
  }

  // ==================== 4. FAMÍLIA, GENÉTICA & FILHOTES (!familiapet, !verfilhote, !treinarfilhote) ====================
  if (cmd === 'familiapet') {
    const parc = pet.parceiroNome || 'Solteiro(a) (!namorarpet @)';
    const fls = (pet.filhotes || []).map((f, i) => `${i + 1}. 🐣 *${f.nome}* (${f.especie} · Nvl ${f.nivel} · ${f.traco})`).join('\n') || 'Nenhum filhote ainda (!acasalarpet @)';
    await sock.sendMessage(from, {
      text: decorarNatal(`🌳 Árvore Genealógica · ${pet.nome}`, `🐾 *Pet:* *${pet.nome}* (${pet.estagio} · ${pet.personalidade})\n💕 *Parceiro(a):* ${parc}\n\n🐣 *Descendentes (${(pet.filhotes || []).length}):*\n${fls}\n› Veja o card do filhote com *!verfilhote*!`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'verfilhote' || cmd === 'treinarfilhote') {
    if (!pet.filhotes.length) {
      // Cria 1º filhote herdando traço se o usuário quiser iniciar sua linhagem!
      if (cmd === 'treinarfilhote') {
        await sock.sendMessage(from, { text: decorarNatal('🐣 Filhote', 'Você ainda não tem um filhote! Use *!acasalarpet @amigo* para ter descendentes com genética herdada!') }, { quoted: msg });
        return true;
      }
      await sock.sendMessage(from, { text: decorarNatal('🐣 Filhote', 'Nenhum filhote registrado ainda! Namore e acasale seu pet com *!namorarpet @* e *!acasalarpet @*!') }, { quoted: msg });
      return true;
    }
    const fl = pet.filhotes[0];
    if (cmd === 'treinarfilhote') {
      fl.xp = (fl.xp || 0) + 40;
      if (fl.xp >= (fl.nivel || 1) * 60) { fl.nivel = (fl.nivel || 1) + 1; fl.xp = 0; fl.poder = (fl.poder || 55) + 18; }
      registrarDiarioPet(pet, `Treinou o filhote ${fl.nome} (Nvl ${fl.nivel})`);
      saveDB('pets_db', pdb);
    }
    const cardF = await gerarCardFilhoteV40({ filhote: fl, pai1: pet.nome, pai2: pet.parceiroNome || 'Linhagem Real' });
    const capF = decorarNatal(cmd === 'treinarfilhote' ? `🏋️ Filhote ${fl.nome} Treinado!` : `🐣 Filhote · ${fl.nome}`, `🌟 Nível *${fl.nivel || 1}* │ XP *${fl.xp || 0}* │ ⚡ Poder *${fl.poder || 55}*\n🧬 Traço herdado: *${fl.traco || 'Energia Pura'}*`);
    await sock.sendMessage(from, cardF ? { image: cardF, caption: capF } : { text: capF }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = {
  handlePetsV40,
  carregarPetPreservado,
  ALL_PETS_V40_COMMANDS
};
