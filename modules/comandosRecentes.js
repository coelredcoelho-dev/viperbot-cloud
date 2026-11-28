const axios = require('axios');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { decorarNatal, escolher, barraProgresso } = require('../utils/natal');
const { gerarCardQuote, gerarCardBoasVindas } = require('../utils/graphics');
const { criarStickerRapido } = require('../utils/mediaEngine');
const { enviarStatusNoGrupo } = require('../utils/groupStatus');
const { loadDB } = require('../utils/db');

const ALL_RECENTES_COMMANDS = [
  'quote', 'fraseimg', 'tts', 'falarvoz', 'confissao', 'match', 'tinder',
  'verunica', 'revelarfoto', 'statusmencionar', 'testarbemvindo',
  'tempojunto', 'roletarussa2', 'climarpg', 'perfilinsta', 'desafiorpg',
  'frasedia', 'sortearcasal'
];

function desembrulhar(raw) {
  let m = raw;
  if (!m) return null;
  if (m.ephemeralMessage?.message) m = m.ephemeralMessage.message;
  if (m.viewOnceMessage?.message) m = m.viewOnceMessage.message;
  if (m.viewOnceMessageV2?.message) m = m.viewOnceMessageV2.message;
  if (m.viewOnceMessageV2Extension?.message) m = m.viewOnceMessageV2Extension.message;
  return m;
}

async function handleComandosRecentes(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_RECENTES_COMMANDS.includes(cmd)) return false;

  const textoArg = args.join(' ').trim();
  const m = desembrulhar(msg.message);
  const ctxInfo = m?.extendedTextMessage?.contextInfo;
  const quotedRaw = ctxInfo?.quotedMessage;
  const quoted = desembrulhar(quotedRaw);

  // 1. !quote / !fraseimg — Cria figurinha/card de citação com foto de perfil e frase da mensagem respondida!
  if (cmd === 'quote' || cmd === 'fraseimg') {
    const textoCitado =
      quoted?.conversation ||
      quoted?.extendedTextMessage?.text ||
      quoted?.imageMessage?.caption ||
      textoArg;

    if (!textoCitado) {
      await sock.sendMessage(from, {
        text: decorarNatal('Quote / Citação', '◈ *Responda* uma mensagem (ou digite *!quote Sua frase aqui*) para gerar a imagem/figurinha de citação com foto de perfil!')
      }, { quoted: msg });
      return true;
    }

    const autorJid = ctxInfo?.participant || sender;
    const autorNome = autorJid === sender ? pushName : `@${autorJid.split('@')[0]}`;
    let avatarUrl = null;
    try { avatarUrl = await sock.profilePictureUrl(autorJid, 'image'); } catch {}

    try {
      const png = await gerarCardQuote({ nome: autorNome, avatarUrl, texto: textoCitado });
      if (cmd === 'quote') {
        const webp = await criarStickerRapido(png, { ext: 'png', animado: false, packname: '𝒱𝒾𝓅𝑒𝓇𝐵𝑜𝓉 · Quote', author: pushName });
        await sock.sendMessage(from, { sticker: webp }, { quoted: msg });
      } else {
        await sock.sendMessage(from, { image: png, caption: decorarNatal('Citação Gerada', `✦ Frase eternizada de *${autorNome}*!`) }, { quoted: msg });
      }
    } catch (err) {
      await sock.sendMessage(from, { text: decorarNatal('Quote', `✕ ${err.message}`) }, { quoted: msg });
    }
    return true;
  }

  // 2. !tts / !falarvoz — Converte texto em áudio falado (PT-BR) e envia no WhatsApp!
  if (cmd === 'tts' || cmd === 'falarvoz') {
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal('Texto para Voz (TTS)', 'Digite a frase para o bot falar em voz alta!\n› Ex: *!tts Boa noite galera, hora do RPG!*') }, { quoted: msg });
      return true;
    }
    try {
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(textoArg.slice(0, 200))}&tl=pt-BR&client=tw-ob`;
      const res = await axios.get(url, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        responseType: 'arraybuffer',
        timeout: 10000
      });
      await sock.sendMessage(from, {
        audio: Buffer.from(res.data),
        mimetype: 'audio/mpeg',
        ptt: false
      }, { quoted: msg });
    } catch {
      await sock.sendMessage(from, { text: decorarNatal('TTS', '✕ Não consegui gerar o áudio agora. Tente uma frase mais curta!') }, { quoted: msg });
    }
    return true;
  }

  // 3. !confissao — Confissão anônima estilizada no chat (apaga a mensagem original se o bot for admin!)
  if (cmd === 'confissao') {
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal('Confissão Anônima', 'Escreva sua confissão após o comando!\n› Ex: *!confissao Eu secretamente amo comer panetone de madrugada*') }, { quoted: msg });
      return true;
    }
    try { await sock.sendMessage(from, { delete: msg.key }); } catch {}
    await sock.sendMessage(from, {
      text: decorarNatal('Confissão Anônima ✉', `«♪ “_${textoArg.slice(0, 350)}_” ♪»\n\n◈ _Enviada anonimamente ao mural do grupo... quem será?_`)
    });
    return true;
  }

  // 4. !match / !tinder / !sortearcasal — Forma um casal/dupla aleatória mencionando 2 membros do grupo!
  if (['match', 'tinder', 'sortearcasal'].includes(cmd)) {
    if (!from.endsWith('@g.us')) {
      await sock.sendMessage(from, { text: decorarNatal('Match', '◈ Use este comando dentro de um grupo para sortear 2 membros!') }, { quoted: msg });
      return true;
    }
    try {
      const meta = await sock.groupMetadata(from);
      const parts = (meta?.participants || []).map(p => p.id);
      if (parts.length < 2) throw new Error('Grupo com poucos membros.');
      const emb = [...parts].sort(() => Math.random() - 0.5);
      const [a, b] = [emb[0], emb[1]];
      const pct = Math.floor(Math.random() * 41) + 60;
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Deu Match! ♡',
          `✦ @${a.split('@')[0]}  ♡  @${b.split('@')[0]}\n\n◈ ${barraProgresso(pct, 100, 10)}\n♪ _${escolher(['Química instantânea detectada!', 'Já podem marcar o casamento com !casar!', 'Dupla perfeita pra dominar o chat!'])}_`
        ),
        mentions: [a, b]
      }, { quoted: msg });
    } catch {
      await sock.sendMessage(from, { text: decorarNatal('Match', '✕ Não consegui listar os membros do grupo agora.') }, { quoted: msg });
    }
    return true;
  }

  // 5. !verunica / !revelarfoto — Extrai e reenvia mídia respondida (incluindo visualização única!)
  if (cmd === 'verunica' || cmd === 'revelarfoto') {
    if (!quoted) {
      await sock.sendMessage(from, { text: decorarNatal('Revelar Mídia', '◈ *Responda* uma foto ou vídeo (inclusive de visualização única) com *!verunica*!') }, { quoted: msg });
      return true;
    }
    try {
      if (quoted.imageMessage) {
        const stream = await downloadContentFromMessage(quoted.imageMessage, 'image');
        let buf = Buffer.from([]); for await (const c of stream) buf = Buffer.concat([buf, c]);
        await sock.sendMessage(from, { image: buf, caption: decorarNatal('Mídia Revelada', '✦ Imagem extraída com sucesso!') }, { quoted: msg });
      } else if (quoted.videoMessage) {
        const stream = await downloadContentFromMessage(quoted.videoMessage, 'video');
        let buf = Buffer.from([]); for await (const c of stream) buf = Buffer.concat([buf, c]);
        await sock.sendMessage(from, { video: buf, caption: decorarNatal('Mídia Revelada', '✦ Vídeo extraído com sucesso!') }, { quoted: msg });
      } else {
        await sock.sendMessage(from, { text: decorarNatal('Revelar Mídia', '✕ A mensagem respondida não tem imagem ou vídeo.') }, { quoted: msg });
      }
    } catch (err) {
      await sock.sendMessage(from, { text: decorarNatal('Revelar Mídia', `✕ Não foi possível extrair: ${err.message}`) }, { quoted: msg });
    }
    return true;
  }

  // 6. !statusmencionar — Posta Status no grupo E avisa mencionando o grupo!
  if (cmd === 'statusmencionar') {
    if (!from.endsWith('@g.us')) {
      await sock.sendMessage(from, { text: decorarNatal('Status + Menção', '◈ Use este comando dentro de um grupo!') }, { quoted: msg });
      return true;
    }
    const txt = textoArg || `✦ Novo aviso nos Status do grupo enviado por ${pushName}!`;
    try {
      await enviarStatusNoGrupo(sock, from, { text: txt, color: 'viper', font: 'sans' });
      const meta = await sock.groupMetadata(from);
      const mentions = (meta?.participants || []).map(p => p.id);
      await sock.sendMessage(from, {
        text: decorarNatal('Status Publicado + Grupo Avisado!', `📢 *${pushName}* acabou de postar um novo Status no grupo!\n◈ _"${txt}"_\n› Toquem na foto do grupo para visualizar!`),
        mentions
      }, { quoted: msg });
    } catch (err) {
      await sock.sendMessage(from, { text: decorarNatal('Status + Menção', `✕ ${err.message}`) }, { quoted: msg });
    }
    return true;
  }

  // 7. !testarbemvindo — Gera e mostra agora o novo Card Gráfico de Boas-Vindas!
  if (cmd === 'testarbemvindo') {
    let nomeGrupo = 'Nosso Grupo', totalMembros = 1, avatarUrl = null;
    try { avatarUrl = await sock.profilePictureUrl(sender, 'image'); } catch {}
    if (from.endsWith('@g.us')) {
      try {
        const meta = await sock.groupMetadata(from);
        nomeGrupo = meta?.subject || nomeGrupo;
        totalMembros = meta?.participants?.length || 1;
      } catch {}
    }
    const card = await gerarCardBoasVindas({ nome: pushName, avatarUrl, nomeGrupo, totalMembros });
    await sock.sendMessage(from, {
      image: card,
      caption: decorarNatal('Prévia · Card de Boas-Vindas', `✦ É assim que os novos membros serão recebidos quando *!autoboasvindas on* estiver ligado!`),
      mentions: [sender]
    }, { quoted: msg });
    return true;
  }

  // 8. !tempojunto — Mostra tempo de casamento no bot
  if (cmd === 'tempojunto') {
    const sdb = loadDB('social_db', {});
    const u = sdb[sender];
    await sock.sendMessage(from, {
      text: decorarNatal('Tempo de União ♡', u?.conjuge ? `✦ *${pushName}* e *${u.conjuge.nome}* estão casados desde *${u.casadoEm || 'hoje'}*! ♡` : '◈ Você ainda está solteiro(a) no bot! Use *!casar @pessoa*!')
    }, { quoted: msg });
    return true;
  }

  const extras = {
    roletarussa2: Math.random() < 0.17 ? `💥 *BANG!* *${pushName}* caiu na roleta russa de confete e pagou prenda!` : `✦ *CLIQUE!* *${pushName}* sobreviveu — passa a vez pro próximo!`,
    climarpg: `❄ *Clima RPG Sorteado:* ${escolher(['Nevasca iluminada sobre Paris', 'Tempestade de raios roxos no Sena', 'Névoa prateada nos telhados de Montmartre', 'Pôr do sol dourado na Torre Eiffel'])}`,
    perfilinsta: `📸 *Perfil Fake Estilizado:*\n✦ @${(textoArg || pushName).toLowerCase().replace(/\s+/g, '_')}\n◈ Seguidores: ${(Math.floor(Math.random()*900)+100)}K │ Seguindo: ${Math.floor(Math.random()*200)+20}\n♪ Bio: _“Vivendo no meu próprio ritmo · ∞”_`,
    desafiorpg: `🎭 *Desafio de Cena:* Escreva sua próxima ação de RPG sem usar a palavra *"olhar"* e incluindo um detalhe do cenário!`,
    frasedia: `✦ _“${escolher(['Cada dia traz uma segunda chance disfarçada de começo simples.', 'A música certa muda o rumo de qualquer tarde difícil.', 'Grandes histórias começam quando alguém decide tentar.'])}”_`
  };

  await sock.sendMessage(from, { text: decorarNatal(`Recentes · ${cmd}`, extras[cmd] || '✦ Comando executado!') }, { quoted: msg });
  return true;
}

module.exports = { handleComandosRecentes, ALL_RECENTES_COMMANDS };
