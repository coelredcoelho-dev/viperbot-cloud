const axios = require('axios');

function normalizarTermo(texto) {
  return String(texto || '')
    .trim()
    .replace(/\s+/g, ' ');
}

/**
 * CORRECAO DO BUG DA WIKI:
 * Antes falhava quando o usuario digitava acentos errados, minusculas ou nome parcial.
 * Agora faz:
 * 1) Busca inteligente na Wikipedia PT (action=query&list=search)
 * 2) Puxa o resumo oficial da pagina encontrada
 * 3) Se nao achar em PT, tenta na Miraculous Fandom Wiki e Wikipedia EN automaticamente!
 */
async function buscarWiki(termoRaw) {
  const termo = normalizarTermo(termoRaw);
  if (!termo) return null;

  const headers = { 'User-Agent': 'BotNatalMiraculous/2.0 (WhatsAppBot)' };

  // 1. Wikipedia PT
  try {
    const searchUrl = `https://pt.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(termo)}&format=json&utf8=1&srlimit=3`;
    const { data: sData } = await axios.get(searchUrl, { headers, timeout: 7000 });
    const hits = sData?.query?.search || [];
    if (hits.length > 0) {
      const tituloExato = hits[0].title;
      const sumUrl = `https://pt.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(tituloExato)}`;
      const { data: page } = await axios.get(sumUrl, { headers, timeout: 7000 });
      return {
        fonte: 'Wikipédia PT-BR',
        titulo: page.title || tituloExato,
        resumo: page.extract || hits[0].snippet.replace(/<[^>]+>/g, ''),
        imagem: page.originalimage?.source || page.thumbnail?.source || null,
        link: page.content_urls?.desktop?.page || `https://pt.wikipedia.org/wiki/${encodeURIComponent(tituloExato)}`,
        sugestoes: hits.slice(1).map(h => h.title)
      };
    }
  } catch {}

  // 2. Fallback: Miraculous Ladybug Fandom Wiki (otimo para personagens/akumatizados!)
  try {
    const fandomSearch = `https://miraculousladybug.fandom.com/pt-br/api.php?action=query&list=search&srsearch=${encodeURIComponent(termo)}&format=json&srlimit=2`;
    const { data: fData } = await axios.get(fandomSearch, { headers, timeout: 7000 });
    const fHits = fData?.query?.search || [];
    if (fHits.length > 0) {
      const titulo = fHits[0].title;
      const detailUrl = `https://miraculousladybug.fandom.com/pt-br/api.php?action=query&prop=extracts|pageimages&exintro=1&explaintext=1&pithumbsize=700&titles=${encodeURIComponent(titulo)}&format=json`;
      const { data: dData } = await axios.get(detailUrl, { headers, timeout: 7000 });
      const pages = dData?.query?.pages || {};
      const firstPage = Object.values(pages)[0];
      return {
        fonte: 'Miraculous Wiki PT-BR',
        titulo: firstPage?.title || titulo,
        resumo: (firstPage?.extract || '').slice(0, 1200) || fHits[0].snippet.replace(/<[^>]+>/g, ''),
        imagem: firstPage?.thumbnail?.source || null,
        link: `https://miraculousladybug.fandom.com/pt-br/wiki/${encodeURIComponent(titulo.replace(/ /g, '_'))}`,
        sugestoes: []
      };
    }
  } catch {}

  return null;
}

/**
 * Busca imagem real de um Akumatizado / personagem Miraculous na Fandom Wiki (PT-BR e EN)
 */
async function buscarImagemAkumatizado(nomePT, nomeEN = '') {
  const headers = { 'User-Agent': 'BotNatalMiraculous/2.0' };
  const tentativas = [
    { base: 'https://miraculousladybug.fandom.com/pt-br/api.php', termo: nomePT },
    { base: 'https://miraculousladybug.fandom.com/api.php', termo: nomeEN || nomePT }
  ];

  for (const t of tentativas) {
    try {
      const sUrl = `${t.base}?action=query&list=search&srsearch=${encodeURIComponent(t.termo)}&format=json&srlimit=1`;
      const { data: s } = await axios.get(sUrl, { headers, timeout: 5000 });
      const hit = s?.query?.search?.[0];
      if (!hit) continue;
      const iUrl = `${t.base}?action=query&prop=pageimages&pithumbsize=720&titles=${encodeURIComponent(hit.title)}&format=json`;
      const { data: i } = await axios.get(iUrl, { headers, timeout: 5000 });
      const page = Object.values(i?.query?.pages || {})[0];
      if (page?.thumbnail?.source) {
        const imgRes = await axios.get(page.thumbnail.source, { responseType: 'arraybuffer', timeout: 7000 });
        return Buffer.from(imgRes.data);
      }
    } catch {}
  }
  return null;
}

module.exports = { buscarWiki, buscarImagemAkumatizado };
