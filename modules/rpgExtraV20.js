const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, barraProgresso, escolher } = require('../utils/natal');
const { enviarComMidiaKwami } = require('../utils/kwamiMedia');
const kwData = require('../data/kwamis_db.json');

const KWAMI_BY_ID = new Map(kwData.kwamis.map(k => [k.id.toLowerCase(), k]));

// 10 NOVOS COMANDOS DE VÍNCULO COM O KWAMI (TODOS USAM A FOTO CUSTOM DO !setfotokwami!)
const KWAMI_VINCULO_CMDS = {
  acariciarkwami:     { tit: 'Carinho no Kwami',      delta: 7,  acao: 'faz um cafuné bem suave na cabecinha de {kw}, que ronrona feliz flutuando!' },
  elogiarkwami:       { tit: 'Elogio Sincero',        delta: 8,  acao: 'elogia o quanto {kw} é um parceiro incrível — os olhinhos dele brilham intensamente!' },
  contarhistoriakwami:{ tit: 'Hora da História',      delta: 6,  acao: 'conta uma história empolgante para {kw}, que escuta apoiando o queixo nas patinhas!' },
  treinarkwami:       { tit: 'Treino de Sintonia',    delta: 9,  acao: 'pratica movimentos e timing de transformação junto com {kw}, elevando a sincronia!' },
  passearkwami:       { tit: 'Passeio Escondido',     delta: 7,  acao: 'leva {kw} escondido no bolso/bolsa para observar as luzes de Paris de perto!' },
  presentearkwami:    { tit: 'Mini Presente',         delta: 10, acao: 'entrega um mini presente embrulhado com {comida} para {kw}, que dá piruetas de alegria!' },
  descansarkwami:     { tit: 'Descanso Merecido',     delta: 5,  acao: 'prepara um cantinho macio e quentinho para {kw} recarregar 100% da energia mágica!' },
  sintonizarkwami:    { tit: 'Meditação & Vínculo',   delta: 8,  acao: 'respira fundo segurando a joia de {mira}, sentindo a aura de {kw} pulsar em perfeita harmonia!' },
  desabafarkwami:     { tit: 'Conversa de Coração',   delta: 9,  acao: 'desabafa sobre o dia com {kw}, que pousa no seu ombro ouvindo tudo com carinho!' },
  brincarkwami:       { tit: 'Brincadeira no Ar',     delta: 6,  acao: 'brinca de esconde-esconde e acrobacias leves pela sala com {kw}!' }
};

// 100 NOVOS COMANDOS NORMAIS DE RPG, BAILE, COMBATE, MISTÉRIO E PARIS!
const RPG_100 = {
  // Baile de Máscaras & Eventos (20)
  valsa:             ['Valsa no Salão', '🎶 *{user}* estende a mão convidando *{alvo}* para uma valsa elegante sob as luzes azul-safira!'],
  brinde:            ['Brinde de Gala', '🥂 *{user}* ergue a taça brilhante num brinde especial com *{alvo}*!'],
  bilheteanonimo:    ['Bilhete Anônimo', '💌 Um bilhete dobrado com selo azul-safira foi deixado discretamente para *{alvo}*: _“{arg}”_'],
  colocarmascara:    ['Máscara Colocada', '🎭 *{user}* ajusta a máscara elegante escondendo sua verdadeira identidade na multidão...'],
  tirarmascara:      ['Máscara Revelada!', '✨ *{user}* desliza os dedos pela máscara e a retira devagar sob olhares surpresos do salão!'],
  entrarbaile:       ['Entrada Triunfal', '🌌 As grandes portas duplas se abrem e *{user}* entra no salão atraindo todos os olhares!'],
  varanda:           ['Pausa na Varanda', '🌙 *{user}* caminha até a varanda sob o céu estrelado de Paris, longe do barulho da música.'],
  barfesta:          ['Balcão de Bebidas', '🍸 *{user}* se encosta no balcão pegando uma taça cintilante enquanto observa os convidados.'],
  tapeteazul:        ['Tapete Azul', '📸 Flashes iluminam *{user}* desfilando com estilo absoluto pelo tapete azul!'],
  observarsalao:     ['Observar o Salão', '👁️ *{user}* percorre o salão inteiro com o olhar, notando movimentos suspeitos entre as máscaras...'],
  esbarrar:          ['Esbarrão Casual', '💫 *{user}* esbarra sem querer em *{alvo}* no meio da pista — um segundo de silêncio inesperado!'],
  trocarolhar:       ['Olhar Misterioso', '✨ *{user}* e *{alvo}* cruzam o olhar através da pista iluminada sem dizer uma palavra...'],
  sussurrorp:        ['Sussurro Secreto', '🤫 *{user}* se aproxima de *{alvo}* e murmura baixinho para ninguém ouvir: _“{arg}”_'],
  puxardanca:        ['Puxar para Pista', '💃 *{user}* segura a mão de *{alvo}* e gira para o centro da pista ao som do violino!'],
  sairdiscreto:      ['Saída Discreta', '🌑 *{user}* aproveita a troca de música para deslizar para fora do salão sem ser notado(a).'],
  ligacaourgente:    ['Ligação Urgente', '📱 O celular de *{user}* vibra no bolso com uma ligação misteriosa... _“{arg}”_'],
  musicafesta:       ['Música do Salão', '🎻 A orquestra muda o ritmo para uma melodia intensa que transforma o clima inteiro da festa!'],
  apagao:            ['Apagão no Salão!', '⚡ *CLACK!* Todas as luzes do salão se apagam de repente — apenas os brilhos das máscaras aparecem no escuro!'],
  holofote:          ['Holofote Acesa', '🔦 Um feixe de luz azul-safira ilumina exatamente onde *{alvo}* está!'],
  encerrarbaile:     ['Última Música', '🌙 O relógio se aproxima da meia-noite — começa a última valsa antes das máscaras caírem!'],

  // Camuflagem, Identidade & Táticas Heroicas (20)
  camuflartraje:     ['Traje Camuflado', '🌀 *{user}* ajusta a energia mágica camuflando o traje de herói como roupa civil/de gala — pronto para agir sem levantar suspeitas!'],
  descamuflar:       ['Revelar Traje Heroico', '⚡ Em um lampejo rápido, a camuflagem se desfaz revelando o traje de herói completo de *{user}*!'],
  esconderjoia:      ['Ocultar Miraculous', '💎 *{user}* esconde o Miraculous discretamente sob a manga/acessório longe de olhares curiosos.'],
  comunicador:       ['Chamada no Comunicador', '📡 *{user}* abre a linha segura dos heróis: _“{arg}”_'],
  sinalheroi:        ['Sinal nos Telhados', '🌌 Um lampejo brilhante corta o céu noturno de Paris convocando a equipe de heróis!'],
  telhado:           ['Salto para os Telhados', '🗼 *{user}* impulsiona o corpo e sobe rapidamente para os telhados de Paris observando a rua lá embaixo!'],
  escanearjoia:      ['Análise Mágica', '🔮 *{user}* sente a vibração mágica no ambiente — há energia de Miraculous por perto!'],
  rastrearultrakuma: ['Rastrear Ultrakuma', '🦋 *{user}* segue o rastro sutil de partículas violetas deixado por um Ultrakuma nas sombras!'],
  marcartempo:       ['Ponto Temporal Marcado', '⏳ *{user}* toca discretamente a joia marcando o segundo exato no fluxo do tempo...'],
  voltarnotempo:     ['Rebobinar o Tempo!', '🌀 *SEGUNDA CHANCE!* O cenário gira para trás retornando exatamente ao instante marcado por *{user}*!'],
  checaridentidade:  ['Suspeita de Identidade', '🕵️ *{user}* estreita os olhos analisando a voz e os gestos de *{alvo}*... parece familiar demais!'],
  protegersegredo:   ['Disfarce Mantido', '🎭 *{user}* muda o tom de voz e a postura rapidamente para não entregar sua identidade secreta!'],
  esconderkwami:     ['Esconder Kwami', '🤫 *{user}* abre discretamente o bolso/bolsa para o Kwami se esconder antes que alguém olhe!'],
  planoequipe:       ['Plano Tático', '📋 *{user}* reúne os aliados rapidamente para coordenar cada posição antes do ataque!'],
  flanquear:         ['Manobra de Flanco', '💨 *{user}* contorna o cenário pelas sombras tentando surpreender *{alvo}* por outro ângulo!'],
  emboscada:         ['Emboscada Pronta', '🌑 *{user}* aguarda imóvel no ponto mais alto esperando o momento exato de agir!'],
  retirada:          ['Recuo Tático', '🌫️ *{user}* lança uma cortina de distração e recua para reagrupar a equipe!'],
  reforco:           ['Chegada de Reforço!', '⚡ *{user}* pousa com impacto no meio da cena exatamente quando a equipe mais precisava!'],
  vigia:             ['Posto de Vigia', '🦉 *{user}* assume posição silenciosa no alto da torre monitorando todas as entradas.'],
  pactoherois:       ['Pacto dos Guardiões', '✦ Os heróis unem forças em silêncio — ninguém enfrentará Chrysalis sozinho hoje!'],

  // Combate Narrativo RPG (sem godmoding!) (20)
  saltoepico:        ['Salto Acrobático', '⚡ *{user}* executa um mortal limpo por cima do obstáculo pousando com equilíbrio perfeito!'],
  esquivaperfeita:   ['Tentativa de Esquiva', '💨 *{user}* inclina o corpo no último segundo tentando desviar do ataque de *{alvo}*!'],
  bloqueio:          ['Bloqueio Defensivo', '🛡️ *{user}* ergue sua arma em guarda tentando aparar o avanço de *{alvo}*!'],
  contraataquerp:    ['Contra-Ataque', '⚔️ Aproveitando a abertura, *{user}* gira rápido tentando responder ao golpe de *{alvo}*!'],
  desarmar:          ['Tentativa de Desarme', '🎯 *{user}* mira com precisão no objeto nas mãos de *{alvo}* tentando fazê-lo soltar!'],
  imobilizar:        ['Tentativa de Contenção', '⛓️ *{user}* avança tentando cercar e limitar os movimentos de *{alvo}*!'],
  golpeaereo:        ['Investida Aérea', '🦅 *{user}* toma impulso de uma coluna alta descendo em velocidade na direção de *{alvo}*!'],
  investida:         ['Avanço Frontal', '🔥 *{user}* dispara em linha reta pressionando *{alvo}* para recuar!'],
  distracao:         ['Distração Inteligente', '✨ *{user}* arremessa um objeto no canto oposto tentando desviar a atenção de *{alvo}*!'],
  cercar:            ['Cerco Coordenado', '🌀 *{user}* se posiciona para fechar todas as rotas de fuga de *{alvo}*!'],
  resgatarrefem:     ['Operação Resgate', '🦸 *{user}* corre em velocidade máxima tentando tirar *{alvo}* da linha de perigo!'],
  quebrarobjeto:     ['Foco no Objeto Akumatizado', '💥 *{user}* mira diretamente no objeto suspeito tentando liberar o Ultrakuma!'],
  purificar:         ['Purificação!', '🦋 Uma luz suave envolve a borboleta sombria, transformando-a novamente em branca e livre!'],
  defesatotal:       ['Postura Defensiva', '🛡️ *{user}* firma os pés assumindo guarda total pronto(a) para absorver o próximo impacto!'],
  combinarataque:    ['Combo Sincronizado!', '⚡ *{user}* sincroniza o ritmo exato com *{alvo}* para um movimento conjunto!'],
  finta:             ['Finta Enganosa', '🎭 *{user}* simula avançar pela esquerda mas muda bruscamente de direção tentando enganar *{alvo}*!'],
  chutealto:         ['Golpe Acrobático', '🥋 *{user}* gira no ar disparando um chute alto preciso na direção de *{alvo}*!'],
  arremesso:         ['Arremesso Preciso', '🎯 *{user}* lança sua arma girando em arco tentando atingir o alvo à distância!'],
  recobrarfolego:    ['Recuperar Fôlego', '🌬️ *{user}* respira fundo por um instante reorganizando a postura e a concentração.'],
  finalizarcena:     ['Encerramento Heroico', '✨ *{user}* ergue a mão para o soquinho clássico: *“Zerou!”*'],

  // Investigação, Mistério & Interação Social RP (20)
  examinarpista:     ['Examinar Pista', '🔍 *{user}* se abaixa analisando um detalhe estranho no chão que quase passou despercebido...'],
  decifrarmensagem:  ['Decifrar Código', '📜 *{user}* junta os símbolos da mensagem tentando revelar o segredo escondido!'],
  seguirpegadas:     ['Seguir Rastro', '👣 *{user}* acompanha pegadas discretas que levam para uma sala reservada...'],
  ouvirporta:        ['Ouvir Atrás da Porta', '👂 *{user}* encosta perto da porta entreaberta tentando captar a conversa do outro lado...'],
  flagrar:           ['Flagrante!', '📸 *{user}* dobra a esquina bem na hora e flagra *{alvo}* numa situação bem suspeita!'],
  interrogarrp:      ['Interrogatório', '🕵️ *{user}* cruza os braços encarando *{alvo}*: _“Acho que você tem algo pra explicar...”_'],
  mentirrp:          ['Disfarce Verbal', '🪞 *{user}* responde com um sorriso calmo e convincente tentando esconder a verdade...'],
  desconfiar:        ['Desconfiança', '🤨 *{user}* nota uma contradição na história de *{alvo}* e guarda a informação em silêncio.'],
  revelarsegredorp:  ['Segredo Revelado!', '💎 *{user}* respira fundo e finalmente conta a verdade que guardava para *{alvo}*!'],
  aliancarp:         ['Aliança Secreta', '🤝 *{user}* e *{alvo}* fecham um acordo discreto longe dos olhos do resto do grupo.'],
  provocar:          ['Provocação Sutil', '😏 *{user}* solta um comentário cheio de ironia olhando diretamente para *{alvo}*!'],
  acalmar:           ['Acalmar Coração', '🩵 *{user}* fala com voz serena ajudando *{alvo}* a respirar fundo e espantar qualquer tristeza!'],
  confiarp:          ['Voto de Confiança', '✦ *{user}* olha nos olhos de *{alvo}*: _“Eu confio em você. Vamos resolver isso juntos.”_'],
  entregaritem:      ['Entregar Objeto', '🎁 *{user}* coloca discretamente *{arg}* nas mãos de *{alvo}*.'],
  roubaritemrp:      ['Tentativa Furtiva', '🥷 *{user}* passa bem perto de *{alvo}* tentando pegar o objeto sem ser percebido(a)!'],
  escreverdiario:    ['Anotação no Diário', '📓 *{user}* abre o caderno secreto e registra tudo o que descobriu hoje.'],
  fotografarpista:   ['Registrar Prova', '📷 *CLICK!* *{user}* tira uma foto discreta da pista antes que desapareça!'],
  chamarsocorro:     ['Pedido de Ajuda', '🚨 *{user}* envia um alerta urgente para os aliados mais próximos!'],
  despedidarp:       ['Despedida de Cena', '🌙 *{user}* acena calmamente para *{alvo}* antes de seguir seu caminho pela noite parisiense.'],
  chegadaparis:      ['Chegada à Cena', '✨ *{user}* chega ao local observando quem já está presente para entrar na história!'],

  // Locais & Vibes de Paris RP (20)
  caisdosena:        ['Cais do Sena', '🌊 O reflexo das luzes de Paris dança nas águas calmas do Rio Sena onde *{user}* caminha.'],
  convesliberty:     ['Convés do Barco Liberty', '🎸 No barco Liberty, acordes suaves de guitarra se misturam à brisa noturna!'],
  telhadonotredame:  ['Telhados de Notre-Dame', '🔔 Do alto das torres antigas, *{user}* enxerga metade de Paris iluminada.'],
  padarianoite:      ['Padaria Dupain-Cheng', '🥐 O aroma quentinho de macarons e croissants recebe *{user}* na esquina!'],
  corredorescola:    ['Corredor do Colégio', '🏫 Os armários do Collège Françoise Dupont guardam mais segredos do que parecem...'],
  salaartes:         ['Sala de Artes', '🎨 Cadernos abertos, tintas e esboços de quadrinhos espalhados pela mesa!'],
  parqueflores:      ['Jardim das Tulherias', '🌸 Vento suave balançando as árvores enquanto *{user}* caminha pelas alamedas.'],
  museunoite:        ['Louvre à Noite', '🏛️ A pirâmide de vidro brilha sob a lua — silêncio absoluto nas galerias.'],
  metroparis:        ['Estação de Metrô', '🚇 O trem passa rápido levantando o vento na plataforma vazia.'],
  cafeparis:         ['Café Parisiense', '☕ Mesinhas na calçada, luzes amareladas e uma boa conversa sem pressa.'],
  torretopo:         ['Topo da Torre Eiffel', '🗼 O vento gelado sopra forte no ponto mais alto de Paris — vista 360° da cidade!'],
  becosecreto:       ['Beco Silencioso', '🌑 Um beco escondido perfeito para se transformar ou destransformar sem ninguém ver!'],
  pontecadeados:     ['Ponte das Artes', '🌉 *{user}* se apoia no parapeito observando os barcos cruzarem o Sena.'],
  pracaestrela:      ['Praça Iluminada', '✨ Postes antigos e chafarizes brilhando no centro do bairro.'],
  mansaojardim:      ['Jardim da Mansão', '🌹 Portões altos e sebes silenciosas cercam a mansão sob a neblina.'],
  terraço:           ['Terraço Privado', '🌌 Longe da multidão, o terraço oferece a melhor vista das estrelas sobre Paris.'],
  bibliotecarp:      ['Biblioteca Antiga', '📚 Estantes altas cheias de livros raros e lendas sobre joias mágicas.'],
  palcoshow:         ['Palco Principal', '🎤 Refletores azuis e violetas acendem prontos para o próximo show!'],
  pistaatletismo:    ['Pista de Corrida', '🏃‍♀️ O som dos passos acelerados ecoa pela pista iluminada sob o céu noturno.'],
  portalxangai:      ['Eco de Xangai & NY', '🐉 Uma brisa distante lembra que existem guardiões muito além das fronteiras de Paris!']
};

const ALL_RPGEXTRA_COMMANDS = [
  ...Object.keys(KWAMI_VINCULO_CMDS),
  ...Object.keys(RPG_100)
];

async function handleRpgExtraV20(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_RPGEXTRA_COMMANDS.includes(cmd)) return false;

  const textoArg = args.join(' ').trim();
  const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
    || msg.message?.extendedTextMessage?.contextInfo?.participant
    || null;

  // 1) COMANDOS DE VÍNCULO DO KWAMI (10 novos!)
  if (KWAMI_VINCULO_CMDS[cmd]) {
    const info = KWAMI_VINCULO_CMDS[cmd];
    const { getIdentidade } = require('./identidadeMiraculous');
    const ident = getIdentidade(sender, pushName, from);
    const kdb = loadDB('kwamis_users', {});
    const kKey = `${from}_${sender}`;
    const st = kdb[kKey] || kdb[sender];
    const kwId = ident?.kwamiId || st?.kwamiId;
    const kw = kwId ? KWAMI_BY_ID.get(kwId) : null;

    if (!kw) {
      await sock.sendMessage(from, {
        text: decorarNatal(info.tit, '◈ Vincule um Miraculous primeiro com *!escolhermiraculous cobra* (ou outro animal) para aumentar o vínculo com seu Kwami!')
      }, { quoted: msg });
      return true;
    }

    if (!kdb[kKey]) kdb[kKey] = { portador: ident?.personagem || pushName, kwamiId: kw.id, energia: 100, vinculo: 60, fome: 85, transformado: false };
    kdb[kKey].vinculo = Math.min(100, Number(kdb[kKey].vinculo ?? 60) + info.delta);
    if (cmd === 'descansarkwami') kdb[kKey].energia = 100;
    if (cmd === 'presentearkwami') kdb[kKey].fome = 100;
    kdb[sender] = { ...(kdb[sender] || {}), ...kdb[kKey] };
    saveDB('kwamis_users', kdb);

    const textoAcao = info.acao
      .replace(/\{kw\}/g, `*${kw.nome}*`)
      .replace(/\{comida\}/g, kw.comida)
      .replace(/\{mira\}/g, kw.miraculous);

    const aviso100 = kdb[kKey].vinculo >= 100
      ? `\n\n💎 *VÍNCULO 100% ALCANÇADO!* Use *!kwagatama* agora para receber a joia ancestral de ${kw.nome}!`
      : '';

    const cap = decorarNatal(
      `${info.tit} · ${kw.nome}`,
      `✦ *${ident?.personagem || pushName}* ${textoAcao}\n\n` +
      `💙 *Vínculo:* ${barraProgresso(kdb[kKey].vinculo, 100, 10)} _(+${info.delta}%)_\n` +
      `⚡ *Energia:* ${kdb[kKey].energia ?? 100}%` + aviso100
    );
    await enviarComMidiaKwami(sock, from, msg, kw.id, cap);
    return true;
  }

  // 2) 100 COMANDOS NORMAIS DE RPG!
  if (RPG_100[cmd]) {
    const [titulo, template] = RPG_100[cmd];
    const alvoTxt = mentioned ? `@${mentioned.split('@')[0]}` : (textoArg || 'alguém no salão');
    const argLimpo = textoArg.replace(/@\d+/g, '').trim() || 'algo misterioso';
    const corpo = template
      .replace(/\{user\}/g, pushName)
      .replace(/\{alvo\}/g, alvoTxt)
      .replace(/\{arg\}/g, argLimpo);

    await sock.sendMessage(from, {
      text: decorarNatal(titulo, corpo),
      mentions: mentioned ? [mentioned] : undefined
    }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = { handleRpgExtraV20, ALL_RPGEXTRA_COMMANDS };
