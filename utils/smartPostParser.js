const { chamarLLMReal } = require('./kwamiAI');

/**
 * PARSER SUPER INTELIGENTE DE POSTS (Instagram, TikTok, Story & X)
 * Entende perfeitamente QUALQUER formato, inclusive:
 *   "@cerise.bianca | localização: Paris | Legenda: Estudando os roteiros!\nHashtags: #YangNet, #Paris, #livros"
 *   "Legenda: Dia lindo! Local: Rio de Janeiro @meuuser #sol #praia"
 *   "meuuser | Minha legenda incrível | Paris | 45,200"
 */
async function parseCamposPostInteligente(rede, textoRaw, defaults = {}) {
  const raw = String(textoRaw || '').trim();
  const out = {
    usuario: defaults.usuario || 'perfil.oficial',
    nome: defaults.nome || defaults.usuario || 'Usuário',
    local: defaults.local || '',
    legenda: '',
    hashtags: '',
    curtidas: defaults.curtidas || '',
    musica: defaults.musica || '',
    usouRotulos: false
  };

  if (!raw) return out;

  // 1. Divide em segmentos por `|` ou por quebras de linha `\n`
  const segmentos = raw
    .split(/\s*\|\s*|\r?\n+/)
    .map(s => s.trim())
    .filter(Boolean);

  // Regex de rótulos explícitos em português/inglês
  const RX_LABEL = /^(usu[aá]rio|user|conta|perfil|arroba|nome|localiza[cç][aã]o|local|lugar|cidade|legenda|descri[cç][aã]o|desc|texto|caption|hashtags?|tags?|curtidas?|likes?|m[uú]sica|som|audio|áudio)\s*[:=\-]\s*([\s\S]*)$/i;

  const sobras = [];
  let achouRotulo = false;

  for (const seg of segmentos) {
    const m = seg.match(RX_LABEL);
    if (m) {
      achouRotulo = true;
      const chave = m[1].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      const val = m[2].trim();
      if (!val) continue;

      if (/^(usuario|user|conta|perfil|arroba)$/.test(chave)) {
        out.usuario = val.replace(/^@/, '').trim();
      } else if (chave === 'nome') {
        out.nome = val;
      } else if (/^(localizacao|local|lugar|cidade)$/.test(chave)) {
        out.local = val;
      } else if (/^(legenda|descricao|desc|texto|caption)$/.test(chave)) {
        out.legenda = out.legenda ? `${out.legenda} ${val}` : val;
      } else if (/^(hashtags?|tags?)$/.test(chave)) {
        // Limpa vírgulas entre hashtags e garante # em cada tag
        const tags = val.split(/[\s,;]+/).map(t => t.trim()).filter(Boolean).map(t => t.startsWith('#') ? t : `#${t}`);
        out.hashtags = out.hashtags ? `${out.hashtags} ${tags.join(' ')}` : tags.join(' ');
      } else if (/^(curtidas?|likes?)$/.test(chave)) {
        out.curtidas = val;
      } else if (/^(musica|som|audio)$/.test(chave)) {
        out.musica = val;
      }
      continue;
    }

    // Segmento isolado que é APENAS um @arroba (ex: "@cerise.bianca")
    if (/^@[a-zA-Z0-9._À-ÿ-]{2,34}$/.test(seg) && !out._userSet) {
      out.usuario = seg.replace(/^@/, '');
      out._userSet = true;
      continue;
    }

    // Segmento isolado composto só de hashtags (ex: "#YangNet #Paris #livros")
    if (/^(?:#[a-zA-Z0-9À-ÿ_.-]+[\s,;]*)+$/.test(seg)) {
      const tags = seg.split(/[\s,;]+/).filter(Boolean).join(' ');
      out.hashtags = out.hashtags ? `${out.hashtags} ${tags}` : tags;
      continue;
    }

    // Segmento isolado de curtidas (ex: "130,210" ou "14.5K likes")
    if (/^\d[\d.,]*\s*[kKmMbB]?(?:\s*(?:likes?|curtidas?))?$/i.test(seg) && sobras.length >= 1) {
      out.curtidas = seg.replace(/\s*(likes?|curtidas?)/i, '').trim();
      continue;
    }

    sobras.push(seg);
  }

  out.usouRotulos = achouRotulo;

  if (achouRotulo) {
    // Se sobrou algum segmento sem rótulo: se ainda não tem legenda, vira legenda!
    if (sobras.length) {
      const sobraTxt = sobras.join(' ');
      if (!out.legenda) out.legenda = sobraTxt;
      else out.legenda = `${out.legenda} ${sobraTxt}`;
    }
  } else if (raw.includes('|')) {
    // Modo clássico com `|`: se já pegou @user separado, sobras[0] é legenda!
    if (out._userSet) {
      if (sobras[0]) out.legenda = sobras[0];
      if (sobras[1] && !out.local) out.local = sobras[1];
      if (sobras[2] && !out.curtidas) out.curtidas = sobras[2];
    } else if (sobras.length === 1) {
      out.legenda = sobras[0];
    } else {
      // Se sobras[0] parece um username (sem espaços ou curto sem pontuação), trata como usuário; senão é legenda!
      const p0 = sobras[0];
      if (!/\s/.test(p0) && p0.length <= 28 && !/[!?]/.test(p0)) {
        out.usuario = p0.replace(/^@/, '');
        out.legenda = sobras[1] || '';
        if (sobras[2] && !out.local) out.local = sobras[2];
        if (sobras[3] && !out.curtidas) out.curtidas = sobras[3];
      } else {
        out.legenda = sobras[0];
        if (sobras[1] && !out.local) out.local = sobras[1];
        if (sobras[2] && !out.curtidas) out.curtidas = sobras[2];
      }
    }
  } else {
    // Texto corrido livre sem `|` e sem rótulos!
    // Verifica se o texto tem dicas soltas tipo "local Paris", "em Paris", "com @user" — usa IA só se parecer misturado!
    const pareceMisturado = /\b(localiza[cç][aã]o|local|legenda|hashtags?|curtidas?|likes?|m[uú]sica)\b/i.test(raw);
    if (pareceMisturado) {
      try {
        const sys =
          `Extraia os campos para um post de ${rede} a partir do texto do usuário.\n` +
          `Retorne APENAS JSON puro válido:\n` +
          `{"usuario":"sem @ ou vazio","local":"cidade/lugar ou vazio","legenda":"texto principal limpo sem a palavra legenda","hashtags":"#tag1 #tag2 ou vazio","curtidas":"valor ou vazio","musica":"nome ou vazio"}`;
        const resp = await chamarLLMReal(sys, [], raw);
        const mJson = resp && resp.match(/\{[\s\S]*\}/);
        if (mJson) {
          const j = JSON.parse(mJson[0]);
          if (j.usuario) out.usuario = String(j.usuario).replace(/^@/, '').trim();
          if (j.local) out.local = String(j.local).trim();
          if (j.legenda) out.legenda = String(j.legenda).trim();
          if (j.hashtags) out.hashtags = String(j.hashtags).trim();
          if (j.curtidas) out.curtidas = String(j.curtidas).trim();
          if (j.musica) out.musica = String(j.musica).trim();
        }
      } catch {}
    }
    if (!out.legenda) {
      out.legenda = sobras.join(' ');
    }
  }

  // Junta hashtags limpas no final da legenda se houver!
  if (out.hashtags) {
    const tagsClean = out.hashtags.replace(/,\s*/g, ' ').replace(/\s+/g, ' ').trim();
    out.legenda = out.legenda ? `${out.legenda}\n${tagsClean}` : tagsClean;
  }

  // Limpeza final: garante que nunca fiquem palavras residuais tipo "localização:" dentro dos valores
  out.usuario = String(out.usuario || defaults.usuario || 'perfil.oficial').replace(/^@/, '').trim();
  out.local = String(out.local || '').replace(/^(localiza[cç][aã]o|local)\s*[:=\-]\s*/i, '').trim();
  out.legenda = String(out.legenda || '').replace(/^(legenda|descri[cç][aã]o)\s*[:=\-]\s*/i, '').trim();
  delete out._userSet;

  return out;
}

module.exports = { parseCamposPostInteligente };
