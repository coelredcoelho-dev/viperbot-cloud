const { decorarNatal } = require('../utils/natal');
const { resolverNomeLimpo } = require('../utils/jidResolver');
const { chamarLLMReal } = require('../utils/kwamiAI');
const { pesquisarPersonagemWeb } = require('../utils/voiceAIV38');
const { gerarCardStalkerUniversalV36 } = require('../utils/cardsV36');
const { buscarImagemWebReal } = require('../utils/mediaEngine');
const iaBuscaData = require('../data/ia_busca100_v43.json');

const MAP_IA_BUSCA = new Map(iaBuscaData.map(i => [i.cmd, i]));
const ALL_IA_BUSCA_100_V43_COMMANDS = iaBuscaData.map(i => i.cmd);

async function handleIABusca100V43(cmd, ctx) {
  const item = MAP_IA_BUSCA.get(cmd);
  if (!item) return false;

  const { sock, from, msg, sender, pushName, args } = ctx;
  const nome = resolverNomeLimpo(sender, pushName);
  const textoArg = args.join(' ').trim();
  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const quotedTxt = m?.extendedTextMessage?.contextInfo?.quotedMessage?.conversation
    || m?.extendedTextMessage?.contextInfo?.quotedMessage?.extendedTextMessage?.text || '';
  const entrada = textoArg || quotedTxt;

  if (!entrada) {
    await sock.sendMessage(from, {
      text: decorarNatal(`🎄 ${item.titulo}`, `✦ *Como usar:* *!${item.cmd} <tema ou pergunta>*\n📖 _${item.desc}_`)
    }, { quoted: msg });
    return true;
  }

  await sock.sendMessage(from, { react: { text: item.tipo === 'ia' ? '🧠' : '🔎', key: msg.key } }).catch(() => {});

  if (item.tipo === 'ia') {
    const sys = `Você é o módulo "${item.titulo}" do ViperBot. ${item.prompt} Responda sempre em português do Brasil claro, organizado e sem enrolação (máx 10 linhas).`;
    let resp = await chamarLLMReal(sys, [], entrada);
    if (!resp) {
      try {
        const w = await pesquisarPersonagemWeb(entrada);
        if (w?.resumo) resp = `🔎 *Base Web (${w.fonte || 'Wikipédia'}):*\n${w.resumo}`;
      } catch {}
    }
    if (!resp) resp = `✨ Pedido recebido sobre *"${entrada.slice(0, 60)}"* — os servidores gratuitos de IA oscilaram agora; tente reenviar em 2 segundos (ou configure chave gratuita do Google AI Studio com *!setia AIza...*).`;
    await sock.sendMessage(from, { text: decorarNatal(`🧠 ${item.titulo}`, resp.slice(0, 1450)) }, { quoted: msg });
    return true;
  }

  const termoWeb = item.sufixo ? `${entrada} ${item.sufixo}` : entrada;
  const [web, imgHit] = await Promise.all([
    pesquisarPersonagemWeb(termoWeb),
    buscarImagemWebReal(termoWeb, { modoPinterest: false }).catch(() => null)
  ]);

  let resumo = web?.resumo || '';
  if (!resumo || resumo.length < 40) {
    const iaRes = await chamarLLMReal(
      `Você é um buscador enciclopédico em português do Brasil (${item.titulo}). Traga um resumo factual, rico e claro (3 a 4 frases) sobre o termo buscado.`,
      [],
      entrada
    );
    if (iaRes) resumo = iaRes;
  }
  if (!resumo) resumo = `Resultado consultado para "${entrada}" — tente um termo mais específico para mais detalhes!`;

  const fotoUrl = web?.fotoUrl || imgHit?.url || null;
  let card = null;
  try {
    card = await gerarCardStalkerUniversalV36({
      plataforma: item.titulo.toUpperCase().slice(0, 16),
      corAcento: '#48f5c7',
      nome: (web?.obra || entrada).slice(0, 22),
      handle: `Busca por ${nome.slice(0, 14)}`,
      bio: resumo.slice(0, 120),
      status: web?.fonte || 'Web + IA',
      avatarUrl: fotoUrl,
      stats: [
        { label: 'Categoria', valor: item.titulo.replace('Busca ', '').slice(0, 14) },
        { label: 'Fonte', valor: (web?.fonte || 'Web + IA').slice(0, 14) },
        { label: 'Idioma', valor: 'PT-BR' }
      ],
      detalhes: [
        `Termo pesquisado: ${entrada.slice(0, 48)}`,
        `Resumo: ${resumo.slice(0, 110)}`
      ]
    });
  } catch {}

  const cap = decorarNatal(`🔎 ${item.titulo} · ${entrada.slice(0, 32)}`, `📖 ${resumo.slice(0, 950)}\n\n✨ _Fonte: ${web?.fonte || 'Pesquisa Web + IA'}_`);
  await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
  return true;
}

module.exports = {
  handleIABusca100V43,
  ALL_IA_BUSCA_100_V43_COMMANDS
};
