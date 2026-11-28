const v8Data = require('../data/expansao_v8.json');
const { decorarNatal, escolher, barraProgresso, KAOMOJIS } = require('../utils/natal');

const MAP_V8 = new Map();
const V8_ALL_CMDS = [];

for (const [tema, lista] of Object.entries(v8Data)) {
  for (const [cmdRaw, titulo, payload] of lista) {
    const cmd = cmdRaw.toLowerCase();
    V8_ALL_CMDS.push(cmd);
    MAP_V8.set(cmd, { tema, titulo, payload });
  }
}

const DINAMICOS = {
  RANDOM_SOBREMESA: () => `◈ Sobremesa sorteada: *${escolher(['Brigadeiro de Colher', 'Mousse de Maracujá', 'Bolo de Caneca', 'Rabanada', 'Sorvete de Banana', 'Pavê de Chocolate'])}*!`,
  RANDOM_LANCHE: () => `◈ Lanche sugerido: *${escolher(['Misto Quente Crocante', 'Tapioca com Queijo', 'Pizza de Frigideira', 'Pão de Queijo', 'Pipoca Doce', 'Vitamina de Banana'])}*!`,
  RANDOM_JANTAR: () => `◈ Ideia de jantar: *${escolher(['Strogonoff Cremoso', 'Macarrão Alho e Óleo', 'Omelete Recheado', 'Sanduíche Natural', 'Panqueca Salgada', 'Batata Rústica'])}*!`,
  RANDOM_CAFE: () => `◈ Café da manhã: *${escolher(['Panqueca Doce', 'Pão na Chapa com Café Gelado', 'Frutas com Aveia', 'Misto Quente', 'Bolo Caseiro'])}*!`,
  RANDOM_IDEIA_BOT: () => `✦ Ideia de comando novo: *${escolher(['Mini campeonato de reflexo no chat', 'Sistema de cartas colecionáveis do grupo', 'Modo rádio com votos de música', 'Painel de conquistas secretas'])}*!`,
  RANDOM_LING: () => `◈ Linguagem sorteada pra explorar: *${escolher(['JavaScript (Node.js)', 'Python', 'Luau (Roblox)', 'TypeScript', 'C# (Unity)', 'HTML + CSS'])}*!`,
  RANDOM_PALETA3: () => {
    const h = () => '#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0').toUpperCase();
    return `◈ Paleta gerada: \`${h()}\` · \`${h()}\` · \`${h()}\``;
  },
  RANDOM_CURIO_V8: () => escolher([
    '◈ O som viaja cerca de 4 vezes mais rápido na água do que no ar!',
    '◈ Estrelas-do-mar não têm cérebro, mas conseguem regenerar braços inteiros!',
    '◈ Existe uma água-viva (*Turritopsis dohrnii*) capaz de rejuvenescer suas células!'
  ]),
  RANDOM_AVENTURA: () => escolher([
    '✦ Você seguiu adiante e encontrou um baú coberto de neve com um cristal brilhante!',
    '◈ Uma raposa branca atravessou a trilha guiando você até um mirante secreto!',
    '✧ Passos misteriosos ecoam à frente — use *!acendertocha* ou *!abrirporta*!'
  ]),
  RANDOM_PORTA: () => escolher([
    '✦ A porta abriu revelando uma biblioteca iluminada por velas flutuantes!',
    '◈ A porta estava destrancada e dava direto para um jardim de cerejeiras na neve!',
    '✕ Porta emperrada! Talvez a alavanca (*!puxaralavanca*) destrave!'
  ]),
  RANDOM_ALAVANCA: () => escolher([
    '✦ *CLANK!* Uma passagem secreta se abriu atrás da estante!',
    '✧ Luzes antigas se acenderam por todo o salão revelando um mapa dourado!'
  ]),
  RANDOM_EP_MIRA: () => `✦ Episódio sorteado para rever: *${escolher(['Origens (Parte 1 & 2)', 'Silenciador', 'Cat Blanc', 'Oblívio', 'Verdade', 'Glaciator', 'Especial de Natal', 'Temporizadora'])}*!`,
  RANDOM_CHAR_MIRA: () => `◈ Personagem sorteado: *${escolher(['Luka Couffaine', 'Juleka', 'Alya', 'Nino', 'Kagami', 'Alix', 'Rose', 'Marc', 'Nathaniel', 'Max', 'Mylène', 'Zoé'])}*!`,
  RANDOM_EMOCAO_MIRA: () => `◈ Nível de calma emocional: ${barraProgresso(Math.floor(Math.random() * 45) + 55, 100, 8)} — coração protegido contra Akumas!`,
  RANDOM_JOIA_MIRA: () => `💎 Joia sorteada: *${escolher(['Pulseira da Cobra', 'Brincos da Joaninha', 'Anel do Gato Negro', 'Colar da Raposa', 'Relógio do Coelho', 'Gargantilha do Dragão', 'Óculos do Cavalo'])}*!`,
  RANDOM_ARMA_MIRA: () => `⚔ Arma sorteada: *${escolher(['Lira do Viperion', 'Ioiô da Ladybug', 'Bastão do Cat Noir', 'Flauta da Raposa', 'Escudo da Tartaruga', 'Espada do Dragão', 'Guarda-chuva do Coelho'])}*!`,
  RANDOM_CENARIO_MIRA: () => `◈ Cenário de batalha: *${escolher(['Topo da Torre Eiffel Nevado', 'Barco Liberty no Sena', 'Museu do Louvre', 'Praça do Trocadéro', 'Telhados de Montmartre'])}*!`,
  RANDOM_FUSAO_MIRA: () => `✧ Fusão sugerida: *${escolher(['Cobra + Gato Negro (Snake Noir)', 'Joaninha + Dragão (Dragon Bug)', 'Cobra + Coelho (Chrono Viper)', 'Raposa + Cavalo (Mirage Portal)'])}*!`,
  RANDOM_POCAO_MIRA: () => `❄ Poção sorteada: *${escolher(['Gelo (Patins & Neve)', 'Aquática (Mergulho)', 'Espacial (Asas Cósmicas)'])}*!`,
  RANDOM_GUARDIAO: () => `♛ Chance de o Mestre Fu te escolher como Guardião: *${Math.floor(Math.random() * 31) + 70}%*!`,
  RANDOM_OBJ_AKUMA: () => `◈ Objeto que seria akumatizado: *${escolher(['Seu celular', 'Seu fone de ouvido', 'Sua palheta de guitarra', 'Seu caderno de desenhos', 'Seu relógio'])}*!`,
  RANDOM_NOME_VILAO: () => `◈ Seu nome de Akumatizado seria: *${escolher(['Crono-Eco', 'Tempestade Neon', 'Dissonância', 'Espelho Glacial', 'Sombra Estelar'])}*!`,
  RANDOM_NOME_HEROI: () => `✦ Seu nome de Herói em Paris seria: *${escolher(['Viper Frost', 'Lince Prateado', 'Nocturne', 'Solaris', 'Eco Turquesa', 'Fênix Lunar'])}*!`,
  RANDOM_FRASE_TRANS: () => `♪ Frase de transformação: _"${escolher(['Escamas, deslizar!', 'Estrelas, brilhar!', 'Sombras, despertar!', 'Neve, congelar o tempo!'])}"_`,
  RANDOM_TRAJE: () => `✦ Nota pro seu traje heroico: *${(8 + Math.random() * 2).toFixed(1)} / 10* — estilo aprovado em Paris!`,
  RANDOM_MELODIA: () => `♪ Luka ouviu sua melodia interior: _"${escolher(['Soa calma como um violão sob a neve.', 'Tem energia de rock cheia de coragem!', 'É uma harmonia rara cheia de esperança.'])}"_`,
  RANDOM_EXERCICIO: () => `★ Exercício relâmpago: *${escolher(['15 agachamentos limpos', '25s de prancha firme', '20 polichinelos', '10 flexões controladas', '30s de alongamento de ombros e punhos'])}*!`,
  RANDOM_MISTERIO: () => escolher([
    '◈ O Manuscrito Voynich nunca foi decifrado até hoje!',
    '◈ O Som Bloop nos oceanos intrigou cientistas por anos antes de descobrirem o iceberg gigante!',
    '◈ A Máquina de Anticítera previa eclipses com engrenagens de bronze há 2.000 anos!'
  ]),
  RANDOM_PODER_V8: () => `✦ Poder sorteado: *${escolher(['Parar o tempo por 10s', 'Teletransporte para qualquer foto', 'Falar com animais', 'Criar gelo instantâneo', 'Invisibilidade total'])}*!`,
  RANDOM_PET_V8: () => `✦ Bichinho sorteado: *${escolher(['Gatinho Siames', 'Raposa Ártica', 'Capivara de Gorro', 'Coruja Nevada', 'Axolote Rosa', 'Shiba Inu'])}*!`,
  RANDOM_COR_V8: () => `◈ Cor estética sorteada: *${escolher(['Azul Turquesa', 'Rosa Cerejeira', 'Vinho Inverno', 'Prata Lunar', 'Verde Esmeralda', 'Lilás Cósmico'])}*!`,
  RANDOM_CIDADE_V8: () => `✦ Cidade sorteada: *${escolher(['Paris', 'Tóquio', 'Zurique', 'Rio de Janeiro', 'Roma', 'Seul', 'Reykjavík', 'Nova York'])}*!`,
  RANDOM_MISSAO_V8: () => `★ Missão do dia: *${escolher(['Beber 2 copos de água agora', 'Mandar uma mensagem legal pra um amigo', 'Ouvir uma música nova inteira', 'Aprender uma curiosidade nova'])}*!`,
  RANDOM_NOTA100: () => `★ Nota sorteada: *${Math.floor(Math.random() * 101)} / 100*!`,
  RANDOM_VIBE: () => `✧ Sua vibe agora: ${barraProgresso(Math.floor(Math.random() * 41) + 60, 100, 8)}`,
  RANDOM_FOCO: () => `◈ Nível de foco atual: ${barraProgresso(Math.floor(Math.random() * 101), 100, 8)}`,
  RANDOM_BATERIA: () => `⚡ Bateria social atual: ${barraProgresso(Math.floor(Math.random() * 101), 100, 8)}`,
  RANDOM_HYPE: () => `★ Hype do chat agora: ${barraProgresso(Math.floor(Math.random() * 35) + 65, 100, 8)}`,
  RANDOM_DETECTOR: () => `◈ *BIP BIP!* Veredito do detector: *${escolher(['100% VERDADE! ✦', 'MEIA VERDADE SUSPEITA... ◈', 'ALERTA DE CONVERSA FIADA! ✕'])}*`,
  RANDOM_BATALHA_EMOJI: () => { const a = escolher(['🐍','🎸','❄','⚡','🦊','🐉']); const b = escolher(['🦁','🔥','🌙','🦅','🐺','⭐']); return `⚔ ${a} vs ${b} → Vencedor: *${Math.random() > 0.5 ? a : b}*!`; },
  MOEDA_CARA: () => { const deu = Math.random() < 0.5 ? 'CARA' : 'COROA'; return `◈ Deu *${deu}*! ${deu === 'CARA' ? '★ Você ganhou!' : '✕ Não foi dessa vez!'}`; },
  MOEDA_COROA: () => { const deu = Math.random() < 0.5 ? 'CARA' : 'COROA'; return `◈ Deu *${deu}*! ${deu === 'COROA' ? '★ Você ganhou!' : '✕ Não foi dessa vez!'}`; },
  RANDOM_D1000: () => `◈ Dado d1000 rolou: *${Math.floor(Math.random() * 1000) + 1}*!`,
  RANDOM_HORA: () => `◈ Hora mágica do seu dia: *${String(Math.floor(Math.random() * 24)).padStart(2, '0')}:${String(Math.floor(Math.random() * 60)).padStart(2, '0')}*!`,
  RANDOM_DIA: () => `✦ Dia da sorte: *${escolher(['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'])}*!`,
  RANDOM_MES: () => `✦ Mês de destaque: *${escolher(['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'])}*!`,
  RANDOM_3EMOJI: () => `✧ Combo sorteado: ${escolher(['🐍','❄','🎸','✦','🌙','🦋'])} ${escolher(['⚡','🍒','🎧','🎲','🔥','⭐'])} ${escolher(['👑','💎','🚀','🐾','🎵','🌊'])}`,
  RANDOM_TEAMCODE: () => `◈ Código da equipe: \`VPR-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}\``,
  RANDOM_APELIDO: () => `✦ Apelido aleatório: *${escolher(['Mestre do Wi-Fi', 'Lenda da Madrugada', 'Guitarrista Polar', 'Guardião do Café', 'Ninja do Print'])}*!`,
  RANDOM_TITULO_EPICO: () => `♛ Título concedido: *${escolher(['Soberano do Tempo Ressonado', 'Guardião da Neve Eterna', 'Mestre dos Enigmas', 'Estrela de Paris'])}*!`,
  RANDOM_BISCOITO2: () => `✦ _"${escolher(['Um convite legal vai animar sua semana!', 'Algo que você tentou antes agora vai dar certo!', 'Sua criatividade vai abrir uma porta inesperada!'])}"_`,
  RANDOM_PREVISAO_BOBA: () => `◈ _"${escolher(['Você vai abrir a geladeira hoje só para pensar na vida.', 'Sua música favorita vai tocar exatamente quando precisar.', 'Alguém vai mandar uma figurinha muito boa no grupo hoje!'])}"_`,
  RANDOM_ELOGIO2: () => `♡ _"${escolher(['Você deixa qualquer conversa mais leve!', 'Sua criatividade é rara demais!', 'Admiro muito a sua dedicação nos seus projetos!'])}"_`,
  RANDOM_CANTADA2: () => `♪ _"${escolher(['Você não é código em Node.js, mas não sai da minha execução!', 'Se você fosse uma nota musical, seria a favorita da minha melodia!'])}"_`,
  RANDOM_PIADA2: () => `◈ _"${escolher(['Por que a planta não respondeu? Porque era mudinha!', 'O que o pagodeiro foi fazer na igreja? Cantar pá God!'])}"_`,
  RANDOM_CHARADA2: () => `◈ _"${escolher(['O que anda com os pés na cabeça? (O piolho!)', 'O que tem dentes mas não morde? (O pente!)'])}"_`,
  RANDOM_DICA_UTIL: () => `✧ _"${escolher(['Limpar o cache do celular libera bastante espaço sem apagar suas fotos!', 'Dividir uma tarefa grande em 3 mini passos acaba com a preguiça!'])}"_`,
  RANDOM_EN_WORD: () => `◈ Inglês: *${escolher(['Resilience — Resiliência', 'Harmony — Harmonia', 'Twilight — Crepúsculo', 'Serenity — Serenidade'])}*`,
  RANDOM_FR_WORD: () => `◈ Francês: *${escolher(['Étoile — Estrela', 'Chanson — Canção', 'Hiver — Inverno', 'Lumière — Luz', 'Rêve — Sonho'])}*`,
  RANDOM_JP_WORD: () => `◈ Japonês: *${escolher(['Yuki (雪) — Neve', 'Hoshi (星) — Estrela', 'Ongaku (音楽) — Música', 'Yume (夢) — Sonho'])}*`,
  RANDOM_SIMBOLO: () => `✦ Símbolos raros: \`༄ ✧ ◈ ✦ ♛ ♪ ❄ ∞ ⋆ ꧁ ꧂ ╰◈╯\``,
  RANDOM_KAO: () => `✦ Kaomoji sorteado: ${escolher(KAOMOJIS)}`
};

async function handleExpansaoV8(cmd, ctx) {
  if (!MAP_V8.has(cmd)) return false;
  const { sock, from, msg, pushName, args } = ctx;
  const { titulo, payload } = MAP_V8.get(cmd);

  const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
    || msg.message?.extendedTextMessage?.contextInfo?.participant;
  const alvo = args.join(' ').replace(/@\d+/g, '').trim() || (mentioned ? `@${mentioned.split('@')[0]}` : 'o grupo');
  const mentions = mentioned ? [mentioned] : undefined;

  let corpo = DINAMICOS[payload] ? DINAMICOS[payload]() : payload;
  corpo = corpo.replace(/\$\{user\}/g, pushName).replace(/\$\{alvo\}/g, alvo);

  await sock.sendMessage(from, { text: decorarNatal(titulo, corpo), mentions }, { quoted: msg });
  return true;
}

module.exports = { handleExpansaoV8, V8_ALL_CMDS };
