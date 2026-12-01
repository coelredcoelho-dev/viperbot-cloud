const fs = require('fs');
const path = require('path');
const { decorarNatal, paraSmallCaps, estilizarBoldItalic, aplicarFonte } = require('../utils/natal');
const { descreverComando } = require('../utils/descriptions');
const { getGroupSettings } = require('../utils/groupConfig');
const { enviarInterativo, botaoLista, botaoRapido, botaoUrl } = require('../utils/interactive');
const { enviarAudioAleatorioMenu } = require('../utils/audioMenu');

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

const MENU_MEDIA_PADRAO = path.join(__dirname, '..', 'assets', 'menu.gif');

const MENU_COMMANDS = [
  'menu', 'menuprincipal', 'menutodos', 'menuperfil', 'menujogospro', 'menumirav19', 'menuyanghouse', 'menuextrasv19',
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
  {
    cmd: 'menuv20',
    nome: 'NOVIDADES v20 · MIRACULOUS S6+',
    sub: 'Kwagatama 100%, Magicarrons, Amokizar, Renunciar, Talismã, Akuma S6+ & OC',
    lista: [
      'magicarrons', 'darmagicarron', 'meusmagicarrons', 'kwagatama', 'falarportadores',
      'amokizar', 'destruiramok', 'renunciar', 'talisma', 'miraculousladybug',
      'akumas6', 'listaakumas6', 'akumaoc', 'addevento', 'verevento', 'marcarevento',
      'resumir', 'resumiria', 'rankinginativos', 'maisoffline', 'vinculo',
      'carinhokwami', 'brincarkwami', 'treinarkwami', 'musicaokwami', 'passearkwami', 'comidakwami'
    ]
  },
  {
    cmd: 'menutemplates',
    nome: 'TEMPLATES DE APPS & AUTO-POST PARIS',
    sub: 'Prints realistas de X/Tweet, Instagram Post, Story, DM, Perfil IG & TVi Paris',
    lista: [
      'tweet', 'instapost', 'instastory', 'printdm', 'printperfilig', 'plantaoparis',
      'autopost', 'autopoststatus', 'noticiasparis', 'tweetia', 'postia', 'fofocaparis', 'ladyblogia'
    ]
  },
  {
    cmd: 'menuia50',
    nome: 'CENTRAL IA SUPREMA (+55 COMANDOS)',
    sub: 'IA de Imagens, Akuma OC, Ficha OC, Cenas, Diários, Bios, Roteiros, Estudos & Mais',
    lista: [
      'imaginar', 'gerarimg', 'desenhar', 'akumaoc', 'sentimonstroia', 'planoheroi', 'planovilao',
      'cenaia', 'dialogoia', 'monologochrysalis', 'fichaoc', 'historiaoc', 'poderoc', 'fusaoia',
      'enigmaia', 'missaoia', 'reviravoltaia', 'npcparis', 'entrevistaladyblog', 'diarioluka',
      'conselholuka', 'terapiakwami', 'profeciaia', 'armamiraculousia', 'vilaooc', 'resumocenaia',
      'bioia', 'legendaia', 'threadia', 'roteirotiktok', 'ideiavideo', 'nomegrupoia', 'regrasia',
      'anuncioia', 'criticaia', 'entrevistaia', 'mancheteia', 'slogania', 'hashtagsparis', 'nickia',
      'conviteia', 'descgrupoia', 'poemaia', 'rapia', 'musicaia', 'cartaia', 'horoscopoia',
      'sonhoia', 'conselhoia', 'debateria', 'traduziria', 'corrigiria', 'explicaria',
      'resumotexto', 'quizia', 'historiaia', 'elogioia', 'desculpaia', 'cantadaia', 'teoriaia'
    ]
  },
  {
    cmd: 'menurpg100',
    nome: 'MEGA RPG PARIS & EXTRAS (+110 CMDS)',
    sub: 'Locais de Paris, Missões, Facções, Laços, Ações Sociais, Estética & Jogos Rápidos',
    lista: [
      'mapa', 'padaria', 'barcoliberty', 'torreeiffel', 'louvre', 'colegio', 'parque', 'esgotos',
      'grandpalais', 'trocadero', 'pontedasartes', 'patrulhar', 'investigar', 'esconderijo',
      'comprarcroissant', 'comprarmacaron', 'fama', 'diarioheroi', 'medalhas', 'inventario',
      'usarpocao', 'equipar', 'missoesdiarias', 'aceitarmissao', 'concluirmissao',
      'entrarherois', 'entrarviloes', 'virarcivil', 'rankherois', 'rankviloes', 'placarfaccao',
      'climaemparis', 'horarioemparis', 'boletimparis', 'cardapiokwami', 'humor', 'setstatusrpg',
      'relacionamento', 'pedirnamoro', 'melhoramigo', 'rival', 'abracar', 'cafune', 'tocarviolao',
      'cantarpara', 'elogiar', 'provocar', 'desculpar', 'piscar', 'corar', 'dancar', 'enviarflor',
      'enviarchocolate', 'brindar', 'selfie', 'proteger', 'sussurrar', 'desafiar', 'alianca',
      'esquivar', 'contraataque', 'curaraliado', 'escudotime', 'batalharpg', 'abrirbau',
      'fonte', 'kaomoji', 'divisoria', 'shipreal', 'sortearcena', 'verdade', 'desafio', 'boladecristal'
    ]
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
    nome: 'Yang House · Estética, Táticas & Lore Miraculous',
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
      'extrato', 'patrimonio', 'rankgolds', 'guiagolds'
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

function construirCorpoPrincipal({ pushName, numero, ehGrupo, pers }) {
  const nomeBotEst = aplicarFonte(pers.nomeBot.replace('· ∞', '').trim() || 'ViperBot', 'boldScript');
  const donoEst = estilizarBoldItalic(pers.dono || 'Coelred');
  const subEst = paraSmallCaps(pers.subtitulo || 'Tempo Ressonado · Edição de Inverno');
  const pref = pers.prefixo || '!';

  return [
    `𓂃 ࣪˖ ִֶָ 🐍 𓆩◈𓆪 *${nomeBotEst} · ∞* 𓆩◈𓆪 🎸 ִֶָ˖ ࣪ 𓂃`,
    `　　𓂃 ∘˚˳° ♪ ${subEst} ♫ °˳˚∘ 𓂃`,
    ``,
    `«♪ “𝓝ꫀ𝗆 ɑ 𝐦ɑ𝐫𝐞́ ᴍᴀɪs 𝖋𝖔𝖗𝖙𝖊 ɑ𝗉ɑ𝗀ɑ 𝗎𝗆ɑ 𝐒ꫀ𝗀𝗎𝗇𝖽ɑ 𝓒𝗁ɑ𝗇𝖼ꫀ.” ♫»`,
    `　　°‧ ⋆｡ ⊹ ₊ ✦ ∞ ✦ ₊ ⊹ ｡⋆ ‧°`,
    ``,
    `╭─ ୨ৎ ◈ 𝓟ɑ𝗂𝗇ꫀℓ · *${estilizarBoldItalic('Luka Couffaine')}* 𓂃 🎶`,
    `«│ ✦ 𝐁𝐨𝐭: *${nomeBotEst} · ∞*`,
    `│ ✦ 𝐃𝐨𝐧𝐨: ${donoEst}`,
    `│ ✦ 𝐔𝐬𝐮𝐚́𝐫𝐢𝐨: ${pushName}`,
    `│ ✦ 𝐍𝐮́𝐦𝐞𝐫𝐨: ${numero}`,
    `│ ✦ 𝐏𝐫𝐞𝐟𝐢𝐱𝐨: \`${pref}\`  │  𝐓𝐞𝐦𝐚: ${pers.moldura}`,
    `│ ✦ 𝐆𝐫𝐮𝐩𝐨: ${ehGrupo ? 'Sim ✦' : 'Não ✕'}  │  Online 🟢`,
    `╰ 𓂃 ♪ ∞ ( ｡ •̀ ᴗ - ｡ ) »`,
    ``,
    `╭─ ୨ৎ ✧ *${estilizarBoldItalic('Abrir Categorias do Menu')}* ✧ ୨ৎ`,
    `«│ 📂 *Toque no botão "CATEGORIAS" abaixo* para abrir`,
    `│ com todas as *${CATEGORIAS.length} categorias* organizadas!`,
    `│ 𓂃 ࣪˖ _Ou digite *${pref}ia <dúvida>* / *${pref}ajuda*._`,
    `╰ 𓂃 ∘˚˳° 🐍 (ﾉ◕ヮ◕)ﾉ*:･ﾟ✧ »`,
    ``,
    `　` + '`◁◁  ❚❚  ▷▷  ──●──── 𝐒ꫀ𝖼𝗈𝗇𝖽 𝓒𝗁ɑ𝗇𝖼ꫀ`'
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
  const mediaMenu = (pers.fotoMenuPath && fs.existsSync(pers.fotoMenuPath)) ? pers.fotoMenuPath : MENU_MEDIA_PADRAO;

  if (cmd === 'menu' || cmd === 'menuprincipal') {
    const bodyText = construirCorpoPrincipal({ pushName, numero, ehGrupo, pers });

    const secoesLista = [
      {
        title: '🌟 ɴᴏᴠɪᴅᴀᴅᴇs ᴠ19 · ᴘᴇʀғɪʟ, ᴊᴏɢᴏs & ʏᴀɴɢ ʜᴏᴜsᴇ',
        rows: CATEGORIAS.slice(0, 5).map(c => ({
          header: `✦ ${c.lista.length} cmds`,
          title: `◈ ${c.nome}`,
          description: c.sub,
          id: `${pref}${c.cmd}`
        }))
      },
      {
        title: '🐞 ɢᴜᴀʀᴅɪᴀ̃, ᴀᴛɪᴠɪᴅᴀᴅᴇ, ʀᴘ & ɪᴅᴇɴᴛɪᴅᴀᴅᴇ',
        rows: CATEGORIAS.slice(5, 11).map(c => ({
          header: `✦ ${c.lista.length} cmds`,
          title: `◈ ${c.nome}`,
          description: c.sub,
          id: `${pref}${c.cmd}`
        }))
      },
      {
        title: '◈ ᴅɪᴠᴇʀsᴀ̃ᴏ, ᴅᴏᴡɴʟᴏᴀᴅ, sᴛᴀᴛᴜs, ᴇғᴇɪᴛᴏs & ɢᴏʟᴅs',
        rows: CATEGORIAS.slice(11, 17).map(c => ({
          header: `✦ ${c.lista.length} cmds`,
          title: `◈ ${c.nome}`,
          description: c.sub,
          id: `${pref}${c.cmd}`
        }))
      },
      {
        title: '⚙ ᴀᴜᴛᴏᴍᴀ́ᴛɪᴄᴏs, ᴀᴅᴍ, ᴍɪʀᴀᴄᴜʟᴏᴜs, ᴋᴡᴀᴍɪ & ʀᴘɢ',
        rows: CATEGORIAS.slice(17, 24).map(c => ({
          header: `✦ ${c.lista.length} cmds`,
          title: `◈ ${c.nome}`,
          description: c.sub,
          id: `${pref}${c.cmd}`
        }))
      },
      {
        title: '♪ ɴᴀᴛᴀʟ, ᴇɴɪɢᴍᴀs, ᴄɪᴅᴀᴅᴇ ᴅᴏʀᴍᴇ, ᴍᴜ́sɪᴄᴀ & ᴀᴘᴘs',
        rows: CATEGORIAS.slice(24, 31).map(c => ({
          header: `✦ ${c.lista.length} cmds`,
          title: `◈ ${c.nome}`,
          description: c.sub,
          id: `${pref}${c.cmd}`
        }))
      },
      {
        title: '★ sᴏᴄɪᴀʟ, ᴀʀᴇɴᴀ, ᴇsᴄᴏʟᴀ, ɢᴇᴇᴋ, ᴀʀᴛᴇs & ᴇxᴛʀᴀs',
        rows: CATEGORIAS.slice(31).map(c => ({
          header: `✦ ${c.lista.length} cmds`,
          title: `◈ ${c.nome}`,
          description: c.sub,
          id: `${pref}${c.cmd}`
        }))
      }
    ];

    const buttons = [
      botaoLista('📂 CATEGORIAS DO MENU ✦', secoesLista),
      botaoRapido('🎨 Meu Perfil VIP', `${pref}menuperfil`),
      botaoRapido('🎮 Jogos & Akinator', `${pref}menujogospro`),
      botaoUrl(`🐍🎸 CRIADOR · ${pers.dono}`, 'https://wa.me/' + numero)
    ];

    await enviarInterativo(sock, from, msg, {
      mediaPath: mediaMenu,
      bodyText,
      footerText: `© ${pers.nomeBot} · Toque em Categorias do Menu`,
      buttons
    });

    setTimeout(async () => {
      try {
        await enviarAudioAleatorioMenu(sock, from, msg);
      } catch (e) {
        console.error('[AUDIO MENU FALHA]', e.message);
      }
    }, 600);

    return true;
  }

  if (cmd === 'menutodos') {
    const linhas = CATEGORIAS.map(c => `│♪│ ✦ *${pref}${c.cmd}* — *${c.nome}* _(${c.lista.length})_`).join('\n');
    const corpo = `╭─◈ ༄° Categorias (${CATEGORIAS.length}) °༄◈─╮\n${linhas}\n╰─◈ ༄° ∞ °༄◈─╯`;
    await enviarInterativo(sock, from, msg, {
      bodyText: decorarNatal('Todas as Categorias', corpo, 'Escolha a opção abaixo ou digite o !comando!'),
      footerText: `© ${pers.nomeBot}`,
      buttons: [
        botaoRapido('◈ Menu Principal', `${pref}menu`),
        botaoRapido('🐞 Guardiã & Caixa', `${pref}menuguardiao`),
        botaoRapido('📊 Ativos & Inativos', `${pref}menuatividade`)
      ]
    });
    return true;
  }

  if (CAT_MAP.has(cmd)) {
    const cat = CAT_MAP.get(cmd);
    const pag = parseInt(args[0], 10) || 1;
    const { p, totalPags, linhas } = paginarComandosComDescricao(cat.lista, pag, 18, pref);

    const textoSubmenu = decorarNatal(
      cat.nome,
      `» _${cat.sub}_\n\n╭─◈ ༄° Página ${p}/${totalPags} °༄◈─╮\n${linhas}\n╰─◈ ༄° ${cat.lista.length} cmds °༄◈─╯`,
      'Escolha a opção abaixo para mudar de página ou voltar ao menu!'
    );

    const botoesNav = [];
    if (p < totalPags) botoesNav.push(botaoRapido(`» Página ${p + 1}/${totalPags}`, `${pref}${cmd} ${p + 1}`));
    if (p > 1) botoesNav.push(botaoRapido(`« Página ${p - 1}`, `${pref}${cmd} ${p - 1}`));
    botoesNav.push(botaoRapido('◈ Voltar ao Menu', `${pref}menu`));

    await enviarInterativo(sock, from, msg, {
      bodyText: textoSubmenu,
      footerText: `© ${pers.nomeBot} · ${paraSmallCaps(cat.nome)}`,
      buttons: botoesNav
    });
    return true;
  }

  return false;
}

module.exports = { handleMenus, MENU_COMMANDS, CATEGORIAS };
