const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');

const INSTRUMENTOS = {
  tocarguitarra: 'Guitarra Elétrica (Estilo Luka!)',
  tocarviolao: 'Violão Acústico',
  tocarbateria: 'Bateria Rock',
  tocarpiano: 'Piano de Cauda',
  tocarbaixo: 'Contrabaixo',
  tocarviolino: 'Violino Clássico',
  tocarsax: 'Saxofone Jazz',
  tocarflautadoce: 'Flauta Mágica',
  tocarteclado: 'Sintetizador Neon',
  tocarukulele: 'Ukulele Natalino',
  tocarharpa: 'Harpa Celestial',
  tocartrompete: 'Trompete Festivo'
};

const ESTILOS = ['Rock Alternativo', 'Pop Parisiense', 'Jazz Natalino', 'Eletrônica', 'Indie Acústico', 'MPB', 'Rap Freestyle', 'Lo-Fi de Neve'];

const ALL_MUSICA_COMMANDS = [
  'minhabanda', 'criarbanda', 'nomebanda', 'estilobanda', 'ensaiar', 'compor',
  'gravaralbum', 'lancarsingle', 'fazershow', 'turnemundial', 'showparis', 'shownatal',
  'afinar', 'solodeguitarra', 'acorde', 'ritmo', 'freestyle', 'batalharima',
  'clipe', 'discoouro', 'discodiamante', 'fas', 'autografo', 'entrevistabanda',
  'festival', 'soundcheck', 'playlistnatal', 'rankmusica',
  'melodiaalma', 'partitura', 'palheta', 'amplificador', 'pedaleira',
  'gravarvoz', 'dueto', 'acustico', 'turneparis', 'camarim',
  ...Object.keys(INSTRUMENTOS)
];

function getBanda(db, userId, pushName) {
  if (!db[userId]) {
    db[userId] = {
      lider: pushName,
      nome: `Banda ${pushName.split(' ')[0]}`,
      estilo: 'Rock Alternativo',
      instrumento: 'Guitarra Elétrica (Estilo Luka!)',
      fas: 100,
      albuns: [],
      shows: 0,
      fama: 1
    };
  }
  db[userId].lider = pushName;
  return db[userId];
}

async function handleMusica(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_MUSICA_COMMANDS.includes(cmd)) return false;

  const db = loadDB('musica_db', {});
  const b = getBanda(db, sender, pushName);
  const textoArg = args.join(' ').trim();

  if (INSTRUMENTOS[cmd]) {
    b.instrumento = INSTRUMENTOS[cmd];
    const novosFas = Math.floor(Math.random() * 45) + 15;
    b.fas += novosFas;
    saveDB('musica_db', db);
    await sock.sendMessage(from, {
      text: decorarNatal(
        `🎵 TOCANDO ${INSTRUMENTOS[cmd].toUpperCase()}`,
        `🎶 *${pushName}* mandou uma melodia arrepiante no(a) *${INSTRUMENTOS[cmd]}*!\n✨ A plateia aplaudiu de pé! *+${novosFas} novos fãs* (Total: ${b.fas})`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'criarbanda' || cmd === 'nomebanda') {
    if (textoArg) b.nome = textoArg.slice(0, 28);
    saveDB('musica_db', db);
    await sock.sendMessage(from, { text: decorarNatal('🎸 BANDA REGISTRADA!', `🎤 Sua banda agora se chama *${b.nome}* (${b.estilo})!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'estilobanda') {
    b.estilo = textoArg || escolher(ESTILOS);
    saveDB('musica_db', db);
    await sock.sendMessage(from, { text: decorarNatal('🎧 ESTILO MUSICAL', `🎵 *${b.nome}* agora toca *${b.estilo}*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'minhabanda' || cmd === 'fas') {
    await sock.sendMessage(from, {
      text: decorarNatal(
        `🎸 ESTÚDIO: ${b.nome.toUpperCase()}`,
        `🎤 *Artista:* ${pushName}\n🎵 *Estilo:* ${b.estilo}\n🎸 *Instrumento Principal:* ${b.instrumento}\n` +
        `🌟 *Fãs:* ${b.fas.toLocaleString('pt-BR')} | 🏆 *Fama Nv.* ${b.fama}\n` +
        `🏟️ *Shows Realizados:* ${b.shows}\n💿 *Álbuns (${b.albuns.length}):* ${b.albuns.slice(-5).join(', ') || 'Nenhum ainda (!gravaralbum)'}`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'gravaralbum' || cmd === 'lancarsingle') {
    const titulo = textoArg || escolher(['Melodia da Neve', 'Noite em Paris', 'Acordes de Natal', 'Segunda Chance', 'Estrelas do Sena']);
    if (!b.albuns.includes(titulo)) b.albuns.push(titulo);
    const ganho = cmd === 'gravaralbum' ? Math.floor(Math.random() * 400) + 200 : Math.floor(Math.random() * 180) + 80;
    b.fas += ganho;
    b.fama = Math.floor(b.fas / 500) + 1;
    saveDB('musica_db', db);
    await sock.sendMessage(from, {
      text: decorarNatal(
        cmd === 'gravaralbum' ? '💿 NOVO ÁLBUM LANÇADO!' : '🎶 NOVO SINGLE NO TOP 1!',
        `🔥 *"${titulo}"* da banda *${b.nome}* explodiu nas paradas!\n📈 *+${ganho} fãs* | Total: *${b.fas} fãs*`
      )
    }, { quoted: msg });
    return true;
  }

  if (['fazershow', 'turnemundial', 'showparis', 'shownatal', 'festival'].includes(cmd)) {
    const mult = cmd === 'turnemundial' ? 3 : cmd === 'festival' ? 2 : 1;
    const ganho = (Math.floor(Math.random() * 250) + 120) * mult;
    b.shows += 1;
    b.fas += ganho;
    b.fama = Math.floor(b.fas / 500) + 1;
    saveDB('musica_db', db);
    await sock.sendMessage(from, {
      text: decorarNatal(
        `🏟️ SHOW LOTADO! (${cmd.toUpperCase()})`,
        `🎸 *${b.nome}* incendiou o palco com *${b.instrumento}*!\n🌟 Público cantando junto sob luzes de Natal!\n📈 *+${ganho} fãs* | Shows: *${b.shows}*`
      )
    }, { quoted: msg });
    return true;
  }

  if (cmd === 'rankmusica') {
    const entries = Object.entries(db).sort((a, b) => b[1].fas - a[1].fas).slice(0, 10);
    const mentions = entries.map(([id]) => id);
    const txt = entries.length
      ? entries.map(([id, x], i) => `${i + 1}º ♪ *${x.nome}* (@${id.split('@')[0]}) — *${x.fas} fãs* │ ${x.shows} shows`).join('\n')
      : 'Nenhuma banda estreou ainda! Use *!tocar guitarra* ou *!fazershow*!';
    await sock.sendMessage(from, { text: decorarNatal('Top 10 Artistas do Grupo', txt), mentions }, { quoted: msg });
    return true;
  }

  const extras = {
    ensaiar: `🎧 *${b.nome}* ensaiou por 3 horas no barco Liberty! Sintonia da banda em 100%!`,
    compor: `📝 Nova letra composta por *${pushName}*: _"Sob as luzes de Natal em Paris, cada nota encontra seu caminho..."_`,
    afinar: `🔧 Todas as cordas afinadas em 440Hz com precisão perfeita!`,
    solodeguitarra: `⚡🎸 *${pushName}* mandou um SOLO DE GUITARRA épico que fez até a neve vibrar!`,
    acorde: `🎼 Acorde sorteado para sua música: *${escolher(['C (Dó Maior)', 'G (Sol Maior)', 'Am (Lá Menor)', 'Em7 (Mi Menor com Sétima)', 'Fmaj7 (Fá Maior 7)', 'D (Ré Maior)'])}*`,
    ritmo: `🥁 Batida definida: *${escolher(['120 BPM Rock Animado', '85 BPM Lo-Fi Relaxante', '140 BPM Pop Natalino', '98 BPM Acústico Suave'])}*`,
    freestyle: `🎤 *FREESTYLE:* _"No grupo de Natal a rima não para, ${pushName} no microfone manda a letra mais rara!"_`,
    batalharima: `🔥 *BATALHA DE RIMA!* ${pushName} mandou versos pesados e a plateia gritou: OHHHHH!!`,
    clipe: `🎬 Videoclipe gravado na Torre Eiffel nevada bateu 1 milhão de visualizações!`,
    discoouro: b.fas >= 1000 ? `🥇 *DISCO DE OURO* conquistado por *${b.nome}* (${b.fas} fãs)!` : `💿 Você tem ${b.fas} fãs! Alcance 1.000 fãs para o Disco de Ouro!`,
    discodiamante: b.fas >= 5000 ? `💎 *DISCO DE DIAMANTE* para *${b.nome}*!` : `💎 Faltam ${Math.max(0, 5000 - b.fas)} fãs para o Disco de Diamante!`,
    autografo: `✍️ *${pushName}* distribuiu autógrafos e selfies na saída do show!`,
    entrevistabanda: `🎙️ *Entrevista:* "${b.nome} promete um álbum especial de Natal cheio de surpresas!"`,
    soundcheck: `🔊 Som testado! Microfones, bateria e guitarra perfeitos pro show!`,
    playlistnatal: `🎄 *Playlist Natalina de ${b.nome}:*\n1. Jingle Bell Rock\n2. Melodia de Paris\n3. Neve no Rio Sena\n4. Estrela Guia Acústica`
  };

  await sock.sendMessage(from, { text: decorarNatal(`🎵 MÚSICA: ${cmd.toUpperCase()}`, extras[cmd] || `🎶 *${b.nome}* brilhou no palco!`) }, { quoted: msg });
  return true;
}

module.exports = { handleMusica, ALL_MUSICA_COMMANDS };
