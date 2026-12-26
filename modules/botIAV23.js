const fs = require('fs');
const path = require('path');
const { downloadContentFromMessage } = require('@whiskeysockets/baileys');
const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal } = require('../utils/natal');
const { chamarLLMReal, diagnosticarMotorIA } = require('../utils/kwamiAI');
const { descreverComando } = require('../utils/descriptions');
const { verificarAdmin } = require('./personalizar');
const { gerarCardUniversalAuto } = require('../utils/cardsV23');

const MODULES_DIR = path.join(__dirname);
const MENUS_GIFS_DIR = path.join(__dirname, '..', 'assets', 'menus_gifs');
if (!fs.existsSync(MENUS_GIFS_DIR)) fs.mkdirSync(MENUS_GIFS_DIR, { recursive: true });

const ALL_BOT_IA_V23_COMMANDS = [
  'bot', 'ajudaia', 'perguntar', 'testaria',
  'restringircomando', 'liberarcomando', 'restringircategoria', 'liberarcategoria', 'verrestricoes', 'limparrestricoes',
  'autocard', 'autocardon', 'autocardoff',
  'addgifmenu', 'limpargifsmenu'
];

// Cache do índice completo de arquivos do bot (para a IA /bot ler 100% dos módulos instantaneamente!)
let indiceModulosCache = null;
function construirIndiceArquivosBot() {
  if (indiceModulosCache) return indiceModulosCache;
  const mapa = new Map(); // cmd -> { arquivo, trecho }
  try {
    for (const fn of fs.readdirSync(MODULES_DIR).filter(f => f.endsWith('.js'))) {
      const full = path.join(MODULES_DIR, fn);
      const txt = fs.readFileSync(full, 'utf8');
      const cmds = new Set();
      for (const m of txt.matchAll(/['"]([a-z0-9à-ÿ_-]{2,28})['"]/gi)) {
        cmds.add(m[1].toLowerCase());
      }
      mapa.set(fn, { txt, cmds });
    }
  } catch {}
  indiceModulosCache = mapa;
  return mapa;
}

function extrairContextoDoCodigoParaCmd(cmdAlvo) {
  const idx = construirIndiceArquivosBot();
  const c = String(cmdAlvo || '').toLowerCase().replace(/^[!/.\s]+/, '');
  if (!c) return '';
  for (const [fn, info] of idx.entries()) {
    if (!info.cmds.has(c)) continue;
    const pos = info.txt.indexOf(`'${c}'`);
    if (pos >= 0) {
      const trecho = info.txt.slice(Math.max(0, pos - 120), Math.min(info.txt.length, pos + 780));
      return `Arquivo: modules/${fn}\nTrecho:\n${trecho}`;
    }
  }
  return '';
}

// ==================== CHECAGEM DE COMANDOS RESTRITOS POR GRUPO (ADM!) ====================
function comandoEstaRestritoNoGrupo(from, cmd, CATEGORIAS = []) {
  if (!from || !from.endsWith('@g.us')) return null;
  const db = loadDB('restricoes_comandos_v23', {});
  const r = db[from];
  if (!r) return null;
  const c = String(cmd || '').toLowerCase();
  if (Array.isArray(r.cmds) && r.cmds.includes(c)) {
    return `O comando *!${c}* foi restringido neste grupo pelos ADMs.`;
  }
  if (Array.isArray(r.cats) && r.cats.length) {
    for (const catKey of r.cats) {
      const cat = CATEGORIAS.find(x => x.cmd === catKey || x.nome.toLowerCase().includes(catKey));
      if (cat && cat.lista.includes(c)) {
        return `A categoria *${cat.nome}* foi restringida neste grupo pelos ADMs.`;
      }
    }
  }
  return null;
}

function autoCardEstaAtivo(from) {
  const db = loadDB('autocard_cfg_v23', {});
  if (db[from] === undefined) return true; // ATIVADO por padrão na v23 para TODOS os comandos terem cards!
  return Boolean(db[from]);
}

async function handleBotIAV23(cmd, ctx, { CATEGORIAS = [], TODOS_COMANDOS = [] } = {}) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_BOT_IA_V23_COMMANDS.includes(cmd)) return false;

  const textoArg = args.join(' ').trim();

  if (cmd === 'testaria') {
    await sock.sendMessage(from, { react: { text: '🧠', key: msg.key } }).catch(() => {});
    const d = await diagnosticarMotorIA();
    const txt = d.ok
      ? `✅ *IA GENERATIVA ONLINE (CAMADA ${d.camada})!*\n` +
        `▸ *Motor ativo:* *${d.provedor}*\n` +
        `▸ *Chave:* ${d.tipoChave}\n` +
        `▸ *Tempo:* ${d.ms} ms\n` +
        (d.erro ? `⚠️ *Nota:* ${d.erro}\n` : '') +
        `💬 *Teste real do Sass:* _"${d.amostra}"_`
      : `⚠️ *IA Generativa externa indisponível — usando Camada 3 (ViperAI Local v57)*\n` +
        `▸ *Chave atual:* ${d.tipoChave}\n` +
        `▸ *Motivo exato:* \`${d.erro}\`\n` +
        `💬 *Resposta reserva do Sass:* _"${d.amostra}"_\n\n` +
        `💡 *Para IA 100% generativa em 0,4s:* crie uma chave grátis em *console.groq.com/keys* (\`gsk_...\`) ou *aistudio.google.com/apikey* e mande *!setia SUA_CHAVE* no PV do bot!`;
    await sock.sendMessage(from, { text: decorarNatal('🧠 Diagnóstico do Motor de IA v57', txt) }, { quoted: msg });
    return true;
  }

  // ==================== 1. IA /bot & !bot (INTERAGE 100% COM TODOS OS ARQUIVOS DO BOT + PERGUNTAS ALEATÓRIAS!) ====================
  if (['bot', 'ajudaia', 'perguntar'].includes(cmd)) {
    if (!textoArg) {
      const corpo =
        `🤖 Olá, ${pushName}! Eu sou a IA oficial do ViperBot v23!\n` +
        `• Pergunte como funciona QUALQUER comando (ex: */bot como funciona o !evoluirpet?* ou */bot qual comando cria perfil no twitter?*)\n` +
        `• Ou pergunte qualquer assunto aleatório do mundo (ex: */bot me conta uma curiosidade* ou */bot me ajuda em história*)!`;
      const card = gerarCardUniversalAuto({ titulo: 'IA /bot · Assistente Completo', corpo, categoria: 'INTELIGÊNCIA ARTIFICIAL · VIPERBOT', cor1: '#051622', cor2: '#1e1b4b', accent: '#48f5c7' });
      await sock.sendMessage(from, card ? { image: card, caption: decorarNatal('🤖 Assistente /bot', corpo) } : { text: decorarNatal('🤖 Assistente /bot', corpo) }, { quoted: msg });
      return true;
    }

    // Procura menções diretas a comandos ou perguntas "o que o comando X faz" / "para que serve X"
    const low = textoArg.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const tokens = low.split(/[^a-z0-9]+/).filter(w => w.length >= 2);
    const achadosExatos = [];
    const achadosParciais = [];

    for (const c of TODOS_COMANDOS) {
      const cNorm = c.toLowerCase();
      if (low.includes(`!${cNorm}`) || low.includes(`/${cNorm}`) || tokens.includes(cNorm)) {
        if (!achadosExatos.includes(c)) achadosExatos.push(c);
      } else if (tokens.some(t => t.length >= 4 && (cNorm.includes(t) || descreverComando(c).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(t)))) {
        if (!achadosParciais.includes(c)) achadosParciais.push(c);
      }
    }

    const achados = [...achadosExatos, ...achadosParciais].slice(0, 8);
    const perguntaExplicacao = /\b(o que|oq|pra que|para que|como funciona|como usa|como usar|explica|serve|faz)\b/.test(low);

    const contextosCodigo = achados.slice(0, 3).map(c => extrairContextoDoCodigoParaCmd(c)).filter(Boolean).join('\n---\n').slice(0, 2600);
    const resumoCats = CATEGORIAS.map(c => `!${c.cmd}: ${c.nome}`).join(' | ').slice(0, 1400);
    const listaAchadosTxt = achados.map(c => `!${c} — ${descreverComando(c)}`).join('\n');

    const sys =
      `Você é a IA oficial do ViperBot v35 no WhatsApp. Nunca se chame de "Viper" nem "Nana", seu nome é ViperBot.\n` +
      `Quando o usuário perguntar o que um comando faz ou como usá-lo, EXPLIQUE DE FORMA CLARA, DIRETA E PRÁTICA o que o comando faz, quem pode usar (ex: ADMs ou todos) e dê 1 exemplo real de uso!\n` +
      `Comandos relevantes encontrados no catálogo REAL:\n${listaAchadosTxt || 'Nenhum específico'}\n` +
      `Categorias disponíveis: ${resumoCats}\n` +
      (contextosCodigo ? `Trecho real do código:\n${contextosCodigo}\n` : '') +
      `Responda em português do Brasil natural, direto e bem organizado (máximo 800 caracteres).`;

    let respostaFinal = await chamarLLMReal(sys, [], textoArg);

    // Fallback local INTELIGENTE: se o usuário perguntou especificamente sobre 1 comando (ex: "!bot o que o comando adminsdono faz"),
    // explica EXATAMENTE o que esse comando faz em vez de jogar uma lista genérica!
    if (!respostaFinal) {
      if (achadosExatos.length && perguntaExplicacao) {
        const detalhes = achadosExatos.slice(0, 4).map(c =>
          `✦ *!${c}*\n▸ *O que faz:* ${descreverComando(c)}\n▸ *Como usar:* envie \`!${c}\` no chat (se precisar de alvo/texto, o bot mostra o exemplo certinho!).`
        ).join('\n\n');
        respostaFinal = detalhes;
      } else if (achados.length) {
        respostaFinal = `Encontrei estes comandos explicados para o que você pediu:\n\n${achados.slice(0, 6).map(c => `✦ *!${c}* — ${descreverComando(c)}`).join('\n')}`;
      } else {
        respostaFinal = `Posso explicar qualquer comando do bot! Tente perguntar assim: *!bot o que faz !warn* ou abra *!menu* para ver todas as categorias com explicações.`;
      }
    }

    await sock.sendMessage(from, {
      text: decorarNatal('Assistente IA · /bot', respostaFinal)
    }, { quoted: msg });
    return true;
  }

  // ==================== 2. RESTRINGIR COMANDOS / CATEGORIAS POR GRUPO (SOMENTE ADMs!) ====================
  if (['restringircomando', 'liberarcomando', 'restringircategoria', 'liberarcategoria', 'verrestricoes', 'limparrestricoes'].includes(cmd)) {
    const db = loadDB('restricoes_comandos_v23', {});
    if (!db[from]) db[from] = { cmds: [], cats: [] };

    if (cmd === 'verrestricoes') {
      const r = db[from];
      const txt =
        `🚫 *Comandos bloqueados aqui (${r.cmds.length}):* ${r.cmds.map(c => `!${c}`).join(', ') || 'Nenhum'}\n` +
        `📂 *Categorias bloqueadas aqui (${r.cats.length}):* ${r.cats.map(c => `!${c}`).join(', ') || 'Nenhuma'}\n\n` +
        `› ADMs podem restringir com *!restringircomando <cmd>* ou *!restringircategoria <menupokemon/menupets/...>*!`;
      await sock.sendMessage(from, { text: decorarNatal('Restrições Neste Grupo', txt) }, { quoted: msg });
      return true;
    }

    const ehAdmin = await verificarAdmin(sock, from, sender, msg);
    if (!ehAdmin) {
      await sock.sendMessage(from, { text: decorarNatal('Acesso Restrito · ADMs', '◈ Apenas *administradores* podem restringir ou liberar comandos neste grupo!') }, { quoted: msg });
      return true;
    }

    if (cmd === 'limparrestricoes') {
      db[from] = { cmds: [], cats: [] };
      saveDB('restricoes_comandos_v23', db);
      await sock.sendMessage(from, { text: decorarNatal('Restrições Zeradas!', '✦ Todos os comandos e categorias foram liberados novamente neste grupo!') }, { quoted: msg });
      return true;
    }

    const alvo = (args[0] || '').toLowerCase().replace(/^[!/.]+/, '');
    if (!alvo) {
      await sock.sendMessage(from, { text: decorarNatal('Restrição de Comandos', `Informe o nome do comando ou categoria!\n› Ex: *!restringircomando play* ou *!restringircategoria menujogospro*`) }, { quoted: msg });
      return true;
    }

    if (cmd === 'restringircomando') {
      if (!db[from].cmds.includes(alvo)) db[from].cmds.push(alvo);
      saveDB('restricoes_comandos_v23', db);
      await sock.sendMessage(from, { text: decorarNatal('Comando Restringido!', `🚫 *!${alvo}* agora está bloqueado para não-ADMs neste grupo! (Libere com *!liberarcomando ${alvo}*)`) }, { quoted: msg });
    } else if (cmd === 'liberarcomando') {
      db[from].cmds = db[from].cmds.filter(x => x !== alvo);
      saveDB('restricoes_comandos_v23', db);
      await sock.sendMessage(from, { text: decorarNatal('Comando Liberado!', `✅ *!${alvo}* voltou a funcionar para todos neste grupo!`) }, { quoted: msg });
    } else if (cmd === 'restringircategoria') {
      if (!db[from].cats.includes(alvo)) db[from].cats.push(alvo);
      saveDB('restricoes_comandos_v23', db);
      await sock.sendMessage(from, { text: decorarNatal('Categoria Restringida!', `🚫 A categoria *${alvo}* agora está bloqueada neste grupo! (Libere com *!liberarcategoria ${alvo}*)`) }, { quoted: msg });
    } else if (cmd === 'liberarcategoria') {
      db[from].cats = db[from].cats.filter(x => x !== alvo);
      saveDB('restricoes_comandos_v23', db);
      await sock.sendMessage(from, { text: decorarNatal('Categoria Liberada!', `✅ A categoria *${alvo}* foi liberada novamente neste grupo!`) }, { quoted: msg });
    }
    return true;
  }

  // ==================== 3. MODO AUTO-CARD UNIVERSAL (!autocard on / off) ====================
  if (['autocard', 'autocardon', 'autocardoff'].includes(cmd)) {
    const db = loadDB('autocard_cfg_v23', {});
    const atual = autoCardEstaAtivo(from);
    const a = (args[0] || '').toLowerCase();
    const novo = cmd === 'autocardon' || a === 'on' ? true : (cmd === 'autocardoff' || a === 'off' ? false : !atual);
    db[from] = novo;
    saveDB('autocard_cfg_v23', db);
    await sock.sendMessage(from, {
      text: decorarNatal(`Cards Gráficos Automáticos · ${novo ? 'ATIVADOS ✦' : 'DESATIVADOS'}`, novo ? '🎨 Agora TODOS os comandos do bot geram Cards Gráficos bonitos automaticamente neste grupo!' : '◈ Modo Auto-Card desativado (apenas comandos com cards dedicados enviarão imagens).')
    }, { quoted: msg });
    return true;
  }

  // ==================== 4. ADICIONAR 2º / 3º GIF DE MENU ROTATIVO (!addgifmenu) ====================
  if (cmd === 'addgifmenu' || cmd === 'limpargifsmenu') {
    const ehAdmin = await verificarAdmin(sock, from, sender, msg);
    if (!ehAdmin) { await sock.sendMessage(from, { text: decorarNatal('Apenas ADMs', '◈ Somente ADMs podem alterar os GIFs do menu!') }, { quoted: msg }); return true; }
    if (cmd === 'limpargifsmenu') {
      for (const f of fs.readdirSync(MENUS_GIFS_DIR)) {
        if (f !== 'menu_1.gif') { try { fs.unlinkSync(path.join(MENUS_GIFS_DIR, f)); } catch {} }
      }
      await sock.sendMessage(from, { text: decorarNatal('GIFs do Menu Resetados', '✦ Mantido apenas o GIF oficial do Luka!') }, { quoted: msg });
      return true;
    }
    const m = msg.message?.ephemeralMessage?.message || msg.message;
    const q = m?.extendedTextMessage?.contextInfo?.quotedMessage;
    const vid = m?.videoMessage || q?.videoMessage;
    if (!vid) {
      await sock.sendMessage(from, { text: decorarNatal('Adicionar GIF ao Menu', 'Responda um *GIF ou vídeo curto* com *!addgifmenu* para alternar junto com o GIF principal do *!menu*!') }, { quoted: msg });
      return true;
    }
    const stream = await downloadContentFromMessage(vid, 'video');
    let buf = Buffer.from([]);
    for await (const c of stream) buf = Buffer.concat([buf, c]);
    const dest = path.join(MENUS_GIFS_DIR, `menu_${Date.now()}.mp4`);
    fs.writeFileSync(dest, buf);
    const total = fs.readdirSync(MENUS_GIFS_DIR).filter(x => /\.(gif|mp4)$/i.test(x)).length;
    await sock.sendMessage(from, { text: decorarNatal('GIF Adicionado ao Menu! ✨', `✦ Novo GIF salvo! Agora o *!menu* alterna automaticamente entre *${total} GIF(s)*!`) }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = {
  handleBotIAV23,
  comandoEstaRestritoNoGrupo,
  autoCardEstaAtivo,
  ALL_BOT_IA_V23_COMMANDS
};
