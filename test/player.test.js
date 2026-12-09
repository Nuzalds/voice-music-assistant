import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { montarStubs } from "./suporte.js";

// Testa o tocador embutido: a música toca direto no app (YouTube IFrame API,
// sem chave e sem login), começa sozinha sem apertar play, trocar de música
// para a anterior, e os botões de abrir no YouTube/Spotify ficam visíveis
// junto ao tocador. Se o navegador bloquear o autoplay, o app tenta de novo
// e mostra o botão "Tocar" como fallback.
const { elementos, ytChamadas } = montarStubs({ comYT: true });

await import("../app.js");

const campo = elementos["entrada"];
const enviarBtn = elementos["enviar-btn"];
const playerContainer = elementos["player-container"];
const tocarBtn = elementos["tocar-btn"];
const tocandoAgora = elementos["tocando-agora"];
const youtubeAbrirBtn = elementos["youtube-abrir-btn"];
const spotifyAbrirBtn = elementos["spotify-abrir-btn"];

const esperar = (ms = 10) => new Promise((r) => setTimeout(r, ms));

function quantosPlay(player) {
  return player.chamadas.filter((c) => c === "playVideo").length;
}

describe("tocador embutido", () => {
  it("a música começa a tocar sozinha, sem apertar play", async () => {
    campo.value = "tocar música garota de ipanema";
    enviarBtn.click();
    await esperar();
    assert.equal(playerContainer.style.display, "block");
    assert.match(tocandoAgora.innerText, /garota de ipanema/);
    assert.equal(ytChamadas.players.length, 1);
    const player = ytChamadas.players[0];
    const loads = player.chamadas.filter(
      (c) => Array.isArray(c) && c[0] === "loadPlaylist",
    );
    assert.equal(loads.length, 1);
    assert.equal(loads[0][1].listType, "search");
    assert.equal(loads[0][1].list, "garota de ipanema");
    // Autoplay: o play é pedido logo ao carregar a busca, com autoplay
    // ligado e playsinline (não pula para tela cheia no iPhone).
    assert.equal(player.playerVars.autoplay, 1);
    assert.equal(player.playerVars.playsinline, 1);
    assert.ok(quantosPlay(player) >= 1);
    assert.notEqual(tocarBtn.style.display, "block");
  });

  it("se o navegador bloquear o autoplay, tenta de novo e mostra o botão de tocar", async () => {
    const player = ytChamadas.players[0];
    const playsAntes = quantosPlay(player);
    // Navegador pausou o vídeo: o app tenta o play mais duas vezes...
    player.simularEstado(2);
    await esperar(450);
    assert.equal(quantosPlay(player), playsAntes + 1);
    player.simularEstado(2);
    await esperar(450);
    assert.equal(quantosPlay(player), playsAntes + 2);
    // ...e, se continuar bloqueado, mostra o botão "Tocar".
    player.simularEstado(2);
    await esperar();
    assert.equal(quantosPlay(player), playsAntes + 2);
    assert.equal(tocarBtn.style.display, "block");
    // Quando começa a tocar, o botão some sozinho.
    player.simularEstado(1);
    assert.notEqual(tocarBtn.style.display, "block");
  });

  it("o botão de tocar toca o vídeo ao clicar", async () => {
    const player = ytChamadas.players[0];
    // Pede outra música para rearmar o autoplay e bloqueia de novo.
    campo.value = "tocar música ai se eu te pego";
    enviarBtn.click();
    await esperar();
    player.simularEstado(2);
    await esperar(450);
    player.simularEstado(2);
    await esperar(450);
    player.simularEstado(2);
    await esperar();
    assert.equal(tocarBtn.style.display, "block");
    const playsAntes = quantosPlay(player);
    tocarBtn.click();
    assert.equal(quantosPlay(player), playsAntes + 1);
    assert.notEqual(tocarBtn.style.display, "block");
  });

  it("os botões de abrir no YouTube e no Spotify ficam visíveis junto ao tocador", () => {
    assert.equal(playerContainer.style.display, "block");
    assert.equal(typeof youtubeAbrirBtn.onclick, "function");
    assert.equal(typeof spotifyAbrirBtn.onclick, "function");
  });

  it("pedir outra música para a anterior e toca a nova no mesmo tocador", async () => {
    const player = ytChamadas.players[0];
    const loadsAntes = player.chamadas.filter(
      (c) => Array.isArray(c) && c[0] === "loadPlaylist",
    ).length;
    campo.value = "tocar música despacito";
    enviarBtn.click();
    await esperar();
    assert.equal(ytChamadas.players.length, 1);
    assert.ok(player.chamadas.includes("stopVideo"));
    const loads = player.chamadas.filter(
      (c) => Array.isArray(c) && c[0] === "loadPlaylist",
    );
    assert.equal(loads.length, loadsAntes + 1);
    assert.equal(loads[loads.length - 1][1].list, "despacito");
    assert.match(tocandoAgora.innerText, /despacito/);
  });
});
