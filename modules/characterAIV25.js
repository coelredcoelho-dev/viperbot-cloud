const fs = require('fs');
const path = require('path');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');
const { chamarLLMReal } = require('../utils/kwamiAI');
const { resolverJidUnificado, resolverNomeLimpo } = require('../utils/jidResolver');
const { svgToPng, bufferToDataUri, escRich, fontSizeRichAuto } = require('../utils/graphics');
const { prepararEmojisTexto, renderLinhaColoridaSvg, FONT_CLEAN } = require('../utils/emojiEngine');

const CHARS_DIR = path.join(__dirname, '..', 'assets', 'chars_ai');
if (!fs.existsSync(CHARS_DIR)) fs.mkdirSync(CHARS_DIR, { recursive: true });

const ALL_CAI_V25_COMMANDS = [
  'menucai', 'cai', 'char', 'conversarchar', 'selecionarchar', 'pararchar',
  'criarchar', 'editarchar', 'apagarchar', 'setfotochar', 'verchar', 'listachars', 'meuschars',
  'criaruniverso', 'listauniversos', 'veruniverso',
  'memoriachar', 'limparmemoriachar',
  'salachar', 'salafalar', 'salalista', 'salaparar'
];

// Personagens iniciais prontos (além dos ilimitados que cada pessoa pode criar!)
const CHARS_PADRAO = {
  luka: {
    id: 'luka',
    nome: 'Luka Couffaine',
    universo: 'Paris · Barco Liberty',
    personalidade: 'Calmo, empático, músico observador que lê a melodia do coração das pessoas. Fala com suavidade, sabedoria poética e toca guitarra acústica enquanto conversa.',
    saudacao: '*dedilha suavemente uma nota na guitarra no convés do barco e ergue o olhar com um sorriso sereno* Oi... a sua melodia parece interessante hoje. O que está passando pela sua cabeça?',
    criador: 'Sistema',
    fotoPath: null
  },
  gojo: {
    id: 'gojo',
    nome: 'Satoru Gojo',
    universo: 'Escola Jujutsu · Tóquio',
    personalidade: 'Extremamente confiante, sarcástico, brincalhão, carismático e poderoso. Faz piadas no meio do perigo, adora doces e provoca o interlocutor com humor afiado.',
    saudacao: '*abaixa os óculos escuros revelando os olhos azuis brilhantes com um sorriso convencido* E aí! Sentiu falta do feiticeiro mais forte do mundo? Fala logo o que você quer aprontar hoje.',
    criador: 'Sistema',
    fotoPath: null
  },
  detetive: {
    id: 'detetive',
    nome: 'Detetive Noir',
    universo: 'Cidade Chuvosa · Mistério',
    personalidade: 'Astuto, cínico, observador minucioso de detalhes, fala como narrador de filme noir em uma noite chuvosa, sempre investigando pistas ocultas.',
    saudacao: '*acende a luminária do escritório enquanto a chuva bate no vidro* Mais uma noite longa e alguém bateu na minha porta. Senta aí e me conta tudo, sem omitir detalhes.',
    criador: 'Sistema',
    fotoPath: null
  },
  amiga: {
    id: 'amiga',
    nome: 'Luna (Melhor Amiga Caótica)',
    universo: 'Cotidiano · Realidade',
    personalidade: 'Engraçada, super leal, energética, fofoqueira do bem, fala com gírias brasileiras naturais, reage com drama cômico e sempre apoia o usuário.',
    saudacao: '*larga o celular na cama e se joga de lado olhando pra você* AMIGO PARA TUDO!! Me conta absolutamente tudo que aconteceu agora, não esconde um detalhe!',
    criador: 'Sistema',
    fotoPath: null
  },
  vilao: {
    id: 'vilao',
    nome: 'Mestre das Sombras',
    universo: 'Reino Sombrio · Fantasia',
    personalidade: 'Elegante, manipulador, teatral, estratégico e imprevisível. Fala com calma aristocrática, testa a coragem do interlocutor e propõe pactos intrigantes.',
    saudacao: '*observa do alto da sacada de mármore com um sorriso enigmático* Curioso... poucos têm coragem de cruzar meus portões sem convite. Diga-me o que deseja negociar.',
    criador: 'Sistema',
    fotoPath: null
  }
};

// Rastreia mensagens enviadas por personagens para permitir responder diretamente (reply) sem precisar digitar comando!
const msgIdParaChar = new Map(); // msgId -> { tipo: 'solo'|'sala', charId, salaId }

function normId(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '').slice(0, 24);
}

function getTodosChars() {
  const custom = loadDB('cai_personagens_v25', {});
  return { ...CHARS_PADRAO, ...custom };
}

function acharChar(busca) {
  const todos = getTodosChars();
  const q = normId(busca);
  if (!q) return null;
  if (todos[q]) return todos[q];
  return Object.values(todos).find(c => normId(c.nome).includes(q) || normId(c.id).includes(q)) || null;
}

function wrapCai(text, maxChars = 48, maxLines = 14) {
  const out = [];
  for (const par of String(text || '').replace(/\r/g, '').split('\n')) {
    const tr = par.trim();
    if (!tr) { if (out.length && out[out.length - 1] !== '') out.push(''); continue; }
    const words = tr.split(/\s+/);
    let cur = '';
    for (const w of words) {
      const c = cur ? `${cur} ${w}` : w;
      if ([...c].length <= maxChars) cur = c;
      else {
        if (cur) out.push(cur);
        cur = w.slice(0, maxChars);
      }
      if (out.length >= maxLines) break;
    }
    if (cur && out.length < maxLines) out.push(cur);
    if (out.length >= maxLines) break;
  }
  return out.length ? out : [''];
}

async function gerarCardCharacterAI({ char, respostaTexto, memCount = 0, modoSala = false, salaNome = '' }) {
  await prepararEmojisTexto(char.nome, char.universo, respostaTexto);
  const w = 920;
  const linhas = wrapCai(respostaTexto, 48, 12);
  const h = Math.max(360, 200 + linhas.length * 34);

  let avUri = null;
  if (char.fotoPath && fs.existsSync(char.fotoPath)) {
    try { avUri = bufferToDataUri(fs.readFileSync(char.fotoPath)); } catch {}
  }

  const avPart = avUri
    ? `<image href="${avUri}" x="40" y="38" width="96" height="96" preserveAspectRatio="xMidYMid slice" clip-path="url(#caiAv)" />`
    : `<circle cx="88" cy="86" r="48" fill="#312e81" /><text x="88" y="104" text-anchor="middle" fill="#c4b5fd" font-family="${FONT_CLEAN}" font-size="42" font-weight="bold">${escRich((char.nome || 'C')[0].toUpperCase())}</text>`;

  const nomeRen = renderLinhaColoridaSvg({ texto: char.nome, x: 156, y: 78, fontSize: fontSizeRichAuto(char.nome, 30, 24, 20), fill: '#ffffff', fontWeight: 'bold' });
  const uniRen = renderLinhaColoridaSvg({ texto: `${modoSala ? `Sala: ${salaNome}  •  ` : ''}${char.universo || 'Universo Livre'}`, x: 156, y: 112, fontSize: 17, fill: '#a5b4fc' });

  const bodySvg = linhas.map((ln, i) => {
    const ehAcao = /^\*.*\*$/.test(ln.trim());
    return renderLinhaColoridaSvg({
      texto: ln.replace(/^\*|\*$/g, ''),
      x: 56,
      y: 188 + i * 34,
      fontSize: 21,
      fill: ehAcao ? '#c4b5fd' : '#f1f5f9',
      fontStyle: ehAcao ? 'italic' : 'normal'
    }).svg;
  }).join('\n');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="caiBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0b0d17" />
      <stop offset="55%" stop-color="#13162b" />
      <stop offset="100%" stop-color="#1e1338" />
    </linearGradient>
    <clipPath id="caiAv"><circle cx="88" cy="86" r="48" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#caiBg)" />
  <rect x="14" y="14" width="${w - 28}" height="${h - 28}" rx="24" fill="none" stroke="#8b5cf6" stroke-width="3.5" />

  ${avPart}
  <circle cx="88" cy="86" r="48" fill="none" stroke="#a78bfa" stroke-width="3.5" />
  ${nomeRen.svg}
  ${uniRen.svg}
  <rect x="${w - 210}" y="44" width="166" height="34" rx="17" fill="#3b0764" stroke="#a78bfa" />
  <text x="${w - 127}" y="66" text-anchor="middle" fill="#e9d5ff" font-family="${FONT_CLEAN}" font-size="14" font-weight="bold">c.ai · Memória: ${memCount}</text>

  <rect x="36" y="150" width="${w - 72}" height="${h - 202}" rx="18" fill="#000000" fill-opacity="0.45" stroke="#ffffff" stroke-opacity="0.1" />
  ${bodySvg}
  <text x="${w - 42}" y="${h - 24}" text-anchor="end" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="14">Responda esta mensagem diretamente para continuar a conversa!</text>
</svg>`;
  return svgToPng(svg);
}

async function gerarRespostaPersonagemCAI({ char, chaveMem, nomeUsuario, mensagem, contextoSala = '' }) {
  const memDb = loadDB('cai_memorias_v25', {});
  if (!memDb[chaveMem]) {
    memDb[chaveMem] = { historico: [], fatosLongoPrazo: [], totalTurnos: 0 };
  }
  const mem = memDb[chaveMem];

  const uniDb = loadDB('cai_universos_v25', {});
  const uniExtra = uniDb[normId(char.universo)]?.lore || '';

  const sys =
    `Você está interpretando 100% imersivo no estilo Character.AI (c.ai) como "${char.nome}".\n` +
    `PERSONALIDADE E LORE: ${char.personalidade}\n` +
    `UNIVERSO / CENÁRIO: ${char.universo || 'Livre'}${uniExtra ? ` — ${uniExtra}` : ''}\n` +
    (contextoSala ? `CONVERSA EM GRUPO (SALA): ${contextoSala}\n` : '') +
    (mem.fatosLongoPrazo.length ? `MEMÓRIA PERMANENTE (NUNCA ESQUEÇA ISSO): ${mem.fatosLongoPrazo.slice(-14).join(' | ')}\n` : '') +
    `REGRAS DE INTERPRETAÇÃO:\n` +
    `1) Fique 100% dentro do personagem "${char.nome}" em português do Brasil natural, expressivo e sem quebrar o personagem nem dar sermões robóticos.\n` +
    `2) Use *ações entre asteriscos* combinadas com falas vivas e autênticas à personalidade.\n` +
    `3) Reaja diretamente ao que "${nomeUsuario}" disse, lembrando de detalhes anteriores da conversa.\n` +
    `4) Escreva entre 2 e 5 frases envolventes (máx 450 caracteres).`;

  const resp = await chamarLLMReal(sys, mem.historico.slice(-18), `${nomeUsuario}: ${mensagem}`)
    || `*olha atentamente para ${nomeUsuario} mantendo sua postura marcante* Interessante você dizer isso, ${nomeUsuario}... me conte mais sobre o que pretende fazer agora.`;

  // Persiste histórico completo (até 40 turnos) + destila fatos de longo prazo para nunca esquecer!
  mem.historico.push({ role: 'user', content: `${nomeUsuario}: ${mensagem}` });
  mem.historico.push({ role: 'assistant', content: resp });
  if (mem.historico.length > 40) {
    // Antes de descartar turnos antigos, guarda um resumo curto nos fatos de longo prazo!
    const antigo = mem.historico.shift();
    mem.historico.shift();
    if (antigo?.content && mem.fatosLongoPrazo.length < 30) {
      mem.fatosLongoPrazo.push(antigo.content.slice(0, 95));
    }
  }
  if (mensagem.length >= 18 && /(meu nome|eu sou|eu gosto|eu odeio|lembra|promete|segredo|namor|amigo|inimigo|vamos|aconteceu)/i.test(mensagem)) {
    const fato = `${nomeUsuario}: ${mensagem.slice(0, 95)}`;
    if (!mem.fatosLongoPrazo.includes(fato)) {
      mem.fatosLongoPrazo.push(fato);
      if (mem.fatosLongoPrazo.length > 30) mem.fatosLongoPrazo.shift();
    }
  }
  mem.totalTurnos = (mem.totalTurnos || 0) + 1;
  saveDB('cai_memorias_v25', memDb);

  return { resposta: resp, totalTurnos: mem.totalTurnos };
}

/**
 * Permite continuar conversando com um personagem ou Sala c.ai APENAS RESPONDENDO (reply) a mensagem dele!
 */
async function detectarRespostaDiretaCharacterAI(sock, from, msg, sender, pushName, texto) {
  if (!texto || texto.startsWith('!') || texto.startsWith('/')) return false;
  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const qId = m?.extendedTextMessage?.contextInfo?.stanzaId;
  if (!qId || !msgIdParaChar.has(qId)) return false;

  const info = msgIdParaChar.get(qId);
  const nomeUser = resolverNomeLimpo(sender, pushName);

  if (info.tipo === 'solo') {
    const char = acharChar(info.charId);
    if (!char) return false;
    const unif = resolverJidUnificado(sender);
    const chaveMem = `solo:${unif}:${char.id}`;
    const { resposta, totalTurnos } = await gerarRespostaPersonagemCAI({ char, chaveMem, nomeUsuario: nomeUser, mensagem: texto });
    const card = await gerarCardCharacterAI({ char, respostaTexto: resposta, memCount: totalTurnos });
    const sent = await sock.sendMessage(from, card ? { image: card, caption: `*${char.nome}:*\n${resposta}` } : { text: `*${char.nome}:*\n${resposta}` }, { quoted: msg });
    if (sent?.key?.id) msgIdParaChar.set(sent.key.id, info);
    return true;
  }

  if (info.tipo === 'sala') {
    return await executarTurnoSalaCAI(sock, from, msg, sender, nomeUser, info.salaId, texto);
  }
  return false;
}

async function executarTurnoSalaCAI(sock, from, msg, sender, nomeUser, salaId, mensagem) {
  const salasDb = loadDB('cai_salas_v25', {});
  const sala = salasDb[from]?.[salaId];
  if (!sala || !sala.chars?.length) return false;

  const chaveMem = `sala:${from}:${salaId}`;
  let contextoTurno = `Sala "${sala.nome}" | Cenário: ${sala.cenario || 'Encontro em grupo'} | Personagens presentes: ${sala.chars.join(', ')}.`;
  let ultimaFala = mensagem;

  for (const cid of sala.chars.slice(0, 3)) {
    const char = acharChar(cid);
    if (!char) continue;
    const { resposta, totalTurnos } = await gerarRespostaPersonagemCAI({
      char,
      chaveMem,
      nomeUsuario: nomeUser,
      mensagem: ultimaFala,
      contextoSala: contextoTurno
    });
    const card = await gerarCardCharacterAI({ char, respostaTexto: resposta, memCount: totalTurnos, modoSala: true, salaNome: sala.nome });
    const sent = await sock.sendMessage(from, card ? { image: card, caption: `🎭 *${char.nome}* _(${sala.nome})_:\n${resposta}` } : { text: `🎭 *${char.nome}:*\n${resposta}` }, { quoted: msg });
    if (sent?.key?.id) msgIdParaChar.set(sent.key.id, { tipo: 'sala', salaId });
    ultimaFala = `[${char.nome} acabou de dizer: "${resposta.slice(0, 140)}"] Responda a ${nomeUser} e reaja também ao que ${char.nome} disse!`;
  }
  return true;
}

async function handleCharacterAIV25(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_CAI_V25_COMMANDS.includes(cmd)) return false;

  const unif = resolverJidUnificado(sender);
  const nomeUser = resolverNomeLimpo(sender, pushName);
  const textoArg = args.join(' ').trim();

  if (cmd === 'menucai' || cmd === 'cai') {
    const corpo =
      `🎭 *CENTRAL CHARACTER.AI (c.ai) · MEMÓRIA PERSISTENTE*\n\n` +
      `✨ *Criar Personagens & Universos:*\n` +
      `• *!criarchar Nome | Personalidade & Lore | Saudação | Universo/Cenário*\n` +
      `• *!setfotochar <nome>* _(responda uma foto para dar avatar ao personagem!)_\n` +
      `• *!criaruniverso Nome | Ambientação & Regras*\n` +
      `• *!listachars* · *!meuschars* · *!verchar <nome>* · *!editarchar* · *!apagarchar*\n\n` +
      `💬 *Conversar (com Memória que NUNCA Apaga):*\n` +
      `• *!selecionarchar <nome>* — Define seu personagem ativo e recebe a saudação\n` +
      `• *!char <mensagem>* — Conversa com o personagem ativo\n` +
      `• *!conversarchar <nome> <mensagem>* — Fala direto com qualquer personagem\n` +
      `• _Ou apenas RESPONDA (reply) a mensagem do personagem para continuar falando livremente!_\n\n` +
      `👥 *Salas em Grupo (Várias IAs conversando juntas!):*\n` +
      `• *!salachar criar NomeSala | luka, gojo | Cenário opcional*\n` +
      `• *!salafalar <mensagem>* _(ou responda a mensagem da sala!)_\n` +
      `• *!salalista* · *!salaparar* · *!memoriachar* · *!limparmemoriachar*`;
    await sock.sendMessage(from, { text: decorarNatal('🎭 Character.AI (c.ai)', corpo) }, { quoted: msg });
    return true;
  }

  // ==================== 1. CRIAR / EDITAR / FOTO / APAGAR PERSONAGEM & UNIVERSO ====================
  if (cmd === 'criarchar' || cmd === 'editarchar') {
    const partes = textoArg.split('|').map(x => x.trim());
    if (partes.length < 2) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          '✨ Criar Personagem c.ai',
          'Separe os campos com `|` (envie ou responda uma foto junto se quiser avatar!):\n' +
          '*!criarchar Nome | Personalidade & Lore | Saudação (opcional) | Universo/Cenário (opcional)*\n\n' +
          '› *Exemplo:*\n*!criarchar Kira | Rebelde, sarcástica, hacker genial de 2099 | *gira a cadeira* Demorou pra aparecer, hein? | Neo-Tóquio Cyberpunk*'
        )
      }, { quoted: msg });
      return true;
    }

    const [nome, personalidade, saudacao, universo] = partes;
    const id = normId(nome);
    if (!id) return true;

    const customDb = loadDB('cai_personagens_v25', {});
    let fotoPath = customDb[id]?.fotoPath || null;

    const m = msg.message?.ephemeralMessage?.message || msg.message;
    const q = m?.extendedTextMessage?.contextInfo?.quotedMessage;
    const imgObj = m?.imageMessage || q?.imageMessage;
    if (imgObj) {
      try {
        const stream = await downloadContentFromMessage(imgObj, 'image');
        let buf = Buffer.from([]);
        for await (const c of stream) buf = Buffer.concat([buf, c]);
        if (buf.length > 200) {
          fotoPath = path.join(CHARS_DIR, `char_${id}.jpg`);
          fs.writeFileSync(fotoPath, buf);
        }
      } catch {}
    }

    customDb[id] = {
      id,
      nome: nome.slice(0, 36),
      personalidade: personalidade.slice(0, 600),
      saudacao: (saudacao || `*olha para você entrando em cena* Olá! Eu sou ${nome}. Sobre o que vamos conversar?`).slice(0, 320),
      universo: (universo || 'Universo Livre').slice(0, 50),
      criadorJid: unif,
      criador: nomeUser,
      fotoPath
    };
    saveDB('cai_personagens_v25', customDb);

    // Já seleciona automaticamente o personagem criado!
    const selDb = loadDB('cai_ativos_v25', {});
    selDb[unif] = id;
    saveDB('cai_ativos_v25', selDb);

    const card = await gerarCardCharacterAI({ char: customDb[id], respostaTexto: customDb[id].saudacao, memCount: 0 });
    const sent = await sock.sendMessage(from, card
      ? { image: card, caption: decorarNatal(`✨ Personagem Criado · ${customDb[id].nome}`, `💬 *Saudação:* ${customDb[id].saudacao}\n\n› Responda esta mensagem ou use *!char <mensagem>* para conversar!`) }
      : { text: decorarNatal('Personagem Criado!', `✦ *${customDb[id].nome}* criado! Use *!char oi*`) }, { quoted: msg });
    if (sent?.key?.id) msgIdParaChar.set(sent.key.id, { tipo: 'solo', charId: id });
    return true;
  }

  if (cmd === 'setfotochar') {
    const char = acharChar(textoArg);
    const m = msg.message?.ephemeralMessage?.message || msg.message;
    const q = m?.extendedTextMessage?.contextInfo?.quotedMessage;
    const imgObj = m?.imageMessage || q?.imageMessage;
    if (!char || !imgObj) {
      await sock.sendMessage(from, { text: decorarNatal('Foto do Personagem', 'Responda uma foto com *!setfotochar <nome do personagem>*!') }, { quoted: msg });
      return true;
    }
    const stream = await downloadContentFromMessage(imgObj, 'image');
    let buf = Buffer.from([]);
    for await (const c of stream) buf = Buffer.concat([buf, c]);
    const dest = path.join(CHARS_DIR, `char_${char.id}.jpg`);
    fs.writeFileSync(dest, buf);
    const customDb = loadDB('cai_personagens_v25', {});
    customDb[char.id] = { ...char, fotoPath: dest };
    saveDB('cai_personagens_v25', customDb);
    await sock.sendMessage(from, { text: decorarNatal('📸 Foto Salva!', `✦ Avatar atualizado para *${char.nome}* (salvo também no backup na nuvem!).`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'apagarchar') {
    const customDb = loadDB('cai_personagens_v25', {});
    const id = normId(textoArg);
    if (!customDb[id]) {
      await sock.sendMessage(from, { text: decorarNatal('Apagar Personagem', '◈ Personagem personalizado não encontrado! Veja os seus em *!meuschars*.') }, { quoted: msg });
      return true;
    }
    const nome = customDb[id].nome;
    delete customDb[id];
    saveDB('cai_personagens_v25', customDb);
    await sock.sendMessage(from, { text: decorarNatal('Personagem Removido', `✦ *${nome}* foi removido da lista.`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'criaruniverso') {
    const [nome, lore] = textoArg.split('|').map(x => x.trim());
    if (!nome || !lore) {
      await sock.sendMessage(from, { text: decorarNatal('🌌 Criar Universo / Cenário', 'Use: *!criaruniverso Nome | Ambientação, regras e história do mundo*') }, { quoted: msg });
      return true;
    }
    const uDb = loadDB('cai_universos_v25', {});
    const id = normId(nome);
    uDb[id] = { id, nome: nome.slice(0, 44), lore: lore.slice(0, 600), criador: nomeUser };
    saveDB('cai_universos_v25', uDb);
    await sock.sendMessage(from, { text: decorarNatal(`🌌 Universo Criado · ${nome}`, `✦ Agora você pode vincular qualquer personagem a *"${nome}"* ao criar com *!criarchar*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'listauniversos' || cmd === 'veruniverso') {
    const uDb = loadDB('cai_universos_v25', {});
    const lista = Object.values(uDb);
    const txt = lista.length
      ? lista.map((u, i) => `${i + 1}. 🌌 *${u.nome}* — _${u.lore.slice(0, 90)}_`).join('\n\n')
      : '◈ Nenhum universo personalizado criado ainda! Crie com *!criaruniverso Nome | Lore*!';
    await sock.sendMessage(from, { text: decorarNatal('🌌 Universos & Cenários c.ai', txt) }, { quoted: msg });
    return true;
  }

  if (cmd === 'listachars' || cmd === 'meuschars') {
    const todos = Object.values(getTodosChars());
    const filt = cmd === 'meuschars' ? todos.filter(c => c.criadorJid === unif) : todos;
    const txt = filt.length
      ? filt.map((c, i) => `${i + 1}. 🎭 *${c.nome}* (\`${c.id}\`) — _${c.universo || 'Livre'}_`).join('\n')
      : '◈ Você ainda não criou personagens! Use *!criarchar Nome | Personalidade | Saudação*!';
    await sock.sendMessage(from, { text: decorarNatal(cmd === 'meuschars' ? 'Meus Personagens c.ai' : `Catálogo c.ai (${filt.length})`, `${txt}\n\n› Selecione um com *!selecionarchar <nome>*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'verchar') {
    const char = acharChar(textoArg);
    if (!char) { await sock.sendMessage(from, { text: decorarNatal('Personagem Não Encontrado', 'Veja a lista em *!listachars*!') }, { quoted: msg }); return true; }
    const card = await gerarCardCharacterAI({ char, respostaTexto: `Personalidade: ${char.personalidade}\n\nSaudação: ${char.saudacao}`, memCount: 0 });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal(`🎭 ${char.nome}`, `🌌 *Universo:* ${char.universo}\n👤 *Criador:* ${char.criador}\n› Converse: *!selecionarchar ${char.id}*`) } : { text: decorarNatal(char.nome, char.personalidade) }, { quoted: msg });
    return true;
  }

  // ==================== 2. SELECIONAR / CONVERSAR / MEMÓRIA ====================
  if (cmd === 'selecionarchar') {
    const char = acharChar(textoArg);
    if (!char) {
      await sock.sendMessage(from, { text: decorarNatal('Selecionar Personagem', 'Informe o nome! Veja os disponíveis em *!listachars* (ex: *!selecionarchar gojo* ou *!selecionarchar luka*)!') }, { quoted: msg });
      return true;
    }
    const selDb = loadDB('cai_ativos_v25', {});
    selDb[unif] = char.id;
    saveDB('cai_ativos_v25', selDb);
    const memDb = loadDB('cai_memorias_v25', {});
    const count = memDb[`solo:${unif}:${char.id}`]?.totalTurnos || 0;

    const card = await gerarCardCharacterAI({ char, respostaTexto: char.saudacao, memCount: count });
    const sent = await sock.sendMessage(from, card ? { image: card, caption: `*${char.nome}:*\n${char.saudacao}\n\n_› Responda esta mensagem ou use !char <texto> para conversar!_` } : { text: `*${char.nome}:* ${char.saudacao}` }, { quoted: msg });
    if (sent?.key?.id) msgIdParaChar.set(sent.key.id, { tipo: 'solo', charId: char.id });
    return true;
  }

  if (cmd === 'pararchar') {
    const selDb = loadDB('cai_ativos_v25', {});
    delete selDb[unif];
    saveDB('cai_ativos_v25', selDb);
    await sock.sendMessage(from, { text: decorarNatal('Chat c.ai Pausado', '✦ Personagem desmarcado (sua memória continua 100% salva para quando voltar!).') }, { quoted: msg });
    return true;
  }

  if (cmd === 'char' || cmd === 'conversarchar') {
    const selDb = loadDB('cai_ativos_v25', {});
    let char = null;
    let msgParaChar = textoArg;

    if (cmd === 'conversarchar') {
      const prim = args[0] || '';
      char = acharChar(prim);
      if (char) {
        msgParaChar = args.slice(1).join(' ').trim();
        selDb[unif] = char.id;
        saveDB('cai_ativos_v25', selDb);
      }
    }
    if (!char && selDb[unif]) char = acharChar(selDb[unif]);
    if (!char) {
      await sock.sendMessage(from, { text: decorarNatal('Escolha um Personagem', 'Selecione primeiro com *!selecionarchar <nome>* ou use *!conversarchar gojo oi!* (lista: *!listachars*).') }, { quoted: msg });
      return true;
    }
    if (!msgParaChar) msgParaChar = 'Oi!';

    const chaveMem = `solo:${unif}:${char.id}`;
    const { resposta, totalTurnos } = await gerarRespostaPersonagemCAI({ char, chaveMem, nomeUsuario: nomeUser, mensagem: msgParaChar });
    const card = await gerarCardCharacterAI({ char, respostaTexto: resposta, memCount: totalTurnos });
    const sent = await sock.sendMessage(from, card ? { image: card, caption: `*${char.nome}:*\n${resposta}` } : { text: `*${char.nome}:*\n${resposta}` }, { quoted: msg });
    if (sent?.key?.id) msgIdParaChar.set(sent.key.id, { tipo: 'solo', charId: char.id });
    return true;
  }

  if (cmd === 'memoriachar' || cmd === 'limparmemoriachar') {
    const selDb = loadDB('cai_ativos_v25', {});
    const char = acharChar(textoArg || selDb[unif] || '');
    if (!char) { await sock.sendMessage(from, { text: decorarNatal('Memória c.ai', 'Informe o personagem! Ex: *!memoriachar luka*') }, { quoted: msg }); return true; }
    const memDb = loadDB('cai_memorias_v25', {});
    const chave = `solo:${unif}:${char.id}`;
    if (cmd === 'limparmemoriachar') {
      delete memDb[chave];
      saveDB('cai_memorias_v25', memDb);
      await sock.sendMessage(from, { text: decorarNatal('Memória Zerada', `✦ A memória da conversa com *${char.nome}* foi reiniciada do zero!`) }, { quoted: msg });
      return true;
    }
    const mem = memDb[chave];
    const fatos = (mem?.fatosLongoPrazo || []).map((f, i) => `${i + 1}. ${f}`).join('\n') || 'Nenhum marco salvo ainda.';
    await sock.sendMessage(from, { text: decorarNatal(`🧠 Memória de ${char.nome}`, `◈ *Turnos lembrados:* ${mem?.totalTurnos || 0}\n◈ *Fatos permanentes salvos:*\n${fatos}`) }, { quoted: msg });
    return true;
  }

  // ==================== 3. SALAS EM GRUPO (GROUP CHAT COM VÁRIAS IAs JUNTAS!) ====================
  if (['salachar', 'salafalar', 'salalista', 'salaparar'].includes(cmd)) {
    const salasDb = loadDB('cai_salas_v25', {});
    if (!salasDb[from]) salasDb[from] = {};

    if (cmd === 'salalista') {
      const lista = Object.values(salasDb[from]);
      const txt = lista.length
        ? lista.map((s, i) => `${i + 1}. 👥 *${s.nome}* (\`${s.id}\`) — Personagens: ${s.chars.join(', ')}`).join('\n')
        : '◈ Nenhuma sala c.ai ativa neste grupo! Crie com *!salachar criar SalaTeste | luka, gojo | Baile*!';
      await sock.sendMessage(from, { text: decorarNatal('👥 Salas Character.AI do Grupo', txt) }, { quoted: msg });
      return true;
    }

    if (cmd === 'salaparar') {
      salasDb[from] = {};
      saveDB('cai_salas_v25', salasDb);
      await sock.sendMessage(from, { text: decorarNatal('Salas Encerradas', '✦ Todas as salas c.ai deste grupo foram fechadas.') }, { quoted: msg });
      return true;
    }

    if (cmd === 'salafalar') {
      const salas = Object.values(salasDb[from]);
      if (!salas.length) {
        await sock.sendMessage(from, { text: decorarNatal('Sala c.ai', 'Crie uma sala primeiro: *!salachar criar Cafeteria | luka, gojo | Conversa de tarde*') }, { quoted: msg });
        return true;
      }
      const salaAtiva = salas[salas.length - 1];
      if (!textoArg) { await sock.sendMessage(from, { text: decorarNatal('Falar na Sala', 'Digite sua mensagem! Ex: *!salafalar E aí pessoal, qual o plano hoje?*') }, { quoted: msg }); return true; }
      await executarTurnoSalaCAI(sock, from, msg, sender, nomeUser, salaAtiva.id, textoArg);
      return true;
    }

    const sub = (args[0] || '').toLowerCase();
    const resto = args.slice(1).join(' ').trim();
    if (sub === 'criar') {
      const [nomeSala, charsRaw, cenario] = resto.split('|').map(x => x.trim());
      if (!nomeSala || !charsRaw) {
        await sock.sendMessage(from, { text: decorarNatal('Criar Sala em Grupo c.ai', 'Use: *!salachar criar NomeDaSala | char1, char2 | Cenário (opcional)*\n› Ex: *!salachar criar Noite de Jogos | luka, gojo, amiga | Competição de videogame*') }, { quoted: msg });
        return true;
      }
      const charsIds = charsRaw.split(/[,;]+/).map(x => acharChar(x.trim())?.id).filter(Boolean).slice(0, 3);
      if (charsIds.length < 1) {
        await sock.sendMessage(from, { text: decorarNatal('Personagens Inválidos', '◈ Nenhum dos personagens informados foi encontrado! Veja os nomes em *!listachars*.') }, { quoted: msg });
        return true;
      }
      const sid = normId(nomeSala) || `sala${Date.now()}`;
      salasDb[from][sid] = { id: sid, nome: nomeSala.slice(0, 32), chars: charsIds, cenario: (cenario || 'Encontro em grupo').slice(0, 120), criadaPor: nomeUser };
      saveDB('cai_salas_v25', salasDb);
      await sock.sendMessage(from, {
        text: decorarNatal(`👥 Sala c.ai Criada · ${nomeSala}`, `🎭 *Personagens na sala:* ${charsIds.map(id => acharChar(id)?.nome || id).join(', ')}\n🌌 *Cenário:* ${salasDb[from][sid].cenario}\n\n› Fale com todos usando *!salafalar <sua mensagem>* (depois basta responder as mensagens deles)!`)
      }, { quoted: msg });
      return true;
    }

    if (sub === 'falar' && resto) {
      const salas = Object.values(salasDb[from]);
      if (salas.length) {
        await executarTurnoSalaCAI(sock, from, msg, sender, nomeUser, salas[salas.length - 1].id, resto);
        return true;
      }
    }

    await sock.sendMessage(from, { text: decorarNatal('Salas c.ai em Grupo', 'Use *!salachar criar Nome | luka, gojo | Cenário* e depois *!salafalar <mensagem>*!') }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = {
  handleCharacterAIV25,
  detectarRespostaDiretaCharacterAI,
  ALL_CAI_V25_COMMANDS
};
