import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { montarStubs } from "./suporte.js";

// Testa que uma pergunta nova substitui a anterior: a resposta lenta da
// primeira pergunta é descartada e nunca aparece na tela nem é falada —
// as respostas nunca se juntam.
const { elementos, sinteseVoz } = montarStubs({
  comYT: true,
  respostaIA: async (url) => {
    if (url.includes("primeira")) {
      await new Promise((r) => setTimeout(r, 300));
      return "resposta da primeira";
    }
    return "resposta da segunda";
  },
});

await import("../app.js");

const campo = elementos["entrada"];
const enviarBtn = elementos["enviar-btn"];
const esferaResposta = elementos["esfera-resposta"];

const esperar = (ms = 10) => new Promise((r) => setTimeout(r, ms));

describe("pergunta nova substitui a anterior", () => {
  it("a resposta lenta da primeira pergunta é descartada", async () => {
    campo.value = "primeira pergunta";
    enviarBtn.click();
    campo.value = "segunda pergunta";
    enviarBtn.click();
    await esperar(600);
    assert.equal(esferaResposta.innerText, "resposta da segunda");
    assert.equal(sinteseVoz.falas[sinteseVoz.falas.length - 1].text, "resposta da segunda");
    assert.ok(!sinteseVoz.falas.some((f) => f.text.includes("primeira")));
  });
});
