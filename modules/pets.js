const fs = require('fs');
const path = require('path');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const dbData = require('../data/pets_db.json');
const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher, barraProgresso } = require('../utils/natal');
const { gerarCardPet } = require('../utils/graphics');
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
  ...roupMap.keys(), ...pasMap.keys(), ...acaoMap.keys()
];

function getPet(db, userId, pushName) {
  if (!db[userId]) {
    db[userId] = {
      dono: pushName,
      nome: `Bolinha de ${pushName.split(' ')[0]}`,
      especie: 'Vira-Lata Caramelo',
      nivel: 1,
      xp: 0,
      fome: 80,
      felicidade: 85,
      energia: 90,
      saude: 100,
      roupa: 'Gorro de Papai Noel',
      humor: 'Alegre',
      truques: [],
      bio: 'Melhor companheiro de Natal!',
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
