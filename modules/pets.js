const fs = require('fs');
const path = require('path');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const dbData = require('../data/pets_db.json');
const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher, barraProgresso } = require('../utils/natal');
const { gerarCardPet } = require('../utils/graphics');
const { gerarCardRankingUniversal, gerarCardBatalhaPet } = require('../utils/cardsV22');
const { enviarGifOuImagem } = require('../utils/gifHelper');

const PET_DIR = path.join(__dirname, '..', 'assets', 'pets');
if (!fs.existsSync(PET_DIR)) fs.mkdirSync(PET_DIR, { recursive: true });
const GIF_PET = path.join(__dirname, '..', 'assets', 'gifs', 'pet_feliz.gif');

const espMap = new Map(dbData.especies.map(x => [x.cmd, x]));
const comMap = new Map(dbData.comidas.map(x => [x.cmd, x]));
const brinMap = new Map(dbData.brinquedos.map(x => [x.cmd, x]));
const roupMap = new Map(dbData.roupas.map(x => [x.cmd, x]));
const pasMap = new Map(dbData.passeios.map(x => [x.cmd, x]));
const acaoMap = new Map(dbData.acoes.map(x => [x.cmd, x]));

const ALL_PETS_COMMANDS = [
  ...espMap.keys(), ...comMap.keys(), ...brinMap.keys(),
  ...roupMap.keys(), ...pasMap.keys(), ...acaoMap.keys(),
  // Foco Menu Pet v22: Ranking Pet Card, Batalha de Pets, Treino & Loja Pet!
  'rankpet', 'rankingpet', 'toppets',
  'batalhapet', 'petbatalha', 'duelopet', 'petlutar',
  'treinarpet', 'lojapet', 'comprarpetitem', 'equiparpet'
];

function getPet(db, userId, pushName) {
  if (!db[userId]) {
    db[userId] = {
      dono: pushName,
      nome: `Bolinha (${String(pushName || 'Pet').trim().slice(0, 14)})`,
      especie: 'Vira-Lata Caramelo',
      nivel: 1,
      xp: 0,
      fome: 80,
      felicidade: 85,
      energia: 90,
      saude: 100,
      roupa: 'Coleira Estelar',
      humor: 'Alegre',
      truques: [],
      bio: 'Melhor companheiro de aventuras!',
      fotoPath: null
    };
  }
  db[userId].dono = pushName;
  return db[userId];
}

function ganharXpPet(pet, qtd = 15) {
  pet.xp += qtd;
  if (pet.xp >= pet.nivel * 100) {
    pet.xp = 0;
    pet.nivel += 1;
    return true;
  }
  return false;
}

function atualizarHumor(pet) {
  const media = (pet.fome + pet.felicidade + pet.energia + pet.saude) / 4;
  pet.humor = media >= 80 ? 'Radiante 🎄' : media >= 55 ? 'Feliz 😊' : media >= 30 ? 'Carente 🥺' : 'Cansado 😴';
}

async function baixarImagemMensagem(msg) {
  const quoted = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage;
  const imgMsg = msg.message?.imageMessage || quoted?.imageMessage;
  if (!imgMsg) return null;
  const stream = await downloadContentFromMessage(imgMsg, 'image');
  let buffer = Buffer.from([]);
  for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);
  return buffer;
}

async function handlePets(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_PETS_COMMANDS.includes(cmd)) return false;

  const db = loadDB('pets_db', {});
  const pet = getPet(db, sender, pushName);
  if (pet.vitorias === undefined) pet.vitorias = 0;
  if (pet.derrotas === undefined) pet.derrotas = 0;
  if (pet.atkBonus === undefined) pet.atkBonus = 0;
  if (pet.defBonus === undefined) pet.defBonus = 0;
  if (!Array.isArray(pet.itensPet)) pet.itensPet = [];

  // ==================== LOJA PET (INTEGRADA AOS GOLDS!) ====================
  const LOJA_PET_ITENS = {
    coleira:  { nome: 'Coleira Turquesa (+12 ATK)', preco: 450, atk: 12, def: 2 },
    armadura: { nome: 'Armadura Estelar (+12 DEF)', preco: 500, atk: 2, def: 12 },
    capa:     { nome: 'Capa de Herói (+18 ATK / +8 DEF)', preco: 1200, atk: 18, def: 8 },
    coroa:    { nome: 'Coroa Lendária (+25 ATK / +15 DEF)', preco: 2800, atk: 25, def: 15 },
    racao:    { nome: 'Ração Suprema (+100% Fome & +60 XP)', preco: 300, xp: 60, fome: 100 }
  };

  if (cmd === 'lojapet') {
    const lista = Object.entries(LOJA_PET_ITENS).map(([k, it]) => `🐾 *!comprarpetitem ${k}* — *${it.nome}* (${it.preco} G)`).join('\n');
    await sock.sendMessage(from, {
      text: decorarNatal('Loja Pet · Arena & Equipamentos', `${lista}\n\n› Seu pet atual: *${pet.nome}* (Nv.${pet.nivel} │ ATK +${pet.atkBonus} │ DEF +${pet.defBonus})\n› Desafie alguém com *!batalhapet @membro*!`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'comprarpetitem' || cmd === 'equiparpet') {
    const chave = (args[0] || '').toLowerCase();
    const it = LOJA_PET_ITENS[chave];
    if (!it) {
      await sock.sendMessage(from, { text: decorarNatal('Loja Pet', 'Escolha um item! Veja as opções em *!lojapet* (ex: *!comprarpetitem coleira*).') }, { quoted: msg });
      return true;
    }
    const gdb = loadDB('golds_vida', {});
    const uG = gdb[sender];
    const saldo = (uG?.carteira || 0) + (uG?.banco || 0);
    if (!uG || saldo < it.preco) {
      await sock.sendMessage(from, { text: decorarNatal('Golds Insuficientes', `◈ *${it.nome}* custa *${it.preco} G*. Seu saldo: *${saldo} G*.\n› Trabalhe com *!trabalhar* ou pegue *!diario*!`) }, { quoted: msg });
      return true;
    }
    if (uG.carteira >= it.preco) uG.carteira -= it.preco;
    else { const f = it.preco - uG.carteira; uG.carteira = 0; uG.banco -= f; }
    saveDB('golds_vida', gdb);

    if (it.atk) pet.atkBonus += it.atk;
    if (it.def) pet.defBonus += it.def;
    if (it.fome) pet.fome = 100;
    if (it.xp) ganharXpPet(pet, it.xp);
    if (!pet.itensPet.includes(it.nome)) pet.itensPet.push(it.nome);
    pet.felicidade = Math.min(100, pet.felicidade + 15);
    atualizarHumor(pet);
    saveDB('pets_db', db);

    const card = await gerarCardPet(pet);
    await sock.sendMessage(from, {
      image: card,
      caption: decorarNatal('🐾 Equipamento Pet Adquirido!', `✦ *${pet.nome}* recebeu *${it.nome}* por *${it.preco} G*!\n⚔️ *ATK Bônus:* +${pet.atkBonus} │ 🛡️ *DEF Bônus:* +${pet.defBonus} │ ⭐ *Nv.* ${pet.nivel}`)
    }, { quoted: msg });
    return true;
  }

  // ==================== TREINAR PET (SOBE NÍVEL E FORÇA PARA BATALHAS!) ====================
  if (cmd === 'treinarpet') {
    if (pet.energia < 20) {
      await sock.sendMessage(from, { text: decorarNatal('Pet Cansado', `😴 *${pet.nome}* está sem energia (${pet.energia}%)! Use *!petdormir* antes de treinar!`) }, { quoted: msg });
      return true;
    }
    pet.energia = Math.max(0, pet.energia - 20);
    pet.fome = Math.max(10, pet.fome - 10);
    pet.atkBonus += 3;
    pet.defBonus += 2;
    const up = ganharXpPet(pet, 40);
    atualizarHumor(pet);
    saveDB('pets_db', db);
    const card = await gerarCardPet(pet);
    await sock.sendMessage(from, {
      image: card,
      caption: decorarNatal(
        `💪 Treino Concluído · ${pet.nome}`,
        `✦ *${pet.nome}* treinou duro na Arena!\n⚔️ *+3 ATK* · 🛡️ *+2 DEF* · ✨ *+40 XP*${up ? `\n🌟 *LEVEL UP! Subiu para o Nível ${pet.nivel}!*` : ''}\n› Desafie um amigo com *!batalhapet @membro*!`
      )
    }, { quoted: msg });
    return true;
  }

  // ==================== BATALHA DE PETS (!batalhapet @membro) ====================
  if (['batalhapet', 'petbatalha', 'duelopet', 'petlutar'].includes(cmd)) {
    const alvoJid = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
      || msg.message?.extendedTextMessage?.contextInfo?.participant
      || null;
    if (!alvoJid || alvoJid === sender) {
      await sock.sendMessage(from, {
        text: decorarNatal('⚔️ Arena de Batalha Pet', 'Marque o dono do pet adversário para batalhar!\n› Exemplo: *!batalhapet @membro*\n› Fortaleça seu pet com *!treinarpet* e *!lojapet*!')
      }, { quoted: msg });
      return true;
    }

    const alvoNome = `@${alvoJid.split('@')[0]}`;
    const pet2 = getPet(db, alvoJid, alvoNome);
    if (pet2.vitorias === undefined) pet2.vitorias = 0;
    if (pet2.derrotas === undefined) pet2.derrotas = 0;
    if (pet2.atkBonus === undefined) pet2.atkBonus = 0;
    if (pet2.defBonus === undefined) pet2.defBonus = 0;

    const calcForca = (p) => {
      const atk = 22 + (p.nivel || 1) * 9 + (p.atkBonus || 0) + (p.truques?.length || 0) * 4 + Math.floor((p.felicidade || 50) / 10);
      const def = 12 + (p.nivel || 1) * 5 + (p.defBonus || 0) + Math.floor((p.saude || 80) / 12);
      const hpMax = 120 + (p.nivel || 1) * 25 + Math.floor((p.energia || 70) / 2);
      return { atk, def, hpMax };
    };

    const s1 = calcForca(pet);
    const s2 = calcForca(pet2);
    let hp1 = s1.hpMax, hp2 = s2.hpMax;
    const golpes = ['Investida Relâmpago', 'Golpe de Patinha Crítico', 'Mordida Turbo', 'Salto Acrobático', 'Giro Furacão', 'Charme Atordoante'];
    const log = [];

    for (let r = 1; r <= 4 && hp1 > 0 && hp2 > 0; r++) {
      const crit1 = Math.random() < 0.25 ? 1.45 : 1;
      const d1 = Math.max(12, Math.round((s1.atk * (0.85 + Math.random() * 0.35) - s2.def * 0.35) * crit1));
      hp2 = Math.max(0, hp2 - d1);
      log.push(`⚡ *R${r}:* ${pet.nome} usou *${escolher(golpes)}* (-${d1} HP${crit1 > 1 ? ' CRÍTICO!' : ''})`);
      if (hp2 <= 0) break;

      const crit2 = Math.random() < 0.25 ? 1.45 : 1;
      const d2 = Math.max(12, Math.round((s2.atk * (0.85 + Math.random() * 0.35) - s1.def * 0.35) * crit2));
      hp1 = Math.max(0, hp1 - d2);
      log.push(`🔥 *R${r}:* ${pet2.nome} revidou com *${escolher(golpes)}* (-${d2} HP${crit2 > 1 ? ' CRÍTICO!' : ''})`);
    }

    const hp1Pct = Math.max(0, Math.round((hp1 / s1.hpMax) * 100));
    const hp2Pct = Math.max(0, Math.round((hp2 / s2.hpMax) * 100));
    const p1Venceu = hp1Pct >= hp2Pct;
    const vencedor = p1Venceu ? pet : pet2;
    const perdedor = p1Venceu ? pet2 : pet;
    const vencedorJid = p1Venceu ? sender : alvoJid;
    const premioGolds = 250 + Math.min(400, (vencedor.nivel || 1) * 35);

    vencedor.vitorias += 1;
    perdedor.derrotas += 1;
    const upV = ganharXpPet(vencedor, 45);
    ganharXpPet(perdedor, 18);
    pet.energia = Math.max(10, pet.energia - 15);
    pet2.energia = Math.max(10, pet2.energia - 15);
    saveDB('pets_db', db);

    // Credita Golds ao dono do pet vencedor!
    const gdb = loadDB('golds_vida', {});
    if (gdb[vencedorJid]) {
      gdb[vencedorJid].carteira = (gdb[vencedorJid].carteira || 0) + premioGolds;
      saveDB('golds_vida', gdb);
    }

    const premioTxt = `+${premioGolds} Golds · +45 XP · Vitórias: ${vencedor.vitorias}`;
    const card = await gerarCardBatalhaPet({
      pet1: pet, pet2, hp1Pct, hp2Pct,
      vencedorNome: `${vencedor.nome} (${vencedor.dono})`,
      resumoRodada: log[log.length - 1] || '',
      premioTxt
    });

    const cap = decorarNatal(
      '⚔️ RESULTADO DA BATALHA PET!',
      `🐾 *${pet.nome}* (Nv.${pet.nivel}) 🆚 *${pet2.nome}* (Nv.${pet2.nivel})\n\n` +
      `${log.join('\n')}\n\n` +
      `🏆 *VENCEDOR:* *${vencedor.nome}* (@${vencedorJid.split('@')[0]})!\n` +
      `🎁 *Recompensa:* *+${premioGolds} Golds* · *+45 XP*${upV ? ` · 🌟 *SUBIU PARA NV.${vencedor.nivel}!*` : ''}\n` +
      `› Veja o placar geral em *!rankpet*!`
    );
    await sock.sendMessage(from, card ? { image: card, caption: cap, mentions: [sender, alvoJid] } : { text: cap, mentions: [sender, alvoJid] }, { quoted: msg });
    return true;
  }

  // ==================== RANKING PET COM CARD GRÁFICO (!rankpet / !rankingpet / !toppets) ====================
  if (['rankpet', 'rankingpet', 'toppets', 'petranking', 'petcampeao'].includes(cmd)) {
    const entries = Object.entries(db)
      .sort((a, b) => (b[1].nivel || 1) - (a[1].nivel || 1) || (b[1].vitorias || 0) - (a[1].vitorias || 0) || (b[1].felicidade || 0) - (a[1].felicidade || 0))
      .slice(0, 10);
    const mentions = entries.map(([id]) => id);
    const txt = entries.map(([id, p], i) => `${i + 1}º 🐾 *${p.nome}* (${p.especie}) — Nv.${p.nivel || 1} · 🏆 ${p.vitorias || 0}V │ @${id.split('@')[0]}`).join('\n') || 'Nenhum pet adotado ainda!';
    const card = entries.length ? await gerarCardRankingUniversal({
      titulo: 'TOP 10 RANKING DE PETS',
      subtitulo: 'CLASSIFICAÇÃO POR NÍVEL, VITÓRIAS NA ARENA E FELICIDADE',
      cor1: '#052e16', cor2: '#0f172a', accent: '#4ade80',
      itens: entries.map(([, p]) => ({ nome: `${p.nome} (${p.especie.split(' ')[0]})`, valorNum: (p.nivel || 1) * 100 + (p.vitorias || 0) * 40, rotulo: `Nv.${p.nivel || 1} · ${p.vitorias || 0}V` }))
    }) : null;
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('Ranking de Pets · Top 10', txt), mentions } : { text: decorarNatal('Ranking de Pets', txt), mentions }, { quoted: msg });
    return true;
  }

  // ESCOLHER / TROCAR FOTO DO PET!
  if (cmd === 'petfoto') {
    const imgBuf = await baixarImagemMensagem(msg);
    if (!imgBuf) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          '📸 COMO ESCOLHER A FOTO DO SEU PET',
          'Envie uma foto ou *responda* qualquer imagem no WhatsApp digitando:\n*!petfoto*\n\nAssim que enviar, a foto escolhida vai aparecer automaticamente no Card Gráfico do seu pet (*!meupet*)!'
        )
      }, { quoted: msg });
      return true;
    }
    const safeId = sender.replace(/[^a-zA-Z0-9]/g, '_');
    const dest = path.join(PET_DIR, `${safeId}.jpg`);
    fs.writeFileSync(dest, imgBuf);
    pet.fotoPath = dest;
    atualizarHumor(pet);
    saveDB('pets_db', db);
    const card = await gerarCardPet(pet);
    await sock.sendMessage(from, {
      image: card,
      caption: decorarNatal('📸 FOTO DO PET ATUALIZADA!', `✨ A nova foto de *${pet.nome}* foi salva com sucesso e já está brilhando no cartão natalino!`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'petremoverfoto') {
    pet.fotoPath = null;
    saveDB('pets_db', db);
    const card = await gerarCardPet(pet);
    await sock.sendMessage(from, { image: card, caption: decorarNatal('🐾 FOTO RESTAURADA', `Ilustração natalina padrão restaurada para *${pet.nome}*!`) }, { quoted: msg });
    return true;
  }

  // 1. ADOCAO DE ESPECIES
  if (espMap.has(cmd)) {
    const e = espMap.get(cmd);
    pet.especie = e.nome;
    if (args.length) pet.nome = args.join(' ').slice(0, 22);
    pet.fome = 90; pet.felicidade = 95; pet.energia = 95; pet.saude = 100;
    atualizarHumor(pet);
    saveDB('pets_db', db);
    const card = await gerarCardPet(pet);
    await sock.sendMessage(from, {
      image: card,
      caption: decorarNatal(
        `🐾 NOVO PET ADOTADO!`,
        `🎉 Parabéns, *${pushName}*! Você adotou um(a) *${e.nome}* chamado(a) *${pet.nome}*!\n\n📸 _Dica: Envie ou responda uma imagem com *!petfoto* para personalizar a foto do seu pet!_`
      )
    }, { quoted: msg });
    return true;
  }

  // 2. COMIDAS
  if (comMap.has(cmd)) {
    const c = comMap.get(cmd);
    pet.fome = Math.min(100, pet.fome + c.fome);
    pet.felicidade = Math.min(100, pet.felicidade + c.feliz);
    const up = ganharXpPet(pet, 18);
    atualizarHumor(pet);
    saveDB('pets_db', db);
    await enviarGifOuImagem(sock, from, msg, GIF_PET, decorarNatal(
      `🍖 HORA DO LANCHINHO: ${c.nome}`,
      `🐾 *${pet.nome}* devorou *${c.nome}* abanando o rabinho feliz!\n` +
      `🍗 Saciedade: ${pet.fome}% | ❤️ Felicidade: ${pet.felicidade}%` +
      (up ? `\n\n🌟 *LEVEL UP!* ${pet.nome} subiu para o Nível ${pet.nivel}!` : '')
    ));
    return true;
  }

  // 3. BRINQUEDOS
  if (brinMap.has(cmd)) {
    const b = brinMap.get(cmd);
    pet.felicidade = Math.min(100, pet.felicidade + 18);
    pet.energia = Math.max(10, pet.energia - 10);
    const up = ganharXpPet(pet, 20);
    atualizarHumor(pet);
    saveDB('pets_db', db);
    await enviarGifOuImagem(sock, from, msg, GIF_PET, decorarNatal(
      `🎾 BRINCADEIRA: ${b.nome}`,
      `🎄 *${pet.nome}* se divertiu demais em *${b.nome}*!\n❤️ Felicidade: ${pet.felicidade}% | ⚡ Energia: ${pet.energia}%` +
      (up ? `\n🌟 *${pet.nome} evoluiu para o Nível ${pet.nivel}!*` : '')
    ));
    return true;
  }

  // 4. ROUPAS
  if (roupMap.has(cmd)) {
    const r = roupMap.get(cmd);
    pet.roupa = r.nome;
    pet.felicidade = Math.min(100, pet.felicidade + 12);
    atualizarHumor(pet);
    saveDB('pets_db', db);
    const card = await gerarCardPet(pet);
    await sock.sendMessage(from, {
      image: card,
      caption: decorarNatal(`👗 VISUAL ATUALIZADO!`, `✨ *${pet.nome}* vestiu *${r.nome}* e está arrasando neste Natal!`)
    }, { quoted: msg });
    return true;
  }

  // 5. PASSEIOS
  if (pasMap.has(cmd)) {
    const p = pasMap.get(cmd);
    pet.felicidade = Math.min(100, pet.felicidade + 20);
    pet.energia = Math.max(10, pet.energia - 15);
    ganharXpPet(pet, 25);
    atualizarHumor(pet);
    saveDB('pets_db', db);
    await sock.sendMessage(from, {
      text: decorarNatal(`🗺️ PASSEIO: ${p.nome}`, `🐾 Você levou *${pet.nome}* (${pet.especie}) para *${p.nome}*!\n✨ Foi uma aventura inesquecível! Felicidade: ${pet.felicidade}% | Nível: ${pet.nivel}`)
    }, { quoted: msg });
    return true;
  }

  // 6. ACOES GERAIS & CARD
  if (acaoMap.has(cmd)) {
    const acao = acaoMap.get(cmd);

    if (cmd === 'meupet' || cmd === 'petstatus' || cmd === 'petfotoestilo' || cmd === 'petfotoselfie') {
      atualizarHumor(pet);
      const card = await gerarCardPet(pet);
      await sock.sendMessage(from, {
        image: card,
        caption: decorarNatal(
          `🐾 PERFIL DO PET: ${pet.nome}`,
          `👤 *Dono:* ${pushName}\n🦊 *Espécie:* ${pet.especie} | ⭐ *Nível:* ${pet.nivel}\n👗 *Look:* ${pet.roupa} | 😊 *Humor:* ${pet.humor}\n🎯 *Truques:* ${pet.truques.join(', ') || 'Nenhum ainda'}\n📖 *Bio:* ${pet.bio}`
        )
      }, { quoted: msg });
      return true;
    }

    if (cmd === 'petnome' && args.length) {
      pet.nome = args.join(' ').slice(0, 22);
      saveDB('pets_db', db);
    } else if (cmd === 'petbio' && args.length) {
      pet.bio = args.join(' ').slice(0, 80);
      saveDB('pets_db', db);
    } else if (cmd === 'petdormir' || cmd === 'petenergia' || cmd === 'petlareira') {
      pet.energia = 100;
      saveDB('pets_db', db);
    } else if (cmd === 'petveterinario' || cmd === 'petvacina' || cmd === 'petremedio' || cmd === 'petcheckup') {
      pet.saude = 100;
      saveDB('pets_db', db);
    } else if (cmd.startsWith('pet') && acao.nome.startsWith('Ensinar Truque:')) {
      const truque = acao.nome.replace('Ensinar Truque: ', '');
      if (!pet.truques.includes(truque)) pet.truques.push(truque);
      ganharXpPet(pet, 30);
      saveDB('pets_db', db);
    } else if (cmd === 'petranking' || cmd === 'petcampeao') {
      const entries = Object.entries(db).sort((a, b) => b[1].nivel - a[1].nivel || b[1].felicidade - a[1].felicidade).slice(0, 10);
      const mentions = entries.map(([id]) => id);
      const txt = entries.map(([id, p], i) => `${i + 1}º ✦ *${p.nome}* (${p.especie}) — Nv.${p.nivel} │ @${id.split('@')[0]}`).join('\n');
      await sock.sendMessage(from, { text: decorarNatal('Ranking de Pets do Grupo', txt || 'Nenhum pet adotado ainda!'), mentions }, { quoted: msg });
      return true;
    } else {
      pet.felicidade = Math.min(100, pet.felicidade + 10);
      ganharXpPet(pet, 12);
      atualizarHumor(pet);
      saveDB('pets_db', db);
    }

    await sock.sendMessage(from, {
      text: decorarNatal(
        `🐾 ${acao.nome.toUpperCase()}`,
        `🎄 *${pet.nome}* (${pet.especie}, Nv.${pet.nivel}) realizou: *${acao.nome}*!\n` +
        `🍗 Saciedade: ${barraProgresso(pet.fome, 100, 8)}\n` +
        `❤️ Felicidade: ${barraProgresso(pet.felicidade, 100, 8)}\n` +
        `⚡ Energia: ${barraProgresso(pet.energia, 100, 8)}\n` +
        `💚 Saúde: ${barraProgresso(pet.saude, 100, 8)}`
      )
    }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = { handlePets, ALL_PETS_COMMANDS };
