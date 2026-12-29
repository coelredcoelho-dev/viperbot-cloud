const fs = require('fs');
const path = require('path');
const { loadDB, saveDB } = require('./db');
const { getGroupSettings } = require('./groupConfig');
const { comandoExiste, rodarBinarioSeguro, buscarYouTubeRapido, baixarMidiaRapido } = require('./mediaEngine');

const AUDIOS_DIR = path.join(__dirname, '..', 'assets', 'audios_menu');
const AUDIO_PABLO_PADRAO = path.join(AUDIOS_DIR, 'pablo_menu.mp3');
const AUDIO_VIPERION_PADRAO = path.join(AUDIOS_DIR, 'viperion_transformacao.mp3');
const AUDIO_HOUSEWIFE = path.join(AUDIOS_DIR, 'tate_mcrae_housewife_oficial_v2.mp3');
const AUDIO_MIDNIGHT_SUN = path.join(AUDIOS_DIR, 'zara_larsson_midnight_sun_oficial_v2.mp3');

if (!fs.existsSync(AUDIOS_DIR)) fs.mkdirSync(AUDIOS_DIR, { recursive: true });

// Remove caches antigos que podem ter puxado remix/edit na v60.0
for (const legado of [
  'tate_mcrae_housewife.mp3',
  'tate_mcrae_housewife.mp3.norm.mp3',
  'zara_larsson_midnight_sun.mp3',
  'zara_larsson_midnight_sun.mp3.norm.mp3'
]) {
  const lp = path.join(AUDIOS_DIR, legado);
  if (fs.existsSync(lp)) {
    try { fs.unlinkSync(lp); } catch {}
  }
}

const FAIXAS_VIPERSUN = [
  {
    id: 'housewife',
    path: AUDIO_HOUSEWIFE,
    artista: 'tate mcrae',
    faixa: 'housewife',
    canaisOficiais: ['tate mcrae', 'tate mcrae - topic', 'tatemcraevevo'],
    queries: [
      'Tate McRae Housewife official audio',
      'Tate McRae - Housewife',
      'Tate McRae Housewife Topic'
    ],
    titulo: 'Housewife — Tate McRae'
  },
  {
    id: 'midnightsun',
    path: AUDIO_MIDNIGHT_SUN,
    artista: 'zara larsson',
    faixa: 'midnight sun',
    canaisOficiais: ['zara larsson', 'zara larsson - topic', 'zaralarssonmusicvevo'],
    queries: [
      'Zara Larsson Midnight Sun official audio',
      'Zara Larsson - Midnight Sun',
      'Zara Larsson Midnight Sun Topic'
    ],
    titulo: 'Midnight Sun — Zara Larsson'
  }
];

const TERMOS_PROIBIDOS_REMIX = [
  'remix', 'slowed', 'reverb', 'sped up', 'speed up', 'nightcore', '8d',
  'tiktok', 'edit audio', 'audio edit', ' edit', '(edit', '[edit',
  'mashup', 'cover', 'karaoke', 'instrumental', 'bass boost', 'loop',
  '1 hour', '10 hour', 'chipmunk', 'phonk', 'hardstyle', 'jersey',
  'funk', 'reggaeton', 'live ', ' live', 'concert', 'reaction', 'shorts',
  'ai cover', 'acoustic', 'piano', 'pitched', 'bootleg', 'club mix',
  'dj ', ' slowed', 'reverb)', 'ultra slowed', 'super slowed', 'daycore',
  'muffled', 'extended mix', 'megamix', 'acapella', 'a capella', 'clean edit'
];

const downloadsEmCurso = new Map();

function parseDuracaoSegundos(durStr) {
  const s = String(durStr || '').trim();
  const partes = s.split(':').map(n => parseInt(n, 10));
  if (partes.some(isNaN)) return 0;
  if (partes.length === 2) return partes[0] * 60 + partes[1];
  if (partes.length === 3) return partes[0] * 3600 + partes[1] * 60 + partes[2];
  return 0;
}

function pontuarCandidatoOficial(item, faixaObj) {
  const tit = String(item?.titulo || '').toLowerCase();
  const canal = String(item?.canal || '').toLowerCase();
  const combinado = `${tit} ${canal}`;
  let score = 0;

  // Bloqueio rígido contra remixes, edits, slowed, sped up, TikTok etc.
  for (const ruim of TERMOS_PROIBIDOS_REMIX) {
    if (combinado.includes(ruim)) score -= 260;
  }

  // Tem que conter o nome da música
  if (tit.includes(faixaObj.faixa)) score += 90;
  else score -= 180;

  // Presença do artista no título ou canal
  if (tit.includes(faixaObj.artista) || canal.includes(faixaObj.artista)) score += 75;
  else score -= 90;

  // Canais oficiais e YouTube "- Topic" (áudio oficial de estúdio sem edição!)
  if (canal.endsWith('- topic') && canal.includes(faixaObj.artista)) score += 160;
  if (faixaObj.canaisOficiais.some(c => canal === c || canal.includes(c))) score += 120;

  // Selos oficiais
  if (tit.includes('official audio')) score += 110;
  else if (tit.includes('official lyric')) score += 85;
  else if (tit.includes('official music video') || tit.includes('official video')) score += 70;
  else if (tit.includes('original') || tit.includes('full song')) score += 45;

  // Duração realista de música completa (entre 1m40s e 5m30s)
  const segs = parseDuracaoSegundos(item?.duracao);
  if (segs > 0) {
    if (segs >= 100 && segs <= 330) score += 60;
    else if (segs < 75) score -= 200; // corte curto / edit de TikTok
    else if (segs > 420) score -= 160; // compilação / loop
  }

  return score;
}

async function escolherMelhorVideoOficial(faixaObj) {
  const vistos = new Map();
  for (const q of faixaObj.queries) {
    try {
      const res = await buscarYouTubeRapido(q, 10);
      for (const it of (res || [])) {
        if (!it?.url || !it?.id) continue;
        if (!vistos.has(it.id)) vistos.set(it.id, it);
      }
    } catch {}
    if (vistos.size >= 12) break;
  }

  const candidatos = [...vistos.values()].map(it => ({
    ...it,
    _score: pontuarCandidatoOficial(it, faixaObj)
  })).sort((a, b) => b._score - a._score);

  // Só aceita candidatos que não tenham sido penalizados como remix/edit
  const limpos = candidatos.filter(c => c._score > 0);
  return limpos[0] || candidatos[0] || null;
}

function listarAudiosMenu() {
  if (!fs.existsSync(AUDIOS_DIR)) return [];
  return fs.readdirSync(AUDIOS_DIR).filter(f => /\.(mp3|ogg|opus|m4a)$/i.test(f) && !f.includes('.norm.'));
}

function audioMenuEstaAtivo() {
  const cfg = loadDB('audio_menu_cfg', { ativo: true });
  return cfg.ativo !== false;
}

function definirAudioMenuAtivo(ativo) {
  const cfg = loadDB('audio_menu_cfg', { ativo: true });
  cfg.ativo = Boolean(ativo);
  saveDB('audio_menu_cfg', cfg);
}

function limparCacheFaixasViperSun() {
  for (const fx of FAIXAS_VIPERSUN) {
    for (const p of [fx.path, fx.path + '.norm.mp3']) {
      if (fs.existsSync(p)) {
        try { fs.unlinkSync(p); } catch {}
      }
    }
  }
}

async function salvarAudioViperSunManual(idFaixa, bufferAudio, ext = 'ogg') {
  const fx = FAIXAS_VIPERSUN.find(x => x.id === idFaixa);
  if (!fx || !bufferAudio || bufferAudio.length < 2000) return { ok: false, erro: 'Áudio inválido.' };
  const tmpIn = path.join(AUDIOS_DIR, `tmp_manual_${fx.id}_${Date.now()}.${ext}`);
  fs.writeFileSync(tmpIn, bufferAudio);
  try {
    if (fs.existsSync(fx.path + '.norm.mp3')) { try { fs.unlinkSync(fx.path + '.norm.mp3'); } catch {} }
    if (comandoExiste('ffmpeg')) {
      await rodarBinarioSeguro('ffmpeg', [
        '-nostdin', '-y', '-i', tmpIn,
        '-vn', '-map_metadata', '-1',
        '-ar', '44100', '-ac', '2', '-b:a', '128k',
        '-c:a', 'libmp3lame',
        fx.path
      ], 35000);
    } else {
      fs.copyFileSync(tmpIn, fx.path);
    }
    try { fs.unlinkSync(tmpIn); } catch {}
    if (fs.existsSync(fx.path) && fs.statSync(fx.path).size > 4000) {
      return { ok: true, titulo: fx.titulo, path: fx.path };
    }
  } catch (e) {
    try { fs.unlinkSync(tmpIn); } catch {}
    return { ok: false, erro: e.message };
  }
  return { ok: false, erro: 'Falha ao salvar áudio.' };
}

async function garantirFaixaViperSunBaixada(faixaObj, forcarRedownload = false) {
  if (!faixaObj) return null;
  if (!forcarRedownload && fs.existsSync(faixaObj.path) && fs.statSync(faixaObj.path).size > 8000) {
    return faixaObj.path;
  }
  if (downloadsEmCurso.has(faixaObj.id)) {
    return downloadsEmCurso.get(faixaObj.id);
  }
  const prom = (async () => {
    try {
      console.log(`🎵 [AUDIO MENU VIPERSUN] Procurando versão oficial (sem remix): ${faixaObj.titulo}...`);
      const melhor = await escolherMelhorVideoOficial(faixaObj);
      const alvo = melhor?.url || faixaObj.queries[0];
      if (melhor) {
        console.log(`✦ [AUDIO MENU VIPERSUN] Escolhido: "${melhor.titulo}" (${melhor.canal} · ${melhor.duracao} · score ${melhor._score})`);
      }
      const dl = await baixarMidiaRapido(alvo, 'mp3');
      if (dl?.buffer && dl.buffer.length > 8000) {
        if (fs.existsSync(faixaObj.path + '.norm.mp3')) {
          try { fs.unlinkSync(faixaObj.path + '.norm.mp3'); } catch {}
        }
        fs.writeFileSync(faixaObj.path, dl.buffer);
        const meta = loadDB('audio_menu_meta_v602', {});
        meta[faixaObj.id] = {
          tituloYoutube: melhor?.titulo || dl.titulo || faixaObj.titulo,
          canal: melhor?.canal || dl.autor || 'YouTube',
          duracao: melhor?.duracao || '?',
          atualizadoEm: Date.now()
        };
        saveDB('audio_menu_meta_v602', meta);
        console.log(`✦ [AUDIO MENU VIPERSUN] ${faixaObj.titulo} salvo (${Math.round(dl.buffer.length / 1024)} KB)!`);
        return faixaObj.path;
      }
    } catch (e) {
      console.log(`⚠️ [AUDIO MENU VIPERSUN] Aviso ao baixar ${faixaObj.titulo}:`, e?.message || e);
    } finally {
      downloadsEmCurso.delete(faixaObj.id);
    }
    return null;
  })();
  downloadsEmCurso.set(faixaObj.id, prom);
  return prom;
}

async function preBaixarFaixasViperSun(forcarRedownload = false) {
  if (forcarRedownload) limparCacheFaixasViperSun();
  const res = [];
  const metaAntes = loadDB('audio_menu_meta_v602', {});
  for (const fx of FAIXAS_VIPERSUN) {
    const p = await garantirFaixaViperSunBaixada(fx, forcarRedownload);
    const meta = loadDB('audio_menu_meta_v602', metaAntes)[fx.id] || {};
    res.push({
      id: fx.id,
      titulo: fx.titulo,
      ok: Boolean(p),
      tituloYoutube: meta.tituloYoutube || fx.titulo,
      canal: meta.canal || 'Oficial'
    });
  }
  return res;
}

async function normalizarAudioParaWhatsApp(fullPath) {
  if (!fullPath || !fs.existsSync(fullPath)) return null;
  const normMp3 = fullPath + '.norm.mp3';
  if (fs.existsSync(normMp3) && fs.statSync(normMp3).size > 2000) {
    return { path: normMp3, mimetype: 'audio/mpeg', ptt: false };
  }
  if (comandoExiste('ffmpeg')) {
    try {
      await rodarBinarioSeguro('ffmpeg', [
        '-nostdin', '-y', '-i', fullPath,
        '-vn', '-map_metadata', '-1',
        '-ar', '44100', '-ac', '2', '-b:a', '128k',
        '-c:a', 'libmp3lame',
        normMp3
      ], 35000);
      if (fs.existsSync(normMp3) && fs.statSync(normMp3).size > 2000) {
        return { path: normMp3, mimetype: 'audio/mpeg', ptt: false };
      }
    } catch (e) {
      console.log('[AUDIO NORM AVISO]', e.message);
    }
  }
  const ext = path.extname(fullPath).toLowerCase();
  return {
    path: fullPath,
    mimetype: ext === '.ogg' || ext === '.opus' ? 'audio/ogg; codecs=opus' : (ext === '.m4a' ? 'audio/mp4' : 'audio/mpeg'),
    ptt: false
  };
}

async function enviarAudioArquivoSeguro(sock, from, msg, fullPath) {
  if (!fullPath || !fs.existsSync(fullPath)) return false;
  const pronto = await normalizarAudioParaWhatsApp(fullPath);
  if (!pronto || !fs.existsSync(pronto.path)) return false;
  const buf = fs.readFileSync(pronto.path);
  await sock.sendMessage(from, {
    audio: buf,
    mimetype: pronto.mimetype,
    ptt: false
  }, { quoted: msg });
  return true;
}

async function enviarAudioAleatorioMenu(sock, from, msg) {
  if (!audioMenuEstaAtivo()) return false;

  const pers = getGroupSettings(from).pers;
  if (pers.audioMenuPath && fs.existsSync(pers.audioMenuPath)) {
    try {
      return await enviarAudioArquivoSeguro(sock, from, msg, pers.audioMenuPath);
    } catch {}
  }

  const preset = String(pers.audioPreset || (pers.temaPrincipal === 'vipersun' ? 'vipersun' : 'pablo')).toLowerCase();

  if (preset === 'vipersun' || preset === 'housewife' || preset === 'midnightsun') {
    // No modo vipersun: ~70% Housewife (Tate McRae) principal e ~30% Midnight Sun (Zara Larsson) às vezes!
    const escolha = preset === 'housewife'
      ? FAIXAS_VIPERSUN[0]
      : preset === 'midnightsun'
        ? FAIXAS_VIPERSUN[1]
        : (Math.random() < 0.70 ? FAIXAS_VIPERSUN[0] : FAIXAS_VIPERSUN[1]);

    const outra = FAIXAS_VIPERSUN.find(x => x.id !== escolha.id);
    const pEsc = await garantirFaixaViperSunBaixada(escolha);
    if (pEsc) {
      if (outra && !fs.existsSync(outra.path)) garantirFaixaViperSunBaixada(outra).catch(() => {});
      try { return await enviarAudioArquivoSeguro(sock, from, msg, pEsc); } catch {}
    }
    if (outra) {
      const pOut = await garantirFaixaViperSunBaixada(outra);
      if (pOut) {
        try { return await enviarAudioArquivoSeguro(sock, from, msg, pOut); } catch {}
      }
    }
  }

  if (preset === 'viperion' && fs.existsSync(AUDIO_VIPERION_PADRAO)) {
    try { return await enviarAudioArquivoSeguro(sock, from, msg, AUDIO_VIPERION_PADRAO); } catch {}
  }
  if (fs.existsSync(AUDIO_PABLO_PADRAO)) {
    try { return await enviarAudioArquivoSeguro(sock, from, msg, AUDIO_PABLO_PADRAO); } catch {}
  }
  if (fs.existsSync(AUDIO_VIPERION_PADRAO)) {
    try { return await enviarAudioArquivoSeguro(sock, from, msg, AUDIO_VIPERION_PADRAO); } catch {}
  }

  const lista = listarAudiosMenu();
  if (!lista.length) return false;
  return await enviarAudioArquivoSeguro(sock, from, msg, path.join(AUDIOS_DIR, lista[0]));
}

module.exports = {
  AUDIOS_DIR,
  AUDIO_PABLO_PADRAO,
  AUDIO_VIPERION_PADRAO,
  AUDIO_HOUSEWIFE,
  AUDIO_MIDNIGHT_SUN,
  FAIXAS_VIPERSUN,
  listarAudiosMenu,
  audioMenuEstaAtivo,
  definirAudioMenuAtivo,
  limparCacheFaixasViperSun,
  salvarAudioViperSunManual,
  escolherMelhorVideoOficial,
  pontuarCandidatoOficial,
  garantirFaixaViperSunBaixada,
  preBaixarFaixasViperSun,
  enviarAudioArquivoSeguro,
  enviarAudioAleatorioMenu,
  normalizarAudioParaWhatsApp
};
