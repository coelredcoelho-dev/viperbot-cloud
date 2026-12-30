const fs = require('fs');
const path = require('path');
const { decorarNatal, paraSmallCaps, estilizarBoldItalic, aplicarFonte } = require('../utils/natal');
const { descreverComando } = require('../utils/descriptions');
const { getGroupSettings } = require('../utils/groupConfig');
const { resolverArrobaOuNome, ehLidBruto } = require('../utils/jidResolver');
const { enviarInterativo, botaoLista, botaoRapido, botaoUrl } = require('../utils/interactive');
const { enviarAudioAleatorioMenu } = require('../utils/audioMenu');
const { gerarCardBannerMenuV35 } = require('../utils/cardsV23');
const { ALL_EXTRAS_V35_COMMANDS } = require('./extrasV35');
const { ALL_STALKERS_V36_COMMANDS } = require('./stalkersV36');
const { ALL_WEBAPP_V36_COMMANDS, getBaseUrlPublica } = require('./webAppV36');
const { ALL_AUTOHEAL_V36_COMMANDS } = require('../utils/autoHealV36');
const { ALL_VOZES_V38_COMMANDS } = require('./vozesV38');
const { ALL_JOGOS_V39_COMMANDS } = require('./jogosV39');
const { ALL_EXTRAS_V39_COMMANDS } = require('./extrasV39');
const { ALL_BRINCADEIRAS_PRO_V40_COMMANDS } = require('./brincadeirasProV40');
const { ALL_PETS_V40_COMMANDS } = require('./petsV40');
const { ALL_FIGURINHAS_PRO_V41_COMMANDS } = require('./figurinhasProV41');
const { ALL_PETS_V41_COMMANDS } = require('./petsV41');
const { ALL_JOGOS_EXTRAS_V41_COMMANDS } = require('./jogosExtrasV41');
const { ALL_JOGOS_100_V42_COMMANDS } = require('./jogos100V42');
const { ALL_BRINCADEIRAS_100_V42_COMMANDS } = require('./brincadeiras100V42');
const { ALL_IA_BUSCA_100_V43_COMMANDS } = require('./iaBusca100V43');
const { ALL_EXP500_V43_COMMANDS } = require('./expansao500V43');
const { ALL_INTERATIVOS_NATAL_V46_COMMANDS } = require('./interativosNatalV46');
const { ALL_EXP500_V47_COMMANDS } = require('./expansao500V47');
const { ALL_TEMA_CHAT_V50_COMMANDS } = require('./temaChatV50');
const { ALL_ENTRETENIMENTO_RPG_V51_COMMANDS } = require('./entretenimentoRpgV51');
const { ALL_KWAMI_INTERATIVO_V58_COMMANDS } = require('./kwamiInterativoV58');
const { ALL_VERAO_DETECTOR_V60_COMMANDS } = require('./veraoDetectorV60');
const { ALL_ESTRELAS_V61_COMMANDS } = require('./sistemaEstrelasV61');
const { ALL_VIDA_VIRTUAL_V62_COMMANDS } = require('./vidaVirtualV62');
const { ALL_MESA_D20_V63_COMMANDS } = require('./mesaDadoD20V63');
const { ALL_INTERATIVOS_100_V61_COMMANDS } = require('./interativos100V61');
const { ALL_LIMPAR_CHAT_V61_COMMANDS } = require('./limparChatV61');
const { formatarMenuOrganizadoPorEtapas, emojiParaComando } = require('../utils/menuFormatterV47');

const { ALL_PERSONALIZAR_COMMANDS } = require('./personalizar');
const { ALL_AUTOMATICOS_COMMANDS } = require('./automaticos');
const { ALL_IDENTIDADE_COMMANDS } = require('./identidadeMiraculous');
const { ALL_STATUS_VIDEO_COMMANDS } = require('./statusGrupo');
const { ALL_SIMULADORES_COMMANDS } = require('./simuladores');
const { ALL_EVENTOAKUMA_COMMANDS } = require('./eventoAkuma');
const { ALL_PODERES_MIRA_COMMANDS } = require('./miraculousInterativo');
const { ALL_RECENTES_COMMANDS } = require('./comandosRecentes');
const { ALL_ENTRETENIMENTO_COMMANDS } = require('./entretenimento');
const { ALL_NATAL_COMMANDS } = require('./natalEspecial');
const { ALL_RPG_COMMANDS } = require('./rpg');
const { ALL_ENIGMAS_COMMANDS } = require('./enigmas');
const { V16_BY_CAT } = require('./expansaoV16');
const { ALL_PERFIL_CUSTOM_COMMANDS } = require('./perfilCustom');
const { ALL_JOGOS_V19_COMMANDS } = require('./jogosV19');
const { ALL_MIRA_V19_COMMANDS } = require('./miraculousV19');
const { V19_BY_CAT } = require('./expansaoV19');
const { ALL_MIRA_V20_COMMANDS } = require('./miraculousV20');
const { ALL_MIDIA_PARIS_COMMANDS } = require('./midiaParisV20');
const { ALL_IA_V20_COMMANDS } = require('./iaComandosV20');
const { ALL_EXTRAS_V20_COMMANDS } = require('./extrasV20');
const { ALL_SEGURANCA_V21_COMMANDS } = require('./segurancaV21');
const { ALL_SEGURANCA_V28_COMMANDS } = require('./segurancaV28');
const { ALL_LISTAS_COMMANDS } = require('./listasComandosV21');
const { ALL_COMEMORACOES_V22_COMMANDS } = require('./comemoracoesV22');
const { ALL_KWAMI_V22_COMMANDS } = require('./kwamiV22');
const { ALL_JOGOS_V23_COMMANDS } = require('./jogosV23');
const { ALL_REDES_V23_COMMANDS } = require('./redesSociaisV23');
const { ALL_PETS_V23_COMMANDS } = require('./petsV23');
const { ALL_FAMILIA_V23_COMMANDS } = require('./familiaV23');
const { ALL_POKEMON_V23_COMMANDS } = require('./pokemonV23');
const { ALL_BOT_IA_V23_COMMANDS } = require('./botIAV23');
const { ALL_RPG_IA_V24_COMMANDS } = require('./rpgIAV24');
const { ALL_CAI_V25_COMMANDS } = require('./characterAIV25');
const { ALL_DONO_V27_COMMANDS } = require('./donoV27');
const { LISTA_MENU_PLAQUINHAS } = require('./plaquinhasV30');
const { ALL_BRINCADEIRAS_V30_COMMANDS } = require('./brincadeirasV30');
const { ALL_JOGOS_V32_COMMANDS } = require('./jogosJuizQuizV32');
const { ALL_PREFEITURA_VIDA_V32_COMMANDS } = require('./prefeituraVidaV32');
const { ALL_WARN_ADMIN_V33_COMMANDS } = require('./warnAdminV33');
const { ALL_GOLDS4_V33_COMMANDS } = require('./golds4V33');
const { ALL_SOCIAL_EFEITOS_V33_COMMANDS } = require('./socialEfeitosV33');
const { ALL_EFEITOS_V34_COMMANDS } = require('./efeitosV34');

const MENU_MEDIA_PADRAO = path.join(__dirname, '..', 'assets', 'menu.gif');
const MENU_MEDIA_VIPERSUN_GLOBAL = path.join(__dirname, '..', 'assets', 'grupos_custom', 'menu_vipersun_global.mp4');
const MENU_MEDIA_VIPERSUN_GIF = path.join(__dirname, '..', 'assets', 'menu_vipersun.gif');
const MENU_MEDIA_VIPERSUN_MP4 = path.join(__dirname, '..', 'assets', 'menu_vipersun.mp4');
const MENU_MEDIA_VIPERSUN = path.join(__dirname, '..', 'assets', 'menu_vipersun.jpg');
const MENU_MEDIA_INTERGALACTIC = path.join(__dirname, '..', 'assets', 'menu_intergalactic.jpg');

function resolverMidiaViperSun() {
  for (const cand of [MENU_MEDIA_VIPERSUN_GLOBAL, MENU_MEDIA_VIPERSUN_GIF, MENU_MEDIA_VIPERSUN_MP4, MENU_MEDIA_VIPERSUN]) {
    if (fs.existsSync(cand) && fs.statSync(cand).size > 1500) return cand;
  }
  return escolherMenuGifRotativo();
}
const MENUS_GIFS_DIR = path.join(__dirname, '..', 'assets', 'menus_gifs');
let idxMenuGif = 0;
function escolherMenuGifRotativo() {
  try {
    if (fs.existsSync(MENUS_GIFS_DIR)) {
      const arr = fs.readdirSync(MENUS_GIFS_DIR).filter(f => /\.(gif|mp4)$/i.test(f) && !f.includes('_v23.mp4')).sort();
      if (arr.length) {
        const pick = arr[idxMenuGif % arr.length];
        idxMenuGif++;
        return path.join(MENUS_GIFS_DIR, pick);
      }
    }
  } catch {}
  return MENU_MEDIA_PADRAO;
}

const MENU_COMMANDS = [
  'menu', 'menuprincipal', 'menutodos', 'menuverao', 'menuvipersun', 'menudado', 'menud20', 'menumesa', 'menuvida', 'menuvidavirtual', 'menuestrelas', 'menuinterativos100', 'menukwami58', 'menutema', 'menurpg51', 'menuv47', 'menuia100', 'menuexp500', 'menujogos100', 'menubrincadeiras100', 'menuvozes', 'menustalkers', 'menuquiz', 'menuprefeitura', 'menuadm', 'menugold', 'menufig', 'menuia', 'menudownloads', 'menupet', 'menuinteracoes', 'brincadeiras', 'menurelacionamento', 'menutinder', 'menumodificador', 'menupremium', 'utilitarios', 'menuplaquinhas', 'menubrincadeiras', 'menucai', 'menuredes', 'menurpgia', 'menupetsv23', 'menufamilia', 'menupokemon', 'menujogosv23', 'menucomemoracoes', 'menukwamiv22', 'menuseguranca', 'menumirav20', 'menuprints', 'menuia20', 'menuextrasv20', 'menuperfil', 'menujogospro', 'menumirav19', 'menuyanghouse', 'menuextrasv19',
  'menuguardiao', 'menuatividade', 'menuinteracao',
  'menuidentidade', 'menueventoaku', 'menupoderes', 'menurecentes',
  'menustatus', 'menusimuladores', 'menupersonalizar', 'menuautomaticos',
  'menudiversao', 'menudownload', 'menuefeitos', 'menugolds',
  'menumiraculous', 'menukwami', 'menunatal', 'menurpg',
  'menuenigmas', 'menucidadedorme', 'menumusica', 'menupets',
  'menujogos', 'menulevel', 'menusocial', 'menuarena',
  'menuescola', 'menugeek', 'menuartes', 'menuadmin', 'menualeatorios'
];

const CATEGORIAS = [
  // === NOVA CATEGORIA v63 · MESA DE DADOS D20 (RPG) & MEME BATER COXA ===
  {
    cmd: 'menudado',
    nome: 'Mesa de Dados D20 · RPG & Bater Coxa 🎲',
    sub: '!d20 <ação>, !d20extremo, !d20vantagem, !disputad20 @, !iniciativa, !ficha20, !sortecena & !batercoxa!',
    lista: ALL_MESA_D20_V63_COMMANDS
  },
  // === NOVA CATEGORIA v62 · VIDA VIRTUAL COMPLETA, BATALHA DE VIDA & ARENA PET ===
  {
    cmd: 'menuvida',
    nome: 'Vida Virtual · Batalha de Vida & Pets 👑',
    sub: '!vidaperfil, !vidaloja, !universidade, !rotina, !postarfama, !batalhavida @, !arenapet @ & !rankvida!',
    lista: ALL_VIDA_VIRTUAL_V62_COMMANDS
  },
  // === NOVA CATEGORIA v61 · SISTEMA DE ESTRELAS — YANG HOUSE ☯ ===
  {
    cmd: 'menuestrelas',
    nome: 'Sistema de Estrelas · Yang House ☯',
    sub: '!ativarestrelas, !sistemaestrelas, !presenca, !minhasestrelas, !lojarestrelas, !resgatarestrela & !rankestrelas!',
    lista: [...ALL_ESTRELAS_V61_COMMANDS, ...ALL_LIMPAR_CHAT_V61_COMMANDS]
  },
  // === NOVA CATEGORIA v61 · +100 COMANDOS INTERATIVOS VIPERSUN ===
  {
    cmd: 'menuinterativos100',
    nome: 'Mega Pacote · +100 Interativos v61',
    sub: 'Duplas reais, 10 enquetes, 10 scanners, ações RP, duelos D20, prêmios, oráculos, aventuras & mural!',
    lista: ALL_INTERATIVOS_100_V61_COMMANDS
  },
  // === NOVA CATEGORIA v60 · NEW ERA VIPERSUN (TROPICAL / PRAIA) & DETECTOR DE IA ===
  {
    cmd: 'menuverao',
    nome: 'New Era ViperSun · Verão & Detector IA',
    sub: '.verificaria, !temavipersun, !temaviperion, !temanatal, !praia, !drink, !luau, !bronze, !surfar & +20 cmds!',
    lista: ALL_VERAO_DETECTOR_V60_COMMANDS
  },
  // === NOVA CATEGORIA v58 · KWAMIS FLOPTOK, APELIDOS, DJ & 8 REAÇÕES ===
  {
    cmd: 'menukwami58',
    nome: 'Kwamis Interativos v60 (8 Reações) · Floptok, DJ & 8 Reações',
    sub: '!apelidokwami, !rankkwamis, !rankfloptok, !floptok, !setreacaokwami, !verreacoeskwami & !ideiaskwami!',
    lista: ALL_KWAMI_INTERATIVO_V58_COMMANDS
  },
  // === NOVA CATEGORIA v51 · ENTRETENIMENTO, SCANNERS, HOUSE & RPG ===
  {
    cmd: 'menurpg51',
    nome: 'Entretenimento, Scanners & House RPG',
    sub: '!modobrincadeira, !correio, !adivinhe, !ladyblog, !andre, !boss, !cenaatual, !pista & +65 cmds!',
    lista: ALL_ENTRETENIMENTO_RPG_V51_COMMANDS
  },
  // === NOVA CATEGORIA v50 · TEMA, WALLPAPER & COR DOS BALÕES (PARA TODOS!) ===
  {
    cmd: 'menutema',
    nome: 'Tema do Chat · Wallpaper & Balões',
    sub: 'Troque o papel de parede (!papeldeparede) e a cor dos balões (!balao roxo) no grupo ou PV!',
    lista: ALL_TEMA_CHAT_V50_COMMANDS
  },
  // === NOVA CATEGORIA v47 · +500 COMANDOS VARIADOS COM CARDS NATALINOS ===
  {
    cmd: 'menuv47',
    nome: 'Mega Coleção v47 · 500 Comandos',
    sub: '10 Etapas: Natal/Virada, Música, Gamer, Espaço, Culinária, Natureza, Viagens, Arte, Mente & Resenha!',
    lista: ALL_EXP500_V47_COMMANDS
  },
  // === NOVAS CATEGORIAS v43 · EDIÇÃO DE NATAL (+100 IA & BUSCA + 500 VARIADOS!) ===
  {
    cmd: 'menuia100',
    nome: 'IA Especializada & Buscas Web (100)',
    sub: '50 IAs temáticas (!iaredacao, !iaprogramar, !iareceita...) + 50 Buscas reais (!buscafilme, !buscaanime, !buscapais...)',
    lista: ALL_IA_BUSCA_100_V43_COMMANDS
  },
  {
    cmd: 'menuexp500',
    nome: 'Mega Pacote Natal & Variados (500)',
    sub: 'Natal (50), Utilidades, Estudos, Social, RPG Geral, Cultura Pop & Diversão sem poluição visual!',
    lista: [...ALL_INTERATIVOS_NATAL_V46_COMMANDS, ...ALL_EXP500_V43_COMMANDS]
  },
  // === NOVAS CATEGORIAS v42 · +100 JOGOS & +100 BRINCADEIRAS DE GRUPO (ZERO MIRACULOUS!) ===
  {
    cmd: 'menujogos100',
    nome: 'Mega Pacote · 100 Jogos Interativos',
    sub: 'Esportes, Cartas/Cassino, Arena 1v1, Sobrevivência, Puzzles & Velocidade com Cards HD!',
    lista: ALL_JOGOS_100_V42_COMMANDS
  },
  {
    cmd: 'menubrincadeiras100',
    nome: 'Mega Pacote · 100 Brincadeiras de Grupo',
    sub: 'Duplas reais do grupo, ships, auras, medidores, oscars & previsões com Cards HD!',
    lista: ALL_BRINCADEIRAS_100_V42_COMMANDS
  },
  // === NOVA CATEGORIA v38 · ESTÚDIO DE VOZES IA (DUBLAGEM BRASILEIRA) ===
  {
    cmd: 'menuvozes',
    nome: 'Estúdio de Voz IA · Dublagem Brasileira',
    sub: '!vozluka <frase>, !vozia <Personagem>: <frase> (Peppa, Goku, Bob Esponja, Luka...) & !listavozes!',
    lista: ALL_VOZES_V38_COMMANDS
  },
  // === NOVAS CATEGORIAS v36 · WEBAPP ARCADE (36 JOGOS LIVE) & STALKERS UNIVERSAIS ===
  {
    cmd: 'menustalkers',
    nome: 'Stalkers de Redes & Jogos (FF, TikTok, Insta, Roblox, MC)',
    sub: '!ffstalk, !ttstalk, !igstalk, !ytstalk, !robloxstalk, !mcstalk, !ghstalk, !spotifystalk, !lastfm & !partidas!',
    lista: [...ALL_STALKERS_V36_COMMANDS, 'robloxstalk']
  },
  // === MENUS RÁPIDOS & COMPLETOS v33 (SEM PAGINAÇÃO — TUDO EM 1 MENSAGEM!) ===
  {
    cmd: 'menuadm',
    nome: 'Painel Admin, Warn (3=1 Adv) & Moderação',
    sub: '!warn, !advoff, !ban, !mute, !ativacoes, !soadm, !liberardominio, !setads, !proibirfig & !figban',
    lista: ALL_WARN_ADMIN_V33_COMMANDS.filter(c => !['serpremium','reducao','rename','boxvip','setnickcor','nickgradiente','setwm','canais','partidas','mundial','copadomundo','corridas','aviao','votoban','bug','lastfm','configfm','info'].includes(c))
  },
  {
    cmd: 'menugold',
    nome: 'Golds 4.0 · Banco, Bolsa, Loja & Futebol',
    sub: '!dep, !vida, !bolsa, !commodities, !loja, !inventario, !x1, !futebol, !reliquias & !carreira',
    lista: [...ALL_GOLDS4_V33_COMMANDS, 'carreira', 'rg', 'criarrg', 'topmagnatas', 'tigrinho', 'bicho', 'foguetinho']
  },
  {
    cmd: 'menufig',
    nome: 'Figurinhas, Packs, BratGIF & Efeitos Visuais',
    sub: '!s, !sa (c/ áudio), !sr, !sf, !qc, !brat, !bratgif, !attp, !petpet, !gun, !emojimix & efeitos visuais!',
    lista: ['s','fig','sticker','sa','sr','sf','qc','qc2','qcclaro','qcvermelho','qcnatal','fakemsg','mcchat','mcchatfig','ly','brat','attp','bratgif','bratgifverde','bratgifblack','bratgifred','bratgifamarelo','bratgifciano','petpet','gun','emojimix','toimg','togif','pesquisafig','packfig','falazap','figzap','conversazap','figconversazap','comentariott','figtiktok','glitchgif','rotacao3d','textopulsar','ondasanim','fogogif','vhs','derreter','arquivos','espelho','nao_olhe','falha','entidade','apagar','comunista','conquista','impostor','cerebro', ...ALL_FIGURINHAS_PRO_V41_COMMANDS, ...ALL_EFEITOS_V34_COMMANDS]
  },
  {
    cmd: 'menuia',
    nome: 'Inteligência Artificial & Geradores de Imagem',
    sub: '!Viper, !gpt, !gptprompt, !gpt5, !grok41, !gemini3pro, !corretor, !historia, !traduzir, !animagine, !flux2 & !realismo',
    lista: ['viper','gpt','gptprompt','gpt55','gpt54','gpt51','gpt5','gpt4o','grok41','gemini3pro','gemini31pro','gemini31flashlite','resumir','corretor','historia','traduzir','transcrever','rf','animagine','flux2','realismo','letra','vozluka','vozia','listavozes']
  },
  {
    cmd: 'menudownloads',
    nome: 'Downloads Turbo · Músicas & Vídeos',
    sub: '!play (música completa!), !video, !youtube, !tiktok, !tikmp3, !insta, !igmp3, !pinterest, !twitter & !robloxstalk',
    lista: ['play','video','youtube','ytbusca','tiktok','tikmp3','tiktoksearch','insta','igmp3','pinterest','pin','pinsearch','pinterestsearch','pinvideo','twitter','facebook','baixar','buscarimagem','tomp3','videorapido','videolento','videocontrario','robloxstalk','robloxperfil','webzip','nightcore','slowed','videoboomerang','videopretoebranco','videoneon']
  },
  {
    cmd: 'menupet',
    nome: 'Pet Virtual Neon · Cuidados, Arena & Loja',
    sub: '!pet, !regpet, !alimentarpet, !banharpet, !brincarpet, !dormir, !treinarpet, !duelopet & !namorarpet',
    lista: ['pet','regpet','delpet','verpet','historicopet','oponentes','duelopet','fotopet','nomepet','sexopet','alimentarpet','banharpet','brincarpet','passearpet','dormir','banheiropet','remediopet','treinarpet','explorarpet','lojapet','convitetutor','doarpet','minigamepet','jogarpet','loteriapet','namorarpet','acasalarpet','divorciarpet','academiapet','visitar','conquistaspet','mutarpet','fossilpet','torneiopet', ...ALL_PETS_V41_COMMANDS, ...ALL_PETS_V40_COMMANDS]
  },
  {
    cmd: 'menuinteracoes',
    nome: 'Interações & Scanners Neon Cyberpunk',
    sub: '!bonito, !gay, !feio, !gostoso, !corno, !socar, !abracar, !beijar, !tapa, !morder, !acariciar & !lamber',
    lista: ['bonito','bonita','lindo','linda','inteligente','burro','rico','rica','pobre','fiel','talarico','safado','safada','estiloso','npc','sigma','fofo','surtado','chato','engracado','preguicoso','fracassado','perfeito','misterioso','lerdo','gay','feio','gostoso','gostosa','corno','gado','bebado','vesgo','modobrincadeira','socar','facada','chutar','empurrar','atirar','executar','matar','sentar','acariciar','rolar','tapa','lamber','abracar','beijar','comer','morder','dancar']
  },
  {
    cmd: 'brincadeiras',
    nome: 'Jogos Clássicos & Brincadeiras Rápidas',
    sub: '!ppt, !dino, !quiz, !anagrama, !cobrinha, !chess, !forca, !chance, !sn, !vab, !dupla, !shippo & !roletarussa',
    lista: ['ppt','dino','quiz','anagrama','cobrinha','chess','mindfuck','forca','adivinhar','memoria','duelo','desafio','verdadeoudesafio','perguntados','chance','sorte','quem','pergunta','sn','vab','top5','morte','dupla','shippo','roletarussa','ttt','rank']
  },
  {
    cmd: 'menurelacionamento',
    nome: 'Relacionamento, Casamento & Mimos',
    sub: '!namorar, !casar, !xavecar, !luademel, !relacao, !compat, !filhote, !metadinha, !flores & !rankcasal',
    lista: ['namorar','casar','xavecar','luademel','terminar','divorciar','ignorar','darmole','nossoamor','rankcasal','rankcasalglobal','flores','doces','cartinha','presente','metadinha','relacao','compat','filhote']
  },
  {
    cmd: 'menutinder',
    nome: 'Tinder do Grupo',
    sub: '!rgtinder, !meutinder, !tinder, !curtir, !curtirtinder, !curtidas, !ranktinder & !sairtinder',
    lista: ['rgtinder','meutinder','tinder','curtir','amei','tndr','tinderexplorar','tinderfoto','tdenunciar','tinderprivacidade','tindernumero','curtirtinder','curtidas','configtinder','ranktinder','sairtinder']
  },
  {
    cmd: 'menumodificador',
    nome: 'Modificador de Voz & Áudio',
    sub: '!esquilo, !monstro, !gigante, !robo, !demonio, !8d, !eco, !estourado, !rapido, !lento, !reverso & !tip',
    lista: ['esquilo','monstro','gigante','robo','demonio','8d','eco','estourado','rapido','lento','reverso','tip']
  },
  {
    cmd: 'menupremium',
    nome: 'VIP Premium & Personalização',
    sub: '!serpremium, !boxvip, !reducao, !rename, !setbanner, !setnick, !setnickcor, !nickgradiente & !setwm',
    lista: ['serpremium','reducao','rename','boxvip','setbanner','setnick','setnickcor','nickgradiente','setwm']
  },
  {
    cmd: 'utilitarios',
    nome: 'Utilitários & Informações',
    sub: '!perfil, !ping, !info, !clima, !canais, !novidades, !partidas, !copadomundo, !corridas, !votoban & !lastfm',
    lista: ['perfil','ping','info','clima','canais','novidades','partidas','mundial','copadomundo','corridas','aviao','votoban','bug','sugestao','lastfm','configfm', ...ALL_EXTRAS_V35_COMMANDS, ...ALL_AUTOHEAL_V36_COMMANDS, ...ALL_EXTRAS_V39_COMMANDS, 'menuweb', 'arcade']
  },
  // === NOVAS CATEGORIAS v32 · QUIZ, JUIZ IA, PREFEITURA, CARREIRAS & VIDA ===
  {
    cmd: 'menuquiz',
    nome: 'Quiz A-E, Anagrama HD, Juiz IA & Dino',
    sub: '!quiz, !anagrama, !tribunal, !debater, !sobreviveria, !juiz, !dino & !dupla/!shippo!',
    lista: [...ALL_JOGOS_V32_COMMANDS, ...ALL_JOGOS_V39_COMMANDS, ...ALL_JOGOS_EXTRAS_V41_COMMANDS]
  },
  {
    cmd: 'menuprefeitura',
    nome: 'Prefeitura, Empregos, Fazenda, Cassino & Tinder',
    sub: '!prefeitura, !carreira (15 áreas), !rg, !topmagnatas, !plantar, !tigrinho, !crime & !tinder!',
    lista: ALL_PREFEITURA_VIDA_V32_COMMANDS
  },
  // === NOVAS CATEGORIAS v30 · PLAQUINHAS & +110 BRINCADEIRAS INTERATIVAS ===
  {
    cmd: 'menuplaquinhas',
    nome: 'Plaquinhas & Placas Meme c/ Foto (35+ Modelos)',
    sub: 'Falas/Conversas WhatsApp (!falazap !figzap !conversazap), Comentário TikTok (!comentariott !figtiktok) & +35 Placas!',
    lista: LISTA_MENU_PLAQUINHAS
  },
  {
    cmd: 'menubrincadeiras',
    nome: 'Brincadeiras & Interativos v30 (+110 Comandos)',
    sub: 'Ações c/ @membro, 30 Medidores, Julgamento, Leilão, Duelos, Roleta, Verdade & Desafios!',
    lista: ALL_BRINCADEIRAS_V30_COMMANDS
  },
  // === NOVA CATEGORIA v25 · CHARACTER.AI (c.ai) COM MEMÓRIA & SALAS EM GRUPO ===
  {
    cmd: 'menucai',
    nome: 'Character.AI (c.ai) · Personagens, Universos & Salas',
    sub: 'Criar Personagens/Universos, Conversar c/ Memória Permanente & Salas em Grupo (!salachar)',
    lista: ALL_CAI_V25_COMMANDS
  },
  // === NOVAS CATEGORIAS v24 · REDES SOCIAIS PRO, TIMELINE & RPG IA ===
  {
    cmd: 'menurpgia',
    nome: 'RPG IA Dinâmico (Tema Aleatório ou Livre)',
    sub: 'Mestre de RPG IA com D20, HP, Inventário e Cards: !rpgia [tema], !rpgacao, !rpgstatus',
    lista: ALL_RPG_IA_V24_COMMANDS
  },
  // === NOVAS CATEGORIAS v23 · MEGA ATUALIZAÇÃO ===
  {
    cmd: 'menuredes',
    nome: 'Redes Sociais & Prints (Perfis X/Insta/TikTok + Thread)',
    sub: 'Criar Perfil 1x, !tweet, !respondertwitter, IA Organizadora, !postarinsta & !naodenemagua',
    lista: [...ALL_REDES_V23_COMMANDS, ...ALL_MIDIA_PARIS_COMMANDS]
  },
  {
    cmd: 'menupetsv23',
    nome: 'Pets v2.3 · Evolução, Genética, Torneios & Bestiário',
    sub: 'Estágios, Personalidades, Vet, Inventário, Filhotes, Missões, Diário & Arena Pet',
    lista: ALL_PETS_V23_COMMANDS
  },
  {
    cmd: 'menufamilia',
    nome: 'Família 2.0 · Moradia Evolutiva, Cofre & Sucessão',
    sub: 'Cabana até Castelo (+25% !diario), Cofre Familiar, Almoço, Netos, Testamento & Foto',
    lista: ALL_FAMILIA_V23_COMMANDS
  },
  {
    cmd: 'menupokemon',
    nome: 'Sistema Pokémon · Pokédex Nacional & Treino Rápido',
    sub: 'Spawns no Chat, !capturar, !pokedex Card, !rtreino, !pocaoxp, Evolução & Batalhas',
    lista: ALL_POKEMON_V23_COMMANDS
  },
  {
    cmd: 'menujogosv23',
    nome: 'Jogos Gráficos v23 (Velha Neon, PPT, WhatBeatsRock & Akinator IA)',
    sub: 'Jogo da Velha Neon, Pedra Papel Tesoura, What Beats Rock IA & Akinator Global',
    lista: ALL_JOGOS_V23_COMMANDS
  },
  // === NOVAS CATEGORIAS v22 · COMEMORAÇÕES, KWAMI PERSONALIDADE & CIVILIZAÇÃO ===
  {
    cmd: 'menucomemoracoes',
    nome: 'Aniversários Automáticos, Zueiras & Natal',
    sub: 'Lembrete Auto de Aniversário, Feliz Aniversário, Farinha/Ovo/Terra/Água & Feliz Natal',
    lista: ALL_COMEMORACOES_V22_COMMANDS
  },
  {
    cmd: 'menukwamiv22',
    nome: 'Kwami Necessidades, Guarda-Roupa & Personalidade',
    sub: '6 Barras de Necessidades, Vestir, Banho Mágico, Refeição, Foto Polaroid, /opinar & /reclamar',
    lista: ALL_KWAMI_V22_COMMANDS
  },
  // === NOVA CATEGORIA v21 · BLINDAGEM SUPREMA & SEGURANÇA ADM (+165 COMANDOS) ===
  {
    cmd: 'menuseguranca',
    nome: 'Segurança Suprema & Blindagem ADM (+165 Comandos)',
    sub: 'Anti-Flood Vídeos/Msgs, Anti-18+ IA, Auditoria ADMs, Advertências, Lockdown, Apagar Chat & Listas',
    lista: [...new Set([...ALL_SEGURANCA_V28_COMMANDS, ...ALL_SEGURANCA_V21_COMMANDS, ...ALL_LISTAS_COMMANDS])]
  },
  // === 4 NOVAS CATEGORIAS v20 · SUPER ATUALIZAÇÃO ===
  {
    cmd: 'menumirav20',
    nome: 'Miraculous RPG v20 (Magicarrons, Kwagatama, Amok & S6)',
    sub: 'Evolução de Poderes, Kwagatama 100%, Amokizar, Renunciar, Talismã, Eventos & Ultrakuma OC',
    lista: ALL_MIRA_V20_COMMANDS
  },
  {
    cmd: 'menuprints',
    nome: 'Prints Realistas de Apps & Portal de Paris IA',
    sub: 'Print X/DM Escuro, Instagram Post/Story, TikTok, TVi, Ladyblog, Spotify & Tweets Auto',
    lista: ALL_MIDIA_PARIS_COMMANDS
  },
  {
    cmd: 'menuia20',
    nome: 'Central IA v20 (+65 Comandos + Gerador de Imagens)',
    sub: 'Gerar Imagens IA, Cenas RPG, Fichas OC, Roteiros, Letras, Conselhos, Enigmas & Análises',
    lista: ALL_IA_V20_COMMANDS
  },
  {
    cmd: 'menuextrasv20',
    nome: 'Extras v20 (+120 Novos Comandos RPG & Social)',
    sub: 'Missões Comunidade, Baile, Medidores, Social, Placas, Fontes, Formas & Locais de Paris',
    lista: ALL_EXTRAS_V20_COMMANDS
  },
  // === 5 NOVAS CATEGORIAS v19 · MEGA ATUALIZAÇÃO ===
  {
    cmd: 'menuperfil',
    nome: 'Personalizar Perfil VIP (Banner, Nick & Temas)',
    sub: 'Banner, Avatar, Nick, Bio, 12 Temas, Molduras, Badges & Pronomes',
    lista: ALL_PERFIL_CUSTOM_COMMANDS
  },
  {
    cmd: 'menujogospro',
    nome: 'Akinator, Jogo da Vida & O Que Você Prefere',
    sub: 'Akinator com Gênio Ilustrado, Tabuleiro Jogo da Vida & 30+ Dilemas',
    lista: ALL_JOGOS_V19_COMMANDS
  },
  {
    cmd: 'menumirav19',
    nome: 'RPG Resumo, Disfarce, Prodígio, Chrysmion & Eventos',
    sub: 'Resumir Plaquinhas, Disfarce Chrysalis, Xangai, Fusões & Eventos On',
    lista: [
      ...ALL_MIRA_V19_COMMANDS,
      'chrysmion', 'bugnoire', 'viperbug', 'viperfox', 'snakedragon', 'ladybunnix', 'tigresadragao'
    ]
  },
  {
    cmd: 'menuyanghouse',
    nome: 'Comunidade · Estética, Táticas & Lore Miraculous',
    sub: '160 comandos de Placas, Evoluções, Divisórias, Táticas & Oráculos RPG',
    lista: V19_BY_CAT.yang_house_rpg || []
  },
  {
    cmd: 'menuextrasv19',
    nome: 'Extras v19 · Social, Animes, Música & Dinâmicas',
    sub: '160 comandos novos: Interações, Fatos, Medidores, Dinâmicas & Dicas',
    lista: V19_BY_CAT.extras_v19 || []
  },
  // === 3 NOVAS CATEGORIAS ESSENCIAIS v16 ===
  {
    cmd: 'menuguardiao',
    nome: 'Guardiã Ladybug & Caixa Miraculous',
    sub: 'Entregar Miraculous c/ saudação da Ladybug, Caixa, Missões & Lore',
    lista: [
      'entregarmiraculous', 'aceitarmiraculous', 'devolvermiraculous', 'juramentoladybug', 'caixaoficial',
      'escolhermiraculous', 'registrarmiraculous', 'portadores', 'meumiraculous',
      ...(V16_BY_CAT.missoes_paris || []),
      ...(V16_BY_CAT.miraculous_enciclopedia || [])
    ]
  },
  {
    cmd: 'menuatividade',
    nome: 'Atividade, Ranking & Inativos do Grupo',
    sub: 'Top Ativos só deste grupo, Inativos (+1 dia + última msg) & Perfil',
    lista: [
      'ativos', 'rankativo', 'inativos', 'ultimamsg', 'perfil', 'level',
      'estatisticasgrupo', 'destaquesemana', 'tituloslevel', 'meuid'
    ]
  },
  {
    cmd: 'menuinteracao',
    nome: 'Interações RP, Desafios & Oráculo',
    sub: '50 ações RP, Eu Nunca, Votações, Oráculos de Kwamis & Medidores',
    lista: [
      ...(V16_BY_CAT.interacao_rp || []),
      ...(V16_BY_CAT.desafios_chat || [])
    ]
  },

  // === CATEGORIAS PRINCIPAIS ORGANIZADAS ===
  {
    cmd: 'menuidentidade',
    nome: 'Seu Personagem, Kwami & Placas Simih',
    sub: 'Personagem oficial, Kwami IA, Transformar/Destransformar PT-BR & GIFs',
    lista: ALL_IDENTIDADE_COMMANDS
  },
  {
    cmd: 'menueventoaku',
    nome: 'Eventos RPG · Ultrakumas de Chrysalis',
    sub: 'Chrysalis caça tristeza, convoca heróis registrados e luta em placa',
    lista: ALL_EVENTOAKUMA_COMMANDS
  },
  {
    cmd: 'menupoderes',
    nome: 'Miraculous · Poderes Interativos',
    sub: 'Talismã, Cataclismo, Segunda Chance, Fusões, Patrulha & Radar',
    lista: ALL_PODERES_MIRA_COMMANDS
  },
  {
    cmd: 'menudiversao',
    nome: 'PPP, Memes, Forca/Termo Gráfico & 450+ Quizzes',
    sub: 'Forca e Termo em imagem, 452 Quizzes, PPP, Ship, Tarot & Memes',
    lista: ALL_ENTRETENIMENTO_COMMANDS
  },
  {
    cmd: 'menudownload',
    nome: 'Mídia, YouTube & Figurinhas 30s/Som',
    sub: 'Sticker 512x512 até 30s, Com Som Real, YouTube, TikTok & Play',
    lista: [
      's', 'sticker', 'stickersom', 'ssom', 'sticker30', 'sticker45', 'togif', 'togifdoc', 'toimg', 'tomp3', 'tomp4', 'baixarstatus',
      'youtube', 'ytbusca', 'ytlista', 'ytinfo', 'capamusica', 'play', 'playmp4', 'ytmp3', 'ytmp4', 'ytshorts', 'audionota', 'videocurto',
      'tiktok', 'tiktokmp3', 'reels', 'insta', 'facebook', 'twitter', 'pinterest', 'spotify',
      'baixarimagem', 'extratorlink', 'letramusica', 'cifra', 'gif', 'wallpaper', 'wallpapernatal', 'wallpaperluka', 'wallpaperparis', 'wallpapermiraculous', 'wallpaperanime', 'wallpapergamer'
    ]
  },
  {
    cmd: 'menustatus',
    nome: 'Status no Grupo & Editores de Vídeo',
    sub: 'Postar Status no Grupo, Vídeo→GIF, Boomerang, Cortar & Reverso',
    lista: ALL_STATUS_VIDEO_COMMANDS
  },
  {
    cmd: 'menuefeitos',
    nome: 'Efeitos de Áudio, Imagem & Áudio Menu',
    sub: '31 Vozes/Áudio, 25 Filtros de Foto & Gerenciar Áudios do Menu',
    lista: [
      'efeitoaudio', 'efeitoimg', 'stickersom', 'sticker30',
      'addaudio', 'listaaudios', 'audiomenuon', 'audiomenuoff', 'testaraudiomenu',
      'bass', 'estourado', 'esquilo', 'grosso', 'demonio', 'vozrobo', 'slowed', 'nightcore', 'audio8d', 'reverso', 'tovoice',
      'pb', 'sepia', 'negativo', 'blur', 'pixel', 'glitch', 'neon', 'deepfry', 'desenho', 'vintage', 'frio', 'roxo', 'quadrado'
    ]
  },
  {
    cmd: 'menurecentes',
    nome: 'Comandos Recentes & Sociais',
    sub: 'Quote Figurinha, TTS Voz, Confissão, Match, Ver Única & Boas-Vindas',
    lista: ALL_RECENTES_COMMANDS
  },
  {
    cmd: 'menugolds',
    nome: 'Golds & Vida Real Completo',
    sub: 'Dinheiro, Roubar, Bolsa, Empregos, Casas, Carros & Empresas',
    lista: [
      'minhavida', 'golds', 'banco', 'depositar', 'sacar', 'pix', 'roubar',
      'diario', 'semanal', 'mensal', 'bonusnatal', 'missoesgolds', 'resgatarmissao',
      'trabalhar', 'horaextra', 'freelance', 'promocao', 'estudar', 'faculdade',
      'emprego', 'casa', 'movel', 'carro', 'empresa', 'comprar', 'viajar',
      'minhacasa', 'garagem', 'mochila', 'minhasempresas', 'coletarlucro',
      'bolsa', 'investir', 'resgatar', 'cripto', 'abrirgoldsbox',
      'apostar', 'roletagold', 'cassino', 'loteria', 'raspadinha',
      'dormirvida', 'banho', 'academia', 'hospital', 'cozinhar', 'sairamigos',
      'extrato', 'patrimonio', 'rankgolds', 'rankdinheiro', 'rankingdinheiro', 'lojacivilizacao', 'adddinheiro', 'removerdinheiro', 'setdinheiro', 'guiagolds'
    ]
  },
  {
    cmd: 'menuautomaticos',
    nome: 'Automáticos do Grupo (ADMs)',
    sub: 'Boas-vindas com Card, Auto-Figurinha, Auto-Kwami & Anti-Link',
    lista: ALL_AUTOMATICOS_COMMANDS
  },
  {
    cmd: 'menupersonalizar',
    nome: 'Personalizar Bot no Grupo (ADMs)',
    sub: 'Mude nome, capa, áudio do menu, moldura, prefixo & reações',
    lista: ALL_PERSONALIZAR_COMMANDS
  },
  {
    cmd: 'menuadmin',
    nome: 'Administração & Moderação do Grupo',
    sub: 'Bot On/Off, Level On/Off, Hidetag, Enquete, Promover, Banir & Link',
    lista: ['botoff', 'boton', 'leveloff', 'levelon', 'hidetag', 'enquete', 'sortearmembro', 'sortearduo', 'fechargrupo', 'abrirgrupo', 'promover', 'rebaixar', 'banir', 'linkgrupo', 'antilinkon', 'antilinkoff', 'advertir', 'fixaraviso', 'definirregras', 'statusgrupo']
  },
  {
    cmd: 'menumiraculous',
    nome: 'Miraculous · Paris & Akumatizados',
    sub: '20 Akumatizados com Foto/Lore, Heróis, Locais, Fusões & Missões',
    lista: [
      'akuma', 'heroi', 'localparis', 'fusao', 'falarluka', 'simihkwami',
      'sortearakuma', 'sortearmiraculous', 'sortearkwami', 'missaoparis', 'duelomiraculous',
      'transformar', 'destransformar', 'purificarakuma', 'capturaramok', 'zerou',
      'melodialuka', 'conselhotikki', 'piadaplagg', 'frasecatnoir', 'fraseladybug', 'frasehawkmoth',
      'caixamiraculous', 'grimorio', 'ladyblog', 'kittysection', 'sorveteandre',
      'quizzmiraculous', 'curiosidademiraculous', 'nivelheroi', 'chanceakuma', 'rankingmiraculous'
    ]
  },
  {
    cmd: 'menukwami',
    nome: 'Sistema Kwami · Caixa & Cuidados',
    sub: '20 Kwamis com GIFs variados, Comidas, Poções, Unificação & Ficha',
    lista: [
      'meukwami', 'conversarkwami', 'kwamidialogo', 'simihkwami', 'kwamicaixa', 'kwamisorteio',
      'kwamicomer', 'kwamipocao', 'kwamialimentar', 'kwamitransformar', 'kwamidestransformar',
      'kwamiunificar', 'kwamiseparar', 'kwamicarinho', 'kwamibrincar', 'kwamitreinar',
      'kwamimissao', 'kwamiakuma', 'kwamifoto', 'kwamiranking',
      'falartikki', 'falarplagg', 'falarsass', 'falartrixx', 'falarwayzz', 'falarpollen', 'falarfluff'
    ]
  },
  {
    cmd: 'menurpg',
    nome: 'RPG · Tempo Ressonado & Geradores OC',
    sub: 'Modo Cena, Turnos, Dados, Fichas OC, Mapas & Plot Twists',
    lista: [...ALL_RPG_COMMANDS.slice(0, 36), ...(V16_BY_CAT.criativos_build || []).slice(0, 25)]
  },
  {
    cmd: 'menupets',
    nome: 'Sistema de Pets + Foto Personalizada',
    sub: '30 Espécies, Trocar Foto (!petfoto), Cuidados, Roupas & Ranking',
    lista: [
      'meupet', 'petfoto', 'petremoverfoto', 'petnome', 'petbio',
      'adotar', 'petcomer', 'petbrincar', 'petvestir', 'petpassear',
      'petbanho', 'petcarinho', 'petdormir', 'petveterinario', 'petevoluir',
      'petsentar', 'petrolar', 'petdarapata', 'petcantar', 'petbuscar',
      'petcompetir', 'petcorrida', 'petdesfile', 'petmissao', 'petranking'
    ]
  },
  {
    cmd: 'menunatal',
    nome: 'Natal & Inverno',
    sub: 'Árvore Coletiva, Amigo Secreto no Privado, Cartinhas & Neve',
    lista: ALL_NATAL_COMMANDS.slice(0, 40)
  },
  {
    cmd: 'menuenigmas',
    nome: 'Enigmas, Cifras & Investigação',
    sub: 'César (Força Bruta), Runas, Morse, Base64, Casos & Cofre',
    lista: ALL_ENIGMAS_COMMANDS.slice(0, 40)
  },
  {
    cmd: 'menucidadedorme',
    nome: 'Cidade Dorme · Dedução Social',
    sub: 'Sala no Grupo, Papéis no Privado, Tribunal, Votação & Eventos',
    lista: ['cdcriar', 'cdentrar', 'cdsair', 'cdiniciar', 'cdnoite', 'cddia', 'cdtribunal', 'cdvotar', 'cdresultado', 'cdeliminar', 'cdreviver', 'cdmeupapel', 'cdstatus', 'cdpapeis', 'papel', 'cdalibi', 'cdpista', 'cdapocalipse', 'cdencerrar', 'cdranking', 'cdregras']
  },
  {
    cmd: 'menumusica',
    nome: 'Estúdio, Acordes & Melodia',
    sub: 'Bandas, Shows, Acordes de Guitarra, Progressões & Playlists',
    lista: [
      'minhabanda', 'criarbanda', 'estilobanda', 'tocar', 'ensaiar', 'compor', 'gravaralbum', 'lancarsingle',
      'fazershow', 'turnemundial', 'showparis', 'solodeguitarra', 'freestyle', 'batalharima', 'discoouro', 'discodiamante', 'playlistnatal', 'rankmusica',
      ...(V16_BY_CAT.cultura_extras || []).slice(10, 25),
      ...(V16_BY_CAT.cultura_extras || []).slice(45, 50)
    ]
  },
  {
    cmd: 'menujogos',
    nome: 'Jogos & Arcade Gráfico',
    sub: 'Dino Natalino, Anagrama em Card, PPT, Dados & Desafios',
    lista: ['anagrama', 'responder', 'dicaanagrama', 'dino', 'pular', 'correr', 'abaixar', 'dinogif', 'ppt', 'caraoucoroa', 'boladeneve', 'corridarenas', 'slotnatal', 'charada', 'parouimpar', 'blackjack', 'truco', 'pescaria', 'basquete', 'boliche', 'rankingjogos']
  },
  {
    cmd: 'menusimuladores',
    nome: 'Simuladores & Mini-Apps Úteis',
    sub: 'Cotação Ao Vivo, CEP, DDD, Feriados, QR Code, Times & Roleta',
    lista: ALL_SIMULADORES_COMMANDS
  },
  {
    cmd: 'menulevel',
    nome: 'IA, Wiki, Clima, Fatos Raros & Utilidades',
    sub: 'IA de Comandos, Wiki, Clima, Receitas, Dev & 50 Fatos Raros',
    lista: [
      'ia', 'achar', 'comofaz', 'setia', 'statusia', 'wiki', 'clima', 'traduzir', 'calculadora', 'statusbot', 'ping',
      'receita', 'dev', 'curio', 'treino', 'misterio', 'imc', 'fusohorario', 'lembrete', 'verlembretes', 'limparlembretes',
      ...(V16_BY_CAT.fatos_raros || [])
    ]
  },
  {
    cmd: 'menusocial',
    nome: 'Vínculos, Casamento & Família',
    sub: 'Casamento, Namoro, BFF, Filhos, Reputação, Cartas & Ranking',
    lista: ['casar', 'aceitarcasamento', 'recusarcasamento', 'divorciar', 'meucasamento', 'festacasamento', 'namorar', 'terminar', 'melhoramigo', 'adotarfilho', 'familia', 'darrep', 'abracar', 'beijar', 'cafune', 'elogiar', 'declarar', 'buque', 'presentear', 'rankcasais']
  },
  {
    cmd: 'menuarena',
    nome: 'Arena & Magias',
    sub: '8 Classes, 10 Magias, 8 Armas, Duelos & Boss Mundial Cooperativo',
    lista: ['meuheroiarena', 'classe', 'magia', 'arma', 'invocarboss', 'atacarboss', 'bossstatus', 'duelar', 'curararena', 'meditarmana', 'treinararena', 'explorarcalabouco', 'abrirbau', 'rankarena']
  },
  {
    cmd: 'menuescola',
    nome: 'Academia, Provas & Macetes de Estudo',
    sub: 'Provas, Tabuada, Fórmulas + 50 Macetes de Mat, Port, Idiomas & Hist',
    lista: [
      'prova', 'simulado', 'responderprova', 'tabuada', 'mediaescolar', 'formulamath', 'formulafisica', 'formulaquimica', 'capital', 'tabelaperiodica', 'pomodoro', 'redacaodica', 'boletim', 'rankescola',
      ...(V16_BY_CAT.estudos_express || [])
    ]
  },
  {
    cmd: 'menugeek',
    nome: 'Universo Geek, Games, Builds & 3D',
    sub: 'Marvel, Minecraft, Roblox, BitLife, Blender 3D & Animes',
    lista: [
      'homemaranha', 'joiasinfinito', 'vingadores', 'homemdeferro', 'doutorestranho', 'yelena',
      'minecraftseed', 'minecraftbuild', 'minecraftbioma', 'minecraftenchant', 'robloxideia', 'robloxdica', 'bitlifeideia', 'recomendareanime', 'sortearpokemon', 'lootlendario',
      ...(V16_BY_CAT.cultura_extras || []).slice(0, 10),
      ...(V16_BY_CAT.cultura_extras || []).slice(25, 45),
      ...(V16_BY_CAT.criativos_build || []).slice(25, 50)
    ]
  },
  {
    cmd: 'menuartes',
    nome: 'Estúdio Criativo, Fontes & Estética',
    sub: 'Fontes, Nicks, Separadores, Packs de Kaomoji, Símbolos & 50 Frases',
    lista: [
      'fontemista', 'todasfontes', 'decorarnick', 'kaomoji', 'simbolos', 'separador', 'moldura', 'bioestetica', 'status',
      'paletapastel', 'paletanatal', 'paletacoquette', 'gatoascii', 'ideiadesenho', 'onomatopeia',
      ...(V16_BY_CAT.extras_gerais || []).slice(30, 50),
      ...(V16_BY_CAT.frases_esteticas || [])
    ]
  },
  {
    cmd: 'menualeatorios',
    nome: 'Medidores, Sorteios & Extras',
    sub: 'Comandos agrupados sem repetição (!medidor, !qual, Sorteios & Oráculos)',
    lista: [
      'medidor', 'qual', 'piada', 'curiosidade', 'conselho', 'biscoitosorte', 'bola8', 'simounao', 'cantada', 'escolher', 'porcentagem', 'nota', 'binario', 'inverter', 'senhasegura', 'numerodasorte', 'espelho', 'maisquatro', 'curarchat', 'pizza', 'chocoquente', 'pipoca',
      ...(V16_BY_CAT.extras_gerais || []).slice(0, 30)
    ]
  }
];

const CAT_MAP = new Map(CATEGORIAS.map(c => [c.cmd, c]));
if (CAT_MAP.has('menuverao')) CAT_MAP.set('menuvipersun', CAT_MAP.get('menuverao'));
if (CAT_MAP.has('menuvida')) CAT_MAP.set('menuvidavirtual', CAT_MAP.get('menuvida'));
if (CAT_MAP.has('menudado')) { CAT_MAP.set('menud20', CAT_MAP.get('menudado')); CAT_MAP.set('menumesa', CAT_MAP.get('menudado')); }

function construirCorpoPrincipal({ pushName, numero, ehGrupo, pers }) {
  const tema = String(pers.temaPrincipal || 'vipersun').toLowerCase();
  const ehInter = tema === 'intergalactic';
  const ehNatal = tema === 'natal';
  const ehViperion = tema === 'viperion';
  const ehSun = !ehInter && !ehNatal && !ehViperion;

  const nomeBase = pers.nomeBot.replace(/[·∞✦]/g, '').trim() || (ehInter ? 'Intergalactic' : (ehSun ? 'ViperSun' : 'ViperBot'));
  const nomeBotEst = aplicarFonte(nomeBase, 'boldScript');
  const donoEst = estilizarBoldItalic(pers.dono || 'Coelred');
  const subPadrao = ehInter
    ? 'Ilha das Estrelas · Ferias na Intergalactic'
    : (ehSun ? 'New Era Tropical · Luka Couffaine · Praia & Sol' : (ehViperion ? 'Tempo Ressonado · Luka Couffaine' : 'Edicao Especial de Natal · Luka Couffaine'));
  const subEst = paraSmallCaps(pers.subtitulo || subPadrao);
  const pref = pers.prefixo || '!';
  const contaExib = ehLidBruto(numero) ? resolverArrobaOuNome(numero + '@lid', pushName) : numero;

  if (ehInter) {
    return [
      `୨୧ 𓂃 ࣪˖ ִֶָ 🌌 𓆩⭐𓆪 *${nomeBotEst}* ✨ ִֶָ˖ ࣪ 𓂃 ୨୧`,
      `　　ꐎꐎ ☾ ︵͡⌒ ﹗ ${subEst} ⋆｡˚`,
      ``,
      `> «★ “𝓐final, são apenas férias em uma ilha, certo?” 🌌»`,
      ``,
      `╭─ ꫂ᷼ ♱ᩙ ࡙ 𝓟𝒶𝒾𝓃ℯℓ · *${estilizarBoldItalic('Intergalactic')}* 🌌`,
      `> ▸ *Bot:* \`${nomeBase}\`  │  *Dono:* ${donoEst}`,
      `> ▸ *Viajante:* ${pushName}`,
      `> ▸ *Conta:* \`${contaExib}\`  │  *Prefixo:* \`${pref}\``,
      `> ▸ *Tema:* \`Intergalactic\`  │  *Grupo:* ${ehGrupo ? 'Sim ✦' : 'Privado'}`,
      `╰ 𓂃 ࣪˖ ✧ ( •̀ - •́ )✧ »`,
      ``,
      `╭─ ꫂ᷼ ♱ᩙ ࡙ 𝓒𝒶𝓉ℯ𝑔ℴ𝓇𝒾𝒶𝓈 & 𝓐𝓉𝒶𝓁𝒽ℴ𝓈 🔭`,
      `> ✦ Toque em *CATEGORIAS* abaixo para abrir todas as *${CATEGORIAS.length} categorias*!`,
      `> ✦ Lore & Ficha: *${pref}intergalactic* · *${pref}templateficha* · *${pref}gruposilha*`,
      `> ✦ Menu Web Interativo: *${pref}menuweb*  │  50 Jogos Live: *${pref}arcade*`,
      `> ✦ Trocar tema: *${pref}mudartema vipersun*  │  Ajuda IA: *${pref}bot <dúvida>*`,
      `╰ 𓂃 ☾ 🌌 ( ˘͈ ᵕ ˘͈ ) »`,
      ``,
      `　　͝ ⏝ ‿ ︶ ✦ 𓆩 🌌 𓆪 ✦ ︶ ‿ ⏝ ͝`
    ].join('\n');
  }

  if (ehSun) {
    return [
      `୨୧ 𓂃 ࣪˖ ִֶָ ☀️ 🌴 🍊 ִֶָ ˖ ࣪ 𓂃 ୨୧`,
      `ꫂ᷼ ♱ᩙ ࡙ 🌺⃞ 𝖻ᧉꭑ-𝘃ꪱᥒꛆꭷ ᥲ̀ *${nomeBotEst} · 𝓥𝓲𝓹𝓮𝓻𝓢𝓾𝓷* ! ☀️`,
      `ꐎꐎ ☀️ ︵͡⌒ ﹗ ✧ _${subEst}_ 🍹 ˚`,
      `> «🌞 “𝓞nde o sol nasce sobre as ondas, a melodia do verão nunca se apaga.” — *Luka Couffaine* 🎸»`,
      `͝ ⏝ ‿ ︶ 🌊 🌴 🍊 ︶ ‿ ⏝ ͝`,
      ``,
      `┏━────╯☀️╰────━┓`,
      `*┣━━「 🌺 𝒑𝒂𝒊𝒏𝒆𝒍 𝒔𝒐𝒍𝒂𝒓 」*`,
      `┃`,
      `┃ ☀️ ✧ 𝖻᪈𝗍: *${nomeBase}*  ·  ꒰ 𝓿63.0 ꒱`,
      `┃ 🍊 ⊹ ꛆ᪈ᥒ᪈: *${donoEst}*`,
      `┃ 🐚 ✧ υ𝘀υ⍺́ɾꪱ᪈: *${pushName}*`,
      `┃ 🌴 ⊹ 𝗍ᧉꭑ⍺: *ViperSun*  ·  \`${pref}\`  ·  *${CATEGORIAS.length} cats*`,
      `┗━────╮🌊╭────━┛`,
      ``,
      `┏━────╯🌺╰────━┓`,
      `*┣━━「 🍹 𝒂𝒕𝒂𝒍𝒉𝒐𝒔 𝒅𝒂 𝒏𝒆𝒘 𝒆𝒓𝒂 」*`,
      `┃`,
      `┃ ☀️ ✧ *${pref}menuverao* — _20 Cmds de Praia & Verão_`,
      `┃ ⭐ ⊹ *${pref}menuestrelas* — _Sistema de Estrelas Yang House ☯_`,
      `┃ 🎲 ✧ *${pref}menudado* — _Mesa de Dados D20 · RPG & Bater Coxa_`,
      `┃ 👑 ⊹ *${pref}menuvida* — _Vida Virtual, Batalha de Vida & Pets_`,
      `┃ ✨ ✧ *${pref}menuinterativos100* — _+100 Comandos Interativos Novos_`,
      `┃ 🧹 ⊹ *${pref}limpar* — _Limpar Tela do Chat Visualmente_`,
      `┃ 🔍 ⊹ *.verificaria* — _Detector Forense de IA_`,
      `┃ 🌐 ✧ *${pref}menuweb* — _Site Interativo ViperSun_`,
      `┃ 🦋 ⊹ *${pref}menukwamiv22* — _27 Kwamis · Floptok · DJ · 8 Reações_`,
      `┃ 🎞️ ✧ *${pref}setmenugif* — _Colocar GIF no Menu_`,
      `┃ 🎨 ⊹ *${pref}balao* / *${pref}papeldeparede* — _Tema do Chat_`,
      `┃ 🎮 ✧ *${pref}arcade* — _50 Jogos Live (1v1/2v2)_`,
      `┃ 💰 ⊹ *${pref}menugold* — _Economia & RPG em Etapas_`,
      `┃ 🎵 ✧ *${pref}audiovipersun* — _Housewife & Midnight Sun_`,
      `┃ 📋 ⊹ *${pref}menutodos* — _Todas as ${CATEGORIAS.length} Categorias_`,
      `┗━────╮🍊╭────━┛`,
      ``,
      `͝ ⏝ ‿ ︶ 🌊 🌴 🍹 ︶ ‿ ⏝ ͝`,
      `ꐎꐎ ☀️ ︵͡⌒ ﹗ ✧ _Toque em *CATEGORIAS* abaixo · Trocar tema: *${pref}mudartema viperion* / *natal*_ ( ˘͈ ᵕ ˘͈ )☀️`
    ].join('\n');
  }

  if (ehViperion) {
    return [
      `୨୧ 𓂃 ࣪˖ ִֶָ 🐍 🩵 🎸 ִֶָ ˖ ࣪ 𓂃 ୨୧`,
      `ꫂ᷼ ♱ᩙ ࡙ 🎧⃞ 𝖻ᧉꭑ-𝘃ꪱᥒꛆꭷ ᥲ̀ *${nomeBotEst} · ∞* !`,
      `ꐎꐎ ☾ ︵͡⌒ ﹗ ✧ _${subEst}_ 🫧 ˚`,
      `> «🐍 “𝓐 música sempre mostra o que as palavras escondem.” — *Luka Couffaine* 🎸»`,
      `͝ ⏝ ‿ ︶ ᩥ 🐍 ᩥ ︶ ‿ ⏝ ͝`,
      ``,
      `┏━────╯⌬╰────━┓`,
      `*┣━━「 🐍 𝒐 𝒔𝒆𝒖 𝒑𝒂𝒊𝒏𝒆𝒍 · 𝓥𝓲𝓹𝓮𝓻𝓲𝓸𝓷 」*`,
      `┃`,
      `┃ 🐍 ✧ 𝖻᪈𝗍: *${nomeBase}*  ·  ꒰ 𝓿63.0 ꒱`,
      `┃ 🩵 ⊹ ꛆ᪈ᥒ᪈: *${donoEst}*`,
      `┃ 🫧 ✧ υ𝘀υ⍺́ɾꪱ᪈: *${pushName}*`,
      `┃ 🎧 ⊹ ρɾᧉ𝖿ꪱx᪈: \`${pref}\`  ·  *${CATEGORIAS.length} categorias*`,
      `┗━────╮⌬╭────━┛`,
      ``,
      `┏━────╯⌬╰────━┓`,
      `*┣━━「 🎸 𝒂𝒕𝒂𝒍𝒉𝒐𝒔 𝒓𝒂́𝒑𝒊𝒅𝒐𝒔 」*`,
      `┃`,
      `┃ 🌐 ✧ *${pref}menuweb* — _Site Interativo Viperion_`,
      `┃ 🔍 ⊹ *.verificaria* — _Detector Forense de IA_`,
      `┃ 🦋 ✧ *${pref}menukwamiv22* — _27 Kwamis c/ IA, Floptok & DJ_`,
      `┃ 🎮 ⊹ *${pref}arcade* — _50 Jogos ao Vivo (1v1/2v2)_`,
      `┃ 🎨 ✧ *${pref}balao* / *${pref}papeldeparede* — _Tema do Chat_`,
      `┃ 💰 ⊹ *${pref}menugold* — _Economia & RPG em Etapas_`,
      `┃ 🖼️ ✧ *${pref}menufig* — _Figurinhas, Brat, QC & Som 40s_`,
      `┃ 📋 ⊹ *${pref}menutodos* — _Todas as Categorias_`,
      `┗━────╮⌬╭────━┛`,
      ``,
      `͝ ⏝ ‿ ︶ ᩥ 🐍 ᩥ ︶ ‿ ⏝ ͝`,
      `ꐎꐎ ☾ ︵͡⌒ ﹗ ✧ _Toque em *CATEGORIAS* abaixo · Verão: *${pref}mudartema vipersun*_ ( ˘͈ ᵕ ˘͈ )🩵`
    ].join('\n');
  }

  return [
    `୨୧ 𓂃 ࣪˖ ִֶָ 🐍 🎄 🩵 ִֶָ ˖ ࣪ 𓂃 ୨୧`,
    `ꫂ᷼ ♱ᩙ ࡙ 🕯️⃞ 𝖻ᧉꭑ-𝘃ꪱᥒꛆꭷ ᥲ̀ *${nomeBotEst} · ∞* !`,
    `ꐎꐎ ☾ ︵͡⌒ ﹗ ✧ _${subEst}_ 🫧 ˚`,
    `͝ ⏝ ‿ ︶ ᩥ ᩥ ︶ ‿ ⏝ ͝`,
    ``,
    `┏━────╯⌬╰────━┓`,
    `*┣━━「 🕯️ 𝒐 𝒔𝒆𝒖 𝒑𝒂𝒊𝒏𝒆𝒍 」*`,
    `┃`,
    `┃ 🐍 ✧ 𝖻᪈𝗍: *${nomeBase}*  ·  ꒰ 𝓿63.0 ꒱`,
    `┃ 🩵 ⊹ ꛆ᪈ᥒ᪈: *${donoEst}*`,
    `┃ 🫧 ✧ υ𝘀υ⍺́ɾꪱ᪈: *${pushName}*`,
    `┃ 🎧 ⊹ ρɾᧉ𝖿ꪱx᪈: \`${pref}\`  ·  *${CATEGORIAS.length} categorias*`,
    `┗━────╮⌬╭────━┛`,
    ``,
    `┏━────╯⌬╰────━┓`,
    `*┣━━「 🎄 𝒂𝒕𝒂𝒍𝒉𝒐𝒔 𝒓𝒂́𝒑𝒊𝒅𝒐𝒔 」*`,
    `┃`,
    `┃ 🌐 ✧ *${pref}menuweb* — _Site Interativo de Natal_`,
    `┃ 🎮 ⊹ *${pref}arcade* — _50 Jogos ao Vivo (1v1/2v2)_`,
    `┃ 🎨 ✧ *${pref}balao* / *${pref}papeldeparede* — _Tema do Chat_`,
    `┃ 💰 ⊹ *${pref}menugold* — _Economia & RPG em Etapas_`,
    `┃ 🦋 ✧ *${pref}menukwamiv22* — _27 Kwamis c/ IA Própria_`,
    `┃ 🖼️ ⊹ *${pref}menufig* — _Figurinhas, Brat, QC & Som 40s_`,
    `┃ 🎁 ✧ *${pref}menuv47* — _Mega Coleção +500 Comandos_`,
    `┃ 📋 ⊹ *${pref}menutodos* — _Todas as Categorias_`,
    `┗━────╮⌬╭────━┛`,
    ``,
    `͝ ⏝ ‿ ︶ ᩥ 🐍 ᩥ ︶ ‿ ⏝ ͝`,
    `ꐎꐎ ☾ ︵͡⌒ ﹗ ✧ _Toque em *CATEGORIAS* abaixo · Verão: *${pref}mudartema vipersun*_ ( ˘͈ ᵕ ˘͈ )🩵`
  ].join('\n');
}

function paginarComandosComDescricao(cmds, pagina = 1, porPagina = 18, pref = '!') {
  const totalPags = Math.max(1, Math.ceil(cmds.length / porPagina));
  const p = Math.max(1, Math.min(totalPags, parseInt(pagina, 10) || 1));
  const slice = cmds.slice((p - 1) * porPagina, p * porPagina);
  return {
    p,
    totalPags,
    linhas: slice.map(c => `│♪│ ✦ *${pref}${c}* — _${descreverComando(c)}_`).join('\n')
  };
}

async function handleMenus(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!MENU_COMMANDS.includes(cmd)) return false;

  const numero = sender.split('@')[0];
  const ehGrupo = from.endsWith('@g.us');
  const { pers } = getGroupSettings(from);
  const pref = pers.prefixo || '!';
  const mediaMenu = (pers.fotoMenuPath && fs.existsSync(pers.fotoMenuPath)) ? pers.fotoMenuPath : (pers.temaPrincipal === 'vipersun' ? resolverMidiaViperSun() : (pers.temaPrincipal === 'intergalactic' && fs.existsSync(MENU_MEDIA_INTERGALACTIC) ? MENU_MEDIA_INTERGALACTIC : escolherMenuGifRotativo()));

  if (cmd === 'menu' || cmd === 'menuprincipal') {
    const baseWeb = getBaseUrlPublica();
    const temaW = pers.webTema || pers.temaPrincipal || 'vipersun';
    const bodyText = construirCorpoPrincipal({ pushName, numero, ehGrupo, pers });

    const rowDe = (c) => ({
      header: `✦ ${c.lista.length} cmds`,
      title: `◈ ${String(c.nome || '').slice(0, 22)}`,
      description: String(c.sub || '').slice(0, 68),
      id: `${pref}${c.cmd}`
    });
    const secoesLista = [
      {
        title: temaW === 'natal' ? '🎄 ɴᴀᴛᴀʟ · ɪᴀ, ᴊᴏɢᴏs & ʙʀɪɴᴄᴀᴅᴇɪʀᴀs' : (temaW === 'viperion' ? '🐍 ᴠɪᴘᴇʀɪᴏɴ · ɪᴀ, ᴊᴏɢᴏs & ʙʀɪɴᴄᴀᴅᴇɪʀᴀs' : '☀️ ᴠɪᴘᴇʀsᴜɴ · ᴠᴇʀᴀ̃ᴏ, ɪᴀ & ᴊᴏɢᴏs'),
        rows: CATEGORIAS.slice(0, 6).map(rowDe)
      },
      {
        title: '🎨 ғɪɢᴜʀɪɴʜᴀs, ᴅᴏᴡɴʟᴏᴀᴅs, ᴠᴏᴢ & ᴘᴇᴛs',
        rows: CATEGORIAS.slice(6, 12).map(rowDe)
      },
      {
        title: '🪙 ɢᴏʟᴅs, ᴘʀᴇғᴇɪᴛᴜʀᴀ, ᴘᴏᴋᴇ́ᴍᴏɴ & ʀᴇᴅᴇs',
        rows: CATEGORIAS.slice(12, 18).map(rowDe)
      },
      {
        title: '🦋 ᴋᴡᴀᴍɪs, ᴍɪʀᴀᴄᴜʟᴏᴜs, ᴀᴅᴍ & ᴛᴏᴅᴀs',
        rows: [
          ...CATEGORIAS.slice(18, 23).map(rowDe),
          {
            header: `✦ ${CATEGORIAS.length} cats`,
            title: '📋 Ver Todas Categorias',
            description: 'Lista completa de todas as categorias no chat',
            id: `${pref}menutodos`
          }
        ]
      }
    ];


    const urlMenuWeb = `${baseWeb}/app/menu?tema=${encodeURIComponent(temaW)}&pref=${encodeURIComponent(pref)}`;
    const urlArcadeWeb = `${baseWeb}/app/jogos?tema=${encodeURIComponent(temaW)}`;
    const buttons = [
      botaoLista('📂 CATEGORIAS DO MENU ✦', secoesLista),
      botaoUrl(temaW === 'natal' ? '🎄 MENU INTERATIVO DE NATAL' : (temaW === 'viperion' ? '🐍 MENU INTERATIVO VIPERION' : '☀️ MENU INTERATIVO VIPERSUN'), urlMenuWeb),
      botaoUrl('🎮 50 JOGOS LIVE (1v1 / 2v2)', urlArcadeWeb),
      botaoRapido('🎨 Meu Perfil VIP', `${pref}menuperfil`)
    ];

    await enviarInterativo(sock, from, msg, {
      mediaPath: mediaMenu,
      bodyText,
      footerText: temaW === 'natal' ? `© ${pers.nomeBot} · Edição de Natal 🎄` : (temaW === 'viperion' ? `© ${pers.nomeBot} · Edição Viperion 🐍` : `© ${pers.nomeBot} · ViperSun New Era ☀️🌴`),
      buttons
    });

    setTimeout(async () => {
      try {
        const { permitirDisparoAutomatico } = require('../utils/antiBanShield');
        if (permitirDisparoAutomatico(from)) {
          await enviarAudioAleatorioMenu(sock, from, msg);
        }
      } catch (e) {
        console.error('[AUDIO MENU FALHA]', e.message);
      }
    }, 60000); // 1 minuto após pedir o !menu!

    return true;
  }

  if (cmd === 'menutodos') {
    const tAt = pers.temaPrincipal || 'vipersun';
    const gruposMenu = [
      { tit: tAt === 'natal' ? '🎄 𝙽𝙰𝚃𝙰𝙻, 𝙸𝙰 & 𝙽𝙾𝚅𝙸𝙳𝙰𝙳𝙴𝚂' : (tAt === 'viperion' ? '🐍 𝚅𝙸𝙿𝙴𝚁𝙸𝙾𝙽, 𝙸𝙰 & 𝙽𝙾𝚅𝙸𝙳𝙰𝙳𝙴𝚂' : '☀️ 𝚅𝙸𝙿𝙴𝚁𝚂𝚄𝙽, 𝙸𝙰 & 𝙽𝙾𝚅𝙸𝙳𝙰𝙳𝙴𝚂'), slice: CATEGORIAS.slice(0, 7) },
      { tit: '💰 𝙴𝙲𝙾𝙽𝙾𝙼𝙸𝙰, 𝙿𝙴𝚃𝚂, 𝙿𝙾𝙺𝙴́𝙼𝙾𝙽 & 𝙹𝙾𝙶𝙾𝚂', slice: CATEGORIAS.slice(7, 22) },
      { tit: '🦋 𝙺𝚆𝙰𝙼𝙸𝚂, 𝙼𝙸𝚁𝙰𝙲𝚄𝙻𝙾𝚄𝚂 & 𝚁𝙿𝙶', slice: CATEGORIAS.slice(22, 42) },
      { tit: '🎨 𝙵𝙸𝙶𝚄𝚁𝙸𝙽𝙷𝙰𝚂, 𝙼𝙸́𝙳𝙸𝙰, 𝙰𝙳𝙼 & 𝙴𝚇𝚃𝚁𝙰𝚂', slice: CATEGORIAS.slice(42) }
    ];
    const blocos = gruposMenu.filter(g => g.slice.length).map(g => {
      const linhas = g.slice.map(c => `┃ ${emojiParaComando(c.cmd)} *${pref}${c.cmd}* — ${c.nome} _(${c.lista.length})_`).join('\n');
      return `┏━────╯❄️╰────━┓\n*┣━━「 ${g.tit} 」*\n┃\n${linhas}\n┗━────╮❄️╭────━┛`;
    }).join('\n');
    const corpo =
      (tAt === 'natal' ? `୨୧ 𓂃 ࣪˖ ִֶָ 🐍 🎄 🩵 ִֶָ ˖ ࣪ 𓂃 ୨୧\n\n` : (tAt === 'viperion' ? `୨୧ 𓂃 ࣪˖ ִֶָ 🐍 🩵 🎸 ִֶָ ˖ ࣪ 𓂃 ୨୧\n\n` : `୨୧ 𓂃 ࣪˖ ִֶָ ☀️ 🌴 🍊 ִֶָ ˖ ࣪ 𓂃 ୨୧\n\n`)) +
      (tAt === 'natal' ? `ꫂ᷼ ♱ᩙ ࡙ 🕯️⃞ *𝓣𝓸𝓭𝓪𝓼 𝓪𝓼 𝓒𝓪𝓽𝓮𝓰𝓸𝓻𝓲𝓪𝓼* ! 🫧\n` : (tAt === 'viperion' ? `ꫂ᷼ ♱ᩙ ࡙ 🎧⃞ *𝓣𝓸𝓭𝓪𝓼 𝓪𝓼 𝓒𝓪𝓽𝓮𝓰𝓸𝓻𝓲𝓪𝓼* ! 🩵\n` : `ꫂ᷼ ♱ᩙ ࡙ 🌺⃞ *𝓣𝓸𝓭𝓪𝓼 𝓪𝓼 𝓒𝓪𝓽𝓮𝓰𝓸𝓻𝓲𝓪𝓼* ! ☀️\n`)) +
      `ꐎꐎ ${tAt === 'vipersun' ? '☀️' : '☾'} ︵͡⌒ ﹗ ✧ ꒰ *${CATEGORIAS.length} ᴍᴇɴᴜs* ꒱ ${tAt === 'vipersun' ? '🍊' : '🩵'} ₊\n\n` +
      `${blocos}\n\n` +
      (tAt === 'vipersun' ? `͝ ⏝ ‿ ︶ 🌊 🌴 🍹 ︶ ‿ ⏝ ͝\n` : `͝ ⏝ ‿ ︶ ᩥ 🐍 ᩥ ︶ ‿ ⏝ ͝\n`) +
      `ꐎꐎ ${tAt === 'vipersun' ? '☀️' : '☾'} ︵͡⌒ ﹗ ⊹ _Digite qualquer *${pref}menu...* acima ou abra *${pref}menuweb*!_ ( ˘͈ ᵕ ˘͈ )${tAt === 'vipersun' ? '☀️' : '🩵'}`;

    await enviarInterativo(sock, from, msg, {
      bodyText: corpo,
      footerText: tAt === 'natal' ? `© ${pers.nomeBot} · Edição de Natal` : (tAt === 'viperion' ? `© ${pers.nomeBot} · Edição Viperion` : `© ${pers.nomeBot} · ViperSun New Era ☀️`),
      buttons: [
        botaoRapido(tAt === 'vipersun' ? '☀️ Menu Principal' : (tAt === 'viperion' ? '🐍 Menu Principal' : '🎄 Menu Principal'), `${pref}menu`),
        botaoRapido('🌴 Menu Verão', `${pref}menuverao`),
        botaoRapido('💰 Menu Golds', `${pref}menugold`)
      ]
    });
    return true;
  }

  if (CAT_MAP.has(cmd)) {
    const cat = CAT_MAP.get(cmd);
    const unicos = [...new Set(cat.lista)];
    let kwamiUser = 'sass';
    try {
      const idUsr = require('./identidadeMiraculous').getIdentidade(sender, pushName, from);
      if (idUsr?.kwamiId) kwamiUser = idUsr.kwamiId;
    } catch {}
    const msgCompleta = formatarMenuOrganizadoPorEtapas({
      catCmd: cmd,
      nomeCat: cat.nome,
      subCat: cat.sub,
      listaCmds: unicos,
      pref,
      descreverFn: descreverComando,
      kwamiId: kwamiUser
    });

    // Busca foto de perfil de quem solicitou o menu para colocar no Banner Natalino!
    let avSolicUrl = null;
    try {
      const { resolverJidUnificado } = require('../utils/jidResolver');
      for (const cJid of [...new Set([sender, resolverJidUnificado(sender)].filter(Boolean))]) {
        avSolicUrl = await Promise.race([sock.profilePictureUrl(cJid, 'image'), new Promise(r => setTimeout(() => r(null), 1100))]);
        if (avSolicUrl) break;
      }
    } catch {}
    const { resolverNomeLimpo } = require('../utils/jidResolver');
    const nomeSolic = resolverNomeLimpo(sender, pushName);

    let bannerBuf = null;
    try {
      bannerBuf = await gerarCardBannerMenuV35({
        cmd,
        titulo: cat.nome,
        subtitulo: cat.sub,
        totalCmds: unicos.length,
        chatJid: from,
        avatarUrl: avSolicUrl,
        nomeUsuario: nomeSolic
      });
    } catch {}

    if (bannerBuf && msgCompleta.length <= 3900) {
      await sock.sendMessage(from, { image: bannerBuf, caption: msgCompleta }, { quoted: msg });
    } else if (bannerBuf) {
      await sock.sendMessage(from, { image: bannerBuf, caption: `${pers.temaPrincipal === 'natal' ? '🎄' : (pers.temaPrincipal === 'viperion' ? '🐍' : '☀️')} *${cat.nome}* — *${unicos.length} comandos* organizados por etapas abaixo!` }, { quoted: msg });
      // Divide em partes limpas se passar de 3900 caracteres para nunca cortar no WhatsApp
      for (let i = 0; i < msgCompleta.length; i += 3800) {
        await sock.sendMessage(from, { text: msgCompleta.slice(i, i + 3800) }, { quoted: msg });
      }
    } else {
      await sock.sendMessage(from, { text: msgCompleta }, { quoted: msg });
    }
    return true;
  }

  return false;
}

module.exports = { handleMenus, MENU_COMMANDS, CATEGORIAS };
