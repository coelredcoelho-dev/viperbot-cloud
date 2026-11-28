const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');

const MORSE = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....',
  I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.',
  Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
  Y: '-.--', Z: '--..', '0': '-----', '1': '.----', '2': '..---', '3': '...--',
  '4': '....-', '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.',
  ' ': '/'
};
const MORSE_REV = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]));

const RUNAS = {
  a: 'ᚨ', b: 'ᛒ', c: 'ᚲ', d: 'ᛞ', e: 'ᛖ', f: 'ᚠ', g: 'ᚷ', h: 'ᚺ', i: 'ᛁ',
  j: 'ᛃ', k: 'ᚲ', l: 'ᛚ', m: 'ᛗ', n: 'ᚾ', o: 'ᛟ', p: 'ᛈ', q: 'ᛩ', r: 'ᚱ',
  s: 'ᛋ', t: 'ᛏ', u: 'ᚢ', v: 'ᚹ', w: 'ᚹ', x: 'ᛪ', y: 'ᛇ', z: 'ᛉ'
};
const RUNAS_REV = {
  'ᚨ': 'a', 'ᛒ': 'b', 'ᚲ': 'c', 'ᛞ': 'd', 'ᛖ': 'e', 'ᚠ': 'f', 'ᚷ': 'g', 'ᚺ': 'h',
  'ᛁ': 'i', 'ᛃ': 'j', 'ᛚ': 'l', 'ᛗ': 'm', 'ᚾ': 'n', 'ᛟ': 'o', 'ᛈ': 'p', 'ᛩ': 'q',
  'ᚱ': 'r', 'ᛋ': 's', 'ᛏ': 't', 'ᚢ': 'u', 'ᚹ': 'v', 'ᛪ': 'x', 'ᛇ': 'y', 'ᛉ': 'z'
};

const ENIGMAS_BANCO = [
  { p: 'Falo sem boca e ouço sem ouvidos. Não tenho corpo, mas ganho vida com o vento. O que sou?', r: 'eco', d: 'Você escuta nas montanhas ou cavernas.' },
  { p: 'Quanto mais você tira de mim, maior eu fico. O que sou?', r: 'buraco', d: 'Você cava no chão.' },
  { p: 'Tenho cidades, mas não casas; montanhas, mas não árvores; água, mas não peixes. O que sou?', r: 'mapa', d: 'Usado para se localizar.' },
  { p: 'Passo diante do sol e não faço sombra. O que sou?', r: 'vento', d: 'Você sente no rosto, mas não vê.' },
  { p: 'Se você disser o meu nome, eu desapareço na mesma hora. O que sou?', r: 'silencio', d: 'O oposto do barulho.' },
  { p: 'Tenho chaves que não abrem fechaduras e espaço, mas não quarto. O que sou?', r: 'teclado', d: 'Você digita nele.' },
  { p: 'Sempre avanço, nunca volto, e tudo que existe obedece a mim. O que sou?', r: 'tempo', d: 'O relógio mede.' },
  { p: 'Sou leve como uma pena, mas nem a pessoa mais forte do mundo consegue me segurar por muito tempo. O que sou?', r: 'respiracao', d: 'Ar nos pulmões.' },
  { p: 'Tenho ponteiros mas não aponto caminhos; marco encontros sem nunca chegar. O que sou?', r: 'relogio', d: 'Fica no pulso ou na parede.' },
  { p: 'Quanto mais seco fico, mais molhado estou. O que sou?', r: 'toalha', d: 'Usada depois do banho.' }
];

const CASOS_INVESTIGACAO = [
  {
    titulo: 'O Mistério da Partitura Desaparecida',
    cena: 'No barco Liberty, a partitura secreta da música de Natal sumiu às 21h. Havia pegadas molhadas perto da janela, cheiro forte de queijo no corredor e um bilhete cifrado em César (+3): *VHJXQGDC FKDQFH*.',
    pistas: ['As pegadas levam até a ponte do convés.', 'O cheiro de queijo entrega um certo Kwami guloso que passou por ali...', 'A mensagem decifrada diz "SEGUNDA CHANCE".'],
    culpado: 'plagg',
    solucao: 'Plagg entrou procurando Camembert e derrubou a partitura dentro do estojo da guitarra!'
  },
  {
    titulo: 'O Relógio Parado da Torre',
    cena: 'À meia-noite de inverno, todos os relógios da Praça do Trocadéro travaram exatamente às 23:59. Uma pena azul-escura foi achada no chão junto de um rastro de gelo.',
    pistas: ['Uma pena azul indica presença de um Amok/Sentimonstro.', 'O frio congelou apenas as engrenagens metálicas.', 'Um bilhete em Runas dizia: ᛏᛖᛗᛈᛟ (TEMPO).'],
    culpado: 'sentimonstro',
    solucao: 'Um Sentimonstro temporal congelou o ponteiro para estender a noite de Natal!'
  },
  {
    titulo: 'A Carta Sem Remetente no Colégio',
    cena: 'Um envelope preto selado com cera prateada surgiu no armário 13. Dentro havia apenas o código binário da palavra "SEGREDO" e um desenho de borboleta.',
    pistas: ['Ninguém viu quem abriu o armário porque as câmeras piscaram às 15:10.', 'O papel tem aroma de tinta de caneta tinteiro.', 'A assinatura oculta estava escondida no verso com tinta invisível.'],
    culpado: 'lila',
    solucao: 'Era uma armadilha plantada para plantar desconfiança entre os alunos!'
  }
];

function cifraCesar(texto, shift) {
  const s = ((shift % 26) + 26) % 26;
  return texto.replace(/[a-zA-Z]/g, ch => {
    const base = ch <= 'Z' ? 65 : 97;
    return String.fromCharCode(((ch.charCodeAt(0) - base + s) % 26) + base);
  });
}

function cifraAtbash(texto) {
  return texto.replace(/[a-zA-Z]/g, ch => {
    const base = ch <= 'Z' ? 65 : 97;
    return String.fromCharCode(base + (25 - (ch.charCodeAt(0) - base)));
  });
}

function normalizar(str) {
  return String(str || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

const ALL_ENIGMAS_COMMANDS = [
  // Enigmas & Desafios Interativos
  'enigma', 'responderenigma', 'dicaenigma', 'pularenigma', 'desafiorapido',
  'enigmacesar', 'enigmamorse', 'enigmarunas', 'enigmabase64', 'enigmabinario',
  // Cifras & Decodificadores REAIS (funcionam com qualquer texto!)
  'cesar', 'decesar', 'forcabrutacesar', 'morse', 'demorse',
  'base64', 'debase64', 'atbash', 'runas', 'derunas',
  'a1z26', 'dea1z26', 'hex', 'dehex', 'rot13',
  'espelhotexto', 'cifravogal', 'cifranumero', 'analisartexto', 'palindromo',
  // Casos de Investigacao & Detetive
  'caso', 'pista', 'acusarcaso', 'resolvercaso', 'interrogar',
  'examinar', 'arquivosecreto', 'codigosecreto', 'cofre', 'abrirCofre',
  'labirinto', 'norte', 'sul', 'leste', 'oeste',
  'dossie', 'perfilinvestigador', 'medalhadetetive', 'rankenigmas', 'guiaenigmas'
].map(c => c.toLowerCase());

async function handleEnigmas(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_ENIGMAS_COMMANDS.includes(cmd)) return false;

  const db = loadDB('enigmas_db', { ativos: {}, casos: {}, cofres: {}, pontos: {} });
  const textoArg = args.join(' ').trim();

  function pontuar(pts = 20) {
    if (!db.pontos[sender]) db.pontos[sender] = { nome: pushName, pts: 0, resolvidos: 0 };
    db.pontos[sender].nome = pushName;
    db.pontos[sender].pts += pts;
    db.pontos[sender].resolvidos += 1;
    saveDB('enigmas_db', db);
  }

  // ==================== CIFRAS REAIS ====================
  if (cmd === 'cesar' || cmd === 'decesar') {
    const shift = parseInt(args[0], 10);
    const frase = isNaN(shift) ? textoArg : args.slice(1).join(' ');
    const desloc = isNaN(shift) ? 3 : shift;
    if (!frase) {
      await sock.sendMessage(from, { text: decorarNatal('Cifra de César', `Use: *!${cmd} <deslocamento> <texto>*\n› Exemplo: *!cesar 7 Eu nao me arrependo*`) }, { quoted: msg });
      return true;
    }
    const res = cifraCesar(frase, cmd === 'cesar' ? desloc : -desloc);
    await sock.sendMessage(from, {
      text: decorarNatal(cmd === 'cesar' ? `César (+${desloc})` : `Decifrado César (-${desloc})`, `◈ *Original:* ${frase}\n✦ *Resultado:* \`${res}\``)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'forcabrutacesar') {
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal('Força Bruta César', 'Envie um texto cifrado para testar os 25 deslocamentos!\n› Exemplo: *!forcabrutacesar Uvu whlupal*') }, { quoted: msg });
      return true;
    }
    const linhas = [];
    for (let s = 1; s <= 25; s++) {
      linhas.push(`*-${String(s).padStart(2, '0')}:* ${cifraCesar(textoArg.slice(0, 60), -s)}`);
    }
    await sock.sendMessage(from, { text: decorarNatal('Todas as Chaves César (1–25)', linhas.join('\n')) }, { quoted: msg });
    return true;
  }

  if (cmd === 'rot13') {
    const f = textoArg || 'ViperBot';
    await sock.sendMessage(from, { text: decorarNatal('ROT13', `✦ \`${cifraCesar(f, 13)}\``) }, { quoted: msg });
    return true;
  }

  if (cmd === 'atbash') {
    const f = textoArg || 'Segredo';
    await sock.sendMessage(from, { text: decorarNatal('Cifra Atbash', `◈ *Entrada:* ${f}\n✦ *Saída:* \`${cifraAtbash(f)}\``) }, { quoted: msg });
    return true;
  }

  if (cmd === 'morse') {
    const f = normalizar(textoArg || 'SOS').toUpperCase();
    const res = f.split('').map(c => MORSE[c] || c).join(' ');
    await sock.sendMessage(from, { text: decorarNatal('Código Morse', `◈ *Texto:* ${f}\n✦ *Morse:* \`${res}\``) }, { quoted: msg });
    return true;
  }

  if (cmd === 'demorse') {
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal('Decifrar Morse', 'Use: *!demorse ... --- ...*') }, { quoted: msg });
      return true;
    }
    const res = textoArg.split(/\s+/).map(tok => MORSE_REV[tok] || '?').join('');
    await sock.sendMessage(from, { text: decorarNatal('Morse Decifrado', `✦ *Tradução:* ${res}`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'base64') {
    const f = textoArg || 'ViperBot';
    const b64 = Buffer.from(f, 'utf8').toString('base64');
    await sock.sendMessage(from, { text: decorarNatal('Codificar Base64', `✦ \`${b64}\``) }, { quoted: msg });
    return true;
  }

  if (cmd === 'debase64') {
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal('Decifrar Base64', 'Use: *!debase64 <código>*') }, { quoted: msg });
      return true;
    }
    try {
      const dec = Buffer.from(textoArg, 'base64').toString('utf8');
      await sock.sendMessage(from, { text: decorarNatal('Base64 Decifrado', `✦ *Resultado:* ${dec}`) }, { quoted: msg });
    } catch {
      await sock.sendMessage(from, { text: decorarNatal('Base64', 'Código Base64 inválido.') }, { quoted: msg });
    }
    return true;
  }

  if (cmd === 'runas') {
    const f = normalizar(textoArg || 'misterio');
    const res = f.split('').map(c => RUNAS[c] || c).join('');
    await sock.sendMessage(from, { text: decorarNatal('Escrita Rúnica', `◈ *Texto:* ${textoArg || 'misterio'}\n✦ *Runas:* ${res}`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'derunas') {
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal('Traduzir Runas', 'Envie as runas após *!derunas* para decifrar!') }, { quoted: msg });
      return true;
    }
    const res = [...textoArg].map(c => RUNAS_REV[c] || c).join('');
    await sock.sendMessage(from, { text: decorarNatal('Runas Traduzidas', `✦ *Tradução:* ${res}`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'a1z26') {
    const f = normalizar(textoArg || 'luka');
    const res = f.split('').map(c => (c >= 'a' && c <= 'z') ? (c.charCodeAt(0) - 96) : c).join('-');
    await sock.sendMessage(from, { text: decorarNatal('Código A1Z26', `✦ \`${res}\``) }, { quoted: msg });
    return true;
  }

  if (cmd === 'dea1z26') {
    const res = (textoArg || '').split(/[\s,-]+/).map(n => {
      const v = parseInt(n, 10);
      return (v >= 1 && v <= 26) ? String.fromCharCode(96 + v) : n;
    }).join('');
    await sock.sendMessage(from, { text: decorarNatal('A1Z26 Decifrado', `✦ *Resultado:* ${res || 'Envie números de 1 a 26 separados por hífen ou espaço.'}`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'hex' || cmd === 'dehex') {
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal('Hexadecimal', `Use: *!${cmd} <texto>*`) }, { quoted: msg });
      return true;
    }
    const res = cmd === 'hex'
      ? Buffer.from(textoArg, 'utf8').toString('hex')
      : Buffer.from(textoArg.replace(/\s+/g, ''), 'hex').toString('utf8');
    await sock.sendMessage(from, { text: decorarNatal(cmd === 'hex' ? 'Hexadecimal' : 'Hex Decifrado', `✦ \`${res}\``) }, { quoted: msg });
    return true;
  }

  // ==================== ENIGMAS INTERATIVOS ====================
  if (['enigma', 'pularenigma', 'desafiorapido'].includes(cmd)) {
    const item = escolher(ENIGMAS_BANCO);
    db.ativos[from] = { tipo: 'classico', pergunta: item.p, resposta: item.r, dica: item.d };
    saveDB('enigmas_db', db);
    await sock.sendMessage(from, {
      text: decorarNatal('Enigma Ativo', `◈ *Pergunta:*\n_${item.p}_\n\n› Responda com *!responderenigma <resposta>* ou peça *!dicaenigma*.`)
    }, { quoted: msg });
    return true;
  }

  if (['enigmacesar', 'enigmamorse', 'enigmarunas', 'enigmabase64', 'enigmabinario'].includes(cmd)) {
    const palavra = escolher(['VIPERION', 'SEGUNDA', 'SEGREDO', 'MISTERIO', 'INVERNO', 'MELODIA', 'PARIS', 'ESTRELA']);
    let cifrado = palavra;
    let dica = '';
    if (cmd === 'enigmacesar') { const s = 3; cifrado = cifraCesar(palavra, s); dica = 'Cifra de César (+3). Use !decesar 3 se precisar de ajuda!'; }
    if (cmd === 'enigmamorse') { cifrado = palavra.split('').map(c => MORSE[c]).join(' '); dica = 'Código Morse.'; }
    if (cmd === 'enigmarunas') { cifrado = palavra.toLowerCase().split('').map(c => RUNAS[c] || c).join(''); dica = 'Alfabeto Rúnico.'; }
    if (cmd === 'enigmabase64') { cifrado = Buffer.from(palavra).toString('base64'); dica = 'Codificado em Base64.'; }
    if (cmd === 'enigmabinario') { cifrado = palavra.split('').map(c => c.charCodeAt(0).toString(2).padStart(8, '0')).join(' '); dica = 'Binário ASCII.'; }

    db.ativos[from] = { tipo: cmd, pergunta: cifrado, resposta: palavra.toLowerCase(), dica };
    saveDB('enigmas_db', db);
    await sock.sendMessage(from, {
      text: decorarNatal(`Desafio de Decifragem`, `◈ *Código interceptado:*\n\`${cifrado}\`\n\n✧ *Pista:* ${dica}\n› Decifre e envie: *!responderenigma <palavra>*`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'dicaenigma') {
    const at = db.ativos[from];
    if (!at) {
      await sock.sendMessage(from, { text: decorarNatal('Dica', 'Nenhum enigma aberto no momento. Inicie um com *!enigma* ou *!enigmarunas*.') }, { quoted: msg });
      return true;
    }
    await sock.sendMessage(from, { text: decorarNatal('Pista Revelada', `✦ ${at.dica}\n◈ Quantidade de letras: *${at.resposta.length}* (começa com *${at.resposta[0].toUpperCase()}*)`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'responderenigma') {
    const at = db.ativos[from];
    if (!at) {
      await sock.sendMessage(from, { text: decorarNatal('Enigma', 'Nenhum enigma ativo. Digite *!enigma* para abrir um novo!') }, { quoted: msg });
      return true;
    }
    if (normalizar(textoArg) === normalizar(at.resposta)) {
      delete db.ativos[from];
      pontuar(25);
      await sock.sendMessage(from, {
        text: decorarNatal('Enigma Decifrado!', `★ *${pushName}* acertou em cheio: *${at.resposta.toUpperCase()}*!\n◈ +25 pontos de investigador!`)
      }, { quoted: msg });
    } else {
      await sock.sendMessage(from, { text: decorarNatal('Quase lá...', `Não é *"${textoArg}"*. Tente de novo ou use *!dicaenigma*.`) }, { quoted: msg });
    }
    return true;
  }

  // ==================== CASOS DE INVESTIGAÇÃO ====================
  if (cmd === 'caso') {
    const c = escolher(CASOS_INVESTIGACAO);
    db.casos[from] = { ...c, pistaIdx: 0 };
    saveDB('enigmas_db', db);
    await sock.sendMessage(from, {
      text: decorarNatal(`Caso Aberto · ${c.titulo}`, `◈ *Relatório da Cena:*\n${c.cena}\n\n› Use *!pista* para coletar evidências, *!acusarcaso <suspeito>* ou *!resolvercaso*.`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'pista' || cmd === 'examinar' || cmd === 'interrogar') {
    const c = db.casos[from];
    if (!c) {
      await sock.sendMessage(from, { text: decorarNatal('Investigação', 'Nenhum caso aberto! Comece uma investigação com *!caso*.') }, { quoted: msg });
      return true;
    }
    const p = c.pistas[c.pistaIdx % c.pistas.length];
    c.pistaIdx += 1;
    saveDB('enigmas_db', db);
    await sock.sendMessage(from, { text: decorarNatal('Nova Pista Encontrada', `◈ *Evidência #${c.pistaIdx}:* ${p}`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'acusarcaso' || cmd === 'resolvercaso') {
    const c = db.casos[from];
    if (!c) {
      await sock.sendMessage(from, { text: decorarNatal('Caso', 'Abra um caso primeiro com *!caso*.') }, { quoted: msg });
      return true;
    }
    if (cmd === 'resolvercaso') {
      const sol = c.solucao;
      delete db.casos[from];
      saveDB('enigmas_db', db);
      await sock.sendMessage(from, { text: decorarNatal('Dossiê Encerrado', `◈ *Solução Oficial:*\n${sol}`) }, { quoted: msg });
      return true;
    }
    if (normalizar(textoArg).includes(normalizar(c.culpado))) {
      const sol = c.solucao;
      delete db.casos[from];
      pontuar(40);
      await sock.sendMessage(from, { text: decorarNatal('Caso Solucionado!', `★ *${pushName}* desvendou o mistério!\n\n◈ ${sol}\n★ +40 pontos de detetive!`) }, { quoted: msg });
    } else {
      await sock.sendMessage(from, { text: decorarNatal('Suspeito Incorreto', `Ainda não há provas contra *"${textoArg}"*. Colete mais pistas com *!pista*!`) }, { quoted: msg });
    }
    return true;
  }

  // ==================== COFRE DE 3 DÍGITOS ====================
  if (cmd === 'cofre') {
    const segredo = String(Math.floor(Math.random() * 900) + 100);
    db.cofres[from] = { senha: segredo, tentativas: 6 };
    saveDB('enigmas_db', db);
    await sock.sendMessage(from, {
      text: decorarNatal('Cofre Trancado', '◈ Um cofre de 3 dígitos foi encontrado!\n› Tente abrir digitando: *!abrircofre 427* (eu aviso se o número real é maior ou menor!).')
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'abrircofre') {
    const cf = db.cofres[from];
    if (!cf) {
      await sock.sendMessage(from, { text: decorarNatal('Cofre', 'Gere um cofre primeiro com *!cofre*!') }, { quoted: msg });
      return true;
    }
    const palpite = parseInt(args[0], 10);
    const alvo = parseInt(cf.senha, 10);
    if (palpite === alvo) {
      delete db.cofres[from];
      pontuar(35);
      await sock.sendMessage(from, { text: decorarNatal('Cofre Aberto!', `★ *CLICK!* *${pushName}* descobriu a combinação *${alvo}*! (+35 pts)`) }, { quoted: msg });
    } else {
      cf.tentativas -= 1;
      if (cf.tentativas <= 0) {
        delete db.cofres[from];
        saveDB('enigmas_db', db);
        await sock.sendMessage(from, { text: decorarNatal('Alarme Disparado!', `O cofre travou! A senha era *${alvo}*.`) }, { quoted: msg });
      } else {
        saveDB('enigmas_db', db);
        const dir = palpite < alvo ? 'MAIOR ▲' : 'MENOR ▼';
        await sock.sendMessage(from, { text: decorarNatal('Tentativa de Cofre', `◈ A senha é *${dir}* que ${palpite}.\n◈ Tentativas restantes: *${cf.tentativas}*`) }, { quoted: msg });
      }
    }
    return true;
  }

  if (cmd === 'rankenigmas' || cmd === 'perfilinvestigador' || cmd === 'medalhadetetive') {
    const entries = Object.entries(db.pontos).sort((a, b) => b[1].pts - a[1].pts).slice(0, 10);
    const mentions = entries.map(([id]) => id);
    const txt = entries.length
      ? entries.map(([id, u], i) => `${i + 1}º ✦ @${id.split('@')[0]} — ${u.pts} pts (${u.resolvidos} mistérios)`).join('\n')
      : 'Nenhum mistério resolvido ainda! Comece com *!enigma* ou *!caso*.';
    await sock.sendMessage(from, { text: decorarNatal('Ranking de Investigadores', txt), mentions }, { quoted: msg });
    return true;
  }

  const utilExtras = {
    espelhotexto: `✦ ${(textoArg || 'ViperBot').split('').reverse().join('')}`,
    cifravogal: `✦ ${(textoArg || 'segredo').replace(/[aeiouáéíóú]/gi, '✦')}`,
    cifranumero: `✦ ${(textoArg || 'enigma').replace(/a/gi, '4').replace(/e/gi, '3').replace(/i/gi, '1').replace(/o/gi, '0').replace(/s/gi, '5')}`,
    palindromo: (() => {
      const limpo = normalizar(textoArg).replace(/[^a-z0-9]/g, '');
      const eh = limpo && limpo === limpo.split('').reverse().join('');
      return limpo ? (eh ? `★ *"${textoArg}"* É um palíndromo perfeito!` : `◈ *"${textoArg}"* não é palíndromo.`) : 'Digite uma palavra após *!palindromo*!';
    })(),
    analisartexto: `◈ Caracteres: *${textoArg.length}* | Palavras: *${textoArg.split(/\s+/).filter(Boolean).length}*`,
    labirinto: '◈ Você entrou no Labirinto de Espelhos! Escolha uma direção: *!norte*, *!sul*, *!leste* ou *!oeste*.',
    norte: `◈ Você seguiu ao *Norte* e encontrou ${escolher(['uma passagem iluminada!', 'uma parede com runas antigas!', 'a saída secreta do labirinto! ★'])}`,
    sul: `◈ Ao *Sul*, ecos musicais guiam seus passos por um corredor gelado.`,
    leste: `◈ Para o *Leste*, um espelho reflete um número misterioso: *${Math.floor(Math.random() * 90) + 10}*.`,
    oeste: `◈ Ao *Oeste*, você achou uma chave prateada caída na neve!`,
    arquivosecreto: '◈ *ARQUIVO CONFIDENCIAL #07:* _"Atrás de cada sombra existe uma melodia esperando ser decifrada."_',
    codigosecreto: `◈ Código gerado: \`VPR-${Math.random().toString(36).slice(2, 8).toUpperCase()}\``,
    dossie: `◈ Investigador: *${pushName}* | Pontos: *${db.pontos[sender]?.pts || 0}* | Casos resolvidos: *${db.pontos[sender]?.resolvidos || 0}*`,
    guiaenigmas: '◈ *Comandos em destaque:*\n• *!enigma* / *!enigmarunas* / *!enigmacesar*\n• *!cesar 7 texto* / *!decesar 7 texto* / *!forcabrutacesar*\n• *!runas* / *!derunas* / *!morse* / *!base64*\n• *!caso* / *!pista* / *!cofre*'
  };

  await sock.sendMessage(from, {
    text: decorarNatal(`Enigmas · ${cmd}`, utilExtras[cmd] || 'Use *!guiaenigmas* para explorar todos os decifradores e casos.')
  }, { quoted: msg });
  return true;
}

module.exports = { handleEnigmas, ALL_ENIGMAS_COMMANDS };
