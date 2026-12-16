const { decorarNatal } = require('../utils/natal');
const {
  sintetizarVozPersonagemBR,
  listarPersonagensVoz,
  salvarElevenLabsKey,
  salvarVozPersonagemElevenLabs
} = require('../utils/voiceAIV38');
const { gerarCardUniversalAutoAsync } = require('../utils/cardsV23');

const ALL_VOZES_V38_COMMANDS = [
  'vozluka', 'luka', 'vozviperion', 'dublarluka',
  'vozia', 'dublar', 'labs', 'elevenlabs', 'personagemfala',
  'listavozes', 'setelevenlabs', 'setvozluka', 'setvozpersonagem'
];

async function handleVozesV38(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_VOZES_V38_COMMANDS.includes(cmd)) return false;

  const textoArg = args.join(' ').trim();

  if (cmd === 'setvozluka' || cmd === 'setvozpersonagem') {
    if (!msg.key?.fromMe) {
      await sock.sendMessage(from, { text: decorarNatal('🔒 Clonagem de Voz', 'Apenas o número principal do bot pode configurar Voice IDs!') }, { quoted: msg });
      return true;
    }
    if (cmd === 'setvozluka') {
      if (!textoArg) {
        await sock.sendMessage(from, {
          text: decorarNatal('🎸 Voice ID Clonado do Luka', 'Cole o Voice ID clonado do Luka no ElevenLabs:\n› *!setvozluka <voice_id>*\n_(Configure também sua chave com !setelevenlabs <api_key>)_')
        }, { quoted: msg });
        return true;
      }
      salvarVozPersonagemElevenLabs('luka', textoArg);
      await sock.sendMessage(from, { text: decorarNatal('✅ Voice ID do Luka Salvo!', `✦ Agora *!vozluka* usará o Voice ID clonado \`${textoArg.slice(0, 24)}\`!`) }, { quoted: msg });
      return true;
    }
    const [pNm, vId] = args;
    if (!pNm || !vId) {
      await sock.sendMessage(from, { text: decorarNatal('🎙️ Voice ID de Personagem', 'Ex: *!setvozpersonagem peppa <voice_id_elevenlabs>*') }, { quoted: msg });
      return true;
    }
    salvarVozPersonagemElevenLabs(pNm, vId);
    await sock.sendMessage(from, { text: decorarNatal('✅ Voice ID Salvo!', `✦ *!vozia ${pNm}: ...* agora usará o Voice ID clonado \`${vId}\`!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'setelevenlabs') {
    if (!msg.key?.fromMe) {
      await sock.sendMessage(from, { text: decorarNatal('🔒 Chave ElevenLabs', 'Apenas o número principal do bot pode configurar a chave ElevenLabs!') }, { quoted: msg });
      return true;
    }
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal('🎙️ Configurar ElevenLabs (Opcional)', 'O bot já usa vozes neurais PT-BR gratuitas! Se quiser conectar sua conta ElevenLabs:\n› *!setelevenlabs sk_sua_chave_aqui*') }, { quoted: msg });
      return true;
    }
    salvarElevenLabsKey(textoArg);
    await sock.sendMessage(from, { text: decorarNatal('🎙️ ElevenLabs Conectado!', '✦ Chave salva! Os comandos *!vozluka* e *!vozia* agora usam ElevenLabs Multilingual v2!') }, { quoted: msg });
    return true;
  }

  if (cmd === 'listavozes') {
    const lista = listarPersonagensVoz();
    const txt =
      lista.map(v => `🎙️ *${v.nome}* — _${v.estilo}_`).join('\n') +
      `\n\n✨ *Dica:* Você pode escrever *QUALQUER* personagem mesmo fora desta lista — a IA detecta automaticamente a voz na dublagem brasileira!\n› Ex: *!vozia Peppa Pig: oi gente eu sou a peppinha*\n› Ex: *!vozluka A música sempre encontra o caminho certo*`;
    await sock.sendMessage(from, { text: decorarNatal(`🎙️ Estúdio de Vozes BR (${lista.length}+)`, txt) }, { quoted: msg });
    return true;
  }

  // ==================== 1. VOZ DO LUKA COUFFAINE (DUBLAGEM BR) ====================
  if (['vozluka', 'luka', 'vozviperion', 'dublarluka'].includes(cmd)) {
    if (!textoArg) {
      await sock.sendMessage(from, {
        text: decorarNatal('🎸 Voz do Luka Couffaine (Dublagem BR)', 'Escreva a frase que o Luka deve falar!\n› Ex: *!vozluka A música sempre encontra o caminho certo para o coração.*')
      }, { quoted: msg });
      return true;
    }
    await sock.sendMessage(from, { react: { text: '🎸', key: msg.key } }).catch(() => {});
    try {
      const res = await sintetizarVozPersonagemBR('luka', textoArg);
      await sock.sendMessage(from, {
        audio: res.buffer,
        mimetype: res.mimetype,
        ptt: res.ptt
      }, { quoted: msg });
    } catch (e) {
      await sock.sendMessage(from, { text: decorarNatal('🎸 Voz do Luka', `✕ Não consegui gerar o áudio agora: ${e.message}`) }, { quoted: msg });
    }
    return true;
  }

  // ==================== 2. ESTÚDIO LABS · !vozia <Personagem>: <frase> ====================
  if (['vozia', 'dublar', 'labs', 'elevenlabs', 'personagemfala'].includes(cmd)) {
    if (!textoArg) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          '🎙️ Estúdio Voz IA · Dublagem Brasileira',
          'Escolha qualquer personagem e escreva o que ele deve falar!\n\n' +
          '▸ *!vozia Peppa Pig: oi gente eu sou a peppinha*\n' +
          '▸ *!vozia Goku: oi, eu sou o Goku! Vamos treinar!*\n' +
          '▸ *!vozia Bob Esponja: estou pronto, estou pronto!*\n' +
          '▸ *!vozia Darth Vader: eu sou o seu pai*\n' +
          '▸ *!vozluka <frase>* — Voz direta do Luka Couffaine\n' +
          '▸ *!listavozes* — Ver 30+ vozes prontas em PT-BR!'
        )
      }, { quoted: msg });
      return true;
    }

    let personagem = 'Narrador';
    let frase = textoArg;
    if (textoArg.includes(':')) {
      const idx = textoArg.indexOf(':');
      personagem = textoArg.slice(0, idx).trim() || 'Narrador';
      frase = textoArg.slice(idx + 1).trim();
    } else if (textoArg.includes('|')) {
      const idx = textoArg.indexOf('|');
      personagem = textoArg.slice(0, idx).trim() || 'Narrador';
      frase = textoArg.slice(idx + 1).trim();
    } else {
      const toks = textoArg.split(/\s+/);
      if (toks.length >= 2) {
        personagem = toks[0];
        frase = toks.slice(1).join(' ');
      }
    }

    if (!frase) {
      await sock.sendMessage(from, { text: decorarNatal('🎙️ Voz IA', 'Separe o personagem e a fala com `:`!\n› Ex: *!vozia Peppa Pig: oi gente eu sou a peppinha*') }, { quoted: msg });
      return true;
    }

    await sock.sendMessage(from, { react: { text: '🎙️', key: msg.key } }).catch(() => {});
    try {
      const res = await sintetizarVozPersonagemBR(personagem, frase);
      if (res.perfil?.descobertoWeb) {
        await sock.sendMessage(from, {
          text: decorarNatal(`🎙️ Personagem Encontrado · ${personagem}`, `✦ *Perfil Vocal BR montado via Busca + IA:*
▸ *Personagem:* ${res.perfil.nome}
▸ *Referência:* ${res.perfil.estilo}
▸ *Enviando nota de voz agora...*`)
        }, { quoted: msg }).catch(() => {});
      }
      await sock.sendMessage(from, {
        audio: res.buffer,
        mimetype: res.mimetype,
        ptt: res.ptt
      }, { quoted: msg });
    } catch (e) {
      await sock.sendMessage(from, { text: decorarNatal('🎙️ Estúdio Voz IA', `✕ ${e.message}`) }, { quoted: msg });
    }
    return true;
  }

  return false;
}

module.exports = {
  handleVozesV38,
  ALL_VOZES_V38_COMMANDS
};
