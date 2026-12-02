const fs = require('fs');
const path = require('path');

const authDir = path.join(__dirname, '..', 'auth_info');
if (!fs.existsSync(authDir)) {
  console.log('◈ Pasta auth_info ainda não existe. Pode rodar npm start!');
  process.exit(0);
}

let removidos = 0;
for (const arq of fs.readdirSync(authDir)) {
  if (arq.startsWith('session-') || arq.startsWith('sender-key-') || arq.startsWith('sender-key-memory-')) {
    fs.unlinkSync(path.join(authDir, arq));
    removidos++;
  }
}
console.log(`✦ Limpeza Bad MAC concluída! ${removidos} arquivo(s) de chave corrompida removidos (creds.json preservado).`);
console.log('› Se o Bad MAC continuar mesmo assim, rode: npm run limpar-sessao e reconecte com novo código de pareamento.');
