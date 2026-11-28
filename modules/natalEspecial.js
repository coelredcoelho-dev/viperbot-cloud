const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');

const ALL_NATAL_COMMANDS = [
  'contagemnatal', 'feliznatal', 'espiritonatal', 'nevasca', 'flocos',
  'arvoregrupo', 'enfeitararvore', 'acenderestrela', 'verpresentes', 'abrirpresente',
  'colocarpresente', 'meiapresente', 'cartinhanoel', 'vercartinhas', 'listabonzinho',
  'listatravesso', 'amigosecretoentrar', 'amigosecretolista', 'amigosecretosortear', 'amigosecretolimpar',
  'bonecodeneve', 'bolaneve', 'guerrabolas', 'patinar', 'trenonoel',
  'alimentarrenas', 'chaminenoel', 'lareiranatal', 'ceianatal', 'servirperu',
  'servirpanetone', 'servirchocotone', 'servirrabanada', 'servirchocolate', 'biscoitogengibre',
  'casinhagengibre', 'piscapisca', 'sinosnatal', 'guirlanda', 'visconatal',
  'duendeajudante', 'oficinanoel', 'polonorte', 'auroraboreal', 'noitefeliz',
  'advento', 'desejonatal', 'tradicaonatal', 'curiosidadenatal', 'ranknatal'
];

const PRESENTES_LISTA = [
  'Guitarra Acústica Edição de Inverno',
  'Cachecol Azul-Turquesa do Luka',
  'Caixa de Macarons da Padaria Dupain-Cheng',
  'Globo de Neve com a Torre Eiffel',
  'Caneca Térmica de Chocolate Quente',
  'Suéter de Lã com Flocos Prateados',
  'Ingresso VIP para a Noite em Paris',
  'Relógio de Bolso Antigo dos Guardiões',
  'Chocotone Trufado Gigante',
  'Caderno de Composição Musical'
];

const TRADICOES = [
  'Na França (terra de Miraculous), a ceia tradicional se chama *Réveillon* e a sobremesa clássica é a *Bûche de Noël* (um bolo em formato de tronco de árvore!).',
  'Na Noruega, existe uma tradição antiga de esconder todas as vassouras da casa na véspera de Natal para afastar espíritos travessos.',
  'No Japão, comer bolo de morango com chantilly branco na véspera de Natal é uma tradição super popular.',
  'A árvore de Natal iluminada surgiu na Alemanha há séculos e hoje simboliza união e esperança no inverno.'
];

const CURIOSIDADES_NATAL = [
  'A música *Jingle Bells* foi a primeira canção tocada no espaço sideral, em dezembro de 1965!',
  'Cada floco de neve real possui seis lados e praticamente nunca existem dois flocos exatamente iguais.',
  'O polo magnético e as auroras boreais deixam o céu do extremo norte verde e violeta durante todo o inverno.'
];

function getNatalGrupo(db, from) {
  if (!db[from]) {
    db[from] = {
      enfeites: 0,
      estrelaAcesa: false,
      presentesNoPe: [],
      cartinhas: [],
      amigoSecreto: [],
      pontos: {}
    };
  }
  return db[from];
}

function addPontoNatal(g, userId, nome, pts = 10) {
  if (!g.pontos[userId]) g.pontos[userId] = { nome, pts: 0 };
  g.pontos[userId].nome = nome;
  g.pontos[userId].pts += pts;
}

async function handleNatalEspecial(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_NATAL_COMMANDS.includes(cmd)) return false;

  const db = loadDB('natal_especial', {});
  const g = getNatalGrupo(db, from);
  const textoArg = args.join(' ').trim();

  if (cmd === 'contagemnatal') {
    const agora = new Date();
    let natal = new Date(agora.getFullYear(), 11, 25);
    if (agora > natal) natal = new Date(agora.getFullYear() + 1, 11, 25);
    const diff = natal - agora;
    const dias = Math.floor(diff / (1000 * 60 * 60 * 24));
    const horas = Math.floor((diff / (1000 * 60 * 60)) % 24);
    await sock.sendMessage(from, {
      text: decorarNatal('Contagem de Natal', `❄ Faltam *${dias} dia(s) e ${horas} hora(s)* para a noite de Natal.\n\n» _Prepare a ceia, as luzes e os presentes do grupo._`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'arvoregrupo' || cmd === 'enfeitararvore' || cmd === 'acenderestrela') {
    if (cmd === 'enfeitararvore') {
      g.enfeites += 1;
      addPontoNatal(g, sender, pushName, 12);
      saveDB('natal_especial', db);
    }
    if (cmd === 'acenderestrela') {
      g.estrelaAcesa = true;
      addPontoNatal(g, sender, pushName, 20);
      saveDB('natal_especial', db);
    }
    const topo = g.estrelaAcesa ? '        ★' : '        ☆';
    const arvore = [
      topo,
      '       /✦\\',
      '      /✧❄\\',
      '     /◈✦✧◈\\',
      '    /❄✧✦◈❄\\',
      '   /✦◈❄✧✦◈\\',
      '       ║║',
      '    ═══╩╩═══'
    ].join('\n');

    await sock.sendMessage(from, {
      text: decorarNatal(
        'Árvore do Grupo',
        `\`\`\`\n${arvore}\n\`\`\`\n` +
        `◈ *Enfeites colocados:* ${g.enfeites}\n` +
        `◈ *Estrela no topo:* ${g.estrelaAcesa ? 'Acesa ★' : 'Apagada (use !acenderestrela)'}\n` +
        `◈ *Presentes embaixo:* ${g.presentesNoPe.length}\n\n` +
        `› Use *!enfeitararvore* ou *!colocarpresente* para decorar juntos.`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'colocarpresente') {
    const item = textoArg || escolher(PRESENTES_LISTA);
    g.presentesNoPe.push({ de: pushName, item });
    addPontoNatal(g, sender, pushName, 15);
    saveDB('natal_especial', db);
    await sock.sendMessage(from, {
      text: decorarNatal('Presente na Árvore', `✦ *${pushName}* deixou um pacote embrulhado debaixo da árvore.\n◈ Total de presentes aguardando: *${g.presentesNoPe.length}*\n› Alguém pode abrir com *!abrirpresente*.`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'abrirpresente' || cmd === 'verpresentes') {
    if (cmd === 'verpresentes') {
      await sock.sendMessage(from, {
        text: decorarNatal('Presentes na Árvore', `◈ Há *${g.presentesNoPe.length} presente(s)* embalados sob a árvore.\n› Use *!abrirpresente* para abrir um ou *!colocarpresente* para colocar mais.`)
      }, { quoted: msg });
      return true;
    }
    const pacote = g.presentesNoPe.shift() || { de: 'Papai Noel', item: escolher(PRESENTES_LISTA) };
    addPontoNatal(g, sender, pushName, 10);
    saveDB('natal_especial', db);
    await sock.sendMessage(from, {
      text: decorarNatal('Presente Aberto', `✦ *${pushName}* rasgou o papel brilhante...\n\n◈ *Você ganhou:* ${pacote.item}\n◈ *Enviado por:* ${pacote.de}`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'cartinhanoel') {
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal('Cartinha de Natal', 'Escreva seu pedido após o comando.\n› Exemplo: *!cartinhanoel Quero paz, saúde e muita música boa!*') }, { quoted: msg });
      return true;
    }
    g.cartinhas.push({ autor: pushName, texto: textoArg.slice(0, 140) });
    addPontoNatal(g, sender, pushName, 15);
    saveDB('natal_especial', db);
    await sock.sendMessage(from, {
      text: decorarNatal('Cartinha Selada', `✦ Cartinha de *${pushName}* enviada ao Polo Norte:\n_"${textoArg.slice(0, 140)}"_\n\n› Leia as cartinhas do grupo com *!vercartinhas*.`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'vercartinhas') {
    const lista = g.cartinhas.slice(-8).map((c, i) => `${i + 1}. *${c.autor}:* _"${c.texto}"_`).join('\n') || 'Nenhuma cartinha escrita ainda. Use *!cartinhanoel <pedido>*.';
    await sock.sendMessage(from, { text: decorarNatal('Mural de Cartinhas', lista) }, { quoted: msg });
    return true;
  }

  if (cmd === 'amigosecretoentrar') {
    if (!g.amigoSecreto.some(x => x.id === sender)) {
      g.amigoSecreto.push({ id: sender, nome: pushName });
      saveDB('natal_especial', db);
    }
    await sock.sendMessage(from, {
      text: decorarNatal('Amigo Secreto', `✦ *${pushName}* entrou na lista do Amigo Secreto!\n◈ Participantes (${g.amigoSecreto.length}): ${g.amigoSecreto.map(x => x.nome).join(', ')}\n› Quando todos entrarem, use *!amigosecretosortear*.`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'amigosecretolista') {
    const nomes = g.amigoSecreto.map((x, i) => `${i + 1}. ${x.nome}`).join('\n') || 'Lista vazia. Use *!amigosecretoentrar*.';
    await sock.sendMessage(from, { text: decorarNatal('Participantes do Amigo Secreto', nomes) }, { quoted: msg });
    return true;
  }

  if (cmd === 'amigosecretosortear') {
    if (g.amigoSecreto.length < 2) {
      await sock.sendMessage(from, { text: decorarNatal('Amigo Secreto', 'Precisa de pelo menos *2 pessoas* na lista! Use *!amigosecretoentrar*.') }, { quoted: msg });
      return true;
    }
    const embaralhado = [...g.amigoSecreto].sort(() => Math.random() - 0.5);
    let enviados = 0;
    for (let i = 0; i < embaralhado.length; i++) {
      const pessoa = embaralhado[i];
      const tirou = embaralhado[(i + 1) % embaralhado.length];
      try {
        await sock.sendMessage(pessoa.id, {
          text: decorarNatal('Amigo Secreto (Privado)', `✦ Olá, *${pessoa.nome}*!\n◈ Você tirou: *${tirou.nome}*!\n\n» _Guarde segredo até a hora da revelação no grupo!_`)
        });
        enviados++;
      } catch {}
    }
    await sock.sendMessage(from, {
      text: decorarNatal('Sorteio Realizado', `✦ O sorteio do Amigo Secreto foi concluído!\n◈ Mensagens secretas enviadas no privado: *${enviados}/${embaralhado.length}*`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'amigosecretolimpar') {
    g.amigoSecreto = [];
    saveDB('natal_especial', db);
    await sock.sendMessage(from, { text: decorarNatal('Amigo Secreto', 'Lista limpa com sucesso. Podem iniciar uma nova rodada com *!amigosecretoentrar*.') }, { quoted: msg });
    return true;
  }

  if (cmd === 'ranknatal') {
    const entries = Object.entries(g.pontos).sort((a, b) => b[1].pts - a[1].pts).slice(0, 10);
    const mentions = entries.map(([id]) => id);
    const txt = entries.length
      ? entries.map(([id, u], i) => `${i + 1}º ❄ @${id.split('@')[0]} — ${u.pts} pts natalinos`).join('\n')
      : 'Ainda sem pontuação. Use *!enfeitararvore*, *!colocarpresente* ou *!cartinhanoel*!';
    await sock.sendMessage(from, { text: decorarNatal('Ranking de Espírito Natalino', txt), mentions }, { quoted: msg });
    return true;
  }

  addPontoNatal(g, sender, pushName, 6);
  saveDB('natal_especial', db);

  const respostas = {
    feliznatal: `❄ *Feliz Natal, ${pushName}!* Que esta estação traga música boa, paz e lembranças inesquecíveis.`,
    espiritonatal: `✦ Índice de espírito natalino de *${pushName}*: *${Math.floor(Math.random() * 21) + 80}%* — brilho puro de inverno.`,
    nevasca: `❄ Uma nevasca silenciosa cobre todo o chat com flocos prateados... ✧･ﾟ: *✧･ﾟ:*`,
    flocos: `❄ ･ﾟ✧ ❄ ･ﾟ✧ ❄\nFlocos delicados caem devagar sob as luzes da noite.`,
    listabonzinho: `◈ *Veredito do Polo Norte:* *${pushName}* está firme na *Lista dos Bonzinhos* este ano!`,
    listatravesso: `◈ *Alerta de Duende:* *${textoArg || pushName}* quase foi pra Lista dos Travessos por aprontar demais no chat... mas escapou!`,
    bonecodeneve: `   ___\n  (o o)\n  ( > )\n / ─── \\\n(  ❄  )\n\n✦ *${pushName}* montou um boneco de neve estiloso na praça!`,
    bolaneve: `❄ *PÁ!* *${pushName}* lançou uma bola de neve certeira em *${textoArg || 'quem ler por último'}*!`,
    guerrabolas: `❄ *GUERRA DE NEVE!* *${pushName}* desviou de 3 bolas e acertou ${Math.floor(Math.random() * 4) + 2} alvos!`,
    patinar: `✧ *${pushName}* deslizou no lago congelado fazendo um giro perfeito sob as luzes.`,
    trenonoel: `✦ O trenó cruzou as nuvens deixando um rastro dourado sobre o grupo.`,
    alimentarrenas: `◈ Você serviu cenouras frescas para Rudolph e as renas — todas prontas para voar!`,
    chaminenoel: `◈ Cuidado ao descer pela chaminé — a lareira acabou de ser apagada!`,
    lareiranatal: `✦ *${pushName}* se sentou perto da lareira quentinha ouvindo o crepitar da madeira.`,
    ceianatal: `◈ A mesa da ceia está posta: peru assado, rabanada, chocolate quente e muita conversa boa.`,
    servirperu: `◈ *${pushName}* serviu uma fatia dourada do peru de Natal para todo o grupo.`,
    servirpanetone: `◈ *${pushName}* trouxe Panetone de frutas cristalizadas — quem aprova?`,
    servirchocotone: `◈ *${pushName}* abriu um Chocotone trufado quentinho — sumiu em segundos!`,
    servirrabanada: `◈ *${pushName}* passou a travessa de rabanada com canela e açúcar.`,
    servirchocolate: `◈ *${pushName}* preparou chocolate quente cremoso com marshmallows derretendo.`,
    biscoitogengibre: `◈ Fornada de biscoitos de gengibre saída do forno com glacê branco!`,
    casinhagengibre: `◈ *${pushName}* construiu uma casinha de gengibre decorada com confeitos brilhantes.`,
    piscapisca: `✧ ✦ ◈ ✧ ✦ ◈ ✧\nAs luzes pisca-pisca do chat foram acesas!`,
    sinosnatal: `♪ *Blem... blem...* Os sinos de inverno ressoam suavemente pela noite.`,
    guirlanda: `✦ Uma guirlanda de pinheiro e laço vermelho foi pendurada na entrada do grupo.`,
    visconatal: `◈ Alguém parou bem embaixo do visco... quem será o próximo a mandar mensagem?`,
    duendeajudante: `✦ Um duende da oficina apareceu para ajudar *${pushName}* a embrulhar os presentes.`,
    oficinanoel: `◈ A Oficina do Polo Norte está a todo vapor produzindo os últimos pedidos!`,
    polonorte: `❄ Temperatura atual no Polo Norte: *-18°C* — céu limpo e neve cintilante.`,
    auroraboreal: `✧ Cortinas de luz verde-turquesa e violeta dançam no céu estrelado sobre o grupo.`,
    noitefeliz: `♪ _Noite feliz, noite feliz..._ Uma melodia calma preenche o ambiente.`,
    advento: `◈ *Porta do Advento aberta hoje:* Dia ${new Date().getDate()} — bônus de boas vibrações ativado!`,
    desejonatal: `★ *${pushName}* fez um pedido silencioso olhando para a estrela mais brilhante do céu.`,
    tradicaonatal: escolher(TRADICOES),
    curiosidadenatal: escolher(CURIOSIDADES_NATAL),
    meiapresente: `◈ *${pushName}* pendurou sua meia perto da lareira — amanhã cedo pode ter surpresa!`
  };

  await sock.sendMessage(from, {
    text: decorarNatal(`Natal · ${cmd}`, respostas[cmd] || `❄ Ação natalina *!${cmd}* realizada por *${pushName}*!`)
  }, { quoted: msg });
  return true;
}

module.exports = { handleNatalEspecial, ALL_NATAL_COMMANDS };
