const { decorarNatal, escolher } = require('../utils/natal');
const { resolverNomeLimpo } = require('../utils/jidResolver');
const { gerarCardBrincadeiraV42 } = require('../utils/cardsV42');
const { modoBrincadeiraAtivo } = require('./brincadeirasProV40');
const brincData = require('../data/brincadeiras100_v42.json');

const BRINC_MAP = new Map(brincData.map(b => [b.cmd, b]));
const ALL_BRINCADEIRAS_100_V42_COMMANDS = brincData.map(b => b.cmd);

const POOLS_V42 = {
  cargo: ['CEO do Caos', 'Diretor de Memes', 'Estagiário do Café', 'Chefe das Fofocas', 'Mente Brilhante do TI', 'Gerente da Soneca', 'Presidente da Zoeira'],
  frase: ['pronto pra festa inteira!', 'precisando de recarga urgente no sofá!', 'só responde se for assunto bom!', 'modo avião ativado!'],
  premio: ['uma pizza família quentinha', 'um boleto pago misteriosamente', 'um ingresso VIP pro show dos sonhos', 'um pacote de figurinhas raras', 'um café gelado lendário'],
  poder: ['Teletransporte pra nunca mais atrasar', 'Ler pensamentos no grupo', 'Parar o tempo pra dormir mais 2h', 'Super Velocidade pra digitar', 'Invisibilidade social em festas'],
  animal: ['Lobo Estrategista', 'Gato Dono da Casa', 'Capivara Zen', 'Raposa Esperta', 'Coruja da Madrugada', 'Tigre de Atitude', 'Pato do Caos'],
  cor: ['Turquesa Elétrico', 'Violeta Cósmico', 'Dourado Solar', 'Azul Safira', 'Rosa Neon', 'Esmeralda Pura'],
  prof: ['Influencer Bilionário', 'Piloto de Fórmula 1', 'Chef 3 Estrelas', 'Diretor de Cinema', 'Astronauta Explorer', 'Criador de Games Mundial'],
  filme: ['Comédia Caótica de Sucesso', 'Aventura Épica no Espaço', 'Suspense Cheio de Reviravoltas', 'Romance Digno de Oscar', 'Ação em Alta Velocidade'],
  oscar: ['Melhor Drama por Motivo Pequeno', 'Sumir e Voltar como se Nada Tivesse Acontecido', 'Melhor Timing de Figurinha', 'Protagonista do Chat', 'Conselheiro Oficial do Grupo'],
  mania: ['abrir a geladeira sem fome nenhuma', 'ensaiar discussões no chuveiro', 'dizer "já tô indo" ainda deitado', 'ler a mensagem na notificação e responder 3h depois', 'rir da própria piada antes de contar'],
  prev: ['Uma surpresa ótima chega antes do fim de semana!', 'Confie na sua intuição — uma boa notícia vem aí!', 'Hoje é dia de rir alto e ignorar estresse bobo!', 'Alguém no grupo vai te fazer dar uma risada sincera hoje!'],
  titulo: ['Duque da Madrugada', 'Majestade do Bom Humor', 'Barão dos Memes', 'Soberano(a) do Carisma', 'Lorde da Tranquilidade'],
  elem: ['Fogo', 'Água', 'Relâmpago', 'Vento', 'Cristal', 'Estrela'],
  classe: ['Mago Arcano', 'Paladino Invencível', 'Ladino das Sombras', 'Bardo Lendário', 'Arqueiro Preciso', 'Alquimista Genial'],
  papel: ['O Cérebro do Plano', 'O Piloto de Fuga', 'O Hacker da Equipe', 'O Que Distrai os Guardas', 'O Que Esquece o Plano e Improvisa'],
  epoca: ['Anos 80 Neon', 'Futuro Cyberpunk 2099', 'Era Medieval de Castelos', 'Anos 2000 Clássicos', 'Era dos Exploradores Marítimos'],
  comida: ['Pizza 4 Queijos', 'Hambúrguer Artesanal', 'Açaí Caprichado', 'Sushi Premium', 'Batata Frita Crocante', 'Brownie com Sorvete'],
  ritmo: ['Pop Animado', 'Rock Clássico', 'Lo-Fi Relaxante', 'Eletrônica Neon', 'Pagode de Domingo', 'Indie Acústico']
};

async function handleBrincadeiras100V42(cmd, ctx) {
  const item = BRINC_MAP.get(cmd);
  if (!item) return false;

  const { sock, from, msg, sender, pushName } = ctx;
  if (!modoBrincadeiraAtivo(from)) {
    await sock.sendMessage(from, { text: decorarNatal('🎭 Modo Brincadeira Desativado', 'Os ADMs pausaram as brincadeiras neste grupo (*!modobrincadeira 1*).') }, { quoted: msg });
    return true;
  }

  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const qInfo = m?.extendedTextMessage?.contextInfo;
  const ments = qInfo?.mentionedJid || [];

  let j1 = sender;
  let j2 = null;

  if (item.dupla) {
    if (ments.length >= 2) {
      j1 = ments[0];
      j2 = ments[1];
    } else if (ments.length === 1) {
      j1 = sender;
      j2 = ments[0];
    } else if (qInfo?.participant && qInfo.participant !== sender) {
      j1 = sender;
      j2 = qInfo.participant;
    } else if (from.endsWith('@g.us')) {
      // Sorteia MEMBRO REAL do grupo!
      try {
        const meta = await sock.groupMetadata(from);
        const outros = (meta?.participants || []).map(p => p.id).filter(id => id && id !== sender);
        if (outros.length) j2 = outros[Math.floor(Math.random() * outros.length)];
      } catch {}
    }
    if (!j2) j2 = sender;
  } else {
    j1 = ments[0] || qInfo?.participant || sender;
  }

  const p1 = resolverNomeLimpo(j1, j1 === sender ? pushName : 'Membro 1');
  const p2 = j2 ? resolverNomeLimpo(j2, j2 === sender ? pushName : 'Membro 2') : '';
  const pct = Math.floor(Math.random() * 101);
  const nota10 = (Math.random() * 4 + 6).toFixed(1);

  let textoRes = item.tpl
    .replace(/\{p1\}/g, p1)
    .replace(/\{p2\}/g, p2 || 'alguém do grupo')
    .replace(/\{pct\}/g, String(pct))
    .replace(/\{nota10\}/g, nota10);

  for (const [k, arr] of Object.entries(POOLS_V42)) {
    textoRes = textoRes.replace(new RegExp(`\\{${k}\\}`, 'g'), escolher(arr));
  }

  let av1 = null, av2 = null;
  try { av1 = await sock.profilePictureUrl(j1, 'image'); } catch {}
  if (j2) { try { av2 = await sock.profilePictureUrl(j2, 'image'); } catch {} }

  const paletas = [
    ['#48f5c7', '#38bdf8'], ['#f472b6', '#c084fc'], ['#facc15', '#fb923c'], ['#4ade80', '#22d3ee']
  ];
  const [cor1, cor2] = escolher(paletas);
  const notaBadge = item.dupla ? `${pct}%` : (item.tpl.includes('{pct}') ? `${pct}%` : (item.tpl.includes('{nota10}') ? `${nota10}/10` : ''));

  let card = null;
  try {
    card = await gerarCardBrincadeiraV42({
      titulo: item.titulo,
      subtitulo: item.dupla ? 'INTERAÇÃO ENTRE MEMBROS DO GRUPO' : 'BRINCADEIRA DO GRUPO',
      nome1: p1,
      nome2: p2,
      resultado: textoRes,
      nota: notaBadge,
      av1Url: av1,
      av2Url: av2,
      cor1,
      cor2
    });
  } catch {}

  const mentions = j2 ? [j1, j2] : [j1];
  const cap = decorarNatal(`🎭 ${item.titulo}`, `✨ ${textoRes}`);
  await sock.sendMessage(from, card ? { image: card, caption: cap, mentions } : { text: cap, mentions }, { quoted: msg });
  return true;
}

module.exports = {
  handleBrincadeiras100V42,
  ALL_BRINCADEIRAS_100_V42_COMMANDS
};
