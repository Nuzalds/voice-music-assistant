import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { montarStubs } from "./suporte.js";

// Testa o tocador embutido: a música toca direto no app (YouTube IFrame API,
// sem chave e sem login), trocar de música para a anterior, e os botões de
// abrir no YouTube/Spotify ficam visíveis junto ao tocador.
const { elementos, ytChamadas } = montarStubs({ comYT: true });

await import("../app.js");

const campo = elementos["entrada"];
const enviarBtn = elementos["enviar-btn"];
const playerContainer = elementos["player-container"];
const tocandoAgora = elementos["tocando-agora"];
const youtubeAbrirBtn = elementos["youtube-abrir-btn"];
const spotifyAbrirBtn = elementos["spotify-abrir-btn"];

const esperar = (ms = 10) => new Promise((r) => setTimeout(r, ms));

describe("tocador embutido", () => {
  it("pedir música exibe o tocador e inicia a busca no YouTube", async () => {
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
  });

  it("os botões de abrir no YouTube e no Spotify ficam visíveis junto ao tocador", () => {
    assert.equal(playerContainer.style.display, "block");
    assert.equal(typeof youtubeAbrirBtn.onclick, "function");
    assert.equal(typeof spotifyAbrirBtn.onclick, "function");
  });

  it("pedir outra música para a anterior e toca a nova no mesmo tocador", async () => {
    campo.value = "tocar música despacito";
    enviarBtn.click();
    await esperar();
    assert.equal(ytChamadas.players.length, 1);
    const player = ytChamadas.players[0];
    assert.ok(player.chamadas.includes("stopVideo"));
    const loads = player.chamadas.filter(
      (c) => Array.isArray(c) && c[0] === "loadPlaylist",
    );
    assert.equal(loads.length, 2);
    assert.equal(loads[1][1].list, "despacito");
    assert.match(tocandoAgora.innerText, /despacito/);
  });
});
