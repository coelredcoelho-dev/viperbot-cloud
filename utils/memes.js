const { spawnSync } = require('child_process');
const axios = require('axios');

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function bufferParaDataUri(buf) {
  if (!buf || !Buffer.isBuffer(buf)) return null;
  const isPng = buf[0] === 0x89 && buf[1] === 0x50;
  return `data:${isPng ? 'image/png' : 'image/jpeg'};base64,${buf.toString('base64')}`;
}

async function urlParaBuffer(url) {
  if (!url) return null;
  try {
    const res = await axios.get(url, { responseType: 'arraybuffer', timeout: 8000 });
    return Buffer.from(res.data);
  } catch {
    return null;
  }
}

function svgParaPng(svg) {
  const res = spawnSync('rsvg-convert', ['-f', 'png'], {
    input: Buffer.from(svg, 'utf8'),
    maxBuffer: 20 * 1024 * 1024
  });
  if (res.status === 0 && res.stdout?.length) return res.stdout;
  throw new Error('rsvg-convert não encontrado. Rode: pkg install -y librsvg');
}

async function gerarMemeImagem(tipo, imgBuf, { nome = 'Alguém', textoCima = '', textoBaixo = '' } = {}) {
  const uri = bufferParaDataUri(imgBuf);
  if (!uri) throw new Error('Envie/responda uma foto ou marque alguém que tenha foto de perfil visível!');

  const nomeSeguro = esc(String(nome).slice(0, 22).toUpperCase());

  if (tipo === 'procurado' || tipo === 'wanted') {
    const recompensa = (Math.floor(Math.random() * 900) + 100) + '.000 GOLDS';
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="700" height="900" viewBox="0 0 700 900">
  <rect width="700" height="900" fill="#d9b98b" />
  <rect x="24" y="24" width="652" height="852" fill="none" stroke="#4a2c11" stroke-width="10" />
  <rect x="38" y="38" width="624" height="824" fill="none" stroke="#4a2c11" stroke-width="3" />
  <text x="350" y="135" text-anchor="middle" fill="#3a1e08" font-family="DejaVu Serif, Georgia, serif" font-size="82" font-weight="bold">PROCURADO</text>
  <text x="350" y="182" text-anchor="middle" fill="#5c3312" font-family="DejaVu Sans, sans-serif" font-size="28" font-weight="bold">VIVO OU COM MUITO CAFÉ</text>
  <rect x="95" y="210" width="510" height="450" fill="#3a1e08" />
  <image href="${uri}" x="105" y="220" width="490" height="430" preserveAspectRatio="xMidYMid slice" />
  <rect x="105" y="220" width="490" height="430" fill="#704214" fill-opacity="0.18" />
  <text x="350" y="730" text-anchor="middle" fill="#3a1e08" font-family="DejaVu Serif, serif" font-size="42" font-weight="bold">${nomeSeguro}</text>
  <text x="350" y="790" text-anchor="middle" fill="#7a1218" font-family="DejaVu Sans, sans-serif" font-size="36" font-weight="bold">RECOMPENSA: ${recompensa}</text>
  <text x="350" y="838" text-anchor="middle" fill="#4a2c11" font-family="DejaVu Sans, sans-serif" font-size="20">VIPERBOT · DEPARTAMENTO DE CAOS DO GRUPO</text>
</svg>`;
    return svgParaPng(svg);
  }

  if (tipo === 'wasted') {
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="720" height="720" viewBox="0 0 720 720">
  <defs>
    <filter id="gray"><feColorMatrix type="saturate" values="0.12" /></filter>
  </defs>
  <image href="${uri}" x="0" y="0" width="720" height="720" preserveAspectRatio="xMidYMid slice" filter="url(#gray)" />
  <rect x="0" y="0" width="720" height="720" fill="#000000" fill-opacity="0.25" />
  <rect x="0" y="265" width="720" height="190" fill="#000000" fill-opacity="0.72" />
  <text x="360" y="388" text-anchor="middle" fill="#d62828" stroke="#000000" stroke-width="5" font-family="DejaVu Sans, Impact, sans-serif" font-size="112" font-weight="bold" letter-spacing="8">WASTED</text>
  <text x="360" y="432" text-anchor="middle" fill="#e5e5e5" font-family="DejaVu Sans, sans-serif" font-size="24">${nomeSeguro} FOI DE ARRASTA</text>
</svg>`;
    return svgParaPng(svg);
  }

  if (tipo === 'preso' || tipo === 'jail') {
    let grades = '';
    for (let x = 70; x < 720; x += 95) {
      grades += `<rect x="${x}" y="0" width="22" height="720" fill="#2b2d42" stroke="#8d99ae" stroke-width="3" />`;
    }
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="720" height="720" viewBox="0 0 720 720">
  <image href="${uri}" x="0" y="0" width="720" height="720" preserveAspectRatio="xMidYMid slice" />
  <rect x="0" y="0" width="720" height="720" fill="#0d1b2a" fill-opacity="0.28" />
  ${grades}
  <rect x="0" y="540" width="720" height="180" fill="#111111" fill-opacity="0.82" />
  <text x="360" y="618" text-anchor="middle" fill="#ffd166" font-family="DejaVu Sans, sans-serif" font-size="54" font-weight="bold">PRESO EM FLAGRANTE</text>
  <text x="360" y="670" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="26">DETENTO: ${nomeSeguro}  •  CELA #${Math.floor(Math.random()*900)+100}</text>
</svg>`;
    return svgParaPng(svg);
  }

  if (tipo === 'triggered') {
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="720" height="720" viewBox="0 0 720 720">
  <image href="${uri}" x="-20" y="-20" width="760" height="760" preserveAspectRatio="xMidYMid slice" />
  <rect x="0" y="0" width="720" height="720" fill="#ff0000" fill-opacity="0.32" />
  <rect x="0" y="565" width="720" height="155" fill="#d90429" />
  <text x="360" y="668" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, Impact, sans-serif" font-size="88" font-weight="bold" letter-spacing="6">TRIGGERED</text>
</svg>`;
    return svgParaPng(svg);
  }

  if (tipo === 'lenda' || tipo === 'mito') {
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="720" height="720" viewBox="0 0 720 720">
  <rect width="720" height="720" fill="#121212" />
  <image href="${uri}" x="45" y="45" width="630" height="530" preserveAspectRatio="xMidYMid slice" />
  <rect x="20" y="20" width="680" height="680" fill="none" stroke="#ffd700" stroke-width="12" />
  <rect x="45" y="575" width="630" height="105" fill="#1b1b1b" />
  <text x="360" y="628" text-anchor="middle" fill="#ffd700" font-family="DejaVu Sans, sans-serif" font-size="44" font-weight="bold">★ LENDA VERIFICADA ★</text>
  <text x="360" y="665" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="24">${nomeSeguro} · RESPEITO MÁXIMO</text>
</svg>`;
    return svgParaPng(svg);
  }

  if (tipo === 'gadofoto') {
    const pct = Math.floor(Math.random() * 31) + 70;
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="720" height="720" viewBox="0 0 720 720">
  <image href="${uri}" x="0" y="0" width="720" height="720" preserveAspectRatio="xMidYMid slice" />
  <rect x="0" y="0" width="720" height="125" fill="#000000" fill-opacity="0.72" />
  <text x="360" y="78" text-anchor="middle" fill="#ffd166" font-family="DejaVu Sans, sans-serif" font-size="50" font-weight="bold">GADO CERTIFICADO</text>
  <rect x="0" y="585" width="720" height="135" fill="#7a1218" fill-opacity="0.88" />
  <text x="360" y="650" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="42" font-weight="bold">${nomeSeguro}: ${pct}%</text>
  <text x="360" y="694" text-anchor="middle" fill="#ffd166" font-family="DejaVu Sans, sans-serif" font-size="22">JÁ PODE ABRIR UM PASTO VIP</text>
</svg>`;
    return svgParaPng(svg);
  }

  if (tipo === 'lixo') {
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="720" height="720" viewBox="0 0 720 720">
  <rect width="720" height="720" fill="#1b4332" />
  <image href="${uri}" x="90" y="130" width="540" height="440" preserveAspectRatio="xMidYMid slice" />
  <rect x="90" y="130" width="540" height="440" fill="none" stroke="#95d5b2" stroke-width="8" />
  <text x="360" y="88" text-anchor="middle" fill="#d8f3dc" font-family="DejaVu Sans, sans-serif" font-size="52" font-weight="bold">♻ RECICLÁVEL ♻</text>
  <text x="360" y="645" text-anchor="middle" fill="#ffffff" font-family="DejaVu Sans, sans-serif" font-size="34" font-weight="bold">${nomeSeguro} (ZOEIRA DO CHAT)</text>
</svg>`;
    return svgParaPng(svg);
  }

  // MEME CLÁSSICO COM TEXTO EM CIMA E EMBAIXO
  const top = esc((textoCima || 'QUANDO O GRUPO').toUpperCase().slice(0, 32));
  const bot = esc((textoBaixo || 'FICA EM SILÊNCIO').toUpperCase().slice(0, 32));
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="720" height="720" viewBox="0 0 720 720">
  <image href="${uri}" x="0" y="0" width="720" height="720" preserveAspectRatio="xMidYMid slice" />
  <text x="360" y="88" text-anchor="middle" fill="#ffffff" stroke="#000000" stroke-width="6" paint-order="stroke" font-family="DejaVu Sans, Impact, sans-serif" font-size="48" font-weight="bold">${top}</text>
  <text x="360" y="670" text-anchor="middle" fill="#ffffff" stroke="#000000" stroke-width="6" paint-order="stroke" font-family="DejaVu Sans, Impact, sans-serif" font-size="48" font-weight="bold">${bot}</text>
</svg>`;
  return svgParaPng(svg);
}

module.exports = { gerarMemeImagem, urlParaBuffer };
