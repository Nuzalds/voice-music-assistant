import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { montarStubs } from "./suporte.js";

// Testa o fallback falado: quando a Zaza não entende a pergunta (resposta
// vazia da IA ou erro), ela FALA "Desculpe, não entendi a sua pergunta"
// em voz alta, além de mostrar o texto — nunca silêncio e nunca a
// mensagem genérica de erro.
let respostaAtual = "";
const { elementos, sinteseVoz } = montarStubs({
  comYT: true,
  respostaIA: () => respostaAtual,
});

await import("../app.js");

const campo = elementos["entrada"];
const enviarBtn = elementos["enviar-btn"];
const esferaResposta = elementos["esfera-resposta"];

const esperar = (ms = 10) => new Promise((r) => setTimeout(r, ms));

const FRASE = "Desculpe, não entendi a sua pergunta";

describe("fallback falado", () => {
  it("resposta vazia da IA vira a frase de fallback, falada em voz alta", async () => {
    respostaAtual = "";
    campo.value = "blablabla sem sentido";
    enviarBtn.click();
    await esperar(250);
    assert.equal(esferaResposta.innerText, FRASE);
    assert.equal(sinteseVoz.falas[sinteseVoz.falas.length - 1].text, FRASE);
  });

  it("erro do backend vira a frase de fallback, falada em voz alta", async () => {
    respostaAtual = { ok: false, status: 500, text: async () => "falha" };
    campo.value = "outra pergunta qualquer";
    enviarBtn.click();
    await esperar(250);
    assert.equal(esferaResposta.innerText, FRASE);
    assert.equal(sinteseVoz.falas[sinteseVoz.falas.length - 1].text, FRASE);
  });

  it("resposta só com espaços vira a frase de fallback", async () => {
    respostaAtual = "   ";
    campo.value = "mais uma pergunta";
    enviarBtn.click();
    await esperar(250);
    assert.equal(esferaResposta.innerText, FRASE);
    assert.equal(sinteseVoz.falas[sinteseVoz.falas.length - 1].text, FRASE);
  });
});
