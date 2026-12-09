import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { montarStubs } from "./suporte.js";

// Testa que a voz fala cada resposta UMA vez só e depois para — nunca
// recomeça sozinha depois de um tempo — e que o Reset para a fala na
// hora, sem deixar intervalo ativo. A síntese falsa não termina a fala
// sozinha (terminarAutomatico: false): o teste encerra com terminarFala,
// como o onend do iPhone (que pode demorar ou nunca chegar).
const { elementos, sinteseVoz } = montarStubs({ comYT: true });
sinteseVoz.terminarAutomatico = false;

const { zazaTeste } = await import("../app.js");

const campo = elementos["entrada"];
const enviarBtn = elementos["enviar-btn"];
const resetBtn = elementos["reset-btn"];
const esferaResposta = elementos["esfera-resposta"];
const esferaEstado = elementos["esfera-estado"];

const esperar = (ms = 10) => new Promise((r) => setTimeout(r, ms));

describe("a voz não volta a falar sozinha", () => {
  it("depois que a fala termina, nada retoma a síntese", async () => {
    campo.value = "qual é a capital do Brasil?";
    enviarBtn.click();
    // A fala começa ~100 ms depois do clique.
    await esperar(200);
    assert.equal(zazaTeste.falaAtiva(), true);
    assert.equal(sinteseVoz.falas.length, 1);
    // A fala termina (onend).
    sinteseVoz.terminarFala();
    assert.equal(zazaTeste.falaAtiva(), false);
    assert.equal(esferaEstado.innerText, "Parada");
    const resumesAntes = sinteseVoz.resumes;
    const falasAntes = sinteseVoz.falas.length;
    // O iPhone pausa a síntese depois do fim: se algum intervalo ainda
    // estivesse vivo, ele chamaria resume() em até 5 s e a voz voltaria.
    sinteseVoz.paused = true;
    await esperar(5600);
    assert.equal(sinteseVoz.resumes, resumesAntes);
    assert.equal(sinteseVoz.falas.length, falasAntes);
    sinteseVoz.paused = false;
  });

  it("o Reset no meio da fala para tudo na hora", async () => {
    campo.value = "qual é a capital do Brasil?";
    enviarBtn.click();
    await esperar(200);
    assert.equal(sinteseVoz.speaking, true);
    const cancelsAntes = sinteseVoz.cancels;
    const falasAntes = sinteseVoz.falas.length;
    resetBtn.click();
    assert.equal(sinteseVoz.cancels, cancelsAntes + 1);
    assert.equal(zazaTeste.falaAtiva(), false);
    assert.equal(esferaResposta.innerText, "Oi, eu sou a Zaza!");
    assert.equal(campo.value, "");
    assert.equal(esferaEstado.innerText, "Parada");
    const resumesAntes = sinteseVoz.resumes;
    await esperar(400);
    assert.equal(sinteseVoz.falas.length, falasAntes);
    // Nem depois de um tempo a voz volta: nenhum intervalo sobreviveu.
    sinteseVoz.paused = true;
    await esperar(5600);
    assert.equal(sinteseVoz.resumes, resumesAntes);
    assert.equal(sinteseVoz.falas.length, falasAntes);
    sinteseVoz.paused = false;
  });
});
