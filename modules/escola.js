const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');

const QUESTOES = {
  provamat: [
    { p: 'Quanto é 12 × 8 + 4?', r: '100' },
    { p: 'Qual é a raiz quadrada de 144?', r: '12' },
    { p: 'Quanto é 25% de 200?', r: '50' },
    { p: 'Se 3x = 27, qual o valor de x?', r: '9' }
  ],
  provahist: [
    { p: 'Em que ano o Brasil proclamou sua Independência?', r: '1822' },
    { p: 'Qual civilização construiu as pirâmides de Gizé?', r: 'egito' },
    { p: 'Quem pintou a Mona Lisa?', r: 'leonardo da vinci' }
  ],
  provageo: [
    { p: 'Qual é a capital da França?', r: 'paris' },
    { p: 'Qual é o maior oceano da Terra?', r: 'pacifico' },
    { p: 'Em qual continente fica o Japão?', r: 'asia' }
  ],
  provaciencias: [
    { p: 'Qual gás as plantas liberam na fotossíntese?', r: 'oxigenio' },
    { p: 'Qual é o símbolo químico da água?', r: 'h2o' },
    { p: 'Qual planeta é conhecido como Planeta Vermelho?', r: 'marte' }
  ],
  provaport: [
    { p: 'Qual é o plural da palavra "cidadão"?', r: 'cidadaos' },
    { p: 'A palavra "lâmpada" é oxítona, paroxítona ou proparoxítona?', r: 'proparoxitona' },
    { p: 'Qual é o antônimo de "escuro"?', r: 'claro' }
  ],
  provaingles: [
    { p: 'Como se diz "segunda chance" em inglês?', r: 'second chance' },
    { p: 'O que significa "butterfly" em português?', r: 'borboleta' },
    { p: 'Como se escreve "inverno" em inglês?', r: 'winter' }
  ]
};

const FORMULAS = {
  formulatrig: '◈ *Pitágoras:* $a^2 = b^2 + c^2$\n◈ *Seno:* Cateto Oposto / Hipotenusa',
  formulamath: '◈ *Bhaskara:* x = (-b ± √(b² - 4ac)) / 2a\n◈ *Área do Círculo:* A = π · r²',
  formulafisica: '◈ *Velocidade Média:* Vm = ΔS / Δt\n◈ *Segunda Lei de Newton:* F = m · a',
  formulaquimica: '◈ *Densidade:* d = m / V\n◈ *Água:* H₂O │ *Gás Carbônico:* CO₂ │ *Sal:* NaCl'
};

const CAPITAIS = {
  brasil: 'Brasília', franca: 'Paris', japao: 'Tóquio', italia: 'Roma', espanha: 'Madri',
  portugal: 'Lisboa', argentina: 'Buenos Aires', eua: 'Washington, D.C.', inglaterra: 'Londres',
  alemanha: 'Berlim', canada: 'Ottawa', coreia: 'Seul', egito: 'Cairo', grecia: 'Atenas'
};

const ALL_ESCOLA_COMMANDS = [
  'provamat', 'provahist', 'provageo', 'provaciencias', 'provaport', 'provaingles', 'simulado',
  'responderprova', 'boletim', 'rankescola', 'tabuada', 'porcentagemcalc', 'mediaescolar',
  'formulamath', 'formulafisica', 'formulaquimica', 'formulatrig', 'tabelaperiodica',
  'capital', 'continentes', 'planetas', 'sistemaSolar', 'corpoHumano', 'fotossintese',
  'classesgramaticais', 'figuraslinguagem', 'pontuacao', 'ortografia', 'redacaodica', 'verbos',
  'datahistorica', 'idadeMedia', 'egitoAntigo', 'greciaAntiga', 'brasilImperio', 'guerramundial',
  'vocabularioen', 'verbosen', 'frasesen', 'vocabulariofr', 'frasesfr', 'vocabularioes',
  'logica', 'sequencia', 'desafioexatas', 'flashcard', 'pomodoro', 'cronogramaestudo',
  'resumoestudo', 'dicafoco', 'dicaenem', 'dicaprova', 'formatura', 'diplomaescola', 'bibliotecavirtual'
].map(c => c.toLowerCase());

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

async function handleEscola(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_ESCOLA_COMMANDS.includes(cmd)) return false;

  const db = loadDB('escola_db', { provasAtivas: {}, notas: {} });
  const argTxt = args.join(' ').trim();

  if (QUESTOES[cmd] || cmd === 'simulado') {
    const pool = cmd === 'simulado' ? Object.values(QUESTOES).flat() : QUESTOES[cmd];
    const q = escolher(pool);
    db.provasAtivas[from] = q;
    saveDB('escola_db', db);
    await sock.sendMessage(from, {
      text: decorarNatal(`Prova · ${cmd}`, `◈ *Questão:*\n${q.p}\n\n› Responda usando: *!responderprova <resposta>*`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'responderprova') {
    const q = db.provasAtivas[from];
    if (!q) {
      await sock.sendMessage(from, { text: decorarNatal('Prova', 'Nenhuma questão aberta! Use *!provamat*, *!provahist* ou *!simulado*.') }, { quoted: msg });
      return true;
    }
    if (norm(argTxt).includes(norm(q.r))) {
      delete db.provasAtivas[from];
      if (!db.notas[sender]) db.notas[sender] = { nome: pushName, acertos: 0, pontos: 0 };
      db.notas[sender].nome = pushName;
      db.notas[sender].acertos += 1;
      db.notas[sender].pontos += 10;
      saveDB('escola_db', db);
      await sock.sendMessage(from, {
        text: decorarNatal('Resposta Certa!', `★ Nota 10, *${pushName}*! Resposta: *${q.r.toUpperCase()}*\n◈ Total de acertos: *${db.notas[sender].acertos}*`)
      }, { quoted: msg });
    } else {
      await sock.sendMessage(from, { text: decorarNatal('Tente Novamente', `Ainda não é *"${argTxt}"*! Releia a questão e tente de novo.`) }, { quoted: msg });
    }
    return true;
  }

  if (cmd === 'tabuada') {
    const n = parseInt(args[0], 10) || 7;
    const linhas = Array.from({ length: 10 }, (_, i) => `◈ ${n} × ${i + 1} = *${n * (i + 1)}*`).join('\n');
    await sock.sendMessage(from, { text: decorarNatal(`Tabuada do ${n}`, linhas) }, { quoted: msg });
    return true;
  }

  if (cmd === 'mediaescolar') {
    const nums = args.map(Number).filter(x => !isNaN(x));
    if (nums.length < 2) {
      await sock.sendMessage(from, { text: decorarNatal('Média Escolar', 'Informe suas notas! Exemplo: *!mediaescolar 8 9 7.5 10*') }, { quoted: msg });
      return true;
    }
    const med = (nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2);
    await sock.sendMessage(from, { text: decorarNatal('Média Calculada', `◈ Notas: ${nums.join(', ')}\n★ *Média Final:* ${med} (${Number(med) >= 6 ? 'Aprovado! ✦' : 'Reforço nos estudos!'})`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'capital') {
    const chave = norm(argTxt);
    const cap = CAPITAIS[chave];
    const resp = cap ? `◈ A capital de *${argTxt}* é *${cap}*!` : `◈ Capitais disponíveis: ${Object.keys(CAPITAIS).join(', ')}.\n› Exemplo: *!capital franca*`;
    await sock.sendMessage(from, { text: decorarNatal('Capitais do Mundo', resp) }, { quoted: msg });
    return true;
  }

  if (FORMULAS[cmd]) {
    await sock.sendMessage(from, { text: decorarNatal('Fórmulas Rápidas', FORMULAS[cmd]) }, { quoted: msg });
    return true;
  }

  if (cmd === 'boletim' || cmd === 'rankescola') {
    const entries = Object.entries(db.notas).sort((a, b) => b[1].pontos - a[1].pontos).slice(0, 10);
    const mentions = entries.map(([id]) => id);
    const txt = entries.map(([id, u], i) => `${i + 1}º ★ @${id.split('@')[0]} — ${u.pontos} pts (${u.acertos} acertos)`).join('\n') || 'Responda provas com *!simulado* para entrar no boletim!';
    await sock.sendMessage(from, { text: decorarNatal('Boletim & Ranking Escolar', txt), mentions }, { quoted: msg });
    return true;
  }

  const conteudos = {
    tabelaperiodica: '◈ H (Hidrogênio) · He (Hélio) · C (Carbono) · N (Nitrogênio) · O (Oxigênio) · Fe (Ferro) · Au (Ouro) · Ag (Prata)',
    sistemasolar: '◈ Sol → Mercúrio · Vênus · Terra · Marte · Júpiter · Saturno · Urano · Netuno',
    fotossintese: '◈ Plantas absorvem *Luz Solar + Água + CO₂* e produzem *Glicose + Oxigênio (O₂)*!',
    vocabulariofr: '◈ *Bonjour* (Bom dia) · *Merci* (Obrigado) · *Étoile* (Estrela) · *Neige* (Neve) · *Musique* (Música)',
    vocabularioen: '◈ *Always* (Sempre) · *Dream* (Sonho) · *Strength* (Força) · *Journey* (Jornada)',
    pomodoro: '◈ *Método Pomodoro:* 25 min focado sem celular → 5 min de pausa → repita 4 vezes e faça uma pausa de 20 min!',
    redacaodica: '◈ *Estrutura Nota 10:* Introdução (tese) → Desenvolvimento 1 e 2 (argumentos + exemplos) → Conclusão (proposta de solução).'
  };

  await sock.sendMessage(from, {
    text: decorarNatal(`Academia · ${cmd}`, conteudos[cmd] || `✦ Material de estudo *!${cmd}* aberto! Experimente também *!simulado*, *!tabuada 9* e *!formulamath*.`)
  }, { quoted: msg });
  return true;
}

module.exports = { handleEscola, ALL_ESCOLA_COMMANDS };
