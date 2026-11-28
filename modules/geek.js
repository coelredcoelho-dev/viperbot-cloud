const { decorarNatal, escolher } = require('../utils/natal');

const MARVEL_INFO = {
  homemaranha: '🕷 *Homem-Aranha (Peter Parker):* Com grandes poderes vêm grandes responsabilidades! Agilidade sobre-humana, Sentido Aranha e lançadores de teia em Nova York.',
  joiasinfinito: '◈ *As 6 Joias do Infinito:*\n• Espaço (Azul)\n• Mente (Amarela)\n• Realidade (Vermelha)\n• Poder (Roxa)\n• Tempo (Verde)\n• Alma (Laranja)',
  vingadores: '◈ *Vingadores:* Os heróis mais poderosos da Terra reunidos para enfrentar ameaças que nenhum herói conseguiria deter sozinho.',
  homemdeferro: '◈ *Homem de Ferro (Tony Stark):* Gênio bilionário criador das armaduras Mark e do Reator Arc.',
  capitaoamerica: '◈ *Capitão América (Steve Rogers):* Símbolo de coragem com o escudo de Vibranium.',
  thor: '◈ *Thor Odinson:* Deus do Trovão de Asgard, portador do Mjolnir e do Rompe-Tormentas.',
  doutorestranho: '◈ *Doutor Estranho:* Mestre das Artes Místicas e guardião das dimensões do Multiverso.',
  yelena: '◈ *Yelena Belova:* Espiã formidável, sarcástica e habilidosa, herdeira do manto da Viúva Negra.',
  multiverso: '◈ *Multiverso:* Infinitas realidades paralelas onde escolhas diferentes criam novas versões dos heróis!'
};

const GAMES_INFO = {
  minecraftseed: () => `◈ *Seed Sugerida de Minecraft:* \`${Math.floor(Math.random() * 899999999) - 450000000}\` — Explore vilas, biomas de cerejeira (Cherry Blossom) e montanhas nevadas!`,
  minecraftbuild: () => `◈ *Ideia de Construção Minecraft:* ${escolher(['Torre de Observação em Bioma de Cerejeira', 'Padaria Parisiense com Telhado Escuro', 'Estação de Waystone Subterrânea Iluminada', 'Chalé de Inverno com Lareira e Ponte de Madeira'])}`,
  minecraftreceita: () => `◈ *Receita Clássica:* ${escolher(['Mesa de Encantamentos: 4 Obsidianas + 2 Diamantes + 1 Livro', 'Bolo: 3 Leites + 2 Açúcares + 1 Ovo + 3 Trigos', 'Lanterna: 8 Pepitas de Ferro + 1 Tocha'])}`,
  robloxideia: () => `◈ *Ideia de Jogo no Roblox Studio:* ${escolher(['Arena Assimétrica 5v5 com Cápsulas de Cura e Mapas Customizados', 'Jogo de Mistério & Detetive em Mansão Nevada', 'RPG Musical em Paris com Habilidades de Tempo'])}`,
  robloxdica: () => `◈ *Dica de Roblox Studio (Luau):* Use \`ModuleScripts\` em \`ReplicatedStorage\` para compartilhar configurações de armas/habilidades entre Cliente e Servidor sem duplicar código!`,
  bitlifeideia: () => `◈ *Desafio no BitLife:* Comece do zero, vire Astro de Cinema ou Político famoso e chegue a 1 bilhão sem ser pego!`
};

const ALL_GEEK_COMMANDS = [
  // Marvel & Heróis (15)
  'homemaranha', 'joiasinfinito', 'vingadores', 'homemdeferro', 'capitaoamerica',
  'thor', 'doutorestranho', 'yelena', 'multiverso', 'batman',
  'superman', 'flash', 'heroisorteio', 'batalhamarvel', 'citacaomarvel',
  // Games: Minecraft, Roblox & Cultura Gamer (20)
  'minecraftseed', 'minecraftbuild', 'minecraftreceita', 'minecraftbioma', 'minecraftmob',
  'minecraftenchant', 'minecraftdica', 'robloxideia', 'robloxdica', 'robloxavatar',
  'bitlifeideia', 'bossgame', 'classerpg', 'lootlendario', 'easteregg',
  'rankinggamer', 'desafiogamer', 'recomendarjogo', 'frasedegame', 'buildsecreta',
  // Animes & Cultura Pop (20)
  'recomendareanime', 'sortearanime', 'citacaoanime', 'naruto', 'onepiece',
  'dragonball', 'demonslayer', 'jujutsu', 'myhero', 'deathnote',
  'attackontitan', 'spyfamily', 'pokemon', 'sortearpokemon', 'tipopokemon',
  'poderanime', 'openingtop', 'vilaoanime', 'protagonista', 'quizgeek'
];

async function handleGeek(cmd, ctx) {
  const { sock, from, msg, pushName } = ctx;
  if (!ALL_GEEK_COMMANDS.includes(cmd)) return false;

  if (MARVEL_INFO[cmd]) {
    await sock.sendMessage(from, { text: decorarNatal(`Geek · ${cmd}`, MARVEL_INFO[cmd]) }, { quoted: msg });
    return true;
  }

  if (GAMES_INFO[cmd]) {
    await sock.sendMessage(from, { text: decorarNatal(`Games · ${cmd}`, GAMES_INFO[cmd]()) }, { quoted: msg });
    return true;
  }

  const extras = {
    heroisorteio: `✦ Seu herói sorteado hoje é: *${escolher(['Homem-Aranha', 'Homem de Ferro', 'Doutor Estranho', 'Yelena Belova', 'Thor', 'Pantera Negra', 'Feiticeira Escarlate'])}*!`,
    batalhamarvel: `⚔ *DUELO:* ${escolher(['Homem-Aranha vs Doutor Estranho', 'Thor vs Homem de Ferro', 'Capitão América vs Soldado Invernal'])} — Quem venceria na opinião do grupo?`,
    citacaomarvel: `◈ _"${escolher(['Eu sou o Homem de Ferro.', 'Com grandes poderes vêm grandes responsabilidades.', 'Eu posso fazer isso o dia todo.', 'Eu te amo mil milhões.'])}"_`,
    minecraftbioma: `◈ Bioma sorteado para sua base: *${escolher(['Bosque de Cerejeira (Cherry Grove)', 'Picos Nevados', 'Caverna Exuberante (Lush Cave)', 'Floresta de Taiga', 'Ilha de Cogumelos'])}*!`,
    minecraftmob: `◈ Mob do dia: *${escolher(['Allay', 'Axolote Rosa', 'Raposa da Neve', 'Warden', 'Enderman', 'Golem de Ferro'])}*!`,
    minecraftenchant: `◈ Encantamento lendário: *${escolher(['Remendo (Mending)', 'Fortuna III', 'Toque Suave', 'Inquebrável III', 'Aspecto Flamejante II'])}*!`,
    recomendareanime: `✦ Recomendação de Anime: *${escolher(['Demon Slayer', 'Jujutsu Kaisen', 'Spy x Family', 'Fullmetal Alchemist: Brotherhood', 'Haikyuu!!', 'Frieren'])}*!`,
    sortearpokemon: `✦ Um *${escolher(['Pikachu', 'Eevee', 'Lucario', 'Gengar', 'Umbreon', 'Greninja', 'Sylveon', 'Dragonite'])}* selvagem apareceu para *${pushName}*!`,
    lootlendario: `★ *${pushName}* abriu um baú mítico e dropou: *${escolher(['Espada de Netherite Encantada', 'Escudo de Vibranium', 'Relógio Cósmico do Multiverso', 'Guitarra Elétrica Lendária'])}*!`,
    quizgeek: `◈ *Quiz Geek:* Quantas Joias do Infinito existem na Manopla? (Dica: use *!joiasinfinito* para conferir!)`
  };

  await sock.sendMessage(from, {
    text: decorarNatal(`Universo Geek · ${cmd}`, extras[cmd] || `✦ Comando geek *!${cmd}* ativado para *${pushName}*!`)
  }, { quoted: msg });
  return true;
}

module.exports = { handleGeek, ALL_GEEK_COMMANDS };
