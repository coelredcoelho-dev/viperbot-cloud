const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, montarPlacaSimih, barraProgresso, aplicarFonte, estilizarBoldItalic, escolher } = require('../utils/natal');
const { ehAdminGrupo, normJid } = require('../utils/adminHelper');
const { chamarLLMReal } = require('../utils/kwamiAI');
const { enviarComMidiaKwami } = require('../utils/kwamiMedia');
const { gerarCardAkumatizado } = require('../utils/graphics');
const kwData = require('../data/kwamis_db.json');
const akumasS6 = require('../data/akuma_eventos.json');

const KWAMI_BY_ID = new Map(kwData.kwamis.map(k => [k.id.toLowerCase(), k]));

const MAGICARRONS = {
  aqua:    { nome: 'Magicarron Aqua',     elem: 'Água · Forma Aquática',  emoji: '🌊', poder: 'Respirar debaixo d’água, nadadeiras velozes, visão submersa cristalina e resistência às correntes do Sena.' },
  gelo:    { nome: 'Magicarron Glacial',  elem: 'Gelo · Forma Polar',     emoji: '❄️', poder: 'Patins de gelo retráteis, resistência ao frio extremo e rajadas estabilizadoras de gelo.' },
  astro:   { nome: 'Magicarron Cósmico',  elem: 'Espaço · Forma Astro',   emoji: '🌌', poder: 'Asas energéticas de voo em alta altitude, capacete espacial e sobrevivência no vácuo.' },
  chama:   { nome: 'Magicarron Solar',    elem: 'Fogo · Forma Ígnea',     emoji: '🔥', poder: 'Armadura térmica contra calor extremo e clarões que derretem barreiras congeladas ou sombrias.' },
  sombra:  { nome: 'Magicarron Noturno',  elem: 'Sombra · Forma Furtiva', emoji: '🌑', poder: 'Camuflagem nas sombras, passos silenciosos e ocultação da assinatura mágica.' },
  luz:     { nome: 'Magicarron Aurora',   elem: 'Luz · Forma Radiante',   emoji: '✨', poder: 'Pulso luminoso que dissipa ilusões sombrias e escudo prismático de proteção rápida.' },
  cristal: { nome: 'Magicarron Cristal',  elem: 'Cristal · Armadura',     emoji: '💎', poder: 'Camada cristalina refletora capaz de rebater projéteis e golpes energéticos.' },
  trovao:  { nome: 'Magicarron Trovão',   elem: 'Raio · Alta Velocidade', emoji: '⚡', poder: 'Reflexos elétricos ultrarrápidos e deslocamento veloz entre telhados em tempestades.' }
};

const ALL_YANGV20_COMMANDS = [
  'evoluir', 'magicarron', 'magicarrons', 'entregarmagicarron',
  'kwagatama', 'ancestrais', 'antigosportadores',
  'amokizar', 'desamokizar',
  'renunciar', 'renunciarmiraculous',
  'miraculousladybug', 'talisma', 'talismamagico',
  'addevento', 'criarevento', 'marcarcena',
  'resumir', 'resumirrpg',
  'akuma', 'akumaoc', 'gerarakuma'
];

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

function getPortadorV20(v20Db, jid) {
  const k = normJid(jid);
  if (!v20Db.portadores) v20Db.portadores = {};
  if (!v20Db.portadores[k]) {
    v20Db.portadores[k] = {
      magicarrons: [],
      kwagatama: false,
      linhagem: [],
      talismas: [],
      sentimonstroAtivo: null
    };
  }
  return { k, pv: v20Db.portadores[k] };
}

function getKwamiEstado(from, sender) {
  const { getIdentidade } = require('./identidadeMiraculous');
  const ident = getIdentidade(sender, null, from);
  const kdb = loadDB('kwamis_users', {});
  const kKey = `${from}_${sender}`;
  const st = kdb[kKey] || kdb[sender] || null;
  const kwId = ident?.kwamiId || st?.kwamiId || null;
  const kw = kwId ? KWAMI_BY_ID.get(kwId) : null;
  return { ident, kdb, kKey, st, kw };
}

async function gerarAkumaOCIA(temaRaw = '') {
  const temas = ['chuva', 'espelho', 'relógio', 'música', 'sombras', 'cristal', 'neblina', 'cartas', 'memórias', 'trovão', 'máscaras', 'constelação'];
  const tema = temaRaw.trim() || escolher(temas);

  const sys = `Você cria vilões Akumatizados 100% ORIGINAIS (OC) da Era Chrysalis (6ª/7ª temporada de Miraculous Ladybug).
Retorne APENAS um JSON válido (sem markdown/crases) com:
{"nome":"Nome do Vilão","civil":"Nome Jovem OC (idade)","objeto":"Objeto akumatizado","emocao":"Emoção negativa","poder":"2 poderes ligados ao tema","fraqueza":"Como derrotar","local":"Local em Paris","historia":"2 frases épicas","falaChrysalis":"Fala de Chrysalis concedendo o Ultrakuma"}`;

  const raw = await chamarLLMReal(sys, [], `Crie um vilão Ultrakuma OC da Era Chrysalis baseado no tema: "${tema}".`);
  if (raw) {
    try {
      const m = raw.match(/\{[\s\S]*\}/);
      if (m) {
        const p = JSON.parse(m[0]);
        if (p.nome && p.poder) {
          return {
            nome: String(p.nome),
            civil: String(p.civil || 'Jovem OC de Paris (15)'),
            objeto: String(p.objeto || `Amuleto de ${tema}`),
            emocao: String(p.emocao || `Frustração envolvendo ${tema}`),
            poder: String(p.poder),
            fraqueza: String(p.fraqueza || 'Quebrar o objeto akumatizado durante uma distração.'),
            local: String(p.local || 'Grande Salão de Paris'),
            episodio: `Era Chrysalis · OC (${tema})`,
            ameaca: 'Ultrakuma OC · Era Chrysalis',
            poderNivel: 90 + Math.floor(Math.random() * 10),
            historia: String(p.historia || `Criado por Chrysalis a partir do tema ${tema}, espalhando caos elegante por Paris.`),
            falaChrysalis: String(p.falaChrysalis || `${p.nome}, eu sou Chrysalis. O poder de ${tema} agora pertence a você — traga-me os Miraculous!`)
          };
        }
      }
    } catch {}
  }

  const cap = tema.charAt(0).toUpperCase() + tema.slice(1);
  const nome = `${escolher(['Noctis', 'Eclipse', 'Soberano(a)', 'Espectro', 'Oráculo', 'Tempestade'])} de ${cap}`;
  const civil = escolher(['Camille Moreau (15)', 'Théo Laurent (16)', 'Inès Chevalier (14)', 'Maël Fontaine (15)', 'Clara Delacroix (15)']);
  const objeto = escolher([`pingente de ${tema}`, `pulseira ligada a ${tema}`, `máscara de ${tema}`, `caderno sobre ${tema}`, `broche cristalino de ${tema}`]);

  return {
    nome,
    civil,
    objeto,
    emocao: `Sentir-se ignorado(a) em um momento decisivo envolvendo ${tema}`,
    poder: `Controla ondas e construções mágicas de ${tema} pelo cenário inteiro, cria barreiras defensivas temáticas e distorce o ambiente ao redor dos heróis.`,
    fraqueza: `Perde estabilidade quando afastado da fonte de ${tema} ou quando seu ${objeto} fica exposto.`,
    local: escolher(['Torre Eiffel', 'Grande Salão de Cristal', 'Ponte das Artes', 'Barco Liberty', 'Museu do Louvre']),
    episodio: `Era Chrysalis · OC (${cap})`,
    ameaca: 'Ultrakuma OC · Era Chrysalis',
    poderNivel: 88 + Math.floor(Math.random() * 11),
    historia: `Um Ultrakuma enviado silenciosamente por Chrysalis transformou a frustração de ${civil} em ${nome}, trazendo uma ameaça inédita baseada em ${tema} para o RPG.`,
    falaChrysalis: `${nome}, eu sou Chrysalis. Eles subestimaram o poder de ${tema}... mostre a Paris inteira a sua força e traga-me os Miraculous!`
  };
}

async function handleYangHouseV20(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  let cmdReal = cmd;
  let textoArg = args.join(' ').trim();

  // Suporte direto a "!akumaoc-chuva" ou "!akumaoc-espelho"
  if (cmd.startsWith('akumaoc-') && cmd.length > 8) {
    const temaHifen = cmd.slice(8).replace(/-/g, ' ').trim();
    cmdReal = 'akumaoc';
    textoArg = temaHifen + (textoArg ? ' ' + textoArg : '');
  }

  if (!ALL_YANGV20_COMMANDS.includes(cmdReal)) return false;

  const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
    || msg.message?.extendedTextMessage?.contextInfo?.participant
    || null;

  // ==================== 1. EVOLUIR PODERES COM MAGICARRONS ====================
  if (['evoluir', 'magicarron', 'magicarrons', 'entregarmagicarron'].includes(cmdReal)) {
    const { ident, kdb, kKey, st, kw } = getKwamiEstado(from, sender);
    if (!kw) {
      await sock.sendMessage(from, {
        text: decorarNatal('Magicarrons · Sem Kwami', '◈ Escolha seu Miraculous primeiro com *!escolhermiraculous cobra* (ou outro animal) para entregar Magicarrons ao seu Kwami!')
      }, { quoted: msg });
      return true;
    }

    const tipo = norm(args[0] || '');
    const mac = MAGICARRONS[tipo];
    if (!mac) {
      const lista = Object.entries(MAGICARRONS).map(([k, v]) => `✦ *!evoluir ${k}* — ${v.emoji} ${v.elem}`).join('\n');
      await sock.sendMessage(from, {
        text: decorarNatal('Magicarrons de Evolução', `Entregue um Magicarron para *${kw.nome}* evoluir seus poderes!\n\n${lista}\n\n› Ex: *!evoluir aqua* ou *!evoluir astro*`)
      }, { quoted: msg });
      return true;
    }

    const v20 = loadDB('yanghouse_v20', { portadores: {} });
    const { pv } = getPortadorV20(v20, sender);
    if (!pv.magicarrons.includes(tipo)) pv.magicarrons.push(tipo);
    saveDB('yanghouse_v20', v20);

    // Sobe vínculo e energia do Kwami!
    if (!kdb[kKey]) kdb[kKey] = { portador: ident?.personagem || pushName, kwamiId: kw.id, energia: 100, vinculo: 60, fome: 90 };
    kdb[kKey].energia = 100;
    kdb[kKey].fome = 100;
    kdb[kKey].vinculo = Math.min(100, Number(kdb[kKey].vinculo ?? 60) + 12);
    kdb[kKey].pocaoAtiva = mac.elem;
    kdb[sender] = { ...(kdb[sender] || {}), ...kdb[kKey] };
    saveDB('kwamis_users', kdb);

    const aviso100 = kdb[kKey].vinculo >= 100 && !pv.kwagatama
      ? `\n\n💎 *VÍNCULO ATINGIU 100%!* Você já pode invocar o ritual do *!kwagatama* com *${kw.nome}*!`
      : '';

    const placa = montarPlacaSimih({
      cabecalho: `${mac.emoji} ${aplicarFonte(mac.nome, 'boldScript')} · ${estilizarBoldItalic(kw.nome)}`,
      subtitulo: `Evolução Elemental · ${mac.elem}`,
      citacao: `Os poderes de ${kw.miraculous} alcançaram um novo patamar!`,
      simbolosLinha: `${mac.emoji} ✦ 💎 ∞ ✧`,
      ornamento: '୨ৎ', iconeAcao: mac.emoji, iconeFala: '💬', iconePos: '⚡', iconePens: '💭',
      acao: `${ident?.personagem || pushName} entrega um ${mac.nome} cintilante para ${kw.nome}, que o saboreia num giro rápido no ar`,
      fala: `Nham! Sinto a energia de ${mac.elem} percorrendo a joia de ${kw.miraculous}! Agora temos esse poder evoluído sempre que precisarmos!`,
      posFala: `Um brilho intenso envolve o Miraculous gravando a nova forma (${mac.elem}) no perfil`,
      pensamento: `Com ${mac.nome} e nosso vínculo em ${kdb[kKey].vinculo}%, estamos prontos para qualquer cenário`,
      rodape: `Vínculo: ${kdb[kKey].vinculo}% (+12%) · Salvo no !perfil`
    }) + aviso100;

    await enviarComMidiaKwami(sock, from, msg, kw.id, placa);
    return true;
  }

  // ==================== 2. KWAGATAMA (100% VÍNCULO) & !ANCESTRAIS ====================
  if (cmdReal === 'kwagatama') {
    const { ident, kdb, kKey, st, kw } = getKwamiEstado(from, sender);
    if (!kw) {
      await sock.sendMessage(from, { text: decorarNatal('Kwagatama', '◈ Você precisa estar vinculado(a) a um Miraculous (*!escolhermiraculous*) para receber um Kwagatama!') }, { quoted: msg });
      return true;
    }
    const vinculoAtual = Number(kdb[kKey]?.vinculo ?? st?.vinculo ?? 60);
    if (vinculoAtual < 100) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Kwagatama Bloqueado 🔒',
          `◈ O *Kwagatama* é um presente sagrado que *${kw.nome}* só invoca quando o vínculo entre vocês chega a *100%*!\n\n` +
          `✦ *Vínculo Atual:* ${barraProgresso(vinculoAtual, 100, 10)}\n\n` +
          `› *Como subir até 100%:*\n` +
          `• Converse com gentileza chamando *${kw.nome}* (a IA avalia seu tom!)\n` +
          `• Dê comida favorita com *!alimentarkwami*\n` +
          `• Entregue Magicarrons com *!evoluir aqua*\n` +
          `• Use *!acariciarkwami*, *!elogiarkwami*, *!treinarkwami*, *!presentearkwami*`
        )
      }, { quoted: msg });
      return true;
    }

    const v20 = loadDB('yanghouse_v20', { portadores: {} });
    const { pv } = getPortadorV20(v20, sender);
    pv.kwagatama = true;
    saveDB('yanghouse_v20', v20);

    const nomePort = ident?.personagem || pushName;
    const placaKwag = montarPlacaSimih({
      cabecalho: `💎 ${aplicarFonte('Ritual do Kwagatama', 'boldScript')} · ${estilizarBoldItalic(kw.nome)}`,
      subtitulo: `Vínculo 100% · Presente Sagrado de ${kw.miraculous}`,
      citacao: 'Um laço verdadeiro atravessa séculos e une todos os portadores.',
      simbolosLinha: '💎 ✦ 🌌 ∞ ✧',
      ornamento: '୨ৎ', iconeAcao: '✨', iconeFala: '💎', iconePos: '🌌', iconePens: '💭',
      acao: `${kw.nome} fecha os olhinhos e executa um movimento ritualístico rápido em espiral diante de ${nomePort}, reunindo fios luminosos de séculos de história até invocar uma joia mística cintilante flutuando em suas pequenas mãos`,
      fala: `${nomePort}, você alcançou 100% de sintonia comigo! Eu invoco para você este Kwagatama sagrado — com ele, você agora pode se comunicar diretamente com os antigos portadores do Miraculous de ${kw.miraculous} sempre que precisar de sabedoria!`,
      posFala: `${kw.nome} deposita o Kwagatama reluzente na palma da mão de ${nomePort} com orgulho`,
      pensamento: `Poucos humanos alcançam esse laço... ${nomePort} marcou nossa história para sempre`,
      rodape: `Desbloqueado! Use !ancestrais <sua pergunta> para falar com os antigos portadores!`
    });
    await enviarComMidiaKwami(sock, from, msg, kw.id, placaKwag);
    return true;
  }

  if (cmdReal === 'ancestrais' || cmdReal === 'antigosportadores') {
    const v20 = loadDB('yanghouse_v20', { portadores: {} });
    const { pv } = getPortadorV20(v20, sender);
    const { kw } = getKwamiEstado(from, sender);
    if (!pv.kwagatama) {
      await sock.sendMessage(from, { text: decorarNatal('Kwagatama Necessário 🔒', '◈ Atinga *100% de vínculo* com seu Kwami e invoque *!kwagatama* para se comunicar com os antigos portadores!') }, { quoted: msg });
      return true;
    }
    const perg = textoArg || 'Qual conselho vocês deixam para a minha próxima missão em Paris?';
    const kwNome = kw?.nome || 'seu Kwami';
    const miraNome = kw?.miraculous || 'Miraculous';
    const ia = await chamarLLMReal(
      `Você é o espírito ancestral de um antigo portador do Miraculous de ${miraNome} (Kwami ${kwNome}) falando através do Kwagatama em um RPG de Miraculous. Responda em português do Brasil em 3 frases poéticas, sábias e diretas à pergunta do portador atual.`,
      [],
      `Pergunta do portador atual: "${perg}"`
    );
    const falaAnc = ia || `Um eco luminoso de um guardião de séculos passados surge ao redor do Kwagatama: “A força de ${miraNome} jamais esteve apenas na joia, mas na coragem de quem a carrega. Diante dessa escolha, ouça quem você protege e aja sem perder sua essência.”`;
    const linhagem = pv.linhagem?.length ? `\n\n◈ *Ecos gravados na joia:* ${pv.linhagem.join(' → ')}` : '';
    await sock.sendMessage(from, {
      text: decorarNatal(`Conselho dos Antigos Portadores · ${miraNome}`, `💎 _O Kwagatama brilha em luz azul-safira e o tempo parece pausar..._\n\n« _${falaAnc}_ »${linhagem}`)
    }, { quoted: msg });
    return true;
  }

  // ==================== 3. RENUNCIAR MIRACULOUS @MEMBRO ====================
  if (cmdReal === 'renunciar' || cmdReal === 'renunciarmiraculous') {
    if (!mentioned) {
      await sock.sendMessage(from, {
        text: decorarNatal('Renunciar Miraculous', '◈ Marque o membro que receberá sua missão!\n› Exemplo: *!renunciar @membro*')
      }, { quoted: msg });
      return true;
    }
    const { ident, kdb, kKey, kw } = getKwamiEstado(from, sender);
    if (!kw || !ident) {
      await sock.sendMessage(from, {
        text: decorarNatal('Renunciar Miraculous', '◈ Você não está portando nenhum Miraculous registrado neste grupo!')
      }, { quoted: msg });
      return true;
    }

    const dbIdent = loadDB('identidades_por_grupo', {});
    if (!dbIdent[from]) dbIdent[from] = {};

    const novoTag = '@' + mentioned.split('@')[0];
    // Transfere identidade para @membro
    dbIdent[from][mentioned] = {
      ...ident,
      id: mentioned,
      usuarioNome: novoTag,
      registradoPor: pushName
    };
    delete dbIdent[from][sender];
    saveDB('identidades_por_grupo', dbIdent);

    // Transfere Kwami no kwamis_users
    const novoKKey = `${from}_${mentioned}`;
    kdb[novoKKey] = {
      portador: ident.personagem,
      personagem: ident.personagem,
      kwamiId: kw.id,
      energia: 100,
      vinculo: 20,
      fome: 90,
      transformado: false,
      pocaoAtiva: 'Nenhuma'
    };
    kdb[mentioned] = { ...kdb[novoKKey] };
    delete kdb[kKey];
    saveDB('kwamis_users', kdb);

    // Registra o antigo portador na linhagem do Kwagatama do novo portador!
    const v20 = loadDB('yanghouse_v20', { portadores: {} });
    const { pv: pvAntigo } = getPortadorV20(v20, sender);
    const { pv: pvNovo } = getPortadorV20(v20, mentioned);
    const nomeAntigo = ident.personagem || pushName;
    if (!pvNovo.linhagem.includes(nomeAntigo)) pvNovo.linhagem.push(nomeAntigo);
    pvAntigo.kwagatama = false;
    saveDB('yanghouse_v20', v20);

    const msgRenuncia = decorarNatal(
      `Renúncia do Miraculous · ${kw.miraculous}`,
      `💎 *“${kw.nome}, eu renuncio a você e entrego a minha missão de portador a ${novoTag}!”*\n\n` +
      `✦ _Um clarão suave envolve a joia do Miraculous de *${kw.miraculous}*. ${kw.nome} se despede emocionado(a) de @${sender.split('@')[0]} e desperta diante de seu novo portador, ${novoTag}!_\n\n` +
      `◈ *Novo Portador:* ${novoTag} (*${ident.heroi}*)\n` +
      `◈ *Linhagem do Kwagatama:* ${nomeAntigo} registrado(a) na memória da joia!`
    );
    await enviarComMidiaKwami(sock, from, msg, kw.id, msgRenuncia, null, { mentions: [sender, mentioned] });
    return true;
  }

  // ==================== 4. AMOKIZAR / DESAMOKIZAR (SENTIMONSTRO) ====================
  if (cmdReal === 'amokizar') {
    if (!textoArg) {
      await sock.sendMessage(from, {
        text: decorarNatal('Amokização · Pavão', 'Informe o objeto e o tema do Sentimonstro!\n› Ex: *!amokizar anel de prata | guardião das sombras*')
      }, { quoted: msg });
      return true;
    }
    const [p1, p2] = textoArg.split('|').map(x => x.trim());
    const objeto = p2 ? p1 : 'Objeto escolhido pelo portador';
    const tema = p2 || p1;

    const rawSenti = await chamarLLMReal(
      'Crie um Sentimonstro original de Miraculous nascido de um Amok. Retorne APENAS JSON: {"nome":"...","aparencia":"1 frase","poder":"1-2 frases"}',
      [],
      `Objeto do Amok: "${objeto}". Emoção/Tema: "${tema}".`
    );
    let nomeS = `Sentimonstro ${tema}`, apS = `Criatura majestosa envolta em plumas azul-safira inspirada em ${tema}.`, podS = `Manifesta habilidades ligadas a ${tema} e obedece exclusivamente a quem segurar ${objeto}.`;
    if (rawSenti) {
      try {
        const m = rawSenti.match(/\{[\s\S]*\}/);
        if (m) {
          const j = JSON.parse(m[0]);
          if (j.nome) nomeS = j.nome;
          if (j.aparencia) apS = j.aparencia;
          if (j.poder) podS = j.poder;
        }
      } catch {}
    }

    const v20 = loadDB('yanghouse_v20', { portadores: {} });
    const { pv } = getPortadorV20(v20, sender);
    pv.sentimonstroAtivo = { nome: nomeS, objeto, poder: podS, ts: Date.now() };
    saveDB('yanghouse_v20', v20);

    const placaAmok = montarPlacaSimih({
      cabecalho: `🦚 ${aplicarFonte('Amokização', 'boldScript')} · ${estilizarBoldItalic(nomeS)}`,
      subtitulo: `Miraculous do Pavão · Emoção`,
      citacao: 'Toda emoção profunda pode ganhar forma e vida.',
      simbolosLinha: '🦚 🪶 💠 🌌 ✧',
      ornamento: '୨ৎ', iconeAcao: '🦚', iconeFala: '🪶', iconePos: '⚡', iconePens: '💭',
      acao: `Uma pena azul-escura carregada de energia emocional flutua pelo ar e pousa suavemente em ${objeto}`,
      fala: `Desperte, ${nomeS}! Eu lhe concedo vida através de ${objeto} — cumpra a sua missão!`,
      posFala: `${apS} — Poder: ${podS}`,
      pensamento: `Enquanto eu controlar ${objeto}, ${nomeS} seguirá cada comando`,
      rodape: `Salvo no !perfil · Libere o Amok com !desamokizar`
    });
    await sock.sendMessage(from, { text: placaAmok }, { quoted: msg });
    return true;
  }

  if (cmdReal === 'desamokizar') {
    const v20 = loadDB('yanghouse_v20', { portadores: {} });
    const { pv } = getPortadorV20(v20, sender);
    if (!pv.sentimonstroAtivo) {
      await sock.sendMessage(from, { text: decorarNatal('Desamokizar', '🦚 Você não tem nenhum Sentimonstro ativo no momento.') }, { quoted: msg });
      return true;
    }
    const nome = pv.sentimonstroAtivo.nome;
    pv.sentimonstroAtivo = null;
    saveDB('yanghouse_v20', v20);
    await sock.sendMessage(from, {
      text: decorarNatal('Amok Liberado 🦚', `✦ Em um estalar de dedos, *${nome}* se desfaz em partículas azul-safira e a pena retorna purificada!`)
    }, { quoted: msg });
    return true;
  }

  // ==================== 5. MIRACULOUS LADYBUG & TALISMÃ MÁGICO ====================
  if (cmdReal === 'miraculousladybug') {
    const placaML = montarPlacaSimih({
      cabecalho: `🐞 ${aplicarFonte('Miraculous Ladybug!', 'boldScript')} ✦`,
      subtitulo: 'Restauração Mágica Completa · Paris',
      citacao: 'Tudo o que foi ferido ou destruído retorna à harmonia.',
      simbolosLinha: '🐞 ✦ 🎀 💠 ✨',
      ornamento: '୨ৎ', iconeAcao: '🐞', iconeFala: '✨', iconePos: '🌌', iconePens: '💭',
      acao: `${pushName} lança o objeto do Talismã para o alto e ele explode em milhares de joaninhas cintilantes que varrem toda a cena`,
      fala: `MIRACULOUS LADYBUG!! Tudo foi restaurado ao normal — ZEROU!`,
      posFala: `Os danos da batalha desaparecem, ilusões se dissipam e a paz volta instantaneamente sobre Paris`,
      pensamento: `Mais uma missão cumprida em equipe`,
      rodape: `Cena restaurada · Use !talisma @membro para entregar um Talismã Mágico!`
    });
    await sock.sendMessage(from, { text: placaML }, { quoted: msg });
    return true;
  }

  if (cmdReal === 'talisma' || cmdReal === 'talismamagico') {
    const alvoJid = mentioned || sender;
    const v20 = loadDB('yanghouse_v20', { portadores: {} });
    const { pv } = getPortadorV20(v20, alvoJid);
    const cor = escolher(['Azul-Safira e Prata', 'Violeta e Cristal', 'Rubi e Obsidiana', 'Turquesa e Pérola', 'Índigo e Dourado']);
    pv.talismas.push({ de: pushName, cor, ts: Date.now() });
    saveDB('yanghouse_v20', v20);

    await sock.sendMessage(from, {
      text: decorarNatal(
        'Talismã Mágico Entregue! 🐞🛡️',
        `✦ Um brilho suave molda um *Talismã Mágico* único nas cores *${cor}*, entregue diretamente nas mãos de @${alvoJid.split('@')[0]}!\n\n` +
        `◈ *Proteção:* Escudo espiritual contra emoções negativas e akumatizações.\n` +
        `◈ _Salvo permanentemente no *!perfil* de @${alvoJid.split('@')[0]}!_`
      ),
      mentions: [alvoJid]
    }, { quoted: msg });
    return true;
  }

  // ==================== 6. ADICIONAR EVENTO (ADM: ANUNCIA + MARCA TODOS + FIXA + MARCA CENA!) ====================
  if (cmdReal === 'addevento' || cmdReal === 'criarevento') {
    if (!from.endsWith('@g.us')) {
      await sock.sendMessage(from, { text: decorarNatal('Adicionar Evento', '◈ Use este comando dentro do grupo do RPG!') }, { quoted: msg });
      return true;
    }
    const ehAdm = await ehAdminGrupo(sock, from, sender, msg);
    if (!ehAdm) {
      await sock.sendMessage(from, { text: decorarNatal('Acesso Restrito · ADMs', '🔒 Apenas administradores podem criar e fixar eventos oficiais!') }, { quoted: msg });
      return true;
    }
    const quotedTxt = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage?.conversation
      || msg.message?.extendedTextMessage?.contextInfo?.quotedMessage?.extendedTextMessage?.text
      || '';
    const conteudo = textoArg || quotedTxt;
    if (!conteudo) {
      await sock.sendMessage(from, { text: decorarNatal('Adicionar Evento', 'Escreva o texto do evento ou responda uma mensagem com *!addevento*!\n› Ex: *!addevento Baile de Máscaras às 20:00 no Grande Salão!*') }, { quoted: msg });
      return true;
    }

    let todos = [];
    try {
      const meta = await sock.groupMetadata(from);
      todos = (meta?.participants || []).map(p => p.id);
    } catch {}

    const anuncio = decorarNatal(
      'Evento Oficial · Yang House',
      `📢 *Atenção, todos os membros!*\n\n${conteudo}\n\n◈ _Ponto de partida da cena salvo para o *!resumir*!_`
    );
    const sent = await sock.sendMessage(from, { text: anuncio, mentions: todos });

    // Tenta fixar automaticamente (Baileys Pin)
    let fixou = false;
    try {
      await sock.sendMessage(from, { pin: { type: 1, time: 604800, key: sent.key } });
      fixou = true;
    } catch {}

    // Marca a cena atual e reinicia o log de plaquinhas para o !resumir partir EXATAMENTE deste evento!
    const cenasMeta = loadDB('rpg_eventos_meta', {});
    cenasMeta[from] = { titulo: conteudo.split('\n')[0].slice(0, 90), iniciadoEm: Date.now(), por: pushName };
    saveDB('rpg_eventos_meta', cenasMeta);

    const logPlacas = loadDB('rpg_plaquinhas_log', {});
    logPlacas[from] = [];
    saveDB('rpg_plaquinhas_log', logPlacas);

    if (!fixou) {
      await sock.sendMessage(from, {
        text: '📌 _Todos foram marcados e a cena foi iniciada para o *!resumir*! (Caso o bot não seja ADM do grupo, basta fixar a mensagem acima manualmente.)_'
      });
    }
    return true;
  }

  if (cmdReal === 'marcarcena') {
    const cenasMeta = loadDB('rpg_eventos_meta', {});
    cenasMeta[from] = { titulo: textoArg || 'Nova Cena do RPG', iniciadoEm: Date.now(), por: pushName };
    saveDB('rpg_eventos_meta', cenasMeta);
    const logPlacas = loadDB('rpg_plaquinhas_log', {});
    logPlacas[from] = [];
    saveDB('rpg_plaquinhas_log', logPlacas);
    await sock.sendMessage(from, {
      text: decorarNatal('Nova Cena Marcada!', `✦ *Cenário:* ${cenasMeta[from].titulo}\n◈ Todas as plaquinhas enviadas a partir de agora serão resumidas pela IA em *!resumir*!`)
    }, { quoted: msg });
    return true;
  }

  // ==================== 7. !RESUMIR COM IA (RESUMO PROFUNDO + ONDE CADA UM ESTÁ AGORA!) ====================
  if (cmdReal === 'resumir' || cmdReal === 'resumirrpg') {
    const db = loadDB('rpg_plaquinhas_log', {});
    const lista = db[from] || [];
    const cenasMeta = loadDB('rpg_eventos_meta', {});
    const tituloEvento = cenasMeta[from]?.titulo || 'Cena Atual do RPG';

    if (!lista.length) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Resumo do RPG · Sem Plaquinhas',
          `◈ Evento atual: *${tituloEvento}*\n◈ Ainda não há plaquinhas registradas desde a última marcação!\n› Assim que o pessoal mandar plaquinhas (Ação / Fala / Pensamento), eu resumo tudo e digo exatamente onde cada personagem está.`
        )
      }, { quoted: msg });
      return true;
    }

    await sock.sendMessage(from, { text: '⏳ _Lendo todas as plaquinhas da cena com IA para montar o resumo atualizado..._' }, { quoted: msg });

    const recorte = lista.slice(-45);
    const placasTxt = recorte.map((p, i) => `[#${i + 1} · ${p.hora}] ${p.personagem} (${p.autor}) | Ação: ${p.acao} | Fala: ${p.fala}`).join('\n');

    const iaResumo = await chamarLLMReal(
      'Você é o narrador oficial da Yang House (RPG Miraculous). Escreva em português do Brasil claro e bem estruturado para WhatsApp com *negrito* e _itálico_.',
      [],
      `Evento/Cenário: ${tituloEvento}\n\nAnalise todas as ${recorte.length} plaquinhas abaixo e produza um resumo bem completo para quem chegou agora não precisar ler tudo:\n` +
      `1) *RESUMO DO QUE ACONTECEU* (cronológico e bem explicado)\n` +
      `2) *ONDE CADA PERSONAGEM ESTÁ AGORA* (liste cada personagem, local exato, com quem está e o que está fazendo no momento)\n` +
      `3) *TENSÕES & PRÓXIMOS GANCHOS* (segredos, ligações, vilões, ameaças ou interações pendentes)\n\nPlaquinhas:\n${placasTxt}`
    );

    if (iaResumo) {
      await sock.sendMessage(from, {
        text: decorarNatal(`Resumo IA · ${tituloEvento}`, `${iaResumo}\n\n◈ _${recorte.length} plaquinhas analisadas · Limpar cena: *!marcarcena*_`)
      }, { quoted: msg });
      return true;
    }

    // Fallback local inteligente agrupando por personagem para mostrar onde cada um está!
    const ultimoPorPers = new Map();
    for (const p of recorte) {
      ultimoPorPers.set(p.personagem, p);
    }
    const ondeEstao = [...ultimoPorPers.values()]
      .map(p => `✦ *${p.personagem}* _(${p.hora}):_\n   ◈ ${p.acao || 'Em cena'}${p.fala ? `\n   💬 “${p.fala}”` : ''}`)
      .join('\n\n');

    await sock.sendMessage(from, {
      text: decorarNatal(
        `Resumo do RPG · ${tituloEvento}`,
        `📍 *Onde cada personagem está agora (${ultimoPorPers.size} em cena · ${recorte.length} plaquinhas):*\n\n${ondeEstao}\n\n› _Marque nova cena com *!marcarcena* ou *!addevento*._`
      )
    }, { quoted: msg });
    return true;
  }

  // ==================== 8. !AKUMA (SOMENTE 6ª TEMP.+ OU OC) & !AKUMAOC <TEMA> ====================
  if (cmdReal === 'akuma') {
    let vilao = null;
    if (textoArg && norm(textoArg) !== 'aleatorio' && norm(textoArg) !== 'random') {
      const q = norm(textoArg);
      vilao = akumasS6.find(a => norm(a.nome).includes(q) || norm(a.civil).includes(q));
      if (!vilao) {
        // Se pediu um tema/nome fora da lista da 6ª temp, gera OC na hora com esse tema!
        vilao = await gerarAkumaOCIA(textoArg);
      }
    } else {
      // 70% sorteia oficial 6ª Temporada+, 30% cria OC inédito na hora!
      if (Math.random() < 0.30 || !akumasS6.length) {
        vilao = await gerarAkumaOCIA('');
      } else {
        const base = escolher(akumasS6);
        vilao = {
          ...base,
          episodio: '6ª Temporada · Era Chrysalis',
          ameaca: 'Ultrakuma · 6ª Temporada+',
          poderNivel: 88 + Math.floor(Math.random() * 12),
          emocao: base.personalidade,
          fraqueza: `Quebrar ${base.objeto} para libertar o Ultrakuma.`,
          historia: `${base.nome} (${base.civil}) atua na 6ª temporada sob comando sombrio de Chrysalis em ${base.local}.`,
          falaChrysalis: `${base.nome}, eu sou Chrysalis. Use ${base.poder} e traga-me os Miraculous!`
        };
      }
    }

    const card = await gerarCardAkumatizado(vilao, null);
    const leg = decorarNatal(
      `Ultrakuma · ${vilao.nome}`,
      `🦋 _“${vilao.falaChrysalis}”_\n\n` +
      `👤 *Civil:* ${vilao.civil}\n` +
      `🔮 *Objeto:* ${vilao.objeto}\n` +
      `📺 *Era:* ${vilao.episodio}\n` +
      `⚡ *Poderes:* ${vilao.poder}\n` +
      `🎯 *Fraqueza:* ${vilao.fraqueza}\n\n` +
      `📜 ${vilao.historia}\n\n` +
      `› Crie um Akumatizado OC com tema usando *!akumaoc-chuva* ou *!akumaoc espelho*!`
    );
    await sock.sendMessage(from, card ? { image: card, caption: leg } : { text: leg }, { quoted: msg });
    return true;
  }

  if (cmdReal === 'akumaoc' || cmdReal === 'gerarakuma') {
    if (!textoArg) {
      await sock.sendMessage(from, {
        text: decorarNatal('Gerador de Akumatizado OC (IA)', 'Escolha o tema do vilão!\n› Exemplos:\n• *!akumaoc-chuva*\n• *!akumaoc espelho*\n• *!akumaoc-musica*')
      }, { quoted: msg });
      return true;
    }
    await sock.sendMessage(from, { text: `🦋 _Chrysalis está criando um Ultrakuma OC com o tema *${textoArg}*..._` }, { quoted: msg });
    const vilao = await gerarAkumaOCIA(textoArg);
    const card = await gerarCardAkumatizado(vilao, null);
    const leg = decorarNatal(
      `Ultrakuma OC · ${vilao.nome}`,
      `🦋 _“${vilao.falaChrysalis}”_\n\n` +
      `👤 *Identidade Civil (OC):* ${vilao.civil}\n` +
      `💔 *Emoção:* ${vilao.emocao}\n` +
      `🔮 *Objeto Akumatizado:* ${vilao.objeto}\n` +
      `📍 *Local:* ${vilao.local}\n` +
      `⚡ *Poderes:* ${vilao.poder}\n` +
      `🎯 *Fraqueza:* ${vilao.fraqueza}\n\n` +
      `📜 ${vilao.historia}`
    );
    await sock.sendMessage(from, card ? { image: card, caption: leg } : { text: leg }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = { handleYangHouseV20, ALL_YANGV20_COMMANDS, MAGICARRONS, gerarAkumaOCIA };
