const { decorarNatal } = require('../utils/natal');
const { getGroupSettings } = require('../utils/groupConfig');
const { resolverNomeLimpo } = require('../utils/jidResolver');
const { gerarCardBannerMenuV35 } = require('../utils/cardsV23');
const { GAMES_CATALOG_V36, GAME_BY_SLUG } = require('../utils/webAppGamesListV36');
const { criarSalaJogo } = require('../utils/webAppPortalV36');

const GAME_SLUGS_CMDS = [
  'velha2v2', 'connect4', 'damas', 'batalhanaval', 'reversi', 'campo', '2048', 'sudoku',
  'pong', 'airhockey', 'flappy', 'breakout', 'spaceshooter', 'tetris', 'penalti', 'labirinto',
  'caboguerra', 'clicker2v2', 'reacao', 'simon', 'digitacao', 'pptarena', 'gartic',
  'termo', 'quizarena', 'anagramaweb', 'matduelo', 'blackjack'
];

const ALL_WEBAPP_V36_COMMANDS = [
  'menuweb', 'appmenu', 'sitebot', 'jogosweb', 'arcade', 'menuarcade', 'jogoweb', 'salajogo',
  ...GAME_SLUGS_CMDS
];

function getBaseUrlPublica() {
  const envUrl = (process.env.RENDER_EXTERNAL_URL || process.env.PUBLIC_URL || '').trim().replace(/\/$/, '');
  return envUrl || 'https://viperbot-cloud.onrender.com';
}

async function handleWebAppV36(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_WEBAPP_V36_COMMANDS.includes(cmd)) return false;

  const { pers } = getGroupSettings(from);
  const temaWeb = pers.webTema || (pers.temaPrincipal === 'intergalactic' ? 'intergalactic' : 'viperion');
  const pref = pers.prefixo || '!';
  const baseUrl = getBaseUrlPublica();
  const nomeUser = resolverNomeLimpo(sender, pushName);

  // ==================== 1. !menuweb / !appmenu / !sitebot ====================
  if (['menuweb', 'appmenu', 'sitebot'].includes(cmd)) {
    const linkMenu = `${baseUrl}/app/menu?tema=${encodeURIComponent(temaWeb)}&pref=${encodeURIComponent(pref)}`;
    const linkJogos = `${baseUrl}/app/jogos?tema=${encodeURIComponent(temaWeb)}`;
    const card = await gerarCardBannerMenuV35({
      cmd: 'menuweb',
      titulo: 'Menu Interativo WebApp · Viperion',
      subtitulo: 'Pesquisa instantânea, favoritos & clique para enviar no WhatsApp!',
      totalCmds: 600,
      chatJid: from
    });
    const cap = decorarNatal(
      '🌐 Menu Interativo WebApp · Viperion',
      `✨ *Acesse o Menu Visual completo com a capa animada do Luka, busca instantânea e 1 toque para enviar no WhatsApp:*\n` +
      `🔗 ${linkMenu}\n\n` +
      `🎮 *Portal Arcade (36 Jogos em Tempo Real · 1v1, 2v2 & Solo):*\n` +
      `🔗 ${linkJogos}\n\n` +
      `💡 _Prefere o jeito tradicional aqui no chat? Continue usando *${pref}menu* ou *${pref}menutodos* normalmente!_`
    );
    await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }

  // ==================== 2. !jogosweb / !arcade / !menuarcade ====================
  if (['jogosweb', 'arcade', 'menuarcade'].includes(cmd)) {
    const linkArcade = `${baseUrl}/app/jogos?tema=${encodeURIComponent(temaWeb)}`;
    const card = await gerarCardBannerMenuV35({
      cmd: 'arcade',
      titulo: 'ViperBot Arcade · 36 Jogos Live',
      subtitulo: 'Gráficos reais 60fps em Canvas · 1v1, 2v2, Tabuleiro & Party!',
      totalCmds: GAMES_CATALOG_V36.length,
      chatJid: from
    });
    const listaCurta = GAMES_CATALOG_V36.map(g => `${g.icone} *!${g.slug === 'desenho' ? 'gartic' : g.slug}* _(${g.modos.join('/')})_`).join('  ·  ');
    const cap = decorarNatal(
      '🎮 ViperBot Arcade · 36 Jogos em Tempo Real',
      `🌐 *Abrir Portal Completo:*\n${linkArcade}\n\n` +
      `🕹️ *Criar sala direto pelo WhatsApp:*\nUse *!jogoweb <jogo> 1v1* (ou *2v2*) — ou mande o comando do jogo:\n${listaCurta}`
    );
    await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }

  // ==================== 3. CRIAR SALA AO VIVO DE QUALQUER UM DOS 36 JOGOS (!jogoweb / !pong / !connect4 / !caboguerra / etc.) ====================
  const slugAlvo = (cmd === 'jogoweb' || cmd === 'salajogo')
    ? (args[0] || 'velha').toLowerCase().replace(/^!/, '')
    : (cmd === 'gartic' ? 'desenho' : cmd);

  const jogo = GAME_BY_SLUG.get(slugAlvo) || GAME_BY_SLUG.get('velha');
  const modoArg = (cmd === 'jogoweb' || cmd === 'salajogo') ? (args[1] || '') : (args[0] || '');
  const modoFinal = ['1v1', '2v2', 'solo'].includes(modoArg.toLowerCase()) ? modoArg.toLowerCase() : (jogo.modos[0] || '1v1');

  const sala = criarSalaJogo({ slug: jogo.slug, modo: modoFinal, criador: nomeUser, grupo: from });
  const linkSala = `${baseUrl}/app/jogo/${jogo.slug}?room=${sala.id}&tema=${encodeURIComponent(temaWeb)}`;

  const cardJogo = await gerarCardBannerMenuV35({
    cmd: jogo.slug,
    titulo: `${jogo.icone} ${jogo.nome} (${modoFinal.toUpperCase()})`,
    subtitulo: `Sala Live #${sala.id} criada por ${nomeUser} — toque no link para jogar agora!`,
    chatJid: from
  });

  const capSala = decorarNatal(
    `${jogo.icone} ${jogo.nome} · Sala #${sala.id}`,
    `🎮 *Modo:* \`${modoFinal.toUpperCase()}\`  │  👤 *Host:* *${nomeUser}*\n` +
    `📖 *Como funciona:* ${jogo.desc}\n\n` +
    `⚡ *TOQUE PARA ENTRAR NA PARTIDA AO VIVO:*\n${linkSala}\n\n` +
    `💡 _Mande esse link para quem vai jogar com você (todos que abrirem entram na mesma sala em tempo real!)._`
  );
  await sock.sendMessage(from, cardJogo ? { image: cardJogo, caption: capSala } : { text: capSala }, { quoted: msg });
  return true;
}

module.exports = {
  handleWebAppV36,
  ALL_WEBAPP_V36_COMMANDS,
  getBaseUrlPublica
};
