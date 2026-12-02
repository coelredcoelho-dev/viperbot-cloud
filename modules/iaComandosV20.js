const { decorarNatal, escolher } = require('../utils/natal');
const { chamarLLMReal, gerarImagemIA } = require('../utils/kwamiAI');

const IA_IMAGE_PROMPTS = {
  gerarimg:      ['Gerador de Imagem IA',        'vibrant high detail digital art, cinematic lighting', 'um pôr do sol mágico em Paris com a Torre Eiffel brilhando'],
  imaginar:      ['Imaginar Arte IA',            'fantasy illustration, glowing magical particles, ultra detailed', 'um portal do tempo azul turquesa no meio de Paris'],
  desenhar:      ['Desenho IA',                  'vibrant cartoon 3d animation style, bold colors, miraculous aesthetic', 'um herói misterioso tocando guitarra no telhado'],
  criararte:     ['Criar Arte IA',               'aesthetic anime digital painting, dramatic sky, crisp detail', 'flores de cerejeira voando sobre o Rio Sena'],
  iaimg:         ['Imagem por IA',               'cinematic concept art, sharp focus, rich lighting', 'uma joia mágica brilhando em uma caixa antiga'],
  gerarocimg:    ['Retrato de OC por IA',        'Miraculous Ladybug 3D superhero OC portrait, mask, stylish suit, Paris night', 'herói da cobra com traje turquesa e prateado'],
  gerarakumaimg: ['Arte de Ultrakuma OC por IA', 'Miraculous Season 6 akumatized supervillain, purple glowing aura, dramatic Paris', 'vilão controlador da chuva e trovões'],
  gerarcenario:  ['Cenário RPG por IA',          'wide scenic environment concept art, Paris miraculous style, rich atmosphere', 'um baile de máscaras luxuoso no salão de cristal'],
  gerarkwamiimg: ['Kwami OC por IA',             'cute tiny magical floating spirit creature like a Miraculous Kwami, glowing big eyes, 3D render', 'um pequeno kwami de coruja estrelada'],
  geraravatar:   ['Avatar VIP por IA',           'stylized aesthetic avatar portrait, glowing rim light, clean background', 'personagem estiloso com fones de ouvido neon']
};

const IA_TEXT_CMDS = {
  iagerarcena:     ['Cena RPG por IA',            'Escreva uma cena curta e cinematográfica de RPG de Miraculous (3 parágrafos com ação e gancho pro grupo continuar) sobre:'],
  iaroteiro:       ['Roteiro de Episódio IA',     'Crie um roteiro resumido de episódio inédito da 6ª temporada de Miraculous (título, sinopse, vilão, clímax) sobre:'],
  iafichaoc:       ['Ficha de OC Miraculous IA',  'Crie uma ficha completa de personagem OC para RPG de Miraculous (Nome, Idade, Personalidade, Miraculous, Kwami, Poder, Arma, História) com tema:'],
  iabio:           ['Bio Estilizada por IA',      'Crie 3 opções de bio estilizadas e curtas (com símbolos bonitos) para perfil do WhatsApp/Instagram sobre:'],
  iadialogo:       ['Diálogo de Personagens IA',  'Escreva um diálogo natural, emocionante e fiel aos personagens em PT-BR sobre:'],
  iaplot:          ['Plot Twist / Enredo IA',     'Crie 3 ideias criativas de enredo principal para o RPG da Yang House envolvendo:'],
  iaakuma:         ['Conceito de Akuma IA',       'Crie um conceito rápido de Ultrakuma de Chrysalis (nome, objeto, poder e fraqueza) com o tema:'],
  iasentimonstro:  ['Conceito Sentimonstro IA',   'Crie um Sentimonstro original do Miraculous do Pavão (nome, emoção, objeto do Amok e poder) com base em:'],
  iatwist:         ['Reviravolta Surpresa IA',    'Crie uma reviravolta chocante e genial para agitar o RPG agora envolvendo:'],
  ianoticia:       ['Manchete TVi Paris IA',      'Escreva uma notícia urgente da TVi Paris apresentada por Nadja Chamack sobre:'],
  iafofoca:        ['Fofoca Quente de Paris IA',  'Escreva uma fofoca divertida e dramática de página de trends de Paris (sem ofensas reais) sobre:'],
  iatweet:         ['Tweet Viral por IA',         'Crie 3 tweets virais e engraçados no estilo X/Twitter em PT-BR sobre:'],
  iainsta:         ['Legenda de Instagram IA',    'Crie 3 legendas criativas e estilosas para foto do Instagram (com hashtags) sobre:'],
  iahistoria:      ['Mini-História por IA',       'Escreva uma mini-história envolvente de 2 parágrafos em português sobre:'],
  iapoema:         ['Poema por IA',               'Escreva um poema curto, bonito e rítmico em português sobre:'],
  iamusica:        ['Melodia & Letra por IA',     'Escreva um refrão e verso de música estilo Luka Couffaine (acústico e profundo) sobre:'],
  ialetra:         ['Letra Completa IA',          'Crie uma letra curta de música (verso + pré-refrão + refrão) com o tema:'],
  iaconselho:      ['Conselho do Luka / IA',      'Dê um conselho sábio, calmo, acolhedor e inspirador em PT-BR para alguém que está passando por:'],
  iahoroscopo:     ['Horóscopo Místico IA',       'Faça uma previsão divertida e inspiradora de hoje para o signo/pessoa:'],
  iaanalise:       ['Análise de Personagem IA',   'Faça uma análise psicológica e estratégica rápida do personagem ou situação:'],
  iaresumo:        ['Resumo Inteligente IA',      'Resuma em tópicos claros e curtos o seguinte texto ou assunto:'],
  iatraduzir:      ['Tradutor IA',                'Traduza com naturalidade para português (ou para inglês se já estiver em português) o texto:'],
  iacorrigir:      ['Corretor de Texto IA',       'Corrija a gramática e deixe mais bonito e claro (mostrando a versão corrigida) o texto:'],
  iamelhorar:      ['Melhorar Plaquinha RPG IA',  'Reescreva deixando muito mais épico, imersivo e bem descrito para RPG o texto:'],
  iaresumirtexto:  ['Síntese Rápida IA',          'Transforme em um resumo de 3 linhas diretas:'],
  iaperguntar:     ['Pergunta Livre à IA',        'Responda de forma clara, inteligente e amigável em português do Brasil:'],
  iadebate:        ['Debate Divertido IA',        'Apresente 2 argumentos fortes a favor e 2 contra de forma divertida sobre:'],
  iabatalha:       ['Narrador de Batalha IA',     'Narre uma batalha épica e cheia de ação em 2 parágrafos decidindo o vencedor entre:'],
  iaestrategia:    ['Plano Tático Heroico IA',    'Crie um plano tático criativo estilo Ladybug/Viperion em 4 passos para vencer:'],
  iaenigma:        ['Enigma Misterioso IA',       'Crie um enigma intrigante (com a resposta oculta no final em spoiler) sobre:'],
  iaquiz:          ['Pergunta Quiz IA',           'Crie 1 pergunta de múltipla escolha (A, B, C, D) divertida e desafiadora com resposta no final sobre:'],
  iapersonagem:    ['Criar NPC Instantâneo IA',   'Crie um NPC carismático de Paris para aparecer no RPG (nome, aparência, segredo, frase) sobre:'],
  iamiraculousoc:  ['Miraculous Inédito IA',      'Invente um Miraculous inédito (animal, joia, conceito, kwami, frase de transformação, arma e poder) baseado em:'],
  iakwamioc:       ['Kwami Inédito IA',           'Invente um Kwami inédito fofo e original (nome, animal, conceito, comida favorita e personalidade) baseado em:'],
  iacomparar:      ['Comparativo IA',             'Compare de forma divertida e justa destacando pontos fortes e fracos entre:'],
  iaship:          ['Análise de Ship IA',         'Crie uma análise romântica e divertida de dinâmica de casal/amizade (com nome de ship e compatibilidade) para:'],
  iadiario:        ['Página de Diário IA',        'Escreva uma página secreta de diário dramática e emotiva (estilo Marinette/Luka) sobre:'],
  iacarta:         ['Carta Especial IA',          'Escreva uma carta tocante e bem escrita em português dedicada a:'],
  iadiscurso:      ['Discurso Épico IA',          'Escreva um discurso motivacional épico de líder de equipe antes de uma missão sobre:'],
  iaprofecia:      ['Profecia Antiga IA',         'Escreva uma profecia misteriosa em versos antigos dos Guardiões dos Miraculous sobre:'],
  iasonho:         ['Interpretar Sonho IA',       'Interprete de forma criativa, leve e simbólica o seguinte sonho:'],
  iaideia:         ['Chuva de Ideias IA',         'Gere 5 ideias criativas e originais para o grupo/projeto sobre:'],
  ianome:          ['Gerador de Nomes IA',        'Sugira 8 nomes criativos e estilosos (com significado) para:'],
  ianick:          ['Nicks Estéticos IA',         'Crie 6 opções de nicks bonitos e estilosos para WhatsApp/jogos baseados em:'],
  iatitulo:        ['Títulos Chamativos IA',      'Crie 5 títulos chamativos para vídeo, post ou evento de RPG sobre:'],
  ialegenda:       ['Legendas Criativas IA',      'Crie 4 legendas curtas e marcantes para foto ou status sobre:'],
  iacomentario:    ['Comentários de Fãs IA',      'Simule 5 comentários engraçados de fãs de Paris em um post sobre:'],
  iareview:        ['Crítica / Review IA',        'Escreva uma review divertida com nota de 0 a 10 sobre:'],
  iafatos:         ['Curiosidades por IA',        'Liste 4 curiosidades fascinantes e pouco conhecidas sobre:'],
  iateoria:        ['Teoria Maluca Miraculous IA','Crie uma teoria mirabolante mas convincente da 6ª/7ª temporada de Miraculous sobre:'],
  iamissao:        ['Missão Secreta RPG IA',      'Crie uma missão secreta urgente para os heróis da Yang House (objetivo, local, obstáculo e recompensa) sobre:'],
  iadesafio:       ['Desafio Criativo IA',        'Crie um desafio divertido e seguro para movimentar o grupo do WhatsApp envolvendo:'],
  iaevento:        ['Planejar Evento RPG IA',     'Crie um roteiro completo de evento especial para a house de RPG (tema, atividades, premiação) sobre:'],
  iaboss:          ['Chefão de Raid RPG IA',      'Crie um Chefão épico de RPG (nome, HP, 3 ataques especiais e loot lendário) baseado em:'],
  iaitem:          ['Item Mágico RPG IA',         'Crie um item mágico raro de RPG (nome, raridade, aparência, efeito e história) baseado em:'],
  iapoder:         ['Superpoder Inédito IA',      'Crie um superpoder super criativo (nome, como funciona, limite e combo) baseado em:'],
  iafalarcomo:     ['Imitar Personagem IA',       'Responda como se fosse o personagem pedido, entrando 100% na voz dele (formato: personagem | frase):'],
  iaexplicar:      ['Explicação Simples IA',      'Explique de um jeito super fácil, didático e divertido (como para um amigo) o assunto:']
};

const ALL_IA_V20_COMMANDS = [
  ...Object.keys(IA_IMAGE_PROMPTS),
  ...Object.keys(IA_TEXT_CMDS)
];

async function handleIAComandosV20(cmd, ctx) {
  const { sock, from, msg, pushName, args } = ctx;
  if (!ALL_IA_V20_COMMANDS.includes(cmd)) return false;

  const textoArg = args.join(' ').trim();

  // 1. COMANDOS DE GERAÇÃO DE IMAGEM POR IA (10 comandos!)
  if (IA_IMAGE_PROMPTS[cmd]) {
    const [titulo, estilo, exPadrao] = IA_IMAGE_PROMPTS[cmd];
    const promptUser = textoArg || exPadrao;
    await sock.sendMessage(from, {
      text: decorarNatal(`${titulo} 🎨`, `🤖 Gerando imagem por IA para:\n_“${promptUser.slice(0, 120)}”_\n\n› Aguarde alguns segundinhos...`)
    }, { quoted: msg });

    const res = await gerarImagemIA(promptUser, { largura: 768, altura: 768, estilo });
    if (res?.buffer) {
      await sock.sendMessage(from, {
        image: res.buffer,
        caption: decorarNatal(
          `${titulo} · Pronto! ✨`,
          `◈ *Pedido de:* ${pushName}\n◈ *Prompt:* _${promptUser.slice(0, 140)}_\n✦ _Modo: ${res.usouIA ? 'IA Flux HD' : 'Arte Local Estilizada'}_`
        )
      }, { quoted: msg });
    } else {
      await sock.sendMessage(from, { text: decorarNatal(titulo, '✕ O servidor gratuito de imagens demorou para responder. Tente novamente em instantes!') }, { quoted: msg });
    }
    return true;
  }

  // 2. COMANDOS DE IA DE TEXTO / RPG / SOCIAL (52 comandos!)
  if (IA_TEXT_CMDS[cmd]) {
    const [titulo, instrucao] = IA_TEXT_CMDS[cmd];
    const entrada = textoArg || escolher(['Luka Couffaine e Viperion em Paris', 'Yang House RPG Miraculous', 'Chrysalis e os Ultrakumas da 6ª temporada', 'Uma noite musical no Barco Liberty']);
    const sys =
      `Você é a IA criativa oficial do ViperBot v20 (bot de WhatsApp temático de Luka Couffaine / Miraculous da Yang House).\n` +
      `Responda sempre em português do Brasil, de forma criativa, organizada, envolvente e sem enrolação (máximo 14 linhas).`;
    const resp = await chamarLLMReal(sys, [], `${instrucao}\n"${entrada}"`);

    const finalTxt = resp || (
      `✦ *Tema analisado:* ${entrada}\n\n` +
      `◈ A API gratuita de IA atingiu o limite momentâneo neste segundo — mas aqui vai uma base rápida para você:\n` +
      `• *Ideia central:* Explore o contraste entre emoção, segredo e música em torno de *${entrada}*.\n` +
      `• *Dica:* Tente novamente em alguns segundos ou configure sua chave gratuita do Google AI Studio com *!setchaveia* para respostas instantâneas ilimitadas!`
    );

    await sock.sendMessage(from, {
      text: decorarNatal(`${titulo} · IA`, finalTxt)
    }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = { handleIAComandosV20, ALL_IA_V20_COMMANDS, IA_IMAGE_PROMPTS, IA_TEXT_CMDS };
