const axios = require('axios');
const { gerarRespostaIAGeral, salvarChaveIA, lerApiConfigVivo, diagnosticarMotorIA } = require('../utils/kwamiAI');
const { decorarNatal } = require('../utils/natal');
const { descreverComando } = require('../utils/descriptions');
const { getGroupSettings } = require('../utils/groupConfig');
const { enviarInterativo, botaoRapido } = require('../utils/interactive');
const { sugerirComandosParecidos } = require('../utils/commandMatcher');

const ALL_IA_COMMANDS = ['ia', 'achar', 'comofaz', 'buscarcomando', 'perguntarbot', 'setia', 'statusia'];

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

// Mapa de intenções naturais em português -> comandos exatos!
const INTENCOES = [
  { regex: /redonda|balao|bratanimado|sfundo|removerfundo|autorename|figgatos|figanime|figroblox|stickerly|emojimix/, cmds: ['redonda', 'balao', 'bratanimado', 'sfundo', 'removerfundo', 'autorename', 'rename', 'figgatos', 'figanime', 'figroblox', 'emojimix', 'emoji', 'menufig'], dica: 'Menu Figurinhas Pro (*!menufig*): *!redonda* (foto/vídeo), *!balao*, *!bratanimado*, *!sfundo*, *!removerfundo*, *!autorename*, *!figgatos 5*, *!figanime 5*, *!emojimix 🙂+😛* e *!emoji*!' },
  { regex: /reviverpet|cagarpet|comprarcoins|comprarpet|atacarpet|xpdiario|excluirtutor|leviata|dragao.*pet/, cmds: ['regpet', 'pet', 'reviverpet', 'cagarpet', 'lojapet', 'comprarcoins', 'comprarpet', 'atacarpet', 'xpdiario', 'pets', 'rankpet'], dica: 'ViperPet v41 (36 espécies com foto real da internet — Dragão, Leviatã, Fênix, Kitsune...): *!regpet leviata*, *!pet*, *!reviverpet*, *!lojapet*, *!atacarpet @* e *!xpdiario*!' },
  { regex: /pego.*penso|ppp|roletarussa2|roletarussa3|baterfalta|falta|rankjogos|pinterest.*search|pinsearch/, cmds: ['ppp', 'roletarussa2', 'tiro', 'roletarussa3', 'baterfalta', 'pontos', 'rankjogos', 'pinsearch', 'pinterest'], dica: 'Novos jogos & buscas: *!ppp* (Pego Penso Passo), *!roletarussa2* + *!tiro*, *!baterfalta esquerda*, *!pontos*, *!rankjogos*, *!pinsearch <tema>* e 50 Jogos Live em *!arcade*!' },
  { regex: /combo|&&|dois.*comandos|juntar.*comandos/, cmds: ['minerar', 'trabalhar', 'menu'], dica: 'Novo Combo de Comandos: separe 2 comandos com `&&` na mesma mensagem (ex: *!minerar && !trabalhar*) e o bot executa ambos em 1 única resposta!' },
  { regex: /inventariopet|evoluirpet|habilidadespet|missoespet|diariopet|eventopet|familiapet|verfilhote|treinarfilhote|bestiariopet|rankingpet/, cmds: ['menupet', 'inventariopet', 'evoluirpet', 'habilidadespet', 'missoespet', 'diariopet', 'eventopet', 'familiapet', 'verfilhote', 'treinarfilhote', 'bestiariopet', 'rankingpet'], dica: 'Pets v2.3: use *!pet*, *!inventariopet*, *!evoluirpet*, *!habilidadespet*, *!missoespet*, *!eventopet*, *!familiapet*, *!verfilhote*, *!bestiariopet* e *!rankingpet*!' },
  { regex: /modobrincadeira|tdenunciar|tinderprivacidade|tindernumero|tinderfoto|tndr|amei|sigma|talarico|estiloso|surtado/, cmds: ['modobrincadeira', 'rgtinder', 'tinder', 'curtir', 'amei', 'tdenunciar', 'tindernumero', 'sigma', 'estiloso', 'forca', 'adivinhar'], dica: 'Brincadeiras Pro & Tinder 2.0: *!forca*, *!adivinhar*, *!duelo @*, *!modobrincadeira 1/0*, 32 análises com cards neon e Tinder 2.0 (*!rgtinder*, *!tinder*, *!tindernumero*, *!tdenunciar*)!' },
  { regex: /bandeira|termochat|forcachat|blackjack|21|aimtrainer|towerstack|guitarviper|whackkwami|colormatch/, cmds: ['bandeira', '21', 'forcachat', 'termochat', 'arcade', 'aimtrainer', 'towerstack', 'guitarviper'], dica: '45 Jogos WebApp em *!arcade* + novos jogos no chat: *!bandeira* (foto HD), *!21*, *!forcachat* e *!termochat*!' },
  { regex: /personageminfo|calc|senhaforte|cep|curiosidade|charada|definir|resumirlink|temporizador|traduzirvoz/, cmds: ['personageminfo', 'calc', 'senhaforte', 'cep', 'curiosidade', 'charada', 'definir', 'resumirlink', 'temporizador', 'traduzirvoz'], dica: 'Novos utilitários: *!personageminfo <nome>*, *!traduzirvoz en | frase*, *!resumirlink <url>*, *!cep*, *!calc*, *!senhaforte*, *!curiosidade*, *!charada* e *!temporizador*!' },
  { regex: /voz.*luka|vozluka|vozia|dublar|elevenlabs|labs|peppa.*pig|falar.*voz|personagem.*fala/, cmds: ['vozluka', 'vozia', 'dublar', 'labs', 'listavozes', 'menuvozes'], dica: 'Estúdio de Vozes BR por IA: use *!vozluka <frase>* para o Luka Couffaine falar, ou *!vozia Personagem: frase* (ex: *!vozia Peppa Pig: oi gente eu sou a peppinha*)! Veja 30+ perfis prontos em *!listavozes*.' },
  { regex: /viperdash|speedy.*dash|sonic/, cmds: ['viperdash', 'sonic', 'arcade', 'dino'], dica: 'Jogue *!viperdash* (ou *!sonic*) direto dentro da mensagem com botões clicáveis BOOST/JUMP ou abra a versão 60fps em *!arcade*!' },
  { regex: /personalidade|fofoca|reclamar|opinar|fecho.*kwami|rebelia|pedir.*desculpa|calado.*kwami|unificar|despertar.*poder/, cmds: ['personalidade', 'kwami', 'opinar', 'reclamar', 'fofoca', 'fechokwami', 'conselhokwami', 'pedirdesculpa', 'carinho', 'caladokwami', 'unificar', 'despertarpoder'], dica: 'Kwamis Vivos 3.0 com GIFs: *!personalidade*, *!kwami*, *!opinar*, *!reclamar*, *!fofoca*, *!fechokwami*, *!conselhokwami*, *!unificar*, *!despertarpoder* — se o vínculo cair abaixo de 30% eles entram em Rebelião (acalme com *!pedirdesculpa* ou *!carinho*)!' },
  { regex: /menu.*web|webapp|arcade|36.*jogo|jogos.*web|pong|connect4|damas|batalha.*naval|flappy|tetris|2048|caboguerra|gartic|termo|blackjack/, cmds: ['menuweb', 'arcade', 'jogosweb', 'jogoweb', 'pong', 'connect4', 'caboguerra', 'termo', 'gartic'], dica: 'Abra o Menu Interativo WebApp com *!menuweb* e o Portal de 36 Jogos em Tempo Real (1v1, 2v2 e Solo) com *!arcade* ou *!jogoweb <jogo> 1v1*!' },
  { regex: /freefire|ffstalk|tiktok.*perfil|ttstalk|insta.*perfil|igstalk|ytstalk|github|mcstalk|stalk/, cmds: ['stalk', 'ffstalk', 'ttstalk', 'igstalk', 'ytstalk', 'robloxstalk', 'mcstalk', 'ghstalk', 'spotifystalk', 'menustalkers'], dica: 'Consulte qualquer perfil com card detalhado: *!ffstalk <UID>*, *!ttstalk @*, *!igstalk @*, *!ytstalk @*, *!robloxstalk <user>*, *!mcstalk <nick>* ou *!stalk <rede> <user>*!' },
  { regex: /roblox|robloxstalk|skin.*roblox|badge.*roblox/, cmds: ['robloxstalk', 'robloxperfil'], dica: 'Consulte o card completo de qualquer jogador do Roblox (Skin 3D, Amigos, Seguidores, Badges, Mapas, Grupos & Data!) com *!robloxstalk <usuario>*!' },
  { regex: /pixelart|desenho|sketch|cyberpunk|vaporwave|termico|polaroid|wasted|jail|triggered|figcoracao|figestrela|figtexto|figmeme|nightcore|slowed|videoboomerang/, cmds: ['pixelart', 'desenho', 'cyberpunk', 'vaporwave', 'termico', 'polaroid', 'figpolaroid', 'figcoracao', 'figestrela', 'figtexto', 'figmeme', 'wasted', 'jail', 'triggered', 'nightcore', 'slowed', 'videoboomerang', 'menufig'], dica: '24 novos efeitos & figurinhas em *!menufig*: *!pixelart*, *!desenho*, *!cyberpunk*, *!vaporwave*, *!termico*, *!polaroid*, *!wasted*, *!jail*, *!figcoracao*, *!figestrela*, *!figtexto*, *!figmeme*, *!nightcore*, *!slowed* e *!videoboomerang*!' },
  { regex: /posta.*insta|postar.*insta|fazer.*post.*insta|story.*insta|repostar.*story/, cmds: ['postarinsta', 'postarstory', 'repostarstory', 'repostarinsta', 'verperfilinsta', 'criarperfilinsta', 'comousarredes'], dica: 'Sim! Para postar no Instagram use *!postarinsta <legenda>* (enviando ou respondendo uma foto), *!postarstory* para Stories, *!repostarstory* para repostar e *!comentarinsta* / *!comentariosinsta* para comentários!' },
  { regex: /prefeitura|eleicao|prefeito|votar|candidatar|impeachment|caixa.*municipal|construir.*obra|inflacao/, cmds: ['prefeitura', 'criareleicao', 'candidatar', 'votar', 'encerrareleicao', 'caixa', 'construir', 'nomear', 'lei', 'menuprefeitura'], dica: 'Sistema completo de Prefeitura (*!prefeitura*): abra eleições com *!criareleicao*, candidate-se com *!candidatar*, vote com *!votar*, construa obras com *!construir* e veja tudo em *!menuprefeitura*!' },
  { regex: /carreira|emprego|agencia.*emprego|profissao|rg|criar.*rg|magnatas|top.*rico/, cmds: ['carreira', 'trabalhar', 'rg', 'criarrg', 'topmagnatas', 'perfil'], dica: 'Escolha sua profissão entre 15 áreas usando *!carreira <área>* (ex: *!carreira TI*) — ela aparece automaticamente no seu *!perfil*! Emita seu documento com *!criarrg* e veja os mais ricos em *!topmagnatas*!' },
  { regex: /quiz|anagrama|tribunal|juiz|debater|sobreviveria|dino|dupla|shippo/, cmds: ['quiz', 'rankquiz', 'anagrama', 'pular', 'tribunal', 'debater', 'sobreviveria', 'juiz', 'dino', 'dupla', 'shippo', 'menuquiz'], dica: 'Novos jogos em *!menuquiz*: *!quiz* (responda A-E no chat!), *!anagrama* (card neon!), jogos com Juiz IA (*!tribunal @*, *!debater*, *!sobreviveria*, *!juiz*), *!dino* e *!dupla* / *!shippo*!' },
  { regex: /pokemon|carteira.*pokemon|quem.*esse.*pokemon|quiz.*pokemon|mercado.*pokemon|santuario|pokeshop|treinar.*pokemon/, cmds: ['carteirapokemon', 'procurarpokemon', 'capturar', 'meuspokemons', 'quizpokemon', 'pokeshop', 'treinar', 'mercadopokemon', 'duelopokemon', 'santuario'], dica: 'Sistema Pokémon completo: veja sua carteira em *!carteirapokemon*, jogue *!quizpokemon* (silhueta!), capture com *!procurarpokemon* + *!capturar*, treine com *!treinar* e negocie em *!mercadopokemon*!' },
  { regex: /fazenda|plantar|colher|tigrinho|bicho|foguetinho|rifa|tinder|assalto|roubar|hackear|crime|brat|sticker.*redondo|tikmp3/, cmds: ['fazendav32', 'plantar', 'regar', 'colher', 'tigrinho', 'bicho', 'foguetinho', 'crime', 'roubar', 'rgtinder', 'tinder', 'brat', 'sr', 'tikmp3'], dica: 'Vida & Extras: Fazenda (*!plantar*, *!regar*, *!colher*), Cassino (*!tigrinho*, *!bicho*, *!foguetinho*), Crime (*!crime*, *!roubar*, *!assaltobanco*), Tinder (*!rgtinder*, *!tinder*), *!brat*, *!sr* e *!tikmp3*!' },
  { regex: /fala.*zap|fig.*zap|conversa.*zap|comentario.*tiktok|ismeiow|figtiktok|comentariott/, cmds: ['falazap', 'figzap', 'conversazap', 'figconversazap', 'comentariott', 'figtiktok', 'menuplaquinhas'], dica: 'Crie prints/figurinhas realistas: *!falazap* / *!figzap* (responda alguém!), *!conversazap* / *!figconversazap* (com reply citado!) e *!comentariott* / *!figtiktok* (estilo Criador TikTok)!' },
  { regex: /repostar.*story|repostar.*insta|comentar.*insta|aba.*comentario|como.*usar.*rede|guia.*rede|verificado.*10|destaques/, cmds: ['repostarstory', 'repostarinsta', 'comentarinsta', 'comentariosinsta', 'comousarredes', 'setdestaques', 'setcategoria'], dica: 'Instagram Dark Pro: *!postarinsta*, *!comentarinsta*, *!comentariosinsta*, *!repostarstory*, *!repostarinsta*, *!setdestaques* e guia completo em *!comousarredes* (Verificado desbloqueia com 10 posts)!' },
  { regex: /plaquinha|placa.*custom|nao.*alimente|caloteiro|perigoso|dorminhoco|famoso|milionario|desaparecido|iludido|sempaciencia/, cmds: ['menuplaquinhas', 'naodenemagua', 'placacustom', 'naoalimente', 'caloteiro', 'procuradovivo', 'presopolicial', 'cancelado', 'lenda'], dica: 'Abra *!menuplaquinhas* para ver todas as 35+ placas com foto (ou crie a sua livre com *!placacustom TOPO | Sub | Rodapé @membro*)!' },
  { regex: /brincadeira|tapao|cosquinha|almofadada|julgamento|leilao|quemseria|eu_nunca|roletarussa|biscoitodasorte|duelodanca|medidordrama|desbloquear|liberar/, cmds: ['menubrincadeiras', 'tapao', 'julgamento', 'leilao', 'quemseria', 'roletarussa', 'medidordrama', 'desbloquear'], dica: 'Confira *!menubrincadeiras* com +110 comandos interativos novos! Para destravar um usuário no bot, ADMs usam *!desbloquear @pessoa*.' },
  { regex: /mudar.*tema|intergalact|tema.*viperion|audio.*pablo|template.*ficha/, cmds: ['mudartema', 'temaintergalactic', 'temaviperion', 'intergalactic', 'templateficha', 'audiopablo', 'audioviperion'], dica: 'Troque entre os temas completos com *!mudartema intergalactic* ou *!mudartema viperion*! Veja a lore em *!intergalactic* e o modelo de ficha em *!templateficha*.' },
  { regex: /blackcheck|blackalerta|blackrevisar|simbolosblack|addsimbolo|verificarnome|nomealerta|nomesuspeito|raidalerta|bloquearentrada|historicoentrada|limitarentrada|alertainvasao|liberarrecepcao|antigolpe|antisus|antirepeticao/, cmds: ['blackcheck', 'blackalerta', 'blackrevisar', 'simbolosblack', 'addsimbolo', 'verificarnome', 'nomealerta', 'raidalerta', 'bloquearentrada', 'historicoentrada', 'limitarentrada', 'liberarrecepcao', 'antirepeticao', 'antigolpe', 'antisus'], dica: 'Todos os comandos de segurança (Black List, Símbolos, Anti-Raid, Recepção, Anti-Golpe) são *exclusivos para ADMs* — veja todos em *!menuseguranca*!' },
  { regex: /tweetia|citartweet|quote|enquetex|tendenciasx|chataleatorio|omegle/, cmds: ['tweetia', 'citartweet', 'enquetex', 'tendenciasx', 'chataleatorio'], dica: 'Novidades do X/Twitter: *!tweetia <tema>*, *!citartweet <msg>*, *!enquetex Pergunta | A | B*, *!tendenciasx* e *!chataleatorio*!' },
  { regex: /duas.*conta|conta.*2|segunda.*conta|trocar.*conta|minhas.*contas/, cmds: ['criarconta2', 'trocarconta', 'conta1', 'conta2', 'minhascontas', 'apagarconta2'], dica: 'Crie até 2 contas diferentes por grupo com *!criarconta2 Nome | @arroba | Bio* e alterne com *!trocarconta*, *!conta1* ou *!conta2*!' },
  { regex: /dislike|descurtir/, cmds: ['dislike', 'descurtir', 'disliketweet', 'curtirtweet'], dica: 'Dê dislike em um tweet com *!dislike* (ou *!descurtir*)!' },
  { regex: /duas.*foto|2.*foto|segunda.*foto|addfoto2/, cmds: ['addfoto2', 'addimagem', 'tweet', 'postarinsta'], dica: 'Envie 2 fotos lado a lado respondendo a 1ª foto com a 2ª + *!tweet* (ou *!postarinsta*), ou adicione depois com *!addfoto2*!' },
  { regex: /pack.*figurinha|pesquisar.*figurinha|buscar.*figurinha|packfig/, cmds: ['packfig', 'buscarfigurinhas', 'stickersearch'], dica: 'Pesquise e receba um pack de 5 figurinhas prontas usando *!packfig <tema>* (ex: *!packfig gato fofo*)!' },
  { regex: /menu.*dono|dono.*menu|dar.*seguidor|dar.*verificado|addseguidores/, cmds: ['menudono', 'adddinheiro', 'addseguidores', 'darverificado', 'addxp', 'backupagora'], dica: 'O número principal do bot tem acesso exclusivo ao *!menudono* (todos os comandos de controle em 1 mensagem!).' },
  { regex: /editar.*tweet|apagar.*tweet|deletar.*tweet|custom.*tweet|metrica.*tweet|personalizar.*tweet/, cmds: ['editartweet', 'apagartweet', 'customtweet', 'tweet', 'respondertwitter'], dica: 'Edite um tweet com *!editartweet novo texto*, apague com *!apagartweet* ou personalize views/likes com *!customtweet 500K | 45K | 12K*!' },
  { regex: /brincadeira|placa|procurado|preso|cadeia|passaporte|carteirinha|trouxa|cancelado|lenda|fofoqueiro|sumido|casal|nao de nem agua/, cmds: ['naodenemagua', 'procuradovivo', 'presopolicial', 'cadeia', 'passaportevip', 'carteirinha', 'trouxacertificado', 'cancelado', 'lenda', 'fofoqueiro', 'sumido', 'casalperfeito'], dica: '12 placas/memes com foto: *!naodenemagua @*, *!procuradovivo @*, *!presopolicial @*, *!cadeia @*, *!passaportevip @*, *!carteirinha @*, *!trouxacertificado @*, *!cancelado @*, *!lenda @*, *!fofoqueiro @*, *!sumido @* e *!casalperfeito @1 @2*!' },
  { regex: /comandos.*ia|comandos.*twitter|lista.*ia|lista.*twitter|iatwitter/, cmds: ['comandosia', 'iatwitter', 'listaiatwitter', 'todos', 'menucai', 'menuredes'], dica: 'Use *!comandosia* ou *!iatwitter* para listar TODOS os comandos de IA e Twitter/Redes em 1 única mensagem!' },
  { regex: /character|c\.ai|cai|criar.*personagem|criar.*universo|sala.*char|conversar.*personagem/, cmds: ['menucai', 'criarchar', 'selecionarchar', 'char', 'criaruniverso', 'salachar', 'salafalar', 'listachars'], dica: 'Sistema Character.AI (*!menucai*): crie personagens com *!criarchar*, converse com *!char* (ou respondendo a mensagem!) e crie salas em grupo com *!salachar criar*!' },
  { regex: /cor.*grupo|tema.*card|fonte.*bot|kaomoji.*grupo|nome.*casa|estilo.*grupo|recuperar.*perfil/, cmds: ['setcorgrupo', 'settemacards', 'setfontebot', 'setkaomoji', 'setnomecasa', 'setestilo', 'recuperarperfil', 'verpersonalizacao'], dica: 'Personalize este grupo com *!settemacards*, *!setcorgrupo*, *!setfontebot*, *!setkaomoji* e *!setnomecasa*! Recupere perfis antigos com *!recuperarperfil @arroba*.' },
  { regex: /timeline|rolar.*timeline|feed|encontrar.*pessoa|seguir|republicar|retweet|sem.*legenda|texto.*rede|dm.*interativa|responder.*dm|comentario.*ia/, cmds: ['timelinex', 'timelineinsta', 'timelinetiktok', 'rolartimeline', 'encontrarpessoas', 'seguir', 'republicar', 'dm', 'responderdm', 'textoredes', 'iacomentarios'], dica: 'Redes Sociais Pro v24: *!timelinex*, *!timelineinsta*, *!encontrarpessoas*, *!seguir*, *!dm @membro msg*, *!responderdm*, *!republicar*, *!textoredes off* e *!iacomentarios on*!' },
  { regex: /musica.*perfil|audio.*perfil/, cmds: ['musicaperfil', 'removermusicaperfil', 'perfil'], dica: 'Coloque uma música/áudio real no seu perfil VIP usando *!musicaperfil Nome da Música* (ou responda um áudio) — ela toca automaticamente quando abrirem *!perfil*!' },
  { regex: /rpg.*ia|mestre.*ia|aventura.*ia/, cmds: ['rpgia', 'rpgacao', 'rpgstatus', 'rpgparar'], dica: 'Inicie um RPG narrado por IA em qualquer tema com *!rpgia* (aleatório) ou *!rpgia <seu tema>*, e aja com *!rpgacao <ação>*!' },
  { regex: /portal.*noticia|noticias.*gerais|jornal/, cmds: ['portalnoticias', 'noticiasgerais', 'jornal'], dica: 'Gere notícias gerais e formais por IA sem citar nenhum grupo específico com *!portalnoticias <tema>* ou *!jornal*!' },
  { regex: /tiktok.*search|buscar.*tiktok|procurar.*tiktok|tiktokserch/, cmds: ['tiktoksearch', 'tiktokserch', 'tiktok'], dica: 'Use *!tiktoksearch <tema>* (ex: *!tiktoksearch Messi edit*) para buscar e baixar vídeos HD do TikTok!' },
  { regex: /twitter|tweet|instagram|story|print|responder.*twitter|perfil.*rede/, cmds: ['criarperfilx', 'tweet', 'respondertwitter', 'postarinsta', 'postarstory', 'verperfilx', 'menuredes'], dica: 'Crie seu perfil 1x com *!criarperfilx* e poste fácil com *!tweet*, *!respondertwitter*, *!postarinsta* e *!postarstory*!' },
  { regex: /pokemon|pokedex|capturar|treino|pokebola|pocao/, cmds: ['menupokemon', 'pokedex', 'procurarpokemon', 'capturar', 'rtreino', 'pocaoxp', 'pokespawn'], dica: 'Abra *!menupokemon*, use *!procurarpokemon* + *!capturar*, veja sua *!pokedex* e treine rápido com *!rtreino*!' },
  { regex: /familia|moradia|cofre|heranca|testamento|almoco|neto|neta/, cmds: ['menufamilia', 'criarfamilia', 'moradia', 'cofrefamilia', 'almocofamilia', 'conviteneto', 'testamento'], dica: 'Use *!menufamilia*: crie com *!criarfamilia*, evolua sua *!moradia* até o Castelo (+25% !diario) e gerencie o *!cofrefamilia*!' },
  { regex: /jogo da velha|velha|pedra papel|ppt|what beats|beats rock|akinator/, cmds: ['velha', 'ppt', 'whatbeatsrock', 'akinator', 'menujogosv23'], dica: 'Novos jogos gráficos: *!velha @membro*, *!ppt pedra*, *!whatbeatsrock papel* e *!akinator* global com IA!' },
  { regex: /pet|filhote|bestiario|evoluir.*pet|namorar.*pet|torneio.*pet|batalha.*pet/, cmds: ['menupet', 'meupet', 'evoluirpet', 'batalhapet', 'namorarpet', 'acasalarpet', 'bestiariopet', 'rankingpet'], dica: 'Pets v2.3: *!menupet*, *!evoluirpet*, *!batalhapet @*, *!namorarpet @*, *!acasalarpet*, *!bestiariopet* e *!rankingpet*!' },
  { regex: /aniversario|farinha|ovo|terra|agua|natal|feliz natal/, cmds: ['registraraniversario', 'felizaniversario', 'jogarfarinha', 'jogarovo', 'feliznatal', 'menucomemoracoes'], dica: 'Aniversário automático: *!registraraniversario DD/MM*, *!felizaniversario @*, *!jogarfarinha @* e *!feliznatal*!' },
  { regex: /restringir|bloquear.*comando|seguranca|flood|anti18|advertir|apagar.*mensagem|limpar.*chat/, cmds: ['menuseguranca', 'blindargrupo', 'restringircomando', 'restringircategoria', 'advertir', 'apagarmensagem', 'limparchat'], dica: 'Segurança & ADMs: *!blindargrupo*, *!restringircomando <cmd>*, *!advertir @*, *!apagarmensagem* e *!menuseguranca*!' },
  { regex: /nao de nem agua|nem agua|placa.*agua/, cmds: ['naodenemagua', 'nemagua'], dica: 'Use *!naodenemagua @membro* (ou responda uma foto) para gerar o meme ATENÇÃO NÃO DÊ NEM ÁGUA!' },
  { regex: /kwagatama|magicarron|amok|renunciar|ultrakuma|akumaoc|necessidade.*kwami|vestir.*kwami|banho.*kwami|opinar|reclamar/, cmds: ['menumirav20', 'menukwamiv22', 'kwagatama', 'darmagicarron', 'amokizar', 'renunciar', 'akumaoc', 'necessidadeskwami', 'vestirkwami'], dica: 'Veja *!menumirav20* e *!menukwamiv22* (necessidades, guarda-roupa, /opinar, /reclamar, Kwagatama e Ultrakuma OC)!' },
  { regex: /status.*grupo|story.*grupo|postar.*status|sw.*grupo|stories.*grupo/, cmds: ['postarstatus', 'statustexto', 'statusfoto', 'statusvideo', 'statusaudio', 'statuscor', 'statusinfo'], dica: 'Para postar Status (Story) direto no grupo, use *!postarstatus <texto>* ou responda uma foto/vídeo/áudio com *!postarstatus*! Mude a cor com *!statuscor*.' },
  { regex: /video.*gif|transformar.*gif|virar gif|fazer gif|togif|boomerang|cortar video|sem som|reverso/, cmds: ['togif', 'togifdoc', 'boomerang', 'cortarvideo', 'velocidadevideo', 'videoreverso', 'semsom'], dica: 'Responda um vídeo com *!togif* (GIF animado no WhatsApp) ou *!togifdoc* (arquivo .gif pra baixar)! Também temos *!boomerang*, *!cortarvideo*, *!velocidadevideo* e *!semsom*.' },
  { regex: /30 segundo|45 segundo|figurinha longa|sticker longo|mais tempo/, cmds: ['sticker30', 's30', 'sticker45', 'stickersom'], dica: 'Todas as figurinhas agora suportam até *30 segundos* (*!s*, *!stickersom*, *!s30*) e até *45s* com *!sticker45*!' },
  { regex: /cotacao|dolar|euro|bitcoin|cep|endereco|ddd|feriado|qr code|qrcode|dividir time|desconto|porcentagem|idade|aniversario/, cmds: ['cotacao', 'cep', 'ddd', 'feriados', 'gerarqr', 'times', 'roletacustom', 'calcdesconto', 'idade', 'proximoniver'], dica: 'Veja nossos Mini-Apps em *!menusimuladores*: *!cotacao* (Dólar/BTC), *!cep*, *!ddd*, *!feriados*, *!gerarqr*, *!times* e *!calcdesconto*!' },
  { regex: /chave.*ia|configurar.*ia|ativar.*ia|gemini|groq|openai/, cmds: ['setia', 'statusia', 'ia'], dica: 'Use *!statusia* para ver o motor de IA atual e envie *!setia SUA_CHAVE* no privado do bot para conectar Gemini ou Groq grátis!' },
  { regex: /foto.*kwami|gif.*kwami|trocar.*kwami/, cmds: ['setfotokwami', 'meukwami', 'meumiraculous', 'conversarkwami'], dica: 'Responda qualquer GIF ou foto com *!setfotokwami <nome>* (ex: *!setfotokwami sass*) para colocar no perfil e falas do Kwami!' },
  { regex: /tiktok|ttk/, cmds: ['tiktok', 'tiktokmp3'], dica: 'Use *!tiktok <link>* para baixar vídeo sem marca d\'água ou *!tiktokmp3 <link>* para só o áudio.' },
  { regex: /youtube|yt|baixar video|ver video|video do/, cmds: ['youtube', 'ytbusca', 'ytlista', 'playmp4'], dica: 'Use *!youtube <link>* para baixar de um link ou *!ytbusca <nome>* para pesquisar e já receber o vídeo!' },
  { regex: /musica|audio|mp3|tocar|ouvir|baixar som|play/, cmds: ['play', 'playmp3', 'letramusica', 'cifra'], dica: 'Use *!play <nome da música>* para baixar em áudio, *!letramusica <nome>* para ver a letra ou *!cifra <nome>*.' },
  { regex: /instagram|insta|reels/, cmds: ['reels', 'insta'], dica: 'Use *!reels <link>* ou *!insta <link>* para baixar do Instagram.' },
  { regex: /figurinha.*som|sticker.*som|com som|som na figurinha/, cmds: ['stickersom', 'ssom', 'sticker20'], dica: 'Responda um vídeo com *!stickersom* (ou *!ssom*) para criar uma figurinha quadrada com som (até 20s)!' },
  { regex: /figurinha|sticker|fig\b|adesivo/, cmds: ['s', 'sticker', 'stickersom', 'sticker20', 'toimg'], dica: 'Envie ou responda foto/vídeo com *!s* ou *!sticker* (512x512 cheia, até 20s). Para transformar figurinha em foto, use *!toimg*!' },
  { regex: /efeito.*audio|mudar voz|modificar voz|voz fina|voz grossa|esquilo|slowed|bass|estourado|8d|nightcore/, cmds: ['efeitoaudio', 'slowed', 'esquilo', 'grosso', 'bass', 'audio8d'], dica: 'Responda qualquer áudio/vídeo com *!esquilo*, *!slowed*, *!grosso*, *!bass*, *!audio8d* ou veja todos os 31 em *!efeitoaudio*!' },
  { regex: /efeito.*foto|filtro.*imagem|glitch|neon|pixel|preto e branco|pb|blur|desfoque|deepfry/, cmds: ['efeitoimg', 'glitch', 'neon', 'pixel', 'pb', 'deepfry'], dica: 'Responda uma foto ou marque alguém com *!glitch*, *!neon*, *!pixel*, *!pb* ou veja todos os 25 em *!efeitoimg*!' },
  { regex: /meme|procurado|wanted|wasted|gta|preso|triggered|lenda/, cmds: ['wasted', 'procurado', 'preso', 'triggered', 'lenda', 'meme'], dica: 'Responda uma foto ou marque alguém: *!wasted @pessoa*, *!procurado @pessoa*, *!preso @pessoa* ou *!meme Cima | Baixo*!' },
  { regex: /transforma|gif.*transform|mudar gif.*kwami/, cmds: ['setgiftransformacao', 'escolhermiraculous', 'meumiraculous'], dica: 'Fale a frase de transformação em qualquer mensagem (ex: *"Tikki transformar"* ou *"Sass escamas deslizar"*). Para trocar o GIF: responda o GIF com *!setgiftransformacao <kwami>*!' },
  { regex: /kwami|conversar.*kwami|simih|placa.*kwami|falar.*kwami/, cmds: ['conversarkwami', 'kwamidialogo', 'escolhermiraculous', 'meukwami'], dica: 'Escolha seu Miraculous com *!escolhermiraculous <nome>* e depois basta falar *"kwami"* ou o nome dele no chat (ou usar *!conversarkwami*)!' },
  { regex: /fei|ladydragon|eagle|uncanny|majestia|shadybug|claw|betterfly|suhan|chrysalis|poder.*fora|placa.*poder/, cmds: ['placapoder', 'listapoderes'], dica: 'Use *!placapoder feiwu* (ou eagle, shadybug, clawnoir, betterfly, suhan, chrysalis...) — veja todos em *!listapoderes*!' },
  { regex: /miraculous|akuma|akumatizado|ladybug|cat noir|luka|viperion|heroi/, cmds: ['escolhermiraculous', 'akuma', 'heroi', 'portadores', 'menumiraculous'], dica: 'Use *!escolhermiraculous cobra* para ser um portador, *!akuma catblanc* para ver ficha + foto de vilões ou *!menumiraculous*!' },
  { regex: /dinheiro|gold|golds|trabalhar|emprego|casa|carro|roubar|pix|banco|empresa|bolsa|rico/, cmds: ['minhavida', 'golds', 'trabalhar', 'diario', 'emprego', 'casa', 'carro', 'pix', 'roubar'], dica: 'Comece com *!minhavida*, escolha profissão em *!emprego*, trabalhe com *!trabalhar*, pegue *!diario*, faça *!pix* ou *!roubar @pessoa*!' },
  { regex: /pet|bichinho|adotar|foto do pet|cachorro|gato/, cmds: ['adotar', 'meupet', 'petfoto', 'petcomer', 'petranking'], dica: 'Adote com *!adotar gato* (30 espécies), troque a foto respondendo uma imagem com *!petfoto* e veja seu card em *!meupet*!' },
  { regex: /rpg|cena|turno|dado|d20|ficha|interpretar/, cmds: ['rpgon', 'rpgturno', 'rpgproximo', 'd20', 'criarficha', 'interpretar'], dica: 'No RPG (sem moedas!): *!rpgon* liga a cena, *!rpgturno* e *!rpgproximo* organizam turnos, *!d20* rola dados e *!interpretar* gera sua placa Simih!' },
  { regex: /ppp|pego|penso|passo|ship|compatibilidade|gado|sorte|qi|verdade|desafio/, cmds: ['ppp', 'ship', 'gado', 'sorte', 'qi', 'verdade', 'desafio'], dica: 'Use *!ppp* (com botões!), *!ship @1 @2*, *!gado*, *!sorte*, *!qi*, *!verdade* e *!desafio*!' },
  { regex: /horoscopo|signo|tarot|carta do dia/, cmds: ['horoscopo', 'signos', 'tarot'], dica: 'Use *!horoscopo leao* (veja signos em *!signos*) ou tire uma carta com *!tarot*!' },
  { regex: /forca|termo|quem sou eu|emoji|quiz|trivia|anagrama|dino|dinossauro|jogar/, cmds: ['forca', 'termo', 'quemsoueu', 'adivinhaemoji', 'quiz', 'anagrama', 'dino'], dica: 'Jogos disponíveis: *!forca*, *!termo*, *!quemsoueu*, *!adivinhaemoji*, *!quiz*, *!anagrama* e *!dino*!' },
  { regex: /cidade dorme|assassino|detetive|tribunal|papel/, cmds: ['cdcriar', 'cdentrar', 'cdiniciar', 'cdtribunal', 'papel'], dica: 'Crie a sala com *!cdcriar*, a galera entra com *!cdentrar* e *!cdiniciar* manda o papel secreto no privado de cada um!' },
  { regex: /enigma|cifra|cesar|morse|runa|base64|cofre|caso|investigar/, cmds: ['enigma', 'cesar', 'decesar', 'forcabrutacesar', 'runas', 'morse', 'caso', 'cofre'], dica: 'Use *!cesar*, *!decesar*, *!forcabrutacesar*, *!runas*, *!morse*, *!caso* ou *!cofre*!' },
  { regex: /desativar.*bot|desligar.*bot|desativar.*level|desligar.*level|automatico|boas vindas|antilink|antiflood/, cmds: ['botoff', 'boton', 'leveloff', 'levelon', 'autostatus', 'menuautomaticos'], dica: 'ADMs usam *!botoff* / *!boton*, *!leveloff* / *!levelon* e *!autostatus* para ligar/desligar todos os automáticos!' },
  { regex: /personalizar|mudar nome|mudar audio|mudar foto|mudar capa|mudar menu|moldura|prefixo/, cmds: ['menupersonalizar', 'setnomebot', 'setfotomenugrupo', 'setaudiomenugrupo', 'setmoldura', 'setprefixo'], dica: 'ADMs personalizam o bot no grupo com *!setnomebot*, *!setfotomenugrupo*, *!setaudiomenugrupo*, *!setmoldura* e *!setprefixo*!' },
  { regex: /casar|casamento|namorar|familia|bff|melhor amigo|adotar filho|reputacao/, cmds: ['casar', 'namorar', 'melhoramigo', 'adotarfilho', 'familia', 'darrep'], dica: 'Use *!casar @pessoa*, *!namorar @pessoa*, *!melhoramigo @pessoa*, *!adotarfilho @pessoa* e *!familia*!' },
  { regex: /level|nivel|perfil|ranking|ativo|wiki|clima|tempo|traduzir/, cmds: ['perfil', 'rankativo', 'wiki', 'clima', 'traduzir'], dica: 'Use *!perfil* (card com sua foto), *!rankativo* (Top 10), *!wiki <termo>*, *!clima <cidade>* e *!traduzir <idioma> <texto>*!' },
  { regex: /natal|amigo secreto|arvore|presente|cartinha|neve/, cmds: ['menunatal', 'arvoregrupo', 'amigosecretoentrar', 'colocarpresente', 'cartinhanoel'], dica: 'Use *!arvoregrupo*, *!enfeitararvore*, *!colocarpresente*, *!amigosecretoentrar* e *!cartinhanoel*!' },
  { regex: /fonte|nick|kaomoji|simbolo|bio|status/, cmds: ['fontemista', 'todasfontes', 'decorarnick', 'kaomoji', 'simbolos', 'status'], dica: 'Use *!fontemista <texto>*, *!todasfontes <texto>*, *!decorarnick <nome>*, *!kaomoji* ou *!status <tema>*!' },
  { regex: /marcar todos|hidetag|enquete|votacao|banir|promover|link do grupo|fechar grupo|abrir grupo/, cmds: ['hidetag', 'enquete', 'fechargrupo', 'abrirgrupo', 'promover', 'banir', 'linkgrupo'], dica: 'Use *!hidetag <aviso>*, *!enquete Pergunta | A | B*, *!fechargrupo*, *!abrirgrupo* e *!linkgrupo*!' }
];

function buscarLocalPorPalavras(pergunta, listaTodos) {
  const qNorm = norm(pergunta);
  const stop = new Set(['qual','quais','como','faco','faz','fazer','uso','usar','comando','comandos','pra','para','de','do','da','dos','das','um','uma','o','a','os','as','no','na','que','bot','quero','posso','tem','existe','alguem','sabe','aqui','me','ajuda','achar']);
  const tokens = qNorm.split(/[^a-z0-9]+/).filter(w => w.length >= 2 && !stop.has(w));

  // 1. Primeiro checa mapa de intenções semânticas (muito preciso!)
  const achadosIntencao = [];
  const dicas = [];
  for (const item of INTENCOES) {
    if (item.regex.test(qNorm)) {
      achadosIntencao.push(...item.cmds);
      dicas.push(item.dica);
    }
  }

  // 2. Pontua todos os comandos pelo nome + descrição!
  const scores = new Map();
  for (const c of achadosIntencao) scores.set(c, (scores.get(c) || 0) + 12);

  if (tokens.length) {
    for (const cmd of listaTodos) {
      const descNorm = norm(descreverComando(cmd));
      let sc = scores.get(cmd) || 0;
      for (const tk of tokens) {
        if (cmd === tk) sc += 14;
        else if (cmd.startsWith(tk)) sc += 9;
        else if (cmd.includes(tk)) sc += 6;
        else if (tk.length >= 4 && cmd.includes(tk.slice(0, -1))) sc += 4;
        if (descNorm.includes(tk)) sc += 4;
      }
      if (sc > 0) scores.set(cmd, sc);
    }
  }

  // Busca fuzzy extra se poucos resultados aparecerem (tolera erros de digitação!)
  if (scores.size < 3 && tokens.length) {
    for (const tk of tokens) {
      if (tk.length < 3) continue;
      for (const fz of sugerirComandosParecidos(tk, listaTodos, 2)) {
        scores.set(fz, (scores.get(fz) || 0) + 4);
      }
    }
  }

  const top = [...scores.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([cmd]) => cmd);

  return { top, dicaPrincipal: dicas[0] || '' };
}

/**
 * Integração opcional com API de IA externa (se configurada em api/config.json: iaApiKey)
 */
async function consultarIAExterna(pergunta, comandosCandidatos, pref) {
  const key = process.env.IA_API_KEY || apiConfig.iaApiKey || '';
  if (!key) return null;

  const listaCtx = comandosCandidatos.map(c => `${pref}${c}: ${descreverComando(c)}`).join('\n');
  const promptSistema =
    `Você é o assistente de comandos do ViperBot no WhatsApp. Responda em português do Brasil em no máximo 3 frases curtas, ` +
    `indicando exatamente quais comandos o usuário deve digitar com base nesta lista real do bot:\n${listaCtx}`;

  try {
    // Suporte a Gemini API (chave começando com AIza)
    if (key.startsWith('AIza')) {
      const model = apiConfig.iaModel || 'gemini-2.0-flash';
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;
      const { data } = await axios.post(url, {
        contents: [{ parts: [{ text: `${promptSistema}\n\nPergunta do usuário: ${pergunta}` }] }]
      }, { timeout: 10000 });
      return data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
    }

    // Suporte a API compatível com OpenAI / Groq / OpenRouter
    const baseUrl = apiConfig.iaBaseUrl || 'https://api.openai.com/v1/chat/completions';
    const model = apiConfig.iaModel || 'gpt-4o-mini';
    const { data } = await axios.post(baseUrl, {
      model,
      messages: [
        { role: 'system', content: promptSistema },
        { role: 'user', content: pergunta }
      ],
      max_tokens: 180
    }, {
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      timeout: 10000
    });
    return data?.choices?.[0]?.message?.content?.trim() || null;
  } catch {
    return null;
  }
}

async function responderAssistenteIA(sock, from, msg, pergunta, listaTodos) {
  const { pers } = getGroupSettings(from);
  const pref = pers.prefixo || '!';
  const { top, dicaPrincipal } = buscarLocalPorPalavras(pergunta, listaTodos);

  if (!top.length) {
    const respGeral = await gerarRespostaIAGeral(pergunta);
    await enviarInterativo(sock, from, msg, {
      bodyText: decorarNatal(
        'IA · ViperBot',
        respGeral || `◈ Não achei um comando exato para _"${pergunta}"_, mas explore o *${pref}menu* ou ative sua chave gratuita do Gemini com *${pref}setia <chave>*!`
      ),
      footerText: `© ${pers.nomeBot}`,
      buttons: [
        botaoRapido('◈ Abrir Menu', `${pref}menu`),
        botaoRapido('✦ Guia !ajuda', `${pref}ajuda`)
      ]
    });
    return true;
  }

  // Tenta enriquecer com IA externa se houver chave em api/config.json; senão usa resposta local instantânea!
  const listaCtx = top.map(c => `${pref}${c}: ${descreverComando(c)}`).join('\n');
  const respostaIA = await gerarRespostaIAGeral(pergunta, listaCtx);
  const listaFmt = top.map(c => `│♪│ ✦ *${pref}${c}* — _${descreverComando(c)}_`).join('\n');
  const explicacao = respostaIA || dicaPrincipal || `Encontrei os melhores comandos para _"${pergunta}"_:`;

  const botoes = top.slice(0, 3).map(c => botaoRapido(`✦ ${pref}${c}`, `${pref}${c}`));
  botoes.push(botaoRapido('◈ Menu Completo', `${pref}menu`));

  await enviarInterativo(sock, from, msg, {
    bodyText: decorarNatal(
      'Assistente IA · Comando Encontrado',
      `${explicacao}\n\n╭─◈ ༄° Comandos Recomendados °༄◈─╮\n${listaFmt}\n╰─◈ ༄° ∞ °༄◈─╯`
    ),
    footerText: `© ${pers.nomeBot} · IA Assistente`,
    buttons: botoes
  });
  return true;
}

async function handleAssistenteIA(cmd, ctx, listaTodos) {
  if (!ALL_IA_COMMANDS.includes(cmd)) return false;
  const { sock, from, msg, args } = ctx;

  if (cmd === 'statusia') {
    const cfg = lerApiConfigVivo();
    const temChave = Boolean(process.env.IA_API_KEY || cfg.iaApiKey);
    const provedor = !temChave
      ? 'Modo Público Gratuito (Pollinations) + Fallback Personalidade'
      : ((cfg.iaApiKey || '').startsWith('AQ.') || (cfg.iaApiKey || '').startsWith('AIza'))
        ? `Google Gemini (${cfg.iaModel || 'gemini-2.0-flash'})`
        : (cfg.iaApiKey || '').startsWith('gsk_')
          ? `Groq Llama (${cfg.iaModel || 'llama-3.3-70b-versatile'})`
          : `OpenAI / Compatível (${cfg.iaModel || 'gpt-4o-mini'})`;
    await sock.sendMessage(from, {
      text: decorarNatal(
        'Status da IA Integrada',
        `◈ *Motor Ativo:* ${provedor}\n◈ *Chave Configurada:* ${temChave ? 'Sim ✦' : 'Não (usando modo gratuito)'}\n\n` +
        `› Para respostas ultra-rápidas e 100% reais nos Kwamis e no *!ia*, crie uma chave grátis em *aistudio.google.com/apikey* ou *console.groq.com* e envie no *privado do bot*:\n*!setia SUA_CHAVE_AQUI*`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'setia') {
    const novaKey = (args[0] || '').trim();
    const modeloOpc = (args[1] || '').trim();
    if (!novaKey || novaKey.length < 12) {
      await sock.sendMessage(from, {
        text: decorarNatal('🧠 Configurar Chave de IA', 'Use *!setia SUA_CHAVE* no privado do bot (ou cole no Painel Web em viperbot-cloud.onrender.com)!\n▸ Aceita chaves *Vertex AI Express (`AQ....`)*, *Google Gemini (`AIza...`)*, *Groq (`gsk_...`)* e *OpenRouter (`sk-or-...`)*.')
      }, { quoted: msg });
      return true;
    }
    const cfg = salvarChaveIA(novaKey, modeloOpc);
    const teste = await diagnosticarMotorIA();
    const msgTeste = teste.ok
      ? `✅ *TESTE AO VIVO APROVADO (${teste.ms}ms)!*\n▸ *Provedor:* ${teste.provedor}\n💬 *Sass respondeu:* _"${teste.amostra}"_`
      : `⚠️ *Chave salva no Supabase, mas a API retornou:*\n▸ \`${teste.erro || 'verifique permissões/cota da chave'}\``;
    await sock.sendMessage(from, {
      text: decorarNatal('🧠 Chave de IA Salva no Supabase!', `🔑 *Tipo:* ${teste.tipoChave}\n🤖 *Modelo:* ${cfg.iaModel}\n\n${msgTeste}`)
    }, { quoted: msg });
    return true;
  }

  const pergunta = args.join(' ').trim();
  if (!pergunta) {
    await sock.sendMessage(from, {
      text: decorarNatal(
        'Assistente IA de Comandos',
        'Me pergunte o que você quer fazer que eu encontro o comando exato!\n\n' +
        '› *Exemplos:*\n' +
        '• *!ia qual comando uso pra baixar vídeo do tiktok?*\n' +
        '• *!ia como faço figurinha com som?*\n' +
        '• *!achar quero jogar forca ou quiz*\n' +
        '• *!comofaz mudar o nome do bot no grupo*'
      )
    }, { quoted: msg });
    return true;
  }
  return await responderAssistenteIA(sock, from, msg, pergunta, listaTodos);
}

/**
 * DETECÇÃO AUTOMÁTICA DE PERGUNTAS NATURAIS NO CHAT (SEM PRECISAR DE '!'):
 * Ex: "qual comando uso pra baixar video do tiktok?", "que comando faz figurinha?"
 */
const naturalIaCooldown = new Map();

async function detectarPerguntaComandoNatural(sock, from, msg, texto, listaTodos) {
  if (!texto || texto.length < 9 || texto.length > 200) return false;
  const q = norm(texto);

  const parecePergunta =
    /\b(tem|existe|ha|qual|que)\s+(um\s+|algum\s+|o\s+)?comando(s)?\b/.test(q) ||
    /\b(o que|oq|pra que|para que)\s+(o\s+)?comando\s+[a-z0-9]{2,}/.test(q) ||
    /\bcomando\s+(que|pra|para|de)\s+[a-z0-9]{2,}/.test(q) ||
    /\b(o\s+bot|esse\s+bot|bot)\s+(tem|faz|consegue|posta|baixa|gera|cria)\b/.test(q) ||
    /\bcomo\s+(faco|faz|fazer|usa|usar|manda|mandar|posta|postar|cria|criar|baixa|baixar)\s+(no|na|um|uma|pra|para|o|a)?\s*(bot|insta|instagram|twitter|x|tiktok|figurinha|sticker|video|musica|pokemon|pet|prefeitura|quiz|anagrama|kwami|miraculous|perfil|plaquinha|placa|tinder|fazenda|carreira|emprego)\b/.test(q);

  if (!parecePergunta) return false;

  // Cooldown leve de 8s por grupo para não atrapalhar conversas
  const agora = Date.now();
  if (agora - (naturalIaCooldown.get(from) || 0) < 8000) return false;
  naturalIaCooldown.set(from, agora);

  return await responderAssistenteIA(sock, from, msg, texto, listaTodos);
}

module.exports = {
  handleAssistenteIA,
  detectarPerguntaComandoNatural,
  ALL_IA_COMMANDS
};
