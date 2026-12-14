const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher, barraProgresso } = require('../utils/natal');
const { gerarCardPet } = require('../utils/graphics');
const { gerarCardArenaPetVsV32 } = require('../utils/cardsV32');
const { gerarCardUniversalAuto } = require('../utils/cardsV23');
const petsDbData = require('../data/pets_db.json');

const ALL_PETS_V23_COMMANDS = [
  'menupet', 'inventariopet', 'usaritempet', 'evoluirpet', 'habilidadespet',
  'missoespet', 'resgatarmissaopet', 'diariopet', 'eventopet', 'explorarpet',
  'namorarpet', 'aceitarnamoropet', 'acasalarpet', 'familiapet', 'verfilhote', 'treinarfilhote',
  'bestiariopet', 'conquistaspet', 'torneiopet', 'diagnosticopet', 'tratamentopet',
  'personalidadepet', 'lojaconsumiveispet', 'comprarconsumivelpet'
];

const ESTAGIOS = [
  { nome: 'Filhote',  minLv: 1,  bonus: '+5% XP' },
  { nome: 'Jovem',    minLv: 4,  bonus: '+10 ATK / +8 DEF' },
  { nome: 'Adulto',   minLv: 8,  bonus: '+20 ATK / +16 DEF' },
  { nome: 'Alfa',     minLv: 14, bonus: '+35 ATK / +28 DEF' },
  { nome: 'Lendário', minLv: 22, bonus: '+60 ATK / +50 DEF & Aura Estelar' }
];

const PERSONALIDADES_PET = [
  { nome: 'Corajoso',    efeito: '+15% dano em batalhas e torneios' },
  { nome: 'Carinhoso',   efeito: '+25% vínculo e felicidade ao brincar' },
  { nome: 'Brincalhão',  efeito: '+20% XP em missões e explorações' },
  { nome: 'Sábio',       efeito: 'Aprende habilidades e truques mais rápido' },
  { nome: 'Protetor',    efeito: '+18% defesa e resistência na arena' },
  { nome: 'Aventureiro', efeito: 'Maior chance de itens raros em !explorarpet' }
];

const HABILIDADES_POR_ESTAGIO = [
  'Investida Veloz', 'Olhar Fofo (Reduz ATK inimigo)', 'Escudo de Patinhas',
  'Uivo Inspirador (+20% Crítico)', 'Aura Lendária do Grupo'
];

const CONSUMIVEIS_PET = {
  vitamina:  { nome: 'Vitamina Mágica',     preco: 180, efeito: '+40% Saúde e cura resfriado' },
  petisco:   { nome: 'Petisco Gourmet',     preco: 120, efeito: '+50% Fome e +20% Felicidade' },
  elixir:    { nome: 'Elixir de Energia',   preco: 220, efeito: '100% Energia instantânea' },
  pocaoxp:   { nome: 'Poção XP Pet (+80)',  preco: 350, efeito: '+80 XP direto pro pet!' },
  amuleto:   { nome: 'Amuleto do Amor',     preco: 300, efeito: 'Aumenta vínculo e sorte no !acasalarpet' },
  antidoto:  { nome: 'Antídoto Veterinário',preco: 200, efeito: 'Cura qualquer condição de saúde' }
};

const propostasNamoroPet = new Map(); // alvoJid -> { deJid, deNome, petNome, ts }

function garantirEstruturaPetV23(db, userId, pushName) {
  if (!db[userId]) {
    db[userId] = {
      dono: pushName, nome: `Bolinha de ${pushName.split(' ')[0]}`,
      especie: 'Vira-Lata Caramelo', nivel: 1, xp: 0,
      fome: 85, felicidade: 85, energia: 90, saude: 100,
      roupa: 'Coleira Inicial', humor: 'Alegre', truques: [], bio: 'Melhor companheiro!', fotoPath: null
    };
  }
  const p = db[userId];
  p.dono = pushName || p.dono;
  if (!p.estagio) p.estagio = ESTAGIOS[0].nome;
  if (!p.personalidade) p.personalidade = escolher(PERSONALIDADES_PET).nome;
  if (p.vinculo === undefined) p.vinculo = 50;
  if (!p.condicaoSaude) p.condicaoSaude = 'Saudável ✓';
  if (!Array.isArray(p.inventario)) p.inventario = ['Petisco Gourmet', 'Vitamina Mágica'];
  if (!Array.isArray(p.habilidades)) p.habilidades = [HABILIDADES_POR_ESTAGIO[0]];
  if (!Array.isArray(p.diario)) p.diario = [`[${new Date().toLocaleDateString('pt-BR')}] Registro preservado e migrado para Pets v2.3!`];
  if (!Array.isArray(p.filhotes)) p.filhotes = [];
  if (!Array.isArray(p.bestiario)) p.bestiario = [p.especie];
  if (!Array.isArray(p.conquistas)) p.conquistas = ['Primeiro Companheiro'];
  if (p.parceiroJid === undefined) p.parceiroJid = null;
  if (p.parceiroNome === undefined) p.parceiroNome = null;
  if (p.vitorias === undefined) p.vitorias = 0;
  if (p.torneiosGanhos === undefined) p.torneiosGanhos = 0;
  if (p.atkBonus === undefined) p.atkBonus = 0;
  if (p.defBonus === undefined) p.defBonus = 0;
  if (!p.bestiario.includes(p.especie)) p.bestiario.push(p.especie);
  return p;
}

function logDiarioPet(pet, texto) {
  pet.diario = pet.diario || [];
  pet.diario.push(`[${new Date().toLocaleDateString('pt-BR')}] ${texto}`);
  if (pet.diario.length > 25) pet.diario.shift();
}

function addXpPetV23(pet, qtd) {
  pet.xp = (pet.xp || 0) + qtd;
  let subiu = false;
  while (pet.xp >= (pet.nivel || 1) * 100) {
    pet.xp -= (pet.nivel || 1) * 100;
    pet.nivel = (pet.nivel || 1) + 1;
    subiu = true;
  }
  return subiu;
}

async function handlePetsV23(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_PETS_V23_COMMANDS.includes(cmd)) return false;

  const db = loadDB('pets_db', {});
  const pet = garantirEstruturaPetV23(db, sender, pushName);
  const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
    || msg.message?.extendedTextMessage?.contextInfo?.participant
    || null;
  const textoArg = args.join(' ').trim();

  // ==================== 1. CENTRAL /MENUPET ====================
  if (cmd === 'menupet') {
    const corpo =
      `🐾 Pet Atual: ${pet.nome} (${pet.especie}) · Estágio: ${pet.estagio} · Nv.${pet.nivel}\n` +
      `🧬 Personalidade: ${pet.personalidade} · Vínculo: ${pet.vinculo}% · Saúde: ${pet.condicaoSaude}\n\n` +
      `• Evolução & Skills: !evoluirpet · !habilidadespet · !personalidadepet\n` +
      `• Saúde & Inventário: !diagnosticopet · !tratamentopet · !inventariopet · !lojaconsumiveispet\n` +
      `• Família & Filhotes: !namorarpet @ · !acasalarpet · !familiapet · !verfilhote · !treinarfilhote\n` +
      `• Arena & Torneios: !batalhapet @ · !torneiopet · !treinarpet · !lojapet · !rankingpet\n` +
      `• Aventuras & Coleção: !missoespet · !eventopet · !explorarpet · !diariopet · !bestiariopet · !conquistaspet`;
    const card = gerarCardUniversalAuto({ titulo: 'PETS v2.3 · CENTRAL COMPLETA', corpo, categoria: 'SISTEMA DE PETS v2.3', cor1: '#052e16', cor2: '#0f4c5c', accent: '#4ade80' });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('🐾 Central Pets v2.3', corpo) } : { text: decorarNatal('🐾 Central Pets v2.3', corpo) }, { quoted: msg });
    return true;
  }

  // ==================== 2. EVOLUIR PET & HABILIDADES & PERSONALIDADE ====================
  if (cmd === 'evoluirpet') {
    const idxAtual = ESTAGIOS.findIndex(e => e.nome === pet.estagio);
    const prox = ESTAGIOS[idxAtual + 1];
    if (!prox) {
      await sock.sendMessage(from, { text: decorarNatal('Estágio Máximo! ★', `✦ *${pet.nome}* já alcançou o estágio máximo *Lendário*!`) }, { quoted: msg });
      return true;
    }
    if ((pet.nivel || 1) < prox.minLv) {
      await sock.sendMessage(from, { text: decorarNatal('Evolução Bloqueada', `🧬 Para *${pet.nome}* evoluir de *${pet.estagio}* para *${prox.nome}*, precisa alcançar o *Nível ${prox.minLv}* (atual: Nv.${pet.nivel}).\n› Use *!treinarpet*, *!explorarpet* e *!missoespet*!`) }, { quoted: msg });
      return true;
    }
    pet.estagio = prox.nome;
    pet.atkBonus += 15;
    pet.defBonus += 12;
    const novaHab = HABILIDADES_POR_ESTAGIO[Math.min(HABILIDADES_POR_ESTAGIO.length - 1, idxAtual + 1)];
    if (!pet.habilidades.includes(novaHab)) pet.habilidades.push(novaHab);
    if (!pet.conquistas.includes(`Evolução ${prox.nome}`)) pet.conquistas.push(`Evolução ${prox.nome}`);
    logDiarioPet(pet, `Evoluiu para o estágio ${prox.nome} e aprendeu ${novaHab}!`);
    saveDB('pets_db', db);

    const card = await gerarCardPet(pet);
    await sock.sendMessage(from, {
      image: card,
      caption: decorarNatal(`🧬 EVOLUÇÃO CONCLUÍDA! · ${prox.nome}`, `✨ *${pet.nome}* evoluiu para o estágio *${prox.nome}*!\n⚡ *Bônus:* ${prox.bonus}\n🌟 *Nova Habilidade:* ${novaHab}!`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'habilidadespet' || cmd === 'personalidadepet') {
    const pInfo = PERSONALIDADES_PET.find(x => x.nome === pet.personalidade) || PERSONALIDADES_PET[0];
    const corpo =
      `🐾 Pet: ${pet.nome} (${pet.estagio} · Nv.${pet.nivel})\n` +
      `🧬 Personalidade: ${pInfo.nome}\n` +
      `✨ Efeito: ${pInfo.efeito}\n\n` +
      `⚔️ Habilidades Desbloqueadas (${pet.habilidades.length}):\n` +
      pet.habilidades.map((h, i) => `${i + 1}. ★ ${h}`).join('\n') +
      `\n\n🎯 Truques: ${pet.truques.join(', ') || 'Nenhum ainda'}`;
    const card = gerarCardUniversalAuto({ titulo: `Habilidades de ${pet.nome}`, corpo, categoria: 'PETS v2.3 · EVOLUÇÃO', cor1: '#0f172a', cor2: '#065f46', accent: '#6ee7b7' });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('Habilidades & Personalidade', corpo) } : { text: decorarNatal('Habilidades & Personalidade', corpo) }, { quoted: msg });
    return true;
  }

  // ==================== 3. SAÚDE, DIAGNÓSTICO & TRATAMENTO VETERINÁRIO ====================
  if (cmd === 'diagnosticopet' || cmd === 'tratamentopet') {
    if (cmd === 'tratamentopet') {
      pet.saude = 100;
      pet.condicaoSaude = 'Saudável ✓';
      pet.energia = Math.min(100, pet.energia + 35);
      pet.felicidade = Math.min(100, pet.felicidade + 15);
      pet.vinculo = Math.min(100, pet.vinculo + 5);
      logDiarioPet(pet, 'Passou por tratamento veterinário completo!');
      saveDB('pets_db', db);
      const card = await gerarCardPet(pet);
      await sock.sendMessage(from, { image: card, caption: decorarNatal('🏥 Tratamento Concluído!', `✦ *${pet.nome}* recebeu cuidados veterinários completos e está *100% Saudável*! 💚`) }, { quoted: msg });
      return true;
    }
    const statusMed = pet.saude < 60 ? 'Precisa de cuidados (!tratamentopet)' : 'Saudável ✓';
    const corpo = `🐾 Paciente: ${pet.nome} (${pet.especie})\n💚 Saúde: ${pet.saude}% (${statusMed})\n🍗 Fome: ${pet.fome}% · ⚡ Energia: ${pet.energia}%\n❤️ Felicidade: ${pet.felicidade}% · 🤝 Vínculo: ${pet.vinculo}%\n› Use !tratamentopet para recuperação completa!`;
    const card = gerarCardUniversalAuto({ titulo: 'Clínica Veterinária Pet', corpo, categoria: 'PETS v2.3 · SAÚDE', cor1: '#06282a', cor2: '#0f4c5c', accent: '#38bdf8' });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('Diagnóstico Pet', corpo) } : { text: decorarNatal('Diagnóstico Pet', corpo) }, { quoted: msg });
    return true;
  }

  // ==================== 4. INVENTÁRIO & LOJA DE CONSUMÍVEIS ====================
  if (cmd === 'lojaconsumiveispet') {
    const corpo = Object.entries(CONSUMIVEIS_PET).map(([k, it]) => `• !comprarconsumivelpet ${k} — ${it.nome} (${it.preco} G): ${it.efeito}`).join('\n');
    const card = gerarCardUniversalAuto({ titulo: 'Loja de Consumíveis Pet', corpo, categoria: 'PETS v2.3 · LOJA', cor1: '#172554', cor2: '#065f46', accent: '#fde047' });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('Loja Consumíveis Pet', corpo) } : { text: decorarNatal('Loja Consumíveis Pet', corpo) }, { quoted: msg });
    return true;
  }

  if (cmd === 'comprarconsumivelpet') {
    const key = (args[0] || '').toLowerCase();
    const it = CONSUMIVEIS_PET[key];
    if (!it) {
      await sock.sendMessage(from, { text: decorarNatal('Comprar Consumível', 'Veja os itens em *!lojaconsumiveispet* (ex: *!comprarconsumivelpet pocaoxp*)!') }, { quoted: msg });
      return true;
    }
    const gdb = loadDB('golds_vida', {});
    const uG = gdb[sender];
    const saldo = (uG?.carteira || 0) + (uG?.banco || 0);
    if (!uG || saldo < it.preco) {
      await sock.sendMessage(from, { text: decorarNatal('Golds Insuficientes', `◈ *${it.nome}* custa *${it.preco} G*. Seu saldo atual: *${saldo} G*.`) }, { quoted: msg });
      return true;
    }
    if (uG.carteira >= it.preco) uG.carteira -= it.preco;
    else { const f = it.preco - uG.carteira; uG.carteira = 0; uG.banco -= f; }
    saveDB('golds_vida', gdb);
    const saldoRest = (uG.carteira || 0) + (uG.banco || 0);

    pet.inventario.push(it.nome);
    saveDB('pets_db', db);
    await sock.sendMessage(from, { text: decorarNatal('🎒 Item Comprado!', `✦ *${it.nome}* adicionado ao inventário do pet!\n💰 *Saldo restante atualizado:* *${saldoRest.toLocaleString('pt-BR')} G*\n› Use com *!usaritempet ${key}* ou veja em *!inventariopet*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'inventariopet') {
    const cont = {};
    for (const x of pet.inventario) cont[x] = (cont[x] || 0) + 1;
    const linhas = Object.entries(cont).map(([n, q]) => `• ${n} (x${q})`).join('\n') || 'Mochila vazia! Compre em !lojaconsumiveispet';
    const corpo = `🐾 Mochila de ${pet.nome}:\n${linhas}\n\n› Equipamentos ativos: ${(pet.itensPet || []).join(', ') || 'Nenhum (!lojapet)'}\n› Use um item: !usaritempet <nome>`;
    const card = gerarCardUniversalAuto({ titulo: `Inventário de ${pet.nome}`, corpo, categoria: 'PETS v2.3 · INVENTÁRIO', cor1: '#0f172a', cor2: '#1e1b4b', accent: '#a78bfa' });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('Inventário Pet', corpo) } : { text: decorarNatal('Inventário Pet', corpo) }, { quoted: msg });
    return true;
  }

  if (cmd === 'usaritempet') {
    const busca = textoArg.toLowerCase();
    const idx = pet.inventario.findIndex(x => x.toLowerCase().includes(busca || 'a'));
    if (idx < 0) {
      await sock.sendMessage(from, { text: decorarNatal('Usar Item Pet', '◈ Você não tem esse item no *!inventariopet*! Compre em *!lojaconsumiveispet*.') }, { quoted: msg });
      return true;
    }
    const item = pet.inventario.splice(idx, 1)[0];
    if (/vitamina|ant[ií]doto/i.test(item)) { pet.saude = 100; pet.condicaoSaude = 'Saudável ✓'; }
    else if (/elixir/i.test(item)) { pet.energia = 100; }
    else if (/xp/i.test(item)) { addXpPetV23(pet, 80); }
    else if (/amuleto/i.test(item)) { pet.vinculo = Math.min(100, pet.vinculo + 15); }
    else { pet.fome = Math.min(100, pet.fome + 50); pet.felicidade = Math.min(100, pet.felicidade + 20); }
    logDiarioPet(pet, `Usou ${item}!`);
    saveDB('pets_db', db);
    await sock.sendMessage(from, { text: decorarNatal('✨ Item Utilizado!', `🐾 *${pet.nome}* usou *${item}*! Status atualizado (Nv.${pet.nivel} · Saúde ${pet.saude}% · Energia ${pet.energia}%).`) }, { quoted: msg });
    return true;
  }

  // ==================== 5. FAMÍLIA, GENÉTICA & FILHOTES (!namorarpet, !acasalarpet, !familiapet, !verfilhote, !treinarfilhote) ====================
  if (cmd === 'namorarpet') {
    if (!mentioned || mentioned === sender) {
      await sock.sendMessage(from, { text: decorarNatal('❤️ Namoro Pet', 'Marque o dono do outro pet! Ex: *!namorarpet @membro*') }, { quoted: msg });
      return true;
    }
    propostasNamoroPet.set(mentioned, { deJid: sender, deNome: pushName, petNome: pet.nome, ts: Date.now() });
    await sock.sendMessage(from, {
      text: decorarNatal('💕 Proposta de Namoro Pet!', `🐾 *${pet.nome}* (${pushName}) pediu o pet de @${mentioned.split('@')[0]} em namoro!\n› Para aceitar, @${mentioned.split('@')[0]} deve digitar *!aceitarnamoropet*!`),
      mentions: [mentioned, sender]
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'aceitarnamoropet') {
    const prop = propostasNamoroPet.get(sender);
    if (!prop) {
      await sock.sendMessage(from, { text: decorarNatal('Namoro Pet', '◈ Nenhuma proposta pendente para o seu pet agora!') }, { quoted: msg });
      return true;
    }
    propostasNamoroPet.delete(sender);
    const petPar = garantirEstruturaPetV23(db, prop.deJid, prop.deNome);
    pet.parceiroJid = prop.deJid; pet.parceiroNome = petPar.nome;
    petPar.parceiroJid = sender; petPar.parceiroNome = pet.nome;
    logDiarioPet(pet, `Começou a namorar ${petPar.nome}!`);
    logDiarioPet(petPar, `Começou a namorar ${pet.nome}!`);
    saveDB('pets_db', db);
    await sock.sendMessage(from, {
      text: decorarNatal('💖 Casal Pet Oficializado!', `🐾 *${pet.nome}* e *${petPar.nome}* agora são um casal oficial!\n› Agora vocês já podem ter filhotes com herança genética usando *!acasalarpet*!`),
      mentions: [sender, prop.deJid]
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'acasalarpet') {
    if (!pet.parceiroJid || !db[pet.parceiroJid]) {
      await sock.sendMessage(from, { text: decorarNatal('Reprodução Pet', '◈ Seu pet precisa de um parceiro primeiro! Use *!namorarpet @membro*!') }, { quoted: msg });
      return true;
    }
    const par = garantirEstruturaPetV23(db, pet.parceiroJid, 'Parceiro');
    const nomeFilho = textoArg || `${pet.nome.slice(0, 4)}${par.nome.slice(-4)} Jr.`;
    const especieHerdada = Math.random() < 0.5 ? pet.especie : par.especie;
    const persHerdada = Math.random() < 0.5 ? pet.personalidade : par.personalidade;
    const filhote = {
      nome: nomeFilho.slice(0, 22),
      especie: especieHerdada,
      personalidade: persHerdada,
      nivel: 1, xp: 0,
      pais: `${pet.nome} & ${par.nome}`,
      nascidoEm: new Date().toLocaleDateString('pt-BR')
    };
    pet.filhotes.push(filhote);
    par.filhotes.push(filhote);
    if (!pet.conquistas.includes('Pais Orgulhosos')) pet.conquistas.push('Pais Orgulhosos');
    logDiarioPet(pet, `Nasceu o filhote ${filhote.nome} (${filhote.especie}, ${filhote.personalidade})!`);
    saveDB('pets_db', db);

    const corpo = `🍼 Nasceu um novo filhote!\n• Nome: ${filhote.nome}\n• Espécie Herdada: ${filhote.especie}\n• Personalidade Herdada: ${filhote.personalidade}\n• Pais: ${filhote.pais}\n› Acompanhe com !verfilhote e treine com !treinarfilhote!`;
    const card = gerarCardUniversalAuto({ titulo: `🍼 Nasceu ${filhote.nome}!`, corpo, categoria: 'PETS v2.3 · GENÉTICA', cor1: '#3b0764', cor2: '#831843', accent: '#f472b6' });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('🍼 Novo Filhote na Família!', corpo) } : { text: decorarNatal('🍼 Novo Filhote!', corpo) }, { quoted: msg });
    return true;
  }

  if (cmd === 'familiapet' || cmd === 'verfilhote') {
    const filhosTxt = pet.filhotes.length
      ? pet.filhotes.map((f, i) => `${i + 1}. 🐾 ${f.nome} (${f.especie} · ${f.personalidade} · Nv.${f.nivel})`).join('\n')
      : 'Nenhum filhote ainda (!namorarpet @ + !acasalarpet)';
    const corpo = `🐾 Pet: ${pet.nome} (${pet.estagio} · ${pet.personalidade})\n❤️ Parceiro(a): ${pet.parceiroNome || 'Solteiro(a)'}\n🍼 Filhotes (${pet.filhotes.length}):\n${filhosTxt}`;
    const card = gerarCardUniversalAuto({ titulo: `Árvore Genealógica · ${pet.nome}`, corpo, categoria: 'PETS v2.3 · FAMÍLIA', cor1: '#1e1b4b', cor2: '#4c0519', accent: '#f9a8d4' });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('Família Pet', corpo) } : { text: decorarNatal('Família Pet', corpo) }, { quoted: msg });
    return true;
  }

  if (cmd === 'treinarfilhote') {
    if (!pet.filhotes.length) {
      await sock.sendMessage(from, { text: decorarNatal('Treinar Filhote', '◈ Você ainda não tem filhotes! Use *!namorarpet @* e *!acasalarpet*.') }, { quoted: msg });
      return true;
    }
    const f = pet.filhotes[pet.filhotes.length - 1];
    f.xp = (f.xp || 0) + 45;
    if (f.xp >= f.nivel * 80) { f.xp = 0; f.nivel += 1; }
    saveDB('pets_db', db);
    await sock.sendMessage(from, { text: decorarNatal('💪 Filhote Treinado!', `🐾 *${f.nome}* treinou direitinho! Agora está no *Nível ${f.nivel}* (XP: ${f.xp}/${f.nivel * 80})!`) }, { quoted: msg });
    return true;
  }

  // ==================== 6. MISSÕES, DIÁRIO, EVENTOS, EXPLORAÇÃO, BESTIÁRIO & TORNEIO ====================
  if (cmd === 'missoespet' || cmd === 'resgatarmissaopet') {
    const hoje = new Date().toLocaleDateString('pt-BR');
    if (cmd === 'resgatarmissaopet') {
      if (pet.ultimaMissaoDia === hoje) {
        await sock.sendMessage(from, { text: decorarNatal('Missões Pet', '◈ Você já resgatou as missões diárias do seu pet hoje!') }, { quoted: msg });
        return true;
      }
      pet.ultimaMissaoDia = hoje;
      addXpPetV23(pet, 75);
      pet.vinculo = Math.min(100, pet.vinculo + 8);
      pet.inventario.push('Petisco Gourmet');
      logDiarioPet(pet, 'Completou as missões diárias (+75 XP e Petisco Gourmet)!');
      saveDB('pets_db', db);
      const gdb = loadDB('golds_vida', {});
      if (gdb[sender]) { gdb[sender].carteira = (gdb[sender].carteira || 0) + 400; saveDB('golds_vida', gdb); }
      await sock.sendMessage(from, { text: decorarNatal('🎯 Missões Pet Concluídas!', `★ *${pet.nome}* ganhou *+75 XP*, *+8% Vínculo*, *1 Petisco Gourmet* e *+400 Golds*!`) }, { quoted: msg });
      return true;
    }
    const corpo = `1. Alimente seu pet (!petcomer)\n2. Treine na arena (!treinarpet)\n3. Explore Paris (!explorarpet)\n\n★ Recompensa: +75 XP + 400 Golds + Petisco Gourmet\n› Status hoje: ${pet.ultimaMissaoDia === hoje ? 'Concluída ✓' : 'Disponível! Use !resgatarmissaopet'}`;
    const card = gerarCardUniversalAuto({ titulo: 'Missões Diárias Pet', corpo, categoria: 'PETS v2.3 · MISSÕES', cor1: '#0f172a', cor2: '#065f46', accent: '#facc15' });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('Missões Pet', corpo) } : { text: decorarNatal('Missões Pet', corpo) }, { quoted: msg });
    return true;
  }

  if (cmd === 'diariopet') {
    const corpo = (pet.diario || []).slice(-10).reverse().join('\n') || 'Nenhuma entrada ainda.';
    const card = gerarCardUniversalAuto({ titulo: `Diário de ${pet.nome}`, corpo, categoria: 'PETS v2.3 · HISTÓRICO', cor1: '#0f172a', cor2: '#312e81', accent: '#c084fc' });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal(`Diário de ${pet.nome}`, corpo) } : { text: decorarNatal('Diário Pet', corpo) }, { quoted: msg });
    return true;
  }

  if (cmd === 'eventopet' || cmd === 'explorarpet') {
    const eventos = [
      { tit: 'Tesouro no Jardim de Luxemburgo!', res: 'achou +320 Golds e 1 Poção XP Pet escondidos atrás de uma estátua!', golds: 320, xp: 45, item: 'Poção XP Pet (+80)' },
      { tit: 'Encontro com um Pet Selvagem!', res: 'fez amizade com uma raposa rara e descobriu uma nova espécie pro Bestiário!', golds: 150, xp: 60, esp: escolher(petsDbData.especies).nome },
      { tit: 'Show no Barco Liberty!', res: 'subiu no palco dançando com o Luka e ganhou +25% Felicidade e +50 XP!', golds: 200, xp: 50, feliz: 25 }
    ];
    const ev = escolher(eventos);
    addXpPetV23(pet, ev.xp);
    if (ev.item) pet.inventario.push(ev.item);
    if (ev.esp && !pet.bestiario.includes(ev.esp)) pet.bestiario.push(ev.esp);
    if (ev.feliz) pet.felicidade = Math.min(100, pet.felicidade + ev.feliz);
    logDiarioPet(pet, `${ev.tit} (${ev.res})`);
    saveDB('pets_db', db);
    const gdb = loadDB('golds_vida', {});
    if (gdb[sender] && ev.golds) { gdb[sender].carteira = (gdb[sender].carteira || 0) + ev.golds; saveDB('golds_vida', gdb); }

    const corpo = `🐾 ${pet.nome} ${ev.res}\n★ Ganhos: +${ev.xp} XP · +${ev.golds || 0} Golds${ev.item ? ` · Item: ${ev.item}` : ''}${ev.esp ? ` · Bestiário: ${ev.esp}` : ''}`;
    const card = gerarCardUniversalAuto({ titulo: ev.tit, corpo, categoria: 'PETS v2.3 · EXPLORAÇÃO', cor1: '#052e16', cor2: '#1e3a8a', accent: '#48f5c7' });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal(ev.tit, corpo) } : { text: decorarNatal(ev.tit, corpo) }, { quoted: msg });
    return true;
  }

  if (cmd === 'bestiariopet' || cmd === 'conquistaspet') {
    const totalEsp = petsDbData.especies.length;
    const corpo = cmd === 'bestiariopet'
      ? `📖 Espécies Descobertas: ${pet.bestiario.length}/${totalEsp}\n${pet.bestiario.map((e, i) => `${i + 1}. ✓ ${e}`).join('\n')}\n› Descubra novas espécies com !explorarpet e !adotar!`
      : `🏆 Conquistas de ${pet.nome} (${pet.conquistas.length}):\n${pet.conquistas.map(c => `★ ${c}`).join('\n')}\n\nVitórias Arena: ${pet.vitorias} · Torneios: ${pet.torneiosGanhos}`;
    const card = gerarCardUniversalAuto({ titulo: cmd === 'bestiariopet' ? 'Bestiário Pet · Enciclopédia' : `Conquistas de ${pet.nome}`, corpo, categoria: 'PETS v2.3 · COLEÇÃO', cor1: '#1a1204', cor2: '#312e81', accent: '#facc15' });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('Coleção Pet', corpo) } : { text: decorarNatal('Coleção Pet', corpo) }, { quoted: msg });
    return true;
  }

  if (cmd === 'torneiopet') {
    const poder = (pet.nivel || 1) * 18 + (pet.atkBonus || 0) + (pet.defBonus || 0) + (pet.habilidades?.length || 1) * 15;
    const rival = Math.floor(Math.random() * 140) + 80;
    const venceu = poder + Math.floor(Math.random() * 60) >= rival;
    if (venceu) {
      pet.torneiosGanhos = (pet.torneiosGanhos || 0) + 1;
      pet.vitorias = (pet.vitorias || 0) + 1;
      addXpPetV23(pet, 95);
      if (!pet.conquistas.includes('Campeão de Torneio')) pet.conquistas.push('Campeão de Torneio');
      logDiarioPet(pet, 'Venceu o Torneio Oficial da Arena Pet!');
      const gdb = loadDB('golds_vida', {});
      if (gdb[sender]) { gdb[sender].carteira = (gdb[sender].carteira || 0) + 750; saveDB('golds_vida', gdb); }
    } else {
      addXpPetV23(pet, 30);
    }
    saveDB('pets_db', db);
    const corpo = venceu
      ? `🏆 CAMPEÃO DO TORNEIO!! ${pet.nome} (${pet.estagio}) derrotou todos os rivais com ${pet.habilidades[pet.habilidades.length - 1]}!\n🎁 Prêmio: +750 Golds · +95 XP · Troféus: ${pet.torneiosGanhos}`
      : `⚔️ ${pet.nome} chegou até a final mas foi superado por pouco! Ganhou +30 XP de experiência — evolua com !evoluirpet e tente de novo!`;
    const card = gerarCardUniversalAuto({ titulo: venceu ? '🏆 CAMPEÃO DO TORNEIO PET!' : '⚔️ TORNEIO DA ARENA PET', corpo, categoria: 'PETS v2.3 · CAMPEONATO', cor1: venceu ? '#422006' : '#1e1b4b', cor2: '#0f172a', accent: '#facc15' });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('Torneio Pet', corpo) } : { text: decorarNatal('Torneio Pet', corpo) }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = { handlePetsV23, ALL_PETS_V23_COMMANDS, garantirEstruturaPetV23 };
