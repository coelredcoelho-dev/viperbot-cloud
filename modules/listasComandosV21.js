const { decorarNatal, aplicarFonte, estilizarBoldItalic, paraSmallCaps, escolher, KAOMOJIS } = require('../utils/natal');
const { getGroupSettings } = require('../utils/groupConfig');

const ALL_LISTAS_COMMANDS = [
  'todoscomandos', 'listacompleta', 'listageral', 'listatodos', 'indiceslistas', 'listas', 'lista'
];

function montarListaDecoradaCategoria(cat, idxNum, pref) {
  const kao = escolher(KAOMOJIS);
  const nomeBonito = aplicarFonte(cat.nome, 'boldScript');
  const cmdsFmt = cat.lista.map(c => `${pref}${c}`).join('  ✦  ');
  return (
    `╭─ ୨ৎ 𓂃 ࣪˖ ◈ ━━ ∞ ━━ ◈ ˖ ࣪ 𓂃 ୨ৎ ─╮\n` +
    `   ♪ ★ *${estilizarBoldItalic(`Lista ${idxNum}`)}* · ${nomeBonito} ★ ♪\n` +
    `   ༄° _${paraSmallCaps(cat.sub || 'ViperBot v21')}_ °༄\n` +
    `╰───────── ◈ *${cat.lista.length} cmds* ◈ ─────────╯\n\n` +
    `𓂃 ࣪˖ ִֶָ 🎸 🎶 🐍 🌊 ִֶָ˖ ࣪ 𓂃\n\n` +
    `${cmdsFmt}\n\n` +
    `╰─ 𓂃 ࣪˖ ✦ ━━ ∞ ━━ ✦ ˖ ࣪ 𓂃 ─╯\n` +
    `   ${kao}  › Próxima: *${pref}lista${idxNum + 1}*  │  Índice: *${pref}indiceslistas*`
  );
}

async function handleListasComandosV21(cmd, ctx, CATEGORIAS) {
  const { sock, from, msg, args } = ctx;
  const ehListaNum = /^lista(\d+)$/i.test(cmd);
  if (!ALL_LISTAS_COMMANDS.includes(cmd) && !ehListaNum) return false;

  const { pers } = getGroupSettings(from);
  const pref = pers.prefixo || '!';

  // 1. !indiceslistas / !listas / !lista -> Índice numerado super decorado de todas as listas!
  if (cmd === 'indiceslistas' || cmd === 'listas' || (cmd === 'lista' && !args[0])) {
    const totalCmds = CATEGORIAS.reduce((acc, c) => acc + c.lista.length, 0);
    const linhas = CATEGORIAS.map((c, i) =>
      `│♪│ ★ *${pref}lista${i + 1}* — ${estilizarBoldItalic(c.nome)} _(${c.lista.length})_`
    ).join('\n');

    await sock.sendMessage(from, {
      text: decorarNatal(
        `Índice de Listas · ${CATEGORIAS.length} Categorias`,
        `✦ *Total catalogado:* *${totalCmds}+ comandos*\n` +
        `◈ Digite *${pref}lista1*, *${pref}lista2*... para abrir uma lista específica!\n` +
        `◈ Ou digite *${pref}todoscomandos* para ver *TODOS em uma mega lista decorada*!\n\n` +
        `${linhas}`
      )
    }, { quoted: msg });
    return true;
  }

  // 2. !lista1, !lista2, ... ou !lista 3
  if (ehListaNum || (cmd === 'lista' && args[0])) {
    const num = ehListaNum ? parseInt(cmd.replace(/^lista/i, ''), 10) : parseInt(args[0], 10);
    if (isNaN(num) || num < 1 || num > CATEGORIAS.length) {
      await sock.sendMessage(from, {
        text: decorarNatal('Lista Não Encontrada', `◈ Escolha um número entre *${pref}lista1* e *${pref}lista${CATEGORIAS.length}* (veja o índice em *${pref}indiceslistas*)!`)
      }, { quoted: msg });
      return true;
    }
    const cat = CATEGORIAS[num - 1];
    const textoLista = montarListaDecoradaCategoria(cat, num, pref);
    await sock.sendMessage(from, { text: textoLista }, { quoted: msg });
    return true;
  }

  // 3. !todoscomandos / !listacompleta / !listageral / !listatodos -> MEGA LISTA ÚNICA DECORADA!
  const totalCmds = CATEGORIAS.reduce((acc, c) => acc + c.lista.length, 0);
  const cabecalho =
    `╭─ ୨ৎ 𓂃 ࣪˖ ◈ ━━ ∞ ━━ ◈ ˖ ࣪ 𓂃 ୨ৎ ─╮\n` +
    `   🎸 ✦ *${aplicarFonte('ViperBot v21 · Lista Completa', 'boldScript')}* ✦ 🐍\n` +
    `   ༄° _${paraSmallCaps(`${CATEGORIAS.length} categorias · ${totalCmds} comandos oficiais`)}_ °༄\n` +
    `╰─ 𓂃 ࣪˖ ✦ ━━ ∞ ━━ ✦ ˖ ࣪ 𓂃 ─╯\n` +
    `   (｡•̀ᴗ-)✧  𓂃 ࣪˖ ִֶָ 🎸 🎶 🐍 🌊 ִֶָ˖ ࣪ 𓂃\n\n`;

  const blocos = CATEGORIAS.map((cat, i) => {
    const cmds = cat.lista.map(c => `${pref}${c}`).join(' · ');
    return (
      `╭─ ୨ৎ ★ *${estilizarBoldItalic(`${i + 1}. ${cat.nome}`)}* _(${cat.lista.length})_ ✧\n` +
      `│ ${cmds}\n` +
      `╰ 𓂃 ࣪˖ ◈ »`
    );
  });

  const rodape = `\n\n╰─ 𓂃 ࣪˖ ✦ ━━ ∞ ━━ ✦ ˖ ࣪ 𓂃 ─╯\n  ☆*:.｡.o(≧▽≦)o.｡.:*☆  © ${aplicarFonte('ViperBot v21', 'script')} · ∞`;

  // Monta em uma ÚNICA mensagem decorada (e só divide em parte 2 se ultrapassar o limite técnico de 56.000 chars do WhatsApp!)
  const completo = cabecalho + blocos.join('\n\n') + rodape;
  if (completo.length <= 56000) {
    await sock.sendMessage(from, { text: completo }, { quoted: msg });
  } else {
    let parteAtual = cabecalho;
    let partNum = 1;
    for (const b of blocos) {
      if ((parteAtual + '\n\n' + b).length > 52000) {
        await sock.sendMessage(from, { text: parteAtual + `\n\n◈ _Continua na Parte ${partNum + 1}..._` }, { quoted: msg });
        partNum++;
        parteAtual = `╭─ ୨ৎ ✦ *Lista Completa · Parte ${partNum}* ✦ ୨ৎ ─╮\n\n` + b;
      } else {
        parteAtual += (parteAtual === cabecalho ? '' : '\n\n') + b;
      }
    }
    await sock.sendMessage(from, { text: parteAtual + rodape }, { quoted: msg });
  }
  return true;
}

module.exports = { handleListasComandosV21, ALL_LISTAS_COMMANDS };
