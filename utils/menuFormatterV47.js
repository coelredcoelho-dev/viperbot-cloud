/**
 * ORGANIZADOR UNIVERSAL DE MENUS POR ETAPAS v47 (ESTÉTICA NATALINA VIPERBOT!)
 * - Quebra automaticamente QUALQUER categoria em blocos/etapas organizados (igual ao modelo limpo pedido pelo dono)
 * - Atribui um emoji específico para representar CADA comando
 * - Remove textos repetitivos genéricos ("Comando interativo X do ViperBot...")
 */

const EMOJI_EXATO = {
  // Banco & Economia
  rg: '🪪', criarrg: '📝', renovarrg: '🔄', editarrg: '✏️', consultarcpf: '🔍',
  carteira: '💳', banco: '🏦', vida: '❤️', dep: '📥', depositar: '📥', sacar: '📤',
  pix: '💸', transferir: '💸', upgradebanco: '🏦', ranking: '🏆', rankglobal: '🌍',
  topxp: '⭐', topmagnatas: '💎', topriqueza: '💎', resgatar: '🎁',
  imoveis: '🏢', coletar: '📥', empresa: '🏢', venderempresa: '🏷️', repararempresa: '🔧',
  emprestar: '🤝', devedores: '📜', pagaremp: '💵', topempresas: '🏆',
  carreira: '👔', trabalhar: '💼', diario: '📅', daily: '📅', passear: '🚶',
  minerar: '⛏️', pescar: '🎣', cacar: '🏹', explorar: '🗺️', lixo: '🗑️',
  fazenda: '🏡', fazendanome: '📝', topfazenda: '🏆', delfazenda: '❌',
  prefeitura: '🏛️', criareleicao: '🗳️', candidatar: '🙋', votar: '📝', votpref: '📊',
  caixa: '💰', doarcaixa: '📥', construir: '🏗️', nomear: '⚖️', demitir: '⚖️',
  perdoar: '🔓', soltar: '🔓', bloquear: '🚫', inflacao: '📈', pedagio: '🚧',
  feriado: '🏖️', estadositio: '🚨', festapublica: '🎊', multar: '👮', imposto: '💸',
  beneficio: '🏠', lei: '📜', anunciar: '📢', sabotar: '🤫', milicia: '🔫',
  desviar: '💼', impeachment: '⚖️', votarimp: '🗳️', decreto: '📜',
  crime: '🔫', roubar: '🥷', vinganca: '🩸', hackear: '💻', assaltobanco: '🏦',
  assaltar: '🚨', presos: '⛓️', subornar: '🤝', fuga: '🏃', golpe: '🚨', contrabando: '📦',
  tigrinho: '🐯', bicho: '🦓', foguetinho: '🚀', raspadinha: '🎟️', rifa: '🎫', roleta2: '🎰',
  loja: '🏪', comprar: '🛍️', vender: '🏷️', inventario: '🎒', daritem: '🎁',
  repararferramenta: '🛠️', alimento: '🍔', curar: '💉', clinica: '🏥', relaxar: '🛀', seguro: '🛡️',
  extrato: '📒', patrimonio: '💎', meta: '🎯', investir: '📈', bolsa: '📈',
  missoes: '📅', contrato: '📜', temporada: '🌙', conquistas: '🏆', perfilgolds: '🪪',
  prestigio: '👑', especializacao: '🎓', especialidades: '🎓', reputacao: '⭐',
  feira: '🏷️', ofertas: '🏷️', anunciaritem: '📢', compraroferta: '🛒', cancelaroferta: '❌',
  reliquias: '💎', venderreliquia: '💰', logistica: '🚛', commodities: '📊',
  sociedade: '🏢', organizacao: '☠️', scorefinanceiro: '💳', financiamento: '🧮',
  abatedouro: '🏭', mercado: '🏪', mercadonome: '📝', turfe: '🏇', batata: '🥔', passar: '⏩',
  futebol: '⚽', jogador: '⚽', partida: '🏟️', assinar: '✍️', campeonatos: '🏆',
  patrocinador: '🤝', x1: '⚔️', aceitarx1: '✅', recusarx1: '❌',
  // Figurinhas & Mídia
  s: '🖼️', f: '🖼️', fig: '🎭', sticker: '🖼️', redonda: '⭕', balao: '💬',
  attp: '🌈', attp2: '✨', brat: '🟩', brat2: '🖤', bratanimado: '🎞️',
  bratbranco: '⬜', bratrosa: '🩷', bratvinho: '🍷', figtexto: '✍️',
  sfundo: '🪄', removerfundo: '🪄', toimg: '🖼️', togif: '🎞️', tomp3: '🎵', tomp4: '🎬',
  figaudio: '🔊', figurinhasom: '🔊', figurinhasom2: '🔊', ssom: '🔊', stickersom: '🔊',
  autorename: '🏷️', delrename: '🗑️', rename: '✏️', stickerly: '📦',
  qc: '💬', qc2: '🗯️', qcclaro: '🤍', qcvermelho: '❤️', qcnatal: '🎄', fakemsg: '📩',
  mcchat: '⛏️', mcchatfig: '⛏️', emojimix: '🎭', emoji: '😛',
  // Kwamis & Miraculous
  personalidade: '🎭', humor: '😊', opinar: '💭', vontadekwami: '✨', atitudekwami: '⚡',
  rebelar: '💢', brigakwami: '🔥', desafiarkwami: '🎯', reagirkwami: '👀',
  duplakwami: '🦋', discutirkwamis: '🗣️', conversarkwamis: '💬', rivalidadekwamis: '⚔️',
  memoriaancestral: '📜', miraculous: '🐞', portadorkwami: '🤝', lembrancakwami: '💭',
  transformacao: '⚡', reuniaokwamis: '🏛️', debate: '🎙️',
  pedirdesculpa: '💖', carinho: '🥰', caladokwami: '❄️', unificar: '⚡', despertarpoder: '🌟',
  // Downloads & Vozes
  play: '🎵', youtube: '▶️', video: '🎬', tiktok: '🎵', tiktoksearch: '🎬',
  pinterest: '📌', pinterestsearch: '📌', pinsearch: '📌', mediafire: '📦',
  vozluka: '🎸', vozia: '🎙️', dublar: '🎙️', labs: '🎙️', listavozes: '📋', traduzirvoz: '🌍',
  // Pets & Pokémon
  pet: '🐾', mypet: '🐾', regpet: '🥚', verpet: '👀', delpet: '🗑️', reviverpet: '💎',
  nomepet: '🏷️', fotopet: '📸', sexopet: '⚧️', alimentarpet: '🍖', banharpet: '🛁',
  cagarpet: '🚽', brincarpet: '🎾', passearpet: '🚶', remediopet: '💊', lojapet: '🛍️',
  comprarcoins: '🪙', comprarpet: '🛒', convitetutor: '🤝', excluirtutor: '❌', sairtutor: '🚪',
  xpdiario: '⭐', oponentes: '⚔️', atacarpet: '⚔️', historicopet: '📜', duelopet: '💰',
  pets: '🐾', rankpet: '🏆', evoluirpet: '🧬', bestiariopet: '📖', familiapet: '🌳',
  pokemon: '⚡', pokedex: '📕', pokeshop: '🛒', compraritem: '🛍️', capturar: '🔴',
  // Natal & Jogos
  arvoredogrupo: '🎄', enfeitararvore: '⭐', boladeneve: '❄️', rankneve: '🏆',
  cartinhanatal: '✉️', amigosecretogrupo: '🎁', roletanatalina: '🎡', treno: '🛷',
  meiasurpresa: '🧦', ceiadogrupo: '🍗', placaneve: '❄️', statusnatal: '⏰',
  ship: '💘', shipp: '💘', casal: '💞', ppp: '💘', dino: '🦖', viperdash: '⚡',
  forca: '🪢', adivinhar: '🔮', bandeira: '🏳️', '21': '🂡', termochat: '🟩',
  falta: '⚽', baterfalta: '⚽', roletarussa2: '🔫', tiro: '💥',
  // IA & Admin
  gpt: '🧠', bot: '🤖', menuweb: '🎄', arcade: '🎮',
  ban: '🔨', warn: '⚠️', advertir: '⚠️', blacklist: '🚫', whitelist: '✅',
  antilink: '🔗', manutencao: '🔧', listargrupos: '🌐', estatisticasbot: '📊'
};

function emojiParaComando(cmdRaw) {
  const c = String(cmdRaw || '').toLowerCase();
  if (EMOJI_EXATO[c]) return EMOJI_EXATO[c];
  if (/natal|noel|neve|arvore|ceia|treno|rena|biscoito|bengala|panetone|guirlanda|pisca|estrela|lareira|virada|fogos/.test(c)) return '🎄';
  if (/^ia|gpt|gemini|grok|bot|corretor|resumir/.test(c)) return '🧠';
  if (/^busca|stalk|wiki|cep|clima|pesquisa/.test(c)) return '🔎';
  if (/fig|sticker|brat|attp|qc|emoji|fundo|rename/.test(c)) return '🎨';
  if (/voz|dublar|audio|som|play|musica|acorde|ritmo|show|solo|vinil|cifra|letra|spotify|lastfm/.test(c)) return '🎵';
  if (/video|tiktok|insta|youtube|yt|pin|mediafire|gif|wallpaper|baixar/.test(c)) return '📥';
  if (/pet|filhote|bestiario/.test(c)) return '🐾';
  if (/poke|pokedex|capturar/.test(c)) return '⚡';
  if (/kwami|miraculous|akuma|amok|unificar|transform/.test(c)) return '🦋';
  if (/gold|banco|pix|dep|sacar|loja|comprar|vender|bolsa|commod|imove|empres|caixa|prefeitura|leilao|financi|score/.test(c)) return '🪙';
  if (/ship|casal|namor|casar|beij|abrac|tinder|curtir|amei|amor|dupla|almagemea/.test(c)) return '💘';
  if (/ban|warn|adv|mute|anti|black|white|lock|fechar|abrir|promover|rebaixar|adm|dono|manutencao|log/.test(c)) return '🛡️';
  if (/rank|top|pontos|level|xp|trofeu|medalha|oscar/.test(c)) return '🏆';
  if (/mat_|fis_|qui_|bio_|hist_|geo_|port_|ing_|esp_|fra_|jap_|calc|estudo|dica|foco|pausa/.test(c)) return '📚';
  if (/rpg|espada|escudo|mago|dragao|bau|missao|boss|arena|duelo|gladiador|ninja|viking|pirata/.test(c)) return '⚔️';
  if (/chute|gol|basquete|tenis|volei|skate|surf|boliche|boxe|corrida|futebol|falta|drift|kart/.test(c)) return '⚽';
  if (/poker|truco|uno|dado|bingo|roleta|tigrinho|bicho|foguete|raspadinha|rifa|carta/.test(c)) return '🎲';
  if (/planeta|cosmos|espaco|marte|foguete|galaxia|robo|cyber/.test(c)) return '🚀';
  if (/cafe|pizza|bolo|doce|receita|comida|lanche|chef|cozinha/.test(c)) return '🍰';
  if (/animal|bioma|mar|floresta|flor|natureza/.test(c)) return '🌿';
  if (/pais|cidade|viagem|destino|passaporte|capital/.test(c)) return '✈️';
  if (/enigma|logica|paradoxo|charada|quiz|forca|termo|anagrama/.test(c)) return '🧩';
  return '❄️';
}

// Etapas temáticas pré-definidas para os menus gigantes ficarem super limpos!
const ETAPAS_PREDEFINIDAS = {
  menugold: [
    { tit: '🏦 𝙱𝙰𝙽𝙲𝙾 & 𝙿𝙴𝚁𝙵𝙸𝙻', match: /^(rg|criarrg|renovarrg|editarrg|consultarcpf|carteira|banco|vida|dep|sacar|pix|upgradebanco|ranking|rankglobal|goldglobal|topxp|topmagnatas|resgatar|comprargolds|patrimonio|topriqueza|extrato|scorefinanceiro|perfilgolds|prestigio)$/ },
    { tit: '💼 𝙽𝙴𝙶𝙾́𝙲𝙸𝙾𝚂 & 𝙴𝙼𝙿𝚁𝙴𝚂𝙰𝚂', match: /^(imoveis|coletar|empresa|venderempresa|repararempresa|topempresas|emprestar|devedores|pagaremp|sociedade|organizacao|abatedouro|mercado|mercadonome|logistica|commodities|bolsa|financiamento|investir)$/ },
    { tit: '⛏️ 𝚃𝚁𝙰𝙱𝙰𝙻𝙷𝙾, 𝙼𝙸𝚂𝚂𝙾̃𝙴𝚂 & 𝙵𝙰𝚉𝙴𝙽𝙳𝙰', match: /^(carreira|trabalhar|diario|passear|minerar|pescar|cacar|explorar|lixo|fazenda|delfazenda|missoes|contrato|temporada|conquistas|meta|especializacao|especialidades|reputacao)$/ },
    { tit: '🏛️ 𝙿𝚁𝙴𝙵𝙴𝙸𝚃𝚄𝚁𝙰 & 𝙲𝚁𝙸𝙼𝙴 𝚁𝙿', match: /^(prefeitura|decreto|votpref|finalizarvotos|crime|roubar|vinganca|hackear|assaltobanco|assaltar|presos|subornar|fuga|golpe|contrabando|acao|vendernpc)$/ },
    { tit: '🎲 𝙲𝙰𝚂𝚂𝙸𝙽𝙾, 𝙵𝚄𝚃𝙴𝙱𝙾𝙻 & 𝚇𝟷', match: /^(tigrinho|bicho|foguetinho|raspadinha|rifa|roleta2|turfe|batata|passar|jogosgold|historicoouro|statsouro|x1|aceitarx1|recusarx1|futebol|jogador|partida|assinar|campeonatos|patrocinador|transferencia|renovartime|lance|medico|cirurgia|apostartime)$/ },
    { tit: '🛒 𝙻𝙾𝙹𝙰, 𝙵𝙴𝙸𝚁𝙰 & 𝚁𝙴𝙻𝙸́𝚀𝚄𝙸𝙰𝚂', match: /^(loja|comprar|vender|inventario|daritem|repararferramenta|alimento|curar|clinica|relaxar|seguro|feira|ofertas|anunciaritem|compraroferta|cancelaroferta|reliquias|venderreliquia)$/ }
  ],
  menufig: [
    { tit: '🖼️ 𝙲𝚁𝙸𝙰𝚁 & 𝚁𝙴𝙲𝙾𝚁𝚃𝙰𝚁', match: /^(s|f|fig|sticker|sa|sr|sf|redonda|balao|sfundo|removerfundo|toimg|togif)$/ },
    { tit: '🟩 𝙱𝚁𝙰𝚃, 𝙰𝚃𝚃𝙿 & 𝙲𝙸𝚃𝙰𝙲̧𝙾̃𝙴𝚂', match: /^(brat|attp|figtexto|qc|fakemsg|falazap|mcchat|ly)/ },
    { tit: '🔊 𝙵𝙸𝙶𝚄𝚁𝙸𝙽𝙷𝙰 𝙲𝙾𝙼 𝚂𝙾𝙼 & 𝚁𝙴𝙽𝙰𝙼𝙴', match: /^(figaudio|figurinhasom|ssom|stickersom|autorename|delrename|rename)/ },
    { tit: '🎭 𝙿𝙰𝙲𝙺𝚂 & 𝙴𝙼𝙾𝙹𝙸𝚂', match: /^(figgatos|figemoji|figroblox|figmeme|figanime|figcoreana|figraiva|figengracada|figdesenho|stickerly|pesquisafig|emojimix|emoji|pack)/ },
    { tit: '✨ 𝙴𝙵𝙴𝙸𝚃𝙾𝚂 𝚅𝙸𝚂𝚄𝙰𝙸𝚂 & 𝙶𝙸𝙵𝚂', match: /.*/ }
  ],
  menupet: [
    { tit: '🏠 𝙸𝙽𝙸́𝙲𝙸𝙾 & 𝙿𝙴𝚁𝚂𝙾𝙽𝙰𝙻𝙸𝚉𝙰𝙲̧𝙰̃𝙾', match: /^(pet|mypet|verpet|regpet|delpet|reviverpet|nomepet|fotopet|sexopet|sistempet|pets)$/ },
    { tit: '❤️ 𝙲𝚄𝙸𝙳𝙰𝙳𝙾𝚂 & 𝙴𝚅𝙾𝙻𝚄𝙲̧𝙰̃𝙾', match: /^(alimentarpet|banharpet|cagarpet|brincarpet|passearpet|remediopet|dormir|banheiropet|xpdiario|evoluirpet|habilidadespet|missoespet|diariopet|eventopet|academiapet|mutarpet|fossilpet)$/ },
    { tit: '🛍️ 𝙻𝙾𝙹𝙰, 𝙵𝙰𝙼𝙸́𝙻𝙸𝙰 & 𝚃𝚄𝚃𝙾𝚁𝙴𝚂', match: /^(lojapet|comprarcoins|comprarpet|inventariopet|compraritempet|usaritempet|convitetutor|excluirtutor|sairtutor|doarpet|familiapet|verfilhote|treinarfilhote|bestiariopet|divorciarpet|visitar)$/ },
    { tit: '⚔️ 𝙱𝙰𝚃𝙰𝙻𝙷𝙰𝚂 & 𝚁𝙰𝙽𝙺𝙸𝙽𝙶', match: /.*/ }
  ],
  menukwamiv22: [
    { tit: '🎭 𝙿𝙴𝚁𝚂𝙾𝙽𝙰𝙻𝙸𝙳𝙰𝙳𝙴 & 𝙸𝙽𝙸𝙲𝙸𝙰𝚃𝙸𝚅𝙰', match: /^(personalidade|humor|humorkwami|opinar|vontadekwami|atitudekwami|rebelar|brigakwami|desafiarkwami|reagirkwami|fechokwami|conselhokwami|reclamar|fofoca|kwami|surpreender|preferencias)/ },
    { tit: '🦋 𝙸𝙽𝚃𝙴𝚁𝙰𝙲̧𝙰̃𝙾 𝙴𝙽𝚃𝚁𝙴 𝙺𝚆𝙰𝙼𝙸𝚂', match: /^(duplakwami|discutirkwamis|conversarkwamis|rivalidadekwamis|reuniaokwamis|reuniao|debate)/ },
    { tit: '📜 𝙻𝙾𝚁𝙴, 𝙼𝙴𝙼𝙾́𝚁𝙸𝙰 & 𝙿𝙾𝙳𝙴𝚁', match: /^(memoriaancestral|miraculous|portadorkwami|lembranca|transforma|unificar|despertarpoder|poderabsoluto)/ },
    { tit: '🎄 𝚅𝙸́𝙽𝙲𝚄𝙻𝙾, 𝙻𝙾𝙾𝙺 & 𝙲𝚄𝙸𝙳𝙰𝙳𝙾𝚂', match: /.*/ }
  ]
};

function limparDescCurta(cmd, descRaw) {
  const d = String(descRaw || '').trim();
  if (!d || /^comando interativo\b/i.test(d)) return '';
  return d.length > 52 ? d.slice(0, 49) + '...' : d;
}

function agruparEmEtapas(catCmd, unicos) {
  const pre = ETAPAS_PREDEFINIDAS[catCmd];
  if (pre) {
    const grupos = pre.map(e => ({ tit: e.tit, cmds: [] }));
    for (const c of unicos) {
      let colocado = false;
      for (let i = 0; i < pre.length; i++) {
        if (pre[i].match.test(c)) {
          grupos[i].cmds.push(c);
          colocado = true;
          break;
        }
      }
      if (!colocado) grupos[grupos.length - 1].cmds.push(c);
    }
    return grupos.filter(g => g.cmds.length > 0);
  }

  // Agrupamento inteligente automático por tema/prefixo ou blocos limpos de até 14 comandos!
  if (unicos.length <= 16) {
    return [{ tit: '🎄 𝙲𝙾𝙼𝙰𝙽𝙳𝙾𝚂 𝙳𝙸𝚂𝙿𝙾𝙽𝙸́𝚅𝙴𝙸𝚂', cmds: unicos }];
  }

  // Agrupamento semântico automático para categorias médias/grandes!
  const buckets = [
    { tit: '🎄 𝙽𝙰𝚃𝙰𝙻 & 𝙸𝙽𝚃𝙴𝚁𝙰𝚃𝙸𝚅𝙾𝚂', match: /natal|neve|arvore|treno|ceia|meia|boladeneve|cartinha|noel|bengala|biscoito|virada|fogos|mcchat/, cmds: [] },
    { tit: '🧠 𝙸𝙽𝚃𝙴𝙻𝙸𝙶𝙴̂𝙽𝙲𝙸𝙰 𝙰𝚁𝚃𝙸𝙵𝙸𝙲𝙸𝙰𝙻', match: /^ia|gpt|gemini|grok|bot|corretor|resumir/, cmds: [] },
    { tit: '🔎 𝙱𝚄𝚂𝙲𝙰𝚂 & 𝚂𝚃𝙰𝙻𝙺𝙴𝚁𝚂', match: /^busca|stalk|wiki|cep|clima|personagem/, cmds: [] },
    { tit: '⚽ 𝙴𝚂𝙿𝙾𝚁𝚃𝙴𝚂 & 𝚅𝙴𝙻𝙾𝙲𝙸𝙳𝙰𝙳𝙴', match: /chute|basquete|tenis|volei|skate|surf|boliche|boxe|corrida|golfe|natacao|ciclismo|sinuca|pingpong|escalada|parkour|dardos|drift|moto|jetpack|trem|heli|drone|esqui|balao|foguete|tirolesa|kart|cyber/, cmds: [] },
    { tit: '🎲 𝙲𝙰𝚁𝚃𝙰𝚂, 𝙰𝚁𝙴𝙽𝙰 & 𝙰𝚅𝙴𝙽𝚃𝚄𝚁𝙰', match: /poker|truco|uno|baccarat|caca|raspadinha|dados|domino|buraco|carta|bingo|roleta|moeda|cofre|leilao|arena|duelo|guerra|paintball|laser|sumo|katana|mago|mecha|tanque|navio|cauboi|ninja|viking|dragon|torneio|gladiador|ilha|apocalipse|bunker|selva|antartida|vulcao|espaco|submarino|piramide|mansao|fuga|mina|safari|naufragio|deserto|lab|rpg/, cmds: [] },
    { tit: '💘 𝙳𝚄𝙿𝙻𝙰𝚂, 𝚂𝙷𝙸𝙿𝚂 & 𝚂𝙾𝙲𝙸𝙰𝙻', match: /ship|dupla|alma|amigo|rival|fofoca|casal|parceiro|trocar|combinacao|elogio|abraco|highfive|presente|convite|pizza|emprestar|viajar|segredo|padrinho|cantada|ciume|casamento|admirador|bomdia|boatarde|boanoite|sextou|brinde|festa/, cmds: [] },
    { tit: '📚 𝙴𝚂𝚃𝚄𝙳𝙾𝚂, 𝙲𝚄𝙻𝚃𝚄𝚁𝙰 & 𝙳𝙸𝙲𝙰𝚂', match: /^(mat_|fis_|qui_|bio_|hist_|geo_|port_|ing_|esp_|fra_|jap_|dica|foco|pausa|indica_|top_|game_|som_|fato_|quiz_)/, cmds: [] },
    { tit: '✨ 𝙴𝚇𝚃𝚁𝙰𝚂 & 𝙳𝙸𝚅𝙴𝚁𝚂𝙰̃𝙾', match: /.*/, cmds: [] }
  ];

  for (const c of unicos) {
    for (const b of buckets) {
      if (b.match.test(c)) { b.cmds.push(c); break; }
    }
  }
  const ativos = buckets.filter(b => b.cmds.length > 0);
  if (ativos.length >= 2) {
    // Se algum bloco ficou gigante (>30 itens), divide em sub-blocos de 25 para conforto visual!
    const finalBlocos = [];
    for (const b of ativos) {
      if (b.cmds.length <= 28) {
        finalBlocos.push({ tit: b.tit, cmds: b.cmds });
      } else {
        let parte = 1;
        for (let i = 0; i < b.cmds.length; i += 25) {
          finalBlocos.push({ tit: `${b.tit} · 𝙿𝚃 ${parte}`, cmds: b.cmds.slice(i, i + 25) });
          parte++;
        }
      }
    }
    return finalBlocos;
  }

  // Fallback limpo em blocos de 15 comandos
  const blocos = [];
  for (let i = 0; i < unicos.length; i += 15) {
    blocos.push({ tit: `❄️ 𝙴𝚃𝙰𝙿𝙰 ${blocos.length + 1}`, cmds: unicos.slice(i, i + 15) });
  }
  return blocos;
}

function formatarMenuOrganizadoPorEtapas({ catCmd, nomeCat, subCat, listaCmds, pref = '!', descreverFn }) {
  const unicos = [...new Set(listaCmds || [])];
  const etapas = agruparEmEtapas(catCmd, unicos);
  const mostrarDesc = unicos.length <= 26;

  const topo =
    `╔═════ ∘◦ 🎄 ◦∘ ═════╗\n` +
    `        𝐕𝐈𝐏𝐄𝐑𝐁𝐎𝐓 · 𝐍𝐀𝐓𝐀𝐋\n` +
    `╚═════ ∘◦ 🎄 ◦∘ ═════╝\n` +
    `🎅 *${nomeCat}* _(${unicos.length} comandos)_\n` +
    (subCat ? `❄️ _${subCat}_\n` : '') + `\n`;

  const blocosTxt = etapas.map(et => {
    const linhas = et.cmds.map(c => {
      const em = emojiParaComando(c);
      const d = mostrarDesc && typeof descreverFn === 'function' ? limparDescCurta(c, descreverFn(c)) : '';
      return d ? `┃ ${em} *${pref}${c}* — _${d}_` : `┃ ${em} ${pref}${c}`;
    }).join('\n');
    return (
      `┏━────╯❄️╰────━┓\n` +
      `*┣━━「 ${et.tit} 」*\n` +
      `┃\n` +
      `${linhas}\n` +
      `┗━────╮❄️╭────━┛`
    );
  }).join('\n');

  const rodape =
    `\n\n͝ ⏝ ‿ ︶ 🍬 🍪 ︶ ‿ ⏝ ͝\n` +
    `💡 _Dúvida? Pergunte *${pref}bot o que faz ${pref}comando* ou abra *${pref}menuweb*!_ ( ˘͈ ᵕ ˘͈ )❄️`;

  return topo + blocosTxt + rodape;
}

module.exports = {
  emojiParaComando,
  formatarMenuOrganizadoPorEtapas
};
