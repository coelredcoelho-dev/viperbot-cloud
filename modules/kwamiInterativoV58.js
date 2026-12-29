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
  gerarFotoReacaoKwamiV58,
  listarTodasReacoesKwami
} = require('../utils/kwamiReacoesV58');
const floptokData = require('../data/floptok_interativo_v58.json');

const ALL_KWAMI_INTERATIVO_V58_COMMANDS = [
  // Apelidos
  'apelidokwami', 'apelidoskwami', 'removerapelidokwami',
  // Aprendizado com o Portador (sem mudar personalidade!)
  'ensinarkwami', 'memoriakwami', 'oqueaprendeu', 'esquecermemoria', 'resetaprendizado',
  // Personalidade Fixa -> Mudança Explícita + Reset de Segurança!
  'mudarpersonalidade', 'personalidadekwami', 'editarperfilkwami',
  'resetpersonalidade', 'resetarpersonalidade', 'voltarpersonalidade', 'personalidadepadrao',
  // Rankings, Floptok & 5 Reações
  'rankkwamis', 'rankidadekwamis', 'rankfloptok',
  'kwamimemes', 'floptok', 'setreacaokwami', 'verreacoeskwami',
  'ideiaskwami', 'kwamiinterativo'
];

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

function chaveUserKwami(userId, kwamiId) {
  const unif = resolverJidUnificado(userId) || userId;
  return `${unif}::${String(kwamiId || '').toLowerCase().trim()}`;
}

// =========================================================================
// 1. APELIDOS PERSONALIZADOS DOS KWAMIS
// =========================================================================
function obterApelidosKwami(userId, kwamiId) {
  const db = loadDB('kwami_apelidos_v58', {});
  const lista = db[chaveUserKwami(userId, kwamiId)];
  return Array.isArray(lista) ? lista.filter(Boolean) : [];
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
  const k = chaveUserKwami(userId, kwamiId);
  const atual = Array.isArray(db[k]) ? db[k] : [];
  if (!atual.some(a => norm(a).replace(/[^a-z0-9]/g, '') === n)) {
    atual.push(limpo);
  }
  db[k] = atual.slice(-5);
  saveDB('kwami_apelidos_v58', db);
  return limpo;
}

function removerApelidoKwami(userId, kwamiId, apelidoRaw) {
  const alvo = norm(apelidoRaw).replace(/[^a-z0-9]/g, '');
  if (!alvo) return false;
  const db = loadDB('kwami_apelidos_v58', {});
  const k = chaveUserKwami(userId, kwamiId);
  const atual = Array.isArray(db[k]) ? db[k] : [];
  const filtrada = atual.filter(a => norm(a).replace(/[^a-z0-9]/g, '') !== alvo);
  if (filtrada.length === atual.length) return false;
  db[k] = filtrada;
  saveDB('kwami_apelidos_v58', db);
  return true;
}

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
// 2. SISTEMA DE APRENDIZADO CONTÍNUO COM O PORTADOR (SEM MUDAR PERSONALIDADE!)
// =========================================================================
function obterAprendizadosPortador(userId, kwamiId) {
  const db = loadDB('kwami_aprendizado_portador_v59', {});
  const arr = db[chaveUserKwami(userId, kwamiId)];
  return Array.isArray(arr) ? arr.filter(Boolean) : [];
}

function salvarAprendizadoPortador(userId, kwamiId, fatoRaw) {
  const fato = String(fatoRaw || '').replace(/\s+/g, ' ').trim().slice(0, 140);
  if (fato.length < 4) return null;
  const db = loadDB('kwami_aprendizado_portador_v59', {});
  const k = chaveUserKwami(userId, kwamiId);
  const atual = Array.isArray(db[k]) ? db[k] : [];
  const fNorm = norm(fato);
  if (!atual.some(x => norm(x) === fNorm || norm(x).includes(fNorm))) {
    atual.push(fato);
  }
  db[k] = atual.slice(-25); // Até 25 memórias pessoais por portador+Kwami!
  saveDB('kwami_aprendizado_portador_v59', db);
  return fato;
}

function removerAprendizadoPortador(userId, kwamiId, alvoRaw) {
  const db = loadDB('kwami_aprendizado_portador_v59', {});
  const k = chaveUserKwami(userId, kwamiId);
  const atual = Array.isArray(db[k]) ? db[k] : [];
  if (!atual.length) return false;
  const num = Number(alvoRaw);
  if (!isNaN(num) && num >= 1 && num <= atual.length) {
    atual.splice(num - 1, 1);
    db[k] = atual;
    saveDB('kwami_aprendizado_portador_v59', db);
    return true;
  }
  const nAlvo = norm(alvoRaw);
  const filt = atual.filter(x => !norm(x).includes(nAlvo));
  if (filt.length === atual.length) return false;
  db[k] = filt;
  saveDB('kwami_aprendizado_portador_v59', db);
  return true;
}

function resetarAprendizadoPortador(userId, kwamiId) {
  const db = loadDB('kwami_aprendizado_portador_v59', {});
  const k = chaveUserKwami(userId, kwamiId);
  delete db[k];
  saveDB('kwami_aprendizado_portador_v59', db);
}

/**
 * Aprende automaticamente fatos/gostos que o portador revela durante a conversa normal
 * (NUNCA altera a personalidade do Kwami — só guarda memórias sobre o portador!).
 */
function extrairAprendizadoNatural(texto) {
  const s = String(texto || '').trim();
  if (s.length < 8 || s.includes('?')) return null;

  // Pedido explícito de memória: "lembra que ...", "não esquece que ...", "guarda que ..."
  const mExp = s.match(/(?:lembra que|lembre que|n[aã]o esquece que|n[aã]o esque[cç]a que|guarda na mem[oó]ria que|anota que)\s+([^.!?\n]{4,115})/i);
  if (mExp && mExp[1]) return mExp[1].trim();

  // Preferências / gostos / fatos pessoais naturais do portador
  const padroesAuto = [
    /\b(eu amo [a-zà-ÿ0-9\s,'-]{3,55})/i,
    /\b(eu adoro [a-zà-ÿ0-9\s,'-]{3,55})/i,
    /\b(eu odeio [a-zà-ÿ0-9\s,'-]{3,55})/i,
    /\b(eu gosto (?:muito )?de [a-zà-ÿ0-9\s,'-]{3,55})/i,
    /\b(minha (?:cor|comida|m[uú]sica|banda|cantora|cantor|s[eé]rie|filme|anime|mat[eé]ria) favorita [eé] [a-zà-ÿ0-9\s,'-]{2,55})/i,
    /\b(meu (?:jogo|time|filme|anime|melhor amigo|cantor|artista|sonho|hobby) favorito [eé] [a-zà-ÿ0-9\s,'-]{2,55})/i,
    /\b(eu tor[cç]o pro [a-zà-ÿ0-9\s'-]{2,40})/i,
    /\b(meu anivers[aá]rio [eé] [a-zà-ÿ0-9\s\/-]{3,35})/i
  ];
  for (const rx of padroesAuto) {
    const m = s.match(rx);
    if (m && m[1]) {
      const cap = m[1].trim();
      // Ignora frases direcionadas ao próprio Kwami ("eu amo você", "eu odeio você")
      if (/\b(voce|voc[eê]|vc|tu)\b/i.test(cap)) continue;
      return `O portador disse: "${cap}"`;
    }
  }
  return null;
}

// =========================================================================
// 3. PERSONALIDADE FIXA -> SÓ MUDA SE PEDIR EXPLICITAMENTE + RESET DE SEGURANÇA!
// =========================================================================
function obterPersonalidadeCustomKwami(userId, kwamiId) {
  const db = loadDB('kwami_personalidade_custom_v59', {});
  const reg = db[chaveUserKwami(userId, kwamiId)];
  return reg?.descricao ? String(reg.descricao).trim() : '';
}

function salvarPersonalidadeCustomKwami(userId, kwamiId, descricao) {
  const limpo = String(descricao || '').replace(/\s+/g, ' ').trim().slice(0, 260);
  if (limpo.length < 4) return null;
  const db = loadDB('kwami_personalidade_custom_v59', {});
  db[chaveUserKwami(userId, kwamiId)] = { descricao: limpo, em: Date.now() };
  saveDB('kwami_personalidade_custom_v59', db);
  return limpo;
}

function resetarPersonalidadeCustomKwami(userId, kwamiId) {
  const db = loadDB('kwami_personalidade_custom_v59', {});
  const k = chaveUserKwami(userId, kwamiId);
  const tinha = Boolean(db[k]);
  delete db[k];
  saveDB('kwami_personalidade_custom_v59', db);
  return tinha;
}

function detectarPedidoMudancaPersonalidade(texto) {
  const s = String(texto || '').trim();
  const padroes = [
    /(?:muda|mude|altera|altere|troca|troque|transforma|transforme)\s+(?:a\s+)?sua\s+personalidade\s+(?:para|pra|em)\s+([^.!?\n]{4,180})/i,
    /(?:quero que|queria que)\s+(?:a\s+)?sua\s+personalidade\s+(?:agora\s+)?seja\s+([^.!?\n]{4,180})/i
  ];
  for (const rx of padroes) {
    const m = s.match(rx);
    if (m && m[1]) {
      const desc = m[1].trim();
      if (!/^(normal|padrao|padr[aã]o|original|antiga)$/i.test(norm(desc))) return desc;
    }
  }
  return null;
}

function detectarPedidoResetPersonalidade(texto) {
  const low = norm(texto);
  return /(?:reseta|resetar|volta|voltar|restaura|restaurar|desfaz|desfazer).{0,25}personalidade|personalidade.{0,20}(?:ao normal|original|padrao|de antes|de fabrica)/i.test(low);
}

// =========================================================================
// 4. AUTO-DJ MUSICAL TURBO (QUALQUER COISA A VER COM MÚSICA MANDA MP3!)
// =========================================================================
const PLAYLIST_CURADA_KWAMI = {
  mannoli: ['Exaltasamba Tá Vendo Aquela Lua', 'Sorriso Maroto Sinais', 'Ludmilla Maldivas', 'Anitta Vai Malandra', 'Fundo de Quintal O Show Tem Que Continuar'],
  orikko:  ['Lady Gaga Bad Romance', 'Beyonce Crazy In Love', 'Anitta Envolver', 'Gloria Groove Bonekinha', 'Pabllo Vittar K.O.'],
  sass:    ['Lana Del Rey Summertime Sadness', 'Lana Del Rey Cinnamon Girl', 'Lana Del Rey Video Games', 'Arctic Monkeys Do I Wanna Know', 'Coldplay Yellow'],
  plagg:   ['Queen Dont Stop Me Now', 'AC DC Back in Black', 'Imagine Dragons Believer', 'Mamonas Assassinas Pelados em Santos'],
  kaalki:  ['Ariana Grande 7 rings', 'Beyonce Break My Soul', 'Dua Lipa Levitating', 'Madonna Vogue'],
  duusu:   ['Lana Del Rey Young and Beautiful', 'Adele Rolling in the Deep', 'Billie Eilish Birds of a Feather', 'Lady Gaga Shallow'],
  roarr:   ['Katy Perry Roar', 'Pabllo Vittar Rajadao', 'Iza Pesadao', 'Rihanna Bitch Better Have My Money'],
  trixx:   ['Bruno Mars Uptown Funk', 'The Weeknd Blinding Lights', 'Doja Cat Say So', 'Dua Lipa Dont Start Now'],
  arari:   ['Ivete Sangalo Eva', 'Anitta Bang', 'Pabllo Vittar Corpo Sensual', 'Chitaozinho e Xororo Evidencias'],
  tikki:   ['Taylor Swift Shake It Off', 'Katy Perry Firework', 'Sabrina Carpenter Espresso', 'Pharrell Williams Happy']
};

function detectarAssuntoMusical(texto, kwNome = '') {
  const s = String(texto || '').trim();
  const low = norm(s);
  const temGatilhoMusica = /\b(musica|musicas|som|caixa de som|quadradinho|toca|tocar|canta|cantar|cantando|ouvir|escutar|playlist|hit|karaoke|dj|batida|pagode|funk|sertanejo|rock|pop|trap|rap|mpb|kpop|k-pop|lofi|show|album|refrao|melodia|lana del rey|anitta|lady gaga|beyonce|taylor swift|billie eilish|pabllo vittar|ludmilla|gloria groove|marilia mendonca|exaltasamba|sorriso maroto|ivete|evidencias)\b/i.test(low);

  if (!temGatilhoMusica) return { ehMusica: false, query: '' };

  const esc = String(kwNome || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/['’`]/g, "['’`]?");
  const semKw = s.replace(new RegExp(`^\\s*(?:ei|oi|fala)?[,!\\s]*${esc}[,!?:\\s]*`, 'i'), '').trim();

  // 1. Pedido explícito com nome da música/artista
  const padroes = [
    /(?:toca|tocar|canta|cantar|coloca|bota|poe|põe|solta|manda|ouvir|escutar|conhece)\s+(?:a\s+m[uú]sica\s+|o\s+som\s+|um\s+pouco\s+de\s+|na\s+caixa\s+de\s+som\s+)?["'“”]?([^"'“”?!\n]{2,65})["'“”]?/i,
    /(?:m[uú]sica|som|hit)\s+["'“”]?([^"'“”?!\n]{2,65})["'“”]?/i
  ];
  for (const rx of padroes) {
    const m = semKw.match(rx);
    if (m && m[1]) {
      const q = m[1]
        .replace(/\b(na caixa de som|pra tocar|para tocar|pra mim|para mim|pro grupo|por favor|pfv|pf|e mete um quadradinho|e faz quadradinho|com quadradinho|a[ií]|agora|uma boa|boa|legal|animada|que combina comigo|favorita|preferida)\b/gi, '')
        .replace(/^(uma|um|a|o|de|do|da|sobre)\s+/i, '')
        .replace(/[?!.,]+$/g, '')
        .trim();
      if (q.length >= 2 && !/^(uma|um|algo|alguma|coisa|pra|aqui|la|ela|ele|musica|som|voce|vc|mim|comigo)$/i.test(norm(q))) {
        return { ehMusica: true, query: q };
      }
    }
  }

  // 2. Artista ou gênero mencionado diretamente na frase
  const mArt = semKw.match(/\b(lana del rey|anitta|lady gaga|beyonc[eé]|taylor swift|billie eilish|pabllo vittar|ludmilla|gloria groove|mar[ií]lia mendon[cç]a|exaltasamba|sorriso maroto|ivete sangalo|ariana grande|dua lipa|sabrina carpenter|the weeknd|bruno mars|arctic monkeys|coldplay|evid[eê]ncias)\b/i);
  if (mArt && mArt[1]) return { ehMusica: true, query: `${mArt[1]} hit` };

  const mGen = low.match(/\b(pagode|funk|sertanejo|rock|pop|trap|rap|mpb|kpop|k-pop|lofi)\b/);
  if (mGen && mGen[1]) return { ehMusica: true, query: `${mGen[1]} brasil sucesso` };

  // 3. Assunto musical genérico -> deixa o Kwami escolher a música e extraímos da resposta `[🎵 ...]` (ou da playlist do Kwami)!
  return { ehMusica: true, query: '' };
}

function extrairMusicaDaFalaKwami(fala) {
  const s = String(fala || '');
  const mTag = s.match(/\[\s*🎵\s*([^\]]{2,80})\]/);
  if (mTag && mTag[1]) return mTag[1].trim();
  const mAspas = s.match(/["“]([^"”]{3,55})["”]/);
  if (mAspas && mAspas[1] && !/^(oparh|hihi|todos|lacre|close|blub)/i.test(mAspas[1])) {
    return mAspas[1].trim();
  }
  return '';
}

function limparTagMusicaDaFala(fala) {
  return String(fala || '').replace(/\s*\[\s*🎵\s*[^\]]+\]\s*/g, ' ').replace(/\s{2,}/g, ' ').trim();
}

// Compatibilidade com nome antigo
function detectarPedidoMusicaNatural(texto, kwNome = '') {
  const r = detectarAssuntoMusical(texto, kwNome);
  return r.ehMusica ? (r.query || '__AUTO__') : null;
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

async function executarAcoesInterativasKwamiPosFala({ sock, from, msg, sender, kw, falaKwami, falaBruta, textoUsuario, musicaPedida, ehAssuntoMusica, mood }) {
  const extras = detectarIntencoesExtrasKwami(textoUsuario);
  const low = norm(textoUsuario);

  // 1. AUTO-DJ MUSICAL — QUALQUER COISA A VER COM MÚSICA ENVIA O MP3 COMPLETO!
  if (ehAssuntoMusica || musicaPedida) {
    let queryMp3 = (musicaPedida && musicaPedida !== '__AUTO__') ? musicaPedida : '';
    if (!queryMp3) {
      queryMp3 = extrairMusicaDaFalaKwami(falaBruta || falaKwami);
    }
    if (!queryMp3) {
      const listaKw = PLAYLIST_CURADA_KWAMI[kw.id] || PLAYLIST_CURADA_KWAMI.orikko;
      queryMp3 = escolher(listaKw);
    }
    try {
      await sock.sendMessage(from, { react: { text: '🎵', key: msg.key } }).catch(() => {});
      let dl = null;
      for (const tentativaQ of [queryMp3, `${queryMp3} audio`]) {
        try {
          dl = await baixarMidiaRapido(tentativaQ, 'mp3');
          if (dl?.buffer && dl.buffer.length > 4000) break;
        } catch {}
      }
      if (dl?.buffer && dl.buffer.length > 4000) {
        await sock.sendMessage(from, {
          audio: dl.buffer,
          mimetype: 'audio/mpeg',
          ptt: false,
          fileName: `${(dl.titulo || queryMp3).replace(/[^\w\s-]/g, '').slice(0, 42)}.mp3`
        }, { quoted: msg });
      }
    } catch (e) {
      console.log(`⚠️ [KWAMI DJ ${kw.nome}] Falha MP3 "${queryMp3}":`, e?.message || e);
    }
  }

  // 2. VOZ REAL (PTT)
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
    } catch {}
  }

  // 3. ENQUETE NATIVA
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

  // 4. FIGURINHA / BRAT ESPONTÂNEA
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
          webp = await criarStickerRapido(fs.readFileSync(reac.path), { ext: 'jpg', packname: `${kw.nome} · Reação`, author: 'ViperBot' });
        }
      }
      if (webp) await sock.sendMessage(from, { sticker: webp }, { quoted: msg });
    } catch {}
  }

  // 5. DADO / CARA OU COROA / SORTEIO DE MEMBRO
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

  // 6. ALIMENTAR PELO CHAT
  if (extras.alimentando) {
    try {
      const kdb = loadDB('kwamis_users', {});
      const unif = resolverJidUnificado(sender) || sender;
      if (kdb[unif]) {
        kdb[unif].fome = 0;
        kdb[unif].saciedade = 100;
        kdb[unif].alimentadoNoDia = new Date().toISOString().slice(0, 10);
        saveDB('kwamis_users', kdb);
      }
      await sock.sendMessage(from, { react: { text: '😋', key: msg.key } }).catch(() => {});
    } catch {}
  }
}

// =========================================================================
// 5. HANDLER DE COMANDOS v58 + v59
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

  // --- A. APRENDIZADO COM O PORTADOR (!ensinarkwami / !memoriakwami / !esquecermemoria / !resetaprendizado) ---
  if (cmd === 'ensinarkwami') {
    if (!textoArg) {
      await sock.sendMessage(from, {
        text: decorarNatal('🧠 Ensinar Memória ao Kwami', `Ensine algo sobre você pro seu Kwami (*${kwId}*) lembrar nas conversas — *sem mudar a personalidade fixa dele!*\n▸ Ex: *!ensinarkwami eu amo Lana Del Rey e odeio acordar cedo*\n› Ver tudo que ele aprendeu: *!memoriakwami*`)
      }, { quoted: msg });
      return true;
    }
    const salvo = salvarAprendizadoPortador(sender, kwId, textoArg);
    await sock.sendMessage(from, {
      text: decorarNatal('🧠 Memória Aprendida!', `✨ *${kwId.toUpperCase()}* gravou isso sobre você no Supabase (personalidade fixa 100% preservada!):\n▸ _"${salvo}"_\n\n› Ver memórias: *!memoriakwami* · Esquecer: *!esquecermemoria <nº>*`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'memoriakwami' || cmd === 'oqueaprendeu') {
    const lista = obterAprendizadosPortador(sender, kwId);
    const persC = obterPersonalidadeCustomKwami(sender, kwId);
    const blocoMem = lista.length
      ? lista.map((f, i) => `${i + 1}. ${f}`).join('\n')
      : 'Ainda aprendendo sobre você! Converse normalmente ou use *!ensinarkwami <fato>*!';
    const blocoPers = persC
      ? `\n\n🎭 *Personalidade Customizada Ativa:* _"${persC}"_\n› Voltar ao padrão original: *!resetpersonalidade*`
      : `\n\n🛡️ *Personalidade:* *Original Fixa (v59)* — só muda se você pedir com *!mudarpersonalidade*!`;
    await sock.sendMessage(from, {
      text: decorarNatal(`🧠 O que ${kwId.toUpperCase()} aprendeu com você (${lista.length}/25)`, `${blocoMem}${blocoPers}`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'esquecermemoria') {
    const ok = textoArg ? removerAprendizadoPortador(sender, kwId, textoArg) : false;
    await sock.sendMessage(from, {
      text: decorarNatal('🗑️ Esquecer Memória do Kwami', ok ? `✅ Memória removida de *${kwId.toUpperCase()}*!` : `Informe o número (veja em *!memoriakwami*) ou uma palavra! Ex: *!esquecermemoria 1*`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'resetaprendizado') {
    resetarAprendizadoPortador(sender, kwId);
    await sock.sendMessage(from, {
      text: decorarNatal('🧹 Memórias Zeradas!', `✅ Todas as memórias aprendidas por *${kwId.toUpperCase()}* sobre você foram limpas!`)
    }, { quoted: msg });
    return true;
  }

  // --- B. PERSONALIDADE CUSTOMIZADA EXPLICITA + RESET DE SEGURANÇA (!mudarpersonalidade / !resetpersonalidade) ---
  if (['mudarpersonalidade', 'personalidadekwami', 'editarperfilkwami'].includes(cmd)) {
    if (!textoArg) {
      const atual = obterPersonalidadeCustomKwami(sender, kwId);
      await sock.sendMessage(from, {
        text: decorarNatal(
          `🎭 Personalidade de ${kwId.toUpperCase()}`,
          (atual
            ? `✨ *Personalidade customizada ativa:* _"${atual}"_\n\n`
            : `🛡️ *Personalidade atual:* *Original Fixa (v59)* (não muda sozinha!).\n\n`) +
          `▸ Para alterar explicitamente: *!mudarpersonalidade <como você quer>*\n` +
          `  _Ex: !mudarpersonalidade super dramático estilo novela mexicana_\n` +
          `▸ Fez besteira ou quer voltar ao original? Use *!resetpersonalidade*!`
        )
      }, { quoted: msg });
      return true;
    }
    const salva = salvarPersonalidadeCustomKwami(sender, kwId, textoArg);
    await sock.sendMessage(from, {
      text: decorarNatal(
        `🎭 Personalidade de ${kwId.toUpperCase()} Atualizada!`,
        `✅ Novo estilo salvo no Supabase:\n▸ _"${salva}"_\n\n🔄 Se não curtir ou der ruim, volte na hora para a personalidade original com *!resetpersonalidade*!`
      )
    }, { quoted: msg });
    return true;
  }

  if (['resetpersonalidade', 'resetarpersonalidade', 'voltarpersonalidade', 'personalidadepadrao'].includes(cmd)) {
    const tinha = resetarPersonalidadeCustomKwami(sender, kwId);
    await sock.sendMessage(from, {
      text: decorarNatal(
        `🔄 Personalidade Restaurada · ${kwId.toUpperCase()}`,
        tinha
          ? `✅ Personalidade customizada apagada! *${kwId.toUpperCase()}* voltou 100% para a personalidade original fixa de sempre (suas memórias e vínculo continuam intactos)!`
          : `✨ *${kwId.toUpperCase()}* já estava na personalidade original fixa de fábrica!`
      )
    }, { quoted: msg });
    return true;
  }

  // --- C. APELIDOS ---
  if (cmd === 'apelidokwami') {
    if (!textoArg) {
      await sock.sendMessage(from, {
        text: decorarNatal('🏷️ Apelidar seu Kwami', `Dê um apelido pro seu Kwami (*${kwId}*)!\n▸ Ex: *!apelidokwami Ori*\n▸ Ou fale no chat: *"Orikko eu vou te apelidar de Ori okay?"*`)
      }, { quoted: msg });
      return true;
    }
    const salvo = salvarApelidoKwami(sender, kwId, textoArg);
    if (!salvo) {
      await sock.sendMessage(from, { text: decorarNatal('🏷️ Apelido Inválido', 'Use pelo menos 2 letras! Ex: *!apelidokwami Ori*') }, { quoted: msg });
      return true;
    }
    await sock.sendMessage(from, {
      text: decorarNatal('🏷️ Apelido Salvo no Supabase!', `✨ Agora seu Kwami (*${kwId}*) também atende pelo apelido *${salvo}*!`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'apelidoskwami') {
    const lista = obterApelidosKwami(sender, kwId);
    const txt = lista.length
      ? `✨ Apelidos ativos para *${kwId}*:\n` + lista.map((a, i) => `${i + 1}. *${a}*`).join('\n') + `\n\n› Remover: *!removerapelidokwami <apelido>*`
      : `Nenhum apelido salvo para *${kwId}* ainda!\n› Crie falando *"${kwId}, vou te apelidar de ..."* ou com *!apelidokwami <nome>*!`;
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

  // --- D. RANKINGS & MEMES FLOPTOK ---
  if (cmd === 'rankkwamis' || cmd === 'rankidadekwamis') {
    const linhas = (floptokData.ranking_personalidade_velha || []).map(r =>
      `*${r.pos}º* ${r.emoji} *${r.nome}* — _${r.idade}_\n   ↳ ${r.vibe}`
    ).join('\n\n');
    await sock.sendMessage(from, { text: decorarNatal('⏳ Ranking dos Kwamis · Alma Mais Velha', linhas) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rankfloptok') {
    const linhas = (floptokData.ranking_floptok_kwamis || []).map(r =>
      `*${r.pos}º* ${r.emoji} *${r.nome}* · _${r.nivel}_\n   ↳ 💅 ${r.titulo}`
    ).join('\n\n');
    await sock.sendMessage(from, { text: decorarNatal('💅 Ranking Floptok & Tumblr dos Kwamis', linhas) }, { quoted: msg });
    return true;
  }

  if (cmd === 'kwamimemes' || cmd === 'floptok') {
    const icones = floptokData.icones_floptok || {};
    const filtro = norm(textoArg);
    let escolhido = filtro ? Object.entries(icones).find(([k, v]) => norm(k).includes(filtro) || norm(v.nome).includes(filtro)) : null;
    if (escolhido) {
      const [, obj] = escolhido;
      const lista = obj.memes.map((m, i) => `${i + 1}. _"${m}"_`).join('\n');
      await sock.sendMessage(from, { text: decorarNatal(`💅 Memes Floptok · ${obj.nome}`, lista) }, { quoted: msg });
      return true;
    }
    const amostra = Object.keys(icones).slice(0, 10).map(k => `✨ *${icones[k].nome}:* _"${escolher(icones[k].memes)}"_`).join('\n');
    await sock.sendMessage(from, {
      text: decorarNatal('💅 Acervo Floptok BR dos Kwamis (180+ Memes)', `${amostra}\n\n💡 Veja todos de um ícone: *!floptok malevola*, *!floptok ygona*, *!floptok afonsinha*, *!floptok kylie*, *!floptok ray*, *!floptok luana*, *!floptok maria*!`)
    }, { quoted: msg });
    return true;
  }

  // --- E. 5 IMAGENS DE REAÇÃO REAIS POR KWAMI (!setreacaokwami / !verreacoeskwami) ---
  if (cmd === 'setreacaokwami') {
    const alvoKw = (args[0] || kwId).toLowerCase().replace(/[^a-z0-9]/g, '');
    const slotArg = args[1] || '1';
    const imgBuf = await extrairImgMsg(msg).catch(() => null);
    if (!imgBuf) {
      await sock.sendMessage(from, {
        text: decorarNatal('📸 Definir Reação do Kwami (8 Slots)', `Envie ou *responda uma foto* com:\n*!setreacaokwami <kwami> <1..8>*\n\n1=Feliz ✨ · 2=Deboche 💅 · 3=Tumblr ☀️ · 4=Bravo 💢 · 5=DJ Música 🔊 · 6=Verão Praia 🏖️ · 7=Apaixonado 💖 · 8=Choque 😱\n› Ex: *!setreacaokwami orikko 2*`)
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
    const arg2 = (args[1] || '').toLowerCase();
    if (arg2 === 'todas' || arg2 === 'all' || arg2 === '8' || arg2 === '5') {
      const todas = listarTodasReacoesKwami(alvoKw).filter(x => x.path && fs.existsSync(x.path));
      for (const r of todas) {
        await sock.sendMessage(from, {
          image: fs.readFileSync(r.path),
          caption: `📸 *${alvoKw.toUpperCase()}* · Slot *${r.slot}/8* — *${r.mood.toUpperCase()}* ${r.custom ? '(Personalizada)' : '(Oficial v59)'}`
        }, { quoted: msg });
      }
      return true;
    }
    const moodArg = arg2 || escolher(MOODS_ORDEM);
    const reac = gerarFotoReacaoKwamiV58(alvoKw, moodArg);
    const cap = decorarNatal(
      `📸 8 Reações Únicas de ${alvoKw.toUpperCase()}`,
      `Mostrando slot *${reac?.slot || 1}/8*: *${(reac?.mood || moodArg).toUpperCase()}*\n\n1️⃣ *feliz* · 2️⃣ *deboche* · 3️⃣ *tumblr* · 4️⃣ *bravo* · 5️⃣ *musica* · 6️⃣ *verao* · 7️⃣ *apaixonado* · 8️⃣ *choque*\n› Ver todas as 8: *!verreacoeskwami ${alvoKw} todas*\n› Trocar um slot: responda uma foto com *!setreacaokwami ${alvoKw} 2*!`
    );
    if (reac?.path && fs.existsSync(reac.path)) {
      await sock.sendMessage(from, { image: fs.readFileSync(reac.path), caption: cap }, { quoted: msg });
    } else {
      await sock.sendMessage(from, { text: cap }, { quoted: msg });
    }
    return true;
  }

  if (cmd === 'ideiaskwami' || cmd === 'kwamiinterativo') {
    const lista = (floptokData.acoes_interativas_catalogo || []).join('\n\n');
    await sock.sendMessage(from, {
      text: decorarNatal(
        '✨ Guia Interativo dos Kwamis v59',
        `${lista}\n\n🧠 *Aprendizado & Personalidade:*\n• *!ensinarkwami <fato>* / *!memoriakwami* (aprende sobre você SEM mudar a personalidade!)\n• *!mudarpersonalidade <estilo>* (muda só se você pedir!)\n• *!resetpersonalidade* (volta ao normal se fizer merda!)\n\n🏆 *Rankings:* *!rankkwamis* · *!rankfloptok* · *!floptok* · *!verreacoeskwami ${kwId} todas*`
      )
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
  obterAprendizadosPortador,
  salvarAprendizadoPortador,
  extrairAprendizadoNatural,
  obterPersonalidadeCustomKwami,
  salvarPersonalidadeCustomKwami,
  resetarPersonalidadeCustomKwami,
  detectarPedidoMudancaPersonalidade,
  detectarPedidoResetPersonalidade,
  detectarAssuntoMusical,
  detectarPedidoMusicaNatural,
  limparTagMusicaDaFala,
  executarAcoesInterativasKwamiPosFala
};
