const mir = require('../data/miraculous_db.json');
const golds = require('../data/golds_db.json');
const pets = require('../data/pets_db.json');
const kw = require('../data/kwamis_db.json');
const al = require('../data/aleatorios_db.json');
const exp = require('../data/expansao_500.json');
const expV8 = require('../data/expansao_v8.json');
const expV16 = require('../data/expansao_v16_500.json');

const DESC = new Map();

for (const a of mir.akumatizados) DESC.set(a.cmd, `Ficha longa + imagem do Akumatizado ${a.nome} (${a.civil})`);
for (const h of mir.herois) DESC.set(h.cmd, `História e poderes de ${h.nome}`);
for (const l of mir.locais) DESC.set(l.cmd, `Cenário de Paris: ${l.nome}`);
for (const f of mir.fusoes) DESC.set(f.cmd, `Fusão/forma especial ${f.nome} (${f.combo})`);
for (const s of mir.shipps) DESC.set(s.cmd, `Afinidade e história do shipp ${s.nome}`);
for (const p of mir.poderes) DESC.set(p.cmd, `Como funciona o poder ${p.nome}`);
for (const i of mir.interativos) DESC.set(i.cmd, `${i.titulo} no universo Miraculous`);

for (const e of golds.empregos) DESC.set(e.cmd, `Vira ${e.nome} (ganha ${e.salario} G ao trabalhar)`);
for (const c of golds.casas) DESC.set(c.cmd, `Compra ${c.nome} por ${c.preco} Golds`);
for (const m of golds.moveis) DESC.set(m.cmd, `Instala ${m.nome} na sua casa (${m.preco} G)`);
for (const v of golds.veiculos) DESC.set(v.cmd, `Adiciona ${v.nome} à garagem (${v.preco} G)`);
for (const em of golds.empresas) DESC.set(em.cmd, `Abre ${em.nome} (rende ${em.lucro} G por coleta)`);
for (const cp of golds.compras) DESC.set(cp.cmd, `Compra/consome ${cp.nome} (${cp.preco} G)`);
for (const vj of golds.viagens) DESC.set(vj.cmd, `Viaja para ${vj.nome} (${vj.preco} G)`);
for (const ac of golds.acoes) DESC.set(ac.cmd, ac.nome);

for (const e of pets.especies) DESC.set(e.cmd, `Adota um(a) ${e.nome} (aceita nome junto)`);
for (const c of pets.comidas) DESC.set(c.cmd, `Alimenta seu pet com ${c.nome}`);
for (const b of pets.brinquedos) DESC.set(b.cmd, `Diverte o pet fazendo ${b.nome}`);
for (const r of pets.roupas) DESC.set(r.cmd, `Veste o pet com ${r.nome}`);
for (const p of pets.passeios) DESC.set(p.cmd, `Leva o pet para ${p.nome}`);
for (const a of pets.acoes) DESC.set(a.cmd, a.nome);

for (const e of kw.especificos) DESC.set(e.cmd, e.nome);
for (const c of kw.comidas) DESC.set(c.cmd, `Dá ${c.nome} para recarregar o Kwami`);
for (const p of kw.pocoes) DESC.set(p.cmd, `Ativa a poção ${p.nome}`);
for (const a of kw.acoes) DESC.set(a.cmd, a.nome);

for (const m of al.medidores) DESC.set(m.cmd, `${m.titulo} em % com barra e comentário`);
for (const s of al.sorteios) DESC.set(s.cmd, `Sorteia ${s.titulo.toLowerCase()}`);
for (const f of al.frases) DESC.set(f.cmd, `${f.titulo} aleatória`);
for (const z of al.zoeiras) DESC.set(z.cmd, `${z.titulo} no chat`);

for (const lista of Object.values(exp)) {
  for (const [cmd, titulo] of lista) DESC.set(cmd.toLowerCase(), titulo);
}
for (const lista of Object.values(expV8)) {
  for (const [cmd, titulo] of lista) DESC.set(cmd.toLowerCase(), titulo);
}
for (const lista of Object.values(expV16)) {
  for (const [cmd, titulo] of lista) DESC.set(cmd.toLowerCase(), titulo);
}

const MANUAIS = {
  // === NOVIDADES v19 (5 CATEGORIAS + 395 COMANDOS!) ===
  menuperfil: 'Abre a categoria VIP de Personalização de Perfil (banner, nick, temas, moldura)',
  menujogospro: 'Abre Akinator Ilustrado, Jogo da Vida em Tabuleiro e O Que Você Prefere',
  menumirav19: 'Abre Resumir RPG, Disfarce Chrysalis, Prodígio Xangai, Chrysmion e Eventos On',
  menuyanghouse: 'Abre 160 comandos da Yang House (Placas, Evoluções, Táticas e Lore)',
  menuextrasv19: 'Abre 160 comandos extras (Social, Animes, Música, Medidores e Dinâmicas)',
  meuperfilcustom: 'Mostra seu card de perfil VIP personalizado',
  perfilcard: 'Gera seu card visual com banner, nick, bio, moldura e tema',
  verperfil: 'Visualiza o perfil personalizado seu ou de quem marcar',
  setnick: 'Define seu nick personalizado exibido no card de perfil',
  setbio: 'Define sua frase/bio pessoal no card de perfil',
  setbanner: 'Define uma foto respondida como banner de fundo do seu perfil',
  removerbanner: 'Remove o banner personalizado voltando ao gradiente do tema',
  setavatar: 'Define uma foto personalizada (ex: personagem) no seu card de perfil',
  removeravatar: 'Volta a usar sua foto padrão do WhatsApp no card de perfil',
  setcorperfil: 'Define a cor de destaque e barras do seu perfil (nome ou #HEX)',
  settemaperfil: 'Escolhe entre 12 temas visuais prontos para seu card',
  temasperfil: 'Lista os 12 temas visuais disponíveis para seu perfil',
  setmolduraperfil: 'Escolhe a moldura do avatar: dourada, dupla, neon ou coroa',
  moldurasperfil: 'Mostra as molduras de avatar disponíveis',
  settituloperfil: 'Define o título VIP exibido no topo do seu card',
  setbadges: 'Define emojis/insígnias exibidas no canto superior do card',
  setpronome: 'Adiciona seus pronomes ao rodapé do card de perfil',
  setsigno: 'Adiciona seu signo ao card de perfil',
  setaniversario: 'Adiciona sua data de aniversário ao card de perfil',
  setmusicaperfil: 'Adiciona sua música favorita ao card de perfil',
  setfraseperfil: 'Adiciona uma frase assinatura na legenda do perfil',
  copiarlayout: 'Copia o tema, cor e moldura do perfil de outro membro',
  resetperfil: 'Reseta todas as personalizações do seu perfil',
  ajudaperfil: 'Guia completo de como deixar seu perfil VIP incrível',
  akinator: 'Inicia o Akinator com imagem ilustrada do Gênio tentando adivinhar seu personagem',
  aksim: 'Responde SIM para o Akinator',
  aknao: 'Responde NÃO para o Akinator',
  aknaosei: 'Responde NÃO SEI para o Akinator',
  akprovsim: 'Responde PROVAVELMENTE SIM para o Akinator',
  akprovnao: 'Responde PROVAVELMENTE NÃO para o Akinator',
  akacertei: 'Confirma que o Akinator acertou o personagem',
  akerrei: 'Avisa o Akinator que ele errou para continuar tentando',
  akparar: 'Encerra a partida atual do Akinator',
  jogodavida: 'Abre o tabuleiro ilustrado do Jogo da Vida',
  vidagirar: 'Gira a roleta (1-6) e avança casas no Jogo da Vida',
  vidastatus: 'Mostra seu tabuleiro, saldo, carreira e felicidade no Jogo da Vida',
  vidacarreira: 'Sorteia uma nova carreira com salário melhor no Jogo da Vida',
  vidacasar: 'Casa no Jogo da Vida ganhando presentes e felicidade',
  vidafilho: 'Aumenta a família no Jogo da Vida (bônus na aposentadoria)',
  vidacasa: 'Compra um imóvel no Jogo da Vida (R$ 10.000)',
  vidainvestir: 'Investe na bolsa do Jogo da Vida buscando lucros extras',
  vidaranking: 'Mostra o ranking dos mais ricos no Jogo da Vida do grupo',
  vidareiniciar: 'Começa uma nova partida do zero no Jogo da Vida',
  oqvcprefere: 'Lança um dilema interativo de O Que Você Prefere com votação',
  prefere: 'Atalho rápido para O Que Você Prefere',
  preferir1: 'Vota na opção 1 do dilema atual',
  preferir2: 'Vota na opção 2 do dilema atual',
  prefererank: 'Ranking de quem mais votou em O Que Você Prefere',
  resumirrpg: 'Resume automaticamente apenas as plaquinhas de RPG enviadas no grupo (pula chat comum)',
  resumir: 'Atalho rápido para resumir as últimas plaquinhas de RPG',
  rpgplaquinhas: 'Lista o resumo das últimas plaquinhas de RPG registradas',
  statusresumo: 'Mostra quantas plaquinhas de RPG estão salvas na memória do grupo',
  limparresumir: 'Zera o histórico de plaquinhas salvas para começar uma nova cena',
  disfarce: 'Aplica um disfarce fictício inspirado na Chrysalis em um membro com card dossiê',
  tirardisfarce: 'Remove o disfarce ativo de um membro',
  verdisfarces: 'Lista todos os membros atualmente disfarçados no grupo',
  prodigio: 'Sorteia um Renling e poder especial inspirado no Prodigious de Xangai com card',
  renling: 'Atalho para sortear ou consultar um Renling de Xangai',
  renlings: 'Lista todos os 8 Renlings do Prodigious de Xangai e suas virtudes',
  shippersonagem: 'Sorteia uma dupla aleatória de personagens de Miraculous com compatibilidade',
  procuradopersonagem: 'Cria cartaz de Procurado usando a foto do personagem Miraculous do membro',
  fusaocard: 'Gera o card visual de uma fusão Miraculous (ex: !fusaocard chrysmion)',
  listafusoes: 'Lista todas as 39 fusões de Miraculous disponíveis no bot',
  fusaochrysmion: 'Gera o card oficial da fusão Chrysmion (Borboleta + Macaco)',
  chrysmion: 'Exibe a ficha e card ilustrado da fusão Chrysmion (Borboleta + Macaco)',
  kwamifome: 'Verifica o nível de fome atual do seu Kwami',
  alimentarkwami: 'Alimenta seu Kwami com a comida favorita dele recuperando 100% de energia',
  kwamipapo: 'Chama seu Kwami para uma conversa espontânea natural',
  eventos: 'Liga/desliga eventos aleatórios neste grupo (também funciona escrevendo "eventos on")',
  eventoson: 'Ativa eventos aleatórios exclusivamente neste grupo',
  eventosoff: 'Desativa eventos aleatórios neste grupo',
  eventosstatus: 'Verifica se eventos aleatórios estão ligados ou desligados neste grupo',
  testarevento: 'Dispara um evento aleatório na hora para testar',
  statusnogrupo: 'Posta um Status (Story) diretamente dentro do grupo',
  storygrupo: 'Atalho para postar um Story/Status dentro do grupo',
  wallpaper: 'Busca um wallpaper em alta resolução (ex: !wallpaper paris)',


  // Entrega da Guardiã Ladybug, Atividade & Inativos
  entregarmiraculous: 'Entrega Miraculous com a saudação oficial da Ladybug (!entregarmiraculous @pessoa cobra)',
  aceitarmiraculous: 'Aceita o juramento da Ladybug e vincula o Miraculous + personagem oficial',
  devolvermiraculous: 'Devolve seu Miraculous à Caixa com placa Simih da entrega',
  juramentoladybug: 'Mostra o juramento oficial da Guardiã Ladybug',
  caixaoficial: 'Mostra quais Miraculous estão livres ou ocupados neste grupo',
  inativos: 'Mostra os membros mais inativos do grupo (+1 dia sem falar) e a última mensagem de cada um',
  ultimamsg: 'Mostra quando foi e qual foi a última mensagem de alguém (!ultimamsg @pessoa)',
  ativos: 'Ranking Top 10 mais ativos APENAS deste grupo (com @menção)',
  estatisticasgrupo: 'Estatísticas de atividade e mensagens deste grupo',


  // Eventos RPG de Akumatizado
  eventoaku: '[ADM] Liga/desliga eventos automáticos de Akumatizados canônicos no grupo',
  enviarakuma: '[Chrysalis] Envia um Ultrakuma atrás de alguém triste (!enviarakuma ou !enviarakuma @pessoa)',
  soltarakuma: '[Chrysalis] Atalho para enviar Ultrakuma atrás de alguém triste',
  invocarakuma: '[Chrysalis] Envia Ultrakuma para um vilão específico (!invocarakuma tormenta)',
  statusakuma: 'Mostra o status e a barra de vida do Akumatizado ativo no grupo',
  encerrarakuma: '[ADM] Encerra o evento de Akumatizado ativo',
  ajudaakuma: 'Ensina como ADMs registram Miraculous e como jogar os eventos de Akumatizados',

  // Novos Download
  ytinfo: 'Mostra informações completas + capa HD de um vídeo do YouTube',
  capamusica: 'Baixa a capa (thumbnail HD) da música/vídeo buscado',
  baixarimagem: 'Busca e envia imagem HD da internet (!baixarimagem paris noite)',
  extratorlink: 'Extrai todos os links de um texto ou mensagem respondida',
  audionota: 'Baixa uma música e envia como nota de voz gravada',
  videocurto: 'Baixa um vídeo já cortado nos primeiros 25 segundos',

  // Miraculous · Poderes Interativos
  usartalisma: 'Ativa o Talismã (Lucky Charm) em placa Simih sorteando um objeto',
  usarcataclismo: 'Ativa o Cataclismo em placa Simih contra alguém marcado',
  usarsegundachance: 'Ativa a Segunda Chance (Viperion) em placa Simih',
  usarilusaoraposa: 'Cria uma ilusão da Raposa no chat (!usarilusaoraposa texto)',
  usarescudocarapace: 'Ergue o Casco da Tartaruga protegendo alguém marcado',
  usarferroada: 'Usa a Ferroada da Abelha paralisando alguém marcado',
  usarportal: 'Abre um portal do Cavalo para qualquer destino',
  usartoca: 'Abre a Toca do Coelho observando as linhas do tempo',
  usarcolisao: 'Dispara o soco Colisão do Tigre em alguém marcado',
  usaralvoroco: 'Lança o Alvoroço do Macaco bagunçando poderes',
  usarpresente: 'Revela o maior desejo de felicidade de alguém (Porco)',
  usarresistencia: 'Ativa a aura de imunidade do Boi',
  usargenese: 'Materializa qualquer objeto imaginado (Cabra)',
  usarsublimacao: 'Escolhe um poder sob demanda (Galo)',
  usarpegar: 'Traz um objeto direto para suas mãos (Cachorro)',
  usarmultidao: 'Divide-se em 12 mini-heróis (Rato)',
  usardragao: 'Assume forma elemental do Dragão (Água/Vento/Relâmpago)',
  combinarmiraculous: 'Unifica 2 Miraculous em uma fusão épica (!combinarmiraculous cobra gato)',
  patrulhargrupo: 'Faz uma patrulha noturna pelos telhados de Paris',
  detectaremocao: 'Escaneia o nível emocional de alguém marcado contra Akumas',

  // Comandos Recentes & Sociais
  quote: 'Transforma mensagem respondida em figurinha de citação com foto de perfil!',
  fraseimg: 'Gera imagem de citação com a foto de perfil da mensagem respondida',
  tts: 'Converte qualquer texto em áudio falado PT-BR (!tts Olá grupo!)',
  falarvoz: 'Atalho: o bot fala o texto em áudio PT-BR',
  confissao: 'Posta uma confissão anônima estilizada no mural do grupo',
  match: 'Sorteia um Match entre 2 membros do grupo com % e menção!',
  tinder: 'Atalho: faz um Match aleatório no grupo',
  verunica: 'Extrai e reenvia foto/vídeo respondido (inclui visualização única)',
  revelarfoto: 'Atalho: revela foto/vídeo respondido',
  statusmencionar: 'Posta Status no grupo e avisa marcando os membros!',
  testarbemvindo: 'Mostra uma prévia do novo Card Gráfico de Boas-Vindas com sua foto',
  tempojunto: 'Mostra há quanto tempo você está casado(a) no bot',
  roletarussa2: 'Roleta russa de confete (1 em 6 paga prenda!)',
  climarpg: 'Sorteia um clima cinematográfico para cena de RPG',
  perfilinsta: 'Gera um mini perfil fake estilizado de Instagram',
  desafiorpg: 'Sorteia um desafio criativo de escrita para a próxima cena de RPG',
  frasedia: 'Envia uma frase inspiradora curta do dia',
  sortearcasal: 'Sorteia um casal aleatório entre os membros do grupo',


  // Status no Grupo, Vídeo -> GIF, Sticker 30s/45s & Editores de Vídeo
  postarstatus: 'Posta Status/Story no grupo (texto ou responda foto/vídeo/áudio)',
  swgrupo: 'Atalho: posta Status/Story direto dentro do grupo',
  statustexto: 'Posta Status de texto colorido no grupo (!statustexto Mensagem)',
  statusfoto: 'Responda uma foto para postar no Status do grupo',
  statusvideo: 'Responda um vídeo para postar no Status do grupo',
  statusaudio: 'Responda um áudio para postar no Status do grupo',
  statuscor: 'Muda a cor de fundo do Status no grupo (!statuscor roxo ou #HEX)',
  statusfonte: 'Muda a fonte do Status de texto (!statusfonte cursiva)',
  statusinfo: 'Mostra guia e configuração atual do Status no grupo',
  togif: 'Transforma vídeo respondido em GIF animado no WhatsApp (!togif 15)',
  videogif: 'Converte vídeo em GIF em loop no WhatsApp',
  paragif: 'Converte vídeo em GIF animado',
  togifdoc: 'Gera arquivo .gif real do vídeo para baixar na galeria',
  sticker30: 'Figurinha animada longa até 30s (!sticker30 ou !sticker30 som)',
  s30: 'Atalho: figurinha animada até 30s (!s30 som para ir com áudio)',
  sticker45: 'Figurinha animada ultra longa até 45s (compressão adaptativa)',
  s45: 'Atalho: figurinha animada até 45s',
  cortarvideo: 'Corta trecho de vídeo (!cortarvideo inicio seg_duracao)',
  velocidadevideo: 'Acelera ou desacelera vídeo (!velocidadevideo 1.5)',
  videoreverso: 'Inverte o vídeo de trás para frente',
  semsom: 'Remove o áudio de um vídeo respondido',
  boomerang: 'Cria efeito Boomerang (vai e volta) em loop de um vídeo',

  // Simuladores & Mini-Apps
  cotacao: 'Cotação ao vivo do Dólar, Euro, Libra e Bitcoin',
  cep: 'Consulta rua, bairro e cidade pelo CEP (!cep 20040020)',
  ddd: 'Descobre estado e cidades de um DDD do Brasil (!ddd 21)',
  feriados: 'Lista todos os feriados nacionais do ano (!feriados 2026)',
  gerarqr: 'Gera imagem de QR Code de qualquer link/texto (!gerarqr texto)',
  times: 'Divide uma lista de nomes em 2 times equilibrados (!times A, B, C, D)',
  sortearordem: 'Sorteia ordem aleatória de nomes (!sortearordem A, B, C)',
  roletacustom: 'Roleta personalizada (!roletacustom Op1 | Op2 | Op3)',
  calcporcentagem: 'Calcula X% de um valor (!calcporcentagem 15 200)',
  calcdesconto: 'Calcula preço com desconto (!calcdesconto 150 20)',
  dividirconta: 'Divide um valor entre pessoas (!dividirconta 120 4)',
  conversortempo: 'Converte minutos em horas e segundos (!conversortempo 150)',
  idade: 'Calcula idade exata (!idade 02/11/2013)',
  proximoniver: 'Quantos dias faltam pro próximo aniversário (!proximoniver 02/11)',
  signochines: 'Descobre seu animal do Horóscopo Chinês (!signochines 2013)',
  sortearfilme: 'Sorteia uma recomendação de filme ótimo',
  sortearserie: 'Sorteia uma série ou animação para maratonar',
  sortearjogo: 'Sorteia um jogo legal para jogar hoje',
  gerarnickpro: 'Gera 3 variações estilizadas do seu nick',
  gerarideiaprojeto: 'Sorteia uma ideia criativa de projeto/jogo',
  gerarrotina: 'Monta uma mini rotina produtiva rápida',
  decisao: 'Ajuda a decidir entre opções (!decisao A | B)',
  moedaviciada: 'Moeda motivacional que quase sempre diz SIM',
  dadopersonalizado: 'Rola qualquer dado personalizado (!dadopersonalizado 3d20)',
  simulardado: 'Simula rolagem múltipla de dados (!simulardado 4d6)',


  // Assistente IA de Comandos & Poderes Especiais + GIFs de Transformação
  ia: 'Assistente IA que encontra qualquer comando pra você (!ia baixar tiktok)',
  achar: 'Encontra comandos pelo que você quer fazer (!achar figurinha com som)',
  comofaz: 'Explica qual comando usar para qualquer função do bot',
  buscarcomando: 'Pesquisa inteligente entre todos os comandos do bot',
  perguntarbot: 'Pergunta para a IA qual comando usar',
  placapoder: 'Placa Simih enfeitada para personagens fora da caixa chinesa (!placapoder feiwu)',
  listapoderes: 'Lista todos os personagens com poderes fora da caixa chinesa (Fei Wu, Eagle...)',

  // === VIPERBOT v20.0 SUPREMO ===
  menuv20: 'Novidades v20: Kwagatama 100%, Magicarrons, Amokizar, Renunciar, Akuma S6+ & OC',
  menutemplates: 'Templates realistas de prints (X/Twitter, Instagram Post, Story, DM & TVi Paris)',
  menuia50: 'Central com +55 comandos de Inteligência Artificial + IA de Imagens',
  menurpg100: 'Mega expansão com +110 comandos de RPG de Paris, sociais e extras',
  magicarrons: 'Lista os Magicarrons disponíveis para evoluir poderes do Kwami',
  darmagicarron: 'Entrega um Magicarron ao Kwami para evoluir poderes (+8% vínculo)',
  evoluirpoder: 'Evolui os poderes do Miraculous usando um Magicarron',
  meusmagicarrons: 'Mostra os poderes evoluídos que você já desbloqueou',
  kwagatama: 'Ritual do Kwagatama (disponível ao atingir 100% de vínculo com o Kwami!)',
  falarportadores: 'Usa o Kwagatama para conversar por IA com antigos portadores do Miraculous',
  amokizar: 'Cria um Sentimonstro com objeto | emoção (!amokizar Medalhão | coragem)',
  sentimonstro: 'Invoca um Sentimonstro personalizado com IA',
  destruiramok: 'Purifica e encerra o Sentimonstro ativo na cena',
  renunciar: 'Renuncia e transfere seu Miraculous oficialmente para @membro',
  renunciarmiraculous: 'Renuncia e entrega sua missão de portador a @membro',
  talisma: 'Invoca um objeto criativo do Talismã Mágico com IA para a cena',
  talismamagico: 'Poder da Criação: invoca um item surpresa para vencer a cena',
  miraculousladybug: 'Lança a onda mágica de joaninhas restaurando toda Paris na cena',
  addevento: '[ADM] Publica evento oficial, marca TODOS, fixa a msg e marca ponto do !resumir',
  fixarevento: '[ADM] Publica e fixa evento oficial marcando todos do grupo',
  verevento: 'Mostra o evento/cenário ativo atual do grupo',
  marcarevento: 'Marca o início de um novo cenário para o !resumir IA',
  resumiria: 'Resume todas as plaquinhas do evento com IA e diz onde todos estão agora',
  rankinginativos: 'Analisa e ranqueia quem está há mais tempo offline no grupo',
  maisoffline: 'Mostra os membros que estão há mais tempo sem mandar mensagem',
  akumas6: 'Sorteia um vilão Akumatizado exclusivo da 6ª Temporada+ (Chrysalis)',
  listaakumas6: 'Lista todos os vilões da 6ª Temporada+ disponíveis',
  akumaoc: 'Cria um Akumatizado OC inédito com IA + imagem (!akumaoc-chuva ou !akumaoc tema)',
  imaginar: 'IA Geradora de Imagens gratuita a partir da sua descrição',
  gerarimg: 'Gera uma imagem inédita por IA direto no WhatsApp',
  desenhar: 'Cria uma ilustração por IA com base no que você descrever',
  tweet: 'Cria print realista de Tweet/X (!tweet Nome | @arroba | texto | local)',
  printx: 'Gera imagem igual print do app X/Twitter (pode responder foto!)',
  instapost: 'Cria print realista de post do Instagram (!instapost user | local | legenda)',
  postig: 'Gera post realista de Instagram a partir da sua foto e legenda',
  instastory: 'Cria print realista de Story vertical 9:16 (!instastory user | local | texto)',
  story: 'Gera template de Story do Instagram com localização e texto',
  printdm: 'Cria print realista de conversa DM dark mode (!printdm Nome | @user | msg1 | msg2)',
  printperfilig: 'Cria print realista de perfil do Instagram (!printperfilig user | nome | bio)',
  plantaoparis: 'Cria print de Plantão Urgente da TVi Paris (!plantaoparis manchete | sub)',
  autopost: 'Ativa/desativa IA que posta tweets, notícias e fofocas de Paris automaticamente',
  noticiasparis: 'Gera uma notícia urgente de Paris por IA em formato Plantão TVi',
  tweetia: 'Gera um tweet automático de Paris/fã-clube por IA em print realista',
  postia: 'Cria uma postagem automática de rede social em Paris usando IA',
  fofocaparis: 'Gera uma fofoca misteriosa de Paris por IA em print de tweet',
  ladyblogia: 'Gera uma postagem nova do Ladyblog da Alya por IA',
  vinculo: 'Mostra sua barra de vínculo, comida, poderes evoluídos e status do Kwagatama',
  carinhokwami: 'Faz carinho no seu Kwami aumentando o vínculo (+6%)',
  brincarkwami: 'Brinca com seu Kwami aumentando o vínculo (+5%)',
  treinarkwami: 'Treina sintonia com seu Kwami aumentando o vínculo (+7%)',
  musicaokwami: 'Toca música para seu Kwami fortalecendo o vínculo (+6%)',
  passearkwami: 'Passeia por Paris com seu Kwami (+5% vínculo)',
  comidakwami: 'Dá a comida favorita ao seu Kwami (+7% vínculo e recarrega energia)',
  setstatusperfil: 'Define um status personalizado exibido no seu card !perfil',

  setfotokwami: 'Responda GIF/vídeo/foto para pôr no perfil e falas do Kwami (!setfotokwami sass)',
  setia: 'Conecta chave grátis do Gemini/Groq na IA do bot (envie no privado!)',
  statusia: 'Mostra qual motor de IA está ativo nos Kwamis e no !ia',
  setgiftransformacao: 'Responda um GIF/vídeo para definir a transformação de um Kwami (!setgiftransformacao tikki)',


  // Comandos Unificados (sem repetição nos menus!)
  medidor: 'Medidores divertidos em % (!medidor fome, preguica, fofura...)',
  qual: 'Sorteios "Qual você é?" (!qual animal, poder, filme, comida...)',
  status: 'Frases prontas de status (!status frio, musica, foco, paris...)',
  receita: 'Receitas rápidas e fáceis (!receita brigadeiro, panqueca...)',
  dev: 'Dicas de programação e tecnologia (!dev js, luau, api, 3d...)',
  curio: 'Curiosidades incríveis (!curio espaco, gatos, paris, oceano...)',
  treino: 'Dicas e séries de treino em casa (!treino alongar, parede, flexao...)',
  misterio: 'Mistérios do mundo de 1 a 36 (!misterio 1, !misterio 7...)',
  emprego: 'Escolhe profissão nos Golds (!emprego programador, musico...)',
  casa: 'Compra imóvel/casa nos Golds (!casa kitnet, mansao, barco...)',
  movel: 'Compra móveis para sua casa (!movel pcgamer, piscina, estudio...)',
  carro: 'Compra veículo pra garagem (!carro moto, porsche, jatinho...)',
  empresa: 'Abre empresa própria (!empresa padaria, gamedev, hotel...)',
  comprar: 'Shopping e restaurantes (!comprar pizza, guitarra, celular...)',
  viajar: 'Viaja pelo mundo (!viajar paris, toquio, suica, maldivas...)',
  adotar: 'Adota um pet entre 30 espécies (!adotar gato, raposa, panda...)',
  petcomer: 'Alimenta seu pet (!petcomer racao, biscoito, salmao...)',
  petbrincar: 'Brinca com o pet (!petbrincar bola, laser, frisbee...)',
  petvestir: 'Veste roupinha no pet (!petvestir gorro, coroa, oculos...)',
  petpassear: 'Leva o pet para passear (!petpassear paris, parque, neve...)',
  akuma: 'Ficha longa + foto de Akumatizado (!akuma catblanc, tormenta...)',
  heroi: 'Perfil de herói Miraculous (!heroi viperion, ladybug, catnoir...)',
  localparis: 'Explora locais de Paris (!localparis torreeiffel, barcoliberty...)',
  fusao: 'Fusões e formas Miraculous (!fusao dragonbug, snakenoir...)',
  kwamicomer: 'Alimenta seu Kwami (!kwamicomer macaron, camembert...)',
  kwamipocao: 'Ativa poção elemental no Kwami (!kwamipocao gelo, espaco...)',
  efeitoaudio: 'Aplica 31 efeitos em áudio/vídeo (!efeitoaudio slowed, esquilo...)',
  efeitoimg: 'Aplica 25 filtros em foto/perfil (!efeitoimg glitch, neon, pb...)',
  papel: 'Mostra poder de papel de Cidade Dorme (!papel assassino, bruxa...)',
  prova: 'Questão de prova (!prova mat, hist, geo, ciencias, port, ingles)',
  tocar: 'Toca instrumento e ganha fãs (!tocar guitarra, bateria, piano...)',
  classe: 'Escolhe classe na Arena (!classe bardo, mago, espadachim...)',
  magia: 'Lança magia na Arena (!magia tempo, gelo, fogo, raio...)',
  arma: 'Equipa arma na Arena (!arma lira, espada, cajado, arco...)',

  // Golds extras
  roubar: 'Tenta roubar Golds da carteira de alguém (!roubar @pessoa)',
  bolsa: 'Cotações ao vivo da Bolsa de Valores dos Golds',
  missoesgolds: 'Vê as missões diárias de Golds',
  resgatarmissao: 'Resgata +950 Golds das missões diárias',
  abrirgoldsbox: 'Abre Caixa Misteriosa (500 G) com prêmios raros!',

  // Identidade Miraculous & Conversa Kwami Simih
  escolhermiraculous: 'Escolhe seu Miraculous e vincula o Kwami (!escolhermiraculous cobra)',
  escolherpersonagem: 'Escolhe personagem de Miraculous para interpretar (!escolherpersonagem luka)',
  meumiraculous: 'Mostra seu Miraculous, personagem e Kwami vinculados',
  meupersonagem: 'Exibe seu personagem atual de Miraculous',
  listapersonagens: 'Lista todos os 21 personagens e Miraculous disponíveis',
  portadores: 'Mostra todos os portadores registrados no grupo (com menção)',
  registrarmiraculous: '[ADM] Registra o Miraculous de outra pessoa (!registrarmiraculous @p cobra)',
  removermiraculous: '[ADM] Remove o Miraculous registrado de alguém',
  conversarkwami: 'Conversa com o SEU Kwami em placa Simih (!conversarkwami oi)',
  falarkwami: 'Chama o seu Kwami para falar com você em placa Simih',
  kwamidialogo: 'Sorteia 1 de 60 diálogos Simih únicos sem repetir do seu Kwami',
  interpretar: 'Cria placa Simih do seu personagem (!interpretar Ação | Fala | Pós | Pens)',
  minhaplaca: 'Monta placa Simih personalizada do seu personagem',

  // Personalização do Bot no Grupo (Só ADMs)
  setnomebot: '[ADM] Muda o nome do bot exibido neste grupo',
  setsubtitulo: '[ADM] Muda o subtítulo do menu neste grupo',
  setdono: '[ADM] Muda o nome do dono/responsável exibido no menu',
  setprefixo: '[ADM] Muda o prefixo dos comandos neste grupo (ex: ! . /)',
  setfotomenugrupo: '[ADM] Responda foto/GIF para mudar a capa do !menu neste grupo',
  setaudiomenugrupo: '[ADM] Responda áudio/vídeo para mudar o áudio do !menu neste grupo',
  setmoldura: '[ADM] Troca o visual das bordas (viper, natal, coquette, dark, paris)',
  setemoji: '[ADM] Define emoji de reação fixo ou "auto" por categoria',
  setbemvindo: '[ADM] Personaliza texto de boas-vindas ({user} e {grupo})',
  setdespedida: '[ADM] Personaliza texto de despedida ({user} e {grupo})',
  verpersonalizacao: 'Mostra como o bot está personalizado neste grupo',
  resetpersonalizacao: '[ADM] Restaura o visual padrão do bot neste grupo',

  // Automáticos do Grupo (Só ADMs)
  autostatus: 'Mostra quais recursos automáticos estão ON/OFF no grupo',
  autoligartodos: '[ADM] Liga os principais automáticos do grupo de uma vez',
  autodesligartodos: '[ADM] Desliga todos os automáticos do grupo',
  autoboasvindas: '[ADM] Liga/desliga boas-vindas automáticas ao entrar',
  autodespedida: '[ADM] Liga/desliga aviso automático quando alguém sai',
  autofigurinha: '[ADM] Liga/desliga conversão automática de fotos em figurinha',
  autoreacao: '[ADM] Liga/desliga reações automáticas em mídias/palavras',
  autolevel: '[ADM] Liga/desliga level e XP automáticos por mensagem',
  autoantilink: '[ADM] Liga/desliga remoção automática de links de grupos',
  autoantiflood: '[ADM] Liga/desliga aviso automático contra spam/flood',
  autoresposta: '[ADM] Liga/desliga respostas automáticas a bom dia/boa noite',
  autoakuma: '[ADM] Liga/desliga alertas automáticos de Akumatizados no grupo',
  autogolds: '[ADM] Liga/desliga chuva automática de Golds por conversa ativa',
  autokwami: '[ADM] Liga/desliga falas espontâneas do Kwami em placa Simih',

  ajuda: 'Guia simples para entender o bot, comandos, botões e placas Simih',
  menu: 'Abre o menu principal interativo com lista de categorias e áudio',
  menutodos: 'Lista todas as categorias disponíveis com quantidade de comandos',
  falarluka: 'Envia placa de fala Simih completa do Luka Couffaine',
  simihkwami: 'Sorteia um Kwami falando no grupo com sua própria placa Simih',

  // Entretenimento (PPP, Medidores, Verdade/Desafio, Horóscopo, Tarot, Memes, Adivinhação)
  ppp: 'Pego, Penso ou Passo com 105 personagens sem repetir e botões',
  pppmembro: 'Sorteia um membro do grupo para jogar PPP',
  ppppego: 'Registra voto PEGO na rodada atual de PPP',
  ppppenso: 'Registra voto PENSO na rodada atual de PPP',
  ppppasso: 'Registra voto PASSO na rodada atual de PPP',
  ppprank: 'Mostra o placar de votos PPP da galera',
  gado: 'Retorna % de gado com barra e frase engraçada',
  sorte: 'Retorna % de sorte do dia com frase divertida',
  ship: 'Calcula compatibilidade entre 2 pessoas (!ship @1 @2)',
  qi: 'Calcula valor de QI aleatório com piada',
  verdade: 'Sorteia 1 de 105 verdades sem repetir até acabar',
  desafio: 'Sorteia 1 de 105 desafios sem repetir até acabar',
  voud: 'Sorteia entre Verdade ou Desafio automaticamente',
  verdadeoudesafio: 'Abre Verdade ou Desafio com botões rápidos',
  horoscopo: 'Previsão do dia do signo (!horoscopo leao)',
  signos: 'Mostra os 12 signos para usar com !horoscopo',
  tarot: 'Tira 1 de 105 cartas/leituras de Tarot sem repetir',
  cartadodia: 'Tira sua carta de Tarot diária bem-humorada',
  procurado: 'Aplica cartaz Procurado na foto ou perfil marcado',
  wanted: 'Montagem cartaz Wanted na foto ou @marcado',
  wasted: 'Aplica efeito Wasted do GTA na foto ou @marcado',
  preso: 'Coloca grades de prisão na foto ou @marcado',
  jail: 'Montagem de prisão na foto ou perfil marcado',
  triggered: 'Aplica filtro vermelho TRIGGERED na foto',
  lenda: 'Coloca moldura dourada Lenda na foto ou @marcado',
  mito: 'Moldura Mito/Lenda na foto ou perfil marcado',
  gadofoto: 'Montagem Gado Certificado na foto ou @marcado',
  lixo: 'Montagem zoeira Reciclável na foto ou @marcado',
  meme: 'Escreve meme na foto (!meme Texto cima | Texto baixo)',
  forca: 'Inicia Forca com 105 palavras sem repetir',
  letra: 'Chuta uma letra na Forca (!letra a)',
  chutarforca: 'Chuta a palavra completa da Forca',
  termo: 'Inicia Termo (5 letras, 105 palavras sem repetir)',
  tentar: 'Envia palavra de 5 letras no Termo (!tentar livro)',
  quemsoueu: 'Adivinhe o personagem (105 pistas; responde no chat)',
  adivinhaemoji: 'Adivinhe filme/música/game por emojis (105)',
  emojifilme: 'Adivinhe o filme pelos emojis (responde no chat)',
  emojimusica: 'Adivinhe a música pelos emojis (responde no chat)',
  quiz: 'Quiz & Trivia com 105 perguntas (responde no chat)',
  trivia: 'Pergunta de Trivia sem repetir (responde no chat)',
  revelar: 'Revela na hora a resposta do jogo ativo',
  rankadivinha: 'Ranking de quem mais acertou jogos e quizzes',

  // Efeitos, Figurinha com Som / 20s & Áudio do Menu
  stickersom: 'Figurinha ANIMADA COM SOM real do WhatsApp (até 30s, WebP + Opus)',
  ssom: 'Atalho: figurinha quadrada 512x512 com som integrado',
  figs: 'Atalho: figurinha animada (até 30s) com som',
  sticker20: 'Faz figurinha animada de até 20 segundos',
  s20: 'Atalho: figurinha animada de até 20 segundos',
  addaudio: 'Salva áudio respondido na pasta do !menu',
  listaaudios: 'Lista os áudios que saem depois do !menu',
  audiomenuon: 'Liga envio de áudio aleatório após o !menu',
  audiomenuoff: 'Desliga envio de áudio aleatório após o !menu',
  testaraudiomenu: 'Testa agora o envio de áudio aleatório do menu',
  bass: 'Reforça graves pesados no áudio/vídeo respondido',
  grave: 'Aumenta os graves do áudio respondido',
  estourado: 'Distorce/estoura o áudio de zoeira',
  earrape: 'Estoura bem forte o áudio respondido',
  esquilo: 'Deixa a voz fininha e aguda estilo esquilo',
  fino: 'Deixa o tom da voz mais fino',
  chipmunk: 'Voz super aguda estilo desenho',
  grosso: 'Deixa a voz mais grossa e grave',
  demonio: 'Voz grave sombria com eco',
  gravevoz: 'Abaixa o tom da voz no áudio',
  vozrobo: 'Aplica efeito de voz robótica',
  reverb: 'Adiciona reverberação espacial ao áudio',
  eco: 'Adiciona efeito de eco no áudio',
  caverna: 'Eco profundo como dentro de uma caverna',
  slowed: 'Deixa mais lento e grave com reverb (estilo slowed)',
  lento: 'Reduz a velocidade do áudio',
  nightcore: 'Acelera e deixa a voz mais aguda (nightcore)',
  rapido: 'Acelera a velocidade do áudio',
  acelerar: 'Acelera bastante o áudio (1.65x)',
  reverso: 'Inverte o áudio de trás para frente',
  audio8d: 'Efeito 8D girando entre os lados do fone',
  telefone: 'Simula voz de ligação telefônica',
  radio: 'Simula áudio de rádio antigo',
  subaquatico: 'Deixa o som abafado como debaixo da água',
  alienvoz: 'Voz trêmula estilo alienígena',
  chorusaudio: 'Multiplica a voz em efeito de coral',
  flanger: 'Efeito metálico/ondulado flanger no áudio',
  sussurro: 'Deixa a voz suave estilo sussurro',
  volumealto: 'Aumenta bem o volume do áudio',
  volumebaixo: 'Diminui o volume do áudio',
  tovoice: 'Converte áudio ou vídeo em nota de voz',
  pb: 'Aplica filtro preto e branco na foto ou @marcado',
  sepia: 'Aplica tom retrô sépia na foto',
  negativo: 'Inverte as cores da imagem',
  blur: 'Desfoca a foto ou perfil marcado',
  pixel: 'Transforma a imagem em pixel art',
  espelhar: 'Espelha a foto horizontalmente',
  pontacabeca: 'Vira a foto de ponta-cabeça',
  girar90: 'Gira a imagem 90 graus',
  girar180: 'Gira a imagem 180 graus',
  brilho: 'Aumenta o brilho da imagem',
  escuro: 'Escurece a imagem com contraste',
  saturado: 'Deixa as cores bem fortes e vibrantes',
  deepfry: 'Aplica filtro meme estourado (deep fry)',
  glitch: 'Efeito glitch / deslocamento de cores na foto',
  neon: 'Contornos brilhantes estilo neon',
  desenho: 'Transforma foto em traço de desenho',
  vintage: 'Filtro vintage com borda escura suave',
  vinheta: 'Escurece as bordas da foto',
  frio: 'Aplica tom azulado de frio/inverno',
  quente: 'Aplica tom quente dourado',
  roxo: 'Aplica tom roxo na imagem',
  rosa: 'Aplica tom rosa suave na imagem',
  nitidez: 'Aumenta a nitidez e definição da foto',
  quadrado: 'Estica a imagem em quadrado 720x720',
  sombrio: 'Filtro sombrio com contraste alto',

  // Downloads & Figurinhas
  youtube: 'Baixa e envia o vídeo do link (!youtube link)',
  ytbusca: 'Busca no YouTube e envia o vídeo (!ytbusca nome)',
  ytlista: 'Lista 5 vídeos do YouTube com links e duração',
  play: 'Busca e baixa música em áudio (!play nome)',
  playmp3: 'Baixa música em áudio pelo nome ou link',
  playmp4: 'Baixa vídeo em MP4 pelo nome ou link',
  ytmp3: 'Baixa só o áudio de um link do YouTube',
  ytmp4: 'Baixa vídeo MP4 de um link do YouTube',
  ytshorts: 'Baixa vídeo de YouTube Shorts',
  ytcapa: 'Baixa a imagem de capa (thumbnail) do vídeo',
  tiktok: 'Baixa vídeo do TikTok sem marca d\'água',
  tiktokmp3: 'Baixa o áudio de um vídeo do TikTok',
  reels: 'Baixa vídeo do Instagram Reels',
  insta: 'Baixa foto/vídeo do Instagram',
  sticker: 'Figurinha 512x512 cheia (foto ou vídeo até 30s)',
  s: 'Atalho rápido para fazer figurinha 512x512',
  fig: 'Atalho para criar figurinha',
  figurinha: 'Cria figurinha esticada 512x512',
  stickergif: 'Cria figurinha animada (até 30s) de vídeo/GIF',
  sgif: 'Atalho para figurinha animada até 30s',
  toimg: 'Transforma figurinha em imagem PNG',
  tomp3: 'Extrai o áudio MP3 de um vídeo',
  tomp4: 'Converte GIF ou mídia em vídeo MP4',
  baixarstatus: 'Reenvia a mídia da mensagem respondida',
  letramusica: 'Busca a letra completa da música',
  cifra: 'Busca letra + link para ver a cifra',
  gif: 'Busca e envia GIF animado (!gif tema)',

  // Controle de Grupo & Admin
  botoff: 'Desativa o bot neste grupo (apenas admins)',
  desativarbot: 'Desativa o bot neste grupo (apenas admins)',
  boton: 'Reativa o bot neste grupo (apenas admins)',
  ativarbot: 'Reativa o bot neste grupo (apenas admins)',
  leveloff: 'Desativa XP/level automático por mensagem aqui',
  desativarlevel: 'Desativa level automático neste grupo',
  levelon: 'Reativa XP/level automático por mensagem aqui',
  ativarlevel: 'Reativa level automático neste grupo',
  hidetag: 'Envia aviso marcando todos sem poluir o texto',
  enquete: 'Cria enquete no grupo (!enquete Perg | A | B)',
  fechargrupo: 'Fecha o grupo para só admins falarem',
  abrirgrupo: 'Abre o grupo para todos mandarem mensagem',
  promover: 'Promove membro marcado a administrador',
  rebaixar: 'Rebaixa administrador marcado a membro comum',
  banir: 'Remove membro marcado do grupo',
  linkgrupo: 'Mostra o link de convite do grupo',
  antilinkon: 'Apaga links de grupos enviados automaticamente',
  antilinkoff: 'Desativa a remoção automática de links',
  sortearmembro: 'Sorteia 1 participante do grupo',

  // Level, Perfil, Wiki & Utilidades
  perfil: 'Gera card com sua foto, nome, level, XP e rank',
  level: 'Mostra seu nível atual, XP e barra de progresso',
  rankativo: 'Gera imagem do Top 10 mais ativos por mensagens',
  wiki: 'Pesquisa resumo e imagem na Wikipédia/Miraculous Wiki',
  clima: 'Mostra clima e temperatura atual (!clima cidade)',
  traduzir: 'Traduz texto entre idiomas (!traduzir en Olá)',
  calculadora: 'Calcula expressões matemáticas',
  statusbot: 'Mostra status do bot, API, yt-dlp e ffmpeg',
  ping: 'Testa se o bot está online e respondendo',

  // Jogos gráficos
  anagrama: 'Inicia Anagrama com palavra embaralhada em card',
  responder: 'Responde o Anagrama ativo (!responder palavra)',
  dicaanagrama: 'Dá dica extra do Anagrama atual',
  dino: 'Inicia o Jogo do Dinossauro em card gráfico',
  pular: 'Pula obstáculo na rodada do Dinossauro',
  correr: 'Avança na pista do Dinossauro',
  abaixar: 'Desvia abaixado no Dinossauro',
  dinogif: 'Envia animação GIF do Dinossauro',
  ppt: 'Joga Pedra, Papel ou Tesoura contra o bot',

  // RPG Auxiliar
  rpgon: 'Ativa modo RPG Em Cena no grupo (sem moedas)',
  rpgoff: 'Muda para modo RPG Fora de Cena',
  rpgcena: 'Mostra cenário, clima, hora e ordem de turnos',
  rpgturno: 'Entra na fila de turnos da cena',
  rpgproximo: 'Passa a vez para o próximo na fila',
  rpgakuma: 'Invoca Akumatizado com imagem e história longa',
  rpgtwist: 'Sorteia uma reviravolta para apimentar a cena',
  rpgtimer5min: 'Inicia/consulta o timer real de 5 minutos',
  criarficha: 'Cria ficha (!criarficha Nome | Herói | Kwami)',
  minhaficha: 'Mostra sua ficha de RPG salva',
  d20: 'Rola dado de 20 lados (1 a 20)',
  d6: 'Rola dado de 6 lados (1 a 6)',

  // Enigmas & Cifras
  enigma: 'Lança um enigma de raciocínio para decifrar',
  responderenigma: 'Responde o enigma ativo (!responderenigma ...)',
  cesar: 'Cifra texto na Cerca de César (!cesar 7 texto)',
  decesar: 'Decifra texto de César (!decesar 7 texto)',
  forcabrutacesar: 'Testa todos os deslocamentos de 1 a 25 de César',
  runas: 'Transforma texto em símbolos rúnicos',
  derunas: 'Converte símbolos rúnicos de volta em letras',
  morse: 'Converte texto em pontos e traços (Morse)',
  demorse: 'Traduz código Morse para texto normal',
  base64: 'Codifica texto em Base64',
  debase64: 'Decodifica texto em Base64',
  caso: 'Abre um caso de investigação com pistas',
  pista: 'Revela a próxima pista do caso aberto',
  cofre: 'Inicia jogo de descobrir senha de 3 dígitos',

  // Cidade Dorme
  cdcriar: 'Cria partida de Cidade Dorme no grupo',
  cdentrar: 'Entra na partida aberta de Cidade Dorme',
  cdiniciar: 'Sorteia papéis e envia no privado de cada um',
  cdnoite: 'Avança para a fase da Noite',
  cddia: 'Avança para a fase do Dia',
  cdtribunal: 'Abre a votação do tribunal no grupo',
  cdvotar: 'Registra seu voto no suspeito (!cdvotar nome)',
  cdresultado: 'Conta e exibe o resultado da votação',

  // Natal & Inverno
  contagemnatal: 'Mostra dias e horas que faltam para o Natal',
  arvoregrupo: 'Mostra a árvore de Natal montada pelo grupo',
  enfeitararvore: 'Adiciona +1 enfeite na árvore do grupo',
  colocarpresente: 'Coloca um presente sob a árvore do grupo',
  abrirpresente: 'Abre um presente disponível sob a árvore',
  amigosecretoentrar: 'Entra na lista do Amigo Secreto',
  amigosecretosortear: 'Sorteia e envia no privado quem cada um tirou',

  // Social
  casar: 'Pede pessoa marcada em casamento (!casar @)',
  aceitarcasamento: 'Aceita o pedido de casamento recebido',
  divorciar: 'Encerra o casamento atual',
  namorar: 'Inicia namoro com pessoa marcada',
  melhoramigo: 'Define seu melhor amigo (BFF) no bot',
  adotarfilho: 'Adota pessoa marcada como filho(a)',
  familia: 'Mostra casamento, namoro, BFF e filhos',
  darrep: 'Dá +1 ponto de reputação para alguém',

  // Arena, Escola, Geek, Artes, Música
  meuheroiarena: 'Mostra seu status, classe, arma, HP e mana',
  invocarboss: 'Invoca um Boss para o grupo derrotar junto',
  atacarboss: 'Dá ataque físico no Boss ativo',
  duelar: 'Duela contra um oponente ou rival',
  simulado: 'Faz questão aleatória de prova escolar',
  responderprova: 'Responde a questão de prova aberta',
  tabuada: 'Mostra a tabuada completa do número (!tabuada 7)',
  mediaescolar: 'Calcula média das notas (!mediaescolar 8 7 9)',
  fontemista: 'Enfeita palavra com fontes elegantes (!fontemista Luka)',
  todasfontes: 'Mostra seu texto em vários estilos de fonte',
  decorarnick: 'Gera modelos decorados com símbolos e kaomoji',
  kaomoji: 'Mostra kaomojis prontos para copiar',
  simbolos: 'Mostra pacotes de símbolos decorativos',
  minhabanda: 'Mostra sua banda, estilo, fãs e álbuns',
  fazershow: 'Faz um show com sua banda e ganha fãs'
};

for (const [k, v] of Object.entries(MANUAIS)) {
  DESC.set(k.toLowerCase(), v);
}

function descreverComando(cmdRaw) {
  const cmd = String(cmdRaw || '').toLowerCase();
  if (DESC.has(cmd)) return DESC.get(cmd);

  if (cmd.startsWith('gif')) return `Busca e envia GIF animado de ${cmd.slice(3) || 'tema'}`;
  if (cmd.startsWith('wallpaper')) return `Envia imagem de fundo/wallpaper (${cmd.slice(9) || 'HD'})`;
  if (cmd.startsWith('tocar')) return `Toca ${cmd.slice(5)} e ganha fãs na banda`;
  if (cmd.startsWith('classe')) return `Define sua classe de combate (${cmd.slice(6)})`;
  if (cmd.startsWith('magia')) return `Ataca usando a magia ${cmd.slice(5)}`;
  if (cmd.startsWith('arma')) return `Equipa a arma ${cmd.slice(4)}`;
  if (cmd.startsWith('armadura')) return `Equipa ${cmd.slice(8)} para defesa`;
  if (cmd.startsWith('pocao')) return `Consome poção de ${cmd.slice(5)}`;
  if (cmd.startsWith('prova')) return `Lança questão de prova de ${cmd.slice(5)}`;
  if (cmd.startsWith('formula')) return `Mostra fórmulas importantes de ${cmd.slice(7)}`;
  if (cmd.startsWith('papel')) return `Explica como funciona o papel ${cmd.slice(5)}`;
  if (cmd.startsWith('cd')) return `Comando de partida de Cidade Dorme (${cmd.slice(2)})`;
  if (cmd.startsWith('rpg')) return `Ferramenta de narrativa/cena de RPG (${cmd.slice(3)})`;
  if (cmd.startsWith('fonte')) return `Aplica estilo de fonte ${cmd.slice(5)} no texto`;
  if (cmd.startsWith('kaomoji')) return `Kaomojis temáticos de ${cmd.slice(7)}`;
  if (cmd.startsWith('simbolos')) return `Símbolos decorativos de ${cmd.slice(8)}`;
  if (cmd.startsWith('paleta')) return `Sugere paleta de cores ${cmd.slice(6)}`;
  if (cmd.startsWith('minecraft')) return `Dica ou sorteio de Minecraft (${cmd.slice(9)})`;
  if (cmd.startsWith('roblox')) return `Dica ou ideia para Roblox (${cmd.slice(6)})`;
  if (cmd.startsWith('yt')) return `Função de YouTube (${cmd.slice(2)})`;
  if (cmd.startsWith('tiktok') || cmd.startsWith('insta')) return `Baixa mídia de rede social`;
  if (cmd.startsWith('d') && /^\d+$/.test(cmd.slice(1))) return `Rola um dado de ${cmd.slice(1)} lados`;
  if (cmd.startsWith('teste')) return `Rola teste de perícia (${cmd.slice(5)}) no RPG`;
  if (cmd.startsWith('quiz')) return `Pergunta rápida de trivia (${cmd.slice(4)})`;
  if (cmd.startsWith('nick')) return `Gera nicks enfeitados estilo ${cmd.slice(4)}`;
  if (cmd.startsWith('men')) return `Abre lista de comandos da categoria`;
  return `Executa comando !${cmd}`;
}

module.exports = { descreverComando };
