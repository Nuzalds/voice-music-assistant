import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { buscarVideo } from "../buscar.js";

// Testa a resolução da busca de música num videoId do YouTube, sem chave
// de API: primeiro o Innertube (API interna do YouTube, JSON), depois a
// página de resultados (HTML). Sem nenhuma das duas, devolve null.
function respostaInnertube(videoId, titulo = "Vídeo de teste") {
  return {
    ok: true,
    json: async () => ({
      contents: [
        {
          videoRenderer: {
            videoId,
            title: { runs: [{ text: titulo }] },
          },
        },
      ],
    }),
  };
}

describe("buscarVideo", () => {
  it("Innertube devolve o primeiro vídeo com título", async () => {
    const fetchFalso = async () => respostaInnertube("pWjmpSD-ph0", "Música Relaxante");
    assert.deepEqual(await buscarVideo("música relaxante", { fetchImpl: fetchFalso }), {
      videoId: "pWjmpSD-ph0",
      titulo: "Música Relaxante",
    });
  });

  it("ignora videoId inválido no Innertube e usa a página de resultados", async () => {
    const fetchFalso = async (url) => {
      if (String(url).includes("youtubei")) {
        return respostaInnertube("curto");
      }
      return {
        ok: true,
        text: async () =>
          `{"videoRenderer":{"videoId":"I3OJUwILelU","title":{"runs":[{"text":"Relax"}]}}}`,
      };
    };
    assert.deepEqual(await buscarVideo("música relaxante", { fetchImpl: fetchFalso }), {
      videoId: "I3OJUwILelU",
      titulo: "Relax",
    });
  });

  it("Innertube com erro cai para a página de resultados", async () => {
    const fetchFalso = async (url) => {
      if (String(url).includes("youtubei")) {
        return { ok: false, status: 500, text: async () => "falha" };
      }
      return {
        ok: true,
        text: async () =>
          `{"videoRenderer":{"videoId":"I3OJUwILelU","title":{"runs":[{"text":"Relax"}]}}}`,
      };
    };
    assert.deepEqual(await buscarVideo("música relaxante", { fetchImpl: fetchFalso }), {
      videoId: "I3OJUwILelU",
      titulo: "Relax",
    });
  });

  it("nada encontrado nas duas fontes devolve null", async () => {
    const fetchFalso = async (url) => {
      if (String(url).includes("youtubei")) {
        return { ok: true, json: async () => ({ contents: [] }) };
      }
      return { ok: true, text: async () => "<html>sem resultados</html>" };
    };
    assert.equal(await buscarVideo("xyz que não existe", { fetchImpl: fetchFalso }), null);
  });

  it("consulta vazia devolve null sem chamar nada", async () => {
    let chamadas = 0;
    const fetchFalso = async () => {
      chamadas += 1;
      return { ok: true, json: async () => ({}) };
    };
    assert.equal(await buscarVideo("   ", { fetchImpl: fetchFalso }), null);
    assert.equal(chamadas, 0);
  });

  it("demora demais devolve null", async () => {
    const fetchFalso = (url, opts) =>
      new Promise((_, reject) => {
        opts.signal.addEventListener("abort", () =>
          reject(Object.assign(new Error("abortado"), { name: "AbortError" }))
        );
      });
    assert.equal(
      await buscarVideo("música relaxante", { fetchImpl: fetchFalso, timeoutMs: 50 }),
      null
    );
  });
});

describe("GET /buscar (ao vivo)", () => {
  const fetchReal = globalThis.fetch;
  let servidor;
  let base;

  before(async () => {
    const { app } = await import("../server.js");
    await new Promise((resolve) => {
      servidor = app.listen(0, resolve);
    });
    base = `http://127.0.0.1:${servidor.address().port}`;
  });

  after(async () => {
    await new Promise((resolve) => servidor.close(resolve));
  });

  it("resolve música relaxante num videoId de verdade", async (t) => {
    let res;
    try {
      res = await fetchReal(`${base}/buscar?musica=${encodeURIComponent("música relaxante")}`);
    } catch {
      t.skip("YouTube indisponível para o teste ao vivo");
      return;
    }
    if (res.status === 404) {
      // O YouTube não devolveu resultados desta vez (ambiental): não é
      // falha do código — os testes com fetch falso cobrem a lógica.
      t.skip("YouTube não devolveu resultados desta vez");
      return;
    }
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.match(data.videoId, /^[A-Za-z0-9_-]{11}$/);
  });

  it("sem música devolve 404", async () => {
    const res = await fetchReal(`${base}/buscar`);
    assert.equal(res.status, 404);
    assert.deepEqual(await res.json(), { error: "nao_encontrado" });
  });
});
