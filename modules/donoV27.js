const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, aplicarFonte, estilizarBoldItalic, paraSmallCaps } = require('../utils/natal');
const { resolverJidUnificado, acharOuMigrarRegistro, resolverArrobaOuNome, limparNumero } = require('../utils/jidResolver');
const { backupCompletoNuvem } = require('../utils/cloudStorage');
const { botState } = require('../utils/botState');

const ALL_DONO_V27_COMMANDS = [
  'menudono', 'paineldono', 'donoajuda',
  // Economia Dono (além de !adddinheiro / !removerdinheiro / !setdinheiro em golds.js)
  'darvipgolds', 'zerargolds',
  // Redes Sociais Dono (seguidores, verificado, reset)
  'addseguidores', 'remseguidores', 'setseguidoresdono', 'darverificado', 'tirarverificado', 'resetperfilrede',
  // Level / XP Dono
  'addxp', 'setlevel', 'zerarlevel',
  // Kwami & Pets Dono
  'setvinculo', 'darkwagatama', 'setnivelpet',
  // Sistema & Controle do Bot Dono
  'backupagora', 'statussistema', 'broadcastgrupos', 'setstatusbio', 'sairgrupo', 'entrarlink'
];

function ehNumeroDoBot(sock, msg, sender) {
  if (msg?.key?.fromMe) return true;
  const botNum = limparNumero(sock?.user?.id || process.env.NUMERO || '');
  const botLid = limparNumero(sock?.user?.lid || '');
  const sNum = limparNumero(sender);
  const sPn = limparNumero(msg?.key?.participantPn || msg?.key?.senderPn || '');
  if (botNum && (sNum === botNum || sPn === botNum)) return true;
  if (botLid && (sNum === botLid || sPn === botLid)) return true;
  return false;
}

async function handleDonoV27(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_DONO_V27_COMMANDS.includes(cmd)) return false;

  // SEGURANÇA MÁXIMA: SOMENTE O PRÓPRIO NÚMERO DO BOT PODE USAR ESTES COMANDOS!
  if (!ehNumeroDoBot(sock, msg, sender)) {
    await sock.sendMessage(from, {
      text: decorarNatal('🔒 Acesso Restrito · Número do Bot', '◈ Este menu e seus comandos são *exclusivos do número principal do bot*!')
    }, { quoted: msg });
    return true;
  }

  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const mentioned = m?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
    || m?.extendedTextMessage?.contextInfo?.participant
    || null;
  const textoArg = args.join(' ').trim();
  const botJid = sock?.user?.id ? `${limparNumero(sock.user.id)}@s.whatsapp.net` : sender;
  const alvoJid = mentioned || botJid;
  const alvoUnif = resolverJidUnificado(alvoJid);
  const alvoNome = resolverArrobaOuNome(alvoJid, mentioned ? 'Membro' : 'Bot');

  // ==================== 1. !MENUDONO (TODOS OS COMANDOS EM 1 ÚNICA MENSAGEM!) ====================
  if (['menudono', 'paineldono', 'donoajuda'].includes(cmd)) {
    const msgUnica =
      `╭─ ୨ৎ 𓂃 ࣪˖ ♛ ━━ ∞ ━━ ♛ ˖ ࣪ 𓂃 ୨ৎ ─╮\n` +
      `   ♛ ✦ *${aplicarFonte('Menu Exclusivo do Dono', 'boldScript')}* ✦ ♛\n` +
      `   ༄° _${paraSmallCaps('controle absoluto · exclusivo do número do bot')}_ °༄\n` +
      `╰─ 𓂃 ࣪˖ ✦ ━━ ∞ ━━ ✦ ˖ ࣪ 𓂃 ─╯\n\n` +
      `╭─ ୨ৎ 💰 *${estilizarBoldItalic('Economia & Golds')}* ✧\n` +
      `│ ✦ *!adddinheiro <valor> [@membro]* — Adiciona Golds (sem @ = no bot!)\n` +
      `│ ✦ *!removerdinheiro <valor> [@membro]* — Remove Golds\n` +
      `│ ✦ *!setdinheiro <valor> [@membro]* — Define saldo exato\n` +
      `│ ✦ *!darvipgolds [@membro]* — Pacote VIP (+50.000 Golds)\n` +
      `│ ✦ *!zerargolds @membro* — Zera a conta de Golds\n` +
      `╰ 𓂃 ࣪˖ ◈ »\n\n` +
      `╭─ ୨ৎ 🐦 *${estilizarBoldItalic('Redes Sociais (X / Insta / TikTok)')}* ✧\n` +
      `│ ✦ *!addseguidores @membro <qtd>* — Soma seguidores na conta ativa\n` +
      `│ ✦ *!remseguidores @membro <qtd>* — Remove seguidores\n` +
      `│ ✦ *!setseguidoresdono @membro <valor>* — Define texto livre (ex: 10M)\n` +
      `│ ✦ *!darverificado @membro [azul/ouro/cinza]* — Dá selo verificado\n` +
      `│ ✦ *!tirarverificado @membro* — Remove selo verificado\n` +
      `│ ✦ *!resetperfilrede @membro* — Reseta perfil social neste grupo\n` +
      `╰ 𓂃 ࣪˖ ◈ »\n\n` +
      `╭─ ୨ৎ ⭐ *${estilizarBoldItalic('Level, XP, Kwamis & Pets')}* ✧\n` +
      `│ ✦ *!addxp @membro <qtd>* — Adiciona XP no grupo\n` +
      `│ ✦ *!setlevel @membro <nível>* — Define nível exato\n` +
      `│ ✦ *!zerarlevel @membro* — Reseta nível para 1\n` +
      `│ ✦ *!setvinculo @membro <0-100>* — Define vínculo com Kwami\n` +
      `│ ✦ *!darkwagatama @membro* — Libera Kwagatama instantâneo\n` +
      `│ ✦ *!setnivelpet @membro <nível>* — Define nível do Pet\n` +
      `╰ 𓂃 ࣪˖ ◈ »\n\n` +
      `╭─ ୨ৎ ⚙️ *${estilizarBoldItalic('Sistema & Controle Total')}* ✧\n` +
      `│ ✦ *!backupagora* — Força backup completo (Bancos + Mídias + Snapshot)\n` +
      `│ ✦ *!modoantiban <seguro/extremo/normal/status>* — Escudo Anti-Ban WhatsApp\n` +
      `│ ✦ *!pausarbotglobal [min]* / *!retomarbotglobal* — Pausa/retoma o bot todo\n` +
      `│ ✦ *!statussistema* — RAM, Uptime, Mensagens, Erros Decrypt & Nuvem\n` +
      `│ ✦ *!broadcastgrupos <aviso>* — Envia comunicado em todos os grupos\n` +
      `│ ✦ *!setstatusbio <texto>* — Altera o Recado (Bio) do WhatsApp do bot\n` +
      `│ ✦ *!entrarlink <link>* — Faz o bot entrar em um grupo pelo link\n` +
      `│ ✦ *!sairgrupo* — Faz o bot sair deste grupo\n` +
      `╰─ 𓂃 ࣪˖ ✦ ━━ ∞ ━━ ✦ ˖ ࣪ 𓂃 ─╯\n` +
      `  (｡•̀ᴗ-)✧  © ${aplicarFonte('ViperBot v27 · Dono', 'script')} · ∞`;

    await sock.sendMessage(from, { text: msgUnica }, { quoted: msg });
    return true;
  }

  // ==================== 2. ECONOMIA DONO ====================
  if (cmd === 'darvipgolds' || cmd === 'zerargolds') {
    const gdb = loadDB('golds_vida', {});
    if (!gdb[alvoUnif]) gdb[alvoUnif] = { id: alvoUnif, nome: alvoNome, carteira: 500, banco: 250, investido: 0, valorCasa: 0 };
    if (cmd === 'darvipgolds') {
      gdb[alvoUnif].carteira = (gdb[alvoUnif].carteira || 0) + 50000;
      saveDB('golds_vida', gdb);
      await sock.sendMessage(from, { text: decorarNatal('♛ Pacote VIP Entregue!', `✦ *+50.000 Golds* adicionados à carteira de *${alvoNome}*!`) }, { quoted: msg });
    } else {
      gdb[alvoUnif].carteira = 0; gdb[alvoUnif].banco = 0; gdb[alvoUnif].investido = 0;
      saveDB('golds_vida', gdb);
      await sock.sendMessage(from, { text: decorarNatal('Conta Zerada', `◈ Saldo de Golds de *${alvoNome}* zerado para *0 G*.`) }, { quoted: msg });
    }
    return true;
  }

  // ==================== 3. REDES SOCIAIS DONO (SEGUIDORES, VERIFICADO, RESET) ====================
  if (['addseguidores', 'remseguidores', 'setseguidoresdono', 'darverificado', 'tirarverificado', 'resetperfilrede'].includes(cmd)) {
    const allDb = loadDB('redes_perfis_por_grupo_v27', {});
    if (!allDb[from]) allDb[from] = {};
    const gDb = allDb[from];
    const { chave, reg } = acharOuMigrarRegistro(gDb, alvoJid);
    if (!reg && cmd !== 'resetperfilrede') {
      await sock.sendMessage(from, { text: decorarNatal('Perfil Não Encontrado', `◈ *${alvoNome}* ainda não criou perfil neste grupo!`) }, { quoted: msg });
      return true;
    }

    if (cmd === 'resetperfilrede') {
      delete gDb[chave];
      saveDB('redes_perfis_por_grupo_v27', allDb);
      await sock.sendMessage(from, { text: decorarNatal('Perfil Social Resetado', `✦ Perfil de *${alvoNome}* neste grupo foi resetado!`) }, { quoted: msg });
      return true;
    }

    const alvoConta = (reg.contaAtiva === 2 && reg.contas?.[2]) ? reg.contas[2] : reg;

    if (cmd === 'darverificado' || cmd === 'tirarverificado') {
      alvoConta.verificado = cmd === 'darverificado';
      alvoConta.verificadoManualDono = cmd === 'darverificado';
      const corArg = args.find(a => /^(azul|ouro|gold|cinza|gray)$/i.test(a));
      if (corArg) alvoConta.corVerificado = corArg.toLowerCase();
      saveDB('redes_perfis_por_grupo_v27', allDb);
      await sock.sendMessage(from, { text: decorarNatal('Selo Verificado', `✦ Selo de *${alvoNome}* ${cmd === 'darverificado' ? `ATIVADO (${alvoConta.corVerificado || 'azul'}) ✓` : 'REMOVIDO ✕'}!`) }, { quoted: msg });
      return true;
    }

    if (cmd === 'setseguidoresdono') {
      const val = args.filter(a => !a.startsWith('@')).join(' ').trim();
      if (!val) { await sock.sendMessage(from, { text: decorarNatal('Definir Seguidores', 'Ex: *!setseguidoresdono @membro 10M*') }, { quoted: msg }); return true; }
      alvoConta.seguidores = val.slice(0, 14);
      saveDB('redes_perfis_por_grupo_v27', allDb);
      await sock.sendMessage(from, { text: decorarNatal('Seguidores Atualizados!', `✦ *${alvoNome}* agora tem *${alvoConta.seguidores}* seguidores!`) }, { quoted: msg });
      return true;
    }

    const numArg = args.find(a => /^\d+$/.test(a.replace(/[.,]/g, '')));
    const qtd = parseInt(String(numArg || '').replace(/[.,]/g, ''), 10);
    if (!qtd || qtd <= 0) {
      await sock.sendMessage(from, { text: decorarNatal('Alterar Seguidores', `Informe a quantidade! Ex: *!${cmd} @membro 5000*`) }, { quoted: msg });
      return true;
    }
    const atualNum = parseInt(String(alvoConta.seguidores || '0').replace(/\D/g, ''), 10) || 0;
    const novoVal = cmd === 'addseguidores' ? (atualNum + qtd) : Math.max(0, atualNum - qtd);
    alvoConta.seguidores = String(novoVal);
    saveDB('redes_perfis_por_grupo_v27', allDb);
    await sock.sendMessage(from, {
      text: decorarNatal('Seguidores Alterados!', `✦ *${alvoNome}*: ${cmd === 'addseguidores' ? '+' : '-'}${qtd.toLocaleString('pt-BR')} → agora tem *${novoVal.toLocaleString('pt-BR')}* seguidores!`)
    }, { quoted: msg });
    return true;
  }

  // ==================== 4. LEVEL, XP, KWAMI & PETS DONO ====================
  if (['addxp', 'setlevel', 'zerarlevel'].includes(cmd)) {
    const lDb = loadDB('level_por_grupo', {});
    if (!lDb[from]) lDb[from] = {};
    const { chave, reg } = acharOuMigrarRegistro(lDb[from], alvoJid);
    const u = reg || { id: chave, nome: alvoNome, msgs: 1, xp: 0, level: 1, hoje: 0, ultimaMsgTs: Date.now() };
    const n = parseInt(args.find(a => /^\d+$/.test(a)) || '0', 10);
    if (cmd === 'zerarlevel') { u.level = 1; u.xp = 0; }
    else if (cmd === 'setlevel') { u.level = Math.max(1, n || 1); u.xp = 0; }
    else { u.xp = (u.xp || 0) + Math.max(1, n || 500); }
    lDb[from][chave] = u;
    saveDB('level_por_grupo', lDb);
    await sock.sendMessage(from, { text: decorarNatal('⭐ Level Atualizado!', `✦ *${alvoNome}* agora está no *Nível ${u.level}* (${u.xp} XP)!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setvinculo' || cmd === 'darkwagatama') {
    const kdb = loadDB('kwamis_users', {});
    if (!kdb[alvoUnif]) kdb[alvoUnif] = { portador: alvoNome, kwamiId: 'sass', energia: 100, vinculo: 50, fome: 30, saciedade: 70 };
    if (cmd === 'darkwagatama') {
      kdb[alvoUnif].vinculo = 100;
      const evoDb = loadDB('kwami_evolucoes_v20', {});
      if (!evoDb[alvoUnif]) evoDb[alvoUnif] = { nivelPoder: 5, magicarronsUsados: [], formasDesbloqueadas: [], talismasRecebidos: [] };
      evoDb[alvoUnif].kwagatama = true;
      saveDB('kwami_evolucoes_v20', evoDb);
    } else {
      const v = Math.max(0, Math.min(100, parseInt(args.find(a => /^\d+$/.test(a)) || '100', 10)));
      kdb[alvoUnif].vinculo = v;
    }
    saveDB('kwamis_users', kdb);
    await sock.sendMessage(from, { text: decorarNatal('💚 Kwami Atualizado!', cmd === 'darkwagatama' ? `★ *Kwagatama* + Vínculo 100% concedidos para *${alvoNome}*!` : `✦ Vínculo de *${alvoNome}* definido para *${kdb[alvoUnif].vinculo}%*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setnivelpet') {
    const pdb = loadDB('pets_db', {});
    const { chave, reg } = acharOuMigrarRegistro(pdb, alvoJid);
    if (!reg) { await sock.sendMessage(from, { text: decorarNatal('Pet', `◈ *${alvoNome}* ainda não tem pet!`) }, { quoted: msg }); return true; }
    const nv = Math.max(1, parseInt(args.find(a => /^\d+$/.test(a)) || '10', 10));
    reg.nivel = nv;
    pdb[chave] = reg;
    saveDB('pets_db', pdb);
    await sock.sendMessage(from, { text: decorarNatal('🐾 Pet Atualizado!', `✦ O pet *${reg.nome}* de *${alvoNome}* agora é *Nível ${nv}*!`) }, { quoted: msg });
    return true;
  }

  // ==================== 5. SISTEMA DONO ====================
  if (cmd === 'backupagora') {
    const r = await backupCompletoNuvem();
    await sock.sendMessage(from, {
      text: decorarNatal('☁️ Backup Completo Executado!', r.ok ? `✦ Salvos *${r.bancos}* bancos, *${r.midias || 0}* mídias e *${r.sessao}* chaves + Snapshot diário!` : `⚠️ ${r.motivo || 'Falha no backup'}`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'statussistema') {
    const ram = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);
    const min = Math.floor(process.uptime() / 60);
    await sock.sendMessage(from, {
      text: decorarNatal(
        '⚙️ Status do Sistema · Dono',
        `🟢 *Online há:* ${min} min  │  *RAM:* ${ram} MB\n` +
        `☁️ *Nuvem:* ${botState.cloudStatus}\n` +
        `📨 *Mensagens:* ${botState.totalMensagensRecebidas}  │  *Comandos:* ${botState.totalComandosExecutados}\n` +
        `🔐 *Erros Decrypt:* ${botState.errosDecrypt}`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'setstatusbio') {
    if (!textoArg) { await sock.sendMessage(from, { text: decorarNatal('Bio do Bot', 'Ex: *!setstatusbio ViperBot v27 Online 24h*') }, { quoted: msg }); return true; }
    try {
      await sock.updateProfileStatus(textoArg.slice(0, 130));
      await sock.sendMessage(from, { text: decorarNatal('Bio Atualizada!', `✦ Recado do WhatsApp do bot alterado para:\n_${textoArg.slice(0, 130)}_`) }, { quoted: msg });
    } catch (e) {
      await sock.sendMessage(from, { text: decorarNatal('Erro', `✕ ${e.message}`) }, { quoted: msg });
    }
    return true;
  }

  if (cmd === 'broadcastgrupos') {
    if (!textoArg) { await sock.sendMessage(from, { text: decorarNatal('Broadcast', 'Ex: *!broadcastgrupos Bot atualizado para a v27!*') }, { quoted: msg }); return true; }
    try {
      const grupos = await sock.groupFetchAllParticipating();
      const ids = Object.keys(grupos || {});
      let env = 0;
      for (const gid of ids) {
        try {
          await sock.sendMessage(gid, { text: decorarNatal('📢 Comunicado Oficial', textoArg) });
          env++;
          await new Promise(r => setTimeout(r, 6500 + Math.floor(Math.random() * 2500)));
        } catch {}
      }
      await sock.sendMessage(from, { text: decorarNatal('Broadcast Concluído!', `✦ Comunicado enviado para *${env}/${ids.length}* grupo(s)!`) }, { quoted: msg });
    } catch (e) {
      await sock.sendMessage(from, { text: decorarNatal('Erro Broadcast', `✕ ${e.message}`) }, { quoted: msg });
    }
    return true;
  }

  if (cmd === 'entrarlink') {
    const mL = textoArg.match(/chat\.whatsapp\.com\/([A-Za-z0-9]+)/i);
    if (!mL) { await sock.sendMessage(from, { text: decorarNatal('Entrar por Link', 'Ex: *!entrarlink https://chat.whatsapp.com/...*') }, { quoted: msg }); return true; }
    try {
      await sock.groupAcceptInvite(mL[1]);
      await sock.sendMessage(from, { text: decorarNatal('Grupo Aceito!', '✦ Entrei no grupo pelo link informado!') }, { quoted: msg });
    } catch (e) {
      await sock.sendMessage(from, { text: decorarNatal('Erro ao Entrar', `✕ ${e.message}`) }, { quoted: msg });
    }
    return true;
  }

  if (cmd === 'sairgrupo' && from.endsWith('@g.us')) {
    await sock.sendMessage(from, { text: decorarNatal('Até logo!', '◈ Saindo deste grupo a pedido do dono.') }).catch(() => {});
    await sock.groupLeave(from).catch(() => {});
    return true;
  }

  return false;
}

module.exports = { handleDonoV27, ALL_DONO_V27_COMMANDS };
