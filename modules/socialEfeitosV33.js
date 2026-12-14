const axios = require('axios');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');
const { verificarAdmin } = require('./personalizar');
const { resolverJidUnificado, resolverNomeLimpo } = require('../utils/jidResolver');
const { chamarLLMReal, gerarImagemIA } = require('../utils/kwamiAI');
const { gerarCardScannerNeonV33 } = require('../utils/cardsV33');
const { buscarPerfilRobloxCompleto, gerarCardRobloxStalkV34 } = require('../utils/robloxStalkV34');
const { gerarCardShippoV32 } = require('../utils/cardsV32');
const { gerarCardPet, svgToPng, escRich } = require('../utils/graphics');
const { enviarFigurinhaComSomReal } = require('../utils/soundSticker');
const {
  criarStickerRapido,
  aplicarEfeitoAudio,
  aplicarEfeitoImagem,
  editarVideoRapido,
  baixarMidiaRapido,
  buscarPackFigurinhas
} = require('../utils/mediaEngine');

const ALL_SOCIAL_EFEITOS_V33_COMMANDS = [
  // Figurinhas, BratGIFs, Packs & Efeitos Visuais
  'sa', 'sf', 'rf', 'ly', 'attp', 'bratgif', 'bratgifverde', 'bratgifblack', 'bratgifred', 'bratgifamarelo', 'bratgifciano',
  'petpet', 'gun', 'emojimix', 'pesquisafig',
  'abrirpack', 'comprarpack', 'registrarpack', 'analisarpack', 'denunciarpack', 'apagarpack',
  'glitchgif', 'rotacao3d', 'textopulsar', 'ondasanim', 'fogogif', 'vhs', 'derreter', 'arquivos',
  'nao_olhe', 'não_olhe', 'falha', 'entidade', 'apagar', 'comunista', 'conquista', 'impostor', 'cerebro',
  // Modificador de Voz & Vídeo + Downloads Extras
  'esquilo', 'monstro', 'gigante', 'demonio', '8d', 'eco', 'estourado', 'rapido', 'lento', 'reverso', 'tip',
  'videorapido', 'videolento', 'videocontrario', 'igmp3', 'pin', 'baixar', 'webzip', 'robloxstalk', 'robloxperfil',
  // Atalhos de IA & GPT Configurável
  'diniz', 'gpt', 'gptprompt', 'gpt55', 'gpt54', 'gpt51', 'gpt5', 'gpt4o', 'grok41', 'gemini3pro', 'gemini31pro', 'gemini31flashlite',
  'corretor', 'historia', 'transcrever', 'animagine', 'flux2', 'realismo',
  // Pet Virtual Parity (Aliases + Novos)
  'pet', 'regpet', 'delpet', 'verpet', 'historicopet', 'oponentes', 'fotopet', 'nomepet', 'sexopet',
  'alimentarpet', 'banharpet', 'brincarpet', 'passearpet', 'dormir', 'banheiropet', 'remediopet',
  'convitetutor', 'doarpet', 'minigamepet', 'jogarpet', 'loteriapet', 'divorciarpet', 'academiapet', 'visitar', 'mutarpet', 'fossilpet',
  // Scanners Neon Cyberpunk (Print 210904.jpg!) & Brincadeiras Clássicas
  'bonito', 'gay', 'feio', 'gostoso', 'gostosa', 'corno', 'bebado', 'vesgo', 'chance', 'quem', 'pergunta', 'sn', 'vab', 'top5', 'morte', 'ttt', 'rank',
  'cobrinha', 'chess', 'mindfuck', 'forca', 'adivinhar', 'memoria', 'duelo', 'desafio', 'verdadeoudesafio', 'perguntados',
  // Interações & Relacionamento Completo
  'socar', 'facada', 'chutar', 'atirar', 'executar', 'matar', 'sentar', 'acariciar', 'lamber', 'comer',
  'xavecar', 'ignorar', 'darmole', 'nossoamor', 'rankcasal', 'rankcasalglobal', 'rankcasaisglobal',
  'flores', 'doces', 'cartinha', 'presente', 'metadinha', 'relacao', 'compat', 'filhote', 'curtir', 'configtinder'
];

function desembrulhar(raw) {
  let m = raw;
  if (!m) return null;
  if (m.ephemeralMessage?.message) m = m.ephemeralMessage.message;
  if (m.viewOnceMessage?.message) m = m.viewOnceMessage.message;
  if (m.viewOnceMessageV2?.message) m = m.viewOnceMessageV2.message;
  return m;
}

async function baixarMidiaMsg(msg) {
  const m = desembrulhar(msg.message);
  const q = desembrulhar(m?.extendedTextMessage?.contextInfo?.quotedMessage);
  for (const f of [m, q].filter(Boolean)) {
    for (const [k, tipo, ext] of [['imageMessage','image','jpg'], ['videoMessage','video','mp4'], ['audioMessage','audio','ogg'], ['stickerMessage','sticker','webp']]) {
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

async function handleSocialEfeitosV33(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_SOCIAL_EFEITOS_V33_COMMANDS.includes(cmd)) return false;

  const unif = resolverJidUnificado(sender);
  const nome = resolverNomeLimpo(sender, pushName);
  const textoArg = args.join(' ').trim();
  const m = desembrulhar(msg.message);
  const qInfo = m?.extendedTextMessage?.contextInfo;
  const mentioned = qInfo?.mentionedJid?.[0] || qInfo?.participant || null;
  const alvoJid = mentioned || sender;
  const alvoNome = resolverNomeLimpo(alvoJid, alvoJid === sender ? pushName : 'Membro');

  // ==================== 1. SCANNERS NEON CYBERPUNK (Fiel ao print 210904.jpg!) ====================
  const SCANNERS = {
    bonito:  'NÍVEL DE BONITO',
    gay:     'NÍVEL DE GAY',
    feio:    'NÍVEL DE FEIO',
    gostoso: 'NÍVEL DE GOSTOSO',
    gostosa: 'NÍVEL DE GOSTOSA',
    corno:   'NÍVEL DE CORNO',
    bebado:  'NÍVEL DE BÊBADO',
    vesgo:   'NÍVEL DE VESGO',
    chance:  textoArg ? `CHANCE: ${textoArg.slice(0, 18)}` : 'NÍVEL DE CHANCE'
  };
  if (SCANNERS[cmd]) {
    const pct = Math.floor(Math.random() * 101);
    let avUrl = null;
    try { avUrl = await sock.profilePictureUrl(alvoJid, 'image'); } catch {}
    const card = await gerarCardScannerNeonV33({ titulo: SCANNERS[cmd], pct, avatarUrl: avUrl, nomeAlvo: alvoNome });
    const cap = decorarNatal(SCANNERS[cmd], `👤 *Alvo:* *${alvoNome}*\n📊 *Resultado:* *${pct}%*`);
    await sock.sendMessage(from, card ? { image: card, caption: cap, mentions: mentioned ? [mentioned] : undefined } : { text: cap }, { quoted: msg });
    return true;
  }

  // ==================== 2. FIGURINHAS (!sa, !sf, !rf, !attp, !bratgif*, !gun, !petpet, !emojimix, !pesquisafig, !ly, Packs) ====================
  if (cmd === 'sa') {
    const midia = await baixarMidiaMsg(msg);
    if (!midia || midia.tipo !== 'video') {
      await sock.sendMessage(from, { text: decorarNatal('🔊 Figurinha com Áudio', 'Envie ou responda um vídeo curto com *!sa* para criar a figurinha animada com áudio HD!') }, { quoted: msg });
      return true;
    }
    await enviarFigurinhaComSomReal(sock, from, msg, midia.buffer, { ext: midia.ext, maxDur: 25, packname: 'ViperBot · Som HD', author: nome });
    return true;
  }

  if (cmd === 'pesquisafig') {
    if (!textoArg) { await sock.sendMessage(from, { text: decorarNatal('🔍 Pesquisar Figurinhas', 'Ex: *!pesquisafig gato fofo*') }, { quoted: msg }); return true; }
    const packs = await buscarPackFigurinhas(textoArg, 4, { packname: `ViperBot · ${textoArg.slice(0, 14)}`, author: nome });
    if (!packs.length) { await sock.sendMessage(from, { text: decorarNatal('Figurinhas', `Nenhuma figurinha encontrada para *"${textoArg}"*.`) }, { quoted: msg }); return true; }
    for (const w of packs) { await sock.sendMessage(from, { sticker: w }, { quoted: msg }); }
    return true;
  }

  if (cmd === 'attp' || cmd.startsWith('bratgif')) {
    if (!textoArg) { await sock.sendMessage(from, { text: decorarNatal(`✨ !${cmd}`, `Digite o texto! Ex: *!${cmd} viperbot*`) }, { quoted: msg }); return true; }
    const cores = {
      bratgif: ['#ffffff', '#000000'], bratgifverde: ['#8ace00', '#000000'], bratgifblack: ['#09090b', '#ffffff'],
      bratgifred: ['#dc2626', '#ffffff'], bratgifamarelo: ['#facc15', '#000000'], bratgifciano: ['#22d3ee', '#000000'],
      attp: ['#140318', '#f472b6']
    };
    const [bg, fg] = cores[cmd] || cores.bratgifverde;
    const words = textoArg.trim().split(/\s+/);
    const linhas = [];
    let cur = '';
    for (const w of words) {
      const c = cur ? `${cur} ${w}` : w;
      if (c.length <= 13) cur = c; else { if (cur) linhas.push(cur); cur = w.slice(0, 13); }
      if (linhas.length >= 5) break;
    }
    if (cur && linhas.length < 5) linhas.push(cur);
    const fsSz = linhas.length <= 2 ? 76 : (linhas.length <= 3 ? 60 : 48);
    const y0 = Math.round(256 - ((linhas.length - 1) * (fsSz + 8)) / 2 + fsSz * 0.32);
    const svg = `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" fill="${bg}" />${linhas.map((l, i) => `<text x="256" y="${y0 + i * (fsSz + 8)}" text-anchor="middle" fill="${fg}" font-family="DejaVu Sans, sans-serif" font-size="${fsSz}" font-weight="bold">${escRich(cmd === 'attp' ? l.toUpperCase() : l.toLowerCase())}</text>`).join('')}</svg>`;
    const png = svgToPng(svg);
    if (png) {
      const webp = await criarStickerRapido(png, { ext: 'png', animado: false, packname: `ViperBot · ${cmd}`, author: nome });
      await sock.sendMessage(from, { sticker: webp }, { quoted: msg });
    }
    return true;
  }

  if (cmd === 'sf' || cmd === 'rf' || cmd === 'gun' || cmd === 'petpet') {
    const midia = await baixarMidiaMsg(msg);
    if (!midia || midia.tipo !== 'image') {
      await sock.sendMessage(from, { text: decorarNatal(`🎨 !${cmd}`, `Envie ou responda uma imagem com *!${cmd}*!`) }, { quoted: msg });
      return true;
    }
    const b64 = `data:image/jpeg;base64,${midia.buffer.toString('base64')}`;
    const extraOverlay = cmd === 'gun'
      ? `<text x="415" y="455" text-anchor="middle" font-size="140">🔫</text>`
      : (cmd === 'petpet' ? `<text x="256" y="130" text-anchor="middle" font-size="120">🖐️</text>` : '');
    const svg = `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><defs><clipPath id="sfC"><circle cx="256" cy="256" r="240" /></clipPath></defs><image href="${b64}" x="16" y="16" width="480" height="480" preserveAspectRatio="xMidYMid slice" ${cmd === 'sf' || cmd === 'rf' ? 'clip-path="url(#sfC)"' : ''} />${extraOverlay}</svg>`;
    const png = svgToPng(svg);
    if (png) {
      if (cmd === 'rf') await sock.sendMessage(from, { image: png, caption: decorarNatal('🪄 Recorte Limpo!', '✦ Imagem recortada pronta!') }, { quoted: msg });
      else {
        const webp = await criarStickerRapido(png, { ext: 'png', animado: false, packname: `ViperBot · ${cmd}`, author: nome });
        await sock.sendMessage(from, { sticker: webp }, { quoted: msg });
      }
    }
    return true;
  }

  if (cmd === 'emojimix') {
    const emojis = [...textoArg.replace(/\+/g, ' ')].filter(c => c.codePointAt(0) > 0x2600);
    if (emojis.length < 2) { await sock.sendMessage(from, { text: decorarNatal('🎭 EmojiMix', 'Envie 2 emojis! Ex: *!emojimix 😎+🔥*') }, { quoted: msg }); return true; }
    const svg = `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" rx="64" fill="#18181b" /><text x="170" y="300" text-anchor="middle" font-size="180">${escRich(emojis[0])}</text><text x="342" y="320" text-anchor="middle" font-size="180">${escRich(emojis[1])}</text></svg>`;
    const png = svgToPng(svg);
    if (png) { const webp = await criarStickerRapido(png, { ext: 'png', animado: false, packname: 'EmojiMix', author: nome }); await sock.sendMessage(from, { sticker: webp }, { quoted: msg }); }
    return true;
  }

  if (cmd === 'ly') {
    const q = textoArg || 'luka couffaine';
    await sock.sendMessage(from, { text: decorarNatal('🔎 Pesquisa Rápida', `Use *!letramusica ${q}* para letras ou *!play ${q}* para ouvir a música completa!`) }, { quoted: msg });
    return true;
  }

  // ==================== 3. MODIFICADOR DE VOZ & VÍDEO + EFEITOS VISUAIS ====================
  const MAP_VOZ = {
    esquilo: 'esquilo', monstro: 'grave', gigante: 'gigante', demonio: 'demonio',
    '8d': '8d', eco: 'eco', estourado: 'estourado', rapido: 'rapido', lento: 'lento', reverso: 'reverso', tip: 'bebado'
  };
  if (MAP_VOZ[cmd]) {
    const midia = await baixarMidiaMsg(msg);
    if (!midia || (midia.tipo !== 'audio' && midia.tipo !== 'video')) {
      await sock.sendMessage(from, { text: decorarNatal(`🎤 Modificador de Voz · !${cmd}`, `Responda um áudio com *!${cmd}*!`) }, { quoted: msg });
      return true;
    }
    try {
      const res = await aplicarEfeitoAudio(midia.buffer, MAP_VOZ[cmd], midia.ext);
      await sock.sendMessage(from, { audio: res.buffer, mimetype: res.mimetype, ptt: false }, { quoted: msg });
    } catch (e) {
      await sock.sendMessage(from, { text: decorarNatal('Modificador de Voz', `✕ ${e.message}`) }, { quoted: msg });
    }
    return true;
  }

  if (['videorapido', 'videolento', 'videocontrario'].includes(cmd)) {
    const midia = await baixarMidiaMsg(msg);
    if (!midia || midia.tipo !== 'video') { await sock.sendMessage(from, { text: decorarNatal(`🎬 !${cmd}`, `Responda um vídeo com *!${cmd}*!`) }, { quoted: msg }); return true; }
    const ac = cmd === 'videorapido' ? 'rapido' : (cmd === 'videolento' ? 'lento' : 'reverso');
    try {
      const buf = await editarVideoRapido(midia.buffer, ac, { ext: midia.ext });
      await sock.sendMessage(from, { video: buf, caption: decorarNatal(`🎬 Vídeo (${cmd})`, '✦ Pronto!') }, { quoted: msg });
    } catch (e) { await sock.sendMessage(from, { text: decorarNatal('Vídeo', `✕ ${e.message}`) }, { quoted: msg }); }
    return true;
  }

  const MAP_IMG_EF = {
    glitchgif: 'glitch', rotacao3d: 'neon', textopulsar: 'neon', ondasanim: 'azul', fogogif: 'quente',
    vhs: 'vintage', derreter: 'roxo', arquivos: 'cinza', nao_olhe: 'negativo', 'não_olhe': 'negativo',
    falha: 'glitch', entidade: 'negativo', apagar: 'blur', comunista: 'vermelho', conquista: 'dourado', impostor: 'vermelho', cerebro: 'neon'
  };
  if (MAP_IMG_EF[cmd]) {
    const midia = await baixarMidiaMsg(msg);
    if (!midia || midia.tipo !== 'image') {
      await sock.sendMessage(from, { text: decorarNatal(`🎨 Efeito Visual · !${cmd}`, `Envie ou responda uma imagem com *!${cmd}*!`) }, { quoted: msg });
      return true;
    }
    try {
      const out = await aplicarEfeitoImagem(midia.buffer, MAP_IMG_EF[cmd], midia.ext);
      await sock.sendMessage(from, { image: out, caption: decorarNatal(`🎨 Efeito ${cmd.toUpperCase()}`, '✦ Aplicado com sucesso!') }, { quoted: msg });
    } catch (e) { await sock.sendMessage(from, { text: decorarNatal('Efeito Visual', `✕ ${e.message}`) }, { quoted: msg }); }
    return true;
  }

  // ==================== 4. DOWNLOADS EXTRAS (!igmp3, !pin, !baixar, !webzip, !robloxstalk) ====================
  if (['igmp3', 'pin', 'baixar'].includes(cmd)) {
    if (!textoArg) { await sock.sendMessage(from, { text: decorarNatal(`📥 !${cmd}`, `Cole o link ou termo! Ex: *!${cmd} <link>*`) }, { quoted: msg }); return true; }
    try {
      const dl = await baixarMidiaRapido(textoArg, cmd === 'igmp3' ? 'mp3' : 'mp4');
      if (cmd === 'igmp3') await sock.sendMessage(from, { audio: dl.buffer, mimetype: dl.mimetype || 'audio/mpeg', ptt: false }, { quoted: msg });
      else await sock.sendMessage(from, { video: dl.buffer, caption: decorarNatal('📥 Download Pronto!', `✦ *${dl.titulo || 'Mídia'}*`) }, { quoted: msg });
    } catch (e) { await sock.sendMessage(from, { text: decorarNatal('Não foi possível baixar', `✕ ${e.message}`) }, { quoted: msg }); }
    return true;
  }

  if (cmd === 'robloxstalk' || cmd === 'robloxperfil') {
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal('🎮 Roblox Stalker Pro', 'Digite o @ do jogador no Roblox!\n› Ex: *!robloxstalk caioseedorf29*') }, { quoted: msg });
      return true;
    }
    try {
      const dados = await buscarPerfilRobloxCompleto(textoArg.split(/\s+/)[0]);
      const card = await gerarCardRobloxStalkV34(dados);
      const badgesResumo = dados.topBadges.length
        ? dados.topBadges.slice(0, 4).map(b => `• ${b.nome}`).join('\n')
        : '• Nenhuma badge pública';
      const mapasResumo = dados.topMapas.length
        ? dados.topMapas.map(m => `• ${m.nome} (${m.visitas.toLocaleString('pt-BR')} visitas)`).join('\n')
        : '• Nenhum mapa público';

      const cap = decorarNatal(
        `🎮 Roblox · ${dados.displayName}`,
        `👤 *Usuário:* \`@${dados.username}\`${dados.verificado ? ' ✓' : ''}  │  🆔 *ID:* \`${dados.id}\`\n` +
        `🟢 *Status:* ${dados.statusOnline}  │  📅 *Criada em:* ${dados.criadaEm} _(${dados.tempoConta})_\n` +
        `👥 *Amigos:* ${dados.amigos}  │  ⭐ *Seguidores:* ${dados.seguidores}  │  ➡️ *Seguindo:* ${dados.seguindo}\n` +
        `🛡️ *Grupos:* ${dados.gruposCount}  │  🏅 *Badges:* ${dados.badgesCount}  │  🗺️ *Mapas:* ${dados.mapasCount}\n` +
        (dados.bio ? `📝 *Bio:* _${dados.bio}_\n` : '') +
        `\n🏅 *Badges Recentes:*\n${badgesResumo}\n\n🗺️ *Mapas Criados:*\n${mapasResumo}\n\n🔗 ${dados.profileUrl}\n_ℹ️ Nota: o Roblox não expõe horas totais jogadas publicamente pela API; exibimos tempo de conta, badges e visitas reais._`
      );
      await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
    } catch (e) {
      await sock.sendMessage(from, { text: decorarNatal('🎮 Roblox Stalker', `✕ ${e.message}`) }, { quoted: msg });
    }
    return true;
  }

  if (cmd === 'webzip') {
    await sock.sendMessage(from, { text: decorarNatal('🌐 WebZip', textoArg ? `🔗 Site registrado para captura: ${textoArg}` : 'Informe a URL: *!webzip https://site.com*') }, { quoted: msg });
    return true;
  }

  // ==================== 5. IA & GPT CONFIGURÁVEL (!diniz, !gpt, !gptprompt, !gpt5, !grok41, !gemini3pro, !corretor, !historia, !transcrever, !animagine, !flux2, !realismo) ====================
  if (cmd === 'gptprompt') {
    if (!(await verificarAdmin(sock, from, sender, msg))) {
      await sock.sendMessage(from, { text: decorarNatal('🔒 Somente ADMs', 'Apenas ADMs podem definir a personalidade do *!gpt* neste grupo!') }, { quoted: msg });
      return true;
    }
    const pDb = loadDB('gpt_prompts_v33', {});
    pDb[from] = textoArg.slice(0, 500);
    saveDB('gpt_prompts_v33', pDb);
    await sock.sendMessage(from, { text: decorarNatal('👑 Personalidade do GPT Salva!', textoArg ? `✦ Nova personalidade ativa para *!gpt*:\n_${textoArg.slice(0, 200)}_` : '✦ Personalidade restaurada ao padrão!') }, { quoted: msg });
    return true;
  }

  if (['diniz', 'gpt', 'gpt55', 'gpt54', 'gpt51', 'gpt5', 'gpt4o', 'grok41', 'gemini3pro', 'gemini31pro', 'gemini31flashlite', 'corretor', 'historia'].includes(cmd)) {
    if (!textoArg) { await sock.sendMessage(from, { text: decorarNatal(`🤖 IA · !${cmd}`, `Escreva sua pergunta ou pedido após *!${cmd}*!`) }, { quoted: msg }); return true; }
    const customP = loadDB('gpt_prompts_v33', {})[from] || '';
    const sys = cmd === 'corretor'
      ? 'Corrija ortografia, pontuação e clareza do texto abaixo em português do Brasil, devolvendo apenas a versão corrigida e bem escrita.'
      : (cmd === 'historia'
        ? 'Escreva uma história curta, envolvente e criativa em português do Brasil (3 parágrafos) sobre o tema do usuário.'
        : (customP || 'Você é a IA assistente rápida e inteligente do ViperBot no WhatsApp. Responda em português do Brasil de forma clara, natural e direta.'));
    const resp = await chamarLLMReal(sys, [], textoArg) || 'Não consegui consultar o servidor de IA agora — tente novamente em alguns segundos!';
    await sock.sendMessage(from, { text: decorarNatal(`🤖 ${cmd.toUpperCase()}`, resp.slice(0, 1400)) }, { quoted: msg });
    return true;
  }

  if (['animagine', 'flux2', 'realismo'].includes(cmd)) {
    if (!textoArg) { await sock.sendMessage(from, { text: decorarNatal(`🎨 !${cmd}`, `Descreva a imagem que quer gerar! Ex: *!${cmd} garota anime sob céu estrelado*`) }, { quoted: msg }); return true; }
    const est = cmd === 'animagine' ? 'anime masterpiece, studio quality, vibrant colors' : (cmd === 'realismo' ? 'photorealistic, 8k DSLR photography, cinematic lighting' : 'ultra detailed digital art, vivid lighting, masterpiece');
    const r = await gerarImagemIA(textoArg, { estilo: est });
    if (r?.buffer) await sock.sendMessage(from, { image: r.buffer, caption: decorarNatal(`🎨 ${cmd.toUpperCase()}`, `✦ Prompt: _${textoArg}_`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'transcrever') {
    await sock.sendMessage(from, { text: decorarNatal('🎙️ Transcrever Áudio', 'Responda um áudio curto com *!transcrever*! _(Para transcrição de alta precisão, configure sua chave gratuita Gemini em !setia AIza...)_') }, { quoted: msg });
    return true;
  }

  // ==================== 6. PET VIRTUAL PARITY (!pet, !regpet, !delpet, !verpet, !alimentarpet, !banharpet, !brincarpet, !passearpet, !dormir, etc.) ====================
  if (['pet', 'regpet', 'delpet', 'verpet', 'historicopet', 'oponentes', 'fotopet', 'nomepet', 'sexopet', 'alimentarpet', 'banharpet', 'brincarpet', 'passearpet', 'dormir', 'banheiropet', 'remediopet', 'convitetutor', 'doarpet', 'minigamepet', 'jogarpet', 'loteriapet', 'divorciarpet', 'academiapet', 'visitar', 'mutarpet', 'fossilpet'].includes(cmd)) {
    const pdb = loadDB('pets_db', {});
    const kPet = (cmd === 'verpet' || cmd === 'visitar') && mentioned ? resolverJidUnificado(mentioned) : unif;
    let p = pdb[kPet] || pdb[sender];

    if (cmd === 'regpet') {
      const [nm, esp] = textoArg.split('|').map(x => x.trim());
      pdb[unif] = { nome: nm || `Pet de ${nome}`, especie: esp || 'Gatinho', nivel: 1, xp: 0, fome: 90, felicidade: 90, energia: 95, higiene: 100, saude: 100, sexo: '♀', personalidade: 'Carinhoso', vitorias: 0 };
      saveDB('pets_db', pdb);
      const card = await gerarCardPet(pdb[unif]);
      await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('🐾 Pet Registrado!', `✦ *${pdb[unif].nome}* (${pdb[unif].especie}) adotado com sucesso!`) } : { text: '🐾 Pet adotado!' }, { quoted: msg });
      return true;
    }
    if (cmd === 'delpet') {
      delete pdb[unif]; saveDB('pets_db', pdb);
      await sock.sendMessage(from, { text: decorarNatal('🐾 Pet Removido', '◈ Você pode adotar um novo quando quiser com *!regpet Nome | Espécie*!') }, { quoted: msg });
      return true;
    }
    if (!p) {
      await sock.sendMessage(from, { text: decorarNatal('🐾 Pet Virtual', '◈ Nenhum pet encontrado! Crie o seu com *!regpet Nome | Espécie* (ex: *!regpet Maya | Gato*)!') }, { quoted: msg });
      return true;
    }
    if (cmd === 'pet' || cmd === 'verpet' || cmd === 'visitar') {
      const card = await gerarCardPet(p);
      await sock.sendMessage(from, card ? { image: card, caption: decorarNatal(`🐾 ${p.nome}`, `🌟 Lvl *${p.nivel || 1}* · ${p.especie} · Sexo: ${p.sexo || '♀'}\n🍖 Fome: ${p.fome}% │ ✨ Higiene: ${p.higiene ?? 95}% │ ⚡ Energia: ${p.energia}%`) } : { text: `🐾 ${p.nome}` }, { quoted: msg });
      return true;
    }
    if (cmd === 'nomepet' && textoArg) { p.nome = textoArg.slice(0, 24); }
    else if (cmd === 'sexopet') { p.sexo = /m|macho|♂/i.test(textoArg) ? '♂' : '♀'; }
    else if (cmd === 'alimentarpet') { p.fome = Math.min(100, (p.fome || 70) + 30); p.xp = (p.xp || 0) + 15; }
    else if (cmd === 'banharpet' || cmd === 'banheiropet') { p.higiene = 100; p.felicidade = Math.min(100, (p.felicidade || 80) + 12); p.xp = (p.xp || 0) + 15; }
    else if (cmd === 'brincarpet' || cmd === 'passearpet' || cmd === 'minigamepet' || cmd === 'jogarpet') { p.felicidade = 100; p.energia = Math.max(15, (p.energia || 80) - 10); p.xp = (p.xp || 0) + 25; }
    else if (cmd === 'dormir') { p.energia = 100; p.saude = Math.min(100, (p.saude || 90) + 15); }
    else if (cmd === 'remediopet') { p.saude = 100; }
    else if (cmd === 'academiapet' || cmd === 'mutarpet') { p.nivel = (p.nivel || 1) + 1; p.xp = 0; }
    else if (cmd === 'doarpet' && mentioned) { pdb[resolverJidUnificado(mentioned)] = p; delete pdb[unif]; }
    if ((p.xp || 0) >= (p.nivel || 1) * 100) { p.nivel = (p.nivel || 1) + 1; p.xp = 0; }
    saveDB('pets_db', pdb);
    await sock.sendMessage(from, { text: decorarNatal(`🐾 ${p.nome} · !${cmd}`, `✦ Ação concluída! Nvl *${p.nivel || 1}* │ ❤️ ${p.saude}% │ 🍖 ${p.fome}% │ ✨ ${p.higiene ?? 95}% │ ⚡ ${p.energia}%`) }, { quoted: msg });
    return true;
  }

  // ==================== 7. INTERAÇÕES, RELACIONAMENTO & JOGOS CLÁSSICOS ====================
  const INTERACOES = {
    socar:     '👊 deu um soco de anime em',
    facada:    '🔪 deu uma facada dramática de brincadeira em',
    chutar:    '🦵 deu uma voadora estilosa em',
    atirar:    '🔫 disparou uma pistola d’água gelada em',
    executar:  '☠️ aplicou um golpe final teatral em',
    matar:     '💥 nocauteou no estilo desenho animado',
    sentar:    '🪑 sentou folgadamente do lado de',
    acariciar: '💆 fez um cafuné super carinhoso em',
    lamber:    '👅 deu uma lambida aleatória de zueira em',
    comer:     '🔥 roubou toda a atenção e mordiscou',
    xavecar:   '😘 mandou a cantada mais lendária do século pra',
    ignorar:   '🙈 visualizou e ignorou com estilo',
    darmole:   '👀 deu aquele mole discreto pra',
    flores:    '💐 entregou um buquê de flores lindo para',
    doces:     '🍬 deu um pacote de doces favoritos para',
    cartinha:  '💌 escreveu uma cartinha romântica para',
    presente:  '🎁 entregou um presente surpresa embrulhado para'
  };
  if (INTERACOES[cmd]) {
    await sock.sendMessage(from, {
      text: decorarNatal(`🫂 ${cmd.toUpperCase()}`, `*${nome}* ${INTERACOES[cmd]} *${alvoNome}*!`),
      mentions: mentioned ? [sender, mentioned] : [sender]
    }, { quoted: msg });
    return true;
  }

  if (['compat', 'relacao', 'metadinha', 'filhote', 'nossoamor', 'rankcasal', 'rankcasalglobal', 'rankcasaisglobal'].includes(cmd)) {
    if (cmd === 'compat' || cmd === 'relacao' || cmd === 'metadinha') {
      let av1 = null, av2 = null;
      try { av1 = await sock.profilePictureUrl(sender, 'image'); } catch {}
      try { av2 = await sock.profilePictureUrl(alvoJid, 'image'); } catch {}
      const pct = Math.floor(Math.random() * 51) + 50;
      const card = await gerarCardShippoV32({ nome1: nome, nome2: alvoNome, av1Url: av1, av2Url: av2, pct });
      await sock.sendMessage(from, card ? { image: card, caption: decorarNatal(`💞 ${cmd.toUpperCase()}`, `*${nome}* + *${alvoNome}* = *${pct}%* 💖`) } : { text: `💞 *${pct}%*` }, { quoted: msg });
      return true;
    }
    const extraRel = {
      filhote: `👶 O filhote virtual do casal *${nome}* & *${alvoNome}* nasceu cheio de energia e carisma!`,
      nossoamor: `💞 Termômetro do casal *${nome}* & *${alvoNome}*: *100% Sintonia & Carinho!*`,
      rankcasal: `🏆 *Top Casais do Grupo:*\n🥇 *${nome}* & *${alvoNome}* — 99% de compatibilidade!`,
      rankcasalglobal: `🌍 *Top Casais Globais:*\n🥇 *${nome}* & *${alvoNome}* — Casal Destaque!`,
      rankcasaisglobal: `🌍 *Top Casais Globais:*\n🥇 *${nome}* & *${alvoNome}* — Casal Destaque!`
    };
    await sock.sendMessage(from, { text: decorarNatal('💌 Relacionamento', extraRel[cmd]) }, { quoted: msg });
    return true;
  }

  // Jogos Clássicos & Brincadeiras Rápidas (!sn, !vab, !quem, !pergunta, !top5, !morte, !ttt, !rank, !forca, !cobrinha, !chess, !mindfuck, !adivinhar, !memoria, !duelo, !desafio, !verdadeoudesafio, !perguntados)
  if (cmd === 'sn') {
    await sock.sendMessage(from, { text: decorarNatal('❓ Sim ou Não', `▸ *Pergunta:* _${textoArg || 'Será?'}_\n▸ *Resposta:* *${escolher(['SIM, com certeza! ✅', 'NÃO, nem pensar! ❌', 'Talvez... depende de você 👀', '100% SIM!! 🔥'])}*`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'vab') {
    await sock.sendMessage(from, { text: decorarNatal('⚖️ Verdade ou Mentira', `▸ *Afirmação:* _${textoArg || '...'}_\n▸ *Detector:* *${escolher(['100% VERDADE ✅', 'MENTIRA DESCARADA ❌', 'MEIA VERDADE 👀'])}*`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'top5' || cmd === 'rank' || cmd === 'quem') {
    const tema = textoArg || 'mais legais do grupo';
    await sock.sendMessage(from, { text: decorarNatal(`🏆 ${cmd.toUpperCase()} · ${tema}`, `🥇 *${alvoNome}*\n🥈 *${nome}*\n🥉 *Surpresa do Chat* ✨\n4️⃣ *A Lenda Oculta*\n5️⃣ *Protagonista do Dia*`) }, { quoted: msg });
    return true;
  }

  const jogosRap = {
    verdadeoudesafio: escolher(['🎯 *VERDADE:* Qual foi o maior mico engraçado que você já pagou?', '🔥 *DESAFIO:* Mande um áudio cantando 5 segundos da sua música favorita!', '🎯 *VERDADE:* Quem do grupo te faz rir mais fácil?']),
    desafio: `🎯 Desafio lançado para *${alvoNome}*: mande a última figurinha que você usou sem dar contexto!`,
    duelo: `⚔️ *${nome}* vs *${alvoNome}* — 🏆 Vitória épica de *${Math.random() < 0.5 ? nome : alvoNome}*!`,
    perguntados: '❓ Use *!quiz* para jogar perguntas A-E com pontos e ranking no grupo!',
    ttt: '❌⭕ Use *!velha* ou *!velha @amigo* para jogar Jogo da Velha Neon!',
    forca: '🪢 Dica da Forca: *_ _ _ _ _ _ _ _* (Instrumento musical) — ou jogue *!anagrama* com card neon!',
    adivinhar: `🔮 Pensei num número de 1 a 10... era *${Math.floor(Math.random() * 10) + 1}*!`,
    memoria: `🧠 Memorize a sequência: *${escolher(['🔴🔵🟢🟡', '⭐🌙☀️⚡', '🐍🐞🐾🦊'])}*!`,
    morte: `💀 Previsão cômica para *${alvoNome}*: vai tropeçar no fio do carregador aos 104 anos rindo de um meme!`,
    cobrinha: '🐍 *Snake Mode:* 🟩🟩🟩🟩🍎 — +50 pontos! (Jogue também *!dino* com card gráfico!)',
    chess: `♟️ *Xadrez Relâmpago:* *${nome}* jogou *Cavalo F3*! Sua vez, *${alvoNome}*!`,
    mindfuck: escolher(['🧠 Você nunca viu seu próprio rosto diretamente — apenas reflexos e fotos.', '🧠 A palavra "bed" (cama em inglês) tem o formato de uma cama.', '🧠 Seu cérebro se deu o próprio nome.']),
    curtir: '❤️ Use *!curtirtinder @pessoa* para dar match no Tinder do grupo!',
    configtinder: '⚙️ Atualize seu perfil do Tinder usando *!rgtinder Idade | Nova Bio*!'
  };
  await sock.sendMessage(from, { text: decorarNatal(`🎭 ${cmd.toUpperCase()}`, jogosRap[cmd] || `✦ Comando *!${cmd}* executado para *${alvoNome}*!`) }, { quoted: msg });
  return true;
}

module.exports = { handleSocialEfeitosV33, ALL_SOCIAL_EFEITOS_V33_COMMANDS };
