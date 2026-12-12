const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { decorarNatal } = require('../utils/natal');
const { resolverNomeLimpo } = require('../utils/jidResolver');
const { gerarCardNaoDeNemAgua, gerarCardMemeFotoV26, gerarCardCasalPerfeito } = require('../utils/cardsV23');
const { svgToPng, bufferToDataUri, urlToDataUri, escRich, fontSizeRichAuto } = require('../utils/graphics');
const { prepararEmojisTexto, renderLinhaColoridaSvg, FONT_CLEAN } = require('../utils/emojiEngine');

// +22 NOVAS PLACAS DE AVISO COM FOTO NO ESTILO EXATO DO !NAODENEMAGUA!
const PLACAS_V30 = {
  naoalimente:    { topo: 'ATENÇÃO!!!!',    sub: 'PERIGO DE ZUEIRA',       rodape1: 'NÃO ALIMENTE',             rodape2: 'MANTENHA DISTÂNCIA SEGURA',    corTopo: '#dc2626', corBg: '#ffffff', corTxt: '#111111', corBorda: '#dc2626', tipo: 'proibido' },
  perigoso:       { topo: 'PERIGO!!!!',     sub: 'ALTO RISCO NO CHAT',     rodape1: 'PESSOA PERIGOSA',          rodape2: 'NÃO DEIXE SEM SUPERVISÃO',     corTopo: '#ea580c', corBg: '#fffbeb', corTxt: '#431407', corBorda: '#ea580c', tipo: 'alerta' },
  atencaodrama:   { topo: 'ALERTA!!!!',     sub: 'NÍVEL NOVELA MEXICANA',  rodape1: 'DRAMA DETECTADO',          rodape2: 'PREPARE OS LENÇOS E A PIPOCA', corTopo: '#db2777', corBg: '#fdf2f8', corTxt: '#831843', corBorda: '#db2777', tipo: 'alerta' },
  proibidosumir:  { topo: 'PROIBIDO!!!!',   sub: 'ORDEM DO GRUPO',         rodape1: 'PROIBIDO SUMIR',           rodape2: 'MULTA: 500 GOLDS POR SUMIÇO',  corTopo: '#b91c1c', corBg: '#ffffff', corTxt: '#111111', corBorda: '#b91c1c', tipo: 'proibido' },
  cuidadofofoca:  { topo: 'CUIDADO!!!!',    sub: 'RADAR DE FOFOCA 24H',    rodape1: 'NÃO CONTE SEGREDO',        rodape2: 'VAZA EM 0.3 SEGUNDOS',         corTopo: '#9333ea', corBg: '#faf5ff', corTxt: '#3b0764', corBorda: '#9333ea', tipo: 'proibido' },
  viciadocelular: { topo: 'ATENÇÃO!!!!',    sub: 'BATERIA EM 3%',          rodape1: 'VICIADO NO ZAPP',          rodape2: 'NÃO LARGA O CELULAR NEM PRA COMER', corTopo: '#0284c7', corBg: '#f0f9ff', corTxt: '#0c4a6e', corBorda: '#0284c7', tipo: 'alerta' },
  dorminhoco:     { topo: 'SILÊNCIO!!!!',   sub: 'SONECA PROFISSIONAL',    rodape1: 'DORMINHOCO OFICIAL',       rodape2: 'NÃO ACORDE SEM CAFÉ',          corTopo: '#1e3a8a', corBg: '#eef2ff', corTxt: '#1e1b4b', corBorda: '#312e81', tipo: 'vip' },
  gastador:       { topo: 'PERIGO!!!!',     sub: 'CARTEIRA ZERADA',        rodape1: 'GASTADOR COMPULSIVO',      rodape2: 'NÃO EMPRESTE GOLDS!',          corTopo: '#b45309', corBg: '#fffbeb', corTxt: '#451a03', corBorda: '#d97706', tipo: 'proibido' },
  dramatico:      { topo: 'OSCAR!!!!',      sub: 'MELHOR ATUAÇÃO DO ANO',  rodape1: '100% DRAMÁTICO(A)',        rodape2: 'FAZ TEMPESTADE EM COPO D’ÁGUA',corTopo: '#be123c', corBg: '#fff1f2', corTxt: '#4c0519', corBorda: '#e11d48', tipo: 'vip' },
  ciumento:       { topo: 'CUIDADO!!!!',    sub: 'SENSOR DE CIÚMES 100%',  rodape1: 'CIUMENTO(A) NÍVEL MAX',    rodape2: 'NÃO OLHE PRO LADO!',           corTopo: '#dc2626', corBg: '#fef2f2', corTxt: '#7f1d1d', corBorda: '#ef4444', tipo: 'alerta' },
  desaparecido:   { topo: 'PROCURA-SE',     sub: 'SUMIU DO CHAT',          rodape1: 'DESAPARECIDO(A)',          rodape2: 'QUEM ACHAR GANHA 1.000 GOLDS', corTopo: '#7c2d12', corBg: '#fef3c7', corTxt: '#451a03', corBorda: '#92400e', tipo: 'poster' },
  famoso:         { topo: 'CELEBRIDADE',    sub: 'TAPETE VERMELHO',        rodape1: 'FAMOSO(A) DO GRUPO',       rodape2: 'PEÇA AUTÓGRAFO ANTES QUE SUMA',corTopo: '#ca8a04', corBg: '#090d16', corTxt: '#fef08a', corBorda: '#facc15', tipo: 'vip' },
  milionario:     { topo: 'MAGNATA VIP',    sub: 'BANCO LOTADO DE GOLDS',  rodape1: 'MILIONÁRIO(A)',            rodape2: 'PAGA O LANCHE DA GALERA!',     corTopo: '#047857', corBg: '#ecfdf5', corTxt: '#064e3b', corBorda: '#10b981', tipo: 'vip' },
  caloteiro:      { topo: 'ATENÇÃO!!!!',    sub: 'DEVENDO NA PRAÇA',       rodape1: 'CALOTEIRO OFICIAL',        rodape2: 'NÃO FAÇA PIX SEM GARANTIA!',   corTopo: '#991b1b', corBg: '#ffffff', corTxt: '#111111', corBorda: '#dc2626', tipo: 'proibido' },
  reidazueira:    { topo: 'COROA REAL',     sub: 'ZUEIRA SEM LIMITES',     rodape1: 'REI/RAINHA DA ZUEIRA',     rodape2: 'NÃO PERDE UMA PIADA!',         corTopo: '#7c3aed', corBg: '#0f172a', corTxt: '#f8fafc', corBorda: '#a855f7', tipo: 'vip' },
  rainhadodrama:  { topo: 'PALCO LIVRE',    sub: 'TEATRO 24 HORAS',        rodape1: 'RAINHA DO DRAMA',          rodape2: 'MERECE 5 ESTATUETAS!',         corTopo: '#db2777', corBg: '#1f0716', corTxt: '#fbcfe8', corBorda: '#f472b6', tipo: 'vip' },
  iludido:        { topo: 'ATENÇÃO!!!!',    sub: 'ACREDITOU DE NOVO',      rodape1: 'ILUDIDO(A) PROFISSIONAL',  rodape2: 'CAIU NO PAPO PELA 9ª VEZ!',    corTopo: '#6d28d9', corBg: '#f5f3ff', corTxt: '#2e1065', corBorda: '#7c3aed', tipo: 'alerta' },
  namorandonet:   { topo: 'WEB NAMORO',     sub: 'AMOR VIA WI-FI',         rodape1: 'CORAÇÃO ONLINE',           rodape2: 'SE CAIR A NET ACABA O AMOR!',  corTopo: '#e11d48', corBg: '#fff1f2', corTxt: '#881337', corBorda: '#f43f5e', tipo: 'vip' },
  atrasado:       { topo: 'RELÓGIO!!!!',    sub: 'CHEGOU 2H DEPOIS',       rodape1: 'SEMPRE ATRASADO(A)',       rodape2: '"TÔ SAINDO DE CASA" (NO BANHO)',corTopo: '#d97706', corBg: '#fffbeb', corTxt: '#78350f', corBorda: '#f59e0b', tipo: 'alerta' },
  proibidojogar:  { topo: 'PROIBIDO!!!!',   sub: 'VÍCIO DETECTADO',        rodape1: 'PROIBIDO JOGAR',           rodape2: 'VAI ESTUDAR E TOMAR ÁGUA!',    corTopo: '#dc2626', corBg: '#ffffff', corTxt: '#111111', corBorda: '#dc2626', tipo: 'proibido' },
  sempaciencia:   { topo: 'CUIDADO!!!!',    sub: 'BATERIA SOCIAL 0%',      rodape1: 'SEM PACIÊNCIA HOJE',       rodape2: 'NÃO TESTE A SORTE!',           corTopo: '#334155', corBg: '#09090b', corTxt: '#f8fafc', corBorda: '#ef4444', tipo: 'alerta' },
  membroouro:     { topo: 'VIP OURO ★',     sub: 'PATRIMÔNIO DO CHAT',     rodape1: 'MEMBRO DE OURO',           rodape2: 'RESPEITO MÁXIMO GARANTIDO',    corTopo: '#a16207', corBg: '#090d16', corTxt: '#fde047', corBorda: '#facc15', tipo: 'vip' }
};

const ALL_PLAQUINHAS_V30_COMMANDS = [
  'placacustom', 'criarplaca',
  ...Object.keys(PLACAS_V30)
];

// Lista completa exibida na categoria !menuplaquinhas (incluindo !naodenemagua + todas as placas de redesSociaisV23!)
const LISTA_MENU_PLAQUINHAS = [
  'naodenemagua', 'placacustom', 'procuradovivo', 'presopolicial', 'cadeia',
  'passaportevip', 'carteirinha', 'trouxacertificado', 'cancelado', 'lenda',
  'fofoqueiro', 'sumido', 'casalperfeito',
  ...Object.keys(PLACAS_V30)
];

function desembrulhar(raw) {
  let m = raw;
  if (!m) return null;
  if (m.ephemeralMessage?.message) m = m.ephemeralMessage.message;
  if (m.viewOnceMessage?.message) m = m.viewOnceMessage.message;
  if (m.viewOnceMessageV2?.message) m = m.viewOnceMessageV2.message;
  return m;
}

async function baixarFotoPlaca(msg) {
  const m = desembrulhar(msg.message);
  const q = desembrulhar(m?.extendedTextMessage?.contextInfo?.quotedMessage);
  for (const f of [m, q].filter(Boolean)) {
    if (f.imageMessage) {
      const stream = await downloadContentFromMessage(f.imageMessage, 'image');
      let b = Buffer.from([]);
      for await (const c of stream) b = Buffer.concat([b, c]);
      return b;
    }
  }
  return null;
}

async function renderizarPlacaV30({ tpl, nomeAlvo, motivoExtra = '', avatarBuf = null, avatarUrl = null }) {
  await prepararEmojisTexto(tpl.topo, tpl.sub, nomeAlvo, motivoExtra, tpl.rodape1, tpl.rodape2);
  const w = 740, h = 1020;
  const avUri = avatarBuf ? bufferToDataUri(avatarBuf) : await urlToDataUri(avatarUrl);
  const cx = 370, cy = 505, r = 200;

  const avPart = avUri
    ? `<image href="${avUri}" x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" preserveAspectRatio="xMidYMid slice" clip-path="url(#p30Clip)" />`
    : `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#334155" /><text x="${cx}" y="${cy + 34}" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="92" font-weight="bold">${escRich((nomeAlvo[0] || '?').toUpperCase())}</text>`;

  let overlaySvg = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${tpl.corBorda}" stroke-width="14" />`;
  if (tpl.tipo === 'proibido') {
    overlaySvg = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#ef0808" stroke-width="22" /><line x1="${cx - 140}" y1="${cy - 140}" x2="${cx + 140}" y2="${cy + 140}" stroke="#ef0808" stroke-width="22" stroke-linecap="round" />`;
  } else if (tpl.tipo === 'alerta') {
    overlaySvg = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${tpl.corBorda}" stroke-width="16" stroke-dasharray="22 10" />`;
  }

  const r1 = motivoExtra ? motivoExtra.slice(0, 32).toUpperCase() : tpl.rodape1;
  const nomeRen = renderLinhaColoridaSvg({ texto: nomeAlvo.slice(0, 26), x: w / 2, y: 786, fontSize: fontSizeRichAuto(nomeAlvo, 40, 18, 24), fill: tpl.corTxt, fontWeight: 'bold', anchor: 'middle' });
  const r1Ren = renderLinhaColoridaSvg({ texto: r1, x: w / 2, y: 862, fontSize: fontSizeRichAuto(r1, 34, 24, 22), fill: tpl.corTopo, fontWeight: 'bold', anchor: 'middle' });
  const r2Ren = renderLinhaColoridaSvg({ texto: tpl.rodape2.slice(0, 38), x: w / 2, y: 922, fontSize: 23, fill: tpl.corTxt, fontWeight: 'bold', anchor: 'middle' });

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs><clipPath id="p30Clip"><circle cx="${cx}" cy="${cy}" r="${r}" /></clipPath></defs>
  <rect width="${w}" height="${h}" fill="${tpl.corBg}" />
  <rect x="24" y="24" width="${w - 48}" height="${h - 48}" rx="34" fill="${tpl.corBg}" stroke="${tpl.corBorda}" stroke-width="10" />
  <path d="M 29 58 Q 29 29 58 29 L ${w - 58} 29 Q ${w - 29} 29 ${w - 29} 58 L ${w - 29} 240 L 29 240 Z" fill="${tpl.corTopo}" />
  <text x="${w / 2}" y="132" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="${fontSizeRichAuto(tpl.topo, 68, 12, 42)}" font-weight="bold">${escRich(tpl.topo)}</text>
  <text x="${w / 2}" y="206" text-anchor="middle" fill="#fde047" font-family="${FONT_CLEAN}" font-size="32" font-weight="bold">${escRich(tpl.sub.slice(0, 26))}</text>

  ${avPart}
  ${overlaySvg}

  ${nomeRen.svg}
  ${r1Ren.svg}
  ${r2Ren.svg}
</svg>`;
  return svgToPng(svg);
}

async function handlePlaquinhasV30(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_PLAQUINHAS_V30_COMMANDS.includes(cmd)) return false;

  const m = desembrulhar(msg.message);
  const qInfo = m?.extendedTextMessage?.contextInfo;
  const mentioned = qInfo?.mentionedJid?.[0] || qInfo?.participant || null;
  const alvoJid = mentioned || sender;
  const textoArgRaw = args.join(' ').trim();
  const alvoNome = resolverNomeLimpo(alvoJid, alvoJid === sender ? pushName : 'Membro');

  const fotoAnex = await baixarFotoPlaca(msg);
  let avUrl = null;
  if (!fotoAnex) {
    try { avUrl = await sock.profilePictureUrl(alvoJid, 'image'); } catch {}
  }

  // ==================== PLACA PERSONALIZADA LIVRE (!placacustom TOPO | SUB | RODAPÉ @membro) ====================
  if (cmd === 'placacustom' || cmd === 'criarplaca') {
    const limpo = textoArgRaw.replace(/@\d+/g, '').trim();
    const partes = limpo.split('|').map(x => x.trim()).filter(Boolean);
    if (!partes.length) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          '🪧 Criar Plaquinha Personalizada',
          'Crie sua própria placa estilo *!naodenemagua* com a foto de qualquer pessoa!\n' +
          '› *Formato:* *!placacustom TOPO | Subtítulo | Frase de Baixo @membro*\n' +
          '› *Exemplo:* *!placacustom ATENÇÃO!!!! | ALERTA MÁXIMO | NÃO DÊ CAFÉ PRA ELE @amigo*'
        )
      }, { quoted: msg });
      return true;
    }
    const tpl = {
      topo: (partes[0] || 'ATENÇÃO!!!!').toUpperCase().slice(0, 18),
      sub: (partes[1] || 'AVISO OFICIAL').toUpperCase().slice(0, 26),
      rodape1: (partes[2] || 'CUIDADO NO GRUPO').toUpperCase().slice(0, 30),
      rodape2: (partes[3] || 'PLACA PERSONALIZADA').toUpperCase().slice(0, 36),
      corTopo: '#dc2626', corBg: '#ffffff', corTxt: '#111111', corBorda: '#dc2626', tipo: 'proibido'
    };
    const png = await renderizarPlacaV30({ tpl, nomeAlvo: alvoNome, avatarBuf: fotoAnex, avatarUrl: avUrl });
    if (png) {
      await sock.sendMessage(from, {
        image: png,
        caption: decorarNatal(`🪧 ${tpl.topo}`, `✦ Plaquinha personalizada criada para *${alvoNome}*!`),
        mentions: mentioned ? [mentioned] : undefined
      }, { quoted: msg });
    }
    return true;
  }

  // ==================== 22 NOVAS PLACAS PRONTAS ====================
  const tpl = PLACAS_V30[cmd];
  if (tpl) {
    const motivoArg = textoArgRaw.replace(/@\d+/g, '').trim();
    const png = await renderizarPlacaV30({ tpl, nomeAlvo: alvoNome, motivoExtra: motivoArg, avatarBuf: fotoAnex, avatarUrl: avUrl });
    if (png) {
      await sock.sendMessage(from, {
        image: png,
        caption: decorarNatal(`🪧 ${tpl.topo}`, `✦ Plaquinha *!${cmd}* emitida para *${alvoNome}*!`),
        mentions: mentioned ? [mentioned] : undefined
      }, { quoted: msg });
    }
    return true;
  }

  return false;
}

module.exports = {
  handlePlaquinhasV30,
  ALL_PLAQUINHAS_V30_COMMANDS,
  LISTA_MENU_PLAQUINHAS
};
