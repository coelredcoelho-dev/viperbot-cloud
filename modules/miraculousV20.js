const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, montarPlacaSimih, barraProgresso, escolher, aplicarFonte, estilizarBoldItalic } = require('../utils/natal');
const { chamarLLMReal, gerarImagemIA } = require('../utils/kwamiAI');
const { enviarComMidiaKwami } = require('../utils/kwamiMedia');
const { gerarCardEspecialV20 } = require('../utils/socialTemplates');
const { verificarAdmin } = require('./personalizar');
const { iniciarEventoAkumatizado } = require('./eventoAkuma');
const kwData = require('../data/kwamis_db.json');
const akumasS6 = require('../data/akuma_eventos.json');

const KWAMI_BY_ID = new Map(kwData.kwamis.map(k => [k.id.toLowerCase(), k]));

const MAGICARRONS = {
  agua:       { nome: 'Magicarron Aqua (Verde)',      forma: 'Forma Aquática (Sereia)',      bonus: 'Respiração subaquática, nadadeiras velozes e controle de correnteza', cor: '#06b6d4' },
  gelo:       { nome: 'Magicarron Glacial (Azul)',    forma: 'Forma Glacial (Patins)',       bonus: 'Resistência ao frio extremo, lâminas de gelo e rajada congelante', cor: '#38bdf8' },
  espaco:     { nome: 'Magicarron Cosmo (Roxo)',      forma: 'Forma Espacial (Astro)',       bonus: 'Voo supersônico no espaço, escudo atmosférico e velocidade orbital', cor: '#8b5cf6' },
  fogo:       { nome: 'Magicarron Solar (Vermelho)',  forma: 'Forma Solar (Chama)',          bonus: 'Escudo térmico, golpes incandescentes e luz purificadora', cor: '#f97316' },
  tempo:      { nome: 'Magicarron Infinito (Turq.)',  forma: 'Forma Ressonada (Crono)',      bonus: 'Percepção temporal ampliada e recarga mais rápida de poderes', cor: '#14b8a6' },
  sombra:     { nome: 'Magicarron Eclipse (Índigo)',  forma: 'Forma Eclipse (Furtiva)',      bonus: 'Camuflagem nas sombras, passos silenciosos e visão noturna', cor: '#6366f1' },
  musica:     { nome: 'Magicarron Melodia (Dourado)', forma: 'Forma Harmônica (Sinfonia)',   bonus: 'Ondas sonoras calmantes, quebra de ilusões e buff em aliados', cor: '#eab308' }
};

const ANTIGOS_PORTADORES = [
  { nome: 'Jeanne d’Arc (Portadora Ancestral)', era: 'França Medieval (Séc. XV)', tom: 'corajosa, firme e inspiradora' },
  { nome: 'Hipólita das Amazonas', era: 'Grécia Antiga', tom: 'estrategista, nobre e protetora' },
  { nome: 'Mestre Wang Fu (Jovem)', era: 'Templo dos Guardiões (Séc. XIX)', tom: 'sábio, sereno e acolhedor' },
  { nome: 'Bọ̀rọ̀kínní (Guardião das Estrelas)', era: 'África Antiga', tom: 'poético, calmo e cheio de sabedoria ancestral' },
  { nome: 'Mudekudeku (Portador do Vento)', era: 'Oriente Antigo', tom: 'disciplinado, zen e perspicaz' },
  { nome: 'Cernunnos (Portador da Floresta)', era: 'Gália Antiga', tom: 'protetor, gentil e ligado à natureza' }
];

const ALL_MIRA_V20_COMMANDS = [
  // Magicarrons & Evolução de Poderes
  'magicarrons', 'darmagicarron', 'evoluirpoder', 'meuspoderes', 'lojamagicarrons',
  // Kwagatama (100% vínculo!)
  'kwagatama', 'invocarkwagatama', 'falarportadores', 'reuniaoportadores',
  // Amokizar & Sentimonstros
  'amokizar', 'sentimonstro', 'destruiramok', 'liberarpena', 'meussentimonstros',
  // Renunciar Miraculous
  'renunciar', 'renunciarmiraculous',
  // Miraculous Ladybug & Talismã Mágico
  'miraculousladybug', 'restaurarparis', 'talismamagico', 'charmemagico', 'meustalismas',
  // Adicionar Evento (fixa + marca todos)
  'adicionarevento', 'addevento', 'eventosfixos', 'removerevento',
  // Ultrakumas 6ª Temporada+ & Gerador OC por IA
  'akumaoc', 'akuma6', 'ultrakumaoc', 'invocaroc',
  // Novos Comandos de Vínculo & Comida com Kwami
  'carinhokwami', 'treinarkwami', 'passearkwami', 'presentearkwami', 'elogiarkwami',
  'cozinharkwami', 'dormirkwami', 'desabafarkwami', 'cantarkwami', 'brincarkwami',
  'vinculo', 'statusvinculo'
];

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

function getEvoUser(db, userId) {
  if (!db[userId]) {
    db[userId] = {
      nivelPoder: 1,
      magicarronsUsados: [],
      formasDesbloqueadas: [],
      kwagatama: false,
      kwagatamaEm: null,
      talismasRecebidos: []
    };
  }
  return db[userId];
}

function getKwamiUser(userId, pushName, kwIdFallback = 'sass') {
  const kdb = loadDB('kwamis_users', {});
  if (!kdb[userId]) {
    kdb[userId] = { portador: pushName, kwamiId: kwIdFallback, energia: 100, vinculo: 50, fome: 85, transformado: false, pocaoAtiva: 'Nenhuma' };
  }
  return { kdb, st: kdb[userId] };
}

function getIdentidadeSegura(sender, pushName, from) {
  const { getIdentidade } = require('./identidadeMiraculous');
  return getIdentidade(sender, pushName, from);
}

async function gerarAkumaOCComIA(tema, autorNome) {
  const temaLimpo = String(tema || 'tempestade misteriosa').trim();
  const sys =
    `Crie um vilão Ultrakumatizado OC INÉDITO no estilo da 6ª temporada de Miraculous (akumatizado por Chrysalis) baseado no tema: "${temaLimpo}".\n` +
    `Responda APENAS um JSON puro válido (sem markdown) em português do Brasil:\n` +
    `{"nome":"Nome criativo do vilão","civil":"Nome civil inventado em Paris","motivo":"Motivo emocional da akumatização","objeto":"Objeto onde está o Ultrakuma","poder":"Descrição impactante dos poderes","fraqueza":"Ponto fraco tático","local":"Local famoso de Paris","citacao":"Frase marcante do vilão","personalidade":"Traços de personalidade","icone":"1 emoji temático"}`;

  const raw = await chamarLLMReal(sys, [], `Tema do Ultrakuma OC: ${temaLimpo}`);
  if (raw) {
    try {
      const m = raw.match(/\{[\s\S]*\}/);
      if (m) {
        const p = JSON.parse(m[0]);
        if (p.nome && p.poder) {
          return {
            id: 'oc-' + norm(p.nome).replace(/[^a-z0-9]/g, '').slice(0, 18),
            nome: String(p.nome).slice(0, 36),
            civil: String(p.civil || `Cidadão de Paris (${temaLimpo})`).slice(0, 42),
            motivo: String(p.motivo || `Sentimento intenso ligado a ${temaLimpo}`).slice(0, 120),
            objeto: String(p.objeto || `Amuleto ligado a ${temaLimpo}`).slice(0, 50),
            poder: String(p.poder).slice(0, 180),
            fraqueza: String(p.fraqueza || 'Destruir o objeto akumatizado antes do carregamento completo').slice(0, 100),
            local: String(p.local || 'Torre Eiffel / Rio Sena').slice(0, 45),
            citacao: String(p.citacao || `O poder de ${temaLimpo} vai dominar Paris inteira!`).slice(0, 110),
            personalidade: String(p.personalidade || 'dramático, intenso e determinado').slice(0, 90),
            icone: String(p.icone || '🦋').slice(0, 4),
            simbolos: '🦋 ⚡ ❖ ✦',
            ornamento: '❖',
            hp: 210,
            temporada: '6+ (OC IA)',
            criadoPor: autorNome,
            usouIA: true
          };
        }
      }
    } catch {}
  }

  // Fallback criativo instantâneo caso a IA esteja ocupada
  const cap = temaLimpo.charAt(0).toUpperCase() + temaLimpo.slice(1);
  return {
    id: 'oc-' + norm(temaLimpo).replace(/[^a-z0-9]/g, '').slice(0, 16),
    nome: `${escolher(['Lorde', 'Lady', 'Mestre', 'Sombra', 'Espectro'])} ${cap}`,
    civil: `${escolher(['Lucas', 'Clara', 'Matteo', 'Camille', 'Noé', 'Sofia'])} Moreau`,
    motivo: `Sentiu-se ignorado(a) quando tudo relacionado a ${temaLimpo} deu errado em Paris`,
    objeto: `${escolher(['Pingente brilhante', 'Bracelete prateado', 'Relógio de bolso', 'Caderno encantado'])} de ${temaLimpo}`,
    poder: `Manipulação absoluta de ${temaLimpo}: cria tempestades temáticas, armadilhas de energia e ondas capazes de transformar o cenário inteiro`,
    fraqueza: `Fica vulnerável por 3 segundos logo após liberar seu ataque máximo de ${temaLimpo}`,
    local: escolher(['Ponte das Artes', 'Torre Eiffel', 'Place des Vosges', 'Barco Liberty', 'Museu do Louvre']),
    citacao: `Agora Paris inteira vai sentir a força implacável de ${temaLimpo}!`,
    personalidade: `intenso, teatral e obcecado por ${temaLimpo}`,
    icone: '🦋',
    simbolos: '🦋 ⚡ ❖ ✦',
    ornamento: '❖',
    hp: 205,
    temporada: '6+ (OC)',
    criadoPor: autorNome,
    usouIA: false
  };
}

async function handleMiraculousV20(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;

  // Suporta comandos dinâmicos como !akumaoc-chuva e !akumas6_<id> vindos de !akuma!
  const ehAkumaOcHifen = cmd.startsWith('akumaoc-') || cmd.startsWith('ultrakumaoc-');
  const ehAkumaS6Direto = cmd.startsWith('akumas6_');
  if (!ALL_MIRA_V20_COMMANDS.includes(cmd) && !ehAkumaOcHifen && !ehAkumaS6Direto) return false;

  const textoArg = args.join(' ').trim();
  const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
    || msg.message?.extendedTextMessage?.contextInfo?.participant
    || null;

  // ==================== 1. ULTRAKUMAS 6ª TEMPORADA+ (!akumas6_* / !akuma6) ====================
  if (ehAkumaS6Direto || cmd === 'akuma6') {
    const idBusca = ehAkumaS6Direto ? cmd.replace(/^akumas6_/, '') : norm(textoArg);
    const vilao = (idBusca && akumasS6.find(a => norm(a.id).includes(idBusca) || norm(a.nome).includes(idBusca)))
      || escolher(akumasS6);
    const imgRes = await gerarImagemIA(`Miraculous Ladybug Season 6 supervillain ${vilao.nome}, purple dark butterfly energy, Paris background, dramatic lighting`, { largura: 768, altura: 512 });
    const card = await gerarCardEspecialV20({
      cabecalho: `ULTRAKUMA · TEMPORADA ${vilao.temporada || 6}`,
      titulo: vilao.nome,
      subtitulo: `Civil: ${vilao.civil} · HP: ${vilao.hp}`,
      detalhes: [
        `Objeto: ${vilao.objeto}`,
        `Poder: ${vilao.poder}`,
        `Local: ${vilao.local}`,
        `Frase: "${vilao.citacao}"`
      ],
      cor1: '#1a0429', cor2: '#4c1d95', accent: '#e879f9',
      fotoBuf: imgRes?.buffer || null
    });
    const cap = decorarNatal(
      `Ultrakuma S6 · ${vilao.nome} 🦋`,
      `◈ *Identidade Civil:* ${vilao.civil}\n` +
      `🔮 *Objeto Ultrakumatizado:* ${vilao.objeto}\n` +
      `⚡ *Poderes:* ${vilao.poder}\n` +
      `📍 *Local:* ${vilao.local}\n` +
      `💬 *Frase:* _“${vilao.citacao}”_\n\n` +
      `› Crie um Ultrakuma OC inédito com *!akumaoc <tema>* (ex: *!akumaoc-chuva*)!`
    );
    await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }

  // ==================== 2. AKUMATIZADO OC POR IA (!akumaoc <tema> ou !akumaoc-chuva) ====================
  if (['akumaoc', 'ultrakumaoc', 'invocaroc'].includes(cmd) || ehAkumaOcHifen) {
    const temaHifen = ehAkumaOcHifen ? cmd.split('-').slice(1).join(' ').replace(/_/g, ' ') : '';
    const temaFinal = (temaHifen + ' ' + textoArg).trim() || escolher(['chuva', 'música sombria', 'espelhos', 'flores congeladas', 'tempo quebrado', 'sombras neon', 'origami elétrico']);
    const querBatalha = cmd === 'invocaroc' || /\bbatalha\b|\blutar\b|\binvocar\b/i.test(textoArg);

    await sock.sendMessage(from, { text: decorarNatal('Chrysalis · Forjando Ultrakuma OC', `🦋 A IA está criando um Ultrakuma inédito com o tema *"${temaFinal}"*... aguarde um instante!`) }, { quoted: msg });

    const oc = await gerarAkumaOCComIA(temaFinal, pushName);
    const imgRes = await gerarImagemIA(`Miraculous Ladybug Season 6 akumatized supervillain named ${oc.nome}, theme ${temaFinal}, glowing purple chrysalis aura in Paris night`, { largura: 768, altura: 512 });
    const card = await gerarCardEspecialV20({
      cabecalho: `ULTRAKUMA OC · TEMA: ${temaFinal.toUpperCase()}`,
      titulo: oc.nome,
      subtitulo: `Civil: ${oc.civil} · HP: ${oc.hp}`,
      detalhes: [
        `Objeto: ${oc.objeto}`,
        `Poder: ${oc.poder}`,
        `Fraqueza: ${oc.fraqueza}`,
        `Local: ${oc.local}`,
        `Motivo: ${oc.motivo}`
      ],
      cor1: '#140526', cor2: '#581c87', accent: '#f0abfc',
      fotoBuf: imgRes?.buffer || null
    });

    const cap = decorarNatal(
      `Ultrakuma OC Gerado · ${oc.nome} 🦋`,
      `✦ *Tema:* ${temaFinal}\n` +
      `👤 *Identidade Civil:* ${oc.civil}\n` +
      `💔 *Motivo:* ${oc.motivo}\n` +
      `🔮 *Objeto Ultrakumatizado:* ${oc.objeto}\n` +
      `⚡ *Poderes:* ${oc.poder}\n` +
      `🎯 *Fraqueza:* ${oc.fraqueza}\n` +
      `📍 *Local em Paris:* ${oc.local}\n` +
      `💬 *Fala:* _“${oc.citacao}”_\n\n` +
      `› Para soltar este OC em batalha RPG no grupo, use *!invocaroc ${temaFinal}*!`
    );
    await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });

    if (querBatalha) {
      await iniciarEventoAkumatizado(sock, from, msg, { enviadaPorNome: pushName, vilaoCustom: oc });
    }
    return true;
  }

  // ==================== 3. MAGICARRONS & EVOLUÇÃO DE PODERES ====================
  if (['magicarrons', 'lojamagicarrons'].includes(cmd)) {
    const lista = Object.entries(MAGICARRONS).map(([k, m]) => `🍪 *!darmagicarron ${k}* — *${m.nome}*\n   └ _${m.forma}: ${m.bonus}_`).join('\n\n');
    await sock.sendMessage(from, {
      text: decorarNatal(
        'Magicarrons · Evolução de Poderes',
        `✦ Entregue Magicarrons ao seu Kwami para *evoluir seus poderes* e desbloquear novas formas elementais!\n\n${lista}\n\n› Veja suas evoluções com *!meuspoderes* ou evolua com *!evoluirpoder*!`
      )
    }, { quoted: msg });
    return true;
  }

  if (['darmagicarron', 'evoluirpoder'].includes(cmd)) {
    const ident = getIdentidadeSegura(sender, pushName, from);
    if (!ident?.kwamiId) {
      await sock.sendMessage(from, { text: decorarNatal('Sem Kwami', '◈ Escolha seu Miraculous primeiro com *!escolhermiraculous cobra* (ou outro)!') }, { quoted: msg });
      return true;
    }
    const kw = KWAMI_BY_ID.get(ident.kwamiId) || kwData.kwamis[0];
    const tipoKey = norm(args[0]) || escolher(Object.keys(MAGICARRONS));
    const mag = MAGICARRONS[tipoKey] || MAGICARRONS.agua;

    const evoDb = loadDB('kwami_evolucoes_v20', {});
    const evo = getEvoUser(evoDb, sender);
    const { kdb, st } = getKwamiUser(sender, pushName, kw.id);

    const novo = !evo.formasDesbloqueadas.includes(mag.forma);
    if (novo) evo.formasDesbloqueadas.push(mag.forma);
    if (!evo.magicarronsUsados.includes(tipoKey)) evo.magicarronsUsados.push(tipoKey);
    evo.nivelPoder = Math.min(10, evo.nivelPoder + 1);
    saveDB('kwami_evolucoes_v20', evoDb);

    st.energia = 100;
    st.fome = 100;
    st.pocaoAtiva = mag.forma;
    st.vinculo = Math.min(100, (st.vinculo || 50) + 7);
    saveDB('kwamis_users', kdb);

    const placa = montarPlacaSimih({
      cabecalho: `✨ ${aplicarFonte('Evolução de Poder', 'boldScript')} · ${estilizarBoldItalic(kw.nome)}`,
      subtitulo: `${mag.nome} · Nível de Poder ${evo.nivelPoder}/10`,
      citacao: `${kw.nome}, evoluir poderes!`,
      simbolosLinha: '🍪 ✨ ⚡ ✦ ★',
      ornamento: '୨ৎ', iconeAcao: '🍪', iconeFala: '⚡', iconePos: '✨', iconePens: '💭',
      acao: `${pushName} entrega um *${mag.nome}* brilhante para ${kw.nome}, que morde o doce mágico e começa a irradiar uma aura cintilante ao redor da joia de ${kw.miraculous}`,
      fala: `Uau, ${pushName}!! Sinto a energia do ${mag.nome} despertando! Agora você desbloqueou a *${mag.forma}* — ${mag.bonus}!`,
      posFala: `O traje de ${ident.heroi || pushName} se transforma com detalhes elementais enquanto o poder sobe para o *Nível ${evo.nivelPoder}*`,
      pensamento: `Com esse nível de sintonia, nenhum Ultrakuma tem chance contra nós!`,
      rodape: `Vínculo: ${st.vinculo}% (+7%) · Formas: ${evo.formasDesbloqueadas.length}/${Object.keys(MAGICARRONS).length}${st.vinculo >= 100 ? ' · ★ KWAGATAMA PRONTO (!kwagatama)!' : ''}`
    });
    await enviarComMidiaKwami(sock, from, msg, kw.id, placa);
    return true;
  }

  if (cmd === 'meuspoderes') {
    const ident = getIdentidadeSegura(sender, pushName, from);
    const evoDb = loadDB('kwami_evolucoes_v20', {});
    const evo = getEvoUser(evoDb, sender);
    const { st } = getKwamiUser(sender, pushName, ident?.kwamiId || 'sass');
    const formasTxt = evo.formasDesbloqueadas.length
      ? evo.formasDesbloqueadas.map(f => `✦ ${f}`).join('\n')
      : '◈ Nenhuma ainda — dê um Magicarron com *!darmagicarron agua*!';
    await sock.sendMessage(from, {
      text: decorarNatal(
        `Evolução de Poderes · ${pushName}`,
        `🐞 *Miraculous:* ${ident?.miraculous || 'Nenhum (!escolhermiraculous)'}\n` +
        `⚡ *Nível de Poder:* ${evo.nivelPoder}/10\n` +
        `💚 *Vínculo com Kwami:* ${barraProgresso(st.vinculo || 50, 100, 10)}\n` +
        `🔮 *Kwagatama:* ${evo.kwagatama ? 'INVOCADO ✦ (Use !falarportadores)' : (st.vinculo >= 100 ? 'LIBERADO! Use *!kwagatama* agora!' : `Bloqueado (atinge 100% de vínculo!)`)}\n\n` +
        `🍪 *Formas Desbloqueadas via Magicarrons:*\n${formasTxt}`
      )
    }, { quoted: msg });
    return true;
  }

  // ==================== 4. KWAGATAMA (DISPONÍVEL COM 100% DE VÍNCULO!) ====================
  if (cmd === 'kwagatama' || cmd === 'invocarkwagatama') {
    const ident = getIdentidadeSegura(sender, pushName, from);
    if (!ident?.kwamiId) {
      await sock.sendMessage(from, { text: decorarNatal('Kwagatama', '◈ Você precisa ter um Miraculous/Kwami vinculado primeiro! Use *!escolhermiraculous*.') }, { quoted: msg });
      return true;
    }
    const kw = KWAMI_BY_ID.get(ident.kwamiId) || kwData.kwamis[0];
    const { st } = getKwamiUser(sender, pushName, kw.id);
    const vinculoAtual = Number(st.vinculo ?? 50);

    if (vinculoAtual < 100) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Kwagatama · Vínculo Insuficiente',
          `🔮 O ritual sagrado do *Kwagatama* só pode ser invocado quando o seu vínculo com *${kw.nome}* atingir *100%*!\n\n` +
          `💚 *Seu vínculo atual:* ${barraProgresso(vinculoAtual, 100, 10)} (*${vinculoAtual}%/100%*)\n\n` +
          `✦ *Como subir vínculo rápido:*\n` +
          `• Converse com carinho com ${kw.nome} (a IA avalia o seu tom!)\n` +
          `• Dê comida (*!alimentarkwami*, *!cozinharkwami*) ou Magicarrons (*!darmagicarron*)\n` +
          `• Use *!carinhokwami*, *!treinarkwami*, *!passearkwami*, *!cantarkwami*, *!presentearkwami*!`
        )
      }, { quoted: msg });
      return true;
    }

    const evoDb = loadDB('kwami_evolucoes_v20', {});
    const evo = getEvoUser(evoDb, sender);
    evo.kwagatama = true;
    evo.kwagatamaEm = new Date().toISOString();
    saveDB('kwami_evolucoes_v20', evoDb);

    const placa = montarPlacaSimih({
      cabecalho: `🔮 ${aplicarFonte('Ritual do Kwagatama', 'boldScript')} · ${estilizarBoldItalic(kw.nome)}`,
      subtitulo: `Vínculo 100% Alcançado · Amuleto Sagrado de ${kw.miraculous}`,
      citacao: `Os laços verdadeiros atravessam todos os séculos`,
      simbolosLinha: '🔮 ✨ ⏳ ✦ ★',
      ornamento: '୨ৎ', iconeAcao: '✨', iconeFala: '🔮', iconePos: '★', iconePens: '💭',
      acao: `${kw.nome} gira no ar em um movimento ritualístico rapidíssimo, traçando runas brilhantes em espiral ao redor da joia de ${kw.miraculous}, concentra a essência de todos os antigos portadores e faz surgir diante de ${pushName} um *Kwagatama* resplandecente preso a um cordão mágico`,
      fala: `${pushName}... nosso vínculo chegou a 100%! Eu invoco este *Kwagatama* para você como símbolo eterno da nossa amizade. Com este amuleto sagrado, agora você tem o poder de *se comunicar diretamente com todos os antigos portadores* do Miraculous de ${kw.miraculous}!`,
      posFala: `O Kwagatama pousa suavemente nas mãos de ${pushName} brilhando na cor de ${kw.nome} enquanto ecos luminosos dos guardiões do passado se curvam em respeito`,
      pensamento: `Você é um dos portadores mais especiais que já conheci em milênios...`,
      rodape: `★ KWAGATAMA ATIVO! Use !falarportadores <sua pergunta> para invocar os antigos portadores!`
    });

    const card = await gerarCardEspecialV20({
      cabecalho: 'KWAGATAMA INVOCADO · VÍNCULO 100%',
      titulo: `Kwagatama de ${kw.nome}`,
      subtitulo: `Portador(a): ${pushName} · Miraculous de ${kw.miraculous}`,
      detalhes: [
        'Ritual concluido com vinculo maximo (100%)',
        'Permite se comunicar com antigos portadores',
        'Comando desbloqueado: !falarportadores <pergunta>',
        `Badge exclusiva ativada no seu !perfil VIP`
      ],
      cor1: '#1e1b4b', cor2: '#581c87', accent: '#ffd700'
    });
    if (card) {
      await sock.sendMessage(from, { image: card, caption: placa }, { quoted: msg });
    } else {
      await enviarComMidiaKwami(sock, from, msg, kw.id, placa);
    }
    return true;
  }

  if (cmd === 'falarportadores' || cmd === 'reuniaoportadores') {
    const evoDb = loadDB('kwami_evolucoes_v20', {});
    const evo = getEvoUser(evoDb, sender);
    const ident = getIdentidadeSegura(sender, pushName, from);
    if (!evo.kwagatama) {
      await sock.sendMessage(from, { text: decorarNatal('Kwagatama Necessário', '🔮 Você ainda não possui o *Kwagatama*! Alcance *100% de vínculo* com seu Kwami e use *!kwagatama* primeiro!') }, { quoted: msg });
      return true;
    }
    const antigo = escolher(ANTIGOS_PORTADORES);
    const pergunta = textoArg || 'Qual conselho você tem para mim como atual portador do Miraculous?';
    const sys =
      `Você é ${antigo.nome} (${antigo.era}), um(a) antigo(a) portador(a) do Miraculous de ${ident?.miraculous || 'Paris'} convocado(a) através do amuleto Kwagatama por ${pushName}.\n` +
      `Personalidade: ${antigo.tom}. Responda em português do Brasil em 3 frases profundas, épicas e acolhedoras respondendo à pergunta do portador atual.`;
    const respIA = await chamarLLMReal(sys, [], pergunta)
      || `Saudações, ${pushName}. Eu carreguei o Miraculous de ${ident?.miraculous || 'nossa linhagem'} na época de ${antigo.era}. Lembre-se: o verdadeiro poder não está apenas na joia, mas na coragem do seu coração e na confiança no seu Kwami.`;

    const placa = montarPlacaSimih({
      cabecalho: `⏳ ${aplicarFonte(antigo.nome, 'boldScript')} · ${estilizarBoldItalic('Reunião · Kwagatama')}`,
      subtitulo: `${antigo.era} · Espírito Ancestral`,
      simbolosLinha: '🔮 ⏳ ✨ ✦ ★',
      ornamento: '୨ৎ', iconeAcao: '🔮', iconeFala: '💬', iconePos: '✨', iconePens: '💭',
      acao: `O Kwagatama de ${pushName} flutua e projeta um portal etéreo de onde emerge a silhueta luminosa de *${antigo.nome}*`,
      fala: respIA,
      posFala: `O antigo portador assente com respeito antes da luz retornar suavemente ao Kwagatama`,
      pensamento: `O legado está em ótimas mãos nesta geração`,
      rodape: `Comunicação Ancestral · Kwagatama de ${pushName}`
    });
    await sock.sendMessage(from, { text: placa }, { quoted: msg });
    return true;
  }

  // ==================== 5. AMOKIZAR (MIRACULOUS DO PAVÃO · SENTIMONSTROS!) ====================
  if (cmd === 'amokizar' || cmd === 'sentimonstro') {
    const tema = textoArg.replace(/@\d+/g, '').trim() || escolher(['proteção absoluta', 'saudade eterna', 'coragem felina', 'tempestade de cristal', 'guardião sombrio']);
    const alvoTag = mentioned ? `@${mentioned.split('@')[0]}` : pushName;

    const sys =
      `Você está narrando o poder do Miraculous do Pavão (Amokização) em Miraculous RPG.\n` +
      `Crie um Sentimonstro original baseado na emoção/tema "${tema}" para "${alvoTag}".\n` +
      `Retorne APENAS JSON válido em PT-BR:\n` +
      `{"nome":"Nome do Sentimonstro","aparencia":"Descrição visual marcante","poder":"Poder principal do Sentimonstro","objetoAmok":"Objeto que guarda o Amok","falaDuusu":"Reação teatral de Duusu/portador"}`;

    let sent = null;
    const raw = await chamarLLMReal(sys, [], tema);
    if (raw) {
      try {
        const m = raw.match(/\{[\s\S]*\}/);
        if (m) sent = JSON.parse(m[0]);
      } catch {}
    }
    if (!sent || !sent.nome) {
      sent = {
        nome: `Senti-${tema.split(' ')[0].replace(/[^a-zA-ZÀ-ÿ]/g, '') || 'Guardião'}`,
        aparencia: `Criatura majestosa de energia azul-pavão moldada a partir de ${tema}`,
        poder: `Manifesta escudos e ataques baseados em ${tema}, obedecendo a quem segurar o objeto do Amok`,
        objetoAmok: escolher(['Broche prateado', 'Anel de safira', 'Pena cristalina', 'Pulseira encantada', 'Espelho de mão']),
        falaDuusu: `A emoção de ${tema} ganhou vida própria — o Sentimonstro está pronto para obedecer!`
      };
    }

    const amokDb = loadDB('sentimonstros_ativos', {});
    if (!amokDb[from]) amokDb[from] = [];
    amokDb[from].push({ ...sent, criador: pushName, dono: alvoTag, ts: Date.now() });
    if (amokDb[from].length > 15) amokDb[from] = amokDb[from].slice(-15);
    saveDB('sentimonstros_ativos', amokDb);

    const imgRes = await gerarImagemIA(`Miraculous peacock sentimonster creature glowing teal and royal blue feathers, ${sent.nome}, ${tema}, dramatic Paris sky`, { largura: 768, altura: 512 });
    const card = await gerarCardEspecialV20({
      cabecalho: 'AMOKIZAÇÃO · MIRACULOUS DO PAVÃO',
      titulo: sent.nome,
      subtitulo: `Emoção: ${tema} · Portador do Objeto: ${alvoTag}`,
      detalhes: [
        `Objeto do Amok: ${sent.objetoAmok}`,
        `Poder: ${sent.poder}`,
        `Aparencia: ${sent.aparencia}`
      ],
      cor1: '#082f49', cor2: '#1e1b4b', accent: '#38bdf8',
      fotoBuf: imgRes?.buffer || null
    });

    const placa = montarPlacaSimih({
      cabecalho: `🦚 ${aplicarFonte('Amokização', 'boldScript')} · ${estilizarBoldItalic(sent.nome)}`,
      subtitulo: `Poder da Emoção · Sentimonstro Criado`,
      citacao: `Eu retiro esta pena e a infundo com a energia do meu coração...`,
      simbolosLinha: '🦚 💙 ✨ 🪶 ✦',
      ornamento: '❖', iconeAcao: '🪶', iconeFala: '🦚', iconePos: '⚡', iconePens: '💭',
      acao: `${pushName} retira uma pena do leque do Pavão, transforma-a em um *Amok* brilhante que voa até o objeto *${sent.objetoAmok}* de ${alvoTag}`,
      fala: `Desperte, *${sent.nome}*! ${sent.falaDuusu} (${sent.poder})`,
      posFala: `Em meio a névoa azul-safira, surge ${sent.aparencia}, aguardando a primeira ordem`,
      pensamento: `Enquanto o objeto ${sent.objetoAmok} estiver intacto, o Sentimonstro existirá`,
      rodape: `Libere o Amok depois com !destruiramok ou !liberarpena`
    });

    await sock.sendMessage(from, card ? { image: card, caption: placa, mentions: mentioned ? [mentioned] : undefined } : { text: placa, mentions: mentioned ? [mentioned] : undefined }, { quoted: msg });
    return true;
  }

  if (cmd === 'destruiramok' || cmd === 'liberarpena') {
    const amokDb = loadDB('sentimonstros_ativos', {});
    const lista = amokDb[from] || [];
    if (!lista.length) {
      await sock.sendMessage(from, { text: decorarNatal('Amok / Sentimonstro', '🪶 Não há nenhum Sentimonstro ativo neste grupo no momento!') }, { quoted: msg });
      return true;
    }
    const ultimo = lista.pop();
    saveDB('sentimonstros_ativos', amokDb);
    await sock.sendMessage(from, {
      text: decorarNatal(
        `Amok Liberado · ${ultimo.nome} 🪶`,
        `✦ *${pushName}* quebrou *${ultimo.objetoAmok}* e libertou a pena do Amok!\n` +
        `🦚 _*${ultimo.nome}* se desfaz em partículas azuis cintilantes enquanto a pena branca purificada sobe suavemente ao céu de Paris._`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'meussentimonstros') {
    const amokDb = loadDB('sentimonstros_ativos', {});
    const lista = amokDb[from] || [];
    const txt = lista.length
      ? lista.map((s, i) => `${i + 1}. 🦚 *${s.nome}* — Objeto: _${s.objetoAmok}_ (Criado por ${s.criador})`).join('\n')
      : '◈ Nenhum Sentimonstro ativo neste grupo. Use *!amokizar <emoção/tema>*!';
    await sock.sendMessage(from, { text: decorarNatal('Sentimonstros Ativos', txt) }, { quoted: msg });
    return true;
  }

  // ==================== 6. RENUNCIAR MIRACULOUS @membro ====================
  if (cmd === 'renunciar' || cmd === 'renunciarmiraculous') {
    const ident = getIdentidadeSegura(sender, pushName, from);
    if (!ident?.kwamiId) {
      await sock.sendMessage(from, { text: decorarNatal('Renunciar Miraculous', '◈ Você não possui um Miraculous registrado neste grupo para renunciar!') }, { quoted: msg });
      return true;
    }
    if (!mentioned) {
      await sock.sendMessage(from, { text: decorarNatal('Renunciar Miraculous', '◈ Marque quem vai receber a sua missão de portador!\n› Exemplo: *!renunciar @membro*') }, { quoted: msg });
      return true;
    }
    const kw = KWAMI_BY_ID.get(ident.kwamiId) || kwData.kwamis[0];
    const novoTag = `@${mentioned.split('@')[0]}`;

    // Transfere a identidade/Miraculous no banco do grupo!
    const dbAll = loadDB('identidades_por_grupo', {});
    if (!dbAll[from]) dbAll[from] = {};
    const novaIdent = { ...ident, id: mentioned, usuarioNome: novoTag };
    delete dbAll[from][sender];
    dbAll[from][mentioned] = novaIdent;
    saveDB('identidades_por_grupo', dbAll);

    const placa = montarPlacaSimih({
      cabecalho: `💎 ${aplicarFonte('Renúncia ao Miraculous', 'boldScript')} · ${estilizarBoldItalic(kw.miraculous)}`,
      subtitulo: `Passagem de Missão · ${kw.nome}`,
      citacao: `Todo guardião sabe a hora de confiar o legado a um novo coração`,
      simbolosLinha: '💎 ✨ 🕊 ✦ ★',
      ornamento: '୨ৎ', iconeAcao: '💎', iconeFala: '💬', iconePos: '✨', iconePens: '💭',
      acao: `${pushName} retira cuidadosamente a joia do Miraculous de *${kw.miraculous}* enquanto *${kw.nome}* se despede em um brilho emocionante`,
      fala: `*${kw.nome}, eu renuncio a você e entrego a minha missão de portador a ${novoTag}.*`,
      posFala: `A joia flutua em uma luz dourada até as mãos de ${novoTag}, que agora desperta como o(a) novo(a) portador(a) oficial de *${kw.nome}* (${kw.miraculous})`,
      pensamento: `Cuide bem de ${kw.nome} e proteja Paris com todo o seu coração...`,
      rodape: `Transferência concluída · Novo(a) portador(a): ${novoTag}`
    });
    await enviarComMidiaKwami(sock, from, msg, kw.id, placa, null, { mentions: [sender, mentioned] });
    return true;
  }

  // ==================== 7. MIRACULOUS LADYBUG & TALISMÃ MÁGICO ====================
  if (cmd === 'miraculousladybug' || cmd === 'restaurarparis') {
    const akDb = loadDB('akuma_eventos_ativos', { configs: {}, ativos: {} });
    let extra = '';
    if (akDb.ativos?.[from]) {
      const nomeV = akDb.ativos[from].vilao?.nome || 'o Ultrakuma';
      delete akDb.ativos[from];
      saveDB('akuma_eventos_ativos', akDb);
      extra = `\n🦋 *Batalha encerrada:* Os danos causados por *${nomeV}* foram completamente revertidos!`;
    }
    const placa = montarPlacaSimih({
      cabecalho: `🐞 ${aplicarFonte('Miraculous Ladybug!', 'boldScript')} · ${estilizarBoldItalic('Restauração')}`,
      subtitulo: `Enxame Mágico da Criação · Paris Restaurada`,
      citacao: `Tudo volta ao seu lugar certo quando a luz vence o caos`,
      simbolosLinha: '🐞 ✨ 🎀 🌟 ★',
      ornamento: '୨ৎ', iconeAcao: '🐞', iconeFala: '✨', iconePos: '🌟', iconePens: '💭',
      acao: `${pushName} lança o objeto do Talismã para o alto em direção aos céus de Paris`,
      fala: `MIRACULOUS LADYBUG!!`,
      posFala: `Milhares de joaninhas cintilantes varrem todo o cenário da Yang House, consertando cada prédio, curando todos os ferimentos e devolvendo a paz a Paris`,
      pensamento: `Missão cumprida — Paris está segura mais uma vez!`,
      rodape: `Restauração completa concluída!`
    });
    await sock.sendMessage(from, { text: placa + extra }, { quoted: msg });
    return true;
  }

  if (cmd === 'talismamagico' || cmd === 'charmemagico') {
    const alvoJid = mentioned || sender;
    const alvoTag = `@${alvoJid.split('@')[0]}`;
    const cores = escolher(['Vermelho & Preto', 'Turquesa & Dourado', 'Roxo & Prata', 'Rosa & Branco', 'Esmeralda & Ouro']);
    const motivo = textoArg.replace(/@\d+/g, '').trim() || 'Proteção contra Ultrakumas de Chrysalis';

    const evoDb = loadDB('kwami_evolucoes_v20', {});
    const evoAlvo = getEvoUser(evoDb, alvoJid);
    evoAlvo.talismasRecebidos.push({ de: pushName, cor: cores, motivo, em: new Date().toLocaleDateString('pt-BR') });
    saveDB('kwami_evolucoes_v20', evoDb);

    const card = await gerarCardEspecialV20({
      cabecalho: 'TALISMÃ MÁGICO · ANTI-ULTRAKUMA',
      titulo: `Talismã de ${alvoJid === sender ? pushName : alvoTag}`,
      subtitulo: `Cores: ${cores} · Forjado por ${pushName}`,
      detalhes: [
        `Protecao: ${motivo}`,
        'Escudo magico contra emocoes negativas e borboletas sombrias',
        `Total de talismas guardados: ${evoAlvo.talismasRecebidos.length}`,
        'Mantenha sempre com voce no RPG!'
      ],
      cor1: '#450a0a', cor2: '#991b1b', accent: '#fda4af'
    });

    const placa = montarPlacaSimih({
      cabecalho: `🎀 ${aplicarFonte('Talismã Mágico', 'boldScript')} · ${estilizarBoldItalic('Proteção')}`,
      subtitulo: `Amuleto Anti-Ultrakuma · ${cores}`,
      simbolosLinha: '🐞 🎀 ✨ 💖 ★',
      ornamento: '୨ৎ', iconeAcao: '✨', iconeFala: '🐞', iconePos: '🎀', iconePens: '💭',
      acao: `${pushName} concentra o poder da Criação nas mãos e materializa um *Talismã Mágico* único nas cores *${cores}*`,
      fala: `Aqui está, ${alvoTag}! Guarde este Talismã Mágico sempre com você — ele vai proteger o seu coração contra qualquer Ultrakuma da Chrysalis!`,
      posFala: `O pequeno amuleto brilha em harmonia com a aura de ${alvoTag} ativando uma barreira invisível`,
      pensamento: `Nenhuma borboleta sombria vai conseguir tocar esse coração`,
      rodape: `Proteção registrada · Veja seus talismãs com !meustalismas`
    });
    await sock.sendMessage(from, card ? { image: card, caption: placa, mentions: [alvoJid] } : { text: placa, mentions: [alvoJid] }, { quoted: msg });
    return true;
  }

  if (cmd === 'meustalismas') {
    const evoDb = loadDB('kwami_evolucoes_v20', {});
    const evo = getEvoUser(evoDb, sender);
    const lista = evo.talismasRecebidos.length
      ? evo.talismasRecebidos.map((t, i) => `${i + 1}. 🎀 *${t.cor}* — _${t.motivo}_ (de ${t.de} em ${t.em})`).join('\n')
      : '◈ Você ainda não recebeu nenhum Talismã Mágico! Peça um com *!talismamagico*!';
    await sock.sendMessage(from, { text: decorarNatal(`Talismãs Mágicos de ${pushName}`, lista) }, { quoted: msg });
    return true;
  }

  // ==================== 8. ADICIONAR EVENTO (ADM CRIA -> BOT FIXA E MARCA TODOS!) ====================
  if (cmd === 'adicionarevento' || cmd === 'addevento') {
    const ehAdmin = await verificarAdmin(sock, from, sender, msg);
    if (!ehAdmin) {
      await sock.sendMessage(from, { text: decorarNatal('Acesso Restrito · ADMs', '◈ Apenas *administradores* podem criar e fixar eventos oficiais do grupo!') }, { quoted: msg });
      return true;
    }
    if (!textoArg) {
      await sock.sendMessage(from, {
        text: decorarNatal('Adicionar Evento Oficial', 'Digite o texto do evento após o comando!\n› Exemplo: *!adicionarevento Baile de Máscaras sexta-feira às 20h na Torre Eiffel!*')
      }, { quoted: msg });
      return true;
    }

    const evDb = loadDB('eventos_oficiais_grupo', {});
    if (!Array.isArray(evDb[from])) evDb[from] = [];
    const novoEv = { id: Date.now(), texto: textoArg, autor: pushName, criadoEm: new Date().toLocaleString('pt-BR') };
    evDb[from].push(novoEv);
    if (evDb[from].length > 20) evDb[from] = evDb[from].slice(-20);
    saveDB('eventos_oficiais_grupo', evDb);

    let mentions = [];
    if (from.endsWith('@g.us')) {
      try {
        const meta = await sock.groupMetadata(from);
        mentions = (meta?.participants || []).map(p => p.id).filter(Boolean);
      } catch {}
    }

    const anuncio = decorarNatal(
      'EVENTO OFICIAL ANUNCIADO!',
      `📣 *Atenção, todos os membros!* _(${mentions.length} marcados)_\n\n` +
      `╭─ ✦ 𓂃 ࣪˖ *Detalhes do Evento* ˖ ࣪ 𓂃 ✦ ─╮\n` +
      `│ ${textoArg}\n` +
      `╰──────────────────────╯\n\n` +
      `◈ *Publicado por:* ${pushName}\n` +
      `◈ *Data:* ${novoEv.criadoEm}\n` +
      `› Veja todos os eventos salvos com *!eventosfixos*!`
    );

    const sentMsg = await sock.sendMessage(from, { text: anuncio, mentions }, { quoted: msg });

    // Tenta fixar a mensagem no grupo automaticamente via Baileys!
    if (from.endsWith('@g.us') && sentMsg?.key) {
      try {
        await sock.sendMessage(from, {
          pin: sentMsg.key,
          type: 1,
          time: 604800 // 7 dias
        });
      } catch (e) {
        console.log('[PIN EVENTO AVISO]', e.message);
      }
    }
    return true;
  }

  if (cmd === 'eventosfixos') {
    const evDb = loadDB('eventos_oficiais_grupo', {});
    const lista = evDb[from] || [];
    const txt = lista.length
      ? lista.map((e, i) => `*${i + 1}.* 📌 ${e.texto}\n   └ _Por ${e.autor} em ${e.criadoEm}_`).join('\n\n')
      : '◈ Nenhum evento oficial cadastrado neste grupo ainda! ADMs podem criar com *!adicionarevento <texto>*.';
    await sock.sendMessage(from, { text: decorarNatal('Eventos Oficiais do Grupo', txt) }, { quoted: msg });
    return true;
  }

  if (cmd === 'removerevento') {
    const ehAdmin = await verificarAdmin(sock, from, sender, msg);
    if (!ehAdmin) {
      await sock.sendMessage(from, { text: decorarNatal('Acesso Restrito', '◈ Apenas ADMs podem remover eventos!') }, { quoted: msg });
      return true;
    }
    const evDb = loadDB('eventos_oficiais_grupo', {});
    const lista = evDb[from] || [];
    const idx = parseInt(args[0], 10) - 1;
    if (isNaN(idx) || idx < 0 || idx >= lista.length) {
      await sock.sendMessage(from, { text: decorarNatal('Remover Evento', 'Informe o número do evento visto em *!eventosfixos*! Ex: *!removerevento 1*') }, { quoted: msg });
      return true;
    }
    const rem = lista.splice(idx, 1)[0];
    saveDB('eventos_oficiais_grupo', evDb);
    await sock.sendMessage(from, { text: decorarNatal('Evento Removido', `✦ Removido: _"${rem.texto.slice(0, 80)}"_`) }, { quoted: msg });
    return true;
  }

  // ==================== 9. NOVOS COMANDOS DE VÍNCULO & COMIDA COM KWAMI ====================
  if (cmd === 'vinculo' || cmd === 'statusvinculo') {
    const ident = getIdentidadeSegura(sender, pushName, from);
    const kw = KWAMI_BY_ID.get(ident?.kwamiId || 'sass') || kwData.kwamis[0];
    const { st } = getKwamiUser(sender, pushName, kw.id);
    const v = Number(st.vinculo ?? 50);
    await enviarComMidiaKwami(sock, from, msg, kw.id, decorarNatal(
      `Vínculo com ${kw.nome} 💚`,
      `✦ *Portador:* ${pushName}\n◈ *Kwami:* ${kw.nome} (${kw.miraculous})\n` +
      `💚 *Vínculo:* ${barraProgresso(v, 100, 10)} (*${v}%*)\n` +
      `🍽️ *Saciedade:* ${st.fome ?? 85}%  │  🔋 *Energia:* ${st.energia ?? 100}%\n` +
      `🍪 *Comida favorita:* ${kw.comida}\n\n` +
      (v >= 100
        ? `★ *VÍNCULO MÁXIMO!* Você já pode invocar o seu *!kwagatama*!`
        : `› Faltam *${100 - v}%* para desbloquear o ritual do *!kwagatama*!\n› Use *!carinhokwami*, *!cozinharkwami*, *!treinarkwami*, *!passearkwami*, *!cantarkwami*, *!presentearkwami* ou converse com carinho!`)
    ));
    return true;
  }

  const acoesVinculo = {
    carinhokwami:   { tit: 'Carinho no Kwami',      delta: 5, fome: 0,  acao: (k, p) => `${p} faz cafuné suave na cabecinha de ${k.nome}, que ronrona feliz flutuando bem pertinho`, fala: (k, p) => `Awn, ${p}... assim você me deixa derretido de alegria! Nosso vínculo está mais forte do que nunca!` },
    treinarkwami:   { tit: 'Treino de Sintonia',    delta: 6, fome: -6, acao: (k, p) => `${p} e ${k.nome} treinam movimentos de agilidade e foco sincronizado pelos telhados de Paris`, fala: (k, p) => `Isso aí, ${p}! Nossa sintonia para ativar ${k.poder} está cada vez mais afiada!` },
    passearkwami:   { tit: 'Passeio por Paris',     delta: 5, fome: -4, acao: (k, p) => `${p} leva ${k.nome} escondidinho no bolso para ver as luzes do Rio Sena e da Torre Eiffel`, fala: (k, p) => `Eu amo passear com você por Paris, ${p}! Olha que vista linda daqui!` },
    presentearkwami:{ tit: 'Presente Especial',     delta: 7, fome: 10, acao: (k, p) => `${p} surpreende ${k.nome} com uma caixinha decorada cheia de ${k.comida} fresquinho`, fala: (k, p) => `MENTIRA QUE VOCÊ TROUXE ${k.comida.toUpperCase()} PRA MIM?! Você é o melhor portador do mundo, ${p}!` },
    elogiarkwami:   { tit: 'Elogio Sincero',        delta: 4, fome: 0,  acao: (k, p) => `${p} olha nos olhos de ${k.nome} e agradece por sempre estar ao seu lado nas missões`, fala: (k, p) => `Que lindo ouvir isso, ${p}... eu tenho muito orgulho de dividir o Miraculous de ${k.miraculous} com você!` },
    cozinharkwami:  { tit: 'Cozinhando Juntos',     delta: 6, fome: 30, acao: (k, p) => `${p} prepara uma receita caseira especial de ${k.comida} com a ajuda atrapalhada e fofa de ${k.nome}`, fala: (k, p) => `Nham nham!! Ficou ainda mais gostoso porque fizemos juntos, ${p}!` },
    dormirkwami:    { tit: 'Soneca Tranquila',      delta: 4, fome: 0,  acao: (k, p) => `${p} arruma um cantinho quentinho no travesseiro para ${k.nome} descansar depois das batalhas`, fala: (k, p) => `Boa noite, ${p}... obrigado por cuidar tão bem de mim. Zzz...` },
    desabafarkwami: { tit: 'Desabafo de Confiança', delta: 6, fome: 0,  acao: (k, p) => `${p} abre o coração conversando sobre tudo o que sente enquanto ${k.nome} escuta em silêncio acolhedor`, fala: (k, p) => `Pode desabafar sempre que precisar, ${p}. Você nunca está sozinho(a) enquanto eu estiver aqui com você.` },
    cantarkwami:    { tit: 'Música com o Kwami',    delta: 5, fome: 0,  acao: (k, p) => `${p} cantarola uma melodia calma enquanto ${k.nome} dança no ritmo pelo quarto`, fala: (k, p) => `Que melodia gostosa, ${p}! Até minha energia recarregou ouvindo você cantar!` },
    brincarkwami:   { tit: 'Brincadeira com Kwami', delta: 5, fome: -5, acao: (k, p) => `${p} brinca de esconde-esconde e pega-pega mágico com ${k.nome} atravessando objetos`, fala: (k, p) => `Haha! Você quase me pegou, ${p}! Fazia tempo que eu não me divertia tanto assim!` }
  };

  if (acoesVinculo[cmd]) {
    const ident = getIdentidadeSegura(sender, pushName, from);
    const kw = KWAMI_BY_ID.get(ident?.kwamiId || 'sass') || kwData.kwamis[0];
    const { kdb, st } = getKwamiUser(sender, pushName, kw.id);
    const info = acoesVinculo[cmd];

    const antes = Number(st.vinculo ?? 50);
    st.vinculo = Math.min(100, antes + info.delta);
    st.fome = Math.max(0, Math.min(100, (st.fome ?? 85) + info.fome));
    if (cmd === 'dormirkwami' || cmd === 'cozinharkwami') st.energia = 100;
    saveDB('kwamis_users', kdb);

    const aviso100 = (antes < 100 && st.vinculo >= 100) ? '\n\n★ *PARABÉNS! VOCÊ ATINGIU 100% DE VÍNCULO! USE !kwagatama AGORA!*' : '';
    const placa = montarPlacaSimih({
      cabecalho: `💚 ${aplicarFonte(kw.nome, 'boldScript')} · ${estilizarBoldItalic(info.tit)}`,
      subtitulo: `Vínculo: ${st.vinculo}% (+${info.delta}%) · Saciedade: ${st.fome}%`,
      simbolosLinha: '💚 ✨ ✦ ✧ ★',
      ornamento: '୨ৎ', iconeAcao: '✨', iconeFala: '💬', iconePos: '💚', iconePens: '💭',
      acao: info.acao(kw, pushName),
      fala: info.fala(kw, pushName),
      posFala: `${kw.nome} brilha com uma aura calorosa mostrando o quanto o laço de vocês cresceu`,
      pensamento: `Cada momento com ${pushName} torna nossa conexão inesquecível`,
      rodape: `Vínculo atual: ${st.vinculo}%/100%${st.vinculo >= 100 ? ' · ★ Kwagatama liberado (!kwagatama)!' : ''}`
    });
    await enviarComMidiaKwami(sock, from, msg, kw.id, placa + aviso100);
    return true;
  }

  return false;
}

module.exports = { handleMiraculousV20, ALL_MIRA_V20_COMMANDS, gerarAkumaOCComIA };
