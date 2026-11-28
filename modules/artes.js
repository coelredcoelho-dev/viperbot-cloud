const {
  decorarNatal,
  aplicarFonte,
  estilizarMultiFonte,
  paraSmallCaps,
  escolher,
  KAOMOJIS
} = require('../utils/natal');

const SIMBOLOS_PACKS = {
  estrelas: '✦ ✧ ★ ☆ ⋆ ✴ ✵ ✶ ✷ ✸ ✹ ✺',
  setas: '› » « ➔ ➤ ➥ ↝ ⇢ ⤿ ⤷ ↳ ↰',
  molduras: '╭ ╮ ╰ ╯ │ ─ ━ ◈ ༄ ࿐ ೃ ࿔',
  musica: '♪ ♫ ♬ ♩ ♭ ♮ ♯ 𝄞 𝄢',
  coracoes: '♡ ♥ ღ ❥ ❦ ❧ დ ෆ ᥫ᭡',
  inverno: '❄ ❅ ❆ ✻ ✼ ✽ ✾ ✿ ❀ ❁'
};

const MOLDURAS_NICK = [
  t => `╰◈╯ ${t} ╰◈╯`,
  t => `» ✦ ${t} ✦ «`,
  t => `༄° ${t} °༄`,
  t => `╭─◈ ${t} ◈─╮`,
  t => `✧･ﾟ ${t} ･ﾟ✧`,
  t => `♪ ${t} · ∞ ♫`,
  t => `⋆｡°✩ ${t} ✩°｡⋆`,
  t => `꧁✦ ${t} ✦꧂`
];

const ALL_ARTES_COMMANDS = [
  // Geradores de Fontes Reais (incluindo MÚLTIPLAS FONTES EM UMA PALAVRA!)
  'fontemista', 'estilizar', 'todasfontes', 'fontescript', 'fontenegrito',
  'fonteitalico', 'fontefraktur', 'fontedouble', 'fontesmallcaps', 'decorarnick',
  'nickviper', 'nicknatal', 'nickmusica', 'nickestetico', 'assinatura',
  // Símbolos, Kaomojis & Separadores
  'kaomoji', 'kaomojifeliz', 'kaomojifofo', 'kaomojitriste', 'kaomojibravo', 'kaomojimusica',
  'simbolos', 'simbolosestrelas', 'simbolosmusica', 'simbolosinverno', 'simboloscoracao',
  'separador', 'moldura', 'cabecalho', 'rodape', 'bioestetica',
  'biowhatsapp', 'biogrupo', 'recadoestetico', 'tituloestetico', 'espacado',
  // Criatividade, Arte, Paletas & Escrita
  'paletacores', 'paletapastel', 'paletanatal', 'paletacoquette', 'paletadark',
  'arteascii', 'coracaoascii', 'gatoascii', 'arvoreascii', 'guitarraascii',
  'ideiadesenho', 'ideiaquadrinho', 'ideiaposter', 'ideiaedicao', 'onomatopeia',
  'roteirohq', 'escreverpoema', 'fraseestetica', 'guiaartes'
];

async function handleArtes(cmd, ctx) {
  const { sock, from, msg, pushName, args } = ctx;
  if (!ALL_ARTES_COMMANDS.includes(cmd)) return false;

  const texto = args.join(' ').trim() || pushName || 'ViperBot';

  if (cmd === 'fontemista' || cmd === 'estilizar') {
    const v1 = estilizarMultiFonte(texto);
    const v2 = `» ✦ ${estilizarMultiFonte(texto)} ✦ «`;
    const v3 = `༄° ${estilizarMultiFonte(texto)} · ∞ °༄`;
    await sock.sendMessage(from, {
      text: decorarNatal(
        'Várias Fontes em Uma Palavra',
        `◈ *Texto original:* ${texto}\n\n` +
        `1. ${v1}\n` +
        `2. ${v2}\n` +
        `3. ${v3}\n\n` +
        `› Copie e cole no seu nick, bio ou nome de grupo!`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'todasfontes') {
    const corpo = [
      `◈ *Multi-Fonte:* ${estilizarMultiFonte(texto)}`,
      `◈ *Script:* ${aplicarFonte(texto, 'script')}`,
      `◈ *Bold Script:* ${aplicarFonte(texto, 'boldScript')}`,
      `◈ *Itálico:* ${aplicarFonte(texto, 'serifItalic')}`,
      `◈ *Gótica (Fraktur):* ${aplicarFonte(texto, 'fraktur')}`,
      `◈ *Double:* ${aplicarFonte(texto, 'doubleStruck')}`,
      `◈ *Small Caps:* ${paraSmallCaps(texto)}`
    ].join('\n');
    await sock.sendMessage(from, { text: decorarNatal('Catálogo de Fontes', corpo) }, { quoted: msg });
    return true;
  }

  const mapaFonte = {
    fontescript: 'script',
    fontenegrito: 'boldScript',
    fonteitalico: 'serifItalic',
    fontefraktur: 'fraktur',
    fontedouble: 'doubleStruck'
  };
  if (mapaFonte[cmd]) {
    await sock.sendMessage(from, { text: decorarNatal('Fonte Gerada', `✦ ${aplicarFonte(texto, mapaFonte[cmd])}`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'fontesmallcaps') {
    await sock.sendMessage(from, { text: decorarNatal('Small Caps', `✦ ${paraSmallCaps(texto)}`) }, { quoted: msg });
    return true;
  }

  if (['decorarnick', 'nickviper', 'nicknatal', 'nickmusica', 'nickestetico', 'assinatura', 'tituloestetico'].includes(cmd)) {
    const estil = estilizarMultiFonte(texto);
    const lista = MOLDURAS_NICK.map((fn, i) => `${i + 1}. ${fn(estil)}`).join('\n');
    await sock.sendMessage(from, { text: decorarNatal('Nicks Decorados', lista) }, { quoted: msg });
    return true;
  }

  if (cmd === 'kaomoji') {
    await sock.sendMessage(from, { text: decorarNatal('Kaomojis', KAOMOJIS.join('   ')) }, { quoted: msg });
    return true;
  }

  if (cmd === 'simbolos') {
    const corpo = Object.entries(SIMBOLOS_PACKS).map(([k, v]) => `◈ *${k}:* ${v}`).join('\n');
    await sock.sendMessage(from, { text: decorarNatal('Pacote de Símbolos', corpo) }, { quoted: msg });
    return true;
  }

  const extras = {
    kaomojifeliz: '(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧   (˶˃ ᵕ ˂˶)   ☆*:.｡.o(≧▽≦)o.｡.:*☆',
    kaomojifofo: '( ˘ ³˘)♡   (｡･ω･｡)ﾉ♡   ( ˙꒳​˙ )♡   (っ˘ω˘ς )',
    kaomojitriste: '(っ- ‸ – ς)   (｡•́︿•̀｡)   (´;︵;`)',
    kaomojibravo: '(ง •̀_•́)ง   (╬ Ò﹏Ó)   (ノಠ益ಠ)ノ',
    kaomojimusica: '♪(´ε｀ )   ヾ(⌐■_■)ノ♪   〜(꒪꒳꒪)〜',
    simbolosestrelas: SIMBOLOS_PACKS.estrelas,
    simbolosmusica: SIMBOLOS_PACKS.musica,
    simbolosinverno: SIMBOLOS_PACKS.inverno,
    simboloscoracao: SIMBOLOS_PACKS.coracoes,
    separador: '╭🐍━━◈━━∞━━◈━━🎸╮\n╰─◈ ༄° ❄ °༄◈─╯\n✧･ﾟ: *✧･ﾟ:* ◈ *:･ﾟ✧*:･ﾟ✧',
    moldura: `╭─◈ ༄° ∞ °༄◈─╮\n  ${estilizarMultiFonte(texto)}\n╰─◈ ༄° ∞ °༄◈─╯`,
    bioestetica: `╭─◈ ༄° ${estilizarMultiFonte(texto)} °༄◈─╮\n  ♪ 𝑡𝑒𝑚𝑝𝑜 𝑟𝑒𝑠𝑠𝑜𝑛𝑎𝑑𝑜 · ∞\n  ✧ (｡•̀ᴗ-)✧\n╰─────────────◈`,
    espacado: texto.split('').join(' '),
    paletapastel: '◈ *Paleta Pastel / Cherry Blossom:* `#FFB7C5` (Rosa) · `#FFF0F5` (Branco Rosado) · `#C1E1C1` (Verde Menta) · `#AEC6CF` (Azul Neve)',
    paletanatal: '◈ *Paleta Inverno / Natal:* `#7A1218` (Vinho) · `#14452F` (Pinheiro) · `#FFD700` (Dourado) · `#E8F1F5` (Neve)',
    paletacoquette: '◈ *Paleta Coquette:* `#F8C8DC` · `#FFF5EE` · `#E6E6FA` · `#D4AF37`',
    gatoascii: '```\n /\\_/\\\n( o.o )\n > ^ <\n```',
    coracaoascii: '```\n .::.   .::.\n::::::.::::::\n:::::::::::::\n \':::::::::\'\n   \':::::\'\n     \':\'\n```',
    ideiadesenho: `✦ Ideia de desenho: *${escolher(['Personagem tocando guitarra na neve sob luzes de Paris', 'Quadrinho estilo tirinha sobre um gatinho aprontando no Natal', 'Heroína com capa cintilante e borboletas luminosas'])}*`,
    onomatopeia: '◈ *Onomatopeias para HQ:* *BOOM!* · *ZOOOM!* · *CRASH!* · *PLIM!* · *SPLASH!* · *TIC-TAC!* · *STRUM!*'
  };

  await sock.sendMessage(from, {
    text: decorarNatal(`Estúdio Criativo · ${cmd}`, extras[cmd] || `✦ ${estilizarMultiFonte(texto)}`)
  }, { quoted: msg });
  return true;
}

module.exports = { handleArtes, ALL_ARTES_COMMANDS };
