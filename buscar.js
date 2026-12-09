// buscar.js
// Resolve a busca de música num videoId do YouTube, sem chave de API.
//
// Por que este módulo existe: a busca por lista do tocador do YouTube
// (loadPlaylist com listType: "search") foi descontinuada pelo Google em
// 15/11/2020 — a chamada devolve 404/410 e nunca carrega vídeo nenhum.
// Foi isso que deixava o tocador preto e parado: o app pedia a busca, o
// YouTube recusava em silêncio e nada avisava. Por isso o servidor
// resolve a busca num videoId primeiro e o app carrega o vídeo por id
// (loadVideoById).
//
// Duas fontes, nesta ordem:
//   1. Innertube (API interna do YouTube, JSON): POST em
//      youtubei/v1/search com a chave pública do cliente web.
//   2. Página de resultados (HTML): extrai o primeiro videoId.
// Sem nenhuma das duas, devolve null — o app mostra o botão "Tocar" e
// uma mensagem honesta em vez de fingir que está tocando.

const CHAVE_CLIENTE_WEB = "AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8";
const ID_VIDEO = /^[A-Za-z0-9_-]{11}$/;

function extrairTitulo(videoRenderer) {
  const runs = videoRenderer?.title?.runs || [];
  return runs.map((r) => r.text || "").join("").trim();
}

// Primeiro videoRenderer com id válido, em qualquer profundidade do
// objeto (a resposta do Innertube é uma árvore grande).
function primeiroVideoValido(objeto) {
  if (!objeto || typeof objeto !== "object") return null;
  if (Array.isArray(objeto)) {
    for (const item of objeto) {
      const achado = primeiroVideoValido(item);
      if (achado) return achado;
    }
    return null;
  }
  if (objeto.videoRenderer && ID_VIDEO.test(objeto.videoRenderer.videoId || "")) {
    return objeto.videoRenderer;
  }
  for (const valor of Object.values(objeto)) {
    const achado = primeiroVideoValido(valor);
    if (achado) return achado;
  }
  return null;
}

async function buscarInnertube(consulta, fetchImpl, timeoutMs) {
  const controle = new AbortController();
  const tempo = setTimeout(() => controle.abort(), timeoutMs);
  try {
    const response = await fetchImpl(
      `https://www.youtube.com/youtubei/v1/search?key=${CHAVE_CLIENTE_WEB}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          context: {
            client: {
              clientName: "WEB",
              clientVersion: "2.20240111.09.00",
              hl: "pt",
              gl: "BR",
            },
          },
          query: consulta,
        }),
        signal: controle.signal,
      }
    );
    if (!response.ok) return null;
    const dados = await response.json();
    const renderer = primeiroVideoValido(dados);
    if (!renderer) return null;
    return { videoId: renderer.videoId, titulo: extrairTitulo(renderer) };
  } finally {
    clearTimeout(tempo);
  }
}

async function buscarPaginaResultados(consulta, fetchImpl, timeoutMs) {
  const controle = new AbortController();
  const tempo = setTimeout(() => controle.abort(), timeoutMs);
  try {
    const response = await fetchImpl(
      `https://www.youtube.com/results?search_query=${encodeURIComponent(consulta)}`,
      { signal: controle.signal }
    );
    if (!response.ok) return null;
    const html = await response.text();
    // O primeiro videoRenderer da página é o primeiro resultado.
    const match = html.match(/"videoRenderer":\{"videoId":"([A-Za-z0-9_-]{11})"/);
    if (!match) return null;
    let titulo = "";
    const trecho = html.slice(match.index, match.index + 3000);
    const tituloMatch = trecho.match(/"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/);
    if (tituloMatch) {
      try {
        titulo = JSON.parse(`"${tituloMatch[1]}"`);
      } catch {
        titulo = "";
      }
    }
    return { videoId: match[1], titulo };
  } finally {
    clearTimeout(tempo);
  }
}

export async function buscarVideo(musica, { fetchImpl = fetch, timeoutMs = 10000 } = {}) {
  const consulta = (musica || "").trim();
  if (!consulta) return null;
  try {
    const porInnertube = await buscarInnertube(consulta, fetchImpl, timeoutMs);
    if (porInnertube) return porInnertube;
  } catch {
    // Cai para a página de resultados.
  }
  try {
    return await buscarPaginaResultados(consulta, fetchImpl, timeoutMs);
  } catch {
    return null;
  }
}
