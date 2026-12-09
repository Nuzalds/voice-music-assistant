import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { montarStubs } from "./suporte.js";

// Testa o caminho digitado do campo único: teclado + botão Enviar ou Enter,
// sem depender do microfone.
const { elementos, chamadasFetch } = montarStubs({ comYT: true });

await import("../app.js");

const campo = elementos["entrada"];
const enviarBtn = elementos["enviar-btn"];
const micBtn = elementos["mic-btn"];
const output = elementos["output"];
const esferaResposta = elementos["esfera-resposta"];
const playerContainer = elementos["player-container"];
const tocandoAgora = elementos["tocando-agora"];

describe("campo único digitado", () => {
  it("microfone desabilitado sem suporte a voz não impede digitar", () => {
    assert.equal(micBtn.disabled, true);
  });

  it("digitar conta e apertar Enter calcula", () => {
    campo.value = "quanto é 5 mais 3";
    campo.tecla("Enter");
    assert.equal(output.innerText, "O resultado é 8");
  });

  it("digitar pedido de música e clicar em Enviar mostra o tocador no app", async () => {
    campo.value = "tocar música garota de ipanema";
    enviarBtn.click();
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(playerContainer.style.display, "block");
    assert.match(tocandoAgora.innerText, /garota de ipanema/);
    assert.match(output.innerText, /Tocando/);
  });

  it("digitar pergunta chama a IA e mostra a resposta", async () => {
    campo.value = "qual é a capital do Brasil?";
    enviarBtn.click();
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(esferaResposta.innerText, "resposta de teste");
    assert.ok(chamadasFetch.some((u) => u.includes("/ai?question=")));
  });

  it("depois da resposta da IA o campo fica em branco", async () => {
    campo.value = "qual é a capital do Brasil?";
    enviarBtn.click();
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(esferaResposta.innerText, "resposta de teste");
    assert.equal(campo.value, "");
  });

  it("depois do resultado da conta o campo fica em branco", () => {
    campo.value = "quanto é 2,5 mais 2,5";
    campo.tecla("Enter");
    assert.equal(output.innerText, "O resultado é 5");
    assert.equal(campo.value, "");
  });

  it("depois de pedir música o campo fica em branco", async () => {
    campo.value = "tocar música garota de ipanema";
    enviarBtn.click();
    await new Promise((r) => setTimeout(r, 10));
    assert.equal(playerContainer.style.display, "block");
    assert.match(tocandoAgora.innerText, /garota de ipanema/);
    assert.equal(campo.value, "");
  });

  it("campo vazio não envia nada", () => {
    campo.value = "";
    enviarBtn.click();
    assert.match(output.innerText, /Digite ou fale/);
  });
});
