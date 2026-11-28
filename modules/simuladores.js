const axios = require('axios');
const { decorarNatal, escolher } = require('../utils/natal');

const ALL_SIMULADORES_COMMANDS = [
  'cotacao', 'cep', 'ddd', 'feriados', 'gerarqr',
  'times', 'sortearordem', 'roletacustom', 'calcporcentagem', 'calcdesconto',
  'dividirconta', 'conversortempo', 'idade', 'proximoniver', 'signochines',
  'sortearfilme', 'sortearserie', 'sortearjogo', 'gerarnickpro', 'gerarideiaprojeto',
  'gerarrotina', 'decisao', 'moedaviciada', 'dadopersonalizado', 'simulardado'
];

async function handleSimuladores(cmd, ctx) {
  const { sock, from, msg, pushName, args } = ctx;
  if (!ALL_SIMULADORES_COMMANDS.includes(cmd)) return false;

  const textoArg = args.join(' ').trim();

  // 1. COTAÇÃO AO VIVO (Dólar, Euro, Libra, Bitcoin via AwesomeAPI gratuita!)
  if (cmd === 'cotacao') {
    try {
      const { data } = await axios.get('https://economia.awesomeapi.com.br/last/USD-BRL,EUR-BRL,GBP-BRL,BTC-BRL', { timeout: 8000 });
      const fmtVal = k => {
        const x = data[k];
        if (!x) return '—';
        const pct = Number(x.pctChange || 0);
        return `R$ ${Number(x.bid).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${pct >= 0 ? '▲ +' : '▼ '}${pct}%)`;
      };
      await sock.sendMessage(from, {
        text: decorarNatal(
          'Cotação em Tempo Real',
          `◈ *Dólar (USD):* ${fmtVal('USDBRL')}\n` +
          `◈ *Euro (EUR):* ${fmtVal('EURBRL')}\n` +
          `◈ *Libra (GBP):* ${fmtVal('GBPBRL')}\n` +
          `◈ *Bitcoin (BTC):* ${fmtVal('BTCBRL')}`
        )
      }, { quoted: msg });
    } catch {
      await sock.sendMessage(from, { text: decorarNatal('Cotação', '✕ Não consegui consultar a cotação agora. Tente em alguns segundos!') }, { quoted: msg });
    }
    return true;
  }

  // 2. CONSULTAR CEP (ViaCEP gratuito!)
  if (cmd === 'cep') {
    const cepLimpo = (args[0] || '').replace(/\D/g, '');
    if (cepLimpo.length !== 8) {
      await sock.sendMessage(from, { text: decorarNatal('Consultar CEP', 'Informe um CEP de 8 dígitos! Ex: *!cep 20040020*') }, { quoted: msg });
      return true;
    }
    try {
      const { data } = await axios.get(`https://viacep.com.br/ws/${cepLimpo}/json/`, { timeout: 8000 });
      if (data.erro) throw new Error('CEP não encontrado.');
      await sock.sendMessage(from, {
        text: decorarNatal(
          `CEP · ${data.cep}`,
          `◈ *Logradouro:* ${data.logradouro || '—'}\n◈ *Bairro:* ${data.bairro || '—'}\n◈ *Cidade:* ${data.localidade} - ${data.uf}\n◈ *DDD:* ${data.ddd || '—'}`
        )
      }, { quoted: msg });
    } catch {
      await sock.sendMessage(from, { text: decorarNatal('CEP', '✕ CEP não encontrado.') }, { quoted: msg });
    }
    return true;
  }

  // 3. CONSULTAR DDD (BrasilAPI gratuita!)
  if (cmd === 'ddd') {
    const ddd = (args[0] || '').replace(/\D/g, '');
    if (ddd.length !== 2) {
      await sock.sendMessage(from, { text: decorarNatal('Consultar DDD', 'Informe um DDD de 2 dígitos! Ex: *!ddd 21*') }, { quoted: msg });
      return true;
    }
    try {
      const { data } = await axios.get(`https://brasilapi.com.br/api/ddd/v1/${ddd}`, { timeout: 8000 });
      const cidades = (data.cities || []).slice(0, 14).join(', ');
      await sock.sendMessage(from, {
        text: decorarNatal(`DDD ${ddd}`, `◈ *Estado:* ${data.state}\n◈ *Algumas Cidades:* ${cidades}`)
      }, { quoted: msg });
    } catch {
      await sock.sendMessage(from, { text: decorarNatal('DDD', `✕ DDD ${ddd} não encontrado no Brasil.`) }, { quoted: msg });
    }
    return true;
  }

  // 4. FERIADOS NACIONAIS (BrasilAPI gratuita!)
  if (cmd === 'feriados') {
    const ano = parseInt(args[0], 10) || new Date().getFullYear();
    try {
      const { data } = await axios.get(`https://brasilapi.com.br/api/feriados/v1/${ano}`, { timeout: 8000 });
      const linhas = (data || []).map(f => {
        const [y, m, d] = f.date.split('-');
        return `◈ *${d}/${m}* — ${f.name}`;
      }).join('\n');
      await sock.sendMessage(from, { text: decorarNatal(`Feriados Nacionais · ${ano}`, linhas) }, { quoted: msg });
    } catch {
      await sock.sendMessage(from, { text: decorarNatal('Feriados', '✕ Não consegui carregar os feriados agora.') }, { quoted: msg });
    }
    return true;
  }

  // 5. GERADOR DE QR CODE REAL EM IMAGEM!
  if (cmd === 'gerarqr') {
    if (!textoArg) {
      await sock.sendMessage(from, { text: decorarNatal('Gerar QR Code', 'Digite o link ou texto após o comando! Ex: *!gerarqr https://youtube.com*') }, { quoted: msg });
      return true;
    }
    try {
      const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=500x500&margin=20&data=${encodeURIComponent(textoArg)}`;
      const res = await axios.get(qrUrl, { responseType: 'arraybuffer', timeout: 10000 });
      await sock.sendMessage(from, {
        image: Buffer.from(res.data),
        caption: decorarNatal('QR Code Gerado!', `◈ *Conteúdo:* ${textoArg.slice(0, 120)}`)
      }, { quoted: msg });
    } catch {
      await sock.sendMessage(from, { text: decorarNatal('QR Code', '✕ Erro ao gerar QR Code agora.') }, { quoted: msg });
    }
    return true;
  }

  // 6. DIVIDIR TIMES EQUILIBRADOS
  if (cmd === 'times' || cmd === 'sortearordem') {
    const lista = textoArg.split(/[,|]+/).map(x => x.trim()).filter(Boolean);
    if (lista.length < 2) {
      await sock.sendMessage(from, { text: decorarNatal(cmd === 'times' ? 'Dividir Times' : 'Sortear Ordem', `Separe os nomes por vírgula!\n› Ex: *!${cmd} Ana, Caio, Lucas, Bia*`) }, { quoted: msg });
      return true;
    }
    const emb = [...lista].sort(() => Math.random() - 0.5);
    if (cmd === 'times') {
      const meio = Math.ceil(emb.length / 2);
      const t1 = emb.slice(0, meio).join(', ');
      const t2 = emb.slice(meio).join(', ');
      await sock.sendMessage(from, { text: decorarNatal('Times Sorteados!', `✦ *Time A:* ${t1}\n◈ *Time B:* ${t2}`) }, { quoted: msg });
    } else {
      await sock.sendMessage(from, { text: decorarNatal('Ordem Sorteada!', emb.map((n, i) => `${i + 1}º ✦ ${n}`).join('\n')) }, { quoted: msg });
    }
    return true;
  }

  // 7. ROLETA PERSONALIZADA
  if (cmd === 'roletacustom' || cmd === 'decisao') {
    const opts = textoArg.split(/[|,]+/).map(x => x.trim()).filter(Boolean);
    if (opts.length < 2) {
      await sock.sendMessage(from, { text: decorarNatal('Roleta Personalizada', 'Separe as opções com `|`!\n› Ex: *!roletacustom Minecraft | Roblox | Miraculous*') }, { quoted: msg });
      return true;
    }
    await sock.sendMessage(from, { text: decorarNatal('A Roleta Girou...', `◈ Opções: ${opts.join(' · ')}\n\n★ *Vencedor:* *${escolher(opts)}*!`) }, { quoted: msg });
    return true;
  }

  // 8. CALCULADORAS PRÁTICAS (porcentagem, desconto, dividir conta, tempo, idade, aniversário, signo chinês)
  if (cmd === 'calcporcentagem') {
    const pct = parseFloat(args[0]), total = parseFloat(args[1]);
    if (isNaN(pct) || isNaN(total)) {
      await sock.sendMessage(from, { text: decorarNatal('Porcentagem', 'Use: *!calcporcentagem <%> <valor>* (ex: *!calcporcentagem 15 200*)') }, { quoted: msg });
      return true;
    }
    await sock.sendMessage(from, { text: decorarNatal('Cálculo de Porcentagem', `◈ *${pct}%* de *${total}* = *${((pct / 100) * total).toFixed(2)}*`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'calcdesconto') {
    const preco = parseFloat(args[0]), desc = parseFloat(args[1]);
    if (isNaN(preco) || isNaN(desc)) {
      await sock.sendMessage(from, { text: decorarNatal('Calcular Desconto', 'Use: *!calcdesconto <preço> <desconto%>* (ex: *!calcdesconto 150 20*)') }, { quoted: msg });
      return true;
    }
    const econ = preco * (desc / 100);
    await sock.sendMessage(from, { text: decorarNatal('Desconto Calculado', `◈ Preço original: R$ ${preco.toFixed(2)}\n✦ Economia (${desc}%): -R$ ${econ.toFixed(2)}\n★ *Preço final:* *R$ ${(preco - econ).toFixed(2)}*`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'dividirconta') {
    const total = parseFloat(args[0]), pessoas = parseInt(args[1], 10);
    if (isNaN(total) || !pessoas || pessoas < 1) {
      await sock.sendMessage(from, { text: decorarNatal('Dividir Conta', 'Use: *!dividirconta <valor> <pessoas>* (ex: *!dividirconta 120 4*)') }, { quoted: msg });
      return true;
    }
    await sock.sendMessage(from, { text: decorarNatal('Conta Dividida', `◈ R$ ${total.toFixed(2)} ÷ ${pessoas} pessoa(s) = *R$ ${(total / pessoas).toFixed(2)}* cada!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'idade' || cmd === 'proximoniver' || cmd === 'signochines') {
    const dataStr = args[0] || '';
    const m = dataStr.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/);
    if (!m && cmd !== 'signochines') {
      await sock.sendMessage(from, { text: decorarNatal('Data de Nascimento', `Use o formato DD/MM/AAAA!\n› Ex: *!${cmd} 02/11/2013*`) }, { quoted: msg });
      return true;
    }
    if (cmd === 'signochines') {
      const ano = m?.[3] ? parseInt(m[3], 10) : (parseInt(args[0], 10) || 2013);
      const animais = ['Macaco','Galo','Cachorro','Porco','Rato','Boi','Tigre','Coelho','Dragão','Serpente','Cavalo','Cabra'];
      await sock.sendMessage(from, { text: decorarNatal('Horóscopo Chinês', `◈ Quem nasceu em *${ano}* é do ano de: *${animais[ano % 12]}*!`) }, { quoted: msg });
      return true;
    }
    const dia = parseInt(m[1], 10), mes = parseInt(m[2], 10), ano = m[3] ? parseInt(m[3], 10) : new Date().getFullYear();
    const hoje = new Date();
    if (cmd === 'idade') {
      let id = hoje.getFullYear() - ano;
      if (hoje.getMonth() + 1 < mes || (hoje.getMonth() + 1 === mes && hoje.getDate() < dia)) id--;
      await sock.sendMessage(from, { text: decorarNatal('Cálculo de Idade', `◈ Nascido em *${dataStr}* → *${id} anos*!`) }, { quoted: msg });
      return true;
    }
    let prox = new Date(hoje.getFullYear(), mes - 1, dia);
    if (prox < new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())) prox = new Date(hoje.getFullYear() + 1, mes - 1, dia);
    const dias = Math.ceil((prox - hoje) / 86400000);
    await sock.sendMessage(from, { text: decorarNatal('Próximo Aniversário', dias === 0 ? '★ *HOJE É O SEU ANIVERSÁRIO! PARABÉNS!!*' : `✦ Faltam *${dias} dia(s)* para o aniversário em ${String(dia).padStart(2,'0')}/${String(mes).padStart(2,'0')}!`) }, { quoted: msg });
    return true;
  }

  if (cmd === 'dadopersonalizado' || cmd === 'simulardado') {
    const match = (args[0] || '2d20').toLowerCase().match(/^(\d+)d(\d+)$/);
    const qtd = Math.min(20, Math.max(1, match ? parseInt(match[1], 10) : 1));
    const lados = Math.min(1000, Math.max(2, match ? parseInt(match[2], 10) : (parseInt(args[0], 10) || 20)));
    const vals = Array.from({ length: qtd }, () => Math.floor(Math.random() * lados) + 1);
    const soma = vals.reduce((a, b) => a + b, 0);
    await sock.sendMessage(from, { text: decorarNatal(`Rolagem ${qtd}d${lados}`, `◈ Resultados: [${vals.join(', ')}]\n★ *Soma:* *${soma}*`) }, { quoted: msg });
    return true;
  }

  const extras = {
    conversortempo: (() => { const min = parseFloat(args[0]) || 120; return `◈ ${min} minutos = *${(min / 60).toFixed(2)} hora(s)* = *${min * 60} segundos*.`; })(),
    sortearfilme: `✦ Filme sorteado: *${escolher(['Homem-Aranha no Aranhaverso', 'Viva — A Vida é uma Festa', 'O Castelo Animado', 'Klaus (Natal!)', 'Como Treinar o Seu Dragão', 'Divertida Mente 2', 'Guardiões da Galáxia'])}*`,
    sortearserie: `✦ Série/Animação sorteada: *${escolher(['Miraculous', 'Gravity Falls', 'Avatar: A Lenda de Aang', 'Spy x Family', 'Stranger Things', 'Arcane', 'Hora de Aventura'])}*`,
    sortearjogo: `✦ Jogo sorteado: *${escolher(['Minecraft', 'Roblox', 'BitLife', 'Stardew Valley', 'Hollow Knight', 'Rocket League', 'Terraria'])}*`,
    gerarnickpro: `✦ Nicks gerados:\n• \`${pushName.split(' ')[0]}_Vpr\`\n• \`༄${pushName.split(' ')[0]}∞\`\n• \`Nova${pushName.split(' ')[0]}X\``,
    gerarideiaprojeto: `✦ Ideia de projeto: *${escolher(['Um mini-game 5v5 assimétrico com mapas dinâmicos', 'Um servidor RPG com enigmas de runas semanais', 'Um site interativo de fichas de personagens', 'Um bot temático com sistema de cartas colecionáveis'])}*`,
    gerarrotina: `◈ *Mini Rotina Produtiva:*\n1. 25 min foco total em estudos/projeto\n2. 5 min alongamento + água\n3. 30 min treino ou lazer criativo\n4. Tempo livre nos games e resenha!`,
    moedaviciada: `◈ A moeda girou... e caiu em *${Math.random() < 0.75 ? 'SIM, VAI COM TUDO! ★' : 'MELHOR ESPERAR UM POUCO!'}*`
  };

  await sock.sendMessage(from, { text: decorarNatal(`Mini-App · ${cmd}`, extras[cmd] || `✦ Comando *!${cmd}* executado!`) }, { quoted: msg });
  return true;
}

module.exports = { handleSimuladores, ALL_SIMULADORES_COMMANDS };
