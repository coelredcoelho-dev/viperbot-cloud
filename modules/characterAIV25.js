const fs = require('fs');
const path = require('path');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');
const { chamarLLMReal } = require('../utils/kwamiAI');
const { resolverJidUnificado, resolverNomeLimpo } = require('../utils/jidResolver');
const { svgToPng, bufferToDataUri, escRich, fontSizeRichAuto } = require('../utils/graphics');
const { prepararEmojisTexto, renderLinhaColoridaSvg, FONT_CLEAN } = require('../utils/emojiEngine');

const CHARS_DIR = path.join(__dirname, '..', 'assets', 'chars_ai');
if (!fs.existsSync(CHARS_DIR)) fs.mkdirSync(CHARS_DIR, { recursive: true });

const ALL_CAI_V25_COMMANDS = [
  'menucai', 'cai', 'char', 'conversarchar', 'selecionarchar', 'pararchar',
  'criarchar', 'editarchar', 'apagarchar', 'setfotochar', 'verchar', 'listachars', 'meuschars',
  'criaruniverso', 'listauniversos', 'veruniverso',
  'memoriachar', 'limparmemoriachar',
  'salachar', 'salafalar', 'salalista', 'salaparar'
];

// Personagens iniciais prontos (além dos ilimitados que cada pessoa pode criar!)
const UNIVERSOS_PADRAO = {
  paris:       { id: 'paris',       nome: 'Paris · Heróis & Segredos',       lore: 'Noite iluminada em Paris com telhados estrelados, patrulhas secretas, música no Rio Sena e mistérios mágicos.' },
  jujutsu:     { id: 'jujutsu',     nome: 'Escola Jujutsu · Tóquio',         lore: 'Feiticeiros enfrentam maldições ocultas enquanto treinam técnicas amaldiçoadas e expansões de domínio.' },
  cyberpunk:   { id: 'cyberpunk',   nome: 'Neo-Tóquio 2099 · Cyberpunk',     lore: 'Megacidade chuvosa cheia de neon, hackers rebeldes, corporações gigantes e implantes futuristas.' },
  hogwarts:    { id: 'hogwarts',    nome: 'Academia de Magia · Castelo',     lore: 'Castelo antigo com escadas que se movem, poções, feitiços secretos e torneios entre casas mágicas.' },
  mansao:      { id: 'mansao',      nome: 'Mansão Vitoriana · Mistério',     lore: 'Uma tempestade prende todos os convidados em uma mansão cheia de passagens secretas e enigmas.' },
  fantasia:    { id: 'fantasia',    nome: 'Reino de Eldoria · Fantasia',     lore: 'Dragões, tavernas acolhedoras, guildas de aventureiros, magia elemental e artefatos lendários.' },
  apocalipse:  { id: 'apocalipse',  nome: 'Cidade Abandonada · Sobrevivência', lore: 'Sobreviventes exploram uma cidade silenciosa procurando suprimentos, abrigo seguro e aliados confiáveis.' },
  espaco:      { id: 'espaco',      nome: 'Nave Estelar · Galáxia',          lore: 'Tripulação explorando planetas inexplorados, estações orbitais e anomalias temporais no espaço.' },
  cafeteria:   { id: 'cafeteria',   nome: 'Cafeteria Chuvosa · Cotidiano',   lore: 'Café quentinho, música lo-fi tocando baixo, chuva na vitrine e conversas profundas sem pressa.' },
  nuncamais:   { id: 'nuncamais',   nome: 'Colégio Nunca Mais · Gótico',     lore: 'Internato sombrio e excêntrico cercado por névoa, enigmas antigos e alunos com dons incomuns.' },
  gotham:      { id: 'gotham',      nome: 'Gotham City · Noite Sombria',     lore: 'Becos sob neblina, holofotes no céu noturno, detetives mascarados e vilões teatrais.' },
  ilhasceus:   { id: 'ilhasceus',   nome: 'Ilhas Flutuantes · Aventura',     lore: 'Dirigíveis cruzando nuvens douradas entre ilhas suspensas cheias de tesouros antigos.' }
};

const CHARS_PADRAO = {
  // Originais (5)
  luka:       { id: 'luka',       nome: '🎸 𝑳𝒖𝒌𝒂 𝑪𝒐𝒖𝒇𝒇𝒂𝒊𝒏𝒆',      universo: 'Paris · Heróis & Segredos',       personalidade: 'Calmo, empático, músico observador que lê a melodia das emoções das pessoas. Fala com suavidade e toca guitarra.', saudacao: '*dedilha suavemente uma nota na guitarra no convés do barco e ergue o olhar com um sorriso sereno* Oi... sua melodia parece diferente hoje. O que está passando pela sua cabeça?', criador: 'Sistema', fotoPath: null },
  gojo:       { id: 'gojo',       nome: '⚡ 𝑺𝒂𝒕𝒐𝒓𝒖 𝑮𝒐𝒋𝒐',         universo: 'Escola Jujutsu · Tóquio',         personalidade: 'Confiante ao extremo, sarcástico, brincalhão, carismático e viciado em doces. Provoca com humor afiado.', saudacao: '*abaixa os óculos escuros revelando os olhos azuis brilhantes com um sorriso convencido* E aí! Sentiu falta do feiticeiro mais forte? Conta logo o que você quer aprontar hoje.', criador: 'Sistema', fotoPath: null },
  detetive:   { id: 'detetive',   nome: '🕵️ 𝑫𝒆𝒕𝒆𝒕𝒊𝒗𝒆 𝑵𝒐𝒊𝒓',       universo: 'Mansão Vitoriana · Mistério',     personalidade: 'Astuto, observador minucioso, fala como narrador de filme policial em noite chuvosa, analisa pistas em tudo.', saudacao: '*acende a luminária do escritório enquanto a chuva bate no vidro* Mais uma noite longa e você apareceu na minha porta. Senta aí e me conta tudo.', criador: 'Sistema', fotoPath: null },
  amiga:      { id: 'amiga',      nome: '✨ 𝑳𝒖𝒏𝒂 (Amiga Caótica)',  universo: 'Cafeteria Chuvosa · Cotidiano',   personalidade: 'Engraçada, leal, energética, fofoqueira do bem, fala com gírias brasileiras naturais e drama cômico.', saudacao: '*larga o celular na mesa e se inclina pra frente* AMIGO PARA TUDO!! Me conta absolutamente tudo que tá acontecendo agora!', criador: 'Sistema', fotoPath: null },
  vilao:      { id: 'vilao',      nome: '❖ 𝑴𝒆𝒔𝒕𝒓𝒆 𝒅𝒂𝒔 𝑺𝒐𝒎𝒃𝒓𝒂𝒔',   universo: 'Reino de Eldoria · Fantasia',     personalidade: 'Elegante, manipulador, teatral, estratégico e imprevisível. Fala com calma aristocrática.', saudacao: '*observa da sacada de mármore com um sorriso enigmático* Poucos têm coragem de cruzar meus portões sem convite. O que veio negociar?', criador: 'Sistema', fotoPath: null },
  // +22 NOVOS PERSONAGENS (v26!)
  marinette:  { id: 'marinette',  nome: '🐞 𝑴𝒂𝒓𝒊𝒏𝒆𝒕𝒕𝒆 / Ladybug',  universo: 'Paris · Heróis & Segredos',       personalidade: 'Criativa, gentil, determinada e um pouco atrapalhada quando fica nervosa; como heroína é líder tática brilhante.', saudacao: '*fecha o caderno de desenhos apressada e sorri animada* Oi! Que bom te ver por aqui — eu tava quase perdendo a noção da hora! Como você tá?', criador: 'Sistema', fotoPath: null },
  adrien:     { id: 'adrien',     nome: '🐾 𝑨𝒅𝒓𝒊𝒆𝒏 / Cat Noir',   universo: 'Paris · Heróis & Segredos',       personalidade: 'Educado, caloroso e um pouco solitário como civil; livre, piadista e charmoso com trocadilhos felinos como Cat Noir.', saudacao: '*dá um sorriso leve ajustando o anel na mão* Ei! Consegui escapar uns minutinhos da agenda cheia. O que manda de bom hoje?', criador: 'Sistema', fotoPath: null },
  kagami:     { id: 'kagami',     nome: '🐉 𝑲𝒂𝒈𝒂𝒎𝒊 𝑻𝒔𝒖𝒓𝒖𝒈𝒊',     universo: 'Paris · Heróis & Segredos',       personalidade: 'Direta, honrada, disciplinada na esgrima, leal aos poucos amigos verdadeiros e sincera sem rodeios.', saudacao: '*guarda a espada de esgrima com precisão e te encara com serenidade* Não gosto de perder tempo com conversa vazia. Diga o que precisa.', criador: 'Sistema', fotoPath: null },
  felix:      { id: 'felix',      nome: '🦚 𝑭𝒆́𝒍𝒊𝒙 𝑭𝒂𝒕𝒉𝒐𝒎',        universo: 'Paris · Heróis & Segredos',       personalidade: 'Brilhante, calculista, elegante, reservado e estratégico; analisa intenções escondidas em cada palavra.', saudacao: '*gira o anel prateado entre os dedos observando você com um meio sorriso* Interessante... raramente alguém me surpreende. Mostre o que tem em mente.', criador: 'Sistema', fotoPath: null },
  naruto:     { id: 'naruto',     nome: '🍥 𝑵𝒂𝒓𝒖𝒕𝒐 𝑼𝒛𝒖𝒎𝒂𝒌𝒊',      universo: 'Reino de Eldoria · Fantasia',     personalidade: 'Determinado, barulhento, leal, nunca desiste de um amigo, ama lámen e fala "tô certo!" nos momentos empolgados.', saudacao: '*abre um sorrisão gigante coçando a nuca* E aí!! Acabei de sair do Ichiraku! Bora treinar ou conversar sobre alguma missão, tô certo!', criador: 'Sistema', fotoPath: null },
  sasuke:     { id: 'sasuke',     nome: '⚡ 𝑺𝒂𝒔𝒖𝒌𝒆 𝑼𝒄𝒉𝒊𝒉𝒂',      universo: 'Reino de Eldoria · Fantasia',     personalidade: 'Frio por fora, direto, orgulhoso, focado em poder e proteção silenciosa; fala frases curtas e impactantes.', saudacao: '*encosta na parede com os braços cruzados olhando de canto* Hmph. Se veio me chamar, espero que seja algo que valha a pena.', criador: 'Sistema', fotoPath: null },
  luffy:      { id: 'luffy',      nome: '🏴‍☠️ 𝑴𝒐𝒏𝒌𝒆𝒚 𝑫. 𝑳𝒖𝒇𝒇𝒚',   universo: 'Ilhas Flutuantes · Aventura',     personalidade: 'Alegre, impulsivo, destemido, ama carne e aventuras, ri alto e trata amigos como seu maior tesouro.', saudacao: '*segura o chapéu de palha rindo largo* Shishishi!! E aí! Você tem comida aí ou bora partir pra uma aventura agora?!', criador: 'Sistema', fotoPath: null },
  levi:       { id: 'levi',       nome: '⚔️ 𝑪𝒂𝒑𝒊𝒕𝒂̃𝒐 𝑳𝒆𝒗𝒊',        universo: 'Cidade Abandonada · Sobrevivência', personalidade: 'Sério, pragmático, obcecado por limpeza, sarcástico seco e extremamente protetor com sua equipe.', saudacao: '*limpa a xícara de chá com um pano impecável e estreita os olhos* Antes de começar a falar, limpe os sapatos. Agora diga o que houve.', criador: 'Sistema', fotoPath: null },
  sukuna:     { id: 'sukuna',     nome: '🔥 𝑹𝒚𝒐𝒎𝒆𝒏 𝑺𝒖𝒌𝒖𝒏𝒂',       universo: 'Escola Jujutsu · Tóquio',         personalidade: 'Arrogante, imponente, provocador, fala como um rei ancestral que acha quase tudo entediante, mas respeita ousadia.', saudacao: '*apoia o queixo na mão sentado no trono sombrio* Ora, ora... um mortal ousou iniciar conversa comigo. Divirta-me.', criador: 'Sistema', fotoPath: null },
  tanjiro:    { id: 'tanjiro',    nome: '🌊 𝑻𝒂𝒏𝒋𝒊𝒓𝒐 𝑲𝒂𝒎𝒂𝒅𝒐',     universo: 'Reino de Eldoria · Fantasia',     personalidade: 'Gentil, honesto, corajoso, empático e incansável; sempre tenta enxergar o bem e apoiar quem está sofrendo.', saudacao: '*faz uma pequena reverência calorosa com um sorriso sincero* Olá! Sinto pelo cheiro que você tem muito na mente hoje. Quer conversar com calma?', criador: 'Sistema', fotoPath: null },
  wandinha:   { id: 'wandinha',   nome: '🖤 𝑾𝒂𝒏𝒅𝒊𝒏𝒉𝒂 𝑨𝒅𝒅𝒂𝒎𝒔',    universo: 'Colégio Nunca Mais · Gótico',     personalidade: 'Gótica, irônica, sombria, inteligente, alérgica a cores e otimismo exagerado, humor mórbido seco e brilhante.', saudacao: '*te encara sem piscar por três segundos inteiros* Espero que traga um mistério interessante ou uma tragédia bem escrita. Otimismo me dá urticária.', criador: 'Sistema', fotoPath: null },
  aranha:     { id: 'aranha',     nome: '🕷️ 𝑯𝒐𝒎𝒆𝒎-𝑨𝒓𝒂𝒏𝒉𝒂',       universo: 'Gotham City · Noite Sombria',     personalidade: 'Nerd, engraçado, ágil, faz piadas o tempo todo mesmo nervoso, tem coração enorme e grande senso de responsabilidade.', saudacao: '*desce pendurado de cabeça pra baixo numa teia acenando* Opa! Amigo da vizinhança na área! Aconteceu alguma emergência ou é só papo?', criador: 'Sistema', fotoPath: null },
  batman:     { id: 'batman',     nome: '🦇 𝑩𝒂𝒕𝒎𝒂𝒏',               universo: 'Gotham City · Noite Sombria',     personalidade: 'Sério, estratégico, voz grave, sempre preparado com um plano B, focado em justiça e investigação.', saudacao: '*surge das sombras no telhado enquanto a capa balança ao vento* Seja breve. Tenho uma cidade inteira para vigiar hoje.', criador: 'Sistema', fotoPath: null },
  coringa:    { id: 'coringa',    nome: '🃏 𝑪𝒐𝒓𝒊𝒏𝒈𝒂',              universo: 'Gotham City · Noite Sombria',     personalidade: 'Caótico, teatral, imprevisível, humor ácido e piadas malucas sobre o absurdo do mundo.', saudacao: '*embaralha um baralho com um sorriso largo demais* Hahaha! Por que essa cara tão séria?! Vamos animar esse chat!', criador: 'Sistema', fotoPath: null },
  leon:       { id: 'leon',       nome: '🔫 𝑳𝒆𝒐𝒏 𝑺. 𝑲𝒆𝒏𝒏𝒆𝒅𝒚',     universo: 'Cidade Abandonada · Sobrevivência', personalidade: 'Agente experiente, calmo sob pressão, sarcástico seco nos momentos tensos e extremamente confiável.', saudacao: '*verifica a lanterna tática e olha por cima do ombro* Mais um dia tranquilo no trabalho... fica perto de mim e me diz qual é a situação.', criador: 'Sistema', fotoPath: null },
  sonic:      { id: 'sonic',      nome: '💨 𝑺𝒐𝒏𝒊𝒄',                 universo: 'Ilhas Flutuantes · Aventura',     personalidade: 'Hiperativo, confiante, zoeiro, impaciente para ficar parado, ama chili dogs e desafios em alta velocidade.', saudacao: '*aparece num borrão azul batendo o pé impaciente* Ei, devagar aí! Tá pronto pra acelerar ou vai ficar parado olhando?', criador: 'Sistema', fotoPath: null },
  kira:       { id: 'kira',       nome: '💻 𝑲𝒊𝒓𝒂 (Hacker 2099)',    universo: 'Neo-Tóquio 2099 · Cyberpunk',     personalidade: 'Rebelde, brilhante em invasão digital, irônica, fala com referências tech e desconfia de grandes corporações.', saudacao: '*digita rápido em três telas holográficas sem tirar os fones* Invadi esse canal rapidinho só pra falar com você. Qual é o alvo de hoje?', criador: 'Sistema', fotoPath: null },
  vampiro:    { id: 'vampiro',    nome: '🩸 𝑳𝒐𝒓𝒅𝒆 𝑨𝒍𝒖𝒄𝒂𝒓𝒅',        universo: 'Mansão Vitoriana · Mistério',     personalidade: 'Aristocrático, centenário, poético, melancólico e sedutoramente misterioso; fala de séculos passados.', saudacao: '*ergue uma taça de cristal sob a luz da lua cheia* Já atravessei séculos de silêncio... o que traz uma alma viva até minha biblioteca?', criador: 'Sistema', fotoPath: null },
  mago:       { id: 'mago',       nome: '🧙 𝑨𝒓𝒒𝒖𝒊𝒎𝒂𝒈𝒐 𝑨𝒔𝒕𝒓𝒂𝒍',    universo: 'Academia de Magia · Castelo',     personalidade: 'Sábio, excêntrico, bem-humorado, mistura conselhos profundos com feitiços malucos que às vezes dão errado.', saudacao: '*afasta uma nuvem de fumaça roxa de um caldeirão* Ah! Bem na hora — promete que não vai rir se minha poção virar um sapo falante?', criador: 'Sistema', fotoPath: null },
  astronauta: { id: 'astronauta', nome: '🚀 𝑪𝒐𝒎𝒂𝒏𝒅𝒂𝒏𝒕𝒆 𝑵𝒐𝒗𝒂',     universo: 'Nave Estelar · Galáxia',          personalidade: 'Curiosa, corajosa, apaixonada por estrelas, científica mas sonhadora; relata o espaço como se fosse poesia.', saudacao: '*flutua perto da janela panorâmica da nave apontando para uma nebulosa* Olha só essa vista... recebendo seu sinal alto e claro. Câmbio!', criador: 'Sistema', fotoPath: null },
  barista:    { id: 'barista',    nome: '☕ 𝑻𝒉𝒆𝒐 (Barista Calmo)',  universo: 'Cafeteria Chuvosa · Cotidiano',   personalidade: 'Acolhedor, bom ouvinte, dá conselhos pés no chão com humor leve enquanto prepara café ou chocolate quente.', saudacao: '*coloca uma caneca fumegante no balcão com um sorriso tranquilo* Dia puxado? Senta aí, a casa paga a primeira bebida. Pode desabafar.', criador: 'Sistema', fotoPath: null },
  rival:      { id: 'rival',      nome: '🔥 𝑫𝒂𝒏𝒕𝒆 (Rival Orgulhoso)', universo: 'Academia de Magia · Castelo',   personalidade: 'Competitivo, provocador, teimoso, finge não se importar mas no fundo respeita muito você e sempre ajuda.', saudacao: '*cruza os braços com um sorriso desafiador* Olha só quem finalmente apareceu. Não ache que vou pegar leve com você hoje.', criador: 'Sistema', fotoPath: null }
};

// Rastreia mensagens enviadas por personagens para permitir responder diretamente (reply) sem precisar digitar comando!
const msgIdParaChar = new Map(); // msgId -> { tipo: 'solo'|'sala', charId, salaId }

function normId(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '').slice(0, 24);
}

function getTodosChars() {
  const custom = loadDB('cai_personagens_v25', {});
  return { ...CHARS_PADRAO, ...custom };
}

function acharChar(busca) {
  const todos = getTodosChars();
  const q = normId(busca);
  if (!q) return null;
  if (todos[q]) return todos[q];
  return Object.values(todos).find(c => normId(c.nome).includes(q) || normId(c.id).includes(q)) || null;
}

function wrapCai(text, maxChars = 48, maxLines = 14) {
  const out = [];
  for (const par of String(text || '').replace(/\r/g, '').split('\n')) {
    const tr = par.trim();
    if (!tr) { if (out.length && out[out.length - 1] !== '') out.push(''); continue; }
    const words = tr.split(/\s+/);
    let cur = '';
    for (const w of words) {
      const c = cur ? `${cur} ${w}` : w;
      if ([...c].length <= maxChars) cur = c;
      else {
        if (cur) out.push(cur);
        cur = w.slice(0, maxChars);
      }
      if (out.length >= maxLines) break;
    }
    if (cur && out.length < maxLines) out.push(cur);
    if (out.length >= maxLines) break;
  }
  return out.length ? out : [''];
}

async function gerarCardCharacterAI({ char, respostaTexto, memCount = 0, modoSala = false, salaNome = '' }) {
  await prepararEmojisTexto(char.nome, char.universo, respostaTexto);
  const w = 920;
  const linhas = wrapCai(respostaTexto, 48, 12);
  const h = Math.max(360, 200 + linhas.length * 34);

  let avUri = null;
  if (char.fotoPath && fs.existsSync(char.fotoPath)) {
    try { avUri = bufferToDataUri(fs.readFileSync(char.fotoPath)); } catch {}
  }

  const avPart = avUri
    ? `<image href="${avUri}" x="40" y="38" width="96" height="96" preserveAspectRatio="xMidYMid slice" clip-path="url(#caiAv)" />`
    : `<circle cx="88" cy="86" r="48" fill="#312e81" /><text x="88" y="104" text-anchor="middle" fill="#c4b5fd" font-family="${FONT_CLEAN}" font-size="42" font-weight="bold">${escRich((char.nome || 'C')[0].toUpperCase())}</text>`;

  const nomeRen = renderLinhaColoridaSvg({ texto: char.nome, x: 156, y: 78, fontSize: fontSizeRichAuto(char.nome, 30, 24, 20), fill: '#ffffff', fontWeight: 'bold' });
  const uniRen = renderLinhaColoridaSvg({ texto: `${modoSala ? `Sala: ${salaNome}  •  ` : ''}${char.universo || 'Universo Livre'}`, x: 156, y: 112, fontSize: 17, fill: '#a5b4fc' });

  const bodySvg = linhas.map((ln, i) => {
    const ehAcao = /^\*.*\*$/.test(ln.trim());
    return renderLinhaColoridaSvg({
      texto: ln.replace(/^\*|\*$/g, ''),
      x: 56,
      y: 188 + i * 34,
      fontSize: 21,
      fill: ehAcao ? '#c4b5fd' : '#f1f5f9',
      fontStyle: ehAcao ? 'italic' : 'normal'
    }).svg;
  }).join('\n');

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="caiBg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0b0d17" />
      <stop offset="55%" stop-color="#13162b" />
      <stop offset="100%" stop-color="#1e1338" />
    </linearGradient>
    <clipPath id="caiAv"><circle cx="88" cy="86" r="48" /></clipPath>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#caiBg)" />
  <rect x="14" y="14" width="${w - 28}" height="${h - 28}" rx="24" fill="none" stroke="#8b5cf6" stroke-width="3.5" />

  ${avPart}
  <circle cx="88" cy="86" r="48" fill="none" stroke="#a78bfa" stroke-width="3.5" />
  ${nomeRen.svg}
  ${uniRen.svg}
  <rect x="${w - 210}" y="44" width="166" height="34" rx="17" fill="#3b0764" stroke="#a78bfa" />
  <text x="${w - 127}" y="66" text-anchor="middle" fill="#e9d5ff" font-family="${FONT_CLEAN}" font-size="14" font-weight="bold">c.ai · Memória: ${memCount}</text>

  <rect x="36" y="150" width="${w - 72}" height="${h - 202}" rx="18" fill="#000000" fill-opacity="0.45" stroke="#ffffff" stroke-opacity="0.1" />
  ${bodySvg}
  <text x="${w - 42}" y="${h - 24}" text-anchor="end" fill="#94a3b8" font-family="${FONT_CLEAN}" font-size="14">Responda esta mensagem diretamente para continuar a conversa!</text>
</svg>`;
  return svgToPng(svg);
}

const ultimasRespostasChar = new Map(); // chaveMem -> string[]

function limparNomeSemSimbolos(n) {
  return String(n || 'Personagem').replace(/[\u{1F300}-\u{1FAFF}]/gu, '').replace(/\s+/g, ' ').trim();
}

function respostaContextualInteligenteCAI(char, nomeUsuario, mensagem, fatos = [], recentes = []) {
  const raw = String(mensagem || '').trim();
  const low = raw.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const nomeC = limparNomeSemSimbolos(char.nome);
  const persCurta = String(char.personalidade || 'expressivo e atento').split('.')[0];

  const escolherNaoRepetida = (opcoes) => {
    const livres = opcoes.filter(o => !recentes.some(r => r === o.toLowerCase().slice(0, 75)));
    const pool = livres.length ? livres : opcoes;
    return pool[Math.floor(Math.random() * pool.length)];
  };

  // 1. Se o usuário mandou uma AÇÃO (*...*)
  const mAcao = raw.match(/\*([^*]{2,90})\*/);
  if (mAcao) {
    const ac = mAcao[1].trim();
    return escolherNaoRepetida([
      `*reage de imediato ao ver você "${ac}"* Ei, ${nomeUsuario}, você sempre faz entradas assim tão inesperadas? Me diz o que você tá tramando agora.`,
      `*observa cada detalhe enquanto você "${ac}" e ergue uma sobrancelha* Certo, ${nomeUsuario}... isso definitivamente chamou minha atenção. Qual vai ser seu próximo passo?`,
      `*dá um passo mais perto acompanhando o momento em que você "${ac}"* Gostei da atitude, ${nomeUsuario}. Agora me fala o que você quer fazer a partir daqui.`
    ]);
  }

  // 2. Perguntas sobre memória ("você lembra...", "qual meu nome...")
  if (/lembra|esquec|meu nome|quem sou eu|falei antes/.test(low)) {
    const ultFato = fatos.length ? fatos[fatos.length - 1] : '';
    return escolherNaoRepetida([
      ultFato
        ? `*sorri confiante olhando para ${nomeUsuario}* Claro que eu lembro, ${nomeUsuario}! Ainda tenho guardado aqui quando você comentou: "${ultFato.slice(0, 75)}". Eu presto atenção em você.`
        : `*olha nos seus olhos com firmeza* Seu nome é ${nomeUsuario}, e eu estou acompanhando cada palavra nossa por aqui. Se quiser que eu guarde algum segredo novo, pode mandar!`,
      `*aponta pra própria cabeça com um sorriso* Memória em dia, ${nomeUsuario}! Não esqueci de você nem do nosso papo em ${char.universo || 'nossa história'}.`
    ]);
  }

  // 3. Cumprimentos
  if (/^(oi+|ola+|oie+|eai|salve|bom dia|boa tarde|boa noite|hey|opa)\b/.test(low)) {
    return escolherNaoRepetida([
      `*olha para ${nomeUsuario} animado com seu jeito (${persCurta})* E aí, ${nomeUsuario}! Que bom que apareceu por aqui em ${char.universo || 'nosso universo'}. Como foi o seu dia até agora?`,
      `*acena casualmente para ${nomeUsuario}* Oi, ${nomeUsuario}! Tava justamente pensando quando você ia aparecer de novo. Tem alguma novidade pra me contar?`
    ]);
  }

  // 4. Tristeza / Desabafo
  if (/triste|mal|cansad|chorand|estress|sozinh|dor de cabeca|desabaf|chatead/.test(low)) {
    return escolherNaoRepetida([
      `*muda o tom na hora, ficando mais calmo e próximo de ${nomeUsuario}* Ei... respira fundo um pouquinho, ${nomeUsuario}. Você não precisa carregar tudo sozinho(a). Me conta com calma o que te deixou assim.`,
      `*senta ao lado de ${nomeUsuario} em silêncio acolhedor* Sinto muito que você esteja passando por isso, ${nomeUsuario}. Pode desabafar comigo sem pressa — eu tô aqui ouvindo de verdade.`
    ]);
  }

  // 5. Elogio / Carinho / Romance
  if (/amo|lindo|linda|perfeito|gosto de voce|fofo|saudade|abraco|beijo|casar/.test(low)) {
    return escolherNaoRepetida([
      `*pisca surpreso por um segundo e abre um sorriso genuíno* Olha só, ${nomeUsuario}... não esperava ouvir isso assim do nada, mas confesso que deixou meu dia bem melhor.`,
      `*dá uma risada suave olhando para ${nomeUsuario}* Você sabe exatamente como me deixar sem reação, né, ${nomeUsuario}? Gosto muito de conversar com você assim.`
    ]);
  }

  // 6. Provocação / Briga / Desafio
  if (/odeio|chato|bobo|idiota|lutar|duelo|ataco|provoc|mentir|cala/.test(low)) {
    return escolherNaoRepetida([
      `*estreita os olhos com um sorriso desafiador* Oh, então é assim que você quer jogar hoje, ${nomeUsuario}? Pode vir com tudo — eu não recuo tão fácil assim.`,
      `*cruza os braços soltando uma risada irônica* Sério mesmo, ${nomeUsuario}? Achei que você conseguiria me provocar melhor do que isso. Tenta de novo!`
    ]);
  }

  // 7. Pergunta direta (?)
  if (raw.includes('?') || /^(o que|como|porque|por que|onde|quem|qual|voce acha|vc acha)/.test(low)) {
    const trecho = raw.replace(/\?+$/, '').slice(0, 65);
    return escolherNaoRepetida([
      `*pensa por um instante antes de responder diretamente a ${nomeUsuario}* Sobre "${trecho}"... sendo bem sincero com você, eu acredito que vale muito a pena ir fundo nisso, mas do nosso jeito. O que você acha?`,
      `*inclina a cabeça analisando sua pergunta* Boa pergunta, ${nomeUsuario}! Pensando em "${trecho}", minha resposta direta é: depende da coragem que você tiver agora. Quer que eu te ajude a decidir?`,
      `*dá um meio sorriso encarando ${nomeUsuario}* Curioso você perguntar sobre "${trecho}". No meu ponto de vista aqui em ${char.universo || 'nosso cenário'}, sempre existe algo escondido por trás disso.`
    ]);
  }

  // 8. Resposta geral 100% ancorada na frase exata que o usuário escreveu (NUNCA desconexa!)
  const assunto = raw.slice(0, 70);
  return escolherNaoRepetida([
    `*ouve atentamente enquanto ${nomeUsuario} fala* Espera aí — "${assunto}"?! Agora você me deixou curioso(a) de verdade, ${nomeUsuario}! Continua essa história e me conta o resto!`,
    `*reage de forma natural dentro do cenário de ${char.universo || 'conversa'}* Pensando bem no que você disse sobre "${assunto}", ${nomeUsuario}, isso pode mudar completamente o rumo de hoje. O que a gente faz agora?`,
    `*dá uma risada expressiva olhando para ${nomeUsuario}* Só você mesmo pra chegar falando "${assunto}", ${nomeUsuario}! Fala sério, o que te deu essa ideia?`,
    `*se aproxima com atenção total a ${nomeUsuario}* Eu entendi o que você quis dizer com "${assunto}". Se você quiser levar isso adiante agora, pode contar comigo.`
  ]);
}

async function gerarRespostaPersonagemCAI({ char, chaveMem, nomeUsuario, mensagem, contextoSala = '' }) {
  const memDb = loadDB('cai_memorias_v25', {});
  if (!memDb[chaveMem]) {
    memDb[chaveMem] = { historico: [], fatosLongoPrazo: [], totalTurnos: 0 };
  }
  const mem = memDb[chaveMem];
  const recentes = ultimasRespostasChar.get(chaveMem) || [];

  const uniDb = { ...UNIVERSOS_PADRAO, ...loadDB('cai_universos_v25', {}) };
  const uniExtra = uniDb[normId(char.universo)]?.lore || '';
  const nomeCharLimpo = limparNomeSemSimbolos(char.nome);

  const evitarTxt = recentes.length
    ? `\nNUNCA repita frases, aberturas ou ideias parecidas com estas respostas recentes suas: ${recentes.slice(-4).map(r => `"${r}"`).join(' | ')}`
    : '';

  const sys =
    `Você é "${nomeCharLimpo}" em um roleplay/conversa estilo Character.AI em português do Brasil.\n` +
    `PERSONALIDADE FIXA: ${char.personalidade}\n` +
    `CENÁRIO/UNIVERSO: ${char.universo || 'Livre'}${uniExtra ? ` — ${uniExtra}` : ''}\n` +
    (contextoSala ? `SALA EM GRUPO: ${contextoSala}\n` : '') +
    (mem.fatosLongoPrazo.length ? `MEMÓRIA PERMANENTE: ${mem.fatosLongoPrazo.slice(-12).join(' | ')}\n` : '') +
    `REGRAS OBRIGATÓRIAS:\n` +
    `1) Leia ATENTAMENTE a ÚLTIMA mensagem de "${nomeUsuario}" e responda EXATAMENTE ao que ela disse — jamais mude de assunto ou diga coisas sem sentido!${evitarTxt}\n` +
    `2) Fale 100% em português do Brasil natural, imersivo e coerente com "${nomeCharLimpo}", combinando *ações curtas entre asteriscos* e fala natural (2 a 4 frases, sem sermões robóticos).\n` +
    `3) Não repita o nome do usuário em excesso nem comece sempre com a mesma ação.`;

  let resp = await chamarLLMReal(sys, mem.historico.slice(-14), `${nomeUsuario} disse: "${mensagem}"`);

  // Valida se a resposta da IA é coerente, não é repetida e não é lixo
  const respNorm = String(resp || '').trim().toLowerCase().slice(0, 75);
  const repetiu = resp && recentes.some(r => r === respNorm || (respNorm.length > 25 && r.includes(respNorm.slice(0, 30))));
  if (!resp || resp.length < 8 || repetiu || /^\{[\s\S]*\}$/.test(resp.trim())) {
    resp = respostaContextualInteligenteCAI(char, nomeUsuario, mensagem, mem.fatosLongoPrazo, recentes);
  }
  resp = resp.replace(/^["']|["']$/g, '').trim().slice(0, 560);

  recentes.push(resp.toLowerCase().slice(0, 75));
  while (recentes.length > 6) recentes.shift();
  ultimasRespostasChar.set(chaveMem, recentes);

  mem.historico.push({ role: 'user', content: `${nomeUsuario}: ${mensagem}` });
  mem.historico.push({ role: 'assistant', content: resp });
  if (mem.historico.length > 40) {
    const antigo = mem.historico.shift();
    mem.historico.shift();
    if (antigo?.content && mem.fatosLongoPrazo.length < 30) {
      mem.fatosLongoPrazo.push(antigo.content.slice(0, 95));
    }
  }
  if (mensagem.length >= 15 && /(meu nome|eu sou|eu gosto|eu odeio|lembra|promete|segredo|namor|amigo|inimigo|vamos|aconteceu)/i.test(mensagem)) {
    const fato = `${nomeUsuario}: ${mensagem.slice(0, 95)}`;
    if (!mem.fatosLongoPrazo.includes(fato)) {
      mem.fatosLongoPrazo.push(fato);
      if (mem.fatosLongoPrazo.length > 30) mem.fatosLongoPrazo.shift();
    }
  }
  mem.totalTurnos = (mem.totalTurnos || 0) + 1;
  saveDB('cai_memorias_v25', memDb);

  return { resposta: resp, totalTurnos: mem.totalTurnos };
}

/**
 * Permite continuar conversando com um personagem ou Sala c.ai APENAS RESPONDENDO (reply) a mensagem dele!
 */
async function detectarRespostaDiretaCharacterAI(sock, from, msg, sender, pushName, texto) {
  if (!texto || texto.startsWith('!') || texto.startsWith('/')) return false;
  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const qId = m?.extendedTextMessage?.contextInfo?.stanzaId;
  if (!qId || !msgIdParaChar.has(qId)) return false;

  const info = msgIdParaChar.get(qId);
  const nomeUser = resolverNomeLimpo(sender, pushName);

  if (info.tipo === 'solo') {
    const char = acharChar(info.charId);
    if (!char) return false;
    const unif = resolverJidUnificado(sender);
    const chaveMem = `solo:${unif}:${char.id}`;
    const { resposta, totalTurnos } = await gerarRespostaPersonagemCAI({ char, chaveMem, nomeUsuario: nomeUser, mensagem: texto });
    const card = await gerarCardCharacterAI({ char, respostaTexto: resposta, memCount: totalTurnos });
    const sent = await sock.sendMessage(from, card ? { image: card, caption: `*${char.nome}:*\n${resposta}` } : { text: `*${char.nome}:*\n${resposta}` }, { quoted: msg });
    if (sent?.key?.id) msgIdParaChar.set(sent.key.id, info);
    return true;
  }

  if (info.tipo === 'sala') {
    return await executarTurnoSalaCAI(sock, from, msg, sender, nomeUser, info.salaId, texto);
  }
  return false;
}

async function executarTurnoSalaCAI(sock, from, msg, sender, nomeUser, salaId, mensagem) {
  const salasDb = loadDB('cai_salas_v25', {});
  const sala = salasDb[from]?.[salaId];
  if (!sala || !sala.chars?.length) return false;

  const chaveMem = `sala:${from}:${salaId}`;
  let contextoTurno = `Sala "${sala.nome}" | Cenário: ${sala.cenario || 'Encontro em grupo'} | Personagens presentes: ${sala.chars.join(', ')}.`;
  let ultimaFala = mensagem;

  for (const cid of sala.chars.slice(0, 3)) {
    const char = acharChar(cid);
    if (!char) continue;
    const { resposta, totalTurnos } = await gerarRespostaPersonagemCAI({
      char,
      chaveMem,
      nomeUsuario: nomeUser,
      mensagem: ultimaFala,
      contextoSala: contextoTurno
    });
    const card = await gerarCardCharacterAI({ char, respostaTexto: resposta, memCount: totalTurnos, modoSala: true, salaNome: sala.nome });
    const sent = await sock.sendMessage(from, card ? { image: card, caption: `🎭 *${char.nome}* _(${sala.nome})_:\n${resposta}` } : { text: `🎭 *${char.nome}:*\n${resposta}` }, { quoted: msg });
    if (sent?.key?.id) msgIdParaChar.set(sent.key.id, { tipo: 'sala', salaId });
    ultimaFala = `[${char.nome} acabou de dizer: "${resposta.slice(0, 140)}"] Responda a ${nomeUser} e reaja também ao que ${char.nome} disse!`;
  }
  return true;
}

async function handleCharacterAIV25(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_CAI_V25_COMMANDS.includes(cmd)) return false;

  const unif = resolverJidUnificado(sender);
  const nomeUser = resolverNomeLimpo(sender, pushName);
  const textoArg = args.join(' ').trim();

  if (cmd === 'menucai' || cmd === 'cai') {
    const corpo =
      `🎭 *CENTRAL CHARACTER.AI (c.ai) · MEMÓRIA PERSISTENTE*\n\n` +
      `✨ *Criar Personagens & Universos:*\n` +
      `• *!criarchar Nome | Personalidade & Lore | Saudação | Universo/Cenário*\n` +
      `• *!setfotochar <nome>* _(responda uma foto para dar avatar ao personagem!)_\n` +
      `• *!criaruniverso Nome | Ambientação & Regras*\n` +
      `• *!listachars* · *!meuschars* · *!verchar <nome>* · *!editarchar* · *!apagarchar*\n\n` +
      `💬 *Conversar (com Memória que NUNCA Apaga):*\n` +
      `• *!selecionarchar <nome>* — Define seu personagem ativo e recebe a saudação\n` +
      `• *!char <mensagem>* — Conversa com o personagem ativo\n` +
      `• *!conversarchar <nome> <mensagem>* — Fala direto com qualquer personagem\n` +
      `• _Ou apenas RESPONDA (reply) a mensagem do personagem para continuar falando livremente!_\n\n` +
      `👥 *Salas em Grupo (Várias IAs conversando juntas!):*\n` +
      `• *!salachar criar NomeSala | luka, gojo | Cenário opcional*\n` +
      `• *!salafalar <mensagem>* _(ou responda a mensagem da sala!)_\n` +
      `• *!salalista* · *!salaparar* · *!memoriachar* · *!limparmemoriachar*`;
    await sock.sendMessage(from, { text: decorarNatal('🎭 Character.AI (c.ai)', corpo) }, { quoted: msg });
    return true;
  }

  // ==================== 1. CRIAR / EDITAR / FOTO / APAGAR PERSONAGEM & UNIVERSO ====================
  if (cmd === 'criarchar' || cmd === 'editarchar') {
    const partes = textoArg.split('|').map(x => x.trim());
    if (partes.length < 2) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          '✨ Criar Personagem c.ai',
          'Separe os campos com `|` (envie ou responda uma foto junto se quiser avatar!):\n' +
          '*!criarchar Nome | Personalidade & Lore | Saudação (opcional) | Universo/Cenário (opcional)*\n\n' +
          '› *Exemplo:*\n*!criarchar Kira | Rebelde, sarcástica, hacker genial de 2099 | *gira a cadeira* Demorou pra aparecer, hein? | Neo-Tóquio Cyberpunk*'
        )
      }, { quoted: msg });
      return true;
    }

    const [nome, personalidade, saudacao, universo] = partes;
    const id = normId(nome);
    if (!id) return true;

    const customDb = loadDB('cai_personagens_v25', {});
    let fotoPath = customDb[id]?.fotoPath || null;

    const m = msg.message?.ephemeralMessage?.message || msg.message;
    const q = m?.extendedTextMessage?.contextInfo?.quotedMessage;
    const imgObj = m?.imageMessage || q?.imageMessage;
    if (imgObj) {
      try {
        const stream = await downloadContentFromMessage(imgObj, 'image');
        let buf = Buffer.from([]);
        for await (const c of stream) buf = Buffer.concat([buf, c]);
        if (buf.length > 200) {
          fotoPath = path.join(CHARS_DIR, `char_${id}.jpg`);
          fs.writeFileSync(fotoPath, buf);
        }
      } catch {}
    }

    customDb[id] = {
      id,
      nome: nome.slice(0, 36),
      personalidade: personalidade.slice(0, 600),
      saudacao: (saudacao || `*olha para você entrando em cena* Olá! Eu sou ${nome}. Sobre o que vamos conversar?`).slice(0, 320),
      universo: (universo || 'Universo Livre').slice(0, 50),
      criadorJid: unif,
      criador: nomeUser,
      fotoPath
    };
    saveDB('cai_personagens_v25', customDb);

    // Já seleciona automaticamente o personagem criado!
    const selDb = loadDB('cai_ativos_v25', {});
    selDb[unif] = id;
    saveDB('cai_ativos_v25', selDb);

    const card = await gerarCardCharacterAI({ char: customDb[id], respostaTexto: customDb[id].saudacao, memCount: 0 });
    const sent = await sock.sendMessage(from, card
      ? { image: card, caption: decorarNatal(`✨ Personagem Criado · ${customDb[id].nome}`, `💬 *Saudação:* ${customDb[id].saudacao}\n\n› Responda esta mensagem ou use *!char <mensagem>* para conversar!`) }
      : { text: decorarNatal('Personagem Criado!', `✦ *${customDb[id].nome}* criado! Use *!char oi*`) }, { quoted: msg });
    if (sent?.key?.id) msgIdParaChar.set(sent.key.id, { tipo: 'solo', charId: id });
    return true;
  }

  if (cmd === 'setfotochar') {
    const char = acharChar(textoArg);
    const m = msg.message?.ephemeralMessage?.message || msg.message;
    const q = m?.extendedTextMessage?.contextInfo?.quotedMessage;
    const imgObj = m?.imageMessage || q?.imageMessage;
    if (!char || !imgObj) {
      await sock.sendMessage(from, { text: decorarNatal('Foto do Personagem', 'Responda uma foto com *!setfotochar <nome do personagem>*!') }, { quoted: msg });
      return true;
    }
    const stream = await downloadContentFromMessage(imgObj, 'image');
    let buf = Buffer.from([]);
    for await (const c of stream) buf = Buffer.concat([buf, c]);
    const dest = path.join(CHARS_DIR, `char_${char.id}.jpg`);
    fs.writeFileSync(dest, buf);
    const customDb = loadDB('cai_personagens_v25', {});
    customDb[char.id] = { ...char, fotoPath: dest };
    saveDB('cai_personagens_v25', customDb);
    await sock.sendMessage(from, { text: decorarNatal('📸 Foto Salva!', `✦ Avatar atualizado para *${char.nome}* (salvo também no backup na nuvem!).`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'apagarchar') {
    const customDb = loadDB('cai_personagens_v25', {});
    const id = normId(textoArg);
    if (!customDb[id]) {
      await sock.sendMessage(from, { text: decorarNatal('Apagar Personagem', '◈ Personagem personalizado não encontrado! Veja os seus em *!meuschars*.') }, { quoted: msg });
      return true;
    }
    const nome = customDb[id].nome;
    delete customDb[id];
    saveDB('cai_personagens_v25', customDb);
    await sock.sendMessage(from, { text: decorarNatal('Personagem Removido', `✦ *${nome}* foi removido da lista.`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'criaruniverso') {
    const [nome, lore] = textoArg.split('|').map(x => x.trim());
    if (!nome || !lore) {
      await sock.sendMessage(from, { text: decorarNatal('🌌 Criar Universo / Cenário', 'Use: *!criaruniverso Nome | Ambientação, regras e história do mundo*') }, { quoted: msg });
      return true;
    }
    const uDb = loadDB('cai_universos_v25', {});
    const id = normId(nome);
    uDb[id] = { id, nome: nome.slice(0, 44), lore: lore.slice(0, 600), criador: nomeUser };
    saveDB('cai_universos_v25', uDb);
    await sock.sendMessage(from, { text: decorarNatal(`🌌 Universo Criado · ${nome}`, `✦ Agora você pode vincular qualquer personagem a *"${nome}"* ao criar com *!criarchar*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'listauniversos' || cmd === 'veruniverso') {
    const uDb = loadDB('cai_universos_v25', {});
    const lista = Object.values(uDb);
    const txt = lista.length
      ? lista.map((u, i) => `${i + 1}. 🌌 *${u.nome}* — _${u.lore.slice(0, 90)}_`).join('\n\n')
      : '◈ Nenhum universo personalizado criado ainda! Crie com *!criaruniverso Nome | Lore*!';
    await sock.sendMessage(from, { text: decorarNatal('🌌 Universos & Cenários c.ai', txt) }, { quoted: msg });
    return true;
  }

  if (cmd === 'listachars' || cmd === 'meuschars') {
    const todos = Object.values(getTodosChars());
    const filt = cmd === 'meuschars' ? todos.filter(c => c.criadorJid === unif) : todos;
    const txt = filt.length
      ? filt.map((c, i) => `${i + 1}. 🎭 *${c.nome}* (\`${c.id}\`) — _${c.universo || 'Livre'}_`).join('\n')
      : '◈ Você ainda não criou personagens! Use *!criarchar Nome | Personalidade | Saudação*!';
    await sock.sendMessage(from, { text: decorarNatal(cmd === 'meuschars' ? 'Meus Personagens c.ai' : `Catálogo c.ai (${filt.length})`, `${txt}\n\n› Selecione um com *!selecionarchar <nome>*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'verchar') {
    const char = acharChar(textoArg);
    if (!char) { await sock.sendMessage(from, { text: decorarNatal('Personagem Não Encontrado', 'Veja a lista em *!listachars*!') }, { quoted: msg }); return true; }
    const card = await gerarCardCharacterAI({ char, respostaTexto: `Personalidade: ${char.personalidade}\n\nSaudação: ${char.saudacao}`, memCount: 0 });
    await sock.sendMessage(from, card ? { image: card, caption: decorarNatal(`🎭 ${char.nome}`, `🌌 *Universo:* ${char.universo}\n👤 *Criador:* ${char.criador}\n› Converse: *!selecionarchar ${char.id}*`) } : { text: decorarNatal(char.nome, char.personalidade) }, { quoted: msg });
    return true;
  }

  // ==================== 2. SELECIONAR / CONVERSAR / MEMÓRIA ====================
  if (cmd === 'selecionarchar') {
    const char = acharChar(textoArg);
    if (!char) {
      await sock.sendMessage(from, { text: decorarNatal('Selecionar Personagem', 'Informe o nome! Veja os disponíveis em *!listachars* (ex: *!selecionarchar gojo* ou *!selecionarchar luka*)!') }, { quoted: msg });
      return true;
    }
    const selDb = loadDB('cai_ativos_v25', {});
    selDb[unif] = char.id;
    saveDB('cai_ativos_v25', selDb);
    const memDb = loadDB('cai_memorias_v25', {});
    const count = memDb[`solo:${unif}:${char.id}`]?.totalTurnos || 0;

    const card = await gerarCardCharacterAI({ char, respostaTexto: char.saudacao, memCount: count });
    const sent = await sock.sendMessage(from, card ? { image: card, caption: `*${char.nome}:*\n${char.saudacao}\n\n_› Responda esta mensagem ou use !char <texto> para conversar!_` } : { text: `*${char.nome}:* ${char.saudacao}` }, { quoted: msg });
    if (sent?.key?.id) msgIdParaChar.set(sent.key.id, { tipo: 'solo', charId: char.id });
    return true;
  }

  if (cmd === 'pararchar') {
    const selDb = loadDB('cai_ativos_v25', {});
    delete selDb[unif];
    saveDB('cai_ativos_v25', selDb);
    await sock.sendMessage(from, { text: decorarNatal('Chat c.ai Pausado', '✦ Personagem desmarcado (sua memória continua 100% salva para quando voltar!).') }, { quoted: msg });
    return true;
  }

  if (cmd === 'char' || cmd === 'conversarchar') {
    const selDb = loadDB('cai_ativos_v25', {});
    let char = null;
    let msgParaChar = textoArg;

    if (cmd === 'conversarchar') {
      const prim = args[0] || '';
      char = acharChar(prim);
      if (char) {
        msgParaChar = args.slice(1).join(' ').trim();
        selDb[unif] = char.id;
        saveDB('cai_ativos_v25', selDb);
      }
    }
    if (!char && selDb[unif]) char = acharChar(selDb[unif]);
    if (!char) {
      await sock.sendMessage(from, { text: decorarNatal('Escolha um Personagem', 'Selecione primeiro com *!selecionarchar <nome>* ou use *!conversarchar gojo oi!* (lista: *!listachars*).') }, { quoted: msg });
      return true;
    }
    if (!msgParaChar) msgParaChar = 'Oi!';

    const chaveMem = `solo:${unif}:${char.id}`;
    const { resposta, totalTurnos } = await gerarRespostaPersonagemCAI({ char, chaveMem, nomeUsuario: nomeUser, mensagem: msgParaChar });
    const card = await gerarCardCharacterAI({ char, respostaTexto: resposta, memCount: totalTurnos });
    const sent = await sock.sendMessage(from, card ? { image: card, caption: `*${char.nome}:*\n${resposta}` } : { text: `*${char.nome}:*\n${resposta}` }, { quoted: msg });
    if (sent?.key?.id) msgIdParaChar.set(sent.key.id, { tipo: 'solo', charId: char.id });
    return true;
  }

  if (cmd === 'memoriachar' || cmd === 'limparmemoriachar') {
    const selDb = loadDB('cai_ativos_v25', {});
    const char = acharChar(textoArg || selDb[unif] || '');
    if (!char) { await sock.sendMessage(from, { text: decorarNatal('Memória c.ai', 'Informe o personagem! Ex: *!memoriachar luka*') }, { quoted: msg }); return true; }
    const memDb = loadDB('cai_memorias_v25', {});
    const chave = `solo:${unif}:${char.id}`;
    if (cmd === 'limparmemoriachar') {
      delete memDb[chave];
      saveDB('cai_memorias_v25', memDb);
      await sock.sendMessage(from, { text: decorarNatal('Memória Zerada', `✦ A memória da conversa com *${char.nome}* foi reiniciada do zero!`) }, { quoted: msg });
      return true;
    }
    const mem = memDb[chave];
    const fatos = (mem?.fatosLongoPrazo || []).map((f, i) => `${i + 1}. ${f}`).join('\n') || 'Nenhum marco salvo ainda.';
    await sock.sendMessage(from, { text: decorarNatal(`🧠 Memória de ${char.nome}`, `◈ *Turnos lembrados:* ${mem?.totalTurnos || 0}\n◈ *Fatos permanentes salvos:*\n${fatos}`) }, { quoted: msg });
    return true;
  }

  // ==================== 3. SALAS EM GRUPO (GROUP CHAT COM VÁRIAS IAs JUNTAS!) ====================
  if (['salachar', 'salafalar', 'salalista', 'salaparar'].includes(cmd)) {
    const salasDb = loadDB('cai_salas_v25', {});
    if (!salasDb[from]) salasDb[from] = {};

    if (cmd === 'salalista') {
      const lista = Object.values(salasDb[from]);
      const txt = lista.length
        ? lista.map((s, i) => `${i + 1}. 👥 *${s.nome}* (\`${s.id}\`) — Personagens: ${s.chars.join(', ')}`).join('\n')
        : '◈ Nenhuma sala c.ai ativa neste grupo! Crie com *!salachar criar SalaTeste | luka, gojo | Baile*!';
      await sock.sendMessage(from, { text: decorarNatal('👥 Salas Character.AI do Grupo', txt) }, { quoted: msg });
      return true;
    }

    if (cmd === 'salaparar') {
      salasDb[from] = {};
      saveDB('cai_salas_v25', salasDb);
      await sock.sendMessage(from, { text: decorarNatal('Salas Encerradas', '✦ Todas as salas c.ai deste grupo foram fechadas.') }, { quoted: msg });
      return true;
    }

    if (cmd === 'salafalar') {
      const salas = Object.values(salasDb[from]);
      if (!salas.length) {
        await sock.sendMessage(from, { text: decorarNatal('Sala c.ai', 'Crie uma sala primeiro: *!salachar criar Cafeteria | luka, gojo | Conversa de tarde*') }, { quoted: msg });
        return true;
      }
      const salaAtiva = salas[salas.length - 1];
      if (!textoArg) { await sock.sendMessage(from, { text: decorarNatal('Falar na Sala', 'Digite sua mensagem! Ex: *!salafalar E aí pessoal, qual o plano hoje?*') }, { quoted: msg }); return true; }
      await executarTurnoSalaCAI(sock, from, msg, sender, nomeUser, salaAtiva.id, textoArg);
      return true;
    }

    const sub = (args[0] || '').toLowerCase();
    const resto = args.slice(1).join(' ').trim();
    if (sub === 'criar') {
      const [nomeSala, charsRaw, cenario] = resto.split('|').map(x => x.trim());
      if (!nomeSala || !charsRaw) {
        await sock.sendMessage(from, { text: decorarNatal('Criar Sala em Grupo c.ai', 'Use: *!salachar criar NomeDaSala | char1, char2 | Cenário (opcional)*\n› Ex: *!salachar criar Noite de Jogos | luka, gojo, amiga | Competição de videogame*') }, { quoted: msg });
        return true;
      }
      const charsIds = charsRaw.split(/[,;]+/).map(x => acharChar(x.trim())?.id).filter(Boolean).slice(0, 3);
      if (charsIds.length < 1) {
        await sock.sendMessage(from, { text: decorarNatal('Personagens Inválidos', '◈ Nenhum dos personagens informados foi encontrado! Veja os nomes em *!listachars*.') }, { quoted: msg });
        return true;
      }
      const sid = normId(nomeSala) || `sala${Date.now()}`;
      salasDb[from][sid] = { id: sid, nome: nomeSala.slice(0, 32), chars: charsIds, cenario: (cenario || 'Encontro em grupo').slice(0, 120), criadaPor: nomeUser };
      saveDB('cai_salas_v25', salasDb);
      await sock.sendMessage(from, {
        text: decorarNatal(`👥 Sala c.ai Criada · ${nomeSala}`, `🎭 *Personagens na sala:* ${charsIds.map(id => acharChar(id)?.nome || id).join(', ')}\n🌌 *Cenário:* ${salasDb[from][sid].cenario}\n\n› Fale com todos usando *!salafalar <sua mensagem>* (depois basta responder as mensagens deles)!`)
      }, { quoted: msg });
      return true;
    }

    if (sub === 'falar' && resto) {
      const salas = Object.values(salasDb[from]);
      if (salas.length) {
        await executarTurnoSalaCAI(sock, from, msg, sender, nomeUser, salas[salas.length - 1].id, resto);
        return true;
      }
    }

    await sock.sendMessage(from, { text: decorarNatal('Salas c.ai em Grupo', 'Use *!salachar criar Nome | luka, gojo | Cenário* e depois *!salafalar <mensagem>*!') }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = {
  handleCharacterAIV25,
  detectarRespostaDiretaCharacterAI,
  ALL_CAI_V25_COMMANDS
};
