const { decorarNatal, montarPlacaSimih, estilizarBoldItalic } = require('../utils/natal');
const { enviarInterativo, botaoRapido } = require('../utils/interactive');

const AJUDA_COMMANDS = ['ajuda', 'comojogar', 'como usar', 'comousar', 'tutorialbot', 'explicar'].map(c => c.replace(/\s+/g, ''));

async function handleAjuda(cmd, ctx) {
  const { sock, from, msg, pushName } = ctx;
  if (!AJUDA_COMMANDS.includes(cmd)) return false;

  const placaLuka = montarPlacaSimih({
    cabecalho: `🎸 *${estilizarBoldItalic('Luka Couffaine')}* · ${estilizarBoldItalic('Guia do Bot')} 🎶`,
    citacao: `Cada coração tem sua própria melodia; basta aprender a ouvir`,
    simbolosLinha: `🎸 🎶 🐍 🌊`,
    acao: `Luka encosta a guitarra no amplificador e sorri calmo explicando como tudo funciona`,
    fala: `Oi, ${pushName}! Vou te mostrar o jeito mais simples de usar o bot sem se perder`,
    posFala: `Luka toca um acorde suave e aponta para os botões do menu`,
    pensamento: `Com calma e organização, qualquer comando fica fácil de achar`
  });

  await sock.sendMessage(from, { text: placaLuka }, { quoted: msg });

  const guia =
    `1️⃣ *Abrir o Menu com Botões:*\n` +
    `Digite *!menu* e toque em *🐍 MENU ◈ LISTA 🎸*. Lá cada categoria mostra quantos comandos tem e, ao abrir, cada comando vem com sua explicação ao lado.\n\n` +
    `2️⃣ *Modo RPG (Sem Moedas!):*\n` +
    `• *!rpgon* ativa a cena, *!rpgturno* entra na fila, *!rpgproximo* passa a vez, *!d20* rola dado e *!rpgoff* pausa para criar fichas (*!criarficha*) ou tramas (*!gerartrama*).\n\n` +
    `3️⃣ *Golds & Vida Real:*\n` +
    `• Escolha profissão (*!empregoprogramador*), trabalhe (*!trabalhar*), pegue *!diario*, compre casa (*!casamansao*) e veículo (*!carroporsche*) e veja tudo em *!minhavida*.\n\n` +
    `4️⃣ *Figurinhas (512x512, até 20s e com Som):*\n` +
    `• Responda foto ou vídeo com *!s* / *!sticker* (quadrado cheio, até 20s).\n` +
    `• Use *!stickersom* ou *!ssom* num vídeo para mandar a figurinha + o som extraído.\n\n` +
    `5️⃣ *Vídeos, Música, Memes & Jogos:*\n` +
    `• *!youtube <link>* ou *!ytbusca <nome>* enviam o vídeo; *!play <nome>* envia o áudio.\n` +
    `• *!wasted @pessoa* ou *!procurado @pessoa* geram memes da foto/perfil.\n` +
    `• Em *!quemsoueu*, *!adivinhaemoji* e *!quiz*, basta escrever seu palpite no chat que o bot já confere e fala a resposta certa!\n\n` +
    `6️⃣ *Placas Simih + Kwamis & Controle do Grupo:*\n` +
    `• Use *!falarluka*, *!simihkwami* ou *!falar<kwami>* (ex: *!falartikki*, *!falarplagg*, *!falarsass*).\n` +
    `• Admins podem usar *!botoff* / *!boton* e *!leveloff* / *!levelon*.`;

  await enviarInterativo(sock, from, msg, {
    bodyText: decorarNatal('Central de Ajuda', guia, 'Dica: mande !menutodos para ver todas as categorias'),
    footerText: '© 𝒱𝒾𝓅𝑒𝓇𝐵𝑜𝓉 · ∞',
    buttons: [
      botaoRapido('◈ Abrir !menu', '!menu'),
      botaoRapido('♪ Falar com Kwami', '!simihkwami'),
      botaoRapido('✦ Ver Categorias', '!menutodos')
    ]
  });
  return true;
}

module.exports = { handleAjuda, AJUDA_COMMANDS };
