import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { consultarGemini, provedorIA, GEMINI_MODEL } from "../ia.js";

// Chave falsa, só para os testes — nunca uma chave real.
const CHAVE_FALSA = "chave-falsa-de-teste";

function respostaGemini(texto) {
  return {
    ok: true,
    status: 200,
    json: async () => ({
      candidates: [{ content: { parts: [{ text: texto }] } }],
    }),
  };
}

describe("provedorIA", () => {
  it("escolhe o Gemini quando a chave dele existe", () => {
    assert.equal(provedorIA({ geminiKey: CHAVE_FALSA, openaiKey: "outra-falsa" }), "gemini");
  });

  it("usa a OpenAI só quando não há chave do Gemini", () => {
    assert.equal(provedorIA({ openaiKey: "outra-falsa" }), "openai");
  });

  it("diz que não há provedor quando não há nenhuma chave", () => {
    assert.equal(provedorIA({}), "nenhum");
  });
});

describe("consultarGemini", () => {
  it("chama o modelo gemini-3.0-flash com a pergunta no corpo", async () => {
    const chamadas = [];
    const fetchFalso = async (url, opts) => {
      chamadas.push({ url, opts });
      return respostaGemini("Oi! Eu sou a Zaza.");
    };
    const texto = await consultarGemini("qual é a capital do Brasil?", CHAVE_FALSA, fetchFalso);
    assert.equal(texto, "Oi! Eu sou a Zaza.");
    assert.equal(chamadas.length, 1);
    assert.match(chamadas[0].url, new RegExp(`models/${GEMINI_MODEL}:generateContent`));
    assert.match(chamadas[0].url, /key=chave-falsa-de-teste/);
    assert.equal(chamadas[0].opts.method, "POST");
    const corpo = JSON.parse(chamadas[0].opts.body);
    assert.equal(corpo.contents[0].parts[0].text, "qual é a capital do Brasil?");
  });

  it("junta as partes da resposta quando vem mais de uma", async () => {
    const fetchFalso = async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: "Olá, " }, { text: "tudo bem?" }] } }],
      }),
    });
    assert.equal(await consultarGemini("oi", CHAVE_FALSA, fetchFalso), "Olá, tudo bem?");
  });

  it("lança erro quando o Gemini devolve status de erro", async () => {
    const fetchFalso = async () => ({
      ok: false,
      status: 429,
      text: async () => "cota esgotada",
    });
    await assert.rejects(
      () => consultarGemini("oi", CHAVE_FALSA, fetchFalso),
      /Gemini retornou 429/,
    );
  });

  it("lança erro quando a resposta não traz texto", async () => {
    const fetchFalso = async () => ({
      ok: true,
      status: 200,
      json: async () => ({ candidates: [] }),
    });
    await assert.rejects(
      () => consultarGemini("oi", CHAVE_FALSA, fetchFalso),
      /não devolveu texto/,
    );
  });
});

describe("GET /ai", () => {
  const fetchReal = globalThis.fetch;
  let servidor;
  let base;
  let modoGemini = "ok";

  before(async () => {
    process.env.GEMINI_API_KEY = CHAVE_FALSA;
    delete process.env.OPENAI_API_KEY;
    // O fetch global vira o Gemini falso; o fetch real fica guardado para
    // as chamadas ao servidor local nos testes.
    globalThis.fetch = async () => {
      if (modoGemini === "erro") {
        return { ok: false, status: 500, text: async () => "falha" };
      }
      return respostaGemini("Resposta do Gemini de teste.");
    };
    const { app } = await import("../server.js");
    await new Promise((resolve) => {
      servidor = app.listen(0, resolve);
    });
    base = `http://127.0.0.1:${servidor.address().port}`;
  });

  after(async () => {
    await new Promise((resolve) => servidor.close(resolve));
    globalThis.fetch = fetchReal;
    delete process.env.GEMINI_API_KEY;
  });

  it("devolve { answer } com a resposta do Gemini", async () => {
    modoGemini = "ok";
    const res = await fetchReal(`${base}/ai?question=oi%20zaza`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.equal(data.answer, "Resposta do Gemini de teste.");
  });

  it("usa 'Olá!' como pergunta padrão quando não vem question", async () => {
    modoGemini = "ok";
    const res = await fetchReal(`${base}/ai`);
    assert.equal(res.status, 200);
    assert.equal((await res.json()).answer, "Resposta do Gemini de teste.");
  });

  it("devolve 500 com o erro amigável quando o Gemini falha", async () => {
    modoGemini = "erro";
    const res = await fetchReal(`${base}/ai?question=oi`);
    assert.equal(res.status, 500);
    assert.deepEqual(await res.json(), { error: "Erro ao consultar IA" });
    modoGemini = "ok";
  });
});
