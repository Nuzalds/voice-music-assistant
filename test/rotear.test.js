import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { rotear, limparNomeMusica } from "../rotear.js";

describe("rotear", () => {
  it("manda pedido de música para a busca", () => {
    assert.equal(rotear("tocar música Garota de Ipanema").tipo, "musica");
    assert.equal(rotear("quero ouvir queen").tipo, "musica");
    assert.equal(rotear("música despacito").tipo, "musica");
  });

  it("manda conta em palavras para a calculadora", () => {
    assert.equal(rotear("quanto é 5 mais 3").tipo, "conta");
    assert.equal(rotear("10 dividir 2").tipo, "conta");
  });

  it("manda expressão com símbolos para a calculadora", () => {
    assert.equal(rotear("5 + 3").tipo, "conta");
    assert.equal(rotear("3x4").tipo, "conta");
  });

  it("manda o resto para a pergunta à IA", () => {
    assert.equal(rotear("qual é a capital do Brasil?").tipo, "pergunta");
    assert.equal(rotear("vai chover hoje?").tipo, "pergunta");
    assert.equal(rotear("me conta uma piada").tipo, "pergunta");
  });

  it("não confunde número solto com conta", () => {
    assert.equal(rotear("tenho 2 cachorros").tipo, "pergunta");
  });
});

describe("limparNomeMusica", () => {
  it("tira o verbo e a palavra música", () => {
    assert.equal(limparNomeMusica("tocar música garota de ipanema"), "garota de ipanema");
  });

  it("tira o verbo ouvir", () => {
    assert.equal(limparNomeMusica("ouvir queen"), "queen");
  });

  it("devolve o nome limpo quando já vem só o nome", () => {
    assert.equal(limparNomeMusica("despacito"), "despacito");
  });
});
