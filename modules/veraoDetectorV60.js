const { decorarNatal, escolher } = require('../utils/natal');
const { updateGroupSettings, setTemaGlobalBot, getTemaGlobalBot, defaultsPorEra } = require('../utils/groupConfig');
const { verificarAdmin } = require('./personalizar');
const { resolverNomeLimpo } = require('../utils/jidResolver');
const { verificarTextoIA, gerarCardDetectorIAV60 } = require('../utils/detectorIAV60');
const { preBaixarFaixasViperSun, salvarAudioViperSunManual } = require('../utils/audioMenu');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { gerarCardScannerNeonV33 } = require('../utils/cardsV33');
const { gerarCardBrincadeiraV42 } = require('../utils/cardsV42');
const { baixarMidiaRapido } = require('../utils/mediaEngine');

const ALL_VERAO_DETECTOR_V60_COMMANDS = [
  'verificaria', 'detectaria', 'eia', 'checkia', 'iaouhumano',
  'temavipersun', 'temasun', 'temanatal', 'temaglobal',
  'audiovipersun', 'audiohousewife', 'audiomidnightsun', 'baixaraudiosmenu', 'atualizaraudiosmenu', 'limparaudiosmenu', 'setaudiovipersun',
  'praia', 'drink', 'caipirinha', 'aguadecoco', 'bronze', 'bronzeado',
  'calor', 'onda', 'surfar', 'luau', 'pordosol', 'churrasco',
  'volei', 'picole', 'veraoenquete', 'horoscopoverao', 'lookverao',
  'playlistverao', 'vibesol', 'duplapraia', 'quemsol'
];

async function pegarAv(sock, jid) {
  if (!jid) return null;
  try {
    return await Promise.race([sock.profilePictureUrl(jid, 'image'), new Promise(r => setTimeout(() => r(null), 1100))]);
  } catch { return null; }
}

function extrairTextoCitado(msg) {
  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const q = m?.extendedTextMessage?.contextInfo?.quotedMessage;
  if (!q) return '';
  const qu = q.ephemeralMessage?.message || q;
  return (
    qu.conversation ||
    qu.extendedTextMessage?.text ||
    qu.imageMessage?.caption ||
    qu.videoMessage?.caption ||
    ''
  ).trim();
}

async function handleVeraoDetectorV60(cmd, ctx) {
  if (!ALL_VERAO_DETECTOR_V60_COMMANDS.includes(cmd)) return false;

  const { sock, from, msg, sender, pushName, args } = ctx;
  const ehGrupo = from.endsWith('@g.us');
  const textoArg = args.join(' ').trim();
  const nome = resolverNomeLimpo(sender, pushName);
  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const qInfo = m?.extendedTextMessage?.contextInfo;
  const mentioned = qInfo?.mentionedJid?.[0] || qInfo?.participant || null;
  const alvoNome = mentioned ? resolverNomeLimpo(mentioned, 'Membro') : nome;

  if (['verificaria', 'detectaria', 'eia', 'checkia', 'iaouhumano'].includes(cmd)) {
    const citado = extrairTextoCitado(msg);
    const textoAlvo = textoArg.replace(/^["'“”]|["'“”]$/g, '').trim() || citado;

    if (!textoAlvo || textoAlvo.length < 4) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          '🔍 Detector Forense de IA',
          `Descubra se um texto foi escrito por *IA* ou por *Humano*!\n\n` +
          `▸ *Jeito 1:* envie *.verificaria "Olá! Sou o Gemini"*\n` +
          `▸ *Jeito 2:* *responda* qualquer mensagem no grupo com *.verificaria*!\n\n` +
          `🧠 Analisa *Burstiness* (variação rítmica das frases), *Vocabulário (TTR)*, *Assinaturas & Clichês de IA em PT-BR*, *Sinais Humanos BR* + *Auditoria Semântica*!`
        )
      }, { quoted: msg });
      return true;
    }

    await sock.sendMessage(from, { react: { text: '🔍', key: msg.key } }).catch(() => {});
    const res = await verificarTextoIA(textoAlvo);
    const card = gerarCardDetectorIAV60(res);

    const sinaisIaTxt = res.est.sinaisIA.length
      ? res.est.sinaisIA.slice(0, 4).map(s => `  ◦ ${s}`).join('\n')
      : '  ◦ Nenhum padrão artificial forte encontrado';
    const sinaisHumTxt = res.est.sinaisHumanos.length
      ? res.est.sinaisHumanos.slice(0, 3).map(s => `  ◦ ${s}`).join('\n')
      : '  ◦ Poucos marcadores informais espontâneos';

    const cap = decorarNatal(
      `${res.veredito.emoji} Verificação de IA · ${res.probabilidadeIA}%`,
      `📊 *Veredito:* *${res.veredito.titulo}*\n` +
      `🤖 *Chance de IA:* *${res.probabilidadeIA}%*  |  🧑 *Humano:* *${res.probabilidadeHumano}%*\n` +
      `📐 *Métricas:* ${res.est.totalPalavras} palavras · Burstiness: *${res.est.burstiness ?? 'curto'}* · Entropia: *${res.est.entropia ?? 0}* · Confiança: *${res.est.confianca}*\n` +
      `🧪 *Camadas:* Estilometria *${res.est.scoreLocal}%*${res.scoreLLM !== null ? ` · Auditoria Semântica *${res.scoreLLM}%*` : ''}\n\n` +
      `🔎 *Sinais de IA:*\n${sinaisIaTxt}\n\n` +
      `💬 *Sinais Humanos:*\n${sinaisHumTxt}` +
      (res.trechoSuspeito ? `\n\n🎯 *Trecho mais suspeito:* _"${res.trechoSuspeito}"_` : '') +
      (res.explicacaoLLM ? `\n\n🧠 *Parecer Forense:* _${res.explicacaoLLM}_` : '') +
      `\n\n⚠️ _Aviso: detectores de IA medem probabilidade estilística e não são prova absoluta._`
    );

    await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }

  if (cmd === 'temaglobal') {
    const ehAdm = !ehGrupo || await verificarAdmin(sock, from, sender, msg);
    if (!ehAdm) {
      await sock.sendMessage(from, { text: decorarNatal('🔒 Somente ADMs / Dono', 'Apenas ADMs podem alternar o tema global!') }, { quoted: msg });
      return true;
    }
    if (!textoArg) {
      const atual = getTemaGlobalBot();
      await sock.sendMessage(from, {
        text: decorarNatal(
          '🎨 Tema Global do ViperBot',
          `Era global ativa agora: *${atual.toUpperCase()}*\n\n` +
          `☀️ *!temaglobal vipersun* — New Era Tropical // Praia // Laranja & Amarelo + Tate McRae & Zara Larsson\n` +
          `🐍 *!temaglobal viperion* — ViperBot Normal Decorado (Vibe Viperion / Luka Turquesa)\n` +
          `🎄 *!temaglobal natal* — Edição Especial de Natal (Neve & Luzinhas)\n\n` +
          `💡 Para mudar só neste grupo, use *!mudartema vipersun | viperion | natal*!`
        )
      }, { quoted: msg });
      return true;
    }
    const novaEra = setTemaGlobalBot(textoArg);
    updateGroupSettings(from, 'pers', { ...defaultsPorEra(novaEra), eraDefinidaV60: true, fotoMenuPath: null });
    await sock.sendMessage(from, {
      text: decorarNatal(
        `✨ Tema Global Alterado para ${novaEra.toUpperCase()}!`,
        `Todo o bot (cards, banners, menus, placas e WebApp) foi atualizado para a era *${novaEra.toUpperCase()}*!\n› Teste agora com *!menu*!`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'temavipersun' || cmd === 'temasun' || cmd === 'temanatal') {
    if (ehGrupo && !(await verificarAdmin(sock, from, sender, msg))) {
      await sock.sendMessage(from, { text: decorarNatal('🔒 Somente ADMs', 'Apenas administradores podem trocar o tema do grupo!') }, { quoted: msg });
      return true;
    }
    const eraAlvo = cmd === 'temanatal' ? 'natal' : 'vipersun';
    updateGroupSettings(from, 'pers', { ...defaultsPorEra(eraAlvo), eraDefinidaV60: true, fotoMenuPath: null });
    await sock.sendMessage(from, {
      text: decorarNatal(
        eraAlvo === 'vipersun' ? '☀️ New Era ViperSun Ativada!' : '🎄 Tema Natal Reativado!',
        eraAlvo === 'vipersun'
          ? `🌴 Visual *Tropical // Praia // Laranja & Amarelo* aplicado em todos os cards, banners, textos e menus!\n🎵 Áudio do *!menu*: alternando entre *Housewife (Tate McRae)* e *Midnight Sun (Zara Larsson)*!\n› Para trocar depois: *!mudartema viperion* ou *!mudartema natal*!`
          : `❄️ Visual *Edição Especial de Natal* restaurado neste grupo!\n› Para voltar ao verão: *!mudartema vipersun*!`
      )
    }, { quoted: msg });
    return true;
  }

  if (['audiovipersun', 'audiohousewife', 'audiomidnightsun'].includes(cmd)) {
    if (ehGrupo && !(await verificarAdmin(sock, from, sender, msg))) {
      await sock.sendMessage(from, { text: decorarNatal('🔒 Somente ADMs', 'Apenas ADMs podem trocar o áudio do menu!') }, { quoted: msg });
      return true;
    }
    const preset = cmd === 'audiohousewife' ? 'housewife' : (cmd === 'audiomidnightsun' ? 'midnightsun' : 'vipersun');
    updateGroupSettings(from, 'pers', { audioPreset: preset, audioMenuPath: null });
    const descAud = preset === 'housewife'
      ? 'Housewife — Tate McRae 🎵'
      : (preset === 'midnightsun' ? 'Midnight Sun — Zara Larsson ☀️' : 'Aleatório: Housewife (Tate McRae) & Midnight Sun (Zara Larsson) 🌴');
    await sock.sendMessage(from, {
      text: decorarNatal('🎵 Áudio do Menu Atualizado!', `✨ Agora o *!menu* toca: *${descAud}*!`)
    }, { quoted: msg });
    return true;
  }

  if (['baixaraudiosmenu', 'atualizaraudiosmenu', 'limparaudiosmenu'].includes(cmd)) {
    await sock.sendMessage(from, { react: { text: '🎵', key: msg.key } }).catch(() => {});
    const forcar = true;
    const res = await preBaixarFaixasViperSun(forcar);
    const linhas = res.map(x => `${x.ok ? '✅' : '⚠️'} *${x.titulo}*\n   ↳ _${x.tituloYoutube}_ (${x.canal})`).join('\n');
    await sock.sendMessage(from, {
      text: decorarNatal(
        '🎵 Áudios Oficiais ViperSun (Sem Remix!)',
        `${linhas}\n\n› *Proporção:* 70% Housewife (Tate McRae) · 30% Midnight Sun (Zara Larsson)!\n› Dica: se preferir subir um MP3 exato do celular, responda o áudio com *!setaudiovipersun housewife* ou *!setaudiovipersun midnightsun*.`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'setaudiovipersun') {
    if (ehGrupo && !(await verificarAdmin(sock, from, sender, msg))) {
      await sock.sendMessage(from, { text: decorarNatal('🔒 Somente ADMs', 'Apenas ADMs podem definir os áudios do menu!') }, { quoted: msg });
      return true;
    }
    const qual = /^mid/i.test(textoArg) ? 'midnightsun' : (/^house/i.test(textoArg) ? 'housewife' : '');
    if (!qual) {
      await sock.sendMessage(from, {
        text: decorarNatal('🎵 Trocar Faixa Manual ViperSun', 'Responda um áudio/MP3 com:\n▸ *!setaudiovipersun housewife*\n▸ *!setaudiovipersun midnightsun*')
      }, { quoted: msg });
      return true;
    }
    const qMsg = m?.extendedTextMessage?.contextInfo?.quotedMessage;
    const qu = qMsg?.ephemeralMessage?.message || qMsg;
    const alvoAud = m?.audioMessage || qu?.audioMessage || m?.videoMessage || qu?.videoMessage;
    const tipoMid = (m?.audioMessage || qu?.audioMessage) ? 'audio' : ((m?.videoMessage || qu?.videoMessage) ? 'video' : null);
    if (!alvoAud || !tipoMid) {
      await sock.sendMessage(from, { text: decorarNatal('🎵 Faltou o Áudio', 'Responda uma mensagem de *áudio/MP3* ou *vídeo* com *!setaudiovipersun ' + qual + '*!') }, { quoted: msg });
      return true;
    }
    const stream = await downloadContentFromMessage(alvoAud, tipoMid);
    let buf = Buffer.from([]);
    for await (const ch of stream) buf = Buffer.concat([buf, ch]);
    const rSave = await salvarAudioViperSunManual(qual, buf, tipoMid === 'video' ? 'mp4' : 'ogg');
    await sock.sendMessage(from, {
      text: decorarNatal(
        rSave.ok ? '✅ Faixa Oficial Salva!' : '⚠️ Aviso ao Salvar',
        rSave.ok
          ? `🎵 *${rSave.titulo}* foi atualizada com o seu áudio exato e já toca no *!menu*!`
          : `Erro: ${rSave.erro}`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'praia') {
    const destinos = [
      '🏖️ *Praia de Copacabana:* água de coco geladíssima, solzinho Tumblr e caixa de som no talo!',
      '🌴 *Praia do Arpoador:* pôr do sol laranja-dourado digno de aplauso e foto aesthetic!',
      '🐚 *Arraial do Cabo:* água azul-turquesa transparente e energia 100% ViperSun!',
      '🌺 *Fernando de Noronha:* golfinhos passando, brisa quente e vibe de férias eternas!',
      '🏄 *Barra da Tijuca:* ondas perfeitas, vôlei de praia e picolé de manga!'
    ];
    await sock.sendMessage(from, { text: decorarNatal(`🏖️ Rolê na Praia · ${nome}`, escolher(destinos)) }, { quoted: msg });
    return true;
  }

  if (['drink', 'caipirinha', 'aguadecoco'].includes(cmd)) {
    const drinks = {
      drink: ['🍹 *Sunset ViperSun:* suco de manga com maracujá, hortelã fresca e borda de açúcar dourado!', '🍍 *Piña Colada Tropical:* abacaxi gelado, leite de coco cremoso e guardinha de papel!', '🍊 *Laranja Sunrise:* laranja fresca, groselha no fundo formando pôr do sol e muito gelo!'],
      caipirinha: ['🍋 *Caipirinha de Limão & Tangerina:* bem gelada na beira da praia, vibe Manno\'li carioca!', '🍓 *Caipifruta de Morango com Maracujá:* docinha, refrescante e super aesthetic!'],
      aguadecoco: ['🥥 *Água de Coco Trincando:* direto do coco verde com canudinho colorido e vista pro mar!']
    };
    const para = mentioned ? ` para *${alvoNome}*` : '';
    await sock.sendMessage(from, {
      text: decorarNatal('🍹 Bar Tropical ViperSun', `✨ *${nome}* serviu${para}:\n${escolher(drinks[cmd])}`),
      mentions: mentioned ? [sender, mentioned] : [sender]
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'bronze' || cmd === 'bronzeado' || cmd === 'vibesol' || cmd === 'calor') {
    const alvo = mentioned || sender;
    const pct = Math.floor(Math.random() * 101);
    const av = await pegarAv(sock, alvo);
    const cfgM = cmd === 'calor'
      ? { tit: 'TERMÔMETRO VIPERSUN', desc: pct > 75 ? '🔥 42°C na sombra — derretendo no estilo!' : (pct > 40 ? '☀️ 32°C perfeito pra praia!' : '🌊 24°C brisa fresca tropical!'), cor: '#f97316' }
      : cmd === 'vibesol'
        ? { tit: 'ENERGIA SOLAR VIPERSUN', desc: pct >= 70 ? '☀️ Brilhando mais que o sol do meio-dia!' : '🌅 Energia suave de pôr do sol na praia!', cor: '#facc15' }
        : { tit: 'SCANNER DE BRONZEADO', desc: pct >= 80 ? '🏖️ Marquinha de bronze dourado impecável!' : (pct >= 40 ? '☀️ Pegando uma corzinha bonita!' : '🧴 Passa protetor solar FPS 70 urgente!'), cor: '#fb923c' };
    const card = await gerarCardScannerNeonV33({
      titulo: cfgM.tit, nome: alvoNome, porcentagem: pct, comentario: cfgM.desc, avatarUrl: av, corAcento: cfgM.cor
    }).catch(() => null);
    const cap = decorarNatal(`☀️ ${cfgM.tit}`, `👤 *${alvoNome}* marcou *${pct}%*!\n💬 _${cfgM.desc}_`);
    await sock.sendMessage(from, card ? { image: card, caption: cap, mentions: [alvo] } : { text: cap, mentions: [alvo] }, { quoted: msg });
    return true;
  }

  if (cmd === 'onda' || cmd === 'surfar') {
    const pts = Math.floor(Math.random() * 100) + 1;
    const manobra = pts >= 80
      ? `🏄 *TUBO PERFEITO!* ${nome} pegou uma onda gigante laranja-dourada e fechou com nota *${(pts / 10).toFixed(1)}*!! 🏆`
      : pts >= 45
        ? `🌊 *MANOBRA ESTILOSA!* ${nome} deslizou suave na prancha fazendo charme pra galera na areia (nota *${(pts / 10).toFixed(1)}*)!`
        : `💦 *CAIXOTE NA ONDA!* ${nome} tomou um caldo épico, engoliu água salgada e voltou rindo (nota *${(pts / 10).toFixed(1)}*)!`;
    await sock.sendMessage(from, { text: decorarNatal('🏄 Campeonato de Surfe ViperSun', manobra) }, { quoted: msg });
    return true;
  }

  if (cmd === 'luau' || cmd === 'churrasco') {
    let convidados = [sender];
    if (ehGrupo) {
      try {
        const meta = await sock.groupMetadata(from);
        convidados = (meta?.participants || []).map(p => p.id).sort(() => Math.random() - 0.5).slice(0, 4);
      } catch {}
    }
    const listaM = convidados.map((j, i) => `${['🎸', '🍹', '🌺', '🔥'][i % 4]} @${j.split('@')[0]}`).join('\n');
    const txt = cmd === 'luau'
      ? `🔥 *${nome} acendeu a fogueira do Luau ViperSun na praia!*\n🎵 *Tocando:* Midnight Sun & violão acústico\n\n*Galera confirmada na roda:*\n${listaM}`
      : `🍖 *${nome} ligou a churrasqueira na laje (aprovado pela Manno'li!)*\n🔊 *Caixa de som:* pagode no talo + caipirinha gelada\n\n*Convidados VIP da laje:*\n${listaM}`;
    await sock.sendMessage(from, { text: decorarNatal(cmd === 'luau' ? '🔥 Luau na Praia ViperSun' : '🍖 Churrasco na Laje', txt), mentions: convidados }, { quoted: msg });
    return true;
  }

  if (cmd === 'pordosol') {
    const frases = [
      '🌅 *Céu laranja queimado, mar espelhado em ouro e o som calmo das ondas.* Olha que solzinho Tumblr pra respirar fundo e agradecer o dia!',
      '🌇 *Entre o amarelo do sol e o azul da noite, cada pôr do sol lembra que sempre dá pra recomeçar lindo amanhã.* ✨🌴',
      '🏖️ *Brisa quente no rosto, fone no ouvido tocando Midnight Sun e nenhuma preocupação no mundo.* ☀️💛'
    ];
    await sock.sendMessage(from, { text: decorarNatal('🌅 Pôr do Sol · Estética ViperSun', escolher(frases)) }, { quoted: msg });
    return true;
  }

  if (cmd === 'volei') {
    const oponente = mentioned ? alvoNome : 'a dupla adversária';
    const p1 = Math.floor(Math.random() * 8) + 14;
    const p2 = Math.floor(Math.random() * 8) + 14;
    const venc = p1 >= p2 ? `*${nome}* venceu com uma cortada lendária na areia!` : `*${oponente}* levou o set no bloqueio!`;
    await sock.sendMessage(from, {
      text: decorarNatal('🏐 Vôlei de Praia ViperSun', `🔥 *Placar:* ${nome} *${p1} × ${p2}* ${oponente}\n🏆 ${venc}`),
      mentions: mentioned ? [sender, mentioned] : [sender]
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'picole') {
    const sabor = escolher(['Manga com Maracujá 🥭', 'Tangerina Gelada 🍊', 'Coco Cremoso 🥥', 'Abacaxi com Hortelã 🍍', 'Morango Tropical 🍓']);
    await sock.sendMessage(from, {
      text: decorarNatal('🍦 Carrinho de Picolé na Praia!', `☀️ *${nome}* pagou um picolé de *${sabor}* para *${alvoNome}*!`),
      mentions: mentioned ? [sender, mentioned] : [sender]
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'veraoenquete' || cmd === 'quemsol') {
    if (cmd === 'quemsol') {
      await sock.sendMessage(from, {
        poll: {
          name: '☀️ QUEM É O MAIOR SOLZINHO TUMBLR DA HOUSE?',
          values: ['🌺 O mais animado do chat', '🕶️ O dono dos fechos Floptok', '🏖️ O que já tá no modo praia', '👑 Eu mesmo(a), querendo ou não!'],
          selectableCount: 1
        }
      }, { quoted: msg });
      return true;
    }
    const enqs = [
      { n: '🌴 NEW ERA VIPERSUN · Qual rolê de verão ganha?', v: ['🏖️ Praia + Água de Coco', '🍖 Churrasco na Laje + Pagode', '🏊 Piscina + Sorvete', '❄️ Ficar no Ar-Condicionado'] },
      { n: '🎵 HINO OFICIAL DA NEW ERA VIPERSUN?', v: ['🔥 Housewife — Tate McRae', '☀️ Midnight Sun — Zara Larsson', '🎸 Pagode na Caixa de Som', '🌊 Lana Del Rey no Pôr do Sol'] }
    ];
    const e = escolher(enqs);
    await sock.sendMessage(from, { poll: { name: e.n, values: e.v, selectableCount: 1 } }, { quoted: msg });
    return true;
  }

  if (cmd === 'horoscopoverao') {
    const signo = textoArg || 'seu signo';
    const prev = escolher([
      '☀️ *Energia Solar Máxima:* sua semana na New Era vai render risadas, mensagens inesperadas e muito brilho pessoal!',
      '🌊 *Maré de Sorte:* uma ideia criativa sua vai fazer sucesso no grupo — confia no seu instinto!',
      '🌺 *Clima Tropical:* momento perfeito pra deixar estresse pra trás, curtir música boa e dar close sem medo!'
    ]);
    await sock.sendMessage(from, { text: decorarNatal(`🔮 Horóscopo de Verão · ${signo}`, prev) }, { quoted: msg });
    return true;
  }

  if (cmd === 'lookverao') {
    const look = escolher([
      '🕶️ Óculos retrô laranja + camisa aberta estampada de palmeiras + colar de conchinhas + chinelo branco impecável!',
      '🌺 Regata amarelo-manteiga aesthetic + shorts jeans claro + fone no pescoço + presilha de flor de hibisco!',
      '🏖️ Conjunto linho bege praiano + pulseira turquesa Viperion + brilho solar Tumblr!'
    ]);
    await sock.sendMessage(from, { text: decorarNatal('👗 Look do Dia · ViperSun', look) }, { quoted: msg });
    return true;
  }

  if (cmd === 'playlistverao') {
    const tracks = [
      'Tate McRae Housewife',
      'Zara Larsson Midnight Sun',
      'Lana Del Rey Summertime Sadness',
      'Sabrina Carpenter Espresso',
      'Dua Lipa Levitating'
    ];
    const faixa = escolher(tracks);
    await sock.sendMessage(from, {
      text: decorarNatal('🎵 Playlist Oficial ViperSun', `☀️ *Hits da New Era Tropical:*\n1. *Housewife* — Tate McRae\n2. *Midnight Sun* — Zara Larsson\n3. *Summertime Sadness* — Lana Del Rey\n4. *Espresso* — Sabrina Carpenter\n\n🔊 Soltando agora: *${faixa}*...`)
    }, { quoted: msg });
    try {
      const dl = await baixarMidiaRapido(faixa, 'mp3');
      if (dl?.buffer && dl.buffer.length > 4000) {
        await sock.sendMessage(from, { audio: dl.buffer, mimetype: 'audio/mpeg', ptt: false }, { quoted: msg });
      }
    } catch {}
    return true;
  }

  if (cmd === 'duplapraia') {
    let p1 = sender, p2 = mentioned || sender;
    if (ehGrupo && !mentioned) {
      try {
        const meta = await sock.groupMetadata(from);
        const ids = (meta?.participants || []).map(p => p.id).sort(() => Math.random() - 0.5);
        if (ids.length >= 2) { p1 = ids[0]; p2 = ids[1]; }
      } catch {}
    }
    const n1 = resolverNomeLimpo(p1, 'Membro 1');
    const n2 = resolverNomeLimpo(p2, 'Membro 2');
    const [av1, av2] = await Promise.all([pegarAv(sock, p1), pegarAv(sock, p2)]);
    const pct = Math.floor(Math.random() * 35) + 65;
    const desc = `${n1} e ${n2} formam a dupla perfeita pra praia, água de coco e pôr do sol!`;
    const card = await gerarCardBrincadeiraV42({
      titulo: 'DUPLA DE PRAIA VIPERSUN', subtitulo: 'NEW ERA · TROPICAL & VERÃO',
      nome1: n1, nome2: n2, resultado: desc, nota: `${pct}%`, av1Url: av1, av2Url: av2, cor1: '#f97316', cor2: '#facc15'
    }).catch(() => null);
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('🏖️ Dupla de Praia!', desc), mentions: [p1, p2] } : { text: decorarNatal('🏖️ Dupla de Praia!', desc), mentions: [p1, p2] }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = {
  ALL_VERAO_DETECTOR_V60_COMMANDS,
  handleVeraoDetectorV60
};
