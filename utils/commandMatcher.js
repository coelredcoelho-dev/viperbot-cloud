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
  if (/^(ia|achar|comofaz|buscarcomando|perguntarbot|setia|statusia)/.test(c)) return '🤖';
  if (/^(placapoder|listapoderes)/.test(c)) return '🐉';
  if (/^(setgiftransformacao|setfotokwami)/.test(c)) return '🎞️';
  if (/^(setnick|setbio|setbanner|setavatar|setcorperfil|settemaperfil|setmolduraperfil|settituloperfil|setbadges|setpronome|setsigno|setaniversario|setmusicaperfil|setfraseperfil|perfilcard|meuperfilcustom|verperfil|temasperfil|moldurasperfil|menuperfil)/.test(c)) return '🎨';
  if (/^(akinator|aksim|aknao|aknaosei|akprov|akacertei|akerrei|akparar|jogodavida|vida|oqvcprefere|prefere|preferir|menujogospro)/.test(c)) return '🧞';
  if (/^(resumirrpg|resumir|rpgplaquinhas|disfarce|tirardisfarce|verdisfarces|prodigio|renling|chrysmion|fusaocard|listafusoes|eventos|kwamifome|alimentarkwami|menumirav19|menuyanghouse)/.test(c)) return '🦋';
  if (/^(menu|ajuda|comojogar|comousar|tutorialbot|explicar)/.test(c)) return '🎸';
  if (/^(auto|set|verpersonalizacao|resetpersonalizacao|botoff|boton|leveloff|levelon|antilink|hidetag|enquete|promover|rebaixar|banir|fechar|abrir)/.test(c)) return '⚙️';
  if (/^(postarstatus|swgrupo|statustexto|statusfoto|statusvideo|statusaudio|statuscor|statusfonte|statusinfo)/.test(c)) return '📢';
  if (/^(togif|videogif|paragif|togifdoc|cortarvideo|velocidadevideo|videoreverso|semsom|boomerang)/.test(c)) return '🎬';
  if (/^(cotacao|cep|ddd|feriados|gerarqr|times|sortearordem|roletacustom|calcporcentagem|calcdesconto|dividirconta|conversortempo|idade|proximoniver|signochines)/.test(c)) return '🧰';
  if (/^(s|fig|sticker|ssom|s20|s30|s45|toimg|tomp3|tomp4)/.test(c)) return '🖼️';
  if (/^(youtube|yt|play|tiktok|reels|insta|video|musica|baixar|spotify|deezer|soundcloud|gif|wallpaper|letra|cifra)/.test(c)) return '🎵';
  if (/^(bass|grave|estourado|earrape|esquilo|fino|chipmunk|grosso|demonio|vozrobo|reverb|eco|caverna|slowed|lento|nightcore|rapido|acelerar|reverso|audio8d|telefone|radio|subaquatico|alienvoz|chorusaudio|flanger|sussurro|volume|tovoice|efeitoaudio|addaudio|listaaudios|audiomenu)/.test(c)) return '🎧';
  if (/^(pb|sepia|negativo|blur|pixel|espelhar|pontacabeca|girar|brilho|escuro|saturado|deepfry|glitch|neon|desenho|vintage|vinheta|frio|quente|roxo|rosa|nitidez|quadrado|sombrio|efeitoimg)/.test(c)) return '🎨';
  if (/^(eventoaku|enviarakuma|soltarakuma|invocarakuma|statusakuma|encerrarakuma|ajudaakuma|akuma|rpgakuma)/.test(c)) return '🦋';
  if (/^(usar|combinarmiraculous|patrulhargrupo|detectaremocao)/.test(c)) return '🐞';
  if (/^(quote|fraseimg|tts|falarvoz|confissao|match|tinder|verunica|revelarfoto|statusmencionar|testarbemvindo)/.test(c)) return '✨';
  if (/^(entregarmiraculous|aceitarmiraculous|devolvermiraculous|juramentoladybug|caixaoficial|missao|miralore|escolhermiraculous|escolherpersonagem|meumiraculous|meupersonagem|listapersonagens|portadores|registrarmiraculous|removermiraculous|heroi|localparis|fusao|ladybug|catnoir|viperion|luka|miraculous)/.test(c)) return '🐞';
  if (/^(kwami|falar|conversarkwami|simih|tikki|plagg|sass|trixx|wayzz|pollen|nooroo|duusu|fluff|kaalki|longg|interpretar|minhaplaca)/.test(c)) return '✨';
  if (/^(roubar)/.test(c)) return '🕵️';
  if (/^(pix|transferir|depositar|sacar|banco|bolsa|investir|resgatar|cripto)/.test(c)) return '💸';
  if (/^(trabalhar|emprego|salario|promocao|horaextra|freelance|empresa|coletarlucro)/.test(c)) return '💼';
  if (/^(casa|movel|minhacasa)/.test(c)) return '🏠';
  if (/^(carro|garagem|passearcarro|viajar)/.test(c)) return '🏎️';
  if (/^(apostar|roletagold|cassino|raspadinha|loteria|abrirgoldsbox)/.test(c)) return '🎰';
  if (/^(golds|saldo|carteira|diario|semanal|mensal|minhavida|rankgolds|topricos|missoesgolds|comprar|comer)/.test(c)) return '💰';
  if (/^(pet|adotar|meupet)/.test(c)) return '🐾';
  if (/^(ppp|verdade|desafio|voud|gado|sorte|qi)/.test(c)) return '🎭';
  if (/^(ship|casar|aceitar|namorar|beijar|abracar|cafune|familia|bff|melhoramigo|darrep)/.test(c)) return '💖';
  if (/^(tarot|cartadodia|horoscopo|signos)/.test(c)) return '🔮';
  if (/^(procurado|wanted|wasted|preso|jail|triggered|lenda|mito|gadofoto|lixo|meme)/.test(c)) return '😂';
  if (/^(forca|termo|quemsoueu|adivinha|emoji|quiz|trivia|anagrama|dino|pular|correr|abaixar|ppt|dado)/.test(c)) return '🎮';
  if (/^(rp|rpg|d4|d6|d8|d10|d12|d20|d100|rolar|teste|criarficha|minhaficha)/.test(c)) return '🎲';
  if (/^(enigma|cesar|decesar|forcabruta|morse|demorse|runas|derunas|base64|atbash|caso|pista|cofre|misterio)/.test(c)) return '🔍';
  if (/^(cd|papel)/.test(c)) return '🌙';
  if (/^(natal|neve|arvore|enfeitar|presente|amigo|cartinha|ceia|boneco|flocos|contagemnatal|feliznatal)/.test(c)) return '❄️';
  if (/^(perfil|level|nivel|xp|rank|top|atividade|ativos|inativos|ultimamsg|estatisticasgrupo|statusbot|ping)/.test(c)) return '📊';
  if (/^(wiki|wikipedia|pesquisar|clima|traduzir|calculadora|curio|dev)/.test(c)) return '📚';
  if (/^(tocar|banda|minhabanda|fazershow|gravar|solo|riff|acorde|escala)/.test(c)) return '🎸';
  if (/^(classe|magia|arma|armadura|boss|invocarboss|atacarboss|duelar|meuheroiarena)/.test(c)) return '⚔️';
  if (/^(prova|simulado|tabuada|mediaescolar|formula|capital|boletim)/.test(c)) return '📝';
  if (/^(homemaranha|joias|vingadores|marvel|minecraft|roblox|anime|pokemon)/.test(c)) return '🕷️';
  if (/^(fonte|nick|kaomoji|simbolos|moldura|bio|paleta|status)/.test(c)) return '✒️';
  if (/^(receita)/.test(c)) return '🍳';
  if (/^(treino)/.test(c)) return '💪';
  if (/^(medidor|qual)/.test(c)) return '⚡';
  return '✦';
}

module.exports = { sugerirComandosParecidos, getEmojiReacao };
