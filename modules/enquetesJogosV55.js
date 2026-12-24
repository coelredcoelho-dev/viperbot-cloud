const { loadDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');
const { resolverNomeLimpo } = require('../utils/jidResolver');
const { ensinarRespostaIA, esquecerRespostaIA } = require('../utils/viperAI');

const ALL_ENQUETES_V55_COMMANDS = [
  'eununca', 'verdade', 'desafio', 'verdadeoudesafio', 'voud',
  'voceprefere', 'oqvcprefere', 'oquevoceprefere', 'prefere',
  'ensinar', 'esquecer', 'veraprendizado'
];

const EU_NUNCA_LISTA = [
  'Eu nunca fingi que não vi uma mensagem pra não responder na hora',
  'Eu nunca ri alto em um momento super sério que não podia rir',
  'Eu nunca troquei o nome de alguém importante sem querer',
  'Eu nunca mandei mensagem no grupo errado e apaguei correndo',
  'Eu nunca fiquei acordado até de madrugada mexendo no celular dizendo "só mais 5 minutinhos"',
  'Eu nunca stalkeei alguém e curti foto antiga sem querer',
  'Eu nunca cantei música em inglês inventando completamente a letra',
  'Eu nunca falei "tô saindo de casa" ainda deitado na cama',
  'Eu nunca chorei vendo filme, série ou desenho animado',
  'Eu nunca fingi entender o que alguém disse depois de perguntar "oi?" duas vezes',
  'Eu nunca deixei o celular cair na própria cara deitado',
  'Eu nunca combinei de dormir cedo e fui dormir 3h da manhã',
  'Eu nunca gravei áudio gigante de 4 minutos contando uma fofoca',
  'Eu nunca ri de uma piada que eu nem tinha entendido',
  'Eu nunca esqueci o que ia falar no meio da frase',
  'Eu nunca abri a geladeira 5 vezes esperando aparecer comida nova',
  'Eu nunca falei sozinho treinando uma conversa que nunca aconteceu',
  'Eu nunca disse "amanhã eu começo" e adiei por uma semana inteira',
  'Eu nunca perdi o celular estando com ele na própria mão',
  'Eu nunca mandei figurinha errada no meio de um papo sério',
  'Eu nunca coloquei o alarme e desliguei dormindo sem lembrar',
  'Eu nunca respondi "igualmente" quando o garçom disse "bom apetite"',
  'Eu nunca me apaixonei por um personagem fictício',
  'Eu nunca fiz drama de brincadeira só pra chamar atenção dos amigos',
  'Eu nunca acenei de volta pra alguém que tava acenando pra pessoa de trás'
];

const VERDADES_ENQUETE = [
  'Qual foi o maior mico que você já pagou na frente de várias pessoas?',
  'Qual é o segredo bobo que você nunca contou aqui no grupo?',
  'Quem do grupo você escolheria primeiro pra sobreviver a um apocalipse?',
  'Qual música você ama ouvir escondido mas finge que não gosta?',
  'Qual foi a mentira mais criativa que você já inventou pra faltar algo?',
  'Se pudesse voltar 1 dia no tempo (Segunda Chance!), qual dia repetiria?',
  'Qual é a mania mais estranha que você tem em casa?',
  'Quem foi seu primeiro crush de filme, série ou desenho?',
  'Qual foi a última coisa que você pesquisou no Google?',
  'Qual qualidade sua você mais admira de verdade?',
  'Qual hábito seu você queria mudar em 2027?',
  'Qual é a pessoa do grupo que mais te faz rir?'
];

const DESAFIOS_ENQUETE = [
  'Mande agora a 3ª foto da sua galeria (se não for pessoal) ou descreva o que é!',
  'Fale as próximas 3 mensagens no grupo usando apenas rimas!',
  'Mande um áudio cantando 10 segundos da sua música favorita!',
  'Faça um elogio super sincero e criativo para a última pessoa que falou no chat!',
  'Mude sua foto ou recado por 10 minutos para algo engraçado escolhido pelo grupo!',
  'Escreva uma frase inteira sem usar a letra "A"!',
  'Conte uma história maluca de 2 linhas envolvendo 3 membros do grupo!',
  'Mande a figurinha mais aleatória que você tem salva nos favoritos!',
  'Mande um áudio imitando seu personagem favorito por 5 segundos!',
  'Fique 5 minutos respondendo todo mundo com educação extrema de realeza!'
];

const PREFERE_ENQUETE = [
  ['Ter o poder de voltar 5 minutos no tempo', 'Ter o poder de parar o tempo por 1 minuto'],
  ['Viajar de graça pro mundo todo', 'Ter internet infinita e celular novo todo ano'],
  ['Morar em Paris pra sempre', 'Morar numa ilha paradisíaca com amigos'],
  ['Falar todos os idiomas do mundo', 'Tocar todos os instrumentos musicais perfeitamente'],
  ['Só poder comer doce pelo resto do mês', 'Só poder comer salgado pelo resto do mês'],
  ['Saber ler mentes', 'Ficar invisível quando quiser'],
  ['Viver no universo de Minecraft', 'Viver no universo de Miraculous'],
  ['Frio com chuva e chocolate quente', 'Sol na praia com sorvete'],
  ['Nunca mais precisar dormir', 'Nunca mais sentir fome'],
  ['Ter um dragão de estimação', 'Ter um Kwami real conversando com você']
];

async function handleEnquetesJogosV55(cmd, ctx) {
  if (!ALL_ENQUETES_V55_COMMANDS.includes(cmd)) return false;

  const { sock, from, msg, sender, pushName, args } = ctx;
  const textoArg = args.join(' ').trim();
  const nome = resolverNomeLimpo(sender, pushName);
  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const qInfo = m?.extendedTextMessage?.contextInfo;
  const mentioned = qInfo?.mentionedJid?.[0] || qInfo?.participant || null;
  const alvoNome = mentioned ? resolverNomeLimpo(mentioned, 'Membro') : nome;

  // ==================== 1. AUTOAPRENDIZADO DA IA (!ensinar / !esquecer / !veraprendizado) ====================
  if (cmd === 'ensinar') {
    if (!textoArg.includes('|')) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          '🧠 Ensinar a IA Local (Autoaprendizado)',
          `Ensine qualquer pergunta e resposta nova para a IA e os Kwamis!\n\n` +
          `▸ *Para todos os Kwamis / bot:*\n  *!ensinar qual é o melhor grupo | A Yang House com certeza!*\n` +
          `▸ *Para um Kwami específico:*\n  *!ensinar sass | você gosta de chuva? | Ssss... amo o som calmo da chuva no convés!*\n\n` +
          `› Ver o que já aprendeu: *!veraprendizado* · Apagar: *!esquecer <pergunta>*`
        )
      }, { quoted: msg });
      return true;
    }
    const partes = textoArg.split('|').map(x => x.trim()).filter(Boolean);
    let kwAlvo = 'todos', perg = '', resp = '';
    if (partes.length >= 3) {
      kwAlvo = partes[0].toLowerCase().replace(/[^a-z0-9]/g, '');
      perg = partes[1];
      resp = partes.slice(2).join(' | ');
    } else {
      perg = partes[0];
      resp = partes[1] || '';
    }
    const salvo = ensinarRespostaIA(perg, resp, kwAlvo, nome);
    if (!salvo) {
      await sock.sendMessage(from, { text: decorarNatal('🧠 Ensinar IA', 'Formato inválido! Use: *!ensinar pergunta | resposta*') }, { quoted: msg });
      return true;
    }
    await sock.sendMessage(from, {
      text: decorarNatal(
        '🧠 Novo Conhecimento Aprendido!',
        `✅ Salvo no Supabase para *${salvo.kwami === 'todos' ? 'Todos os Kwamis + Bot' : salvo.kwami.toUpperCase()}*!\n` +
        `❓ *Quando perguntarem:* _"${salvo.pergunta}"_\n` +
        `💬 *Vai responder:* _"${salvo.resposta}"_`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'esquecer') {
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal('🗑️ Esquecer Aprendizado', 'Digite qual pergunta apagar!\n› Ex: *!esquecer melhor grupo*') }, { quoted: msg });
      return true;
    }
    const rem = esquecerRespostaIA(textoArg);
    await sock.sendMessage(from, {
      text: decorarNatal('🗑️ Memória Atualizada', rem > 0 ? `✅ Removi *${rem}* registro(s) parecidos com *"${textoArg}"*!` : `Não encontrei nada ensinado com *"${textoArg}"*.`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'veraprendizado') {
    const db = loadDB('viper_ia_aprendizado_v55', { itens: [] });
    const itens = (db.itens || []).slice(-12);
    const txt = itens.length
      ? itens.map((x, i) => `${i + 1}. *[${x.kwami}]* "${x.pergunta}" → _${x.resposta.slice(0, 60)}_`).join('\n')
      : 'Ainda não ensinou nada novo! Use *!ensinar pergunta | resposta*!';
    await sock.sendMessage(from, { text: decorarNatal(`🧠 Memória Ensinada (${(db.itens || []).length})`, txt) }, { quoted: msg });
    return true;
  }

  // ==================== 2. EU NUNCA EM ENQUETE NATIVA DO WHATSAPP! ====================
  if (cmd === 'eununca') {
    const frase = textoArg ? (textoArg.toLowerCase().startsWith('eu nunca') ? textoArg : `Eu nunca ${textoArg}`) : escolher(EU_NUNCA_LISTA);
    await sock.sendMessage(from, {
      poll: {
        name: `🙈 EU NUNCA · ${frase}`,
        values: ['🙋 Eu já!', '😇 Eu nunca!', '🤐 Prefiro não dizer'],
        selectableCount: 1
      }
    }, { quoted: msg });
    return true;
  }

  // ==================== 3. VERDADE / DESAFIO / VERDADE OU DESAFIO EM ENQUETE NATIVA! ====================
  if (cmd === 'verdade') {
    const p = escolher(VERDADES_ENQUETE);
    await sock.sendMessage(from, {
      poll: {
        name: `🎯 VERDADE (${alvoNome}): ${p}`,
        values: ['✅ Vou responder a verdade!', '🔥 Trocar por Desafio!', '🐔 Arreguei!'],
        selectableCount: 1
      }
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'desafio') {
    const d = escolher(DESAFIOS_ENQUETE);
    await sock.sendMessage(from, {
      poll: {
        name: `🔥 DESAFIO (${alvoNome}): ${d}`,
        values: ['💪 Desafio aceito!', '🎯 Trocar por Verdade!', '🏃 Arreguei!'],
        selectableCount: 1
      }
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'verdadeoudesafio' || cmd === 'voud') {
    await sock.sendMessage(from, {
      poll: {
        name: `🎭 VERDADE OU DESAFIO · ${alvoNome}, qual você escolhe?`,
        values: ['🎯 Verdade (!verdade)', '🔥 Desafio (!desafio)', '🙈 Eu Nunca (!eununca)', '🎲 Qualquer um!'],
        selectableCount: 1
      }
    }, { quoted: msg });
    return true;
  }

  // ==================== 4. O QUE VOCÊ PREFERE EM ENQUETE NATIVA! ====================
  if (['voceprefere', 'oqvcprefere', 'oquevoceprefere', 'prefere'].includes(cmd)) {
    const [op1, op2] = escolher(PREFERE_ENQUETE);
    await sock.sendMessage(from, {
      poll: {
        name: `⚖️ O QUE VOCÊ PREFERE? (Vote abaixo!)`,
        values: [`🅰️ ${op1}`, `🅱️ ${op2}`],
        selectableCount: 1
      }
    }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = {
  handleEnquetesJogosV55,
  ALL_ENQUETES_V55_COMMANDS
};
