const v16Data = require('../data/expansao_v16_500.json');
const { decorarNatal, escolher, barraProgresso } = require('../utils/natal');

const MAP_V16 = new Map();
const V16_BY_CAT = {};
const V16_ALL_CMDS = [];

for (const [cat, lista] of Object.entries(v16Data)) {
  V16_BY_CAT[cat] = [];
  for (const [cmdRaw, titulo, payload] of lista) {
    const cmd = cmdRaw.toLowerCase();
    V16_ALL_CMDS.push(cmd);
    V16_BY_CAT[cat].push(cmd);
    MAP_V16.set(cmd, { cat, titulo, payload });
  }
}

const pct = (rotulo) => {
  const n = Math.floor(Math.random() * 101);
  return `◈ *${rotulo}:* ${barraProgresso(n, 100, 10)}`;
};

const ppt = (jogada) => {
  const bot = escolher(['Pedra', 'Papel', 'Tesoura']);
  if (jogada === bot) return `◈ Você jogou *${jogada}* e eu joguei *${bot}* → *EMPATE!*`;
  const venceu = (jogada === 'Pedra' && bot === 'Tesoura') || (jogada === 'Papel' && bot === 'Pedra') || (jogada === 'Tesoura' && bot === 'Papel');
  return `◈ Você jogou *${jogada}* e eu joguei *${bot}* → *${venceu ? 'VOCÊ VENCEU! ★' : 'EU VENCI! ✦'}*`;
};

const DIN = {
  RANDOM_MAPA: () => `🗺️ Mapa sorteado: *${escolher(['Ilha Flutuante das Cerejeiras', 'Estação Subterrânea Neon', 'Castelo de Gelo Invertido', 'Telhados de Paris Chuvosa', 'Laboratório Abandonado na Floresta'])}*`,
  RANDOM_ARMA_OC: () => `⚔ Arma OC: *${escolher(['Lira Sônica', 'Lâminas Gêmeas de Cristal', 'Arco Estelar', 'Bastão Telescópico', 'Leque de Vento', 'Chicote Luminoso'])}*`,
  RANDOM_PODER_OC: () => `⚡ Poder OC: *${escolher(['Eco Temporal', 'Manipulação de Neve', 'Passos nas Sombras', 'Escudo de Som', 'Ilusões Espelhadas', 'Gravidade Zero'])}*`,
  RANDOM_SOBRENOME: () => `✦ Sobrenome: *${escolher(['Valmont', 'Laurent', 'Couffaine', 'Moreau', 'Delacroix', 'Aurelius', 'Takahashi', 'Bellamy'])}*`,
  RANDOM_NOME_OC: () => `✦ Nome OC: *${escolher(['Aiden', 'Noemi', 'Sora', 'Kael', 'Mireille', 'Ren', 'Lyra', 'Theo', 'Celine', 'Dante'])}*`,
  RANDOM_PET_OC: () => `🐾 Mascote OC: *${escolher(['Raposa Prateada', 'Coruja de Gelo', 'Gatinho Sombrio', 'Mini Dragão Turquesa', 'Fênix de Bolso'])}*`,
  RANDOM_OLHOS: () => `◈ Cor dos olhos: *${escolher(['Azul Turquesa', 'Âmbar Dourado', 'Violeta Lunar', 'Verde Esmeralda', 'Heterocromia Prata & Azul'])}*`,
  RANDOM_CABELO: () => `◈ Cabelo: *${escolher(['Preto com pontas turquesa', 'Platinado bagunçado', 'Castanho ondulado longo', 'Ruivo curto estiloso', 'Lilás pastel com trança'])}*`,
  RANDOM_PERS_OC: () => `◈ Personalidade: *${escolher(['Calmo e observador, mas leal até o fim', 'Sarcástico por fora, coração gigante por dentro', 'Sonhador criativo cheio de planos malucos', 'Estrategista silencioso que sempre prevê o próximo passo'])}*`,
  RANDOM_DEFEITO: () => `◈ Defeito realista: *${escolher(['Confia demais nas pessoas erradas', 'Se cobra perfeição o tempo todo', 'Age por impulso quando mexem com amigos', 'Esconde o que sente atrás de piadas'])}*`,
  RANDOM_OBJETIVO: () => `★ Objetivo OC: *${escolher(['Descobrir o segredo de um artefato antigo', 'Proteger sua cidade sem revelar quem é', 'Reunir uma equipe lendária', 'Dominar a música que muda realidades'])}*`,
  RANDOM_FACCAO: () => `◈ Clã/Facção: *${escolher(['Ordem do Tempo Ressonado', 'Guardiões da Cerejeira', 'Clã da Lua Prateada', 'Vanguarda Estelar'])}*`,
  RANDOM_ITEM_RARO: () => `💎 Item Lendário: *${escolher(['Ampulheta do Infinito', 'Palheta das Estrelas', 'Bússola dos Universos', 'Anel da Aurora'])}*`,
  RANDOM_POCAO_M: () => `🧪 Poção sorteada: *${escolher(['Elixir da Neblina', 'Poção Criogênica', 'Essência Lunar', 'Tônico de Velocidade'])}*`,
  RANDOM_BIOMA: () => `🌿 Bioma mágico: *${escolher(['Bosque das Cerejeiras Brilhantes', 'Deserto de Vidro Azul', 'Montanhas Flutuantes de Neve', 'Mar Bioluminescente'])}*`,
  RANDOM_VILAO_OC: () => `❖ Conceito de Vilão: *${escolher(['Colecionador de Memórias', 'Maestro do Silêncio', 'Arquiteto de Ilusões', 'Soberano das Sombras'])}*`,
  RANDOM_MISSAO_OC: () => `✦ Missão RPG: *${escolher(['Recuperar uma página perdida do Grimório', 'Desmascarar um impostor no baile', 'Proteger um portal instável por 5 turnos', 'Escortar um artefato até a Torre'])}*`,
  RANDOM_PLOT: () => `⚡ Plot Twist: *${escolher(['O aliado mais quieto sabia o segredo desde o início!', 'O objeto procurado estava o tempo todo à vista de todos!', 'O vilão na verdade estava tentando impedir uma ameaça ainda maior!'])}*`,
  RANDOM_CIDADE_OC: () => `🏙️ Cidade fictícia: *${escolher(['Lumière-sur-Mer', 'Valenwood', 'Aethelgard', 'Solaria', 'Noctis Bay'])}*`,
  RANDOM_REINO: () => `👑 Reino: *${escolher(['Reino da Aurora', 'Império de Cristal', 'Principado das Marés', 'Terras de Inverno'])}*`,
  RANDOM_PLANETA: () => `🪐 Planeta: *${escolher(['Vespera-9', 'Aurelia Prime', 'Cryos IV', 'Nébula Nova'])}*`,
  RANDOM_BANDA_N: () => `🎸 Banda: *${escolher(['Echoes of Paris', 'Neon Serpents', 'Midnight Chords', 'Cherry Static'])}*`,
  RANDOM_ALBUM_N: () => `💿 Álbum: *${escolher(['Second Chance Sessions', 'Luzes Sob a Neve', 'Frequência Infinita', 'Entre Dois Mundos'])}*`,
  RANDOM_FILME_I: () => `🎬 Ideia de filme: *${escolher(['Dois adolescentes descobrem um metrô que leva para qualquer ano da história', 'Uma banda descobre que suas músicas abrem portais mágicos', 'Um jogo 5v5 ganha vida própria no mundo real'])}*`,
  RANDOM_HQ: () => `💬 Tema HQ: *${escolher(['Um gato doméstico que acha que é super-herói da rua', 'Dois amigos tentando decifrar um mapa achado na escola', 'Um dia normal que vira caos quando o Wi-Fi cai'])}*`,
  RANDOM_PCT_CAOS: () => pct('Caos no Grupo'),
  RANDOM_PCT_ENERGIA: () => pct('Energia do Dia'),
  RANDOM_PCT_CRIA: () => pct('Criatividade'),
  RANDOM_PCT_ESTILO: () => pct('Estilo'),
  RANDOM_PCT_CARISMA: () => pct('Carisma'),
  RANDOM_PCT_CORAGEM: () => pct('Coragem'),
  RANDOM_PCT_SAB: () => pct('Sabedoria'),
  RANDOM_PCT_SORTE: () => pct('Sorte'),
  RANDOM_HUMOR_V16: () => `◈ Humor detectado: *${escolher(['Modo Paz & Música ♪', 'Pronto pra Resenha ✦', 'Bateria em 30% Precisando de Lanche 🍪', 'Criatividade no Taloo ⚡', 'Clima de Inverno Aconchegante ❄'])}*`,
  RANDOM_NUM100: () => `🎲 Número sorteado: *${Math.floor(Math.random() * 100) + 1}*!`,
  RANDOM_LETRA: () => `🔤 Letra sorteada: *${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.floor(Math.random() * 26)]}*!`,
  RANDOM_COR_V16: () => `🎨 Cor: *${escolher(['Turquesa', 'Rosa Pastel', 'Vinho', 'Dourado', 'Roxo Galáxia', 'Azul Meia-Noite', 'Esmeralda'])}*`,
  RANDOM_ANIMAL_V16: () => `🐾 Animal: *${escolher(['Raposa', 'Lobo Ártico', 'Gato Preto', 'Coruja', 'Tigre', 'Capivara', 'Dragão-de-Komodo', 'Golfinho'])}*`,
  RANDOM_PAIS_V16: () => `🌍 País: *${escolher(['França', 'Japão', 'Brasil', 'Suíça', 'Itália', 'Coreia do Sul', 'Canadá', 'Islândia', 'Grécia'])}*`,
  RANDOM_FRUTA_V16: () => `🍓 Fruta: *${escolher(['Morango', 'Manga', 'Uva Verde', 'Melancia', 'Maracujá', 'Cereja', 'Pêssego'])}*`,
  RANDOM_PIZZA_V16: () => `🍕 Pizza: *${escolher(['Calabresa', 'Quatro Queijos', 'Frango com Catupiry', 'Margherita', 'Portuguesa', 'Chocolate com Morango'])}*`,
  RANDOM_SORVETE_V16: () => `🍦 Sorvete: *${escolher(['Menta com Chocolate', 'Morango', 'Pistache', 'Baunilha', 'Flocos', 'Ninho Trufado'])}*`,
  RANDOM_INST_V16: () => `🎸 Instrumento: *${escolher(['Guitarra', 'Violão', 'Piano', 'Bateria', 'Violino', 'Baixo', 'Flauta', 'Ukulele'])}*`,
  RANDOM_ESP_V16: () => `🏅 Esporte: *${escolher(['Esgrima', 'Basquete', 'Futebol', 'Patinação no Gelo', 'Tênis', 'Vôlei', 'Natação'])}*`,
  RANDOM_MAT_V16: () => `📚 Matéria: *${escolher(['Matemática', 'História', 'Geografia', 'Ciências', 'Português', 'Inglês', 'Artes'])}*`,
  RANDOM_ELEM_V16: () => `✨ Elemento: *${escolher(['Água 🌊', 'Gelo ❄', 'Relâmpago ⚡', 'Vento ༄', 'Som ♪', 'Luz ★', 'Tempo ⏳'])}*`,
  RANDOM_EST_V16: () => `🌸 Estação: *${escolher(['Inverno ❄', 'Primavera 🌸', 'Outono 🍂', 'Verão ☀'])}*`,
  RANDOM_CLIMA_V16: () => `🌦️ Clima: *${escolher(['Chuva calma na janela', 'Neve caindo devagar', 'Sol fresco de outono', 'Noite estrelada limpa'])}*`,
  RANDOM_HORA_V16: () => `🕒 Hora da sorte: *${String(Math.floor(Math.random() * 24)).padStart(2, '0')}:${String(Math.floor(Math.random() * 60)).padStart(2, '0')}*`,
  RANDOM_DIA_V16: () => `📅 Dia: *${escolher(['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'])}*`,
  RANDOM_PPT_PEDRA: () => ppt('Pedra'),
  RANDOM_PPT_PAPEL: () => ppt('Papel'),
  RANDOM_PPT_TESOURA: () => ppt('Tesoura'),
  RANDOM_CARD_V16: () => `🃏 Carta tirada: *${escolher(['Viperion · Raridade Lendária ★', 'Ladybug Guardiã · Épica 🐞', 'Cat Noir Lunar · Épica 🐾', 'Rena Rouge Ilusão · Rara 🦊', 'Bunnyx Temporal · Lendária 🐇', 'Fei Wu Dragão · Lendária 🐉'])}*`,
  RANDOM_BAU_V16: () => `🎁 Dentro do baú você encontrou: *${escolher(['Uma palheta brilhante da sorte!', 'Um mapa secreto de Paris!', 'Uma caixa de macarons infinitos!', 'Um cristal de Segunda Chance!'])}*`,
  RANDOM_LUKA_V16: () => `🎸 *Luka diz:* _"${escolher(['Não força a nota — deixa o coração ditar o ritmo.', 'Sempre há tempo para afinar de novo e recomeçar.', 'Ouça com calma antes de decidir; a resposta já está aí dentro.'])}"_`,
  RANDOM_TIKKI_V16: () => `🐞 *Tikki diz:* _"${escolher(['Acredite na sua criatividade — você consegue!', 'Pequenos gestos gentis fazem milagres gigantes!', 'Nunca duvide do bem que você espalha!'])}"_`,
  RANDOM_PLAGG_V16: () => `🐾 *Plagg diz:* _"${escolher(['Menos estresse e mais queijo Camembert!', 'Se der preguiça, chama de pausa estratégica!', 'Destruição só com estilo — e depois um lanche!'])}"_`,
  RANDOM_SASS_V16: () => `🐍 *Sass diz:* _"${escolher(['Ssss... a intuição nunca engana quem escuta em silêncio.', 'Cada erro é apenas um ensaio antes do acerto.', 'O tempo recompensa quem tem paciência.'])}"_`,
  RANDOM_FU_V16: () => `🐢 *Mestre Fu diz:* _"${escolher(['O equilíbrio entre força e bondade forma o verdadeiro guardião.', 'Um passo sereno vai mais longe que cem passos apressados.'])}"_`
};

async function handleExpansaoV16(cmd, ctx) {
  if (!MAP_V16.has(cmd)) return false;
  const { sock, from, msg, pushName, args } = ctx;
  const { titulo, payload } = MAP_V16.get(cmd);

  const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
    || msg.message?.extendedTextMessage?.contextInfo?.participant;
  const alvo = args.join(' ').replace(/@\d+/g, '').trim() || (mentioned ? `@${mentioned.split('@')[0]}` : 'o grupo');
  const mentions = mentioned ? [mentioned] : undefined;

  let corpo = DIN[payload] ? DIN[payload]() : payload;
  corpo = corpo.replace(/\$\{user\}/g, pushName).replace(/\$\{alvo\}/g, alvo);

  await sock.sendMessage(from, { text: decorarNatal(titulo, corpo), mentions }, { quoted: msg });
  return true;
}

module.exports = { handleExpansaoV16, V16_ALL_CMDS, V16_BY_CAT };
