import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { montarStubs } from "./suporte.js";

// Testa o tocador embutido: a música toca direto no app (YouTube IFrame API,
// sem chave e sem login), começa sozinha sem apertar play, trocar de música
// para a anterior, e os botões de abrir no YouTube/Spotify ficam visíveis
// junto ao tocador. O vídeo vai por id (loadVideoById): a busca por lista
// do tocador (loadPlaylist com listType "search") foi descontinuada pelo
// YouTube em 15/11/2020 e nunca carrega nada — por isso o servidor resolve
// a busca num videoId (rota /buscar) antes de carregar.
// O texto só diz "Tocando" quando o vídeo começa de verdade (estado 1);
// se ele não começar, o botão "Tocar" aparece sozinho.
let falharBusca = false;
// Atraso da busca no servidor (ms): 0 por padrão; os testes do Reset
// usam para simular uma busca ainda a caminho quando o Reset é apertado.
let atrasarBuscaMs = 0;
const videosPorMusica = {
  "música garota de ipanema": "AAAAAAAAAAA",
  "música despacito": "BBBBBBBBBBB",
  "música ai se eu te pego": "CCCCCCCCCCC",
  "música cheiro de amor": "DDDDDDDDDDD",
  "música água de beber": "EEEEEEEEEEE",
};
const { elementos, ytChamadas, chamadasFetch } = montarStubs({
  comYT: true,
  respostaBuscar: async (url) => {
    if (atrasarBuscaMs > 0) {
      await new Promise((r) => setTimeout(r, atrasarBuscaMs));
    }
    const musica = new URL(url).searchParams.get("musica") || "";
    if (falharBusca) {
      return { ok: false, status: 404, json: async () => ({ error: "nao_encontrado" }) };
    }
    const videoId = videosPorMusica[musica] || "AAAAAAAAAAA";
    return { ok: true, json: async () => ({ videoId, titulo: `Vídeo de ${musica}` }) };
  },
});

const { zazaTeste } = await import("../app.js");

const campo = elementos["entrada"];
const enviarBtn = elementos["enviar-btn"];
const resetBtn = elementos["reset-btn"];
const playerContainer = elementos["player-container"];
const tocarBtn = elementos["tocar-btn"];
const tocandoAgora = elementos["tocando-agora"];
const youtubeAbrirBtn = elementos["youtube-abrir-btn"];
const spotifyAbrirBtn = elementos["spotify-abrir-btn"];

const esperar = (ms = 50) => new Promise((r) => setTimeout(r, ms));

function quantosPlay(player) {
  return player.chamadas.filter((c) => c === "playVideo").length;
}

function cargasVideo(player) {
  return player.chamadas.filter((c) => Array.isArray(c) && c[0] === "loadVideoById");
}

describe("tocador embutido", () => {
  it("a busca resolve o vídeo no servidor e a música começa a tocar sozinha", async () => {
    campo.value = "tocar música garota de ipanema";
    enviarBtn.click();
    await esperar();
    assert.equal(playerContainer.style.display, "block");
    assert.ok(chamadasFetch.some((u) => u.includes("/buscar?musica=")));
    assert.ok(chamadasFetch.some((u) => u.includes("garota%20de%20ipanema")));
    assert.equal(ytChamadas.players.length, 1);
    const player = ytChamadas.players[0];
    const loads = cargasVideo(player);
    assert.equal(loads.length, 1);
    assert.equal(loads[0][1], "AAAAAAAAAAA");
    // Autoplay: o play é pedido logo ao carregar o vídeo, com autoplay
    // ligado e playsinline (não pula para tela cheia no iPhone).
    assert.equal(player.playerVars.autoplay, 1);
    assert.equal(player.playerVars.playsinline, 1);
    assert.ok(quantosPlay(player) >= 1);
    assert.notEqual(tocarBtn.style.display, "block");
    // O texto ainda não diz "Tocando": o vídeo está carregando e o som
    // ainda não foi confirmado (não há sinal de reprodução — nem estado 1,
    // nem tempo andando).
    assert.match(tocandoAgora.innerText, /Carregando/);
    assert.doesNotMatch(tocandoAgora.innerText, /Tocando:/);
    // O vídeo começa a tocar: aí sim o texto diz "Tocando".
    player.simularEstado(1);
    assert.match(tocandoAgora.innerText, /Tocando:.*garota de ipanema/);
    assert.notEqual(tocarBtn.style.display, "block");
  });

  it("se o navegador bloquear o autoplay, tenta de novo e mostra o botão de tocar", async () => {
    const player = ytChamadas.players[0];
    // Pede outra música para rearmar o autoplay (o teste anterior
    // terminou com o vídeo tocando).
    campo.value = "tocar música ai se eu te pego";
    enviarBtn.click();
    await esperar();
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
    assert.match(tocandoAgora.innerText, /não começou sozinha/);
    // Quando começa a tocar, o botão some sozinho.
    player.simularEstado(1);
    assert.notEqual(tocarBtn.style.display, "block");
    assert.match(tocandoAgora.innerText, /Tocando:/);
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
    const loadsAntes = cargasVideo(player).length;
    campo.value = "tocar música despacito";
    enviarBtn.click();
    await esperar();
    assert.equal(ytChamadas.players.length, 1);
    assert.ok(player.chamadas.includes("stopVideo"));
    const loads = cargasVideo(player);
    assert.equal(loads.length, loadsAntes + 1);
    assert.equal(loads[loads.length - 1][1], "BBBBBBBBBBB");
    assert.match(tocandoAgora.innerText, /despacito/);
  });

  it("se o vídeo não começar, o botão Tocar aparece sozinho", async () => {
    const player = ytChamadas.players[0];
    const tempoAntes = zazaTeste.tempoMaximoPlayMs;
    zazaTeste.tempoMaximoPlayMs = 60;
    try {
      campo.value = "tocar música cheiro de amor";
      enviarBtn.click();
      await esperar(150);
      // Nenhum estado chegou: a vigia mostra o botão sozinha.
      assert.equal(tocarBtn.style.display, "block");
      assert.match(tocandoAgora.innerText, /não começou sozinha/);
      // Se o vídeo começar depois, o botão some e o texto muda.
      player.simularEstado(1);
      assert.notEqual(tocarBtn.style.display, "block");
      assert.match(tocandoAgora.innerText, /Tocando:/);
    } finally {
      zazaTeste.tempoMaximoPlayMs = tempoAntes;
    }
  });

  it("quando a busca não encontra nada, mostra mensagem honesta e o botão Tocar", async () => {
    const player = ytChamadas.players[0];
    const buscasAntes = chamadasFetch.filter((u) => u.includes("/buscar")).length;
    const loadsAntes = cargasVideo(player).length;
    falharBusca = true;
    campo.value = "tocar música que não existe xyz";
    enviarBtn.click();
    await esperar();
    falharBusca = false;
    assert.equal(cargasVideo(player).length, loadsAntes);
    assert.equal(tocarBtn.style.display, "block");
    assert.match(tocandoAgora.innerText, /Não encontrei essa música/);
    // O botão Tocar tenta a busca de novo — agora achando.
    tocarBtn.click();
    await esperar();
    assert.ok(chamadasFetch.filter((u) => u.includes("/buscar")).length > buscasAntes);
    assert.equal(cargasVideo(player).length, loadsAntes + 1);
  });

  it("erro do tocador mostra o botão Tocar e mensagem honesta", async () => {
    const player = ytChamadas.players[0];
    campo.value = "tocar música água de beber";
    enviarBtn.click();
    await esperar();
    player.simularErro(150);
    assert.equal(tocarBtn.style.display, "block");
    assert.match(tocandoAgora.innerText, /Não consegui tocar esse vídeo/);
    assert.doesNotMatch(tocandoAgora.innerText, /Tocando:/);
  });

  it("o Reset para o vídeo da API e esconde o tocador", async () => {
    const player = ytChamadas.players[0];
    const stopsAntes = player.chamadas.filter((c) => c === "stopVideo").length;
    resetBtn.click();
    assert.ok(player.chamadas.filter((c) => c === "stopVideo").length > stopsAntes);
    assert.equal(playerContainer.style.display, "none");
    assert.equal(tocandoAgora.innerText, "");
  });

  it("o Reset invalida um pedido de música ainda a caminho", async () => {
    // A busca no servidor ainda não respondeu quando o Reset é apertado:
    // o vídeo não pode começar a tocar depois do Reset, invisível.
    atrasarBuscaMs = 300;
    try {
      const player = ytChamadas.players[0];
      const loadsAntes = cargasVideo(player).length;
      campo.value = "tocar música água de beber";
      enviarBtn.click();
      await esperar(50);
      resetBtn.click();
      await esperar(500);
      assert.equal(cargasVideo(player).length, loadsAntes);
      assert.equal(playerContainer.style.display, "none");
    } finally {
      atrasarBuscaMs = 0;
    }
  });

  it("o Reset cancela a retentativa de play pendente", async () => {
    // O tocador pausou antes de tocar (estado 2 sem estado 1): a
    // retentativa de play (400 ms) está agendada — o Reset invalida
    // ela, senão o vídeo voltava a tocar invisível.
    const player = ytChamadas.players[0];
    campo.value = "tocar música água de beber";
    enviarBtn.click();
    await esperar();
    player.simularEstado(2);
    const playsAntes = quantosPlay(player);
    resetBtn.click();
    await esperar(600);
    assert.equal(quantosPlay(player), playsAntes);
    assert.equal(playerContainer.style.display, "none");
  });
});
