const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');
const { verificarAdmin } = require('./personalizar');
const { ehNumeroDoBot } = require('./donoV27');
const { resolverJidUnificado, resolverNomeLimpo, limparNumero } = require('../utils/jidResolver');
const { gerarCardAnaliseCyberV40, gerarCardTinderPerfilV40, gerarCardTinderMatchV40 } = require('../utils/cardsV40');

const TINDER_DIR = path.join(__dirname, '..', 'assets', 'tinder_fotos');
if (!fs.existsSync(TINDER_DIR)) fs.mkdirSync(TINDER_DIR, { recursive: true });

// 32 Análises de Porcentagem (0% a 100%) com Cards Futurísticos Viperion!
const ANALISES_V40 = {
  bonito:      { tit: 'NÍVEL DE BONITO',      cor1: '#48f5c7', cor2: '#38bdf8' },
  bonita:      { tit: 'NÍVEL DE BONITA',      cor1: '#f472b6', cor2: '#c084fc' },
  lindo:       { tit: 'NÍVEL DE LINDO',       cor1: '#48f5c7', cor2: '#a855f7' },
  linda:       { tit: 'NÍVEL DE LINDA',       cor1: '#f472b6', cor2: '#facc15' },
  inteligente: { tit: 'NÍVEL DE INTELIGENTE', cor1: '#38bdf8', cor2: '#48f5c7' },
  burro:       { tit: 'NÍVEL DE DISTRAÍDO',   cor1: '#f97316', cor2: '#ef4444' },
  rico:        { tit: 'NÍVEL DE RICO',        cor1: '#facc15', cor2: '#4ade80' },
  rica:        { tit: 'NÍVEL DE RICA',        cor1: '#facc15', cor2: '#4ade80' },
  pobre:       { tit: 'NÍVEL DE POBRE',       cor1: '#94a3b8', cor2: '#38bdf8' },
  fiel:        { tit: 'NÍVEL DE FIEL',        cor1: '#4ade80', cor2: '#48f5c7' },
  talarico:    { tit: 'NÍVEL DE TALARICO',    cor1: '#ef4444', cor2: '#f97316' },
  safado:      { tit: 'NÍVEL DE OUSADO',      cor1: '#ff2e93', cor2: '#a855f7' },
  safada:      { tit: 'NÍVEL DE OUSADA',      cor1: '#ff2e93', cor2: '#a855f7' },
  estiloso:    { tit: 'NÍVEL DE ESTILOSO',    cor1: '#48f5c7', cor2: '#f472b6' },
  npc:         { tit: 'NÍVEL DE NPC',         cor1: '#94a3b8', cor2: '#6366f1' },
  sigma:       { tit: 'NÍVEL DE SIGMA',       cor1: '#38bdf8', cor2: '#c084fc' },
  fofo:        { tit: 'NÍVEL DE FOFO',        cor1: '#f472b6', cor2: '#48f5c7' },
  surtado:     { tit: 'NÍVEL DE SURTADO',     cor1: '#f43f5e', cor2: '#facc15' },
  chato:       { tit: 'NÍVEL DE CHATO',       cor1: '#fb923c', cor2: '#f43f5e' },
  engracado:   { tit: 'NÍVEL DE ENGRAÇADO',   cor1: '#facc15', cor2: '#48f5c7' },
  preguicoso:  { tit: 'NÍVEL DE PREGUIÇOSO',  cor1: '#818cf8', cor2: '#38bdf8' },
  fracassado:  { tit: 'NÍVEL DE AZARADO',     cor1: '#94a3b8', cor2: '#ef4444' },
  perfeito:    { tit: 'NÍVEL DE PERFEITO',    cor1: '#48f5c7', cor2: '#facc15' },
  misterioso:  { tit: 'NÍVEL DE MISTERIOSO',  cor1: '#a855f7', cor2: '#38bdf8' },
  lerdo:       { tit: 'NÍVEL DE LERDO',       cor1: '#fb923c', cor2: '#38bdf8' },
  corno:       { tit: 'NÍVEL DE CORNO',       cor1: '#ef4444', cor2: '#facc15' },
  gado:        { tit: 'NÍVEL DE GADO',        cor1: '#f472b6', cor2: '#fb923c' },
  bebado:      { tit: 'NÍVEL DE SONO / ZUEIRA', cor1: '#a855f7', cor2: '#facc15' },
  vesgo:       { tit: 'NÍVEL DE VESGO',       cor1: '#38bdf8', cor2: '#f43f5e' },
  gay:         { tit: 'NÍVEL DE GAY',         cor1: '#f472b6', cor2: '#48f5c7' },
  gostoso:     { tit: 'NÍVEL DE CHARME',      cor1: '#ff2e93', cor2: '#facc15' },
  gostosa:     { tit: 'NÍVEL DE CHARME',      cor1: '#ff2e93', cor2: '#facc15' }
};

const ALL_BRINCADEIRAS_PRO_V40_COMMANDS = [
  // Controle Central Modo Brincadeira
  'modobrincadeira', 'modo',
  // Minigames com Sessão Isolada
  'forca', 'adivinhar', 'duelo', 'aceitarduelo', 'recusarduelo', 'desafio', 'verdadeoudesafio', 'verdade',
  // Tinder 2.0 Global
  'rgtinder', 'tinder', 'tndr', 'tinderexplorar', 'curtir', 'amei', 'meutinder', 'curtidas',
  'configtinder', 'tdenunciar', 'tinderprivacidade', 'tindernumero', 'tinderfoto', 'sairtinder',
  // Relacionamento Aliases
  'relacionamento', 'compatibilidade', 'divorcio',
  // Rankings de Zoeira
  'rank',
  // Todas as 32 Análises de Porcentagem
  ...Object.keys(ANALISES_V40)
];

// Sessões ativas de minigames por conversa (previne conflitos + expiração 4 min!)
const sessaoJogoChat = new Map();     // from -> { tipo: 'forca'|'adivinhar', ... , ts }
const duelosPendentes = new Map();    // from -> { p1, p1Nome, p2, p2Nome, ts }
const ultimoPerfilVisto = new Map();  // `${from}:${unif}` -> { id, unif, nome }

const PALAVRAS_FORCA_V40 = [
  { p: 'CONSTELACAO', d: 'Conjunto de estrelas no céu' },
  { p: 'GUITARRA', d: 'Instrumento musical de cordas' },
  { p: 'HORIZONTE', d: 'Linha onde o céu encontra o mar' },
  { p: 'UNIVERSO', d: 'Tudo o que existe no espaço' },
  { p: 'DIAMANTE', d: 'Pedra preciosa super resistente' },
  { p: 'COMPUTADOR', d: 'Máquina usada para programar e jogar' },
  { p: 'CHOCOLATE', d: 'Doce amado no mundo inteiro' },
  { p: 'TEMPESTADE', d: 'Chuva intensa com trovões' },
  { p: 'LABIRINTO', d: 'Caminho cheio de curvas para achar a saída' },
  { p: 'AVENTURA', d: 'Viagem cheia de emoção e desafios' },
  { p: 'MELODIA', d: 'Sequência harmoniosa de notas musicais' },
  { p: 'BORBOLETA', d: 'Inseto com asas coloridas' }
];

function norm40(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

function modoBrincadeiraAtivo(from) {
  const db = loadDB('modo_brincadeira_v40', {});
  if (db[from] === undefined) return true; // Ativo por padrão!
  return Boolean(db[from]);
}

function hashIdentificador(raw) {
  return crypto.createHash('sha256').update(`viper_tnd_${limparNumero(raw)}`).digest('hex').slice(0, 20);
}

function premiarXpGolds(from, sender, nome, xpAdd, goldsAdd) {
  const unif = resolverJidUnificado(sender);
  if (goldsAdd > 0) {
    const gdb = loadDB('golds_vida', {});
    if (!gdb[unif]) gdb[unif] = { id: unif, nome, carteira: 500, banco: 250 };
    gdb[unif].carteira = (gdb[unif].carteira || 0) + goldsAdd;
    saveDB('golds_vida', gdb);
  }
  if (xpAdd > 0) {
    const ldb = loadDB('level_por_grupo', {});
    if (!ldb[from]) ldb[from] = {};
    if (!ldb[from][unif]) ldb[from][unif] = { id: unif, nome, xp: 0, level: 1, msgs: 1 };
    ldb[from][unif].xp = (ldb[from][unif].xp || 0) + xpAdd;
    saveDB('level_por_grupo', ldb);
  }
}

/**
 * DETECTOR DIRETO NO CHAT PARA !forca (1 letra OU palavra completa!) & !adivinhar (número 1-100!)
 */
async function detectarRespostaBrincadeirasV40(sock, from, msg, sender, pushName, texto) {
  if (!texto || texto.startsWith('!') || texto.startsWith('/')) return false;
  const s = sessaoJogoChat.get(from);
  if (!s) return false;
  if (Date.now() - s.ts > 4 * 60 * 1000) { sessaoJogoChat.delete(from); return false; }

  const nome = resolverNomeLimpo(sender, pushName);
  const t = norm40(texto);

  // 1. FORCA (1 letra OU palavra inteira!)
  if (s.tipo === 'forca') {
    const bonecos = ['😀', '😐', '😟', '😰', '😱', '😵', '💀'];
    // Tentativa de palavra completa
    if (t.length === s.palavra.length && /^[a-z]+$/.test(t)) {
      if (t.toUpperCase() === s.palavra) {
        sessaoJogoChat.delete(from);
        premiarXpGolds(from, sender, nome, 45, 400);
        await sock.sendMessage(from, {
          text: decorarNatal('🏆 FORCA VENCIDA!!', `🎉 *${nome}* acertou a palavra inteira: *${s.palavra}*!\n⭐ *+45 XP*  │  🪙 *+400 Golds*`)
        }, { quoted: msg });
        return true;
      } else {
        s.erros += 1;
        if (s.erros >= 6) {
          sessaoJogoChat.delete(from);
          await sock.sendMessage(from, { text: decorarNatal('💀 Fim da Forca!', `Palavra errada! A resposta certa era: *${s.palavra}*.`) }, { quoted: msg });
          return true;
        }
        const masc = [...s.palavra].map(c => s.usadas.has(c) ? c : '_').join(' ');
        await sock.sendMessage(from, { text: decorarNatal(`🪢 Forca · ${bonecos[s.erros]} (${6 - s.erros} chances)`, `✕ "${t.toUpperCase()}" não é a palavra!\n🔤 \`${masc}\`  │  💡 ${s.dica}`) }, { quoted: msg });
        return true;
      }
    }
    // Tentativa de 1 letra
    if (/^[a-z]$/.test(t)) {
      const l = t.toUpperCase();
      if (s.usadas.has(l)) return false;
      s.usadas.add(l);
      if (!s.palavra.includes(l)) s.erros += 1;
      const masc = [...s.palavra].map(c => s.usadas.has(c) ? c : '_').join(' ');
      if (!masc.includes('_')) {
        sessaoJogoChat.delete(from);
        premiarXpGolds(from, sender, nome, 40, 350);
        await sock.sendMessage(from, {
          text: decorarNatal('🏆 FORCA COMPLETA!!', `🎉 *${nome}* completou *${s.palavra}*!\n⭐ *+40 XP*  │  🪙 *+350 Golds*`)
        }, { quoted: msg });
        return true;
      }
      if (s.erros >= 6) {
        sessaoJogoChat.delete(from);
        await sock.sendMessage(from, { text: decorarNatal('💀 Fim da Forca!', `Acabaram as chances! A palavra era: *${s.palavra}*.`) }, { quoted: msg });
        return true;
      }
      await sock.sendMessage(from, {
        text: decorarNatal(`🪢 Forca · ${bonecos[s.erros]} (${6 - s.erros}/6)`, `💡 *Dica:* ${s.dica}\n🔤 \`${masc}\`\n📝 *Usadas:* ${[...s.usadas].join(', ')}\n› Digite *1 letra* ou a *palavra inteira*!`)
      }, { quoted: msg });
      return true;
    }
  }

  // 2. ADIVINHAR NÚMERO (1 a 100 — 7 tentativas — +35 XP!)
  if (s.tipo === 'adivinhar' && /^\d{1,3}$/.test(t)) {
    const chute = parseInt(t, 10);
    if (chute < 1 || chute > 100) return false;
    s.tentativas += 1;
    if (chute === s.numero) {
      sessaoJogoChat.delete(from);
      premiarXpGolds(from, sender, nome, 35, 300);
      await sock.sendMessage(from, {
        text: decorarNatal('🎯 ACERTOU O NÚMERO!!', `🏆 *${nome}* descobriu o número secreto *${s.numero}* na *${s.tentativas}ª tentativa*!\n⭐ *+35 XP*  │  🪙 *+300 Golds*`)
      }, { quoted: msg });
      return true;
    }
    if (s.tentativas >= 7) {
      sessaoJogoChat.delete(from);
      await sock.sendMessage(from, { text: decorarNatal('🔮 Fim das 7 Tentativas!', `O número secreto era *${s.numero}*! Comece outro com *!adivinhar*.`) }, { quoted: msg });
      return true;
    }
    const dica = chute < s.numero ? '⬆️ É *MAIOR* que ' + chute + '!' : '⬇️ É *MENOR* que ' + chute + '!';
    await sock.sendMessage(from, {
      text: decorarNatal(`🔮 Adivinhar (${s.tentativas}/7)`, `${dica}\n⏳ Restam *${7 - s.tentativas}* tentativa(s)!`)
    }, { quoted: msg });
    return true;
  }

  return false;
}

async function handleBrincadeirasProV40(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_BRINCADEIRAS_PRO_V40_COMMANDS.includes(cmd)) return false;

  const unif = resolverJidUnificado(sender);
  const nome = resolverNomeLimpo(sender, pushName);
  const textoArg = args.join(' ').trim();
  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const qInfo = m?.extendedTextMessage?.contextInfo;
  const mentioned = qInfo?.mentionedJid?.[0] || qInfo?.participant || null;
  const alvoJid = mentioned || sender;
  const alvoUnif = resolverJidUnificado(alvoJid);
  const alvoNome = resolverNomeLimpo(alvoJid, alvoJid === sender ? pushName : 'Membro');

  // ==================== 1. CONTROLE CENTRAL DO MODO BRINCADEIRA (!modobrincadeira 1/0 ou !modo brincadeira 1/0) ====================
  if (cmd === 'modobrincadeira' || (cmd === 'modo' && norm40(args[0]) === 'brincadeira')) {
    const ehAdm = ehNumeroDoBot(sock, msg, sender) || await verificarAdmin(sock, from, sender, msg);
    if (!ehAdm) {
      await sock.sendMessage(from, { text: decorarNatal('🔒 Somente ADMs / Dono', 'Apenas administradores ou o dono do bot podem alterar o Modo Brincadeira!') }, { quoted: msg });
      return true;
    }
    const valArg = cmd === 'modo' ? args[1] : args[0];
    const db = loadDB('modo_brincadeira_v40', {});
    const atual = db[from] !== false;
    const novo = (valArg === '0' || norm40(valArg) === 'off') ? false : ((valArg === '1' || norm40(valArg) === 'on') ? true : !atual);
    db[from] = novo;
    saveDB('modo_brincadeira_v40', db);
    if (!novo) {
      sessaoJogoChat.delete(from);
      duelosPendentes.delete(from);
    }
    await sock.sendMessage(from, {
      text: decorarNatal(
        `🎭 Modo Brincadeira · ${novo ? 'ATIVADO 🟢' : 'DESATIVADO 🔴'}`,
        novo
          ? '✦ Jogos, análises de porcentagem, relacionamentos e Tinder estão *LIBERADOS* neste grupo!'
          : '🔒 Jogos, análises, relacionamentos e Tinder foram *PAUSADOS* neste grupo e sessões ativas foram encerradas.'
      )
    }, { quoted: msg });
    return true;
  }
  if (cmd === 'modo') return false;

  // Bloqueia brincadeiras/jogos/zoeira/relacionamento/Tinder se o ADM desativou o Modo Brincadeira no grupo!
  if (!modoBrincadeiraAtivo(from)) {
    await sock.sendMessage(from, { text: decorarNatal('🎭 Modo Brincadeira Desativado', '◈ Os administradores desativaram as brincadeiras neste grupo.\n› Para reativar (ADMs): *!modobrincadeira 1*') }, { quoted: msg });
    return true;
  }

  // ==================== 2. MINIGAMES COM CONTROLE DE SESSÃO ATIVA ====================
  if (cmd === 'forca') {
    if (sessaoJogoChat.has(from) && Date.now() - sessaoJogoChat.get(from).ts < 4 * 60 * 1000) {
      const sAt = sessaoJogoChat.get(from);
      await sock.sendMessage(from, { text: decorarNatal('⚠️ Partida já Ativa', `Já existe um jogo de *${sAt.tipo.toUpperCase()}* em andamento neste chat! Termine ele primeiro.`) }, { quoted: msg });
      return true;
    }
    const item = escolher(PALAVRAS_FORCA_V40);
    sessaoJogoChat.set(from, { tipo: 'forca', palavra: item.p, dica: item.d, usadas: new Set(), erros: 0, ts: Date.now() });
    const masc = [...item.p].map(() => '_').join(' ');
    await sock.sendMessage(from, {
      text: decorarNatal('🪢 Jogo da Forca · ViperBot', `💡 *Dica:* ${item.d}\n🔤 *Palavra:* \`${masc}\` _(${item.p.length} letras)_\n❤️ *Chances:* 6/6 😀\n\n💬 *Envie 1 letra OU a palavra inteira direto no chat!*`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'adivinhar') {
    if (sessaoJogoChat.has(from) && Date.now() - sessaoJogoChat.get(from).ts < 4 * 60 * 1000) {
      const sAt = sessaoJogoChat.get(from);
      await sock.sendMessage(from, { text: decorarNatal('⚠️ Partida já Ativa', `Já existe um jogo de *${sAt.tipo.toUpperCase()}* em andamento neste chat!`) }, { quoted: msg });
      return true;
    }
    const num = Math.floor(Math.random() * 100) + 1;
    sessaoJogoChat.set(from, { tipo: 'adivinhar', numero: num, tentativas: 0, ts: Date.now() });
    await sock.sendMessage(from, {
      text: decorarNatal('🔮 Adivinhe o Número (1 a 100)', `✦ Pensei num número secreto entre *1 e 100*!\n🎯 *Tentativas:* 7  │  🏆 *Prêmio:* +35 XP e +300 Golds\n\n💬 *Digite apenas o número no chat para chutar!*`)
    }, { quoted: msg });
    return true;
  }

  if (['duelo', 'aceitarduelo', 'recusarduelo'].includes(cmd)) {
    if (cmd === 'duelo') {
      if (!mentioned || alvoUnif === unif) {
        await sock.sendMessage(from, { text: decorarNatal('⚔️ Duelo no Grupo', 'Marque o oponente! Ex: *!duelo @amigo*') }, { quoted: msg });
        return true;
      }
      duelosPendentes.set(from, { p1: unif, p1Nome: nome, p2: alvoUnif, p2Nome: alvoNome, ts: Date.now() });
      await sock.sendMessage(from, {
        text: decorarNatal('⚔️ CONVITE DE DUELO!', `*${nome}* desafiou *${alvoNome}* para um duelo épico na arena!\n\n› *${alvoNome}*, responda com *!aceitarduelo* ou *!recusarduelo*!`),
        mentions: [sender, mentioned]
      }, { quoted: msg });
      return true;
    }
    const d = duelosPendentes.get(from);
    if (!d) { await sock.sendMessage(from, { text: decorarNatal('⚔️ Duelo', '◈ Nenhum convite de duelo pendente! Inicie com *!duelo @membro*.') }, { quoted: msg }); return true; }
    duelosPendentes.delete(from);
    if (cmd === 'recusarduelo') {
      await sock.sendMessage(from, { text: decorarNatal('⚔️ Duelo Recusado', `*${d.p2Nome}* preferiu manter a paz hoje!`) }, { quoted: msg });
      return true;
    }
    const p1Pts = Math.floor(Math.random() * 85) + 25;
    const p2Pts = Math.floor(Math.random() * 85) + 25;
    const win1 = p1Pts >= p2Pts;
    premiarXpGolds(from, win1 ? d.p1 : d.p2, win1 ? d.p1Nome : d.p2Nome, 30, 250);
    await sock.sendMessage(from, {
      text: decorarNatal('⚔️ RESULTADO DO DUELO!', `🔵 *${d.p1Nome}:* ${p1Pts} pts\n🟣 *${d.p2Nome}:* ${p2Pts} pts\n\n🏆 *VENCEDOR(A):* *${win1 ? d.p1Nome : d.p2Nome}* (+30 XP · +250 Golds)!`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'desafio' || cmd === 'verdadeoudesafio' || cmd === 'verdade') {
    const verdades = [
      'Qual foi a maior vergonha engraçada que você já passou?',
      'Qual música você escuta escondido(a) mas finge que não gosta?',
      'Quem deste grupo você escolheria como dupla num apocalipse?',
      'Qual mania estranha sua quase ninguém sabe?',
      'Já mandou mensagem no grupo errado e apagou em 1 segundo?'
    ];
    const desafios = [
      'Mande a 3ª figurinha dos seus recentes sem nenhum contexto!',
      'Escreva uma frase de 6 palavras usando só emojis pro chat adivinhar!',
      'Faça um elogio digno de novela mexicana para quem falou antes de você!',
      'Mande o nome da última música que você ouviu hoje!',
      'Responda as próximas 2 mensagens falando como um cavaleiro medieval!'
    ];
    if (cmd === 'verdade') {
      await sock.sendMessage(from, { text: decorarNatal(`🎯 Verdade para ${alvoNome}`, escolher(verdades)) }, { quoted: msg });
      return true;
    }
    if (cmd === 'desafio') {
      await sock.sendMessage(from, { text: decorarNatal(`🔥 Desafio para ${alvoNome}`, escolher(desafios)), mentions: mentioned ? [mentioned] : undefined }, { quoted: msg });
      return true;
    }
    const ehV = Math.random() < 0.5;
    await sock.sendMessage(from, { text: decorarNatal(ehV ? '🎯 VERDADE!' : '🔥 DESAFIO!', `${ehV ? escolher(verdades) : escolher(desafios)}`) }, { quoted: msg });
    return true;
  }

  // ==================== 3. 32 ANÁLISES DE PORCENTAGEM (0%–100% + CARDS FUTURÍSTICOS!) ====================
  if (ANALISES_V40[cmd]) {
    const info = ANALISES_V40[cmd];
    const pct = Math.floor(Math.random() * 101);
    const veredito = pct >= 90 ? 'NÍVEL LENDÁRIO ABSOLUTO!!' : pct >= 70 ? 'Mandando muito bem hoje!' : pct >= 45 ? 'Na média equilibrada!' : pct >= 20 ? 'Dá pra melhorar um pouquinho...' : 'Quase zerado hoje!';
    let avUrl = null;
    try { avUrl = await sock.profilePictureUrl(alvoJid, 'image'); } catch {}
    let card = null;
    try {
      card = await gerarCardAnaliseCyberV40({ titulo: info.tit, pct, nomeAlvo: alvoNome, veredito, avatarUrl: avUrl, cor1: info.cor1, cor2: info.cor2 });
    } catch {}
    const cap = decorarNatal(`📊 ${info.tit}`, `👤 *Alvo:* *${alvoNome}*\n📈 *Resultado:* *${pct}%*\n💬 _${veredito}_`);
    await sock.sendMessage(from, card ? { image: card, caption: cap, mentions: mentioned ? [mentioned] : undefined } : { text: cap, mentions: mentioned ? [mentioned] : undefined }, { quoted: msg });
    return true;
  }

  // ==================== 4. RANKINGS DE ZOEIRA (!rank feio/gostoso/gostosa/burro/genio/pobre/rico/gado/corno) ====================
  if (cmd === 'rank') {
    const sub = norm40(args[0] || '');
    const permitidos = {
      feio: 'Mais Feios (Zueira)', gostoso: 'Mais Charmosos', gostosa: 'Mais Charmosas',
      burro: 'Mais Distraídos', genio: 'Maiores Gênios', pobre: 'Mais Zerados',
      rico: 'Mais Ricos', gado: 'Mais Gados', corno: 'Mais Iludidos'
    };
    const tit = permitidos[sub] || (textoArg ? `Top ${textoArg.slice(0, 24)}` : 'Destaques do Grupo');
    let participantes = [];
    if (from.endsWith('@g.us')) {
      try {
        const meta = await sock.groupMetadata(from);
        participantes = (meta?.participants || []).map(p => p.id).filter(Boolean).sort(() => Math.random() - 0.5).slice(0, 5);
      } catch {}
    }
    const med = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣'];
    const linhas = participantes.length
      ? participantes.map((j, i) => `${med[i]} *${resolverNomeLimpo(j, 'Membro')}* — *${Math.floor(Math.random() * 41) + 60 - i * 8}%*`).join('\n')
      : `🥇 *${nome}* — *99%*\n🥈 *Mistério do Chat* — *84%*`;
    await sock.sendMessage(from, { text: decorarNatal(`🏆 Rank · ${tit}`, linhas), mentions: participantes }, { quoted: msg });
    return true;
  }

  // ==================== 5. RELACIONAMENTO EXTRAS (!relacionamento, !compatibilidade, !divorcio) ====================
  if (cmd === 'relacionamento' || cmd === 'compatibilidade' || cmd === 'divorcio') {
    if (cmd === 'divorcio') {
      const fdb = loadDB('familia_v23', {});
      if (fdb[unif]?.conjuge) {
        const ex = fdb[unif].conjuge;
        delete fdb[unif].conjuge;
        if (fdb[ex]) delete fdb[ex].conjuge;
        saveDB('familia_v23', fdb);
      }
      await sock.sendMessage(from, { text: decorarNatal('📜 Divórcio Assinado', `💔 *${nome}* encerrou oficialmente o casamento!`) }, { quoted: msg });
      return true;
    }
    let av1 = null, av2 = null;
    try { av1 = await sock.profilePictureUrl(sender, 'image'); } catch {}
    try { av2 = await sock.profilePictureUrl(alvoJid, 'image'); } catch {}
    const pct = Math.floor(Math.random() * 51) + 50;
    const card = await gerarCardTinderMatchV40({ nome1: nome, nome2: alvoNome, av1Url: av1, av2Url: av2, compat: pct });
    const cap = decorarNatal(cmd === 'compatibilidade' ? '📊 Compatibilidade do Casal' : '💞 Card do Relacionamento', `💑 *${nome}* + *${alvoNome}*\n❤️ *Afinidade:* *${pct}%*`);
    await sock.sendMessage(from, card ? { image: card, caption: cap, mentions: mentioned ? [sender, mentioned] : undefined } : { text: cap }, { quoted: msg });
    return true;
  }

  // ==================== 6. TINDER 2.0 GLOBAL (Privacidade, Consentimento, Foto, Matches & Denúncias!) ====================
  if (['rgtinder', 'tinder', 'tndr', 'tinderexplorar', 'curtir', 'amei', 'meutinder', 'curtidas', 'configtinder', 'tdenunciar', 'tinderprivacidade', 'tindernumero', 'tinderfoto', 'sairtinder'].includes(cmd)) {
    const tDb = loadDB('tinder_v40', { perfis: {}, banidosHash: [], denuncias: [] });
    if (!tDb.perfis) tDb.perfis = {};
    if (!Array.isArray(tDb.banidosHash)) tDb.banidosHash = [];
    if (!Array.isArray(tDb.denuncias)) tDb.denuncias = [];

    const meuHash = hashIdentificador(unif);
    if (tDb.banidosHash.includes(meuHash)) {
      await sock.sendMessage(from, { text: decorarNatal('🚫 Acesso Bloqueado · Tinder', 'Esta conta está permanentemente suspensa do Tinder Global por violação das regras.') }, { quoted: msg });
      return true;
    }

    if (cmd === 'rgtinder') {
      const partes = textoArg.split('|').map(x => x.trim());
      if (partes.length < 3 || norm40(partes[0]) !== 'aceitar') {
        await sock.sendMessage(from, {
          text: decorarNatal(
            '💘 Cadastro Tinder 2.0 Global',
            'Para criar seu perfil você precisa aceitar os termos (somente 18+, número oculto por padrão):\n\n' +
            '▸ *Formato:*\n*!rgtinder aceitar | Nick | Idade | Gênero | Interesse | Bio*\n' +
            '▸ *Exemplo:*\n*!rgtinder aceitar | Alex | 19 | Masc | Todos | Curto música e games*'
          )
        }, { quoted: msg });
        return true;
      }
      const nick = (partes[1] || nome).slice(0, 24);
      const idade = parseInt(partes[2], 10);
      if (isNaN(idade) || idade < 18 || idade > 99) {
        await sock.sendMessage(from, { text: decorarNatal('🔒 Restrição de Idade', 'O Tinder Global 2.0 é restrito para maiores de *18 anos*!') }, { quoted: msg });
        return true;
      }
      const genero = (partes[3] || 'Livre').slice(0, 16);
      const interesse = (partes[4] || 'Todos').slice(0, 16);
      const bio = (partes[5] || 'Procurando boas conversas!').slice(0, 110);
      const prev = tDb.perfis[unif];
      let avUrl = null;
      try { avUrl = await sock.profilePictureUrl(sender, 'image'); } catch {}

      tDb.perfis[unif] = {
        id: prev?.id || `TND-${Math.floor(1000 + Math.random() * 8999)}`,
        unif, hash: meuHash, nome: nick, idade, genero, interesse, bio,
        telefone: limparNumero(unif), mostrarNumero: false,
        likes: prev?.likes || 0, curtidosPor: prev?.curtidosPor || [], matches: prev?.matches || [],
        avatarUrl: avUrl, fotoPath: prev?.fotoPath || null, criadoEm: prev?.criadoEm || Date.now()
      };
      saveDB('tinder_v40', tDb);
      const card = await gerarCardTinderPerfilV40(tDb.perfis[unif]);
      const cap = decorarNatal('💘 Perfil Tinder 2.0 Criado!', `🆔 *ID:* \`${tDb.perfis[unif].id}\`\n🔒 *Privacidade:* Número oculto por padrão (*!tindernumero* para alterar)\n› Envie foto com *!tinderfoto* · Explore com *!tinder*!`);
      await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
      return true;
    }

    if (cmd === 'sairtinder') {
      delete tDb.perfis[unif];
      saveDB('tinder_v40', tDb);
      await sock.sendMessage(from, { text: decorarNatal('🚪 Saiu do Tinder', '✦ Seu perfil ativo foi removido do Tinder Global!') }, { quoted: msg });
      return true;
    }

    const meuP = tDb.perfis[unif];
    if (!meuP) {
      await sock.sendMessage(from, { text: decorarNatal('💘 Tinder 2.0', 'Você ainda não tem perfil!\n› Cadastre-se com: *!rgtinder aceitar | Nick | Idade | Gênero | Interesse | Bio*') }, { quoted: msg });
      return true;
    }

    if (cmd === 'meutinder') {
      const card = await gerarCardTinderPerfilV40(meuP);
      const cap = decorarNatal(`💘 Meu Tinder · ${meuP.id}`, `👤 *${meuP.nome}*, ${meuP.idade} │ ♥ *${meuP.likes}* curtidas │ ★ *${(meuP.matches || []).length}* matches\n🔒 *Telefone:* ${meuP.mostrarNumero ? 'Visível' : 'Oculto'} (*!tindernumero*)`);
      await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
      return true;
    }

    if (cmd === 'tindernumero' || cmd === 'tinderprivacidade') {
      meuP.mostrarNumero = !meuP.mostrarNumero;
      saveDB('tinder_v40', tDb);
      await sock.sendMessage(from, { text: decorarNatal('🔒 Privacidade Tinder', `✦ Seu número de telefone agora está *${meuP.mostrarNumero ? 'VISÍVEL' : 'OCULTO (Nickname apenas)'}* no seu perfil!`) }, { quoted: msg });
      return true;
    }

    if (cmd === 'tinderfoto') {
      const qImg = m?.imageMessage || qInfo?.quotedMessage?.imageMessage;
      if (!qImg) { await sock.sendMessage(from, { text: decorarNatal('📸 Foto Tinder', 'Envie ou responda uma foto com *!tinderfoto*!') }, { quoted: msg }); return true; }
      const stream = await downloadContentFromMessage(qImg, 'image');
      let buf = Buffer.from([]);
      for await (const c of stream) buf = Buffer.concat([buf, c]);
      const pFoto = path.join(TINDER_DIR, `${meuP.id}.jpg`);
      fs.writeFileSync(pFoto, buf);
      meuP.fotoPath = pFoto;
      saveDB('tinder_v40', tDb);
      await sock.sendMessage(from, { text: decorarNatal('📸 Foto Atualizada!', '✦ Sua nova foto do Tinder 2.0 foi salva! Veja em *!meutinder*.') }, { quoted: msg });
      return true;
    }

    if (cmd === 'configtinder') {
      const [campo, ...rest] = textoArg.split('|').map(x => x.trim());
      const val = rest.join(' | ');
      if (!campo || !val) {
        await sock.sendMessage(from, { text: decorarNatal('⚙️ Config Tinder', 'Use: *!configtinder bio | Nova bio* (campos: `nome`, `bio`, `genero`, `interesse`)') }, { quoted: msg });
        return true;
      }
      const cLow = norm40(campo);
      if (['nome', 'bio', 'genero', 'interesse'].includes(cLow)) { meuP[cLow] = val.slice(0, 110); saveDB('tinder_v40', tDb); }
      await sock.sendMessage(from, { text: decorarNatal('⚙️ Perfil Atualizado!', `✦ Campo *${cLow}* atualizado com sucesso!`) }, { quoted: msg });
      return true;
    }

    if (cmd === 'curtidas') {
      const nomes = (meuP.curtidosPor || []).slice(-10).map((uId, i) => `${i + 1}. ♥ *${tDb.perfis[uId]?.nome || 'Admirador'}*`).join('\n') || 'Ainda sem curtidas — capriche na foto com *!tinderfoto*!';
      await sock.sendMessage(from, { text: decorarNatal(`👍 Suas Curtidas (${meuP.likes})`, nomes) }, { quoted: msg });
      return true;
    }

    if (cmd === 'tdenunciar') {
      const ult = ultimoPerfilVisto.get(`${from}:${unif}`);
      if (!ult) { await sock.sendMessage(from, { text: decorarNatal('🚨 Denunciar Perfil', 'Veja um perfil primeiro com *!tinder* para poder denunciar!') }, { quoted: msg }); return true; }
      const jaDen = tDb.denuncias.some(d => d.por === unif && d.alvoId === ult.id);
      if (jaDen) { await sock.sendMessage(from, { text: decorarNatal('🚨 Denúncia', '◈ Você já registrou uma denúncia para este perfil!') }, { quoted: msg }); return true; }
      const motivo = textoArg || 'Perfil falso / conteúdo impróprio';
      tDb.denuncias.push({ por: unif, alvoId: ult.id, alvoUnif: ult.unif, motivo: motivo.slice(0, 120), em: new Date().toLocaleString('pt-BR') });
      saveDB('tinder_v40', tDb);
      await sock.sendMessage(from, { text: decorarNatal('🚨 Denúncia Registrada!', `✦ O perfil *${ult.nome}* (\`${ult.id}\`) foi encaminhado para auditoria.\n⚠️ _Denúncias falsas podem gerar punição._`) }, { quoted: msg });
      return true;
    }

    if (cmd === 'curtir' || cmd === 'amei') {
      const ult = ultimoPerfilVisto.get(`${from}:${unif}`);
      const alvoKey = mentioned ? resolverJidUnificado(mentioned) : ult?.unif;
      const pAlvo = alvoKey ? tDb.perfis[alvoKey] : null;
      if (!pAlvo || pAlvo.unif === unif) {
        await sock.sendMessage(from, { text: decorarNatal('♥ Curtir', 'Explore um perfil primeiro com *!tinder* e depois mande *!curtir* (ou *!amei*)!') }, { quoted: msg });
        return true;
      }
      if (!Array.isArray(pAlvo.curtidosPor)) pAlvo.curtidosPor = [];
      if (!pAlvo.curtidosPor.includes(unif)) {
        pAlvo.curtidosPor.push(unif);
        pAlvo.likes = (pAlvo.likes || 0) + (cmd === 'amei' ? 2 : 1);
      }
      // Checa MATCH mútuo!
      const ehMatch = Array.isArray(meuP.curtidosPor) && meuP.curtidosPor.includes(pAlvo.unif);
      if (ehMatch) {
        if (!meuP.matches.includes(pAlvo.unif)) meuP.matches.push(pAlvo.unif);
        if (!pAlvo.matches.includes(unif)) pAlvo.matches.push(unif);
        saveDB('tinder_v40', tDb);
        const cardM = await gerarCardTinderMatchV40({ nome1: meuP.nome, nome2: pAlvo.nome, av1Url: meuP.avatarUrl, av2Url: pAlvo.avatarUrl, compat: Math.floor(Math.random() * 15) + 85 });
        const capM = decorarNatal('💘 DEU MATCH NO TINDER!!', `🔥 *${meuP.nome}* e *${pAlvo.nome}* se curtiram mutuamente!!`);
        await sock.sendMessage(from, cardM ? { image: cardM, caption: capM } : { text: capM }, { quoted: msg });
        return true;
      }
      saveDB('tinder_v40', tDb);
      await sock.sendMessage(from, { text: decorarNatal(cmd === 'amei' ? '🔥 Super Like Enviado!' : '♥ Curtida Enviada!', `✦ Você curtiu *${pAlvo.nome}* (\`${pAlvo.id}\`)! Se curtir de volta, dá *MATCH*!`) }, { quoted: msg });
      return true;
    }

    // !tinder / !tndr / !tinderexplorar
    const candidatos = Object.values(tDb.perfis).filter(p => p.unif !== unif);
    if (!candidatos.length) {
      await sock.sendMessage(from, { text: decorarNatal('💘 Tinder 2.0 Global', 'Ainda não há outros perfis cadastrados! Convide amigos para se registrarem com *!rgtinder*!') }, { quoted: msg });
      return true;
    }
    const pick = escolher(candidatos);
    ultimoPerfilVisto.set(`${from}:${unif}`, { id: pick.id, unif: pick.unif, nome: pick.nome });
    const card = await gerarCardTinderPerfilV40(pick);
    const cap = decorarNatal(`💘 ${pick.nome}, ${pick.idade} · ${pick.id}`, `💬 _"${pick.bio}"_\n› Curta com *!curtir* / *!amei* · Próximo: *!tinder* · Denunciar: *!tdenunciar*`);
    await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = {
  handleBrincadeirasProV40,
  detectarRespostaBrincadeirasV40,
  modoBrincadeiraAtivo,
  ALL_BRINCADEIRAS_PRO_V40_COMMANDS
};
