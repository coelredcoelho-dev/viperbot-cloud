const fs = require('fs');
const path = require('path');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { loadDB, saveDB } = require('../utils/db');
const {
  decorarNatal,
  montarPlacaSimih,
  barraProgresso,
  escolher,
  aplicarFonte,
  estilizarBoldItalic,
  paraSmallCaps
} = require('../utils/natal');
const { gerarTextoIA, gerarImagemIA, gerarAkumatizadoOCIA } = require('../utils/aiEngine');
const {
  gerarPrintTweet,
  gerarPrintInstaPost,
  gerarPrintDM,
  gerarPrintStory,
  gerarPrintPlantaoParis,
  gerarPrintPerfilIG
} = require('../utils/socialTemplates');
const { enviarComMidiaKwami } = require('../utils/kwamiMedia');
const akumasS6 = require('../data/akuma_s6_plus.json');
const kwData = require('../data/kwamis_db.json');

const KWAMI_BY_ID = new Map(kwData.kwamis.map(k => [k.id.toLowerCase(), k]));

const MAGICARRONS = {
  aqua: {
    nome: 'Magicarron Aqua 💧',
    cor: 'Verde-Água Brilhante',
    ingrediente: 'Pérola de Algas & Menta Marinha',
    poder: 'Respiração subaquática ilimitada, nadadeiras hidrodinâmicas e rajadas de pressão marinha.'
  },
  gelo: {
    nome: 'Magicarron Glacial ❄️',
    cor: 'Azul-Cristalino',
    ingrediente: 'Floco de Neve Eterno & Baunilha Polar',
    poder: 'Patins de gelo no traje, resistência ao frio extremo e rajadas congelantes de precisão.'
  },
  cosmo: {
    nome: 'Magicarron Cosmo 🌌',
    cor: 'Roxo Estelar',
    ingrediente: 'Poeira de Estrela & Framboesa Galáctica',
    poder: 'Asas estelares para voo no espaço, proteção contra vácuo e velocidade de cometa.'
  },
  fogo: {
    nome: 'Magicarron Solar 🔥',
    cor: 'Dourado Incandescente',
    ingrediente: 'Pimenta Doce de Paris & Mel Dourado',
    poder: 'Aura flamejante protetora, escudo térmico e golpes luminosos de calor.'
  },
  vento: {
    nome: 'Magicarron Ciclone 🌪️',
    cor: 'Prata Celeste',
    ingrediente: 'Suspiro de Nuvem & Limão Siciliano',
    poder: 'Planagem aérea supersônica, correntes de ar cortantes e esquiva instantânea.'
  },
  sombras: {
    nome: 'Magicarron Eclipse 🌑',
    cor: 'Índigo Noturno',
    ingrediente: 'Amora da Meia-Noite & Cacau Raro',
    poder: 'Furtividade absoluta nas sombras, visão noturna e deslocamento silencioso.'
  }
};

const CONTAS_PARIS_IA = [
  { nome: 'TVi Paris · Plantão', arroba: '@tvi.paris.oficial', tipo: 'notícia urgente de Paris apresentada por Nadja Chamack' },
  { nome: 'Ladyblog Oficial', arroba: '@ladyblog.alya', tipo: 'post super animado da Alya comentando pistas, heróis e mistérios em Paris' },
  { nome: 'Paris News 24h', arroba: '@parisnews24h', tipo: 'manchete rápida sobre eventos, clima, trânsito ou avistamentos de heróis/vilões em Paris' },
  { nome: 'Viperion Melody FC', arroba: '@viperion.melody.fc', tipo: 'tweet carinhoso de fã-clube elogiando Viperion, Luka e os heróis da equipe' },
  { nome: 'Fofocas de Paris', arroba: '@fofocas.paris.rp', tipo: 'fofoca misteriosa estilo Gossip Girl sobre romances, segredos ou cenas na escola e em Paris' },
  { nome: 'Agência Agreste', arroba: '@agreste.fashion', tipo: 'anúncio sofisticado de moda, desfile ou festa VIP em Paris' },
  { nome: 'Fã Clube Ladybug & Chat', arroba: '@ladynoir.paris.fc', tipo: 'post empolgado de fãs comentando a última aparição dos heróis' }
];

const ALL_V20_COMMANDS = [
  // Sugestões Amelia & Yuuh
  'magicarrons', 'darmagicarron', 'evoluirpoder', 'meusmagicarrons',
  'kwagatama', 'falarportadores', 'portadoresantigos',
  'amokizar', 'sentimonstro', 'destruiramok',
  'renunciar', 'renunciarmiraculous',
  'talisma', 'talismamagico', 'miraculousladybug',
  'addevento', 'fixarevento', 'verevento', 'marcarevento', 'resumiria',
  'rankinginativos', 'maisoffline', 'tempooffline',
  // Akumas S6+ e OC IA
  'akumas6', 'akumaoc', 'listaakumas6',
  // IA de Imagem
  'imaginar', 'gerarimg', 'desenhar', 'criarimagem', 'arteia',
  // Templates de Prints Realistas de Apps
  'tweet', 'printx', 'xpost',
  'instapost', 'postig', 'printig',
  'instastory', 'story', 'storyig',
  'printdm', 'dmfake', 'dm',
  'printperfilig', 'perfilig',
  'plantaoparis', 'printnoticias',
  // Auto-Post & Notícias Paris IA
  'autopost', 'autopoststatus', 'noticiasparis', 'tweetia', 'postia', 'fofocaparis', 'ladyblogia',
  // Vínculo e Relação com o Kwami
  'carinhokwami', 'brincarkwami', 'treinarkwami', 'musicaokwami', 'passearkwami',
  'conversinha', 'presentekwami', 'vinculo', 'meuvinculo', 'comidakwami', 'alimentarkwami2'
];

function normJid(jid) {
  const s = String(jid || '').trim();
  if (!s) return '';
  const [u, d] = s.split('@');
  const b = (u || '').split(':')[0];
  return d ? `${b}@${d}` : b;
}

function soNumeros(jid) {
  return String(jid || '').split('@')[0].split(':')[0].replace(/\D/g, '');
}

async function verificarAdminV20(sock, from, sender, msg) {
  if (!from.endsWith('@g.us')) return true;
  if (msg.key?.fromMe) return true;
  try {
    const meta = await sock.groupMetadata(from);
    const sNum = soNumeros(sender);
    const sPn = soNumeros(msg.key?.participantPn || '');
    return (meta?.participants || []).some(p => {
      if (p.admin !== 'admin' && p.admin !== 'superadmin') return false;
      const ids = [p.id, p.lid, p.phoneNumber].filter(Boolean);
      if (ids.includes(sender)) return true;
      const nums = ids.map(soNumeros).filter(Boolean);
      return (sNum && nums.includes(sNum)) || (sPn && nums.includes(sPn));
    });
  } catch {
    return false;
  }
}

function desembrulhar(raw) {
  let m = raw;
  if (!m) return null;
  if (m.ephemeralMessage?.message) m = m.ephemeralMessage.message;
  if (m.viewOnceMessage?.message) m = m.viewOnceMessage.message;
  if (m.viewOnceMessageV2?.message) m = m.viewOnceMessageV2.message;
  return m;
}

async function baixarImagemOpcional(msg) {
  const m = desembrulhar(msg.message);
  const quoted = desembrulhar(m?.extendedTextMessage?.contextInfo?.quotedMessage);
  for (const f of [m, quoted].filter(Boolean)) {
    if (f.imageMessage) {
      const stream = await downloadContentFromMessage(f.imageMessage, 'image');
      let buf = Buffer.from([]);
      for await (const c of stream) buf = Buffer.concat([buf, c]);
      return buf;
    }
  }
  return null;
}

function getIdentidadeGrupo(chatJid, userId) {
  const db = loadDB('identidades_por_grupo', {});
  const g = db[chatJid] || {};
  return g[userId] || g[normJid(userId)] || Object.values(g).find(x => soNumeros(x.id) && soNumeros(x.id) === soNumeros(userId)) || null;
}

function getVinculoKwami(chatJid, userId) {
  const db = loadDB('kwami_vinculos_v20', {});
  const k = normJid(userId);
  if (!db[chatJid]) db[chatJid] = {};
  if (!db[chatJid][k]) {
    db[chatJid][k] = {
      vinculo: 20,
      fome: 80,
      humor: 'feliz',
      poderesEvoluidos: [],
      kwagatama: false,
      interacoes: 0,
      ultimoCarinhoTs: 0
    };
    saveDB('kwami_vinculos_v20', db);
  }
  return { db, k, st: db[chatJid][k] };
}

function alterarVinculoKwami(chatJid, userId, delta, { fomeDelta = 0, humor = null } = {}) {
  const { db, k, st } = getVinculoKwami(chatJid, userId);
  const antes = st.vinculo;
  st.vinculo = Math.max(0, Math.min(100, (st.vinculo || 0) + delta));
  if (fomeDelta) st.fome = Math.max(0, Math.min(100, (st.fome ?? 80) + fomeDelta));
  if (humor) st.humor = humor;
  st.interacoes = (st.interacoes || 0) + 1;
  db[chatJid][k] = st;
  saveDB('kwami_vinculos_v20', db);
  return { st, antes, mudou: st.vinculo - antes };
}

// =========================================================================
// AUTO-POST IA PARA GRUPOS DE INSTAGRAM / TWITTER RP
// =========================================================================
const contadorAutoPost = new Map();

async function processarAutoPostParis(sock, from, msg, texto) {
  if (!from || !from.endsWith('@g.us')) return false;
  const cfg = loadDB('autopost_paris', {});
  if (!cfg[from]?.ativo) return false;

  const n = (contadorAutoPost.get(from) || 0) + 1;
  const freq = cfg[from].intervalo || 16;
  if (n < freq) {
    contadorAutoPost.set(from, n);
    return false;
  }
  contadorAutoPost.set(from, 0);

  const conta = escolher(CONTAS_PARIS_IA);
  const textoPost = await gerarTextoIA(
    `Escreva um tweet super natural e criativo em português do Brasil (máximo 195 caracteres, inclua 1 ou 2 hashtags de Miraculous/Paris) para a conta "${conta.nome}" (${conta.arroba}), cujo perfil é: ${conta.tipo}.`,
    `Contexto recente do grupo de RPG: "${String(texto || 'movimentação em Paris').slice(0, 90)}". Crie uma postagem inédita!`,
    { chaveAntiRep: `autopost_${from}`, maxChars: 240 }
  ) || `🚨 Movimento incomum perto da Torre Eiffel há poucos minutos! Os heróis já estão de olho em tudo! #ParisNews #Miraculous`;

  const placa =
    `╭─ ୨ৎ 📱 ${aplicarFonte(conta.nome, 'boldScript')} ✦\n` +
    `│ ༄° _${paraSmallCaps(conta.arroba)}_ °༄\n` +
    `│\n` +
    `│ “ ${textoPost} ”\n` +
    `╰─ 𓂃 ࣪˖ ✦ ━━ ∞ ━━ ✦ ˖ ࣪ 𓂃 ─╯\n` +
    `  (✧ω✧)  _Auto-Post Paris · !autopost off para pausar_`;

  try {
    const png = await gerarPrintTweet({
      nome: conta.nome,
      arroba: conta.arroba,
      texto: textoPost,
      local: 'Paris, França'
    });
    if (png) {
      await sock.sendMessage(from, { image: png, caption: placa });
      return true;
    }
  } catch {}
  await sock.sendMessage(from, { text: placa });
  return true;
}

// =========================================================================
// HANDLER PRINCIPAL v20 SUPREMO
// =========================================================================
async function handleV20Supremo(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;

  // Suporte nativo para comando com hífen colado: !akumaoc-chuva, !akumaoc-espacial, etc.
  let cmdEfetivo = cmd;
  let temaColado = '';
  if (cmd.startsWith('akumaoc-')) {
    cmdEfetivo = 'akumaoc';
    temaColado = cmd.slice('akumaoc-'.length).replace(/-/g, ' ').trim();
  }

  if (!ALL_V20_COMMANDS.includes(cmdEfetivo)) return false;

  const textoArg = (temaColado ? `${temaColado} ${args.join(' ')}` : args.join(' ')).trim();
  const m = desembrulhar(msg.message);
  const mentioned = m?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
    || m?.extendedTextMessage?.contextInfo?.participant
    || null;

  // =======================================================================
  // 1. ADICIONAR EVENTO (ADM) — FORMATA, MARCA TODOS, FIXA E MARCA PONTO DO RESUMO!
  // =======================================================================
  if (cmdEfetivo === 'addevento' || cmdEfetivo === 'fixarevento') {
    const ehAdm = await verificarAdminV20(sock, from, sender, msg);
    if (!ehAdm) {
      await sock.sendMessage(from, {
        text: decorarNatal('Acesso Restrito · ADMs', '◈ Apenas *administradores* podem publicar e fixar eventos oficiais!')
      }, { quoted: msg });
      return true;
    }
    if (!textoArg) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Adicionar Evento Oficial',
          '◈ Digite o texto do evento após o comando!\n' +
          '› Exemplo: *!addevento Baile de Máscaras no Grand Palais! Todos os heróis e civis foram convidados...*\n\n' +
          '✦ O bot formata bonito, *marca TODOS*, *fixa* a mensagem e marca o início do cenário para o *!resumir*!'
        )
      }, { quoted: msg });
      return true;
    }

    let mentions = [];
    if (from.endsWith('@g.us')) {
      try {
        const meta = await sock.groupMetadata(from);
        mentions = (meta?.participants || []).map(p => p.id);
      } catch {}
    }

    const evDb = loadDB('eventos_cenario_v20', {});
    evDb[from] = {
      titulo: textoArg.split('\n')[0].slice(0, 80),
      texto: textoArg,
      autor: pushName,
      ts: Date.now()
    };
    saveDB('eventos_cenario_v20', evDb);

    const textoFormatado = decorarNatal(
      'EVENTO OFICIAL · CENÁRIO ATIVO',
      `✦ *Publicado por:* ${pushName}\n` +
      `◈ *Início:* ${new Date().toLocaleString('pt-BR')}\n\n` +
      `╭─ ୨ৎ 𓂃 ࣪˖ ✦ ${estilizarBoldItalic('Descrição do Evento')} ✦\n` +
      `${textoArg}\n` +
      `╰─ 𓂃 ࣪˖ ◈ ━━ ∞ ━━ ◈ ─╯\n\n` +
      `» _Marco de cenário ativado! Todas as plaquinhas enviadas a partir de agora serão resumidas pela IA no *!resumir* ou *!resumiria*!_`
    );

    const enviado = await sock.sendMessage(from, { text: textoFormatado, mentions });
    if (enviado?.key) {
      try {
        await sock.sendMessage(from, { pin: { type: 1, time: 604800, key: enviado.key } });
      } catch {}
    }
    return true;
  }

  if (cmdEfetivo === 'verevento') {
    const evDb = loadDB('eventos_cenario_v20', {});
    const ev = evDb[from];
    if (!ev) {
      await sock.sendMessage(from, { text: decorarNatal('Evento Atual', '◈ Nenhum evento marcado ainda neste grupo! Um ADM pode usar *!addevento <texto>*.') }, { quoted: msg });
      return true;
    }
    await sock.sendMessage(from, {
      text: decorarNatal('Evento / Cenário Ativo', `✦ *Criado por:* ${ev.autor}\n◈ *Desde:* ${new Date(ev.ts).toLocaleString('pt-BR')}\n\n${ev.texto}`)
    }, { quoted: msg });
    return true;
  }

  if (cmdEfetivo === 'marcarevento') {
    const evDb = loadDB('eventos_cenario_v20', {});
    const titulo = textoArg || 'Nova Cena de RPG';
    evDb[from] = { titulo: titulo.slice(0, 80), texto: titulo, autor: pushName, ts: Date.now() };
    saveDB('eventos_cenario_v20', evDb);
    await sock.sendMessage(from, {
      text: decorarNatal('Ponto de Cenário Marcado!', `✦ Cenário iniciado: *${evDb[from].titulo}*\n› Agora o comando *!resumir* / *!resumiria* vai ler todas as plaquinhas a partir daqui e explicar exatamente onde todos estão!`)
    }, { quoted: msg });
    return true;
  }

  // =======================================================================
  // 2. RESUMIR COM IA (A PARTIR DO EVENTO/CENÁRIO + ONDE ESTÃO AGORA!)
  // =======================================================================
  if (cmdEfetivo === 'resumiria') {
    const placasDb = loadDB('rpg_plaquinhas_log', {});
    const evDb = loadDB('eventos_cenario_v20', {});
    const evAtual = evDb[from] || null;
    let lista = placasDb[from] || [];

    if (evAtual?.ts) {
      const desdeEvento = lista.filter(p => (p.ts || 0) >= evAtual.ts);
      if (desdeEvento.length > 0) lista = desdeEvento;
    }

    if (!lista.length) {
      await sock.sendMessage(from, {
        text: decorarNatal('Resumo IA · Sem Plaquinhas', '◈ Ainda não há plaquinhas registradas desde o início do cenário!\n› Assim que o pessoal mandar plaquinhas (Ação / Fala / Pensamento), use *!resumir* ou *!resumiria*.')
      }, { quoted: msg });
      return true;
    }

    const qtd = Math.max(5, Math.min(50, parseInt(args[0], 10) || 35));
    const recorte = lista.slice(-qtd);
    const bruto = recorte.map((p, i) => `${i + 1}. [${p.hora}] ${p.personagem} (${p.autor}) -> Ação: ${p.acao || '-'} | Fala: ${p.fala || '-'}`).join('\n');

    const sysPrompt =
      `Você é o narrador-resumidor oficial de um grupo de RPG de Miraculous no WhatsApp.\n` +
      `Leia TODAS as plaquinhas abaixo (ignorando papo paralelo) e escreva um resumo completo, fluido e super bem organizado em português do Brasil com 4 blocos claros:\n` +
      `1) *O Que Aconteceu na Cena* (resumo cronológico claro dos fatos principais)\n` +
      `2) *Onde Estão Agora & Situação Atual* (diga EXATAMENTE o local atual, quem está com quem e o que acabou de acontecer no último turno)\n` +
      `3) *Personagens em Cena* (lista rápida de quem participou e o estado de cada um)\n` +
      `4) *Gancho para Entrar* (1 frase dizendo como alguém que chegou agora pode entrar na cena sem se perder).`;

    const resumoIA = await gerarTextoIA(
      sysPrompt,
      `Cenário/Evento inicial: ${evAtual ? evAtual.texto : 'Cena livre em Paris'}\n\nPlaquinhas registradas (${recorte.length}):\n${bruto}`,
      { maxChars: 1800 }
    );

    const ultima = recorte[recorte.length - 1];
    const fallbackTexto =
      `✦ *Cenário:* ${evAtual?.titulo || 'Cena Atual'}\n` +
      `◈ *Resumo das últimas ${recorte.length} plaquinhas:*\n` +
      recorte.slice(-10).map((p, i) => `${i + 1}. *${p.personagem}*: ${p.acao}${p.fala ? ` — “${p.fala}”` : ''}`).join('\n') +
      `\n\n📍 *Última atualização (${ultima.hora}):* *${ultima.personagem}* — ${ultima.acao}`;

    await sock.sendMessage(from, {
      text: decorarNatal(
        `Resumo IA do RPG · ${evAtual?.titulo || 'Cena Atual'}`,
        (resumoIA || fallbackTexto) + `\n\n› _Analisadas ${recorte.length} plaquinhas · Novo cenário: !addevento ou !marcarevento_`
      )
    }, { quoted: msg });
    return true;
  }

  // =======================================================================
  // 3. RANKING DE QUEM ESTÁ MAIS TEMPO OFFLINE (Sugestão da Amelia!)
  // =======================================================================
  if (['rankinginativos', 'maisoffline', 'tempooffline'].includes(cmdEfetivo)) {
    if (!from.endsWith('@g.us')) {
      await sock.sendMessage(from, { text: decorarNatal('Análise de Offline', '◈ Use este comando dentro de um grupo!') }, { quoted: msg });
      return true;
    }
    const dbAll = loadDB('level_por_grupo', {});
    const g = dbAll[from] || {};
    let participantes = [];
    try {
      const meta = await sock.groupMetadata(from);
      participantes = meta?.participants || [];
    } catch {}

    const agora = Date.now();
    const botNum = soNumeros(sock.user?.id || '');
    const botLid = soNumeros(sock.user?.lid || '');
    const comRegistro = [];
    const nuncaFalaram = [];

    for (const p of participantes) {
      const pNum = soNumeros(p.phoneNumber || p.id);
      const pLid = soNumeros(p.lid || p.id);
      if ((botNum && (pNum === botNum || pLid === botNum)) || (botLid && (pLid === botLid || pNum === botLid))) continue;

      let reg = g[p.id] || g[normJid(p.id)] || (p.lid && g[normJid(p.lid)]) || (p.phoneNumber && g[normJid(p.phoneNumber)]);
      if (!reg) {
        reg = Object.values(g).find(r => {
          const rn = soNumeros(r.id);
          const ra = soNumeros(r.altId || '');
          return (pNum && (rn === pNum || ra === pNum)) || (pLid && (rn === pLid || ra === pLid));
        });
      }

      if (reg?.ultimaMsgTs) {
        comRegistro.push({
          id: p.id,
          diff: agora - reg.ultimaMsgTs,
          msgs: reg.msgs || 1,
          ultimaTxt: reg.ultimaMsgTexto || '[Mensagem]'
        });
      } else {
        nuncaFalaram.push(p.id);
      }
    }

    comRegistro.sort((a, b) => b.diff - a.diff);
    const fmt = (ms) => {
      const h = Math.floor(ms / 3600000);
      const d = Math.floor(h / 24);
      const hr = h % 24;
      const mn = Math.floor((ms % 3600000) / 60000);
      if (d > 0) return `${d}d ${hr}h`;
      if (h > 0) return `${h}h ${mn}min`;
      return `${mn}min`;
    };

    const top = comRegistro.slice(0, 15);
    const mentions = [...top.map(x => x.id), ...nuncaFalaram.slice(0, 10)];
    const linhas = top.length
      ? top.map((x, i) => `${i + 1}. ⏳ @${x.id.split('@')[0]} — *${fmt(x.diff)} offline* _(${x.msgs} msgs)_`).join('\n')
      : '◈ Nenhum histórico suficiente ainda.';

    const blocoNunca = nuncaFalaram.length
      ? `\n\n👻 *Sem nenhuma mensagem registrada (${nuncaFalaram.length}):*\n` + nuncaFalaram.slice(0, 10).map(id => `› @${id.split('@')[0]}`).join('\n')
      : '';

    await sock.sendMessage(from, {
      text: decorarNatal(
        'Análise · Mais Tempo Offline',
        `✦ *Ranking de ausência em tempo real:*\n\n${linhas}${blocoNunca}\n\n› Use *!inativos 2* para listar quem passou de 2 dias sem falar!`
      ),
      mentions
    }, { quoted: msg });
    return true;
  }

  // =======================================================================
  // 4. MAGICARRONS & EVOLUÇÃO DE PODERES (Sugestão da Yuuh!)
  // =======================================================================
  if (['magicarrons', 'darmagicarron', 'evoluirpoder', 'meusmagicarrons'].includes(cmdEfetivo)) {
    const { st } = getVinculoKwami(from, sender);
    const ident = getIdentidadeGrupo(from, sender);
    const kw = ident?.kwamiId ? KWAMI_BY_ID.get(ident.kwamiId) : null;

    if (cmdEfetivo === 'meusmagicarrons') {
      const lista = st.poderesEvoluidos?.length
        ? st.poderesEvoluidos.map(k => `✦ *${MAGICARRONS[k]?.nome || k}* — _${MAGICARRONS[k]?.poder || ''}_`).join('\n')
        : '◈ Você ainda não desbloqueou nenhuma evolução! Use *!magicarrons* para escolher.';
      await sock.sendMessage(from, { text: decorarNatal('Seus Poderes Evoluídos', lista) }, { quoted: msg });
      return true;
    }

    const tipo = (args[0] || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (!MAGICARRONS[tipo]) {
      const opcoes = Object.entries(MAGICARRONS)
        .map(([k, v]) => `🧁 *!darmagicarron ${k}* — *${v.nome}*\n   └ _${v.poder}_`)
        .join('\n\n');
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Magicarrons · Evolução de Poderes',
          `✦ Entregue um Magicarron ao seu Kwami para desbloquear uma evolução elemental e ganhar *+8% de vínculo*!\n\n${opcoes}`
        )
      }, { quoted: msg });
      return true;
    }

    const mag = MAGICARRONS[tipo];
    const { st: novoSt } = alterarVinculoKwami(from, sender, 8, { fomeDelta: 25, humor: 'eufórico' });
    if (!novoSt.poderesEvoluidos.includes(tipo)) {
      const db = loadDB('kwami_vinculos_v20', {});
      db[from][normJid(sender)].poderesEvoluidos.push(tipo);
      saveDB('kwami_vinculos_v20', db);
    }

    const kwNome = kw?.nome || 'Seu Kwami';
    const placa = montarPlacaSimih({
      cabecalho: `🧁 ${aplicarFonte('Evolução de Poderes', 'boldScript')} · ${mag.nome}`,
      subtitulo: `Portador: ${pushName} · Vínculo: ${novoSt.vinculo}%`,
      citacao: 'Com a energia do Magicarron, nosso poder desperta em uma nova forma!',
      simbolosLinha: '🧁 ✨ 🦋 ⚡',
      ornamento: '୨ৎ',
      iconeAcao: '✨',
      iconeFala: '💬',
      iconePos: '⚡',
      iconePens: '💭',
      acao: `${kwNome} pega o *${mag.nome}* (${mag.cor}) com as mãozinhas, dá uma mordida deliciosa e seu corpo inteiro irradia partículas mágicas`,
      fala: `Nossa, ${pushName}!! Esse sabor de ${mag.ingrediente} é incrível! Sinto meu poder evoluindo — agora você desbloqueou o modo *${tipo.toUpperCase()}*!`,
      posFala: `A energia do Miraculous se expande concedendo: ${mag.poder}`,
      pensamento: `Com esse vínculo (${novoSt.vinculo}%), estamos prontos para qualquer batalha em Paris`,
      rodape: `Vínculo: ${barraProgresso(novoSt.vinculo, 100, 10)}`
    });

    if (kw) await enviarComMidiaKwami(sock, from, msg, kw.id, placa);
    else await sock.sendMessage(from, { text: placa }, { quoted: msg });
    return true;
  }

  // =======================================================================
  // 5. KWAGATAMA (100% DE VÍNCULO) + ANTIGOS PORTADORES (Sugestão da Yuuh!)
  // =======================================================================
  if (cmdEfetivo === 'kwagatama') {
    const { db, k, st } = getVinculoKwami(from, sender);
    const ident = getIdentidadeGrupo(from, sender);
    const kw = ident?.kwamiId ? KWAMI_BY_ID.get(ident.kwamiId) : null;
    const kwNome = kw?.nome || 'Seu Kwami';

    if ((st.vinculo || 0) < 100) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Kwagatama · Vínculo Necessário: 100%',
          `◈ Seu vínculo atual com *${kwNome}* é *${st.vinculo}%*.\n` +
          `${barraProgresso(st.vinculo, 100, 10)}\n\n` +
          `✦ O ritual do *Kwagatama* só fica disponível quando você atinge *100% de vínculo* com seu Kwami!\n\n` +
          `› *Como aumentar o vínculo:*\n` +
          `• Converse com carinho com seu Kwami (a IA avalia seu tom!)\n` +
          `• *!carinhokwami* · *!brincarkwami* · *!treinarkwami*\n` +
          `• *!musicaokwami* · *!passearkwami* · *!comidakwami*\n` +
          `• *!darmagicarron <tipo>*`
        )
      }, { quoted: msg });
      return true;
    }

    st.kwagatama = true;
    db[from][k] = st;
    saveDB('kwami_vinculos_v20', db);

    const placa = montarPlacaSimih({
      cabecalho: `🔮 ${aplicarFonte('Ritual do Kwagatama', 'boldScript')} ✦`,
      subtitulo: `Vínculo Máximo 100% · ${kwNome} & ${pushName}`,
      citacao: 'Um presente raro que une todos os portadores através dos séculos.',
      simbolosLinha: '🔮 ✦ 💫 ∞',
      ornamento: '୨ৎ',
      iconeAcao: '🔮',
      iconeFala: '✨',
      iconePos: '💫',
      iconePens: '💭',
      acao: `${kwNome} fecha os olhos em silêncio solene, executa um movimento ritualístico rápido girando em espiral de luz pura e, concentrando sua energia mágica no peito, invoca um *Kwagatama* cintilante que pousa suavemente nas mãos de ${pushName}`,
      fala: `${pushName}... você conquistou 100% do meu coração e da minha confiança! Este é o meu *Kwagatama*. Ele é o símbolo eterno da nossa amizade — e agora permite que você *se comunique com os antigos portadores* do nosso Miraculous sempre que precisar de orientação!`,
      posFala: `O amuleto pulsa com uma aura ancestral e ecos luminosos de heróis de outras épocas surgem brevemente ao redor`,
      pensamento: `Em milhares de anos, poucos portadores mereceram receber um Kwagatama como você`,
      rodape: `Desbloqueado! Use !falarportadores <pergunta> para invocar os antigos portadores!`
    });

    if (kw) await enviarComMidiaKwami(sock, from, msg, kw.id, placa);
    else await sock.sendMessage(from, { text: placa }, { quoted: msg });
    return true;
  }

  if (cmdEfetivo === 'falarportadores' || cmdEfetivo === 'portadoresantigos') {
    const { st } = getVinculoKwami(from, sender);
    if (!st.kwagatama) {
      await sock.sendMessage(from, {
        text: decorarNatal('Antigos Portadores', '◈ Você precisa primeiro receber o *!kwagatama* (ao chegar em 100% de vínculo com seu Kwami) para se comunicar com os antigos portadores!')
      }, { quoted: msg });
      return true;
    }
    const ident = getIdentidadeGrupo(from, sender);
    const miraNome = ident?.miraculous || 'Miraculous';
    const pergunta = textoArg || 'Preciso de um conselho sábio para proteger Paris.';
    const falaAncestral = await gerarTextoIA(
      `Você é o espírito luminoso de um Antigo Portador do Miraculous de ${miraNome} (séculos atrás), invocado pelo ritual do Kwagatama. Fale em português poético, respeitoso e marcante (3 a 4 frases).`,
      `O portador atual ${pushName} pergunta através do Kwagatama: "${pergunta}"`,
      { chaveAntiRep: `ancestral_${sender}` }
    ) || `As memórias do passado ecoam pelo Kwagatama, ${pushName}: o verdadeiro poder do ${miraNome} não está na força, mas na harmonia com o seu Kwami.`;

    await sock.sendMessage(from, {
      text: decorarNatal(
        `Ecos do Kwagatama · Antigos Portadores (${miraNome})`,
        `🔮 _Seu Kwagatama brilha intensamente e uma silhueta etérea de um antigo guardião responde..._\n\n«♪ “ ${falaAncestral} ” ♪»`
      )
    }, { quoted: msg });
    return true;
  }

  // =======================================================================
  // 6. AMOKIZAR / SENTIMONSTRO (Sugestão da Yuuh!)
  // =======================================================================
  if (cmdEfetivo === 'amokizar' || cmdEfetivo === 'sentimonstro') {
    const [objRaw, emoRaw] = textoArg.split('|').map(s => (s || '').trim());
    const objeto = objRaw || 'Pingente de Safira';
    const emocao = emoRaw || 'vontade inabalável de proteger';
    const criadoIA = await gerarTextoIA(
      'Crie um Sentimonstro original do universo Miraculous (em português do Brasil, formato organizado e curto com: Nome do Sentimonstro, Aparência, Poder Principal e Fraqueza/Objeto do Amok).',
      `Objeto amokizado: ${objeto}. Emoção: ${emocao}. Criador: ${pushName}.`,
      { chaveAntiRep: `amok_${from}` }
    ) || `🦚 *Sentimonstro:* Sentinela de Pluma\n◈ *Aparência:* Criatura majestosa azul-pavão moldada por _${emocao}_\n⚡ *Poder:* Invoca escudos de cristal e penas cortantes\n🪶 *Objeto do Amok:* ${objeto}`;

    const placa = montarPlacaSimih({
      cabecalho: `🪶 ${aplicarFonte('Amokização · Pavão', 'boldScript')} 🦚`,
      subtitulo: `Criador: ${pushName} · Objeto: ${objeto}`,
      citacao: 'Voe, meu pequeno Amok, e dê forma a essa emoção!',
      simbolosLinha: '🪶 🦚 💙 ✨',
      acao: `${pushName} retira uma pena do leque do Pavão, a energiza em azul-cobalto brilhante e a envia flutuando até penetrar em *${objeto}*`,
      fala: `Que o sentimento de *${emocao}* ganhe vida agora! Eu te nomeio meu Sentimonstro!`,
      posFala: `Uma névoa azul-safira explode ao redor de *${objeto}*, materializando a criatura sob controle do portador`,
      pensamento: `Enquanto o objeto do Amok estiver intacto, essa criação me obedecerá`
    });

    await sock.sendMessage(from, { text: `${placa}\n\n${decorarNatal('Ficha do Sentimonstro', criadoIA)}` }, { quoted: msg });
    return true;
  }

  if (cmdEfetivo === 'destruiramok') {
    await sock.sendMessage(from, {
      text: decorarNatal('Amok Libertado 🪶✨', `✦ *${pushName}* estala os dedos (ou quebra o objeto amokizado) — o Sentimonstro se desfaz suavemente em penas azuis cintilantes e o Amok é purificado!`)
    }, { quoted: msg });
    return true;
  }

  // =======================================================================
  // 7. RENUNCIAR MIRACULOUS @membro (Mensagem exata pedida pela Yuuh!)
  // =======================================================================
  if (cmdEfetivo === 'renunciar' || cmdEfetivo === 'renunciarmiraculous') {
    if (!mentioned) {
      await sock.sendMessage(from, {
        text: decorarNatal('Renunciar Miraculous', '◈ Marque quem vai receber o seu Miraculous!\n› Exemplo: *!renunciar @membro* ou *!renunciarmiraculous @membro*')
      }, { quoted: msg });
      return true;
    }

    const db = loadDB('identidades_por_grupo', {});
    if (!db[from]) db[from] = {};
    const ident = getIdentidadeGrupo(from, sender);
    const kwNome = ident?.kwamiNome || 'Kwami';
    const miraNome = ident?.miraculous || 'Miraculous';

    if (ident) {
      // Remove do antigo portador e transfere para o novo!
      for (const key of Object.keys(db[from])) {
        if (key === sender || key === normJid(sender) || (soNumeros(key) && soNumeros(key) === soNumeros(sender))) {
          delete db[from][key];
        }
      }
      db[from][mentioned] = {
        ...ident,
        id: mentioned,
        portadorAnterior: sender,
        transferidoEm: Date.now()
      };
      saveDB('identidades_por_grupo', db);
    }

    const msgRenuncia = decorarNatal(
      'Renúncia Oficial de Miraculous ✦',
      `«♪ _Com uma luz suave envolvendo a joia de ${miraNome}, o antigo vínculo se encerra em respeito..._ ♪»\n\n` +
      `💬 *“${kwNome}, eu renuncio a você e entrego a minha missão de portador a @${mentioned.split('@')[0]}.”*\n\n` +
      `✦ A joia brilha intensamente e ${kwNome} flutua em direção a @${mentioned.split('@')[0]}, reconhecendo seu novo(a) portador(a)!`
    );

    if (ident?.kwamiId) {
      await sock.sendMessage(from, { text: msgRenuncia, mentions: [sender, mentioned] }, { quoted: msg });
    } else {
      await sock.sendMessage(from, { text: msgRenuncia, mentions: [sender, mentioned] }, { quoted: msg });
    }
    return true;
  }

  // =======================================================================
  // 8. TALISMÃ MÁGICO & MIRACULOUS LADYBUG (Sugestões da Yuuh!)
  // =======================================================================
  if (cmdEfetivo === 'talisma' || cmdEfetivo === 'talismamagico') {
    const situacao = textoArg || 'enfrentar um akumatizado perigoso em Paris';
    const itemIA = await gerarTextoIA(
      'Você é o poder do Talismã Mágico (Lucky Charm) da Ladybug. Crie 1 objeto inusitado com estampa vermelha de bolinhas pretas + a visão estratégica criativa (em 2 linhas) de como usar esse objeto para vencer a cena.',
      `Situação da cena: ${situacao}`,
      { chaveAntiRep: `talisma_${from}`, maxChars: 420 }
    ) || `🐞 *Objeto invocado:* Um Espelho Dobrável com bolinhas pretas!\n✧ *Visão Estratégica:* Reflita a luz solar direto nos olhos do vilão para abrir brecha e quebrar o objeto akumatizado!`;

    const placa = montarPlacaSimih({
      cabecalho: `🐞 ${aplicarFonte('Talismã Mágico!!', 'boldScript')} ✨`,
      subtitulo: `Poder da Criação · ${pushName}`,
      citacao: 'A criatividade sempre encontra a saída perfeita!',
      simbolosLinha: '🐞 ❤️ ✨ 🎯',
      acao: `${pushName} gira o ioiô mágico e o lança ao céu — uma espiral brilhante de joaninhas vermelhas materializa um objeto misterioso em suas mãos`,
      fala: `Talismã Mágico!! Hmm... o que eu vou fazer com isso? Espera... já tive uma ideia!`,
      posFala: `Os pontos de destaque brilham em vermelho na visão tática de ${pushName}, revelando o plano perfeito`,
      pensamento: `Cada detalhe desse objeto existe por um motivo`
    });
    await sock.sendMessage(from, { text: `${placa}\n\n${decorarNatal('Objeto do Talismã Mágico', itemIA)}` }, { quoted: msg });
    return true;
  }

  if (cmdEfetivo === 'miraculousladybug') {
    const placa = montarPlacaSimih({
      cabecalho: `🐞 ${aplicarFonte('MIRACULOUS LADYBUG!!', 'boldScript')} 🌸`,
      subtitulo: `Restauração Total de Paris · ${pushName}`,
      citacao: 'Tudo volta ao seu devido lugar com a magia da Criação!',
      simbolosLinha: '🐞 🌸 ✨ 🗼',
      acao: `${pushName} arremessa o objeto do Talismã Mágico para o alto e ele explode em milhões de joaninhas mágicas luminosas que cruzam o céu de Paris`,
      fala: `MIRACULOUS LADYBUG!!`,
      posFala: `As ondas de luz restauram prédios destruídos, curam feridos, apagam os danos da batalha e devolvem a paz completa ao cenário`,
      pensamento: `Mais um dia salvo — zerou!`
    });
    await sock.sendMessage(from, { text: placa }, { quoted: msg });
    return true;
  }

  // =======================================================================
  // 9. AKUMATIZADOS 6ª TEMPORADA+ E AKUMA OC COM IA (!akumaoc-chuva)
  // =======================================================================
  if (cmdEfetivo === 'listaakumas6') {
    const lista = akumasS6.map((a, i) => `${i + 1}. ${a.icone} *${a.nome}* — _${a.local}_`).join('\n');
    await sock.sendMessage(from, {
      text: decorarNatal('Vilões da 6ª Temporada+ (Chrysalis)', `${lista}\n\n› Use *!akumas6* para sortear um ou *!akumaoc-<tema>* (ex: *!akumaoc-chuva*) para gerar um OC inédito com IA!`)
    }, { quoted: msg });
    return true;
  }

  if (cmdEfetivo === 'akumas6') {
    const v = textoArg
      ? (akumasS6.find(a => a.nome.toLowerCase().includes(textoArg.toLowerCase())) || escolher(akumasS6))
      : escolher(akumasS6);
    const placa = montarPlacaSimih({
      cabecalho: `${v.icone} ${aplicarFonte(v.nome, 'boldScript')} · ${estilizarBoldItalic('Ultrakuma S6+')}`,
      subtitulo: `${v.temporada} · ${v.local}`,
      citacao: v.citacao,
      simbolosLinha: v.simbolos,
      ornamento: v.ornamento,
      acao: `Um Ultrakuma de Chrysalis pousa em *${v.objeto}* de *${v.civil}*, revelando a silhueta sombria de *${v.nome}* em ${v.local}`,
      fala: `Sim, Chrysalis... ${v.citacao}`,
      posFala: `${v.nome} libera seu poder: ${v.poder}`,
      pensamento: `Os heróis não têm chance contra a nova era de Chrysalis`
    });
    await sock.sendMessage(from, { text: placa }, { quoted: msg });
    return true;
  }

  if (cmdEfetivo === 'akumaoc') {
    const tema = textoArg || escolher(['chuva', 'eclipse', 'música sombria', 'espelhos', 'flores venenosas', 'tempo partido', 'neon', 'estrelas cadentes']);
    const vilao = await gerarAkumatizadoOCIA(tema, pushName);

    const placa = montarPlacaSimih({
      cabecalho: `${vilao.icone} ${aplicarFonte(vilao.nome, 'boldScript')} · ${estilizarBoldItalic('Akumatizado OC (IA)')}`,
      subtitulo: `Tema: ${tema} · ${vilao.local}`,
      citacao: vilao.citacao,
      simbolosLinha: vilao.simbolos,
      ornamento: '୨ৎ',
      acao: `Nas sombras, Chrysalis libera um *Ultrakuma* que pousa em *${vilao.objeto}* de *${vilao.civil}*, dando vida a *${vilao.nome}* (${vilao.visual})`,
      fala: vilao.citacao,
      posFala: `${vilao.nome} ativa seu poder: ${vilao.poder}`,
      pensamento: `Ninguém vai descobrir minha fraqueza: ${vilao.fraqueza}`,
      rodape: `Gerado na hora por IA · Fraqueza: ${vilao.fraqueza}`
    });

    try {
      const img = await gerarImagemIA(
        `Miraculous Ladybug season 6 akumatized supervillain named ${vilao.nome}, theme ${tema}, ${vilao.visual}, glowing purple butterfly emblem on face, dramatic Paris night rooftop background`
      );
      if (img) {
        await sock.sendMessage(from, { image: img, caption: placa }, { quoted: msg });
        return true;
      }
    } catch {}
    await sock.sendMessage(from, { text: placa }, { quoted: msg });
    return true;
  }

  // =======================================================================
  // 10. IA GERADORA DE IMAGENS (!imaginar / !gerarimg / !desenhar)
  // =======================================================================
  if (['imaginar', 'gerarimg', 'desenhar', 'criarimagem', 'arteia'].includes(cmdEfetivo)) {
    if (!textoArg) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          'IA Geradora de Imagens ✨',
          '◈ Descreva o que você quer criar!\n' +
          '› Exemplos:\n' +
          '• *!imaginar Luka tocando guitarra na Torre Eiffel ao pôr do sol estilo anime*\n' +
          '• *!gerarimg Kwami turquesa fofo com notas musicais brilhantes*'
        )
      }, { quoted: msg });
      return true;
    }
    const img = await gerarImagemIA(textoArg);
    if (img) {
      await sock.sendMessage(from, {
        image: img,
        caption: decorarNatal('Arte Criada por IA ✨', `◈ *Prompt:* _${textoArg}_`)
      }, { quoted: msg });
    } else {
      await sock.sendMessage(from, {
        text: decorarNatal('IA de Imagens', '✕ O servidor gratuito de imagens está ocupado agora. Tente novamente em 10 segundos!')
      }, { quoted: msg });
    }
    return true;
  }

  // =======================================================================
  // 11. TEMPLATES REALISTAS DE PRINTS DE APPS (!tweet, !instapost, !story, !printdm, !perfilig, !plantaoparis)
  // =======================================================================
  if (['tweet', 'printx', 'xpost'].includes(cmdEfetivo)) {
    if (!textoArg) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Template Print X / Twitter 𝕏',
          '◈ Envie ou *responda uma foto* (opcional) com:\n' +
          '› *!tweet Nome | @arroba | Texto do tweet | Local (opcional)*\n\n' +
          '✦ Exemplo:\n*!tweet Lila da roçinha | @Lila.rossi.rs | Surpresas que a vida nos dá! Amoo @kyoko.tsurugi | Paris*'
        )
      }, { quoted: msg });
      return true;
    }
    const partes = textoArg.split('|').map(s => s.trim());
    const [nome, arroba, textoTw, local] = partes.length >= 3
      ? partes
      : partes.length === 2
        ? [partes[0], `@${partes[0].toLowerCase().replace(/\s+/g, '.')}`, partes[1], '']
        : [pushName, `@${pushName.toLowerCase().replace(/\s+/g, '.')}`, textoArg, ''];

    const fotoBuf = await baixarImagemOpcional(msg);
    let avUrl = null;
    try { avUrl = await sock.profilePictureUrl(sender, 'image'); } catch {}
    const png = await gerarPrintTweet({ nome, arroba, texto: textoTw, local, fotoBuf, avatarUrl: avUrl });
    if (png) await sock.sendMessage(from, { image: png }, { quoted: msg });
    return true;
  }

  if (['instapost', 'postig', 'printig'].includes(cmdEfetivo)) {
    if (!textoArg) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Template Post do Instagram 📸',
          '◈ Envie ou *responda uma foto* com:\n' +
          '› *!instapost usuario | local | legenda*\n\n' +
          '✦ Exemplo:\n*!instapost theofficialchloebourgeois | Paris, França | Salvando o dia novamente!*'
        )
      }, { quoted: msg });
      return true;
    }
    const partes = textoArg.split('|').map(s => s.trim());
    const [user, local, legenda] = partes.length >= 3
      ? partes
      : partes.length === 2
        ? [partes[0], 'Paris, França', partes[1]]
        : [pushName.toLowerCase().replace(/\s+/g, '.'), 'Paris, França', textoArg];

    const fotoBuf = await baixarImagemOpcional(msg);
    let avUrl = null;
    try { avUrl = await sock.profilePictureUrl(sender, 'image'); } catch {}
    const png = await gerarPrintInstaPost({ username: user, local, legenda, fotoBuf, avatarUrl: avUrl });
    if (png) await sock.sendMessage(from, { image: png }, { quoted: msg });
    return true;
  }

  if (['instastory', 'story', 'storyig'].includes(cmdEfetivo)) {
    const partes = textoArg.split('|').map(s => s.trim());
    const [user, local, legenda] = partes.length >= 3
      ? partes
      : partes.length === 2
        ? [partes[0], 'Torre Eiffel · Paris', partes[1]]
        : [pushName.toLowerCase().replace(/\s+/g, '.'), 'Paris · França', textoArg || 'Olha o que acabou de acontecer aqui! ✨'];

    const fotoBuf = await baixarImagemOpcional(msg);
    let avUrl = null;
    try { avUrl = await sock.profilePictureUrl(sender, 'image'); } catch {}
    const png = await gerarPrintStory({ username: user, local, texto: legenda, fotoBuf, avatarUrl: avUrl });
    if (png) await sock.sendMessage(from, { image: png }, { quoted: msg });
    return true;
  }

  if (['printdm', 'dmfake', 'dm'].includes(cmdEfetivo)) {
    if (!textoArg.includes('|')) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Template Print de DM 💬',
          '◈ Crie um print de conversa DM estilo dark mode:\n' +
          '› *!printdm Nome | @arroba | Mensagem recebida | Sua resposta*\n\n' +
          '✦ Exemplo:\n*!printdm Mamãe querida~ | @Tomoe.tsurugi.0 | Não quero você perto da minha filha! | Tarde demais*'
        )
      }, { quoted: msg });
      return true;
    }
    const [nome, arroba, mEsq, mDir, seguidores] = textoArg.split('|').map(s => (s || '').trim());
    const fotoBuf = await baixarImagemOpcional(msg);
    let avUrl = null;
    try { avUrl = await sock.profilePictureUrl(mentioned || sender, 'image'); } catch {}
    const png = await gerarPrintDM({
      nome: nome || 'Contato',
      arroba: arroba || '@paris.rp',
      msgEsq: mEsq || 'Precisamos conversar agora!',
      msgDir: mDir || 'Tarde demais',
      seguidores: seguidores || '83K Followers',
      avatarBuf: fotoBuf,
      avatarUrl: avUrl
    });
    if (png) await sock.sendMessage(from, { image: png }, { quoted: msg });
    return true;
  }

  if (['printperfilig', 'perfilig'].includes(cmdEfetivo)) {
    const [user, nome, bio, segs] = textoArg.split('|').map(s => (s || '').trim());
    const fotoBuf = await baixarImagemOpcional(msg);
    let avUrl = null;
    try { avUrl = await sock.profilePictureUrl(mentioned || sender, 'image'); } catch {}
    const png = await gerarPrintPerfilIG({
      username: user || pushName,
      nome: nome || pushName,
      bio: bio || 'Personagem oficial da Yang House · Paris ✨',
      seguidores: segs || '24.8K',
      avatarBuf: fotoBuf,
      avatarUrl: avUrl
    });
    if (png) await sock.sendMessage(from, { image: png }, { quoted: msg });
    return true;
  }

  if (['plantaoparis', 'printnoticias'].includes(cmdEfetivo)) {
    const [manchete, sub] = textoArg.split('|').map(s => (s || '').trim());
    const fotoBuf = await baixarImagemOpcional(msg);
    const png = await gerarPrintPlantaoParis({
      manchete: manchete || 'NOVO ALERTA DE ULTRAKUMA EM PARIS!',
      subtitulo: sub || 'Nadja Chamack ao vivo pela TVi Paris — acompanhe a cobertura completa!',
      fotoBuf
    });
    if (png) await sock.sendMessage(from, { image: png }, { quoted: msg });
    return true;
  }

  // =======================================================================
  // 12. AUTO-POST & NOTÍCIAS DE PARIS POR IA
  // =======================================================================
  if (cmdEfetivo === 'autopost' || cmdEfetivo === 'autopoststatus') {
    const cfg = loadDB('autopost_paris', {});
    const modo = (args[0] || '').toLowerCase();
    if (cmdEfetivo === 'autopoststatus' || !modo) {
      const ativo = Boolean(cfg[from]?.ativo);
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Auto-Post Paris (IA de Redes Sociais)',
          `◈ *Status neste grupo:* ${ativo ? `ATIVO ✓ (a cada ${cfg[from].intervalo} msgs)` : 'Desativado'}\n\n` +
          `✦ *Comandos:*\n` +
          `› *!autopost on* — Ativa tweets automáticos de portais, Ladyblog, fã-clubes e fofocas!\n` +
          `› *!autopost on 10* — Posta a cada 10 mensagens\n` +
          `› *!autopost off* — Desativa`
        )
      }, { quoted: msg });
      return true;
    }
    if (modo === 'on' || modo === 'ativar') {
      const intervalo = Math.max(4, Math.min(60, parseInt(args[1], 10) || 16));
      cfg[from] = { ativo: true, intervalo };
      saveDB('autopost_paris', cfg);
      await sock.sendMessage(from, {
        text: decorarNatal('Auto-Post Paris ATIVADO! 📰📱', `✦ Portais de notícias, fã-clubes e fofocas de Paris vão postar automaticamente em plaquinha + print de Tweet a cada *${intervalo} mensagens*!`)
      }, { quoted: msg });
      return true;
    }
    if (modo === 'off' || modo === 'desativar') {
      cfg[from] = { ativo: false };
      saveDB('autopost_paris', cfg);
      await sock.sendMessage(from, { text: decorarNatal('Auto-Post Paris Pausado', '◈ Postagens automáticas desativadas neste grupo.') }, { quoted: msg });
      return true;
    }
  }

  if (['noticiasparis', 'tweetia', 'postia', 'fofocaparis', 'ladyblogia'].includes(cmdEfetivo)) {
    const conta = cmdEfetivo === 'fofocaparis'
      ? CONTAS_PARIS_IA[4]
      : cmdEfetivo === 'ladyblogia'
        ? CONTAS_PARIS_IA[1]
        : cmdEfetivo === 'noticiasparis'
          ? CONTAS_PARIS_IA[0]
          : escolher(CONTAS_PARIS_IA);

    const textoPost = await gerarTextoIA(
      `Crie um post envolvente em português do Brasil (máximo 200 caracteres, com 1 ou 2 hashtags) para "${conta.nome}" (${conta.arroba}), perfil: ${conta.tipo}.`,
      `Tema pedido: ${textoArg || 'últimos acontecimentos em Paris envolvendo heróis, vilões e estudantes'}.`,
      { chaveAntiRep: `postia_${cmdEfetivo}` }
    ) || `🚨 Última hora em Paris! Vários moradores avistaram um brilho misterioso sobre a Torre Eiffel! #ParisNews #Miraculous`;

    const placa =
      `╭─ ୨ৎ 📱 ${aplicarFonte(conta.nome, 'boldScript')} ✦\n` +
      `│ _${conta.arroba}_\n` +
      `│ “ ${textoPost} ”\n` +
      `╰─ 𓂃 ࣪˖ ✦ ━━ ∞ ━━ ✦ ─╯`;

    const png = cmdEfetivo === 'noticiasparis'
      ? await gerarPrintPlantaoParis({ manchete: textoPost.slice(0, 80), subtitulo: `${conta.nome} · Cobertura ao vivo em Paris` })
      : await gerarPrintTweet({ nome: conta.nome, arroba: conta.arroba, texto: textoPost, local: 'Paris, França' });

    if (png) await sock.sendMessage(from, { image: png, caption: placa }, { quoted: msg });
    else await sock.sendMessage(from, { text: placa }, { quoted: msg });
    return true;
  }

  // =======================================================================
  // 13. NOVOS COMANDOS DE VÍNCULO & COMIDA DO KWAMI
  // =======================================================================
  const ACOES_VINCULO = {
    carinhokwami:  { delta: 6, fome: 0,  tit: 'Carinho no Kwami',      desc: 'faz um cafuné suave na cabecinha do Kwami, que ronrona feliz flutuando ao seu redor' },
    brincarkwami:  { delta: 5, fome: -5, tit: 'Brincadeira com Kwami', desc: 'brinca de esconde-esconde e acrobacias no ar com o Kwami, arrancando risadinhas mágicas' },
    treinarkwami:  { delta: 7, fome: -8, tit: 'Treino de Sintonia',    desc: 'treina sincronia de transformação e controle do poder junto com o Kwami' },
    musicaokwami:  { delta: 6, fome: 0,  tit: 'Melodia para o Kwami',  desc: 'toca uma melodia calma dedicada ao Kwami, fortalecendo a harmonia entre vocês' },
    passearkwami:  { delta: 5, fome: -4, tit: 'Passeio por Paris',     desc: 'leva o Kwami escondidinho no bolso para ver o pôr do sol no Rio Sena' },
    conversinha:   { delta: 4, fome: 0,  tit: 'Papo Sincero',          desc: 'abre o coração em uma conversa profunda e acolhedora com o Kwami' },
    presentekwami: { delta: 8, fome: 10, tit: 'Presente Especial',     desc: 'entrega uma caixinha surpresa com lacinho feita especialmente para o Kwami' },
    comidakwami:   { delta: 7, fome: 35, tit: 'Lanche Favorito',       desc: 'serve a comida favorita fresquinha para o Kwami recarregar toda a energia' },
    alimentarkwami2:{ delta: 7, fome: 35, tit: 'Refeição Mágica',      desc: 'alimenta o Kwami com capricho e carinho até ele ficar super satisfeito' }
  };

  if (cmdEfetivo === 'vinculo' || cmdEfetivo === 'meuvinculo') {
    const { st } = getVinculoKwami(from, sender);
    const ident = getIdentidadeGrupo(from, sender);
    const kw = ident?.kwamiId ? KWAMI_BY_ID.get(ident.kwamiId) : null;
    const kwNome = kw?.nome || 'Seu Kwami';
    const caption = decorarNatal(
      `Vínculo com ${kwNome} 💫`,
      `✦ *Portador(a):* ${pushName}\n` +
      `◈ *Vínculo:* ${barraProgresso(st.vinculo, 100, 10)}\n` +
      `◈ *Saciedade (Comida):* ${barraProgresso(st.fome ?? 80, 100, 10)}\n` +
      `◈ *Humor do Kwami:* ${st.humor || 'feliz'}\n` +
      `◈ *Comida Favorita:* ${kw?.comida || 'Macarons & Doces'}\n` +
      `🧁 *Poderes Evoluídos:* ${st.poderesEvoluidos?.length ? st.poderesEvoluidos.join(', ') : 'Nenhum (!magicarrons)'}\n` +
      `🔮 *Kwagatama:* ${st.kwagatama ? 'CONQUISTADO ✓ (!falarportadores)' : st.vinculo >= 100 ? 'DESBLOQUEADO! Use *!kwagatama*!' : `Faltam ${100 - st.vinculo}%`}`
    );
    if (kw) await enviarComMidiaKwami(sock, from, msg, kw.id, caption);
    else await sock.sendMessage(from, { text: caption }, { quoted: msg });
    return true;
  }

  if (ACOES_VINCULO[cmdEfetivo]) {
    const info = ACOES_VINCULO[cmdEfetivo];
    const ident = getIdentidadeGrupo(from, sender);
    const kw = ident?.kwamiId ? KWAMI_BY_ID.get(ident.kwamiId) : null;
    const kwNome = kw?.nome || 'Seu Kwami';
    const { st } = alterarVinculoKwami(from, sender, info.delta, { fomeDelta: info.fome, humor: 'carinhoso' });

    const falaExtra = st.vinculo >= 100 && !st.kwagatama
      ? `\n\n🔮 *AVISO ESPECIAL:* Você atingiu *100% de vínculo*!! Digite *!kwagatama* agora para receber seu Kwagatama!`
      : '';

    const placa = montarPlacaSimih({
      cabecalho: `💫 ${aplicarFonte(info.tit, 'boldScript')} · ${kwNome}`,
      subtitulo: `Vínculo: ${st.vinculo}% (+${info.delta}%) · Comida: ${st.fome ?? 80}%`,
      citacao: 'Cada gesto de carinho torna nossa conexão invencível.',
      simbolosLinha: '💫 ✨ 🧁 💛',
      acao: `${pushName} ${info.desc}`,
      fala: `Awn, ${pushName}! Eu amei isso!! ${kw?.comida ? `Fiquei ainda mais feliz do que quando como ${kw.comida}!` : 'Nossa amizade está cada vez mais forte!'}`,
      posFala: `${kwNome} abraça a bochecha de ${pushName} irradiando pequenas faíscas de alegria`,
      pensamento: `Que sorte a minha ter ${pushName} como portador(a)`
    }) + falaExtra;

    if (kw) await enviarComMidiaKwami(sock, from, msg, kw.id, placa);
    else await sock.sendMessage(from, { text: placa }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = {
  handleV20Supremo,
  processarAutoPostParis,
  alterarVinculoKwami,
  getVinculoKwami,
  ALL_V20_COMMANDS
};
