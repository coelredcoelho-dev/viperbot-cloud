const path = require('path');
const dbData = require('../data/kwamis_db.json');
const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, montarPlacaSimih, estilizarBoldItalic, escolher } = require('../utils/natal');
const { gerarCardKwami } = require('../utils/graphics');
const { enviarComMidiaKwami } = require('../utils/kwamiMedia');
const { montarFalaKwamiComIA } = require('./identidadeMiraculous');
const { getEmojiKwami } = require('../utils/viperKwamiBrainV49');
const { enviarGifOuImagem } = require('../utils/gifHelper');

const GIF_KWAMI = path.join(__dirname, '..', 'assets', 'gifs', 'kwami_magia.gif');

const kwamiInfoMap = new Map(dbData.kwamis.map(k => [k.id, k]));
const espMap = new Map(dbData.especificos.map(x => [x.cmd, x]));
const comMap = new Map(dbData.comidas.map(x => [x.cmd, x]));
const pocMap = new Map(dbData.pocoes.map(x => [x.cmd, x]));
const acaoMap = new Map(dbData.acoes.map(x => [x.cmd, x]));

const ALL_KWAMI_COMMANDS = [
  ...espMap.keys(), ...comMap.keys(), ...pocMap.keys(), ...acaoMap.keys(),
  'falarluka', 'simihkwami', 'kwamisimih'
];

function getEstadoKwami(db, userId, pushName) {
  if (!db[userId]) {
    db[userId] = {
      portador: pushName,
      kwamiId: 'tikki',
      segundoKwamiId: null,
      energia: 100,
      vinculo: 50,
      fome: 85,
      transformado: false,
      pocaoAtiva: 'Nenhuma',
      contagemPoder: null
    };
  }
  db[userId].portador = pushName;
  return db[userId];
}

async function handleKwami(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_KWAMI_COMMANDS.includes(cmd)) return false;

  const db = loadDB('kwamis_users', {});
  const st = getEstadoKwami(db, sender, pushName);
  let kw = kwamiInfoMap.get(st.kwamiId) || dbData.kwamis[0];


  if (cmd === 'falarluka') {
    const { chamarLLMReal } = require('../utils/kwamiAI');
    const frasePedido = args.join(' ').trim() || `Oi Luka, me dá uma palavra calma hoje!`;
    const sysLuka = 'Você é Luka Couffaine (Miraculous Ladybug): músico sereno, empático, profundo e observador. Responda em 2 frases naturais em português do Brasil sem clichês.';
    const falaLukaIA = (await chamarLLMReal(sysLuka, [], `${pushName}: ${frasePedido}`))
      || `Ei, ${pushName}... escuta o ritmo do que você tá sentindo antes de apressar o próximo acorde.`;
    const placaLuka = montarPlacaSimih({
      cabecalho: `🎸 *${estilizarBoldItalic('Luka Couffaine')}* 🎶`,
      citacao: `Cada coração tem sua própria melodia`,
      simbolosLinha: `🎸 🎶 ❄️ 🐍`,
      acao: `Luka apoia a guitarra no colo e olha para ${pushName} com atenção serena`,
      fala: falaLukaIA,
      posFala: `Luka dedilha um acorde suave deixando a nota ecoar pelo convés`,
      pensamento: `Cada conversa tem a sua própria música`
    });
    await sock.sendMessage(from, { text: placaLuka }, { quoted: msg });
    return true;
  }

  if (cmd === 'simihkwami' || cmd === 'kwamisimih') {
    const alvo = escolher(dbData.kwamis);
    const { placa } = await montarFalaKwamiComIA(sender, pushName, args.join(' '), alvo.id, from);
    await enviarComMidiaKwami(sock, from, msg, alvo.id, placa);
    return true;
  }

  // 1. COMANDOS ESPECIFICOS DE CADA UM DOS 20 KWAMIS (80 cmds)
  if (espMap.has(cmd)) {
    const item = espMap.get(cmd);
    const alvo = kwamiInfoMap.get(item.kwamiId);
    if (item.tipo === 'escolher') {
      st.kwamiId = alvo.id;
      st.transformado = false;
      saveDB('kwamis_users', db);
      const card = await gerarCardKwami(alvo, st);
      await enviarComMidiaKwami(sock, from, msg, alvo.id, decorarNatal(
        `Kwami Conectado · ${alvo.nome}`,
        `◈ *Miraculous:* ${alvo.miraculous}\n✦ *Conceito:* ${alvo.conceito}\n◈ *Comida Favorita:* ${alvo.comida}\n⚡ *Poder:* ${alvo.poder}\n✦ *Transformar:* "${alvo.frase}"\n◈ *Destransformar:* "${alvo.fraseDes || alvo.nome + ', desligar!'}"`
      ), card);
      return true;
    }
    if (item.tipo === 'falar') {
      await sock.sendMessage(from, { react: { text: getEmojiKwami(alvo.id), key: msg.key } }).catch(() => {});
      const { placa } = await montarFalaKwamiComIA(sender, pushName, args.join(' '), alvo.id, from);
      await enviarComMidiaKwami(sock, from, msg, alvo.id, placa);
      return true;
    }
    if (item.tipo === 'lore') {
      await sock.sendMessage(from, {
        text: decorarNatal(
          `📜 HISTÓRIA ANCESTRAL DE ${alvo.nome.toUpperCase()}`,
          `✨ *${alvo.nome}* é uma criatura abstrata cósmica nascida no instante em que o conceito de *${alvo.conceito}* surgiu no universo.\n\n` +
          `Há milênios, um mago criou a joia do *Miraculous de ${alvo.miraculous}* para permitir que humanos pudessem interagir com ${alvo.nome} e canalizar o poder de *${alvo.poder}*.\n\n` +
          `🍪 Sua comida favorita para recuperar a energia após transformações é *${alvo.comida}*.`
        )
      }, { quoted: msg });
      return true;
    }
    if (item.tipo === 'poder') {
      st.energia = Math.max(0, st.energia - 25);
      st.vinculo = Math.min(100, st.vinculo + 8);
      saveDB('kwamis_users', db);
      await enviarComMidiaKwami(sock, from, msg, kw.id, decorarNatal(
        `⚡ PODER ATIVADO: ${alvo.poder.toUpperCase()}`,
        `🦋 *${pushName}* invocou a magia de *${alvo.nome}* (${alvo.miraculous})!\n✨ *${alvo.frase}*\n🔋 Energia restante: ${st.energia}% | ❤️ Vínculo: ${st.vinculo}%`
      ));
      return true;
    }
  }

  // 2. COMIDAS DE KWAMI (25 cmds — com reação REAL por IA do Kwami + controle 1x/dia!)
  if (comMap.has(cmd)) {
    const c = comMap.get(cmd);
    st.energia = Math.min(100, (st.energia || 80) + c.energia);
    st.fome = 0;
    st.saciedade = 100;
    st.alimentadoNoDia = new Date().toISOString().slice(0, 10);
    st.vinculo = Math.min(100, (st.vinculo || 55) + 5);
    saveDB('kwamis_users', db);
    const { placa } = await montarFalaKwamiComIA(sender, pushName, `Toma esse lanche de ${c.nome} que eu trouxe pra você!`, kw.id, from);
    await enviarComMidiaKwami(sock, from, msg, kw.id, placa);
    return true;
  }

  // 3. POCOES ELEMENTAIS (15 cmds)
  if (pocMap.has(cmd)) {
    const p = pocMap.get(cmd);
    st.pocaoAtiva = p.forma;
    st.energia = Math.min(100, st.energia + 20);
    saveDB('kwamis_users', db);
    await sock.sendMessage(from, {
      text: decorarNatal(`🧪 POÇÃO ATIVADA: ${p.nome}`, `✨ *${kw.nome}* absorveu o macaron mágico e desbloqueou a forma *${p.forma}*!\n🎄 Traje natalino adaptado para qualquer ambiente!`)
    }, { quoted: msg });
    return true;
  }

  // 4. ACOES GERAIS (80 cmds)
  if (acaoMap.has(cmd)) {
    const acao = acaoMap.get(cmd);
    if (cmd === 'meukwami' || cmd === 'kwamistatus' || cmd === 'kwamifoto') {
      const card = await gerarCardKwami(kw, st);
      await enviarComMidiaKwami(sock, from, msg, kw.id, decorarNatal(
        `Meu Kwami · ${kw.nome}`,
        `✦ *Portador:* ${pushName}\n◈ *Miraculous:* ${kw.miraculous} (${kw.conceito})\n⚡ *Status:* ${st.transformado ? 'Transformado ✦' : 'Em Repouso'}\n◈ *Poção Ativa:* ${st.pocaoAtiva}\n◈ *Fusão:* ${st.segundoKwamiId ? kwamiInfoMap.get(st.segundoKwamiId)?.nome : 'Nenhuma'}`
      ), card);
      return true;
    }
    if (cmd === 'kwamitransformar') {
      if (st.energia < 15) {
        await sock.sendMessage(from, { text: decorarNatal('⚠️ KWAMI SEM ENERGIA', `🍪 *${kw.nome}* está cansado! Dê *${kw.comida}* (!kwamialimentar) antes de se transformar!`) }, { quoted: msg });
        return true;
      }
      st.transformado = true;
      st.energia = Math.max(0, st.energia - 20);
      st.vinculo = Math.min(100, st.vinculo + 6);
      saveDB('kwamis_users', db);
      await enviarComMidiaKwami(sock, from, msg, kw.id, decorarNatal(`✨ TRANSFORMAÇÃO!`, `🗣️ *"${kw.frase}"*\n\n🌟 *${pushName}* se transformou com o Miraculous de *${kw.miraculous}*! Poder *${kw.poder}* pronto para ação!`));
      return true;
    }
    if (cmd === 'kwamidestransformar') {
      st.transformado = false;
      saveDB('kwamis_users', db);
      await sock.sendMessage(from, { text: decorarNatal('🌟 DESTRANSFORMAÇÃO', `🦋 *${kw.nome}* saiu da joia cansadinho pedindo *${kw.comida}*!`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'kwamiunificar') {
      const nome2 = (args[0] || '').toLowerCase();
      const kw2 = kwamiInfoMap.get(nome2) || escolher(dbData.kwamis.filter(x => x.id !== kw.id));
      st.segundoKwamiId = kw2.id;
      st.transformado = true;
      st.energia = Math.max(0, st.energia - 30);
      saveDB('kwamis_users', db);
      await enviarComMidiaKwami(sock, from, msg, kw.id, decorarNatal(
        `⚡ UNIFICAÇÃO DE MIRACULOUS!`,
        `🗣️ *"${kw.nome}, ${kw2.nome}, UNIFICAR!"*\n\n🔥 *${pushName}* fundiu os poderes de *${kw.miraculous}* (${kw.poder}) + *${kw2.miraculous}* (${kw2.poder})!`
      ));
      return true;
    }
    if (cmd === 'kwamiseparar') {
      st.segundoKwamiId = null;
      saveDB('kwamis_users', db);
    }
    if (cmd === 'kwamialimentar' || cmd === 'kwamirecarregar' || cmd === 'kwamidescansar') {
      st.energia = 100; st.fome = 100;
      saveDB('kwamis_users', db);
    }
    if (cmd === 'kwamicaixa') {
      const lista = dbData.kwamis.map(x => `• *${x.nome}* (${x.miraculous}) → *!kwami${x.id}*`).join('\n');
      await sock.sendMessage(from, { text: decorarNatal('🏮 CAIXA DOS MIRACULOUS (20 KWAMIS)', lista) }, { quoted: msg });
      return true;
    }
    if (cmd === 'kwamisorteio') {
      const sort = escolher(dbData.kwamis);
      st.kwamiId = sort.id;
      saveDB('kwamis_users', db);
      const card = await gerarCardKwami(sort, st);
      await sock.sendMessage(from, { image: card, caption: decorarNatal('🎲 DESTINO ESCOLHEU SEU KWAMI!', `🦋 *${sort.nome}* (${sort.miraculous}) escolheu *${pushName}*!`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'kwamiranking') {
      const entries = Object.entries(db).sort((a, b) => b[1].vinculo - a[1].vinculo).slice(0, 10);
      const mentions = entries.map(([id]) => id);
      const txt = entries.map(([id, u], i) => `${i + 1}º ✦ @${id.split('@')[0]} (${kwamiInfoMap.get(u.kwamiId)?.nome || 'Tikki'}) — Vínculo ${u.vinculo}%`).join('\n');
      await sock.sendMessage(from, { text: decorarNatal('Ranking de Vínculo Kwami', txt || 'Nenhum portador ainda!'), mentions }, { quoted: msg });
      return true;
    }

    st.vinculo = Math.min(100, (st.vinculo || 55) + 3);
    saveDB('kwamis_users', db);
    const extraTxt = args.join(' ').trim();
    const promptAcao = extraTxt ? `${acao.nome}: ${extraTxt}` : `Estou fazendo a interação "${acao.nome}" com você agora!`;
    const { placa } = await montarFalaKwamiComIA(sender, pushName, promptAcao, kw.id, from);
    await enviarComMidiaKwami(sock, from, msg, kw.id, placa);
    return true;
  }

  return false;
}

module.exports = { handleKwami, ALL_KWAMI_COMMANDS };
