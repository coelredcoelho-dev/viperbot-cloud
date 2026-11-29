const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');
const { gerarCardAkinator, gerarCardJogoDaVida } = require('../utils/graphics');
const { enviarInterativo, botaoRapido } = require('../utils/interactive');

const ALL_JOGOS_V19_COMMANDS = [
  // Akinator Gráfico (9)
  'akinator', 'aksim', 'aknao', 'aknaosei', 'akprovsim', 'akprovnao', 'akacertei', 'akerrei', 'akparar',
  // Jogo da Vida Gráfico (10)
  'jogodavida', 'vidagirar', 'vidastatus', 'vidacarreira', 'vidacasar', 'vidafilho', 'vidacasa', 'vidainvestir', 'vidaranking', 'vidareiniciar',
  // O Que Você Prefere (6)
  'oqvcprefere', 'prefere', 'oquevoceprefere', 'preferir1', 'preferir2', 'prefererank'
];

// ==================== 1. BASE DO AKINATOR (42 PERSONAGENS + ATRIBUTOS INTELIGENTES!) ====================
const AK_PERGUNTAS = [
  { id: 'miraculous', txt: 'Seu personagem é do universo de Miraculous Ladybug?' },
  { id: 'mulher',     txt: 'Seu personagem é do sexo feminino?' },
  { id: 'heroi',      txt: 'Costuma lutar como herói/heroína ou protagonista do bem?' },
  { id: 'vilao',      txt: 'É um vilão, antagonista ou já foi vilão principal?' },
  { id: 'anime',      txt: 'Vem de um anime ou mangá japonês?' },
  { id: 'game',       txt: 'É famoso principalmente por videogames (Minecraft, Roblox, Sonic, Mario...)?' },
  { id: 'real',       txt: 'É uma pessoa real (cantor, jogador de futebol, youtuber)?' },
  { id: 'kwami',      txt: 'É uma criatura mágica, animal falante ou Kwami?' },
  { id: 'poder',      txt: 'Possui superpoderes, magia ou habilidades sobrenaturais?' },
  { id: 'musica',     txt: 'Tem ligação forte com música, instrumento ou canto?' },
  { id: 'mascara',    txt: 'Usa máscara, traje secreto ou identidade oculta?' },
  { id: 'cabeloCor',  txt: 'Tem cabelo colorido chamativo (azul, rosa, roxo, verde, vermelho)?' },
  { id: 'tempo',      txt: 'Tem poder ligado ao tempo, portais ou ilusões?' },
  { id: 'marvel',     txt: 'Faz parte dos quadrinhos/filmes de super-heróis (Marvel ou DC)?' },
  { id: 'escola',     txt: 'É estudante ou adolescente na história principal?' }
];

// [nome, desc, { attrs true }]
const AK_DB = [
  ['Luka Couffaine (Viperion)', 'Músico calmo e portador do Miraculous da Cobra', { miraculous:1, heroi:1, poder:1, musica:1, mascara:1, cabeloCor:1, tempo:1, escola:1 }],
  ['Marinette Dupain-Cheng (Ladybug)', 'Guardiã da Caixa dos Miraculous e heroína de Paris', { miraculous:1, mulher:1, heroi:1, poder:1, mascara:1, escola:1 }],
  ['Adrien Agreste (Cat Noir)', 'Modelo parisiense e portador do Miraculous do Gato Negro', { miraculous:1, heroi:1, poder:1, mascara:1, escola:1 }],
  ['Alya Césaire (Rena Rouge)', 'Criadora do Ladyblog e heroína da Raposa', { miraculous:1, mulher:1, heroi:1, poder:1, mascara:1, tempo:1, escola:1 }],
  ['Kagami Tsurugi (Ryuko)', 'Esgrimista disciplinada e portadora do Dragão', { miraculous:1, mulher:1, heroi:1, poder:1, mascara:1, escola:1 }],
  ['Juleka Couffaine (Tigresa Púrpura)', 'Irmã gêmea do Luka e portadora do Tigre', { miraculous:1, mulher:1, heroi:1, poder:1, mascara:1, cabeloCor:1, escola:1, musica:1 }],
  ['Cerise Bianca (Chrysalis / Chrysmion)', 'Nova portadora da Borboleta e mestra das máscaras', { miraculous:1, mulher:1, vilao:1, poder:1, mascara:1, tempo:1, escola:1 }],
  ['Gabriel Agreste (Hawk Moth / Monarch)', 'Antigo portador da Borboleta em Paris', { miraculous:1, vilao:1, poder:1, mascara:1 }],
  ['Félix Fathom (Argos)', 'Portador do Miraculous do Pavão', { miraculous:1, vilao:1, heroi:1, poder:1, mascara:1, escola:1 }],
  ['Alix Kubdel (Bunnyx)', 'Guardiã do Tempo com o Miraculous do Coelho', { miraculous:1, mulher:1, heroi:1, poder:1, mascara:1, cabeloCor:1, tempo:1, escola:1 }],
  ['Marc Anciel (Galo Corajoso)', 'Escritor tímido e portador do Galo', { miraculous:1, heroi:1, poder:1, mascara:1, escola:1 }],
  ['Nino Lahiffe (Carapace)', 'DJ animado e portador da Tartaruga', { miraculous:1, heroi:1, poder:1, musica:1, mascara:1, escola:1 }],
  ['Chloé Bourgeois (Queen Bee)', 'Filha do prefeito e ex-portadora da Abelha', { miraculous:1, mulher:1, vilao:1, poder:1, mascara:1, escola:1 }],
  ['Zoé Lee (Vesperia)', 'Meia-irmã gentil da Chloé e portadora da Abelha', { miraculous:1, mulher:1, heroi:1, poder:1, mascara:1, escola:1 }],
  ['Tikki', 'Kwami da Criação do Miraculous da Joaninha', { miraculous:1, mulher:1, heroi:1, kwami:1, poder:1 }],
  ['Plagg', 'Kwami da Destruição apaixonado por queijo Camembert', { miraculous:1, heroi:1, kwami:1, poder:1 }],
  ['Sass', 'Kwami da Intuição do Miraculous da Cobra', { miraculous:1, heroi:1, kwami:1, poder:1, tempo:1 }],
  ['Nooroo', 'Kwami da Transmissão do Miraculous da Borboleta', { miraculous:1, kwami:1, poder:1 }],
  ['Homem-Aranha (Peter Parker)', 'Amigo da vizinhança da Marvel', { heroi:1, poder:1, mascara:1, marvel:1, escola:1 }],
  ['Homem de Ferro (Tony Stark)', 'Gênio bilionário da armadura dos Vingadores', { heroi:1, mascara:1, marvel:1 }],
  ['Batman (Bruce Wayne)', 'O Cavaleiro das Trevas de Gotham', { heroi:1, mascara:1, marvel:1 }],
  ['Coringa (Joker)', 'O maior rival do Batman', { vilao:1, cabeloCor:1, marvel:1 }],
  ['Naruto Uzumaki', 'Ninja da Folha que sonha em ser Hokage', { heroi:1, anime:1, poder:1, escola:1 }],
  ['Goku', 'Saiyajin lendário de Dragon Ball', { heroi:1, anime:1, poder:1 }],
  ['Monkey D. Luffy', 'Capitão dos Chapéus de Palha em One Piece', { heroi:1, anime:1, poder:1 }],
  ['Satoru Gojo', 'Feiticeiro mais forte de Jujutsu Kaisen', { heroi:1, anime:1, poder:1, mascara:1 }],
  ['Tanjiro Kamado', 'Caçador de Onis de Demon Slayer', { heroi:1, anime:1, poder:1 }],
  ['Nezuko Kamado', 'Irmã de Tanjiro em Demon Slayer', { mulher:1, heroi:1, anime:1, poder:1 }],
  ['Pikachu', 'O Pokémon elétrico mais famoso do mundo', { heroi:1, anime:1, game:1, kwami:1, poder:1 }],
  ['Hatsune Miku', 'Cantora virtual icônica de cabelo turquesa', { mulher:1, anime:1, musica:1, cabeloCor:1 }],
  ['Steve (Minecraft)', 'Construtor lendário do mundo de blocos', { heroi:1, game:1 }],
  ['Sonic the Hedgehog', 'Ouriço azul supersônico dos games', { heroi:1, game:1, kwami:1, poder:1, cabeloCor:1 }],
  ['Super Mario', 'Encanador herói do Reino dos Cogumelos', { heroi:1, game:1, poder:1 }],
  ['Freddy Fazbear', 'Animatrônico principal de FNAF', { vilao:1, game:1, kwami:1, musica:1 }],
  ['Wednesday (Wandinha Addams)', 'Estudante gótica de Nunca Mais', { mulher:1, escola:1, poder:1 }],
  ['Harry Potter', 'O menino que sobreviveu em Hogwarts', { heroi:1, poder:1, escola:1 }],
  ['Elsa (Frozen)', 'Rainha com poderes de gelo de Arendelle', { mulher:1, heroi:1, poder:1, musica:1 }],
  ['Neymar Jr.', 'Craque brasileiro de futebol', { real:1 }],
  ['Cristiano Ronaldo', 'Atacante português multicampeão', { real:1 }],
  ['Taylor Swift', 'Estrela pop internacional da música', { mulher:1, real:1, musica:1 }],
  ['Billie Eilish', 'Cantora vencedora do Grammy de estilo único', { mulher:1, real:1, musica:1, cabeloCor:1 }],
  ['PinkPantheress', 'Cantora britânica de hits virais e batidas suaves', { mulher:1, real:1, musica:1 }]
];

function escolherProximaPerguntaAk(scores, feitas) {
  const ordenados = AK_DB.map((item, idx) => ({ idx, sc: scores[idx] })).sort((a, b) => b.sc - a.sc);
  const top = ordenados.slice(0, Math.min(10, ordenados.length));
  let melhor = null;
  let melhorDiff = Infinity;

  for (const p of AK_PERGUNTAS) {
    if (feitas.includes(p.id)) continue;
    let sim = 0;
    for (const t of top) {
      if (AK_DB[t.idx][2][p.id]) sim++;
    }
    if (sim === 0 || sim === top.length) continue;
    const diff = Math.abs(sim - top.length / 2);
    if (diff < melhorDiff) {
      melhorDiff = diff;
      melhor = p;
    }
  }
  return melhor || AK_PERGUNTAS.find(p => !feitas.includes(p.id)) || null;
}

function calcularCertezaAk(scores, passo) {
  const sorted = [...scores].sort((a, b) => b - a);
  const diff = (sorted[0] || 0) - (sorted[1] || 0);
  return Math.min(98, Math.max(12, Math.round(15 + passo * 9 + diff * 11)));
}

// ==================== 2. JOGO DA VIDA (TABULEIRO 24 CASAS + CARREIRAS!) ====================
const CARREIRAS_VIDA = [
  { nome: 'Músico Indie em Paris', salario: 7500 },
  { nome: 'Estilista de Moda', salario: 9200 },
  { nome: 'Dev de Bots & Apps', salario: 11500 },
  { nome: 'Médico(a) Plantonista', salario: 14000 },
  { nome: 'Streamer & Criador(a)', salario: 8800 },
  { nome: 'Chef de Padaria Francesa', salario: 7200 },
  { nome: 'Astronauta da ESA', salario: 16500 },
  { nome: 'Detetive Particular', salario: 9500 }
];

const EVENTOS_CASAS_VIDA = [
  { t: 'Dia de Pagamento!', d: 'Recebeu salário extra + bônus por dedicação no trabalho.', money: 5500, fel: 8 },
  { t: 'Show Inesquecível!', d: 'Você tocou no barco Liberty e viralizou nas redes!', money: 4200, fel: 14 },
  { t: 'Imposto Surpresa', d: 'A conta de luz e impostos chegou mais salgada este mês.', money: -2800, fel: -6 },
  { t: 'Viagem para Paris!', d: 'Tirou férias incríveis vendo a Torre Eiffel iluminada.', money: -3500, fel: 18 },
  { t: 'Sorte na Loteria!', d: 'Bilhete premiado caiu no seu bolso — festa garantida!', money: 12000, fel: 15 },
  { t: 'Consertou o Carro', d: 'Pneu furado no meio da chuva — oficina cobrou caro.', money: -2400, fel: -5 },
  { t: 'Promoção no Trabalho!', d: 'Seu chefe elogiou sua criatividade e subiu seu bônus!', money: 7000, fel: 12 },
  { t: 'Adotou um Pet Fofo', d: 'Um gatinho entrou na sua casa e aumentou sua alegria!', money: -900, fel: 16 },
  { t: 'Festa da Yang House!', d: 'Você organizou um encontrão épico com toda a galera.', money: -1500, fel: 14 },
  { t: 'Investimento Rendendo!', d: 'Suas ações valorizaram muito nesta semana!', money: 6800, fel: 10 },
  { t: 'Dia de Chuva Calma', d: 'Ficou em casa maratonando séries com chocolate quente.', money: -300, fel: 11 },
  { t: 'Prêmio de Destaque!', d: 'Você venceu um concurso criativo na cidade!', money: 8500, fel: 15 }
];

// ==================== 3. O QUE VOCÊ PREFERE (50 DILEMAS!) ====================
const DILEMAS_PREFERE = [
  ['Ter o Miraculous da Cobra (Segunda Chance) na vida real', 'Ter o Miraculous do Coelho (viajar no tempo)'],
  ['Saber a identidade secreta de todos os heróis sem poder contar', 'Ser um herói mas perder a memória ao devolver a joia'],
  ['Morar no barco Liberty ouvindo o Luka tocar todo dia', 'Morar na padaria Dupain-Cheng com macarons infinitos'],
  ['Passar um dia inteiro cuidando do Plagg sem queijo', 'Passar um dia fugindo de um Akuma sem poderes'],
  ['Ter dinheiro infinito mas nunca poder viajar', 'Viajar o mundo de graça mas sempre com dinheiro contado'],
  ['Ler mentes sem conseguir desligar o poder', 'Ficar invisível mas só quando ninguém olha pra você'],
  ['Nunca mais precisar dormir e ter 24h livres', 'Dormir 10h por dia e sempre acordar 100% renovado'],
  ['Viver dentro do seu anime/série favorita como figurante', 'Viver no mundo real mas com um poder aleatório'],
  ['Comer sua comida favorita todo dia para sempre', 'Nunca mais poder repetir a mesma refeição na vida'],
  ['Falar todas as línguas do mundo fluentemente', 'Tocar perfeitamente todos os instrumentos musicais'],
  ['Voltar 5 anos no passado com tudo que sabe hoje', 'Avançar 5 anos no futuro só por 1 hora para espiar'],
  ['Ter um dragão miniatura de estimação', 'Ter um Kwami tagarela morando na sua mochila'],
  ['Passar 1 mês sem celular nem internet por R$ 50 mil', 'Continuar conectado mas nunca mais poder ouvir música por 1 mês'],
  ['Ser o vilão mais estiloso de um RPG', 'Ser o estrategista silencioso que salva o time no final'],
  ['Ter sorte máxima em jogos e sorteios', 'Ter memória fotográfica para nunca esquecer nada'],
  ['Controlar o clima da sua cidade', 'Teletransportar para qualquer lugar que já visitou'],
  ['Ter a força da Colisão da Tigresa Púrpura', 'Ter as ilusões do Delírio da Rena Rouge'],
  ['Viver num inverno eterno com neve e chocolate quente', 'Viver num verão eterno perto da praia'],
  ['Ganhar um milhão agora', 'Receber R$ 500 por dia pelo resto da vida'],
  ['Descobrir todos os segredos do oceano', 'Descobrir se existe vida inteligente no espaço'],
  ['Nunca mais sentir frio nem calor', 'Nunca mais sentir dor de cabeça ou sono na aula'],
  ['Criar um jogo que vira sucesso mundial', 'Criar uma música que todo mundo canta junto'],
  ['Ter um quarto gigante cheio de consoles e PCs', 'Ter uma biblioteca secreta mágica atrás da estante'],
  ['Ser amigo(a) inseparável da Marinette e da Alya', 'Tocar na banda Kitty Section com Luka e Juleka'],
  ['Só poder falar cantando por 1 dia inteiro', 'Só poder falar em rimas por 1 dia inteiro'],
  ['Ter o Prodigious de Xangai com todos os Renlings', 'Unificar 2 Miraculous da Caixa Chinesa à sua escolha'],
  ['Saber exatamente quando alguém está mentindo', 'Conseguir convencer qualquer pessoa uma vez por semana'],
  ['Ficar preso(a) num elevador com o Plagg faminto', 'Ficar preso(a) numa sala com a Chrysalis planejando algo'],
  ['Desenhar e tudo o que desenha virar real (Gênese)', 'Recomeçar qualquer conversa que deu errado (Segunda Chance)'],
  ['Ter Wi-Fi ultrarrápido até no meio da floresta', 'Bateria infinita no celular para o resto da vida']
];

async function processarPassoAkinator(sock, from, msg, sender, pushName, resposta) {
  const db = loadDB('akinator_jogos', {});
  const jogo = db[from];
  if (!jogo) return false;

  if (jogo.modo === 'chute') {
    if (resposta === 'acertei' || resposta === 'sim') {
      const nome = jogo.chuteAtual?.nome || 'o personagem';
      delete db[from];
      saveDB('akinator_jogos', db);
      await sock.sendMessage(from, {
        text: decorarNatal('Akinator · Vitória do Gênio! 🧞', `★ HAHA! Eu sabia que você estava pensando em *${nome}*!\n◈ Acertei em *${jogo.passo} perguntas*!\n› Jogue de novo com *!akinator*!`)
      }, { quoted: msg });
      return true;
    }
    if (resposta === 'errei' || resposta === 'nao') {
      jogo.eliminados.push(jogo.chuteAtual?.idx);
      if (jogo.chuteAtual?.idx !== undefined) jogo.scores[jogo.chuteAtual.idx] = -999;
      jogo.modo = 'pergunta';
      jogo.chuteAtual = null;
      if (jogo.feitas.length >= AK_PERGUNTAS.length || jogo.eliminados.length >= 3) {
        delete db[from];
        saveDB('akinator_jogos', db);
        await sock.sendMessage(from, {
          text: decorarNatal('Akinator · Você Venceu o Gênio!', `✦ Parabéns, *${pushName}*! Você conseguiu despistar minha lâmpada mágica!\n› Qual personagem você pensou? Conta no chat e desafie de novo com *!akinator*!`)
        }, { quoted: msg });
        return true;
      }
    }
  } else if (jogo.perguntaAtual) {
    const pid = jogo.perguntaAtual.id;
    const pesos = { sim: 2.2, provsim: 1.1, naosei: 0, provnao: -1.1, nao: -2.2 };
    const w = pesos[resposta] ?? 0;
    for (let i = 0; i < AK_DB.length; i++) {
      if (jogo.eliminados.includes(i)) continue;
      const tem = Boolean(AK_DB[i][2][pid]);
      if (w > 0) jogo.scores[i] += tem ? w : -w * 0.9;
      else if (w < 0) jogo.scores[i] += !tem ? Math.abs(w) : w * 0.9;
    }
    jogo.passo += 1;
  }

  const certeza = calcularCertezaAk(jogo.scores, jogo.passo);
  const ordenados = AK_DB.map((item, idx) => ({ idx, nome: item[0], desc: item[1], sc: jogo.scores[idx] }))
    .filter(x => !jogo.eliminados.includes(x.idx))
    .sort((a, b) => b.sc - a.sc);
  const proxPerg = escolherProximaPerguntaAk(jogo.scores, jogo.feitas);

  if ((certeza >= 84 && jogo.passo >= 5) || !proxPerg || jogo.passo >= 11) {
    const top = ordenados[0];
    jogo.modo = 'chute';
    jogo.chuteAtual = { idx: top.idx, nome: top.nome, desc: top.desc };
    saveDB('akinator_jogos', db);
    const card = gerarCardAkinator({ modo: 'chute', passo: jogo.passo, certeza: Math.max(85, certeza), chuteNome: top.nome, chuteDesc: top.desc });
    const leg = decorarNatal(
      'Akinator · Meu Palpite! 🧞',
      `✦ Eu tenho quase certeza!\n★ *Você pensou em:* *${top.nome}*?\n◈ _${top.desc}_\n\n› Responda *sim* (*!akacertei*) ou *não* (*!akerrei*)!`
    );
    await sock.sendMessage(from, card ? { image: card, caption: leg } : { text: leg }, { quoted: msg });
    return true;
  }

  jogo.feitas.push(proxPerg.id);
  jogo.perguntaAtual = proxPerg;
  saveDB('akinator_jogos', db);
  const card = gerarCardAkinator({ modo: 'pergunta', passo: jogo.passo, certeza, pergunta: proxPerg.txt });
  const leg = decorarNatal(
    `Akinator · Pergunta #${jogo.passo}`,
    `🧞 *${proxPerg.txt}*\n\n◈ Responda direto no chat:\n*sim* · *não* · *não sei* · *provavelmente* · *provavelmente não*`
  );
  await sock.sendMessage(from, card ? { image: card, caption: leg } : { text: leg }, { quoted: msg });
  return true;
}

async function verificarRespostaJogosV19(sock, from, msg, sender, pushName, texto) {
  const low = String(texto || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  if (!low || low.length > 26) return false;

  // 1. Resposta natural para Akinator ativo
  const akDb = loadDB('akinator_jogos', {});
  if (akDb[from]) {
    if (/^(sim|s|claro|acertei|acertou|exato|isso)$/.test(low)) return await processarPassoAkinator(sock, from, msg, sender, pushName, 'sim');
    if (/^(nao|n|errei|errou|nop|nunca)$/.test(low)) return await processarPassoAkinator(sock, from, msg, sender, pushName, 'nao');
    if (/^(nao sei|sei la|talvez|depende)$/.test(low)) return await processarPassoAkinator(sock, from, msg, sender, pushName, 'naosei');
    if (/^(provavelmente sim|provavelmente|acho que sim)$/.test(low)) return await processarPassoAkinator(sock, from, msg, sender, pushName, 'provsim');
    if (/^(provavelmente nao|acho que nao)$/.test(low)) return await processarPassoAkinator(sock, from, msg, sender, pushName, 'provnao');
  }

  // 2. Voto rápido (1 ou 2) em O Que Você Prefere ativo (somente até 2 min depois do dilema)
  const prefDb = loadDB('prefere_jogos', { ativos: {}, pontos: {} });
  const ativo = prefDb.ativos[from];
  if (ativo && (Date.now() - ativo.ts < 120000) && (low === '1' || low === '2')) {
    const escolha = low === '1' ? 1 : 2;
    if (!ativo.votos) ativo.votos = {};
    ativo.votos[sender] = escolha;
    if (!prefDb.pontos[sender]) prefDb.pontos[sender] = { nome: pushName, total: 0 };
    prefDb.pontos[sender].nome = pushName;
    prefDb.pontos[sender].total += 1;
    saveDB('prefere_jogos', prefDb);

    const v1 = Object.values(ativo.votos).filter(x => x === 1).length;
    const v2 = Object.values(ativo.votos).filter(x => x === 2).length;
    const tot = v1 + v2;
    const p1 = Math.round((v1 / tot) * 100);
    const p2 = 100 - p1;
    await sock.sendMessage(from, {
      text: decorarNatal(
        'Voto Registrado · O Que Você Prefere',
        `✦ *${pushName}* escolheu a *Opção ${escolha}*!\n\n1️⃣ ${ativo.op1} — *${p1}%* (${v1})\n2️⃣ ${ativo.op2} — *${p2}%* (${v2})\n\n› Próximo dilema: *!oqvcprefere*`
      )
    }, { quoted: msg });
    return true;
  }

  return false;
}

async function handleJogosV19(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_JOGOS_V19_COMMANDS.includes(cmd)) return false;

  // ==================== AKINATOR ====================
  if (cmd === 'akinator') {
    const db = loadDB('akinator_jogos', {});
    const primeira = AK_PERGUNTAS[0];
    db[from] = {
      dono: sender,
      passo: 1,
      modo: 'pergunta',
      feitas: [primeira.id],
      perguntaAtual: primeira,
      chuteAtual: null,
      eliminados: [],
      scores: new Array(AK_DB.length).fill(0)
    };
    saveDB('akinator_jogos', db);
    const card = gerarCardAkinator({ modo: 'pergunta', passo: 1, certeza: 15, pergunta: primeira.txt });
    const leg = decorarNatal(
      'Akinator · Gênio Iniciado! 🧞',
      `✦ Pense em um personagem (Miraculous, Anime, Games, Heróis ou Famosos)!\n\n◈ *Pergunta #1:* ${primeira.txt}\n› Responda no chat: *sim*, *não*, *não sei*, *provavelmente* (ou use *!aksim*, *!aknao*, *!akparar*)`
    );
    await sock.sendMessage(from, card ? { image: card, caption: leg } : { text: leg }, { quoted: msg });
    return true;
  }

  if (cmd === 'akparar') {
    const db = loadDB('akinator_jogos', {});
    delete db[from];
    saveDB('akinator_jogos', db);
    await sock.sendMessage(from, { text: decorarNatal('Akinator Encerrado', '🧞 O Gênio voltou para a lâmpada! Comece outra partida com *!akinator*.') }, { quoted: msg });
    return true;
  }

  const mapAk = { aksim: 'sim', aknao: 'nao', aknaosei: 'naosei', akprovsim: 'provsim', akprovnao: 'provnao', akacertei: 'acertei', akerrei: 'errei' };
  if (mapAk[cmd]) {
    const ok = await processarPassoAkinator(sock, from, msg, sender, pushName, mapAk[cmd]);
    if (!ok) {
      await sock.sendMessage(from, { text: decorarNatal('Akinator', '◈ Nenhuma partida ativa! Comece agora com *!akinator*!') }, { quoted: msg });
    }
    return true;
  }

  // ==================== JOGO DA VIDA ====================
  const vidaDb = loadDB('jogo_da_vida', {});
  const chaveV = `${from}_${sender}`;
  function getVida(criar = true) {
    if (!vidaDb[chaveV] && criar) {
      vidaDb[chaveV] = {
        id: sender, grupo: from, nome: pushName, casa: 0, dinheiro: 12000,
        carreira: 'Estudante', salario: 2500, casado: false, filhos: 0,
        casas: 0, felicidade: 80, rodadas: 0, ultimoEvento: 'Começo da Jornada', ultimoDesc: 'Use !vidagirar para girar a roleta!'
      };
    }
    return vidaDb[chaveV];
  }

  if (cmd === 'jogodavida' || cmd === 'vidastatus' || cmd === 'vidareiniciar') {
    if (cmd === 'vidareiniciar') delete vidaDb[chaveV];
    const v = getVida(true);
    v.nome = pushName;
    saveDB('jogo_da_vida', vidaDb);
    const card = gerarCardJogoDaVida({
      jogador: v.nome, casa: v.casa, dinheiro: v.dinheiro, carreira: v.carreira,
      filhos: v.filhos, casado: v.casado, felicidade: v.felicidade,
      eventoTitulo: cmd === 'vidareiniciar' ? 'Nova Vida Iniciada!' : v.ultimoEvento,
      eventoDesc: cmd === 'vidareiniciar' ? 'Tudo zerado! Gire a roleta com !vidagirar!' : v.ultimoDesc
    });
    const leg = decorarNatal(
      'Jogo da Vida · Tabuleiro',
      `🎲 *Jogador:* ${v.nome} │ *Casa:* ${v.casa + 1}/24\n💰 *Saldo:* R$ ${v.dinheiro.toLocaleString('pt-BR')} │ *Carreira:* ${v.carreira}\n💖 *Felicidade:* ${v.felicidade}% │ *Imóveis:* ${v.casas}\n\n› *!vidagirar* · *!vidacarreira* · *!vidacasar* · *!vidafilho* · *!vidacasa* · *!vidainvestir*`
    );
    await sock.sendMessage(from, card ? { image: card, caption: leg } : { text: leg }, { quoted: msg });
    return true;
  }

  if (cmd === 'vidagirar') {
    const v = getVida(true);
    v.nome = pushName;
    const dado = Math.floor(Math.random() * 6) + 1;
    v.casa += dado;
    v.rodadas += 1;

    let tituloEv = '';
    let descEv = '';
    if (v.casa >= 23) {
      v.casa = 23;
      const bonusFinal = v.casas * 15000 + v.filhos * 5000 + Math.round(v.felicidade * 250);
      v.dinheiro += bonusFinal;
      tituloEv = 'APOSENTADORIA LENDARIA!';
      descEv = `Voce completou o tabuleiro e ganhou +R$ ${bonusFinal.toLocaleString('pt-BR')}!`;
      v.ultimoEvento = tituloEv; v.ultimoDesc = descEv;
      saveDB('jogo_da_vida', vidaDb);
      const card = gerarCardJogoDaVida({
        jogador: v.nome, casa: 23, dinheiro: v.dinheiro, carreira: v.carreira,
        filhos: v.filhos, casado: v.casado, felicidade: v.felicidade,
        eventoTitulo: tituloEv, eventoDesc: descEv
      });
      await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('Jogo da Vida · Fim da Jornada!', `★ *${v.nome}* chegou à Mansão da Aposentadoria com *R$ ${v.dinheiro.toLocaleString('pt-BR')}*!\n› Use *!vidareiniciar* para jogar uma nova vida ou *!vidaranking*!`) } : { text: descEv }, { quoted: msg });
      return true;
    }

    const ev = escolher(EVENTOS_CASAS_VIDA);
    v.dinheiro = Math.max(0, v.dinheiro + ev.money + Math.round(v.salario * 0.4));
    v.felicidade = Math.max(5, Math.min(100, v.felicidade + ev.fel));
    tituloEv = `Roleta: ${dado} · ${ev.t}`;
    descEv = ev.d;
    v.ultimoEvento = tituloEv;
    v.ultimoDesc = descEv;
    saveDB('jogo_da_vida', vidaDb);

    const card = gerarCardJogoDaVida({
      jogador: v.nome, casa: v.casa, dinheiro: v.dinheiro, carreira: v.carreira,
      filhos: v.filhos, casado: v.casado, felicidade: v.felicidade,
      eventoTitulo: tituloEv, eventoDesc: descEv
    });
    const leg = decorarNatal(
      `Jogo da Vida · Girou ${dado}!`,
      `🎲 Você avançou para a *Casa ${v.casa + 1}/24*!\n✦ *${ev.t}*\n◈ _${ev.d}_\n💰 *Saldo:* R$ ${v.dinheiro.toLocaleString('pt-BR')} │ 💖 *Felicidade:* ${v.felicidade}%`
    );
    await sock.sendMessage(from, card ? { image: card, caption: leg } : { text: leg }, { quoted: msg });
    return true;
  }

  if (cmd === 'vidacarreira') {
    const v = getVida(true);
    const nova = escolher(CARREIRAS_VIDA);
    v.carreira = nova.nome;
    v.salario = nova.salario;
    v.felicidade = Math.min(100, v.felicidade + 8);
    saveDB('jogo_da_vida', vidaDb);
    await sock.sendMessage(from, { text: decorarNatal('Nova Carreira · Jogo da Vida', `💼 *${pushName}* virou *${nova.nome}*!\n💰 Salário base: *R$ ${nova.salario.toLocaleString('pt-BR')}* por ciclo!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'vidacasar') {
    const v = getVida(true);
    v.casado = true;
    v.dinheiro += 6000;
    v.felicidade = Math.min(100, v.felicidade + 15);
    saveDB('jogo_da_vida', vidaDb);
    await sock.sendMessage(from, { text: decorarNatal('Casamento · Jogo da Vida', `💍 *${pushName}* celebrou um casamento inesquecível!\n🎁 Presentes dos convidados: *+R$ 6.000* │ 💖 +15% felicidade!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'vidafilho') {
    const v = getVida(true);
    v.filhos += 1;
    v.dinheiro = Math.max(0, v.dinheiro - 2000);
    v.felicidade = Math.min(100, v.felicidade + 18);
    saveDB('jogo_da_vida', vidaDb);
    await sock.sendMessage(from, { text: decorarNatal('Família Cresceu!', `👶 Chegou mais um membro na família de *${pushName}*! (Total: *${v.filhos}*)\n💖 +18% felicidade e +R$ 5.000 de bônus na aposentadoria!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'vidacasa') {
    const v = getVida(true);
    if (v.dinheiro < 10000) {
      await sock.sendMessage(from, { text: decorarNatal('Imobiliária · Jogo da Vida', `✕ Você precisa de *R$ 10.000* para comprar um imóvel! Saldo atual: *R$ ${v.dinheiro.toLocaleString('pt-BR')}*.`) }, { quoted: msg });
      return true;
    }
    v.dinheiro -= 10000;
    v.casas += 1;
    v.felicidade = Math.min(100, v.felicidade + 10);
    saveDB('jogo_da_vida', vidaDb);
    await sock.sendMessage(from, { text: decorarNatal('Imóvel Comprado!', `🏠 *${pushName}* comprou um imóvel estiloso! (Total: *${v.casas}*)\n💎 Cada imóvel rende *+R$ 15.000* no final do tabuleiro!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'vidainvestir') {
    const v = getVida(true);
    if (v.dinheiro < 3000) {
      await sock.sendMessage(from, { text: decorarNatal('Investimento', '✕ Você precisa de pelo menos *R$ 3.000* para investir!') }, { quoted: msg });
      return true;
    }
    const ganhou = Math.random() < 0.62;
    const delta = ganhou ? Math.floor(Math.random() * 7000) + 3000 : -Math.floor(Math.random() * 2500) - 1000;
    v.dinheiro = Math.max(0, v.dinheiro + delta);
    saveDB('jogo_da_vida', vidaDb);
    await sock.sendMessage(from, {
      text: decorarNatal('Bolsa · Jogo da Vida', ganhou ? `📈 Investimento decolou! *+R$ ${delta.toLocaleString('pt-BR')}* no bolso!` : `📉 O mercado oscilou hoje: *R$ ${delta.toLocaleString('pt-BR')}*.\n💰 Saldo: *R$ ${v.dinheiro.toLocaleString('pt-BR')}*`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'vidaranking') {
    const lista = Object.values(vidaDb).filter(x => x.grupo === from).sort((a, b) => b.dinheiro - a.dinheiro).slice(0, 10);
    const txt = lista.map((x, i) => `${i + 1}º ✦ *${x.nome}* — R$ ${x.dinheiro.toLocaleString('pt-BR')} │ Casa ${x.casa + 1}/24 (${x.carreira})`).join('\n') || 'Ninguém iniciou o Jogo da Vida ainda! Use *!jogodavida*!';
    await sock.sendMessage(from, { text: decorarNatal('Ranking · Jogo da Vida', txt) }, { quoted: msg });
    return true;
  }

  // ==================== O QUE VOCÊ PREFERE ====================
  if (['oqvcprefere', 'prefere', 'oquevoceprefere'].includes(cmd)) {
    const prefDb = loadDB('prefere_jogos', { ativos: {}, pontos: {} });
    const [op1, op2] = escolher(DILEMAS_PREFERE);
    prefDb.ativos[from] = { op1, op2, votos: {}, ts: Date.now() };
    saveDB('prefere_jogos', prefDb);

    await enviarInterativo(sock, from, msg, {
      bodyText: decorarNatal(
        'O Que Você Prefere? 🤔',
        `1️⃣ *${op1}*\n\n    ── 𝐎𝐔 ──\n\n2️⃣ *${op2}*\n\n› Digite *1* ou *2* no chat ou toque nos botões abaixo!`
      ),
      footerText: '© ViperBot · O Que Você Prefere',
      buttons: [
        botaoRapido('1️⃣ Prefiro a 1', '!preferir1'),
        botaoRapido('2️⃣ Prefiro a 2', '!preferir2'),
        botaoRapido('🎲 Novo Dilema', '!oqvcprefere')
      ]
    });
    return true;
  }

  if (cmd === 'preferir1' || cmd === 'preferir2') {
    const prefDb = loadDB('prefere_jogos', { ativos: {}, pontos: {} });
    const ativo = prefDb.ativos[from];
    if (!ativo) {
      await sock.sendMessage(from, { text: decorarNatal('O Que Você Prefere', 'Comece uma rodada primeiro com *!oqvcprefere*!') }, { quoted: msg });
      return true;
    }
    const escolha = cmd === 'preferir1' ? 1 : 2;
    ativo.votos[sender] = escolha;
    if (!prefDb.pontos[sender]) prefDb.pontos[sender] = { nome: pushName, total: 0 };
    prefDb.pontos[sender].nome = pushName;
    prefDb.pontos[sender].total += 1;
    saveDB('prefere_jogos', prefDb);

    const v1 = Object.values(ativo.votos).filter(x => x === 1).length;
    const v2 = Object.values(ativo.votos).filter(x => x === 2).length;
    const tot = v1 + v2;
    const p1 = Math.round((v1 / tot) * 100);
    await sock.sendMessage(from, {
      text: decorarNatal(
        'Escolha Confirmada!',
        `✦ *${pushName}* escolheu a *Opção ${escolha}*!\n\n1️⃣ ${ativo.op1} — *${p1}%* (${v1})\n2️⃣ ${ativo.op2} — *${100 - p1}%* (${v2})`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'prefererank') {
    const prefDb = loadDB('prefere_jogos', { ativos: {}, pontos: {} });
    const top = Object.values(prefDb.pontos).sort((a, b) => b.total - a.total).slice(0, 10);
    const txt = top.map((u, i) => `${i + 1}º ✦ *${u.nome}* — ${u.total} escolhas`).join('\n') || 'Ninguém jogou ainda! Comece com *!oqvcprefere*!';
    await sock.sendMessage(from, { text: decorarNatal('Ranking · O Que Você Prefere', txt) }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = { handleJogosV19, verificarRespostaJogosV19, ALL_JOGOS_V19_COMMANDS };
