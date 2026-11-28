const { decorarNatal, montarPlacaSimih, escolher, aplicarFonte, estilizarBoldItalic } = require('../utils/natal');
const { loadDB } = require('../utils/db');

const ALL_PODERES_MIRA_COMMANDS = [
  'usartalisma', 'usarcataclismo', 'usarsegundachance', 'usarilusaoraposa', 'usarescudocarapace',
  'usarferroada', 'usarportal', 'usartoca', 'usarcolisao', 'usaralvoroco',
  'usarpresente', 'usarresistencia', 'usargenese', 'usarsublimacao', 'usarpegar',
  'usarmultidao', 'usardragao', 'combinarmiraculous', 'patrulhargrupo', 'detectaremocao'
];

const OBJETOS_TALISMA = [
  'um espelho de bolso com bolinhas vermelhas', 'um guarda-chuva dobrável', 'uma corda elástica luminosa',
  'um patins com rodas cintilantes', 'um leque metálico', 'um apito ultrassônico',
  'uma rede de pesca vermelha', 'um ímã de alta potência', 'um globo de neve espelhado',
  'uma lata de spray brilhante', 'um relógio de areia', 'uma palheta acústica gigante'
];

const DESEJOS_PRESENTE = [
  'uma tarde tranquila em Paris com os amigos favoritos', 'um quarto cheio de jogos, música boa e zero preocupações',
  'um abraço sincero e uma caixa infinita de macarons', 'realizar o maior sonho criativo do ano com aplausos de pé'
];

const MIRACULOUS_LISTA = [
  'Joaninha', 'Gato Negro', 'Cobra', 'Raposa', 'Tartaruga', 'Abelha',
  'Dragão', 'Coelho', 'Cavalo', 'Tigre', 'Porco', 'Rato', 'Boi', 'Cabra', 'Galo', 'Macaco', 'Cachorro', 'Pavão', 'Borboleta', 'Águia'
];

function pegarAlvo(msg, args) {
  const jid = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
    || msg.message?.extendedTextMessage?.contextInfo?.participant
    || null;
  const nome = jid ? `@${jid.split('@')[0]}` : (args.join(' ').trim() || 'o alvo na cena');
  return { jid, nome, mentions: jid ? [jid] : undefined };
}

async function handleMiraculousInterativo(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_PODERES_MIRA_COMMANDS.includes(cmd)) return false;

  const { jid, nome: alvoNome, mentions } = pegarAlvo(msg, args);
  const textoArg = args.join(' ').trim();

  const ident = loadDB('identidades_miraculous', {})[sender];
  const nomeHeroi = ident ? `${ident.heroi} (${pushName})` : pushName;

  if (cmd === 'usartalisma') {
    const obj = escolher(OBJETOS_TALISMA);
    const placa = montarPlacaSimih({
      cabecalho: `🐞 ${aplicarFonte('Talismã', 'boldScript')} · ${estilizarBoldItalic(nomeHeroi)}`,
      subtitulo: 'Poder da Criação · Lucky Charm',
      simbolosLinha: '🐞 ✦ 🎀 ✧ ★',
      ornamento: '୨ৎ', iconeAcao: '🐞', iconeFala: '✦', iconePos: '✧', iconePens: '💭',
      acao: `${nomeHeroi} lança o ioiô para o alto num turbilhão de joaninhas cintilantes`,
      fala: `Talismã!! Olha só o que caiu nas minhas mãos: ${obj}!`,
      posFala: `Os olhos escaneiam o cenário destacando três pontos-chave em brilho vermelho e preto`,
      pensamento: `Já sei exatamente como encaixar isso no plano de vitória`
    });
    await sock.sendMessage(from, { text: placa }, { quoted: msg });
    return true;
  }

  if (cmd === 'usarcataclismo') {
    const placa = montarPlacaSimih({
      cabecalho: `🐾 ${aplicarFonte('Cataclismo', 'boldScript')} · ${estilizarBoldItalic(nomeHeroi)}`,
      subtitulo: 'Poder da Destruição',
      simbolosLinha: '🐾 ❖ ⚡ 🌙 ✦',
      ornamento: '❖', iconeAcao: '🐾', iconeFala: '⚡', iconePos: '❖', iconePens: '💭',
      acao: `Esferas de energia negra envolvem a mão direita de ${nomeHeroi} crepitando no ar`,
      fala: `Cataclismo!! Se afasta que eu vou desintegrar ${alvoNome} num único toque!`,
      posFala: `Com um salto ágil, toca o alvo liberando uma onda sombria controlada`,
      pensamento: `Nada resiste ao poder da Destruição bem mirado`
    });
    await sock.sendMessage(from, { text: placa, mentions }, { quoted: msg });
    return true;
  }

  if (cmd === 'usarsegundachance') {
    const placa = montarPlacaSimih({
      cabecalho: `🐍 ${aplicarFonte('Segunda Chance', 'boldScript')} · ${estilizarBoldItalic(nomeHeroi)}`,
      subtitulo: 'Tempo Ressonado · Cobra',
      simbolosLinha: '🐍 🎶 🌊 ∞ ✧',
      ornamento: '୨ৎ', iconeAcao: '🐍', iconeFala: '♪', iconePos: '∞', iconePens: '💭',
      acao: `${nomeHeroi} desliza os dedos pelo bracelete da Cobra marcando o instante exato no tempo`,
      fala: `Segunda Chance! Se alguma nota sair do compasso agora, eu trago todos de volta no tempo!`,
      posFala: `Um pulso azul-turquesa ecoa pelo ambiente sincronizando o relógio temporal`,
      pensamento: `Cada tentativa nos aproxima da melodia perfeita da vitória`
    });
    await sock.sendMessage(from, { text: placa }, { quoted: msg });
    return true;
  }

  if (cmd === 'combinarmiraculous') {
    const m1 = args[0] || escolher(MIRACULOUS_LISTA);
    const m2 = args[1] || escolher(MIRACULOUS_LISTA.filter(x => x.toLowerCase() !== m1.toLowerCase()));
    await sock.sendMessage(from, {
      text: decorarNatal(
        'Unificação de Miraculous!',
        `✦ *${nomeHeroi}* uniu as joias de *${m1}* + *${m2}*!\n\n` +
        `♪ *“${m1}, ${m2}, UNIFICAR!”*\n◈ Uma espiral dupla de luz envolve o traje combinando ambos os conceitos em uma forma lendária!`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'patrulhargrupo') {
    const eventos = [
      'Tudo calmo pelos telhados nevados de Paris — apenas as luzes da Torre Eiffel piscando.',
      'Avistada uma sombra suspeita perto da Ponte das Artes — fiquem em alerta!',
      'Três cidadãos foram ajudados e a padaria Dupain-Cheng presenteou a equipe com macarons quentinhos!'
    ];
    await sock.sendMessage(from, {
      text: decorarNatal('Patrulha Noturna em Paris', `✦ *${nomeHeroi}* sobrevoou os telhados vigiando o chat!\n◈ *Relatório:* ${escolher(eventos)}`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'detectaremocao') {
    const emocoes = [
      'Alegria radiante — coração 100% protegido contra Akumas! ✦',
      'Calma musical e serenidade pura — nota afinada! ♪',
      'Um pouquinho de estresse escondido — cuidado com borboletas roxas! 🦋',
      'Empolgação criativa no máximo — aura brilhando forte! ★'
    ];
    await sock.sendMessage(from, {
      text: decorarNatal('Radar Emocional de Paris', `◈ *Alvo:* ${alvoNome}\n✦ *Leitura:* ${escolher(emocoes)}`),
      mentions
    }, { quoted: msg });
    return true;
  }

  const poderesMapa = {
    usarilusaoraposa:   ['🦊 Miragem (Raposa)', `${nomeHeroi} toca a flauta e projeta uma ilusão perfeita de *${textoArg || 'um exército de heróis'}* enganando todos no chat!`],
    usarescudocarapace: ['🐢 Casco · Shell-ter', `${nomeHeroi} ergue o escudo criando uma cúpula verde indestrutível protegendo *${alvoNome}*!`],
    usarferroada:       ['🐝 Ferroada · Venom', `*ZOOOM!* ${nomeHeroi} toca ${alvoNome} paralisando-o(a) completamente em energia dourada!`],
    usarportal:         ['🐴 Viagem · Portal', `${nomeHeroi} abre um portal cintilante conectando o chat diretamente a *${textoArg || 'Torre Eiffel em Paris'}*!`],
    usartoca:           ['🐇 Toca · Burrow', `${nomeHeroi} gira o guarda-chuva abrindo uma janela temporal para observar todas as linhas do tempo!`],
    usarcolisao:        ['🐯 Colisão · Clout', `${nomeHeroi} concentra energia púrpura no punho e libera um impacto avassalador contra ${alvoNome}!`],
    usaralvoroco:       ['🐒 Alvoroço · Uproar', `${nomeHeroi} invoca um brinquedo maluco que bagunça totalmente os poderes de ${alvoNome}!`],
    usarpresente:       ['🐷 Presente · Gift', `${nomeHeroi} abre uma caixa luminosa revelando o maior desejo de ${alvoNome}: _"${escolher(DESEJOS_PRESENTE)}"_!`],
    usarresistencia:    ['🐂 Resistência (Boi)', `${nomeHeroi} ativa a aura azul indestrutível — completamente imune a qualquer ataque nesta rodada!`],
    usargenese:         ['🐐 Gênese (Cabra)', `${nomeHeroi} desenha no ar e materializa *${textoArg || 'uma bicicleta voadora prateada'}*!`],
    usarsublimacao:     ['🐓 Sublimação (Galo)', `${nomeHeroi} escolheu o poder sob demanda: *${textoArg || 'Invisibilidade e Super-Precisão'}*!`],
    usarpegar:          ['🐶 Pegar · Fetch', `${nomeHeroi} tocou com a bola mágica e trouxe *${textoArg || 'o objeto akumatizado'}* direto para suas mãos!`],
    usarmultidao:       ['🐭 Multidão (Rato)', `${nomeHeroi} se dividiu em *12 mini-heróis* cercando todo o cenário simultaneamente!`],
    usardragao:         ['🐉 Dragão Elemental', `${nomeHeroi} se transformou em *${escolher(['Dragão do Relâmpago ⚡', 'Dragão da Água 🌊', 'Dragão do Vento ༄'])}* cruzando o chat em velocidade extrema!`]
  };

  const [tit, desc] = poderesMapa[cmd] || ['Poder Miraculous', `✦ ${nomeHeroi} ativou seu poder especial!`];
  await sock.sendMessage(from, { text: decorarNatal(tit, desc), mentions }, { quoted: msg });
  return true;
}

module.exports = { handleMiraculousInterativo, ALL_PODERES_MIRA_COMMANDS };
