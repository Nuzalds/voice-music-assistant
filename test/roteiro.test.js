import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { montarStubs } from "./suporte.js";

// Testa o roteiro de perguntas da usuária (2026-12-09) no caminho
// completo do app: a pergunta vai para a IA, a resposta aparece em
// texto simples (sem markdown/código/símbolos) e é lida em voz alta.
// As respostas da IA aqui são simuladas com o conteúdo certo — a
// resposta de verdade do Gemini foi conferida ao vivo no backend
// (3 cidades; 3 atores; J.K. Rowling; cerca de 33 anos), e as respostas
// simuladas trazem markdown de propósito, para provar que a limpeza
// tira a sintaxe antes de mostrar e de falar.
const respostas = {
  "diga o nome de 3 cidades": "**São Paulo**, **Rio de Janeiro** e **Lisboa**.",
  "diga o nome de 3 atores estrangeiros": "Leonardo DiCaprio, Tom Hanks e Brad Pitt.",
  "quem fez harry potter?": "A escritora **J.K. Rowling** criou a série de livros original.",
  "qual é a idade de cristo?": "Jesus Cristo morreu com aproximadamente trinta e três anos.",
};
const { elementos, sinteseVoz } = montarStubs({
  respostaIA: (url) => {
    const pergunta = new URL(url).searchParams.get("question") || "";
    return respostas[pergunta.toLowerCase()] || "resposta de teste";
  },
});

await import("../app.js");

const campo = elementos["entrada"];
const enviarBtn = elementos["enviar-btn"];
const esferaResposta = elementos["esfera-resposta"];

const esperar = (ms = 300) => new Promise((r) => setTimeout(r, ms));

function ultimaFala() {
  return sinteseVoz.falas[sinteseVoz.falas.length - 1];
}

describe("roteiro de perguntas da usuária", () => {
  it("diga o nome de 3 cidades: responde 3 cidades, em texto simples e falado", async () => {
    const falasAntes = sinteseVoz.falas.length;
    campo.value = "Diga o nome de 3 cidades";
    enviarBtn.click();
    await esperar();
    assert.match(esferaResposta.innerText, /São Paulo/);
    assert.match(esferaResposta.innerText, /Rio de Janeiro/);
    assert.match(esferaResposta.innerText, /Lisboa/);
    assert.doesNotMatch(esferaResposta.innerText, /\*/);
    assert.equal(campo.value, "");
    assert.equal(sinteseVoz.falas.length, falasAntes + 1);
    assert.match(ultimaFala().text, /São Paulo/);
    assert.match(ultimaFala().text, /Rio de Janeiro/);
    assert.match(ultimaFala().text, /Lisboa/);
    assert.doesNotMatch(ultimaFala().text, /\*/);
  });

  it("diga o nome de 3 atores estrangeiros: responde 3 atores, em texto simples e falado", async () => {
    const falasAntes = sinteseVoz.falas.length;
    campo.value = "Diga o nome de 3 atores estrangeiros";
    enviarBtn.click();
    await esperar();
    assert.match(esferaResposta.innerText, /Leonardo DiCaprio/);
    assert.match(esferaResposta.innerText, /Tom Hanks/);
    assert.match(esferaResposta.innerText, /Brad Pitt/);
    assert.equal(campo.value, "");
    assert.equal(sinteseVoz.falas.length, falasAntes + 1);
    assert.match(ultimaFala().text, /Leonardo DiCaprio/);
    assert.match(ultimaFala().text, /Tom Hanks/);
    assert.match(ultimaFala().text, /Brad Pitt/);
  });

  it("quem fez Harry Potter: responde J.K. Rowling, sem markdown, em texto e voz", async () => {
    const falasAntes = sinteseVoz.falas.length;
    campo.value = "Quem fez Harry Potter?";
    enviarBtn.click();
    await esperar();
    assert.match(esferaResposta.innerText, /J\.K\. Rowling/);
    assert.doesNotMatch(esferaResposta.innerText, /\*/);
    assert.equal(campo.value, "");
    assert.equal(sinteseVoz.falas.length, falasAntes + 1);
    assert.match(ultimaFala().text, /J\.K\. Rowling/);
    assert.doesNotMatch(ultimaFala().text, /\*/);
  });

  it("qual é a idade de Cristo: responde cerca de 33 anos, em texto e voz", async () => {
    const falasAntes = sinteseVoz.falas.length;
    campo.value = "Qual é a idade de Cristo?";
    enviarBtn.click();
    await esperar();
    assert.match(esferaResposta.innerText, /trinta e três|33/);
    assert.equal(campo.value, "");
    assert.equal(sinteseVoz.falas.length, falasAntes + 1);
    assert.match(ultimaFala().text, /trinta e três|33/);
  });
});
