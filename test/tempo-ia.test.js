import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { montarStubs } from "./suporte.js";

// Testa o tempo máximo do fetch da IA: um fetch pendurado (backend
// dormindo) não trava o app — avisa que demorou e a interface volta ao
// estado parada, com o botão liberado.
const { elementos, sinteseVoz } = montarStubs({
  comYT: true,
  respostaIA: (url, opts) =>
    new Promise((_, rejeitar) => {
      opts.signal.addEventListener("abort", () => {
        const erro = new Error("AbortError");
        erro.name = "AbortError";
        rejeitar(erro);
      });
    }),
});

const { zazaTeste } = await import("../app.js");

const campo = elementos["entrada"];
const enviarBtn = elementos["enviar-btn"];
const esferaResposta = elementos["esfera-resposta"];
const esferaEstado = elementos["esfera-estado"];

const esperar = (ms = 10) => new Promise((r) => setTimeout(r, ms));

describe("tempo máximo do fetch da IA", () => {
  it("fetch pendurado avisa que demorou e a interface volta ao normal", async () => {
    const tempoOriginal = zazaTeste.tempoMaximoIAMs;
    zazaTeste.tempoMaximoIAMs = 80;
    try {
      campo.value = "qual é a capital do Brasil?";
      enviarBtn.click();
      await esperar(300);
      assert.match(esferaResposta.innerText, /demorou demais/);
      assert.equal(esferaEstado.innerText, "Parada");
      assert.equal(enviarBtn.disabled, false);
      assert.match(sinteseVoz.falas[sinteseVoz.falas.length - 1].text, /demorou demais/);
    } finally {
      zazaTeste.tempoMaximoIAMs = tempoOriginal;
    }
  });
});
