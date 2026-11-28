const fs = require('fs');
const path = require('path');

const authDir = path.join(__dirname, '..', 'auth_info');
if (fs.existsSync(authDir)) {
  fs.rmSync(authDir, { recursive: true, force: true });
  console.log('🧹 Sessao antiga (auth_info) removida! Agora rode npm start para gerar um novo codigo de pareamento.');
} else {
  console.log('✅ Nenhuma sessao antiga encontrada. Pode rodar npm start!');
}
