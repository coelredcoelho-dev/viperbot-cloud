const { decorarNatal, escolher } = require('../utils/natal');
const { chamarLLMReal } = require('../utils/kwamiAI');
const { gerarCardUniversalAuto } = require('../utils/cardsV23');

const ALL_RPG_IA_V24_COMMANDS = [
  'rpgia', 'iniciarrpgia', 'rpgacao', 'agir', 'rpgstatus', 'rpgparar'
];

const TEMAS_ALEATORIOS_RPG = [
  'Mistério em uma mansão vitoriana durante uma tempestade',
  'Sobrevivência em uma metrópole cyberpunk dominada por IAs rebeldes',
  'Expedição mágica em ilhas flutuantes no céu',
  'Investigação paranormal em um colégio antigo cheio de portais secretos',
  'Viagem espacial em uma nave perdida perto de um buraco negro',
  'Torneio de heróis elementais em uma cidade futurista',
  'Apocalipse zumbi dentro de um shopping gigante à meia-noite',
  'Caça a relíquias perdidas em ruínas submersas'
];

const sessoesRpgIA = new Map(); // from -> { tema, turno, hpGrupo, inventario, historico: [], resumoAtual, ts }

async function narrarTurnoRpgIA(ses, jogador, acaoTexto) {
  const dado = Math.floor(Math.random() * 20) + 1;
  const sys =
    `Você é o Mestre de RPG interativo e criativo em português do Brasil.\n` +
    `TEMA DA AVENTURA: "${ses.tema}".\n` +
    `Turno atual: ${ses.turno} | HP do Grupo: ${ses.hpGrupo}/100 | Inventário: ${ses.inventario.join(', ') || 'Vazio'}.\n` +
    `O jogador "${jogador}" agiu: "${acaoTexto}" (Rolagem D20: ${dado}/20 — ${dado >= 16 ? 'SUCESSO CRÍTICO' : dado >= 9 ? 'SUCESSO' : 'COMPLICAÇÃO/DESAFIO'}).\n` +
    `Narre o que acontece em 2 parágrafos curtos, envolventes e cinematográficos, e termine propondo 3 escolhas rápidas (ou deixe livre para o jogador decidir!).\n` +
    `Retorne APENAS JSON puro:\n` +
    `{"narrativa":"texto da cena","deltaHp":0,"novoItem":"","opcoes":["opção 1","opção 2","opção 3"]}`;

  const raw = await chamarLLMReal(sys, ses.historico.slice(-6), `${jogador}: ${acaoTexto} (d20=${dado})`);
  if (raw) {
    try {
      const m = raw.match(/\{[\s\S]*\}/);
      if (m) {
        const j = JSON.parse(m[0]);
        if (j.narrativa) return { ...j, dado };
      }
    } catch {}
  }

  return {
    dado,
    narrativa: `${jogador} executa "${acaoTexto}" (D20: ${dado}) em meio ao cenário de ${ses.tema}. ${dado >= 10 ? 'A jogada funciona com precisão, revelando uma pista brilhante à frente!' : 'Um imprevisto surge de repente, exigindo raciocínio rápido da equipe!'}`,
    deltaHp: dado < 7 ? -10 : 0,
    novoItem: dado >= 17 ? 'Relíquia Misteriosa' : '',
    opcoes: ['Investigar a pista de perto', 'Preparar defesa e observar', 'Seguir pelo caminho alternativo']
  };
}

async function handleRpgIAV24(cmd, ctx) {
  const { sock, from, msg, pushName, args } = ctx;
  if (!ALL_RPG_IA_V24_COMMANDS.includes(cmd)) return false;

  const textoArg = args.join(' ').trim();

  if (cmd === 'rpgparar') {
    sessoesRpgIA.delete(from);
    await sock.sendMessage(from, { text: decorarNatal('🎲 RPG IA Encerrado', '◈ Aventura encerrada! Comece outra com *!rpgia* (aleatório) ou *!rpgia <seu tema>*!') }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpgstatus') {
    const ses = sessoesRpgIA.get(from);
    if (!ses) {
      await sock.sendMessage(from, { text: decorarNatal('RPG IA', '◈ Nenhuma aventura ativa agora! Inicie com *!rpgia* ou *!rpgia <tema>*.') }, { quoted: msg });
      return true;
    }
    const corpo = `📖 Tema: ${ses.tema}\n🎲 Turno: #${ses.turno} │ ❤️ HP do Grupo: ${ses.hpGrupo}/100\n🎒 Inventário: ${ses.inventario.join(', ') || 'Vazio'}\n› Continue com !rpgacao <sua ação>`;
    const card = gerarCardUniversalAuto({ titulo: 'STATUS DA AVENTURA · RPG IA', corpo, categoria: 'RPG IA DINÂMICO', cor1: '#1e1b4b', cor2: '#0f172a', accent: '#a78bfa' });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('Status RPG IA', corpo) } : { text: decorarNatal('Status RPG IA', corpo) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpgia' || cmd === 'iniciarrpgia') {
    const tema = textoArg || escolher(TEMAS_ALEATORIOS_RPG);
    const ses = {
      tema, turno: 1, hpGrupo: 100, inventario: ['Lanterna', 'Mapa Antigo'],
      historico: [], ts: Date.now()
    };
    const res = await narrarTurnoRpgIA(ses, pushName, `Iniciar a aventura de RPG no tema: ${tema}`);
    ses.historico.push({ role: 'assistant', content: res.narrativa });
    sessoesRpgIA.set(from, ses);

    const opsTxt = (res.opcoes || []).map((o, i) => `${i + 1}. ${o}`).join('\n');
    const corpo = `📖 Tema: ${tema}\n\n${res.narrativa}\n\n🧭 Sugestões:\n${opsTxt}\n\n› Aja agora usando *!rpgacao <o que você faz>* (ou *!agir <ação>*)!`;
    const card = gerarCardUniversalAuto({ titulo: `🎲 RPG IA · ${tema.slice(0, 30)}`, corpo, categoria: 'MESTRE IA · NOVA AVENTURA', cor1: '#140724', cor2: '#0f2942', accent: '#48f5c7' });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('🎲 Nova Aventura RPG IA!', corpo) } : { text: decorarNatal('🎲 Nova Aventura RPG IA!', corpo) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rpgacao' || cmd === 'agir') {
    const ses = sessoesRpgIA.get(from);
    if (!ses) {
      await sock.sendMessage(from, { text: decorarNatal('RPG IA', '◈ Nenhuma aventura iniciada ainda! Comece com *!rpgia* ou *!rpgia <tema>*!') }, { quoted: msg });
      return true;
    }
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal('Ação RPG IA', 'Descreva o que seu personagem faz! Ex: *!rpgacao abro a porta devagar com a lanterna*') }, { quoted: msg });
      return true;
    }
    ses.turno += 1;
    const res = await narrarTurnoRpgIA(ses, pushName, textoArg);
    const dHp = Math.max(-25, Math.min(25, Number(res.deltaHp) || 0));
    ses.hpGrupo = Math.max(0, Math.min(100, ses.hpGrupo + dHp));
    if (res.novoItem && !ses.inventario.includes(res.novoItem)) ses.inventario.push(res.novoItem);
    ses.historico.push({ role: 'user', content: `${pushName}: ${textoArg}` });
    ses.historico.push({ role: 'assistant', content: res.narrativa });
    if (ses.historico.length > 10) ses.historico = ses.historico.slice(-10);

    const opsTxt = (res.opcoes || []).map((o, i) => `${i + 1}. ${o}`).join('\n');
    const corpo =
      `🎲 ${pushName} rolou D20: ${res.dado}/20 │ ❤️ HP: ${ses.hpGrupo}/100${res.novoItem ? ` │ 🎒 +${res.novoItem}` : ''}\n\n` +
      `${res.narrativa}\n\n` +
      (ses.hpGrupo <= 0
        ? '💀 GAME OVER! O grupo caiu nessa missão — inicie uma nova com !rpgia!'
        : `🧭 Caminhos:\n${opsTxt}\n\n› Próxima ação: !rpgacao <sua ação>`);
    if (ses.hpGrupo <= 0) sessoesRpgIA.delete(from);

    const card = gerarCardUniversalAuto({ titulo: `🎲 Turno #${ses.turno} · D20: ${res.dado}`, corpo, categoria: `RPG IA · ${ses.tema.slice(0, 24)}`, cor1: '#0f172a', cor2: '#312e81', accent: '#facc15' });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal(`Turno #${ses.turno} · RPG IA`, corpo) } : { text: decorarNatal('RPG IA', corpo) }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = { handleRpgIAV24, ALL_RPG_IA_V24_COMMANDS };
