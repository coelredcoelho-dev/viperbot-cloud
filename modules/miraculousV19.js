const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher, montarPlacaSimih, aplicarFonte, estilizarBoldItalic } = require('../utils/natal');
const { gerarCardDisfarce, gerarCardProdigio, gerarCardFusao } = require('../utils/graphics');
const { enviarComMidiaKwami } = require('../utils/kwamiMedia');
const { chamarLLMReal } = require('../utils/kwamiAI');
const kwData = require('../data/kwamis_db.json');
const miraData = require('../data/miraculous_db.json');

const KWAMI_BY_ID = new Map(kwData.kwamis.map(k => [k.id.toLowerCase(), k]));

const ALL_MIRA_V19_COMMANDS = [
  // Resumir RPG (plaquinhas!)
  'resumirrpg', 'resumir', 'rpgplaquinhas', 'statusresumo', 'limparresumir', 'iniciarcena', 'cenarioatual',
  // Disfarce da Chrysalis
  'disfarce', 'tirardisfarce', 'verdisfarces',
  // Prodígio de Xangai (Renlings)
  'prodigio', 'renling', 'renlings',
  // Ship Personagens & Procurado Personagem
  'shippersonagem', 'procuradopersonagem',
  // Fusões v19 + Chrysmion Card
  'fusaocard', 'listafusoes', 'fusaochrysmion',
  // Kwami Fome & Conversa Espontânea
  'kwamifome', 'alimentarkwami', 'kwamipapo', 'kwamiespontaneo',
  // Eventos Aleatórios (somente onde escrever eventos on!)
  'eventos', 'eventoson', 'eventosoff', 'eventosstatus', 'testarevento'
];

const RENLINGS_XANGAI = [
  { renling: 'Long',     animal: 'Dragão',          virtude: 'Justiça',     poder: 'Manipulação elemental de vento, água e tempestades celestes em forma de dragão gigante.', cor: '#dc2626' },
  { renling: 'Ying',     animal: 'Águia',           virtude: 'Confiança',   poder: 'Voo supersônico, visão telescópica e rajadas cortantes de ar pelas asas.', cor: '#2563eb' },
  { renling: 'Hou',      animal: 'Macaco',          virtude: 'Compaixão',   poder: 'Agilidade acrobática extrema e reflexos capazes de desarmar qualquer oponente.', cor: '#d97706' },
  { renling: 'Hu',       animal: 'Tigre',           virtude: 'Disciplina',  poder: 'Golpes sísmicos de impacto puro e velocidade felina silenciosa.', cor: '#ea580c' },
  { renling: 'Xiong',    animal: 'Urso',            virtude: 'Calma',       poder: 'Força colossal e resistência quase impenetrável para proteger aliados.', cor: '#7c2d12' },
  { renling: 'She',      animal: 'Serpente',        virtude: 'Coragem',     poder: 'Movimento fluido imprevisível e esquiva precisa em espaços fechados.', cor: '#059669' },
  { renling: 'Tanglang', animal: 'Louva-a-Deus',    virtude: 'Paciência',   poder: 'Golpes cortantes velozes como lâminas e camuflagem perfeita no ambiente.', cor: '#16a34a' },
  { renling: 'Ma',       animal: 'Cavalo',          virtude: 'Honra',       poder: 'Corrida em velocidade extrema deixando rastros de energia dourada.', cor: '#9333ea' }
];

const IDENTIDADES_DISFARCE = [
  { nome: 'Marc Anciel (Falso)', papel: 'Escritor inocente na Feira Literária', motivo: 'Se infiltrar sem levantar suspeitas' },
  { nome: 'Lila Rossi (Espelho)', papel: 'Aluna cheia de segredos e conexões', motivo: 'Virar o grupo inteiro uns contra os outros' },
  { nome: 'Félix Fathom (Disfarce)', papel: 'Estrategista silencioso de Londres', motivo: 'Trocar um Miraculous sem ninguém notar' },
  { nome: 'Volpina (Ilusão)', papel: 'Heroína falsa da Raposa', motivo: 'Distrair os heróis enquanto o plano real acontece' },
  { nome: 'Sombra de Paris', papel: 'Visitante misterioso do barco Liberty', motivo: 'Ouvir todas as conversas do chat em segredo' },
  { nome: 'Guardião Disfarçado', papel: 'Mensageiro da Ordem dos Guardiões', motivo: 'Testar quem realmente merece um Miraculous' },
  { nome: 'Cerise Bianca', papel: 'Mestra das Máscaras do Grupo', motivo: 'Descobrir as identidades ocultas do grupo' },
  { nome: 'Agente da Torre Eiffel', papel: 'Espião de cobertura noturna', motivo: 'Interceptar pistas antes dos outros heróis' }
];

const EVENTOS_ALEATORIOS_POOL = [
  { tit: '🦋 Alerta de Borboleta Roxa!', msg: 'Uma borboleta sombria atravessou o chat procurando alguém estressado! Quem respirar fundo primeiro ganha +80 Golds de calma zen!' },
  { tit: '✨ Chuva de Estrelas em Paris!', msg: 'O céu sobre o Rio Sena brilhou em turquesa — todos os heróis ativos ganharam inspiração extra para a próxima cena de RPG!' },
  { tit: '🥐 Entrega da Padaria Dupain-Cheng!', msg: 'Uma bandeja quentinha de macarons e croissants apareceu no grupo! Os Kwamis já estão fazendo fila!' },
  { tit: '🎸 Solo Surpresa no Barco Liberty!', msg: 'Uma melodia calma de guitarra ecoou pelo chat, acalmando qualquer treta e restaurando o clima bom!' },
  { tit: '⏳ Fenda do Tempo Ressonado!', msg: 'Um portal da Bunnyx piscou por 3 segundos deixando cair uma pista misteriosa de uma linha do tempo alternativa...' },
  { tit: '🦊 Truque da Miragem!', msg: 'Alguém usou uma ilusão no chat: por 1 minuto, cuidado para não confiar na primeira aparência!' },
  { tit: '🐉 Vento de Xangai!', msg: 'O medalhão Prodigious brilhou! Use *!prodigio* agora para descobrir qual Renling respondeu ao chamado!' },
  { tit: '🎁 Baú Surpresa do Grupo!', msg: 'Um baú misterioso caiu no meio da praça! O próximo que mandar *!diario* ou *!sorte* está com a sorte dobrada!' }
];

const contadorEventosGrupo = new Map();
const contadorKwamiEspontaneo = new Map();

/**
 * DETECTOR DE PLAQUINHA DE RPG (PULA MENSAGENS NORMAIS, CAPTURA APENAS PLAQUINHAS!)
 */
function parecePlaquinhaRPG(texto) {
  const t = String(texto || '').trim();
  if (t.length < 45) return false;
  const temMoldura = /[╭╰│«»୨ৎ୨୧𓂃ִֶָ]/.test(t);
  const temSecao = /(a[cç][aã]o|fala|pensamento|p[oó]s[\s-]?fala|cena|turno|narra[cç][aã]o|𝑨𝒄̧𝒂̃𝒐|𝑭𝒂𝒍𝒂|𝑷𝒆𝒏𝒔𝒂𝒎𝒆𝒏𝒕𝒐|𝑨𝒄𝒂𝒐)/i.test(t);
  const linhas = t.split('\n').filter(l => l.trim().length > 0).length;
  return (temMoldura && temSecao) || (temSecao && linhas >= 4);
}

function extrairDadosPlaquinha(texto, pushName) {
  const linhas = String(texto || '').split('\n').map(l => l.trim()).filter(Boolean);
  let cabecalho = linhas[0] || pushName;
  cabecalho = cabecalho.replace(/[୨ৎ୨୧𓂃࣪˖ִֶָ«»°‧⋆｡⊹₊─═★✦✧◈]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 48);
  if (!cabecalho || cabecalho.length < 2) cabecalho = pushName;

  const limpar = (s) => String(s || '')
    .replace(/^[«│|•✧✦◈↳>\s*"]+/, '')
    .replace(/[*»"]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();

  let secao = '';
  const blocos = { acao: [], fala: [], pos: [], pens: [] };
  for (const ln of linhas.slice(1)) {
    if (/^╰/.test(ln)) { secao = ''; continue; }
    if (/a[cç][aã]o\s*p[oó]s|p[oó]s[\s-]?fala|𝑨𝒄̧𝒂̃𝒐\s*𝑷𝒐́𝒔/i.test(ln)) { secao = 'pos'; continue; }
    if (/a[cç][aã]o|𝑨𝒄̧𝒂̃𝒐|𝑨𝒄𝒂𝒐/i.test(ln) && /^╭|^\[|^[*•]/.test(ln)) { secao = 'acao'; continue; }
    if (/fala|𝑭𝒂𝒍𝒂/i.test(ln) && /^╭|^\[|^[*•]/.test(ln)) { secao = 'fala'; continue; }
    if (/pensamento|𝑷𝒆𝒏𝒔𝒂𝒎𝒆𝒏𝒕𝒐/i.test(ln) && /^╭|^\[|^[*•]/.test(ln)) { secao = 'pens'; continue; }

    const c = limpar(ln);
    if (!c || c === '.' || c === '..' || c === '...') continue;
    if (secao && blocos[secao]) blocos[secao].push(c);
  }

  const resumoAcao = [...blocos.acao, ...blocos.pos].join(' ').slice(0, 140);
  const resumoFala = blocos.fala.join(' ').slice(0, 120);
  const fallback = linhas.slice(1, 4).map(limpar).filter(Boolean).join(' ').slice(0, 140);

  return {
    autor: pushName,
    personagem: cabecalho,
    acao: resumoAcao || fallback,
    fala: resumoFala,
    hora: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    ts: Date.now()
  };
}

function registrarPlaquinhaRPG(from, sender, pushName, texto) {
  if (!from || !from.endsWith('@g.us')) return false;
  if (!parecePlaquinhaRPG(texto)) return false;

  const db = loadDB('rpg_plaquinhas_log', {});
  if (!Array.isArray(db[from])) db[from] = [];
  const item = extrairDadosPlaquinha(texto, pushName);
  db[from].push(item);
  if (db[from].length > 120) db[from] = db[from].slice(-120);
  saveDB('rpg_plaquinhas_log', db);
  return true;
}

/**
 * PROCESSA EM MENSAGENS NORMAIS:
 * 1) Gatilho natural "eventos on" / "eventos off"
 * 2) Registro automático de plaquinhas para !resumirrpg
 * 3) Kwami aparecendo sozinho com fome ou querendo conversar com o portador!
 * 4) Eventos aleatórios SOMENTE onde eventosOn === true!
 */
async function processarEventosV19(sock, from, msg, sender, pushName, texto) {
  if (!from || !from.endsWith('@g.us') || msg.key?.fromMe) return false;
  const low = String(texto || '').toLowerCase().trim();

  // 1. Comando natural sem prefixo "eventos on" / "eventos off"
  if (low === 'eventos on' || low === 'eventos off') {
    const ligar = low === 'eventos on';
    const evDb = loadDB('eventos_aleatorios_cfg', {});
    evDb[from] = { ativo: ligar, atualizadoPor: pushName, ts: Date.now() };
    saveDB('eventos_aleatorios_cfg', evDb);
    await sock.sendMessage(from, {
      text: decorarNatal(
        `Eventos Aleatórios · ${ligar ? 'ATIVADOS ✦' : 'DESATIVADOS'}`,
        ligar
          ? '✦ Eventos aleatórios foram *LIGADOS* exclusivamente neste grupo!\n◈ Para desligar quando quiser, escreva `eventos off` ou *!eventos off*.'
          : '◈ Eventos aleatórios foram *DESLIGADOS* neste grupo. Nenhum evento surpresa será disparado aqui!'
      )
    }, { quoted: msg });
    return true;
  }

  // 2. Salva plaquinha de RPG silenciosamente (ignora chat comum!)
  const eraPlaquinha = registrarPlaquinhaRPG(from, sender, pushName, texto);
  if (eraPlaquinha) return false; // Não interrompe o RPG!

  // 3. Kwami espontâneo (fome / vontade de conversar com o portador!)
  const { getIdentidade } = require('./identidadeMiraculous');
  const ident = getIdentidade(sender, pushName, from);
  if (ident && ident.kwamiId) {
    const kdb = loadDB('kwamis_users', {});
    if (!kdb[sender]) kdb[sender] = { energia: 100, vinculo: 60, fome: 85, ultimoEspontaneo: 0 };
    kdb[sender].fome = Math.max(0, (kdb[sender].fome ?? 85) - 4);

    const kCount = (contadorKwamiEspontaneo.get(`${from}_${sender}`) || 0) + 1;
    contadorKwamiEspontaneo.set(`${from}_${sender}`, kCount);

    const agora = Date.now();
    const cooldownOk = agora - (kdb[sender].ultimoEspontaneo || 0) > 10 * 60 * 1000;
    const kw = KWAMI_BY_ID.get(ident.kwamiId);

    if (kw && cooldownOk && (kdb[sender].fome <= 35 || kCount >= 18) && require('../utils/antiBanShield').permitirDisparoAutomatico(from)) {
      contadorKwamiEspontaneo.set(`${from}_${sender}`, 0);
      kdb[sender].ultimoEspontaneo = agora;
      saveDB('kwamis_users', kdb);

      const estaComFome = kdb[sender].fome <= 45;
      const nomePort = (ident.personagem || pushName).split(' ')[0];
      const placa = montarPlacaSimih({
        cabecalho: `✦ ${aplicarFonte(kw.nome, 'boldScript')} · ${estilizarBoldItalic(estaComFome ? 'Com Fome!' : 'Quer Conversar')}`,
        subtitulo: `Kwami de ${kw.miraculous} · Aparição Espontânea`,
        simbolosLinha: '✨ ✦ ◈ ✧ ⋆',
        ornamento: '୨ৎ', iconeAcao: '✨', iconeFala: '💬', iconePos: '✧', iconePens: '💭',
        acao: estaComFome
          ? `${kw.nome} sai flutuando devagar do bolso de ${nomePort} segurando a barriguinha que acabou de roncar`
          : `${kw.nome} espia por cima do ombro de ${nomePort} batendo as asinhas animado querendo puxar papo`,
        fala: estaComFome
          ? `${nomePort}... minha energia tá caindo! Você não tem um pedacinho de ${kw.comida} aí? (Use *!alimentarkwami* pra me dar um lanche!)`
          : `Ei, ${nomePort}! Tô entediado aqui dentro da joia de ${kw.miraculous} — me conta o que tá acontecendo de legal no grupo!`,
        posFala: `${kw.nome} flutua bem na sua frente esperando sua resposta`,
        pensamento: estaComFome ? `Sonhando com ${kw.comida} quentinho agora...` : `Adoro conversar com ${nomePort}`,
        rodape: `Fome atual: ${kdb[sender].fome}% · Use !alimentarkwami ou chame ${kw.nome}`
      });
      await enviarComMidiaKwami(sock, from, msg, kw.id, placa).catch(() => {});
      return false;
    } else {
      saveDB('kwamis_users', kdb);
    }
  }

  // 4. Eventos Aleatórios SOMENTE em grupos onde escreveram "eventos on"!
  const evDb = loadDB('eventos_aleatorios_cfg', {});
  if (evDb[from]?.ativo) {
    const n = (contadorEventosGrupo.get(from) || 0) + 1;
    contadorEventosGrupo.set(from, n);
    if (n >= 22 && require('../utils/antiBanShield').permitirDisparoAutomatico(from)) {
      contadorEventosGrupo.set(from, 0);
      const ev = escolher(EVENTOS_ALEATORIOS_POOL);
      await sock.sendMessage(from, {
        text: decorarNatal(ev.tit, `${ev.msg}\n\n_Evento aleatório ativo neste grupo · desligue com \`eventos off\`_`)
      }).catch(() => {});
    }
  }

  return false;
}

async function handleMiraculousV19(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_MIRA_V19_COMMANDS.includes(cmd)) return false;

  const textoArg = args.join(' ').trim();
  const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
    || msg.message?.extendedTextMessage?.contextInfo?.participant;

  // ==================== 1. RESUMIR RPG COM IA (PLAQUINHAS A PARTIR DO CENÁRIO + ONDE ESTÃO AGORA!) ====================
  if (cmd === 'iniciarcena' || cmd === 'cenarioatual') {
    const cenaDb = loadDB('rpg_cenas_marcador', {});
    if (cmd === 'cenarioatual' && !textoArg) {
      const c = cenaDb[from];
      await sock.sendMessage(from, {
        text: decorarNatal('Cenário Atual do RPG', c ? `✦ *Cenário/Evento:* *${c.nome}*\n◈ *Iniciado por:* ${c.por}\n› Use *!resumir* para a IA resumir tudo desde este ponto!` : '◈ Nenhum cenário marcado ainda. Use *!iniciarcena <nome do evento/cenário>*!')
      }, { quoted: msg });
      return true;
    }
    const nomeCena = textoArg || 'Nova Cena em Paris';
    const logDb = loadDB('rpg_plaquinhas_log', {});
    const totalAtual = (logDb[from] || []).length;
    cenaDb[from] = { nome: nomeCena, por: pushName, indiceInicio: totalAtual, ts: Date.now() };
    saveDB('rpg_cenas_marcador', cenaDb);
    await sock.sendMessage(from, {
      text: decorarNatal('Cenário Marcado para Resumo IA!', `✦ *Evento/Cenário:* *${nomeCena}*\n◈ A partir de agora, quando alguém usar *!resumir*, a IA vai resumir todas as plaquinhas deste cenário e dizer exatamente *onde os personagens estão agora*!`)
    }, { quoted: msg });
    return true;
  }

  if (['resumirrpg', 'resumir', 'rpgplaquinhas'].includes(cmd)) {
    const db = loadDB('rpg_plaquinhas_log', {});
    const lista = db[from] || [];
    if (!lista.length) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Resumo do RPG · Sem Plaquinhas Ainda',
          '◈ Ainda não capturei nenhuma *plaquinha de RPG* neste grupo desde que o bot ligou!\n\n✦ Assim que o pessoal mandar plaquinhas (com Ação / Fala / Pensamento), eu salvo automaticamente e pulo as conversas normais — depois basta digitar *!resumir* ou *!resumirrpg*!'
        )
      }, { quoted: msg });
      return true;
    }

    const cenaDb = loadDB('rpg_cenas_marcador', {});
    const cenaAtual = cenaDb[from];
    const filtroTexto = (args.length && isNaN(parseInt(args[0], 10))) ? textoArg.toLowerCase() : '';
    let baseLista = lista;
    let tituloCena = cenaAtual?.nome || 'Cena Atual do Grupo';

    if (filtroTexto) {
      const idxAch = lista.findIndex(p =>
        `${p.personagem} ${p.acao} ${p.fala}`.toLowerCase().includes(filtroTexto)
      );
      if (idxAch >= 0) {
        baseLista = lista.slice(idxAch);
        tituloCena = `A partir de "${textoArg}"`;
      }
    } else if (cenaAtual && typeof cenaAtual.indiceInicio === 'number' && cenaAtual.indiceInicio < lista.length) {
      const daCena = lista.slice(cenaAtual.indiceInicio);
      if (daCena.length >= 2) baseLista = daCena;
    }

    const qtd = (!filtroTexto && !isNaN(parseInt(args[0], 10)))
      ? Math.max(5, Math.min(60, parseInt(args[0], 10)))
      : Math.min(45, baseLista.length);
    const recorte = baseLista.slice(-qtd);

    const transcricao = recorte.map((p, idx) =>
      `[${idx + 1} - ${p.hora}] ${p.personagem} (${p.autor}): Ação: ${p.acao || '—'} | Fala: ${p.fala || '—'}`
    ).join('\n');

    const sysPrompt =
      `Você é o narrador-cronista oficial de um RPG de Miraculous no WhatsApp (Comunidade).\n` +
      `Recebeu as plaquinhas recentes da cena "${tituloCena}". Faça um RESUMO COMPLETO, CLARO E ORGANIZADO em português do Brasil para quem chegou agora não precisar ler dezenas de placas!\n` +
      `ESTRUTURA OBRIGATÓRIA:\n` +
      `1) 📖 *O que aconteceu até agora:* (resuma os acontecimentos principais em ordem cronológica, 1 a 2 parágrafos bem escritos)\n` +
      `2) 👥 *Quem participou e o que fez:* (bullet curto por personagem)\n` +
      `3) 📍 *Onde estão e qual a situação AGORA:* (deixe super claro o ponto exato em que a cena parou para a pessoa já entrar jogando!)\n` +
      `Use linguagem envolvente e direta. Não invente personagens que não estão nas plaquinhas.`;

    const resumoIA = await chamarLLMReal(sysPrompt, [], transcricao.slice(0, 6000));

    if (resumoIA && resumoIA.length > 40) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          `Resumo IA do RPG · ${tituloCena}`,
          `${resumoIA}\n\n◈ _Analisadas ${recorte.length} plaquinha(s) reais (chat comum ignorado)._\n› Marque novos eventos com *!iniciarcena <nome>* ou limpe com *!limparresumir*.`
        )
      }, { quoted: msg });
      return true;
    }

    // Fallback estruturado super claro se a IA estiver offline
    const porPersonagem = new Map();
    for (const p of recorte) {
      porPersonagem.set(p.personagem, p);
    }
    const ultimo = recorte[recorte.length - 1];
    const mapaAtual = [...porPersonagem.values()].map(p =>
      `✦ *${p.personagem}* _(${p.hora})_: ${p.acao || 'em cena'}${p.fala ? ` — _“${p.fala}”_` : ''}`
    ).join('\n');

    const linhaTempo = recorte.slice(-12).map((p, idx) =>
      `*${idx + 1}. [${p.hora}] ${p.personagem}:* ${p.acao || ''}${p.fala ? ` 💬 “${p.fala}”` : ''}`
    ).join('\n');

    await sock.sendMessage(from, {
      text: decorarNatal(
        `Resumo do RPG · ${tituloCena}`,
        `📖 *Cronologia Recente (${recorte.length} plaquinhas):*\n${linhaTempo}\n\n` +
        `📍 *Onde cada personagem está AGORA:*\n${mapaAtual}\n\n` +
        `★ *Último movimento:* *${ultimo.personagem}* às ${ultimo.hora}.\n› Total guardado: *${lista.length}/120* · Limpar com *!limparresumir*`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'statusresumo') {
    const db = loadDB('rpg_plaquinhas_log', {});
    const lista = db[from] || [];
    await sock.sendMessage(from, { text: decorarNatal('Status do Resumo RPG', `◈ Plaquinhas registradas neste grupo: *${lista.length}/80*\n› Use *!resumirrpg* (ou *!resumirrpg 10*) para ler o resumo!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'limparresumir') {
    const db = loadDB('rpg_plaquinhas_log', {});
    db[from] = [];
    saveDB('rpg_plaquinhas_log', db);
    await sock.sendMessage(from, { text: decorarNatal('Resumo RPG Limpo!', '✦ Histórico de plaquinhas deste grupo zerado para começar uma nova cena!') }, { quoted: msg });
    return true;
  }

  // ==================== 2. DISFARCE DA CHRYSALIS (!disfarce @membro) ====================
  if (cmd === 'disfarce') {
    const alvoJid = mentioned || sender;
    const alvoTag = `@${alvoJid.split('@')[0]}`;
    const alvoNome = alvoJid === sender ? pushName : alvoTag;
    const idFalsa = escolher(IDENTIDADES_DISFARCE);

    const dDb = loadDB('disfarces_chrysalis', {});
    if (!dDb[from]) dDb[from] = {};
    dDb[from][alvoJid] = { ...idFalsa, alvoTag, aplicadoPor: pushName, ts: Date.now() };
    saveDB('disfarces_chrysalis', dDb);

    const card = gerarCardDisfarce({
      alvoNome,
      identidadeFalsa: idFalsa.nome,
      papelFalso: idFalsa.papel,
      motivo: idFalsa.motivo
    });
    const leg = decorarNatal(
      'Disfarce da Chrysalis 🦋🪞',
      `✦ ${alvoTag} recebeu uma identidade fictícia!\n\n◈ *Disfarce:* *${idFalsa.nome}*\n◈ *Papel:* ${idFalsa.papel}\n◈ *Missão secreta:* _${idFalsa.motivo}_\n\n› Veja os disfarçados com *!verdisfarces* ou remova com *!tirardisfarce*!`
    );
    await sock.sendMessage(from, card ? { image: card, caption: leg, mentions: [alvoJid] } : { text: leg, mentions: [alvoJid] }, { quoted: msg });
    return true;
  }

  if (cmd === 'verdisfarces') {
    const dDb = loadDB('disfarces_chrysalis', {});
    const mapa = dDb[from] || {};
    const entries = Object.entries(mapa);
    if (!entries.length) {
      await sock.sendMessage(from, { text: decorarNatal('Disfarces Ativos', '◈ Ninguém está disfarçado neste grupo! Use *!disfarce @membro*!') }, { quoted: msg });
      return true;
    }
    const mentions = entries.map(([jid]) => jid);
    const txt = entries.map(([jid, d], i) => `${i + 1}. 🦋 @${jid.split('@')[0]} → *${d.nome}* _(${d.papel})_`).join('\n');
    await sock.sendMessage(from, { text: decorarNatal('Disfarces Ativos · Chrysalis', txt), mentions }, { quoted: msg });
    return true;
  }

  if (cmd === 'tirardisfarce') {
    const alvoJid = mentioned || sender;
    const dDb = loadDB('disfarces_chrysalis', {});
    if (dDb[from]) delete dDb[from][alvoJid];
    saveDB('disfarces_chrysalis', dDb);
    await sock.sendMessage(from, { text: decorarNatal('Máscara Removida!', `✦ O disfarce de @${alvoJid.split('@')[0]} foi desfeito!`), mentions: [alvoJid] }, { quoted: msg });
    return true;
  }

  // ==================== 3. PRODÍGIO DE XANGAI (!prodigio / !renling / !renlings) ====================
  if (cmd === 'renlings') {
    const lista = RENLINGS_XANGAI.map(r => `🐉 *${r.renling}* (${r.animal}) — Virtude: *${r.virtude}*`).join('\n');
    await sock.sendMessage(from, { text: decorarNatal('Os 8 Renlings · Prodigious de Xangai', `${lista}\n\n› Sorteie o seu poder com *!prodigio*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'prodigio' || cmd === 'renling') {
    const busca = textoArg.toLowerCase();
    const escolhido = busca
      ? (RENLINGS_XANGAI.find(r => r.renling.toLowerCase() === busca || r.animal.toLowerCase().includes(busca)) || escolher(RENLINGS_XANGAI))
      : escolher(RENLINGS_XANGAI);

    const card = gerarCardProdigio({
      usuario: pushName,
      renling: escolhido.renling,
      animal: escolhido.animal,
      virtude: escolhido.virtude,
      poder: escolhido.poder,
      cor: escolhido.cor
    });
    const leg = decorarNatal(
      `Prodígio de Xangai · ${escolhido.renling} 🐉`,
      `✦ *Portador:* ${pushName}\n◈ *Renling:* *${escolhido.renling}* (${escolhido.animal})\n◈ *Virtude Necessária:* *${escolhido.virtude}*\n⚡ *Poder Especial:* ${escolhido.poder}\n\n› Veja todos os 8 em *!renlings*!`
    );
    await sock.sendMessage(from, card ? { image: card, caption: leg } : { text: leg }, { quoted: msg });
    return true;
  }

  // ==================== 4. SHIP PERSONAGEM & PROCURADO PERSONAGEM ====================
  if (cmd === 'shippersonagem') {
    const { handleEntretenimento } = require('./entretenimento');
    return await handleEntretenimento('ship', { ...ctx, args: [] });
  }
  if (cmd === 'procuradopersonagem') {
    const { handleEntretenimento } = require('./entretenimento');
    return await handleEntretenimento('procurado', ctx);
  }

  // ==================== 5. NOVAS FUSÕES & CHRYSMION ====================
  if (cmd === 'listafusoes') {
    const lista = miraData.fusoes.map(f => `✦ *!${f.cmd}* — ${f.nome}`).join('\n');
    await sock.sendMessage(from, { text: decorarNatal(`Fusões de Miraculous (${miraData.fusoes.length})`, `${lista}\n\n› Gere o card de qualquer fusão com *!fusaocard chrysmion*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'fusaocard' || cmd === 'fusaochrysmion') {
    const q = cmd === 'fusaochrysmion' ? 'chrysmion' : textoArg.toLowerCase().replace(/\s+/g, '');
    const fusao = (q && miraData.fusoes.find(f => f.cmd === q || f.nome.toLowerCase().includes(textoArg.toLowerCase())))
      || escolher(miraData.fusoes);
    const ehChrysmion = fusao.cmd === 'chrysmion';
    const card = gerarCardFusao({
      nomeFusao: fusao.nome,
      combo: fusao.combo,
      desc: fusao.desc,
      cor1: ehChrysmion ? '#3b0764' : '#0f4c5c',
      cor2: ehChrysmion ? '#d97706' : '#7c3aed'
    });
    const leg = decorarNatal(`Unificação · ${fusao.nome} ⚡`, `🔗 *Combinação:* ${fusao.combo}\n\n✨ ${fusao.desc}`);
    await sock.sendMessage(from, card ? { image: card, caption: leg } : { text: leg }, { quoted: msg });
    return true;
  }

  // ==================== 6. KWAMI FOME & CONVERSA ESPONTÂNEA ====================
  if (['kwamifome', 'alimentarkwami', 'kwamipapo', 'kwamiespontaneo'].includes(cmd)) {
    const { getIdentidade } = require('./identidadeMiraculous');
    const ident = getIdentidade(sender, pushName, from);
    if (!ident || !ident.kwamiId) {
      await sock.sendMessage(from, { text: decorarNatal('Seu Kwami', '◈ Escolha seu Miraculous primeiro com *!escolhermiraculous cobra*!') }, { quoted: msg });
      return true;
    }
    const kw = KWAMI_BY_ID.get(ident.kwamiId) || kwData.kwamis[0];
    const kdb = loadDB('kwamis_users', {});
    if (!kdb[sender]) kdb[sender] = { energia: 100, vinculo: 60, fome: 75, ultimoEspontaneo: 0 };

    if (cmd === 'alimentarkwami') {
      kdb[sender].fome = 100;
      kdb[sender].energia = 100;
      kdb[sender].vinculo = Math.min(100, (kdb[sender].vinculo || 60) + 5);
      saveDB('kwamis_users', kdb);
      const caption = decorarNatal(
        `${kw.nome} Alimentado! 🍪`,
        `✦ *${pushName}* deu *${kw.comida}* para *${kw.nome}*!\n◈ *Fome:* 100% │ *Energia:* 100% │ *Vínculo:* ${kdb[sender].vinculo}%\n\n💬 _“Nham nham! Obrigado, ${pushName}, agora estou pronto pra qualquer batalha!”_`
      );
      await enviarComMidiaKwami(sock, from, msg, kw.id, caption);
      return true;
    }

    if (cmd === 'kwamifome') {
      const f = kdb[sender].fome ?? 80;
      const status = f <= 35 ? 'Morrendo de fome! 🍽️' : f <= 70 ? 'Com vontade de um lanchinho 🍪' : 'De barriga cheia e feliz! ✨';
      await sock.sendMessage(from, {
        text: decorarNatal(`Fome de ${kw.nome}`, `✦ *Kwami:* ${kw.nome} (${kw.miraculous})\n◈ *Saciedade:* ${f}% — _${status}_\n◈ *Comida favorita:* ${kw.comida}\n\n› Alimente com *!alimentarkwami*!`)
      }, { quoted: msg });
      return true;
    }

    const { montarFalaKwamiComIA } = require('./identidadeMiraculous');
    const { placa } = await montarFalaKwamiComIA(sender, pushName, textoArg || `Oi ${kw.nome}, quer conversar?`, kw.id, from);
    await enviarComMidiaKwami(sock, from, msg, kw.id, placa);
    return true;
  }

  // ==================== 7. EVENTOS ALEATÓRIOS (eventos on / off) ====================
  if (['eventos', 'eventoson', 'eventosoff', 'eventosstatus', 'testarevento'].includes(cmd)) {
    const evDb = loadDB('eventos_aleatorios_cfg', {});
    const atual = Boolean(evDb[from]?.ativo);

    if (cmd === 'eventosstatus') {
      await sock.sendMessage(from, { text: decorarNatal('Eventos Aleatórios', `◈ Status neste grupo: *${atual ? 'ATIVADO ✦' : 'DESATIVADO ✕'}*\n› Para alterar, escreva \`eventos on\` ou \`eventos off\` (ou *!eventos on/off*).`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'testarevento') {
      const ev = escolher(EVENTOS_ALEATORIOS_POOL);
      await sock.sendMessage(from, { text: decorarNatal(ev.tit, ev.msg) }, { quoted: msg });
      return true;
    }

    const arg = (args[0] || '').toLowerCase();
    const novo = cmd === 'eventoson' || arg === 'on' || arg === 'ligar'
      ? true
      : (cmd === 'eventosoff' || arg === 'off' || arg === 'desligar' ? false : !atual);
    evDb[from] = { ativo: novo, atualizadoPor: pushName, ts: Date.now() };
    saveDB('eventos_aleatorios_cfg', evDb);
    await sock.sendMessage(from, {
      text: decorarNatal(
        `Eventos Aleatórios · ${novo ? 'ATIVADOS ✦' : 'DESATIVADOS'}`,
        novo ? '✦ Eventos aleatórios agora acontecerão apenas neste grupo!' : '◈ Eventos aleatórios desligados neste grupo.'
      )
    }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = {
  handleMiraculousV19,
  registrarPlaquinhaRPG,
  processarEventosV19,
  ALL_MIRA_V19_COMMANDS
};
