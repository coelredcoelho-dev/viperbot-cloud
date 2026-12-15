const { loadDB, saveDB } = require('../utils/db');
const { decorarNatal, escolher } = require('../utils/natal');
const { verificarAdmin } = require('./personalizar');
const { resolverJidUnificado, resolverNomeLimpo, limparNumero } = require('../utils/jidResolver');

const ALL_PREFEITURA_VIDA_V32_COMMANDS = [
  // Prefeitura & Gestão Pública
  'prefeitura', 'resetprefeitura', 'criareleicao', 'candidatar', 'votar', 'encerrareleicao',
  'caixa', 'doarcaixa', 'construir', 'nomear', 'demitir', 'perdoar', 'soltar', 'bloquear',
  'inflacao', 'deflacao', 'pedagio', 'feriado', 'estadositio', 'festapublica', 'multar',
  'imposto', 'beneficio', 'lei', 'anunciar', 'sabotar', 'milicia', 'desviar', 'impeachment', 'votarimp',
  // Agência de Empregos & Carreira (15 áreas!) + RG + Top Magnatas
  'carreira', 'promovercarreira', 'trabalharcarreira', 'rg', 'criarrg', 'editarrg', 'renovarrg', 'topmagnatas', 'magnatas',
  // Fazenda Interativa
  'fazendav32', 'plantar', 'regar', 'colher', 'topfazenda', 'fazendanome',
  // Crime & Ilegal
  'crime', 'roubar', 'hackear', 'assaltobanco', 'presos', 'subornar', 'vinganca',
  // Cassino
  'tigrinho', 'bicho', 'foguetinho', 'rifa',
  // Tinder do Grupo
  'rgtinder', 'meutinder', 'tinder', 'curtirtinder', 'curtidas', 'ranktinder', 'sairtinder'
];

const CARREIRAS_15 = {
  ti:          { nome: 'TI',           sal: 680, emoji: '💻' },
  medicina:    { nome: 'Medicina',     sal: 760, emoji: '🩺' },
  crime:       { nome: 'Crime',        sal: 720, emoji: '🔫' },
  culinaria:   { nome: 'Culinária',    sal: 520, emoji: '🍳' },
  militar:     { nome: 'Militar',      sal: 640, emoji: '🪖' },
  advocacia:   { nome: 'Advocacia',    sal: 710, emoji: '⚖️' },
  mecanica:    { nome: 'Mecânica',     sal: 540, emoji: '🔧' },
  agricultura: { nome: 'Agricultura',  sal: 510, emoji: '🚜' },
  construcao:  { nome: 'Construção',   sal: 560, emoji: '🏗️' },
  vendas:      { nome: 'Vendas',       sal: 500, emoji: '🛍️' },
  educacao:    { nome: 'Educação',     sal: 530, emoji: '📚' },
  transporte:  { nome: 'Transporte',   sal: 490, emoji: '🚚' },
  turismo:     { nome: 'Turismo',      sal: 550, emoji: '✈️' },
  magarefe:    { nome: 'Magarefe',     sal: 480, emoji: '🥩' },
  jogador:     { nome: 'Jogador',       sal: 800, emoji: '⚽' },
  astronauta:  { nome: 'Astronauta',    sal: 920, emoji: '🚀' },
  streamer:    { nome: 'Streamer',      sal: 750, emoji: '🎮' },
  musico:      { nome: 'Músico / DJ',   sal: 740, emoji: '🎸' },
  hackeretico: { nome: 'Hacker Ético',  sal: 860, emoji: '🛡️' },
  arquiteto:   { nome: 'Arquiteto',     sal: 690, emoji: '📐' },
  chefvip:     { nome: 'Chef VIP',      sal: 670, emoji: '👨‍🍳' },
  detetive:    { nome: 'Detetive',      sal: 700, emoji: '🕵️' },
  piloto:      { nome: 'Piloto',        sal: 840, emoji: '✈️' },
  psicologo:   { nome: 'Psicólogo',     sal: 660, emoji: '🧠' },
  designer:    { nome: 'Designer',      sal: 650, emoji: '🎨' }
};

const OBRAS_CATALOGO = {
  hospital:  { nome: 'Hospital Municipal', custo: 4000, efeito: 'Cura e bônus de vida' },
  escola:    { nome: 'Escola Técnica',     custo: 3500, efeito: '+15% XP nos trabalhos' },
  parque:    { nome: 'Parque Central',     custo: 2500, efeito: '+20% felicidade social' },
  delegacia: { nome: 'Delegacia Blindada', custo: 4500, efeito: 'Reduz chance de roubos' },
  estadio:   { nome: 'Estádio VIP',        custo: 6000, efeito: 'Eventos e bônus de festa' },
  banco:     { nome: 'Banco Central',      custo: 7000, efeito: 'Rendimento extra no cofre' }
};

const ANIMAIS_BICHO = ['avestruz','aguia','burro','borboleta','cachorro','cabra','carneiro','camelo','cobra','coelho','cavalo','elefante','galo','gato','jacare','leao','macaco','porco','pavao','peru','touro','tigre','urso','veado','vaca'];

function normStr(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

function getPrefeitura(from) {
  const db = loadDB('prefeitura_v32', {});
  if (!db[from]) {
    db[from] = {
      tesouro: 2500,
      inflacao: 1.0,
      pedagio: false,
      estadoSitio: false,
      feriado: false,
      obras: [],
      leis: [],
      bloqueados: [],
      presos: [],
      gabinete: { Prefeito: null, Policial: null, Tesoureiro: null, Juiz: null },
      eleicao: null,
      impeachment: null
    };
  }
  return { db, p: db[from] };
}

function getContaGolds(unif, nome) {
  const gdb = loadDB('golds_vida', {});
  if (!gdb[unif]) gdb[unif] = { id: unif, nome, carteira: 500, banco: 250, investido: 0, valorCasa: 0 };
  gdb[unif].nome = nome || gdb[unif].nome;
  return { gdb, g: gdb[unif] };
}

function ehDoGabinete(p, unif, cargos = ['Prefeito']) {
  return cargos.some(c => p.gabinete?.[c]?.jid === unif);
}

async function handlePrefeituraVidaV32(cmd, ctx) {
  const { sock, from, msg, sender, pushName, args } = ctx;
  if (!ALL_PREFEITURA_VIDA_V32_COMMANDS.includes(cmd)) return false;

  const unif = resolverJidUnificado(sender);
  const nome = resolverNomeLimpo(sender, pushName);
  const textoArg = args.join(' ').trim();
  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const qInfo = m?.extendedTextMessage?.contextInfo;
  const mentioned = qInfo?.mentionedJid?.[0] || qInfo?.participant || null;
  const alvoUnif = mentioned ? resolverJidUnificado(mentioned) : '';
  const alvoNome = mentioned ? resolverNomeLimpo(mentioned, 'Membro') : '';

  // ==================== 1. AGÊNCIA DE EMPREGOS & CARREIRA (15 ÁREAS!) ====================
  if (cmd === 'promovercarreira' || cmd === 'trabalharcarreira') {
    const cDb = loadDB('carreiras_v32', {});
    const c = cDb[unif];
    if (!c) {
      await sock.sendMessage(from, { text: decorarNatal('💼 Carreira', 'Escolha sua profissão primeiro em *!carreira*!') }, { quoted: msg });
      return true;
    }
    const { gdb, g } = getContaGolds(unif, nome);
    if (cmd === 'promovercarreira') {
      const custo = (c.nivel || 1) * 1200;
      if ((g.carteira || 0) < custo) {
        await sock.sendMessage(from, { text: decorarNatal('📈 Promoção de Carreira', `Para subir *${c.area}* ao Nível ${(c.nivel || 1) + 1} custa *${custo} G*!`) }, { quoted: msg });
        return true;
      }
      g.carteira -= custo;
      c.nivel = (c.nivel || 1) + 1;
      c.sal = Math.round(c.sal * 1.35);
      saveDB('golds_vida', gdb); saveDB('carreiras_v32', cDb);
      await sock.sendMessage(from, { text: decorarNatal('🏆 PROMOÇÃO CONQUISTADA!', `✦ Sua carreira ${c.emoji} *${c.area}* subiu para o *Nível ${c.nivel}*!\n💰 Novo salário por expediente: *${c.sal} Golds*!`) }, { quoted: msg });
      return true;
    }
    const ganho = Math.round(c.sal * (0.9 + Math.random() * 0.35));
    g.carteira = (g.carteira || 0) + ganho;
    saveDB('golds_vida', gdb);
    await sock.sendMessage(from, { text: decorarNatal(`${c.emoji} Expediente · ${c.area} (Nv.${c.nivel || 1})`, `✦ *${nome}* completou seu turno profissional e recebeu *+${ganho} Golds*!\n💰 Carteira: *${g.carteira.toLocaleString('pt-BR')} G*\n› Evolua o salário com *!promovercarreira*!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'carreira') {
    const cDb = loadDB('carreiras_v32', {});
    const key = normStr(args[0] || '');
    if (!key || !CARREIRAS_15[key]) {
      const atual = cDb[unif] ? `\n✦ *Sua carreira atual:* ${cDb[unif].emoji} *${cDb[unif].area}* _(Salário base: ${cDb[unif].sal} G)_\n` : '';
      const lista = Object.values(CARREIRAS_15).map(c => `▪️ ${c.emoji} *${c.nome}* _(${c.sal} G)_`).join('\n');
      await sock.sendMessage(from, {
        text: `💼 *AGÊNCIA DE EMPREGOS*${atual}\nEscolha sua área:\n${lista}\n\n👉 Use: *!carreira [área]* _(ex: !carreira TI)_`
      }, { quoted: msg });
      return true;
    }
    const esc = CARREIRAS_15[key];
    cDb[unif] = { area: esc.nome, emoji: esc.emoji, sal: esc.sal, nivel: 1, desde: new Date().toLocaleDateString('pt-BR') };
    saveDB('carreiras_v32', cDb);
    await sock.sendMessage(from, {
      text: decorarNatal('💼 Nova Carreira Assinada!', `✦ *${nome}* agora trabalha na área de ${esc.emoji} *${esc.nome}*!\n💰 *Salário base:* ${esc.sal} Golds\n▸ Sua profissão já aparece automaticamente no seu *!perfil*!`)
    }, { quoted: msg });
    return true;
  }

  // ==================== 2. RG OFICIAL ====================
  if (['rg', 'criarrg', 'editarrg', 'renovarrg'].includes(cmd)) {
    const rgDb = loadDB('rgs_v32', {});
    const alvoK = (cmd === 'rg' && alvoUnif) ? alvoUnif : unif;
    const alvoN = (cmd === 'rg' && alvoNome) ? alvoNome : nome;

    if (cmd === 'criarrg' || cmd === 'editarrg') {
      const [nomeRg, idade, cidade] = textoArg.split('|').map(x => x.trim());
      if (!nomeRg) {
        await sock.sendMessage(from, { text: decorarNatal('🪪 Criar/Editar RG', 'Use: *!criarrg Nome | Idade | Cidade*\n› Ex: *!criarrg Coel | 17 | Paris*') }, { quoted: msg });
        return true;
      }
      const prev = rgDb[unif] || {};
      rgDb[unif] = {
        cpf: prev.cpf || `${Math.floor(100+Math.random()*899)}.${Math.floor(100+Math.random()*899)}.${Math.floor(100+Math.random()*899)}-${Math.floor(10+Math.random()*89)}`,
        nome: nomeRg.slice(0, 32),
        idade: (idade || prev.idade || '??').slice(0, 12),
        cidade: (cidade || prev.cidade || 'Viper City').slice(0, 24),
        emitido: new Date().toLocaleDateString('pt-BR')
      };
      saveDB('rgs_v32', rgDb);
      await sock.sendMessage(from, { text: decorarNatal('🪪 RG Oficial Emitido!', `✦ *Nome:* ${rgDb[unif].nome}\n🆔 *CPF Virtual:* \`${rgDb[unif].cpf}\`\n🎂 *Idade:* ${rgDb[unif].idade}  │  🏙️ *Cidade:* ${rgDb[unif].cidade}`) }, { quoted: msg });
      return true;
    }

    if (cmd === 'renovarrg') {
      if (!rgDb[unif]) { await sock.sendMessage(from, { text: decorarNatal('RG', 'Crie seu RG primeiro com *!criarrg Nome | Idade | Cidade*!') }, { quoted: msg }); return true; }
      rgDb[unif].emitido = new Date().toLocaleDateString('pt-BR');
      saveDB('rgs_v32', rgDb);
      await sock.sendMessage(from, { text: decorarNatal('🪪 RG Renovado!', `✦ Documento de *${rgDb[unif].nome}* renovado em ${rgDb[unif].emitido}!`) }, { quoted: msg });
      return true;
    }

    const r = rgDb[alvoK];
    if (!r) {
      await sock.sendMessage(from, { text: decorarNatal('🪪 RG', `◈ *${alvoN}* ainda não emitiu RG! Crie com *!criarrg Nome | Idade | Cidade*.`) }, { quoted: msg });
      return true;
    }
    const car = loadDB('carreiras_v32', {})[alvoK];
    await sock.sendMessage(from, {
      text: decorarNatal(`🪪 RG · ${r.nome}`, `🆔 *CPF:* \`${r.cpf}\`\n🎂 *Idade:* ${r.idade}  │  🏙️ *Cidade:* ${r.cidade}\n💼 *Carreira:* ${car ? `${car.emoji} ${car.area}` : 'Sem emprego (!carreira)'}\n📅 *Emissão:* ${r.emitido}`)
    }, { quoted: msg });
    return true;
  }

  // ==================== 3. TOP 10 MAGNATAS ====================
  if (cmd === 'topmagnatas' || cmd === 'magnatas') {
    const gdb = loadDB('golds_vida', {});
    const top = Object.entries(gdb)
      .map(([k, v]) => ({ nome: resolverNomeLimpo(k, v.nome || 'Membro'), total: (v.carteira || 0) + (v.banco || 0) }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);
    const med = ['🥇','🥈','🥉','4️⃣','5️⃣','6️⃣','7️⃣','8️⃣','9️⃣','🔟'];
    const linhas = top.length
      ? top.map((u, i) => `${med[i]} *${u.nome}*\n   ╰ 💰 ${u.total.toLocaleString('pt-BR')} Golds`).join('\n')
      : '◈ Nenhum registro ainda!';
    await sock.sendMessage(from, { text: `🏆 *TOP 10 MAGNATAS* 🏆\n💰 _Critério: Carteira + Banco_\n\n${linhas}` }, { quoted: msg });
    return true;
  }

  // ==================== 4. PREFEITURA & GESTÃO PÚBLICA ====================
  if (['prefeitura','resetprefeitura','criareleicao','candidatar','votar','encerrareleicao','caixa','doarcaixa','construir','nomear','demitir','perdoar','soltar','bloquear','inflacao','deflacao','pedagio','feriado','estadositio','festapublica','multar','imposto','beneficio','lei','anunciar','sabotar','milicia','desviar','impeachment','votarimp'].includes(cmd)) {
    const { db, p } = getPrefeitura(from);
    const ehAdm = await verificarAdmin(sock, from, sender, msg);

    if (cmd === 'prefeitura') {
      const gNome = (c) => p.gabinete?.[c]?.nome || '_Vago_';
      const obrasTxt = p.obras?.length ? p.obras.join(', ') : '_Nenhuma_';
      const painel =
        `🏛️ *GESTÃO PÚBLICA MUNICIPAL*\n` +
        `──────────────────────────\n\n` +
        `💰 *TESOURO MUNICIPAL:* ${p.tesouro.toLocaleString('pt-BR')} G\n` +
        `📈 *INFLAÇÃO:* ${Number(p.inflacao || 1).toFixed(1)}x\n` +
        `🚧 *PEDÁGIO:* ${p.pedagio ? 'ATIVO' : 'INATIVO'}\n\n` +
        `👥 *GABINETE REAL:*\n` +
        `👑 *Prefeito:* ${gNome('Prefeito')}\n` +
        `🚔 *Policial:* ${gNome('Policial')}\n` +
        `💰 *Tesoureiro:* ${gNome('Tesoureiro')}\n` +
        `⚖️ *Juiz:* ${gNome('Juiz')}\n\n` +
        `🏗️ *INFRAESTRUTURA:*\n` +
        `▪️ *Obras:* ${obrasTxt}\n` +
        `▪️ *Estado de Sítio:* ${p.estadoSitio ? '🚨 ATIVO' : '🕊️ Normal'}\n` +
        `▪️ *Calendário:* ${p.feriado ? '🏖️ Feriado' : '💼 Dia Útil'}\n` +
        (p.leis?.length ? `▪️ *Última Lei:* _${p.leis[p.leis.length - 1]}_\n` : '') +
        `\n📜 *COMANDOS:*\n` +
        `─ *Eleição:* !criareleicao · !candidatar · !votar · !encerrareleicao\n` +
        `─ *Gestão:* !construir · !feriado · !festapublica · !pedagio · !lei\n` +
        `─ *Econ:* !inflacao · !deflacao · !caixa · !doarcaixa · !imposto · !beneficio\n` +
        `─ *Jurídico:* !nomear · !demitir · !bloquear · !soltar · !multar · !perdoar\n` +
        `─ *Segurança:* !estadositio · !anunciar · !impeachment · !sabotar · !milicia`;
      await sock.sendMessage(from, { text: painel }, { quoted: msg });
      return true;
    }

    if (cmd === 'resetprefeitura') {
      if (!ehAdm) { await sock.sendMessage(from, { text: decorarNatal('Prefeitura', '🔒 Apenas administradores podem resetar a prefeitura!') }, { quoted: msg }); return true; }
      delete db[from];
      saveDB('prefeitura_v32', db);
      await sock.sendMessage(from, { text: `🏛️ *PREFEITURA RESETADA COM SUCESSO!*\n\nO mandato foi cassado, os cofres zerados e todas as contas bloqueadas liberadas. Um ADM já pode usar *!criareleicao*!` }, { quoted: msg });
      return true;
    }

    if (cmd === 'criareleicao') {
      if (!ehAdm) { await sock.sendMessage(from, { text: decorarNatal('Eleições', '🔒 Apenas ADMs podem abrir eleições!') }, { quoted: msg }); return true; }
      p.eleicao = { aberta: true, candidatos: [], votos: {} };
      saveDB('prefeitura_v32', db);
      await sock.sendMessage(from, { text: decorarNatal('🗳️ Eleições Abertas!', '✦ Candidaturas abertas para *Prefeito(a)*!\n▸ Inscreva-se: *!candidatar*\n▸ Vote: *!votar <número>*\n▸ Encerrar (ADM): *!encerrareleicao*') }, { quoted: msg });
      return true;
    }

    if (cmd === 'candidatar') {
      if (!p.eleicao?.aberta) { await sock.sendMessage(from, { text: decorarNatal('Eleições', '◈ Nenhuma eleição aberta! Peça a um ADM: *!criareleicao*') }, { quoted: msg }); return true; }
      if (p.eleicao.candidatos.some(c => c.jid === unif)) { await sock.sendMessage(from, { text: decorarNatal('Candidatura', '◈ Você já está inscrito(a) nesta eleição!') }, { quoted: msg }); return true; }
      const num = p.eleicao.candidatos.length + 1;
      p.eleicao.candidatos.push({ num, jid: unif, nome });
      saveDB('prefeitura_v32', db);
      await sock.sendMessage(from, { text: decorarNatal('🙋 Candidatura Registrada!', `✦ *${nome}* concorre com o número *${num}*!\n› Vote com *!votar ${num}*`) }, { quoted: msg });
      return true;
    }

    if (cmd === 'votar') {
      if (!p.eleicao?.aberta) { await sock.sendMessage(from, { text: decorarNatal('Eleições', '◈ Nenhuma eleição aberta agora!') }, { quoted: msg }); return true; }
      const n = parseInt(args[0], 10);
      const cand = p.eleicao.candidatos.find(c => c.num === n);
      if (!cand) {
        const lista = p.eleicao.candidatos.map(c => `*${c.num}.* ${c.nome}`).join('\n') || 'Nenhum candidato ainda (!candidatar)';
        await sock.sendMessage(from, { text: decorarNatal('🗳️ Candidatos', `${lista}\n\n› Vote: *!votar <número>*`) }, { quoted: msg });
        return true;
      }
      p.eleicao.votos[unif] = n;
      saveDB('prefeitura_v32', db);
      await sock.sendMessage(from, { text: decorarNatal('✅ Voto Confirmado!', `✦ *${nome}* votou no candidato *#${cand.num} (${cand.nome})*!`) }, { quoted: msg });
      return true;
    }

    if (cmd === 'encerrareleicao') {
      if (!ehAdm) { await sock.sendMessage(from, { text: decorarNatal('Eleições', '🔒 Apenas ADMs podem encerrar eleições!') }, { quoted: msg }); return true; }
      if (!p.eleicao?.candidatos?.length) { await sock.sendMessage(from, { text: decorarNatal('Eleições', '◈ Nenhum candidato inscrito!') }, { quoted: msg }); return true; }
      const contagem = {};
      for (const v of Object.values(p.eleicao.votos || {})) contagem[v] = (contagem[v] || 0) + 1;
      const ord = [...p.eleicao.candidatos].sort((a, b) => (contagem[b.num] || 0) - (contagem[a.num] || 0));
      const win = ord[0];
      p.gabinete.Prefeito = { jid: win.jid, nome: win.nome };
      p.eleicao = null;
      saveDB('prefeitura_v32', db);
      await sock.sendMessage(from, { text: decorarNatal('👑 NOVO(A) PREFEITO(A) ELEITO(A)!', `🏆 *${win.nome}* venceu com *${contagem[win.num] || 0} voto(s)* e assumiu a Prefeitura!\n› Veja o gabinete em *!prefeitura*!`) }, { quoted: msg });
      return true;
    }

    if (cmd === 'caixa' || cmd === 'doarcaixa') {
      const val = parseInt(args[0], 10) || parseInt(args[1], 10) || 0;
      if (cmd === 'doarcaixa' || (cmd === 'caixa' && args[0] === 'depositar')) {
        if (val <= 0) { await sock.sendMessage(from, { text: decorarNatal('Tesouro Municipal', 'Ex: *!doarcaixa 500*') }, { quoted: msg }); return true; }
        const { gdb, g } = getContaGolds(unif, nome);
        if ((g.carteira || 0) < val) { await sock.sendMessage(from, { text: decorarNatal('Saldo Insuficiente', `◈ Você tem *${g.carteira || 0} G* na carteira.`) }, { quoted: msg }); return true; }
        g.carteira -= val; p.tesouro += val;
        saveDB('golds_vida', gdb); saveDB('prefeitura_v32', db);
        await sock.sendMessage(from, { text: decorarNatal('💰 Doação ao Tesouro!', `✦ *${nome}* depositou *+${val} G* no Tesouro Municipal! (Total: *${p.tesouro.toLocaleString('pt-BR')} G*)`) }, { quoted: msg });
        return true;
      }
      if (cmd === 'caixa' && args[0] === 'sacar') {
        if (!ehAdm && !ehDoGabinete(p, unif, ['Prefeito', 'Tesoureiro'])) {
          await sock.sendMessage(from, { text: decorarNatal('Cofre', '🔒 Apenas Prefeito, Tesoureiro ou ADM pode sacar do Tesouro!') }, { quoted: msg });
          return true;
        }
        if (val <= 0 || val > p.tesouro) { await sock.sendMessage(from, { text: decorarNatal('Tesouro', `◈ Disponível no cofre: *${p.tesouro} G*.`) }, { quoted: msg }); return true; }
        const { gdb, g } = getContaGolds(unif, nome);
        p.tesouro -= val; g.carteira = (g.carteira || 0) + val;
        saveDB('golds_vida', gdb); saveDB('prefeitura_v32', db);
        await sock.sendMessage(from, { text: decorarNatal('💸 Saque Municipal', `✦ *${val} G* retirados do Tesouro por *${nome}*!`) }, { quoted: msg });
        return true;
      }
      await sock.sendMessage(from, { text: decorarNatal('💰 Tesouro Municipal', `◈ *Saldo em cofre:* *${p.tesouro.toLocaleString('pt-BR')} Golds*\n› Deposite: *!doarcaixa <valor>* · Sacar (Prefeito/Tesoureiro): *!caixa sacar <valor>*`) }, { quoted: msg });
      return true;
    }

    if (cmd === 'construir') {
      const k = normStr(args[0] || '');
      if (!k || !OBRAS_CATALOGO[k]) {
        const list = Object.entries(OBRAS_CATALOGO).map(([id, o]) => `🏗️ *!construir ${id}* — ${o.nome} _(${o.custo} G · ${o.efeito})_`).join('\n');
        await sock.sendMessage(from, { text: decorarNatal('🏗️ Catálogo de Obras', `${list}\n\n💰 Tesouro atual: *${p.tesouro} G*`) }, { quoted: msg });
        return true;
      }
      if (!ehAdm && !ehDoGabinete(p, unif, ['Prefeito', 'Tesoureiro'])) {
        await sock.sendMessage(from, { text: decorarNatal('Obras', '🔒 Apenas o Prefeito, Tesoureiro ou ADM pode aprovar obras!') }, { quoted: msg });
        return true;
      }
      const obra = OBRAS_CATALOGO[k];
      if (p.tesouro < obra.custo) { await sock.sendMessage(from, { text: decorarNatal('Tesouro Insuficiente', `◈ Custa *${obra.custo} G* e o cofre tem *${p.tesouro} G*!`) }, { quoted: msg }); return true; }
      p.tesouro -= obra.custo;
      if (!p.obras.includes(obra.nome)) p.obras.push(obra.nome);
      saveDB('prefeitura_v32', db);
      await sock.sendMessage(from, { text: decorarNatal('🏗️ Obra Inaugurada!', `✦ *${obra.nome}* construída! (${obra.efeito})`) }, { quoted: msg });
      return true;
    }

    if (cmd === 'nomear' || cmd === 'demitir') {
      if (!ehAdm && !ehDoGabinete(p, unif, ['Prefeito'])) {
        await sock.sendMessage(from, { text: decorarNatal('Gabinete', '🔒 Apenas o Prefeito ou ADM pode nomear/demitir cargos!') }, { quoted: msg });
        return true;
      }
      const cargoRaw = normStr(args[0] || '');
      const mapaCargo = { prefeito: 'Prefeito', policial: 'Policial', tesoureiro: 'Tesoureiro', juiz: 'Juiz' };
      const cargo = mapaCargo[cargoRaw];
      if (!cargo || (cmd === 'nomear' && !alvoUnif)) {
        await sock.sendMessage(from, { text: decorarNatal('Gabinete', `Use: *!nomear policial @membro* ou *!demitir policial*\nCargos: Prefeito, Policial, Tesoureiro, Juiz`) }, { quoted: msg });
        return true;
      }
      p.gabinete[cargo] = cmd === 'nomear' ? { jid: alvoUnif, nome: alvoNome } : null;
      saveDB('prefeitura_v32', db);
      await sock.sendMessage(from, { text: decorarNatal('⚖️ Gabinete Atualizado!', cmd === 'nomear' ? `✦ *${alvoNome}* foi nomeado(a) *${cargo}*!` : `◈ Cargo de *${cargo}* agora está vago.`) }, { quoted: msg });
      return true;
    }

    // Ações administrativas & secretas da prefeitura
    if (['inflacao','deflacao','pedagio','feriado','estadositio','festapublica','lei','anunciar','bloquear','soltar','perdoar','multar','imposto','beneficio','sabotar','milicia','desviar','impeachment','votarimp'].includes(cmd)) {
      if (cmd === 'impeachment') {
        p.impeachment = { votosSim: [unif], votosNao: [] };
        saveDB('prefeitura_v32', db);
        await sock.sendMessage(from, { text: decorarNatal('⚖️ IMPEACHMENT ABERTO!', `✦ *${nome}* abriu votação de impeachment! Vote com *!votarimp sim* ou *!votarimp nao* (5 votos SIM cassam o Prefeito!).`) }, { quoted: msg });
        return true;
      }
      if (cmd === 'votarimp') {
        if (!p.impeachment) { await sock.sendMessage(from, { text: decorarNatal('Impeachment', '◈ Nenhuma votação aberta! Abra com *!impeachment*.') }, { quoted: msg }); return true; }
        const v = normStr(args[0] || '');
        if (v === 'sim') { if (!p.impeachment.votosSim.includes(unif)) p.impeachment.votosSim.push(unif); }
        else if (v === 'nao') { if (!p.impeachment.votosNao.includes(unif)) p.impeachment.votosNao.push(unif); }
        if (p.impeachment.votosSim.length >= 5) {
          p.gabinete.Prefeito = null; p.impeachment = null;
          saveDB('prefeitura_v32', db);
          await sock.sendMessage(from, { text: decorarNatal('🏛️ MANDATO CASSADO!', '⚖️ O Impeachment atingiu 5 votos! O cargo de Prefeito está vago!') }, { quoted: msg });
          return true;
        }
        saveDB('prefeitura_v32', db);
        await sock.sendMessage(from, { text: decorarNatal('🗳️ Voto Impeachment', `SIM: *${p.impeachment.votosSim.length}/5*  │  NÃO: *${p.impeachment.votosNao.length}*`) }, { quoted: msg });
        return true;
      }
      if (cmd === 'sabotar') {
        const dano = Math.min(p.tesouro, Math.floor(Math.random() * 500) + 150);
        p.tesouro = Math.max(0, p.tesouro - dano);
        saveDB('prefeitura_v32', db);
        await sock.sendMessage(from, { text: decorarNatal('🤫 Sabotagem nas Sombras!', `💥 Alguém sabotou a cidade e causou prejuízo de *-${dano} G* no Tesouro Municipal!`) }, { quoted: msg });
        return true;
      }
      if (cmd === 'milicia') {
        const alvoM = alvoNome || 'a oposição';
        await sock.sendMessage(from, { text: decorarNatal('🔫 Ação Clandestina', `⚠️ Rumores dizem que a milícia deu um susto em *${alvoM}* nos becos da cidade!`) }, { quoted: msg });
        return true;
      }

      if (!ehAdm && !ehDoGabinete(p, unif, ['Prefeito', 'Policial', 'Tesoureiro', 'Juiz'])) {
        await sock.sendMessage(from, { text: decorarNatal('Prefeitura', '🔒 Apenas membros do Gabinete (Prefeito, Policial, Tesoureiro, Juiz) ou ADMs podem usar este comando!') }, { quoted: msg });
        return true;
      }

      if (cmd === 'inflacao') { p.inflacao = Math.min(2.0, Math.max(0.5, parseFloat(args[0]) || +(p.inflacao + 0.2).toFixed(1))); }
      else if (cmd === 'deflacao') { p.inflacao = Math.max(0.5, +(p.inflacao - 0.2).toFixed(1)); }
      else if (cmd === 'pedagio') { p.pedagio = !p.pedagio; }
      else if (cmd === 'feriado') { p.feriado = !p.feriado; }
      else if (cmd === 'estadositio') { p.estadoSitio = !p.estadoSitio; }
      else if (cmd === 'lei' && textoArg) { p.leis.push(textoArg.slice(0, 120)); }
      else if (cmd === 'bloquear' && alvoUnif) { if (!p.bloqueados.includes(alvoUnif)) p.bloqueados.push(alvoUnif); }
      else if ((cmd === 'soltar' || cmd === 'perdoar') && alvoUnif) { p.bloqueados = p.bloqueados.filter(x => x !== alvoUnif); p.presos = p.presos.filter(x => x !== alvoUnif); }
      else if (cmd === 'multar' && alvoUnif) {
        const valM = Math.max(50, parseInt(args.find(a => /^\d+$/.test(a)) || '200', 10));
        const { gdb, g } = getContaGolds(alvoUnif, alvoNome);
        g.carteira = Math.max(0, (g.carteira || 0) - valM);
        p.tesouro += valM;
        saveDB('golds_vida', gdb);
      } else if (cmd === 'desviar') {
        const valD = Math.min(p.tesouro, Math.max(100, parseInt(args[0], 10) || 400));
        const { gdb, g } = getContaGolds(unif, nome);
        p.tesouro -= valD; g.carteira = (g.carteira || 0) + valD;
        saveDB('golds_vida', gdb);
      } else if (cmd === 'beneficio' && alvoUnif) {
        const valB = Math.min(p.tesouro, 300);
        const { gdb, g } = getContaGolds(alvoUnif, alvoNome);
        p.tesouro -= valB; g.carteira = (g.carteira || 0) + valB;
        saveDB('golds_vida', gdb);
      }

      saveDB('prefeitura_v32', db);
      await sock.sendMessage(from, {
        text: decorarNatal(`🏛️ Decreto · !${cmd}`, cmd === 'anunciar' ? `📢 *COMUNICADO OFICIAL DA PREFEITURA:*\n${textoArg || 'Atenção cidadãos!'}` : `✦ Ação *!${cmd}* executada com sucesso por *${nome}*! Veja o painel atualizado em *!prefeitura*.`)
      }, { quoted: msg });
      return true;
    }
  }

  // ==================== 5. FAZENDA INTERATIVA ====================
  if (['fazendav32', 'plantar', 'regar', 'colher', 'topfazenda', 'fazendanome'].includes(cmd)) {
    const fDb = loadDB('fazendas_v32', {});
    if (!fDb[unif]) fDb[unif] = { nome: `Fazenda de ${nome}`, planta: null, plantadoEm: 0, regada: false, colheitas: 0, lucroTotal: 0 };
    const f = fDb[unif];

    if (cmd === 'fazendanome' && textoArg) { f.nome = textoArg.slice(0, 32); saveDB('fazendas_v32', fDb); await sock.sendMessage(from, { text: decorarNatal('🏡 Fazenda Renomeada', `✦ Novo nome: *${f.nome}*`) }, { quoted: msg }); return true; }
    if (cmd === 'topfazenda') {
      const top = Object.values(fDb).sort((a, b) => (b.colheitas || 0) - (a.colheitas || 0)).slice(0, 8);
      await sock.sendMessage(from, { text: decorarNatal('🏆 Top Fazendeiros', top.map((x, i) => `${i+1}. *${x.nome}* — ${x.colheitas} colheitas (${x.lucroTotal} G)`).join('\n') || 'Nenhuma fazenda ainda!') }, { quoted: msg });
      return true;
    }
    if (cmd === 'plantar') {
      const sem = textoArg || escolher(['Milho 🌽', 'Trigo 🌾', 'Morango 🍓', 'Café ☕', 'Abóbora 🎃']);
      f.planta = sem; f.plantadoEm = Date.now(); f.regada = false;
      saveDB('fazendas_v32', fDb);
      await sock.sendMessage(from, { text: decorarNatal('🌱 Semente Plantada!', `✦ Você plantou *${sem}* em *${f.nome}*!\n› Regue com *!regar* e depois colha com *!colher*!`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'regar') {
      if (!f.planta) { await sock.sendMessage(from, { text: decorarNatal('💧 Regar', 'Plante algo primeiro com *!plantar milho*!') }, { quoted: msg }); return true; }
      f.regada = true; saveDB('fazendas_v32', fDb);
      await sock.sendMessage(from, { text: decorarNatal('💧 Plantação Regada!', `✦ Sua plantação de *${f.planta}* recebeu água e dobrou a qualidade! Colha com *!colher*!`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'colher') {
      if (!f.planta) { await sock.sendMessage(from, { text: decorarNatal('🚜 Colher', 'Nada plantado ainda! Use *!plantar*!') }, { quoted: msg }); return true; }
      const ganho = (Math.floor(Math.random() * 260) + 180) * (f.regada ? 2 : 1);
      const { gdb, g } = getContaGolds(unif, nome);
      g.carteira = (g.carteira || 0) + ganho;
      saveDB('golds_vida', gdb);
      const pNome = f.planta;
      f.planta = null; f.regada = false; f.colheitas += 1; f.lucroTotal += ganho;
      saveDB('fazendas_v32', fDb);
      await sock.sendMessage(from, { text: decorarNatal('🌾 Colheita Vendida!', `✦ Você colheu *${pNome}* e lucrou *+${ganho} Golds*!`) }, { quoted: msg });
      return true;
    }
    await sock.sendMessage(from, { text: decorarNatal(`🏡 ${f.nome}`, `🌱 *Plantação:* ${f.planta || 'Vazia (!plantar)'}\n💧 *Regada:* ${f.regada ? 'Sim ✓' : 'Não (!regar)'}\n🌾 *Colheitas:* ${f.colheitas}  │  💰 *Lucro total:* ${f.lucroTotal} G`) }, { quoted: msg });
    return true;
  }

  // ==================== 6. CRIME & ILEGAL ====================
  if (['crime', 'roubar', 'hackear', 'assaltobanco', 'presos', 'subornar', 'vinganca'].includes(cmd)) {
    const { db: pDb, p } = getPrefeitura(from);
    const { gdb, g } = getContaGolds(unif, nome);

    if (cmd === 'presos') {
      const lista = (p.presos || []).map((id, i) => `${i+1}. ⛓️ *${resolverNomeLimpo(id, 'Detento')}*`).join('\n') || '🕊️ Cela vazia! Nenhum preso no momento.';
      await sock.sendMessage(from, { text: decorarNatal('⛓️ Presos da Cidade', `${lista}\n\n› Subornar guarda (400 G): *!subornar*`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'subornar') {
      if (!p.presos.includes(unif)) { await sock.sendMessage(from, { text: decorarNatal('Suborno', '◈ Você não está preso!') }, { quoted: msg }); return true; }
      if ((g.carteira || 0) < 400) { await sock.sendMessage(from, { text: decorarNatal('Suborno', '◈ Precisa de *400 G* na carteira!') }, { quoted: msg }); return true; }
      g.carteira -= 400; p.presos = p.presos.filter(x => x !== unif);
      saveDB('golds_vida', gdb); saveDB('prefeitura_v32', pDb);
      await sock.sendMessage(from, { text: decorarNatal('🤝 Solto na Surdina!', `✦ *${nome}* pagou 400 G e saiu da cadeia!`) }, { quoted: msg });
      return true;
    }
    if (p.presos.includes(unif)) {
      await sock.sendMessage(from, { text: decorarNatal('⛓️ Você Está Preso!', '◈ Pague fiança com *!subornar* (400 G) ou peça pro Policial/Prefeito usar *!soltar @você*!') }, { quoted: msg });
      return true;
    }

    const sucesso = Math.random() < (cmd === 'assaltobanco' ? 0.35 : 0.58);
    if (!sucesso) {
      p.presos.push(unif);
      saveDB('prefeitura_v32', pDb);
      await sock.sendMessage(from, { text: decorarNatal('🚔 PRESO EM FLAGRANTE!', `🚨 A polícia cercou *${nome}* durante *!${cmd}* e levou direto pra cadeia!\n› Saia com *!subornar* (400 G) ou *!soltar*.`) }, { quoted: msg });
      return true;
    }
    if ((cmd === 'roubar' || cmd === 'vinganca') && alvoUnif && alvoUnif !== unif) {
      const { g: gAlvo } = getContaGolds(alvoUnif, alvoNome);
      const roubado = Math.min(gAlvo.carteira || 0, Math.floor(Math.random() * 280) + 80);
      gAlvo.carteira = Math.max(0, (gAlvo.carteira || 0) - roubado);
      g.carteira = (g.carteira || 0) + roubado;
      saveDB('golds_vida', gdb);
      await sock.sendMessage(from, { text: decorarNatal(cmd === 'vinganca' ? '🩸 Vingança Concluída!' : '🥷 Roubo Bem-Sucedido!', `✦ *${nome}* levou *${roubado} Golds* da carteira de *${alvoNome}*!`) }, { quoted: msg });
      return true;
    }
    const lucro = cmd === 'assaltobanco' ? Math.floor(Math.random() * 1400) + 700 : Math.floor(Math.random() * 420) + 140;
    g.carteira = (g.carteira || 0) + lucro;
    saveDB('golds_vida', gdb);
    await sock.sendMessage(from, { text: decorarNatal(`☢️ ${cmd.toUpperCase()} Concluído!`, `✦ *${nome}* escapou ileso e faturou *+${lucro} Golds*!`) }, { quoted: msg });
    return true;
  }

  // ==================== 7. CASSINO (!tigrinho, !bicho, !foguetinho, !rifa) ====================
  if (['tigrinho', 'bicho', 'foguetinho', 'rifa'].includes(cmd)) {
    const aposta = Math.max(50, Math.min(5000, parseInt(args[0], 10) || 100));
    const { gdb, g } = getContaGolds(unif, nome);
    if ((g.carteira || 0) < aposta) {
      await sock.sendMessage(from, { text: decorarNatal('🎲 Cassino', `◈ Você precisa de *${aposta} G* na carteira! Saldo: *${g.carteira || 0} G*.`) }, { quoted: msg });
      return true;
    }
    g.carteira -= aposta;

    if (cmd === 'tigrinho') {
      const syms = ['🐯','🍊','💰','💎','🍀','🍒'];
      const r1 = escolher(syms), r2 = escolher(syms), r3 = escolher(syms);
      const mult = (r1 === r2 && r2 === r3) ? (r1 === '🐯' ? 8 : 5) : ((r1 === r2 || r2 === r3 || r1 === r3) ? 1.8 : 0);
      const premio = Math.round(aposta * mult);
      g.carteira += premio; saveDB('golds_vida', gdb);
      await sock.sendMessage(from, { text: decorarNatal('🐯 Fortune Tiger', `[ ${r1} | ${r2} | ${r3} ]\n\n${premio > 0 ? `🎉 *GANHOU ${premio} GOLDS!!* (${mult}x)` : `💨 Não bateu dessa vez (-${aposta} G)!`}\n💰 Saldo: *${g.carteira} G*`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'bicho') {
      const esc = normStr(args[1] || escolher(ANIMAIS_BICHO));
      const sort = escolher(ANIMAIS_BICHO);
      const win = esc === sort;
      const premio = win ? aposta * 12 : 0;
      g.carteira += premio; saveDB('golds_vida', gdb);
      await sock.sendMessage(from, { text: decorarNatal('🦓 Jogo do Bicho', `🎯 Seu bicho: *${esc.toUpperCase()}*\n🎲 Deu na cabeça: *${sort.toUpperCase()}*\n\n${win ? `🎉 *BATEU NA CABEÇA!! +${premio} Golds!!*` : `💨 Quase! (-${aposta} G)`}`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'foguetinho') {
      const alvoMult = Math.max(1.2, Math.min(10, parseFloat(args[1]) || 2.0));
      const crash = +(1 + Math.random() * Math.random() * 6).toFixed(2);
      const win = crash >= alvoMult;
      const premio = win ? Math.round(aposta * alvoMult) : 0;
      g.carteira += premio; saveDB('golds_vida', gdb);
      await sock.sendMessage(from, { text: decorarNatal('🚀 Foguetinho Crash', `🎯 Saque alvo: *${alvoMult}x*  │  💥 Explodiu em: *${crash}x*\n\n${win ? `🚀 *SACOU A TEMPO! +${premio} Golds!*` : `💥 *BOOM!* Explodiu antes (-${aposta} G)!`}`) }, { quoted: msg });
      return true;
    }
    // !rifa
    const winR = Math.random() < 0.22;
    const premioR = winR ? aposta * 5 : 0;
    g.carteira += premioR; saveDB('golds_vida', gdb);
    await sock.sendMessage(from, { text: decorarNatal('🎫 Rifa Premiada', winR ? `🎉 *BILHETE PREMIADO!!* Você levou *+${premioR} Golds*!` : `💨 Bilhete não sorteado (-${aposta} G).`) }, { quoted: msg });
    return true;
  }

  // ==================== 8. TINDER DO GRUPO ====================
  if (['rgtinder', 'meutinder', 'tinder', 'curtirtinder', 'curtidas', 'ranktinder', 'sairtinder'].includes(cmd)) {
    const tDb = loadDB('tinder_v32', {});
    if (cmd === 'sairtinder') { delete tDb[unif]; saveDB('tinder_v32', tDb); await sock.sendMessage(from, { text: decorarNatal('🔥 Tinder', '✦ Perfil removido do Tinder do grupo!') }, { quoted: msg }); return true; }
    if (cmd === 'rgtinder') {
      const [idade, bio] = textoArg.split('|').map(x => x.trim());
      tDb[unif] = { jid: unif, nome, idade: idade || '18', bio: bio || 'Procurando boas conversas e risadas ✨', likes: tDb[unif]?.likes || 0 };
      saveDB('tinder_v32', tDb);
      await sock.sendMessage(from, { text: decorarNatal('🔥 Perfil Tinder Criado!', `✦ *${nome}*, ${tDb[unif].idade}\n💬 _"${tDb[unif].bio}"_\n› Explore perfis com *!tinder*!`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'meutinder') {
      const me = tDb[unif];
      await sock.sendMessage(from, { text: decorarNatal('🔥 Meu Tinder', me ? `👤 *${me.nome}*, ${me.idade}\n💬 _"${me.bio}"_\n❤️ *Curtidas recebidas:* ${me.likes}` : 'Crie com *!rgtinder Idade | Bio*!') }, { quoted: msg });
      return true;
    }
    if (cmd === 'curtirtinder' && alvoUnif && tDb[alvoUnif]) {
      tDb[alvoUnif].likes = (tDb[alvoUnif].likes || 0) + 1;
      saveDB('tinder_v32', tDb);
      await sock.sendMessage(from, { text: decorarNatal('❤️ Match / Curtida!', `✦ *${nome}* deu super like em *${tDb[alvoUnif].nome}*! (Total: ❤️ ${tDb[alvoUnif].likes})`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'ranktinder' || cmd === 'curtidas') {
      const top = Object.values(tDb).sort((a, b) => (b.likes || 0) - (a.likes || 0)).slice(0, 10);
      await sock.sendMessage(from, { text: decorarNatal('🏆 Ranking Tinder', top.map((u, i) => `${i+1}. *${u.nome}* — ❤️ ${u.likes} curtidas`).join('\n') || 'Ninguém cadastrado (!rgtinder)!') }, { quoted: msg });
      return true;
    }
    const outros = Object.values(tDb).filter(u => u.jid !== unif);
    if (!outros.length) {
      await sock.sendMessage(from, { text: decorarNatal('🔥 Tinder do Grupo', '◈ Ainda não há outros perfis! Cadastre-se com *!rgtinder Idade | Bio*!') }, { quoted: msg });
      return true;
    }
    const pick = escolher(outros);
    await sock.sendMessage(from, { text: decorarNatal(`🔥 ${pick.nome}, ${pick.idade}`, `💬 _"${pick.bio}"_\n❤️ *Curtidas:* ${pick.likes}\n\n› Curta com *!curtirtinder @pessoa* ou veja outro com *!tinder*!`) }, { quoted: msg });
    return true;
  }

  return false;
}

module.exports = {
  handlePrefeituraVidaV32,
  ALL_PREFEITURA_VIDA_V32_COMMANDS
};
