const { decorarNatal, escolher } = require('../utils/natal');
const { resolverNomeLimpo, resolverJidUnificado } = require('../utils/jidResolver');
const { gerarCardUniversalAutoAsync } = require('../utils/cardsV23');
const { gerarCardBrincadeiraV42 } = require('../utils/cardsV42');
const data500 = require('../data/expansao500_v47.json');

const MAP_500_V47 = new Map(data500.map(x => [x.cmd, x]));
const ALL_EXP500_V47_COMMANDS = data500.map(x => x.cmd);

const CORES_CAT_47 = {
  NATAL_ANO_NOVO: ['#24060f', '#072a1f', '#fde047', '#f43f5e'],
  MUSICA_PALCO:   ['#061a26', '#1e0b33', '#48f5c7', '#f472b6'],
  MUNDO_GAMER:    ['#041224', '#150c30', '#38bdf8', '#48f5c7'],
  ESPACO_CIENCIA: ['#040d21', '#140c36', '#60a5fa', '#c084fc'],
  CULINARIA_DOCES:['#210f06', '#331410', '#fb923c', '#fde047'],
  NATUREZA_ANIMAIS:['#041f14', '#083623', '#4ade80', '#48f5c7'],
  VIAGENS_CULTURAS:['#051829', '#0c2c42', '#38bdf8', '#facc15'],
  ARTE_ESTETICA:  ['#1f0821', '#2d0c2e', '#f472b6', '#48f5c7'],
  MENTE_ENIGMAS:  ['#090d26', '#1a1545', '#a855f7', '#38bdf8'],
  RESENHA_GRUPO:  ['#1c0618', '#082624', '#48f5c7', '#f43f5e']
};

const FRASES_POR_CAT = {
  NATAL_ANO_NOVO: [
    '{u} acendeu a magia natalina do grupo com {pct}% de espírito festivo e ótimas energias para 2027!',
    'Sinos de Natal tocaram para {u}: surpresa especial destravada com brilho {pct}%!',
    '{u} espalhou clima de festa, luzinhas douradas e alegria por todo o chat ({nota}/10)!'
  ],
  MUSICA_PALCO: [
    '{u} subiu no palco e levantou a plateia com uma apresentação nota {nota}/10 ({pct}% aplausos)!',
    'A trilha sonora de {u} bateu {pct}% de sintonia perfeita — som digno de disco de platina!',
    '{u} soltou um acorde lendário que deixou todo o grupo no ritmo ({nota}/10)!'
  ],
  MUNDO_GAMER: [
    '{u} mandou uma jogada digna de campeonato mundial — taxa de vitória {pct}% (Nota {nota}/10)!',
    'Loot raro liberado para {u}: equipamento nível épico com bônus de {pct}%!',
    '{u} carregou o time nas costas com desempenho {pct}% e garantiu o MVP da rodada!'
  ],
  ESPACO_CIENCIA: [
    '{u} registrou uma descoberta espacial fascinante — precisão científica de {pct}%!',
    'Sinal estelar captado por {u}: coordenadas mapeadas com sucesso rumo às estrelas ({nota}/10)!',
    'Experimento de {u} aprovado no laboratório orbital com eficiência de {pct}%!'
  ],
  CULINARIA_DOCES: [
    '{u} preparou uma delícia digna de 3 estrelas Michelin — sabor avaliado em {nota}/10!',
    'Aroma irresistível na cozinha de {u}: nota {nota}/10 e {pct}% de aprovação do grupo!',
    '{u} garantiu a melhor receita da noite — todo mundo pediu repeteco ({pct}%)!'
  ],
  NATUREZA_ANIMAIS: [
    '{u} explorou uma paisagem incrível da natureza com energia renovada em {pct}%!',
    'Encontro raro na natureza: {u} registrou uma cena digna de documentário nota {nota}/10!',
    'Paz natural em {pct}% para {u} — equilíbrio perfeito entre céu, mar e floresta!'
  ],
  VIAGENS_CULTURAS: [
    'Passaporte carimbado para {u}! Próxima parada dos sonhos com {pct}% de chance de ser inesquecível!',
    '{u} embarcou numa viagem cultural incrível — roteiro avaliado em {nota}/10!',
    'Mala pronta e janela do avião garantida para {u} ({pct}% modo férias ativado)!'
  ],
  ARTE_ESTETICA: [
    '{u} criou uma composição visual super limpa e elegante — estética nota {nota}/10!',
    'Inspiração artística de {u} atingiu {pct}%: paleta harmônica e criatividade lá no alto!',
    'Obra digna de galeria assinada por {u} ({pct}% originalidade)!'
  ],
  MENTE_ENIGMAS: [
    '{u} decifrou o desafio mental com {pct}% de precisão lógica — mente super afiada!',
    'Insight brilhante de {u}: raciocínio avaliado em {nota}/10 pela banca!',
    '{u} enxergou o detalhe escondido que quase ninguém percebeu ({pct}% foco)!'
  ],
  RESENHA_GRUPO: [
    '{u} e {a} garantiram {pct}% da resenha e boas risadas do grupo hoje!',
    '{u} entregou o destaque especial para {a} com selo de aprovação {nota}/10!',
    'Sintonia de {u} com {a} bateu {pct}% — parceria oficial do grupo!'
  ]
};

async function buscarFotoPerfil(sock, jid) {
  if (!jid) return null;
  for (const c of [...new Set([jid, resolverJidUnificado(jid)].filter(Boolean))]) {
    try {
      const u = await Promise.race([sock.profilePictureUrl(c, 'image'), new Promise(r => setTimeout(() => r(null), 1100))]);
      if (u) return u;
    } catch {}
  }
  return null;
}

async function handleExpansao500V47(cmd, ctx) {
  const item = MAP_500_V47.get(cmd);
  if (!item) return false;

  const { sock, from, msg, sender, pushName } = ctx;
  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const qInfo = m?.extendedTextMessage?.contextInfo;
  const mentioned = qInfo?.mentionedJid?.[0] || qInfo?.participant || null;

  let alvoJid = mentioned;
  if (!alvoJid && item.usaAlvo && from.endsWith('@g.us')) {
    try {
      const meta = await sock.groupMetadata(from);
      const outros = (meta?.participants || []).map(p => p.id).filter(id => id && id !== sender);
      if (outros.length) alvoJid = escolher(outros);
    } catch {}
  }

  const uNome = resolverNomeLimpo(sender, pushName);
  const aNome = alvoJid ? resolverNomeLimpo(alvoJid, 'Amigo') : 'o grupo todo';
  const pct = Math.floor(Math.random() * 46) + 55;
  const nota = (Math.random() * 2.5 + 7.5).toFixed(1);
  const pool = FRASES_POR_CAT[item.cat] || FRASES_POR_CAT.NATAL_ANO_NOVO;
  const texto = escolher(pool)
    .replace(/\{u\}/g, uNome)
    .replace(/\{a\}/g, aNome)
    .replace(/\{pct\}/g, String(pct))
    .replace(/\{nota\}/g, nota);

  const [cor1, cor2, acc, acc2] = CORES_CAT_47[item.cat] || CORES_CAT_47.NATAL_ANO_NOVO;
  const [av1, av2] = await Promise.all([
    buscarFotoPerfil(sock, sender),
    (alvoJid && item.usaAlvo) ? buscarFotoPerfil(sock, alvoJid) : Promise.resolve(null)
  ]);

  let card = null;
  try {
    if (alvoJid && item.usaAlvo) {
      card = await gerarCardBrincadeiraV42({
        titulo: item.titulo,
        subtitulo: `VIPERBOT NATAL · ${item.catLabel}`,
        nome1: uNome,
        nome2: aNome,
        resultado: texto,
        nota: `${pct}%`,
        av1Url: av1,
        av2Url: av2,
        cor1: acc,
        cor2: acc2
      });
    } else {
      card = await gerarCardUniversalAutoAsync({
        cmd: item.cmd,
        titulo: `${item.titulo}`,
        corpo: `${texto}\n\n• Categoria: ${item.catLabel}\n• Índice Especial: ${pct}%\n• Nota da Rodada: ${nota}/10`,
        categoria: `VIPERBOT NATAL · ${item.catLabel}`,
        cor1, cor2, accent: acc,
        chatJid: from,
        avatarUrl: av1,
        nomeUsuario: uNome
      });
    }
  } catch {}

  const mentions = (alvoJid && item.usaAlvo) ? [sender, alvoJid] : [sender];
  const cap = decorarNatal(`${item.ico} ${item.titulo}`, `✨ ${texto}\n📊 *Destaque:* *${pct}%*  │  ⭐ *Nota:* *${nota}/10*`);
  await sock.sendMessage(from, card ? { image: card, caption: cap, mentions } : { text: cap, mentions }, { quoted: msg });
  return true;
}

module.exports = {
  handleExpansao500V47,
  ALL_EXP500_V47_COMMANDS
};
