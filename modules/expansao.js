const expData = require('../data/expansao_500.json');
const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');

const CMD_MAP = new Map();
const EXP_BY_CAT = {};

for (const [cat, lista] of Object.entries(expData)) {
  EXP_BY_CAT[cat] = [];
  for (const [cmdRaw, titulo, payload] of lista) {
    const cmd = cmdRaw.toLowerCase();
    EXP_BY_CAT[cat].push(cmd);
    CMD_MAP.set(cmd, { cat, titulo, payload });
  }
}

function vigenere(texto, chave = 'VIPER', dec = false) {
  let k = 0;
  return texto.replace(/[a-zA-Z]/g, ch => {
    const base = ch <= 'Z' ? 65 : 97;
    const shift = (chave.toUpperCase().charCodeAt(k++ % chave.length) - 65) * (dec ? -1 : 1);
    return String.fromCharCode(((ch.charCodeAt(0) - base + shift + 26) % 26) + base);
  });
}

function paraRomano(num) {
  const n = Math.max(1, Math.min(3999, parseInt(num, 10) || 2026));
  const vals = [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];
  let rem = n, out = '';
  for (const [v, s] of vals) { while (rem >= v) { out += s; rem -= v; } }
  return out;
}

async function handleExpansao(cmd, ctx) {
  if (!CMD_MAP.has(cmd)) return false;
  const { sock, from, msg, sender, pushName, args } = ctx;
  const { titulo, payload } = CMD_MAP.get(cmd);
  const textoArg = args.join(' ').trim();

  const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
    || msg.message?.extendedTextMessage?.contextInfo?.participant;
  const alvo = textoArg.replace(/@\d+/g, '').trim() || (mentioned ? `@${mentioned.split('@')[0]}` : 'alguém especial');
  const mentions = mentioned ? [mentioned] : undefined;

  let resp = payload;

  // Dinâmicos especiais
  if (payload.startsWith('RANDOM_D20_')) {
    const d = Math.floor(Math.random() * 20) + 1;
    resp = `◈ *${pushName}* rolou *1d20* e tirou: *${d}*! ${d === 20 ? '★ Crítico!' : d >= 12 ? '✦ Sucesso!' : '✕ Falha narrativa!'}`;
  } else if (payload === 'RANDOM_D2') resp = `◈ Resultado (1d2): *${Math.floor(Math.random() * 2) + 1}*`;
  else if (payload === 'RANDOM_D3') resp = `◈ Resultado (1d3): *${Math.floor(Math.random() * 3) + 1}*`;
  else if (payload === 'RANDOM_D6') resp = `◈ Dado (1–6): *${Math.floor(Math.random() * 6) + 1}*`;
  else if (payload === 'RANDOM_2D6') { const a = Math.floor(Math.random()*6)+1, b = Math.floor(Math.random()*6)+1; resp = `◈ 2d6: [${a}] + [${b}] = *${a+b}*`; }
  else if (payload === 'RANDOM_3D6') { const a = Math.floor(Math.random()*6)+1, b = Math.floor(Math.random()*6)+1, c = Math.floor(Math.random()*6)+1; resp = `◈ 3d6: [${a}] + [${b}] + [${c}] = *${a+b+c}*`; }
  else if (payload === 'RANDOM_ADV') { const a = Math.floor(Math.random()*20)+1, b = Math.floor(Math.random()*20)+1; resp = `◈ Vantagem (2d20): [${a}, ${b}] → Vale o maior: *${Math.max(a,b)}*!`; }
  else if (payload === 'RANDOM_D20_JOGO') resp = `◈ Dado d20: *${Math.floor(Math.random() * 20) + 1}*`;
  else if (payload === 'RANDOM_100') resp = `◈ Número sorteado (1–100): *${Math.floor(Math.random() * 100) + 1}*`;
  else if (payload === 'RANDOM_OBJETO_RPG') resp = `◈ Objeto encontrado: *${escolher(['Chave Antiga', 'Relógio Parado', 'Diário Codificado', 'Cristal Azul', 'Lanterna de Bolso', 'Palheta Prateada'])}*`;
  else if (payload === 'RANDOM_MOTIVACAO_RPG') resp = `◈ Motivação: *${escolher(['Proteger um segredo de família', 'Encontrar um aliado desaparecido', 'Desvendar um mistério antigo', 'Provar seu valor sem revelar sua identidade'])}*`;
  else if (payload === 'VIGENERE_ENC') resp = `✦ \`${vigenere(textoArg || 'Tempo Ressonado', 'VIPER', false)}\``;
  else if (payload === 'VIGENERE_DEC') resp = `✦ \`${vigenere(textoArg || 'Omqdf Mjgkfcixc', 'VIPER', true)}\``;
  else if (payload === 'POLIBIO_ENC') resp = `✦ Grade 5×5 (I=J): use *!a1z26 ${textoArg || 'segredo'}* para cifragem numérica rápida!`;
  else if (payload === 'QWERTY_ENC') { const a='abcdefghijklmnopqrstuvwxyz', q='qwertyuiopasdfghjklzxcvbnm'; resp = `✦ \`${(textoArg||'viper').toLowerCase().split('').map(c=>a.includes(c)?q[a.indexOf(c)]:c).join('')}\``; }
  else if (payload === 'COUNT_VOWELS') { const t=textoArg||pushName; const v=(t.match(/[aeiouáéíóúâêôãõ]/gi)||[]).length; resp = `◈ *"${t}"* tem *${v} vogais* e *${t.replace(/[^a-zÀ-ÿ]/gi,'').length - v} consoantes*.`; }
  else if (payload === 'SHUFFLE_WORD') { const t=(textoArg||'VIPERBOT').split('').sort(()=>Math.random()-0.5).join(''); resp = `✦ Palavra embaralhada: \`${t}\``; }
  else if (payload === 'HASH_SIMPLE') { let h=0; for (const c of (textoArg||pushName)) h=((h<<5)-h+c.charCodeAt(0))|0; resp = `◈ Assinatura: \`0x${(h>>>0).toString(16).toUpperCase().padStart(8,'0')}\``; }
  else if (payload === 'SYM_CIPHER') { const map={a:'✦',e:'◈',i:'✧',o:'∞',u:'❄'}; resp = `✦ ${(textoArg||'segredo').toLowerCase().replace(/[aeiou]/g,c=>map[c]||c)}`; }
  else if (payload === 'SYM_DECIPHER') { const map={'✦':'a','◈':'e','✧':'i','∞':'o','❄':'u'}; resp = `✦ ${(textoArg||'s◈gr◈d∞').replace(/[✦◈✧∞❄]/g,c=>map[c]||c)}`; }
  else if (payload === 'RANDOM_PIN6') resp = `◈ Código secreto de 6 dígitos: \`${Math.floor(100000 + Math.random() * 900000)}\``;
  else if (payload === 'REVERSE_WORDS') resp = `✦ ${(textoArg||'ViperBot Tempo Ressonado').split(' ').reverse().join(' ')}`;
  else if (payload === 'ACROSTIC') resp = `✦ Acróstico extraído: *${(textoArg||'Viper Tempo Ressonado').split(/\s+/).filter(Boolean).map(w=>w[0].toUpperCase()).join('')}*`;
  else if (payload === 'FREQ_LETTERS') { const t=(textoArg||pushName).toLowerCase().replace(/[^a-z]/g,''); const c={}; for(const ch of t) c[ch]=(c[ch]||0)+1; const top=Object.entries(c).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([k,v])=>`${k.toUpperCase()}:${v}`).join(' · '); resp=`◈ Top letras: *${top||'vazio'}*`; }
  else if (payload === 'RANDOM_PAPEL_CD') resp = `◈ Papel sorteado: *${escolher(['Assassino','Detetive','Anjo / Médico','Bruxa','Bobo da Corte','Prefeito','Espião','Guardião do Tempo','Juiz','Vidente'])}*`;
  else if (payload === 'RANDOM_GENERO_MUS') resp = `♪ Gênero sorteado: *${escolher(['Rock Alternativo','Indie Pop','Lo-Fi','Jazz','MPB','Synthwave','Acústico','Eletrônica'])}*`;
  else if (payload === 'RANDOM_BPM') resp = `♪ Tempo sorteado: *${Math.floor(Math.random() * 90) + 75} BPM*`;
  else if (payload === 'RANDOM_TOM') resp = `♪ Tom sorteado: *${escolher(['C','D','E','F','G','A','Am','Em','Dm','Bm','F#m'])}*`;
  else if (payload === 'RANDOM_BANDA_NOME') resp = `🎸 Ideia de banda: *${escolher(['Ecos da Meia-Noite','Vipera Sonora','Neve Elétrica','Segunda Nota','Sinfonia do Sena','Estrelas de Vidro'])}*`;
  else if (payload === 'PAR_IMPAR') { const n=Math.floor(Math.random()*10)+1; resp = `◈ Saiu *${n}* — deu *${n%2===0?'PAR':'ÍMPAR'}*!`; }
  else if (payload === 'RANDOM_NAVAL') resp = `◈ Tiro em *${escolher(['A3','B5','C2','D4','E1'])}*: *${escolher(['ÁGUA!','ACERTOU UM DESTRÓIER! ★','AFUNDOU O SUBMARINO! ♛'])}*`;
  else if (payload === 'RANDOM_MINA') resp = `◈ Casa aberta: ${Math.random()>0.25 ? '✦ Seguro! (Número próximo: ' + (Math.floor(Math.random()*3)+1) + ')' : '✕ BOOM! Pisou na mina!'}`;
  else if (payload === 'RANDOM_21') { const p=Math.floor(Math.random()*11)+12; resp = `◈ Suas cartas somam *${p}*! ${p===21?'♛ BLACKJACK!':p>21?'✕ Estourou!':'✦ Boa mão!'}`; }
  else if (payload === 'RANDOM_CARTA') resp = `◈ Carta puxada: *${escolher(['A','2','3','4','5','6','7','8','9','10','J','Q','K'])} de ${escolher(['♠ Espadas','♥ Copas','♦ Ouros','♣ Paus'])}*`;
  else if (payload === 'RANDOM_DOMINO') resp = `◈ Peça sorteada: *[ ${Math.floor(Math.random()*7)} │ ${Math.floor(Math.random()*7)} ]*`;
  else if (payload === 'RANDOM_STOP') resp = `◈ Letra do Stop: *${escolher(['A','B','C','D','E','F','G','L','M','P','R','S','T'])}* — Valendo: Nome · Animal · Comida · Cidade · Filme!`;
  else if (payload === 'RANDOM_EUNUNCA') resp = `◈ *Eu Nunca:* ${escolher(['Eu nunca virei a noite jogando!','Eu nunca mandei mensagem no grupo errado!','Eu nunca fingi que não vi uma notificação!','Eu nunca cantei alto achando que estava sozinho!'])}`;
  else if (payload === 'RANDOM_PREFERIRIA') resp = `◈ *Você Preferiria:* ${escolher(['Poder voltar 5 minutos no tempo OU prever 5 minutos do futuro?','Morar em Paris nevado OU em Tóquio iluminado?','Falar todos os idiomas OU tocar todos os instrumentos perfeitamente?'])}`;
  else if (payload === 'RANDOM_OQUEFARIA') resp = `◈ *O Que Você Faria* se acordasse amanhã com um Kwami flutuando no seu quarto?`;
  else if (payload === 'RANDOM_CACA_EMOJI') resp = `◈ Ache o diferente:\n✦ ✦ ✦ ✦ ✦ ✦\n✦ ✦ ✦ ✧ ✦ ✦\n✦ ✦ ✦ ✦ ✦ ✦`;
  else if (payload === 'RANDOM_CONTA') { const a=Math.floor(Math.random()*40)+10, b=Math.floor(Math.random()*40)+10; resp = `◈ Rápido! Quanto é *${a} + ${b}*?`; }
  else if (payload === 'RANDOM_MULT') { const a=Math.floor(Math.random()*9)+3, b=Math.floor(Math.random()*9)+3; resp = `◈ Rápido! Quanto é *${a} × ${b}*?`; }
  else if (payload === 'RANDOM_SEQ') resp = `◈ Descubra o próximo: *3, 6, 12, 24, ...*`;
  else if (payload === 'RANDOM_CAP_QUIZ') resp = `◈ Qual é a capital de *${escolher(['Japão','França','Canadá','Itália','Portugal','Suíça'])}*?`;
  else if (payload === 'RANDOM_CORRIDA') resp = `◈ Corrida concluída! Vencedor: *${escolher(['Carro Vermelho','Carro Azul','Carro Prata','Carro Dourado'])}*!`;
  else if (payload === 'RANDOM_CAVALO') resp = `◈ Cavalo campeão: *${escolher(['Relâmpago','Trovão','Estrela','Vento Sul'])}*!`;
  else if (payload === 'RANDOM_PESCA') resp = `◈ Você pescou: *${escolher(['Peixe Dourado ★','Salmão Gigante','Bota Velha (ops!)','Baú Afundado ♛','Estrela-do-Mar'])}*!`;
  else if (payload === 'RANDOM_ALVO') resp = `◈ Pontuação no alvo: *${Math.floor(Math.random()*10)+1}/10*!`;
  else if (payload === 'RANDOM_BOLICHE') { const pin=Math.floor(Math.random()*11); resp = `◈ Derrubou *${pin}/10 pinos*! ${pin===10?'★ STRIKE!':''}`; }
  else if (payload === 'RANDOM_BASQUETE') resp = Math.random()>0.45 ? '★ *CHUÁ!* Cesta perfeita de 3 pontos!' : '◈ Bateu no aro e saiu — tenta de novo!';
  else if (payload === 'RANDOM_SINUCA') resp = Math.random()>0.4 ? '✦ Bola encaçapada com efeito perfeito!' : '◈ Quase caiu na caçapa do canto!';
  else if (payload === 'RANDOM_BOXE') resp = `◈ Força do golpe: *${Math.floor(Math.random()*650)+250} pontos*!`;
  else if (payload === 'RANDOM_ARCO') resp = `◈ A flecha acertou a *${escolher(['Mosca (Centro!) ★','Anel Dourado','Anel Externo'])}*!`;
  else if (payload === 'RANDOM_TESOURO') resp = `◈ Você cavou e encontrou: *${escolher(['Moedas Antigas','Mapa Secreto','Cristal Azul','Areia... tente outro ponto!'])}*`;
  else if (payload === 'RANDOM_BAU') resp = `★ Dentro do baú: *${escolher(['Coroa de Gelo','Chave Mestra','Guitarra Rara','Poção de Sorte'])}*!`;
  else if (payload === 'RANDOM_BALAO') resp = Math.random()>0.25 ? '✦ *CLIQUE!* O balão não estourou — você escapou!' : '❄ *SPLASH!* O balão estourou bem na sua cabeça!';
  else if (payload === 'RANDOM_PPTLS') resp = `◈ O bot jogou: *${escolher(['Pedra','Papel','Tesoura','Lagarto','Spock'])}*!`;
  else if (payload === 'RANDOM_JENGA') resp = Math.random()>0.22 ? '✦ Bloco retirado com mão firme! A torre continua de pé!' : '✕ *CRASH!* A torre desabou inteira!';
  else if (payload === 'RANDOM_COR_JOGO') resp = `◈ A cor secreta era: *${escolher(['Azul','Vermelho','Verde','Roxo','Dourado','Turquesa'])}*!`;
  else if (payload === 'COUNT_WORDS') resp = `◈ *"${textoArg||pushName}"* → *${(textoArg||pushName).split(/\s+/).filter(Boolean).length} palavras* e *${(textoArg||pushName).length} caracteres*.`;
  else if (payload === 'TO_UPPER') resp = `✦ ${(textoArg||'ViperBot').toUpperCase()}`;
  else if (payload === 'TO_LOWER') resp = `✦ ${(textoArg||'ViperBot').toLowerCase()}`;
  else if (payload === 'TO_TITLE') resp = `✦ ${(textoArg||'viper bot natal').replace(/\b\w/g, l => l.toUpperCase())}`;
  else if (payload === 'TRIM_SPACES') resp = `✦ ${(textoArg||'texto   limpo').replace(/\s+/g, ' ').trim()}`;
  else if (payload === 'CONV_KM') { const v=parseFloat(args[0])||10; resp = `◈ ${v} km = *${(v*0.621371).toFixed(2)} milhas*`; }
  else if (payload === 'CONV_C') { const v=parseFloat(args[0])||25; resp = `◈ ${v}°C = *${(v*9/5+32).toFixed(1)}°F*`; }
  else if (payload === 'CONV_F') { const v=parseFloat(args[0])||77; resp = `◈ ${v}°F = *${((v-32)*5/9).toFixed(1)}°C*`; }
  else if (payload === 'CONV_M') { const v=parseFloat(args[0])||2; resp = `◈ ${v} m = *${(v*3.28084).toFixed(2)} pés*`; }
  else if (payload === 'CONV_KG') { const v=parseFloat(args[0])||60; resp = `◈ ${v} kg = *${(v*2.20462).toFixed(2)} libras*`; }
  else if (payload === 'CALC_IMC') {
    const peso = parseFloat(args[0]), alt = parseFloat(args[1]);
    if (!peso || !alt) resp = '◈ Use: *!imc <peso> <altura>* (ex: *!imc 60 1.65*)';
    else { const h = alt > 3 ? alt / 100 : alt; const imc = (peso / (h * h)).toFixed(1); resp = `◈ Seu IMC: *${imc}*`; }
  }
  else if (payload === 'CALC_SQRT') { const v=parseFloat(args[0])||144; resp = `◈ √${v} = *${Math.sqrt(v).toFixed(4).replace(/\.?0+$/,'')}*`; }
  else if (payload === 'CALC_POW') { const a=parseFloat(args[0])||2, b=parseFloat(args[1])||8; resp = `◈ ${a}^${b} = *${Math.pow(a,b)}*`; }
  else if (payload === 'CALC_FACT') { const n=Math.min(18, Math.max(0, parseInt(args[0],10)||5)); let f=1; for(let i=2;i<=n;i++) f*=i; resp = `◈ ${n}! = *${f}*`; }
  else if (payload === 'CALC_PRIME') { const n=parseInt(args[0],10)||17; let p=n>1; for(let i=2;i*i<=n;i++) if(n%i===0){p=false;break;} resp = `◈ O número *${n}* ${p?'É PRIMO ★':'NÃO é primo'}.`; }
  else if (payload === 'CALC_ROMAN') resp = `◈ ${args[0]||2026} em romanos: *${paraRomano(args[0]||2026)}*`;
  else if (payload === 'DAY_OF_YEAR') { const d=new Date(); const start=new Date(d.getFullYear(),0,0); resp = `◈ Hoje é o dia *#${Math.floor((d-start)/86400000)}* do ano!`; }
  else if (payload === 'WEEKDAY') { const dias=['Domingo','Segunda-feira','Terça-feira','Quarta-feira','Quinta-feira','Sexta-feira','Sábado']; resp = `◈ Hoje é *${dias[new Date().getDay()]}*!`; }
  else if (payload === 'LEAP_YEAR') { const y=parseInt(args[0],10)||new Date().getFullYear(); const bis=(y%4===0&&y%100!==0)||y%400===0; resp = `◈ ${y} ${bis?'É ano bissexto (366 dias)':'NÃO é bissexto (365 dias)'}.`; }
  else if (payload === 'WORLD_CLOCK') {
    const now = new Date();
    const fmtTZ = tz => now.toLocaleTimeString('pt-BR', { timeZone: tz, hour: '2-digit', minute: '2-digit' });
    resp = `◈ *Rio de Janeiro:* ${fmtTZ('America/Sao_Paulo')}\n◈ *Paris:* ${fmtTZ('Europe/Paris')}\n◈ *Nova York:* ${fmtTZ('America/New_York')}\n◈ *Tóquio:* ${fmtTZ('Asia/Tokyo')}`;
  }
  else if (payload === 'SAVE_NOTE' || payload === 'LIST_NOTES' || payload === 'CLEAR_NOTES') {
    const notes = loadDB('lembretes_db', {});
    if (!notes[sender]) notes[sender] = [];
    if (payload === 'SAVE_NOTE') {
      if (!textoArg) resp = '◈ Escreva o lembrete! Ex: *!lembrete Estudar história amanhã*';
      else { notes[sender].push(textoArg.slice(0, 120)); saveDB('lembretes_db', notes); resp = `✦ Lembrete salvo! (${notes[sender].length} no total)`; }
    } else if (payload === 'LIST_NOTES') {
      resp = notes[sender].length ? notes[sender].map((n,i)=>`${i+1}. ${n}`).join('\n') : 'Você não tem lembretes salvos.';
    } else {
      notes[sender] = []; saveDB('lembretes_db', notes); resp = '◈ Todos os seus lembretes foram apagados!';
    }
  }
  else if (payload === 'RANDOM_AMIZADE') resp = `✦ Nível de amizade entre *${pushName}* e *${alvo}*: *${Math.floor(Math.random()*26)+75}%*!`;
  else if (payload === 'RANDOM_SINTONIA') resp = `✧ Sintonia de *${pushName}* & *${alvo}*: *${Math.floor(Math.random()*31)+70}%*!`;
  else if (payload === 'RANDOM_CASAL') resp = `♡ Nota do casal *${pushName}* + *${alvo}*: *${(7 + Math.random()*3).toFixed(1)}/10*!`;
  else {
    resp = resp.replace(/\{user\}/g, pushName).replace(/\{alvo\}/g, alvo);
  }

  await sock.sendMessage(from, { text: decorarNatal(titulo, resp), mentions }, { quoted: msg });
  return true;
}

module.exports = { handleExpansao, EXP_BY_CAT, ALL_EXP_COMMANDS: [...CMD_MAP.keys()] };
