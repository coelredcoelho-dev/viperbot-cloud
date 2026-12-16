const axios = require('axios');
const crypto = require('crypto');
const { decorarNatal, escolher } = require('../utils/natal');
const { resolverNomeLimpo } = require('../utils/jidResolver');
const { chamarLLMReal } = require('../utils/kwamiAI');
const { pesquisarPersonagemWeb, sintetizarVozIdioma } = require('../utils/voiceAIV38');
const { gerarCardStalkerUniversalV36 } = require('../utils/cardsV36');
const { buscarImagemWebReal } = require('../utils/mediaEngine');

const ALL_EXTRAS_V39_COMMANDS = [
  'personageminfo', 'fichapersonagem',
  'calc', 'calcular', 'senhaforte', 'cep',
  'curiosidade', 'charada', 'respostacharada',
  'definir', 'dicionario', 'resumirlink', 'temporizador', 'traduzirvoz'
];

const charadasAtivas = new Map();
const CHARADAS = [
  { p: 'O que é, o que é: quanto mais se tira, maior fica?', r: 'Um buraco!' },
  { p: 'O que é, o que é: tem cidades, mas não tem casas; tem rios, mas não tem água; tem florestas, mas não tem árvores?', r: 'Um mapa!' },
  { p: 'O que é, o que é: anda com os pés na cabeça?', r: 'O piolho!' },
  { p: 'O que é, o que é: cai em pé e corre deitado?', r: 'A chuva!' },
  { p: 'O que é, o que é: tem dentes mas não morde?', r: 'O pente (ou alho)!' },
  { p: 'O que é, o que é: sobe quando a chuva desce?', r: 'O guarda-chuva!' }
];

async function handleExtrasV39(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_EXTRAS_V39_COMMANDS.includes(cmd)) return false;

  const nome = resolverNomeLimpo(sender, pushName);
  const textoArg = args.join(' ').trim();

  // 1. !personageminfo <QUALQUER PERSONAGEM DO MUNDO> (Busca Web + IA + Foto Real + Card Futurístico!)
  if (cmd === 'personageminfo' || cmd === 'fichapersonagem') {
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal('🔎 Ficha de Qualquer Personagem', 'Digite o nome de qualquer personagem de anime, série, filme ou jogo!\n› Ex: *!personageminfo Satoru Gojo* ou *!personageminfo Peppa Pig*') }, { quoted: msg });
      return true;
    }
    await sock.sendMessage(from, { react: { text: '🔎', key: msg.key } }).catch(() => {});
    const web = await pesquisarPersonagemWeb(textoArg);
    let iaResumo = null;
    try {
      const sys = `Faça uma ficha resumida em português do Brasil sobre o personagem "${textoArg}"${web.resumo ? ` usando este contexto real: "${web.resumo}"` : ''}. Retorne APENAS JSON:\n{"nome":"Nome oficial","obra":"Anime/Série/Jogo","papel":"Protagonista/Vilão/etc","habilidade":"Principal habilidade ou traço","dublagem_br":"Voz/dublagem BR se conhecida ou estilo","resumo":"resumo claro em 2 frases"}`;
      const raw = await chamarLLMReal(sys, [], textoArg);
      if (raw) { const m = raw.match(/\{[\s\S]*\}/); if (m) iaResumo = JSON.parse(m[0]); }
    } catch {}

    let fotoUrl = web.fotoUrl || null;
    if (!fotoUrl) {
      try {
        const hit = await buscarImagemWebReal(`${textoArg} character`, {});
        if (hit?.url) fotoUrl = hit.url;
      } catch {}
    }

    const nm = iaResumo?.nome || web.obra || textoArg;
    const obra = iaResumo?.obra || web.fonte || 'Cultura Pop';
    const bio = iaResumo?.resumo || web.resumo || `Personagem pesquisado em tempo real via IA.`;
    const card = await gerarCardStalkerUniversalV36({
      plataforma: 'PERSONAGEM IA',
      corAcento: '#38bdf8',
      nome: nm,
      handle: obra.slice(0, 22),
      bio: bio.slice(0, 120),
      status: iaResumo?.papel || 'Verificado',
      avatarUrl: fotoUrl,
      stats: [
        { label: 'Obra', valor: obra.slice(0, 14) },
        { label: 'Papel', valor: String(iaResumo?.papel || 'Personagem').slice(0, 14) },
        { label: 'Fonte', valor: web.fonte || 'IA + Web' }
      ],
      detalhes: [
        `Habilidade/Traço: ${iaResumo?.habilidade || 'Destaque na obra'}`,
        `Dublagem BR: ${iaResumo?.dublagem_br || 'Use !vozia ' + nm + ': sua frase'}`,
        `Resumo: ${bio.slice(0, 95)}`
      ]
    });
    const cap = decorarNatal(`🔎 Ficha · ${nm}`, `🎬 *Obra:* ${obra}\n🎭 *Papel:* ${iaResumo?.papel || 'Personagem'}\n⚡ *Destaque:* ${iaResumo?.habilidade || '—'}\n🎙️ *Dublagem BR:* ${iaResumo?.dublagem_br || 'Teste com !vozia!'}\n\n📖 ${bio}`);
    await sock.sendMessage(from, card ? { image: card, caption: cap } : { text: cap }, { quoted: msg });
    return true;
  }

  // 2. !calc <expressão>
  if (cmd === 'calc' || cmd === 'calcular') {
    if (!textoArg) { await sock.sendMessage(from, { text: decorarNatal('🧮 Calculadora', 'Ex: *!calc (150 * 4) + 250 / 2*') }, { quoted: msg }); return true; }
    const expr = textoArg.replace(/x/gi, '*').replace(/,/g, '.').replace(/[^0-9+\-*/().%\s^]/g, '').replace(/\^/g, '**').trim();
    if (!expr) { await sock.sendMessage(from, { text: decorarNatal('🧮 Calculadora', 'Expressão inválida!') }, { quoted: msg }); return true; }
    try {
      const res = Function(`"use strict"; return (${expr});`)();
      if (typeof res !== 'number' || !isFinite(res)) throw new Error('Conta inválida');
      await sock.sendMessage(from, { text: decorarNatal('🧮 Resultado', `▸ *Conta:* \`${textoArg}\`\n▸ *Resultado:* *${Number(res.toFixed(6))}*`) }, { quoted: msg });
    } catch {
      await sock.sendMessage(from, { text: decorarNatal('🧮 Calculadora', '✕ Não consegui calcular essa expressão — verifique os parênteses!') }, { quoted: msg });
    }
    return true;
  }

  // 3. !senhaforte [tamanho]
  if (cmd === 'senhaforte') {
    const tam = Math.max(8, Math.min(32, parseInt(args[0], 10) || 14));
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%&*';
    let s = '';
    for (let i = 0; i < tam; i++) s += chars[crypto.randomInt(chars.length)];
    await sock.sendMessage(from, { text: decorarNatal('🔐 Senha Forte Gerada', `▸ *Tamanho:* ${tam} caracteres\n▸ *Senha:* \`${s}\`\n_Dica: use no privado para mais segurança!_`) }, { quoted: msg });
    return true;
  }

  // 4. !cep <cep> (Consulta REAL ViaCEP!)
  if (cmd === 'cep') {
    const cepLimpo = textoArg.replace(/\D/g, '');
    if (cepLimpo.length !== 8) { await sock.sendMessage(from, { text: decorarNatal('📮 Consulta CEP', 'Informe um CEP de 8 dígitos! Ex: *!cep 01001000*') }, { quoted: msg }); return true; }
    try {
      const { data } = await axios.get(`https://viacep.com.br/ws/${cepLimpo}/json/`, { timeout: 8000 });
      if (data?.erro) throw new Error('CEP não encontrado.');
      await sock.sendMessage(from, {
        text: decorarNatal(`📮 CEP ${data.cep}`, `📍 *Logradouro:* ${data.logradouro || '—'}\n🏘️ *Bairro:* ${data.bairro || '—'}\n🏙️ *Cidade/UF:* ${data.localidade} - ${data.uf}\n📞 *DDD:* ${data.ddd || '—'}`)
      }, { quoted: msg });
    } catch (e) {
      await sock.sendMessage(from, { text: decorarNatal('📮 CEP', `✕ ${e.message}`) }, { quoted: msg });
    }
    return true;
  }

  // 5. !curiosidade
  if (cmd === 'curiosidade') {
    const cur = await chamarLLMReal('Conte 1 curiosidade científica ou histórica real, fascinante e curta (máx 2 frases) em português do Brasil.', [], 'Curiosidade surpreendente!')
      || 'O coração de uma baleia-azul é tão grande que uma criança pequena conseguiria nadar por suas artérias principais!';
    await sock.sendMessage(from, { text: decorarNatal('🧠 Você Sabia?', cur.slice(0, 420)) }, { quoted: msg });
    return true;
  }

  // 6. !charada & !respostacharada
  if (cmd === 'charada') {
    const ch = escolher(CHARADAS);
    charadasAtivas.set(from, ch);
    await sock.sendMessage(from, { text: decorarNatal('❓ Charada do Dia', `${ch.p}\n\n› Para revelar a resposta: *!respostacharada*`) }, { quoted: msg });
    return true;
  }
  if (cmd === 'respostacharada') {
    const ch = charadasAtivas.get(from);
    await sock.sendMessage(from, { text: decorarNatal('💡 Resposta da Charada', ch ? `▸ *Pergunta:* ${ch.p}\n▸ *Resposta:* *${ch.r}*` : 'Peça uma charada primeiro com *!charada*!') }, { quoted: msg });
    return true;
  }

  // 7. !definir / !dicionario
  if (cmd === 'definir' || cmd === 'dicionario') {
    if (!textoArg) { await sock.sendMessage(from, { text: decorarNatal('📖 Dicionário', 'Ex: *!definir efêmero*') }, { quoted: msg }); return true; }
    const def = await chamarLLMReal('Você é um dicionário claro em português do Brasil. Dê a definição objetiva e 1 frase de exemplo em até 3 linhas.', [], `Defina: ${textoArg}`)
      || `Palavra "${textoArg}": consulte também com *!wiki ${textoArg}*.`;
    await sock.sendMessage(from, { text: decorarNatal(`📖 Definição · ${textoArg}`, def.slice(0, 600)) }, { quoted: msg });
    return true;
  }

  // 8. !resumirlink <url>
  if (cmd === 'resumirlink') {
    const url = textoArg.match(/https?:\/\/[^\s]+/i)?.[0];
    if (!url) { await sock.sendMessage(from, { text: decorarNatal('🌐 Resumir Link', 'Envie um link de notícia ou artigo!\n› Ex: *!resumirlink https://pt.wikipedia.org/wiki/Paris*') }, { quoted: msg }); return true; }
    try {
      const { data: html } = await axios.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, timeout: 9000 });
      const limpo = String(html || '').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<[^>]+>/gi, ' ').replace(/\s+/g, ' ').trim().slice(0, 2600);
      const res = await chamarLLMReal('Resuma o conteúdo desta página web em português do Brasil em 3 a 4 tópicos curtos e claros.', [], limpo)
        || limpo.slice(0, 480);
      await sock.sendMessage(from, { text: decorarNatal('📰 Resumo do Link', `${res.slice(0, 950)}\n\n🔗 ${url}`) }, { quoted: msg });
    } catch (e) {
      await sock.sendMessage(from, { text: decorarNatal('🌐 Resumir Link', `✕ Não consegui ler esta página: ${e.message}`) }, { quoted: msg });
    }
    return true;
  }

  // 9. !temporizador <seg> <aviso>
  if (cmd === 'temporizador') {
    const seg = parseInt(args[0], 10);
    const av = args.slice(1).join(' ').trim() || 'Tempo esgotado!';
    if (isNaN(seg) || seg < 5 || seg > 300) {
      await sock.sendMessage(from, { text: decorarNatal('⏱️ Temporizador', 'Informe entre 5 e 300 segundos!\n› Ex: *!temporizador 30 virar o pão*') }, { quoted: msg });
      return true;
    }
    await sock.sendMessage(from, { text: decorarNatal('⏱️ Contagem Iniciada!', `✦ Aviso em *${seg} segundos*: _${av}_`) }, { quoted: msg });
    setTimeout(() => {
      sock.sendMessage(from, { text: decorarNatal('⏰ TEMPO ESGOTADO!', `🔔 *${nome}*: *${av}*`), mentions: [sender] }).catch(() => {});
    }, seg * 1000);
    return true;
  }

  // 10. !traduzirvoz <en|es|fr|ja|ko|it|de> | <texto>
  if (cmd === 'traduzirvoz') {
    const partes = textoArg.split('|').map(x => x.trim());
    const lang = (partes[0] || '').toLowerCase().slice(0, 2);
    const frase = partes.slice(1).join(' | ').trim();
    const validos = { en: 'Inglês', es: 'Espanhol', fr: 'Francês', ja: 'Japonês', ko: 'Coreano', it: 'Italiano', de: 'Alemão' };
    if (!validos[lang] || !frase) {
      await sock.sendMessage(from, { text: decorarNatal('🌍 Traduzir + Voz', 'Separe o idioma e o texto com `|`:\n› *!traduzirvoz en | Olá, tudo bem com você?*\n› *!traduzirvoz ja | Boa noite a todos!*\nIdiomas: `en`, `es`, `fr`, `ja`, `ko`, `it`, `de`') }, { quoted: msg });
      return true;
    }
    await sock.sendMessage(from, { react: { text: '🌍', key: msg.key } }).catch(() => {});
    const trad = await chamarLLMReal(`Traduza a frase abaixo para ${validos[lang]}. Retorne APENAS a tradução final sem explicações.`, [], frase) || frase;
    try {
      const voz = await sintetizarVozIdioma(lang, trad);
      await sock.sendMessage(from, { text: decorarNatal(`🌍 Tradução (${validos[lang]})`, `💬 *Original:* ${frase}\n🔊 *${validos[lang]}:* *${trad}*`) }, { quoted: msg });
      await sock.sendMessage(from, { audio: voz.buffer, mimetype: voz.mimetype, ptt: voz.ptt }, { quoted: msg });
    } catch (e) {
      await sock.sendMessage(from, { text: decorarNatal('🌍 Tradução', `🔊 *${validos[lang]}:* *${trad}*`) }, { quoted: msg });
    }
    return true;
  }

  return false;
}

module.exports = { handleExtrasV39, ALL_EXTRAS_V39_COMMANDS };
