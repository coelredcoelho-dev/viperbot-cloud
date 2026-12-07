const fs = require('fs');
const axios = require('axios');
const { comandoExiste, rodarBinarioSeguro } = require('./mediaEngine');

async function enviarGifOuImagem(sock, from, msg, caminhoArquivo, caption = '') {
  const mp4Alternativo = caminhoArquivo.replace(/\.gif$/i, '_v23.mp4');

  if (caminhoArquivo.toLowerCase().endsWith('.gif') && fs.existsSync(caminhoArquivo) && !fs.existsSync(mp4Alternativo) && comandoExiste('ffmpeg')) {
    try {
      await rodarBinarioSeguro('ffmpeg', [
        '-nostdin', '-y', '-i', caminhoArquivo,
        '-an', '-movflags', '+faststart', '-pix_fmt', 'yuv420p',
        '-profile:v', 'baseline', '-level', '3.0',
        '-vf', 'fps=18,scale=min(540\\,iw):-2:flags=lanczos,scale=trunc(iw/2)*2:trunc(ih/2)*2',
        '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '23',
        mp4Alternativo
      ], 35000);
    } catch {}
  }

  if (fs.existsSync(mp4Alternativo) && fs.statSync(mp4Alternativo).size > 2000) {
    return sock.sendMessage(from, {
      video: fs.readFileSync(mp4Alternativo),
      gifPlayback: true,
      caption
    }, msg ? { quoted: msg } : {});
  }

  if (fs.existsSync(caminhoArquivo)) {
    return sock.sendMessage(from, {
      image: fs.readFileSync(caminhoArquivo),
      caption
    }, msg ? { quoted: msg } : {});
  }

  return sock.sendMessage(from, { text: caption }, msg ? { quoted: msg } : {});
}

async function buscarGifOnline(termo) {
  try {
    const apiKey = process.env.TENOR_API_KEY || 'LIVDSRZULELA';
    const url = `https://g.tenor.com/v1/search?q=${encodeURIComponent(termo)}&key=${apiKey}&limit=8&media_filter=minimal`;
    const { data } = await axios.get(url, { timeout: 6000 });
    if (!data?.results?.length) return null;
    const item = data.results[Math.floor(Math.random() * data.results.length)];
    const media = item.media?.[0];
    return {
      mp4: media?.mp4?.url || media?.tinygif?.url || null,
      gif: media?.gif?.url || null
    };
  } catch {
    return null;
  }
}

async function enviarGifOnline(sock, from, msg, termo, caption, fallbackLocal = null) {
  const online = await buscarGifOnline(termo);
  if (online?.mp4 && online.mp4.endsWith('.mp4')) {
    try {
      const res = await axios.get(online.mp4, { responseType: 'arraybuffer', timeout: 8000 });
      return sock.sendMessage(from, {
        video: Buffer.from(res.data),
        gifPlayback: true,
        caption
      }, msg ? { quoted: msg } : {});
    } catch {}
  }
  if (fallbackLocal) {
    return enviarGifOuImagem(sock, from, msg, fallbackLocal, caption);
  }
  return sock.sendMessage(from, { text: caption }, msg ? { quoted: msg } : {});
}

module.exports = { enviarGifOuImagem, buscarGifOnline, enviarGifOnline };
