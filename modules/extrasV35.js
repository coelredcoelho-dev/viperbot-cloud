const axios = require('axios');
const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');
const { resolverJidUnificado, resolverNomeLimpo } = require('../utils/jidResolver');
const { svgToPng, escRich } = require('../utils/graphics');
const { FONT_CLEAN } = require('../utils/emojiEngine');
const { handleStatusGrupo } = require('./statusGrupo');

const ALL_EXTRAS_V35_COMMANDS = [
  'roletapremiada', 'boss', 'batalhachefe',
  'sorteio', 'participar', 'sortear',
  'enquete', 'lembrete', 'qr', 'moeda', 'fuso', 'paletacor', 'gpstts'
];

const sorteiosAtivos = new Map(); // from -> { premio, criador, participantes: Map<unif, nome>, ts }
const bossesAtivos = new Map();   // from -> { nome, hp, hpMax, danoPorUser: Map<unif, {nome, dano}>, premio }

const CHEFES_BOSS = [
  { nome: 'Dragão de Obsidiana', hp: 600, premio: 1200 },
  { nome: 'Titã Cibernético Ômega', hp: 750, premio: 1500 },
  { nome: 'Kraken das Profundezas', hp: 650, premio: 1300 },
  { nome: 'Colosso das Estrelas', hp: 800, premio: 1600 }
];

const FUSOS_MUNDO = {
  brasil: ['Brasília / Rio / SP', 'America/Sao_Paulo'],
  rio: ['Rio de Janeiro', 'America/Sao_Paulo'],
  sp: ['São Paulo', 'America/Sao_Paulo'],
  paris: ['Paris (França)', 'Europe/Paris'],
  londres: ['Londres (Reino Unido)', 'Europe/London'],
  toquio: ['Tóquio (Japão)', 'Asia/Tokyo'],
  tokio: ['Tóquio (Japão)', 'Asia/Tokyo'],
  seul: ['Seul (Coreia do Sul)', 'Asia/Seoul'],
  ny: ['Nova York (EUA)', 'America/New_York'],
  novayork: ['Nova York (EUA)', 'America/New_York'],
  lisboa: ['Lisboa (Portugal)', 'Europe/Lisbon'],
  dubai: ['Dubai (EAU)', 'Asia/Dubai']
};

function darGoldsV35(unif, nome, valor) {
  const gdb = loadDB('golds_vida', {});
  if (!gdb[unif]) gdb[unif] = { id: unif, nome, carteira: 500, banco: 250 };
  gdb[unif].carteira = (gdb[unif].carteira || 0) + valor;
  saveDB('golds_vida', gdb);
}

async function handleExtrasV35(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_EXTRAS_V35_COMMANDS.includes(cmd)) return false;

  const unif = resolverJidUnificado(sender);
  const nome = resolverNomeLimpo(sender, pushName);
  const textoArg = args.join(' ').trim();

  // 1. !gpstts -> delega direto para !statusgrupo!
  if (cmd === 'gpstts') {
    return await handleStatusGrupo('statusgrupo', ctx);
  }

  // 2. !roletapremiada (Roleta diária com Golds, XP e itens!)
  if (cmd === 'roletapremiada') {
    const dbR = loadDB('roleta_v35', {});
    const hoje = new Date().toISOString().slice(0, 10);
    if (dbR[unif] === hoje) {
      await sock.sendMessage(from, { text: decorarNatal('🎡 Roleta Premiada', '⏳ Você já girou a Roleta Premiada hoje! Volte amanhã para girar de novo!') }, { quoted: msg });
      return true;
    }
    dbR[unif] = hoje;
    saveDB('roleta_v35', dbR);
    const premios = [
      { txt: '🪙 +500 Golds na carteira!', g: 500 },
      { txt: '💰 +1.200 Golds JACKPOT!!', g: 1200 },
      { txt: '💎 +2.500 Golds PRÊMIO LENDÁRIO!!', g: 2500 },
      { txt: '🎁 +750 Golds + Sorte dobrada!', g: 750 },
      { txt: '⭐ +350 Golds de bônus!', g: 350 }
    ];
    const p = escolher(premios);
    darGoldsV35(unif, nome, p.g);
    await sock.sendMessage(from, { text: decorarNatal('🎡 Roleta Premiada Girada!', `🎉 *${nome}* girou a roleta e ganhou:\n▸ *${p.txt}*`) }, { quoted: msg });
    return true;
  }

  // 3. !boss / !batalhachefe (Boss Cooperativo do Grupo!)
  if (cmd === 'boss' || cmd === 'batalhachefe') {
    let b = bossesAtivos.get(from);
    if (!b) {
      const modelo = escolher(CHEFES_BOSS);
      b = { nome: modelo.nome, hp: modelo.hp, hpMax: modelo.hp, premio: modelo.premio, danoPorUser: new Map() };
      bossesAtivos.set(from, b);
      await sock.sendMessage(from, {
        text: decorarNatal(`🐉 CHEFE APARECEU: ${b.nome}`, `❤️ *HP do Chefe:* ${b.hp} / ${b.hpMax}\n🪙 *Recompensa:* ${b.premio} Golds divididos aos atacantes!\n\n› Todos no grupo podem atacar agora com *!boss* ou *!batalhachefe*!`)
      }, { quoted: msg });
      return true;
    }
    const dano = Math.floor(Math.random() * 145) + 65;
    const crit = dano >= 180;
    b.hp = Math.max(0, b.hp - dano);
    const prev = b.danoPorUser.get(unif) || { nome, dano: 0 };
    prev.dano += dano;
    b.danoPorUser.set(unif, prev);

    if (b.hp <= 0) {
      bossesAtivos.delete(from);
      const atacantes = [...b.danoPorUser.entries()].sort((a, c) => c[1].dano - a[1].dano);
      const fatia = Math.max(250, Math.round(b.premio / Math.max(1, atacantes.length)));
      for (const [uid, info] of atacantes) darGoldsV35(uid, info.nome, fatia);
      const topTxt = atacantes.slice(0, 5).map(([, info], i) => `${i + 1}. *${info.nome}* (${info.dano} dano)`).join('\n');
      await sock.sendMessage(from, {
        text: decorarNatal(`🏆 ${b.nome} DERROTADO!!`, `💥 Golpe final de *${nome}* (*-${dano} HP*)!\n🪙 Cada participante ganhou *+${fatia} Golds*!\n\n⚔️ *Ranking de Dano:*\n${topTxt}`)
      }, { quoted: msg });
    } else {
      await sock.sendMessage(from, {
        text: decorarNatal(`⚔️ Ataque ao Chefe · ${b.nome}`, `${crit ? '🌟 *GOLPE CRÍTICO!* ' : ''}*${nome}* causou *-${dano} HP*!\n❤️ *HP Restante:* ${b.hp}/${b.hpMax} (${Math.round((b.hp / b.hpMax) * 100)}%)\n› Continue atacando com *!boss*!`)
      }, { quoted: msg });
    }
    return true;
  }

  // 4. !sorteio / !participar / !sortear
  if (cmd === 'sorteio') {
    if (!textoArg) { await sock.sendMessage(from, { text: decorarNatal('🎉 Criar Sorteio', 'Informe o prêmio!\n› Ex: *!sorteio 5.000 Golds VIP*') }, { quoted: msg }); return true; }
    sorteiosAtivos.set(from, { premio: textoArg.slice(0, 80), criador: nome, participantes: new Map([[unif, nome]]), ts: Date.now() });
    await sock.sendMessage(from, {
      text: decorarNatal('🎉 SORTEIO ABERTO NO GRUPO!', `🎁 *Prêmio:* *${textoArg.slice(0, 80)}*\n👤 *Organizador:* ${nome}\n\n▸ Entre no sorteio digitando *!participar*\n▸ Quando quiser sortear: *!sortear*`)
    }, { quoted: msg });
    return true;
  }
  if (cmd === 'participar') {
    const s = sorteiosAtivos.get(from);
    if (!s) { await sock.sendMessage(from, { text: decorarNatal('Sorteio', '◈ Nenhum sorteio ativo! Crie um com *!sorteio Prêmio*.') }, { quoted: msg }); return true; }
    s.participantes.set(unif, nome);
    await sock.sendMessage(from, { text: decorarNatal('🎟️ Participação Confirmada!', `✦ *${nome}* entrou no sorteio de *${s.premio}*!\n👥 Total de participantes: *${s.participantes.size}*`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'sortear') {
    const s = sorteiosAtivos.get(from);
    if (!s || !s.participantes.size) { await sock.sendMessage(from, { text: decorarNatal('Sorteio', '◈ Nenhum sorteio ativo para sortear!') }, { quoted: msg }); return true; }
    const lista = [...s.participantes.values()];
    const ganhador = escolher(lista);
    sorteiosAtivos.delete(from);
    await sock.sendMessage(from, { text: decorarNatal('🏆 RESULTADO DO SORTEIO!!', `🎁 *Prêmio:* *${s.premio}*\n🎉 *GRANDE VENCEDOR(A):* *${ganhador}*!\n👥 Total de participantes: *${lista.length}*`) }, { quoted: msg });
    return true;
  }

  // 5. !enquete (Enquete REAL clicável do WhatsApp!)
  if (cmd === 'enquete') {
    const partes = textoArg.split('|').map(x => x.trim()).filter(Boolean);
    if (partes.length < 3) {
      await sock.sendMessage(from, { text: decorarNatal('📊 Criar Enquete Real', 'Separe pergunta e opções com `|`:\n› *!enquete Qual jogo hoje? | Minecraft | Roblox | Quiz*') }, { quoted: msg });
      return true;
    }
    const [pergunta, ...opcoes] = partes;
    try {
      await sock.sendMessage(from, { poll: { name: pergunta.slice(0, 120), values: opcoes.slice(0, 10), selectableCount: 1 } }, { quoted: msg });
    } catch {
      await sock.sendMessage(from, { text: decorarNatal(`📊 ${pergunta}`, opcoes.map((o, i) => `${i + 1}. ${o}`).join('\n')) }, { quoted: msg });
    }
    return true;
  }

  // 6. !lembrete <min> <texto>
  if (cmd === 'lembrete') {
    const mins = parseInt(args[0], 10);
    const rec = args.slice(1).join(' ').trim();
    if (isNaN(mins) || mins < 1 || mins > 180 || !rec) {
      await sock.sendMessage(from, { text: decorarNatal('⏰ Agendar Lembrete', 'Informe os minutos (1 a 180) e o recado!\n› Ex: *!lembrete 10 beber água*') }, { quoted: msg });
      return true;
    }
    await sock.sendMessage(from, { text: decorarNatal('⏰ Lembrete Agendado!', `✦ Vou te lembrar em *${mins} minuto(s)*:\n▸ _"${rec}"_`) }, { quoted: msg });
    setTimeout(() => {
      sock.sendMessage(from, {
        text: decorarNatal('⏰ HORA DO LEMBRETE!', `🔔 *${nome}*, seu lembrete disparou:\n▸ *${rec}*`),
        mentions: [sender]
      }).catch(() => {});
    }, mins * 60 * 1000);
    return true;
  }

  // 7. !qr <texto/link> (Gera QR Code PNG real!)
  if (cmd === 'qr') {
    if (!textoArg) { await sock.sendMessage(from, { text: decorarNatal('📱 Gerador de QR Code', 'Digite o texto ou link!\n› Ex: *!qr https://github.com*') }, { quoted: msg }); return true; }
    try {
      const r = await axios.get(`https://api.qrserver.com/v1/create-qr-code/?size=520x520&margin=24&data=${encodeURIComponent(textoArg)}`, { responseType: 'arraybuffer', timeout: 10000 });
      await sock.sendMessage(from, { image: Buffer.from(r.data), caption: decorarNatal('📱 QR Code Pronto!', `✦ Conteúdo: \`${textoArg.slice(0, 90)}\``) }, { quoted: msg });
    } catch {
      await sock.sendMessage(from, { text: decorarNatal('QR Code', '✕ Não consegui gerar o QR Code agora, tente em instantes!') }, { quoted: msg });
    }
    return true;
  }

  // 8. !moeda <valor> <USD/EUR/GBP/BTC>
  if (cmd === 'moeda') {
    const val = parseFloat(args[0]) || 1;
    const cod = (args[1] || 'USD').toUpperCase().replace(/[^A-Z]/g, '');
    try {
      const { data } = await axios.get(`https://economia.awesomeapi.com.br/json/last/${cod}-BRL`, { timeout: 8000 });
      const info = data?.[`${cod}BRL`];
      if (!info) throw new Error('Moeda não suportada (tente USD, EUR, GBP, ARS ou BTC).');
      const cot = parseFloat(info.bid);
      const conv = (val * cot).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      await sock.sendMessage(from, {
        text: decorarNatal(`💱 Conversor · ${cod} ➔ BRL`, `💵 *${val} ${cod}* = *R$ ${conv}*\n📈 *Cotação atual:* R$ ${cot.toFixed(2)}  │  *Variação:* ${info.pctChange}%`)
      }, { quoted: msg });
    } catch (e) {
      await sock.sendMessage(from, { text: decorarNatal('💱 Conversor de Moedas', `Use: *!moeda 10 USD* (aceita USD, EUR, GBP, ARS, BTC)\n✕ ${e.message}`) }, { quoted: msg });
    }
    return true;
  }

  // 9. !fuso <cidade>
  if (cmd === 'fuso') {
    const k = (args[0] || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const alvo = FUSOS_MUNDO[k];
    if (alvo) {
      const hora = new Date().toLocaleString('pt-BR', { timeZone: alvo[1], hour: '2-digit', minute: '2-digit', second: '2-digit', day: '2-digit', month: '2-digit' });
      await sock.sendMessage(from, { text: decorarNatal(`🌍 Horário · ${alvo[0]}`, `🕒 *Agora:* *${hora}*`) }, { quoted: msg });
    } else {
      const todos = ['brasil', 'paris', 'londres', 'toquio', 'seul', 'ny', 'lisboa'].map(c => {
        const [nm, tz] = FUSOS_MUNDO[c];
        const h = new Date().toLocaleTimeString('pt-BR', { timeZone: tz, hour: '2-digit', minute: '2-digit' });
        return `▸ *${nm}:* *${h}*`;
      }).join('\n');
      await sock.sendMessage(from, { text: decorarNatal('🌍 Relógio Mundial', `${todos}\n\n› Consulte uma cidade: *!fuso toquio*`) }, { quoted: msg });
    }
    return true;
  }

  // 10. !paletacor <tema> (Gera card gráfico real com 5 cores em HEX!)
  if (cmd === 'paletacor') {
    const paletas = [
      { nome: 'Cyberpunk Neon', cores: ['#090418', '#ff1e8e', '#a855f7', '#22d3ee', '#facc15'] },
      { nome: 'Coquette Pastel', cores: ['#fff1f2', '#fbcfe8', '#f472b6', '#c084fc', '#4c1d95'] },
      { nome: 'Intergalactic Night', cores: ['#050816', '#1e1b4b', '#6366f1', '#38bdf8', '#fde047'] },
      { nome: 'Viperion Esmeralda', cores: ['#04151c', '#0f4c5c', '#14b8a6', '#48f5c7', '#e2e8f0'] },
      { nome: 'Pôr do Sol Retrô', cores: ['#1f0714', '#9d174d', '#f43f5e', '#fb923c', '#fde047'] }
    ];
    const q = textoArg.toLowerCase();
    const esc = paletas.find(p => p.nome.toLowerCase().includes(q)) || escolher(paletas);
    const swatches = esc.cores.map((hex, i) => `
      <rect x="${44 + i * 176}" y="110" width="160" height="210" rx="18" fill="${hex}" stroke="#ffffff" stroke-opacity="0.25" stroke-width="2" />
      <rect x="${44 + i * 176}" y="334" width="160" height="40" rx="12" fill="#111827" />
      <text x="${124 + i * 176}" y="360" text-anchor="middle" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="18" font-weight="bold">${hex.toUpperCase()}</text>`).join('');
    const svg = `<?xml version="1.0" encoding="UTF-8"?><svg xmlns="http://www.w3.org/2000/svg" width="960" height="410" viewBox="0 0 960 410"><rect width="960" height="410" fill="#090d16" /><text x="44" y="66" fill="#ffffff" font-family="${FONT_CLEAN}" font-size="32" font-weight="bold">🎨 PALETA: ${escRich(esc.nome.toUpperCase())}</text>${swatches}</svg>`;
    const png = svgToPng(svg);
    if (png) await sock.sendMessage(from, { image: png, caption: decorarNatal(`🎨 Paleta · ${esc.nome}`, `✦ Códigos HEX: \`${esc.cores.join(' · ')}\``) }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = { handleExtrasV35, ALL_EXTRAS_V35_COMMANDS };
