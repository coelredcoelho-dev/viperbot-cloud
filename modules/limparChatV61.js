const ALL_LIMPAR_CHAT_V61_COMMANDS = ['limpar', 'clear', 'clearchat', 'limpartela'];

function construirParedeLimpa() {
  const invisivel = '\u200E\u2800';
  const linhas = Array(148).fill(invisivel).join('\n');
  return `${invisivel}\n${linhas}\n✨ _Chat limpo visualmente — ViperSun ☀️_`;
}

async function handleLimparChatV61(cmd, ctx) {
  if (!ALL_LIMPAR_CHAT_V61_COMMANDS.includes(cmd)) return false;
  const { sock, from, msg } = ctx;
  await sock.sendMessage(from, { react: { text: '🧹', key: msg.key } }).catch(() => {});
  await sock.sendMessage(from, { text: construirParedeLimpa() });
  return true;
}

module.exports = { ALL_LIMPAR_CHAT_V61_COMMANDS, handleLimparChatV61 };
