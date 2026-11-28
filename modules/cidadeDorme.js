const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');

const PAPEIS_INFO = {
  papelcidadao: { nome: 'Cidadão', lado: 'Cidade', poder: 'Observa o comportamento no tribunal e vota para eliminar suspeitos durante o dia.' },
  papelassassino: { nome: 'Assassino', lado: 'Sombras', poder: 'Escolhe uma vítima durante a noite para eliminar silenciosamente.' },
  papeldetetive: { nome: 'Detetive', lado: 'Cidade', poder: 'Investiga um jogador por noite para descobrir se ele é inocente ou suspeito.' },
  papelmedico: { nome: 'Anjo / Médico', lado: 'Cidade', poder: 'Protege uma pessoa a cada noite impedindo que seja eliminada.' },
  papelbruxa: { nome: 'Bruxa', lado: 'Cidade', poder: 'Possui 1 poção de cura e 1 poção letal para usar durante toda a partida.' },
  papelbobo: { nome: 'Bobo da Corte', lado: 'Caos', poder: 'Vence sozinho se conseguir convencer a cidade a eliminá-lo na votação!' },
  papelcacador: { nome: 'Caçador', lado: 'Cidade', poder: 'Ao ser eliminado, pode levar um suspeito consigo em seu último tiro.' },
  papelprefeito: { nome: 'Prefeito', lado: 'Cidade', poder: 'Seu voto no tribunal vale por DOIS votos decisivos.' },
  papelcupido: { nome: 'Cupido', lado: 'Cidade', poder: 'Liga dois jogadores na primeira noite — o destino deles passa a ser um só.' },
  papelespiao: { nome: 'Espião', lado: 'Sombras', poder: 'Consegue espionar o papel de um cidadão para passar informações aos aliados.' },
  papelguardiao: { nome: 'Guardião do Tempo', lado: 'Cidade', poder: 'Pode cancelar uma eliminação uma única vez usando a Segunda Chance!' },
  papelsoberano: { nome: 'Falso Soberano', lado: 'Caos', poder: 'Pode desencadear um evento apocalíptico na rodada para confundir o tribunal!' }
};

const EVENTOS_NOITE = [
  'Uma neblina espessa desceu sobre a cidade — todos trancaram suas janelas.',
  'Passos apressados foram ouvidos perto da torre do relógio às 02:14.',
  'As luzes da praça central piscaram três vezes antes do silêncio absoluto.',
  'Uma nota musical suave ecoou no beco escuro, seguida por uma porta batendo.'
];

const EVENTOS_APOCALIPSE = [
  '◈ *EVENTO: APAGÃO GERAL!* Ninguém sabe quem falou por último antes das luzes caírem!',
  '◈ *EVENTO: TRIBUNAL RELÂMPAGO!* A votação de hoje acontece sem tempo para desculpas!',
  '◈ *EVENTO: NEVASCA BLOQUEADORA!* Os rastros da noite foram cobertos pela neve!',
  '◈ *EVENTO: VOZ ANÔNIMA!* Uma pista misteriosa apareceu pregada na porta da prefeitura!'
];

const ALL_CIDADEDORME_COMMANDS = [
  'cdcriar', 'cdentrar', 'cdsair', 'cdlista', 'cdiniciar', 'cdencerrar',
  'cdnoite', 'cddia', 'cdtribunal', 'cdvotar', 'cdresultado', 'cdeliminar',
  'cdsalvar', 'cdinvestigar', 'cdacusar', 'cddefender', 'cdsuspeito', 'cdinocente',
  'cdvivos', 'cdmortos', 'cdstatus', 'cdmeupapel', 'cdpapeis', 'cdnarrar',
  'cdalibi', 'cdpista', 'cdevento', 'cdapocalipse', 'cdtimer', 'cdsilencio',
  'cdacordar', 'cddormir', 'cdreviver', 'cdvencedor', 'cdregras', 'cdranking',
  'cdsortearnarrador', 'cdmodochaos',
  ...Object.keys(PAPEIS_INFO)
];

function getSala(db, from) {
  if (!db[from]) {
    db[from] = {
      ativa: false,
      fase: 'Lobby',
      rodada: 0,
      narrador: null,
      jogadores: [], // { id, nome, papel, vivo }
      votos: {},
      eliminados: []
    };
  }
  return db[from];
}

async function handleCidadeDorme(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_CIDADEDORME_COMMANDS.includes(cmd)) return false;

  const db = loadDB('cidade_dorme', { salas: {}, ranking: {} });
  const sala = getSala(db.salas, from);
  const textoArg = args.join(' ').trim();

  // Fichas de Papeis (12 comandos)
  if (PAPEIS_INFO[cmd]) {
    const p = PAPEIS_INFO[cmd];
    await sock.sendMessage(from, {
      text: decorarNatal(`Papel · ${p.nome}`, `◈ *Alinhamento:* ${p.lado}\n✦ *Habilidade:* ${p.poder}`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'cdcriar') {
    db.salas[from] = { ativa: true, fase: 'Aguardando Jogadores', rodada: 0, narrador: pushName, jogadores: [{ id: sender, nome: pushName, papel: null, vivo: true }], votos: {}, eliminados: [] };
    saveDB('cidade_dorme', db);
    await sock.sendMessage(from, {
      text: decorarNatal(
        'Cidade Dorme · Sala Aberta',
        `✦ *${pushName}* abriu uma nova partida de *Cidade Dorme*!\n\n` +
        `› Quem quiser jogar digite: *!cdentrar*\n` +
        `› Para sortear papéis no privado e começar: *!cdiniciar*`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'cdentrar') {
    if (!sala.ativa) {
      await sock.sendMessage(from, { text: decorarNatal('Cidade Dorme', 'Nenhuma sala aberta! Crie uma com *!cdcriar*.') }, { quoted: msg });
      return true;
    }
    if (!sala.jogadores.some(j => j.id === sender)) {
      sala.jogadores.push({ id: sender, nome: pushName, papel: null, vivo: true });
      saveDB('cidade_dorme', db);
    }
    await sock.sendMessage(from, {
      text: decorarNatal('Novo Jogador na Cidade', `✦ *${pushName}* entrou! (${sala.jogadores.length} jogadores)\n◈ Lista: ${sala.jogadores.map(j => j.nome).join(', ')}`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'cdsair') {
    sala.jogadores = sala.jogadores.filter(j => j.id !== sender);
    saveDB('cidade_dorme', db);
    await sock.sendMessage(from, { text: decorarNatal('Cidade Dorme', `*${pushName}* saiu da sala.`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'cdiniciar') {
    if (sala.jogadores.length < 3) {
      await sock.sendMessage(from, { text: decorarNatal('Jogadores Insuficientes', 'Precisa de pelo menos *3 jogadores* para sortear os papéis! Peça pra galera digitar *!cdentrar*.') }, { quoted: msg });
      return true;
    }
    const basePapeis = ['Assassino', 'Detetive', 'Anjo / Médico', 'Bruxa', 'Bobo da Corte', 'Guardião do Tempo', 'Espião'];
    const deck = [];
    for (let i = 0; i < sala.jogadores.length; i++) {
      deck.push(i < basePapeis.length ? basePapeis[i] : 'Cidadão');
    }
    deck.sort(() => Math.random() - 0.5);

    let enviados = 0;
    for (let i = 0; i < sala.jogadores.length; i++) {
      sala.jogadores[i].papel = deck[i];
      sala.jogadores[i].vivo = true;
      try {
        await sock.sendMessage(sala.jogadores[i].id, {
          text: decorarNatal('Seu Papel Secreto (Cidade Dorme)', `✦ *${sala.jogadores[i].nome}*, seu papel nesta partida é:\n\n♛ *${deck[i].toUpperCase()}*\n\n» _Não mostre para ninguém no grupo!_`)
        });
        enviados++;
      } catch {}
    }
    sala.fase = 'Noite 1';
    sala.rodada = 1;
    sala.votos = {};
    saveDB('cidade_dorme', db);

    await sock.sendMessage(from, {
      text: decorarNatal(
        'A Cidade Dorme...',
        `✦ Os papéis secretos foram sorteados e enviados no privado (*${enviados}/${sala.jogadores.length}*)!\n` +
        `◈ *Fase Atual:* ${sala.fase}\n` +
        `◈ _${escolher(EVENTOS_NOITE)}_\n\n` +
        `› Use *!cdmeupapel* (no privado), *!cddia*, *!cdtribunal* ou *!cdvotar <nome>*.`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'cdnoite' || cmd === 'cddormir') {
    sala.rodada += 1;
    sala.fase = `Noite ${sala.rodada}`;
    sala.votos = {};
    saveDB('cidade_dorme', db);
    await sock.sendMessage(from, {
      text: decorarNatal(`Noite ${sala.rodada} · A Cidade Dorme`, `◈ _Fechem os olhos..._\n${escolher(EVENTOS_NOITE)}\n\n» Assassino, Detetive e Anjo: enviem suas escolhas ao narrador!`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'cddia' || cmd === 'cdacordar') {
    sala.fase = `Dia ${sala.rodada || 1}`;
    saveDB('cidade_dorme', db);
    await sock.sendMessage(from, {
      text: decorarNatal(`Amanheceu · ${sala.fase}`, `✦ O sol nasce sobre a cidade gelada. Todos acordam e olham em volta para ver quem sobreviveu!\n› Abram o debate e usem *!cdtribunal* para votar!`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'cdtribunal') {
    sala.fase = `Tribunal (Dia ${sala.rodada || 1})`;
    sala.votos = {};
    saveDB('cidade_dorme', db);
    const vivos = sala.jogadores.filter(j => j.vivo).map((j, i) => `${i + 1}. ${j.nome}`).join('\n') || 'Sem jogadores';
    await sock.sendMessage(from, {
      text: decorarNatal('Tribunal Aberto', `◈ Hora da votação! Quem é o suspeito?\n\n${vivos}\n\n› Vote usando: *!cdvotar <nome>*\n› Encerre a contagem com: *!cdresultado*`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'cdvotar') {
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal('Votação', 'Digite o nome de quem você suspeita: *!cdvotar <nome>*') }, { quoted: msg });
      return true;
    }
    sala.votos[sender] = { eleitor: pushName, alvo: textoArg };
    saveDB('cidade_dorme', db);
    await sock.sendMessage(from, { text: decorarNatal('Voto Registrado', `✦ *${pushName}* votou em *${textoArg}*!\n◈ Total de votos até agora: *${Object.keys(sala.votos).length}*`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'cdresultado') {
    const contagem = {};
    Object.values(sala.votos).forEach(v => {
      const k = v.alvo.toLowerCase();
      contagem[k] = { nome: v.alvo, qtd: (contagem[k]?.qtd || 0) + 1 };
    });
    const ord = Object.values(contagem).sort((a, b) => b.qtd - a.qtd);
    const txt = ord.length
      ? ord.map((x, i) => `${i + 1}º ◈ *${x.nome}* — ${x.qtd} voto(s)`).join('\n')
      : 'Nenhum voto computado ainda!';
    await sock.sendMessage(from, { text: decorarNatal('Resultado do Tribunal', txt) }, { quoted: msg });
    return true;
  }

  if (cmd === 'cdeliminar' && textoArg) {
    const alvo = sala.jogadores.find(j => j.nome.toLowerCase().includes(textoArg.toLowerCase()));
    if (alvo) {
      alvo.vivo = false;
      sala.eliminados.push(alvo.nome);
      saveDB('cidade_dorme', db);
      await sock.sendMessage(from, {
        text: decorarNatal('Eliminação Confirmada', `◈ *${alvo.nome}* foi eliminado(a) da cidade...\n✦ Seu papel revelado era: *${alvo.papel || 'Desconhecido'}*!`)
      }, { quoted: msg });
      return true;
    }
  }

  if (cmd === 'cdreviver' && textoArg) {
    const alvo = sala.jogadores.find(j => j.nome.toLowerCase().includes(textoArg.toLowerCase()));
    if (alvo) {
      alvo.vivo = true;
      saveDB('cidade_dorme', db);
      await sock.sendMessage(from, { text: decorarNatal('Salvo pelo Anjo!', `✦ *${alvo.nome}* retornou ao jogo!`) }, { quoted: msg });
      return true;
    }
  }

  if (cmd === 'cdmeupapel') {
    const eu = sala.jogadores.find(j => j.id === sender);
    await sock.sendMessage(sender, {
      text: decorarNatal('Consulta Secreta', eu?.papel ? `✦ Seu papel atual é: *${eu.papel}*` : 'Você ainda não tem papel sorteado.')
    });
    return true;
  }

  if (cmd === 'cdlista' || cmd === 'cdvivos' || cmd === 'cdstatus') {
    const vivos = sala.jogadores.filter(j => j.vivo).map(j => `✦ ${j.nome}`).join('\n') || 'Nenhum';
    const mortos = sala.jogadores.filter(j => !j.vivo).map(j => `✕ ${j.nome} (${j.papel || '?'})`).join('\n') || 'Nenhum';
    await sock.sendMessage(from, {
      text: decorarNatal(`Status · ${sala.fase}`, `◈ *Narrador:* ${sala.narrador || 'Automático'}\n\n*Vivos:*\n${vivos}\n\n*Eliminados:*\n${mortos}`)
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'cdencerrar' || cmd === 'cdvencedor') {
    const vencedor = textoArg || 'Cidade';
    sala.jogadores.filter(j => j.vivo).forEach(j => {
      if (!db.ranking[j.id]) db.ranking[j.id] = { nome: j.nome, wins: 0 };
      db.ranking[j.id].wins += 1;
    });
    sala.ativa = false;
    saveDB('cidade_dorme', db);
    await sock.sendMessage(from, { text: decorarNatal('Fim de Partida!', `♛ *Vitória de:* ${vencedor}!\n✦ Sobreviventes pontuaram no *!cdranking*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'cdranking') {
    const entries = Object.entries(db.ranking).sort((a, b) => b[1].wins - a[1].wins).slice(0, 10);
    const mentions = entries.map(([id]) => id);
    const txt = entries.length ? entries.map(([id, u], i) => `${i + 1}º ♛ @${id.split('@')[0]} — ${u.wins} vitória(s)`).join('\n') : 'Nenhuma partida encerrada ainda!';
    await sock.sendMessage(from, { text: decorarNatal('Ranking Cidade Dorme', txt), mentions }, { quoted: msg });
    return true;
  }

  if (cmd === 'cdpapeis') {
    const lista = Object.entries(PAPEIS_INFO).map(([k, v]) => `✦ *${v.nome}* (${v.lado}) › !${k}`).join('\n');
    await sock.sendMessage(from, { text: decorarNatal('Papéis Disponíveis', lista) }, { quoted: msg });
    return true;
  }

  const extras = {
    cdmortos: `◈ Eliminados: ${sala.jogadores.filter(j => !j.vivo).map(j => j.nome).join(', ') || 'Ninguém caiu ainda!'}`,
    cdacusar: `◈ *ACUSAÇÃO!* *${pushName}* apontou o dedo para *${textoArg || 'o suspeito silencioso'}* no meio do tribunal!`,
    cddefender: `✦ *DEFESA:* *${pushName}* garantiu ter um álibi irrefutável na última noite!`,
    cdalibi: `◈ *Álibi gerado:* _"${escolher(['Estava ouvindo guitarra no cais na hora do ocorrido.', 'Fiquei tomando chocolate quente perto da lareira o tempo todo.', 'Vi uma sombra correndo em direção à praça, não podia ser eu!'])}"_`,
    cdpista: `◈ *Pista do Narrador:* _${escolher(['Uma luva preta caiu perto da fonte.', 'Havia pegadas pequenas na neve fresca.', 'Alguém esqueceu um bilhete rasgado no banco.'])}_`,
    cdevento: escolher(EVENTOS_NOITE),
    cdapocalipse: escolher(EVENTOS_APOCALIPSE),
    cdmodochaos: '◈ *MODO CAOS ATIVADO!* Papéis especiais (Bobo, Guardião do Tempo e Falso Soberano) liberados na mesa!',
    cdsortearnarrador: `✦ O narrador sorteado para esta rodada é: *${sala.jogadores.length ? escolher(sala.jogadores).nome : pushName}*!`,
    cdsilencio: '◈ *SILÊNCIO NA CIDADE!* Todos dormem — proibida qualquer mensagem até o dia amanhecer!',
    cdregras: '1. Crie a sala (*!cdcriar*) e chame todos (*!cdentrar*)\n2. Sorteie os papéis no privado (*!cdiniciar*)\n3. Alterne *!cdnoite*, *!cddia* e *!cdtribunal*\n4. Vote nos suspeitos com *!cdvotar <nome>* e apure com *!cdresultado*!',
    cdnarrar: `◈ _${textoArg || escolher(EVENTOS_NOITE)}_`
  };

  await sock.sendMessage(from, {
    text: decorarNatal(`Cidade Dorme · ${cmd}`, extras[cmd] || `✦ Comando *!${cmd}* executado na partida!`)
  }, { quoted: msg });
  return true;
}

module.exports = { handleCidadeDorme, ALL_CIDADEDORME_COMMANDS };
