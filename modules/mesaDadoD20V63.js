const fs = require('fs');
const path = require('path');
const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher, aplicarFonte, estilizarBoldItalic, getTemaAtivoChat, kaomojiDaEra } = require('../utils/natal');
const { resolverJidUnificado, resolverNomeLimpo } = require('../utils/jidResolver');
const { chamarLLMReal } = require('../utils/kwamiAI');
const { enviarGifOuImagem } = require('../utils/gifHelper');
const { gerarCardD20V63, gerarCardBaterCoxaV63 } = require('../utils/cardsDadoD20V63');

const D20_SPIN_GIF = path.join(__dirname, '..', 'assets', 'gifs', 'd20_girando.gif');

const ALL_MESA_D20_V63_COMMANDS = [
  // D20 Cinematográfico Principal + Modos
  'd20', 'dado20', 'rolard20', 'destinod20', 'acaod20',
  'd20extremo', 'd20vantagem', 'd20desvantagem',
  // Disputa, Dados Livres & Combate de Mesa
  'disputad20', 'duelod20mesa', 'dados', 'rolardados',
  'iniciativa', 'iniciativamesa', 'ficha20', 'testeatributo',
  'salvaguarda', 'danomesa', 'sortecena', 'climamesa', 'lootmesa',
  // Histórico, Ranking & Guia Oficial da Sala do Dado
  'historico20', 'rankd20', 'regrasd20',
  // Meme "Bater Coxa / Batendo Coxa"
  'batercoxa', 'batendocoxa', 'coxa'
];

// Regra Anti-Apelação: detecta automaticamente ações extremas que exigem 18, 19 ou 20!
const REGEX_ACAO_EXTREMA = /\b(roub[ao]r?\s+o?\s*miraculous|arranc[ao]r?\s+o?\s*miraculous|tir[ao]r?\s+o?\s*miraculous|peg[ao]r?\s+o?\s*miraculous|mat[ao]r|destruir\s+tudo|desmai[ao]r?\s+em\s+um|derrot[ao]r?\s+de\s+primeira|escap[ao]r?\s+de\s+emboscada|quebr[ao]r?\s+o?\s*poder|desarm[ao]r?\s+o?\s*vilao|invadir\s+a?\s*base|descobrir\s+a?\s*identidade|revelar\s+a?\s*identidade|paralis[ao]r?\s+todos|control[ao]r?\s+a?\s*mente|imobiliz[ao]r?\s+completamente|roub[ao]r?\s+a?\s*joia)\b/i;

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

function obterPersonagemRP(sender, pushName, from) {
  try {
    const { getIdentidade } = require('./identidadeMiraculous');
    const ident = getIdentidade(sender, pushName, from);
    if (ident?.personagem) {
      const pNome = ident.heroi ? `${ident.personagem} (${ident.heroi})` : ident.personagem;
      return { nomeRP: pNome, curto: ident.personagemCurto || ident.personagem, mirac: ident.miraculous || '' };
    }
  } catch {}
  const limpo = resolverNomeLimpo(sender, pushName);
  return { nomeRP: limpo, curto: limpo, mirac: '' };
}

async function pegarAv(sock, jid) {
  if (!jid) return null;
  try {
    return await Promise.race([sock.profilePictureUrl(jid, 'image'), new Promise(r => setTimeout(() => r(null), 950))]);
  } catch { return null; }
}

/**
 * Classifica o resultado do D20 nas 5 Faixas Oficiais + Regra Anti-Apelação (18, 19 ou 20)!
 */
function classificarResultadoD20(numero, ehExtrema = false) {
  if (numero === 1) {
    return {
      faixaKey: 'crit_fail',
      icone: '💀',
      titulo: 'FALHA CRÍTICA · DESASTRE TOTAL!',
      veredito: 'Deu MUITO ruim — efeito reverso ou complicação séria!',
      statusCurto: '❌ DESASTRE TOTAL (Falha Crítica)'
    };
  }
  if (numero === 20) {
    return {
      faixaKey: 'crit_win',
      icone: '🌟',
      titulo: 'SUCESSO CRÍTICO · LENDÁRIO!',
      veredito: 'Execução impecável — cena digna de final de temporada!',
      statusCurto: '🌟 LENDÁRIO (Sucesso Crítico!)'
    };
  }

  // Regra Anti-Apelação: ações extremas SÓ passam de forma limpa com 18, 19 ou 20!
  if (ehExtrema) {
    if (numero >= 18) {
      return {
        faixaKey: 'clean',
        icone: '✅',
        titulo: 'SUCESSO LIMPO · FEITO EXTREMO!',
        veredito: `Passou no limite extremo (${numero}/20) — golpe certeiro!`,
        statusCurto: '✅ DEU CERTO (Ação Extrema Vencida!)'
      };
    }
    if (numero >= 14) {
      return {
        faixaKey: 'partial',
        icone: '⚖️',
        titulo: 'QUASE LÁ · SUCESSO PARCIAL (ANTI-APELAÇÃO)',
        veredito: `Ação extrema exige 18–20! Chegou perto (${numero}/20), mas não concluiu totalmente.`,
        statusCurto: '⚖️ PARCIAL (Ação Extrema bloqueada no quase!)'
      };
    }
    return {
      faixaKey: 'fail',
      icone: '❌',
      titulo: 'FALHA · AÇÃO EXTREMA REJEITADA!',
      veredito: `Ação extrema exige 18–20 — com ${numero}/20, o alvo reagiu e bloqueou!`,
      statusCurto: '❌ NÃO DEU CERTO (Faltou 18–20)'
    };
  }

  if (numero <= 9) {
    return {
      faixaKey: 'fail',
      icone: '❌',
      titulo: 'FALHA · NÃO DEU CERTO!',
      veredito: 'A tentativa falhou e abriu brecha na cena.',
      statusCurto: '❌ NÃO DEU CERTO (Falha)'
    };
  }
  if (numero <= 14) {
    return {
      faixaKey: 'partial',
      icone: '⚖️',
      titulo: 'SUCESSO PARCIAL · COM CUSTO!',
      veredito: 'Deu certo, mas deixou um arranhão, atraso ou risco!',
      statusCurto: '⚖️ DEU CERTO COM CUSTO (Parcial)'
    };
  }
  return {
    faixaKey: 'clean',
    icone: '✅',
    titulo: 'SUCESSO LIMPO!',
    veredito: 'Ação executada com precisão, estilo e zero falhas!',
    statusCurto: '✅ DEU CERTO (Sucesso Limpo)'
  };
}

/**
 * IA Narradora Especializada da Mesa D20:
 * Embeleza a ação declarada + narra exatamente o desfecho coerente com o número e a faixa!
 */
async function narrarAcaoD20ComIA({ personagem, mirac, acaoBruta, numero, faixa, ehExtrema, modoExtra }) {
  try {
    const sys =
      'Você é o Mestre Narrador cinematográfico de uma Mesa de RPG (House de Miraculous & Aventuras) no WhatsApp em PT-BR.\n' +
      'Você receberá o nome do personagem, a ação que ele tentou, o número sorteado no D20 (1 a 20), a faixa de resultado e se é Ação Extrema (exige 18–20).\n' +
      'Responda APENAS JSON puro sem markdown:\n' +
      '{"acao_bonita":"reescreva a tentativa do jogador em 1 frase cinematografica em 3a pessoa","desfecho":"narre o que realmente aconteceu em 2 a 3 frases bem escritas, respeitando 100% o numero tirado e a faixa (nunca deixe alguem roubar Miraculous ou vencer facil se tirou falha ou menos de 18 em acao extrema!)","resumo_rpg":"1 frase curta de impacto para o jogador levar pro grupo principal do RPG"}';

    const usr =
      `Personagem: ${personagem}${mirac ? ` (${mirac})` : ''}\n` +
      `Ação tentada: "${acaoBruta}"\n` +
      `Número no D20: ${numero}/20${modoExtra ? ` (${modoExtra})` : ''}\n` +
      `Faixa oficial: ${faixa.titulo} — ${faixa.veredito}\n` +
      `É ação extrema (regra anti-apelação 18-20)?: ${ehExtrema ? 'SIM' : 'NÃO'}`;

    const raw = await chamarLLMReal(sys, [], usr);
    if (raw) {
      const m = String(raw).match(/\{[\s\S]*\}/);
      if (m) {
        const parsed = JSON.parse(m[0]);
        if (parsed?.desfecho) {
          return {
            acaoBonita: String(parsed.acao_bonita || acaoBruta).trim().slice(0, 220),
            desfecho: String(parsed.desfecho).trim().slice(0, 480),
            resumoRpg: String(parsed.resumo_rpg || `${personagem}: ${faixa.statusCurto} (${numero}/20)`).trim().slice(0, 160)
          };
        }
      }
    }
  } catch {}

  // Fallback cinematográfico se a LLM externa oscilar
  const fbMap = {
    crit_fail: `O plano de ${personagem} desmorona no pior segundo possível: ao tentar "${acaoBruta}", o movimento sai totalmente torto, provoca um tropeço dramático e vira o jogo contra si na cena!`,
    fail: `${personagem} se lança com tudo para "${acaoBruta}", mas o timing escapa por um triz — o obstáculo resiste firme e a tentativa termina bloqueada sem surtir efeito.`,
    partial: `${personagem} consegue executar "${acaoBruta}" no limite do fôlego! O objetivo principal avança, mas o esforço deixa a guarda aberta e cobra um arranhão ou atraso inesperado.`,
    clean: `Com precisão admirável, ${personagem} executa "${acaoBruta}" sem hesitar — o movimento encaixa limpo, elegante e muda o ritmo da cena a seu favor!`,
    crit_win: `UM LANCE LENDÁRIO! ${personagem} supera todas as expectativas ao realizar "${acaoBruta}" com maestria absoluta — o ambiente inteiro reage ao impacto impecável desse 20 Natural!`
  };
  return {
    acaoBonita: `${personagem} avança determinado(a) na cena tentando ${acaoBruta}.`,
    desfecho: fbMap[faixa.faixaKey] || fbMap.partial,
    resumoRpg: `${personagem} tirou ${numero}/20 — ${faixa.statusCurto}.`
  };
}

function registrarRolagemD20DB(from, sender, personagem, numero, faixaKey, acao) {
  const db = loadDB('mesa_d20_v63', { historico: {}, stats: {}, iniciativa: {}, fichas: {} });
  if (!db.historico[from]) db.historico[from] = [];
  db.historico[from].unshift({
    personagem,
    numero,
    faixaKey,
    acao: String(acao || '').slice(0, 65),
    em: Date.now()
  });
  db.historico[from] = db.historico[from].slice(0, 20);

  if (!db.stats[from]) db.stats[from] = {};
  const unif = resolverJidUnificado(sender) || sender;
  if (!db.stats[from][unif]) {
    db.stats[from][unif] = { nome: personagem, rolagens: 0, crit20: 0, crit1: 0, sucessos: 0, soma: 0 };
  }
  const st = db.stats[from][unif];
  st.nome = personagem;
  st.rolagens += 1;
  st.soma += numero;
  if (numero === 20) st.crit20 += 1;
  if (numero === 1) st.crit1 += 1;
  if (faixaKey === 'clean' || faixaKey === 'crit_win') st.sucessos += 1;
  saveDB('mesa_d20_v63', db);
}

function montarPlaquinhaD20({ personagem, acaoBonita, numero, faixa, desfecho, resumoRpg, ehExtrema, modoExtra, chatJid }) {
  const era = getTemaAtivoChat(chatJid);
  const kao = kaomojiDaEra(era);
  const topo = era === 'natal'
    ? '୨୧ 𓂃 ࣪˖ ❄️ 🎲 ❄️ ˖ ࣪ 𓂃 ୨୧'
    : (era === 'viperion' ? '୨୧ 𓂃 ࣪˖ 🐍 🎲 🩵 ˖ ࣪ 𓂃 ୨୧' : '୨୧ 𓂃 ࣪˖ ☀️ 🎲 🌴 ˖ ࣪ 𓂃 ୨୧');
  const div = era === 'natal'
    ? '͝ ⏝ ‿ ︶ ❄️ ✦ 🎲 ✦ ❄️ ︶ ‿ ⏝ ͝'
    : (era === 'viperion' ? '͝ ⏝ ‿ ︶ 🐍 ✦ 🎲 ✦ 🫧 ︶ ‿ ⏝ ͝' : '͝ ⏝ ‿ ︶ 🌊 ✦ 🎲 ✦ 🍊 ︶ ‿ ⏝ ͝');

  const titBonito = aplicarFonte('Destino D20 · Mesa de RPG', 'boldScript');
  const pBonito = estilizarBoldItalic(personagem);
  const selos = [
    `🎲 *Dado:* *${numero} / 20*${modoExtra ? ` _(${modoExtra})_` : ''}`,
    `${faixa.icone} *Veredito:* *${faixa.statusCurto}*`,
    ehExtrema ? `🛡️ *Regra Anti-Apelação:* _Ação Extrema (só passa com 18, 19 ou 20)_` : ''
  ].filter(Boolean).join('\n');

  return [
    topo,
    `ꫂ᷼ ♱ᩙ ࡙ 🎲 *${titBonito}*`,
    `ꐎꐎ ✦ ︵͡⌒ ﹗ ✧ *Portador / Personagem:* ${pBonito}`,
    div,
    '',
    `ꫂ᷼ ♱ᩙ ࡙ ✍️ 𝑨𝒄̧𝒂̃𝒐 𝑫𝒆𝒄𝒍𝒂𝒓𝒂𝒅𝒂`,
    `> ⊹ _${acaoBonita}_`,
    '',
    `ꫂ᷼ ♱ᩙ ࡙ 🎯 𝑹𝒆𝒔𝒖𝒍𝒕𝒂𝒅𝒐 𝒅𝒐 𝑫𝒂𝒅𝒐`,
    selos,
    '',
    `ꫂ᷼ ♱ᩙ ࡙ 📖 𝑵𝒂𝒓𝒓𝒂𝒄̧𝒂̃𝒐 𝒅𝒂 𝑪𝒆𝒏𝒂`,
    `> ✦ ${desfecho}`,
    '',
    `ꫂ᷼ ♱ᩙ ࡙ 📌 𝑷𝒂𝒓𝒂 𝑳𝒆𝒗𝒂𝒓 𝒂𝒐 𝑹𝑷𝑮`,
    `> _${resumoRpg}_`,
    '',
    div,
    `_Mesa de Dados · Destino D20_ 🎲  ${kao}`
  ].join('\n');
}

// =========================================================================
// HANDLER PRINCIPAL DA MESA D20 + BATER COXA!
// =========================================================================
async function handleMesaDadoD20V63(cmd, ctx) {
  if (!ALL_MESA_D20_V63_COMMANDS.includes(cmd)) return false;

  const { sock, from, msg, sender, pushName, args } = ctx;
  const textoArg = args.join(' ').trim();
  const nome = resolverNomeLimpo(sender, pushName);
  const rp = obterPersonagemRP(sender, pushName, from);
  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const qInfo = m?.extendedTextMessage?.contextInfo;
  const mentioned = qInfo?.mentionedJid?.[0] || qInfo?.participant || null;

  // ==================== 1. D20 CINEMATOGRÁFICO PRINCIPAL (+ EXTREMO / VANTAGEM / DESVANTAGEM) ====================
  if (['d20', 'dado20', 'rolard20', 'destinod20', 'acaod20', 'd20extremo', 'd20vantagem', 'd20desvantagem'].includes(cmd)) {
    let acao = textoArg;
    let ehExtrema = cmd === 'd20extremo';
    if (/^extremo\b/i.test(acao)) {
      ehExtrema = true;
      acao = acao.replace(/^extremo\s*/i, '').trim();
    }
    if (!acao) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          '🎲 Mesa de Dados · Destino D20',
          `Escreva a *ação* que o seu personagem vai tentar na cena!\n\n` +
          `▸ *Normal:* *!d20 salto pelo telhado para interceptar o vilão*\n` +
          `▸ *Ação Extrema (18–20):* *!d20extremo tento arrancar o Miraculous do inimigo*\n` +
          `▸ *Vantagem (2 dados, fica o maior):* *!d20vantagem esquivo usando o terreno*\n` +
          `▸ *Desvantagem (2 dados, fica o menor):* *!d20desvantagem corro ferido na chuva*\n\n` +
          `📜 Regras das 5 faixas: *!regrasd20* · Menu da Mesa: *!menudado*`
        )
      }, { quoted: msg });
      return true;
    }

    if (!ehExtrema && REGEX_ACAO_EXTREMA.test(norm(acao))) ehExtrema = true;

    let numero = Math.floor(Math.random() * 20) + 1;
    let modoExtra = '';
    if (cmd === 'd20vantagem') {
      const r1 = Math.floor(Math.random() * 20) + 1;
      const r2 = Math.floor(Math.random() * 20) + 1;
      numero = Math.max(r1, r2);
      modoExtra = `Vantagem: ${r1} e ${r2} → ${numero}`;
    } else if (cmd === 'd20desvantagem') {
      const r1 = Math.floor(Math.random() * 20) + 1;
      const r2 = Math.floor(Math.random() * 20) + 1;
      numero = Math.min(r1, r2);
      modoExtra = `Desvantagem: ${r1} e ${r2} → ${numero}`;
    }

    const faixa = classificarResultadoD20(numero, ehExtrema);
    await sock.sendMessage(from, { react: { text: '🎲', key: msg.key } }).catch(() => {});

    // Dispara IA + Avatar em PARALELO enquanto envia o GIF animado do dado girando!
    const promIA = narrarAcaoD20ComIA({
      personagem: rp.nomeRP,
      mirac: rp.mirac,
      acaoBruta: acao,
      numero,
      faixa,
      ehExtrema,
      modoExtra
    });
    const promAv = pegarAv(sock, sender);

    if (fs.existsSync(D20_SPIN_GIF)) {
      const spinCap = `🎲 *${rp.curto}* jogou o *D20 do Destino* na mesa...\n> _“${acao.slice(0, 110)}”_\n✨ _Rolando os 20 lados..._`;
      await enviarGifOuImagem(sock, from, msg, D20_SPIN_GIF, spinCap).catch(() => {});
    }

    const [narr, avUrl] = await Promise.all([promIA, promAv]);
    registrarRolagemD20DB(from, sender, rp.curto, numero, faixa.faixaKey, acao);

    const card = await gerarCardD20V63({
      numero,
      faixaKey: faixa.faixaKey,
      vereditoCurto: faixa.statusCurto,
      nomeJogador: nome,
      personagem: rp.nomeRP,
      acao: narr.acaoBonita || acao,
      ehExtrema,
      modoExtra,
      avatarUrl: avUrl
    }).catch(() => null);

    const placa = montarPlaquinhaD20({
      personagem: rp.nomeRP,
      acaoBonita: narr.acaoBonita,
      numero,
      faixa,
      desfecho: narr.desfecho,
      resumoRpg: narr.resumoRpg,
      ehExtrema,
      modoExtra,
      chatJid: from
    });

    await sock.sendMessage(from, card ? { image: card, caption: placa } : { text: placa }, { quoted: msg });
    return true;
  }

  // ==================== 2. MEME "BATER COXA / BATENDO COXA" (TORNADO & VENTANIA!) ====================
  if (['batercoxa', 'batendocoxa', 'coxa'].includes(cmd)) {
    await sock.sendMessage(from, { react: { text: '🌪️', key: msg.key } }).catch(() => {});
    const alvoNome = mentioned ? resolverNomeLimpo(mentioned, 'vítima do vento') : '';
    const vel = Math.floor(Math.random() * 340) + 140; // 140 a 480 km/h!
    const ef = vel >= 410 ? 'EF5 APOCALÍPTICO' : (vel >= 330 ? 'EF4 EXTREMO' : (vel >= 250 ? 'EF3 DESTRUIDOR' : (vel >= 190 ? 'EF2 FORTE' : 'EF1 BRISA CAÓTICA')));
    const estragos = [
      `bateu coxa tão forte que abriu um tornado ${ef} e arrancou o telhado da Yang House!`,
      `foi batendo coxa no ritmo da música e a ventania mandou as cadeiras da praia até a Torre Eiffel!`,
      `meteu um batendo coxa na velocidade do som — o vento derrubou o Wi-Fi do bairro inteiro e deixou todo mundo descabelado!`,
      `bateu coxa sem freio, gerou uma rajada de ${vel} km/h e fez até os Kwamis girarem igual ventilador de teto!`,
      `emendou 3 batidas de coxa seguidas e a Defesa Civil emitiu alerta vermelho de furacão tropical!`,
      `começou a bater coxa de brincadeira e criou um redemoinho tão grande que levou a caixa de som flutuando pro céu!`
    ];
    const estrago = alvoNome
      ? `${nome} foi batendo coxa na direção de ${alvoNome} a ${vel} km/h e arremessou ${alvoNome} girando dentro de um tornado ${ef}!`
      : `${nome} ${escolher(estragos)}`;

    const avUrl = await pegarAv(sock, sender);
    const card = await gerarCardBaterCoxaV63({
      nome,
      alvoNome,
      velocidadeKmh: vel,
      escalaEF: ef.split(' ')[0],
      estrago,
      avatarUrl: avUrl
    }).catch(() => null);

    const cap = decorarNatal(
      '🌪️ BATENDO COXA · ALERTA DE TORNADO!',
      `🦵💥 *${nome}* começou a bater coxa no talo!\n\n` +
      `🌬️ *Velocidade da Rajada:* *${vel} km/h* (*${ef}*)\n` +
      `📡 *Ocorrência:* ${estrago}` +
      (textoArg && !mentioned ? `\n💬 _"${textoArg}"_` : '') +
      `\n\n🎶 _“Batendo coxa, batendo coxa...” — segurem as telhas!!_ 🌪️😂`
    );

    await sock.sendMessage(
      from,
      card ? { image: card, caption: cap, mentions: mentioned ? [sender, mentioned] : [sender] } : { text: cap, mentions: mentioned ? [sender, mentioned] : [sender] },
      { quoted: msg }
    );
    return true;
  }

  // ==================== 3. DISPUTA RESISTIDA D20 × D20 (!disputad20 / !duelod20mesa @pessoa <ação>) ====================
  if (cmd === 'disputad20' || cmd === 'duelod20mesa') {
    if (!mentioned || mentioned === sender) {
      await sock.sendMessage(from, {
        text: decorarNatal('⚔️ Disputa Resistida D20', 'Marque o adversário e descreva o choque de ações!\n▸ Ex: *!disputad20 @pessoa disputo quem pega a caixa caída primeiro*')
      }, { quoted: msg });
      return true;
    }
    const rp2 = obterPersonagemRP(mentioned, resolverNomeLimpo(mentioned, 'Adversário'), from);
    const cena = textoArg.replace(/@\d+/g, '').trim() || 'um choque direto de reflexos e poder na cena';
    const r1 = Math.floor(Math.random() * 20) + 1;
    const r2 = Math.floor(Math.random() * 20) + 1;
    const empate = r1 === r2;
    const venc = r1 > r2 ? rp.curto : rp2.curto;
    const perd = r1 > r2 ? rp2.curto : rp.curto;

    let narrDisp = empate
      ? `As forças de ${rp.curto} e ${rp2.curto} colidem em equilíbrio absoluto! Ninguém recua um milímetro e a tensão explode na cena.`
      : `${venc} antecipa o movimento no último instante, supera a guarda de ${perd} e assume o controle total da disputa!`;
    try {
      const iaD = await chamarLLMReal(
        'Narre em 2 frases cinematográficas em PT-BR o resultado de uma disputa D20 de RPG de mesa.',
        [],
        `Disputa: "${cena}". ${rp.curto} tirou ${r1}/20 contra ${rp2.curto} que tirou ${r2}/20. ${empate ? 'Empate tenso!' : `Vencedor: ${venc}.`}`
      );
      if (iaD && iaD.length > 15) narrDisp = String(iaD).trim().slice(0, 340);
    } catch {}

    await sock.sendMessage(from, {
      text: decorarNatal(
        '⚔️ Disputa Resistida · D20 × D20',
        `🎬 *Cena:* _${cena}_\n\n` +
        `🎲 *${rp.curto}:* *${r1} / 20*\n` +
        `🎲 *${rp2.curto}:* *${r2} / 20*\n\n` +
        `${empate ? '⚖️ *EMPATE TENSO!* Ambos travam o golpe no ar!' : `🏆 *VENCEDOR(A):* *${venc}*!`}\n\n` +
        `📖 _${narrDisp}_`
      ),
      mentions: [sender, mentioned]
    }, { quoted: msg });
    return true;
  }

  // ==================== 4. ROLADOR UNIVERSAL DE DADOS DE MESA (!dados 2d6+3 / d100 / d12) ====================
  if (cmd === 'dados' || cmd === 'rolardados') {
    const expr = (textoArg || '1d20').toLowerCase().replace(/\s+/g, '');
    const mD = expr.match(/^(\d{0,2})d(\d{1,3})([+-]\d{1,3})?$/);
    if (!mD) {
      await sock.sendMessage(from, {
        text: decorarNatal('🎲 Rolador de Dados de Mesa', 'Use o formato RPG:\n▸ *!dados d6* · *!dados d12* · *!dados d100*\n▸ *!dados 2d6+3* · *!dados 3d8-1* · *!dados 4d10*')
      }, { quoted: msg });
      return true;
    }
    const qtd = Math.max(1, Math.min(20, parseInt(mD[1] || '1', 10)));
    const lados = Math.max(2, Math.min(1000, parseInt(mD[2], 10)));
    const mod = parseInt(mD[3] || '0', 10);
    const rols = Array.from({ length: qtd }, () => Math.floor(Math.random() * lados) + 1);
    const soma = rols.reduce((a, b) => a + b, 0) + mod;
    await sock.sendMessage(from, {
      text: decorarNatal(
        `🎲 Rolagem · ${qtd}d${lados}${mod ? (mod > 0 ? `+${mod}` : mod) : ''}`,
        `👤 *${rp.curto}* rolou os dados:\n▸ *Valores:* \`[ ${rols.join(', ')} ]\`${mod ? ` (${mod > 0 ? '+' : ''}${mod})` : ''}\n🏆 *TOTAL:* *${soma}*`
      )
    }, { quoted: msg });
    return true;
  }

  // ==================== 5. INICIATIVA & ORDEM DE TURNOS (!iniciativa / !iniciativamesa) ====================
  if (cmd === 'iniciativa' || cmd === 'iniciativamesa') {
    const db = loadDB('mesa_d20_v63', { historico: {}, stats: {}, iniciativa: {}, fichas: {} });
    if (!db.iniciativa[from]) db.iniciativa[from] = { lista: [], turnoIdx: 0 };
    const sala = db.iniciativa[from];
    const sub = norm(args[0] || '');

    if (sub === 'limpar' || sub === 'reset' || sub === 'zerar') {
      db.iniciativa[from] = { lista: [], turnoIdx: 0 };
      saveDB('mesa_d20_v63', db);
      await sock.sendMessage(from, { text: decorarNatal('🧹 Ordem de Turnos Limpa!', 'A fila de iniciativa da mesa foi zerada. Use *!iniciativa* para rolar nova entrada!') }, { quoted: msg });
      return true;
    }

    if (sub === 'ordem' || sub === 'ver') {
      if (!sala.lista.length) {
        await sock.sendMessage(from, { text: decorarNatal('⚔️ Ordem de Turnos Vazia', 'Ninguém rolou iniciativa ainda! Cada jogador manda *!iniciativa* pra entrar na fila!') }, { quoted: msg });
        return true;
      }
      const linhas = sala.lista.map((p, i) => `${i === sala.turnoIdx ? '▶️' : `${i + 1}º`} *${p.nome}* — 🎲 *${p.valor}*`).join('\n');
      await sock.sendMessage(from, { text: decorarNatal('⚔️ Ordem de Turnos da Mesa', `${linhas}\n\n› Avançar turno: *!iniciativa proximo* · Zerar: *!iniciativa limpar*`) }, { quoted: msg });
      return true;
    }

    if (sub === 'proximo' || sub === 'next') {
      if (!sala.lista.length) {
        await sock.sendMessage(from, { text: decorarNatal('⚔️ Fila Vazia', 'Rolem *!iniciativa* primeiro!') }, { quoted: msg });
        return true;
      }
      sala.turnoIdx = (sala.turnoIdx + 1) % sala.lista.length;
      saveDB('mesa_d20_v63', db);
      const atual = sala.lista[sala.turnoIdx];
      await sock.sendMessage(from, {
        text: decorarNatal('▶️ Próximo Turno!', `É a vez de *${atual.nome}* agir! (Iniciativa: *${atual.valor}*)\n› Use *!d20 <sua ação>*!`)
      }, { quoted: msg });
      return true;
    }

    // Entra/rola iniciativa do jogador atual
    const val = Math.floor(Math.random() * 20) + 1;
    const nmEnt = args.join(' ').replace(/^entrar\s*/i, '').trim() || rp.curto;
    sala.lista = sala.lista.filter(x => norm(x.nome) !== norm(nmEnt));
    sala.lista.push({ nome: nmEnt, valor: val });
    sala.lista.sort((a, b) => b.valor - a.valor);
    sala.turnoIdx = 0;
    saveDB('mesa_d20_v63', db);
    const linhas = sala.lista.map((p, i) => `${i === 0 ? '▶️' : `${i + 1}º`} *${p.nome}* — 🎲 *${p.valor}*`).join('\n');
    await sock.sendMessage(from, {
      text: decorarNatal('⚡ Iniciativa Rolada!', `🎲 *${nmEnt}* tirou *${val}/20*!\n\n*Ordem Atual da Mesa:*\n${linhas}\n\n› Avançar: *!iniciativa proximo* · Limpar: *!iniciativa limpar*`)
    }, { quoted: msg });
    return true;
  }

  // ==================== 6. MINI-FICHA D20 & TESTE DE ATRIBUTO (!ficha20 / !testeatributo) ====================
  if (cmd === 'ficha20') {
    const db = loadDB('mesa_d20_v63', { historico: {}, stats: {}, iniciativa: {}, fichas: {} });
    const unif = resolverJidUnificado(sender) || sender;
    const rolarNova = !db.fichas[unif] || /^(rerolar|nova|reset)$/i.test(args[0] || '');
    if (rolarNova) {
      const rMod = () => Math.floor(Math.random() * 5) - 1; // -1 a +3
      db.fichas[unif] = {
        nome: rp.nomeRP,
        forca: rMod(), agilidade: rMod(), intelecto: rMod(), carisma: rMod(), sorte: rMod(), poder: Math.max(1, rMod())
      };
      saveDB('mesa_d20_v63', db);
    }
    const f = db.fichas[unif];
    f.nome = rp.nomeRP;
    const fmtM = (v) => (v >= 0 ? `+${v}` : `${v}`);
    await sock.sendMessage(from, {
      text: decorarNatal(
        `📜 Ficha D20 · ${rp.curto}`,
        `💪 *Força:* \`${fmtM(f.forca)}\`  │  ⚡ *Agilidade:* \`${fmtM(f.agilidade)}\`\n` +
        `🧠 *Intelecto:* \`${fmtM(f.intelecto)}\`  │  ✨ *Carisma:* \`${fmtM(f.carisma)}\`\n` +
        `🍀 *Sorte:* \`${fmtM(f.sorte)}\`  │  🦋 *Poder:* \`${fmtM(f.poder)}\`\n\n` +
        `› Testar atributo: *!testeatributo agilidade salto pelo telhado*\n` +
        `› Rolar novos atributos: *!ficha20 rerolar*`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'testeatributo') {
    const db = loadDB('mesa_d20_v63', { historico: {}, stats: {}, iniciativa: {}, fichas: {} });
    const unif = resolverJidUnificado(sender) || sender;
    if (!db.fichas[unif]) {
      db.fichas[unif] = { nome: rp.nomeRP, forca: 1, agilidade: 2, intelecto: 1, carisma: 2, sorte: 1, poder: 2 };
      saveDB('mesa_d20_v63', db);
    }
    const mapaAtr = {
      forca: 'forca', agilidade: 'agilidade', agi: 'agilidade', destreza: 'agilidade',
      intelecto: 'intelecto', inteligencia: 'intelecto', int: 'intelecto',
      carisma: 'carisma', car: 'carisma', sorte: 'sorte', poder: 'poder', magia: 'poder'
    };
    const atrKey = mapaAtr[norm(args[0] || '')];
    if (!atrKey) {
      await sock.sendMessage(from, {
        text: decorarNatal('🎯 Teste de Atributo D20', 'Escolha o atributo + ação:\n▸ `forca`, `agilidade`, `intelecto`, `carisma`, `sorte`, `poder`\n▸ Ex: *!testeatributo carisma convenço o guarda a abrir a porta*')
      }, { quoted: msg });
      return true;
    }
    const mod = Number(db.fichas[unif][atrKey] || 0);
    const dado = Math.floor(Math.random() * 20) + 1;
    const total = Math.max(1, Math.min(20, dado + mod));
    const acaoA = args.slice(1).join(' ').trim() || `teste puro de ${atrKey}`;
    const faixa = classificarResultadoD20(dado === 1 ? 1 : (dado === 20 ? 20 : total), REGEX_ACAO_EXTREMA.test(norm(acaoA)));
    const narr = await narrarAcaoD20ComIA({
      personagem: rp.nomeRP, mirac: rp.mirac, acaoBruta: `[${atrKey.toUpperCase()}] ${acaoA}`,
      numero: total, faixa, ehExtrema: false, modoExtra: `D20 (${dado}) ${mod >= 0 ? '+' : ''}${mod} ${atrKey}`
    });
    const placa = montarPlaquinhaD20({
      personagem: rp.nomeRP, acaoBonita: narr.acaoBonita, numero: total, faixa,
      desfecho: narr.desfecho, resumoRpg: narr.resumoRpg, ehExtrema: false,
      modoExtra: `Dado ${dado} ${mod >= 0 ? '+' : ''}${mod} (${atrKey})`, chatJid: from
    });
    await sock.sendMessage(from, { text: placa }, { quoted: msg });
    return true;
  }

  // ==================== 7. SALVAGUARDA, DANO, REVIVAL/EVENTO DE CENA, CLIMA & LOOT ====================
  if (cmd === 'salvaguarda') {
    const tipo = textoArg || 'esquiva de emergência';
    const num = Math.floor(Math.random() * 20) + 1;
    const passou = num >= 12;
    const crit = num === 20;
    const falhaC = num === 1;
    const resTxt = crit
      ? `🌟 *20 NATURAL!* ${rp.curto} não só escapou ileso(a) de *${tipo}* como ainda ganhou uma abertura perfeita de contra-ataque!`
      : falhaC
        ? `💀 *1 NATURAL!* ${rp.curto} travou na hora H e recebeu o impacto total de *${tipo}*!`
        : passou
          ? `✅ *PASSOU (${num}/20)!* ${rp.curto} reagiu rápido e conseguiu resistir/esquivar de *${tipo}*!`
          : `❌ *FALHOU (${num}/20)!* ${rp.curto} não conseguiu escapar a tempo de *${tipo}* e sofreu o efeito!`;
    await sock.sendMessage(from, { text: decorarNatal('🛡️ Teste de Salvaguarda (D20)', resTxt) }, { quoted: msg });
    return true;
  }

  if (cmd === 'danomesa') {
    const expr = (textoArg || '1d8').toLowerCase().replace(/\s+/g, '');
    const mD = expr.match(/^(\d{0,2})d(\d{1,3})([+-]\d{1,3})?$/);
    const qtd = mD ? Math.max(1, Math.min(10, parseInt(mD[1] || '1', 10))) : 1;
    const lados = mD ? Math.max(4, Math.min(100, parseInt(mD[2], 10))) : 8;
    const mod = mD ? parseInt(mD[3] || '0', 10) : 0;
    const rols = Array.from({ length: qtd }, () => Math.floor(Math.random() * lados) + 1);
    const crit = Math.random() < 0.15;
    const bruto = rols.reduce((a, b) => a + b, 0) + mod;
    const finalDano = crit ? bruto * 2 : bruto;
    await sock.sendMessage(from, {
      text: decorarNatal(
        crit ? '💥 DANO CRÍTICO NA MESA!' : '⚔️ Rolagem de Dano',
        `👤 *${rp.curto}* rolou \`${qtd}d${lados}${mod ? (mod > 0 ? `+${mod}` : mod) : ''}\`:\n▸ *Dados:* \`[ ${rols.join(', ')} ]\`${crit ? ' × 2 (CRÍTICO!)' : ''}\n🔥 *DANO CAUSADO:* *${finalDano} HP*!`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'sortecena') {
    const reviravoltas = [
      '⚡ Um apagão súbito corta todas as luzes do quarteirão por 2 turnos!',
      '🌪️ Uma rajada violenta de vento derruba objetos e reduz a visibilidade de todos!',
      '🦋 Um vulto misterioso observa a cena do alto de um telhado próximo...',
      '💎 Um objeto brilhante cai no chão bem no meio da disputa — quem alcança primeiro?',
      '🚨 Sirenes e civis aparecem de repente, obrigando os heróis a proteger a área!',
      '☀️ Um raio dourado do pôr do sol ofusca a visão do adversário por 1 turno!',
      '🌀 O piso cede parcialmente revelando uma passagem secreta subterrânea!'
    ];
    await sock.sendMessage(from, {
      text: decorarNatal('🎭 Reviravolta Inesperada na Cena!', `🎲 *Evento Sorteado:*\n${escolher(reviravoltas)}\n\n› _Levem essa reviravolta pro grupo principal do RPG!_`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'climamesa') {
    const climas = [
      '☀️ *Pôr do Sol ViperSun:* céu laranja-dourado limpo, visibilidade total e brisa quente!',
      '⛈️ *Tempestade Elétrica em Paris:* raios iluminam os telhados e piso escorregadio (-1 em corrida)!',
      '🌫️ *Névoa Densa da Madrugada:* ninguém enxerga além de 10 metros — perfeito pra furtividade!',
      '🌘 *Eclipse Carmesim:* atmosfera pesada e poderes místicos intensificados!',
      '🌸 *Brisa de Primavera:* clima calmo e ideal para cenas de conversa, plano ou treino!'
    ];
    await sock.sendMessage(from, { text: decorarNatal('🌦️ Clima & Ambiente da Cena', escolher(climas)) }, { quoted: msg });
    return true;
  }

  if (cmd === 'lootmesa') {
    const itens = [
      '🧪 *Poção de Fôlego Instantâneo* (recupera energia na cena)',
      '🗺️ *Mapa Rasgado de Paris* (dá vantagem em 1 teste de investigação)',
      '✨ *Amuleto Mágico Cintilante* (+2 no próximo teste de Salvaguarda)',
      '🔑 *Chave Antiga Ornamentada* (abre uma passagem trancada)',
      '🍪 *Macaron Especial do Mestre Fu* (recarrega o Kwami imediatamente)',
      '📜 *Bilhete Misterioso Cifrado* (pista secreta sobre o próximo vilão!)'
    ];
    await sock.sendMessage(from, {
      text: decorarNatal('🎁 Tesouro / Item Encontrado na Cena!', `✨ *${rp.curto}* encontrou:\n▸ ${escolher(itens)}`)
    }, { quoted: msg });
    return true;
  }

  // ==================== 8. HISTÓRICO, RANKING D20 & REGRAS OFICIAIS DA SALA DO DADO ====================
  if (cmd === 'historico20') {
    const db = loadDB('mesa_d20_v63', { historico: {}, stats: {}, iniciativa: {}, fichas: {} });
    const hist = (db.historico[from] || []).slice(0, 10);
    const ic = { crit_fail: '💀', fail: '❌', partial: '⚖️', clean: '✅', crit_win: '🌟' };
    const txt = hist.length
      ? hist.map((h, i) => `*${i + 1}.* ${ic[h.faixaKey] || '🎲'} *${h.personagem}* tirou *${h.numero}/20* — _"${h.acao}"_`).join('\n')
      : 'Nenhuma rolagem registrada nesta mesa ainda! Use *!d20 <ação>*!';
    await sock.sendMessage(from, { text: decorarNatal('📜 Últimas Rolagens da Mesa D20', txt) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rankd20') {
    const db = loadDB('mesa_d20_v63', { historico: {}, stats: {}, iniciativa: {}, fichas: {} });
    const arr = Object.values(db.stats[from] || {});
    if (!arr.length) {
      await sock.sendMessage(from, { text: decorarNatal('🏆 Ranking da Mesa D20', 'Ninguém rolou o D20 nesta mesa ainda! Estreie com *!d20 <ação>*!') }, { quoted: msg });
      return true;
    }
    const topSorte = [...arr].sort((a, b) => (b.crit20 * 100 + b.sucessos * 5) - (a.crit20 * 100 + a.sucessos * 5)).slice(0, 5);
    const topAzar = [...arr].filter(x => x.crit1 > 0).sort((a, b) => b.crit1 - a.crit1).slice(0, 3);
    const lSorte = topSorte.map((x, i) => `${['🥇', '🥈', '🥉', '4º', '5º'][i]} *${x.nome}* — 🌟 *${x.crit20}x Crítico 20* · ✅ ${x.sucessos}/${x.rolagens}`).join('\n');
    const lAzar = topAzar.length
      ? '\n\n💀 *Clube do Azar (Falha Crítica 1):*\n' + topAzar.map(x => `• *${x.nome}* — 💀 *${x.crit1}x tirou 1*`).join('\n')
      : '';
    await sock.sendMessage(from, { text: decorarNatal('🏆 Ranking Oficial · Mesa de Dados D20', `🌟 *Mais Sortudos da Mesa:*\n${lSorte}${lAzar}`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'regrasd20') {
    await sock.sendMessage(from, {
      text: decorarNatal(
        '🎲 Regras Oficiais · Sala do Dado D20',
        `📌 *Como funciona a Sala do Dado:*\n` +
        `_O RPG principal continua no grupo da House! Use esta sala para rolar as ações tensas no D20 com narração da IA e leve o resultado de volta pro seu turno!_\n\n` +
        `🎯 *As 5 Faixas Oficiais do D20:*\n` +
        `• 💀 *1* → *Falha Crítica* (Desastre total!)\n` +
        `• ❌ *2 a 9* → *Falha* (Não deu certo)\n` +
        `• ⚖️ *10 a 14* → *Sucesso Parcial* (Dá certo, mas com custo/arranhão)\n` +
        `• ✅ *15 a 19* → *Sucesso Limpo* (Execução perfeita!)\n` +
        `• 🌟 *20* → *Sucesso Crítico* (Lendário!)\n\n` +
        `🛡️ *Regra Anti-Apelação:*\n` +
        `_Ações extremas (arrancar/roubar Miraculous, escapar de emboscada fechada, quebrar poder pesado) SÓ passam com *18, 19 ou 20* — e a IA já aplica isso automaticamente!_\n\n` +
        `› Ver todos os 20 comandos da mesa: *!menudado*`
      )
    }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = {
  ALL_MESA_D20_V63_COMMANDS,
  classificarResultadoD20,
  handleMesaDadoD20V63
};
