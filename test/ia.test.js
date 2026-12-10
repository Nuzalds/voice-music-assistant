import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { consultarGemini, provedorIA, GEMINI_MODEL, GEMINI_MODELO_RESERVA, GEMINI_MODELOS, TEMPO_LIMITE_MODELO_MS, FRASE_FALLBACK, INSTRUCAO_RESPOSTA, instrucaoResposta } from "../ia.js";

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

describe("instrucaoResposta", () => {
  // 09/12/2026 é quarta-feira — fato do calendário, não do código.
  const DATA_FIXA = new Date("2026-12-09T15:00:00-03:00");

  it("inclui a data de hoje por extenso em português", () => {
    const texto = instrucaoResposta(DATA_FIXA);
    assert.match(texto, /Hoje é quarta-feira, 9 de dezembro de 2026\./);
  });

  it("sem argumento usa a data de hoje, no ano atual e com mês em português", () => {
    const texto = instrucaoResposta();
    const meses = [
      "janeiro", "fevereiro", "março", "abril", "maio", "junho",
      "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
    ];
    assert.match(texto, /Hoje é /);
    assert.ok(texto.includes(String(new Date().getFullYear())));
    assert.ok(meses.some((mes) => texto.includes(mes)));
  });

  it("mantém as regras de texto simples (a voz nunca lê símbolos)", () => {
    const texto = instrucaoResposta(DATA_FIXA);
    assert.match(texto, /texto simples/);
    assert.match(texto, /sem usar markdown/);
    assert.match(texto, /não o seu conhecimento de treino/);
    // A frase da data só pode ter palavras, vírgula, ponto e números:
    // nenhum símbolo que a voz tentaria ler em voz alta.
    assert.ok(!/[*`#[\]{}\\/<>|\\_~]/.test(texto));
  });

  it("começa com a instrução base de texto simples", () => {
    assert.ok(instrucaoResposta(DATA_FIXA).startsWith(INSTRUCAO_RESPOSTA));
  });
});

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
  it("chama o modelo gemini-3-flash-preview com a pergunta no corpo", async () => {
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
    // A instrução de resposta simples vai como systemInstruction, sem
    // mudar a pergunta — a voz nunca pode ler símbolos ou código.
    assert.match(corpo.systemInstruction.parts[0].text, /texto simples/);
    assert.match(corpo.systemInstruction.parts[0].text, /sem usar markdown/);
    // A instrução leva a data de hoje: sem ela, a IA responde perguntas
    // de data com o treino dela e diz que estamos em 2024.
    assert.match(corpo.systemInstruction.parts[0].text, /Hoje é /);
    assert.ok(corpo.systemInstruction.parts[0].text.includes(String(new Date().getFullYear())));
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

  it("a cadeia começa no modelo principal e termina no modelo reserva", () => {
    assert.equal(GEMINI_MODELOS[0], GEMINI_MODEL);
    assert.equal(GEMINI_MODEL, "gemini-3-flash-preview");
    assert.equal(GEMINI_MODELO_RESERVA, GEMINI_MODELOS[GEMINI_MODELOS.length - 1]);
    assert.ok(GEMINI_MODELOS.includes("gemini-3.8-flash"));
    assert.ok(GEMINI_MODELOS.includes("gemini-3.5-flash-lite"));
    assert.ok(GEMINI_MODELOS.includes("gemma-3-27b-it"));
  });

  it("a cadeia tenta o modelo leve e rápido logo depois do principal", () => {
    // Em 09/12 os logs do Render mostraram o gemini-3.8-flash lento
    // (44–75 s por pedido): ele fica em 3º, e o gemini-3.5-flash-lite
    // (respondeu em 1–2 s) vem em 2º para a pergunta não travar nele.
    assert.equal(GEMINI_MODELOS[1], "gemini-3.5-flash-lite");
    assert.equal(GEMINI_MODELOS[2], "gemini-3.8-flash");
  });

  it("a cadeia inteira cabe no timeout de 60 s do app", () => {
    assert.equal(TEMPO_LIMITE_MODELO_MS, 10000);
    assert.ok(GEMINI_MODELOS.length * TEMPO_LIMITE_MODELO_MS < 60000);
  });

  it("registra no log qual modelo respondeu", async () => {
    const linhas = [];
    const logOriginal = console.log;
    console.log = (msg) => linhas.push(String(msg));
    try {
      await consultarGemini("oi", CHAVE_FALSA, async () => respostaGemini("Oi!"));
    } finally {
      console.log = logOriginal;
    }
    assert.ok(linhas.some((linha) => linha.includes(GEMINI_MODEL)));
  });

  it("tenta o próximo modelo quando o principal devolve 404", async () => {
    const chamadas = [];
    const fetchFalso = async (url) => {
      chamadas.push(url);
      if (url.includes(`models/${GEMINI_MODEL}:generateContent`)) {
        return { ok: false, status: 404, text: async () => "modelo não encontrado" };
      }
      return respostaGemini("Resposta do próximo modelo.");
    };
    const texto = await consultarGemini("oi", CHAVE_FALSA, fetchFalso);
    assert.equal(texto, "Resposta do próximo modelo.");
    assert.equal(chamadas.length, 2);
    assert.match(chamadas[1], new RegExp(`models/${GEMINI_MODELOS[1]}:generateContent`));
  });

  it("tenta o próximo modelo quando o principal devolve 429 (cota esgotada)", async () => {
    const chamadas = [];
    const fetchFalso = async (url) => {
      chamadas.push(url);
      if (url.includes(`models/${GEMINI_MODEL}:generateContent`)) {
        return { ok: false, status: 429, text: async () => "cota esgotada" };
      }
      return respostaGemini("Resposta do próximo modelo.");
    };
    const texto = await consultarGemini("oi", CHAVE_FALSA, fetchFalso);
    assert.equal(texto, "Resposta do próximo modelo.");
    assert.equal(chamadas.length, 2);
    assert.match(chamadas[1], new RegExp(`models/${GEMINI_MODELOS[1]}:generateContent`));
  });

  it("percorre a cadeia em ordem até um modelo responder (404, depois 429)", async () => {
    const chamadas = [];
    const fetchFalso = async (url) => {
      chamadas.push(url);
      if (url.includes(`models/${GEMINI_MODELOS[0]}:generateContent`)) {
        return { ok: false, status: 404, text: async () => "modelo não encontrado" };
      }
      if (url.includes(`models/${GEMINI_MODELOS[1]}:generateContent`)) {
        return { ok: false, status: 429, text: async () => "cota esgotada" };
      }
      return respostaGemini("Resposta do terceiro modelo.");
    };
    const texto = await consultarGemini("oi", CHAVE_FALSA, fetchFalso);
    assert.equal(texto, "Resposta do terceiro modelo.");
    assert.equal(chamadas.length, 3);
    assert.match(chamadas[2], new RegExp(`models/${GEMINI_MODELOS[2]}:generateContent`));
  });

  it("lança erro quando todos os modelos devolvem 404", async () => {
    const chamadas = [];
    const fetchFalso = async (url) => {
      chamadas.push(url);
      return { ok: false, status: 404, text: async () => "modelo não encontrado" };
    };
    await assert.rejects(
      () => consultarGemini("oi", CHAVE_FALSA, fetchFalso),
      /Gemini retornou 404/,
    );
    assert.equal(chamadas.length, GEMINI_MODELOS.length);
  });

  it("lança erro quando todos os modelos devolvem 429", async () => {
    const chamadas = [];
    const fetchFalso = async (url) => {
      chamadas.push(url);
      return { ok: false, status: 429, text: async () => "cota esgotada" };
    };
    await assert.rejects(
      () => consultarGemini("oi", CHAVE_FALSA, fetchFalso),
      /Gemini retornou 429/,
    );
    assert.equal(chamadas.length, GEMINI_MODELOS.length);
  });

  it("não tenta o próximo modelo quando o erro não é 404, 429 nem 503", async () => {
    const chamadas = [];
    const fetchFalso = async (url) => {
      chamadas.push(url);
      return { ok: false, status: 401, text: async () => "chave inválida" };
    };
    await assert.rejects(
      () => consultarGemini("oi", CHAVE_FALSA, fetchFalso),
      /Gemini retornou 401/,
    );
    assert.equal(chamadas.length, 1);
  });

  // Fetch que nunca responde por conta própria: só rejeita quando o
  // sinal de abort dispara — simula um modelo lento demais.
  function erroAbort() {
    const erro = new Error("A operação foi abortada.");
    erro.name = "AbortError";
    return erro;
  }
  function fetchQueTrava(url, opts) {
    return new Promise((_, rejeitar) => {
      const sinal = opts?.signal;
      if (sinal?.aborted) {
        rejeitar(erroAbort());
        return;
      }
      sinal?.addEventListener("abort", () => rejeitar(erroAbort()), { once: true });
    });
  }

  it("passa para o próximo modelo quando o modelo demora demais", async () => {
    const chamadas = [];
    const fetchFalso = async (url, opts) => {
      chamadas.push(url);
      if (url.includes(`models/${GEMINI_MODELOS[0]}:generateContent`)) {
        return fetchQueTrava(url, opts);
      }
      return respostaGemini("Resposta do próximo modelo.");
    };
    // Limite de 50 ms só para o teste não esperar os 10 s de verdade.
    const texto = await consultarGemini("oi", CHAVE_FALSA, fetchFalso, 50);
    assert.equal(texto, "Resposta do próximo modelo.");
    assert.equal(chamadas.length, 2);
    assert.match(chamadas[1], new RegExp(`models/${GEMINI_MODELOS[1]}:generateContent`));
  });

  it("usa a resposta do modelo que responde antes do limite", async () => {
    const chamadas = [];
    const fetchFalso = async (url) => {
      chamadas.push(url);
      await new Promise((resolve) => setTimeout(resolve, 20));
      return respostaGemini("Resposta rápida.");
    };
    const texto = await consultarGemini("oi", CHAVE_FALSA, fetchFalso, 100);
    assert.equal(texto, "Resposta rápida.");
    assert.equal(chamadas.length, 1);
  });

  it("desiste de todos os modelos quando todos demoram demais", async () => {
    const chamadas = [];
    const fetchFalso = async (url, opts) => {
      chamadas.push(url);
      return fetchQueTrava(url, opts);
    };
    await assert.rejects(
      () => consultarGemini("oi", CHAVE_FALSA, fetchFalso, 50),
      /demorou demais/,
    );
    assert.equal(chamadas.length, GEMINI_MODELOS.length);
  });

  it("erro de rede do fetch continua sendo erro na hora, sem tentar o próximo", async () => {
    const chamadas = [];
    const fetchFalso = async (url) => {
      chamadas.push(url);
      throw new TypeError("fetch failed");
    };
    await assert.rejects(
      () => consultarGemini("oi", CHAVE_FALSA, fetchFalso),
      /fetch failed/,
    );
    assert.equal(chamadas.length, 1);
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

  it("devolve texto vazio quando a resposta não traz texto (o servidor vira fallback)", async () => {
    const fetchFalso = async () => ({
      ok: true,
      status: 200,
      json: async () => ({ candidates: [] }),
    });
    assert.equal(await consultarGemini("oi", CHAVE_FALSA, fetchFalso), "");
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
      if (modoGemini === "vazio") {
        return { ok: true, status: 200, json: async () => ({ candidates: [] }) };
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

  it("resposta vazia do Gemini vira a frase de fallback falada", async () => {
    modoGemini = "vazio";
    const res = await fetchReal(`${base}/ai?question=oi`);
    assert.equal(res.status, 200);
    assert.equal((await res.json()).answer, FRASE_FALLBACK);
    modoGemini = "ok";
  });
});
