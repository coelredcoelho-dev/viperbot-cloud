const fs = require('fs');
const path = require('path');
const os = require('os');
const axios = require('axios');
const { loadDB, saveDB } = require('./db');
const { chamarLLMReal } = require('./kwamiAI');
const { comandoExiste, rodarBinarioSeguro } = require('./mediaEngine');

const TEMP_VOZ = path.join(os.tmpdir(), 'viper_v38_voz');
if (!fs.existsSync(TEMP_VOZ)) fs.mkdirSync(TEMP_VOZ, { recursive: true });

// Perfis vocais de 32+ personagens em DUBLAGEM BRASILEIRA (Edge Neural PT-BR + modelagem acústica FFmpeg!)
const PERFIS_VOZ_BR = {
  luka: {
    nome: 'Luka Couffaine (Dublagem BR)',
    voice: 'pt-BR-AntonioNeural',
    rate: '-4%',
    pitch: '-2Hz',
    af: 'equalizer=f=220:width_type=o:width=1.4:g=2.5,equalizer=f=3200:width_type=o:width=1.2:g=1.5,acompressor=threshold=-16dB:ratio=2.5',
    cor: '#48f5c7',
    estilo: 'Voz jovem masculina calma, suave e melódica (Luka / Viperion)'
  },
  viperion: { alias: 'luka' },
  marinette: {
    nome: 'Marinette / Ladybug (Dublagem BR)',
    voice: 'pt-BR-ThalitaNeural',
    rate: '+6%',
    pitch: '+6Hz',
    af: 'equalizer=f=2800:width_type=o:width=1.3:g=2',
    cor: '#f43f5e',
    estilo: 'Jovem feminina expressiva e animada'
  },
  ladybug: { alias: 'marinette' },
  adrien: {
    nome: 'Adrien / Cat Noir (Dublagem BR)',
    voice: 'pt-BR-FabioNeural',
    rate: '+4%',
    pitch: '+3Hz',
    af: 'equalizer=f=2400:width_type=o:width=1.2:g=2',
    cor: '#22c55e',
    estilo: 'Jovem masculino charmoso e brincalhão'
  },
  catnoir: { alias: 'adrien' },
  tikki: {
    nome: 'Tikki (Dublagem BR)',
    voice: 'pt-BR-LeticiaNeural',
    rate: '+10%',
    pitch: '+28Hz',
    af: 'asetrate=44100*1.12,aresample=44100,atempo=0.90',
    cor: '#fb7185',
    estilo: 'Voz agudinha, doce e carinhosa de Kwami'
  },
  plagg: {
    nome: 'Plagg (Dublagem BR)',
    voice: 'pt-BR-JulioNeural',
    rate: '+8%',
    pitch: '+12Hz',
    af: 'asetrate=44100*1.08,aresample=44100,atempo=0.93,equalizer=f=1200:width_type=o:width=1.5:g=3',
    cor: '#4ade80',
    estilo: 'Voz travessa, sarcástica e malandra de Kwami'
  },
  sass: {
    nome: 'Sass (Dublagem BR)',
    voice: 'pt-BR-DonatoNeural',
    rate: '-8%',
    pitch: '-4Hz',
    af: 'aecho=0.8:0.85:28:0.16,equalizer=f=300:width_type=o:width=1.4:g=2',
    cor: '#2dd4bf',
    estilo: 'Voz serena, sábia e sibilante'
  },
  nooroo: {
    nome: 'Nooroo (Dublagem BR)',
    voice: 'pt-BR-LeticiaNeural',
    rate: '-6%',
    pitch: '+18Hz',
    af: 'asetrate=44100*1.09,aresample=44100,atempo=0.92',
    cor: '#c084fc',
    estilo: 'Voz suave, tímida e sensível'
  },
  duusu: {
    nome: 'Duusu (Dublagem BR)',
    voice: 'pt-BR-GiovannaNeural',
    rate: '+14%',
    pitch: '+22Hz',
    af: 'asetrate=44100*1.10,aresample=44100,atempo=0.94',
    cor: '#38bdf8',
    estilo: 'Voz dramática, teatral e super animada'
  },
  peppa: {
    nome: 'Peppa Pig (Dublagem BR)',
    voice: 'pt-BR-LeticiaNeural',
    rate: '+8%',
    pitch: '+34Hz',
    af: 'asetrate=44100*1.18,aresample=44100,atempo=0.88,equalizer=f=3000:width_type=o:width=1.2:g=3',
    cor: '#f472b6',
    estilo: 'Voz infantil fofa e bem agudinha (Peppa)'
  },
  peppapig: { alias: 'peppa' },
  bobesponja: {
    nome: 'Bob Esponja (Dublagem BR)',
    voice: 'pt-BR-JulioNeural',
    rate: '+14%',
    pitch: '+26Hz',
    af: 'asetrate=44100*1.22,aresample=44100,atempo=0.86,equalizer=f=2200:width_type=o:width=1.3:g=4',
    cor: '#facc15',
    estilo: 'Voz super aguda, nasalada e hiper animada'
  },
  patrick: {
    nome: 'Patrick Estrela (Dublagem BR)',
    voice: 'pt-BR-HumbertoNeural',
    rate: '-12%',
    pitch: '-12Hz',
    af: 'asetrate=44100*0.88,aresample=44100,atempo=1.08,equalizer=f=180:width_type=o:width=1.4:g=4',
    cor: '#fb7185',
    estilo: 'Voz lenta, boba e bem grave'
  },
  goku: {
    nome: 'Goku (Dublagem BR)',
    voice: 'pt-BR-FabioNeural',
    rate: '+10%',
    pitch: '+10Hz',
    af: 'asetrate=44100*1.06,aresample=44100,atempo=0.97,acompressor=threshold=-14dB:ratio=3',
    cor: '#fb923c',
    estilo: 'Voz enérgica e animada de protagonista shonen'
  },
  vegeta: {
    nome: 'Vegeta (Dublagem BR)',
    voice: 'pt-BR-ValerioNeural',
    rate: '+6%',
    pitch: '-8Hz',
    af: 'equalizer=f=240:width_type=o:width=1.2:g=4,acompressor=threshold=-14dB:ratio=4',
    cor: '#3b82f6',
    estilo: 'Voz firme, intensa e orgulhosa'
  },
  naruto: {
    nome: 'Naruto Uzumaki (Dublagem BR)',
    voice: 'pt-BR-JulioNeural',
    rate: '+12%',
    pitch: '+16Hz',
    af: 'asetrate=44100*1.09,aresample=44100,atempo=0.95',
    cor: '#f97316',
    estilo: 'Voz jovem, agitada e determinada'
  },
  luffy: {
    nome: 'Luffy (Dublagem BR)',
    voice: 'pt-BR-JulioNeural',
    rate: '+14%',
    pitch: '+14Hz',
    af: 'asetrate=44100*1.08,aresample=44100,atempo=0.96',
    cor: '#ef4444',
    estilo: 'Voz aventureira e cheia de energia'
  },
  gojo: {
    nome: 'Satoru Gojo (Dublagem BR)',
    voice: 'pt-BR-AntonioNeural',
    rate: '+2%',
    pitch: '+0Hz',
    af: 'equalizer=f=200:width_type=o:width=1.4:g=3,equalizer=f=3500:width_type=o:width=1.2:g=2',
    cor: '#38bdf8',
    estilo: 'Voz confiante, debochada e relaxada'
  },
  sonic: {
    nome: 'Sonic (Dublagem BR)',
    voice: 'pt-BR-FabioNeural',
    rate: '+18%',
    pitch: '+12Hz',
    af: 'asetrate=44100*1.07,aresample=44100,atempo=1.02',
    cor: '#0ea5e9',
    estilo: 'Voz rápida, jovem e cheia de atitude'
  },
  shadow: {
    nome: 'Shadow (Dublagem BR)',
    voice: 'pt-BR-NicolauNeural',
    rate: '-6%',
    pitch: '-12Hz',
    af: 'equalizer=f=180:width_type=o:width=1.3:g=4',
    cor: '#ef4444',
    estilo: 'Voz sombria, séria e profunda'
  },
  homemaranha: {
    nome: 'Homem-Aranha (Dublagem BR)',
    voice: 'pt-BR-FabioNeural',
    rate: '+12%',
    pitch: '+8Hz',
    af: 'equalizer=f=2600:width_type=o:width=1.3:g=2',
    cor: '#ef4444',
    estilo: 'Voz jovem, acelerada e bem-humorada'
  },
  batman: {
    nome: 'Batman (Dublagem BR)',
    voice: 'pt-BR-HumbertoNeural',
    rate: '-12%',
    pitch: '-18Hz',
    af: 'asetrate=44100*0.86,aresample=44100,atempo=1.10,equalizer=f=140:width_type=o:width=1.4:g=6',
    cor: '#94a3b8',
    estilo: 'Voz extremamente grave, rouca e imponente'
  },
  darthvader: {
    nome: 'Darth Vader (Dublagem BR)',
    voice: 'pt-BR-HumbertoNeural',
    rate: '-16%',
    pitch: '-20Hz',
    af: 'asetrate=44100*0.82,aresample=44100,atempo=1.12,aecho=0.8:0.88:35:0.35,equalizer=f=120:width_type=o:width=1.5:g=6',
    cor: '#ef4444',
    estilo: 'Voz gravíssima com eco metálico de capacete'
  },
  coringa: {
    nome: 'Coringa (Dublagem BR)',
    voice: 'pt-BR-JulioNeural',
    rate: '+6%',
    pitch: '+14Hz',
    af: 'aecho=0.8:0.85:25:0.22,equalizer=f=1800:width_type=o:width=1.2:g=4',
    cor: '#a855f7',
    estilo: 'Voz teatral, aguda e caótica'
  },
  mickey: {
    nome: 'Mickey Mouse (Dublagem BR)',
    voice: 'pt-BR-JulioNeural',
    rate: '+10%',
    pitch: '+38Hz',
    af: 'asetrate=44100*1.28,aresample=44100,atempo=0.82',
    cor: '#ef4444',
    estilo: 'Falsete agudíssimo clássico do Mickey'
  },
  shrek: {
    nome: 'Shrek (Dublagem BR)',
    voice: 'pt-BR-HumbertoNeural',
    rate: '-8%',
    pitch: '-14Hz',
    af: 'asetrate=44100*0.87,aresample=44100,atempo=1.10,equalizer=f=160:width_type=o:width=1.4:g=5',
    cor: '#4ade80',
    estilo: 'Voz grave e robusta de ogro'
  },
  minion: {
    nome: 'Minion (Dublagem BR)',
    voice: 'pt-BR-LeticiaNeural',
    rate: '+22%',
    pitch: '+42Hz',
    af: 'asetrate=44100*1.36,aresample=44100,atempo=0.82',
    cor: '#facc15',
    estilo: 'Voz super fina e acelerada de Minion'
  },
  silviosantos: {
    nome: 'Apresentador Clássico BR',
    voice: 'pt-BR-ValerioNeural',
    rate: '+6%',
    pitch: '+6Hz',
    af: 'equalizer=f=1600:width_type=o:width=1.2:g=4,acompressor=threshold=-14dB:ratio=3',
    cor: '#facc15',
    estilo: 'Voz animada de palco de TV brasileira'
  },
  narrador: {
    nome: 'Narrador Épico (Dublagem BR)',
    voice: 'pt-BR-HumbertoNeural',
    rate: '-10%',
    pitch: '-10Hz',
    af: 'equalizer=f=150:width_type=o:width=1.4:g=5,aecho=0.8:0.85:40:0.2',
    cor: '#38bdf8',
    estilo: 'Voz grave de trailer de cinema'
  },
  robo: {
    nome: 'IA Robô Futurista (PT-BR)',
    voice: 'pt-BR-AntonioNeural',
    rate: '+0%',
    pitch: '-4Hz',
    af: 'afftfilt=real=\'hypot(re,im)*sin(0)\':imag=\'hypot(re,im)*cos(0)\',aecho=0.8:0.8:18:0.35',
    cor: '#22d3ee',
    estilo: 'Voz sintética futurista robótica'
  },
  animegirl: {
    nome: 'Garota de Anime (Dublagem BR)',
    voice: 'pt-BR-BrendaNeural',
    rate: '+10%',
    pitch: '+22Hz',
    af: 'asetrate=44100*1.12,aresample=44100,atempo=0.92',
    cor: '#f472b6',
    estilo: 'Voz doce e expressiva de anime dublado'
  },
  monica: {
    nome: 'Mônica (Dublagem BR)',
    voice: 'pt-BR-LeticiaNeural',
    rate: '+8%',
    pitch: '+20Hz',
    af: 'asetrate=44100*1.12,aresample=44100,atempo=0.92',
    cor: '#ef4444',
    estilo: 'Voz infantil forte e decidida'
  },
  cebolinha: {
    nome: 'Cebolinha (Dublagem BR)',
    voice: 'pt-BR-JulioNeural',
    rate: '+10%',
    pitch: '+24Hz',
    af: 'asetrate=44100*1.16,aresample=44100,atempo=0.90',
    cor: '#22c55e',
    estilo: 'Voz infantil sapeca (troca R por L automaticamente!)',
    transformarTexto: (t) => t.replace(/r(?=[aeiouáéíóúãõâêô])/gi, m => m === 'R' ? 'L' : 'l')
  }
};

function normVoz(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '').trim();
}

function getElevenLabsCfg() {
  const db = loadDB('elevenlabs_cfg_v38', { apiKey: '', voiceMap: {} });
  return {
    apiKey: process.env.ELEVENLABS_API_KEY || db.apiKey || '',
    voiceMap: db.voiceMap || {}
  };
}

function salvarElevenLabsKey(key) {
  const db = loadDB('elevenlabs_cfg_v38', { apiKey: '', voiceMap: {} });
  db.apiKey = String(key || '').trim();
  saveDB('elevenlabs_cfg_v38', db);
  return db;
}

/**
 * Resolve o perfil vocal ideal em DUBLAGEM BRASILEIRA para QUALQUER personagem (catálogo + IA dinâmica!)
 */
async function resolverPerfilPersonagemBR(personagemRaw) {
  const key = normVoz(personagemRaw);
  if (PERFIS_VOZ_BR[key]) {
    const p = PERFIS_VOZ_BR[key];
    return p.alias ? PERFIS_VOZ_BR[p.alias] : p;
  }
  // Busca parcial no catálogo
  for (const [k, v] of Object.entries(PERFIS_VOZ_BR)) {
    if (k.length >= 4 && (key.includes(k) || k.includes(key))) {
      return v.alias ? PERFIS_VOZ_BR[v.alias] : v;
    }
  }

  // Classificação automática por IA para QUALQUER personagem do mundo na dublagem brasileira!
  const nomeBonito = String(personagemRaw || 'Personagem').trim().slice(0, 32);
  let perfilIA = null;
  try {
    const sys =
      `Classifique a voz na DUBLAGEM BRASILEIRA do personagem "${nomeBonito}". ` +
      `Retorne APENAS JSON puro:\n` +
      `{"genero":"m ou f","idade":"crianca, jovem, adulto ou grave","ritmo":"lento, normal ou rapido","efeito":"nenhum, agudo, grave, eco ou robo"}`;
    const raw = await chamarLLMReal(sys, [], nomeBonito);
    if (raw) {
      const m = raw.match(/\{[\s\S]*\}/);
      if (m) perfilIA = JSON.parse(m[0]);
    }
  } catch {}

  const gen = perfilIA?.genero === 'f' ? 'f' : 'm';
  const idade = perfilIA?.idade || 'jovem';
  const ritmo = perfilIA?.ritmo || 'normal';
  const ef = perfilIA?.efeito || 'nenhum';

  let voice = 'pt-BR-AntonioNeural';
  let pitch = '+0Hz';
  let rate = ritmo === 'rapido' ? '+12%' : (ritmo === 'lento' ? '-10%' : '+2%');
  let af = '';

  if (gen === 'f') {
    voice = idade === 'crianca' ? 'pt-BR-LeticiaNeural' : (idade === 'jovem' ? 'pt-BR-ThalitaNeural' : 'pt-BR-FranciscaNeural');
    if (idade === 'crianca') { pitch = '+24Hz'; af = 'asetrate=44100*1.14,aresample=44100,atempo=0.90'; }
    else if (ef === 'agudo') { pitch = '+16Hz'; }
  } else {
    voice = idade === 'crianca' ? 'pt-BR-JulioNeural' : (idade === 'grave' ? 'pt-BR-HumbertoNeural' : (idade === 'adulto' ? 'pt-BR-ValerioNeural' : 'pt-BR-AntonioNeural'));
    if (idade === 'crianca') { pitch = '+22Hz'; af = 'asetrate=44100*1.14,aresample=44100,atempo=0.90'; }
    else if (idade === 'grave' || ef === 'grave') { pitch = '-14Hz'; af = 'asetrate=44100*0.88,aresample=44100,atempo=1.08,equalizer=f=160:width_type=o:width=1.4:g=4'; }
  }
  if (ef === 'eco') af = (af ? af + ',' : '') + 'aecho=0.8:0.85:35:0.25';
  if (ef === 'robo') af = 'aecho=0.8:0.8:18:0.35,equalizer=f=1400:width_type=o:width=1.2:g=5';

  return {
    nome: `${nomeBonito} (Dublagem BR · IA)`,
    voice, rate, pitch, af,
    cor: gen === 'f' ? '#f472b6' : '#38bdf8',
    estilo: `Perfil vocal brasileiro gerado por IA (${gen === 'f' ? 'Feminino' : 'Masculino'} · ${idade})`
  };
}

/**
 * Sintetiza fala em MP3/Ogg-Opus (ptt: true) usando:
 * 1) ElevenLabs Multilingual v2 (se chave configurada em ELEVENLABS_API_KEY / !setelevenlabs)
 * 2) Edge Neural TTS PT-BR (100% grátis, vozes neurais brasileiras reais!)
 * 3) Google Translate PT-BR TTS (fallback garantido)
 * + Modelagem acústica FFmpeg para entregar voz nítida em nota de voz do WhatsApp!
 */
async function sintetizarVozPersonagemBR(personagemRaw, textoRaw) {
  const perfil = await resolverPerfilPersonagemBR(personagemRaw);
  let frase = String(textoRaw || '').replace(/\s+/g, ' ').trim().slice(0, 320);
  if (!frase) throw new Error('Escreva a frase que o personagem deve falar!');
  if (typeof perfil.transformarTexto === 'function') frase = perfil.transformarTexto(frase);

  const stamp = `vz_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const rawMp3 = path.join(TEMP_VOZ, `${stamp}_raw.mp3`);
  const outOgg = path.join(TEMP_VOZ, `${stamp}_out.ogg`);
  let motorUsado = '';

  try {
    // 1. Tenta ElevenLabs Multilingual v2 se o dono configurou chave
    const elCfg = getElevenLabsCfg();
    if (elCfg.apiKey) {
      try {
        const keyP = normVoz(personagemRaw);
        const voiceId = elCfg.voiceMap[keyP] || process.env.ELEVENLABS_VOICE_ID || 'pNInz6obpgDQGcFmaJgB';
        const r = await axios.post(
          `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`,
          {
            text: frase,
            model_id: 'eleven_multilingual_v2',
            voice_settings: { stability: 0.45, similarity_boost: 0.8 }
          },
          {
            headers: { 'xi-api-key': elCfg.apiKey, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
            responseType: 'arraybuffer',
            timeout: 18000
          }
        );
        const b = Buffer.from(r.data);
        if (b.length > 2000) {
          fs.writeFileSync(rawMp3, b);
          motorUsado = 'ElevenLabs Multilingual v2 (PT-BR)';
        }
      } catch (e) {
        console.log('[ELEVENLABS AVISO]', e.message);
      }
    }

    // 2. Microsoft Edge Neural TTS PT-BR (100% Grátis — vozes neurais reais de altíssima qualidade!)
    if (!fs.existsSync(rawMp3) && comandoExiste('edge-tts')) {
      try {
        await rodarBinarioSeguro('edge-tts', [
          '--voice', perfil.voice || 'pt-BR-AntonioNeural',
          `--rate=${perfil.rate || '+0%'}`,
          `--pitch=${perfil.pitch || '+0Hz'}`,
          '--text', frase,
          '--write-media', rawMp3
        ], 18000);
        if (fs.existsSync(rawMp3) && fs.statSync(rawMp3).size > 1500) {
          motorUsado = `Neural BR (${perfil.voice})`;
        }
      } catch (e) {
        console.log('[EDGE-TTS AVISO]', e.message);
      }
    }

    // 3. Fallback garantido: Google TTS PT-BR (funciona em qualquer servidor mesmo sem edge-tts!)
    if (!fs.existsSync(rawMp3)) {
      const partes = [];
      let rest = frase;
      while (rest.length > 0) {
        partes.push(rest.slice(0, 180));
        rest = rest.slice(180);
      }
      const bufs = [];
      for (const pt of partes) {
        const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=pt-BR&client=tw-ob&q=${encodeURIComponent(pt)}`;
        const r = await axios.get(url, {
          responseType: 'arraybuffer',
          headers: { 'User-Agent': 'Mozilla/5.0' },
          timeout: 10000
        });
        bufs.push(Buffer.from(r.data));
      }
      const merged = Buffer.concat(bufs);
      if (merged.length < 500) throw new Error('Serviço de síntese de voz ocupado no momento.');
      fs.writeFileSync(rawMp3, merged);
      motorUsado = 'Dublagem BR + Modelagem Acústica';
    }

    // 4. Aplica modelagem acústica FFmpeg e converte para Ogg/Opus PTT cristalino do WhatsApp!
    if (comandoExiste('ffmpeg')) {
      const argsFF = ['-nostdin', '-y', '-i', rawMp3];
      if (perfil.af) argsFF.push('-af', perfil.af);
      argsFF.push('-c:a', 'libopus', '-ar', '48000', '-ac', '1', '-b:a', '64k', '-application', 'voip', outOgg);
      try {
        await rodarBinarioSeguro('ffmpeg', argsFF, 20000);
        if (fs.existsSync(outOgg) && fs.statSync(outOgg).size > 500) {
          return {
            buffer: fs.readFileSync(outOgg),
            mimetype: 'audio/ogg; codecs=opus',
            ptt: true,
            perfil,
            frase,
            motorUsado
          };
        }
      } catch (ffE) {
        // Retry sem filtro complexo se o filtro falhar
        try {
          await rodarBinarioSeguro('ffmpeg', ['-nostdin', '-y', '-i', rawMp3, '-c:a', 'libopus', '-ar', '48000', '-ac', '1', '-b:a', '64k', outOgg], 15000);
          if (fs.existsSync(outOgg) && fs.statSync(outOgg).size > 500) {
            return { buffer: fs.readFileSync(outOgg), mimetype: 'audio/ogg; codecs=opus', ptt: true, perfil, frase, motorUsado };
          }
        } catch {}
      }
    }

    return {
      buffer: fs.readFileSync(rawMp3),
      mimetype: 'audio/mpeg',
      ptt: false,
      perfil,
      frase,
      motorUsado
    };
  } finally {
    try { if (fs.existsSync(rawMp3)) fs.unlinkSync(rawMp3); } catch {}
    try { if (fs.existsSync(outOgg)) fs.unlinkSync(outOgg); } catch {}
  }
}

function listarPersonagensVoz() {
  return Object.entries(PERFIS_VOZ_BR)
    .filter(([, v]) => !v.alias)
    .map(([k, v]) => ({ id: k, nome: v.nome, estilo: v.estilo }));
}

module.exports = {
  sintetizarVozPersonagemBR,
  resolverPerfilPersonagemBR,
  listarPersonagensVoz,
  salvarElevenLabsKey
};
