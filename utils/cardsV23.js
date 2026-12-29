const { getViperSunBgLayerSvg } = require('./vipersunBgs');
const fs = require('fs');
const { esc, escRich, fontSizeRichAuto, FONT_STACK, normalizarTextoSvg, svgToPng, bufferToDataUri, urlToDataUri, fontSizeAuto } = require('./graphics');
const { prepararEmojisTexto, renderLinhaColoridaSvg, FONT_CLEAN, sanitizarTextoParaSvg, cortarSeguro } = require('./emojiEngine');
const { getGroupSettings, TEMAS_CARDS_GRUPO } = require('./groupConfig');
const { limparLidsEmTexto } = require('./jidResolver');

function wrapSvg(text, maxChars = 48, maxLines = 12) {
  const out = [];
  for (const par of String(text || '').replace(/\r/g, '').split('\n')) {
    const pClean = par.trim();
    if (!pClean) continue;
    const words = pClean.split(/\s+/).filter(Boolean);
    let cur = '';
    for (const w of words) {
      const cand = cur ? `${cur} ${w}` : w;
      if ([...cand].length <= maxChars) cur = cand;
      else {
        if (cur) out.push(cur);
        cur = [...w].slice(0, maxChars).join('');
        if (out.length >= maxLines) break;
      }
    }
    if (cur && out.length < maxLines) out.push(cur);
    if (out.length >= maxLines) break;
  }
  return out.length ? out.slice(0, maxLines) : [''];
}

function barraV23(x, y, w, h, pct, cor = '#48f5c7', bg = '#1e293b') {
  const c = Math.max(0, Math.min(100, Number(pct) || 0));
  const fw = c > 0 ? Math.max(h, Math.round((w * c) / 100)) : 0;
  const r = Math.round(h / 2);
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${bg}" />${fw > 0 ? `<rect x="${x}" y="${y}" width="${fw}" height="${h}" rx="${r}" fill="${cor}" />` : ''}`;
}

/**
 * 1. MOTOR UNIVERSAL DE CARDS (Transforma automaticamente qualquer comando de texto em Card Gráfico HD!)
 */
/**
 * DETECTOR INTELIGENTE DE TEMA POR COMANDO (12 estilos visuais exclusivos — NUNCA mais cards simples!)
 */
function detectarTemaDoComando(cmdRaw = '', titulo = '') {
  const c = String(cmdRaw || titulo || '').toLowerCase().replace(/^!/, '').trim();

  // 1. Moderação, Warn, Advertência, Segurança & Blacklist
  if (/^(warn|remwarn|verwarns|listawarns|adv|advoff|remadv|advertir|ban|unban|mute|unmute|desmutar|lockdown|unlockdown|black|unblack|raid|anti|emergencia|bloquearentrada|liberardominio|bloqueardominio|soadm|fechar|abrir|proibir|figban|figadv|figdel|minhaspunicoes|desbloquear|liberar)/.test(c)) {
    return { c1: '#1d0509', c2: '#3b0912', acc: '#f43f5e', acc2: '#facc15', selo: 'MODERAÇÃO & ESCUDO', icone: '🛡️', ring: '#fb7185' };
  }
  // 2. Economia, Golds, Banco, Bolsa, Cassino, Loja & Carreira
  if (/^(dep|sacar|pix|carteira|banco|golds|trabalhar|diario|bolsa|commodities|logistica|sociedade|organizacao|financiamento|loja|comprar|vender|inventario|reliquia|tigrinho|bicho|foguetinho|rifa|loteria|raspadinha|carreira|rg|criarrg|consultarcpf|patrimonio|score|freelance|uber|streamer|showacustico|emprestimo|pagardivida|investir|abatedouro|mercado|futebol|assinar|campeonatos|turfe|crime|roubar|hackear|assalto|golpe|contrabando|presos|subornar|x1)/.test(c)) {
    return { c1: '#141004', c2: '#2e2206', acc: '#facc15', acc2: '#4ade80', selo: 'ECONOMIA & GOLDS VIP', icone: '🪙', ring: '#fde047' };
  }
  // 3. Prefeitura, Eleições & Gestão Pública
  if (/^(prefeitura|criareleicao|candidatar|votar|encerrareleicao|caixa|doarcaixa|construir|nomear|demitir|perdoar|soltar|bloquear|inflacao|deflacao|pedagio|feriado|estadositio|festapublica|multar|imposto|beneficio|lei|anunciar|sabotar|milicia|desviar|impeachment|votarimp|decreto)/.test(c)) {
    return { c1: '#07122b', c2: '#172554', acc: '#38bdf8', acc2: '#facc15', selo: 'GESTÃO MUNICIPAL', icone: '🏛️', ring: '#60a5fa' };
  }
  // 4. Pokémon & Pets
  if (/^(poke|capturar|pegar|treinar|rtreino|evoluir|pocaoxp|santuario|abandonarpokemon|duelopokemon|doarpokemon|buffs|pet|regpet|delpet|verpet|alimentar|banhar|brincar|dormir|remedio|academia|mutarpet|fossil|torneiopet)/.test(c)) {
    return { c1: '#0a0924', c2: '#1e1b4b', acc: '#22d3ee', acc2: '#facc15', selo: 'ARENA & COMPANHEIROS', icone: '⚡', ring: '#38bdf8' };
  }
  // 5. Miraculous, Kwamis & Intergalactic
  if (/^(kwami|miraculous|kwagatama|akuma|amok|lucky|renunciar|intergalactic|starsearch|gruposilha|mudartema|tema)/.test(c)) {
    return { c1: '#071c24', c2: '#1a1038', acc: '#48f5c7', acc2: '#c084fc', selo: 'UNIVERSO & KWAMIS', icone: '✨', ring: '#48f5c7' };
  }
  // 6. Relacionamento, Tinder, Interações & Brincadeiras
  if (/^(namorar|casar|xavecar|luademel|terminar|divorciar|nossoamor|rankcasal|flores|doces|cartinha|presente|metadinha|relacao|compat|filhote|tinder|rgtinder|meutinder|curtir|socar|abracar|beijar|tapa|tapao|morder|cosquinha|medidor|julgamento|leilao|quemseria|roletarussa|biscoito|horoscopo|fofoca|duelo|desafio|verdade|sn|vab|chance|sorte)/.test(c)) {
    return { c1: '#1c0517', c2: '#3b072e', acc: '#ff2e93', acc2: '#facc15', selo: 'SOCIAL & DIVERSÃO', icone: '💖', ring: '#f472b6' };
  }
  // 7. Inteligência Artificial, GPT, Character.AI & RPG IA
  if (/^(ia|bot|gpt|Viper|grok|gemini|corretor|historia|traduzir|resumir|cai|char|criarchar|salachar|rpgia|rpgacao|tribunal|juiz|debater|sobreviveria|achar|buscarcomando)/.test(c)) {
    return { c1: '#0f0724', c2: '#2e1065', acc: '#c084fc', acc2: '#38bdf8', selo: 'INTELIGÊNCIA ARTIFICIAL', icone: '🤖', ring: '#c084fc' };
  }
  // 8. Downloads, Música, Mídia, Voz & Figurinhas
  if (/^(play|yt|youtube|tiktok|tikmp3|insta|igmp3|pin|twitter|facebook|baixar|video|audio|esquilo|monstro|gigante|robo|demonio|8d|eco|estourado|rapido|lento|reverso|nightcore|slowed|sticker|fig|s|sa|sr|sf|brat|attp|packfig|toimg|tomp3|tomp4|pixelart|desenho|cyberpunk|vaporwave|termico|polaroid|wasted|jail|triggered)/.test(c)) {
    return { c1: '#190316', c2: '#2f072a', acc: '#ec4899', acc2: '#38bdf8', selo: 'ESTÚDIO DE MÍDIA', icone: '🎧', ring: '#f472b6' };
  }
  // 9. Fazenda & Natureza
  if (/^(fazenda|plantar|regar|colher|topfazenda|delfazenda)/.test(c)) {
    return { c1: '#051f14', c2: '#0b3b24', acc: '#4ade80', acc2: '#facc15', selo: 'FAZENDA & COLHEITA', icone: '🌱', ring: '#4ade80' };
  }
  // 10. Redes Sociais, Perfil & Level
  if (/^(tweet|seguir|deixardeseguir|setnome|setbio|setarroba|setbanner|setavatar|setdestaques|setcategoria|setverificado|timeline|dm|perfil|level|rank|top|afk)/.test(c)) {
    return { c1: '#061224', c2: '#0f2942', acc: '#38bdf8', acc2: '#48f5c7', selo: 'REDES & PERFIL', icone: '🌐', ring: '#38bdf8' };
  }
  // 11. Natal, Inverno, Neve & Ano Novo
  if (/^(natal|papainoel|gorro|bengala|biscoito|arvore|enfeitar|neve|treno|renas|ceia|panetone|presente|amigosecreto|duende|bolaneve|boneco|guirlanda|sinos|chocolate|meia|estrela|lareira|vespera|brinde|carta|pisca|pave|rabanada|noitefeliz|jingle|floco|oficina|embrulho|pinheiro|anjo|fogueira|doce|pingente|coral|placaneve|statusnatal|roletanatalina|virada|fogos|meta_2027)/.test(c)) {
    return { c1: '#23060e', c2: '#07281e', acc: '#fde047', acc2: '#f43f5e', selo: 'EDIÇÃO DE NATAL 🎄', icone: '🎄', ring: '#facc15' };
  }
  // 12. Jogos, Arcade, Quiz, Anagrama, Xadrez & Esportes
  if (/^(jogo|arcade|velha|connect|damas|xadrez|batalhanaval|reversi|campo|2048|sudoku|viperdash|sonic|pong|airhockey|snake|dino|flappy|breakout|space|tetris|penalti|labirinto|caboguerra|clicker|reacao|simon|digitacao|ppt|gartic|termo|quiz|anagrama|matduelo|blackjack|21|bandeira|forca|falta|baterfalta|chute|basquete|saque|volei|skate|surf|boliche|tiro|boxe|corrida|golfe|natacao|ciclismo|sinuca|pingpong|escalada|parkour|dardos|poker|truco|uno|pacviper|neonjump|dodge|wordchain|aimtrainer|towerstack|guitarviper)/.test(c)) {
    return { c1: '#041224', c2: '#130b2e', acc: '#38bdf8', acc2: '#48f5c7', selo: 'ARCADE & JOGOS', icone: '🎮', ring: '#38bdf8' };
  }
  // 13. Voz IA, Dublagem & Música
  if (/^(voz|dublar|labs|elevenlabs|listavozes|traduzirvoz|musica|acorde|ritmo|show|solo|vinil|playlist|cifra|letra|lastfm|spotify)/.test(c)) {
    return { c1: '#061a26', c2: '#1d0d30', acc: '#48f5c7', acc2: '#f472b6', selo: 'ESTÚDIO VOZ & MÚSICA', icone: '🎙️', ring: '#48f5c7' };
  }
  // 14. Stalkers, Buscas Web & Minecraft
  if (/^(stalk|ffstalk|ttstalk|igstalk|ytstalk|ghstalk|mcstalk|mcchat|chatmc|minechat|busca|wiki|personageminfo|cep|clima|dicionario|definir|resumirlink)/.test(c)) {
    return { c1: '#04191e', c2: '#092b36', acc: '#22d3ee', acc2: '#4ade80', selo: 'BUSCA & STALKER PRO', icone: '🔎', ring: '#22d3ee' };
  }
  // 15. Estudos, Ciência, Espaço & Utilidades
  if (/^(mat_|fis_|qui_|bio_|hist_|geo_|port_|ing_|esp_|fra_|jap_|calc|senhaforte|foco|pausa|beberagua|alongar|postura|respirar|meta|checklist|dica|planeta|cosmos|robo|enigma|logica|paradoxo)/.test(c)) {
    return { c1: '#061426', c2: '#0c2740', acc: '#60a5fa', acc2: '#fde047', selo: 'ESTUDOS & CIÊNCIA', icone: '📚', ring: '#60a5fa' };
  }
  // 16. RPG Geral, Fantasia & Aventura
  if (/^(rpg|ilha|apocalipse|bunker|selva|antartida|vulcao|espaco|submarino|piramide|mansao|alcatraz|mina|safari|naufragio|deserto|laboratorio|gladiador|espada|paintball|laser|sumo|katana|mago|cyber|mecha|tanque|navio|cauboi|ninja|viking|dragon)/.test(c)) {
    return { c1: '#150824', c2: '#260d36', acc: '#c084fc', acc2: '#facc15', selo: 'AVENTURA & RPG', icone: '⚔️', ring: '#c084fc' };
  }
  let _eDef = 'vipersun';
  try { _eDef = require('./natal').getTemaAtivoChat() || 'vipersun'; } catch {}
  if (_eDef === 'natal') return { c1: '#051a1e', c2: '#142624', acc: '#48f5c7', acc2: '#fde047', selo: 'VIPERBOT NATAL', icone: '🎄', ring: '#48f5c7' };
  if (_eDef === 'viperion') return { c1: '#051622', c2: '#0f4c5c', acc: '#48f5c7', acc2: '#22d3ee', selo: 'VIPERBOT VIPERION', icone: '🐍', ring: '#48f5c7' };
  return { c1: '#431407', c2: '#c2410c', acc: '#facc15', acc2: '#fb923c', selo: 'VIPERSUN TROPICAL', icone: '☀️', ring: '#facc15' };
}

function resolverCoresCardGrupo(chatJid, cor1, cor2, accent, categoria, cmdName = '') {
  const temaCmd = detectarTemaDoComando(cmdName, categoria);
  let catFinal = temaCmd.selo;
  if (chatJid) {
    try {
      const { pers } = getGroupSettings(chatJid);
      if (pers.nomeCasa) catFinal = `${pers.nomeCasa} · ${temaCmd.selo}`;
    } catch {}
  }
  return {
    c1: cor1 || temaCmd.c1,
    c2: cor2 || temaCmd.c2,
    acc: accent || temaCmd.acc,
    acc2: temaCmd.acc2,
    ring: temaCmd.ring,
    icone: temaCmd.icone,
    catFinal
  };
}

/**
 * GERADOR UNIVERSAL DE CARDS TEMÁTICOS PREMIUM v34!
 * Inclui: Foto de perfil circular c/ anel neon duplo, moldura chanfrada cyberpunk,
 * ícone/tema exclusivo por categoria, linhas estruturadas em blocos escuros e barra de progresso automática!
 */
function gerarCardUniversalAuto({
  cmd = '',
  titulo = 'ViperBot v34',
  corpo = '',
  categoria = 'VIPERBOT',
  cor1 = '',
  cor2 = '',
  accent = '',
  chatJid = null,
  avatarUri = null,
  nomeUsuario = ''
}) {
  const { c1, c2, acc, acc2, ring, icone, catFinal } = resolverCoresCardGrupo(chatJid, cor1, cor2, accent, categoria, cmd || titulo);

  const linhasRaw = limparLidsEmTexto(String(corpo || ''))
    .split('\n')
    .map(l => sanitizarTextoParaSvg(l.replace(/^(?:[>«│|]+|ꐎꐎ\s*(?:❄️|☾|✦|🎀|🌸|🌌)?\s*︵͡⌒\s*﹗|ꫂ᷼\s*♱ᩙ\s*࡙\s*(?:🎅|🎄|🕯️⃞|✦)?)\s*/gu, '').trim()))
    .filter(l => {
      if (!l) return false;
      if (/^[╭╰╔╚╟─═─━★✦✧◈♪❄❖୨ৎ𓂃🌸🦋⚡♛°༄♡∞⏤͟͟͞͞༺༻ꫂ᷼♱ᩙ࡙\s]+$/.test(l)) return false;
      if (/^⏤͟͟͞͞༺|^╭─|^୨୧\s*𓂃|^͝\s*⏝/.test(l)) return false;
      if (/^_?(?:ViperBot|Intergalactic|Bot\s)/i.test(l) && l.length <= 28) return false;
      if (/©/.test(l)) return false;
      if (/^\([\s\S]{1,16}\)\s*$/.test(l)) return false;
      return true;
    });

  // Extrai o título bonito da 1ª linha (evita duplicação como `!WARN` + `✦ Warn Registrado`!)
  let titExtraido = titulo;
  if (linhasRaw.length > 1) {
    const l0 = linhasRaw[0].replace(/[*_~`]/g, '').trim();
    if (l0.length >= 3 && l0.length <= 44 && !l0.includes(':')) {
      titExtraido = sanitizarTextoParaSvg(l0.replace(/^(?:[✦✧★◈♪❖⚡]|\p{Extended_Pictographic}\uFE0F?)+\s*/gu, '').trim()) || titulo;
      linhasRaw.shift();
    }
  }

  const titFinal = limparLidsEmTexto(titExtraido || titulo || 'ViperBot').replace(/[*_~`]/g, '').trim();
  const corpoLimpo = linhasRaw.join('\n').replace(/[*_~`]/g, '');

  // Detecta automaticamente fração (ex: "1 / 3", "8/10") ou porcentagem (ex: "85%") para desenhar barra visual!
  let progressInfo = null;
  const mFrac = corpoLimpo.match(/\b(\d{1,3})\s*\/\s*(\d{1,3})\b/);
  const mPct = corpoLimpo.match(/\b(\d{1,3})%/);
  if (mFrac) {
    const num = Number(mFrac[1]), den = Number(mFrac[2]);
    if (den > 0 && den <= 100 && num <= den) {
      progressInfo = { pct: Math.round((num / den) * 100), label: `${num} / ${den}` };
    }
  } else if (mPct) {
    const pct = Number(mPct[1]);
    if (pct >= 0 && pct <= 100) progressInfo = { pct, label: `${pct}%` };
  }

  const wrapped = wrapSvg(corpoLimpo, 48, 12);
  const w = 1020;
  const hasBar = Boolean(progressInfo);
  const bodyBlockH = Math.max(176, wrapped.length * 36 + (hasBar ? 68 : 26));
  const h = Math.max(390, Math.min(860, 178 + bodyBlockH + 46));

  // Avatar circular à esquerda com anel duplo neon!
  const avCx = 122, avCy = 152, avR = 68;
  const alphaMatch = String(nomeUsuario || titFinal || 'V').match(/[A-Za-zÀ-ÿ0-9]/);
  const initChar = escRich((alphaMatch ? alphaMatch[0] : 'V').toUpperCase());
  const avSvg = avatarUri
    ? `<image href="${avatarUri}" x="${avCx - avR}" y="${avCy - avR}" width="${avR * 2}" height="${avR * 2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#uAvClip)" />`
    : `<circle cx="${avCx}" cy="${avCy}" r="${avR}" fill="${c2}" />
       <text x="${avCx}" y="${avCy + 26}" text-anchor="middle" fill="${acc}" font-family="${FONT_CLEAN}" font-size="60" font-weight="bold">${initChar}</text>`;

  const cmdBadgeTxt = cmd ? `!${String(cmd).toUpperCase().slice(0, 18)}` : 'VIPERBOT';
  const titSize = fontSizeRichAuto(titFinal, 34, 24, 22);
  const titRen = renderLinhaColoridaSvg({ texto: cortarSeguro(titFinal, 34), x: 234, y: 118, fontSize: titSize, fill: '#ffffff', fontWeight: 'bold' });
  const userTagRen = nomeUsuario
    ? renderLinhaColoridaSvg({ texto: cortarSeguro(sanitizarTextoParaSvg(nomeUsuario), 16), x: avCx, y: avCy + avR + 30, fontSize: 16, fill: '#e2e8f0', fontWeight: 'bold', anchor: 'middle' })
    : { svg: '' };

  // Render linhas estruturadas: linhas `Chave: Valor` recebem destaque com label colorido!
  const startBodyY = 186;
  const textoSvg = wrapped.map((ln, i) => {
    const y = startBodyY + i * 36;
    const cleanLn = ln.replace(/^[▸•›◈✦★➤]\s*/, '').trim();
    const mKv = cleanLn.match(/^([^:]{2,24}):\s+(.+)$/);
    if (mKv) {
      const kRen = renderLinhaColoridaSvg({ texto: `▸ ${mKv[1]}:`, x: 254, y, fontSize: 19, fill: acc, fontWeight: 'bold' });
      const vX = Math.min(540, 254 + kRen.widthPx + 8);
      const vRen = renderLinhaColoridaSvg({ texto: cortarSeguro(mKv[2], 44), x: vX, y, fontSize: 19, fill: '#f8fafc', fontWeight: 'bold' });
      return `<rect x="242" y="${y - 22}" width="724" height="30" rx="8" fill="#ffffff" fill-opacity="0.045" />${kRen.svg}${vRen.svg}`;
    }
    const isDest = i === 0 || /^[⚠️🚨🎉🏆✅❌✨]/.test(cleanLn);
    return renderLinhaColoridaSvg({
      texto: cleanLn,
      x: 254,
      y,
      fontSize: isDest ? 21 : 19,
      fill: isDest ? '#ffffff' : '#cbd5e1',
      fontWeight: isDest ? 'bold' : 'normal'
    }).svg;
  }).join('\n');

  // Barra de progresso neon automática (quando há X/Y ou %)!
  let barSvg = '';
  if (hasBar) {
    const by = startBodyY + wrapped.length * 36 + 10;
    const bw = 706;
    const fw = Math.max(16, Math.round((bw * progressInfo.pct) / 100));
    barSvg = `
      <text x="254" y="${by}" fill="${acc2}" font-family="${FONT_CLEAN}" font-size="14" font-weight="bold">PROGRESSO / MEDIDOR</text>
      <text x="960" y="${by}" text-anchor="end" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="15" font-weight="bold">${escRich(progressInfo.label)}</text>
      <rect x="254" y="${by + 10}" width="${bw}" height="16" rx="8" fill="#090d16" stroke="#ffffff" stroke-opacity="0.14" />
      <rect x="254" y="${by + 10}" width="${fw}" height="16" rx="8" fill="url(#uBarGrad)" />`;
  }

  // Decorative cyberpunk corner hashes
  const hashes = Array.from({ length: 5 }, (_, i) =>
    `<line x1="${820 + i * 11}" y1="36" x2="${826 + i * 11}" y2="48" stroke="${acc}" stroke-opacity="0.6" stroke-width="2" />`
  ).join('');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="uBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${c1}" />
      <stop offset="100%" stop-color="${c2}" />
    </linearGradient>
    <linearGradient id="uBarGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${acc}" /><stop offset="100%" stop-color="${acc2}" />
    </linearGradient>
    <pattern id="uGrid" width="36" height="36" patternUnits="userSpaceOnUse">
      <path d="M 36 0 L 0 0 0 36" fill="none" stroke="#ffffff" stroke-opacity="0.03" stroke-width="1" />
    </pattern>
    <clipPath id="uAvClip"><circle cx="${avCx}" cy="${avCy}" r="${avR}" /></clipPath>
  </defs>

  <rect width="${w}" height="${h}" fill="url(#uBg)" />
  ${getViperSunBgLayerSvg(w, h, 0.34, 0.56)}
  <rect width="${w}" height="${h}" fill="url(#uGrid)" />
  <circle cx="${w - 80}" cy="70" r="150" fill="${acc}" fill-opacity="0.13" />
  <circle cx="110" cy="${h - 40}" r="140" fill="${acc2}" fill-opacity="0.11" />

  <!-- Outer Chamfered Cyberpunk Neon Border -->
  <polygon points="44,16 976,16 1004,44 1004,${h - 44} 976,${h - 16} 44,${h - 16} 16,${h - 44} 16,44" fill="#050811" fill-opacity="0.58" stroke="${acc}" stroke-width="4" />
  <polygon points="52,26 968,26 992,50 992,${h - 50} 968,${h - 26} 52,${h - 26} 28,${h - 50} 28,50" fill="none" stroke="${acc}" stroke-opacity="0.28" stroke-width="1.4" />
  ${hashes}

  <!-- Left Identity Column (Profile Photo + User Pill + Command Badge) -->
  <rect x="44" y="48" width="156" height="${h - 96}" rx="20" fill="#000000" fill-opacity="0.42" stroke="${acc}" stroke-opacity="0.35" stroke-width="1.5" />
  <circle cx="${avCx}" cy="${avCy}" r="${avR + 7}" fill="none" stroke="${acc2}" stroke-opacity="0.45" stroke-width="2.5" stroke-dasharray="10 6" />
  ${avSvg}
  <circle cx="${avCx}" cy="${avCy}" r="${avR}" fill="none" stroke="${ring}" stroke-width="4.5" />
  ${userTagRen.svg}

  <rect x="58" y="${h - 96}" width="128" height="32" rx="16" fill="${acc}" />
  <text x="${avCx}" y="${h - 75}" text-anchor="middle" fill="#090d16" font-family="${FONT_CLEAN}" font-size="14" font-weight="bold">${escRich(cmdBadgeTxt.slice(0, 14))}</text>

  <!-- Right Header -->
  <rect x="220" y="48" width="760" height="86" rx="18" fill="#000000" fill-opacity="0.48" stroke="${acc}" stroke-opacity="0.45" stroke-width="1.6" />
  ${renderLinhaColoridaSvg({ texto: `${icone} ${catFinal.toUpperCase().slice(0, 40)}`, x: 236, y: 76, fontSize: 15, fill: acc, fontWeight: "bold" }).svg}
  ${titRen.svg}

  <!-- Right Body Box -->
  <rect x="220" y="148" width="760" height="${bodyBlockH}" rx="18" fill="#000000" fill-opacity="0.42" stroke="#ffffff" stroke-opacity="0.12" />
  ${textoSvg}
  ${barSvg}

  <text x="976" y="${h - 32}" text-anchor="end" fill="${acc}" fill-opacity="0.85" font-family="${FONT_CLEAN}" font-size="13" font-weight="bold">${(() => { try { const e = require('./natal').getTemaAtivoChat(); return e === 'natal' ? '✦ VIPERBOT v61 · NATAL EXCLUSIVO' : (e === 'viperion' ? '✦ VIPERBOT v61 · VIPERION EDITION' : '✦ VIPERSUN v61 · NEW ERA TROPICAL'); } catch { return '✦ VIPERSUN v61 · NEW ERA TROPICAL'; } })()}</text>
</svg>`;
  return svgToPng(svg);
}

async function gerarCardUniversalAutoAsync(opts) {
  await prepararEmojisTexto(opts.titulo, opts.corpo, opts.nomeUsuario);
  let avatarUri = null;
  if (opts.avatarBuf) {
    avatarUri = bufferToDataUri(opts.avatarBuf);
  } else if (opts.avatarUrl) {
    avatarUri = await urlToDataUri(opts.avatarUrl);
  }
  return gerarCardUniversalAuto({ ...opts, avatarUri });
}

/**
 * 2. CARD BONITO DO COMANDO !PLAY (Com capa real da música + player!)
 */
async function gerarCardPlayMusica({ titulo = 'Música', canal = 'YouTube / Deezer', duracao = '3:15', thumbnailUrl = null, plataforma = 'VIPER PLAYER HD' }) {
  const w = 960, h = 420;
  const thumbUri = await urlToDataUri(thumbnailUrl);
  const titSize = fontSizeAuto(titulo, 32, 26, 20);

  const coverPart = thumbUri
    ? `<image href="${thumbUri}" x="42" y="54" width="312" height="312" preserveAspectRatio="xMidYMid slice" clip-path="url(#plCov)" />`
    : `<rect x="42" y="54" width="312" height="312" rx="22" fill="#134e4a" />
       <text x="198" y="236" text-anchor="middle" fill="#48f5c7" font-family="${FONT_STACK}" font-size="110">♪</text>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="plBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#05131f" />
      <stop offset="55%" stop-color="#0c3645" />
      <stop offset="100%" stop-color="#1e1b4b" />
    </linearGradient>
    <clipPath id="plCov"><rect x="42" y="54" width="312" height="312" rx="22" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#plBg)" />
  <rect x="14" y="14" width="${w - 28}" height="${h - 28}" rx="24" fill="none" stroke="#48f5c7" stroke-width="4" />
  ${coverPart}
  <rect x="42" y="54" width="312" height="312" rx="22" fill="none" stroke="#48f5c7" stroke-width="3" />

  <text x="386" y="96" fill="#48f5c7" font-family="${FONT_STACK}" font-size="18" font-weight="bold">♪ TOCANDO AGORA · ${esc(plataforma)}</text>
  <text x="386" y="152" fill="#ffffff" font-family="${FONT_STACK}" font-size="${titSize}" font-weight="bold">${esc(titulo.slice(0, 34))}</text>
  <text x="386" y="194" fill="#94a3b8" font-family="${FONT_STACK}" font-size="22">${esc(canal.slice(0, 38))}</text>

  <!-- Progress Bar -->
  ${barraV23(386, 246, 520, 12, 42, '#48f5c7', '#1e293b')}
  <circle cx="604" cy="252" r="10" fill="#ffffff" />
  <text x="386" y="286" fill="#cbd5e1" font-family="${FONT_STACK}" font-size="18">0:00</text>
  <text x="906" y="286" text-anchor="end" fill="#cbd5e1" font-family="${FONT_STACK}" font-size="18">${esc(duracao || 'HD')}</text>

  <!-- Player Controls -->
  <circle cx="646" cy="336" r="32" fill="#48f5c7" />
  <polygon points="638,322 664,336 638,350" fill="#04131c" />
  <polygon points="562,324 584,336 562,348" fill="#cbd5e1" transform="rotate(180 573 336)" />
  <polygon points="710,324 732,336 710,348" fill="#cbd5e1" />
</svg>`;
  return svgToPng(svg);
}

/**
 * 3. CARD JOGO DA VELHA NEON (Idêntico ao visual do print 44: X rosa neon vs O ciano neon!)
 */
async function gerarCardJogoDaVelha({ board = ['','','','','','','','',''], p1Nome = 'Jogador 1', p2Nome = 'Bot', av1Url = null, av2Url = null, turno = 'X', statusTexto = '' }) {
  const w = 1040, h = 620;
  const av1 = await urlToDataUri(av1Url);
  const av2 = await urlToDataUri(av2Url);

  const cellSize = 136, gap = 14;
  const gridX = 304, gridY = 104;
  let cellsSvg = '';
  for (let i = 0; i < 9; i++) {
    const r = Math.floor(i / 3), c = i % 3;
    const cx = gridX + c * (cellSize + gap);
    const cy = gridY + r * (cellSize + gap);
    const val = board[i];
    const strokeCol = val === 'X' ? '#f43f5e' : (val === 'O' ? '#22d3ee' : '#334155');
    cellsSvg += `<rect x="${cx}" y="${cy}" width="${cellSize}" height="${cellSize}" rx="18" fill="#0f172a" stroke="${strokeCol}" stroke-width="${val ? 3.5 : 2}" />`;
    if (val === 'X') {
      cellsSvg += `
        <line x1="${cx+32}" y1="${cy+32}" x2="${cx+cellSize-32}" y2="${cy+cellSize-32}" stroke="#fb7185" stroke-width="14" stroke-linecap="round" />
        <line x1="${cx+cellSize-32}" y1="${cy+32}" x2="${cx+32}" y2="${cy+cellSize-32}" stroke="#fb7185" stroke-width="14" stroke-linecap="round" />`;
    } else if (val === 'O') {
      cellsSvg += `<circle cx="${cx+cellSize/2}" cy="${cy+cellSize/2}" r="42" fill="none" stroke="#22d3ee" stroke-width="14" />`;
    } else {
      cellsSvg += `<text x="${cx+cellSize/2}" y="${cy+cellSize/2+12}" text-anchor="middle" fill="#64748b" font-family="${FONT_STACK}" font-size="36" font-weight="bold">${i + 1}</text>`;
    }
  }

  const av1Part = av1
    ? `<image href="${av1}" x="96" y="148" width="108" height="108" preserveAspectRatio="xMidYMid slice" clip-path="url(#vAv1)" />`
    : `<circle cx="150" cy="202" r="54" fill="#3f1024" /><text x="150" y="220" text-anchor="middle" fill="#fb7185" font-family="${FONT_STACK}" font-size="44" font-weight="bold">${esc((p1Nome || 'X')[0].toUpperCase())}</text>`;
  const av2Part = av2
    ? `<image href="${av2}" x="${w - 204}" y="148" width="108" height="108" preserveAspectRatio="xMidYMid slice" clip-path="url(#vAv2)" />`
    : `<circle cx="${w - 150}" cy="202" r="54" fill="#083344" /><text x="${w - 150}" y="220" text-anchor="middle" fill="#22d3ee" font-family="${FONT_STACK}" font-size="44" font-weight="bold">${esc((p2Nome || 'O')[0].toUpperCase())}</text>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <clipPath id="vAv1"><circle cx="150" cy="202" r="54" /></clipPath>
    <clipPath id="vAv2"><circle cx="${w - 150}" cy="202" r="54" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="#080b12" />
  <rect x="14" y="14" width="${w - 28}" height="${h - 28}" rx="24" fill="#0b101b" stroke="#1e293b" stroke-width="2" />

  <text x="${w/2}" y="54" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="28" font-weight="bold">◈ JOGO DA VELHA ◈</text>
  <text x="${w/2}" y="82" text-anchor="middle" fill="${turno === 'X' ? '#fb7185' : '#22d3ee'}" font-family="${FONT_STACK}" font-size="16" font-weight="bold">${esc(statusTexto || `VEZ DE: ${turno === 'X' ? p1Nome : p2Nome} (${turno})`)}</text>

  <!-- Left Player Card (X) -->
  <rect x="38" y="104" width="224" height="436" rx="20" fill="#12121f" stroke="#f43f5e" stroke-width="${turno === 'X' ? 4 : 1.5}" />
  <rect x="74" y="116" width="152" height="24" rx="12" fill="#f43f5e" />
  <text x="150" y="133" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="13" font-weight="bold">JOGADOR [ X ]</text>
  ${av1Part}
  <circle cx="150" cy="202" r="54" fill="none" stroke="#f43f5e" stroke-width="4" />
  <text x="150" y="294" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="20" font-weight="bold">${esc(p1Nome.slice(0, 15))}</text>
  <text x="150" y="378" text-anchor="middle" fill="#fb7185" font-family="${FONT_STACK}" font-size="68" font-weight="bold">X</text>
  <rect x="78" y="476" width="144" height="36" rx="18" fill="${turno === 'X' ? '#10b981' : '#1e293b'}" />
  <text x="150" y="500" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="14" font-weight="bold">${turno === 'X' ? 'SUA VEZ!' : 'AGUARDANDO'}</text>

  <!-- Center 3x3 Board -->
  ${cellsSvg}

  <!-- Right Player Card (O) -->
  <rect x="${w - 262}" y="104" width="224" height="436" rx="20" fill="#0d1724" stroke="#22d3ee" stroke-width="${turno === 'O' ? 4 : 1.5}" />
  <rect x="${w - 226}" y="116" width="152" height="24" rx="12" fill="#0ea5e9" />
  <text x="${w - 150}" y="133" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="13" font-weight="bold">JOGADOR [ O ]</text>
  ${av2Part}
  <circle cx="${w - 150}" cy="202" r="54" fill="none" stroke="#22d3ee" stroke-width="4" />
  <text x="${w - 150}" y="294" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="20" font-weight="bold">${esc(p2Nome.slice(0, 15))}</text>
  <text x="${w - 150}" y="378" text-anchor="middle" fill="#22d3ee" font-family="${FONT_STACK}" font-size="68" font-weight="bold">O</text>
  <rect x="${w - 222}" y="476" width="144" height="36" rx="18" fill="${turno === 'O' ? '#10b981' : '#1e293b'}" />
  <text x="${w - 150}" y="500" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="14" font-weight="bold">${turno === 'O' ? 'SUA VEZ!' : 'AGUARDANDO'}</text>

  <text x="${w/2}" y="${h - 26}" text-anchor="middle" fill="#94a3b8" font-family="${FONT_STACK}" font-size="15">Digite apenas o número de 1 a 9 no chat para fazer sua jogada!</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 4. CARD PEDRA, PAPEL E TESOURA (!ppt)
 */
function gerarCardPPT({ nome1, esc1, nome2, esc2, resultado, premio = '' }) {
  const w = 940, h = 440;
  const corRes = resultado.includes('VITÓRIA') || resultado.includes('VENCEU') ? '#4ade80' : (resultado.includes('EMPATE') ? '#facc15' : '#f87171');
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="pptBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0f172a" />
      <stop offset="100%" stop-color="#312e81" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#pptBg)" />
  <rect x="14" y="14" width="${w-28}" height="${h-28}" rx="22" fill="none" stroke="${corRes}" stroke-width="4" />
  <text x="${w/2}" y="64" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="28" font-weight="bold">PEDRA • PAPEL • TESOURA</text>

  <rect x="48" y="96" width="350" height="200" rx="18" fill="#000000" fill-opacity="0.45" stroke="#38bdf8" stroke-width="2.5" />
  <text x="223" y="144" text-anchor="middle" fill="#7dd3fc" font-family="${FONT_STACK}" font-size="20" font-weight="bold">${esc(nome1.slice(0, 20))}</text>
  <text x="223" y="232" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="42" font-weight="bold">${esc(esc1.toUpperCase())}</text>

  <circle cx="${w/2}" cy="196" r="40" fill="#f43f5e" stroke="#ffffff" stroke-width="3" />
  <text x="${w/2}" y="209" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="30" font-weight="bold">VS</text>

  <rect x="${w-398}" y="96" width="350" height="200" rx="18" fill="#000000" fill-opacity="0.45" stroke="#c084fc" stroke-width="2.5" />
  <text x="${w-223}" y="144" text-anchor="middle" fill="#e9d5ff" font-family="${FONT_STACK}" font-size="20" font-weight="bold">${esc(nome2.slice(0, 20))}</text>
  <text x="${w-223}" y="232" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="42" font-weight="bold">${esc(esc2.toUpperCase())}</text>

  <rect x="48" y="320" width="${w-96}" height="82" rx="16" fill="#000000" fill-opacity="0.55" stroke="${corRes}" stroke-width="2" />
  <text x="${w/2}" y="358" text-anchor="middle" fill="${corRes}" font-family="${FONT_STACK}" font-size="26" font-weight="bold">${esc(resultado)}</text>
  <text x="${w/2}" y="388" text-anchor="middle" fill="#cbd5e1" font-family="${FONT_STACK}" font-size="16">${esc(premio || 'Jogue de novo com !ppt pedra / papel / tesoura')}</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * 5. CARD WHAT BEATS ROCK GAME (!whatbeatsrock)
 */
function gerarCardWhatBeatsRock({ itemAtual, itemNovo, venceu = true, motivo = '', sequencia = 1, recorde = 1, jogador = '' }) {
  const w = 960, h = 480;
  const cor = venceu ? '#22c55e' : '#ef4444';
  const motLinhas = wrapSvg(motivo, 56, 3);
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="wbrBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#09090b" />
      <stop offset="100%" stop-color="${venceu ? '#052e16' : '#450a0a'}" />
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#wbrBg)" />
  <rect x="14" y="14" width="${w-28}" height="${h-28}" rx="22" fill="none" stroke="${cor}" stroke-width="4" />
  <text x="48" y="60" fill="${cor}" font-family="${FONT_STACK}" font-size="22" font-weight="bold">WHAT BEATS ROCK? · IA JUIZ</text>
  <text x="${w-48}" y="60" text-anchor="end" fill="#fde047" font-family="${FONT_STACK}" font-size="20" font-weight="bold">SEQUÊNCIA: ${sequencia}  |  RECORDE: ${recorde}</text>

  <rect x="48" y="96" width="376" height="148" rx="18" fill="#18181b" stroke="#a1a1aa" stroke-width="2" />
  <text x="236" y="132" text-anchor="middle" fill="#a1a1aa" font-family="${FONT_STACK}" font-size="16">ATUAL NO RINGUE</text>
  <text x="236" y="198" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="${fontSizeAuto(itemAtual, 34, 16, 20)}" font-weight="bold">${esc(itemAtual)}</text>

  <text x="${w/2}" y="182" text-anchor="middle" fill="${cor}" font-family="${FONT_STACK}" font-size="38" font-weight="bold">${venceu ? '«' : '✕'}</text>

  <rect x="${w-424}" y="96" width="376" height="148" rx="18" fill="#18181b" stroke="${cor}" stroke-width="3" />
  <text x="${w-236}" y="132" text-anchor="middle" fill="${cor}" font-family="${FONT_STACK}" font-size="16">DESAFIANTE (${esc(jogador.slice(0, 14))})</text>
  <text x="${w-236}" y="198" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="${fontSizeAuto(itemNovo, 34, 16, 20)}" font-weight="bold">${esc(itemNovo)}</text>

  <rect x="48" y="270" width="${w-96}" height="162" rx="18" fill="#000000" fill-opacity="0.55" stroke="${cor}" stroke-opacity="0.6" stroke-width="2" />
  <text x="${w/2}" y="312" text-anchor="middle" fill="${cor}" font-family="${FONT_STACK}" font-size="25" font-weight="bold">${venceu ? `${esc(itemNovo)} VENCE ${esc(itemAtual)}!` : `${esc(itemNovo)} PERDEU PARA ${esc(itemAtual)}!`}</text>
  ${motLinhas.map((ln, idx) => `<text x="${w/2}" y="${350 + idx * 28}" text-anchor="middle" fill="#e2e8f0" font-family="${FONT_STACK}" font-size="18">${esc(ln)}</text>`).join('')}
</svg>`;
  return svgToPng(svg);
}

/**
 * 6. CARD POKÉDEX NACIONAL (Idêntico ao visual do print 45!)
 */
async function gerarCardPokedex({ treinador, avatarUrl = null, capturados = 0, total = 151, vistos = 0, shinies = 0, melhorPoke = null, pagina = 1, totalPags = 6 }) {
  const w = 1040, h = 580;
  const avUri = await urlToDataUri(avatarUrl);
  const pct = ((capturados / (total || 1)) * 100).toFixed(1);
  const pokeImgUri = melhorPoke?.sprite ? await urlToDataUri(melhorPoke.sprite) : null;

  const avPart = avUri
    ? `<image href="${avUri}" x="52" y="102" width="76" height="76" preserveAspectRatio="xMidYMid slice" clip-path="url(#pkAv)" />`
    : `<circle cx="90" cy="140" r="38" fill="#1e293b" /><text x="90" y="152" text-anchor="middle" fill="#38bdf8" font-family="${FONT_STACK}" font-size="30" font-weight="bold">${esc((treinador || 'T')[0].toUpperCase())}</text>`;

  const pokePart = pokeImgUri
    ? `<image href="${pokeImgUri}" x="680" y="148" width="210" height="210" preserveAspectRatio="xMidYMid meet" />`
    : `<circle cx="785" cy="252" r="78" fill="#1e293b" stroke="#facc15" stroke-width="4" /><text x="785" y="272" text-anchor="middle" fill="#facc15" font-family="${FONT_STACK}" font-size="52" font-weight="bold">⚡</text>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <clipPath id="pkAv"><circle cx="90" cy="140" r="38" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="#0c101b" />
  <!-- Red Pokédex Top Bar -->
  <rect width="${w}" height="74" fill="#b91c1c" />
  <circle cx="48" cy="37" r="22" fill="#38bdf8" stroke="#ffffff" stroke-width="4" />
  <circle cx="92" cy="26" r="6" fill="#ef4444" /><circle cx="110" cy="26" r="6" fill="#facc15" /><circle cx="128" cy="26" r="6" fill="#4ade80" />
  <text x="156" y="45" fill="#ffffff" font-family="${FONT_STACK}" font-size="26" font-weight="bold">POKÉDEX NACIONAL</text>
  <rect x="${w - 204}" y="18" width="174" height="38" rx="19" fill="#7f1d1d" stroke="#fca5a5" />
  <text x="${w - 117}" y="43" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="16" font-weight="bold">PÁG ${pagina} / ${totalPags}</text>

  <!-- Left Panel (Trainer Progress) -->
  <rect x="30" y="92" width="520" height="440" rx="18" fill="#111827" stroke="#1e3a8a" stroke-width="2" />
  ${avPart}
  <circle cx="90" cy="140" r="38" fill="none" stroke="#38bdf8" stroke-width="3" />
  <text x="144" y="134" fill="#ffffff" font-family="${FONT_STACK}" font-size="24" font-weight="bold">${esc(treinador.slice(0, 22))}</text>
  <text x="144" y="162" fill="#94a3b8" font-family="${FONT_STACK}" font-size="16">Treinador Oficial · Comunidade</text>

  <text x="52" y="216" fill="#94a3b8" font-family="${FONT_STACK}" font-size="15" font-weight="bold">PROGRESSO GERAL DO TREINADOR</text>
  <text x="52" y="256" fill="#ffffff" font-family="${FONT_STACK}" font-size="30" font-weight="bold">${capturados} <tspan fill="#64748b" font-size="20">/ ${total}</tspan></text>
  <text x="524" y="256" text-anchor="end" fill="#38bdf8" font-family="${FONT_STACK}" font-size="28" font-weight="bold">${pct}%</text>
  ${barraV23(52, 272, 472, 16, Number(pct), '#38bdf8', '#1f2937')}

  <!-- 4 Stat Boxes -->
  <rect x="52" y="314" width="110" height="84" rx="12" fill="#0f172a" stroke="#10b981" />
  <text x="107" y="340" text-anchor="middle" fill="#6ee7b7" font-family="${FONT_STACK}" font-size="12" font-weight="bold">CAPTURADOS</text>
  <text x="107" y="380" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="26" font-weight="bold">${capturados}</text>

  <rect x="172" y="314" width="110" height="84" rx="12" fill="#0f172a" stroke="#ef4444" />
  <text x="227" y="340" text-anchor="middle" fill="#fca5a5" font-family="${FONT_STACK}" font-size="12" font-weight="bold">FALTANDO</text>
  <text x="227" y="380" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="26" font-weight="bold">${Math.max(0, total - capturados)}</text>

  <rect x="292" y="314" width="110" height="84" rx="12" fill="#0f172a" stroke="#38bdf8" />
  <text x="347" y="340" text-anchor="middle" fill="#7dd3fc" font-family="${FONT_STACK}" font-size="12" font-weight="bold">VISTOS</text>
  <text x="347" y="380" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="26" font-weight="bold">${vistos}</text>

  <rect x="412" y="314" width="112" height="84" rx="12" fill="#0f172a" stroke="#facc15" />
  <text x="468" y="340" text-anchor="middle" fill="#fde047" font-family="${FONT_STACK}" font-size="12" font-weight="bold">SHINIES</text>
  <text x="468" y="380" text-anchor="middle" fill="#facc15" font-family="${FONT_STACK}" font-size="26" font-weight="bold">${shinies}</text>

  <text x="52" y="454" fill="#cbd5e1" font-family="${FONT_STACK}" font-size="16">Comandos rápidos: !capturar · !meuspokemons · !treinarpokemon</text>
  <text x="52" y="486" fill="#94a3b8" font-family="${FONT_STACK}" font-size="15">Treino rápido: !repetirtreino (!rtreino) · !pocaoxp · !lojapokemon</text>

  <!-- Right Panel (Best Pokémon Showcase) -->
  <rect x="572" y="92" width="438" height="440" rx="18" fill="#111827" stroke="#facc15" stroke-width="2.5" />
  <rect x="596" y="108" width="390" height="32" rx="12" fill="#ca8a04" />
  <text x="791" y="130" text-anchor="middle" fill="#000000" font-family="${FONT_STACK}" font-size="15" font-weight="bold">★ MELHOR POKÉMON DO TREINADOR ★</text>
  ${pokePart}
  <text x="791" y="394" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="30" font-weight="bold">${esc(melhorPoke ? `${melhorPoke.nome.toUpperCase()}${melhorPoke.shiny ? ' ★' : ''}` : 'NENHUM AINDA')}</text>
  <text x="791" y="426" text-anchor="middle" fill="#facc15" font-family="${FONT_STACK}" font-size="18" font-weight="bold">${melhorPoke ? `NV.${melhorPoke.nivel} · PODER: ${melhorPoke.poder} PTS · ${esc(melhorPoke.tipo)}` : 'Use !capturar quando um Pokémon aparecer!'}</text>

  ${melhorPoke ? `
    <text x="618" y="476" fill="#94a3b8" font-family="${FONT_STACK}" font-size="15">ATK: <tspan fill="#f87171" font-weight="bold">${melhorPoke.atk}</tspan></text>
    <text x="742" y="476" fill="#94a3b8" font-family="${FONT_STACK}" font-size="15">DEF: <tspan fill="#38bdf8" font-weight="bold">${melhorPoke.def}</tspan></text>
    <text x="866" y="476" fill="#94a3b8" font-family="${FONT_STACK}" font-size="15">HP: <tspan fill="#4ade80" font-weight="bold">${melhorPoke.hp}</tspan></text>
  ` : ''}
</svg>`;
  return svgToPng(svg);
}

/**
 * 7. CARD MEME "ATENÇÃO!!!! NÃO DÊ NEM ÁGUA" (Idêntico à imagem anexada 46!)
 */
async function gerarCardNaoDeNemAgua({ nomeAlvo = '', avatarUrl = null, avatarBuf = null }) {
  const w = 740, h = 1020;
  const avUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const cx = 370, cy = 515, r = 205;

  const avPart = avUri
    ? `<image href="${avUri}" x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#naClip)" />`
    : `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#e5e7eb" /><text x="${cx}" y="${cy + 36}" text-anchor="middle" fill="#111111" font-family="${FONT_STACK}" font-size="96" font-weight="bold">${esc((nomeAlvo || '?')[0].toUpperCase())}</text>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <clipPath id="naClip"><circle cx="${cx}" cy="${cy}" r="${r - 12}" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="#ffffff" />
  <rect x="28" y="28" width="${w - 56}" height="${h - 56}" rx="34" fill="#ffffff" stroke="#111111" stroke-width="10" />

  <!-- Red Header -->
  <path d="M 33 62 Q 33 33 62 33 L ${w - 62} 33 Q ${w - 33} 33 ${w - 33} 62 L ${w - 33} 254 L 33 254 Z" fill="#ef0808" />
  <text x="${w / 2}" y="138" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="92" font-weight="bold">ATENÇÃO</text>
  <text x="${w / 2}" y="228" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="88" font-weight="bold">!!!!</text>

  <!-- Photo inside red prohibition circle -->
  ${avPart}
  <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#ef0808" stroke-width="22" />
  <line x1="${cx - 142}" y1="${cy - 142}" x2="${cx + 142}" y2="${cy + 142}" stroke="#ef0808" stroke-width="22" stroke-linecap="round" />

  <!-- Footer text -->
  <text x="${w / 2}" y="828" text-anchor="middle" fill="#09090b" font-family="${FONT_STACK}" font-size="78" font-weight="bold">NÃO DÊ NEM</text>
  <text x="${w / 2}" y="914" text-anchor="middle" fill="#09090b" font-family="${FONT_STACK}" font-size="80" font-weight="bold">ÁGUA</text>
  ${nomeAlvo ? `<text x="${w / 2}" y="968" text-anchor="middle" fill="#ef0808" font-family="${FONT_STACK}" font-size="28" font-weight="bold">ALVO: ${escRich(nomeAlvo.slice(0, 30))}</text>` : ''}
</svg>`;
  return svgToPng(svg);
}

/**
 * 8. PRINT REALISTA: PERFIL DO X / TWITTER MODO ESCURO (Idêntico ao print 41!)
 */
async function gerarPrintPerfilX({
  nome = 'Coelred',
  arroba = '@Coelred',
  bio = 'Vivendo entre música, estrelas e Miraculous',
  nasceu = 'abril 29, 2001',
  entrou = 'novembro 2025',
  seguindo = '55',
  seguidores = '1.2K',
  avatarBuf = null,
  avatarUrl = null,
  bannerBuf = null,
  ultimoPost = null
}) {
  const w = 780, h = ultimoPost ? 1140 : 840;
  const avUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const bnUri = bannerBuf ? bufferToDataUri(bannerBuf) : null;
  const nomeLimpo = normalizarTextoSvg(nome).slice(0, 22);
  const handle = '@' + normalizarTextoSvg(arroba).replace(/^@/, '').slice(0, 24);
  const bioLinhas = wrapSvg(bio, 42, 3);

  const bnPart = bnUri
    ? `<image href="${bnUri}" x="0" y="0" width="${w}" height="240" preserveAspectRatio="xMidYMid slice" />`
    : `<rect width="${w}" height="240" fill="url(#xpBn)" />`;

  const avPart = avUri
    ? `<image href="${avUri}" x="28" y="176" width="132" height="132" preserveAspectRatio="xMidYMid slice" clip-path="url(#xpAv)" />`
    : `<circle cx="94" cy="242" r="66" fill="#1e293b" /><text x="94" y="264" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="52" font-weight="bold">${esc(nomeLimpo[0]?.toUpperCase() || 'U')}</text>`;

  const postPart = ultimoPost ? `
    <line x1="0" y1="792" x2="${w}" y2="792" stroke="#2f3336" stroke-width="1.5" />
    <text x="32" y="838" fill="#ffffff" font-family="${FONT_STACK}" font-size="24" font-weight="bold">${esc(nomeLimpo)} <tspan fill="#71767b" font-weight="normal">${esc(handle)} · agora</tspan></text>
    ${wrapSvg(ultimoPost, 42, 4).map((ln, idx) => `<text x="32" y="${882 + idx * 36}" fill="#e7e9ea" font-family="${FONT_STACK}" font-size="26">${esc(ln)}</text>`).join('')}
  ` : '';

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="xpBn" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0f4c5c" /><stop offset="100%" stop-color="#312e81" />
    </linearGradient>
    <clipPath id="xpAv"><circle cx="94" cy="242" r="66" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="#000000" />
  ${bnPart}
  ${avPart}
  <circle cx="94" cy="242" r="66" fill="none" stroke="#000000" stroke-width="6" />

  <text x="32" y="366" fill="#ffffff" font-family="${FONT_STACK}" font-size="36" font-weight="bold">${esc(nomeLimpo)}</text>
  <text x="32" y="404" fill="#71767b" font-family="${FONT_STACK}" font-size="24">${esc(handle)}</text>
  ${bioLinhas.map((ln, idx) => `<text x="32" y="${456 + idx * 34}" fill="#e7e9ea" font-family="${FONT_STACK}" font-size="24">${esc(ln)}</text>`).join('')}

  <text x="32" y="576" fill="#71767b" font-family="${FONT_STACK}" font-size="22">★ Nasceu em ${esc(nasceu)}</text>
  <text x="32" y="612" fill="#71767b" font-family="${FONT_STACK}" font-size="22">◈ Participa desde ${esc(entrou)}</text>
  <text x="32" y="658" fill="#71767b" font-family="${FONT_STACK}" font-size="23"><tspan fill="#ffffff" font-weight="bold">${esc(seguindo)}</tspan> Seguindo    <tspan fill="#ffffff" font-weight="bold">${esc(seguidores)}</tspan> Seguidores</text>

  <!-- Buttons -->
  <rect x="32" y="688" width="340" height="58" rx="29" fill="#000000" stroke="#536471" stroke-width="2" />
  <text x="202" y="725" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="22" font-weight="bold">Compartilhar</text>
  <rect x="404" y="688" width="340" height="58" rx="29" fill="#000000" stroke="#536471" stroke-width="2" />
  <text x="574" y="725" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="22" font-weight="bold">Editar perfil</text>

  <!-- Tabs -->
  <text x="90" y="782" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="22" font-weight="bold">Posts</text>
  <rect x="36" y="786" width="108" height="4" rx="2" fill="#1d9bf0" />
  <text x="290" y="782" text-anchor="middle" fill="#71767b" font-family="${FONT_STACK}" font-size="22">Respostas</text>
  <text x="510" y="782" text-anchor="middle" fill="#71767b" font-family="${FONT_STACK}" font-size="22">Mídia</text>
  <text x="690" y="782" text-anchor="middle" fill="#71767b" font-family="${FONT_STACK}" font-size="22">Curtidas</text>
  ${postPart}
</svg>`;
  return svgToPng(svg);
}

/**
 * 9. PRINT REALISTA: TWEET DO X COM THREAD DE COMENTÁRIOS (!respondertwitter!)
 */
async function gerarPrintTweetThread({ tweet, comentarios = [] }) {
  const w = 780;
  const avUri = tweet.avatarBuf ? bufferToDataUri(tweet.avatarBuf) : await urlToDataUri(tweet.avatarUrl);
  const fotoUri = tweet.fotoBuf ? bufferToDataUri(tweet.fotoBuf) : null;

  const nomeLimpo = normalizarTextoSvg(tweet.nome || 'Usuário').slice(0, 24);
  const handle = '@' + normalizarTextoSvg(tweet.arroba || nomeLimpo).replace(/^@/, '').slice(0, 26);
  const textoLinhas = wrapSvg(tweet.texto || '', 34, 5);
  const photoY = 166 + textoLinhas.length * 42 + 12;
  const photoH = fotoUri ? 380 : 0;
  const metaY = fotoUri ? (photoY + photoH + 46) : (photoY + 30);

  let yCur = metaY + 76;
  let repliesSvg = '';
  for (let idx = 0; idx < comentarios.slice(-5).length; idx++) {
    const rep = comentarios.slice(-5)[idx];
    const rAv = rep.avatarBuf ? bufferToDataUri(rep.avatarBuf) : await urlToDataUri(rep.avatarUrl);
    const rNome = normalizarTextoSvg(rep.nome || 'Membro').slice(0, 20);
    const rHandle = '@' + normalizarTextoSvg(rep.arroba || rNome).replace(/^@/, '').slice(0, 20);
    const rLinhas = wrapSvg(rep.texto || '', 38, 3);
    const clipId = `repAv${idx}`;

    repliesSvg += `<line x1="28" y1="${yCur - 24}" x2="${w - 28}" y2="${yCur - 24}" stroke="#2f3336" stroke-width="1.2" />`;
    if (rAv) {
      repliesSvg += `<clipPath id="${clipId}"><circle cx="66" cy="${yCur + 22}" r="28" /></clipPath>
        <image href="${rAv}" x="38" y="${yCur - 6}" width="56" height="56" preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})" />`;
    } else {
      repliesSvg += `<circle cx="66" cy="${yCur + 22}" r="28" fill="#1e293b" /><text x="66" y="${yCur + 32}" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="24" font-weight="bold">${esc(rNome[0]?.toUpperCase() || 'U')}</text>`;
    }
    repliesSvg += `<text x="112" y="${yCur + 14}" fill="#ffffff" font-family="${FONT_STACK}" font-size="23" font-weight="bold">${esc(rNome)} <tspan fill="#71767b" font-weight="normal" font-size="20">${esc(rHandle)} · ${esc(rep.tempo || 'agora')}</tspan></text>`;
    repliesSvg += `<text x="112" y="${yCur + 42}" fill="#71767b" font-family="${FONT_STACK}" font-size="18">Respondendo a <tspan fill="#1d9bf0">${esc(handle)}</tspan></text>`;
    rLinhas.forEach((ln, li) => {
      repliesSvg += `<text x="112" y="${yCur + 76 + li * 32}" fill="#e7e9ea" font-family="${FONT_STACK}" font-size="24">${esc(ln)}</text>`;
    });
    yCur += 94 + rLinhas.length * 32;
  }

  const h = Math.max(metaY + 95, yCur + 20);
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs><clipPath id="ttAv"><circle cx="70" cy="68" r="36" /></clipPath></defs>
  <rect width="${w}" height="${h}" fill="#000000" />
  ${avUri
    ? `<image href="${avUri}" x="34" y="32" width="72" height="72" preserveAspectRatio="xMidYMid slice" clip-path="url(#ttAv)" />`
    : `<circle cx="70" cy="68" r="36" fill="#27272a" /><text x="70" y="80" text-anchor="middle" fill="#ffffff" font-family="${FONT_STACK}" font-size="30" font-weight="bold">${esc(nomeLimpo[0]?.toUpperCase() || 'U')}</text>`}
  <text x="122" y="60" fill="#ffffff" font-family="${FONT_STACK}" font-size="28" font-weight="bold">${esc(nomeLimpo)}</text>
  <text x="122" y="94" fill="#71767b" font-family="${FONT_STACK}" font-size="23">${esc(handle)}</text>
  <text x="${w - 40}" y="76" text-anchor="end" fill="#e7e9ea" font-family="${FONT_STACK}" font-size="40" font-weight="bold">X</text>

  ${textoLinhas.map((ln, idx) => `<text x="34" y="${164 + idx * 42}" fill="#e7e9ea" font-family="${FONT_STACK}" font-size="31">${esc(ln)}</text>`).join('')}
  ${fotoUri ? `<clipPath id="ttPh"><rect x="34" y="${photoY}" width="${w - 68}" height="${photoH}" rx="20" /></clipPath><image href="${fotoUri}" x="34" y="${photoY}" width="${w - 68}" height="${photoH}" preserveAspectRatio="xMidYMid slice" clip-path="url(#ttPh)" />` : ''}

  <text x="34" y="${metaY}" fill="#71767b" font-family="${FONT_STACK}" font-size="22">${esc(tweet.horaData || 'Agora')}  ·  <tspan fill="#ffffff" font-weight="bold">${esc(tweet.views || '42K')}</tspan> Views  ·  <tspan fill="#1d9bf0" font-weight="bold">${comentarios.length} respostas</tspan></text>
  ${repliesSvg}
</svg>`;
  return svgToPng(svg);
}

/**
 * 10. CARD FAMÍLIA 2.0 (Moradia Evolutiva & Cofre Familiar!)
 */
async function gerarCardFamiliaV23({ nomeFamilia, moradiaNome, nivel, xpPct, bonusPct, cofre, membrosCount, liderNome, fotoPath = null }) {
  const w = 980, h = 480;
  let fotoUri = null;
  try { if (fotoPath && fs.existsSync(fotoPath)) fotoUri = bufferToDataUri(fs.readFileSync(fotoPath)); } catch {}
  const fmtG = (n) => Number(n || 0).toLocaleString('pt-BR') + ' G';

  const fotoPart = fotoUri
    ? `<image href="${fotoUri}" x="42" y="88" width="256" height="340" preserveAspectRatio="xMidYMid slice" clip-path="url(#famImg)" />`
    : `<rect x="42" y="88" width="256" height="340" rx="20" fill="#1e1b4b" stroke="#f472b6" stroke-width="3" />
       <text x="170" y="256" text-anchor="middle" fill="#f472b6" font-family="${FONT_STACK}" font-size="88">♥</text>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="famBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#170b2b" />
      <stop offset="100%" stop-color="#0f2942" />
    </linearGradient>
    <clipPath id="famImg"><rect x="42" y="88" width="256" height="340" rx="20" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#famBg)" />
  <rect x="14" y="14" width="${w - 28}" height="${h - 28}" rx="22" fill="none" stroke="#f472b6" stroke-width="4" />
  <text x="42" y="60" fill="#f9a8d4" font-family="${FONT_STACK}" font-size="22" font-weight="bold">★ SISTEMA DE FAMÍLIA 2.0 · MORADIA EVOLUTIVA</text>
  ${fotoPart}
  <rect x="326" y="88" width="612" height="340" rx="20" fill="#000000" fill-opacity="0.42" stroke="#f472b6" stroke-opacity="0.45" />
  <text x="352" y="140" fill="#ffffff" font-family="${FONT_STACK}" font-size="34" font-weight="bold">${esc(nomeFamilia.slice(0, 26))}</text>
  <text x="352" y="178" fill="#fde047" font-family="${FONT_STACK}" font-size="22" font-weight="bold">Moradia: ${esc(moradiaNome)} (Nível ${nivel})</text>
  ${barraV23(352, 200, 560, 24, xpPct, '#f472b6', '#1e293b')}
  <text x="352" y="256" fill="#86efac" font-family="${FONT_STACK}" font-size="20" font-weight="bold">Bônus Passivo: +${bonusPct}% no !diario e XP acelerado</text>
  <text x="352" y="302" fill="#38bdf8" font-family="${FONT_STACK}" font-size="24" font-weight="bold">Cofre Familiar: ${esc(fmtG(cofre))}</text>
  <text x="352" y="346" fill="#e2e8f0" font-family="${FONT_STACK}" font-size="18">Líder: ${esc(liderNome.slice(0, 22))}  •  Parentes: ${membrosCount}</text>
  <text x="352" y="396" fill="#94a3b8" font-family="${FONT_STACK}" font-size="15">!cofrefamilia · !depositarfamilia · !almocofamilia · !fotofamilia</text>
</svg>`;
  return svgToPng(svg);
}


/**
 * GERADOR DE 11 PLACAS / CARDS MEME COM A FOTO DO MEMBRO (Estilo !naodenemagua!)
 */
const MEME_TEMPLATES_V26 = {
  procuradovivo:    { topo: 'PROCURADO',       sub: 'VIVO OU SUMIDO',        rodape1: 'RECOMPENSA: 1.000.000 GOLDS', rodape2: 'PERIGOSAMENTE SUMIDO DO CHAT', corTopo: '#7c2d12', corBg: '#fef3c7', corTxt: '#451a03', corBorda: '#92400e', tipo: 'poster' },
  presopolicial:    { topo: 'FICHA POLICIAL',  sub: 'PRESO EM FLAGRANTE',    rodape1: 'CRIME: EXAGERAR NA ZUEIRA',   rodape2: 'FIANÇA NEGADA PELOS ADMS',     corTopo: '#1e293b', corBg: '#f1f5f9', corTxt: '#0f172a', corBorda: '#0f172a', tipo: 'grades' },
  cadeia:           { topo: 'PERIGO MÁXIMO!',  sub: 'SOLTO(A) NO GRUPO',     rodape1: 'NÃO ALIMENTE A ZUEIRA',       rodape2: 'CHAMAR A SEGURANÇA AGORA',     corTopo: '#b91c1c', corBg: '#ffffff', corTxt: '#111111', corBorda: '#dc2626', tipo: 'alerta' },
  passaportevip:    { topo: 'PASSAPORTE VIP',  sub: 'REPÚBLICA DO CAOS',     rodape1: 'VISTO APROVADO 24H',          rodape2: 'CLASSE: LENDA OFICIAL',        corTopo: '#1e3a8a', corBg: '#0f172a', corTxt: '#f8fafc', corBorda: '#facc15', tipo: 'vip' },
  carteirinha:      { topo: 'CARTEIRINHA',     sub: 'MEMBRO OFICIAL VIP',    rodape1: 'STATUS: 100% AUTÊNTICO',      rodape2: 'VÁLIDO EM TODOS OS GRUPOS',    corTopo: '#0f766e', corBg: '#ecfeff', corTxt: '#0f172a', corBorda: '#0d9488', tipo: 'vip' },
  trouxacertificado:{ topo: 'CERTIFICADO',     sub: 'TROUXA OFICIAL 2026',   rodape1: 'ACREDITOU DE NOVO COM LOUVOR',rodape2: 'ASSINADO PELO CONSELHO',       corTopo: '#7e22ce', corBg: '#faf5ff', corTxt: '#3b0764', corBorda: '#a855f7', tipo: 'vip' },
  cancelado:        { topo: 'CANCELADO(A)!!',  sub: 'NOS TRENDING TOPICS',   rodape1: 'TWITTER INTEIRO REVOLTADO',   rodape2: 'FAÇA NOTA DE ESCLARECIMENTO',  corTopo: '#dc2626', corBg: '#09090b', corTxt: '#ffffff', corBorda: '#ef4444', tipo: 'proibido' },
  lenda:            { topo: 'RESPEITA A LENDA',sub: 'PATRIMÔNIO DO GRUPO',   rodape1: 'CARISMA NÍVEL 1000/10',       rodape2: 'ÍCONE ABSOLUTO',               corTopo: '#ca8a04', corBg: '#090d16', corTxt: '#fef08a', corBorda: '#facc15', tipo: 'vip' },
  fofoqueiro:       { topo: 'PLANTÃO FOFOCA',  sub: 'SABE DE TUDO ANTES',    rodape1: 'ALERTA: FOFOQUEIRO(A) MOR',   rodape2: 'JÁ TEM PRINT DE TUDO',         corTopo: '#db2777', corBg: '#fdf2f8', corTxt: '#831843', corBorda: '#ec4899', tipo: 'alerta' },
  sumido:           { topo: 'PROCURA-SE!!',    sub: 'DESAPARECIDO(A)',       rodape1: 'VISTO PELA ÚLTIMA VEZ ONTEM', rodape2: 'SE ACHAR, DEVOLVA PRO CHAT',   corTopo: '#0369a1', corBg: '#f0f9ff', corTxt: '#0c4a6e', corBorda: '#0284c7', tipo: 'poster' }
};

async function gerarCardMemeFotoV26({ tipoCmd, nomeAlvo = 'Membro', motivoExtra = '', avatarUrl = null, avatarBuf = null }) {
  const t = MEME_TEMPLATES_V26[tipoCmd] || MEME_TEMPLATES_V26.procuradovivo;
  await prepararEmojisTexto(nomeAlvo, motivoExtra);
  const w = 740, h = 1020;
  const avUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const cx = 370, cy = 505, r = 200;

  const avPart = avUri
    ? `<image href="${avUri}" x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#mmClip)" />`
    : `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#334155" /><text x="${cx}" y="${cy + 34}" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="92" font-weight="bold">${escRich((nomeAlvo[0] || '?').toUpperCase())}</text>`;

  let overlaySvg = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${t.corBorda}" stroke-width="14" />`;
  if (t.tipo === 'grades') {
    let bars = '';
    for (let bx = cx - 150; bx <= cx + 150; bx += 50) {
      bars += `<line x1="${bx}" y1="${cy - r}" x2="${bx}" y2="${cy + r}" stroke="#0f172a" stroke-width="10" stroke-opacity="0.82" />`;
    }
    overlaySvg = `${bars}<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#0f172a" stroke-width="16" />`;
  } else if (t.tipo === 'proibido') {
    overlaySvg = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#ef4444" stroke-width="20" /><line x1="${cx - 140}" y1="${cy - 140}" x2="${cx + 140}" y2="${cy + 140}" stroke="#ef4444" stroke-width="20" stroke-linecap="round" />`;
  }

  const r1 = motivoExtra ? motivoExtra.slice(0, 34).toUpperCase() : t.rodape1;
  const nomeRen = renderLinhaColoridaSvg({ texto: nomeAlvo.slice(0, 28), x: w / 2, y: 786, fontSize: fontSizeRichAuto(nomeAlvo, 42, 18, 26), fill: t.corTxt, fontWeight: 'bold', anchor: 'middle' });

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs><clipPath id="mmClip"><circle cx="${cx}" cy="${cy}" r="${r}" /></clipPath></defs>
  <rect width="${w}" height="${h}" fill="${t.corBg}" />
  <rect x="24" y="24" width="${w - 48}" height="${h - 48}" rx="34" fill="${t.corBg}" stroke="${t.corBorda}" stroke-width="10" />
  <path d="M 29 58 Q 29 29 58 29 L ${w - 58} 29 Q ${w - 29} 29 ${w - 29} 58 L ${w - 29} 240 L 29 240 Z" fill="${t.corTopo}" />
  <text x="${w / 2}" y="132" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="68" font-weight="bold">${escRich(t.topo)}</text>
  <text x="${w / 2}" y="206" text-anchor="middle" fill="#fde047" font-family="${FONT_CLEAN}" font-size="34" font-weight="bold">${escRich(t.sub)}</text>

  ${avPart}
  ${overlaySvg}

  ${nomeRen.svg}
  <text x="${w / 2}" y="866" text-anchor="middle" fill="${t.corTopo}" font-family="${FONT_CLEAN}" font-size="31" font-weight="bold">${escRich(r1)}</text>
  <text x="${w / 2}" y="922" text-anchor="middle" fill="${t.corTxt}" font-family="${FONT_CLEAN}" font-size="25" font-weight="bold">${escRich(t.rodape2)}</text>
</svg>`;
  return svgToPng(svg);
}

/**
 * CARD CASAL PERFEITO (!casalperfeito @1 @2) COM AS DUAS FOTOS!
 */
async function gerarCardCasalPerfeito({ nome1, nome2, av1Url = null, av2Url = null, pct = 95, frase = '' }) {
  await prepararEmojisTexto(nome1, nome2, frase, '💖✨');
  const w = 940, h = 480;
  const u1 = await urlToDataUri(av1Url);
  const u2 = await urlToDataUri(av2Url);
  const n1 = renderLinhaColoridaSvg({ texto: nome1.slice(0, 18), x: 200, y: 344, fontSize: 24, fill: '#ffffff', fontWeight: 'bold', anchor: 'middle' });
  const n2 = renderLinhaColoridaSvg({ texto: nome2.slice(0, 18), x: w - 200, y: 344, fontSize: 24, fill: '#ffffff', fontWeight: 'bold', anchor: 'middle' });
  const fr = renderLinhaColoridaSvg({ texto: frase.slice(0, 56), x: w / 2, y: 422, fontSize: 21, fill: '#fbcfe8', anchor: 'middle' });

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="cpBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#3b0764" /><stop offset="100%" stop-color="#9d174d" />
    </linearGradient>
    <clipPath id="cp1"><circle cx="200" cy="200" r="98" /></clipPath>
    <clipPath id="cp2"><circle cx="${w - 200}" cy="200" r="98" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#cpBg)" />
  ${getViperSunBgLayerSvg(w, h, 0.4, 0.5)}
  <rect x="14" y="14" width="${w - 28}" height="${h - 28}" rx="26" fill="none" stroke="#f472b6" stroke-width="5" />
  <text x="${w / 2}" y="66" text-anchor="middle" fill="#fbcfe8" font-family="${FONT_CLEAN}" font-size="30" font-weight="bold">♥ COMPATIBILIDADE DO CASAL ♥</text>

  ${u1 ? `<image href="${u1}" x="102" y="102" width="196" height="196" preserveAspectRatio="xMidYMid slice" clip-path="url(#cp1)" />` : `<circle cx="200" cy="200" r="98" fill="#4c1d95" />`}
  <circle cx="200" cy="200" r="98" fill="none" stroke="#f472b6" stroke-width="6" />

  ${u2 ? `<image href="${u2}" x="${w - 298}" y="102" width="196" height="196" preserveAspectRatio="xMidYMid slice" clip-path="url(#cp2)" />` : `<circle cx="${w - 200}" cy="200" r="98" fill="#831843" />`}
  <circle cx="${w - 200}" cy="200" r="98" fill="none" stroke="#f472b6" stroke-width="6" />

  <circle cx="${w / 2}" cy="200" r="64" fill="#ec4899" stroke="#fde047" stroke-width="5" />
  <text x="${w / 2}" y="216" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="42" font-weight="bold">${pct}%</text>

  ${n1.svg}
  ${n2.svg}
  <rect x="48" y="384" width="${w - 96}" height="58" rx="18" fill="#000000" fill-opacity="0.4" />
  ${fr.svg}
</svg>`;
  return svgToPng(svg);
}


/**
 * BANNER CARD DEDICADO PARA TODOS OS MENUS & PAINÉIS ESTRUTURADOS (v35!)
 * Dá um visual cyberpunk neon único para cada categoria (!menuadm, !menugold, !menufig, !quiz, !prefeitura, !carteirapokemon, etc.)!
 */
async function gerarCardBannerMenuV35({ cmd = 'menu', titulo = 'Menu ViperBot', subtitulo = '', totalCmds = 0, chatJid = null, avatarUrl = null, nomeUsuario = '' }) {
  const { c1, c2, acc, acc2, icone, catFinal } = resolverCoresCardGrupo(chatJid, '', '', '', titulo, cmd);
  const titLimpo = limparLidsEmTexto(String(titulo || 'Menu').replace(/[*_~`]/g, '')).trim().slice(0, 34);
  const subLimpo = limparLidsEmTexto(String(subtitulo || 'Todos os comandos organizados por etapa abaixo!').replace(/[*_~`]/g, '')).trim().slice(0, 56);
  const nomeLimpo = limparLidsEmTexto(String(nomeUsuario || '').replace(/[*_~`]/g, '')).trim().slice(0, 18);
  await prepararEmojisTexto(titLimpo, subLimpo, icone, nomeLimpo);
  const avUri = avatarUrl ? await urlToDataUri(avatarUrl) : null;

  const w = 1040, h = 340;
  const titRen = renderLinhaColoridaSvg({ texto: titLimpo, x: 168, y: 150, fontSize: fontSizeRichAuto(titLimpo, 36, 22, 24), fill: '#ffffff', fontWeight: 'bold' });
  const subRen = renderLinhaColoridaSvg({ texto: subLimpo, x: 168, y: 194, fontSize: 18, fill: '#cbd5e1' });
  const iconRen = renderLinhaColoridaSvg({ texto: icone || '🎄', x: 96, y: 170, fontSize: 52, fill: acc, anchor: 'middle' });
  const seloRen = renderLinhaColoridaSvg({ texto: `${catFinal.toUpperCase().slice(0, 34)}`, x: 168, y: 98, fontSize: 15, fill: acc, fontWeight: 'bold' });

  const avBlock = avUri
    ? `<image href="${avUri}" x="${w - 196}" y="76" width="136" height="136" preserveAspectRatio="xMidYMid slice" clip-path="url(#mbAv)" />
       <circle cx="${w - 128}" cy="144" r="70" fill="none" stroke="url(#mbLine)" stroke-width="5" />`
    : `<circle cx="${w - 128}" cy="144" r="68" fill="#09212c" stroke="url(#mbLine)" stroke-width="4" />
       <text x="${w - 128}" y="166" text-anchor="middle" fill="${acc}" font-family="${FONT_CLEAN}" font-size="56" font-weight="bold">${escRich((nomeLimpo[0] || 'V').toUpperCase())}</text>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="mbBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${c1}" /><stop offset="55%" stop-color="${c2}" /><stop offset="100%" stop-color="#041016" />
    </linearGradient>
    <linearGradient id="mbLine" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${acc}" /><stop offset="50%" stop-color="#fde047" /><stop offset="100%" stop-color="${acc2}" />
    </linearGradient>
    <clipPath id="mbAv"><circle cx="${w - 128}" cy="144" r="68" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#mbBg)" />
  ${getViperSunBgLayerSvg(w, h, 0.42, 0.48)}
  <rect x="20" y="20" width="${w - 40}" height="${h - 40}" rx="26" fill="#040c14" fill-opacity="0.62" stroke="url(#mbLine)" stroke-width="3" />

  <circle cx="96" cy="152" r="52" fill="#061822" stroke="${acc}" stroke-width="3" />
  ${iconRen.svg}
  ${seloRen.svg}
  ${titRen.svg}
  ${subRen.svg}

  <rect x="168" y="226" width="248" height="40" rx="20" fill="#07222b" stroke="${acc}" stroke-opacity="0.55" />
  <text x="292" y="252" text-anchor="middle" fill="#fde047" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">★ ${totalCmds ? `${totalCmds} COMANDOS` : 'EDIÇÃO DE NATAL'}</text>

  ${avBlock}
  ${nomeLimpo ? `<text x="${w - 128}" y="246" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="16" font-weight="bold">${escRich(nomeLimpo)}</text>` : ''}
  <text x="${w - 128}" y="272" text-anchor="middle" fill="${acc}" font-family="${FONT_CLEAN}" font-size="12" font-weight="bold">SOLICITADO POR VOCÊ</text>
</svg>`;
  return svgToPng(svg);
}

module.exports = {
  gerarCardUniversalAuto,
  gerarCardUniversalAutoAsync,
  gerarCardBannerMenuV35,
  gerarCardPlayMusica,
  gerarCardJogoDaVelha,
  gerarCardPPT,
  gerarCardWhatBeatsRock,
  gerarCardPokedex,
  gerarCardNaoDeNemAgua,
  gerarCardMemeFotoV26,
  gerarCardCasalPerfeito,
  MEME_TEMPLATES_V26,
  gerarPrintPerfilX,
  gerarPrintTweetThread,
  gerarCardFamiliaV23
};
