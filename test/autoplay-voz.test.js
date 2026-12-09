import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { montarStubs } from "./suporte.js";

// Testa o autoplay robusto: o tocador começa sempre MUDO (tocar mudo é
// permitido a qualquer momento, até fora do gesto — pedido por voz) e o
// som volta quando o vídeo começa a tocar de verdade (estado 1). Cobre o
// tocador que ainda não estava pronto quando a música foi pedida, o
// desbloqueio no toque do microfone e a rede de segurança quando o iPhone
// não deixa tirar o mudo (o botão "Tocar" aparece). O vídeo vai por id
// (loadVideoById), resolvido pelo servidor.
const videosPorMusica = {
  "música garota de ipanema": "AAAAAAAAAAA",
  "música despacito": "BBBBBBBBBBB",
  "música ai se eu te pego": "CCCCCCCCCCC",
  "música cheiro de amor": "DDDDDDDDDDD",
};
const { elementos, ytChamadas } = montarStubs({
  comYT: true,
  onReadyAutomatico: false,
  respostaBuscar: (url) => {
    const musica = new URL(url).searchParams.get("musica") || "";
    const videoId = videosPorMusica[musica] || "AAAAAAAAAAA";
    return { ok: true, json: async () => ({ videoId, titulo: `Vídeo de ${musica}` }) };
  },
});

await import("../app.js");

const campo = elementos["entrada"];
const enviarBtn = elementos["enviar-btn"];
const micBtn = elementos["mic-btn"];
const tocarBtn = elementos["tocar-btn"];

const esperar = (ms = 10) => new Promise((r) => setTimeout(r, ms));

function quantosPlay(player) {
  return player.chamadas.filter((c) => c === "playVideo").length;
}

function posicaoPrimeiro(player, chamada) {
  return player.chamadas.findIndex((c) => c === chamada);
}

describe("autoplay com começo mudo", () => {
  it("tocador ainda não pronto: nada toca até o onReady, depois começa mudo e ganha som", async () => {
    campo.value = "tocar música garota de ipanema";
    enviarBtn.click();
    await esperar(50);
    // O tocador só é criado quando a música é pedida (carregamento
    // preguiçoso): antes do clique não existe nenhum.
    const player = ytChamadas.players[0];
    assert.ok(player);
    // O tocador não estava pronto: nada foi carregado nem tocado ainda.
    assert.equal(quantosPlay(player), 0);
    assert.equal(player.chamadas.filter((c) => Array.isArray(c)).length, 0);
    // O tocador fica pronto depois (fora do gesto): o vídeo carrega e o
    // play é pedido mudo — permitido mesmo fora do gesto.
    player.opts.events.onReady();
    assert.ok(player.chamadas.some((c) => Array.isArray(c) && c[0] === "loadVideoById" && c[1] === "AAAAAAAAAAA"));
    assert.ok(posicaoPrimeiro(player, "mute") < posicaoPrimeiro(player, "playVideo"));
    assert.ok(quantosPlay(player) >= 1);
    // O vídeo começa a tocar: o som volta sozinho.
    player.simularEstado(1);
    assert.ok(player.chamadas.includes("unMute"));
    assert.equal(player.muted, false);
    await esperar(350);
    assert.notEqual(tocarBtn.style.display, "block");
  });

  it("toque no microfone desbloqueia o áudio de uma música bloqueada", async () => {
    const player = ytChamadas.players[0];
    campo.value = "tocar música ai se eu te pego";
    enviarBtn.click();
    await esperar();
    // O navegador pausou o vídeo: o app vai tentar de novo em 400 ms.
    player.simularEstado(2);
    const playsAntes = quantosPlay(player);
    // O toque no microfone é um gesto novo: desbloqueia o áudio na hora.
    micBtn.click();
    assert.equal(quantosPlay(player), playsAntes + 1);
    assert.ok(player.chamadas.includes("mute"));
    await esperar(500);
  });

  it("pedido por voz: começa mudo fora do gesto e ganha som ao tocar", async () => {
    const player = ytChamadas.players[0];
    // O toque no microfone (gesto) desbloqueia o áudio antes de saber
    // qual música vai tocar.
    micBtn.click();
    // A transcrição termina fora do gesto e envia sozinha: o vídeo
    // carrega e o play é pedido mudo (permitido fora do gesto).
    campo.value = "tocar música despacito";
    enviarBtn.click();
    await esperar();
    const loads = player.chamadas.filter((c) => Array.isArray(c) && c[0] === "loadVideoById");
    assert.equal(loads[loads.length - 1][1], "BBBBBBBBBBB");
    assert.ok(quantosPlay(player) >= 1);
    // O vídeo começa a tocar: o som volta sozinho.
    player.simularEstado(1);
    assert.ok(player.chamadas.includes("unMute"));
    assert.equal(player.muted, false);
  });

  it("se o iPhone não deixar tirar o mudo, o botão Tocar aparece", async () => {
    const player = ytChamadas.players[0];
    player.falharUnMute = true;
    campo.value = "tocar música cheiro de amor";
    enviarBtn.click();
    await esperar();
    player.simularEstado(1);
    assert.ok(player.chamadas.includes("unMute"));
    assert.equal(player.muted, true);
    // A checagem de 300 ms vê que continua mudo e mostra o botão.
    await esperar(350);
    assert.equal(tocarBtn.style.display, "block");
    // Um toque no botão é um gesto: tira o mudo e toca com som.
    player.falharUnMute = false;
    const playsAntes = quantosPlay(player);
    tocarBtn.click();
    assert.equal(quantosPlay(player), playsAntes + 1);
    assert.equal(player.muted, false);
    assert.notEqual(tocarBtn.style.display, "block");
  });
});
