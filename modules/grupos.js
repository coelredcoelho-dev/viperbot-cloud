const { ehAdminGrupo } = require('../utils/adminHelper');
const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');

const ALL_GRUPOS_COMMANDS = [
  'hidetag', 'totag', 'marcar', 'chamargeral', 'aviso', 'fixaraviso', 'veraviso',
  'fechargrupo', 'abrirgrupo', 'trancargrupo', 'destrancargrupo',
  'promover', 'rebaixar', 'banir', 'removermembro', 'linkgrupo', 'revogarlink',
  'nomegrupo', 'descgrupo', 'regrasgrupo', 'definirregras', 'limparregras',
  'bemvindoon', 'bemvindooff', 'msggrupo', 'antilinkon', 'antilinkoff',
  'antipalavrao', 'modoquieto', 'silenciabot', 'ativarbot',
  'botoff', 'boton', 'desativarbot', 'leveloff', 'levelon', 'desativarlevel', 'ativarlevel',
  'enquete', 'votacao', 'sortearmembro', 'sortear2', 'sortearduo', 'sorteartime',
  'listamembros', 'listaadmins', 'contarmembros', 'donogrupo', 'idgrupo', 'dadosgrupo',
  'checarconfig', 'resetargrupo', 'limparavisos', 'advertir', 'veradvertencias', 'zeraradvertencias',
  'boasvindasteste', 'chamaraadmins', 'despedidaon', 'despedidaoff', 'statusgrupo', 'guiaadmin'
];

function getCfgGrupo(db, from) {
  if (!db[from]) {
    db[from] = {
      bemvindo: true,
      antilink: false,
      botDesativado: false,
      levelDesativado: false,
      regras: '1. Respeite todos os membros\n2. Sem spam ou flood\n3. Divirtam-se!',
      aviso: 'Nenhum aviso fixado ainda.',
      advertencias: {}
    };
  }
  return db[from];
}

async function handleGrupos(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_GRUPOS_COMMANDS.includes(cmd)) return false;

  const ehGrupo = from.endsWith('@g.us');
  const db = loadDB('grupos_config', {});
  const cfg = getCfgGrupo(db, from);
  const textoArg = args.join(' ').trim();

  if (!ehGrupo && !['guiaadmin', 'checarconfig'].includes(cmd)) {
    await sock.sendMessage(from, { text: decorarNatal('Apenas em Grupos', '◈ Este comando foi feito para ser usado dentro de um grupo do WhatsApp!') }, { quoted: msg });
    return true;
  }

  let meta = null;
  if (ehGrupo) {
    try { meta = await sock.groupMetadata(from); } catch {}
  }
  const participantes = meta?.participants || [];
  const admins = participantes.filter(p => p.admin === 'admin' || p.admin === 'superadmin').map(p => p.id);
  const ehAdmin = await ehAdminGrupo(sock, from, sender, msg);

  // HIDETAG / MARCAR TODOS
  if (['hidetag', 'totag', 'marcar', 'chamargeral'].includes(cmd)) {
    const mentions = participantes.map(p => p.id);
    const corpo = textoArg || `✦ *${pushName}* chamou todo mundo no grupo!`;
    await sock.sendMessage(from, { text: decorarNatal('Chamado Geral', corpo), mentions }, { quoted: msg });
    return true;
  }

  // ENQUETE NATIVA DO WHATSAPP!
  if (cmd === 'enquete' || cmd === 'votacao') {
    const partes = textoArg.split('|').map(x => x.trim()).filter(Boolean);
    if (partes.length < 3) {
      await sock.sendMessage(from, {
        text: decorarNatal('Criar Enquete', 'Separe a pergunta e as opções com `|`!\n› Exemplo: *!enquete Melhor comida? | Pizza | Hambúrguer | Sushi*')
      }, { quoted: msg });
      return true;
    }
    const [pergunta, ...opcoes] = partes;
    try {
      await sock.sendMessage(from, {
        poll: { name: `✦ ${pergunta}`, values: opcoes.slice(0, 10), selectableCount: 1 }
      });
    } catch {
      await sock.sendMessage(from, { text: decorarNatal(`Enquete · ${pergunta}`, opcoes.map((o, i) => `${i + 1}. ${o}`).join('\n')) }, { quoted: msg });
    }
    return true;
  }

  // SORTEAR MEMBRO(S) DO GRUPO
  if (['sortearmembro', 'sortear2', 'sortearduo', 'sorteartime'].includes(cmd)) {
    if (!participantes.length) {
      await sock.sendMessage(from, { text: decorarNatal('Sorteio', 'Não consegui ler a lista de membros do grupo.') }, { quoted: msg });
      return true;
    }
    const qtd = cmd === 'sortearmembro' ? 1 : cmd === 'sorteartime' ? Math.min(4, participantes.length) : Math.min(2, participantes.length);
    const embaralhados = [...participantes].sort(() => Math.random() - 0.5).slice(0, qtd);
    const mentions = embaralhados.map(p => p.id);
    const nomes = embaralhados.map((p, i) => `${i + 1}. @${p.id.split('@')[0]}`).join('\n');
    await sock.sendMessage(from, {
      text: decorarNatal('Sorteio do Grupo', `★ *Sorteado(s):*\n${nomes}`),
      mentions
    }, { quoted: msg });
    return true;
  }

  // FECHAR / ABRIR GRUPO
  if (['fechargrupo', 'trancargrupo', 'abrirgrupo', 'destrancargrupo'].includes(cmd)) {
    if (!ehAdmin) {
      await sock.sendMessage(from, { text: decorarNatal('Permissão', '◈ Apenas administradores podem abrir ou fechar o grupo.') }, { quoted: msg });
      return true;
    }
    const fechar = cmd === 'fechargrupo' || cmd === 'trancargrupo';
    try {
      await sock.groupSettingUpdate(from, fechar ? 'announcement' : 'not_announcement');
      await sock.sendMessage(from, { text: decorarNatal(fechar ? 'Grupo Fechado' : 'Grupo Aberto', fechar ? '◈ Agora apenas administradores podem enviar mensagens.' : '✦ Todos os membros podem conversar livremente!') }, { quoted: msg });
    } catch {
      await sock.sendMessage(from, { text: decorarNatal('Aviso', '✕ Preciso ser *administrador do grupo* para alterar esta configuração!') }, { quoted: msg });
    }
    return true;
  }

  // PROMOVER / REBAIXAR / REMOVER
  if (['promover', 'rebaixar', 'banir', 'removermembro'].includes(cmd)) {
    if (!ehAdmin) {
      await sock.sendMessage(from, { text: decorarNatal('Permissão', '◈ Apenas administradores podem usar este comando.') }, { quoted: msg });
      return true;
    }
    const alvo = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
      || msg.message?.extendedTextMessage?.contextInfo?.participant;
    if (!alvo) {
      await sock.sendMessage(from, { text: decorarNatal(`Admin · !${cmd}`, `Marque ou responda a pessoa! Exemplo: *!${cmd} @pessoa*`) }, { quoted: msg });
      return true;
    }
    const acao = cmd === 'promover' ? 'promote' : cmd === 'rebaixar' ? 'demote' : 'remove';
    try {
      await sock.groupParticipantsUpdate(from, [alvo], acao);
      await sock.sendMessage(from, { text: decorarNatal('Ação Executada', `✦ Comando *!${cmd}* aplicado em @${alvo.split('@')[0]}!`), mentions: [alvo] }, { quoted: msg });
    } catch {
      await sock.sendMessage(from, { text: decorarNatal('Aviso', '✕ Não consegui executar (verifique se o bot é administrador do grupo!).') }, { quoted: msg });
    }
    return true;
  }

  // LINK DO GRUPO
  if (cmd === 'linkgrupo' || cmd === 'revogarlink') {
    try {
      if (cmd === 'revogarlink') await sock.groupRevokeInvite(from);
      const code = await sock.groupInviteCode(from);
      await sock.sendMessage(from, { text: decorarNatal('Link do Grupo', `◈ https://chat.whatsapp.com/${code}`) }, { quoted: msg });
    } catch {
      await sock.sendMessage(from, { text: decorarNatal('Link', '✕ Preciso ser admin do grupo para gerar o link de convite!') }, { quoted: msg });
    }
    return true;
  }

  // CONFIGURAÇÕES SALVAS NO BANCO DO GRUPO
  if (cmd === 'bemvindoon' || cmd === 'bemvindooff') { cfg.bemvindo = cmd === 'bemvindoon'; saveDB('grupos_config', db); }
  if (cmd === 'antilinkon' || cmd === 'antilinkoff') { cfg.antilink = cmd === 'antilinkon'; saveDB('grupos_config', db); }
  if (['botoff', 'desativarbot', 'silenciabot', 'boton', 'ativarbot'].includes(cmd)) {
    if (!ehAdmin) { await sock.sendMessage(from, { text: decorarNatal('Permissão', '◈ Apenas administradores podem ligar/desligar o bot no grupo.') }, { quoted: msg }); return true; }
    const desligar = ['botoff', 'desativarbot', 'silenciabot'].includes(cmd);
    cfg.botDesativado = desligar;
    saveDB('grupos_config', db);
    await sock.sendMessage(from, { text: decorarNatal(desligar ? 'Bot Desativado no Grupo' : 'Bot Reativado no Grupo', desligar ? '◈ O bot foi pausado neste grupo! Para religar, um admin deve enviar *!boton* ou *!ativarbot*.' : '✦ O ViperBot está ativo novamente neste grupo!') }, { quoted: msg });
    return true;
  }
  if (['leveloff', 'desativarlevel', 'levelon', 'ativarlevel'].includes(cmd)) {
    if (!ehAdmin) { await sock.sendMessage(from, { text: decorarNatal('Permissão', '◈ Apenas administradores podem configurar o level automático.') }, { quoted: msg }); return true; }
    const desligar = cmd === 'leveloff' || cmd === 'desativarlevel';
    cfg.levelDesativado = desligar;
    saveDB('grupos_config', db);
    await sock.sendMessage(from, { text: decorarNatal(desligar ? 'Level Automático Desativado' : 'Level Automático Ativado', desligar ? '◈ A contagem e avisos automáticos de level por mensagem foram desativados neste grupo!' : '✦ O sistema de level automático por mensagem foi reativado neste grupo!') }, { quoted: msg });
    return true;
  }
  if (cmd === 'definirregras' && textoArg) { cfg.regras = textoArg; saveDB('grupos_config', db); }
  if (cmd === 'fixaraviso' && textoArg) { cfg.aviso = textoArg; saveDB('grupos_config', db); }

  if (cmd === 'advertir') {
    const alvo = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0] || msg.message?.extendedTextMessage?.contextInfo?.participant;
    if (alvo) {
      cfg.advertencias[alvo] = (cfg.advertencias[alvo] || 0) + 1;
      saveDB('grupos_config', db);
      await sock.sendMessage(from, {
        text: decorarNatal('Advertência Registrada', `◈ @${alvo.split('@')[0]} recebeu uma advertência (*${cfg.advertencias[alvo]}/3*).`),
        mentions: [alvo]
      }, { quoted: msg });
      return true;
    }
  }

  if (cmd === 'dadosgrupo' || cmd === 'statusgrupo' || cmd === 'checarconfig') {
    await sock.sendMessage(from, {
      text: decorarNatal(
        meta?.subject || 'Configurações do Grupo',
        `◈ *Membros:* ${participantes.length} │ *Admins:* ${admins.length}\n` +
        `◈ *Boas-Vindas:* ${cfg.bemvindo ? 'Ativo ✦' : 'Desativado'}\n` +
        `◈ *Bot no Grupo:* ${cfg.botDesativado ? 'Desativado ✕' : 'Ativo ✦'}\n` +
        `◈ *Level Automático:* ${cfg.levelDesativado ? 'Desativado ✕' : 'Ativo ✦'}\n` +
        `◈ *Anti-Link:* ${cfg.antilink ? 'Ativo ✦' : 'Desativado'}\n` +
        `◈ *Aviso Fixado:* ${cfg.aviso}`
      )
    }, { quoted: msg });
    return true;
  }

  const extras = {
    regrasgrupo: `◈ *Regras do Grupo:*\n${cfg.regras}`,
    veraviso: `◈ *Aviso Fixado:*\n${cfg.aviso}`,
    contarmembros: `◈ Este grupo tem *${participantes.length} membro(s)* e *${admins.length} administrador(es)*.`,
    listaadmins: `◈ *Admins:*\n${admins.map(a => `✦ @${a.split('@')[0]}`).join('\n') || 'Nenhum'}`,
    idgrupo: `◈ ID do Grupo: \`${from}\``,
    guiaadmin: '◈ *Destaques de Administração:*\n• *!hidetag <texto>* — Marca todos discretamente\n• *!enquete Pergunta | Op1 | Op2*\n• *!sortearmembro* / *!sortearduo*\n• *!fechargrupo* / *!abrirgrupo*\n• *!promover @* / *!rebaixar @* / *!linkgrupo*\n• *!antilinkon* / *!bemvindoon* / *!definirregras*'
  };

  await sock.sendMessage(from, {
    text: decorarNatal(`Admin · ${cmd}`, extras[cmd] || `✦ Configuração *!${cmd}* atualizada no grupo!`),
    mentions: cmd === 'listaadmins' ? admins : undefined
  }, { quoted: msg });
  return true;
}

module.exports = { handleGrupos, ALL_GRUPOS_COMMANDS };
