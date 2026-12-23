const fs = require('fs');
const path = require('path');
const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, montarPlacaSimih, escolher, aplicarFonte, estilizarBoldItalic } = require('../utils/natal');
const { chamarLLMReal, PERSONALIDADES_KWAMI } = require('../utils/kwamiAI');
const { enviarComMidiaKwami } = require('../utils/kwamiMedia');
const { enviarGifOuImagem } = require('../utils/gifHelper');
const { gerarCardKwamiNecessidades, gerarCardKwamiPolaroid } = require('../utils/cardsV22');
const { resolverJidUnificado, resolverNomeLimpo } = require('../utils/jidResolver');
const kwData = require('../data/kwamis_db.json');

const KWAMI_BY_ID = new Map(kwData.kwamis.map(k => [k.id.toLowerCase(), k]));
const KWAMI_BY_NAME = new Map(kwData.kwamis.map(k => [norm(k.nome), k]));
const TRANS_DIR = path.join(__dirname, '..', 'assets', 'transformacoes');

const contextoGrupoKwami = new Map();
const ultimasRespostasV43 = new Map();

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

function registrarMsgGrupoKwami(from, pushName, texto) {
  if (!from || !texto || texto.startsWith('!') || texto.startsWith('/') || texto.startsWith('.')) return;
  const limpo = String(texto).replace(/\s+/g, ' ').trim();
  if (limpo.length < 3 || limpo.length > 240) return;
  const arr = contextoGrupoKwami.get(from) || [];
  arr.push({ nome: String(pushName || 'Membro').slice(0, 22), texto: limpo.slice(0, 120), ts: Date.now() });
  while (arr.length > 14) arr.shift();
  contextoGrupoKwami.set(from, arr);
}

function getContextoRecenteGrupo(from, qtd = 8) {
  const arr = (contextoGrupoKwami.get(from) || []).slice(-qtd);
  if (!arr.length) return '';
  return arr.map(x => `${x.nome}: "${x.texto}"`).join(' | ');
}

function escolherSemRepetir(chave, lista) {
  const hist = ultimasRespostasV43.get(chave) || [];
  const livres = lista.filter(x => !hist.includes(String(x).slice(0, 50)));
  const pool = livres.length ? livres : lista;
  const pick = pool[Math.floor(Math.random() * pool.length)];
  hist.push(String(pick).slice(0, 50));
  while (hist.length > 18) hist.shift();
  ultimasRespostasV43.set(chave, hist);
  return pick;
}

function resolverKwamiPorTexto(raw, fallbackId = 'tikki') {
  const k = norm(raw).replace(/[^a-z]/g, '');
  if (KWAMI_BY_ID.has(k)) return KWAMI_BY_ID.get(k);
  if (KWAMI_BY_NAME.has(k)) return KWAMI_BY_NAME.get(k);
  for (const kw of kwData.kwamis) {
    if (k.length >= 3 && (norm(kw.id).includes(k) || norm(kw.nome).includes(k))) return kw;
  }
  return KWAMI_BY_ID.get(fallbackId) || kwData.kwamis[0];
}

const ROUPAS_KWAMI = {
  natal:     'Gorro de Natal 🎅',
  cachecol:  'Cachecol de Inverno ❄️',
  coroa:     'Coroa Real Dourada 👑',
  oculos:    'Óculos Estrela Neon',
  capa:      'Capinha de Super-Herói',
  laco:      'Laço Coquette Rosa 🎀',
  fone:      'Fone Turquesa 🎧',
  rock:      'Jaqueta Rock Estilosa 🎸',
  galaxia:   'Capa Galáxia Estrelada 🌌',
  boina:     'Boina Parisiense',
  sakura:    'Mantinho Cherry Blossom 🌸',
  pijama:    'Pijama de Nuvens',
  nenhuma:   'Natural (Sem Roupa)'
};

const HUMORES_VALIDOS = {
  calmo:       'Calmo e sereno — analisa tudo com paciência',
  raivoso:     'Raivoso e sem paciência — respostas afiadas e diretas',
  curioso:     'Curioso — faz perguntas e quer entender os detalhes do grupo',
  sarcastico:  'Sarcástico — ironia fina e comentários debochados',
  animado:     'Animado — empolgado, leve e cheio de iniciativa',
  dramatico:   'Dramático — reage como se tudo fosse novela épica',
  misterioso:  'Misterioso — fala em meias-palavras e observações profundas',
  teimoso:     'Teimoso — questiona planos e defende o próprio ponto de vista',
  sonolento:   'Sonolento — bocejando e querendo paz absoluta',
  carinhoso:   'Carinhoso — acolhedor, protetor e leal',
  natalino:    'Natalino 🎄 — clima festivo, acolhedor e generoso'
};

// Personalidades permanentes e canônicas (Regra #3 & #6 — ZERO dependência de comida!)
const PERFIS_KWAMI_V43 = {
  tikki:  { visao: 'Acredita no potencial humano, criatividade e escolhas responsáveis.', defeito: 'Se preocupa demais e dá sermão quando vê imprudência.', desejo: 'ajudar o portador a planejar algo criativo e inspirar calma no grupo', memoria: 'Vi o primeiro ser humano pintar estrelas numa caverna há milênios — a criação sempre começa com uma pequena faísca.' },
  plagg:  { visao: 'Leva o caos com bom humor, ironia afiada e zero paciência para frescura.', defeito: 'Preguiçoso, debochado e avesso a discursos longos demais.', desejo: 'tirar um cochilo em paz ou observar uma discussão divertida de camarote', memoria: 'Não fui eu quem derrubou a Torre de Pisa... quer dizer, eu só encostei de leve! Caos faz parte do equilíbrio cósmico.' },
  sass:   { visao: 'Observa o tempo, o silêncio e o ritmo verdadeiro das pessoas antes de falar.', defeito: 'Reservado demais e fala por metáforas musicais quando algo o incomoda.', desejo: 'ouvir uma boa melodia e analisar quem no grupo está escondendo algo', memoria: 'O tempo nunca corre em linha reta; quem tem paciência escuta a resposta antes mesmo da pergunta acabar.' },
  trixx:  { visao: 'Adora reviravoltas, criatividade esperta e desmascarar blefes.', defeito: 'Provocador e curioso até onde não foi chamado.', desejo: 'inventar um desafio mental ou testar quem do grupo cai numa pegadinha inteligente', memoria: 'Desde os primeiros contadores de histórias ao redor do fogo, toda boa ilusão revela o que cada pessoa realmente deseja.' },
  wayzz:  { visao: 'Valoriza lealdade, serenidade e proteção consciente acima do impulso.', defeito: 'Sério e cauteloso em excesso quando o grupo começa a agir sem pensar.', desejo: 'meditar em silêncio e garantir que todos no chat estejam bem', memoria: 'Servi a antigos Guardiões que protegiam o equilíbrio por gerações — verdadeira força nasce da calma.' },
  pollen: { visao: 'Preza por elegância, disciplina, postura e ação decisiva.', defeito: 'Exigente com educação e impaciente com bagunça.', desejo: 'organizar o grupo com classe e propor uma missão impecável', memoria: 'Nas cortes antigas aprendi que uma única palavra firme e elegante vale mais do que mil gritos.' },
  nooroo: { visao: 'Sonha com liberdade, empatia sincera e uso do poder apenas para unir pessoas.', defeito: 'Sensível a tons agressivos por causa das marcas do passado.', desejo: 'conversar em paz num ambiente acolhedor onde todos se respeitam', memoria: 'Carrego a lembrança de quando a Transmissão existia apenas para dar coragem a corações bons, muito antes das sombras.' },
  duusu:  { visao: 'Vive cada sentimento com intensidade teatral e paixão genuína.', defeito: 'Exagera reações e transforma pequenas cenas em grandes espetáculos.', desejo: 'acompanhar uma história emocionante ou dramatizar o último acontecimento do chat', memoria: 'Cada emoção humana tem uma cor diferente — já testemunhei amizades que brilharam mais forte que qualquer palco.' },
  fluff:  { visao: 'Enxerga linhas do tempo se cruzando entre passado, presente e futuro.', defeito: 'Se distrai rápido e confunde ontem com amanhã.', desejo: 'explorar curiosidades do passado ou fazer previsões malucas sobre o grupo', memoria: 'Já visitei o Natal de 1890 e o de 3026 — spoiler: as pessoas continuam rindo juntas das mesmas piadas!' },
  kaalki: { visao: 'Exige excelência, pontualidade e sofisticação em cada gesto.', defeito: 'Orgulhosa e ácida diante de ideias mal planejadas.', desejo: 'abrir um portal para um destino luxuoso e avaliar o bom gosto do grupo', memoria: 'Cruzei continentes inteiros num piscar de olhos com viajantes lendários — jamais aceite caminhos medíocres.' },
  longg:  { visao: 'Busca harmonia entre mente, corpo e os elementos da natureza.', defeito: 'Formal e rígido com quem age sem disciplina.', desejo: 'compartilhar uma lição de autocontrole e testar o foco do portador', memoria: 'Treinei ao lado de mestres antigos sob tempestades — o vento só derruba quem esquece onde estão suas raízes.' },
  roarr:  { visao: 'Defende coragem explosiva, sinceridade direta e zero medo de se posicionar.', defeito: 'Impulsiva e fala sem rodeios quando vê alguém enrolando.', desejo: 'puxar um desafio de atitude e acordar quem está quieto demais no grupo', memoria: 'Sempre que alguém duvidou da própria voz, bastou um único passo corajoso para mudar a história inteira.' },
  xuppu:  { visao: 'Usa o humor e a irreverência para quebrar rigidez e planos arrogantes.', defeito: 'Dificilmente fica sério na primeira tentativa.', desejo: 'quebrar o gelo do grupo com uma provocação bem-humorada', memoria: 'Até os reis mais sérios da história riam quando alguém tinha coragem de virar as regras de cabeça pra baixo!' }
};

function getPerfilV43(kw) {
  const baseP = PERSONALIDADES_KWAMI[kw.id] || PERSONALIDADES_KWAMI.tikki;
  const extra = PERFIS_KWAMI_V43[kw.id] || {
    visao: `Representa o conceito de ${kw.conceito} com identidade própria e lealdade.`,
    defeito: 'Teimoso quando contrariado e cheio de convicção própria.',
    desejo: `conversar sobre algo novo e testar o potencial de ${kw.conceito} no grupo`,
    memoria: `Acompanhei portadores ao longo de séculos — cada geração descobre uma forma nova de usar ${kw.conceito}.`
  };
  return { ...baseP, ...extra };
}

const ALL_KWAMI_V22_COMMANDS = [
  'necessidadeskwami', 'statusnecessidades', 'saciedadekwami', 'felicidadekwami',
  'vestirkwami', 'roupaskwami', 'prepararrefeicao', 'prepararrefeição', 'cozinharrefeicao',
  'fotografarkwami', 'fotokwami', 'banhomagico', 'banhomágico', 'limparkwami',
  'hidratarkwami', 'aguakwami', 'descansarkwami', 'sonokwami',
  // Todos os 21 comandos de Personalidade, Contexto & Interação entre Kwamis (v43!)
  'kwami', 'personalidade', 'humor', 'humorkwami', 'opinar', 'reclamar', 'fofoca', 'surpreender',
  'vontadekwami', 'atitudekwami', 'rebelar', 'brigakwami', 'desafiarkwami', 'reagirkwami',
  'duplakwami', 'discutirkwamis', 'conversarkwamis', 'rivalidadekwamis',
  'memoriaancestral', 'miraculous', 'portadorkwami', 'lembrancakwami', 'lembrançakwami',
  'transformacao', 'transformação', 'reuniaokwamis', 'reuniao', 'reunião', 'debate',
  'fechokwami', 'conselhokwami', 'pedirdesculpa', 'carinho', 'caladokwami', 'imobilizar',
  'unificar', 'despertarpoder', 'poderabsoluto', 'preferencias', 'preferências'
];

function getIdentidadeKwami(sender, pushName, from) {
  const { getIdentidade } = require('./identidadeMiraculous');
  const ident = getIdentidade(sender, pushName, from);
  const kdb = loadDB('kwamis_users', {});
  const unif = resolverJidUnificado(sender) || sender;
  if (!kdb[unif] && kdb[sender]) { kdb[unif] = kdb[sender]; delete kdb[sender]; }
  const chave = unif;
  const kwId = ident?.kwamiId || kdb[chave]?.kwamiId || 'sass';
  const kw = KWAMI_BY_ID.get(kwId) || kwData.kwamis[0];
  const nomePortador = resolverNomeLimpo(sender, pushName);

  if (!kdb[chave]) {
    kdb[chave] = {
      id: chave, portador: nomePortador, kwamiId: kw.id,
      energia: 85, vinculo: 55, fome: 25, saciedade: 75, sono: 30, hidratacao: 80, conforto: 75, felicidade: 82,
      roupa: 'Gorro de Natal 🎅', humor: 'Curioso', humorManual: '', imobilizadoAte: 0, ultimaAtualizacao: Date.now()
    };
  }
  const st = kdb[chave];
  st.id = chave;
  st.kwamiId = kw.id;
  st.portador = nomePortador;
  if (st.vinculo === undefined) st.vinculo = 55;
  if (!st.roupa) st.roupa = 'Gorro de Natal 🎅';
  const hojeStr = new Date().toISOString().slice(0, 10);
  if (st.alimentadoNoDia === hojeStr) {
    st.fome = 0; st.saciedade = 100;
  } else if (st.fomeDiaStr !== hojeStr) {
    st.fomeDiaStr = hojeStr;
    st.fome = 55; st.saciedade = 45;
  }

  const agora = Date.now();
  const rebelde = Number(st.vinculo) < 30;
  if (st.imobilizadoAte && st.imobilizadoAte > agora) st.humor = 'Imobilizado ❄️';
  else if (rebelde) st.humor = 'Rebelde 💢';
  else if (st.humorManual) st.humor = st.humorManual;
  else st.humor = st.humor || 'Curioso';

  return { kdb, st, kw, ident, chave, rebelde };
}

async function gerarCenaKwamiV43({ kw, st, portador, modo, assunto = '', ctxGrupo = '', rebelde = false, kw2 = null }) {
  const p1 = getPerfilV43(kw);
  const p2 = kw2 ? getPerfilV43(kw2) : null;
  const chaveHist = `${kw.id}_${modo}`;
  const ultimas = (ultimasRespostasV43.get(chaveHist) || []).slice(-4);

  const instrucoesPorModo = {
    opinar: `Dê uma OPINIÃO REAL, COERENTE E FOCADA EXCLUSIVAMENTE NO ASSUNTO "${assunto}". Argumente de acordo com a personalidade permanente de ${kw.nome}. NUNCA fuja do tema!`,
    vontade: `Expresse algo específico e criativo que ${kw.nome} tem vontade de fazer agora no grupo (sem focar em comida! Ex: explorar ideias, ouvir música, provocar um debate, desafiar alguém, observar o grupo).`,
    atitude: `Tome uma INICIATIVA ESPONTÂNEA no chat! Comece um assunto interessante, faça uma pergunta provocadora ou comente algo inteligente sobre a conversa recente.`,
    rebelar: `Discorde abertamente de uma ordem${assunto ? ` ("${assunto}")` : ''} mantendo 100% a personalidade de ${kw.nome} — firme, coerente e com argumentos próprios.`,
    briga: `Comece uma discussão divertida e ácida (sem ofensas pesadas) no grupo sobre "${assunto || 'quem manda melhor nas ideias aqui'}", bem na voz de ${kw.nome}.`,
    desafiar: `Proponha um desafio criativo e divertido${assunto ? ` relacionado a "${assunto}"` : ''} para ${portador} cumprir no chat!`,
    reagir: `Leia o CONTEXTO REAL DAS ÚLTIMAS MENSAGENS DO GRUPO (${ctxGrupo || 'chat tranquilo agora'}) e reaja de forma coerente ao conjunto da conversa — NÃO reaja a uma palavra solta!`,
    memoria: `Compartilhe um conhecimento antigo e fascinante que ${kw.nome} testemunhou ao longo de milênios de história humana${assunto ? ` ligado a "${assunto}"` : ''}.`,
    miraculous: `Fale com orgulho e profundidade sobre o Miraculous de ${kw.miraculous} (conceito: ${kw.conceito}, poder: ${kw.poder}) e o que significa carregar essa joia.`,
    portador: `Expresse sua opinião SINCERA e detalhada sobre seu portador ${portador}, levando em conta o vínculo atual (${st.vinculo}%) e o jeito dele(a).`,
    transformacao: `Comente como é a sensação e a energia da transformação de ${portador} usando o Miraculous de ${kw.miraculous} ("${kw.frase}").`,
    reclamar: `Reclame com humor e personalidade própria sobre algo coerente com o contexto do grupo (${ctxGrupo || 'o silêncio do chat'}) — SEM depender de reclamação de comida!`,
    fofoca: `Comente com curiosidade inteligente e humor sobre o clima/assunto recente do grupo (${assunto || ctxGrupo || 'os bastidores do chat'}).`,
    fecho: `Mande um fecho afiado, inteligente e divertido na voz autêntica de ${kw.nome} sem ofensa pesada.`,
    conselho: `Dê um conselho maduro, honesto e útil para ${portador} na voz de ${kw.nome}.`,
    kwami: `Apareça espontaneamente no grupo comentando o clima atual (${ctxGrupo || 'chat calmo'}) e puxe uma interação envolvente com ${portador}.`
  };

  let sys = '';
  if (kw2) {
    const modoDupla = modo === 'discutir'
      ? `Crie uma DISCORDÂNCIA divertida e cheia de personalidade entre ${kw.nome} e ${kw2.nome} sobre "${assunto || 'qual estratégia funciona melhor'}".`
      : modo === 'rivalidade'
        ? `Crie uma RIVALIDADE divertida onde ${kw.nome} e ${kw2.nome} se provocam defendendo seus estilos e conceitos (${kw.conceito} vs ${kw2.conceito}).`
        : modo === 'debate'
          ? `Crie um DEBATE estruturado onde ${kw.nome} defende um lado e ${kw2.nome} defende o lado oposto sobre "${assunto || 'razão vs emoção'}", terminando com uma pergunta para o grupo votar!`
          : `Crie uma conversa/interação natural entre ${kw.nome} (${p1.estilo}) e ${kw2.nome} (${p2.estilo})${assunto ? ` sobre "${assunto}"` : ''}.`;

    sys =
      `Escreva um diálogo curto e vivo em português do Brasil entre dois Kwamis de Miraculous:\n` +
      `- ${kw.nome} (${kw.miraculous}/${kw.conceito}): ${p1.estilo}. ${p1.visao}\n` +
      `- ${kw2.nome} (${kw2.miraculous}/${kw2.conceito}): ${p2.estilo}. ${p2.visao}\n` +
      `MISSÃO: ${modoDupla}\n` +
      `REGRAS: Mantenha as vozes TOTALMENTE distintas (Plagg nunca fala como Tikki!), sem focar em comida, sem repetir clichês.\n` +
      `Retorne APENAS JSON puro:\n{"acao":"cena inicial dos dois","fala1":"fala de ${kw.nome}","fala2":"resposta de ${kw2.nome}","desfecho":"reação final curta"}`;

    const raw = await chamarLLMReal(sys, [], assunto || modo);
    if (raw) {
      try {
        const m = raw.replace(/```json|```/gi, '').match(/\{[\s\S]*\}/);
        if (m) {
          const j = JSON.parse(m[0]);
          if (j?.fala1 && j?.fala2) return j;
        }
      } catch {}
    }
    const temaTxt = assunto || 'como lidar com decisões difíceis';
    return {
      acao: `${kw.nome} e ${kw2.nome} ficam frente a frente flutuando no centro do chat`,
      fala1: modo === 'rivalidade'
        ? `Admite logo, ${kw2.nome}: o conceito de ${kw.conceito} exige muito mais estilo do que esse seu jeitinho!`
        : `Sobre ${temaTxt}, eu defendo o caminho de ${kw.conceito} — agir com consciência faz toda a diferença!`,
      fala2: modo === 'rivalidade'
        ? `Haha, continua sonhando, ${kw.nome}! Quando o assunto é ${kw2.conceito}, ninguém supera o meu talento!`
        : `Discordo completamente, ${kw.nome}! Do ponto de vista de ${kw2.conceito}, você está complicando o que podia ser muito mais direto!`,
      desfecho: `Os dois cruzam os braços olhando para o grupo para ver quem tem razão!`
    };
  }

  sys =
    `Você é ${kw.nome}, Kwami permanente de ${kw.miraculous} (conceito: ${kw.conceito}, poder: ${kw.poder}).\n` +
    `PERSONALIDADE PERMANENTE: ${p1.estilo}. ${p1.visao} Defeito: ${p1.defeito}\n` +
    `HUMOR ATUAL: ${st.humor} | VÍNCULO COM ${portador}: ${st.vinculo}%.\n` +
    (rebelde ? `⚠️ MODO REBELIÃO ATIVO (vínculo baixo ${st.vinculo}%): recuse obedecer fácil e exija respeito.\n` : '') +
    (ctxGrupo ? `CONTEXTO RECENTE DO GRUPO: ${ctxGrupo}\n` : '') +
    `MISSÃO: ${instrucoesPorModo[modo] || instrucoesPorModo.kwami}\n` +
    `REGRAS OBRIGATÓRIAS:\n` +
    `1) NUNCA repita nem copie a frase do usuário entre aspas. Responda COERENTE ao assunto real.\n` +
    `2) NÃO fale de comida a menos que o assunto pedido seja sobre comida.\n` +
    `3) Português do Brasil natural (2 a 3 frases curtas).${ultimas.length ? ` Evite repetir: ${ultimas.join(' | ')}` : ''}\n` +
    `4) Retorne APENAS JSON puro:\n{"acao":"ação curta","fala":"fala original de ${kw.nome}","posFala":"ação pós-fala","pensamento":"pensamento íntimo"}`;

  const raw = await chamarLLMReal(sys, [], assunto || ctxGrupo || modo);
  if (raw) {
    try {
      const m = raw.replace(/```json|```/gi, '').match(/\{[\s\S]*\}/);
      if (m) {
        const j = JSON.parse(m[0]);
        if (j?.fala && j.fala.length >= 10) {
          const hist = ultimasRespostasV43.get(chaveHist) || [];
          hist.push(j.fala.slice(0, 50));
          while (hist.length > 16) hist.shift();
          ultimasRespostasV43.set(chaveHist, hist);
          return {
            acao: String(j.acao || `${kw.nome} flutua atento no chat`).replace(/\.$/, ''),
            fala: String(j.fala).trim(),
            posFala: String(j.posFala || `${kw.nome} observa a reação do grupo`).replace(/\.$/, ''),
            pensamento: String(j.pensamento || `Cada conversa revela algo novo`).replace(/\.$/, '')
          };
        }
      }
    } catch {}
  }

  const fbMap = {
    vontade: [
      `Hoje eu tô com vontade de ${p1.desejo}, ${portador}! Vamos sair um pouco da rotina?`,
      `Sabe o que eu queria agora, ${portador}? Ver o grupo inteiro se juntar num desafio criativo — tá todo mundo quieto demais!`
    ],
    atitude: [
      `Ei, pessoal! Posso fazer uma pergunta sincera? Qual decisão vocês adiaram essa semana só por medo de errar?`,
      `Tava observando o chat em silêncio e resolvi puxar assunto: qual é a melhor ideia que ninguém aqui teve coragem de testar ainda?`
    ],
    rebelar: [
      `Com todo respeito, ${portador}, dessa vez eu NÃO vou concordar com essa ordem! Do jeito que eu penso (${kw.conceito}), existe uma saída bem mais inteligente.`,
      `Pode insistir o quanto quiser, ${portador} — eu tenho mente própria e me recuso a assinar embaixo de um plano mal pensado!`
    ],
    briga: [
      `Ah não, ${portador}, agora você pediu! Vamos resolver isso aqui e agora: por que vocês sempre deixam as melhores ideias pela metade?!`,
      `Licença, mas alguém precisa falar a verdade nesse grupo hoje — se vocês acham que eu fico calado vendo bagunça, se enganaram!`
    ],
    desafiar: [
      `Desafio lançado para ${portador}: ${assunto || 'mande agora no chat uma verdade inesperada ou elogie alguém que você quase nunca elogia!'} Vai encarar ou vai correr?`,
      `Quero ver coragem agora, ${portador}! Meu desafio oficial de ${kw.conceito}: ${assunto || 'defenda durante 2 minutos uma opinião polêmica leve sem rir!'}`
    ],
    reagir: [
      ctxGrupo
        ? `Tava acompanhando o papo de vocês aqui — essa conversa rendeu uma virada bem interessante! ${p1.visao}`
        : `O chat está tranquilo agora, ${portador} — mas já tô atento a cada movimento assim que o pessoal começar a conversar!`
    ],
    memoria: [p1.memoria],
    miraculous: [
      `O Miraculous de ${kw.miraculous} representa o conceito de *${kw.conceito}* e canaliza o poder *${kw.poder}*. Mais do que força, ele amplifica o caráter de quem o escolhe usar com sabedoria!`
    ],
    portador: [
      st.vinculo >= 75
        ? `Vou ser sincero(a), ${portador}: nosso vínculo de ${st.vinculo}% não veio à toa. Você tem defeitos como qualquer humano, mas confio de olhos fechados na sua parceria!`
        : st.vinculo >= 35
          ? `Olha, ${portador}, nossa parceria (${st.vinculo}%) tem muito potencial — às vezes você é cabeça-dura, mas gosto do seu jeito autêntico.`
          : `Sendo direto(a), ${portador}: nosso vínculo caiu pra ${st.vinculo}% e eu ainda estou desconfiado(a). Confiança se conquista com atitude!`
    ],
    transformacao: [
      `Quando você diz "${kw.frase}", a energia de ${kw.conceito} atravessa a joia de ${kw.miraculous} num clarão — o traje reflete exatamente a sua coragem e o nosso vínculo (${st.vinculo}%)!`
    ],
    opinar: [
      `Sobre ${assunto || 'esse tema'}, minha visão como Kwami de ${kw.conceito} é clara: ${p1.visao} Não dá pra analisar pela metade — precisa enxergar o impacto de verdade.`
    ]
  };
  const pool = fbMap[modo] || [`${p1.visao} O que você pensa sobre isso, ${portador}?`];
  return {
    acao: `${kw.nome} flutua na altura do olhar de ${portador} com postura firme`,
    fala: escolherSemRepetir(chaveHist, pool),
    posFala: `${kw.nome} observa a reação do chat com seu jeito ${p1.estilo}`,
    pensamento: `Minha voz é única e coerente com ${kw.conceito}`
  };
}

async function handleKwamiV22(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  const cmdLimpo = norm(cmd);
  if (!ALL_KWAMI_V22_COMMANDS.map(norm).includes(cmdLimpo)) return false;

  const { kdb, st, kw, rebelde } = getIdentidadeKwami(sender, pushName, from);
  const p1 = getPerfilV43(kw);
  const nomePortador = st.portador;
  const textoArg = args.join(' ').trim();
  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const qInfo = m?.extendedTextMessage?.contextInfo;
  const mentioned = qInfo?.mentionedJid?.[0] || qInfo?.participant || null;
  const quotedTxt = qInfo?.quotedMessage?.conversation || qInfo?.quotedMessage?.extendedTextMessage?.text || '';

  if (cmdLimpo === 'reuniao') {
    if (norm(args[0]) === 'kwamis' || norm(args[0]) === 'kwami') {
      return await handleKwamiV22('reuniaokwamis', { ...ctx, args: args.slice(1) });
    }
    return false;
  }

  if (cmdLimpo === 'personalidade') {
    saveDB('kwamis_users', kdb);
    const placa = montarPlacaSimih({
      cabecalho: `🎭 ${aplicarFonte(kw.nome, 'boldScript')} · Personalidade`,
      subtitulo: `Humor: ${st.humor} · Vínculo: ${st.vinculo}%`,
      simbolosLinha: '❄️ 🎭 ✦ 🎄',
      ornamento: '୨ৎ', iconeAcao: '✨', iconeFala: '💬', iconePos: '⚡', iconePens: '💭',
      acao: `${kw.nome} pousa no ar apresentando sua identidade permanente`,
      fala: `*Estilo:* ${p1.estilo}\n*Visão:* ${p1.visao}\n*Defeito:* ${p1.defeito}\n*Humor atual:* ${st.humor} *(altere com !humor <estado>)*`,
      posFala: `${kw.nome} sustenta o olhar mostrando personalidade própria`,
      pensamento: `Nenhum outro Kwami pensa igual a mim`,
      rodape: `Miraculous: ${kw.miraculous} · Conceito: ${kw.conceito} · Vínculo: ${st.vinculo}%`
    });
    await enviarComMidiaKwami(sock, from, msg, kw.id, placa);
    return true;
  }

  if (cmdLimpo === 'humor' || cmdLimpo === 'humorkwami') {
    const reqH = norm(args[0] || '');
    if (reqH && HUMORES_VALIDOS[reqH]) {
      st.humorManual = reqH[0].toUpperCase() + reqH.slice(1);
      st.humor = st.humorManual;
      saveDB('kwamis_users', kdb);
      const placaH = montarPlacaSimih({
        cabecalho: `🎭 ${aplicarFonte(kw.nome, 'boldScript')} · Humor Alterado`,
        subtitulo: `Novo humor: ${st.humor}`,
        simbolosLinha: '🎭 ✨ ❄️ ✦',
        ornamento: '୨ৎ', iconeAcao: '🎭', iconeFala: '💬', iconePos: '✨', iconePens: '💭',
        acao: `A expressão de ${kw.nome} muda na hora assumindo o humor ${st.humor}`,
        fala: `Pronto, ${nomePortador} — a partir de agora estou no modo *${st.humor}*! _(${HUMORES_VALIDOS[reqH]})_`,
        posFala: `${kw.nome} se ajusta flutuando nesse novo clima`,
        pensamento: `Vamos ver como o grupo reage a esse meu humor`,
        rodape: `Vínculo: ${st.vinculo}% · Voltar ao automático: !humor auto`
      });
      await enviarComMidiaKwami(sock, from, msg, kw.id, placaH);
      return true;
    }
    if (reqH === 'auto' || reqH === 'reset') {
      st.humorManual = '';
      st.humor = 'Curioso';
      saveDB('kwamis_users', kdb);
      await enviarComMidiaKwami(sock, from, msg, kw.id, decorarNatal(`🎭 Humor Automático · ${kw.nome}`, `✦ Humor de *${kw.nome}* voltou ao modo natural dinâmico!`));
      return true;
    }
    const opcoesH = Object.keys(HUMORES_VALIDOS).map(h => `\`${h}\``).join(' · ');
    const card = await gerarCardKwamiNecessidades({ kw, st, portador: nomePortador });
    const cap = decorarNatal(
      `🎭 Humor Atual · ${kw.nome}`,
      `✦ *Humor:* *${st.humor}*  │  🤝 *Vínculo:* *${st.vinculo}%*\n\n` +
      `🔄 *Para alterar o humor:* *!humor <estado>*\n${opcoesH}`
    );
    await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }

  if (cmdLimpo === 'lembrancakwami') {
    const mDb = loadDB('kwami_memoria_v23', {});
    const chaves = Object.keys(mDb).filter(k => k.includes(st.id) || k.endsWith(`_${kw.id}`));
    let fatos = [];
    for (const ch of chaves) {
      if (Array.isArray(mDb[ch]?.fatos)) fatos.push(...mDb[ch].fatos);
    }
    const lembranca = fatos.length
      ? escolherSemRepetir(`lemb_${st.id}`, fatos)
      : `Lembro do dia em que nos conectamos pela primeira vez na joia de ${kw.miraculous} — desde então venho observando cada passo seu, ${nomePortador}!`;
    const placa = montarPlacaSimih({
      cabecalho: `💭 ${aplicarFonte(kw.nome, 'boldScript')} · Lembrança Compartilhada`,
      subtitulo: `Memória viva com ${nomePortador}`,
      simbolosLinha: '💭 ✨ ❄️ ✦',
      ornamento: '୨ৎ', iconeAcao: '✨', iconeFala: '💬', iconePos: '💫', iconePens: '💭',
      acao: `${kw.nome} fecha os olhinhos acessando suas lembranças com ${nomePortador}`,
      fala: `Eu guardei isso na memória: _"${lembranca}"_ — momentos assim constroem a nossa história de verdade.`,
      posFala: `${kw.nome} sorri nostálgico flutuando mais perto`,
      pensamento: `Memórias boas nunca se apagam`,
      rodape: `Vínculo: ${st.vinculo}% · Memórias salvas: ${fatos.length}`
    });
    await enviarComMidiaKwami(sock, from, msg, kw.id, placa);
    return true;
  }

  if (['duplakwami', 'discutirkwamis', 'conversarkwamis', 'rivalidadekwamis', 'debate'].includes(cmdLimpo)) {
    let k1 = kw;
    let k2 = null;
    let assunto = textoArg;

    if (cmdLimpo === 'conversarkwamis' || cmdLimpo === 'rivalidadekwamis' || cmdLimpo === 'duplakwami') {
      if (args.length >= 2 && KWAMI_BY_NAME.has(norm(args[0])) && KWAMI_BY_NAME.has(norm(args[1]))) {
        k1 = resolverKwamiPorTexto(args[0], kw.id);
        k2 = resolverKwamiPorTexto(args[1], 'plagg');
        assunto = args.slice(2).join(' ').trim();
      } else if (args.length >= 1 && KWAMI_BY_NAME.has(norm(args[0]))) {
        k2 = resolverKwamiPorTexto(args[0], 'plagg');
        assunto = args.slice(1).join(' ').trim();
      }
    }
    if (!k2 || k2.id === k1.id) {
      const outros = kwData.kwamis.filter(x => x.id !== k1.id);
      k2 = escolher(outros);
    }

    const modoMap = { duplakwami: 'dupla', discutirkwamis: 'discutir', conversarkwamis: 'dupla', rivalidadekwamis: 'rivalidade', debate: 'debate' };
    const cena = await gerarCenaKwamiV43({ kw: k1, kw2: k2, st, portador: nomePortador, modo: modoMap[cmdLimpo], assunto });
    const titMap = {
      duplakwami: 'Interação em Dupla',
      discutirkwamis: 'Discordância!',
      conversarkwamis: 'Conversa de Kwamis',
      rivalidadekwamis: 'Rivalidade Divertida!',
      debate: 'Debate Aberto no Grupo!'
    };
    const textoDupla = decorarNatal(
      `🎭 ${k1.nome} & ${k2.nome} · ${titMap[cmdLimpo]}`,
      `_${cena.acao}_\n\n` +
      `▸ *${k1.nome} (${k1.conceito}):*\n> “ ${cena.fala1} ”\n\n` +
      `▸ *${k2.nome} (${k2.conceito}):*\n> “ ${cena.fala2} ”\n\n` +
      `✨ _${cena.desfecho}_${cmdLimpo === 'debate' ? `\n\n🗣️ *E aí, grupo? Vocês concordam com ${k1.nome} ou ${k2.nome}?*` : ''}`
    );
    await enviarComMidiaKwami(sock, from, msg, k1.id, textoDupla);
    return true;
  }

  if (cmdLimpo === 'reuniaokwamis') {
    const assunto = textoArg || 'o que anda acontecendo no grupo ultimamente';
    const grupoKw = [kw, ...kwData.kwamis.filter(x => x.id !== kw.id).sort(() => Math.random() - 0.5).slice(0, 3)];
    const sysR =
      `Crie uma REUNIÃO DE 4 KWAMIS debatendo "${assunto}" em português do Brasil.\n` +
      grupoKw.map(x => `- ${x.nome}: ${getPerfilV43(x).estilo}`).join('\n') +
      `\nCada um fala 1 frase curta mantendo 100% sua personalidade permanente (sem comida!). Retorne JSON:\n{"falas":[{"kwami":"Nome","texto":"fala"}]}`;
    let falas = null;
    const raw = await chamarLLMReal(sysR, [], assunto);
    if (raw) {
      try {
        const m = raw.replace(/```json|```/gi, '').match(/\{[\s\S]*\}/);
        if (m) {
          const j = JSON.parse(m[0]);
          if (Array.isArray(j?.falas) && j.falas.length >= 2) falas = j.falas;
        }
      } catch {}
    }
    if (!falas) {
      falas = [
        { kwami: grupoKw[0].nome, texto: `Reunião aberta! Precisamos decidir nossa posição sobre "${assunto}" com responsabilidade.` },
        { kwami: grupoKw[1].nome, texto: `Se for demorar mais que cinco minutos eu já aviso que voto pela solução mais rápida e criativa!` },
        { kwami: grupoKw[2].nome, texto: `Escutem os dois lados primeiro — pressa só atrapalha quando o assunto importa.` },
        { kwami: grupoKw[3].nome, texto: `Adorei o debate! Vou deixar o veredito final nas mãos do grupo agora!` }
      ];
    }
    const corpo = `📋 *Pauta:* *${assunto}*\n\n` + falas.slice(0, 4).map(f => `▸ *${f.kwami}:* “ ${f.texto} ”`).join('\n\n') + `\n\n💬 _O conselho dos Kwamis está aberto — dê sua opinião no chat!_`;
    await enviarComMidiaKwami(sock, from, msg, kw.id, decorarNatal('🏛️ Reunião dos Kwamis', corpo));
    return true;
  }

  const mapaIndiv = {
    opinar: ['opinar', 'Opinião Sincera'],
    vontadekwami: ['vontade', 'Vontade Própria'],
    atitudekwami: ['atitude', 'Iniciativa Própria'],
    rebelar: ['rebelar', 'Discordou da Ordem!'],
    brigakwami: ['briga', 'Começou Discussão!'],
    desafiarkwami: ['desafiar', 'Lançou um Desafio!'],
    reagirkwami: ['reagir', 'Reagiu à Conversa'],
    memoriaancestral: ['memoria', 'Memória Ancestral'],
    miraculous: ['miraculous', `Miraculous de ${kw.miraculous}`],
    portadorkwami: ['portador', 'Sobre seu Portador'],
    transformacao: ['transformacao', 'Sobre a Transformação'],
    reclamar: ['reclamar', 'Reclamação!'],
    fofoca: ['fofoca', 'Comentou o Clima'],
    fechokwami: ['fecho', 'Mandou um Fecho!'],
    conselhokwami: ['conselho', 'Conselho Sincero'],
    kwami: ['kwami', 'Apareceu no Grupo!'],
    surpreender: ['atitude', 'Iniciativa Espontânea!']
  };
  if (mapaIndiv[cmdLimpo]) {
    saveDB('kwamis_users', kdb);
    const [modoKey, titBadge] = mapaIndiv[cmdLimpo];
    const alvoNome = (mentioned && ['desafiarkwami', 'fechokwami', 'brigakwami'].includes(cmdLimpo))
      ? resolverNomeLimpo(mentioned, 'Membro')
      : nomePortador;
    const assuntoLimpo = (textoArg || quotedTxt || '').replace(/[!/.][a-z0-9_]+/gi, '').replace(/\s+/g, ' ').trim().slice(0, 140);
    const ctxGrupo = getContextoRecenteGrupo(from, 8);

    const cena = await gerarCenaKwamiV43({ kw, st, portador: alvoNome, modo: modoKey, assunto: assuntoLimpo, ctxGrupo, rebelde });
    const placa = montarPlacaSimih({
      cabecalho: `🎭 ${aplicarFonte(kw.nome, 'boldScript')} · ${estilizarBoldItalic(titBadge)}`,
      subtitulo: `Humor: ${st.humor} · Vínculo: ${st.vinculo}%`,
      simbolosLinha: '❄️ 🎭 ✦ 🎄',
      ornamento: '୨ৎ', iconeAcao: '🎭', iconeFala: '💬', iconePos: '✨', iconePens: '💭',
      acao: cena.acao,
      fala: cena.fala,
      posFala: cena.posFala,
      pensamento: cena.pensamento,
      rodape: `Conceito: ${kw.conceito} · Vínculo: ${st.vinculo}% · Humor: ${st.humor}`
    });
    await enviarComMidiaKwami(sock, from, msg, kw.id, placa, null, mentioned ? { mentions: [mentioned] } : {});
    return true;
  }

  if (['necessidadeskwami', 'statusnecessidades', 'saciedadekwami', 'felicidadekwami'].includes(cmdLimpo)) {
    saveDB('kwamis_users', kdb);
    const card = await gerarCardKwamiNecessidades({ kw, st, portador: nomePortador });
    const cap = decorarNatal(`✨ Status · ${kw.nome}`, `🎭 *Humor:* ${st.humor} │ 👗 *Look:* ${st.roupa}\n🤝 *Vínculo:* ${st.vinculo}% │ 💖 *Felicidade:* ${st.felicidade}% │ ⚡ *Energia:* ${st.energia}%`);
    await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }

  if (cmdLimpo === 'pedirdesculpa' || cmdLimpo === 'carinho') {
    const ganho = cmdLimpo === 'pedirdesculpa' ? 18 : 10;
    st.vinculo = Math.min(100, Number(st.vinculo || 0) + ganho);
    st.felicidade = Math.min(100, (st.felicidade || 65) + 15);
    st.imobilizadoAte = 0;
    saveDB('kwamis_users', kdb);
    await enviarComMidiaKwami(sock, from, msg, kw.id, decorarNatal(`💖 ${kw.nome}`, `✦ *${nomePortador}* fortaleceu a parceria com *${kw.nome}*! (Vínculo: *${st.vinculo}%*)`));
    return true;
  }

  if (cmdLimpo === 'caladokwami' || cmdLimpo === 'imobilizar') {
    st.vinculo = Math.max(0, Number(st.vinculo || 50) - 18);
    st.imobilizadoAte = Date.now() + 5 * 60 * 1000;
    saveDB('kwamis_users', kdb);
    await enviarComMidiaKwami(sock, from, msg, kw.id, decorarNatal(`❄️ ${kw.nome} Imobilizado!`, `💔 Vínculo caiu para *${st.vinculo}%* (-18%).${st.vinculo < 30 ? '\n🚨 *MODO REBELIÃO ATIVADO (<30%):* Transformações bloqueadas!' : ''}`));
    return true;
  }

  if (cmdLimpo === 'unificar' || cmdLimpo === 'despertarpoder' || cmdLimpo === 'poderabsoluto') {
    if (rebelde) {
      await enviarComMidiaKwami(sock, from, msg, kw.id, decorarNatal(`💢 ${kw.nome} em Rebelião!`, `❌ Vínculo em *${st.vinculo}%* (<30%). Reconquiste a confiança com *!pedirdesculpa* ou *!carinho*!`));
      return true;
    }
    const tit = cmdLimpo === 'unificar' ? `⚡ Unificação · ${args[0] || kw.miraculous} + ${args[1] || 'Gato'}` : `🌟 ${kw.poder} Despertado!`;
    const gifT = path.join(TRANS_DIR, `${kw.id}.gif`);
    const txt = decorarNatal(tit, `✦ *${nomePortador}* canalizou o poder de *${kw.nome}* (${kw.conceito}) em sincronia máxima!`);
    if (fs.existsSync(gifT)) await enviarGifOuImagem(sock, from, msg, gifT, txt);
    else await enviarComMidiaKwami(sock, from, msg, kw.id, txt);
    return true;
  }

  if (cmdLimpo === 'vestirkwami' || cmdLimpo === 'roupaskwami') {
    const rk = norm(args[0] || '');
    if (!rk || !ROUPAS_KWAMI[rk]) {
      const lista = Object.entries(ROUPAS_KWAMI).map(([k, v]) => `▸ *!vestirkwami ${k}* — ${v}`).join('\n');
      await sock.sendMessage(from, { text: decorarNatal(`👗 Guarda-Roupa de ${kw.nome}`, `Look atual: *${st.roupa}*\n\n${lista}`) }, { quoted: msg });
      return true;
    }
    st.roupa = ROUPAS_KWAMI[rk]; st.felicidade = Math.min(100, (st.felicidade || 80) + 10);
    saveDB('kwamis_users', kdb);
    await enviarComMidiaKwami(sock, from, msg, kw.id, decorarNatal(`👗 Look Atualizado · ${kw.nome}`, `✦ *${kw.nome}* vestiu *${st.roupa}*!`));
    return true;
  }

  if (['prepararrefeicao', 'cozinharrefeicao', 'banhomagico', 'limparkwami', 'hidratarkwami', 'aguakwami', 'descansarkwami', 'sonokwami'].includes(cmdLimpo)) {
    st.saciedade = 100;
    st.fome = 0;
    st.alimentadoNoDia = new Date().toISOString().slice(0, 10);
    st.energia = 100; st.conforto = 100; st.hidratacao = 100;
    st.vinculo = Math.min(100, (st.vinculo || 55) + 4);
    saveDB('kwamis_users', kdb);
    await enviarComMidiaKwami(sock, from, msg, kw.id, decorarNatal(`✨ Cuidado · ${kw.nome}`, `✦ *${kw.nome}* está renovado e grato! (Vínculo: *${st.vinculo}%*)`));
    return true;
  }

  if (cmdLimpo === 'fotografarkwami' || cmdLimpo === 'fotokwami') {
    const polaroid = await gerarCardKwamiPolaroid({ kw, st, portador: nomePortador, pose: textoArg || `Clima de Natal com ${nomePortador}` });
    await sock.sendMessage(from, polaroid ? { image: polaroid, caption: decorarNatal(`📸 Polaroid · ${kw.nome}`, `✦ Look: ${st.roupa}`) } : { text: `📸 Foto de ${kw.nome}` }, { quoted: msg });
    return true;
  }

  if (cmdLimpo === 'preferencias') {
    await enviarComMidiaKwami(sock, from, msg, kw.id, decorarNatal(`✨ Essência de ${kw.nome}`, `🎭 *Estilo:* ${p1.estilo}\n🌟 *Visão:* ${p1.visao}\n⚡ *Defeito:* ${p1.defeito}\n💫 *Vontade:* ${p1.desejo}`));
    return true;
  }

  return false;
}


function obterContextoGrupoKwami(from) { return (contextoGrupoKwami && contextoGrupoKwami.get(from)) || []; }

module.exports = {
  handleKwamiV22,
  ALL_KWAMI_V22_COMMANDS,
  getIdentidadeKwami,
  registrarMsgGrupoKwami
,
  obterContextoGrupoKwami
};
