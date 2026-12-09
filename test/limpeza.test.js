import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { montarStubs } from "./suporte.js";

// Testa a limpeza das respostas da IA: a tela mostra texto limpo, sem
// sintaxe markdown crua, e a voz NUNCA lê símbolos ou código — só as
// palavras do texto limpo.
let respostaAtual = "resposta de teste";
const { elementos, sinteseVoz } = montarStubs({
  comYT: true,
  respostaIA: () => respostaAtual,
});

await import("../app.js");

const campo = elementos["entrada"];
const enviarBtn = elementos["enviar-btn"];
const esferaResposta = elementos["esfera-resposta"];

const esperar = (ms = 10) => new Promise((r) => setTimeout(r, ms));

function ultimaFala() {
  return sinteseVoz.falas[sinteseVoz.falas.length - 1];
}

describe("resposta com markdown e código", () => {
  it("a tela mostra texto limpo e a voz lê só palavras, sem símbolos", async () => {
    respostaAtual =
      "A capital do **Brasil** é Brasília. Exemplo de código: `print('oi')`.\n\n" +
      "```js\nconsole.log('oi');\n```\n\n# Título\n- item um\n- item dois\n[clique aqui](https://exemplo.com)";
    campo.value = "qual é a capital do Brasil?";
    enviarBtn.click();
    await esperar(250);
    const exibido = esferaResposta.innerText;
    const falado = ultimaFala().text;
    // Tela: sem sintaxe markdown crua.
    assert.match(exibido, /A capital do Brasil é Brasília/);
    assert.doesNotMatch(exibido, /\*\*/);
    assert.doesNotMatch(exibido, /```/);
    assert.doesNotMatch(exibido, /`/);
    assert.doesNotMatch(exibido, /^#/m);
    assert.doesNotMatch(exibido, /\[|\]/);
    assert.doesNotMatch(exibido, /https?:\/\//);
    assert.match(exibido, /clique aqui/);
    // Voz: só palavras — nada de código, nada de símbolo.
    assert.match(falado, /A capital do Brasil é Brasília/);
    assert.doesNotMatch(falado, /console|print|log/);
    assert.doesNotMatch(falado, /[*#`\[\]{}|\\\/<>_=+~^$%@]/);
    assert.doesNotMatch(falado, /https?:/);
    assert.match(falado, /item um/);
    assert.match(falado, /clique aqui/);
  });

  it("resposta cheia de símbolos não é lida como caracteres", async () => {
    respostaAtual = "**!!** @#$% *teste* _x_ {a} | b / c \\ d ~ e ^ f = g + h <b>html</b> https://exemplo.com/abc 😀 fim";
    campo.value = "teste de símbolos";
    enviarBtn.click();
    await esperar(250);
    const falado = ultimaFala().text;
    assert.match(falado, /teste/);
    assert.match(falado, /fim/);
    assert.doesNotMatch(falado, /[*#`\[\]{}|\\\/<>_=+~^$%@]/);
    assert.doesNotMatch(falado, /https?:/);
    assert.doesNotMatch(falado, /😀/);
    // Só sobram letras, números, espaços e pontuação comum.
    assert.match(falado, /^[A-Za-zÀ-ÖØ-öø-ÿ0-9\s.,!?:;]+$/);
  });

  it("resposta que é só código vira o fallback, na tela e na voz", async () => {
    respostaAtual = "```python\nprint('só código')\n```";
    campo.value = "me mostra um código";
    enviarBtn.click();
    await esperar(250);
    assert.equal(esferaResposta.innerText, "Desculpe, não entendi a sua pergunta");
    assert.equal(ultimaFala().text, "Desculpe, não entendi a sua pergunta");
  });
});
