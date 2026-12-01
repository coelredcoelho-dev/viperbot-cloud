const axios = require('axios');
const { decorarNatal } = require('../utils/natal');
const { chamarLLMReal } = require('../utils/kwamiAI');
const { gerarWallpaperFallback } = require('../utils/graphics');

// 10 COMANDOS DE GERAÇÃO DE IMAGEM POR IA (GRÁTIS, ZERO CHAVE NECESSÁRIA!)
const IMG_IA_PROMPTS = {
  gerarimg:    { tit: 'Imagem IA',             pre: '' },
  imaginar:    { tit: 'Imaginação IA',         pre: 'cinematic detailed digital art, vibrant lighting, ' },
  akumaimg:    { tit: 'Vilão Akumatizado IA',  pre: 'Miraculous Ladybug 3D animated style supervillain akumatized character, dark purple and sapphire glow, Paris night, ' },
  trajeia:     { tit: 'Traje de Gala / Herói IA', pre: 'Miraculous Ladybug 3D animated style elegant outfit design on white studio background, sapphire blue and black details, ' },
  cenarioia:   { tit: 'Cenário RPG IA',        pre: 'breathtaking cinematic Paris background scene at night, sapphire lights, glowing crystals, anime 3D movie style, ' },
  kwamiimg:    { tit: 'Kwami OC IA',           pre: 'cute tiny floating magical fairy creature kwami style 3D render, glowing eyes, sparkles, ' },
  perfilia:    { tit: 'Avatar / Icon IA',      pre: 'stylish aesthetic character portrait avatar, bold lighting, high quality 3D cartoon style, ' },
  animeia:     { tit: 'Arte Anime IA',         pre: 'high quality modern anime illustration, dramatic lighting, vibrant colors, ' },
  posteria:    { tit: 'Pôster Cinemático IA',  pre: 'epic movie poster composition, dramatic sapphire and violet atmosphere, high detail, ' },
  wallpaperia: { tit: 'Wallpaper HD IA',       pre: 'ultra detailed aesthetic wallpaper vertical 9:16, glowing stars, sapphire purple sky, ' }
};

// 45 COMANDOS DE IA TEXTUAL / RPG / CRIATIVIDADE / UTILIDADES!
const TEXT_IA_CMDS = {
  fanficia:     ['Fanfic IA', 'Escreva uma mini fanfic envolvente (2 parágrafos) no universo Miraculous sobre:'],
  cenaia:       ['Narração de Cena IA', 'Escreva uma narração cinematográfica de abertura de cena de RPG (com clima, luzes e gancho) sobre:'],
  plaquinhaia:  ['Plaquinha RPG IA', 'Monte uma plaquinha completa de RPG para WhatsApp (com Ação, Fala, Ação Pós-Fala e Pensamento) estilizada com símbolos bonitos para a cena:'],
  falaia:       ['Fala de Personagem IA', 'Crie 3 falas marcantes, naturais e humanas de RPG para o seguinte momento:'],
  monologoia:   ['Monólogo Dramático IA', 'Escreva um monólogo curto e emocionante de personagem (estilo final de episódio) sobre:'],
  dialogoia:    ['Diálogo RPG IA', 'Escreva um diálogo curto e envolvente entre dois personagens sobre:'],
  vilaoia:      ['Vilão Inédito IA', 'Crie um vilão original completo (nome, motivação, visual, poderes e fraqueza) com o tema:'],
  heroia:       ['Herói OC IA', 'Crie um super-herói jovem original de Miraculous (nome civil, herói, Miraculous, Kwami, arma e poder) baseado em:'],
  kwamiia:      ['Kwami Inédito IA', 'Invente um Kwami totalmente novo (nome, conceito, animal, comida favorita, personalidade e frase de transformação) para:'],
  fusaoia:      ['Fusão de Miraculous IA', 'Crie uma fusão épica de dois Miraculous (nome da fusão, visual do traje, arma combinada e poder supremo) combinando:'],
  poderoc:      ['Poder Especial OC IA', 'Desenvolva um superpoder criativo e equilibrado para RPG (como funciona, limite e fraqueza) com o tema:'],
  missaoia:     ['Missão Secreta IA', 'Crie uma missão de RPG em Paris (local, objetivo, obstáculo e reviravolta) sobre:'],
  enigmaia:     ['Enigma Original IA', 'Crie um enigma misterioso desafiador para RPG + coloque a resposta escondida no final, sobre:'],
  plotia:       ['Plot Twist IA', 'Invente 3 reviravoltas surpreendentes para agitar uma cena de RPG sobre:'],
  discursoia:   ['Discurso Épico IA', 'Escreva um discurso inspirador curto de líder/herói sobre:'],
  entrevistaia: ['Entrevista Ladyblog IA', 'Simule uma mini entrevista divertida do Ladyblog (3 perguntas e respostas) com:'],
  diarioia:     ['Página de Diário IA', 'Escreva uma página secreta de diário pessoal de personagem contando sobre:'],
  profeciaia:   ['Profecia Ancestral IA', 'Escreva uma profecia misteriosa em versos curtos dos Guardiões sobre:'],
  threadia:     ['Thread / Fio X IA', 'Crie uma thread (fio) de 3 tweets numerados divertidos e envolventes sobre:'],
  bioia:        ['Bio Estética IA', 'Crie 3 opções de bio sofisticadas e decoradas (com símbolos e kaomojis, sem corações) para:'],
  trendia:      ['Ideia de Trend IA', 'Crie uma ideia completa de Trend viral (áudio/clima, transição, texto na tela e passos) para um grupo RPG sobre:'],
  roteiroia:    ['Roteiro de Episódio IA', 'Crie o roteiro resumido em 3 atos (Início, Clímax, Final) de um episódio sobre:'],
  legendafia:   ['Legendas Instagram IA', 'Crie 4 opções criativas de legenda para post de Instagram (1 elegante, 1 misteriosa, 1 engraçada, 1 poética) sobre:'],
  roteirotiktok:['Roteiro TikTok / Edit IA', 'Crie um roteiro curto de vídeo vertical de 15 segundos (gancho, cortes e legenda) sobre:'],
  resumirtexto: ['Resumo Inteligente IA', 'Resuma o texto abaixo em tópicos curtos e super fáceis de entender:'],
  corrigirtexto:['Corretor IA', 'Corrija ortografia, acentuação e fluidez mantendo o tom natural do texto abaixo:'],
  melhorartexto:['Aprimorar Escrita IA', 'Reescreva o texto abaixo deixando mais bonito, fluido, expressivo e humano:'],
  explicar:     ['Explicação Simples IA', 'Explique de forma super clara, simples e com exemplo prático o assunto:'],
  traduziria:   ['Tradutor Natural IA', 'Traduza naturalmente (detectando o idioma pedido ou traduzindo entre PT/EN/FR) o texto:'],
  poemaia:      ['Poema IA', 'Escreva um poema bonito e curto (2 a 3 estrofes) sobre:'],
  musicaia:     ['Letra de Música IA', 'Escreva um verso e um refrão marcantes de música (estilo indie/rock melódico) sobre:'],
  rimaia:       ['Rimas Criativas IA', 'Crie 4 versos rimados super criativos e divertidos sobre:'],
  conselhoia:   ['Conselho Sábio IA', 'Dê um conselho acolhedor, sincero e pé no chão sobre:'],
  horoscopoia:  ['Previsão Personalizada IA', 'Faça uma previsão divertida e inspiradora do dia (com cor e número da sorte) para:'],
  sonhoia:      ['Interpretar Sonho IA', 'Faça uma interpretação criativa e simbólica (leve e divertida) deste sonho:'],
  sinopseia:    ['Sinopse de Série/Jogo IA', 'Escreva uma sinopse empolgante digna de capa de streaming para:'],
  debateria:    ['Argumentos de Debate IA', 'Apresente 2 argumentos a favor e 2 contra de forma equilibrada sobre:'],
  quizia:       ['Quiz Gerado por IA', 'Crie 1 pergunta de quiz com 4 alternativas (A, B, C, D) e indique o gabarito no final sobre:'],
  charadaia:    ['Charada IA', 'Invente uma charada criativa com a resposta no final sobre:'],
  historiaia:   ['Microconto IA', 'Escreva um microconto surpreendente (máximo 8 linhas) sobre:'],
  personagemia: ['Ficha de Personagem IA', 'Crie uma ficha completa de personagem (Nome, Idade, Aparência, Personalidade, Habilidade e Segredo) baseada em:'],
  ideiajogoia:  ['Game Design IA', 'Crie um conceito completo de jogo (título, mecânica principal, mapa e diferencial) com o tema:'],
  nickia:       ['Nicks Criativos IA', 'Sugira 5 nicks estilosos e originais (variando estilos) inspirados em:'],
  titulorpgia:  ['Títulos de Arco RPG IA', 'Crie 5 títulos cinematográficos para um arco/evento de RPG sobre:'],
  regrasia:     ['Texto de Regras IA', 'Escreva 5 regras claras, organizadas e educadas para um grupo/evento sobre:']
};

const ALL_IASUPREMA_COMMANDS = [
  ...Object.keys(IMG_IA_PROMPTS),
  ...Object.keys(TEXT_IA_CMDS)
];

async function baixarImagemIA(promptPT, prefixo = '') {
  // Traduz/enriquece prompt rapidamente se possível para melhor resultado visual
  const promptEN = await chamarLLMReal(
    'Translate the user image prompt into concise descriptive English keywords for an AI image generator. Output ONLY the English prompt, max 25 words.',
    [],
    promptPT
  ).catch(() => null);

  const finalPrompt = `${prefixo}${promptEN || promptPT}`.trim();
  const seed = Math.floor(Math.random() * 999999);
  const urls = [
    `https://image.pollinations.ai/prompt/${encodeURIComponent(finalPrompt)}?width=768&height=768&seed=${seed}&nologo=true`,
    `https://image.pollinations.ai/prompt/${encodeURIComponent(finalPrompt)}?width=512&height=512&seed=${seed + 1}&nologo=true`
  ];

  for (const url of urls) {
    try {
      const res = await axios.get(url, {
        responseType: 'arraybuffer',
        timeout: 32000,
        headers: { 'User-Agent': 'ViperBot/20.0' }
      });
      const buf = Buffer.from(res.data);
      if (buf.length > 4000) return buf;
    } catch {}
  }
  return null;
}

async function handleIASupremaV20(cmd, ctx) {
  const { sock, from, msg, pushName, args } = ctx;
  if (!ALL_IASUPREMA_COMMANDS.includes(cmd)) return false;

  const textoArg = args.join(' ').trim();

  // 1) GERADOR DE IMAGENS POR IA (10 comandos!)
  if (IMG_IA_PROMPTS[cmd]) {
    const info = IMG_IA_PROMPTS[cmd];
    if (!textoArg) {
      await sock.sendMessage(from, {
        text: decorarNatal(
          `${info.tit} · Gerador de Imagens`,
          `Descreva o que você quer que a IA desenhe!\n› Exemplos:\n• *!${cmd} um herói azul safira com máscara em Paris*\n• *!${cmd} castelo de cristal flutuando à noite*`
        )
      }, { quoted: msg });
      return true;
    }

    await sock.sendMessage(from, { text: `🎨 _A IA está gerando sua imagem: *${textoArg.slice(0, 60)}*... aguarde alguns segundos!_` }, { quoted: msg });
    const imgBuf = await baixarImagemIA(textoArg, info.pre);
    if (imgBuf) {
      await sock.sendMessage(from, {
        image: imgBuf,
        caption: decorarNatal(info.tit, `✦ *Prompt:* _${textoArg.slice(0, 140)}_\n◈ Gerado automaticamente pela IA do ViperBot v20!`)
      }, { quoted: msg });
    } else {
      const fb = gerarWallpaperFallback(textoArg);
      await sock.sendMessage(from, fb
        ? { image: fb, caption: decorarNatal(info.tit, `⚠️ O servidor externo de imagem IA oscilou agora — gerei um card temático de fallback para *${textoArg}*! Tente novamente em instantes.`) }
        : { text: decorarNatal(info.tit, '⚠️ O servidor externo de imagem IA está ocupado agora. Tente de novo em 10 segundos!') },
        { quoted: msg });
    }
    return true;
  }

  // 2) 45 COMANDOS DE IA DE TEXTO / RPG / CRIATIVIDADE!
  if (TEXT_IA_CMDS[cmd]) {
    const [titulo, instrucao] = TEXT_IA_CMDS[cmd];
    const quotedTxt = msg.message?.extendedTextMessage?.contextInfo?.quotedMessage?.conversation
      || msg.message?.extendedTextMessage?.contextInfo?.quotedMessage?.extendedTextMessage?.text
      || '';
    const entrada = textoArg || quotedTxt;
    if (!entrada) {
      await sock.sendMessage(from, {
        text: decorarNatal(titulo, `Digite o tema/texto após o comando (ou responda uma mensagem)!\n› Exemplo: *!${cmd} Baile de Máscaras em Paris*`)
      }, { quoted: msg });
      return true;
    }

    const respIA = await chamarLLMReal(
      'Você é a Inteligência Artificial criativa do ViperBot v20 (Yang House RPG). Responda em português do Brasil natural, criativo, direto e bem formatado para WhatsApp.',
      [],
      `${instrucao}\n\n"${entrada}"`
    );

    const textoFinal = respIA
      || `✦ *${titulo}* sobre _"${entrada.slice(0, 80)}"_:\n\n◈ A IA gratuita externa oscilou neste segundo — tente reenviar ou conecte uma chave grátis do Google Gemini com *!setia SUA_CHAVE* no privado para respostas instantâneas 24h!`;

    await sock.sendMessage(from, { text: decorarNatal(titulo, textoFinal) }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = { handleIASupremaV20, ALL_IASUPREMA_COMMANDS };
