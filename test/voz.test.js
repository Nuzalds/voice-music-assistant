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
    // Com a síntese parada, não há nada para cancelar: no iOS, um
    // cancel() sem nada falando quebra a próxima fala.
    assert.equal(sinteseVoz.cancels, 0);
  });

  it("desbloqueia a fala no gesto (clique em Enviar)", async () => {
    // No iOS, só um speak() de verdade dentro do gesto libera a
    // síntese — só pré-carregar as vozes não desbloqueia. O app dispara
    // uma fala mínima e silenciosa no clique em Enviar (não conta como
    // fala de verdade).
    const desbloqueiosAntes = sinteseVoz.desbloqueios;
    const falasAntes = sinteseVoz.falas.length;
    campo.value = "qual é a capital do Brasil?";
    enviarBtn.click();
    await esperar(200);
    assert.equal(sinteseVoz.desbloqueios, desbloqueiosAntes + 1);
    assert.equal(sinteseVoz.falas.length, falasAntes + 1);
  });

  it("a fala engolida pelo iOS é tentada de novo até sair", async () => {
    // Simula o iOS ignorando o speak() em silêncio (sem onend e sem
    // erro): a vigia percebe que nada está falando e tenta de novo.
    sinteseVoz.engolirFala = true;
    const falasAntes = sinteseVoz.falas.length;
    campo.value = "qual é a capital do Brasil?";
    enviarBtn.click();
    // A 1ª tentativa é engolida; a vigia (500 ms) tenta de novo e a
    // 2ª sai — espera o suficiente para a retentativa acontecer.
    await esperar(1200);
    assert.equal(sinteseVoz.falas.length, falasAntes + 1);
    assert.equal(sinteseVoz.falas[sinteseVoz.falas.length - 1].text, "resposta de teste");
  });

  it("a fala anterior é cancelada antes da nova", async () => {
    // A fala anterior ainda está falando (fala longa no iPhone): a nova
    // pergunta cancela ela antes de falar — sem isso as respostas se
    // juntavam. Com a síntese parada, não há nada para cancelar.
    sinteseVoz.terminarAutomatico = false;
    try {
      campo.value = "qual é a capital do Brasil?";
      enviarBtn.click();
      await esperar(200);
      assert.equal(sinteseVoz.speaking, true);
      const falasAntes = sinteseVoz.falas.length;
      const cancelsAntes = sinteseVoz.cancels;
      campo.value = "qual é a capital da França?";
      enviarBtn.click();
      await esperar(200);
      assert.equal(sinteseVoz.cancels, cancelsAntes + 1);
      assert.equal(sinteseVoz.falas.length, falasAntes + 1);
      sinteseVoz.terminarFala();
    } finally {
      sinteseVoz.terminarAutomatico = true;
    }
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

  it("fala com a voz padrão quando não há nenhuma voz instalada", async () => {
    // Navegador sem vozes (ex.: Chrome sem TTS): o app não desiste da
    // fala — chama speak() com o idioma pt-BR e a voz padrão do sistema.
    const vozesOriginais = sinteseVoz.getVoices;
    sinteseVoz.getVoices = () => [];
    try {
      const falasAntes = sinteseVoz.falas.length;
      campo.value = "qual é a capital do Brasil?";
      enviarBtn.click();
      await esperar(200);
      assert.equal(sinteseVoz.falas.length, falasAntes + 1);
      const fala = sinteseVoz.falas[sinteseVoz.falas.length - 1];
      assert.equal(fala.text, "resposta de teste");
      assert.equal(fala.lang, "pt-BR");
      assert.equal(fala.voice, undefined);
    } finally {
      sinteseVoz.getVoices = vozesOriginais;
    }
  });

  it("fala com a voz padrão quando só há voz em outro idioma", async () => {
    // Só voz em inglês instalada: nenhuma voz pt-BR para escolher, mas
    // a fala sai mesmo assim com a voz padrão e o idioma pt-BR.
    const vozesOriginais = sinteseVoz.getVoices;
    sinteseVoz.getVoices = () => [{ lang: "en-US", name: "English voice" }];
    try {
      const falasAntes = sinteseVoz.falas.length;
      campo.value = "qual é a capital do Brasil?";
      enviarBtn.click();
      await esperar(200);
      assert.equal(sinteseVoz.falas.length, falasAntes + 1);
      const fala = sinteseVoz.falas[sinteseVoz.falas.length - 1];
      assert.equal(fala.text, "resposta de teste");
      assert.equal(fala.lang, "pt-BR");
      assert.equal(fala.voice, undefined);
    } finally {
      sinteseVoz.getVoices = vozesOriginais;
    }
  });
});
