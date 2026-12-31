const fs = require('fs');
const path = require('path');
const os = require('os');
const axios = require('axios');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');
const { resolverJidUnificado, resolverNomeLimpo } = require('../utils/jidResolver');
const { svgToPng, escRich } = require('../utils/graphics');
const { prepararEmojisTexto, renderLinhaColoridaSvg, FONT_CLEAN } = require('../utils/emojiEngine');
const { enviarFigurinhaComSomReal } = require('../utils/soundSticker');
const {
  comandoExiste,
  rodarBinarioSeguro,
  criarStickerRapido,
  injetarExifWebp,
  converterMidiaRapido,
  buscarPackFigurinhas
} = require('../utils/mediaEngine');

const TEMP_FIG = path.join(os.tmpdir(), 'viper_fig_v41');
if (!fs.existsSync(TEMP_FIG)) fs.mkdirSync(TEMP_FIG, { recursive: true });

const FIG_CATEGORIAS = {
  figgatos:     'gatinho fofo meme',
  figemoji:     'emoji 3d engraçado',
  figroblox:    'roblox meme avatar',
  figmeme:      'meme engraçado brasil',
  figanime:     'anime fofo reação',
  figcoreana:   'kpop idol reação fofa',
  figraiva:     'raiva brava meme',
  figengracada: 'figurinha engraçada zap',
  figdesenho:   'desenho animado meme'
};

const ALL_FIGURINHAS_PRO_V41_COMMANDS = [
  'redonda', 'figbalao', 'enquadrar', 'enquadrarfig',
  'attp', 'attp2',
  'brat', 'brat2', 'bratanimado', 'bratbranco', 'bratrosa', 'bratvinho',
  'sfundo', 'removerfundo', 'togif',
  'figaudio', 'figurinhasom', 'figurinhasom2',
  'autorename', 'delrename', 'rename',
  'stickerly', 'emojimix', 'emoji',
  ...Object.keys(FIG_CATEGORIAS)
];

function desembrulhar(raw) {
  let m = raw;
  if (!m) return null;
  if (m.ephemeralMessage?.message) m = m.ephemeralMessage.message;
  if (m.viewOnceMessage?.message) m = m.viewOnceMessage.message;
  if (m.viewOnceMessageV2?.message) m = m.viewOnceMessageV2.message;
  return m;
}

async function baixarMidiaFig(msg) {
  const m = desembrulhar(msg.message);
  const q = desembrulhar(m?.extendedTextMessage?.contextInfo?.quotedMessage);
  for (const f of [m, q].filter(Boolean)) {
    for (const [k, tipo, ext] of [['imageMessage', 'image', 'jpg'], ['videoMessage', 'video', 'mp4'], ['stickerMessage', 'sticker', 'webp']]) {
      if (f[k]) {
        const stream = await downloadContentFromMessage(f[k], tipo);
        let b = Buffer.from([]);
        for await (const c of stream) b = Buffer.concat([b, c]);
        return { tipo, ext, buffer: b, animado: Boolean(f[k].isAnimated || tipo === 'video') };
      }
    }
  }
  return null;
}

function getAutoRenameUser(sender, pushName) {
  const db = loadDB('sticker_autorename_v41', {});
  const unif = resolverJidUnificado(sender) || sender;
  const r = db[unif];
  if (r?.packname || r?.author) {
    return { packname: r.packname || 'ViperBot · ∞', author: r.author || resolverNomeLimpo(sender, pushName) };
  }
  return { packname: 'ViperBot · ∞', author: resolverNomeLimpo(sender, pushName) };
}

function quebrarLinhasBrat(texto, maxChars = 13, maxLinhas = 5) {
  const words = String(texto || '').trim().split(/\s+/).filter(Boolean);
  const linhas = [];
  let cur = '';
  for (const w of words) {
    const c = cur ? `${cur} ${w}` : w;
    if ([...c].length <= maxChars) cur = c;
    else { if (cur) linhas.push(cur); cur = [...w].slice(0, maxChars).join(''); }
    if (linhas.length >= maxLinhas) break;
  }
  if (cur && linhas.length < maxLinhas) linhas.push(cur);
  return linhas.length ? linhas : ['viperbot'];
}

/**
 * Remove fundo uniforme/borda usando Python Pillow floodfill + suavização de borda!
 */
async function removerFundoInteligente(imgBuf, ext = 'jpg') {
  const stamp = `rmbg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const inP = path.join(TEMP_FIG, `${stamp}.${ext}`);
  const outP = path.join(TEMP_FIG, `${stamp}_nobg.png`);
  fs.writeFileSync(inP, imgBuf);

  try {
    if (comandoExiste('python3')) {
      const pyScript = `
import sys
from collections import deque
from PIL import Image, ImageFilter

im = Image.open(sys.argv[1]).convert('RGBA')
im.thumbnail((512, 512))
w, h = im.size
px = im.load()

# Amostra cor predominante dos 4 cantos
corners = [px[0,0], px[w-1,0], px[0,h-1], px[w-1,h-1]]
bg_r = sum(c[0] for c in corners)//4
bg_g = sum(c[1] for c in corners)//4
bg_b = sum(c[2] for c in corners)//4

tol = 48
vis = bytearray(w * h)
q = deque()
for x in range(w):
    q.append((x, 0)); q.append((x, h-1))
for y in range(h):
    q.append((0, y)); q.append((w-1, y))

def dist(c):
    return abs(c[0]-bg_r) + abs(c[1]-bg_g) + abs(c[2]-bg_b)

removed = 0
while q:
    x, y = q.popleft()
    idx = y * w + x
    if vis[idx]: continue
    vis[idx] = 1
    c = px[x, y]
    if c[3] < 20 or dist(c) <= tol * 2.2:
        px[x, y] = (c[0], c[1], c[2], 0)
        removed += 1
        if x > 0: q.append((x-1, y))
        if x < w-1: q.append((x+1, y))
        if y > 0: q.append((x, y-1))
        if y < h-1: q.append((x, y+1))

# Se a foto tinha fundo super complexo e quase nada foi removido, aplica recorte circular suave limpo!
if removed < (w * h) * 0.04:
    mask = Image.new('L', (w, h), 0)
    from PIL import ImageDraw
    draw = ImageDraw.Draw(mask)
    m = min(w, h)
    draw.ellipse(((w-m)//2+4, (h-m)//2+4, (w+m)//2-4, (h+m)//2-4), fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(1.5))
    im.putalpha(mask)

im.save(sys.argv[2], 'PNG')
`;
      await rodarBinarioSeguro('python3', ['-c', pyScript, inP, outP], 15000);
      if (fs.existsSync(outP) && fs.statSync(outP).size > 500) {
        return fs.readFileSync(outP);
      }
    }
  } catch (e) {
    console.log('[RMBG AVISO]', e.message);
  } finally {
    try { if (fs.existsSync(inP)) fs.unlinkSync(inP); } catch {}
    try { if (fs.existsSync(outP)) fs.unlinkSync(outP); } catch {}
  }
  return null;
}

/**
 * Gera figurinha BRAT ANIMADA (revelando palavra por palavra em WebP animado!)
 */
async function gerarBratAnimadoWebp(texto, { packname, author }) {
  const words = String(texto || 'viperbot').trim().split(/\s+/).filter(Boolean).slice(0, 12);
  const stamp = `brata_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const dirFrames = path.join(TEMP_FIG, stamp);
  fs.mkdirSync(dirFrames, { recursive: true });
  const outWebp = path.join(TEMP_FIG, `${stamp}.webp`);

  try {
    const palBg = ['#8ace00', '#ffffff', '#f9a8d4', '#8ace00'];
    const frames = [];
    for (let i = 0; i < words.length; i++) {
      const subTxt = words.slice(0, i + 1).join(' ');
      const linhas = quebrarLinhasBrat(subTxt, 13, 5);
      const fsSz = linhas.length <= 2 ? 78 : (linhas.length <= 3 ? 62 : 48);
      const y0 = Math.round(256 - ((linhas.length - 1) * (fsSz + 8)) / 2 + fsSz * 0.32);
      const bg = palBg[i % palBg.length];
      const svg = `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" fill="${bg}" />${linhas.map((l, k) => `<text x="256" y="${y0 + k * (fsSz + 8)}" text-anchor="middle" fill="#000000" font-family="DejaVu Sans, sans-serif" font-size="${fsSz}" font-weight="bold">${escRich(l.toLowerCase())}</text>`).join('')}</svg>`;
      const png = svgToPng(svg);
      if (png) {
        const fPath = path.join(dirFrames, `f_${String(i).padStart(2, '0')}.png`);
        fs.writeFileSync(fPath, png);
        frames.push(fPath);
      }
    }
    if (!frames.length) return null;
    // Repete o frame final 2x para pausa de leitura
    const last = frames[frames.length - 1];
    fs.copyFileSync(last, path.join(dirFrames, `f_${String(frames.length).padStart(2, '0')}.png`));
    fs.copyFileSync(last, path.join(dirFrames, `f_${String(frames.length + 1).padStart(2, '0')}.png`));

    if (comandoExiste('ffmpeg')) {
      await rodarBinarioSeguro('ffmpeg', [
        '-nostdin', '-y', '-framerate', '2.5',
        '-i', path.join(dirFrames, 'f_%02d.png'),
        '-vcodec', 'libwebp', '-lossless', '0', '-q:v', '75', '-loop', '0',
        outWebp
      ], 18000);
      if (fs.existsSync(outWebp) && fs.statSync(outWebp).size > 500) {
        return injetarExifWebp(fs.readFileSync(outWebp), packname, author);
      }
    }
    return await criarStickerRapido(fs.readFileSync(last), { ext: 'png', animado: false, packname, author });
  } finally {
    try { fs.rmSync(dirFrames, { recursive: true, force: true }); } catch {}
    try { if (fs.existsSync(outWebp)) fs.unlinkSync(outWebp); } catch {}
  }
}

async function handleFigurinhasProV41(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_FIGURINHAS_PRO_V41_COMMANDS.includes(cmd)) return false;

  const unif = resolverJidUnificado(sender) || sender;
  const nomeUser = resolverNomeLimpo(sender, pushName);
  const textoArg = args.join(' ').trim();
  const { packname, author } = getAutoRenameUser(sender, pushName);

  // ==================== 1. AUTORENAME / DELRENAME / RENAME (EXIF REAL NO WEBP!) ====================
  if (cmd === 'autorename' || cmd === 'delrename') {
    const db = loadDB('sticker_autorename_v41', {});
    if (cmd === 'delrename') {
      delete db[unif];
      saveDB('sticker_autorename_v41', db);
      await sock.sendMessage(from, { text: decorarNatal('🗑️ Auto-Rename Removido', '✦ Suas figurinhas voltaram a usar o pacote padrão *ViperBot · ∞*!') }, { quoted: msg });
      return true;
    }
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal('🏷️ Auto-Rename de Figurinhas', `Atual: *${packname}* / *${author}*\n› Definir: *!autorename Nome do Pack / Seu Autor*\n› Remover: *!delrename*`) }, { quoted: msg });
      return true;
    }
    const [p, a] = textoArg.split(/[|/]/).map(x => x.trim());
    db[unif] = { packname: (p || 'ViperBot · ∞').slice(0, 36), author: (a || nomeUser).slice(0, 36) };
    saveDB('sticker_autorename_v41', db);
    await sock.sendMessage(from, { text: decorarNatal('✅ Auto-Rename Ativado!', `📦 *Pack:* *${db[unif].packname}*\n✍️ *Autor:* *${db[unif].author}*\n› Todas as suas novas figurinhas já sairão com esse nome!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rename') {
    const midia = await baixarMidiaFig(msg);
    if (!midia || midia.tipo !== 'sticker') {
      await sock.sendMessage(from, { text: decorarNatal('🏷️ Renomear Figurinha', 'Responda uma figurinha com:\n› *!rename Nome do Pack / Seu Nome*') }, { quoted: msg });
      return true;
    }
    const [p, a] = (textoArg || `${packname} / ${author}`).split(/[|/]/).map(x => x.trim());
    const novoWebp = injetarExifWebp(midia.buffer, p || packname, a || author);
    await sock.sendMessage(from, { sticker: novoWebp }, { quoted: msg });
    return true;
  }

  // ==================== 2. FIGURINHA COM ÁUDIO HD (!figaudio / !figurinhasom / !figurinhasom2) ====================
  if (cmd === 'figaudio' || cmd === 'figurinhasom' || cmd === 'figurinhasom2') {
    const midia = await baixarMidiaFig(msg);
    if (!midia || midia.tipo !== 'video') {
      await sock.sendMessage(from, {
        text: decorarNatal('🔊 Figurinha com Áudio HD', 'Envie ou responda um *vídeo curto (até 40s)* com *!figaudio* ou *!figurinhasom*!\n💡 _Se o seu WhatsApp não tocar o som embutido, use *!figurinhasom2* (envia a figurinha animada HD + áudio 128k juntos!)._')
      }, { quoted: msg });
      return true;
    }
    await sock.sendMessage(from, { react: { text: '🔊', key: msg.key } }).catch(() => {});
    try {
      const resSom = await enviarFigurinhaComSomReal(sock, from, msg, midia.buffer, {
        ext: midia.ext,
        maxDur: 40,
        packname,
        author,
        modoAlternativo: cmd === 'figurinhasom2'
      });
      if (!resSom?.comSom && resSom?.motivo) {
        await sock.sendMessage(from, { text: decorarNatal('🔊 Figurinha com Áudio', `ℹ️ ${resSom.motivo}`) }, { quoted: msg });
      }
    } catch (e) {
      await sock.sendMessage(from, { text: decorarNatal('🔊 Figurinha com Áudio', `✕ Não consegui gerar agora: ${e.message}`) }, { quoted: msg });
    }
    return true;
  }

  // ==================== 3. REDONDA (FOTO E VÍDEO!) & BALÃO ====================
  if (cmd === 'redonda') {
    const midia = await baixarMidiaFig(msg);
    if (!midia || (midia.tipo !== 'image' && midia.tipo !== 'video')) {
      await sock.sendMessage(from, { text: decorarNatal('⭕ Figurinha Redonda', 'Envie ou responda uma *foto ou vídeo* com *!redonda*!') }, { quoted: msg });
      return true;
    }
    if (midia.tipo === 'video' && comandoExiste('ffmpeg')) {
      const st = `rdv_${Date.now()}`;
      const inV = path.join(TEMP_FIG, `${st}.mp4`);
      const outW = path.join(TEMP_FIG, `${st}.webp`);
      fs.writeFileSync(inV, midia.buffer);
      try {
        await rodarBinarioSeguro('ffmpeg', [
          '-nostdin', '-y', '-t', '7', '-i', inV, '-an',
          '-vf', "fps=12,scale=360:360:force_original_aspect_ratio=increase,crop=360:360,format=rgba,geq=r='r(X,Y)':g='g(X,Y)':b='b(X,Y)':a='if(lte((X-180)*(X-180)+(Y-180)*(Y-180),176*176),255,0)'",
          '-vcodec', 'libwebp', '-lossless', '0', '-q:v', '52', '-loop', '0', outW
        ], 25000);
        if (fs.existsSync(outW) && fs.statSync(outW).size > 500) {
          await sock.sendMessage(from, { sticker: injetarExifWebp(fs.readFileSync(outW), packname, author) }, { quoted: msg });
          return true;
        }
      } catch {} finally {
        try { if (fs.existsSync(inV)) fs.unlinkSync(inV); } catch {}
        try { if (fs.existsSync(outW)) fs.unlinkSync(outW); } catch {}
      }
    }
    const b64 = `data:image/jpeg;base64,${midia.buffer.toString('base64')}`;
    const svg = `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><defs><clipPath id="rd41"><circle cx="256" cy="256" r="244" /></clipPath></defs><image href="${b64}" x="12" y="12" width="488" height="488" preserveAspectRatio="xMidYMid slice" clip-path="url(#rd41)" /><circle cx="256" cy="256" r="244" fill="none" stroke="#48f5c7" stroke-width="8" /></svg>`;
    const png = svgToPng(svg);
    if (png) {
      const webp = await criarStickerRapido(png, { ext: 'png', animado: false, packname, author });
      await sock.sendMessage(from, { sticker: webp }, { quoted: msg });
    }
    return true;
  }

  if (cmd === 'enquadrar' || cmd === 'enquadrarfig') {
    const midia = await baixarMidiaFig(msg);
    if (!midia || !['image', 'video', 'sticker'].includes(midia.tipo)) {
      await sock.sendMessage(from, {
        text: decorarNatal('🖼️ Enquadrar Automático', 'Envie ou *responda* uma foto, vídeo ou figurinha com *!enquadrar* (remove barras pretas/bordas e enquadra 1:1 perfeito!)\n› Use *!enquadrar fig* ou *!enquadrarfig* para já virar figurinha 512×512!')
      }, { quoted: msg });
      return true;
    }
    const querFig = cmd === 'enquadrarfig' || /\b(fig|sticker|s)\b/i.test(textoArg) || midia.tipo === 'video' || midia.tipo === 'sticker';
    if (querFig) {
      const webp = await criarStickerRapido(midia.buffer, {
        ext: midia.ext,
        animado: midia.animado || midia.tipo === 'video',
        maxDur: 40,
        packname,
        author
      });
      await sock.sendMessage(from, { sticker: webp }, { quoted: msg });
      return true;
    }
    const stamp = `enq_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const pIn = path.join(TEMP_FIG, `${stamp}.${midia.ext}`);
    const pOut = path.join(TEMP_FIG, `${stamp}_out.jpg`);
    fs.writeFileSync(pIn, midia.buffer);
    try {
      if (comandoExiste('python3')) {
        const pyEnq = `
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB')
w, h = im.size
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
out = im.resize((1024, 1024), Image.LANCZOS)
out.save(sys.argv[2], 'JPEG', quality=93)
`;
        await rodarBinarioSeguro('python3', ['-c', pyEnq, pIn, pOut], 10000);
      } else if (comandoExiste('ffmpeg')) {
        await rodarBinarioSeguro('ffmpeg', ['-nostdin', '-y', '-i', pIn, '-vf', 'scale=1024:1024:flags=lanczos,setsar=1', pOut], 10000);
      }
      if (fs.existsSync(pOut) && fs.statSync(pOut).size > 500) {
        await sock.sendMessage(from, {
          image: fs.readFileSync(pOut),
          caption: decorarNatal('🖼️ Foto Enquadrada (1:1 HD)', '✨ Barras removidas e imagem enquadrada perfeitamente!\n› Quer em figurinha? Responda com *!enquadrarfig* ou *!s*!')
        }, { quoted: msg });
      } else {
        throw new Error('Falha ao enquadrar imagem');
      }
    } finally {
      try { if (fs.existsSync(pIn)) fs.unlinkSync(pIn); } catch {}
      try { if (fs.existsSync(pOut)) fs.unlinkSync(pOut); } catch {}
    }
    return true;
  }

  if (cmd === 'figbalao') {
    const midia = await baixarMidiaFig(msg);
    if (!midia || midia.tipo !== 'image') {
      await sock.sendMessage(from, { text: decorarNatal('💬 Figurinha em Balão', 'Envie ou responda uma *imagem* com *!figbalao*!') }, { quoted: msg });
      return true;
    }
    const b64 = `data:image/jpeg;base64,${midia.buffer.toString('base64')}`;
    const svg = `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><defs><clipPath id="bl41"><path d="M 56 32 L 456 32 Q 488 32 488 64 L 488 368 Q 488 400 456 400 L 184 400 L 82 482 L 106 400 L 56 400 Q 24 400 24 368 L 24 64 Q 24 32 56 32 Z" /></clipPath></defs><image href="${b64}" x="0" y="0" width="512" height="512" preserveAspectRatio="xMidYMid slice" clip-path="url(#bl41)" /><path d="M 56 32 L 456 32 Q 488 32 488 64 L 488 368 Q 488 400 456 400 L 184 400 L 82 482 L 106 400 L 56 400 Q 24 400 24 368 L 24 64 Q 24 32 56 32 Z" fill="none" stroke="#ffffff" stroke-width="10" stroke-linejoin="round" /></svg>`;
    const png = svgToPng(svg);
    if (png) {
      const webp = await criarStickerRapido(png, { ext: 'png', animado: false, packname, author });
      await sock.sendMessage(from, { sticker: webp }, { quoted: msg });
    }
    return true;
  }

  // ==================== 4. REMOVER FUNDO REAL (!sfundo & !removerfundo) ====================
  if (cmd === 'sfundo' || cmd === 'removerfundo') {
    const midia = await baixarMidiaFig(msg);
    if (!midia || midia.tipo !== 'image') {
      await sock.sendMessage(from, { text: decorarNatal(`🪄 !${cmd}`, `Envie ou responda uma imagem com *!${cmd}*!`) }, { quoted: msg });
      return true;
    }
    const pngNoBg = await removerFundoInteligente(midia.buffer, midia.ext);
    if (!pngNoBg) {
      await sock.sendMessage(from, { text: decorarNatal('Remover Fundo', '✕ Não consegui processar a imagem agora.') }, { quoted: msg });
      return true;
    }
    if (cmd === 'removerfundo') {
      await sock.sendMessage(from, { image: pngNoBg, caption: decorarNatal('🪄 Fundo Removido!', '✦ Imagem transparente pronta! (Use *!sfundo* para receber direto em figurinha)') }, { quoted: msg });
    } else {
      const webp = await criarStickerRapido(pngNoBg, { ext: 'png', animado: false, packname, author });
      await sock.sendMessage(from, { sticker: webp }, { quoted: msg });
    }
    return true;
  }

  // ==================== 5. TOGIF (FIGURINHA ANIMADA -> GIF MP4!) ====================
  if (cmd === 'togif') {
    const midia = await baixarMidiaFig(msg);
    if (!midia || midia.tipo !== 'sticker') {
      await sock.sendMessage(from, { text: decorarNatal('🎞️ Figurinha ➔ GIF', 'Responda uma figurinha animada com *!togif*!') }, { quoted: msg });
      return true;
    }
    try {
      const mp4 = await converterMidiaRapido(midia.buffer, 'tomp4', 'webp');
      await sock.sendMessage(from, { video: mp4, gifPlayback: true, caption: decorarNatal('🎞️ Convertido para GIF!', '✦ Pronto!') }, { quoted: msg });
    } catch (e) {
      await sock.sendMessage(from, { text: decorarNatal('ToGIF', `✕ ${e.message}`) }, { quoted: msg });
    }
    return true;
  }

  // ==================== 6. ATTP ANIMADO REAL & BRAT AUTÊNTICO (ESTILO CHARLI XCX TOP-LEFT!) ====================
  if (['attp', 'attp2', 'brat', 'brat2', 'bratanimado', 'bratbranco', 'bratrosa', 'bratvinho'].includes(cmd)) {
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal(`✨ !${cmd}`, `Escreva o texto!\n› Ex: *!${cmd} tudo bem?*`) }, { quoted: msg });
      return true;
    }

    // 6A. ATTP / ATTP2 -> Figurinha WebP ANIMADA com texto mudando de cor (Arco-íris / Neon)!
    if (cmd === 'attp' || cmd === 'attp2') {
      const linhas = quebrarLinhasBrat(textoArg, 12, 5);
      const fsSz = linhas.length <= 2 ? 78 : (linhas.length <= 3 ? 62 : 48);
      const y0 = Math.round(256 - ((linhas.length - 1) * (fsSz + 10)) / 2 + fsSz * 0.34);
      const cores = cmd === 'attp'
        ? ['#ff2e93', '#facc15', '#48f5c7', '#38bdf8', '#c084fc', '#fb923c']
        : ['#48f5c7', '#38bdf8', '#ffffff', '#c084fc', '#f472b6'];
      const stA = `attp_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
      const dA = path.join(TEMP_FIG, stA);
      fs.mkdirSync(dA, { recursive: true });
      const outW = path.join(TEMP_FIG, `${stA}.webp`);
      try {
        for (let i = 0; i < cores.length; i++) {
          const svg = `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${linhas.map((l, k) => `<text x="256" y="${y0 + k * (fsSz + 10)}" text-anchor="middle" fill="${cores[i]}" stroke="#060913" stroke-width="15" stroke-linejoin="round" paint-order="stroke" font-family="${FONT_CLEAN}" font-size="${fsSz}" font-weight="bold">${escRich(l.toUpperCase())}</text>`).join('')}</svg>`;
          const p = svgToPng(svg);
          if (p) fs.writeFileSync(path.join(dA, `f_${String(i).padStart(2, '0')}.png`), p);
        }
        if (comandoExiste('ffmpeg')) {
          await rodarBinarioSeguro('ffmpeg', [
            '-nostdin', '-y', '-framerate', '5', '-i', path.join(dA, 'f_%02d.png'),
            '-vcodec', 'libwebp', '-lossless', '0', '-q:v', '78', '-loop', '0', outW
          ], 15000);
          if (fs.existsSync(outW) && fs.statSync(outW).size > 500) {
            await sock.sendMessage(from, { sticker: injetarExifWebp(fs.readFileSync(outW), packname, author) }, { quoted: msg });
            return true;
          }
        }
      } finally {
        try { fs.rmSync(dA, { recursive: true, force: true }); } catch {}
        try { if (fs.existsSync(outW)) fs.unlinkSync(outW); } catch {}
      }
    }

    // 6B. BRAT ANIMADO (Revela palavra por palavra no estilo autêntico top-left!)
    if (cmd === 'bratanimado') {
      const words = String(textoArg).trim().split(/\s+/).filter(Boolean).slice(0, 12);
      const stamp = `brata_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
      const dirF = path.join(TEMP_FIG, stamp);
      fs.mkdirSync(dirF, { recursive: true });
      const outW = path.join(TEMP_FIG, `${stamp}.webp`);
      try {
        for (let i = 0; i < words.length; i++) {
          const sub = words.slice(0, i + 1).join(' ');
          const linhas = quebrarLinhasBrat(sub, 10, 5);
          const fsSz = linhas.length <= 2 ? 96 : (linhas.length <= 3 ? 78 : 60);
          const svg = `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" fill="#8ace00" />${linhas.map((l, k) => `<text x="32" y="${108 + k * (fsSz + 10)}" text-anchor="start" fill="#090b02" font-family="DejaVu Sans, Arial, sans-serif" font-size="${fsSz}" font-weight="normal">${escRich(l.toLowerCase())}</text>`).join('')}</svg>`;
          const p = svgToPng(svg);
          if (p) fs.writeFileSync(path.join(dirF, `f_${String(i).padStart(2, '0')}.png`), p);
        }
        const last = path.join(dirF, `f_${String(words.length - 1).padStart(2, '0')}.png`);
        if (fs.existsSync(last)) {
          fs.copyFileSync(last, path.join(dirF, `f_${String(words.length).padStart(2, '0')}.png`));
          fs.copyFileSync(last, path.join(dirF, `f_${String(words.length + 1).padStart(2, '0')}.png`));
          await rodarBinarioSeguro('ffmpeg', [
            '-nostdin', '-y', '-framerate', '2.6', '-i', path.join(dirF, 'f_%02d.png'),
            '-vf', 'gblur=sigma=0.8',
            '-vcodec', 'libwebp', '-lossless', '0', '-q:v', '78', '-loop', '0', outW
          ], 16000);
          if (fs.existsSync(outW) && fs.statSync(outW).size > 500) {
            await sock.sendMessage(from, { sticker: injetarExifWebp(fs.readFileSync(outW), packname, author) }, { quoted: msg });
            return true;
          }
        }
      } finally {
        try { fs.rmSync(dirF, { recursive: true, force: true }); } catch {}
        try { if (fs.existsSync(outW)) fs.unlinkSync(outW); } catch {}
      }
    }

    // 6C. BRAT ESTÁTICO AUTÊNTICO (Top-left aligned, fonte regular fina, toque suave característico!)
    const estilosBrat = {
      brat:       { bg: '#8ace00', fg: '#0a0d02' },
      brat2:      { bg: '#0b0e14', fg: '#8ace00' },
      bratbranco: { bg: '#ffffff', fg: '#0a0a0a' },
      bratrosa:   { bg: '#f9a8d4', fg: '#2b061a' },
      bratvinho:  { bg: '#5b1332', fg: '#fde2ee' }
    };
    const est = estilosBrat[cmd] || estilosBrat.brat;
    const txtLimpoB = String(textoArg || '').trim();
    const maxCh = txtLimpoB.length <= 10 ? 8 : (txtLimpoB.length <= 24 ? 10 : 13);
    const linhas = quebrarLinhasBrat(txtLimpoB, maxCh, 6);
    const maiorLinha = Math.max(...linhas.map(l => [...l].length), 4);
    const fsSz = linhas.length <= 2
      ? Math.min(112, Math.max(66, Math.floor(540 / (maiorLinha * 0.54))))
      : (linhas.length === 3 ? 82 : (linhas.length === 4 ? 64 : 52));
    const lineH = Math.round(fsSz * 1.14);
    const y0 = Math.round(16 + fsSz * 0.90);
    const svg = `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" fill="${est.bg}" /><g transform="scale(0.84, 1.02)">${linhas.map((l, i) => `<text x="20" y="${y0 + i * lineH}" text-anchor="start" fill="${est.fg}" font-family="Liberation Sans, Arial, Helvetica, DejaVu Sans, sans-serif" font-size="${fsSz}" font-weight="400" letter-spacing="-1">${escRich(l)}</text>`).join('')}</g></svg>`;
    const png = svgToPng(svg, { natal: false });
    if (png) {
      // Aplica leve suavização autêntica do estilo Brat (sigma=0.9) via FFmpeg se disponível
      let finalBuf = png;
      if (comandoExiste('ffmpeg')) {
        const stB = `brs_${Date.now()}`;
        const pIn = path.join(TEMP_FIG, `${stB}.png`), pOut = path.join(TEMP_FIG, `${stB}.webp`);
        fs.writeFileSync(pIn, png);
        try {
          await rodarBinarioSeguro('ffmpeg', ['-nostdin', '-y', '-threads', '0', '-i', pIn, '-vf', 'gblur=sigma=0.72', '-vcodec', 'libwebp', '-compression_level', '0', '-q:v', '84', pOut], 8000);
          if (fs.existsSync(pOut) && fs.statSync(pOut).size > 400) {
            await sock.sendMessage(from, { sticker: injetarExifWebp(fs.readFileSync(pOut), packname, author) }, { quoted: msg });
            return true;
          }
        } catch {} finally {
          try { if (fs.existsSync(pIn)) fs.unlinkSync(pIn); } catch {}
          try { if (fs.existsSync(pOut)) fs.unlinkSync(pOut); } catch {}
        }
      }
      const webp = await criarStickerRapido(finalBuf, { ext: 'png', animado: false, packname, author });
      await sock.sendMessage(from, { sticker: webp }, { quoted: msg });
    }
    return true;
  }

  // ==================== 7. EMOJIMIX REAL (GOOGLE EMOJI KITCHEN) & EMOJI HD (TWEMOJI) ====================
  if (cmd === 'emojimix') {
    const emojis = [...textoArg.replace(/\+/g, ' ')].filter(c => c.codePointAt(0) > 0x2600 && c.codePointAt(0) !== 0xFE0F);
    if (emojis.length < 2) {
      await sock.sendMessage(from, { text: decorarNatal('🎭 EmojiMix Real', 'Envie 2 emojis juntos!\n› Ex: *!emojimix 🙂+😛* ou *!emojimix 😎+🔥*') }, { quoted: msg });
      return true;
    }
    try {
      const urlMix = `https://emojik.vercel.app/s/${encodeURIComponent(emojis[0])}_${encodeURIComponent(emojis[1])}?size=512`;
      const r = await axios.get(urlMix, { responseType: 'arraybuffer', timeout: 8000 });
      const buf = Buffer.from(r.data);
      if (buf.length > 2000) {
        const webp = await criarStickerRapido(buf, { ext: 'png', animado: false, packname: 'EmojiMix · ViperBot', author });
        await sock.sendMessage(from, { sticker: webp }, { quoted: msg });
        return true;
      }
    } catch {}
    // Fallback Twemoji composto
    await prepararEmojisTexto(emojis[0], emojis[1]);
    const e1 = renderLinhaColoridaSvg({ texto: emojis[0], x: 168, y: 310, fontSize: 190, fill: '#fff', anchor: 'middle' });
    const e2 = renderLinhaColoridaSvg({ texto: emojis[1], x: 344, y: 310, fontSize: 190, fill: '#fff', anchor: 'middle' });
    const png = svgToPng(`<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${e1.svg}${e2.svg}</svg>`);
    if (png) {
      const webp = await criarStickerRapido(png, { ext: 'png', animado: false, packname: 'EmojiMix · ViperBot', author });
      await sock.sendMessage(from, { sticker: webp }, { quoted: msg });
    }
    return true;
  }

  if (cmd === 'emoji') {
    const em = [...textoArg].find(c => c.codePointAt(0) > 0x2600 && c.codePointAt(0) !== 0xFE0F);
    if (!em) { await sock.sendMessage(from, { text: decorarNatal('😛 Figurinha de Emoji', 'Envie um emoji! Ex: *!emoji 😛*') }, { quoted: msg }); return true; }
    const cp = em.codePointAt(0).toString(16);
    try {
      const r = await axios.get(`https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/${cp}.png`, { responseType: 'arraybuffer', timeout: 7000 });
      const webp = await criarStickerRapido(Buffer.from(r.data), { ext: 'png', animado: false, packname: 'Emoji HD', author });
      await sock.sendMessage(from, { sticker: webp }, { quoted: msg });
      return true;
    } catch {}
    await prepararEmojisTexto(em);
    const ren = renderLinhaColoridaSvg({ texto: em, x: 256, y: 350, fontSize: 320, fill: '#fff', anchor: 'middle' });
    const png = svgToPng(`<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">${ren.svg}</svg>`);
    if (png) await sock.sendMessage(from, { sticker: await criarStickerRapido(png, { ext: 'png', animado: false, packname: 'Emoji HD', author }) }, { quoted: msg });
    return true;
  }

  // ==================== 8. PACKS TEMÁTICOS (!figgatos 5, !figanime 5, !figroblox 5, !stickerly <tema>...) ====================
  if (FIG_CATEGORIAS[cmd] || cmd === 'stickerly') {
    const termo = cmd === 'stickerly' ? (textoArg || 'meme fofo') : FIG_CATEGORIAS[cmd];
    const qtdRaw = cmd === 'stickerly' ? 4 : (parseInt(args[0], 10) || 3);
    const qtd = Math.max(1, Math.min(6, qtdRaw));
    await sock.sendMessage(from, { react: { text: '🎭', key: msg.key } }).catch(() => {});
    const packs = await buscarPackFigurinhas(termo, qtd, { packname, author });
    if (!packs.length) {
      await sock.sendMessage(from, { text: decorarNatal('🎭 Figurinhas', `✕ Não encontrei figurinhas para *"${termo}"* agora. Tente outro tema!`) }, { quoted: msg });
      return true;
    }
    for (const w of packs) {
      await sock.sendMessage(from, { sticker: w }, { quoted: msg });
    }
    return true;
  }

  return false;
}

module.exports = {
  handleFigurinhasProV41,
  getAutoRenameUser,
  ALL_FIGURINHAS_PRO_V41_COMMANDS
};
