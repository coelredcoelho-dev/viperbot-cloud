const { aplicarFonte, estilizarBoldItalic, paraSmallCaps, getTemaAtivoChat, kaomojiDaEra } = require('./natal');
const { getKwamiVoice } = require('./kwamiAI');

/**
 * ORGANIZADOR ARTÍSTICO DE MENUS v49 — ESTILO FICHA + EMOJIS BASEADOS NO KWAMI (ZERO REPETIÇÃO!)
 * - Estética inspirada na Ficha Oficial: ୨୧ 𓂃 ࣪˖ ִֶָ · ꫂ᷼ ♱ᩙ ࡙ · ꐎꐎ ☾ ︵͡⌒ ﹗ · ͝ ⏝ ‿ ︶ ᩥ ᩥ ︶ ‿ ⏝ ͝
 * - Fontes variadas nos títulos e etapas (boldScript, boldItalic, smallCaps)
 * - Mais de 220 emojis semânticos exatos + rotação inteligente baseada no Kwami (nunca repete ❄️ em tudo!)
 */

const EMOJI_EXATO = {
  // Prints, Plaquinhas & Redes (fix completo do print 216043.jpg!)
  lenda: '👑', fofoqueiro: '🗣️', sumido: '👻', boletim: '📑', multasocial: '🚔',
  certidaovip: '📜', nota10: '🌟', printdm: '💌', dmx: '💬', printdmx: '📩',
  fakechat: '🗯️', printx: '🐦', printtweet: '🪶', tweetprint: '✍️', postx: '📢',
  printinsta: '📸', postinsta: '🎞️', instapost: '🖼️', printstory: '📱', storyinsta: '✨',
  instastory: '🌈', printtiktok: '🎬', tiktokprint: '🎵', printtvi: '📺', printnoticia: '📰',
  printladyblog: '🐞', ladyblogprint: '🐞', printspotify: '🎧', spotifyprint: '🎧',
  printwhatsapp: '💚', cancelado: '🚫', procurado: '🤠', procuradovivo: '🤠',
  preso: '⛓️', presopolicial: '🚔', cadeia: '🔒', passaportevip: '🛂', carteirinha: '🪪',
  trouxacertificado: '🤡', casalperfeito: '💍', naodenemagua: '💧', placacustom: '🪧',
  criarplaca: '🎨', falazap: '💬', quotezap: '🗯️', figzap: '🏷️', conversazap: '🗨️',
  figconversazap: '🫧', comentariott: '💭', ttcomentario: '💭', figtiktok: '🎞️',
  // Banco & Economia
  rg: '🪪', criarrg: '📝', renovarrg: '🔄', editarrg: '✏️', consultarcpf: '🔍',
  carteira: '💳', banco: '🏦', vida: '❤️', dep: '📥', depositar: '📥', sacar: '📤',
  pix: '💸', transferir: '💸', upgradebanco: '🏛️', ranking: '🏆', rankglobal: '🌍',
  topxp: '⭐', topmagnatas: '💎', topriqueza: '💰', resgatar: '🎁',
  imoveis: '🏢', coletar: '📦', empresa: '🏭', venderempresa: '🏷️', repararempresa: '🔧',
  emprestar: '🤝', devedores: '📜', pagaremp: '💵', topempresas: '📈',
  carreira: '👔', trabalhar: '💼', diario: '📅', daily: '📅', passear: '🚶',
  minerar: '⛏️', pescar: '🎣', cacar: '🏹', explorar: '🗺️', lixo: '🗑️',
  fazenda: '🏡', fazendanome: '🌱', topfazenda: '🌾', delfazenda: '❌',
  prefeitura: '🏛️', criareleicao: '🗳️', candidatar: '🙋', votar: '✅', votpref: '📊',
  caixa: '💰', doarcaixa: '🎁', construir: '🏗️', nomear: '⚖️', demitir: '📋',
  perdoar: '🕊️', soltar: '🔓', bloquear: '🚫', inflacao: '📈', pedagio: '🚧',
  feriado: '🏖️', estadositio: '🚨', festapublica: '🎊', multar: '👮', imposto: '🧾',
  beneficio: '🏠', lei: '📜', anunciar: '📢', sabotar: '🤫', milicia: '⚔️',
  desviar: '💼', impeachment: '⚖️', votarimp: '🗳️', decreto: '📜',
  crime: '🎭', roubar: '🥷', vinganca: '⚡', hackear: '💻', assaltobanco: '🏦',
  assaltar: '🚨', presos: '⛓️', subornar: '🤝', fuga: '🏃', golpe: '🃏', contrabando: '📦',
  tigrinho: '🐯', bicho: '🦓', foguetinho: '🚀', raspadinha: '🎟️', rifa: '🎫', roleta2: '🎰',
  loja: '🏪', comprar: '🛍️', vender: '🏷️', inventario: '🎒', daritem: '🎁',
  repararferramenta: '🛠️', alimento: '🍔', curar: '💉', clinica: '🏥', relaxar: '🛀', seguro: '🛡️',
  extrato: '📒', patrimonio: '💎', meta: '🎯', investir: '📈', bolsa: '📊',
  missoes: '🧭', contrato: '📜', temporada: '🌙', conquistas: '🏅', perfilgolds: '🪪',
  prestigio: '👑', especializacao: '🎓', especialidades: '🎓', reputacao: '⭐',
  feira: '🎪', ofertas: '🏷️', anunciaritem: '📢', compraroferta: '🛒', cancelaroferta: '❌',
  reliquias: '🏺', venderreliquia: '💰', logistica: '🚛', commodities: '📊',
  sociedade: '🤝', organizacao: '🏴', scorefinanceiro: '💳', financiamento: '🧮',
  abatedouro: '🏭', mercado: '🛒', mercadonome: '🏷️', turfe: '🏇', batata: '🥔', passar: '⏩',
  futebol: '⚽', jogador: '🏃', partida: '🏟️', assinar: '✍️', campeonatos: '🏆',
  patrocinador: '🤝', x1: '⚔️', aceitarx1: '✅', recusarx1: '❌',
  // Figurinhas & Mídia
  s: '🖼️', f: '🖼️', fig: '🎭', sticker: '🖼️', redonda: '⭕', balao: '💬',
  attp: '🌈', attp2: '✨', brat: '🟩', brat2: '🖤', bratanimado: '🎞️',
  bratbranco: '⬜', bratrosa: '🩷', bratvinho: '🍷', figtexto: '✍️',
  sfundo: '🪄', removerfundo: '🪄', toimg: '🖼️', togif: '🎞️', tomp3: '🎵', tomp4: '🎬',
  figaudio: '🔊', figurinhasom: '🔊', figurinhasom2: '🎧', ssom: '🔊', stickersom: '🔊',
  autorename: '🏷️', delrename: '🗑️', rename: '✏️', stickerly: '📦',
  qc: '💬', qc2: '🗯️', qcclaro: '🤍', qcvermelho: '❤️', qcnatal: '🎄', fakemsg: '📩',
  mcchat: '⛏️', mcchatfig: '🧱', emojimix: '🎭', emoji: '😛',
  // Kwamis & Miraculous
  personalidade: '🎭', humor: '😊', opinar: '💭', vontadekwami: '✨', atitudekwami: '⚡',
  rebelar: '💢', brigakwami: '🔥', desafiarkwami: '🎯', reagirkwami: '👀',
  duplakwami: '🦋', discutirkwamis: '🗣️', conversarkwamis: '💬', rivalidadekwamis: '⚔️',
  memoriaancestral: '📜', miraculous: '🐞', portadorkwami: '🤝', lembrancakwami: '🫧',
  transformacao: '⚡', reuniaokwamis: '🏛️', debate: '🎙️',
  pedirdesculpa: '💖', carinho: '🥰', caladokwami: '❄️', unificar: '🌀', despertarpoder: '🌟',
  // Downloads & Vozes
  play: '🎵', youtube: '▶️', video: '🎬', tiktok: '🎵', tiktoksearch: '🎬',
  pinterest: '📌', pinterestsearch: '📌', pinsearch: '📌', mediafire: '📦',
  vozluka: '🎸', vozia: '🎙️', dublar: '🎙️', labs: '🎛️', listavozes: '📋', traduzirvoz: '🌍',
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
  meiasurpresa: '🧦', ceiadogrupo: '🍗', placaneve: '⛄', statusnatal: '⏰',
  ship: '💘', shipp: '💘', casal: '💞', ppp: '💘', dino: '🦖', viperdash: '⚡',
  forca: '🪢', adivinhar: '🔮', bandeira: '🏳️', '21': '🂡', termochat: '🟩',
  falta: '⚽', baterfalta: '⚽', roletarussa2: '🎯', tiro: '💥',
  // IA & Admin
  gpt: '🧠', bot: '🤖', testaria: '⚡', verificaria: '🔍', detectaria: '🔍', eia: '🔍', menuweb: '🌐', arcade: '🎮',
  praia: '🏖️', drink: '🍹', caipirinha: '🍋', aguadecoco: '🥥', bronze: '☀️', calor: '🔥', onda: '🌊', surfar: '🏄', luau: '🔥', pordosol: '🌅', churrasco: '🍖', volei: '🏐', picole: '🍦', veraoenquete: '🗳️', lookverao: '🕶️', playlistverao: '🎵', vibesol: '☀️', duplapraia: '🏖️', quemsol: '☀️', temavipersun: '☀️', temaviperion: '🐍', temanatal: '🎄', temaglobal: '🎨',
  ban: '🔨', warn: '⚠️', advertir: '⚠️', blacklist: '🚫', whitelist: '✅',
  antilink: '🔗', manutencao: '🔧', listargrupos: '🌐', estatisticasbot: '📊'
};

function emojiParaComando(cmdRaw, kwId = 'sass', idx = 0) {
  const c = String(cmdRaw || '').toLowerCase();
  if (EMOJI_EXATO[c]) return EMOJI_EXATO[c];

  // Semântica detalhada (evita cair em ❄️ ou 📥 repetido!)
  if (/tweet|printx|postx/.test(c)) return '🐦';
  if (/insta|story/.test(c)) return '📸';
  if (/tiktok|reels/.test(c)) return '🎬';
  if (/print|placa|certidao|carteira|boletim|passaporte/.test(c)) return '🪧';
  if (/noticia|tvi|jornal|manchete|blog/.test(c)) return '📰';
  if (/dm|chat|fala|quote|conversa|msg/.test(c)) return '💬';
  if (/natal|noel|neve|arvore|ceia|treno|rena|biscoito|bengala|panetone|guirlanda|pisca|estrela|lareira|virada|fogos/.test(c)) {
    const p = ['🎄', '🎅', '🎁', '⭐', '🍬', '🍪', '🔔', '🧣'];
    return p[idx % p.length];
  }
  if (/^ia|gpt|gemini|grok|bot|corretor|resumir/.test(c)) return idx % 2 === 0 ? '🧠' : '✨';
  if (/^busca|stalk|wiki|cep|clima|pesquisa/.test(c)) return idx % 2 === 0 ? '🔎' : '🌐';
  if (/fig|sticker|brat|attp|qc|emoji|fundo|rename/.test(c)) return ['🎨', '🪄', '✨', '🖼️'][idx % 4];
  if (/voz|dublar|audio|som|play|musica|acorde|ritmo|show|solo|vinil|cifra|letra|spotify|lastfm/.test(c)) return ['🎵', '🎧', '🎸', '🎤'][idx % 4];
  if (/video|youtube|yt|pin|mediafire|gif|wallpaper|baixar/.test(c)) return ['🎞️', '📽️', '📌', '💾'][idx % 4];
  if (/pet|filhote|bestiario/.test(c)) return ['🐾', '🥚', '🐉', '🦴'][idx % 4];
  if (/poke|pokedex|capturar/.test(c)) return ['⚡', '🔴', '🌟', '🔥'][idx % 4];
  if (/kwami|miraculous|akuma|amok|unificar|transform/.test(c)) return ['🦋', '🐞', '🐍', '🐾', '🦊', '💎'][idx % 6];
  if (/gold|banco|pix|dep|sacar|loja|comprar|vender|bolsa|commod|imove|empres|caixa|prefeitura|leilao|financi|score/.test(c)) return ['🪙', '💰', '💎', '🏦'][idx % 4];
  if (/ship|casal|namor|casar|beij|abrac|tinder|curtir|amei|amor|dupla|almagemea/.test(c)) return ['💘', '💞', '💖', '💌'][idx % 4];
  if (/ban|warn|adv|mute|anti|black|white|lock|fechar|abrir|promover|rebaixar|adm|dono|manutencao|log/.test(c)) return ['🛡️', '⚔️', '🔒', '👑'][idx % 4];
  if (/rank|top|pontos|level|xp|trofeu|medalha|oscar/.test(c)) return ['🏆', '🥇', '⭐', '👑'][idx % 4];
  if (/mat_|fis_|qui_|bio_|hist_|geo_|port_|ing_|esp_|fra_|jap_|calc|estudo|dica|foco|pausa/.test(c)) return ['📚', '📐', '🧪', '🌍', '✍️'][idx % 5];
  if (/rpg|espada|escudo|mago|dragao|bau|missao|boss|arena|duelo|gladiador|ninja|viking|pirata/.test(c)) return ['⚔️', '🛡️', '🐉', '🗺️', '💎'][idx % 5];
  if (/chute|gol|basquete|tenis|volei|skate|surf|boliche|boxe|corrida|futebol|falta|drift|kart/.test(c)) return ['⚽', '🏀', '🏎️', '🥊', '🏆'][idx % 5];
  if (/poker|truco|uno|dado|bingo|roleta|tigrinho|bicho|foguete|raspadinha|rifa|carta/.test(c)) return ['🎲', '🃏', '🎰', '🎟️'][idx % 4];
  if (/planeta|cosmos|espaco|marte|foguete|galaxia|robo|cyber/.test(c)) return ['🚀', '🪐', '🌌', '🤖'][idx % 4];
  if (/cafe|pizza|bolo|doce|receita|comida|lanche|chef|cozinha/.test(c)) return ['🍰', '🍕', '☕', '🍪', '🧁'][idx % 5];
  if (/animal|bioma|mar|floresta|flor|natureza/.test(c)) return ['🌿', '🌊', '🌸', '🦊', '🦋'][idx % 5];
  if (/pais|cidade|viagem|destino|passaporte|capital/.test(c)) return ['✈️', '🗺️', '🗼', '🏖️'][idx % 4];
  if (/enigma|logica|paradoxo|charada|quiz|forca|termo|anagrama/.test(c)) return ['🧩', '🔮', '💡', '🎯'][idx % 4];

  // Fallback variado baseado nos 6 emojis do Kwami do usuário (ZERO repetição seguida!)
  const vKw = getKwamiVoice(kwId);
  const hash = [...c].reduce((acc, ch) => acc + ch.charCodeAt(0), idx * 7);
  return vKw.emojis[hash % vKw.emojis.length];
}

const ETAPAS_PREDEFINIDAS = {
  menugold: [
    { tit: '🏦 𝑩𝒂𝒏𝒄𝒐 & 𝑷𝒆𝒓𝒇𝒊𝒍', match: /^(rg|criarrg|renovarrg|editarrg|consultarcpf|carteira|banco|vida|dep|sacar|pix|upgradebanco|ranking|rankglobal|goldglobal|topxp|topmagnatas|resgatar|comprargolds|patrimonio|topriqueza|extrato|scorefinanceiro|perfilgolds|prestigio)$/ },
    { tit: '💼 𝑵𝒆𝒈𝒐́𝒄𝒊𝒐𝒔 & 𝑬𝒎𝒑𝒓𝒆𝒔𝒂𝒔', match: /^(imoveis|coletar|empresa|venderempresa|repararempresa|topempresas|emprestar|devedores|pagaremp|sociedade|organizacao|abatedouro|mercado|mercadonome|logistica|commodities|bolsa|financiamento|investir)$/ },
    { tit: '⛏️ 𝑻𝒓𝒂𝒃𝒂𝒍𝒉𝒐, 𝑴𝒊𝒔𝒔𝒐̃𝒆𝒔 & 𝑭𝒂𝒛𝒆𝒏𝒅𝒂', match: /^(carreira|trabalhar|diario|passear|minerar|pescar|cacar|explorar|lixo|fazenda|delfazenda|missoes|contrato|temporada|conquistas|meta|especializacao|especialidades|reputacao)$/ },
    { tit: '🏛️ 𝑷𝒓𝒆𝒇𝒆𝒊𝒕𝒖𝒓𝒂 & 𝑪𝒓𝒊𝒎𝒆 𝑹𝑷', match: /^(prefeitura|decreto|votpref|finalizarvotos|crime|roubar|vinganca|hackear|assaltobanco|assaltar|presos|subornar|fuga|golpe|contrabando|acao|vendernpc)$/ },
    { tit: '🎲 𝑪𝒂𝒔𝒔𝒊𝒏𝒐, 𝑭𝒖𝒕𝒆𝒃𝒐𝒍 & 𝑿𝟏', match: /^(tigrinho|bicho|foguetinho|raspadinha|rifa|roleta2|turfe|batata|passar|jogosgold|historicoouro|statsouro|x1|aceitarx1|recusarx1|futebol|jogador|partida|assinar|campeonatos|patrocinador|transferencia|renovartime|lance|medico|cirurgia|apostartime)$/ },
    { tit: '🛒 𝑳𝒐𝒋𝒂, 𝑭𝒆𝒊𝒓𝒂 & 𝑹𝒆𝒍𝒊́𝒒𝒖𝒊𝒂𝒔', match: /.*/ }
  ],
  menufig: [
    { tit: '🖼️ 𝑪𝒓𝒊𝒂𝒓 & 𝑹𝒆𝒄𝒐𝒓𝒕𝒂𝒓', match: /^(s|f|fig|sticker|sa|sr|sf|redonda|balao|sfundo|removerfundo|toimg|togif)$/ },
    { tit: '🟩 𝑩𝒓𝒂𝒕, 𝑨𝑻𝑻𝑷 & 𝑪𝒊𝒕𝒂𝒄̧𝒐̃𝒆𝒔', match: /^(brat|attp|figtexto|qc|fakemsg|falazap|mcchat|ly)/ },
    { tit: '🔊 𝑭𝒊𝒈𝒖𝒓𝒊𝒏𝒉𝒂 𝒄𝒐𝒎 𝑺𝒐𝒎 & 𝑹𝒆𝒏𝒂𝒎𝒆', match: /^(figaudio|figurinhasom|ssom|stickersom|autorename|delrename|rename)/ },
    { tit: '🎭 𝑷𝒂𝒄𝒌𝒔 & 𝑬𝒎𝒐𝒋𝒊𝒔', match: /^(figgatos|figemoji|figroblox|figmeme|figanime|figcoreana|figraiva|figengracada|figdesenho|stickerly|pesquisafig|emojimix|emoji|pack)/ },
    { tit: '✨ 𝑬𝒇𝒆𝒊𝒕𝒐𝒔 𝑽𝒊𝒔𝒖𝒂𝒊𝒔 & 𝑮𝑰𝑭𝒔', match: /.*/ }
  ],
  menupet: [
    { tit: '🏠 𝑰𝒏𝒊́𝒄𝒊𝒐 & 𝑷𝒆𝒓𝒔𝒐𝒏𝒂𝒍𝒊𝒛𝒂𝒄̧𝒂̃𝒐', match: /^(pet|mypet|verpet|regpet|delpet|reviverpet|nomepet|fotopet|sexopet|sistempet|pets)$/ },
    { tit: '❤️ 𝑪𝒖𝒊𝒅𝒂𝒅𝒐𝒔 & 𝑬𝒗𝒐𝒍𝒖𝒄̧𝒂̃𝒐', match: /^(alimentarpet|banharpet|cagarpet|brincarpet|passearpet|remediopet|dormir|banheiropet|xpdiario|evoluirpet|habilidadespet|missoespet|diariopet|eventopet|academiapet|mutarpet|fossilpet)$/ },
    { tit: '🛍️ 𝑳𝒐𝒋𝒂, 𝑭𝒂𝒎𝒊́𝒍𝒊𝒂 & 𝑻𝒖𝒕𝒐𝒓𝒆𝒔', match: /^(lojapet|comprarcoins|comprarpet|inventariopet|compraritempet|usaritempet|convitetutor|excluirtutor|sairtutor|doarpet|familiapet|verfilhote|treinarfilhote|bestiariopet|divorciarpet|visitar)$/ },
    { tit: '⚔️ 𝑩𝒂𝒕𝒂𝒍𝒉𝒂𝒔 & 𝑹𝒂𝒏𝒌𝒊𝒏𝒈', match: /.*/ }
  ],
  menukwamiv22: [
    { tit: '🎭 𝑷𝒆𝒓𝒔𝒐𝒏𝒂𝒍𝒊𝒅𝒂𝒅𝒆 & 𝑰𝒏𝒊𝒄𝒊𝒂𝒕𝒊𝒗𝒂', match: /^(personalidade|humor|humorkwami|opinar|vontadekwami|atitudekwami|rebelar|brigakwami|desafiarkwami|reagirkwami|fechokwami|conselhokwami|reclamar|fofoca|kwami|surpreender|preferencias)/ },
    { tit: '🦋 𝑰𝒏𝒕𝒆𝒓𝒂𝒄̧𝒂̃𝒐 𝒆𝒏𝒕𝒓𝒆 𝑲𝒘𝒂𝒎𝒊𝒔', match: /^(duplakwami|discutirkwamis|conversarkwamis|rivalidadekwamis|reuniaokwamis|reuniao|debate)/ },
    { tit: '📜 𝑳𝒐𝒓𝒆, 𝑴𝒆𝒎𝒐́𝒓𝒊𝒂 & 𝑷𝒐𝒅𝒆𝒓', match: /^(memoriaancestral|miraculous|portadorkwami|lembranca|transforma|unificar|despertarpoder|poderabsoluto)/ },
    { tit: '🎀 𝑽𝒊́𝒏𝒄𝒖𝒍𝒐, 𝑳𝒐𝒐𝒌 & 𝑪𝒖𝒊𝒅𝒂𝒅𝒐𝒔', match: /.*/ }
  ],
  menuprints: [
    { tit: '🐦 𝑷𝒓𝒊𝒏𝒕𝒔 𝑿 / 𝑻𝒘𝒊𝒕𝒕𝒆𝒓 & 𝑫𝑴', match: /(printx|tweet|postx|dmx|printdm|fakechat)/ },
    { tit: '📸 𝑰𝒏𝒔𝒕𝒂𝒈𝒓𝒂𝒎 & 𝑺𝒕𝒐𝒓𝒊𝒆𝒔', match: /(insta|story)/ },
    { tit: '🎬 𝑻𝒊𝒌𝑻𝒐𝒌, 𝑺𝒑𝒐𝒕𝒊𝒇𝒚 & 𝑵𝒐𝒕𝒊́𝒄𝒊𝒂𝒔', match: /(tiktok|spotify|tvi|noticia|ladyblog)/ },
    { tit: '🪧 𝑷𝒍𝒂𝒒𝒖𝒊𝒏𝒉𝒂𝒔 & 𝑪𝒆𝒓𝒕𝒊𝒇𝒊𝒄𝒂𝒅𝒐𝒔', match: /.*/ }
  ]
};

function limparDescCurta(cmd, descRaw) {
  const d = String(descRaw || '').trim();
  if (!d || /^comando interativo\b/i.test(d)) return '';
  return d.length > 54 ? d.slice(0, 51) + '...' : d;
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

  if (unicos.length <= 14) {
    return [{ tit: '✧ 𝑪𝒐𝒎𝒂𝒏𝒅𝒐𝒔 𝑫𝒊𝒔𝒑𝒐𝒏𝒊́𝒗𝒆𝒊𝒔', cmds: unicos }];
  }

  const buckets = [
    { tit: '🎄 𝑵𝒂𝒕𝒂𝒍 & 𝑰𝒏𝒕𝒆𝒓𝒂𝒕𝒊𝒗𝒐𝒔', match: /natal|neve|arvore|treno|ceia|meia|boladeneve|cartinha|noel|bengala|biscoito|virada|fogos|mcchat/, cmds: [] },
    { tit: '🧠 𝑰𝒏𝒕𝒆𝒍𝒊𝒈𝒆̂𝒏𝒄𝒊𝒂 𝑨𝒓𝒕𝒊𝒇𝒊𝒄𝒊𝒂𝒍', match: /^ia|gpt|gemini|grok|bot|corretor|resumir/, cmds: [] },
    { tit: '🔎 𝑩𝒖𝒔𝒄𝒂𝒔 & 𝑺𝒕𝒂𝒍𝒌𝒆𝒓𝒔', match: /^busca|stalk|wiki|cep|clima|personagem/, cmds: [] },
    { tit: '📸 𝑷𝒓𝒊𝒏𝒕𝒔, 𝑹𝒆𝒅𝒆𝒔 & 𝑷𝒍𝒂𝒒𝒖𝒊𝒏𝒉𝒂𝒔', match: /print|tweet|insta|story|tiktok|dm|fakechat|placa|lenda|fofoqueiro|sumido|boletim|certidao|multasocial|nota10/, cmds: [] },
    { tit: '⚽ 𝑬𝒔𝒑𝒐𝒓𝒕𝒆𝒔 & 𝑽𝒆𝒍𝒐𝒄𝒊𝒅𝒂𝒅𝒆', match: /chute|basquete|tenis|volei|skate|surf|boliche|boxe|corrida|golfe|natacao|ciclismo|sinuca|pingpong|escalada|parkour|dardos|drift|moto|jetpack|trem|heli|drone|esqui|balao|foguete|tirolesa|kart|cyber/, cmds: [] },
    { tit: '🎲 𝑪𝒂𝒓𝒕𝒂𝒔, 𝑨𝒓𝒆𝒏𝒂 & 𝑨𝒗𝒆𝒏𝒕𝒖𝒓𝒂', match: /poker|truco|uno|baccarat|caca|raspadinha|dados|domino|buraco|carta|bingo|roleta|moeda|cofre|leilao|arena|duelo|guerra|paintball|laser|sumo|katana|mago|mecha|tanque|navio|cauboi|ninja|viking|dragon|torneio|gladiador|ilha|apocalipse|bunker|selva|antartida|vulcao|espaco|submarino|piramide|mansao|fuga|mina|safari|naufragio|deserto|lab|rpg/, cmds: [] },
    { tit: '💘 𝑫𝒖𝒑𝒍𝒂𝒔, 𝑺𝒉𝒊𝒑𝒔 & 𝑺𝒐𝒄𝒊𝒂𝒍', match: /ship|dupla|alma|amigo|rival|fofoca|casal|parceiro|trocar|combinacao|elogio|abraco|highfive|presente|convite|pizza|emprestar|viajar|segredo|padrinho|cantada|ciume|casamento|admirador|bomdia|boatarde|boanoite|sextou|brinde|festa/, cmds: [] },
    { tit: '📚 𝑬𝒔𝒕𝒖𝒅𝒐𝒔, 𝑪𝒖𝒍𝒕𝒖𝒓𝒂 & 𝑫𝒊𝒄𝒂𝒔', match: /^(mat_|fis_|qui_|bio_|hist_|geo_|port_|ing_|esp_|fra_|jap_|dica|foco|pausa|indica_|top_|game_|som_|fato_|quiz_)/, cmds: [] },
    { tit: '✨ 𝑬𝒙𝒕𝒓𝒂𝒔 & 𝑫𝒊𝒗𝒆𝒓𝒔𝒂̃𝒐', match: /.*/, cmds: [] }
  ];

  for (const c of unicos) {
    for (const b of buckets) {
      if (b.match.test(c)) { b.cmds.push(c); break; }
    }
  }
  const ativos = buckets.filter(b => b.cmds.length > 0);
  if (ativos.length >= 2) {
    const finalBlocos = [];
    for (const b of ativos) {
      if (b.cmds.length <= 24) {
        finalBlocos.push({ tit: b.tit, cmds: b.cmds });
      } else {
        let parte = 1;
        for (let i = 0; i < b.cmds.length; i += 22) {
          finalBlocos.push({ tit: `${b.tit} ꒰ 𝒫𝓉.${parte} ꒱`, cmds: b.cmds.slice(i, i + 22) });
          parte++;
        }
      }
    }
    return finalBlocos;
  }

  const blocos = [];
  for (let i = 0; i < unicos.length; i += 14) {
    blocos.push({ tit: `✧ 𝑬𝒕𝒂𝒑𝒂 ꒰ ${blocos.length + 1} ꒱`, cmds: unicos.slice(i, i + 14) });
  }
  return blocos;
}

function formatarMenuOrganizadoPorEtapas({ catCmd, nomeCat, subCat, listaCmds, pref = '!', descreverFn, kwamiId = 'sass' }) {
  const unicos = [...new Set(listaCmds || [])];
  const etapas = agruparEmEtapas(catCmd, unicos);
  const mostrarDesc = unicos.length <= 28;
  const vKw = getKwamiVoice(kwamiId);
  const e0 = vKw.emojis[0] || '🐍';
  const e1 = vKw.emojis[1] || '🩵';
  const e2 = vKw.emojis[2] || '✨';
  const e3 = vKw.emojis[3] || '🫧';

  const nomeBonito = aplicarFonte(nomeCat || 'Menu', 'boldScript');
  const subBonito = subCat ? paraSmallCaps(subCat) : '';

  const eraMenu = getTemaAtivoChat();
  const icEra = eraMenu === 'natal' ? '🎄' : (eraMenu === 'viperion' ? '🐍' : '☀️');
  const cabIco = eraMenu === 'natal' ? '🎅' : (eraMenu === 'viperion' ? '🎶⃞' : '🌺⃞');
  const bulIco = eraMenu === 'natal' ? '❄️' : (eraMenu === 'viperion' ? '☾' : '☀️');
  const divFim = eraMenu === 'natal' ? `🍬 ${e0} 🍪` : (eraMenu === 'viperion' ? `🎸 ${e0} 🫧` : `🌴 ${e0} 🍊`);

  const topo =
    `୨୧ 𓂃 ࣪˖ ִֶָ ${e0} ${icEra} ${e1} ִֶָ ˖ ࣪ 𓂃 ୨୧\n\n` +
    `ꫂ᷼ ♱ᩙ ࡙ ${cabIco} *${nomeBonito}* ! ${e2}\n` +
    `ꐎꐎ ${bulIco} ︵͡⌒ ﹗ ✧ ꒰ *${unicos.length} ᴄᴍᴅs* ꒱ ${e3} ˚` +
    (subBonito ? `\nꐎꐎ ${bulIco} ︵͡⌒ ﹗ ⊹ _${subBonito}_` : '') +
    `\n\n͝ ⏝ ‿ ︶ ᩥ ${e0} ᩥ ︶ ‿ ⏝ ͝\n\n`;

  const blocosTxt = etapas.map((et, eIdx) => {
    const orn = eIdx % 2 === 0 ? '✧' : '⊹';
    const linhas = et.cmds.map((c, cIdx) => {
      const em = emojiParaComando(c, kwamiId, eIdx * 17 + cIdx);
      const d = mostrarDesc && typeof descreverFn === 'function' ? limparDescCurta(c, descreverFn(c)) : '';
      return d ? `┃ ${em} ${orn} *${pref}${c}* — _${d}_` : `┃ ${em} ${orn} *${pref}${c}*`;
    }).join('\n');

    return (
      `┏━────╯⌬╰────━┓\n` +
      `*┣━━「 ${et.tit} 」*\n` +
      `┃\n` +
      `${linhas}\n` +
      `┗━────╮⌬╭────━┛`
    );
  }).join('\n\n');

  const rodape =
    `\n\n͝ ⏝ ‿ ︶ ${divFim} ︶ ‿ ⏝ ͝\n` +
    `ꐎꐎ ${bulIco} ︵͡⌒ ﹗ ⊹ _Dúvida? Use *${pref}bot ${pref}comando* ou abra *${pref}menuweb*!_ ${kaomojiDaEra(eraMenu)}`;

  return topo + blocosTxt + rodape;
}

module.exports = {
  emojiParaComando,
  formatarMenuOrganizadoPorEtapas
};
