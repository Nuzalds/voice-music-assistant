import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { montarStubs } from "./suporte.js";

// Testa o caminho em que a API do YouTube nunca carrega (sem YT no
// navegador): o app embute o vídeo direto pelo id num iframe e mostra
// o botão "Tocar", que recarrega o vídeo com som.
const { elementos } = montarStubs({ comYT: false });

const { zazaTeste } = await import("../app.js");

const campo = elementos["entrada"];
const enviarBtn = elementos["enviar-btn"];
const resetBtn = elementos["reset-btn"];
const playerContainer = elementos["player-container"];
const tocarBtn = elementos["tocar-btn"];
const tocandoAgora = elementos["tocando-agora"];
const playerEl = elementos["player"];

const esperar = (ms = 50) => new Promise((r) => setTimeout(r, ms));

describe("API do YouTube não carrega", () => {
  it("usa o iframe com o vídeo e mostra o botão Tocar", async () => {
    const tempoAntes = zazaTeste.tempoMaximoApiYouTubeMs;
    zazaTeste.tempoMaximoApiYouTubeMs = 60;
    try {
      campo.value = "tocar música garota de ipanema";
      enviarBtn.click();
      await esperar(150);
      assert.match(playerEl.innerHTML, /embed\/AAAAAAAAAAA/);
      assert.match(playerEl.innerHTML, /mute=1/);
      assert.equal(tocarBtn.style.display, "block");
      // Sem a API não dá para confirmar que está tocando: o texto diz
      // que está carregando, nunca "Tocando:".
      assert.match(tocandoAgora.innerText, /Carregando:/);
      assert.doesNotMatch(tocandoAgora.innerText, /Tocando:/);
      assert.match(tocandoAgora.innerText, /toque em Tocar se não ouvir nada/);
    } finally {
      zazaTeste.tempoMaximoApiYouTubeMs = tempoAntes;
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

  it("o Reset descarrega o iframe de fallback e esconde o tocador", async () => {
    // O vídeo está no iframe simples (sem API): esconder o container
    // não para o áudio — o Reset tem que descarregar o iframe, senão o
    // vídeo continua tocando invisível.
    assert.match(playerEl.innerHTML, /embed\/AAAAAAAAAAA/);
    resetBtn.click();
    assert.equal(playerEl.innerHTML, "");
    assert.equal(playerContainer.style.display, "none");
    assert.equal(tocandoAgora.innerText, "");
  });

  it("o Reset descarrega o iframe da API reaproveitado pelo fallback", async () => {
    // Reembute o vídeo (o teste anterior descarregou o iframe) e simula
    // o caso em que a API criou o iframe e o fallback trocou o endereço
    // dele direto (sem enablejsapi): o stopVideo() da API não alcança
    // esse iframe — o Reset tem que descarregar o endereço.
    const tempoAntes = zazaTeste.tempoMaximoApiYouTubeMs;
    zazaTeste.tempoMaximoApiYouTubeMs = 60;
    try {
      campo.value = "tocar música garota de ipanema";
      enviarBtn.click();
      await esperar(150);
      assert.match(playerEl.innerHTML, /embed\/AAAAAAAAAAA/);
    } finally {
      zazaTeste.tempoMaximoApiYouTubeMs = tempoAntes;
    }
    playerEl.tagName = "IFRAME";
    playerEl.src = "https://www.youtube.com/embed/AAAAAAAAAAA?autoplay=1&mute=1";
    resetBtn.click();
    assert.equal(playerEl.src, "about:blank");
    assert.equal(playerContainer.style.display, "none");
    delete playerEl.tagName;
    playerEl.src = "";
  });

  it("depois do Reset, pedir outra música embute o iframe de novo", async () => {
    const tempoAntes = zazaTeste.tempoMaximoApiYouTubeMs;
    zazaTeste.tempoMaximoApiYouTubeMs = 60;
    try {
      campo.value = "tocar música garota de ipanema";
      enviarBtn.click();
      await esperar(150);
      assert.match(playerEl.innerHTML, /embed\/AAAAAAAAAAA/);
      assert.equal(playerContainer.style.display, "block");
    } finally {
      zazaTeste.tempoMaximoApiYouTubeMs = tempoAntes;
    }
  });
});
