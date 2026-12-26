const fs = require('fs');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');
const { resolverJidUnificado, resolverNomeLimpo } = require('../utils/jidResolver');
const { baixarMidiaRapido, criarStickerRapido, garantirJpegValido } = require('../utils/mediaEngine');
const { sintetizarVozPersonagemBR } = require('../utils/voiceAIV38');
const { svgToPng, escRich } = require('../utils/graphics');
const {
  MOODS_ORDEM,
  SLOT_PARA_MOOD,
  salvarReacaoCustomKwami,
  gerarFotoReacaoKwamiV58
} = require('../utils/kwamiReacoesV58');
const floptokData = require('../data/floptok_interativo_v58.json');

const ALL_KWAMI_INTERATIVO_V58_COMMANDS = [
  'apelidokwami', 'apelidoskwami', 'removerapelidokwami',
  'rankkwamis', 'rankidadekwamis', 'rankfloptok',
  'kwamimemes', 'floptok', 'setreacaokwami', 'verreacoeskwami',
  'ideiaskwami', 'kwamiinterativo'
];

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

// =========================================================================
// 1. SISTEMA DE APELIDOS PERSONALIZADOS PARA KWAMIS (VIA CHAT OU COMANDO!)
// =========================================================================
function chaveApelido(userId, kwamiId) {
  const unif = resolverJidUnificado(userId) || userId;
  return `${unif}::${String(kwamiId || '').toLowerCase().trim()}`;
}

function obterApelidosKwami(userId, kwamiId) {
  const db = loadDB('kwami_apelidos_v58', {});
  const k = chaveApelido(userId, kwamiId);
  const lista = Array.isArray(db[k]) ? db[k] : [];
  return lista.filter(Boolean);
}

function salvarApelidoKwami(userId, kwamiId, apelidoRaw) {
  const limpo = String(apelidoRaw || '')
    .replace(/["'“”?!.,:;()[\]{}]/g, '')
    .replace(/\b(okay|ok|ta|tá|beleza|blz|sim|pfv|por favor)\b/gi, '')
    .trim()
    .slice(0, 22);
  const n = norm(limpo).replace(/[^a-z0-9]/g, '');
  if (!n || n.length < 2) return null;

  const db = loadDB('kwami_apelidos_v58', {});
  const k = chaveApelido(userId, kwamiId);
  const atual = Array.isArray(db[k]) ? db[k] : [];
  if (!atual.some(a => norm(a).replace(/[^a-z0-9]/g, '') === n)) {
    atual.push(limpo);
  }
  db[k] = atual.slice(-5); // Até 5 apelidos ativos por Kwami!
  saveDB('kwami_apelidos_v58', db);
  return limpo;
}

function removerApelidoKwami(userId, kwamiId, apelidoRaw) {
  const alvo = norm(apelidoRaw).replace(/[^a-z0-9]/g, '');
  if (!alvo) return false;
  const db = loadDB('kwami_apelidos_v58', {});
  const k = chaveApelido(userId, kwamiId);
  const atual = Array.isArray(db[k]) ? db[k] : [];
  const filtrada = atual.filter(a => norm(a).replace(/[^a-z0-9]/g, '') !== alvo);
  if (filtrada.length === atual.length) return false;
  db[k] = filtrada;
  saveDB('kwami_apelidos_v58', db);
  return true;
}

/**
 * Detecta se o portador está dando um apelido ao Kwami em conversa natural:
 * Ex: "Orikko eu vou te apelidar de Ori okay?" / "Sass posso te chamar de Sassinho?" / "Manno'li seu apelido agora é Manno"
 */
function detectarPedidoApelidoNatural(texto) {
  const s = String(texto || '').trim();
  const padroes = [
    /(?:vou te apelidar de|te apelidei de|te apelidar de|seu apelido (?:agora )?(?:[eé]|eh|vai ser)|te dar o apelido de|apelido novo[:\s]+)\s*["'“”]?([A-Za-zÀ-ÿ0-9'_-]{2,22})["'“”]?/i,
    /(?:vou te chamar de|posso te chamar de|te batizei de|agora (?:voce|você|vc) (?:se chama|[eé]))\s*["'“”]?([A-Za-zÀ-ÿ0-9'_-]{2,22})["'“”]?/i
  ];
  for (const rx of padroes) {
    const m = s.match(rx);
    if (m && m[1]) {
      const cand = m[1].trim();
      if (!/^(voce|vc|kwami|meu|minha|ele|ela|um|uma|aqui|agora|assim)$/i.test(norm(cand))) {
        return cand;
      }
    }
  }
  return null;
}

// =========================================================================
// 2. DETECTORES DE AÇÕES INTERATIVAS NATURAIS NA CONVERSA COM O KWAMI!
// =========================================================================
function detectarPedidoMusicaNatural(texto, kwNome = '') {
  const s = String(texto || '').trim();
  const low = norm(s);
  if (!/\b(toca|tocar|canta|cantar|musica|som|caixa de som|bota pra tocar|coloca pra tocar|quadradinho)\b/.test(low)) {
    return null;
  }
  // Remove nome do Kwami do começo
  const esc = String(kwNome || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/['’`]/g, "['’`]?");
  const semKw = s.replace(new RegExp(`^\\s*(?:ei|oi|fala)?[,!\\s]*${esc}[,!?:\\s]*`, 'i'), '').trim();

  const padroes = [
    /(?:toca|tocar|canta|cantar|coloca|bota|poe|põe|solta)\s+(?:a\s+m[uú]sica\s+|o\s+som\s+|um\s+pouco\s+de\s+|na\s+caixa\s+de\s+som\s+)?["'“”]?([^"'“”?!\n]{2,60})["'“”]?/i,
    /(?:m[uú]sica|som)\s+["'“”]([^"'“”]{2,60})["'“”]/i
  ];
  for (const rx of padroes) {
    const m = semKw.match(rx);
    if (m && m[1]) {
      let query = m[1]
        .replace(/\b(na caixa de som|pra tocar|para tocar|pra mim|para mim|pro grupo|por favor|pfv|pf|e mete um quadradinho|e faz quadradinho|com quadradinho|a[ií]|agora)\b/gi, '')
        .replace(/[?!.,]+$/g, '')
        .trim();
      if (query.length >= 2 && !/^(uma|um|algo|alguma|coisa|pra|aqui|la|ela|ele)$/i.test(norm(query))) {
        return query;
      }
    }
  }
  // Se pediu "bota um pagode / funk / música animada na caixa de som" sem nome específico
  if (/\b(caixa de som|quadradinho)\b/.test(low)) {
    return /pagode/.test(low) ? 'pagode animado churrasco' : (/funk/.test(low) ? 'funk melody animado' : 'Evidências Chitãozinho e Xororó');
  }
  return null;
}

function detectarIntencoesExtrasKwami(texto) {
  const low = norm(texto);
  return {
    querAudio: /\b(manda (um )?audio|fala (por |no )?audio|manda (um )?voice|quero ouvir sua voz|fala comigo por voz|em audio)\b/.test(low),
    querEnquete: /\b(faz uma enquete|cria uma enquete|cria uma votacao|faz uma votacao|manda uma enquete|manda um eu nunca|verdade ou desafio)\b/.test(low),
    querFigurinha: /\b(manda (uma )?figurinha|faz (uma )?figurinha|manda (um )?sticker|faz (um )?brat|manda (um )?brat|manda (um )?meme)\b/.test(low),
    querDado: /\b(gira (um )?dado|rola (um )?dado|joga (um )?dado|cara ou coroa|escolhe um numero|sorteia um numero)\b/.test(low),
    querSortearMembro: /\b(escolhe alguem|sorteia alguem|quem do grupo)\b/.test(low),
    alimentando: /\b(toma (um |uma )?(churrasco|milho|cookie|queijo|camembert|nectar|caipirinha|maca|uva|cenoura|comida|lanche|mel|bolo|manga|doce|biscoito|agua|cha)|come (isso|aqui|um|uma)|trouxe comida|trouxe churrasco|trouxe queijo)\b/.test(low)
  };
}

/**
 * Executa TODAS as ações interativas reais (música MP3, voz PTT, enquete nativa, figurinha Brat/Reação, dado/sorteio, alimentação!)
 * logo após o Kwami enviar sua placa!
 */
async function executarAcoesInterativasKwamiPosFala({ sock, from, msg, sender, kw, falaKwami, textoUsuario, musicaPedida, mood }) {
  const extras = detectarIntencoesExtrasKwami(textoUsuario);
  const low = norm(textoUsuario);

  // 1. MODO DJ CAIXA DE SOM + MÚSICA COMPLETA EM MP3!
  if (musicaPedida) {
    try {
      await sock.sendMessage(from, { react: { text: '🔊', key: msg.key } }).catch(() => {});
      const dl = await baixarMidiaRapido(musicaPedida, 'mp3');
      if (dl?.buffer && dl.buffer.length > 4000) {
        await sock.sendMessage(from, {
          audio: dl.buffer,
          mimetype: 'audio/mpeg',
          ptt: false,
          fileName: `${(dl.titulo || musicaPedida).replace(/[^\w\s-]/g, '').slice(0, 40)}.mp3`
        }, { quoted: msg });
      }
    } catch (e) {
      console.log(`⚠️ [KWAMI DJ ${kw.nome}] Não foi possível baixar "${musicaPedida}":`, e?.message || e);
    }
  }

  // 2. MODO VOZ REAL (PTT) DO KWAMI!
  if (extras.querAudio && falaKwami) {
    try {
      const vozMap = {
        tikki: 'marinette', mannoli: 'marinette', daizzi: 'marinette', mullo: 'marinette',
        plagg: 'adrien', trixx: 'adrien', xuppu: 'adrien',
        sass: 'luka', wayzz: 'luka', longg: 'luka',
        orikko: 'luka', roarr: 'alya', pollen: 'chloe', kaalki: 'chloe'
      };
      const perfilVoz = vozMap[kw.id] || 'luka';
      const falaLimpaVoz = String(falaKwami).replace(/[*_~`]/g, '').replace(/[^\p{L}\p{N}\s,.!?-]/gu, '').slice(0, 260);
      if (falaLimpaVoz.length >= 3) {
        const resVoz = await sintetizarVozPersonagemBR(perfilVoz, falaLimpaVoz);
        if (resVoz?.buffer && resVoz.buffer.length > 1000) {
          await sock.sendMessage(from, {
            audio: resVoz.buffer,
            mimetype: resVoz.mimetype || 'audio/ogg; codecs=opus',
            ptt: true
          }, { quoted: msg });
        }
      }
    } catch (e) {
      console.log(`⚠️ [KWAMI VOZ ${kw.nome}]:`, e?.message || e);
    }
  }

  // 3. ENQUETE NATIVA CRIADA PELO PRÓPRIO KWAMI!
  if (extras.querEnquete) {
    try {
      if (/\beu nunca\b/.test(low)) {
        await sock.sendMessage(from, {
          poll: {
            name: `${kw.nome} pergunta · 🙈 Eu nunca fingi que não vi mensagem no grupo!`,
            values: ['🙋 Eu já!', '😇 Eu nunca!', '💅 Falei, tô leve!'],
            selectableCount: 1
          }
        }, { quoted: msg });
      } else if (/verdade ou desafio/.test(low)) {
        await sock.sendMessage(from, {
          poll: {
            name: `${kw.nome} puxou · 🎭 Verdade ou Desafio no grupo!`,
            values: ['🎯 Verdade (!verdade)', '🔥 Desafio (!desafio)', '💅 Só assistindo o caos'],
            selectableCount: 1
          }
        }, { quoted: msg });
      } else {
        const mTema = textoUsuario.match(/(?:enquete|votacao|votação)\s+(?:sobre|de)?\s*([^?!.\n]{3,65})/i);
        const temaE = mTema ? mTema[1].trim() : `Quem manda mais aqui na house?`;
        await sock.sendMessage(from, {
          poll: {
            name: `🗳️ Enquete do(a) ${kw.nome}: ${temaE}`,
            values: ['✅ Com certeza, serviu demais!', '❌ Jamais, menos bem menos', '💅 Querendo ou não, depende'],
            selectableCount: 1
          }
        }, { quoted: msg });
      }
    } catch {}
  }

  // 4. FIGURINHA / BRAT ESPONTÂNEA DO KWAMI!
  if (extras.querFigurinha) {
    try {
      const querBrat = /\bbrat\b/.test(low);
      let webp = null;
      if (querBrat) {
        const fraseB = String(falaKwami || 'falei to leve').replace(/[*_~`"]/g, '').slice(0, 38).toLowerCase();
        const svgB = `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" fill="#8ACE00"/><text x="26" y="120" fill="#000000" font-family="DejaVu Sans, Arial, sans-serif" font-size="68">${escRich(fraseB.slice(0, 14))}</text><text x="26" y="210" fill="#000000" font-family="DejaVu Sans, Arial, sans-serif" font-size="68">${escRich(fraseB.slice(14, 28))}</text><text x="26" y="300" fill="#000000" font-family="DejaVu Sans, Arial, sans-serif" font-size="68">${escRich(fraseB.slice(28, 42))}</text></svg>`;
        const pngB = svgToPng(svgB, { natal: false });
        if (pngB) webp = await criarStickerRapido(pngB, { ext: 'png', packname: `${kw.nome} · Floptok`, author: 'ViperBot' });
      } else {
        const reac = gerarFotoReacaoKwamiV58(kw.id, mood || 'deboche');
        if (reac?.path && fs.existsSync(reac.path)) {
          webp = await criarStickerRapido(fs.readFileSync(reac.path), { ext: 'png', packname: `${kw.nome} · Reação`, author: 'ViperBot' });
        }
      }
      if (webp) await sock.sendMessage(from, { sticker: webp }, { quoted: msg });
    } catch {}
  }

  // 5. DADO / CARA OU COROA / SORTEIO REAL DE MEMBRO DO GRUPO!
  if (extras.querDado) {
    try {
      const resTxt = /cara ou coroa/.test(low)
        ? `🪙 *${kw.nome} jogou a moeda:* deu *${Math.random() < 0.5 ? 'CARA 👑' : 'COROA ✨'}*!`
        : `🎲 *${kw.nome} girou o dado:* caiu *${Math.floor(Math.random() * 20) + 1}* (D20)!`;
      await sock.sendMessage(from, { text: resTxt }, { quoted: msg });
    } catch {}
  }

  if (extras.querSortearMembro && from.endsWith('@g.us')) {
    try {
      const meta = await sock.groupMetadata(from);
      const parts = (meta?.participants || []).map(p => p.id).filter(Boolean);
      if (parts.length) {
        const pick = escolher(parts);
        const nmPick = resolverNomeLimpo(pick, 'Membro');
        await sock.sendMessage(from, {
          text: `✨ *${kw.nome} apontou o dedinho mágico para:* @${pick.split('@')[0]} (*${nmPick}*)! 💅`,
          mentions: [pick]
        }, { quoted: msg });
      }
    } catch {}
  }

  // 6. ALIMENTAR NATURALMENTE PELO CHAT (ZERA FOME + SOBE VÍNCULO!)
  if (extras.alimentando) {
    try {
      const kdb = loadDB('kwamis_users', {});
      const unif = resolverJidUnificado(sender) || sender;
      if (kdb[unif]) {
        kdb[unif].fome = 0;
        kdb[unif].saciedade = 100;
        kdb[unif].alimentadoNoDia = new Date().toISOString().slice(0, 10);
        kdb[unif].vinculo = Math.min(100, Number(kdb[unif].vinculo ?? 55) + 3);
        saveDB('kwamis_users', kdb);
      }
      await sock.sendMessage(from, { react: { text: '😋', key: msg.key } }).catch(() => {});
    } catch {}
  }
}

// =========================================================================
// 3. COMANDOS DEDICADOS v58 (!apelidokwami, !rankkwamis, !rankfloptok, !kwamimemes, !setreacaokwami, !ideiaskwami)
// =========================================================================
async function extrairImgMsg(msg) {
  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const q = m?.extendedTextMessage?.contextInfo?.quotedMessage || m?.imageMessage?.contextInfo?.quotedMessage;
  const qU = q?.ephemeralMessage?.message || q;
  for (const f of [m, qU].filter(Boolean)) {
    if (f.imageMessage) {
      const stream = await downloadContentFromMessage(f.imageMessage, 'image');
      let buf = Buffer.from([]);
      for await (const ch of stream) buf = Buffer.concat([buf, ch]);
      if (buf.length > 200) {
        const ok = await garantirJpegValido(buf);
        return ok?.buffer || buf;
      }
    }
  }
  return null;
}

async function handleKwamiInterativoV58(cmd, ctx) {
  if (!ALL_KWAMI_INTERATIVO_V58_COMMANDS.includes(cmd)) return false;

  const { sock, from, msg, sender, pushName, args } = ctx;
  const textoArg = args.join(' ').trim();
  const { getIdentidade } = require('./identidadeMiraculous');
  const ident = getIdentidade(sender, pushName, from);
  const kwId = ident?.kwamiId || 'sass';

  // 1. APELIDOS (!apelidokwami / !apelidoskwami / !removerapelidokwami)
  if (cmd === 'apelidokwami') {
    if (!textoArg) {
      await sock.sendMessage(from, {
        text: decorarNatal('🏷️ Apelidar seu Kwami', `Dê um apelido fofo ou icônico pro seu Kwami (*${kwId}*)!\n▸ Ex: *!apelidokwami Ori*\n▸ Ou simplesmente fale no chat normal: *"Orikko eu vou te apelidar de Ori okay?"*\n› Ele passa a responder pelos dois nomes!`)
      }, { quoted: msg });
      return true;
    }
    const salvo = salvarApelidoKwami(sender, kwId, textoArg);
    if (!salvo) {
      await sock.sendMessage(from, { text: decorarNatal('🏷️ Apelido Inválido', 'Use um apelido com pelo menos 2 letras! Ex: *!apelidokwami Ori*') }, { quoted: msg });
      return true;
    }
    await sock.sendMessage(from, {
      text: decorarNatal('🏷️ Apelido Salvo no Supabase!', `✨ Agora seu Kwami (*${kwId}*) também atende pelo apelido *${salvo}*!\n› Pode chamar no chat tanto pelo nome oficial quanto por *${salvo}*!`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'apelidoskwami') {
    const lista = obterApelidosKwami(sender, kwId);
    const txt = lista.length
      ? `✨ Apelidos ativos para *${kwId}*:\n` + lista.map((a, i) => `${i + 1}. *${a}*`).join('\n') + `\n\n› Remover: *!removerapelidokwami <apelido>*`
      : `Nenhum apelido salvo para *${kwId}* ainda!\n› Crie um falando no chat *"${kwId}, vou te apelidar de ..."* ou com *!apelidokwami <nome>*!`;
    await sock.sendMessage(from, { text: decorarNatal('🏷️ Meus Apelidos de Kwami', txt) }, { quoted: msg });
    return true;
  }

  if (cmd === 'removerapelidokwami') {
    const ok = removerApelidoKwami(sender, kwId, textoArg);
    await sock.sendMessage(from, {
      text: decorarNatal('🏷️ Remover Apelido', ok ? `✅ Apelido *${textoArg}* removido de *${kwId}*!` : `Não encontrei o apelido *"${textoArg}"* para *${kwId}*.`)
    }, { quoted: msg });
    return true;
  }

  // 2. RANKING DE PERSONALIDADE MAIS VELHA DOS KWAMIS (!rankkwamis / !rankidadekwamis)
  if (cmd === 'rankkwamis' || cmd === 'rankidadekwamis') {
    const linhas = (floptokData.ranking_personalidade_velha || []).map(r =>
      `*${r.pos}º* ${r.emoji} *${r.nome}* — _${r.idade}_\n   ↳ ${r.vibe}`
    ).join('\n\n');
    await sock.sendMessage(from, {
      text: decorarNatal('⏳ Ranking dos Kwamis · Alma Mais Velha', linhas)
    }, { quoted: msg });
    return true;
  }

  // 3. RANKING FLOPTOK DOS KWAMIS (!rankfloptok)
  if (cmd === 'rankfloptok') {
    const linhas = (floptokData.ranking_floptok_kwamis || []).map(r =>
      `*${r.pos}º* ${r.emoji} *${r.nome}* · _${r.nivel}_\n   ↳ 💅 ${r.titulo}`
    ).join('\n\n');
    await sock.sendMessage(from, {
      text: decorarNatal('💅 Ranking Floptok & Tumblr dos Kwamis', linhas)
    }, { quoted: msg });
    return true;
  }

  // 4. MEMES FLOPTOK BR (!kwamimemes / !floptok)
  if (cmd === 'kwamimemes' || cmd === 'floptok') {
    const icones = floptokData.icones_floptok || {};
    const filtro = norm(textoArg);
    let escolhido = null;
    if (filtro) {
      escolhido = Object.entries(icones).find(([k, v]) => norm(k).includes(filtro) || norm(v.nome).includes(filtro));
    }
    if (escolhido) {
      const [, obj] = escolhido;
      const lista = obj.memes.map((m, i) => `${i + 1}. _"${m}"_`).join('\n');
      await sock.sendMessage(from, { text: decorarNatal(`💅 Memes Floptok · ${obj.nome}`, lista) }, { quoted: msg });
      return true;
    }
    const chaves = Object.keys(icones);
    const amostra = chaves.slice(0, 10).map(k => {
      const o = icones[k];
      return `✨ *${o.nome}:* _"${escolher(o.memes)}"_`;
    }).join('\n');
    await sock.sendMessage(from, {
      text: decorarNatal('💅 Acervo Floptok BR dos Kwamis (180+ Memes)', `${amostra}\n\n💡 Veja todos de um ícone: *!floptok malevola*, *!floptok ygona*, *!floptok afonsinha*, *!floptok kylie*, *!floptok ray*, *!floptok luana*, *!floptok maria*!`)
    }, { quoted: msg });
    return true;
  }

  // 5. PERSONALIZAR OU VER AS 5 REAÇÕES ÚNICAS DE UM KWAMI (!setreacaokwami / !verreacoeskwami)
  if (cmd === 'setreacaokwami') {
    const alvoKw = (args[0] || kwId).toLowerCase().replace(/[^a-z0-9]/g, '');
    const slotArg = args[1] || '1';
    const imgBuf = await extrairImgMsg(msg).catch(() => null);
    if (!imgBuf) {
      await sock.sendMessage(from, {
        text: decorarNatal('📸 Definir Reação do Kwami (5 Slots)', `Envie ou *responda uma foto* com:\n*!setreacaokwami <kwami> <1..5>*\n\n1 = Feliz ✨ · 2 = Deboche Floptok 💅 · 3 = Tumblr Kylie Gui ☀️ · 4 = Bravo/Fecho 💢 · 5 = DJ Música 🔊\n› Ex: *!setreacaokwami orikko 2*`)
      }, { quoted: msg });
      return true;
    }
    const res = salvarReacaoCustomKwami(alvoKw, slotArg, imgBuf);
    await sock.sendMessage(from, {
      text: decorarNatal('📸 Reação Personalizada Salva!', `✅ Foto salva no slot *${res.slot} (${res.mood.toUpperCase()})* do Kwami *${res.id.toUpperCase()}*!\n› Sempre que ele responder nesse humor, vai usar essa foto!`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'verreacoeskwami') {
    const alvoKw = (args[0] || kwId).toLowerCase().replace(/[^a-z0-9]/g, '');
    const moodArg = args[1] || escolher(MOODS_ORDEM);
    const reac = gerarFotoReacaoKwamiV58(alvoKw, moodArg);
    const cap = decorarNatal(
      `📸 5 Reações de ${alvoKw.toUpperCase()}`,
      `Preview atual: *${(reac?.mood || moodArg).toUpperCase()}*\n\n1️⃣ *feliz* · 2️⃣ *deboche* · 3️⃣ *tumblr* · 4️⃣ *bravo* · 5️⃣ *musica*\n› Ver outra: *!verreacoeskwami ${alvoKw} deboche*\n› Trocar foto de um slot: responda uma imagem com *!setreacaokwami ${alvoKw} 2*!`
    );
    if (reac?.path && fs.existsSync(reac.path)) {
      await sock.sendMessage(from, { image: fs.readFileSync(reac.path), caption: cap }, { quoted: msg });
    } else {
      await sock.sendMessage(from, { text: cap }, { quoted: msg });
    }
    return true;
  }

  // 6. GUIA DE TUDO QUE OS KWAMIS FAZEM INTERATIVAMENTE (!ideiaskwami / !kwamiinterativo)
  if (cmd === 'ideiaskwami' || cmd === 'kwamiinterativo') {
    const lista = (floptokData.acoes_interativas_catalogo || []).join('\n\n');
    await sock.sendMessage(from, {
      text: decorarNatal('✨ Guia Interativo dos Kwamis v58', `${lista}\n\n🏆 *Rankings:* *!rankkwamis* · *!rankfloptok* · *!floptok*`)
    }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = {
  ALL_KWAMI_INTERATIVO_V58_COMMANDS,
  handleKwamiInterativoV58,
  obterApelidosKwami,
  salvarApelidoKwami,
  removerApelidoKwami,
  detectarPedidoApelidoNatural,
  detectarPedidoMusicaNatural,
  executarAcoesInterativasKwamiPosFala
};
