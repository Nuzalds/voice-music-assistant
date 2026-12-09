import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { montarStubs } from "./suporte.js";

// Testa que a resposta da IA é lida em voz alta junto com o texto
// (speechSynthesis em pt-BR), cancelando a fala anterior, com as
// proteções do iPhone/Safari: voz pt-BR explícita, espera após o
// cancel() e retomada se a síntese pausar no meio da fala.
const { elementos, sinteseVoz } = montarStubs({ comYT: true });

await import("../app.js");

const campo = elementos["entrada"];
const enviarBtn = elementos["enviar-btn"];
const esferaResposta = elementos["esfera-resposta"];

const esperar = (ms = 10) => new Promise((r) => setTimeout(r, ms));

describe("resposta da IA falada em voz alta", () => {
  it("a resposta aparece escrita e é lida em voz alta em pt-BR", async () => {
    campo.value = "qual é a capital do Brasil?";
    enviarBtn.click();
    // A fala sai ~100 ms depois do cancel(), então espera um pouco.
    await esperar(200);
    assert.equal(esferaResposta.innerText, "resposta de teste");
    assert.equal(sinteseVoz.falas.length, 1);
    assert.equal(sinteseVoz.falas[0].text, "resposta de teste");
    assert.equal(sinteseVoz.falas[0].lang, "pt-BR");
    assert.ok(sinteseVoz.falas[0].voice);
    assert.equal(sinteseVoz.falas[0].voice.lang, "pt-BR");
  });

  it("a fala anterior é cancelada antes da nova", async () => {
    const falasAntes = sinteseVoz.falas.length;
    const cancelsAntes = sinteseVoz.cancels;
    campo.value = "qual é a capital do Brasil?";
    enviarBtn.click();
    await esperar(200);
    assert.equal(sinteseVoz.cancels, cancelsAntes + 1);
    assert.equal(sinteseVoz.falas.length, falasAntes + 1);
  });

  it("retoma a síntese se ela pausar no meio da fala (iPhone)", async () => {
    // Fala longa (sem onend automático): a síntese ainda está falando
    // quando o iPhone pausa — é aí que a retomada de 250 ms entra.
    sinteseVoz.terminarAutomatico = false;
    const resumesAntes = sinteseVoz.resumes;
    campo.value = "qual é a capital do Brasil?";
    enviarBtn.click();
    // A fala começa ~100 ms depois do clique; é aí que o iPhone pausa
    // a síntese no meio — não antes, porque o cancel() limpa a pausa.
    await esperar(150);
    sinteseVoz.paused = true;
    // A verificação de pausa roda ~250 ms depois da fala começar.
    await esperar(300);
    assert.ok(sinteseVoz.resumes > resumesAntes);
    sinteseVoz.paused = false;
    sinteseVoz.terminarFala();
    sinteseVoz.terminarAutomatico = true;
  });
});
