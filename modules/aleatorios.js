const dbData = require('../data/aleatorios_db.json');
const { decorarNatal, escolher, barraProgresso } = require('../utils/natal');

const medMap = new Map(dbData.medidores.map(x => [x.cmd, x]));
const sorMap = new Map(dbData.sorteios.map(x => [x.cmd, x]));
const fraMap = new Map(dbData.frases.map(x => [x.cmd, x]));
const zoeMap = new Map(dbData.zoeiras.map(x => [x.cmd, x]));

const ALL_ALEATORIOS_COMMANDS = [
  ...medMap.keys(), ...sorMap.keys(), ...fraMap.keys(), ...zoeMap.keys()
];

const LUGARES = ['Paris Nevado', 'Polo Norte', 'Tóquio', 'Lua', 'Barco Liberty', 'Padaria Dupain-Cheng', 'Ilha Tropical'];

async function handleAleatorios(cmd, ctx) {
  const { sock, from, msg, pushName, args } = ctx;
  if (!ALL_ALEATORIOS_COMMANDS.includes(cmd)) return false;

  const textoArg = args.join(' ').trim();
  const alvo = textoArg || pushName;

  if (medMap.has(cmd)) {
    const m = medMap.get(cmd);
    const pct = Math.floor(Math.random() * 101);
    const frase = pct >= 85 ? '🔥 NÍVEL LENDÁRIO!' : pct >= 55 ? '✨ Muito bom!' : pct >= 25 ? '😊 Equilibrado!' : '❄️ Modo econômico hoje!';
    await sock.sendMessage(from, {
      text: decorarNatal(
        `${m.emoji} ${m.titulo.toUpperCase()}`,
        `👤 *Alvo:* ${alvo}\n📊 ${barraProgresso(pct, 100, 10)}\n💬 ${frase}`
      )
    }, { quoted: msg });
    return true;
  }

  if (sorMap.has(cmd)) {
    const s = sorMap.get(cmd);
    const escolha = escolher(s.opcoes);
    await sock.sendMessage(from, {
      text: decorarNatal(`🎲 ${s.titulo.toUpperCase()}`, `🎄 *${alvo}*, o resultado sorteado foi:\n\n✨ *${escolha}*!`)
    }, { quoted: msg });
    return true;
  }

  if (fraMap.has(cmd)) {
    const f = fraMap.get(cmd);
    if (f.lista[0] === 'RANDOM_MEGA') {
      const nums = new Set();
      while (nums.size < 6) nums.add(Math.floor(Math.random() * 60) + 1);
      const ord = [...nums].sort((a, b) => a - b).map(n => String(n).padStart(2, '0')).join(' - ');
      await sock.sendMessage(from, { text: decorarNatal('🍀 6 NÚMEROS DA SORTE', `🎲 *${ord}*`) }, { quoted: msg });
      return true;
    }
    await sock.sendMessage(from, {
      text: decorarNatal(`✨ ${f.titulo.toUpperCase()}`, escolher(f.lista))
    }, { quoted: msg });
    return true;
  }

  if (zoeMap.has(cmd)) {
    const z = zoeMap.get(cmd);
    let corpo = z.texto;

    if (corpo === 'RANDOM_HEX') {
      const hex = '#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0').toUpperCase();
      corpo = `🎨 Cor sorteada: *${hex}*`;
    } else if (corpo === 'RANDOM_PASS') {
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$%&*';
      let pass = '';
      for (let i = 0; i < 12; i++) pass += chars[Math.floor(Math.random() * chars.length)];
      corpo = `🔐 Senha forte gerada: \`${pass}\``;
    } else if (corpo === 'TO_BINARY') {
      const base = textoArg || pushName;
      corpo = `💻 Binário de *${base}*:\n\`${base.split('').map(c => c.charCodeAt(0).toString(2).padStart(8, '0')).join(' ')}\``;
    } else if (corpo === 'REVERSE_TEXT') {
      const base = textoArg || 'Feliz Natal';
      corpo = `🔄 Invertido: *${base.split('').reverse().join('')}*`;
    } else if (corpo === 'UPPER_TEXT') {
      corpo = `📢 *${(textoArg || 'FELIZ NATAL GALERA!').toUpperCase()}*`;
    } else if (corpo === 'COUNT_TEXT') {
      const base = textoArg || pushName;
      corpo = `🔢 *"${base}"* tem *${base.length}* caracteres e *${base.split(/\s+/).filter(Boolean).length}* palavra(s)!`;
    } else if (corpo === 'CHOOSE_OPT') {
      const opts = textoArg.split(/,| ou /i).map(x => x.trim()).filter(Boolean);
      corpo = opts.length >= 2
        ? `🤔 Entre _${opts.join(', ')}_, eu escolho: *${escolher(opts)}*!`
        : 'Use assim: *!escolher pizza ou hambúrguer*!';
    } else if (corpo === 'RANDOM_CHANCE') {
      const pct = Math.floor(Math.random() * 101);
      corpo = `🎲 A chance de *${textoArg || 'dar tudo certo hoje'}* é de *${pct}%*!`;
    } else if (corpo === 'RANDOM_GRADE') {
      const nota = (Math.random() * 10).toFixed(1);
      corpo = `⭐ Nota para *${textoArg || pushName}*: *${nota} / 10*!`;
    } else {
      corpo = corpo
        .replace(/\{user\}/g, alvo)
        .replace(/\{lugar\}/g, escolher(LUGARES))
        .replace(/\{ano\}/g, String(Math.floor(Math.random() * 150) + 1950));
    }

    await sock.sendMessage(from, { text: decorarNatal(`🎉 ${z.titulo.toUpperCase()}`, corpo) }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = { handleAleatorios, ALL_ALEATORIOS_COMMANDS };
