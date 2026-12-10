import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { montarStubs } from "./suporte.js";

// Testa a retentativa da busca de música no servidor (rota /buscar).
// O Render gratuito dorme após 15 min sem uso e demora ~30–60 s para
// acordar: a 1ª busca acorda o servidor, mas pode estourar o tempo —
// o app tenta de novo uma vez antes de desistir. Só mostra "não
// encontrei" se a retentativa também falhar. 404 é "a música não
// existe" e não retenta. O status nunca diz "Tocando:" sem o vídeo
// ter começado de verdade.
let modoBusca = "ok";
let chamadasBuscar = 0;
const { elementos, ytChamadas, sinteseVoz } = montarStubs({
  comYT: true,
  respostaBuscar: async (url, opts) => {
    chamadasBuscar += 1;
    if (modoBusca === "timeout-depois-ok" && chamadasBuscar === 1) {
      // Servidor dormindo: nunca responde até o abort (o app aborta
      // pelo tempo máximo e tenta de novo).
      await new Promise((_, reject) => {
        opts.signal.addEventListener("abort", () =>
          reject(Object.assign(new Error("abortado"), { name: "AbortError" }))
        );
      });
    }
    if (modoBusca === "sempre-erro") throw new Error("rede caiu");
    if (modoBusca === "404") {
      return { ok: false, status: 404, json: async () => ({ error: "nao_encontrado" }) };
    }
    if (modoBusca === "500-depois-ok" && chamadasBuscar === 1) {
      return { ok: false, status: 500, json: async () => ({ error: "erro" }) };
    }
    return { ok: true, json: async () => ({ videoId: "AAAAAAAAAAA", titulo: "Vídeo de teste" }) };
  },
});

const { zazaTeste } = await import("../app.js");

const campo = elementos["entrada"];
const enviarBtn = elementos["enviar-btn"];
const tocarBtn = elementos["tocar-btn"];
const tocandoAgora = elementos["tocando-agora"];

const esperar = (ms = 50) => new Promise((r) => setTimeout(r, ms));

async function esperarAte(condicao, limiteMs = 2000) {
  const inicio = Date.now();
  while (Date.now() - inicio < limiteMs) {
    if (condicao()) return true;
    await new Promise((r) => setTimeout(r, 10));
  }
  return condicao();
}

function cargasVideo() {
  const player = ytChamadas.players[0];
  if (!player) return 0;
  return player.chamadas.filter((c) => Array.isArray(c) && c[0] === "loadVideoById").length;
}

describe("retentativa da busca de música", () => {
  it("busca que estoura o tempo na 1ª tentativa funciona na retentativa", async () => {
    const tempoAntes = zazaTeste.tempoMaximoBuscarMs;
    const esperaAntes = zazaTeste.esperaRetentativaBuscarMs;
    zazaTeste.tempoMaximoBuscarMs = 60;
    zazaTeste.esperaRetentativaBuscarMs = 300;
    try {
      modoBusca = "timeout-depois-ok";
      chamadasBuscar = 0;
      campo.value = "tocar música relaxante";
      enviarBtn.click();
      // Enquanto tenta de novo, o texto avisa que o servidor está
      // acordando — sem fingir que já está tocando.
      assert.ok(
        await esperarAte(() => /Acordando o servidor/.test(tocandoAgora.innerText)),
        "status deveria avisar que está acordando o servidor"
      );
      assert.doesNotMatch(tocandoAgora.innerText, /Tocando:/);
      // A retentativa resolve e o vídeo carrega.
      assert.ok(await esperarAte(() => cargasVideo() > 0), "o vídeo deveria carregar na retentativa");
      assert.equal(chamadasBuscar, 2);
      assert.doesNotMatch(tocandoAgora.innerText, /Não encontrei/);
    } finally {
      zazaTeste.tempoMaximoBuscarMs = tempoAntes;
      zazaTeste.esperaRetentativaBuscarMs = esperaAntes;
    }
  });

  it("busca que falha nas 2 tentativas mostra 'não encontrei'", async () => {
    const tempoAntes = zazaTeste.tempoMaximoBuscarMs;
    const esperaAntes = zazaTeste.esperaRetentativaBuscarMs;
    zazaTeste.tempoMaximoBuscarMs = 60;
    zazaTeste.esperaRetentativaBuscarMs = 10;
    try {
      modoBusca = "sempre-erro";
      chamadasBuscar = 0;
      const loadsAntes = cargasVideo();
      campo.value = "tocar música relaxante";
      enviarBtn.click();
      assert.ok(
        await esperarAte(() => /Não encontrei essa música/.test(tocandoAgora.innerText)),
        "status deveria dizer que não encontrou"
      );
      assert.equal(chamadasBuscar, 2);
      assert.equal(cargasVideo(), loadsAntes);
      assert.equal(tocarBtn.style.display, "block");
      assert.equal(
        sinteseVoz.falas[sinteseVoz.falas.length - 1]?.text,
        "Desculpe, não encontrei essa música."
      );
    } finally {
      zazaTeste.tempoMaximoBuscarMs = tempoAntes;
      zazaTeste.esperaRetentativaBuscarMs = esperaAntes;
    }
  });

  it("404 não retenta", async () => {
    const tempoAntes = zazaTeste.tempoMaximoBuscarMs;
    const esperaAntes = zazaTeste.esperaRetentativaBuscarMs;
    zazaTeste.tempoMaximoBuscarMs = 60;
    zazaTeste.esperaRetentativaBuscarMs = 10;
    try {
      modoBusca = "404";
      chamadasBuscar = 0;
      campo.value = "tocar música que não existe xyz";
      enviarBtn.click();
      assert.ok(
        await esperarAte(() => /Não encontrei essa música/.test(tocandoAgora.innerText)),
        "status deveria dizer que não encontrou"
      );
      assert.equal(chamadasBuscar, 1);
    } finally {
      zazaTeste.tempoMaximoBuscarMs = tempoAntes;
      zazaTeste.esperaRetentativaBuscarMs = esperaAntes;
    }
  });

  it("5xx na 1ª tentativa retenta e funciona", async () => {
    const tempoAntes = zazaTeste.tempoMaximoBuscarMs;
    const esperaAntes = zazaTeste.esperaRetentativaBuscarMs;
    zazaTeste.tempoMaximoBuscarMs = 60;
    zazaTeste.esperaRetentativaBuscarMs = 10;
    try {
      modoBusca = "500-depois-ok";
      chamadasBuscar = 0;
      const loadsAntes = cargasVideo();
      campo.value = "tocar música relaxante";
      enviarBtn.click();
      assert.ok(await esperarAte(() => cargasVideo() > loadsAntes), "o vídeo deveria carregar na retentativa");
      assert.equal(chamadasBuscar, 2);
      assert.doesNotMatch(tocandoAgora.innerText, /Não encontrei/);
    } finally {
      zazaTeste.tempoMaximoBuscarMs = tempoAntes;
      zazaTeste.esperaRetentativaBuscarMs = esperaAntes;
    }
  });
});
