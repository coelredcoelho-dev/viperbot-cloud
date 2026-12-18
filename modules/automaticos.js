const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { getGroupSettings, updateGroupSettings } = require('../utils/groupConfig');
const { decorarNatal, escolher } = require('../utils/natal');
const { gerarCardBoasVindas } = require('../utils/graphics');
const { criarStickerRapido } = require('../utils/mediaEngine');
const { enviarAkumatizadoCompleto, akumaList } = require('./miraculous');
const { loadDB, saveDB } = require('../utils/db');
const { verificarAdmin } = require('./personalizar');

const AUTO_MAP = {
  autoboasvindas: { campo: 'autoBoasVindas', nome: 'Boas-Vindas Automáticas', desc: 'Recebe novos membros automaticamente com menção' },
  autodespedida:  { campo: 'autoDespedida',  nome: 'Despedida Automática',   desc: 'Avisa quando alguém sai do grupo' },
  autofigurinha:  { campo: 'autoFigurinha',  nome: 'Auto-Figurinha',         desc: 'Transforma fotos enviadas no grupo em figurinha 512x512' },
  autoreacao:     { campo: 'autoReacao',     nome: 'Auto-Reação',            desc: 'Reage automaticamente a fotos, áudios e palavras-chave' },
  autolevel:      { campo: 'levelDesativado', invertido: true, nome: 'Level Automático', desc: 'Conta XP e envia Level Up por mensagens' },
  autoantilink:   { campo: 'autoAntiLink',   nome: 'Anti-Link Automático',   desc: 'Apaga links de outros grupos automaticamente' },
  autoantiflood:  { campo: 'autoAntiFlood',  nome: 'Anti-Flood Automático',  desc: 'Avisa automaticamente quem mandar spam rápido demais' },
  autoresposta:   { campo: 'autoResposta',   nome: 'Auto-Resposta',          desc: 'Responde cumprimentos ("bom dia", "boa noite", "luka")' },
  autoakuma:      { campo: 'autoAkuma',      nome: 'Alerta de Akuma Auto',   desc: 'A cada 30 mensagens dispara um Akumatizado no grupo' },
  autogolds:      { campo: 'autoGolds',      nome: 'Chuva de Golds Auto',    desc: 'Dá bônus de Golds automaticamente por conversa ativa' },
  autokwami:      { campo: 'autoKwami',      nome: 'Fala do Kwami Auto',     desc: 'De vez em quando o Kwami do membro aparece falando Simih!' }
};

const ALL_AUTOMATICOS_COMMANDS = [
  'autostatus', 'autoligartodos', 'autodesligartodos',
  ...Object.keys(AUTO_MAP)
];

// Contadores em memória (leves e rápidos)
const msgCounterGrupo = new Map();
const floodTracker = new Map();

// verificarAdmin importado de personalizar.js (suporte @lid + @s.whatsapp.net)

async function handleAutomaticos(cmd, ctx) {
  const { sock, from, msg, sender, args } = ctx;
  if (!ALL_AUTOMATICOS_COMMANDS.includes(cmd)) return false;

  const { auto } = getGroupSettings(from);

  if (cmd === 'autostatus') {
    const linhas = Object.entries(AUTO_MAP).map(([c, info]) => {
      const ligado = info.invertido ? !auto[info.campo] : Boolean(auto[info.campo]);
      return `│♪│ ${ligado ? '✦ ON ' : '✕ OFF'} · *!${c}* — _${info.nome}_`;
    }).join('\n');
    await sock.sendMessage(from, {
      text: decorarNatal('Painel de Automáticos', `${linhas}\n\n› ADMs podem alternar usando *!comando on* ou *!comando off* (ou só *!comando*!).`)
    }, { quoted: msg });
    return true;
  }

  const ehAdmin = await verificarAdmin(sock, from, sender, msg);
  if (!ehAdmin) {
    await sock.sendMessage(from, {
      text: decorarNatal('Acesso Restrito · ADMs', '◈ Apenas *administradores* podem ligar ou desligar recursos automáticos no grupo!')
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'autoligartodos' || cmd === 'autodesligartodos') {
    const ligar = cmd === 'autoligartodos';
    updateGroupSettings(from, 'auto', {
      autoBoasVindas: ligar,
      autoDespedida: ligar,
      autoReacao: ligar,
      levelDesativado: !ligar,
      autoAntiLink: ligar,
      autoAntiFlood: ligar,
      autoResposta: ligar,
      autoAkuma: ligar,
      autoGolds: ligar,
      autoKwami: ligar,
      autoFigurinha: false // mantem autoFigurinha manual pra nao poluir toda foto sem querer
    });
    await sock.sendMessage(from, {
      text: decorarNatal(ligar ? 'Automáticos Ligados!' : 'Automáticos Desligados!', ligar ? '✦ Todos os automáticos principais foram ativados neste grupo! (Use *!autofigurinha on* à parte se quiser toda foto virando figurinha.)' : '◈ Todos os recursos automáticos foram desligados neste grupo.')
    }, { quoted: msg });
    return true;
  }

  const info = AUTO_MAP[cmd];
  if (info) {
    const arg = (args[0] || '').toLowerCase();
    const atualLigado = info.invertido ? !auto[info.campo] : Boolean(auto[info.campo]);
    const novoLigado = arg === 'on' || arg === 'ligar' || arg === '1'
      ? true
      : arg === 'off' || arg === 'desligar' || arg === '0'
        ? false
        : !atualLigado;

    const valorSalvar = info.invertido ? !novoLigado : novoLigado;
    updateGroupSettings(from, 'auto', { [info.campo]: valorSalvar });
    await sock.sendMessage(from, {
      text: decorarNatal(
        `${info.nome} · ${novoLigado ? 'ATIVADO' : 'DESATIVADO'}`,
        `${novoLigado ? '✦ Ligado com sucesso neste grupo!' : '◈ Desligado neste grupo.'}\n◈ _${info.desc}_`
      )
    }, { quoted: msg });
    return true;
  }

  return false;
}

/**
 * EXECUTA OS EVENTOS AUTOMÁTICOS EM MENSAGENS NORMAIS DO GRUPO
 */
async function processarAutomaticosMensagem(sock, from, msg, sender, pushName, texto, enviarFalaKwamiAuto) {
  if (!from.endsWith('@g.us') || msg.key?.fromMe) return;
  const { auto } = getGroupSettings(from);

  // 1. Auto-AntiLink
  if (auto.autoAntiLink && /chat\.whatsapp\.com\/[A-Za-z0-9]+/i.test(texto)) {
    try {
      await sock.sendMessage(from, { delete: msg.key });
      await sock.sendMessage(from, {
        text: decorarNatal('Anti-Link Automático', `◈ @${sender.split('@')[0]}, links de grupos não são permitidos aqui!`),
        mentions: [sender]
      });
    } catch {}
    return;
  }

  // 2. Auto-AntiFlood (6 mensagens em menos de 7 segundos)
  if (auto.autoAntiFlood) {
    const chave = `${from}_${sender}`;
    const agora = Date.now();
    const arr = (floodTracker.get(chave) || []).filter(t => agora - t < 7000);
    arr.push(agora);
    floodTracker.set(chave, arr);
    if (arr.length === 6) {
      floodTracker.set(chave, []);
      await sock.sendMessage(from, {
        text: decorarNatal('Anti-Flood', `◈ Calma aí, @${sender.split('@')[0]}! Sem floodar o chat (っ˘ω˘ς )`),
        mentions: [sender]
      }, { quoted: msg }).catch(() => {});
    }
  }

  // 3. Auto-Figurinha (quando mandam foto sem comando)
  if (auto.autoFigurinha && msg.message?.imageMessage && !texto.startsWith('!')) {
    try {
      const stream = await downloadContentFromMessage(msg.message.imageMessage, 'image');
      let buf = Buffer.from([]);
      for await (const chunk of stream) buf = Buffer.concat([buf, chunk]);
      const webp = await criarStickerRapido(buf, { ext: 'jpg', animado: false });
      await sock.sendMessage(from, { sticker: webp }, { quoted: msg });
    } catch {}
  }

  // 4. Auto-Reação em mídias ou palavras especiais
  if (auto.autoReacao && !texto.startsWith('!')) {
    const low = texto.toLowerCase();
    let emo = null;
    if (msg.message?.imageMessage) emo = '📸';
    else if (msg.message?.audioMessage) emo = '🎧';
    else if (/\b(luka|viperion)\b/.test(low)) emo = '🎸';
    else if (/\b(miraculous|ladybug|cat noir|kwami)\b/.test(low)) emo = '🐞';
    else if (/\b(natal|neve)\b/.test(low)) emo = '❄️';
    else if (/\b(kkkk|haha|rsrs)\b/.test(low)) emo = '😂';
    if (emo) {
      await sock.sendMessage(from, { react: { text: emo, key: msg.key } }).catch(() => {});
    }
  }

  // 5. Auto-Resposta amigável
  if (auto.autoResposta && texto && !texto.startsWith('!')) {
    const low = texto.toLowerCase().trim();
    if (/^(bom dia|bom diaa+)/.test(low)) {
      await sock.sendMessage(from, { text: decorarNatal('Bom Dia!', `✧ Bom dia, *${pushName}*! Que o seu dia tenha uma melodia leve e boa!`) }, { quoted: msg }).catch(() => {});
    } else if (/^(boa noite|boa noitee+)/.test(low)) {
      await sock.sendMessage(from, { text: decorarNatal('Boa Noite!', `❄ Boa noite, *${pushName}*! Durma bem e descanse bastante!`) }, { quoted: msg }).catch(() => {});
    } else if (/^(oi bot|ola bot|olá bot|eai bot)$/.test(low)) {
      await sock.sendMessage(from, { text: decorarNatal('Olá!', `♪ Oi, *${pushName}*! Digite *!menu* ou *!ajuda* quando quiser explorar meus comandos!`) }, { quoted: msg }).catch(() => {});
    }
  }

  // Contagem periódica de mensagens no grupo para Auto-Golds, Auto-Kwami e Auto-Akuma
  const count = (msgCounterGrupo.get(from) || 0) + 1;
  msgCounterGrupo.set(from, count);

  // 6. Auto-Golds (a cada 12 mensagens, dá +75 Golds de bônus de atividade!)
  if (auto.autoGolds && count % 12 === 0) {
    const gdb = loadDB('golds_vida', {});
    if (gdb[sender]) {
      gdb[sender].carteira = (gdb[sender].carteira || 0) + 75;
      saveDB('golds_vida', gdb);
      await sock.sendMessage(from, {
        text: decorarNatal('Bônus Automático de Golds', `✦ @${sender.split('@')[0]} ganhou *+75 G* por movimentar o grupo!`),
        mentions: [sender]
      }).catch(() => {});
    }
  }

  // 7. Auto-Kwami Simih (a cada 20 mensagens, o Kwami do usuário fala sozinho!)
  if (false && auto.autoKwami && count % 20 === 0 && typeof enviarFalaKwamiAuto === 'function') {
    await enviarFalaKwamiAuto(sock, from, msg, sender, pushName).catch(() => {});
  }

  // 8. Auto-Akuma (a cada 35 mensagens, aparece um Akumatizado surpresa em Paris!)
  if (auto.autoAkuma && count % 35 === 0) {
    const vilao = escolher(akumaList);
    await enviarAkumatizadoCompleto(sock, from, msg, vilao).catch(() => {});
  }
}

/**
 * EVENTO AUTOMÁTICO DE ENTRADA / SAÍDA DE MEMBROS NO GRUPO
 */
async function processarEntradaSaidaGrupo(sock, update) {
  const { id: from, participants, action } = update || {};
  if (!from || !Array.isArray(participants) || !participants.length) return;

  // IMPORTANTE v48: separa corretamente ENTRADA (add), SAÍDA (remove/leave) e PROMOÇÃO A ADM (promote)!
  // Nunca mais envia "Até Breve / saiu do grupo" quando alguém vira ADM ou perde ADM!
  const { pers, auto } = getGroupSettings(from);
  const ehEntrada = action === 'add';
  const ehSaida = action === 'remove' || action === 'leave';
  const ehPromocao = action === 'promote';

  if (!ehEntrada && !ehSaida && !ehPromocao) return; // demote / outros eventos ignorados silenciosamente!
  if (ehEntrada && !auto.autoBoasVindas) return;
  if (ehSaida && !auto.autoDespedida) return;

  const { resolverNomeLimpo, limparNumero } = require('../utils/jidResolver');
  let nomeGrupo = 'Nosso Grupo';
  let totalMembros = 1;
  try {
    const meta = await sock.groupMetadata(from);
    if (meta?.subject) nomeGrupo = meta.subject;
    if (meta?.participants?.length) totalMembros = meta.participants.length;
  } catch {}

  for (const jid of participants) {
    const num = limparNumero(jid) || String(jid || '').split('@')[0];
    const nomeLimpo = resolverNomeLimpo(jid, num);
    const tag = `@${num}`;

    try {
      // 1. PROMOÇÃO A ADM (mensagem própria e elegante!)
      if (ehPromocao) {
        const msgAdm = decorarNatal(
          '👑 Novo(a) Administrador(a)!',
          `✨ ${tag} (*${nomeLimpo}*) agora se tornou *Administrador(a)* de *${nomeGrupo}*!\n🎄 Parabéns pela confiança e pelo cargo!`,
          '',
          from
        );
        await sock.sendMessage(from, { text: msgAdm, mentions: [jid] });
        continue;
      }

      // 2. BOAS-VINDAS (add) OU DESPEDIDA REAL (remove / leave)
      const modelo = ehEntrada ? pers.bemvindoMsg : pers.despedidaMsg;
      const textoFinal = modelo.replace(/\{user\}/g, tag).replace(/\{grupo\}/g, nomeGrupo);
      const caption = decorarNatal(ehEntrada ? 'Bem-Vindo(a)!' : 'Até Breve!', textoFinal, '', from);

      if (ehEntrada) {
        let avatarUrl = null;
        try { avatarUrl = await sock.profilePictureUrl(jid, 'image'); } catch {}
        const card = await gerarCardBoasVindas({ nome: nomeLimpo, avatarUrl, nomeGrupo, totalMembros });
        if (card) {
          await sock.sendMessage(from, { image: card, caption, mentions: [jid] });
          continue;
        }
      }
      await sock.sendMessage(from, { text: caption, mentions: [jid] });
    } catch {}
  }
}

module.exports = {
  handleAutomaticos,
  processarAutomaticosMensagem,
  processarEntradaSaidaGrupo,
  ALL_AUTOMATICOS_COMMANDS
};
