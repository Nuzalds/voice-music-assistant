import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { calcular } from "../calcular.js";

describe("calcular", () => {
  it("soma dois números (somar)", () => {
    assert.equal(calcular("somar 2 mais 3"), "O resultado é 5");
  });

  it("soma com a palavra 'mais'", () => {
    assert.equal(calcular("quanto é 7 mais 8"), "O resultado é 15");
  });

  it("soma números decimais", () => {
    assert.equal(calcular("somar 2.5 mais 1.5"), "O resultado é 4");
  });

  it("soma decimais com vírgula (pt-BR)", () => {
    assert.equal(calcular("somar 2,5 mais 2,5"), "O resultado é 5");
  });

  it("soma com símbolo '+' e vírgula", () => {
    assert.equal(calcular("2,5 + 2,5"), "O resultado é 5");
  });

  it("multiplica decimal com vírgula", () => {
    assert.equal(calcular("3,5 vezes 2"), "O resultado é 7");
  });

  it("subtrai dois números", () => {
    assert.equal(calcular("10 menos 4"), "O resultado é 6");
  });

  it("multiplica dois números", () => {
    assert.equal(calcular("3 vezes 4"), "O resultado é 12");
  });

  it("divide dois números", () => {
    assert.equal(calcular("10 dividir 2"), "O resultado é 5");
  });

  it("avisa quando não há números para calcular", () => {
    assert.equal(calcular("olá, tudo bem?"), "Não consegui calcular.");
  });

  it("avisa quando o comando não tem operação conhecida", () => {
    assert.equal(calcular("5 e 3"), "Não consegui calcular.");
  });

  it("soma com o símbolo '+'", () => {
    assert.equal(calcular("5 + 3"), "O resultado é 8");
  });

  it("divide com o símbolo '/'", () => {
    assert.equal(calcular("10 / 2"), "O resultado é 5");
  });

  it("multiplica com o símbolo 'x'", () => {
    assert.equal(calcular("3x4"), "O resultado é 12");
  });
});
