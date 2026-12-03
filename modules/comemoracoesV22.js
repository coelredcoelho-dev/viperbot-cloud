const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');
const { gerarCardComemoracao } = require('../utils/cardsV22');

const ALL_COMEMORACOES_V22_COMMANDS = [
  // Aniversários & Lembrete Automático
  'registraraniversario', 'meuaniversario', 'aniversariantes', 'proximosaniversarios', 'veraniversarios',
  'felizaniversario', 'parabens', 'cantarparabens',
  // Zueiras de Aniversário (farinha, ovo, terra, água, bolo, confete!)
  'jogarfarinha', 'jogarovo', 'jogarterra', 'jogaragua', 'jogarbolo', 'jogarconfete',
  // Comemorações de Natal
  'feliznatal'
];

function numLimpo(j) {
  return String(j || '').split('@')[0].split(':')[0].replace(/\D/g, '');
}

function getDataHojeBR() {
  try {
    const parts = new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      day: '2-digit', month: '2-digit', year: 'numeric'
    }).formatToParts(new Date());
    const d = parts.find(p => p.type === 'day')?.value || '01';
    const m = parts.find(p => p.type === 'month')?.value || '01';
    const y = parts.find(p => p.type === 'year')?.value || '2026';
    return { ddmm: `${d}/${m}`, full: `${d}/${m}/${y}`, dia: parseInt(d, 10), mes: parseInt(m, 10) };
  } catch {
    const now = new Date();
    const d = String(now.getDate()).padStart(2, '0');
    const m = String(now.getMonth() + 1).padStart(2, '0');
    return { ddmm: `${d}/${m}`, full: `${d}/${m}/${now.getFullYear()}`, dia: now.getDate(), mes: now.getMonth() + 1 };
  }
}

function salvarAniversarioGrupo(from, sender, pushName, ddmm) {
  const db = loadDB('aniversarios_v22', {});
  if (!db[from]) db[from] = {};
  db[from][sender] = {
    id: sender,
    nome: pushName || numLimpo(sender),
    data: ddmm,
    ultimoAnuncioAno: ''
  };
  saveDB('aniversarios_v22', db);
}

/**
 * ROTINA AUTOMÁTICA DE ANIVERSÁRIOS (verifica a cada 15 min no fuso de Brasília e anuncia no grupo no dia!)
 */
let rotinaNiverTimer = null;
function iniciarRotinaAniversarios(getSockFn) {
  if (rotinaNiverTimer) return;
  const checar = async () => {
    const sock = typeof getSockFn === 'function' ? getSockFn() : null;
    if (!sock || !sock.user) return;
    const hoje = getDataHojeBR();
    const anoAtual = hoje.full.split('/')[2];
    const db = loadDB('aniversarios_v22', {});
    let mudou = false;

    for (const [groupJid, membros] of Object.entries(db)) {
      if (!groupJid.endsWith('@g.us') || !membros) continue;
      for (const [userJid, info] of Object.entries(membros)) {
        if (!info?.data || info.data !== hoje.ddmm) continue;
        if (info.ultimoAnuncioAno === anoAtual) continue;

        info.ultimoAnuncioAno = anoAtual;
        mudou = true;

        try {
          let avUrl = null;
          try { avUrl = await sock.profilePictureUrl(userJid, 'image'); } catch {}
          let allMentions = [userJid];
          try {
            const meta = await sock.groupMetadata(groupJid);
            allMentions = [...new Set([userJid, ...(meta?.participants || []).map(p => p.id)])];
          } catch {}

          const card = await gerarCardComemoracao({
            tipo: 'aniversario',
            titulo: `ANIVERSARIANTE DO DIA · ${hoje.ddmm}`,
            nomeAlvo: info.nome || `@${numLimpo(userJid)}`,
            mensagem: 'A Yang House inteira deseja um ano incrível, cheio de saúde, alegria e momentos épicos!',
            avatarUrl: avUrl
          });

          const caption = decorarNatal(
            '🎂 HOJE É ANIVERSÁRIO NA HOUSE!! 🎉',
            `🥳 *ATENÇÃO TODOS!!* Hoje (${hoje.ddmm}) é o dia especial de @${numLimpo(userJid)} (*${info.nome}*)!!\n\n` +
            `🎁 Desejem parabéns com *!felizaniversario @${numLimpo(userJid)}*!\n` +
            `🥚 E já podem preparar a zueira tradicional: *!jogarfarinha*, *!jogarovo*, *!jogarterra*, *!jogaragua* e *!jogarbolo*!!`
          );

          await sock.sendMessage(groupJid, card ? { image: card, caption, mentions: allMentions } : { text: caption, mentions: allMentions });
        } catch (e) {
          console.log('[ANIVERSARIO AUTO AVISO]', e.message);
        }
      }
    }
    if (mudou) saveDB('aniversarios_v22', db);
  };

  rotinaNiverTimer = setInterval(() => { checar().catch(() => {}); }, 15 * 60 * 1000);
  setTimeout(() => { checar().catch(() => {}); }, 25000);
}

async function handleComemoracoesV22(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_COMEMORACOES_V22_COMMANDS.includes(cmd)) return false;

  const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
    || msg.message?.extendedTextMessage?.contextInfo?.participant
    || null;
  const textoArg = args.join(' ').trim();

  // ==================== 1. REGISTRAR / LISTAR ANIVERSÁRIOS ====================
  if (cmd === 'registraraniversario' || cmd === 'meuaniversario') {
    const rawData = args.find(a => /^\d{1,2}\/\d{1,2}/.test(a)) || '';
    const m = rawData.match(/^(\d{1,2})\/(\d{1,2})/);
    if (!m) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          '🎂 Registrar Aniversário',
          'Informe o dia e o mês para o bot lembrar e anunciar automaticamente no seu dia!\n› Exemplo: *!registraraniversario 28/11*\n› ADM pode registrar de outro membro: *!registraraniversario @membro 15/05*'
        )
      }, { quoted: msg });
      return true;
    }
    const d = Math.min(31, Math.max(1, parseInt(m[1], 10)));
    const mo = Math.min(12, Math.max(1, parseInt(m[2], 10)));
    const ddmm = `${String(d).padStart(2, '0')}/${String(mo).padStart(2, '0')}`;
    const alvoJid = mentioned || sender;
    const alvoNome = alvoJid === sender ? pushName : `@${numLimpo(alvoJid)}`;

    salvarAniversarioGrupo(from, alvoJid, alvoNome, ddmm);
    await sock.sendMessage(from, {
      text: decorarNatal(
        '🎂 Aniversário Salvo!',
        `✦ Aniversário de @${numLimpo(alvoJid)} registrado para *${ddmm}*!\n◈ Quando chegar o dia *${ddmm}*, o ViperBot vai anunciar automaticamente com card festivo e marcar o grupo inteiro!\n› Veja a lista completa com *!aniversariantes*.`
      ),
      mentions: [alvoJid]
    }, { quoted: msg });
    return true;
  }

  if (['aniversariantes', 'proximosaniversarios', 'veraniversarios'].includes(cmd)) {
    const db = loadDB('aniversarios_v22', {});
    const mapa = db[from] || {};
    const lista = Object.values(mapa);
    if (!lista.length) {
      await sock.sendMessage(from, {
        text: decorarNatal('🎂 Aniversariantes do Grupo', '◈ Nenhum aniversário registrado aqui ainda!\n› Cadastre o seu agora: *!registraraniversario DD/MM* (ex: *!registraraniversario 02/11*)!')
      }, { quoted: msg });
      return true;
    }
    lista.sort((a, b) => {
      const [da, ma] = a.data.split('/').map(Number);
      const [db2, mb] = b.data.split('/').map(Number);
      return ma - mb || da - db2;
    });
    const hoje = getDataHojeBR().ddmm;
    const linhas = lista.map(x => `🎂 *${x.data}* — @${numLimpo(x.id)} ${x.data === hoje ? '🎉 *HOJE!!*' : ''}`).join('\n');
    await sock.sendMessage(from, {
      text: decorarNatal(`Calendário de Aniversários (${lista.length})`, `${linhas}\n\n› Cadastre o seu com *!registraraniversario DD/MM*!`),
      mentions: lista.map(x => x.id)
    }, { quoted: msg });
    return true;
  }

  // ==================== 2. FELIZ ANIVERSÁRIO (@membro) ====================
  if (cmd === 'felizaniversario' || cmd === 'parabens' || cmd === 'cantarparabens') {
    const alvoJid = mentioned || sender;
    const alvoTag = `@${numLimpo(alvoJid)}`;
    const alvoNome = alvoJid === sender ? pushName : alvoTag;
    let avUrl = null;
    try { avUrl = await sock.profilePictureUrl(alvoJid, 'image'); } catch {}

    // Dá um presente simbólico de +300 Golds pro aniversariante!
    const gdb = loadDB('golds_vida', {});
    if (gdb[alvoJid]) {
      gdb[alvoJid].carteira = (gdb[alvoJid].carteira || 0) + 300;
      saveDB('golds_vida', gdb);
    }

    const card = await gerarCardComemoracao({
      tipo: 'aniversario',
      titulo: 'FELIZ ANIVERSÁRIO!',
      nomeAlvo: alvoNome,
      mensagem: `${pushName} e toda a Yang House desejam um dia inesquecível cheio de alegria!`,
      avatarUrl: avUrl
    });

    const letraParabens = cmd === 'cantarparabens'
      ? `\n\n🎶 _Parabéns pra você, nesta data querida! Muitas felicidades, muitos anos de vida!!_ 🎂👏`
      : '';

    const cap = decorarNatal(
      '🎂 FELIZ ANIVERSÁRIO!! 🎉',
      `🥳 *Parabéns, ${alvoTag}!!*\n✦ *${pushName}* mandou um abraço gigante e desejou tudo de mais incrível nesse novo ciclo!${letraParabens}\n` +
      `🎁 *Presente do Bot:* +300 Golds na carteira!\n› Preparem a zueira: *!jogarfarinha ${alvoTag}* · *!jogarovo ${alvoTag}* · *!jogarterra ${alvoTag}* · *!jogaragua ${alvoTag}*!`
    );

    await sock.sendMessage(from, card ? { image: card, caption: cap, mentions: [alvoJid, sender] } : { text: cap, mentions: [alvoJid, sender] }, { quoted: msg });
    return true;
  }

  // ==================== 3. ZUEIRAS DE ANIVERSÁRIO (FARINHA, OVO, TERRA, ÁGUA, BOLO, CONFETE!) ====================
  const zueiras = {
    jogarfarinha: {
      tit: '☁️ CHUVA DE FARINHA!!',
      frases: [
        (p, a) => `💨 *${p}* abriu um pacote gigante de 5kg de farinha de trigo e despejou INTEIRO na cabeça de ${a}!! Agora parece um fantasma confeitado! 👻🎂`,
        (p, a) => `☁️ *POOF!!* *${p}* acertou um saco de farinha em cheio em ${a} — tem farinha até no Kwami tentando fugir!! 😂`
      ]
    },
    jogarovo: {
      tit: '🥚 OVADA DE ANIVERSÁRIO!!',
      frases: [
        (p, a) => `🥚 *SPLASH!!* *${p}* quebrou *3 ovos* direto no topo da cabeça de ${a}!! Só falta a farinha pra assar o bolo! 🤣🎂`,
        (p, a) => `🥚 *${p}* lançou uma dúzia de ovos certeiros em ${a} no clássico ritual de aniversário da Yang House!!`
      ]
    },
    jogarterra: {
      tit: '🪴 BANHO DE TERRA!!',
      frases: [
        (p, a) => `🪴 *${p}* pegou um balde de terra do jardim de Paris e jogou todinho em ${a}!! Agora vai precisar de uns 3 *!banho* seguidos! 😂`,
        (p, a) => `🌱 *${p}* transformou ${a} em um vaso ambulante jogando terra por cima da farinha e do ovo!! 🤣`
      ]
    },
    jogaragua: {
      tit: '💦 BALDE DE ÁGUA GELADA!!',
      frases: [
        (p, a) => `💦 *SPLASHHH!!* *${p}* jogou um balde inteiro de água gelada do Rio Sena em ${a}!! Virou massa de bolo na hora! 🥶😂`,
        (p, a) => `🌊 *${p}* acertou uma mangueirada épica em ${a} deixando encharcado(a) da cabeça aos pés!! 💦`
      ]
    },
    jogarbolo: {
      tit: '🎂 TORTADA NA CARA!!',
      frases: [
        (p, a) => `🎂 *PLAF!!* *${p}* acertou um bolo gigante de chocolate com chantilly direto na cara de ${a}!! Pelo menos tá gostoso! 😋😂`
      ]
    },
    jogarconfete: {
      tit: '🎊 EXPLOSÃO DE CONFETES!!',
      frases: [
        (p, a) => `🎊 *BOOM!!* *${p}* estourou um canhão de confetes brilhantes e serpentinas em cima de ${a}!! Festa total na Yang House!! ✨🥳`
      ]
    }
  };

  if (zueiras[cmd]) {
    if (!mentioned && !textoArg) {
      await sock.sendMessage(from, {
        text: decorarNatal(zueiras[cmd].tit, `Marque o alvo! Exemplo: *!${cmd} @membro*`)
      }, { quoted: msg });
      return true;
    }
    const alvoTag = mentioned ? `@${numLimpo(mentioned)}` : textoArg;
    const msgTxt = escolher(zueiras[cmd].frases)(pushName, alvoTag);
    await sock.sendMessage(from, {
      text: decorarNatal(zueiras[cmd].tit, msgTxt),
      mentions: mentioned ? [mentioned, sender] : [sender]
    }, { quoted: msg });
    return true;
  }

  // ==================== 4. FELIZ NATAL (!feliznatal p/ TODOS ou !feliznatal @membro!) ====================
  if (cmd === 'feliznatal') {
    if (mentioned) {
      const alvoTag = `@${numLimpo(mentioned)}`;
      let avUrl = null;
      try { avUrl = await sock.profilePictureUrl(mentioned, 'image'); } catch {}
      const card = await gerarCardComemoracao({
        tipo: 'natal',
        titulo: 'FELIZ NATAL!! ❄',
        nomeAlvo: alvoTag,
        mensagem: `${pushName} te deseja um Natal mágico, iluminado e cheio de paz e presentes!`,
        avatarUrl: avUrl
      });
      const cap = decorarNatal(
        '🎄 FELIZ NATAL ESPECIAL! ✨',
        `🎅 *${pushName}* enviou um cartão natalino cheio de carinho para ${alvoTag}!\n\n` +
        `❄️ _Que o seu Natal seja mágico como uma noite nevada em Paris, com muita alegria, saúde, boa música e presentes incríveis!_ 🎁✨`
      );
      await sock.sendMessage(from, card ? { image: card, caption: cap, mentions: [mentioned, sender] } : { text: cap, mentions: [mentioned, sender] }, { quoted: msg });
      return true;
    }

    // Sem menção -> Feliz Natal PARA TODOS no grupo!
    let mentions = [sender];
    if (from.endsWith('@g.us')) {
      try {
        const meta = await sock.groupMetadata(from);
        mentions = (meta?.participants || []).map(p => p.id).filter(Boolean);
      } catch {}
    }
    const card = await gerarCardComemoracao({
      tipo: 'natal',
      titulo: 'FELIZ NATAL · YANG HOUSE! ❄',
      nomeAlvo: 'Para Todos do Grupo!',
      mensagem: `${pushName} deseja a todos um Natal inesquecível, cheio de luz, paz e união!`
    });
    const cap = decorarNatal(
      '🎄 FELIZ NATAL PARA TODOS!! 🎅',
      `✨ *${pushName}* está desejando um *FELIZ NATAL* para cada membro deste grupo!! _(${mentions.length} marcados)_\n\n` +
      `❄️ Que a magia do Natal ilumine a casa, os sonhos e as amizades de todos vocês!\n` +
      `🎁 Dica: aproveite para mimar seu Kwami com *!presentearkwami* ou mandar um cartão individual com *!feliznatal @membro*!`
    );
    await sock.sendMessage(from, card ? { image: card, caption: cap, mentions } : { text: cap, mentions }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = {
  handleComemoracoesV22,
  iniciarRotinaAniversarios,
  salvarAniversarioGrupo,
  ALL_COMEMORACOES_V22_COMMANDS
};
