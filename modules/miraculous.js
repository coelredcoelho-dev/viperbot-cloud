const path = require('path');
const dbData = require('../data/miraculous_db.json');
const { decorarNatal, escolher } = require('../utils/natal');
const { buscarImagemAkumatizado } = require('../utils/wiki');
const { gerarCardAkumatizado, gerarCardFusao } = require('../utils/graphics');
const { enviarGifOuImagem } = require('../utils/gifHelper');
const { loadDB, saveDB } = require('../utils/db');
const { handleEventoAkuma } = require('./eventoAkuma');

const GIF_AKUMA = path.join(__dirname, '..', 'assets', 'gifs', 'akuma_alerta.gif');

const akumaMap = new Map(dbData.akumatizados.map(a => [a.cmd, a]));
const heroiMap = new Map(dbData.herois.map(h => [h.cmd, h]));
const localMap = new Map(dbData.locais.map(l => [l.cmd, l]));
const fusaoMap = new Map(dbData.fusoes.map(f => [f.cmd, f]));
const shippMap = new Map(dbData.shipps.map(s => [s.cmd, s]));
const poderMap = new Map(dbData.poderes.map(p => [p.cmd, p]));
const interMap = new Map(dbData.interativos.map(i => [i.cmd, i]));

const ALL_MIRACULOUS_COMMANDS = [
  ...akumaMap.keys(), ...heroiMap.keys(), ...localMap.keys(),
  ...fusaoMap.keys(), ...shippMap.keys(), ...poderMap.keys(), ...interMap.keys()
];

const CURIOSIDADES = [
  'O design original de Ladybug nos primeiros conceitos em 2D (Miraculous PV) tinha um clima mais anime e o Cat Noir se chamava Félix!',
  'Luka Couffaine foi o primeiro personagem a descobrir as identidades secretas tanto de Ladybug quanto de Cat Noir e guardar o segredo para proteger os dois!',
  'Tikki e Plagg são os dois Kwamis mais antigos do universo — nasceram no exato instante em que a Criação e a Destruição surgiram!',
  'O nome "Miraculous" faz referência direta às joias mágicas que concedem poderes milagrosos quando unidas a um Kwami.',
  'No Especial de Natal de Paris, a música e o perdão derrotaram o Akuma de Papai Noel Cruel, mostrando que o Natal sempre une os heróis!'
];

const QUIZZES = [
  '❓ *Quiz Miraculous:* Qual é o nome do Kwami do Miraculous da Cobra usado pelo Luka? (Dica: começa com S!)',
  '❓ *Quiz Miraculous:* Qual é a comida favorita absoluta do Plagg? (Dica: queijo francês bem cheiroso!)',
  '❓ *Quiz Miraculous:* Qual foi o primeiro Akumatizado da cronologia de Origens em Paris?',
  '❓ *Quiz Miraculous:* Qual o nome do barco onde Luka e Juleka Couffaine moram no Rio Sena?',
  '❓ *Quiz Miraculous:* Qual é o nome do Kwami da Realidade que surge ao unir Ladybug e Cat Noir?'
];

function registrarPontosHeroi(userId, nome, pts = 10) {
  const rank = loadDB('miraculous_rank', {});
  if (!rank[userId]) rank[userId] = { nome, pontos: 0 };
  rank[userId].nome = nome;
  rank[userId].pontos += pts;
  saveDB('miraculous_rank', rank);
  return rank[userId].pontos;
}

async function enviarAkumatizadoCompleto(sock, from, msg, akuma) {
  const imgBuf = await buscarImagemAkumatizado(akuma.nome, akuma.nomeEN);
  const card = await gerarCardAkumatizado(akuma, imgBuf);
  const textoLongo = decorarNatal(
    `🦋 AKUMATIZADO: ${akuma.nome.toUpperCase()}`,
    `👤 *Identidade Civil:* ${akuma.civil}\n` +
    `🔮 *Objeto Akumatizado:* ${akuma.objeto}\n` +
    `📺 *Episódio:* ${akuma.episodio}\n` +
    `⚠️ *Nível de Ameaça:* ${akuma.ameaca} (${akuma.poderNivel}/100)\n` +
    `⚡ *Poderes:* ${akuma.poder}\n\n` +
    `📜 *HISTÓRIA COMPLETA DO VILÃO:*\n${akuma.historia}`,
    'Arquivo Oficial dos Akumatizados de Paris • Natal Miraculous'
  );
  return sock.sendMessage(from, { image: card, caption: textoLongo }, { quoted: msg });
}

async function handleMiraculous(cmd, ctx) {
  const { sock, from, msg, sender, pushName } = ctx;

  // 1. Akumatizados (Imagem da Wiki + Card Canvas + Texto Longo!)
  if (akumaMap.has(cmd)) {
    registrarPontosHeroi(sender, pushName, 15);
    await enviarAkumatizadoCompleto(sock, from, msg, akumaMap.get(cmd));
    return true;
  }

  // 2. Heróis & Personagens
  if (heroiMap.has(cmd)) {
    const h = heroiMap.get(cmd);
    registrarPontosHeroi(sender, pushName, 10);
    const imgBuf = await buscarImagemAkumatizado(h.nome.split(' (')[0], h.nome.split(' (')[0]);
    const txt = decorarNatal(
      `🐞 ARQUIVO MIRACULOUS: ${h.nome}`,
      `💎 *Joia / Papel:* ${h.miraculous}\n` +
      `✨ *Poder Principal:* ${h.poder}\n\n` +
      `📖 *Biografia Detalhada:*\n${h.lore}\n\n` +
      `🎄 _${pushName} ganhou +10 pontos de conhecimento heroico!_`
    );
    if (imgBuf) {
      await sock.sendMessage(from, { image: imgBuf, caption: txt }, { quoted: msg });
    } else {
      await sock.sendMessage(from, { text: txt }, { quoted: msg });
    }
    return true;
  }

  // 3. Locais de Paris
  if (localMap.has(cmd)) {
    const l = localMap.get(cmd);
    const txt = decorarNatal(`🗼 LOCAL DE PARIS: ${l.nome}`, `📍 ${l.desc}\n\n❄️ _A neve de Natal cobre cada detalhe deste lugar icônico de Paris!_`);
    await sock.sendMessage(from, { text: txt }, { quoted: msg });
    return true;
  }

  // 4. Fusões & Poções (com Card SVG exclusivo v19!)
  if (fusaoMap.has(cmd)) {
    const f = fusaoMap.get(cmd);
    const ehChry = f.cmd === 'chrysmion';
    const card = gerarCardFusao({
      nomeFusao: f.nome,
      combo: f.combo,
      desc: f.desc,
      cor1: ehChry ? '#3b0764' : '#0f4c5c',
      cor2: ehChry ? '#d97706' : '#7c3aed'
    });
    const txt = decorarNatal(`⚡ FUSÃO / FORMA: ${f.nome}`, `🔗 *Combinação:* ${f.combo}\n\n✨ *Detalhes:* ${f.desc}`);
    await sock.sendMessage(from, card ? { image: card, caption: txt } : { text: txt }, { quoted: msg });
    return true;
  }

  // 5. Shipps
  if (shippMap.has(cmd)) {
    const s = shippMap.get(cmd);
    const pct = Math.floor(Math.random() * 21) + 80;
    const txt = decorarNatal(`💖 SHIPP MIRACULOUS: ${s.nome}`, `💘 *Afinidade Natalina Hoje:* ${pct}%\n\n🌹 ${s.desc}`);
    await sock.sendMessage(from, { text: txt }, { quoted: msg });
    return true;
  }

  // 6. Poderes & Objetos (akumatizar redireciona para a regra exclusiva de Chrysalis!)
  if (cmd === 'akumatizar') {
    return await handleEventoAkuma('enviarakuma', ctx);
  }
  if (poderMap.has(cmd)) {
    const p = poderMap.get(cmd);
    const txt = decorarNatal(`🌟 PODER MIRACULOUS: ${p.nome}`, `⚡ ${p.desc}`);
    await sock.sendMessage(from, { text: txt }, { quoted: msg });
    return true;
  }

  // 7. Interativos & Dinâmicos
  if (interMap.has(cmd)) {
    const item = interMap.get(cmd);
    registrarPontosHeroi(sender, pushName, 8);

    if (item.efeito === 'RANDOM_AKUMA') {
      const ak = escolher(dbData.akumatizados);
      await enviarAkumatizadoCompleto(sock, from, msg, ak);
      return true;
    }
    if (item.efeito === 'RANDOM_HEROI') {
      const h = escolher(dbData.herois);
      await sock.sendMessage(from, {
        text: decorarNatal(`🐞 SEU HERÓI MIRACULOUS`, `🎄 *${pushName}*, sua alma combina com *${h.nome}*!\n💎 *Miraculous:* ${h.miraculous}\n✨ *Poder:* ${h.poder}\n\n📖 ${h.lore}`)
      }, { quoted: msg });
      return true;
    }
    if (item.efeito === 'RANDOM_MIRACULOUS') {
      const h = escolher(dbData.herois.slice(0, 20));
      await sock.sendMessage(from, {
        text: decorarNatal(`🏮 CAIXA DOS MIRACULOUS`, `✨ A Guardiã confiou a *${pushName}* o *${h.miraculous}*!\nVocê assume o manto de *${h.nome}* com o poder: *${h.poder}*!\n_Use-o para o bem maior!_`)
      }, { quoted: msg });
      return true;
    }
    if (item.efeito === 'RANDOM_KWAMI') {
      const kwDb = require('../data/kwamis_db.json');
      const k = escolher(kwDb.kwamis);
      await sock.sendMessage(from, {
        text: decorarNatal(`🦋 KWAMI ESCOLHIDO`, `✨ *${k.nome}* saiu voando da Caixa dos Miraculous diretamente para você, *${pushName}*!\n💎 *Miraculous:* ${k.miraculous}\n🌟 *Conceito:* ${k.conceito}\n🍪 *Comida Favorita:* ${k.comida}\n🗣️ *"${k.frase}"*`)
      }, { quoted: msg });
      return true;
    }
    if (item.efeito === 'RANDOM_CURIOSIDADE_MIRACULOUS') {
      await sock.sendMessage(from, { text: decorarNatal('💡 CURIOSIDADE MIRACULOUS', escolher(CURIOSIDADES)) }, { quoted: msg });
      return true;
    }
    if (item.efeito === 'RANDOM_QUIZ_MIRACULOUS') {
      await sock.sendMessage(from, { text: decorarNatal('🎯 DESAFIO MIRACULOUS', escolher(QUIZZES)) }, { quoted: msg });
      return true;
    }
    if (item.efeito === 'RANDOM_PERCENT_HEROI') {
      const n = Math.floor(Math.random() * 101);
      await sock.sendMessage(from, { text: decorarNatal('🦸 MEDIDOR DE HEROÍSMO', `🎄 *${pushName}* está com *${n}%* de energia heroica hoje! ${n > 75 ? 'Ladybug já te chamou pra equipe!' : 'Coma uns macarons e siga firme!'}`) }, { quoted: msg });
      return true;
    }
    if (item.efeito === 'RANDOM_PERCENT_AKUMA') {
      const n = Math.floor(Math.random() * 101);
      await enviarGifOuImagem(sock, from, msg, GIF_AKUMA, decorarNatal('🦋 CHANCE DE AKUMATIZAÇÃO', `⚠️ *${pushName}* tem *${n}%* de chance de atrair um Akuma hoje!\n${n > 65 ? 'Respire fundo e pense em memórias felizes de Natal antes que Hawk Moth sinta!' : 'Seu coração está protegido pela paz natalina!'}`));
      return true;
    }
    if (item.efeito === 'RANDOM_DUELO_MIRACULOUS') {
      const h1 = escolher(dbData.herois);
      const h2 = escolher(dbData.akumatizados);
      const venceu = Math.random() > 0.35;
      await sock.sendMessage(from, {
        text: decorarNatal('⚔️ DUELO EM PARIS', `🐞 *${h1.nome}* enfrentou 🦋 *${h2.nome}* na Torre Eiffel nevada!\n\n🏆 *Resultado:* ${venceu ? `Vitória heroica de *${h1.nome}*! Akuma purificado!` : `*${h2.nome}* escapou pela nevasca — precisaremos de reforços!`}`)
      }, { quoted: msg });
      return true;
    }
    if (item.efeito === 'RANDOM_MISSAO_PARIS') {
      const loc = escolher(dbData.locais);
      const ak = escolher(dbData.akumatizados);
      await enviarGifOuImagem(sock, from, msg, GIF_AKUMA, decorarNatal('🚨 MISSÃO URGENTE EM PARIS', `📍 *Local:* ${loc.nome}\n🦋 *Ameaça:* ${ak.nome} (${ak.civil})\n🎯 *Objetivo:* Proteger os cidadãos, quebrar o objeto *${ak.objeto}* e purificar o Akuma!\n\nUse *!${ak.cmd}* para ver a ficha completa com imagem do vilão!`));
      return true;
    }
    if (item.efeito === 'RANKING_MIRACULOUS') {
      const rank = loadDB('miraculous_rank', {});
      const entries = Object.entries(rank).sort((a, b) => b[1].pontos - a[1].pontos).slice(0, 10);
      const mentions = entries.map(([id]) => id);
      const linhas = entries.length
        ? entries.map(([id, u], i) => `${i + 1}º ✦ @${id.split('@')[0]} — *${u.pontos} pts*`).join('\n')
        : 'Ainda ninguém pontuou! Use os comandos do Menu Miraculous!';
      await sock.sendMessage(from, { text: decorarNatal('Ranking de Heróis de Paris', linhas), mentions }, { quoted: msg });
      return true;
    }

    await sock.sendMessage(from, { text: decorarNatal(`🐞 ${item.titulo}`, item.efeito) }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = { handleMiraculous, ALL_MIRACULOUS_COMMANDS, enviarAkumatizadoCompleto, akumaList: dbData.akumatizados };
