const { getGroupSettings } = require('./groupConfig');

/**
 * Distância de Levenshtein para encontrar os comandos mais parecidos quando o usuário erra a digitação
 */
function levenshtein(a, b) {
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function sugerirComandosParecidos(entradaRaw, listaTodosComandos, limite = 4) {
  const q = String(entradaRaw || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!q) return [];
  const unicos = [...new Set(listaTodosComandos)];

  const scored = unicos.map(cmd => {
    const c = cmd.toLowerCase();
    const dist = levenshtein(q, c);
    let score = dist;
    if (c.startsWith(q) || q.startsWith(c)) score -= 2.5;
    else if (c.includes(q) || q.includes(c)) score -= 1.5;
    // Penaliza palavras muito distantes em tamanho
    score += Math.abs(c.length - q.length) * 0.15;
    return { cmd, score, dist };
  });

  scored.sort((a, b) => a.score - b.score || a.dist - b.dist);
  return scored.filter(x => x.dist <= Math.max(4, Math.floor(q.length * 0.75)) || x.cmd.includes(q)).slice(0, limite).map(x => x.cmd);
}

/**
 * REAÇÃO ESPECÍFICA POR COMANDO / CATEGORIA (usada em TODOS os comandos!)
 */
function getEmojiReacao(cmdRaw, chatJid = null) {
  const pers = chatJid ? getGroupSettings(chatJid).pers : null;
  if (pers?.emojiPadrao) return pers.emojiPadrao;

  const c = String(cmdRaw || '').toLowerCase();
  if (/^(vozluka|vozia|dublar|labs|elevenlabs|listavozes|traduzirvoz)/.test(c)) return '🎙️';
  if (/^(ia|gpt|viper|bot|achar|comofaz|buscarcomando|perguntarbot|setia|statusia|grok|gemini|resumir|corretor)/.test(c)) return '🧠';
  if (/^(s|f|fig|sticker|redonda|balao|brat|attp|qc|emojimix|emoji|sfundo|removerfundo|rename|autorename|togif|toimg|stickerly)/.test(c)) return '🎨';
  if (/^(play|ytmp3|musica|spotify|deezer|lastfm|letra|cifra|audio)/.test(c)) return '🎧';
  if (/^(youtube|ytmp4|video|tiktok|insta|reels|facebook|twitter|pinterest|pin|mediafire|baixar|wallpaper)/.test(c)) return '📥';
  if (/^(stalk|ffstalk|ttstalk|igstalk|ytstalk|robloxstalk|mcstalk|ghstalk|spotifystalk|personageminfo)/.test(c)) return '🔎';
  if (/^(menuweb|appmenu|sitebot|arcade|jogosweb|jogoweb|salajogo)/.test(c)) return '🌐';
  if (/^(pet|mypet|regpet|verpet|evoluirpet|alimentarpet|banharpet|brincarpet|atacarpet|duelopet|reviverpet|lojapet|bestiariopet|xpdiario|cagarpet)/.test(c)) return '🐾';
  if (/^(pokemon|pokedex|capturar|procurarpokemon|pokeshop|compraritem|usaritem|batalhapokemon|evoluirpokemon)/.test(c)) return '⚡';
  if (/^(gold|saldo|carteira|banco|trabalhar|minerar|pescar|roubar|apostar|cassino|loja|daily|diario|pagar|pix|carreira|prefeitura)/.test(c)) return '🪙';
  if (/^(ship|shipp|shippo|dupla|casal|namorar|casar|beijar|abracar|tinder|rgtinder|tndr|curtir|amei|ppp|compatibilidade)/.test(c)) return '💘';
  if (/^(forca|adivinhar|velha|connect4|damas|xadrez|dino|viperdash|sonic|pong|snake|tetris|2048|termo|quiz|anagrama|bandeira|21|falta|baterfalta|roletarussa|duelo|akinator)/.test(c)) return '🎮';
  if (/^(kwami|personalidade|opinar|reclamar|fofoca|fechokwami|transformar|miraculous|akuma|unificar|despertarpoder)/.test(c)) return '🦋';
  if (/^(ban|kick|warn|advertir|mutar|antilink|blacklist|whitelist|antifake|antispam|antistatus|fechar|abrir|promover|rebaixar|hidetag|marcar)/.test(c)) return '🛡️';
  if (/^(menudono|listargrupos|manutencao|bloqueardono|estatisticasbot|anunciaroficial|reiniciarbot|dargoldstodos|verlogs)/.test(c)) return '👑';
  if (/^(rank|top|pontos|level|perfil|xp)/.test(c)) return '🏆';
  if (/^(menu|ajuda|comojogar|comousar|tutorialbot|explicar)/.test(c)) return '✨';
  if (/^(saudebot|autoheal|diagnostico|limparram|ping|status)/.test(c)) return '🩺';
  return '⚡';
}

module.exports = { sugerirComandosParecidos, getEmojiReacao };
