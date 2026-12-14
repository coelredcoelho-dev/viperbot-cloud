const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');
const { verificarAdmin } = require('./personalizar');
const { updateGroupSettings, getGroupSettings } = require('../utils/groupConfig');
const { resolverJidUnificado, resolverNomeLimpo, limparNumero } = require('../utils/jidResolver');

const ALL_WARN_ADMIN_V33_COMMANDS = [
  // Sistema de Warn (3 Warns = 1 Adv!) + Warn/Adv OFFLINE / SEM MARCAR!
  'warn', 'remwarn', 'verwarns', 'listawarns', 'advoff', 'remadv', 'minhaspunicoes',
  // Painel Admin & Configs
  'ativacoes', 'ativações', 'ativartudo', 'desativartudo', 'vencimento', 'rankadmin',
  'soadm', 'sistemgold', 'limitecaractere', 'resetprefix', 'multiprefixo', 'addprefix',
  'limitarcmd', 'liberarcmd', 'promover', 'rebaixar', 'donoadm', 'remdono', 'adminsdono',
  'modperms', 'mods', 'antigolpeplus', 'golpelog', 'protecaoadm', 'adminlog',
  // Firewall de Domínios
  'liberardominio', 'bloqueardominio', 'dominiospermitidos',
  // Moderação & Atividade
  'ban', 'unban', 'mute', 'unmute', 'listanegra', 'listanegrausers', 'addpalavra', 'rempalavra',
  'checkativo', 'banghost',
  // Anúncios Programados & Chat
  'setads', 'rmads', 'listads', 'startads', 'stopads', 'fechar', 'abrir', 'auto',
  'link', 'limpar', 'd', 'afk', 'notag', 'notag2', 'msg', 'figbv', 'bannerbv',
  // Controle de Figurinhas
  'proibirfig', 'liberarfig', 'figban', 'delfigban', 'figadv', 'delfigadv', 'figdel', 'delfigdel', 'figlistanegra',
  // Premium & Customização
  'serpremium', 'reducao', 'rename', 'boxvip', 'setnickcor', 'nickgradiente', 'setwm',
  // Utilitários Extras
  'canais', 'partidas', 'mundial', 'copadomundo', 'corridas', 'aviao', 'votoban', 'bug', 'lastfm', 'configfm', 'info'
];

// Estado de votoban em RAM
const votobanAtivos = new Map();

function normK(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '').trim();
}

/**
 * Resolve o alvo de Warn/Advertência MESMO SEM MARCAR E MESMO SE NÃO ESTIVER NO GRUPO!
 * Suporta: @menção, resposta (reply), número (+55 21...) OU nome escrito (ex: !warn Lucas motivo)!
 */
function resolverAlvoFlexivel(msg, args, sender) {
  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const qInfo = m?.extendedTextMessage?.contextInfo;
  const mentioned = qInfo?.mentionedJid?.[0] || qInfo?.participant || null;

  if (mentioned) {
    const unif = resolverJidUnificado(mentioned);
    const motivo = args.join(' ').replace(/@\d+/g, '').trim() || 'Descumprimento de regra do grupo';
    return {
      chave: unif || limparNumero(mentioned),
      jid: mentioned,
      nome: resolverNomeLimpo(mentioned, limparNumero(mentioned)),
      motivo,
      estavaMarcado: true
    };
  }

  const raw = args.join(' ').trim();
  if (!raw) return null;

  // 1. Verifica se começou com número de telefone (ex: !warn +55 21 99999-9999 motivo ou !warn 5521999999999 motivo)
  const mNum = raw.match(/^(\+?\d[\d\s().-]{7,18}\d)\s*([\s\S]*)$/);
  if (mNum) {
    const dig = mNum[1].replace(/\D/g, '');
    const motivo = (mNum[2] || '').trim() || 'Registrado via número (offline/fora do grupo)';
    return {
      chave: `${dig}@s.whatsapp.net`,
      jid: `${dig}@s.whatsapp.net`,
      nome: resolverNomeLimpo(`${dig}@s.whatsapp.net`, `+${dig}`),
      motivo,
      estavaMarcado: false
    };
  }

  // 2. Separado por `|` (ex: !warn Nome Completo | motivo)
  if (raw.includes('|')) {
    const [nomeAlvo, ...rest] = raw.split('|').map(x => x.trim());
    if (nomeAlvo) {
      return {
        chave: `nome:${normK(nomeAlvo)}`,
        jid: null,
        nome: nomeAlvo.slice(0, 32),
        motivo: rest.join(' | ') || 'Registrado por nome pela administração',
        estavaMarcado: false
      };
    }
  }

  // 3. Primeira palavra = nome, restante = motivo (ex: !warn Lucas flood no chat)
  const nomeP = args[0].replace(/^@/, '').trim();
  const motivoP = args.slice(1).join(' ').trim() || 'Registrado pela administração';
  return {
    chave: `nome:${normK(nomeP)}`,
    jid: null,
    nome: nomeP.slice(0, 32),
    motivo: motivoP,
    estavaMarcado: false
  };
}

/**
 * Checa AFK automático (quando alguém volta a falar ou marca alguém que está AFK!)
 */
async function processarAfkMensagemV33(sock, from, msg, sender, pushName, texto) {
  if (!from || msg.key?.fromMe) return false;
  const afkDb = loadDB('afk_v33', {});
  const unif = resolverJidUnificado(sender);

  // Se quem falou estava AFK -> desativa AFK!
  if (afkDb[unif]) {
    const tempoMin = Math.max(1, Math.round((Date.now() - afkDb[unif].ts) / 60000));
    delete afkDb[unif];
    saveDB('afk_v33', afkDb);
    await sock.sendMessage(from, {
      text: decorarNatal('👋 Bem-vindo(a) de Volta!', `*${resolverNomeLimpo(sender, pushName)}* saiu do modo AFK após *${tempoMin} minuto(s)*.`)
    }, { quoted: msg }).catch(() => {});
  }

  // Se marcou alguém que está AFK -> avisa o motivo!
  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const mencs = m?.extendedTextMessage?.contextInfo?.mentionedJid || [];
  for (const mj of mencs.slice(0, 2)) {
    const mu = resolverJidUnificado(mj);
    if (afkDb[mu]) {
      const tempoMin = Math.max(1, Math.round((Date.now() - afkDb[mu].ts) / 60000));
      await sock.sendMessage(from, {
        text: decorarNatal('💤 Usuário AFK', `*${afkDb[mu].nome}* está ausente há *${tempoMin} min*.\n▸ *Motivo:* ${afkDb[mu].motivo}`)
      }, { quoted: msg }).catch(() => {});
    }
  }
  return false;
}

async function handleWarnAdminV33(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_WARN_ADMIN_V33_COMMANDS.includes(cmd)) return false;

  const unif = resolverJidUnificado(sender);
  const nome = resolverNomeLimpo(sender, pushName);
  const textoArg = args.join(' ').trim();
  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const qInfo = m?.extendedTextMessage?.contextInfo;
  const mentioned = qInfo?.mentionedJid?.[0] || qInfo?.participant || null;

  // ==================== 1. COMANDOS PÚBLICOS (AFK, MINHAS PUNIÇÕES, PREMIUM, UTILITÁRIOS) ====================
  if (cmd === 'afk') {
    const afkDb = loadDB('afk_v33', {});
    afkDb[unif] = { nome, motivo: textoArg || 'Volto já!', ts: Date.now() };
    saveDB('afk_v33', afkDb);
    await sock.sendMessage(from, { text: decorarNatal('💤 Modo AFK Ativado', `*${nome}* agora está ausente.\n▸ *Motivo:* ${afkDb[unif].motivo}`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'minhaspunicoes' || cmd === 'verwarns') {
    const alvo = (cmd === 'verwarns' && args.length) ? resolverAlvoFlexivel(msg, args, sender) : { chave: unif, nome };
    const wDb = loadDB('warns_v33', {});
    const advDb = loadDB('advertencias_v21', {});
    const regW = wDb[from]?.[alvo.chave] || { nome: alvo.nome, warns: 0, historico: [] };
    const regA = advDb[from]?.[alvo.chave] || { count: 0, motivos: [] };
    const histTxt = (regW.historico || []).slice(-5).map((h, i) => `${i + 1}. ${h.motivo} _(${h.em})_`).join('\n') || 'Ficha 100% limpa!';
    await sock.sendMessage(from, {
      text: decorarNatal(
        `📋 Ficha Disciplinar · ${regW.nome || alvo.nome}`,
        `⚠️ *Warns ativos:* *${regW.warns}/3* _(3 Warns = 1 Advertência)_\n` +
        `🚨 *Advertências:* *${regA.count || 0}*\n\n` +
        `📜 *Últimos registros:*\n${histTxt}`
      )
    }, { quoted: msg });
    return true;
  }

  if (['serpremium', 'reducao', 'rename', 'boxvip', 'setnickcor', 'nickgradiente', 'setwm'].includes(cmd)) {
    const pDb = loadDB('premium_v33', {});
    if (!pDb[unif]) pDb[unif] = { vip: false, corNick: '#48f5c7', wm: 'ViperBot · ∞', ultimoBox: 0 };
    if (cmd === 'serpremium') {
      const gdb = loadDB('golds_vida', {});
      if ((gdb[unif]?.carteira || 0) < 5000 && !pDb[unif].vip) {
        await sock.sendMessage(from, { text: decorarNatal('💎 VIP Premium', '▸ Torne-se VIP por *5.000 Golds* (desconto em lojas, !boxvip diária, cores e marca d’água nos stickers)!\n› Tenha 5.000 Golds na carteira e use *!serpremium*!') }, { quoted: msg });
        return true;
      }
      if (!pDb[unif].vip) { gdb[unif].carteira -= 5000; saveDB('golds_vida', gdb); pDb[unif].vip = true; saveDB('premium_v33', pDb); }
      await sock.sendMessage(from, { text: decorarNatal('👑 VIP PREMIUM ATIVADO!', `✦ Parabéns *${nome}*! Você agora é *VIP Premium*!\n› Use *!boxvip*, *!setnickcor*, *!setwm* e *!rename*!`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'boxvip') {
      const ganho = Math.floor(Math.random() * 1200) + 600;
      const gdb = loadDB('golds_vida', {});
      if (!gdb[unif]) gdb[unif] = { id: unif, nome, carteira: 500, banco: 250 };
      gdb[unif].carteira += ganho;
      saveDB('golds_vida', gdb);
      await sock.sendMessage(from, { text: decorarNatal('🎁 Box VIP Aberta!', `✦ Você abriu sua caixa e recebeu *+${ganho} Golds*!`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'setwm' || cmd === 'rename') {
      pDb[unif].wm = (textoArg || nome).slice(0, 32);
      saveDB('premium_v33', pDb);
      await sock.sendMessage(from, { text: decorarNatal('📌 Marca D’água Salva', `✦ Seus stickers personalizados usarão: *${pDb[unif].wm}*`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'setnickcor' || cmd === 'nickgradiente') {
      pDb[unif].corNick = (textoArg || '#f472b6').slice(0, 24);
      saveDB('premium_v33', pDb);
      await sock.sendMessage(from, { text: decorarNatal('🎨 Cor de Nick Salva!', `✦ Destaque do seu nick atualizado para *${pDb[unif].corNick}*!`) }, { quoted: msg });
      return true;
    }
    await sock.sendMessage(from, { text: decorarNatal('📉 Redução VIP', '✦ Membros VIP têm 20% de redução nos cooldowns e preços das lojas!') }, { quoted: msg });
    return true;
  }

  if (['canais', 'partidas', 'mundial', 'copadomundo', 'corridas', 'aviao', 'votoban', 'bug', 'lastfm', 'configfm', 'info'].includes(cmd)) {
    if (cmd === 'info') {
      const mb = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);
      await sock.sendMessage(from, { text: decorarNatal('🖲️ Info do Sistema', `✦ *Versão:* ViperBot v33.0 Suprema\n✦ *Uptime:* ${Math.floor(process.uptime() / 60)} min  │  *RAM:* ${mb} MB\n✦ *Menus sem paginação* · *IA Automática* · *Cards HD*`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'bug') {
      if (!textoArg) { await sock.sendMessage(from, { text: decorarNatal('📝 Reportar Bug', 'Descreva o problema: *!bug o comando X deu erro*') }, { quoted: msg }); return true; }
      const bDb = loadDB('bugs_v33', []);
      bDb.push({ por: nome, texto: textoArg, em: new Date().toLocaleString('pt-BR') });
      saveDB('bugs_v33', bDb);
      await sock.sendMessage(from, { text: decorarNatal('✅ Bug Registrado!', '✦ Obrigado! Seu relato foi salvo para a equipe corrigir!') }, { quoted: msg });
      return true;
    }
    if (cmd === 'configfm' || cmd === 'lastfm') {
      const fmDb = loadDB('lastfm_v33', {});
      if (cmd === 'configfm') {
        if (!textoArg) { await sock.sendMessage(from, { text: decorarNatal('📻 Last.fm', 'Use: *!configfm seu_usuario_lastfm*') }, { quoted: msg }); return true; }
        fmDb[unif] = textoArg.trim(); saveDB('lastfm_v33', fmDb);
        await sock.sendMessage(from, { text: decorarNatal('📻 Last.fm Salvo!', `✦ Usuário vinculado: *${fmDb[unif]}*`) }, { quoted: msg });
        return true;
      }
      const userFm = textoArg || fmDb[unif];
      await sock.sendMessage(from, { text: decorarNatal('📻 Last.fm', userFm ? `🎧 Perfil *${userFm}*:\nhttps://www.last.fm/user/${encodeURIComponent(userFm)}` : 'Configure com *!configfm seu_usuario*!') }, { quoted: msg });
      return true;
    }
    if (cmd === 'votoban') {
      if (!mentioned) { await sock.sendMessage(from, { text: decorarNatal('⚖️ Votoban', 'Marque o alvo: *!votoban @pessoa* (5 votos alertam os ADMs!)') }, { quoted: msg }); return true; }
      const kV = `${from}:${limparNumero(mentioned)}`;
      const st = votobanAtivos.get(kV) || { alvoNome: resolverNomeLimpo(mentioned, 'Alvo'), votos: new Set() };
      st.votos.add(unif);
      votobanAtivos.set(kV, st);
      await sock.sendMessage(from, {
        text: decorarNatal('⚖️ Votação de Banimento', `👤 *Alvo:* *${st.alvoNome}*\n🗳️ *Votos:* *${st.votos.size}/5*${st.votos.size >= 5 ? '\n🚨 *LIMITE ATINGIDO!* ADMs acionados para decidir!' : ''}`),
        mentions: [mentioned]
      }, { quoted: msg });
      return true;
    }
    const utilResp = {
      canais:      '👥 *Comunidade Oficial:*\n▸ Use *!menu* para abrir todas as categorias ou pergunte qualquer dúvida direto no chat!',
      partidas:    '⚽ *Placar & Partidas:*\n▸ Acompanhe jogos ao vivo e simule campeonatos do grupo com *!futebol*, *!partida* e *!campeonatos*!',
      mundial:     '🌍 *Mundial de Clubes:*\n▸ Crie seu time no grupo com *!assinar* e dispute o título com *!campeonatos*!',
      copadomundo: '🏆 *Copa do Mundo 2026:*\n▸ Monte seu bolão e chute o campeão usando *!apostartime Brasil 500*!',
      corridas:    '🏎️ *Grand Prix & Corridas:*\n▸ Aposte e corra no chat usando *!corrida* ou *!turfe*!',
      aviao:       '✈️ *Radar de Voos:*\n▸ Destino sorteado para sua próxima viagem VIP: *' + escolher(['Paris 🇫🇷', 'Tóquio 🇯🇵', 'Londres 🇬🇧', 'Nova York 🇺🇸', 'Rio de Janeiro 🇧🇷']) + '*!'
    };
    await sock.sendMessage(from, { text: decorarNatal(`⚡ ${cmd.toUpperCase()}`, utilResp[cmd] || 'Comando pronto!') }, { quoted: msg });
    return true;
  }

  // ==================== 2. COMANDOS EXCLUSIVOS PARA ADMs ====================
  const ehAdmin = await verificarAdmin(sock, from, sender, msg);
  if (!ehAdmin) {
    await sock.sendMessage(from, { text: decorarNatal('🔒 Somente ADMs', '◈ Este comando administrativo é exclusivo para administradores do grupo.') }, { quoted: msg });
    return true;
  }

  // ==================== 2A. SISTEMA DE WARN (3 WARNS = 1 ADV!) + ADV OFFLINE/SEM MARCAR ====================
  if (cmd === 'warn') {
    const alvo = resolverAlvoFlexivel(msg, args, sender);
    if (!alvo) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          '⚠️ Sistema de Warn (3 Warns = 1 Advertência)',
          'Funciona marcando, respondendo, por número OU só pelo nome (mesmo fora do grupo!):\n' +
          '▸ *!warn @membro motivo*\n' +
          '▸ *!warn 5521999999999 motivo*\n' +
          '▸ *!warn NomeDaPessoa | motivo*'
        )
      }, { quoted: msg });
      return true;
    }

    const wDb = loadDB('warns_v33', {});
    if (!wDb[from]) wDb[from] = {};
    if (!wDb[from][alvo.chave]) wDb[from][alvo.chave] = { nome: alvo.nome, warns: 0, historico: [] };
    const reg = wDb[from][alvo.chave];
    reg.nome = alvo.nome;
    reg.warns += 1;
    reg.historico.push({ motivo: alvo.motivo, por: nome, em: new Date().toLocaleDateString('pt-BR') });

    let converteuAdv = false;
    let totalAdvs = 0;

    // REGRA EXATA: 3 WARNS = 1 ADVERTÊNCIA AUTOMÁTICA!
    if (reg.warns >= 3) {
      reg.warns = 0;
      converteuAdv = true;
      const advDb = loadDB('advertencias_v21', {});
      if (!advDb[from]) advDb[from] = {};
      if (!advDb[from][alvo.chave]) advDb[from][alvo.chave] = { nome: alvo.nome, count: 0, motivos: [] };
      advDb[from][alvo.chave].nome = alvo.nome;
      advDb[from][alvo.chave].count += 1;
      advDb[from][alvo.chave].motivos.push(`Acúmulo de 3 Warns (${alvo.motivo})`);
      totalAdvs = advDb[from][alvo.chave].count;
      saveDB('advertencias_v21', advDb);
    }
    saveDB('warns_v33', wDb);

    const textoResp = converteuAdv
      ? `🚨 *${alvo.nome}* atingiu *3/3 WARNS* e recebeu automaticamente *+1 ADVERTÊNCIA*!\n` +
        `▸ *Último motivo:* ${alvo.motivo}\n` +
        `▸ *Total de Advertências:* *${totalAdvs}*  │  *Warns zerados para:* 0/3\n` +
        `▸ *Aplicado por:* ${nome}`
      : `⚠️ *Warn aplicado em ${alvo.nome}!*\n` +
        `▸ *Warns:* *${reg.warns} / 3* _(ao chegar em 3 vira 1 Advertência!)_\n` +
        `▸ *Motivo:* ${alvo.motivo}\n` +
        `▸ *Aplicado por:* ${nome}${!alvo.estavaMarcado ? '\n_✓ Registrado sem precisar marcar (funciona mesmo fora do grupo!)_' : ''}`;

    await sock.sendMessage(from, {
      text: decorarNatal(converteuAdv ? '🚨 3 Warns ➔ +1 Advertência!' : '⚠️ Warn Registrado', textoResp),
      mentions: alvo.jid ? [alvo.jid] : undefined
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'remwarn') {
    const alvo = resolverAlvoFlexivel(msg, args, sender);
    if (!alvo) { await sock.sendMessage(from, { text: decorarNatal('Remover Warn', 'Use: *!remwarn @membro* ou *!remwarn Nome/Número*') }, { quoted: msg }); return true; }
    const wDb = loadDB('warns_v33', {});
    if (wDb[from]?.[alvo.chave]) {
      wDb[from][alvo.chave].warns = Math.max(0, (wDb[from][alvo.chave].warns || 0) - 1);
      saveDB('warns_v33', wDb);
      await sock.sendMessage(from, { text: decorarNatal('✅ Warn Removido', `✦ *${alvo.nome}* agora está com *${wDb[from][alvo.chave].warns}/3* warns!`) }, { quoted: msg });
    } else {
      await sock.sendMessage(from, { text: decorarNatal('Warns', `◈ *${alvo.nome}* não tem warns registrados!`) }, { quoted: msg });
    }
    return true;
  }

  if (cmd === 'listawarns') {
    const wDb = loadDB('warns_v33', {});
    const itens = Object.values(wDb[from] || {}).filter(x => x.warns > 0);
    const txt = itens.length
      ? itens.map((x, i) => `${i + 1}. *${x.nome}* — ⚠️ *${x.warns}/3 warns*`).join('\n')
      : '✨ Nenhum membro com warns ativos neste grupo!';
    await sock.sendMessage(from, { text: decorarNatal('📋 Lista de Warns do Grupo', txt) }, { quoted: msg });
    return true;
  }

  if (cmd === 'advoff' || cmd === 'remadv') {
    const alvo = resolverAlvoFlexivel(msg, args, sender);
    if (!alvo) {
      await sock.sendMessage(from, { text: decorarNatal(cmd === 'remadv' ? 'Remover Advertência' : 'Advertência Sem Marcar/Offline', `Use:\n▸ *!${cmd} @membro motivo*\n▸ *!${cmd} 5521999999999 motivo*\n▸ *!${cmd} NomeDaPessoa | motivo*`) }, { quoted: msg });
      return true;
    }
    const advDb = loadDB('advertencias_v21', {});
    if (!advDb[from]) advDb[from] = {};
    if (!advDb[from][alvo.chave]) advDb[from][alvo.chave] = { nome: alvo.nome, count: 0, motivos: [] };
    if (cmd === 'remadv') {
      advDb[from][alvo.chave].count = Math.max(0, (advDb[from][alvo.chave].count || 0) - 1);
      saveDB('advertencias_v21', advDb);
      await sock.sendMessage(from, { text: decorarNatal('✅ Advertência Removida', `✦ *${alvo.nome}* agora tem *${advDb[from][alvo.chave].count}* advertência(s).`) }, { quoted: msg });
    } else {
      advDb[from][alvo.chave].nome = alvo.nome;
      advDb[from][alvo.chave].count += 1;
      advDb[from][alvo.chave].motivos.push(`${alvo.motivo} (por ${nome})`);
      saveDB('advertencias_v21', advDb);
      await sock.sendMessage(from, {
        text: decorarNatal('🚨 Advertência Registrada (Offline/Livre)', `👤 *Alvo:* *${alvo.nome}*\n🚨 *Total de Advertências:* *${advDb[from][alvo.chave].count}*\n📜 *Motivo:* ${alvo.motivo}\n_✓ Salva no histórico mesmo se a pessoa não estiver no grupo!_`)
      }, { quoted: msg });
    }
    return true;
  }

  // ==================== 2B. MODERAÇÃO & CONTROLES ADMIN DIRETOS ====================
  if (cmd === 'ban' || cmd === 'unban' || cmd === 'promover' || cmd === 'rebaixar') {
    if (!from.endsWith('@g.us')) return true;
    const alvoJ = mentioned || (limparNumero(args[0]) ? `${limparNumero(args[0])}@s.whatsapp.net` : null);
    if (!alvoJ) { await sock.sendMessage(from, { text: decorarNatal(`Admin · !${cmd}`, `Marque alguém ou digite o número! Ex: *!${cmd} @pessoa*`) }, { quoted: msg }); return true; }
    const acMap = { ban: 'remove', unban: 'add', promover: 'promote', rebaixar: 'demote' };
    try {
      await sock.groupParticipantsUpdate(from, [alvoJ], acMap[cmd]);
      await sock.sendMessage(from, { text: decorarNatal(`✅ ${cmd.toUpperCase()} Executado!`, `✦ Ação aplicada em *${resolverNomeLimpo(alvoJ, 'Membro')}*!`), mentions: [alvoJ] }, { quoted: msg });
    } catch (e) {
      await sock.sendMessage(from, { text: decorarNatal('Aviso ADM', `✕ Não consegui executar (verifique se o bot é ADM do grupo): ${e.message}`) }, { quoted: msg });
    }
    return true;
  }

  if (cmd === 'fechar' || cmd === 'abrir') {
    if (!from.endsWith('@g.us')) return true;
    try {
      await sock.groupSettingUpdate(from, cmd === 'fechar' ? 'announcement' : 'not_announcement');
      await sock.sendMessage(from, { text: decorarNatal(cmd === 'fechar' ? '🔒 Grupo Fechado' : '🔓 Grupo Aberto', cmd === 'fechar' ? 'Apenas administradores podem enviar mensagens agora.' : 'Todos os membros podem enviar mensagens novamente!') }, { quoted: msg });
    } catch { await sock.sendMessage(from, { text: decorarNatal('Aviso', '✕ O bot precisa ser ADM do grupo!') }, { quoted: msg }); }
    return true;
  }

  if (cmd === 'link') {
    if (!from.endsWith('@g.us')) return true;
    try {
      const code = await sock.groupInviteCode(from);
      await sock.sendMessage(from, { text: decorarNatal('🔗 Link Oficial do Grupo', `https://chat.whatsapp.com/${code}`) }, { quoted: msg });
    } catch { await sock.sendMessage(from, { text: decorarNatal('Link', '✕ O bot precisa ser ADM para gerar o link do grupo!') }, { quoted: msg }); }
    return true;
  }

  if (cmd === 'd') {
    if (!qInfo?.stanzaId) { await sock.sendMessage(from, { text: decorarNatal('Apagar Mensagem', 'Responda a mensagem que quer apagar com *!d*!') }, { quoted: msg }); return true; }
    await sock.sendMessage(from, { delete: { remoteJid: from, id: qInfo.stanzaId, participant: qInfo.participant, fromMe: qInfo.participant === sock.user?.id } }).catch(() => {});
    return true;
  }

  if (cmd === 'msg') {
    const dump = JSON.stringify(qInfo?.quotedMessage || m, null, 2).slice(0, 1200);
    await sock.sendMessage(from, { text: `\`\`\`json\n${dump}\n\`\`\`` }, { quoted: msg });
    return true;
  }

  if (['liberardominio', 'bloqueardominio', 'dominiospermitidos'].includes(cmd)) {
    const dDb = loadDB('firewall_dominios_v33', {});
    if (!dDb[from]) dDb[from] = { permitidos: ['youtube.com', 'youtu.be', 'instagram.com', 'tiktok.com'], bloqueados: [] };
    if (cmd === 'dominiospermitidos') {
      await sock.sendMessage(from, { text: decorarNatal('🔥 Firewall de Domínios', `✅ *Permitidos:* ${dDb[from].permitidos.join(', ') || 'Nenhum'}\n🚫 *Bloqueados:* ${dDb[from].bloqueados.join(', ') || 'Nenhum'}`) }, { quoted: msg });
      return true;
    }
    const dom = (args[0] || '').toLowerCase().replace(/^https?:\/\//, '').split('/')[0];
    if (!dom) { await sock.sendMessage(from, { text: decorarNatal('Firewall', `Ex: *!${cmd} youtube.com*`) }, { quoted: msg }); return true; }
    if (cmd === 'liberardominio') { if (!dDb[from].permitidos.includes(dom)) dDb[from].permitidos.push(dom); }
    else { if (!dDb[from].bloqueados.includes(dom)) dDb[from].bloqueados.push(dom); }
    saveDB('firewall_dominios_v33', dDb);
    await sock.sendMessage(from, { text: decorarNatal('🔥 Firewall Atualizado!', `✦ Domínio \`${dom}\` ${cmd === 'liberardominio' ? 'LIBERADO ✅' : 'BLOQUEADO 🚫'}!`) }, { quoted: msg });
    return true;
  }

  if (['setads', 'rmads', 'listads', 'startads', 'stopads'].includes(cmd)) {
    const aDb = loadDB('ads_grupo_v33', {});
    if (!aDb[from]) aDb[from] = { ativo: false, itens: [] };
    if (cmd === 'setads') {
      const [tempo, ...msgP] = textoArg.split('|').map(x => x.trim());
      const txtAd = msgP.join(' | ');
      if (!tempo || !txtAd) { await sock.sendMessage(from, { text: decorarNatal('📢 Anúncios ADM', 'Use: *!setads 60m | Leia as regras do grupo!*') }, { quoted: msg }); return true; }
      aDb[from].itens.push({ tempo, texto: txtAd });
      saveDB('ads_grupo_v33', aDb);
      await sock.sendMessage(from, { text: decorarNatal('📢 Anúncio Salvo!', `✦ Salvo (#${aDb[from].itens.length}) a cada *${tempo}*: _${txtAd}_`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'rmads') {
      const i = (parseInt(args[0], 10) || 1) - 1;
      aDb[from].itens.splice(i, 1); saveDB('ads_grupo_v33', aDb);
      await sock.sendMessage(from, { text: decorarNatal('Anúncio Removido', '✦ Removido da lista!') }, { quoted: msg });
      return true;
    }
    if (cmd === 'startads' || cmd === 'stopads') {
      aDb[from].ativo = cmd === 'startads'; saveDB('ads_grupo_v33', aDb);
      await sock.sendMessage(from, { text: decorarNatal('📢 Anúncios', `✦ Anúncios automáticos *${aDb[from].ativo ? 'ATIVADOS ▶️' : 'PAUSADOS ⏸️'}*!`) }, { quoted: msg });
      return true;
    }
    const lst = aDb[from].itens.map((x, i) => `${i + 1}. [${x.tempo}] ${x.texto}`).join('\n') || 'Nenhum anúncio cadastrado (!setads).';
    await sock.sendMessage(from, { text: decorarNatal(`📋 Anúncios (${aDb[from].ativo ? 'ATIVO' : 'PAUSADO'})`, lst) }, { quoted: msg });
    return true;
  }

  if (['proibirfig', 'liberarfig', 'figban', 'delfigban', 'figadv', 'delfigadv', 'figdel', 'delfigdel', 'figlistanegra'].includes(cmd)) {
    const fDb = loadDB('fig_moderacao_v33', {});
    if (!fDb[from]) fDb[from] = { proibidas: false, ban: [], adv: [], del: [] };
    if (cmd === 'proibirfig' || cmd === 'liberarfig') {
      fDb[from].proibidas = cmd === 'proibirfig'; saveDB('fig_moderacao_v33', fDb);
      await sock.sendMessage(from, { text: decorarNatal('🚫 Controle de Figurinhas', fDb[from].proibidas ? '🛑 Figurinhas bloqueadas para membros comuns!' : '✅ Figurinhas liberadas no grupo!') }, { quoted: msg });
      return true;
    }
    if (cmd === 'figlistanegra') {
      await sock.sendMessage(from, { text: decorarNatal('📜 Lista Negra de Figurinhas', `🔨 Auto-Ban: *${fDb[from].ban.length}*\n⚠️ Auto-Adv: *${fDb[from].adv.length}*\n🗑️ Auto-Del: *${fDb[from].del.length}*`) }, { quoted: msg });
      return true;
    }
    const qSt = qInfo?.quotedMessage?.stickerMessage;
    const sha = qSt?.fileSha256 ? Buffer.from(qSt.fileSha256).toString('base64') : null;
    if (!sha) { await sock.sendMessage(from, { text: decorarNatal('Moderação de Figurinha', `Responda a figurinha desejada com *!${cmd}*!`) }, { quoted: msg }); return true; }
    const cat = cmd.includes('ban') ? 'ban' : (cmd.includes('adv') ? 'adv' : 'del');
    if (cmd.startsWith('del')) fDb[from][cat] = fDb[from][cat].filter(x => x !== sha);
    else if (!fDb[from][cat].includes(sha)) fDb[from][cat].push(sha);
    saveDB('fig_moderacao_v33', fDb);
    await sock.sendMessage(from, { text: decorarNatal('✅ Regra de Figurinha Salva!', `✦ Figurinha ${cmd.startsWith('del') ? 'removida da' : 'adicionada à'} lista *${cat.toUpperCase()}*!`) }, { quoted: msg });
    return true;
  }

  // ==================== 2C. CONFIGURAÇÕES REAIS DO PAINEL ADM (ZERO RESPOSTAS GENÉRICAS!) ====================
  const cfgAdm = loadDB('painel_adm_v33', {});
  if (!cfgAdm[from]) {
    cfgAdm[from] = {
      soadm: false, sistemgold: true, antigolpeplus: true, limitecaractere: 4000,
      figbv: false, multiprefixo: false, prefixosExtras: [], notag: false, notag2: false,
      donosAdm: [], mods: {}, modNivelPadrao: 1,
      autoAbrir: '', autoFechar: '', rankAdm: {}
    };
  }
  const cG = cfgAdm[from];
  if (!Array.isArray(cG.donosAdm)) cG.donosAdm = [];
  if (!cG.mods || Array.isArray(cG.mods)) cG.mods = {};
  if (!Array.isArray(cG.prefixosExtras)) cG.prefixosExtras = [];
  if (!cG.rankAdm) cG.rankAdm = {};

  // Contabiliza ação administrativa no ranking real de ADMs!
  cG.rankAdm[unif] = { nome, acoes: (cG.rankAdm[unif]?.acoes || 0) + 1 };

  if (cmd === 'soadm') {
    cG.soadm = !cG.soadm; saveDB('painel_adm_v33', cfgAdm);
    await sock.sendMessage(from, { text: decorarNatal('🔒 Modo Só ADMs', `✦ Modo Só ADMs agora está *${cG.soadm ? 'ATIVADO' : 'DESATIVADO'}*!\n▸ Quando ligado, apenas administradores podem executar comandos neste grupo.`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'sistemgold') {
    cG.sistemgold = !cG.sistemgold; saveDB('painel_adm_v33', cfgAdm);
    await sock.sendMessage(from, { text: decorarNatal('🪙 Sistema Golds', `✦ Economia Golds neste grupo: *${cG.sistemgold ? 'ATIVA ✓' : 'PAUSADA ✕'}*!`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'antigolpeplus') {
    cG.antigolpeplus = args[0] === '0' ? false : (args[0] === '1' ? true : !cG.antigolpeplus);
    saveDB('painel_adm_v33', cfgAdm);
    await sock.sendMessage(from, { text: decorarNatal('🛡️ Anti-Golpe 2.0', `✦ Monitoramento avançado: *${cG.antigolpeplus ? 'ATIVO ✓' : 'DESLIGADO ✕'}*`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'limitecaractere') {
    const n = Math.max(200, Math.min(20000, parseInt(args[0], 10) || 4000));
    cG.limitecaractere = n; saveDB('painel_adm_v33', cfgAdm);
    await sock.sendMessage(from, { text: decorarNatal('🔠 Limite de Caracteres', `✦ Limite máximo por mensagem configurado para *${n} caracteres*.`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'resetprefix') {
    updateGroupSettings(from, 'pers', { prefixo: '!' });
    cG.prefixosExtras = []; saveDB('painel_adm_v33', cfgAdm);
    await sock.sendMessage(from, { text: decorarNatal('⌨️ Prefixo Resetado', '✦ Prefixo restaurado para `!` neste grupo!') }, { quoted: msg });
    return true;
  }
  if (cmd === 'multiprefixo') {
    cG.multiprefixo = !cG.multiprefixo; saveDB('painel_adm_v33', cfgAdm);
    await sock.sendMessage(from, { text: decorarNatal('➕ Multiprefixo', `✦ Multiprefixo (!, /, .) agora está *${cG.multiprefixo ? 'ATIVADO ✓' : 'DESATIVADO ✕'}*!\n▸ Prefixos extras ativos: ${cG.prefixosExtras.join(' ') || 'Nenhum (!addprefix)'}`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'addprefix') {
    const pf = (args[0] || '').trim().slice(0, 2);
    if (!pf) { await sock.sendMessage(from, { text: decorarNatal('➕ Adicionar Prefixo', `Prefixos extras atuais: \`${cG.prefixosExtras.join(' ') || 'Nenhum'}\`\n› Use: *!addprefix .* ou *!addprefix $*`) }, { quoted: msg }); return true; }
    if (!cG.prefixosExtras.includes(pf)) cG.prefixosExtras.push(pf);
    cG.multiprefixo = true; saveDB('painel_adm_v33', cfgAdm);
    await sock.sendMessage(from, { text: decorarNatal('➕ Prefixo Adicionado!', `✦ Prefixo \`${pf}\` adicionado! Ativos: \`! ${cG.prefixosExtras.join(' ')}\``) }, { quoted: msg });
    return true;
  }
  if (cmd === 'figbv') {
    cG.figbv = args[0] === '0' ? false : (args[0] === '1' ? true : !cG.figbv);
    saveDB('painel_adm_v33', cfgAdm);
    await sock.sendMessage(from, { text: decorarNatal('🖼️ Boas-Vindas em Figurinha', `✦ Boas-vindas via figurinha: *${cG.figbv ? 'ATIVADO ✓' : 'DESATIVADO ✕'}*`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'notag' || cmd === 'notag2') {
    cG[cmd] = !cG[cmd]; saveDB('painel_adm_v33', cfgAdm);
    await sock.sendMessage(from, { text: decorarNatal(`🚫 Proteção ${cmd.toUpperCase()}`, `✦ Bloqueio contra menções em massa (${cmd}): *${cG[cmd] ? 'ATIVADO ✓' : 'DESATIVADO ✕'}*!`) }, { quoted: msg });
    return true;
  }

  // ==================== GESTÃO REAL DE DONOS-ADM & MODERADORES (!donoadm, !remdono, !adminsdono, !modperms, !mods) ====================
  if (cmd === 'donoadm' || cmd === 'remdono' || cmd === 'adminsdono') {
    if (cmd === 'adminsdono') {
      const lista = cG.donosAdm.length
        ? cG.donosAdm.map((d, i) => `${i + 1}. 👑 *${d.nome}*`).join('\n')
        : 'Nenhum Super-ADM extra cadastrado ainda.\n› Adicione com *!donoadm @membro*!';
      await sock.sendMessage(from, { text: decorarNatal(`👑 Super-ADMs / Donos do Grupo (${cG.donosAdm.length})`, `${lista}\n\n› Adicionar: *!donoadm @*  │  Remover: *!remdono @*`) }, { quoted: msg });
      return true;
    }
    if (!mentioned) {
      await sock.sendMessage(from, { text: decorarNatal(`👑 !${cmd}`, `Marque o administrador!\n› Ex: *!${cmd} @membro*`) }, { quoted: msg });
      return true;
    }
    const alvoK = resolverJidUnificado(mentioned);
    const alvoN = resolverNomeLimpo(mentioned, 'ADM');
    if (cmd === 'donoadm') {
      if (!cG.donosAdm.some(d => d.jid === alvoK)) cG.donosAdm.push({ jid: alvoK, nome: alvoN });
      saveDB('painel_adm_v33', cfgAdm);
      await sock.sendMessage(from, { text: decorarNatal('👑 Super-ADM Adicionado!', `✦ *${alvoN}* foi registrado(a) como *Dono/Super-ADM* deste grupo!\n› Ver todos: *!adminsdono*`), mentions: [mentioned] }, { quoted: msg });
    } else {
      cG.donosAdm = cG.donosAdm.filter(d => d.jid !== alvoK);
      saveDB('painel_adm_v33', cfgAdm);
      await sock.sendMessage(from, { text: decorarNatal('👑 Super-ADM Removido', `◈ *${alvoN}* foi removido(a) da lista de Super-ADMs.`), mentions: [mentioned] }, { quoted: msg });
    }
    return true;
  }

  if (cmd === 'modperms' || cmd === 'mods') {
    const NIVEIS_DESC = {
      1: 'Nível 1 (Básico: Warn, Mute e Apagar msgs)',
      2: 'Nível 2 (Avançado: Warn, Adv, Fechar/Abrir e Ads)',
      3: 'Nível 3 (Total: Todas as ferramentas de moderação)'
    };
    if (cmd === 'mods') {
      const entries = Object.values(cG.mods || {});
      const lista = entries.length
        ? entries.map((md, i) => `${i + 1}. 👮 *${md.nome}* — *${NIVEIS_DESC[md.nivel] || 'Nível 1'}*`).join('\n')
        : 'Nenhum moderador cadastrado ainda.\n› Cadastre e defina nível com *!modperms @membro 2*!';
      await sock.sendMessage(from, { text: decorarNatal(`🛡️ Moderadores do Grupo (${entries.length})`, `${lista}\n\n▸ Nível padrão atual: *${NIVEIS_DESC[cG.modNivelPadrao || 1]}*`) }, { quoted: msg });
      return true;
    }

    const nivelNum = parseInt(args.find(a => /^[123]$/.test(a)) || '0', 10);
    if (!mentioned && !nivelNum) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          '👮 Permissões de Moderadores (!modperms)',
          `Configure 3 níveis de permissão para moderadores do grupo:\n` +
          `▸ *Nível 1:* Warn, Mute e apagar mensagens\n` +
          `▸ *Nível 2:* Warn, Adv, Fechar/Abrir chat e Anúncios\n` +
          `▸ *Nível 3:* Moderação completa (inclui Ban e Blacklist)\n\n` +
          `› *Como usar:*\n• *!modperms @membro 2* _(define o moderador no Nível 2)_\n• *!modperms 2* _(altera o nível padrão do grupo)_\n• *!mods* _(lista todos os moderadores)_`
        )
      }, { quoted: msg });
      return true;
    }

    const nv = nivelNum || 1;
    if (mentioned) {
      const mK = resolverJidUnificado(mentioned);
      const mN = resolverNomeLimpo(mentioned, 'Moderador');
      cG.mods[mK] = { jid: mK, nome: mN, nivel: nv, por: nome };
      saveDB('painel_adm_v33', cfgAdm);
      await sock.sendMessage(from, { text: decorarNatal('👮 Moderador Configurado!', `✦ *${mN}* agora é *${NIVEIS_DESC[nv]}*!\n› Veja a equipe em *!mods*.`), mentions: [mentioned] }, { quoted: msg });
    } else {
      cG.modNivelPadrao = nv;
      saveDB('painel_adm_v33', cfgAdm);
      await sock.sendMessage(from, { text: decorarNatal('👮 Nível Padrão Salvo!', `✦ Nível padrão dos moderadores deste grupo definido para: *${NIVEIS_DESC[nv]}*!`) }, { quoted: msg });
    }
    return true;
  }

  if (cmd === 'vencimento') {
    const upMin = Math.floor(process.uptime() / 60);
    await sock.sendMessage(from, {
      text: decorarNatal('⏳ Status & Validade do Bot', `🟢 *Status:* Plano Ativo & Permanente (24h)\n⏱️ *Online sem cair:* ${upMin} minuto(s)\n☁️ *Backup Nuvem:* Ativo no Supabase\n✦ *Grupo liberado:* Sem data de expiração!`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'rankadmin') {
    const top = Object.values(cG.rankAdm || {}).sort((a, b) => (b.acoes || 0) - (a.acoes || 0)).slice(0, 10);
    const txt = top.length
      ? top.map((a, i) => `${['🥇','🥈','🥉'][i] || `${i+1}º`} *${a.nome}* — *${a.acoes} ações ADM*`).join('\n')
      : 'Ainda sem ações administrativas registradas!';
    await sock.sendMessage(from, { text: decorarNatal('🏆 Ranking de ADMs Mais Ativos', txt) }, { quoted: msg });
    return true;
  }

  if (cmd === 'auto') {
    const ac = (args[0] || '').toLowerCase();
    const hora = (args[1] || '').trim();
    if (!['a', 'f', 'abrir', 'fechar', 'status'].includes(ac)) {
      await sock.sendMessage(from, {
        text: decorarNatal('⏰ Horário Automático do Grupo', `Agende abertura e fechamento:\n▸ *!auto a 08:00* — Agenda abrir o grupo às 08:00\n▸ *!auto f 23:00* — Agenda fechar o grupo às 23:00\n▸ *Atual:* Abrir \`${cG.autoAbrir || 'off'}\` · Fechar \`${cG.autoFechar || 'off'}\``)
      }, { quoted: msg });
      return true;
    }
    if (ac === 'a' || ac === 'abrir') cG.autoAbrir = hora || '08:00';
    else if (ac === 'f' || ac === 'fechar') cG.autoFechar = hora || '23:00';
    saveDB('painel_adm_v33', cfgAdm);
    await sock.sendMessage(from, { text: decorarNatal('⏰ Agendamento Salvo!', `🔓 *Abrir:* \`${cG.autoAbrir || 'Não definido'}\`\n🔒 *Fechar:* \`${cG.autoFechar || 'Não definido'}\``) }, { quoted: msg });
    return true;
  }

  if (cmd === 'banghost') {
    const minMsgs = Math.max(1, parseInt(args[0], 10) || 3);
    const lvDb = loadDB('level_por_grupo', {})[from] || {};
    const fantasmas = Object.values(lvDb).filter(u => (u.msgs || 0) < minMsgs).slice(0, 15);
    const txt = fantasmas.length
      ? fantasmas.map((u, i) => `${i + 1}. 👻 *${u.nome || 'Membro'}* — _${u.msgs || 0} msg(s)_`).join('\n')
      : `✨ Nenhum membro fantasma encontrado abaixo de ${minMsgs} mensagens!`;
    await sock.sendMessage(from, { text: decorarNatal(`💥 Detector de Fantasmas (< ${minMsgs} msgs)`, `${txt}\n\n› Para remover alguém específico use *!ban @membro*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'ativacoes' || cmd === 'ativações') {
    const gS = getGroupSettings(from);
    saveDB('painel_adm_v33', cfgAdm);
    await sock.sendMessage(from, {
      text: decorarNatal(
        '📊 Painel de Ativações do Grupo',
        `▸ *Prefixo:* \`${gS.pers.prefixo}\`  │  *Tema:* ${gS.pers.temaPrincipal}\n` +
        `▸ *Só ADMs:* ${cG.soadm ? 'Sim' : 'Não'}  │  *Sistema Golds:* ${cG.sistemgold ? 'Ativo' : 'Off'}\n` +
        `▸ *Anti-Golpe 2.0:* ${cG.antigolpeplus ? 'Ativo' : 'Off'}  │  *Limite Chars:* ${cG.limitecaractere}\n` +
        `▸ *Super-ADMs:* ${cG.donosAdm.length}  │  *Moderadores:* ${Object.keys(cG.mods).length}`
      )
    }, { quoted: msg });
    return true;
  }

  // ==================== DELEGAÇÃO REAL DE ALIASES (EXECUTA O COMANDO DE VERDADE!) ====================
  const aliasRealMap = {
    mute:            ['segurancaV21', 'mutarbot'],
    unmute:          ['segurancaV21', 'desmutarbot'],
    listanegra:      ['segurancaV21', 'blacklist'],
    listanegrausers: ['segurancaV28', 'blackrevisar'],
    addpalavra:      ['segurancaV28', 'addpalavrao'],
    rempalavra:      ['segurancaV28', 'rempalavrao'],
    limpar:          ['segurancaV21', 'limparchat'],
    ativartudo:      ['segurancaV21', 'blindargrupo'],
    desativartudo:   ['segurancaV21', 'desblindar'],
    adminlog:        ['segurancaV21', 'historicoadm'],
    golpelog:        ['segurancaV21', 'historico'],
    protecaoadm:     ['segurancaV21', 'auditoria'],
    checkativo:      ['levelSystem',  'atividade'],
    bannerbv:        ['personalizar', 'setfotobemvindo'],
    limitarcmd:      ['botIAV23',     'restringircomando'],
    liberarcmd:      ['botIAV23',     'liberarcomando']
  };
  if (aliasRealMap[cmd]) {
    const [modName, targetCmd] = aliasRealMap[cmd];
    saveDB('painel_adm_v33', cfgAdm);
    try {
      const mod = require(`./${modName}`);
      const fn = mod.handleSegurancaV21 || mod.handleSegurancaV28 || mod.handleLevelAndUtils || mod.handlePersonalizar || mod.handleBotIAV23;
      if (typeof fn === 'function') return await fn(targetCmd, ctx);
    } catch {}
  }

  return false;
}

module.exports = {
  handleWarnAdminV33,
  processarAfkMensagemV33,
  ALL_WARN_ADMIN_V33_COMMANDS
};
