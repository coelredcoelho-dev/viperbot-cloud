const GAMES_CATALOG_V36 = [
  // Tabuleiro & Estratégia (1v1 / 2v2 / Solo)
  { slug: 'velha',        nome: 'Jogo da Velha Neon',      cat: 'tabuleiro', modos: ['1v1', 'solo'], icone: '❌', desc: 'Clássico 3×3 em tempo real contra amigo ou IA invencível' },
  { slug: 'velha2v2',     nome: 'Super Velha 4×4 (2v2)',   cat: 'tabuleiro', modos: ['2v2', '1v1'],  icone: '🔷', desc: 'Tabuleiro 4×4 por equipes (Azul vs Turquesa) — faça 4 em linha!' },
  { slug: 'connect4',     nome: 'Ligue 4 Viperion',        cat: 'tabuleiro', modos: ['1v1', 'solo'], icone: '🔵', desc: 'Solte fichas coloridas em 7×6 e conecte 4 antes do rival!' },
  { slug: 'damas',        nome: 'Damas Neon',              cat: 'tabuleiro', modos: ['1v1', 'solo'], icone: '🔴', desc: 'Damas completas com capturas e coroação em tempo real' },
  { slug: 'xadrez',       nome: 'Xadrez Relâmpago',        cat: 'tabuleiro', modos: ['1v1', 'solo'], icone: '♟️', desc: 'Partida rápida de xadrez 1v1 com peças reais e captura' },
  { slug: 'batalhanaval', nome: 'Batalha Naval',           cat: 'tabuleiro', modos: ['1v1', 'solo'], icone: '🚢', desc: 'Encontre e afunde a frota inimiga no radar oceânico 8×8' },
  { slug: 'reversi',      nome: 'Othello / Reversi',       cat: 'tabuleiro', modos: ['1v1', 'solo'], icone: '⚫', desc: 'Cerque e vire as peças do adversário para dominar o tabuleiro' },
  { slug: 'campo',        nome: 'Campo Minado Pro',        cat: 'tabuleiro', modos: ['solo'],        icone: '💣', desc: 'Desarme todas as minas com bandeiras e cronômetro ao vivo' },
  { slug: '2048',         nome: '2048 Turquesa',           cat: 'tabuleiro', modos: ['solo'],        icone: '🔢', desc: 'Deslize e combine blocos brilhantes até chegar ao 2048!' },
  { slug: 'memoria',      nome: 'Memória Viperion',        cat: 'tabuleiro', modos: ['1v1', 'solo'], icone: '🃏', desc: 'Encontre os pares combinando cartas neon em menos jogadas' },
  { slug: 'sudoku',       nome: 'Sudoku Relâmpago 6×6',    cat: 'tabuleiro', modos: ['solo'],        icone: '🧩', desc: 'Complete a grade 6×6 sem repetir números em linhas ou blocos' },

  // Arcade 60fps em HTML5 Canvas
  { slug: 'viperdash',    nome: 'Viper Dash (Speedy Run)', cat: 'arcade',    modos: ['solo'],        icone: '⚡', desc: 'Corra a 60fps coletando rings, use BOOST e pule o laser vermelho + Boss!' },
  { slug: 'pong',         nome: 'Cyber Pong',              cat: 'arcade',    modos: ['1v1', 'solo'], icone: '🏓', desc: 'Pong 60fps em Canvas com bola acelerada e física neon' },
  { slug: 'airhockey',    nome: 'Air Hockey Neon',         cat: 'arcade',    modos: ['1v1', 'solo'], icone: '🏒', desc: 'Mesa de Air Hockey em Canvas — marque 7 gols primeiro!' },
  { slug: 'snake',        nome: 'Snake Viperion',          cat: 'arcade',    modos: ['solo'],        icone: '🐍', desc: 'Cobra bioluminescente 60fps com combos e velocidade progressiva' },
  { slug: 'dino',         nome: 'Viper Dino Runner',       cat: 'arcade',    modos: ['solo'],        icone: '🦖', desc: 'Corra, pule cactos e desvie de meteoros em 60fps real!' },
  { slug: 'flappy',       nome: 'Flappy Kwami',            cat: 'arcade',    modos: ['solo'],        icone: '🦋', desc: 'Voe pelos portais de luz sem bater nos pilares!' },
  { slug: 'breakout',     nome: 'Brick Breaker Neon',      cat: 'arcade',    modos: ['solo'],        icone: '🧱', desc: 'Quebre todos os blocos luminosos com a barra energética' },
  { slug: 'spaceshooter', nome: 'Galáxia Shooter',         cat: 'arcade',    modos: ['solo'],        icone: '🚀', desc: 'Pilote sua nave espacial e destrua ondas de inimigos!' },
  { slug: 'tetris',       nome: 'Neon Blocks (Tetris)',    cat: 'arcade',    modos: ['solo'],        icone: '🟦', desc: 'Encaixe peças que caem e limpe linhas em velocidade turbo' },
  { slug: 'penalti',      nome: 'Disputa de Pênaltis',     cat: 'arcade',    modos: ['1v1', 'solo'], icone: '⚽', desc: 'Escolha o canto do chute ou da defesa em 5 cobranças!' },
  { slug: 'corrida',      nome: 'Corrida Turbo',           cat: 'arcade',    modos: ['1v1', '2v2', 'solo'], icone: '🏎️', desc: 'Acelere na pista neon desviando de obstáculos até a linha final!' },
  { slug: 'labirinto',    nome: 'Fuga do Labirinto',       cat: 'arcade',    modos: ['1v1', 'solo'], icone: '🌀', desc: 'Ache a saída do labirinto gerado na hora antes do rival!' },

  // Party Multiplayer (1v1 & 2v2 em Tempo Real!)
  { slug: 'caboguerra',   nome: 'Cabo de Guerra Live',     cat: 'party',     modos: ['1v1', '2v2'],  icone: '🪢', desc: 'Toque freneticamente para puxar a corda pro seu time em tempo real!' },
  { slug: 'clicker2v2',   nome: 'Batalha de Cliques 2v2',  cat: 'party',     modos: ['2v2', '1v1'],  icone: '⚡', desc: '20 segundos de cliques frenéticos — Equipe A vs Equipe B!' },
  { slug: 'reacao',       nome: 'Duelo de Reflexo',        cat: 'party',     modos: ['1v1', 'solo'], icone: '🎯', desc: 'Espere ficar TURQUESA e toque primeiro — medido em milissegundos!' },
  { slug: 'simon',        nome: 'Melodia do Luka (Genius)',cat: 'party',     modos: ['solo'],        icone: '🎸', desc: 'Memorize e repita a sequência luminosa com notas musicais reais!' },
  { slug: 'digitacao',    nome: 'Corrida de Digitação',    cat: 'party',     modos: ['1v1', '2v2', 'solo'], icone: '⌨️', desc: 'Quem digita a frase mais rápido em PPM (palavras por minuto)?' },
  { slug: 'pptarena',     nome: 'PPT Lagarto Spock',       cat: 'party',     modos: ['1v1', '2v2', 'solo'], icone: '✂️', desc: 'Arena de Pedra, Papel, Tesoura, Lagarto e Spock em rodadas!' },
  { slug: 'desenho',      nome: 'Desenhe & Adivinhe',      cat: 'party',     modos: ['1v1', '2v2'],  icone: '🎨', desc: 'Canvas ao vivo compartilhado: um desenha e os outros adivinham!' },

  // Palavras, Quiz & Cartas
  { slug: 'termo',        nome: 'Termo VIP (Wordle)',      cat: 'palavras',  modos: ['solo'],        icone: '🟩', desc: 'Descubra a palavra secreta de 5 letras em até 6 tentativas!' },
  { slug: 'forca',        nome: 'Forca Interativa',        cat: 'palavras',  modos: ['1v1', 'solo'], icone: '🪢', desc: 'Teclado completo e boneco desenhado ao vivo — salve o personagem!' },
  { slug: 'quizarena',    nome: 'Quiz Arena Live',         cat: 'palavras',  modos: ['1v1', '2v2', 'solo'], icone: '🏆', desc: 'Batalha de perguntas rápidas com cronômetro e placar ao vivo!' },
  { slug: 'anagramaweb',  nome: 'Anagrama Neon Live',      cat: 'palavras',  modos: ['1v1', 'solo'], icone: '🔤', desc: 'Toque nas letras embaralhadas na ordem certa contra o relógio!' },
  { slug: 'matduelo',     nome: 'Duelo Matemático',        cat: 'palavras',  modos: ['1v1', 'solo'], icone: '🧮', desc: 'Resolva contas relâmpago mais rápido que o seu oponente!' },
  { slug: 'blackjack',    nome: 'Blackjack 21 VIP',        cat: 'palavras',  modos: ['solo'],        icone: '🂡', desc: 'Chegue o mais perto de 21 sem estourar contra a banca!' },
  { slug: 'roleta',       nome: 'Roleta da Sorte Viper',   cat: 'palavras',  modos: ['solo'],        icone: '🎡', desc: 'Gire a roleta animada em Canvas e acumule fichas virtuais!' },
  // 8 NOVOS JOGOS LIVE v39 (Total: 45 Jogos em Tempo Real!)
  { slug: 'aimtrainer',   nome: 'Aim Trainer Neon',        cat: 'arcade',    modos: ['solo'],        icone: '🎯', desc: 'Acerte o máximo de alvos luminosos em 30 segundos — mede precisão!' },
  { slug: 'towerstack',   nome: 'Torre Neon (Stack)',      cat: 'arcade',    modos: ['solo'],        icone: '🏗️', desc: 'Empilhe blocos em movimento a 60fps com precisão milimétrica!' },
  { slug: 'whackkwami',   nome: 'Caça-Akuma 30s',          cat: 'party',     modos: ['1v1', 'solo'], icone: '🦋', desc: 'Acerte os Akumas roxos que surgem — NÃO clique nos Kwamis aliados!' },
  { slug: 'colormatch',   nome: 'Stroop Rush (Cor Real)',  cat: 'party',     modos: ['1v1', 'solo'], icone: '🌈', desc: 'A cor da palavra bate com o texto? Teste seu cérebro contra o tempo!' },
  { slug: 'fruitslice',   nome: 'Cyber Crystal Slice',     cat: 'arcade',    modos: ['solo'],        icone: '⚔️', desc: 'Deslize o dedo para fatiar cristais no ar sem encostar nas bombas!' },
  { slug: 'guitarviper',  nome: 'Guitar Hero Viper',       cat: 'arcade',    modos: ['solo'],        icone: '🎸', desc: 'Toque nas 4 cordas da guitarra do Luka quando as notas cruzarem a linha!' },
  { slug: 'cartaselem',   nome: 'Duelo Elemental 1v1',     cat: 'tabuleiro', modos: ['1v1', 'solo'], icone: '🔥', desc: 'Batalha estratégica de cartas elementais (Fogo, Água, Planta, Raio, Sombra)!' },
  { slug: 'escapemeteor', nome: 'Chuva de Meteoros 60fps', cat: 'arcade',    modos: ['solo'],        icone: '☄️', desc: 'Desvie de meteoros e colete estrelas de energia na órbita!' },
  // 5 NOVOS JOGOS LIVE v41 (Total: 50 Jogos em Tempo Real!)
  { slug: 'pacviper',     nome: 'Pac-Viper Neon',          cat: 'arcade',    modos: ['solo'],        icone: '🟡', desc: 'Coma todas as notas musicais no labirinto fugindo dos fantasmas!' },
  { slug: 'neonjump',     nome: 'Neon Sky Jump',           cat: 'arcade',    modos: ['solo'],        icone: '⬆️', desc: 'Pule de plataforma em plataforma subindo o mais alto possível!' },
  { slug: 'mathrush2v2',  nome: 'Math Rush 2v2',           cat: 'palavras',  modos: ['2v2', '1v1', 'solo'], icone: '⚡', desc: 'Corrida de contas relâmpago em 30s — Equipe A vs Equipe B!' },
  { slug: 'dodgeballs',   nome: 'Arena Dodge 60fps',       cat: 'arcade',    modos: ['solo'],        icone: '🟣', desc: 'Desvie de esferas quicando cada vez mais rápido na arena neon!' },
  { slug: 'wordchain',    nome: 'Corrente de Palavras',    cat: 'palavras',  modos: ['1v1', 'solo'], icone: '🔗', desc: 'Digite uma palavra que comece com a última letra antes do tempo zerar!' }
];

const GAME_BY_SLUG = new Map(GAMES_CATALOG_V36.map(g => [g.slug, g]));

module.exports = { GAMES_CATALOG_V36, GAME_BY_SLUG };
