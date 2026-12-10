import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { montarStubs } from "./suporte.js";

// Testa o caminho em que o tocador do YouTube é criado mas nunca fica
// pronto (onReady nunca dispara): o app não pode ficar parado e em
// silêncio — depois do tempo máximo ele embute o vídeo direto pelo id
// num iframe e mostra o botão "Tocar", que recarrega o vídeo com som.
const { elementos } = montarStubs({ comYT: true, onReadyAutomatico: false });

const { zazaTeste } = await import("../app.js");

const campo = elementos["entrada"];
const enviarBtn = elementos["enviar-btn"];
const tocarBtn = elementos["tocar-btn"];
const tocandoAgora = elementos["tocando-agora"];
const playerEl = elementos["player"];

const esperar = (ms = 50) => new Promise((r) => setTimeout(r, ms));

describe("tocador que nunca fica pronto", () => {
  it("usa o iframe com o vídeo e mostra o botão Tocar", async () => {
    const tempoAntes = zazaTeste.tempoMaximoTocadorProntoMs;
    zazaTeste.tempoMaximoTocadorProntoMs = 60;
    try {
      campo.value = "tocar música garota de ipanema";
      enviarBtn.click();
      await esperar(150);
      assert.match(playerEl.innerHTML, /embed\/AAAAAAAAAAA/);
      assert.match(playerEl.innerHTML, /mute=1/);
      assert.equal(tocarBtn.style.display, "block");
      assert.match(tocandoAgora.innerText, /toque em Tocar se não ouvir nada/);
    } finally {
      zazaTeste.tempoMaximoTocadorProntoMs = tempoAntes;
    }
  });

  it("o botão Tocar recarrega o iframe com som", async () => {
    tocarBtn.click();
    assert.match(playerEl.innerHTML, /embed\/AAAAAAAAAAA/);
    assert.match(playerEl.innerHTML, /autoplay=1/);
    assert.doesNotMatch(playerEl.innerHTML, /mute=1/);
    // Sem a API não dá para confirmar que começou a tocar: o texto diz
    // que está carregando, nunca "Tocando:".
    assert.match(tocandoAgora.innerText, /Carregando:/);
    assert.doesNotMatch(tocandoAgora.innerText, /Tocando:/);
  });
});
