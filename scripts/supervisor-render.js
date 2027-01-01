const { spawn } = require('child_process');
const path = require('path');

const indexPath = path.join(__dirname, '..', 'index.js');
const ehRender = Boolean(process.env.RENDER);
const heapLimit = ehRender ? '320' : '2048';

let child = null;
let encerrando = false;
let quedasRecentes = [];

function iniciarFilho() {
  if (encerrando) return;
  const nodeArgs = ['--expose-gc', `--max-old-space-size=${heapLimit}`, indexPath];
  console.log(`\n🛡️ [SUPERVISOR RENDER v65.2] Iniciando ViperSun (heap=${heapLimit}MB, GC ativo)...`);

  child = spawn(process.execPath, nodeArgs, {
    stdio: 'inherit',
    env: process.env
  });

  child.on('exit', (code, signal) => {
    child = null;
    if (encerrando) {
      process.exit(0);
      return;
    }

    // Código 42 = reciclagem limpa preventiva de RAM -> religa quase instantaneamente!
    if (code === 42) {
      console.log('♻️ [SUPERVISOR v65.2] Reciclagem limpa de RAM concluída! Religando em 2s...');
      setTimeout(iniciarFilho, 2000);
      return;
    }

    const agora = Date.now();
    quedasRecentes.push(agora);
    quedasRecentes = quedasRecentes.filter(t => agora - t < 120000);
    const esperaMs = quedasRecentes.length >= 4 ? 12000 : 3000;
    console.log(`⚠️ [SUPERVISOR v65.2] Bot encerrado (code=${code}, signal=${signal || 'none'}). Reiniciando em ${Math.round(esperaMs / 1000)}s...`);
    setTimeout(iniciarFilho, esperaMs);
  });
}

function encaminharSinal(sig) {
  encerrando = true;
  console.log(`◈ [SUPERVISOR v65.2] Recebido ${sig} — encaminhando encerramento seguro ao bot...`);
  if (child) {
    try { child.kill(sig); } catch {}
    setTimeout(() => process.exit(0), 6000);
  } else {
    process.exit(0);
  }
}

process.on('SIGTERM', () => encaminharSinal('SIGTERM'));
process.on('SIGINT', () => encaminharSinal('SIGINT'));

iniciarFilho();
