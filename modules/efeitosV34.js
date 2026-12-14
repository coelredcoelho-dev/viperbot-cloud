const fs = require('fs');
const path = require('path');
const os = require('os');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { decorarNatal } = require('../utils/natal');
const { resolverNomeLimpo } = require('../utils/jidResolver');
const { svgToPng, bufferToDataUri, escRich, fontSizeRichAuto } = require('../utils/graphics');
const { prepararEmojisTexto, renderLinhaColoridaSvg, FONT_CLEAN } = require('../utils/emojiEngine');
const { comandoExiste, rodarBinarioSeguro, criarStickerRapido } = require('../utils/mediaEngine');

const TEMP_V34 = path.join(os.tmpdir(), 'viper_v34_fx');
if (!fs.existsSync(TEMP_V34)) fs.mkdirSync(TEMP_V34, { recursive: true });

const ALL_EFEITOS_V34_COMMANDS = [
  // 13 Efeitos de Foto / Imagem (FFmpeg & SVG HD!)
  'pixelart', 'desenho', 'sketch', 'cyberpunk', 'vaporwave', 'termico', 'oleo', 'pintura',
  'molduraneon', 'polaroid', 'cartaz', 'triggered', 'trig', 'wasted', 'jail', 'presoimg', 'bolha',
  // 6 Novos Geradores Criativos de Figurinha!
  'figpolaroid', 'figquadrada', 'figcoracao', 'figestrela', 'figtexto', 'ttp', 'figmeme',
  // 5 Novos Efeitos de Vídeo & Áudio!
  'videoboomerang', 'videopretoebranco', 'videoneon', 'nightcore', 'slowed'
];

function desembrulhar(raw) {
  let m = raw;
  if (!m) return null;
  if (m.ephemeralMessage?.message) m = m.ephemeralMessage.message;
  if (m.viewOnceMessage?.message) m = m.viewOnceMessage.message;
  if (m.viewOnceMessageV2?.message) m = m.viewOnceMessageV2.message;
  return m;
}

async function baixarMidiaFx(msg) {
  const m = desembrulhar(msg.message);
  const q = desembrulhar(m?.extendedTextMessage?.contextInfo?.quotedMessage);
  for (const f of [m, q].filter(Boolean)) {
    for (const [k, tipo, ext] of [['imageMessage','image','jpg'], ['videoMessage','video','mp4'], ['audioMessage','audio','ogg']]) {
      if (f[k]) {
        const stream = await downloadContentFromMessage(f[k], tipo);
        let b = Buffer.from([]);
        for await (const c of stream) b = Buffer.concat([b, c]);
        return { tipo, ext, buffer: b };
      }
    }
  }
  return null;
}

function limparTmp(...paths) {
  for (const p of paths) {
    try { if (p && fs.existsSync(p)) fs.unlinkSync(p); } catch {}
  }
}

async function rodarFiltroImagemFFmpeg(buf, ext, vfString) {
  if (!comandoExiste('ffmpeg')) throw new Error('FFmpeg não disponível neste servidor.');
  const st = `fx34_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const inP = path.join(TEMP_V34, `${st}.${ext}`);
  const outP = path.join(TEMP_V34, `${st}_out.jpg`);
  fs.writeFileSync(inP, buf);
  try {
    await rodarBinarioSeguro('ffmpeg', ['-nostdin', '-y', '-i', inP, '-vf', vfString, '-q:v', '2', outP], 25000);
    return fs.readFileSync(outP);
  } finally {
    limparTmp(inP, outP);
  }
}

async function handleEfeitosV34(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_EFEITOS_V34_COMMANDS.includes(cmd)) return false;

  const nome = resolverNomeLimpo(sender, pushName);
  const textoArg = args.join(' ').trim();

  // ==================== 1. FIGURINHA DE TEXTO TRANSPARENTE (!figtexto / !ttp) ====================
  if (cmd === 'figtexto' || cmd === 'ttp') {
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal('✨ Figurinha de Texto', 'Escreva o texto após o comando!\n› Ex: *!figtexto ViperBot no topo ✨*') }, { quoted: msg });
      return true;
    }
    await prepararEmojisTexto(textoArg);
    const words = textoArg.trim().split(/\s+/);
    const linhas = [];
    let cur = '';
    for (const wd of words) {
      const cand = cur ? `${cur} ${wd}` : wd;
      if ([...cand].length <= 13) cur = cand;
      else { if (cur) linhas.push(cur); cur = [...wd].slice(0, 13).join(''); }
      if (linhas.length >= 5) break;
    }
    if (cur && linhas.length < 5) linhas.push(cur);

    const fsSz = linhas.length <= 2 ? 78 : (linhas.length <= 3 ? 62 : 48);
    const y0 = Math.round(256 - ((linhas.length - 1) * (fsSz + 10)) / 2 + fsSz * 0.32);
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  ${linhas.map((ln, i) => `
    <text x="256" y="${y0 + i * (fsSz + 10)}" text-anchor="middle" fill="#ffffff" stroke="#09090b" stroke-width="14" stroke-linejoin="round" paint-order="stroke" font-family="${FONT_CLEAN}" font-size="${fsSz}" font-weight="bold">${escRich(ln)}</text>`).join('')}
</svg>`;
    const png = svgToPng(svg);
    if (png) {
      const webp = await criarStickerRapido(png, { ext: 'png', animado: false, packname: 'ViperBot · Texto', author: nome });
      await sock.sendMessage(from, { sticker: webp }, { quoted: msg });
    }
    return true;
  }

  // ==================== 2. EFEITOS DE ÁUDIO (!nightcore / !slowed) ====================
  if (cmd === 'nightcore' || cmd === 'slowed') {
    const midia = await baixarMidiaFx(msg);
    if (!midia || (midia.tipo !== 'audio' && midia.tipo !== 'video')) {
      await sock.sendMessage(from, { text: decorarNatal(`🎧 Efeito ${cmd.toUpperCase()}`, `Responda um áudio ou vídeo com *!${cmd}*!`) }, { quoted: msg });
      return true;
    }
    if (!comandoExiste('ffmpeg')) return true;
    const st = `aud34_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const inP = path.join(TEMP_V34, `${st}.${midia.ext}`);
    const outP = path.join(TEMP_V34, `${st}_out.mp3`);
    fs.writeFileSync(inP, midia.buffer);
    const af = cmd === 'nightcore'
      ? 'asetrate=44100*1.22,aresample=44100,bass=g=3'
      : 'asetrate=44100*0.84,aresample=44100,aecho=0.8:0.88:55:0.35';
    try {
      await rodarBinarioSeguro('ffmpeg', ['-nostdin', '-y', '-i', inP, '-vn', '-af', af, '-b:a', '128k', outP], 35000);
      await sock.sendMessage(from, { audio: fs.readFileSync(outP), mimetype: 'audio/mpeg', ptt: false }, { quoted: msg });
    } catch (e) {
      await sock.sendMessage(from, { text: decorarNatal('Efeito Áudio', `✕ ${e.message}`) }, { quoted: msg });
    } finally {
      limparTmp(inP, outP);
    }
    return true;
  }

  // ==================== 3. EFEITOS DE VÍDEO (!videoboomerang, !videopretoebranco, !videoneon) ====================
  if (['videoboomerang', 'videopretoebranco', 'videoneon'].includes(cmd)) {
    const midia = await baixarMidiaFx(msg);
    if (!midia || midia.tipo !== 'video') {
      await sock.sendMessage(from, { text: decorarNatal(`🎬 Efeito Vídeo · !${cmd}`, `Envie ou responda um vídeo curto com *!${cmd}*!`) }, { quoted: msg });
      return true;
    }
    if (!comandoExiste('ffmpeg')) return true;
    const st = `vid34_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const inP = path.join(TEMP_V34, `${st}.${midia.ext}`);
    const outP = path.join(TEMP_V34, `${st}_out.mp4`);
    fs.writeFileSync(inP, midia.buffer);
    try {
      let argsFF = [];
      if (cmd === 'videoboomerang') {
        argsFF = [
          '-nostdin', '-y', '-t', '4', '-i', inP,
          '-filter_complex', '[0:v]scale=min(480\\,iw):-2,scale=trunc(iw/2)*2:trunc(ih/2)*2,split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1:a=0,format=yuv420p[v]',
          '-map', '[v]', '-an', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '24', '-movflags', '+faststart', outP
        ];
      } else if (cmd === 'videopretoebranco') {
        argsFF = [
          '-nostdin', '-y', '-t', '20', '-i', inP,
          '-vf', 'hue=s=0,eq=contrast=1.22,scale=trunc(iw/2)*2:trunc(ih/2)*2',
          '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '24', '-c:a', 'aac', '-movflags', '+faststart', outP
        ];
      } else {
        argsFF = [
          '-nostdin', '-y', '-t', '20', '-i', inP,
          '-vf', 'eq=saturation=2.1:contrast=1.25,colorbalance=rs=0.18:bs=0.22:gm=-0.08,scale=trunc(iw/2)*2:trunc(ih/2)*2',
          '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '24', '-c:a', 'aac', '-movflags', '+faststart', outP
        ];
      }
      await rodarBinarioSeguro('ffmpeg', argsFF, 45000);
      await sock.sendMessage(from, {
        video: fs.readFileSync(outP),
        gifPlayback: cmd === 'videoboomerang',
        caption: decorarNatal(`🎬 ${cmd.toUpperCase()}`, '✦ Efeito aplicado com sucesso!')
      }, { quoted: msg });
    } catch (e) {
      await sock.sendMessage(from, { text: decorarNatal('Efeito Vídeo', `✕ ${e.message}`) }, { quoted: msg });
    } finally {
      limparTmp(inP, outP);
    }
    return true;
  }

  // ==================== 4. TODOS OS EFEITOS DE FOTO & NOVOS GERADORES DE FIGURINHA ====================
  const midia = await baixarMidiaFx(msg);
  if (!midia || midia.tipo !== 'image') {
    await sock.sendMessage(from, {
      text: decorarNatal(`🎨 Estúdio v34 · !${cmd}`, `Envie ou responda uma *foto* com *!${cmd}*${['polaroid','figpolaroid','cartaz','figmeme'].includes(cmd) ? ' <texto opcional>' : ''}!`)
    }, { quoted: msg });
    return true;
  }

  // 4A. Filtros FFmpeg reais em imagem (pixelart, desenho/sketch, cyberpunk, vaporwave, termico, oleo/pintura)
  const FFMPEG_IMG_FX = {
    pixelart:  'scale=64:-1:flags=neighbor,scale=720:-1:flags=neighbor',
    desenho:   'format=gray,edgedetect=low=0.08:high=0.28,negate,eq=contrast=1.5',
    sketch:    'format=gray,edgedetect=low=0.08:high=0.28,negate,eq=contrast=1.5',
    cyberpunk: 'eq=contrast=1.28:saturation=1.95:brightness=0.03,colorbalance=rs=0.25:bs=0.30:gm=-0.12',
    vaporwave: 'eq=saturation=1.75:contrast=1.18,colorbalance=rs=0.28:gs=-0.10:bs=0.34:rh=0.15',
    termico:   'format=gray,pseudocolor=preset=inferno',
    oleo:      'hqdn3d=8:8:6:6,unsharp=5:5:1.4:5:5:0.0,eq=saturation=1.45:contrast=1.15',
    pintura:   'hqdn3d=8:8:6:6,unsharp=5:5:1.4:5:5:0.0,eq=saturation=1.45:contrast=1.15'
  };
  if (FFMPEG_IMG_FX[cmd]) {
    try {
      const outBuf = await rodarFiltroImagemFFmpeg(midia.buffer, midia.ext, FFMPEG_IMG_FX[cmd]);
      await sock.sendMessage(from, { image: outBuf, caption: decorarNatal(`🎨 Efeito ${cmd.toUpperCase()}`, '✦ Transformação visual concluída!') }, { quoted: msg });
    } catch (e) {
      await sock.sendMessage(from, { text: decorarNatal('Efeito Imagem', `✕ ${e.message}`) }, { quoted: msg });
    }
    return true;
  }

  // 4B. Montagens SVG HD (polaroid, figpolaroid, molduraneon, cartaz, triggered, wasted, jail, bolha, figquadrada, figcoracao, figestrela, figmeme!)
  const imgUri = bufferToDataUri(midia.buffer);
  await prepararEmojisTexto(textoArg);

  if (cmd === 'polaroid' || cmd === 'figpolaroid') {
    const leg = textoArg || `${nome} · ${new Date().toLocaleDateString('pt-BR')}`;
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="680" height="820" viewBox="0 0 680 820">
  <defs><clipPath id="polClip"><rect x="44" y="44" width="592" height="592" rx="6" /></clipPath></defs>
  <rect width="680" height="820" rx="14" fill="#fafafa" stroke="#e4e4e7" stroke-width="4" />
  <image href="${imgUri}" x="44" y="44" width="592" height="592" preserveAspectRatio="xMidYMid slice" clip-path="url(#polClip)" />
  <rect x="44" y="44" width="592" height="592" fill="none" stroke="#d4d4d8" stroke-width="2" />
  ${renderLinhaColoridaSvg({ texto: leg.slice(0, 32), x: 340, y: 726, fontSize: 34, fill: '#27272a', fontWeight: 'bold', fontStyle: 'italic', anchor: 'middle' }).svg}
  <text x="340" y="772" text-anchor="middle" fill="#71717a" font-family="${FONT_CLEAN}" font-size="18">${new Date().toLocaleDateString('pt-BR')} · Polaroid</text>
</svg>`;
    const png = svgToPng(svg);
    if (png) {
      if (cmd === 'figpolaroid') {
        const webp = await criarStickerRapido(png, { ext: 'png', animado: false, packname: 'ViperBot · Polaroid', author: nome });
        await sock.sendMessage(from, { sticker: webp }, { quoted: msg });
      } else {
        await sock.sendMessage(from, { image: png, caption: decorarNatal('📸 Polaroid Pronta!', `✦ _${leg}_`) }, { quoted: msg });
      }
    }
    return true;
  }

  if (cmd === 'molduraneon' || cmd === 'figquadrada') {
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="640" height="640" viewBox="0 0 640 640">
  <defs>
    <linearGradient id="mnG" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#ff1e8e" /><stop offset="50%" stop-color="#a855f7" /><stop offset="100%" stop-color="#22d3ee" /></linearGradient>
    <clipPath id="mnC"><rect x="34" y="34" width="572" height="572" rx="34" /></clipPath>
  </defs>
  <rect width="640" height="640" fill="#090412" />
  <image href="${imgUri}" x="34" y="34" width="572" height="572" preserveAspectRatio="xMidYMid slice" clip-path="url(#mnC)" />
  <rect x="34" y="34" width="572" height="572" rx="34" fill="none" stroke="url(#mnG)" stroke-width="14" />
  <polygon points="44,12 596,12 628,44 628,596 596,628 44,628 12,596 12,44" fill="none" stroke="url(#mnG)" stroke-opacity="0.55" stroke-width="4" />
</svg>`;
    const png = svgToPng(svg);
    if (png) {
      if (cmd === 'figquadrada') {
        const webp = await criarStickerRapido(png, { ext: 'png', animado: false, packname: 'ViperBot · Neon', author: nome });
        await sock.sendMessage(from, { sticker: webp }, { quoted: msg });
      } else {
        await sock.sendMessage(from, { image: png, caption: decorarNatal('✨ Moldura Neon Aplicada!', '✦ Pronta para perfil ou status!') }, { quoted: msg });
      }
    }
    return true;
  }

  if (cmd === 'figcoracao' || cmd === 'figestrela' || cmd === 'bolha') {
    const shape = cmd === 'figcoracao'
      ? `<path d="M 256 462 C 256 462 42 332 42 184 C 42 104 106 54 176 54 C 218 54 244 82 256 108 C 268 82 294 54 336 54 C 406 54 470 104 470 184 C 470 332 256 462 256 462 Z" />`
      : (cmd === 'figestrela'
        ? `<polygon points="256,22 324,174 490,192 364,302 400,466 256,382 112,466 148,302 22,192 188,174" />`
        : `<circle cx="256" cy="256" r="236" />`);
    const strokeCor = cmd === 'figcoracao' ? '#f43f5e' : (cmd === 'figestrela' ? '#facc15' : '#38bdf8');
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs><clipPath id="sh34">${shape}</clipPath></defs>
  <image href="${imgUri}" x="0" y="0" width="512" height="512" preserveAspectRatio="xMidYMid slice" clip-path="url(#sh34)" />
  <g fill="none" stroke="${strokeCor}" stroke-width="12">${shape}</g>
  ${cmd === 'bolha' ? '<ellipse cx="176" cy="140" rx="68" ry="34" fill="#ffffff" fill-opacity="0.32" transform="rotate(-28 176 140)" />' : ''}
</svg>`;
    const png = svgToPng(svg);
    if (png) {
      if (cmd === 'bolha') await sock.sendMessage(from, { image: png, caption: decorarNatal('🫧 Efeito Bolha', '✦ Foto em bolha pronta!') }, { quoted: msg });
      else {
        const webp = await criarStickerRapido(png, { ext: 'png', animado: false, packname: `ViperBot · ${cmd}`, author: nome });
        await sock.sendMessage(from, { sticker: webp }, { quoted: msg });
      }
    }
    return true;
  }

  if (cmd === 'wasted' || cmd === 'triggered' || cmd === 'trig' || cmd === 'jail' || cmd === 'presoimg' || cmd === 'cartaz' || cmd === 'figmeme') {
    let overlay = '';
    let filterAttr = '';
    if (cmd === 'wasted') {
      filterAttr = 'filter="url(#gGray)"';
      overlay = `
        <rect x="0" y="250" width="640" height="140" fill="#000000" fill-opacity="0.72" />
        <text x="320" y="346" text-anchor="middle" fill="#ef4444" stroke="#000000" stroke-width="8" paint-order="stroke" font-family="${FONT_CLEAN}" font-size="88" font-weight="bold">WASTED</text>`;
    } else if (cmd === 'triggered' || cmd === 'trig') {
      overlay = `
        <rect width="640" height="640" fill="#dc2626" fill-opacity="0.28" />
        <rect x="0" y="510" width="640" height="130" fill="#dc2626" />
        <text x="320" y="600" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="84" font-weight="bold">TRIGGERED</text>`;
    } else if (cmd === 'jail' || cmd === 'presoimg') {
      filterAttr = 'filter="url(#gGray)"';
      const bars = [80, 176, 272, 368, 464, 560].map(x => `<rect x="${x}" y="0" width="22" height="640" fill="#18181b" stroke="#52525b" stroke-width="3" />`).join('');
      overlay = `${bars}<rect x="0" y="530" width="640" height="110" fill="#09090b" fill-opacity="0.82" /><text x="320" y="602" text-anchor="middle" fill="#facc15" font-family="${FONT_CLEAN}" font-size="52" font-weight="bold">PRESO EM FLAGRANTE</text>`;
    } else if (cmd === 'cartaz') {
      const tit = (textoArg || 'ESTREIA NOS CINEMAS').toUpperCase().slice(0, 24);
      overlay = `
        <rect x="0" y="0" width="640" height="110" fill="#000000" fill-opacity="0.6" />
        <text x="320" y="62" text-anchor="middle" fill="#facc15" font-family="${FONT_CLEAN}" font-size="24" font-weight="bold">UMA PRODUÇÃO ORIGINAL VIPERBOT</text>
        <rect x="0" y="490" width="640" height="150" fill="#000000" fill-opacity="0.72" />
        <text x="320" y="568" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="${fontSizeRichAuto(tit, 56, 16, 30)}" font-weight="bold">${escRich(tit)}</text>
        <text x="320" y="616" text-anchor="middle" fill="#cbd5e1" font-family="${FONT_CLEAN}" font-size="18">EM BREVE EM TODOS OS GRUPOS · 2026</text>`;
    } else {
      // !figmeme topo | baixo
      const [topT, botT] = (textoArg || 'QUANDO O BOT | FUNCIONA PERFEITO').split('|').map(x => x.trim().toUpperCase());
      overlay = `
        <text x="320" y="76" text-anchor="middle" fill="#ffffff" stroke="#000000" stroke-width="12" paint-order="stroke" font-family="${FONT_CLEAN}" font-size="${fontSizeRichAuto(topT || '', 54, 16, 28)}" font-weight="bold">${escRich((topT || '').slice(0, 26))}</text>
        <text x="320" y="602" text-anchor="middle" fill="#ffffff" stroke="#000000" stroke-width="12" paint-order="stroke" font-family="${FONT_CLEAN}" font-size="${fontSizeRichAuto(botT || '', 54, 16, 28)}" font-weight="bold">${escRich((botT || '').slice(0, 26))}</text>`;
    }

    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="640" height="640" viewBox="0 0 640 640">
  <defs><filter id="gGray"><feColorMatrix type="saturate" values="0" /></filter></defs>
  <image href="${imgUri}" x="0" y="0" width="640" height="640" preserveAspectRatio="xMidYMid slice" ${filterAttr} />
  ${overlay}
</svg>`;
    const png = svgToPng(svg);
    if (png) {
      if (cmd === 'figmeme') {
        const webp = await criarStickerRapido(png, { ext: 'png', animado: false, packname: 'ViperBot · Meme', author: nome });
        await sock.sendMessage(from, { sticker: webp }, { quoted: msg });
      } else {
        await sock.sendMessage(from, { image: png, caption: decorarNatal(`🎬 ${cmd.toUpperCase()}`, '✦ Montagem gerada!') }, { quoted: msg });
      }
    }
    return true;
  }

  return false;
}

module.exports = { handleEfeitosV34, ALL_EFEITOS_V34_COMMANDS };
