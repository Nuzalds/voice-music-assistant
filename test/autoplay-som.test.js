import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { montarStubs } from "./suporte.js";

// Testa a correção do som do autoplay — o problema do teste real de
// 2026-12-09: o vídeo certo carregava, mas o tocador exibia anúncios
// pré-roll em silêncio e o som nunca saía, porque o unMute só era
// chamado no estado 1, e o estado 1 não chega durante o anúncio.
// A correção: a API do YouTube é pré-carregada ao abrir a página, o
// tocador já nasce dentro do gesto (clique em Enviar), o som é pedido
// logo ao carregar o vídeo e tentado de novo em cada mudança de estado
// e de tempos em tempos, até confirmar que está tocando COM SOM —
// estado 1, ou o tempo do vídeo andando (que é como o anúncio aparece).
// O texto só diz "Tocando:" e a esfera só mostra "Tocando..." com som
// confirmado; sem sinal de reprodução, o texto fica em "Carregando...".
let atrasoBuscaMs = 0;
const videosPorMusica = {
  "música garota de ipanema": "AAAAAAAAAAA",
  "música despacito": "BBBBBBBBBBB",
  "música ai se eu te pego": "CCCCCCCCCCC",
  "música cheiro de amor": "DDDDDDDDDDD",
};
const { elementos, ytChamadas, documento } = montarStubs({
  comYT: true,
  respostaBuscar: async (url) => {
    if (atrasoBuscaMs) await new Promise((r) => setTimeout(r, atrasoBuscaMs));
    const musica = new URL(url).searchParams.get("musica") || "";
    const videoId = videosPorMusica[musica] || "AAAAAAAAAAA";
    return { videoId, titulo: `Vídeo de ${musica}` };
  },
});

const { zazaTeste } = await import("../app.js");
// Intervalo curto para os testes verem a tentativa de som sem esperar.
zazaTeste.intervaloConfirmarSomMs = 50;
zazaTeste.tempoMaximoSomMs = 5000;

const campo = elementos["entrada"];
const enviarBtn = elementos["enviar-btn"];
const tocarBtn = elementos["tocar-btn"];
const tocandoAgora = elementos["tocando-agora"];
const esferaEstadoEl = elementos["esfera-estado"];

const esperar = (ms = 50) => new Promise((r) => setTimeout(r, ms));

function quantosPlay(player) {
  return player.chamadas.filter((c) => c === "playVideo").length;
}

function cargasVideo(player) {
  return player.chamadas.filter((c) => Array.isArray(c) && c[0] === "loadVideoById");
}

describe("autoplay com som", () => {
  it("a API do YouTube é pré-carregada ao abrir a página", () => {
    assert.ok(
      documento.head.filhos.some((f) => String(f.src || "").includes("iframe_api")),
      "o script da API do YouTube deve ser anexado ao abrir a página",
    );
  });

  it("o tocador é criado dentro do gesto, antes da busca responder", async () => {
    atrasoBuscaMs = 200;
    try {
      campo.value = "tocar música garota de ipanema";
      enviarBtn.click();
      // Sincronamente, ainda no clique: o tocador já existe, mas nada
      // foi carregado — a busca ainda não respondeu.
      assert.equal(ytChamadas.players.length, 1);
      const player = ytChamadas.players[0];
      assert.equal(cargasVideo(player).length, 0);
      assert.equal(quantosPlay(player), 0);
      await esperar(50);
      assert.equal(cargasVideo(player).length, 0);
      // A busca responde e o vídeo carrega.
      await esperar(300);
      const loads = cargasVideo(player);
      assert.equal(loads.length, 1);
      assert.equal(loads[0][1], "AAAAAAAAAAA");
      assert.ok(quantosPlay(player) >= 1);
    } finally {
      atrasoBuscaMs = 0;
    }
  });

  it("o som é pedido logo ao carregar o vídeo, sem esperar o estado 1", async () => {
    const player = ytChamadas.players[0];
    campo.value = "tocar música despacito";
    enviarBtn.click();
    await esperar();
    const loads = cargasVideo(player);
    assert.ok(loads.some((c) => c[1] === "BBBBBBBBBBB"));
    // O unMute vem logo depois do carregamento, sem nenhum estado do
    // tocador no meio (nenhum estado foi simulado até aqui).
    const indiceLoad = player.chamadas.findIndex(
      (c) => Array.isArray(c) && c[0] === "loadVideoById" && c[1] === "BBBBBBBBBBB",
    );
    const indiceUnMute = player.chamadas.findIndex((c, i) => i > indiceLoad && c === "unMute");
    assert.ok(indiceUnMute > indiceLoad, "o unMute deve vir logo após o carregamento");
    assert.equal(player.muted, false);
    // Mas o texto ainda não diz "Tocando:": não há sinal de reprodução
    // — nem estado 1, nem tempo andando.
    assert.match(tocandoAgora.innerText, /Carregando/);
    assert.doesNotMatch(tocandoAgora.innerText, /Tocando:/);
    assert.notEqual(tocarBtn.style.display, "block");
  });

  it("sem sinal de reprodução, o texto não diz Tocando", async () => {
    const player = ytChamadas.players[0];
    // O vídeo está carregando (estado 3) mas o tempo não anda: nada
    // prova que há som e imagem de verdade.
    player.simularEstado(3);
    await esperar(150);
    assert.match(tocandoAgora.innerText, /Carregando/);
    assert.doesNotMatch(tocandoAgora.innerText, /Tocando:/);
    assert.equal(esferaEstadoEl.innerText, "Parada");
    assert.notEqual(tocarBtn.style.display, "block");
  });

  it("anúncio pré-roll: com o tempo andando, o som confirma e o texto diz Tocando", async () => {
    const player = ytChamadas.players[0];
    // O estado 1 nunca chega durante o anúncio, mas o tempo do vídeo
    // anda (o anúncio está tocando): isso confirma som e imagem.
    player.tempoAtual = 8;
    await esperar(150);
    assert.match(tocandoAgora.innerText, /Tocando:/);
    assert.equal(esferaEstadoEl.innerText, "Tocando...");
    assert.notEqual(tocarBtn.style.display, "block");
    assert.equal(player.muted, false);
  });

  it("se o som não voltar, o botão Tocar aparece e um toque nele toca com som", async () => {
    const player = ytChamadas.players[0];
    player.falharUnMute = true;
    const tempoAntes = zazaTeste.tempoMaximoSomMs;
    zazaTeste.tempoMaximoSomMs = 200;
    try {
      campo.value = "tocar música ai se eu te pego";
      enviarBtn.click();
      await esperar(400);
      // O unMute foi recusado e o prazo esgotou: o botão aparece com
      // a mensagem honesta.
      assert.equal(player.muted, true);
      assert.equal(tocarBtn.style.display, "block");
      assert.match(tocandoAgora.innerText, /não começou sozinha/);
      // Um toque no botão é um gesto: tira o mudo e toca com som.
      player.falharUnMute = false;
      const playsAntes = quantosPlay(player);
      tocarBtn.click();
      assert.equal(quantosPlay(player), playsAntes + 1);
      assert.equal(player.muted, false);
      assert.match(tocandoAgora.innerText, /Tocando:/);
      assert.notEqual(tocarBtn.style.display, "block");
    } finally {
      zazaTeste.tempoMaximoSomMs = tempoAntes;
      player.falharUnMute = false;
    }
  });

  it("o aquecimento no gesto toca com som o vídeo já carregado", async () => {
    const player = ytChamadas.players[0];
    campo.value = "tocar música cheiro de amor";
    const playsAntes = quantosPlay(player);
    enviarBtn.click();
    // Sincronamente, ainda no clique: o vídeo já carregado volta a
    // tocar COM SOM dentro do gesto, antes da busca responder.
    assert.equal(quantosPlay(player), playsAntes + 1);
    assert.equal(player.muted, false);
    await esperar(200);
    const loads = cargasVideo(player);
    assert.equal(loads[loads.length - 1][1], "DDDDDDDDDDD");
  });

  it("quando o vídeo termina, a esfera volta a Parada", async () => {
    const player = ytChamadas.players[0];
    player.simularEstado(0);
    assert.match(tocandoAgora.innerText, /terminou/);
    assert.equal(esferaEstadoEl.innerText, "Parada");
  });
});
