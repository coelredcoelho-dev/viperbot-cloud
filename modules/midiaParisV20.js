const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, montarPlacaSimih, escolher, aplicarFonte, estilizarBoldItalic } = require('../utils/natal');
const { chamarLLMReal, gerarImagemIA } = require('../utils/kwamiAI');
const { parseCamposPostInteligente } = require('../utils/smartPostParser');
const {
  gerarPrintDMX,
  gerarPrintTweetX,
  gerarPrintInstaPost,
  gerarPrintInstaStory,
  gerarPrintTikTok,
  gerarPrintPortalParis,
  gerarPrintSpotify,
  gerarPrintWhatsApp
} = require('../utils/socialTemplates');

const ALL_MIDIA_PARIS_COMMANDS = [
  // Prints realistas de apps (como as imagens anexadas!)
  'printdm', 'dmx', 'printdmx', 'fakechat',
  'printx', 'printtweet', 'tweetprint', 'postx',
  'printinsta', 'postinsta', 'instapost',
  'printstory', 'storyinsta', 'instastory',
  'printtiktok', 'tiktokprint',
  'printtvi', 'printnoticia', 'plantaoparis',
  'printladyblog', 'ladyblogprint',
  'printspotify', 'spotifyprint',
  'printzap', 'printwhatsapp',
  'postia', 'ajudaprints',
  // Portal Automático de Notícias & Tweets em Plaquinha (Grupo Instagram/Redes!)
  'noticiasparis', 'autopostparis', 'tweetparis', 'noticiaparis',
  'faclubeparis', 'fofocaparis', 'ladyblogia', 'tendenciasparis', 'portalnoticias', 'noticiasgerais', 'jornal'
];

const CONTAS_PARIS = [
  { nome: 'Plantão Notícias · Ao Vivo', arroba: '@PlantaoNoticiasBR', tipo: 'portal jornalístico formal e ágil trazendo manchetes de cultura, ciência, tecnologia e eventos', icone: '📺' },
  { nome: 'Diário de Paris', arroba: '@DiarioDeParisNews', tipo: 'jornal elegante cobrindo cultura, música, eventos e notícias gerais', icone: '🗞️' },
  { nome: 'Radar Cultura & Pop', arroba: '@RadarCulturaPop', tipo: 'portal de notícias de música, cinema, séries e entretenimento', icone: '🎬' },
  { nome: 'Giro Tech & Games', arroba: '@GiroTechGames', tipo: 'portal de novidades sobre jogos, tecnologia e internet', icone: '🎮' },
  { nome: 'Trends do Momento', arroba: '@TrendsOficialBR', tipo: 'conta de trending topics resumindo os assuntos mais comentados do dia', icone: '✨' },
  { nome: 'Ladyblog Oficial', arroba: '@LadyblogNews', tipo: 'portal especializado em notícias de heróis e acontecimentos em Paris', icone: '🐞' }
];

const contadorAutoPost = new Map();

function desembrulhar(raw) {
  let m = raw;
  if (!m) return null;
  if (m.ephemeralMessage?.message) m = m.ephemeralMessage.message;
  if (m.viewOnceMessage?.message) m = m.viewOnceMessage.message;
  if (m.viewOnceMessageV2?.message) m = m.viewOnceMessageV2.message;
  return m;
}

async function baixarFotoAnexada(msg) {
  const m = desembrulhar(msg.message);
  const quoted = desembrulhar(m?.extendedTextMessage?.contextInfo?.quotedMessage);
  for (const f of [m, quoted].filter(Boolean)) {
    if (f.imageMessage) {
      const stream = await downloadContentFromMessage(f.imageMessage, 'image');
      let buf = Buffer.from([]);
      for await (const c of stream) buf = Buffer.concat([buf, c]);
      return buf;
    }
  }
  return null;
}

async function gerarPostParisIA(temaOpcional = '', contaForcada = null) {
  const conta = contaForcada || escolher(CONTAS_PARIS);
  const tema = temaOpcional || escolher([
    'avistamento misterioso de borboletas roxas perto da Torre Eiffel',
    'show acústico surpresa no Barco Liberty reunindo os jovens de Paris',
    'rumores de um novo herói ou fusão no Grupo',
    'baile de máscaras e looks de gala comentados em toda Paris',
    'patrulha noturna emocionante de Ladybug, Chat Noir e Viperion',
    'polêmica viral entre estudantes e influenciadores em Paris'
  ]);

  const sys =
    `Você escreve posts curtos, super realistas e divertidos em português do Brasil para a conta "${conta.nome}" (${conta.arroba}), que é um(a) ${conta.tipo} no universo de Miraculous (Temporada 6, Comunidade).\n` +
    `Tema do post: "${tema}".\n` +
    `Retorne APENAS JSON puro válido:\n` +
    `{"texto":"texto do tweet/notícia (máximo 220 caracteres, com hashtags de Paris)","manchete":"título curto em até 7 palavras","views":"ex: 84K","likes":"ex: 12.4K","rts":"ex: 1.9K","coments":"ex: 432","promptImg":"descrição curta em inglês para foto do post em Paris"}`;

  const raw = await chamarLLMReal(sys, [], tema);
  if (raw) {
    try {
      const m = raw.match(/\{[\s\S]*\}/);
      if (m) {
        const p = JSON.parse(m[0]);
        if (p.texto) return { conta, ...p };
      }
    } catch {}
  }

  return {
    conta,
    manchete: `URGENTE EM PARIS: ${tema.slice(0, 42).toUpperCase()}`,
    texto: `GENTE?! Acabou de acontecer em Paris: ${tema}! Fontes ligadas ao Grupo já estão de olho em tudo. Quem aí também viu? #Paris #Miraculous #YangHouse`,
    views: `${Math.floor(Math.random() * 140) + 25}K`,
    likes: `${Math.floor(Math.random() * 25) + 4}.${Math.floor(Math.random() * 9)}K`,
    rts: `${Math.floor(Math.random() * 800) + 120}`,
    coments: `${Math.floor(Math.random() * 500) + 80}`,
    promptImg: `Miraculous Paris Eiffel Tower dramatic scene ${tema}`
  };
}

function montarPlaquinhaTweetParis(post) {
  return montarPlacaSimih({
    cabecalho: `${post.conta.icone} ${aplicarFonte(post.conta.nome, 'boldScript')} · ${estilizarBoldItalic(post.conta.arroba)}`,
    subtitulo: `Rede Social de Paris · ${post.views} Views`,
    simbolosLinha: '📱 ✦ 🗼 💬 ★',
    ornamento: '୨ৎ', iconeAcao: '📢', iconeFala: '🐦', iconePos: '📊', iconePens: '🔥',
    acao: `${post.conta.nome} acaba de publicar uma nova atualização quente nos trending topics de Paris`,
    fala: post.texto,
    posFala: `💬 ${post.coments} comentários  ·  🔁 ${post.rts} reposts  ·  ❤️ ${post.likes} curtidas  ·  👁️ ${post.views} views`,
    pensamento: `Os comentários do Grupo já estão fervendo com essa novidade!`,
    rodape: `Portal Automático de Paris · Desative com !noticiasparis off`
  });
}

async function processarMidiaParisAuto(sock, from, msg, texto) {
  if (!from || !from.endsWith('@g.us') || msg.key?.fromMe) return false;
  const db = loadDB('midia_paris_cfg', {});
  if (!db[from]?.ativo) return false;

  const n = (contadorAutoPost.get(from) || 0) + 1;
  contadorAutoPost.set(from, n);
  const intervalo = db[from].intervalo || 16;
  if (n < intervalo) return false;

  contadorAutoPost.set(from, 0);
  try {
    const post = await gerarPostParisIA();
    const placa = montarPlaquinhaTweetParis(post);
    const agora = new Date();
    const horaStr = agora.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    const dataStr = agora.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

    const imgPrint = await gerarPrintTweetX({
      nome: post.conta.nome,
      arroba: post.conta.arroba,
      texto: post.texto,
      verificado: true,
      horaData: `${horaStr} · ${dataStr}`,
      views: post.views,
      comentarios: post.coments,
      retweets: post.rts,
      curtidas: post.likes,
      salvos: String(Math.floor(Math.random() * 180) + 20)
    });

    if (imgPrint) {
      await sock.sendMessage(from, { image: imgPrint, caption: placa });
    } else {
      await sock.sendMessage(from, { text: placa });
    }
  } catch (e) {
    console.log('[AUTO MIDIA PARIS AVISO]', e.message);
  }
  return false;
}

async function handleMidiaParisV20(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_MIDIA_PARIS_COMMANDS.includes(cmd)) return false;

  const textoArg = args.join(' ').trim();
  let avatarUrl = null;
  try { avatarUrl = await sock.profilePictureUrl(sender, 'image'); } catch {}

  if (cmd === 'ajudaprints') {
    await sock.sendMessage(from, {
      text: decorarNatal(
        'Templates Realistas de Prints · Guia v20',
        `✦ *Crie prints realistas (como se fossem capturas reais do app) usando foto + legenda + local!*\n\n` +
        `📱 *X / Twitter Post (Modo Escuro):*\n` +
        `› *!printx Nome | @arroba | Texto do post* _(envie ou responda foto opcional!)_\n\n` +
        `💬 *X / Twitter DM (Modo Escuro):*\n` +
        `› *!printdm Nome | @arroba | Msg recebida | Sua resposta*\n\n` +
        `📸 *Instagram Post (Modo Claro):*\n` +
        `› *!printinsta usuario | legenda | local | curtidas* _(responda/envie foto!)_\n\n` +
        `🎞️ *Instagram Story:*\n` +
        `› *!printstory usuario | legenda | local* _(responda/envie foto!)_\n\n` +
        `🎵 *TikTok:* *!printtiktok @arroba | legenda | musica* _(c/ foto)_\n` +
        `📺 *Plantão TVi Paris:* *!printtvi Manchete | Subtítulo* _(c/ foto)_\n` +
        `🐞 *Ladyblog:* *!printladyblog Manchete | Texto* _(c/ foto)_\n` +
        `🎧 *Spotify:* *!printspotify Música | Artista* _(c/ foto)_\n` +
        `💚 *WhatsApp:* *!printzap Nome | Mensagem*\n\n` +
        `🤖 *Tudo automático por IA (gera foto + legenda + print!):*\n` +
        `› *!postia insta <tema>* · *!postia x <tema>* · *!postia story <tema>* · *!postia tvi <tema>* · *!postia dm <tema>*`
      )
    }, { quoted: msg });
    return true;
  }

  // ==================== 1. PRINT DM DO X MODO ESCURO (IGUAL IMAGEM 1!) ====================
  if (['printdm', 'dmx', 'printdmx', 'fakechat'].includes(cmd)) {
    const partes = textoArg.split('|').map(x => x.trim());
    if (partes.length < 2 || !textoArg) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Print DM do X (Modo Escuro)',
          'Separe com `|`:\n*!printdm Nome | @arroba | Mensagem da pessoa | Sua resposta | Seguidores*\n\n' +
          '› *Exemplo:*\n*!printdm Mamãe querida~ | @Tomoe.tsurugi.0 | Não quero você perto da minha filha! | Tarde demais | 83K*\n' +
          '_(Dica: responda ou envie uma foto junto para usar como avatar da pessoa!)_'
        )
      }, { quoted: msg });
      return true;
    }
    const fotoAv = await baixarFotoAnexada(msg);
    const nome = partes[0] || pushName;
    const arroba = partes[1]?.startsWith('@') ? partes[1] : '@' + (partes[1] || nome.toLowerCase().replace(/\s+/g, '.'));
    const msg1 = partes[2] || 'Precisamos conversar agora!';
    const msg2 = partes[3] || '';
    const segs = partes[4] || `${Math.floor(Math.random() * 90) + 12}K`;

    const agora = new Date();
    const h1 = agora.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
    const msgs = [{ lado: 'esq', texto: msg1, hora: h1 }];
    if (msg2) msgs.push({ lado: 'dir', texto: msg2, hora: h1, visto: true });

    const png = await gerarPrintDMX({
      nome, arroba,
      avatarBuf: fotoAv,
      avatarUrl: fotoAv ? null : avatarUrl,
      seguidores: segs,
      mensagens: msgs
    });
    if (png) {
      await sock.sendMessage(from, { image: png, caption: decorarNatal('Print DM do X Pronto!', `✦ Gerado para *${nome}* (${arroba})`) }, { quoted: msg });
    }
    return true;
  }

  // ==================== 2. PRINT POST DO X MODO ESCURO (IGUAL IMAGEM 2!) ====================
  if (['printx', 'printtweet', 'tweetprint', 'postx'].includes(cmd)) {
    if (!textoArg) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Print Post do X (Modo Escuro)',
          'Separe com `|` (envie ou *responda uma foto* para colocar a imagem no post!):\n' +
          '*!printx Nome | @arroba | Texto do post*\n\n' +
          '› *Exemplo:*\n*!printx Lila da rocinha | @Lila.rossi.rs | Surpresas que a vida nos dá! Amoo @kyoko.tsurugi*'
        )
      }, { quoted: msg });
      return true;
    }
    const partes = textoArg.split('|').map(x => x.trim());
    const fotoPost = await baixarFotoAnexada(msg);
    const nome = partes.length >= 2 ? partes[0] : pushName;
    const arroba = partes.length >= 3 ? partes[1] : (partes.length === 2 ? '@' + nome.toLowerCase().replace(/[^a-z0-9]/g, '.') : '@' + pushName.toLowerCase().replace(/[^a-z0-9]/g, '.'));
    const textoPost = partes.length >= 3 ? partes[2] : (partes.length === 2 ? partes[1] : partes[0]);

    const agora = new Date();
    const horaStr = agora.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    const dataStr = agora.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

    const png = await gerarPrintTweetX({
      nome, arroba, texto: textoPost,
      avatarUrl,
      fotoBuf: fotoPost,
      horaData: `${horaStr} · ${dataStr}`,
      views: `${Math.floor(Math.random() * 140) + 18}K`,
      comentarios: String(Math.floor(Math.random() * 800) + 120),
      retweets: String(Math.floor(Math.random() * 650) + 80),
      curtidas: `${Math.floor(Math.random() * 25) + 4}K`,
      salvos: String(Math.floor(Math.random() * 120) + 25)
    });
    if (png) {
      await sock.sendMessage(from, { image: png, caption: decorarNatal('Print Post do X Pronto!', `✦ Publicação de *${nome}*`) }, { quoted: msg });
    }
    return true;
  }

  // ==================== 3. PRINT POST DO INSTAGRAM INTELIGENTE (ACEITA RÓTULOS, QUEBRAS DE LINHA, HASHTAGS & 2 FOTOS!) ====================
  if (['printinsta', 'postinsta', 'instapost'].includes(cmd)) {
    const mUnw = desembrulhar(msg.message);
    const qUnw = desembrulhar(mUnw?.extendedTextMessage?.contextInfo?.quotedMessage);
    let foto1 = null, foto2 = null;
    for (const f of [mUnw, qUnw].filter(Boolean)) {
      if (f.imageMessage) {
        const stream = await downloadContentFromMessage(f.imageMessage, 'image');
        let b = Buffer.from([]);
        for await (const c of stream) b = Buffer.concat([b, c]);
        if (!foto1) foto1 = b;
        else if (!foto2) foto2 = b;
      }
    }
    if (!textoArg && !foto1) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          '📸 Print Post do Instagram (Inteligente)',
          'Envie ou responda 1 ou 2 fotos com qualquer formato (com rótulos ou solto!):\n' +
          '› *!postinsta @cerise.bianca | localização: Paris | Legenda: Estudando os roteiros! | Hashtags: #Paris #Livros*'
        )
      }, { quoted: msg });
      return true;
    }

    const parsed = await parseCamposPostInteligente('instagram', textoArg, {
      usuario: pushName.toLowerCase().replace(/\s+/g, ''),
      curtidas: `${Math.floor(Math.random() * 150) + 10},${Math.floor(Math.random() * 899) + 100}`
    });

    const png = await gerarPrintInstaPost({
      usuario: parsed.usuario,
      legenda: parsed.legenda || 'Momento especial ✨',
      local: parsed.local,
      curtidas: parsed.curtidas || `${Math.floor(Math.random() * 150) + 10},${Math.floor(Math.random() * 899) + 100}`,
      avatarUrl,
      fotoBuf: foto1,
      fotoBuf2: foto2
    });
    if (png) {
      const semLeg = Boolean(loadDB('redes_cfg_v24', {})[from]?.semLegenda);
      const payload = { image: png };
      if (!semLeg) payload.caption = decorarNatal('Print Instagram Pronto!', `📸 Post de *@${parsed.usuario}*`);
      await sock.sendMessage(from, payload, { quoted: msg });
    }
    return true;
  }

  // ==================== 4. PRINT STORY DO INSTAGRAM INTELIGENTE ====================
  if (['printstory', 'storyinsta', 'instastory'].includes(cmd)) {
    const fotoStory = await baixarFotoAnexada(msg);
    if (!textoArg && !fotoStory) {
      await sock.sendMessage(from, {
        text: decorarNatal('🎞️ Print Story do Instagram', 'Envie ou responda uma foto com:\n› *!printstory @usuario | local: Paris | legenda: Noite incrível!*')
      }, { quoted: msg });
      return true;
    }
    const parsed = await parseCamposPostInteligente('story', textoArg, { usuario: pushName });
    const png = await gerarPrintInstaStory({
      usuario: parsed.usuario,
      legenda: parsed.legenda,
      local: parsed.local || '',
      tempo: `${Math.floor(Math.random() * 5) + 1}h`,
      avatarUrl,
      fotoBuf: fotoStory
    });
    if (png) {
      const semLeg = Boolean(loadDB('redes_cfg_v24', {})[from]?.semLegenda);
      const payload = { image: png };
      if (!semLeg) payload.caption = decorarNatal('Print Story Pronto!', `🎞️ Story de *@${parsed.usuario}*`);
      await sock.sendMessage(from, payload, { quoted: msg });
    }
    return true;
  }

  // ==================== 5. TIKTOK / TVi / LADYBLOG / SPOTIFY / WHATSAPP PRINTS ====================
  if (['printtiktok', 'tiktokprint'].includes(cmd)) {
    const foto = await baixarFotoAnexada(msg);
    const parsed = await parseCamposPostInteligente('tiktok', textoArg, {
      usuario: pushName.toLowerCase().replace(/\s+/g, ''),
      musica: `Som original - ${pushName}`
    });
    const png = await gerarPrintTikTok({
      arroba: '@' + parsed.usuario.replace(/^@/, ''),
      legenda: parsed.legenda || 'Tendência nova! #fyp',
      musica: parsed.musica || `Som original - ${parsed.usuario}`,
      avatarUrl, fotoBuf: foto
    });
    if (png) {
      const semLeg = Boolean(loadDB('redes_cfg_v24', {})[from]?.semLegenda);
      const payload = { image: png };
      if (!semLeg) payload.caption = decorarNatal('Print TikTok Pronto!', `🎬 Post de *@${parsed.usuario}*`);
      await sock.sendMessage(from, payload, { quoted: msg });
    }
    return true;
  }

  if (['printtvi', 'printnoticia', 'plantaoparis', 'printladyblog', 'ladyblogprint'].includes(cmd)) {
    const foto = await baixarFotoAnexada(msg);
    const ehLady = cmd.includes('ladyblog');
    const partes = textoArg.split('|').map(x => x.trim());
    const png = await gerarPrintPortalParis({
      portal: ehLady ? 'LADYBLOG · EXCLUSIVO DE PARIS' : 'TVi PARIS · PLANTÃO AO VIVO',
      corPortal: ehLady ? '#e11d48' : '#dc2626',
      manchete: partes[0] || (ehLady ? 'HERÓIS SALVAM PARIS MAIS UMA VEZ!' : 'ALERTA DE ULTRAKUMA NO CENTRO DE PARIS!'),
      subtitulo: partes[1] || (ehLady ? 'Por Alya Césaire · Cobertura exclusiva do Grupo' : 'Nadja Chamack ao vivo · Fique ligado nas atualizações!'),
      fotoBuf: foto
    });
    if (png) await sock.sendMessage(from, { image: png, caption: decorarNatal(ehLady ? 'Matéria Ladyblog!' : 'Plantão TVi Paris!', '📺 Print de notícia gerado!') }, { quoted: msg });
    return true;
  }

  if (['printspotify', 'spotifyprint'].includes(cmd)) {
    const foto = await baixarFotoAnexada(msg);
    const partes = textoArg.split('|').map(x => x.trim());
    const png = await gerarPrintSpotify({
      musica: partes[0] || 'Second Chance (Acoustic)',
      artista: partes[1] || `${pushName} · Kitty Section`,
      fotoBuf: foto
    });
    if (png) await sock.sendMessage(from, { image: png, caption: decorarNatal('Print Spotify Pronto!', '🎧 Card Now Playing gerado!') }, { quoted: msg });
    return true;
  }

  if (['printzap', 'printwhatsapp'].includes(cmd)) {
    const partes = textoArg.split('|').map(x => x.trim());
    const png = await gerarPrintWhatsApp({
      nome: partes[0] || pushName,
      texto: partes[1] || partes[0] || 'Oi! Tudo bem no Grupo?',
      hora: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
      avatarUrl
    });
    if (png) await sock.sendMessage(from, { image: png, caption: decorarNatal('Print WhatsApp Pronto!', '💬 Print de mensagem gerado!') }, { quoted: msg });
    return true;
  }

  // ==================== 6. POST AUTOMÁTICO COMPLETO POR IA (!postia insta/x/story/dm/tvi/ladyblog <tema>) ====================
  if (cmd === 'postia') {
    const tipo = (args[0] || 'x').toLowerCase();
    const tema = args.slice(1).join(' ').trim() || 'heróis de Paris no Grupo';
    await sock.sendMessage(from, { text: decorarNatal('IA Social · Gerando Post', `🤖 Criando imagem + texto + print estilo *${tipo.toUpperCase()}* sobre *"${tema}"*...`) }, { quoted: msg });

    const post = await gerarPostParisIA(tema);
    const fotoIA = await gerarImagemIA(post.promptImg || `Miraculous Paris cinematic photo ${tema}`, { largura: 768, altura: 768 });
    let png = null;

    if (tipo === 'insta' || tipo === 'instagram') {
      png = await gerarPrintInstaPost({ usuario: post.conta.arroba.replace(/^@/, ''), local: 'Paris, França', legenda: post.texto, curtidas: post.likes, fotoBuf: fotoIA?.buffer || null });
    } else if (tipo === 'story') {
      png = await gerarPrintInstaStory({ usuario: post.conta.arroba.replace(/^@/, ''), local: 'Paris, França', legenda: post.manchete, fotoBuf: fotoIA?.buffer || null });
    } else if (tipo === 'tvi' || tipo === 'noticia' || tipo === 'ladyblog') {
      png = await gerarPrintPortalParis({ portal: tipo === 'ladyblog' ? 'LADYBLOG · EXCLUSIVO' : 'TVi PARIS · PLANTÃO', corPortal: tipo === 'ladyblog' ? '#e11d48' : '#dc2626', manchete: post.manchete, subtitulo: post.texto.slice(0, 100), fotoBuf: fotoIA?.buffer || null });
    } else if (tipo === 'dm') {
      png = await gerarPrintDMX({ nome: post.conta.nome, arroba: post.conta.arroba, mensagens: [{ lado: 'esq', texto: post.manchete, hora: '19:40 PM' }, { lado: 'dir', texto: post.texto.slice(0, 110), hora: '19:41 PM', visto: true }] });
    } else {
      const agora = new Date();
      png = await gerarPrintTweetX({ nome: post.conta.nome, arroba: post.conta.arroba, texto: post.texto, fotoBuf: fotoIA?.buffer || null, horaData: `${agora.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })} · ${agora.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`, views: post.views, comentarios: post.coments, retweets: post.rts, curtidas: post.likes, salvos: '84' });
    }

    const placa = montarPlaquinhaTweetParis(post);
    await sock.sendMessage(from, png ? { image: png, caption: placa } : { text: placa }, { quoted: msg });
    return true;
  }

  // ==================== 7. PORTAL AUTOMÁTICO DE PARIS NO GRUPO DE INSTAGRAM/REDES! ====================
  if (cmd === 'noticiasparis' || cmd === 'autopostparis') {
    const db = loadDB('midia_paris_cfg', {});
    const atual = Boolean(db[from]?.ativo);
    const arg = (args[0] || '').toLowerCase();
    const novo = (arg === 'on' || arg === 'ligar') ? true : ((arg === 'off' || arg === 'desligar') ? false : !atual);
    const intervalo = Math.max(6, Math.min(50, parseInt(args[1], 10) || 16));
    db[from] = { ativo: novo, intervalo, atualizadoPor: pushName, ts: Date.now() };
    saveDB('midia_paris_cfg', db);
    await sock.sendMessage(from, {
      text: decorarNatal(
        `Portal IA de Paris · ${novo ? 'ATIVADO ✦' : 'DESATIVADO'}`,
        novo
          ? `📱 *Ativado neste grupo!* A cada *${intervalo} mensagens*, a IA vai postar automaticamente tweets em plaquinha + print de portais de notícias de Paris, fã-clubes e fofocas do Grupo!\n› Você também pode disparar na hora com *!tweetparis*, *!noticiaparis*, *!faclubeparis* ou *!fofocaparis*!`
          : '◈ Postagens automáticas de notícias/tweets de Paris desativadas neste grupo.'
      )
    }, { quoted: msg });
    return true;
  }

  if (['tweetparis', 'noticiaparis', 'faclubeparis', 'fofocaparis', 'ladyblogia', 'tendenciasparis', 'portalnoticias', 'noticiasgerais', 'jornal'].includes(cmd)) {
    const mapaConta = {
      noticiaparis: CONTAS_PARIS[0],
      ladyblogia: CONTAS_PARIS[1],
      faclubeparis: CONTAS_PARIS[2],
      fofocaparis: CONTAS_PARIS[3],
      tendenciasparis: CONTAS_PARIS[6]
    };
    const post = await gerarPostParisIA(textoArg, mapaConta[cmd] || null);
    const placa = montarPlaquinhaTweetParis(post);
    const agora = new Date();
    const png = await gerarPrintTweetX({
      nome: post.conta.nome,
      arroba: post.conta.arroba,
      texto: post.texto,
      horaData: `${agora.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })} · ${agora.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`,
      views: post.views,
      comentarios: post.coments,
      retweets: post.rts,
      curtidas: post.likes,
      salvos: String(Math.floor(Math.random() * 140) + 15)
    });
    await sock.sendMessage(from, png ? { image: png, caption: placa } : { text: placa }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = {
  handleMidiaParisV20,
  processarMidiaParisAuto,
  ALL_MIDIA_PARIS_COMMANDS
};
