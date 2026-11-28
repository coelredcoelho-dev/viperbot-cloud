const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const pastas = [
  path.join(__dirname, '..', 'assets'),
  path.join(__dirname, '..', 'assets', 'gifs'),
  path.join(__dirname, '..', 'assets', 'imagens'),
  path.join(__dirname, '..', 'assets', 'kwamis'),
  path.join(__dirname, '..', 'assets', 'transformacoes')
];

console.log('✦ Conversor Automático de GIF → MP4 (WhatsApp Animado) ✦');
for (const pasta of pastas) {
  if (!fs.existsSync(pasta)) continue;
  for (const arq of fs.readdirSync(pasta)) {
    if (!arq.toLowerCase().endsWith('.gif')) continue;
    const origem = path.join(pasta, arq);
    const destino = origem.replace(/\.gif$/i, '.mp4');
    try {
      execSync(`ffmpeg -nostdin -y -i "${origem}" -movflags faststart -pix_fmt yuv420p -vf "scale=trunc(iw/2)*2:trunc(ih/2)*2" "${destino}"`, { stdio: 'ignore' });
      console.log(`✓ Convertido: ${arq} → ${path.basename(destino)}`);
    } catch {
      console.log(`✕ Não foi possível converter ${arq}. Instale ffmpeg (pkg install ffmpeg).`);
    }
  }
}
