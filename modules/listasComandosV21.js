const { decorarNatal, aplicarFonte, estilizarBoldItalic, paraSmallCaps, escolher, KAOMOJIS } = require('../utils/natal');
const { getGroupSettings } = require('../utils/groupConfig');

const ALL_LISTAS_COMMANDS = [
  'todos', 'comandos', 'todoscomandos', 'listacompleta', 'listageral', 'listatodos', 'indiceslistas', 'listas', 'lista', 'comandosia', 'listaiatwitter', 'iatwitter', 'comandosredes', 'comandostwitter'
];

// Comandos repetidos/sinônimos redundantes ocultados apenas da mega-lista visual (continuam funcionando normalmente!)
const REDUNDANTES_OCULTAR = new Set([
  'menuprincipal', 's', 'f', 'st', 'fig', 'sgif', 'paraimg', 'paramp3', 'paramp4',
  'playmp3', 'playmp4', 'adv', 'addevento', 'dmx', 'printdmx', 'tweetprint', 'postinsta',
  'instapost', 'storyinsta', 'instastory', 'tiktokprint', 'ladyblogprint', 'spotifyprint',
  'printwhatsapp', 'dardinheiro', 'tirardinheiro', 'addgolds', 'remgolds', 'petbatalha',
  'duelopet', 'petlutar', 'toppets', 'petcampeao', 'banhomágico', 'prepararrefeição', 'preferências',
  'apagarrepetidas', 'apagarduplicadas', 'varrerchat', 'fechargrupo', 'abrirgrupo',
  'trancargrupo', 'destrancargrupo', 'desativarbot', 'ativarbot', 'desativarlevel', 'ativarlevel',
  'listatodos', 'listageral', 'listacompleta', 'perfilcard', 'verperfil', 'previewperfil'
]);

function montarListaDecoradaCategoria(cat, idxNum, pref) {
  const kao = escolher(KAOMOJIS);
  const nomeBonito = aplicarFonte(cat.nome, 'boldScript');
  const unicos = [...new Set(cat.lista)];
  const cmdsFmt = unicos.map(c => `${pref}${c}`).join('  ✦  ');
  return (
    `╭─ ୨ৎ 𓂃 ࣪˖ ◈ ━━ ∞ ━━ ◈ ˖ ࣪ 𓂃 ୨ৎ ─╮\n` +
    `   ♪ ★ *${estilizarBoldItalic(`Lista ${idxNum}`)}* · ${nomeBonito} ★ ♪\n` +
    `   ༄° _${paraSmallCaps(cat.sub || 'ViperBot v22')}_ °༄\n` +
    `╰───────── ◈ *${unicos.length} cmds* ◈ ─────────╯\n\n` +
    `𓂃 ࣪˖ ִֶָ 🎸 🎶 🐍 🌊 ִֶָ˖ ࣪ 𓂃\n\n` +
    `${cmdsFmt}\n\n` +
    `╰─ 𓂃 ࣪˖ ✦ ━━ ∞ ━━ ✦ ˖ ࣪ 𓂃 ─╯\n` +
    `   ${kao}  › Próxima: *${pref}lista${idxNum + 1}*  │  Lista Única: *${pref}todos*`
  );
}

async function handleListasComandosV21(cmd, ctx, CATEGORIAS) {
  const { sock, from, msg, args } = ctx;
  const ehListaNum = /^lista(\d+)$/i.test(cmd);
  if (!ALL_LISTAS_COMMANDS.includes(cmd) && !ehListaNum) return false;

  const { pers } = getGroupSettings(from);
  const pref = pers.prefixo || '!';

  // 0. COMANDO ÚNICO: TODOS OS COMANDOS DE IA + TWITTER / REDES SOCIAIS EM 1 ÚNICA MENSAGEM!
  if (['comandosia', 'listaiatwitter', 'iatwitter', 'comandosredes', 'comandostwitter'].includes(cmd)) {
    const catsAlvo = CATEGORIAS.filter(c =>
      ['menucai', 'menuredes', 'menurpgia', 'menuprints', 'menuia20', 'menukwamiv22'].includes(c.cmd)
    );
    const extrasIA = ['bot', 'ia', 'achar', 'buscarcomando', 'comofaz', 'setia', 'statusia', 'resumir', 'akumaoc', 'whatbeatsrock', 'akinator'];
    let total = 0;
    const blocos = [];

    const fmtLista = (arr) => {
      const u = [...new Set(arr)];
      total += u.length;
      return u.map(x => `${pref}${x}`).join(' · ');
    };

    blocos.push(`╭─ ୨ৎ 🤖 *${estilizarBoldItalic('Assistente IA & Utilitários IA')}* ✧\n│ ${fmtLista(extrasIA)}\n╰ 𓂃 ࣪˖ ◈ »`);
    for (const c of catsAlvo) {
      blocos.push(`╭─ ୨ৎ ★ *${estilizarBoldItalic(c.nome)}* _(${c.lista.length})_ ✧\n│ ${fmtLista(c.lista)}\n╰ 𓂃 ࣪˖ ◈ »`);
    }

    const msgUnica =
      `╭─ ୨ৎ 𓂃 ࣪˖ ◈ ━━ ∞ ━━ ◈ ˖ ࣪ 𓂃 ୨ৎ ─╮\n` +
      `   🤖 ✦ *${aplicarFonte('Todos os Comandos · IA & Redes', 'boldScript')}* ✦ 🐦\n` +
      `   ༄° _${paraSmallCaps(`${total} comandos de IA, Character.AI, Twitter, Instagram, TikTok & Prints`)}_ °༄\n` +
      `╰─ 𓂃 ࣪˖ ✦ ━━ ∞ ━━ ✦ ˖ ࣪ 𓂃 ─╯\n` +
      `   (｡•̀ᴗ-)✧  𓂃 ࣪˖ ִֶָ 🤖 🐦 📸 🎬 ִֶָ˖ ࣪ 𓂃\n\n` +
      blocos.join('\n\n') +
      `\n\n╰─ 𓂃 ࣪˖ ✦ ━━ ∞ ━━ ✦ ˖ ࣪ 𓂃 ─╯\n  ☆*:.｡.o(≧▽≦)o.｡.:*☆  © ${aplicarFonte('ViperBot v26', 'script')} · ∞`;

    await sock.sendMessage(from, { text: msgUnica }, { quoted: msg });
    return true;
  }

  // 1. !indiceslistas / !listas / !lista -> Índice numerado
  if (cmd === 'indiceslistas' || cmd === 'listas' || (cmd === 'lista' && !args[0])) {
    const linhas = CATEGORIAS.map((c, i) =>
      `│♪│ ★ *${pref}lista${i + 1}* — ${estilizarBoldItalic(c.nome)} _(${c.lista.length})_`
    ).join('\n');

    await sock.sendMessage(from, {
      text: decorarNatal(
        `Índice de Listas · ${CATEGORIAS.length} Categorias`,
        `✦ Digite *${pref}todos* para ver *TODOS os comandos limpos em 1 única mensagem*!\n` +
        `◈ Ou abra por número: *${pref}lista1*, *${pref}lista2*...\n\n${linhas}`
      )
    }, { quoted: msg });
    return true;
  }

  // 2. !lista1, !lista2, ...
  if (ehListaNum || (cmd === 'lista' && args[0])) {
    const num = ehListaNum ? parseInt(cmd.replace(/^lista/i, ''), 10) : parseInt(args[0], 10);
    if (isNaN(num) || num < 1 || num > CATEGORIAS.length) {
      await sock.sendMessage(from, {
        text: decorarNatal('Lista Não Encontrada', `◈ Escolha um número entre *${pref}lista1* e *${pref}lista${CATEGORIAS.length}* (veja *${pref}indiceslistas*)!`)
      }, { quoted: msg });
      return true;
    }
    await sock.sendMessage(from, { text: montarListaDecoradaCategoria(CATEGORIAS[num - 1], num, pref) }, { quoted: msg });
    return true;
  }

  // 3. COMANDO ÚNICO (!todos / !comandos / !todoscomandos) -> LISTA LIMPA, SEM REPETIDOS, EM 1 ÚNICA MENSAGEM!
  const vistos = new Set();
  const blocos = [];
  let totalLimpo = 0;

  for (let i = 0; i < CATEGORIAS.length; i++) {
    const cat = CATEGORIAS[i];
    const filtrados = [];
    for (const c of cat.lista) {
      const k = String(c || '').toLowerCase();
      if (!k || vistos.has(k) || REDUNDANTES_OCULTAR.has(k)) continue;
      vistos.add(k);
      filtrados.push(k);
    }
    if (!filtrados.length) continue;
    totalLimpo += filtrados.length;
    const cmdsLinha = filtrados.map(c => `${pref}${c}`).join(' · ');
    blocos.push(
      `╭─ ୨ৎ ★ *${estilizarBoldItalic(`${blocos.length + 1}. ${cat.nome}`)}* _(${filtrados.length})_ ✧\n` +
      `│ ${cmdsLinha}\n` +
      `╰ 𓂃 ࣪˖ ◈ »`
    );
  }

  const cabecalho =
    `╭─ ୨ৎ 𓂃 ࣪˖ ◈ ━━ ∞ ━━ ◈ ˖ ࣪ 𓂃 ୨ৎ ─╮\n` +
    `   🎸 ✦ *${aplicarFonte('ViperBot v22 · Todos os Comandos', 'boldScript')}* ✦ 🐍\n` +
    `   ༄° _${paraSmallCaps(`${blocos.length} categorias · ${totalLimpo} comandos limpos e sem repetição`)}_ °༄\n` +
    `╰─ 𓂃 ࣪˖ ✦ ━━ ∞ ━━ ✦ ˖ ࣪ 𓂃 ─╯\n` +
    `   (｡•̀ᴗ-)✧  𓂃 ࣪˖ ִֶָ 🎸 🎶 🐍 🌊 ִֶָ˖ ࣪ 𓂃\n\n`;

  const rodape = `\n\n╰─ 𓂃 ࣪˖ ✦ ━━ ∞ ━━ ✦ ˖ ࣪ 𓂃 ─╯\n  ☆*:.｡.o(≧▽≦)o.｡.:*☆  © ${aplicarFonte('ViperBot v22', 'script')} · ∞`;

  const completo = cabecalho + blocos.join('\n\n') + rodape;
  if (completo.length <= 60000) {
    await sock.sendMessage(from, { text: completo }, { quoted: msg });
  } else {
    // Se algum dia passar de 60.000 chars (limite físico do WhatsApp), compacta mantendo 1 única mensagem!
    const compacto = cabecalho + blocos.map(b => b.replace(/ · /g, ' ')).join('\n') + rodape;
    await sock.sendMessage(from, { text: compacto.slice(0, 62000) }, { quoted: msg });
  }
  return true;
}

module.exports = { handleListasComandosV21, ALL_LISTAS_COMMANDS };
