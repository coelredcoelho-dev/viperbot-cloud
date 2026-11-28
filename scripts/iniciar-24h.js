const { spawn } = require('child_process');
const path = require('path');

const indexPath = path.join(__dirname, '..', 'index.js');

function iniciarComSupervisor() {
  console.log('\n✦ [SUPERVISOR 24h] Iniciando ViperBot...');
  const proc = spawn(process.execPath, [indexPath], {
    stdio: 'inherit',
    env: process.env
  });

  proc.on('close', code => {
    if (code === 0) {
      console.log('◈ Bot encerrado manualmente.');
      process.exit(0);
    }
    console.log(`⚠️ [SUPERVISOR 24h] Bot caiu com código ${code}. Reiniciando automaticamente em 4s...`);
    setTimeout(iniciarComSupervisor, 4000);
  });
}

iniciarComSupervisor();
