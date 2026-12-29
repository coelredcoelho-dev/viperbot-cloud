const gdbData = require('../data/golds_db.json');
const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, barraProgresso, escolher } = require('../utils/natal');
const { resolverJidUnificado, resolverNomeLimpo } = require('../utils/jidResolver');
const { gerarCardBrincadeiraV42 } = require('../utils/cardsV42');
const {
  estrelasAtivasNoGrupo,
  sincronizarVidaComEstrelas,
  salvarSaldoVidaParaEstrelas,
  adicionarEstrelasGrupo
} = require('./sistemaEstrelasV61');

const ALL_VIDA_VIRTUAL_V62_COMMANDS = [
  'vidaperfil', 'vidaloja', 'catalogovida',
  'universidade', 'curso', 'subircargo', 'promocaovida',
  'treinarvida', 'malhar', 'descansarvida', 'soneca', 'cuidarsaude',
  'postarfama', 'influenciar', 'rotina', 'viverdia',
  'alugarimovel', 'coletaraluguel', 'conquistasvida',
  'batalhavida', 'compararvida', 'duelovida', 'melhorvida',
  'arenapet', 'lutapet', 'petvs', 'treinarpetvida', 'rankpetsvida',
  'rankvida', 'topvidas', 'rankfama', 'topfama'
];

const CURSOS_UNI = [
  { key: 'medicina',    nome: 'Medicina 🩺',             custo: 18, bonusSal: 5, fama: 18 },
  { key: 'direito',     nome: 'Direito ⚖️',              custo: 15, bonusSal: 4, fama: 15 },
  { key: 'engenharia',  nome: 'Engenharia 🏗️',           custo: 16, bonusSal: 4, fama: 14 },
  { key: 'ti',          nome: 'Ciência da Computação 💻', custo: 14, bonusSal: 5, fama: 16 },
  { key: 'musica',      nome: 'Música & Produção 🎸',    custo: 12, bonusSal: 4, fama: 24 },
  { key: 'cinema',      nome: 'Cinema & Artes 🎬',       custo: 12, bonusSal: 3, fama: 26 },
  { key: 'gastronomia', nome: 'Gastronomia Gourmet 🍳',  custo: 10, bonusSal: 3, fama: 16 },
  { key: 'moda',        nome: 'Design & Moda ✨',        custo: 13, bonusSal: 4, fama: 25 }
];

const PETS_INICIAIS_ARENA = [
  { nome: 'Solzinho',  especie: 'Raposa Solar 🦊',    elemento: 'Fogo ☀️',    golpe: 'Chama Tropical' },
  { nome: 'Onda',      especie: 'Axolote Azul 🫧',    elemento: 'Água 🌊',    golpe: 'Tsunami Cintilante' },
  { nome: 'Trovão',    especie: 'Lobo Elétrico 🐺',   elemento: 'Raio ⚡',    golpe: 'Uivo Relâmpago' },
  { nome: 'Brisa',     especie: 'Beija-Flor Real 🌺', elemento: 'Vento 🌴',   golpe: 'Furacão de Pétalas' },
  { nome: 'Estrela',   especie: 'Gato Cósmico 🐱',    elemento: 'Estelar ✨', golpe: 'Garra Meteoro' }
];

const batalhaVidaCd = new Map();
const batalhaPetCd = new Map();

function fmtV(n, chatJid) {
  const num = Math.max(0, Math.round(Number(n) || 0)).toLocaleString('pt-BR');
  return estrelasAtivasNoGrupo(chatJid) ? `${num} ⭐` : `${num} G`;
}

function getVidaFull(db, userId, nome, chatJid) {
  const unif = resolverJidUnificado(userId) || userId;
  let u = db[unif] || db[userId];
  if (!u) {
    u = {
      id: unif, nome: nome || 'Membro', carteira: 5, banco: 0, investido: 0, divida: 0,
      emprego: 'Estagiário Iniciante', salario: 2, nivelCargo: 1, estudos: 0, diplomas: [],
      casa: 'Quarto Alugado', valorCasa: 0, moveis: [], veiculos: [], empresas: [], itens: [],
      fome: 85, energia: 90, saude: 100, felicidade: 85, higiene: 95, social: 50,
      fama: 10, seguidores: 120, viagens: [], vitoriasVida: 0,
      ultimoDiario: 0, ultimoTrabalho: 0, ultimoLucro: 0, ultimaRotina: 0, ultimoPost: 0, ultimoAluguel: 0,
      extrato: ['✨ Vida Virtual iniciada!']
    };
  }
  if (nome && nome !== 'Membro' && nome !== 'Visitante') u.nome = nome;
  u.id = unif;
  if (!Array.isArray(u.diplomas)) u.diplomas = [];
  if (!Array.isArray(u.moveis)) u.moveis = [];
  if (!Array.isArray(u.veiculos)) u.veiculos = [];
  if (!Array.isArray(u.empresas)) u.empresas = [];
  if (!Array.isArray(u.viagens)) u.viagens = [];
  if (!Array.isArray(u.itens)) u.itens = [];
  if (typeof u.seguidores !== 'number') u.seguidores = 120;
  if (typeof u.vitoriasVida !== 'number') u.vitoriasVida = 0;
  db[unif] = u;
  sincronizarVidaComEstrelas(chatJid, userId, u.nome, u);
  return u;
}

function salvarVidaUnificada(db, userId, u, chatJid, categoria = 'participacao') {
  saveDB('golds_vida', db);
  salvarSaldoVidaParaEstrelas(chatJid, userId, u.nome, (u.carteira || 0) + (u.banco || 0), categoria);
}

function getPetCombate(userId, nomeDono) {
  const unif = resolverJidUnificado(userId) || userId;
  const arenaDb = loadDB('pets_arena_v62', {});
  let p = arenaDb[unif] || arenaDb[userId];
  if (!p) {
    let baseNome = null, baseEsp = null, baseNivel = 1;
    try {
      const pdb = loadDB('pets_db', {});
      const ext = pdb[unif] || pdb[userId];
      if (ext?.nome) {
        baseNome = ext.nome;
        baseEsp = ext.especie || 'Pet Lendário 🐾';
        baseNivel = Math.max(1, Number(ext.nivel || ext.level || 1));
      }
    } catch {}
    const pick = escolher(PETS_INICIAIS_ARENA);
    p = {
      id: unif, donoNome: nomeDono || 'Treinador', nome: baseNome || pick.nome,
      especie: baseEsp || pick.especie, elemento: pick.elemento, golpe: pick.golpe,
      nivel: baseNivel, xp: 0, atk: 16 + baseNivel * 3, def: 12 + baseNivel * 2, hp: 100 + baseNivel * 12,
      vitorias: 0, derrotas: 0, ultimoTreino: 0
    };
    arenaDb[unif] = p;
    saveDB('pets_arena_v62', arenaDb);
  }
  if (nomeDono && nomeDono !== 'Visitante') p.donoNome = nomeDono;
  return { arenaDb, pet: p, unif };
}

function getStatusRelacionamento(userId) {
  const unif = resolverJidUnificado(userId) || userId;
  try { const cas = loadDB('casamentos', {}); if (cas[unif] || cas[userId]) return { status: '💍 Casado(a)', bonus: 45 }; } catch {}
  try {
    const fam = loadDB('familias_v23', {});
    if (Object.values(fam).some(f => f && (f.lider === unif || (f.membros || []).includes(unif)))) return { status: '👨‍👩‍👧‍👦 Em Família', bonus: 30 };
  } catch {}
  return { status: '💫 Solteiro(a) Livre', bonus: 10 };
}

function calcularPontuacaoVida(u, userId) {
  const saldoTotal = (u.carteira || 0) + (u.banco || 0) + (u.investido || 0);
  const ptsSaldo = Math.min(250, Math.round(saldoTotal * 1.4));
  const ptsCasa = (u.casa && u.casa !== 'Quarto Alugado' ? 40 : 5) + Math.min(180, Math.round((u.valorCasa || 0) * 1.1)) + (u.moveis?.length || 0) * 12;
  const ptsGaragem = (u.veiculos?.length || 0) * 28;
  const ptsCarreira = (u.nivelCargo || 1) * 22 + (u.estudos || 0) * 8 + (u.diplomas?.length || 0) * 40;
  const ptsEmpresas = (u.empresas?.length || 0) * 48;
  const ptsSaude = Math.round(((u.saude || 80) + (u.energia || 80) + (u.felicidade || 80) + (u.fome || 80)) / 4);
  const ptsFama = Math.min(220, (u.fama || 0) * 2 + Math.floor((u.seguidores || 0) / 150) + (u.viagens?.length || 0) * 18);
  const { pet } = getPetCombate(userId, u.nome);
  const rel = getStatusRelacionamento(userId);
  const ptsPetRel = (pet.nivel || 1) * 15 + (pet.vitorias || 0) * 12 + rel.bonus;
  return { total: ptsSaldo + ptsCasa + ptsGaragem + ptsCarreira + ptsEmpresas + ptsSaude + ptsFama + ptsPetRel, ptsSaldo, ptsCasa, ptsGaragem, ptsCarreira, ptsEmpresas, ptsSaude, ptsFama, ptsPetRel, pet, rel };
}

function listarConquistasUsuario(u, pet) {
  return [
    { ok: (u.carteira || 0) + (u.banco || 0) >= 50, nome: '⭐ Primeiro Baú (50+ Estrelas)' },
    { ok: u.casa && u.casa !== 'Quarto Alugado',    nome: '🏡 Casa Própria' },
    { ok: (u.moveis?.length || 0) >= 3,             nome: '🛋️ Decorador(a) (3+ móveis)' },
    { ok: (u.veiculos?.length || 0) >= 1,           nome: '🚗 Primeiro Veículo na Garagem' },
    { ok: (u.empresas?.length || 0) >= 1,           nome: '🏢 Empreendedor(a) (1+ empresa)' },
    { ok: (u.diplomas?.length || 0) >= 1,           nome: '🎓 Formado(a) na Universidade' },
    { ok: (u.nivelCargo || 1) >= 4,                 nome: '💼 Executivo(a) (Cargo Nv.4+)' },
    { ok: (u.seguidores || 0) >= 5000,              nome: '📸 Influencer Viral (5K+ seguidores)' },
    { ok: (u.viagens?.length || 0) >= 2,            nome: '✈️ Viajante Internacional (2+ destinos)' },
    { ok: (u.vitoriasVida || 0) >= 1,               nome: '👑 Campeão da Batalha de Vida' },
    { ok: (pet?.vitorias || 0) >= 3,                nome: '🐾 Mestre da Arena Pet (3+ vitórias)' },
    { ok: (u.fama || 0) >= 100,                     nome: '🌟 Celebridade da House (100+ Fama)' }
  ];
}

async function pegarAv(sock, jid) {
  if (!jid) return null;
  try { return await Promise.race([sock.profilePictureUrl(jid, 'image'), new Promise(r => setTimeout(() => r(null), 900))]); } catch { return null; }
}

async function handleVidaVirtualV62(cmd, ctx) {
  if (!ALL_VIDA_VIRTUAL_V62_COMMANDS.includes(cmd)) return false;
  const { sock, from, msg, sender, pushName, args } = ctx;
  const nome = resolverNomeLimpo(sender, pushName);
  const textoArg = args.join(' ').trim();
  const db = loadDB('golds_vida', {});
  const u = getVidaFull(db, sender, nome, from);
  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const qInfo = m?.extendedTextMessage?.contextInfo;
  const mentioned = qInfo?.mentionedJid?.[0] || qInfo?.participant || null;

  if (cmd === 'vidaperfil') {
    const alvoJid = mentioned || sender;
    const alvoU = alvoJid === sender ? u : getVidaFull(db, alvoJid, resolverNomeLimpo(alvoJid, 'Membro'), from);
    const sc = calcularPontuacaoVida(alvoU, alvoJid);
    const conqOk = listarConquistasUsuario(alvoU, sc.pet).filter(c => c.ok).length;
    await sock.sendMessage(from, {
      text: decorarNatal(
        `🌟 Vida Virtual Completa · ${alvoU.nome}`,
        `🏆 *Life Score:* *${sc.total} pts*  │  🏅 *Conquistas:* *${conqOk}/12*\n` +
        `⭐ *Saldo:* *${fmtV((alvoU.carteira || 0) + (alvoU.banco || 0), from)}*\n` +
        `💼 *Carreira:* ${alvoU.emprego} (Nv.${alvoU.nivelCargo || 1} · ${fmtV(alvoU.salario || 2, from)})\n` +
        `🎓 *Diplomas:* ${alvoU.diplomas.length ? alvoU.diplomas.join(', ') : 'Nenhum (!universidade)'}\n` +
        `🏡 *Imóvel:* ${alvoU.casa} (${alvoU.moveis.length} móveis)\n` +
        `🚗 *Garagem:* ${alvoU.veiculos.length} veículo(s) │ 🏢 *Empresas:* ${alvoU.empresas.length}\n` +
        `📸 *Fama:* ${alvoU.fama || 0} pts (${(alvoU.seguidores || 120).toLocaleString('pt-BR')} segs)\n` +
        `🐾 *Pet Arena:* ${sc.pet.nome} (${sc.pet.especie} · Nv.${sc.pet.nivel} · ${sc.pet.vitorias}V)\n` +
        `💖 *Status:* ${sc.rel.status} │ ✈️ *Viagens:* ${alvoU.viagens.length}\n\n` +
        `✦ *Saúde:* ${barraProgresso(alvoU.saude, 100, 7)}  │  ⚡ *Energia:* ${alvoU.energia}%\n` +
        `✦ *Humor:* ${barraProgresso(alvoU.felicidade, 100, 7)}  │  🍽️ *Fome:* ${alvoU.fome}%\n\n` +
        `⚔️ *Desafie:* *!batalhavida @pessoa* · *!arenapet @pessoa* · *!rankvida* · *!vidaloja*`
      ),
      mentions: [alvoJid]
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'vidaloja' || cmd === 'catalogovida') {
    const f = (n) => fmtV(n, from);
    const casasTop = gdbData.casas.slice(0, 6).map(x => `• *!${x.cmd}* — ${x.nome} (*${f(x.preco)}*)`).join('\n');
    const carrosTop = gdbData.veiculos.slice(0, 6).map(x => `• *!${x.cmd}* — ${x.nome} (*${f(x.preco)}*)`).join('\n');
    const empsTop = gdbData.empresas.slice(0, 5).map(x => `• *!${x.cmd}* — ${x.nome} (*${f(x.preco)}* · rende ${f(x.lucro)})`).join('\n');
    const jobsTop = gdbData.empregos.slice(0, 6).map(x => `• *!${x.cmd}* — ${x.nome} (${f(x.salario)}/turno)`).join('\n');
    const foodTop = gdbData.compras.slice(0, 5).map(x => `• *!${x.cmd}* — ${x.nome} (*${f(x.preco)}*)`).join('\n');
    await sock.sendMessage(from, {
      text: decorarNatal('🛍️ Catálogo da Vida Virtual (Preços Reduzidos!)', `🏡 *Casas & Mansões:*\n${casasTop}\n\n🚗 *Garagem & Veículos:*\n${carrosTop}\n\n🏢 *Empresas (Renda Passiva):*\n${empsTop}\n\n💼 *Carreiras (Grátis p/ assumir!):*\n${jobsTop}\n\n🍽️ *Comidas & Lazer:*\n${foodTop}\n\n🎓 *Universidade:* *!universidade* · ⭐ *Seu saldo:* *${f((u.carteira || 0) + (u.banco || 0))}*`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'universidade' || cmd === 'curso') {
    const q = textoArg.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const curso = CURSOS_UNI.find(c => c.key === q || c.nome.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(q));
    if (!q || !curso) {
      const lista = CURSOS_UNI.map(c => `${u.diplomas.includes(c.nome) ? '✅' : '🎓'} *!universidade ${c.key}* — ${c.nome} · *${fmtV(c.custo, from)}* _(+${fmtV(c.bonusSal, from)} salário)_`).join('\n');
      await sock.sendMessage(from, { text: decorarNatal('🎓 Universidade da Yang House', `${lista}\n\n⭐ *Seu saldo:* *${fmtV(u.carteira, from)}* · 📚 *Diplomas:* ${u.diplomas.length}`) }, { quoted: msg });
      return true;
    }
    if (u.diplomas.includes(curso.nome)) { await sock.sendMessage(from, { text: decorarNatal('🎓 Já Formado(a)!', `Você já possui o diploma de *${curso.nome}*!`) }, { quoted: msg }); return true; }
    if ((u.carteira || 0) < curso.custo) { await sock.sendMessage(from, { text: decorarNatal('🎓 Saldo Insuficiente', `*${curso.nome}* custa *${fmtV(curso.custo, from)}* e você tem *${fmtV(u.carteira, from)}*.`) }, { quoted: msg }); return true; }
    u.carteira -= curso.custo; u.diplomas.push(curso.nome); u.estudos = (u.estudos || 0) + 20; u.salario = (u.salario || 2) + curso.bonusSal; u.fama = (u.fama || 0) + curso.fama;
    salvarVidaUnificada(db, sender, u, from);
    await sock.sendMessage(from, { text: decorarNatal('🎓 FORMATURA CONCLUÍDA!', `🎉 Parabéns, *${u.nome}*! Você se formou em *${curso.nome}*!\n▸ *Novo Salário:* *${fmtV(u.salario, from)}* (+${fmtV(curso.bonusSal, from)})\n▸ *Fama:* +${curso.fama} pts │ *Saldo:* *${fmtV(u.carteira, from)}*`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'subircargo' || cmd === 'promocaovida') {
    const nivelAtual = u.nivelCargo || 1;
    const custoPromo = Math.min(45, 6 + nivelAtual * 4);
    if ((u.carteira || 0) < custoPromo) { await sock.sendMessage(from, { text: decorarNatal('💼 Subir de Cargo', `Para subir para *Nv.${nivelAtual + 1}* custa *${fmtV(custoPromo, from)}* (você tem *${fmtV(u.carteira, from)}*).`) }, { quoted: msg }); return true; }
    u.carteira -= custoPromo; u.nivelCargo = nivelAtual + 1; u.salario = (u.salario || 2) + 2; u.fama = (u.fama || 0) + 8;
    salvarVidaUnificada(db, sender, u, from);
    await sock.sendMessage(from, { text: decorarNatal('📈 Promoção Conquistada!', `✨ *${u.nome}* subiu para *${u.emprego} · Nível ${u.nivelCargo}*!\n▸ *Novo Salário:* *${fmtV(u.salario, from)}* │ *Saldo:* *${fmtV(u.carteira, from)}*`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'treinarvida' || cmd === 'malhar') {
    if ((u.energia || 0) < 15) { await sock.sendMessage(from, { text: decorarNatal('😴 Sem Energia', 'Você está cansado(a)! Use *!descansarvida* primeiro.') }, { quoted: msg }); return true; }
    u.energia = Math.max(0, (u.energia || 50) - 15); u.saude = Math.min(100, (u.saude || 80) + 18); u.felicidade = Math.min(100, (u.felicidade || 80) + 12); u.fama = (u.fama || 0) + 4;
    salvarVidaUnificada(db, sender, u, from);
    await sock.sendMessage(from, { text: decorarNatal('💪 Treino Concluído!', `🔥 *${u.nome}* mandou super bem na academia!\n▸ *Saúde:* ${u.saude}% │ *Humor:* ${u.felicidade}% │ *Energia:* ${u.energia}% │ *+4 Fama*`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'descansarvida' || cmd === 'soneca') {
    u.energia = 100; u.felicidade = Math.min(100, (u.felicidade || 80) + 15);
    salvarVidaUnificada(db, sender, u, from);
    await sock.sendMessage(from, { text: decorarNatal('😴 Descanso Merecido!', `✨ *${u.nome}* tirou um cochilo reparador!\n▸ *Energia:* *100%* │ *Humor:* *${u.felicidade}%*`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'cuidarsaude') {
    const custo = 2;
    if ((u.carteira || 0) < custo) { await sock.sendMessage(from, { text: decorarNatal('🏥 Clínica VIP', `Consulta completa custa *${fmtV(custo, from)}*.`) }, { quoted: msg }); return true; }
    u.carteira -= custo; u.saude = 100; u.energia = 100; u.fome = 100;
    salvarVidaUnificada(db, sender, u, from);
    await sock.sendMessage(from, { text: decorarNatal('🏥 Saúde 100% Restaurada!', `💚 *${u.nome}* fez check-up completo por *${fmtV(custo, from)}*!\n▸ Saúde, Energia e Saciedade em *100%*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'postarfama' || cmd === 'influenciar') {
    const agora = Date.now(), cd = 25 * 60 * 1000;
    if (agora - (u.ultimoPost || 0) < cd) { await sock.sendMessage(from, { text: decorarNatal('📸 Aguarde o Próximo Post', `Volte em *${Math.ceil((cd - (agora - u.ultimoPost)) / 60000)} min*.`) }, { quoted: msg }); return true; }
    u.ultimoPost = agora;
    const viral = Math.random() < 0.25;
    const novosSegs = viral ? (Math.floor(Math.random() * 1800) + 900) : (Math.floor(Math.random() * 380) + 120);
    const ganhoFama = viral ? 16 : 6, ganhoEst = viral ? 3 : 1;
    u.seguidores = (u.seguidores || 120) + novosSegs; u.fama = (u.fama || 0) + ganhoFama; u.carteira = (u.carteira || 0) + ganhoEst;
    salvarVidaUnificada(db, sender, u, from, 'participacao');
    await sock.sendMessage(from, { text: decorarNatal(viral ? '🔥 POST VIRALIZOU NA NEW ERA!' : '📸 Novo Post Publicado!', `${viral ? '💥 *EXPLODIU NO FEED!* ' : '✨ '}*${u.nome}* ganhou *+${novosSegs.toLocaleString('pt-BR')} seguidores* (Total: *${u.seguidores.toLocaleString('pt-BR')}*)\n▸ *+${ganhoFama} Fama* · *+${fmtV(ganhoEst, from)}* de patrocínio!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rotina' || cmd === 'viverdia') {
    const agora = Date.now(), cd = 35 * 60 * 1000;
    if (agora - (u.ultimaRotina || 0) < cd) { await sock.sendMessage(from, { text: decorarNatal('☀️ Rotina em Andamento', `Volte em *${Math.ceil((cd - (agora - u.ultimaRotina)) / 60000)} min*.`) }, { quoted: msg }); return true; }
    const ev = escolher([
      { txt: 'fechou um projeto incrível no trabalho e ganhou bônus extra!', est: Math.max(2, Math.min(6, Math.round((u.salario || 2) * 0.6))), fama: 5, hum: 12 },
      { txt: 'foi reconhecido(a) na praia por fãs e tirou várias fotos!', est: 2, fama: 12, hum: 18 },
      { txt: 'encontrou um desconto relâmpago e ainda lucrou numa revenda!', est: 3, fama: 4, hum: 10 },
      { txt: 'teve um dia super produtivo estudando e cuidando da saúde!', est: 2, fama: 6, hum: 15 },
      { txt: 'recebeu um convite VIP para uma festa no pôr do sol!', est: 2, fama: 10, hum: 20 }
    ]);
    u.ultimaRotina = agora; u.carteira = (u.carteira || 0) + ev.est; u.fama = (u.fama || 0) + ev.fama;
    u.felicidade = Math.min(100, (u.felicidade || 80) + ev.hum); u.energia = Math.max(20, (u.energia || 90) - 18); u.fome = Math.max(20, (u.fome || 85) - 15);
    salvarVidaUnificada(db, sender, u, from, 'participacao');
    await sock.sendMessage(from, { text: decorarNatal(`☀️ Diário de Vida · ${u.nome}`, `📖 Hoje *${u.nome}* ${ev.txt}\n\n▸ *Ganhou:* *+${fmtV(ev.est, from)}* · *+${ev.fama} Fama*\n▸ *Saldo:* *${fmtV(u.carteira, from)}* │ *Humor:* ${u.felicidade}% │ *Energia:* ${u.energia}%`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'alugarimovel' || cmd === 'coletaraluguel') {
    const temCasa = u.casa && u.casa !== 'Quarto Alugado', temEmp = (u.empresas?.length || 0) > 0;
    if (!temCasa && !temEmp) { await sock.sendMessage(from, { text: decorarNatal('🏢 Sem Renda Passiva Ainda', 'Compre uma casa ou abra uma empresa em *!vidaloja* para gerar renda passiva!') }, { quoted: msg }); return true; }
    const agora = Date.now(), cd = 60 * 60 * 1000;
    if (agora - (u.ultimoAluguel || 0) < cd) { await sock.sendMessage(from, { text: decorarNatal('⏳ Aluguel Recente', `Próxima coleta em *${Math.ceil((cd - (agora - u.ultimoAluguel)) / 60000)} min*.`) }, { quoted: msg }); return true; }
    const rendaCasa = temCasa ? Math.max(1, Math.min(8, Math.round((u.valorCasa || 15) / 25))) : 0;
    const rendaEmp = (u.empresas || []).reduce((acc, e) => acc + Math.max(2, Math.min(12, Math.round(e.lucro || 3))), 0);
    const totalRenda = Math.max(1, Math.min(25, rendaCasa + rendaEmp));
    u.ultimoAluguel = agora; u.carteira = (u.carteira || 0) + totalRenda;
    salvarVidaUnificada(db, sender, u, from, 'participacao');
    await sock.sendMessage(from, { text: decorarNatal('💎 Renda Passiva Coletada!', `✨ *${u.nome}* recebeu *+${fmtV(totalRenda, from)}*!\n▸ *Imóvel:* ${fmtV(rendaCasa, from)} │ *Empresas (${u.empresas.length}):* ${fmtV(rendaEmp, from)}\n▸ *Saldo:* *${fmtV(u.carteira, from)}*`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'conquistasvida') {
    const { pet } = getPetCombate(sender, u.nome);
    const lista = listarConquistasUsuario(u, pet);
    await sock.sendMessage(from, { text: decorarNatal(`🏅 Conquistas da Vida Virtual (${lista.filter(x => x.ok).length}/${lista.length})`, lista.map(x => `${x.ok ? '✅' : '🔒'} ${x.nome}`).join('\n')) }, { quoted: msg });
    return true;
  }

  if (['batalhavida', 'compararvida', 'duelovida', 'melhorvida'].includes(cmd)) {
    let alvoJid = mentioned;
    if (!alvoJid && from.endsWith('@g.us')) {
      try {
        const meta = await sock.groupMetadata(from);
        const cands = (meta?.participants || []).map(p => p.id).filter(id => id && id !== sender);
        if (cands.length) alvoJid = escolher(cands);
      } catch {}
    }
    if (!alvoJid || alvoJid === sender) { await sock.sendMessage(from, { text: decorarNatal('⚔️ Batalha de Quem Tem a Melhor Vida', 'Marque um adversário no grupo!\n▸ Ex: *!batalhavida @pessoa*') }, { quoted: msg }); return true; }
    const alvoNome = resolverNomeLimpo(alvoJid, 'Adversário');
    const u2 = getVidaFull(db, alvoJid, alvoNome, from);
    const s1 = calcularPontuacaoVida(u, sender), s2 = calcularPontuacaoVida(u2, alvoJid);
    const sorte1 = Math.floor(Math.random() * 19), sorte2 = Math.floor(Math.random() * 19);
    const tot1 = s1.total + sorte1, tot2 = s2.total + sorte2;
    const quesitos = [
      ['⭐ Estrelas/Patrimônio', s1.ptsSaldo, s2.ptsSaldo], ['🏡 Casa & Móveis', s1.ptsCasa, s2.ptsCasa],
      ['🚗 Garagem', s1.ptsGaragem, s2.ptsGaragem], ['🎓 Carreira & Diplomas', s1.ptsCarreira, s2.ptsCarreira],
      ['🏢 Empresas', s1.ptsEmpresas, s2.ptsEmpresas], ['💚 Saúde & Humor', s1.ptsSaude, s2.ptsSaude],
      ['📸 Fama & Viagens', s1.ptsFama, s2.ptsFama], ['🐾 Pet & Família', s1.ptsPetRel, s2.ptsPetRel]
    ];
    const linhasQ = quesitos.map(([label, a, b]) => `${a > b ? '🟢' : (b > a ? '🔴' : '🟡')} *${label}:* ${a} × ${b}`).join('\n');
    const empate = tot1 === tot2, p1Venceu = tot1 > tot2, vencJid = p1Venceu ? sender : alvoJid, vencU = p1Venceu ? u : u2;
    let premioTxt = '';
    if (!empate) {
      vencU.vitoriasVida = (vencU.vitoriasVida || 0) + 1;
      const cdKey = `${from}:${resolverJidUnificado(vencJid) || vencJid}`;
      if (Date.now() - (batalhaVidaCd.get(cdKey) || 0) > 10 * 60 * 1000) {
        batalhaVidaCd.set(cdKey, Date.now());
        if (estrelasAtivasNoGrupo(from)) adicionarEstrelasGrupo(from, vencJid, vencU.nome, 3, 'destaque');
        else vencU.carteira = (vencU.carteira || 0) + 3;
        premioTxt = `\n🎁 *Prêmio:* *+${fmtV(3, from)}* (Destaque) para *${vencU.nome}*!`;
      }
      saveDB('golds_vida', db);
    }
    const [av1, av2] = await Promise.all([pegarAv(sock, sender), pegarAv(sock, alvoJid)]);
    const card = await gerarCardBrincadeiraV42({
      titulo: 'BATALHA: QUEM TEM A MELHOR VIDA?', subtitulo: 'VIDA VIRTUAL · VIPERSUN v62',
      nome1: u.nome, nome2: u2.nome, resultado: empate ? `EMPATE ÉPICO! ${tot1} × ${tot2}` : `${vencU.nome} tem a MELHOR VIDA! (${tot1} × ${tot2})`,
      nota: `${tot1}×${tot2}`, av1Url: av1, av2Url: av2, cor1: '#f97316', cor2: '#facc15'
    }).catch(() => null);
    const cap = decorarNatal('👑 Batalha: Quem Tem a Melhor Vida?', `⚔️ *${u.nome}* × *${u2.nome}*\n\n${linhasQ}\n🍀 *Fator Sorte:* +${sorte1} × +${sorte2}\n\n📊 *PLACAR FINAL:* *${u.nome} ${tot1} pts*  ×  *${u2.nome} ${tot2} pts*\n` + (empate ? `🤝 *EMPATE PERFEITO!*` : `🏆 *CAMPEÃO(Ã):* @${vencJid.split('@')[0]} (*${vencU.nome}*)!${premioTxt}`));
    await sock.sendMessage(from, card ? { image: card, caption: cap, mentions: [sender, alvoJid] } : { text: cap, mentions: [sender, alvoJid] }, { quoted: msg });
    return true;
  }

  if (cmd === 'treinarpetvida') {
    const { arenaDb, pet, unif } = getPetCombate(sender, u.nome);
    const agora = Date.now(), cd = 20 * 60 * 1000;
    if (agora - (pet.ultimoTreino || 0) < cd) { await sock.sendMessage(from, { text: decorarNatal('🐾 Pet Descansando', `*${pet.nome}* acabou de treinar! Volte em *${Math.ceil((cd - (agora - pet.ultimoTreino)) / 60000)} min*.`) }, { quoted: msg }); return true; }
    pet.ultimoTreino = agora; pet.xp = (pet.xp || 0) + 35;
    let subiuTxt = '';
    if (pet.xp >= pet.nivel * 60) { pet.xp -= pet.nivel * 60; pet.nivel += 1; pet.atk += 4; pet.def += 3; pet.hp += 15; subiuTxt = `\n🎉 *LEVEL UP!* *${pet.nome}* subiu para o *Nível ${pet.nivel}*!`; }
    arenaDb[unif] = pet; saveDB('pets_arena_v62', arenaDb);
    await sock.sendMessage(from, { text: decorarNatal(`🐾 Treino de Arena · ${pet.nome}`, `⚡ *${pet.nome}* (${pet.especie}) treinou *${pet.golpe}* e ganhou *+35 XP*!${subiuTxt}\n▸ *Nv.${pet.nivel}* │ ATK: ${pet.atk} │ DEF: ${pet.def} │ HP: ${pet.hp}`) }, { quoted: msg });
    return true;
  }

  if (['arenapet', 'lutapet', 'petvs'].includes(cmd)) {
    let alvoJid = mentioned;
    if (!alvoJid && from.endsWith('@g.us')) {
      try {
        const meta = await sock.groupMetadata(from);
        const cands = (meta?.participants || []).map(p => p.id).filter(id => id && id !== sender);
        if (cands.length) alvoJid = escolher(cands);
      } catch {}
    }
    if (!alvoJid || alvoJid === sender) { await sock.sendMessage(from, { text: decorarNatal('🐾 Arena de Batalha Pet', 'Marque o dono do pet adversário!\n▸ Ex: *!arenapet @pessoa*') }, { quoted: msg }); return true; }
    const alvoNome = resolverNomeLimpo(alvoJid, 'Adversário');
    const r1 = getPetCombate(sender, u.nome), r2 = getPetCombate(alvoJid, alvoNome);
    const p1 = r1.pet, p2 = r2.pet;
    let hp1 = p1.hp || 110, hp2 = p2.hp || 110;
    const log = [];
    for (let turno = 1; turno <= 5 && hp1 > 0 && hp2 > 0; turno++) {
      const crit1 = Math.random() < 0.22;
      const d1 = Math.max(8, Math.round((p1.atk * (0.8 + Math.random() * 0.5) - p2.def * 0.35) * (crit1 ? 1.5 : 1)));
      hp2 = Math.max(0, hp2 - d1);
      log.push(`*T${turno}:* ${p1.nome} usou *${p1.golpe}*${crit1 ? ' 💥CRÍTICO!' : ''} (-${d1} HP)`);
      if (hp2 <= 0) break;
      const crit2 = Math.random() < 0.22;
      const d2 = Math.max(8, Math.round((p2.atk * (0.8 + Math.random() * 0.5) - p1.def * 0.35) * (crit2 ? 1.5 : 1)));
      hp1 = Math.max(0, hp1 - d2);
      log.push(`   ↳ ${p2.nome} contra-atacou com *${p2.golpe}*${crit2 ? ' 💥CRÍTICO!' : ''} (-${d2} HP)`);
    }
    const p1Win = hp1 >= hp2, winPet = p1Win ? p1 : p2, losePet = p1Win ? p2 : p1, winJid = p1Win ? sender : alvoJid, winNome = p1Win ? u.nome : alvoNome;
    winPet.vitorias = (winPet.vitorias || 0) + 1; winPet.xp = (winPet.xp || 0) + 30;
    losePet.derrotas = (losePet.derrotas || 0) + 1; losePet.xp = (losePet.xp || 0) + 10;
    if (winPet.xp >= winPet.nivel * 60) { winPet.xp -= winPet.nivel * 60; winPet.nivel += 1; winPet.atk += 4; winPet.def += 3; winPet.hp += 15; }
    const arenaDb = loadDB('pets_arena_v62', {}); arenaDb[r1.unif] = p1; arenaDb[r2.unif] = p2; saveDB('pets_arena_v62', arenaDb);
    let premioPet = '';
    const cdKey = `${from}:${resolverJidUnificado(winJid) || winJid}`;
    if (Date.now() - (batalhaPetCd.get(cdKey) || 0) > 10 * 60 * 1000) {
      batalhaPetCd.set(cdKey, Date.now());
      if (estrelasAtivasNoGrupo(from)) adicionarEstrelasGrupo(from, winJid, winNome, 2, 'destaque');
      else { const wu = getVidaFull(db, winJid, winNome, from); wu.carteira = (wu.carteira || 0) + 2; saveDB('golds_vida', db); }
      premioPet = `\n🎁 *Recompensa:* *+${fmtV(2, from)}* + *30 XP* para *${winPet.nome}*!`;
    }
    const [av1, av2] = await Promise.all([pegarAv(sock, sender), pegarAv(sock, alvoJid)]);
    const card = await gerarCardBrincadeiraV42({
      titulo: 'ARENA DE BATALHA PET', subtitulo: `${p1.nome} (${p1.elemento}) × ${p2.nome} (${p2.elemento})`,
      nome1: `${p1.nome} (Nv.${p1.nivel})`, nome2: `${p2.nome} (Nv.${p2.nivel})`,
      resultado: `${winPet.nome} de ${winNome} VENCEU A ARENA!`, nota: `${hp1}×${hp2}`, av1Url: av1, av2Url: av2, cor1: '#ea580c', cor2: '#facc15'
    }).catch(() => null);
    const cap = decorarNatal('🐾 Arena de Batalha Pet!', `⚔️ *${p1.nome}* (${p1.especie} · Nv.${p1.nivel}) × *${p2.nome}* (${p2.especie} · Nv.${p2.nivel})\n\n${log.join('\n')}\n\n❤️ *HP Final:* ${p1.nome} *${hp1}* × ${p2.nome} *${hp2}*\n🏆 *CAMPEÃO:* *${winPet.nome}* (Treinador: @${winJid.split('@')[0]})!${premioPet}`);
    await sock.sendMessage(from, card ? { image: card, caption: cap, mentions: [sender, alvoJid] } : { text: cap, mentions: [sender, alvoJid] }, { quoted: msg });
    return true;
  }

  if (cmd === 'rankvida' || cmd === 'topvidas') {
    const lista = Object.entries(db).filter(([, x]) => x && typeof x === 'object').map(([k, x]) => ({ nome: x.nome || 'Membro', score: calcularPontuacaoVida(x, k).total, casa: x.casa, emp: x.emprego, vits: x.vitoriasVida || 0 })).sort((a, b) => b.score - a.score).slice(0, 10);
    const med = ['🥇', '🥈', '🥉'];
    const linhas = lista.length ? lista.map((x, i) => `${med[i] || `${i + 1}º`} *${x.nome}* — *${x.score} pts*\n   ↳ 🏡 ${x.casa} · 💼 ${x.emp}${x.vits ? ` · 👑 ${x.vits}V` : ''}`).join('\n') : 'Nenhuma vida registrada ainda! Use *!minhavida* ou *!rotina*!';
    await sock.sendMessage(from, { text: decorarNatal('🏆 Ranking · Quem Tem a Melhor Vida', linhas) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rankfama' || cmd === 'topfama') {
    const lista = Object.values(db).filter(x => x && typeof x === 'object').sort((a, b) => ((b.fama || 0) * 10 + (b.seguidores || 0)) - ((a.fama || 0) * 10 + (a.seguidores || 0))).slice(0, 10);
    const med = ['🥇', '🥈', '🥉'];
    const linhas = lista.length ? lista.map((x, i) => `${med[i] || `${i + 1}º`} 📸 *${x.nome || 'Membro'}* — *${x.fama || 0} Fama* · *${(x.seguidores || 120).toLocaleString('pt-BR')} segs*`).join('\n') : 'Ninguém postou ainda! Use *!postarfama*!';
    await sock.sendMessage(from, { text: decorarNatal('📸 Ranking · Maiores Influencers da House', linhas) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rankpetsvida') {
    const arenaDb = loadDB('pets_arena_v62', {});
    const lista = Object.values(arenaDb).filter(p => p && p.nome).sort((a, b) => ((b.vitorias || 0) * 50 + (b.nivel || 1) * 15) - ((a.vitorias || 0) * 50 + (a.nivel || 1) * 15)).slice(0, 10);
    const med = ['🥇', '🥈', '🥉'];
    const linhas = lista.length ? lista.map((p, i) => `${med[i] || `${i + 1}º`} 🐾 *${p.nome}* (${p.especie}) — *Nv.${p.nivel}* · *${p.vitorias}V/${p.derrotas}D*\n   ↳ Dono(a): *${p.donoNome}*`).join('\n') : 'Nenhum pet entrou na arena ainda! Use *!arenapet @pessoa*!';
    await sock.sendMessage(from, { text: decorarNatal('🐾 Ranking · Pets Mais Fortes da Arena', linhas) }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = { ALL_VIDA_VIRTUAL_V62_COMMANDS, calcularPontuacaoVida, handleVidaVirtualV62 };
