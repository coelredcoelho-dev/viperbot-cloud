const fs = require('fs');
const path = require('path');
const axios = require('axios');
const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, barraProgresso } = require('../utils/natal');
const { gerarCardLevel, gerarCardLevelUp, gerarCardRanking } = require('../utils/graphics');
const { resolverNomeLimpo, resolverArrobaOuNome, resolverJidUnificado } = require('../utils/jidResolver');
const { enviarGifOuImagem } = require('../utils/gifHelper');
const { apiGetJson, BASE_URL, API_KEY } = require('../utils/apiClient');

const GIF_LEVELUP = path.join(__dirname, '..', 'assets', 'gifs', 'level_up.gif');

const TITULOS_LEVEL = [
  'Eco Inicial', 'Nota Musical', 'Brisa de Inverno', 'Guardião de Paris',
  'Mestre do Tempo', 'Lenda Ressonada', 'Soberano do Chat'
];

function getTituloLevel(lvl) {
  return TITULOS_LEVEL[Math.min(TITULOS_LEVEL.length - 1, Math.floor(lvl / 5))];
}

function xpNecessario(level) {
  const lv = Math.max(1, Number(level) || 1);
  return Math.round(520 * lv + 160 * lv * lv);
}

function normalizarJidChave(jid) {
  const s = String(jid || '').trim();
  if (!s) return '';
  const [user, dom] = s.split('@');
  const baseUser = (user || '').split(':')[0];
  if (!baseUser) return s;
  return dom ? `${baseUser}@${dom}` : baseUser;
}

function extrairNumeroLimpo(jid) {
  return String(jid || '').split('@')[0].split(':')[0].replace(/\D/g, '');
}

function encontrarRegistroUsuario(g, pid, participantObj = null) {
  if (!g) return null;
  const candidatos = new Set();
  if (pid) {
    candidatos.add(pid);
    candidatos.add(normalizarJidChave(pid));
  }
  if (participantObj) {
    for (const k of ['id', 'lid', 'phoneNumber']) {
      if (participantObj[k]) {
        candidatos.add(participantObj[k]);
        candidatos.add(normalizarJidChave(participantObj[k]));
      }
    }
  }
  for (const c of candidatos) {
    if (c && g[c]) return g[c];
  }
  const nums = new Set([...candidatos].map(extrairNumeroLimpo).filter(n => n.length >= 8));
  if (nums.size) {
    let melhor = null;
    for (const [k, reg] of Object.entries(g)) {
      const nk = extrairNumeroLimpo(k);
      const nal = extrairNumeroLimpo(reg?.altId || '');
      if ((nk && nums.has(nk)) || (nal && nums.has(nal))) {
        if (!melhor || (reg.ultimaMsgTs || 0) > (melhor.ultimaMsgTs || 0)) melhor = reg;
      }
    }
    if (melhor) return melhor;
  }
  return null;
}

function extrairResumoMsg(msg, textoFallback = '') {
  const raw = String(textoFallback || '').trim();
  if (raw) return raw.replace(/\s+/g, ' ').slice(0, 75);
  const m = msg?.message || {};
  if (m.imageMessage) return '[Foto]';
  if (m.videoMessage) return '[Vídeo/GIF]';
  if (m.audioMessage) return '[Áudio]';
  if (m.stickerMessage) return '[Figurinha]';
  if (m.documentMessage) return '[Arquivo]';
  return '[Mensagem]';
}

function formatarTempoAusente(ms) {
  const horasTot = Math.floor(ms / 3600000);
  const dias = Math.floor(horasTot / 24);
  const horasRest = horasTot % 24;
  if (dias >= 1) return `${dias} dia(s)${horasRest ? ` e ${horasRest}h` : ''}`;
  const mins = Math.floor((ms % 3600000) / 60000);
  return horasTot > 0 ? `${horasTot}h ${mins}min` : `${mins}min`;
}

async function registrarAtividadeMensagem(sock, from, msg, sender, pushName, textoMsg = '', { contarLevel = true } = {}) {
  const dbAll = loadDB('level_por_grupo', {});
  if (!dbAll[from]) dbAll[from] = {};
  const g = dbAll[from];

  const chave = normalizarJidChave(sender);
  const altJid = msg?.key?.participantPn || msg?.key?.senderPn || '';
  const altChave = altJid ? normalizarJidChave(altJid) : '';

  let u = g[chave] || (altChave && g[altChave]) || encontrarRegistroUsuario(g, chave);
  if (!u) {
    u = {
      id: chave, altId: altChave || '', nome: pushName || 'Membro',
      msgs: 0, xp: 0, level: 1, ultimoXp: 0, hoje: 0,
      ultimaMsgTs: Date.now(), ultimaMsgTexto: ''
    };
  }
  u.id = chave;
  if (altChave) u.altId = altChave;
  u.nome = pushName || u.nome;
  u.msgs += 1;
  u.hoje += 1;
  u.ultimaMsgTs = Date.now();
  u.ultimaMsgTexto = extrairResumoMsg(msg, textoMsg);

  let subiu = false;
  if (contarLevel) {
    const agora = Date.now();
    if (agora - (u.ultimoXp || 0) > 12000) {
      u.ultimoXp = agora;
      u.xp = (u.xp || 0) + Math.floor(Math.random() * 7) + 8;
      const prox = xpNecessario(u.level || 1);
      if (u.xp >= prox) {
        u.xp -= prox;
        u.level = (u.level || 1) + 1;
        subiu = true;
      }
    }
  }

  g[chave] = u;
  if (altChave && altChave !== chave && g[altChave]) delete g[altChave];
  saveDB('level_por_grupo', dbAll);

  if (subiu && contarLevel) {
    try { if (!require('../utils/antiBanShield').permitirDisparoAutomatico(from)) return; } catch {}
    const nomeLimpo = resolverNomeLimpo(sender, u.nome || pushName);
    let avUrl = null;
    try { avUrl = await sock.profilePictureUrl(sender, 'image'); } catch {}
    const proxXp = xpNecessario(u.level);
    const cardLu = await gerarCardLevelUp({
      nome: nomeLimpo,
      avatarUrl: avUrl,
      levelAntigo: Math.max(1, u.level - 1),
      levelNovo: u.level,
      titulo: getTituloLevel(u.level),
      msgs: u.msgs,
      xpProx: proxXp
    });
    const capLu = decorarNatal(
      'Level Up! ★',
      `✦ Parabéns, *${nomeLimpo}*!\n◈ Você subiu para o *Nível ${u.level}* neste grupo!\n♛ *Novo Título:* ${getTituloLevel(u.level)}\n♪ *Mensagens Ativas:* ${u.msgs}  │  *Próx. Nível:* ${proxXp} XP\n\n› Veja seu card completo em *!perfil* (ou personalize em *!menuperfil*).`
    );
    await sock.sendMessage(from, cardLu ? { image: cardLu, caption: capLu, mentions: [sender] } : { text: capLu, mentions: [sender] }, { quoted: msg }).catch(() => {});
  }
}

const ALL_LEVEL_UTIL_COMMANDS = [
  'perfil', 'level', 'nivel', 'xp', 'rankativo', 'rankingativo', 'topativos', 'topmensagens',
  'meurank', 'atividade', 'ativos', 'inativos', 'maisoffline', 'analiseoffline', 'rankingoffline', 'ultimamsg', 'estatisticasgrupo', 'meuprogresso', 'tituloslevel',
  'meuid', 'meunivel', 'xpfaltando', 'totalmensagens', 'destaquesemana',
  'wiki', 'wikipedia', 'pesquisar', 'miraculouswiki', 'definir', 'significado',
  'resumirwiki', 'biografia', 'curiosidadewiki', 'buscarinfo',
  'traduzir', 'clima', 'hora', 'data', 'calculadora', 'ping', 'statusbot', 'infobot',
  'infogrupo', 'regras', 'admins', 'marcartodos', 'criador', 'dono',
  'uptime', 'prefixo', 'versao', 'suporte', 'convite'
];

function montarResumoVidaPerfil(alvoJid, from) {
  const unif = resolverJidUnificado(alvoJid);
  const partes = [];
  try {
    const cDb = loadDB('carreiras_v32', {});
    const c = cDb[unif] || cDb[alvoJid];
    if (c?.area) partes.push(`💼 ${c.area}`);
  } catch {}
  try {
    const pDb = loadDB('pets_db', {});
    const pet = pDb[unif] || pDb[alvoJid];
    if (pet?.nome) partes.push(`🐾 ${String(pet.nome).slice(0, 14)} (Nv.${pet.nivel || 1})`);
  } catch {}
  try {
    const pkDb = loadDB('pokemon_treinadores_v23', {});
    const tr = pkDb[unif] || pkDb[alvoJid];
    if (tr?.pokemons?.length) {
      const top = [...tr.pokemons].sort((a, b) => (b.nivel || 1) - (a.nivel || 1))[0];
      partes.push(`⚡ ${top.nome} (Nv.${top.nivel || 1})`);
    }
  } catch {}
  try {
    const gDb = loadDB('golds_vida', {});
    const gd = gDb[unif] || gDb[alvoJid];
    if (gd) partes.push(`🪙 ${((gd.carteira || 0) + (gd.banco || 0)).toLocaleString('pt-BR')} G`);
  } catch {}
  try {
    const prefDb = loadDB('prefeitura_v32', {});
    const g = prefDb[from];
    if (g?.gabinete) {
      for (const [cargo, info] of Object.entries(g.gabinete)) {
        if (info?.jid && (info.jid === unif || info.jid === alvoJid)) {
          partes.push(`🏛️ ${cargo}`);
        }
      }
    }
  } catch {}
  return partes.join('  •  ').slice(0, 86);
}

async function handleLevelAndUtils(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_LEVEL_UTIL_COMMANDS.includes(cmd)) return false;

  const dbAll = loadDB('level_por_grupo', {});
  const g = dbAll[from] || {};
  const ordenados = Object.values(g).sort((a, b) => b.msgs - a.msgs || b.level - a.level);

  // 1. PERFIL COM FOTO (APENAS DADOS DESTE GRUPO!)
  if (['perfil', 'level', 'nivel', 'xp', 'meurank', 'atividade', 'meuprogresso', 'meunivel', 'xpfaltando'].includes(cmd)) {
    const alvoJid = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
      || msg.message?.extendedTextMessage?.contextInfo?.participant
      || sender;
    const u = encontrarRegistroUsuario(g, alvoJid) || { id: alvoJid, nome: alvoJid === sender ? pushName : alvoJid.split('@')[0], msgs: 1, xp: 10, level: 1 };
    const pos = Math.max(1, ordenados.findIndex(x => x.id === alvoJid) + 1);
    let avatarUrl = null;
    try { avatarUrl = await sock.profilePictureUrl(alvoJid, 'image'); } catch {}

    const perfisCustomAll = loadDB('perfil_custom_por_grupo_v27', {});
    const perfisCustom = perfisCustomAll[from] || {};
    const customAlvo = perfisCustom[resolverJidUnificado(alvoJid)] || perfisCustom[normalizarJidChave(alvoJid)] || perfisCustom[alvoJid] || null;
    const { coletarExtraInfoPerfil } = require('./perfilCustom');
    const extraInfoAlvo = coletarExtraInfoPerfil(alvoJid, from);
    const card = await gerarCardLevel({
      nome: u.nome || pushName,
      avatarUrl,
      level: u.level,
      xp: u.xp,
      xpProx: xpNecessario(u.level),
      posicao: pos,
      msgs: u.msgs,
      titulo: customAlvo?.titulo || extraInfoAlvo?.heroi || getTituloLevel(u.level),
      custom: customAlvo,
      extraInfo: extraInfoAlvo
    });

    await sock.sendMessage(from, {
      image: card,
      caption: decorarNatal(
        `Perfil no Grupo · ${u.nome}`,
        `✦ *Membro:* ${resolverArrobaOuNome(alvoJid, u.nome || pushName)}\n◈ *Nick:* ${customAlvo?.nick || u.nome}\n◈ *Bio:* _${customAlvo?.bio || 'Use !setbio para colocar sua bio!'}_\n◈ *Posição:* #${pos}  │  *Nível:* ${u.level} (${customAlvo?.titulo || getTituloLevel(u.level)})\n◈ *XP:* ${u.xp}/${xpNecessario(u.level)}  │  ♪ *Msgs:* ${u.msgs}` + (extraInfoAlvo?.miraculous ? `\n🐞 *Miraculous:* ${extraInfoAlvo.miraculous} · *Kwami:* ${extraInfoAlvo.kwami || '—'} (${extraInfoAlvo.vinculo ?? 50}%)${extraInfoAlvo.kwagatama ? ' · ★ Kwagatama' : ''}` : '') + (extraInfoAlvo?.golds !== undefined ? `\n🪙 *Golds:* ${extraInfoAlvo.golds}` : '') + (customAlvo?.status ? `\n✧ *Status:* ${customAlvo.status}` : '') + `\n\n› Personalize banner, foto, bio e tema em *!menuperfil*!`
      ),
      mentions: [alvoJid]
    }, { quoted: msg });
    if (customAlvo?.musicaAudioPath && fs.existsSync(customAlvo.musicaAudioPath)) {
      await sock.sendMessage(from, { audio: fs.readFileSync(customAlvo.musicaAudioPath), mimetype: 'audio/mpeg', ptt: false }, { quoted: msg }).catch(() => {});
    }
    return true;
  }

  // 2. RANKING DE ATIVOS (FILTRADO E MENCIONANDO APENAS MEMBROS DO GRUPO ATUAL!)
  if (['rankativo', 'rankingativo', 'topativos', 'topmensagens', 'ativos', 'destaquesemana'].includes(cmd)) {
    let membrosSet = null;
    if (from.endsWith('@g.us')) {
      try {
        const meta = await sock.groupMetadata(from);
        membrosSet = new Set((meta?.participants || []).map(p => p.id));
      } catch {}
    }

    const filtrados = membrosSet
      ? ordenados.filter(u => membrosSet.has(u.id))
      : ordenados;
    const top10 = filtrados.slice(0, 10);

    if (!top10.length) {
      await sock.sendMessage(from, {
        text: decorarNatal('Ativos do Grupo', '◈ Ainda estou começando a contar as mensagens deste grupo! Conversem um pouco e use *!ativos* de novo.')
      }, { quoted: msg });
      return true;
    }

    const card = await gerarCardRanking(top10, 'RANKING DE ATIVOS DESTE GRUPO');
    const mentions = top10.map(u => u.id).filter(Boolean);
    const listaTxt = top10.map((u, i) => `${i + 1}º ✦ @${u.id.split('@')[0]} — Nv.${u.level} │ *${u.msgs} msgs*`).join('\n');

    await sock.sendMessage(from, {
      image: card,
      caption: decorarNatal('Top 10 Mais Ativos · Este Grupo', listaTxt),
      mentions
    }, { quoted: msg });
    return true;
  }

  // 3. INATIVOS DO GRUPO (CORRIGIDO v19: RESOLVE @lid / @s.whatsapp.net E NÃO MARCA QUEM FALOU!)
  if (['inativos', 'maisoffline', 'analiseoffline', 'rankingoffline'].includes(cmd)) {
    if (!from.endsWith('@g.us')) {
      await sock.sendMessage(from, { text: decorarNatal('Inativos', '◈ Use este comando dentro de um grupo!') }, { quoted: msg });
      return true;
    }
    const modoAnaliseTotal = ['maisoffline', 'analiseoffline', 'rankingoffline'].includes(cmd) && !args[0];
    const diasMin = modoAnaliseTotal ? 0 : Math.max(1, Math.min(30, parseInt(args[0], 10) || 1));
    const agora = Date.now();
    const LIMITE_MS = modoAnaliseTotal ? (60 * 60 * 1000) : (diasMin * 24 * 60 * 60 * 1000);

    let participantesObjs = [];
    try {
      const meta = await sock.groupMetadata(from);
      participantesObjs = meta?.participants || [];
    } catch {}

    const botNum = extrairNumeroLimpo(sock.user?.id || '');
    const botLid = extrairNumeroLimpo(sock.user?.lid || '');
    const listaInativos = [];
    const semRegistro = [];
    let totalAtivosRecentes = 0;

    for (const pObj of participantesObjs) {
      const pid = pObj.id;
      const pNum = extrairNumeroLimpo(pObj.phoneNumber || pid);
      const pLid = extrairNumeroLimpo(pObj.lid || pid);
      if ((botNum && (pNum === botNum || pLid === botNum)) || (botLid && (pLid === botLid || pNum === botLid))) continue;

      const reg = encontrarRegistroUsuario(g, pid, pObj);
      if (reg && reg.ultimaMsgTs) {
        const diff = agora - reg.ultimaMsgTs;
        if (diff >= LIMITE_MS) {
          listaInativos.push({
            id: pid,
            diff,
            dias: Math.floor(diff / (24 * 60 * 60 * 1000)),
            ultimaMsg: reg.ultimaMsgTexto || '[Mensagem]',
            dataStr: new Date(reg.ultimaMsgTs).toLocaleDateString('pt-BR')
          });
        } else {
          totalAtivosRecentes += 1;
        }
      } else {
        semRegistro.push(pid);
      }
    }

    listaInativos.sort((a, b) => b.diff - a.diff);

    if (!listaInativos.length) {
      const extraSem = semRegistro.length
        ? `\n\n◈ *Ainda sem mensagem registrada desde que o bot ligou (${semRegistro.length}):*\n` +
          semRegistro.slice(0, 15).map(id => `› @${id.split('@')[0]}`).join('\n')
        : '';
      await sock.sendMessage(from, {
        text: decorarNatal(
          `Inativos do Grupo (+${diasMin} dia${diasMin > 1 ? 's' : ''})`,
          `✦ Nenhum membro com mensagem anterior está há *${diasMin}+ dia(s)* sem falar!\n◈ *Membros ativos recentemente:* ${totalAtivosRecentes}` + extraSem
        ),
        mentions: semRegistro.slice(0, 15)
      }, { quoted: msg });
      return true;
    }

    const topInativos = listaInativos.slice(0, 20);
    const mentions = topInativos.map(x => x.id);
    const linhas = topInativos.map((x, i) =>
      `${i + 1}. ❄ @${x.id.split('@')[0]} — *${formatarTempoAusente(x.diff)}* sem falar\n   └ _Última msg (${x.dataStr}): "${x.ultimaMsg}"_`
    ).join('\n');

    await sock.sendMessage(from, {
      text: decorarNatal(
        `Mais Inativos do Grupo (+${diasMin} dia${diasMin > 1 ? 's' : ''})`,
        `${linhas}\n\n✦ *Ativos recentemente (ignorados corretamente):* ${totalAtivosRecentes}` +
        (semRegistro.length ? `\n◈ _Outros ${semRegistro.length} membro(s) nunca falaram desde o início da memória._` : '') +
        `\n› Dica: use *!inativos 3* para filtrar quem está há +3 dias sem falar.`
      ),
      mentions
    }, { quoted: msg });
    return true;
  }

  // 4. VER ÚLTIMA MENSAGEM DE ALGUÉM (!ultimamsg @pessoa)
  if (cmd === 'ultimamsg') {
    const alvoJid = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
      || msg.message?.extendedTextMessage?.contextInfo?.participant
      || sender;
    const reg = encontrarRegistroUsuario(g, alvoJid);
    if (!reg || !reg.ultimaMsgTs) {
      await sock.sendMessage(from, {
        text: decorarNatal('Última Mensagem', `◈ Ainda não tenho nenhuma mensagem registrada de @${alvoJid.split('@')[0]} neste grupo!`),
        mentions: [alvoJid]
      }, { quoted: msg });
      return true;
    }
    const diff = Date.now() - reg.ultimaMsgTs;
    await sock.sendMessage(from, {
      text: decorarNatal(
        'Última Mensagem Registrada',
        `✦ *Membro:* ${resolverArrobaOuNome(alvoJid, u.nome || pushName)}\n◈ *Há quanto tempo:* ${formatarTempoAusente(diff)}\n◈ *Total de msgs neste grupo:* ${reg.msgs}\n♪ *Última mensagem:* _"${reg.ultimaMsgTexto || '[Mensagem]'}"_`
      ),
      mentions: [alvoJid]
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'estatisticasgrupo' || cmd === 'totalmensagens') {
    const totalMsgs = ordenados.reduce((acc, x) => acc + (x.msgs || 0), 0);
    await sock.sendMessage(from, {
      text: decorarNatal(
        'Estatísticas Deste Grupo',
        `◈ *Membros registrados aqui:* ${ordenados.length}\n◈ *Total de mensagens contadas:* ${totalMsgs}\n◈ *Líder atual:* ${ordenados[0] ? `@${ordenados[0].id.split('@')[0]} (${ordenados[0].msgs} msgs)` : '—'}`
      ),
      mentions: ordenados[0] ? [ordenados[0].id] : undefined
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'tituloslevel') {
    const txt = TITULOS_LEVEL.map((t, i) => `Nv.${i * 5}+ ✦ *${t}*`).join('\n');
    await sock.sendMessage(from, { text: decorarNatal('Títulos de Level', txt) }, { quoted: msg });
    return true;
  }

  if (cmd === 'meuid') {
    await sock.sendMessage(from, { text: decorarNatal('Seu Identificador', `◈ *JID:* \`${sender}\`\n◈ *Grupo/Chat:* \`${from}\``) }, { quoted: msg });
    return true;
  }

  // WIKI & PESQUISA
  if (['wiki', 'wikipedia', 'pesquisar', 'miraculouswiki', 'definir', 'significado', 'resumirwiki', 'biografia', 'curiosidadewiki', 'buscarinfo'].includes(cmd)) {
    const termo = args.join(' ').trim();
    if (!termo) {
      await sock.sendMessage(from, { text: decorarNatal('Pesquisa Wiki', `Digite o termo após o comando!\n› Ex: *!${cmd} Luka Couffaine*`) }, { quoted: msg });
      return true;
    }
    try {
      const data = await apiGetJson('/api/wiki', { q: termo }, 12000);
      if (data?.imagem) {
        try {
          const imgRes = await axios.get(data.imagem, { responseType: 'arraybuffer', timeout: 8000 });
          await sock.sendMessage(from, {
            image: Buffer.from(imgRes.data),
            caption: decorarNatal(data.titulo || termo, `${data.resumo}\n\n› *Fonte:* ${data.fonte || 'Wikipédia'}`)
          }, { quoted: msg });
          return true;
        } catch {}
      }
      await sock.sendMessage(from, { text: decorarNatal(data.titulo || termo, `${data.resumo}\n\n› *Fonte:* ${data.fonte || 'Wikipédia'}`) }, { quoted: msg });
    } catch {
      await sock.sendMessage(from, { text: decorarNatal('Wiki', `✕ Não encontrei resultados para *"${termo}"*.`) }, { quoted: msg });
    }
    return true;
  }

  // CLIMA
  if (cmd === 'clima') {
    const cidade = args.join(' ').trim() || 'Rio de Janeiro';
    try {
      const data = await apiGetJson('/api/clima', { cidade }, 10000);
      await sock.sendMessage(from, {
        text: decorarNatal(
          `Clima · ${data.cidade}`,
          `◈ *Temperatura:* ${data.temperatura}°C (Sensação: ${data.sensacao}°C)\n◈ *Umidade:* ${data.umidade}%\n◈ *Vento:* ${data.vento} km/h\n✦ *Condição:* ${data.condicao}`
        )
      }, { quoted: msg });
    } catch {
      await sock.sendMessage(from, { text: decorarNatal('Clima', `✕ Não consegui consultar o clima de "${cidade}".`) }, { quoted: msg });
    }
    return true;
  }

  // TRADUZIR
  if (cmd === 'traduzir') {
    const idioma = (args[0] || 'en').toLowerCase();
    const texto = args.slice(1).join(' ').trim();
    if (!texto) {
      await sock.sendMessage(from, { text: decorarNatal('Tradutor', 'Use: *!traduzir <idioma> <texto>*\n› Ex: *!traduzir en Boa noite Paris*') }, { quoted: msg });
      return true;
    }
    try {
      const data = await apiGetJson('/api/traduzir', { para: idioma, texto }, 10000);
      await sock.sendMessage(from, { text: decorarNatal(`Tradução (${idioma})`, `◈ *Original:* ${texto}\n✦ *Traduzido:* ${data.traduzido}`) }, { quoted: msg });
    } catch {
      await sock.sendMessage(from, { text: decorarNatal('Tradutor', '✕ Erro ao traduzir agora.') }, { quoted: msg });
    }
    return true;
  }

  if (cmd === 'calculadora') {
    const expr = args.join('').replace(/[^0-9+\-*/().,%]/g, '').replace(/,/g, '.');
    if (!expr) {
      await sock.sendMessage(from, { text: decorarNatal('Calculadora', 'Ex: *!calculadora (15+5)*3*') }, { quoted: msg });
      return true;
    }
    try {
      const res = Function(`"use strict"; return (${expr});`)();
      await sock.sendMessage(from, { text: decorarNatal('Calculadora', `◈ \`${expr}\` = *${res}*`) }, { quoted: msg });
    } catch {
      await sock.sendMessage(from, { text: decorarNatal('Calculadora', '✕ Expressão inválida.') }, { quoted: msg });
    }
    return true;
  }

  if (cmd === 'ping' || cmd === 'uptime') {
    const up = Math.floor(process.uptime());
    const h = Math.floor(up / 3600), m = Math.floor((up % 3600) / 60), s = up % 60;
    await sock.sendMessage(from, {
      text: decorarNatal('ViperBot Online!', `✦ Respondendo perfeitamente!\n◈ *Tempo ligado:* ${h}h ${m}m ${s}s\n◈ *API Local:* ${BASE_URL}`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'statusbot' || cmd === 'infobot' || cmd === 'versao') {
    try {
      const st = await apiGetJson('/api/status', {}, 5000);
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Status · ViperBot v16.0',
          `✦ *API:* Online (${BASE_URL})\n◈ *FFmpeg:* ${st.ffmpeg ? 'Instalado ✓' : 'Ausente ✕'}\n◈ *yt-dlp:* ${st.ytdlp ? 'Instalado ✓' : 'Ausente ✕'}\n◈ *Versão:* 16.0.0 Supremo`
        )
      }, { quoted: msg });
    } catch {
      await sock.sendMessage(from, { text: decorarNatal('Status · ViperBot v16.0', '✦ Bot online e ativo! (API local em porta 3030)') }, { quoted: msg });
    }
    return true;
  }

  if (cmd === 'hora' || cmd === 'data') {
    const agora = new Date();
    await sock.sendMessage(from, {
      text: decorarNatal('Relógio · Brasil', `◈ *Data:* ${agora.toLocaleDateString('pt-BR')}\n◈ *Hora:* ${agora.toLocaleTimeString('pt-BR')}`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'criador' || cmd === 'dono' || cmd === 'suporte') {
    await sock.sendMessage(from, { text: decorarNatal('Criador & Suporte', '✦ *Criador:* Coelred\n◈ *Bot:* ViperBot · Tempo Ressonado v16.0\n› Digite *!ajuda* ou *!ia <dúvida>*!') }, { quoted: msg });
    return true;
  }

  if (cmd === 'prefixo') {
    await sock.sendMessage(from, { text: decorarNatal('Prefixo', '◈ Prefixo padrão: `!` (ADMs podem mudar neste grupo com *!setprefixo*)') }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = { registrarAtividadeMensagem, handleLevelAndUtils, ALL_LEVEL_UTIL_COMMANDS };
