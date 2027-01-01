const fs = require('fs');
const path = require('path');
const os = require('os');
const { decorarNatal } = require('../utils/natal');
const { getGroupSettings } = require('../utils/groupConfig');
const { resolverNomeLimpo } = require('../utils/jidResolver');
const { gerarCardBannerMenuV35 } = require('../utils/cardsV23');
const { enviarInterativo, botaoWebView, botaoRapido } = require('../utils/interactive');
const { GAMES_CATALOG_V36, GAME_BY_SLUG } = require('../utils/webAppGamesListV36');
const { criarSalaJogo } = require('../utils/webAppPortalV36');

const GAME_SLUGS_CMDS = [
  'velha2v2', 'connect4', 'damas', 'batalhanaval', 'reversi', 'campo', '2048', 'sudoku',
  'pong', 'airhockey', 'flappy', 'breakout', 'spaceshooter', 'tetris', 'penalti', 'labirinto',
  'caboguerra', 'clicker2v2', 'reacao', 'simon', 'digitacao', 'pptarena', 'gartic',
  'termo', 'quizarena', 'anagramaweb', 'matduelo', 'blackjack',
  // 8 NOVOS JOGOS WEBAPP v39 (Total: 45 Jogos em Tempo Real!)
  'aimtrainer', 'towerstack', 'whackkwami', 'colormatch', 'fruitslice', 'guitarviper', 'cartaselem', 'escapemeteor', 'pacviper', 'neonjump', 'mathrush2v2', 'dodgeballs', 'wordchain'
];

const ALL_WEBAPP_V36_COMMANDS = [
  'menuweb', 'appmenu', 'sitebot', 'jogosweb', 'arcade', 'menuarcade', 'jogoweb', 'salajogo',
  ...GAME_SLUGS_CMDS
];

function getBaseUrlPublica() {
  const hfHost = (process.env.SPACE_HOST || '').trim();
  const envUrl = (process.env.RENDER_EXTERNAL_URL || process.env.PUBLIC_URL || (hfHost ? `https://${hfHost}` : '')).trim().replace(/\/$/, '');
  return envUrl || 'https://vipersun-cloud.onrender.com';
}

async function enviarCardWebView(sock, from, msg, { cardBuf, bodyText, footerText, buttons }) {
  let tmpPath = null;
  if (cardBuf) {
    tmpPath = path.join(os.tmpdir(), `wv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}.png`);
    fs.writeFileSync(tmpPath, cardBuf);
  }
  try {
    await enviarInterativo(sock, from, msg, {
      mediaPath: tmpPath,
      bodyText,
      footerText,
      buttons
    });
  } finally {
    try { if (tmpPath && fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); } catch {}
  }
}

async function handleWebAppV36(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_WEBAPP_V36_COMMANDS.includes(cmd)) return false;

  const { pers } = getGroupSettings(from);
  const temaWeb = pers.webTema || (pers.temaPrincipal === 'intergalactic' ? 'intergalactic' : 'viperion');
  const pref = pers.prefixo || '!';
  const baseUrl = getBaseUrlPublica();
  const nomeUser = resolverNomeLimpo(sender, pushName);

  // ==================== 1. !menuweb / !appmenu / !sitebot (ENVIA BOTÃO WEBVIEW PARA ABRIR DENTRO DO WHATSAPP!) ====================
  if (['menuweb', 'appmenu', 'sitebot'].includes(cmd)) {
    const linkMenu = `${baseUrl}/app/menu?tema=${encodeURIComponent(temaWeb)}&pref=${encodeURIComponent(pref)}`;
    const linkJogos = `${baseUrl}/app/jogos?tema=${encodeURIComponent(temaWeb)}`;
    const card = await gerarCardBannerMenuV35({
      cmd: 'menuweb',
      titulo: 'Menu Interativo WebApp · Viperion',
      subtitulo: 'Toque no botão abaixo para abrir direto no WhatsApp!',
      totalCmds: 650,
      chatJid: from
    });
    const bodyText = decorarNatal(
      '🌐 Menu Interativo WebApp · Viperion',
      `✨ *Toque no botão interativo abaixo para abrir o Menu Visual Viperion direto no WhatsApp (com capa animada, busca ao vivo e 1 toque para enviar)!*\n\n` +
      `🎮 *Portal Arcade:* *${GAMES_CATALOG_V36.length} Jogos em Tempo Real (1v1, 2v2 & Solo)*\n` +
      `💡 _Prefere o menu tradicional? Use *${pref}menu* ou *${pref}menutodos*!_`
    );
    await enviarCardWebView(sock, from, msg, {
      cardBuf: card,
      bodyText,
      footerText: '∞ ViperBot v39 · Toque no botão para abrir',
      buttons: [
        botaoWebView('🌐 ABRIR MENU INTERATIVO', linkMenu),
        botaoWebView(`🎮 ABRIR ${GAMES_CATALOG_V36.length} JOGOS LIVE`, linkJogos),
        botaoRapido('📂 Menu Tradicional', `${pref}menu`)
      ]
    });
    return true;
  }

  // ==================== 2. !jogosweb / !arcade / !menuarcade ====================
  if (['jogosweb', 'arcade', 'menuarcade'].includes(cmd)) {
    const linkArcade = `${baseUrl}/app/jogos?tema=${encodeURIComponent(temaWeb)}`;
    const card = await gerarCardBannerMenuV35({
      cmd: 'arcade',
      titulo: `ViperBot Arcade · ${GAMES_CATALOG_V36.length} Jogos Live`,
      subtitulo: 'Gráficos reais 60fps em Canvas · 1v1, 2v2, Tabuleiro & Party!',
      totalCmds: GAMES_CATALOG_V36.length,
      chatJid: from
    });
    const listaCurta = GAMES_CATALOG_V36.map(g => `${g.icone} *!${g.slug === 'desenho' ? 'gartic' : g.slug}*`).join(' · ');
    const bodyText = decorarNatal(
      `🎮 ViperBot Arcade · ${GAMES_CATALOG_V36.length} Jogos Live`,
      `✨ *Toque no botão abaixo para abrir o Portal Arcade direto no WhatsApp!*\n\n` +
      `🕹️ *Criar sala ao vivo:* *!jogoweb <jogo> 1v1* (ou *2v2*)\n${listaCurta}`
    );
    await enviarCardWebView(sock, from, msg, {
      cardBuf: card,
      bodyText,
      footerText: '∞ ViperBot Arcade · WebView',
      buttons: [
        botaoWebView(`🎮 ABRIR ${GAMES_CATALOG_V36.length} JOGOS LIVE`, linkArcade),
        botaoRapido('⚡ Viper Dash no Chat', `${pref}viperdash`),
        botaoRapido('🏳️ Quiz Bandeiras', `${pref}bandeira`)
      ]
    });
    return true;
  }

  // ==================== 3. SALA LIVE DE QUALQUER UM DOS 45 JOGOS (COM BOTÃO WEBVIEW!) ====================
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
    subtitulo: `Sala Live #${sala.id} por ${nomeUser} — toque no botão para jogar!`,
    chatJid: from
  });

  const bodySala = decorarNatal(
    `${jogo.icone} ${jogo.nome} · Sala #${sala.id}`,
    `🎮 *Modo:* \`${modoFinal.toUpperCase()}\`  │  👤 *Host:* *${nomeUser}*\n` +
    `📖 *Como funciona:* ${jogo.desc}\n\n` +
    `⚡ *Toque no botão abaixo para abrir o jogo direto no WhatsApp!*`
  );
  await enviarCardWebView(sock, from, msg, {
    cardBuf: cardJogo,
    bodyText: bodySala,
    footerText: `∞ Sala #${sala.id} · Compartilhe no grupo!`,
    buttons: [
      botaoWebView(`▶ JOGAR ${jogo.nome.toUpperCase().slice(0, 18)}`, linkSala),
      botaoWebView('🎮 Ver Todos os Jogos', `${baseUrl}/app/jogos?tema=${encodeURIComponent(temaWeb)}`)
    ]
  });
  return true;
}

module.exports = {
  handleWebAppV36,
  ALL_WEBAPP_V36_COMMANDS,
  getBaseUrlPublica
};
