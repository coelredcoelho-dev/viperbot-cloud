const fs = require('fs');
const path = require('path');
const akumasCanon = require('../data/akuma_eventos.json');
const { loadDB, saveDB } = require('../utils/db');
const { resolverJidUnificado } = require('../utils/jidResolver');
const { enviarGifOuImagem } = require('../utils/gifHelper');
const CHRYSALIS_GIF_PATH = path.join(__dirname, '..', 'assets', 'gifs', 'chrysalis_akuma.gif');
const { decorarNatal, montarPlacaSimih, barraProgresso, aplicarFonte, estilizarBoldItalic } = require('../utils/natal');
const { chamarLLMReal } = require('../utils/kwamiAI');
const { buscarImagemAkumatizado } = require('../utils/wiki');
const { gerarCardAkumatizado } = require('../utils/graphics');
const { verificarAdmin } = require('./personalizar');

const ALL_EVENTOAKUMA_COMMANDS = [
  'eventoaku', 'enviarakuma', 'soltarakuma', 'invocarakuma', 'enviar', 'akumaia', 'statusakuma', 'encerrarakuma', 'ajudaakuma'
];

const contadorEventos = new Map();
const alertaTristeCooldown = new Map();
const ultimoTristeGrupo = new Map(); // groupJid -> { id, nome, motivo, ts }

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

function getIdentidadeUsuario(userId, chatJid = 'global') {
  try {
    const { getIdentidade } = require('./identidadeMiraculous');
    const found = getIdentidade(userId, null, chatJid);
    if (found) return found;
  } catch {}
  const dbAll = loadDB('identidades_por_grupo', {});
  const unif = resolverJidUnificado(userId) || userId;
  return dbAll[chatJid]?.[unif] || dbAll[chatJid]?.[userId] || null;
}

function ehPortadoraBorboleta(userId, chatJid = 'global') {
  const ident = getIdentidadeUsuario(userId, chatJid);
  if (!ident) return false;
  return ident.kwamiId === 'nooroo' || /chrysalis|borboleta|cerise|lila|hawkmoth|monarch/i.test(`${ident.personagem || ''} ${ident.heroi || ''} ${ident.miraculous || ''}`);
}

function acharPortadoraBorboleta(chatJid = 'global') {
  const dbAll = loadDB('identidades_por_grupo', {});
  const grupo = Object.values(dbAll[chatJid] || {});
  const hit = grupo.find(x => x && (x.kwamiId === 'nooroo' || /chrysalis|borboleta/i.test(`${x.personagem || ''} ${x.miraculous || ''}`)));
  if (hit) return hit;
  for (const gObj of Object.values(dbAll)) {
    const f = Object.values(gObj || {}).find(x => x && x.kwamiId === 'nooroo');
    if (f) return f;
  }
  return null;
}

async function criarAkumatizadoPorIA(temaBruto, vitimaNome = 'Um morador de Paris') {
  const tema = String(temaBruto || '').trim();
  if (!tema) return null;
  try {
    const sys =
      'Você é Chrysalis (portadora do Miraculous da Borboleta) criando um vilão akumatizado épico de Miraculous em PT-BR.\n' +
      'A partir do tema fornecido, retorne APENAS JSON puro (sem markdown):\n' +
      '{"nome":"Nome Criativo do Vilao","civil":"Vitima","objeto":"objeto pessoal onde o Ultrakuma pousou","poder":"descricao curta e marcante do poder","traje":"visual do traje em 1 frase","local":"local de Paris","citacao":"frase dramatica curta do vilao","falaChrysalis":"fala sedutora curta da Chrysalis dando o poder","icone":"1 emoji","simbolos":"4 emojis separados por espaco"}';
    const raw = await chamarLLMReal(sys, [], `Crie um Akumatizado completo baseado neste tema: "${tema}". Vítima: ${vitimaNome}.`);
    if (raw) {
      const m = String(raw).match(/\{[\s\S]*\}/);
      if (m) {
        const obj = JSON.parse(m[0]);
        if (obj?.nome && obj?.poder) {
          return {
            nome: String(obj.nome).slice(0, 40),
            civil: vitimaNome || String(obj.civil || 'Cidadão de Paris'),
            objeto: String(obj.objeto || 'Amuleto sombrio').slice(0, 50),
            poder: String(obj.poder).slice(0, 110),
            traje: String(obj.traje || 'Armadura violeta-carmesim brilhando com energia do Ultrakuma').slice(0, 120),
            local: String(obj.local || 'Torre Eiffel · Paris').slice(0, 45),
            citacao: String(obj.citacao || 'Ninguém vai escapar do meu novo poder!').slice(0, 110),
            falaChrysalis: String(obj.falaChrysalis || `Eu sou Chrysalis... dou-te o poder de ${tema}. Em troca, traga-me os Miraculous!`).slice(0, 160),
            icone: String(obj.icone || '🦋').slice(0, 4),
            simbolos: String(obj.simbolos || '🦋 ✦ ⚡ 🔮').slice(0, 24),
            ornamento: '୨୧',
            hp: 100
          };
        }
      }
    }
  } catch {}
  const titulo = tema.charAt(0).toUpperCase() + tema.slice(1, 28);
  return {
    nome: `Sombra de ${titulo}`, civil: vitimaNome || 'Cidadão de Paris',
    objeto: `Relíquia de ${titulo}`, poder: `Manipulação absoluta de ${tema} amplificada pelo Ultrakuma`,
    traje: `Traje sombrio roxo-dourado com aura de ${tema}`, local: 'Praça da Torre Eiffel · Paris',
    citacao: `Agora todos vão sentir o peso de ${tema}!`,
    falaChrysalis: `Chrysalis fecha a mão sobre a borboleta... "${titulo}, eu te dou o poder de dominar ${tema}. Em troca, traga-me os Miraculous!"`,
    icone: '🦋', simbolos: '🦋 ✦ 🔮 ⚡', ornamento: '୨୧', hp: 100
  };
}

// verificarAdmin importado de personalizar.js (suporte @lid + @s.whatsapp.net)

function sacarAkumaSemRepetir(groupJid) {
  const decks = loadDB('akuma_eventos_deck', {});
  if (!Array.isArray(decks[groupJid]) || decks[groupJid].length === 0) {
    const idxs = Array.from({ length: akumasCanon.length }, (_, i) => i);
    for (let i = idxs.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [idxs[i], idxs[j]] = [idxs[j], idxs[i]];
    }
    decks[groupJid] = idxs;
  }
  const idx = decks[groupJid].pop();
  saveDB('akuma_eventos_deck', decks);
  return akumasCanon[idx];
}

function getHeroisRegistrados(groupParticipants = null, chatJid = 'global') {
  const dbAll = loadDB('identidades_por_grupo', {});
  const todos = Object.values(dbAll[chatJid] || {}).filter(h => h.kwamiId !== 'nooroo');
  if (Array.isArray(groupParticipants) && groupParticipants.length) {
    const setPart = new Set(groupParticipants.map(p => p.id));
    const noGrupo = todos.filter(h => setPart.has(h.id));
    if (noGrupo.length) return noGrupo;
  }
  return todos;
}

function montarPlacaAkumatizado(vilao, { acao, fala, posFala, pensamento, hp, hpMax }) {
  const barra = barraProgresso(hp, hpMax, 8);
  return montarPlacaSimih({
    cabecalho: `${vilao.icone} ${aplicarFonte(vilao.nome, 'boldScript')} · ${estilizarBoldItalic('Akumatizado por Chrysalis')}`,
    subtitulo: `${vilao.local} · Vida: ${barra}`,
    citacao: vilao.citacao,
    simbolosLinha: vilao.simbolos,
    ornamento: vilao.ornamento,
    iconeAcao: vilao.icone,
    iconeFala: '🦋',
    iconePos: '⚡',
    iconePens: '💭',
    acao,
    fala,
    posFala,
    pensamento,
    rodape: `Ultrakuma de Chrysalis · Aja no chat para enfrentá-lo!`
  });
}

async function iniciarEventoAkumatizado(sock, from, quotedMsg = null, { nomeOpcional = '', vitimaMarcada = null, enviadaPorNome = 'Chrysalis', vilaoCustom = null } = {}) {
  const db = loadDB('akuma_eventos_ativos', { configs: {}, ativos: {} });

  let vilaoBase = vilaoCustom || null;
  if (!vilaoBase && nomeOpcional) {
    const t = norm(nomeOpcional);
    vilaoBase = akumasCanon.find(a => norm(a.nome).includes(t) || norm(a.civil).includes(t));
  }
  if (!vilaoBase) vilaoBase = sacarAkumaSemRepetir(from);

  // Clona o objeto do vilão para poder adaptar caso o Ultrakuma encontre um membro triste no grupo!
  const vilao = { ...vilaoBase };

  // Verifica se há uma vítima triste marcada ou recente no chat (últimos 15 minutos)
  let vitimaTristeInfo = vitimaMarcada;
  if (!vitimaTristeInfo) {
    const rec = ultimoTristeGrupo.get(from);
    if (rec && (Date.now() - rec.ts < 15 * 60 * 1000)) {
      vitimaTristeInfo = rec;
      ultimoTristeGrupo.delete(from);
    }
  }

  const motivoTristeza = vitimaTristeInfo?.motivo
    ? `uma onda profunda de tristeza ("${vitimaTristeInfo.motivo.slice(0, 55)}")`
    : `um coração abalado pela tristeza e mágoa em ${vilao.local}`;

  const vitimaDisplay = vitimaTristeInfo?.id
    ? `@${vitimaTristeInfo.id.split('@')[0]}`
    : vilao.civil;

  let groupParts = null;
  if (from.endsWith('@g.us')) {
    try {
      const meta = await sock.groupMetadata(from);
      groupParts = meta?.participants || null;
    } catch {}
  }

  const herois = getHeroisRegistrados(groupParts, from);
  const mentions = [...new Set([
    ...herois.map(h => h.id).filter(Boolean),
    ...(vitimaTristeInfo?.id ? [vitimaTristeInfo.id] : [])
  ])];

  const convocadosTxt = herois.length
    ? herois.map(h => `✦ @${h.id.split('@')[0]} (*${h.heroi}* · ${h.miraculous})`).join('\n')
    : '◈ _Nenhum herói registrado ainda! Use *!escolhermiraculous <nome>* ou peça a um ADM: *!registrarmiraculous @pessoa <miraculous>*._';

  db.ativos[from] = {
    vilao,
    vitimaDisplay,
    hp: vilao.hp,
    hpMax: vilao.hp,
    turnos: 0,
    objetoRevelado: false,
    participantes: {},
    historico: [],
    iniciadoEm: Date.now()
  };
  saveDB('akuma_eventos_ativos', db);

  const placaEntrada = montarPlacaAkumatizado(vilao, {
    acao: `Nas sombras, *${enviadaPorNome} (Chrysalis)* corrompe uma borboleta branca em um *Ultrakuma*. A borboleta sombria atravessa Paris procurando alguém triste, sente ${motivoTristeza} vindo de *${vitimaDisplay}* e pousa direto no objeto dela — revelando *${vilao.nome}*`,
    fala: `Sim, Chrysalis... ${vilao.citacao} Quem tentar me impedir vai sentir a mesma dor!`,
    posFala: `${vilao.nome} ergue seu poder (${vilao.poder}) em *${vilao.local}* enquanto a voz de Chrysalis ecoa na sua mente`,
    pensamento: `Ninguém ligou quando eu estava triste... agora vão prestar atenção em mim`,
    hp: vilao.hp,
    hpMax: vilao.hp
  });

  const legendaConvocacao =
    `╭─ 🦋 𓂃 ࣪˖ ✦ *${estilizarBoldItalic('Ultrakuma de Chrysalis em Paris')}* ✦ ˖ ࣪ 𓂃 🦋 ─╮\n\n` +
    `${placaEntrada}\n\n` +
    `╭─ ୨ৎ 🐞 *${estilizarBoldItalic('Heróis Convocados')}* 𓂃 ࣪˖\n` +
    `${convocadosTxt}\n` +
    `╰ 𓂃 ✦ ◈ »\n\n` +
    `› *Como jogar:* Ajam normalmente no chat (descrevam golpes, planos, poderes ou placas Simih) para enfraquecer *${vilao.nome}* e libertar o Ultrakuma!`;

  const extraIA = (vilao.falaChrysalis || vilao.traje)
    ? `\n\n🦋 *Voz de Chrysalis:* _"${vilao.falaChrysalis || 'Voe, meu pequeno Ultrakuma, e escureça esse coração!'}"_` +
      (vilao.traje ? `\n✨ *Traje:* _${vilao.traje}_` : '')
    : '';
  const legendaFinal = legendaConvocacao + extraIA;

  try {
    if (fs.existsSync(CHRYSALIS_GIF_PATH)) {
      await enviarGifOuImagem(sock, from, quotedMsg, CHRYSALIS_GIF_PATH, legendaFinal, { mentions });
      return true;
    }
    const imgBuf = await buscarImagemAkumatizado(vilao.nome, vilao.nome).catch(() => null);
    if (imgBuf) {
      await sock.sendMessage(from, { image: imgBuf, caption: legendaFinal, mentions }, quotedMsg ? { quoted: quotedMsg } : {});
      return true;
    }
    const card = await gerarCardAkumatizado({
      nome: vilao.nome, civil: vitimaTristeInfo?.nome || vilao.civil, objeto: '??? (Descubra na luta!)',
      episodio: vilao.local, ameaca: 'Ultrakuma de Chrysalis', poderNivel: 92, poder: vilao.poder
    }, null);
    await sock.sendMessage(from, { image: card, caption: legendaFinal, mentions }, quotedMsg ? { quoted: quotedMsg } : {});
    return true;
  } catch {
    await sock.sendMessage(from, { text: legendaFinal, mentions }, quotedMsg ? { quoted: quotedMsg } : {});
    return true;
  }
}

async function gerarRespostaVilao(ev, heroiNome, heroiIdentidade, textoAcao, danoAplicado, acertouObjeto) {
  const v = ev.vilao;
  const sys =
    `Você está interpretando o vilão akumatizado por Chrysalis chamado "${v.nome}" (civil: ${v.civil}, poder: ${v.poder}, local: ${v.local}, objeto akumatizado: ${v.objeto}) da série Miraculous (Temporada 6) em um RPG no WhatsApp.\n` +
    `PERSONALIDADE DO VILÃO: ${v.personalidade}.\n` +
    `O herói "${heroiIdentidade}" (${heroiNome}) acabou de agir na cena dizendo/fazendo:\n"${textoAcao}"\n` +
    `Contexto: HP restante = ${ev.hp}/${ev.hpMax}. ${acertouObjeto ? 'O herói mirou perto do objeto akumatizado!' : ''}\n` +
    `Responda DIRETAMENTE à ação do herói entrando 100% no personagem de ${v.nome} em português do Brasil.\n` +
    `RETORNE APENAS UM JSON VÁLIDO (sem markdown) com 4 chaves:\n` +
    `{"acao":"reação física de ${v.nome}","fala":"fala respondendo diretamente a ${heroiIdentidade}","posFala":"contra-ataque usando ${v.poder}","pensamento":"pensamento tático de ${v.nome}"}`;

  const raw = await chamarLLMReal(sys, ev.historico.slice(-6), `${heroiIdentidade}: ${textoAcao}`);
  if (raw) {
    try {
      const m = raw.match(/\{[\s\S]*\}/);
      if (m) {
        const p = JSON.parse(m[0]);
        if (p.fala) {
          return {
            acao: String(p.acao || `${v.nome} reage ao movimento de ${heroiIdentidade}`).replace(/\.$/, ''),
            fala: String(p.fala).trim(),
            posFala: String(p.posFala || `${v.nome} contra-ataca usando ${v.poder}`).replace(/\.$/, ''),
            pensamento: String(p.pensamento || `Preciso proteger meu ${v.objeto} para Chrysalis`).replace(/\.$/, '')
          };
        }
      }
    } catch {}
  }

  const low = norm(textoAcao);
  const usouPoder = /talisma|cataclismo|segunda chance|miragem|casco|ferroada|portal|toca|colisao|alvoroco|dragao|poder|ataca|golpe|lanca|dispara|chuta|pula|desvia|quebra|pega/.test(low);
  if (acertouObjeto) {
    return {
      acao: `${v.nome} recua assustado segurando firme o seu ${v.objeto} quando ${heroiIdentidade} quase o alcança`,
      fala: `Fique longe do meu ${v.objeto}, ${heroiIdentidade}! Eu prometi os seus Miraculous à Chrysalis!`,
      posFala: `${v.nome} dispara uma onda intensa de ${v.poder} para afastar todos os heróis`,
      pensamento: `Droga... ${heroiIdentidade} percebeu onde o Ultrakuma está escondido`
    };
  }
  return {
    acao: usouPoder
      ? `${v.nome} sente o impacto direto da investida de ${heroiIdentidade} (-${danoAplicado} HP) em ${v.local}`
      : `${v.nome} encara ${heroiIdentidade} com um sorriso desafiador ouvindo a provocação`,
    fala: `Acha mesmo que isso vai me deter, ${heroiIdentidade}? ${v.citacao}`,
    posFala: `${v.nome} gira no ar liberando ${v.poder} contra a posição dos heróis`,
    pensamento: `Chrysalis está observando tudo... não posso falhar agora`
  };
}

/**
 * 1) Se Chrysalis disser "voe meu pequeno akuma" / "voe ultrakuma" no chat -> solta o Ultrakuma procurando alguém triste!
 * 2) Se houver Akumatizado ativo -> entende ações RPG dos heróis e responde na plaquinha!
 * 3) Se !eventoaku on e alguém falar algo TRISTE no chat -> registra a tristeza e avisa Chrysalis (portadora da Borboleta)!
 */
async function processarEventoAkumaMensagem(sock, from, msg, sender, pushName, texto) {
  if (!from.endsWith('@g.us') || msg.key?.fromMe || !texto) return false;
  const db = loadDB('akuma_eventos_ativos', { configs: {}, ativos: {} });
  const low = norm(texto);

  // 1. GATILHO NATURAL EXCLUSIVO DA PORTADORA DA BORBOLETA (Chrysalis)
  if (
    !texto.startsWith('!') &&
    /voe meu pequeno akuma|voe meu ultrakuma|voe ultrakuma|escureca esse coracao|liberar ultrakuma|enviar ultrakuma/.test(low)
  ) {
    if (!ehPortadoraBorboleta(sender, from)) {
      await sock.sendMessage(from, {
        text: decorarNatal('Acesso da Borboleta', '🦋 Apenas a atual portadora do *Miraculous da Borboleta (Chrysalis)* pode criar e enviar Ultrakumas!')
      }, { quoted: msg });
      return true;
    }
    await iniciarEventoAkumatizado(sock, from, msg, { enviadaPorNome: pushName });
    return true;
  }

  // 2. SE HÁ UM AKUMATIZADO ATIVO NO GRUPO -> INTERAÇÃO RPG CONTÍNUA!
  const ev = db.ativos[from];
  if (ev && texto.length >= 6 && !texto.startsWith('!')) {
    const pareceAcaoRPG =
      /\*.*\*/.test(texto) ||
      /acao|fala|pensamento|ataco|ataca|atacou|desvio|desvia|pulo|salto|uso |usar |talisma|cataclismo|segunda chance|miragem|casco|ferroada|portal|ioio|bastao|lira|escudo|espada|bola|quebro|quebra|pego|puxo|akuma|ultrakuma|purific|objeto|desarm|bloquei|proteg|lanco|disparo|chuto|soco|esquivo|transform/.test(low) ||
      low.includes(norm(ev.vilao.nome));

    if (pareceAcaoRPG) {
      const ident = getIdentidadeUsuario(sender, from);
      const heroiIdentidade = ident ? `${ident.heroi} (${ident.personagem})` : pushName;

      const objPalavras = norm(ev.vilao.objeto).split(/\s+/).filter(w => w.length >= 4);
      const acertouObjeto = objPalavras.some(w => low.includes(w)) || /quebr|destru|arranc|objeto/.test(low);
      let dano = Math.floor(Math.random() * 24) + 18;
      if (texto.length > 75) dano += 12;
      if (acertouObjeto) { dano += 22; ev.objetoRevelado = true; }

      ev.hp = Math.max(0, ev.hp - dano);
      ev.turnos += 1;
      ev.participantes[sender] = { id: sender, nome: heroiIdentidade, dano: (ev.participantes[sender]?.dano || 0) + dano };
      ev.historico.push({ role: 'user', content: `${heroiIdentidade}: ${texto.slice(0, 180)}` });

      if (ev.hp <= 0) {
        const v = ev.vilao;
        const listaPart = Object.values(ev.participantes).sort((a, b) => b.dano - a.dano);
        const mentions = listaPart.map(p => p.id);
        try { const { adicionarEstrelasGrupo } = require('./sistemaEstrelasV61'); for (const [hJid, hInfo] of Object.entries(ev.participantes || {})) { adicionarEstrelasGrupo(from, hJid, hInfo?.nome || 'Herói', 4, 'evento'); } } catch {}
        delete db.ativos[from];
        saveDB('akuma_eventos_ativos', db);

        const gdb = loadDB('golds_vida', {});
        const mrank = loadDB('miraculous_rank', {});
        for (const p of listaPart) {
          if (gdb[p.id]) gdb[p.id].carteira = (gdb[p.id].carteira || 0) + 250;
          if (!mrank[p.id]) mrank[p.id] = { nome: p.nome, pontos: 0 };
          mrank[p.id].pontos += 40;
        }
        saveDB('golds_vida', gdb);
        saveDB('miraculous_rank', mrank);

        const resumoHerois = listaPart.map((p, i) => `${i + 1}º 🐞 @${p.id.split('@')[0]} (*${p.nome}*) — ${p.dano} impacto`).join('\n');
        await sock.sendMessage(from, {
          text: decorarNatal(
            `Ultrakuma Purificado! · ${v.nome}`,
            `✦ *${heroiIdentidade}* acertou o golpe decisivo e quebrou o objeto akumatizado (*${v.objeto}*)!\n\n` +
            `🦋 _A borboleta branca purificada sobe aos céus enquanto *${ev.vitimaDisplay || v.civil}* volta ao normal em *${v.local}* — e nas sombras, Chrysalis recua planejando o próximo movimento._\n` +
            `🐞 *“Miraculous Ladybug!”* — Tudo foi restaurado!\n\n` +
            `♛ *Heróis da Batalha (+40 pts Miraculous · +250 Golds):*\n${resumoHerois}`
          ),
          mentions
        }, { quoted: msg });
        return true;
      }

      const resp = await gerarRespostaVilao(ev, pushName, heroiIdentidade, texto, dano, acertouObjeto);
      ev.historico.push({ role: 'assistant', content: resp.fala });
      if (ev.historico.length > 10) ev.historico = ev.historico.slice(-10);
      saveDB('akuma_eventos_ativos', db);

      const placa = montarPlacaAkumatizado(ev.vilao, { ...resp, hp: ev.hp, hpMax: ev.hpMax });
      const dicaObj = ev.objetoRevelado
        ? `◈ *Pista:* O Ultrakuma está em *${ev.vilao.objeto}*! (-${dano} HP)`
        : `◈ *Impacto de ${heroiIdentidade}:* -${dano} HP`;

      await sock.sendMessage(from, { text: `${placa}\n\n${dicaObj}` }, { quoted: msg });
      return true;
    }
    return false;
  }

  // 3. QUANDO !eventoaku ESTÁ ATIVO NO GRUPO:
  //    a) Detecta alguém TRISTE no chat para o Ultrakuma encontrar!
  if (db.configs?.[from]?.ativo && !texto.startsWith('!')) {
    const pareceTriste = /\b(triste|magoad|chorar|chorando|sozinho|sozinha|chatead|decepcionad|raiva|odio|injusto|ninguem liga|dia ruim|dia horrivel|estressad|mal hoje|to mal|estou mal|coracao partido)\b/.test(low);
    if (pareceTriste && !ehPortadoraBorboleta(sender, from)) {
      ultimoTristeGrupo.set(from, { id: sender, nome: pushName, motivo: texto.slice(0, 80), ts: Date.now() });

      const lastAlert = alertaTristeCooldown.get(from) || 0;
      if (Date.now() - lastAlert > 90000) {
        alertaTristeCooldown.set(from, Date.now());
        let groupParts = null;
        try { groupParts = (await sock.groupMetadata(from))?.participants || null; } catch {}
        const borb = acharPortadoraBorboleta(from);
        if (borb) {
          await sock.sendMessage(from, {
            text: decorarNatal(
              'Emoção Negativa Detectada',
              `🦋 @${borb.id.split('@')[0]} (*Chrysalis*), você sentiu uma onda de tristeza vindo de @${sender.split('@')[0]}...\n` +
              `› Se quiser enviar um Ultrakuma atrás dessa tristeza, use: *!enviarakuma @${sender.split('@')[0]}* (ou apenas *!enviarakuma*)!`
            ),
            mentions: [borb.id, sender]
          }).catch(() => {});
        }
      }
    }

    // b) Disparo eventual automático (apenas se houver uma portadora da Borboleta registrada!)
    const n = (contadorEventos.get(from) || 0) + 1;
    contadorEventos.set(from, n);
    if (n >= 26) {
      contadorEventos.set(from, 0);
      let groupParts = null;
      try { groupParts = (await sock.groupMetadata(from))?.participants || null; } catch {}
      const borb = acharPortadoraBorboleta(from);
      if (borb) {
        await iniciarEventoAkumatizado(sock, from, null, { enviadaPorNome: borb.usuarioNome || 'Chrysalis' });
        return true;
      }
    }
  }

  return false;
}

async function handleEventoAkuma(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_EVENTOAKUMA_COMMANDS.includes(cmd)) return false;

  const db = loadDB('akuma_eventos_ativos', { configs: {}, ativos: {} });
  if (!db.configs[from]) db.configs[from] = { ativo: false };

  if (cmd === 'ajudaakuma') {
    await sock.sendMessage(from, {
      text: decorarNatal(
        'Guia · Chrysalis & Eventos de Ultrakuma',
        `1️⃣ *Registrar a Portadora da Borboleta (Chrysalis) e os Heróis (ADMs):*\n` +
        `• Marque a pessoa e digite: *!registrarmiraculous @pessoa chrysalis* (ou *borboleta*)\n` +
        `• Registre os heróis da mesma forma: *!registrarmiraculous @pessoa cobra*, *joaninha*, *gato negro*...\n\n` +
        `2️⃣ *Apenas Chrysalis (Borboleta) envia Akumas:*\n` +
        `• *!enviarakuma* (ou *!enviarakuma @pessoa* / *!invocarakuma tormenta*)\n` +
        `• Ou diga no chat: *"Voe meu pequeno akuma"* / *"Voe meu ultrakuma"*!\n` +
        `• O Ultrakuma sempre procura alguém triste (se alguém desabafar no chat com *!eventoaku on*, Chrysalis é avisada na hora!).\n\n` +
        `3️⃣ *Ativar detecção de tristeza e eventos (ADMs):*\n` +
        `• *!eventoaku on* / *!eventoaku off* · *!statusakuma* · *!encerrarakuma*`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'statusakuma') {
    const ev = db.ativos[from];
    const ligado = db.configs[from].ativo;
    const borb = acharPortadoraBorboleta(from);
    if (!ev) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Status · Eventos de Ultrakuma',
          `◈ *Eventos Automáticos:* ${ligado ? 'ATIVADOS ✦' : 'Desativados ✕'}\n` +
          `🦋 *Portadora Atual da Borboleta (Chrysalis):* ${borb ? `@${borb.id.split('@')[0]}` : 'Ninguém registrada ainda (!registrarmiraculous @pessoa borboleta)'}\n` +
          `◈ *Batalha Atual:* Paris está calma no momento.`
        ),
        mentions: borb ? [borb.id] : undefined
      }, { quoted: msg });
      return true;
    }
    await sock.sendMessage(from, {
      text: decorarNatal(
        `Batalha em Andamento · ${ev.vilao.nome}`,
        `◈ *Local:* ${ev.vilao.local}\n◈ *Poder:* ${ev.vilao.poder}\n◈ *Vida:* ${barraProgresso(ev.hp, ev.hpMax, 10)} (${ev.hp}/${ev.hpMax})\n◈ *Objeto:* ${ev.objetoRevelado ? ev.vilao.objeto : 'Ainda oculto (ataque para descobrir!)'}`
      )
    }, { quoted: msg });
    return true;
  }

  if (['enviarakuma', 'soltarakuma', 'invocarakuma', 'akumaia', 'enviar'].includes(cmd)) {
    let argsLimpos = [...args];
    if (cmd === 'enviar') {
      const prim = norm(argsLimpos[0] || '');
      if (prim === 'akuma' || prim === 'ultrakuma') {
        argsLimpos.shift();
      } else {
        if (!argsLimpos.length) {
          await sock.sendMessage(from, {
            text: decorarNatal(
              '🦋 Comando Enviar',
              `▸ *Enviar Akuma por IA:* *!enviar akuma @pessoa <tema>* (ou *!enviarakuma <tema>*)\n▸ *Ex:* *!enviarakuma @membro coração partido e música sombria*`
            )
          }, { quoted: msg });
          return true;
        }
        if (!ehPortadoraBorboleta(sender, from)) {
          await sock.sendMessage(from, { text: decorarNatal('📨 Mensagem Enviada', argsLimpos.join(' ').trim()) }, { quoted: msg });
          return true;
        }
      }
    }

    const ehAdmAk = await verificarAdmin(sock, from, sender, msg);
    if (!ehPortadoraBorboleta(sender, from) && !ehAdmAk) {
      const borb = acharPortadoraBorboleta(from);
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Acesso Exclusivo · Miraculous da Borboleta',
          `🦋 *Apenas a portadora da Borboleta (Chrysalis) ou ADMs podem enviar Akumas/Ultrakumas!*\n\n` +
          (borb
            ? `◈ Portadora atual registrada: @${borb.id.split('@')[0]}`
            : `◈ Registre a Chrysalis com *!registrarmiraculous @pessoa borboleta* ou *!escolhermiraculous chrysalis*.`)
        ),
        mentions: borb ? [borb.id] : undefined
      }, { quoted: msg });
      return true;
    }

    const mUn = msg.message?.ephemeralMessage?.message || msg.message;
    const alvoJid = mUn?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
      || mUn?.extendedTextMessage?.contextInfo?.participant
      || null;
    const temaPedido = argsLimpos.join(' ').replace(/@\d+/g, '').replace(/^tema\s*[:=-]?\s*/i, '').trim();
    const vitimaMarcada = alvoJid
      ? { id: alvoJid, nome: '@' + alvoJid.split('@')[0], motivo: temaPedido || 'uma onda intensa de emoções sentida por Chrysalis' }
      : null;

    await sock.sendMessage(from, { react: { text: '🦋', key: msg.key } }).catch(() => {});

    let vilaoCustom = null;
    if (temaPedido && temaPedido.length >= 3) {
      const canonExato = akumasCanon.find(a => norm(a.nome) === norm(temaPedido));
      if (!canonExato) {
        vilaoCustom = await criarAkumatizadoPorIA(temaPedido, vitimaMarcada?.nome || 'Cidadão de Paris');
      }
    }

    await iniciarEventoAkumatizado(sock, from, msg, {
      nomeOpcional: vilaoCustom ? '' : (alvoJid ? '' : temaPedido),
      vitimaMarcada,
      enviadaPorNome: pushName,
      vilaoCustom
    });
    return true;
  }

  // !eventoaku e !encerrarakuma -> ADMs ou a própria portadora da Borboleta
  const ehAdmin = await verificarAdmin(sock, from, sender, msg);
  if (!ehAdmin && !ehPortadoraBorboleta(sender, from)) {
    await sock.sendMessage(from, { text: decorarNatal('Acesso Restrito', '◈ Apenas *administradores* (ou a portadora da Borboleta) podem configurar/encerrar os eventos de Akuma!') }, { quoted: msg });
    return true;
  }

  if (cmd === 'eventoaku') {
    const arg = (args[0] || '').toLowerCase();
    const novo = arg === 'on' || arg === 'ligar' ? true : arg === 'off' || arg === 'desligar' ? false : !db.configs[from].ativo;
    db.configs[from].ativo = novo;
    saveDB('akuma_eventos_ativos', db);
    await sock.sendMessage(from, {
      text: decorarNatal(
        `Eventos de Ultrakuma · ${novo ? 'ATIVADOS' : 'DESATIVADOS'}`,
        novo
          ? '🦋 Ativado! Agora quando alguém demonstrar tristeza no grupo, *Chrysalis* (portadora da Borboleta) será avisada e poderá soltar um Ultrakuma com *!enviarakuma* — convocando todos os heróis registrados!'
          : '◈ Os eventos de Ultrakuma foram desativados neste grupo.'
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'encerrarakuma') {
    if (!db.ativos[from]) {
      await sock.sendMessage(from, { text: decorarNatal('Evento Akuma', 'Não há nenhum Akumatizado ativo agora!') }, { quoted: msg });
      return true;
    }
    const nome = db.ativos[from].vilao.nome;
    delete db.ativos[from];
    saveDB('akuma_eventos_ativos', db);
    await sock.sendMessage(from, { text: decorarNatal('Evento Encerrado', `◈ A batalha contra *${nome}* foi encerrada.`) }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = {
  handleEventoAkuma,
  iniciarEventoAkumatizado,
  processarEventoAkumaMensagem,
  ehPortadoraBorboleta,
  ALL_EVENTOAKUMA_COMMANDS
};
