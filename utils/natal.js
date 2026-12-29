const { getGroupSettings, getTemaGlobalBot } = require('./groupConfig');
const { limparLidsEmTexto } = require('./jidResolver');

const FONTES = {
  boldItalic: {
    A:'𝑨',B:'𝑩',C:'𝑪',D:'𝑫',E:'𝑬',F:'𝑭',G:'𝑮',H:'𝑯',I:'𝑰',J:'𝑱',K:'𝑲',L:'𝑳',M:'𝑴',
    N:'𝑵',O:'𝑶',P:'𝑷',Q:'𝑸',R:'𝑹',S:'𝑺',T:'𝑻',U:'𝑼',V:'𝑽',W:'𝑾',X:'𝑿',Y:'𝒀',Z:'𝒁',
    a:'𝒂',b:'𝒃',c:'𝒄',d:'𝒅',e:'𝒆',f:'𝒇',g:'𝒈',h:'𝒉',i:'𝒊',j:'𝒋',k:'𝒌',l:'𝒍',m:'𝒎',
    n:'𝒏',o:'𝒐',p:'𝒑',q:'𝒒',r:'𝒓',s:'𝒔',t:'𝒕',u:'𝒖',v:'𝒗',w:'𝒘',x:'𝒙',y:'𝒚',z:'𝒛'
  },
  boldScript: {
    A:'𝓐',B:'𝓑',C:'𝓒',D:'𝓓',E:'𝓔',F:'𝓕',G:'𝓖',H:'𝓗',I:'𝓘',J:'𝓙',K:'𝓚',L:'𝓛',M:'𝓜',
    N:'𝓝',O:'𝓞',P:'𝓟',Q:'𝓠',R:'𝓡',S:'𝓢',T:'𝓣',U:'𝓤',V:'𝓥',W:'𝓦',X:'𝓧',Y:'𝓨',Z:'𝓩',
    a:'𝓪',b:'𝓫',c:'𝓬',d:'𝓭',e:'𝓮',f:'𝓯',g:'𝓰',h:'𝓱',i:'𝓲',j:'𝓳',k:'𝓴',l:'𝓵',m:'𝓶',
    n:'𝓷',o:'𝓸',p:'𝓹',q:'𝓺',r:'𝓻',s:'𝓼',t:'𝓽',u:'𝓾',v:'𝓿',w:'𝔀',x:'𝔁',y:'𝔂',z:'𝔃'
  },
  script: {
    A:'𝒜',B:'ℬ',C:'𝒞',D:'𝒟',E:'ℰ',F:'ℱ',G:'𝒢',H:'ℋ',I:'ℐ',J:'𝒥',K:'𝒦',L:'ℒ',M:'ℳ',
    N:'𝒩',O:'𝒪',P:'𝒫',Q:'𝒬',R:'ℛ',S:'𝒮',T:'𝒯',U:'𝒰',V:'𝒱',W:'𝒲',X:'𝒳',Y:'𝒴',Z:'𝒵',
    a:'𝒶',b:'𝒷',c:'𝒸',d:'𝒹',e:'𝑒',f:'𝒻',g:'𝑔',h:'𝒽',i:'𝒾',j:'𝒿',k:'𝓀',l:'𝓁',m:'𝓂',
    n:'𝓃',o:'𝑜',p:'𝓅',q:'𝓆',r:'𝓇',s:'𝓈',t:'𝓉',u:'𝓊',v:'𝓋',w:'𝓌',x:'𝓍',y:'𝓎',z:'𝓏'
  },
  serifBold: {
    A:'𝐀',B:'𝐁',C:'𝐂',D:'𝐃',E:'𝐄',F:'𝐅',G:'𝐆',H:'𝐇',I:'𝐈',J:'𝐉',K:'𝐊',L:'𝐋',M:'𝐌',
    N:'𝐍',O:'𝐎',P:'𝐏',Q:'𝐐',R:'𝐑',S:'𝐒',T:'𝐓',U:'𝐔',V:'𝐕',W:'𝐖',X:'𝐗',Y:'𝐘',Z:'𝐙',
    a:'𝐚',b:'𝐛',c:'𝐜',d:'𝐝',e:'𝐞',f:'𝐟',g:'𝐠',h:'𝐡',i:'𝐢',j:'𝐣',k:'𝐤',l:'𝐥',m:'𝐦',
    n:'𝐧',o:'𝐨',p:'𝐩',q:'𝐪',r:'𝐫',s:'𝐬',t:'𝐭',u:'𝐮',v:'𝐯',w:'𝐰',x:'𝐱',y:'𝐲',z:'𝐳'
  },
  smallCaps: {
    a:'ᴀ',b:'ʙ',c:'ᴄ',d:'ᴅ',e:'ᴇ',f:'ғ',g:'ɢ',h:'ʜ',i:'ɪ',j:'ᴊ',k:'ᴋ',l:'ʟ',m:'ᴍ',
    n:'ɴ',o:'ᴏ',p:'ᴘ',q:'ǫ',r:'ʀ',s:'s',t:'ᴛ',u:'ᴜ',v:'ᴠ',w:'ᴡ',x:'x',y:'ʏ',z:'ᴢ'
  }
};

const ACENTOS_BASE = {
  'á':'a','à':'a','ã':'a','â':'a','Á':'A','À':'A','Ã':'A','Â':'A',
  'é':'e','ê':'e','É':'E','Ê':'E','í':'i','Í':'I',
  'ó':'o','ô':'o','õ':'o','Ó':'O','Ô':'O','Õ':'O',
  'ú':'u','Ú':'U','ç':'c','Ç':'C'
};

const KAOMOJIS_ERA = {
  vipersun: [
    '( ˘͈ ᵕ ˘͈ )☀️',
    '(｡•̀ᴗ-)✧🌴',
    '(ﾉ◕ヮ◕)ﾉ*:･ﾟ🌺',
    '٩(ˊᗜˋ*)و🍊',
    '(✧ω✧)🌊',
    '♪(´ε｀ )🍹'
  ],
  viperion: [
    '( ˘͈ ᵕ ˘͈ )🐍',
    '(｡•̀ᴗ-)✧🎸',
    '(ﾉ◕ヮ◕)ﾉ*:･ﾟ🩵',
    '٩(ˊᗜˋ*)و🎶',
    '(✧ω✧)🫧',
    '♪(´ε｀ )💎'
  ],
  natal: [
    '( ˘͈ ᵕ ˘͈ )❄️',
    '(｡•̀ᴗ-)✧🎄',
    '(ﾉ◕ヮ◕)ﾉ*:･ﾟ❄️',
    '٩(ˊᗜˋ*)و🍬',
    '(✧ω✧)🍪',
    '♪(´ε｀ )🎅'
  ],
  intergalactic: [
    '( ˘͈ ᵕ ˘͈ )🌌',
    '(｡•̀ᴗ-)✧⭐',
    '(ﾉ◕ヮ◕)ﾉ*:･ﾟ✨',
    '٩(ˊᗜˋ*)و🌙'
  ]
};

const KAOMOJIS = KAOMOJIS_ERA.vipersun;

const MOLDURAS = {
  vipersun:      { topo: '୨୧ 𓂃 ࣪˖ ִֶָ ☀️ 🌴 🍊 ִֶָ ˖ ࣪ 𓂃 ୨୧', cab: 'ꫂ᷼ ♱ᩙ ࡙ 🌺⃞', bullet: 'ꐎꐎ ☀️ ︵͡⌒ ﹗', div: '͝ ⏝ ‿ ︶ 🌊 🌴 🍹 ︶ ‿ ⏝ ͝', marca: '☀️' },
  viper:         { topo: '୨୧ 𓂃 ࣪˖ ִֶָ 🐍 🩵 🎸 ִֶָ ˖ ࣪ 𓂃 ୨୧', cab: 'ꫂ᷼ ♱ᩙ ࡙ 🎶⃞', bullet: 'ꐎꐎ ☾ ︵͡⌒ ﹗', div: '͝ ⏝ ‿ ︶ 🐍 🎸 🫧 ︶ ‿ ⏝ ͝', marca: '🐍' },
  viperion:      { topo: '୨୧ 𓂃 ࣪˖ ִֶָ 🐍 🩵 🎸 ִֶָ ˖ ࣪ 𓂃 ୨୧', cab: 'ꫂ᷼ ♱ᩙ ࡙ 🎶⃞', bullet: 'ꐎꐎ ☾ ︵͡⌒ ﹗', div: '͝ ⏝ ‿ ︶ 🐍 🎸 🫧 ︶ ‿ ⏝ ͝', marca: '🐍' },
  natal:         { topo: '୨୧ 𓂃 ࣪˖ ❄️ 🎄 ❄️ ˖ ࣪ 𓂃 ୨୧',      cab: 'ꫂ᷼ ♱ᩙ ࡙ 🎅',  bullet: 'ꐎꐎ ❄️ ︵͡⌒ ﹗', div: '͝ ⏝ ‿ ︶ 🍬 🍪 ︶ ‿ ⏝ ͝', marca: '🎄' },
  intergalactic: { topo: '୨୧ 𓂃 ࣪˖ ִֶָ 🌌 𓂃 ࣪˖ ִֶָ ୨୧',      cab: 'ꫂ᷼ ♱ᩙ ࡙ ✧',   bullet: 'ꐎꐎ ☾ ︵͡⌒ ﹗', div: '͝ ⏝ ‿ ︶ ᩥ ᩥ ︶ ‿ ⏝ ͝', marca: '🌌' },
  coquette:      { topo: '୨୧ 𓂃 ࣪˖ ִֶָ 🎀 𓂃 ࣪˖ ִֶָ ୨୧',      cab: 'ꫂ᷼ ♱ᩙ ࡙ ♡',   bullet: 'ꐎꐎ ☾ ︵͡⌒ ﹗', div: '͝ ⏝ ‿ ︶ ᩥ ᩥ ︶ ‿ ⏝ ͝', marca: '🎀' },
  dark:          { topo: '୨୧ 𓂃 ࣪˖ ִֶָ 🥀 𓂃 ࣪˖ ִֶָ ୨୧',      cab: 'ꫂ᷼ ♱ᩙ ࡙ 🕯️',  bullet: 'ꐎꐎ ☾ ︵͡⌒ ﹗', div: '͝ ⏝ ‿ ︶ ᩥ ᩥ ︶ ‿ ⏝ ͝', marca: '🥀' },
  paris:         { topo: '୨୧ 𓂃 ࣪˖ ִֶָ ✨ 𓂃 ࣪˖ ִֶָ ୨୧',      cab: 'ꫂ᷼ ♱ᩙ ࡙ 🗼',  bullet: 'ꐎꐎ ☾ ︵͡⌒ ﹗', div: '͝ ⏝ ‿ ︶ ᩥ ᩥ ︶ ‿ ⏝ ͝', marca: '✨' },
  chrysalis:     { topo: '୨୧ 𓂃 ࣪˖ ִֶָ 🦋 𓂃 ࣪˖ ִֶָ ୨୧',      cab: 'ꫂ᷼ ♱ᩙ ࡙ 🦋',  bullet: 'ꐎꐎ ☾ ︵͡⌒ ﹗', div: '͝ ⏝ ‿ ︶ ᩥ ᩥ ︶ ‿ ⏝ ͝', marca: '🦋' },
  sakura:        { topo: '୨୧ 𓂃 ࣪˖ ִֶָ 🌸 𓂃 ࣪˖ ִֶָ ୨୧',      cab: 'ꫂ᷼ ♱ᩙ ࡙ 🌸',  bullet: 'ꐎꐎ ☾ ︵͡⌒ ﹗', div: '͝ ⏝ ‿ ︶ ᩥ ᩥ ︶ ‿ ⏝ ͝', marca: '🌸' },
  cyber:         { topo: '୨୧ 𓂃 ࣪˖ ִֶָ ⚡ 𓂃 ࣪˖ ִֶָ ୨୧',      cab: 'ꫂ᷼ ♱ᩙ ࡙ ⚡',  bullet: 'ꐎꐎ ☾ ︵͡⌒ ﹗', div: '͝ ⏝ ‿ ︶ ᩥ ᩥ ︶ ‿ ⏝ ͝', marca: '⚡' },
  realeza:       { topo: '୨୧ 𓂃 ࣪˖ ִֶָ 👑 𓂃 ࣪˖ ִֶָ ୨୧',      cab: 'ꫂ᷼ ♱ᩙ ࡙ 👑',  bullet: 'ꐎꐎ ☾ ︵͡⌒ ﹗', div: '͝ ⏝ ‿ ︶ ᩥ ᩥ ︶ ‿ ⏝ ͝', marca: '👑' },
  estrela:       { topo: '୨୧ 𓂃 ࣪˖ ִֶָ ⭐ 𓂃 ࣪˖ ִֶָ ୨୧',      cab: 'ꫂ᷼ ♱ᩙ ࡙ ⭐',  bullet: 'ꐎꐎ ☾ ︵͡⌒ ﹗', div: '͝ ⏝ ‿ ︶ ᩥ ᩥ ︶ ‿ ⏝ ͝', marca: '⭐' }
};

let _chatAtual = null;
function setCurrentChat(jid) { _chatAtual = jid || null; }

function getTemaAtivoChat(chatJid = null) {
  const jid = chatJid || _chatAtual;
  if (jid) {
    try {
      const pers = getGroupSettings(jid).pers;
      const t = String(pers?.temaPrincipal || '').toLowerCase();
      if (['vipersun', 'viperion', 'natal', 'intergalactic'].includes(t)) return t;
    } catch {}
  }
  return getTemaGlobalBot();
}

function escolher(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function aplicarFonte(texto, nomeFonte = 'serifBold') {
  const mapa = FONTES[nomeFonte] || FONTES.serifBold;
  return String(texto || '').split('').map(ch => {
    if (mapa[ch]) return mapa[ch];
    const base = ACENTOS_BASE[ch];
    if (base && mapa[base]) return mapa[base];
    return ch;
  }).join('');
}

function paraSmallCaps(texto) {
  return String(texto || '').toLowerCase().split('').map(ch => {
    const base = ACENTOS_BASE[ch] || ch;
    return FONTES.smallCaps[base] || ch;
  }).join('');
}

function estilizarBoldItalic(texto) {
  return aplicarFonte(texto, 'serifBold');
}

function limparEmojisExcesso(str) {
  return String(str || '').replace(/\s+/g, ' ').trim();
}

function kaomojiDaEra(era) {
  const arr = KAOMOJIS_ERA[era] || KAOMOJIS_ERA.vipersun;
  return escolher(arr);
}

function decorarNatal(titulo, corpo, rodapeExtra = '', chatJid = null) {
  const jid = chatJid || _chatAtual;
  const pers = jid ? getGroupSettings(jid).pers : { nomeBot: 'ViperSun', moldura: getTemaGlobalBot(), temaPrincipal: getTemaGlobalBot(), fonteTitulo: 'boldScript' };
  const era = getTemaAtivoChat(jid);
  const moldKey = pers.moldura || (era === 'viperion' ? 'viper' : era);
  const sty = MOLDURAS[moldKey] || MOLDURAS[era] || MOLDURAS.vipersun;

  const tituloLimpo = limparEmojisExcesso(titulo) || pers.nomeBot;
  const tituloEstilizado = aplicarFonte(tituloLimpo, pers.fonteTitulo || 'boldScript');
  const corpoLimpo = limparLidsEmTexto(String(corpo || '').trim());
  const rodapeFinal = rodapeExtra || pers.rodapeExtra || '';
  const nomeBotLimpo = (pers.nomeBot || 'ViperSun').replace(/[·∞✦☀️🎄🐍]/g, '').trim() || 'ViperBot';
  const kao = pers.kaomojiFixo || kaomojiDaEra(era);

  const linhasCorpo = corpoLimpo.split('\n');
  const formatadas = linhasCorpo.map((ln, idx) => {
    const t = ln.trim();
    if (!t) return '';
    if (idx === 0 && !/^[╭╰┃┏┗╔╚▸✦◈•>ꐎꫂ]/.test(t)) return `${sty.bullet} ${t}`;
    return t;
  }).join('\n');

  const partes = [
    sty.topo,
    '',
    `${sty.cab} *${tituloEstilizado}*`,
    formatadas,
    rodapeFinal ? `\n_${rodapeFinal}_` : '',
    '',
    sty.div,
    `_${nomeBotLimpo}_ ${sty.marca}  ${kao}`
  ].filter(x => x !== null && x !== undefined);

  return partes.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function montarPlacaSimih({
  cabecalho,
  subtitulo = '',
  citacao = '',
  simbolosLinha = '☀️ 🌴 🌺 🍊',
  ornamento = '୨୧',
  iconeAcao = '☀️',
  iconeFala = '💬',
  iconePos = '✨',
  iconePens = '💭',
  acao,
  fala,
  posFala,
  pensamento,
  rodape = '',
  chatJid = null
}) {
  const era = getTemaAtivoChat(chatJid);
  const kao = kaomojiDaEra(era);
  const cfgEra = era === 'natal'
    ? { side: '❄️', bullet: 'ꐎꐎ ❄️ ︵͡⌒ ﹗', div1: '͝ ⏝ ‿ ︶ 🍬 ❄️ 🍪 ︶ ‿ ⏝ ͝', div2: '͝ ⏝ ‿ ︶ 🎄 ✧ 🎅 ︶ ‿ ⏝ ͝', rodIco: '❄️' }
    : era === 'viperion'
      ? { side: '🩵', bullet: 'ꐎꐎ ☾ ︵͡⌒ ﹗',  div1: '͝ ⏝ ‿ ︶ 🐍 🎸 🫧 ︶ ‿ ⏝ ͝', div2: '͝ ⏝ ‿ ︶ 🎶 ✧ 💎 ︶ ‿ ⏝ ͝', rodIco: '🐍' }
      : { side: '☀️', bullet: 'ꐎꐎ ☀️ ︵͡⌒ ﹗', div1: '͝ ⏝ ‿ ︶ 🌴 ☀️ 🍊 ︶ ‿ ⏝ ͝', div2: '͝ ⏝ ‿ ︶ 🌊 ✧ 🌺 ︶ ‿ ⏝ ͝', rodIco: '☀️' };

  const linhas = [
    `${ornamento} 𓂃 ࣪˖ ${cfgEra.side} ִֶָ ✦ *${cabecalho}* ✦ ִֶָ ${cfgEra.side} ˖ ࣪ 𓂃 ${ornamento}`,
    `     ⋆˙⟡ ${simbolosLinha} ⟡˙⋆`,
    subtitulo ? `${cfgEra.bullet} _${subtitulo}_` : '',
    citacao ? `> ✧ _“${citacao}”_ ✧` : '',
    cfgEra.div1,
    '',
    `ꫂ᷼ ♱ᩙ ࡙ ${iconeAcao} 𝑨𝒄̧𝒂̃𝒐`,
    `> ⊹ *${acao}.*`,
    '',
    `ꫂ᷼ ♱ᩙ ࡙ ${iconeFala} 𝑭𝒂𝒍𝒂`,
    `> ✦ “ ${fala} ” ✦`,
    '',
    `ꫂ᷼ ♱ᩙ ࡙ ${iconePos} 𝑷𝒐́𝒔-𝑭𝒂𝒍𝒂`,
    `> ⊹ *${posFala}.*`,
    '',
    `ꫂ᷼ ♱ᩙ ࡙ ${iconePens} 𝑷𝒆𝒏𝒔𝒂𝒎𝒆𝒏𝒕𝒐`,
    `> 🫧 _${pensamento}._`,
    '',
    cfgEra.div2,
    rodape ? `ꐎꐎ ${cfgEra.rodIco} _${rodape}_  ${kao}` : `_${kao}_`
  ].filter(l => l !== null && l !== undefined);

  return linhas.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function barraProgresso(atual, max, tamanho = 10) {
  const pct = Math.max(0, Math.min(1, atual / (max || 1)));
  const cheios = Math.round(pct * tamanho);
  return '▰'.repeat(cheios) + '▱'.repeat(tamanho - cheios) + ` ${Math.round(pct * 100)}%`;
}

module.exports = {
  decorarNatal,
  montarPlacaSimih,
  barraProgresso,
  escolher,
  paraSmallCaps,
  aplicarFonte,
  estilizarBoldItalic,
  estilizarMultiFonte: estilizarBoldItalic,
  setCurrentChat,
  getTemaAtivoChat,
  kaomojiDaEra,
  MOLDURAS,
  FONTES,
  KAOMOJIS,
  KAOMOJIS_ERA
};
