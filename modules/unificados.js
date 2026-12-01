const mir = require('../data/miraculous_db.json');
const golds = require('../data/golds_db.json');
const pets = require('../data/pets_db.json');
const kw = require('../data/kwamis_db.json');
const al = require('../data/aleatorios_db.json');
const expV8 = require('../data/expansao_v8.json');
const { decorarNatal, escolher } = require('../utils/natal');
const { AUDIO_FILTERS, IMAGE_FILTERS } = require('../utils/mediaEngine');

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
}

const GRUPOS_UNIFICADOS = {
  medidor: {
    titulo: 'Medidores Divertidos',
    exemplo: '!medidor fome  ou  !medidor preguica @amigo',
    itens: al.medidores.map(m => ({ chave: m.cmd.replace(/^medidor/, ''), cmdReal: m.cmd, rotulo: m.titulo.replace(/^Medidor de /i, '') })),
    modulo: 'aleatorios'
  },
  qual: {
    titulo: 'Sorteios "Qual Você É?"',
    exemplo: '!qual animal  ou  !qual poder',
    itens: al.sorteios.map(s => ({ chave: s.cmd.replace(/^qual/, ''), cmdReal: s.cmd, rotulo: s.cmd.replace(/^qual/, '') })),
    modulo: 'aleatorios'
  },
  status: {
    titulo: 'Frases de Status',
    exemplo: '!status frio  ou  !status musica',
    itens: expV8.status_frases.map(([c, t]) => ({ chave: c.replace(/^status/, ''), cmdReal: c, rotulo: c.replace(/^status/, '') })),
    modulo: 'expansaoV8'
  },
  receita: {
    titulo: 'Receitas Rápidas',
    exemplo: '!receita brigadeiro  ou  !receita panqueca',
    itens: expV8.cozinha_receitas.map(([c, t]) => ({ chave: c.replace(/^receita/, ''), cmdReal: c, rotulo: c.replace(/^receita/, '') })),
    modulo: 'expansaoV8'
  },
  dev: {
    titulo: 'Dicas de Tecnologia & Dev',
    exemplo: '!dev js  ou  !dev luau  ou  !dev api',
    itens: expV8.tecnologia_dev.map(([c, t]) => ({ chave: c.replace(/^dev/, ''), cmdReal: c, rotulo: c.replace(/^dev/, '') })),
    modulo: 'expansaoV8'
  },
  curio: {
    titulo: 'Curiosidades do Mundo',
    exemplo: '!curio espaco  ou  !curio gatos',
    itens: expV8.curiosidades_mundo.map(([c, t]) => ({ chave: c.replace(/^curio/, ''), cmdReal: c, rotulo: c.replace(/^curio/, '') })),
    modulo: 'expansaoV8'
  },
  treino: {
    titulo: 'Treinos & Bem-Estar',
    exemplo: '!treino alongar  ou  !treino parede  ou  !treino flexao',
    itens: expV8.fitness_bemestar.map(([c, t]) => ({ chave: c.replace(/^treino/, ''), cmdReal: c, rotulo: c.replace(/^treino/, '') })),
    modulo: 'expansaoV8'
  },
  misterio: {
    titulo: 'Mistérios do Mundo (1 a 36)',
    exemplo: '!misterio 1  ou  !misterio 7',
    itens: expV8.misterios_urbanos.map(([c, t]) => ({ chave: c.replace(/^misterio/, ''), cmdReal: c, rotulo: t.replace(/^Mistério (do |da |de |das |dos )?/i, '') })),
    modulo: 'expansaoV8'
  },
  emprego: {
    titulo: 'Profissões · Golds & Vida Real',
    exemplo: '!emprego programador  ou  !emprego musico',
    itens: golds.empregos.map(e => ({ chave: e.cmd.replace(/^emprego/, ''), cmdReal: e.cmd, rotulo: `${e.nome} (${e.salario} G)` })),
    modulo: 'golds'
  },
  casa: {
    titulo: 'Imobiliária · Comprar Casa',
    exemplo: '!casa kitnet  ou  !casa mansao',
    itens: golds.casas.map(c => ({ chave: c.cmd.replace(/^casa/, ''), cmdReal: c.cmd, rotulo: `${c.nome} (${c.preco} G)` })),
    modulo: 'golds'
  },
  movel: {
    titulo: 'Loja de Móveis',
    exemplo: '!movel pcgamer  ou  !movel piscina',
    itens: golds.moveis.map(m => ({ chave: m.cmd.replace(/^movel/, ''), cmdReal: m.cmd, rotulo: `${m.nome} (${m.preco} G)` })),
    modulo: 'golds'
  },
  carro: {
    titulo: 'Concessionária · Veículos',
    exemplo: '!carro moto  ou  !carro porsche',
    itens: golds.veiculos.map(v => ({ chave: v.cmd.replace(/^carro/, ''), cmdReal: v.cmd, rotulo: `${v.nome} (${v.preco} G)` })),
    modulo: 'golds'
  },
  empresa: {
    titulo: 'Abrir Empresa Própria',
    exemplo: '!empresa padaria  ou  !empresa gamedev',
    itens: golds.empresas.map(e => ({ chave: e.cmd.replace(/^empresa/, ''), cmdReal: e.cmd, rotulo: `${e.nome} (${e.preco} G)` })),
    modulo: 'golds'
  },
  comprar: {
    titulo: 'Shopping & Restaurantes',
    exemplo: '!comprar pizza  ou  !comprar guitarra',
    itens: golds.compras.map(c => ({ chave: c.cmd.replace(/^(comer|comprar)/, ''), cmdReal: c.cmd, rotulo: `${c.nome} (${c.preco} G)` })),
    modulo: 'golds'
  },
  viajar: {
    titulo: 'Agência de Viagens',
    exemplo: '!viajar paris  ou  !viajar toquio',
    itens: golds.viagens.map(v => ({ chave: v.cmd.replace(/^viajar/, ''), cmdReal: v.cmd, rotulo: `${v.nome} (${v.preco} G)` })),
    modulo: 'golds'
  },
  adotar: {
    titulo: 'Adotar Pet (30 Espécies)',
    exemplo: '!adotar gato  ou  !adotar raposa',
    itens: pets.especies.map(e => ({ chave: e.cmd.replace(/^adotar/, ''), cmdReal: e.cmd, rotulo: e.nome })),
    modulo: 'pets'
  },
  petcomer: {
    titulo: 'Comidas para seu Pet',
    exemplo: '!petcomer racao  ou  !petcomer biscoito',
    itens: pets.comidas.map(c => ({ chave: c.cmd.replace(/^pet/, ''), cmdReal: c.cmd, rotulo: c.nome })),
    modulo: 'pets'
  },
  petbrincar: {
    titulo: 'Brinquedos do Pet',
    exemplo: '!petbrincar bola  ou  !petbrincar laser',
    itens: pets.brinquedos.map(b => ({ chave: b.cmd.replace(/^pet/, ''), cmdReal: b.cmd, rotulo: b.nome })),
    modulo: 'pets'
  },
  petvestir: {
    titulo: 'Roupas & Acessórios do Pet',
    exemplo: '!petvestir gorro  ou  !petvestir coroa',
    itens: pets.roupas.map(r => ({ chave: r.cmd.replace(/^pet/, ''), cmdReal: r.cmd, rotulo: r.nome })),
    modulo: 'pets'
  },
  petpassear: {
    titulo: 'Passeios com o Pet',
    exemplo: '!petpassear paris  ou  !petpassear parque',
    itens: pets.passeios.map(p => ({ chave: p.cmd.replace(/^pet/, ''), cmdReal: p.cmd, rotulo: p.nome })),
    modulo: 'pets'
  },
  akuma: {
    titulo: 'Akumatizados · 6ª Temporada+ & OC (Chrysalis)',
    exemplo: '!akuma climatiqueen  ou  !akuma oc chuva  ou  !akumaoc-chuva',
    itens: require('../data/akuma_s6_plus.json').map(a => ({
      chave: a.nome.toLowerCase().replace(/[^a-z0-9]/g, ''),
      cmdReal: 'akumas6',
      rotulo: `${a.nome} (${a.local})`
    })),
    modulo: 'v20'
  },
  heroi: {
    titulo: 'Heróis de Miraculous',
    exemplo: '!heroi viperion  ou  !heroi ladybug',
    itens: mir.herois.map(h => ({ chave: h.cmd, cmdReal: h.cmd, rotulo: h.nome })),
    modulo: 'miraculous'
  },
  localparis: {
    titulo: 'Locais Icônicos de Paris',
    exemplo: '!localparis torreeiffel  ou  !localparis barcoliberty',
    itens: mir.locais.map(l => ({ chave: l.cmd, cmdReal: l.cmd, rotulo: l.nome })),
    modulo: 'miraculous'
  },
  fusao: {
    titulo: 'Fusões & Formas Miraculous',
    exemplo: '!fusao dragonbug  ou  !fusao snakenoir',
    itens: mir.fusoes.map(f => ({ chave: f.cmd, cmdReal: f.cmd, rotulo: f.nome })),
    modulo: 'miraculous'
  },
  kwamicomer: {
    titulo: 'Comidas para seu Kwami',
    exemplo: '!kwamicomer macaron  ou  !kwamicomer camembert',
    itens: kw.comidas.map(c => ({ chave: c.cmd.replace(/^kwami/, ''), cmdReal: c.cmd, rotulo: c.nome })),
    modulo: 'kwami'
  },
  kwamipocao: {
    titulo: 'Poções Elementais dos Kwamis',
    exemplo: '!kwamipocao gelo  ou  !kwamipocao espaco',
    itens: kw.pocoes.map(p => ({ chave: p.cmd.replace(/^pocaokwami/, ''), cmdReal: p.cmd, rotulo: p.nome })),
    modulo: 'kwami'
  },
  efeitoaudio: {
    titulo: 'Modificadores de Áudio (Responda um Áudio/Vídeo)',
    exemplo: '!efeitoaudio slowed  ou  !efeitoaudio esquilo',
    itens: Object.keys(AUDIO_FILTERS).map(k => ({ chave: k, cmdReal: k, rotulo: k })),
    modulo: 'efeitos'
  },
  efeitoimg: {
    titulo: 'Filtros de Imagem (Responda Foto ou @marcado)',
    exemplo: '!efeitoimg glitch  ou  !efeitoimg neon',
    itens: Object.keys(IMAGE_FILTERS).map(k => ({ chave: k, cmdReal: k, rotulo: k })),
    modulo: 'efeitos'
  },
  papel: {
    titulo: 'Papéis de Cidade Dorme',
    exemplo: '!papel assassino  ou  !papel detetive',
    itens: ['cidadao','assassino','detetive','medico','bruxa','bobo','cacador','prefeito','cupido','espiao','guardiao','soberano'].map(p => ({ chave: p, cmdReal: 'papel' + p, rotulo: p })),
    modulo: 'cidadeDorme'
  },
  prova: {
    titulo: 'Provas Escolares',
    exemplo: '!prova mat  ou  !prova hist  ou  !prova ingles',
    itens: ['mat','hist','geo','ciencias','port','ingles'].map(p => ({ chave: p, cmdReal: 'prova' + p, rotulo: p })),
    modulo: 'escola'
  },
  tocar: {
    titulo: 'Instrumentos Musicais',
    exemplo: '!tocar guitarra  ou  !tocar bateria',
    itens: ['guitarra','violao','bateria','piano','baixo','violino','sax','flautadoce','teclado','ukulele','harpa','trompete'].map(i => ({ chave: i, cmdReal: 'tocar' + i, rotulo: i })),
    modulo: 'musica'
  },
  classe: {
    titulo: 'Classes da Arena',
    exemplo: '!classe bardo  ou  !classe mago',
    itens: ['espadachim','mago','bardo','ladino','guardiao','arqueiro','alquimista','paladino'].map(c => ({ chave: c, cmdReal: 'classe' + c, rotulo: c })),
    modulo: 'combate'
  },
  magia: {
    titulo: 'Magias da Arena',
    exemplo: '!magia tempo  ou  !magia gelo',
    itens: ['fogo','gelo','raio','sombra','luz','tempo','vento','melodia','cristal','caos'].map(m => ({ chave: m, cmdReal: 'magia' + m, rotulo: m })),
    modulo: 'combate'
  },
  arma: {
    titulo: 'Armas da Arena',
    exemplo: '!arma lira  ou  !arma espada',
    itens: ['espada','cajado','lira','arco','adaga','lanca','machado','escudo'].map(a => ({ chave: a, cmdReal: 'arma' + a, rotulo: a })),
    modulo: 'combate'
  }
};

const ALL_UNIFICADOS_COMMANDS = Object.keys(GRUPOS_UNIFICADOS);

async function handleUnificados(cmd, ctx, dispatchMap) {
  if (cmd === 'akuma') {
    const { handleV20Supremo } = require('./v20Supremo');
    const a0 = (ctx.args[0] || '').toLowerCase();
    if (a0 === 'oc' || a0 === 'criar' || a0 === 'ia') {
      return await handleV20Supremo('akumaoc', { ...ctx, args: ctx.args.slice(1) });
    }
    if (a0 === 'lista' || a0 === 'todos') {
      return await handleV20Supremo('listaakumas6', ctx);
    }
    return await handleV20Supremo('akumas6', ctx);
  }

  if (!GRUPOS_UNIFICADOS[cmd]) return false;
  const { sock, from, msg, args } = ctx;
  const grupo = GRUPOS_UNIFICADOS[cmd];
  const escolhaRaw = (args[0] || '').trim();

  // Sem argumento -> mostra todas as variações de forma super organizada em 1 mensagem!
  if (!escolhaRaw || escolhaRaw.toLowerCase() === 'lista') {
    const opcoesTxt = grupo.itens.map(x => `\`${x.chave}\``).join(' · ');
    await sock.sendMessage(from, {
      text: decorarNatal(
        `${grupo.titulo}`,
        `◈ *Como usar:* ${grupo.exemplo}\n` +
        `◈ *Ou sorteie:* *!${cmd} aleatorio*\n\n` +
        `✦ *Opções disponíveis (${grupo.itens.length}):*\n${opcoesTxt}`
      )
    }, { quoted: msg });
    return true;
  }

  let item;
  if (norm(escolhaRaw) === 'aleatorio' || norm(escolhaRaw) === 'random') {
    item = escolher(grupo.itens);
  } else {
    const alvoNorm = norm(escolhaRaw);
    item = grupo.itens.find(x => norm(x.chave) === alvoNorm)
      || grupo.itens.find(x => norm(x.chave).includes(alvoNorm) || norm(x.rotulo).includes(alvoNorm));
  }

  if (!item) {
    const sugeridas = grupo.itens.slice(0, 12).map(x => `\`${x.chave}\``).join(' · ');
    await sock.sendMessage(from, {
      text: decorarNatal(
        `Opção não encontrada em !${cmd}`,
        `✕ Não achei *"${escolhaRaw}"*.\n◈ Algumas opções: ${sugeridas}...\n› Digite apenas *!${cmd}* para ver todas as ${grupo.itens.length} opções!`
      )
    }, { quoted: msg });
    return true;
  }

  const handlerAlvo = dispatchMap[grupo.modulo];
  if (typeof handlerAlvo === 'function') {
    const novoCtx = { ...ctx, args: args.slice(1) };
    return await handlerAlvo(item.cmdReal, novoCtx);
  }
  return false;
}

module.exports = { handleUnificados, ALL_UNIFICADOS_COMMANDS, GRUPOS_UNIFICADOS };
