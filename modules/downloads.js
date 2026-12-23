const axios = require('axios');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { decorarNatal, escolher } = require('../utils/natal');
const {
  criarStickerRapido,
  converterMidiaRapido,
  buscarYouTubeRapido,
  baixarMidiaRapido,
  buscarImagemWebReal,
  buscarPinterestSearch,
  baixarMediaFireReal,
  buscarGifWebReal,
  buscarTikTokSearch,
  buscarPackFigurinhas
} = require('../utils/mediaEngine');
const { gerarCardPlayMusica } = require('../utils/cardsV23');
const { svgToPng, escRich } = require('../utils/graphics');
const { gerarCardTikTokAudioV32 } = require('../utils/cardsV32');
const { gerarCardPlayNeonV33, decodificarEntidadesHtml } = require('../utils/cardsV33');
const { getAutoRenameUser } = require('./figurinhasProV41');
const { apiGetJson, apiGetBuffer } = require('../utils/apiClient');

const DOWNLOAD_COMMANDS = [
  // Áudio & Música (22)
  'play', 'playmp3', 'ytmp3', 'musica', 'baixarmusica', 'audio', 'tocar', 'som',
  'tiktokmp3', 'tikmp3', 'spotify', 'deezer', 'soundcloud', 'podcast', 'phonk', 'lofi',
  'rockdl', 'popdl', 'rapdl', 'trapdl', 'acusticodl', 'remixdl', 'instrumental',
  // Vídeo & YouTube & Redes Sociais (30)
  'youtube', 'ytbusca', 'ytlista', 'playmp4', 'ytmp4', 'video', 'baixarvideo', 'dl', 'media', 'baixalink', 'ytshorts', 'ytcapa', 'ytplaylist', 'ytlive',
  'tiktok', 'tiktokhd', 'tiktokslide', 'tiktoksearch', 'tiktokserch', 'ttsearch', 'buscartiktok', 'reels', 'insta', 'instastory', 'instafoto', 'instaperfil',
  'facebook', 'twitter', 'xvideo', 'kwai', 'pinvideo', 'redditdl', 'vimeo',
  'dailymotion', 'twitchclip', 'baixarvideostatus',
  // Figurinhas (512x512 esticada + vídeo c/ som!) & Conversores (20)
  'sticker', 's', 'fig', 'figurinha', 'stickergif', 'sgif', 'f', 'st',
  'stickerpack', 'sr', 'stickerredondo', 'packfig', 'buscarfigurinhas', 'stickersearch', 'packfigurinhas', 'roubarfig', 'toimg', 'paraimg', 'tomp3', 'paramp3', 'tomp4', 'paramp4',
  'baixarstatus', 'extrairaudio', 'comprimirvideo', 'convertergif',
  // GIFs, Wallpapers & Letras (35)
  'gif', 'gifnatal', 'gifmiraculous', 'gifluka', 'gifladybug', 'gifcatnoir', 'gifpet', 'giffutebol',
  'gifanime', 'gifdanca', 'gifneve', 'gifgato', 'gifcachorro', 'gifrock', 'gifabraco', 'gifrindo',
  'gifchocado', 'gifaplauso', 'giftriste', 'giffofo',
  'buscarwallpaper', 'wallpapernatal', 'wallpapermiraculous', 'wallpaperluka', 'wallpaperparis', 'wallpaperanime',
  'wallpaperneve', 'wallpapergamer', 'wallpaperespaco', 'wallpaperdark', 'wallpaperpastel',
  'letramusica', 'cifra', 'mediafire', 'gdrive', 'apkdl',
  'ytinfo', 'capamusica', 'baixarimagem', 'buscarimagem', 'foto', 'img', 'pinterest', 'pinsearch', 'pinterestsearch', 'extratorlink', 'audionota', 'videocurto'
];

const AUDIO_CMDS = new Set([
  'play', 'playmp3', 'ytmp3', 'musica', 'baixarmusica', 'audio', 'tocar', 'som',
  'tiktokmp3', 'tikmp3', 'spotify', 'deezer', 'soundcloud', 'podcast', 'phonk', 'lofi',
  'rockdl', 'popdl', 'rapdl', 'trapdl', 'acusticodl', 'remixdl', 'instrumental'
]);

const VIDEO_CMDS = new Set([
  'youtube', 'ytbusca', 'playmp4', 'ytmp4', 'video', 'baixarvideo', 'dl', 'media', 'baixalink', 'ytshorts', 'ytplaylist', 'ytlive',
  'tiktok', 'tiktokhd', 'tiktokslide', 'tiktoksearch', 'tiktokserch', 'ttsearch', 'buscartiktok', 'reels', 'insta', 'instastory', 'instafoto', 'instaperfil',
  'facebook', 'twitter', 'xvideo', 'kwai', 'pinvideo', 'redditdl', 'vimeo',
  'dailymotion', 'twitchclip', 'baixarvideostatus', 'mediafire', 'gdrive', 'apkdl'
]);

const STICKER_CMDS = new Set(['sticker', 's', 'fig', 'figurinha', 'stickergif', 'sgif', 'f', 'st', 'stickerpack', 'roubarfig']);

const GIF_TERMOS = {
  gif: null, gifnatal: 'merry christmas snow winter', gifmiraculous: 'miraculous ladybug',
  gifluka: 'luka couffaine miraculous', gifladybug: 'ladybug miraculous', gifcatnoir: 'cat noir miraculous',
  gifpet: 'cute puppy winter', giffutebol: 'soccer goal', gifanime: null, gifdanca: 'happy dance',
  gifneve: 'snow falling night', gifgato: 'cute cat', gifcachorro: 'cute dog', gifrock: 'electric guitar solo',
  gifabraco: 'anime hug', gifrindo: 'laughing anime', gifchocado: 'surprised anime',
  gifaplauso: 'clapping applause', giftriste: 'sad rain anime', giffofo: 'kawaii cute'
};

const WALLPAPER_TERMOS = {
  buscarwallpaper: 'aesthetic night sky stars',
  wallpapernatal: 'christmas snow night lights', wallpapermiraculous: 'Ladybug',
  wallpaperluka: 'Luka Couffaine', wallpaperparis: 'Eiffel Tower Paris night',
  wallpaperanime: 'night sky stars aurora', wallpaperneve: 'winter snow forest',
  wallpapergamer: 'neon cyberpunk city night', wallpaperespaco: 'galaxy nebula stars',
  wallpaperdark: 'dark aesthetic moon night', wallpaperpastel: 'cherry blossom sakura pink'
};

function desembrulhar(raw) {
  let m = raw;
  if (!m) return null;
  if (m.ephemeralMessage?.message) m = m.ephemeralMessage.message;
  if (m.viewOnceMessage?.message) m = m.viewOnceMessage.message;
  if (m.viewOnceMessageV2?.message) m = m.viewOnceMessageV2.message;
  if (m.viewOnceMessageV2Extension?.message) m = m.viewOnceMessageV2Extension.message;
  if (m.documentWithCaptionMessage?.message) m = m.documentWithCaptionMessage.message;
  return m;
}

async function streamParaBuffer(mediaObj, tipo) {
  let lastErr = null;
  for (let t = 0; t < 2; t++) {
    try {
      const stream = await downloadContentFromMessage(mediaObj, tipo);
      let buf = Buffer.from([]);
      for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);
      if (buf.length > 0) return buf;
    } catch (e) {
      lastErr = e;
      await new Promise(r => setTimeout(r, 450));
    }
  }
  if (lastErr) throw lastErr;
  return Buffer.from([]);
}

async function baixarMidiaDaMensagem(msg) {
  const m = desembrulhar(msg.message);
  const qRaw = m?.extendedTextMessage?.contextInfo?.quotedMessage
    || m?.imageMessage?.contextInfo?.quotedMessage
    || m?.videoMessage?.contextInfo?.quotedMessage
    || m?.stickerMessage?.contextInfo?.quotedMessage;
  const quoted = desembrulhar(qRaw);
  const fontes = [m, quoted].filter(Boolean);

  for (const f of fontes) {
    if (f.imageMessage) return { tipo: 'image', ext: 'jpg', buffer: await streamParaBuffer(f.imageMessage, 'image') };
    if (f.videoMessage) return { tipo: 'video', ext: 'mp4', buffer: await streamParaBuffer(f.videoMessage, 'video') };
    if (f.stickerMessage) return { tipo: 'sticker', ext: 'webp', buffer: await streamParaBuffer(f.stickerMessage, 'sticker') };
    if (f.audioMessage) return { tipo: 'audio', ext: 'ogg', buffer: await streamParaBuffer(f.audioMessage, 'audio') };
  }
  return null;
}

async function handleDownloads(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!DOWNLOAD_COMMANDS.includes(cmd)) return false;

  const query = args.join(' ').trim();


  // ==================== 0. NOVAS FUNÇÕES DO MENU DOWNLOAD ====================
  if (cmd === 'brat') {
    if (!query) {
      await sock.sendMessage(from, { text: decorarNatal('🟩 Figurinha Brat', 'Digite o texto! Ex: *!brat viperbot no topo*') }, { quoted: msg });
      return true;
    }
    const words = query.trim().split(/\s+/);
    const linhas = [];
    let cur = '';
    for (const w of words) {
      const c = cur ? `${cur} ${w}` : w;
      if (c.length <= 14) cur = c;
      else { if (cur) linhas.push(cur); cur = w.slice(0, 14); }
      if (linhas.length >= 5) break;
    }
    if (cur && linhas.length < 5) linhas.push(cur);
    const fsSz = linhas.length <= 2 ? 78 : (linhas.length <= 3 ? 62 : 50);
    const yStart = Math.round(256 - ((linhas.length - 1) * (fsSz + 8)) / 2 + fsSz * 0.32);
    const svgB = `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" fill="#8ace00" />${linhas.map((l, i) => `<text x="256" y="${yStart + i * (fsSz + 8)}" text-anchor="middle" fill="#000000" font-family="DejaVu Sans, sans-serif" font-size="${fsSz}" font-weight="bold">${escRich(l.toLowerCase())}</text>`).join('')}</svg>`;
    const pngB = svgToPng(svgB);
    if (pngB) {
      const webp = await criarStickerRapido(pngB, { ext: 'png', animado: false, packname: 'brat · ViperBot', author: pushName || 'ViperBot' });
      await sock.sendMessage(from, { sticker: webp }, { quoted: msg });
    }
    return true;
  }

  if (cmd === 'sr' || cmd === 'stickerredondo') {
    const midia = await baixarMidiaDaMensagem(msg);
    if (!midia || midia.tipo !== 'image') {
      await sock.sendMessage(from, { text: decorarNatal('⭕ Sticker Redondo', 'Envie ou responda uma foto com *!sr*!') }, { quoted: msg });
      return true;
    }
    const b64 = `data:image/jpeg;base64,${midia.buffer.toString('base64')}`;
    const svgR = `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><defs><clipPath id="srC"><circle cx="256" cy="256" r="246" /></clipPath></defs><image href="${b64}" x="10" y="10" width="492" height="492" preserveAspectRatio="xMidYMid slice" clip-path="url(#srC)" /><circle cx="256" cy="256" r="246" fill="none" stroke="#ffffff" stroke-width="8" /></svg>`;
    const pngR = svgToPng(svgR);
    if (pngR) {
      const webp = await criarStickerRapido(pngR, { ext: 'png', animado: false, packname: 'ViperBot · Round', author: pushName || 'ViperBot' });
      await sock.sendMessage(from, { sticker: webp }, { quoted: msg });
    }
    return true;
  }

  if (['packfig', 'buscarfigurinhas', 'stickersearch', 'packfigurinhas'].includes(cmd)) {
    if (!query) {
      await sock.sendMessage(from, {
        text: decorarNatal('🎨 Pesquisar Pack de Figurinhas', 'Digite o tema do pack que deseja baixar!\n› Exemplo: *!packfig gato fofo* ou *!packfig miraculous* ou *!packfig anime*')
      }, { quoted: msg });
      return true;
    }
    await sock.sendMessage(from, {
      text: decorarNatal('🎨 Buscando Pack de Figurinhas...', `◈ Procurando e montando 5 figurinhas para *"${query}"*...`)
    }, { quoted: msg });
    try {
      const packs = await buscarPackFigurinhas(query, 4, { packname: `ViperBot · ${query.slice(0, 14)}`, author: pushName || 'ViperBot' });
      if (!packs.length) {
        await sock.sendMessage(from, { text: decorarNatal('Pack de Figurinhas', `✕ Não encontrei figurinhas prontas para *"${query}"*. Tente outro termo!`) }, { quoted: msg });
        return true;
      }
      for (const webp of packs) {
        await sock.sendMessage(from, { sticker: webp }, { quoted: msg });
        await new Promise(r => setTimeout(r, 1800));
      }
    } catch (err) {
      await sock.sendMessage(from, { text: decorarNatal('Erro Pack Figurinhas', `✕ ${err.message}`) }, { quoted: msg });
    }
    return true;
  }

  if (['tiktoksearch', 'tiktokserch', 'ttsearch', 'buscartiktok'].includes(cmd)) {
    if (!query) {
      await sock.sendMessage(from, { text: decorarNatal('🎬 TikTok Search', 'Digite o que quer buscar no TikTok!\n› Exemplo: *!tiktoksearch Messi edit* ou *!tiktoksearch Luka Couffaine*') }, { quoted: msg });
      return true;
    }
    await sock.sendMessage(from, { text: decorarNatal('🎬 Buscando no TikTok...', `◈ Procurando vídeo HD para: _${query}_...`) }, { quoted: msg });
    try {
      const res = await buscarTikTokSearch(query);
      const leg =
        `🎬 *TikTok encontrado!*\n\n` +
        `👤 *Criador:* ${res.criador}\n` +
        `📝 *Descrição:* ${String(res.titulo || query).slice(0, 140)}` +
        (res.curtidas ? `\n❤️ *Curtidas:* ${Number(res.curtidas).toLocaleString('pt-BR')}` : '') +
        (res.duracao ? ` │ ⏱️ *Duração:* ${res.duracao}` : '');
      await sock.sendMessage(from, { video: res.buffer, caption: leg }, { quoted: msg });
    } catch (err) {
      await sock.sendMessage(from, { text: decorarNatal('TikTok Search', `✕ ${err.message}`) }, { quoted: msg });
    }
    return true;
  }

  if (cmd === 'extratorlink') {
    const fonte = query || desembrulhar(msg.message)?.extendedTextMessage?.contextInfo?.quotedMessage?.conversation || '';
    const links = fonte.match(/https?:\/\/[^\s]+/gi) || [];
    await sock.sendMessage(from, {
      text: decorarNatal('Extrator de Links', links.length ? links.map((l, i) => `${i + 1}. ${l}`).join('\n') : '◈ Nenhum link encontrado na mensagem!')
    }, { quoted: msg });
    return true;
  }

  if (['baixarimagem', 'buscarimagem', 'foto', 'img', 'pinterest', 'pinsearch', 'pinterestsearch', 'pinterest'].includes(cmd)) {
    const termo = query || (cmd === 'pinterest' ? 'miraculous aesthetic paris' : 'paris eiffel tower night');
    // Se enviou link direto do Pinterest (pin.it / pinterest.com), tenta baixar mídia real do link!
    if (cmd === 'pinterest' && /^https?:\/\//i.test(termo)) {
      try {
        const dl = await baixarMidiaRapido(termo, 'mp4');
        await sock.sendMessage(from, { video: dl.buffer, caption: decorarNatal('Pinterest · Download', `✦ *${dl.titulo || 'Pin baixado'}*`) }, { quoted: msg });
        return true;
      } catch {}
    }
    try {
      const ehPin = ['pinterest', 'pinsearch', 'pinterestsearch'].includes(cmd);
      const hit = ehPin ? ((await buscarPinterestSearch(termo, 1))[0] || await buscarImagemWebReal(termo, { modoPinterest: true })) : await buscarImagemWebReal(termo, { modoPinterest: false });
      if (hit?.buffer) {
        await sock.sendMessage(from, {
          image: hit.buffer,
          caption: decorarNatal(`${cmd === 'pinterest' ? 'Pinterest' : 'Imagem HD'} · ${termo}`, `✦ Encontrada e enviada! _(${hit.fonte})_`)
        }, { quoted: msg });
        return true;
      }
      await sock.sendMessage(from, { text: decorarNatal('Buscar Imagem', `✕ Não encontrei nenhuma imagem real para *"${termo}"*. Tente com mais detalhes (ex: *!baixarimagem ${termo} miraculous*)!`) }, { quoted: msg });
    } catch (err) {
      await sock.sendMessage(from, { text: decorarNatal('Buscar Imagem', `✕ ${err.message}`) }, { quoted: msg });
    }
    return true;
  }

  if (cmd === 'ytinfo' || cmd === 'capamusica') {
    if (!query) {
      await sock.sendMessage(from, { text: decorarNatal(`YouTube · !${cmd}`, `Informe o nome ou link!\n› Ex: *!${cmd} Miraculous Viperion*`) }, { quoted: msg });
      return true;
    }
    try {
      const res = await buscarYouTubeRapido(query, 1);
      if (!res.length) throw new Error('Nenhum vídeo encontrado.');
      const v = res[0];
      const imgRes = await axios.get(v.thumbnail, { responseType: 'arraybuffer', timeout: 10000 });
      await sock.sendMessage(from, {
        image: Buffer.from(imgRes.data),
        caption: decorarNatal(
          cmd === 'ytinfo' ? 'Informações do Vídeo' : 'Capa da Música',
          `✦ *Título:* ${v.titulo}\n◈ *Canal:* ${v.canal}\n◈ *Duração:* ${v.duracao}\n› *Link:* ${v.url}\n\n_Use !play ${v.url} para áudio ou !youtube ${v.url} para vídeo!_`
        )
      }, { quoted: msg });
    } catch (err) {
      await sock.sendMessage(from, { text: decorarNatal('YouTube Info', `✕ ${err.message}`) }, { quoted: msg });
    }
    return true;
  }

  if (cmd === 'audionota' || cmd === 'videocurto') {
    if (!query) {
      await sock.sendMessage(from, { text: decorarNatal(`Download · !${cmd}`, `Informe nome ou link!\n› Ex: *!${cmd} nome da música/vídeo*`) }, { quoted: msg });
      return true;
    }
    await sock.sendMessage(from, { text: decorarNatal('Baixando Rápido', `◈ Preparando _${query}_...`) }, { quoted: msg });
    try {
      const ehAud = cmd === 'audionota';
      const dl = await baixarMidiaRapido(query, ehAud ? 'mp3' : 'mp4');
      if (ehAud) {
        const { aplicarEfeitoAudio } = require('../utils/mediaEngine');
        const voz = await aplicarEfeitoAudio(dl.buffer, 'tovoice', 'mp3');
        await sock.sendMessage(from, { audio: voz.buffer, mimetype: voz.mimetype, ptt: true }, { quoted: msg });
      } else {
        const { editarVideoRapido } = require('../utils/mediaEngine');
        const curto = await editarVideoRapido(dl.buffer, 'cortar', { ext: 'mp4', inicio: 0, duracao: 25 });
        await sock.sendMessage(from, { video: curto, caption: decorarNatal('Vídeo Curto (25s)', `✦ *${dl.titulo || 'Vídeo'}*`) }, { quoted: msg });
      }
    } catch (err) {
      await sock.sendMessage(from, { text: decorarNatal(
          'Não foi possível baixar agora',
          `✕ *Não foi possível concluir o download de* _"${buscaFinal.slice(0, 60)}"_ *neste momento.*

` +
          `▸ *Motivo técnico:* ${err.message}
` +
          `▸ *Como resolver rápido:*
` +
          `  • Se enviou um link, tente buscar pelo *nome da música* (ex: *!play ${buscaFinal.slice(0, 24)}*)
` +
          `  • Para vídeos do TikTok, tente *!tiktoksearch <tema>*
` +
          `  • Aguarde alguns segundos e tente novamente!`
        ) }, { quoted: msg });
    }
    return true;
  }

  // ==================== 1. FIGURINHAS QUADRADAS CHEIAS (512x512) + VÍDEOS COM SOM ====================
  if (STICKER_CMDS.has(cmd)) {
    // Se mandar !fig 5 (número sem mídia), envia 5 figurinhas aleatórias divertidas!
    if (cmd === 'fig' && /^\d+$/.test(query.trim())) {
      const qN = Math.max(1, Math.min(6, parseInt(query.trim(), 10) || 3));
      const { packname: pkA, author: auA } = getAutoRenameUser(sender, pushName);
      const packs = await buscarPackFigurinhas(escolher(['meme engraçado', 'gato fofo', 'anime reação', 'desenho meme']), qN, { packname: pkA, author: auA });
      for (const w of packs) await sock.sendMessage(from, { sticker: w }, { quoted: msg });
      if (!packs.length) await sock.sendMessage(from, { text: decorarNatal('🎭 Figurinhas', 'Responda uma foto/vídeo com *!s* ou tente *!figgatos 4*!') }, { quoted: msg });
      return true;
    }
    const midia = await baixarMidiaDaMensagem(msg);
    if (!midia) {
      await sock.sendMessage(from, {
        text: decorarNatal('Criar Figurinha', '◈ Envie ou *responda* uma foto ou vídeo (mesmo com som!) com *!sticker* ou *!s*!\n› A imagem é esticada em 512×512 cheia sem bordas pretas.\n› Personalizar pacote: *!sticker Nome | Autor*')
      }, { quoted: msg });
      return true;
    }

    let { packname, author } = getAutoRenameUser(sender, pushName);
    if (query.includes('|')) {
      const [p, a] = query.split('|').map(x => x.trim());
      if (p) packname = p.slice(0, 30);
      if (a) author = a.slice(0, 30);
    } else if (query) {
      packname = query.slice(0, 30);
    }

    try {
      const animado = midia.tipo === 'video' || cmd === 'stickergif' || cmd === 'sgif';
      const webp = await criarStickerRapido(midia.buffer, {
        ext: midia.ext,
        animado,
        maxDur: 40,
        packname,
        author
      });
      await sock.sendMessage(from, { sticker: webp }, { quoted: msg });
    } catch (err) {
      await sock.sendMessage(from, { text: decorarNatal('Erro na Figurinha', `✕ ${err.message}`) }, { quoted: msg });
    }
    return true;
  }

  // ==================== 2. CONVERSORES (toimg / tomp3 / tomp4) ====================
  if (['toimg', 'paraimg', 'tomp3', 'paramp3', 'extrairaudio', 'tomp4', 'paramp4', 'comprimirvideo', 'convertergif', 'baixarstatus'].includes(cmd)) {
    const midia = await baixarMidiaDaMensagem(msg);
    if (!midia) {
      await sock.sendMessage(from, { text: decorarNatal(`Conversor · !${cmd}`, `◈ Responda uma figurinha, vídeo, foto ou áudio com *!${cmd}*!`) }, { quoted: msg });
      return true;
    }
    try {
      if (cmd === 'baixarstatus') {
        if (midia.tipo === 'image') await sock.sendMessage(from, { image: midia.buffer, caption: decorarNatal('Mídia Salva', '✦ Extraído com sucesso!') }, { quoted: msg });
        else if (midia.tipo === 'video') await sock.sendMessage(from, { video: midia.buffer, caption: decorarNatal('Mídia Salva', '✦ Extraído com sucesso!') }, { quoted: msg });
        else await sock.sendMessage(from, { audio: midia.buffer, mimetype: 'audio/mpeg' }, { quoted: msg });
        return true;
      }
      if (cmd === 'toimg' || cmd === 'paraimg') {
        const png = await converterMidiaRapido(midia.buffer, 'toimg', midia.ext);
        await sock.sendMessage(from, { image: png, caption: decorarNatal('Figurinha → Imagem', '✦ Convertido!') }, { quoted: msg });
      } else if (cmd === 'tomp3' || cmd === 'paramp3' || cmd === 'extrairaudio') {
        const mp3 = await converterMidiaRapido(midia.buffer, 'tomp3', midia.ext);
        await sock.sendMessage(from, { audio: mp3, mimetype: 'audio/mpeg', ptt: false }, { quoted: msg });
      } else {
        const mp4 = await converterMidiaRapido(midia.buffer, 'tomp4', midia.ext);
        await sock.sendMessage(from, { video: mp4, gifPlayback: cmd === 'convertergif', caption: decorarNatal('Conversão MP4', '✦ Pronto!') }, { quoted: msg });
      }
    } catch (err) {
      await sock.sendMessage(from, { text: decorarNatal('Erro na Conversão', `✕ ${err.message}`) }, { quoted: msg });
    }
    return true;
  }

  // ==================== 3. GIFS ONLINE ====================
  if (Object.prototype.hasOwnProperty.call(GIF_TERMOS, cmd)) {
    const termo = GIF_TERMOS[cmd] || query || 'winter snow';
    try {
      const data = await apiGetJson('/api/gif', { q: termo }, 12000);
      const item = data?.resultados?.length ? escolher(data.resultados) : null;
      if (item?.mp4) {
        const res = await axios.get(item.mp4, { responseType: 'arraybuffer', timeout: 10000 });
        await sock.sendMessage(from, {
          video: Buffer.from(res.data),
          gifPlayback: true,
          caption: decorarNatal(`GIF · ${termo}`, '✦ Entregue animado!')
        }, { quoted: msg });
        return true;
      }
    } catch {}
    try {
      const gWeb = await buscarGifWebReal(termo);
      if (gWeb?.buffer) {
        await sock.sendMessage(from, { video: gWeb.buffer, gifPlayback: true, caption: decorarNatal(`GIF · ${termo}`, `✦ Entregue animado! _(${gWeb.fonte})_`) }, { quoted: msg });
        return true;
      }
    } catch {}
    await sock.sendMessage(from, { text: decorarNatal('GIF', `Nenhum GIF encontrado para *"${termo}"*.`) }, { quoted: msg });
    return true;
  }

  // ==================== 4. WALLPAPERS (IMAGENS REAIS HD!) ====================
  if (WALLPAPER_TERMOS[cmd]) {
    const termo = query || WALLPAPER_TERMOS[cmd];
    try {
      const hit = await buscarImagemWebReal(`${termo} wallpaper hd`, { modoPinterest: false }) || await buscarImagemWebReal(termo);
      if (hit?.buffer) {
        await sock.sendMessage(from, { image: hit.buffer, caption: decorarNatal(`Wallpaper · ${termo}`, `✦ Alta resolução pronta! _(${hit.fonte})_`) }, { quoted: msg });
        return true;
      }
    } catch {}
    await sock.sendMessage(from, { text: decorarNatal('Wallpaper', `✕ Não consegui carregar wallpaper para *"${termo}"* agora. Tente outro termo!`) }, { quoted: msg });
    return true;
  }

  // ==================== 5. LETRAS & CIFRAS ====================
  if (cmd === 'letramusica' || cmd === 'cifra') {
    if (!query) {
      await sock.sendMessage(from, { text: decorarNatal('Letras & Cifras', `Digite o nome da música!\n› Exemplo: *!${cmd} PinkPantheress Pain*`) }, { quoted: msg });
      return true;
    }
    try {
      const data = await apiGetJson('/api/lyrics', { q: query }, 15000);
      const letraCurta = String(data.letra || '').slice(0, 2800);
      const extraCifra = cmd === 'cifra' ? `\n\n◈ *Cifra:* https://www.cifraclub.com.br/?q=${encodeURIComponent(data.musica + ' ' + data.artista)}` : '';
      await sock.sendMessage(from, { text: decorarNatal(`${data.musica} · ${data.artista}`, `${letraCurta}${extraCifra}`) }, { quoted: msg });
    } catch {
      await sock.sendMessage(from, { text: decorarNatal('Letra', `Não encontrei a letra de *"${query}"*.`) }, { quoted: msg });
    }
    return true;
  }

  // ==================== 6. LISTA YOUTUBE (!ytlista) & CAPA (!ytcapa) ====================
  if (cmd === 'ytlista' || cmd === 'ytcapa') {
    if (!query) {
      await sock.sendMessage(from, { text: decorarNatal(`YouTube · !${cmd}`, `Digite o nome ou link!\n› Exemplo: *!${cmd} PinkPantheress Pain*`) }, { quoted: msg });
      return true;
    }
    try {
      const res = await buscarYouTubeRapido(query, cmd === 'ytcapa' ? 1 : 5);
      if (!res.length) throw new Error('Nenhum resultado encontrado.');
      if (cmd === 'ytcapa') {
        const v = res[0];
        const imgRes = await axios.get(v.thumbnail, { responseType: 'arraybuffer', timeout: 10000 });
        await sock.sendMessage(from, {
          image: Buffer.from(imgRes.data),
          caption: decorarNatal('Capa do Vídeo', `◈ *Título:* ${v.titulo}\n◈ *Canal:* ${v.canal} │ *Duração:* ${v.duracao}\n› ${v.url}`)
        }, { quoted: msg });
      } else {
        const lista = res.map((v, i) => `${i + 1}. *${v.titulo}*\n   ◈ ${v.canal} │ ${v.duracao}\n   › ${v.url}`).join('\n\n');
        await sock.sendMessage(from, { text: decorarNatal(`Lista YouTube · ${query}`, lista) }, { quoted: msg });
      }
    } catch (err) {
      await sock.sendMessage(from, { text: decorarNatal('YouTube', `✕ ${err.message}`) }, { quoted: msg });
    }
    return true;
  }

  // ==================== 7. DOWNLOADS DE ÁUDIO & VÍDEO (!play, !youtube, !ytbusca, !tiktok...) ====================
  if (AUDIO_CMDS.has(cmd) || VIDEO_CMDS.has(cmd)) {
    const estilosAuto = { phonk: 'phonk music', lofi: 'lofi hip hop winter', rockdl: 'rock music', popdl: 'pop hits', rapdl: 'rap music', trapdl: 'trap music', acusticodl: 'acoustic guitar chill', remixdl: 'remix music', instrumental: 'instrumental guitar' };
    const buscaFinal = query || estilosAuto[cmd] || '';
    if (!buscaFinal) {
      const ex = cmd === 'youtube' ? '*!youtube https://youtu.be/...*' : cmd === 'ytbusca' ? '*!ytbusca música edit*' : `*!${cmd} nome ou link*`;
      await sock.sendMessage(from, { text: decorarNatal(`Download · !${cmd}`, `Envie o link ou nome após o comando!\n› Exemplo: ${ex}`) }, { quoted: msg });
      return true;
    }

    const ehAudio = AUDIO_CMDS.has(cmd);
    // Reação instantânea sem travar com texto extra de espera (deixa o !play muito mais rápido!)
    await sock.sendMessage(from, { react: { text: ehAudio ? '🎧' : '🎬', key: msg.key } }).catch(() => {});

    try {
      const dl = await baixarMidiaRapido(buscaFinal, ehAudio ? 'mp3' : 'mp4');
      const tituloLimpo = decodificarEntidadesHtml(dl.titulo || buscaFinal);
      const autorLimpo = decodificarEntidadesHtml(dl.autor || (ehAudio ? 'Música HD' : 'YouTube'));
      const thumb = dl.thumbnail || (dl.url && dl.url.includes('watch?v=') ? `https://i.ytimg.com/vi/${dl.url.split('v=')[1].slice(0, 11)}/hqdefault.jpg` : null);
      const ehTik = cmd === 'tikmp3' || cmd === 'tiktokmp3' || /tiktok\.com/i.test(buscaFinal);

      if (ehAudio) {
        // GARANTE envio do Banner Pink Neon (estilo 210995) ou Card TikTok junto com o áudio!
        let cardPlay = null;
        try {
          cardPlay = ehTik
            ? await gerarCardTikTokAudioV32({ titulo: tituloLimpo, autor: autorLimpo, thumbUrl: thumb })
            : await gerarCardPlayNeonV33({
                titulo: tituloLimpo,
                canal: autorLimpo,
                duracao: dl.duracao || 'Completa',
                thumbnailUrl: thumb,
                plataforma: /youtu/i.test(dl.url || '') ? 'YOUTUBE' : 'MÚSICA HD'
              });
        } catch (cardErr) {
          console.log('[CARD PLAY AVISO]', cardErr.message);
          try {
            cardPlay = await gerarCardPlayNeonV33({ titulo: tituloLimpo, canal: autorLimpo, duracao: dl.duracao || 'HD', thumbnailUrl: null, plataforma: 'YOUTUBE' });
          } catch {}
        }

        if (cardPlay) {
          await sock.sendMessage(from, {
            image: cardPlay,
            caption: decorarNatal('♪ Tocando Agora!', `🎵 *${tituloLimpo}*\n👤 *Artista/Canal:* ${autorLimpo}${dl.duracao ? `  │  ⏱️ *Duração:* ${dl.duracao}` : ''}${dl.url ? `\n🔗 ${dl.url}` : ''}`)
          }, { quoted: msg });
        }

        // Envia o áudio completo!
        await sock.sendMessage(from, {
          audio: dl.buffer,
          mimetype: dl.mimetype || 'audio/mpeg',
          ptt: false
        }, { quoted: msg });
      } else {
        // Banner Pink Neon para downloads de vídeo também!
        try {
          const cardVid = await gerarCardPlayNeonV33({
            titulo: tituloLimpo,
            canal: autorLimpo,
            duracao: dl.duracao || 'HD',
            thumbnailUrl: thumb,
            plataforma: ehTik ? 'TIKTOK' : 'YOUTUBE'
          });
          if (cardVid) {
            await sock.sendMessage(from, {
              image: cardVid,
              caption: decorarNatal('🎬 Vídeo Pronto!', `✦ *${tituloLimpo}*\n👤 *Canal:* ${autorLimpo}${dl.duracao ? `  │  ⏱️ *Duração:* ${dl.duracao}` : ''}`)
            }, { quoted: msg });
          }
        } catch {}

        await sock.sendMessage(from, {
          video: dl.buffer,
          caption: `🎬 *${tituloLimpo}*${dl.url ? `\n🔗 ${dl.url}` : ''}`
        }, { quoted: msg });
      }
    } catch (err) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Não foi possível baixar agora',
          `✕ *Não foi possível concluir o download de* _"${buscaFinal.slice(0, 60)}"_ *neste momento.*\n\n` +
          `▸ *Motivo técnico:* ${err.message}\n` +
          `▸ *Como resolver rápido:*\n` +
          `  • Se enviou um link, tente buscar pelo *nome da música* (ex: *!play ${buscaFinal.slice(0, 24)}*)\n` +
          `  • Para vídeos do TikTok, tente *!tiktoksearch <tema>*\n` +
          `  • Aguarde alguns segundos e tente novamente!`
        )
      }, { quoted: msg });
    }
    return true;
  }

  return false;
}

module.exports = { handleDownloads, ALL_DOWNLOAD_COMMANDS: DOWNLOAD_COMMANDS };
