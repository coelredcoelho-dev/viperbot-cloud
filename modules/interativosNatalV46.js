const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');
const { resolverJidUnificado, resolverNomeLimpo, limparNumero } = require('../utils/jidResolver');
const { criarStickerRapido } = require('../utils/mediaEngine');
const {
  gerarPrintMinecraftChatV46,
  gerarCardArvoreGrupoV46,
  gerarCardCartinhaNatalV46,
  gerarCardStatusNatalV46,
  gerarCardPlacaNeveV46
} = require('../utils/cardsV46');
const { gerarCardBrincadeiraV42 } = require('../utils/cardsV42');

const ALL_INTERATIVOS_NATAL_V46_COMMANDS = [
  'mcchat', 'chatmc', 'minechat', 'mcchatfig',
  'amigosecretogrupo',
  'arvoredogrupo', 'enfeitararvore',
  'boladeneve', 'rankneve',
  'cartinhanatal',
  'roletanatalina',
  'treno',
  'meiasurpresa',
  'ceiadogrupo',
  'placaneve',
  'statusnatal'
];

function darGoldsNatal(unif, nome, valor) {
  const gdb = loadDB('golds_vida', {});
  if (!gdb[unif]) gdb[unif] = { id: unif, nome, carteira: 500, banco: 250 };
  gdb[unif].carteira = (gdb[unif].carteira || 0) + valor;
  saveDB('golds_vida', gdb);
}

async function handleInterativosNatalV46(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_INTERATIVOS_NATAL_V46_COMMANDS.includes(cmd)) return false;

  const unif = resolverJidUnificado(sender) || sender;
  const nome = resolverNomeLimpo(sender, pushName);
  const textoArg = args.join(' ').trim();
  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const qInfo = m?.extendedTextMessage?.contextInfo;
  const mentioned = qInfo?.mentionedJid?.[0] || qInfo?.participant || null;
  const qMsg = qInfo?.quotedMessage;
  const qTxt = qMsg?.conversation || qMsg?.extendedTextMessage?.text || '';

  // ==================== 1. CHAT DO MINECRAFT (!mcchat / !chatmc / !minechat / !mcchatfig) ====================
  if (['mcchat', 'chatmc', 'minechat', 'mcchatfig'].includes(cmd)) {
    const entrada = textoArg || (qTxt ? `${resolverNomeLimpo(qInfo?.participant || sender, nome)}: ${qTxt}` : '');
    if (!entrada) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          '⛏️ Gerador de Chat do Minecraft',
          'Crie uma imagem idêntica ao chat dentro do Minecraft!\n\n' +
          '▸ *1 linha:* `!mcchat Bora minerar diamante!`\n' +
          '▸ *Várias falas (separe com `|` ou quebra de linha):*\n' +
          '  `!mcchat Steve: vou cume | Alex: eu? | Laura: AI #####`\n' +
          '▸ *Cores do Minecraft:* use `&a` (verde), `&b` (ciano), `&c` (vermelho), `&e` (amarelo), `&6` (dourado), `&d` (rosa)\n' +
          '▸ *Em figurinha:* use `!mcchatfig ...`!'
        )
      }, { quoted: msg });
      return true;
    }

    const brutoLinhas = entrada.split(/\||\n/).map(s => s.trim()).filter(Boolean);
    const linhas = brutoLinhas.slice(0, 8).map(ln => {
      if (ln.startsWith('*') || ln.startsWith('[')) return { nick: '', texto: ln };
      const idxColon = ln.indexOf(':');
      if (idxColon > 0 && idxColon <= 20) {
        return { nick: ln.slice(0, idxColon).trim(), texto: ln.slice(idxColon + 1).trim() };
      }
      return { nick: nome.replace(/[^A-Za-z0-9_]/g, '').slice(0, 16) || 'Player', texto: ln };
    });

    const png = await gerarPrintMinecraftChatV46({ linhas });
    if (png) {
      if (cmd === 'mcchatfig') {
        const webp = await criarStickerRapido(png, { ext: 'png', animado: false, packname: 'Minecraft Chat', author: nome.slice(0, 22) });
        await sock.sendMessage(from, { sticker: webp }, { quoted: msg });
      } else {
        await sock.sendMessage(from, { image: png, caption: decorarNatal('⛏️ Chat do Minecraft', `✦ Gerado com *${linhas.length}* linha(s)! _(Para figurinha use !mcchatfig)_`) }, { quoted: msg });
      }
    }
    return true;
  }

  // ==================== 2. ÁRVORE DE NATAL COLETIVA DO GRUPO (!arvoredogrupo & !enfeitararvore) ====================
  if (cmd === 'arvoredogrupo' || cmd === 'enfeitararvore') {
    const db = loadDB('arvore_natal_grupo_v46', {});
    if (!Array.isArray(db[from])) db[from] = [];
    let nomeGrupo = 'Nosso Grupo';
    if (from.endsWith('@g.us')) {
      try { nomeGrupo = (await sock.groupMetadata(from))?.subject || nomeGrupo; } catch {}
    }

    if (cmd === 'enfeitararvore') {
      const enfeite = textoArg || escolher(['Estrela Dourada ⭐', 'Bola Turquesa 🪩', 'Bengala Doce 🍬', 'Biscoito de Gengibre 🍪', 'Sininhos de Ouro 🔔', 'Gorro do Noel 🎅']);
      db[from].push({ autor: nome, item: enfeite.slice(0, 32), em: Date.now() });
      if (db[from].length > 40) db[from] = db[from].slice(-40);
      saveDB('arvore_natal_grupo_v46', db);
      darGoldsNatal(unif, nome, 120);
    }

    const card = await gerarCardArvoreGrupoV46({ nomeGrupo, enfeites: db[from] });
    const cap = decorarNatal(
      cmd === 'enfeitararvore' ? '🎄 Enfeite Pendurado! (+120 Golds)' : '🎄 Árvore de Natal do Grupo',
      `✨ Total de enfeites na árvore: *${db[from].length}*\n› Pendure o seu com *!enfeitararvore <enfeite>*!`
    );
    await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }

  // ==================== 3. GUERRA DE BOLAS DE NEVE (!boladeneve @ & !rankneve) ====================
  if (cmd === 'rankneve') {
    const rDb = loadDB('rank_neve_v46', {});
    const top = Object.values(rDb).sort((a, b) => (b.acertos || 0) - (a.acertos || 0)).slice(0, 10);
    const txt = top.length
      ? top.map((u, i) => `${['🥇','🥈','🥉'][i] || `${i+1}º`} *${u.nome}* — ❄️ *${u.acertos}* acertos`).join('\n')
      : 'Ninguém jogou bola de neve ainda! Use *!boladeneve @amigo*!';
    await sock.sendMessage(from, { text: decorarNatal('❄️ Ranking Guerra de Neve', txt) }, { quoted: msg });
    return true;
  }

  if (cmd === 'boladeneve') {
    if (!mentioned) {
      await sock.sendMessage(from, { text: decorarNatal('❄️ Guerra de Bolas de Neve', 'Marque quem vai levar uma bolada de neve!\n› Ex: *!boladeneve @amigo*') }, { quoted: msg });
      return true;
    }
    const alvoNome = resolverNomeLimpo(mentioned, 'Amigo');
    const acertou = Math.random() < 0.72;
    const rDb = loadDB('rank_neve_v46', {});
    if (!rDb[unif]) rDb[unif] = { nome, acertos: 0 };
    rDb[unif].nome = nome;
    if (acertou) { rDb[unif].acertos += 1; darGoldsNatal(unif, nome, 90); }
    saveDB('rank_neve_v46', rDb);

    let av1 = null, av2 = null;
    try { av1 = await sock.profilePictureUrl(sender, 'image'); } catch {}
    try { av2 = await sock.profilePictureUrl(mentioned, 'image'); } catch {}
    const resTxt = acertou
      ? `${nome} moldou uma bola de neve gigante e ACERTOU EM CHEIO em ${alvoNome}! (+90 Golds)`
      : `${nome} lançou a bola de neve, mas ${alvoNome} desviou no estilo Matrix rindo!`;
    const card = await gerarCardBrincadeiraV42({
      titulo: 'GUERRA DE BOLAS DE NEVE', subtitulo: 'BATALHA DE INVERNO · NATAL',
      nome1: nome, nome2: alvoNome, resultado: resTxt, nota: acertou ? 'ACERTOU!' : 'DESVIOU!',
      av1Url: av1, av2Url: av2, cor1: '#38bdf8', cor2: '#48f5c7'
    });
    const cap = decorarNatal('❄️ Guerra de Bolas de Neve!', `${resTxt}\n🏆 Seus acertos: *${rDb[unif].acertos}* _(Veja o ranking em !rankneve)_`);
    await sock.sendMessage(from, card ? { image: card, caption: cap, mentions: [sender, mentioned] } : { text: cap, mentions: [sender, mentioned] }, { quoted: msg });
    return true;
  }

  // ==================== 4. CARTÃO POSTAL DE NATAL (!cartinhanatal @ <mensagem>) ====================
  if (cmd === 'cartinhanatal') {
    const paraNome = mentioned ? resolverNomeLimpo(mentioned, 'Amigo') : 'Todo o Grupo';
    const msgCard = textoArg.replace(/@\d+/g, '').trim() || 'Que seu Natal seja iluminado, cheio de paz, música boa e alegrias sem fim!';
    const card = await gerarCardCartinhaNatalV46({ de: nome, para: paraNome, mensagem: msgCard });
    const cap = decorarNatal('✉️ Cartão Postal de Natal!', `🎅 *De:* *${nome}*  ➔  🎁 *Para:* *${paraNome}*\n💬 _"${msgCard}"_`);
    await sock.sendMessage(from, card ? { image: card, caption: cap, mentions: mentioned ? [sender, mentioned] : [sender] } : { text: cap }, { quoted: msg });
    return true;
  }

  // ==================== 5. AMIGO SECRETO DO GRUPO (!amigosecretogrupo) ====================
  if (cmd === 'amigosecretogrupo') {
    let alvoJid = mentioned;
    if (!alvoJid && from.endsWith('@g.us')) {
      try {
        const meta = await sock.groupMetadata(from);
        const outros = (meta?.participants || []).map(p => p.id).filter(id => id && id !== sender);
        if (outros.length) alvoJid = escolher(outros);
      } catch {}
    }
    const alvoNome = alvoJid ? resolverNomeLimpo(alvoJid, 'Amigo') : 'ViperBot 🐍';
    const presente = escolher(['uma caixa gigante de chocolates trufados', 'um fone gamer turquesa edição limitada', 'uma caneca mágica de Natal com biscoitos', 'um vale-pizza família vitalício', 'um gorro natalino brilhante VIP', 'uma guitarra autografada de colecionador']);
    let av1 = null, av2 = null;
    try { av1 = await sock.profilePictureUrl(sender, 'image'); } catch {}
    if (alvoJid) { try { av2 = await sock.profilePictureUrl(alvoJid, 'image'); } catch {} }
    const resTxt = `${nome} tirou ${alvoNome} no Amigo Secreto e deu: ${presente}!`;
    const card = await gerarCardBrincadeiraV42({
      titulo: 'AMIGO SECRETO DE NATAL', subtitulo: 'SORTEIO ESPECIAL DO GRUPO',
      nome1: nome, nome2: alvoNome, resultado: resTxt, nota: '🎁',
      av1Url: av1, av2Url: av2, cor1: '#f43f5e', cor2: '#facc15'
    });
    const cap = decorarNatal('🎁 Amigo Secreto do Grupo!', `✨ *${nome}* tirou *${alvoNome}*!\n🎀 *Presente sorteado:* *${presente}*!`);
    await sock.sendMessage(from, card ? { image: card, caption: cap, mentions: alvoJid ? [sender, alvoJid] : [sender] } : { text: cap }, { quoted: msg });
    return true;
  }

  // ==================== 6. ROLETA NATALINA (!roletanatalina) & MEIA SURPRESA DIÁRIA (!meiasurpresa) ====================
  if (cmd === 'roletanatalina') {
    const premios = [
      { tit: 'JACKPOT DO NOEL!', g: 600, txt: `${nome} girou a Roleta Natalina e caiu na Estrela Dourada! (+600 Golds!)` },
      { tit: 'BENGALA PREMIADA!', g: 300, txt: `${nome} ganhou um saco de bengalas doces e +300 Golds!` },
      { tit: 'BISCOITO DA SORTE!', g: 200, txt: `${nome} tirou uma fornada de biscoitos mágicos (+200 Golds)!` },
      { tit: 'DESAFIO DO ELF!', g: 150, txt: `${nome} caiu no Desafio do Elfo: deseje Feliz Natal com um elogio pra última pessoa do chat! (+150 Golds)` },
      { tit: 'NEVASCA SURPRESA!', g: 100, txt: `${nome} tomou uma chuva de neve brilhante e achou +100 Golds no chão!` }
    ];
    const p = escolher(premios);
    darGoldsNatal(unif, nome, p.g);
    let av1 = null; try { av1 = await sock.profilePictureUrl(sender, 'image'); } catch {}
    const card = await gerarCardBrincadeiraV42({
      titulo: p.tit, subtitulo: 'ROLETA ESPECIAL DE NATAL',
      nome1: nome, resultado: p.txt, nota: `+${p.g} G`, av1Url: av1, cor1: '#fde047', cor2: '#f43f5e'
    });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal(`🎡 ${p.tit}`, p.txt) } : { text: p.txt }, { quoted: msg });
    return true;
  }

  if (cmd === 'meiasurpresa') {
    const mDb = loadDB('meia_natal_v46', {});
    const hoje = new Date().toISOString().slice(0, 10);
    if (mDb[unif] === hoje) {
      await sock.sendMessage(from, { text: decorarNatal('🧦 Meia na Lareira', '✨ Você já abriu sua meia de Natal hoje! Volte amanhã para outro presente!') }, { quoted: msg });
      return true;
    }
    mDb[unif] = hoje;
    saveDB('meia_natal_v46', mDb);
    const premioG = Math.floor(Math.random() * 500) + 250;
    darGoldsNatal(unif, nome, premioG);
    const item = escolher(['Chocotone Trufado 🍰', 'Estrela Cadente ⭐', 'Cachecol Turquesa 🧣', 'Biscoitos Quentinhos 🍪', 'Chave Mágica do Trenó 🛷']);
    await sock.sendMessage(from, { text: decorarNatal('🧦 Meia Surpresa Aberta!', `🎁 *${nome}* olhou na lareira e encontrou:\n▸ *${item}*\n▸ *+${premioG} Golds* na carteira!`) }, { quoted: msg });
    return true;
  }

  // ==================== 7. PASSEIO NO TRENÓ (!treno @), CEIA DO GRUPO (!ceiadogrupo), PLACA NA NEVE (!placaneve) & STATUS NATAL (!statusnatal) ====================
  if (cmd === 'treno') {
    const alvoNome = mentioned ? resolverNomeLimpo(mentioned, 'Amigo') : 'o Grupo Inteiro';
    let av1 = null, av2 = null;
    try { av1 = await sock.profilePictureUrl(sender, 'image'); } catch {}
    if (mentioned) { try { av2 = await sock.profilePictureUrl(mentioned, 'image'); } catch {} }
    const txt = `${nome} convidou ${alvoNome} para sobrevoar as luzes da cidade no Trenó Mágico das Renas!`;
    const card = await gerarCardBrincadeiraV42({
      titulo: 'PASSEIO NO TRENÓ MÁGICO', subtitulo: 'NOITE ESTRELADA DE NATAL',
      nome1: nome, nome2: mentioned ? alvoNome : '', resultado: txt, nota: '🛷', av1Url: av1, av2Url: av2, cor1: '#48f5c7', cor2: '#fde047'
    });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('🛷 Passeio no Trenó!', txt), mentions: mentioned ? [sender, mentioned] : [sender] } : { text: txt }, { quoted: msg });
    return true;
  }

  if (cmd === 'ceiadogrupo') {
    const cDb = loadDB('ceia_natal_grupo_v46', {});
    if (!Array.isArray(cDb[from])) cDb[from] = [];
    if (textoArg) {
      cDb[from].push({ autor: nome, prato: textoArg.slice(0, 32) });
      if (cDb[from].length > 25) cDb[from] = cDb[from].slice(-25);
      saveDB('ceia_natal_grupo_v46', cDb);
      darGoldsNatal(unif, nome, 100);
    }
    const lista = cDb[from].slice(-12).map((x, i) => `${i + 1}. 🍽️ *${x.prato}* _(trazido por ${x.autor})_`).join('\n') || 'A mesa ainda está vazia! Traga o 1º prato com *!ceiadogrupo Rabanada*!';
    await sock.sendMessage(from, { text: decorarNatal(`🍗 Ceia Coletiva do Grupo (${cDb[from].length} pratos)`, `${lista}\n\n› Traga um prato (+100 Golds): *!ceiadogrupo <prato>*`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'placaneve') {
    const txt = textoArg || `FELIZ NATAL, ${nome}!`;
    const card = await gerarCardPlacaNeveV46({ texto: txt });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('❄️ Gravado na Neve!', `✦ *"${txt}"*`) } : { text: txt }, { quoted: msg });
    return true;
  }

  if (cmd === 'statusnatal') {
    const agora = new Date();
    let natal = new Date(agora.getFullYear(), 11, 25, 0, 0, 0);
    if (agora > natal) natal = new Date(agora.getFullYear() + 1, 11, 25, 0, 0, 0);
    const diff = Math.max(0, natal.getTime() - agora.getTime());
    const dias = Math.floor(diff / 86400000);
    const horas = Math.floor((diff % 86400000) / 3600000);
    const minutos = Math.floor((diff % 3600000) / 60000);
    const enf = (loadDB('arvore_natal_grupo_v46', {})[from] || []).length;
    const prat = (loadDB('ceia_natal_grupo_v46', {})[from] || []).length;
    const card = await gerarCardStatusNatalV46({ dias, horas, minutos, enfeites: enf, pratos: prat });
    const cap = decorarNatal('🎄 Contagem Oficial para o Natal!', `⏳ Faltam *${dias} dias, ${horas}h e ${minutos}min* para o Natal!!\n🎄 Árvore do grupo: *${enf} enfeites* │ 🍽️ Ceia: *${prat} pratos*`);
    await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = {
  handleInterativosNatalV46,
  ALL_INTERATIVOS_NATAL_V46_COMMANDS
};
