const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawn, spawnSync } = require('child_process');
const axios = require('axios');

const TEMP_DIR = path.join(os.tmpdir(), 'viper_media_v8');
if (!fs.existsSync(TEMP_DIR)) fs.mkdirSync(TEMP_DIR, { recursive: true });

function comandoExiste(bin) {
  const r = spawnSync('which', [bin], { encoding: 'utf8' });
  return r.status === 0;
}

function limparArquivo(p) {
  try { if (p && fs.existsSync(p)) fs.unlinkSync(p); } catch {}
}

// Semáforo Anti-OOM v65.2: no Render (512MB RAM), roda 1 FFmpeg/Python pesado por vez + `-threads 1`!
const _filaBinarioPesado = [];
let _binariosPesadosAtivos = 0;
const _MAX_BINARIOS_PESADOS = process.env.RENDER ? 1 : 2;

function _adquirirSlotPesado() {
  if (_binariosPesadosAtivos < _MAX_BINARIOS_PESADOS) {
    _binariosPesadosAtivos++;
    return Promise.resolve();
  }
  return new Promise(resolve => _filaBinarioPesado.push(resolve));
}
function _liberarSlotPesado() {
  if (_filaBinarioPesado.length > 0) {
    const prox = _filaBinarioPesado.shift();
    prox();
  } else {
    _binariosPesadosAtivos = Math.max(0, _binariosPesadosAtivos - 1);
  }
}

async function rodarBinarioSeguro(bin, args, timeoutMs = 45000) {
  const ehPesado = bin === 'ffmpeg' || bin === 'python3' || bin === 'rsvg-convert';
  const argsFinais = (process.env.RENDER && bin === 'ffmpeg' && Array.isArray(args))
    ? args.map((a, i) => (i > 0 && args[i - 1] === '-threads' && a === '0' ? '1' : a))
    : args;
  if (ehPesado) await _adquirirSlotPesado();
  try {
    return await _rodarBinarioInterno(bin, argsFinais, timeoutMs);
  } finally {
    if (ehPesado) _liberarSlotPesado();
  }
}

function _rodarBinarioInterno(bin, args, timeoutMs = 45000) {
  return new Promise((resolve, reject) => {
    let stdout = '';
    let stderr = '';
    let finalizado = false;

    const proc = spawn(bin, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, PYTHONUNBUFFERED: '1' }
    });

    const timer = setTimeout(() => {
      if (!finalizado) {
        finalizado = true;
        try { proc.kill('SIGKILL'); } catch {}
        reject(new Error(`Tempo limite (${Math.round(timeoutMs / 1000)}s) excedido em ${bin}.`));
      }
    }, timeoutMs);

    proc.stdout.on('data', d => {
      if (stdout.length < 2 * 1024 * 1024) stdout += d.toString('utf8');
    });
    proc.stderr.on('data', d => {
      if (stderr.length < 512 * 1024) stderr += d.toString('utf8');
    });

    proc.on('error', err => {
      if (finalizado) return;
      finalizado = true;
      clearTimeout(timer);
      reject(err);
    });

    proc.on('close', code => {
      if (finalizado) return;
      finalizado = true;
      clearTimeout(timer);
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error((stderr || stdout || `${bin} falhou (código ${code})`).slice(-320)));
    });
  });
}

function criarExifSticker(packname = '𝒱𝒾𝓅𝑒𝓇𝐵𝑜𝓉 · ∞', author = 'Coelred') {
  const json = JSON.stringify({
    'sticker-pack-id': 'com.viperbot.temporessonado',
    'sticker-pack-name': packname,
    'sticker-pack-publisher': author,
    'emojis': ['🐍', '🎸', '❄']
  });
  const exifAttr = Buffer.from([
    0x49, 0x49, 0x2A, 0x00, 0x08, 0x00, 0x00, 0x00,
    0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x16, 0x00, 0x00, 0x00
  ]);
  const jsonBuf = Buffer.from(json, 'utf8');
  exifAttr.writeUInt32LE(jsonBuf.length, 14);
  return Buffer.concat([exifAttr, jsonBuf]);
}

function adicionarExifWebp(webpBuf, packname = '𝒱𝒾𝓅𝑒𝓇𝐵𝑜𝓉 · ∞', author = 'Coelred') {
  try {
    if (!Buffer.isBuffer(webpBuf) || webpBuf.length < 16) return webpBuf;
    if (webpBuf.slice(0, 4).toString('ascii') !== 'RIFF') return webpBuf;
    if (webpBuf.slice(8, 12).toString('ascii') !== 'WEBP') return webpBuf;

    const exifData = criarExifSticker(packname, author);
    const exifChunkHeader = Buffer.alloc(8);
    exifChunkHeader.write('EXIF', 0, 4, 'ascii');
    exifChunkHeader.writeUInt32LE(exifData.length, 4);
    const pad = exifData.length % 2 === 1 ? Buffer.from([0x00]) : Buffer.alloc(0);
    const exifChunk = Buffer.concat([exifChunkHeader, exifData, pad]);

    const firstFourCC = webpBuf.slice(12, 16).toString('ascii');

    if (firstFourCC === 'VP8X') {
      const out = Buffer.concat([webpBuf, exifChunk]);
      out[20] = out[20] | 0x08;
      out.writeUInt32LE(out.length - 8, 4);
      return out;
    }

    const vp8x = Buffer.alloc(18);
    vp8x.write('VP8X', 0, 4, 'ascii');
    vp8x.writeUInt32LE(10, 4);
    vp8x[8] = 0x08 | (firstFourCC === 'VP8L' ? 0x10 : 0x00);
    const wMinus1 = 511, hMinus1 = 511;
    vp8x[12] = wMinus1 & 0xff; vp8x[13] = (wMinus1 >> 8) & 0xff; vp8x[14] = (wMinus1 >> 16) & 0xff;
    vp8x[15] = hMinus1 & 0xff; vp8x[16] = (hMinus1 >> 8) & 0xff; vp8x[17] = (hMinus1 >> 16) & 0xff;

    const payload = webpBuf.slice(12);
    const body = Buffer.concat([Buffer.from('WEBP', 'ascii'), vp8x, payload, exifChunk]);
    const header = Buffer.alloc(8);
    header.write('RIFF', 0, 4, 'ascii');
    header.writeUInt32LE(body.length, 4);
    return Buffer.concat([header, body]);
  } catch {
    return webpBuf;
  }
}

/**
 * FIGURINHAS QUADRADAS CHEIAS (512x512 ESTICADAS) COM SUPORTE ATÉ 20 SEGUNDOS!
 * Ajusta automaticamente FPS/qualidade para ficar abaixo de ~950KB (limite do WhatsApp).
 */

/**
 * Injeta metadados EXIF oficiais do WhatsApp (Nome do Pacote + Autor) em qualquer figurinha WebP!
 * Funciona 100% em Node.js puro (WebP estático e animado) para !rename e !autorename funcionarem de verdade!
 */
function injetarExifWebp(webpBuf, packname = 'ViperBot · ∞', author = 'ViperBot') {
  try {
    if (!Buffer.isBuffer(webpBuf) || webpBuf.length < 16 || webpBuf.slice(0, 4).toString('ascii') !== 'RIFF') {
      return webpBuf;
    }
    const jsonObj = {
      'sticker-pack-id': 'com.viperbot.stickers.v41',
      'sticker-pack-name': String(packname || 'ViperBot · ∞').slice(0, 40),
      'sticker-pack-publisher': String(author || 'ViperBot').slice(0, 40),
      'emojis': ['✨', '🐍']
    };
    const jsonBuf = Buffer.from(JSON.stringify(jsonObj), 'utf8');
    const exifHeader = Buffer.from([
      0x49, 0x49, 0x2A, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57,
      0x07, 0x00, 0x00, 0x00, 0x00, 0x00, 0x16, 0x00, 0x00, 0x00
    ]);
    exifHeader.writeUInt32LE(jsonBuf.length, 14);
    const exifPayload = Buffer.concat([exifHeader, jsonBuf]);
    const padExif = exifPayload.length % 2 === 1 ? Buffer.from([0]) : Buffer.alloc(0);
    const exifChunkHdr = Buffer.alloc(8);
    exifChunkHdr.write('EXIF', 0, 4, 'ascii');
    exifChunkHdr.writeUInt32LE(exifPayload.length, 4);
    const exifChunk = Buffer.concat([exifChunkHdr, exifPayload, padExif]);

    // Lê chunks existentes (remove EXIF antigo se houver e detecta se já tem VP8X!)
    const chunks = [];
    let offset = 12;
    let hasVP8X = false;
    let imgW = 512, imgH = 512;
    while (offset + 8 <= webpBuf.length) {
      const fourcc = webpBuf.slice(offset, offset + 4).toString('ascii');
      const sz = webpBuf.readUInt32LE(offset + 4);
      const paddedSz = sz + (sz % 2);
      const end = Math.min(webpBuf.length, offset + 8 + paddedSz);
      const fullChunk = Buffer.from(webpBuf.slice(offset, end));
      if (fourcc === 'VP8X') {
        hasVP8X = true;
        // Liga o bit EXIF (bit 3 = 0x08) nas flags do VP8X!
        if (fullChunk.length >= 9) fullChunk[8] = fullChunk[8] | 0x08;
        chunks.push(fullChunk);
      } else if (fourcc !== 'EXIF') {
        chunks.push(fullChunk);
      }
      offset = end;
    }

    if (!hasVP8X) {
      // Cria header VP8X com flag EXIF (0x08) e dimensões 512x512
      const vp8x = Buffer.alloc(18);
      vp8x.write('VP8X', 0, 4, 'ascii');
      vp8x.writeUInt32LE(10, 4);
      const temAlpha = chunks.some(c => { const f = c.slice(0, 4).toString('ascii'); return f === 'VP8L' || f === 'ALPH'; });
      vp8x[8] = 0x08 | (temAlpha ? 0x10 : 0x00); // EXIF + Alpha flag
      const wM1 = imgW - 1, hM1 = imgH - 1;
      vp8x[12] = wM1 & 0xFF; vp8x[13] = (wM1 >> 8) & 0xFF; vp8x[14] = (wM1 >> 16) & 0xFF;
      vp8x[15] = hM1 & 0xFF; vp8x[16] = (hM1 >> 8) & 0xFF; vp8x[17] = (hM1 >> 16) & 0xFF;
      chunks.unshift(vp8x);
    }

    chunks.push(exifChunk);
    const body = Buffer.concat(chunks);
    const riffHdr = Buffer.alloc(12);
    riffHdr.write('RIFF', 0, 4, 'ascii');
    riffHdr.writeUInt32LE(4 + body.length, 4);
    riffHdr.write('WEBP', 8, 4, 'ascii');
    return Buffer.concat([riffHdr, body]);
  } catch {
    return webpBuf;
  }
}

/**
 * Detecta RAPIDAMENTE (<150ms, 3 frames, timeout 2.5s) se um vídeo possui BORDAS PRETAS reais (letterbox/pillarbox).
 * - Só retorna filtro `crop=w:h:x:y,` se houver bordas pretas significativas (>= 6% da altura ou largura)
 * - Se NÃO tiver bordas pretas, retorna '' (nunca corta o conteúdo do vídeo!)
 */
async function detectarBordasPretasVideoRapido(inPath) {
  if (!comandoExiste('ffmpeg') || !inPath || !fs.existsSync(inPath)) return '';
  try {
    let origW = 0;
    let origH = 0;
    if (comandoExiste('ffprobe')) {
      try {
        const pr = await rodarBinarioSeguro('ffprobe', [
          '-v', 'error', '-select_streams', 'v:0',
          '-show_entries', 'stream=width,height',
          '-of', 'csv=p=0:s=x', inPath
        ], 2000);
        const mDim = String(pr.stdout || '').trim().match(/^(\d+)x(\d+)$/);
        if (mDim) {
          origW = parseInt(mDim[1], 10) || 0;
          origH = parseInt(mDim[2], 10) || 0;
        }
      } catch {}
    }

    const det = await rodarBinarioSeguro('ffmpeg', [
      '-nostdin', '-ss', '0.25', '-i', inPath,
      '-vframes', '3', '-vf', 'cropdetect=limit=16:round=2:reset=0',
      '-f', 'null', '-'
    ], 2600);

    const txt = String(det.stderr || '');
    if (!origW || !origH) {
      const mOrig = txt.match(/,\s*(\d{2,4})x(\d{2,4})(?:\s|,|\[)/);
      if (mOrig) {
        origW = parseInt(mOrig[1], 10) || 0;
        origH = parseInt(mOrig[2], 10) || 0;
      }
    }

    const mc = txt.match(/crop=(\d+):(\d+):(\d+):(\d+)/g);
    if (!mc || !mc.length || !origW || !origH) return '';

    const last = mc[mc.length - 1];
    const parts = last.replace('crop=', '').split(':').map(Number);
    const [cw, ch, cx, cy] = parts;

    const margemX = origW - cw;
    const margemY = origH - ch;
    const temBarraRealX = margemX >= Math.max(24, origW * 0.06) && cx >= 8;
    const temBarraRealY = margemY >= Math.max(24, origH * 0.06) && cy >= 8;

    // Só recorta se detectou barra preta real em algum eixo E sobra pelo menos 45% de imagem válida
    if ((temBarraRealX || temBarraRealY) && cw >= Math.max(120, origW * 0.45) && ch >= Math.max(120, origH * 0.45)) {
      return `crop=${cw}:${ch}:${cx}:${cy},`;
    }
  } catch {}
  return '';
}

async function criarStickerRapido(buffer, { ext = 'jpg', animado = false, maxDur = 40, packname = '𝒱𝒾𝓅𝑒𝓇𝐵𝑜𝓉 · ∞', author = 'Coelred' } = {}) {
  if (ext === 'webp' && Buffer.isBuffer(buffer) && buffer.length > 24 && buffer.slice(0, 4).toString('ascii') === 'RIFF' && buffer.slice(8, 12).toString('ascii') === 'WEBP') {
    return injetarExifWebp(buffer, packname, author);
  }

  const durLimite = Math.max(3, Math.min(40, Number(maxDur) || 40));
  const stamp = `st_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const inPath = path.join(TEMP_DIR, `${stamp}.${ext}`);
  const outPath = path.join(TEMP_DIR, `${stamp}.webp`);
  fs.writeFileSync(inPath, buffer);

  try {
    if (!animado) {
      // 1. ULTRA-RÁPIDO VIA PILLOW (~40ms):
      //    - PNG transparente: preserva alpha inteiro dentro de 512x512 (sem cortar!)
      //    - Foto/Card opaco: remove SOMENTE se houver bordas pretas sólidas reais (>=3% da borda >=95% preto),
      //      e ESTICA inteiro para 512x512 para caber 100% do conteúdo sem cortar topo/base!
      if (comandoExiste('python3')) {
        const pyStretchSafe = `
import sys
from PIL import Image, ImageOps

im = Image.open(sys.argv[1]).convert('RGBA')
w, h = im.size
alpha_min = im.getchannel('A').getextrema()[0]
if alpha_min < 250:
    bbox = im.getbbox()
    if bbox and (bbox[2] - bbox[0]) > 20 and (bbox[3] - bbox[1]) > 20:
        im = im.crop(bbox)
    im = ImageOps.contain(im, (512, 512), Image.LANCZOS)
    canvas = Image.new('RGBA', (512, 512), (0, 0, 0, 0))
    canvas.paste(im, ((512 - im.width)//2, (512 - im.height)//2), im)
    canvas.save(sys.argv[2], 'WEBP', quality=88, method=0)
else:
    gray = im.convert('L')
    px = gray.load()
    def is_black_row(y):
        step = max(1, w // 64)
        tot = dark = 0
        for x in range(0, w, step):
            tot += 1
            if px[x, y] <= 16: dark += 1
        return tot > 0 and (dark / tot) >= 0.95
    def is_black_col(x):
        step = max(1, h // 64)
        tot = dark = 0
        for y in range(0, h, step):
            tot += 1
            if px[x, y] <= 16: dark += 1
        return tot > 0 and (dark / tot) >= 0.95

    top = 0
    while top < h * 0.35 and is_black_row(top): top += 1
    bottom = h - 1
    while bottom > h * 0.65 and is_black_row(bottom): bottom -= 1
    left = 0
    while left < w * 0.35 and is_black_col(left): left += 1
    right = w - 1
    while right > w * 0.65 and is_black_col(right): right -= 1

    if top < h * 0.03: top = 0
    if (h - 1 - bottom) < h * 0.03: bottom = h - 1
    if left < w * 0.03: left = 0
    if (w - 1 - right) < w * 0.03: right = w - 1

    nw, nh = right - left + 1, bottom - top + 1
    if nw >= w * 0.45 and nh >= h * 0.45 and (left > 0 or top > 0 or right < w - 1 or bottom < h - 1):
        im = im.crop((left, top, right + 1, bottom + 1))

    # Estica até 512x512 inteiro para CABER TUDO na figurinha (zero corte de texto ou cabeça!)
    out = im.resize((512, 512), Image.LANCZOS)
    out.save(sys.argv[2], 'WEBP', quality=88, method=0)
`;
        try {
          await rodarBinarioSeguro('python3', ['-c', pyStretchSafe, inPath, outPath], 8000);
          if (fs.existsSync(outPath) && fs.statSync(outPath).size > 400) {
            return injetarExifWebp(fs.readFileSync(outPath), packname, author);
          }
        } catch {}
      }
      if (!comandoExiste('ffmpeg')) throw new Error('ffmpeg/python3 não instalado!');
      await rodarBinarioSeguro('ffmpeg', [
        '-nostdin', '-y', '-threads', '0', '-i', inPath,
        '-vframes', '1',
        '-vf', 'scale=512:512:flags=lanczos,setsar=1',
        '-vcodec', 'libwebp', '-lossless', '0', '-compression_level', '0', '-q:v', '86',
        outPath
      ], 12000);
    } else {
      if (!comandoExiste('ffmpeg')) throw new Error('ffmpeg não instalado!');
      let durReal = durLimite;
      if (comandoExiste('ffprobe')) {
        try {
          const { stdout } = await rodarBinarioSeguro('ffprobe', [
            '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', inPath
          ], 4500);
          const p = parseFloat(String(stdout || '').trim());
          if (!isNaN(p) && p > 0.3) durReal = Math.min(durLimite, p);
        } catch {}
      }
      // Só enquadra/recorta o vídeo SE tiver bordas pretas reais! Depois estica inteiro para caber tudo!
      const autoCropFilter = await detectarBordasPretasVideoRapido(inPath);

      const durStr = durReal.toFixed(2);
      const tentativas = durReal <= 8
        ? [{ fps: 12, q: 62, size: 360 }, { fps: 10, q: 42, size: 280 }]
        : durReal <= 16
          ? [{ fps: 10, q: 48, size: 280 }, { fps: 8, q: 34, size: 224 }]
          : durReal <= 28
            ? [{ fps: 8, q: 36, size: 224 }, { fps: 7, q: 26, size: 192 }]
            : [{ fps: 7, q: 28, size: 192 }, { fps: 6, q: 20, size: 168 }];

      for (const cfg of tentativas) {
        limparArquivo(outPath);
        const vf = `${autoCropFilter}fps=${cfg.fps},scale=${cfg.size}:${cfg.size}:flags=fast_bilinear,setsar=1,format=yuva420p`;
        await rodarBinarioSeguro('ffmpeg', [
          '-nostdin', '-y', '-threads', '0', '-i', inPath,
          '-map', '0:v:0', '-an',
          '-t', durStr,
          '-vf', vf,
          '-vcodec', 'libwebp', '-lossless', '0', '-compression_level', '0',
          '-q:v', String(cfg.q), '-loop', '0', '-preset', 'default',
          outPath
        ], 26000);
        if (fs.existsSync(outPath) && fs.statSync(outPath).size <= 960 * 1024) break;
      }

      if (!fs.existsSync(outPath)) {
        throw new Error('Não foi possível converter este vídeo em figurinha.');
      }
    }

    const webp = fs.readFileSync(outPath);
    return injetarExifWebp(webp, packname, author);
  } finally {
    limparArquivo(inPath);
    limparArquivo(outPath);
  }
}
/**
 * FIGURINHA COM SOM (ATÉ 20s):
 * Gera a figurinha animada (WebP 512x512 esticada) + extrai o áudio sincronizado em MP3/OGG
 * para enviar juntos no chat!
 */
async function criarStickerComSom(buffer, { ext = 'mp4', maxDur = 20 } = {}) {
  if (!comandoExiste('ffmpeg')) {
    throw new Error('ffmpeg não instalado! No Termux rode: pkg install -y ffmpeg');
  }
  const dur = Math.max(3, Math.min(20, Number(maxDur) || 20));
  const stamp = `ss_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const inPath = path.join(TEMP_DIR, `${stamp}.${ext}`);
  const outMp4 = path.join(TEMP_DIR, `${stamp}_sq.mp4`);
  fs.writeFileSync(inPath, buffer);

  try {
    // Gera um único MP4 quadrado 512x512 esticado (sem bordas) COM ÁUDIO AAC (até 20s)
    // No WhatsApp atual, vídeo quadrado 1:1 sem legenda reproduz automaticamente no chat com o ícone 🔇 para ativar o som!
    const args = [
      '-nostdin', '-y', '-i', inPath,
      '-t', String(dur),
      '-vf', 'scale=512:512,setsar=1',
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26',
      '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2',
      '-movflags', '+faststart',
      outMp4
    ];
    await rodarBinarioSeguro('ffmpeg', args, 65000);
    if (!fs.existsSync(outMp4) || fs.statSync(outMp4).size < 1000) {
      throw new Error('Falha ao gerar figurinha-vídeo quadrada com som.');
    }
    return { videoBuffer: fs.readFileSync(outMp4) };
  } finally {
    limparArquivo(inPath);
    limparArquivo(outMp4);
  }
}

/**
 * 25 EFEITOS REAIS DE MODIFICADOR DE ÁUDIO VIA FFMPEG!
 */
const AUDIO_FILTERS = {
  bass:        'equalizer=f=60:width_type=h:width=60:g=16,equalizer=f=120:width_type=h:width=80:g=10',
  grave:       'equalizer=f=65:width_type=h:width=70:g=15',
  estourado:   'acrusher=level_in=8:level_out=18:bits=8:mode=log:aa=1,volume=3.5',
  earrape:     'acrusher=level_in=10:level_out=20:bits=6:mode=log:aa=1,volume=4.0',
  esquilo:     'asetrate=44100*1.45,aresample=44100,atempo=0.92',
  fino:        'asetrate=44100*1.35,aresample=44100',
  chipmunk:    'asetrate=44100*1.55,aresample=44100,atempo=0.88',
  grosso:      'asetrate=44100*0.72,aresample=44100,atempo=1.12',
  demonio:     'asetrate=44100*0.62,aresample=44100,aecho=0.8:0.88:60:0.4',
  gravevoz:    'asetrate=44100*0.78,aresample=44100',
  vozrobo:     'afftfilt=real=\'hypot(re,im)*sin(0)\':imag=\'hypot(re,im)*cos(0)\':win_size=512:overlap=0.75',
  reverb:      'aecho=0.8:0.9:60|120|180:0.45|0.32|0.22',
  eco:         'aecho=0.8:0.85:260|520:0.5|0.3',
  caverna:     'aecho=0.8:0.9:150|300|450:0.5|0.35|0.2',
  slowed:      'asetrate=44100*0.84,aresample=44100,aecho=0.8:0.88:90|180:0.35|0.2',
  lento:       'atempo=0.75',
  nightcore:   'asetrate=44100*1.25,aresample=44100',
  rapido:      'atempo=1.45',
  acelerar:    'atempo=1.65',
  reverso:     'areverse',
  audio8d:     'apulsator=hz=0.18',
  telefone:    'highpass=f=300,lowpass=f=3200,acompressor',
  radio:       'highpass=f=450,lowpass=f=2800,acrusher=bits=10:mode=lin',
  subaquatico: 'lowpass=f=420,aecho=0.8:0.7:80:0.3',
  alienvoz:    'tremolo=f=12:d=0.85,asetrate=44100*1.15,aresample=44100',
  chorusaudio: 'chorus=0.5:0.9:50|60|40:0.4|0.32|0.3:0.25|0.4|0.3:2|2.3|1.3',
  flanger:     'flanger=delay=8:depth=4:speed=0.7',
  sussurro:    'highpass=f=700,aecho=0.7:0.85:45:0.3,volume=0.85',
  volumealto:  'volume=2.6',
  volumebaixo: 'volume=0.4',
  tovoice:     'anull'
};

async function aplicarEfeitoAudio(buffer, efeito, ext = 'ogg') {
  if (!comandoExiste('ffmpeg')) throw new Error('ffmpeg não instalado!');
  const filtro = AUDIO_FILTERS[efeito];
  if (!filtro) throw new Error(`Efeito de áudio '${efeito}' desconhecido.`);

  const stamp = `af_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const inPath = path.join(TEMP_DIR, `${stamp}.${ext}`);
  const outMp3 = path.join(TEMP_DIR, `${stamp}_fx.mp3`);
  const outOgg = path.join(TEMP_DIR, `${stamp}_fx.ogg`);
  fs.writeFileSync(inPath, buffer);

  try {
    const querPtt = efeito === 'tovoice';
    const extraTime = efeito === 'cortar15' ? ['-t', '15'] : [];

    if (querPtt) {
      await rodarBinarioSeguro('ffmpeg', [
        '-nostdin', '-y', '-i', inPath, '-vn', '-c:a', 'libopus', '-b:a', '64k', outOgg
      ], 35000);
      return { buffer: fs.readFileSync(outOgg), mimetype: 'audio/ogg; codecs=opus', ptt: true };
    }

    await rodarBinarioSeguro('ffmpeg', [
      '-nostdin', '-y', '-i', inPath, '-vn', ...extraTime,
      '-af', filtro, '-b:a', '128k', outMp3
    ], 40000);
    return { buffer: fs.readFileSync(outMp3), mimetype: 'audio/mpeg', ptt: false };
  } finally {
    limparArquivo(inPath);
    limparArquivo(outMp3);
    limparArquivo(outOgg);
  }
}

/**
 * 25 EFEITOS REAIS DE MODIFICADOR DE IMAGEM VIA FFMPEG!
 */
const IMAGE_FILTERS = {
  pb:          'hue=s=0',
  sepia:       'colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131',
  negativo:    'negate',
  blur:        'boxblur=10:2',
  pixel:       'scale=iw/12:ih/12:flags=neighbor,scale=iw*12:ih*12:flags=neighbor',
  espelhar:    'hflip',
  pontacabeca: 'vflip',
  girar90:     'transpose=1',
  girar180:    'transpose=1,transpose=1',
  brilho:      'eq=brightness=0.22:contrast=1.08',
  escuro:      'eq=brightness=-0.28:contrast=1.15',
  saturado:    'eq=saturation=2.6:contrast=1.2',
  deepfry:     'eq=contrast=2.2:saturation=3.5:brightness=0.08,unsharp=7:7:2.5:7:7:0.0',
  glitch:      'rgbashift=rh=-14:bh=14:rv=4:bv=-4,eq=contrast=1.25:saturation=1.4',
  neon:        'edgedetect=low=0.1:high=0.3:mode=colormix',
  desenho:     'edgedetect=mode=wires,negate,hue=s=0',
  vintage:     'colorchannelmixer=.35:.65:.15:0:.30:.62:.16:0:.22:.48:.14,vignette=PI/3.5',
  vinheta:     'vignette=PI/3',
  frio:        'colorbalance=bs=0.35:bm=0.28:bh=0.22:rs=-0.12',
  quente:      'colorbalance=rs=0.32:rm=0.25:gs=0.10:bs=-0.22',
  roxo:        'colorbalance=rs=0.25:bs=0.38:gm=-0.18:rm=0.20:bm=0.30',
  rosa:        'colorbalance=rs=0.32:bs=0.22:gh=-0.06,eq=brightness=0.06:saturation=1.15',
  nitidez:     'unsharp=5:5:1.5:5:5:0.0',
  quadrado:    'scale=720:720,setsar=1',
  sombrio:     'hue=s=0.25,eq=contrast=1.45:brightness=-0.18,vignette=PI/2.6'
};

async function aplicarEfeitoImagem(buffer, efeito, ext = 'jpg') {
  if (!comandoExiste('ffmpeg')) throw new Error('ffmpeg não instalado!');
  const filtro = IMAGE_FILTERS[efeito];
  if (!filtro) throw new Error(`Efeito de imagem '${efeito}' desconhecido.`);

  const stamp = `if_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const inPath = path.join(TEMP_DIR, `${stamp}.${ext}`);
  const outPath = path.join(TEMP_DIR, `${stamp}_out.png`);
  fs.writeFileSync(inPath, buffer);

  try {
    await rodarBinarioSeguro('ffmpeg', [
      '-nostdin', '-y', '-i', inPath, '-vframes', '1', '-vf', filtro, outPath
    ], 25000);
    return injetarExifWebp(fs.readFileSync(outPath), packname, author);
  } finally {
    limparArquivo(inPath);
    limparArquivo(outPath);
  }
}

async function converterMidiaRapido(buffer, acao, ext = 'bin') {
  const stamp = `cv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const inPath = path.join(TEMP_DIR, `${stamp}.${ext}`);
  fs.writeFileSync(inPath, buffer);

  let outPath = '';
  let args = [];
  if (acao === 'toimg') {
    outPath = path.join(TEMP_DIR, `${stamp}_out.png`);
    args = ['-nostdin', '-y', '-i', inPath, '-vframes', '1', outPath];
  } else if (acao === 'tomp3') {
    outPath = path.join(TEMP_DIR, `${stamp}_out.mp3`);
    args = ['-nostdin', '-y', '-i', inPath, '-vn', '-ar', '44100', '-ac', '2', '-b:a', '128k', outPath];
  } else if (acao === 'tomp4') {
    outPath = path.join(TEMP_DIR, `${stamp}_out.mp4`);
    args = ['-nostdin', '-y', '-i', inPath, '-movflags', 'faststart', '-pix_fmt', 'yuv420p', '-preset', 'ultrafast', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', outPath];
  } else {
    limparArquivo(inPath);
    throw new Error('Ação inválida.');
  }

  try {
    // 1. Tenta FFmpeg direto
    if (comandoExiste('ffmpeg')) {
      try {
        await rodarBinarioSeguro('ffmpeg', args, 35000);
        if (fs.existsSync(outPath) && fs.statSync(outPath).size > 200) {
          return fs.readFileSync(outPath);
        }
      } catch (ffErr) {
        // Se for WebP animado (ANIM/ANMF não suportado pelo FFmpeg), usa Pillow / webpmux!
        if (acao === 'toimg' && (ext === 'webp' || /ANIM|ANMF|webp|Invalid data/i.test(ffErr.message || ''))) {
          // Fallback 1: Python Pillow (decodifica WebP estático e animado perfeitamente!)
          if (comandoExiste('python3')) {
            try {
              const pyCode = `import sys; from PIL import Image; im = Image.open(sys.argv[1]); im.seek(0); im.convert('RGBA').save(sys.argv[2], 'PNG')`;
              await rodarBinarioSeguro('python3', ['-c', pyCode, inPath, outPath], 15000);
              if (fs.existsSync(outPath) && fs.statSync(outPath).size > 200) {
                return fs.readFileSync(outPath);
              }
            } catch {}
          }
          // Fallback 2: webpmux + dwebp (extrai frame 1 do WebP animado!)
          if (comandoExiste('webpmux') && comandoExiste('dwebp')) {
            const frame1 = path.join(TEMP_DIR, `${stamp}_f1.webp`);
            try {
              await rodarBinarioSeguro('webpmux', ['-get', 'frame', '1', inPath, '-o', frame1], 10000);
              await rodarBinarioSeguro('dwebp', [frame1, '-o', outPath], 10000);
              limparArquivo(frame1);
              if (fs.existsSync(outPath) && fs.statSync(outPath).size > 200) {
                return fs.readFileSync(outPath);
              }
            } catch { limparArquivo(frame1); }
          }
          // Fallback 3: dwebp direto
          if (comandoExiste('dwebp')) {
            try {
              await rodarBinarioSeguro('dwebp', [inPath, '-o', outPath], 10000);
              if (fs.existsSync(outPath) && fs.statSync(outPath).size > 200) {
                return fs.readFileSync(outPath);
              }
            } catch {}
          }
        }
        // Se for WebP animado -> MP4 (!tomp4 / !convertergif), extrai GIF via Pillow e converte pra MP4!
        if (acao === 'tomp4' && ext === 'webp' && comandoExiste('python3')) {
          const tmpGif = path.join(TEMP_DIR, `${stamp}_anim.gif`);
          try {
            const pyGif = `import sys; from PIL import Image; im = Image.open(sys.argv[1]); frames=[]; dur=im.info.get('duration',80)\ntry:\n while True: frames.append(im.convert('RGBA').copy()); im.seek(im.tell()+1)\nexcept EOFError: pass\nframes[0].save(sys.argv[2], save_all=True, append_images=frames[1:], duration=dur, loop=0)`;
            await rodarBinarioSeguro('python3', ['-c', pyGif, inPath, tmpGif], 20000);
            if (fs.existsSync(tmpGif)) {
              await rodarBinarioSeguro('ffmpeg', ['-nostdin', '-y', '-i', tmpGif, '-movflags', 'faststart', '-pix_fmt', 'yuv420p', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', outPath], 25000);
              limparArquivo(tmpGif);
              if (fs.existsSync(outPath) && fs.statSync(outPath).size > 500) return fs.readFileSync(outPath);
            }
          } catch { limparArquivo(tmpGif); }
        }
        throw ffErr;
      }
    }
    throw new Error('Conversor indisponível neste servidor.');
  } finally {
    limparArquivo(inPath);
    limparArquivo(outPath);
  }
}

async function buscarYouTubeRapido(query, limite = 5) {
  try {
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&hl=pt&gl=BR`;
    const { data: html } = await axios.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept-Language': 'pt-BR,pt;q=0.9'
      },
      timeout: 9000
    });

    const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/s) || html.match(/ytInitialData"\s*:\s*(\{.*?\});/s);
    if (match) {
      const json = JSON.parse(match[1]);
      const sections = json?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];
      const itens = [];
      for (const sec of sections) {
        const list = sec?.itemSectionRenderer?.contents || [];
        for (const entry of list) {
          const v = entry?.videoRenderer;
          if (!v?.videoId) continue;
          itens.push({
            id: v.videoId,
            titulo: v.title?.runs?.map(r => r.text).join('') || 'Sem título',
            canal: v.ownerText?.runs?.[0]?.text || 'YouTube',
            duracao: v.lengthText?.simpleText || '?',
            url: `https://www.youtube.com/watch?v=${v.videoId}`,
            thumbnail: `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`
          });
          if (itens.length >= limite) break;
        }
        if (itens.length >= limite) break;
      }
      if (itens.length) return itens;
    }
  } catch {}

  // Fallback 1: Piped Search API (super confiável em servidores nuvem como Render!)
  const pipedSearchHosts = [
    'https://api.piped.private.coffee',
    'https://pipedapi.kavin.rocks',
    'https://pipedapi.adminforge.de',
    'https://pipedapi.r4fo.com'
  ];
  for (const host of pipedSearchHosts) {
    try {
      const { data } = await axios.get(`${host}/search`, {
        params: { q: query, filter: 'videos' },
        timeout: 8000
      });
      const items = (data?.items || []).filter(it => it.url && it.url.includes('watch?v='));
      if (items.length) {
        return items.slice(0, limite).map(v => {
          const vidId = v.url.split('v=')[1].slice(0, 11);
          const d = Number(v.duration || 0);
          return {
            id: vidId,
            titulo: v.title || 'Sem título',
            canal: v.uploaderName || 'YouTube',
            duracao: d > 0 ? `${Math.floor(d/60)}:${String(d%60).padStart(2,'0')}` : '?',
            url: `https://www.youtube.com/watch?v=${vidId}`,
            thumbnail: v.thumbnail || `https://i.ytimg.com/vi/${vidId}/hqdefault.jpg`
          };
        });
      }
    } catch {}
  }

  // Fallback 2: Invidious Search API
  const invSearchHosts = ['https://inv.nadeko.net', 'https://invidious.nerdvpn.de', 'https://yewtu.be'];
  for (const host of invSearchHosts) {
    try {
      const { data } = await axios.get(`${host}/api/v1/search`, {
        params: { q: query, type: 'video' },
        timeout: 8000
      });
      if (Array.isArray(data) && data.length) {
        return data.filter(v => v.videoId).slice(0, limite).map(v => {
          const d = Number(v.lengthSeconds || 0);
          return {
            id: v.videoId,
            titulo: v.title || 'Sem título',
            canal: v.author || 'YouTube',
            duracao: d > 0 ? `${Math.floor(d/60)}:${String(d%60).padStart(2,'0')}` : '?',
            url: `https://www.youtube.com/watch?v=${v.videoId}`,
            thumbnail: `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`
          };
        });
      }
    } catch {}
  }

  if (comandoExiste('yt-dlp')) {
    const { stdout } = await rodarBinarioSeguro('yt-dlp', [
      '--flat-playlist', '--dump-json', '--no-warnings', '--socket-timeout', '12',
      `ytsearch${limite}:${query}`
    ], 25000);
    return stdout.trim().split('\n').filter(Boolean).map(line => {
      const j = JSON.parse(line);
      return {
        id: j.id,
        titulo: j.title,
        canal: j.channel || j.uploader || 'YouTube',
        duracao: j.duration_string || '?',
        url: j.url?.startsWith('http') ? j.url : `https://www.youtube.com/watch?v=${j.id}`,
        thumbnail: `https://i.ytimg.com/vi/${j.id}/hqdefault.jpg`
      };
    });
  }
  return [];
}

async function baixarTikTokRapido(url, tipo = 'mp4') {
  const { data } = await axios.post(
    'https://www.tikwm.com/api/',
    new URLSearchParams({ url, hd: '1' }).toString(),
    { headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'Mozilla/5.0' }, timeout: 12000 }
  );
  if (data?.code !== 0 || !data?.data) throw new Error('TikWM indisponível para este link.');
  const info = data.data;
  const mediaUrl = tipo === 'mp3' ? (info.music || info.music_info?.play) : (info.hdplay || info.play);
  if (!mediaUrl) throw new Error('Mídia TikTok não encontrada.');
  const res = await axios.get(mediaUrl, { responseType: 'arraybuffer', timeout: 25000 });
  return {
    buffer: Buffer.from(res.data),
    mimetype: tipo === 'mp3' ? 'audio/mpeg' : 'video/mp4',
    titulo: info.title || 'TikTok',
    autor: info.author?.nickname || info.author?.unique_id || 'TikTok',
    thumbnail: info.cover || info.origin_cover || info.ai_dynamic_cover || '',
    duracao: info.duration ? `${Math.floor(info.duration/60)}:${String(info.duration%60).padStart(2,'0')}` : '',
    url
  };
}


/**
 * Converte QUALQUER buffer de imagem (WebP, AVIF, PNG, GIF, JPEG com EXIF quebrado)
 * para um JPEG 100% válido pelo WhatsApp Android/iOS (corrige "erro no arquivo de imagem"!).
 */
async function garantirJpegValido(rawBuf) {
  if (!Buffer.isBuffer(rawBuf) || rawBuf.length < 250) return null;
  // Rejeita HTML/JSON disfarçado de imagem
  const headStr = rawBuf.slice(0, 32).toString('utf8').trim().toLowerCase();
  if (headStr.startsWith('<') || headStr.startsWith('{') || headStr.startsWith('[')) return null;

  // Se já é JPEG limpo (FF D8 FF) ou PNG limpo (89 50 4E 47) e tamanho razoável, retorna rápido!
  const isJpeg = rawBuf[0] === 0xFF && rawBuf[1] === 0xD8 && rawBuf[2] === 0xFF;
  const isPng = rawBuf[0] === 0x89 && rawBuf[1] === 0x50 && rawBuf[2] === 0x4E && rawBuf[3] === 0x47;
  if ((isJpeg || isPng) && rawBuf.length > 1200 && rawBuf.length < 8 * 1024 * 1024) {
    return { buffer: rawBuf, mimetype: isPng ? 'image/png' : 'image/jpeg' };
  }

  // Converte WebP/AVIF/GIF/BMP para JPEG limpo usando Python Pillow ou FFmpeg!
  const stamp = `imgfix_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const inP = path.join(TEMP_DIR, `${stamp}.bin`);
  const outJpg = path.join(TEMP_DIR, `${stamp}.jpg`);
  fs.writeFileSync(inP, rawBuf);
  try {
    if (comandoExiste('python3')) {
      try {
        await rodarBinarioSeguro('python3', [
          '-c',
          'import sys; from PIL import Image; im=Image.open(sys.argv[1]).convert("RGB"); im.thumbnail((1280,1280)); im.save(sys.argv[2],"JPEG",quality=88)',
          inP, outJpg
        ], 9000);
        if (fs.existsSync(outJpg) && fs.statSync(outJpg).size > 800) {
          return { buffer: fs.readFileSync(outJpg), mimetype: 'image/jpeg' };
        }
      } catch {}
    }
    if (comandoExiste('ffmpeg')) {
      try {
        await rodarBinarioSeguro('ffmpeg', ['-nostdin', '-y', '-i', inP, '-vframes', '1', '-q:v', '3', outJpg], 9000);
        if (fs.existsSync(outJpg) && fs.statSync(outJpg).size > 800) {
          return { buffer: fs.readFileSync(outJpg), mimetype: 'image/jpeg' };
        }
      } catch {}
    }
  } finally {
    try { if (fs.existsSync(inP)) fs.unlinkSync(inP); } catch {}
    try { if (fs.existsSync(outJpg)) fs.unlinkSync(outJpg); } catch {}
  }
  return null;
}

/**
 * Extrai o link direto de download de uma página real do MediaFire (mediafire.com/file/...)!
 */
async function baixarMediaFireReal(url) {
  const u = String(url || '').trim();
  if (!/mediafire\.com/i.test(u)) {
    throw new Error('Envie um link oficial do MediaFire! Ex: *!mediafire https://www.mediafire.com/file/...*');
  }
  const { data: html } = await axios.get(u, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
    timeout: 12000
  });
  const mLink = String(html || '').match(/href="(https:\/\/download\d+\.mediafire\.com\/[^"]+)"/i)
    || String(html || '').match(/aria-label="Download file"[^>]*href="([^"]+)"/i);
  if (!mLink) throw new Error('Não consegui localizar o botão de download nesse link do MediaFire (pode ter expirado ou ter senha).');
  const dlUrl = mLink[1];
  const fileName = decodeURIComponent(dlUrl.split('/').pop() || 'arquivo_mediafire').slice(0, 80);

  // Checa tamanho via HEAD antes de baixar na RAM do Render!
  let tamBytes = 0;
  try {
    const h = await axios.head(dlUrl, { timeout: 7000 });
    tamBytes = Number(h.headers['content-length'] || 0);
  } catch {}
  if (tamBytes > 42 * 1024 * 1024) {
    return { grande: true, fileName, dlUrl, sizeMb: (tamBytes / (1024 * 1024)).toFixed(1) };
  }
  const res = await axios.get(dlUrl, { responseType: 'arraybuffer', timeout: 30000 });
  const buf = Buffer.from(res.data);
  return {
    grande: false,
    buffer: buf,
    fileName,
    mimetype: res.headers['content-type'] || 'application/octet-stream',
    dlUrl,
    sizeMb: (buf.length / (1024 * 1024)).toFixed(2)
  };
}

async function baixarBufferImagemUrl(url, timeoutMs = 8000) {
  if (!url || !/^https?:\/\//i.test(url)) return null;
  try {
    const res = await axios.get(url, {
      responseType: 'arraybuffer',
      timeout: timeoutMs,
      maxRedirects: 5,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
        'Accept': 'image/jpeg,image/png,image/webp,image/*,*/*;q=0.8'
      }
    });
    const rawBuf = Buffer.from(res.data);
    if (!rawBuf || rawBuf.length < 1000 || rawBuf.length > 10 * 1024 * 1024) return null;
    const valid = await garantirJpegValido(rawBuf);
    if (!valid) return null;
    return { buffer: valid.buffer, mimetype: valid.mimetype, url };
  } catch {
    return null;
  }
}

async function buscarImagemWebReal(termo, { modoPinterest = false } = {}) {
  const q = String(termo || '').trim();
  if (!q) return null;
  const qBusca = modoPinterest ? `${q} aesthetic pinterest` : q;
  const ehMiraculous = /\b(miraculous|ladybug|cat noir|chat noir|luka|viperion|marinette|adrien|alya|nino|chloe|kagami|felix|lila|cerise|chrysalis|aglae|sublime|kwami|tikki|plagg|sass|trixx|wayzz|nooroo|duusu|fluff|hawkmoth|monarch)\b/i.test(q);

  // 1. Miraculous Fandom Wiki (SOMENTE quando a busca for relacionada a Miraculous!)
  if (ehMiraculous) {
    try {
      const { data: fw } = await axios.get('https://miraculousladybug.fandom.com/api.php', {
        params: {
          action: 'query', generator: 'search', gsrsearch: q, gsrlimit: 4,
          prop: 'pageimages', pithumbsize: 1000, format: 'json'
        },
        headers: { 'User-Agent': 'ViperBot/31.0' },
        timeout: 6500
      });
      const pages = Object.values(fw?.query?.pages || {});
      for (const p of pages) {
        const thumb = p?.thumbnail?.source;
        if (thumb) {
          const cleanUrl = thumb.replace(/\/revision\/latest\/scale-to-width-down\/\d+/, '/revision/latest');
          const hit = await baixarBufferImagemUrl(cleanUrl) || await baixarBufferImagemUrl(thumb);
          if (hit) return { ...hit, fonte: 'Miraculous Wiki' };
        }
      }
    } catch {}
  }

  // 2. Bing Images Search (duplo regex: murl&quot; e murl": + fallback thumbnail turl)
  try {
    const { data: html } = await axios.get(`https://www.bing.com/images/search?q=${encodeURIComponent(qBusca)}&form=HDRSC2&first=1`, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
        'Accept-Language': 'pt-BR,pt;q=0.9,en;q=0.8'
      },
      timeout: 9000
    });
    const urls = [];
    for (const rx of [/murl&quot;:&quot;(https?:\/\/[^&]+?)&quot;/g, /"murl":"(https?:\/\/[^"]+?)"/g, /turl&quot;:&quot;(https?:\/\/[^&]+?)&quot;/g]) {
      let m;
      while ((m = rx.exec(html)) !== null) {
        const u = m[1].replace(/\\u002f/gi, '/').replace(/\\\//g, '/');
        if (!/bing\.com\/rp|microsoft\.com|gstatic\.com/i.test(u) && !urls.includes(u)) urls.push(u);
        if (urls.length >= 14) break;
      }
    }
    if (urls.length) {
      const cand = urls.slice(0, 8).sort(() => Math.random() - 0.5);
      for (const u of cand.slice(0, 5)) {
        const hit = await baixarBufferImagemUrl(u, 7500);
        if (hit) return { ...hit, fonte: modoPinterest ? 'Pinterest / Web' : 'Web HD' };
      }
    }
  } catch {}

  // 3. DuckDuckGo Image Search API (super confiável em nuvem!)
  try {
    const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36';
    const rTok = await axios.get(`https://duckduckgo.com/?q=${encodeURIComponent(qBusca)}&iax=images&ia=images`, {
      headers: { 'User-Agent': ua }, timeout: 7500
    });
    const vqdMatch = String(rTok.data || '').match(/vqd=["']?([0-9-]+)["']?/);
    if (vqdMatch) {
      const { data: ddg } = await axios.get('https://duckduckgo.com/i.js', {
        params: { l: 'br-pt', o: 'json', q: qBusca, vqd: vqdMatch[1], f: ',,,', p: '1' },
        headers: { 'User-Agent': ua, Referer: 'https://duckduckgo.com/' },
        timeout: 8000
      });
      const resList = (ddg?.results || []).slice(0, 8).sort(() => Math.random() - 0.5);
      for (const item of resList.slice(0, 4)) {
        const hit = await baixarBufferImagemUrl(item.image, 7000) || await baixarBufferImagemUrl(item.thumbnail, 6000);
        if (hit) return { ...hit, fonte: 'DuckDuckGo HD' };
      }
    }
  } catch {}

  // 4. Wallhaven (wallpapers e estética)
  try {
    const { data: wh } = await axios.get(`https://wallhaven.cc/api/v1/search?q=${encodeURIComponent(q)}&purity=100&sorting=relevance&page=1`, {
      headers: { 'User-Agent': 'ViperBot/31.0' }, timeout: 7500
    });
    const list = (wh?.data || []).filter(x => x.path || x.thumbs?.large);
    if (list.length) {
      const pick = list[Math.floor(Math.random() * Math.min(6, list.length))];
      const hit = await baixarBufferImagemUrl(pick.path || pick.thumbs.large, 8000);
      if (hit) return { ...hit, fonte: 'Wallhaven HD' };
    }
  } catch {}

  // 5. Wikimedia Commons API (fotos reais de qualquer tema geral!)
  try {
    const { data: wm } = await axios.get('https://commons.wikimedia.org/w/api.php', {
      params: {
        action: 'query', generator: 'search', gsrsearch: `${q} filetype:bitmap`,
        gsrnamespace: 6, gsrlimit: 5, prop: 'imageinfo', iiprop: 'url', iiurlwidth: 1000, format: 'json'
      },
      headers: { 'User-Agent': 'ViperBot/31.0 (https://github.com)' },
      timeout: 7500
    });
    const pages = Object.values(wm?.query?.pages || {});
    for (const p of pages) {
      const u = p?.imageinfo?.[0]?.thumburl || p?.imageinfo?.[0]?.url;
      if (u) {
        const hit = await baixarBufferImagemUrl(u, 8000);
        if (hit) return { ...hit, fonte: 'Wikimedia HD' };
      }
    }
  } catch {}

  // 6. Wikipedia PT/EN fallback
  for (const lang of ['pt', 'en']) {
    try {
      const { data: wk } = await axios.get(`https://${lang}.wikipedia.org/w/api.php`, {
        params: {
          action: 'query', generator: 'search', gsrsearch: q, gsrlimit: 3,
          prop: 'pageimages', pithumbsize: 1000, format: 'json'
        },
        headers: { 'User-Agent': 'ViperBot/31.0' },
        timeout: 6500
      });
      for (const p of Object.values(wk?.query?.pages || {})) {
        if (p?.thumbnail?.source) {
          const hit = await baixarBufferImagemUrl(p.thumbnail.source, 7000);
          if (hit) return { ...hit, fonte: `Wikipedia (${lang.toUpperCase()})` };
        }
      }
    } catch {}
  }

  return null;
}

async function buscarGifWebReal(termo) {
  const q = String(termo || 'happy').trim();
  // 1. Tenor público (chave demo comunitária)
  try {
    const { data } = await axios.get(`https://g.tenor.com/v1/search?q=${encodeURIComponent(q)}&key=LIVDSRZULELA&limit=8`, { timeout: 8000 });
    const res = data?.results || [];
    if (res.length) {
      const pick = res[Math.floor(Math.random() * res.length)];
      const mp4Url = pick?.media?.[0]?.mp4?.url || pick?.media?.[0]?.tinymp4?.url;
      if (mp4Url) {
        const r = await axios.get(mp4Url, { responseType: 'arraybuffer', timeout: 12000 });
        const buf = Buffer.from(r.data);
        if (buf.length > 2000) return { buffer: buf, fonte: 'Tenor GIF' };
      }
    }
  } catch {}
  return null;
}

/**
 * Fallback online de áudio e vídeo quando o YouTube bloqueia o IP de nuvem (Render) no yt-dlp!
 * Tenta: Cobalt public APIs -> Invidious -> Piped -> Deezer/iTunes preview (para !play nunca falhar!)
 */
async function baixarViaCobalt(urlAlvo, tipo = 'mp3', meta = {}) {
  const cobaltHosts = [
    'https://api.cobalt.tools',
    'https://cobalt-api.kwiatekmiki.com',
    'https://co.eepy.today',
    'https://cobalt-backend.canine.tools',
    'https://cobalt.api.timelessnesses.me'
  ];
  for (const host of cobaltHosts) {
    try {
      const payload = tipo === 'mp3'
        ? { url: urlAlvo, downloadMode: 'audio', audioFormat: 'mp3', audioBitrate: '128' }
        : { url: urlAlvo, downloadMode: 'auto', videoQuality: '480', filenameStyle: 'basic' };
      const { data } = await axios.post(`${host}/`, payload, {
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'User-Agent': 'ViperBot/24.0'
        },
        timeout: 11000
      });
      const dlUrl = data?.url || data?.picker?.[0]?.url;
      if (!dlUrl) continue;
      const r = await axios.get(dlUrl, { responseType: 'arraybuffer', timeout: 30000 });
      const buf = Buffer.from(r.data);
      if (buf.length < 8000 || buf.length > 46 * 1024 * 1024) continue;
      return {
        buffer: buf,
        mimetype: tipo === 'mp3' ? 'audio/mpeg' : 'video/mp4',
        titulo: meta.titulo || 'Mídia',
        autor: meta.autor || 'YouTube',
        duracao: meta.duracao || '',
        url: urlAlvo
      };
    } catch {}
  }
  return null;
}

async function baixarViaPiped(videoId, tipo = 'mp3', meta = {}) {
  if (!videoId) return null;
  const pipedHosts = [
    'https://api.piped.private.coffee',
    'https://pipedapi.kavin.rocks',
    'https://pipedapi.adminforge.de',
    'https://pipedapi.r4fo.com',
    'https://pipedapi.leptons.xyz'
  ];
  for (const inst of pipedHosts) {
    try {
      const { data } = await axios.get(`${inst}/streams/${encodeURIComponent(videoId)}`, { timeout: 9000 });
      if (tipo === 'mp3') {
        const streams = (data?.audioStreams || []).filter(s => s.url);
        if (!streams.length) continue;
        streams.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
        const melhor = streams.find(s => /m4a|mp4|mpeg/i.test(s.mimeType || '')) || streams[0];
        const r = await axios.get(melhor.url, { responseType: 'arraybuffer', timeout: 25000 });
        let buf = Buffer.from(r.data);
        if (buf.length < 5000) continue;
        let mime = /mpeg/i.test(melhor.mimeType || '') ? 'audio/mpeg' : 'audio/mp4';
        if (comandoExiste('ffmpeg') && !/mpeg/i.test(melhor.mimeType || '')) {
          try { buf = await converterMidiaRapido(buf, 'tomp3', 'm4a'); mime = 'audio/mpeg'; } catch {}
        }
        return {
          buffer: buf, mimetype: mime,
          titulo: data.title || meta.titulo || 'Música',
          autor: data.uploader || meta.autor || 'YouTube',
          duracao: meta.duracao || '',
          url: `https://www.youtube.com/watch?v=${videoId}`
        };
      } else {
        // Vídeo muxado (videoOnly === false) em MP4!
        const streams = (data?.videoStreams || []).filter(s => s.url && !s.videoOnly && /mp4/i.test(s.mimeType || s.format || ''));
        if (!streams.length) continue;
        const melhor = streams.find(s => /360p|480p|720p/i.test(s.quality || '')) || streams[0];
        const r = await axios.get(melhor.url, { responseType: 'arraybuffer', timeout: 30000 });
        const buf = Buffer.from(r.data);
        if (buf.length > 10000 && buf.length < 45 * 1024 * 1024) {
          return {
            buffer: buf, mimetype: 'video/mp4',
            titulo: data.title || meta.titulo || 'Vídeo',
            autor: data.uploader || meta.autor || 'YouTube',
            duracao: meta.duracao || '',
            url: `https://www.youtube.com/watch?v=${videoId}`
          };
        }
      }
    } catch {}
  }
  return null;
}

async function baixarViaInvidious(videoId, tipo = 'mp3', meta = {}) {
  if (!videoId) return null;
  const invHosts = [
    'https://inv.nadeko.net',
    'https://invidious.nerdvpn.de',
    'https://yewtu.be',
    'https://inv.tux.pizza',
    'https://invidious.privacyredirect.com'
  ];
  for (const inst of invHosts) {
    try {
      const { data } = await axios.get(`${inst}/api/v1/videos/${encodeURIComponent(videoId)}`, { timeout: 9000 });
      if (tipo === 'mp3') {
        const fmts = (data?.adaptiveFormats || []).filter(f => f.url && /audio/i.test(f.type || ''));
        if (!fmts.length) continue;
        const melhor = fmts.find(f => /mp4|m4a/i.test(f.type || '')) || fmts[0];
        const r = await axios.get(melhor.url, { responseType: 'arraybuffer', timeout: 25000 });
        let buf = Buffer.from(r.data);
        if (buf.length < 5000) continue;
        let mime = 'audio/mp4';
        if (comandoExiste('ffmpeg')) {
          try { buf = await converterMidiaRapido(buf, 'tomp3', 'm4a'); mime = 'audio/mpeg'; } catch {}
        }
        return {
          buffer: buf, mimetype: mime,
          titulo: data.title || meta.titulo || 'Música',
          autor: data.author || meta.autor || 'YouTube',
          duracao: meta.duracao || '',
          url: `https://www.youtube.com/watch?v=${videoId}`
        };
      } else {
        const streams = (data?.formatStreams || []).filter(s => s.url && /mp4/i.test(s.container || s.type || ''));
        if (!streams.length) continue;
        const melhor = streams.find(s => /360p|480p|720p/i.test(s.qualityLabel || '')) || streams[0];
        const r = await axios.get(melhor.url, { responseType: 'arraybuffer', timeout: 30000 });
        const buf = Buffer.from(r.data);
        if (buf.length > 10000 && buf.length < 45 * 1024 * 1024) {
          return {
            buffer: buf, mimetype: 'video/mp4',
            titulo: data.title || meta.titulo || 'Vídeo',
            autor: data.author || meta.autor || 'YouTube',
            duracao: meta.duracao || '',
            url: `https://www.youtube.com/watch?v=${videoId}`
          };
        }
      }
    } catch {}
  }
  return null;
}

async function baixarViaLoaderTo(urlAlvo, tipo = 'mp4', meta = {}) {
  try {
    const fmt = tipo === 'mp3' ? 'mp3' : '480';
    const { data: init } = await axios.get(`https://p.oceansaver.in/ajax/download.php`, {
      params: { copyright: 0, format: fmt, url: urlAlvo, api: 'dfcb6d76f2f6a9894gjkege8a4ab232222' },
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
      timeout: 12000
    });
    const jobId = init?.id;
    if (!jobId) return null;
    for (let i = 0; i < 12; i++) {
      await new Promise(r => setTimeout(r, 1800));
      const { data: st } = await axios.get(`https://p.oceansaver.in/ajax/progress.php`, {
        params: { id: jobId },
        headers: { 'User-Agent': 'Mozilla/5.0' },
        timeout: 9000
      });
      if (st?.download_url && /^https?:\/\//i.test(st.download_url)) {
        const r = await axios.get(st.download_url, { responseType: 'arraybuffer', timeout: 35000 });
        const buf = Buffer.from(r.data);
        if (buf.length > 8000 && buf.length < 46 * 1024 * 1024) {
          return {
            buffer: buf,
            mimetype: tipo === 'mp3' ? 'audio/mpeg' : 'video/mp4',
            titulo: init?.title || meta.titulo || 'YouTube',
            autor: meta.autor || 'YouTube',
            duracao: meta.duracao || '',
            thumbnail: init?.info?.image || meta.thumbnail || '',
            url: urlAlvo
          };
        }
        return null;
      }
      if (st?.success === 1 && !st?.download_url) return null;
    }
  } catch {}
  return null;
}

async function baixarViaApiPublicaYT(urlAlvo, tipo = 'mp4', meta = {}) {
  // 1. OceanSaver / Loader.to (funciona muito bem em IPs de nuvem como Render!)
  const viaLoader = await baixarViaLoaderTo(urlAlvo, tipo, meta);
  if (viaLoader) return viaLoader;

  // 2. Relays públicos rápidos
  const endpoints = [
    `https://api.siputzx.my.id/api/d/yt${tipo === 'mp3' ? 'mp3' : 'mp4'}?url=${encodeURIComponent(urlAlvo)}`,
    `https://api.vreden.my.id/api/yt${tipo === 'mp3' ? 'mp3' : 'mp4'}?url=${encodeURIComponent(urlAlvo)}`,
    `https://api.agatz.xyz/api/yt${tipo === 'mp3' ? 'mp3' : 'mp4'}?url=${encodeURIComponent(urlAlvo)}`,
    `https://vkrdownloader.vercel.app/server?vkr=${encodeURIComponent(urlAlvo)}`
  ];
  for (const ep of endpoints) {
    try {
      const { data } = await axios.get(ep, { headers: { 'User-Agent': 'ViperBot/27.0' }, timeout: 12000 });
      let dlUrl = data?.data?.dl || data?.data?.downloadUrl || data?.data?.url || data?.result?.download?.url || data?.result?.url || null;
      if (!dlUrl && Array.isArray(data?.data?.downloads)) {
        const hit = data.data.downloads.find(d => d.url && (tipo === 'mp3' ? /mp3|m4a|audio/i.test(d.format_id || d.ext || '') : /mp4|360|480|720/i.test(d.format_id || d.ext || '')));
        if (hit) dlUrl = hit.url;
      }
      if (!dlUrl || !/^https?:\/\//i.test(dlUrl)) continue;
      const r = await axios.get(dlUrl, { responseType: 'arraybuffer', timeout: 30000 });
      const buf = Buffer.from(r.data);
      if (buf.length > 8000 && buf.length < 46 * 1024 * 1024) {
        return {
          buffer: buf,
          mimetype: tipo === 'mp3' ? 'audio/mpeg' : 'video/mp4',
          titulo: data?.data?.title || data?.result?.metadata?.title || meta.titulo || 'Mídia YouTube',
          autor: data?.result?.metadata?.author?.name || meta.autor || 'YouTube',
          duracao: meta.duracao || '',
          thumbnail: meta.thumbnail || '',
          url: urlAlvo
        };
      }
    } catch {}
  }
  return null;
}

async function baixarViaAudiusCompleto(query) {
  const q = String(query || '').trim();
  if (!q) return null;
  const hosts = [
    'https://discoveryprovider.audius.co',
    'https://discoveryprovider2.audius.co',
    'https://audius-discovery-1.cultur3stake.com'
  ];
  for (const h of hosts) {
    try {
      const { data } = await axios.get(`${h}/v1/tracks/search`, {
        params: { query: q, app_name: 'ViperBot' },
        timeout: 8000
      });
      const track = (data?.data || []).find(t => t.id && (t.duration || 0) >= 40);
      if (!track) continue;
      const streamUrl = `${h}/v1/tracks/${encodeURIComponent(track.id)}/stream?app_name=ViperBot`;
      const r = await axios.get(streamUrl, { responseType: 'arraybuffer', timeout: 30000, maxRedirects: 5 });
      const buf = Buffer.from(r.data);
      if (buf.length > 35000 && buf.length < 44 * 1024 * 1024) {
        const d = Number(track.duration || 0);
        return {
          buffer: buf,
          mimetype: 'audio/mpeg',
          titulo: track.title || q,
          autor: track.user?.name || 'Audius',
          duracao: d ? `${Math.floor(d / 60)}:${String(d % 60).padStart(2, '0')}` : 'Completa',
          thumbnail: track.artwork?.['480x480'] || track.artwork?.['150x150'] || '',
          url: `https://audius.co${track.permalink || ''}`
        };
      }
    } catch {}
  }
  return null;
}

async function baixarViaJioSaavnCompleto(query) {
  const q = String(query || '').trim();
  if (!q) return null;
  const apis = [
    `https://saavn.dev/api/search/songs?query=${encodeURIComponent(q)}&limit=4`,
    `https://saavn.sumit.co/api/search/songs?query=${encodeURIComponent(q)}&limit=4`
  ];
  for (const url of apis) {
    try {
      const { data: sv } = await axios.get(url, { timeout: 8500 });
      const song = (sv?.data?.results || []).find(s => Array.isArray(s.downloadUrl) && s.downloadUrl.length);
      if (!song) continue;
      const dlArr = song.downloadUrl;
      const best = dlArr[dlArr.length - 1]?.url || dlArr[0]?.url;
      if (!best) continue;
      const r = await axios.get(best, { responseType: 'arraybuffer', timeout: 25000 });
      let buf = Buffer.from(r.data);
      if (buf.length > 25000 && buf.length < 44 * 1024 * 1024) {
        let mime = 'audio/mp4';
        if (comandoExiste('ffmpeg')) {
          try { buf = await converterMidiaRapido(buf, 'tomp3', 'm4a'); mime = 'audio/mpeg'; } catch {}
        }
        return {
          buffer: buf,
          mimetype: mime,
          titulo: song.name || q,
          autor: song.artists?.primary?.[0]?.name || 'Música HD',
          duracao: song.duration ? `${Math.floor(song.duration / 60)}:${String(song.duration % 60).padStart(2, '0')}` : 'Completa',
          thumbnail: song.image?.[song.image.length - 1]?.url || '',
          url: song.url || ''
        };
      }
    } catch {}
  }
  return null;
}

async function baixarAudioFallbackOnline(videoId, meta = {}, queryTexto = '') {
  const qRaw = String(queryTexto || meta.titulo || '').trim();
  const qSimples = qRaw.replace(/\(.*?\)|\[.*?\]|oficial|official|clipe|video|lyrics|letra|hd|4k/gi, '').replace(/\s+/g, ' ').trim();
  const qCurta = qSimples.split(' ').slice(0, 3).join(' ');

  // CORRIDA PARALELA (Promise.any) entre todas as fontes de MÚSICA COMPLETA -> resposta em ~2-4s!
  const corridasCompletas = [
    baixarViaPiped(videoId, 'mp3', meta),
    baixarViaInvidious(videoId, 'mp3', meta),
    baixarViaJioSaavnCompleto(qSimples || qRaw),
    baixarViaAudiusCompleto(qSimples || qRaw)
  ].map(p => p.then(r => { if (r?.buffer && r.buffer.length > 15000) return r; throw new Error('vazio'); }));

  try {
    const ganho = await Promise.any(corridasCompletas);
    if (ganho) return ganho;
  } catch {}

  // 2ª tentativa com termo mais curto caso o nome seja muito específico
  if (qCurta && qCurta !== qSimples && qCurta.length >= 2) {
    try {
      const ganho2 = await Promise.any([
        baixarViaJioSaavnCompleto(qCurta),
        baixarViaAudiusCompleto(qCurta)
      ].map(p => p.then(r => { if (r?.buffer && r.buffer.length > 15000) return r; throw new Error('vazio'); })));
      if (ganho2) return ganho2;
    } catch {}
  }

  // 3. Fallback garantido Deezer (sempre acha qualquer música popular!)
  for (const t of [...new Set([qRaw, qSimples, qCurta].filter(Boolean))]) {
    try {
      const { data } = await axios.get(`https://api.deezer.com/search?q=${encodeURIComponent(t)}&limit=3`, { timeout: 6500 });
      const hit = (data?.data || []).find(tr => tr.preview);
      if (hit?.preview) {
        const r = await axios.get(hit.preview, { responseType: 'arraybuffer', timeout: 12000 });
        const buf = Buffer.from(r.data);
        if (buf.length > 5000) {
          return {
            buffer: buf,
            mimetype: 'audio/mpeg',
            titulo: hit.title,
            autor: hit.artist?.name || 'Deezer',
            duracao: '0:30 (Prévia)',
            thumbnail: hit.album?.cover_big || hit.album?.cover_medium || '',
            url: hit.link || ''
          };
        }
      }
    } catch {}
  }
  return null;
}

async function baixarViaSaveTube(urlAlvo, tipo = 'mp4', meta = {}) {
  try {
    const cdnRes = await axios.get('https://media.savetube.me/api/random-cdn', { timeout: 6000 });
    const cdn = cdnRes?.data?.cdn;
    if (!cdn) return null;
    const infoRes = await axios.post(`https://${cdn}/v2/info`, { url: urlAlvo }, {
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
      timeout: 10000
    });
    const key = infoRes?.data?.data?.key;
    if (!key) return null;
    const dlRes = await axios.post(`https://${cdn}/download`, {
      downloadType: tipo === 'mp3' ? 'audio' : 'video',
      quality: tipo === 'mp3' ? '128' : '480',
      key
    }, {
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
      timeout: 12000
    });
    const dlUrl = dlRes?.data?.data?.downloadUrl;
    if (!dlUrl || !/^https?:\/\//i.test(dlUrl)) return null;
    const r = await axios.get(dlUrl, { responseType: 'arraybuffer', timeout: 30000 });
    const buf = Buffer.from(r.data);
    if (buf.length > 10000 && buf.length < 46 * 1024 * 1024) {
      return {
        buffer: buf,
        mimetype: tipo === 'mp3' ? 'audio/mpeg' : 'video/mp4',
        titulo: infoRes?.data?.data?.title || meta.titulo || 'YouTube',
        autor: meta.autor || 'YouTube',
        duracao: infoRes?.data?.data?.durationLabel || meta.duracao || '',
        thumbnail: infoRes?.data?.data?.thumbnail || meta.thumbnail || '',
        url: urlAlvo
      };
    }
  } catch {}
  return null;
}

async function baixarVideoFallbackOnline(videoId, urlAlvo, meta = {}) {
  // Corrida paralela rápida entre todos os relays de vídeo MP4!
  const corridas = [
    baixarViaCobalt(urlAlvo, 'mp4', meta),
    baixarViaSaveTube(urlAlvo, 'mp4', meta),
    baixarViaApiPublicaYT(urlAlvo, 'mp4', meta),
    baixarViaPiped(videoId, 'mp4', meta),
    baixarViaInvidious(videoId, 'mp4', meta)
  ].map(p => p.then(r => { if (r?.buffer && r.buffer.length > 12000) return r; throw new Error('vazio'); }));

  try {
    const win = await Promise.any(corridas);
    if (win) return win;
  } catch {}
  return null;
}

function prepararArquivoCookiesYT() {
  const raw = (process.env.YOUTUBE_COOKIES || '').trim();
  if (!raw || raw.length < 20) return null;
  const cPath = path.join(TEMP_DIR, 'yt_cookies_env.txt');
  try {
    fs.writeFileSync(cPath, raw.replace(/\\n/g, '\n'), 'utf8');
    return cPath;
  } catch {
    return null;
  }
}

async function baixarMidiaRapido(alvo, tipo = 'mp4') {
  const query = String(alvo || '').trim();
  if (!query) throw new Error('Informe um link ou nome da música/vídeo.');

  if (/tiktok\.com/i.test(query)) {
    try { return await baixarTikTokRapido(query, tipo); } catch {}
  }

  let urlAlvo = query;
  let meta = { id: '', titulo: query, autor: '', duracao: '', thumbnail: '' };
  const ehLink = /^https?:\/\//i.test(query);

  if (!ehLink) {
    const achados = await buscarYouTubeRapido(query, 1);
    if (achados.length) {
      urlAlvo = achados[0].url;
      meta = achados[0];
    }
  } else {
    const idMatch = query.match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([A-Za-z0-9_-]{11})/);
    if (idMatch) {
      meta.id = idMatch[1];
      meta.thumbnail = `https://i.ytimg.com/vi/${idMatch[1]}/hqdefault.jpg`;
    }
  }

  // Em servidores nuvem (Render), tenta APIs públicas rápidas primeiro quando temos videoId do YouTube!
  // Links diretos de Instagram / Twitter / Facebook / Pinterest -> tenta Cobalt + Relays públicos em paralelo antes do yt-dlp!
  if (ehLink && /(instagram\.com|twitter\.com|x\.com|facebook\.com|fb\.watch|pin\.it|pinterest\.com)/i.test(query)) {
    const socialCalls = [
      baixarViaCobalt(query, tipo, meta),
      axios.get(`https://api.siputzx.my.id/api/d/igdl?url=${encodeURIComponent(query)}`, { timeout: 9000 }).then(async ({ data }) => {
        const u = data?.data?.[0]?.url || data?.data?.url;
        if (!u) throw new Error('sem');
        const r = await axios.get(u, { responseType: 'arraybuffer', timeout: 22000 });
        const b = Buffer.from(r.data);
        if (b.length < 5000) throw new Error('peq');
        return { buffer: b, mimetype: tipo === 'mp3' ? 'audio/mpeg' : 'video/mp4', titulo: 'Mídia Social', autor: 'Social HD', url: query };
      }),
      axios.get(`https://delirius-apiofc.vercel.app/download/instagram?url=${encodeURIComponent(query)}`, { timeout: 9000 }).then(async ({ data }) => {
        const u = data?.data?.[0]?.url || data?.result?.[0]?.url;
        if (!u) throw new Error('sem');
        const r = await axios.get(u, { responseType: 'arraybuffer', timeout: 22000 });
        const b = Buffer.from(r.data);
        if (b.length < 5000) throw new Error('peq');
        return { buffer: b, mimetype: tipo === 'mp3' ? 'audio/mpeg' : 'video/mp4', titulo: 'Instagram HD', autor: 'Instagram', url: query };
      })
    ].map(p => p.then(r => { if (r?.buffer && r.buffer.length > 5000) return r; throw new Error('vazio'); }));
    try {
      const hitSoc = await Promise.any(socialCalls);
      if (hitSoc) return hitSoc;
    } catch {}
  }

  // Em servidores nuvem (Render), dispara TODOS os relays rápidos em PARALELO tanto para MP4 quanto para MP3!
  if (meta.id && (process.env.RENDER || process.env.CLOUD === '1')) {
    if (tipo === 'mp4') {
      const fastVid = await baixarVideoFallbackOnline(meta.id, urlAlvo, meta);
      if (fastVid) return fastVid;
    } else {
      try {
        const fastAud = await Promise.any([
          baixarViaCobalt(urlAlvo, 'mp3', meta),
          baixarViaApiPublicaYT(urlAlvo, 'mp3', meta),
          baixarAudioFallbackOnline(meta.id, meta, ehLink ? meta.titulo : query)
        ].map(p => p.then(r => { if (r?.buffer && r.buffer.length > 8000) return r; throw new Error('vazio'); })));
        if (fastAud) return fastAud;
      } catch {}
    }
  }

  const temYtDlp = comandoExiste('yt-dlp');
  const stamp = `dl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const outTemplate = path.join(TEMP_DIR, `${stamp}.%(ext)s`);
  const cookiesPath = prepararArquivoCookiesYT();

  const temNode = comandoExiste('node');
  const baseFlags = [
    ...(temNode ? ['--js-runtimes', 'node'] : []),
    '--no-playlist',
    '--no-warnings',
    '--no-check-certificates',
    '--force-ipv4',
    '--geo-bypass',
    '--socket-timeout', '15',
    '--retries', '2',
    ...(cookiesPath ? ['--cookies', cookiesPath] : [])
  ];

  let ultimoErro = null;
  let finalPath = null;

  if (temYtDlp) {
    const alvoBuscaYt = ehLink ? urlAlvo : (meta.id ? urlAlvo : `ytsearch1:${query}`);
    const tentativas = tipo === 'mp3'
      ? [
          ['--extractor-args', 'youtube:player_client=ios,android_vr', '-f', 'bestaudio[ext=m4a]/bestaudio/best', '-x', '--audio-format', 'mp3', '--audio-quality', '128K', '-o', outTemplate, alvoBuscaYt],
          ['--extractor-args', 'youtube:player_client=mweb,tv_embedded', '-f', 'bestaudio/best', '-o', outTemplate, alvoBuscaYt],
          ...(!ehLink ? [['-f', 'bestaudio/best', '-x', '--audio-format', 'mp3', '-o', outTemplate, `scsearch1:${query}`]] : []),
          ['-f', 'ba[ext=m4a]/ba/b', '-o', outTemplate, alvoBuscaYt]
        ]
      : [
          ['--extractor-args', 'youtube:player_client=ios,android_vr', '-f', 'b[ext=mp4][height<=720]/bv*[ext=mp4][height<=720]+ba[ext=m4a]/b', '--merge-output-format', 'mp4', '-o', outTemplate, alvoBuscaYt],
          ['--extractor-args', 'youtube:player_client=mweb,tv_embedded', '-f', 'bv*[height<=480]+ba/b', '--merge-output-format', 'mp4', '-o', outTemplate, alvoBuscaYt],
          ['--merge-output-format', 'mp4', '-o', outTemplate, alvoBuscaYt]
        ];

    for (const extraArgs of tentativas) {
      for (const f of fs.readdirSync(TEMP_DIR)) {
        if (f.startsWith(stamp)) limparArquivo(path.join(TEMP_DIR, f));
      }
      try {
        await rodarBinarioSeguro('yt-dlp', [...baseFlags, ...extraArgs], 50000);
        const encontrados = fs.readdirSync(TEMP_DIR).filter(f => f.startsWith(stamp) && !f.endsWith('.part') && !f.endsWith('.ytdl'));
        if (encontrados.length) {
          finalPath = path.join(TEMP_DIR, encontrados[0]);
          break;
        }
      } catch (e) {
        ultimoErro = e;
      }
    }
  }

  // Fallbacks automáticos completos (Cobalt + Public Relay + Piped + Invidious + Deezer)!
  if (!finalPath || !fs.existsSync(finalPath)) {
    if (tipo === 'mp3') {
      const cob = await baixarViaCobalt(urlAlvo, 'mp3', meta) || await baixarViaApiPublicaYT(urlAlvo, 'mp3', meta);
      if (cob) return cob;
      const fb = await baixarAudioFallbackOnline(meta.id, meta, ehLink ? meta.titulo : query);
      if (fb) return fb;
    } else {
      const fbVid = await baixarVideoFallbackOnline(meta.id, urlAlvo, meta);
      if (fbVid) return fbVid;
    }
  }

  if (!finalPath || !fs.existsSync(finalPath)) {
    throw new Error(
      !temYtDlp
        ? 'yt-dlp não instalado! No Termux rode: pip install -U yt-dlp'
        : `O YouTube limitou o download direto deste link no servidor agora. Dica: tente buscar pelo nome com !play <nome> ou !ytbusca <nome> (ou configure YOUTUBE_COOKIES no Render para 100% de desbloqueio).`
    );
  }

  const tamanhoMb = fs.statSync(finalPath).size / (1024 * 1024);
  if (tamanhoMb > 45) {
    limparArquivo(finalPath);
    throw new Error(`O arquivo ficou muito grande (${tamanhoMb.toFixed(1)} MB) para o WhatsApp. Tente um vídeo mais curto!`);
  }

  const ext = path.extname(finalPath).toLowerCase();
  try {
    let buffer = fs.readFileSync(finalPath);
    let mimetype = tipo === 'mp3'
      ? (ext === '.mp3' ? 'audio/mpeg' : 'audio/mp4')
      : 'video/mp4';

    if (tipo === 'mp3' && ext !== '.mp3' && comandoExiste('ffmpeg')) {
      try {
        buffer = await converterMidiaRapido(buffer, 'tomp3', ext.replace('.', '') || 'webm');
        mimetype = 'audio/mpeg';
      } catch {}
    } else if (tipo === 'mp4' && ext !== '.mp4' && comandoExiste('ffmpeg')) {
      buffer = await converterMidiaRapido(buffer, 'tomp4', ext.replace('.', '') || 'webm');
      mimetype = 'video/mp4';
    }

    return { buffer, mimetype, titulo: meta.titulo, autor: meta.autor, duracao: meta.duracao, thumbnail: meta.thumbnail, url: urlAlvo };
  } finally {
    limparArquivo(finalPath);
  }
}

/**
 * Extrai frame 1 (capa JPEG) de um vídeo para renderizar dentro de prints de redes sociais (X, Insta, TikTok, DM)!
 */
async function extrairFrameVideo(buffer, ext = 'mp4') {
  if (!buffer || !Buffer.isBuffer(buffer) || !comandoExiste('ffmpeg')) return null;
  const stamp = `frm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const inPath = path.join(TEMP_DIR, `${stamp}.${ext}`);
  const outPath = path.join(TEMP_DIR, `${stamp}.jpg`);
  fs.writeFileSync(inPath, buffer);
  try {
    await rodarBinarioSeguro('ffmpeg', [
      '-nostdin', '-y', '-ss', '0.5', '-i', inPath,
      '-vframes', '1', '-q:v', '3', '-vf', 'scale=min(720\\,iw):-2',
      outPath
    ], 15000);
    if (fs.existsSync(outPath) && fs.statSync(outPath).size > 500) {
      return fs.readFileSync(outPath);
    }
  } catch {}
  finally {
    limparArquivo(inPath);
    limparArquivo(outPath);
  }
  return null;
}

async function converterVideoParaGif(buffer, { ext = 'mp4', maxDur = 15, comoArquivoGif = false } = {}) {
  if (!comandoExiste('ffmpeg')) throw new Error('ffmpeg não instalado!');
  const dur = Math.max(2, Math.min(30, Number(maxDur) || 15));
  const stamp = `vgif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const inPath = path.join(TEMP_DIR, `${stamp}.${ext}`);
  const outMp4 = path.join(TEMP_DIR, `${stamp}_gif.mp4`);
  const outGif = path.join(TEMP_DIR, `${stamp}.gif`);
  fs.writeFileSync(inPath, buffer);

  try {
    if (comoArquivoGif) {
      await rodarBinarioSeguro('ffmpeg', [
        '-nostdin', '-y', '-threads', '0', '-i', inPath,
        '-t', String(Math.min(dur, 12)),
        '-vf', 'fps=12,scale=360:-1:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse',
        '-loop', '0',
        outGif
      ], 55000);
      return { buffer: fs.readFileSync(outGif), isGifDoc: true };
    }

    await rodarBinarioSeguro('ffmpeg', [
      '-nostdin', '-y', '-threads', '0', '-i', inPath,
      '-map', '0:v:0', '-an',
      '-t', String(dur),
      '-vf', 'fps=18,scale=min(480\\,iw):-2:flags=fast_bilinear,scale=trunc(iw/2)*2:trunc(ih/2)*2',
      '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '24',
      '-profile:v', 'baseline', '-level', '3.0',
      '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
      outMp4
    ], 45000);
    return { buffer: fs.readFileSync(outMp4), isGifDoc: false };
  } finally {
    limparArquivo(inPath);
    limparArquivo(outMp4);
    limparArquivo(outGif);
  }
}

/**
 * BUSCAR VÍDEO NO TIKTOK POR PALAVRA-CHAVE (!tiktoksearch / !tiktokserch) -> HD sem marca d'água!
 */
async function buscarTikTokSearch(query) {
  const q = String(query || '').trim();
  if (!q) throw new Error('Informe o que deseja buscar no TikTok! Ex: !tiktoksearch natal aesthetic');

  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';

  const baixarVideoCandidato = async (candidatos) => {
    if (!Array.isArray(candidatos) || !candidatos.length) throw new Error('sem_candidatos');
    const emb = candidatos.slice(0, 6).sort(() => Math.random() - 0.5);
    for (const c of emb.slice(0, 3)) {
      const rawU = c.play || c.hdplay || c.no_watermark || c.hd || c.wm || c.video || c.wmplay;
      if (!rawU) continue;
      const fullU = rawU.startsWith('http') ? rawU : `https://www.tikwm.com${rawU}`;
      try {
        const res = await axios.get(fullU, { responseType: 'arraybuffer', timeout: 18000, headers: { 'User-Agent': UA } });
        const buf = Buffer.from(res.data);
        if (buf.length > 10000 && buf.length < 44 * 1024 * 1024) {
          return {
            buffer: buf,
            criador: c.author?.unique_id ? `@${c.author.unique_id}` : (c.author?.nickname || '@tiktok'),
            apelido: c.author?.nickname || 'Criador TikTok',
            titulo: String(c.title || q).slice(0, 140),
            curtidas: c.digg_count || c.likes || 0,
            views: c.play_count || c.views || 0,
            duracao: c.duration ? `${c.duration}s` : '',
            url: c.video_id ? `https://www.tiktok.com/@${c.author?.unique_id || 'user'}/video/${c.video_id}` : ''
          };
        }
      } catch {}
    }
    throw new Error('download_falhou');
  };

  const corridas = [
    axios.get('https://www.tikwm.com/api/feed/search', {
      params: { keywords: q, count: 8, cursor: 0, web: 1, hd: 1 },
      headers: { 'User-Agent': UA, Referer: 'https://www.tikwm.com/' }, timeout: 8500
    }).then(({ data }) => baixarVideoCandidato(data?.data?.videos)),

    axios.post('https://www.tikwm.com/api/feed/search',
      new URLSearchParams({ keywords: q, count: '8', cursor: '0', hd: '1' }).toString(),
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': UA }, timeout: 8500 }
    ).then(({ data }) => baixarVideoCandidato(data?.data?.videos)),

    axios.get(`https://delirius-apiofc.vercel.app/search/tiktoksearch?query=${encodeURIComponent(q)}`, {
      headers: { 'User-Agent': UA }, timeout: 9000
    }).then(({ data }) => baixarVideoCandidato(data?.meta || data?.result || data?.data)),

    axios.get(`https://api.siputzx.my.id/api/s/tiktok?query=${encodeURIComponent(q)}`, {
      headers: { 'User-Agent': UA }, timeout: 9000
    }).then(({ data }) => baixarVideoCandidato(data?.data || data?.result)),

    axios.get(`https://api.vreden.my.id/api/tiktoksearch?query=${encodeURIComponent(q)}`, {
      headers: { 'User-Agent': UA }, timeout: 9000
    }).then(({ data }) => baixarVideoCandidato(data?.result || data?.data)),

    axios.get(`https://api.ryzendesu.vip/api/search/tiktok?query=${encodeURIComponent(q)}`, {
      headers: { 'User-Agent': UA }, timeout: 9000
    }).then(({ data }) => baixarVideoCandidato(data?.data || data?.result))
  ];

  // Rotas extras V3 & V4 (BK9 + Agatz + TikWM trending/music fallback!)
  corridas.push(
    axios.get(`https://bk9.fun/search/tiktok?q=${encodeURIComponent(q)}`, {
      headers: { 'User-Agent': UA }, timeout: 9000
    }).then(({ data }) => baixarVideoCandidato(data?.BK9 || data?.data || data?.result)),
    axios.get(`https://api.agatz.xyz/api/tiktoksearch?message=${encodeURIComponent(q)}`, {
      headers: { 'User-Agent': UA }, timeout: 9000
    }).then(({ data }) => baixarVideoCandidato(Array.isArray(data?.data) ? data.data : (data?.data ? [data.data] : []))),
    axios.get(`https://www.tikwm.com/api/feed/search?keywords=${encodeURIComponent(q.split(/\s+/).slice(0, 2).join(' '))}&count=6&cursor=0&web=1`, {
      headers: { 'User-Agent': UA }, timeout: 9000
    }).then(({ data }) => baixarVideoCandidato(data?.data?.videos))
  );

  try { return await Promise.any(corridas); } catch {}

  throw new Error(`Nenhum vídeo do TikTok respondeu para "${q}" neste instante (Rotas V1–V4 ocupadas). Tente termos mais curtos ou envie o link direto com !dl <link>!`);
}

/**
 * EDITORES RÁPIDOS DE VÍDEO (cortar, velocidade, reverso, sem som, boomerang!)
 */
async function editarVideoRapido(buffer, modo, { ext = 'mp4', inicio = 0, duracao = 15, fator = 1.5 } = {}) {
  if (!comandoExiste('ffmpeg')) throw new Error('ffmpeg não instalado!');
  const stamp = `ved_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const inPath = path.join(TEMP_DIR, `${stamp}.${ext}`);
  const outPath = path.join(TEMP_DIR, `${stamp}_out.mp4`);
  fs.writeFileSync(inPath, buffer);

  try {
    let args = [];
    if (modo === 'cortar') {
      args = [
        '-nostdin', '-y', '-ss', String(Math.max(0, Number(inicio) || 0)), '-i', inPath,
        '-t', String(Math.max(1, Math.min(60, Number(duracao) || 15))),
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '25', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', outPath
      ];
    } else if (modo === 'semsom') {
      args = ['-nostdin', '-y', '-i', inPath, '-c:v', 'copy', '-an', '-movflags', '+faststart', outPath];
    } else if (modo === 'reverso') {
      args = [
        '-nostdin', '-y', '-i', inPath, '-t', '15',
        '-vf', 'reverse,scale=trunc(iw/2)*2:trunc(ih/2)*2', '-af', 'areverse',
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-movflags', '+faststart', outPath
      ];
    } else if (modo === 'boomerang') {
      args = [
        '-nostdin', '-y', '-i', inPath, '-t', '5',
        '-filter_complex', '[0:v]scale=min(480\\,iw):-2,scale=trunc(iw/2)*2:trunc(ih/2)*2,split[v1][v2];[v2]reverse[vr];[v1][vr]concat=n=2:v=1:a=0[vout]',
        '-map', '[vout]', '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26',
        '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outPath
      ];
    } else if (modo === 'velocidade') {
      const sp = Math.max(0.5, Math.min(2.0, Number(fator) || 1.5));
      const pts = (1 / sp).toFixed(3);
      args = [
        '-nostdin', '-y', '-i', inPath, '-t', '30',
        '-vf', `setpts=${pts}*PTS,scale=trunc(iw/2)*2:trunc(ih/2)*2`,
        '-af', `atempo=${sp}`,
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-movflags', '+faststart', outPath
      ];
    } else {
      throw new Error('Modo de edição inválido.');
    }

    await rodarBinarioSeguro('ffmpeg', args, 60000);
    return injetarExifWebp(fs.readFileSync(outPath), packname, author);
  } finally {
    limparArquivo(inPath);
    limparArquivo(outPath);
  }
}


/**
 * COMPILA UM TWEET COM VÍDEO TOCANDO EM LOOP COMO GIF ANIMADO REAL (MP4 gifPlayback)!
 * Coloca o vídeo redimensionado exatamente dentro da área transparente do print do X/Twitter!
 */
async function compilarTweetVideoGif(overlayPngBuf, videoBuf, { x, y, w, h, totalW, totalH, maxDur = 8 }) {
  if (!overlayPngBuf || !videoBuf || !comandoExiste('ffmpeg')) return null;
  const stamp = `twgif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const ovPath = path.join(TEMP_DIR, `${stamp}_ov.png`);
  const vidPath = path.join(TEMP_DIR, `${stamp}_in.mp4`);
  const outPath = path.join(TEMP_DIR, `${stamp}_out.mp4`);
  fs.writeFileSync(ovPath, overlayPngBuf);
  fs.writeFileSync(vidPath, videoBuf);

  // Garante dimensões pares para yuv420p/libx264
  const outW = totalW % 2 === 0 ? totalW : totalW - 1;
  const outH = totalH % 2 === 0 ? totalH : totalH - 1;
  const vw = Math.max(64, w % 2 === 0 ? w : w - 1);
  const vh = Math.max(64, h % 2 === 0 ? h : h - 1);
  const dur = Math.max(2, Math.min(10, Number(maxDur) || 8));

  try {
    const filter = `[1:v]scale=${vw}:${vh}:force_original_aspect_ratio=decrease,pad=${vw}:${vh}:(ow-iw)/2:(oh-ih)/2:color=black,fps=15[vid];[0:v]scale=${outW}:${outH},format=rgba[ov];color=c=black:s=${outW}x${outH}:r=15:d=${dur}[bg];[bg][vid]overlay=${x}:${y}:shortest=1[tmp];[tmp][ov]overlay=0:0:shortest=1,format=yuv420p[out]`;
    await rodarBinarioSeguro('ffmpeg', [
      '-nostdin', '-y', '-threads', '0',
      '-loop', '1', '-t', String(dur), '-i', ovPath,
      '-t', String(dur), '-i', vidPath,
      '-filter_complex', filter,
      '-map', '[out]', '-an',
      '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '25',
      '-profile:v', 'baseline', '-level', '3.0',
      '-movflags', '+faststart',
      outPath
    ], 50000);
    if (fs.existsSync(outPath) && fs.statSync(outPath).size > 2000) {
      return fs.readFileSync(outPath);
    }
  } catch (e) {
    console.log('[TWEET VIDEO GIF AVISO]', e.message);
  } finally {
    limparArquivo(ovPath);
    limparArquivo(vidPath);
    limparArquivo(outPath);
  }
  return null;
}

/**
 * PESQUISA UM PACK DE FIGURINHAS REAL NA WEB (Bing/Pinterest Stickers -> converte 4-5 em WebP prontos!)
 */
async function coletarUrlsImagensWeb(termoBusca, maxUrls = 18) {
  const q = String(termoBusca || '').trim();
  const urls = [];
  const addU = (u) => {
    if (!u || !/^https?:\/\//i.test(u)) return;
    if (/bing\.com\/rp|microsoft\.com|gstatic\.com|w3\.org/i.test(u)) return;
    if (!urls.includes(u)) urls.push(u);
  };

  // 1. Bing Images (3 padrões de extração!)
  try {
    const { data: html } = await axios.get(`https://www.bing.com/images/search?q=${encodeURIComponent(q)}&form=HDRSC2&first=1`, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36', 'Accept-Language': 'pt-BR,pt;q=0.9' },
      timeout: 7500
    });
    for (const rx of [/murl&quot;:&quot;(https?:\/\/[^&]+?)&quot;/g, /"murl":"(https?:\/\/[^"]+?)"/g, /turl&quot;:&quot;(https?:\/\/[^&]+?)&quot;/g]) {
      let m;
      while ((m = rx.exec(html)) !== null) {
        addU(m[1].replace(/\\u002f/gi, '/').replace(/\\\//g, '/'));
        if (urls.length >= maxUrls) break;
      }
      if (urls.length >= maxUrls) break;
    }
  } catch {}

  // 2. DuckDuckGo Images fallback (se Bing retornou pouco!)
  if (urls.length < 4) {
    try {
      const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';
      const rTok = await axios.get(`https://duckduckgo.com/?q=${encodeURIComponent(q)}&iax=images&ia=images`, { headers: { 'User-Agent': ua }, timeout: 6500 });
      const vqd = String(rTok.data || '').match(/vqd=["']?([0-9-]+)["']?/)?.[1];
      if (vqd) {
        const { data: ddg } = await axios.get('https://duckduckgo.com/i.js', {
          params: { l: 'br-pt', o: 'json', q, vqd, f: ',,,', p: '1' },
          headers: { 'User-Agent': ua, Referer: 'https://duckduckgo.com/' },
          timeout: 7000
        });
        for (const it of (ddg?.results || []).slice(0, maxUrls)) {
          addU(it.image || it.thumbnail);
        }
      }
    } catch {}
  }

  return urls;
}

async function buscarPinterestSearch(termo, qtd = 1) {
  const q = String(termo || 'aesthetic').trim();
  const resBuffers = [];
  const urls = [];

  // 1. Relays dedicados do Pinterest Search (retornam pins reais i.pinimg.com!)
  for (const ep of [
    `https://delirius-apiofc.vercel.app/search/pinterestv2?text=${encodeURIComponent(q)}`,
    `https://api.siputzx.my.id/api/s/pinterest?query=${encodeURIComponent(q)}`,
    `https://api.vreden.my.id/api/pinterest?query=${encodeURIComponent(q)}`
  ]) {
    try {
      const { data } = await axios.get(ep, { headers: { 'User-Agent': 'ViperBot/41.0' }, timeout: 7500 });
      const arr = Array.isArray(data?.data) ? data.data : (Array.isArray(data?.result) ? data.result : []);
      for (const item of arr) {
        const u = typeof item === 'string' ? item : (item.image || item.images_url || item.url || item.pin);
        if (u && /^https?:\/\//i.test(u) && !urls.includes(u)) urls.push(u);
      }
      if (urls.length >= 6) break;
    } catch {}
  }

  // 2. Complemento via Bing/DDG com filtro Pinterest
  if (urls.length < qtd + 2) {
    const webU = await coletarUrlsImagensWeb(`${q} site:pinterest.com OR pinterest aesthetic`, 12);
    for (const u of webU) if (!urls.includes(u)) urls.push(u);
  }
  if (urls.length < qtd) {
    const webU2 = await coletarUrlsImagensWeb(`${q} aesthetic hd`, 10);
    for (const u of webU2) if (!urls.includes(u)) urls.push(u);
  }

  const embaralhadas = urls.slice(0, 12).sort(() => Math.random() - 0.5);
  for (const u of embaralhadas) {
    if (resBuffers.length >= qtd) break;
    const hit = await baixarBufferImagemUrl(u, 7000);
    if (hit?.buffer) resBuffers.push({ ...hit, fonte: /pinimg/i.test(u) ? 'Pinterest HD' : 'Pinterest / Web' });
  }
  return resBuffers;
}

async function coletarUrlsRenderProof(termo, lim = 8) {
  const low = String(termo || '').toLowerCase();
  const urls = [];
  const add = (u) => { if (u && /^https?:\/\//i.test(u) && !urls.includes(u)) urls.push(u); };

  // 1. GATOS -> TheCatAPI + Cataas (100% imune a bloqueio de datacenter!)
  if (/\b(gat[oa]|gatinh|cat|kitty|meow)\b/.test(low)) {
    try {
      const { data } = await axios.get(`https://api.thecatapi.com/v1/images/search?limit=${Math.min(10, lim + 3)}`, { timeout: 6500 });
      for (const it of (Array.isArray(data) ? data : [])) add(it.url);
    } catch {}
    for (let i = 0; i < lim; i++) add(`https://cataas.com/cat?width=512&height=512&r=${Date.now()}_${i}`);
  }

  // 2. CACHORRO -> Dog CEO API (100% grátis e instantâneo!)
  if (/\b(cachorr|dog|cao|filhote|puppy)\b/.test(low)) {
    try {
      const { data } = await axios.get(`https://dog.ceo/api/breeds/image/random/${Math.min(8, lim + 2)}`, { timeout: 6500 });
      for (const u of (data?.message || [])) add(u);
    } catch {}
  }

  // 3. ANIME / KPOP / FOFO -> Waifu.pics + Nekos.best (100% confiável no Render!)
  if (/\b(anime|kpop|corean|fofo|fofa|waifu|neko|desenho)\b/.test(low)) {
    const cats = ['happy', 'smile', 'wink', 'blush', 'neko', 'dance'];
    await Promise.all(cats.slice(0, Math.min(6, lim + 1)).map(async (cat) => {
      try {
        const { data } = await axios.get(`https://api.waifu.pics/sfw/${cat}`, { timeout: 5500 });
        add(data?.url);
      } catch {}
    }));
    try {
      const { data } = await axios.get(`https://nekos.best/api/v2/happy?amount=${Math.min(6, lim)}`, { timeout: 5500 });
      for (const r of (data?.results || [])) add(r.url);
    } catch {}
  }

  // 4. EMOJI -> Twemoji + Emoji Kitchen (nunca falha!)
  if (/\b(emoji)\b/.test(low)) {
    const pares = [['😎','🔥'],['😂','💀'],['🥺','✨'],['😡','💥'],['🤩','🌈'],['😭','💖'],['🤡','🎭'],['🥳','🎉']];
    for (const [a, b] of pares.sort(() => Math.random() - 0.5).slice(0, lim + 2)) {
      add(`https://emojik.vercel.app/s/${encodeURIComponent(a)}_${encodeURIComponent(b)}?size=512`);
    }
  }

  // 5. TENOR API (funciona perfeitamente para TODOS os temas: roblox, meme, raiva, engraçada, coreana, desenho, stickerly!)
  try {
    const apiKey = process.env.TENOR_API_KEY || 'LIVDSRZULELA';
    const { data } = await axios.get(`https://g.tenor.com/v1/search?q=${encodeURIComponent(termo)}&key=${apiKey}&limit=${Math.min(14, lim + 6)}&media_filter=minimal`, { timeout: 6500 });
    for (const r of (data?.results || [])) {
      const m = r.media?.[0];
      add(m?.gif?.preview || m?.tinygif?.preview || m?.nanogif?.preview || m?.gif?.url);
    }
  } catch {}

  // 6. Reddit Public JSON (r/memes, r/robloxmemes, r/cats, r/aww, r/funny)
  if (urls.length < lim + 2) {
    const sub = /roblox/.test(low) ? 'robloxmemes' : (/gat|cat/.test(low) ? 'cats' : (/anime/.test(low) ? 'Animemes' : 'memes'));
    try {
      const { data } = await axios.get(`https://www.reddit.com/r/${sub}/hot.json?limit=15`, {
        headers: { 'User-Agent': 'ViperBotStickerApp/42.0' }, timeout: 6000
      });
      for (const ch of (data?.data?.children || [])) {
        const u = ch?.data?.url_overridden_by_dest || ch?.data?.url;
        if (u && /\.(jpg|jpeg|png|webp)$/i.test(u)) add(u);
      }
    } catch {}
  }

  // 7. Wikimedia Commons + Bing/DDG como reforço final
  if (urls.length < lim + 2) {
    const webU = await coletarUrlsImagensWeb(`${termo} meme sticker`, 12);
    for (const u of webU) add(u);
  }

  return urls;
}

async function buscarPackFigurinhas(termo, qtd = 5, { packname = 'ViperBot Pack', author = 'ViperBot' } = {}) {
  const q = String(termo || '').trim();
  if (!q) return [];
  const lim = Math.max(1, Math.min(6, Number(qtd) || 4));
  let urls = await coletarUrlsRenderProof(q, lim + 4);
  urls = urls.sort(() => Math.random() - 0.5);

  const candidatas = urls.slice(0, Math.min(urls.length, lim + 4));
  const prontos = await Promise.all(candidatas.map(async (u) => {
    try {
      const hit = await baixarBufferImagemUrl(u, 5500);
      if (!hit?.buffer) return null;
      const ext = hit.mimetype.includes('png') ? 'png' : 'jpg';
      const webp = await criarStickerRapido(hit.buffer, { ext, animado: false, packname: `${packname} · ${q.slice(0, 16)}`, author });
      return (webp && webp.length > 500) ? webp : null;
    } catch { return null; }
  }));
  return prontos.filter(Boolean).slice(0, lim);
}

module.exports = {
  comandoExiste,
  rodarBinarioSeguro,
  detectarBordasPretasVideoRapido,
  criarStickerRapido,
  injetarExifWebp,
  buscarPinterestSearch,
  garantirJpegValido,
  baixarMediaFireReal,
  coletarUrlsImagensWeb,
  criarStickerComSom,
  aplicarEfeitoAudio,
  aplicarEfeitoImagem,
  converterMidiaRapido,
  buscarYouTubeRapido,
  buscarImagemWebReal,
  buscarGifWebReal,
  baixarBufferImagemUrl,
  baixarTikTokRapido,
  buscarTikTokSearch,
  baixarMidiaRapido,
  extrairFrameVideo,
  compilarTweetVideoGif,
  buscarPackFigurinhas,
  converterVideoParaGif,
  editarVideoRapido,
  AUDIO_FILTERS,
  IMAGE_FILTERS
};
